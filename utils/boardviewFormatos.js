// utils/boardviewFormatos.js
// Dos formatos de Boardview de portátiles y tarjetas gráficas, leídos en el navegador:
//   - .brd de Landrex / OpenBoardView (MacBook 820-xxxx), en claro o codificado
//   - .cad GenCAD 1.4
// Los dos traen cada pin en su sitio y con su línea. Devuelven la placa como la de un plano PDF: la Cara B
// se guarda vista por detrás (ensamble.ejeB), así que se ve y se gira igual que las demás.

import { puntoDentro } from './ensamblePlacas';
import { buscarContorno, marcoDe, simplificar, unirSeguidos } from './planoPdfGeometria';

const MARGEN = 40;
const redondo = (n) => Math.round(n * 10) / 10;

const TIPOS = [
  [/^(U|IC)\d/, 'IC'],
  [/^(J|CN|CON|FPC|SIM)/, 'Conector'],
  [/^(TP|PT|PP|XW)\d/, 'TestPoint'],
  [/^(D|ZD|DZ|TVS|LED)\d/, 'Diodo'],
  [/^(L|FL|FB)\d/, 'Bobina'],
  [/^Q/, 'Transistor'],
  [/^R/, 'Resistencia'],
  [/^C/, 'Capacitor']
];
const tipoDe = (nombre, pines) => (pines === 1 ? 'TestPoint' : (TIPOS.find(([p]) => p.test(nombre))?.[1] || (pines > 2 ? 'IC' : 'Conector')));

/**
 * piezas: [{ nombre, cara, tipo?, pines: [{ id, red, x, y, w, h, redondo, diodo? }] }] con (x, y) en el centro y el eje Y hacia arriba.
 * trazosBorde: [[[x, y], ...], ...] líneas entre las que está el borde de la placa.
 */
export function armarPlaca(piezas, trazosBorde) {
  const conPines = piezas.filter((p) => p.pines.length > 0);
  if (conPines.length === 0) throw new Error('El archivo se abrió, pero no trae piezas con pines.');

  let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity];
  conPines.forEach((p) => p.pines.forEach((q) => {
    x1 = Math.min(x1, q.x - q.w / 2);
    x2 = Math.max(x2, q.x + q.w / 2);
    y1 = Math.min(y1, q.y - q.h / 2);
    y2 = Math.max(y2, q.y + q.h / 2);
  }));
  // El pad mediano mide unos 6 puntos: así se distinguen las bolas de un BGA también en una placa grande
  const lados = conPines.flatMap((p) => p.pines.map((q) => Math.min(q.w, q.h))).sort((a, b) => a - b);
  const escala = Math.max(2200, Math.min(4400, ((x2 - x1) * 6) / lados[lados.length >> 1])) / (x2 - x1);
  const aPuntos = ([x, y]) => [(x - x1) * escala, (y2 - y) * escala];
  const zona = { w: (x2 - x1) * escala, h: (y2 - y1) * escala };
  const cadenas = unirSeguidos(trazosBorde.map((pts) => ({ color: 'borde', pts: pts.map(aPuntos) })));
  const hallado = simplificar(buscarContorno(cadenas, zona), 0.5);
  // En la RTX 4090 lo más grande es una banda de serigrafía: el borde de verdad tiene las piezas dentro
  const candidato = hallado.map(([x, y]) => ({ x, y }));
  const dentro = conPines.filter(({ pines: [q] }) => puntoDentro(...aPuntos([q.x, q.y]), candidato)).length;
  const entero = candidato.length > 3 && dentro > conPines.length * 0.9;
  const borde = entero
    ? candidato
    : marcoDe([{ x: 0, y: 0 }, { x: zona.w, y: zona.h }]);
  const bx = Math.min(0, ...borde.map((p) => p.x)) - MARGEN;
  const by = Math.min(0, ...borde.map((p) => p.y)) - MARGEN;
  const outline = borde.map((p) => ({ x: Math.round(p.x - bx), y: Math.round(p.y - by) }));
  const xs = outline.map((p) => p.x);
  const ejeB = Math.min(...xs) + Math.max(...xs);

  const sello = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const lineas = new Set();
  let pads = 0;
  const componentes = conPines.map(({ nombre, cara, tipo, pines }, idx) => {
    const cajas = pines.map((q) => {
      const [cx, cy] = aPuntos([q.x, q.y]);
      const [w, h] = [Math.max(2, q.w * escala), Math.max(2, q.h * escala)];
      const x = cx - bx - w / 2;
      return { x: cara === 'B' ? ejeB - x - w : x, y: cy - by - h / 2, w, h };
    });
    const x = Math.floor(Math.min(...cajas.map((b) => b.x)));
    const y = Math.floor(Math.min(...cajas.map((b) => b.y)));
    const ids = new Set();
    pads += pines.length;
    return {
      id: `cad_${sello}_${idx}`,
      nombre,
      tipo: tipo || tipoDe(nombre, pines.length),
      cara,
      x,
      y,
      w: Math.ceil(Math.max(...cajas.map((b) => b.x + b.w))) - x,
      h: Math.ceil(Math.max(...cajas.map((b) => b.y + b.h))) - y,
      pads: pines.map((q, i) => {
        let id = q.id;
        for (let n = 2; ids.has(id); n++) id = `${q.id}_${n}`;
        ids.add(id);
        const netName = q.red || 'NC';
        if (netName !== 'NC') lineas.add(netName);
        return {
          id,
          netName,
          tipo: netName === 'GND' ? 'GND' : (netName === 'NC' ? 'NC' : 'DATA'),
          forma: q.redondo ? 'circle' : 'rect',
          x_rel: redondo(cajas[i].x - x),
          y_rel: redondo(cajas[i].y - y),
          w: redondo(cajas[i].w),
          h: redondo(cajas[i].h),
          ...(q.diodo ? { valorSanoDiodo: q.diodo } : {})
        };
      })
    };
  });
  componentes.sort((a, b) => b.w * b.h - a.w * a.h); // las pequeñas encima, para poder pulsarlas

  return {
    componentes,
    outline,
    ...(entero ? {} : { sinContorno: true }),
    ensamble: { ejeB },
    width: Math.round(Math.max(zona.w - bx, ...xs) + MARGEN),
    height: Math.round(Math.max(zona.h - by, ...outline.map((p) => p.y)) + MARGEN),
    stats: { componentes: componentes.length, pads, nets: lineas.size }
  };
}

