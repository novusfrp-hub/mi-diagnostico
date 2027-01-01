// components/boardview/ModalGeneradorIC.jsx
// Panel flotante lateral estilo IDE para calibrar matrices BGA / QFN sobre la fotografía real del IC.
import React, { useState, useEffect, useMemo } from 'react';
import { Cpu, Grid, RotateCcw, Check, X } from 'lucide-react';
import {
  generarEtiquetasFilasBGA,
  recalcularPosicionPadsIC
} from '../../utils/icMatrixGenerator';

const ESQUINAS = [
  { id: 'TL', label: 'Sup. Izq' },
  { id: 'TR', label: 'Sup. Der' },
  { id: 'BL', label: 'Inf. Izq' },
  { id: 'BR', label: 'Inf. Der' }
];

const PRESETS_BGA = [
  { label: '4×4', f: 4, c: 4 },
  { label: '6×6', f: 6, c: 6 },
  { label: '8×8', f: 8, c: 8 },
  { label: '10×10', f: 10, c: 10 },
  { label: '12×12', f: 12, c: 12 }
];

const PRESETS_QFN = [
  { label: '4×4 (16p)', f: 4, c: 4 },
  { label: '6×6 (24p)', f: 6, c: 6 },
  { label: '8×8 (32p)', f: 8, c: 8 },
  { label: '10×10 (40p)', f: 10, c: 10 }
];

