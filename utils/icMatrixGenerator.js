// utils/icMatrixGenerator.js
// Generador puro y calibrador de matrices IC (BGA en rejilla JEDEC y QFN/QFP perimetral).
// 100% cliente, retrocompatible con el esquema compacto de Firestore Spark.

import { redondear2, reducirPads } from './medidasDibujo';

const JEDEC_FILAS_LETRAS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K',
  'L', 'M', 'N', 'P', 'R', 'T', 'U', 'V', 'W', 'Y'
];

const r1 = (val) => Math.round(val * 10) / 10;

/**
 * Genera etiquetas estándar JEDEC para filas BGA (A..Y omitiendo I, O, Q, S, X, Z, luego AA, AB...).
 */
export function generarEtiquetasFilasBGA(n) {
  const total = Math.max(0, Math.min(100, Math.floor(Number(n) || 0)));
  const etiquetas = [];
  for (let i = 0; i < total; i += 1) {
    let idx = i;
    let label = '';
    while (idx >= 0) {
      label = JEDEC_FILAS_LETRAS[idx % JEDEC_FILAS_LETRAS.length] + label;
      idx = Math.floor(idx / JEDEC_FILAS_LETRAS.length) - 1;
    }
    etiquetas.push(label);
  }
  return etiquetas;
}

function construirMapaPadsExistentes(padsExistentes = []) {
  const mapa = new Map();
  if (Array.isArray(padsExistentes)) {
    padsExistentes.forEach((p) => {
      if (p && p.id !== undefined && p.id !== null) {
        mapa.set(String(p.id).toUpperCase(), p);
      }
    });
  }
  return mapa;
}

function crearOPreservarPad({ id, nombreIC, forma, x_rel, y_rel, w, h, mapaExistentes }) {
  const prev = mapaExistentes.get(String(id).toUpperCase());
  const geom = {
    id: String(id),
    forma,
    x_rel: r1(x_rel),
    y_rel: r1(y_rel),
    w: r1(Math.max(2, w)),
    h: r1(Math.max(2, h))
  };

  if (prev) {
    return {
      ...prev,
      ...geom
    };
  }

  return {
    ...geom,
    netName: `${nombreIC || 'U1401'}_${id}`,
    tipo: 'DATA',
    valorSanoDiodo: '---',
    valorSanoVoltio: '---',
    valorSanoUa: '---',
    valorSanoOhmio: '---',
    valorActualDiodo: '---',
    valorActualVoltio: '---',
    valorActualUa: '---',
    valorActualOhmio: '---'
  };
}

/**
 * Genera una matriz BGA circular calibrada al rectángulo (w x h) del componente IC.
 * Respeta esquinaGuia ('TL' | 'TR' | 'BL' | 'BR') para que A1 nazca en el punto guía blanco
 * y omite posiciones presentes en padsOmitidosSet (huecos centrales / balls ausentes).
 */
