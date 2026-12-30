// components/ui/piezas.jsx
// Piezas base del estilo Board View (tema oscuro), para ventanas y barras nuevas.
import React from 'react';
import { Search, X } from 'lucide-react';

export const T = {
  fondo: '#090a0c', barra: '#0d0f13', panel: '#111317', control: '#161920', borde: '#1f242d', estado: '#0b0d11',
  valor: '#f3f4f6', texto: '#e5e7eb', boton: '#cbd5e1', suave: '#8b92a5', icono: '#6b7280',
  activo: '#93c5fd', activoFondo: '#162032', activoBorde: '#2b4c7e', primario: '#2563eb',
  ok: '#34d399', okFondo: '#0d231c', aviso: '#f59e0b', avisoFondo: '#261c0c',
  corto: '#ef4444', cortoFondo: '#2a1215', borrar: '#f87171',
  ui: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  mono: "Consolas, 'JetBrains Mono', monospace"
};

// Montar una sola vez en la raíz de la ventana: los estilos en línea no cubren foco ni hover.
export function EstilosBase() {
  return (
    <style>{`
      .bv-raiz button:not(:disabled):hover { border-color: #2a313e !important; color: #f3f4f6 !important; }
      .bv-raiz :is(button, input, select):focus-visible,
      .bv-raiz label:focus-within { outline: 2px solid #60a5fa; outline-offset: 1px; }
      .bv-raiz button:disabled { opacity: 0.5; cursor: not-allowed; }
    `}</style>
  );
}

export function Barra({ secundaria = false, children }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, minWidth: 0,
      height: secundaria ? '34px' : '40px', padding: '0 12px',
      backgroundColor: secundaria ? T.barra : T.panel, borderBottom: `1px solid ${T.borde}`
    }}>
      {children}
    </div>
  );
}

// tono: 'neutro' | 'primario' | 'borrar'. `activo` es para botones que quedan encendidos.
export function Boton({ icono: Icono, children, tono = 'neutro', activo, etiqueta, style, ...props }) {
  const primario = tono === 'primario';
  return (
    <button
      type="button"
      title={etiqueta}
      aria-label={children ? undefined : etiqueta}
      aria-pressed={activo}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
        height: '26px', minWidth: '26px', padding: children ? '0 8px' : 0, borderRadius: '6px',
        border: `1px solid ${activo ? T.activoBorde : (primario ? T.primario : T.borde)}`,
        backgroundColor: activo ? T.activoFondo : (primario ? T.primario : T.control),
        color: activo ? T.activo : (primario ? '#ffffff' : (tono === 'borrar' ? T.borrar : T.boton)),
        fontFamily: T.ui, fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer', ...style
      }}
      {...props}
    >
      {Icono && <Icono size={13} aria-hidden="true" />}{children}
    </button>
  );
}

// Elegir UNA opción: modo, cara, 2D/3D, escala.
export function Segmentado({ etiqueta, opciones, valor, onCambiar }) {
  return (
    <div role="group" aria-label={etiqueta} style={{ display: 'flex', flexShrink: 0, padding: '1px', backgroundColor: T.fondo, border: `1px solid ${T.borde}`, borderRadius: '6px' }}>
      {opciones.map(({ id, label }) => {
        const elegido = id === valor;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={elegido}
            onClick={() => onCambiar(id)}
            style={{
              height: '22px', padding: '0 8px', border: 'none', borderRadius: '4px',
              backgroundColor: elegido ? T.borde : 'transparent', color: elegido ? T.valor : T.suave,
              fontFamily: T.ui, fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer'
            }}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function Buscador({ valor, onCambiar, placeholder }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: '1 1 160px', minWidth: 0, maxWidth: '380px', height: '26px', padding: '0 8px', backgroundColor: T.fondo, border: `1px solid ${T.borde}`, borderRadius: '6px' }}>
      <Search size={13} color={T.icono} aria-hidden="true" />
      <input
        value={valor}
        onChange={(e) => onCambiar(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        style={{ width: '100%', minWidth: 0, border: 'none', outline: 'none', backgroundColor: 'transparent', color: T.texto, fontFamily: T.ui, fontSize: '12px' }}
      />
    </label>
  );
}

export function Panel({ titulo, onCerrar, children }) {
  return (
    <aside style={{ display: 'flex', flexDirection: 'column', width: '310px', flexShrink: 0, backgroundColor: T.panel, borderLeft: `1px solid ${T.borde}` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '38px', padding: '0 12px', borderBottom: `1px solid ${T.borde}`, flexShrink: 0 }}>
        <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: T.valor }}>{titulo}</h2>
        {onCerrar && <Boton icono={X} etiqueta="Cerrar panel" onClick={onCerrar} />}
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 12px' }}>{children}</div>
    </aside>
  );
}

// Grupo separado por línea, no por tarjeta.
export function Seccion({ titulo, children }) {
  return (
    <section style={{ padding: '12px 0', borderBottom: `1px solid ${T.borde}` }}>
      <h3 style={{ margin: '0 0 8px', fontSize: '11px', fontWeight: 600, color: T.suave }}>{titulo}</h3>
      {children}
    </section>
  );
}

export function Dato({ nombre, children, tecnico = false }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '4px 0', fontSize: '12px' }}>
      <span style={{ color: T.suave }}>{nombre}</span>
      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: T.valor, fontFamily: tecnico ? T.mono : T.ui }}>{children}</span>
    </div>
  );
}

// tono: 'ok' | 'aviso' | 'corto' | 'activo'
export function Etiqueta({ tono = 'activo', children }) {
  return (
    <span style={{ display: 'inline-block', padding: '2px 6px', borderRadius: '4px', backgroundColor: T[`${tono}Fondo`], color: T[tono], fontSize: '11px', fontWeight: 600, whiteSpace: 'nowrap' }}>
      {children}
    </span>
  );
}

export function Vacio({ children }) {
  return <p style={{ margin: 'auto', padding: '16px', maxWidth: '320px', color: T.suave, fontSize: '12px', lineHeight: 1.5, textAlign: 'center' }}>{children}</p>;
}

export function BarraEstado({ children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', height: '22px', padding: '0 12px', flexShrink: 0, backgroundColor: T.estado, borderTop: `1px solid ${T.borde}`, color: T.suave, fontFamily: T.mono, fontSize: '11px', whiteSpace: 'nowrap', overflow: 'hidden' }}>
      {children}
    </div>
  );
}

// Esqueleto: barra, contexto, trabajo + inspector, estado.
export function Ventana({ barra, contexto, panel, estado, children }) {
  return (
    <div className="bv-raiz" style={{ display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: T.fondo, color: T.texto, fontFamily: T.ui, fontSize: '12px' }}>
      <EstilosBase />
      <Barra>{barra}</Barra>
      {contexto && <Barra secundaria>{contexto}</Barra>}
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <main style={{ position: 'relative', display: 'flex', flex: 1, minWidth: 0, overflow: 'auto' }}>{children}</main>
        {panel}
      </div>
      {estado && <BarraEstado>{estado}</BarraEstado>}
    </div>
  );
}
