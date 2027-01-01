// utils/medidasDibujo.js
// Medidas de lo que se dibuja a mano. Con mucho zoom una pieza real mide 2 o 3 puntos de la foto: aquí se respeta
// ese tamaño en lugar de llevarlo a un mínimo fijo, que al alejar la vista se veía más grande que lo dibujado.

/** Dos decimales: alcanza con el zoom máximo (10x) y no engorda lo que se guarda. */
export const redondear2 = (v) => Math.round(v * 100) / 100;

const AL_HACER_CLIC = {
  TestPoint: [16, 16], Pin_FPC: [12, 24], Peine_FPC: [180, 44], IC: [110, 110], Conector: [120, 40]
};
const CLIC_PX = 5; // menos que esto en pantalla es un clic, no un arrastre

/** Recuadro entre dos puntos. `uniforme`: los cuatro lados iguales, creciendo desde el punto inicial. */
export function recuadroDibujo(inicio, punto, uniforme = false) {
  let w = Math.abs(punto.x - inicio.x);
  let h = Math.abs(punto.y - inicio.y);
  if (uniforme) { w = Math.max(w, h); h = w; }
  return { x: punto.x < inicio.x ? inicio.x - w : inicio.x, y: punto.y < inicio.y ? inicio.y - h : inicio.y, w, h };
}

/** Medida final al soltar: la dibujada o, si solo fue un clic, la habitual de ese tipo. */
export function medidaAlSoltar(recuadro, tipo, zoom) {
  let { w, h } = recuadro;
  const minimo = Math.min(6, CLIC_PX / zoom);
  if (w < minimo || h < minimo) {
    // Con la vista ampliada el tamaño habitual taparía media pantalla
    const [cw, ch] = AL_HACER_CLIC[tipo] || [20, 30];
    w = cw / Math.max(1, zoom);
    h = ch / Math.max(1, zoom);
  }
  return { ...recuadro, x: redondear2(recuadro.x), y: redondear2(recuadro.y), w: redondear2(w), h: redondear2(h) };
}

/**
 * Los generadores de conectores y matrices usan grosores y márgenes mínimos pensados para piezas grandes.
 * Una pieza pequeña se calcula ampliada `k` veces y se devuelve a su tamaño, así conserva las proporciones.
 */
export const reducirPads = (pads, k) => pads.map((p) => ({
  ...p, x_rel: redondear2(p.x_rel / k), y_rel: redondear2(p.y_rel / k), w: redondear2(p.w / k), h: redondear2(p.h / k)
}));

/** Radio de las esquinas de un pad: 2, o menos si el pad es pequeño, para que no parezca un óvalo. */
export const radioPad = (w, h, circular) => (circular ? Math.min(w, h) / 2 : Math.min(2, Math.min(w, h) * 0.15));
