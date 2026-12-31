// utils/pdfReducir.js
// Deja un esquema en PDF en el menor tamaño posible, en el navegador y sin cambiar su texto ni su dibujo:
//   - quita los logos y las marcas de agua en imagen, los datos ocultos y lo que ninguna página usa;
//   - las fotos de los manuales y las placas escaneadas se conservan, recomprimidas;
//   - une lo repetido, acorta los números del dibujo y comprime todo.
// Después lo vuelve a leer y lo compara con el original (iguales). Si algo cambia, prueba con menos y, si no hay
// manera, se queda con el original.

import { Fichas, Flujo, Nombre, Orden, Ref, bytes, comprimir, corto, descomprimir, escribir, escribirPdf, leerPdf } from './pdfArchivo';
import { abrirDocumentoPdf } from './planoPdfLector';
import { extraerPaginaEsquema } from './esquemaRedesLector';

// Nada de esto se ve en la página
const SOBRA = ['Metadata', 'PieceInfo', 'Thumb', 'StructTreeRoot', 'StructParents', 'StructParent', 'MarkInfo', 'LastModified', 'SpiderInfo', 'Outlines', 'Names', 'OpenAction', 'AA', 'Threads', 'B', 'AcroForm', 'PageLabels', 'ViewerPreferences', 'OutputIntents', 'Perms', 'Lang', 'URI', 'Dests', 'PageMode', 'PageLayout', 'ID', 'PTEX.FileName', 'PTEX.PageNumber', 'PTEX.InfoDict'];
const PINTA = new Set(['S', 's', 'f', 'F', 'f*', 'B', 'B*', 'b', 'b*']);
const TRAZA = new Set(['m', 'l', 'c', 'v', 'y', 're']);
const ESCRIBE = new Set(['Tj', 'TJ', "'", '"']);
const DIBUJO = 150; // trazos a partir de los que una página es un dibujo y no una foto
const FOTO = { lado: 2400, calidad: 0.72 }; // píxeles del lado mayor y calidad de una foto dentro de un manual
const ESCANEO = { lado: 4800, calidad: 0.8 }; // página que es solo una imagen: puede llevar letra muy pequeña

const filtros = (o) => [o.dic.get('Filter')].flat().map((f) => f?.v).filter(Boolean);
const soloFlate = (o) => { const f = filtros(o); return f.length === 1 && f[0] === 'FlateDecode'; };

async function abierto(o) {
  if (filtros(o).length === 0) return o.datos;
  const p = [o.dic.get('DecodeParms')].flat()[0];
  return soloFlate(o) && !(p instanceof Map && p.get('Predictor') > 1) ? descomprimir(o.datos) : null;
}

