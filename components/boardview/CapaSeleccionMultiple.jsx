// components/boardview/CapaSeleccionMultiple.jsx
// Marcos de la selección múltiple y fantasma de los clones (Modo Estudio, dentro del SVG de la placa).
// El fantasma sigue al cursor cambiando solo su atributo transform: no redibuja la placa.

import React, { useEffect, useMemo, useRef } from 'react';
import { limitesRectangulos, rectangulosSeleccion } from '../../utils/boardviewSeleccion';

export default function CapaSeleccionMultiple({
  componentes,
  seleccion,
  colocando,
  marcosRef,
  recuadroRef,
  lecturaRef,
  contenedorRef,
  cursorInicial,
  ultimoDesplazamiento,
  getCanvasCoords,
  onColocar,
  onCancelar
}) {
  const fantasmaRef = useRef(null);
  const rects = useMemo(() => rectangulosSeleccion(componentes, seleccion), [componentes, seleccion]);

  // Los oyentes viven mientras se colocan los clones; las funciones se leen siempre actualizadas
  const vivoRef = useRef(null);
  useEffect(() => { vivoRef.current = { getCanvasCoords, onColocar, onCancelar }; });

  useEffect(() => {
    const contenedor = contenedorRef.current;
    if (!colocando || !contenedor || rects.length === 0) return undefined;

    // Si el cursor ya está sobre el grupo se toma de ese punto; si no, del centro
    const caja = limitesRectangulos(rects);
    const c = cursorInicial;
    const encima = c && c.x >= caja.x && c.x <= caja.x + caja.w && c.y >= caja.y && c.y <= caja.y + caja.h;
    const ancla = encima ? c : { x: caja.x + caja.w / 2, y: caja.y + caja.h / 2 };
    const gesto = { punto: c || ancla, recto: false, dx: 0, dy: 0 };

    const pintar = () => {
      let dx = Math.round(gesto.punto.x - ancla.x);
      let dy = Math.round(gesto.punto.y - ancla.y);
      if (gesto.recto) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      gesto.dx = dx;
      gesto.dy = dy;
      fantasmaRef.current?.setAttribute('transform', `translate(${dx} ${dy})`);
      if (lecturaRef.current) {
        lecturaRef.current.textContent = `x ${dx}  y ${dy}${gesto.recto ? (dx ? '  horizontal' : '  vertical') : ''}`;
      }
    };
    const enControl = (e) => Boolean(e.target.closest?.('.interactive-handle'));
    const mover = (e) => {
      gesto.punto = vivoRef.current.getCanvasCoords(e);
      gesto.recto = e.shiftKey;
      pintar();
    };
    // Se detiene el clic izquierdo para que no seleccione ni arrastre lo que haya debajo
    const frenar = (e) => {
      if (e.button === 0 && !enControl(e)) e.stopPropagation();
    };
    const colocar = (e) => {
      if (e.button !== 0 || enControl(e)) return;
      e.stopPropagation();
      if (gesto.dx || gesto.dy) vivoRef.current.onColocar(gesto.dx, gesto.dy);
    };
    const tecla = (e) => {
      if (e.key === 'Shift') {
        gesto.recto = e.type === 'keydown';
        pintar();
        return;
      }
      if (e.type !== 'keydown' || ['Control', 'Alt', 'Meta'].includes(e.key)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') vivoRef.current.onCancelar();
      if (e.key === 'Enter' && ultimoDesplazamiento) vivoRef.current.onColocar(ultimoDesplazamiento.dx, ultimoDesplazamiento.dy);
    };

    pintar();
    contenedor.addEventListener('mousemove', mover);
    contenedor.addEventListener('mousedown', frenar, true);
    contenedor.addEventListener('mouseup', frenar, true);
    contenedor.addEventListener('click', colocar, true);
    window.addEventListener('keydown', tecla, true);
    window.addEventListener('keyup', tecla, true);
    return () => {
      contenedor.removeEventListener('mousemove', mover);
      contenedor.removeEventListener('mousedown', frenar, true);
      contenedor.removeEventListener('mouseup', frenar, true);
      contenedor.removeEventListener('click', colocar, true);
      window.removeEventListener('keydown', tecla, true);
      window.removeEventListener('keyup', tecla, true);
    };
  }, [colocando, rects, cursorInicial, ultimoDesplazamiento, contenedorRef, lecturaRef]);

  const radio = (r) => (r.redondo ? Math.min(r.w, r.h) / 2 : 2);

  return (
    <g style={{ pointerEvents: 'none' }}>
      <g ref={marcosRef}>
        {rects.filter((r) => r.caja || !rects.some((o) => o.caja && r.clave.startsWith(`${o.clave}|`))).map((r) => (
          <rect
            key={r.clave}
            x={r.x - 1.5}
            y={r.y - 1.5}
            width={r.w + 3}
            height={r.h + 3}
            rx={radio(r) + 1}
            fill="rgba(96, 165, 250, 0.16)"
            stroke="#60a5fa"
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
      {colocando && (
        <g ref={fantasmaRef}>
          {rects.map((r) => (
            <rect
              key={r.clave}
              x={r.x}
              y={r.y}
              width={r.w}
              height={r.h}
              rx={radio(r)}
              fill={r.caja ? 'none' : 'rgba(147, 197, 253, 0.45)'}
              stroke="#93c5fd"
              strokeWidth="1.2"
              strokeDasharray="3 2"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      )}
      <rect
        ref={recuadroRef}
        fill="rgba(96, 165, 250, 0.1)"
        stroke="#60a5fa"
        strokeWidth="1"
        strokeDasharray="4 3"
        vectorEffect="non-scaling-stroke"
        style={{ display: 'none' }}
      />
    </g>
  );
}
