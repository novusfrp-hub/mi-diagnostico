# Plan de Implementación por Fases: Sello SMD en 1 Clic, Pulido 2D, Visor Split PDF Local y Unificación IDE

Este plan organiza las fases restantes para **Mi Diagnóstico** cumpliendo obligatoriamente los 3 pilares de [`AGENTS.md`](AGENTS.md):
- **\$0 en Vercel Hobby + Firebase Spark:** 100% procesamiento en el navegador del cliente, cero API routes nuevas, cero subidas a Firebase Storage, cero escrituras en tiempo real durante `mousemove`, retrocompatibilidad total con modelos ya guardados.
- **60 FPS en PCs modestas (0% CPU en reposo):** Vista previa fantasma del Sello SMD movida vía `useRef` directo sobre el nodo SVG (`transform`) sin disparar `setState` a 60 Hz.
- **Estándar visual IDE (cero "AI slop"):** Cero emojis en botones/badges nuevos (solo iconos de `lucide-react` 13–15px), fondos mate (`#090a0c`, `#111317`, `#161920`), bordes `1px solid #1f242d`, tipografía monoespaciada y arquitectura modular fuera de `VisorMapeoPCB.js`.

---

## FASE 1 (Prioridad Inmediata): Sello SMD en 1 Clic + Calibración + Rotación `R`

### Objetivo
Reducir el tiempo de calcado de pasivos de 2 pines (`Capacitor`, `Resistencia`, `Bobina`, `Diodo`) de **3 acciones** (arrastrar pad 1 → mover → clic pad 2) a **1 solo clic izquierdo**, con tamaño exacto al encapsulado real (`0201`, `0402`, `0603`, `0805` o calibrado desde un componente ya trazado en la foto).

### 1.1 Nuevo módulo de presets y geometría: `utils/smdStampPresets.js`
Crear un archivo puro (sin dependencias de React) que exporte:
- **`SMD_STAMP_PRESETS`**: dimensiones base en unidades del canvas (con relación de aspecto realista cuerpo + 2 pads):
  - `01005`: `{ w: 14, h: 8, padFrac: 0.34, gapFrac: 0.32 }`
  - `0201`: `{ w: 20, h: 11, padFrac: 0.34, gapFrac: 0.32 }`
  - `0402`: `{ w: 30, h: 16, padFrac: 0.33, gapFrac: 0.34 }`
  - `0603`: `{ w: 46, h: 24, padFrac: 0.32, gapFrac: 0.36 }`
  - `0805`: `{ w: 60, h: 36, padFrac: 0.30, gapFrac: 0.40 }`
- **`ES_TIPO_SELLO_SMD(tipo)`**: devuelve `true` para `Capacitor`, `Resistencia`, `Bobina`, `Diodo`.
- **`extraerDimensionesDesdeComponente(comp)`**: lee un componente de 2 pines ya seleccionado en la placa y devuelve `{ w, h, padW, padH, orientacion }` para calibrar el sello exactamente a la escala de la fotografía actual.
- **`construirComponenteSelloSMD({ xCentro, yCentro, tipo, cara, dims, rotado90, componentesExistentes, tipoAbreviaturas })`**:
  - Calcula el `bounding box` centrado exactamente en `(xCentro, yCentro)` con coordenadas enteras (`Math.round`).
  - Si `rotado90` es `false` (horizontal): Pad 1 a la izquierda (`x_rel: 0`), Pad 2 a la derecha (`x_rel: w - padW`), ambos de altura `h`.
  - Si `rotado90` es `true` (vertical): intercambia `w ↔ h`, Pad 1 arriba (`y_rel: 0`), Pad 2 abajo (`y_rel: h - padH`).
  - Mantiene 100% el esquema actual de `confirmComponentCreation` en `components/VisorMapeoPCB.js` (líneas 2492–2545):
    - Numeración automática sin colisiones (`C1401`, `R1402`, `L1401`, `D1401`, avanzando si el nombre ya existe).
    - En `Capacitor`, Pad 2 nace como `GND` (`0.000`) por defecto; en `Diodo`, Pad 1 = `_A` y Pad 2 = `_K`; en `Resistencia`/`Bobina`, `_P1` y `_P2`.
  - Devuelve `{ comp, pad1Rect, pad2Rect }`.

