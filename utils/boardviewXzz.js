// utils/boardviewXzz.js
// .pcb de XZZ (XinZhiZao), leído en el navegador. Las dos caras vienen dibujadas una al lado de la otra, cada una
// vista de frente: aquí se pliegan para que la Cara B quede detrás de la Cara A, como en los demás formatos.
// Estructura y clave de las piezas: lector publicado en github.com/OpenBoardView/OpenBoardView/pull/309

import { crearDescifradorDes } from './descifrarDes';
import { armarPlaca } from './boardviewFormatos';

const CLAVE_PIEZAS = [0xdc, 0xfc, 0x12, 0xac, 0, 0, 0, 0];
const MARCA_LECTURAS = [...'v6v6555v6v6'].map((c) => c.charCodeAt(0));
const CAPA_BORDE = 28;
const UNIDAD = 10000;

const TIPOS = [
  [/^(CONN|CN|J)(?![A-Z])/, 'Conector'],
  [/^CAP/, 'Capacitor'],
  [/^(RES|RPAK)/, 'Resistencia'],
  [/^(IND|FB|FL|L)(?![A-Z])/, 'Bobina'],
  [/^(DIO|LED)/, 'Diodo']
];
const NOMBRE_CONOCIDO = /^(U|IC|J|CN|TP|PT|D|L|FL|FB|Q|R|C)\d/;

/** Muchas piezas se llaman "N1266" y no dicen qué son: con dos pads, a tierra se toma por capacitor y en serie por resistencia. */
function tipoDePieza(nombre, grupo, pines) {
  if (pines.length === 1) return 'TestPoint';
  if (NOMBRE_CONOCIDO.test(nombre)) return undefined; // lo decide el nombre, como en los demás formatos
  const porGrupo = TIPOS.find(([t]) => t.test(grupo))?.[1];
  if (porGrupo) return porGrupo;
  if (pines.length > 2) return 'IC';
  return pines.some((q) => q.red === 'GND') ? 'Capacitor' : 'Resistencia';
}

export const esXzz = (bytes) => bytes.length > 0x40 && [...'XZZPCB'].every((c, i) => (bytes[i] ^ bytes[0x10]) === c.charCodeAt(0));

const buscar = (bytes, marca) => {
  for (let i = bytes.indexOf(marca[0]); i >= 0; i = bytes.indexOf(marca[0], i + 1)) {
    if (marca.every((b, j) => bytes[i + j] === b)) return i;
  }
  return -1;
};

const decodificar = (bytes) => {
  try {
    return new TextDecoder('gb18030').decode(bytes);
  } catch {
    return new TextDecoder('latin1').decode(bytes);
  }
};

/** "711" (mV) -> "0.711"; "OL" se conserva. Lo que no es una lectura devuelve ''. */
const lecturaDiodo = (texto) => {
  const t = texto.trim();
  if (/^OL$/i.test(t)) return 'OL';
  if (!/^\d+(\.\d+)?$/.test(t)) return '';
  const n = Number(t);
  return (t.includes('.') ? n : n / 1000).toFixed(3);
};

/** Lecturas del final del archivo: "=711=N485(D9)" por pin, o "NET=0.5" por línea. */
function leerLecturas(texto) {
  const porPin = new Map();
  const porRed = new Map();
  texto.split(/\r?\n/).forEach((linea) => {
    const pin = linea.match(/^=([^=]*)=(.+)\(([^()]*)\)\s*$/);
    const red = pin ? null : linea.match(/^([^=]+)=([^=]*)$/);
    const valor = lecturaDiodo((pin ? pin[1] : red?.[2]) || '');
    if (!valor) return;
    if (pin) porPin.set(`${pin[2].toUpperCase()}\n${pin[3]}`, valor);
    else porRed.set(red[1].trim().toUpperCase(), valor);
  });
  return { porPin, porRed };
}

/**
 * El archivo mide unos pocos pads de cada línea y todos los de una línea dan lo mismo: la lectura pasa a los demás.
 * Si las de una misma línea no coinciden, no se reparte. Devuelve cuántos pads quedan con valor.
 */
