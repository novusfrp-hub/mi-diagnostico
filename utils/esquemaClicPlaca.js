// utils/esquemaClicPlaca.js
// Del esquema a la placa: qué pieza o qué línea de la placa nombra un texto del PDF.

import { esRedPropagable, normalizarNetName } from './boardviewNetUtils';
import { lineasPendientes } from './lineasPieza';

const DESIGNADOR = /^[A-Z]{1,4}\d{2,}$/;
// Los chips grandes van en partes: U901A, U901B... o U7000-1, U7000-2...
// "_NM" (sin montar) lo escriben unos archivos sí y otros no, para la misma pieza.
const sinMontar = (clave) => clave.replace(/_NM$/, '');
const sinParte = (clave) => sinMontar(clave).replace(/^([A-Z]+\d{2,})(?:[A-Z]|-\d{1,2})$/, '$1');

export const pareceDesignador = (texto) => DESIGNADOR.test(sinParte(normalizarNetName(texto)));

/** `destinoDe(texto)` devuelve { tipo: 'pieza', nombre, comp }, { tipo: 'linea', nombre, pads: [{ comp, pad }] } o null. `pad` es null si falta confirmarlo. */
export function crearDestinos(componentes) {
  const piezas = new Map();
  const sinMontarPiezas = new Map();
  const lineas = new Map();
  componentes.forEach((comp) => {
    const nombre = normalizarNetName(comp.nombre);
    if (nombre && !piezas.has(nombre)) piezas.set(nombre, comp);
    if (nombre !== sinMontar(nombre)) sinMontarPiezas.set(sinMontar(nombre), comp);
    const sumar = (nombreRed, pad) => {
      const red = normalizarNetName(nombreRed);
      if (!esRedPropagable(red)) return;
      if (!lineas.has(red)) lineas.set(red, []);
      lineas.get(red).push({ comp, pad });
    };
    (comp.pads || []).forEach((pad) => sumar(pad.netName, pad));
    new Set(lineasPendientes(comp).map((p) => p.red)).forEach((red) => sumar(red, null));
  });
  return function destinoDe(texto) {
    const clave = normalizarNetName(texto);
    const comp = piezas.get(clave) || piezas.get(sinParte(clave)) || sinMontarPiezas.get(sinParte(clave));
    if (comp) return { tipo: 'pieza', nombre: comp.nombre, comp };
    const pads = lineas.get(clave);
    return pads ? { tipo: 'linea', nombre: clave, pads } : null;
  };
}

/** El texto más cercano al punto, entre los que estén a `margen` o menos. */
export function textoEnPunto(textos, x, y, margen) {
  let mejor = null;
  let menor = margen;
  textos.forEach((t) => {
    const d = Math.hypot(Math.max(0, t.x - x, x - t.x - t.w), Math.max(0, t.y - y, y - t.y - t.h));
    if (d < menor || (d === menor && mejor && t.w * t.h < mejor.w * mejor.h)) { menor = d; mejor = t; }
  });
  return mejor;
}
