# Auditoría de Board View y pendientes — 31/12/2026

Se probaron las mediciones con un multímetro simulado y las herramientas de Estudio con una placa de prueba.
Nada de esto está corregido todavía. Las líneas de código son del commit `606ad49`.

## Corregido el 01/01/2027: mediciones (publicado)

- Fallos 1 a 7 corregidos. El punto 5 sigue el criterio del usuario: se compara con el valor sano de cada pad.
- Reglas en un solo archivo, `utils/estadoMedicion.js`; las usan la placa, Consulta, la ficha del pad, FPC, batería e IC.
- HOLD está en `components/boardview/useAutoHold.js`: cuenta el tiempo con reloj propio, no graba con la perilla en otra escala y espera a que se levanten las puntas.
- OL se confirma con el botón o la tecla O. Tecla I: puntas invertidas (`valorSanoDiodoInv` y `valorActualDiodoInv`, solo existen si se miden).
- Las unidades se convierten al guardar (V, µA, Ω).
- De paso: el pitido abría un canal de sonido nuevo en cada medición y frenaba la grabación; ahora usa uno solo.
- Probado con multímetro simulado. Falta probarlo con el UT61E+ real.
- Las secciones 1 y 2 describen cómo estaba antes.

## 1. Cómo funciona hoy

1. **Multímetro (UT61E+):** la página le pide una lectura cada 0,2 s. `lib/ut61eProtocol.js` saca valor, unidad y función de la perilla.
2. **Board View:** recibe el valor y la unidad (`components/VisorMapeoPCB.js`).
3. **Hold:** si la lectura se mantiene 1,2 s, pita, graba y pasa al siguiente pad.
4. **Dónde se graba:**
   - **Estudio:** en el valor sano (la referencia de placa buena).
   - **Diagnóstico:** en la medición actual (la placa que estás reparando).
5. **Dónde se guarda:**
   - **Valor sano:** en la nube, al pulsar Guardar.
   - **Medición actual:** solo en este navegador, por modelo y sector. Nunca sube a la nube ni se mezcla con la referencia.

Lo que está bien y no hay que tocar: la referencia está separada de la medición, las mediciones sobreviven al cerrar Board View, y medir no gasta escrituras de Firestore.

## 2. Fallos comprobados

| N.º | Fallo | Prueba | Dónde |
|---|---|---|---|
| 1 | **Medir en Orden no pasa del pad 1** en piezas de varios pads. Al centrar la pieza se vuelve a elegir el pad 1. En un BGA (A1, A2...) ese pad no existe. | Conector de 4 pines: "Siguiente" se queda siempre en el pad 1 | `centrarEnComponente`, línea 2513; lo llaman 4300, 4321, 4445, 4454 y 4466 |
| 2 | **Hold no graba si la lectura está quieta.** Solo revisa el tiempo cuando cambia el número. | 0.452 fijo durante 3,5 s: no grabó. Al cambiar a 0.453: grabó | Líneas 4382–4426 |
| 3 | **Graba aunque la perilla esté en otra función.** | Escala diodo: 3.711 V se guardó como diodo **y reemplazó un valor ya medido**. 4.701 kΩ también se guardó como diodo | Hold no mira `dialMismatch` (2625) y no recibe `modoKey` |
| 4 | **Los kΩ y MΩ se guardan sin unidad.** 4.7 kΩ queda como 4.7. Igual con mV, mA y A. | Leído en el código | `grabarMedicionActual`, línea 4361 |
| 5 | **Los cortos no se graban solos** (diodo menor de 0,040), y OL tampoco. | 0.021 durante casi 2 s: no grabó | Líneas 4383 y 4396 |
| 6 | **En Estudio no cuenta lo medido.** Mira la medición actual y no el valor sano, así que "Saltar medidos" no salta nada. | Se grabaron 3 valores y el contador no subió | `padsMediblesCaraActual`, línea 4079 |
| 7 | **Aviso falso en microamperios.** El multímetro envía `µA` y el programa compara con `uA`. | Salió "Dial en µA" con la escala correcta | Líneas 2633 y 2646; también `avanzarPinMagico` en `pages/index.js` |

