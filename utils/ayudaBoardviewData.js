// utils/ayudaBoardviewData.js
// Fuente única de documentación viva del Boardview (alimenta ModalAyudaDocs en el icono "?").
// REGLA PERMANENTE (AGENTS.md Pilar 4): Toda nueva función, herramienta o atajo vigente
// debe agregarse o actualizarse aquí para que el técnico pueda buscarla y consultarla en segundos.

export const CATEGORIAS_AYUDA = [
  { id: 'todas', label: 'Todas' },
  { id: 'edicion', label: 'Sello y Edición' },
  { id: 'pistas', label: 'Pistas y Redes' },
  { id: 'vista3d', label: '3D y Bitmap' },
  { id: 'consulta', label: 'Consulta y Búsqueda' },
  { id: 'documentos', label: 'PDF y CAD' },
  { id: 'diagnostico', label: 'Diagnóstico' },
  { id: 'atajos', label: 'Atajos' }
];

export const ARTICULOS_AYUDA_BOARDVIEW = [
  {
    id: 'dibujar-con-zoom',
    titulo: 'Dibujar con Zoom y Test Points Redondos',
    categoria: 'edicion',
    modos: ['Estudio'],
    atajos: ['Shift', 'Ctrl', 'Esc'],
    tags: ['test point', 'testpoint', 'circulo', 'redondo', 'uniforme', 'ovalado', 'zoom', 'tamaño', 'pequeño', 'se ve distinto', 'pin', 'fpc', 'transistor', 'resistencia', 'capacitor', 'shift'],
    resumen: 'Las piezas conservan el tamaño con que las dibujas, aunque sean muy pequeñas y uses mucho zoom. El test point sale siempre redondo.',
    pasos: [
      'En Modo Estudio, acerca la vista con la rueda hasta ver bien la pieza y pulsa "Dibujar".',
      'Test point: arrastra de una esquina a la otra y sale un círculo. Mantén Shift mientras arrastras si el punto real es ovalado.',
      'Al cambiar el tamaño de un test point desde su esquina también queda redondo; con Shift, ovalado. En las demás piezas, Ctrl mantiene la proporción.',
      'Un clic sin arrastrar crea la pieza con un tamaño habitual, más pequeño cuanto más cerca estés.',
      'En las piezas de 2 pasos, mantén Shift al colocar el segundo pad para alinearlo recto.'
    ]
  },
  {
    id: 'sello-smd-1clic',
    titulo: 'Sello SMD en 1 Clic (01005 a 1206)',
    categoria: 'edicion',
    modos: ['Estudio'],
    atajos: ['R', 'Alt + Rueda', 'Esc'],
    tags: ['sello', 'estampar', 'capacitor', 'resistencia', 'bobina', 'diodo', '0201', '0402', '0603', '0805', '1206', 'tamaño', 'calibrar', 'tomar tamaño', 'rotar', 'rafaga', 'dibujar rapido'],
    resumen: 'Coloca capacitores, resistencias, bobinas o diodos completos de 2 pines con un solo clic izquierdo sobre la fotografía, sin dibujar pad por pad.',
    pasos: [
      'En Modo Estudio, pulsa "Dibujar" y selecciona Cap (C), Res (R), Bobina (L) o Diodo (D).',
      'En la barra que aparece sobre la placa cambia de "2 Pasos" a "Sello 1-Clic".',
      'Elige un tamaño base (01005, 0201, 0402, 0603, 0805 o 1206) o pulsa "Tomar tamaño" para copiar las medidas exactas del componente seleccionado (o del último SMD de 2 pines en la placa).',
      'Coloca el cursor sobre el componente real en la foto y gira Alt + Rueda del mouse (o usa los botones - / +) para ajustar la escala de 0.3× hasta 6.0× hasta que calce exacto.',
      'Pulsa la tecla R para rotar entre 0° (horizontal) y 90° (vertical).',
      'Haz clic izquierdo para plantar el componente completo. Marca "Ráfaga" si vas a plantar varios seguidos y pulsa Esc para salir.'
    ]
  },
  {
    id: 'matriz-ic-bga-qfn',
    titulo: 'Matriz IC / BGA / QFN Calibrada (Punto Guía Pin 1 y Rayos X)',
    categoria: 'edicion',
    modos: ['Estudio', 'Consulta', 'Diagnóstico'],
    atajos: ['Esc', 'R'],
    tags: ['ic', 'bga', 'qfn', 'qfp', 'matriz', 'balls', 'esferas', 'pin 1', 'punto blanco', 'guia', 'rayos x', 'solido', 'solo pads', 'jedec', 'huecos', 'calibrar', 'margen'],
    resumen: 'Genera matrices BGA JEDEC (A1..H8 omitiendo I, O, Q, S, X, Z) o pines perimetrales QFN/QFP calibrados en vivo sobre la foto real del chip, con punto guía blanco Pin 1 y visualización 2D Rayos X | Sólido | Solo Pads.',
    pasos: [
      'En Modo Estudio, selecciona "Dibujar" → "IC (U)" y traza el rectángulo directamente sobre el borde del integrado en la foto.',
      'Al soltar se abre el calibrador lateral: elige "BGA (Rejilla)" o "QFN (Perimetral)", define Filas × Columnas y ubica la esquina del punto guía blanco (TL, TR, BL o BR) donde nace A1 o Pin 1.',
      'Si el chip ya existe pero no tiene pads (por ejemplo, viene de un plano PDF), selecciónalo en Modo Estudio y pulsa "Matriz BGA / QFN" en el panel. En otras piezas usa "+ Pin".',
      'Mueve los sliders de Margen X, Margen Y y Tamaño Ball viendo la foto real detrás hasta que cada círculo coincida pixel por pixel con los pads de la placa.',
      'En BGA puedes hacer clic en la mini-cuadrícula para omitir balls ausentes (huecos centrales de PMIC o CPU). Pulsa "Aplicar Matriz" para confirmar (conserva nombres de red y mediciones si re-calibras después).',
      'En la barra inferior (Consulta) o en el menú "Ver" (Diagnóstico y Estudio) alterna entre "Rayos X" (encapsulado traslúcido con pads clicables), "Sólido" (IC montado) o "Solo Pads" (contorno punteado).'
    ]
  },
  {
    id: 'mover-piezas-pads',
    titulo: 'Mover Piezas, Pines y Pads',
    categoria: 'edicion',
    modos: ['Estudio'],
    atajos: ['Arrastrar', 'Alt + Arrastrar', 'Shift + Flechas', 'Alt + Flechas', 'Esc', 'Ctrl + Z'],
    tags: ['mover', 'arrastrar', 'desplazar', 'pin', 'pad', 'testpoint', 'corregir posicion', 'ajuste fino', 'flechas', 'mover vista', 'alt', 'shift'],
    resumen: 'Corrige la posición de una pieza ya colocada, o de uno solo de sus pads, sin borrarla ni perder sus mediciones.',
    pasos: [
      'En Modo Estudio, con la herramienta "Puntero", arrastra la pieza desde el cuerpo o desde cualquiera de sus pads: se mueve completa. Un TestPoint o un pin FPC suelto se arrastra directamente.',
      'Mantén Alt al empezar a arrastrar un pad para mover solo ese pad. Los demás se quedan en su sitio.',
      'Para el ajuste fino usa Shift + Flechas (mueve la pieza 1 px) o Alt + Flechas (mueve solo el pad seleccionado).',
      'Las pistas se vuelven a trazar al soltar. Esc durante el arrastre devuelve la pieza a su sitio y Ctrl + Z deshace el movimiento.',
      'En un IC con matriz calibrada, cambiar después su tamaño vuelve a repartir los pads según la matriz.',
      '"Mover vista" desplaza la placa en pantalla, no las piezas.'
    ]
  },
  {
    id: 'nombres-provisionales',
    titulo: 'Nombres de Piezas y Pines (C?1, J?1_P2)',
    categoria: 'edicion',
    modos: ['Estudio'],
    atajos: ['Enter', 'Esc'],
    tags: ['nombre', 'numero', 'numeracion', 'renombrar', 'designador', 'provisional', 'signo de pregunta', 'esquema', 'c?1', 'pin', 'conector', 'repetido'],
    resumen: 'Toda pieza nueva recibe un nombre provisional con "?" hasta que escribas el que indica el esquema. Las placas ya guardadas conservan sus nombres.',
    pasos: [
      'Al crear una pieza aparece como C?1, R?1, U?1, J?1 o TP?1. El número provisional no se repite en ningún sector del modelo.',
      'Selecciónala, escribe en el inspector el nombre del esquema (por ejemplo C1401) y pulsa Enter o sal del campo. Esc descarta el cambio.',
      'Sus redes propias (C?1_P1) cambian con ella, también en los pads que estaban unidos, en sus pistas y en las secuencias. Las redes con nombre propio (VBUS, I2C_SDA) no se tocan.',
      'Dos piezas del mismo sector no pueden llevar el mismo nombre: aparece un aviso y se conserva el anterior.',
      'Los pines FPC sueltos se numeran dentro de un conector: con un pin seleccionado, el siguiente continúa la cuenta (J?1_P1, J?1_P2). Sin un pin FPC seleccionado empieza otro conector.'
    ]
  },
  {
    id: 'seleccion-multiple',
    titulo: 'Seleccionar y Clonar Varios Pads o Piezas',
    categoria: 'edicion',
    modos: ['Estudio'],
    atajos: ['Ctrl + Clic', 'Ctrl + Arrastrar', 'Ctrl + D', 'Ctrl + Shift + D', 'Shift', 'Enter', 'Supr', 'Esc'],
    tags: ['seleccion multiple', 'varios', 'grupo', 'recuadro', 'clonar', 'copiar', 'duplicar', 'fila', 'columna', 'horizontal', 'vertical', 'recto', 'crear fpc', 'pines', 'pads', 'repetir'],
    resumen: 'Selecciona varios pads o piezas a la vez para clonarlos, moverlos o eliminarlos juntos. Sirve para armar un FPC por filas.',
    pasos: [
      'En Modo Estudio, con la herramienta "Puntero", pulsa Ctrl + clic en cada pad o pieza. Otro Ctrl + clic lo quita. También puedes mantener Ctrl y arrastrar un recuadro desde una zona vacía.',
      'En un conector, Ctrl + clic sobre un pin toma solo ese pin, y sobre el cuerpo toma el conector entero. En las demás piezas se toma siempre la pieza completa.',
      'Ctrl + D prepara los clones, que siguen al ratón. Mantén Shift para que vayan rectos en horizontal o vertical y haz clic para colocarlos. Esc cancela.',
      'Los clones quedan seleccionados. Para seguir a la misma distancia pulsa Ctrl + D y después Enter, tantas veces como filas necesites.',
      'Los clones reciben nombres y redes nuevos, y conservan GND y NC. Los pines FPC sueltos siguen la numeración (J?1_P5, J?1_P6). Los pines clonados dentro de un conector se añaden a ese mismo conector.',
      'Ctrl + Shift + D conserva las redes y los valores sanos del original.',
      'Arrastra cualquiera de los seleccionados para mover el grupo (Shift lo mantiene recto), usa Shift + Flechas para moverlo 1 px, o Supr para eliminarlo con confirmación. Ctrl + Z lo deshace en un solo paso.'
    ]
  },
  {
    id: 'asignar-linea-varios-pads',
    titulo: 'Poner la misma línea a muchos pads',
    categoria: 'pistas',
    modos: ['Estudio'],
    atajos: ['Ctrl + Shift + Clic', 'Ctrl + Shift + Arrastrar', 'L', 'Esc', 'Ctrl + Z'],
    tags: ['asignar linea', 'linea', 'red', 'net', 'nombre', 'varios', 'muchos', 'todos', 'grupo', 'vbat', 'vph_pwr', '1v8', 'unir', 'pads', 'componentes', 'alimentacion'],
    resumen: 'Elige pads de distintas piezas y asígnales VBAT, VPH_PWR u otra línea de una sola vez.',
    pasos: [
      'En Modo Estudio, con la herramienta "Puntero", pulsa Ctrl + Shift + clic en cada pad que pertenece a la línea. Toma solo ese pad, sea de un chip, un capacitor o un conector. Otro Ctrl + Shift + clic lo quita.',
      'Para tomar varios juntos, mantén Ctrl + Shift y arrastra un recuadro desde una zona vacía. Los pads GND y NC quedan fuera.',
      'En la barra de abajo pulsa "Asignar línea" (o la tecla L) y elige o escribe la línea. Se pone a todos en un solo paso, que Ctrl + Z deshace.',
      'Para sumar pads a una línea que ya existe, haz clic en un pad que la tenga, añade los demás con Ctrl + Shift + clic y pulsa "Unir a" con el nombre de la línea.',
      'Con Ctrl + clic se eligen piezas completas. Si la pieza tiene GND y un solo pad más, como un capacitor de filtro, la línea va a ese pad. Si tiene varios pads posibles, no se adivina: un aviso dice qué piezas quedaron sin asignar.',
      'Se eligen los pads de una cara cada vez. En la otra cara, "Unir a" recuerda la última línea usada.',
      'Asignar una línea no copia mediciones. Guarda con Ctrl + S.'
    ]
  },
  {
    id: 'duplicar-clonar',
    titulo: 'Duplicar / Clonar Componentes',
    categoria: 'edicion',
    modos: ['Estudio'],
    atajos: ['Ctrl + D', 'Ctrl + Shift + D', 'Ctrl + Alt + D'],
    tags: ['clonar', 'duplicar', 'copiar componente', 'molde', 'matriz', 'repetir', 'alinear'],
    resumen: 'Crea copias instantáneas del componente seleccionado en la posición del cursor, ya sea como molde limpio o heredando la misma red y mediciones.',
    pasos: [
      'Selecciona cualquier componente en Modo Estudio y ubica el cursor donde quieres la copia.',
      'Ctrl + D: Duplica el componente como molde limpio (mismo tamaño/forma, red nueva).',
      'La copia recibe el siguiente nombre provisional libre (C?2). Los clones de la matriz también: comparten las redes con nombre propio, pero no las provisionales.',
      'Ctrl + Shift + D: Duplica heredando la misma red y valores sanos (ideal para pines paralelos en la misma línea).',
      'Ctrl + Alt + D (o Ctrl + Alt + Shift + D): Duplica bloqueando estrictamente el eje Horizontal o Vertical respecto al original.'
    ]
  },
  {
    id: 'contorno-pcb-bitmap',
    titulo: 'Contorno PCB y Modo Bitmap (2D y 3D)',
    categoria: 'vista3d',
    modos: ['Estudio', 'Consulta'],
    atajos: ['Shift', 'Enter', 'Esc'],
    tags: ['contorno', 'recortar', 'silueta', 'placa', 'bitmap', 'borneo', 'color placa', 'angulos', '45 grados', '90 grados', 'chaflan', 'agujero', 'hueco', 'camara', 'corte', 'ranura'],
    resumen: 'Calca la silueta real de la tarjeta sobre la foto para apagar la fotografía y ver un Bitmap vectorial limpio con el color de PCB elegido tanto en 2D como extruido en 3D.',
    pasos: [
      'En Modo Estudio, pulsa "Contorno" en la segunda barra.',
      'Haz clic en cada esquina de la placa siguiendo su borde. Mantén presionado Shift para bloquear el trazo a ángulos exactos de 0°, 45° o 90°.',
      'Elige el color de sustrato mate (Carbón IDE, Verde PCB, Azul PCB o Negro Mate) desde los círculos de la barra que aparece sobre la placa.',
      'Cierra el contorno haciendo clic en el primer punto verde o pulsando Enter, y luego pulsa "Guardar placa" (Ctrl + S).',
      'Agujero de la cámara u otro hueco: si el plano lo dibuja con la misma línea del borde, sale solo al crear la placa. Si falta, pulsa "Contorno", elige "Agujero" y trázalo igual que el borde. Vale para las dos caras y se ve en 2D y en 3D. "Quitar último agujero" borra el más reciente.',
      'En Modo Consulta, alterna entre "Foto" y "Bitmap" en la barra inferior de 2D o 3D.'
    ]
  },
  {
    id: 'visor-3d-procedural',
    titulo: 'Visor 3D Procedural (IC Rayos X, Balls BGA, Conectores, Cara A / Cara B)',
    categoria: 'vista3d',
    modos: ['Consulta'],
    atajos: ['Arrastrar', 'Rueda', 'Clic derecho'],
    tags: ['3d', 'rotar', 'isometrica', 'cara a', 'cara b', 'dar la vuelta', 'arrastrar', 'girar', 'levantar', 'etiquetas', 'nombres', 'pildora', 'testpoint', 'redondos', 'ic montado', 'rayos x', 'sin ic', 'solo pads', 'balls', 'esferas', 'punto blanco'],
    resumen: 'Visualiza la placa en 3D con el contorno recortado, ICs con balls BGA y punto guía blanco Pin 1 (Montado | Rayos X | Solo pads), TestPoints redondos, terminales independientes y píldora de línea activa.',
    pasos: [
      'En Modo Consulta, cambia el conmutador "2D | 3D" a "3D". Inicia automáticamente en Modo Bitmap.',
      'Usa clic izquierdo y arrastra para rotar 360°, rueda del mouse para zoom y clic derecho para desplazar. El arrastre responde igual en la Cara A y en la Cara B, y no se detiene al quedar la placa de frente. Si pierdes la orientación, pulsa "Cara A" o "Cara B".',
      'En 3D la cara se cambia solo con "Cara A", "Cara B" y "Dar la vuelta" de la barra inferior. Los botones Cara A y Cara B de arriba son de la vista 2D y se ocultan en 3D; el número que llevan es la cantidad de piezas de esa cara. El selector de placa sigue arriba en las dos vistas.',
      'En la barra inferior 3D alterna "Montado | Rayos X | Solo pads" para ver el encapsulado opaco con su disco blanco Pin 1, traslúcido con todas sus aristas marcadas y los balls visibles debajo (clicables), o levantado mostrando solo los pads sobre la PCB. "Solo pads" también quita la carcasa de los conectores.',
      'Haz clic sobre cualquier pad, ball BGA, lug de conector, TestPoint o extremo de resistencia/capacitor para iluminar únicamente los terminales de esa línea en rojo coral (#ef4444).',
      'La píldora superior muestra siempre el nombre de la línea activa y el total de puntos; pulsa su botón × para limpiar la selección.'
    ]
  },
  {
    id: 'barras-y-panel',
    titulo: 'Barras de arriba y panel de Detalles de selección',
    categoria: 'consulta',
    modos: ['Diagnóstico', 'Estudio'],
    atajos: ['Ctrl + K', 'Ctrl + S', 'Ctrl + Z', 'Ctrl + Y', 'Esc'],
    tags: ['barra', 'menu', 'ver', 'foto', 'mas', 'pruebas', 'donde esta', 'capas', 'bordes', 'nombres', 'opacidad', 'reasignar', 'explorador', 'bandeja fpc', 'matriz', 'demo', 'propagar', 'escala', 'panel', 'detalles', 'ajustes de la pieza', 'otras escalas', 'limpiar pruebas'],
    resumen: 'Hay dos barras fijas. La primera dice qué placa ves; la segunda tiene las herramientas. Lo que no se usa a cada momento está en menús.',
    pasos: [
      'Primera barra: modelo, sector, explorador de sectores (icono de carpeta), cara, modo, buscador y guardar. En Diagnóstico, el botón con el nombre del equipo (por ejemplo "Equipo 1") abre la lista de equipos, "Pasar a Placa Buena" y "Limpiar mediciones del sector".',
      '"Ver": hilos, aspecto de los integrados, bordes, nombres y todas las caras.',
      '"Foto": mostrar, opacidad, subir, usar un enlace o eliminar la foto de la cara que ves o la imagen del esquema.',
      '"Más" (Estudio): crear desde PDF/CAD, placa demo, líneas del esquema, secuencias, bandeja FPC, clonar en matriz, intercambiar caras y mover a otro sector.',
      'La bandeja FPC aparece solo si el modelo tiene conectores en Planos FPC, o un FPC Batería con mediciones, fotos o pines cambiados por ti.',
      'Al pulsar "Dibujar", la segunda barra muestra solo los tipos de pieza. Vuelve con "Terminar" o Esc.',
      'Al elegir una línea, su nombre aparece en la segunda barra. En Estudio, púlsalo para ver las herramientas de pistas.',
      'En el panel el orden es: pieza, pin con su línea, medición, ajustes de la pieza y lista de piezas. Los dos últimos se pliegan y el navegador recuerda cómo los dejaste.',
      'Para copiar un valor a toda la línea al grabarlo, marca "Sano" o "Medido" junto a "Copiar a los ... pads". "Otras escalas" muestra el mismo pad en voltios, uA y ohmios.',
      'En pantallas estrechas algunos botones muestran solo el icono: deja el ratón encima para leer su nombre.'
    ]
  },
  {
    id: 'foto-de-la-placa',
    titulo: 'Poner o cambiar la foto de la placa',
    categoria: 'edicion',
    modos: ['Estudio'],
    atajos: [],
    tags: ['foto', 'imagen', 'subir', 'cambiar', 'reemplazar', 'nitidez', 'resolucion', 'borrosa', 'comprimir', 'peso', 'kb', 'limite', 'piezas corridas', 'sector', 'cara a', 'cara b', 'url'],
    resumen: 'La foto se guarda lo más nítida posible y, al cambiarla, las piezas no se mueven.',
    pasos: [
      'Elige el sector y la cara, abre el menú "Foto" y pulsa "Subir Foto". Toma la foto de frente, con buena luz y cerca: cuanto más llene la placa la imagen, mejor se ven los pads.',
      'La foto se reduce sola en tu equipo: hasta 2560 px por lado y 380 KB.',
      'Si ya hay piezas o contorno, la foto nueva se ajusta a la medida que tenía la placa y las piezas siguen en su sitio. Comprueba que coinciden y pulsa "Conservar", o "Volver a la foto anterior".',
      'Coinciden solas si es la misma foto con más calidad. Si está tomada desde otro ángulo o distancia, habrá que mover las piezas. Si tiene otra forma, el aviso lo dice.',
      'Una cara sin foto se ve vacía, con un recuadro punteado que marca el área de trabajo. Para quitar la foto, pulsa "Foto" y "Eliminar".',
      'Un modelo admite cerca de 1 MB en total. Si se pasa, al guardar se reduce la nitidez de las fotos más pesadas, también las de los sectores, sin cambiar su medida.'
    ]
  },
  {
    id: 'ajustar-conector-fpc',
    titulo: 'Conector FPC: dibujar y ajustar los pines a la foto',
    categoria: 'edicion',
    modos: ['Estudio'],
    atajos: ['Esc', 'Ctrl + Z'],
    tags: ['fpc', 'conector', 'peine', 'pines', 'pin 1', 'numeracion', 'impares', 'pares', 'patas', 'esquinas', 'margen', 'separacion', 'paso', 'largo', 'ancho', 'bateria', 'una fila', 'dos filas', 'pin suelto', 'ajustar', 'alinear', 'foto'],
    resumen: 'Dibuja el conector completo de un arrastre y acomoda sus pines sobre la foto antes de aplicarlos.',
    pasos: [
      'Pulsa "Dibujar", luego "Conector FPC (J)", y elige el tipo: 2 filas, 1 fila, batería, caja libre o pin suelto. Escribe cuántos pines tiene, sin contar las patas de las esquinas.',
      'Arrastra desde una esquina metálica hasta la opuesta. Se abre "Ajustar pines", con los pines translúcidos para ver la foto debajo. Si el panel estorba, arrástralo por su cabecera.',
      '"Margen inicio" y "Margen final" acercan la fila a cada extremo. "Desde el borde", "Largo del pin" y "Ancho del pin" ajustan el resto. Las patas de las 4 esquinas son GND y se pueden quitar.',
      'Marca la esquina donde está el pin 1 y elige la numeración: seguida en cada fila, impares y pares enfrentados, o dando la vuelta.',
      'Pulsa "Aplicar". Esc cancela y deja el conector como estaba.',
      'Para cambiarlo después, selecciónalo y pulsa "Ajustar pines". También sirve con los conectores y peines que ya tenías. Cada número de pin conserva su línea y sus mediciones; si vas a quitar pines con datos, avisa cuáles.'
    ]
  },
  {
    id: 'girar-invertir-cara',
    titulo: 'Girar, invertir y cambiar de cara una pieza',
    categoria: 'edicion',
    modos: ['Estudio'],
    atajos: ['R', 'Ctrl + Z'],
    tags: ['girar', 'rotar', '90', 'invertir', 'cambiar pads', 'polaridad', 'cara a', 'cara b', 'en serie', 'a tierra', 'circuito', 'deshacer'],
    resumen: 'Botones de "Detalles de selección" que cambian la pieza entera. Todos se deshacen con Ctrl + Z.',
    pasos: [
      '"Girar 90°" (tecla R) gira la pieza en el sentido del reloj. Cuatro giros la dejan como estaba.',
      '"Invertir 1↔2" pasa la línea y las mediciones de un pad al otro. Solo aparece en piezas de 2 pads.',
      '"Circuito: En serie / A tierra" está en "Ajustes de la pieza" y también aparece solo en piezas de 2 pads.',
      '"Cara A" y "Cara B" mueven la pieza a esa cara.'
    ]
  },
  {
    id: 'conectores-fpc-y-bateria-3d',
    titulo: 'Conectores FPC B2B y Batería Híbrido (2D y 3D)',
    categoria: 'vista3d',
    modos: ['Estudio', 'Consulta', 'Diagnóstico'],
    atajos: ['Esc'],
    tags: ['conector', 'fpc', 'bateria', 'hibrido', 'lugs', 'b2b', 'doble fila', 'fila simple', 'zif', 'franja', 'pines', 'carcasa', 'antena', 'sim', 'vbat', 'gnd', 'bat_id', 'bat_thm', '3d'],
    resumen: 'Planta conectores reales (FPC Batería Híbrido con 2 lugs de potencia + pines centrales, o FPC B2B doble fila) en Boardview 2D/3D y alterna 2D | 3D en la pestaña FPC Batería.',
    pasos: [
      'Dibuja el conector en Modo Estudio (ver "Conector FPC: dibujar y ajustar los pines a la foto"). El de batería crea los 2 contactos de potencia, VBAT y GND, y los pines centrales.',
      'En el Visor 3D del Boardview, cada lug metálico grueso y pin central se ilumina independientemente en rojo coral cuando pertenece a la línea activa.',
      'El visor 3D reconoce el tipo de conector por la posición de sus pads, también en los que vienen de un PDF. Dos filas: bandeja negra con la isla en el centro, dos contactos por pin (pared e isla) y una grapa metálica en C en cada extremo. Los de batería con pads laterales separados (como CON1601 del Redmi 9A) muestran cuatro esquinas en vez de la C. Una fila en un borde: zócalo de cable flexible con su palanca. Otra disposición (tarjeta SIM o SD, antena, contacto de resorte): base baja con los pads a la vista. Las alturas son aproximadas.',
      'En la pestaña independiente "FPC Batería", usa el selector "2D | 3D" para inspeccionar el conector de batería en 3D y hacer clic directo sobre cualquier lug o pin.'
    ]
  },
  {
    id: 'barra-plegable-instrumentos',
    titulo: 'Barra Plegable de Instrumentos (DMM + MC-Meter)',
    categoria: 'diagnostico',
    modos: ['Consulta', 'Diagnóstico', 'Estudio'],
    atajos: [],
    tags: ['dmm', 'multimetro', 'mc-meter', 'instrumentos', 'plegable', 'colapsar', 'desplegar', 'vbus', 'ibus', 'usb', 'oscilograma'],
    resumen: 'Mantiene el multímetro DMM y MC-Meter Pro plegados en una barra compacta de 36 px con lecturas en vivo y conexión rápida, dejando todo el espacio libre para la placa y conectores.',
    pasos: [
      'Por defecto la barra superior muestra en una sola línea el estado en vivo de DMM y MC-Meter junto a sus botones rápidos de Conectar/Desconectar.',
      'Haz clic en "Instrumentos" a la derecha para desplegar o plegar ambos displays completos; tu preferencia se guarda automáticamente en el navegador.'
    ]
  },
  {
    id: 'pdf-a-placa',
    titulo: 'Crear la placa desde el plano y el esquema en PDF (PDF/CAD)',
    categoria: 'documentos',
    modos: ['Estudio'],
    atajos: ['Ctrl + S'],
    tags: ['conector', 'fpc', 'contactos', 'test point', 'pieza mal dibujada', 'pdf', 'plano', 'layout', 'esquema', 'esquematico', 'un solo paso', 'modelo nuevo', 'automatico', 'allegro', 'redmi', 'pads reales', 'convertir', 'importar', 'abrir pdf', 'placa', '3d', 'bitmap', 'contorno', 'ubicacion', 'componentes', 'calcar'],
    resumen: 'Elige juntos el plano y el esquema: el programa los reconoce, arma la placa por las dos caras y pone a los pads sus líneas. Los PDF se procesan en tu PC; solo se sube el esquema, ya reducido.',
    pasos: [
      'En Modo Estudio abre "Más", pulsa "Crear desde PDF/CAD" y elige a la vez el PDF del plano y el del esquema (con Ctrl + clic). También sirve un solo PDF que traiga las dos cosas, o solo el plano. En la ventana puedes agregar otro PDF o arrastrarlo.',
      'El programa reconoce cuál es cuál, encuentra las páginas de cada cara y muestra una sola revisión: las caras en miniatura, cuántos pads recibirán línea y qué queda por confirmar. Si las caras están al revés, pulsa "Intercambiar caras".',
      'Pulsa "Usar en este modelo" para dejarla en el sector actual. Si estaba vacío, se guarda sola. Si ya tenía piezas, una ventana compara las de ahora con las nuevas: pulsa "Reemplazar" para seguir o "Cancelar" para no tocar nada. Después debes pulsar "Guardar placa". Si quedaron pads por confirmar, se abre el panel que te guía con el multímetro.',
      'Las líneas se leen de los esquemas hechos con OrCAD, a color (Xiaomi, POCO, Moto G60) o en negro (Moto G24), de los de Samsung y de los de iPhone. Los de otras marcas quedan vinculados para consultarlos desde cada pieza. Si el esquema es de otro equipo, te avisa y no lo usa.',
      'Con "Solo ver" se abre como vista temporal, sin tocar el modelo. En la franja superior aparecen las placas encontradas con su número de piezas: pulsa otra para verla. Si dos páginas son caras de la misma placa, se unen solas (mira "Placas de varias partes").',
      'Cada nombre va dentro de su pieza y se ajusta a su tamaño: acerca con la rueda para leer las más pequeñas.',
      'Si una página trae las dos caras juntas (iPhone X, Moto G24), se separan solas. En el iPhone X, que lleva dos placas, la segunda queda en el sector "Subplaca".',
      'Una foto de la placa guardada como PDF no sirve de plano, porque no tiene nombres que leer: súbela como imagen en el menú "Foto".',
      'Para revisarla en 3D pasa a Modo Consulta: la vista temporal sigue abierta. En 3D el alto de cada pieza es aproximado: se calcula por su tipo y su tamaño. Los conectores con contactos a los dos lados se ven como FPC, con su carcasa.',
      'Hay dos clases de plano. Si dibuja los pads (como el del Redmi 9A, cuyos nombres son líneas y no texto), se traen los pads reales de cada pieza, también los de los chips. Los pads del color de tierra quedan como GND y los puntos de prueba con rótulo (VBAT, VBUS, IDDIG...) con ese nombre; el resto, como SIN_NET. Los pines se numeran de izquierda a derecha y de arriba abajo: no es la numeración del fabricante.',
      'Si el plano no trae el borde de la placa, se pone un rectángulo provisional. Calca el real sobre una foto de la placa: mira "Foto guía para calcar el borde".',
      'Si el plano solo dibuja cajas (como el del Note 20), no trae redes ni pines: las piezas de dos terminales reciben un pad en cada extremo marcado SIN_NET (línea sin identificar) y los chips quedan sin pads. Si además lee el esquema, pone las bolas de los BGA y las patas de los chips y conectores (FPC) en su sitio aproximado. Cuando no se puede saber cuál es el pin 1, las patas salen sin línea (mira "Líneas de una pieza según el esquema").',
      'Los conectores (J, CN, FPC) toman los contactos que dibuja el plano, con su tamaño y su sitio, y los de sujeción en los extremos. El orden de los números se supone: confirma cuál es el pin 1 antes de medir. Si el plano no dibuja los contactos, se reparten según los pines del esquema.',
      'Una placa ya guardada no cambia sola cuando mejora la lectura del plano. Para actualizarla, vuelve a crearla desde su PDF: reemplaza las piezas de ese sector.',
      'Para salir de la vista temporal pulsa "Volver a mi placa". Para conservarla, en Modo Estudio pulsa "Usar en este modelo" (reemplaza el sector actual) y después guarda. Hazlo antes de medir: en la vista temporal no se guardan las mediciones de Diagnóstico. Hazlo en un sector sin foto: las piezas del plano no coinciden con una foto ya cargada.',
      'El plano puede estar al principio, en medio o al final del PDF, y las páginas en cualquier orden. La placa con más piezas queda como principal; si el PDF trae también una subplaca, se guarda aparte (mira "Placas de varias partes").',
      'El PDF debe ser vectorial: un plano escaneado no se puede convertir. Se omiten blindajes y agujeros. Si alguna pieza queda "sin forma reconocible", añádela a mano.'
    ]
  },
  {
    id: 'lineas-del-esquema',
    titulo: 'Poner las líneas a los pads leyendo el esquema PDF',
    categoria: 'documentos',
    modos: ['Estudio'],
    atajos: ['Ctrl + Z', 'Ctrl + S', 'Esc'],
    tags: ['esquema', 'esquematico', 'lineas', 'redes', 'nets', 'asignar', 'automatico', 'pdf', 'orcad', 'xiaomi', 'redmi', 'samsung', 'note 20', 'bolas', 'bga', 'pines', 'gnd', 'netlist', 'leer esquema', 'continuidad'],
    resumen: 'Lee las conexiones del esquema y da a cada pad su línea, sin escribirlas una por una. El PDF se procesa en tu PC.',
    pasos: [
      'Si creas la placa eligiendo el plano y el esquema a la vez en "Crear desde PDF/CAD", esto ya queda hecho. Usa esta herramienta en una placa que ya tenías.',
      'Abre en Modo Estudio una placa creada desde un plano. Abre "Más", pulsa "Líneas del esquema", elige el PDF del esquema (no el del plano) y pulsa "Leer esquema".',
      'Antes de cambiar nada verás cuántos pads recibirán línea y qué piezas quedan fuera. Si te parece bien, pulsa "Asignar". Ctrl + Z lo deshace todo de una vez. Guarda con Ctrl + S.',
      'Si el plano trae los pads reales, como el del Redmi 9A, no los numera. El programa prueba las posiciones posibles de cada pieza y solo acepta las que hacen coincidir todos los GND del plano con los del esquema.',
      'En esas piezas la placa pasa a usar los números de pin del esquema: el OVP U1602 del Redmi 9A muestra B3, C2 y C3 en vez de 8, 4 y 7. Si ya tenías la placa, pulsa "Más", "Líneas del esquema", "Leer esquema" y "Numerar" o "Asignar". Las piezas en las que no se puede asegurar conservan su número.',
      'Quedan "por confirmar", sobre todo, las resistencias, bobinas y condensadores con una línea distinta en cada lado y sin GND: no se sabe qué pad es cuál. Al pulsar "Asignar" se abre "Pads por confirmar", que te guía con el multímetro (mira ese artículo).',
      'Los pads que ya tenían línea no se tocan. Los pines que el esquema deja sin conectar siguen como SIN_NET.',
      'Un nombre como N_R1902_2 es una unión que el esquema no nombra: es la que llega al pin 2 de R1902.',
      'Si el plano solo dibuja cajas, como el del Note 20, se ponen las bolas de los chips BGA y cada pieza de dos lados guarda sus dos líneas sin decir cuál va en cada uno.',
      'Funciona con los esquemas de Xiaomi, POCO y Motorola (hechos en OrCAD, a color o en negro), Samsung e iPhone cuyo texto se pueda seleccionar. En los de Samsung, iPhone y los impresos en negro los nombres se deducen del dibujo: si un dato no cuadra con lo que mides, compruébalo en el esquema.',
      'El esquema leído queda vinculado al modelo, para abrirlo desde una pieza en "Placa + esquema". Si había otro PDF vinculado, lo reemplaza.'
    ]
  },
  {
    id: 'lineas-de-una-pieza',
    titulo: 'Líneas de una pieza según el esquema',
    categoria: 'consulta',
    modos: ['Consulta', 'Diagnóstico', 'Estudio'],
    atajos: ['Clic en una línea de la lista', '←', '→'],
    tags: ['lineas', 'lado', 'por confirmar', 'borde discontinuo', 'bolas', 'bga', 'conector', 'pines', 'samsung', 'note 20', 'esquema', 'posicion aproximada', 'condensador', 'sin pads'],
    resumen: 'Muestra qué líneas lleva una pieza aunque todavía no se sepa en qué pad va cada una.',
    pasos: [
      'Pulsa la pieza. Si quedan líneas sin pad conocido, el panel derecho muestra "Líneas según el esquema". Pulsa una de la lista y se marca en toda la placa. GND no se marca, porque está en todas partes.',
      'Si la pieza solo tiene una línea además de GND, en Consulta y Diagnóstico se marca sola al pulsarla.',
      'En la placa, un pad relleno de rojo es un punto seguro de la línea. Un borde rojo discontinuo es una pieza que la lleva sin saberse en qué pad. Mide los dos lados: uno será esa línea.',
      'Para dejar resuelto el lado, usa "Pads por confirmar" en Modo Estudio. Al confirmarlo, la línea pasa a su pad y sale de la lista.',
      'En los conectores y chips que el plano dibuja sin pads, la lista lleva delante el número de pin del esquema.',
      'Las bolas de los chips BGA que se crean desde el esquema dicen "posición aproximada" en el panel: su nombre y su línea vienen del esquema, y su sitio se calcula con el pin 1 y el tamaño del chip. Guíate por la fila y la columna, no por la distancia exacta.'
    ]
  },
  {
    id: 'pads-por-confirmar',
    titulo: 'Pads por confirmar: resolver con el multímetro lo que el esquema deja en duda',
    categoria: 'documentos',
    modos: ['Estudio'],
    atajos: ['1 a 9', '0', 'Ctrl + Z', 'Ctrl + S'],
    tags: ['confirmar', 'pendientes', 'blindaje', 'tierra', 'dudosas', 'continuidad', 'multimetro', 'pita', 'punta', 'resistencia', 'condensador', 'bobina', 'orientacion', 'esquema', 'lineas', 'referencia'],
    resumen: 'Te lleva pieza por pieza y te dice dónde apoyar cada punta para saber qué pad lleva cada línea.',
    pasos: [
      'Se abre a la derecha al terminar "Líneas del esquema" si quedaron piezas en duda. Para seguir otro día, pulsa otra vez "Líneas del esquema" y después "Confirmarlas" o, si no aparece ese botón, "Leer esquema": continúa con las que falten.',
      'Con la placa sin batería y el multímetro en continuidad, deja una punta en el pad marcado con una cruz: es un punto que ya se sabe de qué línea es. Con la otra toca los pads numerados de la pieza.',
      'Si uno de los lados es GND y el plano no lo marca, la primera medida es contra el blindaje: el pad que pita es GND y el otro queda resuelto. Un condensador en una línea de muy baja resistencia puede pitar en los dos: en ese caso, sáltalo.',
      'Pulsa en el dibujo el pad que pita, o su número en el teclado. El programa le pone la línea, deduce los demás pads de la pieza y pasa a la más cercana. Algunos chips necesitan más de una medida.',
      'Si no pita ninguno, pulsa "Ninguno pita" o la tecla 0: propone otro punto si lo hay. Si pitan los dos, no elijas y pulsa "Saltar" (salvo que el panel diga que esa línea llega a varios pads). En bobinas, ferritas y fusibles es normal, porque unen sus dos lados.',
      'Los números del dibujo son para el teclado; no son los pines del esquema.',
      'Si una línea no tiene ningún punto conocido, puedes elegir el pad a mano o saltarla. Puede aparecer uno al confirmar otras piezas.',
      '"Elegir una pieza" muestra todas las pendientes. Ctrl + Z deshace la última y la devuelve a la lista. Guarda con Ctrl + S.'
    ]
  },
  {
    id: 'foto-guia-contorno',
    titulo: 'Foto guía para calcar el borde de la placa',
    categoria: 'edicion',
    modos: ['Estudio'],
    atajos: ['Rueda', 'Arrastrar', 'Ctrl + Z', 'Shift', 'Enter', 'Esc'],
    tags: ['foto', 'guia', 'calcar', 'borde', 'marco', 'contorno', 'silueta', 'escalar foto', 'alinear', 'ajustar', 'puntos', 'agujeros', 'tornillo', 'redmi', 'plantilla'],
    resumen: 'Coloca una foto de la placa real debajo de las piezas, a su misma escala, para calcar el contorno. Sirve cuando el plano no trae el borde.',
    pasos: [
      'Toma la foto de frente, con la placa plana y entera. En Modo Estudio, en la cara que fotografiaste, pulsa "Contorno" y después "Foto guía".',
      'Se abren la foto y el plano, uno al lado del otro. Marca un punto en la foto y el mismo en el plano: un agujero de tornillo o la esquina de un conector. Acerca con la rueda y mueve arrastrando.',
      'Con dos puntos lejanos ya se coloca. Un tercero, fuera de la línea de los otros dos, lo afina y corrige una inclinación ligera. Si con dos puntos queda en espejo, pulsa "Voltear foto". Para corregir, usa "Quitar punto" o Ctrl + Z.',
      'Comprueba en el plano que la foto coincide con las piezas y pulsa "Usar para calcar".',
      'Haz clic por el borde de la placa y ciérralo en el primer punto o con Enter. Shift traza a 0°, 45° o 90°. El control "Foto" cambia la transparencia y "Ajustar" vuelve a los puntos.',
      'La foto desaparece al terminar y vuelve si pulsas otra vez "Contorno". "Quitar foto" la borra; el contorno se conserva. No se sube a la nube ni se guarda con el modelo. Guarda el contorno con Ctrl + S.',
      'El mismo contorno sirve para las dos caras: basta calcarlo en una.'
    ]
  },
  {
    id: 'todas-las-caras',
    titulo: 'Ver todas las caras a la vez en 2D',
    categoria: 'vista3d',
    modos: ['Consulta', 'Diagnóstico', 'Estudio'],
    atajos: ['Clic en otra cara', 'Rueda', 'Arrastrar'],
    tags: ['caras', 'cara a', 'cara b', 'cara c', 'lado a lado', 'borneo', 'bitmap', '2d', 'salto', 'linea', 'cara opuesta', 'placa superior', 'subplaca', 'flex', 'todas las caras', 'todas las placas', 'juntas', 'selector', 'sector', 'placa completa', 'solo una placa'],
    resumen: 'Muestra la Cara A y la Cara B una al lado de la otra y, si la hay, la placa superior debajo. Una línea que pasa a otra cara se ve completa.',
    pasos: [
      'Está activado de entrada cuando la placa tiene más de una cara. Se quita o se pone con "Caras" en la barra inferior de Consulta, o con la casilla "Todas las caras" del menú "Ver" en Diagnóstico y Estudio. La elección se recuerda en este navegador.',
      'Si hay placa superior, el selector de arriba a la izquierda decide qué se ve: "Todas las placas", solo "Placa Completa" (sus dos caras) o solo "Placa superior". En la vista temporal de un PDF lo hacen los botones "Todas", "Principal" y "Superior".',
      'La subplaca no aparece aquí: es otra placa y tiene su propia vista. Ábrela con el mismo selector, eligiendo "Subplaca".',
      'Pulsa una pieza o un pad de cualquier cara: esa cara pasa a ser la activa, con su título en azul, y nada se mueve en pantalla. Los botones Cara A y Cara B acercan la vista a esa cara.',
      'Al elegir un pad con línea, sus otros puntos se marcan en rojo en todas las caras y una línea discontinua señala el punto más cercano de cada una. Indica que comparten línea, no el recorrido real de la pista.',
      '"Anterior", "Siguiente", "Ver toda la línea", "Dónde medir" y el buscador también incluyen la placa superior mientras esté elegido "Todas las placas".',
      'Se edita y se mide en la cara activa. Si estás dibujando, el primer clic en otra cara solo pasa a ella; el siguiente ya dibuja.',
      'La línea se sigue por el nombre de la red: los pads sin nombre de red, como los recién traídos de un plano PDF, no muestran saltos.'
    ]
  },
  {
    id: 'placas-varias-partes',
    titulo: 'Placas de varias partes (Cara A, Cara B, placa superior y subplaca)',
    categoria: 'vista3d',
    modos: ['Consulta', 'Estudio'],
    atajos: [],
    tags: ['unir', 'caras', 'intercambiar caras', 'cara a', 'cara b', 'al reves', 'top', 'bottom', 'marco', 'voltear', 'placa superior', 'subplaca', 'placa de carga', 'conector de carga', 'flex', 'xiaomi', 'sandwich', 'doble placa', 'interposer', 'inp', 'inp13000', 'franja', 'separador', 'montada', 'separada', 'oculta', 'ensamble'],
    resumen: 'Une las páginas de un plano PDF que son caras de la misma placa y monta en 3D la placa que descansa encima, con la franja que las separa. También reconoce la subplaca (la del conector de carga).',
    pasos: [
      'La Cara A es la que ves al abrir el equipo; la Cara B va contra el marco. La placa superior es otra placa, montada sobre la cara que lleva la franja.',
      'Con franja separadora (INP), su cara queda siempre como Cara A. Sin franja, el plano no dice cuál mira hacia ti y se toma la primera página.',
      'Si quedaron al revés, en Modo Estudio abre "Más" y pulsa "Intercambiar caras". Cambia piezas, pistas, fotos y contorno sin perder mediciones; pulsarlo otra vez lo deshace. Borra los pasos anteriores de Ctrl + Z. Después guarda el modelo.',
      'Al abrir el PDF se comparan los contornos. Dos páginas se unen como Cara A y Cara B solo si, al voltear una, su forma coincide con la otra. Si el plano no trae contorno, se comparan los agujeros de la placa. Si la unión no es correcta, pulsa "Ver por páginas"; "Unir caras" la vuelve a hacer.',
      'Si el plano trae la franja separadora (nombre que empieza por INP), se dibuja como un anillo en su cara. La página cuya forma encaja en esa franja se reconoce como placa superior.',
      'Al pulsar "Usar en este modelo", la placa principal queda en el sector actual y la superior en el sector "Placa superior". Antes se avisa de todo lo que se reemplaza. Cada una se edita y se mide por separado.',
      'En Modo Consulta, vista 3D de la placa principal, elige arriba a la izquierda "Montada", "Separada" u "Oculta". Oculta deja ver las piezas de debajo.',
      'La subplaca va aparte, unida por un flex. Se reconoce porque tiene muchas menos piezas que la principal. Si una pieza se llama igual en las dos placas, queda sin línea: el esquema no dice de cuál habla. Al usar el PDF queda en el sector "Subplaca". Tiene su propia vista, con sus dos caras: elige "Subplaca" en el selector de sector para verla y "Placa Completa" para volver. En la vista temporal de un PDF lo hacen los botones "Principal" y "Subplaca". En el 3D de la principal empieza oculta; con "Visible" se muestra más abajo, con tamaño y sitio aproximados.',
      'El buscador, "Dónde medir", "Anterior" y "Siguiente" incluyen los puntos de las dos placas. Al ir a un punto de la otra, se abre su vista.',
      'Una línea se sigue de una placa a la otra solo si el esquema le da el mismo nombre en las dos. Si cambia de nombre al pasar el conector, compara la lista de líneas de los dos conectores.',
      'Al intercambiar las caras de la principal, la subplaca se voltea con ella.',
      'Al pulsar una pieza de la placa superior o de la subplaca aparece su nombre y el botón "Abrir esa placa", que te lleva a su sector con la pieza elegida.',
      'La altura de la franja es aproximada. El plano no trae las piezas de la cara inferior de la placa superior ni los contactos de la franja: si los necesitas, añádelos a mano en Modo Estudio.'
    ]
  },
  {
    id: 'esquema-en-linea',
    titulo: 'Esquema en línea: se sube reducido y se carga solo',
    categoria: 'documentos',
    modos: ['Consulta', 'Diagnóstico', 'Estudio'],
    atajos: [],
    tags: ['subir', 'nube', 'en linea', 'online', 'otro pc', 'otra computadora', 'bajar', 'cargar', 'reducir', 'comprimir', 'peso', 'megas', 'mb', 'logos', 'marca de agua', 'pdf', 'esquema', 'automatico', 'firebase', 'sesion'],
    resumen: 'Cargas el PDF una sola vez. El programa lo reduce, comprueba que se lee igual y lo sube junto a la placa. Después, al abrir el modelo en cualquier equipo con tu cuenta, el esquema se carga solo.',
    pasos: [
      'Carga el PDF como siempre: en Estudio con "Más", "Crear desde PDF/CAD" y "Usar en este modelo", con "Líneas del esquema", o en Consulta con "Placa + esquema" y "Abrir PDF". Abajo ves el avance y un aviso cuando ya está en línea. Ese aviso es solo del esquema: la placa se guarda aparte, con "Guardar placa".',
      'En otro equipo inicia sesión y abre el modelo. El esquema baja una vez y queda en ese navegador; si alguien lo cambia, baja el nuevo.',
      'Suben esquemas las cuentas de editor y de administrador. Los técnicos activos los ven. Si un técnico abre otro PDF, queda solo en su navegador.',
      'Se quitan los logos en imagen, los enlaces y los datos ocultos. El texto y el dibujo no cambian: se comparan uno por uno con el original. Un logo que ya forma parte de una foto no se puede quitar.',
      'Las fotos y las páginas escaneadas pierden algo de resolución. Tu PDF original no se toca.',
      'Cada modelo tiene un solo esquema: cargar otro reemplaza al anterior en todos los equipos. Te pregunta antes de reemplazarlo. La X solo cierra el panel.',
      'Si falla la conexión, pulsa "Reintentar" o vuelve a abrir el modelo: continúa solo. Un esquema de más de 15 MB ya reducido no se sube.'
    ]
  },
  {
    id: 'visor-split-pdf',
    titulo: 'Pasar de la placa al esquema y del esquema a la placa (Placa + esquema)',
    categoria: 'documentos',
    modos: ['Consulta', 'Diagnóstico', 'Estudio'],
    atajos: ['Clic en un nombre del esquema', 'Ctrl + F', 'Rueda', 'Arrastrar'],
    tags: ['pdf', 'esquema', 'esquematico', 'documento', 'split', 'dividida', 'clic en el esquema', 'esquema a placa', 'seguir linea', 'saltar', 'ubicar', 'pin', 'numero de pin', 'numeracion', 'vbus', 'mitad', 'cerrar', 'copiar', 'copia rapida', 'buscar pdf', 'arrastrar', 'local'],
    resumen: 'Al pulsar una pieza de la placa, el esquema en PDF se abre en la página donde aparece y la marca con un recuadro rojo. Si eliges un pad, se centra en su número de pin. Al revés, un clic en el esquema marca esa pieza, ese pin o esa línea en la placa.',
    pasos: [
      'En Consulta, Diagnóstico o Estudio elige qué ver: "Placa", "Placa + esquema" o "Esquema". La primera vez pulsa "Placa + esquema" y después "Abrir PDF", o arrastra el archivo al panel derecho. Si creaste la placa con "Crear desde PDF/CAD", ese PDF ya está puesto. La placa y el esquema ocupan la mitad cada uno: arrastra la línea del medio para cambiarlo y usa el botón del panel derecho para ver el inspector.',
      'Pulsa un pad: el esquema se centra en el número de ese pin, aunque la pieza sea la misma. Pulsa un número de pin en el esquema (64, B3...) y se selecciona ese pad en la placa. Si el panel dice "Pin 64 en el esquema (pad 32 de la placa)", esa placa aún usa la numeración del dibujo: mira "Poner las líneas a los pads".',
      'Si no se puede saber qué pad es un pin, un aviso lo dice en vez de marcar uno al azar.',
      'Pulsa una pieza en 2D o en 3D: el esquema salta a ella. Con solo la placa a la vista, usa "Ver en el esquema" en el panel de selección.',
      'Del esquema a la placa: pasa el cursor sobre el nombre de una pieza o de una línea. Si está en la placa aparece un recuadro azul; haz clic y la placa la marca y la centra, en 2D o en 3D. El esquema no se mueve de sitio.',
      'Las líneas solo responden si los pads de la placa ya las tienen asignadas (mira "Líneas del esquema"). GND no responde, porque está en toda la placa. Si la pieza no está en esta placa, un aviso lo dice.',
      'Si la pieza aparece varias veces o está repartida en partes (U7000-1, U7000-2, o U901A, U901B), pasa de una a otra con las flechas junto a su nombre.',
      'Para buscar una línea u otro texto pulsa Ctrl + F, escríbelo y pulsa Enter. Enter otra vez pasa al siguiente resultado. El botón con el nombre de la pieza te devuelve a ella.',
      'Acerca con la rueda y mueve la hoja arrastrando. El botón de encuadre muestra la página entera.',
      'El esquema se recuerda para ese modelo en este navegador y se sube reducido (mira "Esquema en línea"). La X cierra el panel y vuelve a la placa sola; no borra nada. En una vista temporal solo se recuerda si pulsas "Usar en este modelo".',
      'Un PDF escaneado se puede ver, pero no permite buscar piezas. También puedes abrir imágenes.'
    ]
  },
  {
    id: 'nombre-real-de-linea',
    titulo: 'Poner a un pad el nombre real de su línea',
    categoria: 'documentos',
    modos: ['Estudio'],
    atajos: ['Clic en una línea del esquema', 'L'],
    tags: ['nombre de linea', 'net name', 'nombre tecnico', 'real', 'generico', 'no recuerdo', 'seguir linea', 'asignar', 'esquema', 'usar', 'poner a', 'de este equipo', 'no aparece', 'coincide', 'pin'],
    resumen: 'Toma el nombre de la línea del esquema o de la misma placa, sin tener que recordarlo, y avisa si el que escribiste no existe en ninguno de los dos.',
    pasos: [
      'En Modo Estudio pulsa "Placa + esquema" y elige un pad. Bajo "Línea de este pad" aparece la línea que el esquema da a ese pin: pulsa "Usar" para ponerla. Si ya es la correcta, dice que coincide.',
      'Si el esquema no permite saber qué pin es ese pad, aparecen las líneas de esa pieza para que elijas. Confírmala con el multímetro.',
      'También puedes hacerlo desde el esquema: elige el pad en la placa, pulsa el nombre de la línea en el esquema y después "Poner a...". Si esa línea ya está en la placa, se marca entera para seguirla, y el botón sigue ofreciendo el pad que tenías elegido.',
      'Con varios pads seleccionados (Ctrl + clic), "Poner a..." la pone a todos. Ctrl + Z lo deshace.',
      'Al abrir la lista de líneas, "De este equipo" muestra primero los nombres de la placa y del esquema. Los del catálogo general quedan en las otras pestañas y, al buscar, van al final.',
      'El aviso naranja indica que el nombre no sale en el esquema ni en otro pad. No lo cambia: puedes dejarlo si sabes que es correcto.',
      'Los nombres del esquema aparecen después de abrirlo una vez en esa visita. Un PDF escaneado no los trae.'
    ]
  },
  {
    id: 'fusionar-y-eliminar-seguro',
    titulo: 'Fusionar 2 Pads en SMD y Eliminación Segura',
    categoria: 'pistas',
    modos: ['Estudio'],
    atajos: ['Delete', 'Supr', 'Ctrl + Z'],
    tags: ['fusionar', 'unir pads', 'convertir', 'resistencia', 'eliminar', 'borrar', 'auto puente', 'reparar pista', 'corregir error'],
    resumen: 'Convierte 2 pads sueltos en un componente SMD real (Resistencia/Capacitor/Bobina/Diodo) o elimina pines sin romper la continuidad del resto de la línea.',
    pasos: [
      'Para fusionar: selecciona uno de los 2 pads sueltos en Modo Estudio, abre "Fusionar con otro pad" en el panel derecho, elige el tipo destino y haz clic en el segundo pad. Conserva redes, mediciones y pistas.',
      'Para eliminar: selecciona el componente o pin y pulsa la tecla Supr (Delete) o el botón "Eliminar" en el panel derecho, y confirma inline.',
      'Al eliminar un pin intermedio de una red, el sistema crea un auto-puente entre el nodo anterior y el siguiente para no destruir toda la línea.',
      'Si agregas después un nuevo pad con el mismo nombre de red en una red manual, se conecta automáticamente al pad más cercano de esa red.'
    ]
  },
  {
    id: 'trazado-pistas-redes',
    titulo: 'Pistas 1→N / Auto / Manual, Unir y Puentes',
    categoria: 'pistas',
    modos: ['Estudio'],
    atajos: ['Alt + Arrastrar', 'Doble clic', 'Clic derecho'],
    tags: ['pistas', 'rutas', 'hilos', 'unir pistas', 'manual', 'auto', 'secuencial', 'puente', 'deslizar', 'borrar tramo', 'flujo', 'invertir'],
    resumen: 'Controla cómo se dibujan las rutas ortogonales entre pads, crea ramas en T, desliza segmentos en paralelo y agrega puentes para esquivar otros componentes.',
    pasos: [
      'Selecciona una línea en Modo Estudio: su nombre aparece en la segunda barra. Púlsalo para abrir las herramientas de pistas y alternar entre "1→N" (orden de creación), "Auto" (cercanía) o "Manual".',
      'En ese mismo menú, usa "Unir Pistas" y haz clic en cadena (pad 1 → pad 2 → pad 3). Hacer clic de nuevo en un pad ya conectado abre una rama en "T".',
      'Arrastra cualquier segmento recto para deslizarlo en paralelo; usa Alt + Arrastrar o doble clic sobre un tramo para crear un puente ortogonal local.',
      'Pasa el cursor sobre un tramo y haz clic en × (o clic derecho) para borrar solo esa conexión sin afectar los pads ni sus valores.',
      'En el menú también están "Animar recorrido", "Invertir flujo", "Restaurar codos" (quita los codos movidos a mano) y "Limpiar Pistas" (borra las pistas de esa línea, no los pads).'
    ]
  },
  {
    id: 'consulta-omnibox-colores',
    titulo: 'Buscador Rápido, Navegador de Línea y Colores por Familias',
    categoria: 'consulta',
    modos: ['Consulta', 'Diagnóstico', 'Estudio'],
    atajos: ['Ctrl + K', '←', '→', 'Esc'],
    tags: ['buscar', 'omnibox', 'ctrl+k', 'navegar', 'anterior', 'siguiente', 'colores', 'familias', 'donde medir', 'inspector', 'espejo'],
    resumen: 'Encuentra cualquier componente o línea al instante, salta pad por pad a lo largo de la red activa y personaliza la paleta de 16 familias eléctricas.',
    pasos: [
      'Pulsa Ctrl + K (o haz clic en el buscador superior) para filtrar cualquier designador (R1401, TP1) o red (VBUS, I2C). Arriba salen las líneas, con cuántos puntos tienen: al elegir una se marcan todas sus piezas y la placa se encuadra. Debajo salen las piezas.',
      'Pasa el ratón por un pad en 2D para ver su línea, familia, estado y las escalas que tengan valor.',
      'Al seleccionar una línea, usa las flechas ← / → (o los botones < Anterior | Siguiente > abajo) para recorrer cada pad de la red.',
      '"Hilos" (en el menú "Ver" de Diagnóstico y Estudio) dibuja rectas entre los puntos de una misma línea. "Activa": solo los de la línea elegida. "Todas": los de toda la placa. "Off": ninguno. Son una guía para ver qué va con qué; no son las pistas reales.',
      'Revisa la sección "Dónde medir" en el inspector derecho para ver primero los puntos físicamente más accesibles (TestPoints, FPC y pasivos).',
      'Pulsa "Colores" en la sub-barra para elegir entre el tema clásico o la paleta de 16 familias (gris reservado para GND y rojo coral solo para selección activa).',
      'La misma red tiene el mismo color en Consulta, Diagnóstico y Estudio. En Consulta se ve con "Buses" activado. En Diagnóstico y Estudio, un pad con medición actual cambia a verde (correcto), naranja (alterado) o rojo (corto).'
    ]
  },
  {
    id: 'secuencias-y-video',
    titulo: 'Secuencias Multi-Red y Exportación de Video WebM',
    categoria: 'consulta',
    modos: ['Estudio', 'Consulta'],
    atajos: [],
    tags: ['secuencias', 'animar', 'video', 'exportar', 'webm', 'flujo', 'encendido', 'recorrido', 'grabacion'],
    resumen: 'Crea recorridos paso a paso que cruzan varias líneas (ej. entrada y salida de un IC) y expórtalos como video WebM directamente desde tu navegador.',
    pasos: [
      'En Modo Estudio, abre "Más" y "Secuencias" para definir pasos ordenados (red, sentido del flujo y etiqueta explicativa).',
      'Pulsa "Reproducir" para ver la animación secuencial o "Exportar Video" para grabar un archivo .webm 100% en tu PC (sin subir nada al servidor).',
      'En Modo Consulta, cualquier técnico puede reproducir esas secuencias desde el botón "Secuencias".'
    ]
  },
  {
    id: 'importador-cad-local',
    titulo: 'Importador CAD Local (.pcb / .brd / .cad / .bvr / .asc)',
    categoria: 'documentos',
    modos: ['Estudio'],
    atajos: ['Ctrl + S'],
    tags: ['cad', 'pcb', 'xzz', 'xinzhizao', 'consola', 'switch', 'ps5', 'xbox', 'valor de diodo', 'gencad', 'macbook', 'landrex', 'portatil', 'laptop', 'tarjeta grafica', 'rtx', 'boardview', 'esquema', 'usar solo como esquema', 'poco f7', 'iphone', 'bvr', 'brd', 'asc', 'importar', 'archivo', 'demo', 'placa demo', 'vista temporal', 'volver a mi placa', 'reemplazar', 'usar en este modelo'],
    resumen: 'Carga archivos Boardview (también .pcb de XZZ para consolas, .brd de MacBook y GenCAD .cad de portátiles y tarjetas gráficas) directamente en el navegador para visualizar su contorno, pines y redes en 2D y 3D sin depender de servidores externos.',
    pasos: [
      'En Modo Estudio, abre "Más" y pulsa "Crear desde PDF/CAD" o "Placa Demo".',
      'Selecciona un archivo .pcb (XZZ), .bvr, .brd, .cad, .asc o .json desde tu PC, o carga la placa demo integrada para probar.',
      'Los .brd de MacBook (820-xxxx) y los GenCAD traen cada pin con su línea: no hace falta esquema ni confirmar pads. En los .brd el tamaño de los pads es aproximado, los pines se numeran por orden y los puntos de prueba sin nombre aparecen como PT1, PT2... De los GenCAD no se traen las pistas.',
      'Los .pcb de XZZ traen las dos caras, el borde, los pads con su tamaño y la línea de cada pin. Si hay un archivo "PCB layer" y otro "YiDianTong (Diode value)" de la misma placa, usa el segundo: también trae valores de diodo, que quedan como valor sano. El archivo mide algunos pads de cada línea y el valor pasa a los demás de la misma línea; las líneas sin lectura quedan vacías.',
      'Para ver los valores, en Modo Consulta acerca la placa: salen en verde bajo cada pad. El botón "Valores" los muestra u oculta. También aparecen al pulsar un pad.',
      'En algunos .pcb las piezas y líneas tienen nombres genéricos (N1266, NET96), porque el archivo no trae los del fabricante; ahí el tipo de las piezas de dos pads es aproximado. Las pistas del archivo no se traen.',
      'Si tienes el .pcb y el esquema en PDF del mismo equipo, elige los dos a la vez (con Ctrl + clic): la placa sale del .pcb y el PDF queda al lado como esquema, aunque ese PDF también traiga un plano.',
      'Si ya subiste el .pcb y después eliges el PDF, pulsa "Usar solo como esquema" para no tocar la placa. "Reemplazar la placa" cambia la del .pcb por la del PDF y pide confirmación.',
      'Con los nombres del fabricante (POCO F7), al tocar un pad se marca su pin en el esquema, y al revés. Con nombres genéricos (N45, NET96) los dos archivos no tienen nada en común y no se pueden enlazar.',
      'Si el modelo todavía no tiene placa, el archivo pasa directo al modelo y se guarda solo. Si ya tiene una, se abre como vista temporal: tu placa queda intacta y nada se guarda en el modelo. Pulsa "Volver a mi placa" para recuperarla tal como estaba, con sus pistas, secuencias e historial.',
      'Mientras la vista temporal está abierta no se puede cambiar, reasignar ni eliminar sectores.',
      'Si editaste la vista temporal, se pide confirmación antes de descartarla. Para quedarte con esa placa, en Modo Estudio pulsa "Usar en este modelo" o Guardar (Ctrl + S). Se pide confirmación antes de reemplazar el sector; si estaba vacío, se guarda solo.',
      'En línea se guarda la placa ya convertida (piezas, pads y líneas), no el archivo original: ocupa menos y se abre en cualquier equipo al entrar al modelo. Un modelo admite hasta 1 MB; una placa de MacBook usa unos 0,6 MB. Las mediciones suman poco: una placa de 9.000 pads con diodo, voltios, uA y ohmios en todos también ronda los 0,6 MB. Conserva el archivo original en tu PC.'
    ]
  },
  {
    id: 'diagnostico-multimetro',
    titulo: 'Modo Diagnóstico y Multímetro USB',
    categoria: 'diagnostico',
    modos: ['Diagnóstico'],
    atajos: ['←', '→', 'O', 'I', 'Esc'],
    tags: ['diagnostico', 'multimetro', 'usb', 'medir', 'diodo', 'voltio', 'ohmio', 'corto', 'autohold', 'medir en orden', 'valor sano', 'placa buena', 'referencia'],
    resumen: 'Protege tu plantilla de referencia (valores sanos) mientras mides una placa dañada, con lectura en vivo desde multímetro USB y comparación automática.',
    pasos: [
      'Cambia al modo "Diagnóstico" en la cabecera superior (tus valores sanos quedan protegidos y las mediciones de prueba se guardan solo en tu navegador).',
      'Guardar nunca convierte una medición de prueba en valor sano. Si la placa medida estaba buena, abre en Diagnóstico el botón con el nombre del equipo y usa "Pasar a Placa Buena", o "Son de placa buena" en el aviso que aparece al guardar en Estudio (este último solo rellena los valores sanos vacíos).',
      '"Pasar a Placa Buena" llena los valores sanos vacíos. Los que ya tenían otro valor no se cambian: el aviso dice cuántos son y deja reemplazarlos.',
      'Selecciona la escala activa (Diodo, Voltio, µA u Ohmio) coincidiendo con el dial de tu multímetro.',
      'Usa "Medir en Orden" y las teclas ← / → para avanzar pad por pad y detectar cortos o líneas alteradas en tiempo real. Puedes medir toda la cara o solo un recorrido guardado (ver "Recorridos").'
    ]
  },
  {
    id: 'equipos-reparacion',
    titulo: 'Equipos: mediciones separadas por cada equipo reparado',
    categoria: 'diagnostico',
    modos: ['Diagnóstico'],
    tags: ['equipo', 'cliente', 'orden', 'telefonos iguales', 'mismo modelo', 'separar mediciones', 'nuevo equipo', 'limpiar', 'borrar mediciones', 'pruebas', 'reparacion', 'placa buena'],
    resumen: 'Mide varios equipos del mismo modelo sin borrar lo del anterior. Cada uno guarda sus mediciones aparte.',
    pasos: [
      'En Diagnóstico, abre el botón con el nombre del equipo, a la derecha de la primera barra. Las mediciones que ya tenías están en "Equipo 1".',
      'Pulsa "Nuevo equipo" y escribe el número de orden o el cliente. La placa queda sin mediciones y lista para medir.',
      'Para volver a otro, elígelo en la lista. El número de la derecha es cuántos pads tiene medidos, sumando todos los sectores.',
      'El lápiz cambia el nombre. La papelera borra el equipo con sus mediciones y no se puede deshacer; úsala cuando lo entregues.',
      '"Limpiar mediciones del sector" borra solo lo del equipo elegido en el sector que ves. Ctrl + Z lo recupera.',
      '"Pasar a Placa Buena" copia como valores sanos lo medido en el equipo elegido. Los valores sanos y los recorridos son del modelo y sirven para todos los equipos.',
      'Al cambiar de equipo se apaga HOLD, para no grabar en el equipo equivocado.',
      'Los equipos y sus mediciones se guardan solo en este navegador: no suben a la nube ni aparecen en otra computadora, y se pierden si borras los datos del navegador.'
    ]
  },
  {
    id: 'recorridos-medicion',
    titulo: 'Recorridos: medir solo los pads que elijas, en tu orden',
    categoria: 'diagnostico',
    modos: ['Estudio', 'Diagnóstico'],
    atajos: ['←', '→', 'Esc'],
    tags: ['recorrido', 'ruta', 'orden', 'secuencia de medicion', 'medir en orden', 'lista', 'elegir pads', 'conector', 'chip', 'pieza entera', 'carga', 'numerar', 'toda la cara'],
    resumen: 'Guarda con nombre los pads que siempre mides y su orden. "Medir en Orden" recorre solo esos, sin pasar por toda la cara.',
    pasos: [
      'En Estudio abre "Medir en Orden" y pulsa "Nuevo recorrido". Ponle nombre, por ejemplo "Carga".',
      'Pulsa los pads en la placa en el orden en que los vas a medir: cada uno muestra su número. Otro clic en el mismo lo quita. Para un chip o conector completo, elige la pieza y pulsa "Añadir entera".',
      'Cambia el orden con las flechas, o escribe otro número en la posición. GND y NC no se añaden.',
      'Pulsa "Guardar" en la ventana y después "Guardar placa" para tenerlo en línea. Puedes crear varios por placa.',
      'En Diagnóstico abre "Medir en Orden" y elige el recorrido. Empieza por su primer pad pendiente, graba con HOLD y pasa al siguiente. Si el siguiente está en la otra cara, la vista cambia sola.',
      '"Toda la Cara" mide como siempre: todos los pads de la cara que ves, en el orden en que se crearon.',
      'Para volver a medir pads que ya tienen valor, desmarca "Saltar medidos" o pulsa "Reiniciar desde Pad 1".',
      'El lápiz edita un recorrido y la papelera lo borra; las mediciones se conservan. Si borras una pieza de la placa, sus pads se saltan.',
      'Un recorrido lleva pads de una sola placa: la placa superior y la subplaca tienen los suyos.'
    ]
  },
  {
    id: 'entrar-con-cuenta',
    titulo: 'Entrar con tu cuenta',
    categoria: 'consulta',
    modos: ['Consulta', 'Diagnóstico', 'Estudio'],
    atajos: [],
    tags: ['iniciar sesion', 'login', 'credenciales', 'contraseña', 'cuenta', 'registro', 'registrarse', 'acceso', 'permiso', 'rol', 'tecnico', 'editor', 'historial', 'bitacora', 'bloquear', 'cerrar sesion', 'obs', 'usuario'],
    resumen: 'El programa pide una cuenta activa antes de mostrar la página principal, la librería de modelos y Board View.',
    pasos: [
      'Escribe tu correo y contraseña. El navegador recuerda la sesión: no la pide otra vez hasta que la cierres.',
      'Si no tienes cuenta, usa "Registrarse". Queda en espera hasta que un administrador la active.',
      'Un Técnico puede usar Consulta y Diagnóstico, y medir en FPC, batería e IC. Estudio, grabar la placa buena, guardar modelos y borrar son solo para Editor y Super Admin.',
      'Historial de reparaciones: todos ven los casos. Un Técnico solo cambia los que registró con su cuenta; los casos anteriores a este cambio los edita un Editor o Super Admin.',
      'Super Admin, en "Usuarios": al crear una cuenta eliges el rol y a la persona le llega un correo para poner su contraseña. Tu propia cuenta y la del propietario no se pueden bloquear, cambiar de rol ni eliminar ahí.',
      'En una computadora que usa otra persona, cierra la sesión con el botón de salida de la página principal. Guarda antes lo pendiente.',
      'La ventana para OBS (?obs=hud y similares) no pide cuenta: solo muestra la lectura del multímetro, sin modelos ni placas.'
    ]
  },
  {
    id: 'dos-computadoras',
    titulo: 'Dos computadoras con el mismo modelo',
    categoria: 'diagnostico',
    modos: ['Estudio'],
    atajos: ['Esc'],
    tags: ['dos computadoras', 'otra computadora', 'laptop', 'version', 'conflicto', 'guardar', 'nube', 'en linea', 'reemplazar', 'perder cambios', 'sincronizar'],
    resumen: 'Si otra computadora guardó el mismo modelo después de que lo abriste, el programa te avisa antes de guardar encima.',
    pasos: [
      'Al abrir un modelo o su Board View con una cuenta que puede editar, se carga lo último que haya en línea. Si ya tienes cambios sin guardar, no se tocan.',
      'Al guardar, si otra computadora guardó después, sale "Otra computadora guardó este modelo" y no se escribe nada hasta que elijas. Muestra la hora, las piezas, los pads con valor sano de cada versión y en cuántos pads difieren.',
      '"Usar la de en línea": carga lo que guardó la otra computadora. Se pierde lo que cambiaste aquí desde el último guardado.',
      '"Reemplazar con la de aquí": guarda lo tuyo. Se pierde lo que guardó la otra computadora.',
      '"Decidir después" o Esc: cierra la ventana y tus cambios siguen aquí sin guardar.',
      'Las dos versiones no se juntan solas: para no repetir trabajo, mide en una sola computadora a la vez, o guarda en una antes de abrir el modelo en la otra.',
      'Vale para la placa, los FPC, la batería, los IC, el Docktest y el MC-Meter.'
    ]
  },
  {
    id: 'proteger-valor-sano',
    titulo: 'Valor sano protegido: no se reemplaza sin avisar',
    categoria: 'diagnostico',
    modos: ['Estudio', 'Diagnóstico'],
    atajos: ['Ctrl + Z'],
    tags: ['valor sano', 'proteger', 'reemplazar', 'sobrescribir', 'corregir', 'editar valor', 'placa buena', 'hold', 'grabar', 'borrar valor', 'referencia'],
    resumen: 'Si un pad ya tiene valor sano y grabas otro distinto, el programa no lo cambia hasta que pulses "Reemplazar".',
    pasos: [
      'En Estudio, Grabar, OL, HOLD y "Copiar" del FPC avisan si el pad ya tiene otro valor sano. Pulsa "Reemplazar" para cambiarlo, o sigue con otro pad para conservarlo.',
      'Con HOLD, si la lectura es casi igual a la guardada, se conserva la que estaba y "Medir en Orden" pasa al siguiente.',
      'Para corregir a mano, escribe en el campo "Valor sano" y pulsa Enter, sal del campo o guarda con Ctrl + S. Solo acepta un número u OL. "Esc" cancela lo escrito.',
      'Al copiar a los demás pads de la línea, los que tenían otro valor sano se respetan. El aviso permite cambiarlos también.',
      '"Medir en Orden" empieza en el pad elegido si falta medirlo; si ya tiene valor, va al primero pendiente.',
      'Ctrl + Z recupera el valor anterior.'
    ]
  },
  {
    id: 'hold-grabar-solo',
    titulo: 'HOLD: grabar sin tocar el teclado',
    categoria: 'diagnostico',
    modos: ['Diagnóstico', 'Estudio'],
    atajos: ['O', '←', '→'],
    tags: ['hold', 'autohold', 'grabar', 'automatico', 'medir en orden', 'ol', 'perilla', 'dial', 'kohm', 'microamperios', 'cero'],
    resumen: 'Graba la lectura del multímetro cuando se queda quieta 1,2 segundos. En Estudio va al valor sano; en Diagnóstico, a la medición de prueba.',
    pasos: [
      'Activa HOLD, o pulsa "Medir en Orden", que lo activa y además pasa solo al siguiente pad.',
      'Apoya las puntas y espera el pitido. Después levántalas: hasta entonces no graba otra vez, para que la misma lectura no caiga en el pad siguiente.',
      'También graba valores bajos y 0.000. En voltios y µA no graba solo cerca de cero, porque eso marca con las puntas al aire: usa "Grabar".',
      'OL no se graba solo, porque con las puntas al aire también marca OL. Confírmalo con el botón OL, la tecla O o juntando las puntas 2 veces (ver "Manos libres").',
      'Si la perilla del multímetro está en otra escala, avisa y no graba.',
      'Los kΩ, MΩ, mV y mA se convierten al guardar: 4.532 kΩ queda como 4532 Ω.'
    ]
  },
  {
    id: 'manos-libres',
    titulo: 'Manos libres: gestos con las puntas y voz',
    categoria: 'diagnostico',
    modos: ['Diagnóstico', 'Estudio'],
    atajos: ['Juntar puntas 2 veces', 'Juntar puntas 3 veces'],
    tags: ['manos libres', 'gesto', 'gestos', 'puntas', 'juntar', 'toques', 'voz', 'hablar', 'escuchar', 'ol', 'invertir', 'microscopio', 'sin teclado', 'sin mouse', 'hold'],
    resumen: 'Graba OL y mide con puntas invertidas sin tocar la computadora, y escucha qué pad toca y qué se grabó.',
    pasos: [
      'Abre el icono de la mano, junto a HOLD, y marca "Gestos con las puntas", "Voz" o las dos. La elección se recuerda en este navegador.',
      'Los gestos funcionan con HOLD encendido, en Diodo y en Ohmios. "Medir en Orden" ya enciende HOLD.',
      'Si el pad marca OL, levanta las puntas y júntalas entre sí 2 veces: graba OL y, en "Medir en Orden", pasa al siguiente.',
      'En Diodo, júntalas 3 veces: anota OL si no había lectura y espera en el mismo pad. Cambia las puntas y mide; se guarda como invertida.',
      'El pitido agudo suena en cuanto el programa ve las puntas juntas. En cuanto lo oigas, sepáralas antes de 1 segundo. Después del último toque espera casi 1 segundo.',
      'Si dejas las puntas quietas sobre un pad en corto, HOLD graba 0.000 como siempre.',
      'Un gesto nunca cambia un valor sano ya guardado: avisa y no graba.',
      'La voz dice el pad y su línea, y después lo grabado. En Diagnóstico también dice si es normal, bajo o está en corto. Usa una voz en español instalada en la computadora; si no hay, avisa.'
    ]
  },
  {
    id: 'como-se-compara',
    titulo: 'Cómo decide si una medición es normal, corto, fuga u OL',
    categoria: 'diagnostico',
    modos: ['Diagnóstico', 'Consulta'],
    atajos: [],
    tags: ['corto', 'fuga', 'normal', 'tolerancia', 'ol', 'linea abierta', 'valor bajo', 'comparar', 'colores', 'verde', 'naranja', 'rojo'],
    resumen: 'Cada lectura se compara con el valor sano de ese mismo pad: un valor bajo no es falla si en la placa buena también es bajo.',
    pasos: [
      'Verde, normal: la diferencia es pequeña. En diodo se aceptan hasta 0.040, y menos si el valor sano es bajo (0.010 cuando el sano es 0.030).',
      'Rojo, en corto: la lectura cae a 0.000 (hasta 0.005 por la resistencia de los cables) y el valor sano no era así.',
      'Naranja, alterado: más alto, más bajo, muy bajo (posible fuga), OL cuando debía marcar un valor, o un valor cuando debía marcar OL.',
      'Si el valor sano es OL y también mide OL, es normal.',
      'Sin valor sano guardado solo se avisa del 0.000; lo demás queda como medido, sin juzgar.'
    ]
  },
  {
    id: 'puntas-invertidas',
    titulo: 'Medir con las puntas invertidas',
    categoria: 'diagnostico',
    modos: ['Diagnóstico', 'Estudio'],
    atajos: ['I', 'O'],
    tags: ['invertir', 'invertidas', 'puntas', 'negativo', 'imagen', 'lcd', 'ol', 'polaridad', 'al reves', 'segundo valor'],
    resumen: 'Guarda una segunda lectura de diodo para las líneas que dan OL en un sentido y un valor en el otro, como las negativas de imagen.',
    pasos: [
      'En escala Diodo, mide el pad. Si marca OL, pulsa "Invertir puntas" o la tecla I: el OL queda anotado como lectura normal si aún no había una.',
      'Cambia las puntas y mide. Mientras tanto el botón dice "Grabar invertido" y el campo que se va a llenar tiene borde azul. Esa lectura se guarda aparte, y al pasar a otro pad vuelve al sentido normal.',
      'Si un pad tiene lectura invertida, aparece primero, como "Diodo invertido"; debajo queda "Diodo normal".',
      'Al diagnosticar, la normal se compara con la normal y la invertida con la invertida. Si una de las dos falla, el pad se marca.',
      'Es opcional: los pads que no la necesitan y las placas guardadas antes siguen igual.'
    ]
  },
  {
    id: 'suite-docktest-mcmeter',
    titulo: 'Barra Plegable de Instrumentos, Docktest y MC-Meter Pro',
    categoria: 'diagnostico',
    modos: ['Diagnóstico', 'Estudio'],
    atajos: ['Espacio', 'Enter'],
    tags: ['instrumentos', 'ocultar', 'plegar', 'desplegar', 'docktest', 'mc meter', 'dmm', 'multimetro', 'km003c', 'carga', 'vbus', 'ibus', 'obs', 'pip', 'reacoplar'],
    resumen: 'Mantiene los displays del Multímetro y MC-Meter Pro colapsados en una barra compacta con lecturas en vivo para aprovechar toda la pantalla, desplegándolos en 1 clic cuando los necesites.',
    pasos: [
      'En la parte superior de un modelo abierto, la barra compacta muestra en vivo DMM y MC-Meter junto con sus botones rápidos Conectar/Salir.',
      'Pulsa "Desplegar Instrumentos" para abrir los paneles completos (botones SELECT/RANGE/AUTO, oscilograma, OBS y PiP) y "Ocultar Instrumentos" para volver a ganar espacio vertical.',
      'En Docktest toca el campo (VBUS, DP, DM, CC1, CC2) para capturar; Espacio o Enter avanza al siguiente campo.'
    ]
  },
  {
    id: 'suite-fpc-ic-rffe',
    titulo: 'Planos FPC, FPC Batería, IC / BGA y Módulo RFFE',
    categoria: 'diagnostico',
    modos: ['Diagnóstico', 'Estudio'],
    atajos: ['Espacio', 'Enter'],
    tags: ['fpc', 'bateria', 'conector', 'presets', 'espejo', 'ic', 'bga', 'matriz', 'rffe', 'rp2040', 'webserial', 'mfg id', 'prod id'],
    resumen: 'Módulos especializados para mapear conectores FPC, baterías con presets rápidos, matrices BGA de integrados y lectura de registros del bus RFFE.',
    pasos: [
      'Planos FPC y FPC Batería: define pines y valores patrón en "Placa Buena" (o carga un preset rápido en FPC Batería) y compara en "Diagnóstico" sin sobrescribir tu plantilla.',
      'Planos IC / BGA: crea un integrado indicando filas, columnas y esquina guía para medir pad por pad.',
      'Módulo RFFE: conecta el escáner RP2040 por WebSerial para leer y comparar MFG ID y PROD ID de los integrados del bus RFFE.'
    ]
  },
  {
    id: 'libreria-categorias',
    titulo: 'Categorías de la Librería de Modelos',
    categoria: 'consulta',
    modos: ['Consulta', 'Diagnóstico', 'Estudio'],
    atajos: [],
    tags: ['categoria', 'libreria', 'modelos', 'marcas', 'celulares', 'telefono', 'computadoras', 'laptop', 'macbook', 'tarjeta de video', 'rtx', 'consolas', 'playstation', 'buscar modelo', 'añadir equipo', 'crear modelo', 'editar equipo', 'renombrar', 'corregir nombre', 'cambiar marca', 'cambiar categoria', 'lapiz'],
    resumen: 'Separa los equipos en Celulares, Computadoras, Tarjetas de video y Consolas. Dentro de cada categoría salen solo sus marcas.',
    pasos: [
      'Abre "Librería Modelos" y elige la categoría arriba; el número indica cuántos equipos tiene. Después elige la marca y el modelo.',
      'Una marca puede estar en varias categorías: Apple muestra los iPhone en Celulares y las MacBook en Computadoras.',
      'En la primera pantalla, "Buscar marca o modelo..." busca en todas las categorías a la vez. Pulsa un resultado para abrirlo.',
      'Para crear un modelo pulsa "Añadir equipo", elige su categoría y su marca, y escribe el nombre. Si el equipo ya existe, el programa avisa y no lo reemplaza.',
      'Dentro de una marca o de un modelo, el menú de arriba lleva a otra categoría. Solo cambia lo que ves; no mueve ni guarda nada.',
      'Para corregir el nombre, la marca o la categoría, pulsa el lápiz del modelo en la lista de su marca, cambia los datos y pulsa "Guardar cambios" (solo editores). La placa, las mediciones y el esquema no cambian.',
      'Si la marca está mal escrita, usa "Corregir nombre" en ese formulario y elige si se corrige solo en ese equipo o en todos los de la marca.',
      'Los modelos anteriores se clasifican solos por su marca y nombre.'
    ]
  },
  {
    id: 'atajos-generales',
    titulo: 'Atajos de Teclado Generales',
    categoria: 'atajos',
    modos: ['Consulta', 'Diagnóstico', 'Estudio'],
    atajos: ['Ctrl + S', 'Ctrl + Z', 'Ctrl + Y', 'Ctrl + K', 'Shift + Flechas', 'Alt + Flechas', 'R', 'Supr', 'Esc'],
    tags: ['atajos', 'teclado', 'teclas', 'guardar', 'deshacer', 'rehacer', 'rotar', 'eliminar', 'cancelar', 'salir'],
    resumen: 'Resumen rápido de todos los atajos de teclado activos en el visor Boardview.',
    pasos: [
      'Ctrl + S: Guarda la placa en línea (Estudio). Junto al botón "Guardar placa" se lee "Sin guardar" mientras falte; cuando dice "Placa guardada" ya está en línea. Al cerrar con cambios pendientes pregunta si guardarlos.',
      'Ctrl + Z / Ctrl + Y (o Ctrl + Shift + Z): Deshacer y rehacer cambios en componentes y pistas. Cada arrastre, cambio de tamaño o cambio de nombre cuenta como un solo paso.',
      'Ctrl + K: Abrir buscador rápido de componentes y redes (Modo Consulta).',
      'R: Rota 90° el componente seleccionado o el fantasma del Sello SMD en 1 Clic.',
      'Alt + Rueda: Ajusta el tamaño del Sello SMD en 1 Clic en vivo sobre la foto.',
      'Shift: Bloquea ángulos 0°/45°/90° en Contorno PCB y alinea recto en dibujo de 2 pasos.',
      'Ctrl + clic: Selecciona varios pads o piezas. Ctrl + arrastrar en una zona vacía: selecciona con recuadro (Estudio).',
      'Ctrl + Shift + clic: Selecciona pads sueltos de cualquier pieza. L: les asigna una línea a todos (Estudio).',
      'Shift + Flechas: Mueve la pieza o el grupo seleccionado 1 px. Alt + Flechas: mueve solo el pad seleccionado (Estudio).',
      'Supr (Delete): Solicita confirmación para eliminar el componente seleccionado (Estudio).',
      '← / →: Navega los pads de la línea activa (Consulta) o de Medir en Orden (Diagnóstico).',
      'Esc: Cancela la herramienta activa, cierra modales o limpia la selección.'
    ]
  }
];
