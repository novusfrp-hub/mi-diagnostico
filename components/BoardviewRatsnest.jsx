// components/BoardviewRatsnest.jsx
// Trazado vectorial ligero estilo "Borneo Hardware Solutions" + CAD Ortogonal con Chaflán 45°.
// - Conecta 2, 3, 4 o N pads mediante Árbol de Expansión Mínima (Prim MST) pasando por el centro exacto de cada pad.
// - Dibuja tramos ortogonales (0° / 90°) con chaflán limpio de 45° en cada esquina.
// - En Modo Estudio (editable), permite arrastrar codos (◆) y crear desvíos (+) con imán ortogonal 90° / 45° (Shift).
// - Animación CSS compositada ultraligera (stroke-dashoffset + opacity, sin drop-shadow).
import React, { useMemo, useState, useRef, useEffect } from 'react';
import { normalizarNetName, esRedPropagable } from '../utils/boardviewNetUtils';

const UMBRAL_SNAP = 7;

/**
 * Construye un Árbol de Expansión Mínima (Algoritmo de Prim) usando distancia Manhattan
 * para conectar todos los pads de la red pasando exactamente por el centro de cada uno.
 */
function construirMstPrim(pads) {
  if (!pads || pads.length < 2) return [];
  const pendientes = [...pads].sort((a, b) => a.padKey.localeCompare(b.padKey));
  const conectados = [pendientes.shift()];
  const aristas = [];

  while (pendientes.length > 0) {
    let mejorU = null;
    let mejorIdxV = 0;
    let mejorDist = Infinity;

    for (let i = 0; i < conectados.length; i++) {
      const u = conectados[i];
      for (let j = 0; j < pendientes.length; j++) {
        const v = pendientes[j];
        const dist = Math.abs(u.x - v.x) + Math.abs(u.y - v.y);
        if (dist < mejorDist) {
          mejorDist = dist;
          mejorU = u;
          mejorIdxV = j;
        }
      }
    }

    const vElegido = pendientes.splice(mejorIdxV, 1)[0];
    const [pIni, pFin] = mejorU.padKey < vElegido.padKey ? [mejorU, vElegido] : [vElegido, mejorU];
    aristas.push({
      edgeKey: `${pIni.padKey}__${pFin.padKey}`,
      pIni,
      pFin
    });
    conectados.push(vElegido);
  }

  return aristas;
}

/**
 * Genera nodos intermedios ortogonales por defecto (tramo en Z equilibrado)
 * cuando la arista no tiene nodos manuales guardados.
 */
function generarNodosOrtogonalesAuto(pIni, pFin) {
  const dx = pFin.x - pIni.x;
  const dy = pFin.y - pIni.y;
  if (Math.abs(dx) <= 4 || Math.abs(dy) <= 4) {
    return [];
  }
  if (Math.abs(dx) >= Math.abs(dy)) {
    const midX = Math.round((pIni.x + pFin.x) / 2);
    return [
      { x: midX, y: Math.round(pIni.y) },
      { x: midX, y: Math.round(pFin.y) }
    ];
  }
  const midY = Math.round((pIni.y + pFin.y) / 2);
  return [
    { x: Math.round(pIni.x), y: midY },
    { x: Math.round(pFin.x), y: midY }
  ];
}

/**
 * Genera una ruta SVG ortogonal con chaflán de 45° en cada vértice interior.
 */
