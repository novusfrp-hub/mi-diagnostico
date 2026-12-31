// components/boardview/VisorEsquemaPdf.jsx
// Muestra un PDF y salta al sitio donde aparece la pieza seleccionada en la placa. Al revés, un clic en el nombre
// de una pieza o de una línea la marca en la placa, y el clic en el número de un pin selecciona ese pad.
// El arrastre y el zoom mueven el DOM directamente (sin setState) y la página solo se redibuja al soltar.

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Crosshair, Maximize, Search, X, ZoomIn, ZoomOut } from 'lucide-react';
import { abrirDocumentoPdf, ubicarTextos } from '../../utils/planoPdfLector';
import { esTierra } from '../../utils/esquemaRedes';
import { crearIndice } from '../../utils/esquemaPdfIndice';
import { pareceDesignador, textoEnPunto } from '../../utils/esquemaClicPlaca';
import { lineasDePines, pareceLinea } from '../../utils/nombresDeLinea';
import { crearLectorPines, padDePin, sitiosDePad } from '../../utils/esquemaPines';

const MONO = "Consolas, 'JetBrains Mono', monospace";
const ZOOM_MAX = 16;
const LETRA_LEGIBLE = 8; // alto en píxeles del nombre buscado al saltar a él

const botonIcono = {
  display: 'inline-flex',
  padding: '3px',
  border: 'none',
  borderRadius: '4px',
  backgroundColor: 'transparent',
  color: '#cbd5e1',
  cursor: 'pointer'
};

