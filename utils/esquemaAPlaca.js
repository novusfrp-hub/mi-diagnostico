// utils/esquemaAPlaca.js
// Decide qué pad de la placa es cada pin del esquema y propone su línea. El plano no numera los pads, pero sí
// marca los de GND: solo se acepta una numeración si todos los GND caen en su sitio. Si varias encajan, se
// asignan únicamente los pads en los que todas coinciden; el resto queda sin tocar.

import { padConLinea } from './asignarLinea';
import { normalizarNetName } from './boardviewNetUtils';
import { anotarLineas, ponerBolas, sinLinea as sinNombre } from './lineasPieza';

const FILAS_BGA = 'ABCDEFGHJKLMNPRTUVWY'; // sin I, O, Q, S, X, Z
const indiceFila = (letras) => (letras.length === 1
  ? FILAS_BGA.indexOf(letras)
  : (FILAS_BGA.indexOf(letras[0]) + 1) * FILAS_BGA.length + FILAS_BGA.indexOf(letras[1]));
const BOLA = /^([A-Z]{1,2})(\d{1,3})$/;

const esGnd = (pad) => normalizarNetName(pad.netName) === 'GND';
const centro = (p) => [p.x_rel + p.w / 2, p.y_rel + p.h / 2];

// Las ocho formas de girar o voltear una pieza. `espejo` dice si la voltea.
const GIROS = [false, true].flatMap((espejo) => [0, 1, 2, 3].map((g) => ({
  espejo,
  aplicar: ([x, y]) => {
    let [a, b] = espejo ? [-x, y] : [x, y];
    for (let i = 0; i < g; i++) [a, b] = [-b, a];
    return [a, b];
  }
})));

/** Bolas por letra y número: cada una al pad que ocupa su lugar en la cuadrícula. */
function* numeracionesBga(pads, pines) {
  const bolas = pines.map((p) => {
    const [, letras, col] = p.num.match(BOLA);
    return [Number(col), indiceFila(letras)];
  });
  const rango = (v) => [Math.min(...v), Math.max(...v)];
  const [c1, c2] = rango(bolas.map((b) => b[0]));
  const [f1, f2] = rango(bolas.map((b) => b[1]));
  for (const { espejo, aplicar } of GIROS) {
    const pos = pads.map((p) => aplicar(centro(p)));
    const [x1, x2] = rango(pos.map((p) => p[0]));
    const [y1, y2] = rango(pos.map((p) => p[1]));
    const enGrilla = pos.map(([x, y]) => [
      x2 > x1 ? c1 + ((x - x1) / (x2 - x1)) * (c2 - c1) : c1,
      y2 > y1 ? f1 + ((y - y1) / (y2 - y1)) * (f2 - f1) : f1
    ]);
    const usados = new Set();
    const orden = bolas.map(([c, f]) => {
      let mejor = -1;
      let d = 0.6;
      enGrilla.forEach(([x, y], i) => {
        const e = Math.hypot(x - c, y - f);
        if (e < d && !usados.has(i)) { d = e; mejor = i; }
      });
      if (mejor >= 0) usados.add(mejor);
      return mejor;
    });
    if (usados.size === pads.length) yield { espejo, orden };
  }
}

