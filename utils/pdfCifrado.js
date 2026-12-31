// utils/pdfCifrado.js
// Muchos esquemas vienen cifrados aunque se abran sin contraseña. Así no se pueden comprimir: primero hay que leer
// su contenido real. Solo funciona con los que se abren sin contraseña; si la piden, se avisa y no se toca nada.

import { Cadena, Flujo } from './pdfArchivo';

const RELLENO = [0x28, 0xBF, 0x4E, 0x5E, 0x4E, 0x75, 0x8A, 0x41, 0x64, 0x00, 0x4E, 0x56, 0xFF, 0xFA, 0x01, 0x08, 0x2E, 0x2E, 0x00, 0xB6, 0xD0, 0x68, 0x3E, 0x80, 0x2F, 0x0C, 0xA9, 0xFE, 0x64, 0x53, 0x69, 0x7A];
const GIROS = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
const SENOS = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0);

export function md5(b) {
  const n = ((b.length + 8) >> 6) + 1;
  const m = new Uint8Array(n * 64);
  m.set(b);
  m[b.length] = 128;
  const v = new DataView(m.buffer);
  v.setUint32(n * 64 - 8, b.length * 8, true);
  const h = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
  for (let k = 0; k < n; k++) {
    let [a, x, c, d] = h;
    for (let i = 0; i < 64; i++) {
      const r = i >> 4;
      const f = [(x & c) | (~x & d), (d & x) | (~d & c), x ^ c ^ d, c ^ (x | ~d)][r];
      const g = [i, (5 * i + 1) & 15, (3 * i + 5) & 15, (7 * i) & 15][r];
      const s = (a + f + SENOS[i] + v.getInt32(k * 64 + g * 4, true)) | 0;
      const giro = GIROS[r * 4 + (i & 3)];
      [a, d, c, x] = [d, c, x, (x + ((s << giro) | (s >>> (32 - giro)))) | 0];
    }
    [a, x, c, d].forEach((y, i) => { h[i] = (h[i] + y) | 0; });
  }
  const s = new DataView(new ArrayBuffer(16));
  h.forEach((y, i) => s.setInt32(i * 4, y, true));
  return new Uint8Array(s.buffer);
}

export function rc4(clave, datos) {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i] + clave[i % clave.length]) & 255; [s[i], s[j]] = [s[j], s[i]]; }
  const r = new Uint8Array(datos.length);
  for (let k = 0, i = 0, j = 0; k < r.length; k++) {
    i = (i + 1) & 255;
    const t = s[i];
    j = (j + t) & 255;
    s[i] = s[j];
    s[j] = t;
    r[k] = datos[k] ^ s[(s[i] + t) & 255];
  }
  return r;
}

const unir = (...p) => { const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; p.forEach((x) => { r.set(x, i); i += x.length; }); return r; };
const llave = (k) => crypto.subtle.importKey('raw', k, 'AES-CBC', false, ['encrypt', 'decrypt']);
const cifrarAes = async (k, iv, d) => new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, k, d));

/** AES-CBC sin exigir un relleno correcto: se le añade un bloque que lo completa. */
async function abrirAes(k, iv, datos) {
  const d = datos.subarray(0, datos.length & ~15);
  if (d.length === 0) return d;
  const cierre = await cifrarAes(k, d.slice(-16), new Uint8Array(0));
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, k, unir(d, cierre)));
}
async function abrirDato(k, datos) {
  if (datos.length < 32) return new Uint8Array(0);
  const r = await abrirAes(k, datos.slice(0, 16), datos.subarray(16));
  const sobra = r[r.length - 1];
  return sobra >= 1 && sobra <= 16 ? r.subarray(0, r.length - sobra) : r;
}

const sha = async (n, d) => new Uint8Array(await crypto.subtle.digest(`SHA-${n}`, d));
/** Resumen de la revisión 6 (PDF 2.0). La 5 usa solo el primer paso. */
async function resumen(sal, r6) {
  let k = await sha(256, sal);
  if (!r6) return k;
  for (let i = 0, ultimo = 0; i < 64 || ultimo > i - 32; i++) {
    const largo = new Uint8Array(k.length * 64);
    for (let j = 0; j < 64; j++) largo.set(k, j * k.length);
    const e = (await cifrarAes(await llave(k.slice(0, 16)), k.slice(16, 32), largo)).slice(0, -16);
    k = await sha([256, 384, 512][e.subarray(0, 16).reduce((s, x) => s + x, 0) % 3], e);
    ultimo = e[e.length - 1];
  }
  return k.slice(0, 32);
}

