# Plan de Implementación Detallado: Corrección de Eliminación de Componentes/Pads, Preservación y Auto-Puente de Pistas (`rutasRedes`) y Fusión de 2 Pads en Componente SMD

Este documento explica las causas raíz exactas verificadas en `components/VisorMapeoPCB.js` y `components/BoardviewRatsnest.jsx` por las cuales hoy falla la eliminación de un pad/componente en Modo Estudio, analiza exactamente qué ocurre con la pista trazada (`rutasRedes`) al eliminar un nodo, evalúa las opciones de diseño profesional y entrega los pasos exactos para que otro modelo de IA implemente la solución cumpliendo `AGENTS.md` (**0 costo extra en Vercel/Firebase, 60 FPS y estándar visual IDE sin AI slop**).

---

## 1. Diagnóstico Exacto de Causas Raíz en el Código Actual

### Causa Raíz A: Por qué "Eliminar Componente" parece no hacer nada al hacer clic
1. **Confirmación desconectada en un banner lejano (`VisorMapeoPCB.js`, líneas `3213–3230`):**
   - Al pulsar `<Trash2 /> Eliminar Componente` en el sidebar derecho (línea `8404`), `borrarComponente(id)` **no elimina el componente** ni muestra confirmación dentro del sidebar: solo ejecuta `setAvisoHudInline({ tipo: 'alerta', texto: '¿Eliminar componente...?', accionLabel: 'Sí, eliminar', onAccion: ... })`.
   - Ese banner (`avisoHudInline`, líneas `6528–6575`) aparece en `top: 12px, left: 50%` del lienzo SVG (lejos del cursor en el sidebar derecho) y puede quedar tapado o confundido con otros avisos superiores.
2. **Robo de evento `mousedown` por el lienzo SVG (`VisorMapeoPCB.js`, línea `6529`):**
   - El contenedor de `avisoHudInline` vive **dentro** de `<div ref={svgContainerRef} onMouseDown={handleMouseDown}>` y **NO tiene `onMouseDown={(e) => e.stopPropagation()}`** ni `className="interactive-handle"`.
   - Al intentar pulsar el botón `"Sí, eliminar"` dentro del banner, `handleMouseDown` del lienzo SVG intercepta el evento primero, pudiendo interferir con el clic o activar arrastre/deselección.
3. **Ausencia de atajo estándar `Delete` / `Supr`:**
   - En `handleKeyDown` (líneas `804–890`), no existe manejo para la tecla `Delete` / `Backspace` en Modo Estudio.
4. **Bloqueo en `eliminarPinDeComponente` para componentes de 1 solo pad (`VisorMapeoPCB.js`, líneas `2561–2574` y `8471`):**
   - Cuando el usuario dibuja un `Pin_FPC` o `TestPoint` (componente de 1 solo pad), el botón `✕` de eliminar pin ni siquiera se muestra (`compActivo.pads.length > 1`), y si se llamara, dispara `alert('Un componente debe tener al menos 1 pin.')`.

---

### Causa Raíz B: Qué pasa exactamente con la línea trazada (`rutasRedes`) al eliminar un pad hoy
Al revisar `BoardviewRatsnest.jsx` (`construirCadenaSecuencial`, `construirMstPrim`, `construirAristasManuales`) y `borrarComponente` (`VisorMapeoPCB.js`, línea `3222`):

