// components/boardview/CampoNombrePieza.jsx
// Nombre de la pieza seleccionada. Se aplica completo con Enter o al salir del campo, no letra
// por letra: así las redes propias (C?1_P1) nunca pasan por nombres a medio escribir.
import React, { useEffect, useRef, useState } from 'react';

export default function CampoNombrePieza({ compId, nombre, editable, onConfirmar }) {
  const [borrador, setBorrador] = useState(null); // null = sin cambios pendientes
  const pendienteRef = useRef(null);
  const confirmarRef = useRef(null);

  const cambiar = (valor) => {
    pendienteRef.current = valor;
    setBorrador(valor);
  };

  const confirmar = () => {
    const valor = pendienteRef.current;
    if (valor === null) return;
    cambiar(null);
    const limpio = valor.trim();
    if (editable && limpio && limpio !== nombre) onConfirmar(compId, limpio);
  };

  useEffect(() => { confirmarRef.current = confirmar; });
  // Si se selecciona otra pieza con el campo abierto, el texto escrito no se pierde
  useEffect(() => () => confirmarRef.current?.(), []);

  return (
    <input
      type="text"
      aria-label="Nombre de la pieza"
      value={borrador ?? nombre}
      disabled={!editable}
      onChange={(e) => cambiar(e.target.value)}
      onBlur={confirmar}
      onKeyDown={(e) => {
        // Con Ctrl + S el nombre escrito se aplica antes de guardar
        const guardando = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's';
        if (e.key === 'Enter' || guardando) e.currentTarget.blur();
        if (e.key === 'Escape') {
          e.stopPropagation();
          cambiar(null);
          e.currentTarget.blur();
        }
      }}
      title={editable
        ? 'Escribe el nombre del esquema (C1401) y pulsa Enter. "?" indica un nombre provisional.'
        : 'El nombre se cambia en Modo Estudio'}
      style={{
        width: '120px',
        height: '26px',
        boxSizing: 'border-box',
        padding: '0 8px',
        borderRadius: '6px',
        border: '1px solid #1f242d',
        backgroundColor: '#161920',
        color: '#f3f4f6',
        fontFamily: "Consolas, 'JetBrains Mono', monospace",
        fontSize: '13px',
        fontWeight: 600,
        opacity: editable ? 1 : 0.7
      }}
    />
  );
}