El 1 y el 2 hacen que Medir en Orden casi no sirva hoy. El 3 es el más peligroso, porque daña datos sin avisar.

## 2b. Estudio: crear, editar y borrar

**Fallos comprobados**

| N.º | Fallo | Prueba | Dónde |
|---|---|---|---|
| 8 | **Ctrl+Z después de trazar el contorno quita todas las piezas.** El contorno, en cambio, no se deshace. Ctrl+Y las recupera, pero si se sigue editando o se guarda, se pierden. | 8 piezas, contorno, Ctrl+Z: 0 piezas | `cerrarContornoPcb`, línea 890: le falta `guardarSnapshotHistorial` en las dependencias, y el historial no guarda el contorno ni los agujeros |
| 9 | **Girar con R pone en espejo** las piezas que no son IC. Los conectores de dos filas quedan con las filas cambiadas y el pin 1 nunca llega al otro extremo. | Conector de 8 pines: la fila de abajo pasó a la derecha; debía pasar a la izquierda. Dos giros lo dejan como al principio | `rotarComponente`, línea 2409 |
| 10 | **"Bandeja FPC (1)" sale en modelos sin conectores medidos.** A todo modelo sin batería se le pone una inventada, de 10 pines de Android, también a las consolas. | Leído en el código | `inicializarFpcBateria`, `pages/index.js` línea 2478; se aplica en `seleccionarModeloLibreria` |
| 11 | **Un modelo vacío muestra de fondo una placa de ejemplo** que parece una foto real del equipo. | Visto en pantalla | `IMAGEN_PREDETERMINADA`, línea 354 |
| 12 | **La barra de Estudio ocupa demasiado.** A 1366×768 la placa empieza a 248 px de alto; la norma del proyecto es 74. | Medido en pantalla | Barra principal del visor |

**Probado y funciona**
- Crear capacitor, conector, peine FPC, pin FPC, test point, transistor e IC con matriz BGA. Bobina, diodo y resistencia usan el mismo camino que el capacitor.
- Mover, cambiar tamaño, clonar, renombrar líneas, borrar una pieza y borrar un grupo, con su deshacer.
- Dibujar y mover en la cara B, y pasar una pieza de cara.
- Crear un sector, dibujar en él y volver sin perder nada.
- Trazar el contorno, unir pistas y deshacerlas.
- Guardar, cerrar y reabrir: piezas, pistas, contorno y sectores vuelven iguales.
- La Switch (1.266 piezas) responde bien en la versión compilada. Grabar una medición tardó 0,44 s una vez; conviene mejorarlo.

**No se probó:** fotos, importar PDF, líneas del esquema, 3D, secuencias y video, matriz de clones, fusionar pads, agujeros, ni el guardado real en la nube con sesión. Un pin salió gigante una sola vez, justo después de cambiar el tamaño de la ventana, y no se repitió.

## 3. Lo que falta

- **Recorridos de medición.** Marcar pads en un orden propio, o elegir un chip o conector, y ponerle nombre. Medir solo esos. Varios por placa.
  Hoy el orden es el de creación de las piezas, y en una placa importada recorre la cara entera (1.875 pads en la cara A de la HAC-CPU-20).
  Las placas guardadas sin recorridos deben seguir funcionando igual.
- **Una medición por equipo reparado.** Hoy hay una sola por modelo y sector. Si llegan dos teléfonos iguales, hay que borrar la primera para medir el segundo.
- **Un solo Hold.** Hay dos: uno en `pages/index.js` y otro en Board View, con tiempos distintos (1,5 y 1,2 s).

## 4. Qué hacer con los otros botones

| Botón | Decisión propuesta |
|---|---|
| Test MC-Meter | Se queda: mide el puerto USB desde fuera |
| Planos FPC y FPC Batería | Pasan a Board View cuando existan los recorridos. Siguen para modelos sin placa |
| Planos IC / BGA | Igual. Board View ya dibuja matrices BGA y QFN sobre una foto |
| Módulo RFFE | Se queda: proyecto a futuro (punto 5) |

