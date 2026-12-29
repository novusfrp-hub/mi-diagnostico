---
name: estilo-boardview
description: Estilo visual del proyecto mi-diagnostico, tomado del Modo Consulta de Board View (IDE mate, denso, sin AI slop). Úsala siempre que se cree, rediseñe, limpie o revise cualquier interfaz de este proyecto - ventanas, modales, paneles, barras, botones, tablas, formularios, avisos o visores 2D/3D - aunque la petición no mencione "estilo". También cuando se pida que algo se vea profesional, que no parezca hecho por IA, que combine con Board View, o llevar ese aspecto a Diagnóstico, Estudio u otra ventana.
---

# Estilo Board View

El modelo es el **Modo Consulta** de `components/VisorMapeoPCB.js` y su inspector,
`components/boardview/InspectorConsultaPro.jsx`. Diagnóstico y Estudio todavía tienen
el estilo anterior: no los uses como referencia.

Quien usa esto es un técnico con una placa en la mesa y el multímetro en la mano. Mira
la pantalla de reojo. Por eso manda la placa (o el dato), los controles son discretos y
el color siempre significa algo.

`AGENTS.md` tiene prioridad si algo aquí lo contradice. Si otra skill de diseño propone
tipografías llamativas, degradados o un estilo "distintivo", gana esta.

## Cómo trabajar

1. Mira la ventana actual y anota su **tarea principal** y todo lo que hace. Un rediseño
   no debe perder funciones; si propones quitar una, dilo.
2. Coloca cada control según la distribución de abajo.
3. Construye con las piezas de `assets/PlantillaVentana.jsx` (léela antes de escribir JSX).
   La primera vez que se use en la aplicación, copia las piezas a `components/ui/`; después
   impórtalas de ahí. Así no se vuelve a repetir el mismo estilo en cientos de sitios.
4. Pasa el revisor sobre los archivos tocados:
   `node .claude/skills/estilo-boardview/scripts/revisar-estilo.mjs <archivos>`
   Señala sospechas, no sentencias: revisa cada una. No arregles código ajeno a la petición.
5. Mira el resultado en pantalla a 1366×768 y 1024×768, y prueba el flujo principal.
6. Si cambió una función de Board View, actualiza `utils/ayudaBoardviewData.js`.

## Distribución

| Zona | Alto o ancho | Contiene |
|---|---|---|
| Barra superior | 40 px, `#111317` | Identidad, modo, buscador, cerrar |
| Barra de contexto | 34 px, `#0d0f13` | Qué se ve y cómo: sector, cara, vista, zoom |
| Área de trabajo | el resto, `#090a0c` | La placa, la tabla o el dato |
| Inspector derecho | 310 px, `#111317` | Detalle de lo seleccionado |
| Filtros inferiores | 28 px, `#0d0f13` | Mostrar y ocultar capas |
| Estado | 22 px, `#0b0d11` | Conteos y coordenadas |

- Usa solo las zonas que la ventana necesite. Un modal pequeño no lleva barra de estado.
- Las barras superiores suman 74 px como máximo. Si algo no cabe, va a un menú "Más" o
  aparece según el contexto. No dejes que la barra salte a otra línea: empuja el área de
  trabajo, o queda recortada y oculta controles (ya pasó con el botón 2D/3D a 1024 px).
- **Herramientas por contexto:** las de pistas al elegir una red; las de dibujo al dibujar.
- Una sola acción primaria por zona. Cada dato aparece una vez.
- Los avisos no tapan la placa ni la lectura del multímetro. Los que exigen decidir van en
  una franja bajo las barras; los informativos, breves, abajo.

## Color

**Superficies:** `#090a0c` fondo, `#0d0f13` barra secundaria, `#111317` panel,
`#161920` control o tarjeta, `#1f242d` borde y opción elegida.

**Texto:** `#f3f4f6` valor o título, `#e5e7eb` normal, `#cbd5e1` botón, `#8b92a5` secundario.
`#6b7280` contrasta solo 3.8:1 sobre el panel: úsalo en iconos decorativos, no en texto.

