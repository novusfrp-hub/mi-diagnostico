// utils/vozGuia.js
// Lo que dice la voz al medir, escrito para que se entienda al oírlo.

/** "0.450" → "0 punto 45"; "0.045" → "0 punto 0 4 5"; "OL" → "O L". */
export function valorHablado(valor) {
  if (String(valor).toUpperCase() === 'OL') return 'O L';
  const n = Number(valor);
  if (Number.isNaN(n)) return String(valor);
  const [entero, decimales] = String(Math.abs(n)).split('.');
  const resto = decimales ? ` punto ${decimales[0] === '0' ? decimales.split('').join(' ') : decimales}` : '';
  return `${n < 0 ? 'menos ' : ''}${entero}${resto}`;
}

export const lineaHablada = (nombre) => String(nombre || '').replace(/[_/]+/g, ' ').trim();

/** Voz en español instalada en la computadora. Las que no son locales mandan el texto a internet. */
export const vozLocal = (voces) => {
  const propias = voces.filter((v) => v.localService && /^es/i.test(v.lang));
  return propias.find((v) => /^es[-_](PE|MX|US|419)/i.test(v.lang)) || propias[0] || null;
};
