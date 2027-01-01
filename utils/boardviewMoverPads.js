// utils/boardviewMoverPads.js
// Mover piezas y pads del Boardview. Durante el arrastre solo cambia el atributo transform del
// grupo SVG; el estado de React se actualiza una vez, al soltar.

import { redondear2 } from './medidasDibujo';

export const UMBRAL_ARRASTRE_PX = 4;

export function moverComponente(comp, dx, dy) {
  return { ...comp, x: redondear2(comp.x + dx), y: redondear2(comp.y + dy) };
}

function limitesPads(pads) {
  return {
    x1: Math.min(...pads.map((p) => p.x_rel)),
    y1: Math.min(...pads.map((p) => p.y_rel)),
    x2: Math.max(...pads.map((p) => p.x_rel + p.w)),
    y2: Math.max(...pads.map((p) => p.y_rel + p.h))
  };
}

/**
 * Cambia los pads de una pieza y ajusta su caja sin desplazarlos en la placa.
 * Si la caja iba justa a los pads (SMD dibujado en 2 pasos) sigue justa; si era mayor
 * (carcasa de un conector o IC) solo crece cuando un pad se sale.
 */
export function encajarPads(comp, pads) {
  const antes = limitesPads(comp.pads);
  const ajustada = Math.abs(antes.x1) < 1 && Math.abs(antes.y1) < 1
    && Math.abs(antes.x2 - comp.w) < 1 && Math.abs(antes.y2 - comp.h) < 1;
  const lim = limitesPads(pads);
  const x1 = ajustada ? lim.x1 : Math.min(0, lim.x1);
  const y1 = ajustada ? lim.y1 : Math.min(0, lim.y1);
  const x2 = ajustada ? lim.x2 : Math.max(comp.w, lim.x2);
  const y2 = ajustada ? lim.y2 : Math.max(comp.h, lim.y2);
  return {
    ...comp,
    x: comp.x + x1,
    y: comp.y + y1,
    w: x2 - x1,
    h: y2 - y1,
    pads: x1 || y1 ? pads.map((p) => ({ ...p, x_rel: p.x_rel - x1, y_rel: p.y_rel - y1 })) : pads
  };
}

/** Mueve un solo pad; los demás se quedan en su sitio. */
export function moverPad(comp, padId, dx, dy) {
  if (!comp?.pads?.some((p) => p.id === padId)) return comp;
  return encajarPads(comp, comp.pads.map((p) => (p.id === padId
    ? { ...p, x_rel: redondear2(p.x_rel + dx), y_rel: redondear2(p.y_rel + dy) }
    : p)));
}
