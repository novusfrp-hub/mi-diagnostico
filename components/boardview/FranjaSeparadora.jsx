// components/boardview/FranjaSeparadora.jsx
// Anillo que separa dos placas montadas (INP...). Solo se dibuja: no tapa los clics de las piezas que rodea.
import React from 'react';

export default function FranjaSeparadora({ franja, cara }) {
  if (!franja || franja.cara !== cara || !(franja.puntos?.length > 3)) return null;
  const arriba = franja.puntos.reduce((a, p) => (p.y < a.y ? p : a));
  return (
    <g data-franja style={{ pointerEvents: 'none' }}>
      <path
        d={`M${franja.puntos.map((p) => `${p.x},${p.y}`).join('L')}Z`}
        fill="#3a3528"
        fillRule="evenodd"
        fillOpacity="0.75"
        stroke="#8a7446"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <text
        x={arriba.x}
        y={arriba.y + 58}
        fill="#cbb98a"
        style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", fontSize: '40px', fontWeight: 'bold', userSelect: 'none' }}
      >
        {franja.nombre}
      </text>
    </g>
  );
}
