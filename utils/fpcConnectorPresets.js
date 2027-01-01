// utils/fpcConnectorPresets.js
// Conectores FPC y de batería dibujados sobre la foto: dónde va cada pin, las patas de los extremos y la numeración.
// Las medidas de `fpcConfig` son proporciones del recuadro (0 a 1): sirven igual con cualquier zoom o tamaño.
//
// fpcConfig = { pines, filas: 1|2, eje: 'x'|'y', inicio: 'TL'|'TR'|'BL'|'BR' (esquina del pin 1),
//   numeracion: 'corrida'|'alterna'|'vuelta', margenIni, margenFin, largo, ancho, borde,
//   extremos: 'nada'|'patas'|'potencia', anchoExtremo }

import { redondear2 } from './medidasDibujo';

export const FPC_CONNECTOR_PRESETS = {
  fpc_b2b: { id: 'fpc_b2b', label: 'FPC de 2 filas', defaultPines: 40, minPines: 2, maxPines: 120 },
  fpc_fila_simple: { id: 'fpc_fila_simple', label: 'FPC de 1 fila', defaultPines: 8, minPines: 2, maxPines: 80 },
  fpc_bateria_hibrido: { id: 'fpc_bateria_hibrido', label: 'Batería (2 contactos de potencia)', defaultPines: 8, minPines: 4, maxPines: 24 },
  libre: { id: 'libre', label: 'Caja libre (1 pin)', defaultPines: 1, minPines: 1, maxPines: 1 }
};

const CONFIG_BASE = {
  fpc_b2b: { filas: 2, numeracion: 'corrida', margenIni: 0.1, margenFin: 0.1, largo: 0.28, ancho: 0.6, borde: 0.06, extremos: 'patas', anchoExtremo: 0.06 },
  fpc_fila_simple: { filas: 1, numeracion: 'corrida', margenIni: 0.06, margenFin: 0.06, largo: 0.6, ancho: 0.6, borde: 0.2, extremos: 'nada', anchoExtremo: 0.05 },
  fpc_bateria_hibrido: { filas: 2, numeracion: 'corrida', margenIni: 0.24, margenFin: 0.24, largo: 0.26, ancho: 0.6, borde: 0.14, extremos: 'potencia', anchoExtremo: 0.17 }
};

const SENALES_BATERIA = ['BAT_ID', 'BAT_THM', 'I2C_SDA', 'I2C_SCL', 'BAT_SNS', 'BAT_DET'];
const IDS_PATAS = ['T1', 'T2', 'T3', 'T4'];

const padNuevo = (id, netName, tipo = 'DATA', rol = null) => {
  const gnd = tipo === 'GND';
  const [cero, entero] = gnd ? ['0.000', '0'] : ['---', '---'];
  return {
    id,
    netName,
    tipo,
    forma: 'rect',
    ...(rol ? { rol } : {}),
    valorSanoDiodo: cero, valorSanoVoltio: cero, valorSanoUa: entero, valorSanoOhmio: entero,
    valorActualDiodo: cero, valorActualVoltio: cero, valorActualUa: entero, valorActualOhmio: entero
  };
};

export function configInicial(preset, rect, pines) {
  const base = CONFIG_BASE[preset];
  if (!base) return null;
  return { pines: Math.round(Number(pines)) || FPC_CONNECTOR_PRESETS[preset].defaultPines, eje: rect.w >= rect.h ? 'x' : 'y', inicio: 'TL', ...base };
}

/** Columna y fila de cada pin, en el orden de su número. La fila 0 es la del pin 1. */
function repartir(n, filas, numeracion) {
  if (filas === 1) return Array.from({ length: n }, (_, i) => [i, 0]);
  const cols = Math.ceil(n / 2);
  return Array.from({ length: n }, (_, i) => {
    if (numeracion === 'alterna') return [Math.floor(i / 2), i % 2];
    if (i < cols) return [i, 0];
    return [numeracion === 'vuelta' ? cols - 1 - (i - cols) : i - cols, 1];
  });
}

/**
 * Coloca los pines de un conector según su configuración. Cada pin conserva su línea y sus mediciones por número;
 * los que sobran desaparecen y los nuevos nacen vacíos.
 */
