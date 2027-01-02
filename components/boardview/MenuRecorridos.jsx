// components/boardview/MenuRecorridos.jsx
// Botón "Medir en Orden": elegir qué se mide (toda la cara o un recorrido) y, en Estudio, crear, editar o borrar recorridos.
import React from 'react';
import { CircuitBoard, Pencil, Play, Plus, Route, Trash2 } from 'lucide-react';
import { Boton } from '../ui/piezas';
import { MenuBarra, OpcionMenu, SeparadorMenu } from '../ui/MenuBarra';

export default function MenuRecorridos({ midiendo, recorridoId, lista, contar, totalCara, cara, onMedir, edicion }) {
  const texto = <span className="bt-texto">Medir en Orden</span>;
  // Sin recorridos ni permiso para crearlos no hay nada que elegir
  if (lista.length === 0 && !edicion) {
    return (
      <Boton
        icono={Play} activo={midiendo} onClick={() => onMedir(null)} style={{ flexShrink: 0 }}
        etiqueta={midiendo ? 'Volver al pad que toca (Esc para terminar)' : 'Medir en Orden: recorre los pads de la cara en el orden en que se crearon'}
      >{texto}</Boton>
    );
  }
  return (
    <MenuBarra icono={Play} texto={texto} activo={midiendo} etiqueta="Medir en Orden: toda la cara o un recorrido (Esc para terminar)" alinear="derecha" ancho={280} estiloBoton={{ flexShrink: 0 }}>
      {(cerrar) => {
        const hacer = (accion) => () => { cerrar(); accion(); };
        return (
          <>
            <OpcionMenu icono={CircuitBoard} activo={midiendo && !recorridoId} dato={totalCara} title="Todos los pads de esta cara, en el orden en que se crearon" onClick={hacer(() => onMedir(null))}>Toda la Cara {cara}</OpcionMenu>
            {lista.length > 0 && <SeparadorMenu />}
            {lista.map((r) => (
              <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <OpcionMenu icono={Route} activo={midiendo && recorridoId === r.id} dato={contar(r)} title={`Medir solo los pads de "${r.nombre}", en su orden`} onClick={hacer(() => onMedir(r.id))}>
                    <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.nombre}</span>
                  </OpcionMenu>
                </div>
                {edicion && (
                  <>
                    <Boton icono={Pencil} etiqueta={`Editar "${r.nombre}"`} onClick={hacer(() => edicion.onEditar(r))} />
                    <Boton icono={Trash2} tono="borrar" etiqueta={`Borrar "${r.nombre}"`} onClick={hacer(() => edicion.onBorrar(r))} />
                  </>
                )}
              </div>
            ))}
            {edicion && (
              <>
                <SeparadorMenu />
                <OpcionMenu icono={Plus} title="Elegir qué pads medir y en qué orden" onClick={hacer(edicion.onNuevo)}>Nuevo recorrido</OpcionMenu>
              </>
            )}
          </>
        );
      }}
    </MenuBarra>
  );
}
