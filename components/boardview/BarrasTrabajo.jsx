// components/boardview/BarrasTrabajo.jsx
// Las dos barras fijas de Diagnóstico y Estudio (40 + 34 px). Nunca saltan de línea: lo que no se usa a cada
// momento está en los menús Ver, Foto y Más, y al dibujar la segunda barra cambia por la de dibujo.
// El zIndex deja los menús por encima de los avisos que flotan sobre la placa (112) y por debajo de los modales.
import React from 'react';
import {
  ArrowLeftRight, Check, ClipboardCheck, Edit3, Eye, FileText, FolderInput, FolderOpen, HelpCircle, Hexagon, Layers, Map, MoreHorizontal,
  MousePointer, Move, Play, RotateCcw, RotateCw, Save, Search, Trash2, Upload, X, Zap
} from 'lucide-react';
import { Barra, Boton, EstilosBase, Segmentado, T } from '../ui/piezas';
import { CasillaMenu, Elegir, GrupoMenu, MenuBarra, OpcionMenu, SeparadorMenu } from '../ui/MenuBarra';
import { FPC_CONNECTOR_PRESETS } from '../../utils/fpcConnectorPresets';
import ResultadosBusqueda from './ResultadosBusqueda';
import MenuPistas from './MenuPistas';

const CARAS = ['A', 'B'];
const VISTAS = [{ id: 'placa', label: 'Placa' }, { id: 'placa_esquema', label: 'Placa + esquema' }, { id: 'esquema', label: 'Esquema' }];
const HILOS = [{ id: 'activo', label: 'Activa' }, { id: 'todos', label: 'Todas' }, { id: 'off', label: 'Off' }];
const VISTAS_IC = [{ id: 'rayos_x', label: 'Rayos X' }, { id: 'solido', label: 'Sólido' }, { id: 'solo_pads', label: 'Solo Pads' }];
const TIPOS_DIBUJO = [
  { id: 'Capacitor', label: 'Cap (C)' },
  { id: 'Resistencia', label: 'Res (R)' },
  { id: 'Bobina', label: 'Bobina (L)' },
  { id: 'Diodo', label: 'Diodo (D)' },
  { id: 'IC', label: 'IC (U)' },
  { id: 'Conector', label: 'Conector FPC (J)' },
  { id: 'TestPoint', label: 'TestPoint' },
  { id: 'Transistor', label: 'Trans (Q)' }
];
const campo = {
  height: '26px', boxSizing: 'border-box', padding: '0 6px', minWidth: 0, borderRadius: '6px', border: `1px solid ${T.borde}`,
  backgroundColor: T.control, color: T.texto, fontFamily: T.ui, fontSize: '12px', fontWeight: 600
};

// Qué se esconde en pantallas estrechas. Siempre queda el icono o el menú equivalente.
function EstilosBarras() {
  return (
    <style>{`
      .bt-vista-estrecho, .bt-escala-estrecho, .bt-dibujo-estrecho { display: none; }
      @media (max-width: 1439px) { .bt-vista-ancho { display: none; } .bt-vista-estrecho { display: flex; } }
      @media (max-width: 1279px) {
        .bt-escala-ancho, .bt-dibujo-ancho, .bt-texto { display: none; }
        .bt-escala-estrecho, .bt-dibujo-estrecho { display: flex; }
      }
    `}</style>
  );
}

const Linea = () => <div style={{ width: '1px', height: '18px', flexShrink: 0, backgroundColor: T.borde }} />;
const Hueco = () => <div style={{ flex: 1 }} />;

