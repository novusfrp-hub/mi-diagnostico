// utils/girarPieza.js
// Operaciones sobre una pieza completa: girar 90° e intercambiar los dos pads de una pieza de dos patas.

import { redondear2 } from './medidasDibujo';

const ESQUINA_AL_GIRAR = { TL: 'TR', TR: 'BR', BR: 'BL', BL: 'TL' };

/** Gira 90° en el sentido del reloj sobre su centro. Cuatro giros la dejan como estaba. */
export function girarPieza(comp) {
  const g = {
    ...comp,
    x: redondear2(comp.x + (comp.w - comp.h) / 2),
    y: redondear2(comp.y + (comp.h - comp.w) / 2),
    w: comp.h,
    h: comp.w,
    pads: comp.pads.map((p) => ({ ...p, x_rel: redondear2(comp.h - (p.y_rel + p.h)), y_rel: p.x_rel, w: p.h, h: p.w }))
  };
  if (comp.esquinaGuia) g.esquinaGuia = ESQUINA_AL_GIRAR[comp.esquinaGuia] || 'TL';
  if (comp.bgaConfig) {
    const c = comp.bgaConfig;
    g.bgaConfig = { ...c, filas: c.cols, cols: c.filas, margenX: c.margenY, margenY: c.margenX };
  }
  if (comp.fpcConfig) {
    const c = comp.fpcConfig;
    g.fpcConfig = { ...c, eje: c.eje === 'x' ? 'y' : 'x', inicio: ESQUINA_AL_GIRAR[c.inicio] || 'TL' };
  }
  return g;
}

const DE_LUGAR = ['id', 'pin', 'forma', 'x_rel', 'y_rel', 'w', 'h'];

/** En una pieza de dos pads, la línea y las mediciones de uno pasan al otro. Con otra cantidad no cambia nada. */
export function invertirDosPads(comp) {
  if (comp.pads.length !== 2) return comp;
  const conDatosDe = (lugar, datos) => ({
    ...datos,
    ...Object.fromEntries(DE_LUGAR.map((k) => [k, lugar[k]]).filter(([, v]) => v !== undefined))
  });
  const [a, b] = comp.pads;
  return { ...comp, pads: [conDatosDe(a, b), conDatosDe(b, a)] };
}
