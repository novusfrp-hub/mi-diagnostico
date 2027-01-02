// utils/lineasPieza.js
// Lo que el esquema dice de una pieza cuando no se sabe qué pad lleva cada línea.
//   - Chips dibujados sin pads: si el esquema nombra sus bolas y el plano marca el pin 1, las bolas se colocan.
//   - Si los numera 1, 2, 3... se colocan según el encapsulado (patasSupuestas.js); los que no son seguros van sin línea.
//   - El resto guarda en `lineas` las que tiene, en un texto corto "num:línea num:línea" (sin número si se desconoce).
// Nada de esto asigna una línea a un pad dudoso: queda pendiente hasta confirmarla.

import { padConLinea } from './asignarLinea';
import { esRedPropagable, normalizarNetName } from './boardviewNetUtils';
import { repartirPatas } from './patasSupuestas';
import { padsParaPines } from './planoPdfContactos';

const JEDEC = 'ABCDEFGHJKLMNPRTUVWY'; // sin I, O, Q, S, X, Z
const TODAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const BOLA = /^([A-Z]{1,2})(\d{1,3})$/;
const GIRO = { TL: 0, TR: 1, BR: 2, BL: 3 };
const TIPO_PAD = { tipo: 'DATA', forma: 'circle' };

export const sinLinea = (pad) => ['', 'SIN_NET', '---'].includes(normalizarNetName(pad.netName));

/** Bolas de un chip en el sitio que les da su letra y su número, o null si la forma de la pieza no cuadra. */
function bolasDe(comp, pines) {
  const giro = GIRO[comp.esquinaGuia];
  if (giro === undefined || pines.length < 4 || !pines.every((p) => BOLA.test(p.num)) || new Set(pines.map((p) => p.num)).size < pines.length) return null;
  const partes = pines.map((p) => p.num.match(BOLA));
  const letras = partes.every((m) => [...m[1]].every((l) => JEDEC.includes(l))) ? JEDEC : TODAS;
  const fila = (s) => (s.length === 1 ? letras.indexOf(s) : (letras.indexOf(s[0]) + 1) * letras.length + letras.indexOf(s[1]));
  const bolas = partes.map((m) => ({ f: fila(m[1]), c: Number(m[2]) - 1 }));
  const filas = Math.max(...bolas.map((b) => b.f)) + 1;
  const cols = Math.max(...bolas.map((b) => b.c)) + 1;
  const [ancho, alto] = giro % 2 === 0 ? [comp.w, comp.h] : [comp.h, comp.w]; // con el pin 1 arriba a la izquierda

  const ocupadas = new Set(bolas.map((b) => `${b.f},${b.c}`));
  const alTresbolillo = cols > 2 && bolas.every((b) => !ocupadas.has(`${b.f},${b.c + 1}`));
  const cuadra = (proporcion) => {
    const desvio = (ancho / alto) / proporcion;
    return desvio > 0.84 && desvio < 1.19;
  };
  const lpddr4 = filas === 22 && cols === 12 && cuadra((cols * 0.8) / (filas * 0.65)); // memoria con distinto paso a lo ancho
  if (!cuadra(cols / filas) && !lpddr4 && !(alTresbolillo && cuadra(cols / 2 / (filas * 0.8)))) return null;

  const [px, py] = [ancho / cols, alto / filas];
  const d = Math.max(1, (alTresbolillo ? Math.min(px * 2, Math.hypot(px, py)) : Math.min(px, py)) * 0.6);
  const corto = (v) => Math.round(v * 10) / 10;
  return bolas.map(({ f, c }) => {
    let [x, y] = [(c + 0.5) * px - ancho / 2, (f + 0.5) * py - alto / 2];
    for (let i = 0; i < giro; i++) [x, y] = [-y, x];
    return { x_rel: corto(comp.w / 2 + x - d / 2), y_rel: corto(comp.h / 2 + y - d / 2), w: corto(d), h: corto(d) };
  });
}

/** Pines numerados de corrido desde el 1, en orden, o null. */
function pinesCorridos(pines) {
  const orden = pines.map((p) => ({ ...p, n: /^\d+$/.test(p.num) ? Number(p.num) : NaN })).sort((a, b) => a.n - b.n);
  return orden.length > 0 && orden.every((p, k) => p.n === k + 1) ? orden : null;
}

/** Conector con sus contactos dibujados en el plano: se usan si cuadran con los pines del esquema; si no, se reparten según este. */
function segunContactos(comp, pines) {
  const corridos = pinesCorridos(pines);
  if (!corridos) return comp; // el esquema los llama de otro modo (A1, B12): se ven los pads y queda la lista de líneas
  const pads = padsParaPines(comp, corridos.length);
  const { contactos, padsSupuestos, ...resto } = comp;
  return pads ? { ...resto, bolasEsquema: true, padsSupuestos: 1, pads } : { ...resto, pads: [] };
}

