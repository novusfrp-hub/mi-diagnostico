// utils/esquemaRedes.js
// Lee un esquema hecho con OrCAD (el que usa Xiaomi) o de Samsung (esquemaRedesSamsung.js) y dice a qué línea va cada pin de cada pieza.
// No depende del lector de PDF ni del navegador. Cada página llega como:
//   textos: [{ texto, x, y, ux, uy, w, h, color }]  (x, y) es el origen y (ux, uy) la dirección de lectura
//   trazos: [{ color, grosor, pts: [[x, y], ...], curvo }]
// con el eje Y hacia arriba, como en el propio PDF.

import { leerPaginaNegra } from './esquemaRedesNegro';
import { leerPaginaSamsung } from './esquemaRedesSamsung';

const CABLE = new Set(['#800040', '#804000']);
const PIN = '#ff0000';
const SIMBOLO = '#0000ff';
const UNION = '#ff00ff';
const ROTULO = '#ff0000';
const TEXTO_INTERIOR = '#004080';
const SALIDA_AZUL = '#000040'; // POCO F7: la salida de hoja va en azul y el nombre sobre el cable, en rojo
const TOL = 0.35;

const REF = /^([A-Z]{1,4}\d{2,4})(?:[A-Z]|-\d{1,2})?$/; // U901A o U3100-1: parte de un chip grande
const NUM_PIN = /^([A-Z]{0,2}\d{1,3}|[AKGSD])$/;
const BOLA = /^[A-Z]{1,2}\d{1,3}$/;
const NOMBRE_RED = /^[A-Z0-9+][A-Z0-9_+\-./<>#]{1,30}$/i;
// Códigos de compra y valores escritos junto a un cable: parecen nombres de línea y no lo son
const NO_ES_RED = /^([CRL]0\d{3}_|GRM|JMK|BLM|LQ|MURATA|SHIELD|R_|C_|L_|OK$|TP\d\.\d+$|OHM$|NC$|DNP$|\d+(\.\d+)?MA(_(ON|OFF)_?)?$|\d+(\.\d+)?(MIL|MM|OHM|UF|NF|PF|UH|NH|K|V|A|%)?$)/i;
export const esTierra = (red) => /^([A-Z]+_)?[ADP]?GND(\d|_.*)?$/i.test(red);

const caja = (pts) => {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x1) x1 = x;
    if (x > x2) x2 = x;
    if (y < y1) y1 = y;
    if (y > y2) y2 = y;
  }
  return { x1, y1, x2, y2 };
};
const abarcar = (a, b) => ({ x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1), x2: Math.max(a.x2, b.x2), y2: Math.max(a.y2, b.y2) });
const separacion = (a, b) => Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2));
const cx = (b) => (b.x1 + b.x2) / 2;
const cy = (b) => (b.y1 + b.y2) / 2;
const cajaTexto = ({ x, y, ux, uy, w, h }) => caja([[0, 0], [w, 0], [0, h * 0.75], [w, h * 0.75]].map(([a, b]) => [x + ux * a - uy * b, y + uy * a + ux * b]));

function distancia([x, y], [[a, b], [c, d]]) {
  const largo = (c - a) ** 2 + (d - b) ** 2;
  const t = largo ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / largo)) : 0;
  return Math.hypot(x - a - t * (c - a), y - b - t * (d - b));
}
const toca = (p, s, tol = TOL) => p[0] >= Math.min(s[0][0], s[1][0]) - tol && p[0] <= Math.max(s[0][0], s[1][0]) + tol
  && p[1] >= Math.min(s[0][1], s[1][1]) - tol && p[1] <= Math.max(s[0][1], s[1][1]) + tol && distancia(p, s) <= tol;
const dentro = ([x, y], b, m = TOL) => x >= b.x1 - m && x <= b.x2 + m && y >= b.y1 - m && y <= b.y2 + m;
const mide = (s) => Math.hypot(s[0][0] - s[1][0], s[0][1] - s[1][1]);
const horizontal = (s) => Math.abs(s[0][0] - s[1][0]) >= Math.abs(s[0][1] - s[1][1]);

function grupos(n) {
  const padre = Array.from({ length: n }, (_, i) => i);
  const raiz = (i) => {
    let r = i;
    while (padre[r] !== r) { padre[r] = padre[padre[r]]; r = padre[r]; }
    return r;
  };
  return { raiz, unir: (a, b) => { padre[raiz(a)] = raiz(b); } };
}

