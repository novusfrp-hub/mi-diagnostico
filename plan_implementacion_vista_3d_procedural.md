# Plan de Implementación Detallado: Vista 3D Procedural (`2D | 3D`) con Textura Real de Placa, Agrupación FPC y Etiquetas Flotantes

Este plan detalla la implementación de la **Vista 3D Procedural** dentro del **Modo Consulta IDE** de [VisorMapeoPCB.js](file:///d:/programacion/mi-diagnostico/components/VisorMapeoPCB.js), diseñada para funcionar **100% en el navegador (\$0 en Vercel Hobby y \$0 en Firebase Spark)**, con **0% de uso de CPU/GPU en reposo** y **compatible tanto con tus fotos reales de placa + pines mapeados como con placas vectoriales/demo**.

---

## 1. Requisito Único Previo (Gratis, 1 comando)

- Instalar **Three.js** (librería open-source MIT estándar para WebGL en navegador):
  ```bash
  npm install three
  ```
- **Por qué `three` puro (y no `@react-three/fiber`):**
  - Cero conflictos de versiones con React `19.2.4` y Next.js `16.2.4`.
  - Carga diferida (`next/dynamic` con `{ ssr: false }`): si el usuario no presiona `3D`, pesa **0 KB** al abrir la aplicación.
  - Control total del renderizado **bajo demanda (`renderOnDemand`)**: solo dibuja un frame cuando el usuario arrastra, hace zoom, cambia de cámara o selecciona una red (**0% CPU en reposo** en PCs de taller sin tarjeta gráfica dedicada).

---

## 2. Cómo se Garantiza que se Vea Bien con TUS Placas Actuales (Sin Depender de Archivos `.brd`)

1. **Sustrato PCB 3D Híbrido (Foto Real o Vectorial):**
   - **Con foto real cargada (`imgPlacaCaraAUrl` / `imgPlacaCaraBUrl`):** La placa 3D es un bloque rígido con espesor real (`FR-4` oscuro en los cantos) cuya **Cara Superior (Cara A)** muestra tu fotografía real de Cara A (con un atenuado mate sutil activable para que destaquen los componentes en rojo) y cuya **Cara Inferior (Cara B)** muestra tu fotografía real de Cara B (si existe, o acabado carbón mate `#1e2128`).
   - **Con placa vectorial / Demo (`cadOutline`):** Extruye el polígono exacto de `cadOutline` (`THREE.ExtrudeGeometry`) en gris carbón `#1c1f26` con borde dorado fino `#a38452`.
   - **Toggle rápido `Textura Foto / Vector` en 3D:** Permite apagar o encender la foto de fondo en 1 clic para inspeccionar solo el relieve limpio estilo BoarDray o sobre la fotografía real.

2. **Agrupación Automática de Pines `Pin_FPC` en Carcasa 3D de Conector:**
   - Si en un sector tienes múltiples `Pin_FPC` individuales (creados uno por uno o con `Peine_FPC`) que están próximos entre sí formando una fila o doble fila, el módulo detecta automáticamente el clúster (distancia entre pines contiguos `<= 2.2 × ancho_pin`) y dibuja alrededor un **cuerpo plástico oscuro de conector FPC con marco metálico**, manteniendo cada pin dorado individual seleccionable al hacer clic.

3. **Alturas Ilustrativas Realistas por Tipo de Componente:**
   - `IC` (`Uxxxx`): cuerpo epoxi grafito mate (`#1c1e24`), altura proporcional media-alta + marca de Pin 1.
   - `Conector` (`Jxxxx`): carcasa oscura alta con borde sutil.
   - `Bobina` (`Lxxxx`): bloque ferrita gris oscuro alto (`#2d313a`).
   - `Capacitor` (`Cxxxx`): cuerpo cerámico ocre/marrón (`#7d5d3b`) con terminales metálicos en los extremos (o gris mate en modo esquemático).
   - `Resistencia` (`Rxxxx`) / `Diodo` (`Dxxxx`) / `Transistor` (`Qxxxx`): prisma bajo negro grafito (`#181a20`).
   - `TestPoint` (`TPxxxx`): disco dorado plano al ras de la placa (`#d4af37`).
   - **Pads metálicos superficiales:** Dibujados sobre la cara correspondiente (`+Z` para Cara A, `-Z` para Cara B) usando `THREE.InstancedMesh` para mantener **60 FPS** incluso con miles de pads.

4. **Resaltado Rojo Coral + Etiquetas Flotantes Limpias (Exactamente como en las Capturas 3 y 5):**
   - Al seleccionar un pad o una línea (`activeNetName`):
     - **Todos los pads y cuerpos 3D** de los componentes que tocan esa línea cambian inmediatamente a **rojo coral (`#ef4444`)** (cumpliendo la regla estricta de `AGENTS.md`).
     - Las pistas ortogonales de esa red (si existen en `rutasRedes`) también se trazan a ras de la superficie 3D.
   - **Etiquetas flotantes (`U1423`, `J1354`, `C1401`):**
     - **Nunca** se muestran sobre toda la placa a la vez (evita desorden visual).
     - Se proyectan en 2D (`vec3.project(camera)`) como píldoras HTML nítidas (`#111317`, borde `1px solid #cbd5e1`, texto monoespaciado blanco) **ÚNICAMENTE** sobre los componentes que pertenecen a la red seleccionada (o sobre los `IC` principales si no hay selección).
     - Sus posiciones se actualizan directamente en el DOM vía `ref` (`transform: translate3d(...)`) sin disparar re-renders de React.

---

## 3. Controles de Interacción y Cámara 3D

1. **Interacción natural con mouse:**
   - **Arrastrar clic izquierdo:** Orbitar / girar la placa en 3D suavemente.
   - **Clic derecho o `Shift + Arrastrar`:** Mover / panear la placa.
   - **Rueda del mouse:** Zoom suave hacia el centro.
   - **Clic simple sin arrastre sobre un componente o pad (`THREE.Raycaster`):** Selecciona ese componente/pad y actualiza instantáneamente el **Inspector Derecho (`InspectorConsultaPro`)** y la tarjeta **"Dónde medir"**.
2. **Barra flotante de presets de cámara (esquina inferior izquierda del viewport 3D):**
   - `Cara A` (vista superior cenital)
   - `Cara B` (gira 180° mostrando la cara trasera de la placa)
   - `Dar la vuelta` (alterna Cara A ↔ Cara B con transición suave de 350 ms)
   - `Isométrica` (ángulo 3D a 45° que destaca todo el relieve)
   - `Ver todo` (reencuadra la placa completa)
3. **Aviso técnico discreto (esquina inferior derecha):**
   - `Alturas ilustrativas · posiciones del mapa`

---

## 4. Arquitectura Modular (Sin Inflar `VisorMapeoPCB.js`)

1. **Crear `components/boardview/Visor3DProceduralPCB.jsx`:**
   - Componente autocontenido con Three.js puro, `InstancedMesh` para pads, cámara con interpolación suave (`lerp` de 350 ms que se detiene automáticamente al llegar al destino → **0% CPU en reposo**), raycasting en `pointerup`, y capa HTML de etiquetas proyectadas por `ref`.
   - Limpieza estricta de memoria WebGL (`geometry.dispose()`, `material.dispose()`, `texture.dispose()`, `renderer.dispose()`) al desmontar o volver a `2D`.
2. **Integración mínima en `components/VisorMapeoPCB.js`:**
   - Import dinámico: `const Visor3DProceduralPCB = dynamic(() => import('./boardview/Visor3DProceduralPCB'), { ssr: false });`
   - Estado: `const [modoDimension, setModoDimension] = useState('2d');` (`'2d' | '3d'`, solo visible en Modo Consulta).
   - Conmutador limpio **`2D | 3D`** en la sub-barra superior de Modo Consulta.
   - Cuando `esModoVista && modoDimension === '3d'`, renderizar `<Visor3DProceduralPCB />` en lugar del `<svg>` 2D, conectado bidireccionalmente con `selectedCompId`, `selectedPadId`, `activeNetName`, `caraPlaca`, `InspectorConsultaPro` y la barra de estado inferior.

---

## 5. Criterios de Verificación

- [ ] Al cambiar de `2D` a `3D` y volver a `2D`, la selección activa y el Inspector Derecho se mantienen sincronizados sin parpadeos ni fugas de memoria WebGL.
- [ ] Funciona tanto en un sector con **foto real + pines FPC/pasivos** como en la **Placa Demo** (con `U1423`, `U1400`, `J1354`, pasivos y TestPoints).
- [ ] Al dejar el mouse quieto en `3D`, el consumo de CPU/GPU cae a **0%** (sin bucle `requestAnimationFrame` infinito).
- [ ] Al hacer clic en un pad dentro de **"Dónde medir"** en el Inspector Derecho estando en `3D`, la cámara gira automáticamente a la cara correcta (`Cara A` o `Cara B`) y resalta el componente en rojo coral con su etiqueta flotante.
