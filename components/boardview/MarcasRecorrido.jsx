// components/boardview/MarcasRecorrido.jsx
// Número de orden sobre cada pad del recorrido, en la cara que se ve.
import React from 'react';

function MarcasRecorrido({ puntos, cara }) {
  return (
    <g style={{ pointerEvents: 'none' }}>
      {puntos.map(({ clave, comp, pad }, i) => {
        if ((comp.cara || 'A') !== cara) return null;
        const x = comp.x + pad.x_rel;
        const y = comp.y + pad.y_rel;
        const texto = String(i + 1);
        const letra = Math.min(pad.h * 0.8, (pad.w * 0.9) / (texto.length * 0.58), 14);
        return (
          <g key={clave} data-recorrido={texto}>
            <rect x={x} y={y} width={pad.w} height={pad.h} rx={Math.min(pad.w, pad.h) * 0.15} fill="#162032" stroke="#93c5fd" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <text x={x + pad.w / 2} y={y + pad.h / 2 + letra * 0.35} textAnchor="middle" fill="#f3f4f6" style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", fontSize: `${letra}px`, fontWeight: 'bold', userSelect: 'none' }}>{texto}</text>
          </g>
        );
      })}
    </g>
  );
}

export default React.memo(MarcasRecorrido);
