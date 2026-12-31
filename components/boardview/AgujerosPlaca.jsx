// components/boardview/AgujerosPlaca.jsx
// Agujeros de la placa: redondos (tornillos) y con forma (cámara). Los trae el plano o se dibujan a mano en Estudio.
// Se guardan vistos desde la Cara A. Sobre una foto (`soloBorde`) solo se marca su borde.
import React from 'react';

export default function AgujerosPlaca({ ensamble, cara, soloBorde = false }) {
  const { agujeros = [], huecos = [] } = ensamble || {};
  if (agujeros.length + huecos.length === 0) return null;
  const eje = cara === 'B' ? (ensamble.ejeB || 0) : 0;
  const x = (v) => (eje ? eje - v : v);
  const aspecto = {
    fill: soloBorde ? 'none' : '#090a0c',
    stroke: '#a38452',
    strokeWidth: soloBorde ? 1.2 : 1,
    vectorEffect: 'non-scaling-stroke',
    ...(soloBorde ? { strokeDasharray: '6 4' } : {})
  };
  return (
    <g data-agujeros style={{ pointerEvents: 'none' }}>
      {huecos.map(({ puntos }, i) => <polygon key={`h${i}`} points={puntos.map((p) => `${x(p.x)},${p.y}`).join(' ')} {...aspecto} />)}
      {agujeros.map((a) => <circle key={`${a.x},${a.y}`} cx={x(a.x)} cy={a.y} r={a.d / 2} {...aspecto} />)}
    </g>
  );
}
