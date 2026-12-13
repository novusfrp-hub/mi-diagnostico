// components/boardview/Visor3DProceduralPCB.jsx
// Visor 3D Procedural WebGL (Three.js puro) bajo demanda:
// - 0% CPU/GPU en reposo (sin bucle requestAnimationFrame continuo)
// - Soporta fotos reales de Cara A / Cara B como textura 3D o contorno CAD vectorial
// - Agrupa automáticamente pines Pin_FPC cercanos dentro de una carcasa 3D de conector
// - Resalta en rojo coral (#ef4444) los componentes y pads de la línea seleccionada
// - Etiquetas HTML flotantes proyectadas en tiempo real vía ref (0 re-renders al orbitar)

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Image as ImageIcon } from 'lucide-react';
import { normalizarNetName, esRedPropagable } from '../../utils/boardviewNetUtils';
import { resolverAristasRed } from '../BoardviewRatsnest';

const COLOR_SELECCION_3D = 0xef4444;
const COLOR_GND_3D = 0x4b5563;
const COLOR_PAD_GOLD = 0xd4af37;

function obtenerConfigAlturaTipo(tipo) {
  switch (tipo) {
    case 'IC':
      return { h: 1.55, color: 0x1a1d23, margin: 0 };
    case 'Conector':
      return { h: 2.35, color: 0x1e222a, margin: 0 };
    case 'Bobina':
      return { h: 1.5, color: 0x32363f, margin: 0 };
    case 'Capacitor':
      return { h: 0.95, color: 0x7a5b3a, margin: 0 };
    case 'Resistencia':
      return { h: 0.55, color: 0x181a20, margin: 0 };
    case 'Diodo':
      return { h: 0.65, color: 0x1b1f26, margin: 0 };
    case 'Transistor':
      return { h: 0.75, color: 0x1b1f26, margin: 0 };
    case 'TestPoint':
      return { h: 0.14, color: 0xd4af37, margin: 0 };
    default:
      return { h: 0.75, color: 0x262a33, margin: 0 };
  }
}

