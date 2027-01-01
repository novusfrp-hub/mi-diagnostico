// components/boardview/CarasVecinas.jsx
// Caras de la placa que no están activas, dibujadas junto a la activa en 2D. Se pulsan para pasar a ellas.
// Los pads van agrupados por color en pocos trazos: cientos de piezas sin frenar el arrastre ni el zoom.
import React, { memo, useMemo, useRef } from 'react';
import EtiquetaPieza from './EtiquetaPieza';
import FranjaSeparadora from './FranjaSeparadora';
import AgujerosPlaca from './AgujerosPlaca';
import MarcosPorConfirmar from './MarcosPorConfirmar';
import { pasoEntreCaras, piezaEn } from '../../utils/disposicionCaras';
import { esRedPropagable, normalizarNetName } from '../../utils/boardviewNetUtils';

const FUENTE = "Consolas, 'JetBrains Mono', monospace";

const caja = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
const ovalo = (x, y, w, h) => `M${x} ${y + h / 2}a${w / 2} ${h / 2} 0 1 0 ${w} 0a${w / 2} ${h / 2} 0 1 0 ${-w} 0z`;
const trazoPad = (c, p, margen = 0) => (p.forma === 'circle' || c.tipo === 'TestPoint' ? ovalo : caja)(
  c.x + p.x_rel - margen, c.y + p.y_rel - margen, p.w + margen * 2, p.h + margen * 2
);
const conCuerpo = (c) => c.tipo === 'IC' || c.tipo === 'Conector';
const transformar = ({ k, dx, dy }) => `translate(${dx}, ${dy}) scale(${k})`;

export function TituloCara({ cara, activa = false }) {
  return (
    <text
      x={cara.caja.x}
      y={cara.caja.y - (cara.hueco * 0.22) / cara.k}
      fill={activa ? '#93c5fd' : '#8b92a5'}
      style={{ fontFamily: FUENTE, fontSize: `${(cara.hueco * 0.34) / cara.k}px`, fontWeight: 600, pointerEvents: 'none', userSelect: 'none' }}
    >
      {cara.titulo}
    </text>
  );
}

const PadsCara = memo(function PadsCara({ componentes, colorDePad, redActiva, borde }) {
  const { porColor, deLaRed } = useMemo(() => {
    const colores = new Map();
    let red = '';
    componentes.forEach((c) => c.pads.forEach((p) => {
      const color = colorDePad(p, c.id);
      colores.set(color, (colores.get(color) || '') + trazoPad(c, p));
      if (redActiva && normalizarNetName(p.netName) === redActiva) red += trazoPad(c, p, 1.5);
    }));
    return { porColor: [...colores], deLaRed: red };
  }, [componentes, colorDePad, redActiva]);
  return (
    <>
      {porColor.map(([color, d]) => (
        <path key={color} d={d} fill={color} stroke={borde ? '#000000' : 'none'} strokeWidth="1" vectorEffect="non-scaling-stroke" />
      ))}
      {deLaRed && <path d={deLaRed} fill="none" stroke="#ef4444" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />}
    </>
  );
});

const CuerposCara = memo(function CuerposCara({ componentes, solido }) {
  const d = useMemo(() => componentes.filter((c) => conCuerpo(c) && (solido ? c.tipo === 'IC' : true)).map((c) => caja(c.x, c.y, c.w, c.h)).join(''), [componentes, solido]);
  return d ? (
    <path d={d} fill={solido ? '#161920' : 'rgba(20, 23, 30, 0.45)'} stroke="#64748b" strokeWidth="1" vectorEffect="non-scaling-stroke" />
  ) : null;
});

const NombresCara = memo(function NombresCara({ componentes, detalle }) {
  return componentes.filter((c) => conCuerpo(c) || detalle).map((c) => {
    const grande = conCuerpo(c);
    return (
      <EtiquetaPieza
        key={c.id}
        x={c.x} y={c.y} w={c.w} h={c.h}
        texto={c.nombre}
        color={grande ? '#e5e7eb' : (c.tipo === 'TestPoint' ? '#111317' : '#ffffff')}
        max={grande ? Math.min(36, Math.min(c.w, c.h) * 0.3) : 8}
      />
    );
  });
});