function juntarCajas(cajas, hueco, valen = () => true) {
  const g = grupos(cajas.length);
  const orden = cajas.map((_, i) => i).sort((a, b) => cajas[a].x1 - cajas[b].x1);
  for (let i = 0; i < orden.length; i++) {
    for (let j = i + 1; j < orden.length && cajas[orden[j]].x1 - cajas[orden[i]].x2 <= hueco; j++) {
      if (separacion(cajas[orden[i]], cajas[orden[j]]) <= hueco && valen(orden[i], orden[j])) g.unir(orden[i], orden[j]);
    }
  }
  return g;
}

/** Empareja uno a uno empezando por los más cercanos. Devuelve Map índice de A -> índice de B. */
function emparejar(listaA, listaB, costo, maximo) {
  const pares = [];
  listaA.forEach((a, i) => listaB.forEach((b, j) => {
    const c = costo(a, b);
    if (c <= maximo) pares.push([c, i, j]);
  }));
  pares.sort((p, q) => p[0] - q[0]);
  const deA = new Map();
  const usados = new Set();
  pares.forEach(([, i, j]) => {
    if (deA.has(i) || usados.has(j)) return;
    deA.set(i, j);
    usados.add(j);
  });
  return deA;
}

const segmentosDe = (trazo) => trazo.pts.slice(1).map((p, i) => [trazo.pts[i], p]).filter((s) => mide(s) > 0.05);

/**
 * Pines de una página: [{ ref, num, nombres: [{ red, peso }], grupo, sitio }]. `sitio` es el texto de su número.
 * `piezas` es el conjunto de nombres de la placa; sirve para saber qué texto nombra una pieza.
 */