### 1.2 Nuevo componente modular de barra flotante: `components/boardview/BarraSelloSMD.jsx`
Componente compacto en estilo IDE mate (`#111317`, `1px solid #1f242d`, iconos `Stamp`, `RotateCw`, `Pipette`, `SlidersHorizontal` de `lucide-react`, cero emojis) que aparece en **Modo Estudio** cuando `tool === 'drawSMD'` y el tipo activo es `Capacitor`, `Resistencia`, `Bobina` o `Diodo`:
- Conmutador **`2 Pasos | Sello 1-Clic`** (persiste la preferencia en `localStorage` bajo `boardview_smd_stamp_cfg`).
- Botones de encapsulado: **`01005` `0201` `0402` `0603` `0805`** + control fino de **escala (`0.5×` – `2.0×`)** para adaptarse a fotos de alta o baja resolución.
- Botón **`Tomar tamaño`** (habilitado si hay un componente de 2 pines seleccionado): copia sus dimensiones exactas como tamaño personalizado del sello (`Calibrado: 28×14`).
- Botón **`Rotar (R)`** mostrando el ángulo actual (`0° H` / `90° V`).
- Botón/checkbox **`Continuo`** (ya existente `dibujoContinuo`) para estampar 10–20 capacitores seguidos sin salir de la herramienta, y salir con `Esc` o clic derecho.

### 1.3 Integración de 60 FPS en `components/VisorMapeoPCB.js`
1. **Estados mínimos (sin `state` de posición del mouse):**
   - `modoSelloSmd` (`boolean`, cargado desde `localStorage`)
   - `selloPreset` (`'0201' | '0402' | '0603' | '0805' | '01005' | 'custom'`)
   - `selloEscala` (`number`, default `1.0`)
   - `selloDimsCustom` (`{ w, h, padW, padH } | null`)
   - `selloRotado90` (`boolean`, default `false`)
   - `selloGhostGroupRef = useRef(null)` — referencia directa al `<g>` SVG del fantasma para actualizar `transform="translate(x, y)"` dentro de `handleMouseMove` con **0 re-renders de React**.
2. **Atajo de teclado `R` (sin interferir con inputs):**
   - En el `keydown` global de `VisorMapeoPCB.js` (cerca de línea 1010), si `puedeEditarMapa && toolRef.current === 'drawSMD' && modoSelloSmdRef.current && !enInput`, pulsar **`R`** alterna `setSelloRotado90(prev => !prev)`.
3. **Estampado en 1 clic (`handleMouseDown`, línea 2016):**
   - Si `tool === 'drawSMD' && modoSelloSmd && ES_TIPO_SELLO_SMD(tipoDrawing)`:
     - En 1 solo clic izquierdo (`e.button === 0`), llama a `construirComponenteSelloSMD(...)`, ejecuta `guardarSnapshotHistorial()`, agrega el componente a `componentes`, selecciona el nuevo componente/Pad 1, y si `!dibujoContinuo`, regresa a `tool = 'select'`.
     - Si `dibujoContinuo` está activo, permanece en `drawSMD` listo para estampar el siguiente al instante.
4. **Silueta fantasma en SVG:**
   - Un único `<g ref={selloGhostGroupRef} style={{ pointerEvents: 'none', display: 'none' }}>` con los 2 pads semitransparentes (`rgba(147, 197, 253, 0.35)` + borde `#93c5fd`, y Pad 2 gris si es `Capacitor`) y el cuerpo central sutil.
   - En `handleMouseMove`, solo ejecuta `selloGhostGroupRef.current.setAttribute('transform', ...)` y `style.display = ''`; al salir del lienzo (`onMouseLeave`), oculta `display = 'none'`.

### Criterios de Verificación de Fase 1
- [ ] En Modo Estudio, al activar `Sello 1-Clic` sobre `Capacitor`/`Resistencia`/`Bobina`/`Diodo`, el fantasma sigue al cursor a 60 FPS sin lag.
- [ ] Pulsar `R` rota el fantasma `0° ↔ 90°` al instante.
- [ ] Un solo clic izquierdo planta el componente completo con sus 2 pads, se puede deshacer con `Ctrl+Z` y se ve con terminales independientes en 3D.
- [ ] El botón `Tomar tamaño` calibra el sello a la escala real de cualquier foto de placa.
- [ ] El modo tradicional de 2 pasos sigue funcionando idéntico al desactivar `Sello 1-Clic`.

