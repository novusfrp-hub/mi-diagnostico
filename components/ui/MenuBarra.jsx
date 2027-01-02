// components/ui/MenuBarra.jsx
// Menú desplegable para las barras: lo que no se usa a cada momento vive aquí y no ocupa sitio.
import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Boton, Segmentado, T } from './piezas';

// children puede ser una función que recibe `cerrar`, para las opciones que cierran el menú al pulsarlas.
export function MenuBarra({ icono, texto, etiqueta, activo = false, alinear = 'izquierda', ancho = 220, estiloBoton, children }) {
  const [abierto, setAbierto] = useState(false);
  const raizRef = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (!raizRef.current?.contains(e.target)) setAbierto(false); };
    const tecla = (e) => {
      if (e.key !== 'Escape') return;
      // Esc cierra solo el menú, sin soltar la herramienta que esté en uso
      e.stopImmediatePropagation();
      setAbierto(false);
      raizRef.current?.querySelector('button')?.focus();
    };
    window.addEventListener('mousedown', fuera, true);
    window.addEventListener('keydown', tecla, true);
    return () => {
      window.removeEventListener('mousedown', fuera, true);
      window.removeEventListener('keydown', tecla, true);
    };
  }, [abierto]);

  return (
    <div ref={raizRef} style={{ position: 'relative', display: 'flex', minWidth: 0 }}>
      <Boton
        icono={icono}
        etiqueta={etiqueta}
        activo={activo || abierto || undefined}
        aria-haspopup="true"
        aria-expanded={abierto}
        onClick={() => setAbierto((v) => !v)}
        style={{ minWidth: 0, ...estiloBoton }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{texto}</span>
        <ChevronDown size={12} aria-hidden="true" style={{ flexShrink: 0 }} />
      </Boton>
      {abierto && (
        <div
          style={{
            position: 'absolute', top: 'calc(100% + 4px)', [alinear === 'derecha' ? 'right' : 'left']: 0, zIndex: 200,
            width: `${ancho}px`, boxSizing: 'border-box', padding: '6px', display: 'flex', flexDirection: 'column', gap: '2px',
            maxHeight: 'calc(100vh - 100px)', overflowY: 'auto',
            backgroundColor: T.panel, border: `1px solid ${T.borde}`, borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
            color: T.texto, fontFamily: T.ui, fontSize: '12px'
          }}
        >
          {typeof children === 'function' ? children(() => setAbierto(false)) : children}
        </div>
      )}
    </div>
  );
}

const fila = {
  display: 'flex', alignItems: 'center', gap: '8px', width: '100%', minHeight: '26px', padding: '0 8px', boxSizing: 'border-box',
  border: '1px solid transparent', borderRadius: '4px', backgroundColor: 'transparent', color: T.boton,
  fontFamily: T.ui, fontSize: '12px', fontWeight: 400, textAlign: 'left', cursor: 'pointer'
};

export function OpcionMenu({ icono: Icono, children, activo, tono, dato, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      style={{
        ...fila,
        color: tono === 'borrar' ? T.borrar : (activo ? T.activo : T.boton),
        backgroundColor: activo ? T.activoFondo : 'transparent'
      }}
      {...props}
    >
      <span style={{ width: '13px', flexShrink: 0, display: 'flex' }}>{Icono && <Icono size={13} aria-hidden="true" />}</span>
      <span style={{ flex: 1, minWidth: 0 }}>{children}</span>
      {dato !== undefined && <span style={{ color: T.suave, fontSize: '11px' }}>{dato}</span>}
    </button>
  );
}

export function CasillaMenu({ children, marcada, onCambiar, title }) {
  return (
    <label style={fila} title={title}>
      <input type="checkbox" checked={marcada} onChange={(e) => onCambiar(e.target.checked)} style={{ margin: 0, accentColor: T.primario }} />
      {children}
    </label>
  );
}

export function GrupoMenu({ titulo, children }) {
  return (
    <div style={{ padding: '4px 8px 6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <span style={{ color: T.suave, fontSize: '11px' }}>{titulo}</span>
      {children}
    </div>
  );
}

export function SeparadorMenu() {
  return <div style={{ height: '1px', margin: '4px 0', flexShrink: 0, backgroundColor: T.borde }} />;
}

// Elegir una opción: botones seguidos si hay sitio; en pantallas estrechas, el mismo control como menú.
export function Elegir({ etiqueta, opciones, valor, onCambiar, clase, alinear }) {
  const elegida = opciones.find((o) => o.id === valor);
  return (
    <>
      <div className={`${clase}-ancho`}>
        <Segmentado etiqueta={etiqueta} opciones={opciones} valor={valor} onCambiar={onCambiar} />
      </div>
      <div className={`${clase}-estrecho`}>
        <MenuBarra texto={elegida?.label || etiqueta} etiqueta={etiqueta} alinear={alinear} ancho={180}>
          {(cerrar) => opciones.map((o) => (
            <OpcionMenu key={o.id} activo={o.id === valor} onClick={() => { onCambiar(o.id); cerrar(); }}>{o.label}</OpcionMenu>
          ))}
        </MenuBarra>
      </div>
    </>
  );
}
