// components/boardview/MenuManosLibres.jsx
// Opciones para medir sin tocar la computadora: gestos con las puntas y voz.
import React from 'react';
import { Hand } from 'lucide-react';
import { T } from '../ui/piezas';
import { CasillaMenu, MenuBarra } from '../ui/MenuBarra';

const nota = { padding: '0 8px 6px 29px', color: T.suave, fontSize: '11px', lineHeight: 1.45 };

export default function MenuManosLibres({ gestos, voz, onGestos, onVoz }) {
  return (
    <MenuBarra icono={Hand} activo={gestos || voz} etiqueta="Manos libres: gestos con las puntas y voz" alinear="derecha" ancho={290} estiloBoton={{ flexShrink: 0 }}>
      <CasillaMenu marcada={gestos} onCambiar={onGestos}>Gestos con las puntas</CasillaMenu>
      <div style={nota}>
        Con HOLD encendido, junta las puntas:<br />
        2 veces, graba OL y pasa al siguiente.<br />
        3 veces, anota OL y espera las puntas invertidas.
      </div>
      <CasillaMenu marcada={voz} onCambiar={onVoz}>Voz</CasillaMenu>
      <div style={nota}>Dice el pad que toca y lo que se grabó.</div>
    </MenuBarra>
  );
}