/** Filas o lados de una pieza con pines numerados 1, 2, 3... */
function* numeracionesCorridas(pads, total) {
  const pos = pads.map(centro);
  const xs = pos.map((p) => p[0]);
  const ys = pos.map((p) => p[1]);
  const [x1, x2, y1, y2] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const medio = [(x1 + x2) / 2, (y1 + y2) / 2];
  const area = (i) => pads[i].w * pads[i].h;
  const todos = pads.map((_, i) => i);

  // Los pads de sujeción (o el central de un chip) llevan los últimos números
  const comun = [...todos].sort((a, b) => area(a) - area(b))[Math.floor(total / 2)];
  const raros = todos.filter((i) => area(i) > area(comun) * 1.6 || area(i) < area(comun) / 1.6);
  const repartos = [{ normales: todos, extras: [] }];
  if (raros.length > 0 && raros.length <= 6 && total - raros.length >= 4) repartos.push({ normales: todos.filter((i) => !raros.includes(i)), extras: raros });
  // Conectores con cuatro pads en las puntas del mismo tamaño que los demás
  if (total >= 14) {
    const puntas = [[x1, y1], [x2, y1], [x1, y2], [x2, y2]].map(([x, y]) => (
      [...todos].sort((a, b) => Math.hypot(xs[a] - x, ys[a] - y) - Math.hypot(xs[b] - x, ys[b] - y))[0]
    ));
    if (new Set(puntas).size === 4) repartos.push({ normales: todos.filter((i) => !puntas.includes(i)), extras: puntas });
  }

  const giro = (indices, [mx, my]) => [...indices].sort((a, b) => Math.atan2(ys[a] - my, xs[a] - mx) - Math.atan2(ys[b] - my, xs[b] - mx));
  const ordenesExtra = (extras) => {
    if (extras.length < 2) return [extras];
    const rueda = giro(extras, medio);
    return [rueda, [...rueda].reverse()].flatMap((r) => r.map((_, k) => [...r.slice(k), ...r.slice(0, k)]))
      .concat([[...extras].sort((a, b) => xs[a] - xs[b] || ys[a] - ys[b]), [...extras].sort((a, b) => ys[a] - ys[b] || xs[a] - xs[b])]);
  };

  for (const { normales, extras } of repartos) {
    for (const { espejo, aplicar } of GIROS) {
      const p = new Map(normales.map((i) => [i, aplicar(pos[i])]));
      const vx = [...p.values()].map((q) => q[0]);
      const vy = [...p.values()].map((q) => q[1]);
      const [a1, a2, b1, b2] = [Math.min(...vx), Math.max(...vx), Math.min(...vy), Math.max(...vy)];
      const [ancho, alto] = [a2 - a1, b2 - b1];
      const porX = (l) => [...l].sort((a, b) => p.get(a)[0] - p.get(b)[0]);
      const porY = (l) => [...l].sort((a, b) => p.get(a)[1] - p.get(b)[1]);
      const izquierda = normales.filter((i) => p.get(i)[0] < a1 + ancho * 0.2);
      const derecha = normales.filter((i) => p.get(i)[0] > a2 - ancho * 0.2);
      const ordenes = [];
      if (izquierda.length + derecha.length === normales.length && ancho > 0) {
        const [izq, der] = [porY(izquierda), porY(derecha)];
        ordenes.push([...izq, ...[...der].reverse()]); // en U, lo habitual
        if (izq.length === der.length) {
          ordenes.push([...izq, ...der]);
          ordenes.push(izq.flatMap((v, i) => [v, der[i]])); // en zigzag
        }
      } else if (alto > 0 && ancho > 0) {
        // Cuatro lados: baja por la izquierda, sigue por abajo, sube por la derecha y vuelve por arriba
        const lado = (i) => {
          const [x, y] = p.get(i);
          const d = [(x - a1) / ancho, (b2 - y) / alto, (a2 - x) / ancho, (y - b1) / alto];
          return d.indexOf(Math.min(...d));
        };
        const lados = [0, 1, 2, 3].map((l) => normales.filter((i) => lado(i) === l));
        ordenes.push([...porY(lados[0]), ...porX(lados[1]), ...porY(lados[2]).reverse(), ...porX(lados[3]).reverse()]);
      } else {
        ordenes.push(alto > 0 ? porY(normales) : porX(normales));
      }
      for (const o of ordenes) for (const e of ordenesExtra(extras)) yield { espejo, orden: [...o, ...e] };
    }
  }
}

