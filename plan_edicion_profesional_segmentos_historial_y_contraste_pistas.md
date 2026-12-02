# Plan de Implementación Detallado: Edición Profesional por Segmentos (Slide Track PCB), Historial `Ctrl + Z / Y`, Guardado Confiable y Animación de Alto Contraste

Este documento detalla las causas raíz exactas de los 4 problemas detectados al editar y visualizar pistas en el Boardview, evalúa las opciones técnicas usadas en software EDA profesional (Altium / KiCad / Borneo) y entrega las instrucciones exactas paso a paso para que otro modelo de IA lo implemente en `components/BoardviewRatsnest.jsx`, `components/VisorMapeoPCB.js` y `pages/index.js`, cuidando **bajo uso de CPU/GPU** y **cuota gratuita de Firebase Spark + Vercel Hobby**.

---

## 1. Diagnóstico Exacto de Causas Raíz en el Código Actual

### Problema A: "Al jalar el círculo cian oscuro se forma una punta (`^`), al mover el cuadradito se deforma/mueve todo, y no se puede arrastrar todo un segmento recto en paralelo"
1. **Causa Raíz Geométrica del Círculo (`iniciarDesvioEnSegmento`, líneas `289-304` de `BoardviewRatsnest.jsx`):**
   - Al arrastrar el círculo central de un segmento recto `A → B`, el código inserta **un único vértice libre `P`** (`nodosConNuevo.splice(segIdx, 0, puntoInicial)`), generando `A → P → B`.
   - Matemáticamente, mover 1 solo punto en medio de una recta rompe los `90°` y crea un **triángulo / punta aguda (`^`)** con dos diagonales que vuelven a cruzar otros pads.
2. **Causa Raíz del Cuadradito / Rombo (`iniciarArrastreNodo`, líneas `252-287` de `BoardviewRatsnest.jsx`) y Orden de Capas (`VisorMapeoPCB.js`, línea `4782`):**
   - En un ruteo ortogonal (`90°`), cada codo comparte coordenada `X` o `Y` con sus dos vértices vecinos. Mover un vértice aislado sin desplazar solidariamente el extremo opuesto de su segmento inclina **ambos tramos adyacentes** al mismo tiempo.
   - Además, `<BoardviewRatsnest />` se renderiza **debajo** de `componentesVisibles` (`línea 4782` de `VisorMapeoPCB.js`). Cuando un tirador queda cerca de un pad cuadrado SMD, el clic cae sobre el `<g>` del componente (`línea 4801`), activando `setIsDraggingComp(true)` y **moviendo todo el componente junto con toda la pista**.

### Problema B: "No funciona `Ctrl + Z` para deshacer los cambios hechos en las pistas"
1. **Causa Raíz 1 — Historial incompleto (`VisorMapeoPCB.js`, líneas `689-712` y `2824-2855`):**
   - `historialComps` y `futuroComps` solo guardan copias de `componentes`. El estado `rutasRedes` **no está incluido** en los snapshots, y ni `actualizarRutaArista` ni `resetearRutasRedActiva` llaman a `guardarSnapshotHistorial()`.
   - Al pulsar `Ctrl + Z`, o no ocurre nada, o se deshace un componente viejo sin revertir la pista recién movida.
2. **Causa Raíz 2 — Rebote de `sectoresIniciales` a los `400ms` (`VisorMapeoPCB.js`, líneas `608-620`):**
   - Cada cambio dispara `onCambios` tras `400ms`, actualizando `modeloActivo.boardviewSectores` en `pages/index.js`, lo que devuelve una nueva referencia en la prop `sectoresIniciales`.
   - El `useEffect(..., [sectoresIniciales])` de la línea `608` **carece de guardia de identidad de modelo/sector**, por lo que vuelve a ejecutar `setComponentes(...)` y `setRutasRedes(...)` sobrescribiendo acciones rápidas como `Ctrl + Z`.

### Problema C: "Guardar los cambios del recorrido de las líneas de forma clara y confiable"
1. En `pages/index.js` (líneas `2601-2606`), `guardarBoardviewDB` guarda en Firestore llamando a `guardarModeloActualDB(modeloActualizado, true)`, pero **no llama a `descartarCambiosBoardview()`** del hook `useAutoSave`. Por eso el estado `cambiosPendientesBoardview` puede quedarse pegado en naranja después de guardar, o no reflejar con claridad cuándo hay rutas editadas pendientes de subir a la nube.
2. Falta el atajo estándar `Ctrl + S` dentro de `VisorMapeoPCB.js` en Modo Estudio para guardar rápidamente tras acomodar las pistas.

