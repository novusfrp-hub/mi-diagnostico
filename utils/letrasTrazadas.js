// utils/letrasTrazadas.js
// Algunos planos (los de Allegro, por ejemplo) no traen los nombres como texto: cada letra está dibujada con líneas.
// Aquí se reconocen comparando sus trazos con los de esa fuente. No depende del lector de PDF ni del navegador.

// Cada letra: trazos separados por espacio, y cada punto son dos cifras (x, y) en base 36, de 0 a z, dentro de su recuadro.
const FUENTE = {
  0: 'i0b164381c0i1n3r6vbyizoytvwrynziycw8t4o1i0',
  1: '0zzz izi007',
  2: '2672c1j0r1x4z8ybveek7o2u0zzz',
  3: 'ngrfvcx8v5r2k0d163 0s5wbyizoyuwyszpyksinggg',
  4: 'qzq00pzp',
  5: '0u5xayizpyuvyrznxitfodicdd6f80t0',
  6: '0k7gcejdqeugykzoyruvpyizby5u1p0j2c5894g1m0t1x4',
  7: 'gzhrklofs9z000',
  8: 'iznytxxuzqxmtilgeg9f5c3864b1i0o1t4w8ucqflgeg6i2m0q2u6xcyiz',
  9: '3v9ygznytuxpzkzdx8t3o1h0b153270c2g6kbmhnomujzd',
  C: 'x3t1o0i0c275481e0j1o4s8vdyizmzrywwzu',
  L: '000zzz',
  R: 'mizz 0z00m0t2x4z9xdsgmi0i',
  P: '0z00l0s2x6zaxftjlk0k',
  T: '00z0 h0hz',
  U: '000p3uayizqywuzpz0',
  V: '00izz0',
  F: 'mh0h 0z00z0',
  S: '0u7xezlzrxxuzqxmtjmgcf6d395592f0l0r1w4',
  N: '0z00zzz0',
  B: 'ogrftcu8t4q2l0000zpzuxytzpylthog0g',
  I: 'z000 hzh0 zz0z',
  E: 'lh0h zz0z00z0',
  J: '0s4waygznyswxsznz0',
  M: '0z00itz0zz',
  W: '008zh0rzz0',
  A: 'tn6n 0zi0zz',
  H: '000z z0zz 0gzg',
  D: '0z00g0m2r4v8ycziynvrrvmxgz0z',
  K: '000z z00j cczz',
  X: '00zz 0zz0',
  Y: '00gj z0gj gjgz',
  Z: '00z00zzz',
  G: 'mizizsvwqykzdy8w4s1o0j0f1c4884c2i0m0s1w3',
  Q: 'g0800c0n8zjzrvznzcr0g0 jrzz'
};

const MUESTRAS = 20;
const ERROR_MAXIMO = 0.075; // distancia media, con la letra llevada a un cuadro de lado 1

function caja(pts) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x1) x1 = x;
    if (x > x2) x2 = x;
    if (y < y1) y1 = y;
    if (y > y2) y2 = y;
  }
  return { x1, y1, x2, y2 };
}

/** Reparte puntos a la misma distancia a lo largo de los trazos, ya llevados al cuadro de lado 1. */
function muestrear(trazos, b) {
  const w = Math.max(b.x2 - b.x1, 1e-6);
  const h = Math.max(b.y2 - b.y1, 1e-6);
  const tramos = [];
  let largo = 0;
  trazos.forEach((t) => {
    for (let i = 1; i < t.length; i++) {
      const p = [(t[i - 1][0] - b.x1) / w, (t[i - 1][1] - b.y1) / h];
      const q = [(t[i][0] - b.x1) / w, (t[i][1] - b.y1) / h];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d > 0) { tramos.push([p, q, d]); largo += d; }
    }
  });
  const salida = [];
  let k = 0;
  let previo = 0;
  for (let i = 0; i < MUESTRAS && tramos.length > 0; i++) {
    const meta = ((i + 0.5) * largo) / MUESTRAS;
    while (k < tramos.length - 1 && previo + tramos[k][2] < meta) previo += tramos[k++][2];
    const [p, q, d] = tramos[k];
    const f = Math.min(1, (meta - previo) / d);
    salida.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
  }
  return salida;
}

