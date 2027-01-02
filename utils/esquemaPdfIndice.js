// utils/esquemaPdfIndice.js
// Índice de los textos de un PDF para saltar de una pieza o línea a su sitio en el esquema.
// Recibe [{ pagina, textos: [{ texto, x, y, w, h }] }] y no depende del lector de PDF.

const DESIGNADOR = /^[A-Z]{1,4}\d{2,}[A-Z]?$/;
const limpiar = (t) => String(t || '').trim().toUpperCase();

/** En una hoja de ubicación casi todo el texto son nombres de piezas; en un esquema hay valores, señales y notas. */
export function esHojaDeUbicacion(textos) {
  const piezas = textos.filter((t) => DESIGNADOR.test(limpiar(t.texto))).length;
  return piezas >= 20 && piezas / textos.length > 0.8;
}

export function crearIndice(paginas) {
  const entradas = paginas.flatMap(({ pagina, textos }) => {
    const ubicacion = esHojaDeUbicacion(textos);
    return textos.map((t) => ({ ...t, pagina, ubicacion, clave: limpiar(t.texto) }));
  });
  const exactos = new Map();
  const porLetra = new Map(); // OrCAD reparte los chips grandes en U1501A, U1501B...
  entradas.forEach((e) => {
    // Los chips grandes se reparten en varias partes: U7000-1, U7000-2...
    const base = e.clave.replace(/^([A-Z]+\d{2,})-\d{1,2}$/, '$1');
    if (!exactos.has(base)) exactos.set(base, []);
    exactos.get(base).push(e);
    const chip = e.clave.match(/^(U\d{2,})[A-Z]$/)?.[1];
    if (chip) porLetra.set(chip, [...(porLetra.get(chip) || []), e]);
  });

  // Primero el esquema; las hojas de ubicación solo si no hay nada mejor
  const preferirEsquema = (lista) => {
    const esquema = lista.filter((e) => !e.ubicacion);
    return (esquema.length > 0 ? esquema : lista)
      .slice()
      .sort((a, b) => a.pagina - b.pagina || a.clave.localeCompare(b.clave, 'es', { numeric: true }));
  };

  // Los chips grandes van en partes: si el nombre entero solo sale en el plano, valen las partes
  const deNombre = (clave) => {
    const enteros = exactos.get(clave) || [];
    return enteros.some((e) => !e.ubicacion) ? enteros : (porLetra.get(clave) || enteros);
  };
  const porPagina = new Map();
  entradas.forEach((e) => {
    if (!porPagina.has(e.pagina)) porPagina.set(e.pagina, []);
    porPagina.get(e.pagina).push(e);
  });

  return {
    /** Todos los textos distintos del PDF. */
    textos: () => [...exactos.keys()],
    /** Textos de una página, con su posición. */
    textosDe: (pagina) => porPagina.get(pagina) || [],
    /** Sitios donde aparece un nombre exacto (pieza o línea). */
    buscarNombre(nombre) {
      const clave = limpiar(nombre);
      const sitios = deNombre(clave);
      if (sitios.length > 0) return preferirEsquema(sitios);
      // "_NM" (sin montar) lo escriben unos archivos sí y otros no, para la misma pieza
      return preferirEsquema(deNombre(/_NM$/.test(clave) ? clave.replace(/_NM$/, '') : `${clave}_NM`));
    },
    /** Búsqueda escrita a mano: exacta y, si no hay, cualquier texto que la contenga. */
    buscarTexto(texto) {
      const clave = limpiar(texto);
      if (clave.length < 2) return [];
      const exacta = preferirEsquema(deNombre(clave));
      return exacta.length > 0 ? exacta : preferirEsquema(entradas.filter((e) => e.clave.includes(clave))).slice(0, 200);
    }
  };
}
