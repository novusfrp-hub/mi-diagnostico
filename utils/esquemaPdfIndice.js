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
  entradas.forEach((e) => {
    // Los chips grandes se reparten en varias partes: U7000-1, U7000-2...
    const base = e.clave.replace(/^([A-Z]+\d{2,})-\d{1,2}$/, '$1');
    if (!exactos.has(base)) exactos.set(base, []);
    exactos.get(base).push(e);
  });

  // Primero el esquema; las hojas de ubicación solo si no hay nada mejor
  const preferirEsquema = (lista) => {
    const esquema = lista.filter((e) => !e.ubicacion);
    return (esquema.length > 0 ? esquema : lista)
      .slice()
      .sort((a, b) => a.pagina - b.pagina || a.clave.localeCompare(b.clave, 'es', { numeric: true }));
  };

  return {
    /** Sitios donde aparece un nombre exacto (pieza o línea). */
    buscarNombre: (nombre) => preferirEsquema(exactos.get(limpiar(nombre)) || []),
    /** Búsqueda escrita a mano: exacta y, si no hay, cualquier texto que la contenga. */
    buscarTexto(texto) {
      const clave = limpiar(texto);
      if (clave.length < 2) return [];
      const exacta = preferirEsquema(exactos.get(clave) || []);
      return exacta.length > 0 ? exacta : preferirEsquema(entradas.filter((e) => e.clave.includes(clave))).slice(0, 200);
    }
  };
}