**Estados, siempre con un texto o icono que los explique:**

| Significado | Texto | Fondo |
|---|---|---|
| Activo / foco | `#93c5fd` o `#60a5fa` | `#162032`, borde `#2b4c7e` |
| Acción primaria | `#ffffff` | `#2563eb` |
| Correcto | `#34d399` | `#0d231c` |
| Alterado / atención | `#f59e0b` | `#261c0c` |
| Corto o pad/red seleccionados | `#ef4444` | `#2a1215` |

- El rojo `#ef4444` pertenece a la selección en la placa y a los cortos. No lo uses para
  alimentación ni como adorno. Para borrar, `#f87171` en el texto y confirmación.
- `#4b5563` significa GND: no lo uses como gris de texto o de borde.
- El color de una red sale siempre de `utils/lineColorTheme.js`, en los tres modos. No lo
  escribas a mano: ya ocurrió que el mismo pad salía morado en un modo y verde en otro.

## Letra, tamaño y forma

- Interfaz: `system-ui, -apple-system, 'Segoe UI', sans-serif`.
- Datos (designadores, redes, coordenadas, mediciones, atajos):
  `Consolas, 'JetBrains Mono', monospace`.
- Cinco tamaños: **11** metadatos, **12** controles y texto, **13** títulos, **16** título de
  modal, **20** lectura principal. Consulta mezcla muchos valores casi iguales
  (0.66–0.76rem); al tocar esa zona, acércalos a esta escala. El texto dentro del SVG de la
  placa escala con el zoom y queda fuera de la regla.
- Peso 600 para controles y títulos, 400 para el resto. Mayúscula solo inicial, salvo siglas.
- Radios: 4 dentro de un grupo, 6 en controles, 8 en paneles y modales.
- Espacios: 4, 6, 8, 12, 16. Controles de 26 px de alto; 24 en la barra de filtros.
- Iconos `lucide-react` de 12 a 16 px. Un botón de solo icono lleva `title` y `aria-label`.
- La sombra solo separa lo que flota: `0 8px 24px rgba(0,0,0,0.6)`.

## Qué delata el "AI slop"

Quita o evita:
- Degradados, brillos de color, vidrio borroso, bordes neón.
- Emojis y símbolos como iconos (`▶ ⏹ ✕ ⇄`): usa lucide.
- Todo dentro de tarjetas dentro de tarjetas. Separa con una línea de 1 px y espacio.
- Botones de muchos colores compitiendo. La mayoría son neutros.
- Títulos, etiquetas y párrafos que repiten lo evidente. Textos vagos como "Potencia tu
  flujo". Escribe el nombre exacto de la acción: "Guardar red".
- Animación decorativa o en bucle. Solo se anima lo que explica algo, con `transform`,
  `opacity` o `stroke-dashoffset`, y nunca con `filter`.

## Estados que no se olvidan

Vacío (qué hacer ahora, en una frase), cargando, error (qué pasó y cómo seguir),
deshabilitado y texto largo recortado con `ellipsis`. El foco del teclado se ve.
`Esc` cierra lo que flota.

## Otras ventanas y tema claro

Fuera de Board View la aplicación admite tema claro y oscuro mediante variables de
`styles/globals.css`. Los hexadecimales de aquí son los del **oscuro**. En esas ventanas usa
`var(--bg-primary)`, `var(--bg-card)`, `var(--text-primary)`, `var(--text-secondary)` y
`var(--border-color)` para no romper el claro. Conserva las medidas, la densidad y las
piezas; no quites el tema claro sin que lo pidan.

## Antes de darlo por terminado

- ¿Se entiende la tarea principal sin leer párrafos?
- ¿Cada color comunica un estado o una familia de red?
- ¿A 1024 px siguen visibles todos los controles?
- ¿Siguen funcionando las funciones y atajos de antes?
- ¿El trabajo de arrastres y animaciones evita `setState` global a 60 Hz?
