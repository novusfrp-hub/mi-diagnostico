// utils/esquemaRedesNegro.js
// Lee esquemas dibujados en negro: los de Apple (iPhone) y los de OrCAD impresos sin color (Moto G24).
// Se entienden por la forma:
//   - una unión de cables lleva siempre un punto;
//   - un cable que acaba en mitad de otra línea, sin punto, toca el cuerpo de una pieza;
//   - las diagonales y las curvas son siempre dibujo de una pieza (resistencia, bobina, diodo), nunca cable;
//   - tres o más barras cada vez más cortas son GND.
// Una pieza de dos extremos son dos cables enfrentados con un hueco en medio. El nombre de la línea va escrito
// sobre el cable (Apple) o detrás de su salida de hoja o alimentación (OrCAD).
// Todo se mide con `u`, el alto de los nombres de pieza. Entrada y salida como leerPagina() en esquemaRedes.js.

import { emparejar, nombrar } from './esquemaRedesSamsung';

const REF = /^[A-Z]{1,4}\d{2,5}(_[A-Z])?$/;
const DOS_EXTREMOS = /^(C|L|R|ZD|DZ|D|V|TH|TA|LED|F|FL|FB|B|XW|T)\d/;
const NUM_PIN = /^([A-Z]{0,2}\d{1,3}|[A-Z]\d{1,2}[A-Z])$/;
const NOMBRE_RED = /^[A-Z0-9_+\-./#<>[\]]{2,}$/i;
// Valores, tolerancias, tamaños y notas de montaje: están escritos junto a los cables y no son líneas
const NO_ES_RED = /^([\d.]+([RKMΩ]|[UNP]?[FHVAW]|OHM|MM|MIL|MA|MHZ|KHZ)?\d*|[\d.]+[A-Z]{1,3}[-/].*|\d{4,5}(-.*)?|NC|DNP|NM|NP|IN|OUT|BI|IO|INT|CRITICAL|OMIT.*|NOSTUFF|SYM.*|MAKE_BASE|GND_VOID|STRIPLINE|PORT\d|PWR|SIGNAL|CONTACT|TABLE.*|.*-SM\d?|ROOM.*|CER.*|TANT.*|MF|TF|SM|NP0.*|C0G.*|X[57]R.*|.*OHM.*|\d+%.*)$/i;

const lejos = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const cajaTexto = ({ x, y, ux, uy, w, h }) => {
  const pts = [[0, 0], [w, 0], [0, h * 0.72], [w, h * 0.72]].map(([a, b]) => [x + ux * a - uy * b, y + uy * a + ux * b]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
};
const separacion = (a, b) => Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2));

function grupos(n) {
  const padre = Array.from({ length: n }, (_, i) => i);
  const raiz = (i) => {
    let r = i;
    while (padre[r] !== r) { padre[r] = padre[padre[r]]; r = padre[r]; }
    return r;
  };
  return { raiz, unir: (a, b) => { padre[raiz(a)] = raiz(b); } };
}

/** Busca puntos cercanos sin compararlos todos. */
function rejilla(paso) {
  const celdas = new Map();
  const de = (v) => Math.floor(v / paso);
  return {
    poner: ([x, y], dato) => {
      const k = `${de(x)},${de(y)}`;
      if (!celdas.has(k)) celdas.set(k, []);
      celdas.get(k).push([x, y, dato]);
    },
    en: ([x, y], radio) => {
      const salida = [];
      for (let i = de(x - radio); i <= de(x + radio); i++) {
        for (let j = de(y - radio); j <= de(y + radio); j++) {
          (celdas.get(`${i},${j}`) || []).forEach(([a, b, dato]) => { if (Math.hypot(a - x, b - y) <= radio) salida.push(dato); });
        }
      }
      return salida;
    }
  };
}

/** Rectas horizontales y verticales sin repetir, y los puntos de unión. */
function clasificar(trazos, u) {
  const rectas = [];
  const vistas = new Set();
  const puntos = [];
  trazos.forEach(({ pts, curvo }) => {
    if (curvo) {
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const [x1, x2, y1, y2] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      if (x2 - x1 < u * 0.75 && Math.abs(x2 - x1 - (y2 - y1)) < u * 0.08 && pts.length > 8) puntos.push([(x1 + x2) / 2, (y1 + y2) / 2]);
      return;
    }
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      const [dx, dy] = [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
      if (Math.max(dx, dy) < u * 0.08 || Math.min(dx, dy) > u * 0.03) continue;
      const h = dx > dy;
      const [p, q] = (h ? a[0] < b[0] : a[1] < b[1]) ? [a, b] : [b, a];
      const k = [...p, ...q].map((v) => Math.round(v / (u * 0.03))).join();
      if (vistas.has(k)) continue;
      vistas.add(k);
      rectas.push({ h, p, q, largo: Math.max(dx, dy) });
    }
  });
  return { rectas, puntos };
}

