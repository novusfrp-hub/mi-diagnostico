// utils/planoPdfLector.js
// Lee una página de un PDF en el navegador y entrega su dibujo vectorial a planoPdfGeometria.
// No sube nada. pdfjs-dist va con versión fija en package.json porque se usa el formato interno de sus trazos.

import { interpretarPlano } from './planoPdfGeometria';

const multiplicar = (a, b) => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5]
];
const aplicar = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** Convierte los datos de un trazo (0 mover, 1 línea, 2 cúbica, 3 cuadrática, 4 cerrar) en listas de puntos. */
function trazarSubcaminos(datos, m) {
  const salida = [];
  let pts = null;
  let ult = [0, 0];
  for (let i = 0; i < datos.length;) {
    const op = datos[i];
    if (op === 0) {
      ult = [datos[i + 1], datos[i + 2]];
      pts = [aplicar(m, ...ult)];
      salida.push(pts);
      i += 3;
    } else if (op === 1) {
      ult = [datos[i + 1], datos[i + 2]];
      pts?.push(aplicar(m, ...ult));
      i += 3;
    } else if (op === 2 || op === 3) {
      const n = op === 2 ? 3 : 2;
      const p = [ult];
      for (let k = 0; k < n; k++) p.push([datos[i + 1 + k * 2], datos[i + 2 + k * 2]]);
      for (let k = 1; k <= 4; k++) {
        const t = k / 4;
        let q = p;
        while (q.length > 1) q = q.slice(1).map((b, j) => [q[j][0] + (b[0] - q[j][0]) * t, q[j][1] + (b[1] - q[j][1]) * t]);
        pts?.push(aplicar(m, ...q[0]));
      }
      ult = p[n];
      i += 1 + n * 2;
    } else if (op === 4) {
      if (pts) pts.push([...pts[0]]);
      i += 1;
    } else {
      break;
    }
  }
  return salida;
}

/** Extrae la geometría de una página ya abierta con pdf.js. */
export async function extraerGeometriaPagina(pagina, OPS) {
  const vista = pagina.getViewport({ scale: 1 });
  const [ops, contenido] = await Promise.all([pagina.getOperatorList(), pagina.getTextContent()]);
  const trazos = [];
  const rellenos = [];
  let e = { m: vista.transform, linea: '#000000', relleno: '#000000' };
  const pila = [];

  ops.fnArray.forEach((fn, i) => {
    const args = ops.argsArray[i];
    if (fn === OPS.save) pila.push({ ...e });
    else if (fn === OPS.restore) e = pila.pop() || e;
    else if (fn === OPS.paintFormXObjectBegin) {
      pila.push({ ...e });
      if (args?.[0]) e.m = multiplicar(e.m, args[0]);
    } else if (fn === OPS.paintFormXObjectEnd) e = pila.pop() || e;
    else if (fn === OPS.transform) e.m = multiplicar(e.m, args);
    else if (fn === OPS.setStrokeRGBColor) e.linea = args[0];
    else if (fn === OPS.setFillRGBColor) e.relleno = args[0];
    else if (fn === OPS.constructPath && args?.[1]?.[0]) {
      const pinta = args[0];
      const conLinea = [OPS.stroke, OPS.closeStroke, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke].includes(pinta);
      const conRelleno = [OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke].includes(pinta);
      if (!conLinea && !conRelleno) return;
      trazarSubcaminos(args[1][0], e.m).forEach((pts) => {
        if (conLinea) trazos.push({ color: e.linea, pts });
        if (conRelleno) rellenos.push({ color: e.relleno, pts });
      });
    }
  });

  const textos = contenido.items.filter((t) => t.str?.trim()).map((t) => {
    const m = multiplicar(vista.transform, t.transform);
    const alto = Math.hypot(t.transform[2], t.transform[3]);
    const lar = t.width / (Math.hypot(t.transform[0], t.transform[1]) || 1);
    const altoLetra = alto > 0 ? 0.7 : 0;
    const esquinas = [[0, 0], [lar, 0], [0, altoLetra], [lar, altoLetra]].map(([x, y]) => aplicar(m, x, y));
    const xs = esquinas.map((p) => p[0]);
    const ys = esquinas.map((p) => p[1]);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { texto: t.str.trim(), x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  });

  return { trazos, rellenos, textos };
}

/** Abre el PDF y convierte una página en placa. Devuelve lo mismo que parseBoardviewFile, más totalPaginas. */
export async function leerPlanoPdf(buffer, numeroPagina = 1) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const tarea = pdfjs.getDocument({ data: new Uint8Array(buffer), verbosity: 0 });
  try {
    let doc;
    try {
      doc = await tarea.promise;
    } catch (err) {
      if (err?.name === 'PasswordException') throw new Error('Este PDF pide contraseña para abrirse.');
      throw new Error('No se pudo leer el PDF. Puede estar dañado.');
    }
    const geometria = await extraerGeometriaPagina(await doc.getPage(numeroPagina), pdfjs.OPS);
    if (geometria.trazos.length + geometria.rellenos.length < 50 || geometria.textos.length === 0) {
      throw new Error(`La página ${numeroPagina} es una imagen o está vacía. Hace falta un plano vectorial, con textos que se puedan seleccionar.`);
    }
    const placa = interpretarPlano(geometria);
    if (placa.componentes.length < 5) {
      throw new Error(`La página ${numeroPagina} no parece un plano de ubicación de piezas: no se encontraron nombres dentro de cajas.`);
    }
    return { ...placa, totalPaginas: doc.numPages, stats: { componentes: placa.componentes.length, pads: placa.componentes.reduce((n, c) => n + c.pads.length, 0), nets: 0 } };
  } finally {
    tarea.destroy();
  }
}