export function leerPagina({ textos, trazos }, piezas) {
  const cables = [];
  const rojos = [];
  const flechas = new Set();
  const circulos = [];
  const simbolos = [];
  const uniones = [];
  trazos.forEach((t) => {
    if (CABLE.has(t.color)) cables.push(...segmentosDe(t));
    else if (t.color === UNION && t.curvo) uniones.push(caja(t.pts));
    else if (t.color === PIN) {
      if (t.curvo) circulos.push(caja(t.pts));
      else {
        const segs = segmentosDe(t);
        if (t.pts.length === 4 && segs.length === 3) segs.forEach((s) => flechas.add(s)); // triángulo: el sentido del pin
        rojos.push(...segs);
      }
    } else if (t.color === SIMBOLO && t.grosor < 1) simbolos.push({ b: caja(t.pts), segs: segmentosDe(t) });
  });
  if (cables.length === 0) return [];

  // --- Símbolos: trazos azules que se tocan ---
  // Por el trazo y no por su caja: un recuadro alrededor de un circuito no es parte de sus piezas
  const extremoToca = (a, b) => a.segs.some((s) => s.some((p) => dentro(p, b.b, 0.2) && b.segs.some((t) => distancia(p, t) <= 0.2)));
  // Dos condensadores pegados: sus placas quedan una a continuación de otra, en la misma recta
  const placasVecinas = (a, b) => {
    if (a.segs.length !== 1 || b.segs.length !== 1) return false;
    const [s, t] = [a.segs[0], b.segs[0]];
    const eje = horizontal(s) ? 1 : 0;
    return horizontal(s) === horizontal(t) && Math.abs(mide(s) - mide(t)) < 0.1 && mide(s) > 1.5 && Math.abs(s[0][0] - t[0][0]) + Math.abs(s[0][1] - t[0][1]) > 0.3
      && [s[0], s[1], t[1]].every((p) => Math.abs(p[eje] - t[0][eje]) < 0.05);
  };
  const g = juntarCajas(simbolos.map((s) => s.b), 0.2, (i, j) => !placasVecinas(simbolos[i], simbolos[j])
    && (extremoToca(simbolos[i], simbolos[j]) || extremoToca(simbolos[j], simbolos[i])));
  const tocaSimbolo = (p) => {
    let mejor = -1;
    let d = 0.3;
    simbolos.forEach((s, i) => {
      if (!dentro(p, s.b, 0.3)) return;
      s.segs.forEach((seg) => { const e = distancia(p, seg); if (e < d) { d = e; mejor = i; } });
    });
    return mejor;
  };
  const pines = [];
  const restoRojo = [];
  rojos.forEach((s) => {
    const a = tocaSimbolo(s[0]);
    const b = tocaSimbolo(s[1]);
    if (flechas.has(s) && (a >= 0 || b >= 0)) return;
    if ((a >= 0) !== (b >= 0)) pines.push({ s, sim: a >= 0 ? a : b, dentro: a >= 0 ? s[0] : s[1], fuera: a >= 0 ? s[1] : s[0] });
    else restoRojo.push(s);
  });
  const cajasDeGrupo = () => {
    const cajas = new Map();
    simbolos.forEach((s, i) => { const r = g.raiz(i); cajas.set(r, cajas.has(r) ? abarcar(cajas.get(r), s.b) : s.b); });
    return cajas;
  };
  // En algunos diodos las patillas no llegan a tocar el cuerpo: quedan dos trozos con pin y otro sin ninguno en medio
  const trozos = cajasDeGrupo();
  const trozoDe = pines.map((p) => trozos.get(g.raiz(p.sim)));
  const conPin = new Set(trozoDe);
  const sinPin = [...trozos.values()].filter((b) => !conPin.has(b));
  const seRozan = (a, b) => a !== b && a.x1 < b.x2 + 0.4 && b.x1 < a.x2 + 0.4 && a.y1 < b.y2 + 0.4 && b.y1 < a.y2 + 0.4;
  const mismoCuerpo = (a, b) => seRozan(a, b) || sinPin.some((c) => seRozan(a, c) && seRozan(c, b));
  // Un condensador son dos placas sueltas: se unen los símbolos cuyos pines quedan enfrentados y alineados
  pines.forEach((p, i) => {
    const largo = mide(p.s);
    const dir = [(p.dentro[0] - p.fuera[0]) / largo, (p.dentro[1] - p.fuera[1]) / largo];
    for (let j = 0; j < i; j++) {
      const q = pines[j];
      const v = [q.dentro[0] - p.dentro[0], q.dentro[1] - p.dentro[1]];
      const largoQ = mide(q.s);
      const opuesto = dir[0] * (q.dentro[0] - q.fuera[0]) / largoQ + dir[1] * (q.dentro[1] - q.fuera[1]) / largoQ < -0.95;
      const avance = v[0] * dir[0] + v[1] * dir[1];
      if (opuesto && avance > 0 && (avance < largo * 3.2 || (avance < largo * 5 && mismoCuerpo(trozoDe[i], trozoDe[j]))) && Math.abs(v[0] * dir[1] - v[1] * dir[0]) < 0.3) g.unir(p.sim, q.sim);
    }
  });
  const cajaSimbolo = cajasDeGrupo();

  // --- Marcas: tierra (barras paralelas), alimentación (círculo) y salidas de hoja (galones inclinados) ---
  const recta = (s) => Math.abs(s[0][0] - s[1][0]) < 0.05 || Math.abs(s[0][1] - s[1][1]) < 0.05;
  const rectas = restoRojo.filter((s) => recta(s) && mide(s) < 9); // más largas son marcos de la hoja
  const inclinadas = restoRojo.filter((s) => !recta(s));
  const galones = inclinadas.map(caja);
  const redondas = circulos.filter((b) => b.x2 - b.x1 < 2.5 && b.y2 - b.y1 < 2.5);
  // El marco de una salida de hoja no es tierra: sus lados tocan la punta inclinada. Varias apiladas lo parecían.
  const marco = new Set();
  const puntas = inclinadas.flat();
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    rectas.filter((s) => !marco.has(s) && s.some((p) => puntas.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05)))
      .forEach((s) => { marco.add(s); puntas.push(...s); });
  }
  const barras = rectas.filter((s) => !marco.has(s)).map(caja);
  const gm = juntarCajas(barras, 1.15);
  const tierras = new Map();
  barras.forEach((b, i) => {
    const r = gm.raiz(i);
    const m = tierras.get(r);
    tierras.set(r, { b: m ? abarcar(m.b, b) : b, circulo: false, barras: (m?.barras || 0) + 1 });
  });
  // Cada círculo va por separado, solo con la patilla que lo toca: dos alimentaciones vecinas no son la misma línea
  const conPatilla = (b) => ({
    circulo: true,
    b: rectas.filter((s) => mide(s) < 4 && (dentro(s[0], b, 0.25) || dentro(s[1], b, 0.25))).reduce((t, s) => abarcar(t, caja(s)), b)
  });
  const marcas = [...[...tierras.values()].filter((m) => m.barras >= 3), ...redondas.map(conPatilla)];

  // --- Qué queda unido por los cables ---
  const nC = cables.length;
  const nP = pines.length;
  const red = grupos(nC + nP + marcas.length);
  for (let i = 0; i < nC; i++) {
    for (let j = 0; j < nC; j++) if (i !== j && (toca(cables[i][0], cables[j]) || toca(cables[i][1], cables[j]))) red.unir(i, j);
  }
  uniones.forEach((b) => {
    const p = [cx(b), cy(b)];
    const tocan = [
      ...cables.flatMap((s, i) => (toca(p, s) ? [i] : [])),
      ...pines.flatMap((q, i) => (Math.hypot(q.fuera[0] - p[0], q.fuera[1] - p[1]) < TOL ? [nC + i] : []))
    ];
    tocan.slice(1).forEach((i) => red.unir(tocan[0], i));
  });
  pines.forEach((q, i) => {
    cables.forEach((s, j) => { if (toca(q.fuera, s)) red.unir(nC + i, j); });
    for (let k = 0; k < i; k++) if (Math.hypot(q.fuera[0] - pines[k].fuera[0], q.fuera[1] - pines[k].fuera[1]) < TOL) red.unir(nC + i, nC + k);
  });
  marcas.forEach((m, i) => {
    const conecta = (p) => dentro(p, m.b);
    cables.forEach((s, j) => { if (conecta(s[0]) || conecta(s[1])) red.unir(nC + nP + i, j); });
    pines.forEach((q, j) => { if (conecta(q.fuera)) red.unir(nC + nP + i, nC + j); });
  });

  // --- Textos ---
  const T = textos.map((t) => ({ ...t, texto: t.texto.trim(), b: cajaTexto(t) })).filter((t) => t.texto);
  const refs = T.filter((t) => {
    const m = t.texto.match(REF);
    return m && t.color !== ROTULO && t.color !== TEXTO_INTERIOR && (piezas.has(t.texto) || piezas.has(m[1]));
  });
  const deRef = new Set(refs);
  const negro = (t) => t.color === '#000000' || !t.color;
  const numeros = T.filter((t) => !deRef.has(t) && negro(t) && NUM_PIN.test(t.texto));
  const redes = T.filter((t) => !deRef.has(t) && NOMBRE_RED.test(t.texto) && /[A-Z]/i.test(t.texto) && !NO_ES_RED.test(t.texto));
  const rotulos = redes.filter((t) => t.color === ROTULO || t.color === SALIDA_AZUL);
  const nombres = redes.filter((t) => negro(t) && !BOLA.test(t.texto));

  const puestos = new Map();
  const poner = (nodo, texto, peso) => {
    const r = red.raiz(nodo);
    if (!puestos.has(r)) puestos.set(r, []);
    puestos.get(r).push({ red: texto.toUpperCase(), peso });
  };

  const deMarca = emparejar(marcas, nombres, (m, t) => (m.circulo === esTierra(t.texto) ? 99 : separacion(m.b, t.b)), 6);
  const yaUsados = new Set();
  marcas.forEach((m, i) => {
    if (deMarca.has(i)) {
      const t = nombres[deMarca.get(i)];
      yaUsados.add(t);
      poner(nC + nP + i, esTierra(t.texto) ? 'GND' : t.texto, 1);
    } else if (!m.circulo) poner(nC + nP + i, 'GND', 1); // tierra dibujada sin rótulo
  });

  // Alimentación dibujada como flecha hacia arriba, con su nombre en rojo encima de la punta
  const bajoFlecha = ([x, y]) => [-1, 1].every((lado) => inclinadas.some((s) => {
    const [pie, punta] = s[0][1] < s[1][1] ? s : [s[1], s[0]];
    return Math.abs(punta[0] - x) < 0.3 && (pie[0] - x) * lado > 0.3 && punta[1] - pie[1] > 1 && pie[1] - y > -0.2 && pie[1] - y < 1;
  }));
  const enGalon = (p) => galones.some((b) => dentro(p, b, 0.5)) || bajoFlecha(p);
  const salidas = [
    ...cables.flatMap((s, i) => s.filter(enGalon).map((p) => ({ nodo: i, p }))),
    ...pines.flatMap((q, i) => (enGalon(q.fuera) ? [{ nodo: nC + i, p: q.fuera }] : []))
  ];
  salidas.forEach((s) => { s.flecha = bajoFlecha(s.p); });
  // Con cables muy juntos, el nombre escrito sobre un cable queda a la altura de la salida del de al lado
  const conSalida = new Set(salidas.filter((s) => !s.flecha).map((s) => s.nodo));
  const cableDebajo = new Map([...rotulos, ...nombres].map((t) => {
    let mejor = -1;
    let d = Math.max(0.55, t.h * 0.55);
    const centro = [cx(t.b), t.y];
    if (Math.abs(t.ux) > Math.abs(t.uy)) cables.forEach((s, i) => {
      const e = horizontal(s) && s[0][1] <= t.y + TOL ? distancia(centro, s) : d;
      if (e < d) { d = e; mejor = i; }
    });
    return [t, conSalida.has(mejor) ? mejor : -1];
  }));
  const deSalida = emparejar(salidas, [...rotulos, ...nombres], ({ nodo, p, flecha }, t) => {
    if (!flecha && cableDebajo.get(t) >= 0 && red.raiz(cableDebajo.get(t)) !== red.raiz(nodo)) return 99;
    if (flecha && t.color === ROTULO && Math.abs(t.ux) > Math.abs(t.uy)) {
      const sube = t.b.y1 - p[1];
      const aLado = Math.max(0, t.b.x1 - p[0], p[0] - t.b.x2);
      if (sube > 0 && sube < t.h * 2.5 && aLado < 0.5) return sube * 0.5 + Math.abs(cx(t.b) - p[0]) * 0.2;
    }
    const vertical = Math.abs(t.uy) > Math.abs(t.ux);
    const desvio = vertical ? Math.abs(cx(t.b) - p[0]) : Math.abs(cy(t.b) - p[1]);
    const lejos = vertical ? Math.max(0, t.b.y1 - p[1], p[1] - t.b.y2) : Math.max(0, t.b.x1 - p[0], p[0] - t.b.x2);
    return desvio > Math.max(1, t.h * 0.5) ? 99 : desvio * 4 + lejos * 0.2 + (negro(t) ? 1 : 0);
  }, 9);
  salidas.forEach(({ nodo }, i) => {
    if (!deSalida.has(i)) return;
    const t = [...rotulos, ...nombres][deSalida.get(i)];
    yaUsados.add(t);
    // En negro puede ser una nota ("600mA_on", "WLAN"): si el cable lleva un nombre escrito encima, manda ese
    poner(nodo, t.texto, negro(t) ? 4 : 2);
  });

  [...nombres, ...rotulos.filter((t) => t.color === ROTULO)].forEach((t) => {
    if (yaUsados.has(t)) return;
    const acostado = Math.abs(t.ux) > Math.abs(t.uy);
    let mejor = -1;
    let d = t.color === ROTULO ? Math.max(0.55, t.h * 0.55) : 0.55; // en rojo va algo más separado del cable
    cables.forEach((s, i) => {
      if (horizontal(s) !== acostado) return;
      const e = distancia([t.x, t.y], s);
      if (e < d) { d = e; mejor = i; }
    });
    if (mejor >= 0) poner(mejor, t.texto, 3);
  });

  // --- Pieza y número de cada pin ---
  const conPines = [...new Set(pines.map((q) => g.raiz(q.sim)))];
  // El nombre puede quedar lejos a lo largo del cable, pero casi nunca de lado
  const pinDe = new Map(pines.map((q) => [g.raiz(q.sim), q.s]));
  const deSimbolo = emparejar(conPines, refs, (r, t) => {
    const b = cajaSimbolo.get(r);
    const dx = Math.max(0, b.x1 - t.b.x2, t.b.x1 - b.x2);
    const dy = Math.max(0, b.y1 - t.b.y2, t.b.y1 - b.y2);
    return horizontal(pinDe.get(r)) ? Math.hypot(dx * 0.5, dy) : Math.hypot(dx, dy * 0.5);
  }, 12);
  const refDe = new Map();
  conPines.forEach((r, i) => { if (deSimbolo.has(i)) refDe.set(r, refs[deSimbolo.get(i)].texto); });
  const deNumero = emparejar(pines, numeros, ({ s }, t) => {
    const arriba = [-t.uy, t.ux];
    if (horizontal(s) !== (Math.abs(arriba[1]) > 0.5)) return 99; // el número se lee a lo largo del pin
    const c = [cx(t.b), cy(t.b)];
    const lado = (c[0] - (s[0][0] + s[1][0]) / 2) * arriba[0] + (c[1] - (s[0][1] + s[1][1]) / 2) * arriba[1];
    if (lado < 0) return 99; // y siempre va encima
    return (Math.abs(lado - 0.58 * t.h) * 2 + Math.max(0, distancia(c, s) - lado)) / Math.max(1, t.h / 1.6);
  }, 2.2);

  return pines.flatMap((q, i) => {
    const texto = refDe.get(g.raiz(q.sim));
    if (!texto) return [];
    const r = red.raiz(nC + i);
    return [{
      ref: piezas.has(texto) ? texto : texto.match(REF)[1],
      num: deNumero.has(i) ? numeros[deNumero.get(i)].texto : '',
      nombres: puestos.get(r) || [],
      grupo: r,
      sitio: numeros[deNumero.get(i)]
    }];
  });
}

