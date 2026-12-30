// utils/planoPdfPads.js
// Planos de montaje que traen los pads dibujados (los de Allegro): une cada nombre con su caja y sus pads reales.
// Trabaja en coordenadas de página. No depende del lector de PDF ni del navegador.

const DOS_PADS = /^(R|C|L|D|FB|B|PL|PR|PC|FV|EMI|TA|ZD|VR|RT|LED|F)\d/;
const UN_PAD = /^(TP|SH|SPR|M|PAD|T)\d/;

function caja(pts) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x1) x1 = x;
    if (x > x2) x2 = x;
    if (y < y1) y1 = y;
    if (y > y2) y2 = y;
  }
  return { x1, y1, x2, y2 };
}
const ancho = (b) => b.x2 - b.x1;
const alto = (b) => b.y2 - b.y1;
const area = (b) => ancho(b) * alto(b);
const cx = (b) => (b.x1 + b.x2) / 2;
const cy = (b) => (b.y1 + b.y2) / 2;
const abarcar = (a, b) => ({ x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1), x2: Math.max(a.x2, b.x2), y2: Math.max(a.y2, b.y2) });
const separacion = (a, b) => Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2));
const contiene = (b, x, y, m = 0) => x >= b.x1 - m && x <= b.x2 + m && y >= b.y1 - m && y <= b.y2 + m;
const solape = (a, b) => Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));

/** Junta los rectángulos que se tocan. Devuelve listas de índices. */
function juntarTocando(cajas, tol, valen = () => true) {
  const padre = cajas.map((_, i) => i);
  const raiz = (i) => {
    let r = i;
    while (padre[r] !== r) { padre[r] = padre[padre[r]]; r = padre[r]; }
    return r;
  };
  const orden = cajas.map((_, i) => i).sort((a, b) => cajas[a].x1 - cajas[b].x1);
  let activos = [];
  orden.forEach((i) => {
    const b = cajas[i];
    activos = activos.filter((j) => cajas[j].x2 >= b.x1 - tol);
    activos.forEach((j) => { if (separacion(cajas[j], b) <= tol && valen(cajas[j], b)) padre[raiz(i)] = raiz(j); });
    activos.push(i);
  });
  const grupos = new Map();
  cajas.forEach((_, i) => {
    const r = raiz(i);
    if (!grupos.has(r)) grupos.set(r, []);
    grupos.get(r).push(i);
  });
  return [...grupos.values()];
}

const mediana = (lista) => [...lista].sort((a, b) => a - b)[Math.floor(lista.length / 2)] || 0;

/** Pads: las manchas de color, unidas si las líneas del dibujo las parten. */
function reunirPads(rellenos, coloresLinea, u) {
  const manchas = rellenos.filter((r) => r.pts.length > 2 && !coloresLinea.has(r.color)).map((r) => ({ ...r, b: caja(r.pts) }));
  // Trozos de un mismo pad: uno dentro de otro, o que juntos llenan su rectángulo
  const mismo = (a, b) => solape(a, b) > Math.min(area(a), area(b)) * 0.7 || area(abarcar(a, b)) < (area(a) + area(b)) * 1.15;
  return juntarTocando(manchas.map((m) => m.b), u * 0.03, mismo).map((indices) => {
    const partes = indices.map((i) => manchas[i]).filter((m) => Math.min(ancho(m.b), alto(m.b)) > u * 0.15);
    if (partes.length === 0) return null;
    const mayor = partes.reduce((a, m) => (area(m.b) > area(a.b) ? m : a));
    const b = partes.reduce((t, m) => abarcar(t, m.b), partes[0].b);
    const redondo = Math.abs(ancho(b) - alto(b)) < Math.max(ancho(b), alto(b)) * 0.08
      && partes.some((m) => m.pts.length > 12 && area(m.b) > area(b) * 0.8);
    return { b, color: mayor.color, redondo };
  }).filter(Boolean);
}

/** Cajas dibujadas con líneas sueltas, sean trazos o rellenos muy finos. */
function reunirCajas(rellenos, coloresLinea, cadenas, u) {
  const lineas = rellenos.filter((r) => coloresLinea.has(r.color)).map((r) => caja(r.pts));
  const finas = lineas.filter((b) => Math.min(ancho(b), alto(b)) < u * 0.4);
  const marcos = lineas.filter((b) => Math.min(ancho(b), alto(b)) > u * 2); // el marco entero en una sola figura
  const sueltas = juntarTocando(finas, u * 0.05).filter((g) => g.length > 2)
    .map((g) => g.reduce((t, i) => abarcar(t, finas[i]), finas[g[0]]));
  const enteras = cadenas.filter((c) => c.pts.length > 3).map((c) => caja(c.pts));
  return [...sueltas, ...enteras, ...marcos].filter((b) => ancho(b) > u && alto(b) > u).sort((a, b) => area(a) - area(b));
}

