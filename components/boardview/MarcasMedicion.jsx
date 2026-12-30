// components/boardview/MarcasMedicion.jsx
// Dentro del SVG de la placa: dónde se apoya la punta fija (cruz) y qué pads hay que tocar (numerados).
import React from 'react';

const AZUL = '#60a5fa';

export default function MarcasMedicion({ comp, pads, referencia, cara, zoom }) {
  const u = 1 / zoom;
  const visible = (c) => c && (c.cara || 'A') === cara;
  return (
    <g style={{ pointerEvents: 'none' }}>
      {visible(comp) && pads.map((i, k) => {
        const pad = comp.pads[i];
        if (!pad) return null;
        const x = comp.x + pad.x_rel;
        const y = comp.y + pad.y_rel;
        const lado = Math.min(pad.w, pad.h);
        return (
          <g key={pad.id}>
            <rect x={x} y={y} width={pad.w} height={pad.h} fill="#162032" stroke={AZUL} strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <text x={x + pad.w / 2} y={y + pad.h / 2} textAnchor="middle" dominantBaseline="central" fill="#f3f4f6" style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", fontWeight: 600, fontSize: `${Math.min(lado * 0.85, 18 * u)}px` }}>{k + 1}</text>
          </g>
        );
      })}
      {visible(referencia?.comp) && (
        <g transform={`translate(${referencia.comp.x + referencia.pad.x_rel + referencia.pad.w / 2}, ${referencia.comp.y + referencia.pad.y_rel + referencia.pad.h / 2}) scale(${u})`}>
          <circle r="13" fill="none" stroke="#090a0c" strokeWidth="5" />
          <circle r="13" fill="none" stroke={AZUL} strokeWidth="2" />
          <path d="M-20 0H-5M5 0H20M0 -20V-5M0 5V20" stroke={AZUL} strokeWidth="2" />
          <text x="18" y="-14" fill={AZUL} stroke="#090a0c" strokeWidth="4" paintOrder="stroke" style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", fontWeight: 600, fontSize: '13px' }}>{referencia.comp.nombre}</text>
        </g>
      )}
    </g>
  );
}
