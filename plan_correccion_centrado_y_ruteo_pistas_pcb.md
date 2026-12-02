# Plan de Implementación Detallado: Centrado Exacto de Imagen, Ruteo Ortogonal PCB con Chaflán (90°/45°), Pistas Arrastrables y Modo "Consulta"

Este documento contiene el diagnóstico de causas raíz y las instrucciones exactas paso a paso para que otro modelo de IA implemente las mejoras en `components/BoardviewRatsnest.jsx`, `components/VisorMapeoPCB.js` y `pages/index.js`, cuidando al máximo el **rendimiento de CPU/GPU en PCs modestas** y la **cuota gratuita de Firebase Spark + Vercel Hobby**.

---

## 1. Diagnóstico Exacto de los Problemas Detectados en el Código Actual

1. **¿Por qué la imagen aparece corrida hacia la derecha al entrar en Modo Consulta ("Solo Ver")?**
   - **Causa Raíz A (Condición de carrera en `placaSizeRef`):** En `components/VisorMapeoPCB.js` (líneas `993-1004`), `img.onload` llama a `setPlacaSize({ w, h })` y en el siguiente frame ejecuta `fitToView()`. Sin embargo, `fitToView()` (línea `983`) lee `placaSizeRef.current.w`, el cual **aún vale `1024` por defecto** si el `useEffect` que sincroniza `placaSizeRef` todavía no corrió. Cuando una foto real mide p. ej. `1600×900` o `1920×1080`, `fitToView()` calcula el centrado `x = (cw - 1024 * z) / 2`, dejando la imagen desplazada hacia la derecha.
   - **Causa Raíz B (`sidebarAbierto` inicializado en `true`):** En la línea `488`, `sidebarAbierto` inicia siempre en `true` (`390px` a la derecha). Al abrir en modo `'vista'`, el primer cálculo de dimensiones ocurre antes o durante el cierre del sidebar y el cambio de ancho del `<svg>` no dispara un nuevo `fitToView()`.

2. **¿Por qué en el Moto G24 (con 3 o 4 pads en la misma línea) se dibujó una curva horrible y dejó pads sin tocar?**
   - **Causa Raíz Matemática en `components/BoardviewRatsnest.jsx` (líneas `45-51`):** La función `construirPathSuave` usaba curvas Bézier cuadráticas `Q curr.x curr.y midX midY`. En SVG, el punto `curr` de un comando `Q` actúa como **punto de control externo** y **la curva jamás pasa por encima de `curr`**, quedando flotando en el aire lejos de los pads intermedios.
   - **Causa Raíz Topológica:** Usar una sola cadena lineal en lugar de un **Árbol de Expansión Mínima (MST)** impide ramificaciones en `"T"` cuando una pista va del FPC a un filtro, una bobina y un TestPoint. Además, trazar diagonales libres cruza visualmente por encima de otros pads que no pertenecen a esa red.

3. **Barra superior en Modo `"Solo Ver"`:**
   - El selector `Escala: Diodo | Voltios | uA | Ohmios` (líneas `3462-3494` de `VisorMapeoPCB.js`) sigue visible en `esModoVista`, pese a que en ese modo no se mide y el tooltip flotante al pasar el mouse ya muestra las **4 escalas simultáneamente** (líneas `5212-5235`).
   - El nombre `"Solo Ver"` es poco técnico; debe renombrarse a **`🔍 Consulta`** (y **`🔍 Modo Consulta`** en la portada).

---

## 2. Opciones de Diseño Evaluadas (Con Recomendación Óptima)

### A. Geometría de las Pistas (Cómo evitar cruzar otros pads)
- **Opción A1 — Ruteo Ortogonal 90° con Chaflán de 45° en las Esquinas *(RECOMENDADA — Estilo PCB / Borneo Pro)*:**
  Las pistas viajan en tramos horizontales y verticales (`0°` y `90°`), pero cada esquina de `90°` se recorta con un **chaflán limpio a `45°`** (`8px`–`12px`), exactamente igual que las pistas de cobre reales de una placa madre. Evita ángulos agudos feos y es facilísimo de alinear entre filas de componentes.
