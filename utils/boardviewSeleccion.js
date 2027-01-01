// utils/boardviewSeleccion.js
// Selección de varias piezas o pads en Modo Estudio, y su clonado en grupo.
// Un elemento es { compId, padId }. Con padId null vale por la pieza completa.

import { normalizarNetName } from './boardviewNetUtils';
import { encajarPads, moverComponente, moverPad } from './boardviewMoverPads';
import { leerPinFpcSuelto, siguienteDesignador, siguienteIdPad, siguientePinFpcSuelto } from './boardviewDesignadores';

const MEDICION_VACIA = {
  valorActualDiodo: '---',
  valorActualVoltio: '---',
  valorActualUa: '---',
  valorActualOhmio: '---',
  valorActual: '---'
};

/** Solo los pines de un conector se seleccionan sueltos; en las demás piezas el clic toma la pieza entera. */
export function elementoDeClic(comp, padId) {
  const suelto = comp.tipo === 'Conector' && comp.pads.length > 1 && comp.pads.some((p) => p.id === padId);
  return { compId: comp.id, padId: suelto ? padId : null };
}

/** Ctrl + Shift: toma el pad exacto, sea cual sea la pieza. */
export function elementoDePad(comp, padId) {
  return { compId: comp.id, padId: comp.pads.length > 1 ? padId : null };
}

/** Pads sueltos de piezas que no son conectores: sirven para asignar una línea, no para clonar, mover ni eliminar. */
export function tienePadsSueltos(componentes, seleccion) {
  return seleccion.some((s) => s.padId !== null && componentes.find((c) => c.id === s.compId)?.tipo !== 'Conector');
}

/** Alterna un pad exacto. Si su pieza estaba elegida entera, queda solo ese pad. */
export function alternarPad(seleccion, elemento) {
  const entera = elemento.padId !== null && seleccion.some((s) => s.compId === elemento.compId && s.padId === null);
  return alternarElemento(entera ? seleccion.filter((s) => s.compId !== elemento.compId) : seleccion, elemento);
}

export function estaSeleccionado(seleccion, compId, padId = null) {
  return seleccion.some((s) => s.compId === compId && (s.padId === null || s.padId === padId));
}

export function alternarElemento(seleccion, elemento) {
  if (estaSeleccionado(seleccion, elemento.compId, elemento.padId)) {
    return seleccion.filter((s) => s.compId !== elemento.compId || (s.padId !== null && s.padId !== elemento.padId));
  }
  // Una pieza completa sustituye a sus pines sueltos
  const resto = elemento.padId === null ? seleccion.filter((s) => s.compId !== elemento.compId) : seleccion;
  return [...resto, elemento];
}

export function sumarElementos(seleccion, nuevos) {
  return nuevos.reduce((acc, el) => (estaSeleccionado(acc, el.compId, el.padId) ? acc : alternarElemento(acc, el)), seleccion);
}

/** Descarta lo que ya no existe (deshacer, cambio de cara o de sector). */
export function depurarSeleccion(seleccion, componentes) {
  return seleccion.filter((s) => {
    const comp = componentes.find((c) => c.id === s.compId);
    return Boolean(comp) && (s.padId === null || comp.pads.some((p) => p.id === s.padId));
  });
}

/** Elementos cuyo centro queda dentro del recuadro. De un conector cubierto solo en parte se toman sus pines. */
export function elementosEnRecuadro(componentes, { x, y, w, h }) {
  const dentro = (px, py) => px >= x && px <= x + w && py >= y && py <= y + h;
  return componentes.flatMap((comp) => {
    if (comp.tipo === 'Conector' && comp.pads.length > 1) {
      if (dentro(comp.x, comp.y) && dentro(comp.x + comp.w, comp.y + comp.h)) return [{ compId: comp.id, padId: null }];
      return comp.pads
        .filter((p) => dentro(comp.x + p.x_rel + p.w / 2, comp.y + p.y_rel + p.h / 2))
        .map((p) => ({ compId: comp.id, padId: p.id }));
    }
    return dentro(comp.x + comp.w / 2, comp.y + comp.h / 2) ? [{ compId: comp.id, padId: null }] : [];
  });
}

/** Pads cuyo centro queda dentro del recuadro, sin GND ni NC. */
export function padsEnRecuadro(componentes, { x, y, w, h }) {
  return componentes.flatMap((comp) => comp.pads
    .filter((p) => {
      const px = comp.x + p.x_rel + p.w / 2;
      const py = comp.y + p.y_rel + p.h / 2;
      const reservado = ['GND', 'NC'].includes(p.tipo) || ['GND', 'NC'].includes(normalizarNetName(p.netName));
      return !reservado && px >= x && px <= x + w && py >= y && py <= y + h;
    })
    .map((p) => elementoDePad(comp, p.id)));
}

/** Rectángulos que ocupa la selección, para dibujar el marco y el fantasma. */
export function rectangulosSeleccion(componentes, seleccion) {
  return seleccion.flatMap((s) => {
    const comp = componentes.find((c) => c.id === s.compId);
    if (!comp) return [];
    const pads = s.padId === null ? comp.pads : comp.pads.filter((p) => p.id === s.padId);
    const rects = pads.map((p) => ({
      clave: `${comp.id}|${p.id}`,
      x: comp.x + p.x_rel,
      y: comp.y + p.y_rel,
      w: p.w,
      h: p.h,
      redondo: p.forma === 'circle' || comp.tipo === 'TestPoint'
    }));
    return s.padId === null && comp.pads.length > 1
      ? [{ clave: comp.id, x: comp.x, y: comp.y, w: comp.w, h: comp.h, caja: true }, ...rects]
      : rects;
  });
}