export function generarPadsMatrizBGA({
  w = 112,
  h = 112,
  filas = 8,
  cols = 8,
  margenX = 10,
  margenY = 10,
  escalaBall = 0.62,
  esquinaGuia = 'TL',
  nombreIC = 'U1401',
  padsOmitidosSet = null,
  padsExistentes = []
}) {
  const width = Math.max(16, Number(w) || 112);
  const height = Math.max(16, Number(h) || 112);
  const numFilas = Math.max(1, Math.min(30, Math.round(Number(filas) || 1)));
  const numCols = Math.max(1, Math.min(30, Math.round(Number(cols) || 1)));

  const mX = Math.max(1, Math.min(width / 2 - 1, Number(margenX) || 0));
  const mY = Math.max(1, Math.min(height / 2 - 1, Number(margenY) || 0));
  const escala = Math.max(0.25, Math.min(0.9, Number(escalaBall) || 0.62));

  const pitchX = numCols > 1 ? Math.max(2, (width - mX * 2) / (numCols - 1)) : 0;
  const pitchY = numFilas > 1 ? Math.max(2, (height - mY * 2) / (numFilas - 1)) : 0;

  let pitchRef;
  if (numCols > 1 && numFilas > 1) {
    pitchRef = Math.min(pitchX, pitchY);
  } else if (numCols > 1) {
    pitchRef = Math.min(pitchX, Math.max(4, height - mY * 2));
  } else if (numFilas > 1) {
    pitchRef = Math.min(Math.max(4, width - mX * 2), pitchY);
  } else {
    pitchRef = Math.min(Math.max(4, width - mX * 2), Math.max(4, height - mY * 2));
  }

  const ballSize = Math.max(3, Math.min(Math.min(width, height) * 0.8, pitchRef * escala));
  const halfBall = ballSize / 2;

  const etiquetasFilas = generarEtiquetasFilasBGA(numFilas);
  const omitidos = padsOmitidosSet instanceof Set
    ? new Set(Array.from(padsOmitidosSet).map(s => String(s).toUpperCase()))
    : new Set(Array.isArray(padsOmitidosSet) ? padsOmitidosSet.map(s => String(s).toUpperCase()) : []);
  const mapaExistentes = construirMapaPadsExistentes(padsExistentes);

  const desdeDerecha = esquinaGuia === 'TR' || esquinaGuia === 'BR';
  const desdeAbajo = esquinaGuia === 'BL' || esquinaGuia === 'BR';

  const pads = [];
  for (let r = 0; r < numFilas; r += 1) {
    const filaLabel = etiquetasFilas[r];
    const cy = numFilas === 1
      ? height / 2
      : (desdeAbajo ? (height - mY - r * pitchY) : (mY + r * pitchY));

    for (let c = 0; c < numCols; c += 1) {
      const id = `${filaLabel}${c + 1}`;
      if (omitidos.has(id.toUpperCase())) continue;

      const cx = numCols === 1
        ? width / 2
        : (desdeDerecha ? (width - mX - c * pitchX) : (mX + c * pitchX));

      pads.push(crearOPreservarPad({
        id,
        nombreIC,
        forma: 'circle',
        x_rel: cx - halfBall,
        y_rel: cy - halfBall,
        w: ballSize,
        h: ballSize,
        mapaExistentes
      }));
    }
  }

  return pads;
}

/**
 * Genera pines perimetrales QFN / QFP numerados en sentido antihorario desde la esquina del punto guía blanco.
 */
export function generarPadsPerimetralQFN({
  w = 112,
  h = 112,
  pinesLado = 8,
  filas = null,
  cols = null,
  margen = 8,
  margenX = null,
  margenY = null,
  anchoPad = null,
  largoPad = null,
  escalaBall = 0.62,
  esquinaGuia = 'TL',
  nombreIC = 'U1401',
  padsExistentes = []
}) {
  const width = Math.max(20, Number(w) || 112);
  const height = Math.max(20, Number(h) || 112);
  const nVert = Math.max(1, Math.min(40, Math.round(Number(filas ?? pinesLado) || 8)));
  const nHoriz = Math.max(1, Math.min(40, Math.round(Number(cols ?? pinesLado) || 8)));

  const mX = Math.max(1, Math.min(width / 2 - 2, Number(margenX ?? margen) || 6));
  const mY = Math.max(1, Math.min(height / 2 - 2, Number(margenY ?? margen) || 6));
  const escala = Math.max(0.25, Math.min(0.9, Number(escalaBall) || 0.62));

  const spanX = Math.max(4, width - mX * 2);
  const spanY = Math.max(4, height - mY * 2);
  const pitchHoriz = nHoriz > 1 ? spanX / (nHoriz - 1) : spanX;
  const pitchVert = nVert > 1 ? spanY / (nVert - 1) : spanY;

  const grosorDefault = Math.max(2.5, Math.min(pitchHoriz, pitchVert) * escala);
  const padThick = Math.max(2.5, Number(anchoPad) || grosorDefault);
  const padLen = Math.max(4, Number(largoPad) || Math.min(Math.min(width, height) * 0.16, Math.max(padThick * 1.7, 7)));

  const mapaExistentes = construirMapaPadsExistentes(padsExistentes);

  // Construimos las 4 aristas en coordenadas locales y orden antihorario según esquinaGuia
  const edgeLeftDown = () => {
    const res = [];
    for (let i = 0; i < nVert; i += 1) {
      const cy = nVert === 1 ? height / 2 : (mY + i * pitchVert);
      res.push({ x_rel: 1, y_rel: cy - padThick / 2, w: padLen, h: padThick });
    }
    return res;
  };
  const edgeBottomRight = () => {
    const res = [];
    for (let i = 0; i < nHoriz; i += 1) {
      const cx = nHoriz === 1 ? width / 2 : (mX + i * pitchHoriz);
      res.push({ x_rel: cx - padThick / 2, y_rel: height - padLen - 1, w: padThick, h: padLen });
    }
    return res;
  };
  const edgeRightUp = () => {
    const res = [];
    for (let i = 0; i < nVert; i += 1) {
      const cy = nVert === 1 ? height / 2 : (height - mY - i * pitchVert);
      res.push({ x_rel: width - padLen - 1, y_rel: cy - padThick / 2, w: padLen, h: padThick });
    }
    return res;
  };
  const edgeTopLeft = () => {
    const res = [];
    for (let i = 0; i < nHoriz; i += 1) {
      const cx = nHoriz === 1 ? width / 2 : (width - mX - i * pitchHoriz);
      res.push({ x_rel: cx - padThick / 2, y_rel: 1, w: padThick, h: padLen });
    }
    return res;
  };

  let secuencia = [];
  if (esquinaGuia === 'BL') {
    secuencia = [...edgeBottomRight(), ...edgeRightUp(), ...edgeTopLeft(), ...edgeLeftDown()];
  } else if (esquinaGuia === 'BR') {
    secuencia = [...edgeRightUp(), ...edgeTopLeft(), ...edgeLeftDown(), ...edgeBottomRight()];
  } else if (esquinaGuia === 'TR') {
    secuencia = [...edgeTopLeft(), ...edgeLeftDown(), ...edgeBottomRight(), ...edgeRightUp()];
  } else {
    secuencia = [...edgeLeftDown(), ...edgeBottomRight(), ...edgeRightUp(), ...edgeTopLeft()];
  }

  return secuencia.map((pos, idx) =>
    crearOPreservarPad({
      id: String(idx + 1),
      nombreIC,
      forma: 'rect',
      x_rel: pos.x_rel,
      y_rel: pos.y_rel,
      w: pos.w,
      h: pos.h,
      mapaExistentes
    })
  );
}

