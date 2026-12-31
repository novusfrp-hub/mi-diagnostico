// components/boardview/FranjaEsquema.jsx
// Aviso breve, abajo, de lo que pasa con el esquema del modelo: se reduce, sube, baja o falló.
import React, { useEffect } from 'react';
import { Check, RotateCw, X } from 'lucide-react';
import { Boton, EstilosBase, T } from '../ui/piezas';

export default function FranjaEsquema({ aviso, nota = '', onReintentar, onCerrar }) {
  const listo = aviso.tipo === 'listo';
  useEffect(() => {
    if (!listo) return undefined;
    const reloj = setTimeout(onCerrar, 9000);
    return () => clearTimeout(reloj);
  }, [listo, aviso, onCerrar]);

  const color = listo ? T.ok : ['error', 'reintentar'].includes(aviso.tipo) ? T.aviso : T.suave;
  return (
    <div className="bv-raiz" data-franja-esquema={aviso.tipo} style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '34px', padding: '3px 12px', flexShrink: 0, backgroundColor: T.barra, borderTop: `1px solid ${T.borde}`, fontFamily: T.ui, fontSize: '12px', color }}>
      <EstilosBase />
      {listo && <Check size={13} aria-hidden="true" style={{ flexShrink: 0 }} />}
      <span role="status" style={{ minWidth: 0 }}>{aviso.texto}{aviso.tipo === 'avance' && '...'}{listo && nota && <span style={{ color: T.aviso }}> {nota}</span>}</span>
      {aviso.tipo === 'avance' && <span style={{ fontFamily: T.mono, color: T.texto }}>{Math.round(aviso.parte * 100)} %</span>}
      <span style={{ flex: 1 }} />
      {aviso.tipo === 'reintentar' && <Boton icono={RotateCw} tono="primario" onClick={onReintentar}>Reintentar</Boton>}
      {aviso.tipo !== 'avance' && <Boton icono={X} etiqueta="Cerrar aviso" onClick={onCerrar} />}
    </div>
  );
}