// `destinoLinea`: { etiqueta, linea, refs } a quién se le puede poner una línea pulsada (solo en Modo Estudio).
// `punto`: { comp, pad } elegido en la placa; sin `pad` vale por la pieza entera. `piezas`: nombres de la placa.
export default function VisorEsquemaPdf({ archivo, punto = null, piezas = null, onFallo = null, destinoDe = null, onElegirDestino = null, onPinDePad = null, onIndice = null, destinoLinea = null, onPonerLinea = null }) {
  const objetivo = punto?.comp.nombre || null;
  const [estado, setEstado] = useState({ archivo: null, documento: null });
  const [vista, setVista] = useState({ pagina: 1, resultados: [], idx: 0, buscado: '' });
  const [texto, setTexto] = useState('');
  const [faltante, setFaltante] = useState(null); // aviso sobre lo último que se pulsó en el esquema
  const [pinesHoja, setPinesHoja] = useState({ lector: null, pagina: 0, lista: [] });
  const [medida, setMedida] = useState(null); // tamaño de la página actual a escala 1

  const [lineaVista, setLineaVista] = useState(null); // línea pulsada en el esquema: { nombre, previo }

  const cajaRef = useRef(null);
  const hojaRef = useRef(null);
  const baseRef = useRef(null);
  const detalleRef = useRef(null);
  const entradaRef = useRef(null);
  const marcaRef = useRef(null);
  const senaladoRef = useRef(null); // recuadro del nombre bajo el cursor
  const quietoRef = useRef(false); // el próximo resultado se marca sin mover la hoja
  const onFalloRef = useRef(onFallo);
  const onIndiceRef = useRef(onIndice);
  useEffect(() => { onFalloRef.current = onFallo; onIndiceRef.current = onIndice; });
  const camaraRef = useRef({ x: 0, y: 0, z: 1 });
  const hojaPdfRef = useRef(null);
  const tareaDetalleRef = useRef(null);
  const relojRef = useRef(null);

  const documento = estado.archivo === archivo ? estado.documento : null;
  const actual = vista.resultados[vista.idx] || null;

  // Abrir el PDF e indexar sus textos
  useEffect(() => {
    let cancelado = false;
    let tarea = null;
    (async () => {
      try {
        const abierto = await abrirDocumentoPdf(await archivo.arrayBuffer());
        tarea = abierto.tarea;
        const paginas = [];
        for (let pagina = 1; pagina <= abierto.doc.numPages && !cancelado; pagina++) {
          try {
            const hoja = await abierto.doc.getPage(pagina);
            paginas.push({ pagina, textos: ubicarTextos(hoja.getViewport({ scale: 1 }), await hoja.getTextContent()) });
          } catch (err) {
            if (!cancelado) console.warn(`Página ${pagina} del PDF sin texto legible:`, err);
          }
        }
        if (cancelado) { tarea.destroy(); return; }
        setVista({ pagina: 1, resultados: [], idx: 0, buscado: '' });
        const indice = crearIndice(paginas);
        onIndiceRef.current?.({ archivo, indice });
        setLineaVista(null);
        setEstado({
          archivo,
          documento: { doc: abierto.doc, OPS: abierto.pdfjs.OPS, total: abierto.doc.numPages, indice, conTexto: paginas.some(p => p.textos.length > 0) }
        });
      } catch (err) {
        if (!cancelado) onFalloRef.current?.(err);
      }
    })();
    return () => { cancelado = true; tarea?.destroy(); };
  }, [archivo]);

  const irAObjetivo = () => {
    setFaltante(null);
    const resultados = documento.indice.buscarNombre(objetivo);
    setTexto('');
    setVista(v => ({ pagina: resultados[0]?.pagina || v.pagina, resultados, idx: 0, buscado: objetivo }));
  };

  // Los pines se leen hoja por hoja, solo cuando se ven o se buscan
  const lector = useMemo(() => (documento?.conTexto && piezas ? crearLectorPines({ ...documento, piezas }) : null), [documento, piezas]);

  // Saltar cuando cambia la pieza seleccionada en la placa o cuando el PDF termina de abrirse
  // `propio`: pieza elegida desde este mismo esquema; no hay que saltar, ya se está viendo
  const [ultimo, setUltimo] = useState({ objetivo: null, documento: null, propio: null });
  const propioRef = useRef(null); // pieza y pad elegidos desde este mismo esquema
  if (documento && (ultimo.objetivo !== objetivo || ultimo.documento !== documento)) {
    setUltimo({ objetivo, documento, propio: null });
    if (objetivo && objetivo !== ultimo.propio) irAObjetivo();
  }

  // Y después, al número del pin elegido
  const clavePunto = punto?.pad ? `${punto.comp.id}|${punto.pad.id}` : '';
  const puntoRef = useRef(null);
  const avisarPinRef = useRef(null);
  useEffect(() => { puntoRef.current = punto; avisarPinRef.current = onPinDePad; });
  useEffect(() => {
    if (!lector || !clavePunto) return undefined;
    let cancelado = false;
    const { comp, pad } = puntoRef.current;
    const desdeAqui = propioRef.current === clavePunto;
    propioRef.current = null;
    lector.dePieza(comp.nombre).then((pines) => {
      if (cancelado) return;
      const { sitios, num } = sitiosDePad(comp, pad, pines);
      avisarPinRef.current?.({ clave: clavePunto, num, ...lineasDePines(pines, num) });
      if (desdeAqui || comp.pads.length < 3 || pines.length === 0) return;
      if (sitios.length === 0) {
        setFaltante({ nombre: comp.nombre, texto: 'está en esta hoja, pero el plano no dice qué pin es ese pad. Confírmalo con el multímetro en Estudio.' });
        return;
      }
      setFaltante(null);
      setVista({ pagina: sitios[0].pagina, resultados: sitios, idx: 0, buscado: comp.nombre });
    });
    return () => { cancelado = true; };
  }, [lector, clavePunto]);

  // Pines de la hoja a la vista, para poder pulsarlos
  useEffect(() => {
    if (!lector || !destinoDe) return undefined;
    let cancelado = false;
    const espera = setTimeout(() => lector.deHoja(vista.pagina).then((lista) => {
      if (!cancelado) setPinesHoja({ lector, pagina: vista.pagina, lista });
    }), 500);
    return () => { cancelado = true; clearTimeout(espera); };
  }, [lector, destinoDe, vista.pagina]);

  // Nombres de la página que existen en la placa
  const textosPagina = useMemo(() => documento?.indice.textosDe(vista.pagina) || [], [documento, vista.pagina]);
  const conLineas = Boolean(onPonerLinea); // en Estudio también responden las líneas que la placa aún no tiene
  const pulsables = useMemo(() => {
    if (!destinoDe) return [];
    const pines = pinesHoja.lector === lector && pinesHoja.pagina === vista.pagina ? pinesHoja.lista : [];
    const redes = new Set(pines.map((p) => p.red));
    return [...pines, ...textosPagina.filter((t) => destinoDe(t.texto) || (conLineas && (redes.has(t.texto) ? !esTierra(t.texto) : pareceLinea(t.texto))))];
  }, [textosPagina, destinoDe, conLineas, pinesHoja, lector, vista.pagina]);
  const enHoja = (e) => {
    const r = cajaRef.current.getBoundingClientRect();
    const { x, y, z } = camaraRef.current;
    return [(e.clientX - r.left - x) / z, (e.clientY - r.top - y) / z, 5 / z];
  };

  // Directo sobre el DOM: el cursor se mueve muchas veces por segundo
  const senalar = (e) => {
    const nodo = senaladoRef.current;
    if (!nodo) return;
    const t = e && e.buttons === 0 ? textoEnPunto(pulsables, ...enHoja(e)) : null;
    cajaRef.current.style.cursor = t ? 'pointer' : 'grab';
    nodo.style.display = t ? 'block' : 'none';
    if (!t) return;
    const { x, y, z } = camaraRef.current;
    nodo.style.transform = `translate(${x + t.x * z - 3}px, ${y + t.y * z - 3}px)`;
    nodo.style.width = `${t.w * z + 6}px`;
    nodo.style.height = `${t.h * z + 6}px`;
  };

  const elegirPin = async (pin) => {
    const comp = destinoDe(pin.ref)?.comp;
    if (!comp) return;
    senalar(null);
    const { pad, exacto } = padDePin(comp, pin, await lector.dePieza(pin.ref));
    propioRef.current = pad ? `${comp.id}|${pad.id}` : null;
    onElegirDestino?.(pad ? { tipo: 'pin', nombre: comp.nombre, comp, pad } : { tipo: 'pieza', nombre: comp.nombre, comp });
    quietoRef.current = pin !== actual;
    setTexto('');
    setFaltante(exacto ? null : {
      nombre: `${comp.nombre}, pin ${pin.num}`,
      texto: pad ? 'comparte línea con el pad marcado; el plano no permite saber cuál de ellos es.' : 'aún no tiene un pad seguro en la placa. Se marcó la pieza.'
    });
    setUltimo((u) => ({ ...u, propio: comp.nombre }));
    setVista((v) => ({ ...v, resultados: [pin], idx: 0, buscado: comp.nombre }));
  };

  const elegirEnHoja = (e) => {
    const punto = enHoja(e);
    const t = textoEnPunto(pulsables, ...punto);
    if (!t) {
      const otro = destinoDe && textoEnPunto(textosPagina, ...punto);
      setFaltante(otro && pareceDesignador(otro.texto) ? { nombre: otro.texto, texto: 'está en el esquema, pero no en esta placa.' } : null);
      return;
    }
    if (t.ref) { elegirPin(t); return; }
    const destino = destinoDe(t.texto);
    const esLinea = !destino || destino.tipo === 'linea';
    setLineaVista(conLineas && esLinea ? { nombre: destino?.nombre || t.texto.trim().toUpperCase(), previo: destinoLinea } : null);
    if (!destino) {
      quietoRef.current = t !== actual;
      senalar(null);
      setFaltante(null);
      setTexto('');
      const sitios = documento.indice.buscarNombre(t.texto);
      const lista = sitios.includes(t) ? sitios : [t];
      setVista((v) => ({ ...v, resultados: lista, idx: lista.indexOf(t), buscado: t.texto }));
      return;
    }
    const elegida = onElegirDestino?.(destino); // pieza y pad que quedan seleccionados en la placa
    if (destino.tipo === 'linea' && elegida?.clave !== clavePunto) propioRef.current = elegida?.clave || null;
    const lista = documento.indice.buscarNombre(destino.nombre);
    const resultados = lista.includes(t) ? lista : [t];
    quietoRef.current = t !== actual;
    senalar(null);
    setFaltante(null);
    setTexto('');
    setUltimo((u) => ({ ...u, propio: elegida?.pieza || null }));
    setVista((v) => ({ ...v, resultados, idx: resultados.indexOf(t), buscado: t.texto }));
  };

  const buscar = () => {
    if (!documento || !texto.trim()) return;
    if (vista.buscado === texto.trim() && vista.resultados.length > 1) { irAResultado(vista.idx + 1); return; }
    const resultados = documento.indice.buscarTexto(texto);
    setVista(v => ({ pagina: resultados[0]?.pagina || v.pagina, resultados, idx: 0, buscado: texto.trim() }));
  };

  const irAResultado = (i) => setVista(v => {
    const idx = (i + v.resultados.length) % v.resultados.length;
    return { ...v, idx, pagina: v.resultados[idx].pagina };
  });

  const irAPagina = (pagina) => {
    setFaltante(null);
    setVista({ pagina, resultados: [], idx: 0, buscado: '' });
  };

  // Dibuja nítida solo la parte visible
  const dibujarDetalle = useCallback(async () => {
    const hoja = hojaPdfRef.current;
    const caja = cajaRef.current;
    const lienzo = detalleRef.current;
    if (!hoja || !caja || !lienzo) return;
    tareaDetalleRef.current?.cancel();
    const { x, y, z } = camaraRef.current;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const temporal = document.createElement('canvas');
    temporal.width = Math.max(1, Math.round(caja.clientWidth * dpr));
    temporal.height = Math.max(1, Math.round(caja.clientHeight * dpr));
    const tarea = hoja.render({
      canvas: temporal,
      viewport: hoja.getViewport({ scale: z * dpr, offsetX: x * dpr, offsetY: y * dpr })
    });
    tareaDetalleRef.current = tarea;
    try {
      await tarea.promise;
    } catch {
      return; // cancelado por otro movimiento
    }
    if (hojaPdfRef.current !== hoja || tareaDetalleRef.current !== tarea) return;
    lienzo.width = temporal.width;
    lienzo.height = temporal.height;
    // Fuera de la hoja no se pinta: ahí se ve el fondo del panel
    const natural = hoja.getViewport({ scale: 1 });
    const ctx = lienzo.getContext('2d');
    ctx.beginPath();
    ctx.rect(x * dpr, y * dpr, natural.width * z * dpr, natural.height * z * dpr);
    ctx.clip();
    ctx.drawImage(temporal, 0, 0);
    lienzo.style.visibility = 'visible';
  }, []);

  const colocar = useCallback((camara) => {
    camaraRef.current = camara;
    const hoja = hojaRef.current;
    if (!hoja) return;
    hoja.style.transform = `translate(${camara.x}px, ${camara.y}px) scale(${camara.z})`;
    // La marca va en píxeles de pantalla para que su borde mida siempre lo mismo
    const marca = marcaRef.current;
    if (marca) {
      const { x, y, w, h } = marca.dataset;
      marca.style.transform = `translate(${camara.x + x * camara.z - 5}px, ${camara.y + y * camara.z - 5}px)`;
      marca.style.width = `${w * camara.z + 10}px`;
      marca.style.height = `${h * camara.z + 10}px`;
    }
    if (detalleRef.current) detalleRef.current.style.visibility = 'hidden';
    clearTimeout(relojRef.current);
    relojRef.current = setTimeout(dibujarDetalle, 140);
  }, [dibujarDetalle]);

  const ajustar = useCallback(() => {
    const caja = cajaRef.current;
    if (!caja || !medida) return;
    const z = Math.min(caja.clientWidth / medida.w, caja.clientHeight / medida.h) * 0.97;
    colocar({ z, x: (caja.clientWidth - medida.w * z) / 2, y: (caja.clientHeight - medida.h * z) / 2 });
  }, [medida, colocar]);

  const acercar = useCallback((factor, px, py) => {
    const { x, y, z } = camaraRef.current;
    const nuevo = Math.max(0.1, Math.min(ZOOM_MAX, z * factor));
    const k = nuevo / z;
    colocar({ z: nuevo, x: px - (px - x) * k, y: py - (py - y) * k });
  }, [colocar]);

  const acercarCentro = (factor) => {
    const caja = cajaRef.current;
    if (caja) acercar(factor, caja.clientWidth / 2, caja.clientHeight / 2);
  };

  // Cargar la página. Primero se dibuja la zona visible (dibujarDetalle, al encuadrar) y después,
  // un fondo completo que acompaña el movimiento.
  useEffect(() => {
    if (!documento) return undefined;
    let cancelado = false;
    let tarea = null;
    let espera = null;
    const dibujarFondo = async (hoja, natural) => {
      try {
        const viewport = hoja.getViewport({ scale: Math.min(2, 1600 / Math.max(natural.width, natural.height)) });
        const temporal = document.createElement('canvas');
        temporal.width = Math.round(viewport.width);
        temporal.height = Math.round(viewport.height);
        tarea = hoja.render({ canvas: temporal, viewport });
        await tarea.promise;
        if (cancelado || !baseRef.current) return;
        baseRef.current.width = temporal.width;
        baseRef.current.height = temporal.height;
        baseRef.current.getContext('2d').drawImage(temporal, 0, 0);
      } catch (err) {
        if (!cancelado) console.warn('No se pudo dibujar la página del PDF:', err);
      }
    };
    documento.doc.getPage(vista.pagina).then((hoja) => {
      if (cancelado) return;
      const natural = hoja.getViewport({ scale: 1 });
      if (baseRef.current) baseRef.current.width = 1; // borra la página anterior
      hojaPdfRef.current = hoja;
      setMedida({ documento, pagina: vista.pagina, w: natural.width, h: natural.height });
      espera = setTimeout(() => dibujarFondo(hoja, natural), 400);
    }).catch((err) => {
      if (!cancelado) console.warn('No se pudo abrir la página del PDF:', err);
    });
    return () => {
      cancelado = true;
      clearTimeout(espera);
      tarea?.cancel();
      tareaDetalleRef.current?.cancel();
      hojaPdfRef.current = null;
    };
  }, [documento, vista.pagina]);

  // Encuadrar: la pieza buscada si la hay; si no, la página entera
  const paginaLista = Boolean(medida && medida.documento === documento && medida.pagina === vista.pagina);
  useLayoutEffect(() => {
    if (!paginaLista) return;
    const caja = cajaRef.current;
    if (!caja) return;
    if (quietoRef.current && actual) { quietoRef.current = false; colocar(camaraRef.current); return; }
    if (!actual) { ajustar(); return; }
    const entera = Math.min(caja.clientWidth / medida.w, caja.clientHeight / medida.h);
    const z = Math.max(entera, Math.min(ZOOM_MAX, LETRA_LEGIBLE / Math.max(0.5, Math.min(actual.w, actual.h))));
    colocar({ z, x: caja.clientWidth / 2 - (actual.x + actual.w / 2) * z, y: caja.clientHeight / 2 - (actual.y + actual.h / 2) * z });
  }, [paginaLista, medida, actual, ajustar, colocar]);

  // Rueda, tamaño del panel y Ctrl+F
  useEffect(() => {
    const caja = cajaRef.current;
    if (!caja) return undefined;
    const rueda = (e) => {
      e.preventDefault();
      const r = caja.getBoundingClientRect();
      acercar(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    caja.addEventListener('wheel', rueda, { passive: false });
    const observador = new ResizeObserver(() => colocar(camaraRef.current));
    observador.observe(caja);
    return () => {
      caja.removeEventListener('wheel', rueda);
      observador.disconnect();
      clearTimeout(relojRef.current);
    };
  }, [acercar, colocar]);

  useEffect(() => {
    const tecla = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        entradaRef.current?.focus();
        entradaRef.current?.select();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const iniciarArrastre = (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    senalar(null);
    const caja = e.currentTarget;
    const inicio = { cx: e.clientX, cy: e.clientY, ...camaraRef.current };
    const mover = (ev) => colocar({ z: inicio.z, x: inicio.x + ev.clientX - inicio.cx, y: inicio.y + ev.clientY - inicio.cy });
    const soltar = (ev) => {
      const quieto = Math.hypot(ev.clientX - inicio.cx, ev.clientY - inicio.cy) < 4;
      if (ev.type === 'pointerup' && e.button === 0 && quieto && documento && paginaLista) elegirEnHoja(ev);
      caja.removeEventListener('pointermove', mover);
      caja.removeEventListener('pointerup', soltar);
      caja.removeEventListener('pointercancel', soltar);
    };
    caja.addEventListener('pointermove', mover);
    caja.addEventListener('pointerup', soltar);
    caja.addEventListener('pointercancel', soltar);
  };

  // Se ofrece al pad elegido ahora; si ese ya tiene la línea, al que estaba elegido antes del clic
  const faltaLinea = (d) => Boolean(d && lineaVista && d.linea !== lineaVista.nombre);
  const receptor = !lineaVista ? null : [destinoLinea, lineaVista.previo].find(faltaLinea) || null;

  const sinResultado = documento && vista.buscado && vista.resultados.length === 0;

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minHeight: '30px', padding: '2px 8px', backgroundColor: '#0d0f13', borderBottom: '1px solid #1f242d', color: '#cbd5e1', fontSize: '11px', flexShrink: 0, flexWrap: 'wrap' }}>
        <form
          onSubmit={(e) => { e.preventDefault(); buscar(); }}
          style={{ display: 'flex', alignItems: 'center', gap: '4px', flex: '1 1 110px', minWidth: '90px', padding: '0 6px', backgroundColor: '#161920', border: '1px solid #1f242d', borderRadius: '6px' }}
        >
          <Search size={12} color="#8b92a5" />
          <input
            ref={entradaRef}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar en el esquema"
            aria-label="Buscar en el esquema"
            style={{ flex: 1, minWidth: 0, height: '22px', border: 'none', outline: 'none', background: 'transparent', color: '#f3f4f6', fontFamily: MONO, fontSize: '11px' }}
          />
        </form>
        {documento && objetivo && vista.buscado !== objetivo && (
          <button
            type="button"
            onClick={irAObjetivo}
            title={`Volver a ${objetivo}, la pieza seleccionada en la placa`}
            style={{ ...botonIcono, alignItems: 'center', gap: '4px', padding: '3px 7px', border: '1px solid #1f242d', backgroundColor: '#161920', fontFamily: MONO, fontSize: '11px' }}
          >
            <Crosshair size={12} /> {objetivo}
          </button>
        )}
        {vista.resultados.length > 0 && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', fontFamily: MONO, color: '#93c5fd' }}>
            {vista.resultados.length > 1 && (
              <button type="button" style={botonIcono} title="Resultado anterior" aria-label="Resultado anterior" onClick={() => irAResultado(vista.idx - 1)}><ChevronLeft size={13} /></button>
            )}
            {actual.ref ? `${actual.ref} · pin ${actual.num}` : actual.texto} {vista.idx + 1}/{vista.resultados.length}
            {vista.resultados.length > 1 && (
              <button type="button" style={botonIcono} title="Resultado siguiente" aria-label="Resultado siguiente" onClick={() => irAResultado(vista.idx + 1)}><ChevronRight size={13} /></button>
            )}
          </span>
        )}
        {documento && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', fontFamily: MONO }}>
            <button type="button" style={{ ...botonIcono, opacity: vista.pagina <= 1 ? 0.4 : 1 }} disabled={vista.pagina <= 1} title="Página anterior" aria-label="Página anterior" onClick={() => irAPagina(vista.pagina - 1)}><ChevronLeft size={13} /></button>
            Pág. {vista.pagina}/{documento.total}
            <button type="button" style={{ ...botonIcono, opacity: vista.pagina >= documento.total ? 0.4 : 1 }} disabled={vista.pagina >= documento.total} title="Página siguiente" aria-label="Página siguiente" onClick={() => irAPagina(vista.pagina + 1)}><ChevronRight size={13} /></button>
          </span>
        )}
        <span style={{ display: 'inline-flex', alignItems: 'center' }}>
          <button type="button" style={botonIcono} title="Alejar" aria-label="Alejar" onClick={() => acercarCentro(1 / 1.4)}><ZoomOut size={13} /></button>
          <button type="button" style={botonIcono} title="Acercar" aria-label="Acercar" onClick={() => acercarCentro(1.4)}><ZoomIn size={13} /></button>
          <button type="button" style={botonIcono} title="Ver la página entera" aria-label="Ver la página entera" onClick={ajustar}><Maximize size={13} /></button>
        </span>
      </div>

      {lineaVista && conLineas && (
        <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 10px', backgroundColor: '#111317', borderBottom: '1px solid #1f242d', color: '#8b92a5', fontSize: '11px', flexShrink: 0 }}>
          <span style={{ fontFamily: MONO, color: '#f3f4f6', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{lineaVista.nombre}</span>
          {receptor ? (
            <button
              type="button"
              onClick={() => { onPonerLinea(lineaVista.nombre, receptor); setLineaVista({ nombre: lineaVista.nombre, previo: null }); }}
              title={receptor.linea ? `Ahora tiene ${receptor.linea}` : 'Ahora no tiene línea'}
              style={{ ...botonIcono, flexShrink: 0, padding: '4px 8px', borderRadius: '6px', backgroundColor: '#2563eb', color: '#ffffff', fontSize: '11px', fontWeight: 600 }}
            >
              Poner a {receptor.etiqueta}
            </button>
          ) : <span>{destinoLinea ? 'Ya la tiene el pad elegido.' : 'Elige un pad en la placa para ponérsela.'}</span>}
          <button type="button" style={{ ...botonIcono, marginLeft: 'auto', color: '#8b92a5' }} title="Cerrar" aria-label="Cerrar" onClick={() => setLineaVista(null)}><X size={13} /></button>
        </div>
      )}

      {faltante && !sinResultado && (
        <div role="status" style={{ padding: '5px 10px', backgroundColor: '#261c0c', color: '#f59e0b', fontSize: '11px', flexShrink: 0 }}>
          <span style={{ fontFamily: MONO }}>{faltante.nombre}</span> {faltante.texto}
        </div>
      )}

      {sinResultado && (
        <div role="status" style={{ padding: '5px 10px', backgroundColor: '#261c0c', color: '#f59e0b', fontSize: '11px', flexShrink: 0 }}>
          {documento.conTexto
            ? <><span style={{ fontFamily: MONO }}>{vista.buscado}</span> no aparece en este PDF.</>
            : 'Este PDF está escaneado: se puede ver, pero no buscar piezas en él.'}
        </div>
      )}

      <div
        ref={cajaRef}
        onPointerDown={iniciarArrastre}
        onPointerMove={senalar}
        onPointerLeave={() => senalar(null)}
        style={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden', cursor: 'grab', touchAction: 'none', backgroundColor: '#161920' }}
      >
        <div
          ref={hojaRef}
          style={{ position: 'absolute', left: 0, top: 0, width: medida?.w || 0, height: medida?.h || 0, transformOrigin: '0 0', backgroundColor: '#ffffff', visibility: paginaLista ? 'visible' : 'hidden' }}
        >
          <canvas ref={baseRef} style={{ width: '100%', height: '100%', display: 'block' }} />
        </div>
        <canvas ref={detalleRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', visibility: 'hidden' }} />
        <div ref={senaladoRef} data-senalado-esquema style={{ display: 'none', position: 'absolute', left: 0, top: 0, boxSizing: 'border-box', border: '1px solid #2563eb', borderRadius: '3px', pointerEvents: 'none' }} />
        {paginaLista && actual && (
          <div
            ref={marcaRef}
            data-marca-esquema
            data-x={actual.x}
            data-y={actual.y}
            data-w={actual.w}
            data-h={actual.h}
            style={{ position: 'absolute', left: 0, top: 0, boxSizing: 'border-box', border: '2px solid #ef4444', borderRadius: '4px', pointerEvents: 'none' }}
          />
        )}
        {!documento && (
          <div role="status" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', textAlign: 'center', color: '#8b92a5', fontSize: '12px' }}>
            Abriendo el esquema...
          </div>
        )}
      </div>
    </div>
  );
}
