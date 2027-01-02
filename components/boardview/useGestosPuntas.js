// components/boardview/useGestosPuntas.js
// Escucha las lecturas del multímetro y avisa cuando se juntan las puntas 2 o 3 veces seguidas.

import { useEffect, useRef, useState } from 'react';
import { lecturaEnUnidadBase } from '../../utils/estadoMedicion';
import { avanzarGesto, claseDeLectura, FIN_MS, gestoVacio, TOQUE_MAX_MS } from '../../utils/gestosPuntas';

/** Devuelve cuántos toques van. alContacto(): se juntaron las puntas. alGesto(n): terminó el gesto. Apagado no hace nada. */
export default function useGestosPuntas({ activo, valor, unidad, escala, punto, alContacto, alGesto }) {
  const [toques, setToques] = useState(0);
  const gestoRef = useRef(gestoVacio());
  const relojRef = useRef(null);
  const avisarRef = useRef({});
  useEffect(() => { avisarRef.current = { alContacto, alGesto }; });

  // Otro pad, otra escala o apagado: lo contado ya no vale
  useEffect(() => () => {
    clearTimeout(relojRef.current);
    gestoRef.current = gestoVacio();
    setToques(0);
  }, [activo, escala, punto]);

  useEffect(() => {
    if (!activo) return;
    const antes = gestoRef.current;
    const g = avanzarGesto(antes, claseDeLectura(escala, lecturaEnUnidadBase(valor, unidad, escala)), Date.now());
    if (g === antes) return;
    gestoRef.current = g;
    clearTimeout(relojRef.current);
    // Al juntarlas, no al separarlas: el pitido llega antes
    if (g.juntasDesde !== null && antes.juntasDesde === null) avisarRef.current.alContacto();
    setToques(g.toques);
    if (g.toques === 0) return;
    relojRef.current = setTimeout(() => {
      // Puntas separadas: gesto terminado. Puntas quietas en un sitio: era una medición, y HOLD sigue con ella
      gestoRef.current = { ...gestoVacio(), clase: g.clase, desde: g.desde, invalido: g.clase !== 'aire' };
      setToques(0);
      if (g.clase === 'aire') avisarRef.current.alGesto(g.toques);
    }, g.clase === 'aire' ? FIN_MS : TOQUE_MAX_MS);
  }, [activo, valor, unidad, escala, punto]);

  return toques;
}