function construirPathPcbChaflan(vertices, chaflan = 9) {
  if (!vertices || vertices.length < 2) return '';
  const v0 = vertices[0];
  if (vertices.length === 2) {
    const v1 = vertices[1];
    return `M ${v0.x.toFixed(1)} ${v0.y.toFixed(1)} L ${v1.x.toFixed(1)} ${v1.y.toFixed(1)}`;
  }

  let d = `M ${v0.x.toFixed(1)} ${v0.y.toFixed(1)}`;
  for (let i = 1; i < vertices.length - 1; i++) {
    const prev = vertices[i - 1];
    const curr = vertices[i];
    const next = vertices[i + 1];

    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const L1 = Math.hypot(dx1, dy1);

    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const L2 = Math.hypot(dx2, dy2);

    if (L1 < 2 || L2 < 2) {
      d += ` L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      continue;
    }

    const c = Math.min(chaflan, L1 * 0.42, L2 * 0.42);
    const inX = curr.x - (dx1 / L1) * c;
    const inY = curr.y - (dy1 / L1) * c;
    const outX = curr.x + (dx2 / L2) * c;
    const outY = curr.y + (dy2 / L2) * c;

    d += ` L ${inX.toFixed(1)} ${inY.toFixed(1)} L ${outX.toFixed(1)} ${outY.toFixed(1)}`;
  }

  const last = vertices[vertices.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

/**
 * Aplica imán ortogonal (90°) respecto a vértices vecinos o ángulo exacto de 45° con Shift.
 */
function aplicarSnapOrtogonal(coord, prevPt, nextPt, shiftActivo) {
  let x = Math.round(coord.x);
  let y = Math.round(coord.y);

  if (shiftActivo && prevPt) {
    const dx = x - prevPt.x;
    const dy = y - prevPt.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      const ang = Math.atan2(dy, dx);
      const snapAng = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4);
      x = Math.round(prevPt.x + Math.cos(snapAng) * dist);
      y = Math.round(prevPt.y + Math.sin(snapAng) * dist);
      return { x, y };
    }
  }

  if (prevPt) {
    if (Math.abs(x - prevPt.x) < UMBRAL_SNAP) x = Math.round(prevPt.x);
    if (Math.abs(y - prevPt.y) < UMBRAL_SNAP) y = Math.round(prevPt.y);
  }
  if (nextPt) {
    if (Math.abs(x - nextPt.x) < UMBRAL_SNAP) x = Math.round(nextPt.x);
    if (Math.abs(y - nextPt.y) < UMBRAL_SNAP) y = Math.round(nextPt.y);
  }

  return { x, y };
}

export default function BoardviewRatsnest({
  componentesVisibles = [],
  activeNetName = null,
  modoHilos = 'activo', // 'off' | 'activo' | 'todos'
  caraPlaca = 'A',
  rutasRedes = {},
  editable = false,
  getCanvasCoords = null,
  onActualizarRutaArista = null,
  obtenerCategoriaInfo
}) {
  // Estado local efímero durante el arrastre para mantener 60 FPS sin re-renderizar VisorMapeoPCB
  const [dragRutaTemp, setDragRutaTemp] = useState(null); // { rutaNetKey, edgeKey, nodos }
  const dragRutaTempRef = useRef(null);
  useEffect(() => { dragRutaTempRef.current = dragRutaTemp; }, [dragRutaTemp]);

  const rutas = useMemo(() => {
    if (modoHilos === 'off' || !Array.isArray(componentesVisibles) || componentesVisibles.length === 0) {
      return [];
    }

    const activeNorm = activeNetName && esRedPropagable(activeNetName)
      ? normalizarNetName(activeNetName)
      : null;

    if (modoHilos === 'activo' && !activeNorm) {
      return [];
    }

    // Agrupar pads por netName normalizado
    const grupos = new Map();
    componentesVisibles.forEach(comp => {
      if (!comp || !Array.isArray(comp.pads)) return;
      comp.pads.forEach(pad => {
        if (!pad || !esRedPropagable(pad.netName)) return;
        const netNorm = normalizarNetName(pad.netName);
        if (modoHilos === 'activo' && netNorm !== activeNorm) return;

        if (!grupos.has(netNorm)) {
          const catInfo = obtenerCategoriaInfo ? obtenerCategoriaInfo(pad.netName || pad.tipo, pad) : null;
          grupos.set(netNorm, {
            netNorm,
            rutaNetKey: `${caraPlaca}__${netNorm}`,
            netLabel: pad.netName,
            color: catInfo?.color || '#00ffff',
            esActiva: netNorm === activeNorm,
            puntos: []
          });
        }

        grupos.get(netNorm).puntos.push({
          padKey: `${comp.id}:${pad.id}`,
          x: comp.x + pad.x_rel + pad.w / 2,
          y: comp.y + pad.y_rel + pad.h / 2,
          compId: comp.id,
          padId: pad.id
        });
      });
    });

    const resultado = [];
    grupos.forEach(grupo => {
      if (grupo.puntos.length < 2) return;
      const aristasMst = construirMstPrim(grupo.puntos);
      const mapaRutasNet = (rutasRedes && rutasRedes[grupo.rutaNetKey]) || {};

      const aristasProcesadas = aristasMst.map(arista => {
        const estaEnDrag = dragRutaTemp &&
          dragRutaTemp.rutaNetKey === grupo.rutaNetKey &&
          dragRutaTemp.edgeKey === arista.edgeKey;

        const nodosGuardados = mapaRutasNet[arista.edgeKey];
        const nodos = estaEnDrag
          ? dragRutaTemp.nodos
          : (Array.isArray(nodosGuardados) ? nodosGuardados : generarNodosOrtogonalesAuto(arista.pIni, arista.pFin));

        const vertices = [arista.pIni, ...nodos, arista.pFin];
        const pathD = construirPathPcbChaflan(vertices, 9);

        return {
          ...arista,
          nodos,
          vertices,
          pathD,
          tieneManual: Array.isArray(nodosGuardados)
        };
      });

      resultado.push({
        ...grupo,
        aristas: aristasProcesadas
      });
    });

    // Dibujar primero las inactivas y al final la red activa para que quede encima
    resultado.sort((a, b) => Number(a.esActiva) - Number(b.esActiva));
    return resultado;
  }, [componentesVisibles, activeNetName, modoHilos, caraPlaca, rutasRedes, dragRutaTemp, obtenerCategoriaInfo]);

  const iniciarArrastreNodo = (e, rutaNetKey, edgeKey, nodosBase, idxNodo) => {
    if (!editable || !getCanvasCoords) return;
    e.stopPropagation();
    e.preventDefault();

    setDragRutaTemp({ rutaNetKey, edgeKey, nodos: nodosBase });

    const onMouseMove = (ev) => {
      const actual = dragRutaTempRef.current;
      if (!actual) return;
      const coords = getCanvasCoords(ev);

      // Buscar vértices vecinos para snap
      const grupoRuta = rutas.find(r => r.rutaNetKey === rutaNetKey);
      const arista = grupoRuta?.aristas.find(a => a.edgeKey === edgeKey);
      const prevPt = idxNodo === 0 ? arista?.pIni : actual.nodos[idxNodo - 1];
      const nextPt = idxNodo === actual.nodos.length - 1 ? arista?.pFin : actual.nodos[idxNodo + 1];

      const puntoSnapped = aplicarSnapOrtogonal(coords, prevPt, nextPt, ev.shiftKey);
      const nuevosNodos = actual.nodos.map((n, i) => (i === idxNodo ? puntoSnapped : n));
      setDragRutaTemp({ rutaNetKey, edgeKey, nodos: nuevosNodos });
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      const finalState = dragRutaTempRef.current;
      setDragRutaTemp(null);
      if (finalState && onActualizarRutaArista) {
        onActualizarRutaArista(finalState.rutaNetKey, finalState.edgeKey, finalState.nodos);
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const iniciarDesvioEnSegmento = (e, rutaNetKey, arista, segIdx) => {
    if (!editable || !getCanvasCoords) return;
    e.stopPropagation();
    e.preventDefault();

    const coords = getCanvasCoords(e);
    const vPrev = arista.vertices[segIdx];
    const vNext = arista.vertices[segIdx + 1];
    const puntoInicial = aplicarSnapOrtogonal(coords, vPrev, vNext, e.shiftKey);

    const nodosConNuevo = [...arista.nodos];
    // segIdx 0 corresponde a insertar en posición 0 de nodos (entre pIni y nodos[0])
    nodosConNuevo.splice(segIdx, 0, puntoInicial);

    iniciarArrastreNodo(e, rutaNetKey, arista.edgeKey, nodosConNuevo, segIdx);
  };

  if (rutas.length === 0) return null;

  return (
    <g className="boardview-ratsnest-layer" style={{ pointerEvents: 'none' }}>
      <style>{`
        @keyframes pcbSignalFlow {
          from { stroke-dashoffset: 26; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes pcbTracePulse {
          0%, 100% { opacity: 0.82; }
          50% { opacity: 1; }
        }
        .pcb-trace-active-base {
          animation: pcbTracePulse 1.8s ease-in-out infinite;
        }
        .pcb-trace-active-flow {
          stroke-dasharray: 7 19;
          animation: pcbSignalFlow 1.1s linear infinite;
        }
      `}</style>

      {rutas.map(ruta => {
        const strokeColor = ruta.esActiva ? '#00ffff' : ruta.color;
        const opacity = ruta.esActiva ? 0.96 : (modoHilos === 'todos' ? 0.62 : 0.85);
        const strokeWidth = ruta.esActiva ? 2.4 : 1.7;

        return (
          <g key={ruta.netNorm} opacity={opacity}>
            {ruta.aristas.map(arista => (
              <g key={arista.edgeKey}>
                {/* 1. Contorno oscuro de contraste */}
                <path
                  d={arista.pathD}
                  fill="none"
                  stroke="#000000"
                  strokeWidth={strokeWidth + 2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  opacity={0.75}
                />

                {/* 2. Pista principal de color */}
                <path
                  d={arista.pathD}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  className={ruta.esActiva ? 'pcb-trace-active-base' : undefined}
                />

                {/* 3. Flujo de señal ligero exclusivo para la red activa */}
                {ruta.esActiva && (
                  <path
                    d={arista.pathD}
                    fill="none"
                    stroke="#e0f2fe"
                    strokeWidth={1.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    className="pcb-trace-active-flow"
                  />
                )}

                {/* 4. Tiradores interactivos (Solo en Modo Estudio y sobre la red activa) */}
                {editable && ruta.esActiva && (
                  <g>
                    {/* Puntos medios (+) para crear desvíos */}
                    {arista.vertices.slice(0, -1).map((vA, segIdx) => {
                      const vB = arista.vertices[segIdx + 1];
                      if (Math.hypot(vB.x - vA.x, vB.y - vA.y) < 18) return null;
                      const midX = (vA.x + vB.x) / 2;
                      const midY = (vA.y + vB.y) / 2;
                      return (
                        <g
                          key={`mid_${arista.edgeKey}_${segIdx}`}
                          className="interactive-handle"
                          style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                          onMouseDown={(e) => iniciarDesvioEnSegmento(e, ruta.rutaNetKey, arista, segIdx)}
                        >
                          <circle
                            cx={midX}
                            cy={midY}
                            r="4.2"
                            fill="rgba(15, 23, 42, 0.85)"
                            stroke="#38bdf8"
                            strokeWidth="1.2"
                            vectorEffect="non-scaling-stroke"
                          />
                          <title>Arrastra para desviar este tramo de pista (esquivar pads)</title>
                        </g>
                      );
                    })}

                    {/* Codos (◆) arrastrables con snap 90° / 45°; doble clic para eliminar */}
                    {arista.nodos.map((nodo, idxNodo) => (
                      <rect
                        key={`nodo_${arista.edgeKey}_${idxNodo}`}
                        className="interactive-handle"
                        x={nodo.x - 4}
                        y={nodo.y - 4}
                        width="8"
                        height="8"
                        transform={`rotate(45 ${nodo.x} ${nodo.y})`}
                        fill="#00ffff"
                        stroke="#090d16"
                        strokeWidth="1.3"
                        vectorEffect="non-scaling-stroke"
                        style={{ pointerEvents: 'auto', cursor: 'grab' }}
                        onMouseDown={(e) => iniciarArrastreNodo(e, ruta.rutaNetKey, arista.edgeKey, arista.nodos, idxNodo)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          const restantes = arista.nodos.filter((_, i) => i !== idxNodo);
                          if (onActualizarRutaArista) {
                            onActualizarRutaArista(ruta.rutaNetKey, arista.edgeKey, restantes);
                          }
                        }}
                      >
                        <title>Arrastra para mover codo (imán 90° | Shift = 45° | Doble clic = eliminar)</title>
                      </rect>
                    ))}
                  </g>
                )}
              </g>
            ))}

            {/* Nodos de anclaje en el centro exacto de cada pad unido */}
            {ruta.puntos.map((pt, idx) => (
              <circle
                key={`${ruta.netNorm}_${pt.compId}_${pt.padId}_${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={ruta.esActiva ? 2.8 : 2}
                fill={strokeColor}
                stroke="#000000"
                strokeWidth="0.9"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}