- **Opción A2 — Ruteo Octogonal 45° puro:**
  Sale a `45°` desde el pad hasta alcanzar la altura del destino y sigue recto. Es válido en CAD, pero sobre fotos de microscopio suele cruzar pads vecinos en diagonal si hay conectores FPC densos.
  👉 **Instrucción a implementar:** Usar **Opción A1 (Ortogonal 90° con Chaflán 45° automático en cada vértice)**.

### B. Edición Manual del Recorrido (Jalar / Arrastrar la línea)
- **Opción B1 — Nodos Guía / Codos Arrastrables con Imán Ortogonal *(RECOMENDADA)*:**
  Cada tramo entre dos pads conectados de la red activa muestra en **Modo Estudio (`🛠️`)**:
  1. Un tirador central **`+` (círculo pequeño)** en mitad de cada segmento recto: al agarrarlo y arrastrarlo hacia un espacio libre, crea automáticamente un desvío/puente ortogonal chaflanado por ese punto.
  2. Tiradores **`◆` (diamante)** en cada codo creado: al arrastrarlos mueven la esquina con **imán suave (`snap` de `6px`) a horizontal/vertical (`90°`)** respecto a los puntos vecinos (y si mantienes `Shift`, permite diagonal exacta a `45°`).
  3. **Doble clic** sobre cualquier codo `◆` lo elimina (simplificando la línea), y un botón compacto `↺ Reset Ruta` devuelve la pista seleccionada a su trazado automático.
- **Persistencia en Firestore (Free-Tier Safe):**
  Solo se guardan en `sectores[sectorPlaca].rutasRedes` los puntos de las líneas que el usuario haya arrastrado manualmente. Formato ultraligero:
  ```json
  "rutasRedes": {
    "A__LCM_LEDA": {
      "pin_101:1__smd_205:1": [{ "x": 310, "y": 145 }, { "x": 420, "y": 145 }]
    }
  }
  ```
  Ocupa **0 bytes** para pistas automáticas y **~60 bytes** por pista editada a mano.

### C. Diferenciación Visual de la Línea Activa (Bajo Consumo de Recursos)
- **Prohibido usar `filter: drop-shadow(...)` animado** (causa alto uso de GPU en laptops sin gráfica dedicada).
- **Solución Ligera (`< 1% CPU/GPU`):**
  1. **Redes inactivas** (cuando `Hilos: Todas` está encendido): 100% estáticas, sin animaciones ni filtros.
  2. **Red activa seleccionada (`activeNetName`):**
     - Capa 1: Borde oscuro estático de contraste (`#000000`, `opacity: 0.75`).
     - Capa 2: Pista continua sólida del color de la categoría (con leve respiración de `opacity` entre `0.8` y `1.0`).
     - Capa 3: Trazo interior fino blanco/cian con `stroke-dasharray: 8 18` y animación CSS pura `stroke-dashoffset` (`1.3s linear infinite`) que simula el **recorrido/flujo eléctrico** a lo largo de todos los tramos y ramificaciones sin recalcular JS ni usar filtros `blur`.

---

## 3. Instrucciones Exactas de Implementación Paso a Paso

### PASO 1: Corregir el Centrado de Imagen en `components/VisorMapeoPCB.js`

1. **Inicializar `sidebarAbierto` acorde a `modoInicial`** (alrededor de la línea `488`):
   - **Antes:**
     ```javascript
     const [sidebarAbierto, setSidebarAbierto] = useState(true);
     ```
   - **Después:**
     ```javascript
     const [sidebarAbierto, setSidebarAbierto] = useState(() => modoInicial !== 'vista');
     ```

