// utils/confirmarPads.js
// Qué medir para saber qué pad lleva cada línea en las piezas que el esquema deja en duda.
// Idea: una punta en un punto que ya se sabe de la línea y la otra en los pads dudosos; el que pita es el suyo.

import { normalizarNetName } from './boardviewNetUtils';

const MAX_PREGUNTAS = 6;
const SIN_LINEA = ['', 'SIN_NET', '---'];
const cara = (comp) => comp.cara || 'A';
const centroPad = (comp, pad) => [comp.x + pad.x_rel + pad.w / 2, comp.y + pad.y_rel + pad.h / 2];

/** Un chip con pads repartidos por el centro es un BGA: la punta no llega a sus bolas. */
export function esBga(comp) {
  if (comp.pads.length < 9) return false;
  const xs = comp.pads.map((p) => p.x_rel + p.w / 2);
  const ys = comp.pads.map((p) => p.y_rel + p.h / 2);
  const [x1, x2, y1, y2] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const dentro = (v, a, b) => v > a + (b - a) * 0.22 && v < b - (b - a) * 0.22;
  return xs.filter((x, i) => dentro(x, x1, x2) && dentro(ys[i], y1, y2)).length > 4;
}

/** Bobinas, ferritas y fusibles unen sus dos lados: es normal que piten los dos pads. */
export const uneSusLados = (comp) => comp.pads.length === 2 && /^(PL|L|FB|FL|F|B)\d/i.test(comp.nombre);

/** Map línea -> puntos de la placa donde se puede apoyar la punta. */
export function crearReferencias(componentes) {
  const mapa = new Map();
  componentes.forEach((comp) => {
    if (esBga(comp)) return;
    comp.pads.forEach((pad) => {
      const red = normalizarNetName(pad.netName);
      if (SIN_LINEA.includes(red) || red === 'GND' || red === 'NC') return;
      if (!mapa.has(red)) mapa.set(red, []);
      mapa.get(red).push({ comp, pad });
    });
  });
  return mapa;
}

/**
 * Medidas útiles para una pieza pendiente, de la mejor a la peor:
 * [{ red, pads: [índices entre los que hay que elegir], pitan, referencia: { comp, pad } | null }]
 * `pitan`: a cuántos de esos pads llega la línea; en un conector de batería son varios.
 * `tierra`: la línea es GND y la punta se apoya en el blindaje.
 * Sin ningún punto conocido devuelve una sola, con referencia null.
 */
export function preguntasDe({ comp, opciones }, referencias) {
  const lineas = new Map();
  opciones[0].forEach((_, i) => {
    const posibles = new Set(opciones.map((o) => o[i]));
    if (posibles.size < 2) return;
    posibles.forEach((red) => {
      if (!red || red === 'GND') return;
      if (!lineas.has(red)) lineas.set(red, []);
      lineas.get(red).push(i);
    });
  });

  const pitan = (red, pads) => Math.max(...opciones.map((o) => pads.filter((i) => o[i] === red).length));
  const [cx, cy] = [comp.x + comp.w / 2, comp.y + comp.h / 2];
  const preguntas = [...lineas].flatMap(([red, pads]) => (referencias.get(red) || [])
    .filter((r) => r.comp.id !== comp.id)
    .map((referencia) => {
      const [x, y] = centroPad(referencia.comp, referencia.pad);
      const comodo = referencia.comp.pads.length === 1 ? 0.6 : 1; // los puntos de prueba se pinchan mejor
      return { red, pads, pitan: pitan(red, pads), referencia, otraCara: cara(referencia.comp) !== cara(comp), distancia: Math.hypot(x - cx, y - cy) * comodo };
    })
    .sort((a, b) => a.otraCara - b.otraCara || a.distancia - b.distancia)
    .slice(0, 2)
    .map((p, intento) => ({ ...p, intento })));
  // GND no necesita un punto conocido: la punta va al blindaje. Es lo más cómodo cuando el plano no la marca.
  const tierra = opciones[0].map((_, i) => i).filter((i) => new Set(opciones.map((o) => o[i])).size > 1 && opciones.some((o) => o[i] === 'GND'));
  if (tierra.length > 0) preguntas.unshift({ red: 'GND', pads: tierra, pitan: pitan('GND', tierra), referencia: null, tierra: true, otraCara: false, intento: -1, distancia: 0 });
  if (preguntas.length > 0) {
    return preguntas
      .sort((a, b) => a.otraCara - b.otraCara || a.intento - b.intento || a.pads.length - b.pads.length || a.distancia - b.distancia)
      .slice(0, MAX_PREGUNTAS);
  }
  const [red, pads] = [...lineas].sort((a, b) => a[1].length - b[1].length)[0] || [];
  return red ? [{ red, pads, pitan: pitan(red, pads), referencia: null, otraCara: false }] : [];
}

/** El pad `indice` es de `red`: líneas nuevas que quedan decididas y si la pieza ya está completa. */
export function resolverPad({ comp, opciones }, indice, red) {
  const quedan = opciones.filter((o) => o[indice] === red);
  const asignaciones = [];
  let completa = true;
  comp.pads.forEach((pad, i) => {
    const posibles = new Set(quedan.map((o) => o[i]));
    if (posibles.size > 1) { completa = false; return; }
    const [unica] = posibles;
    if (unica && SIN_LINEA.includes(normalizarNetName(pad.netName))) asignaciones.push({ comp, pad, red: unica });
  });
  return { asignaciones, completa };
}

/** La pieza pendiente más cercana a `desde`: primero las que se pueden medir sin dar la vuelta a la placa. */
export function siguientePendiente(lista, desde) {
  let mejor = null;
  let costo = Infinity;
  lista.forEach((p) => {
    const lejos = desde ? Math.hypot(p.comp.x - desde.x, p.comp.y - desde.y) : 0;
    const [pregunta] = p.preguntas;
    const c = lejos
      + (pregunta?.pads.length || 0) * 100 // antes las sencillas
      + (desde && cara(desde) !== cara(p.comp) ? 1e5 : 0)
      + (pregunta?.otraCara ? 1e6 : 0)
      + (pregunta?.referencia || pregunta?.tierra ? 0 : 1e7)
      + (p.tapada ? 1e8 : 0);
    if (c < costo) { costo = c; mejor = p; }
  });
  return mejor;
}