const media = (desde, hasta) => {
  let suma = 0;
  for (const p of desde) {
    let mejor = Infinity;
    for (const q of hasta) {
      const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
      if (d < mejor) mejor = d;
    }
    suma += Math.sqrt(mejor);
  }
  return suma / desde.length;
};

let modelos = null;
function cargarModelos() {
  modelos ||= Object.entries(FUENTE).map(([letra, dibujo]) => {
    const trazos = dibujo.split(' ').map((t) => t.match(/../g).map((p) => [parseInt(p[0], 36), parseInt(p[1], 36)]));
    return { letra, puntos: muestrear(trazos, caja(trazos.flat())) };
  });
  return modelos;
}

function leerLetra(trazos, b, alto) {
  const w = b.x2 - b.x1;
  const h = b.y2 - b.y1;
  if (h < alto * 0.12) return w > alto * 0.15 ? { letra: '-', error: 0 } : null;
  if (h < alto * 0.85 || w < alto * 0.08 || w > alto * 1.3) return null;
  const puntos = muestrear(trazos, b);
  let mejor = null;
  cargarModelos().forEach((m) => {
    const ida = media(puntos, m.puntos);
    if (mejor && ida > mejor.error * 2) return;
    const error = (ida + media(m.puntos, puntos)) / 2;
    if (!mejor || error < mejor.error) mejor = { letra: m.letra, error };
  });
  return mejor.error <= ERROR_MAXIMO ? mejor : null;
}

/** Lee un grupo de trazos girado un ángulo. null si algo de lo que hay no es una letra. */
function leerGirado(trazos, angulo) {
  const c = Math.cos(angulo);
  const s = Math.sin(angulo);
  const rectos = trazos.map((t) => t.map(([x, y]) => [x * c + y * s, y * c - x * s]));
  const todos = rectos.map((t) => ({ t, b: caja(t) }));
  // El guion bajo va por debajo del renglón: no cuenta para la altura de las letras
  const raya = ({ t, b }) => t.length === 2 && b.y2 - b.y1 < (b.x2 - b.x1) * 0.05;
  const cuerpo = todos.filter((x) => !raya(x));
  if (cuerpo.length === 0) return null;
  const total = caja(cuerpo.flatMap((x) => x.t));
  const alto = total.y2 - total.y1;
  const letras = [];
  const bajos = todos.filter((x) => raya(x) && x.b.y1 > total.y2 + alto * 0.05);
  if (bajos.some((x) => x.b.y1 > total.y2 + alto * 0.6)) return null;
  todos.filter((x) => !bajos.includes(x)).sort((p, q) => p.b.x1 - q.b.x1).forEach(({ t, b }) => {
    const u = letras[letras.length - 1];
    if (u && b.x1 <= u.b.x2 + alto * 0.02) {
      u.trazos.push(t);
      u.b = { ...u.b, x2: Math.max(u.b.x2, b.x2), y1: Math.min(u.b.y1, b.y1), y2: Math.max(u.b.y2, b.y2) };
    } else letras.push({ trazos: [t], b });
  });
  let texto = '';
  let error = 0;
  for (const { trazos: propios, b } of letras) {
    const local = { x1: b.x1, x2: b.x2, y1: b.y1 - total.y1, y2: b.y2 - total.y1 };
    const l = leerLetra(propios.map((t) => t.map(([x, y]) => [x, y - total.y1])), local, alto);
    if (!l) return null;
    texto += l.letra;
    error += l.error;
  }
  bajos.sort((p, q) => q.b.x1 - p.b.x1).forEach(({ b }) => {
    const i = letras.filter((l) => l.b.x1 < (b.x1 + b.x2) / 2).length;
    texto = `${texto.slice(0, i)}_${texto.slice(i)}`;
  });
  return { texto, error: error / letras.length };
}

/** El cero y la O son casi iguales: entre letras es una O. */
const separarCeros = (texto) => texto.replace(/[0O]/g, (_, i) => {
  const letra = (ch) => /[A-Z]/.test(ch || '') && ch !== 'O';
  const antes = texto[i - 1];
  const despues = texto[i + 1];
  return letra(despues) && (i === 0 || letra(antes)) ? 'O' : '0';
});