export default function ModalGeneradorIC({
  comp,
  onPreviewChange,
  onAplicar,
  onCancelar
}) {
  const cfgInicial = comp?.bgaConfig || null;
  const ancho = Number(comp?.w) || 100;
  const alto = Number(comp?.h) || 100;
  const ladoMenor = Math.min(ancho, alto);
  const fino = ladoMenor < 60; // chip pequeño, dibujado con zoom: los ajustes van de 0,1 en 0,1
  const pasoAjuste = fino ? 0.1 : 0.5;
  const minAjuste = fino ? 0.1 : 1;
  const ajustar = (v) => Math.max(minAjuste, Math.round(v / pasoAjuste) * pasoAjuste);
  const maxMargenX = ajustar(ancho * 0.45);
  const maxMargenY = ajustar(alto * 0.45);
  const maxLargoPad = ajustar(ladoMenor * 0.35);

  const [etiquetado, setEtiquetado] = useState(cfgInicial?.etiquetado || 'bga');
  const [filas, setFilas] = useState(cfgInicial?.filas || 8);
  const [cols, setCols] = useState(cfgInicial?.cols || 8);
  const [margenX, setMargenX] = useState(
    cfgInicial?.margenX !== undefined
      ? Math.min(maxMargenX, Number(cfgInicial.margenX))
      : ajustar(ancho * 0.09)
  );
  const [margenY, setMargenY] = useState(
    cfgInicial?.margenY !== undefined
      ? Math.min(maxMargenY, Number(cfgInicial.margenY))
      : ajustar(alto * 0.09)
  );
  const [escalaBall, setEscalaBall] = useState(cfgInicial?.escalaBall || 0.62);
  const [largoPad, setLargoPad] = useState(
    cfgInicial?.largoPad || ajustar(ladoMenor * 0.14)
  );
  const [esquinaGuia, setEsquinaGuia] = useState(comp?.esquinaGuia || 'TL');
  const [omitidos, setOmitidos] = useState(() => Array.isArray(cfgInicial?.omitidos) ? cfgInicial.omitidos : []);

  const omitidosSet = useMemo(() => new Set(omitidos.map(s => String(s).toUpperCase())), [omitidos]);

  // Mapa de pads existentes que ya tienen nombre de red o medición personalizada
  const padsConDatosSet = useMemo(() => {
    const set = new Set();
    if (!comp || !Array.isArray(comp.pads)) return set;
    comp.pads.forEach((p) => {
      if (!p) return;
      const esDefaultNet = !p.netName || p.netName === `${comp.nombre}_${p.id}` || p.netName === `${comp.nombre}_P${p.id}`;
      const tieneMedicion = [
        p.valorSanoDiodo, p.valorSanoVoltio, p.valorSanoUa, p.valorSanoOhmio,
        p.valorActualDiodo, p.valorActualVoltio, p.valorActualUa, p.valorActualOhmio,
        p.valorSanoDiodoInv, p.valorActualDiodoInv
      ].some(v => v && v !== '---');
      if (!esDefaultNet || tieneMedicion) {
        set.add(String(p.id).toUpperCase());
      }
    });
    return set;
  }, [comp]);

  // Cálculo instantáneo en memoria de la matriz calibrada
  const resultadoPreview = useMemo(() => {
    if (!comp) return null;
    const config = {
      filas,
      cols,
      margenX,
      margenY,
      escalaBall,
      etiquetado,
      esquinaGuia,
      ...(etiquetado === 'qfn' ? { largoPad } : {}),
      ...(etiquetado === 'bga' && omitidos.length > 0 ? { omitidos } : {})
    };
    return recalcularPosicionPadsIC(comp, config);
  }, [comp, filas, cols, margenX, margenY, escalaBall, largoPad, etiquetado, esquinaGuia, omitidos]);

  // Emitir vista previa al lienzo SVG (sin mutar componentes ni disparar guardado)
  useEffect(() => {
    if (!onPreviewChange || !resultadoPreview) return;
    onPreviewChange({
      compId: resultadoPreview.id,
      esquinaGuia: resultadoPreview.esquinaGuia,
      bgaConfig: resultadoPreview.bgaConfig,
      pads: resultadoPreview.pads
    });
  }, [resultadoPreview, onPreviewChange]);

  const etiquetasFilas = useMemo(() => generarEtiquetasFilasBGA(filas), [filas]);

  const toggleBallOmitido = (id) => {
    const key = String(id).toUpperCase();
    setOmitidos((prev) => (
      prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]
    ));
  };

  if (!comp) return null;

  const totalPinesGenerados = resultadoPreview?.pads?.length || 0;
  const mostrarMiniGrid = etiquetado === 'bga' && filas * cols <= 400;

  return (
    <div
      className="interactive-handle"
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        top: '52px',
        left: '14px',
        width: '308px',
        maxHeight: 'calc(100% - 88px)',
        backgroundColor: '#111317',
        border: '1px solid #2b3240',
        borderRadius: '8px',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 55,
        color: '#e5e7eb',
        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        overflow: 'hidden',
        pointerEvents: 'auto'
      }}
    >
      {/* Cabecera compacta */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 10px',
          backgroundColor: '#0d0f13',
          borderBottom: '1px solid #1f242d',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Cpu size={14} style={{ color: '#93c5fd' }} />
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#f3f4f6' }}>
            Calibrar {comp.nombre}
          </span>
          <span
            style={{
              fontFamily: "Consolas, 'JetBrains Mono', monospace",
              fontSize: '0.66rem',
              color: '#8b92a5',
              backgroundColor: '#161920',
              border: '1px solid #1f242d',
              borderRadius: '4px',
              padding: '1px 5px'
            }}
          >
            {Math.round(comp.w)}×{Math.round(comp.h)}px
          </span>
        </div>
        <button
          type="button"
          onClick={onCancelar}
          title="Cancelar calibración (Esc)"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#8b92a5',
            cursor: 'pointer',
            padding: '2px',
            display: 'flex'
          }}
        >
          <X size={14} />
        </button>
      </div>

      {/* Cuerpo desplazable */}
      <div style={{ padding: '10px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {/* Selector de tipo: BGA vs QFN */}
        <div>
          <div style={{ fontSize: '0.68rem', color: '#8b92a5', marginBottom: '4px', fontWeight: 600 }}>
            Tipo de encapsulado
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '5px', padding: '2px' }}>
            <button
              type="button"
              onClick={() => setEtiquetado('bga')}
              style={{
                padding: '4px 6px',
                borderRadius: '4px',
                border: etiquetado === 'bga' ? '1px solid #2b4c7e' : '1px solid transparent',
                backgroundColor: etiquetado === 'bga' ? '#162032' : 'transparent',
                color: etiquetado === 'bga' ? '#93c5fd' : '#8b92a5',
                fontSize: '0.71rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              BGA (Rejilla)
            </button>
            <button
              type="button"
              onClick={() => setEtiquetado('qfn')}
              style={{
                padding: '4px 6px',
                borderRadius: '4px',
                border: etiquetado === 'qfn' ? '1px solid #2b4c7e' : '1px solid transparent',
                backgroundColor: etiquetado === 'qfn' ? '#162032' : 'transparent',
                color: etiquetado === 'qfn' ? '#93c5fd' : '#8b92a5',
                fontSize: '0.71rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              QFN (Perimetral)
            </button>
          </div>
        </div>

        {/* Filas x Columnas + Presets */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
            <span style={{ fontSize: '0.68rem', color: '#8b92a5', fontWeight: 600 }}>
              {etiquetado === 'bga' ? 'Rejilla (Filas × Columnas)' : 'Pines por lado (Vert × Horiz)'}
            </span>
            <span style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", fontSize: '0.67rem', color: '#93c5fd' }}>
              {totalPinesGenerados} pines
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '5px', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '5px', padding: '4px 7px' }}>
              <span style={{ fontSize: '0.66rem', color: '#8b92a5' }}>{etiquetado === 'bga' ? 'Filas' : 'Izq/Der'}</span>
              <input
                type="number"
                min={1}
                max={etiquetado === 'bga' ? 30 : 40}
                value={filas}
                onChange={(e) => setFilas(Math.max(1, Math.min(etiquetado === 'bga' ? 30 : 40, parseInt(e.target.value, 10) || 1)))}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  color: '#f3f4f6',
                  fontFamily: "Consolas, 'JetBrains Mono', monospace",
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textAlign: 'right',
                  outline: 'none'
                }}
              />
            </label>
            <span style={{ color: '#4b5563', fontSize: '0.75rem', fontWeight: 700 }}>×</span>
            <label style={{ display: 'flex', alignItems: 'center', gap: '5px', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '5px', padding: '4px 7px' }}>
              <span style={{ fontSize: '0.66rem', color: '#8b92a5' }}>{etiquetado === 'bga' ? 'Cols' : 'Sup/Inf'}</span>
              <input
                type="number"
                min={1}
                max={etiquetado === 'bga' ? 30 : 40}
                value={cols}
                onChange={(e) => setCols(Math.max(1, Math.min(etiquetado === 'bga' ? 30 : 40, parseInt(e.target.value, 10) || 1)))}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  color: '#f3f4f6',
                  fontFamily: "Consolas, 'JetBrains Mono', monospace",
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textAlign: 'right',
                  outline: 'none'
                }}
              />
            </label>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
            {(etiquetado === 'bga' ? PRESETS_BGA : PRESETS_QFN).map((p) => {
              const activo = filas === p.f && cols === p.c;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => { setFilas(p.f); setCols(p.c); }}
                  style={{
                    padding: '2px 6px',
                    borderRadius: '4px',
                    border: activo ? '1px solid #3b82f6' : '1px solid #1f242d',
                    backgroundColor: activo ? '#162032' : '#161920',
                    color: activo ? '#93c5fd' : '#9ca3af',
                    fontFamily: "Consolas, 'JetBrains Mono', monospace",
                    fontSize: '0.66rem',
                    cursor: 'pointer'
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selector Visual de Esquina Punto Guía Blanco (Pin 1) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', padding: '7px 8px', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '6px' }}>
          <div>
            <div style={{ fontSize: '0.69rem', fontWeight: 600, color: '#e5e7eb' }}>
              Punto Guía Pin 1
            </div>
            <div style={{ fontSize: '0.65rem', color: '#8b92a5', marginTop: '2px' }}>
              {etiquetado === 'bga' ? `A1 nace en ${esquinaGuia}` : `Pin 1 antihorario desde ${esquinaGuia}`}
            </div>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '3px',
              padding: '3px',
              backgroundColor: '#161920',
              border: '1px solid #2b3240',
              borderRadius: '5px',
              width: '74px',
              height: '52px',
              flexShrink: 0
            }}
          >
            {ESQUINAS.map((esq) => {
              const activa = esquinaGuia === esq.id;
              return (
                <button
                  key={esq.id}
                  type="button"
                  onClick={() => setEsquinaGuia(esq.id)}
                  title={`Ubicar punto blanco Pin 1 en ${esq.label} (${esq.id})`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '3px',
                    borderRadius: '3px',
                    border: activa ? '1px solid #3b82f6' : '1px solid #1f242d',
                    backgroundColor: activa ? '#162032' : '#0d0f13',
                    color: activa ? '#f3f4f6' : '#6b7280',
                    fontFamily: "Consolas, 'JetBrains Mono', monospace",
                    fontSize: '0.6rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  {activa && (
                    <span
                      style={{
                        width: '5px',
                        height: '5px',
                        borderRadius: '50%',
                        backgroundColor: '#f3f4f6',
                        display: 'inline-block'
                      }}
                    />
                  )}
                  {esq.id}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sliders en vivo sobre la foto real */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', padding: '8px', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '6px' }}>
          <SliderControl
            label="Margen X"
            valorText={`${margenX.toFixed(1)} px`}
            min={minAjuste}
            max={maxMargenX}
            step={pasoAjuste}
            value={margenX}
            onChange={setMargenX}
          />
          <SliderControl
            label="Margen Y"
            valorText={`${margenY.toFixed(1)} px`}
            min={minAjuste}
            max={maxMargenY}
            step={pasoAjuste}
            value={margenY}
            onChange={setMargenY}
          />
          <SliderControl
            label={etiquetado === 'bga' ? 'Tamaño Ball' : 'Grosor Pin'}
            valorText={`${Math.round(escalaBall * 100)}%`}
            min={0.3}
            max={0.85}
            step={0.02}
            value={escalaBall}
            onChange={setEscalaBall}
          />
          {etiquetado === 'qfn' && (
            <SliderControl
              label="Largo Pin"
              valorText={`${largoPad.toFixed(1)} px`}
              min={minAjuste}
              max={maxLargoPad}
              step={pasoAjuste}
              value={largoPad}
              onChange={setLargoPad}
            />
          )}
        </div>

        {/* Mini-cuadrícula para huecos / balls ausentes (solo BGA) */}
        {mostrarMiniGrid && (
          <div style={{ padding: '8px', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.67rem', color: '#8b92a5', fontWeight: 600 }}>
                <Grid size={11} /> Huecos BGA (clic para omitir)
              </span>
              {omitidos.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOmitidos([])}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    background: 'transparent',
                    border: 'none',
                    color: '#93c5fd',
                    fontSize: '0.65rem',
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  <RotateCcw size={10} /> Restaurar ({omitidos.length})
                </button>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                gap: '2px',
                maxHeight: '148px',
                overflowY: 'auto',
                padding: '2px'
              }}
            >
              {Array.from({ length: filas }).map((_, rIdx) => {
                const rVisual = (esquinaGuia === 'BL' || esquinaGuia === 'BR') ? (filas - 1 - rIdx) : rIdx;
                const filaLabel = etiquetasFilas[rVisual];
                return Array.from({ length: cols }).map((__, cIdx) => {
                  const cVisual = (esquinaGuia === 'TR' || esquinaGuia === 'BR') ? (cols - 1 - cIdx) : cIdx;
                  const id = `${filaLabel}${cVisual + 1}`;
                  const key = id.toUpperCase();
                  const omitido = omitidosSet.has(key);
                  const tieneDatos = padsConDatosSet.has(key);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleBallOmitido(id)}
                      title={omitido ? `Restaurar ball ${id}` : `${id}${tieneDatos ? ' (con red/medición)' : ''} — clic para omitir`}
                      style={{
                        height: filas > 12 || cols > 12 ? '11px' : '15px',
                        minWidth: 0,
                        borderRadius: '2px',
                        border: omitido
                          ? '1px dashed #2b3240'
                          : (tieneDatos ? '1px solid #3b82f6' : '1px solid #374151'),
                        backgroundColor: omitido
                          ? 'transparent'
                          : (tieneDatos ? '#162032' : '#1f242d'),
                        color: omitido ? '#374151' : (tieneDatos ? '#93c5fd' : '#cbd5e1'),
                        fontFamily: "Consolas, 'JetBrains Mono', monospace",
                        fontSize: filas > 10 || cols > 10 ? '0px' : '0.52rem',
                        cursor: 'pointer',
                        padding: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      {filas <= 10 && cols <= 10 ? id : ''}
                    </button>
                  );
                });
              })}
            </div>
          </div>
        )}
      </div>

      {/* Pie de acciones */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '6px',
          padding: '8px 10px',
          backgroundColor: '#0d0f13',
          borderTop: '1px solid #1f242d',
          flexShrink: 0
        }}
      >
        <button
          type="button"
          onClick={onCancelar}
          style={{
            padding: '5px 10px',
            borderRadius: '5px',
            border: '1px solid #1f242d',
            backgroundColor: '#161920',
            color: '#9ca3af',
            fontSize: '0.72rem',
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => resultadoPreview && onAplicar(resultadoPreview)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '5px 11px',
            borderRadius: '5px',
            border: '1px solid #3b82f6',
            backgroundColor: '#162032',
            color: '#93c5fd',
            fontSize: '0.72rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          <Check size={13} /> Aplicar Matriz ({totalPinesGenerados})
        </button>
      </div>
    </div>
  );
}

function SliderControl({ label, valorText, min, max, step, value, onChange }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.67rem', color: '#9ca3af' }}>{label}</span>
        <span style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", fontSize: '0.67rem', color: '#e5e7eb' }}>
          {valorText}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ width: '100%', accentColor: '#3b82f6', cursor: 'pointer', height: '14px' }}
      />
    </label>
  );
}
