// components/boardview/LineaSegunEsquema.jsx
// Modo Estudio, bajo el nombre de la línea de un pad: dice qué línea le da el esquema y avisa si el nombre escrito no existe.

import React from 'react';
import { AlertTriangle, Check, FileText } from 'lucide-react';
import { esRedPropagable, normalizarNetName } from '../../utils/boardviewNetUtils';

const MONO = "Consolas, 'JetBrains Mono', monospace";
const boton = {
  display: 'inline-flex', alignItems: 'center', gap: '5px', height: '24px', padding: '0 8px', maxWidth: '100%',
  border: '1px solid #1f242d', borderRadius: '6px', backgroundColor: '#161920', color: '#cbd5e1',
  fontSize: '11px', fontWeight: 600, cursor: 'pointer'
};
const nombre = { fontFamily: MONO, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

// `lectura`: { num, red, redes } que da el esquema abierto a este pad, o null. `existe`: true, false o null si no se puede saber.
export default function LineaSegunEsquema({ pieza, linea, lectura, existe, onUsar, onVerEsquema }) {
  const actual = normalizarNetName(linea);
  const conNombre = esRedPropagable(actual);
  const exacta = lectura?.red || null;
  const suelto = Boolean(lectura?.num && !exacta); // el esquema dibuja el pin sin ninguna línea
  const redes = suelto ? [] : lectura?.redes || [];
  const coincide = exacta ? exacta === actual : redes.includes(actual);
  const aviso = conNombre && !coincide && existe === false;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px', fontSize: '11px', color: '#8b92a5' }}>
      {exacta && (coincide ? (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#34d399' }}><Check size={12} /> Coincide con el pin {lectura.num} del esquema</span>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span>Pin {lectura.num} en el esquema:</span>
          <button type="button" style={boton} onClick={() => onUsar(exacta)} title={`Poner ${exacta} a este pad`}>Usar <span style={nombre}>{exacta}</span></button>
        </div>
      ))}
      {suelto && <span>El esquema deja sin conectar el pin {lectura.num}.</span>}
      {!exacta && coincide && (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#34d399' }}><Check size={12} /> {pieza} tiene esta línea en el esquema</span>
      )}
      {!exacta && !coincide && redes.length > 0 && (
        <>
          <span>El esquema no dice qué pin es este pad. Líneas de {pieza}:</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxHeight: '110px', overflowY: 'auto' }}>
            {redes.map((red) => (
              <button key={red} type="button" style={boton} onClick={() => onUsar(red)} title={`Poner ${red} a este pad`}><span style={nombre}>{red}</span></button>
            ))}
          </div>
        </>
      )}
      {aviso && (
        <span role="status" style={{ display: 'flex', alignItems: 'flex-start', gap: '5px', color: '#f59e0b' }}>
          <AlertTriangle size={12} style={{ flexShrink: 0, marginTop: '1px' }} /> Este nombre no aparece en el esquema ni en otro pad de la placa.
        </span>
      )}
      {onVerEsquema && (
        <button type="button" style={{ ...boton, alignSelf: 'flex-start' }} onClick={onVerEsquema}><FileText size={12} /> Ver su línea en el esquema</button>
      )}
    </div>
  );
}
