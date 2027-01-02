// utils/planoPdfContactos.js
// Contactos de un conector tal como los dibuja el plano: pequeños rectángulos en fila, pegados a los dos lados
// largos. Solo se aceptan si hay los mismos en cada lado; si no, es que se confundieron con otro dibujo.

const TOL = 0.06;
const igual = (a, b) => Math.abs(a - b) <= TOL;
const mediana = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];

/** Lados rectos que caen dentro de la caja, con el lado largo del conector en horizontal. */
function ladosDe(b, trazos, girar) {
  const acostados = [];
  const parados = [];
  trazos.forEach(({ pts }) => {
    for (let i = 1; i < pts.length; i++) {
      const [[ax, ay], [bx, by]] = [pts[i - 1], pts[i]];
      if (Math.min(ax, bx) < b.x1 - TOL || Math.max(ax, bx) > b.x2 + TOL || Math.min(ay, by) < b.y1 - TOL || Math.max(ay, by) > b.y2 + TOL) continue;
      const [x, y, u, v] = girar ? [ay, ax, by, bx] : [ax, ay, bx, by];
      if (igual(y, v) && !igual(x, u)) acostados.push({ y: (y + v) / 2, x1: Math.min(x, u), x2: Math.max(x, u) });
      else if (igual(x, u) && !igual(y, v)) parados.push({ x: (x + u) / 2, y1: Math.min(y, v), y2: Math.max(y, v) });
    }
  });
  return { acostados, parados };
}

/** Fila de contactos del lado de arriba (signo 1) o de abajo (-1): los rectángulos cuyo borde queda más afuera. */
function filaDe({ acostados, parados }, largo, alto, medio, signo) {
  const borde = (p) => (signo > 0 ? p.y1 : p.y2);
  const porX = new Map(); // las líneas paradas, por su posición, para no compararlas todas con todas
  parados.forEach((p) => {
    const k = Math.round(p.x / TOL);
    porX.set(k, [...(porX.get(k) || []), p]);
  });
  const desde = (x, y) => {
    const k = Math.round(x / TOL);
    return Math.max(0, ...[k - 1, k, k + 1].flatMap((i) => porX.get(i) || [])
      .filter((p) => igual(p.x, x) && igual(borde(p), y)).map((p) => p.y2 - p.y1));
  };
  const hallados = [];
  acostados.forEach(({ y, x1, x2 }) => {
    if (x2 - x1 > largo * 0.3 || (medio - y) * signo < alto * 0.15) return;
    const fondo = Math.min(desde(x1, y), desde(x2, y));
    if (fondo > alto * 0.03 && fondo < alto * 0.45) hallados.push({ x1, x2, y, fondo });
  });
  const niveles = [...new Set(hallados.map((c) => Math.round(c.y / (TOL * 2))))].sort((a, b) => (a - b) * signo);
  for (const n of niveles) {
    const fila = [];
    hallados.filter((c) => Math.abs(Math.round(c.y / (TOL * 2)) - n) <= 1).sort((a, b) => a.x1 - b.x1 || b.fondo - a.fondo)
      .forEach((c) => { if (fila.length === 0 || c.x1 > fila[fila.length - 1].x2 - TOL) fila.push(c); });
    if (fila.length >= 3) {
      return fila.map((c) => ({ x1: c.x1, x2: c.x2, y1: signo > 0 ? c.y : c.y - c.fondo, y2: signo > 0 ? c.y + c.fondo : c.y }));
    }
  }
  return [];
}

/** Contactos en el orden en que se numeran (un lado de ida, el otro de vuelta y la sujeción al final), o null. `sujecion`: cuántos sujetan. */
export function contactosDe(b, trazos) {
  const girar = b.y2 - b.y1 > b.x2 - b.x1;
  const [largo, alto, medio] = girar
    ? [b.y2 - b.y1, b.x2 - b.x1, (b.x1 + b.x2) / 2]
    : [b.x2 - b.x1, b.y2 - b.y1, (b.y1 + b.y2) / 2];
  const lados = ladosDe(b, trazos, girar);
  const arriba = filaDe(lados, largo, alto, medio, 1);
  const abajo = filaDe(lados, largo, alto, medio, -1);
  if (arriba.length < 5 || arriba.length !== abajo.length) return null; // con menos puede ser una antena o un resorte
  const ancho = mediana([...arriba, ...abajo].map((c) => c.x2 - c.x1));
  const sujeta = (c) => c.x2 - c.x1 > ancho * 1.6;
  // Acostado: abajo de izquierda a derecha y arriba de vuelta. Parado: la izquierda bajando y la derecha subiendo
  const orden = girar ? [...arriba, ...[...abajo].reverse()] : [...abajo, ...[...arriba].reverse()];
  const sitios = [...orden.filter((c) => !sujeta(c)), ...orden.filter(sujeta)]
    .map((c) => (girar ? { x1: c.y1, y1: c.x1, x2: c.y2, y2: c.x2 } : c));
  return Object.assign(sitios, { sujecion: orden.filter(sujeta).length });
}

const corto = (v) => Math.round(v * 10) / 10;

/**
 * Pads de un conector para los `total` pines del esquema: los contactos dibujados y después los de sujeción, que van
 * de dos en dos en los extremos (dos en el centro, cuatro en las esquinas o los seis). null si no cuadra.
 */
export function padsParaPines(comp, total) {
  const normales = comp.pads.slice(0, comp.pads.length - comp.contactos);
  const faltan = total - normales.length;
  if (faltan < 0 || faltan > 6 || faltan % 2) return null;
  let sujecion = comp.pads.slice(normales.length);
  if (sujecion.length !== faltan) {
    const parado = comp.h > comp.w;
    const [largo, alto] = parado ? [comp.h, comp.w] : [comp.w, comp.h];
    const [inicio, fin] = parado ? ['y_rel', 'h'] : ['x_rel', 'w'];
    const libre = Math.min(...normales.map((p) => p[inicio]), ...normales.map((p) => largo - p[inicio] - p[fin]));
    const a = Math.max(2, Math.min(libre * 0.7, alto * 0.4));
    const b = Math.max(2, alto * 0.2);
    const enPunta = (v) => [0, largo - a].map((u) => [u, v]);
    const [arriba, centro, abajo] = [0, (alto - b) / 2, alto - b].map(enPunta);
    const sitios = { 0: [], 2: centro, 4: [...arriba, ...abajo], 6: [...arriba, ...abajo, ...centro] }[faltan];
    sujecion = sitios.map(([u, v]) => ({
      netName: 'SIN_NET', tipo: 'DATA', forma: 'rect',
      ...(parado ? { x_rel: corto(v), y_rel: corto(u), w: corto(b), h: corto(a) } : { x_rel: corto(u), y_rel: corto(v), w: corto(a), h: corto(b) })
    }));
  }
  return [...normales, ...sujecion].map((p, i) => ({ ...p, id: String(i + 1) }));
}
