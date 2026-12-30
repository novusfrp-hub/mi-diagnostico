// components/boardview/useFotoGuia.js
// Foto de la placa real para calcar su borde. Vive solo en memoria: ni se sube ni se guarda con el modelo.
import { useCallback, useEffect, useRef, useState } from 'react';

const LADO_MAXIMO = 2600; // una foto de móvil entera pesa demasiado para mover la vista con fluidez

async function prepararFoto(archivo) {
  const original = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = original;
    await img.decode();
    const k = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(img.naturalWidth * k);
    lienzo.height = Math.round(img.naturalHeight * k);
    lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise((listo) => lienzo.toBlob(listo, 'image/jpeg', 0.9));
    if (!blob) throw new Error('sin imagen');
    return { url: URL.createObjectURL(blob), w: lienzo.width, h: lienzo.height };
  } catch (err) {
    throw new Error('No se pudo abrir la foto. Usa una imagen JPG, PNG o WebP.');
  } finally {
    URL.revokeObjectURL(original);
  }
}

/** clave: placa y cara a la vista. La foto solo se muestra en la cara para la que se cargó. */
export default function useFotoGuia(clave) {
  const [guia, setGuia] = useState(null); // { clave, foto: {url, w, h}, ajuste: {matriz, pares, volteada} | null }
  const [ajustando, setAjustando] = useState(false);
  const [opacidad, setOpacidad] = useState(0.7);
  const url = guia?.foto.url;
  const montadoRef = useRef(true);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { montadoRef.current = true; return () => { montadoRef.current = false; }; }, []);

  const cargar = useCallback(async (archivo) => {
    const foto = await prepararFoto(archivo);
    if (!montadoRef.current) { URL.revokeObjectURL(foto.url); return; }
    setGuia({ clave, foto, ajuste: null });
    setAjustando(true);
  }, [clave]);
  const quitar = useCallback(() => { setGuia(null); setAjustando(false); }, []);
  const aplicar = useCallback((ajuste) => { setGuia((g) => g && { ...g, ajuste }); setAjustando(false); }, []);
  const cerrarAjuste = useCallback(() => {
    setAjustando(false);
    setGuia((g) => (g?.ajuste ? g : null)); // sin ajustar no sirve de guía
  }, []);

  const propia = guia?.clave === clave ? guia : null;
  return {
    guia: propia,
    ajustando: ajustando && Boolean(propia),
    abrirAjuste: useCallback(() => setAjustando(true), []),
    cargar, quitar, aplicar, cerrarAjuste, opacidad, setOpacidad
  };
}