1. **NO se borra toda la línea ni los demás componentes de la red.** Todos los demás componentes y pads que comparten ese `netName` permanecen intactos.
2. **Sin embargo, `borrarComponente` hoy NO limpia ni repara `rutasRedes`**, provocando 3 efectos secundarios:
   - **Caso 1 — Pad en un extremo de la pista (ej. el pad rojo del extremo de la resistencia en la captura):**
     - Solo desaparece visualmente el último tramo (`pad_anterior → pad_borrado`). El resto de la pista sigue intacta.
     - *Problema oculto:* La arista vieja y sus codos manuales (`_aristas` y `_nodos[edgeKey]`) quedan como **basura huérfana dentro de `rutasRedes`** ocupando espacio inútil en Firestore.
   - **Caso 2 — Pad en el medio de una pista en modo `manual` (`A — B — C`):**
     - Al borrar `B`, `construirAristasManuales` descarta tanto `A__B` como `B__C`, dejando un **hueco roto entre `A` y `C`** (obliga al usuario a volver a entrar a `Unir Pistas` para volver a empatar `A` con `C`).
   - **Caso 3 — Error común de taller (dibujar 2 pads sueltos en lugar de 1 Resistencia/Capacitor de 2 pines):**
     - Si el usuario borra el pad y dibuja una resistencia nueva encima, tiene que volver a escribir el `netName`, volver a cargar las mediciones de las 4 escalas y re-trazar el último tramo de la pista.

---

## 2. Evaluación de Opciones de Solución

### Opción 1 — Eliminación Confiable Inline + Limpieza y Auto-Puente Inteligente de `rutasRedes` *(OBLIGATORIA — Base Segura)*
- **UX de eliminación infalible:**
  - Confirmación directa **en el mismo lugar del botón** en el sidebar derecho (`Eliminar Componente` → se transforma in-situ en `Confirmar eliminación` + `Cancelar`, sin depender de buscar un banner flotante arriba).
  - Agregar `onMouseDown={(e) => e.stopPropagation()}` y `className="interactive-handle"` a `avisoHudInline` para corregir de raíz el robo de clics en cualquier aviso futuro.
  - Agregar soporte de tecla **`Delete` / `Supr`** en Modo Estudio (con protección cuando el foco está en un `<input>`, `<textarea>` o `<select>`).
- **Integridad topológica de la pista (`limpiarYRepararRutasAlEliminarPad`):**
  - Al eliminar un componente (o un pin), inspeccionar las redes de los pads eliminados en `rutasRedes`:
    - Eliminar todas las claves `_nodos[edgeKey]` y `_aristas` que referencien el `padKey` borrado (cero basura en Firestore).
    - **Auto-puente (Auto-Heal) en modo `manual`:** Si el pad borrado `B` tenía **exactamente 2 vecinos** (`A` y `C`) en `_aristas`, insertar automáticamente la arista `crearEdgeKey(A, C)` para **no cortar la continuidad de la pista**. Si era un extremo (1 vecino), simplemente se recorta el último tramo hasta el nodo anterior y todo el resto de la red permanece intacto.
  - Todo ocurre dentro de un único `guardarSnapshotHistorial()`, por lo que **`Ctrl + Z` recupera tanto el componente borrado como sus pistas y codos exactos**.

### Opción 2 — Herramienta "Fusionar 2 Pads en Componente SMD" (Resistencia / Capacitor / Bobina / Diodo) *(RECOMENDADA PARA EL CASO DE LA CAPTURA)*
- Resuelve directamente el error exacto de la captura (*"dibujé un pad suelto a un lado de la resistencia y otro pad suelto al otro lado"*):
  - Cuando el usuario tiene seleccionado un componente de 1 pad (`Pin_FPC` / `TestPoint`) en Modo Estudio, aparece un botón limpio en el sidebar: **`Fusionar con otro pad en SMD`**.
  - Al pulsarlo, hace clic en el segundo pad suelto del otro extremo de la resistencia (y elige el tipo: `Resistencia`, `Capacitor`, `Bobina`, `Diodo`).
  - **Qué hace automáticamente sin perder nada:**
    1. Crea el nuevo componente SMD (`Rxxxx` / `Cxxxx` / `Lxxxx` / `Dxxxx`) usando las **coordenadas y tamaños exactos de ambos pads**.
    2. **Conserva al 100%** los `netName`, categorías y valores medidos (`valorSanoDiodo`, `valorActualDiodo`, `voltio`, `ua`, `ohmio`) de ambos pads originales.
    3. **Migra automáticamente las claves `padKey` en `rutasRedes`** (`viejoCompA__1` → `nuevoComp__1` y `viejoCompB__1` → `nuevoComp__2`) en `_aristas` y `_nodos`, preservando **exactamente la pista trazada y todos sus codos manuales** sin tener que volver a unir nada.
    4. Elimina los dos componentes de 1 pad originales en una sola operación reversible con `Ctrl + Z`.

