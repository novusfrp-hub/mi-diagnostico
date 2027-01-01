// components/boardview/AvisoFotoCambiada.jsx
// Tras cambiar la foto de una placa con piezas: permite comprobar que coincide o volver a la anterior.
import React from 'react';
import { Check, Image as ImageIcon, Undo2 } from 'lucide-react';

const btn = {
  display: 'inline-flex', alignItems: 'center', gap: '6px', height: '26px', padding: '0 10px', borderRadius: '6px',
  border: '1px solid #1f242d', backgroundColor: '#161920', color: '#cbd5e1', fontSize: '12px', fontWeight: 600, cursor: 'pointer'
};

export default function AvisoFotoCambiada({ cara, otraForma, onConservar, onVolver }) {
  return (
    <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', padding: '4px 12px', backgroundColor: '#111317', borderBottom: '1px solid #1f242d', color: '#cbd5e1', fontSize: '12px' }}>
      <ImageIcon size={14} color={otraForma ? '#f59e0b' : '#8b92a5'} />
      <span>
        {otraForma
          ? `La foto nueva de la Cara ${cara} tiene otra forma: las piezas pueden no coincidir. Revísalas antes de guardar.`
          : `Foto de la Cara ${cara} cambiada. Las piezas siguen en su sitio; comprueba que coinciden.`}
      </span>
      <button type="button" onClick={onConservar} style={{ ...btn, marginLeft: 'auto' }}><Check size={13} /> Conservar</button>
      {onVolver && <button type="button" onClick={onVolver} style={btn}><Undo2 size={13} /> Volver a la foto anterior</button>}
    </div>
  );
}