function SelectorSector({ sector }) {
  const { actual, todas, TODAS, puedeVerTodas, disponibles, sugeridos, onElegir, onNuevo } = sector;
  const general = disponibles.find((s) => s.nombre === 'Placa Completa');
  return (
    <select
      value={todas ? TODAS : actual}
      aria-label="Sector de la placa"
      title="Sector de la placa que se ve"
      onChange={(e) => {
        if (e.target.value !== '__custom__') { onElegir(e.target.value); return; }
        const nombre = window.prompt('Nombre del nuevo sector (ej.: Backlight LCD):', '');
        if (nombre?.trim()) onNuevo(nombre.trim());
      }}
      style={{ ...campo, width: '170px', flexShrink: 1, cursor: 'pointer' }}
    >
      <optgroup label="Vista general">
        {puedeVerTodas && <option value={TODAS}>Todas · activa: {actual}</option>}
        <option value="Placa Completa">Placa Completa{general?.compsTotal ? ` (${general.compsTotal})` : ''}</option>
      </optgroup>
      <optgroup label="Sectores de este modelo">
        {disponibles.filter((s) => s.nombre !== 'Placa Completa').map((s) => (
          <option key={s.nombre} value={s.nombre}>{s.nombre} (A: {s.compsA} | B: {s.compsB})</option>
        ))}
      </optgroup>
      <optgroup label="Mapear nueva sección">
        {sugeridos.filter((p) => p !== 'Placa Completa' && !disponibles.some((d) => d.nombre === p)).map((p) => (
          <option key={p} value={p}>{p} (sin mapear)</option>
        ))}
        <option value="__custom__">Escribir nuevo sector...</option>
      </optgroup>
    </select>
  );
}

function BuscadorPlaca({ buscador }) {
  const { valor, onCambiar, inputRef, abierto, onAbrir, lineas, piezas, lugarDe, onLinea, onPieza } = buscador;
  return (
    <div style={{ position: 'relative', flex: '1 1 110px', minWidth: '90px', maxWidth: '300px' }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '26px', boxSizing: 'border-box', padding: '0 8px', backgroundColor: T.fondo, border: `1px solid ${T.borde}`, borderRadius: '6px' }}>
        <Search size={13} color={T.icono} aria-hidden="true" style={{ flexShrink: 0 }} />
        <input
          ref={inputRef}
          value={valor}
          placeholder="Buscar pieza o línea"
          aria-label="Buscar pieza o línea"
          title="Buscar pieza o línea (Ctrl + K)"
          onChange={(e) => { onCambiar(e.target.value); onAbrir(true); }}
          onFocus={() => onAbrir(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && piezas.length + lineas.length > 0) {
              const q = valor.trim().toLowerCase();
              if (lineas.length > 0 && !piezas[0]?.nombre.toLowerCase().startsWith(q)) onLinea(lineas[0].red);
              else onPieza(piezas[0]);
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              onAbrir(false);
              e.currentTarget.blur();
            }
          }}
          style={{ width: '100%', minWidth: 0, border: 'none', outline: 'none', backgroundColor: 'transparent', color: T.texto, fontFamily: T.ui, fontSize: '12px' }}
        />
        {valor && (
          <button type="button" title="Borrar búsqueda" aria-label="Borrar búsqueda" onClick={() => { onCambiar(''); onAbrir(false); }} style={{ display: 'flex', padding: 0, border: 'none', background: 'none', color: T.suave, cursor: 'pointer' }}>
            <X size={12} />
          </button>
        )}
      </label>
      {abierto && (
        <ResultadosBusqueda
          lineas={lineas} piezas={piezas} lugarDe={lugarDe} onLinea={onLinea} onPieza={onPieza}
          estilo={{ position: 'absolute', top: 'calc(100% + 4px)', right: 0, zIndex: 9999, width: '300px', maxHeight: '320px', overflowY: 'auto', borderRadius: '6px' }}
        />
      )}
    </div>
  );
}

