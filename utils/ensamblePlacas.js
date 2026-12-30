// utils/ensamblePlacas.js
// Reconoce qué planos de un PDF son caras de la misma placa y cuál es una placa montada encima.
// Trabaja solo con contornos: no depende del lector de PDF ni del navegador.
//
// Datos que se guardan en el sector, dentro de `ensamble` (todo opcional; sin él, el sector funciona como siempre):
//   ejeB:      la Cara B está dibujada vista por detrás. Un punto x de una cara es ejeB - x en la otra.
//   agujeros:  [{ x, y, d }] agujeros de la placa, vistos desde la Cara A como el contorno
//   franja:    { nombre, cara, puntos } separador entre placas, en coordenadas de su cara
//   montadaEn: { sector, cara, k, dx, dy } esta placa va encima de esa cara: x' = x * k + dx

import { marcoDe } from './planoPdfGeometria';

const CELDAS = 90;

export const reflejar = (puntos, eje) => puntos.map((p) => ({ ...p, x: eje - p.x }));

export function cajaDe(puntos) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  puntos.forEach(({ x, y }) => {
    if (x < x1) x1 = x;
    if (x > x2) x2 = x;
    if (y < y1) y1 = y;
    if (y > y2) y2 = y;
  });
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export function puntoDentro(x, y, puntos) {
  let dentro = false;
  for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i++) {
    const a = puntos[i];
    const b = puntos[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

/** Superficie de cada figura y de la parte común, contada en una rejilla. */
function solape(a, b) {
  const c = cajaDe([...a, ...b]);
  let soloA = 0, soloB = 0, ambos = 0;
  for (let i = 0; i < CELDAS; i++) {
    for (let j = 0; j < CELDAS; j++) {
      const x = c.x + ((i + 0.5) * c.w) / CELDAS;
      const y = c.y + ((j + 0.5) * c.h) / CELDAS;
      const enA = puntoDentro(x, y, a);
      const enB = puntoDentro(x, y, b);
      if (enA && enB) ambos++;
      else if (enA) soloA++;
      else if (enB) soloB++;
    }
  }
  return { ambos, soloA, soloB };
}

/** Lleva los puntos de una caja a otra con la misma escala en los dos ejes, centrados. */
function ajuste(desde, hasta) {
  const k = (hasta.w / desde.w + hasta.h / desde.h) / 2;
  return {
    k,
    dx: hasta.x + hasta.w / 2 - (desde.x + desde.w / 2) * k,
    dy: hasta.y + hasta.h / 2 - (desde.y + desde.h / 2) * k
  };
}
const llevar = (puntos, { k, dx, dy }) => puntos.map((p) => ({ x: p.x * k + dx, y: p.y * k + dy }));
const mismaProporcion = (a, b, margen) => Math.abs((a.w / a.h) / (b.w / b.h) - 1) <= margen;
const redondo = (n) => Math.round(n * 100) / 100;

const ejeDe = (contorno) => {
  const c = cajaDe(contorno);
  return Math.round(c.x * 2 + c.w);
};

/**
 * Sin contorno en el plano: los agujeros de la placa son los mismos en las dos caras.
 * Se busca el desplazamiento que hace coincidir más agujeros al voltear una.
 */
function ajustePorAgujeros(a, b) {
  const k = a.escala / b.escala;
  const eje = ejeDe(a.outline);
  const fijos = (a.guias || []).map((g) => ({ ...g, x: eje - g.x }));
  const otros = (b.guias || []).map((g) => ({ x: g.x * k, y: g.y * k, d: g.d * k }));
  const tol = cajaDe(a.outline).w * 0.003;
  let mejor = null;
  fijos.forEach((f) => otros.forEach((o) => {
    const dx = f.x - o.x;
    const dy = f.y - o.y;
    const pares = otros.map((p) => [p, fijos.find((q) => Math.hypot(p.x + dx - q.x, p.y + dy - q.y) < tol)]).filter(([, q]) => q);
    if (pares.length > (mejor?.length || 0)) mejor = pares;
  }));
  if (!mejor || mejor.length < 4 || mejor.length < Math.min(fijos.length, otros.length) * 0.5) return null;
  const media = (campo) => mejor.reduce((s, [p, q]) => s + q[campo] - p[campo], 0) / mejor.length;
  const agujeros = mejor.map(([, q]) => ({ x: Math.round(eje - q.x), y: Math.round(q.y), d: Math.round(q.d) }));
  return { k, dx: media('x'), dy: media('y'), agujeros };
}

/** ¿Son dos caras de la misma placa? Sus contornos coinciden al voltear una y casi no repiten piezas. */
function ajusteComoCaraB(planoA, planoB) {
  const a = planoA.placa;
  const b = planoB.placa;
  if (a.sinContorno && b.sinContorno) return ajustePorAgujeros(a, b);
  if (a.sinContorno || b.sinContorno || a.outline.length < 4 || b.outline.length < 4) return null;
  const caraB = reflejar(a.outline, ejeDe(a.outline));
  if (!mismaProporcion(cajaDe(caraB), cajaDe(b.outline), 0.02)) return null;
  const nombresA = new Set(a.componentes.map((c) => c.nombre));
  const repetidas = b.componentes.filter((c) => nombresA.has(c.nombre)).length;
  if (repetidas > Math.min(a.componentes.length, b.componentes.length) * 0.1) return null;
  const mapa = ajuste(cajaDe(b.outline), cajaDe(caraB));
  const s = solape(caraB, llevar(b.outline, mapa));
  return s.ambos / (s.ambos + s.soloA + s.soloB) >= 0.96 ? mapa : null;
}

function moverPieza(c, { k, dx, dy }) {
  const igual = Math.abs(k - 1) < 0.002;
  const medida = (n) => (igual ? n : Math.round(n * k * 10) / 10);
  return {
    ...c,
    cara: 'B',
    x: Math.round(c.x * k + dx),
    y: Math.round(c.y * k + dy),
    w: medida(c.w),
    h: medida(c.h),
    pads: c.pads.map((p) => ({ ...p, x_rel: medida(p.x_rel), y_rel: medida(p.y_rel), w: medida(p.w), h: medida(p.h) }))
  };
}

/**
 * La Cara A pasa a ser la B y al revés. Hacerlo dos veces deja todo como estaba.
 * Recibe y devuelve { componentes, contorno, rutasRedes, ensamble }; no toca nada más de las piezas.
 */
export function intercambiarCaras({ componentes, contorno, rutasRedes, ensamble }) {
  const otra = (cara) => (cara === 'B' ? 'A' : 'B');
  const nuevo = ensamble && {
    ...ensamble,
    ...(ensamble.franja ? { franja: { ...ensamble.franja, cara: otra(ensamble.franja.cara) } } : {}),
    ...(ensamble.agujeros && ensamble.ejeB ? { agujeros: reflejar(ensamble.agujeros, ensamble.ejeB) } : {})
  };
  return {
    componentes: componentes.map((c) => ({ ...c, cara: otra(c.cara) })),
    // El contorno se guarda visto desde la Cara A
    contorno: ensamble?.ejeB ? reflejar(contorno || [], ensamble.ejeB) : (contorno || []),
    // Las pistas se guardan por cara: "A__VBAT"
    rutasRedes: Object.fromEntries(Object.entries(rutasRedes || {}).map(([clave, ruta]) => (
      [/^[AB]__/.test(clave) ? otra(clave[0]) + clave.slice(1) : clave, ruta]
    ))),
    ensamble: nuevo
  };
}

/** Si sus caras se intercambian, la placa que va montada encima sigue sobre el mismo lado. */
export const conMontajeVolteado = (ensamble) => ({
  ...ensamble,
  montadaEn: { ...ensamble.montadaEn, cara: ensamble.montadaEn.cara === 'B' ? 'A' : 'B' }
});

/** Un plano suelto como placa de una sola cara. */
export function partesPorPagina(planos) {
  return planos.map(({ pagina, placa }) => ({
    id: `p${pagina}`,
    titulo: `Pág. ${pagina}`,
    paginas: [pagina],
    placa: {
      ...placa,
      ensamble: {
        ...(placa.outline.length > 3 ? { ejeB: ejeDe(placa.outline) } : {}),
        ...(placa.franja ? { franja: { ...placa.franja, cara: 'A' } } : {})
      }
    }
  }));
}

/** El borde provisional debe abarcar las piezas de las dos caras. */
function rodearDosCaras(placa) {
  const eje = placa.ensamble.ejeB;
  const contorno = marcoDe([
    ...placa.contorno,
    ...placa.componentes.filter((c) => c.cara === 'B').flatMap((c) => [{ x: eje - c.x, y: c.y }, { x: eje - c.x - c.w, y: c.y + c.h }])
  ], 0);
  placa.contorno = contorno;
  // La Cara B se ve en espejo respecto al centro del borde
  const nuevo = ejeDe(contorno);
  placa.ensamble.ejeB = nuevo;
  placa.componentes = placa.componentes.map((c) => (c.cara === 'B' ? { ...c, x: c.x + nuevo - eje } : c));
}

/**
 * Junta los planos que forman una misma placa. Devuelve partes:
 * { id, titulo, paginas, placa, sobre?: id de la parte que la sostiene }.
 * Solo une cuando los contornos encajan; lo demás queda como un plano por página.
 * La Cara A es la que mira al técnico: la que lleva la franja. Sin franja no se sabe, y es la primera página.
 * En una parte de dos caras, `paginas` va en orden [Cara A, Cara B].
 */
export function juntarPlanos(planos) {
  const sueltas = partesPorPagina(planos);
  const usadas = new Set();
  const partes = [];

  planos.forEach((plano, i) => {
    if (usadas.has(i)) return;
    let j = -1;
    let mapa = null;
    for (let n = i + 1; n < planos.length && !mapa; n++) {
      if (usadas.has(n)) continue;
      mapa = ajusteComoCaraB(plano, planos[n]);
      if (mapa) j = n;
    }
    if (!mapa) { partes.push(sueltas[i]); return; }
    usadas.add(j);
    const otra = planos[j];
    const franja = otra.placa.franja
      ? { nombre: otra.placa.franja.nombre, cara: 'B', puntos: llevar(otra.placa.franja.puntos, mapa).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })) }
      : (plano.placa.franja ? { ...plano.placa.franja, cara: 'A' } : null);
    const unida = {
      componentes: [...plano.placa.componentes, ...otra.placa.componentes.map((c) => moverPieza(c, mapa))],
      contorno: plano.placa.outline,
      rutasRedes: plano.placa.rutasRedes,
      ensamble: { ejeB: ejeDe(plano.placa.outline), ...(franja ? { franja } : {}), ...(mapa.agujeros ? { agujeros: mapa.agujeros } : {}) }
    };
    if (plano.placa.sinContorno) rodearDosCaras(unida);
    const voltear = franja?.cara === 'B';
    const { componentes, contorno, rutasRedes, ensamble } = voltear ? intercambiarCaras(unida) : unida;
    partes.push({
      id: `p${plano.pagina}-${otra.pagina}`,
      titulo: `Págs. ${plano.pagina} y ${otra.pagina}`,
      paginas: voltear ? [otra.pagina, plano.pagina] : [plano.pagina, otra.pagina],
      placa: {
        ...plano.placa,
        componentes,
        outline: contorno,
        rutasRedes,
        ensamble
      }
    });
  });

  // Placa montada: su contorno ocupa el mismo hueco que la franja separadora y la cubre
  partes.forEach((base) => {
    const franja = base.placa.ensamble.franja;
    if (!franja) return;
    const candidata = partes.find((p) => {
      if (p === base || p.sobre || p.paginas.length > 1 || p.placa.outline.length < 4) return false;
      const hueco = cajaDe(franja.puntos);
      const propia = cajaDe(p.placa.outline);
      if (!mismaProporcion(propia, hueco, 0.06)) return false;
      const s = solape(franja.puntos, llevar(p.placa.outline, ajuste(propia, hueco)));
      return s.ambos / (s.ambos + s.soloA) >= 0.93;
    });
    if (!candidata) return;
    const { k, dx, dy } = ajuste(cajaDe(candidata.placa.outline), cajaDe(franja.puntos));
    candidata.sobre = base.id;
    candidata.titulo = `Superior · pág. ${candidata.paginas[0]}`;
    candidata.placa = {
      ...candidata.placa,
      ensamble: { ...candidata.placa.ensamble, montadaEn: { cara: franja.cara, k: Math.round(k * 1e5) / 1e5, dx: redondo(dx), dy: redondo(dy) } }
    };
    base.titulo = `Principal · ${base.paginas.length > 1 ? `págs. ${[...base.paginas].sort((a, b) => a - b).join(' y ')}` : `pág. ${base.paginas[0]}`}`;
  });
  return partes;
}