/**
 * Recalcula las posiciones de todos los pads de un IC manteniendo intactos sus netNames y mediciones.
 * Útil al cambiar parámetros en ModalGeneradorIC o al redimensionar el IC en el lienzo.
 */
export function recalcularPosicionPadsIC(comp, nuevaConfig = null) {
  if (!comp) return comp;
  const cfg = nuevaConfig || comp.bgaConfig;
  if (!cfg) return comp;

  const esquinaGuia = nuevaConfig?.esquinaGuia || comp.esquinaGuia || 'TL';
  const etiquetado = cfg.etiquetado || 'bga';
  const bgaConfig = {
    filas: Math.max(1, Math.round(Number(cfg.filas) || 8)),
    cols: Math.max(1, Math.round(Number(cfg.cols) || 8)),
    margenX: redondear2(Number(cfg.margenX ?? 10)),
    margenY: redondear2(Number(cfg.margenY ?? 10)),
    escalaBall: Number((Number(cfg.escalaBall) || 0.62).toFixed(2)),
    etiquetado,
    ...(etiquetado === 'qfn' && cfg.largoPad ? { largoPad: redondear2(Number(cfg.largoPad)) } : {}),
    ...(Array.isArray(cfg.omitidos) && cfg.omitidos.length > 0 ? { omitidos: cfg.omitidos } : {})
  };

  // Chip pequeño o con muchos pads: se calcula ampliado
  const k = Math.max(1, 40 / Math.min(comp.w, comp.h), (5 * bgaConfig.cols) / comp.w, (5 * bgaConfig.filas) / comp.h);
  const pads = etiquetado === 'qfn'
    ? generarPadsPerimetralQFN({
        w: comp.w * k,
        h: comp.h * k,
        filas: bgaConfig.filas,
        cols: bgaConfig.cols,
        margenX: bgaConfig.margenX * k,
        margenY: bgaConfig.margenY * k,
        escalaBall: bgaConfig.escalaBall,
        largoPad: cfg.largoPad ? cfg.largoPad * k : undefined,
        esquinaGuia,
        nombreIC: comp.nombre,
        padsExistentes: comp.pads
      })
    : generarPadsMatrizBGA({
        w: comp.w * k,
        h: comp.h * k,
        filas: bgaConfig.filas,
        cols: bgaConfig.cols,
        margenX: bgaConfig.margenX * k,
        margenY: bgaConfig.margenY * k,
        escalaBall: bgaConfig.escalaBall,
        esquinaGuia,
        nombreIC: comp.nombre,
        padsOmitidosSet: bgaConfig.omitidos || [],
        padsExistentes: comp.pads
      });

  return {
    ...comp,
    esquinaGuia,
    bgaConfig,
    pads: k === 1 ? pads : reducirPads(pads, k)
  };
}