export function BarraPrincipal({ nombreModelo, sector, cara, modo, buscador, guardado, pruebas, onAyuda, onCerrar }) {
  return (
    <div className="bv-raiz" style={{ position: 'relative', zIndex: 121, flexShrink: 0 }}>
      <EstilosBase />
      <EstilosBarras />
      <Barra>
        <Map size={14} color={T.activo} aria-hidden="true" style={{ flexShrink: 0 }} />
        <span title={nombreModelo} style={{ maxWidth: '160px', minWidth: '40px', flexShrink: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: T.valor, fontSize: '13px', fontWeight: 600, fontFamily: T.ui }}>
          {nombreModelo || 'Boardview'}
        </span>
        <SelectorSector sector={sector} />
        <Boton icono={FolderOpen} etiqueta="Explorador de sectores: ver, mover, renombrar o borrar" onClick={sector.onExplorar} />
        <Segmentado
          etiqueta={`Cara de la placa (A: ${cara.cantidad.A} piezas, B: ${cara.cantidad.B})`}
          opciones={CARAS.map((id) => ({ id, label: `Cara ${id}` }))}
          valor={cara.actual}
          onCambiar={cara.onCambiar}
        />
        <Linea />
        <Segmentado
          etiqueta="Modo"
          opciones={[{ id: 'vista', label: 'Consulta' }, { id: 'diagnostico', label: 'Diagnóstico' }, ...(modo.puedeEditar ? [{ id: 'mapeo', label: 'Estudio' }] : [])]}
          valor={modo.actual}
          onCambiar={modo.onCambiar}
        />
        <Hueco />
        <BuscadorPlaca buscador={buscador} />
        {pruebas && (
          <MenuBarra icono={ClipboardCheck} texto="Pruebas" etiqueta="Mediciones de la placa que estás probando" alinear="derecha" ancho={260}>
            {(cerrar) => (
              <>
                {pruebas.onPasar && (
                  <OpcionMenu icono={Check} title={`Copiar las mediciones de ${pruebas.escala} como valores sanos`} onClick={() => { cerrar(); pruebas.onPasar(); }}>Pasar a Placa Buena ({pruebas.escala})</OpcionMenu>
                )}
                <OpcionMenu icono={Trash2} tono="borrar" title="Borrar todas las mediciones de prueba para empezar otra placa" onClick={() => { cerrar(); pruebas.onLimpiar(); }}>Limpiar Pruebas</OpcionMenu>
              </>
            )}
          </MenuBarra>
        )}
        {guardado && (
          <Boton
            icono={guardado.pendiente || guardado.guardando ? Save : Check}
            tono={guardado.pendiente ? 'primario' : 'neutro'}
            etiqueta="Guardar la placa en línea: piezas, líneas, contorno, agujeros y mediciones (Ctrl + S). El esquema en PDF se guarda aparte, solo."
            disabled={guardado.guardando}
            onClick={guardado.onGuardar}
            style={{ flexShrink: 0, ...(guardado.pendiente ? {} : { color: guardado.vacia ? T.suave : T.ok }) }}
          >
            {guardado.guardando ? 'Guardando...' : guardado.pendiente ? 'Guardar placa' : guardado.vacia ? 'Sin placa todavía' : 'Placa guardada'}
          </Boton>
        )}
        <Boton icono={HelpCircle} etiqueta="Ayuda: funciones y atajos de teclado" onClick={onAyuda} />
        {onCerrar && <Boton icono={X} etiqueta="Cerrar" onClick={onCerrar} />}
      </Barra>
    </div>
  );
}

function Historial({ historial }) {
  return (
    <>
      <Boton icono={RotateCcw} etiqueta="Deshacer (Ctrl + Z)" disabled={!historial.hayAtras} onClick={historial.onDeshacer} />
      <Boton icono={RotateCw} etiqueta="Rehacer (Ctrl + Y)" disabled={!historial.hayDelante} onClick={historial.onRehacer} />
    </>
  );
}

function MenuVer({ ver }) {
  return (
    <MenuBarra icono={Eye} texto="Ver" etiqueta="Qué se muestra sobre la placa" ancho={232}>
      <GrupoMenu titulo="Hilos entre puntos de una línea">
        <Segmentado etiqueta="Hilos" opciones={HILOS} valor={ver.hilos} onCambiar={ver.onHilos} />
      </GrupoMenu>
      <GrupoMenu titulo="Integrados (IC)">
        <Segmentado etiqueta="Integrados" opciones={VISTAS_IC} valor={ver.ic} onCambiar={ver.onIc} />
      </GrupoMenu>
      <SeparadorMenu />
      <CasillaMenu marcada={ver.bordes} onCambiar={ver.onBordes}>Bordes</CasillaMenu>
      <CasillaMenu marcada={ver.nombres} onCambiar={ver.onNombres}>Nombres</CasillaMenu>
      {ver.onCarasJuntas && <CasillaMenu marcada={ver.carasJuntas} onCambiar={ver.onCarasJuntas} title="Ver a la vez la Cara A, la Cara B y la otra placa del equipo">Todas las caras</CasillaMenu>}
    </MenuBarra>
  );
}