No borrar las mediciones FPC que ya existen: Motorola G24, Samsung A12 y Samsung A14 5G.

## 5. Proyecto a futuro: escáner RFFE con RP2040

Lee la identificación de los chips de radio (amplificadores, conmutadores) para saber si responden.

**Hecho en la web:** ficha de cada chip (dirección, MFG ID, PROD ID) y conexión USB con el navegador, sin probar con un escáner real.

**Falta en la web:**
- Juntar los trozos del mensaje hasta el fin de línea; hoy un mensaje cortado se pierde.
- Dar cada lectura a su chip; hoy pone la misma a todos.
- Recibir el PROD ID; hoy nunca se llena.
- Mensaje propuesto, una línea por chip: `dirección,MFG ID,PROD ID`.

**Falta fuera de la web:** el programa de la RP2040. No existe todavía.

**Piezas (confirmar antes de comprar):**
- **RP2040:** trabaja a 3,3 V.
- **Level shifter:** convierte las señales de 3,3 V a las del teléfono, normalmente 1,8 V. Es la pieza indispensable. Hace falta uno con control de dirección (por ejemplo, de la familia 74LVC1T45), porque la línea de datos va en los dos sentidos. Los módulos baratos con BSS138 traen resistencias que mantienen la línea en alto, y RFFE reposa en bajo.
- **AMS1117:** es un regulador de voltaje, **no reemplaza al level shifter**. La versión de 1,8 V puede alimentar el lado de baja tensión del level shifter.

**Cuidados:** nunca conectar la RP2040 directo al teléfono, unir las tierras y no leer mientras el teléfono está usando ese bus.

**Estado:** el microcontrolador RP2040 ya está comprado. Falta confirmar el level shifter.

**Se puede hacer sin más piezas:** la parte web y el programa de la RP2040, probados con lecturas simuladas.

**Para la prueba real hace falta:** el diagrama de conexión, el level shifter y un chip que se sepa que está bueno.

## 6. Otro pendiente

- **Subplaca desde `.pcb`:** la memoria de la Switch (`HAC-EMMC01 SUB`) no se puede agregar al mismo modelo; hoy solo se puede con PDF.

## 7. Orden recomendado

1. Fallos 1 a 10.
2. Recorridos de medición.
3. Mediciones separadas por equipo.
4. Pasar FPC, batería e IC a Board View.
5. Ordenar la barra de Estudio (fallos 11 y 12).
6. Auditar lo que no se probó.
7. Subplaca desde `.pcb`.
8. Escáner RFFE.
9. Auditoría de seguridad y accesos.

## Corregido el 31/12/2026: dibujo con zoom y test point (sin publicar todavía)

- **Piezas que cambiaban de tamaño:** al soltar, todo lo que midiera menos de 6 puntos de la foto pasaba a un tamaño fijo grande. Ahora se respeta lo dibujado. También se quitaron los mínimos y redondeos en peine, conector, chip, transistor, sello, mover y estirar.
- **Foto que cambiaba de medida al guardar:** solo ocurría si el modelo pesaba demasiado para la nube. Ahora pierde nitidez, pero no ancho ni alto. En los 5 modelos que tienen foto y piezas no se encontró ninguna pieza fuera de la foto.
- **Test point:** siempre redondo al dibujar y al estirar; con Shift, ovalado.
- Las piezas que ya se guardaron deformadas no se arreglan solas: hay que estirarlas o volver a dibujarlas.

## Corregido el 01/01/2027: panel y conectores FPC

