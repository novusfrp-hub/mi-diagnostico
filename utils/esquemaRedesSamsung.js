// utils/esquemaRedesSamsung.js
// Lee las páginas de un esquema de Samsung, dibujado casi todo en negro: se entiende por la forma y no por el color.
// Reglas del dibujo:
//   - una unión de cables lleva siempre un cuadrito relleno;
//   - un cable que acaba en mitad de otra línea, sin cuadrito, toca el cuerpo de una pieza;
//   - dos placas iguales enfrentadas son un condensador; barras cada vez más cortas, o un triángulo relleno, GND;
//   - una barra sola con su texto es una alimentación; un pentágono o un hexágono, la salida hacia otra hoja;
//   - una flecha doble gruesa interrumpe el dibujo del cable, pero la línea sigue.
// La escala cambia en cada página: todo se mide con `u`, el alto de los pentágonos.
// Entrada y salida como leerPagina() en esquemaRedes.js. En las piezas de dos extremos no se sabe cuál es cada
// uno: sus pines salen con `libre` y `lado` (1 o 2) en vez de número.

const REF = /^([A-Z]{1,4}\d{3,5})(-\d)?$/;
const PUNTO = /^(TP|USB_BOOT)/;
const DOS_EXTREMOS = /^(C|L|R|ZD|D|V|TH|TA|LED|F)\d/;
const NUM_PIN = /^([A-Z]{1,2})?\d{1,3}$/;
const BOLA = /^[A-Z]{1,2}\d{1,3}$/;
const NOMBRE_RED = /^[A-Z0-9_+\-./#()<>[\]]{3,}$/i;
const VALOR = /^\d+(\.\d+)?[A-Z]{0,3}$/i;

const caja = (pts) => {
  let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity];
  pts.forEach(([x, y]) => {
    x1 = Math.min(x1, x);
    y1 = Math.min(y1, y);
    x2 = Math.max(x2, x);
    y2 = Math.max(y2, y);
  });
  return { x1, y1, x2, y2 };
};
const abarcar = (a, b) => ({ x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1), x2: Math.max(a.x2, b.x2), y2: Math.max(a.y2, b.y2) });
const separacion = (a, b) => Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2));
const ancho = (b) => b.x2 - b.x1;
const alto = (b) => b.y2 - b.y1;
const mayor = (b) => Math.max(ancho(b), alto(b));
const menor = (b) => Math.min(ancho(b), alto(b));
const centro = (b) => [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
const lejos = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const distancia = ([x, y], [a, b], [c, d]) => {
  const largo = (c - a) ** 2 + (d - b) ** 2;
  const t = largo ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / largo)) : 0;
  return Math.hypot(x - a - t * (c - a), y - b - t * (d - b));
};
const dentro = ([x, y], b, m = 0) => x > b.x1 - m && x < b.x2 + m && y > b.y1 - m && y < b.y2 + m;
const cerrada = (pts) => lejos(pts[0], pts[pts.length - 1]) < 0.06;
const recta = (p, q) => Math.abs(p[0] - q[0]) < 0.06 || Math.abs(p[1] - q[1]) < 0.06;
const soloRectas = (pts) => pts.slice(1).every((p, i) => recta(p, pts[i]));

function grupos(n) {
  const padre = Array.from({ length: n }, (_, i) => i);
  const raiz = (i) => {
    let r = i;
    while (padre[r] !== r) { padre[r] = padre[padre[r]]; r = padre[r]; }
    return r;
  };
  return { raiz, unir: (a, b) => { padre[raiz(a)] = raiz(b); } };
}

/** Empareja uno a uno empezando por lo más barato: Map índice de A -> índice de B. */
export function emparejar(listaA, listaB, costo, maximo) {
  const pares = [];
  listaA.forEach((a, i) => listaB.forEach((b, j) => {
    const c = costo(a, b);
    if (c <= maximo) pares.push([c, i, j]);
  }));
  pares.sort((p, q) => p[0] - q[0]);
  const deA = new Map();
  const usados = new Set();
  pares.forEach(([, i, j]) => {
    if (deA.has(i) || usados.has(j)) return;
    deA.set(i, j);
    usados.add(j);
  });
  return deA;
}

