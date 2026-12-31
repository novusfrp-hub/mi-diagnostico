// components/boardview/BarraSeleccionMultiple.jsx
// Acciones de la selección múltiple. Solo aparece en Modo Estudio con algo seleccionado con Ctrl.

import React from 'react';
import { Copy, Tag, Trash2, X } from 'lucide-react';
import SelectorTipoLinea from '../SelectorTipoLinea';

const boton = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  height: '26px',
  padding: '0 9px',
  borderRadius: '6px',
  border: '1px solid #1f242d',
  backgroundColor: '#161920',
  color: '#cbd5e1',
  fontSize: '12px',
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap'
};

export default function BarraSeleccionMultiple({
  cantidad,
  soloLinea, // pads sueltos: no se clonan ni se eliminan
  padsLinea, // cuántos pads recibirían la línea
  lineaSugerida,
  botonLineaRef,
  colorDeRed,
  tiposCustom,
  nombresReales,
  onAgregarTipo,
  onAsignarLinea,
  colocando,
  puedeRepetir,
  confirmando,
  lecturaRef,
  elevada,
  onClonar,
  onPedirEliminar,
  onEliminar,
  onCancelarEliminar,
  onCancelarColocar,
  onLimpiar
}) {
  return (
    <div
      className="interactive-handle"
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        bottom: elevada ? '70px' : '18px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 60,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 6px 4px 10px',
        backgroundColor: '#111317',
        border: '1px solid #1f242d',
        borderRadius: '8px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        fontSize: '12px',
        color: '#e5e7eb',
        whiteSpace: 'nowrap'
      }}
    >
      {colocando ? (
        <>
          <span key="lectura" ref={lecturaRef} style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", minWidth: '150px', whiteSpace: 'pre' }} />
          <span style={{ color: '#8b92a5' }}>
            Clic para colocar. Shift: recto.{puedeRepetir ? ' Enter: misma distancia que antes.' : ''}
          </span>
          <button type="button" style={boton} onClick={onCancelarColocar}>Cancelar</button>
        </>
      ) : confirmando ? (
        <>
          <span key="pregunta">¿Eliminar {cantidad} {cantidad === 1 ? 'elemento' : 'elementos'}?</span>
          <button type="button" style={{ ...boton, color: '#f87171' }} onClick={onEliminar}><Trash2 size={13} /> Eliminar</button>
          <button type="button" style={boton} onClick={onCancelarEliminar}>Cancelar</button>
        </>
      ) : (
        <>
          <span key="cantidad" style={{ paddingRight: '4px' }}>{cantidad} {cantidad === 1 ? 'seleccionado' : 'seleccionados'}</span>
          {lineaSugerida && padsLinea > 0 && (
            <button type="button" style={boton} onClick={() => onAsignarLinea(lineaSugerida)} title={`Poner la línea ${lineaSugerida} a ${padsLinea} ${padsLinea === 1 ? 'pad' : 'pads'}`}>
              <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: colorDeRed(lineaSugerida).color }} />
              Unir a <span style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", maxWidth: '130px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{lineaSugerida}</span>
            </button>
          )}
          <SelectorTipoLinea
            valor=""
            categoriaInicial="alimentacion"
            detalle={`Se asignará a ${padsLinea} ${padsLinea === 1 ? 'pad' : 'pads'}`}
            colorDeRed={colorDeRed}
            tiposCustom={tiposCustom}
            nombresReales={nombresReales}
            onAgregarTipo={onAgregarTipo}
            onChange={onAsignarLinea}
            disparador={(abrir) => (
              <button ref={botonLineaRef} type="button" style={boton} onClick={abrir} title="Asignar una línea a todos los seleccionados (L)"><Tag size={13} /> Asignar línea</button>
            )}
          />
          {!soloLinea && <>
          <button type="button" style={boton} onClick={() => onClonar(false)} title="Clonar con redes nuevas (Ctrl + D)"><Copy size={13} /> Clonar</button>
          <button type="button" style={boton} onClick={() => onClonar(true)} title="Clonar conservando las redes (Ctrl + Shift + D)">Clonar con su red</button>
          <button type="button" style={boton} onClick={onPedirEliminar} title="Eliminar la selección (Supr)" aria-label="Eliminar la selección"><Trash2 size={13} /></button>
          </>}
          <button type="button" style={{ ...boton, border: 'none', backgroundColor: 'transparent', padding: '0 5px', color: '#8b92a5' }} onClick={onLimpiar} title="Quitar la selección (Esc)" aria-label="Quitar la selección"><X size={14} /></button>
        </>
      )}
    </div>
  );
}
