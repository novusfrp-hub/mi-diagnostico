// components/boardview/useAutoHold.js
// HOLD: graba sola la lectura del multímetro cuando se queda quieta, una sola vez por contacto.
// El multímetro no avisa si el número no cambia, por eso el tiempo lo cuenta un reloj propio.

import { useEffect, useRef, useState } from 'react';
import { lecturaCoincide, lecturaEnUnidadBase, margenEstable, puntasAlAire } from '../../utils/estadoMedicion';

const QUIETA_MS = 1200;

/**
 * Devuelve { estado, retener }.
 * estado: null (apagado) | 'dial' (perilla en otra escala) | 'espera' (puntas al aire) | 'midiendo' | 'guardado' (falta levantar las puntas)
 * retener(): tras grabar a mano, evita que HOLD vuelva a grabar la misma lectura en el pad siguiente.
 */
export default function useAutoHold({ activo, valor, unidad, modo, escala, punto, grabar }) {
  const [guardado, setGuardado] = useState(false);
  const ref = useRef({ base: null, reloj: null, clave: null, ultimo: null, grabar });

  const coincide = lecturaCoincide(escala, unidad, modo);
  const alAire = puntasAlAire(escala, lecturaEnUnidadBase(valor, unidad, escala));
  // Al levantar las puntas, o apagar HOLD, queda listo para el siguiente punto
  if (guardado && (alAire || !activo)) setGuardado(false);

  useEffect(() => { ref.current.grabar = grabar; }, [grabar]);

  useEffect(() => {
    const r = ref.current;
    const parar = () => { clearTimeout(r.reloj); r.reloj = null; r.base = null; };
    if (!activo || !coincide || alAire || guardado || !punto) { parar(); return; }

    const n = parseFloat(lecturaEnUnidadBase(valor, unidad, escala));
    const clave = `${punto}|${escala}`;
    r.ultimo = valor;
    if (r.base !== null && r.clave === clave && Math.abs(n - r.base) <= margenEstable(escala, r.base)) return;
    parar();
    r.base = n;
    r.clave = clave;
    r.reloj = setTimeout(() => {
      r.reloj = null;
      r.base = null;
      setGuardado(true);
      r.grabar(r.ultimo);
    }, QUIETA_MS);
  }, [activo, coincide, alAire, guardado, valor, unidad, escala, punto]);

  useEffect(() => {
    const r = ref.current;
    return () => clearTimeout(r.reloj);
  }, []);

  const estado = !activo ? null : !coincide ? 'dial' : alAire ? 'espera' : guardado ? 'guardado' : 'midiendo';
  return { estado, retener: () => { if (activo && !alAire) setGuardado(true); } };
}