const DIFERENCIA_NORMAL = 0.02; // V
function repartirLecturas(piezas) {
  const lineas = new Map();
  const pines = piezas.flatMap((p) => p.pines);
  pines.forEach((q) => {
    if (q.diodo && q.red !== 'NC') lineas.set(q.red, [...(lineas.get(q.red) || []), q.diodo]);
  });
  let total = 0;
  pines.forEach((q) => {
    const vistas = q.diodo || q.red === 'GND' ? null : lineas.get(q.red);
    if (vistas) {
      const numeros = vistas.map(Number);
      const iguales = vistas.every((v) => v === vistas[0]) || Math.max(...numeros) - Math.min(...numeros) <= DIFERENCIA_NORMAL;
      if (iguales) q.diodo = vistas[0]; // con OL y números mezclados la resta es NaN: no se reparte
    }
    if (q.diodo) total++;
  });
  return total;
}

const puntosDeArco = (cx, cy, r, desde, hasta) => {
  let giro = hasta - desde;
  if (Math.abs(giro) < 359.5) giro = ((giro % 360) + 540) % 360 - 180; // el archivo no dice el sentido: el lado corto
  const pasos = Math.max(2, Math.ceil(Math.abs(giro) / 12));
  return Array.from({ length: pasos + 1 }, (_, i) => {
    const a = ((desde + (giro * i) / pasos) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
};

const centro = (pines, eje) => pines.reduce((s, q) => s + q[eje], 0) / pines.length;

/**
 * Línea de pliegue entre las dos caras, o null si el archivo trae una sola. El borde de una es el espejo del de la otra,
 * y ningún lado recto cruza de una a la otra.
 */
function buscarPliegue(borde) {
  const puntos = borde.flatMap((pts) => [pts[0], pts[pts.length - 1]]);
  if (puntos.length < 8) return null;
  const clave = (x, y) => `${Math.round(x / 4)},${Math.round(y / 4)}`;
  const hay = new Set(puntos.map(([x, y]) => clave(x, y)));
  const cerca = (x, y) => [-4, 0, 4].some((a) => [-4, 0, 4].some((b) => hay.has(clave(x + a, y + b))));
  let mejor = null;
  [0, 1].forEach((e) => {
    const vals = puntos.map((p) => p[e]);
    const suma = Math.min(...vals) + Math.max(...vals);
    const medio = suma / 2;
    const iguales = puntos.filter(([x, y]) => (e === 0 ? cerca(suma - x, y) : cerca(x, suma - y))).length / puntos.length;
    const cruza = borde.some((pts) => pts.slice(1).some((b, i) => {
      const a = pts[i];
      const recto = Math.abs(a[1 - e] - b[1 - e]) < 2;
      return recto && Math.min(a[e], b[e]) < medio - 8 && Math.max(a[e], b[e]) > medio + 8;
    }));
    if (!cruza && iguales > 0.8 && iguales > (mejor?.iguales || 0)) mejor = { eje: e === 0 ? 'x' : 'y', e, suma, medio, iguales };
  });
  return mejor;
}

export function leerXzz(original) {
  const bytes = new Uint8Array(original);
  const fin = buscar(bytes, MARCA_LECTURAS);
  const mascara = bytes[0x10];
  if (mascara) for (let i = 0, n = fin < 0 ? bytes.length : fin; i < n; i++) bytes[i] ^= mascara;
  const { porPin, porRed } = leerLecturas(fin < 0 ? '' : decodificar(bytes.subarray(fin)));

  const ver = new DataView(bytes.buffer);
  const u32 = (p) => ver.getUint32(p, true);
  const medida = (p) => ver.getInt32(p, true) / UNIDAD;
  const texto = (v, p, n) => decodificar(v.subarray(p, p + n)).split('\0').join('').trim();

  const redes = new Map();
  const inicioRedes = u32(0x28) + 0x20;
  for (let p = inicioRedes + 4, n = p + u32(inicioRedes); p + 8 <= n;) {
    const largo = u32(p);
    if (largo < 8) break;
    const nombre = texto(bytes, p + 8, largo - 8).toUpperCase();
    redes.set(u32(p + 4), !nombre || nombre === 'UNCONNECTED' ? 'NC' : nombre);
    p += largo;
  }

  const descifrar = crearDescifradorDes(CLAVE_PIEZAS);
  const piezas = [];
  const borde = [];
  let puntosPrueba = 0;

  const leerPieza = (d) => {
    const v = new DataView(d.buffer);
    const largo = Math.min(d.length, v.getUint32(0, true) + 4);
    const nGrupo = v.getUint32(22, true);
    const grupo = texto(d, 26, nGrupo).toUpperCase();
    let nombre = '';
    const pines = [];
    for (let p = 26 + nGrupo; p + 5 <= largo;) {
      const clase = d[p];
      if (clase === 0) { p++; continue; }
      const n = v.getUint32(p + 1, true);
      const q = p + 5;
      if (q + n > d.length) break;
      if (clase === 6 && !nombre && n > 30) nombre = texto(d, q + 30, v.getUint32(q + 26, true)).toUpperCase();
      if (clase === 9 && n >= 60) {
        const nId = v.getUint32(q + 20, true);
        const f = q + 24 + nId;
        const id = texto(d, q + 24, nId);
        const [w, h] = [v.getUint32(f, true) / UNIDAD, v.getUint32(f + 4, true) / UNIDAD];
        const a = (v.getInt32(q + 16, true) / UNIDAD * Math.PI) / 180;
        const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
        pines.push({
          id: id || String(pines.length + 1),
          red: redes.get(v.getUint32(f + 32, true)) || 'NC',
          x: v.getInt32(q + 4, true) / UNIDAD,
          y: v.getInt32(q + 8, true) / UNIDAD,
          w: w * c + h * s,
          h: w * s + h * c,
          redondo: d[f + 8] === 1 && Math.abs(w - h) < 0.5
        });
      }
      p = q + n;
    }
    piezas.push({ nombre, tipo: tipoDePieza(nombre, grupo, pines), pines });
  };

  const inicio = u32(0x20) + 0x20;
  for (let p = inicio + 4, n = Math.min(bytes.length, p + u32(inicio)); p + 5 <= n;) {
    const clase = bytes[p];
    const largo = u32(p + 1);
    const q = p + 5;
    if (clase === 7) leerPieza(descifrar(bytes.subarray(q, q + largo)));
    else if (clase === 5 && u32(q) === CAPA_BORDE) borde.push([[medida(q + 4), medida(q + 8)], [medida(q + 12), medida(q + 16)]]);
    else if (clase === 1 && u32(q) === CAPA_BORDE) borde.push(puntosDeArco(...[4, 8, 12, 16, 20].map((o) => medida(q + o))));
    else if (clase === 9) {
      piezas.push({
        nombre: `PT${++puntosPrueba}`,
        tipo: 'TestPoint',
        pines: [{ id: '1', red: redes.get(u32(q + largo - 4)) || 'NC', x: medida(q + 4), y: medida(q + 8), w: medida(q + 12) || 20, h: medida(q + 12) || 20, redondo: true }]
      });
    }
    p = q + largo;
  }

  const pliegue = buscarPliegue(borde);
  const vistos = new Map();
  piezas.forEach((pieza, i) => {
    pieza.nombre = pieza.nombre || `X${i + 1}`;
    pieza.pines.forEach((q) => {
      const valor = porPin.get(`${pieza.nombre}\n${q.id}`) || porRed.get(q.red);
      if (valor && q.red !== 'GND') q.diodo = valor;
    });
    const veces = (vistos.get(pieza.nombre) || 0) + 1;
    vistos.set(pieza.nombre, veces);
    if (veces > 1) pieza.nombre = `${pieza.nombre}_${veces}`;
    pieza.cara = pliegue && pieza.pines.length > 0 && centro(pieza.pines, pliegue.eje) > pliegue.medio ? 'B' : 'A';
    if (pieza.cara === 'B') pieza.pines.forEach((q) => { q[pliegue.eje] = pliegue.suma - q[pliegue.eje]; });
  });

  const lecturas = repartirLecturas(piezas);

  const bordeA = pliegue ? borde.filter((pts) => (pts[0][pliegue.e] + pts[pts.length - 1][pliegue.e]) / 2 <= pliegue.medio) : borde;
  const placa = armarPlaca(piezas, bordeA);
  placa.stats.lecturas = lecturas;
  return placa;
}
