// components/boardview/BannerPlacaExterna.jsx
// Aviso fijo mientras se ve una Demo, un archivo CAD o un plano PDF encima de la placa del modelo.
import React from 'react';
import { Eye, RotateCcw, Check, ChevronLeft, ChevronRight } from 'lucide-react';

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

export default function BannerPlacaExterna({ nombre, puedeAdoptar, onVolver, onAdoptar, pdf = null, ocupado = false, onCambiarPagina }) {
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
      {pdf && pdf.total > 1 && (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          {[[-1, 'Página anterior', ChevronLeft], [1, 'Página siguiente', ChevronRight]].map(([paso, titulo, Icono]) => {
            const destino = pdf.pagina + paso;
            const inactivo = ocupado || destino < 1 || destino > pdf.total;
            return (
              <button
                key={titulo}
                type="button"
                title={titulo}
                aria-label={titulo}
                disabled={inactivo}
                onClick={() => onCambiarPagina(destino)}
                style={{ ...btn, padding: '3px 5px', order: paso, opacity: inactivo ? 0.4 : 1 }}
              >
                <Icono size={13} />
              </button>
            );
          })}
          <span style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace" }}>Página {pdf.pagina}/{pdf.total}</span>
        </span>
      )}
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
