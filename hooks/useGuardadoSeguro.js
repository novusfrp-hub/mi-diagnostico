// hooks/useGuardadoSeguro.js
// Guarda un modelo solo si nadie lo cambió en línea desde que esta página lo cargó. Si alguien lo cambió, pregunta.
// Cuesta una lectura de Firestore por guardado y una al abrir un modelo.
import { useCallback, useMemo, useRef, useState } from 'react';
import { doc, getDoc, runTransaction } from 'firebase/firestore';
import { db } from '../firebase';
import { escribirSiEsLaUltima, nuevaVersion, versionDe } from '../utils/versionModelo';

const fichaDe = (id) => doc(db, 'hardware_db', id);
const REVISAR_CADA_MS = 60000;

const errorVersion = (motivo, mensaje) => Object.assign(new Error(mensaje), { motivo });

/** onCargarOtra(id, enLinea): el técnico eligió quedarse con la versión en línea. */
export default function useGuardadoSeguro(onCargarOtra) {
  const conocidasRef = useRef({}); // versión que esta página tiene de cada modelo
  const revisadoRef = useRef({});
  const colaRef = useRef(Promise.resolve()); // un guardado a la vez: dos propios seguidos no son un conflicto
  const [conflicto, setConflicto] = useState(null); // { mio, enLinea, elegir }

  const anotar = useCallback((id, enLinea) => { conocidasRef.current[id] = versionDe(enLinea); }, []);

  const subir = useCallback((id, datos) => {
    const tarea = colaRef.current.then(async () => {
      const marca = nuevaVersion();
      for (;;) {
        const r = await runTransaction(db, (tx) => escribirSiEsLaUltima(tx, fichaDe(id), datos, conocidasRef.current[id] ?? null, marca));
        if (r.datos) { anotar(id, r.datos); return r.datos; }
        const eleccion = await new Promise((elegir) => setConflicto({ mio: datos, enLinea: r.conflicto, elegir }));
        setConflicto(null);
        if (eleccion === 'otra') {
          onCargarOtra(id, r.conflicto);
          throw errorVersion('otra', 'se cargó la versión que estaba en línea');
        }
        if (eleccion !== 'mia') throw errorVersion('pendiente', 'otra computadora guardó este modelo después y no se reemplazó');
        anotar(id, r.conflicto); // lo vio y decidió reemplazarla; si llega otra más, vuelve a preguntar
      }
    });
    colaRef.current = tarea.catch(() => {});
    return tarea;
  }, [anotar, onCargarOtra]);

  /** Lo que hay en línea si es más nuevo que lo cargado; si no, null. */
  const buscarMasNueva = useCallback(async (id) => {
    if (Date.now() - (revisadoRef.current[id] || 0) < REVISAR_CADA_MS) return null;
    revisadoRef.current[id] = Date.now();
    const snap = await getDoc(fichaDe(id));
    return snap.exists() && versionDe(snap.data()) !== (conocidasRef.current[id] ?? null) ? snap.data() : null;
  }, []);

  return useMemo(() => ({ subir, anotar, buscarMasNueva, conflicto }), [subir, anotar, buscarMasNueva, conflicto]);
}
