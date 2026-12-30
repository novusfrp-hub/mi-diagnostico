// utils/asignarLinea.js
// Asignación de una línea a uno o a varios pads (Modo Estudio).

import { esRedPropagable, normalizarNetName } from './boardviewNetUtils';

const esGnd = (p) => p.tipo === 'GND' || normalizarNetName(p.netName) === 'GND';
const esNc = (p) => p.tipo === 'NC' || normalizarNetName(p.netName) === 'NC';

/** El pad con la línea puesta. GND y NC llevan además su tipo reservado. */
export function padConLinea(pad, red, categoria) {
  const norm = normalizarNetName(red);
  if (norm === 'GND') {
    return { ...pad, netName: red, tipo: 'GND', categoria: 'tierra', valorSanoDiodo: '0.000', valorActualDiodo: '0.000' };
  }
  if (norm === 'NC') return { ...pad, netName: red, tipo: 'NC', categoria: 'tierra' };
  if (!norm) return { ...pad, netName: red };
  const dejaDeSerGnd = esGnd(pad) && pad.valorSanoDiodo === '0.000';
  return {
    ...pad,
    netName: red,
    tipo: categoria,
    categoria,
    ...(dejaDeSerGnd ? { valorSanoDiodo: '---', valorActualDiodo: '---' } : {})
  };
}

/** Iguala la categoría de los pads que ya están en esa línea. No toca los demás, ni GND, NC o pads sin nombre. */
export function igualarCategoria(pads, red, categoria) {
  const norm = normalizarNetName(red);
  if (!esRedPropagable(norm) || !pads.some((p) => normalizarNetName(p.netName) === norm)) return pads;
  return pads.map((p) => (normalizarNetName(p.netName) === norm ? { ...p, tipo: categoria, categoria } : p));
}

/**
 * Pads de la selección que recibirían la línea. Un pad elegido suelto entra siempre. De una pieza completa
 * entra el único pad que no sea GND ni NC; si hay varios no se adivina y la pieza va a `dudosas`.
 */
export function padsParaLinea(componentes, seleccion) {
  const pads = [];
  const dudosas = [];
  seleccion.forEach((s) => {
    const comp = componentes.find((c) => c.id === s.compId);
    if (!comp) return;
    if (s.padId !== null || comp.pads.length === 1) {
      const pad = s.padId === null ? comp.pads[0] : comp.pads.find((p) => p.id === s.padId);
      if (pad) pads.push({ comp, pad });
      return;
    }
    const libres = comp.pads.filter((p) => !esGnd(p) && !esNc(p));
    if (libres.length === 1) pads.push({ comp, pad: libres[0] });
    else dudosas.push(comp.nombre);
  });
  return { pads, dudosas };
}

/** Línea real del pad, o '' si es GND, NC, no tiene nombre o es el provisional de su pieza (C?1_P2). */
function lineaReal({ comp, pad }) {
  const norm = normalizarNetName(pad.netName);
  const pieza = normalizarNetName(comp.nombre);
  return esRedPropagable(norm) && norm !== pieza && !norm.startsWith(`${pieza}_`) ? norm : '';
}

/** La única línea que ya tienen los pads elegidos, para ofrecer unir el resto a ella. */
export function lineaComun(pads) {
  const lineas = new Set(pads.map(lineaReal).filter(Boolean));
  return lineas.size === 1 ? [...lineas][0] : '';
}

export function asignarLinea(componentes, pads, red, categoria) {
  const norm = normalizarNetName(red);
  const elegidos = new Map();
  pads.forEach(({ comp, pad }) => elegidos.set(comp.id, (elegidos.get(comp.id) || new Set()).add(pad.id)));
  return {
    componentes: componentes.map((comp) => {
      const ids = elegidos.get(comp.id);
      const nuevos = ids ? comp.pads.map((p) => (ids.has(p.id) ? padConLinea(p, norm, categoria) : p)) : comp.pads;
      const igualados = igualarCategoria(nuevos, norm, categoria);
      return igualados === comp.pads ? comp : { ...comp, pads: igualados };
    }),
    cambiados: pads.filter((x) => lineaReal(x) && lineaReal(x) !== norm).length
  };
}
