import React from 'react';
import { Maximize2, Activity, Zap, RotateCcw, Link as LinkIcon, X, Pin } from 'lucide-react';

export default function MCMeterDockPanel({
  mcMeter,
  onDesacoplar,
  onAbrirOscilograma,
  modoAvanzado,
  setModoAvanzado
}) {
  const {
    conectado,
    sps,
    vbus,
    ibus,
    watts,
    peakIbus,
    dp,
    dm,
    cc1,
    cc2,
    conectar,
    desconectar,
    resetPeak
  } = mcMeter;

  // Formateadores numéricos según modo avanzado ()
  const fmtVbus = (val) => {
    if (!conectado) return { ent: '0.000', micro: '', unit: 'V' };
    const s = val.toFixed(6).split('.');
    if (modoAvanzado) {
      return { ent: `${s[0]}.${s[1].slice(0, 3)}`, micro: ` ${s[1].slice(3)}`, unit: 'V' };
    }
    return { ent: val.toFixed(3), micro: '', unit: 'V' };
  };

  const fmtIbus = (val) => {
    if (!conectado) return { ent: '0.000', micro: '', unit: 'A' };
    const s = val.toFixed(6).split('.');
    if (modoAvanzado) {
      return { ent: `${s[0]}.${s[1].slice(0, 3)}`, micro: ` ${s[1].slice(3)}`, unit: 'A' };
    }
    return { ent: val.toFixed(3), micro: '', unit: 'A' };
  };

  const fmtWatts = (val) => {
    if (!conectado) return '0.000 W';
    if (modoAvanzado) {
      const s = val.toFixed(5).split('.');
      return `${s[0]}.${s[1].slice(0, 3)} ${s[1].slice(3)} W`;
    }
    return `${val.toFixed(3)} W`;
  };

  const fmtPin = (val) => {
    if (!conectado) return '0.00V';
    return modoAvanzado ? `${val.toFixed(3)}V` : `${val.toFixed(2)}V`;
  };

  const vData = fmtVbus(vbus);
  const iData = fmtIbus(ibus);

  const cc1Activo = conectado && cc1 > 0.25 && cc1 >= cc2;
  const cc2Activo = conectado && cc2 > 0.25 && cc2 > cc1;

  return (
    <div
      style={{
        backgroundColor: '#1a1a1a',
        border: conectado ? '1px solid #3b82f6' : '1px solid #1f242d',
        borderRadius: '8px',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        marginBottom: '0px',
        position: 'relative',
        overflow: 'hidden',
        boxShadow: 'none',
        fontFamily: "Consolas, 'JetBrains Mono', monospace"
      }}
    >
      {/* 1. BARRA SUPERIOR DE HERRAMIENTAS */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
          flexWrap: 'wrap',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              color: conectado ? '#10b981' : '#ef4444',
              fontSize: '12px'
            }}
          >
            ●
          </span>
          <span style={{ color: '#38bdf8', fontSize: '0.8rem', fontWeight: 'bold' }}>
            MARSHALL MC-METER PRO
          </span>
          <span
            style={{
              fontSize: '0.65rem',
              backgroundColor: '#172554',
              color: '#fbbf24',
              padding: '1px 6px',
              borderRadius: '4px',
              fontWeight: 'bold'
            }}
          >
            {sps}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Conectar / Desconectar */}
          <button
            onClick={conectado ? desconectar : conectar}
            style={{
              backgroundColor: conectado ? '#221518' : '#161920',
              color: conectado ? '#f87171' : '#e5e7eb',
              border: conectado ? '1px solid #471d22' : '1px solid #2b3240',
              padding: '4px 10px',
              borderRadius: '5px',
              fontSize: '0.68rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <LinkIcon size={12} /> {conectado ? 'Desconectar' : 'Conectar USB'}
          </button>

          {/* Modo Avanzado  */}
          <button
            onClick={() => setModoAvanzado(!modoAvanzado)}
            title="Alternar Micro-Dígitos de 6 decimales"
            style={{
              backgroundColor: modoAvanzado ? '#162032' : '#161920',
              color: modoAvanzado ? '#93c5fd' : '#cbd5e1',
              border: modoAvanzado ? '1px solid #3b82f6' : '1px solid #2b3240',
              padding: '4px 8px',
              borderRadius: '5px',
              fontSize: '0.68rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            {modoAvanzado ? '6 DIG' : '3 DIG'}
          </button>

          {/* Botón Oscilograma Amperios */}
          <button
            onClick={onAbrirOscilograma}
            style={{
              backgroundColor: '#161920',
              color: '#cbd5e1',
              border: '1px solid #2b3240',
              padding: '4px 9px',
              borderRadius: '5px',
              fontSize: '0.68rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Activity size={12} /> Oscilograma
          </button>

          {/* Botón Escritorio Persistente (Picture-in-Picture)  */}
          <button
            onClick={() => onDesacoplar && onDesacoplar('pip')}
            title="Ventana en el Escritorio (Siempre Visible / Always-on-Top). Permanece abierta y visible sobre tus esquemáticos (ZXW/Borneo) aunque minimices la plataforma."
            style={{
              backgroundColor: '#161920',
              color: '#cbd5e1',
              border: '1px solid #2b3240',
              padding: '4px 9px',
              borderRadius: '5px',
              fontSize: '0.68rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Pin size={12} /> Escritorio
          </button>

          {/* Botón Ventana Externa OBS  */}
          <button
            onClick={() => onDesacoplar && onDesacoplar('popout')}
            title="Abrir ventana externa para streaming / grabación con fondos Croma y Transparencia en OBS Studio ('Captura de Ventana')"
            style={{
              backgroundColor: '#161920',
              color: '#cbd5e1',
              border: '1px solid #2b3240',
              padding: '4px 9px',
              borderRadius: '5px',
              fontSize: '0.68rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            OBS
          </button>

          {/* Botón Desacoplar Flotante In-App */}
          <button
            onClick={() => onDesacoplar && onDesacoplar('inapp')}
            title="Desacoplar a tarjeta flotante arrastrable dentro de esta pestaña"
            style={{
              backgroundColor: '#161920',
              color: '#cbd5e1',
              border: '1px solid #2b3240',
              padding: '4px 9px',
              borderRadius: '5px',
              fontSize: '0.68rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Maximize2 size={12} /> Flotante
          </button>
        </div>
      </div>

      {/* 2. VALORES PRINCIPALES: VBUS E IBUS EN GRANDE */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '12px',
          alignItems: 'center',
          margin: '8px 0'
        }}
      >
        {/* VBUS */}
        <div
          style={{
            backgroundColor: '#0c1424',
            border: '1px solid #161920',
            borderRadius: '10px',
            padding: '10px 14px'
          }}
        >
          <div style={{ color: '#fca5a5', fontSize: '0.75rem', fontWeight: 'bold' }}>VBUS</div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'flex-start', marginTop: '2px' }}>
            <span style={{ color: '#ff4444', fontSize: '2.2rem', fontWeight: 800, lineHeight: 1 }}>
              {vData.ent}
            </span>
            {vData.micro && (
              <span style={{ color: '#f87171', fontSize: '1rem', fontWeight: 700, marginLeft: '4px' }}>
                {vData.micro}
              </span>
            )}
            <span style={{ color: '#fca5a5', fontSize: '1.1rem', fontWeight: 700, marginLeft: '4px' }}>
              {vData.unit}
            </span>
          </div>
        </div>

        {/* IBUS */}
        <div
          style={{
            backgroundColor: '#0c1424',
            border: '1px solid #161920',
            borderRadius: '10px',
            padding: '10px 14px'
          }}
        >
          <div style={{ color: '#fde047', fontSize: '0.75rem', fontWeight: 'bold' }}>IBUS</div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'flex-start', marginTop: '2px' }}>
            <span style={{ color: '#facc15', fontSize: '2.2rem', fontWeight: 800, lineHeight: 1 }}>
              {iData.ent}
            </span>
            {iData.micro && (
              <span style={{ color: '#fde047', fontSize: '1rem', fontWeight: 700, marginLeft: '4px' }}>
                {iData.micro}
              </span>
            )}
            <span style={{ color: '#fde047', fontSize: '1.1rem', fontWeight: 700, marginLeft: '4px' }}>
              {iData.unit}
            </span>
          </div>
        </div>
      </div>

      {/* 3. FILA DE POTENCIA, PICO Y PINES USB-C */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: '#0c1424',
          border: '1px solid #161920',
          borderRadius: '8px',
          padding: '6px 12px',
          flexWrap: 'wrap',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ color: '#38bdf8', fontSize: '0.78rem', fontWeight: 'bold' }}>
            PWR: {fmtWatts(watts)}
          </span>
          <span style={{ color: '#10b981', fontSize: '0.78rem', fontWeight: 'bold' }}>
            PEAK: {peakIbus.toFixed(3)}A
          </span>
          <button
            onClick={resetPeak}
            title="Resetear pico de corriente"
            style={{
              background: '#161920',
              border: 'none',
              color: '#94a3b8',
              borderRadius: '3px',
              padding: '1px 5px',
              fontSize: '0.65rem',
              cursor: 'pointer'
            }}
          >
            <RotateCcw size={10} />
          </button>
        </div>

        {/* Pines USB-C */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: '#10b981', fontSize: '0.75rem', fontWeight: 'bold' }}>
            D+:{fmtPin(dp)}
          </span>
          <span style={{ color: '#eab308', fontSize: '0.75rem', fontWeight: 'bold' }}>
            D-:{fmtPin(dm)}
          </span>
          <span
            style={{
              color: cc1Activo ? '#10b981' : '#38bdf8',
              fontSize: '0.75rem',
              fontWeight: 'bold',
              border: cc1Activo ? '1px solid #10b981' : 'none',
              padding: cc1Activo ? '1px 4px' : 0,
              borderRadius: '3px',
              backgroundColor: cc1Activo ? 'rgba(16, 185, 129, 0.15)' : 'transparent'
            }}
          >
            {cc1Activo ? `[CC1:${fmtPin(cc1)}]` : `CC1:${fmtPin(cc1)}`}
          </span>
          <span
            style={{
              color: cc2Activo ? '#10b981' : '#c084fc',
              fontSize: '0.75rem',
              fontWeight: 'bold',
              border: cc2Activo ? '1px solid #10b981' : 'none',
              padding: cc2Activo ? '1px 4px' : 0,
              borderRadius: '3px',
              backgroundColor: cc2Activo ? 'rgba(16, 185, 129, 0.15)' : 'transparent'
            }}
          >
            {cc2Activo ? `[CC2:${fmtPin(cc2)}]` : `CC2:${fmtPin(cc2)}`}
          </span>
        </div>
      </div>
    </div>
  );
}
