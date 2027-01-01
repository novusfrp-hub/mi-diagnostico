// components/boardview/ModalAjusteConector.jsx
// Ajusta los pines de un conector FPC sobre la foto: cantidad, filas, márgenes, patas y numeración, con vista previa.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { aplicarConfigConector, leerConfigConector, pinesConDatosQuePierde, seRecoloca } from '../../utils/fpcConnectorPresets';

const MONO = "Consolas, 'JetBrains Mono', monospace";
const ESQUINAS = [['TL', 'Arriba a la izquierda'], ['TR', 'Arriba a la derecha'], ['BL', 'Abajo a la izquierda'], ['BR', 'Abajo a la derecha']];
const seccion = { display: 'flex', flexDirection: 'column', gap: '8px', paddingBottom: '12px', borderBottom: '1px solid #1f242d' };
const rotulo = { fontSize: '12px', color: '#8b92a5' };
const campo = {
  height: '26px', boxSizing: 'border-box', backgroundColor: '#161920', border: '1px solid #1f242d', borderRadius: '6px',
  color: '#f3f4f6', fontSize: '12px', padding: '0 8px'
};
const boton = (activo) => ({
  height: '24px', padding: '0 8px', border: `1px solid ${activo ? '#2b4c7e' : 'transparent'}`, borderRadius: '4px',
  backgroundColor: activo ? '#162032' : 'transparent', color: activo ? '#93c5fd' : '#cbd5e1', fontSize: '12px', fontWeight: 600, cursor: 'pointer'
});

function Fila({ texto, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
      <span style={rotulo}>{texto}</span>
      {children}
    </div>
  );
}

function Deslizador({ texto, valor, min, max, onCambiar, titulo }) {
  return (
    <label title={titulo} style={{ display: 'grid', gridTemplateColumns: '92px 1fr 42px', alignItems: 'center', gap: '8px' }}>
      <span style={rotulo}>{texto}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={0.002}
        value={valor}
        onChange={(e) => onCambiar(parseFloat(e.target.value))}
        style={{ width: '100%', minWidth: 0, accentColor: '#3b82f6', cursor: 'pointer' }}
      />
      <span style={{ fontFamily: MONO, fontSize: '12px', color: '#e5e7eb', textAlign: 'right' }}>{(valor * 100).toFixed(1)}</span>
    </label>
  );
}