- Puntos 8 y 9 de la lista: el contorno y los agujeros se deshacen y rehacen sin perder piezas; girar ya no refleja.
- "Invertir" y "Circuito" solo aparecen en piezas de 2 pads. Invertir ya no borra pines.
- Cambiar de cara queda en el historial.
- "Tipo de línea" y "Net Name" son un solo bloque: "Línea de este pad".
- Una sola herramienta "Conector FPC" con panel de ajuste sobre la foto (`ModalAjusteConector.jsx`, `utils/fpcConnectorPresets.js`). Los peines guardados siguen abriendo y se pueden ajustar.
- Foto: hasta 2560 px y 380 KB. Al pasar el límite del modelo, el espacio se reparte entre todas las fotos (`ajustarFotosAlLimite`, `lib/storageHelper.js`): 2 generales + 3 sectores, 1.428 KB, quedan en 920 KB.
- Cambiar la foto ya no mueve las piezas: la placa conserva su medida (`ensamble.medidaFoto`, `utils/medidaFoto.js`) y un aviso deja volver a la anterior.

## Corregido el 01/01/2027: barras y orden del panel

- Diagnóstico y Estudio: dos barras fijas de 74 px en total. Antes 236 px a 1366x768 y 280 px dibujando un conector. Medido a 1024, 1280, 1366, 1440 y 1600 px de ancho, sin desbordes.
- Barras en `components/boardview/BarrasTrabajo.jsx`, `MenuFoto.jsx` y `MenuPistas.jsx`; menús en `components/ui/MenuBarra.jsx`.
- Las herramientas de dibujo salen al dibujar y las de pistas al elegir una línea.
- Panel de 330 px (se ensancha a 450): pieza, pin y línea, medición, ajustes y lista. A 1366x768 la medición se ve sin desplazar.
- Quitados por repetidos: etiqueta de sector y cara, HOLD del panel y el aviso naranja "¿Esta foto es de una sección específica?". Esa función sigue en "Más", "Mover a otro sector".

## Revisión del 31/12/2026: foto, FPC, Detalles de selección y barras

### Foto para calcar
- Funciona: foto de 3.015 KB (4096x2304) queda en 244 KB (1920x1080) en menos de 1 s.
- Pierde detalle sin necesidad: el límite es 380 KB y usa 111-244 KB. A 2560 px quedaron en 161 y 353 KB, con bastante más detalle.
- **Peso total:** la reducción de emergencia solo toca las fotos generales, no las de los sectores. Con la misma foto: general + 2 sectores = 788 KB; + 3 sectores = 1.113 KB, pasa el límite de 1.024 KB y no se puede guardar.
- Al cambiar la foto por otra de distinta medida, las piezas quedan donde estaban y no avisa.

### FPC
- Calcado sobre una foto real de 40 pines: los pines se reparten por todo el recuadro, incluso sobre los extremos de plástico, y no coinciden. No hay ajuste de margen, separación ni largo del pin.
- Faltan las 4 patas de las esquinas. La numeración solo va corrida por fila (1-20 arriba, 21-40 abajo), sin opción de impares/pares.
- Hay tres herramientas para lo mismo: Conector (J), Peine FPC y Pin FPC. El Peine guarda la pieza como "Pin FPC", no como conector.

### Detalles de selección
- **Grave:** "Invertir (1-2)" borra pines en piezas de 3 o más: conector de 40 queda con 2, transistor de 3 queda con 2. Ctrl+Z lo recupera.
- **Grave:** cambiar de Cara A a B no entra en el historial; Ctrl+Z deshace lo anterior y borró la pieza recién creada.
- "Circuito: En serie / A tierra" aparece en conectores y transistores y pone el pin 2 a GND. Solo tiene sentido con 2 pines.
- "Rotar 90" refleja la pieza en vez de girarla (ya estaba anotado, punto 9).
- "Tipo de línea" y "Net Name" escriben el mismo dato.
- Funcionan: cambiar tipo y deshacer, escribir línea y deshacer, catálogo de líneas, ancho del panel, valor con coma, borrar valor.
- Leídos en el código, sin probar: fusionar dos pads, propagar a la línea, copiar valor desde FPC.

### Barras
- A 1366x768 ocupan 236 px en 6 filas; dibujando un conector, 280 px. La referencia del proyecto es 74 px.
- El panel mide 998 px y solo se ven 500.
- Repetidos: sector y cara (selector, botones y etiqueta), HOLD (barra y panel).