/** Numeraciones posibles que respetan los GND. Cada una dice, por pad, el índice de su pin. */
function numeracionesValidas(comp, pines) {
  const n = comp.pads.length;
  // Un plano que no marca GND no sirve para descartar: los dos sentidos quedan por confirmar
  if ((comp.padsSupuestos || pines.some((p) => p.libre)) && n <= 2 && !comp.pads.some(esGnd)) return n === 1 ? [{ pinDePad: [0] }] : [{ pinDePad: [0, 1] }, { pinDePad: [1, 0] }];
  // Pads que el programa dibujó sin saber su orden: ninguno está marcado como GND, así que eso no descarta nada
  const supuestos = comp.padsSupuestos && n > 2;
  const encaja = (pinDePad) => comp.pads.every((p, i) => (supuestos && !esGnd(p)) || esGnd(p) === (pines[pinDePad[i]].red === 'GND'));
  if (n === 1) return encaja([0]) ? [{ pinDePad: [0] }] : [];
  if (n === 2) return [[0, 1], [1, 0]].filter(encaja).map((pinDePad) => ({ pinDePad }));

  const invertir = (orden, pinesEnOrden) => {
    const r = new Array(n);
    orden.forEach((pad, k) => { r[pad] = pinesEnOrden[k]; });
    return r;
  };
  let candidatas = [];
  const conSuNombre = comp.pads.map((p) => pines.findIndex((q) => q.num === String(p.id))); // bolas que ya se llaman A1, A2...
  if (!supuestos && (comp.bolasEsquema || pines.every((p) => BOLA.test(p.num))) && conSuNombre.every((i) => i >= 0) && encaja(conSuNombre)) return [{ pinDePad: conSuNombre }];
  if (pines.every((p) => BOLA.test(p.num)) && new Set(pines.map((p) => p.num)).size === n) {
    candidatas = [...numeracionesBga(comp.pads, pines)].map(({ espejo, orden }) => ({ espejo, pinDePad: invertir(orden, pines.map((_, i) => i)) }));
  } else {
    const orden = pines.map((p, i) => [Number(p.num), i]).sort((a, b) => a[0] - b[0]);
    if (orden.every(([num], k) => num === k + 1)) {
      candidatas = [...numeracionesCorridas(comp.pads, n)].map((c) => ({ espejo: c.espejo, pinDePad: invertir(c.orden, orden.map((o) => o[1])) }));
    }
  }
  const uno = supuestos && comp.esquinaGuia ? pines.findIndex((p) => p.num === '1') : -1;
  const enSuEsquina = ({ pinDePad }) => {
    const [x, y] = centro(comp.pads[pinDePad.indexOf(uno)]);
    return (y < comp.h / 2 ? 'T' : 'B') + (x < comp.w / 2 ? 'L' : 'R') === comp.esquinaGuia;
  };
  return candidatas.filter((c) => encaja(c.pinDePad) && (uno < 0 || enSuEsquina(c)));
}

/** Un pad ya nombrado con una línea de su pieza descarta las numeraciones que le darían otra. */
function segunLineasPuestas(comp, pines, validas) {
  const delEsquema = new Set(pines.map((p) => p.red));
  const puestas = comp.pads.map((p) => normalizarNetName(p.netName)).map((red) => (red !== 'GND' && red && delEsquema.has(red) ? red : null));
  if (validas.length < 2 || puestas.every((red) => red === null)) return validas;
  const quedan = validas.filter((v) => puestas.every((red, i) => red === null || pines[v.pinDePad[i]].red === red));
  return quedan.length > 0 ? quedan : validas;
}

/**
 * Un .pcb o .brd ya trae el número real de cada pin. Se reconoce porque, número a número, sus líneas son las del
 * esquema. Devuelve Map número -> pin del esquema, o null.
 */
const SIN_NOMBRE_PROPIO = /^(NET\d+|N_.+|NC|GND)?$/;
export function pinesPropios(comp, pines) {
  if (!pines || comp.padsSupuestos || comp.pads.length < 3) return null;
  const porNumero = new Map(pines.map((p) => [p.num, p]));
  let estan = 0;
  let iguales = 0;
  let distintas = 0;
  comp.pads.forEach((pad) => {
    const pin = porNumero.get(String(pad.pin ?? pad.id));
    if (!pin) return;
    estan += 1;
    const [a, b] = [normalizarNetName(pad.netName), normalizarNetName(pin.red)];
    if (SIN_NOMBRE_PROPIO.test(a) || SIN_NOMBRE_PROPIO.test(b)) return;
    if (a === b) iguales += 1; else distintas += 1;
  });
  return estan >= comp.pads.length * 0.9 && iguales >= 2 && iguales >= distintas * 4 ? porNumero : null;
}

