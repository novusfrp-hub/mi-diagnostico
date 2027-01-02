// components/boardview/CampoValor.jsx
// Campo para escribir una medición. Guarda al salir o con Enter, no en cada tecla, y solo acepta un número u OL.

import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { hayMedicion } from '../../utils/estadoMedicion';
import { leerValorEscrito } from '../../utils/valorSano';

/** Usar con una `key` distinta por pad y escala: lo que quede escrito al cambiar de pad se guarda en el pad anterior. */
export default function CampoValor({ valor, onCambiar, onInvalido, titulo, style }) {
  const [texto, setTexto] = useState(null); // null: no se está escribiendo
  const guardado = hayMedicion(valor) ? String(valor) : '';
  const pendienteRef = useRef(null);
  const confirmarRef = useRef(null);

  const escribir = (t) => { pendienteRef.current = t; setTexto(t); };
  const confirmar = () => {
    const escrito = pendienteRef.current;
    if (escrito === null) return;
    pendienteRef.current = null;
    setTexto(null);
    const nuevo = leerValorEscrito(escrito);
    if (nuevo === null) onInvalido?.(escrito.trim());
    else if (nuevo !== (guardado || '---')) onCambiar(nuevo);
  };
  useEffect(() => { confirmarRef.current = confirmar; });
  useEffect(() => () => confirmarRef.current?.(), []);

  return (
    <input
      type="text"
      aria-label={titulo}
      title={titulo}
      placeholder="---"
      value={texto ?? guardado}
      onChange={(e) => escribir(e.target.value)}
      onBlur={confirmar}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); confirmar(); }
        // Guardar la placa sin salir del campo: lo escrito entra antes de que se guarde
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') flushSync(confirmar);
        if (e.key === 'Escape') { e.stopPropagation(); escribir(null); }
      }}
      style={style}
    />
  );
}