2. **Permitir dimensiones directas en `fitToView` y actualizar `placaSizeRef` / `esquemaSizeRef` síncronamente** (alrededor de las líneas `975-1020`):
   ```javascript
   const fitToView = useCallback((overrideSize = null) => {
     const svg = svgRef.current;
     if (!svg) return;
     const rect = svg.getBoundingClientRect();
     if (!rect.width || !rect.height) return;
     const cw = rect.width;
     const ch = rect.height;
     const pad = 48;

     const sizeFuente = (overrideSize && overrideSize.w && overrideSize.h)
       ? overrideSize
       : (capaActiva === 'esquema' ? esquemaSizeRef.current : placaSizeRef.current);

     const baseW = sizeFuente?.w || 1024;
     const baseH = sizeFuente?.h || 1024;

     const scale = Math.min((cw - pad) / baseW, (ch - pad) / baseH);
     const z = Math.max(0.15, Math.min(4, scale));
     setZoom(z);
     setPosicion({
       x: Math.round((cw - baseW * z) / 2),
       y: Math.round((ch - baseH * z) / 2)
     });
   }, [capaActiva]);
   ```
3. **Actualizar `img.onload` de Placa y Esquema** (líneas `993-1020`):
   - Asignar **síncronamente** `placaSizeRef.current = { w, h };` **antes** de `setPlacaSize({ w, h })`, y llamar `fitToView({ w, h })` en un doble `requestAnimationFrame` (para garantizar que el contenedor flex del modal fullscreen ya tenga su ancho definitivo sin sidebar):
   ```javascript
   useEffect(() => {
     if (!activeImgPlacaUrl) return;
     let cancelado = false;
     const img = new Image();
     img.onload = () => {
       if (cancelado) return;
       const w = img.naturalWidth || img.width || 1024;
       const h = img.naturalHeight || img.height || 1024;
       placaSizeRef.current = { w, h };
       setPlacaSize({ w, h });
       if (capaActiva === 'placa') {
         requestAnimationFrame(() => {
           requestAnimationFrame(() => {
             if (!cancelado) fitToView({ w, h });
           });
         });
       }
     };
     img.onerror = () => {
       placaSizeRef.current = { w: 1024, h: 1024 };
       setPlacaSize({ w: 1024, h: 1024 });
     };
     img.src = activeImgPlacaUrl;
     return () => { cancelado = true; };
   }, [activeImgPlacaUrl, fitToView, capaActiva]);
   ```
   *(Hacer exactamente lo mismo con `esquemaSizeRef.current = { w, h }` en el `useEffect` de `imgEsquemaUrl`).*

4. **Re-centrar suavemente al conmutar `sidebarAbierto` o `esModoVista`:**
   - Agregar un `useEffect` que observe `[esModoVista, sidebarAbierto]`: cuando el ancho del contenedor SVG cambie por abrir/cerrar el panel lateral (después del primer montaje), desplazar `posicion.x` en `(nuevoAncho - anchoPrevio) / 2` (usando un `ref` del último `rect.width` del SVG) para que la placa **permanezca clavada en el centro visual** de la zona disponible sin perder el zoom actual del técnico.

---

### PASO 2: Renombrar `"Solo Ver"` a `"🔍 Consulta"` y Ocultar Escalas en ese Modo

1. **En `pages/index.js` (Portada de Boardview, alrededor de la línea `4406`):**
   - Cambiar `"👁️ Solo Ver / Consultar"` por **`"🔍 Modo Consulta"`** y la descripción a: *"Plano guía limpio al 100% de pantalla: pasa el cursor sobre cualquier pin para ver todas sus escalas y recorrido de pista."*
   - Actualizar también el texto de ayuda del botón `?` en `pages/index.js` para usar `🔍 Consulta`.

