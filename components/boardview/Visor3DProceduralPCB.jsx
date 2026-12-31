// components/boardview/Visor3DProceduralPCB.jsx
// Visor 3D Procedural WebGL (Three.js puro) bajo demanda:
// - 0% CPU/GPU en reposo (sin bucle requestAnimationFrame continuo)
// - Abre por defecto en Modo Bitmap (contorno extruido + color PCB) con conmutador a Modo Foto
// - TestPoints y pads circulares renderizados con CylinderGeometry (100% redondos)
// - Pin_FPC renderizados siempre limpios como pines dorados individuales (sin auto-carcasa negra)
// - Resalta exclusivamente componentes, pines y pads en rojo coral (#ef4444) sin líneas cruzadas
// - Etiquetas HTML flotantes agrupadas y con anticolisión en pantalla vía ref (0 re-renders al orbitar)

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { orientacionDesde, permitirGiroCompleto, ponerArriba, posicionPorCara } from '../../utils/camaraLibre3D';
import { Image as ImageIcon, Layers, X } from 'lucide-react';
import { normalizarNetName, esRedPropagable } from '../../utils/boardviewNetUtils';
import { tieneLineaPendiente } from '../../utils/lineasPieza';
import { cajaDe, puntoDentro } from '../../utils/ensamblePlacas';
import { agregarConector3D, medidasPadConector, METAL } from './conectores3D';

const CAMPO_VISION = 40;
// Distancia a la que la placa entera cabe en la ventana, sea cual sea su forma
const distanciaPara = (w, h, aspecto) => (Math.max(h, w / aspecto) / 2 / Math.tan((CAMPO_VISION * Math.PI) / 360)) * 1.12;
const COLOR_SELECCION_3D = 0xef4444;
const COLOR_GND_3D = 0x4b5563;
const COLOR_PAD_GOLD = 0xd4af37;

function parseHexColor(hex, fallback = 0x1c1f26) {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return parseInt(clean, 16);
}

function obtenerConfigAlturaTipo(tipo) {
  switch (tipo) {
    case 'IC':
      return { h: 1.55, color: 0x1a1d23 };
    case 'Conector':
      return { h: 1.25, color: 0x1e222a };
    case 'Bobina':
      return { h: 1.5, color: 0x32363f };
    case 'Capacitor':
      return { h: 0.95, color: 0x7a5b3a };
    case 'Resistencia':
      return { h: 0.55, color: 0x181a20 };
    case 'Diodo':
      return { h: 0.65, color: 0x1b1f26 };
    case 'Transistor':
      return { h: 0.75, color: 0x1b1f26 };
    case 'TestPoint':
      return { h: 0.14, color: 0xd4af37 };
    default:
      return { h: 0.75, color: 0x262a33 };
  }
}

// Alto máximo respecto al lado corto de la pieza. Evita que una pieza diminuta se vea como una torre.
const PROPORCION_ALTO = { IC: 0.4, Conector: 0.5, Bobina: 0.8, Capacitor: 0.9, Resistencia: 0.4, Diodo: 0.5, Transistor: 0.5 };

/** Alto estimado por tipo y tamaño (medidas en unidades 3D). */
function alturaPieza(tipo, ancho, fondo) {
  const { h } = obtenerConfigAlturaTipo(tipo);
  const proporcion = PROPORCION_ALTO[tipo];
  return proporcion ? Math.max(0.18, Math.min(h, Math.min(ancho, fondo) * proporcion)) : h;
}

/**
 * Agrupa Pin_FPC adyacentes de la misma red activa en un solo punto representativo
 * para mostrar una única etiqueta compacta (ej. "5 pines") en vez de apilar 5-6 etiquetas encima.
 */
function agruparEtiquetasPinesActivos(pinesActivos) {
  if (!pinesActivos || pinesActivos.length === 0) return [];
  const visitados = new Set();
  const grupos = [];

  for (let i = 0; i < pinesActivos.length; i++) {
    if (visitados.has(pinesActivos[i].id)) continue;
    const cola = [pinesActivos[i]];
    visitados.add(pinesActivos[i].id);
    const grupo = [];

    while (cola.length > 0) {
      const actual = cola.shift();
      grupo.push(actual);
      const acx = actual.x + actual.w / 2;
      const acy = actual.y + actual.h / 2;
      const umbral = Math.max(actual.w, actual.h, 18) * 3.4;

      for (let j = 0; j < pinesActivos.length; j++) {
        const cand = pinesActivos[j];
        if (visitados.has(cand.id)) continue;
        if ((cand.cara || 'A') !== (actual.cara || 'A')) continue;
        const ccx = cand.x + cand.w / 2;
        const ccy = cand.y + cand.h / 2;
        if (Math.hypot(ccx - acx, ccy - acy) <= umbral) {
          visitados.add(cand.id);
          cola.push(cand);
        }
      }
    }

    let sumX = 0;
    let sumY = 0;
    grupo.forEach(p => {
      sumX += p.x + p.w / 2;
      sumY += p.y + p.h / 2;
    });
    const rep = grupo[0];
    const cx = sumX / grupo.length;
    const cy = sumY / grupo.length;

    grupos.push({
      key: `pin_grp_${rep.id}`,
      comp: rep,
      cara: rep.cara || 'A',
      x: cx,
      y: cy,
      tipo: 'Pin_FPC',
      texto: grupo.length > 1 ? `${grupo.length} pines` : rep.nombre,
      esGrupoRed: grupo.length > 1,
      prioridad: grupo.length > 1 ? 2 : 3
    });
  }
  return grupos;
}

/** Lengüetas metálicas de potencia (lugs) del conector de batería, clicables e iluminadas según su línea. */
function agregarLugs3D({ scene, disposables, pickableMeshes, comp, capa, getMat, esPadActivo3D, esPadGnd3D }) {
  const { dir, grosor: boardThick, escala: normScale, x: to3dX, z: to3dZ } = capa;
  const lugs = (comp.pads || []).filter(p => p.rol === 'lug');
  const lugH3d = 0.94;
  lugs.forEach((lugPad) => {
    const lw = Math.max(0.35, lugPad.w * normScale);
    const ld = Math.max(0.35, lugPad.h * normScale);
    const lx = to3dX(comp.x + lugPad.x_rel + lugPad.w / 2);
    const lz = to3dZ(comp.y + lugPad.y_rel + lugPad.h / 2);
    const activo = esPadActivo3D(comp, lugPad);
    const esGnd = esPadGnd3D(lugPad);
    const colorLug = activo ? COLOR_SELECCION_3D : (esGnd ? COLOR_GND_3D : COLOR_PAD_GOLD);

    const lugGeo = new THREE.BoxGeometry(lw, lugH3d, ld);
    const lugMesh = new THREE.Mesh(lugGeo, getMat(colorLug));
    lugMesh.position.set(lx, dir * (boardThick / 2 + lugH3d / 2 + 0.04), lz);
    lugMesh.userData = { comp, pad: lugPad };
    scene.add(lugMesh);
    pickableMeshes.push(lugMesh);
    disposables.push(lugGeo);
  });
}

