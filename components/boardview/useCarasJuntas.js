// components/boardview/useCarasJuntas.js
// Estado de la vista 2D con todas las caras: preferencia del usuario, medidas de las fotos y sitio de cada cara.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { cajaConjunto, carasDePlaca, disponerCaras } from '../../utils/disposicionCaras';

const CLAVE = 'boardview_caras_juntas';

export default function useCarasJuntas({ base, superior, placaActiva, caraActiva, disponible }) {
  const [juntas, setJuntas] = useState(() => {
    try { return localStorage.getItem(CLAVE) !== 'no'; } catch (e) { return true; }
  });
  const alternar = useCallback(() => setJuntas((prev) => {
    try { localStorage.setItem(CLAVE, prev ? 'no' : 'si'); } catch (e) { /* solo dura esta sesión */ }
    return !prev;
  }), []);

  const [tamanos, setTamanos] = useState({});
  const urls = [base?.fotoA, base?.fotoB, superior?.fotoA, superior?.fotoB].filter(Boolean).join('\n');
  useEffect(() => {
    if (!urls) return undefined;
    let cancelado = false;
    urls.split('\n').forEach((url) => {
      const img = new Image();
      img.onload = () => {
        if (!cancelado) setTamanos((prev) => (prev[url] ? prev : { ...prev, [url]: { w: img.naturalWidth || 1024, h: img.naturalHeight || 1024 } }));
      };
      img.src = url;
    });
    return () => { cancelado = true; };
  }, [urls]);

  const caras = useMemo(() => {
    if (!base) return [];
    const montadas = superior ? carasDePlaca(superior, tamanos, true) : [];
    return disponerCaras(carasDePlaca(base, tamanos), montadas, superior?.ensamble?.montadaEn);
  }, [base, superior, tamanos]);

  const hayVarias = caras.length > 1;
  const activa = caras.find((c) => c.placa === placaActiva && c.cara === caraActiva) || null;
  const visible = juntas && disponible && hayVarias && Boolean(activa);
  const conjunto = useMemo(() => (visible ? { caras, activa, caja: cajaConjunto(caras, activa) } : null), [visible, caras, activa]);
  return { conjunto, hayVarias, juntas, alternar };
}
