// components/boardview/AgujerosPlaca.jsx
// Agujeros de la placa que traía el plano. Se guardan vistos desde la Cara A.
import React from 'react';

export default function AgujerosPlaca({ ensamble, cara }) {
  const lista = ensamble?.agujeros;
  if (!lista?.length) return null;
  const eje = cara === 'B' ? (ensamble.ejeB || 0) : 0;
  return (
    <g data-agujeros style={{ pointerEvents: 'none' }}>
      {lista.map(({ x, y, d }) => (
        <circle key={`${x},${y}`} cx={eje ? eje - x : x} cy={y} r={d / 2} fill="#090a0c" stroke="#a38452" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  );
}