2. **En `components/VisorMapeoPCB.js`:**
   - En el conmutador superior (alrededor de la línea `3205`), cambiar `"👁️ Solo Ver"` por **`"🔍 Consulta"`**.
   - Envolver todo el bloque del **Selector de Escalas de Medición** (`Escala: Diodo | Voltios | uA | Ohmios` y el `<div style={styles.divider} />` previo, alrededor de las líneas `3459-3496`) dentro de `{!esModoVista && ( ... )}`:
     - Así, en `🔍 Consulta`, esos 4 botones desaparecen de la barra superior porque el tooltip flotante ya muestra las 4 escalas completas al pasar el cursor sobre cualquier pad.

---

### PASO 3: Reescribir `components/BoardviewRatsnest.jsx` (MST + Ortogonal 90° con Chaflán 45° + Edición Arrastrable + Flujo Ligero)

Reemplazar la lógica interna de `components/BoardviewRatsnest.jsx` con la siguiente arquitectura exacta:

#### 3.1 Algoritmo de Conexión Garantizada para 2, 3, 4 o N pads (Árbol MST de Prim)
- Cada pad de la misma red en la cara actual tiene `padKey = "${comp.id}:${pad.id}"`, `x = comp.x + pad.x_rel + pad.w / 2`, `y = comp.y + pad.y_rel + pad.h / 2`.
- Si una red tiene `N >= 2` pads, construir un **Árbol de Expansión Mínima (Prim)** usando distancia Manhattan `|a.x - b.x| + |a.y - b.y|`:
  1. Iniciar conjunto `conectados = [pads[0]]` y `pendientes = pads.slice(1)`.
  2. Mientras `pendientes.length > 0`, buscar el par `(u ∈ conectados, v ∈ pendientes)` de menor distancia Manhattan, agregar la arista `(u, v)` y mover `v` a `conectados`.
- **Resultado:** Se obtienen `N - 1` tramos (`edges`) que conectan **100% de los pads pasando exactamente por el centro de cada uno**, permitiendo uniones en `"T"` limpias cuando hay 3, 4 o más pads (como en el Moto G24).
- Para cada arista `(u, v)`, generar un ID canónico estable ordenando `u.padKey` y `v.padKey` alfabéticamente:
  - `[pIni, pFin] = u.padKey < v.padKey ? [u, v] : [v, u]`
  - `edgeKey = "${pIni.padKey}__${pFin.padKey}"`

#### 3.2 Generador de Ruta Ortogonal Automática + Chaflán de 45° (`construirPathPcbChaflan`)
1. **Puntos intermedios por defecto (cuando la arista NO tiene nodos manuales guardados):**
   - Dados `pIni(x1, y1)` y `pFin(x2, y2)`:
   - Si `Math.abs(x2 - x1) <= 4` o `Math.abs(y2 - y1) <= 4`: no necesita codo (`nodos = []`).
   - En caso contrario, generar un **tramo en Z ortogonal equilibrado** (horizontal-vertical-horizontal si `|dx| >= |dy|`, o vertical-horizontal-vertical si `|dy| > |dx|`):
     - Si `|dx| >= |dy|`: `midX = Math.round((x1 + x2) / 2)` → `nodosAuto = [{ x: midX, y: y1 }, { x: midX, y: y2 }]`.
     - Si `|dy| > |dx|`: `midY = Math.round((y1 + y2) / 2)` → `nodosAuto = [{ x: x1, y: midY }, { x: x2, y: midY }]`.