### Problema D: "La animación del recorrido no se distingue: rectángulos claros (`#e0f2fe`) sobre fondo cian (`#00ffff`)"
1. **Causa Raíz Óptica (Contraste `1.14 : 1`):**
   - El cian puro (`#00ffff`, luminancia `0.787`) y el celeste casi blanco (`#e0f2fe`, luminancia `0.908`) tienen casi el mismo brillo. Los trazos móviles se funden con la base cian y el ojo humano no percibe dirección ni movimiento.
   - Además, `strokeLinecap="round"` redondea y estira los segmentos cortos, haciéndolos parecer manchas difusas en vez de **bloques/rectángulos nítidos ("cuadraditos")** viajando dentro del carril.

---

## 2. Evaluación de Opciones Profesionales y Recomendación Óptima

### 2.1 ¿Cómo se edita el recorrido de una pista en software profesional de PCB (Altium, KiCad, Allegro)?

- **Opción 1A — Deslizamiento Paralelo de Segmentos ("Orthogonal Segment Sliding" + Puente Local con `Alt` / Doble Clic) *(RECOMENDADA — Estándar Industrial EDA)*:**
  - En lugar de jalar vértices sueltos que crean puntas (`^`), el usuario **agarra directamente cualquier tramo horizontal o vertical completo** (mediante una zona táctil invisible ancha + pastilla guía central `══` / `║║` con cursor `↕` o `↔`).
  - **Si jalas un tramo horizontal hacia arriba o abajo:** todo ese tramo recto se traslada en paralelo manteniendo ángulos perfectos de `90°` (con su chaflán automático de `45°` en las esquinas), mientras los tramos perpendiculares vecinos se estiran o encogen solos como rieles telescópicos.
  - **Si el tramo salía directo de un pad fijo:** el algoritmo inserta automáticamente los **2 codos ortogonales ("dogleg")** necesarios para despegar el segmento en paralelo (`┌───┐` en forma de U o Z limpia, **jamás una punta triangular**).
  - **¿Y si un tramo largo cruza un único pad y solo quieres rodear ese pedacito sin mover toda la línea?** Manteniendo **`Alt + Arrastrar`** (o dando **doble clic** sobre el punto donde quieres esquivar y arrastrando), se crea un **Puente / Escalón Ortogonal Local (`_|‾|_` de 4 codos a 90°)** justo en esa zona; luego puedes ensanchar o mover cualquiera de sus lados deslizando sus segmentos.
  - **Auto-fusión inteligente ("Auto-Heal"):** Al soltar el mouse, si deslizaste un segmento hasta alinearlo con otro tramo colineal (`< 6px`), los codos redundantes **se fusionan y desaparecen solos**, dejando la pista limpia sin vértices basura.

- **Opción 1B — Ruteo Interactivo "Dibujar Polilínea clic por clic" (Modo Lápiz):**
  - Obliga a borrar la pista y hacer clic en cada esquina manualmente desde el pad A hasta el pad B. Es más lento cuando la red tiene 4 o 5 pads ramificados.

- **Opción 1C — Edición híbrida (Segmentos + Vértices libres simultáneos):**
  - Mostrar cuadrados y círculos a la vez satura visualmente los conectores FPC pequeños y vuelve a provocar deformaciones diagonales por clic accidental.

👉 **Decisión recomendada:** Implementar **Opción 1A pura (Deslizamiento Paralelo de Segmentos + Puente Local con `Alt + Arrastrar` + Auto-Fusión Colineal)** y renderizar la subcapa de tiradores interactivos **por encima** de `componentesVisibles` para nunca arrastrar un componente SMD por error.

---

### 2.2 Contraste Visual de la Pista Activa y su Animación sobre Fotos Reales de Placas (Verdes, Negras, Azules y Blindajes Plateados)

Las placas de celulares tienen máscaras antisoldante **verde oscuro**, **negro mate** o **azul**, además de **blindajes plateados brillantes** y **pads dorados**. Los **2 bordes exteriores negros** (`#05070d`) ya garantizan separación total contra fondos claros/metálicos y el relleno **cian (`#00e5ff`)** destaca sobre fondos oscuros. El problema está exclusivamente en el **color y forma de los bloques móviles interiores**:

