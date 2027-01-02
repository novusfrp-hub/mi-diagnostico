// utils/componentesCompactos.js
// Guarda las piezas de una placa grande como un solo texto corto, para que varias placas quepan
// en el documento del modelo (límite de Firestore: 1 MB). Al leer se recuperan iguales.
//
// Formato: {"v":1 o 2,"t":[textos repetidos],"c":[pieza, ...]}
//   pieza = [id, nombre, tipo, cara, x, y, w, h, [pads], resto?]
//   pad   = [id, red, tipo, forma, x_rel, y_rel, w, h, medidas?, resto?]
// `medidas` (versión 2) es un texto con los valores separados por |, en el orden de MEDIDAS: "0.398||12.45".
// Los textos repetidos van por número. `resto` lleva cualquier otro campo, así no se pierde nada.
// Si `resto` es solo la lectura en cero de un pad de tierra, se guarda un 1 en su lugar: hay miles y llenaban el documento.

const MINIMO_PIEZAS = 120; // las placas pequeñas siguen guardándose como antes
const VALORES = ['valorSanoDiodo', 'valorSanoVoltio', 'valorSanoUa', 'valorSanoOhmio',
  'valorActualDiodo', 'valorActualVoltio', 'valorActualUa', 'valorActualOhmio'];
const DE_PIEZA = ['id', 'nombre', 'tipo', 'cara', 'x', 'y', 'w', 'h', 'pads'];
const DE_PAD = ['id', 'netName', 'tipo', 'forma', 'x_rel', 'y_rel', 'w', 'h'];

const restoDe = (obj, conocidos, omitir = () => false) => {
  const resto = {};
  Object.keys(obj).forEach((k) => {
    if (!conocidos.includes(k) && obj[k] !== undefined && !omitir(k, obj[k])) resto[k] = obj[k];
  });
  return Object.keys(resto).length > 0 ? [resto] : [];
};
const INVERTIDOS = ['valorSanoDiodoInv', 'valorActualDiodoInv']; // opcionales: solo existen si se midieron
const sinMedir = (k, v) => (VALORES.includes(k) || INVERTIDOS.includes(k)) && (v === '---' || v === '' || v === null);
const TIERRA = { valorActualDiodo: '0.000', valorActualVoltio: '0.000', valorActualUa: '0', valorActualOhmio: '0' };
const esTierra = (resto) => Object.keys(resto).length === 4 && Object.keys(TIERRA).every((k) => resto[k] === TIERRA[k]);
const MEDIDAS = [...VALORES, ...INVERTIDOS]; // el orden queda guardado en la nube: solo se puede añadir al final
/** Lo que va detrás de la forma del pad: nada, 1 (tierra), o sus medidas y los demás campos. */
function colaDePad(d) {
  const [resto] = restoDe(d, DE_PAD, sinMedir);
  if (!resto) return [];
  if (esTierra(resto)) return [1];
  const cortas = MEDIDAS.map((k) => (typeof resto[k] === 'string' && !resto[k].includes('|') ? resto[k] : ''));
  const texto = cortas.join('|').replace(/\|+$/, '');
  if (!texto) return [resto];
  MEDIDAS.forEach((k, i) => { if (cortas[i]) delete resto[k]; });
  return Object.keys(resto).length > 0 ? [texto, resto] : [texto];
}
const leerMedidas = (texto) => Object.fromEntries(texto.split('|').map((v, i) => [MEDIDAS[i], v]).filter(([, v]) => v));

export function compactarComponentes(componentes) {
  const textos = [];
  const lugar = new Map();
  const ref = (v) => {
    if (typeof v !== 'string') return null;
    if (!lugar.has(v)) { lugar.set(v, textos.length); textos.push(v); }
    return lugar.get(v);
  };
  let v = 1; // sin mediciones el texto es igual al de la versión 1
  const c = componentes.map((p) => [
    p.id, p.nombre, ref(p.tipo), ref(p.cara), p.x, p.y, p.w, p.h,
    (p.pads || []).map((d) => {
      const cola = colaDePad(d);
      if (typeof cola[0] === 'string') v = 2;
      return [d.id, ref(d.netName), ref(d.tipo), ref(d.forma), d.x_rel, d.y_rel, d.w, d.h, ...cola];
    }),
    ...restoDe(p, DE_PIEZA)
  ]);
  return JSON.stringify({ v, t: textos, c });
}

export function expandirComponentes(texto) {
  const { v, t, c } = JSON.parse(texto);
  if (v !== 1 && v !== 2) throw new Error('Esta placa se guardó con una versión más nueva del programa. Actualiza la página.');
  const armar = (campos, fila, indices) => {
    const obj = {};
    campos.forEach((k, i) => {
      if (fila[i] === null || fila[i] === undefined) return;
      obj[k] = indices.includes(k) ? t[fila[i]] : fila[i];
    });
    return obj;
  };
  return c.map((fila) => ({
    ...armar(DE_PIEZA, fila, ['tipo', 'cara']),
    pads: fila[8].map((pad) => ({
      ...armar(DE_PAD, pad, ['netName', 'tipo', 'forma']),
      ...Object.fromEntries(VALORES.map((k) => [k, '---'])),
      ...(pad[8] === 1 ? TIERRA : typeof pad[8] === 'string' ? { ...leerMedidas(pad[8]), ...pad[9] } : pad[8] || {})
    })),
    ...(fila[9] || {})
  }));
}

/** Solo para enviar a la nube: cambia `componentes` por `componentesTexto` en las placas grandes. */
export function compactarSector(sector) {
  if (!Array.isArray(sector?.componentes) || sector.componentes.length < MINIMO_PIEZAS || sector.componentes.some((c) => !c)) return sector;
  const { componentes, ...resto } = sector;
  return { ...resto, componentesTexto: compactarComponentes(componentes) };
}

export function expandirSector(sector) {
  if (typeof sector?.componentesTexto !== 'string') return sector;
  const { componentesTexto, ...resto } = sector;
  try {
    return { ...resto, componentes: expandirComponentes(componentesTexto) };
  } catch (err) {
    // Una placa ilegible no debe impedir que carguen los demás modelos; el texto original se conserva
    console.error('No se pudo leer una placa guardada:', err);
    return sector;
  }
}
