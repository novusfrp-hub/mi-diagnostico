// hooks/usePlacaSinGuardar.js
// Sabe si la placa abierta tiene cambios que todavía no están en línea. Se marca con cada cambio real, sin comparar
// ni copiar la placa entera: una placa grande no cabe en localStorage y ahí el aviso fallaba.
import { useCallback, useEffect, useRef, useState } from 'react';

const CAMPOS = ['boardviewSectores', 'boardviewComponentes', 'boardviewImagenPlacaCaraA', 'boardviewImagenPlacaCaraB', 'boardviewImagenEsquema', 'boardviewSector'];
export const soloPlaca = (modelo) => Object.fromEntries(CAMPOS.map((c) => [c, modelo?.[c]]));

export default function usePlacaSinGuardar(modeloId) {
  const [pendiente, setPendiente] = useState(null); // { id, antes } `antes`: la placa como estaba en línea
  const estadoRef = useRef({ id: null, version: 0, antes: null });

  const marcar = useCallback((id, antes) => {
    const e = estadoRef.current;
    estadoRef.current = { id, version: e.version + 1, antes: e.id === id ? e.antes : antes };
    setPendiente((p) => (p?.id === id ? p : estadoRef.current));
  }, []);
  const versionActual = useCallback(() => estadoRef.current.version, []);
  const limpiar = useCallback(() => {
    estadoRef.current = { id: null, version: estadoRef.current.version, antes: null };
    setPendiente(null);
  }, []);
  /** Tras guardar: si mientras tanto hubo otro cambio, sigue pendiente sobre lo recién guardado. */
  const guardado = useCallback((version, enLinea) => {
    if (estadoRef.current.version === version) limpiar();
    else estadoRef.current.antes = enLinea;
  }, [limpiar]);
  const descartar = useCallback(() => {
    const { antes } = estadoRef.current;
    limpiar();
    return antes;
  }, [limpiar]);

  const sinGuardar = Boolean(pendiente && pendiente.id === modeloId);
  useEffect(() => {
    if (!sinGuardar) return undefined;
    const avisar = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [sinGuardar]);

  return { sinGuardar, marcar, versionActual, guardado, descartar };
}