- **Opción 2A — Carril Cian con Rieles Negros + Bloques Rectangulares Rojos Carmesí (`#ff1744`) *(IDEA DEL USUARIO REFINADA — MÁXIMO CONTRASTE COMPLEMENTARIO)*:**
  - **Por qué funciona:** El **Rojo (`0°`)** y el **Cian (`180°`)** son colores exactamente opuestos (complementarios puros en óptica RGB). Sobre una pista cian estable (`#00e5ff`, sin parpadeo de opacidad) delimitada por dos líneas negras (`#000000`), unos bloques rectangulares cortos (`strokeLinecap="butt"`, `stroke-dasharray: 6 16`) en **Rojo Carmesí Vivo (`#ff1744`)** resaltan de inmediato con nitidez quirúrgica sobre placas verdes, negras, azules o plateadas.
  - **Ajuste clave para que se vea limpio y no vibre:** Usar un cian ligeramente más profundo/sólido (`#00d8f6`), quitar el parpadeo de opacidad de la base (dejarla firme al `100%`) y usar `strokeLinecap="butt"` en el `<path>` rojo animado para que sean **cuadraditos/rectángulos definidos** viajando dentro del tubo cian sin tocar ni tapar los bordes negros exteriores.

- **Opción 2B — Carril Cian con Rieles Negros + Bloques Naranja-Fuego / Ámbar Eléctrico (`#ff5500`):**
  - Contraste casi igual de alto que el rojo, con la ventaja semántica de no usar rojo si el técnico asocia el rojo exclusivamente a "corto a tierra / falla".

- **Opción 2C — Carril Cian con Rieles Negros + Bloques Azul Noche / Negro (`#081c24`):**
  - Muy sobrio (parece "huecos" avanzando por el tubo cian), pero llama menos la atención a simple vista en pantallas con mucho zoom alejado.

👉 **Decisión recomendada:** Implementar **Opción 2A como diseño principal** (bordes exteriores negros `#05070d` + pista base cian firme `#00e5ff` + cuadraditos viajeros rojos `#ff1744` con `strokeLinecap="butt"`), dejando una constante `COLOR_PULSO_FLUJO = '#ff1744'` arriba de `BoardviewRatsnest.jsx` por si en el futuro se desea alternar a `#ff5500`. Cero `drop-shadow`, consumo `< 1% GPU`.

---

## 3. Instrucciones Exactas de Implementación Paso a Paso

### PASO 1: Reescribir la Geometría de Edición y el Contraste Visual en `components/BoardviewRatsnest.jsx`

Reemplazar la lógica de edición de nodos sueltos y las capas de estilo en `components/BoardviewRatsnest.jsx` siguiendo estas reglas exactas:

#### 1.1 Garantizar Ortogonalidad Estricta en Rutas Automáticas y Normalización (`normalizarVerticesOrtogonales`)
1. Actualizar `generarNodosOrtogonalesAuto(pIni, pFin)`:
   - `const x1 = Math.round(pIni.x), y1 = Math.round(pIni.y);`
   - `const x2 = Math.round(pFin.x), y2 = Math.round(pFin.y);`
   - Si `x1 === x2 || y1 === y2`: retornar `[]` (ya es 100% horizontal o vertical).
   - Si `Math.abs(x2 - x1) <= 3`: alinear con un pequeño escalón central o retornar `[{ x: x1, y: Math.round((y1 + y2) / 2) }, { x: x2, y: Math.round((y1 + y2) / 2) }]` para que **nunca exista un segmento inclinado** antes de empezar a arrastrar.
   - Si `Math.abs(x2 - x1) >= Math.abs(y2 - y1)`: `midX = Math.round((x1 + x2) / 2)` → `[{ x: midX, y: y1 }, { x: midX, y: y2 }]`.
   - En caso contrario: `midY = Math.round((y1 + y2) / 2)` → `[{ x: x1, y: midY }, { x: x2, y: midY }]`.

#### 1.2 Algoritmo de Deslizamiento Paralelo de Segmento (`deslizarSegmentoOrtogonal`)
Crear la función pura `deslizarSegmentoOrtogonal(verticesBase, segIdx, coordMouse, crearPuenteLocal = false)`:
1. Clonar `pts = verticesBase.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) }))`.
2. Identificar el segmento `A = pts[segIdx]` y `B = pts[segIdx + 1]`.
3. Determinar orientación del segmento base:
   - `esHorizontal = Math.abs(B.x - A.x) >= Math.abs(B.y - A.y);`
