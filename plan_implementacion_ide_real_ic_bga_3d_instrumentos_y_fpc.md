# Plan de Implementación: Rediseño IDE Real (Instrumentos Plegables + FPC Batería Limpio), Matriz IC/BGA Calibrada (2D/3D con Punto Guía y Rayos X) y Conectores FPC/Batería 3D en Boardview

> **Nota para nueva sesión:** Este plan está diseñado para ejecutarse fase por fase en un chat limpio, respetando estrictamente los **4 pilares de [`AGENTS.md`](AGENTS.md)**:
> 1. **\$0 en Vercel Hobby + Firebase Spark** (100% cliente, retrocompatible con datos guardados).
> 2. **60 FPS en PCs modestas / 0% CPU en reposo** (WebGL bajo demanda, `useRef` en arrastres).
> 3. **Estándar visual IDE real (cero AI slop):** superficies `#090a0c`, `#111317`, `#161920`, bordes `1px solid #1f242d`, **sin botones arcoíris saturados** (acento único azul `#3b82f6` / `#93c5fd`, gris `#4b5563` reservado para GND, rojo coral `#ef4444` exclusivo para selección activa o corto), cero emojis UI, solo iconos `lucide-react`.
> 4. **Documentación viva obligatoria:** actualizar `utils/ayudaBoardviewData.js` al cerrar cada fase.
>
> **Compilación en Windows:** Usar siempre `$env:PATH = "C:\Program Files\nodejs;$env:PATH"; & "C:\Program Files\nodejs\npx.cmd" next build --webpack` (evita el bug de junctions de Turbopack en Windows). Push a `novus` (despliegue Vercel `diag`) y `origin`.

---

## FASE 1: Barra Plegable de Instrumentos (DMM + MC-Meter) y Limpieza IDE Real de `FPC Batería`

### Problema diagnosticado en captura real
1. Los paneles `MARSHALL DMM PRO` y `MARSHALL MC-METER PRO` ocupan permanentemente ~230 px arriba de las pestañas de librería, **recortando a la mitad el conector de `FPC Batería`** y obligando a hacer scroll.
2. Aunque se quitaron emojis y gradientes, persisten **botones arcoíris saturados** (`SELECT` naranja sólido, `OSCILOGRAMA` cian, `ESCRITORIO` verde, `OBS` azul, `Diodo` naranja, `Diagnóstico` rojo sólido, `Híbrido Lugs` naranja, `Ambos` verde, y pines rellenos de colores chillones) que rompen la coherencia con la pestaña `Boardview`.

### 1.1 Instrumentos Plegables (`pages/index.js`)
- Agregar estado persistente en `localStorage` (`marshall_instrumentos_abiertos`, por defecto **`false`**):
  - **Estado colapsado (1 sola barra de `36px` de altura, `#111317`, borde `1px solid #1f242d`):**
    - Izquierda: indicador compacto en vivo **`DMM: {valor || '---'}`** + botón discreto `Conectar/Desconectar`.
    - Centro: indicador compacto en vivo **`MC-METER: {vbus}V · {ibus}A`** + botón discreto `Conectar/Desconectar`.
    - Derecha: botón limpio **`Instrumentos ▾`** (`ChevronDown` / `ChevronUp` de `lucide-react`) para desplegar u ocultar ambos displays en 1 clic.
  - **Estado desplegado:** muestra el área 50/50 de `MARSHALL DMM PRO` + `MARSHALL MC-METER PRO`, limpiando sus botones internos (`SELECT`, `OSCILOGRAMA`, `ESCRITORIO`, `OBS`, `FLOTANTE`) a botones mate `#161920` con borde `1px solid #2b3240` y estado activo `#162032` / `#3b82f6` (sin pills arcoíris ni radios excesivos).

