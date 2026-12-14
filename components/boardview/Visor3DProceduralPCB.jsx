// components/boardview/Visor3DProceduralPCB.jsx
// Visor 3D Procedural WebGL (Three.js puro) bajo demanda:
// - 0% CPU/GPU en reposo (sin bucle requestAnimationFrame continuo)
// - Soporta Modo Foto (textura real Cara A / Cara B) y Modo Bitmap (contorno extruido + color PCB)
// - TestPoints y pads circulares renderizados con CylinderGeometry (100% redondos)
// - Conectores FPC con marco hueco realista e isla central dejando visibles todos los pines dorados individuales
// - Resalta en rojo coral (#ef4444) los componentes y pads de la línea seleccionada
// - Etiquetas HTML flotantes proyectadas en tiempo real vía ref (0 re-renders al orbitar)

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Image as ImageIcon, Layers } from 'lucide-react';
import { normalizarNetName, esRedPropagable } from '../../utils/boardviewNetUtils';
import { resolverAristasRed } from '../BoardviewRatsnest';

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

/**
 * Agrupa Pin_FPC sueltos cercanos en clústeres para dibujar un marco hueco de conector FPC
 * alrededor de los pines sin taparlos.
 */
function detectarClustersFpc(componentes, cara) {
  const pines = componentes.filter(c => (c.cara || 'A') === cara && c.tipo === 'Pin_FPC');
  if (pines.length < 3) return [];

  const visitados = new Set();
  const clusters = [];

  for (let i = 0; i < pines.length; i++) {
    if (visitados.has(pines[i].id)) continue;
    const cola = [pines[i]];
    visitados.add(pines[i].id);
    const grupo = [];

    while (cola.length > 0) {
      const actual = cola.shift();
      grupo.push(actual);
      const acx = actual.x + actual.w / 2;
      const acy = actual.y + actual.h / 2;
      const umbral = Math.max(actual.w, actual.h, 14) * 2.6;

      for (let j = 0; j < pines.length; j++) {
        const cand = pines[j];
        if (visitados.has(cand.id)) continue;
        const ccx = cand.x + cand.w / 2;
        const ccy = cand.y + cand.h / 2;
        if (Math.hypot(ccx - acx, ccy - acy) <= umbral) {
          visitados.add(cand.id);
          cola.push(cand);
        }
      }
    }

    if (grupo.length >= 3) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      grupo.forEach(p => {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x + p.w > maxX) maxX = p.x + p.w;
        if (p.y + p.h > maxY) maxY = p.y + p.h;
      });
      clusters.push({
        id: `fpc_cluster_${cara}_${i}`,
        cara,
        x: minX - 6,
        y: minY - 6,
        w: (maxX - minX) + 12,
        h: (maxY - minY) + 12
      });
    }
  }
  return clusters;
}

/**
 * Construye una carcasa hueca realista de conector FPC (base delgada + 4 paredes + isla central)
 * para que todos los pines individuales queden visibles alrededor/dentro sin quedar tapados.
 */
