// components/ui/SeccionPanel.jsx
// Sección de un panel lateral, separada por una línea. Con `recordar` se puede plegar y el navegador recuerda cómo quedó.
import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { T } from './piezas';

const leer = (clave, porDefecto) => {
  try { return (localStorage.getItem(clave) ?? (porDefecto ? '1' : '0')) === '1'; } catch { return porDefecto; }
};

export default function SeccionPanel({ titulo, accion, recordar, abiertaAlInicio = true, children }) {
  const clave = recordar ? `panel_seccion_${recordar}` : null;
  const [abierta, setAbierta] = useState(() => !clave || leer(clave, abiertaAlInicio));
  const alternar = () => {
    setAbierta(!abierta);
    try { localStorage.setItem(clave, abierta ? '0' : '1'); } catch { /* sin almacenamiento: solo dura esta sesión */ }
  };
  const texto = { margin: 0, color: T.suave, fontFamily: T.ui, fontSize: '11px', fontWeight: 600 };
  const Flecha = abierta ? ChevronDown : ChevronRight;
  return (
    <section className="bv-raiz" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px 0', borderBottom: `1px solid ${T.borde}`, fontFamily: T.ui, fontSize: '12px', color: T.texto }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', minHeight: '18px' }}>
        {clave ? (
          <button type="button" aria-expanded={abierta} onClick={alternar} style={{ ...texto, display: 'flex', alignItems: 'center', gap: '4px', padding: 0, border: 'none', background: 'none', cursor: 'pointer' }}>
            <Flecha size={12} aria-hidden="true" />{titulo}
          </button>
        ) : <h4 style={texto}>{titulo}</h4>}
        {accion}
      </div>
      {abierta && children}
    </section>
  );
}

// Nombre a la izquierda y control a la derecha.
export function FilaPanel({ nombre, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', minHeight: '26px' }}>
      <span style={{ color: T.suave, fontSize: '12px' }}>{nombre}</span>
      {children}
    </div>
  );
}
