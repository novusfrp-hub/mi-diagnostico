// components/boardview/ControlesFotoGuia.jsx
// Botones de la foto guía dentro de la barra de "Contorno PCB".
import React, { useRef } from 'react';
import { Crosshair, ImagePlus, X } from 'lucide-react';
import { Boton, T } from '../ui/piezas';

export default function ControlesFotoGuia({ fotoGuia, bloqueada, onError }) {
  const inputRef = useRef(null);
  const { guia, opacidad, setOpacidad, abrirAjuste, quitar, cargar } = fotoGuia;
  const elegir = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    try { await cargar(archivo); } catch (err) { onError(err.message); }
  };
  return (
    <span className="bv-raiz" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', paddingLeft: '8px', borderLeft: `1px solid ${T.borde}` }}>
      <input ref={inputRef} type="file" accept="image/*" data-foto-guia onChange={elegir} style={{ display: 'none' }} />
      {!guia?.ajuste ? (
        <Boton icono={ImagePlus} disabled={bloqueada} etiqueta="Poner una foto de la placa debajo de las piezas para calcar su borde. No se sube ni se guarda" onClick={() => inputRef.current?.click()}>
          Foto guía
        </Boton>
      ) : (
        <>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: T.suave }}>
            Foto
            <input type="range" min="0.1" max="1" step="0.05" value={opacidad} onChange={(e) => setOpacidad(Number(e.target.value))} style={{ width: '70px' }} aria-label="Opacidad de la foto guía" />
          </label>
          <Boton icono={Crosshair} disabled={bloqueada} etiqueta="Corregir los puntos de la foto" onClick={abrirAjuste}>Ajustar</Boton>
          <Boton icono={X} etiqueta="Quitar la foto guía. El contorno se conserva" onClick={quitar}>Quitar foto</Boton>
        </>
      )}
    </span>
  );
}
