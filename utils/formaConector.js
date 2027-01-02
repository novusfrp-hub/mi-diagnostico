// utils/formaConector.js
// Deduce cómo es un conector a partir de la posición y el tamaño de sus pads, para dibujarlo en 3D
// sin que la carcasa tape los pines. Funciona igual con pads de un PDF y con los dibujados a mano.

const mediana = (valores) => [...valores].sort((a, b) => a - b)[Math.floor(valores.length / 2)];

/** Pads vistos a lo largo (a, la) y a lo ancho (b, lb) de una dirección. */
const orientar = (pads, eje) => pads.map((pad) => (eje === 'x'
  ? { pad, a: pad.x_rel, la: pad.w, b: pad.y_rel, lb: pad.h }
  : { pad, a: pad.y_rel, la: pad.h, b: pad.x_rel, lb: pad.w }));

function agruparFilas(items, tolerancia) {
  const filas = [];
  [...items].sort((p, q) => p.b + p.lb / 2 - (q.b + q.lb / 2)).forEach((it) => {
    const centro = it.b + it.lb / 2;
    const fila = filas[filas.length - 1];
    if (fila && centro - fila.inicio <= tolerancia) fila.items.push(it);
    else filas.push({ inicio: centro, items: [it] });
  });
  return filas.map((f) => f.items);
}

function pasoDe(filas) {
  const pasos = filas.flatMap((fila) => {
    const centros = fila.map((i) => i.a + i.la / 2).sort((a, b) => a - b);
    return centros.slice(1).map((c, i) => c - centros[i]).filter((d) => d > 0.5);
  });
  return pasos.length > 0 ? Math.min(...pasos) : Infinity;
}

function probar(pads, eje, ancho) {
  const filas = agruparFilas(orientar(pads, eje), ancho * 0.12).sort((p, q) => q.length - p.length);
  const dos = filas.slice(0, 2).sort((p, q) => mediana(p.map((i) => i.b)) - mediana(q.map((i) => i.b)));
  return { eje, ancho, filas, dos, enDos: dos.reduce((n, f) => n + f.length, 0) };
}

const extremos = (items) => ({ a1: Math.min(...items.map((i) => i.a)), a2: Math.max(...items.map((i) => i.a + i.la)) });

/**
 * Los dos extremos de un conector de dos filas, donde la pieza metálica une ambas filas en forma de C.
 * Cada uno: { lado, brazos: pads que hacen de brazo, centros: pads verticales entre ellos, a } en medidas de la pieza.
 * Con dos o más pads verticales, la punta son esquinas separadas (conector de batería) y no una sola grapa.
 */
function puntasDe(f1, f2, resto, a1, a2) {
  const comun = mediana([...f1, ...f2].map((i) => i.la));
  return [-1, 1].map((lado) => {
    const borde = lado < 0 ? a1 : a2;
    const ultimos = [f1, f2].map((f) => f.reduce((p, q) => ((q.a - p.a) * lado > 0 ? q : p)));
    const centros = resto.filter((i) => i.lb > i.la && (lado < 0 ? i.a + i.la / 2 < borde + comun : i.a + i.la / 2 > borde - comun));
    const anchos = ultimos.every((i) => i.la > comun * 1.4 || centros.length > 0);
    return {
      lado,
      brazos: anchos ? ultimos.map((i) => i.pad) : [],
      centros: centros.map((i) => i.pad),
      a: lado < 0 ? Math.min(borde, ...centros.map((i) => i.a)) : Math.max(borde, ...centros.map((i) => i.a + i.la))
    };
  });
}

/** Extremos de un conector dibujado con sus cuatro patas: dos por lado. */
function puntasDePatas(patas, eje) {
  const items = orientar(patas, eje).sort((p, q) => p.a - q.a);
  return [[-1, items.slice(0, 2)], [1, items.slice(2)]].map(([lado, dos]) => ({
    lado,
    brazos: dos.sort((p, q) => p.b - q.b).map((i) => i.pad),
    centros: [],
    a: lado < 0 ? Math.min(...dos.map((i) => i.a)) : Math.max(...dos.map((i) => i.a + i.la))
  }));
}