/** Vuelve a escribir el dibujo de una página con números cortos. { datos, trazos, escritos } */
function acortar(datos, decimales) {
  const fichas = new Fichas(datos);
  const partes = [];
  let args = [];
  let trazos = 0;
  let escritos = 0;
  let previo = '';
  let escala = 1;
  const pila = [];
  const poner = (s) => {
    if (previo && !/[\s[\](/<>]$/.test(previo) && !/^[[(/<]/.test(s)) partes.push(' ');
    partes.push(s);
    previo = s;
  };
  for (;;) {
    const v = fichas.leer();
    if (!(v instanceof Orden)) { args.push(v); continue; }
    if (v.v === '') break;
    if (v.v === 'BI') {
      const i = fichas.i;
      const b = datos;
      let k = i;
      while (k < b.length && !(b[k] === 73 && b[k + 1] === 68 && b[k - 1] <= 32 && b[k + 2] <= 32)) k++;
      while (k < b.length && !(b[k] === 69 && b[k + 1] === 73 && b[k - 1] <= 32 && (k + 2 >= b.length || b[k + 2] <= 32))) k++;
      fichas.i = k + 2;
      partes.push('\nBI', b.subarray(i, k + 2), '\n');
      previo = '\n';
      args = [];
      continue;
    }
    if (PINTA.has(v.v)) trazos++;
    if (ESCRIBE.has(v.v)) escritos++;
    // Solo se redondean las coordenadas del dibujo, según lo que las amplía la matriz. El resto va con sus decimales
    if (v.v === 'q') pila.push(escala);
    else if (v.v === 'Q') escala = pila.pop() ?? escala;
    else if (v.v === 'cm') escala *= Math.max(Math.hypot(args[0], args[1]), Math.hypot(args[2], args[3])) || 1;
    const fino = TRAZA.has(v.v) ? decimales + Math.max(0, Math.ceil(Math.log10(escala))) : 12;
    args.forEach((a) => poner(typeof a === 'number' ? corto(a, fino) : escribir(a, (n) => n)));
    poner(v.v);
    args = [];
  }
  const trozos = partes.map((p) => (typeof p === 'string' ? bytes(p) : p));
  const salida = new Uint8Array(trozos.reduce((n, p) => n + p.length, 0));
  let i = 0;
  trozos.forEach((p) => { salida.set(p, i); i += p.length; });
  return { datos: salida, trazos, escritos };
}

/** Recomprime una foto como JPEG. null si no se puede o si no merece la pena. */
async function foto(o, de, { lado, calidad }) {
  if (typeof OffscreenCanvas === 'undefined') return null;
  const [w, h] = [de(o.dic.get('Width')), de(o.dic.get('Height'))];
  if (de(o.dic.get('ImageMask')) || o.dic.get('Mask') || o.datos.length < 60000) return null;
  const espacio = de(o.dic.get('ColorSpace'));
  const canales = { DeviceRGB: 3, DeviceGray: 1 }[espacio?.v] || (Array.isArray(espacio) && espacio[0]?.v === 'ICCBased' ? de(de(espacio[1]).dic.get('N')) : 0);
  if (canales !== 1 && canales !== 3) return null;
  let imagen;
  try {
    if (filtros(o).join() === 'DCTDecode') imagen = await createImageBitmap(new Blob([o.datos], { type: 'image/jpeg' }));
    else {
      const d = de(o.dic.get('BitsPerComponent')) === 8 ? await abierto(o) : null;
      if (!d || d.length < w * h * canales) return null;
      const px = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        px[i * 4] = d[i * canales];
        px[i * 4 + 1] = d[i * canales + (canales > 1 ? 1 : 0)];
        px[i * 4 + 2] = d[i * canales + (canales > 1 ? 2 : 0)];
        px[i * 4 + 3] = 255;
      }
      imagen = await createImageBitmap(new ImageData(px, w, h));
    }
  } catch {
    return null;
  }
  const k = Math.min(1, lado / Math.max(w, h));
  const lienzo = new OffscreenCanvas(Math.round(w * k), Math.round(h * k));
  const ctx = lienzo.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  const datos = new Uint8Array(await (await lienzo.convertToBlob({ type: 'image/jpeg', quality: calidad })).arrayBuffer());
  if (datos.length > o.datos.length * 0.85) return null;
  const dic = new Map([['Type', new Nombre('XObject')], ['Subtype', new Nombre('Image')], ['Width', lienzo.width], ['Height', lienzo.height], ['ColorSpace', new Nombre('DeviceRGB')], ['BitsPerComponent', 8], ['Filter', new Nombre('DCTDecode')]]);
  if (o.dic.get('SMask')) dic.set('SMask', o.dic.get('SMask'));
  return new Flujo(dic, datos);
}

/** Una pasada. `nivel`: { decimales, imagenes }: con 6 decimales el dibujo no se toca; con imagenes se conservan también los logos. */
export async function reducirBytes(original, { decimales = 4, imagenes = false } = {}, onAvance = () => {}) {
  const { objetos, trailer } = await leerPdf(original);
  const de = (v) => { let x = v; for (let i = 0; x instanceof Ref && i < 9; i++) x = objetos.get(x.n); return x; };
  let libre = Math.max(...objetos.keys()) + 1;

  // Páginas en orden
  const paginas = [];
  const bajar = (ref, heredado, visto) => {
    const nodo = de(ref);
    if (!(nodo instanceof Map) || visto.has(nodo)) return;
    visto.add(nodo);
    const datos = { ...heredado };
    if (nodo.get('Resources')) datos.recursos = nodo.get('Resources');
    if (nodo.get('Kids')) de(nodo.get('Kids')).forEach((k) => bajar(k, datos, visto));
    else paginas.push({ nodo, recursos: datos.recursos });
  };
  bajar(de(trailer.get('Root')).get('Pages'), {}, new Set());
  if (paginas.length === 0) throw new Error('El PDF no tiene páginas.');

  // Dibujos: el de cada página y los que reutiliza (formularios)
  const contenidos = new Set(); // flujos con órdenes de dibujo
  objetos.forEach((o) => { if (o instanceof Flujo && (o.dic.get('Subtype')?.v === 'Form' || o.dic.get('PatternType') === 1)) contenidos.add(o); });
  for (const p of paginas) {
    const lista = [de(p.nodo.get('Contents'))].flat().map(de).filter((o) => o instanceof Flujo);
    if (lista.length > 1) {
      // Una orden puede quedar cortada entre dos flujos: se unen
      const trozos = await Promise.all(lista.map(abierto));
      if (trozos.every(Boolean)) {
        const todo = new Uint8Array(trozos.reduce((n, t) => n + t.length + 1, 0));
        let i = 0;
        trozos.forEach((t) => { todo.set(t, i); i += t.length; todo[i++] = 10; });
        const unido = new Flujo(new Map(), todo);
        objetos.set(libre, unido);
        p.nodo.set('Contents', new Ref(libre++));
        contenidos.add(unido);
        p.flujo = unido;
      }
    } else if (lista[0]) { contenidos.add(lista[0]); [p.flujo] = lista; }
  }
  const trazos = new Map();
  const escritos = new Map();
  let hechos = 0;
  for (const o of contenidos) {
    const datos = await abierto(o);
    if (datos) {
      const corta = acortar(datos, decimales);
      trazos.set(o, corta.trazos);
      escritos.set(o, corta.escritos);
      if (decimales < 6) {
        o.datos = corta.datos;
        o.dic.delete('Filter');
        o.dic.delete('DecodeParms');
      }
    }
    onAvance((++hechos / contenidos.size) * 0.6);
  }

  // Imágenes: fuera las que solo salen en páginas dibujadas (logos) y las repetidas en muchas páginas
  const usos = new Map(); // imagen -> { dibujos, fotos, escaneo }
  const mirar = (recursos, vistos, imgs) => {
    const r = de(recursos);
    if (!(r instanceof Map)) return 0;
    let n = 0;
    ['XObject', 'Pattern'].forEach((tipo) => {
      const d = de(r.get(tipo));
      if (d instanceof Map) d.forEach((v) => {
        const x = de(v);
        if (!(x instanceof Flujo) || vistos.has(x)) return;
        vistos.add(x);
        if (x.dic.get('Subtype')?.v === 'Image') imgs.add(x);
        else n += (trazos.get(x) || 0) + mirar(x.dic.get('Resources'), vistos, imgs);
      });
    });
    return n;
  };
  paginas.forEach((p) => {
    const imgs = new Set();
    const n = (trazos.get(p.flujo) || 0) + mirar(p.recursos, new Set(), imgs);
    imgs.forEach((x) => { const u = usos.get(x) || { dibujos: 0, fotos: 0 }; if (n < 30 && (escritos.get(p.flujo) || 0) < 30) u.escaneo = true; u[n >= DIBUJO ? 'dibujos' : 'fotos']++; usos.set(x, u); });
  });
  const muchas = Math.max(3, paginas.length * 0.3);
  const vacia = () => new Flujo(new Map([['Type', new Nombre('XObject')], ['Subtype', new Nombre('Form')], ['BBox', [0, 0, 0, 0]]]), new Uint8Array(0));
  for (const [n, o] of [...objetos]) {
    const u = usos.get(o);
    if (!u) continue;
    if (!imagenes && (u.fotos === 0 || u.dibujos + u.fotos >= muchas)) objetos.set(n, vacia());
    else if (!imagenes) { const f = await foto(o, de, u.escaneo ? ESCANEO : FOTO); if (f) objetos.set(n, f); }
  }

  // Lo que no se ve
  objetos.forEach((o, n) => {
    const d = o instanceof Flujo ? o.dic : o;
    if (!(d instanceof Map)) return;
    const tipo = d.get('Type')?.v;
    if (d.get('Annots')) {
      // Se quedan las notas escritas sobre la hoja; se van los enlaces de publicidad
      const notas = de(d.get('Annots')).filter?.((a) => !['Link', 'Popup', 'Widget', undefined].includes(de(a)?.get?.('Subtype')?.v)) || [];
      if (notas.length > 0) d.set('Annots', notas); else d.delete('Annots');
    }
    if (tipo === 'Catalog' || tipo === 'Page' || tipo === 'Pages') SOBRA.forEach((k) => d.delete(k));
    else ['Metadata', 'PieceInfo', 'LastModified', 'StructParents', 'StructParent', 'PTEX.FileName', 'PTEX.PageNumber', 'PTEX.InfoDict'].forEach((k) => d.delete(k));
    if (o instanceof Flujo) o.n = n;
  });

  // Solo lo que alguna página usa
  const usados = new Map();
  const seguir = [trailer.get('Root')];
  while (seguir.length > 0) {
    const v = seguir.pop();
    if (v instanceof Ref) {
      if (usados.has(v.n) || !objetos.has(v.n)) continue;
      usados.set(v.n, objetos.get(v.n));
      seguir.push(objetos.get(v.n));
    } else if (v instanceof Flujo) { v.dic.delete('Length'); seguir.push(v.dic); } else if (Array.isArray(v)) seguir.push(...v);
    else if (v instanceof Map) seguir.push(...v.values());
  }

  // Comprimir. Lo que ya venía comprimido solo cambia si así ocupa menos
  hechos = 0;
  for (const o of usados.values()) {
    if (o instanceof Flujo && o.datos.length > 0) {
      const abiertoYa = filtros(o).length === 0 ? o.datos : soloFlate(o) ? await descomprimir(o.datos) : null;
      const apretado = abiertoYa && await comprimir(abiertoYa);
      if (apretado && apretado.length < o.datos.length) { o.datos = apretado; o.dic.set('Filter', new Nombre('FlateDecode')); }
    }
    onAvance(0.6 + (++hechos / usados.size) * 0.4);
  }

  // Unir lo repetido hasta que no quede nada igual. Las páginas no se unen: cada una es distinta por su lugar
  const igual = new Map();
  const final = (n) => { let x = n; while (igual.has(x)) x = igual.get(x); return x; };
  const huella = (d) => { let [a, b] = [0x811c9dc5, 5381]; for (let i = 0; i < d.length; i++) { a = Math.imul(a ^ d[i], 0x01000193); b = (Math.imul(b, 33) + d[i]) | 0; } return `${d.length}_${a}_${b}`; };
  const datosDe = new Map([...usados].filter(([, o]) => o instanceof Flujo).map(([n, o]) => [n, huella(o.datos)]));
  for (let antes = -1; antes !== igual.size;) {
    antes = igual.size;
    const vistos = new Map();
    usados.forEach((o, n) => {
      if (igual.has(n)) return;
      const d = o instanceof Flujo ? o.dic : o;
      if (d instanceof Map && ['Page', 'Pages', 'Catalog', 'OCG'].includes(d.get('Type')?.v)) return;
      const k = `${datosDe.get(n) || ''}|${escribir(d, final)}`;
      if (vistos.has(k)) igual.set(n, vistos.get(k)); else vistos.set(k, n);
    });
  }
  igual.forEach((_, n) => usados.delete(n));
  const apuntar = (v) => {
    if (v instanceof Ref) v.n = final(v.n);
    else if (Array.isArray(v)) v.forEach(apuntar);
    else if (v instanceof Map) v.forEach(apuntar);
    else if (v instanceof Flujo) apuntar(v.dic);
  };
  usados.forEach(apuntar);
  return escribirPdf(usados, trailer.get('Root'));
}

/** ¿Se lee lo mismo en los dos? Compara cada texto y cada trazo, página a página. */
export async function iguales(a, b, onAvance = () => {}) {
  const abrir = (x) => abrirDocumentoPdf(x.slice().buffer);
  const uno = await abrir(a);
  let otro = null;
  try {
    otro = await abrir(b);
    if (uno.doc.numPages !== otro.doc.numPages) return false;
    for (let n = 1; n <= uno.doc.numPages; n++) {
      const [p, q] = await Promise.all([uno, otro].map(async ({ doc, pdfjs }) => {
        const hoja = await doc.getPage(n);
        const r = await extraerPaginaEsquema(hoja, pdfjs.OPS, { annotationMode: 0 });
        const { width, height } = hoja.getViewport({ scale: 1 });
        hoja.cleanup();
        return { ...r, medida: width + height, margen: Math.max(width, height) / 200000 };
      }));
      const cerca = (x, y) => Math.abs(x - y) <= p.margen;
      if (!cerca(p.medida, q.medida) || p.textos.length !== q.textos.length || p.trazos.length !== q.trazos.length) return false;
      if (p.textos.some((t, i) => t.texto !== q.textos[i].texto || !cerca(t.x, q.textos[i].x) || !cerca(t.y, q.textos[i].y))) return false;
      if (p.trazos.some((t, i) => { const o = q.trazos[i]; return t.color !== o.color || t.pts.length !== o.pts.length || t.pts.some((c, k) => !cerca(c[0], o.pts[k][0]) || !cerca(c[1], o.pts[k][1])); })) return false;
      onAvance(n / uno.doc.numPages);
    }
    return true;
  } finally {
    uno.tarea.destroy();
    otro?.tarea.destroy();
  }
}

// De más a menos: si el resultado no se lee igual, se prueba el siguiente
const NIVELES = [{ decimales: 4 }, { decimales: 6 }, { decimales: 6, imagenes: true }];

/** { archivo, antes, despues }. Si no se puede reducir sin cambiar nada, `archivo` es el original. Si está dañado, falla. */
export async function reducirPdf(archivo, onAvance = () => {}) {
  const original = new Uint8Array(await archivo.arrayBuffer());
  const sinCambios = { archivo, antes: original.length, despues: original.length };
  const prueba = await abrirDocumentoPdf(original.slice().buffer).catch((err) => { if (/contraseña/.test(err.message)) return null; throw err; });
  if (!prueba) return sinCambios; // con contraseña se guarda tal cual
  prueba.tarea.destroy();
  for (const nivel of NIVELES) {
    try {
      const nuevo = await reducirBytes(original, nivel, (x) => onAvance('Reduciendo el PDF', x));
      if (nuevo.length > original.length * 0.95) return sinCambios;
      if (await iguales(original, nuevo, (x) => onAvance('Comprobando que se lee igual', x))) {
        return { archivo: new File([nuevo], archivo.name, { type: 'application/pdf' }), antes: original.length, despues: nuevo.length };
      }
    } catch (err) {
      console.warn('No se pudo reducir el PDF en este nivel:', err);
      if (/contraseña|protección/.test(err.message)) return sinCambios;
    }
  }
  return sinCambios;
}