export function limitesRectangulos(rects) {
  const x1 = Math.min(...rects.map((r) => r.x));
  const y1 = Math.min(...rects.map((r) => r.y));
  return {
    x: x1,
    y: y1,
    w: Math.max(...rects.map((r) => r.x + r.w)) - x1,
    h: Math.max(...rects.map((r) => r.y + r.h)) - y1
  };
}

export function moverSeleccion(componentes, seleccion, dx, dy) {
  return componentes.map((comp) => seleccion
    .filter((s) => s.compId === comp.id)
    .reduce((acc, s) => (s.padId === null ? moverComponente(acc, dx, dy) : moverPad(acc, s.padId, dx, dy)), comp));
}

export function eliminarSeleccion(componentes, seleccion) {
  const completas = new Set(seleccion.filter((s) => s.padId === null).map((s) => s.compId));
  return componentes.flatMap((comp) => {
    if (completas.has(comp.id)) return [];
    const quitar = new Set(seleccion.filter((s) => s.compId === comp.id).map((s) => s.padId));
    if (quitar.size === 0) return [comp];
    const pads = comp.pads.filter((p) => !quitar.has(p.id));
    return pads.length > 0 ? [{ ...comp, pads }] : [];
  });
}

/** Copia de un pad sin mediciones ni vínculo FPC. Con conMismaRed conserva red y valores sanos; GND y NC se conservan siempre. */
function clonarPad(pad, redNueva, conMismaRed) {
  const copia = { ...pad };
  delete copia.fpcRef;
  delete copia.valorActualDiodoInv;
  if (conMismaRed) return { ...copia, ...MEDICION_VACIA };
  delete copia.categoria;
  delete copia.colorCustom;
  delete copia.valorSanoDiodoInv;
  const norm = normalizarNetName(pad.netName);
  const esNc = pad.tipo === 'NC' || norm === 'NC';
  const esGnd = !esNc && (pad.tipo === 'GND' || norm === 'GND');
  return {
    ...copia,
    netName: esNc ? 'NC' : (esGnd ? 'GND' : redNueva),
    tipo: esNc ? 'NC' : (esGnd ? 'GND' : 'DATA'),
    valorSanoDiodo: esGnd ? '0.000' : '---',
    valorSanoVoltio: '---',
    valorSanoUa: '---',
    valorSanoOhmio: '---',
    valorSano: esGnd ? '0.000' : '---',
    ...MEDICION_VACIA
  };
}

/** Clon de una pieza en la posición dada, con el siguiente nombre provisional libre. */
export function clonarPieza(orig, { modelo, prefijo, x, y, conMismaRed = false }) {
  const unSoloPad = orig.pads.length === 1;
  const nombre = orig.tipo === 'Pin_FPC' && unSoloPad
    ? siguientePinFpcSuelto(modelo, orig)
    : siguienteDesignador(modelo, prefijo);
  const prefId = orig.tipo === 'TestPoint' || orig.tipo === 'Pin_FPC' ? 'pin' : 'smd';
  return {
    ...orig,
    id: `${prefId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    nombre,
    x,
    y,
    pads: orig.pads.map((p, idx) => clonarPad(p, unSoloPad ? nombre : `${nombre}_P${p.id || idx + 1}`, conMismaRed))
  };
}

/**
 * Clona la selección desplazada (dx, dy). Las piezas crean piezas nuevas; los pines sueltos de un
 * conector se añaden a ese mismo conector. Los pines FPC siguen la numeración en su orden.
 */
export function clonarSeleccion({ componentes, seleccion, modelo, abreviaturas, dx, dy, conMismaRed = false }) {
  const elegidas = seleccion
    .filter((s) => s.padId === null)
    .map((s) => componentes.find((c) => c.id === s.compId))
    .filter(Boolean)
    .sort((a, b) => (leerPinFpcSuelto(a)?.pin ?? 0) - (leerPinFpcSuelto(b)?.pin ?? 0));

  const nuevas = [];
  elegidas.forEach((orig) => {
    nuevas.push(clonarPieza(orig, {
      modelo: [...modelo, ...nuevas],
      prefijo: abreviaturas[orig.tipo] || 'C',
      x: Math.round(orig.x + dx),
      y: Math.round(orig.y + dy),
      conMismaRed
    }));
  });
  const nuevaSeleccion = nuevas.map((c) => ({ compId: c.id, padId: null }));

  const conPines = componentes.map((comp) => {
    const ids = new Set(seleccion.filter((s) => s.compId === comp.id && s.padId !== null).map((s) => s.padId));
    if (ids.size === 0) return comp;
    const pads = [...comp.pads];
    comp.pads.filter((p) => ids.has(p.id)).forEach((p) => {
      const id = siguienteIdPad(pads);
      pads.push({
        ...clonarPad(p, `${comp.nombre}_P${id}`, conMismaRed),
        id,
        x_rel: Math.round(p.x_rel + dx),
        y_rel: Math.round(p.y_rel + dy)
      });
      nuevaSeleccion.push({ compId: comp.id, padId: id });
    });
    return encajarPads(comp, pads);
  });

  return { componentes: [...conPines, ...nuevas], seleccion: nuevaSeleccion };
}