export function aplicarConfigConector(comp, config) {
  const { filas, eje, inicio, numeracion, margenIni, margenFin, largo, ancho, borde, extremos, anchoExtremo } = config;
  const L = eje === 'x' ? comp.w : comp.h; // a lo largo de las filas
  const A = eje === 'x' ? comp.h : comp.w; // de una fila a la otra
  const desdeElFinal = eje === 'x' ? inicio[1] === 'R' : inicio[0] === 'B';
  const filaOpuesta = eje === 'x' ? inicio[0] === 'B' : inicio[1] === 'R';

  // (a, b): esquina más cercana al pin 1, en proporción del recuadro
  const lugar = (a, b, la, lb) => {
    const pa = (desdeElFinal ? 1 - a - la : a) * L;
    const pb = (filaOpuesta ? 1 - b - lb : b) * A;
    const [x, y, w, h] = eje === 'x' ? [pa, pb, la * L, lb * A] : [pb, pa, lb * A, la * L];
    return { x_rel: redondear2(x), y_rel: redondear2(y), w: Math.max(0.1, redondear2(w)), h: Math.max(0.1, redondear2(h)) };
  };

  const previos = new Map((comp.pads || []).map((p) => [String(p.id), p]));
  const poner = (nuevo, geo) => {
    const previo = previos.get(nuevo.id);
    return { ...(previo || nuevo), forma: 'rect', ...geo };
  };

  const potencia = extremos === 'potencia';
  const antes = potencia ? 2 : 0;
  const n = Math.max(1, config.pines - antes);
  const cols = filas === 2 ? Math.ceil(n / 2) : n;
  const paso = Math.max(0.01, 1 - margenIni - margenFin) / cols;
  const laPin = paso * ancho;

  const pads = [];
  if (potencia) {
    const alto = 0.72;
    const sep = 0.02;
    pads.push(poner(padNuevo('1', 'VBAT', 'VBAT', 'lug'), lugar(sep, (1 - alto) / 2, anchoExtremo, alto)));
    pads.push(poner(padNuevo('2', 'GND', 'GND', 'lug'), lugar(1 - sep - anchoExtremo, (1 - alto) / 2, anchoExtremo, alto)));
  }
  repartir(n, filas, numeracion).forEach(([col, fila], i) => {
    const id = String(i + 1 + antes);
    const red = (potencia && SENALES_BATERIA[i]) || `${comp.nombre}_P${id}`;
    pads.push(poner(padNuevo(id, red), lugar(margenIni + col * paso + (paso - laPin) / 2, fila === 0 ? borde : 1 - borde - largo, laPin, largo)));
  });
  if (extremos === 'patas') {
    const altoPata = filas === 2 ? largo : Math.min(0.4, largo);
    const bPata = filas === 2 ? borde : 0;
    IDS_PATAS.forEach((id, i) => {
      const a = i % 2 === 0 ? 0 : 1 - anchoExtremo;
      const b = i < 2 ? bPata : 1 - bPata - altoPata;
      pads.push(poner(padNuevo(id, 'GND', 'GND', 'pata'), lugar(a, b, anchoExtremo, altoPata)));
    });
  }
  return { ...comp, fpcConfig: config, pads };
}

const mediana = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
const entre = (v, min, max) => Math.min(max, Math.max(min, v));