/**
 * Da a cada símbolo su nombre. En las filas pegadas el nombre más cercano puede ser el del vecino: primero se
 * corre la fila si así ningún nombre queda suelto y después se intercambian los que mejoran. Los que aun así
 * podrían ser de otro se devuelven en `dudosos`.
 */
export function nombrar(simbolos, nombres, costo, u) {
  const de = emparejar(simbolos, nombres, costo, u * 4);
  const dueno = new Map([...de].map(([s, n]) => [n, s]));
  const cerca = nombres.map((n) => simbolos.map((s, i) => [costo(s, n), i]).filter(([c]) => c < u * 1.5).sort((a, b) => a[0] - b[0]).map(([, i]) => i));
  nombres.forEach((_, inicio) => {
    if (dueno.has(inicio)) return;
    const viene = new Map();
    const cola = [inicio];
    while (cola.length > 0) {
      const n = cola.shift();
      for (const s of cerca[n]) {
        if (viene.has(s)) continue;
        viene.set(s, n);
        if (de.has(s)) { cola.push(de.get(s)); continue; }
        let libre = s;
        for (;;) {
          const nombre = viene.get(libre);
          const anterior = dueno.get(nombre);
          de.set(libre, nombre);
          dueno.set(nombre, libre);
          if (nombre === inicio) return;
          libre = anterior;
        }
      }
    }
  });

  const parejas = () => [...de.keys()].flatMap((a) => cerca[de.get(a)].filter((b) => b !== a && de.has(b)).map((b) => {
    const [na, nb] = [nombres[de.get(a)], nombres[de.get(b)]];
    return { a, b, gana: costo(simbolos[a], na) + costo(simbolos[b], nb) - costo(simbolos[a], nb) - costo(simbolos[b], na) };
  }));
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    let cambio = false;
    parejas().sort((p, q) => q.gana - p.gana).forEach(({ a, b, gana }) => {
      if (gana < u * 0.01) return;
      const [na, nb] = [de.get(a), de.get(b)];
      if (costo(simbolos[a], nombres[na]) + costo(simbolos[b], nombres[nb]) <= costo(simbolos[a], nombres[nb]) + costo(simbolos[b], nombres[na])) return;
      de.set(a, nb);
      de.set(b, na);
      cambio = true;
    });
    if (!cambio) break;
  }
  const dudosos = new Set(parejas().filter(({ gana }) => gana > -u * 0.12).flatMap(({ a, b }) => [a, b]));
  return { de, dudosos };
}

/** Algunos PDF traen cada símbolo en rayas sueltas: se unen las que siguen donde acabó la anterior. */
function unirRayas(trazos) {
  const salida = [];
  let ultimo = null;
  trazos.forEach((t) => {
    if (ultimo && !t.curvo && !ultimo.curvo && t.pts.length === 2 && t.grosor === ultimo.grosor
      && lejos(ultimo.pts[ultimo.pts.length - 1], t.pts[0]) < 0.03 && lejos(ultimo.pts[0], ultimo.pts[ultimo.pts.length - 1]) >= 0.03) {
      ultimo.pts.push(t.pts[1]);
    } else {
      ultimo = { ...t, pts: [...t.pts] };
      salida.push(ultimo);
    }
  });
  return salida;
}

export function leerPaginaSamsung(pagina, piezas) {
  return leerTrazos(pagina, piezas) || leerTrazos({ ...pagina, trazos: unirRayas(pagina.trazos) }, piezas) || [];
}