2. **Función `construirPathPcbChaflan(vertices, chaflan = 9)`:**
   - Recibe `vertices = [pIni, ...nodos, pFin]`.
   - Si `vertices.length === 2`: retorna `` `M ${v0.x} ${v0.y} L ${v1.x} ${v1.y}` ``.
   - Para cada vértice interior `V_i` (`1 <= i <= vertices.length - 2`):
     - Calcula `dx1 = V_i.x - V_{i-1}.x`, `dy1 = V_i.y - V_{i-1}.y`, `L1 = Math.hypot(dx1, dy1)`.
     - Calcula `dx2 = V_{i+1}.x - V_i.x`, `dy2 = V_{i+1}.y - V_i.y`, `L2 = Math.hypot(dx2, dy2)`.
     - Si `L1 < 2` o `L2 < 2`, dibuja `L V_i.x V_i.y`.
     - Calcula el recorte de esquina `c = Math.min(chaflan, L1 * 0.42, L2 * 0.42)`.
     - Punto de entrada al chaflán: `inX = V_i.x - (dx1 / L1) * c`, `inY = V_i.y - (dy1 / L1) * c`.
     - Punto de salida del chaflán: `outX = V_i.x + (dx2 / L2) * c`, `outY = V_i.y + (dy2 / L2) * c`.
     - Concatena `L ${inX.toFixed(1)} ${inY.toFixed(1)} L ${outX.toFixed(1)} ${outY.toFixed(1)}`.
   - Finaliza siempre en `L ${pFin.x} ${pFin.y}`.
   - **Resultado visual:** Todas las líneas son rectas ortogonales limpias con esquinas biseladas a **45° estilo pista PCB real**, sin curvas deformes y tocando exactamente todos los pads.

#### 3.3 Edición Interactiva Arrastrable (Solo en Modo Estudio `editable === true` y sobre la Red Activa)
Recibir en `<BoardviewRatsnest />` las props adicionales:
- `caraPlaca = 'A'`
- `rutasRedes = {}` (mapa guardado en el sector activo)
- `editable = false` (`puedeEditarMapa && tool === 'select' && !pinFpcActivoParaVincular`)
- `getCanvasCoords` (función existente en `VisorMapeoPCB.js` para convertir eventos de mouse a coordenadas SVG)
- `onActualizarRutaArista(rutaNetKey, edgeKey, nuevosNodos)` (callback para guardar cambios; si `nuevosNodos === null`, resetea esa arista).

**Comportamiento de arrastre fluido sin lag:**
1. Cuando `editable === true` y `ruta.esActiva === true`, mostrar sobre cada arista de la red activa:
   - **En cada codo `nodos[idx]`:** un pequeño rombo/círculo cian (`className="interactive-handle"`, `pointerEvents: 'auto'`, `cursor: 'grab'`).
     - Al arrastrar (`onMouseDown` → listener temporal en `window` para `mousemove` y `mouseup`):
       - Aplica **Snap Ortogonal Magnético (`UMBRAL_SNAP = 7px`)**: si `Math.abs(coord.x - vecino.x) < 7`, clava `x = vecino.x` (ángulo exacto de 90°); igual para `y = vecino.y`. Si el usuario mantiene `Shift`, clava ángulo de `45°` respecto al punto previo.
       - Durante el `mousemove`, actualiza un estado local efímero `dragRutaTemp` dentro de `BoardviewRatsnest` (para que **NO re-renderice todo `VisorMapeoPCB` a 60fps** — rendimiento instantáneo) y solo al soltar el mouse (`mouseup`) invoca `onActualizarRutaArista(...)` una única vez + `guardarSnapshotHistorial()`.
     - **Doble clic (`onDoubleClick`)** sobre un codo: elimina ese nodo de `nodos` (si era un desvío innecesario).
   - **En el punto medio de cada segmento recto `(V_k, V_{k+1})`:** un pequeño tirador `+` semitransparente (`r="4"`, `pointerEvents: 'auto'`, `cursor: 'pointer'`).
     - Al arrastrarlo, si la arista aún estaba en modo automático, materializa sus nodos base e inserta un nuevo nodo en esa posición para desviar el tramo por donde el usuario quiera esquivando los demás pads.

