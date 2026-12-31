// components/boardview/LineasDePieza.jsx
// Líneas que el esquema da a una pieza y todavía no están en ninguno de sus pads. Al pulsar una se resalta en la placa.
import React from 'react';
import { T } from '../ui/piezas';
import { esRedPropagable, normalizarNetName } from '../../utils/boardviewNetUtils';
import { lineasPendientes } from '../../utils/lineasPieza';

const porPin = (a, b) => a.num.localeCompare(b.num, 'es', { numeric: true });

export default function LineasDePieza({ comp, activa, onElegir }) {
  const lineas = [...lineasPendientes(comp)].sort(porPin);
  if (lineas.length === 0) return null;
  const norma = normalizarNetName(activa || '');
  const dos = comp.pads.length === 2 && lineas.length <= 2;
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontFamily: T.ui, fontSize: '12px', color: T.texto }}>
      <h4 style={{ margin: 0, fontSize: '12px', fontWeight: 600, color: T.suave }}>Líneas según el esquema</h4>
      <div style={{ maxHeight: '240px', overflowY: 'auto', border: `1px solid ${T.borde}`, borderRadius: '6px' }}>
        {lineas.map(({ num, red }, i) => {
          const elegible = esRedPropagable(red);
          const esActiva = elegible && normalizarNetName(red) === norma;
          return (
            <button
              key={`${num}_${i}`}
              type="button"
              disabled={!elegible}
              aria-pressed={esActiva}
              title={elegible ? `Resaltar ${red} en la placa` : undefined}
              onClick={() => onElegir(red)}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px', width: '100%', minHeight: '26px', padding: '4px 8px', textAlign: 'left',
                border: 'none', borderTop: i > 0 ? `1px solid ${T.borde}` : 'none', backgroundColor: esActiva ? '#2a1215' : T.control,
                color: elegible ? T.valor : T.suave, fontFamily: T.mono, fontSize: '12px', cursor: elegible ? 'pointer' : 'default'
              }}
            >
              {num && <span style={{ minWidth: '28px', color: T.suave }}>{num}</span>}
              <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{red}</span>
            </button>
          );
        })}
      </div>
      <p style={{ margin: 0, fontSize: '11px', lineHeight: 1.45, color: T.suave }}>
        {comp.pads.length === 0
          ? 'El número es el pin del esquema. El plano no muestra los pads de esta pieza.'
          : dos ? 'Falta confirmar con el multímetro qué lado lleva cada una.' : 'Falta confirmar en qué pad va cada una.'}
      </p>
    </section>
  );
}