/**
 * Devuelve { tipo, eje, filas, paso, cuerpo, conInterior, puntas }:
 * - 'dos_filas': conector placa a placa o FPC con pines a ambos lados. La carcasa va entre las filas.
 * - 'una_fila': zócalo de cable flexible, con los pines en un borde y el cuerpo hacia el otro.
 * - 'suelto': tarjeta, antena, contacto de resorte u otra disposición. Solo una base baja bajo los pads.
 * `cuerpo` ({x, y, w, h}) es relativo a la pieza; `filas` son listas de pads.
 */
export function formaConector(comp) {
  const pads = (comp?.pads || []).filter((p) => p.rol !== 'lug' && p.rol !== 'pata');
  const patas = (comp?.pads || []).filter((p) => p.rol === 'pata');
  const suelto = { tipo: 'suelto', eje: comp.w >= comp.h ? 'x' : 'y', filas: [], paso: Infinity, cuerpo: { x: 0, y: 0, w: comp.w, h: comp.h }, conInterior: true };
  if (pads.length < 3) return suelto;

  const [m] = [probar(pads, 'x', comp.h), probar(pads, 'y', comp.w)].sort((p, q) => (
    q.enDos - p.enDos || (q.eje === suelto.eje ? 1 : 0) - (p.eje === suelto.eje ? 1 : 0)
  ));
  const caja = (a1, a2, b1, b2) => (m.eje === 'x' ? { x: a1, y: b1, w: a2 - a1, h: b2 - b1 } : { x: b1, y: a1, w: b2 - b1, h: a2 - a1 });

  if (m.dos.length === 2 && Math.min(...m.dos.map((f) => f.length)) >= Math.max(2, m.filas[0].length * 0.5) && m.enDos >= pads.length * 0.55) {
    const [f1, f2] = m.dos;
    const largo = mediana([...f1, ...f2].map((i) => i.lb));
    const b1 = mediana(f1.map((i) => i.b + i.lb));
    const b2 = mediana(f2.map((i) => i.b));
    // Con filas completas de contactos cortos, como los dibuja el plano, el hueco puede ser mucho mayor que el pad
    const separacion = Math.min(f1.length, f2.length) >= 5 && f1.length === f2.length ? 20 : 6;
    if (b2 - b1 > largo * 0.25 && b2 - b1 <= largo * separacion) {
      const { a1, a2 } = extremos([...f1, ...f2]);
      const resto = m.filas.slice(2).flat();
      return {
        tipo: 'dos_filas',
        eje: m.eje,
        filas: [f1, f2].map((f) => f.map((i) => i.pad)),
        paso: pasoDe([f1, f2]),
        largoPad: largo,
        anchoTotal: mediana(f2.map((i) => i.b + i.lb)) - mediana(f1.map((i) => i.b)),
        cuerpo: caja(a1, a2, b1 - largo * 0.3, b2 + largo * 0.3),
        puntas: comp.pads.some((p) => p.rol === 'lug') ? [] : (patas.length === 4 ? puntasDePatas(patas, m.eje) : puntasDe(f1, f2, resto, a1, a2)),
        conInterior: resto.some((i) => i.b + i.lb > b1 && i.b < b2 && i.a > a1 + (a2 - a1) * 0.1 && i.a + i.la < a2 - (a2 - a1) * 0.1)
      };
    }
  }

  const fila = m.filas[0];
  if (fila.length >= 3 && fila.length >= pads.length * 0.55) {
    const largo = mediana(fila.map((i) => i.lb));
    const b1 = mediana(fila.map((i) => i.b));
    const antes = b1;
    const despues = m.ancho - (b1 + largo);
    const libre = Math.max(antes, despues);
    if (Math.min(antes, despues) < m.ancho * 0.2 && libre > largo * 0.8 && libre <= largo * 8) {
      const { a1, a2 } = extremos(fila);
      return {
        tipo: 'una_fila',
        eje: m.eje,
        filas: [fila.map((i) => i.pad)],
        paso: pasoDe([fila]),
        cuerpo: despues >= antes ? caja(a1, a2, b1 + largo * 0.7, m.ancho) : caja(a1, a2, 0, b1 + largo * 0.3),
        haciaMas: despues >= antes, // el cuerpo crece hacia x/y mayores
        conInterior: false
      };
    }
  }
  return suelto;
}
