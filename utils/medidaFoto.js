// utils/medidaFoto.js
// Las piezas se ubican por los píxeles de la foto. Al cambiarla, la placa conserva su medida y la foto nueva
// se dibuja a ese tamaño: así las piezas no se mueven. Se guarda en ensamble.medidaFoto = { A: { w, h }, B: { w, h } },
// solo cuando la foto mide otra cosa.

const TOLERANCIA = 0.015;

/** Con qué medida se dibuja una foto `nueva` donde había una placa de medida `previa`. */
export function ajustarMedida(previa, nueva) {
  if (!previa) return { medida: nueva, otraForma: false };
  const otraForma = Math.abs((nueva.w / nueva.h) / (previa.w / previa.h) - 1) > TOLERANCIA;
  return { medida: otraForma ? { w: previa.w, h: Math.round((previa.w * nueva.h) / nueva.w) } : previa, otraForma };
}

/** ensamble con la medida de una cara puesta o quitada (medida = null). Devuelve null si queda vacío. */
export function conMedidaFoto(ensamble, cara, medida) {
  const { medidaFoto, ...resto } = ensamble || {};
  const { [cara]: _anterior, ...otras } = medidaFoto || {};
  const medidas = medida ? { ...otras, [cara]: { w: medida.w, h: medida.h } } : otras;
  const nuevo = Object.keys(medidas).length > 0 ? { ...resto, medidaFoto: medidas } : resto;
  return Object.keys(nuevo).length > 0 ? nuevo : null;
}

/** Las medidas cambian de cara cuando la placa intercambia las suyas. */
export const voltearMedidas = ({ A, B }) => ({ ...(B ? { A: B } : {}), ...(A ? { B: A } : {}) });
