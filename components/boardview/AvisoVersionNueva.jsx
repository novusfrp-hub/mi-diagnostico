// components/boardview/AvisoVersionNueva.jsx
// Otra computadora guardó este modelo después de abrirlo aquí: se elige cuál conservar antes de escribir nada.
import React, { useEffect, useMemo, useRef } from 'react';
import { CloudDownload, Replace } from 'lucide-react';
import { Boton, EstilosBase, T } from '../ui/piezas';
import { rehidratarImagenesModelo } from '../../lib/storageHelper';
import { padsDistintos, resumenModelo } from '../../utils/versionModelo';

const celda = { padding: '4px 0' };

export default function AvisoVersionNueva({ mio, enLinea, elegir }) {
  const raizRef = useRef(null);
  useEffect(() => { raizRef.current?.focus(); }, []);
  const aqui = useMemo(() => resumenModelo(rehidratarImagenesModelo(mio)), [mio]);
  const alla = useMemo(() => resumenModelo(rehidratarImagenesModelo(enLinea)), [enLinea]);

  // Los atajos del visor no deben actuar debajo de esta ventana
  useEffect(() => {
    const tecla = (e) => {
      e.stopImmediatePropagation();
      if (e.key === 'Escape') elegir(null);
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [elegir]);

  const fecha = enLinea.versionGuardada?.fecha;
  const filas = [['Piezas en la placa', alla.piezas, aqui.piezas], ['Pads con valor sano', alla.sanos.size, aqui.sanos.size]];
  const distintos = padsDistintos(alla, aqui);
  return (
    <div className="no-print" style={{ position: 'fixed', inset: 0, zIndex: 4950, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backgroundColor: 'rgba(0,0,0,0.6)' }}>
      <div
        ref={raizRef}
        className="bv-raiz interactive-handle"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="version-titulo"
        aria-describedby="version-texto"
        tabIndex={-1}
        style={{ width: '520px', maxWidth: '100%', padding: '16px', backgroundColor: T.panel, border: `1px solid ${T.borde}`, borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.6)', outline: 'none', fontFamily: T.ui, fontSize: '12px', lineHeight: 1.45, color: T.texto }}
      >
        <EstilosBase />
        <h2 id="version-titulo" style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 600, color: T.valor }}>Otra computadora guardó este modelo</h2>
        <p id="version-texto" style={{ margin: '0 0 12px', color: T.suave }}>
          Lo guardó después de que lo abriste aquí{fecha ? ` (${new Date(fecha).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' })})` : ''}. Todavía no se ha cambiado nada. Solo puede quedar una de las dos versiones.
        </p>
        <table style={{ width: '100%', marginBottom: '8px', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ color: T.suave, fontSize: '11px', textAlign: 'right' }}>
              <th style={{ ...celda, fontWeight: 400, textAlign: 'left' }}>{[enLinea.marca, enLinea.nombre].filter(Boolean).join(' ')}</th>
              <th style={{ ...celda, fontWeight: 400 }}>En línea</th>
              <th style={{ ...celda, fontWeight: 400 }}>Aquí</th>
            </tr>
          </thead>
          <tbody>
            {filas.map(([nombre, a, b]) => (
              <tr key={nombre} style={{ borderTop: `1px solid ${T.borde}`, textAlign: 'right', fontFamily: T.mono }}>
                <td style={{ ...celda, textAlign: 'left', fontFamily: T.ui }}>{nombre}</td>
                <td style={celda}>{a}</td>
                <td style={celda}>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ margin: '0 0 16px', color: T.suave }}>
          {distintos === 0 ? 'Los valores sanos son iguales: cambia otra cosa del modelo.' : `El valor sano es distinto en ${distintos} ${distintos === 1 ? 'pad' : 'pads'}.`}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '8px' }}>
          <Boton etiqueta="Cerrar sin guardar ni perder lo de aquí" onClick={() => elegir(null)}>Decidir después</Boton>
          <Boton icono={CloudDownload} etiqueta="Se pierde lo que cambiaste aquí" onClick={() => elegir('otra')}>Usar la de en línea</Boton>
          <Boton icono={Replace} tono="borrar" etiqueta="Se pierde lo que guardó la otra computadora" onClick={() => elegir('mia')}>Reemplazar con la de aquí</Boton>
        </div>
      </div>
    </div>
  );
}
