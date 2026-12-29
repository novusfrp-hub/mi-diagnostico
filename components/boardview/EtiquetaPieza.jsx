// components/boardview/EtiquetaPieza.jsx
// Nombre de una pieza centrado en un área del plano 2D. La letra se ajusta para no salirse del área
// y gira 90° solo cuando así queda bastante más grande.
import React from 'react';

const ANCHO_LETRA = 0.57; // ancho de un carácter monoespaciado respecto a su alto

export default function EtiquetaPieza({ x, y, w, h, texto, color = '#ffffff', max = 14 }) {
  const nombre = String(texto || '');
  if (!nombre) return null;
  const ajustar = (largo, alto) => Math.min(max, alto * 0.8, (largo * 0.94) / (nombre.length * ANCHO_LETRA));
  const normal = ajustar(w, h);
  const girado = ajustar(h, w);
  const girar = girado > normal * 1.3;
  const letra = girar ? girado : normal;
  const cx = x + w / 2;
  const cy = y + h / 2;
  return (
    <text
      x={cx}
      y={cy + letra * 0.34}
      textAnchor="middle"
      fill={color}
      transform={girar ? `rotate(-90 ${cx} ${cy})` : undefined}
      style={{
        fontFamily: "Consolas, 'JetBrains Mono', monospace",
        fontSize: `${letra.toFixed(2)}px`,
        fontWeight: 'bold',
        pointerEvents: 'none',
        userSelect: 'none'
      }}
    >
      {nombre}
    </text>
  );
}
