// utils/pdfArchivo.js
// Lee un PDF objeto por objeto y lo vuelve a escribir. Sirve para reducirlo (utils/pdfReducir.js) sin subirlo a
// ningún sitio ni añadir librerías. Los objetos se buscan recorriendo el archivo, no por su índice, que en muchos
// esquemas descargados está dañado.
//
// Tipos: Map = diccionario, Array = lista, Nombre = /X, Ref = "n 0 R", Cadena = texto, Flujo = diccionario + datos.

export class Nombre { constructor(v) { this.v = v; } }
export class Ref { constructor(n) { this.n = n; } }
export class Cadena { constructor(b) { this.b = b; } }
export class Flujo { constructor(dic, datos) { this.dic = dic; this.datos = datos; } }
export class Orden { constructor(v) { this.v = v; } }

const FIN = new Orden('');
const BLANCO = new Uint8Array(256);
[0, 9, 10, 12, 13, 32].forEach((c) => { BLANCO[c] = 1; });
const CORTE = new Uint8Array(BLANCO);
[...'()<>[]{}/%'].forEach((c) => { CORTE[c.charCodeAt(0)] = 1; });
export const latin = (b, i = 0, f = b.length) => {
  let s = '';
  for (let k = i; k < f; k += 8192) s += String.fromCharCode.apply(null, b.subarray(k, Math.min(f, k + 8192)));
  return s;
};
export const bytes = (s) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
const hex = (c) => (c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1);

/** Lector de fichas de un PDF o del dibujo de una página. */
export class Fichas {
  constructor(b, i = 0, fin = b.length) { this.b = b; this.i = i; this.fin = fin; }

  saltar() {
    const { b, fin } = this;
    for (;;) {
      while (this.i < fin && BLANCO[b[this.i]]) this.i++;
      if (b[this.i] !== 37 || this.i >= fin) return;
      while (this.i < fin && b[this.i] !== 10 && b[this.i] !== 13) this.i++;
    }
  }

  leer() {
    this.saltar();
    const { b, fin } = this;
    if (this.i >= fin) return FIN;
    const c = b[this.i];
    if (c === 47) return this.nombre();
    if (c === 40) return this.cadena();
    if (c === 60) {
      if (b[this.i + 1] !== 60) return this.cadenaHex();
      this.i += 2;
      return this.diccionario();
    }
    if (c === 91) {
      this.i++;
      const lista = [];
      for (;;) {
        const v = this.leer();
        if (v === FIN || (v instanceof Orden && v.v === ']')) return lista;
        if (v instanceof Orden && v.v === 'R' && lista.length >= 2) { const [n] = lista.splice(-2); lista.push(new Ref(n)); } else lista.push(v);
      }
    }
    if (c === 93 || c === 123 || c === 125 || c === 41) { this.i++; return new Orden(String.fromCharCode(c)); }
    if (c === 62) { this.i += b[this.i + 1] === 62 ? 2 : 1; return new Orden('>>'); }
    const inicio = this.i;
    while (this.i < fin && !CORTE[b[this.i]]) this.i++;
    const s = latin(b, inicio, this.i);
    if ((c >= 48 && c <= 57) || c === 45 || c === 46 || c === 43) { const n = Number(s); return Number.isNaN(n) ? (parseFloat(s) || 0) : n; }
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (s === 'null') return null;
    return new Orden(s);
  }

  nombre() {
    const { b, fin } = this;
    const inicio = ++this.i;
    while (this.i < fin && !CORTE[b[this.i]]) this.i++;
    return new Nombre(latin(b, inicio, this.i)); // se conserva escrito como venía, con sus #xx
  }

  cadena() {
    const { b, fin } = this;
    const s = [];
    let nivel = 1;
    this.i++;
    while (this.i < fin) {
      let c = b[this.i++];
      if (c === 40) nivel++;
      else if (c === 41) { if (--nivel === 0) break; } else if (c === 92) {
        c = b[this.i++];
        const k = 'nrtbf'.indexOf(String.fromCharCode(c));
        if (k >= 0) c = [10, 13, 9, 8, 12][k];
        else if (c >= 48 && c <= 55) {
          c -= 48;
          for (let j = 0; j < 2 && b[this.i] >= 48 && b[this.i] <= 55; j++) c = c * 8 + b[this.i++] - 48;
        } else if (c === 13) { if (b[this.i] === 10) this.i++; continue; } else if (c === 10) continue;
      } else if (c === 13) { if (b[this.i] === 10) this.i++; c = 10; }
      s.push(c & 255);
    }
    return new Cadena(Uint8Array.from(s));
  }

  cadenaHex() {
    const { b, fin } = this;
    const s = [];
    let alto = -1;
    this.i++;
    while (this.i < fin && b[this.i] !== 62) {
      const h = hex(b[this.i++]);
      if (h < 0) continue;
      if (alto < 0) alto = h; else { s.push(alto * 16 + h); alto = -1; }
    }
    this.i++;
    if (alto >= 0) s.push(alto * 16);
    return new Cadena(Uint8Array.from(s));
  }

