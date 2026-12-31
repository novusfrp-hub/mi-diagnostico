// utils/esquemaPines.js
// Dónde está dibujado cada pin en el esquema y a qué pad de la placa corresponde.
// Lee solo las hojas donde aparece la pieza, cuando hacen falta, y las recuerda mientras el PDF está abierto.

import { extraerPaginaEsquema } from './esquemaRedesLector';
import { leerPinesDePagina } from './esquemaRedes';
import { pinesDePads } from './esquemaAPlaca';
import { esRedPropagable, normalizarNetName } from './boardviewNetUtils';

const MAXIMO_HOJAS = 14; // un procesador repartido en más hojas se busca solo en las primeras
const mismaLinea = (a, b) => esRedPropagable(a) && normalizarNetName(a) === normalizarNetName(b);

/** Lector con memoria: { deHoja(pagina), dePieza(nombre) }, listas de { ref, num, red, pagina, x, y, w, h }. */
export function crearLectorPines({ doc, OPS, indice, piezas }) {
  const hojas = new Map();
  const leer = async (pagina) => {
    try {
      const hoja = await doc.getPage(pagina);
      const [a, b, c, d, e, f] = hoja.getViewport({ scale: 1 }).transform;
      const pines = leerPinesDePagina(await extraerPaginaEsquema(hoja, OPS), piezas);
      return [...pines].flatMap(([ref, lista]) => lista.filter((p) => p.sitio).map(({ num, red, sitio: { b: t } }) => {
        const esquinas = [[t.x1, t.y1], [t.x2, t.y1], [t.x1, t.y2], [t.x2, t.y2]].map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]);
        const [xs, ys] = [esquinas.map((q) => q[0]), esquinas.map((q) => q[1])];
        const [x, y] = [Math.min(...xs), Math.min(...ys)];
        return { ref, num, red, pagina, texto: num, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
      }));
    } catch (err) {
      console.warn(`No se pudieron leer los pines de la página ${pagina}:`, err);
      return [];
    }
  };
  const deHoja = (pagina) => {
    if (!hojas.has(pagina)) hojas.set(pagina, leer(pagina));
    return hojas.get(pagina);
  };
  const dePieza = async (nombre) => {
    const paginas = [...new Set(indice.buscarNombre(nombre).filter((e) => !e.ubicacion).map((e) => e.pagina))].slice(0, MAXIMO_HOJAS);
    return (await Promise.all(paginas.map(deHoja))).flat().filter((p) => p.ref === nombre);
  };
  return { deHoja, dePieza };
}

/** Número que lleva en el esquema cada pad de la pieza, o null si no se puede asegurar. */
const numerosDe = (comp, pines) => {
  const propios = comp.pads.map((p) => String(p.pin ?? p.id));
  const delEsquema = new Set(pines.map((p) => p.num));
  if ((comp.pads.some((p) => p.pin) || (comp.bolasEsquema && !comp.padsSupuestos)) && propios.every((n) => delEsquema.has(n))) {
    return new Map(comp.pads.map((p, i) => [p.id, propios[i]]));
  }
  const unicos = [...new Map(pines.map((p) => [p.num, p])).values()];
  return pinesDePads(comp, unicos);
};

/** Sitios del esquema que corresponden a un pad: { sitios, num }. `num` es null si solo se sabe por la línea. */
export function sitiosDePad(comp, pad, pines) {
  const num = numerosDe(comp, pines)?.get(pad.id) || null;
  const exactos = num ? pines.filter((p) => p.num === num) : [];
  if (exactos.length > 0) return { sitios: exactos, num };
  return { sitios: pines.filter((p) => mismaLinea(p.red, pad.netName)), num: null };
}

/** El pad de la placa que corresponde a un pin pulsado en el esquema: { pad, exacto }. `pad` es null si no se sabe. */
export function padDePin(comp, pin, pines) {
  const nums = numerosDe(comp, pines);
  const pad = nums && comp.pads.find((p) => nums.get(p.id) === pin.num);
  if (pad) return { pad, exacto: true };
  return { pad: comp.pads.find((p) => mismaLinea(p.netName, pin.red)) || null, exacto: false };
}
