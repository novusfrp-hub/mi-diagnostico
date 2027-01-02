// components/boardview/MenuFoto.jsx
// Menú "Foto": la foto de la placa y la imagen del esquema, con su opacidad y sus archivos.
import React from 'react';
import { Image as ImageIcon, Link, Trash2, Upload } from 'lucide-react';
import { Segmentado, T } from '../ui/piezas';
import { CasillaMenu, GrupoMenu, MenuBarra, OpcionMenu, SeparadorMenu } from '../ui/MenuBarra';

// capa: { visible, onVisible, opacidad, onOpacidad, onSubir, onUrl, onEliminar, detalle }
export default function MenuFoto({ caraPlaca, pestana, onPestana, placa, esquema, puedeEditar, subiendo, eliminando }) {
  const esPlaca = pestana === 'placa';
  const capa = esPlaca ? placa : esquema;
  const ocupado = subiendo || eliminando;
  return (
    <MenuBarra icono={ImageIcon} texto={subiendo ? 'Subiendo...' : 'Foto'} etiqueta="Foto de la placa e imagen del esquema: mostrar, opacidad y subir" ancho={268}>
      {(cerrar) => (
        <>
          <div style={{ padding: '4px 8px' }}>
            <Segmentado
              etiqueta="Imagen de fondo"
              opciones={[{ id: 'placa', label: `Foto Cara ${caraPlaca}` }, { id: 'esquema', label: 'Imagen de esquema' }]}
              valor={pestana}
              onCambiar={onPestana}
            />
          </div>
          <CasillaMenu marcada={capa.visible} onCambiar={capa.onVisible}>{esPlaca ? 'Mostrar foto' : 'Mostrar esquema'}</CasillaMenu>
          {capa.visible && (
            <GrupoMenu titulo={`Opacidad ${Math.round(capa.opacidad * 100)}%`}>
              <input
                type="range" min="0.1" max="1" step="0.05" value={capa.opacidad} aria-label="Opacidad"
                onChange={(e) => capa.onOpacidad(parseFloat(e.target.value))}
                style={{ width: '100%', margin: 0, accentColor: T.primario }}
              />
            </GrupoMenu>
          )}
          {puedeEditar && (
            <>
              <SeparadorMenu />
              <OpcionMenu icono={Upload} disabled={ocupado} onClick={() => { capa.onSubir(); cerrar(); }}>{esPlaca ? 'Subir Foto' : 'Subir Esquema'}</OpcionMenu>
              <OpcionMenu icono={Link} onClick={() => { cerrar(); capa.onUrl(); }}>Usar un enlace</OpcionMenu>
              {capa.onEliminar && (
                <OpcionMenu icono={Trash2} tono="borrar" disabled={ocupado} onClick={() => { cerrar(); capa.onEliminar(); }}>
                  {eliminando ? 'Borrando...' : 'Eliminar'}
                </OpcionMenu>
              )}
            </>
          )}
          {capa.detalle && <span style={{ padding: '4px 8px', color: T.suave, fontSize: '11px' }}>{capa.detalle}</span>}
        </>
      )}
    </MenuBarra>
  );
}
