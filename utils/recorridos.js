// utils/recorridos.js
// Un recorrido es la lista de pads que el técnico quiere medir, en su orden y con un nombre. Puede pasar de una cara a otra.
// Se guarda con la placa, en ensamble.recorridos = [{ id, nombre, puntos: ["idPieza|idPad", ...] }].
// Una placa sin recorridos no lleva el campo y funciona como siempre.

import { normalizarNetName } from './boardviewNetUtils';

/** Tierra y pines sin conexión no se miden. */
export const esPadSinMedida = (pad) => [pad.tipo, pad.netName].some((v) => ['GND', 'NC'].includes(normalizarNetName(v)));

export const clavePunto = (comp, pad) => `${comp.id}|${pad.id}`;

/** Los puntos que siguen existiendo en la placa, en su orden: [{ clave, comp, pad }]. Los de piezas borradas se saltan. */
export function puntosDe(claves, componentes) {
  const piezas = new Map(componentes.map((c) => [String(c.id), c]));
  return (claves || []).flatMap((clave) => {
    const corte = clave.indexOf('|');
    const comp = piezas.get(clave.slice(0, corte));
    const pad = comp?.pads?.find((p) => String(p.id) === clave.slice(corte + 1));
    return pad && !esPadSinMedida(pad) ? [{ clave, comp, pad }] : [];
  });
}

/** Un clic añade el punto al final; otro clic en el mismo lo quita. */
export const alternarPunto = (claves, clave) => (claves.includes(clave) ? claves.filter((k) => k !== clave) : [...claves, clave]);

/** Añade al final todos los pads medibles de una pieza que aún no estén. */
export function agregarPieza(claves, comp) {
  const puestos = new Set(claves);
  return [...claves, ...(comp.pads || []).filter((p) => !esPadSinMedida(p)).map((p) => clavePunto(comp, p)).filter((k) => !puestos.has(k))];
}

/** Lleva el punto de la posición `desde` a la posición `hasta` (se cuentan desde 0). */
export function moverPunto(claves, desde, hasta) {
  const destino = Math.max(0, Math.min(claves.length - 1, hasta));
  if (destino === desde || desde < 0 || desde >= claves.length) return claves;
  const lista = [...claves];
  lista.splice(destino, 0, ...lista.splice(desde, 1));
  return lista;
}

/** ensamble con el recorrido puesto: cambia el que tenga el mismo id o lo añade. */
export function conRecorrido(ensamble, recorrido) {
  const previos = ensamble?.recorridos || [];
  const existe = previos.some((r) => r.id === recorrido.id);
  return { ...ensamble, recorridos: existe ? previos.map((r) => (r.id === recorrido.id ? recorrido : r)) : [...previos, recorrido] };
}

/** ensamble sin ese recorrido. Devuelve null si queda vacío. */
export function sinRecorrido(ensamble, id) {
  const { recorridos, ...resto } = ensamble || {};
  const quedan = (recorridos || []).filter((r) => r.id !== id);
  const nuevo = quedan.length > 0 ? { ...resto, recorridos: quedan } : resto;
  return Object.keys(nuevo).length > 0 ? nuevo : null;
}
