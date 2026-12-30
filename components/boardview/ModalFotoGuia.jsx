// components/boardview/ModalFotoGuia.jsx
// Marca los mismos puntos en la foto de la placa y en el plano para colocar la foto debajo de las piezas.
// La foto no sale del navegador.
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, FlipHorizontal2, Undo2, X } from 'lucide-react';
import { Barra, Boton, EstilosBase, T } from '../ui/piezas';
import PanelMarcarPuntos from './PanelMarcarPuntos';
import AgujerosPlaca from './AgujerosPlaca';
import { calcularAjuste } from '../../utils/ajusteFoto';
import { cajaDe } from '../../utils/ensamblePlacas';

const recto = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
const ovalo = (x, y, w, h) => `M${x} ${y + h / 2}a${w / 2} ${h / 2} 0 1 0 ${w} 0a${w / 2} ${h / 2} 0 1 0 ${-w} 0z`;

const DibujoPlano = memo(function DibujoPlano({ componentes, contorno, ensamble, cara, foto }) {
  const { pads, cuerpos } = useMemo(() => ({
    pads: componentes.flatMap((c) => c.pads.map((p) => (p.forma === 'circle' ? ovalo : recto)(c.x + p.x_rel, c.y + p.y_rel, p.w, p.h))).join(''),
    cuerpos: componentes.map((c) => recto(c.x, c.y, c.w, c.h)).join('')
  }), [componentes]);
  return (
    <>
      {contorno.length > 2 && (
        <polygon points={contorno.map((p) => `${p.x},${p.y}`).join(' ')} fill={T.panel} stroke="#a38452" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      )}
      {foto}
      <AgujerosPlaca ensamble={ensamble} cara={cara} />
      <path d={pads} fill="#cbb98a" />
      <path d={cuerpos} fill="none" stroke="#8b92a5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </>
  );
});

// Solo los nombres que se pueden leer con el zoom actual
const Nombres = memo(function Nombres({ componentes, zoom }) {
  return componentes.map((c) => {
    const vertical = c.h > c.w * 1.4;
    const largo = Math.max(c.w, c.h);
    const letra = Math.min(Math.min(c.w, c.h) * 0.6, (largo * 1.5) / c.nombre.length, 40);
    if (letra * zoom < 7) return null;
    const x = c.x + c.w / 2;
    const y = c.y + c.h / 2;
    return (
      <text
        key={c.id}
        x={x}
        y={y}
        textAnchor="middle"
        dominantBaseline="central"
        transform={vertical ? `rotate(-90 ${x} ${y})` : undefined}
        fill={T.valor}
        stroke={T.fondo}
        strokeWidth={letra * 0.2}
        paintOrder="stroke"
        style={{ fontFamily: T.mono, fontSize: `${letra}px`, fontWeight: 600 }}
      >
        {c.nombre}
      </text>
    );
  });
});