4. **Modo Puente Local (`crearPuenteLocal === true`, cuando el usuario presiona `Alt + Arrastrar` sobre un tramo largo `L >= 48px`):**
   - Definir semiancho del puente `half = Math.min(28, Math.max(14, Math.round(L * 0.22)))`.
   - Si `esHorizontal`:
     - Centro `cx` acotado entre `Math.min(A.x, B.x) + half + 6` y `Math.max(A.x, B.x) - half - 6`.
     - Sentido `dir = B.x >= A.x ? 1 : -1`.
     - `xIn = Math.round(cx - dir * half)`, `xOut = Math.round(cx + dir * half)`, `targetY = Math.round(coordMouse.y)`.
     - Insertar los 4 vértices del puente entre `A` y `B`:
       `{ x: xIn, y: A.y }, { x: xIn, y: targetY }, { x: xOut, y: targetY }, { x: xOut, y: B.y }`.
   - Si es vertical (`!esHorizontal`): lógica simétrica sobre `cy`, `yIn`, `yOut`, `targetX = Math.round(coordMouse.x)`.
   - Retornar `pts.slice(1, -1)` (solo los nodos intermedios).
5. **Modo Estándar: Deslizamiento de Todo el Segmento en Paralelo (`crearPuenteLocal === false`):**
   - **Si `esHorizontal` (se mueve en eje `Y` hacia `targetY = Math.round(coordMouse.y)`):**
     - **Imán (`snap` de `6px`):** Si `segIdx > 1` y `Math.abs(targetY - pts[segIdx - 1].y) < 6`, `targetY = pts[segIdx - 1].y`. Si `segIdx + 2 < pts.length` y `Math.abs(targetY - pts[segIdx + 2].y) < 6`, `targetY = pts[segIdx + 2].y`. También hacer snap a `pts[0].y` y `pts[pts.length - 1].y` si está a `< 6px`.
     - Construir `nuevosPts = [...pts]`:
     - **Extremo final (`idxFin = segIdx + 1`):**
       - Si `idxFin === nuevosPts.length - 1` (es `pFin`, fijo en el pad): insertar `{ x: B.x, y: targetY }` justo antes de `pFin`.
       - Si no (es un codo interior): asignar `nuevosPts[idxFin] = { ...nuevosPts[idxFin], y: targetY }`.
     - **Extremo inicial (`idxIni = segIdx`):**
       - Si `idxIni === 0` (es `pIni`, fijo en el pad): insertar `{ x: A.x, y: targetY }` justo después de `pIni`.
       - Si no (es un codo interior): asignar `nuevosPts[idxIni] = { ...nuevosPts[idxIni], y: targetY }`.
   - **Si es vertical (`!esHorizontal`, se mueve en eje `X` hacia `targetX = Math.round(coordMouse.x)`):**
     - Aplicar la lógica exactamente simétrica con `targetX`, haciendo snap de `6px` contra `pts[segIdx - 1].x`, `pts[segIdx + 2].x`, `pts[0].x` y `pts[pts.length - 1].x`, e insertando `{ x: targetX, y: B.y }` antes de `pFin` si `idxFin === ultimo` y `{ x: targetX, y: A.y }` después de `pIni` si `idxIni === 0`.
   - Retornar `nuevosPts.slice(1, -1)`.

#### 1.3 Función de Auto-Limpieza y Fusión Colineal al Soltar (`simplificarNodosOrtogonales(pIni, nodos, pFin)`)
Ejecutar **únicamente en `mouseup`** antes de guardar en `onActualizarRutaArista`:
1. Armar `pts = [{ x: Math.round(pIni.x), y: Math.round(pIni.y) }, ...nodos, { x: Math.round(pFin.x), y: Math.round(pFin.y) }]`.
2. Eliminar puntos consecutivos casi idénticos (`Math.hypot(p.x - prev.x, p.y - prev.y) < 2`), conservando siempre el primero (`pIni`) y el último (`pFin`).
3. Eliminar vértices intermedios colineales redundantes en bucle hasta estabilizar:
   - Para `i` de `1` a `pts.length - 2`:
     - `prev = pts[i - 1]`, `curr = pts[i]`, `next = pts[i + 1]`.
     - Si `(Math.abs(prev.x - curr.x) <= 2 && Math.abs(curr.x - next.x) <= 2)` (los 3 alineados verticalmente) **o** `(Math.abs(prev.y - curr.y) <= 2 && Math.abs(curr.y - next.y) <= 2)` (los 3 alineados horizontalmente): eliminar `curr`.
