# Plan de Implementación Detallado: TestPoints Redondos en 3D, Conectores FPC 3D con Pines Individuales, Modo Bitmap (Contorno + Color de Placa en 2D/3D) y Sello SMD en 1 Clic

Este plan detalla las mejoras visuales y de productividad pendientes para **Mi Diagnóstico (`VisorMapeoPCB.js` y `components/boardview/Visor3DProceduralPCB.jsx`)**, cumpliendo estrictamente `AGENTS.md` (**0% CPU en reposo, \$0 en Vercel Hobby + Firebase Spark, retrocompatibilidad total y estándar visual IDE sin AI slop**).

---

## 1. Resumen de Estado Actual vs. Pendientes

### Ya implementado y funcionando
- Modo Consulta IDE mate (Paleta 16 familias + `ModalColoresLineas`, `InspectorConsultaPro` con **"Dónde Medir"**, Omnibox `Ctrl + K`, navegador `< Anterior | 1 de N | Siguiente >`, barra de estado con `ref`).
- Tipos `IC (U)` y `Conector (J)` en Estudio, eliminación segura inline + tecla `Supr` + auto-puente de `rutasRedes`, **Fusión de 2 pads en SMD** y auto-conexión en redes manuales.
- Vista `2D | 3D` Procedural en Three.js con proyección de foto real y terminales metálicos en pasivos.

### Mejoras nuevas + pendientes incluidas en este plan
1. **TestPoints y BGA 100% redondos en 3D** (`CylinderGeometry` en `InstancedMesh`).
2. **Conector FPC 3D realista con marco hueco y pines dorados individuales visibles** (corrige el bloque negro sólido que tapaba los `Pin_FPC`).
3. **Modo Bitmap Propio (Contorno de Placa + Color de Sustrato en 2D y 3D):** Permite calcar el contorno real de la placa sobre la foto y alternar entre **Foto Real** y **Vista Bitmap Vectorial** tanto en 2D como en 3D (con la silueta exacta recortada estilo BoarDray).
4. **Sello SMD en 1 Clic (`0201` / `0402` / `0603` + `R` rotar)** en Modo Estudio para calcar pasivos 10× más rápido.
5. **Resto de la Suite (Fase posterior):** Visor PDF local en `Placa + Esquema` y unificación visual IDE en `FPCInteligente.js`, `FPCBateria.js`, `ICInteligente.js` y `EscanerRFFE.js`.

---

## 2. Instrucciones Técnicas Paso a Paso

---

### FASE 1: TestPoints Redondos + Conector FPC 3D Realista (`components/boardview/Visor3DProceduralPCB.jsx`)

#### 1.1 Separar Pads Rectangulares y Pads Circulares (`TestPoint` / BGA) en 2 `InstancedMesh`
- **Causa actual:** Todos los pads (incluidos `TestPoint` con `forma: 'circle'`) se dibujan en un único `InstancedMesh` usando `new THREE.BoxGeometry(1, 0.16, 1)`, por lo que los `TestPoint` se ven cuadrados en 3D.
- **Solución (1 draw call extra, 60 FPS):**
  1. Dividir `allPadsList` en dos arreglos:
     - `rectPadsList`: pads con `pad.forma !== 'circle' && comp.tipo !== 'TestPoint'`.
     - `circlePadsList`: pads con `pad.forma === 'circle' || comp.tipo === 'TestPoint'`.
  2. Crear `rectPadsInstanced` con `new THREE.BoxGeometry(1, 0.16, 1)`.
  3. Crear `circlePadsInstanced` con `new THREE.CylinderGeometry(0.5, 0.5, 0.18, 20)` (diámetro `1.0`, altura `0.18`, 20 segmentos suaves).
  4. Escalar cada instancia circular usando `dummy.scale.set(pw, 1, ph)` (soporta círculos perfectos y óvalos) y colorear con `setColorAt`:
     - Rojo coral (`0xef4444`) si está seleccionado o pertenece a `activeNetName`.
     - Gris (`0x4b5563`) si es `GND`.
     - Dorado metálico brillante (`0xd4af37`) para `TestPoint` y pads de señal.
  5. En el `Raycaster` (`onPointerUp`), añadir `circlePadsInstanced` a `pickableMeshes` y resolver `circlePadsList[hit.instanceId]` al hacer clic.