### 1.2 Limpieza IDE Real y Encuadre Sin Recorte en `FPC Batería` (`components/FPCBateria.js` + contenedor en `pages/index.js`)
- **Controles de barra superior (`Diodo | uA | Ohmios`, `Grabar | Diagnóstico`, `Híbrido Lugs | Doble Fila B2B | Fila Simple`, `Nombres | Valores | Ambos`):**
  - Reemplazar todos los fondos saturados (`#f59e0b`, `#ef4444`, `#10b981`) por el mismo selector segmentado IDE del Boardview (`#090a0c` contenedor, `1px solid #1f242d`, botón activo `#1f242d` o `#162032` con borde `#3b82f6` y texto `#93c5fd`; único botón con acento rojo sutil solo para advertencia de corto o borrar).
- **Rediseño técnico del SVG del conector de batería:**
  - Usar paleta sobria de ingeniería: carcasa oscura `#0d0f13` con borde `#2b3240`, contactos metálicos dorados mate (`#b89758`) o color semántico de familia **en una franja/borde lateral de 3 px** en vez de rellenar el pin entero con amarillo/morado/cian chillón.
  - Reservar `#4b5563` estrictamente para `GND` y `#ef4444` estrictamente para el **pin seleccionado / en corto**.
  - Ajustar `viewBox` y altura máxima responsiva (`maxHeight: '280px'`) para que, junto con los instrumentos colapsados, **el conector completo + datos del pin activo quepan 100% visibles sin scroll**.

---

## FASE 2: Generador de Matriz IC / BGA Calibrada en Boardview (2D + Punto Guía Blanco + Rayos X)

### Arquitectura de Datos (100% retrocompatible con Firestore Spark)
Un único componente `IC` en `componentes[]` almacena el encapsulado **y** toda su matriz de pads/balls, evitando cualquier desfase entre pads y chip:
```javascript
{
  id: 'ic_1710000000',
  nombre: 'U1425',
  tipo: 'IC',
  cara: 'A',
  x: 320, y: 210, w: 112, h: 112,
  esquinaGuia: 'TL',          // 'TL' | 'TR' | 'BL' | 'BR' (punto blanco Pin 1)
  bgaConfig: {                // Opcional: presente si tiene matriz generada
    filas: 8,
    cols: 8,
    margenX: 10,              // Ajuste fino en px desde borde del IC al centro de la 1ª/última columna
    margenY: 10,
    escalaBall: 0.62,         // Diámetro relativo del ball respecto al pitch (0.35 - 0.85)
    etiquetado: 'bga'         // 'bga' (A1..H8 sin I,O,Q,S,X,Z) | 'qfn' (1..N perimetral)
  },
  pads: [
    { id: 'A1', forma: 'circle', x_rel: 6, y_rel: 6, w: 8, h: 8, netName: 'U1425_A1', tipo: 'DATA', ... },
    // ...
  ]
}
```

### 2.1 Nuevo módulo puro: `utils/icMatrixGenerator.js`
- **`generarEtiquetasFilasBGA(n)`:** Genera letras estándar JEDEC (`A, B, C, D, E, F, G, H, J, K, L, M, N, P, R, T, U, V, W, Y, AA...` omitiendo `I, O, Q, S, X, Z`).
- **`generarPadsMatrizBGA({ w, h, filas, cols, margenX, margenY, escalaBall, esquinaGuia, nombreIC, padsOmitidosSet })`:**
  - Calcula `pitchX = cols > 1 ? (w - margenX * 2) / (cols - 1) : 0` y `pitchY = filas > 1 ? (h - margenY * 2) / (filas - 1) : 0`.
  - Diámetro del ball = `Math.max(4, Math.min(pitchX || w, pitchY || h) * escalaBall)`.
  - Respeta `esquinaGuia` (`TL`, `TR`, `BL`, `BR`) para que `A1` nazca exactamente en la esquina del punto blanco.
  - Soporta **huecos / balls ausentes** (`padsOmitidosSet`): permite desactivar posiciones vacías del BGA real.
- **`generarPadsPerimetralQFN({ w, h, pinesLado, margen, anchoPad, largoPad, esquinaGuia, nombreIC })`:**
  - Genera pines perimetrales (QFN / QFP) numerados en sentido antihorario desde la esquina del punto blanco.