/** Agrupa los trazos seguidos del mismo color que están pegados, como los de una palabra. */
function agrupar(trazos, ladoMaximo) {
  const grupos = [];
  let g = null;
  trazos.forEach(({ color, pts }) => {
    const b = caja(pts);
    const lado = Math.max(b.x2 - b.x1, b.y2 - b.y1);
    if (lado > ladoMaximo || lado === 0) { g = null; return; }
    if (g && g.color === color) {
      const hasta = (o) => Math.hypot(Math.max(0, b.x1 - o.x2, o.x1 - b.x2), Math.max(0, b.y1 - o.y2, o.y1 - b.y2));
      // Tras un guion bajo, que queda apartado, la letra siguiente se compara también con la anterior
      const distancia = g.ant && g.raya ? Math.min(hasta(g.ult), hasta(g.ant) * 0.7) : hasta(g.ult);
      // El "1" empieza por su base, mucho más corta que el resto de la palabra
      if (distancia < g.lado * 0.65 && (lado < g.lado * 2.5 || (g.trazos.length === 1 && distancia === 0 && lado < g.lado * 6))) {
        g.trazos.push(pts);
        g.ant = g.ult;
        g.ult = b;
        g.raya = pts.length === 2;
        g.lado = Math.max(g.lado, lado);
        return;
      }
    }
    g = { color, trazos: [pts], ult: b, lado };
    grupos.push(g);
  });
  return grupos.filter((x) => x.trazos.length > 1);
}

/** Prueba los sentidos posibles de una palabra y se queda con el que mejor encaja. */
function leerPalabra(trazos) {
  const b = caja(trazos.flat());
  const w = b.x2 - b.x1;
  const h = b.y2 - b.y1;
  const angulos = w > h * 1.6 ? [0, Math.PI] : h > w * 1.6 ? [-Math.PI / 2, Math.PI / 2] : [0, -Math.PI / 2, Math.PI / 2, Math.PI];
  if (Math.min(w, h) > Math.max(w, h) * 0.5) angulos.push(...[45, 135, -45, -135].map((a) => (a * Math.PI) / 180));
  let mejor = null;
  angulos.forEach((angulo) => {
    const l = leerGirado(trazos, angulo);
    if (l && (!mejor || l.error < mejor.error)) mejor = { ...l, angulo };
  });
  return mejor && { texto: separarCeros(mejor.texto), x: b.x1, y: b.y1, w, h, angulo: mejor.angulo };
}

/** Textos dibujados con líneas: [{ texto, x, y, w, h, angulo }], con la misma forma que los textos del PDF. */
export function leerLetrasTrazadas(trazos, ladoMaximo) {
  const grupos = agrupar(trazos, ladoMaximo);
  const salida = [];
  grupos.forEach(({ trazos: propios }, i) => {
    let leida = leerPalabra(propios);
    // Dos nombres pegados: el primer trazo del segundo pudo quedar en el primero
    if (!leida && propios.length > 3 && (leida = leerPalabra(propios.slice(0, -1)))) {
      grupos[i + 1]?.trazos.unshift(propios[propios.length - 1]);
    }
    // Dos nombres seguidos leídos como uno ("TP2603TP2604"): se reparten el espacio
    const dos = leida && /^([A-Z]+\d+)([A-Z]+\d+)$/.exec(leida.texto);
    if (dos) {
      const { x, y, w, h, angulo } = leida;
      const parte = dos[1].length / leida.texto.length;
      const tumbado = Math.abs(Math.cos(angulo)) > 0.5;
      const alReves = tumbado ? Math.cos(angulo) < 0 : Math.sin(angulo) < 0;
      [[dos[1], 0, parte], [dos[2], parte, 1 - parte]].forEach(([texto, desde, tramo]) => {
        const d = alReves ? 1 - desde - tramo : desde;
        salida.push(tumbado
          ? { texto, x: x + w * d, y, w: w * tramo, h, angulo }
          : { texto, x, y: y + h * d, w, h: h * tramo, angulo });
      });
    } else if (leida) salida.push(leida);
  });
  return salida;
}
