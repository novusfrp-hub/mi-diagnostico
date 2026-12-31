import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Boton, EstilosBase, Segmentado, T } from '../ui/piezas';
import { IconoCategoria } from './CatalogoEquipos';
import { CATEGORIAS_EQUIPO, datosCategoria, equipoRepetido, limpiarNombre, marcasDeCategoria, mismaMarca } from '../../utils/categoriasEquipo';

const campo = { width: '100%', height: '32px', padding: '0 10px', backgroundColor: T.fondo, border: `1px solid ${T.borde}`, borderRadius: '6px', color: T.texto, fontFamily: T.ui, fontSize: '13px' };
const rotulo = { display: 'block', marginBottom: '6px', color: T.boton, fontSize: '12px', fontWeight: 600 };

// Datos de un equipo: categoría, marca y nombre. Sin `equipo` crea uno; con `equipo` corrige los del guardado.
export default function ModalEquipo({ modelos, equipo = null, inicial, onGuardar, onCerrar }) {
  const [categoria, setCategoria] = useState(inicial.categoria);
  const [marca, setMarca] = useState(inicial.marca || marcasDeCategoria(modelos, inicial.categoria)[0]?.nombre || '');
  const [nombre, setNombre] = useState(inicial.nombre || '');
  const [escribir, setEscribir] = useState(false);
  const [todaLaMarca, setTodaLaMarca] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onCerrar(); } };
    document.addEventListener('keydown', tecla, true);
    return () => document.removeEventListener('keydown', tecla, true);
  }, [onCerrar]);

  // Al corregir se ofrecen todas las marcas: el equipo puede haber quedado en la categoría equivocada
  const marcas = marcasDeCategoria(modelos, equipo ? null : categoria).map(m => m.nombre);
  const escribiendo = escribir || marcas.length === 0;
  const opciones = equipo ? marcas.filter(m => !mismaMarca(m, equipo.marca)).concat(limpiarNombre(equipo.marca)).sort((a, b) => a.localeCompare(b)) : marcas;
  const hermanos = equipo ? modelos.filter(m => m.id !== equipo.id && mismaMarca(m.marca, equipo.marca)).length : 0;
  const marcaCorregida = !!equipo && escribiendo && !!limpiarNombre(marca) && limpiarNombre(marca) !== limpiarNombre(equipo.marca);

  const elegirCategoria = (id) => {
    setCategoria(id);
    setError('');
    if (equipo) return;
    setEscribir(false);
    setMarca(marcasDeCategoria(modelos, id)[0]?.nombre || '');
  };

  const elegirModo = (modo) => {
    setEscribir(modo === 'escribir');
    setMarca(equipo ? limpiarNombre(equipo.marca) : (modo === 'escribir' ? '' : marcas[0] || ''));
    setError('');
  };

  const guardar = async (e) => {
    e.preventDefault();
    const escrita = limpiarNombre(marca);
    // Si la marca ya existe se usa como está guardada, para no repetirla con otras mayúsculas
    const conocida = marcasDeCategoria(modelos).find(m => mismaMarca(m.nombre, escrita))?.nombre;
    const propia = equipo && mismaMarca(escrita, equipo.marca);
    const datos = { categoria, marca: propia ? escrita : (conocida || escrita), nombre: limpiarNombre(nombre) };
    if (!datos.marca || !datos.nombre) { setError('Escribe la marca y el nombre.'); return; }
    if (equipoRepetido(modelos, datos, equipo?.id)) { setError(`"${datos.marca} ${datos.nombre}" ya está en la librería. No se guardó nada.`); return; }
    setGuardando(true);
    setError('');
    const fallo = await onGuardar(datos, marcaCorregida && hermanos > 0 && todaLaMarca);
    if (fallo) { setGuardando(false); setError(fallo); }
  };

  return (
    <div
      className="bv-raiz"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !guardando) onCerrar(); }}
      style={{ position: 'absolute', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backgroundColor: 'rgba(0,0,0,0.75)', fontFamily: T.ui }}
    >
      <EstilosBase />
      <form
        role="dialog"
        aria-modal="true"
        aria-label={equipo ? 'Editar equipo' : 'Añadir equipo'}
        onSubmit={guardar}
        style={{ width: '100%', maxWidth: '440px', maxHeight: '100%', overflowY: 'auto', backgroundColor: T.panel, border: `1px solid ${T.borde}`, borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.6)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '44px', padding: '0 12px 0 16px', borderBottom: `1px solid ${T.borde}` }}>
          <h3 style={{ flex: 1, margin: 0, color: T.valor, fontSize: '16px', fontWeight: 600 }}>{equipo ? 'Editar equipo' : 'Añadir equipo'}</h3>
          <Boton icono={X} etiqueta="Cerrar" onClick={onCerrar} disabled={guardando} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px' }}>
          <div>
            <span style={rotulo}>Categoría</span>
            <div role="group" aria-label="Categoría" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              {CATEGORIAS_EQUIPO.map(c => (
                <Boton key={c.id} activo={c.id === categoria} onClick={() => elegirCategoria(c.id)} style={{ justifyContent: 'flex-start', gap: '8px', height: '32px' }}>
                  <IconoCategoria categoria={c.id} color={c.id === categoria ? T.activo : T.suave} />{c.singular}
                </Boton>
              ))}
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '6px' }}>
              <label htmlFor="equipo-marca" style={{ ...rotulo, marginBottom: 0 }}>Marca</label>
              {marcas.length > 0 && (
                <Segmentado
                  etiqueta="Cómo poner la marca"
                  opciones={[{ id: 'lista', label: 'Elegir' }, { id: 'escribir', label: equipo ? 'Corregir nombre' : 'Nueva marca' }]}
                  valor={escribiendo ? 'escribir' : 'lista'}
                  onCambiar={elegirModo}
                />
              )}
            </div>
            {escribiendo ? (
              <input id="equipo-marca" required value={marca} onChange={(e) => { setMarca(e.target.value); setError(''); }} placeholder="Nombre de la marca" style={campo} />
            ) : (
              <select id="equipo-marca" value={limpiarNombre(marca)} onChange={(e) => { setMarca(e.target.value); setError(''); }} style={campo}>
                {opciones.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            )}
            {marcaCorregida && hermanos > 0 && (
              <div style={{ marginTop: '8px' }}>
                <span style={{ display: 'block', marginBottom: '6px', color: T.suave, fontSize: '12px' }}>¿Dónde corrijo la marca &quot;{equipo.marca}&quot;?</span>
                <Segmentado
                  etiqueta="Dónde corregir la marca"
                  opciones={[{ id: 'uno', label: 'Solo este equipo' }, { id: 'todos', label: `Los ${hermanos + 1} de esa marca` }]}
                  valor={todaLaMarca ? 'todos' : 'uno'}
                  onCambiar={(v) => setTodaLaMarca(v === 'todos')}
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="equipo-nombre" style={rotulo}>Nombre del modelo</label>
            <input id="equipo-nombre" required value={nombre} onChange={(e) => { setNombre(e.target.value); setError(''); }} placeholder={`Ej: ${datosCategoria(categoria).ejemplo}`} style={campo} />
          </div>

          {error && <p role="alert" style={{ margin: 0, padding: '8px 10px', borderRadius: '6px', backgroundColor: T.avisoFondo, color: T.aviso, fontSize: '12px' }}>{error}</p>}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', padding: '12px 16px', borderTop: `1px solid ${T.borde}` }}>
          <Boton onClick={onCerrar} disabled={guardando}>Cancelar</Boton>
          <Boton type="submit" tono="primario" disabled={guardando}>{guardando ? 'Guardando...' : (equipo ? 'Guardar cambios' : 'Crear equipo')}</Boton>
        </div>
      </form>
    </div>
  );
}
