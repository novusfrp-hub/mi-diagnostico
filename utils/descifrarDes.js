// utils/descifrarDes.js
// Descifrado DES estándar (ECB) en el navegador: Web Crypto no lo incluye y los .pcb de XZZ lo usan en sus piezas.

const CAJAS = [
  'e4d12fb83a6c5907 0f74e2d1a6cb9538 41e8d62bfc973a50 fc8249175b3ea06d',
  'f18e6b34972dc05a 3d47f28ec01a69b5 0e7ba4d158c6932f d8a13f42b67c05e9',
  'a09e63f51dc7b428 d709346a285ecbf1 d6498f30b12c5ae7 1ad069874fe3b52c',
  '7de3069a1285bc4f d8b56f03472c1ae9 a690cb7df13e5284 3f06a1d8945bc72e',
  '2c417ab6853fd0e9 eb2c47d150fa3986 421bad78f9c5630e b8c71e2d6f09a453',
  'c1af92680d34e75b af427c9561de0b38 9ef528c3704a1db6 432c95fabe17608d',
  '4b2ef08d3c975a61 d0b7491ae35c2f86 14bdc37eaf680592 6bd814a7950fe23c',
  'd2846fb1a93e50c7 1fd8a374c56b0e92 7b419ce206adf358 21e74a8dfc90356b'
].map((c) => c.split(' ').map((fila) => [...fila].map((h) => parseInt(h, 16))));
const P = [16, 7, 20, 21, 29, 12, 28, 17, 1, 15, 23, 26, 5, 18, 31, 10, 2, 8, 24, 14, 32, 27, 3, 9, 19, 13, 30, 6, 22, 11, 4, 25];
const PC1 = [57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18, 10, 2, 59, 51, 43, 35, 27, 19, 11, 3, 60, 52, 44, 36,
  63, 55, 47, 39, 31, 23, 15, 7, 62, 54, 46, 38, 30, 22, 14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 28, 20, 12, 4];
const PC2 = [14, 17, 11, 24, 1, 5, 3, 28, 15, 6, 21, 10, 23, 19, 12, 4, 26, 8, 16, 7, 27, 20, 13, 2,
  41, 52, 31, 37, 47, 55, 30, 40, 51, 45, 33, 48, 44, 49, 39, 56, 34, 53, 46, 42, 50, 36, 29, 32];
const GIROS = [1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1];

// Cada caja con su permutación ya aplicada: una consulta por grupo de 6 bits
const tablas = () => CAJAS.map((caja, n) => Int32Array.from({ length: 64 }, (_, v) => {
  const valor = caja[((v >> 4) & 2) | (v & 1)][(v >> 1) & 15] << (28 - 4 * n);
  return P.reduce((sal, de, i) => sal | (((valor >>> (32 - de)) & 1) << (31 - i)), 0);
}));

const subclaves = (clave) => {
  const bits = PC1.map((b) => (clave[(b - 1) >> 3] >> (7 - ((b - 1) & 7))) & 1);
  let [c, d] = [bits.slice(0, 28), bits.slice(28)];
  return GIROS.map((g) => {
    c = [...c.slice(g), ...c.slice(0, g)];
    d = [...d.slice(g), ...d.slice(0, g)];
    const cd = [...c, ...d];
    return Array.from({ length: 8 }, (_, i) => PC2.slice(i * 6, i * 6 + 6).reduce((v, b) => (v << 1) | cd[b - 1], 0));
  });
};

/** Devuelve una función que descifra bloques enteros de 8 bytes; lo que sobre al final se descarta. */
export function crearDescifradorDes(clave) {
  const sp = tablas();
  const rondas = Int32Array.from(subclaves(clave).reverse().flat());
  return (datos) => {
    const largo = datos.length & ~7;
    const salida = new Uint8Array(largo);
    const ver = new DataView(datos.buffer, datos.byteOffset, datos.byteLength);
    const poner = new DataView(salida.buffer);
    for (let p = 0; p < largo; p += 8) {
      let l = ver.getInt32(p);
      let r = ver.getInt32(p + 4);
      let t = ((l >>> 4) ^ r) & 0x0f0f0f0f; r ^= t; l ^= t << 4;
      t = ((l >>> 16) ^ r) & 0xffff; r ^= t; l ^= t << 16;
      t = ((r >>> 2) ^ l) & 0x33333333; l ^= t; r ^= t << 2;
      t = ((r >>> 8) ^ l) & 0x00ff00ff; l ^= t; r ^= t << 8;
      t = ((l >>> 1) ^ r) & 0x55555555; r ^= t; l ^= t << 1;
      for (let k = 0; k < 128; k += 8) {
        let f = 0;
        for (let i = 0; i < 8; i++) {
          const g = (4 * i + 5) & 31;
          f |= sp[i][(((r << g) | (r >>> (32 - g))) & 63) ^ rondas[k + i]];
        }
        t = l ^ f; l = r; r = t;
      }
      t = l; l = r; r = t;
      t = ((l >>> 1) ^ r) & 0x55555555; r ^= t; l ^= t << 1;
      t = ((r >>> 8) ^ l) & 0x00ff00ff; l ^= t; r ^= t << 8;
      t = ((r >>> 2) ^ l) & 0x33333333; l ^= t; r ^= t << 2;
      t = ((l >>> 16) ^ r) & 0xffff; r ^= t; l ^= t << 16;
      t = ((l >>> 4) ^ r) & 0x0f0f0f0f; r ^= t; l ^= t << 4;
      poner.setInt32(p, l);
      poner.setInt32(p + 4, r);
    }
    return salida;
  };
}