/**
 * Los rótulos (VBAT, GND...) junto a un punto de prueba dicen su línea. Si los puntos rotulados GND tienen un color
 * que no usa ninguno de los demás, ese es el color con el que el plano pinta los pads a tierra.
 */
function leerRotulos(textos, piezas, u) {
  const rotulos = textos.filter((t) => /^[A-Z][A-Z_]*[A-Z]$/.test(t.texto));
  const pares = [];
  rotulos.forEach((t) => {
    const b = { x1: t.x, y1: t.y, x2: t.x + t.w, y2: t.y + t.h };
    piezas.filter((n) => UN_PAD.test(n.nombre) && n.pads.length < 2).forEach((n) => {
      const d = separacion(b, n.pads[0]?.b || n.caja || n.b);
      if (d < u * 5) pares.push({ t, n, d });
    });
  });
  const usados = new Set();
  const conRed = [];
  pares.sort((a, b) => a.d - b.d).forEach(({ t, n }) => {
    if (usados.has(t) || n.red) return;
    usados.add(t);
    n.red = t.texto;
    conRed.push(n);
  });
  const colores = (lista) => new Set(lista.flatMap((n) => n.pads.map((p) => p.color)));
  const tierra = colores(conRed.filter((n) => n.red === 'GND'));
  const otros = colores(conRed.filter((n) => n.red !== 'GND'));
  const [color] = tierra;
  return tierra.size === 1 && otros.size > 0 && !otros.has(color) ? color : null;
}

/**
 * nombres: [{ texto, x, y, w, h }] ya filtrados. textos: todos, para los rótulos. cadenas: líneas del dibujo sin letras.
 * Devuelve { piezas: [{ nombre, b, pads: [{ b, redondo, red }] }], sinForma, guias }.
 * guias: agujeros de la placa, iguales en las dos caras.
 */