#### 1.2 Conector FPC 3D Realista (Marco Hueco + Isla Central + Pines Metálicos Visibles)
- **Causa actual:** `detectarClustersFpc` crea un único `BoxGeometry(cw, 1.6, ch)` sólido encima de la zona de pines, tapando completamente los `Pin_FPC` que estaban a altura `0.09` y haciendo que todo el conector se vea como un bloque negro macizo.
- **Solución geométrica limpia (sin modelos externos, 100% procedural):**
  1. Para cada clúster de `Pin_FPC` (y también para componentes de tipo `Conector` con `pads.length >= 4`):
     - Construir el conector con **4 piezas bajas/huecas** en vez de 1 cubo sólido:
       - **Base del canal interior** (delgada, `h = 0.22`, color carbón oscuro `#12141a`, ligeramente más pequeña que el borde).
       - **4 paredes perimetrales del marco** (norte, sur, este, oeste; grosor `wall = Math.max(0.28, Math.min(cw, ch) * 0.12)`, altura `hWall = 1.15`, color plástico mate `#1c2029`) que rodean los pines **sin taparlos**.
       - **Isla central (`tongue`)** cuando el conector tiene 2 filas paralelas (separación perpendicular suficiente): una barrita delgada en el centro (`#181b22`, altura `0.85`) entre la fila superior e inferior de pines.
  2. **Elevar los pines `Pin_FPC` (y pads de `Conector`) en `rectPadsInstanced`:**
     - En lugar de quedar planos a `y = 0.09`, dar a los pads de `Pin_FPC` / `Conector` una altura metálica visible (`scaleY = 2.6`, elevando su centro a `dir * (boardThick / 2 + 0.28)`), de modo que cada pin dorado/plateado sobresalga limpiamente como pestaña de soldadura individual a lo largo del borde del conector FPC.
     - Si el usuario selecciona 1 pin del conector FPC (o su red está activa), **solo ese pin individual se ilumina en rojo coral (`#ef4444`)** contrastando contra los demás pines dorados y el marco negro.

---

### FASE 2: Modo Bitmap Propio (Contorno Recortado de Placa + Color de Sustrato en 2D y 3D)

Esta funcionalidad permite que, tras calcar los componentes sobre tu fotografía real, puedas apagar la foto y ver un **Bitmap Vectorial limpio con la silueta exacta de tu placa y el color de PCB que elijas**, tanto en **2D** como extruido en **3D**.

#### 2.1 Estructura de Datos Ultraligera y 100% Retrocompatible (Firestore Spark)
- Dentro de cada sector en `sectores[sectorPlaca]` (junto a `imagenCaraA`, `imagenCaraB`, `componentes`, `rutasRedes`, `secuencias`), añadir dos campos opcionales:
  ```javascript
  contornoPlaca: [{ x: 120, y: 80 }, { x: 880, y: 80 }, ...], // Polígono cerrado (coordenadas enteras redondeadas, ~200 bytes)
  colorPlacaBitmap: '#1c1f26' // Preset elegido: Carbón IDE (#1c1f26), Verde PCB (#132a1e), Azul PCB (#122136), Negro Mate (#121418)
  ```
- Si un sector antiguo no tiene `contornoPlaca`, sigue funcionando al 100% como antes (usando el rectángulo de la foto o `cadOutline`).

#### 2.2 Herramienta `Contorno PCB` en Modo Estudio (`components/VisorMapeoPCB.js`)
1. Añadir un botón limpio en la barra de herramientas de **Modo Estudio**: **`Contorno PCB`** (icono `PenTool` o `Hexagon` de `lucide-react`, cero emojis).
2. **Interacción intuitiva clic-a-clic sobre la foto:**
   - Al activar `tool === 'drawOutline'`, cada clic izquierdo sobre la foto añade un vértice `{ x: Math.round(coords.x), y: Math.round(coords.y) }` al polígono en construcción (`outlineTemp`).
   - Se dibuja una línea guía dorada (`#a38452`) desde el último punto hasta el cursor del mouse, con un círculo verde en el **primer vértice** para cerrarlo en 1 clic (o con **doble clic** / botón **`Cerrar Contorno`** / tecla `Enter`).
   - Botones en el banner superior de dibujo: **`Deshacer punto`**, **`Cerrar Contorno`**, **`Borrar Contorno`** y **`Cancelar (Esc)`**.
3. **Selector de Color de Sustrato Bitmap** (4 tonos mate profesionales, cero neón):
   - **Carbón IDE** (`#1c1f26` — estilo BoarDray)
   - **Verde PCB** (`#132a1e` — estilo placa clásica)
   - **Azul PCB** (`#122136` — estilo sub-board Samsung/Motorola)
   - **Negro Mate** (`#121418` — estilo iPhone/flagship)