- **`recalcularPosicionPadsIC(comp, nuevaConfig)`:**
  - Al cambiar `margenX`, `margenY`, `escalaBall` o redimensionar el rectángulo del IC sobre la foto, **reposiciona todos los pads manteniendo intactos sus `netName` y mediciones ya guardadas**.

### 2.2 Nuevo panel modal/popover compacto en Estudio: `components/boardview/ModalGeneradorIC.jsx`
- Flujo de proporción exacta sobre la foto real (cero desfase):
  1. En **Modo Estudio**, trazas el rectángulo `IC (U)` directamente sobre el borde real del chip en tu fotografía (o seleccionas un `IC` existente).
  2. Desde el panel derecho (o botón **`Configurar Matriz BGA / QFN`**), abres `ModalGeneradorIC` (flotante lateral para seguir viendo la foto en vivo detrás):
     - Tipo: **`BGA (Rejilla)`** o **`QFN (Perimetral)`**.
     - `Filas` × `Columnas` (o pines por lado en QFN).
     - Selector visual de **Esquina Punto Guía Blanco (`TL | TR | BL | BR`)**.
     - Sliders en vivo sobre la foto: **`Margen X`**, **`Margen Y`** y **`Tamaño de Ball`** → mueves el slider viendo la foto real detrás hasta que cada círculo caiga pixel por pixel sobre los pads de tu placa.
     - Mini-cuadrícula interactiva opcional para **hacer clic y quitar balls ausentes** (huecos centrales típicos de PMICs y CPUs).
     - Preserva nombres de red y mediciones si re-calibras un IC ya mapeado.

### 2.3 Renderizado 2D en `components/VisorMapeoPCB.js` (Punto Guía Blanco + Conmutador `ICs: Rayos X | Montados | Ocultos`)
- Agregar control discreto en la barra inferior de capas (Modo Consulta y Estudio): **`IC: Rayos X | Sólido | Solo Pads`**.
- **Punto guía blanco (Pin 1):** En el `<g>` del componente `IC`, dibujar un círculo blanco nítido (`fill="#f3f4f6"`, `stroke="#090a0c"`) en la esquina `comp.esquinaGuia || 'TL'`, visible en los 3 modos.
- **Nombre del IC (`U1425`):**
  - En **`Sólido` (IC Montado):** cuerpo oscuro mate `#161920` con opacidad `0.94`, borde `#4b5563`, punto guía blanco y designador `U1425` centrado y nítido.
  - En **`Rayos X` (por defecto cuando tiene matriz de pads):** cuerpo muy sutil (`rgba(20, 23, 30, 0.28)`), contorno perimetral, punto guía blanco en la esquina, etiqueta `U1425` en el borde superior del chip (para no tapar los balls centrales) y **todos los pads circulares clicables** debajo.
  - En **`Solo Pads`:** oculta el relleno del encapsulado y deja solo el contorno punteado, el punto blanco y los pads.

---

## FASE 3: Renderizado 3D Realista de IC (Punto Guía Blanco + Balls + Modo Rayos X / Levantar IC) y Conectores FPC/Batería 3D

### 3.1 IC 3D Realista en `components/boardview/Visor3DProceduralPCB.jsx`
- Agregar botón en la barra inferior 3D: **`IC: Montado | Rayos X | Sin IC`** (3 estados limpios en 1 clic):
  1. **Sobre la PCB:** Todos los pads circulares del IC (`circlePadsInstanced`) se dibujan en la superficie de la placa (dorados, grises GND o rojo coral `#ef4444` si están en la red activa).
  2. **Balls metálicos 3D (esferas de soldadura):** Nuevo `InstancedMesh` ligero con `THREE.SphereGeometry(0.42, 12, 10)` (`1 solo draw call` para todos los balls de la placa -> 60 FPS garantizados) colocado justo entre el pad de la PCB y la base del encapsulado del IC. Los balls de la red activa se iluminan en rojo coral (`#ef4444`); el resto en estaño metálico (`#cbd5e1`).
  3. **Cuerpo del IC + Punto Guía Blanco (Pin 1):**
     - **En `Montado`:** Bloque negro epoxi mate (`#181b22`) reposando sobre los balls + **disco blanco (`CylinderGeometry`, `#f3f4f6`) empotrado en la cara superior en `comp.esquinaGuia` (`TL/TR/BL/BR`)** + etiqueta `U1425`.
     - **En `Rayos X`:** El cuerpo negro del IC se renderiza semitransparente (`transparent: true, opacity: 0.22, depthWrite: false`) y el punto blanco se mantiene visible, permitiendo ver **a través del chip** exactamente qué balls y pads debajo están iluminados en rojo coral (y hacer clic directo sobre ellos!).
     - **En `Sin IC`:** Oculta el bloque negro y deja visibles solo los pads sobre la PCB y el borde de referencia + punto blanco, exactamente como si hubieras bajado el IC con estación de aire caliente para medir los pads.

