// components/boardview/TooltipPad.jsx
// Ficha que aparece al pasar el ratón por un pad en Modo Consulta 2D.
// Sigue al cursor escribiendo su posición en el nodo, sin redibujar la placa en cada mousemove.

import React, { useLayoutEffect, useRef } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { etiquetaPad } from '../../utils/boardviewNetUtils';
import { evaluarPad } from '../../utils/estadoMedicion';

const MONO = "Consolas, 'JetBrains Mono', monospace";
const ESCALAS = [
  { id: 'diodo', label: 'Diodo', sano: 'valorSanoDiodo', actual: 'valorActualDiodo' },
  { id: 'voltio', label: 'Voltaje', sano: 'valorSanoVoltio', actual: 'valorActualVoltio' },
  { id: 'ua', label: 'µA', sano: 'valorSanoUa', actual: 'valorActualUa' },
  { id: 'ohmio', label: 'Ohmios', sano: 'valorSanoOhmio', actual: 'valorActualOhmio' }
];

const INVERTIDO = { id: 'diodoInv', label: 'Diodo invertido', sano: 'valorSanoDiodoInv', actual: 'valorActualDiodoInv' };
const NEUTRO = '#8b92a5';
const SANO = '#34d399';

const hay = (v) => Boolean(v) && v !== '---';

function estadoDelPad(pad, escala) {
  if (pad.tipo === 'GND') return { texto: 'Tierra', color: NEUTRO };
  if (pad.tipo === 'NC') return { texto: 'No conectado', color: NEUTRO };
  const medido = evaluarPad(pad, escala);
  if (medido) return medido;
  const conSano = hay(pad[ESCALAS.find((e) => e.id === escala)?.sano]) || (escala === 'diodo' && hay(pad[INVERTIDO.sano]));
  return conSano ? { texto: 'Valor sano guardado', color: SANO } : { texto: 'Sin medir', color: NEUTRO };
}

export default function TooltipPad({ comp, pad, familia, escala, padsEnLinea, cursorRef, contenedorRef }) {
  const nodoRef = useRef(null);

  useLayoutEffect(() => {
    const contenedor = contenedorRef.current;
    if (!contenedor) return undefined;
    const ubicar = (cx, cy) => {
      const nodo = nodoRef.current;
      if (!nodo) return;
      const caja = contenedor.getBoundingClientRect();
      const px = cx - caja.left;
      const py = cy - caja.top;
      const x = px + 16 + nodo.offsetWidth > caja.width - 12 ? px - nodo.offsetWidth - 16 : px + 16;
      const y = py + 16 + nodo.offsetHeight > caja.height - 36 ? py - nodo.offsetHeight - 16 : py + 16;
      nodo.style.transform = `translate(${Math.max(8, x)}px, ${Math.max(8, y)}px)`;
    };
    const mover = (e) => ubicar(e.clientX, e.clientY);
    ubicar(cursorRef.current.x, cursorRef.current.y);
    contenedor.addEventListener('mousemove', mover);
    return () => contenedor.removeEventListener('mousemove', mover);
  }, [comp, pad, contenedorRef, cursorRef]);

  const estado = estadoDelPad(pad, escala);
  // La invertida va primero y se nombra completa: con la normal en OL, es la que trae el valor
  const conValores = [INVERTIDO, ...ESCALAS].filter((e) => hay(pad[e.sano]) || hay(pad[e.actual]));
  const conInvertida = conValores[0] === INVERTIDO;
  const conActual = conValores.some((e) => hay(pad[e.actual]));

  return (
    <div
      ref={nodoRef}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: '230px',
        boxSizing: 'border-box',
        padding: '8px 10px',
        pointerEvents: 'none',
        zIndex: 70,
        backgroundColor: '#111317',
        border: '1px solid #1f242d',
        borderRadius: '6px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        fontSize: '12px',
        lineHeight: 1.4,
        color: '#e5e7eb'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
        <span style={{ fontFamily: MONO, fontSize: '13px', fontWeight: 600, color: '#f3f4f6', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {comp.nombre}.{etiquetaPad(pad)}
        </span>
        <span style={{ fontSize: '11px', color: '#8b92a5', whiteSpace: 'nowrap' }}>{String(comp.tipo).replace(/_/g, ' ')}</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: familia.color, flexShrink: 0 }} />
        <span style={{ fontFamily: MONO, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pad.netName || 'NC'}</span>
        {padsEnLinea > 1 && <span style={{ marginLeft: 'auto', fontSize: '11px', color: '#8b92a5', whiteSpace: 'nowrap' }}>{padsEnLinea} pads</span>}
      </div>
      <div style={{ fontSize: '11px', color: '#8b92a5', paddingLeft: '14px' }}>{familia.label}</div>

      <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px solid #1f242d', color: estado.color, fontWeight: 600 }}>
        {estado.texto}
      </div>

      {conValores.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: conActual ? '1fr auto auto' : '1fr auto', columnGap: '14px', rowGap: '2px', marginTop: '4px' }}>
          <span />
          <span style={{ fontSize: '11px', color: '#8b92a5', textAlign: 'right' }}>Sano</span>
          {conActual && <span style={{ fontSize: '11px', color: '#8b92a5', textAlign: 'right' }}>Medido</span>}
          {conValores.map((e) => (
            <React.Fragment key={e.id}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap', fontWeight: e === INVERTIDO ? 600 : 400, color: e.id === escala || (e === INVERTIDO && escala === 'diodo') ? '#93c5fd' : '#cbd5e1' }}>
                {e === INVERTIDO && <ArrowLeftRight size={12} aria-hidden="true" />}
                {e.id === 'diodo' && conInvertida ? 'Diodo normal' : e.label}
              </span>
              <span style={{ fontFamily: MONO, textAlign: 'right', fontWeight: e === INVERTIDO ? 600 : 400 }}>{pad[e.sano] || '---'}</span>
              {conActual && <span style={{ fontFamily: MONO, textAlign: 'right', fontWeight: e === INVERTIDO ? 600 : 400 }}>{pad[e.actual] || '---'}</span>}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