4. Retornar `pts.slice(1, -1)`.

#### 1.4 Interfaz Visual de Tiradores de Segmento y Separación de Capas (`soloControles` / `soloPistas`)
1. **Eliminar por completo** los antiguos `<circle>` de desvío puntual y los `<rect rotate(45)>` de vértice libre que generaban puntas.
2. Agregar a `<BoardviewRatsnest />` una prop `capaRender = 'ambas'` (`'pistas' | 'controles' | 'ambas'`):
   - En `VisorMapeoPCB.js`:
     - Debajo de `componentesVisibles`: renderizar `<BoardviewRatsnest ... capaRender="pistas" />` (para que los nombres/pads SMD se lean nítidos sobre la línea).
     - **Encima** de `componentesVisibles` (justo después del `.map()` de `componentesVisibles`): renderizar `<BoardviewRatsnest ... capaRender="controles" />` únicamente cuando `puedeEditarMapa && tool === 'select' && !pinFpcActivoParaVincular && activeNetName`.
     - **Beneficio inmediato:** Al arrastrar un segmento de pista, el evento jamás será interceptado por la caja de un componente SMD que esté debajo.
3. **Diseño de cada segmento arrastrable en `capaRender === 'controles'`:**
   - Para cada segmento `(vA, vB)` de `arista.vertices` con longitud `L >= 14`:
     - Recortar `8px` en los extremos que tocan directamente `pIni` o `pFin` (`segIdx === 0` o `segIdx === ultimo`) para **dejar siempre libre el clic directo sobre el pad**.
     - Determinar `esHoriz = Math.abs(vB.x - vA.x) >= Math.abs(vB.y - vA.y)` y `cursor = esHoriz ? 'ns-resize' : 'ew-resize'`.
     - Renderizar un `<line>` transparente de área táctil cómoda (`stroke="transparent"`, `strokeWidth={12}`, `vectorEffect="non-scaling-stroke"`, `style={{ pointerEvents: 'stroke', cursor }}`) que al hacer `onMouseDown` llame a `iniciarArrastreSegmento(e, ruta.rutaNetKey, arista, segIdx)` y al hacer `onDoubleClick` inserte un pequeño puente escalonado limpio (`±18px`) por si el usuario prefiere doble clic en vez de `Alt + Arrastrar`.
     - En el punto medio `(midX, midY)` de los segmentos con `L >= 22`, dibujar una **pastilla guía direccional discreta** (`rect` redondeada `12×4px` si es horizontal o `4×12px` si es vertical, fondo `#0f172a`, borde `#00e5ff`, `pointerEvents: 'auto'`, mismo `cursor` y `onMouseDown`), indicando visualmente que ese tramo entero se desliza como una barra rígida (`↕` / `↔`).

#### 1.5 Nuevo Diseño de Pista de Alto Contraste + Cuadraditos Rojos Viajeros (Cero `drop-shadow`)
En `capaRender === 'pistas'`:
```css
@keyframes pcbSignalFlow {
  from { stroke-dashoffset: 22; }
  to { stroke-dashoffset: 0; }
}
.pcb-trace-active-flow {
  stroke-dasharray: 6 16;
  animation: pcbSignalFlow 0.95s linear infinite;
}
```
Constantes de color en la cabecera de `BoardviewRatsnest.jsx`:
```javascript
const COLOR_RIEL_EXTERIOR = '#05070d';
const COLOR_PISTA_ACTIVA = '#00e5ff';
const COLOR_PULSO_ACTIVO = '#ff1744'; // Rojo carmesí de alto contraste sobre cian
```
Para cada `arista` cuando `ruta.esActiva === true`:
1. **Capa 1 — Rieles negros exteriores de aislamiento contra cualquier color de placa (verde, negra, azul o blindaje plateado):**
   - `<path d={arista.pathD} fill="none" stroke={COLOR_RIEL_EXTERIOR} strokeWidth={5.2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" opacity={0.92} />`
2. **Capa 2 — Cuerpo continuo Cian firme (100% opacidad, sin parpadeo que lave el color):**
   - `<path d={arista.pathD} fill="none" stroke={COLOR_PISTA_ACTIVA} strokeWidth={3.0} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />`