#### 3.4 Animación Ultraligera de Recorrido / Pulso en la Línea Activa
Dentro de `<BoardviewRatsnest />`, incluir un `<style>` mínimo con CSS compositado:
```css
@keyframes pcbSignalFlow {
  from { stroke-dashoffset: 26; }
  to { stroke-dashoffset: 0; }
}
@keyframes pcbTracePulse {
  0%, 100% { opacity: 0.82; }
  50% { opacity: 1; }
}
.pcb-trace-active-base {
  animation: pcbTracePulse 1.8s ease-in-out infinite;
}
.pcb-trace-active-flow {
  stroke-dasharray: 7 19;
  animation: pcbSignalFlow 1.1s linear infinite;
}
```
- **Para redes NO activas:** Renderizar solo el `<path>` de borde negro + `<path>` sólido de color de categoría (0 animaciones, 0 `drop-shadow`).
- **Para la red ACTIVA (`ruta.esActiva`):**
  1. `<path>` borde negro de contraste (`strokeWidth = 4.4`).
  2. `<path className="pcb-trace-active-base">` continuo en el color de la categoría o cian brillante (`strokeWidth = 2.4`).
  3. `<path className="pcb-trace-active-flow">` encima en blanco/cian claro (`#e0f2fe`, `strokeWidth = 1.5`), creando el efecto visual limpio de señal recorriendo toda la pista y sus derivaciones sin gastar recursos de la PC.

---

### PASO 4: Persistencia de `rutasRedes` por Sector en `components/VisorMapeoPCB.js`

1. **Crear estado `rutasRedes` sincronizado con el sector activo:**
   ```javascript
   const [rutasRedes, setRutasRedes] = useState(() => {
     const secInit = sectorInicial || 'Placa Completa';
     return (sectoresIniciales && sectoresIniciales[secInit]?.rutasRedes) || {};
   });
   ```
2. **Preservar `rutasRedes` en los 4 puntos donde se leen/escriben sectores en `VisorMapeoPCB.js`:**
   - En el `useEffect` de `sectoresIniciales` (línea ~`585`): `setRutasRedes(secData.rutasRedes || {});`
   - En el `useEffect` de auto-persistencia `onCambios` (línea ~`935`): incluir `rutasRedes` dentro de `[sectorPlaca]: { ..., componentes, rutasRedes }`.
   - En `reasignarSector` (línea ~`2776`) y `cambiarSector` (líneas ~`2860-2890`): guardar `rutasRedes` del sector saliente y cargar `destino.rutasRedes || {}` al cambiar de sector.
   - En el botón `Guardar Boardview` (línea ~`3630`): incluir `rutasRedes` dentro de `sectoresConsolidados[sectorPlaca]`.
3. **Agregar botón rápido `"↺ Resetear Pista"` en la barra `layerBar` (solo cuando `puedeEditarMapa && activeNetName` y esa red tenga ruta manual guardada):**
   - Permite volver al ruteo ortogonal automático de esa red con 1 clic si el usuario quiere rehacerla desde cero.

---

## 4. Checklist de Validación Final

- [ ] **Centrado perfecto:** Abrir un modelo directamente en **`🔍 Consulta`** centra la imagen exactamente en medio de la pantalla al primer intento (tanto fotos horizontales como verticales).
- [ ] **Sin botones innecesarios en `🔍 Consulta`:** El botón dice **`🔍 Consulta`** (no `"Solo Ver"`) y el selector de escalas (`Diodo / Voltios / uA / Ohmios`) no aparece en la barra superior de ese modo; el tooltip sigue mostrando las 4 escalas al pasar el mouse.
- [ ] **Conexión perfecta de 3, 4 o más pads (caso Moto G24):** Todos los pads con el mismo `netName` quedan unidos pasando exactamente por el centro de cada pad mediante tramos ortogonales de 90° con chaflán de 45°, sin curvas deformes en el aire.
- [ ] **Arrastre manual de pistas:** En `🛠️ Estudio`, al seleccionar una red, se pueden arrastrar sus codos `◆` o puntos medios `+` para esquivar otros pads manteniendo ángulos limpios de 90°/45°, y el recorrido queda guardado en el sector.
- [ ] **Rendimiento fluido:** El recorrido animado de la línea activa usa únicamente `stroke-dashoffset` y `opacity` (sin `drop-shadow` animado), manteniendo 60 FPS fluidos y bajo uso de CPU.
