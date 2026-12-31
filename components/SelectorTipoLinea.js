import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, Check, Plus, Trash2, Zap, Shield, Radio, Cpu, Star, Activity, Volume2, ArrowDown, Edit2 } from 'lucide-react';

export const CATEGORIAS_LINEAS = {
  alimentacion: {
    lbl: 'Alimentación (Voltajes / Power)',
    shortLbl: 'Alimentación',
    color: '#ef4444',
    bgPill: '#7f1d1d',
    icon: Zap,
    items: [
      'VBAT',
      'VBUS',
      'PP_BATT',
      'VPH_PWR',
      'PP_VDD_MAIN',
      'VCC',
      'VCC_IO',
      'VDD_MEM',
      'PP1V8_S2',
      'PP3V0_LDO',
      'PP0V8_CORE',
      'VREG_L6A_0P6',
      'LTE_VFE28',
      'AU_MICBIAS0',
      'LCM_LEDA',
      'LCM_LED_A',
      'LCM_LEDK',
      'LCM_LEDK1',
      'LCM_LEDK2',
      'BL_LED_A',
      'BL_ANODE',
      'VBOOST',
      'VLED',
      'AVDD',
      'ELVDD',
      'ELVSS',
      'VSP',
      'VSN',
      'CHG_IN',
      'BATT_THERM_PWR'
    ]
  },
  actuadores: {
    lbl: 'Salidas de Potencia / Actuador (Audio, Haptic, Motores)',
    shortLbl: 'Potencia / Actuador',
    color: '#f97316',
    bgPill: '#7c2d12',
    icon: Volume2,
    items: [
      'AU_VOUT0_N',
      'VIBR_PMU',
      'SPKR_OUT_N',
      'SPKR_OUT_P',
      'SPK_LP',
      'SPK_LN',
      'RCV',
      'EAR',
      'RCV_P',
      'RCV_N',
      'EAR_P',
      'EAR_N',
      'LINE_OUT',
      'HP_L',
      'HP_R',
      'PMI_HAP_OUT_P',
      'PMI_HAP_OUT_N',
      'HAPTIC_OUT_P',
      'HAPTIC_OUT_N',
      'VIB_MOTOR_P',
      'VIB_MOTOR_N'
    ]
  },
  comunicacion: {
    lbl: 'Comunicación (Buses / Protocolos)',
    shortLbl: 'Comunicación',
    color: '#6366f1',
    bgPill: '#3730a3',
    icon: Radio,
    items: [
      'USB_DP',
      'USB_DN',
      'BPI_BUS10',
      'TP_SPI2_SCLK',
      'TP_SPI2_MOSI',
      'TP_SPI2_MISO',
      'TP_SPI2_CS',
      'I2C_SDA',
      'I2C_SCL',
      'SMB_SDA',
      'SMB_SCL',
      'AP_TO_I2C_SDA',
      'AP_TO_I2C_SCL',
      'I2C',
      'SPI',
      'SPI_MOSI',
      'SPI_MISO',
      'SPI_CLK',
      'RFFE',
      'SWI',
      'BATT_SWI',
      'UART_TX',
      'UART_RX',
      'MIPI_DSI'
    ]
  },
  sensado: {
    lbl: 'Sensado (Térmico / ADC / Sensores)',
    shortLbl: 'Sensado',
    color: '#06b6d4',
    bgPill: '#083344',
    icon: Activity,
    items: [
      'SUB_USB_TEMP',
      'SAR_CS0_ANT0_MLB',
      'ANT_ID',
      'PA_THERM_ADC',
      'AP_THERM_ADC',
      'CPU_THERM',
      'CHG_THERM',
      'USB_THERM',
      'BATT_ISENSE',
      'BAT_CSENSE',
      'V_OUT_SENSE',
      'JACK_DET',
      'EAR_DET_ADC',
      'BOARD_ID',
      'BOARD_ID_ADC',
      'BATT_THERM',
      'BATT_NTC',
      'BATT_ID',
      'BATT_DET',
      'CELL_BAL',
      'NTC',
      'ID'
    ]
  },
  control: {
    lbl: 'Control & Sincronización',
    shortLbl: 'Control',
    color: '#10b981',
    bgPill: '#065f46',
    icon: Cpu,
    items: [
      'CTP_RST_X',
      'LCD_RST_CONN',
      'CTP_EINT_X',
      'DSI_TE',
      'LCM_CABC',
      'ANT_MATCH_LM',
      'RESET',
      'ENABLE',
      'INT',
      'CLK_32K',
      'SYS_CLK',
      'POWER_KEY',
      'VOL_UP',
      'VOL_DOWN',
      'EN_BL',
      'PWM_BL',
      'FAST_ID'
    ]
  },
  tierra: {
    lbl: 'Tierra & Neutro (GND / NC)',
    shortLbl: 'Tierra / NC',
    color: '#6b7280',
    bgPill: '#1f242d',
    icon: Shield,
    items: ['GND', 'NC']
  },
  custom: {
    lbl: 'Personalizadas',
    shortLbl: 'Personalizadas',
    color: '#8b5cf6',
    bgPill: '#5b21b6',
    icon: Star,
    items: []
  }
};