---

## 3. Instrucciones Exactas de Implementación Paso a Paso

### PASO 1: Crear utilidades puras de topología en `utils/boardviewRouteRepair.js`
*(Cumple regla de modularidad de `AGENTS.md`: no inflar `VisorMapeoPCB.js` con lógica pura).*

1. Exportar **`repararRutasTrasEliminarPads(rutasRedes, padKeysEliminadosSet)`**:
   - Recibe `rutasRedes` actual y un `Set` con los `padKey` (`"${comp.id}__${pad.id}"`) eliminados.
   - Para cada `[netKey, rawConfig]` en `rutasRedes`:
     - Normalizar con `normalizarConfigRutaNet(rawConfig)`.
     - Filtrar `_nodos`: eliminar toda entrada cuya `edgeKey` contenga alguno de los `padKey` eliminados.
     - Si `modo === 'manual'` y `Array.isArray(aristas)`:
       - Para cada `padKeyEliminado`: encontrar sus vecinos directos en `aristas`.
       - Eliminar todas las aristas que toquen `padKeyEliminado`.
       - **Auto-puente:** Si tenía **exactamente 2 vecinos** `[vecinoA, vecinoB]` (y ninguno de los dos fue eliminado también), agregar `crearEdgeKey(vecinoA, vecinoB)` si no existía ya.
     - Si `aristas` queda vacío y `nodos` queda vacío (y no es `sentido === -1`), omitir/limpiar la entrada de `rutasRedes` para mantener Firestore ultraligero.
   - Retornar el nuevo objeto `rutasRedes` limpio.

2. Exportar **`migrarRutasPorReemplazoPadKeys(rutasRedes, mapaReemplazo)`**:
   - Recibe `mapaReemplazo = { [oldPadKey]: newPadKey }`.
   - Recorre `_aristas` y `_nodos` de cada red en `rutasRedes`:
     - Si una `edgeKey` (`kA__kB`) contiene un `oldPadKey`, lo reemplaza por `newPadKey`, recalculando la clave canónica simétrica `crearEdgeKey(nuevoKA, nuevoKB)`.
     - Conserva intactos los vértices/codos intermedios en `_nodos[nuevaEdgeKey]` (respetando el orden si el par canónico se invirtió: si `nuevoKA > nuevoKB` respecto al orden previo, invierte el array de nodos con `.slice().reverse()`).
   - Retornar el nuevo objeto `rutasRedes` migrado.

---

### PASO 2: Corregir Eliminación Confiable + Auto-Puente + `Delete` en `components/VisorMapeoPCB.js`

1. **Corregir bloqueo de eventos en `avisoHudInline` (línea ~`6528`):**
   - Agregar `className="interactive-handle"` y `onMouseDown={(e) => e.stopPropagation()}` al `<div>` raíz de `avisoHudInline`.
2. **Confirmación inline en el Sidebar para `Eliminar Componente` (línea ~`8404`):**
   - Agregar estado local `const [confirmarEliminarCompId, setConfirmarEliminarCompId] = useState(null);` (y resetearlo a `null` cuando cambie `selectedCompId`).
   - Al pulsar `Eliminar Componente`:
     - Primer clic: activa `setConfirmarEliminarCompId(compActivo.id)` mostrando ahí mismo dos botones limpios (estándar IDE mate, cero emojis): **`Confirmar eliminar`** (`#ef4444`) y **`Cancelar`**.
     - Al confirmar, ejecutar `ejecutarEliminacionComponente(compActivo.id)`:
       1. `guardarSnapshotHistorial()` (guarda `componentes` y `rutasRedes` para `Ctrl + Z`).
       2. Construir `padKeysEliminados = new Set(comp.pads.map(p => `${comp.id}__${p.id}`))`.
       3. `setComponentes(prev => prev.filter(c => c.id !== id))`.
       4. `setRutasRedes(prev => repararRutasTrasEliminarPads(prev, padKeysEliminados))`.
       5. Limpiar `selectedCompId`, `selectedPadId` y `confirmarEliminarCompId`.
       6. Mostrar aviso inline breve de éxito: `"Componente eliminado. Pistas adyacentes actualizadas (Ctrl+Z para deshacer)."`