export function leerPaginaNegra({ textos, trazos }, piezas) {
  const T = textos.map((t) => ({ ...t, texto: t.texto.trim(), b: cajaTexto(t) })).filter((t) => t.texto);
  // Un chip repartido en varias hojas lleva una letra detrás del nombre: U2400A, U2400B
  T.forEach((t) => { if (/^[A-Z]+\d{3,5}[A-Z]$/.test(t.texto) && piezas.has(t.texto.slice(0, -1))) t.texto = t.texto.slice(0, -1); });
  const refs = T.filter((t) => REF.test(t.texto) && piezas.has(t.texto));
  if (refs.length === 0) return [];
  const u = refs.map((t) => t.h).sort((a, b) => a - b)[refs.length >> 1];
  const tol = u * 0.06;
  const { rectas, puntos } = clasificar(trazos, u);
  if (rectas.length > 12000) return []; // un plano de piezas, no un esquema

  // --- Contactos ---
  const extremos = rejilla(u);
  rectas.forEach((s, i) => { extremos.poner(s.p, [i, 0]); extremos.poner(s.q, [i, 1]); });
  const enPunto = rejilla(u);
  puntos.forEach((p) => enPunto.poner(p, p));
  const porNivel = [new Map(), new Map()]; // verticales por x, horizontales por y
  const nivel = (v) => Math.round(v / u);
  rectas.forEach((s, i) => {
    const k = nivel(s.h ? s.p[1] : s.p[0]);
    const mapa = porNivel[s.h ? 1 : 0];
    if (!mapa.has(k)) mapa.set(k, []);
    mapa.get(k).push(i);
  });
  /** Rectas (de la dirección pedida) que pasan por un punto. */
  const pasanPor = ([x, y], h, margen = tol) => {
    const v = h ? y : x;
    const w = h ? x : y;
    const e = h ? 0 : 1;
    return [nivel(v) - 1, nivel(v), nivel(v) + 1].flatMap((k) => porNivel[h ? 1 : 0].get(k) || [])
      .filter((i) => Math.abs(rectas[i].p[1 - e] - v) <= margen && rectas[i].p[e] <= w + margen && rectas[i].q[e] >= w - margen);
  };
  const cuerpo = new Set();
  // Diodos: la línea que atraviesa sus triángulos es dibujo de la pieza
  trazos.forEach(({ pts, curvo }) => {
    if (curvo || pts.length < 4 || pts.length > 7 || lejos(pts[0], pts[pts.length - 1]) > tol) return;
    if (!pts.some((p, i) => i > 0 && Math.min(Math.abs(p[0] - pts[i - 1][0]), Math.abs(p[1] - pts[i - 1][1])) > u * 0.1)) return;
    const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
    const c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    if (Math.max(...xs) - Math.min(...xs) > u * 2.5) return;
    [true, false].forEach((h) => pasanPor(c, h).forEach((i) => { if (rectas[i].largo < u * 3) cuerpo.add(i); }));
  });
  const contacto = new Map(); // "recta,extremo" -> recta del cuerpo que toca
  const conPunto = (p) => enPunto.en(p, tol * 2.5).length > 0;
  rectas.forEach((s, i) => [s.p, s.q].forEach((p, e) => {
    if (conPunto(p) || extremos.en(p, tol).some(([j]) => j !== i)) return;
    const toca = pasanPor(p, !s.h).find((j) => j !== i && Math.min(lejos(p, rectas[j].p), lejos(p, rectas[j].q)) > tol);
    if (toca === undefined) return;
    contacto.set(`${i},${e}`, toca);
    cuerpo.add(toca);
  }));

  const red = grupos(rectas.length);
  const unir = (lista) => { const c = lista.filter((i) => !cuerpo.has(i)); c.slice(1).forEach((i) => red.unir(c[0], i)); };
  rectas.forEach((s, i) => {
    if (cuerpo.has(i)) return;
    [s.p, s.q].forEach((p) => unir([i, ...extremos.en(p, tol).map(([j]) => j)]));
  });
  puntos.forEach((p) => unir([...pasanPor(p, true, tol * 2.5), ...pasanPor(p, false, tol * 2.5)]));

  // --- Dónde termina cada cable ---
  const puntasCurva = rejilla(u);
  trazos.forEach(({ pts, curvo }) => { if (curvo) [pts[0], pts[pts.length - 1]].forEach((p) => puntasCurva.poner(p, p)); });
  const terminales = [];
  rectas.forEach((s, i) => {
    if (cuerpo.has(i)) return;
    [s.p, s.q].forEach((p, e) => {
      if (extremos.en(p, tol).some(([j]) => j !== i && !cuerpo.has(j))) return;
      const toca = contacto.get(`${i},${e}`);
      if (toca === undefined && pasanPor(p, !s.h, tol * 2.5).some((j) => !cuerpo.has(j)) && conPunto(p)) return;
      const signo = e === 0 ? -1 : 1;
      const dir = s.h ? [signo, 0] : [0, signo];
      // En una bobina el cable dobla un poco antes de tocar la primera vuelta: la punta es donde dobla
      const otro = e === 0 ? s.q : s.p;
      if (s.largo < u * 0.95 && puntasCurva.en(p, tol * 1.5).length > 0) {
        const vecinos = extremos.en(otro, tol).filter(([j]) => j !== i && !cuerpo.has(j));
        const viene = vecinos.find(([j]) => rectas[j].h !== s.h);
        if (viene) terminales.push({ p: otro, dir: rectas[viene[0]].h ? [viene[1] ? 1 : -1, 0] : [0, viene[1] ? 1 : -1], toca, nodo: i });
        if (viene || vecinos.length === 0) return;
      }
      if (s.largo < u * 0.95 && toca === undefined && puntasCurva.en(otro, tol * 1.5).length > 0 && extremos.en(otro, tol).length < 2) return;
      terminales.push({ p, dir, toca, nodo: i });
    });
  });

  const nombres = new Map(); // línea -> [{ red, peso }]
  const poner = (nodo, texto, peso) => {
    const r = red.raiz(nodo);
    if (!nombres.has(r)) nombres.set(r, []);
    nombres.get(r).push({ red: texto.toUpperCase(), peso });
  };

  // --- GND: barras paralelas cada vez más cortas ---
  const centro = (s) => [(s.p[0] + s.q[0]) / 2, (s.p[1] + s.q[1]) / 2];
  const barras = rejilla(u);
  rectas.forEach((s, i) => { if (s.largo < u * 2.5) barras.poner(centro(s), i); });
  const libres = terminales.filter((t) => {
    if (t.toca === undefined) return true;
    const base = rectas[t.toca];
    if (base.largo > u * 2.5 || lejos(centro(base), t.p) > u * 0.3) return true;
    const siguen = barras.en(t.p, u * 1.8).map((i) => rectas[i]).filter((s) => {
      const c = centro(s);
      const [avance, lado] = [(c[0] - t.p[0]) * t.dir[0] + (c[1] - t.p[1]) * t.dir[1], Math.abs((c[0] - t.p[0]) * t.dir[1] - (c[1] - t.p[1]) * t.dir[0])];
      return s.h === base.h && avance > u * 0.05 && lado < u * 0.2 && s.largo < base.largo * 0.95;
    });
    if (siguen.length < 2) return true;
    poner(t.nodo, 'GND', 1);
    return false;
  });

  // --- Nombres de línea ---
  const esRef = new Set(refs);
  const nombraCables = textos.some((t) => /APPLE INC|^ROOM=/.test(t.texto)); // en OrCAD lo escrito sobre un cable es un valor
  const deRed = T.filter((t) => !esRef.has(t) && NOMBRE_RED.test(t.texto) && /[A-Z]/i.test(t.texto) && !NO_ES_RED.test(t.texto) && !REF.test(t.texto));
  const usados = new Set();
  const notas = T.filter((t) => /^VOLTAGE=/.test(t.texto)); // puede ir entre el nombre y su cable
  if (nombraCables) deRed.filter((t) => !NUM_PIN.test(t.texto) && t.texto.length > 2).forEach((t) => {
    const acostado = Math.abs(t.ux) > 0.9;
    const arriba = [-t.uy, t.ux];
    let mejor = null;
    const conNota = notas.some((n) => n.b.x1 < t.b.x2 && n.b.x2 > t.b.x1 && t.b.y1 - n.b.y1 > 0 && t.b.y1 - n.b.y1 < u * 1.2);
    // El renglón se apoya en su cable: se prueba al principio y en el centro del texto
    [0.1, 0.5].forEach((parte) => {
      const [x, y] = [t.x + t.ux * t.w * parte, t.y + t.uy * t.w * parte];
      for (let k = 0; k <= (conNota ? 14 : 6) && mejor === null; k++) {
        const d = u * 0.1 * k;
        const i = pasanPor([x - arriba[0] * d, y - arriba[1] * d], acostado, u * 0.06).find((j) => !cuerpo.has(j) && rectas[j].largo > u);
        if (i !== undefined) mejor = i;
      }
    });
    if (mejor !== null) { poner(mejor, t.texto, 3); usados.add(t); }
  });
  // Salida de hoja o alimentación: el nombre sigue al cable, a su misma altura
  const sueltos = libres.filter((t) => t.toca === undefined);
  const detras = deRed.filter((t) => !usados.has(t));
  const salida = emparejar(sueltos, detras, ({ p, dir }, t) => {
    const c = [(t.b.x1 + t.b.x2) / 2, (t.b.y1 + t.b.y2) / 2];
    const medio = [Math.abs(t.b.x2 - t.b.x1) / 2, Math.abs(t.b.y2 - t.b.y1) / 2];
    const avance = (c[0] - p[0]) * dir[0] + (c[1] - p[1]) * dir[1] - (dir[0] ? medio[0] : medio[1]);
    const lado = Math.abs((c[0] - p[0]) * dir[1] - (c[1] - p[1]) * dir[0]);
    return avance < -u * 0.2 || lado > u * 0.6 ? 99 * u : avance + lado;
  }, u * (nombraCables ? 2.6 : 4.5));
  const conSalida = new Set();
  sueltos.forEach((t, i) => {
    if (!salida.has(i)) return;
    const { texto } = detras[salida.get(i)];
    poner(t.nodo, /^[ADP]?GND/i.test(texto) ? 'GND' : texto, 2);
    conSalida.add(t);
  });

  // --- Piezas de dos extremos: dos cables enfrentados ---
  const cortes = libres.filter((t) => !conSalida.has(t));
  const enExtremo = rejilla(u * 2);
  cortes.forEach((t, i) => enExtremo.poner(t.p, i));
  const huecos = [];
  cortes.forEach((a, i) => {
    let mejor = null;
    enExtremo.en(a.p, u * 5).forEach((j) => {
      const b = cortes[j];
      if (j === i || a.dir[0] !== -b.dir[0] || a.dir[1] !== -b.dir[1]) return;
      const v = [b.p[0] - a.p[0], b.p[1] - a.p[1]];
      const avance = v[0] * a.dir[0] + v[1] * a.dir[1];
      if (avance > u * 0.1 && Math.abs(v[0] * a.dir[1] - v[1] * a.dir[0]) < u * 0.15 && avance < (mejor?.avance || u * 5)) mejor = { j, avance };
    });
    if (mejor) huecos[i] = mejor;
  });
  const simbolos = huecos.flatMap((m, i) => (m && huecos[m.j]?.j === i && i < m.j ? [{ a: cortes[i], b: cortes[m.j] }] : []))
    .map((s) => ({ ...s, caja: { x1: Math.min(s.a.p[0], s.b.p[0]), x2: Math.max(s.a.p[0], s.b.p[0]), y1: Math.min(s.a.p[1], s.b.p[1]), y2: Math.max(s.a.p[1], s.b.p[1]) } }));
  const numeros = T.filter((t) => !esRef.has(t) && NUM_PIN.test(t.texto));
  const pines = [];
  const leidas = new Set();
  // --- Transistores y condensadores de tres o cuatro patas: cada número está pegado a su cable ---
  // Va primero para que los trozos de su dibujo no se tomen por otra pieza
  const restan = refs.filter((t) => /^[QC]\d/.test(t.texto));
  const aPunto = (t) => ({ x1: t[0], x2: t[0], y1: t[1], y2: t[1] });
  const sueltosNum = numeros.filter((n) => /^[1-6]$/.test(n.texto));
  const tomado = new Map(); // número -> pieza más cercana sin leer
  sueltosNum.forEach((n) => {
    const [r] = restan.map((t) => [separacion(t.b, n.b), t]).filter(([d]) => d < u * 7).sort((p, q) => p[0] - q[0]);
    if (r) tomado.set(n, r[1]);
  });
  restan.forEach((ref) => {
    const suyos = sueltosNum.filter((n) => tomado.get(n) === ref);
    const valores = suyos.map((n) => n.texto).sort().join('');
    if (!/^(123|1234|123456)$/.test(valores)) return;
    const cables = suyos.map((n) => {
      const c = [(n.b.x1 + n.b.x2) / 2, (n.b.y1 + n.b.y2) / 2];
      let mejor = null;
      rectas.forEach((s, i) => {
        if (cuerpo.has(i) || s.largo < u * 0.9) return;
        const cerca = s.h ? [Math.min(Math.max(c[0], s.p[0]), s.q[0]), s.p[1]] : [s.p[0], Math.min(Math.max(c[1], s.p[1]), s.q[1])];
        const d = separacion(n.b, aPunto(cerca));
        if (d < u * 0.6 && d < (mejor?.d ?? u)) mejor = { d, i };
      });
      return mejor?.i;
    });
    if (cables.some((i) => i === undefined)) return;
    leidas.add(ref.texto);
    suyos.forEach((n, k) => {
      const r = red.raiz(cables[k]);
      pines.push({ ref: ref.texto, num: n.texto, nombres: nombres.get(r) || [], grupo: r, sitio: n });
    });
  });
  const pasivos = refs.filter((t) => !leidas.has(t.texto) && DOS_EXTREMOS.test(t.texto));
  const { de: nombreDe, dudosos } = nombrar(simbolos, pasivos, (s, t) => separacion(s.caja, t.b), u);

  const cercaDe = rejilla(u * 2);
  numeros.forEach((t, i) => cercaDe.poner([(t.b.x1 + t.b.x2) / 2, (t.b.y1 + t.b.y2) / 2], i));
  const enUso = new Set();
  simbolos.forEach((s, i) => {
    if (!nombreDe.has(i)) return;
    enUso.add(s.a).add(s.b);
    if (dudosos.has(i)) return;
    const ref = pasivos[nombreDe.get(i)].texto;
    // Apple escribe 1 y 2 junto a cada extremo
    const uno = (t) => cercaDe.en(t.p, u * 1.3).map((k) => numeros[k]).filter((n) => /^[12]$/.test(n.texto))
      .sort((m, n) => separacion(m.b, { x1: t.p[0], x2: t.p[0], y1: t.p[1], y2: t.p[1] }) - separacion(n.b, { x1: t.p[0], x2: t.p[0], y1: t.p[1], y2: t.p[1] }))[0]?.texto;
    const [na, nb] = [uno(s.a), uno(s.b)];
    const numerados = na && nb && na !== nb;
    [[s.a, na, 1], [s.b, nb, 2]].forEach(([t, num, lado]) => {
      const r = red.raiz(t.nodo);
      pines.push({ ref, num: numerados ? num : '', nombres: nombres.get(r) || [], grupo: r, ...(numerados ? {} : { libre: true, lado }) });
    });
  });

  // --- Chips y conectores: rectángulos con cables que acaban en su borde ---
  const cajas = [];
  // Un borde puede venir en varios trozos seguidos
  const seguir = (r) => {
    let [p, q] = [r.p, r.q];
    for (let k = 0; k < 8; k++) {
      const antes = extremos.en(p, tol).map(([j, e]) => (e === 1 && rectas[j].h === r.h ? rectas[j].p : null)).find(Boolean);
      const despues = extremos.en(q, tol).map(([j, e]) => (e === 0 && rectas[j].h === r.h ? rectas[j].q : null)).find(Boolean);
      if (!antes && !despues) break;
      p = antes || p;
      q = despues || q;
    }
    return { h: r.h, p, q, largo: lejos(p, q) };
  };
  rectas.forEach((recta) => {
    if (!recta.h || recta.largo < u) return;
    const s = seguir(recta);
    const baja = (p) => extremos.en(p, tol).map(([j]) => rectas[j]).filter((r) => !r.h).map(seguir).filter((r) => Math.abs(r.q[1] - p[1]) < tol * 2 && r.largo > u * 0.8);
    baja(s.p).forEach((izq) => baja(s.q).forEach((der) => {
      if (Math.abs(izq.p[1] - der.p[1]) < tol * 2) cajas.push({ x1: s.p[0], x2: s.q[0], y1: izq.p[1], y2: s.p[1] });
    }));
  });
  const area = (b) => (b.x2 - b.x1) * (b.y2 - b.y1);
  const bordea = (b, [x, y]) => x > b.x1 - tol && x < b.x2 + tol && y > b.y1 - tol && y < b.y2 + tol
    && Math.min(Math.abs(x - b.x1), Math.abs(x - b.x2), Math.abs(y - b.y1), Math.abs(y - b.y2)) < tol;
  const deCaja = new Map();
  libres.forEach((t) => {
    if (t.toca === undefined || enUso.has(t)) return;
    const b = cajas.filter((c) => bordea(c, t.p) && !(t.p[0] - t.dir[0] * u * 0.3 > c.x1 && t.p[0] - t.dir[0] * u * 0.3 < c.x2 && t.p[1] - t.dir[1] * u * 0.3 > c.y1 && t.p[1] - t.dir[1] * u * 0.3 < c.y2))
      .sort((m, n) => area(n) - area(m))[0];
    if (b) deCaja.set(b, [...(deCaja.get(b) || []), t]);
  });
  // Conectores: los cables entran en el rectángulo hasta un círculo. Los de sujeción van fuera, encima o debajo
  const conCables = [...deCaja.keys()];
  const vistasCajas = new Set();
  cajas.filter((c) => {
    const k = [c.x1, c.x2, c.y1, c.y2].map((v) => Math.round(v / tol)).join();
    if (vistasCajas.has(k) || c.x2 - c.x1 > u * 8 || conCables.includes(c)) return false;
    vistasCajas.add(k);
    return true;
  }).forEach((c) => {
    const dentro = libres.filter((t) => !enUso.has(t) && t.dir[0] && t.p[0] > c.x1 + tol && t.p[0] < c.x2 - tol
      && (t.p[0] - t.dir[0] * u * 9 < c.x1 || t.p[0] - t.dir[0] * u * 9 > c.x2));
    const filas = dentro.filter((t) => t.p[1] > c.y1 && t.p[1] < c.y2);
    if (filas.length < 4) return;
    deCaja.set(c, dentro.filter((t) => t.p[1] > c.y1 - u * 3 && t.p[1] < c.y2 + u * 3));
  });
  const chips = [...deCaja.keys()];
  const titulos = refs.filter((t) => !leidas.has(t.texto) && (!DOS_EXTREMOS.test(t.texto) || /^(FL|T)\d/.test(t.texto)));
  const tituloDe = emparejar(chips, titulos, (b, t) => separacion(b, t.b) + (t.b.y1 < b.y1 ? u : 0), u * 4.5);
  chips.forEach((b, i) => {
    if (!tituloDe.has(i)) return;
    const ref = titulos[tituloDe.get(i)].texto;
    const patas = deCaja.get(b);
    const cerca = [...new Set(patas.flatMap((t) => cercaDe.en(t.p, u * 4)))].map((k) => numeros[k])
      .filter((n) => !(n.b.x1 > b.x1 && n.b.x2 < b.x2 && n.b.y1 > b.y1 && n.b.y2 < b.y2));
    leidas.add(ref);
    const num = emparejar(patas, cerca, (t, n) => {
      const c = [(n.b.x1 + n.b.x2) / 2, (n.b.y1 + n.b.y2) / 2];
      const fuera = -((c[0] - t.p[0]) * t.dir[0] + (c[1] - t.p[1]) * t.dir[1]);
      const alto = t.dir[0] ? c[1] - t.p[1] : Math.abs(c[0] - t.p[0]); // va encima del cable, o a un lado si es vertical
      return fuera < 0 || alto < -u * 0.1 || alto > u * 1.1 ? 99 * u : alto + fuera * 0.2;
    }, u * 1.6);
    patas.forEach((t, k) => {
      const r = red.raiz(t.nodo);
      if (num.has(k)) pines.push({ ref, num: cerca[num.get(k)].texto, nombres: nombres.get(r) || [], grupo: r, sitio: cerca[num.get(k)] });
    });
  });

  return pines;
}