/** Número que el esquema da a cada pad: Map id del pad -> número, o null si queda alguna duda. */
export function pinesDePads(comp, pines) {
  if (!comp?.pads?.length) return null;
  const propios = pinesPropios(comp, pines);
  if (propios) return new Map(comp.pads.map((p) => [p.id, String(p.pin ?? p.id)]).filter(([, num]) => propios.has(num)));
  if (pines?.length !== comp.pads.length) return null;
  return numerar(comp, pines, segunLineasPuestas(comp, pines, numeracionesValidas(comp, pines)));
}
function numerar(comp, pines, validas) {
  // Los pines que se confunden entre sí pero van a la misma línea dan igual: vale cualquiera de sus órdenes
  if (validas.length === 0 || pines.some((p) => !p.num) || !comp.pads.every((_, i) => validas.every((v) => pines[v.pinDePad[i]].red === pines[validas[0].pinDePad[i]].red))) return null;
  // Si el orden que ya trae la placa es uno de los posibles, se queda
  const { pinDePad } = validas.find((v) => comp.pads.every((p, i) => pines[v.pinDePad[i]].num === String(p.pin ?? p.id))) || validas[0];
  return new Map(comp.pads.map((p, i) => [p.id, pines[pinDePad[i]].num]));
}

/** Condensadores de cuatro patas (iPhone) dibujados con dos pads: cuentan sus dos líneas. */
function enDosExtremos(comp, pines) {
  if (!pines || !comp.padsSupuestos || comp.pads.length !== 2 || pines.length < 3) return pines;
  const porLinea = [...new Map(pines.map((p) => [p.red, p])).values()];
  return porLinea.length === 2 && porLinea.every((p) => p.red) ? porLinea : pines;
}

/**
 * Cruza la placa con el esquema: { asignaciones: [{ comp, pad, red }], numeros: Map id de la pieza -> Map id del
 * pad -> su número en el esquema, pendientes: [{ comp, opciones }], resumen }.
 * Cada opción de una pieza pendiente es una lista con la línea de cada pad, en su orden.
 * Nunca propone cambios en pads que ya tienen línea.
 */
export function cruzarEsquema(componentes, redes) {
  const asignaciones = [];
  const resumen = { completas: 0, parciales: 0, dudosas: [], distintas: [], sinEsquema: [], sinPads: [] };
  const casos = componentes.map((comp) => {
    const pines = enDosExtremos(comp, redes.get(comp.nombre));
    if (!pines) { resumen.sinEsquema.push(comp.nombre); return null; }
    if (comp.pads.length === 0) { resumen.sinPads.push(comp.nombre); return null; }
    const propios = pinesPropios(comp, pines);
    if (propios) {
      comp.pads.forEach((pad) => {
        const red = propios.get(String(pad.pin ?? pad.id))?.red;
        if (red && sinNombre(pad)) asignaciones.push({ comp, pad, red });
      });
      resumen.completas += 1;
      return null;
    }
    // Si ya se nombraron pads a mano no cambian, y el resto se cruza igual
    if (pines.length !== comp.pads.length) { resumen.distintas.push(comp.nombre); return null; }
    const validas = segunLineasPuestas(comp, pines, numeracionesValidas(comp, pines));
    if (validas.length === 0) { resumen.distintas.push(comp.nombre); return null; }
    return { comp, pines, validas };
  }).filter(Boolean);

  // El sentido en que se numeran los chips es el mismo en toda la cara. Lo dicen los BGA que solo encajan de un modo:
  // en ellos tienen que coincidir la cuadrícula y los GND, así que no aciertan por casualidad.
  const votos = new Map();
  casos.forEach(({ comp, pines, validas }) => {
    if (!/^U\d/.test(comp.nombre) || comp.pads.length < 8 || !BOLA.test(pines[0].num)) return;
    const sentidos = new Set(validas.map((v) => v.espejo));
    if (sentidos.size !== 1 || validas[0].espejo === undefined) return;
    const v = votos.get(comp.cara) || [0, 0];
    v[validas[0].espejo ? 1 : 0] += 1;
    votos.set(comp.cara, v);
  });

  const pendientes = [];
  const numeros = new Map();
  casos.forEach(({ comp, pines, validas }) => {
    const [normal, volteado] = votos.get(comp.cara) || [0, 0];
    const claro = Math.max(normal, volteado) >= 2 && Math.min(normal, volteado) <= Math.max(normal, volteado) * 0.1;
    const utiles = /^U\d/.test(comp.nombre) && comp.pads.length > 2 && claro && validas[0].espejo !== undefined ? validas.filter((v) => v.espejo === volteado > normal) : validas;
    if (utiles.length === 0) { resumen.distintas.push(comp.nombre); return; }
    let dudosos = 0;
    comp.pads.forEach((pad, i) => {
      const posibles = new Set(utiles.map((v) => pines[v.pinDePad[i]].red));
      if (posibles.size > 1) { if (sinNombre(pad)) dudosos += 1; return; } // con línea ya puesta no hay nada que confirmar
      const [red] = posibles;
      if (red && sinNombre(pad)) asignaciones.push({ comp, pad, red });
    });
    if (dudosos > 0) {
      const distintas = new Map(utiles.map((v) => v.pinDePad.map((k) => pines[k].red)).map((o) => [o.join('|'), o]));
      pendientes.push({ comp, opciones: [...distintas.values()] });
    }
    if (comp.pads.length > 2) {
      const nums = numerar(comp, pines, utiles);
      if (nums) numeros.set(comp.id, nums);
    }
    if (dudosos === 0) resumen.completas += 1;
    else if (dudosos < comp.pads.length) resumen.parciales += 1;
    else resumen.dudosas.push(comp.nombre);
  });
  return { asignaciones, numeros, pendientes, resumen };
}

