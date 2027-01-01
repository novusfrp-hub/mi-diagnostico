// utils/disposicionCaras.js
// Coloca en un mismo plano 2D todas las caras de una placa: Cara A, Cara B a su lado y la placa montada debajo.
// Cada cara conserva sus coordenadas; aquí solo se calcula dónde y a qué escala se dibuja respecto a la activa.
import { cajaDe, reflejar } from './ensamblePlacas';

const SEPARACION = 0.07; // hueco entre caras, respecto a la más ancha

/** Superficie que ocupa una cara: su foto, su contorno o, si no hay, sus piezas. */
function cajaCara({ foto, contorno, componentes }) {
  if (foto) return { x: 0, y: 0, w: foto.w, h: foto.h };
  if (contorno.length > 2) return cajaDe(contorno);
  if (componentes.length === 0) return null;
  return cajaDe(componentes.flatMap((c) => [{ x: c.x, y: c.y }, { x: c.x + c.w, y: c.y + c.h }]));
}

/**
 * Caras con contenido de una placa.
 * placa: { clave, nombre, componentes, contorno, ensamble, fotoA, fotoB, ancho }
 * tamanos: { [url]: { w, h } } medidas ya conocidas de las fotos.
 */
export function carasDePlaca(placa, tamanos, montada = false) {
  const eje = placa.ensamble?.ejeB || 0;
  return ['A', 'B'].map((cara) => {
    const url = (cara === 'A' ? placa.fotoA : placa.fotoB) || '';
    const componentes = placa.componentes.filter((c) => (c.cara || 'A') === cara);
    if (componentes.length === 0 && !url) return null;
    const contorno = cara === 'B' && eje ? reflejar(placa.contorno, eje) : placa.contorno;
    const foto = url && tamanos[url] ? { url, ...(placa.ensamble?.medidaFoto?.[cara] || tamanos[url]) } : null;
    const caja = cajaCara({ foto, contorno, componentes });
    if (!caja || !(caja.w > 0) || !(caja.h > 0)) return null;
    return {
      id: `${placa.clave}|${cara}`,
      placa: placa.clave,
      cara,
      montada,
      titulo: montada ? `${placa.nombre}${cara === 'B' ? ' · Cara B' : ''}` : `Cara ${cara}`,
      componentes,
      contorno,
      foto,
      franja: placa.ensamble?.franja?.cara === cara ? placa.ensamble.franja : null,
      ensamble: placa.ensamble || null,
      ancho: placa.ancho,
      caja
    };
  }).filter(Boolean);
}

/** Da a cada cara su sitio: punto local (px, py) -> (px * k + x, py * k + y). */
export function disponerCaras(principales, montadas, montaje) {
  const referencia = principales[0];
  if (!referencia) return [];
  // Las fotos de cada lado pueden tener distinta resolución: se igualan en altura
  const escala = (c) => (c.foto && c !== referencia ? referencia.caja.h / c.caja.h : 1);
  const hueco = Math.max(...principales.map((c) => c.caja.w * escala(c))) * SEPARACION;
  let x = 0;
  let abajo = 0;
  const fila = principales.map((c) => {
    const k = escala(c);
    const puesta = { ...c, k, x: x - c.caja.x * k, y: -c.caja.y * k, hueco };
    x += c.caja.w * k + hueco;
    abajo = Math.max(abajo, c.caja.h * k);
    return puesta;
  });
  // La placa montada va debajo de la cara que la sostiene, alineada con el sitio que ocupa
  const base = fila.find((c) => c.cara === montaje?.cara) || fila[0];
  const k = (montaje?.k || 1) * base.k;
  let xMontada = base.x + (montaje?.dx || 0) * base.k;
  const debajo = montadas.map((c) => {
    const puesta = { ...c, k, x: xMontada, y: abajo + hueco - c.caja.y * k, hueco };
    xMontada += c.caja.w * k + hueco;
    return puesta;
  });
  return [...fila, ...debajo];
}

/** Paso de una cara a las coordenadas de otra: x' = x * k + dx. */
export function pasoEntreCaras(desde, hacia) {
  return { k: desde.k / hacia.k, dx: (desde.x - hacia.x) / hacia.k, dy: (desde.y - hacia.y) / hacia.k };
}

/** Rectángulo que abarca todas las caras, en coordenadas de la activa. */
export function cajaConjunto(caras, activa) {
  return cajaDe(caras.flatMap((c) => {
    const { k, dx, dy } = pasoEntreCaras(c, activa);
    const titulo = c.hueco * 0.6 / c.k;
    return [
      { x: c.caja.x * k + dx, y: (c.caja.y - titulo) * k + dy },
      { x: (c.caja.x + c.caja.w) * k + dx, y: (c.caja.y + c.caja.h) * k + dy }
    ];
  }));
}

/** Pieza y pad bajo un punto. Si se solapan, gana la más pequeña. */
export function piezaEn(componentes, x, y, margen) {
  let mejor = null;
  const probar = (comp, pad, cx, cy, w, h) => {
    if (x < cx - margen || x > cx + w + margen || y < cy - margen || y > cy + h + margen) return;
    const peso = w * h * (pad ? 1 : 4); // a igual tamaño, el pad manda sobre el cuerpo
    if (!mejor || peso < mejor.peso) mejor = { comp, pad, peso };
  };
  componentes.forEach((c) => {
    probar(c, null, c.x, c.y, c.w, c.h);
    c.pads.forEach((p) => probar(c, p, c.x + p.x_rel, c.y + p.y_rel, p.w, p.h));
  });
  return mejor;
}
