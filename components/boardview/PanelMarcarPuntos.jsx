// components/boardview/PanelMarcarPuntos.jsx
// Vista con zoom y arrastre en la que un clic marca un punto. La usa "Foto guía" para la foto y para el plano.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { T } from '../ui/piezas';

export default function PanelMarcarPuntos({ titulo, ayuda, caja, puntos, turno, onMarcar, children }) {
  const svgRef = useRef(null);
  const grupoRef = useRef(null);
  const vistaRef = useRef({ x: 0, y: 0, z: 1 });
  const arrastreRef = useRef(null);
  const [vista, setVista] = useState({ x: 0, y: 0, z: 1 });

  const poner = useCallback((v) => { vistaRef.current = v; setVista(v); }, []);
  const encuadrar = useCallback(() => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r?.width) return;
    const z = Math.min((r.width - 24) / caja.w, (r.height - 24) / caja.h);
    poner({ z, x: (r.width - caja.w * z) / 2 - caja.x * z, y: (r.height - caja.h * z) / 2 - caja.y * z });
  }, [caja, poner]);

  // Al abrir y si cambia el tamaño de la ventana
  useEffect(() => {
    const vigia = new ResizeObserver(encuadrar);
    vigia.observe(svgRef.current);
    return () => vigia.disconnect();
  }, [encuadrar]);
  useEffect(() => {
    const svg = svgRef.current;
    const rueda = (e) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      const { x, y, z } = vistaRef.current;
      const nz = Math.max(0.02, Math.min(40, z * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      poner({ z: nz, x: px - ((px - x) / z) * nz, y: py - ((py - y) / z) * nz });
    };
    svg.addEventListener('wheel', rueda, { passive: false });
    return () => svg.removeEventListener('wheel', rueda);
  }, [poner]);

  const bajar = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastreRef.current = { x: e.clientX, y: e.clientY, inicio: vistaRef.current, movido: false, boton: e.button };
  };
  const mover = (e) => {
    const a = arrastreRef.current;
    if (!a) return;
    const dx = e.clientX - a.x;
    const dy = e.clientY - a.y;
    if (!a.movido && Math.hypot(dx, dy) < 4) return;
    a.movido = true;
    const v = { ...a.inicio, x: a.inicio.x + dx, y: a.inicio.y + dy };
    vistaRef.current = v;
    // Mientras se arrastra solo se mueve el grupo; React se entera al soltar
    grupoRef.current?.setAttribute('transform', `translate(${v.x}, ${v.y}) scale(${v.z})`);
  };
  const soltar = (e) => {
    const a = arrastreRef.current;
    arrastreRef.current = null;
    if (!a) return;
    if (a.movido) { setVista(vistaRef.current); return; }
    if (a.boton !== 0 || e.type === 'pointercancel') return;
    const r = svgRef.current.getBoundingClientRect();
    const { x, y, z } = vistaRef.current;
    onMarcar({ x: (e.clientX - r.left - x) / z, y: (e.clientY - r.top - y) / z });
  };

  return (
    <section style={{ display: 'flex', flexDirection: 'column', flex: '1 1 0', minWidth: 0, borderRight: `1px solid ${T.borde}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '30px', padding: '0 12px', flexShrink: 0, backgroundColor: turno ? T.activoFondo : T.barra, borderBottom: `1px solid ${T.borde}`, whiteSpace: 'nowrap', overflow: 'hidden' }}>
        <strong style={{ fontSize: '12px', color: turno ? T.activo : T.valor }}>{titulo}</strong>
        <span style={{ color: turno ? T.activo : T.suave, overflow: 'hidden', textOverflow: 'ellipsis' }}>{ayuda}</span>
      </div>
      <svg
        ref={svgRef}
        role="img"
        aria-label={titulo}
        style={{ flex: 1, minHeight: 0, width: '100%', cursor: 'crosshair', touchAction: 'none', backgroundColor: T.fondo }}
        onPointerDown={bajar}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onContextMenu={(e) => e.preventDefault()}
      >
        <g ref={grupoRef} transform={`translate(${vista.x}, ${vista.y}) scale(${vista.z})`} style={{ pointerEvents: 'none' }}>
          {typeof children === 'function' ? children(vista.z) : children}
          {puntos.map(({ numero, x, y, pendiente }) => {
            const color = pendiente ? T.aviso : '#60a5fa';
            const u = 1 / vista.z;
            return (
              <g key={numero} transform={`translate(${x}, ${y}) scale(${u})`}>
                <circle r="9" fill="none" stroke="#090a0c" strokeWidth="4" />
                <circle r="9" fill="none" stroke={color} strokeWidth="2" />
                <path d="M-14 0H-3M3 0H14M0 -14V-3M0 3V14" stroke={color} strokeWidth="1.5" />
                <text x="13" y="-9" fill={color} stroke="#090a0c" strokeWidth="3" paintOrder="stroke" style={{ fontFamily: T.mono, fontSize: '13px', fontWeight: 600 }}>{numero}</text>
              </g>
            );
          })}
        </g>
      </svg>
    </section>
  );
}
