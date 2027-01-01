// utils/fpcConnectorPresets.js
// Presets físicos reales para conectores FPC B2B y FPC de Batería Híbrido en Boardview (2D y 3D).
// 100% cliente, retrocompatible con Firestore Spark.

import { redondear2, reducirPads } from './medidasDibujo';

export const FPC_CONNECTOR_PRESETS = {
  fpc_bateria_hibrido: {
    id: 'fpc_bateria_hibrido',
    label: 'FPC Batería Híbrido',
    desc: '2 lugs metálicos de potencia en extremos + N pines de señal en el centro',
    defaultPines: 8,
    minPines: 4,
    maxPines: 16
  },
  fpc_b2b: {
    id: 'fpc_b2b',
    label: 'FPC B2B Doble Fila',
    desc: 'Conector mezzanine de 2 filas simétricas con marco hueco e isla central',
    defaultPines: 20,
    minPines: 4,
    maxPines: 80
  },
  fpc_fila_simple: {
    id: 'fpc_fila_simple',
    label: 'FPC Fila Simple',
    desc: 'Pines alineados en una sola fila',
    defaultPines: 8,
    minPines: 2,
    maxPines: 40
  },
  libre: {
    id: 'libre',
    label: 'Caja Libre (1 Pin)',
    desc: 'Encapsulado básico con 1 pin inicial editable manualmente',
    defaultPines: 1,
    minPines: 1,
    maxPines: 1
  }
};

const r1 = (n) => Math.round(n * 10) / 10;

function crearPadBase({ id, netName, tipo = 'DATA', rol = null, x_rel, y_rel, w, h }) {
  const esGnd = tipo === 'GND' || netName === 'GND';
  return {
    id: String(id),
    netName,
    tipo: esGnd ? 'GND' : tipo,
    forma: 'rect',
    ...(rol ? { rol } : {}),
    x_rel: r1(x_rel),
    y_rel: r1(y_rel),
    w: r1(Math.max(2, w)),
    h: r1(Math.max(2, h)),
    valorSanoDiodo: esGnd ? '0.000' : '---',
    valorSanoVoltio: esGnd ? '0.000' : '---',
    valorSanoUa: esGnd ? '0' : '---',
    valorSanoOhmio: esGnd ? '0' : '---',
    valorActualDiodo: esGnd ? '0.000' : '---',
    valorActualVoltio: esGnd ? '0.000' : '---',
    valorActualUa: esGnd ? '0' : '---',
    valorActualOhmio: esGnd ? '0' : '---'
  };
}

/**
 * Construye un componente `Conector` listo para Boardview 2D/3D a partir de un preset real.
 */
export function construirConectorDesdePreset(opciones) {
  const { rect, tipoPreset = 'fpc_bateria_hibrido', totalPines = 8 } = opciones;
  const largo = Math.max(rect.w, rect.h);
  const corto = Math.min(rect.w, rect.h);
  const porFila = Math.ceil((Number(totalPines) || 8) / (tipoPreset === 'fpc_fila_simple' ? 1 : 2));
  const largoMinimo = tipoPreset === 'libre' ? 24 : (tipoPreset === 'fpc_bateria_hibrido' ? 45 + porFila * 6 : 8 + porFila * 5);
  const k = Math.max(1, 24 / corto, largoMinimo / largo);
  const comp = construirAmpliado({ ...opciones, rect: { ...rect, w: rect.w * k, h: rect.h * k } });
  return { ...comp, w: redondear2(rect.w), h: redondear2(rect.h), pads: k === 1 ? comp.pads : reducirPads(comp.pads, k) };
}

