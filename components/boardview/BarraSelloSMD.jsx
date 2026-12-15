// components/boardview/BarraSelloSMD.jsx
// Barra flotante compacta estilo IDE para el Sello SMD en 1 Clic en Modo Estudio.
import React from 'react';
import { Stamp, RotateCw, Pipette, Minus, Plus, X } from 'lucide-react';
import { SMD_STAMP_PRESETS } from '../../utils/smdStampPresets';

export default function BarraSelloSMD({
  tipoDrawing,
  modoSelloSmd,
  onToggleModoSello,
  selloPreset,
  onSeleccionarPreset,
  selloEscala,
  onCambiarEscala,
  selloRotado90,
  onToggleRotar,
  selloDimsCustom,
  nombreCompCalibracion = null,
  puedeCalibrarDesdeSeleccion,
  onCalibrarDesdeSeleccion,
  dibujoContinuo,
  onToggleContinuo,
  onSalir,
  drawingStep = 0,
  isShiftDown = false
}) {
  return (
    <div
      className="interactive-handle"
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        top: '14px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 42,
        backgroundColor: '#111317',
        border: '1px solid #2b3240',
        borderRadius: '8px',
        padding: '6px 10px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        flexWrap: 'wrap',
        maxWidth: '96%',
        color: '#e5e7eb',
        fontSize: '0.72rem',
        pointerEvents: 'auto'
      }}
    >
      {/* Conmutador 2 Pasos vs Sello 1-Clic */}
      <div
        style={{
          display: 'inline-flex',
          backgroundColor: '#090a0c',
          border: '1px solid #1f242d',
          borderRadius: '5px',
          padding: '2px'
        }}
      >
        <button
          type="button"
          onClick={() => onToggleModoSello(false)}
          style={{
            padding: '3px 8px',
            borderRadius: '4px',
            border: 'none',
            backgroundColor: !modoSelloSmd ? '#1f242d' : 'transparent',
            color: !modoSelloSmd ? '#f3f4f6' : '#8b92a5',
            fontSize: '0.69rem',
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          2 Pasos
        </button>
        <button
          type="button"
          onClick={() => onToggleModoSello(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 8px',
            borderRadius: '4px',
            border: 'none',
            backgroundColor: modoSelloSmd ? '#162032' : 'transparent',
            color: modoSelloSmd ? '#93c5fd' : '#8b92a5',
            fontSize: '0.69rem',
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          <Stamp size={12} /> Sello 1-Clic
        </button>
      </div>

      {/* Selector de encapsulados + escala + calibración cuando Sello 1-Clic está activo */}
      {modoSelloSmd && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: '3px', paddingLeft: '6px', borderLeft: '1px solid #1f242d' }}>
            {Object.keys(SMD_STAMP_PRESETS).map((key) => {
              const activo = selloPreset === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSeleccionarPreset(key)}
                  style={{
                    padding: '3px 7px',
                    borderRadius: '4px',
                    border: activo ? '1px solid #3b82f6' : '1px solid #1f242d',
                    backgroundColor: activo ? '#162032' : '#161920',
                    color: activo ? '#93c5fd' : '#cbd5e1',
                    fontFamily: "Consolas, 'JetBrains Mono', monospace",
                    fontSize: '0.69rem',
                    fontWeight: activo ? 700 : 500,
                    cursor: 'pointer'
                  }}
                >
                  {key}
                </button>
              );
            })}
            {selloDimsCustom && (
              <button
                type="button"
                onClick={() => onSeleccionarPreset('custom')}
                style={{
                  padding: '3px 7px',
                  borderRadius: '4px',
                  border: selloPreset === 'custom' ? '1px solid #10b981' : '1px solid #1f242d',
                  backgroundColor: selloPreset === 'custom' ? '#0d231c' : '#161920',
                  color: selloPreset === 'custom' ? '#34d399' : '#cbd5e1',
                  fontFamily: "Consolas, 'JetBrains Mono', monospace",
                  fontSize: '0.69rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
                title="Usar tamaño calibrado desde componente seleccionado"
              >
                {selloDimsCustom.w}×{selloDimsCustom.h}
              </button>
            )}
          </div>

          <div
            style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '4px', padding: '1px 4px' }}
            title="Ajusta el tamaño del sello (también puedes girar Alt + Rueda del mouse sobre la foto)"
          >
            <button
              type="button"
              onClick={() => onCambiarEscala(-0.1)}
              title="Reducir tamaño del sello (Alt + Rueda abajo)"
              style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '2px', display: 'inline-flex' }}
            >
              <Minus size={11} />
            </button>
            <span style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", fontSize: '0.68rem', color: '#cbd5e1', minWidth: '34px', textAlign: 'center' }}>
              {selloEscala.toFixed(1)}×
            </span>
            <button
              type="button"
              onClick={() => onCambiarEscala(0.1)}
              title="Ampliar tamaño del sello (Alt + Rueda arriba)"
              style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '2px', display: 'inline-flex' }}
            >
              <Plus size={11} />
            </button>
          </div>

          <button
            type="button"
            disabled={!puedeCalibrarDesdeSeleccion}
            onClick={onCalibrarDesdeSeleccion}
            title={puedeCalibrarDesdeSeleccion ? `Copiar tamaño exacto de ${nombreCompCalibracion}` : 'Dibuja primero un componente de 2 pines para copiar su tamaño'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 7px',
              borderRadius: '4px',
              border: '1px solid #1f242d',
              backgroundColor: '#161920',
              color: puedeCalibrarDesdeSeleccion ? '#cbd5e1' : '#4b5563',
              fontSize: '0.69rem',
              cursor: puedeCalibrarDesdeSeleccion ? 'pointer' : 'not-allowed'
            }}
          >
            <Pipette size={11} /> {nombreCompCalibracion ? `Tomar ${nombreCompCalibracion}` : 'Tomar tamaño'}
          </button>

          <button
            type="button"
            onClick={onToggleRotar}
            title="Rotar orientación 0° / 90° (Atajo: tecla R)"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 8px',
              borderRadius: '4px',
              border: '1px solid #2b3240',
              backgroundColor: '#161920',
              color: '#e5e7eb',
              fontFamily: "Consolas, 'JetBrains Mono', monospace",
              fontSize: '0.69rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <RotateCw size={11} /> {selloRotado90 ? '90° (R)' : '0° (R)'}
          </button>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              color: dibujoContinuo ? '#93c5fd' : '#8b92a5',
              fontSize: '0.69rem',
              cursor: 'pointer',
              paddingLeft: '4px',
              borderLeft: '1px solid #1f242d'
            }}
            title="Mantener el sello activo para plantar múltiples componentes seguidos"
          >
            <input
              type="checkbox"
              checked={dibujoContinuo}
              onChange={(e) => onToggleContinuo(e.target.checked)}
            />
            Ráfaga
          </label>

          <span style={{ color: '#8b92a5', fontSize: '0.68rem' }}>
            Alt+Rueda: tamaño · Clic: plantar {tipoDrawing}
          </span>
        </>
      )}

      {!modoSelloSmd && (
        <span style={{ color: '#cbd5e1', fontSize: '0.71rem', paddingLeft: '6px', borderLeft: '1px solid #1f242d' }}>
          <strong style={{ color: '#e5e7eb' }}>{tipoDrawing}:</strong>{' '}
          {drawingStep === 0 && 'Arrastra sobre el 1er Pad'}
          {drawingStep === 1 && 'Suelta para fijar tamaño'}
          {drawingStep === 2 && `Clic en el 2do Pad (${isShiftDown ? 'eje bloqueado' : 'Shift alinea recto'})`}
        </span>
      )}

      <button
        type="button"
        onClick={onSalir}
        title="Volver al puntero (ESC)"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          padding: '3px 7px',
          borderRadius: '4px',
          border: '1px solid #1f242d',
          backgroundColor: '#161920',
          color: '#9ca3af',
          fontSize: '0.68rem',
          cursor: 'pointer'
        }}
      >
        <X size={11} /> ESC
      </button>
    </div>
  );
}