function MenuMas({ mas }) {
  const { crear, secuencias, matriz, bandeja, caras, onLineasEsquema, onReasignar } = mas;
  if (!crear && !secuencias && !bandeja) return null;
  return (
    <MenuBarra icono={MoreHorizontal} texto={matriz?.activa ? `Matriz ${matriz.filas}×${matriz.columnas}` : 'Más'} activo={matriz?.activa} etiqueta="Más herramientas" ancho={250}>
      {(cerrar) => {
        const hacer = (accion) => () => { cerrar(); accion(); };
        return (
          <>
            {crear && (
              <>
                <OpcionMenu icono={Upload} title="Crear la placa desde el plano y el esquema en PDF (elige los dos a la vez) o desde un archivo Boardview (.pcb de XZZ, .bvr, .brd, .cad, .asc, .json). No se suben." onClick={hacer(crear.onArchivo)}>Crear desde PDF/CAD</OpcionMenu>
                <OpcionMenu icono={Map} title="Abrir una placa de demostración como vista temporal" onClick={hacer(crear.onDemo)}>Placa Demo</OpcionMenu>
                <OpcionMenu icono={FileText} title="Leer el esquema PDF y poner a cada pad su línea" onClick={hacer(onLineasEsquema)}>Líneas del esquema</OpcionMenu>
                <SeparadorMenu />
              </>
            )}
            {secuencias && <OpcionMenu icono={Play} activo={secuencias.abierta} dato={secuencias.cantidad || undefined} title={secuencias.titulo} onClick={hacer(secuencias.onAlternar)}>Secuencias</OpcionMenu>}
            {bandeja && <OpcionMenu icono={Layers} activo={bandeja.abierta} dato={bandeja.cantidad} title="Pines FPC para vincular y copiar mediciones" onClick={hacer(bandeja.onAlternar)}>Bandeja FPC</OpcionMenu>}
            {matriz && (
              <>
                <CasillaMenu marcada={matriz.activa} onCambiar={matriz.onActivar} title="Clonar la pieza en filas y columnas arrastrando el nodo que aparece en ella">Clonar en matriz</CasillaMenu>
                {matriz.activa && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0 8px 4px 29px', color: T.suave }}>
                    Filas
                    <input type="number" min="1" max="20" aria-label="Filas" value={matriz.filas} onChange={(e) => matriz.onFilas(Math.max(1, parseInt(e.target.value, 10) || 1))} style={{ ...campo, width: '46px' }} />
                    Columnas
                    <input type="number" min="1" max="20" aria-label="Columnas" value={matriz.columnas} onChange={(e) => matriz.onColumnas(Math.max(1, parseInt(e.target.value, 10) || 1))} style={{ ...campo, width: '46px' }} />
                  </div>
                )}
              </>
            )}
            {(caras || onReasignar) && <SeparadorMenu />}
            {caras && <OpcionMenu icono={ArrowLeftRight} disabled={caras.bloqueada} title="La Cara A es la que ves al abrir el equipo; la B va contra el marco. Púlsalo si están al revés" onClick={hacer(caras.onIntercambiar)}>Intercambiar caras</OpcionMenu>}
            {onReasignar && <OpcionMenu icono={FolderInput} title="Mover las fotos y piezas de este sector a otro, o cambiarle el nombre, sin perder nada" onClick={hacer(onReasignar)}>Mover a otro sector</OpcionMenu>}
          </>
        );
      }}
    </MenuBarra>
  );
}