function construirAmpliado({
  rect,
  tipoPreset = 'fpc_bateria_hibrido',
  totalPines = 8,
  nombreSugerido = 'J?1',
  cara = 'A'
}) {
  const { w, h } = rect;
  const x = redondear2(rect.x);
  const y = redondear2(rect.y);
  const horizontal = w >= h;

  const baseComp = {
    id: `j_${Date.now()}`,
    nombre: nombreSugerido,
    tipo: 'Conector',
    subtipo: tipoPreset,
    cara: cara || 'A',
    x,
    y,
    w,
    h
  };

  if (tipoPreset === 'libre') {
    const pinSize = Math.max(6, Math.min(12, Math.round(Math.min(w, h) * 0.16)));
    return {
      ...baseComp,
      pads: [
        crearPadBase({
          id: '1',
          netName: `${nombreSugerido}_P1`,
          x_rel: 4,
          y_rel: 4,
          w: pinSize,
          h: pinSize
        })
      ]
    };
  }

  if (tipoPreset === 'fpc_bateria_hibrido') {
    const count = Math.max(4, Math.min(16, Math.round(Number(totalPines) || 8)));
    const pads = [];
    const senalesCentroSugeridas = ['BAT_ID', 'BAT_THM', 'I2C_SDA', 'I2C_SCL', 'BAT_SNS', 'BAT_DET'];

    if (horizontal) {
      const lugW = Math.max(8, Math.min(w * 0.20, w * 0.17));
      const lugH = Math.max(8, h * 0.72);
      const lugY = (h - lugH) / 2;

      pads.push(crearPadBase({
        id: '1',
        netName: 'VBAT',
        tipo: 'VBAT',
        rol: 'lug',
        x_rel: 3,
        y_rel: lugY,
        w: lugW,
        h: lugH
      }));
      pads.push(crearPadBase({
        id: '2',
        netName: 'GND',
        tipo: 'GND',
        rol: 'lug',
        x_rel: w - lugW - 3,
        y_rel: lugY,
        w: lugW,
        h: lugH
      }));

      const nCentro = count - 2;
      const bayX = lugW + 8;
      const bayW = Math.max(12, w - (lugW + 8) * 2);
      const dobleFila = nCentro >= 3;
      const cols = dobleFila ? Math.ceil(nCentro / 2) : nCentro;
      const stepX = bayW / Math.max(1, cols);
      const pinW = Math.max(3.5, Math.min(stepX * 0.62, bayW * 0.3));
      const pinH = dobleFila ? Math.max(4, h * 0.26) : Math.max(5, h * 0.48);

      for (let i = 0; i < nCentro; i += 1) {
        const fila = dobleFila ? (i < cols ? 0 : 1) : 0;
        const col = dobleFila ? (fila === 0 ? i : i - cols) : i;
        const px = bayX + col * stepX + (stepX - pinW) / 2;
        const py = dobleFila
          ? (fila === 0 ? Math.max(3, h * 0.14) : h - pinH - Math.max(3, h * 0.14))
          : (h - pinH) / 2;
        const netSug = senalesCentroSugeridas[i] || `${nombreSugerido}_P${i + 3}`;

        pads.push(crearPadBase({
          id: String(i + 3),
          netName: netSug,
          tipo: 'DATA',
          x_rel: px,
          y_rel: py,
          w: pinW,
          h: pinH
        }));
      }
    } else {
      // Orientación vertical (h > w)
      const lugH = Math.max(8, Math.min(h * 0.20, h * 0.17));
      const lugW = Math.max(8, w * 0.72);
      const lugX = (w - lugW) / 2;

      pads.push(crearPadBase({
        id: '1',
        netName: 'VBAT',
        tipo: 'VBAT',
        rol: 'lug',
        x_rel: lugX,
        y_rel: 3,
        w: lugW,
        h: lugH
      }));
      pads.push(crearPadBase({
        id: '2',
        netName: 'GND',
        tipo: 'GND',
        rol: 'lug',
        x_rel: lugX,
        y_rel: h - lugH - 3,
        w: lugW,
        h: lugH
      }));

      const nCentro = count - 2;
      const bayY = lugH + 8;
      const bayH = Math.max(12, h - (lugH + 8) * 2);
      const dobleCol = nCentro >= 3;
      const rows = dobleCol ? Math.ceil(nCentro / 2) : nCentro;
      const stepY = bayH / Math.max(1, rows);
      const pinH = Math.max(3.5, Math.min(stepY * 0.62, bayH * 0.3));
      const pinW = dobleCol ? Math.max(4, w * 0.26) : Math.max(5, w * 0.48);

      for (let i = 0; i < nCentro; i += 1) {
        const col = dobleCol ? (i < rows ? 0 : 1) : 0;
        const row = dobleCol ? (col === 0 ? i : i - rows) : i;
        const py = bayY + row * stepY + (stepY - pinH) / 2;
        const px = dobleCol
          ? (col === 0 ? Math.max(3, w * 0.14) : w - pinW - Math.max(3, w * 0.14))
          : (w - pinW) / 2;
        const netSug = senalesCentroSugeridas[i] || `${nombreSugerido}_P${i + 3}`;

        pads.push(crearPadBase({
          id: String(i + 3),
          netName: netSug,
          tipo: 'DATA',
          x_rel: px,
          y_rel: py,
          w: pinW,
          h: pinH
        }));
      }
    }

    return { ...baseComp, pads };
  }

  // FPC B2B Doble Fila o Fila Simple
  const filas = tipoPreset === 'fpc_fila_simple' ? 1 : 2;
  const count = Math.max(filas === 2 ? 4 : 2, Math.min(80, Math.round(Number(totalPines) || 20)));
  const pinesPorFila = Math.ceil(count / filas);
  const pads = [];

  if (horizontal) {
    const padSpan = Math.max(10, w - 8);
    const pasoX = padSpan / Math.max(1, pinesPorFila);
    const padW = Math.max(3, Math.min(pasoX * 0.62, 16));
    const padH = filas === 2 ? Math.max(4, h * 0.28) : Math.max(5, h * 0.60);
    const offsetX = (pasoX - padW) / 2;

    for (let i = 0; i < count; i += 1) {
      const fila = filas === 2 ? (i < pinesPorFila ? 0 : 1) : 0;
      const col = fila === 0 ? i : (i - pinesPorFila);
      const px = 4 + col * pasoX + offsetX;
      const py = filas === 2
        ? (fila === 0 ? Math.max(2, h * 0.08) : h - padH - Math.max(2, h * 0.08))
        : (h - padH) / 2;

      pads.push(crearPadBase({
        id: String(i + 1),
        netName: `${nombreSugerido}_P${i + 1}`,
        x_rel: px,
        y_rel: py,
        w: padW,
        h: padH
      }));
    }
  } else {
    const padSpan = Math.max(10, h - 8);
    const pasoY = padSpan / Math.max(1, pinesPorFila);
    const padH = Math.max(3, Math.min(pasoY * 0.62, 16));
    const padW = filas === 2 ? Math.max(4, w * 0.28) : Math.max(5, w * 0.60);
    const offsetY = (pasoY - padH) / 2;

    for (let i = 0; i < count; i += 1) {
      const col = filas === 2 ? (i < pinesPorFila ? 0 : 1) : 0;
      const row = col === 0 ? i : (i - pinesPorFila);
      const py = 4 + row * pasoY + offsetY;
      const px = filas === 2
        ? (col === 0 ? Math.max(2, w * 0.08) : w - padW - Math.max(2, w * 0.08))
        : (w - padW) / 2;

      pads.push(crearPadBase({
        id: String(i + 1),
        netName: `${nombreSugerido}_P${i + 1}`,
        x_rel: px,
        y_rel: py,
        w: padW,
        h: padH
      }));
    }
  }

  return { ...baseComp, pads };
}
