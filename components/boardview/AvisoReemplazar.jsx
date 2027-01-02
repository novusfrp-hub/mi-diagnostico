// components/boardview/AvisoReemplazar.jsx
// Pide permiso antes de que una placa nueva ocupe el sitio de otra ya creada. `sectores`: [{ sector, antes, ahora }]
import React, { useEffect, useRef } from 'react';
import { Replace } from 'lucide-react';
import { Boton, EstilosBase, T } from '../ui/piezas';

export default function AvisoReemplazar({ nombre, sectores, onAceptar, onCancelar }) {
  const raizRef = useRef(null);
  useEffect(() => { raizRef.current?.focus(); }, []);

  // Los atajos del visor no deben actuar debajo de esta ventana
  useEffect(() => {
    const tecla = (e) => {
      e.stopImmediatePropagation();
      if (e.key === 'Escape') onCancelar();
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [onCancelar]);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 4900, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backgroundColor: 'rgba(0,0,0,0.6)' }}>
      <div
        ref={raizRef}
        className="bv-raiz interactive-handle"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="reemplazar-titulo"
        aria-describedby="reemplazar-texto"
        tabIndex={-1}
        style={{ width: '440px', maxWidth: '100%', padding: '16px', backgroundColor: T.panel, border: `1px solid ${T.borde}`, borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.6)', outline: 'none', fontFamily: T.ui, fontSize: '12px', lineHeight: 1.45, color: T.texto }}
      >
        <EstilosBase />
        <h2 id="reemplazar-titulo" style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 600, color: T.valor }}>¿Reemplazar la placa?</h2>
        <p title={nombre} style={{ margin: '0 0 12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: T.mono }}>{nombre}</p>
        <table style={{ width: '100%', marginBottom: '12px', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ color: T.suave, fontSize: '11px', textAlign: 'right' }}>
              <th style={{ padding: '4px 0', fontWeight: 400, textAlign: 'left' }}>Sector</th>
              <th style={{ padding: '4px 0', fontWeight: 400 }}>Piezas ahora</th>
              <th style={{ padding: '4px 0', fontWeight: 400 }}>Piezas nuevas</th>
            </tr>
          </thead>
          <tbody>
            {sectores.map(({ sector, antes, ahora }) => (
              <tr key={sector} style={{ borderTop: `1px solid ${T.borde}`, textAlign: 'right', fontFamily: T.mono }}>
                <td style={{ padding: '4px 0', textAlign: 'left', fontFamily: T.ui }}>{sector}</td>
                <td style={{ padding: '4px 0' }}>{antes}</td>
                <td style={{ padding: '4px 0' }}>{ahora}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p id="reemplazar-texto" style={{ margin: '0 0 16px', color: T.suave }}>Se pierden las piezas, mediciones, recorridos, pistas y secuencias que tienen ahora esos sectores.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '8px' }}>
          <Boton onClick={onCancelar}>Cancelar</Boton>
          <Boton icono={Replace} tono="primario" onClick={onAceptar}>Reemplazar</Boton>
        </div>
      </div>
    </div>
  );
}
