// components/boardview/ResultadosBusqueda.jsx
// Lista del buscador: primero las líneas que coinciden (al elegir una se ve entera en la placa) y después las piezas.
import React from 'react';
import { T } from '../ui/piezas';
import { lineasPendientes } from '../../utils/lineasPieza';

const fila = { display: 'block', width: '100%', padding: '6px 10px', textAlign: 'left', background: 'none', border: 'none', borderBottom: `1px solid ${T.borde}`, cursor: 'pointer', fontFamily: T.ui, fontSize: '11px', color: T.suave };
const recorte = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const nombre = { flex: 1, minWidth: 0, fontFamily: T.mono, fontSize: '12px', fontWeight: 600, color: T.valor, ...recorte };

export default function ResultadosBusqueda({ lineas, piezas, lugarDe, onLinea, onPieza, estilo }) {
  if (lineas.length + piezas.length === 0) return null;
  return (
    <div style={{ ...estilo, backgroundColor: T.panel, border: `1px solid ${T.borde}`, boxShadow: '0 8px 24px rgba(0,0,0,0.6)' }}>
      {lineas.map(({ red, puntos }) => (
        <button key={`linea_${red}`} type="button" style={fila} onClick={() => onLinea(red)}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={nombre}>{red}</span>
            <span>Línea · {puntos} {puntos === 1 ? 'punto' : 'puntos'}</span>
          </span>
        </button>
      ))}
      {piezas.map((c) => (
        <button key={c.id} type="button" style={fila} onClick={() => onPieza(c)}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={nombre}>{c.nombre}</span>
            <span>{c.tipo} · {lugarDe(c)}</span>
          </span>
          <span style={{ display: 'block', fontFamily: T.mono, ...recorte }}>
            {[...c.pads.map((p) => p.netName), ...lineasPendientes(c).map((p) => p.red)].filter((r) => r && r !== 'SIN_NET').slice(0, 12).join(' · ')}
          </span>
        </button>
      ))}
    </div>
  );
}