### Aclaración del punto 5: valores bajos, 0.000 y OL (sin corregir todavía)
- Criterio del usuario: un corto es 0.000; 0.040 puede ser una fuga o un valor bajo normal; hay líneas sanas en OL, y otras dan OL de un lado y valor al invertir las puntas.
- Hoy HOLD no graba solo menos de 0.040 ni OL, ni al guardar el valor sano ni al diagnosticar. Los botones "Grabar" y "OL" sí.
- Al comparar, todo lo menor de 0.050 se marca corto sin mirar el valor sano (VisorMapeoPCB, InspectorConsultaPro, TooltipPad; FPCInteligente excluye solo tierra y NC/OL).
- TooltipPad dice "Línea abierta" aunque el valor sano también sea OL.
- No existe un campo para la medición con puntas invertidas.
- Propuesta: HOLD graba valores bajos y 0.000; OL se confirma con botón o tecla, porque con las puntas al aire también marca OL; corto solo si cae a cerca de 0.000 y el sano no era así; tolerancia menor en valores bajos; segundo valor opcional "invertido", comparado solo con su igual.

### Corregido el 01/01/2027: foto de muestra, peso de las mediciones y lectura de esquemas
- Punto 11: un modelo sin foto se ve vacío; ya no aparece la placa de muestra. Las piezas y el área de trabajo no cambian de medida.
- Las mediciones se guardan en un texto corto por pad. El Poco F7 con las cuatro escalas en todos los pads pasa de 1024 KB a 607 KB. Las placas guardadas antes se leen igual.
- El .pcb y el esquema en PDF se pueden elegir juntos; manda el .pcb.
- En esquemas OrCAD (POCO M3) algunas salidas de alimentación se leían como GND. El lector está corregido; la placa del POCO M3 guardada en línea hay que rehacerla desde su PDF (65 pads, sin mediciones ni cambios propios).
- Sigue pendiente el punto 10 (Bandeja FPC inventada).

### Corregido el 01/01/2027: piezas mal dibujadas al leer el plano en PDF
- Causa: algunas piezas no llevan un recuadro cerrado alrededor del nombre. El lector juntaba las líneas cercanas y se llevaba también rótulos y piezas vecinas (CN2701 del POCO M3).
- Los conectores usan los contactos dibujados en el plano. El orden de los números se sigue suponiendo.
- POCO M3: 46 piezas que no aparecían (nombres vecinos en un solo texto y puntos de prueba más pequeños que su nombre). De 1120 a 1166.
- Comparado con el .pcb real del POCO F7: las 75 piezas recuperadas están en su sitio; las mal colocadas bajan de 43 a 30.
- Queda: J19S_LED_V5 del M3 cubre TP1600 y TP1601; U5800 del F7 sale desplazado; A5, 15C, F7, A02s y G60 aún pierden algunos puntos de prueba.
- Las placas ya guardadas no cambian: hay que crearlas de nuevo desde su PDF.
- Los conectores de dos filas se ven como FPC en 3D; antes se descartaban los de contactos cortos con filas separadas. No hace falta rehacer la placa.
- La pregunta "¿Reemplazar?" es ahora una ventana de la aplicación que compara piezas actuales y nuevas.
- Queda: en el POCO M3, J1701-J1704 (contactos de la SIM) y J2501 (jack de audio) solo ocupan el sitio de su nombre.

### Corregido el 02/01/2027: bandeja FPC inventada y caras en 3D (publicado)
- Punto 10: el conector de batería de ejemplo ya no llega a Board View ni cuenta como dato en la librería. Aparece si tiene mediciones, foto o pines cambiados (`utils/bateriaFpc.js`). La pestaña FPC Batería sigue igual.
- Revisado con los 29 modelos guardados: solo el ZTE Blade A51 tiene pines propios, y se conserva.
- En 3D se ocultan los botones Cara A y Cara B de arriba; la cara se cambia en la barra inferior.
- Falta ver en Estudio, con sesión iniciada, que la bandeja ya no sale.
- Con esto quedan corregidos los puntos 1 a 12. Sigue: recorridos de medición (sección 3).

