// utils/planoPdfGeometria.js
// Convierte los trazos y textos de un plano de ubicación de piezas (PDF vectorial) en piezas y contorno
// del Boardview. No depende del lector de PDF ni del navegador: recibe geometría ya en coordenadas de página.
//   trazos:   [{ color, pts: [[x, y], ...] }]
//   rellenos: [{ color, pts }]
//   textos:   [{ texto, x, y, w, h }]  rectángulo que ocupa el texto

import { leerLetrasTrazadas } from './letrasTrazadas';
import { unirNombresConPads } from './planoPdfPads';

const ANCHO_LIENZO = 2200;
const MARGEN = 40;
const TOLERANCIA = 0.06;
const SIN_RED = 'SIN_NET'; // el plano no dice a qué línea va cada pad: no se inventa

const TIPOS = [
  [/^(TP|TEST|PON|POK|USB_BOOT|SH\d)/, 'TestPoint'],
  [/^(TH|NTC|R|VR)\d/, 'Resistencia'],
  [/^(TA|CT|C)\d/, 'Capacitor'],
  [/^(L|PL|FB|FL|B)\d/, 'Bobina'],
  [/^(D|ZD|V|FV|TVS|LED)\d/, 'Diodo'],
  [/^Q\d/, 'Transistor'],
  [/^(J|CN|CON|FPC|SOC|SIM|HDC|ANT|SANT|BTC|SPR\d|AW\d)/, 'Conector'],
  [/^(U|IC|PAM|F|OSC|X|Y)/, 'IC']
];
// Blindajes, agujeros y separadores entre placas: rodean o cruzan otras piezas y las taparían
const NO_ES_PIEZA = /^(SC|INP|SHIELD|BOTHHOLE|HOLE|MH)\d/;
const NOMBRE = /^[A-Z][A-Z0-9]*(?:[_-][A-Z0-9]+)*$/;

function caja(pts) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  pts.forEach(([x, y]) => {
    if (x < x1) x1 = x;
    if (x > x2) x2 = x;
    if (y < y1) y1 = y;
    if (y > y2) y2 = y;
  });
  return { x1, y1, x2, y2, w: x2 - x1, h: y2 - y1 };
}

const cerca = (a, b, tol = TOLERANCIA) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol;
const cerrada = (pts, tol = TOLERANCIA) => pts.length > 3 && cerca(pts[0], pts[pts.length - 1], tol);

/** Une trazos sueltos del mismo color por sus extremos, en el orden en que se dibujaron. */
function unirSeguidos(trazos) {
  const cadenas = [];
  let actual = null;
  trazos.forEach(({ color, pts }) => {
    if (pts.length < 2) return;
    if (actual && actual.color === color && !cerrada(actual.pts) && cerca(actual.pts[actual.pts.length - 1], pts[0])) {
      actual.pts.push(...pts.slice(1));
    } else {
      actual = { color, pts: [...pts] };
      cadenas.push(actual);
    }
  });
  return cadenas;
}

/** Une cadenas abiertas que comparten extremos aunque no se dibujaran seguidas. */
function unirPorExtremos(cadenas, tol = TOLERANCIA) {
  const paso = tol * 2;
  const celda = ([x, y]) => [Math.round(x / paso), Math.round(y / paso)];
  const mapa = new Map();
  const cambiar = (cad, alta) => [cad.pts[0], cad.pts[cad.pts.length - 1]].forEach((p) => {
    const k = celda(p).join();
    if (alta) mapa.set(k, (mapa.get(k) || new Set()).add(cad));
    else mapa.get(k)?.delete(cad);
  });
  const buscar = (p, propia) => {
    const [cx, cy] = celda(p);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const cad of mapa.get(`${cx + i},${cy + j}`) || []) {
          if (cad !== propia && (cerca(cad.pts[0], p, tol) || cerca(cad.pts[cad.pts.length - 1], p, tol))) return cad;
        }
      }
    }
    return null;
  };

  const vivas = new Set(cadenas);
  cadenas.forEach((c) => cambiar(c, true));
  cadenas.forEach((cad) => {
    if (!vivas.has(cad)) return;
    let otra = null;
    while (!cerrada(cad.pts, tol) && (otra = buscar(cad.pts[cad.pts.length - 1], cad) || buscar(cad.pts[0], cad))) {
      cambiar(cad, false);
      cambiar(otra, false);
      vivas.delete(otra);
      if (!cerca(otra.pts[0], cad.pts[cad.pts.length - 1], tol) && !cerca(otra.pts[otra.pts.length - 1], cad.pts[cad.pts.length - 1], tol)) cad.pts.reverse();
      const sigue = cerca(otra.pts[0], cad.pts[cad.pts.length - 1], tol) ? otra.pts : [...otra.pts].reverse();
      cad.pts = [...cad.pts, ...sigue.slice(1)];
      cambiar(cad, true);
    }
  });
  return [...vivas];
}

