// components/boardview/useManosLibres.js
// Preferencias de gestos y voz (recordadas en este navegador, apagadas de entrada) y la voz que guía la medición.

import { useCallback, useEffect, useRef, useState } from 'react';
import { vozLocal } from '../../utils/vozGuia';

const CLAVE = 'boardview_manos_libres';
const leer = () => {
  try { return { gestos: false, voz: false, ...JSON.parse(localStorage.getItem(CLAVE)) }; } catch (e) { return { gestos: false, voz: false }; }
};

// El navegador puede tardar un momento en entregar la lista de voces
const buscarVoz = () => new Promise((listo) => {
  const sintesis = typeof window !== 'undefined' ? window.speechSynthesis : null;
  if (!sintesis) { listo(null); return; }
  const ver = () => vozLocal(sintesis.getVoices());
  if (sintesis.getVoices().length > 0) { listo(ver()); return; }
  const fin = () => { sintesis.removeEventListener('voiceschanged', fin); listo(ver()); };
  sintesis.addEventListener('voiceschanged', fin);
  setTimeout(fin, 1500);
});

export default function useManosLibres({ alFaltarVoz }) {
  const [opciones, setOpciones] = useState(leer);
  const vozRef = useRef(null);
  const activaRef = useRef(opciones.voz);

  const cambiar = (cambio) => {
    const nuevas = { ...opciones, ...cambio };
    setOpciones(nuevas);
    activaRef.current = nuevas.voz;
    try { localStorage.setItem(CLAVE, JSON.stringify(nuevas)); } catch (e) { }
  };

  useEffect(() => {
    if (opciones.voz && !vozRef.current) buscarVoz().then((v) => { vozRef.current = v; });
  }, [opciones.voz]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  /** cortar: lo que se estaba diciendo ya no importa */
  const decir = useCallback((texto, { cortar = false } = {}) => {
    if (!activaRef.current || !vozRef.current || !texto) return;
    const frase = new SpeechSynthesisUtterance(texto);
    frase.voice = vozRef.current;
    frase.lang = vozRef.current.lang;
    frase.rate = 1.15;
    if (cortar) window.speechSynthesis.cancel();
    window.speechSynthesis.speak(frase);
  }, []);

  return {
    ...opciones,
    decir,
    alternarGestos: () => cambiar({ gestos: !opciones.gestos }),
    alternarVoz: async () => {
      if (opciones.voz) { window.speechSynthesis?.cancel(); cambiar({ voz: false }); return; }
      vozRef.current = await buscarVoz();
      if (!vozRef.current) { alFaltarVoz(); return; }
      cambiar({ voz: true });
      decir('Voz activada', { cortar: true });
    }
  };
}