3. **Capa 3 — Cuadraditos / Bloques Rectangulares Rojos en Movimiento (`strokeLinecap="butt"`):**
   - `<path d={arista.pathD} fill="none" stroke={COLOR_PULSO_ACTIVO} strokeWidth={2.0} strokeLinecap="butt" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="pcb-trace-active-flow" />`
   - Nota técnica: `strokeWidth={2.0}` dentro de un cuerpo cian de `3.0px` (que a su vez descansa sobre un riel negro de `5.2px`) deja ver claramente los bordes negros por fuera, los filetes cian a ambos lados y los **rectángulos rojos nítidos** corriendo por el centro de la pista.

*(Para redes inactivas en modo `Hilos: Todas`, mantener únicamente el borde negro de `3.4px` + línea estática `ruta.color` de `1.7px`, sin capa de flujo animado).*

---

### PASO 2: Reparar `Ctrl + Z` / `Ctrl + Y` y Eliminar el Rebote de `sectoresIniciales` en `components/VisorMapeoPCB.js`

#### 2.1 Unificar el Historial (`componentes` + `rutasRedes`)
En `components/VisorMapeoPCB.js` (líneas `688-713`):
1. Cambiar los snapshots del historial para que almacenen objetos `{ componentes, rutasRedes }` (manteniendo retrocompatibilidad por si algún elemento fuera un array directo):
   ```javascript
   const guardarSnapshotHistorial = useCallback(() => {
     setHistorialComps(prev => [
       ...prev.slice(-30),
       { componentes, rutasRedes }
     ]);
     setFuturoComps([]);
   }, [componentes, rutasRedes]);

   const deshacer = useCallback(() => {
     if (historialComps.length === 0) return;
     const snapPrevio = historialComps[historialComps.length - 1];
     setHistorialComps(prev => prev.slice(0, prev.length - 1));
     setFuturoComps(prev => [{ componentes, rutasRedes }, ...prev]);
     if (Array.isArray(snapPrevio)) {
       setComponentes(snapPrevio);
     } else if (snapPrevio && typeof snapPrevio === 'object') {
       if (snapPrevio.componentes !== undefined) setComponentes(snapPrevio.componentes);
       if (snapPrevio.rutasRedes !== undefined) setRutasRedes(snapPrevio.rutasRedes);
     }
   }, [historialComps, componentes, rutasRedes]);

   const rehacer = useCallback(() => {
     if (futuroComps.length === 0) return;
     const snapSiguiente = futuroComps[0];
     setFuturoComps(prev => prev.slice(1));
     setHistorialComps(prev => [...prev, { componentes, rutasRedes }]);
     if (Array.isArray(snapSiguiente)) {
       setComponentes(snapSiguiente);
     } else if (snapSiguiente && typeof snapSiguiente === 'object') {
       if (snapSiguiente.componentes !== undefined) setComponentes(snapSiguiente.componentes);
       if (snapSiguiente.rutasRedes !== undefined) setRutasRedes(snapSiguiente.rutasRedes);
     }
   }, [futuroComps, componentes, rutasRedes]);
   ```
2. Actualizar el `title` de los botones Deshacer / Rehacer en la barra superior (`líneas 3455 y 3469`) a `"Deshacer cambio en componentes o pistas (Ctrl + Z)"` y `"Rehacer cambio (Ctrl + Y)"`.
3. Al cambiar de sector en `cambiarSector`, limpiar `setHistorialComps([])` y `setFuturoComps([])` para no mezclar snapshots de sectores distintos.

#### 2.2 Registrar Historial en `actualizarRutaArista` y `resetearRutasRedActiva`
En `components/VisorMapeoPCB.js` (líneas `2824-2855`):
1. En `actualizarRutaArista(rutaNetKey, edgeKey, nuevosNodos)`:
   - Antes de mutar `rutasRedes`, verificar si `nuevosNodos` realmente cambió respecto al valor previo `rutasRedes?.[rutaNetKey]?.[edgeKey]` (`JSON.stringify(prevNodos || null) !== JSON.stringify(nuevosNodos || null)`).
   - Si no cambió (ej. clic simple sin arrastrar), salir sin hacer nada.
   - Si sí cambió: llamar primero a **`guardarSnapshotHistorial()`** y enseguida aplicar `setRutasRedes(...)`.