3. **Permitir eliminar también un pin individual de forma consistente (`eliminarPinDeComponente`):**
   - Si `comp.pads.length === 1`, redirigir al flujo de confirmación de `Eliminar Componente` (sin `alert()` nativo).
   - Si `comp.pads.length > 1`, además de filtrar el pad, limpiar y auto-puentear su `padKey` en `rutasRedes` usando `repararRutasTrasEliminarPads`.
4. **Atajo de teclado `Delete` / `Supr` en `handleKeyDown`:**
   - En Modo Estudio (`puedeEditarMapaRef.current === true`), cuando el foco NO está en `INPUT`/`TEXTAREA`/`SELECT` y hay `selectedCompId`, pulsar `Delete` activa `setConfirmarEliminarCompId(selectedCompId)` (o abre el aviso inline interactivo con `Sí, eliminar`).

---

### PASO 3: Implementar "Fusionar 2 Pads en Componente SMD" (Opción 2) en `components/VisorMapeoPCB.js`

1. **Estados:**
   - `const [modoFusionPadOrigen, setModoFusionPadOrigen] = useState(null);` (`{ compId, tipoDestino: 'Resistencia' } | null`)
2. **Botón en el Sidebar (visible en Modo Estudio solo cuando `compActivo.pads.length === 1`):**
   - Mostrar selector compacto de tipo destino (`Resistencia` | `Capacitor` | `Bobina` | `Diodo`) + botón **`Fusionar con 2do pad`**.
   - Al activarlo, mostrar banner superior limpio (`onMouseDown={(e) => e.stopPropagation()}`): *"Haz clic en el segundo pad para fusionarlos en una Resistencia (Esc para cancelar)"*.
3. **Al hacer clic en el segundo componente de 1 pad (`compB` distinto de `compA` y misma `cara`):**
   - Llamar `guardarSnapshotHistorial()`.
   - Calcular bounding box unido `minX, minY, maxX, maxY` de `compA` y `compB`.
   - Crear `nuevoComp` con `tipo: tipoDestino`, nombre correlativo (`Rxxxx` / `Cxxxx` / `Lxxxx` / `Dxxxx`), y `pads: [pad1ConRelativo, pad2ConRelativo]` conservando **todos** los valores medidos (`valorSano*`, `valorActual*`) y `netName` originales de ambos pads.
   - Ejecutar `migrarRutasPorReemplazoPadKeys(rutasRedes, { [`${compA.id}__${padA.id}`]: `${nuevoComp.id}__1`, [`${compB.id}__${padB.id}`]: `${nuevoComp.id}__2` })`.
   - Reemplazar `compA` y `compB` por `nuevoComp` en `componentes`, seleccionarlo y salir del modo fusión.

---

## 4. Checklist de Verificación Obligatoria

- [ ] En Modo Estudio, seleccionar un pad suelto, pulsar `Eliminar Componente` → `Confirmar eliminar` borra el componente inmediatamente.
- [ ] Al borrar el pad extremo de una pista trazada, **solo desaparece el último tramo hacia ese pad** y toda la línea restante queda intacta.
- [ ] Al borrar un pad intermedio de una pista en modo `manual` (`A — B — C`), la pista se auto-puentea limpiamente (`A — C`) sin romperse.
- [ ] Al usar **`Fusionar con 2do pad`** sobre los dos pads de una resistencia, se crea la `Resistencia` de 2 pines conservando `netName`, mediciones y la pista roja/blanca con todos sus codos sin redibujar nada.
- [ ] Pulsar `Ctrl + Z` después de eliminar o fusionar revierte exactamente tanto los componentes como `rutasRedes`.
- [ ] `npx next build --webpack` compila con código `0`.
