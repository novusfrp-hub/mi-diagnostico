// utils/estadoMedicion.js
// Reglas únicas para juzgar una medición: siempre se compara con el valor sano de ese mismo punto.
// Las usan la placa, el panel de Consulta, la ficha del pad, los conectores FPC y los integrados.

export const CORTO_DIODO = 0.005; // las puntas y los cables suman unos milivoltios al 0.000
const BAJO_DIODO = 0.05;

const OK = '#34d399';
const ATENCION = '#f59e0b';
const CORTO = '#ef4444';
const NEUTRO = '#60a5fa';

const resultado = (clave, nivel, texto) => ({
  clave,
  nivel,
  texto,
  color: { ok: OK, atencion: ATENCION, corto: CORTO, neutro: NEUTRO }[nivel],
  fondo: { ok: '#0d231c', atencion: '#261c0c', corto: '#2a1215', neutro: '#121c2e' }[nivel]
});

/** Color del pad en la placa según el nivel de la medición (null: el color de su línea). */
export const COLOR_PAD_MEDIDO = { ok: '#10b981', atencion: '#f97316', corto: '#ef4444', neutro: null };

export const hayMedicion = (v) => v !== undefined && v !== null && String(v).trim() !== '' && v !== '---';
const esOl = (v) => String(v).trim().toUpperCase() === 'OL';

/** Cuánto puede alejarse del valor sano sin ser falla. En diodo, un valor bajo admite menos diferencia. */
export function toleranciaDe(escala, sano) {
  if (escala === 'diodo') return Math.min(0.04, Math.max(0.01, Math.abs(sano) * 0.15));
  if (escala === 'ua') return 50;
  if (escala === 'voltio') return 0.1;
  if (escala === 'amperio') return 0.05;
  return Math.max(5, Math.abs(sano) * 0.1);
}

/** Juzga una lectura contra su valor sano. Devuelve null si no hay lectura. */
export function evaluarMedicion(escala, actual, sano) {
  if (!hayMedicion(actual)) return null;
  const conSano = hayMedicion(sano);

  if (esOl(actual)) {
    if (!conSano) return resultado('sinReferencia', 'neutro', 'OL, sin valor sano para comparar');
    return esOl(sano)
      ? resultado('normal', 'ok', 'Normal (OL)')
      : resultado('abierta', 'atencion', 'Línea abierta (OL)');
  }

  const n = parseFloat(actual);
  if (Number.isNaN(n)) return null;
  const s = conSano && !esOl(sano) ? parseFloat(sano) : NaN;
  const ceroDiodo = escala === 'diodo' && Math.abs(n) <= CORTO_DIODO;

  if (conSano && esOl(sano)) {
    return ceroDiodo
      ? resultado('corto', 'corto', 'En corto')
      : resultado('fuga', 'atencion', 'Debería dar OL: posible fuga');
  }
  if (Number.isNaN(s)) {
    if (ceroDiodo) return resultado('corto', 'corto', 'En corto');
    if (escala === 'ua' && n > 2000) return resultado('consumoAlto', 'corto', 'Consumo alto');
    return resultado('sinReferencia', 'neutro', 'Medido, sin valor sano para comparar');
  }

  const dif = Math.abs(n - s);
  if (ceroDiodo && s > CORTO_DIODO * 2) return resultado('corto', 'corto', 'En corto');
  if (escala === 'voltio' && Math.abs(n) < 0.1 && Math.abs(s) >= 1) return resultado('sinVoltaje', 'corto', 'Sin voltaje');
  if (escala === 'ohmio' && n < 2 && s > 10) return resultado('corto', 'corto', 'En corto');
  // El redondeo evita que 0.410 - 0.450 cuente como 0.04000000000000001
  if (Math.round(dif * 1e6) <= Math.round(toleranciaDe(escala, s) * 1e6)) return resultado('normal', 'ok', 'Valor normal');
  if (escala === 'ua' && n > 2000) return resultado('consumoAlto', 'corto', 'Consumo alto');
  if (escala === 'amperio' && n > 1.5) return resultado('consumoAlto', 'corto', 'Consumo alto');
  if (escala === 'diodo' && n < BAJO_DIODO && n < s) return resultado('muyBajo', 'atencion', 'Muy bajo: posible fuga');
  return n < s
    ? resultado('bajo', 'atencion', 'Más bajo que el sano')
    : resultado('alto', 'atencion', 'Más alto que el sano');
}

