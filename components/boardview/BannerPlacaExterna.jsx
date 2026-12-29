// components/boardview/BannerPlacaExterna.jsx
// Aviso fijo mientras se ve una Demo o un archivo CAD encima de la placa del modelo.
import React from 'react';
import { Eye, RotateCcw, Check } from 'lucide-react';

const btn = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  padding: '3px 10px',
  borderRadius: '5px',
  border: '1px solid #1f242d',
  backgroundColor: '#161920',
  color: '#f3f4f6',
  fontSize: '0.7rem',
  fontWeight: 600,
  cursor: 'pointer'
};

export default function BannerPlacaExterna({ nombre, puedeAdoptar, onVolver, onAdoptar }) {
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        flexWrap: 'wrap',
        padding: '5px 12px',
        backgroundColor: '#111317',
        borderBottom: '1px solid #1f242d',
        color: '#cbd5e1',
        fontSize: '0.72rem'
      }}
    >
      <Eye size={14} color="#f59e0b" />
      <span>
        Vista temporal: <strong style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace" }}>{nombre}</strong>. Tu placa sigue intacta.
      </span>
      <button type="button" onClick={onVolver} style={{ ...btn, marginLeft: 'auto' }}>
        <RotateCcw size={13} /> Volver a mi placa
      </button>
      {puedeAdoptar && (
        <button type="button" onClick={onAdoptar} style={btn} title="Reemplaza la placa de este sector por la que estás viendo">
          <Check size={13} /> Usar en este modelo
        </button>
      )}
    </div>
  );
}