### Hecho el 02/01/2027: recorridos de medición (publicado)
- Estudio: "Medir en Orden", "Nuevo recorrido". Los pads se eligen con clic, o se añade una pieza entera; se ordenan y se les pone nombre. Varios por placa y con pads de las dos caras.
- Diagnóstico: se elige el recorrido y solo se miden esos pads, en su orden. "Toda la Cara" sigue como antes.
- Se guardan con la placa en `ensamble.recorridos` (`utils/recorridos.js`). Las placas sin recorridos no cambian.
- Probado con una placa de ejemplo y lecturas simuladas. Falta con el UT61E+ real y guardando en línea con sesión.
- Sigue: mediciones separadas por equipo reparado (sección 3).

### Hecho el 02/01/2027: mediciones separadas por equipo (publicado)
- Diagnóstico: el botón "Pruebas" ahora lleva el nombre del equipo. Permite crear, elegir, renombrar y borrar equipos del mismo modelo.
- Lo ya medido queda como "Equipo 1", en la misma clave de siempre. Los demás usan `boardview_diag_<modelo>_<sector>__eq_<id>` (`utils/equiposReparacion.js`). Solo en el navegador, 0 escrituras en la nube.
- Cubre las mediciones de Board View. Las ventanas de FPC, batería e IC siguen con una sola medición por modelo.

### En prueba desde el 02/01/2027: manos libres (publicado, apagado de entrada)
- Motivo: el multímetro y el microscopio están en otra mesa que la laptop.
- Gestos con HOLD encendido: juntar las puntas 2 veces graba OL; 3 veces anota OL y espera la lectura invertida. Voz local que dice el pad y lo grabado. Apagados de entrada.
- Falta probarlo con el UT61E+ real y ajustar tiempos (`utils/gestosPuntas.js`). Si falla: botón HOLD del multímetro (su aviso USB aún no se lee) o pedal USB con las teclas O e I.

### Hecho el 02/01/2027: proteger los valores sanos ya guardados (publicado)
Era así, ya corregido (`utils/valorSano.js`, `components/boardview/CampoValor.jsx`):
- "Medir en Orden" con "Toda la Cara" empieza en el pad seleccionado aunque ya tenga valor; debería empezar en el primero pendiente.
- "Grabar", HOLD y "Pasar a Placa Buena" reemplazan un valor sano existente sin avisar.
- El campo de valor sano acepta texto que no es número ni OL.

### Hecho el 02/01/2027: dos computadoras con el mismo modelo (publicado)
- Cada guardado deja `versionGuardada = { id, fecha }` en el modelo y se hace con una transacción (`utils/versionModelo.js`, `hooks/useGuardadoSeguro.js`). Si en línea hay otra versión, pregunta cuál conservar y no escribe nada hasta que se elija.
- Al abrir un modelo o su Board View se trae lo último, solo para cuentas que editan y si no hay cambios sin guardar. Costo: 1 lectura al abrir y 1 por guardado.
- Categoría, marca y nombre se cambian solo con el lápiz: al guardar manda lo que haya en línea.
- Los modelos guardados antes no llevan la marca y se leen igual. Una página abierta con la versión anterior del programa no pregunta: hay que recargarla.
- Probado con una base de datos simulada. Falta con dos computadoras reales.
- Posible mejora: juntar los valores sanos de las dos versiones pad por pad.

### Hecho el 02/01/2027: pedir la cuenta antes de mostrar nada
- `components/PuertaAcceso.jsx` y `hooks/useSesion.js`: sin una cuenta activa no se monta ni se descarga nada. Al cerrar sesión se desmonta todo.
- Los pasos de diagnóstico se leen desde el navegador con la cuenta; se quitó `/api/diagnostico`, que los entregaba sin sesión.
- `firestore.rules`: `hardware_db` y `pasos` ya no se leen sin cuenta activa. **Hay que publicarlas en la consola de Firebase después de publicar la web**; en el orden contrario, las páginas abiertas con la versión anterior dejan de cargar los pasos.
- La ventana de OBS sigue sin pedir cuenta: no lee la nube.