const iguales = (a, b) => a.every((x, i) => x === b[i]);
const CON_CLAVE = 'Este PDF pide contraseña: no se puede reducir.';

export async function descifrar(objetos, trailer) {
  const ref = trailer.get('Encrypt');
  const de = (v) => (v?.n !== undefined && !(v instanceof Map) ? objetos.get(v.n) : v);
  const e = de(ref);
  const [V, R] = [e.get('V'), e.get('R')];
  if (e.get('Filter')?.v !== 'Standard' || ![1, 2, 4, 5].includes(V)) throw new Error('Este PDF usa una protección que no se reconoce.');
  const metodo = V >= 4 ? de(de(e.get('CF'))?.get(e.get('StmF')?.v))?.get('CFM')?.v || 'None' : 'V2';
  const [O, U] = [de(e.get('O')).b, de(e.get('U')).b];
  let clave;
  if (V === 5) {
    if (!iguales(await resumen(U.slice(32, 40), R === 6), U)) throw new Error(CON_CLAVE);
    clave = await abrirAes(await llave(await resumen(U.slice(40, 48), R === 6)), new Uint8Array(16), de(e.get('UE')).b.slice(0, 32));
  } else {
    const n = R === 2 ? 5 : (e.get('Length') || 40) / 8;
    const P = new Uint8Array(new Int32Array([e.get('P') | 0]).buffer);
    const id = de(trailer.get('ID'))?.[0]?.b || new Uint8Array(0);
    clave = md5(unir(RELLENO, O.slice(0, 32), P, id, R >= 4 && e.get('EncryptMetadata') === false ? [255, 255, 255, 255] : []));
    if (R >= 3) for (let i = 0; i < 50; i++) clave = md5(clave.subarray(0, n));
    clave = clave.slice(0, n);
    let prueba = R === 2 ? rc4(clave, Uint8Array.from(RELLENO)) : md5(unir(RELLENO, id));
    if (R >= 3) for (let i = 0; i < 20; i++) prueba = rc4(clave.map((x) => x ^ i), prueba);
    if (!iguales(prueba, U)) throw new Error(CON_CLAVE);
  }
  if (metodo === 'None') return;

  const comun = V === 5 ? await llave(clave) : null;
  const abridor = async (n, gen) => {
    if (comun) return (d) => abrirDato(comun, d);
    const k = md5(unir(clave, [n & 255, (n >> 8) & 255, (n >> 16) & 255, gen & 255, (gen >> 8) & 255], metodo === 'AESV2' ? [0x73, 0x41, 0x6C, 0x54] : [])).slice(0, Math.min(16, clave.length + 5));
    if (metodo !== 'AESV2') return (d) => rc4(k, d);
    const aes = await llave(k);
    return (d) => abrirDato(aes, d);
  };
  const recorrer = async (v, abrir) => {
    if (v instanceof Cadena) v.b = await abrir(v.b);
    else if (Array.isArray(v)) for (const x of v) await recorrer(x, abrir);
    else if (v instanceof Map) for (const x of v.values()) await recorrer(x, abrir);
  };
  const lista = [...objetos].filter(([, o]) => o !== e);
  for (let i = 0; i < lista.length; i += 64) {
    await Promise.all(lista.slice(i, i + 64).map(async ([n, o]) => {
      if (!(o instanceof Flujo) && !(o instanceof Map) && !Array.isArray(o) && !(o instanceof Cadena)) return;
      const abrir = await abridor(n, o.gen || 0);
      if (o instanceof Flujo) {
        await recorrer(o.dic, abrir);
        const propio = [de(o.dic.get('Filter'))].flat().some((f) => f?.v === 'Crypt');
        if (!propio) o.datos = await abrir(o.datos);
      } else await recorrer(o, abrir);
    }));
  }
}