/** null si no aparece ningún pentágono: sin ellos no se conoce la escala de la hoja. */
function leerTrazos({ textos, trazos }, piezas) {
  const veces = new Map();
  trazos.forEach((t) => { const k = t.grosor.toFixed(2); veces.set(k, (veces.get(k) || 0) + 1); });
  const [grosorFino] = [...veces].sort((a, b) => b[1] - a[1])[0] || [];
  const fino = (t) => t.grosor.toFixed(2) === grosorFino;
  const altos = trazos
    .filter((t) => fino(t) && !t.curvo && t.pts.length === 6 && cerrada(t.pts) && !soloRectas(t.pts))
    .map((t) => caja(t.pts))
    .filter((b) => mayor(b) > menor(b) * 1.85 && mayor(b) < menor(b) * 2.15)
    .map(menor)
    .sort((a, b) => a - b);
  if (altos.length === 0) return null;
  const u = altos[altos.length >> 1];
  const tol = u * 0.045;

  // --- Qué es cada trazo ---
  const segs = []; // tramos horizontales y verticales: cables, cuerpos y barras
  const formas = []; // lo que lleva diagonales o curvas
  const uniones = [];
  const puertos = [];
  const circulos = [];
  const cuadros = [];
  const puntas = [];
  trazos.forEach((t) => {
    const b = caja(t.pts);
    if (!fino(t)) {
      if (cerrada(t.pts) && t.pts.length === 5 && soloRectas(t.pts) && mayor(b) < u * 0.6) uniones.push(centro(b));
      else if (t.pts.length === 3 && !soloRectas(t.pts) && mayor(b) < u * 0.7) puntas.push(b);
      return;
    }
    if (t.curvo) {
      if (cerrada(t.pts) && mayor(b) < u * 0.7) circulos.push(centro(b));
      else formas.push({ b, pts: t.pts });
      return;
    }
    if (!soloRectas(t.pts)) {
      const area = ancho(b) * alto(b) / (u * u);
      if (t.pts.length >= 6 && cerrada(t.pts) && area > 1.2 && area < 5) puertos.push(b);
      else formas.push({ b, pts: t.pts });
      return;
    }
    if (t.pts.length === 5 && cerrada(t.pts) && Math.abs(ancho(b) - u * 0.76) < u * 0.12 && Math.abs(alto(b) - u * 0.76) < u * 0.12) cuadros.push(b);
    t.pts.slice(1).forEach((q, i) => {
      const p = t.pts[i];
      if (lejos(p, q) > 0.03) segs.push({ p, q, b: caja([p, q]), horizontal: Math.abs(p[1] - q[1]) < 0.06, largo: lejos(p, q) });
    });
  });

  // --- Cables unidos ---
  const lado = u * 4;
  const celdas = new Map();
  segs.forEach(({ b }, i) => {
    for (let x = Math.floor((b.x1 - tol) / lado); x <= Math.floor((b.x2 + tol) / lado); x++) {
      for (let y = Math.floor((b.y1 - tol) / lado); y <= Math.floor((b.y2 + tol) / lado); y++) {
        const k = `${x},${y}`;
        if (!celdas.has(k)) celdas.set(k, []);
        celdas.get(k).push(i);
      }
    }
  });
  const enPunto = (p, m = tol) => (celdas.get(`${Math.floor(p[0] / lado)},${Math.floor(p[1] / lado)}`) || []).filter((i) => distancia(p, segs[i].p, segs[i].q) <= m);
  const red = grupos(segs.length);
  uniones.forEach((p) => { const l = enPunto(p, u * 0.12); l.slice(1).forEach((i) => red.unir(l[0], i)); });
  const hayUnion = (p) => uniones.some((q) => Math.abs(q[0] - p[0]) < u * 0.12 && Math.abs(q[1] - p[1]) < u * 0.12);
  const esExtremo = (i, p) => lejos(segs[i].p, p) <= tol * 1.5 || lejos(segs[i].q, p) <= tol * 1.5;
  const contactos = []; // { cable, toca, p, otro }: un cable que acaba contra una línea que no es cable
  segs.forEach((s, i) => [[s.p, s.q], [s.q, s.p]].forEach(([p, otro]) => {
    if (hayUnion(p)) return;
    const aqui = enPunto(p).filter((j) => j !== i);
    const extremos = aqui.filter((j) => esExtremo(j, p));
    if (extremos.length === 1) red.unir(i, extremos[0]);
    else if (extremos.length > 1) extremos.filter((j) => segs[j].horizontal === s.horizontal).forEach((j) => red.unir(i, j)); // cruce sin unión
    else {
      const toca = aqui.find((j) => segs[j].horizontal !== s.horizontal);
      if (toca !== undefined) contactos.push({ cable: i, toca, p, otro });
    }
  }));
  puntas.forEach((a) => puntas.forEach((z) => {
    const h = Math.abs(centro(a)[1] - centro(z)[1]) < u * 0.05;
    const v = Math.abs(centro(a)[0] - centro(z)[0]) < u * 0.05;
    const d = h ? centro(z)[0] - centro(a)[0] : centro(z)[1] - centro(a)[1];
    if (a === z || h === v || d <= 0 || d > u * 3) return;
    const eje = h ? 0 : 1;
    const alineados = segs.map((s, i) => ({ s, i })).filter(({ s }) => s.horizontal === h && Math.abs(s.p[1 - eje] - centro(a)[1 - eje]) < u * 0.06);
    const antes = alineados.find(({ s }) => Math.abs(Math.max(s.p[eje], s.q[eje]) - (h ? a.x1 : a.y1)) < u * 0.6);
    const despues = alineados.find(({ s }) => Math.abs(Math.min(s.p[eje], s.q[eje]) - (h ? z.x2 : z.y2)) < u * 0.6);
    if (antes && despues) red.unir(antes.i, despues.i);
  }));
  const miembros = new Map();
  segs.forEach((_, i) => { const r = red.raiz(i); miembros.set(r, [...(miembros.get(r) || []), i]); });

  // --- Textos ---
  // El separador entre placas numera sus contactos A1...F120: donde hay un F99, F100 es un contacto y no la pieza F100
  const contactos99 = new Set(textos.map((t) => t.texto.trim().match(/^([A-Z])99$/)?.[1]).filter(Boolean));
  const esContacto = (s) => /^[A-Z]\d{3}$/.test(s) && contactos99.has(s[0]);
  const pieza = (s) => (esContacto(s) ? null : (piezas.has(s) ? s : (piezas.has(s.match(REF)?.[1]) ? s.match(REF)[1] : null)));
  const vistos = new Set();
  const T = textos.map((t) => {
    const b = caja([[0, 0], [t.w, 0], [0, t.h * 0.72], [t.w, t.h * 0.72]].map(([a, c]) => [t.x + t.ux * a - t.uy * c, t.y + t.uy * a + t.ux * c]));
    return { texto: t.texto.trim(), h: t.h, b, vertical: Math.abs(t.uy) > 0.5 };
  }).filter((t) => {
    const k = `${t.texto} ${t.b.x1.toFixed(0)} ${t.b.y1.toFixed(0)}`; // las negritas salen repetidas
    if (!t.texto || vistos.has(k) || (t.h > u * 1.6 && !pieza(t.texto))) return false;
    vistos.add(k);
    return true;
  });
  const refs = T.filter((t) => pieza(t.texto));
  const resto = T.filter((t) => !pieza(t.texto));
  const numeros = resto.filter((t) => NUM_PIN.test(t.texto));
  const nombres = resto.filter((t) => NOMBRE_RED.test(t.texto) && /[A-Z]/i.test(t.texto) && !VALOR.test(t.texto) && !BOLA.test(t.texto));

  const puestos = new Map();
  const poner = (cable, texto, peso) => {
    const r = red.raiz(cable);
    puestos.set(r, [...(puestos.get(r) || []), { red: texto.toUpperCase(), peso }]);
  };

  // --- Barras cortas sueltas: placas de condensador, GND y alimentaciones ---
  const cortas = segs.map((s, i) => ({ ...s, i })).filter((s) => s.largo < u * 2.6);
  const enfrentadas = (barra, desde) => {
    const [m, eje] = [centro(barra.b), barra.horizontal ? 1 : 0];
    const sentido = Math.sign(m[eje] - desde[eje]);
    return cortas.filter((s) => s.horizontal === barra.horizontal && s.largo <= barra.largo * 1.05)
      .map((s) => ({ s, d: (centro(s.b)[eje] - m[eje]) * sentido, fuera: Math.abs(centro(s.b)[1 - eje] - m[1 - eje]) }))
      .filter((o) => o.fuera < u * 0.12 && o.d > u * 0.15 && o.d < u * 1.3)
      .sort((a, b) => a.d - b.d);
  };
  const placas = new Map();
  const barras = [];
  const patas = [];
  contactos.forEach((c) => {
    const barra = segs[c.toca];
    // Dos GND pegados: sus barras se tocan por la punta
    const grupo = miembros.get(red.raiz(c.toca));
    if (grupo.some((i) => segs[i].horizontal !== barra.horizontal || segs[i].largo >= u * 2.6) || grupo.length > 3 || barra.largo >= u * 2.6) { patas.push(c); return; }
    const frente = enfrentadas(barra, c.otro);
    const corta = frente.find((o) => o.s.largo < barra.largo * 0.85 && o.s.largo > barra.largo * 0.4);
    const igual = frente.find((o) => Math.abs(o.s.largo - barra.largo) < u * 0.12);
    if (igual && (!corta || igual.d <= corta.d)) placas.set(c.toca, { otra: igual.s.i, cable: c.cable });
    else if (corta) poner(c.cable, 'GND', 1);
    else barras.push(c);
  });
  const simbolos = []; // piezas de dos extremos: { b, cables }
  placas.forEach((v, i) => {
    const w = placas.get(v.otra);
    if (w && i < v.otra) simbolos.push({ b: abarcar(segs[i].b, segs[v.otra].b), cables: [v.cable, w.cable] });
  });

  // --- Formas con diagonales o curvas: resistencias, bobinas, diodos ---
  const gf = grupos(formas.length);
  const roza = (a, b) => a.pts.some((p) => b.pts.slice(1).some((q, k) => distancia(p, b.pts[k], q) < tol * 1.5));
  formas.forEach((a, i) => formas.forEach((b, j) => {
    if (j < i && separacion(a.b, b.b) < tol && (roza(a, b) || roza(b, a))) gf.unir(i, j);
  }));
  // Una barra que toca varias formas (tantalio rayado, diodo) las hace una sola pieza
  const barraDe = new Map(barras.map((c) => {
    const { p, q, b } = segs[c.toca];
    const tocadas = formas.map((f, i) => ({ f, i })).filter(({ f }) => separacion(f.b, b) < tol * 2
      && (f.pts.some((r) => distancia(r, p, q) < tol * 2) || f.pts.slice(1).some((r, k) => Math.min(distancia(p, f.pts[k], r), distancia(q, f.pts[k], r)) < tol * 2)));
    tocadas.slice(1).forEach(({ i }) => gf.unir(tocadas[0].i, i));
    return [c, tocadas[0]?.i];
  }));
  const figuras = new Map();
  formas.forEach((f, i) => {
    const r = gf.raiz(i);
    const o = figuras.get(r);
    if (o) { o.b = abarcar(o.b, f.b); o.formas.push(f); } else figuras.set(r, { b: f.b, formas: [f], extremos: new Map() });
  });
  const F = [...figuras.values()];
  segs.forEach((s, i) => [[s.p, s.q], [s.q, s.p]].forEach(([p, otro]) => F.forEach((o) => {
    if (dentro(p, o.b, tol * 2) && o.formas.some((f) => f.pts.slice(1).some((q, k) => distancia(p, f.pts[k], q) < tol * 2))) o.extremos.set(red.raiz(i), { cable: i, p, otro });
  })));
  barraDe.forEach((i, c) => {
    if (i === undefined) return;
    const o = figuras.get(gf.raiz(i));
    o.extremos.delete(red.raiz(c.toca));
    o.extremos.set(red.raiz(c.cable), { cable: c.cable, p: c.p, otro: c.otro });
  });
  F.forEach((o) => {
    const extremos = [...o.extremos.values()];
    if (Math.abs(mayor(o.b) - 2 * u) < u * 0.2 && Math.abs(menor(o.b) - u) < u * 0.15 && cuadros.some((c) => separacion(c, o.b) < u * 0.5)) {
      extremos.forEach((e) => poner(e.cable, 'GND', 1)); // triángulo relleno
      return;
    }
    if (extremos.length === 1 && o.formas.every((f) => f.pts.length >= 9)) {
      // Condensador de tres pines: un arco es el pin 2 y los otros dos van al marco de enfrente
      const [{ cable, p, otro }] = extremos;
      const eje = segs[cable].horizontal ? 0 : 1;
      const sentido = Math.sign(p[eje] - otro[eje]);
      let [mejor, d] = [null, u * 1.6];
      segs.forEach((s, j) => {
        if (red.raiz(j) === red.raiz(cable) || s.horizontal === segs[cable].horizontal || (s.p[eje] - p[eje]) * sentido <= 0) return;
        const e = distancia(p, s.p, s.q);
        if (e < d) { d = e; mejor = j; }
      });
      if (mejor !== null) extremos.push({ cable: mejor });
    }
    if (extremos.length > 0) simbolos.push({ b: o.b, cables: extremos.map((e) => e.cable) });
  });

  // --- Nombres de línea: alimentaciones y salidas de hoja ---
  const sueltas = barras.filter((c) => barraDe.get(c) === undefined);
  const deBarra = emparejar(sueltas, nombres, (c, t) => {
    const s = segs[c.toca];
    const eje = s.horizontal ? 1 : 0;
    const [m, n] = [centro(s.b), centro(t.b)];
    if ((n[eje] - m[eje]) * Math.sign(m[eje] - c.otro[eje]) < 0) return Infinity;
    return separacion(s.b, t.b) + Math.abs(n[1 - eje] - m[1 - eje]) * 0.3;
  }, u * 1.6);
  sueltas.forEach((c, i) => { if (deBarra.has(i)) poner(c.cable, nombres[deBarra.get(i)].texto, 1); });

  const salidas = puertos.map((b) => {
    let toca = null;
    segs.forEach((s, i) => [s.p, s.q].forEach((p) => { if (dentro(p, b, tol * 2)) toca = { cable: i, p }; }));
    return { b, toca };
  }).filter((o) => o.toca);
  const dePuerto = emparejar(salidas, nombres, ({ b, toca }, t) => {
    const acostado = ancho(b) > alto(b);
    if (acostado === t.vertical) return Infinity;
    const eje = acostado ? 0 : 1;
    const [m, n] = [centro(b), centro(t.b)];
    const desvio = Math.abs(n[1 - eje] - m[1 - eje]);
    if (desvio > u * 0.75) return Infinity;
    return separacion(b, t.b) + desvio + ((n[eje] - m[eje]) * (m[eje] - toca.p[eje]) < 0 ? u * 2 : 0);
  }, u * 2.2);
  salidas.forEach(({ toca }, i) => { if (dePuerto.has(i)) poner(toca.cable, nombres[dePuerto.get(i)].texto, 2); });

  // --- Chips y conectores: cuerpos con patas numeradas ---
  // El número va encima del cable (a la izquierda si es vertical), salvo en los lados de piezas volteadas
  const numerar = (sentido) => emparejar(patas, numeros, (c, t) => {
    const s = segs[c.cable];
    if (s.horizontal === t.vertical) return Infinity;
    const m = centro(t.b);
    const eje = s.horizontal ? 0 : 1;
    const encima = (s.horizontal ? m[1] - s.p[1] : s.p[0] - m[0]) * sentido;
    const avance = (m[eje] - c.p[eje]) * Math.sign(c.otro[eje] - c.p[eje]);
    if (encima < 0 || encima > u || avance < -u * 0.3 || avance > u * 4) return Infinity;
    return Math.abs(encima - u * 0.45) + Math.abs(avance) * 0.1;
  }, u * 1.2);
  const [normales, volteados] = [numerar(1), numerar(-1)];
  const porLado = new Map();
  patas.forEach((c, i) => porLado.set(c.toca, [...(porLado.get(c.toca) || []), i]));
  const deNumero = new Map();
  porLado.forEach((l) => {
    const cuantos = (m) => l.filter((i) => m.has(i)).length;
    const m = cuantos(volteados) > cuantos(normales) ? volteados : normales;
    l.forEach((i) => { if (m.has(i)) deNumero.set(i, m.get(i)); });
  });
  const cuerpos = new Map();
  patas.forEach((c, i) => {
    const r = red.raiz(c.toca);
    if (!cuerpos.has(r)) cuerpos.set(r, { b: miembros.get(r).map((j) => segs[j].b).reduce(abarcar), patas: [], conNumero: 0 });
    const o = cuerpos.get(r);
    o.patas.push({ ...c, num: deNumero.has(i) ? numeros[deNumero.get(i)].texto : '', sitio: numeros[deNumero.get(i)] });
    if (deNumero.has(i)) o.conNumero += 1;
  });
  const chips = [...cuerpos.values()].filter((o) => o.conNumero > 0).map((o) => ({ ...o, chip: true }));
  // Sin números: termistores (dos patas) y puentes, dibujados como dos cuadros con una pata cada uno
  const mudos = [...cuerpos.values()].filter((o) => o.conNumero === 0 && mayor(o.b) < u * 3);
  mudos.filter((o) => o.patas.length === 2).forEach((o) => simbolos.push({ b: o.b, cables: o.patas.map((c) => c.cable) }));
  const medios = mudos.filter((o) => o.patas.length === 1);
  medios.forEach((a, i) => medios.slice(i + 1).forEach((b) => {
    if (separacion(a.b, b.b) < u * 1.2 && (Math.abs(centro(a.b)[0] - centro(b.b)[0]) < u * 0.1 || Math.abs(centro(a.b)[1] - centro(b.b)[1]) < u * 0.1)) {
      simbolos.push({ b: abarcar(a.b, b.b), cables: [a.patas[0].cable, b.patas[0].cable] });
    }
  }));

  // --- Qué nombre es de cada símbolo ---
  const conCuerpo = refs.filter((t) => !PUNTO.test(t.texto));
  const todos = [...chips, ...simbolos.filter((s) => s.cables.length === 2)];
  const { de, dudosos } = nombrar(todos, conCuerpo, (s, t) => {
    const raro = !s.chip && !DOS_EXTREMOS.test(t.texto) ? u * 0.5 : 0; // hay condensadores que se llaman U4001
    const ajeno = s.chip && /^(C|L|R|TA)\d/.test(t.texto) ? u * 1.5 : 0; // y chips con una bobina pegada
    const [m, n] = [centro(s.b), centro(t.b)];
    if (s.chip && dentro(n, s.b)) return (t.h < u * 0.6 ? u * 0.2 : 0) + ajeno;
    // En un cable horizontal el nombre va encima: si queda debajo, es más probable que sea del siguiente
    const debajo = !s.chip && segs[s.cables[0]].horizontal && !t.vertical && n[1] < m[1] ? u * 0.4 : 0;
    return separacion(s.b, t.b) + (s.chip ? 0 : lejos(m, n) * 0.05) + debajo + raro + ajeno;
  }, u);

  // Títulos lejos de su chip: solo entre lo que quedó sin pareja
  const solos = todos.map((s, i) => ({ s, i })).filter(({ s, i }) => s.chip && !de.has(i));
  const usados = new Set(de.values());
  const restantes = conCuerpo.map((t, i) => ({ t, i })).filter(({ t, i }) => !usados.has(i) && !DOS_EXTREMOS.test(t.texto));
  emparejar(solos, restantes, (a, b) => separacion(a.s.b, b.t.b), u * 8).forEach((k, j) => de.set(solos[j].i, restantes[k].i));

  const pines = [];
  const pin = (cable, datos) => pines.push({ ...datos, nombres: puestos.get(red.raiz(cable)) || [], grupo: red.raiz(cable) });
  todos.forEach((s, i) => {
    if (!de.has(i)) return;
    const ref = pieza(conCuerpo[de.get(i)].texto);
    if (s.chip) {
      s.patas.filter((c) => c.num).forEach((c) => pin(c.cable, { ref, num: c.num, sitio: c.sitio }));
    } else if (!dudosos.has(i)) {
      s.cables.forEach((c, k) => pin(c, { ref, num: '', lado: k + 1, libre: true }));
    }
  });
  const puntos = refs.filter((t) => PUNTO.test(t.texto));
  const redondos = circulos.map((p) => ({ p, cable: enPunto(p, u * 0.45)[0] })).filter((c) => c.cable !== undefined);
  const dePunto = emparejar(puntos, redondos, (t, c) => separacion(t.b, caja([c.p])), u * 1.6);
  puntos.forEach((t, i) => { if (dePunto.has(i)) pin(redondos[dePunto.get(i)].cable, { ref: pieza(t.texto), num: '1', libre: true }); });
  return pines;
}