/** Configuración que mejor describe un conector ya dibujado, para poder ajustarlo sin empezar de cero. */
export function leerConfigConector(comp) {
  const patas = comp.pads.filter((p) => p.rol === 'pata');
  const guardada = comp.fpcConfig;
  // Si después se agregaron o quitaron pines a mano, manda lo que hay dibujado
  if (guardada && guardada.pines === comp.pads.length - patas.length) return guardada;
  const eje = comp.w >= comp.h ? 'x' : 'y';
  const L = eje === 'x' ? comp.w : comp.h;
  const A = eje === 'x' ? comp.h : comp.w;
  const ver = (p) => (eje === 'x'
    ? { id: String(p.id), a: p.x_rel / L, la: p.w / L, b: p.y_rel / A, lb: p.h / A }
    : { id: String(p.id), a: p.y_rel / L, la: p.h / L, b: p.x_rel / A, lb: p.w / A });
  const lugs = comp.pads.filter((p) => p.rol === 'lug').map(ver);
  const pines = comp.pads.filter((p) => p.rol !== 'lug' && p.rol !== 'pata').map(ver);
  if (pines.length === 0) return configInicial('fpc_b2b', comp, comp.pads.length);

  const medio = (p) => p.b + p.lb / 2;
  const centros = pines.map(medio);
  const filas = Math.max(...centros) - Math.min(...centros) > 0.25 ? 2 : 1;
  const corte = (Math.max(...centros) + Math.min(...centros)) / 2;
  const [p1, p2] = pines;
  const filaAlta = filas === 2 ? medio(p1) < corte : true;
  const mismaFila = p2 && (filas === 1 || (medio(p2) < corte) === (medio(p1) < corte));
  // Con numeración alterna, el pin 2 está enfrente: el sentido lo da el siguiente de la misma fila
  const vecino = pines.slice(1).find((p) => filas === 1 || (medio(p) < corte) === (medio(p1) < corte));
  const alReves = vecino ? vecino.a < p1.a : false;
  const primeroDeLaOtra = filas === 2 && pines.find((p) => (medio(p) < corte) !== (medio(p1) < corte));
  const cols = filas === 2 ? Math.ceil(pines.length / 2) : pines.length;
  const a1 = Math.min(...pines.map((p) => p.a));
  const a2 = Math.max(...pines.map((p) => p.a + p.la));
  const la = mediana(pines.map((p) => p.la));
  const paso = cols > 1 ? (a2 - a1 - la) / (cols - 1) : la / 0.6;
  const sobra = Math.max(0, (paso - la) / 2);
  const [izq, der] = [entre(a1 - sobra, 0, 0.45), entre(1 - a2 - sobra, 0, 0.45)];
  const lb = mediana(pines.map((p) => p.lb));
  const deLaFila1 = pines.filter((p) => filas === 1 || (medio(p) < corte) === filaAlta);
  const b = mediana(deLaFila1.map((p) => (filaAlta ? p.b : 1 - p.b - p.lb)));
  const alrevesFila = !filaAlta;
  const inicio = eje === 'x'
    ? `${alrevesFila ? 'B' : 'T'}${alReves ? 'R' : 'L'}`
    : `${alReves ? 'B' : 'T'}${alrevesFila ? 'R' : 'L'}`;
  const numeracion = filas === 1 || (mismaFila && !(primeroDeLaOtra && Math.abs(primeroDeLaOtra.a - p1.a) > (a2 - a1) / 2))
    ? 'corrida' : (mismaFila ? 'vuelta' : 'alterna');
  return {
    pines: pines.length + lugs.length,
    filas,
    eje,
    inicio,
    numeracion,
    margenIni: alReves ? der : izq,
    margenFin: alReves ? izq : der,
    largo: entre(lb, 0.05, 1),
    ancho: entre(la / paso, 0.1, 1),
    borde: entre(b, 0, 0.45),
    extremos: lugs.length > 0 ? 'potencia' : (patas.length > 0 ? 'patas' : 'nada'),
    anchoExtremo: lugs.length > 0 ? lugs[0].la : (patas.length > 0 ? ver(patas[0]).la : 0.06)
  };
}

/** ¿Los pines no están en filas parejas? Entonces ajustar los recoloca, y conviene avisarlo antes de aplicar. */
export function seRecoloca(comp) {
  const nuevos = new Map(aplicarConfigConector(comp, leerConfigConector(comp)).pads.map((p) => [String(p.id), p]));
  return comp.pads.some((p) => {
    const q = nuevos.get(String(p.id));
    return !q || Math.abs(p.x_rel - q.x_rel) > comp.w * 0.08 || Math.abs(p.y_rel - q.y_rel) > comp.h * 0.15;
  });
}

/** Pines con línea propia o medición que se perderían al aplicar `nuevos`. */
export function pinesConDatosQuePierde(comp, nuevos) {
  const quedan = new Set(nuevos.map((p) => String(p.id)));
  return comp.pads.filter((p) => !quedan.has(String(p.id)) && p.rol !== 'pata' && (
    (p.netName && !p.netName.startsWith(`${comp.nombre}_`))
    || Object.keys(p).some((k) => /^valor(Sano|Actual)/.test(k) && p[k] && p[k] !== '---')
  )).map((p) => p.id);
}

/** ¿Se puede ajustar con el panel del conector? */
export const esConectorAjustable = (comp) => Boolean(comp)
  && (comp.tipo === 'Conector' || comp.tipo === 'Pin_FPC') && (comp.pads?.length || 0) >= 2
  && comp.pads.every((p) => p.rol === 'pata' || /^\d+$/.test(String(p.id)));

/** Conector nuevo a partir del recuadro dibujado. */
export function construirConectorDesdePreset({ rect, tipoPreset = 'fpc_b2b', totalPines, nombreSugerido = 'J?1', cara = 'A' }) {
  const base = {
    id: `j_${Date.now()}`,
    nombre: nombreSugerido,
    tipo: 'Conector',
    subtipo: tipoPreset,
    cara: cara || 'A',
    x: redondear2(rect.x),
    y: redondear2(rect.y),
    w: redondear2(rect.w),
    h: redondear2(rect.h),
    pads: []
  };
  const config = configInicial(tipoPreset, rect, totalPines);
  if (config) return aplicarConfigConector(base, config);
  const lado = Math.min(12, Math.min(rect.w, rect.h) * 0.16);
  const margen = Math.min(4, Math.min(rect.w, rect.h) * 0.08);
  return {
    ...base,
    pads: [{ ...padNuevo('1', `${nombreSugerido}_P1`), x_rel: redondear2(margen), y_rel: redondear2(margen), w: redondear2(lado), h: redondear2(lado) }]
  };
}
