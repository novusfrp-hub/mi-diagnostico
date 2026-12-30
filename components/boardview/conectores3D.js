// components/boardview/conectores3D.js
// Conectores del visor 3D. La carcasa se coloca según los pads (utils/formaConector.js): entre las dos filas,
// hacia un lado de la fila única o solo como base baja. Cada pin sube por la carcasa con su propio contacto.

import * as THREE from 'three';
import { formaConector } from '../../utils/formaConector';

const BASE = 0x14171c;
const PARED = 0x414856;
const ISLA = 0x3f4654;
const TAPA = 0x566176;
export const METAL = 0xd2cfc4; // grapas: plateado mate
const BORDE = 0x64748b;
const LADO_MINIMO = 0.22; // por debajo, un pad casi no se ve

/** Ancho y fondo 3D del pad. El mínimo visible nunca invade el pin de al lado: así una fila fina no se vuelve una franja. */
export function medidasPadConector(pad, forma, escala) {
  const maximo = forma.paso * escala * 0.62;
  const lado = (real, alLargo) => Math.max(real * escala, alLargo ? Math.min(LADO_MINIMO, maximo) : LADO_MINIMO);
  return { w: lado(pad.w, forma.eje === 'x'), h: lado(pad.h, forma.eje === 'y') };
}

/**
 * Conector placa a placa: bandeja negra hundida, isla en el centro y, por pin, un contacto en la pared y otro en la
 * isla (la soldadura asoma por fuera). Los extremos son una grapa metálica en C o, en los de batería, cuatro esquinas.
 */
function dibujarDosFilas({ forma, comp, capa, contactos, relativo, cx, cz, largo, alto, enX }) {
  const { dir, grosor, escala, x: a3dX, z: a3dZ } = capa;
  const suelo = grosor / 2;
  const total = forma.anchoTotal * escala;
  const media = total / 2 - forma.largoPad * escala * 0.4; // el resto del pad queda a la vista por fuera
  const pared = media * 0.2;
  const isla = media * 0.36;
  const altoIsla = alto * 0.85;
  const [aLargo, aAncho] = enX ? [a3dX, a3dZ] : [a3dZ, a3dX];
  const [u0, v0] = enX ? [cx, cz] : [cz, cx];
  const [origen, cruzado] = enX ? [comp.x, comp.y] : [comp.y, comp.x];
  const uDe = (pad) => aLargo(origen + (enX ? pad.x_rel + pad.w / 2 : pad.y_rel + pad.h / 2)) - u0;
  const vDe = (pad) => aAncho(cruzado + (enX ? pad.y_rel + pad.h / 2 : pad.x_rel + pad.w / 2)) - v0;
  const largoDe = (pad) => (enX ? pad.w : pad.h) * escala;
  const pieza = (pad, u, v, lu, lv, h, metal = false) => contactos.push({
    comp,
    pad,
    capa,
    metal,
    posicion: [cx + (enX ? u : v), dir * (suelo + h / 2), cz + (enX ? v : u)],
    tamano: enX ? [lu, h, lv] : [lv, h, lu]
  });

  const sentido = Math.sign(aLargo(1) - aLargo(0));
  const enPunta = new Set(forma.puntas.flatMap((p) => [...p.brazos, ...p.centros]));
  const pines = forma.filas.flat().filter((pad) => !enPunta.has(pad));
  const extremo = Math.max(...pines.map((pad) => Math.abs(uDe(pad)) + largoDe(pad) / 2));

  let fin = largo / 2;
  forma.puntas.forEach(({ lado, brazos, centros, a }) => {
    const s = sentido * lado;
    const grapa = pared * 1.5;
    const borde = brazos.length > 0 ? Math.abs(aLargo(origen + a) - u0) : largo / 2 + grapa * 1.6;
    fin = Math.max(fin, borde - grapa * 0.5);
    const dentro = brazos.length > 0
      ? Math.max(extremo + pared * 0.5, Math.min(...brazos.map((pad) => Math.abs(uDe(pad)) - largoDe(pad) / 2)))
      : extremo + pared * 0.3;
    const largoBrazo = Math.max(grapa, borde - dentro);
    const brazoEn = (v) => brazos.find((pad) => Math.sign(vDe(pad)) === Math.sign(v)) || null;
    const altoGrapa = alto * 1.12;
    const metal = (pad, u, v, lu, lv) => (pad ? pieza(pad, u, v, lu, lv, altoGrapa, true) : relativo(u, v, lu, lv, 0, altoGrapa, METAL));

    if (centros.length > 1) {
      // Batería: cada esquina es una tira y su bloque lateral, separados del de abajo
      [-1, 1].forEach((k) => metal(brazoEn(k), s * (borde - largoBrazo / 2), k * (media - pared * 0.4), largoBrazo, pared * 0.8));
      centros.forEach((pad) => pieza(pad, s * (borde - grapa / 2), vDe(pad), grapa, (enX ? pad.h : pad.w) * escala, alto * 1.04));
      return;
    }
    metal(centros[0] || brazos[0], s * (borde - grapa / 2), 0, grapa, media * 2);
    [-1, 1].forEach((k) => metal(brazoEn(k), s * (borde - grapa - (largoBrazo - grapa) / 2), k * (media - grapa / 2), Math.max(0.02, largoBrazo - grapa), grapa));
  });

  const largoTotal = fin * 2;
  relativo(0, 0, largoTotal, media * 2, 0, alto * 0.22, BASE);
  [-1, 1].forEach((k) => {
    relativo(0, k * (media - pared / 2), largoTotal, pared, 0, alto, PARED);
    relativo(k * (fin - pared / 2), 0, pared, media * 2 - pared * 2, 0, alto, PARED);
  });
  if (!forma.conInterior) {
    const medioIsla = Math.min(extremo + pared * 0.8, fin - pared * 2.4);
    relativo(0, 0, medioIsla * 2, isla * 2, 0, altoIsla, ISLA);
    if (forma.puntas.some((p) => p.centros.length > 1)) { // la isla de la batería termina en forma de H
      [-1, 1].forEach((k) => relativo(k * medioIsla, 0, pared * 0.9, isla * 3, 0, altoIsla, ISLA));
    }
  }

  pines.forEach((pad) => {
    const k = Math.sign(vDe(pad));
    const m = medidasPadConector(pad, forma, escala);
    const ancho = (enX ? m.w : m.h) * 0.8;
    pieza(pad, uDe(pad), k * (media - pared * 0.95), ancho, pared * 1.1, alto * 1.06);
    if (!forma.conInterior) pieza(pad, uDe(pad), k * isla, ancho, pared * 0.9, altoIsla * 1.08);
  });
}

