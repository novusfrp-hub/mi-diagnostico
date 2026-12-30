// components/boardview/BannerPlacaExterna.jsx
// Aviso fijo mientras se ve una Demo, un archivo CAD o un plano PDF encima de la placa del modelo.
import React from 'react';
import { Eye, RotateCcw, Check } from 'lucide-react';

const btn = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  padding: '3px 10px',
  borderRadius: '5px',
  borderWidth: '1px',
  borderStyle: 'solid',
  borderColor: '#1f242d',
  backgroundColor: '#161920',
  color: '#f3f4f6',
  fontSize: '0.7rem',
  fontWeight: 600,
  cursor: 'pointer'
};

const ELEGIDO = { cursor: 'default', backgroundColor: '#162032', borderColor: '#2b4c7e', color: '#93c5fd' };

export default function BannerPlacaExterna({ nombre, puedeAdoptar, onVolver, onAdoptar, pdf = null, ocupado = false, puedeVerTodas = false, viendoTodas = false, onCambiarPlano, onAlternarUnion }) {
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
        Vista temporal: <strong title={nombre} style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", display: 'inline-block', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'bottom' }}>{nombre}</strong>. Tu placa sigue intacta.
      </span>
      {pdf && (
        <span role="group" aria-label="Planos encontrados en el PDF" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
          <span style={{ color: '#8b92a5' }}>
            {pdf.total} {pdf.total === 1 ? 'página' : 'páginas'}
          </span>
          {puedeVerTodas && (
            <button
              type="button"
              aria-pressed={viendoTodas}
              disabled={ocupado || viendoTodas}
              onClick={() => onCambiarPlano(null)}
              title="Ver todas las placas a la vez"
              style={{ ...btn, padding: '3px 8px', ...(viendoTodas ? ELEGIDO : {}) }}
            >
              Todas
            </button>
          )}
          {pdf.partes.map(({ id, titulo, placa }) => {
            const actual = id === pdf.activa && !viendoTodas;
            const piezas = placa.componentes.length;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={actual}
                disabled={ocupado || actual}
                onClick={() => onCambiarPlano(id)}
                title={`Ver ${titulo} (${piezas} piezas)`}
                style={{
                  ...btn,
                  padding: '3px 8px',
                  cursor: actual ? 'default' : 'pointer',
                  ...(actual ? ELEGIDO : {})
                }}
              >
                {titulo} · {piezas}
              </button>
            );
          })}
          {pdf.unidas !== null && (
            <button
              type="button"
              disabled={ocupado}
              onClick={onAlternarUnion}
              style={{ ...btn, padding: '3px 8px', color: '#cbd5e1' }}
              title={pdf.unidas ? 'Las páginas se unieron porque sus contornos encajan. Pulsa para verlas por separado' : 'Unir como una sola placa las páginas cuyos contornos encajan'}
            >
              {pdf.unidas ? 'Ver por páginas' : 'Unir caras'}
            </button>
          )}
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