/** Quita puntos que no aportan forma (Douglas-Peucker). */
function simplificar(pts, tol) {
  if (pts.length < 3) return pts;
  const conservar = new Set([0, pts.length - 1]);
  const pila = [[0, pts.length - 1]];
  while (pila.length > 0) {
    const [a, b] = pila.pop();
    const [ax, ay] = pts[a];
    const dx = pts[b][0] - ax;
    const dy = pts[b][1] - ay;
    const largo = Math.hypot(dx, dy);
    let peor = tol;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i][0] - ax;
      const py = pts[i][1] - ay;
      const d = largo < 1e-6 ? Math.hypot(px, py) : Math.abs(px * dy - py * dx) / largo;
      if (d > peor) { peor = d; idx = i; }
    }
    if (idx > 0) {
      conservar.add(idx);
      pila.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => conservar.has(i));
}

/** El contorno es la línea que abarca casi todo el plano; si hay varias, se prefiere la de color. */
function buscarContorno(cadenas, zona) {
  const porColor = new Map();
  cadenas.forEach((c) => porColor.set(c.color, [...(porColor.get(c.color) || []), { color: c.color, pts: [...c.pts] }]));
  const candidatas = [];
  porColor.forEach((lista) => {
    const larga = lista.filter((c) => { const b = caja(c.pts); return b.w > 0.3 || b.h > 0.3; });
    unirPorExtremos(larga, 0.5).forEach((c) => {
      const b = caja(c.pts);
      if (b.w > zona.w * 0.6 && b.h > zona.h * 0.6) candidatas.push({ ...c, area: b.w * b.h });
    });
  });
  const negro = (c) => /^#0{3,6}$/.test(c.color);
  candidatas.sort((a, b) => Number(negro(a)) - Number(negro(b)) || b.area - a.area);
  return candidatas[0]?.pts || [];
}

function tipoDe(nombre, circular) {
  return TIPOS.find(([patron]) => patron.test(nombre))?.[1] || (circular ? 'TestPoint' : 'IC');
}

/** Esquina del encapsulado más próxima al punto del pin 1. */
function esquinaPin1(b, puntos) {
  const p = puntos.find((c) => c.x > b.x1 && c.x < b.x2 && c.y > b.y1 && c.y < b.y2);
  if (!p) return null;
  return `${p.y < (b.y1 + b.y2) / 2 ? 'T' : 'B'}${p.x < (b.x1 + b.x2) / 2 ? 'L' : 'R'}`;
}

/** Pads provisionales: los extremos en piezas de dos terminales, uno solo en puntos de prueba, ninguno en chips. */
function padsDe(nombre, tipo, w, h) {
  const pad = (id, netName, x, y, pw, ph, forma) => ({ id, netName, tipo: 'DATA', forma, x_rel: x, y_rel: y, w: pw, h: ph });
  if (tipo === 'TestPoint') return [pad('1', /^TP\d/.test(nombre) ? SIN_RED : nombre, 0, 0, w, h, 'circle')];
  if (!['Resistencia', 'Capacitor', 'Bobina', 'Diodo'].includes(tipo)) return [];
  const horizontal = w >= h;
  const largo = Math.max(3, Math.round((horizontal ? w : h) * 0.22));
  return horizontal
    ? [pad('1', SIN_RED, 0, 0, largo, h, 'rect'), pad('2', SIN_RED, w - largo, 0, largo, h, 'rect')]
    : [pad('1', SIN_RED, 0, 0, w, largo, 'rect'), pad('2', SIN_RED, 0, h - largo, w, largo, 'rect')];
}

/** Separador entre dos placas (INP...): anillo dibujado como una sola línea cerrada que contiene su nombre. */
function buscarFranja(cadenas, nombres, ancho) {
  const nombre = nombres.find((t) => /^INP\d/.test(t.texto));
  if (!nombre) return null;
  const x = nombre.x + nombre.w / 2;
  const y = nombre.y + nombre.h / 2;
  const area = (pts) => Math.abs(pts.reduce((s, p, i) => {
    const q = pts[(i + 1) % pts.length];
    return s + p[0] * q[1] - q[0] * p[1];
  }, 0)) / 2;
  const anillo = cadenas
    .filter((c) => cerrada(c.pts))
    .map((c) => ({ pts: c.pts, b: caja(c.pts) }))
    .filter(({ pts, b }) => b.w > ancho * 0.25 && x > b.x1 && x < b.x2 && y > b.y1 && y < b.y2
      && area(pts) < b.w * b.h * 0.5) // si no es hueco, taparía las piezas de dentro
    .sort((p, q) => p.b.w * p.b.h - q.b.w * q.b.h)[0];
  return anillo ? { nombre: nombre.texto, pts: anillo.pts } : null;
}