function agregarCarcasaHuecaFpc({ scene, disposables, cx3d, cz3d, cw, ch, dir, boardThick, matBase, matWall }) {
  const wallH = 1.15;
  const wallT = Math.max(0.24, Math.min(cw, ch) * 0.11);
  const baseH = 0.16;

  // Base fina del canal
  const baseGeo = new THREE.BoxGeometry(cw * 0.94, baseH, ch * 0.94);
  const baseMesh = new THREE.Mesh(baseGeo, matBase);
  baseMesh.position.set(cx3d, dir * (boardThick / 2 + baseH / 2), cz3d);
  scene.add(baseMesh);
  disposables.push(baseGeo);

  // Paredes Norte / Sur
  const nsGeo = new THREE.BoxGeometry(cw, wallH, wallT);
  const wallN = new THREE.Mesh(nsGeo, matWall);
  wallN.position.set(cx3d, dir * (boardThick / 2 + wallH / 2), cz3d - (ch / 2 - wallT / 2));
  const wallS = new THREE.Mesh(nsGeo, matWall);
  wallS.position.set(cx3d, dir * (boardThick / 2 + wallH / 2), cz3d + (ch / 2 - wallT / 2));
  scene.add(wallN, wallS);
  disposables.push(nsGeo);

  // Paredes Este / Oeste
  const ewGeo = new THREE.BoxGeometry(wallT, wallH, Math.max(0.2, ch - wallT * 2));
  const wallW = new THREE.Mesh(ewGeo, matWall);
  wallW.position.set(cx3d - (cw / 2 - wallT / 2), dir * (boardThick / 2 + wallH / 2), cz3d);
  const wallE = new THREE.Mesh(ewGeo, matWall);
  wallE.position.set(cx3d + (cw / 2 - wallT / 2), dir * (boardThick / 2 + wallH / 2), cz3d);
  scene.add(wallW, wallE);
  disposables.push(ewGeo);

  // Isla central si el conector es suficientemente ancho para 2 filas
  const horizontal = cw >= ch;
  const minor = horizontal ? ch : cw;
  const major = horizontal ? cw : ch;
  if (minor > wallT * 4.5 && major > minor * 1.3) {
    const islandT = Math.max(0.26, minor * 0.28);
    const islandL = Math.max(0.5, major - wallT * 3.2);
    const islandH = 0.88;
    const islandGeo = new THREE.BoxGeometry(horizontal ? islandL : islandT, islandH, horizontal ? islandT : islandL);
    const islandMesh = new THREE.Mesh(islandGeo, matBase);
    islandMesh.position.set(cx3d, dir * (boardThick / 2 + islandH / 2), cz3d);
    scene.add(islandMesh);
    disposables.push(islandGeo);
  }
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
  onCambiarCara = null
}) {
  const mountRef = useRef(null);
  const labelRefsMap = useRef(new Map());
  const sceneCtxRef = useRef(null);

  const tieneFoto = Boolean(imgCaraA || imgCaraB);
  const [mostrarTexturaFoto, setMostrarTexturaFoto] = useState(() => tieneFoto);
  const [vistaActual, setVistaActual] = useState('isometrica');
  const [corsBloqueado, setCorsBloqueado] = useState(false);
  const [mostrarNombres3D, setMostrarNombres3D] = useState(() => componentes.length <= 50);

  const outlineActivo = useMemo(() => {
    if (Array.isArray(contornoPlaca) && contornoPlaca.length > 2) return contornoPlaca;
    if (Array.isArray(cadOutline) && cadOutline.length > 2) return cadOutline;
    return [];
  }, [contornoPlaca, cadOutline]);

  const esNetActivaValida = Boolean(activeNetName && esRedPropagable(activeNetName));
  const netNormActiva = esNetActivaValida ? normalizarNetName(activeNetName) : '';

  // Etiquetas flotantes: SOLO los componentes de la línea activa (o los visibles si Nombres está activo)
  const componentesEtiquetados = useMemo(() => {
    if (esNetActivaValida) {
      return componentes
        .filter(c => (c.pads || []).some(p => normalizarNetName(p.netName) === netNormActiva))
        .slice(0, 16);
    }
    if (selectedCompId) {
      const sel = componentes.find(c => c.id === selectedCompId);
      return sel ? [sel] : [];
    }
    if (mostrarNombres3D) {
      return componentes.filter(c => c.tipo !== 'Pin_FPC').slice(0, 40);
    }
    return componentes.filter(c => c.tipo === 'IC' || c.tipo === 'Conector').slice(0, 10);
  }, [componentes, esNetActivaValida, netNormActiva, selectedCompId, mostrarNombres3D]);

  const etiquetasRef = useRef(componentesEtiquetados);
  useEffect(() => {
    etiquetasRef.current = componentesEtiquetados;
  }, [componentesEtiquetados]);

  // Escala normalizada para mantener la placa en ~100 unidades Three.js
  const boardW = Math.max(100, placaSize?.w || 1000);
  const boardH = Math.max(100, placaSize?.h || 750);
  const normScale = 100 / Math.max(boardW, boardH);
  const w3d = boardW * normScale;
  const h3d = boardH * normScale;
  const boardThick = 1.6;

  const to3dX = useCallback((x2d) => (x2d - boardW / 2) * normScale, [boardW, normScale]);
  const to3dZ = useCallback((y2d) => (y2d - boardH / 2) * normScale, [boardH, normScale]);

  // Función de cámara suave (lerp ~350ms, se detiene sola -> 0% CPU en reposo)
  const animarCamaraA = useCallback((preset) => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const { camera, controls, requestRender } = ctx;
    setVistaActual(preset);

    const distBase = Math.max(w3d, h3d) * 0.95;
    let targetPos = new THREE.Vector3(0, distBase, 0.01);
    let targetLook = new THREE.Vector3(0, 0, 0);

    if (preset === 'caraA') {
      targetPos.set(0, distBase, 0.01);
      if (onCambiarCara && caraPlaca !== 'A') onCambiarCara('A');
    } else if (preset === 'caraB') {
      targetPos.set(0, -distBase, 0.01);
      if (onCambiarCara && caraPlaca !== 'B') onCambiarCara('B');
    } else if (preset === 'darLaVuelta') {
      const estaArriba = camera.position.y >= 0;
      const next = estaArriba ? 'caraB' : 'caraA';
      setVistaActual(next);
      targetPos.set(0, estaArriba ? -distBase : distBase, 0.01);
      if (onCambiarCara) onCambiarCara(estaArriba ? 'B' : 'A');
    } else if (preset === 'isometrica') {
      const signoY = caraPlaca === 'B' ? -1 : 1;
      targetPos.set(distBase * 0.42, signoY * distBase * 0.72, distBase * 0.58);
    } else if (preset === 'verTodo') {
      const signoY = camera.position.y < 0 ? -1 : 1;
      targetPos.set(0, signoY * distBase * 1.05, distBase * 0.35);
    }

    if (ctx.animFrameId) cancelAnimationFrame(ctx.animFrameId);
    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const t0 = performance.now();
    const dur = 340;

    const step = (now) => {
      const u = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - u, 3);
      camera.position.lerpVectors(startPos, targetPos, ease);
      controls.target.lerpVectors(startTarget, targetLook, ease);
      controls.update();
      requestRender();
      if (u < 1) {
        ctx.animFrameId = requestAnimationFrame(step);
      } else {
        ctx.animFrameId = null;
      }
    };
    ctx.animFrameId = requestAnimationFrame(step);
  }, [w3d, h3d, caraPlaca, onCambiarCara]);

  // Inicialización de escena WebGL
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090a0c);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 1200);
    const distInit = Math.max(w3d, h3d) * 0.95;
    camera.position.set(distInit * 0.38, (caraPlaca === 'B' ? -1 : 1) * distInit * 0.75, distInit * 0.55);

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

    const ambient = new THREE.AmbientLight(0xffffff, 0.84);
    scene.add(ambient);
    const dirTop = new THREE.DirectionalLight(0xffffff, 0.75);
    dirTop.position.set(45, 90, 55);
    scene.add(dirTop);
    const dirBot = new THREE.DirectionalLight(0xcbd5e1, 0.55);
    dirBot.position.set(-40, -80, -45);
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
    } else {
      const boxGeo = new THREE.BoxGeometry(w3d, boardThick, h3d);
      const sideMat = new THREE.MeshLambertMaterial({ color: 0x14171d });
      const topMat = new THREE.MeshLambertMaterial({ color: mostrarTexturaFoto ? 0x23262e : bitmapColorHex });
      const botMat = new THREE.MeshLambertMaterial({ color: mostrarTexturaFoto ? 0x1b1e25 : bitmapColorHex });
      const materials = [sideMat, sideMat, topMat, botMat, sideMat, sideMat];
      const boardMesh = new THREE.Mesh(boxGeo, materials);
      scene.add(boardMesh);
      disposables.push(boxGeo, sideMat, topMat, botMat);

      // Si hay contorno trazado sobre foto, mostrar la silueta dorada como guía
      if (outlineActivo.length > 2) {
        const lineMat = new THREE.LineBasicMaterial({ color: 0xa38452 });
        const ptsTop = outlineActivo.map(pt => new THREE.Vector3(to3dX(pt.x), boardThick / 2 + 0.05, to3dZ(pt.y)));
        const gTop = new THREE.BufferGeometry().setFromPoints(ptsTop);
        scene.add(new THREE.LineLoop(gTop, lineMat));
        disposables.push(lineMat, gTop);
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

    // 2. Carcasas huecas automáticas para clusters de Pin_FPC (pines visibles alrededor)
    const clustersA = detectarClustersFpc(componentes, 'A');
    const clustersB = detectarClustersFpc(componentes, 'B');
    const matHousingBase = new THREE.MeshLambertMaterial({ color: 0x12141a });
    const matHousingWall = new THREE.MeshLambertMaterial({ color: 0x1e222b });
    disposables.push(matHousingBase, matHousingWall);

    [...clustersA, ...clustersB].forEach(cl => {
      agregarCarcasaHuecaFpc({
        scene,
        disposables,
        cx3d: to3dX(cl.x + cl.w / 2),
        cz3d: to3dZ(cl.y + cl.h / 2),
        cw: cl.w * normScale,
        ch: cl.h * normScale,
        dir: cl.cara === 'B' ? -1 : 1,
        boardThick,
        matBase: matHousingBase,
        matWall: matHousingWall
      });
    });

    // 3. Cuerpos 3D de Componentes (IC, Conector hueco si multi-pin, Pasivos con terminales metálicos)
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

    componentes.forEach(comp => {
      const cara = comp.cara === 'B' ? 'B' : 'A';
      const dir = cara === 'B' ? -1 : 1;
      const esCompSeleccionado = comp.id === selectedCompId;
      const tocaRedActiva = esNetActivaValida && (comp.pads || []).some(p => normalizarNetName(p.netName) === netNormActiva);
      const estaActivo = esCompSeleccionado || tocaRedActiva;

      (comp.pads || []).forEach(pad => {
        const esCircular = pad.forma === 'circle' || comp.tipo === 'TestPoint';
        if (esCircular) circlePadsList.push({ comp, pad, cara, dir });
        else rectPadsList.push({ comp, pad, cara, dir });
      });

      if (comp.tipo === 'Pin_FPC' || comp.tipo === 'TestPoint') return;

      const cfg = obtenerConfigAlturaTipo(comp.tipo);
      const cw = Math.max(0.45, comp.w * normScale);
      const ch = Math.max(0.45, comp.h * normScale);
      const hVol = cfg.h;
      const cx3d = to3dX(comp.x + comp.w / 2);
      const cz3d = to3dZ(comp.y + comp.h / 2);
      const cy3d = dir * (boardThick / 2 + hVol / 2 + 0.05);

      const esPasivo2Pin = (comp.tipo === 'Resistencia' || comp.tipo === 'Capacitor' || comp.tipo === 'Bobina' || comp.tipo === 'Diodo');

      if (comp.tipo === 'Conector' && (comp.pads?.length || 0) >= 4) {
        // Conector FPC explícito con marco hueco e isla central para ver sus pines
        agregarCarcasaHuecaFpc({
          scene,
          disposables,
          cx3d,
          cz3d,
          cw,
          ch,
          dir,
          boardThick,
          matBase: getMat(estaActivo ? COLOR_SELECCION_3D : 0x14171e),
          matWall: getMat(estaActivo ? COLOR_SELECCION_3D : 0x222731)
        });
      } else if (esPasivo2Pin) {
        // Geometría SMD realista: 2 terminales metálicos plateados + cuerpo central
        const horiz = cw >= ch;
        const largo = horiz ? cw * 0.92 : ch * 0.92;
        const ancho = horiz ? ch * 0.84 : cw * 0.84;
        const capLen = Math.max(0.12, largo * 0.22);
        const bodyLen = Math.max(0.2, largo - capLen * 2);

        const bodyGeo = new THREE.BoxGeometry(horiz ? bodyLen : ancho, hVol, horiz ? ancho : bodyLen);
        const capGeo = new THREE.BoxGeometry(horiz ? capLen : ancho * 1.02, hVol * 1.02, horiz ? ancho * 1.02 : capLen);

        const bodyMat = getMat(estaActivo ? COLOR_SELECCION_3D : cfg.color);
        const capMat = getMat(estaActivo ? 0xfca5a5 : 0xb8c0cc);

        const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
        bodyMesh.position.set(cx3d, cy3d, cz3d);
        bodyMesh.userData = { comp, pad: comp.pads?.[0] || null };
        scene.add(bodyMesh);
        pickableMeshes.push(bodyMesh);

        const offset = bodyLen / 2 + capLen / 2;
        const cap1 = new THREE.Mesh(capGeo, capMat);
        cap1.position.set(horiz ? cx3d - offset : cx3d, cy3d, horiz ? cz3d : cz3d - offset);
        cap1.userData = { comp, pad: comp.pads?.[0] || null };
        scene.add(cap1);
        pickableMeshes.push(cap1);

        const cap2 = new THREE.Mesh(capGeo, capMat);
        cap2.position.set(horiz ? cx3d + offset : cx3d, cy3d, horiz ? cz3d : cz3d + offset);
        cap2.userData = { comp, pad: comp.pads?.[1] || comp.pads?.[0] || null };
        scene.add(cap2);
        pickableMeshes.push(cap2);

        disposables.push(bodyGeo, capGeo);
      } else {
        const geo = new THREE.BoxGeometry(cw, hVol, ch);
        const mat = getMat(estaActivo ? COLOR_SELECCION_3D : cfg.color);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(cx3d, cy3d, cz3d);
        mesh.userData = { comp, pad: comp.pads?.[0] || null };
        scene.add(mesh);
        pickableMeshes.push(mesh);
        disposables.push(geo);
      }
    });

    // Helper para colorear pads en InstancedMesh
    const aplicarColorPad = (colorOut, comp, pad) => {
      const esSel = comp.id === selectedCompId && pad.id === selectedPadId;
      const esNet = esNetActivaValida && normalizarNetName(pad.netName) === netNormActiva;
      if (esSel || esNet) {
        colorOut.setHex(COLOR_SELECCION_3D);
      } else if (pad.tipo === 'GND' || pad.netName === 'GND') {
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

      rectPadsList.forEach(({ comp, pad, dir }, idx) => {
        const pw = Math.max(0.22, pad.w * normScale);
        const ph = Math.max(0.22, pad.h * normScale);
        const px = comp.x + pad.x_rel + pad.w / 2;
        const py = comp.y + pad.y_rel + pad.h / 2;
        const esPinFpc = comp.tipo === 'Pin_FPC' || comp.tipo === 'Conector';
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

    // 4B. InstancedMesh para TestPoints y pads circulares BGA (100% redondos con CylinderGeometry)
    let circlePadsInstanced = null;
    if (circlePadsList.length > 0) {
      const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.2, 20);
      const cylMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      circlePadsInstanced = new THREE.InstancedMesh(cylGeo, cylMat, circlePadsList.length);
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();

      circlePadsList.forEach(({ comp, pad, dir }, idx) => {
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

    // 5. Pistas 3D de la línea activa
    if (esNetActivaValida) {
      ['A', 'B'].forEach((cara) => {
        const compsCara = componentes.filter(c => (c.cara || 'A') === cara);
        const padsCara = [];
        compsCara.forEach(c => {
          (c.pads || []).forEach(p => {
            if (normalizarNetName(p.netName) === netNormActiva) {
              padsCara.push({
                padKey: `${c.id}__${p.id}`,
                x: c.x + p.x_rel + p.w / 2,
                y: c.y + p.y_rel + p.h / 2
              });
            }
          });
        });
        if (padsCara.length >= 2) {
          const keyRuta = `${cara}__${netNormActiva}`;
          const { aristas } = resolverAristasRed(padsCara, rutasRedes[keyRuta]);
          const dir = cara === 'B' ? -1 : 1;
          const yTrace = dir * (boardThick / 2 + 0.22);
          const traceMat = new THREE.LineBasicMaterial({ color: COLOR_SELECCION_3D });
          disposables.push(traceMat);

          aristas.forEach(ar => {
            const pts = [
              new THREE.Vector3(to3dX(ar.pIni.x), yTrace, to3dZ(ar.pIni.y)),
              new THREE.Vector3(to3dX(ar.pFin.x), yTrace, to3dZ(ar.pFin.y))
            ];
            const g = new THREE.BufferGeometry().setFromPoints(pts);
            scene.add(new THREE.Line(g, traceMat));
            disposables.push(g);
          });
        }
      });
    }

    // Render bajo demanda + proyección de etiquetas vía ref
    let renderQueued = false;
    const projVec = new THREE.Vector3();

    const renderFrame = () => {
      renderQueued = false;
      renderer.render(scene, camera);

      const cw = container.clientWidth || 800;
      const ch = container.clientHeight || 600;
      const listaEtiq = etiquetasRef.current || [];

      listaEtiq.forEach((comp) => {
        const el = labelRefsMap.current.get(comp.id);
        if (!el) return;
        const dir = comp.cara === 'B' ? -1 : 1;
        const cfg = obtenerConfigAlturaTipo(comp.tipo);
        projVec.set(
          to3dX(comp.x + comp.w / 2),
          dir * (boardThick / 2 + cfg.h + 0.8),
          to3dZ(comp.y + comp.h / 2)
        );
        projVec.project(camera);

        if (projVec.z > 1 || projVec.z < -1) {
          el.style.opacity = '0';
          return;
        }
        const sx = (projVec.x * 0.5 + 0.5) * cw;
        const sy = (-projVec.y * 0.5 + 0.5) * ch;
        if (sx < -40 || sx > cw + 40 || sy < -20 || sy > ch + 20) {
          el.style.opacity = '0';
          return;
        }
        el.style.opacity = '1';
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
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
      if (hits.length > 0) {
        const hit = hits[0];
        if (hit.object === rectPadsInstanced && hit.instanceId !== undefined && rectPadsList[hit.instanceId]) {
          const { comp, pad } = rectPadsList[hit.instanceId];
          if (onSeleccionarPad) onSeleccionarPad(comp, pad);
        } else if (hit.object === circlePadsInstanced && hit.instanceId !== undefined && circlePadsList[hit.instanceId]) {
          const { comp, pad } = circlePadsList[hit.instanceId];
          if (onSeleccionarPad) onSeleccionarPad(comp, pad);
        } else if (hit.object?.userData?.comp) {
          const { comp, pad } = hit.object.userData;
          if (onSeleccionarPad && pad) onSeleccionarPad(comp, pad);
        }
      }
    };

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
      if (sceneCtxRef.current?.animFrameId) cancelAnimationFrame(sceneCtxRef.current.animFrameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      disposables.forEach(d => { try { d.dispose(); } catch (e) {} });
      renderer.dispose();
      sceneCtxRef.current = null;
    };
  }, [
    componentes, outlineActivo, colorPlacaBitmap, imgCaraA, imgCaraB,
    tieneFoto, mostrarTexturaFoto, mostrarNombres3D,
    selectedCompId, selectedPadId, esNetActivaValida, netNormActiva,
    rutasRedes, w3d, h3d, normScale, to3dX, to3dZ, caraPlaca, onSeleccionarPad
  ]);

  return (
    <div style={{ position: 'relative', flex: 1, height: '100%', backgroundColor: '#090a0c', overflow: 'hidden' }}>
      {/* Contenedor WebGL */}
      <div ref={mountRef} style={{ width: '100%', height: '100%', cursor: 'grab' }} />

      {/* Capa de Etiquetas HTML Flotantes */}
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 25 }}>
        {componentesEtiquetados.map((comp) => (
          <button
            key={comp.id}
            type="button"
            ref={(el) => {
              if (el) labelRefsMap.current.set(comp.id, el);
              else labelRefsMap.current.delete(comp.id);
            }}
            onClick={() => {
              const padTarget = (esNetActivaValida && comp.pads?.find(p => normalizarNetName(p.netName) === netNormActiva)) || comp.pads?.[0];
              if (onSeleccionarPad && padTarget) onSeleccionarPad(comp, padTarget);
            }}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              opacity: 0,
              pointerEvents: 'auto',
              backgroundColor: '#111317',
              border: '1px solid #cbd5e1',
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
            {comp.nombre}
          </button>
        ))}
      </div>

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
          bottom: '40px',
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
