// components/boardview/ModalAyudaDocs.jsx
// Documentación interactiva y buscable dentro del icono "?" (Consulta, Diagnóstico y Estudio).
// Estética IDE mate (cero emojis, iconos lucide-react, búsqueda instantánea con sinónimos).

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { HelpCircle, Search, X, BookOpen, Keyboard } from 'lucide-react';
import { CATEGORIAS_AYUDA, ARTICULOS_AYUDA_BOARDVIEW } from '../../utils/ayudaBoardviewData';

function normalizarTextoBusqueda(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export default function ModalAyudaDocs({ abierto, onCerrar, modoActual = 'consulta' }) {
  const [busqueda, setBusqueda] = useState('');
  const [categoriaActiva, setCategoriaActiva] = useState('todas');
  const [articuloSeleccionadoId, setArticuloSeleccionadoId] = useState(ARTICULOS_AYUDA_BOARDVIEW[0]?.id || null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (abierto) {
      setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 40);
    }
  }, [abierto]);

  const resultados = useMemo(() => {
    const q = normalizarTextoBusqueda(busqueda);
    const terminos = q ? q.split(/\s+/).filter(Boolean) : [];

    return ARTICULOS_AYUDA_BOARDVIEW.filter((art) => {
      if (categoriaActiva !== 'todas' && art.categoria !== categoriaActiva) return false;
      if (terminos.length === 0) return true;

      const textoCompleto = normalizarTextoBusqueda([
        art.titulo,
        art.resumen,
        ...(art.tags || []),
        ...(art.atajos || []),
        ...(art.modos || []),
        ...(art.pasos || [])
      ].join(' '));

      return terminos.every((t) => textoCompleto.includes(t));
    });
  }, [busqueda, categoriaActiva]);

  const articuloActivo = useMemo(() => {
    if (resultados.length === 0) return null;
    return resultados.find((a) => a.id === articuloSeleccionadoId) || resultados[0];
  }, [resultados, articuloSeleccionadoId]);

  if (!abierto) return null;

  const etiquetaModo = modoActual === 'mapeo' ? 'Estudio' : (modoActual === 'diagnostico' ? 'Diagnóstico' : 'Consulta');

  return (
    <div
      onClick={onCerrar}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(5, 7, 10, 0.78)',
        zIndex: 4800,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '860px',
          height: '82vh',
          maxHeight: '640px',
          backgroundColor: '#111317',
          border: '1px solid #2b3240',
          borderRadius: '10px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          color: '#e5e7eb'
        }}
      >
        {/* Cabecera + Buscador */}
        <div
          style={{
            padding: '12px 14px',
            borderBottom: '1px solid #1f242d',
            backgroundColor: '#0d0f13',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <HelpCircle size={16} color="#93c5fd" />
              <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#f3f4f6' }}>
                Documentación y Guía de Funciones
              </span>
              <span
                style={{
                  fontSize: '0.67rem',
                  color: '#8b92a5',
                  backgroundColor: '#161920',
                  border: '1px solid #1f242d',
                  borderRadius: '4px',
                  padding: '1px 6px'
                }}
              >
                Modo actual: {etiquetaModo}
              </span>
            </div>
            <button
              type="button"
              onClick={onCerrar}
              title="Cerrar documentación (Esc)"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '4px',
                borderRadius: '5px',
                border: '1px solid #1f242d',
                backgroundColor: '#161920',
                color: '#9ca3af',
                cursor: 'pointer'
              }}
            >
              <X size={15} />
            </button>
          </div>

          {/* Barra de búsqueda instantánea */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={14} color="#8b92a5" style={{ position: 'absolute', left: '10px', pointerEvents: 'none' }} />
            <input
              ref={inputRef}
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder='Buscar función, duda o atajo (ej. "clonar", "pdf", "sello", "recortar", "ctrl+f", "borrar")...'
              style={{
                width: '100%',
                backgroundColor: '#090a0c',
                border: '1px solid #2b3240',
                borderRadius: '6px',
                padding: '7px 30px 7px 32px',
                color: '#f3f4f6',
                fontSize: '0.78rem',
                outline: 'none'
              }}
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                style={{
                  position: 'absolute',
                  right: '8px',
                  background: 'transparent',
                  border: 'none',
                  color: '#8b92a5',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  padding: '2px'
                }}
                title="Limpiar búsqueda"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Filtros de categoría */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
            {CATEGORIAS_AYUDA.map((cat) => {
              const activa = categoriaActiva === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoriaActiva(cat.id)}
                  style={{
                    padding: '3px 9px',
                    borderRadius: '4px',
                    border: activa ? '1px solid #3b82f6' : '1px solid #1f242d',
                    backgroundColor: activa ? '#162032' : '#161920',
                    color: activa ? '#93c5fd' : '#9ca3af',
                    fontSize: '0.69rem',
                    fontWeight: activa ? 600 : 500,
                    cursor: 'pointer'
                  }}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Cuerpo Maestro-Detalle */}
        <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
          {/* Lista izquierda de funciones */}
          <div
            style={{
              width: '285px',
              flexShrink: 0,
              borderRight: '1px solid #1f242d',
              backgroundColor: '#0d0f13',
              overflowY: 'auto',
              padding: '8px'
            }}
          >
            {resultados.length === 0 ? (
              <div style={{ padding: '20px 12px', textAlign: 'center', color: '#8b92a5', fontSize: '0.75rem' }}>
                No se encontraron funciones para &ldquo;{busqueda}&rdquo;.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {resultados.map((art) => {
                  const sel = articuloActivo?.id === art.id;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => setArticuloSeleccionadoId(art.id)}
                      style={{
                        textAlign: 'left',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        border: sel ? '1px solid #3b82f6' : '1px solid transparent',
                        backgroundColor: sel ? '#162032' : 'transparent',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px'
                      }}
                    >
                      <span style={{ fontSize: '0.76rem', fontWeight: 600, color: sel ? '#f3f4f6' : '#cbd5e1', lineHeight: 1.3 }}>
                        {art.titulo}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                        {(art.modos || []).map((m) => (
                          <span
                            key={m}
                            style={{
                              fontSize: '0.63rem',
                              color: '#8b92a5',
                              backgroundColor: '#161920',
                              border: '1px solid #1f242d',
                              borderRadius: '3px',
                              padding: '0 5px'
                            }}
                          >
                            {m}
                          </span>
                        ))}
                        {(art.atajos || []).slice(0, 2).map((k) => (
                          <span
                            key={k}
                            style={{
                              fontSize: '0.62rem',
                              fontFamily: "Consolas, 'JetBrains Mono', monospace",
                              color: '#93c5fd',
                              backgroundColor: '#090a0c',
                              border: '1px solid #2b3240',
                              borderRadius: '3px',
                              padding: '0 4px'
                            }}
                          >
                            {k}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Panel derecho de detalle */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px', backgroundColor: '#111317' }}>
            {articuloActivo ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    <BookOpen size={15} color="#93c5fd" />
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#f3f4f6' }}>
                      {articuloActivo.titulo}
                    </h3>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.69rem', color: '#8b92a5' }}>Disponible en:</span>
                    {(articuloActivo.modos || []).map((m) => (
                      <span
                        key={m}
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 600,
                          color: m === etiquetaModo ? '#34d399' : '#cbd5e1',
                          backgroundColor: '#161920',
                          border: m === etiquetaModo ? '1px solid #065f46' : '1px solid #1f242d',
                          borderRadius: '4px',
                          padding: '1px 7px'
                        }}
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Resumen */}
                <div
                  style={{
                    backgroundColor: '#161920',
                    border: '1px solid #1f242d',
                    borderRadius: '6px',
                    padding: '10px 12px',
                    fontSize: '0.79rem',
                    lineHeight: 1.5,
                    color: '#d1d5db'
                  }}
                >
                  {articuloActivo.resumen}
                </div>

                {/* Atajos asociados */}
                {articuloActivo.atajos && articuloActivo.atajos.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <Keyboard size={13} color="#8b92a5" />
                    <span style={{ fontSize: '0.71rem', color: '#8b92a5', fontWeight: 600 }}>Atajos:</span>
                    {articuloActivo.atajos.map((k) => (
                      <kbd
                        key={k}
                        style={{
                          fontFamily: "Consolas, 'JetBrains Mono', monospace",
                          fontSize: '0.71rem',
                          fontWeight: 600,
                          color: '#f3f4f6',
                          backgroundColor: '#090a0c',
                          border: '1px solid #2b3240',
                          borderRadius: '4px',
                          padding: '2px 7px'
                        }}
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                )}

                {/* Pasos de uso */}
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
                    Cómo se usa
                  </div>
                  <ol style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.79rem', lineHeight: 1.5, color: '#e5e7eb' }}>
                    {(articuloActivo.pasos || []).map((paso, idx) => (
                      <li key={idx}>{paso}</li>
                    ))}
                  </ol>
                </div>
              </div>
            ) : (
              <div style={{ color: '#8b92a5', fontSize: '0.78rem', paddingTop: '20px' }}>
                Selecciona un tema de la izquierda para ver su explicación y pasos de uso.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
