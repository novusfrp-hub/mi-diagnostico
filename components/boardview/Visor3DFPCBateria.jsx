// components/boardview/Visor3DFPCBateria.jsx
// Mini-visor 3D Three.js bajo demanda para la pestaña FPC Batería (0% CPU en reposo).
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

function parseHexColor(hex, fallback = 0xd4af37) {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return parseInt(clean, 16);
}

export default function Visor3DFPCBateria({
  pines = [],
  pinActivo = 1,
  setPinActivo,
  estilo = 'hibrido',
  espejoH = false,
  espejoV = false,
  obtenerColorPin
}) {
  const mountRef = useRef(null);
  const setPinActivoRef = useRef(setPinActivo);
  useEffect(() => { setPinActivoRef.current = setPinActivo; }, [setPinActivo]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 220;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090a0c);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.2, 200);
    camera.position.set(0, 12.5, 13.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false; // 0% CPU en reposo
    controls.screenSpacePanning = true;
    controls.minDistance = 6;
    controls.maxDistance = 40;

    scene.add(new THREE.AmbientLight(0xffffff, 0.86));
    const dirTop = new THREE.DirectionalLight(0xffffff, 0.85);
    dirTop.position.set(12, 24, 14);
    scene.add(dirTop);
    const dirBack = new THREE.DirectionalLight(0x94a3b8, 0.45);
    dirBack.position.set(-10, 8, -12);
    scene.add(dirBack);

    const disposables = [];
    const pickableMeshes = [];
    const matCache = new Map();
    const getMat = (hex) => {
      if (!matCache.has(hex)) {
        const m = new THREE.MeshLambertMaterial({ color: hex });
        matCache.set(hex, m);
        disposables.push(m);
      }
      return matCache.get(hex);
    };

    const resolvePinHex = (pin) => {
      const isAct = String(pin.id) === String(pinActivo);
      if (isAct) return 0xef4444;
      const esGnd = pin.tipo === 'GND' || pin.nombre === 'GND';
      if (esGnd) return 0x4b5563;
      if (obtenerColorPin) {
        const c = obtenerColorPin(pin);
        if (c === '#ef4444' || c === '#15803d' || c === '#b45309') {
          return parseHexColor(c, 0xd4af37);
        }
      }
      return 0xd4af37;
    };

    const matPlasticDark = getMat(0x14171e);
    const matPlasticWall = getMat(0x222731);
    const matRib = getMat(0x0d0f13);
    const matBoard = getMat(0x11151d);

    // Base PCB ilustrativa debajo del conector
    const pcbGeo = new THREE.BoxGeometry(20, 0.4, 8.6);
    const pcbMesh = new THREE.Mesh(pcbGeo, matBoard);
    pcbMesh.position.set(0, -0.2, 0);
    scene.add(pcbMesh);
    disposables.push(pcbGeo);

    const addPinMesh = (pin, x, y, z, w, h, d) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geo, getMat(resolvePinHex(pin)));
      mesh.position.set(x, y, z);
      mesh.userData = { pinId: pin.id };
      scene.add(mesh);
      pickableMeshes.push(mesh);
      disposables.push(geo);
    };

    if (estilo === 'hibrido') {
      const pin1Raw = pines.find(p => Number(p.id) === 1) || { id: 1, tipo: 'VBAT', nombre: 'VBAT' };
      const pin2Raw = pines.find(p => Number(p.id) === 2) || { id: 2, tipo: 'GND', nombre: 'GND' };
      const lugIzq = espejoH ? pin2Raw : pin1Raw;
      const lugDer = espejoH ? pin1Raw : pin2Raw;

      // Cavidad plástica central
      const bayGeo = new THREE.BoxGeometry(10.8, 0.35, 5.2);
      const bayMesh = new THREE.Mesh(bayGeo, matPlasticDark);
      bayMesh.position.set(0, 0.175, 0);
      scene.add(bayMesh);
      disposables.push(bayGeo);

      const wallGeo = new THREE.BoxGeometry(11.0, 1.45, 0.55);
      const wN = new THREE.Mesh(wallGeo, matPlasticWall);
      wN.position.set(0, 0.725, -2.55);
      const wS = new THREE.Mesh(wallGeo, matPlasticWall);
      wS.position.set(0, 0.725, 2.55);
      scene.add(wN, wS);
      disposables.push(wallGeo);

      // Nervadura aislante central
      const ribGeo = new THREE.BoxGeometry(9.8, 1.1, 0.75);
      const ribMesh = new THREE.Mesh(ribGeo, matRib);
      ribMesh.position.set(0, 0.55, 0);
      scene.add(ribMesh);
      disposables.push(ribGeo);

      // 2 Lugs metálicos gruesos laterales
      addPinMesh(lugIzq, -6.9, 0.85, 0, 2.2, 1.7, 4.9);
      if (pines.length >= 2) {
        addPinMesh(lugDer, 6.9, 0.85, 0, 2.2, 1.7, 4.9);
      }

      // Pines de señal centrales
      const rawCentro = pines.filter(p => Number(p.id) >= 3);
      if (rawCentro.length > 0 && rawCentro.length <= 2) {
        const arr = espejoH ? [...rawCentro].reverse() : [...rawCentro];
        const step = 7.8 / Math.max(1, arr.length);
        arr.forEach((pin, idx) => {
          const px = -((arr.length - 1) * step) / 2 + idx * step;
          addPinMesh(pin, px, 0.52, 0, Math.min(1.1, step * 0.55), 0.72, 2.6);
        });
      } else if (rawCentro.length > 2) {
        const half = Math.ceil(rawCentro.length / 2);
        let top = rawCentro.slice(0, half);
        let bot = rawCentro.slice(half);
        if (espejoV) {
          const tmp = top;
          top = bot;
          bot = tmp;
        }
        if (espejoH) {
          top = [...top].reverse();
          bot = [...bot].reverse();
        }
        const cols = Math.max(top.length, bot.length, 1);
        const step = 8.8 / cols;
        const pw = Math.min(0.85, step * 0.55);
        top.forEach((pin, idx) => {
          const px = -((top.length - 1) * step) / 2 + idx * step;
          addPinMesh(pin, px, 0.52, -1.25, pw, 0.72, 1.5);
        });
        bot.forEach((pin, idx) => {
          const px = -((bot.length - 1) * step) / 2 + idx * step;
          addPinMesh(pin, px, 0.52, 1.25, pw, 0.72, 1.5);
        });
      }
    } else if (estilo === 'fila_simple') {
      let arr = [...pines];
      if (espejoH) arr.reverse();
      const baseW = Math.max(8, Math.min(17.5, arr.length * 1.9));
      const baseGeo = new THREE.BoxGeometry(baseW, 0.9, 3.6);
      const baseMesh = new THREE.Mesh(baseGeo, matPlasticWall);
      baseMesh.position.set(0, 0.45, 0);
      scene.add(baseMesh);
      disposables.push(baseGeo);

      const step = (baseW - 1.6) / Math.max(1, arr.length);
      arr.forEach((pin, idx) => {
        const px = -((arr.length - 1) * step) / 2 + idx * step;
        const grueso = (pin.grosor || (Number(pin.id) === 1 || Number(pin.id) === arr.length ? 'grueso' : 'delgado')) === 'grueso';
        addPinMesh(pin, px, 0.65, 0.6, Math.min(grueso ? 1.4 : 0.85, step * 0.62), 0.75, 2.8);
      });
    } else {
      // Doble Fila B2B
      const cols = Math.max(2, Math.ceil(pines.length / 2));
      let top = pines.slice(0, cols);
      let bot = pines.slice(cols);
      if (espejoV) {
        const tmp = top;
        top = bot;
        bot = tmp;
      }
      if (espejoH) {
        top = [...top].reverse();
        bot = [...bot].reverse();
      }
      const boxW = Math.max(8, Math.min(17.2, cols * 1.65));

      const baseGeo = new THREE.BoxGeometry(boxW, 0.3, 5.4);
      scene.add(new THREE.Mesh(baseGeo, matPlasticDark)).position.set(0, 0.15, 0);
      disposables.push(baseGeo);

      const nsGeo = new THREE.BoxGeometry(boxW, 1.3, 0.5);
      const wN = new THREE.Mesh(nsGeo, matPlasticWall);
      wN.position.set(0, 0.65, -2.45);
      const wS = new THREE.Mesh(nsGeo, matPlasticWall);
      wS.position.set(0, 0.65, 2.45);
      scene.add(wN, wS);
      disposables.push(nsGeo);

      const ewGeo = new THREE.BoxGeometry(0.55, 1.3, 4.4);
      const wW = new THREE.Mesh(ewGeo, matPlasticWall);
      wW.position.set(-boxW / 2 + 0.275, 0.65, 0);
      const wE = new THREE.Mesh(ewGeo, matPlasticWall);
      wE.position.set(boxW / 2 - 0.275, 0.65, 0);
      scene.add(wW, wE);
      disposables.push(ewGeo);

      const islGeo = new THREE.BoxGeometry(boxW - 1.8, 1.05, 1.0);
      const islMesh = new THREE.Mesh(islGeo, matRib);
      islMesh.position.set(0, 0.525, 0);
      scene.add(islMesh);
      disposables.push(islGeo);

      const step = (boxW - 2.0) / Math.max(1, cols);
      const pw = Math.min(0.9, step * 0.56);
      top.forEach((pin, idx) => {
        const px = -((top.length - 1) * step) / 2 + idx * step;
        addPinMesh(pin, px, 0.55, -1.35, pw, 0.72, 1.4);
      });
      bot.forEach((pin, idx) => {
        const px = -((bot.length - 1) * step) / 2 + idx * step;
        addPinMesh(pin, px, 0.55, 1.35, pw, 0.72, 1.4);
      });
    }

    let renderQueued = false;
    const requestRender = () => {
      if (renderQueued) return;
      renderQueued = true;
      requestAnimationFrame(() => {
        renderQueued = false;
        renderer.render(scene, camera);
      });
    };

    controls.addEventListener('change', requestRender);
    requestRender();

    const raycaster = new THREE.Raycaster();
    const downPos = { x: 0, y: 0 };
    const onPointerDown = (e) => {
      downPos.x = e.clientX;
      downPos.y = e.clientY;
    };
    const onPointerUp = (e) => {
      if (e.button !== 0) return;
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length > 0 && hits[0].object?.userData?.pinId !== undefined) {
        if (setPinActivoRef.current) setPinActivoRef.current(hits[0].object.userData.pinId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 560;
      const nh = container.clientHeight || 220;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      disposables.forEach(d => { try { d.dispose(); } catch (e) {} });
      renderer.dispose();
    };
  }, [pines, pinActivo, estilo, espejoH, espejoV, obtenerColorPin]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '215px', borderRadius: '6px', overflow: 'hidden', backgroundColor: '#090a0c' }}>
      <div ref={mountRef} style={{ width: '100%', height: '100%', cursor: 'grab' }} />
      <span
        style={{
          position: 'absolute',
          bottom: '6px',
          right: '8px',
          fontSize: '0.64rem',
          color: '#6b7280',
          backgroundColor: 'rgba(17, 19, 23, 0.86)',
          border: '1px solid #1f242d',
          borderRadius: '4px',
          padding: '2px 6px',
          pointerEvents: 'none'
        }}
      >
        Arrastra para girar 3D · Clic en pin o lug
      </span>
    </div>
  );
}