/** Rectángulo que rodea lo dibujado: hace de borde cuando el plano no trae el de la placa. */
export function marcoDe(puntos, margen = 25) {
  const b = caja(puntos.map((p) => [p.x, p.y]));
  const [x1, y1, x2, y2] = [b.x1 - margen, b.y1 - margen, b.x2 + margen, b.y2 + margen].map(Math.round);
  return [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }];
}

/** Planos con los nombres dibujados con líneas y los pads a la vista (Allegro). null si la página no es así. */
function interpretarPlanoTrazado({ trazos, rellenos }) {
  const hoja = caja(trazos.flatMap((t) => t.pts));
  const leidos = leerLetrasTrazadas(trazos, Math.max(hoja.w, hoja.h) * 0.045);
  const vistos = new Set();
  const nombres = leidos.filter((t) => /^[A-Z]{1,4}\d+$/.test(t.texto) && !vistos.has(t.texto) && vistos.add(t.texto));
  if (nombres.length < 20) return null;
  const { piezas, sinForma, guias } = unirNombresConPads({
    nombres: nombres.filter((t) => !NO_ES_PIEZA.test(t.texto)),
    textos: leidos,
    rellenos,
    trazos,
    cadenas: unirPorExtremos(unirSeguidos(trazos))
  });
  if (piezas.length < 20) return null;

  const cajas = [...piezas.map((p) => p.b), ...guias.map((g) => ({ x1: g.x - g.d / 2, y1: g.y - g.d / 2, x2: g.x + g.d / 2, y2: g.y + g.d / 2 }))];
  const total = caja(cajas.flatMap((b) => [[b.x1, b.y1], [b.x2, b.y2]]));
  const escala = ANCHO_LIENZO / Math.max(1, total.w);
  const ex = (x) => Math.round((x - total.x1) * escala + MARGEN);
  const ey = (y) => Math.round((y - total.y1) * escala + MARGEN);
  const sello = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const componentes = piezas.map(({ nombre, red, b, pads }, idx) => {
    const x = ex(b.x1);
    const y = ey(b.y1);
    const w = Math.max(4, ex(b.x2) - x);
    const h = Math.max(4, ey(b.y2) - y);
    const tipo = tipoDe(nombre, false);
    const propios = pads.map((p, i) => {
      const px = ex(p.b.x1);
      const py = ey(p.b.y1);
      const netName = p.red || SIN_RED;
      return {
        id: String(i + 1),
        netName,
        tipo: netName === 'GND' ? 'GND' : 'DATA',
        forma: p.redondo ? 'circle' : 'rect',
        x_rel: px - x,
        y_rel: py - y,
        w: Math.max(2, ex(p.b.x2) - px),
        h: Math.max(2, ey(p.b.y2) - py)
      };
    });
    return {
      id: `pdf_${sello}_${idx}`,
      nombre,
      tipo,
      cara: 'A',
      x,
      y,
      w,
      h,
      pads: propios.length > 0 ? propios : padsDe(nombre, tipo, w, h).map((p) => (red ? { ...p, netName: red } : p))
    };
  });
  componentes.sort((a, b) => b.w * b.h - a.w * a.h);
  return {
    componentes,
    outline: marcoDe(cajas.flatMap((b) => [{ x: ex(b.x1), y: ey(b.y1) }, { x: ex(b.x2), y: ey(b.y2) }])),
    sinContorno: true,
    escala,
    guias: guias.map((g) => ({ x: ex(g.x), y: ey(g.y), d: g.d * escala })),
    width: Math.round(total.w * escala + MARGEN * 2),
    height: Math.round(total.h * escala + MARGEN * 2),
    sinForma,
    omitidas: 0
  };
}