const GRAVEDAD = { neutro: 0, ok: 1, atencion: 2, corto: 3 };
const PROPS = {
  diodo: ['valorActualDiodo', 'valorSanoDiodo'],
  voltio: ['valorActualVoltio', 'valorSanoVoltio'],
  ua: ['valorActualUa', 'valorSanoUa'],
  ohmio: ['valorActualOhmio', 'valorSanoOhmio'],
  amperio: ['valorActualAmperio', 'valorSanoAmperio']
};

/**
 * Juzga un pad completo. En diodo suma la lectura con las puntas invertidas, si la tiene:
 * normal con normal, invertida con invertida, y manda la peor de las dos.
 */
export function evaluarPad(pad, escala) {
  if (!pad) return null;
  const [pActual, pSano] = PROPS[escala] || PROPS.diodo;
  const actual = pad[pActual];
  let sano = pad[pSano];
  if (escala === 'diodo' && !hayMedicion(sano)) sano = pad.valorSano; // placas guardadas con el formato antiguo
  const normal = evaluarMedicion(escala, actual, sano);
  if (escala !== 'diodo') return normal;

  const inv = evaluarMedicion(escala, pad.valorActualDiodoInv, pad.valorSanoDiodoInv);
  if (inv && (!normal || GRAVEDAD[inv.nivel] > GRAVEDAD[normal.nivel])) {
    return { ...inv, texto: `${inv.texto} (puntas invertidas)`, invertida: true };
  }
  if (normal?.clave === 'normal' && !inv && hayMedicion(pad.valorSanoDiodoInv)) {
    return { ...normal, texto: 'Normal, falta medir invertido' };
  }
  return normal;
}

/** El multímetro manda µ con dos signos distintos según el equipo; aquí queda siempre "u". */
export const normalizarUnidad = (u) => String(u || '').trim().replace(/[µμ]/g, 'u').replace(/\u2126/g, 'Ω');

const FACTOR = {
  voltio: { V: 1, mV: 1e-3 },
  ua: { uA: 1, mA: 1e3, A: 1e6 },
  ohmio: { 'Ω': 1, Ohm: 1, 'kΩ': 1e3, 'MΩ': 1e6 },
  diodo: { V: 1, Diod: 1, mV: 1e-3 }
};

const MODO_A_ESCALA = { diodo: 'diodo', voltio: 'voltio', ohmio: 'ohmio', continuidad: 'ohmio', ua: 'ua', ma: 'ua', amperio: 'ua' };

/** Escala que corresponde a la perilla del multímetro; null si no se sabe. */
export function escalaDeLectura(unidad, modo) {
  const u = normalizarUnidad(unidad);
  if (!u || u === '---') return null;
  if (modo) return MODO_A_ESCALA[modo] || null;
  if (FACTOR.ohmio[u]) return 'ohmio';
  if (FACTOR.ua[u]) return 'ua';
  if (u === 'Diod') return 'diodo';
  return u === 'mV' ? 'voltio' : null;
}

/** ¿La perilla está en la misma escala que el visor? Sin datos del multímetro no se bloquea nada. */
export function lecturaCoincide(escala, unidad, modo) {
  const u = normalizarUnidad(unidad);
  if (!u || u === '---') return true;
  if (modo) return MODO_A_ESCALA[modo] === escala;
  return Boolean(FACTOR[escala]?.[u]);
}

/** Pasa la lectura a la unidad en que se guarda: V, uA u Ω (4.532 kΩ se guarda como 4532). */
export function lecturaEnUnidadBase(valor, unidad, escala) {
  if (!hayMedicion(valor) || esOl(valor)) return valor;
  const factor = FACTOR[escala]?.[normalizarUnidad(unidad)];
  const n = parseFloat(valor);
  if (!factor || factor === 1 || Number.isNaN(n)) return valor;
  return String(Number((n * factor).toPrecision(8)));
}

/** ¿La lectura es la de las puntas al aire? */
export function puntasAlAire(escala, valor) {
  if (!hayMedicion(valor) || valor === '----' || esOl(valor)) return true;
  const n = Math.abs(parseFloat(valor));
  if (Number.isNaN(n)) return true;
  if (escala === 'voltio') return n < 0.1;
  if (escala === 'ua') return n < 1;
  return false; // en diodo y ohmios, al aire marca OL: un número, aunque sea 0.000, es una medición
}

/** Diferencia máxima para considerar quieta una lectura. */
export function margenEstable(escala, valor) {
  if (escala === 'diodo') return 0.004;
  if (escala === 'ua') return 1.5;
  if (escala === 'voltio') return 0.05;
  return Math.max(0.5, Math.abs(valor) * 0.01);
}