  diccionario() {
    const dic = new Map();
    const fila = [];
    for (;;) {
      const v = this.leer();
      if (v === FIN || (v instanceof Orden && v.v === '>>')) break;
      if (v instanceof Orden && v.v === 'R' && fila.length >= 2) { const [n] = fila.splice(-2); fila.push(new Ref(n)); } else fila.push(v);
    }
    for (let k = 0; k + 1 < fila.length; k += 2) if (fila[k] instanceof Nombre) dic.set(fila[k].v, fila[k + 1]);
    return dic;
  }
}

const pasar = async (datos, conversor) => new Uint8Array(await new Response(new Blob([datos]).stream().pipeThrough(conversor)).arrayBuffer());
export const comprimir = (datos) => pasar(datos, new CompressionStream('deflate'));
/** null si está dañado: el dato se deja como venía. */
export const descomprimir = (datos) => pasar(datos, new DecompressionStream('deflate')).catch(() => null);

const buscar = (b, s, i) => {
  const [a, ...resto] = bytes(s);
  for (let k = b.indexOf(a, i); k >= 0; k = b.indexOf(a, k + 1)) if (resto.every((c, j) => b[k + 1 + j] === c)) return k;
  return -1;
};

/** { objetos: Map n -> valor, trailer } */
export async function leerPdf(b) {
  const objetos = new Map();
  const largos = []; // flujos cuyo largo está en otro objeto
  let trailer = new Map();
  const anotarTrailer = (d) => { if (d.get('Root')) trailer = new Map([...trailer, ...d]); };
  let i = 0;
  const digito = (c) => c >= 48 && c <= 57;
  for (;;) {
    const o = buscar(b, 'obj', i);
    const t = buscar(b.subarray(0, o < 0 ? b.length : o), 'trailer', i);
    if (t >= 0) { const d = new Fichas(b, t + 7).leer(); if (d instanceof Map) anotarTrailer(d); }
    if (o < 0) break;
    i = o + 3;
    let k = o - 1;
    while (k >= 0 && BLANCO[b[k]]) k--;
    const g = k;
    while (k >= 0 && digito(b[k])) k--;
    if (k === g || !BLANCO[b[k]]) continue;
    while (k >= 0 && BLANCO[b[k]]) k--;
    const f = k;
    while (k >= 0 && digito(b[k])) k--;
    if (k === f) continue;
    const n = Number(latin(b, k + 1, f + 1));
    const fichas = new Fichas(b, o + 3);
    let valor = fichas.leer();
    if (valor instanceof Orden) continue;
    if (valor instanceof Map) {
      fichas.saltar();
      const a = fichas.i;
      if (latin(b, a, a + 6) === 'stream') {
        const inicio = a + 6 + (b[a + 6] === 13 && b[a + 7] === 10 ? 2 : 1);
        const largo = valor.get('Length');
        const cierra = (l) => typeof l === 'number' && /^\s*endstream/.test(latin(b, inicio + l, inicio + l + 14));
        let fin = cierra(largo) ? inicio + largo : buscar(b, 'endstream', inicio);
        if (fin < 0) fin = b.length;
        valor = new Flujo(valor, b.subarray(inicio, fin));
        if (largo instanceof Ref) largos.push([valor, inicio, largo.n, cierra]);
        fichas.i = fin + 9;
        if (valor.dic.get('Type')?.v === 'XRef') { anotarTrailer(valor.dic); i = fichas.i; continue; }
      }
    }
    if (valor && typeof valor === 'object') valor.gen = Number(latin(b, k + 1, g + 1).trim().split(/\s+/)[1]) || 0;
    objetos.delete(n);
    objetos.set(n, valor);
    i = Math.max(i, fichas.i);
  }
  largos.forEach(([flujo, inicio, n, cierra]) => { const l = objetos.get(n); if (cierra(l)) flujo.datos = b.subarray(inicio, inicio + l); });

  if (trailer.get('Encrypt')) {
    const { descifrar } = await import('./pdfCifrado');
    await descifrar(objetos, trailer);
  }
  // Objetos agrupados dentro de un flujo
  for (const [n, o] of [...objetos]) {
    if (!(o instanceof Flujo) || o.dic.get('Type')?.v !== 'ObjStm') continue;
    objetos.delete(n);
    const d = o.dic.get('Filter') ? await descomprimir(o.datos) : o.datos;
    if (!d) throw new Error('El PDF está dañado.');
    const cabeza = new Fichas(d);
    const primero = o.dic.get('First');
    const lista = Array.from({ length: o.dic.get('N') }, () => [cabeza.leer(), cabeza.leer()]);
    lista.forEach(([m, donde]) => { if (!objetos.has(m)) objetos.set(m, new Fichas(d, primero + donde).leer()); });
  }
  if (!trailer.get('Root')) {
    const raiz = [...objetos].find(([, o]) => o instanceof Map && o.get('Type')?.v === 'Catalog');
    if (!raiz) throw new Error('No se reconoce el contenido del PDF.');
    trailer.set('Root', new Ref(raiz[0]));
  }
  return { objetos, trailer };
}