### 3.2 Conectores FPC y FPC Batería 3D Reales en Boardview (`utils/fpcConnectorPresets.js` + `Visor3DProceduralPCB.jsx`)
- Permitir plantar en **Modo Estudio** un componente `Conector` usando presets reales:
  - **FPC B2B Doble Fila** (`N` pines, 2 filas con marco hueco + isla central).
  - **FPC Batería Híbrido** (2 lugs metálicos grandes en los extremos + `N` pines de señal en el centro).
- En **2D:** dibuja los pads y lugs exactos sobre la foto (clicables para asignar `VBAT`, `GND`, `BAT_ID`, `BAT_THM` y seguir sus pistas en toda la PCB).
- En **3D (`Visor3DProceduralPCB.jsx`):**
  - Para `Conector` tipo `fpc_bateria_hibrido`: construye la carcasa plástica negra perimetral + **2 lengüetas metálicas gruesas de potencia (lugs)** + pines dorados centrales individuales, iluminando en rojo coral **únicamente el lug o pin que pertenezca a la línea activa** (mismo nivel de realismo que los capacitores y resistencias SMD).
- Además, en la pestaña independiente **`FPC Batería`** (`components/FPCBateria.js`), agregar un conmutador ligero **`2D | 3D`** reutilizando un mini-visor Three.js bajo demanda para inspeccionar el conector de batería en 3D con los mismos lugs, pines y resaltado rojo coral.

---

## FASE 4: Documentación Viva (`AGENTS.md` Pilar 4) y Validación Final

1. Actualizar `utils/ayudaBoardviewData.js` con fichas buscables y atajos para:
   - **Barra Plegable de Instrumentos (DMM + MC-Meter)**
   - **Matriz IC / BGA Calibrada (Punto Guía Blanco + Rayos X en 2D y 3D)**
   - **Conectores FPC y Batería Híbrido en 2D / 3D**
2. Correr auditoría de cero AI slop (`0` gradientes, `0` `#00ffff`, `0` glows neón, `0` emojis UI, cero botones arcoíris saturados en `FPCBateria`, `DMM` y `MC-Meter`).
3. Verificar build con `npx next build --webpack` (código `0`), hacer commits atómicos por fase y subir a `novus` y `origin`.

---

## Checklist de Verificación por Fase
- [ ] **Fase 1:** Los displays DMM + MC-Meter inician plegados en una sola barra de `36px` con botón para desplegar/ocultar; `FPC Batería` cabe 100% en pantalla sin recortarse y sin botones arcoíris.
- [ ] **Fase 2:** Trazar un `IC (U)` sobre la foto y abrir el generador crea la matriz BGA/QFN proporcional dentro de la caja del chip, con sliders en vivo (`Margen X/Y`, `Tamaño Ball`), esquina de **punto blanco Pin 1** y capacidad de ocultar balls ausentes.
- [ ] **Fase 3:** En 2D y 3D puedes alternar entre **`IC Montado`** (tapa negra con punto guía blanco + nombre), **`Rayos X`** (chip traslúcido mostrando balls y pads rojos debajo) y **`Sin IC`** (solo pads de la placa), y plantar un conector **FPC Batería Híbrido** visible en 3D con lugs metálicos reales.
- [ ] **Fase 4:** Todo queda documentado en el icono `?` (`utils/ayudaBoardviewData.js`) y `npx next build --webpack` termina con código `0`.
