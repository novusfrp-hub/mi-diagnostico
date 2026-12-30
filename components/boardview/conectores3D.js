// components/boardview/conectores3D.js
// Conectores del visor 3D. La carcasa se coloca según los pads (utils/formaConector.js): entre las dos filas,
// hacia un lado de la fila única o solo como base baja. Cada pin sube por la carcasa con su propio contacto.

import * as THREE from 'three';
import { formaConector } from '../../utils/formaConector';

const BASE = 0x1f2530;
const PARED = 0x3b4454;
const TAPA = 0x566176;
const METAL = 0x8b95a7;
const BORDE = 0x64748b;
const LADO_MINIMO = 0.22; // por debajo, un pad casi no se ve

/** Ancho y fondo 3D del pad. El mínimo visible nunca invade el pin de al lado: así una fila fina no se vuelve una franja. */
export function medidasPadConector(pad, forma, escala) {
  const maximo = forma.paso * escala * 0.62;
  const lado = (real, alLargo) => Math.max(real * escala, alLargo ? Math.min(LADO_MINIMO, maximo) : LADO_MINIMO);
  return { w: lado(pad.w, forma.eje === 'x'), h: lado(pad.h, forma.eje === 'y') };
}

/**
 * Añade a la escena la carcasa de un conector y devuelve su forma y los contactos que hay que instanciar:
 * [{ comp, pad, capa, posicion: [x, y, z], tamano: [x, y, z] }]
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
    const pared = Math.max(0.1, fondo * 0.2);
    const v = fondo / 2 - pared / 2;
    relativo(0, 0, largo, fondo, 0, 0.14, BASE);
    [-1, 1].forEach((s) => {
      relativo(0, s * v, largo, pared, 0, alto, PARED);
      if (forma.puntas.length === 0) relativo(s * (largo / 2 - pared / 2), 0, pared, fondo - pared * 2, 0, alto, PARED);
    });
    if (!forma.conInterior && fondo > pared * 4.5) {
      relativo(0, 0, Math.max(0.2, largo - pared * 4), fondo * 0.22, 0, alto * 0.8, PARED);
    }
    const medio = enX ? cz : cx;
    // Extremos metálicos: un tramo vertical que une las dos filas y un brazo hacia cada una, como una C
    const enBrazo = new Set(forma.puntas.flatMap((p) => [...p.brazos, p.centro]).filter(Boolean));
    forma.puntas.forEach(({ lado, brazos, centro, a, b1, b2 }) => {
      const origen = enX ? comp.x : comp.y;
      const cruzado = enX ? comp.y : comp.x;
      const [aLargo, aAncho] = enX ? [a3dX, a3dZ] : [a3dZ, a3dX];
      const [u0, v0] = enX ? [cx, cz] : [cz, cx];
      const signo = Math.sign(aLargo(1) - aLargo(0)) * lado; // hacia fuera, ya en 3D
      const [v1, v2] = [aAncho(cruzado + b1) - v0, aAncho(cruzado + b2) - v0];
      const alta = Math.abs(v2 - v1);
      const grueso = Math.max(pared, centro ? (enX ? centro.w : centro.h) * escala : 0);
      const fuera = aLargo(origen + a) - u0 + (brazos.length > 0 ? 0 : signo * grueso * 1.6);
      relativo(fuera - (signo * grueso) / 2, (v1 + v2) / 2, grueso, alta, 0, alto, METAL);
      if (brazos.length === 0) {
        [v1, v2].forEach((v, i) => relativo(fuera - signo * grueso * 1.2, v + Math.sign(i ? v1 - v2 : v2 - v1) * (pared / 2), grueso * 0.8, pared, 0, alto, METAL));
      }
      [...brazos, centro].filter(Boolean).forEach((pad) => contactos.push({
        comp,
        pad,
        capa,
        posicion: [a3dX(comp.x + pad.x_rel + pad.w / 2), dir * (suelo + (alto + 0.05) / 2), a3dZ(comp.y + pad.y_rel + pad.h / 2)],
        tamano: [pad.w * escala, alto + 0.05, pad.h * escala]
      }));
    });
    forma.filas.flat().filter((pad) => !enBrazo.has(pad)).forEach((pad) => {
      const centro = enX ? a3dZ(comp.y + pad.y_rel + pad.h / 2) : a3dX(comp.x + pad.x_rel + pad.w / 2);
      contacto(pad, Math.sign(centro - medio) * v, pared + 0.08, alto + 0.05);
    });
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