/**
 * Junta las páginas: Map pieza -> [{ num, red, libre? }]. `libre`: no se sabe a qué extremo de la pieza corresponde. Una unión sin nombre toma el de uno de sus pines (N_R1902_2),
 * para que se vea qué queda conectado. `red` vacía = pin que el esquema deja sin conectar a nada.
 */
export function leerRedes(paginas, piezas, conSitio = false) {
  // Cada marca dibuja a su manera. Un lector ajeno solo acierta alguna pieza por casualidad: gana el que más lee
  const cuantas = (hojas) => new Set(hojas.flat().map((q) => q.ref)).size;
  let leidas = paginas.map((p) => leerPagina(p, piezas));
  if (cuantas(leidas) < piezas.size * 0.5) {
    leidas = [leerPaginaSamsung, leerPaginaNegra].reduce((mejor, leer) => {
      const otra = paginas.map((p) => leer(p, piezas));
      return cuantas(otra) > Math.max(cuantas(mejor), piezas.size * 0.2) ? otra : mejor;
    }, leidas);
  }
  const veces = new Map();
  leidas.flat().forEach((q) => q.nombres.forEach(({ red }) => veces.set(red, (veces.get(red) || 0) + 1)));
  const salida = new Map();
  leidas.forEach((pines) => {
    const unidos = new Map();
    pines.forEach((q) => unidos.set(q.grupo, [...(unidos.get(q.grupo) || []), q]));
    const provisional = (q) => {
      const juntos = unidos.get(q.grupo);
      const cabeza = [...juntos].sort((a, b) => /^U/.test(b.ref) - /^U/.test(a.ref) || a.ref.localeCompare(b.ref) || a.num.localeCompare(b.num))[0];
      const num = cabeza.num || cabeza.lado;
      return juntos.length > 1 && num ? `N_${cabeza.ref}_${num}` : '';
    };
    pines.forEach((q) => {
      const red = q.nombres.some((n) => n.red === 'GND')
        ? 'GND'
        : [...q.nombres].sort((a, b) => a.peso - b.peso || veces.get(b.red) - veces.get(a.red))[0]?.red || provisional(q);
      if (!salida.has(q.ref)) salida.set(q.ref, []);
      salida.get(q.ref).push({ num: q.num, red, ...(q.libre ? { libre: true } : {}), ...(conSitio ? { sitio: q.sitio } : {}) });
    });
  });
  return salida;
}

/** Lo mismo con una sola hoja, y con el sitio de cada número: Map pieza -> [{ num, red, sitio }]. */
export function leerPinesDePagina(pagina, piezas) {
  const presentes = new Set();
  pagina.textos.forEach((t) => {
    const texto = t.texto.trim();
    const [, base] = texto.match(/^([A-Z]+\d{2,})(?:[A-Z]|-\d{1,2})$/) || []; // U1000A, UCP4000-1
    if (piezas.has(texto)) presentes.add(texto);
    else if (base && piezas.has(base)) presentes.add(base);
  });
  return presentes.size > 0 ? leerRedes([pagina], presentes, true) : new Map();
}
