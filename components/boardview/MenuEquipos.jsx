// components/boardview/MenuEquipos.jsx
// Diagnóstico: qué equipo se está midiendo. Cada uno guarda sus mediciones aparte, aunque sean del mismo modelo.
import React, { useState } from 'react';
import { Check, Pencil, Plus, Smartphone, Trash2, X } from 'lucide-react';
import { Boton, T } from '../ui/piezas';
import { MenuBarra, OpcionMenu, SeparadorMenu } from '../ui/MenuBarra';

function CampoNombre({ inicial = '', etiqueta, onAceptar, onCancelar }) {
  const [texto, setTexto] = useState(inicial);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onAceptar(texto); }} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
      <input
        autoFocus value={texto} maxLength={40} placeholder="N.º de orden o cliente" aria-label={etiqueta}
        onFocus={(e) => e.target.select()} onChange={(e) => setTexto(e.target.value)}
        style={{ flex: 1, minWidth: 0, height: '26px', boxSizing: 'border-box', padding: '0 8px', borderRadius: '6px', border: `1px solid ${T.borde}`, backgroundColor: T.fondo, color: T.texto, fontFamily: T.ui, fontSize: '12px' }}
      />
      <Boton icono={Check} etiqueta="Aceptar" onClick={() => onAceptar(texto)} />
      <Boton icono={X} etiqueta="Cancelar" onClick={onCancelar} />
    </form>
  );
}

function ListaEquipos({ equipos, pruebas, cerrar }) {
  const [editando, setEditando] = useState(null); // id del equipo, o 'nuevo'
  const medidos = (n) => `${n} ${n === 1 ? 'pad medido' : 'pads medidos'}`;
  return (
    <>
      {equipos && equipos.lista.map((e) => (editando === e.id ? (
        <CampoNombre key={e.id} inicial={e.nombre} etiqueta="Nombre del equipo" onAceptar={(t) => { equipos.renombrar(e.id, t); setEditando(null); }} onCancelar={() => setEditando(null)} />
      ) : (
        <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <OpcionMenu icono={Smartphone} activo={e.id === equipos.activo} dato={equipos.contar(e.id)} title={`Medir "${e.nombre}" (${medidos(equipos.contar(e.id))})`} onClick={() => { cerrar(); equipos.elegir(e.id); }}>
              <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.nombre}</span>
            </OpcionMenu>
          </div>
          <Boton icono={Pencil} etiqueta={`Cambiar el nombre de "${e.nombre}"`} onClick={() => setEditando(e.id)} />
          <Boton
            icono={Trash2} tono="borrar" etiqueta={`Borrar "${e.nombre}" y sus mediciones`}
            onClick={() => { if (window.confirm(`¿Borrar "${e.nombre}" con sus mediciones (${medidos(equipos.contar(e.id))})? No se puede deshacer. Los valores sanos no cambian.`)) equipos.borrar(e.id); }}
          />
        </div>
      )))}
      {equipos && (editando === 'nuevo'
        ? <CampoNombre etiqueta="Nombre del equipo nuevo" onAceptar={(t) => { cerrar(); equipos.crear(t); }} onCancelar={() => setEditando(null)} />
        : <OpcionMenu icono={Plus} title="Empezar a medir otro equipo de este modelo, sin borrar el actual" onClick={() => setEditando('nuevo')}>Nuevo equipo</OpcionMenu>)}
      {equipos && <SeparadorMenu />}
      {pruebas.onPasar && (
        <OpcionMenu icono={Check} title={`Copiar las mediciones de ${pruebas.escala} como valores sanos`} onClick={() => { cerrar(); pruebas.onPasar(); }}>Pasar a Placa Buena ({pruebas.escala})</OpcionMenu>
      )}
      <OpcionMenu icono={Trash2} tono="borrar" title="Borrar las mediciones de este equipo en el sector que ves" onClick={() => { cerrar(); pruebas.onLimpiar(); }}>Limpiar mediciones del sector</OpcionMenu>
    </>
  );
}

export default function MenuEquipos({ pruebas }) {
  const { equipos } = pruebas; // null en la vista temporal: ahí no se guarda nada
  const nombre = equipos?.lista.find((e) => e.id === equipos.activo)?.nombre || 'Pruebas';
  return (
    <MenuBarra
      icono={Smartphone} etiqueta={`Equipo que estás midiendo: ${nombre}`} alinear="derecha" ancho={290}
      texto={<span style={{ display: 'block', maxWidth: '130px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nombre}</span>}
    >
      {(cerrar) => <ListaEquipos equipos={equipos} pruebas={pruebas} cerrar={cerrar} />}
    </MenuBarra>
  );
}
