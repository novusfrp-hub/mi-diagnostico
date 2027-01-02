// utils/equiposReparacion.js
// Mediciones de Diagnóstico separadas por cada equipo que se repara. Todo vive en este navegador (localStorage):
// nunca sube a la nube ni se mezcla con los valores sanos.
//   boardview_equipos_<modelo> = { activo, lista: [{ id, nombre }] }   solo existe si se creó o renombró alguno
//   boardview_diag_<modelo>_<sector>                                   mediciones del primer equipo (id ''), como siempre
//   boardview_diag_<modelo>_<sector>__eq_<id>                          mediciones de los demás

import { hayMedicion } from './estadoMedicion';

const CAMPOS = ['valorActualDiodo', 'valorActualDiodoInv', 'valorActualVoltio', 'valorActualUa', 'valorActualOhmio'];
const limpio = (v) => String(v).replace(/[^a-zA-Z0-9_-]/g, '_');
const esTierra = (p) => p.tipo === 'GND' || String(p.netName || '').trim().toUpperCase() === 'GND';

export const claveMediciones = (modelo, sector, id = '') => (
  `boardview_diag_${limpio(modelo || 'default')}_${limpio(sector || 'Placa_Completa')}${id ? `__eq_${id}` : ''}`
);
const claveEquipos = (modelo) => `boardview_equipos_${limpio(modelo || 'default')}`;

const leerJson = (clave) => {
  try { return JSON.parse(localStorage.getItem(clave)); } catch (e) { return null; }
};

/** ¿Se han separado equipos en este modelo? */
export const hayEquiposSeparados = (modelo) => Boolean(leerJson(claveEquipos(modelo))?.lista?.length);

export function leerEquipos(modelo) {
  const guardado = leerJson(claveEquipos(modelo));
  const lista = Array.isArray(guardado?.lista) ? guardado.lista.filter((e) => e && typeof e.id === 'string') : [];
  if (lista.length === 0) return { activo: '', lista: [{ id: '', nombre: 'Equipo 1' }] };
  return { activo: lista.some((e) => e.id === guardado.activo) ? guardado.activo : lista[0].id, lista };
}

/** Devuelve false si el navegador no pudo guardar (memoria llena). */
export function guardarEquipos(modelo, equipos) {
  try { localStorage.setItem(claveEquipos(modelo), JSON.stringify(equipos)); return true; } catch (e) { return false; }
}

/** "Equipo N" con el primer número libre. */
export function nombreLibre(lista) {
  let n = lista.length + 1;
  while (lista.some((e) => e.nombre === `Equipo ${n}`)) n += 1;
  return `Equipo ${n}`;
}

export const leerMediciones = (clave) => leerJson(clave)?.valores || {};

/** { "idPieza__idPad": { valorActualDiodo, ... } } con lo medido en esas piezas. */
export function medicionesDe(componentes) {
  const mapa = {};
  (componentes || []).forEach((c) => (c?.pads || []).forEach((p) => {
    if (!p || esTierra(p)) return;
    const medidas = CAMPOS.filter((k) => hayMedicion(p[k]));
    if (medidas.length > 0) mapa[`${c.id}__${p.id}`] = Object.fromEntries(medidas.map((k) => [k, p[k]]));
  }));
  return mapa;
}

export function guardarMediciones(clave, valores) {
  try {
    if (Object.keys(valores).length > 0) localStorage.setItem(clave, JSON.stringify({ valores, timestamp: Date.now() }));
    else localStorage.removeItem(clave);
    return true;
  } catch (e) { return false; }
}

// Solo cambia las piezas que lo necesitan: las demás conservan su objeto y no se vuelven a dibujar
const cambiarPads = (componentes, cambio) => (componentes || []).map((c) => {
  if (!Array.isArray(c?.pads)) return c;
  const pads = c.pads.map((p) => (p ? cambio(c, p) : p));
  return pads.some((p, i) => p !== c.pads[i]) ? { ...c, pads } : c;
});

export const ponerMediciones = (componentes, valores) => cambiarPads(componentes, (c, p) => {
  const v = valores[`${c.id}__${p.id}`];
  return v ? { ...p, ...Object.fromEntries(CAMPOS.filter((k) => v[k]).map((k) => [k, v[k]])) } : p;
});

export const sinMediciones = (componentes) => cambiarPads(componentes, (c, p) => {
  const medidas = esTierra(p) ? [] : CAMPOS.filter((k) => hayMedicion(p[k]));
  return medidas.length > 0 ? { ...p, ...Object.fromEntries(medidas.map((k) => [k, '---'])) } : p;
});

export const sectoresSinMediciones = (sectores) => Object.fromEntries(Object.entries(sectores || {}).map(([nombre, sec]) => (
  [nombre, Array.isArray(sec?.componentes) ? { ...sec, componentes: sinMediciones(sec.componentes) } : sec]
)));

/** Cuántos pads tiene medidos un equipo, sumando los sectores de la placa. */
export const contarMedidos = (modelo, sectores, id) => (
  sectores.reduce((n, s) => n + Object.keys(leerMediciones(claveMediciones(modelo, s, id))).length, 0)
);

/** Borra las mediciones de un equipo en todos los sectores. */
export function borrarMediciones(modelo, sectores, id) {
  sectores.forEach((s) => localStorage.removeItem(claveMediciones(modelo, s, id)));
  if (!id) return;
  // También las de sectores que ya no existen: el id es único
  Object.keys(localStorage).filter((k) => k.startsWith('boardview_diag_') && k.endsWith(`__eq_${id}`)).forEach((k) => localStorage.removeItem(k));
}

/** Al renombrar un sector, las mediciones de todos los equipos se van con él. */
export function moverMediciones(modelo, origen, destino) {
  leerEquipos(modelo).lista.forEach(({ id }) => {
    const antes = claveMediciones(modelo, origen, id);
    const despues = claveMediciones(modelo, destino, id);
    const valores = leerMediciones(antes);
    if (antes === despues || Object.keys(valores).length === 0) return;
    if (guardarMediciones(despues, { ...leerMediciones(despues), ...valores })) localStorage.removeItem(antes);
  });
}
