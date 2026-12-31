// utils/planoPdfDosCaras.js
// Algunos planos (iPhone X, Moto G24) traen las dos caras de la placa en la misma página, una al lado de la otra.
// Aquí se busca la franja vacía que las separa y se reparte el dibujo. Recibe y devuelve la geometría de planoPdfGeometria.

const MINIMO = 20; // nombres de pieza a cada lado
const NOMBRE = /^[A-Z]{1,4}\d{2,}(_[A-Z])?$/; // también los puntos de prueba: una cara puede no tener otra cosa
const EJES = [['x', 'w', 0], ['y', 'h', 1]];

const extremos = (pts, eje) => {
  let a = Infinity, b = -Infinity;
  pts.forEach((p) => {
    if (p[eje] < a) a = p[eje];
    if (p[eje] > b) b = p[eje];
  });
  return [a, b];
};

/** Dónde cortar en un eje, o null. La placa entera tapa la franja con su borde; dos placas la dejan libre. */
function buscarCorte(nombres, trazos, [pos, lado, eje]) {
  const [otraPos, otroLado, otroEje] = EJES[1 - eje];
  const inicio = Math.min(...nombres.map((t) => t[pos]));
  const fin = Math.max(...nombres.map((t) => t[pos] + t[lado]));
  const desde = Math.min(...nombres.map((t) => t[otraPos]));
  const hasta = Math.max(...nombres.map((t) => t[otraPos] + t[otroLado]));
  const tramos = nombres.map((t) => [t[pos], t[pos] + t[lado]]);
  trazos.forEach(({ pts }) => {
    const [a, b] = extremos(pts, eje);
    const [c, d] = extremos(pts, otroEje);
    if (d < desde || c > hasta) return; // rótulos y logotipos de la hoja
    if (a <= inicio && b >= fin) return; // marco de la hoja, o el borde de una sola placa: eso se ve después
    tramos.push([a, b]);
  });
  tramos.sort((p, q) => p[0] - q[0]);
  let mejor = null;
  let tapado = inicio;
  tramos.forEach(([a, b]) => {
    if (a > tapado && tapado > inicio && a < fin) {
      const corte = (a + tapado) / 2;
      const antes = nombres.filter((t) => t[pos] + t[lado] / 2 < corte).length;
      if (antes >= MINIMO && nombres.length - antes >= MINIMO && a - tapado > (mejor?.hueco || 0)) mejor = { corte, hueco: a - tapado };
    }
    if (b > tapado) tapado = b;
  });
  return mejor && mejor.corte;
}

/** Formas posibles de partir la página en dos placas, [[mitad, mitad], ...]: lado a lado o una sobre otra. */
export function separarCaras(geometria) {
  const nombres = geometria.textos.filter((t) => NOMBRE.test(t.texto));
  if (nombres.length < MINIMO * 2) return [];
  return EJES.flatMap((ejes) => {
    const [pos, lado, eje] = ejes;
    const corte = buscarCorte(nombres, geometria.trazos, ejes);
    if (corte === null) return [];
    const enMitad = (segunda) => {
      const cabe = ({ pts }) => {
        const [a, b] = extremos(pts, eje);
        return segunda ? a >= corte : b <= corte;
      };
      return {
        trazos: geometria.trazos.filter(cabe),
        rellenos: geometria.rellenos.filter(cabe),
        textos: geometria.textos.filter((t) => (t[pos] + t[lado] / 2 >= corte) === segunda)
      };
    };
    return [[enMitad(false), enMitad(true)]];
  });
}