export default function ModalAjusteConector({ comp, onPreviewChange, onAplicar, onCancelar }) {
  const [inicial] = useState(() => leerConfigConector(comp));
  const [cfg, setCfg] = useState(inicial);
  const [recoloca] = useState(() => seRecoloca(comp));
  const [textoPines, setTextoPines] = useState(null); // null: no se está escribiendo
  const poner = (cambio) => setCfg((c) => ({ ...c, ...cambio }));

  // Se abre en el lado donde no tapa el conector. Después se puede mover desde la cabecera, sin volver a dibujar React.
  const panelRef = useRef(null);
  const arrastreRef = useRef(null);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const area = panel.offsetParent?.getBoundingClientRect();
    const pieza = document.querySelector(`#svg-boardview [data-comp-id="${CSS.escape(comp.id)}"]`)?.getBoundingClientRect();
    if (!area || !pieza) return;
    const libreIzq = pieza.left - area.left;
    const libreDer = area.right - pieza.right;
    panel.style.left = `${libreDer > libreIzq ? Math.max(14, area.width - panel.offsetWidth - 14) : 14}px`;
  }, [comp.id]);
  const mover = (e) => {
    const inicio = arrastreRef.current;
    if (!inicio) return;
    const panel = panelRef.current;
    const area = panel.offsetParent;
    panel.style.left = `${Math.min(area.clientWidth - 60, Math.max(60 - panel.offsetWidth, inicio.left + e.clientX - inicio.x))}px`;
    panel.style.top = `${Math.min(area.clientHeight - 40, Math.max(0, inicio.top + e.clientY - inicio.y))}px`;
  };

  const potencia = cfg.extremos === 'potencia';
  const minimo = potencia ? 4 : 2;

  const resultado = useMemo(() => aplicarConfigConector(comp, cfg), [comp, cfg]);
  const pierde = useMemo(() => pinesConDatosQuePierde(comp, resultado.pads), [comp, resultado]);

  useEffect(() => {
    onPreviewChange({ compId: resultado.id, pads: resultado.pads });
  }, [resultado, onPreviewChange]);

  const cambiarPines = (texto) => {
    setTextoPines(texto);
    const n = parseInt(texto, 10);
    if (n >= minimo && n <= 120) poner({ pines: n });
  };
  const cambiarFilas = (filas) => poner(filas === 1
    ? { filas, largo: Math.min(0.9, Math.max(cfg.largo, 0.5)), borde: 0.2 }
    : { filas, largo: Math.min(cfg.largo, 0.28), borde: 0.06 });
  const cambiarPatas = (si) => poner(si
    ? { extremos: 'patas', anchoExtremo: 0.06, margenIni: Math.max(0.08, cfg.margenIni), margenFin: Math.max(0.08, cfg.margenFin) }
    : { extremos: 'nada' });

  const porFila = Math.ceil(cfg.pines / 2);
  const numeraciones = [
    ['corrida', `1 a ${porFila} en una fila, ${porFila + 1} a ${cfg.pines} en la otra`],
    ['alterna', 'Impares en una fila, pares en la otra'],
    ['vuelta', `1 a ${porFila} y vuelve por la otra fila`]
  ];

  return (
    <div
      ref={panelRef}
      className="interactive-handle"
      role="dialog"
      aria-label={`Ajustar pines de ${comp.nombre}`}
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: 'absolute', top: '52px', left: '14px', width: '310px', maxHeight: 'calc(100% - 88px)', zIndex: 55,
        display: 'flex', flexDirection: 'column', overflow: 'hidden', pointerEvents: 'auto',
        backgroundColor: '#111317', border: '1px solid #1f242d', borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
        color: '#e5e7eb', fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
      }}
    >
      <div
        title="Arrastra para mover el panel"
        onPointerDown={(e) => {
          if (e.target.closest('button')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          arrastreRef.current = { x: e.clientX, y: e.clientY, left: panelRef.current.offsetLeft, top: panelRef.current.offsetTop };
        }}
        onPointerMove={mover}
        onPointerUp={() => { arrastreRef.current = null; }}
        onPointerCancel={() => { arrastreRef.current = null; }}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '38px', padding: '0 8px 0 12px', borderBottom: '1px solid #1f242d', flexShrink: 0, cursor: 'move', touchAction: 'none', userSelect: 'none' }}
      >
        <span style={{ fontSize: '13px', fontWeight: 600, color: '#f3f4f6' }}>
          Ajustar pines de <span style={{ fontFamily: MONO }}>{comp.nombre}</span>
        </span>
        <button type="button" onClick={onCancelar} title="Cancelar (Esc)" aria-label="Cancelar" style={{ background: 'none', border: 'none', color: '#8b92a5', cursor: 'pointer', padding: '4px', display: 'flex' }}>
          <X size={14} />
        </button>
      </div>

      <div style={{ padding: '12px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={seccion}>
          <Fila texto={potencia ? 'Pines, con los 2 de potencia' : 'Cantidad de pines'}>
            <input
              type="number"
              aria-label="Cantidad de pines"
              min={minimo}
              max={120}
              value={textoPines ?? cfg.pines}
              onChange={(e) => cambiarPines(e.target.value)}
              onBlur={() => setTextoPines(null)}
              style={{ ...campo, width: '64px', fontFamily: MONO, textAlign: 'right' }}
            />
          </Fila>
          <Fila texto="Filas">
            <div style={{ display: 'flex', gap: '2px', padding: '1px', border: '1px solid #1f242d', borderRadius: '6px' }}>
              {[2, 1].map((f) => <button key={f} type="button" aria-pressed={cfg.filas === f} onClick={() => cfg.filas !== f && cambiarFilas(f)} style={boton(cfg.filas === f)}>{f}</button>)}
            </div>
          </Fila>
          {!potencia && (
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
              <span style={rotulo}>Patas de las 4 esquinas (GND)</span>
              <input type="checkbox" checked={cfg.extremos === 'patas'} onChange={(e) => cambiarPatas(e.target.checked)} style={{ accentColor: '#3b82f6' }} />
            </label>
          )}
        </div>

        <div style={seccion}>
          <Deslizador texto="Margen inicio" titulo="Espacio entre el extremo del pin 1 y los pines" valor={cfg.margenIni} min={0} max={0.45} onCambiar={(v) => poner({ margenIni: v })} />
          <Deslizador texto="Margen final" titulo="Espacio en el otro extremo" valor={cfg.margenFin} min={0} max={0.45} onCambiar={(v) => poner({ margenFin: v })} />
          <Deslizador texto="Desde el borde" titulo="Cuánto se meten las filas hacia el centro" valor={cfg.borde} min={0} max={0.45} onCambiar={(v) => poner({ borde: v })} />
          <Deslizador texto="Largo del pin" valor={cfg.largo} min={0.05} max={cfg.filas === 2 ? 0.5 : 1} onCambiar={(v) => poner({ largo: v })} />
          <Deslizador texto="Ancho del pin" titulo="Parte del espacio de cada pin que ocupa el metal" valor={cfg.ancho} min={0.1} max={1} onCambiar={(v) => poner({ ancho: v })} />
          {cfg.extremos !== 'nada' && (
            <Deslizador texto={potencia ? 'Ancho potencia' : 'Ancho de patas'} valor={cfg.anchoExtremo} min={0.01} max={0.3} onCambiar={(v) => poner({ anchoExtremo: v })} />
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <Fila texto="Dónde está el pin 1">
            <div style={{ display: 'grid', gridTemplateColumns: '28px 28px', gap: '2px', padding: '2px', border: '1px solid #1f242d', borderRadius: '6px' }}>
              {ESQUINAS.map(([id, nombre]) => {
                const activa = cfg.inicio === id;
                return (
                  <button key={id} type="button" title={nombre} aria-label={`Pin 1 ${nombre.toLowerCase()}`} aria-pressed={activa} onClick={() => poner({ inicio: id })} style={{ ...boton(activa), ...(activa ? {} : { borderColor: '#1f242d' }), padding: 0, height: '18px', fontFamily: MONO, fontSize: '11px' }}>
                    {activa ? '1' : ''}
                  </button>
                );
              })}
            </div>
          </Fila>
          {cfg.filas === 2 && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={rotulo}>Numeración</span>
              <select value={cfg.numeracion} onChange={(e) => poner({ numeracion: e.target.value })} style={{ ...campo, width: '100%' }}>
                {numeraciones.map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
              </select>
            </label>
          )}
          {recoloca && (
            <p style={{ margin: 0, color: '#f59e0b', fontSize: '12px', lineHeight: 1.4 }}>
              Estos pines no estaban en filas parejas. Al aplicar se colocan como se ve en la foto.
            </p>
          )}
          {pierde.length > 0 && (
            <p role="alert" style={{ margin: 0, padding: '6px 8px', borderRadius: '6px', backgroundColor: '#261c0c', color: '#f59e0b', fontSize: '12px', lineHeight: 1.4 }}>
              Se {pierde.length === 1 ? 'quita 1 pin' : `quitan ${pierde.length} pines`} con línea o medición: {pierde.slice(0, 8).join(', ')}{pierde.length > 8 ? '…' : ''}
            </p>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderTop: '1px solid #1f242d', flexShrink: 0 }}>
        <button type="button" onClick={() => setCfg(inicial)} title="Volver a como estaba al abrir" aria-label="Volver a como estaba al abrir" style={{ ...campo, width: '26px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#cbd5e1', cursor: 'pointer', marginRight: 'auto' }}>
          <RotateCcw size={13} />
        </button>
        <button type="button" onClick={onCancelar} style={{ ...campo, color: '#cbd5e1', fontWeight: 600, cursor: 'pointer' }}>Cancelar</button>
        <button type="button" onClick={() => onAplicar(resultado)} style={{ ...campo, display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#2563eb', borderColor: '#2563eb', color: '#ffffff', fontWeight: 600, cursor: 'pointer' }}>
          <Check size={13} /> Aplicar
        </button>
      </div>
    </div>
  );
}