/**
 * Agrupa Pin_FPC sueltos cercanos en carcasas 3D de conector para que los mapas
 * hechos pin-a-pin tengan volumen de conector real en 3D.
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
        x: minX - 4,
        y: minY - 4,
        w: (maxX - minX) + 8,
        h: (maxY - minY) + 8
      });
    }
  }
  return clusters;
}

export default function Visor3DProceduralPCB({
  componentes = [],
  placaSize = { w: 1000, h: 750 },
  cadOutline = [],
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

  const [mostrarTexturaFoto, setMostrarTexturaFoto] = useState(true);
  const [vistaActual, setVistaActual] = useState('isometrica');
  const [corsBloqueado, setCorsBloqueado] = useState(false);
  const [mostrarNombres3D, setMostrarNombres3D] = useState(() => componentes.length <= 50);

  const tieneFoto = Boolean(imgCaraA || imgCaraB);

  const esNetActivaValida = Boolean(activeNetName && esRedPropagable(activeNetName));
  const netNormActiva = esNetActivaValida ? normalizarNetName(activeNetName) : '';

  // Etiquetas flotantes:
  // - Si hay línea seleccionada: SOLO los componentes que pertenecen a esa línea (máx 16)
  // - Si no hay línea seleccionada y "Nombres" está activo: muestra los componentes mapeados (máx 40)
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

  // Inicialización de escena WebGL (solo al montar o cambiar geometría/selección)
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

    // Iluminación limpia sin sombras costosas
    const ambient = new THREE.AmbientLight(0xffffff, 0.82);
    scene.add(ambient);
    const dirTop = new THREE.DirectionalLight(0xffffff, 0.75);
    dirTop.position.set(45, 90, 55);
    scene.add(dirTop);
    const dirBot = new THREE.DirectionalLight(0xcbd5e1, 0.55);
    dirBot.position.set(-40, -80, -45);
    scene.add(dirBot);

    const disposables = [];
    const pickableMeshes = [];

    // 1. Sustrato de la placa PCB
    if (cadOutline && cadOutline.length > 2) {
      const shape = new THREE.Shape();
      cadOutline.forEach((pt, idx) => {
        const sx = to3dX(pt.x);
        const sy = -to3dZ(pt.y);
        if (idx === 0) shape.moveTo(sx, sy);
        else shape.lineTo(sx, sy);
      });
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: boardThick, bevelEnabled: false });
      extrudeGeo.rotateX(-Math.PI / 2);
      extrudeGeo.translate(0, -boardThick / 2, 0);
      const boardMat = new THREE.MeshLambertMaterial({ color: 0x22252c });
      const boardMesh = new THREE.Mesh(extrudeGeo, boardMat);
      scene.add(boardMesh);
      disposables.push(extrudeGeo, boardMat);

      const ptsOutline = cadOutline.map(pt => new THREE.Vector3(to3dX(pt.x), boardThick / 2 + 0.04, to3dZ(pt.y)));
      const lineGeo = new THREE.BufferGeometry().setFromPoints(ptsOutline);
      const lineMat = new THREE.LineBasicMaterial({ color: 0xa38452 });
      scene.add(new THREE.LineLoop(lineGeo, lineMat));
      disposables.push(lineGeo, lineMat);
    } else {
      const boxGeo = new THREE.BoxGeometry(w3d, boardThick, h3d);
      const sideMat = new THREE.MeshLambertMaterial({ color: 0x161920 });
      const topMat = new THREE.MeshLambertMaterial({ color: 0x23262e });
      const botMat = new THREE.MeshLambertMaterial({ color: 0x1b1e25 });
      const materials = [sideMat, sideMat, topMat, botMat, sideMat, sideMat];
      const boardMesh = new THREE.Mesh(boxGeo, materials);
      scene.add(boardMesh);
      disposables.push(boxGeo, sideMat, topMat, botMat);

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
            () => {
              setCorsBloqueado(true);
            }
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
            () => {
              setCorsBloqueado(true);
            }
          );
        }
      }
    }

    // 2. Carcasas automáticas para clusters de Pin_FPC
    const clustersA = detectarClustersFpc(componentes, 'A');
    const clustersB = detectarClustersFpc(componentes, 'B');
    const matHousing = new THREE.MeshLambertMaterial({ color: 0x1b1e26 });
    disposables.push(matHousing);

    [...clustersA, ...clustersB].forEach(cl => {
      const cw = cl.w * normScale;
      const ch = cl.h * normScale;
      const hBox = 1.6;
      const geo = new THREE.BoxGeometry(cw, hBox, ch);
      const mesh = new THREE.Mesh(geo, matHousing);
      const dir = cl.cara === 'B' ? -1 : 1;
      mesh.position.set(to3dX(cl.x + cl.w / 2), dir * (boardThick / 2 + hBox / 2), to3dZ(cl.y + cl.h / 2));
      scene.add(mesh);
      disposables.push(geo);
    });

    // 3. Cuerpos 3D de Componentes (IC, Conector, Bobina, Capacitor, Resistencia, Diodo, Transistor)
    const matCache = new Map();
    const getMat = (hex) => {
      if (!matCache.has(hex)) {
        const m = new THREE.MeshLambertMaterial({ color: hex });
        matCache.set(hex, m);
        disposables.push(m);
      }
      return matCache.get(hex);
    };

    const allPadsList = [];

    componentes.forEach(comp => {
      const cara = comp.cara === 'B' ? 'B' : 'A';
      const dir = cara === 'B' ? -1 : 1;
      const esCompSeleccionado = comp.id === selectedCompId;
      const tocaRedActiva = esNetActivaValida && (comp.pads || []).some(p => normalizarNetName(p.netName) === netNormActiva);
      const estaActivo = esCompSeleccionado || tocaRedActiva;

      // Recolectar pads para InstancedMesh
      (comp.pads || []).forEach(pad => {
        allPadsList.push({ comp, pad, cara, dir });
      });

      // Para Pin_FPC sueltos, el volumen lo aporta la carcasa del clúster o el propio pad
      if (comp.tipo === 'Pin_FPC' || comp.tipo === 'TestPoint') return;

      const cfg = obtenerConfigAlturaTipo(comp.tipo);
      const cw = Math.max(0.45, comp.w * normScale);
      const ch = Math.max(0.45, comp.h * normScale);
      const hVol = cfg.h;
      const cx3d = to3dX(comp.x + comp.w / 2);
      const cz3d = to3dZ(comp.y + comp.h / 2);
      const cy3d = dir * (boardThick / 2 + hVol / 2 + 0.05);

      const esPasivo2Pin = (comp.tipo === 'Resistencia' || comp.tipo === 'Capacitor' || comp.tipo === 'Bobina' || comp.tipo === 'Diodo');

      if (esPasivo2Pin) {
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

    // 4. InstancedMesh único para TODOS los pads (60 FPS incluso con miles de pads)
    let padsInstanced = null;
    if (allPadsList.length > 0) {
      const padGeo = new THREE.BoxGeometry(1, 0.16, 1);
      const padMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      padsInstanced = new THREE.InstancedMesh(padGeo, padMat, allPadsList.length);
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();

      allPadsList.forEach(({ comp, pad, dir }, idx) => {
        const pw = Math.max(0.24, pad.w * normScale);
        const ph = Math.max(0.24, pad.h * normScale);
        const px = comp.x + pad.x_rel + pad.w / 2;
        const py = comp.y + pad.y_rel + pad.h / 2;

        dummy.position.set(to3dX(px), dir * (boardThick / 2 + 0.09), to3dZ(py));
        dummy.scale.set(pw, 1, ph);
        dummy.updateMatrix();
        padsInstanced.setMatrixAt(idx, dummy.matrix);

        const esSel = comp.id === selectedCompId && pad.id === selectedPadId;
        const esNet = esNetActivaValida && normalizarNetName(pad.netName) === netNormActiva;
        if (esSel || esNet) {
          color.setHex(COLOR_SELECCION_3D);
        } else if (pad.tipo === 'GND' || pad.netName === 'GND') {
          color.setHex(COLOR_GND_3D);
        } else {
          color.setHex(COLOR_PAD_GOLD);
        }
        padsInstanced.setColorAt(idx, color);
      });

      padsInstanced.instanceMatrix.needsUpdate = true;
      if (padsInstanced.instanceColor) padsInstanced.instanceColor.needsUpdate = true;
      scene.add(padsInstanced);
      pickableMeshes.push(padsInstanced);
      disposables.push(padGeo, padMat);
    }

    // 5. Pistas 3D de la línea activa (si hay aristas resueltas)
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
          const yTrace = dir * (boardThick / 2 + 0.2);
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

    // Función de render bajo demanda + proyección 3D->2D de etiquetas HTML vía ref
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

    // Raycasting en clic limpio (sin arrastre)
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
        if (hit.object === padsInstanced && hit.instanceId !== undefined && allPadsList[hit.instanceId]) {
          const { comp, pad } = allPadsList[hit.instanceId];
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
    componentes, cadOutline, imgCaraA, imgCaraB, mostrarTexturaFoto, mostrarNombres3D,
    selectedCompId, selectedPadId, esNetActivaValida, netNormActiva,
    rutasRedes, w3d, h3d, normScale, to3dX, to3dZ, caraPlaca, onSeleccionarPad
  ]);

  return (
    <div style={{ position: 'relative', flex: 1, height: '100%', backgroundColor: '#090a0c', overflow: 'hidden' }}>
      {/* Contenedor WebGL */}
      <div ref={mountRef} style={{ width: '100%', height: '100%', cursor: 'grab' }} />

      {/* Capa de Etiquetas HTML Flotantes (solo sobre componentes de la línea activa) */}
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

      {/* Barra inferior izquierda de presets de cámara 3D */}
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
          <button
            type="button"
            onClick={() => setMostrarTexturaFoto(prev => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '4px 8px',
              borderRadius: '4px',
              borderLeft: '1px solid #1f242d',
              borderTop: 'none',
              borderRight: 'none',
              borderBottom: 'none',
              backgroundColor: mostrarTexturaFoto ? '#162032' : 'transparent',
              color: mostrarTexturaFoto ? '#93c5fd' : '#8b92a5',
              fontSize: '0.7rem',
              fontWeight: 600,
              cursor: 'pointer',
              marginLeft: '2px'
            }}
            title={corsBloqueado ? 'Tu servidor de imágenes bloqueó CORS para WebGL; usa imagen local o habilita CORS en Firebase Storage' : 'Mostrar u ocultar fotografía real de la placa sobre el modelo 3D'}
          >
            <ImageIcon size={12} /> {corsBloqueado ? 'Foto (CORS)' : 'Foto'}
          </button>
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
