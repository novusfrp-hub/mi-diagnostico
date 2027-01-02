// components/boardview/useEquiposReparacion.js
// Guarda y recupera las mediciones de Diagnóstico del equipo elegido, y cambia de un equipo a otro sin mezclarlas.

import { useEffect, useRef, useState } from 'react';
import {
  borrarMediciones, claveMediciones, contarMedidos, guardarEquipos, guardarMediciones, leerEquipos, leerMediciones, medicionesDe,
  nombreLibre, ponerMediciones, sectoresSinMediciones, sinMediciones
} from '../../utils/equiposReparacion';

const nombreCorto = (texto) => texto.trim().slice(0, 40);

/** enDiagnostico: solo entonces se leen y guardan mediciones. alCambiar(nombre): ya se ve otro equipo. alFallar(): navegador sin espacio. */
export default function useEquiposReparacion({ modelo, sector, enDiagnostico, componentes, setComponentes, sectores, setSectores, alCambiar, alFallar }) {
  const [estado, setEstado] = useState(() => ({ modelo, ...leerEquipos(modelo) }));
  if (estado.modelo !== modelo) setEstado({ modelo, ...leerEquipos(modelo) });
  const { activo, lista } = estado;
  const clave = claveMediciones(modelo, sector, activo);
  const nombres = [...new Set([...Object.keys(sectores), sector])];

  // Recuperar lo medido al entrar en Diagnóstico o al cambiar de sector
  const recuperadaRef = useRef(null);
  useEffect(() => {
    if (!enDiagnostico || recuperadaRef.current === clave) return;
    recuperadaRef.current = clave;
    const valores = leerMediciones(clave);
    if (Object.keys(valores).length > 0) setComponentes((prev) => ponerMediciones(prev, valores));
  }, [enDiagnostico, clave, setComponentes]);

  // Guardar poco después de medir (0 escrituras en Firestore)
  const alFallarRef = useRef(alFallar);
  useEffect(() => { alFallarRef.current = alFallar; });
  useEffect(() => {
    if (!enDiagnostico) return undefined;
    const t = setTimeout(() => { if (!guardarMediciones(clave, medicionesDe(componentes))) alFallarRef.current(); }, 350);
    return () => clearTimeout(t);
  }, [componentes, enDiagnostico, clave]);

  // Lo medido hace un instante puede no haberse guardado aún
  const guardarYa = () => {
    const bien = Object.entries(sectores).filter(([nombre]) => nombre !== sector).every(([nombre, sec]) => {
      const enMemoria = medicionesDe(sec?.componentes);
      const suya = claveMediciones(modelo, nombre, activo);
      return Object.keys(enMemoria).length === 0 || guardarMediciones(suya, { ...enMemoria, ...leerMediciones(suya) });
    });
    const todo = guardarMediciones(clave, medicionesDe(componentes)) && bien;
    if (!todo) alFallar();
    return todo;
  };

  const aplicar = (equipos) => {
    if (!guardarEquipos(modelo, equipos)) { alFallar(); return false; }
    setEstado({ modelo, ...equipos });
    return true;
  };

  const mostrar = (equipos) => {
    if (!aplicar(equipos)) return;
    const nueva = claveMediciones(modelo, sector, equipos.activo);
    recuperadaRef.current = nueva;
    const valores = leerMediciones(nueva);
    setComponentes((prev) => ponerMediciones(sinMediciones(prev), valores));
    setSectores(sectoresSinMediciones);
    alCambiar(equipos.lista.find((e) => e.id === equipos.activo).nombre);
  };

  return {
    clave,
    activo,
    lista,
    contar: (id) => contarMedidos(modelo, nombres, id),
    elegir: (id) => { if (id !== activo && guardarYa()) mostrar({ ...leerEquipos(modelo), activo: id }); },
    crear: (texto) => {
      if (!guardarYa()) return;
      const previos = leerEquipos(modelo).lista;
      // El "Equipo 1" de partida, sin medir ni nombrar, no estorba en la lista
      const sobra = previos.length === 1 && previos[0].id === '' && previos[0].nombre === 'Equipo 1' && contarMedidos(modelo, nombres, '') === 0;
      const quedan = sobra ? [] : previos;
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
      mostrar({ activo: id, lista: [...quedan, { id, nombre: nombreCorto(texto) || nombreLibre(quedan) }] });
    },
    renombrar: (id, texto) => {
      const nombre = nombreCorto(texto);
      if (nombre) aplicar({ activo, lista: leerEquipos(modelo).lista.map((e) => (e.id === id ? { ...e, nombre } : e)) });
    },
    borrar: (id) => {
      const quedan = leerEquipos(modelo).lista.filter((e) => e.id !== id);
      borrarMediciones(modelo, nombres, id);
      const equipos = quedan.length > 0 ? quedan : [{ id: '', nombre: 'Equipo 1' }];
      if (id === activo) mostrar({ activo: equipos[0].id, lista: equipos });
      else aplicar({ activo, lista: equipos });
    }
  };
}
