// components/boardview/PanelConfirmarPads.jsx
// Guía para resolver con el multímetro los pads que el esquema deja en duda (Modo Estudio).
// Lo que falta se calcula de la propia placa: deshacer con Ctrl + Z devuelve la pieza a la lista.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, LocateFixed } from 'lucide-react';
import { Boton, EstilosBase, Etiqueta, Panel, Seccion, T } from '../ui/piezas';
import { cruzarEsquema } from '../../utils/esquemaAPlaca';
import { crearReferencias, esBga, preguntasDe, resolverPad, siguientePendiente, uneSusLados } from '../../utils/confirmarPads';

const cara = (comp) => comp.cara || 'A';
const Red = ({ children }) => <span style={{ fontFamily: T.mono, fontWeight: 600, color: T.valor, overflowWrap: 'anywhere' }}>{children}</span>;

/** La pieza como se ve en la placa. Los pads entre los que hay que elegir se pulsan. */
function DibujoPieza({ comp, elegibles, onElegir }) {
  const x1 = Math.min(0, ...comp.pads.map((p) => p.x_rel));
  const y1 = Math.min(0, ...comp.pads.map((p) => p.y_rel));
  const w = Math.max(comp.w, ...comp.pads.map((p) => p.x_rel + p.w)) - x1;
  const h = Math.max(comp.h, ...comp.pads.map((p) => p.y_rel + p.h)) - y1;
  const u = Math.max(w / 270, h / 150);
  return (
    <svg role="group" aria-label={`Pads de ${comp.nombre}`} viewBox={`${x1 - 4 * u} ${y1 - 4 * u} ${w + 8 * u} ${h + 8 * u}`} style={{ display: 'block', width: '100%', height: '158px', backgroundColor: T.fondo, border: `1px solid ${T.borde}`, borderRadius: '6px' }}>
      <rect x={x1} y={y1} width={w} height={h} fill="none" stroke={T.icono} vectorEffect="non-scaling-stroke" />
      {comp.pads.map((pad, i) => {
        const turno = elegibles.indexOf(i);
        const medidas = { x: pad.x_rel, y: pad.y_rel, width: pad.w, height: pad.h, rx: pad.forma === 'circle' ? pad.w / 2 : 0 };
        if (turno < 0) return <rect key={pad.id} {...medidas} fill={T.borde} />;
        const elegir = () => onElegir(i);
        return (
          <g
            key={pad.id}
            className="bv-pad-elegible"
            role="button"
            tabIndex={0}
            aria-label={`Pita el pad ${turno + 1}`}
            style={{ cursor: 'pointer' }}
            onClick={elegir}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); elegir(); } }}
          >
            <rect {...medidas} fill={T.activoFondo} stroke="#60a5fa" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <text x={pad.x_rel + pad.w / 2} y={pad.y_rel + pad.h / 2} textAnchor="middle" dominantBaseline="central" fill={T.activo} style={{ fontFamily: T.mono, fontWeight: 600, fontSize: `${Math.min(pad.w * 0.8, pad.h * 0.8, 22 * u)}px` }}>{turno + 1}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function PanelConfirmarPads({ componentes, redes, onAsignar, onEnfocar, onCerrar }) {
  const [elegida, setElegida] = useState(null); // id de la pieza en pantalla; si ya no está pendiente, toca la más cercana
  const [desde, setDesde] = useState(null);
  const [saltadas, setSaltadas] = useState(() => new Set());
  const [medida, setMedida] = useState({ id: null, n: 0 });
  const [ultima, setUltima] = useState(null);
  const [verLista, setVerLista] = useState(false);

  const lista = useMemo(() => {
    const referencias = crearReferencias(componentes);
    return cruzarEsquema(componentes, redes).pendientes
      .map((p) => ({ ...p, preguntas: preguntasDe(p, referencias), tapada: esBga(p.comp) }))
      .filter((p) => p.preguntas.length > 0);
  }, [componentes, redes]);
  const [total] = useState(lista.length);

  const deshecha = ultima?.completa && lista.find((p) => p.comp.id === ultima.id); // Ctrl + Z la devolvió
  const actual = lista.find((p) => p.comp.id === elegida) || deshecha || siguientePendiente(lista.filter((p) => !saltadas.has(p.comp.id)), desde);
  const n = actual && medida.id === actual.comp.id ? Math.min(medida.n, actual.preguntas.length - 1) : 0;
  const pregunta = actual?.preguntas[n];
  const referencia = pregunta?.referencia;
  const seMide = Boolean(referencia || pregunta?.tierra);

  // Llevar la placa a la pieza y a su punto de apoyo cada vez que cambia lo que hay que medir
  const clave = actual ? `${actual.comp.id}|${n}|${pregunta.red}|${referencia?.comp.id}|${referencia?.pad.id}|${pregunta.pads.join()}` : '';
  const enfocarRef = useRef(null);
  useEffect(() => { enfocarRef.current = () => onEnfocar(actual ? { comp: actual.comp, pads: pregunta.pads, referencia } : null); });
  useEffect(() => { enfocarRef.current(); }, [clave]);

  const saltar = () => {
    setUltima(null);
    setSaltadas((prev) => new Set(prev).add(actual.comp.id));
    setDesde(actual.comp);
    setElegida(null);
  };
  const elegir = (indice) => {
    const { asignaciones, completa } = resolverPad(actual, indice, pregunta.red);
    setElegida(completa ? null : actual.comp.id);
    setMedida({ id: null, n: 0 });
    setDesde(actual.comp);
    setUltima({ id: actual.comp.id, nombre: actual.comp.nombre, lineas: [...new Set(asignaciones.map((a) => a.red))], completa });
    onAsignar(asignaciones);
  };
  const ninguno = () => {
    if (n + 1 < actual.preguntas.length) setMedida({ id: actual.comp.id, n: n + 1 });
    else saltar();
  };

  // Con las puntas en la mano es más cómodo el teclado: 1, 2, 3... el pad que pita y 0 si no pita ninguno
  const teclaRef = useRef(null);
  useEffect(() => {
    teclaRef.current = (tecla) => {
      if (!pregunta) return;
      if (tecla === '0') { if (seMide) ninguno(); } else if (Number(tecla) <= pregunta.pads.length) elegir(pregunta.pads[Number(tecla) - 1]);
    };
  });
  useEffect(() => {
    const tecla = (e) => {
      if (!/^\d$/.test(e.key) || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      teclaRef.current(e.key);
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, []);

  const hechas = Math.max(0, total - lista.length);
  const varios = actual?.comp.pads.length > 2;
  return (
    <div className="bv-raiz interactive-handle" style={{ display: 'flex', flexShrink: 0, minHeight: 0, fontFamily: T.ui, fontSize: '12px', lineHeight: 1.45, color: T.texto }}>
      <EstilosBase />
      <Panel titulo="Pads por confirmar" onCerrar={onCerrar}>
        <div role="status" style={{ padding: '8px 0', color: T.suave, borderBottom: `1px solid ${T.borde}` }}>
          {lista.length === 0 ? 'No queda ninguna pieza.' : `Quedan ${lista.length} ${lista.length === 1 ? 'pieza' : 'piezas'}. Confirmadas ahora: ${hechas}.`}
          {ultima && !deshecha && (
            <span style={{ display: 'block', color: T.ok, overflowWrap: 'anywhere' }}>
              {ultima.nombre}: {ultima.lineas.join(', ')}{ultima.completa ? '' : '. Falta otra medida.'}
            </span>
          )}
        </div>

        {actual && (
          <>
            <Seccion titulo={`Pieza · Cara ${cara(actual.comp)}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <strong style={{ flex: 1, fontFamily: T.mono, fontSize: '16px', color: T.valor }}>{actual.comp.nombre}</strong>
                {pregunta.otraCara && <Etiqueta tono="aviso">Punto en la otra cara</Etiqueta>}
                <Boton icono={LocateFixed} etiqueta="Volver a mostrarla en la placa" onClick={() => enfocarRef.current()} />
              </div>
              {referencia ? (
                <ol style={{ margin: '0 0 8px', paddingLeft: '18px' }}>
                  <li>Placa sin batería y multímetro en continuidad.</li>
                  <li>Deja una punta en <Red>{referencia.comp.nombre}</Red>, el pad con la cruz en la placa{pregunta.otraCara ? ` (Cara ${cara(referencia.comp)})` : ''}. Es <Red>{pregunta.red}</Red>.</li>
                  <li>Toca con la otra los pads numerados y pulsa aquí el que pita.</li>
                </ol>
              ) : pregunta.tierra ? (
                <ol style={{ margin: '0 0 8px', paddingLeft: '18px' }}>
                  <li>Placa sin batería y multímetro en continuidad.</li>
                  <li>Deja una punta en el blindaje o en otro punto de <Red>GND</Red>.</li>
                  <li>Toca con la otra los pads numerados y pulsa aquí el que pita.</li>
                </ol>
              ) : (
                <p style={{ margin: '0 0 8px' }}>
                  No hay otro punto conocido de <Red>{pregunta.red}</Red> donde apoyar la punta. Si sabes cuál es su pad, púlsalo. Si no, sáltala: puede aparecer uno al confirmar otras piezas.
                </p>
              )}
              <DibujoPieza comp={actual.comp} elegibles={pregunta.pads} onElegir={elegir} />
              <p style={{ margin: '4px 0 8px', fontSize: '11px', color: T.suave }}>
                Los números son para el teclado, no son los pines.{seMide ? ' 0 = no pita ninguno.' : ''}
              </p>
              {actual.tapada && <p style={{ margin: '0 0 8px', color: T.aviso }}>Las bolas quedan debajo del chip: solo se alcanzan con la pieza retirada.</p>}
              {seMide && pregunta.pitan > 1 && <p style={{ margin: '0 0 8px', color: T.suave }}>Esta línea llega a {pregunta.pitan} de estos pads: pulsa cualquiera de los que pitan.</p>}
              {seMide && pregunta.pitan === 1 && (uneSusLados(actual.comp)
                ? <p style={{ margin: '0 0 8px', color: T.aviso }}>Esta pieza une sus dos lados: es normal que piten los dos. Solo se distinguen con ella retirada; si no, sáltala.</p>
                : <p style={{ margin: '0 0 8px', color: T.suave }}>Si {varios ? 'pitan varios' : 'pitan los dos'}, no elijas: sáltala.</p>)}
              <div style={{ display: 'flex', gap: '8px' }}>
                {seMide && <Boton onClick={ninguno}>{n + 1 < actual.preguntas.length ? 'Ninguno pita: probar otro punto' : 'Ninguno pita'}</Boton>}
                <Boton icono={ChevronRight} onClick={saltar}>Saltar</Boton>
              </div>
            </Seccion>
          </>
        )}

        {!actual && lista.length > 0 && (
          <Seccion titulo="Fin del recorrido">
            <p style={{ margin: '0 0 8px' }}>Solo quedan las que saltaste.</p>
            <Boton onClick={() => setSaltadas(new Set())}>Repasarlas</Boton>
          </Seccion>
        )}

        {lista.length > 0 && (
          <Seccion titulo="Piezas pendientes">
            <Boton activo={verLista} onClick={() => setVerLista((v) => !v)}>{verLista ? 'Ocultar lista' : 'Elegir una pieza'}</Boton>
            {verLista && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '8px' }}>
                {[...lista].sort((a, b) => a.comp.nombre.localeCompare(b.comp.nombre, 'es', { numeric: true })).map((p) => (
                  <Boton
                    key={p.comp.id}
                    activo={p === actual}
                    etiqueta={`Cara ${cara(p.comp)}${p.preguntas[0].referencia || p.preguntas[0].tierra ? '' : ' · sin punto conocido'}${saltadas.has(p.comp.id) ? ' · saltada' : ''}`}
                    onClick={() => setElegida(p.comp.id)}
                    style={{ fontFamily: T.mono, ...(p !== actual && !p.preguntas[0].referencia && !p.preguntas[0].tierra ? { color: T.suave } : {}) }}
                  >
                    {p.comp.nombre}
                  </Boton>
                ))}
              </div>
            )}
          </Seccion>
        )}
      </Panel>
    </div>
  );
}
