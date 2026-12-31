// Categorías de la Librería de Modelos: celulares, computadoras, tarjetas de video y consolas.
// Los modelos guardados antes no traen `categoria`: se deduce de la marca y el nombre, sin escribir en Firestore.

export const CATEGORIAS_EQUIPO = [
  { id: 'celular', plural: 'Celulares', singular: 'Celular o tablet', vacio: 'Todavía no hay celulares.', ejemplo: 'Galaxy A52, iPhone 13, Redmi 9A' },
  { id: 'computadora', plural: 'Computadoras', singular: 'Laptop o PC', vacio: 'Todavía no hay computadoras.', ejemplo: 'MacBook Pro A1502, IdeaPad 3' },
  { id: 'video', plural: 'Tarjetas de video', singular: 'Tarjeta de video', vacio: 'Todavía no hay tarjetas de video.', ejemplo: 'RTX 4090 Suprim X, RX 580' },
  { id: 'consola', plural: 'Consolas', singular: 'Consola', vacio: 'Todavía no hay consolas.', ejemplo: 'PS5, Xbox Series S, Switch OLED' }
];

const IDS = new Set(CATEGORIAS_EQUIPO.map(c => c.id));
export const datosCategoria = (id) => CATEGORIAS_EQUIPO.find(c => c.id === id) || CATEGORIAS_EQUIPO[0];

const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Las computadoras van antes que las tarjetas: "Laptop ROG RTX 4060" es una laptop.
const PISTAS = [
  ['consola', /\b(playstation|ps ?[1-5]|ps vita|psp|xbox|nintendo|wii|steam deck|rog ally)\b/],
  ['computadora', /\b(macbook|imac|mac (mini|pro|studio)|laptop|notebook|chromebook|galaxy book|thinkpad|ideapad|legion|pavilion|inspiron|latitude|vostro|vivobook|zenbook|aspire|motherboard|placa madre|mainboard)\b/],
  ['video', /\b(rtx|gtx|geforce|radeon|quadro|nvidia|rx ?\d{3,4}( ?xtx?)?|arc a\d{3})\b/]
];

export function categoriaDeEquipo(modelo) {
  if (IDS.has(modelo?.categoria)) return modelo.categoria;
  const texto = sinTildes(`${modelo?.marca || ''} ${modelo?.nombre || ''}`);
  return PISTAS.find(([, patron]) => patron.test(texto))?.[0] || 'celular';
}

const claveMarca = (marca) => String(marca || 'Otras').trim().toUpperCase();
export const mismaMarca = (a, b) => claveMarca(a) === claveMarca(b);

/** Marcas de una categoría (o de todas, sin `categoria`), cada una con sus modelos. */
export function marcasDeCategoria(modelos, categoria = null) {
  const marcas = {};
  (modelos || []).forEach(m => {
    if (categoria && categoriaDeEquipo(m) !== categoria) return;
    const clave = claveMarca(m.marca);
    if (!marcas[clave]) marcas[clave] = { nombre: (m.marca || 'Otras').trim(), modelos: [] };
    marcas[clave].modelos.push(m);
  });
  return Object.values(marcas).sort((a, b) => a.nombre.localeCompare(b.nombre));
}

/** Busca cada palabra en marca y nombre, en todas las categorías. */
export function buscarEquipos(modelos, texto) {
  const palabras = sinTildes(texto).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [];
  return (modelos || [])
    .filter(m => {
      const donde = sinTildes(`${m.marca || ''} ${m.nombre || ''}`);
      return palabras.every(p => donde.includes(p));
    })
    .sort((a, b) => `${a.marca} ${a.nombre}`.localeCompare(`${b.marca} ${b.nombre}`, undefined, { numeric: true }));
}

export const limpiarNombre = (t) => String(t || '').trim().replace(/\s+/g, ' ');
const claveNombre = (t) => sinTildes(limpiarNombre(t));

/** Otro equipo con la misma marca y nombre; `id` es el equipo que se está editando. */
export function equipoRepetido(modelos, { marca, nombre }, id = null) {
  return (modelos || []).find(m => m.id !== id && mismaMarca(m.marca, marca) && claveNombre(m.nombre) === claveNombre(nombre)) || null;
}

/** Código interno para un equipo nuevo. Un equipo renombrado conserva el suyo, así que puede estar ocupado. */
export function idParaEquipo(modelos, { marca, nombre }) {
  const base = `${marca}_${nombre}`.toLowerCase().replace(/[\s/]+/g, '_');
  const usados = new Set((modelos || []).map(m => m.id));
  let id = base;
  for (let n = 2; usados.has(id); n++) id = `${base}_${n}`;
  return id;
}

/**
 * Cambios al editar los datos de un equipo: [{ id, datos }].
 * Con `todaLaMarca`, los demás equipos de esa marca pasan también al nombre corregido, cada uno en su categoría.
 */
export function cambiosDeEquipo(modelos, equipo, { categoria, marca, nombre }, todaLaMarca = false) {
  const cambios = [{ id: equipo.id, datos: { categoria, marca, nombre } }];
  if (todaLaMarca) {
    modelos.forEach(m => {
      if (m.id !== equipo.id && mismaMarca(m.marca, equipo.marca)) cambios.push({ id: m.id, datos: { categoria: categoriaDeEquipo(m), marca } });
    });
  }
  return cambios;
}