export function interpretarPlano({ trazos = [], rellenos = [], textos = [] }) {
  const nombres = textos.filter((t) => NOMBRE.test(t.texto) && (/\d/.test(t.texto) || /^TP/.test(t.texto)));
  if (nombres.length < 5 && trazos.length > 200) {
    const trazado = interpretarPlanoTrazado({ trazos, rellenos });
    if (trazado) return trazado;
  }
  const seguidas = unirSeguidos(trazos);

  // Las letras también son trazos: se descarta lo que sea menor que cualquier caja posible al buscar por nombre
  const formas = unirPorExtremos(seguidas.filter((c) => !cerrada(c.pts)).map((c) => ({ ...c, pts: [...c.pts] })))
    .concat(seguidas.filter((c) => cerrada(c.pts)))
    .filter((c) => cerrada(c.pts))
    .concat(rellenos.filter((r) => r.pts.length > 3))
    .map((c) => ({ ...caja(c.pts), lados: c.pts.length }))
    .filter((b) => b.w > 1 && b.h > 1)
    .sort((a, b) => a.w * a.h - b.w * b.h);

  const encontradas = [];
  const sinForma = [];
  let omitidas = 0;
  const vistos = new Set();
  nombres.forEach((t) => {
    if (vistos.has(t.texto)) return;
    vistos.add(t.texto);
    if (NO_ES_PIEZA.test(t.texto)) { omitidas++; return; }
    const cx = t.x + t.w / 2;
    const cy = t.y + t.h / 2;
    const forma = formas.find((b) => cx > b.x1 && cx < b.x2 && cy > b.y1 && cy < b.y2
      && b.w >= t.w * 0.75 && b.h >= t.h * 0.75);
    if (forma) encontradas.push({ nombre: t.texto, forma });
    else sinForma.push(t.texto);
  });

  // Lo normal es que una caja sea de una sola pieza: si varias comparten una, la caja es de otra cosa
  const usos = new Map();
  encontradas.forEach((e) => usos.set(e.forma, (usos.get(e.forma) || 0) + 1));
  const piezas = encontradas.filter((e) => usos.get(e.forma) === 1);
  encontradas.filter((e) => usos.get(e.forma) > 1).forEach((e) => sinForma.push(e.nombre));
  if (piezas.length === 0) return { componentes: [], outline: [], width: 0, height: 0, sinForma, omitidas };

  const zona = caja(piezas.flatMap(({ forma: b }) => [[b.x1, b.y1], [b.x2, b.y2]]));
  const contorno = buscarContorno(seguidas, zona);
  const total = caja([[zona.x1, zona.y1], [zona.x2, zona.y2], ...contorno]);
  const escala = ANCHO_LIENZO / Math.max(1, total.w);
  const ex = (x) => Math.round((x - total.x1) * escala + MARGEN);
  const ey = (y) => Math.round((y - total.y1) * escala + MARGEN);

  // Marcas del pin 1: círculos rellenos pequeños de un mismo color dentro de los chips
  const puntos = rellenos
    .map((r) => ({ ...caja(r.pts), lados: r.pts.length }))
    .filter((b) => b.lados > 8 && b.w < total.w * 0.02 && Math.abs(b.w - b.h) < b.w * 0.1)
    .map((b) => ({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 }));

  const franja = buscarFranja(seguidas, nombres, total.w);
  const sello = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`; // distinto en cada página
  const componentes = piezas.map(({ nombre, forma: b }, idx) => {
    const x = ex(b.x1);
    const y = ey(b.y1);
    const w = Math.max(6, ex(b.x2) - x);
    const h = Math.max(6, ey(b.y2) - y);
    const circular = b.lados > 12 && Math.abs(b.w - b.h) < Math.max(b.w, b.h) * 0.05;
    const tipo = tipoDe(nombre, circular);
    const guia = tipo === 'IC' ? esquinaPin1(b, puntos) : null;
    return {
      id: `pdf_${sello}_${idx}`,
      nombre,
      tipo,
      cara: 'A',
      x,
      y,
      w,
      h,
      pads: padsDe(nombre, tipo, w, h),
      ...(guia ? { esquinaGuia: guia } : {})
    };
  });

  // Las piezas grandes primero: así las pequeñas quedan encima y se pueden pulsar
  componentes.sort((a, b) => b.w * b.h - a.w * a.h);

  return {
    componentes,
    outline: simplificar(contorno, 0.12).map(([x, y]) => ({ x: ex(x), y: ey(y) })),
    ...(franja ? { franja: { nombre: franja.nombre, puntos: simplificar(franja.pts, 0.12).map(([x, y]) => ({ x: ex(x), y: ey(y) })) } } : {}),
    width: Math.round(total.w * escala + MARGEN * 2),
    height: Math.round(total.h * escala + MARGEN * 2),
    sinForma,
    omitidas
  };
}
