// utils/patasSupuestas.js
// Pads de las piezas que el plano dibuja solo como una caja, cuando el esquema numera sus pines 1, 2, 3...
// Los fabricantes numeran en sentido antihorario desde la marca del pin 1: con ella y la cantidad de pines, los
// encapsulados corrientes tienen un único reparto. En los demás (conectores, chips de radio) se dibujan los pads
// pero `seguro` es false: su línea queda por confirmar.

const LADOS = { TL: ['izq', 'aba', 'der', 'arr'], BL: ['aba', 'der', 'arr', 'izq'], BR: ['der', 'arr', 'izq', 'aba'], TR: ['arr', 'izq', 'aba', 'der'] };
const corto = (v) => Math.round(v * 10) / 10;

/** Pads de un lado, en el sentido de la numeración. `sitios`: [posición, de cuántas] */
function enLado(lado, sitios, w, h, fondo) {
  const largo = lado === 'izq' || lado === 'der' ? h : w;
  return sitios.map(([k, n]) => {
    const paso = largo / n;
    const ancho = paso * 0.6;
    const a = (k + 0.5) * paso - ancho / 2;
    if (lado === 'izq') return { x: 0, y: a, w: fondo, h: ancho };
    if (lado === 'aba') return { x: a, y: h - fondo, w: ancho, h: fondo };
    if (lado === 'der') return { x: w - fondo, y: largo - a - ancho, w: fondo, h: ancho };
    return { x: largo - a - ancho, y: 0, w: ancho, h: fondo };
  });
}
const corridos = (n) => Array.from({ length: n }, (_, k) => [k, n]);

/** { sitios: [{ x_rel, y_rel, w, h }] en orden de pin, seguro } o null si no hay un reparto razonable. */
export function repartirPatas(comp, total) {
  const { w, h } = comp;
  const menor = Math.min(w, h);
  const armar = (lados, seguro, central = false) => {
    const sitios = lados.flatMap(([lado, s]) => enLado(lado, s, w, h, menor * (total > 12 ? 0.14 : 0.24)));
    if (central) sitios.push({ x: w * 0.3, y: h * 0.3, w: w * 0.4, h: h * 0.4 });
    return { seguro, sitios: sitios.map((s) => ({ x_rel: corto(s.x), y_rel: corto(s.y), w: corto(Math.max(1, s.w)), h: corto(Math.max(1, s.h)) })) };
  };
  if (total === 1) return { seguro: true, sitios: [{ x_rel: 0, y_rel: 0, w, h }] };
  const cuadrada = Math.max(w, h) < menor * 1.08;
  const guia = LADOS[comp.esquinaGuia] ? comp.esquinaGuia : null;
  const aLoLargo = w >= h ? 'BL' : 'TL'; // sin marca, las filas van por los lados largos
  if (comp.tipo === 'Conector' || (!guia && (total === 4 || (total % 2 === 0 && total <= 10 && !cuadrada)))) {
    if (total % 2 || (total > 4 && cuadrada)) return null;
    const [uno, , dos] = LADOS[aLoLargo];
    return armar([[uno, corridos(total / 2)], [dos, corridos(total / 2)]], false);
  }
  if (!guia) return null;
  const lados = LADOS[guia];
  const vertical = lados[0] === 'izq' || lados[0] === 'der';
  const porLoLargo = cuadrada || vertical === h > w;
  if (total === 3 || total === 5) {
    return porLoLargo ? armar([[lados[0], corridos((total + 1) / 2)], [lados[2], total === 3 ? [[0, 1]] : [[0, 3], [2, 3]]]], true) : null;
  }
  const central = total % 2 === 1;
  const n = central ? total - 1 : total;
  if (n <= 10) return porLoLargo ? armar([[lados[0], corridos(n / 2)], [lados[2], corridos(n / 2)]], n <= 8 && total !== 7, central) : null;
  // Cuatro lados. Solo el encapsulado cuadrado con la misma cantidad en cada uno no deja dudas
  if (cuadrada && n % 4 === 0) return armar(lados.map((l) => [l, corridos(n / 4)]), true, central);
  const enVertical = Math.max(1, Math.min(n / 2 - 1, Math.round((n / 2) * (h / (w + h)))));
  return armar(lados.map((l) => [l, corridos(l === 'izq' || l === 'der' ? enVertical : n / 2 - enVertical)]), false, central);
}
