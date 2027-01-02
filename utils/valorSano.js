// utils/valorSano.js
// Un valor sano ya guardado no se reemplaza sin que el técnico lo confirme: ni en el pad ni al copiarlo a los demás de su línea.

import { actualizarPadConPropagacion, esRedPropagable, normalizarNetName } from './boardviewNetUtils';
import { hayMedicion } from './estadoMedicion';

/** Lo escrito a mano: un número, OL o vacío. Devuelve el valor a guardar, o null si no se entiende. */
export function leerValorEscrito(texto) {
  const t = String(texto ?? '').trim().replace(',', '.');
  if (t === '' || t === '---') return '---';
  if (t.toUpperCase() === 'OL') return 'OL';
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return t.replace(/^\+/, '').replace(/^(-?)\./, '$10.').replace(/\.$/, '');
}

const esOl = (v) => String(v).trim().toUpperCase() === 'OL';
const igual = (a, b) => (esOl(a) || esOl(b) ? esOl(a) && esOl(b) : Number(a) === Number(b) || String(a).trim() === String(b).trim());

/** ¿Guardar `nuevo` borraría un valor sano distinto? */
export const reemplazaSano = (guardado, nuevo) => hayMedicion(guardado) && hayMedicion(nuevo) && !igual(guardado, nuevo);

// En la línea, un pad que tenía lo mismo que este se actualiza con él; uno con otro valor se respeta
const conservarEn = (pad, prop, valor) => (otro) =>
  reemplazaSano(otro[prop], valor) && !(hayMedicion(pad?.[prop]) && igual(otro[prop], pad[prop]));

const buscarPad = (componentes, compId, padId) => componentes.find((c) => c.id === compId)?.pads?.find((p) => p.id === padId);

/** Cuántos pads de la misma línea tienen otro valor sano y se van a respetar. */
export function contarRespetados({ componentes, compId, padId, prop, valor, enLinea }) {
  const pad = buscarPad(componentes, compId, padId);
  if (!pad || !enLinea || !hayMedicion(valor) || !esRedPropagable(pad.netName)) return 0;
  const linea = normalizarNetName(pad.netName);
  const conserva = conservarEn(pad, prop, valor);
  return componentes.reduce((n, c) => n + (c.pads || []).filter((p) => p !== pad && normalizarNetName(p.netName) === linea && conserva(p)).length, 0);
}

/** Guarda el valor sano en el pad y, si se copia a la línea, en los pads que no tengan otro distinto. */
export function ponerValorSano({ componentes, compId, padId, prop, valor, enLinea, forzarLinea = false, extraProps = {} }) {
  const pad = buscarPad(componentes, compId, padId);
  return actualizarPadConPropagacion({
    componentes, compId, padId, propiedad: prop, valor, extraProps,
    propagarRedSano: enLinea || forzarLinea,
    conservar: forzarLinea ? null : conservarEn(pad, prop, valor)
  });
}