export default function Visor3DProceduralPCB({
  componentes = [],
  placaSize = { w: 1000, h: 750 },
  cadOutline = [],
  contornoPlaca = [],
  colorPlacaBitmap = '#1c1f26',
  imgCaraA = '',
  imgCaraB = '',
  caraPlaca = 'A',
  selectedCompId = null,
  selectedPadId = null,
  activeNetName = null,
  rutasRedes = {},
  onSeleccionarPad = null,
  onCambiarCara = null,
  onLimpiarSeleccion = null,
  enfoque = null, // { piezas } ids a los que debe ir la cámara, primero el seleccionado; cada objeto nuevo es una orden
  ensamble = null,
  placaSuperior = null, // { nombre, componentes, contorno, ensamble } placa montada sobre esta o subplaca (montadaEn.junto)
  onAbrirSuperior = null
}) {
  const [modoSuperior, setModoSuperior] = useState('montada'); // 'montada' | 'separada' | 'oculta'
  const [piezaSuperior, setPiezaSuperior] = useState(null);
  const montaje = placaSuperior?.ensamble?.montadaEn || null;
  const esSubplaca = Boolean(montaje?.junto);
  const [verSubplaca, setVerSubplaca] = useState(false); // es otra placa: solo acompaña a la principal si se pide
  const verSuperior = esSubplaca ? verSubplaca : Boolean(montaje) && modoSuperior !== 'oculta';
  const camaraRef = useRef(null); // conserva el punto de vista cuando se rehace la escena
  const mountRef = useRef(null);
  const labelRefsMap = useRef(new Map());
  const sceneCtxRef = useRef(null);

  const tieneFoto = Boolean(imgCaraA || imgCaraB);
  const [mostrarTexturaFoto, setMostrarTexturaFoto] = useState(false); // Siempre inicia en Modo Bitmap
  const [vistaActual, setVistaActual] = useState('isometrica');
  const [corsBloqueado, setCorsBloqueado] = useState(false);
  const [mostrarNombres3D, setMostrarNombres3D] = useState(() => componentes.length <= 50);
  const [modoVistaIC3D, setModoVistaIC3D] = useState('rayos_x'); // 'montado' | 'rayos_x' | 'sin_ic'

  const outlineActivo = useMemo(() => {
    if (Array.isArray(contornoPlaca) && contornoPlaca.length > 2) return contornoPlaca;
    if (Array.isArray(cadOutline) && cadOutline.length > 2) return cadOutline;
    return [];
  }, [contornoPlaca, cadOutline]);

  const esNetActivaValida = Boolean(activeNetName && esRedPropagable(activeNetName));
  const netNormActiva = esNetActivaValida ? normalizarNetName(activeNetName) : '';

  const totalPuntosNetActiva = useMemo(() => {
    if (!esNetActivaValida) return 0;
    let total = 0;
    [...componentes, ...(verSuperior ? placaSuperior.componentes : [])].forEach(c => {
      (c.pads || []).forEach(p => {
        if (normalizarNetName(p.netName) === netNormActiva) total += 1;
      });
      if (tieneLineaPendiente(c, netNormActiva)) total += 1;
    });
    return total;
  }, [componentes, esNetActivaValida, netNormActiva, verSuperior, placaSuperior]);

  // Etiquetas flotantes optimizadas:
  // - Arriba se muestra siempre la píldora fija con el nombre de la línea activa
  // - Sobre la placa: designador físico en componentes/pines sueltos y conteo compacto ("5 pines") en bloques
  const etiquetasVisibles = useMemo(() => {
    if (esNetActivaValida) {
      const tocados = componentes.filter(c => (c.pads || []).some(p => normalizarNetName(p.netName) === netNormActiva) || tieneLineaPendiente(c, netNormActiva));
      const deLaOtra = new Set(verSuperior ? placaSuperior.componentes.filter(c => (c.pads || []).some(p => normalizarNetName(p.netName) === netNormActiva) || tieneLineaPendiente(c, netNormActiva)) : []);
      const noPines = [...tocados, ...deLaOtra]
        .filter(c => c.tipo !== 'Pin_FPC')
        .map(c => ({
          key: `${deLaOtra.has(c) ? 'sup_' : ''}${c.id}`,
          superior: deLaOtra.has(c),
          comp: c,
          cara: c.cara || 'A',
          x: c.x + c.w / 2,
          y: c.y + c.h / 2,
          tipo: c.tipo,
          texto: c.nombre,
          esGrupoRed: false,
          prioridad: c.id === selectedCompId ? 0 : 1
        }));
      const pines = tocados.filter(c => c.tipo === 'Pin_FPC');
      const gruposPines = agruparEtiquetasPinesActivos(pines);
      return [...noPines, ...gruposPines].sort((a, b) => a.prioridad - b.prioridad).slice(0, 20);
    }
    if (selectedCompId) {
      const sel = componentes.find(c => c.id === selectedCompId);
      if (!sel) return [];
      return [{
        key: sel.id,
        comp: sel,
        cara: sel.cara || 'A',
        x: sel.x + sel.w / 2,
        y: sel.y + sel.h / 2,
        tipo: sel.tipo,
        texto: sel.nombre,
        esGrupoRed: false,
        prioridad: 0
      }];
    }
    // Nombres generales: los de cada cara por separado; al dibujar solo se ven los del lado que se mira
    const generales = (lista, cara, superior = false) => lista
      .filter(c => (c.cara || 'A') === cara && (mostrarNombres3D ? c.tipo !== 'Pin_FPC' : (c.tipo === 'IC' || c.tipo === 'Conector')))
      .slice(0, mostrarNombres3D ? 40 : 10)
      .map(c => ({
        key: `${superior ? 'sup_' : ''}${c.id}`,
        comp: c,
        cara,
        superior,
        general: true,
        x: c.x + c.w / 2,
        y: c.y + c.h / 2,
        tipo: c.tipo,
        texto: c.nombre,
        esGrupoRed: false,
        prioridad: (c.tipo === 'IC' || c.tipo === 'Conector') ? 1 : 2
      }));
    // Lo que queda debajo de la placa superior no se nombra mientras esté tapado
    const tapada = (c) => verSuperior && !esSubplaca && (c.cara || 'A') === montaje.cara && placaSuperior.contorno?.length > 3
      && puntoDentro((c.x + c.w / 2 - montaje.dx) / montaje.k, (c.y + c.h / 2 - montaje.dy) / montaje.k, placaSuperior.contorno);
    const libres = componentes.filter(c => !tapada(c));
    return [
      ...(verSuperior ? [...generales(placaSuperior.componentes, 'A', true), ...generales(placaSuperior.componentes, 'B', true)] : []),
      ...generales(libres, 'A'),
      ...generales(libres, 'B')
    ];
  }, [componentes, esNetActivaValida, netNormActiva, selectedCompId, mostrarNombres3D, verSuperior, esSubplaca, montaje, placaSuperior]);

  const etiquetasRef = useRef(etiquetasVisibles);
  useEffect(() => {
    etiquetasRef.current = etiquetasVisibles;
  }, [etiquetasVisibles]);

  // Escala normalizada para mantener la placa en ~100 unidades Three.js
  const boardW = Math.max(100, placaSize?.w || 1000);
  const boardH = Math.max(100, placaSize?.h || 750);
  const normScale = 100 / Math.max(boardW, boardH);
  const w3d = boardW * normScale;
  const h3d = boardH * normScale;
  const boardThick = 1.6;

  const to3dX = useCallback((x2d) => (x2d - boardW / 2) * normScale, [boardW, normScale]);
  const to3dZ = useCallback((y2d) => (y2d - boardH / 2) * normScale, [boardH, normScale]);

  // Cada cara de cada placa tiene su altura, su sentido y su paso de plano a 3D.
  //   dir: hacia dónde crecen las piezas · grosor/2: distancia del centro a la superficie (negativa en una cara interior)
  const ejeB = ensamble?.ejeB || 0;
  // La franja mantiene separadas las placas: debe librar la pieza más alta que queda debajo
  const altoFranja = useMemo(() => {
    const cara = ensamble?.franja?.cara || (esSubplaca ? null : montaje?.cara);
    if (!cara) return 0;
    const caja = cajaDe(ensamble?.franja?.puntos || contornoPlaca);
    return componentes.reduce((alto, c) => (
      (c.cara || 'A') === cara && c.x > caja.x && c.y > caja.y && c.x + c.w < caja.x + caja.w && c.y + c.h < caja.y + caja.h
        ? Math.max(alto, alturaPieza(c.tipo, c.w * normScale, c.h * normScale) + 0.5)
        : alto
    ), 1.2);
  }, [componentes, contornoPlaca, ensamble, montaje, esSubplaca, normScale]);

  // La subplaca va en el mismo plano que la principal, centrada bajo ella como dentro del equipo
  const sitioSubplaca = useMemo(() => {
    if (!esSubplaca) return null;
    const cajaDePlaca = (contorno, piezas) => cajaDe(contorno?.length > 2 ? contorno : piezas.flatMap(c => [{ x: c.x, y: c.y }, { x: c.x + c.w, y: c.y + c.h }]));
    const arriba = outlineActivo.length > 2 ? cajaDe(outlineActivo) : { x: 0, y: 0, w: boardW, h: boardH };
    const abajo = cajaDePlaca(placaSuperior.contorno, placaSuperior.componentes);
    const { k } = montaje;
    const hueco = arriba.w * 0.09;
    return {
      dx: arriba.x + arriba.w / 2 - (abajo.x + abajo.w / 2) * k,
      dy: arriba.y + arriba.h + hueco - abajo.y * k,
      alto: Math.max(0, arriba.y + arriba.h + hueco + abajo.h * k - boardH) * normScale
    };
  }, [esSubplaca, montaje, placaSuperior, outlineActivo, boardW, boardH, normScale]);
  // La cámara encuadra las dos placas y deja libre el sitio de la barra inferior
  const altoExtra = verSuperior && sitioSubplaca ? sitioSubplaca.alto + (h3d + sitioSubplaca.alto) * 0.16 : 0;
  const altoVista = h3d + altoExtra;
  const centroVista = altoExtra / 2;

  const capas = useMemo(() => {
    const deCara = (cara) => {
      const espejo = cara === 'B' && ejeB > 0;
      return { dir: cara === 'B' ? -1 : 1, grosor: boardThick, escala: normScale, espejo, x: (v) => to3dX(espejo ? ejeB - v : v), z: to3dZ };
    };
    const salida = { principal: { A: deCara('A'), B: deCara('B') }, superior: null };
    if (!montaje) return salida;
    if (sitioSubplaca) {
      const { dx, dy } = sitioSubplaca;
      const ejeSub = placaSuperior.ensamble.ejeB || 0;
      const deSub = (cara) => {
        const espejo = cara === 'B' && ejeSub > 0;
        return {
          dir: cara === 'B' ? -1 : 1,
          grosor: boardThick,
          escala: normScale * montaje.k,
          espejo,
          x: (v) => to3dX((espejo ? ejeSub - v : v) * montaje.k + dx),
          z: (v) => to3dZ(v * montaje.k + dy)
        };
      };
      salida.superior = { A: deSub('A'), B: deSub('B'), centro: 0 };
      return salida;
    }
    const base = salida.principal[montaje.cara === 'B' ? 'B' : 'A'];
    const hueco = boardThick / 2 + altoFranja + (modoSuperior === 'separada' ? 16 : 0);
    const ejeSup = placaSuperior.ensamble.ejeB || 0;
    const deSuperior = (cara) => {
      const espejo = cara === 'B' && ejeSup > 0;
      return {
        dir: cara === 'B' ? -base.dir : base.dir,
        grosor: cara === 'B' ? -2 * hueco : 2 * (hueco + boardThick),
        escala: normScale * montaje.k,
        espejo: base.espejo !== espejo,
        x: (v) => base.x((espejo ? ejeSup - v : v) * montaje.k + montaje.dx),
        z: (v) => base.z(v * montaje.k + montaje.dy)
      };
    };
    salida.superior = { A: deSuperior('A'), B: deSuperior('B'), centro: base.dir * (hueco + boardThick / 2) };
    return salida;
  }, [ejeB, montaje, placaSuperior, normScale, to3dX, to3dZ, altoFranja, modoSuperior, sitioSubplaca]);
  const capasRef = useRef(capas);
  useEffect(() => { capasRef.current = capas; }, [capas]);

  const caraPlacaRef = useRef(caraPlaca);
  const onSeleccionarPadRef = useRef(onSeleccionarPad);
  useEffect(() => {
    caraPlacaRef.current = caraPlaca;
    onSeleccionarPadRef.current = onSeleccionarPad;
  });

  // Con caras espejadas, la Cara B se mira desde el lado opuesto para verla igual que en 2D
  const ladoB = ejeB ? -1 : 1;

  // Función de cámara suave (lerp ~350ms, se detiene sola -> 0% CPU en reposo)
  const moverCamaraA = useCallback((targetPos, targetLook, signoArriba) => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const { camera, controls, requestRender } = ctx;
    if (ctx.animFrameId) cancelAnimationFrame(ctx.animFrameId);
    // Gira alrededor de la placa (no la atraviesa) y deja el arrastre listo para la cara de llegada
    const startTarget = controls.target.clone();
    const startDist = camera.position.distanceTo(startTarget);
    const targetDist = targetPos.distanceTo(targetLook);
    const startGiro = camera.quaternion.clone();
    const targetGiro = orientacionDesde(targetPos, targetLook, signoArriba);
    controls.enabled = false;
    const t0 = performance.now();
    const dur = 340;

    const step = (now) => {
      const u = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - u, 3);
      controls.target.lerpVectors(startTarget, targetLook, ease);
      if (u < 1) {
        camera.quaternion.slerpQuaternions(startGiro, targetGiro, ease);
        camera.position.set(0, 0, startDist + (targetDist - startDist) * ease).applyQuaternion(camera.quaternion).add(controls.target);
        ctx.animFrameId = requestAnimationFrame(step);
      } else {
        ctx.terminar();
      }
      requestRender();
    };
    ctx.terminar = () => {
      cancelAnimationFrame(ctx.animFrameId);
      ctx.animFrameId = null;
      camera.position.copy(targetPos);
      controls.target.copy(targetLook);
      ponerArriba(camera, controls, signoArriba);
      controls.enabled = true;
      controls.update();
    };
    ctx.destino = { posicion: targetPos, objetivo: targetLook, arriba: signoArriba };
    ctx.animFrameId = requestAnimationFrame(step);
  }, []);

  const animarCamaraA = useCallback((preset) => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const { camera } = ctx;
    setVistaActual(preset);

    const distBase = distanciaPara(w3d, altoVista, camera.aspect);
    let enB = false;
    let desde = [0, distBase, 0.01];

    if (preset === 'caraA') {
      if (onCambiarCara && caraPlaca !== 'A') onCambiarCara('A');
    } else if (preset === 'caraB') {
      enB = true;
      if (onCambiarCara && caraPlaca !== 'B') onCambiarCara('B');
    } else if (preset === 'darLaVuelta') {
      enB = camera.position.y >= 0;
      setVistaActual(enB ? 'caraB' : 'caraA');
      if (onCambiarCara) onCambiarCara(enB ? 'B' : 'A');
    } else if (preset === 'isometrica') {
      enB = caraPlaca === 'B';
      desde = [distBase * 0.42, distBase * 0.72, distBase * 0.58];
    } else if (preset === 'verTodo') {
      enB = camera.position.y < 0;
      desde = [0, distBase * 1.05, distBase * 0.35];
    }

    const centro = new THREE.Vector3(0, 0, centroVista);
    moverCamaraA(posicionPorCara(enB, ladoB, ...desde).add(centro), centro, enB ? -1 : 1);
  }, [w3d, altoVista, centroVista, caraPlaca, onCambiarCara, ladoB, moverCamaraA]);

  // Inicialización de escena WebGL
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090a0c);

    const camera = new THREE.PerspectiveCamera(CAMPO_VISION, width / height, 0.5, 1200);
    const distInit = distanciaPara(w3d, altoVista, camera.aspect);
    const enB = caraPlacaRef.current === 'B';
    camera.position.copy(posicionPorCara(enB, ladoB, distInit * 0.38, distInit * 0.75, distInit * 0.55));
    camera.position.z += centroVista;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false; // Sin damping continuo = 0% CPU en reposo
    controls.screenSpacePanning = true;
    controls.minDistance = 12;
    controls.maxDistance = 380;
    permitirGiroCompleto(camera, controls);
    ponerArriba(camera, controls, enB ? -1 : 1);
    controls.target.set(0, 0, centroVista);
    const claveCamara = `${w3d.toFixed(2)}x${altoVista.toFixed(2)}`;
    if (camaraRef.current?.clave === claveCamara) {
      camera.position.copy(camaraRef.current.posicion);
      controls.target.copy(camaraRef.current.objetivo);
      ponerArriba(camera, controls, camaraRef.current.arriba);
    }
    controls.update();

    const ambient = new THREE.AmbientLight(0xffffff, 0.84);
    scene.add(ambient);
    const dirTop = new THREE.DirectionalLight(0xffffff, 0.75);
    dirTop.position.set(45, 90, 55);
    scene.add(dirTop);
    const dirBot = new THREE.DirectionalLight(0xffffff, 0.75);
    dirBot.position.copy(posicionPorCara(true, ladoB, 40, 80, 45));
    scene.add(dirBot);

    const disposables = [];
    const pickableMeshes = [];
    const bitmapColorHex = parseHexColor(colorPlacaBitmap, 0x1c1f26);

    // 1. Sustrato de la placa PCB (Modo Bitmap con contorno extruido vs Modo Foto)
    const usarBitmapExtruido = !mostrarTexturaFoto && outlineActivo.length > 2;

    if (usarBitmapExtruido || (outlineActivo.length > 2 && !tieneFoto)) {
      const shape = new THREE.Shape();
      outlineActivo.forEach((pt, idx) => {
        const sx = to3dX(pt.x);
        const sy = -to3dZ(pt.y);
        if (idx === 0) shape.moveTo(sx, sy);
        else shape.lineTo(sx, sy);
      });
      shape.closePath();
      const huecos = ensamble?.huecos || [];
      huecos.forEach(({ puntos }) => shape.holes.push(new THREE.Path(puntos.map(pt => new THREE.Vector2(to3dX(pt.x), -to3dZ(pt.y))))));

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: boardThick, bevelEnabled: false });
      extrudeGeo.rotateX(-Math.PI / 2);
      extrudeGeo.translate(0, -boardThick / 2, 0);
      const boardMat = new THREE.MeshLambertMaterial({ color: bitmapColorHex });
      const boardMesh = new THREE.Mesh(extrudeGeo, boardMat);
      scene.add(boardMesh);
      disposables.push(extrudeGeo, boardMat);

      const lineMat = new THREE.LineBasicMaterial({ color: 0xa38452 });
      disposables.push(lineMat);

      const ptsTop = outlineActivo.map(pt => new THREE.Vector3(to3dX(pt.x), boardThick / 2 + 0.04, to3dZ(pt.y)));
      const gTop = new THREE.BufferGeometry().setFromPoints(ptsTop);
      scene.add(new THREE.LineLoop(gTop, lineMat));
      disposables.push(gTop);

      const ptsBot = outlineActivo.map(pt => new THREE.Vector3(to3dX(pt.x), -boardThick / 2 - 0.04, to3dZ(pt.y)));
      const gBot = new THREE.BufferGeometry().setFromPoints(ptsBot);
      scene.add(new THREE.LineLoop(gBot, lineMat));
      disposables.push(gBot);
      huecos.forEach(({ puntos }) => [1, -1].forEach((lado) => {
        const g = new THREE.BufferGeometry().setFromPoints(puntos.map(pt => new THREE.Vector3(to3dX(pt.x), lado * (boardThick / 2 + 0.04), to3dZ(pt.y))));
        scene.add(new THREE.LineLoop(g, lineMat));
        disposables.push(g);
      }));
    } else {
      const boxGeo = new THREE.BoxGeometry(w3d, boardThick, h3d);
      const sideMat = new THREE.MeshLambertMaterial({ color: 0x14171d });
      const topMat = new THREE.MeshLambertMaterial({ color: mostrarTexturaFoto ? 0x23262e : bitmapColorHex });
      const botMat = new THREE.MeshLambertMaterial({ color: mostrarTexturaFoto ? 0x1b1e25 : bitmapColorHex });
      const materials = [sideMat, sideMat, topMat, botMat, sideMat, sideMat];
      const boardMesh = new THREE.Mesh(boxGeo, materials);
      scene.add(boardMesh);
      disposables.push(boxGeo, sideMat, topMat, botMat);

      // Si hay contorno trazado sobre foto, mostrar la silueta dorada como guía;
      // si estamos en Bitmap sin contorno aún, dibujar borde dorado alrededor del rectángulo para delimitar la placa.
      if (outlineActivo.length > 2) {
        const lineMat = new THREE.LineBasicMaterial({ color: 0xa38452 });
        const ptsTop = outlineActivo.map(pt => new THREE.Vector3(to3dX(pt.x), boardThick / 2 + 0.05, to3dZ(pt.y)));
        const gTop = new THREE.BufferGeometry().setFromPoints(ptsTop);
        scene.add(new THREE.LineLoop(gTop, lineMat));
        disposables.push(lineMat, gTop);
      } else if (!mostrarTexturaFoto) {
        const lineMat = new THREE.LineBasicMaterial({ color: 0xa38452 });
        const hw = w3d / 2;
        const hh = h3d / 2;
        const ptsRect = [
          new THREE.Vector3(-hw, boardThick / 2 + 0.05, -hh),
          new THREE.Vector3(hw, boardThick / 2 + 0.05, -hh),
          new THREE.Vector3(hw, boardThick / 2 + 0.05, hh),
          new THREE.Vector3(-hw, boardThick / 2 + 0.05, hh)
        ];
        const gRect = new THREE.BufferGeometry().setFromPoints(ptsRect);
        scene.add(new THREE.LineLoop(gRect, lineMat));
        disposables.push(lineMat, gRect);
      }

      if (mostrarTexturaFoto) {
        setCorsBloqueado(false);
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');
        if (imgCaraA) {
          loader.load(
            imgCaraA,
            (tex) => {
              tex.colorSpace = THREE.SRGBColorSpace;
              topMat.map = tex;
              topMat.color.setHex(0xffffff);
              topMat.needsUpdate = true;
              disposables.push(tex);
              requestRender();
            },
            undefined,
            () => setCorsBloqueado(true)
          );
        }
        if (imgCaraB) {
          loader.load(
            imgCaraB,
            (tex) => {
              tex.colorSpace = THREE.SRGBColorSpace;
              botMat.map = tex;
              botMat.color.setHex(0xffffff);
              botMat.needsUpdate = true;
              disposables.push(tex);
              requestRender();
            },
            undefined,
            () => setCorsBloqueado(true)
          );
        }
      }
    }

    // 1B. Franja separadora y placa montada encima
    const agregarLamina = (puntos, capa, desde, alto, color, borde, huecos = []) => {
      const shape = new THREE.Shape();
      puntos.forEach((pt, idx) => (idx === 0 ? shape.moveTo(capa.x(pt.x), -capa.z(pt.y)) : shape.lineTo(capa.x(pt.x), -capa.z(pt.y))));
      shape.closePath();
      huecos.forEach((h) => shape.holes.push(new THREE.Path(h.puntos.map((pt) => new THREE.Vector2(capa.x(pt.x), -capa.z(pt.y))))));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: alto, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, desde, 0);
      const mat = new THREE.MeshLambertMaterial({ color });
      const malla = new THREE.Mesh(geo, mat);
      scene.add(malla);
      const matLinea = new THREE.LineBasicMaterial({ color: borde });
      disposables.push(geo, mat, matLinea);
      [desde - 0.04, desde + alto + 0.04].forEach((y) => {
        const g = new THREE.BufferGeometry().setFromPoints(puntos.map((pt) => new THREE.Vector3(capa.x(pt.x), y, capa.z(pt.y))));
        scene.add(new THREE.LineLoop(g, matLinea));
        disposables.push(g);
      });
      return malla;
    };
    if (ensamble?.franja?.puntos?.length > 3) {
      const capa = capas.principal[ensamble.franja.cara === 'B' ? 'B' : 'A'];
      const inicio = capa.dir > 0 ? boardThick / 2 : -boardThick / 2 - altoFranja;
      agregarLamina(ensamble.franja.puntos, capa, inicio, altoFranja, 0x3a3528, 0x8a7446);
    }
    if (verSuperior && placaSuperior.contorno?.length > 3) {
      const malla = agregarLamina(placaSuperior.contorno, capas.superior.A, capas.superior.centro - boardThick / 2, boardThick, bitmapColorHex, 0xa38452, placaSuperior.ensamble?.huecos);
      malla.userData = { superior: true };
      pickableMeshes.push(malla);
    }

    // 2. Los Pin_FPC sueltos se renderizan limpios como pines dorados individuales (sin auto-carcasa negra encima).
    // La carcasa solo se dibuja en las piezas de tipo "Conector".

    // 3. Cuerpos 3D de Componentes (IC, Conector según sus pads, Pasivos con terminales metálicos)
    const matCache = new Map();
    const getMat = (hex) => {
      if (!matCache.has(hex)) {
        const m = new THREE.MeshLambertMaterial({ color: hex });
        matCache.set(hex, m);
        disposables.push(m);
      }
      return matCache.get(hex);
    };

    const rectPadsList = [];
    const circlePadsList = [];
    const bgaBallsList = [];
    const contactosList = []; // pines que suben por la carcasa de los conectores
    const formasConector = new Map();

    const icRayosXMat = new THREE.MeshLambertMaterial({
      color: 0x181b22,
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    });
    const whiteDotMat = getMat(0xf3f4f6);
    disposables.push(icRayosXMat);

    const esPadActivo3D = (c, p) => {
      if (!p) return false;
      const esSel = c.id === selectedCompId && p.id === selectedPadId;
      const esNet = esNetActivaValida && normalizarNetName(p.netName) === netNormActiva;
      return esSel || esNet;
    };

    const esPadGnd3D = (p) => Boolean(p && (p.tipo === 'GND' || normalizarNetName(p.netName) === 'GND'));

    const piezas = componentes.map(comp => ({ comp, capa: capas.principal[comp.cara === 'B' ? 'B' : 'A'] }));
    const piezasSuperiores = new Set();
    if (verSuperior) {
      placaSuperior.componentes.forEach(comp => {
        piezas.push({ comp, capa: capas.superior[comp.cara === 'B' ? 'B' : 'A'] });
        piezasSuperiores.add(comp);
      });
    }

    piezas.forEach(({ comp, capa }) => {
      // Dentro de este bucle, grosor, escala y posición son los de la cara donde está la pieza
      const { dir, grosor: boardThick, escala: normScale, x: to3dX, z: to3dZ } = capa;
      const esCompSeleccionado = comp.id === selectedCompId;
      const tocaRedActiva = esNetActivaValida && ((comp.pads || []).some(p => normalizarNetName(p.netName) === netNormActiva) || tieneLineaPendiente(comp, netNormActiva));
      const estaActivo = esCompSeleccionado || tocaRedActiva;

      (comp.pads || []).forEach(pad => {
        if (comp.tipo === 'Conector' && pad.rol === 'lug') {
          // Los lugs se dibujan con volumen propio en agregarLugs3D
          return;
        }
        const esCircular = pad.forma === 'circle' || comp.tipo === 'TestPoint';
        if (esCircular) {
          circlePadsList.push({ comp, pad, capa });
          if (comp.tipo === 'IC') {
            bgaBallsList.push({ comp, pad, capa });
          }
        } else {
          rectPadsList.push({ comp, pad, capa });
        }
      });

      if (comp.tipo === 'Pin_FPC' || comp.tipo === 'TestPoint') return;

      const cfg = obtenerConfigAlturaTipo(comp.tipo);
      const cw = Math.max(0.45, comp.w * normScale);
      const ch = Math.max(0.45, comp.h * normScale);
      const hVol = alturaPieza(comp.tipo, cw, ch);
      const cx3d = to3dX(comp.x + comp.w / 2);
      const cz3d = to3dZ(comp.y + comp.h / 2);
      const cy3d = dir * (boardThick / 2 + hVol / 2 + 0.05);

      const esPasivo2Pin = (comp.tipo === 'Resistencia' || comp.tipo === 'Capacitor' || comp.tipo === 'Bobina' || comp.tipo === 'Diodo');

      if (comp.tipo === 'IC') {
        const tieneBallsBGA = (comp.pads || []).some(p => p.forma === 'circle' || comp.bgaConfig?.etiquetado === 'bga');
        const ballLift = tieneBallsBGA ? 0.34 : 0.05;
        const esquinaGuia = comp.esquinaGuia || 'TL';
        const minC = Math.min(cw, ch);
        const dotR = Math.max(0.18, Math.min(0.45, minC * 0.055));
        const dotOff = Math.max(dotR + 0.18, Math.min(0.8, minC * 0.09));
        const dotX3d = ((esquinaGuia === 'TR' || esquinaGuia === 'BR') !== capa.espejo) ? (cx3d + cw / 2 - dotOff) : (cx3d - cw / 2 + dotOff);
        const dotZ3d = (esquinaGuia === 'BL' || esquinaGuia === 'BR') ? (cz3d + ch / 2 - dotOff) : (cz3d - ch / 2 + dotOff);

        if (modoVistaIC3D === 'sin_ic') {
          // Solo pads sobre la placa + perímetro guía + punto blanco Pin 1 sobre la PCB
          const yRef = dir * (boardThick / 2 + 0.08);
          const hw = cw / 2;
          const hh = ch / 2;
          const borderPts = [
            new THREE.Vector3(cx3d - hw, yRef, cz3d - hh),
            new THREE.Vector3(cx3d + hw, yRef, cz3d - hh),
            new THREE.Vector3(cx3d + hw, yRef, cz3d + hh),
            new THREE.Vector3(cx3d - hw, yRef, cz3d + hh)
          ];
          const bGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
          const bMat = new THREE.LineBasicMaterial({ color: estaActivo ? COLOR_SELECCION_3D : 0x4b5563 });
          scene.add(new THREE.LineLoop(bGeo, bMat));
          disposables.push(bGeo, bMat);

          const dotGeo = new THREE.CylinderGeometry(dotR, dotR, 0.05, 16);
          const dotMesh = new THREE.Mesh(dotGeo, whiteDotMat);
          dotMesh.position.set(dotX3d, dir * (boardThick / 2 + 0.09), dotZ3d);
          scene.add(dotMesh);
          disposables.push(dotGeo);
        } else {
          // 'montado' o 'rayos_x'
          const geo = new THREE.BoxGeometry(cw, hVol, ch);
          const mat = modoVistaIC3D === 'rayos_x' ? icRayosXMat : getMat(0x181b22);
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set(cx3d, dir * (boardThick / 2 + ballLift + hVol / 2), cz3d);
          mesh.userData = { comp, pad: comp.pads?.[0] || null };
          scene.add(mesh);
          // En Rayos X no bloqueamos el raycast para permitir clic directo en los balls y pads debajo del IC
          if (modoVistaIC3D === 'montado') {
            pickableMeshes.push(mesh);
          }
          disposables.push(geo);

          // Disco blanco Pin 1 empotrado en la cara superior
          const yTopIc = dir * (boardThick / 2 + ballLift + hVol + 0.015);
          const dotGeo = new THREE.CylinderGeometry(dotR, dotR, 0.06, 16);
          const dotMesh = new THREE.Mesh(dotGeo, whiteDotMat);
          dotMesh.position.set(dotX3d, yTopIc, dotZ3d);
          scene.add(dotMesh);
          disposables.push(dotGeo);

          // Rayos X: las 12 aristas del encapsulado. Montado: solo el contorno superior si está activo
          if (modoVistaIC3D === 'rayos_x') {
            const eGeo = new THREE.EdgesGeometry(geo);
            const eMat = new THREE.LineBasicMaterial({ color: estaActivo ? COLOR_SELECCION_3D : 0x94a3b8 });
            const aristas = new THREE.LineSegments(eGeo, eMat);
            aristas.position.copy(mesh.position);
            scene.add(aristas);
            disposables.push(eGeo, eMat);
          } else if (estaActivo) {
            const yBorder = dir * (boardThick / 2 + ballLift + hVol + 0.04);
            const hw = cw / 2;
            const hh = ch / 2;
            const borderPts = [
              new THREE.Vector3(cx3d - hw, yBorder, cz3d - hh),
              new THREE.Vector3(cx3d + hw, yBorder, cz3d - hh),
              new THREE.Vector3(cx3d + hw, yBorder, cz3d + hh),
              new THREE.Vector3(cx3d - hw, yBorder, cz3d + hh)
            ];
            const bGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
            const bMat = new THREE.LineBasicMaterial({ color: COLOR_SELECCION_3D });
            scene.add(new THREE.LineLoop(bGeo, bMat));
            disposables.push(bGeo, bMat);
          }
        }
      } else if (comp.tipo === 'Conector' && (comp.pads?.length || 0) > 0) {
        // La carcasa siempre queda oscura: solo se iluminan en rojo coral los pines de la línea activa
        const { forma, contactos } = agregarConector3D({ scene, disposables, getMat, comp, capa, soloPads: modoVistaIC3D === 'sin_ic' });
        formasConector.set(comp, forma);
        contactosList.push(...contactos);
        agregarLugs3D({ scene, disposables, pickableMeshes, comp, capa, getMat, esPadActivo3D, esPadGnd3D });
      } else if (esPasivo2Pin) {
        // Geometría SMD realista: cada terminal metálico se ilumina DE FORMA INDEPENDIENTE según su pad,
        // manteniendo el cuerpo central en su color físico real (jamás pinta toda la resistencia en rojo).
        const horiz = cw >= ch;
        const largo = horiz ? cw * 0.92 : ch * 0.92;
        const ancho = horiz ? ch * 0.84 : cw * 0.84;
        const capLen = Math.max(0.14, largo * 0.28);
        const bodyLen = Math.max(0.18, largo - capLen * 2);

        // Ordenar pads geométricamente para alinear cap1 (-offset) y cap2 (+offset) con el pad real en esa posición
        const padsOrdenados = [...(comp.pads || [])].sort((a, b) => {
          const coordA = horiz ? (a.x_rel + a.w / 2) : (a.y_rel + a.h / 2);
          const coordB = horiz ? (b.x_rel + b.w / 2) : (b.y_rel + b.h / 2);
          return (coordA - coordB) * (horiz && capa.espejo ? -1 : 1);
        });
        const padSide1 = padsOrdenados[0] || null;
        const padSide2 = padsOrdenados[1] || padsOrdenados[0] || null;

        const activo1 = esPadActivo3D(comp, padSide1);
        const activo2 = padsOrdenados.length > 1 ? esPadActivo3D(comp, padSide2) : activo1;

        const colorCap1 = activo1 ? COLOR_SELECCION_3D : (esPadGnd3D(padSide1) ? 0x6b7280 : 0xb8c0cc);
        const colorCap2 = activo2 ? COLOR_SELECCION_3D : (esPadGnd3D(padSide2) ? 0x6b7280 : 0xb8c0cc);

        const bodyGeo = new THREE.BoxGeometry(horiz ? bodyLen : ancho, hVol, horiz ? ancho : bodyLen);
        const capGeo = new THREE.BoxGeometry(horiz ? capLen : ancho * 1.02, hVol * 1.02, horiz ? ancho * 1.02 : capLen);

        const bodyMesh = new THREE.Mesh(bodyGeo, getMat(cfg.color));
        bodyMesh.position.set(cx3d, cy3d, cz3d);
        bodyMesh.userData = { comp, pad: padSide1, padSide1, padSide2, horiz, cx3d, cz3d };
        scene.add(bodyMesh);
        pickableMeshes.push(bodyMesh);

        const offset = bodyLen / 2 + capLen / 2;
        const cap1 = new THREE.Mesh(capGeo, getMat(colorCap1));
        cap1.position.set(horiz ? cx3d - offset : cx3d, cy3d, horiz ? cz3d : cz3d - offset);
        cap1.userData = { comp, pad: padSide1 };
        scene.add(cap1);
        pickableMeshes.push(cap1);

        const cap2 = new THREE.Mesh(capGeo, getMat(colorCap2));
        cap2.position.set(horiz ? cx3d + offset : cx3d, cy3d, horiz ? cz3d : cz3d + offset);
        cap2.userData = { comp, pad: padSide2 };
        scene.add(cap2);
        pickableMeshes.push(cap2);

        disposables.push(bodyGeo, capGeo);
      } else {
        const geo = new THREE.BoxGeometry(cw, hVol, ch);
        const mat = getMat(cfg.color);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(cx3d, cy3d, cz3d);
        mesh.userData = { comp, pad: comp.pads?.[0] || null };
        scene.add(mesh);
        pickableMeshes.push(mesh);
        disposables.push(geo);

        // Para IC / encapsulados grandes: solo un borde perimetral rojo sutil si está activo (no tapa pads)
        if (estaActivo) {
          const yTop = dir * (boardThick / 2 + hVol + 0.09);
          const hw = cw / 2;
          const hh = ch / 2;
          const borderPts = [
            new THREE.Vector3(cx3d - hw, yTop, cz3d - hh),
            new THREE.Vector3(cx3d + hw, yTop, cz3d - hh),
            new THREE.Vector3(cx3d + hw, yTop, cz3d + hh),
            new THREE.Vector3(cx3d - hw, yTop, cz3d + hh)
          ];
          const bGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
          const bMat = new THREE.LineBasicMaterial({ color: COLOR_SELECCION_3D });
          scene.add(new THREE.LineLoop(bGeo, bMat));
          disposables.push(bGeo, bMat);
        }
      }
    });

    // Helper para colorear pads en InstancedMesh
    const aplicarColorPad = (colorOut, comp, pad) => {
      if (esPadActivo3D(comp, pad)) {
        colorOut.setHex(COLOR_SELECCION_3D);
      } else if (esPadGnd3D(pad)) {
        colorOut.setHex(COLOR_GND_3D);
      } else {
        colorOut.setHex(COLOR_PAD_GOLD);
      }
    };

    // 4A. InstancedMesh para pads rectangulares (incluye pines elevados de Pin_FPC / Conector)
    let rectPadsInstanced = null;
    if (rectPadsList.length > 0) {
      const padGeo = new THREE.BoxGeometry(1, 0.16, 1);
      const padMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      rectPadsInstanced = new THREE.InstancedMesh(padGeo, padMat, rectPadsList.length);
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();

      rectPadsList.forEach(({ comp, pad, capa }, idx) => {
        const { dir, grosor: boardThick, escala: normScale, x: to3dX, z: to3dZ } = capa;
        const forma = formasConector.get(comp);
        const medidas = forma ? medidasPadConector(pad, forma, normScale) : null;
        const pw = medidas ? medidas.w : Math.max(0.22, pad.w * normScale);
        const ph = medidas ? medidas.h : Math.max(0.22, pad.h * normScale);
        const px = comp.x + pad.x_rel + pad.w / 2;
        const py = comp.y + pad.y_rel + pad.h / 2;
        // Con carcasa, el pad es la soldadura plana y el contacto sube aparte
        const esPinFpc = comp.tipo === 'Pin_FPC' || forma?.tipo === 'suelto';
        const scaleY = esPinFpc ? 2.4 : 1;
        const yOffset = esPinFpc ? 0.22 : 0.09;

        dummy.position.set(to3dX(px), dir * (boardThick / 2 + yOffset), to3dZ(py));
        dummy.scale.set(pw, scaleY, ph);
        dummy.updateMatrix();
        rectPadsInstanced.setMatrixAt(idx, dummy.matrix);

        aplicarColorPad(color, comp, pad);
        rectPadsInstanced.setColorAt(idx, color);
      });

      rectPadsInstanced.instanceMatrix.needsUpdate = true;
      if (rectPadsInstanced.instanceColor) rectPadsInstanced.instanceColor.needsUpdate = true;
      scene.add(rectPadsInstanced);
      pickableMeshes.push(rectPadsInstanced);
      disposables.push(padGeo, padMat);
    }

    // 4A bis. Contactos de los conectores (una sola llamada de dibujo para todos)
    let contactosInstanced = null;
    if (contactosList.length > 0) {
      const geo = new THREE.BoxGeometry(1, 1, 1);
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      contactosInstanced = new THREE.InstancedMesh(geo, mat, contactosList.length);
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      contactosList.forEach(({ comp, pad, posicion, tamano, metal }, idx) => {
        dummy.position.set(...posicion);
        dummy.scale.set(...tamano);
        dummy.updateMatrix();
        contactosInstanced.setMatrixAt(idx, dummy.matrix);
        if (metal && !esPadActivo3D(comp, pad)) color.setHex(METAL);
        else aplicarColorPad(color, comp, pad);
        contactosInstanced.setColorAt(idx, color);
      });
      scene.add(contactosInstanced);
      pickableMeshes.push(contactosInstanced);
      disposables.push(geo, mat);
    }

    // 4B. InstancedMesh para TestPoints y pads circulares BGA (100% redondos con CylinderGeometry)
    let circlePadsInstanced = null;
    if (circlePadsList.length > 0) {
      const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.2, 20);
      const cylMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      circlePadsInstanced = new THREE.InstancedMesh(cylGeo, cylMat, circlePadsList.length);
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();

      circlePadsList.forEach(({ comp, pad, capa }, idx) => {
        const { dir, grosor: boardThick, escala: normScale, x: to3dX, z: to3dZ } = capa;
        const pw = Math.max(0.26, pad.w * normScale);
        const ph = Math.max(0.26, pad.h * normScale);
        const px = comp.x + pad.x_rel + pad.w / 2;
        const py = comp.y + pad.y_rel + pad.h / 2;

        dummy.position.set(to3dX(px), dir * (boardThick / 2 + 0.11), to3dZ(py));
        dummy.scale.set(pw, 1, ph);
        dummy.updateMatrix();
        circlePadsInstanced.setMatrixAt(idx, dummy.matrix);

        aplicarColorPad(color, comp, pad);
        circlePadsInstanced.setColorAt(idx, color);
      });

      circlePadsInstanced.instanceMatrix.needsUpdate = true;
      if (circlePadsInstanced.instanceColor) circlePadsInstanced.instanceColor.needsUpdate = true;
      scene.add(circlePadsInstanced);
      pickableMeshes.push(circlePadsInstanced);
      disposables.push(cylGeo, cylMat);
    }

    // 4C. InstancedMesh para balls metálicos 3D de BGA (1 solo draw call -> 60 FPS)
    let bgaBallsInstanced = null;
    if (modoVistaIC3D !== 'sin_ic' && bgaBallsList.length > 0) {
      const ballGeo = new THREE.SphereGeometry(0.5, 12, 10);
      const ballMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      bgaBallsInstanced = new THREE.InstancedMesh(ballGeo, ballMat, bgaBallsList.length);
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();

      bgaBallsList.forEach(({ comp, pad, capa }, idx) => {
        const { dir, grosor: boardThick, escala: normScale, x: to3dX, z: to3dZ } = capa;
        const pw = Math.max(0.22, pad.w * normScale);
        const ph = Math.max(0.22, pad.h * normScale);
        const diamXZ = Math.min(pw, ph) * 0.86;
        const ballH = Math.min(0.36, Math.max(0.18, diamXZ * 0.88));
        const px = comp.x + pad.x_rel + pad.w / 2;
        const py = comp.y + pad.y_rel + pad.h / 2;

        dummy.position.set(to3dX(px), dir * (boardThick / 2 + 0.19 + ballH / 2), to3dZ(py));
        dummy.scale.set(diamXZ, ballH, diamXZ);
        dummy.updateMatrix();
        bgaBallsInstanced.setMatrixAt(idx, dummy.matrix);

        if (esPadActivo3D(comp, pad)) {
          color.setHex(COLOR_SELECCION_3D);
        } else if (esPadGnd3D(pad)) {
          color.setHex(COLOR_GND_3D);
        } else {
          color.setHex(0xcbd5e1);
        }
        bgaBallsInstanced.setColorAt(idx, color);
      });

      bgaBallsInstanced.instanceMatrix.needsUpdate = true;
      if (bgaBallsInstanced.instanceColor) bgaBallsInstanced.instanceColor.needsUpdate = true;
      scene.add(bgaBallsInstanced);
      pickableMeshes.push(bgaBallsInstanced);
      disposables.push(ballGeo, ballMat);
    }

    // En 3D no se dibujan líneas rojas diagonales flotantes: solo se iluminan componentes, pines y pads
    // pertenecientes a la red activa (estándar visual limpio tipo BoarDray).

    // Render bajo demanda + proyección de etiquetas con anticolisión en pantalla vía ref (0 re-renders)
    let renderQueued = false;
    const projVec = new THREE.Vector3();

    const renderFrame = () => {
      renderQueued = false;
      renderer.render(scene, camera);

      const cw = container.clientWidth || 800;
      const ch = container.clientHeight || 600;
      const listaEtiq = etiquetasRef.current || [];
      const cajasColocadas = [];

      listaEtiq.forEach((item) => {
        const el = labelRefsMap.current.get(item.key);
        if (!el) return;
        const grupo = item.superior ? capasRef.current.superior : capasRef.current.principal;
        if (!grupo) return;
        const { dir, grosor: boardThick, escala: normScale, x: to3dX, z: to3dZ } = grupo[item.cara === 'B' ? 'B' : 'A'];
        const alto = alturaPieza(item.tipo, item.comp.w * normScale, item.comp.h * normScale);
        projVec.set(
          to3dX(item.x),
          dir * (boardThick / 2 + alto + 0.8),
          to3dZ(item.y)
        );
        const porDetras = item.general && dir * (camera.position.y - projVec.y) < 0;
        projVec.project(camera);

        if (porDetras || projVec.z > 1 || projVec.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        const sx = (projVec.x * 0.5 + 0.5) * cw;
        const sy = (-projVec.y * 0.5 + 0.5) * ch;
        if (sx < -40 || sx > cw + 40 || sy < -20 || sy > ch + 20) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        // Anticolisión en pantalla con reubicación inteligente (arriba -> abajo -> izquierda -> derecha)
        // para que componentes cercanos (ej. R1401 junto a TP2) se muestren ambos sin pisarse.
        const estW = Math.max(36, (item.texto?.length || 4) * 6.8 + 14);
        const estH = 21;
        const candidatos = [
          { px: sx, py: sy - 2, anchorY: '-100%', top: sy - 2 - estH, bottom: sy - 2, left: sx - estW / 2, right: sx + estW / 2 },
          { px: sx, py: sy + 18, anchorY: '0%', top: sy + 18, bottom: sy + 18 + estH, left: sx - estW / 2, right: sx + estW / 2 },
          { px: sx - estW * 0.65, py: sy + 6, anchorY: '-50%', top: sy + 6 - estH / 2, bottom: sy + 6 + estH / 2, left: sx - estW * 0.65 - estW / 2, right: sx - estW * 0.65 + estW / 2 },
          { px: sx + estW * 0.65, py: sy + 6, anchorY: '-50%', top: sy + 6 - estH / 2, bottom: sy + 6 + estH / 2, left: sx + estW * 0.65 - estW / 2, right: sx + estW * 0.65 + estW / 2 }
        ];

        const elegido = candidatos.find(cand => {
          if (cand.left < 4 || cand.right > cw - 4 || cand.top < 4 || cand.bottom > ch - 4) return false;
          return !cajasColocadas.some(box => (
            cand.left < box.right + 3 &&
            cand.right > box.left - 3 &&
            cand.top < box.bottom + 2 &&
            cand.bottom > box.top - 2
          ));
        });

        if (!elegido) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        cajasColocadas.push({ left: elegido.left, right: elegido.right, top: elegido.top, bottom: elegido.bottom });
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${elegido.px}px, ${elegido.py}px, 0) translate(-50%, ${elegido.anchorY})`;
      });
    };

    const requestRender = () => {
      if (renderQueued) return;
      renderQueued = true;
      requestAnimationFrame(renderFrame);
    };

    controls.addEventListener('change', requestRender);
    requestRender();

    // Raycasting en clic limpio
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e) => {
      pointerDownPos.x = e.clientX;
      pointerDownPos.y = e.clientY;
    };

    const onPointerUp = (e) => {
      if (e.button !== 0) return;
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 5) return;

      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      const elegirPad = (comp, pad) => {
        if (piezasSuperiores.has(comp)) setPiezaSuperior(comp);
        else {
          setPiezaSuperior(null);
          onSeleccionarPadRef.current?.(comp, pad);
        }
      };
      if (hits.length > 0) {
        const hit = hits[0];
        if (hit.object === rectPadsInstanced && hit.instanceId !== undefined && rectPadsList[hit.instanceId]) {
          const { comp, pad } = rectPadsList[hit.instanceId];
          elegirPad(comp, pad);
        } else if (hit.object === contactosInstanced && contactosList[hit.instanceId]) {
          const { comp, pad } = contactosList[hit.instanceId];
          elegirPad(comp, pad);
        } else if (hit.object === circlePadsInstanced && hit.instanceId !== undefined && circlePadsList[hit.instanceId]) {
          const { comp, pad } = circlePadsList[hit.instanceId];
          elegirPad(comp, pad);
        } else if (hit.object === bgaBallsInstanced && hit.instanceId !== undefined && bgaBallsList[hit.instanceId]) {
          const { comp, pad } = bgaBallsList[hit.instanceId];
          elegirPad(comp, pad);
        } else if (hit.object?.userData?.comp) {
          const ud = hit.object.userData;
          let padDestino = ud.pad;
          if (ud.padSide1 && ud.padSide2 && hit.point) {
            const lado2 = ud.horiz ? (hit.point.x >= ud.cx3d) : (hit.point.z >= ud.cz3d);
            padDestino = lado2 ? ud.padSide2 : ud.padSide1;
          }
          if (padDestino || piezasSuperiores.has(ud.comp)) elegirPad(ud.comp, padDestino);
        }
      }
    };

    // Agarrar la placa o usar la rueda mientras la cámara se mueve: se llega al destino y el gesto cuenta
    const terminarMovimiento = () => { if (sceneCtxRef.current?.animFrameId) sceneCtxRef.current.terminar(); };
    container.addEventListener('pointerdown', terminarMovimiento, true);
    container.addEventListener('wheel', terminarMovimiento, { capture: true, passive: true });
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 800;
      const nh = container.clientHeight || 600;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    sceneCtxRef.current = { camera, controls, requestRender, animFrameId: null };

    return () => {
      // Si se rehace a mitad de un movimiento de cámara, se continúa desde su destino
      const ctx = sceneCtxRef.current;
      camaraRef.current = {
        clave: claveCamara,
        ...(ctx?.animFrameId ? ctx.destino : { posicion: camera.position.clone(), objetivo: controls.target.clone(), arriba: camera.up.y })
      };
      if (sceneCtxRef.current?.animFrameId) cancelAnimationFrame(sceneCtxRef.current.animFrameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('change', requestRender);
      container.removeEventListener('pointerdown', terminarMovimiento, true);
      container.removeEventListener('wheel', terminarMovimiento, true);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      disposables.forEach(d => { try { d.dispose(); } catch (e) {} });
      renderer.dispose();
      sceneCtxRef.current = null;
    };
  }, [
    componentes, outlineActivo, colorPlacaBitmap, imgCaraA, imgCaraB,
    tieneFoto, mostrarTexturaFoto, mostrarNombres3D, modoVistaIC3D,
    selectedCompId, selectedPadId, esNetActivaValida, netNormActiva,
    w3d, h3d, altoVista, centroVista, normScale, to3dX, to3dZ, ladoB,
    capas, ensamble, placaSuperior, verSuperior, altoFranja
  ]);

  // Ir a lo elegido desde el esquema. Va después de la escena para encontrarla ya montada
  const enfoqueHechoRef = useRef(null);
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!enfoque || !ctx || enfoqueHechoRef.current === enfoque || enfoque.piezas[0] !== selectedCompId) return;
    const caja = new THREE.Box3();
    let dir = 0;
    enfoque.piezas.forEach((id) => {
      let capa = null;
      let comp = componentes.find(c => c.id === id);
      if (comp) capa = capas.principal[comp.cara === 'B' ? 'B' : 'A'];
      else if (verSuperior) {
        comp = placaSuperior.componentes.find(c => c.id === id);
        if (comp) capa = capas.superior[comp.cara === 'B' ? 'B' : 'A'];
      }
      if (!capa || (dir && capa.dir !== dir)) return; // una línea puede pasar por las dos caras: se mira la primera
      dir = capa.dir;
      caja.expandByPoint(new THREE.Vector3(capa.x(comp.x), 0, capa.z(comp.y)));
      caja.expandByPoint(new THREE.Vector3(capa.x(comp.x + comp.w), 0, capa.z(comp.y + comp.h)));
    });
    if (!dir) return;
    enfoqueHechoRef.current = enfoque;
    const centro = caja.getCenter(new THREE.Vector3());
    const ancho = caja.max.x - caja.min.x;
    const alto = caja.max.z - caja.min.z;
    const distancia = Math.min(distanciaPara(w3d, h3d, ctx.camera.aspect) * 1.35, Math.max(34, distanciaPara(ancho * 1.6, alto * 1.6, ctx.camera.aspect)));
    moverCamaraA(centro.clone().add(posicionPorCara(dir < 0, ladoB, 0, 0.9, 0.44).multiplyScalar(distancia)), centro, dir);
  }, [enfoque, selectedCompId, componentes, placaSuperior, capas, verSuperior, w3d, h3d, ladoB, moverCamaraA]);

  return (
    <div style={{ position: 'relative', flex: 1, height: '100%', backgroundColor: '#090a0c', overflow: 'hidden' }}>
      {/* Contenedor WebGL */}
      <div ref={mountRef} style={{ width: '100%', height: '100%', cursor: 'grab' }} />

      {/* Píldora superior fija con el nombre de la línea activa en 3D */}
      {esNetActivaValida && (
        <div
          style={{
            position: 'absolute',
            top: montaje ? '52px' : '14px', // deja sitio a los botones de la otra placa
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 35,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '10px',
            backgroundColor: '#111317',
            border: '1px solid #3a4354',
            borderRadius: '8px',
            padding: '7px 15px',
            fontFamily: "Consolas, 'JetBrains Mono', monospace",
            fontSize: '0.92rem',
            color: '#f3f4f6'
          }}
        >
          <span
            style={{
              width: '9px',
              height: '9px',
              borderRadius: '50%',
              backgroundColor: '#ef4444',
              flexShrink: 0
            }}
          />
          <span style={{ fontWeight: 700, letterSpacing: '0.03em' }}>{activeNetName}</span>
          <span style={{ color: '#9ca3af', fontSize: '0.8rem', borderLeft: '1px solid #2b3240', paddingLeft: '10px' }}>
            {totalPuntosNetActiva} {totalPuntosNetActiva === 1 ? 'punto' : 'puntos'}
          </span>
          {onLimpiarSeleccion && (
            <button
              type="button"
              onClick={onLimpiarSeleccion}
              title="Limpiar selección de línea"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#161920',
                border: '1px solid #2b3240',
                borderRadius: '5px',
                color: '#cbd5e1',
                cursor: 'pointer',
                padding: '3px',
                marginLeft: '4px'
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>
      )}

      {/* Capa de Etiquetas HTML Flotantes (agrupadas + anticolisión) */}
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 25 }}>
        {etiquetasVisibles.map((item) => (
          <button
            key={item.key}
            type="button"
            ref={(el) => {
              if (el) labelRefsMap.current.set(item.key, el);
              else labelRefsMap.current.delete(item.key);
            }}
            onClick={() => {
              const comp = item.comp;
              if (item.superior) { setPiezaSuperior(comp); return; }
              const padTarget = (esNetActivaValida && comp.pads?.find(p => normalizarNetName(p.netName) === netNormActiva)) || comp.pads?.[0];
              if (onSeleccionarPad && padTarget) onSeleccionarPad(comp, padTarget);
            }}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              opacity: 0,
              pointerEvents: 'none',
              backgroundColor: '#111317',
              border: item.esGrupoRed ? '1px solid #ef4444' : '1px solid #cbd5e1',
              borderRadius: '4px',
              padding: '2px 7px',
              color: '#f3f4f6',
              fontFamily: "Consolas, 'JetBrains Mono', monospace",
              fontSize: '0.7rem',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
          >
            {item.texto}
          </button>
        ))}
      </div>

      {/* Pieza de la placa superior: pertenece a otro sector, se ofrece abrirlo */}
      {verSuperior && piezaSuperior && (
        <div
          role="status"
          style={{
            position: 'absolute', top: '12px', right: '12px', zIndex: 36, display: 'flex', alignItems: 'center', gap: '8px',
            backgroundColor: '#111317', border: '1px solid #1f242d', borderRadius: '6px', padding: '5px 8px', fontSize: '12px', color: '#cbd5e1'
          }}
        >
          <strong style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", color: '#f3f4f6' }}>{piezaSuperior.nombre}</strong>
          está en {placaSuperior.nombre}
          {onAbrirSuperior && (
            <button
              type="button"
              onClick={() => { setPiezaSuperior(null); onAbrirSuperior(piezaSuperior); }}
              style={{ padding: '3px 8px', borderRadius: '4px', border: '1px solid #2b4c7e', backgroundColor: '#162032', color: '#93c5fd', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
            >
              Abrir esa placa
            </button>
          )}
          <button
            type="button"
            onClick={() => setPiezaSuperior(null)}
            title="Cerrar"
            aria-label="Cerrar"
            style={{ display: 'inline-flex', padding: '3px', border: 'none', backgroundColor: 'transparent', color: '#8b92a5', cursor: 'pointer' }}
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Placa montada encima: montada, separada u oculta. La subplaca solo se ve o se oculta */}
      {montaje && (
        <div
          role="group"
          aria-label={placaSuperior.nombre}
          style={{
            position: 'absolute', top: '12px', left: '12px', zIndex: 35, display: 'flex', alignItems: 'center', gap: '2px',
            backgroundColor: '#111317', border: '1px solid #1f242d', borderRadius: '6px', padding: '3px'
          }}
        >
          <span style={{ fontSize: '11px', color: '#8b92a5', padding: '0 6px', fontWeight: 600 }}>{placaSuperior.nombre}</span>
          {(esSubplaca ? [['oculta', 'Oculta'], ['montada', 'Visible']] : [['montada', 'Montada'], ['separada', 'Separada'], ['oculta', 'Oculta']]).map(([id, label]) => {
            const activo = esSubplaca ? verSubplaca === (id === 'montada') : modoSuperior === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={activo}
                onClick={() => (esSubplaca ? setVerSubplaca(id === 'montada') : setModoSuperior(id))}
                style={{
                  padding: '3px 8px', borderRadius: '4px', border: activo ? '1px solid #2b4c7e' : '1px solid transparent',
                  backgroundColor: activo ? '#162032' : 'transparent', color: activo ? '#93c5fd' : '#8b92a5', fontSize: '11px', fontWeight: 600, cursor: 'pointer'
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {/* Barra inferior izquierda de presets de cámara 3D + Foto/Bitmap */}
      <div
        style={{
          position: 'absolute',
          bottom: '38px',
          left: '12px',
          zIndex: 35,
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          backgroundColor: '#111317',
          border: '1px solid #1f242d',
          borderRadius: '6px',
          padding: '3px'
        }}
      >
        {[
          { id: 'caraA', label: 'Cara A' },
          { id: 'caraB', label: 'Cara B' },
          { id: 'darLaVuelta', label: 'Dar la vuelta' },
          { id: 'isometrica', label: 'Isométrica' },
          { id: 'verTodo', label: 'Ver todo' }
        ].map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => animarCamaraA(btn.id)}
            style={{
              padding: '4px 9px',
              borderRadius: '4px',
              border: 'none',
              backgroundColor: vistaActual === btn.id ? '#1f242d' : 'transparent',
              color: vistaActual === btn.id ? '#f3f4f6' : '#9ca3af',
              fontSize: '0.71rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            {btn.label}
          </button>
        ))}

        <button
          type="button"
          onClick={() => setMostrarNombres3D(prev => !prev)}
          style={{
            padding: '4px 8px',
            borderRadius: '4px',
            borderLeft: '1px solid #1f242d',
            borderTop: 'none',
            borderRight: 'none',
            borderBottom: 'none',
            backgroundColor: mostrarNombres3D ? '#162032' : 'transparent',
            color: mostrarNombres3D ? '#93c5fd' : '#8b92a5',
            fontSize: '0.7rem',
            fontWeight: 600,
            cursor: 'pointer',
            marginLeft: '2px'
          }}
          title="Mostrar u ocultar etiquetas de nombres sobre los componentes en 3D"
        >
          Nombres
        </button>

        {/* Conmutador 3D para ICs: Montado | Rayos X | Sin IC */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            backgroundColor: '#090a0c',
            border: '1px solid #1f242d',
            borderRadius: '5px',
            padding: '1px',
            marginLeft: '2px',
            gap: '1px'
          }}
          title="Modo de visualización 3D de circuitos integrados (IC / BGA) y conectores"
        >
          {[
            { id: 'montado', label: 'Montado' },
            { id: 'rayos_x', label: 'Rayos X' },
            { id: 'sin_ic', label: 'Solo pads' }
          ].map((opt) => {
            const act = modoVistaIC3D === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setModoVistaIC3D(opt.id)}
                style={{
                  padding: '3px 7px',
                  borderRadius: '4px',
                  border: act ? '1px solid #2b4c7e' : '1px solid transparent',
                  backgroundColor: act ? '#162032' : 'transparent',
                  color: act ? '#93c5fd' : '#8b92a5',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {tieneFoto && (
          <div style={{ display: 'flex', backgroundColor: '#090a0c', padding: '1px', borderRadius: '5px', border: '1px solid #1f242d', marginLeft: '2px' }}>
            <button
              type="button"
              onClick={() => setMostrarTexturaFoto(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px 7px',
                borderRadius: '4px',
                border: 'none',
                backgroundColor: mostrarTexturaFoto ? '#1f242d' : 'transparent',
                color: mostrarTexturaFoto ? '#f3f4f6' : '#8b92a5',
                fontSize: '0.69rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
              title={corsBloqueado ? 'CORS bloqueado en Firebase Storage para WebGL' : 'Ver placa con fotografía real'}
            >
              <ImageIcon size={11} /> {corsBloqueado ? 'Foto (CORS)' : 'Foto'}
            </button>
            <button
              type="button"
              onClick={() => setMostrarTexturaFoto(false)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px 7px',
                borderRadius: '4px',
                border: 'none',
                backgroundColor: !mostrarTexturaFoto ? '#162032' : 'transparent',
                color: !mostrarTexturaFoto ? '#93c5fd' : '#8b92a5',
                fontSize: '0.69rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
              title="Ver como Bitmap vectorial con el contorno y color de placa"
            >
              <Layers size={11} /> Bitmap
            </button>
          </div>
        )}
      </div>

      {/* Nota técnica discreta inferior derecha */}
      <div
        style={{
          position: 'absolute',
          bottom: '94px',
          right: '14px',
          zIndex: 35,
          backgroundColor: '#111317',
          border: '1px solid #1f242d',
          borderRadius: '5px',
          padding: '3px 9px',
          fontSize: '0.67rem',
          color: '#8b92a5',
          pointerEvents: 'none'
        }}
      >
        Alturas ilustrativas · posiciones del mapa
      </div>
    </div>
  );
}