export const corto = (v, decimales = 12) => {
  if (Number.isInteger(v)) return String(v);
  const s = v.toFixed(decimales).replace(/\.?0+$/, '').replace(/^(-?)0\./, '$1.');
  return s === '-0' || s === '-' || s === '' ? '0' : s;
};

/** Escribe un valor lo más corto posible. `num(n)`: número nuevo de cada referencia. */
export function escribir(v, num, decimales = 12) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return corto(v, decimales);
  if (typeof v === 'boolean') return String(v);
  if (v instanceof Nombre) return `/${v.v}`;
  if (v instanceof Ref) return `${num(v.n)} 0 R`;
  if (v instanceof Orden) return v.v;
  if (v instanceof Cadena) return `(${latin(v.b).replace(/[\\()\r]/g, (c) => (c === '\r' ? '\\r' : `\\${c}`))})`;
  if (Array.isArray(v)) return `[${v.map((x) => escribir(x, num, decimales)).reduce((s, x) => s + (s && !/[[\](/<>]$/.test(s) && !/^[[(/<]/.test(x) ? ' ' : '') + x, '')}]`;
  return `<<${[...v].map(([k, x]) => { const t = escribir(x, num, decimales); return `/${k}${/^[[(/<]/.test(t) ? '' : ' '}${t}`; }).join('')}>>`;
}

/** Arma el archivo: los objetos sin datos van agrupados y comprimidos. */
export async function escribirPdf(objetos, raiz) {
  const orden = [...objetos.keys()].sort((a, b) => (objetos.get(a) instanceof Flujo) - (objetos.get(b) instanceof Flujo));
  const nuevo = new Map(orden.map((n, i) => [n, i + 1]));
  const num = (n) => nuevo.get(n) ?? 0;
  const partes = [bytes('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n')];
  let largo = partes[0].length;
  const poner = (p) => { partes.push(p); largo += p.length; };
  const entradas = [[0, 0, 65535]];
  const ponerFlujo = (n, dic, datos) => {
    entradas[n] = [1, largo, 0];
    dic.set('Length', datos.length);
    poner(bytes(`${n} 0 obj\n${escribir(dic, num)}stream\n`));
    poner(datos);
    poner(bytes('\nendstream endobj\n'));
  };
  const sueltos = orden.filter((n) => !(objetos.get(n) instanceof Flujo));
  let siguiente = orden.length + 1;
  for (let i = 0; i < sueltos.length; i += 2000) {
    const grupo = sueltos.slice(i, i + 2000);
    let cabeza = '';
    let cuerpo = '';
    const contenedor = siguiente++;
    grupo.forEach((n, k) => {
      cabeza += `${num(n)} ${cuerpo.length} `;
      cuerpo += `${escribir(objetos.get(n), num)} `;
      entradas[num(n)] = [2, contenedor, k];
    });
    const dic = new Map([['Type', new Nombre('ObjStm')], ['N', grupo.length], ['First', cabeza.length], ['Filter', new Nombre('FlateDecode')]]);
    ponerFlujo(contenedor, dic, await comprimir(bytes(cabeza + cuerpo)));
  }
  orden.filter((n) => objetos.get(n) instanceof Flujo).forEach((n) => { const o = objetos.get(n); ponerFlujo(num(n), new Map(o.dic), o.datos); });

  const inicio = largo;
  entradas[siguiente] = [1, inicio, 0];
  const tabla = new Uint8Array(entradas.length * 7);
  for (let n = 0; n < entradas.length; n++) {
    const [tipo, a, c] = entradas[n] || [0, 0, 0];
    tabla.set([tipo, a >>> 24, a >>> 16, a >>> 8, a, c >>> 8, c], n * 7);
  }
  const datos = await comprimir(tabla);
  const dic = new Map([['Type', new Nombre('XRef')], ['Size', entradas.length], ['W', [1, 4, 2]], ['Root', raiz], ['Filter', new Nombre('FlateDecode')], ['Length', datos.length]]);
  poner(bytes(`${siguiente} 0 obj\n${escribir(dic, num)}stream\n`));
  poner(datos);
  poner(bytes(`\nendstream endobj\nstartxref\n${inicio}\n%%EOF\n`));
  const salida = new Uint8Array(largo);
  let p = 0;
  partes.forEach((x) => { salida.set(x, p); p += x.length; });
  return salida;
}
