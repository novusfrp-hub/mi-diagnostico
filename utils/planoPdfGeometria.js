// utils/planoPdfGeometria.js
// Convierte los trazos y textos de un plano de ubicación de piezas (PDF vectorial) en piezas y contorno
// del Boardview. No depende del lector de PDF ni del navegador: recibe geometría ya en coordenadas de página.
//   trazos:   [{ color, pts: [[x, y], ...] }]
//   rellenos: [{ color, pts }]
//   textos:   [{ texto, x, y, w, h }]  rectángulo que ocupa el texto

import { leerLetrasTrazadas } from './letrasTrazadas';
import { contactosDe } from './planoPdfContactos';
import { unirNombresConPads } from './planoPdfPads';

const ANCHO_LIENZO = 2200;
const MARGEN = 40;
const TOLERANCIA = 0.06;
const decimas = (v) => Math.round(v * 10) / 10;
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
// Lo que seguro es una pieza de la placa, y no un rótulo, un chip de un diagrama o un punto de prueba
export const ES_PIEZA = /^(R|C|L|U|D|J|Q|F|X|Y|B|TH|TA|ZD|FB|IC|CN|CON|SOC|PAM|ANT|OSC|V|FV|LED|SIM|SW|RT|M|MIC)\d{2,}(_[A-Z])?$/; // R1107_E: el iPhone X añade una letra según el bloque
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
export function unirSeguidos(trazos) {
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
export function simplificar(pts, tol) {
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
export function buscarContorno(cadenas, zona) {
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
  candidatas.sort((a, b) => Number(esNegro(a.color)) - Number(esNegro(b.color)) || b.area - a.area);
  return candidatas[0]?.pts || [];
}
const esNegro = (color) => /^#0{3,6}$/.test(color);

/**
 * Agujeros grandes de la placa (el de la cámara, sobre todo): líneas cerradas del mismo color que el borde, dentro
 * de él y sin ninguna pieza en su interior. Si el plano es negro o hay demasiadas (algunos dibujan así las zonas de
 * soldadura), ese color no distingue nada y se exige un tamaño que ninguna caja suelta tiene.
 */
const MAXIMO_HUECOS = 8;
const HUECO_GRANDE = 0.015; // parte de la placa
function buscarHuecos(cadenas, contorno, piezas) {
  if (contorno.length < 4) return [];
  const lados = (pts) => pts.map(([x, y]) => ({ x, y }));
  const borde = lados(contorno);
  const total = caja(contorno);
  const color = cadenas.find((c) => c.pts.some((p) => contorno.some((q) => cerca(p, q, 0.01))) && caja(c.pts).w + caja(c.pts).h > total.w * 0.01 && cerca(c.pts[0], contorno.find((q) => cerca(c.pts[0], q, 0.01)) || [NaN, NaN], 0.01))?.color;
  const minimo = total.w * total.h * (esNegro(color) ? HUECO_GRANDE : 0.0008);
  const centros = piezas.map(({ forma: f }) => ({ x: (f.x1 + f.x2) / 2, y: (f.y1 + f.y2) / 2 }));
  const deEseColor = cadenas.filter((c) => c.color === color && c.pts.length > 1).map((c) => ({ ...c, pts: [...c.pts] }));
  const vistos = [];
  const huecos = unirPorExtremos(deEseColor, 0.1).filter((c) => cerrada(c.pts, 0.5)).map((c) => ({ pts: c.pts, b: caja(c.pts) }))
    .filter(({ b }) => b.w * b.h > minimo && b.w < total.w * 0.6 && b.h < total.h * 0.9)
    .filter(({ pts, b }) => {
      const figura = lados(pts);
      if (!figura.every((p) => puntoEn(p, borde)) || centros.some((p) => puntoEn(p, figura))) return false;
      if (vistos.some((v) => Math.abs(v.x1 - b.x1) + Math.abs(v.y2 - b.y2) < total.w * 0.004)) return false; // trazado dos veces
      vistos.push(b);
      return true;
    });
  const valen = huecos.length > MAXIMO_HUECOS ? huecos.filter(({ b }) => b.w * b.h > total.w * total.h * HUECO_GRANDE) : huecos;
  return valen.map(({ pts }) => pts);
}
function puntoEn({ x, y }, puntos) {
  let dentro = false;
  for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i++) {
    const [a, b] = [puntos[i], puntos[j]];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

const ALTO_LETRA = 3; // las tolerancias están pensadas para letras de unos 3 puntos

/**
 * Algunos planos de Allegro (los de Xiaomi y el del A02s) vienen en hojas de pocos centímetros y con cada lado de una caja trazado de ida
 * y vuelta, que parece una figura cerrada. Se amplían y se deja cada lado como una línea simple.
 */
function normalizarPlano({ trazos, rellenos, textos }, nombres) {
  const altos = nombres.map((t) => Math.min(t.w, t.h)).sort((a, b) => a - b);
  const alto = altos[altos.length >> 1] || ALTO_LETRA;
  const k = alto < ALTO_LETRA / 2 ? ALTO_LETRA / alto : 1;
  const ampliar = (pts) => (k === 1 ? pts : pts.map(([x, y]) => [x * k, y * k]));
  // A-B-A, a veces con el último punto repetido
  const idaYVuelta = (pts) => (pts.length === 3 || (pts.length === 4 && cerca(pts[2], pts[3], 1e-6))) && cerca(pts[0], pts[2], 1e-6);
  return {
    k,
    trazos: trazos.map((t) => ({ ...t, pts: ampliar(idaYVuelta(t.pts) ? t.pts.slice(0, 2) : t.pts) })),
    rellenos: k === 1 ? rellenos : rellenos.map((r) => ({ ...r, pts: ampliar(r.pts) })),
    textos: k === 1 ? textos : textos.map((t) => ({ ...t, x: t.x * k, y: t.y * k, w: t.w * k, h: t.h * k }))
  };
}

/**
 * Conectores y antenas dibujados con muchos trazos sueltos y ningún rectángulo que los rodee: ocupan lo que
 * ocupan sus trazos, reunidos desde el nombre hacia fuera sin entrar en las piezas ya encontradas. Si al reunirlos
 * se monta sobre otra pieza, se repite juntando solo lo que esté más pegado.
 */
const HUECOS = [0.5, 0.2, 0.08, 0.02]; // separación admitida entre trazos, en altos de letra
function cajasPorTrazos(sueltos, trazos, piezas, textos) {
  const cajas = trazos.map((t) => caja(t.pts));
  // Tramo a tramo: una línea quebrada, como el borde de la placa, no ocupa todo el rectángulo que la rodea
  const tramos = trazos.flatMap(({ pts }) => pts.slice(1).map((p, i) => caja([pts[i], p])));
  const dentroDe = (b, x1, y1, x2, y2, m) => b.x1 >= x1 - m && b.x2 <= x2 + m && b.y1 >= y1 - m && b.y2 <= y2 + m;
  return sueltos.map((t) => {
    const largo = Math.max(t.w, t.h);
    const alto = Math.min(t.w, t.h);
    const enZona = (x1, y1, x2, y2) => x2 > t.x - largo * 2 && x1 < t.x + t.w + largo * 2 && y2 > t.y - largo * 2 && y1 < t.y + t.h + largo * 2;
    const vecinas = piezas.filter(({ forma: f }) => enZona(f.x1, f.y1, f.x2, f.y2));
    const rotulos = textos.filter((o) => o !== t && enZona(o.x, o.y, o.x + o.w, o.y + o.h));
    const suyos = (lista) => lista.filter((b) => Math.max(b.w, b.h) < largo * 2.5 && enZona(b.x1, b.y1, b.x2, b.y2)
      && !vecinas.some(({ forma: f }) => dentroDe(b, f.x1, f.y1, f.x2, f.y2, 0.1)));
    // Las letras de otros nombres también son trazos y harían de puente hasta ellos
    const sinLetras = () => suyos(tramos).filter((b) => !rotulos.some((o) => dentroDe(b, o.x, o.y, o.x + o.w, o.y + o.h, Math.min(o.w, o.h) * 0.35)));
    const texto = { x1: t.x, y1: t.y, x2: t.x + t.w, y2: t.y + t.h };
    const reunir = (trozos, hueco) => {
      const total = { ...texto };
      const faltan = new Set(trozos);
      for (let crece = true; crece;) {
        crece = false;
        faltan.forEach((b) => {
          if (b.x1 > total.x2 + hueco || b.x2 < total.x1 - hueco || b.y1 > total.y2 + hueco || b.y2 < total.y1 - hueco) return;
          faltan.delete(b);
          total.x1 = Math.min(total.x1, b.x1);
          total.y1 = Math.min(total.y1, b.y1);
          total.x2 = Math.max(total.x2, b.x2);
          total.y2 = Math.max(total.y2, b.y2);
          crece = true;
        });
      }
      return total;
    };
    const centroDentro = (b, x, y) => x > b.x1 && x < b.x2 && y > b.y1 && y < b.y2;
    const pisa = (b) => vecinas.filter(({ forma: f }) => centroDentro(b, (f.x1 + f.x2) / 2, (f.y1 + f.y2) / 2)).length
      + sueltos.filter((o) => o !== t && centroDentro(b, o.x + o.w / 2, o.y + o.h / 2)).length;
    // Si se extendió demasiado, juntó trazos de otras cosas
    const vale = (b, tope = 2.5) => Math.max(b.x2 - b.x1, b.y2 - b.y1) <= largo * tope;
    const primero = reunir(suyos(cajas), alto * HUECOS[0]);
    let b = vale(primero) ? primero : texto; // de no haber otra cosa, solo se conoce el sitio
    if (!vale(primero) || pisa(primero) > 0) {
      const tope = /^(R|C|L|D|FB|FL)\d/.test(t.texto) ? 1.3 : 2.5; // una pieza de dos pads no es mucho mayor que su nombre
      const trozos = sinLetras();
      const posibles = [...HUECOS.map((k) => reunir(trozos, alto * k)).filter((q) => vale(q, tope)), b];
      const menos = Math.min(...posibles.map(pisa));
      b = posibles.find((q) => pisa(q) === menos);
    }
    return { nombre: t.texto, forma: { ...b, w: b.x2 - b.x1, h: b.y2 - b.y1, lados: 4 } };
  });
}

/** "R2789 R2799": nombres de piezas vecinas en un solo texto, separados por espacios. */
function separarPorEspacios(t) {
  const partes = [...t.texto.matchAll(/\S+/g)];
  if (partes.length < 2 || !partes.every(([s]) => ES_PIEZA.test(s) || /^TP\d+$/.test(s))) return [t];
  const n = t.texto.length;
  return partes.map(({ 0: texto, index }) => (t.w >= t.h
    ? { ...t, texto, x: t.x + (t.w * index) / n, w: (t.w * texto.length) / n }
    : { ...t, texto, y: t.y + (t.h * index) / n, h: (t.h * texto.length) / n }));
}

/** "R646R645": dos nombres seguidos que el PDF escribió como un solo texto. */
function separarPegados(t) {
  const [, uno, dos] = t.texto.match(/^([A-Z]{1,3}\d{2,5})([A-Z]{1,3}\d{2,5})$/) || [];
  if (!uno) return [t];
  const parte = uno.length / t.texto.length;
  return t.w >= t.h
    ? [{ ...t, texto: uno, w: t.w * parte }, { ...t, texto: dos, x: t.x + t.w * parte, w: t.w * (1 - parte) }]
    : [{ ...t, texto: uno, h: t.h * parte }, { ...t, texto: dos, y: t.y + t.h * parte, h: t.h * (1 - parte) }];
}

/** Un blindaje es una tapa: si cubre otras piezas, dibujarlo las escondería y se llevaría sus clics. */
const sinBlindajes = (piezas) => piezas.filter(({ nombre, forma: b }) => !/^(SH|SB|S)\d/.test(nombre)
  || piezas.filter(({ forma: f }) => f !== b && f.x1 >= b.x1 && f.x2 <= b.x2 && f.y1 >= b.y1 && f.y2 <= b.y2).length === 0);

function tipoDe(nombre, circular) {
  return TIPOS.find(([patron]) => patron.test(nombre))?.[1] || (circular ? 'TestPoint' : 'IC');
}

/** Esquina del encapsulado más próxima al punto del pin 1. */
function esquinaPin1(b, puntos) {
  const p = puntos.find((c) => c.x > b.x1 && c.x < b.x2 && c.y > b.y1 && c.y < b.y2 && (!c.d || c.d < Math.min(b.w, b.h) * 0.4));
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

export function interpretarPlano(hoja) {
  const original = { trazos: [], rellenos: [], ...hoja, textos: (hoja.textos || []).flatMap(separarPorEspacios) };
  const esNombre = (t) => NOMBRE.test(t.texto) && (/\d/.test(t.texto) || /^TP/.test(t.texto));
  const hallados = original.textos.filter(esNombre);
  if (hallados.length < 5 && original.trazos.length > 200) {
    const trazado = interpretarPlanoTrazado(original);
    if (trazado) return trazado;
  }
  const { k, trazos, rellenos, textos } = normalizarPlano(original, hallados);
  const nombres = textos.filter(esNombre).flatMap(separarPegados);
  const seguidas = unirSeguidos(trazos);

  // Las letras también son trazos: se descarta lo que sea menor que cualquier caja posible al buscar por nombre
  const todas = unirPorExtremos(seguidas.filter((c) => !cerrada(c.pts)).map((c) => ({ ...c, pts: [...c.pts] })))
    .concat(seguidas.filter((c) => cerrada(c.pts)))
    .filter((c) => cerrada(c.pts))
    .concat(rellenos.filter((r) => r.pts.length > 3))
    .map((c) => ({ ...caja(c.pts), lados: c.pts.length }));
  const formas = todas.filter((b) => b.w > 1 && b.h > 1).sort((a, b) => a.w * a.h - b.w * b.h);
  const zonaNombres = caja(nombres.map((t) => [t.x, t.y]));
  const areaTope = zonaNombres.w * zonaNombres.h * 0.4; // más grande solo es el contorno de la placa

  // Un blindaje o un hueco de la placa también rodean el nombre: son enormes o no lo tienen en el centro
  const esDeOtro = (b, t) => {
    const veces = (b.w * b.h) / (t.w * t.h);
    const desvio = Math.max(Math.abs(t.x + t.w / 2 - (b.x1 + b.x2) / 2) / b.w, Math.abs(t.y + t.h / 2 - (b.y1 + b.y2) / 2) / b.h);
    return k !== 1 && (veces > 200 || (veces > 60 && desvio > 0.2));
  };

  // Tan grande solo puede ser un chip o un conector
  const desmedida = (b, t) => /^[A-Z]{1,4}\d+$/.test(t.texto) && (b.w * b.h) / (t.w * t.h) > (/^(TP|R|RS|C)\d/.test(t.texto) ? 200 : 400) && !/^(U|IC|SOC|J|CN|CON|SIM|SH|M)\d/.test(t.texto);

  // Un conector se dibuja con varios marcos, uno dentro de otro: el suyo es el de fuera, que también rodea sus pads
  const marcoExterior = (b, t) => {
    if (!/^(J|CN|CON|FPC)\d/.test(t.texto)) return b;
    const [x, y] = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
    return formas.filter((f) => f.w * f.h > b.w * b.h && f.w * f.h < b.w * b.h * 2.2
      && f.x1 <= b.x1 + 0.1 && f.x2 >= b.x2 - 0.1 && f.y1 <= b.y1 + 0.1 && f.y2 >= b.y2 - 0.1
      && Math.abs((f.x1 + f.x2) / 2 - x) < f.w * 0.08 && Math.abs((f.y1 + f.y2) / 2 - y) < f.h * 0.08
      && !nombres.some((o) => o.texto !== t.texto && o.x + o.w / 2 > f.x1 && o.x + o.w / 2 < f.x2 && o.y + o.h / 2 > f.y1 && o.y + o.h / 2 < f.y2)).pop() || b;
  };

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
    const cabe = (parte) => (b) => cx > b.x1 && cx < b.x2 && cy > b.y1 && cy < b.y2 && b.w >= t.w * parte && b.h >= t.h * parte && b.w * b.h < areaTope;
    // En piezas muy pequeñas el nombre se sale de su caja. Una letra suelta no llega a la mitad del nombre
    const ajustada = formas.find(cabe(0.75));
    const justa = !ajustada || ajustada.w * ajustada.h > t.w * t.h * 12 ? formas.find((b) => cabe(0.45)(b) && b.w * b.h < t.w * t.h * 4) : null;
    const forma = justa || (ajustada && !desmedida(ajustada, t) && !(ES_PIEZA.test(t.texto) && esDeOtro(ajustada, t)) ? ajustada : null);
    if (forma) encontradas.push({ nombre: t.texto, forma: marcoExterior(forma, t) });
    else sinForma.push(t.texto);
  });

  // Lo normal es que una caja sea de una sola pieza: si varias comparten una, la caja es de otra cosa
  const usos = new Map();
  encontradas.forEach((e) => usos.set(e.forma, (usos.get(e.forma) || 0) + 1));
  const piezas = encontradas.filter((e) => usos.get(e.forma) === 1);
  encontradas.filter((e) => usos.get(e.forma) > 1).forEach((e) => sinForma.push(e.nombre));
  // Piezas con el nombre al lado o más grande que ellas: el círculo (puntos de prueba) o el recuadro libre más próximo
  if (piezas.length > sinForma.length) {
    const ocupada = (b) => piezas.some(({ forma: f }) => b.x1 >= f.x1 - 0.1 && b.x2 <= f.x2 + 0.1 && b.y1 >= f.y1 - 0.1 && b.y2 <= f.y2 + 0.1);
    const libres = new Set(todas.filter((b) => b.w > 0.3 && b.h > 0.3 && !ocupada(b)));
    const redonda = (b) => b.lados > 7 && Math.abs(b.w - b.h) < b.w * 0.1;
    const sueltas = new Set(sinForma.filter((n) => /^(TP|R|C|L|D|FB)\d+(_[A-Z])?$/.test(n)));
    const parejas = nombres.filter((t) => sueltas.has(t.texto)).flatMap((t) => {
      const alto = Math.min(t.w, t.h);
      const largo = Math.max(t.w, t.h);
      const esPunto = /^TP/.test(t.texto);
      const sirve = esPunto
        ? (b) => redonda(b) && b.w > alto * 0.5 && b.w < alto * 5
        : (b) => b.lados <= 6 && (b.w > b.h) === (t.w > t.h) && Math.max(b.w, b.h) > largo * 0.4 && Math.max(b.w, b.h) < largo * 1.3
          && Math.max(b.w, b.h) < Math.min(b.w, b.h) * 3.5 && Math.min(b.w, b.h) > alto * 0.5;
      return [...libres].filter(sirve).map((b) => {
        const [x, y] = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
        const d = esPunto
          ? Math.hypot(Math.max(0, t.x - x, x - t.x - t.w), Math.max(0, t.y - y, y - t.y - t.h))
          : Math.hypot(Math.max(0, t.x - b.x2, b.x1 - t.x - t.w), Math.max(0, t.y - b.y2, b.y1 - t.y - t.h));
        return { t, b, d, alCentro: Math.hypot(t.x + t.w / 2 - x, t.y + t.h / 2 - y) };
      }).filter(({ d, alCentro }) => d < alto * (esPunto ? 2.5 : 0.5) && (esPunto || alCentro < largo * 0.6));
    }).sort((p, q) => (Math.abs(p.d - q.d) > 0.01 ? p.d - q.d : p.alCentro - q.alCentro));
    parejas.forEach(({ t, b }) => {
      if (!libres.has(b) || !sueltas.delete(t.texto)) return;
      libres.delete(b);
      piezas.push({ nombre: t.texto, forma: b });
      sinForma.splice(sinForma.indexOf(t.texto), 1);
    });
  }
  if (piezas.length > sinForma.length) { // en una hoja de esquema no hay piezas que ubicar
    const faltan = new Set(sinForma.filter((n) => ES_PIEZA.test(n)));
    const sueltos = nombres.filter((t) => faltan.has(t.texto) && faltan.delete(t.texto));
    piezas.push(...cajasPorTrazos(sueltos, trazos, piezas, textos));
    sinForma.splice(0, sinForma.length, ...sinForma.filter((n) => !ES_PIEZA.test(n)));
  }
  if (piezas.length === 0) return { componentes: [], outline: [], width: 0, height: 0, sinForma, omitidas };

  const zonaDe = () => caja(piezas.flatMap(({ forma: b }) => [[b.x1, b.y1], [b.x2, b.y2]]));
  // El título de la hoja puede parecer una pieza ("PCB 820-00863 X891"): queda lejos de todas las demás
  const altoZona = [...piezas].sort((a, b) => a.forma.y1 - b.forma.y1);
  [altoZona[0], altoZona[altoZona.length - 1]].forEach((p, i) => {
    const vecina = altoZona[i === 0 ? 1 : altoZona.length - 2];
    if (piezas.length < 20) return;
    const hueco = i === 0 ? vecina.forma.y1 - p.forma.y2 : p.forma.y1 - Math.max(...altoZona.slice(0, -1).map((q) => q.forma.y2));
    const borde = hueco > zonaDe().h * 0.05 ? buscarContorno(seguidas, zonaDe()) : [];
    if (borde.length > 3 && borde.every(([, y]) => (i === 0 ? y > p.forma.y2 : y < p.forma.y1))) {
      piezas.splice(piezas.indexOf(p), 1);
      sinForma.push(p.nombre);
    }
  });
  const zona = zonaDe();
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
  // Otros planos la dibujan como un circulito sin rellenar
  seguidas.forEach((c) => {
    if (c.pts.length < 9 || !cerrada(c.pts)) return;
    const b = caja(c.pts);
    if (b.w < total.w * 0.02 && Math.abs(b.w - b.h) < b.w * 0.1) puntos.push({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2, d: b.w });
  });
  const huecos = buscarHuecos(seguidas, contorno, piezas).map((pts) => ({ puntos: simplificar(pts, 0.12).map(([x, y]) => ({ x: ex(x), y: ey(y) })) }));

  const franja = buscarFranja(seguidas, nombres, total.w);
  const sello = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`; // distinto en cada página
  const componentes = sinBlindajes(piezas).map(({ nombre, forma: b }, idx) => {
    const x = ex(b.x1);
    const y = ey(b.y1);
    const w = Math.max(6, ex(b.x2) - x);
    const h = Math.max(6, ey(b.y2) - y);
    const circular = b.lados > 12 && Math.abs(b.w - b.h) < Math.max(b.w, b.h) * 0.05;
    const tipo = tipoDe(nombre, circular);
    const guia = tipo === 'IC' || tipo === 'Conector' ? esquinaPin1(b, puntos) : null;
    const contactos = /^(J|CN|CON|FPC)\d/.test(nombre) ? contactosDe(b, trazos) : null;
    const pads = contactos ? contactos.map((p, i) => ({
      id: String(i + 1), netName: SIN_RED, tipo: 'DATA', forma: 'rect',
      x_rel: decimas((p.x1 - b.x1) * escala), y_rel: decimas((p.y1 - b.y1) * escala),
      w: decimas((p.x2 - p.x1) * escala), h: decimas((p.y2 - p.y1) * escala)
    })) : padsDe(nombre, tipo, w, h);
    return {
      id: `pdf_${sello}_${idx}`,
      nombre,
      tipo,
      cara: 'A',
      x,
      y,
      w,
      h,
      pads,
      ...(contactos ? { contactos: contactos.sujecion } : {}), // pads reales, todavía sin saber cuál es el 1
      ...(pads.length === 2 || contactos ? { padsSupuestos: 1 } : {}), // el plano no dice cuál es cada extremo ni cuál va a GND
      ...(guia ? { esquinaGuia: guia } : {})
    };
  });

  // Las piezas grandes primero: así las pequeñas quedan encima y se pueden pulsar
  componentes.sort((a, b) => b.w * b.h - a.w * a.h);

  return {
    componentes,
    outline: simplificar(contorno, 0.12).map(([x, y]) => ({ x: ex(x), y: ey(y) })),
    escala: escala * k,
    ...(huecos.length > 0 ? { huecos } : {}),
    ...(franja ? { franja: { nombre: franja.nombre, puntos: simplificar(franja.pts, 0.12).map(([x, y]) => ({ x: ex(x), y: ey(y) })) } } : {}),
    width: Math.round(total.w * escala + MARGEN * 2),
    height: Math.round(total.h * escala + MARGEN * 2),
    sinForma,
    omitidas
  };
}