---

## FASE 2: Pulido Rápido de Precisión en 2D

### 2.1 Bloqueo de ángulos `0° / 45° / 90°` con `Shift` en `Contorno PCB`
- En `components/VisorMapeoPCB.js` (manejadores de `tool === 'drawOutline'`, líneas 2002 y 2043):
  - Si `e.shiftKey` está presionado y existe al menos 1 vértice previo `prev = outlineTemp[outlineTemp.length - 1]`, ajustar el punto `(dx, dy)` al múltiplo de `45°` más cercano (`Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4)`) manteniendo la distancia `hypot(dx, dy)`.
  - Aplicar exactamente la misma función auxiliar tanto al cursor guía (`outlineCursor`) como al clic que fija el vértice.

### 2.2 Grosor adaptativo fino del flujo animado en 2D (`components/BoardviewRatsnest.jsx`)
- Reducir ligeramente el ancho visual del carril animado rojo/blanco en Modo Consulta (`strokeWidth` de la línea base y del pulso blanco) para que al pasar sobre filas de pines FPC pequeños y pegados no cubra el centro de los pads ni dificulte distinguir cada pin individual.

---

## FASE 3: Visor Split PDF Local (`Placa + Esquema`)

### Objetivo
Habilitar el panel derecho en vista `Placa + Esquema` y `Esquema` para abrir **archivos `.pdf` de esquemáticos desde la computadora del técnico**, 100% en el navegador (**\$0 en Firebase Storage, 0 librerías pesadas**).

### Arquitectura
- Nuevo componente modular: **`components/boardview/VisorDocumentoSplit.jsx`**.
  - Acepta tanto la imagen de esquemático existente (`imgEsquemaUrl`) como un archivo `.pdf` local cargado vía `<input type="file" accept=".pdf,image/*" />`.
  - Para `.pdf`: crea un `Blob URL` local con `URL.createObjectURL(file)` y lo renderiza en un `<iframe>` nativo del navegador con visor PDF integrado (zoom, búsqueda `Ctrl+F`, páginas) + botón para cerrar/cambiar documento + revocación limpia `URL.revokeObjectURL` al desmontar.
  - Cabecera mate `#111317` con nombre del archivo abierto, botones `Abrir PDF local` / `Ver imagen guardada` y barra divisoria redimensionable (split handle con `useRef` o drag ligero) entre la placa y el esquema.
- Integración limpia en `VisorMapeoPCB.js` dentro de `layoutConsulta === 'split' || layoutConsulta === 'esquema'`.

---

## FASE 4: Unificación Visual IDE (Cero "AI Slop") en el Resto de la Suite

### Objetivo
Aplicar el mismo lenguaje visual sobrio de ingeniería (superficies mate `#090a0c` / `#111317` / `#161920`, bordes `1px solid #1f242d`, iconos `lucide-react` sin emojis, cero gradientes llamativos) al resto de herramientas de la app:
1. **Barra de navegación principal y selector de modelos** en `pages/index.js`.
2. **Módulos de diagnóstico:**
   - `components/FPCInteligente.js`
   - `components/FPCBateria.js`
   - `components/ICInteligente.js`
   - `components/EscanerRFFE.js`
- Regla estricta: solo rediseño de carcasa visual/CSS e iconos vectoriales; **cero cambios** en la estructura de datos de Firebase Firestore ni en la lógica de cálculo de diagnóstico.

---

## Orden de Ejecución Sugerido
1. **Fase 1:** Sello SMD en 1 Clic (`utils/smdStampPresets.js` + `components/boardview/BarraSelloSMD.jsx` + integración en `VisorMapeoPCB.js`).
2. **Fase 2:** `Shift` a `0°/45°/90°` en `Contorno PCB` + trazo 2D más fino sobre pines FPC.
3. **Fase 3:** `VisorDocumentoSplit.jsx` para abrir PDFs locales en `Placa + Esquema`.
4. **Fase 4:** Unificación visual IDE en `pages/index.js` y los 4 módulos de diagnóstico.

*(Al finalizar cada fase: compilar con `npx next build --webpack` con código `0`, hacer commit atómico y subir a `novus` y `origin`).*
