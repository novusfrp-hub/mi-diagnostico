// utils/nombresDeLinea.js
// Nombres técnicos de línea que existen de verdad en la placa o en su esquema, para no poner uno genérico o inventado.

import { esRedPropagable, normalizarNetName } from './boardviewNetUtils';
import { pareceDesignador } from './esquemaClicPlaca';

const FORMA = /^[A-Z0-9][A-Z0-9_+\-./#<>[\]]{2,39}$/;
const VALOR = /^[\d.]+(PF|UF|NF|UH|NH|K|M|V|MA|A|R|OHM)(_|$)/;
const ALIMENTACION = /^(V[A-Z]{2,}\d*|V[A-Z]+\d+[A-Z\d]*|PP\d\w*)$/;

/** ¿Este texto del esquema tiene forma de nombre de línea? Deja fuera piezas, valores y palabras sueltas. */
export function pareceLinea(texto) {
  if (/\s/.test(String(texto).trim())) return false; // las notas llevan espacios
  const t = normalizarNetName(texto);
  if (!FORMA.test(t) || VALOR.test(t) || !esRedPropagable(t) || pareceDesignador(t)) return false;
  return (t.includes('_') && /[A-Z]{2}/.test(t)) || ALIMENTACION.test(t);
}

const ordenar = (nombres) => [...nombres].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));

export function lineasDePlaca(componentes) {
  const nombres = new Set();
  componentes.forEach((c) => (c.pads || []).forEach((p) => { if (esRedPropagable(p.netName)) nombres.add(normalizarNetName(p.netName)); }));
  return ordenar(nombres);
}

export const lineasDeIndice = (indice) => ordenar(new Set(indice.textos().filter(pareceLinea).map(normalizarNetName)));

/** Líneas que el esquema da a una pieza y la del pin exacto, si se conoce. `pines`: lista del lector de pines. */
export function lineasDePines(pines, num) {
  const redes = ordenar(new Set(pines.map((p) => normalizarNetName(p.red)).filter(Boolean)));
  return { redes, red: num ? normalizarNetName(pines.find((p) => p.num === num)?.red) || null : null };
}