/**
 * Añade a la escena la carcasa de un conector y devuelve su forma y los contactos que hay que instanciar:
 * [{ comp, pad, capa, posicion: [x, y, z], tamano: [x, y, z], metal }]. Con `metal`, la pieza es plateada en reposo.
 */
export function agregarConector3D({ scene, disposables, getMat, comp, capa, soloPads }) {
  const forma = formaConector(comp);
  const { dir, grosor, escala, x: a3dX, z: a3dZ } = capa;
  const suelo = grosor / 2;
  const enX = forma.eje === 'x';
  const contactos = [];

  const bloque = (cx, cz, w, d, desde, alto, color) => {
    const geo = new THREE.BoxGeometry(w, alto, d);
    const malla = new THREE.Mesh(geo, getMat(color));
    malla.position.set(cx, dir * (suelo + desde + alto / 2), cz);
    scene.add(malla);
    disposables.push(geo);
  };
  const contorno = (caja, alto) => {
    const [x1, x2] = [a3dX(comp.x + caja.x), a3dX(comp.x + caja.x + caja.w)];
    const [z1, z2] = [a3dZ(comp.y + caja.y), a3dZ(comp.y + caja.y + caja.h)];
    const y = dir * (suelo + alto);
    const geo = new THREE.BufferGeometry().setFromPoints([[x1, z1], [x2, z1], [x2, z2], [x1, z2]].map(([x, z]) => new THREE.Vector3(x, y, z)));
    const mat = new THREE.LineBasicMaterial({ color: BORDE });
    scene.add(new THREE.LineLoop(geo, mat));
    disposables.push(geo, mat);
  };

  const { cuerpo } = forma;
  if (soloPads) {
    contorno({ x: 0, y: 0, w: comp.w, h: comp.h }, 0.06);
    return { forma, contactos };
  }

  const cx = a3dX(comp.x + cuerpo.x + cuerpo.w / 2);
  const cz = a3dZ(comp.y + cuerpo.y + cuerpo.h / 2);
  const w = cuerpo.w * escala;
  const d = cuerpo.h * escala;

  if (forma.tipo === 'suelto') {
    bloque(cx, cz, w, d, 0, 0.12, BASE);
    contorno(cuerpo, 0.13);
    return { forma, contactos };
  }

  const largo = enX ? w : d;
  const fondo = enX ? d : w;
  const alto = Math.max(0.3, Math.min(1, fondo * 0.3));
  // Bloque colocado por su distancia al centro, a lo largo (u) y a lo ancho (v) del conector
  const relativo = (u, v, lu, lv, desde, h, color) => (enX
    ? bloque(cx + u, cz + v, lu, lv, desde, h, color)
    : bloque(cx + v, cz + u, lv, lu, desde, h, color));
  const contacto = (pad, v, fondoContacto, altoContacto) => {
    const m = medidasPadConector(pad, forma, escala);
    const px = a3dX(comp.x + pad.x_rel + pad.w / 2);
    const pz = a3dZ(comp.y + pad.y_rel + pad.h / 2);
    contactos.push({
      comp,
      pad,
      capa,
      posicion: [enX ? px : cx + v, dir * (suelo + altoContacto / 2), enX ? cz + v : pz],
      tamano: enX ? [m.w * 0.86, altoContacto, fondoContacto] : [fondoContacto, altoContacto, m.h * 0.86]
    });
  };

  if (forma.tipo === 'dos_filas') {
    dibujarDosFilas({ forma, comp, capa, contactos, relativo, cx, cz, largo, alto, enX });
    return { forma, contactos };
  }

  // Una fila: los contactos entran por el frente y la palanca que sujeta el cable va detrás
  const frenteEnUnidades = forma.haciaMas ? 0 : 1;
  const frente = enX
    ? a3dZ(comp.y + cuerpo.y + cuerpo.h * frenteEnUnidades) - cz
    : a3dX(comp.x + cuerpo.x + cuerpo.w * frenteEnUnidades) - cx;
  const lado = Math.sign(frente);
  relativo(0, 0, largo, fondo, 0, alto, PARED);
  relativo(0, -lado * fondo * 0.28, largo, fondo * 0.4, alto, 0.12, TAPA);
  const entrada = fondo * 0.4;
  forma.filas[0].forEach((pad) => contacto(pad, lado * (fondo / 2 - entrada / 2 + 0.04), entrada, alto + 0.05));
  return { forma, contactos };
}
