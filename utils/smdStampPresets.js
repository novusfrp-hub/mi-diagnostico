// utils/smdStampPresets.js
// Presets físicos y constructor en 1 clic para componentes pasivos SMD de 2 pines
// (Capacitor, Resistencia, Bobina, Diodo). 100% cliente, retrocompatible con Firestore.

export const SMD_STAMP_PRESETS = {
  '01005': { label: '01005', w: 14, h: 8, padFrac: 0.34 },
  '0201': { label: '0201', w: 20, h: 11, padFrac: 0.34 },
  '0402': { label: '0402', w: 30, h: 16, padFrac: 0.33 },
  '0603': { label: '0603', w: 46, h: 24, padFrac: 0.32 },
  '0805': { label: '0805', w: 62, h: 36, padFrac: 0.30 },
  '1206': { label: '1206', w: 84, h: 46, padFrac: 0.28 }
};

export const TIPOS_SELLO_SMD = ['Capacitor', 'Resistencia', 'Bobina', 'Diodo'];

export function esTipoSelloSmd(tipo) {
  return TIPOS_SELLO_SMD.includes(tipo);
}

/**
 * Extrae las dimensiones físicas base (lado largo x lado corto + fracción de pad)
 * de un componente de 2 pines ya dibujado en la placa para calibrar el sello a la escala de la foto.
 */
export function extraerDimensionesDesdeComponente(comp) {
  if (!comp || !Array.isArray(comp.pads) || comp.pads.length !== 2) return null;
  const rawW = Math.max(8, Number(comp.w) || 20);
  const rawH = Math.max(6, Number(comp.h) || 12);
  const horizontalOrig = rawW >= rawH;
  const largo = Math.max(rawW, rawH);
  const ancho = Math.min(rawW, rawH);

  const p1 = comp.pads[0];
  const p2 = comp.pads[1];
  const avgPadLong = ((horizontalOrig ? p1.w : p1.h) + (horizontalOrig ? p2.w : p2.h)) / 2;
  const padFrac = Math.min(0.45, Math.max(0.22, avgPadLong / largo));

  return {
    w: Math.round(largo),
    h: Math.round(ancho),
    padFrac: Number(padFrac.toFixed(2)),
    rotadoInicial: !horizontalOrig
  };
}

/**
 * Calcula dimensiones y rectángulos relativos al centro (0,0) para el fantasma SVG y creación.
 */
export function calcularGeometriaSello({
  preset = '0402',
  escala = 1,
  dimsCustom = null,
  rotado90 = false
}) {
  const base = (preset === 'custom' && dimsCustom)
    ? dimsCustom
    : (SMD_STAMP_PRESETS[preset] || SMD_STAMP_PRESETS['0402']);

  const factor = Math.max(0.3, Math.min(6.0, Number(escala) || 1));
  const largo = Math.max(10, Math.round(base.w * factor));
  const ancho = Math.max(6, Math.round(base.h * factor));
  const padLong = Math.max(4, Math.round(largo * (base.padFrac || 0.33)));

  if (!rotado90) {
    return {
      w: largo,
      h: ancho,
      horizontal: true,
      pad1: { x_rel: 0, y_rel: 0, w: padLong, h: ancho },
      pad2: { x_rel: largo - padLong, y_rel: 0, w: padLong, h: ancho }
    };
  }
  return {
    w: ancho,
    h: largo,
    horizontal: false,
    pad1: { x_rel: 0, y_rel: 0, w: ancho, h: padLong },
    pad2: { x_rel: 0, y_rel: largo - padLong, w: ancho, h: padLong }
  };
}

/**
 * Genera el siguiente designador libre (ej. C1401, R1402) evitando colisiones si se borraron piezas previas.
 */
function siguienteNombreLibre(componentesExistentes, tipo, tipoAbreviaturas) {
  const prefix = tipoAbreviaturas[tipo] || 'C';
  const existentes = new Set(
    (componentesExistentes || []).map(c => String(c.nombre || '').trim().toUpperCase())
  );
  let numero = (componentesExistentes || []).filter(c => c.tipo === tipo).length + 1401;
  while (existentes.has(`${prefix}${numero}`.toUpperCase())) {
    numero += 1;
  }
  return `${prefix}${numero}`;
}

/**
 * Construye un componente SMD completo de 2 pines centrado en (xCentro, yCentro) en 1 solo clic.
 */
export function construirComponenteSelloSMD({
  xCentro,
  yCentro,
  tipo = 'Capacitor',
  cara = 'A',
  preset = '0402',
  escala = 1,
  dimsCustom = null,
  rotado90 = false,
  componentesExistentes = [],
  tipoAbreviaturas = { Capacitor: 'C', Resistencia: 'R', Diodo: 'D', Bobina: 'L' }
}) {
  const geom = calcularGeometriaSello({ preset, escala, dimsCustom, rotado90 });
  const x = Math.round(xCentro - geom.w / 2);
  const y = Math.round(yCentro - geom.h / 2);

  const nombreSugerido = siguienteNombreLibre(componentesExistentes, tipo, tipoAbreviaturas);
  const isGndDefault = tipo === 'Capacitor';
  const pad1Net = tipo === 'Diodo' ? `${nombreSugerido}_A` : `${nombreSugerido}_P1`;
  const pad2Net = isGndDefault ? 'GND' : (tipo === 'Diodo' ? `${nombreSugerido}_K` : `${nombreSugerido}_P2`);

  return {
    id: `smd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    nombre: nombreSugerido,
    tipo,
    cara: cara || 'A',
    x,
    y,
    w: geom.w,
    h: geom.h,
    pads: [
      {
        id: '1',
        netName: pad1Net,
        tipo: 'DATA',
        forma: 'rect',
        x_rel: geom.pad1.x_rel,
        y_rel: geom.pad1.y_rel,
        w: geom.pad1.w,
        h: geom.pad1.h,
        valorSanoDiodo: '---',
        valorSanoVoltio: '---',
        valorSanoUa: '---',
        valorSanoOhmio: '---',
        valorActualDiodo: '---',
        valorActualVoltio: '---',
        valorActualUa: '---',
        valorActualOhmio: '---'
      },
      {
        id: '2',
        netName: pad2Net,
        tipo: isGndDefault ? 'GND' : 'DATA',
        forma: 'rect',
        x_rel: geom.pad2.x_rel,
        y_rel: geom.pad2.y_rel,
        w: geom.pad2.w,
        h: geom.pad2.h,
        valorSanoDiodo: isGndDefault ? '0.000' : '---',
        valorSanoVoltio: isGndDefault ? '0.000' : '---',
        valorSanoUa: isGndDefault ? '0' : '---',
        valorSanoOhmio: isGndDefault ? '0' : '---',
        valorActualDiodo: isGndDefault ? '0.000' : '---',
        valorActualVoltio: isGndDefault ? '0.000' : '---',
        valorActualUa: isGndDefault ? '0' : '---',
        valorActualOhmio: isGndDefault ? '0' : '---'
      }
    ]
  };
}