function HerramientasDibujo({ dibujo, historial }) {
  const { tipo, onTipo, preset, onPreset, pines, onPines, continuo, onContinuo, onTerminar } = dibujo;
  const esConector = tipo === 'Conector' || tipo === 'Pin_FPC';
  const cfg = FPC_CONNECTOR_PRESETS[preset] || { minPines: 2, maxPines: 80 };
  return (
    <>
      <span className="bt-texto" style={{ color: T.suave }}>Dibujar</span>
      <Elegir clase="bt-dibujo" etiqueta="Qué se dibuja" opciones={TIPOS_DIBUJO} valor={esConector ? 'Conector' : tipo} onCambiar={onTipo} />
      {esConector && (
        <select
          value={tipo === 'Pin_FPC' ? 'pin_suelto' : preset}
          aria-label="Tipo de conector"
          title="Tipo de conector"
          onChange={(e) => onPreset(e.target.value)}
          style={{ ...campo, width: '110px', flexShrink: 1 }}
        >
          {Object.values(FPC_CONNECTOR_PRESETS).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          <option value="pin_suelto">Pin suelto</option>
        </select>
      )}
      {tipo === 'Conector' && preset !== 'libre' && (
        <label style={{ display: 'flex', alignItems: 'center', gap: '4px', color: T.suave }} title="Cantidad de pines. Se puede cambiar después sobre la foto">
          Pines
          <input
            type="number" min={cfg.minPines} max={cfg.maxPines} value={pines}
            onChange={(e) => onPines(Math.max(cfg.minPines, Math.min(cfg.maxPines, parseInt(e.target.value, 10) || cfg.minPines)))}
            style={{ ...campo, width: '48px' }}
          />
        </label>
      )}
      <label style={{ display: 'flex', alignItems: 'center', gap: '4px', color: T.boton, cursor: 'pointer' }} title="Seguir dibujando después de cada pieza">
        <input type="checkbox" checked={continuo} onChange={(e) => onContinuo(e.target.checked)} style={{ margin: 0, accentColor: T.primario }} />
        Ráfaga
      </label>
      <Linea />
      <Historial historial={historial} />
      <Hueco />
      <Boton icono={X} etiqueta="Dejar de dibujar y volver al puntero (Esc)" onClick={onTerminar}>Terminar</Boton>
    </>
  );
}

export function BarraHerramientas({ herramienta, dibujo, historial, ver, menuFoto, mas, vista, pistas, medicion }) {
  const { actual, editable, onPuntero, onMover, onDibujar, onContorno } = herramienta;
  return (
    <div className="bv-raiz" style={{ position: 'relative', zIndex: 120, flexShrink: 0, color: T.texto, fontFamily: T.ui, fontSize: '12px' }}>
      <Barra secundaria>
        {dibujo ? <HerramientasDibujo dibujo={dibujo} historial={historial} /> : (
          <>
            <Boton icono={MousePointer} activo={actual === 'select'} etiqueta="Puntero: seleccionar piezas y pads" onClick={onPuntero} />
            <Boton icono={Move} activo={actual === 'pan'} etiqueta="Mover vista sin mover piezas (también con el botón central del ratón)" onClick={onMover} />
            {editable && (
              <>
                <Boton icono={Edit3} etiqueta="Dibujar piezas sobre la foto" onClick={onDibujar}>Dibujar</Boton>
                <Boton icono={Hexagon} activo={actual === 'drawOutline'} etiqueta="Contorno PCB: trazar el borde y los agujeros de la placa" onClick={onContorno}><span className="bt-texto">Contorno</span></Boton>
              </>
            )}
            <Linea />
            <Historial historial={historial} />
            <Linea />
            <Elegir clase="bt-vista" etiqueta="Qué se ve" opciones={VISTAS} valor={vista.actual} onCambiar={vista.onCambiar} />
            <MenuVer ver={ver} />
            {menuFoto}
            <MenuMas mas={mas} />
            {pistas && <MenuPistas {...pistas} />}
            <Hueco />
            <Elegir clase="bt-escala" etiqueta="Escala: ponla igual que el dial del multímetro" opciones={medicion.escalas} valor={medicion.escala} onCambiar={medicion.onEscala} alinear="derecha" />
            <Boton
              icono={Zap} activo={medicion.hold} onClick={medicion.onHold} style={{ flexShrink: 0 }}
              etiqueta="HOLD graba solo cuando la lectura se queda quieta. OL no se graba solo: confírmalo con el botón o la tecla O."
            >HOLD</Boton>
            <Boton
              icono={Play} activo={medicion.enOrden} onClick={medicion.onEnOrden} style={{ flexShrink: 0 }}
              etiqueta={medicion.enOrden ? 'Volver al pad que toca (Esc para terminar)' : 'Medir en Orden: recorre los pads en el orden en que se crearon'}
            ><span className="bt-texto">Medir en Orden</span></Boton>
          </>
        )}
      </Barra>
    </div>
  );
}