// --- .brd ---

export const esBrdCodificado = (bytes) => bytes[0] === 0x23 && bytes[1] === 0xe2 && bytes[2] === 0x63 && bytes[3] === 0x28;
export const esBrdEnClaro = (texto) => /^\s*str_length:/.test(texto) && texto.includes('Pins:');

export function decodificarBrd(bytes) {
  const salida = new Uint8Array(bytes.length);
  bytes.forEach((b, i) => { salida[i] = b === 0 || b === 10 || b === 13 ? b : ~(((b >> 6) & 3) | (b << 2)); });
  return new TextDecoder('latin1').decode(salida);
}

/** Este formato no dice cuánto mide cada pad: se deduce de lo cerca que está el pin vecino de su pieza. */
function medirPines(pines) {
  const vecino = pines.map((p, i) => pines.reduce((d, q, j) => (i === j ? d : Math.min(d, Math.hypot(p.x - q.x, p.y - q.y) || d)), Infinity));
  const cercano = Math.min(...vecino);
  const lado = Number.isFinite(cercano) ? Math.min(40, Math.max(5, cercano * 0.55)) : 25;
  pines.forEach((p) => { p.w = lado; p.h = lado; p.redondo = pines.length !== 2; });
}

export function leerBrd(texto) {
  const secciones = {};
  let actual = null;
  texto.split(/\r?\n/).forEach((linea) => {
    const l = linea.trim();
    if (!l) return;
    if (/^[A-Za-z_]+\d?:$/.test(l)) { actual = secciones[l.slice(0, -1).toLowerCase()] = []; return; }
    actual?.push(l.split(/\s+/));
  });
  const { format = [], parts = [], pins = [] } = secciones;
  let puntos = 0;
  const piezas = parts.map(([nombre, lado]) => ({
    // Los puntos de prueba vienen todos con el nombre "...": se numeran para poder buscarlos
    nombre: /[A-Z0-9]/i.test(nombre) ? nombre.toUpperCase() : `PT${++puntos}`,
    cara: Number(lado) === 1 || (Number(lado) >= 4 && Number(lado) < 8) ? 'A' : 'B',
    pines: []
  }));
  pins.forEach(([x, y, , pieza, red]) => {
    const pines = piezas[Number(pieza) - 1]?.pines;
    if (!pines || !Number.isFinite(Number(x)) || !Number.isFinite(Number(y))) return;
    pines.push({ id: String(pines.length + 1), red: !red || /^UNCONNECTED$/i.test(red) ? 'NC' : red.toUpperCase(), x: Number(x), y: Number(y) });
  });
  piezas.forEach((p) => medirPines(p.pines));
  const borde = format.map(([x, y]) => [Number(x), Number(y)]);
  return armarPlaca(piezas, borde.length > 3 ? [[...borde, borde[0]]] : []);
}

// --- GenCAD ---

export const esGencad = (texto) => /^\s*\$HEADER\s+GENCAD\s/i.test(texto.slice(0, 200));