2. En `resetearRutasRedActiva`:
   - Verificar `if (!rutasRedes[rutaNetKey]) return;`
   - Llamar primero a **`guardarSnapshotHistorial()`** y luego borrar `copia[rutaNetKey]`.

#### 2.3 Blindar el `useEffect` de `sectoresIniciales` contra Rebotes de `onCambios`
En `components/VisorMapeoPCB.js` (líneas `608-620`):
- Agregar `const ultimoSectorSyncKeyRef = useRef(null);`
- Ejecutar la carga inicial de `sectoresIniciales` **solo** cuando cambie la clave de identidad `` `${modeloId || nombreModelo || 'modelo'}__${sectorInicial || 'Placa Completa'}` `` (y `sectoresIniciales` tenga datos), evitando que el eco de `onCambios` (cada `400ms`) pise `rutasRedes` o `componentes` después de pulsar `Ctrl + Z`.

---

### PASO 3: Pulir el Guardado Manual y Estado de Cambios Pendientes (`VisorMapeoPCB.js` y `pages/index.js`)

1. **En `pages/index.js` (`guardarBoardviewDB`, alrededor de la línea `2602`):**
   - Justo después de `await guardarModeloActualDB(modeloActualizado, true);`, llamar a:
     ```javascript
     if (typeof descartarCambiosBoardview === 'function') {
       descartarCambiosBoardview();
     }
     ```
   - Esto limpia el borrador temporal de `useAutoSave` y apaga inmediatamente el indicador naranja `cambiosPendientesBoardview` tras un guardado exitoso en Firestore, mostrando el check verde `Sincronizado`.

2. **En `components/VisorMapeoPCB.js`:**
   - Extraer la acción del botón `Guardar Boardview` en una función reutilizable `ejecutarGuardadoManualBoardview = useCallback(async () => { ... }, [...])`.
   - Agregar el atajo **`Ctrl + S`** (y `Cmd + S`) en `handleKeyDown` cuando `puedeEditarMapa && onGuardar`:
     ```javascript
     if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
       e.preventDefault();
       if (puedeEditarMapa && onGuardar && !guardando) {
         ejecutarGuardadoManualBoardview();
       }
     }
     ```
   - Mejorar el texto del botón superior (`línea 3768`) para que comunique claramente cuando hay trazos o componentes por guardar:
     - Si `guardando`: `'Guardando...'`
     - Si `cambiosPendientes`: `'Guardar Cambios ●'` (fondo ámbar `#d97706`)
     - Si ya está al día: `'Boardview Guardado'` (fondo esmeralda `#10b981`)

---

## 4. Checklist de Verificación Final

- [ ] Al agarrar cualquier tramo horizontal (`↕`) o vertical (`↔`) de la pista activa en `🛠️ Estudio`, **todo el segmento recto se desliza en paralelo** conservando esquinas de `90°` con chaflán de `45°`, sin crear jamás puntas triangulares (`^`).
- [ ] Si se arrastra un tramo conectado directamente a un pad fijo, se generan automáticamente los 2 codos ortogonales (`┌───┐`) sin despegar la línea del centro del pad.
- [ ] Si se mantiene `Alt + Arrastrar` (o doble clic) sobre un segmento largo, se crea un puente ortogonal local (`_|‾|_`) para rodear un único pad intermedio.
- [ ] Al alinear de vuelta dos tramos colineales y soltar el mouse, los codos redundantes se fusionan solos.
- [ ] Arrastrar un tramo de pista que pasa cerca o encima de un componente SMD **nunca mueve el componente por accidente** (controles en capa superior, dejando `8px` libres sobre el centro de los pads).
- [ ] `Ctrl + Z` y `Ctrl + Y` (así como los botones `↶` / `↷`) deshacen y rehacen cada movimiento de pista y el botón `↺ Resetear Pista` sin rebotes a los `400ms`.
- [ ] La pista activa muestra bordes negros nítidos + carril cian firme (`#00e5ff`) + cuadraditos rojos de alto contraste (`#ff1744`, `strokeLinecap="butt"`) claramente visibles sobre placas verdes, negras, azules y blindajes metálicos, con `< 1%` de uso de GPU.
- [ ] Al editar una pista, el botón pasa a **`Guardar Cambios ●`** (naranja) y al pulsar clic o **`Ctrl + S`** sube `rutasRedes` a Firestore y pasa a **`Boardview Guardado`** (verde).