export function unirNombresConPads({ nombres, textos, rellenos, trazos, cadenas }) {
  const u = mediana(nombres.map((t) => Math.min(t.w, t.h)));
  const deTrazo = new Set(trazos.map((t) => t.color));
  const coloresLinea = new Set(rellenos.map((r) => r.color).filter((c) => deTrazo.has(c)));
  const pads = reunirPads(rellenos, coloresLinea, u);
  const cajas = reunirCajas(rellenos, coloresLinea, cadenas, u);
  const rotulados = nombres.map((t) => ({ nombre: t.texto, b: { x1: t.x, y1: t.y, x2: t.x + t.w, y2: t.y + t.h }, caja: null, pads: [] }));
  const letra = (n) => Math.min(ancho(n.b), alto(n.b));

  // 1. Nombre dentro de su caja: la más pequeña que lo contiene. Si varios la comparten, la caja es de otra cosa
  const usos = new Map();
  rotulados.forEach((n) => {
    n.caja = cajas.find((c) => contiene(c, cx(n.b), cy(n.b)) && ancho(c) >= ancho(n.b) * 0.45 && alto(c) >= alto(n.b) * 0.45) || null;
    if (n.caja) usos.set(n.caja, [...(usos.get(n.caja) || []), n]);
  });
  usos.forEach((lista) => { if (lista.length > 1) lista.forEach((n) => { n.caja = null; }); });

  const libres = new Set(pads);
  const tomar = (n, lista) => lista.forEach((p) => { libres.delete(p); n.pads.push(p); });

  // 2. Piezas de dos pads: dos pads iguales con el nombre en medio
  const buscarPar = (n, lista, margen) => {
    const cerca = lista.filter((p) => separacion(p.b, n.b) < letra(n) * margen && !p.redondo);
    let mejor = null;
    cerca.forEach((p, i) => cerca.slice(i + 1).forEach((q) => {
      if (Math.abs(ancho(p.b) - ancho(q.b)) > ancho(p.b) * 0.3 || Math.abs(alto(p.b) - alto(q.b)) > alto(p.b) * 0.3) return;
      const enFila = Math.abs(cy(p.b) - cy(q.b)) < alto(p.b) * 0.2 || Math.abs(cx(p.b) - cx(q.b)) < ancho(p.b) * 0.2;
      const error = Math.hypot((cx(p.b) + cx(q.b)) / 2 - cx(n.b), (cy(p.b) + cy(q.b)) / 2 - cy(n.b));
      const separados = separacion(p.b, q.b) < Math.max(ancho(n.b), alto(n.b)) * 1.5;
      if (enFila && separados && error < letra(n) * margen * 1.5 && (!mejor || error < mejor.error)) mejor = { error, par: [p, q] };
    }));
    return mejor?.par;
  };
  const deDos = rotulados.filter((n) => DOS_PADS.test(n.nombre));
  deDos.forEach((n) => {
    const par = buscarPar(n, [...libres], 0.6);
    if (par) { tomar(n, par); n.caja = null; }
  });
  // Dos piezas en línea que comparten el pad del medio, con el nombre a un lado
  const compartibles = [...libres, ...deDos.flatMap((n) => n.pads)];
  deDos.filter((n) => n.pads.length === 0).map((n) => ({ n, par: buscarPar(n, compartibles, 1.5) }))
    .forEach(({ n, par }) => { if (par?.some((p) => libres.has(p))) { tomar(n, par); n.caja = null; } });

  // 3. Nombre fuera de su caja: la caja sin nombre más próxima
  const ocupadas = new Set(rotulados.map((n) => n.caja).filter(Boolean));
  const conPads = cajas.filter((c) => !ocupadas.has(c) && [...libres].some((p) => contiene(c, cx(p.b), cy(p.b)))
    && !rotulados.some((n) => n.pads.length === 0 && !n.caja && contiene(c, cx(n.b), cy(n.b))));
  const pares = [];
  rotulados.filter((n) => !n.caja && n.pads.length === 0 && !UN_PAD.test(n.nombre)).forEach((n) => conPads.forEach((c) => {
    const d = separacion(n.b, c);
    if (d < letra(n) * 1.2) pares.push({ n, c, d });
  }));
  pares.sort((a, b) => a.d - b.d).forEach(({ n, c }) => {
    if (n.caja || ocupadas.has(c)) return;
    n.caja = c;
    ocupadas.add(c);
  });

  // 4. Pads de cada caja, empezando por las pequeñas: una grande puede tener otras piezas dentro
  rotulados.filter((n) => n.caja).sort((a, b) => area(a.caja) - area(b.caja)).forEach((n) => {
    tomar(n, [...libres].filter((p) => contiene(n.caja, cx(p.b), cy(p.b)) || solape(n.caja, p.b) > area(p.b) * 0.25));
  });

  // 5. Chips sin caja: los pads iguales que rodean al nombre, a pasos cortos
  rotulados.filter((n) => !n.caja && n.pads.length === 0 && !UN_PAD.test(n.nombre)).forEach((n) => {
    let inicio = [...libres].filter((p) => separacion(p.b, n.b) < letra(n) * 0.8);
    if (inicio.length === 0) return;
    const lado = mediana(inicio.map((p) => Math.max(ancho(p.b), alto(p.b))));
    // Pad central con otros más pequeños alrededor
    if (inicio.length === 1) inicio = [...libres].filter((p) => separacion(p.b, inicio[0].b) < lado * 0.25 && area(p.b) <= area(inicio[0].b));
    const grupo = new Set(inicio);
    const cola = [...inicio];
    while (cola.length > 0) {
      const p = cola.pop();
      libres.forEach((q) => {
        if (!grupo.has(q) && Math.abs(ancho(q.b) - ancho(p.b)) < ancho(p.b) * 0.25 && Math.abs(alto(q.b) - alto(p.b)) < alto(p.b) * 0.25
          && separacion(p.b, q.b) < lado * 1.6) { grupo.add(q); cola.push(q); }
      });
    }
    tomar(n, [...grupo]);
  });

  // 6. Puntos de prueba y contactos: el pad más próximo a su nombre
  const sueltos = [];
  rotulados.filter((n) => !n.caja && n.pads.length === 0).forEach((n) => libres.forEach((p) => {
    const d = separacion(p.b, n.b);
    if (d < letra(n) * 1.5) sueltos.push({ n, p, d });
  }));
  sueltos.sort((a, b) => a.d - b.d).forEach(({ n, p }) => { if (n.pads.length === 0 && libres.has(p)) tomar(n, [p]); });

  const guias = [...libres].filter((p) => p.redondo && ancho(p.b) > u * 4).map((p) => ({ x: cx(p.b), y: cy(p.b), d: ancho(p.b) }));
  const buenas = rotulados.filter((n) => n.caja || n.pads.length > 0);
  const tierra = leerRotulos(textos, buenas, u);
  // Manchas diminutas dentro de un chip: marcas del dibujo, no pads
  buenas.filter((n) => n.pads.length > 8).forEach((n) => {
    const normal = mediana(n.pads.map((p) => area(p.b)));
    n.pads = n.pads.filter((p) => area(p.b) > normal * 0.1);
  });
  return {
    piezas: buenas.map((n) => ({
      nombre: n.nombre,
      red: n.red || null,
      b: n.pads.reduce((t, p) => abarcar(t, p.b), n.caja || n.pads[0].b),
      pads: n.pads
        .sort((p, q) => (Math.abs(cy(p.b) - cy(q.b)) > Math.min(alto(p.b), alto(q.b)) * 0.5 ? cy(p.b) - cy(q.b) : cx(p.b) - cx(q.b)))
        .map((p) => ({ b: p.b, redondo: p.redondo, red: n.red || (p.color === tierra ? 'GND' : null) }))
    })),
    sinForma: rotulados.filter((n) => !n.caja && n.pads.length === 0).map((n) => n.nombre),
    guias
  };
}