const CaraVecina = memo(function CaraVecina({ cara, k, dx, dy, bloqueada, dibujando, verFoto, colorPlaca, nombres, detalle, vistaIC, colorDePad, redActiva, onElegir }) {
  const inicioRef = useRef(null);
  const verImagen = Boolean(cara.foto) && verFoto;

  const elegir = (e) => {
    const inicio = inicioRef.current;
    inicioRef.current = null;
    if (!inicio || Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 4) return; // era un arrastre de la vista
    const matriz = e.currentTarget.getScreenCTM();
    if (!matriz) return;
    const punto = new DOMPoint(e.clientX, e.clientY).matrixTransform(matriz.inverse());
    onElegir(cara.id, piezaEn(cara.componentes, punto.x, punto.y, 3 / Math.abs(matriz.a)));
  };

  return (
    <g
      data-cara-vecina={cara.id}
      transform={transformar({ k, dx, dy })}
      style={{ cursor: 'pointer', pointerEvents: bloqueada ? 'none' : 'auto' }}
      onMouseDown={(e) => {
        inicioRef.current = e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
        if (dibujando && e.button === 0) e.stopPropagation(); // primero se pasa a esta cara; después se dibuja en ella
      }}
      onClick={elegir}
    >
      <rect x={cara.caja.x} y={cara.caja.y} width={cara.caja.w} height={cara.caja.h} fill="transparent" />
      <g style={{ pointerEvents: 'none' }}>
        {verImagen && <image href={cara.foto.url} x="0" y="0" width={cara.foto.w} height={cara.foto.h} preserveAspectRatio="none" />}
        {!verImagen && (cara.contorno.length > 2 ? (
          <polygon points={cara.contorno.map((p) => `${p.x},${p.y}`).join(' ')} fill={colorPlaca} stroke="#a38452" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        ) : (
          <rect x={cara.caja.x} y={cara.caja.y} width={cara.caja.w} height={cara.caja.h} rx="6" fill={colorPlaca} stroke="#a38452" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        ))}
        {!verImagen && <AgujerosPlaca ensamble={cara.ensamble} cara={cara.cara} />}
        <FranjaSeparadora franja={cara.franja} cara={cara.cara} />
        {vistaIC !== 'solido' && <CuerposCara componentes={cara.componentes} />}
        <PadsCara componentes={cara.componentes} colorDePad={colorDePad} redActiva={redActiva} borde={detalle} />
        <MarcosPorConfirmar componentes={cara.componentes} red={redActiva} />
        {vistaIC === 'solido' && <CuerposCara componentes={cara.componentes} solido />}
        {nombres && <NombresCara componentes={cara.componentes} detalle={detalle} />}
        <TituloCara cara={cara} />
      </g>
    </g>
  );
});

export default function CarasVecinas({ caras, activa, detalle, ...comunes }) {
  return caras.filter((c) => c !== activa).map((c) => {
    const { k, dx, dy } = pasoEntreCaras(c, activa);
    return <CaraVecina key={c.id} cara={c} k={k} dx={dx} dy={dy} detalle={detalle} {...comunes} />;
  });
}

/** Une la línea elegida con sus puntos en las otras caras, por el par más cercano. */
export const SaltosEntreCaras = memo(function SaltosEntreCaras({ caras, activa, red, color }) {
  const saltos = useMemo(() => {
    if (!esRedPropagable(red)) return [];
    const norma = normalizarNetName(red);
    const puntos = (cara) => {
      const { k, dx, dy } = pasoEntreCaras(cara, activa);
      return cara.componentes.flatMap((c) => c.pads
        .filter((p) => normalizarNetName(p.netName) === norma)
        .map((p) => ({ x: (c.x + p.x_rel + p.w / 2) * k + dx, y: (c.y + p.y_rel + p.h / 2) * k + dy })));
    };
    const propios = puntos(activa);
    return caras.filter((c) => c !== activa).map((c) => {
      let mejor = null;
      puntos(c).forEach((b) => propios.forEach((a) => {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (!mejor || d < mejor.d) mejor = { id: c.id, a, b, d };
      }));
      return mejor;
    }).filter(Boolean);
  }, [caras, activa, red]);
  return saltos.map(({ id, a, b }) => (
    <g key={id} data-salto={id} style={{ pointerEvents: 'none' }}>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#05070d" strokeWidth="4" vectorEffect="non-scaling-stroke" />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth="1.8" strokeDasharray="7 4" vectorEffect="non-scaling-stroke" />
    </g>
  ));
});