export default function SelectorTipoLinea({
  valor = 'DATA',
  onChange,
  tiposCustom = [],
  onAgregarTipo,
  onEliminarTipo,
  colorDeRed = null, // (red, pad) => ({ color }); Board View pasa aquí su tema de líneas
  nombreComponente = '',
  idPad = '',
  categoriaInicial = 'sensado',
  nombresReales = null, // { pad: [], placa: [], esquema: [] }: líneas que existen en esta placa o en su esquema
  detalle = null, // sustituye a "Pin X • Actual" en el título
  disparador = null // (abrir) => elemento; sustituye al botón ancho del formulario
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [categoriaActiva, setCategoriaActiva] = useState(categoriaInicial);
  const [verReales, setVerReales] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [nuevaRedInput, setNuevaRedInput] = useState('');
  const [catalogoLocal, setCatalogoLocal] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('catalogo_redes_personalizadas_v4') || localStorage.getItem('catalogo_redes_personalizadas_v3') || localStorage.getItem('catalogo_redes_personalizadas');
        const parsed = saved ? JSON.parse(saved) : {};
        const inicial = {};
        Object.keys(CATEGORIAS_LINEAS).forEach(k => {
          const base = (CATEGORIAS_LINEAS[k].items || []).filter(x => x !== 'DATA');
          const extra = Array.isArray(parsed[k]) ? parsed[k] : [];
          inicial[k] = Array.from(new Set([...base, ...extra]));
        });
        return inicial;
      } catch (e) {}
    }
    const def = {};
    Object.keys(CATEGORIAS_LINEAS).forEach(k => {
      def[k] = (CATEGORIAS_LINEAS[k].items || []).filter(x => x !== 'DATA');
    });
    return def;
  });

  const hayReales = Boolean(nombresReales && (nombresReales.pad.length || nombresReales.placa.length || nombresReales.esquema.length));
  const searchInputRef = useRef(null);
  const nuevoInputRef = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Guardar en localStorage de forma reactiva
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('catalogo_redes_personalizadas_v4', JSON.stringify(catalogoLocal));
      } catch (e) {}
    }
  }, [catalogoLocal]);

  // Si el valor actual coincide con una categoría específica, preseleccionarla al abrir
  useEffect(() => {
    if (isOpen) {
      setBusqueda('');
      setVerReales(hayReales);
      const v = String(valor || '').toUpperCase().trim();
      if (v === 'GND' || v === 'NC') {
        setCategoriaActiva('tierra');
      } else if (
        CATEGORIAS_LINEAS.actuadores?.items.includes(v) ||
        (catalogoLocal.actuadores || []).includes(v) ||
        /(SPKR|SPEAKER|SPK_|RCV|EAR|LINE_OUT|HP_L|HP_R|HAP_OUT|HAPTIC|VIB|MOTOR|BUZZER|AU_VOUT)/i.test(v)
      ) {
        setCategoriaActiva('actuadores');
      } else if (
        CATEGORIAS_LINEAS.sensado.items.includes(v) ||
        (catalogoLocal.sensado || []).includes(v) ||
        /(THERM|TEMP|SENSE|ISENSE|CSENSE|_ADC$|ADC_|JACK_DET|EAR_DET|BOARD_ID|SAR_|ANT_ID|NTC)/i.test(v)
      ) {
        setCategoriaActiva('sensado');
      } else if (
        CATEGORIAS_LINEAS.alimentacion.items.includes(v) ||
        (catalogoLocal.alimentacion || []).includes(v) ||
        /(LEDA|LED_A|LEDK|LED_K|ANODE|ANODO|CATODO|CATHODE|VBOOST|BOOST|VBAT|VPH|VDD|VBUS|VREG|VCC|CHARGER|CHG|BATT|VLED|AVDD|ELVDD|ELVSS|VSP|VSN|VIO|VBIAS|MICBIAS|MIC_BIAS|VFE|HV_|PP_|_PWR|POWER|VOLT|VOUT|VIN)/i.test(v)
      ) {
        setCategoriaActiva('alimentacion');
      } else if (
        CATEGORIAS_LINEAS.control.items.includes(v) ||
        (catalogoLocal.control || []).includes(v) ||
        /(RESET|RST|ENABLE|_EN$|^EN_|INT|IRQ|CLK|CLOCK|PWM|POWER_KEY|VOL_UP|VOL_DOWN|EINT|CABC|MATCH|DSI_TE|_TE$)/i.test(v)
      ) {
        setCategoriaActiva('control');
      } else if (
        CATEGORIAS_LINEAS.comunicacion.items.includes(v) ||
        (catalogoLocal.comunicacion || []).includes(v) ||
        /(I2C|SPI|UART|USB|MIPI|DSI|CSI|RFFE|SWI|BPI|SDA|SCL|MOSI|MISO|DP|DN|TX|RX)/i.test(v)
      ) {
        setCategoriaActiva('comunicacion');
      } else if (tiposCustom.includes(v) || (catalogoLocal.custom || []).includes(v)) {
        setCategoriaActiva('custom');
      }

      // Enfocar input de búsqueda tras montar
      setTimeout(() => {
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        }
      }, 50);
    }
  }, [isOpen, valor, hayReales]);

  // Cerrar con Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        e.stopImmediatePropagation(); // Esc cierra solo esta ventana, no lo que hay debajo
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen]);

  const obtenerItemsCategoria = (cat) => {
    const list = catalogoLocal[cat] !== undefined ? catalogoLocal[cat] : ((CATEGORIAS_LINEAS[cat]?.items || []).filter(x => x !== 'DATA'));
    const customGlobal = cat === 'custom' ? tiposCustom : [];
    return Array.from(new Set([...list, ...customGlobal]));
  };

  const handleSelect = (tipo) => {
    if (onChange) {
      let cat = categoriaActiva;
      const t = String(tipo || '').toUpperCase().trim();
      if (t === 'GND' || t === 'NC') {
        cat = 'tierra';
      } else if (
        obtenerItemsCategoria('actuadores').includes(t) ||
        /(SPKR|SPEAKER|SPK_|RCV|EAR|LINE_OUT|HP_L|HP_R|HAP_OUT|HAPTIC|VIB|MOTOR|BUZZER|AU_VOUT)/i.test(t)
      ) {
        cat = 'actuadores';
      } else if (
        obtenerItemsCategoria('sensado').includes(t) ||
        /(THERM|TEMP|SENSE|ISENSE|CSENSE|_ADC$|ADC_|JACK_DET|EAR_DET|BOARD_ID|SAR_|ANT_ID|NTC)/i.test(t)
      ) {
        cat = 'sensado';
      } else if (
        obtenerItemsCategoria('alimentacion').includes(t) ||
        /(LEDA|LED_A|LEDK|LED_K|ANODE|ANODO|CATODO|CATHODE|VBOOST|BOOST|VBAT|VPH|VDD|VBUS|VREG|VCC|CHARGER|CHG|BATT|VLED|AVDD|ELVDD|ELVSS|VSP|VSN|VIO|VBIAS|MICBIAS|MIC_BIAS|VFE|HV_|PP_|_PWR|POWER|VOLT|VOUT|VIN)/i.test(t)
      ) {
        cat = 'alimentacion';
      } else if (
        obtenerItemsCategoria('control').includes(t) ||
        /(RESET|RST|ENABLE|_EN$|^EN_|INT|IRQ|CLK|CLOCK|PWM|POWER_KEY|VOL_UP|VOL_DOWN|EINT|CABC|MATCH|DSI_TE|_TE$)/i.test(t)
      ) {
        cat = 'control';
      } else if (obtenerItemsCategoria('comunicacion').includes(t) || /(I2C|SPI|UART|USB|MIPI|DSI|CSI|RFFE|SWI|BPI|SDA|SCL|MOSI|MISO|DP|DN|TX|RX)/i.test(t)) {
        cat = 'comunicacion';
      }
      onChange(t, cat);
    }
    setIsOpen(false);
  };

  // El nombre viene de la placa o del esquema: la categoría la deduce quien lo recibe
  const elegirReal = (nombre) => { onChange?.(nombre, null); setIsOpen(false); };

  const guardarNuevaRed = (e) => {
    if (e) e.preventDefault();
    const limpia = nuevaRedInput.trim().toUpperCase().replace(/\s+/g, '_');
    if (!limpia) return;

    setCatalogoLocal(prev => {
      const arr = prev[categoriaActiva] || (CATEGORIAS_LINEAS[categoriaActiva]?.items || []).filter(x => x !== 'DATA');
      if (!arr.includes(limpia)) {
        return { ...prev, [categoriaActiva]: [...arr, limpia] };
      }
      return prev;
    });

    if (onAgregarTipo) {
      onAgregarTipo(limpia, categoriaActiva);
    }

    setNuevaRedInput('');
    handleSelect(limpia);
  };

  const editarRed = (cat, redVieja) => {
    const nuevoNombre = window.prompt(`Editar nombre de la línea en "${CATEGORIAS_LINEAS[cat]?.shortLbl || cat}":`, redVieja);
    if (!nuevoNombre) return;
    const limpia = nuevoNombre.trim().toUpperCase().replace(/\s+/g, '_');
    if (!limpia || limpia === redVieja) return;

    setCatalogoLocal(prev => {
      const arr = prev[cat] || (CATEGORIAS_LINEAS[cat]?.items || []).filter(x => x !== 'DATA');
      const actualizados = arr.map(item => item === redVieja ? limpia : item);
      return { ...prev, [cat]: actualizados };
    });

    if (valor === redVieja && onChange) {
      onChange(limpia, cat);
    }
  };

  const eliminarRed = (cat, red) => {
    if (!window.confirm(`¿Seguro que deseas eliminar la línea "${red}" de la categoría "${CATEGORIAS_LINEAS[cat]?.shortLbl || cat}"?`)) {
      return;
    }
    setCatalogoLocal(prev => {
      const arr = prev[cat] || (CATEGORIAS_LINEAS[cat]?.items || []).filter(x => x !== 'DATA');
      return { ...prev, [cat]: arr.filter(item => item !== red) };
    });
    if (onEliminarTipo) {
      onEliminarTipo(red);
    }
  };

  const colorDeCategoria = (key) => (colorDeRed
    ? colorDeRed('', { tipo: key === 'tierra' ? 'GND' : 'DATA', categoria: key }).color
    : CATEGORIAS_LINEAS[key]?.color);

  const getPillColor = (tipo) => {
    if (colorDeRed) return colorDeRed(tipo).color;
    if (!tipo) return '#eab308';
    const t = String(tipo).toUpperCase().trim();
    if (t === 'GND') return '#4b5563';
    if (t === 'NC') return '#1e3a8a';
    if (
      obtenerItemsCategoria('actuadores').includes(t) ||
      /(SPKR|SPEAKER|SPK_|RCV|EAR|LINE_OUT|HP_L|HP_R|HAP_OUT|HAPTIC|VIB|MOTOR|BUZZER|AU_VOUT)/i.test(t)
    ) return '#f97316';
    if (
      obtenerItemsCategoria('sensado').includes(t) ||
      /(THERM|TEMP|SENSE|ISENSE|CSENSE|_ADC$|ADC_|JACK_DET|EAR_DET|BOARD_ID|SAR_|ANT_ID|NTC)/i.test(t)
    ) return '#06b6d4';
    if (
      obtenerItemsCategoria('alimentacion').includes(t) ||
      /(LEDA|LED_A|LEDK|LED_K|ANODE|ANODO|CATODO|CATHODE|VBOOST|BOOST|VBAT|VPH|VDD|VBUS|VREG|VCC|CHARGER|CHG|BATT|VLED|AVDD|ELVDD|ELVSS|VSP|VSN|VIO|VBIAS|MICBIAS|MIC_BIAS|VFE|HV_|PP_|_PWR|POWER|VOLT|VOUT|VIN)/i.test(t)
    ) return '#ef4444';
    if (
      obtenerItemsCategoria('control').includes(t) ||
      /(RESET|RST|ENABLE|_EN$|^EN_|INT|IRQ|CLK|CLOCK|PWM|POWER_KEY|VOL_UP|VOL_DOWN|EINT|CABC|MATCH|DSI_TE|_TE$)/i.test(t)
    ) return '#10b981';
    if (obtenerItemsCategoria('comunicacion').includes(t) || /(I2C|SPI|UART|USB|MIPI|DSI|CSI|RFFE|SWI|BPI|SDA|SCL|MOSI|MISO|DP|DN|TX|RX)/i.test(t)) {
      return '#6366f1';
    }
    if (obtenerItemsCategoria('custom').includes(t)) {
      return '#8b5cf6';
    }
    return '#eab308';
  };

  // Filtrado por búsqueda en todo el catálogo o por categoría
  const query = busqueda.trim().toUpperCase();
  let itemsAMostrar = [];

  if (query) {
    // Buscar en todas las categorías
    const todos = [];
    Object.keys(CATEGORIAS_LINEAS).forEach(cat => {
      obtenerItemsCategoria(cat).forEach(item => {
        if (item.toUpperCase().includes(query) && !todos.some(x => x.item === item)) {
          todos.push({ item, cat });
        }
      });
    });
    itemsAMostrar = todos;
  } else {
    itemsAMostrar = obtenerItemsCategoria(categoriaActiva).map(item => ({ item, cat: categoriaActiva }));
  }

  // Primero lo que existe en este equipo; el catálogo general va después y sin repetir
  const MAXIMO_REALES = 120;
  const grupos = [];
  let hayExacta = false;
  if (isOpen && hayReales && (query || verReales)) {
    const vistos = new Set();
    [['pad', 'De este pad, según el esquema'], ['placa', 'En esta placa'], ['esquema', 'En el esquema']].forEach(([id, titulo]) => {
      const todos = nombresReales[id].filter((n) => (!query || n.includes(query)) && !vistos.has(n));
      todos.forEach((n) => vistos.add(n));
      if (todos.length) grupos.push({ id, titulo, todos });
    });
    hayExacta = vistos.has(query.replace(/\s+/g, '_'));
    itemsAMostrar = query ? itemsAMostrar.filter(({ item }) => !vistos.has(item)) : [];
  }
  const tituloGrupo = { gridColumn: '1 / -1', fontSize: '11px', fontWeight: 600, color: '#8b92a5' };

  const renderModalContent = () => (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsOpen(false);
      }}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        colorScheme: 'dark',
        backgroundColor: 'rgba(0, 0, 0, 0.78)',
        backdropFilter: 'blur(5px)',
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        animation: 'fadeIn 0.15s ease-out'
      }}
    >
      <div
        style={{
          backgroundColor: '#090a0c',
          border: '1px solid #1f242d',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '520px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.85), 0 0 25px rgba(56, 189, 248, 0.15)',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera del Modal */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 20px',
          borderBottom: '1px solid #161920',
          backgroundColor: '#111317'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.2rem' }}></span>
            <div>
              <div style={{ fontSize: '0.95rem', fontWeight: 'bold', color: '#f8fafc' }}>
                Seleccionar Tipo y Nombre de Línea
              </div>
              <div style={{ fontSize: '0.75rem', color: '#38bdf8' }}>
                {detalle || <>{nombreComponente ? `${nombreComponente} — ` : ''}Pin {idPad || ''} • Actual: <strong style={{ color: '#38bdf8' }}>{valor}</strong></>}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            style={{
              background: '#161920',
              border: '1px solid #1f242d',
              color: '#94a3b8',
              borderRadius: '8px',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.15s'
            }}
            title="Cerrar (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        {/* Acceso Ultrarrápido a GND y NC */}
        <div style={{ padding: '12px 20px', backgroundColor: '#090d16', borderBottom: '1px solid #161920', display: 'flex', gap: '10px' }}>
          <button
            type="button"
            onClick={() => handleSelect('GND')}
            style={{
              flex: 1,
              padding: '10px',
              background: valor === 'GND' ? '#1f242d' : '#161920',
              color: 'white',
              border: valor === 'GND' ? '2px solid #38bdf8' : '1px solid #1f242d',
              borderRadius: '8px',
              fontWeight: 'bold',
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: valor === 'GND' ? '0 0 12px rgba(0,255,255,0.2)' : 'none'
            }}
          >
            <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#9ca3af' }} />
             GND (Tierra / Masa)
          </button>
          <button
            type="button"
            onClick={() => handleSelect('NC')}
            style={{
              flex: 1,
              padding: '10px',
              background: valor === 'NC' ? '#1e3a8a' : '#161920',
              color: 'white',
              border: valor === 'NC' ? '2px solid #38bdf8' : '1px solid #1f242d',
              borderRadius: '8px',
              fontWeight: 'bold',
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: valor === 'NC' ? '0 0 12px rgba(59,130,246,0.3)' : 'none'
            }}
          >
            <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#60a5fa' }} />
             NC (No Conectado)
          </button>
        </div>

        {/* Buscador en Vivo */}
        <div style={{ padding: '12px 20px', borderBottom: '1px solid #161920', backgroundColor: '#090a0c' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: '#161920',
            border: '1px solid #1f242d',
            borderRadius: '8px',
            padding: '8px 12px'
          }}>
            <Search size={16} color="#38bdf8" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Escribe para buscar... (ej: SPKR, NTC, ID, SDA, VBAT)"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                color: '#fff',
                fontSize: '0.85rem',
                outline: 'none',
                fontWeight: 'bold'
              }}
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Pregunta / Acción rápida si no existe la línea en la categoría actual */}
          {busqueda.trim() && !hayExacta && !obtenerItemsCategoria(categoriaActiva).some(x => x.toUpperCase() === busqueda.trim().toUpperCase().replace(/\s+/g, '_')) && (
            <div style={{
              marginTop: '10px',
              padding: '8px 12px',
              backgroundColor: 'rgba(2, 132, 199, 0.12)',
              border: '1px dashed #38bdf8',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              flexWrap: 'wrap'
            }}>
              <div style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
                ¿Guardar <strong>"{busqueda.trim().toUpperCase().replace(/\s+/g, '_')}"</strong> en <span style={{ color: colorDeCategoria(categoriaActiva) || '#f97316', fontWeight: 'bold' }}>{CATEGORIAS_LINEAS[categoriaActiva]?.shortLbl || categoriaActiva}</span>?
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => {
                    const limpia = busqueda.trim().toUpperCase().replace(/\s+/g, '_');
                    setNuevaRedInput(limpia);
                    setBusqueda('');
                    setTimeout(() => {
                      if (nuevoInputRef.current) nuevoInputRef.current.focus();
                    }, 50);
                  }}
                  style={{
                    background: '#161920',
                    color: '#38bdf8',
                    border: '1px solid #0284c7',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    fontSize: '0.72rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                  title="Borra la búsqueda y copia el nombre al campo inferior '+ Agregar'"
                >
                  <ArrowDown size={12} />
                  Copiar a +Agregar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const limpia = busqueda.trim().toUpperCase().replace(/\s+/g, '_');
                    if (!limpia) return;
                    setCatalogoLocal(prev => {
                      const arr = prev[categoriaActiva] || [];
                      if (!arr.includes(limpia)) {
                        return { ...prev, [categoriaActiva]: [...arr, limpia] };
                      }
                      return prev;
                    });
                    if (onAgregarTipo) {
                      onAgregarTipo(limpia, categoriaActiva);
                    }
                    setBusqueda('');
                    handleSelect(limpia);
                  }}
                  style={{
                    background: '#0284c7',
                    color: 'white',
                    border: 'none',
                    padding: '4px 10px',
                    borderRadius: '6px',
                    fontSize: '0.72rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    boxShadow: 'none'
                  }}
                  title="Guardar de inmediato en esta categoría y asignar al pin"
                >
                  <Plus size={12} />
                  Guardar y Asignar
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Pestañas de Categoría (visibles cuando no hay texto de búsqueda activo) */}
        {!query && (
          <div style={{
            display: 'flex',
            gap: '6px',
            padding: '10px 20px',
            overflowX: 'auto',
            borderBottom: '1px solid #161920',
            backgroundColor: '#090d16'
          }}>
            {hayReales && (
              <button
                type="button"
                aria-pressed={verReales}
                onClick={() => setVerReales(true)}
                style={{
                  padding: '6px 12px', borderRadius: '8px', fontSize: '0.74rem', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap',
                  border: verReales ? '1px solid #2b4c7e' : '1px solid #161920',
                  background: verReales ? '#162032' : '#111317',
                  color: verReales ? '#93c5fd' : '#94a3b8'
                }}
              >
                De este equipo
              </button>
            )}
            {Object.keys(CATEGORIAS_LINEAS).map((key) => {
              const cat = CATEGORIAS_LINEAS[key];
              const colorCat = colorDeCategoria(key);
              const IconComp = cat.icon;
              const isSelected = !verReales && categoriaActiva === key;
              const count = obtenerItemsCategoria(key).length;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => { setVerReales(false); setCategoriaActiva(key); }}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: isSelected ? `1px solid ${colorCat}` : '1px solid #161920',
                    background: isSelected ? 'rgba(255,255,255,0.08)' : '#111317',
                    color: isSelected ? '#fff' : '#94a3b8',
                    fontSize: '0.74rem',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s'
                  }}
                >
                  <IconComp size={13} color={colorCat} />
                  <span>{cat.shortLbl}</span>
                  <span style={{
                    fontSize: '0.65rem',
                    padding: '1px 5px',
                    borderRadius: '10px',
                    background: isSelected ? colorCat : '#1f242d',
                    color: isSelected ? '#000' : '#fff'
                  }}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Lista de Líneas con Scroll */}
        <div style={{
          padding: '14px 20px',
          overflowY: 'auto',
          maxHeight: '340px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
          gap: '8px'
        }}>
          {grupos.map(({ id, titulo, todos }) => (
            <React.Fragment key={id}>
              <div style={tituloGrupo}>{titulo}</div>
              {todos.slice(0, MAXIMO_REALES).map((nombre) => (
                <button
                  key={nombre}
                  type="button"
                  onClick={() => elegirReal(nombre)}
                  title={nombre}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, padding: '8px 10px', borderRadius: '6px', cursor: 'pointer',
                    border: valor === nombre ? '1px solid #2b4c7e' : '1px solid #1f242d',
                    backgroundColor: valor === nombre ? '#162032' : '#161920',
                    color: valor === nombre ? '#93c5fd' : '#f3f4f6'
                  }}
                >
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0, backgroundColor: getPillColor(nombre) }} />
                  <span style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nombre}</span>
                </button>
              ))}
              {todos.length > MAXIMO_REALES && <div style={{ ...tituloGrupo, fontWeight: 400 }}>Y {todos.length - MAXIMO_REALES} más. Escribe parte del nombre para encontrarla.</div>}
            </React.Fragment>
          ))}
          {grupos.length > 0 && itemsAMostrar.length > 0 && <div style={tituloGrupo}>Catálogo general: no aparecen en este equipo</div>}
          {itemsAMostrar.length > 0 ? (
            itemsAMostrar.map(({ item, cat }) => {
              const isSelected = valor === item;
              const pillColor = getPillColor(item);
              const esCustom = (catalogoLocal[cat] || []).includes(item) || tiposCustom.includes(item);

              return (
                <div
                  key={`${cat}_${item}`}
                  onClick={() => handleSelect(item)}
                  style={{
                    backgroundColor: isSelected ? 'rgba(0, 255, 255, 0.15)' : '#161920',
                    border: isSelected ? '1px solid #38bdf8' : '1px solid #1f242d',
                    borderRadius: '8px',
                    padding: '8px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    boxShadow: isSelected ? '0 0 10px rgba(0, 255, 255, 0.2)' : 'none'
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = '#1f242d';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = '#161920';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: pillColor,
                        flexShrink: 0
                      }}
                    />
                    <span style={{
                      fontSize: '0.78rem',
                      fontWeight: 'bold',
                      color: isSelected ? '#38bdf8' : '#f8fafc',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}>
                      {item}
                    </span>
                  </div>

                  {cat !== 'tierra' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '3px', flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => editarRed(cat, item)}
                        style={{
                          background: 'rgba(56, 189, 248, 0.15)',
                          color: '#38bdf8',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '3px 4px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.15s'
                        }}
                        title={`Editar nombre de "${item}"`}
                      >
                        <Edit2 size={11} />
                      </button>

                      <button
                        type="button"
                        onClick={() => eliminarRed(cat, item)}
                        style={{
                          background: 'rgba(239, 68, 68, 0.15)',
                          color: '#f87171',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '3px 4px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.15s'
                        }}
                        title={`Eliminar "${item}" de la categoría`}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          ) : grupos.length > 0 ? null : (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '30px 10px', color: '#64748b', fontSize: '0.85rem' }}>
              No se encontraron líneas con "{busqueda}". Puedes crearla abajo 
            </div>
          )}
        </div>

        {/* Pie: Crear Nueva Red Personalizada */}
        <div style={{
          padding: '14px 20px',
          borderTop: '1px solid #161920',
          backgroundColor: '#090d16'
        }}>
          <form onSubmit={guardarNuevaRed} style={{ display: 'flex', gap: '8px' }}>
            <input
              ref={nuevoInputRef}
              type="text"
              placeholder={`Guardar nueva red en ${CATEGORIAS_LINEAS[categoriaActiva]?.shortLbl || 'categoría'} (ej: ${categoriaActiva === 'actuadores' ? 'SPKR_AMP_OUT' : 'BATT_ALERT'})...`}
              value={nuevaRedInput}
              onChange={(e) => setNuevaRedInput(e.target.value)}
              style={{
                flex: 1,
                background: '#161920',
                color: '#38bdf8',
                border: '1px solid #475569',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '0.8rem',
                fontWeight: 'bold',
                outline: 'none'
              }}
            />
            <button
              type="submit"
              disabled={!nuevaRedInput.trim()}
              style={{
                background: nuevaRedInput.trim() ? '#0284c7' : '#1f242d',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                padding: '8px 14px',
                fontSize: '0.8rem',
                fontWeight: 'bold',
                cursor: nuevaRedInput.trim() ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                whiteSpace: 'nowrap',
                transition: 'all 0.2s'
              }}
            >
              <Plus size={14} />
              Agregar
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ position: 'relative', display: 'inline-block', width: disparador ? 'auto' : '100%' }}>
      {/* Botón disparador principal en el formulario */}
      {disparador ? disparador(() => setIsOpen(true)) : <button
        type="button"
        onClick={() => setIsOpen(true)}
        style={{
          background: '#161920',
          color: 'white',
          border: '1px solid #1f242d',
          padding: '6px 12px',
          borderRadius: '6px',
          cursor: 'pointer',
          fontWeight: 'bold',
          fontSize: '0.8rem',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          outline: 'none',
          boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
          transition: 'all 0.15s',
          width: '100%',
          justifyContent: 'space-between'
        }}
        title="Clic para seleccionar o buscar un tipo/nombre de red"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
          <span
            style={{
              display: 'inline-block',
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: getPillColor(valor),
              flexShrink: 0
            }}
          />
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {!valor || valor === 'DATA' || valor === 'PIN' || /^(LINEA_\d+|PIN_\d+)/i.test(valor) ? 'Asignar Nombre / Tipo de Línea...' : valor}
          </span>
        </div>
        <span style={{ fontSize: '0.65rem', opacity: 0.7 }}>▼</span>
      </button>}

      {/* Renderizado mediante Portal en document.body para evitar recortes */}
      {isOpen && mounted && typeof document !== 'undefined' && createPortal(
        renderModalContent(),
        document.body
      )}
    </div>
  );
}