/**
 * Pone las líneas propuestas. `categoriaDe(red)` decide la familia; si la línea ya existía, manda la suya.
 * Con `numeros`, cada pad guarda además en `pin` el número que le da el esquema, si no es el que ya tenía.
 */
export function aplicarAsignaciones(componentes, asignaciones, categoriaDe, numeros = null) {
  const categorias = new Map();
  componentes.forEach((c) => c.pads.forEach((p) => {
    const red = normalizarNetName(p.netName);
    if (p.categoria && !categorias.has(red)) categorias.set(red, p.categoria);
  }));
  const porPieza = new Map();
  asignaciones.forEach(({ comp, pad, red }) => porPieza.set(comp.id, (porPieza.get(comp.id) || new Map()).set(pad.id, red)));
  return componentes.map((comp) => {
    const nuevas = porPieza.get(comp.id) || new Map();
    const nums = numeros?.get(comp.id);
    if (nuevas.size === 0 && !nums) return comp;
    const { lineas, ...resto } = comp;
    const pads = comp.pads.map((original) => {
      const pad = nums ? conPin(original, nums.get(original.id)) : original;
      const red = nuevas.get(pad.id);
      if (!red || !sinNombre(pad)) return pad;
      if (!categorias.has(red)) categorias.set(red, categoriaDe(red));
      return padConLinea(pad, red, categorias.get(red));
    });
    return { ...resto, pads, ...(lineas && pads.some(sinNombre) ? { lineas } : {}) };
  });
}

function conPin(pad, num) {
  const { pin, ...resto } = pad;
  if (num === String(pad.id)) return pin === undefined ? pad : resto;
  return pin === num ? pad : { ...resto, pin: num };
}

/**
 * Todo lo que un esquema aporta a una placa: bolas de los chips sin pads, líneas seguras en su pad y, en las
 * piezas dudosas, la lista de sus líneas. `resumen.conLista`: piezas sin pads que solo llevan esa lista.
 * `resumen.numeradas`: piezas que pasan a usar los números de pin del esquema.
 */
export function aplicarEsquema(componentes, redes, categoriaDe) {
  const conBolas = ponerBolas(componentes, redes, categoriaDe);
  const { asignaciones, numeros, pendientes, resumen } = cruzarEsquema(conBolas.componentes, redes);
  const { chips, bolas } = conBolas;
  const conLineas = aplicarAsignaciones(conBolas.componentes, asignaciones, categoriaDe, numeros);
  const numeradas = conLineas
    .filter((c, i) => c.pads.some((p, j) => p.pin !== conBolas.componentes[i].pads[j].pin))
    .map((c) => c.nombre);
  return {
    componentes: anotarLineas(conLineas, redes),
    asignaciones,
    pendientes,
    resumen: { ...resumen, chips, bolas, conLista: resumen.sinPads, numeradas }
  };
}
