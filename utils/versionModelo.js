// utils/versionModelo.js
// Cada guardado deja en el modelo una marca: versionGuardada = { id, fecha }. Si la marca en línea no es la que esta página
// conocía, otra computadora guardó después y escribir encima borraría su trabajo. Un modelo sin marca se guarda como siempre.

import { hayMedicion } from './estadoMedicion';
import { esPadSinMedida } from './recorridos';

export const versionDe = (crudo) => crudo?.versionGuardada?.id ?? null;
export const nuevaVersion = () => ({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, fecha: Date.now() });

// Solo se cambian con el lápiz de la librería, que los sube aparte: manda lo que haya en línea
const DATOS_EQUIPO = ['categoria', 'marca', 'nombre'];

/**
 * Para usar dentro de una transacción: lee y escribe sin que otra computadora pueda meterse en medio.
 * Devuelve { datos } si guardó, o { conflicto: lo que hay en línea } si no tocó nada.
 */
export async function escribirSiEsLaUltima(tx, ref, datos, conocida, marca) {
  const snap = await tx.get(ref);
  const enLinea = snap.exists() ? snap.data() : null;
  const actual = versionDe(enLinea);
  if (enLinea && actual !== conocida && actual !== marca.id) return { conflicto: enLinea };
  const equipo = Object.fromEntries(DATOS_EQUIPO.filter((c) => enLinea?.[c] !== undefined).map((c) => [c, enLinea[c]]));
  const finales = { ...datos, ...equipo, versionGuardada: marca };
  tx.set(ref, finales);
  return { datos: finales };
}

const SANOS = ['valorSanoDiodo', 'valorSanoDiodoInv', 'valorSanoVoltio', 'valorSanoUa', 'valorSanoOhmio', 'valorSanoAmperio'];

/** Cuánto trae un modelo: piezas y los valores sanos de cada pad medido. */
export function resumenModelo(modelo) {
  const conSectores = Object.entries(modelo?.boardviewSectores || {}).filter(([, s]) => s && typeof s === 'object');
  const sectores = conSectores.length > 0 ? conSectores.map(([k, s]) => [k, s.componentes || []]) : [['', Array.isArray(modelo?.boardviewComponentes) ? modelo.boardviewComponentes : []]];
  const sanos = new Map();
  let piezas = 0;
  sectores.forEach(([sector, comps]) => comps.forEach((c) => {
    piezas++;
    (c?.pads || []).forEach((p) => {
      if (esPadSinMedida(p) || !SANOS.some((k) => hayMedicion(p[k]))) return;
      sanos.set(`${sector}|${c.id}|${p.id}`, SANOS.map((k) => (hayMedicion(p[k]) ? p[k] : '')).join('|'));
    });
  }));
  return { piezas, sanos };
}

/** En cuántos pads el valor sano no es el mismo, o solo lo tiene una de las dos versiones. */
export const padsDistintos = (a, b) => [...new Set([...a.sanos.keys(), ...b.sanos.keys()])].filter((k) => a.sanos.get(k) !== b.sanos.get(k)).length;

const ACTUALES = ['valorActual', 'valorActualDiodo', 'valorActualVoltio', 'valorActualUa', 'valorActualOhmio', 'valorActualAmperio'];

/** ¿Hay mediciones de diagnóstico en las ventanas FPC, batería o IC? Solo viven en la página: recargar el modelo las borraría. */
export const conMedicionesDePrueba = (modelo) => [...(modelo?.fpcs || []), ...(modelo?.ics || []), modelo?.fpcBateria]
  .some((f) => (f?.pines || []).some((p) => ACTUALES.some((k) => hayMedicion(p?.[k]))));