const partir = (linea) => (linea.includes('"')
  ? (linea.match(/"[^"]*"|\S+/g) || []).map((t) => t.replace(/^"|"$/g, ''))
  : linea.split(/\s+/));

const girar = ([x, y], grados) => {
  if (!grados) return [x, y];
  const [c, s] = [Math.cos((grados * Math.PI) / 180), Math.sin((grados * Math.PI) / 180)];
  return [x * c - y * s, x * s + y * c];
};

/** Puntos de un arco en sentido antihorario: inicio, fin y centro. */
function arco([ax, ay, bx, by, cx, cy]) {
  const radio = Math.hypot(ax - cx, ay - cy);
  const desde = Math.atan2(ay - cy, ax - cx);
  let hasta = Math.atan2(by - cy, bx - cx);
  if (hasta <= desde) hasta += Math.PI * 2;
  const pasos = Math.max(2, Math.ceil((hasta - desde) / 0.4));
  return [[ax, ay], ...Array.from({ length: pasos - 1 }, (_, i) => {
    const a = desde + ((hasta - desde) * (i + 1)) / pasos;
    return [cx + radio * Math.cos(a), cy + radio * Math.sin(a)];
  }), [bx, by]];
}

/** Puntos de una línea de dibujo (LINE, ARC, RECTANGLE, CIRCLE), o null. */
function dibujo([orden, ...resto]) {
  const n = resto.map(Number);
  if (orden === 'LINE') return [[n[0], n[1]], [n[2], n[3]]];
  if (orden === 'ARC') return arco(n);
  if (orden === 'RECTANGLE') return [[n[0], n[1]], [n[0] + n[2], n[1]], [n[0] + n[2], n[1] + n[3]], [n[0], n[1] + n[3]], [n[0], n[1]]];
  if (orden === 'CIRCLE') return arco([n[0] + n[2], n[1], n[0] + n[2], n[1], n[0], n[1]]);
  return null;
}

export function leerGencad(texto) {
  const pads = new Map(); // nombre -> { pts, redondo }
  const pilas = new Map(); // nombre -> pad de la cara de arriba
  const formas = new Map(); // nombre -> [{ id, pila, x, y, giro }]
  const piezas = new Map();
  const redes = new Map(); // "U1\n5" -> línea
  const borde = [];
  let seccion = '';
  let actual = null;
  let red = '';

  texto.split(/\r?\n/).forEach((linea) => {
    const l = linea.trim();
    if (!l) return;
    if (l[0] === '$') { seccion = l.slice(1).toUpperCase(); actual = null; return; }
    if (seccion === 'ROUTES') return; // las pistas de todas las capas: son casi todo el archivo y no se usan
    const t = partir(l);
    if (seccion === 'BOARD') {
      const pts = dibujo(t);
      if (pts) borde.push(pts);
    } else if (seccion === 'PADS') {
      if (t[0] === 'PAD') pads.set(t[1], actual = { pts: [], redondo: t[2] === 'ROUND' });
      else if (actual) actual.pts.push(...(dibujo(t) || []));
    } else if (seccion === 'PADSTACKS') {
      if (t[0] === 'PADSTACK') actual = t[1];
      else if (t[0] === 'PAD' && /^(TOP|ALL)$/.test(t[2]) && actual) pilas.set(actual, t[1]);
      else if (t[0] === 'PAD' && t[2] === 'BOTTOM' && actual && !pilas.has(actual)) pilas.set(actual, t[1]);
    } else if (seccion === 'SHAPES') {
      if (t[0] === 'SHAPE') formas.set(t[1], actual = []);
      else if (t[0] === 'PIN') actual?.push({ id: t[1], pila: t[2], x: Number(t[3]), y: Number(t[4]), giro: Number(t[6]) || 0 });
    } else if (seccion === 'COMPONENTS') {
      if (t[0] === 'COMPONENT') piezas.set(t[1], actual = { nombre: t[1], x: 0, y: 0, giro: 0, abajo: false, forma: '', espejo: '' });
      else if (!actual) return;
      else if (t[0] === 'PLACE') { actual.x = Number(t[1]); actual.y = Number(t[2]); }
      else if (t[0] === 'LAYER') actual.abajo = t[1] === 'BOTTOM';
      else if (t[0] === 'ROTATION') actual.giro = Number(t[1]) || 0;
      else if (t[0] === 'SHAPE') { actual.forma = t[1]; actual.espejo = t[2]; }
    } else if (seccion === 'SIGNALS') {
      if (t[0] === 'SIGNAL') red = t[1];
      else if (t[0] === 'NODE') redes.set(`${t[1]}\n${t[2]}`, red.toUpperCase());
    }
  });

  const placa = [...piezas.values()].map((p) => {
    const llevar = (q) => {
      const [a, b] = girar([p.espejo === 'MIRRORY' ? -q[0] : q[0], p.espejo === 'MIRRORX' ? -q[1] : q[1]], p.giro);
      return [p.x + a, p.y + b];
    };
    const pines = (formas.get(p.forma) || []).map((q) => {
      const pad = pads.get(pilas.get(q.pila));
      const pts = (pad?.pts.length ? pad.pts : [[-5, -5], [5, 5]]).map((v) => {
        const [a, b] = girar(v, q.giro);
        return llevar([q.x + a, q.y + b]);
      });
      const xs = pts.map((v) => v[0]);
      const ys = pts.map((v) => v[1]);
      const [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      return { id: q.id, red: redes.get(`${p.nombre}\n${q.id}`) || 'NC', x: (a + b) / 2, y: (c + d) / 2, w: b - a, h: d - c, redondo: Boolean(pad?.redondo) };
    });
    return { nombre: p.nombre.toUpperCase(), cara: p.abajo ? 'B' : 'A', pines };
  });
  return armarPlaca(placa, borde);
}