/** Pone los pines con nombre y línea a los chips y conectores que el plano trae sin pads. */
export function ponerBolas(componentes, redes, categoriaDe) {
  let chips = 0;
  let bolas = 0;
  const nuevos = componentes.map((original) => {
    const pines = redes.get(original.nombre);
    const comp = original.contactos === undefined || !pines ? original : segunContactos(original, pines);
    if (comp.pads.length > 0 || !pines) return comp;
    const sitios = bolasDe(comp, pines);
    if (!sitios) {
      const corridos = pinesCorridos(pines);
      const patas = corridos && repartirPatas(comp, corridos.length);
      if (!patas) return comp;
      const { lineas, ...resto } = comp;
      const linea = ({ red }, pad) => (red && patas.seguro ? padConLinea(pad, red, categoriaDe(red)) : pad);
      return {
        ...resto,
        ...(corridos.length > 1 ? { bolasEsquema: true } : {}),
        ...(patas.seguro ? {} : { padsSupuestos: 1 }),
        pads: corridos.map((p, i) => linea(p, { id: p.num, netName: 'SIN_NET', tipo: 'DATA', forma: 'rect', ...patas.sitios[i] }))
      };
    }
    chips += 1;
    bolas += sitios.length;
    const { lineas, ...resto } = comp;
    return {
      ...resto,
      bolasEsquema: true, // su posición es aproximada
      pads: pines.map(({ num, red }, i) => {
        const pad = { id: num, netName: 'SIN_NET', ...TIPO_PAD, ...sitios[i] };
        return red ? padConLinea(pad, red, categoriaDe(red)) : pad;
      })
    };
  });
  return { componentes: nuevos, chips, bolas };
}

/** Guarda en cada pieza las líneas que tiene y todavía no están en ninguno de sus pads. */
export function anotarLineas(componentes, redes) {
  return componentes.map((comp) => {
    const pines = redes.get(comp.nombre);
    if (!pines) return comp;
    const { lineas: anterior, ...resto } = comp;
    const falta = comp.pads.length === 0 || comp.pads.some(sinLinea);
    const lineas = falta && pines.some((p) => p.red) ? pines.map((p) => `${p.num}:${p.red}`).join(' ') : '';
    if (lineas === (anterior || '')) return comp;
    return lineas ? { ...resto, lineas } : resto;
  });
}

const leidas = new WeakMap();
/** Líneas de la pieza que aún no tienen pad: [{ num, red }]. */
export function lineasPendientes(comp) {
  if (!comp?.lineas) return [];
  if (leidas.has(comp)) return leidas.get(comp);
  let lista = [];
  if (comp.pads.length === 0 || comp.pads.some(sinLinea)) {
    const puestas = comp.pads.filter((p) => !sinLinea(p)).map((p) => normalizarNetName(p.netName));
    lista = pinesGuardados(comp).filter((p) => {
      if (!p.red) return false;
      const i = puestas.indexOf(normalizarNetName(p.red));
      if (i < 0) return true;
      puestas.splice(i, 1);
      return false;
    });
  }
  leidas.set(comp, lista);
  return lista;
}

const pinesGuardados = (comp) => comp.lineas.split(' ').map((s) => {
  const corte = s.indexOf(':');
  const num = s.slice(0, corte);
  return { num, red: s.slice(corte + 1), ...(num ? {} : { libre: true }) };
});

/** Como las redes del esquema, pero de lo guardado en la placa: permite confirmar pads sin volver a leer el PDF. */
export const redesGuardadas = (componentes) => new Map(
  componentes.filter((c) => c.lineas && c.pads.some(sinLinea)).map((c) => [c.nombre, pinesGuardados(c)])
);

export const tieneLineaPendiente = (comp, norma) => lineasPendientes(comp).some((p) => normalizarNetName(p.red) === norma);

/** Sitios de una línea: { comp, pad }. `pad` es null si la pieza la lleva pero falta confirmar en qué pad. */
export const puntosDeLinea = (componentes, norma) => componentes.flatMap((comp) => {
  const pads = (comp.pads || []).filter((p) => normalizarNetName(p.netName) === norma).map((pad) => ({ comp, pad }));
  return tieneLineaPendiente(comp, norma) ? [...pads, { comp, pad: null }] : pads;
});

/** Lo que ocupa un punto dentro de su pieza; sin pad conocido, la pieza entera. */
export const zonaDe = ({ comp, pad }) => pad || { x_rel: 0, y_rel: 0, w: comp.w, h: comp.h };

/** Línea que se muestra al tocar una pieza sin pad confirmado: solo si no hay duda de cuál. */
export function lineaUnica(comp) {
  const nombres = new Set(lineasPendientes(comp).map((p) => p.red).filter(esRedPropagable));
  return nombres.size === 1 ? [...nombres][0] : null;
}

const provisional = (red) => /^N_[A-Z]+\d+/.test(red); // unión sin nombre en el esquema

/** Líneas cuyo nombre contiene lo escrito: [{ red, puntos }], primero las que empiezan igual. */
export function buscarLineas(componentes, texto, maximo = 4) {
  const q = normalizarNetName(texto);
  if (q.length < 2) return [];
  const mapa = new Map();
  const sumar = (nombre) => {
    if (!esRedPropagable(nombre)) return;
    const red = normalizarNetName(nombre);
    if (red.includes(q) && !provisional(red)) mapa.set(red, (mapa.get(red) || 0) + 1);
  };
  componentes.forEach((c) => {
    (c.pads || []).forEach((p) => sumar(p.netName));
    new Set(lineasPendientes(c).map((p) => p.red)).forEach(sumar);
  });
  const orden = (red) => (red === q ? 0 : red.startsWith(q) ? 1 : 2);
  return [...mapa].map(([red, puntos]) => ({ red, puntos }))
    .sort((a, b) => orden(a.red) - orden(b.red) || b.puntos - a.puntos)
    .slice(0, maximo);
}