#### 2.3 Conmutador `Foto | Bitmap` en 2D y 3D
1. **En Modo Consulta 2D (`VisorMapeoPCB.js`):**
   - En la barra inferior de capas (donde hoy está el botón `Vista`), reemplazar/ampliar con el conmutador claro **`Foto | Bitmap`** (si hay `contornoPlaca`, o al apagar la foto en `Bitmap`):
     - En **`Foto`**: muestra la fotografía real de la placa + tus componentes + pistas.
     - En **`Bitmap`**: oculta la fotografía (`showPlaca = false`) y renderiza el polígono `contornoPlaca` (o el marco rectangular `placaSize` si aún no se trazó contorno) relleno con `colorPlacaBitmap` y borde dorado fino (`stroke="#a38452"`), dejando únicamente los componentes vectoriales, `IC`s, conectores, pads y pistas con estética limpia de bitmap profesional.
2. **En Vista 3D (`Visor3DProceduralPCB.jsx`):**
   - Recibir las props `contornoPlaca` (prioridad sobre rectángulo simple) y `colorPlacaBitmap` (`#1c1f26` por defecto).
   - Cuando existe `contornoPlaca` (`length > 2`):
     - **En modo `Bitmap` (`mostrarTexturaFoto === false`):** Extruye la silueta exacta de `contornoPlaca` con `THREE.ExtrudeGeometry` en el color `colorPlacaBitmap` + borde dorado `LineLoop` en Cara A y Cara B (idéntico al recorte 3D de BoarDray!).
     - **En modo `Foto` (`mostrarTexturaFoto === true`):** Muestra el bloque con la fotografía real de la placa (y opcionalmente el borde dorado del contorno proyectado encima).
   - El botón inferior en 3D cambia claramente entre **`Foto`** y **`Bitmap`**.

---

### FASE 3: Sello SMD en 1 Clic (`0201` / `0402` / `0603` + `R` rotar) en Modo Estudio

Para acelerar el calcado manual sobre fotografías reales (10× más rápido que dibujar Pad 1 + Pad 2):
1. Crear un sub-modo **`Sello 1-Clic`** dentro de `tool === 'drawSMD'` (para `Capacitor`, `Resistencia`, `Bobina`, `Diodo`):
   - Presets de tamaño ajustables (`0201`, `0402`, `0603`, o **"Tomar tamaño del componente seleccionado"** para calibrar 1 sola vez según el zoom de la foto).
   - Al mover el mouse sobre la foto, se muestra una **silueta fantasma en vivo** (`useRef` / preview ligero) del componente completo con sus 2 pads.
   - Pulsar **`R`** rota `0° ↔ 90°` antes de estampar.
   - **1 solo clic izquierdo** planta el componente completo con numeración automática (`C1405`, `R1402`, etc.) y `guardarSnapshotHistorial()`.

---

### FASE 4 (Posterior): Visor Split PDF Local + Unificación IDE del Resto de la Suite
1. **Visor Split PDF (`components/boardview/VisorDocumentoSplit.jsx`):** Permitir abrir un archivo `.pdf` local desde la PC del técnico (usando `URL.createObjectURL(file)` en un `<iframe>` nativo del navegador — **0 librerías extra, 0 MB subidos a Firebase Storage**) dentro del panel derecho `Documento` en vista `Placa + Esquema`.
2. **Unificación IDE del resto de pestañas:** Aplicar la misma paleta mate (`#090a0c`, `#111317`, `1px solid #1f242d`, cero emojis) a `FPCInteligente.js`, `FPCBateria.js`, `ICInteligente.js`, `EscanerRFFE.js` y la barra principal de `pages/index.js`.

---

## 3. Orden de Implementación Recomendado y Criterios de Verificación

1. **Bloque 1 (Alto impacto visual inmediato — Fases 1 y 2):**
   - `TestPoint` redondos + Conector FPC 3D hueco con pines individuales en `Visor3DProceduralPCB.jsx`.
   - Herramienta `Contorno PCB` + selector de color de placa + modo `Foto | Bitmap` en 2D y 3D.
2. **Bloque 2 (Productividad de calcado — Fase 3):**
   - `Sello SMD en 1 Clic` con calibración y rotación `R`.
3. **Bloque 3 (Ecosistema completo — Fase 4):**
   - Apertura de PDF local en `Placa + Esquema` + unificación visual IDE del resto de pestañas.

### Checklist de Validación
- [ ] En 3D, los `TestPoint` se ven **circulares y dorados** (no cuadrados) y son clicables.
- [ ] En 3D, un grupo de `Pin_FPC` se ve como un **conector hueco con todos los pines metálicos individuales visibles**, y al seleccionar 1 pin solo ese pin se ilumina en rojo coral.
- [ ] Al trazar `Contorno PCB` sobre una foto y cambiar a **`Bitmap`**, tanto en 2D como en 3D se ve la silueta recortada exacta de la placa en el color elegido con todos los componentes encima.
- [ ] Los sectores antiguos sin `contornoPlaca` siguen abriéndose sin errores y `npx next build --webpack` compila con código `0`.
