// components/boardview/MedicionInvertida.jsx
// Segunda lectura opcional de un pad, en diodo y con las puntas al revés.
// Hace falta en líneas (por ejemplo, las negativas de imagen) que dan OL en un sentido y un valor en el otro.

import React from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { hayMedicion } from '../../utils/estadoMedicion';
import CampoValor from './CampoValor';

const MONO = "Consolas, 'JetBrains Mono', monospace";
const caja = {
  width: '100%',
  height: '26px',
  boxSizing: 'border-box',
  padding: '0 8px',
  backgroundColor: '#161920',
  border: '1px solid #1f242d',
  borderRadius: '6px',
  color: '#f3f4f6',
  fontFamily: MONO,
  fontSize: '12px',
  textAlign: 'center'
};
const destino = { border: '1px solid #3b82f6', height: '32px', fontSize: '15px', fontWeight: 600 }; // aquí irá la próxima lectura
const rotulo = { fontSize: '11px', color: '#8b92a5', display: 'block', marginBottom: '4px' };

export default function MedicionInvertida({ pad, activa, onAlternar, enEstudio, onCambiarSano, onCambiarActual, onInvalido }) {
  const sano = pad.valorSanoDiodoInv;
  const actual = pad.valorActualDiodoInv;
  const abierta = activa || hayMedicion(sano) || hayMedicion(actual);
  const estiloCampo = activa ? { ...caja, ...destino } : caja;
  return (
    <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #1f242d' }}>
      <button
        type="button"
        aria-pressed={activa}
        onClick={onAlternar}
        title="Lo próximo que grabes en este pad queda como lectura con las puntas al revés (I)"
        style={{
          width: '100%',
          height: '26px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          borderRadius: '6px',
          border: `1px solid ${activa ? '#2b4c7e' : '#1f242d'}`,
          backgroundColor: activa ? '#162032' : '#161920',
          color: activa ? '#93c5fd' : '#cbd5e1',
          fontSize: '12px',
          fontWeight: 600,
          cursor: 'pointer'
        }}
      >
        <ArrowLeftRight size={13} /> {activa ? 'Midiendo con puntas invertidas' : 'Invertir puntas'}
      </button>
      {abierta && (
        <div style={{ display: 'grid', gridTemplateColumns: enEstudio ? '1fr' : '1fr 1fr', gap: '8px', marginTop: '8px' }}>
          <div>
            <span style={rotulo}>{enEstudio ? 'Valor sano invertido (V)' : 'Sano invertido (V)'}</span>
            {enEstudio
              ? <CampoValor key={pad.id} style={estiloCampo} valor={sano} onInvalido={onInvalido} onCambiar={onCambiarSano} titulo="Valor sano con las puntas invertidas" />
              : <div style={{ ...caja, height: activa ? '32px' : '26px', lineHeight: activa ? '30px' : '24px', color: '#34d399' }}>{hayMedicion(sano) ? sano : '---'}</div>}
          </div>
          {!enEstudio && (
            <div>
              <span style={rotulo}>Medición invertida</span>
              <CampoValor key={pad.id} style={estiloCampo} valor={actual} onInvalido={onInvalido} onCambiar={onCambiarActual} titulo="Medición de prueba con las puntas invertidas" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
