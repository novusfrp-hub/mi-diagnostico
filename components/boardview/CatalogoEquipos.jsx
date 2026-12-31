import React from 'react';
import { ChevronRight, Gamepad2, Gpu, Laptop, Plus, Smartphone } from 'lucide-react';
import { Boton, EstilosBase, T } from '../ui/piezas';
import { CATEGORIAS_EQUIPO, buscarEquipos, categoriaDeEquipo, datosCategoria, marcasDeCategoria } from '../../utils/categoriasEquipo';

const ICONOS = { celular: Smartphone, computadora: Laptop, video: Gpu, consola: Gamepad2 };

export function IconoCategoria({ categoria, size = 14, color = T.suave }) {
  const Icono = ICONOS[categoria] || Smartphone;
  return <Icono size={size} color={color} aria-hidden="true" style={{ flexShrink: 0 }} />;
}

// Solo navega: lleva a las marcas de otra categoría. Los datos de un equipo se corrigen en ModalEquipo.
export function MenuCategorias({ valor, onIr }) {
  return (
    <select
      value={valor}
      onChange={(e) => onIr(e.target.value)}
      title="Ir a otra categoría"
      aria-label="Ir a otra categoría"
      style={{ height: '26px', padding: '0 6px', borderRadius: '6px', border: `1px solid ${T.borde}`, backgroundColor: T.control, color: T.boton, fontFamily: T.ui, fontSize: '12px', cursor: 'pointer' }}
    >
      {CATEGORIAS_EQUIPO.map(c => <option key={c.id} value={c.id}>{c.plural}</option>)}
    </select>
  );
}

function Fila({ categoria, titulo, detalle, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={titulo}
      style={{
        display: 'flex', alignItems: 'center', gap: '8px', width: '100%', minWidth: 0, minHeight: '40px', padding: '6px 10px',
        borderRadius: '6px', border: `1px solid ${T.borde}`, backgroundColor: T.control, color: T.valor,
        fontFamily: T.ui, fontSize: '13px', fontWeight: 600, textAlign: 'left', cursor: 'pointer'
      }}
    >
      <IconoCategoria categoria={categoria} />
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{titulo}</span>
      <span style={{ flexShrink: 0, color: T.suave, fontSize: '11px', fontWeight: 400 }}>{detalle}</span>
      <ChevronRight size={13} color={T.icono} aria-hidden="true" style={{ flexShrink: 0 }} />
    </button>
  );
}

const rejilla = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 230px), 1fr))', gap: '8px' };
const aviso = { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '10px', padding: '12px 0', color: T.suave, fontSize: '12px' };

// Primera pantalla de la librería: pestañas de categoría, sus marcas y el buscador de todos los equipos
export default function CatalogoEquipos({ modelos, categoria, busqueda, puedeEditar, onCategoria, onMarca, onModelo, onAgregar }) {
  const texto = busqueda.trim();
  const encontrados = texto ? buscarEquipos(modelos, texto) : [];
  const marcas = marcasDeCategoria(modelos, categoria);
  const cuantos = {};
  modelos.forEach(m => { const id = categoriaDeEquipo(m); cuantos[id] = (cuantos[id] || 0) + 1; });

  return (
    <div className="bv-raiz" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', fontFamily: T.ui }}>
      <EstilosBase />
      <div role="group" aria-label="Categoría de equipos" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', padding: '6px 16px', backgroundColor: T.barra, borderBottom: `1px solid ${T.borde}`, flexShrink: 0 }}>
        {CATEGORIAS_EQUIPO.map(c => {
          const activa = !texto && c.id === categoria;
          return (
            <Boton key={c.id} activo={activa} onClick={() => onCategoria(c.id)}>
              <IconoCategoria categoria={c.id} size={13} color={activa ? T.activo : T.suave} />
              {c.plural}
              <span style={{ color: activa ? T.activo : T.suave, fontWeight: 400 }}>{cuantos[c.id] || 0}</span>
            </Boton>
          );
        })}
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '12px 16px' }}>
        {texto ? (
          encontrados.length > 0 ? (
            <div style={rejilla}>
              {encontrados.map(m => (
                <Fila key={m.id} categoria={categoriaDeEquipo(m)} titulo={m.nombre} detalle={m.marca} onClick={() => onModelo(m)} />
              ))}
            </div>
          ) : (
            <div style={aviso}>
              <span>Ningún equipo coincide con &quot;{texto}&quot; en ninguna categoría.</span>
              {puedeEditar && <Boton icono={Plus} onClick={() => onAgregar(texto)}>Añadir equipo</Boton>}
            </div>
          )
        ) : marcas.length > 0 ? (
          <div style={rejilla}>
            {marcas.map(m => (
              <Fila key={m.nombre} categoria={categoria} titulo={m.nombre} detalle={`${m.modelos.length} ${m.modelos.length === 1 ? 'modelo' : 'modelos'}`} onClick={() => onMarca(m.nombre)} />
            ))}
          </div>
        ) : (
          <div style={aviso}>
            <span>{datosCategoria(categoria).vacio}</span>
            {puedeEditar && <Boton icono={Plus} onClick={() => onAgregar('')}>Añadir equipo</Boton>}
          </div>
        )}
      </div>
    </div>
  );
}
