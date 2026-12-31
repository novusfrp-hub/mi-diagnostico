// components/boardview/AvisoSinGuardar.jsx
// Pregunta al cerrar Board View con cambios de la placa que aún no están en línea.
import React, { useEffect, useRef } from 'react';
import { Save } from 'lucide-react';
import { Boton, EstilosBase, T } from '../ui/piezas';

export default function AvisoSinGuardar({ guardando, onGuardar, onDescartar, onCancelar }) {
  const raizRef = useRef(null);
  useEffect(() => { raizRef.current?.focus(); }, []);

  // Los atajos del visor no deben actuar debajo de esta ventana
  useEffect(() => {
    const tecla = (e) => {
      e.stopImmediatePropagation();
      if (e.key === 'Escape' && !guardando) onCancelar();
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [guardando, onCancelar]);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 4800, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backgroundColor: 'rgba(0,0,0,0.6)' }}>
      <div
        ref={raizRef}
        className="bv-raiz interactive-handle"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sin-guardar-titulo"
        aria-describedby="sin-guardar-texto"
        tabIndex={-1}
        style={{ width: '420px', maxWidth: '100%', padding: '16px', backgroundColor: T.panel, border: `1px solid ${T.borde}`, borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.6)', outline: 'none', fontFamily: T.ui, fontSize: '12px', lineHeight: 1.45, color: T.texto }}
      >
        <EstilosBase />
        <h2 id="sin-guardar-titulo" style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 600, color: T.valor }}>La placa tiene cambios sin guardar</h2>
        <p id="sin-guardar-texto" style={{ margin: '0 0 16px', color: T.suave }}>Si cierras sin guardar, esos cambios se pierden. El esquema en PDF se guarda aparte y no se toca.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '8px' }}>
          <Boton disabled={guardando} onClick={onCancelar}>Cancelar</Boton>
          <Boton tono="borrar" disabled={guardando} onClick={onDescartar}>Cerrar sin guardar</Boton>
          <Boton icono={Save} tono="primario" disabled={guardando} onClick={onGuardar}>{guardando ? 'Guardando...' : 'Guardar y cerrar'}</Boton>
        </div>
      </div>
    </div>
  );
}
