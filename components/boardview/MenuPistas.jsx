// components/boardview/MenuPistas.jsx
// Línea activa y herramientas de sus pistas. Solo aparece cuando hay una línea elegida.
import React from 'react';
import { ArrowLeftRight, Play, RotateCcw, Share2, Square, Trash2 } from 'lucide-react';
import { Boton, Segmentado, T } from '../ui/piezas';
import { GrupoMenu, MenuBarra, OpcionMenu, SeparadorMenu } from '../ui/MenuBarra';

const MODOS = [
  { id: 'secuencial', label: '1→N' },
  { id: 'mst', label: 'Auto' },
  { id: 'manual', label: 'Manual' }
];
const EXPLICA = {
  secuencial: 'Une los pads en el orden en que se crearon.',
  mst: 'Une cada pad con el más cercano.',
  manual: 'Tú eliges qué pads se unen.'
};

export default function MenuPistas({ linea, editable, config, uniendo, onModo, onUnir, onLimpiar, onRestaurarCodos, onInvertirFlujo, animando, onAnimar }) {
  const nombre = { maxWidth: '150px', fontFamily: T.mono };
  if (!editable) {
    return (
      <span title={`Línea activa: ${linea}`} style={{ ...nombre, minWidth: 0, color: T.valor, fontSize: '12px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{linea}</span>
    );
  }
  if (uniendo) return <Boton icono={Share2} activo etiqueta="Clic en Pad 1, Pad 2, Pad 3... para unirlos en orden. Clic en un pad ya unido abre otra rama" onClick={onUnir}>Dejar de unir (Esc)</Boton>;
  const modo = config.modo || 'mst';
  const tieneCodos = config.nodos && Object.keys(config.nodos).length > 0;
  return (
    <MenuBarra icono={Share2} texto={linea} etiqueta={`Pistas de la línea ${linea}`} estiloBoton={nombre} ancho={232}>
      {(cerrar) => (
        <>
          <GrupoMenu titulo="Cómo se unen los pads">
            <Segmentado etiqueta="Cómo se unen los pads" opciones={MODOS} valor={modo} onCambiar={onModo} />
            <span style={{ color: T.suave, fontSize: '11px' }}>{EXPLICA[modo]}</span>
          </GrupoMenu>
          <SeparadorMenu />
          <OpcionMenu icono={Share2} title="Clic en Pad 1, Pad 2, Pad 3... para unirlos en orden. Esc para salir" onClick={() => { cerrar(); onUnir(); }}>Unir Pistas</OpcionMenu>
          <OpcionMenu icono={animando ? Square : Play} onClick={() => { cerrar(); onAnimar(); }}>{animando ? 'Detener animación' : 'Animar recorrido'}</OpcionMenu>
          <OpcionMenu icono={ArrowLeftRight} dato={config.sentido === -1 ? 'invertido' : 'normal'} onClick={onInvertirFlujo}>Invertir flujo</OpcionMenu>
          {tieneCodos && <OpcionMenu icono={RotateCcw} title="Quita los codos movidos a mano y conserva las uniones" onClick={() => { cerrar(); onRestaurarCodos(); }}>Restaurar codos</OpcionMenu>}
          <SeparadorMenu />
          <OpcionMenu icono={Trash2} tono="borrar" title="Borra solo las pistas de esta línea, sin tocar pads ni mediciones" onClick={() => { cerrar(); onLimpiar(); }}>Limpiar Pistas</OpcionMenu>
        </>
      )}
    </MenuBarra>
  );
}
