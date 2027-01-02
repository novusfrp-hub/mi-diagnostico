// utils/gestosPuntas.js
// Gestos con las puntas del multímetro: juntarlas 2 o 3 veces seguidas, sin tocar el teclado.
// Un toque es pasar de OL a casi cero y volver a OL en menos de TOQUE_MAX_MS. HOLD espera más, así que no se cruzan.

export const TOQUE_MAX_MS = 1000;
export const FIN_MS = 800; // puntas separadas este tiempo: el gesto terminó
const ROCE_MS = 300; // al juntar las puntas puede colarse una lectura intermedia
const JUNTAS = { diodo: 0.01, ohmio: 2 }; // los cables suman unos milivoltios o décimas de ohmio

export const admiteGestos = (escala) => JUNTAS[escala] !== undefined;

/** 'aire' | 'juntas' | 'otra' (un valor de verdad) | null. El valor llega ya en la unidad base de la escala. */
export function claseDeLectura(escala, valor) {
  if (String(valor).trim().toUpperCase() === 'OL') return 'aire';
  const n = Math.abs(parseFloat(valor));
  if (Number.isNaN(n) || !admiteGestos(escala)) return null;
  return n <= JUNTAS[escala] ? 'juntas' : 'otra';
}

export const gestoVacio = () => ({ clase: null, desde: 0, juntasDesde: null, toques: 0, invalido: false });

/** Siguiente estado al llegar una lectura. Solo cambia cuando cambia la clase. */
export function avanzarGesto(g, clase, ahora) {
  if (clase === g.clase) return g;
  if (clase === null) return gestoVacio();
  const invalido = g.invalido || (g.clase === 'otra' && ahora - g.desde > ROCE_MS);
  const sig = { ...g, clase, desde: ahora, invalido };
  if (clase === 'juntas' && g.juntasDesde === null) {
    // Sin haber visto antes las puntas separadas no se sabe cuándo empezó el toque
    return g.clase === null ? { ...sig, invalido: true } : { ...sig, juntasDesde: ahora };
  }
  if (clase !== 'aire') return sig;
  const toque = g.juntasDesde !== null;
  const bien = !invalido && (!toque || ahora - g.juntasDesde <= TOQUE_MAX_MS);
  return { clase, desde: ahora, juntasDesde: null, invalido: false, toques: bien ? g.toques + (toque ? 1 : 0) : 0 };
}
