// utils/esquemaRedesLector.js
// Abre un esquema PDF en el navegador y saca la línea de cada pin (utils/esquemaRedes.js). No sube nada.

import { abrirDocumentoPdf, multiplicar, trazarSubcaminos } from './planoPdfLector';
import { leerRedes } from './esquemaRedes';

/** Trazos y textos con su color, en las coordenadas propias de la página (eje Y hacia arriba). */
export async function extraerPaginaEsquema(pagina, OPS, opciones) {
  const [ops, contenido] = await Promise.all([pagina.getOperatorList(opciones), pagina.getTextContent()]);
  const trazos = [];
  const colores = [];
  let e = { m: [1, 0, 0, 1, 0, 0], linea: '#000000', relleno: '#000000', grosor: 1 };
  let texto = [1, 0, 0, 1, 0, 0];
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
    else if (fn === OPS.setLineWidth) e.grosor = args[0];
    else if (fn === OPS.beginText) texto = [1, 0, 0, 1, 0, 0];
    else if (fn === OPS.setTextMatrix) texto = [...(args.length === 1 ? args[0] : args)];
    else if (fn === OPS.setLeadingMoveText || fn === OPS.moveText) texto = multiplicar(texto, [1, 0, 0, 1, args[0], args[1]]);
    else if (fn === OPS.showText) {
      const q = multiplicar(e.m, texto);
      colores.push([q[4], q[5], e.relleno]);
    } else if (fn === OPS.constructPath && args?.[1]?.[0]) {
      const datos = args[1][0];
      const grosor = e.grosor * Math.hypot(e.m[0], e.m[1]);
      trazarSubcaminos(datos, e.m).forEach((pts) => trazos.push({ color: e.linea, grosor, pts, curvo: datos[3] === 2 }));
    }
  });
  const textos = contenido.items.filter((t) => t.str?.trim()).map((t) => {
    const [a, b, , , x, y] = t.transform;
    const largo = Math.hypot(a, b) || 1;
    let color = null;
    let d = 1.5;
    colores.forEach(([px, py, c]) => { const f = Math.hypot(px - x, py - y); if (f < d) { d = f; color = c; } });
    return { texto: t.str, x, y, ux: a / largo, uy: b / largo, w: t.width, h: t.height, color };
  });
  return { textos, trazos };
}

/** Map pieza -> [{ num, red }] con todo el esquema. `nombresPiezas` son los de la placa abierta. */
export async function leerRedesDeEsquema(archivo, nombresPiezas, onAvance = () => {}) {
  const { pdfjs, tarea, doc } = await abrirDocumentoPdf(await archivo.arrayBuffer());
  try {
    const paginas = [];
    for (let n = 1; n <= doc.numPages; n++) {
      onAvance(n, doc.numPages);
      const hoja = await doc.getPage(n);
      paginas.push(await extraerPaginaEsquema(hoja, pdfjs.OPS));
      hoja.cleanup();
    }
    return leerRedes(paginas, new Set(nombresPiezas));
  } finally {
    tarea.destroy();
  }
}