export default function ModalFotoGuia({ foto, componentes, contorno, ensamble, cara, inicial, onAplicar, onCerrar }) {
  const [pares, setPares] = useState(inicial?.pares || []);
  const [volteada, setVolteada] = useState(Boolean(inicial?.volteada));
  const raizRef = useRef(null);

  const completos = useMemo(() => pares.filter((p) => p.foto && p.plano), [pares]);
  const { matriz, aviso } = useMemo(() => calcularAjuste(completos, volteada), [completos, volteada]);
  const ultimo = pares[pares.length - 1];
  const falta = ultimo && !ultimo.plano ? 'plano' : (ultimo && !ultimo.foto ? 'foto' : null);

  // Cada punto se completa en el otro lado; repetir el clic en el mismo lado lo corrige
  const marcar = useCallback((lado, punto) => setPares((prev) => {
    const u = prev[prev.length - 1];
    return u && !(u.foto && u.plano)
      ? [...prev.slice(0, -1), { ...u, [lado]: punto }]
      : [...prev, { foto: null, plano: null, [lado]: punto }];
  }), []);
  const deshacer = useCallback(() => setPares((prev) => prev.slice(0, -1)), []);

  // Los atajos del visor no deben actuar debajo de esta ventana
  useEffect(() => {
    raizRef.current?.focus();
    const tecla = (e) => {
      e.stopImmediatePropagation();
      if (e.key === 'Escape') onCerrar();
      else if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); deshacer(); }
      else if (e.ctrlKey && ['s', 'k', 'd', 'f'].includes(e.key.toLowerCase())) e.preventDefault();
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [onCerrar, deshacer]);

  const cajaFoto = useMemo(() => ({ x: 0, y: 0, w: foto.w, h: foto.h }), [foto]);
  const cajaPlano = useMemo(() => cajaDe([
    ...contorno,
    ...componentes.flatMap((c) => [{ x: c.x, y: c.y }, { x: c.x + c.w, y: c.y + c.h }])
  ]), [contorno, componentes]);
  const puntosDe = (lado) => pares.map((p, i) => ({ numero: i + 1, ...(p[lado] || {}), pendiente: !p.foto || !p.plano })).filter((p) => p.x !== undefined);

  const vistaPrevia = useMemo(() => (matriz ? (
    <image href={foto.url} width={foto.w} height={foto.h} transform={`matrix(${matriz.join(' ')})`} opacity="0.6" preserveAspectRatio="none" />
  ) : null), [matriz, foto]);

  const mensaje = aviso
    || (falta === 'plano' ? `Marca el punto ${pares.length} en el plano.`
      : falta === 'foto' ? `Marca el punto ${pares.length} en la foto.`
        : completos.length === 0 ? 'Marca un punto en la foto y el mismo en el plano: un agujero, la esquina de un conector...'
          : completos.length === 1 ? 'Falta otro punto, lejos del primero.'
            : completos.length === 2 ? 'Ya se puede usar. Un tercer punto, fuera de la línea de los otros dos, lo afina.'
              : 'Comprueba en el plano que la foto coincide con las piezas.');

  return (
    <div
      ref={raizRef}
      className="bv-raiz interactive-handle"
      role="dialog"
      aria-modal="true"
      aria-label="Ajustar foto guía"
      tabIndex={-1}
      style={{ position: 'fixed', inset: 0, zIndex: 4700, padding: '16px', backgroundColor: 'rgba(0,0,0,0.6)', outline: 'none', fontFamily: T.ui, fontSize: '12px', color: T.texto }}
    >
      <EstilosBase />
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: T.panel, border: `1px solid ${T.borde}`, borderRadius: '8px', overflow: 'hidden' }}>
        <Barra>
          <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: T.valor, whiteSpace: 'nowrap' }}>Ajustar foto guía · Cara {cara}</h2>
          <span role="status" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: aviso ? T.aviso : T.suave }} title={mensaje}>{mensaje}</span>
          <Boton icono={X} etiqueta="Cerrar sin aplicar (Esc)" onClick={onCerrar} />
        </Barra>
        <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
          <PanelMarcarPuntos titulo="Foto" ayuda="Rueda: zoom · Arrastrar: mover" caja={cajaFoto} puntos={puntosDe('foto')} turno={falta === 'foto'} onMarcar={(p) => marcar('foto', p)}>
            <image href={foto.url} width={foto.w} height={foto.h} />
          </PanelMarcarPuntos>
          <PanelMarcarPuntos titulo="Plano" ayuda="Rueda: zoom · Arrastrar: mover" caja={cajaPlano} puntos={puntosDe('plano')} turno={falta === 'plano'} onMarcar={(p) => marcar('plano', p)}>
            {(zoom) => (
              <>
                <DibujoPlano componentes={componentes} contorno={contorno} ensamble={ensamble} cara={cara} foto={vistaPrevia} />
                <Nombres componentes={componentes} zoom={zoom} />
              </>
            )}
          </PanelMarcarPuntos>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '40px', padding: '0 12px', flexShrink: 0, borderTop: `1px solid ${T.borde}` }}>
          <Boton icono={Undo2} etiqueta="Quitar el último punto (Ctrl + Z)" disabled={pares.length === 0} onClick={deshacer}>Quitar punto {pares.length || ''}</Boton>
          {completos.length === 2 && (
            <Boton icono={FlipHorizontal2} etiqueta="Si la foto queda en espejo respecto al plano" activo={volteada} onClick={() => setVolteada((v) => !v)}>Voltear foto</Boton>
          )}
          <span style={{ marginLeft: 'auto' }} />
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton icono={Check} tono="primario" disabled={!matriz} onClick={() => onAplicar({ matriz, pares: completos, volteada })}>Usar para calcar</Boton>
        </div>
      </div>
    </div>
  );
}
