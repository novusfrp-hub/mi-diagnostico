// utils/boardviewDesignadores.js
// Nombres de piezas y pines del Boardview.
// Una pieza sin nombre de esquema recibe uno provisional con "?" (C?1, R?2, J?1_P3),
// para no confundirlo con el designador real. Los nombres ya guardados no se modifican.

import { normalizarNetName } from './boardviewNetUtils';

const escaparRegex = (texto) => String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Reúne las piezas de todo el modelo: las del sector abierto (estado vivo) y las de los demás sectores. */
export function reunirComponentesModelo(componentes = [], sectores = {}, sectorActual = '') {
  const otros = Object.entries(sectores || {})
    .filter(([clave]) => clave !== sectorActual)
    .flatMap(([, sector]) => (Array.isArray(sector?.componentes) ? sector.componentes : []));
  return [...(componentes || []), ...otros].filter(Boolean);
}

/**
 * Siguiente nombre provisional libre para un prefijo (C, R, L, D, U, J, TP, Q).
 * También mira las redes: si una pieza borrada dejó su red (C?2_P1) en otro pad, no se reutiliza
 * su número, porque la pieza nueva quedaría conectada a esa red por accidente.
 */
export function siguienteDesignador(componentesModelo = [], prefijo = 'C') {
  const patron = new RegExp(`^${escaparRegex(prefijo)}\\?(\\d+)(?:_|$)`, 'i');
  let mayor = 0;
  const revisar = (texto) => {
    const m = String(texto || '').trim().match(patron);
    if (m) mayor = Math.max(mayor, Number(m[1]));
  };
  componentesModelo.forEach((comp) => {
    revisar(comp?.nombre);
    (comp?.pads || []).forEach((pad) => revisar(pad?.netName));
  });
  return `${prefijo}?${mayor + 1}`;
}

export function esDesignadorProvisional(nombre) {
  return /^[A-Z]+\?\d+(?:_P\d+)?$/i.test(String(nombre || '').trim());
}

/** Número de pin dentro del nombre de un pin FPC suelto (J?1_P3 -> { conector: 'J?1', pin: 3 }). */
export function leerPinFpcSuelto(comp) {
  if (!comp || comp.tipo !== 'Pin_FPC' || (comp.pads || []).length !== 1) return null;
  const m = String(comp.nombre || '').trim().match(/^(.+)_P(\d+)$/i);
  return m ? { conector: m[1], pin: Number(m[2]) } : null;
}

/** Continúa el conector del pin seleccionado (J?1_P1, J?1_P2...) o empieza uno nuevo. */
export function siguientePinFpcSuelto(componentesModelo = [], compSeleccionado = null) {
  const actual = leerPinFpcSuelto(compSeleccionado);
  if (!actual) return `${siguienteDesignador(componentesModelo, 'J')}_P1`;
  const mayor = componentesModelo.reduce((max, comp) => {
    const info = leerPinFpcSuelto(comp);
    return info && info.conector.toUpperCase() === actual.conector.toUpperCase() ? Math.max(max, info.pin) : max;
  }, actual.pin);
  return `${actual.conector}_P${mayor + 1}`;
}

/** Id de pin nuevo que no repite uno existente, aunque se hayan borrado pines intermedios. */
export function siguienteIdPad(pads = []) {
  const mayor = pads.reduce((max, pad) => {
    const n = Number(pad?.id);
    return Number.isInteger(n) ? Math.max(max, n) : max;
  }, 0);
  // Las patas de un conector no cuentan: tras el pin 40 sigue el 41
  return String(Math.max(mayor, pads.filter((p) => p?.rol !== 'pata').length) + 1);
}

/** Cambia las redes propias de una pieza (C?1_P1) cuando cambia su nombre; las demás redes no se tocan. */
export function renombrarRedesPropias(pads = [], nombreAnterior, nombreNuevo) {
  return pads.map((pad) => {
    const red = String(pad?.netName || '');
    if (red === nombreAnterior) return { ...pad, netName: nombreNuevo };
    if (red.startsWith(`${nombreAnterior}_`)) return { ...pad, netName: nombreNuevo + red.slice(nombreAnterior.length) };
    return { ...pad };
  });
}

/** Avisa si otra pieza del mismo sector ya usa ese nombre. */
export function esNombreRepetido(componentes = [], compId, nombre) {
  const buscado = String(nombre || '').trim().toUpperCase();
  if (!buscado) return false;
  return componentes.some((c) => c && c.id !== compId && String(c.nombre || '').trim().toUpperCase() === buscado);
}

/**
 * Aplica una pieza renombrada sin cortar sus conexiones: si otro pad del sector estaba unido a una
 * red propia de la pieza (C?1_P1), pasa también a la red nueva.
 * `redes` lleva { RED_ANTERIOR: redNueva } para actualizar pistas y secuencias.
 */
export function propagarRenombre(componentes = [], antes, despues) {
  const redes = {};
  const propia = (pieza, red) => red === pieza.nombre || red.startsWith(`${pieza.nombre}_`);
  (antes.pads || []).forEach((pad) => {
    const anterior = String(pad?.netName || '');
    const nueva = despues.pads.find((p) => p.id === pad.id)?.netName;
    if (nueva && anterior !== nueva && propia(antes, anterior) && propia(despues, nueva)) redes[normalizarNetName(anterior)] = nueva;
  });
  return {
    redes,
    componentes: componentes.map((comp) => {
      if (comp?.id === despues.id) return despues;
      if (!comp?.pads?.some((p) => redes[normalizarNetName(p?.netName)])) return comp;
      return {
        ...comp,
        pads: comp.pads.map((p) => {
          const nueva = redes[normalizarNetName(p?.netName)];
          return nueva ? { ...p, netName: nueva } : p;
        })
      };
    })
  };
}

/** Pasa las pistas guardadas (clave "A__RED") a la red renombrada, sin pisar una que ya exista. */
export function renombrarRedesEnRutas(rutas = {}, redes = {}) {
  if (Object.keys(redes).length === 0) return rutas;
  const salida = {};
  Object.entries(rutas || {}).forEach(([clave, valor]) => {
    const corte = clave.indexOf('__');
    const nueva = corte >= 0 ? redes[clave.slice(corte + 2)] : null;
    const claveNueva = nueva ? `${clave.slice(0, corte)}__${normalizarNetName(nueva)}` : clave;
    salida[claveNueva !== clave && rutas[claveNueva] ? clave : claveNueva] = valor;
  });
  return salida;
}

export function renombrarRedesEnSecuencias(secuencias = [], redes = {}) {
  if (Object.keys(redes).length === 0) return secuencias;
  return secuencias.map((sec) => ({
    ...sec,
    pasos: (sec.pasos || []).map((paso) => {
      const nueva = redes[normalizarNetName(paso?.netName)];
      return nueva ? { ...paso, netName: nueva } : paso;
    })
  }));
}

/** Mapa contrario al de propagarRenombre, para deshacer. */
export function invertirRedes(redes = {}) {
  return Object.fromEntries(Object.entries(redes).map(([anterior, nueva]) => [normalizarNetName(nueva), anterior]));
}
