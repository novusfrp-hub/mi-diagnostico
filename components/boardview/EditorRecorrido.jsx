// components/boardview/EditorRecorrido.jsx
// Ventana flotante de Estudio para armar un recorrido: los pads se eligen con clic en la placa y aquí se ordenan.
import React, { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { Boton, EstilosBase, T } from '../ui/piezas';

const campo = {
  height: '26px', boxSizing: 'border-box', padding: '0 8px', borderRadius: '6px', border: `1px solid ${T.borde}`,
  backgroundColor: T.fondo, color: T.texto, fontFamily: T.ui, fontSize: '12px'
};

// La posición se puede escribir: mover un pad de 40 puestos con las flechas sería muy lento
function Posicion({ indice, total, onMover }) {
  const aplicar = (e) => {
    const n = parseInt(e.target.value, 10);
    if (Number.isNaN(n) || n === indice + 1) { e.target.value = indice + 1; return; }
    onMover(indice, n - 1);
  };
  return (
    <input
      key={indice}
      type="text" inputMode="numeric" defaultValue={indice + 1}
      aria-label={`Posición ${indice + 1} de ${total}`} title="Escribe otro número para cambiarlo de puesto"
      onFocus={(e) => e.target.select()}
      onBlur={aplicar}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      style={{ ...campo, width: '36px', height: '22px', padding: 0, textAlign: 'center', fontFamily: T.mono }}
    />
  );
}

export default function EditorRecorrido({ nombre, onNombre, puntos, selClave, piezaElegida, faltan, onElegir, onMover, onQuitar, onAgregarPieza, onGuardar, onCancelar }) {
  const listaRef = useRef(null);
  const cuantos = puntos.length;
  const previosRef = useRef(cuantos);
  useEffect(() => {
    // Al añadir un pad, que se vea al final de la lista
    if (cuantos > previosRef.current && listaRef.current) listaRef.current.scrollTop = listaRef.current.scrollHeight;
    previosRef.current = cuantos;
  }, [cuantos]);

  return (
    <div
      className="bv-raiz interactive-handle" role="dialog" aria-label="Recorrido de medición"
      onMouseDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}
      style={{
        position: 'absolute', top: '12px', right: '12px', zIndex: 70, width: '300px', maxHeight: 'calc(100% - 64px)', boxSizing: 'border-box',
        display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', backgroundColor: T.panel, border: `1px solid ${T.borde}`,
        borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.6)', color: T.texto, fontFamily: T.ui, fontSize: '12px'
      }}
    >
      <EstilosBase />
      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ color: T.suave }}>Recorrido</span>
        <input value={nombre} maxLength={40} onChange={(e) => onNombre(e.target.value)} placeholder="Nombre, por ejemplo Carga" style={{ ...campo, flex: 1, minWidth: 0 }} />
      </label>
      <p style={{ margin: 0, color: T.suave, lineHeight: 1.4 }}>Pulsa los pads en la placa, en el orden en que los vas a medir. Otro clic en el mismo lo quita.</p>
      {cuantos > 0 && (
        <ol ref={listaRef} style={{ flex: '0 1 auto', minHeight: '60px', margin: 0, padding: '4px 0', listStyle: 'none', overflowY: 'auto', borderTop: `1px solid ${T.borde}`, borderBottom: `1px solid ${T.borde}` }}>
          {puntos.map(({ clave, comp, pad }, i) => (
            <li key={clave} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '2px 4px', borderRadius: '4px', backgroundColor: clave === selClave ? T.activoFondo : 'transparent' }}>
              <Posicion indice={i} total={cuantos} onMover={onMover} />
              <button
                type="button" onClick={() => onElegir(comp, pad)} title={`Ver ${comp.nombre}.${pad.pin ?? pad.id} en la Cara ${comp.cara || 'A'}`}
                style={{ flex: 1, minWidth: 0, padding: 0, border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer', color: T.valor, fontFamily: T.mono, fontSize: '12px' }}
              >
                <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{comp.nombre}.{pad.pin ?? pad.id}</span>
                <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: T.suave, fontSize: '11px' }}>{comp.cara || 'A'} · {pad.netName && pad.netName !== '---' ? pad.netName : 'sin línea'}</span>
              </button>
              <Boton icono={ArrowUp} etiqueta="Subir" disabled={i === 0} onClick={() => onMover(i, i - 1)} style={{ height: '22px', minWidth: '22px' }} />
              <Boton icono={ArrowDown} etiqueta="Bajar" disabled={i === cuantos - 1} onClick={() => onMover(i, i + 1)} style={{ height: '22px', minWidth: '22px' }} />
              <Boton icono={X} etiqueta="Quitar del recorrido" onClick={() => onQuitar(clave)} style={{ height: '22px', minWidth: '22px' }} />
            </li>
          ))}
        </ol>
      )}
      {faltan > 0 && <p style={{ margin: 0, color: T.aviso }}>{faltan === 1 ? 'Un punto ya no está en la placa y se quitará al guardar.' : `${faltan} puntos ya no están en la placa y se quitarán al guardar.`}</p>}
      <Boton icono={Plus} disabled={!piezaElegida} etiqueta="Añadir todos los pads de la pieza elegida, menos GND y NC" onClick={onAgregarPieza}>
        {piezaElegida ? `Añadir ${piezaElegida.nombre} entera` : 'Elige una pieza para añadirla entera'}
      </Boton>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ flex: 1, color: T.suave }}>{cuantos} {cuantos === 1 ? 'pad' : 'pads'}</span>
        <Boton onClick={onCancelar}>Cancelar</Boton>
        <Boton tono="primario" disabled={cuantos === 0} onClick={onGuardar}>Guardar</Boton>
      </div>
    </div>
  );
}
