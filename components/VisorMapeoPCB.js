import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import {
  Save, Trash2, Plus, Move, ZoomIn, ZoomOut, Layers, Maximize2,
  Settings, Edit, Edit3, Play, HelpCircle, Activity, Check, AlertTriangle,
  Map, Eye, EyeOff, Clipboard, RefreshCw, ChevronRight, ChevronLeft, CheckCircle2,
  Image as ImageIcon, Upload, RotateCcw, X, Link, Search, RotateCw, Lock, Zap, ArrowLeftRight, Tag, Gauge, FolderOpen, MousePointer, Usb,
  Palette, PanelRight, Crosshair, FlipHorizontal, Grid, FileText, Hexagon
} from 'lucide-react';
import SelectorTipoLinea from './SelectorTipoLinea';
import BandejaPinesFPC from './BandejaPinesFPC';
import ModalColoresLineas from './boardview/ModalColoresLineas';
import InspectorConsultaPro from './boardview/InspectorConsultaPro';
import BarraSelloSMD from './boardview/BarraSelloSMD';
import ModalGeneradorIC from './boardview/ModalGeneradorIC';
import VisorDocumentoSplit from './boardview/VisorDocumentoSplit';
import ModalAyudaDocs from './boardview/ModalAyudaDocs';
import BannerPlacaExterna from './boardview/BannerPlacaExterna';
import { recalcularPosicionPadsIC } from '../utils/icMatrixGenerator';
import { FPC_CONNECTOR_PRESETS, construirConectorDesdePreset } from '../utils/fpcConnectorPresets';
import {
  esTipoSelloSmd,
  extraerDimensionesDesdeComponente,
  calcularGeometriaSello,
  construirComponenteSelloSMD
} from '../utils/smdStampPresets';
import {
  reunirComponentesModelo,
  siguienteDesignador,
  siguientePinFpcSuelto,
  leerPinFpcSuelto,
  siguienteIdPad,
  esDesignadorProvisional,
  esNombreRepetido,
  renombrarRedesPropias,
  propagarRenombre,
  renombrarRedesEnRutas,
  renombrarRedesEnSecuencias,
  invertirRedes
} from '../utils/boardviewDesignadores';
import { moverComponente, moverPad, UMBRAL_ARRASTRE_PX } from '../utils/boardviewMoverPads';
import {
  alternarElemento,
  alternarPad,
  clonarPieza,
  clonarSeleccion,
  depurarSeleccion,
  elementoDeClic,
  elementoDePad,
  elementosEnRecuadro,
  eliminarSeleccion,
  estaSeleccionado,
  moverSeleccion,
  padsEnRecuadro,
  sumarElementos,
  tienePadsSueltos
} from '../utils/boardviewSeleccion';
import CampoNombrePieza from './boardview/CampoNombrePieza';
import CapaSeleccionMultiple from './boardview/CapaSeleccionMultiple';
import BarraSeleccionMultiple from './boardview/BarraSeleccionMultiple';
import { asignarLinea, igualarCategoria, lineaComun, padConLinea, padsParaLinea } from '../utils/asignarLinea';
import TooltipPad from './boardview/TooltipPad';

const Visor3DProceduralPCB = dynamic(() => import('./boardview/Visor3DProceduralPCB'), {
  ssr: false,
  loading: () => (
    <div style={{ flex: 1, height: '100%', backgroundColor: '#090a0c', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8b92a5', fontSize: '0.8rem' }}>
      Cargando motor 3D...
    </div>
  )
});
import {
  cargarTemaColoresLineas,
  obtenerColorSemanticoPad,
  COLOR_SELECCION_RESERVADO,
  COLOR_GND_RESERVADO,
  COLOR_NC_RESERVADO
} from '../utils/lineColorTheme';
import BoardviewRatsnest, {
  normalizarConfigRutaNet,
  crearEdgeKey,
  crearPadKey,
  resolverAristasRed
} from './BoardviewRatsnest';
import { exportarVideoAnimacionBoardview } from '../utils/boardviewVideoExporter';
import { parseBoardviewFile, generarPlacaDemoCad } from '../utils/boardviewCadParser';
import ModalCargarPlanos from './boardview/ModalCargarPlanos';
import FranjaEsquema from './boardview/FranjaEsquema';
import { Segmentado } from './ui/piezas';
import LineaSegunEsquema from './boardview/LineaSegunEsquema';
import { lineasDeIndice, lineasDePlaca } from '../utils/nombresDeLinea';
import AvisoSinGuardar from './boardview/AvisoSinGuardar';
import { armarPartes, voltearParte } from '../utils/cargarPlanos';
import { acompanarVolteo, intercambiarCaras, reflejar } from '../utils/ensamblePlacas';
import FranjaSeparadora from './boardview/FranjaSeparadora';
import CarasVecinas, { SaltosEntreCaras, TituloCara } from './boardview/CarasVecinas';
import useCarasJuntas from './boardview/useCarasJuntas';
import useFotoGuia from './boardview/useFotoGuia';
import ControlesFotoGuia from './boardview/ControlesFotoGuia';
import ModalFotoGuia from './boardview/ModalFotoGuia';
import ModalLineasEsquema from './boardview/ModalLineasEsquema';
import PanelConfirmarPads from './boardview/PanelConfirmarPads';
import LineasDePieza from './boardview/LineasDePieza';
import MarcosPorConfirmar from './boardview/MarcosPorConfirmar';
import ResultadosBusqueda from './boardview/ResultadosBusqueda';
import MarcasMedicion from './boardview/MarcasMedicion';
import MedicionInvertida from './boardview/MedicionInvertida';
import useAutoHold from './boardview/useAutoHold';
import { COLOR_PAD_MEDIDO, escalaDeLectura, evaluarPad, hayMedicion, lecturaCoincide, lecturaEnUnidadBase } from '../utils/estadoMedicion';
import { medidaAlSoltar, radioPad, recuadroDibujo, redondear2 } from '../utils/medidasDibujo';
import AgujerosPlaca from './boardview/AgujerosPlaca';
import { pasoEntreCaras } from '../utils/disposicionCaras';
import EtiquetaPieza from './boardview/EtiquetaPieza';
import { aplicarAsignaciones, cruzarEsquema } from '../utils/esquemaAPlaca';
import { buscarLineas, lineaUnica, lineasPendientes, puntosDeLinea, sinLinea, zonaDe } from '../utils/lineasPieza';
import { crearDestinos } from '../utils/esquemaClicPlaca';
import useEsquemaModelo from '../hooks/useEsquemaModelo';
import {
  repararRutasTrasEliminarPads,
  migrarRutasPorReemplazoPadKeys,
  autoConectarPadEnRedManual
} from '../utils/boardviewRouteRepair';
import {
  normalizarNetName,
  esRedPropagable,
  normalizarValorMedicion,
  getPropSano,
  getPropActual,
  extraerValorPad,
  normalizarConectoresFpc,
  obtenerValoresPinFpc,
  autoMatchFpcBoardview,
  actualizarPadConPropagacion,
  copiarActualASanoVacio,
  etiquetaPad
} from '../utils/boardviewNetUtils';
import {
  optimizarYComprimirImagen,
  subirImagenStorage,
  eliminarImagenStorage,
  esUrlFirebaseStorage
} from '../lib/storageHelper';

const TIPOS_COMPONENTE = ['Capacitor', 'Resistencia', 'Diodo', 'Bobina', 'IC', 'Conector', 'Pin_FPC', 'TestPoint', 'Transistor'];

const TIPO_ABREVIATURAS = {
  Capacitor: 'C',
  Resistencia: 'R',
  Diodo: 'D',
  Bobina: 'L',
  IC: 'U',
  Conector: 'J',
  Pin_FPC: 'J',
  TestPoint: 'TP',
  Transistor: 'Q'
};

const TEXTO_HOLD = {
  espera: 'Apoya las puntas. Si marca OL, pulsa O',
  midiendo: 'Midiendo, no muevas las puntas',
  guardado: 'Guardado. Levanta las puntas'
};

const esPadSinMedida = (pad) => ['GND', 'NC'].includes(normalizarNetName(pad.tipo)) || ['GND', 'NC'].includes(normalizarNetName(pad.netName));

// Al cambiar de línea, la lectura invertida anterior ya no vale
const SIN_INVERTIDA = (pad) => ({
  ...(pad.valorSanoDiodoInv ? { valorSanoDiodoInv: '---' } : {}),
  ...(pad.valorActualDiodoInv ? { valorActualDiodoInv: '---' } : {})
});

const ESCALAS_CONFIG = [
  { id: 'diodo', label: ' Diodo', unidad: 'V', color: '#3b82f6', border: '#60a5fa' },
  { id: 'voltio', label: ' Voltios', unidad: 'V', color: '#ef4444', border: '#f87171' },
  { id: 'ua', label: ' uA', unidad: 'uA', color: '#10b981', border: '#34d399' },
  { id: 'ohmio', label: ' Ohmios', unidad: 'Ω', color: '#a855f7', border: '#c084fc' }
];

// Sugerencias iniciales comunes de Net Names organizadas
const NET_NAMES_BASE = [
  'VPH_PWR', 'PP_VDD_MAIN', 'VBAT', 'VBUS_USB', 'LCM_LEDA', 'PP_BATT_VCC', 'PP1V8_S2', 'PP3V0_LDO',
  'AP_TO_I2C_SDA', 'AP_TO_I2C_SCL', 'SPI_AP_MOSI', 'SPI_AP_MISO', 'SPI_AP_CLK',
  'PMIC_TO_CPU_RESET', 'VREG_L6A_0P6', 'USB_HS_DP', 'USB_HS_DN', 'CLK_32K_IN', 'GND', 'NC'
];

const CATEGORIAS_NETS = {
  todas: { id: 'todas', label: ' Todas las Redes', color: '#38bdf8' },
  alimentacion: {
    id: 'alimentacion',
    label: ' Alimentación (Voltajes / Power)',
    color: '#ef4444',
    items: [
      'VPH_PWR', 'PP_VDD_MAIN', 'VBAT', 'VBUS_USB', 'PP_BATT_VCC', 'PP1V8_S2', 'PP3V0_LDO', 'PP0V8_CORE',
      'VREG_L6A_0P6', 'VCC', 'VCC_IO', 'VDD_MEM', 'LTE_VFE28', 'AU_MICBIAS0', 'LCM_LEDA', 'LCM_LED_A', 'LCM_LEDK', 'LCM_LEDK1', 'LCM_LEDK2',
      'BL_LED_A', 'BL_ANODE', 'VBOOST', 'VLED', 'AVDD', 'ELVDD', 'ELVSS', 'VSP', 'VSN'
    ]
  },
  actuadores: {
    id: 'actuadores',
    label: ' Salidas de Potencia / Actuador',
    color: '#f97316',
    items: [
      'AU_VOUT0_N', 'VIBR_PMU', 'SPKR_OUT_N', 'SPKR_OUT_P', 'SPK_LP', 'SPK_LN', 'RCV', 'EAR', 'RCV_P', 'RCV_N', 'EAR_P', 'EAR_N',
      'LINE_OUT', 'HP_L', 'HP_R', 'PMI_HAP_OUT_P', 'PMI_HAP_OUT_N', 'HAPTIC_OUT_P', 'HAPTIC_OUT_N',
      'VIB_MOTOR_P', 'VIB_MOTOR_N'
    ]
  },
  comunicacion: {
    id: 'comunicacion',
    label: ' Comunicación (Buses / Protocolos)',
    color: '#6366f1',
    items: ['USB_DP', 'BPI_BUS10', 'TP_SPI2_SCLK', 'TP_SPI2_MOSI', 'TP_SPI2_MISO', 'TP_SPI2_CS', 'AP_TO_I2C_SDA', 'AP_TO_I2C_SCL', 'SPI_AP_MOSI', 'SPI_AP_MISO', 'SPI_AP_CLK', 'SPI_AP_CS', 'UART_TX', 'UART_RX', 'USB_HS_DP', 'USB_HS_DN', 'RFFE_DATA', 'RFFE_CLK', 'SWI_DATA', 'MIPI_DSI']
  },
  sensado: {
    id: 'sensado',
    label: ' Sensado (Térmico / ADC / Sensores)',
    color: '#06b6d4',
    items: [
      'SUB_USB_TEMP', 'SAR_CS0_ANT0_MLB', 'ANT_ID', 'PA_THERM_ADC', 'AP_THERM_ADC', 'CPU_THERM', 'CHG_THERM',
      'USB_THERM', 'BATT_ISENSE', 'BAT_CSENSE', 'V_OUT_SENSE', 'JACK_DET', 'EAR_DET_ADC', 'BOARD_ID',
      'BOARD_ID_ADC', 'BATT_THERM', 'BATT_NTC', 'BATT_ID', 'BATT_DET', 'CELL_BAL', 'NTC', 'ID'
    ]
  },
  generico: {
    id: 'generico',
    label: ' Pin Genérico (Sin Asignar)',
    color: '#eab308',
    items: []
  },
  control: {
    id: 'control',
    label: ' Control y Sincronización',
    color: '#10b981',
    items: [
      'CTP_RST_X', 'LCD_RST_CONN', 'CTP_EINT_X', 'DSI_TE', 'LCM_CABC', 'ANT_MATCH_LM',
      'PMIC_TO_CPU_RESET', 'CLK_32K_IN', 'SYS_CLK_19M2', 'POWER_KEY_L', 'VOL_UP_KEY', 'VOL_DOWN_KEY',
      'ENABLE', 'EN_BL', 'PWM_BL', 'INT_TOUCH', 'RST_TOUCH'
    ]
  },
  tierra: {
    id: 'tierra',
    label: ' Tierra y Neutro (GND / NC)',
    color: '#6b7280',
    items: ['GND', 'NC']
  },
  custom: {
    id: 'custom',
    label: ' Redes Personalizadas',
    color: '#8b5cf6',
    items: []
  }
};

export const deducirCategoriaDeNet = (netName, pad = null) => {
  const n = String(netName || pad?.netName || '').toUpperCase().trim();

  // 1. TIERRA Y NEUTRO
  if (n === 'GND' || n === 'GROUND' || n.endsWith('_GND') || n === 'AGND' || n === 'DGND' || n.startsWith('GND_')) return 'tierra';
  if (n === 'NC' || n === 'NO_CONNECT') return 'tierra';

  // 2. CATÁLOGO PERSONALIZADO EN LOCALSTORAGE (prioridad máxima del usuario)
  if (typeof window !== 'undefined' && n) {
    try {
      const saved = localStorage.getItem('catalogo_redes_personalizadas_v4') || localStorage.getItem('catalogo_redes_personalizadas_v3') || localStorage.getItem('catalogo_redes_personalizadas');
      if (saved) {
        const catObj = JSON.parse(saved);
        for (const [catKey, netList] of Object.entries(catObj)) {
          if (Array.isArray(netList) && netList.some(item => String(item).toUpperCase().trim() === n)) {
            return catKey;
          }
        }
      }
    } catch (e) { }
  }

  // 3. CATÁLOGO BASE PREDEFINIDO
  if (n) {
    for (const [catKey, catVal] of Object.entries(CATEGORIAS_NETS)) {
      if (catKey === 'todas') continue;
      if (catVal.items && catVal.items.some(item => item.toUpperCase().trim() === n)) {
        return catKey;
      }
    }
  }

  // 4. RECONOCIMIENTO INTELIGENTE DE HARDWARE MÓVIL / SMD (cualquier posición en el nombre)
  // SALIDAS DE POTENCIA / ACTUADOR (Audio, Parlantes, Haptic, Motores)
  if (
    /(SPKR|SPEAKER|SPK_|RCV|EAR|LINE_OUT|HP_L|HP_R|HAP_OUT|HAPTIC|VIB|MOTOR|BUZZER|AU_VOUT)/i.test(n)
  ) {
    return 'actuadores';
  }

  // ALIMENTACIÓN (Voltajes / Power / Backlight / Batería / LDO / Buck / Boost / Anode / Cathode / Rails)
  if (
    /(LEDA|LED_A|LEDK|LED_K|ANODE|ANODO|CATODO|CATHODE|VBOOST|BOOST|VBAT|VPH|VDD|VBUS|VREG|VCC|CHARGER|CHG|BATT|VLED|AVDD|ELVDD|ELVSS|VSP|VSN|VIO|VBIAS|MICBIAS|MIC_BIAS|VFE|HV_|PP_|_PWR|POWER|VOLT|VOUT|VIN)/i.test(n)
  ) {
    return 'alimentacion';
  }

  // SENSADO (Térmico / ADC / Sensores / Batería / Identificación)
  if (
    /(THERM|_THM|THM_|TEMP|SENSE|ISENSE|CSENSE|_ADC$|ADC_|JACK_DET|EAR_DET|BOARD_ID|SAR_|ANT_ID|NTC)/i.test(n)
  ) {
    return 'sensado';
  }

  // TIERRA / NEUTRO
  if (/(^GND|_GND|GROUND|^NC$|NO_CONNECT)/i.test(n)) {
    return 'tierra';
  }

  // CONTROL / SINCRONIZACIÓN / CLOCKS / ENABLES / GATING
  if (
    /(RESET|RST|ENABLE|_EN$|^EN_|INT|IRQ|CLK|CLOCK|PWM|POWER_KEY|VOL_UP|VOL_DOWN|HOLD|SYNC|EINT|CABC|MATCH|DSI_TE|_TE$)/i.test(n)
  ) {
    return 'control';
  }

  // COMUNICACIÓN (Datos / Buses / Protocolos de señal diferencial / USB-PD CC1-CC2)
  if (
    /(^CC[12]$|_CC[12]$|USB_CC[12]|^SBU[12]$|_SBU[12]$|I2C|SPI|UART|USB|MIPI|DSI|CSI|RFFE|SWI|BPI|DATA|SDA|SCL|MOSI|MISO|DP|DN|TX|RX|CAN|BUS|RX_P|RX_N|TX_P|TX_N)/i.test(n)
  ) {
    return 'comunicacion';
  }

  // 5. Fallback a categoría explícita del pad (siempre que no sea 'comunicacion' residual)
  if (pad?.categoria) {
    const cat = String(pad.categoria).toLowerCase().trim();
    if (CATEGORIAS_NETS[cat] && cat !== 'todas' && cat !== 'comunicacion') return cat;
  }

  // 6. Fallback al tipo asignado al pad (siempre que no sea el genérico 'DATA')
  if (pad?.tipo) {
    const t = String(pad.tipo).toLowerCase().trim();
    if (CATEGORIAS_NETS[t] && t !== 'todas' && t !== 'comunicacion' && t !== 'data') return t;
  }

  // Redes con categoría 'custom'
  if (pad?.categoria === 'custom') return 'custom';

  return 'generico';
};

const ETIQUETAS_CATEGORIA = {
  alimentacion: 'Alimentación (Voltajes / Power)',
  actuadores: 'Salidas de Potencia / Actuador',
  sensado: 'Sensado (Térmico / ADC / Sensores)',
  control: 'Control y Sincronización',
  comunicacion: 'Comunicación (Buses / Protocolos)',
  custom: 'Red Personalizada',
  tierra: 'Tierra (GND)',
  generico: 'Pin Genérico (Sin Asignar)'
};

// Texto de la categoría + color de la red. El color sale siempre del tema de líneas,
// para que la misma red se vea igual en Consulta, Diagnóstico y Estudio.
export const obtenerCategoriaInfo = (tipoONet, pad = null, tema = null) => {
  const val = String(tipoONet || pad?.netName || pad?.tipo || '').trim().toUpperCase();
  const color = obtenerColorSemanticoPad(val, pad, tema);
  if (val === 'NC') return { id: 'tierra', label: 'No Conectado (NC)', color };
  const id = val && val !== 'SIN_NET' ? deducirCategoriaDeNet(val, pad) : 'generico';
  return { id, label: ETIQUETAS_CATEGORIA[id] || ETIQUETAS_CATEGORIA.generico, color };
};

// Ancho con el que se abre una placa sin foto (igual que al cargar su contorno)
const anchoDePlaca = ({ contorno, componentes }) => Math.ceil([...contorno.map(p => p.x), ...componentes.map(c => c.x + c.w)].reduce((a, b) => Math.max(a, b), 0)) + 40;
const TODAS_LAS_PLACAS = '__todas__'; // opción del selector, no es un sector
const SECTOR_SUPERIOR = 'Placa superior'; // sector donde se guarda la placa que va montada sobre la principal
const SECTOR_SUBPLACA = 'Subplaca'; // y la que va aparte, unida por un flex (la del conector de carga)
const nombreDeUnida = (ensamble) => (ensamble?.montadaEn?.junto ? SECTOR_SUBPLACA : SECTOR_SUPERIOR);
const IMAGEN_PREDETERMINADA = '/pcb_motherboard_bg.png';

// Componentes de ejemplo
const COMPONENTES_DEFECTO = [
  {
    id: 'smd_1',
    nombre: 'C1401',
    tipo: 'Capacitor',
    x: 180, y: 120, w: 50, h: 90,
    pads: [
      { id: '1', netName: 'PP_VDD_MAIN', tipo: 'DATA', x_rel: 5, y_rel: 5, w: 40, h: 25, valorSanoDiodo: '0.450', valorSanoVoltio: '4.200', valorSanoUa: '120', valorSanoOhmio: '15000', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' },
      { id: '2', netName: 'GND', tipo: 'GND', x_rel: 5, y_rel: 60, w: 40, h: 25, valorSanoDiodo: '0.000', valorSanoVoltio: '0.000', valorSanoUa: '0', valorSanoOhmio: '0', valorActualDiodo: '0.000', valorActualVoltio: '0.000', valorActualUa: '0', valorActualOhmio: '0' }
    ]
  },
  {
    id: 'smd_2',
    nombre: 'R1402',
    tipo: 'Resistencia',
    x: 320, y: 150, w: 90, h: 50,
    pads: [
      { id: '1', netName: 'AP_TO_I2C_SDA', tipo: 'DATA', x_rel: 5, y_rel: 5, w: 25, h: 40, valorSanoDiodo: '0.520', valorSanoVoltio: '1.800', valorSanoUa: '80', valorSanoOhmio: '2200', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' },
      { id: '2', netName: 'PP1V8_S2', tipo: 'DATA', x_rel: 60, y_rel: 5, w: 25, h: 40, valorSanoDiodo: '0.522', valorSanoVoltio: '1.800', valorSanoUa: '82', valorSanoOhmio: '2200', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' }
    ]
  },
  {
    id: 'smd_3',
    nombre: 'D1403',
    tipo: 'Diodo',
    x: 480, y: 200, w: 60, h: 100,
    pads: [
      { id: '1', netName: 'VREG_L6A_0P6', tipo: 'DATA', x_rel: 5, y_rel: 5, w: 50, h: 30, valorSanoDiodo: '0.155', valorSanoVoltio: '0.600', valorSanoUa: '450', valorSanoOhmio: '45000', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' },
      { id: '2', netName: 'VREG_L6A_0P6_OUT', tipo: 'DATA', x_rel: 5, y_rel: 65, w: 50, h: 30, valorSanoDiodo: '0.155', valorSanoVoltio: '0.600', valorSanoUa: '450', valorSanoOhmio: '45000', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' }
    ]
  },
  {
    id: 'smd_4',
    nombre: 'L1404',
    tipo: 'Bobina',
    x: 620, y: 140, w: 80, h: 80,
    pads: [
      { id: '1', netName: 'PP_VDD_MAIN', tipo: 'DATA', x_rel: 8, y_rel: 8, w: 64, h: 28, valorSanoDiodo: '0.450', valorSanoVoltio: '4.200', valorSanoUa: '120', valorSanoOhmio: '0.5', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' },
      { id: '2', netName: 'PP_VDD_MAIN_SW', tipo: 'DATA', x_rel: 8, y_rel: 44, w: 64, h: 28, valorSanoDiodo: '0.450', valorSanoVoltio: '4.200', valorSanoUa: '120', valorSanoOhmio: '0.5', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' }
    ]
  }
];

// Compresión y optimización automática garantizada mediante Canvas y WebP
// Garantiza archivos ligeros (< 350KB) preservando resolución nítida para microelectrónica
const comprimirImagen = async (file, maxDim = 1920) => {
  try {
    const res = await optimizarYComprimirImagen(file, maxDim);
    return res.dataUrl;
  } catch (e) {
    console.warn('Fallback al leer imagen:', e);
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
  }
};

export const SECTORES_PRESET = [
  'Placa Completa',
  'Backlight / Pantalla LCD',
  'Área Carga / PMIC',
  'Área CPU / Memoria UFS',
  'Área Conectores FPC',
  'Área RF / Transceiver',
  'Área Audio / Códec',
  'Área Cámaras / Sensores',
  'Wi-Fi & Bluetooth'
];

export default function VisorMapeoPCB({
  lecturaEnVivo = '----',
  unidadLectura = '---',
  modoLectura = null,                // posición de la perilla: 'diodo' | 'voltio' | 'ua' | 'ohmio' | ...
  escala = 'diodo', // 'diodo' | 'voltio' | 'ua' | 'ohmio'
  onCambiarEscala = null,            // callback cuando el usuario cambia la escala en el visor
  onGuardar,
  cambiosPendientes = false,
  guardando = false,
  sectoresIniciales = null,          // mapa de sectores guardados en el modelo ({ [nombreSector]: { imagenCaraA, imagenCaraB, componentes } })
  componentesIniciales = null,       // lista previa de componentes (persistencia)
  imagenPlacaInicial = null,          // URL foto de placa Cara A (persistencia)
  imagenPlacaCaraBInicial = null,     // URL foto de placa Cara B (persistencia)
  sectorInicial = 'Placa Completa',  // Sector o área de la placa
  imagenEsquemaInicial = null,        // URL diagrama esquemático (persistencia)
  onCambios = null,                  // callback ({ componentes, imagenPlacaCaraA, imagenPlacaCaraB, imagenEsquema, sector, sectores })
  fullscreen = false,                // modo pantalla completa
  onCerrar = null,                   // botón de cierre en modo fullscreen
  tiposCustom = [],                  // lista global de tipos de línea personalizados
  setTiposCustom = null,             // setter de tipos de línea personalizados
  nombreModelo = '',                 // nombre del modelo activo (ej: Samsung Galaxy S22)
  modeloId = null,                   // ID único del modelo (para evitar saltos de selección al escribir)
  puedeEditar = true,                // control de permisos RBAC (solo super_admin y editor pueden alterar mapa)
  modoInicial = 'vista',             // 'vista' | 'diagnostico' | 'mapeo'
  fpcs = [],                         // Lista de conectores FPC del modelo activo
  fpcBateria = null,                 // Conector FPC Batería del modelo activo
  usbConectado = false,              // estado WebHID del multímetro UNI-T UT61E+
  onConectarUsb = null,              // callback conectarMultimetroUSB()
  onDesconectarUsb = null            // callback desconectarMultimetroUSB()
}) {
  // --- Organización de Placa: Cara A (Superior) / Cara B (Inferior) & Sectores Mapeados ---
  const [caraPlaca, setCaraPlaca] = useState('A'); // 'A' | 'B'
  const [sectorPlaca, setSectorPlaca] = useState(sectorInicial || 'Placa Completa');
  const [bannerGuiaCerrado, setBannerGuiaCerrado] = useState(false);
  const [bannerReasignarCerrado, setBannerReasignarCerrado] = useState(false);
  const [modalExploradorSectores, setModalExploradorSectores] = useState(false);
  const [modalReasignarSector, setModalReasignarSector] = useState(false);
  const [sectorModalOrigen, setSectorModalOrigen] = useState(null);
  const [sectorDestinoInput, setSectorDestinoInput] = useState('');
  const [nuevoSectorInput, setNuevoSectorInput] = useState('');

  // --- Modo de Operación: Solo Ver ('vista') | Diagnóstico ('diagnostico') | Estudio ('mapeo') ---
  const resolverModoSeguro = useCallback((modoProp, editable) => {
    if (modoProp === 'mapeo' && !editable) return 'vista';
    if (modoProp === 'vista' || modoProp === 'diagnostico' || modoProp === 'mapeo') return modoProp;
    return editable ? 'mapeo' : 'vista';
  }, []);

  const [modoOperacion, setModoOperacion] = useState(() => resolverModoSeguro(modoInicial, puedeEditar));
  const esModoVista = modoOperacion === 'vista';
  const esModoDiagnostico = modoOperacion === 'diagnostico';
  const puedeEditarMapa = puedeEditar && modoOperacion === 'mapeo';

  const cambiarModoOperacion = useCallback((nuevoModo) => {
    const modoSeguro = resolverModoSeguro(nuevoModo, puedeEditar);
    setModoOperacion(modoSeguro);
    setAvisoHudInline(null);
    if (modoSeguro === 'vista') {
      setSidebarAbierto(false);
      setDrawerFpcAbierto(false);
      setModoMedicionGuiada(false);
      setPinFpcActivoParaVincular(null);
      setTool('select');
      setDrawingStep(0);
      setMatrizActiva(false);
      setPopoverCapasAbierto(false);
      setPopoverMatrizAbierto(false);
    } else if (modoSeguro === 'diagnostico') {
      setModoDimension('2d');
      setSidebarAbierto(true);
      setDrawerFpcAbierto(false);
      setPinFpcActivoParaVincular(null);
      setTool('select');
      setDrawingStep(0);
      setMatrizActiva(false);
      setPopoverMatrizAbierto(false);
    } else if (modoSeguro === 'mapeo') {
      setModoDimension('2d');
      setSidebarAbierto(true);
    }
  }, [puedeEditar, resolverModoSeguro]);

  useEffect(() => {
    if (!puedeEditar && modoOperacion === 'mapeo') {
      cambiarModoOperacion('vista');
    }
  }, [puedeEditar, modoOperacion, cambiarModoOperacion]);

  useEffect(() => {
    cambiarModoOperacion(modoInicial);
  }, [modoInicial, cambiarModoOperacion]);

  // --- Hilos Visuales estilo Borneo (Ratsnest 0-bytes), Dibujo Continuo y Peine FPC ---
  const [modoHilos, setModoHilos] = useState('activo'); // 'activo' | 'todos' | 'off'
  const [dibujoContinuo, setDibujoContinuo] = useState(true);
  const [peineFpcPines, setPeineFpcPines] = useState(20);
  const [peineFpcFilas, setPeineFpcFilas] = useState(2);
  const [conectorPreset, setConectorPreset] = useState('fpc_bateria_hibrido');
  const [conectorNumPines, setConectorNumPines] = useState(8);
  const [popoverCapasAbierto, setPopoverCapasAbierto] = useState(false);
  const [popoverMatrizAbierto, setPopoverMatrizAbierto] = useState(false);

  // --- Estados para Propagación de Redes y Medición Manual ---
  // Por defecto apagados (false): cada pad es 100% independiente a menos que el usuario active propagación explícitamente.
  const [propagarRedSano, setPropagarRedSano] = useState(false);
  const [propagarRedActual, setPropagarRedActual] = useState(false);
  const [inputMedicionLocal, setInputMedicionLocal] = useState('');
  const valorInicialMedicionActualRef = useRef('');
  const focoMedicionKeyRef = useRef(null);
  const valorInicialSanoRef = useRef('');
  const snapshotTomadoSanoRef = useRef(false);
  const copiarMedicionesRef = useRef(null);
  const edicionMapaRealizadaRef = useRef(false);

  // --- Estados para Medición Guiada Robusta ---
  const [modoMedicionGuiada, setModoMedicionGuiada] = useState(false);
  const [soloPadsPendientes, setSoloPadsPendientes] = useState(true);
  const [avisoHudInline, setAvisoHudInline] = useState(null);

  // --- Estados para Bandeja Visual de Pines FPC ---
  const [drawerFpcAbierto, setDrawerFpcAbierto] = useState(false);
  const [fpcSeleccionadoId, setFpcSeleccionadoId] = useState(null);
  const [destinoTransferenciaFpc, setDestinoTransferenciaFpc] = useState('valorSano'); // 'valorSano' | 'valorActual' | 'ambos'
  const [pinFpcActivoParaVincular, setPinFpcActivoParaVincular] = useState(null);
  const [hoveredPinFpc, setHoveredPinFpc] = useState(null);

  // Unificar conectores FPC generales y FPC de batería en una sola lista homogénea
  const conectoresFpc = useMemo(() => {
    return normalizarConectoresFpc(fpcs, fpcBateria);
  }, [fpcs, fpcBateria]);

  // Sincronizar FPC seleccionado por defecto cuando cambian los conectores
  useEffect(() => {
    if (conectoresFpc && conectoresFpc.length > 0) {
      if (!fpcSeleccionadoId || !conectoresFpc.some(c => String(c.id) === String(fpcSeleccionadoId))) {
        setFpcSeleccionadoId(conectoresFpc[0].id);
      }
    } else {
      setFpcSeleccionadoId(null);
    }
  }, [conectoresFpc, fpcSeleccionadoId]);

  // Diccionario multizona de sectores del modelo: { [nombreSector]: { imagenCaraA, imagenCaraB, imagenEsquema, componentes } }
  const [sectores, setSectores] = useState(() => {
    if (sectoresIniciales && typeof sectoresIniciales === 'object' && Object.keys(sectoresIniciales).length > 0) {
      return sectoresIniciales;
    }
    const secInit = sectorInicial || 'Placa Completa';
    return {
      [secInit]: {
        nombre: secInit,
        imagenCaraA: imagenPlacaInicial || '',
        imagenCaraB: imagenPlacaCaraBInicial || '',
        imagenEsquema: imagenEsquemaInicial || '',
        componentes: Array.isArray(componentesIniciales) ? componentesIniciales : []
      }
    };
  });

  // --- Estados locales de componentes del Boardview ---
  const [componentes, setComponentes] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    if (sectoresIniciales && sectoresIniciales[secInit]?.componentes) {
      return sectoresIniciales[secInit].componentes;
    }
    if (Array.isArray(componentesIniciales)) return componentesIniciales;
    return [];
  });

  const [activeScale, setActiveScale] = useState(escala);
  const [selectedCompId, setSelectedCompId] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    const comps = (sectoresIniciales && sectoresIniciales[secInit]?.componentes) || componentesIniciales;
    return Array.isArray(comps) && comps.length > 0 ? (comps.find(c => c?.cara !== 'B') || comps[0])?.id : null; // se abre en la Cara A
  });
  const [selectedPadId, setSelectedPadId] = useState('1'); // '1' | '2'
  const [sidebarAbierto, setSidebarAbierto] = useState(() => modoInicial !== 'vista');
  const [mostrarTodasEscalas, setMostrarTodasEscalas] = useState(false);
  const [rutasRedes, setRutasRedes] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    return (sectoresIniciales && sectoresIniciales[secInit]?.rutasRedes) || {};
  });
  const [secuencias, setSecuencias] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    return (sectoresIniciales && Array.isArray(sectoresIniciales[secInit]?.secuencias))
      ? sectoresIniciales[secInit].secuencias
      : [];
  });
  const [contornoPlaca, setContornoPlaca] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    return (sectoresIniciales && Array.isArray(sectoresIniciales[secInit]?.contornoPlaca))
      ? sectoresIniciales[secInit].contornoPlaca
      : [];
  });
  // Relación entre caras y placas de este sector (ver utils/ensamblePlacas.js). null = sector normal.
  const [ensamble, setEnsamble] = useState(() => (
    (sectoresIniciales && sectoresIniciales[sectorInicial || 'Placa Completa']?.ensamble) || null
  ));
  const [colorPlacaBitmap, setColorPlacaBitmap] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    return (sectoresIniciales && sectoresIniciales[secInit]?.colorPlacaBitmap) || '#1c1f26';
  });

  // --- Capas de Imágenes de Fondo (Placa Cara A, Placa Cara B + Esquemático) ---
  const [pestanaCapas, setPestanaCapas] = useState('placa'); // qué imagen se ajusta en "Capas / Fotos": 'placa' | 'esquema'
  const [imgPlacaCaraAUrl, setImgPlacaCaraAUrl] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    if (sectoresIniciales && sectoresIniciales[secInit]?.imagenCaraA) {
      return sectoresIniciales[secInit].imagenCaraA;
    }
    return imagenPlacaInicial || IMAGEN_PREDETERMINADA;
  });
  const [imgPlacaCaraBUrl, setImgPlacaCaraBUrl] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    if (sectoresIniciales && sectoresIniciales[secInit]?.imagenCaraB) {
      return sectoresIniciales[secInit].imagenCaraB;
    }
    return imagenPlacaCaraBInicial || '';
  });
  const [imgEsquemaUrl, setImgEsquemaUrl] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    if (sectoresIniciales && sectoresIniciales[secInit]?.imagenEsquema) {
      return sectoresIniciales[secInit].imagenEsquema;
    }
    return imagenEsquemaInicial || '';
  });
  const [showPlaca, setShowPlaca] = useState(true);
  const [showEsquema, setShowEsquema] = useState(false);
  // La imagen del esquema solo manda en el lienzo mientras se muestra como fondo
  const capaActiva = pestanaCapas === 'esquema' && showEsquema && imgEsquemaUrl ? 'esquema' : 'placa';
  const [placaOpacity, setPlacaOpacity] = useState(0.85);
  const [esquemaOpacity, setEsquemaOpacity] = useState(0.70);
  const [placaSize, setPlacaSize] = useState({ w: 1024, h: 1024 });
  const [esquemaSize, setEsquemaSize] = useState({ w: 1024, h: 1024 });
  const [comprimiendoImagen, setComprimiendoImagen] = useState(false);
  const [eliminandoImagen, setEliminandoImagen] = useState(false);
  const [modalUrlConfig, setModalUrlConfig] = useState({ abierto: false, tipo: 'placa', urlInput: '' });

  // Imagen activa según la cara seleccionada
  const activeImgPlacaUrl = caraPlaca === 'A'
    ? (imgPlacaCaraAUrl || IMAGEN_PREDETERMINADA)
    : (imgPlacaCaraBUrl || IMAGEN_PREDETERMINADA);

  // Componentes filtrados para la cara actual
  const componentesVisibles = useMemo(() => {
    return componentes.filter(c => (c.cara || 'A') === caraPlaca);
  }, [componentes, caraPlaca]);

  // --- Gestor Dinámico de Net Names (Nombres de Línea) con LocalStorage ---
  const [netNamesCustom, setNetNamesCustom] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('net_names_personalizados');
      if (saved) {
        try { return JSON.parse(saved); } catch (e) { }
      }
    }
    return NET_NAMES_BASE;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('net_names_personalizados', JSON.stringify(netNamesCustom));
    }
  }, [netNamesCustom]);

  const [nuevoNetInput, setNuevoNetInput] = useState('');
  const [mostrarGestorNets, setMostrarGestorNets] = useState(false);
  const [categoriaNetFiltro, setCategoriaNetFiltro] = useState('todas');

  // --- Sistema de AutoHold Inteligente ---
  const [autoHoldActivo, setAutoHoldActivo] = useState(false);
  const [puntoInvertido, setPuntoInvertido] = useState(null); // pad que se está midiendo con las puntas al revés

  // Sincronizar escala si cambia externamente
  useEffect(() => {
    setActiveScale(escala);
  }, [escala]);

  // Sincronizar componentes ÚNICAMENTE cuando cambia el modelo/placa activa (o en montaje inicial)
  // para evitar saltos bruscos de foco al otro componente mientras el técnico escribe
  const ultimoModeloIdentificadorRef = useRef(null);

  useEffect(() => {
    const idActual = modeloId || nombreModelo || 'modelo_activo';
    if (idActual !== ultimoModeloIdentificadorRef.current) {
      ultimoModeloIdentificadorRef.current = idActual;
      edicionMapaRealizadaRef.current = false;
      setPlacaExterna(null);
      const secInit = sectorInicial || 'Placa Completa';
      const compsDeSector = (sectoresIniciales && sectoresIniciales[secInit]?.componentes) || null;
      const fuenteComps = Array.isArray(compsDeSector) ? compsDeSector : componentesIniciales;
      if (Array.isArray(fuenteComps)) {
        setComponentes(fuenteComps);
        setSelectedCompId(prevId => {
          if (prevId && fuenteComps.some(c => c.id === prevId)) return prevId;
          return fuenteComps[0]?.id || null;
        });
        setSelectedPadId('1');
      } else {
        setComponentes([]);
        setSelectedCompId(null);
      }
    }
  }, [modeloId, nombreModelo, componentesIniciales, sectoresIniciales, sectorInicial]);

  useEffect(() => {
    if (imagenPlacaInicial) setImgPlacaCaraAUrl(imagenPlacaInicial);
  }, [imagenPlacaInicial]);

  useEffect(() => {
    if (imagenPlacaCaraBInicial) setImgPlacaCaraBUrl(imagenPlacaCaraBInicial);
  }, [imagenPlacaCaraBInicial]);

  useEffect(() => {
    if (sectorInicial) setSectorPlaca(sectorInicial);
  }, [sectorInicial]);

  useEffect(() => {
    if (imagenEsquemaInicial) setImgEsquemaUrl(imagenEsquemaInicial);
  }, [imagenEsquemaInicial]);

  const ultimoSectorSyncKeyRef = useRef(null);
  useEffect(() => {
    const syncKey = `${modeloId || nombreModelo || 'modelo'}__${sectorInicial || 'Placa Completa'}`;
    if (sectoresIniciales && typeof sectoresIniciales === 'object' && Object.keys(sectoresIniciales).length > 0) {
      if (ultimoSectorSyncKeyRef.current === syncKey) return;
      ultimoSectorSyncKeyRef.current = syncKey;
      setSectores(sectoresIniciales);
      if (sectorInicial && sectoresIniciales[sectorInicial]) {
        setSectorPlaca(sectorInicial);
        const secData = sectoresIniciales[sectorInicial];
        if (secData.componentes) setComponentes(secData.componentes);
        if (secData.imagenCaraA) setImgPlacaCaraAUrl(secData.imagenCaraA);
        if (secData.imagenCaraB) setImgPlacaCaraBUrl(secData.imagenCaraB);
        setRutasRedes(secData.rutasRedes || {});
        setSecuencias(Array.isArray(secData.secuencias) ? secData.secuencias : []);
        setContornoPlaca(Array.isArray(secData.contornoPlaca) ? secData.contornoPlaca : []);
        setColorPlacaBitmap(secData.colorPlacaBitmap || '#1c1f26');
        setEnsamble(secData.ensamble || null);
      }
    }
  }, [sectoresIniciales, modeloId, nombreModelo, sectorInicial]);

  // Configuración de visualización de vectores (por defecto limpio sin cajas que estorben)
  const [showHitbox, setShowHitbox] = useState(false);
  const [showComponentNames, setShowComponentNames] = useState(true);
  const [modoVistaIC, setModoVistaIC] = useState('rayos_x'); // 'rayos_x' | 'solido' | 'solo_pads'
  const [modalGeneradorIcAbierto, setModalGeneradorIcAbierto] = useState(false);
  const [icPreviewConfig, setIcPreviewConfig] = useState(null);
  const modalGeneradorIcAbiertoRef = useRef(modalGeneradorIcAbierto);
  useEffect(() => { modalGeneradorIcAbiertoRef.current = modalGeneradorIcAbierto; }, [modalGeneradorIcAbierto]);

  // Herramientas: 'select' | 'pan' | 'drawSMD'
  const [tool, setTool] = useState('select');
  const [tipoDrawing, setTipoDrawing] = useState('Capacitor');

  // Navegación (Zoom & Pan)
  const [zoom, setZoom] = useState(1);
  const [posicion, setPosicion] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  const posicionRef = useRef(posicion);
  const placaSizeRef = useRef(placaSize);
  const esquemaSizeRef = useRef(esquemaSize);
  const [isPanning, setIsPanning] = useState(false);
  const grupoPlacaRef = useRef(null);
  const pildoraRedRef = useRef(null);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const fileInputPlacaRef = useRef(null);
  const fileInputEsquemaRef = useRef(null);

  // Lógica de dibujo (Pad Espejo + Bloqueo Ortogonal)
  const [drawingStep, setDrawingStep] = useState(0);
  const [pad1Temp, setPad1Temp] = useState(null);
  const [pad2Temp, setPad2Temp] = useState(null);
  const [startPoint, setStartPoint] = useState({ x: 0, y: 0 });
  const [isShiftDown, setIsShiftDown] = useState(false);

  // Lógica de Arrastre de Componente en Modo Selección
  const [isDraggingComp, setIsDraggingComp] = useState(false);
  const [dragCompId, setDragCompId] = useState(null);
  const arrastreRef = useRef(null); // gesto en curso; no pasa por estado para no redibujar todo en cada mousemove
  const ajusteTecladoRef = useRef(null); // agrupa las pulsaciones seguidas en un solo Ctrl+Z
  // Evita más de un snapshot por gesto: se toma justo ANTES del primer cambio real
  const snapshotGestoTomadoRef = useRef(false);

  // Lógica de matriz de clonación
  const [matrizActiva, setMatrizActiva] = useState(false);
  const [matrizRows, setMatrizRows] = useState(1);
  const [matrizCols, setMatrizCols] = useState(5);
  const [isMatrixDragging, setIsMatrixDragging] = useState(false);
  const [matrixStartPos, setMatrixStartPos] = useState({ x: 0, y: 0 });
  const [matrixClonesPreview, setMatrixClonesPreview] = useState([]);

  // Lógica de Redimensionamiento interactivo de Componentes / Matrices (con soporte de Ctrl)
  const [isResizingComp, setIsResizingComp] = useState(false);
  const [resizeCompId, setResizeCompId] = useState(null);
  const [resizeStartCoords, setResizeStartCoords] = useState({ x: 0, y: 0 });
  const [resizeInitialComp, setResizeInitialComp] = useState(null);

  // Ancho dinámico del Sidebar (390px por defecto, ampliable a 450px)
  const [sidebarAncho, setSidebarAncho] = useState(390);

  // Búsqueda rápida de componentes y líneas
  const [busqueda, setBusqueda] = useState('');
  const [mostrarResultadosBusqueda, setMostrarResultadosBusqueda] = useState(false);

  // Tooltips en hover
  const [hoveredComp, setHoveredComp] = useState(null);
  const cursorTooltipRef = useRef({ x: 0, y: 0 });

  // Modo de conexión manual de pistas entre pads de la misma red (Estudio)
  const [modoConectarPistas, setModoConectarPistas] = useState(false);
  const [padOrigenConexion, setPadOrigenConexion] = useState(null);
  const [confirmarEliminarCompId, setConfirmarEliminarCompId] = useState(null);
  const [modoFusionPadOrigen, setModoFusionPadOrigen] = useState(null); // { compId, tipoDestino } | null
  const [tipoFusionDestino, setTipoFusionDestino] = useState('Resistencia');
  const modoFusionPadOrigenRef = useRef(null);
  useEffect(() => { modoFusionPadOrigenRef.current = modoFusionPadOrigen; }, [modoFusionPadOrigen]);
  useEffect(() => { setConfirmarEliminarCompId(null); }, [selectedCompId]);
  const [modalAyudaAbierto, setModalAyudaAbierto] = useState(false);
  const [panelSecuenciasAbierto, setPanelSecuenciasAbierto] = useState(false);
  const [reproduccionActiva, setReproduccionActiva] = useState(null);
  const [exportandoVideoProgreso, setExportandoVideoProgreso] = useState(null);
  const [secuenciaDraftNombre, setSecuenciaDraftNombre] = useState('');
  const [secuenciaDraftPasos, setSecuenciaDraftPasos] = useState([]); // [{ netName, sentido, etiqueta }]
  const [secuenciaEditandoId, setSecuenciaEditandoId] = useState(null);

  // Selección múltiple de Estudio: [{ compId, padId | null }]
  const [seleccionGuardada, setSeleccionMultiple] = useState([]);
  const [clonesPorColocar, setClonesPorColocar] = useState(null); // { conMismaRed, cursor }
  const [ultimoDesplazamiento, setUltimoDesplazamiento] = useState(null);
  const [confirmarEliminarGrupo, setConfirmarEliminarGrupo] = useState(false);
  const botonLineaRef = useRef(null);
  const [ultimaLinea, setUltimaLinea] = useState('');
  const accionesGrupoRef = useRef(null); // lo que usan los atajos de teclado; null sin selección múltiple
  const marcosGrupoRef = useRef(null);
  const recuadroNodoRef = useRef(null);
  const recuadroRef = useRef(null); // recuadro de selección en curso (Ctrl + arrastrar en el fondo)
  const lecturaClonesRef = useRef(null);
  const omitirClicPadRef = useRef(false); // el clic que sigue a arrastrar un grupo no debe deshacer la selección

  // Referencias al SVG, contenedor y cursor para Ctrl+D
  const svgRef = useRef(null);
  const svgContainerRef = useRef(null);
  const lastMouseCanvasPosRef = useRef(null);
  const puedeEditarMapaRef = useRef(puedeEditarMapa);
  const duplicarCompRef = useRef(null);
  const modoConectarPistasRef = useRef(false);
  const modalAyudaAbiertoRef = useRef(false);
  const [outlineTemp, setOutlineTemp] = useState([]);
  const [outlineCursor, setOutlineCursor] = useState(null);
  const toolRef = useRef(tool);
  const outlineTempRef = useRef([]);
  const [trazoContorno, setTrazoContorno] = useState('borde'); // qué se dibuja con esa herramienta: 'borde' | 'agujero'
  useEffect(() => { toolRef.current = tool; }, [tool]);
  useEffect(() => { outlineTempRef.current = outlineTemp; }, [outlineTemp]);

  // El contorno se guarda visto desde la Cara A; en una placa con caras espejadas, la B lo ve al revés
  const ejeCara = caraPlaca === 'B' ? (ensamble?.ejeB || 0) : 0;
  const contornoVisto = useMemo(() => (ejeCara ? reflejar(contornoPlaca, ejeCara) : contornoPlaca), [contornoPlaca, ejeCara]);

  const cerrarContornoPcb = useCallback(() => {
    const pts = outlineTempRef.current;
    if (!pts || pts.length < 3) return;
    if (trazoContorno === 'agujero') {
      const puntos = ejeCara ? reflejar(pts, ejeCara) : pts;
      setEnsamble(prev => ({ ...prev, huecos: [...(prev?.huecos || []), { puntos }] }));
      setOutlineTemp([]);
      setOutlineCursor(null);
      setAvisoHudInline({ tipo: 'exito', texto: 'Agujero dibujado. Puedes trazar otro o pulsar "Terminar".' });
      return;
    }
    guardarSnapshotHistorial();
    setContornoPlaca(ejeCara ? reflejar(pts, ejeCara) : pts);
    setCadOutline([]); // en una vista temporal, el que traía el archivo taparía al nuevo
    setOutlineTemp([]);
    setOutlineCursor(null);
    setTool('select');
    setAvisoHudInline({
      tipo: 'exito',
      texto: `Contorno de placa guardado (${pts.length} vértices). Cambia a modo Bitmap en 2D o 3D para verlo.`
    });
  }, [ejeCara, trazoContorno]);
  const panDownPosRef = useRef(null);
  const cerrarContornoPcbRef = useRef(null);
  cerrarContornoPcbRef.current = cerrarContornoPcb;

  // Estados y refs del Sello SMD en 1 Clic (0% CPU / 60 FPS vía ref SVG)
  const [modoSelloSmd, setModoSelloSmd] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('boardview_smd_stamp_cfg') || '{}');
      return Boolean(saved.modoSelloSmd);
    } catch { return false; }
  });
  const [selloPreset, setSelloPreset] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('boardview_smd_stamp_cfg') || '{}');
      return saved.selloPreset || '0402';
    } catch { return '0402'; }
  });
  const [selloEscala, setSelloEscala] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('boardview_smd_stamp_cfg') || '{}');
      return Number(saved.selloEscala) || 1.0;
    } catch { return 1.0; }
  });
  const [selloDimsCustom, setSelloDimsCustom] = useState(null);
  const [selloRotado90, setSelloRotado90] = useState(false);
  const selloGhostGroupRef = useRef(null);
  const modoSelloSmdRef = useRef(modoSelloSmd);
  const tipoDrawingRef = useRef(tipoDrawing);
  useEffect(() => { modoSelloSmdRef.current = modoSelloSmd; }, [modoSelloSmd]);
  useEffect(() => { tipoDrawingRef.current = tipoDrawing; }, [tipoDrawing]);
  useEffect(() => {
    try {
      localStorage.setItem('boardview_smd_stamp_cfg', JSON.stringify({
        modoSelloSmd,
        selloPreset: selloPreset === 'custom' ? '0402' : selloPreset,
        selloEscala
      }));
    } catch {}
  }, [modoSelloSmd, selloPreset, selloEscala]);

  const selloGeometria = useMemo(() => calcularGeometriaSello({
    preset: selloPreset,
    escala: selloEscala,
    dimsCustom: selloDimsCustom,
    rotado90: selloRotado90
  }), [selloPreset, selloEscala, selloDimsCustom, selloRotado90]);

  const esModoVistaRef = useRef(esModoVista);
  const searchInputRef = useRef(null);
  const statusCoordsRef = useRef(null);
  const padsLineaActivaRef = useRef([]);
  const navegarPadLineaRef = useRef(null);

  // Estados exclusivos de Modo Consulta IDE
  const [modalColoresAbierto, setModalColoresAbierto] = useState(false);
  const [themeColores, setThemeColores] = useState(() => cargarTemaColoresLineas());
  // Pistas y video solo necesitan el color de la red
  const obtenerColorRed = useCallback(
    (red, pad = null) => ({ color: obtenerColorSemanticoPad(red, pad, themeColores) }),
    [themeColores]
  );
  const [inspectorSolo, setInspectorSolo] = useState(true); // con la placa sola
  const [inspectorConEsquema, setInspectorConEsquema] = useState(false); // en Placa + esquema se reparten la pantalla a la mitad
  const [mostrarBusesColores, setMostrarBusesColores] = useState(true);
  const [mostrarGridConsulta, setMostrarGridConsulta] = useState(false);
  const [valoresPadsElegido, setMostrarValoresPads] = useState(null); // null: el técnico no lo ha tocado
  // Una placa que ya trae lecturas sanas las enseña sin tener que buscar el botón
  const traeValoresSanos = useMemo(() => {
    let n = 0;
    return componentes.some(c => c.pads?.some(p => parseFloat(p.valorSanoDiodo) > 0 && ++n >= 20));
  }, [componentes]);
  const mostrarValoresPads = valoresPadsElegido ?? traeValoresSanos;
  const [espejoHorizontal, setEspejoHorizontal] = useState(false);
  const [layoutConsulta, setLayoutConsulta] = useState('placa'); // 'placa' | 'placa_esquema' | 'esquema'
  const inspectorConsultaAbierto = layoutConsulta === 'placa' ? inspectorSolo : inspectorConEsquema;
  const alternarInspector = () => (layoutConsulta === 'placa' ? setInspectorSolo : setInspectorConEsquema)(prev => !prev);
  const [piezaEntera, setPiezaEntera] = useState(null); // id de la pieza elegida por su nombre, sin un pad en particular
  const [pinLeido, setPinLeido] = useState(null); // { clave, num } número que el esquema abierto da al pad elegido
  const [modoDimension, setModoDimension] = useState('2d'); // '2d' | '3d'
  const [cadOutline, setCadOutline] = useState([]);
  const cadFileInputRef = useRef(null);
  const planosPdfRef = useRef(null); // planos y líneas del último PDF abierto, solo en memoria
  const [pdfsPorCargar, setPdfsPorCargar] = useState(null); // archivos elegidos para crear la placa
  const [modalLineasEsquema, setModalLineasEsquema] = useState(false);
  // Pads que el esquema deja en duda: { clave de la placa, redes leídas } y lo que toca medir (por id)
  const [porConfirmar, setPorConfirmar] = useState(null);
  const [medidaGuiada, setMedidaGuiada] = useState(null);
  const [lineaElegida, setLineaElegida] = useState(null); // { compId, padId, red } de una pieza sin pad confirmado

  // Demo, CAD o PDF abierto encima de la placa del modelo: { nombre, respaldo, pdf: { pagina, total, planos } | null, documento }.
  // Mientras no sea null, nada de lo que se ve se guarda en el modelo ni en sus borradores.
  const [placaExterna, setPlacaExterna] = useState(null);
  const [soloPlaca, setSoloPlaca] = useState(false); // 2D: ver solo la placa elegida en el selector

  // Esquema abierto desde el PC. El del modelo se reduce y se sube; el de una vista temporal, no.
  const claveEsquema = modeloId ? String(modeloId) : null;
  const esquemaModelo = useEsquemaModelo(claveEsquema, nombreModelo, puedeEditar);
  const documentoEsquema = placaExterna ? (placaExterna.documento || null) : esquemaModelo.archivo;
  const recordarEsquemaModelo = esquemaModelo.vincular;

  const cambiarDocumentoEsquema = (archivo) => {
    if (placaExterna) setPlacaExterna(prev => (prev ? { ...prev, documento: archivo } : prev));
    else recordarEsquemaModelo(archivo);
  };

  // Deja una placa en pantalla, sin tocar el modelo. Sirve para la vista temporal y sus partes.
  const cargarPlacaEnVista = (placa) => {
    setPestanaCapas('placa');
    setTool('select');
    setDrawingStep(0);
    setOutlineTemp([]);
    setModalGeneradorIcAbierto(false);
    setCaraPlaca('A');
    setComponentes(placa.componentes);
    setRutasRedes(placa.rutasRedes || {});
    setSecuencias(placa.secuencias || []);
    // También como contorno de la placa: es el único que se guarda si se adopta en el modelo
    setContornoPlaca(placa.outline || []);
    setCadOutline(placa.outline || []);
    setEnsamble(placa.ensamble || null);
    setPlacaSize({ w: placa.width, h: placa.height });
    setShowPlaca(false);
    setHistorialComps([]);
    setFuturoComps([]);
    setReproduccionActiva(null);
    setSelectedCompId(null);
    setSelectedPadId(null);
    if (Date.now() > conservarEncuadreRef.current) setTimeout(() => fitToView({ w: placa.width, h: placa.height }), 60);
  };

  const abrirPlacaExterna = (nombre, placa, pdf = null, documento = null) => {
    // Si ya había otra vista temporal, conservar el respaldo de la placa real
    const respaldo = placaExterna?.respaldo || {
      componentes, rutasRedes, secuencias, contornoPlaca, colorPlacaBitmap, ensamble, caraPlaca,
      cadOutline, placaSize, showPlaca, historialComps, futuroComps
    };
    setPlacaExterna({ nombre, respaldo, pdf, documento, editada: false });
    setSoloPlaca(false);
    cargarPlacaEnVista(placa);
  };

  // Partes del PDF con lo que se haya editado en la que está a la vista
  const partesActuales = () => (placaExterna?.pdf?.partes || []).map(p => (p.id === placaExterna.pdf.activa
    ? { ...p, placa: { ...p.placa, componentes, rutasRedes, secuencias, outline: contornoPlaca, ensamble } }
    : p));

  // En Estudio se puede editar la vista temporal: avisar antes de descartar ese trabajo
  const aceptaDescartarTemporal = (accion) => (
    !placaExterna || (historialComps.length === 0 && !placaExterna.editada) ||
    window.confirm(`Se perderán los cambios hechos en esta vista temporal. Para conservarlos, pulsa antes "Usar en este modelo" en Modo Estudio.\n\n¿${accion}?`)
  );

  const [avisoSinGuardar, setAvisoSinGuardar] = useState(false);
  const cerrarVisor = () => {
    if (!aceptaDescartarTemporal('Cerrar')) return;
    if (puedeEditar && onGuardar && (cambiosPendientes || sinEmitirRef.current)) setAvisoSinGuardar(true);
    else onCerrar();
  };

  const volverAMiPlaca = () => {
    if (!placaExterna || !aceptaDescartarTemporal('Volver a mi placa')) return;
    const r = placaExterna.respaldo;
    setPlacaExterna(null);
    setSoloPlaca(false);
    setComponentes(r.componentes);
    setRutasRedes(r.rutasRedes);
    setSecuencias(r.secuencias);
    setContornoPlaca(r.contornoPlaca);
    setColorPlacaBitmap(r.colorPlacaBitmap);
    setCadOutline(r.cadOutline);
    setEnsamble(r.ensamble);
    setCaraPlaca(r.caraPlaca);
    setPlacaSize(r.placaSize);
    setShowPlaca(r.showPlaca);
    setHistorialComps(r.historialComps);
    setFuturoComps(r.futuroComps);
    setReproduccionActiva(null);
    setSelectedCompId(null);
    setSelectedPadId('1');
    setAvisoHudInline(null);
    setTimeout(() => fitToView(r.placaSize), 60);
  };

  // Placa montada sobre la que se ve: del PDF abierto o de otro sector del modelo
  const placaSuperior = useMemo(() => {
    if (placaExterna) {
      const { partes, activa } = placaExterna.pdf || {};
      const parte = partes?.find(p => p.sobre === activa);
      return parte ? { nombre: nombreDeUnida(parte.placa.ensamble), parteId: parte.id, componentes: parte.placa.componentes, contorno: parte.placa.outline, ensamble: parte.placa.ensamble } : null;
    }
    const par = Object.entries(sectores).find(([nombre, sec]) => nombre !== sectorPlaca && sec?.ensamble?.montadaEn?.sector === sectorPlaca);
    if (!par || !Array.isArray(par[1].componentes)) return null;
    return { nombre: par[0], componentes: par[1].componentes, contorno: par[1].contornoPlaca || [], ensamble: par[1].ensamble, fotoA: par[1].imagenCaraA, fotoB: par[1].imagenCaraB };
  }, [placaExterna, sectores, sectorPlaca]);

  const abrirPlacaSuperior = (comp) => {
    if (!placaSuperior) return;
    if (placaSuperior.parteId) cambiarPlanoPdf(placaSuperior.parteId);
    else cambiarSector(placaSuperior.nombre, 'A');
    setSelectedCompId(comp.id);
    setSelectedPadId(comp.pads?.[0]?.id || null);
  };

  /**
   * Prepara el paso de unas placas al modelo. Pide permiso si se va a perder algo; devuelve null si se cancela.
   * { principal: lo que va al sector actual, extra: sectores que se añaden (cada placa unida va en el suyo), base }
   */
  const pasarAlModelo = ({ nombre, partes, idActiva, visible, cantidad, documento }) => {
    const activa = partes.find(p => p.id === idActiva);
    const base = activa ? (partes.find(p => p.id === activa.sobre) || activa) : null;
    const principal = base ? base.placa : visible;

    // Cada placa unida va en su propio sector, sin usar el actual ni repetir nombre
    const usados = new Set([sectorPlaca]);
    const unidas = (base ? partes.filter(p => p.sobre === base.id) : []).map(({ placa }) => {
      const comun = nombreDeUnida(placa.ensamble);
      let sector = comun;
      for (let n = 2; usados.has(sector); n++) sector = `${comun} ${n}`;
      usados.add(sector);
      return { sector, placa, pisadas: sectores[sector]?.componentes?.length || 0 };
    });
    const pisadas = unidas.reduce((n, u) => n + u.pisadas, 0);
    const acepta = (cantidad === 0 && pisadas === 0) || window.confirm(
      `Vas a reemplazar el sector "${sectorPlaca}" (${cantidad} componentes) por "${nombre}" (${principal.componentes.length} componentes).`
      + unidas.map(u => `\n\nOtra placa (${u.placa.componentes.length} componentes) irá en el sector "${u.sector}"${u.pisadas > 0 ? `, que ahora tiene ${u.pisadas} y también se reemplazará` : ''}.`).join('')
      + '\n\nSe perderán los componentes, mediciones, pistas y secuencias de lo reemplazado.\n\n¿Reemplazar?'
    );
    if (!acepta) return null;

    const extra = Object.fromEntries(unidas.map(({ sector, placa }) => [sector, {
      nombre: sector,
      imagenCaraA: '',
      imagenCaraB: '',
      imagenEsquema: '',
      componentes: placa.componentes,
      rutasRedes: placa.rutasRedes || {},
      secuencias: placa.secuencias || [],
      contornoPlaca: placa.outline,
      colorPlacaBitmap,
      ensamble: { ...placa.ensamble, montadaEn: { ...placa.ensamble.montadaEn, sector: sectorPlaca } }
    }]));
    if (documento) recordarEsquemaModelo(documento);
    if (unidas.length > 0) setSectores(prev => ({ ...prev, ...extra }));
    return { principal, extra, base };
  };

  // La vista temporal, con lo que se haya editado en ella, pasa al modelo
  const adoptarPlacaExterna = () => {
    const visible = { componentes, rutasRedes, secuencias, outline: contornoPlaca, ensamble };
    if (!placaExterna) return { principal: visible, extra: {} };
    const idActiva = placaExterna.pdf?.activa;
    const paso = pasarAlModelo({
      nombre: placaExterna.nombre,
      partes: partesActuales(),
      idActiva,
      visible,
      cantidad: placaExterna.respaldo.componentes.length,
      documento: placaExterna.documento
    });
    if (!paso) return null;
    if (paso.base && paso.base.id !== idActiva) cargarPlacaEnVista(paso.base.placa);
    setPlacaExterna(null);
    setCadOutline([]); // el contorno ya está en contornoPlaca, que sí se guarda y cambia con el sector
    return paso;
  };

  // La Cara A es la que mira al técnico. Si quedó al revés, se corrige aquí; pulsar otra vez lo deshace.
  const tieneDosCaras = componentes.some(c => c.cara === 'B') && componentes.some(c => c.cara !== 'B');
  const cambiarCarasEntreSi = () => {
    const nueva = intercambiarCaras({ componentes, contorno: contornoPlaca, rutasRedes, ensamble });
    edicionMapaRealizadaRef.current = true;
    setComponentes(nueva.componentes);
    setContornoPlaca(nueva.contorno);
    setRutasRedes(nueva.rutasRedes);
    setEnsamble(nueva.ensamble);
    if (placaExterna) {
      setCadOutline(nueva.contorno);
      setPlacaExterna(prev => ({
        ...prev,
        editada: true,
        pdf: prev.pdf && {
          ...prev.pdf,
          partes: prev.pdf.partes.map(p => (p.sobre === prev.pdf.activa ? voltearParte(p) : p))
        }
      }));
    } else {
      setImgPlacaCaraAUrl(imgPlacaCaraBUrl || IMAGEN_PREDETERMINADA);
      setImgPlacaCaraBUrl(imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl);
      setSectores(prev => Object.fromEntries(Object.entries(prev).map(([nombre, sec]) => {
        if (nombre === sectorPlaca || sec?.ensamble?.montadaEn?.sector !== sectorPlaca) return [nombre, sec];
        const { contorno, ...resto } = acompanarVolteo({ ...sec, contorno: sec.contornoPlaca });
        const fotos = sec.ensamble.montadaEn.junto ? { imagenCaraA: sec.imagenCaraB || '', imagenCaraB: sec.imagenCaraA || '' } : {};
        return [nombre, { ...resto, contornoPlaca: contorno, ...fotos }];
      })));
    }
    // Los pasos anteriores de Ctrl+Z tienen las caras de antes
    setHistorialComps([]);
    setFuturoComps([]);
    setReproduccionActiva(null);
    setSelectedCompId(null);
    setSelectedPadId(null);
    setCaraPlaca('A');
    setAvisoHudInline({ tipo: 'exito', texto: 'Caras intercambiadas: la que era Cara B ahora es la Cara A. Pulsa otra vez "Intercambiar caras" para deshacerlo.' });
    setTimeout(() => fitToView(), 60);
  };

  const bloquearSectorPorPlacaExterna = () => {
    if (!placaExterna) return false;
    window.alert('Estás viendo una placa temporal. Pulsa "Volver a mi placa" antes de cambiar los sectores.');
    return true;
  };

  const cargarArchivoCadLocal = async (e) => {
    const elegidos = [...(e.target.files || [])];
    const file = elegidos[0];
    if (!file) return;
    if (!aceptaDescartarTemporal('Abrir otro archivo')) {
      e.target.value = '';
      return;
    }
    const pdfs = elegidos.filter(f => /\.pdf$/i.test(f.name));
    if (pdfs.length > 0) {
      e.target.value = '';
      setPdfsPorCargar(pdfs);
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
      const parsed = parseBoardviewFile(file.name, text, buffer);
      // Modelo sin placa: pasa directa y se guarda. Si ya hay una, se abre como vista temporal para no pisarla.
      const directa = puedeEditarMapa && !placaExterna && nadaQuePerder({});
      if (directa) {
        limpiarGrupo();
        setSoloPlaca(false);
        cargarPlacaEnVista(parsed);
        setCadOutline([]);
        guardarEnseguida();
      } else {
        abrirPlacaExterna(file.name, parsed);
      }
      setAvisoHudInline({
        tipo: 'exito',
        texto: `${file.name}: ${parsed.stats.pads.toLocaleString()} pads · ${parsed.stats.nets.toLocaleString()} líneas${parsed.stats.lecturas ? ` · ${parsed.stats.lecturas.toLocaleString()} valores de diodo` : ''} cargadas localmente.${parsed.sinContorno ? ' El archivo no trae el borde completo: se puso un rectángulo.' : ''}${directa ? ' Guardando...' : ''}`
      });
    } catch (err) {
      setAvisoHudInline({ tipo: 'error', texto: err.message || 'No se pudo leer el archivo Boardview.' });
    } finally {
      e.target.value = '';
    }
  };

  // Vista temporal de un plano ya leído. `listas` evita armar otra vez las partes que se acaban de revisar.
  const mostrarPlanoPdf = (nombre, unir = true, listas = null) => {
    const { documento, total, planos, redes } = planosPdfRef.current;
    const juntas = listas || armarPartes(planos, { redes, categoriaDe: deducirCategoriaDeNet }).partes;
    const hayUnion = juntas.some(p => p.sobre || p.paginas.length > 1);
    const partes = unir ? juntas : armarPartes(planos, { redes, unir: false, categoriaDe: deducirCategoriaDeNet }).partes;
    const { placa, id, paginas } = partes[0];
    abrirPlacaExterna(nombre, placa, { total, partes, activa: id, unidas: hayUnion ? unir : null }, documento);
    const sinForma = planos.reduce((n, p) => n + p.placa.sinForma.length, 0);
    const union = paginas.length > 1 ? `Cara A: página ${paginas[0]}${placa.ensamble.franja?.cara === 'A' ? ' (la de la franja)' : ''}. Cara B: página ${paginas[1]}. ` : '';
    const encima = partes.find(p => p.sobre === id);
    setAvisoHudInline({
      tipo: 'exito',
      texto: `${union}${encima ? (encima.placa.ensamble.montadaEn.junto ? `Subplaca: ${encima.placa.componentes.length} piezas. ` : `La página ${encima.paginas[0]} va montada encima. `) : ''}${placa.componentes.length} piezas colocadas.${sinForma > 0 ? ` Sin forma reconocible: ${sinForma}.` : ''} Para conservarla, pulsa "Usar en este modelo".`
    });
  };

  const recordarPlanosLeidos = ({ plano, redes, documento }) => {
    planosPdfRef.current = { documento, total: plano.total, planos: plano.planos, redes };
  };
  const verPlanos = (carga) => {
    recordarPlanosLeidos(carga);
    setPdfsPorCargar(null);
    mostrarPlanoPdf(carga.nombre, true, carga.partes);
  };

  // En un sector vacío no hay nada que perder: la placa queda guardada sin más pasos
  const nadaQuePerder = (extra) => Boolean(onGuardar)
    && (placaExterna?.respaldo.componentes || componentes).length === 0
    && Object.keys(extra).every(s => !sectores[s]?.componentes?.length);
  const guardarEnseguida = () => setGuardarPendiente(true);
  const adoptarYGuardar = () => {
    const paso = adoptarPlacaExterna();
    if (paso && nadaQuePerder(paso.extra)) guardarEnseguida();
  };

  // Un solo paso: la placa revisada en la ventana queda en el modelo, con sus líneas
  const usarPlanos = ({ nombre, partes, redes, documento }) => {
    const paso = pasarAlModelo({
      nombre,
      partes,
      idActiva: partes[0].id,
      cantidad: (placaExterna?.respaldo.componentes || componentes).length,
      documento
    });
    if (!paso) return;
    setPdfsPorCargar(null);
    limpiarGrupo();
    setPlacaExterna(null);
    setSoloPlaca(false);
    cargarPlacaEnVista(paso.principal);
    setCadOutline([]);
    const guardarSola = nadaQuePerder(paso.extra);
    if (guardarSola) guardarEnseguida();
    const pendientes = redes ? cruzarEsquema(paso.principal.componentes, redes).pendientes.length : 0;
    setMedidaGuiada(null);
    setPorConfirmar(pendientes > 0 ? { clave: sectorPlaca, redes } : null);
    setAvisoHudInline({
      tipo: 'exito',
      texto: `Placa creada: ${paso.principal.componentes.length} piezas${Object.entries(paso.extra).map(([sector, sec]) => ` y ${sec.componentes.length} en el sector "${sector}"`).join('')}. ${guardarSola ? 'Guardando...' : 'Falta guardarla: pulsa "Guardar placa".'}`
    });
  };

  // Cambiar de parte no pierde lo editado: cada una conserva sus cambios mientras dure la vista temporal
  const cambiarPlanoPdf = (id) => {
    const partes = partesActuales();
    const destino = partes.find(p => p.id === id);
    if (!destino) return;
    setPlacaExterna(prev => ({ ...prev, editada: prev.editada || historialComps.length > 0, pdf: { ...prev.pdf, partes, activa: id } }));
    cargarPlacaEnVista(destino.placa);
  };

  const alternarUnionPdf = () => {
    if (!aceptaDescartarTemporal(placaExterna.pdf.unidas ? 'Ver por páginas' : 'Unir las páginas')) return;
    mostrarPlanoPdf(placaExterna.nombre, !placaExterna.pdf.unidas);
  };

  const cargarPlacaDemo = () => {
    if (!aceptaDescartarTemporal('Abrir la placa Demo')) return;
    const demo = generarPlacaDemoCad();
    abrirPlacaExterna('Placa Demo', demo);
    setAvisoHudInline({
      tipo: 'exito',
      texto: `Placa Demo cargada (${demo.stats.pads} pads · ${demo.stats.nets} líneas). Haz clic en cualquier pad o usa Ctrl+K.`
    });
  };

  useEffect(() => {
    const onThemeUpdate = (ev) => {
      if (ev?.detail) setThemeColores(ev.detail);
      else setThemeColores(cargarTemaColoresLineas());
    };
    window.addEventListener('mhs-colores-lineas-actualizados', onThemeUpdate);
    return () => window.removeEventListener('mhs-colores-lineas-actualizados', onThemeUpdate);
  }, []);

  useEffect(() => { puedeEditarMapaRef.current = puedeEditarMapa; }, [puedeEditarMapa]);
  useEffect(() => { modoConectarPistasRef.current = modoConectarPistas; }, [modoConectarPistas]);
  useEffect(() => { modalAyudaAbiertoRef.current = modalAyudaAbierto; }, [modalAyudaAbierto]);
  useEffect(() => { esModoVistaRef.current = esModoVista; }, [esModoVista]);

  // Cancelar modo conectar pistas al cambiar herramienta, cara, sector o salir de edición
  useEffect(() => {
    setModoConectarPistas(false);
    setPadOrigenConexion(null);
  }, [tool, caraPlaca, sectorPlaca, puedeEditarMapa]);

  // Detener reproducción si cambia de sector o cara
  useEffect(() => {
    setReproduccionActiva(null);
    setPanelSecuenciasAbierto(false);
  }, [caraPlaca, sectorPlaca]);

  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { posicionRef.current = posicion; }, [posicion]);
  useEffect(() => { placaSizeRef.current = placaSize; }, [placaSize]);
  useEffect(() => { esquemaSizeRef.current = esquemaSize; }, [esquemaSize]);

  // Historial de cambios para Deshacer (Ctrl + Z) y Rehacer (Ctrl + Y)
  const [historialComps, setHistorialComps] = useState([]);
  const [futuroComps, setFuturoComps] = useState([]);
  const [estadoCargaImagen, setEstadoCargaImagen] = useState(null);

  // redes: { RED_ANTERIOR: redNueva } si el cambio renombra redes (las secuencias también las usan)
  const guardarSnapshotHistorial = useCallback((redes = null) => {
    edicionMapaRealizadaRef.current = true;
    setHistorialComps(prev => [...prev.slice(-30), { componentes, rutasRedes, ...(redes ? { redes } : {}) }]);
    setFuturoComps([]);
  }, [componentes, rutasRedes]);

  const guardarSnapshotUnaVez = (tomadoRef) => {
    if (tomadoRef.current) return;
    tomadoRef.current = true;
    guardarSnapshotHistorial();
  };

  const deshacer = useCallback(() => {
    if (historialComps.length === 0) return;
    edicionMapaRealizadaRef.current = true;
    const snapPrevio = historialComps[historialComps.length - 1];
    setHistorialComps(prev => prev.slice(0, prev.length - 1));
    const redesPrevias = snapPrevio?.redes;
    if (redesPrevias) setSecuencias(prev => renombrarRedesEnSecuencias(prev, invertirRedes(redesPrevias)));
    setFuturoComps(prev => [{ componentes, rutasRedes, ...(redesPrevias ? { redes: redesPrevias } : {}) }, ...prev]);
    if (Array.isArray(snapPrevio)) {
      setComponentes(snapPrevio);
    } else if (snapPrevio && typeof snapPrevio === 'object') {
      if (snapPrevio.componentes !== undefined) setComponentes(snapPrevio.componentes);
      if (snapPrevio.rutasRedes !== undefined) setRutasRedes(snapPrevio.rutasRedes);
    }
  }, [historialComps, componentes, rutasRedes]);

  const rehacer = useCallback(() => {
    if (futuroComps.length === 0) return;
    const snapSiguiente = futuroComps[0];
    setFuturoComps(prev => prev.slice(1));
    const redesSiguientes = snapSiguiente?.redes;
    if (redesSiguientes) setSecuencias(prev => renombrarRedesEnSecuencias(prev, redesSiguientes));
    setHistorialComps(prev => [...prev, { componentes, rutasRedes, ...(redesSiguientes ? { redes: redesSiguientes } : {}) }]);
    if (Array.isArray(snapSiguiente)) {
      setComponentes(snapSiguiente);
    } else if (snapSiguiente && typeof snapSiguiente === 'object') {
      if (snapSiguiente.componentes !== undefined) setComponentes(snapSiguiente.componentes);
      if (snapSiguiente.rutasRedes !== undefined) setRutasRedes(snapSiguiente.rutasRedes);
    }
  }, [futuroComps, componentes, rutasRedes]);

  // Limpiar mensaje flotante de estado de imagen después de 5 segundos
  useEffect(() => {
    if (estadoCargaImagen) {
      const timer = setTimeout(() => setEstadoCargaImagen(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [estadoCargaImagen]);

  const avanzarRef = useRef(null);
  const retrocederRef = useRef(null);
  const moverConTecladoRef = useRef(null);
  const cancelarArrastreRef = useRef(null);
  const guardarManualRef = useRef(null);
  const [guardarPendiente, setGuardarPendiente] = useState(false);
  const pinFpcActivoParaVincularRef = useRef(pinFpcActivoParaVincular);
  useEffect(() => { pinFpcActivoParaVincularRef.current = pinFpcActivoParaVincular; }, [pinFpcActivoParaVincular]);
  const modoMedicionGuiadaRef = useRef(modoMedicionGuiada);
  useEffect(() => { modoMedicionGuiadaRef.current = modoMedicionGuiada; }, [modoMedicionGuiada]);
  const drawerFpcAbiertoRef = useRef(drawerFpcAbierto);
  useEffect(() => { drawerFpcAbiertoRef.current = drawerFpcAbierto; }, [drawerFpcAbierto]);

  // Listener para tecla Shift / Ctrl, atajos de teclado y Ctrl + Z / Y / S
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Shift' || e.key === 'Control') {
        setIsShiftDown(true);
      }
      // Esc durante un arrastre: la pieza vuelve a su sitio
      if (e.key === 'Escape' && (arrastreRef.current || recuadroRef.current)) {
        cancelarArrastreRef.current?.();
        return;
      }
      // Shift + flechas: mueve la pieza 1 px | Alt + flechas: solo el pad seleccionado
      const paso = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (paso && e.shiftKey !== e.altKey && !e.ctrlKey && !e.metaKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        if (moverConTecladoRef.current?.(paso[0], paso[1], e.altKey)) {
          e.preventDefault();
          return;
        }
      } else if (!['Shift', 'Alt'].includes(e.key)) {
        ajusteTecladoRef.current = null;
      }
      // Ctrl + K: Enfocar buscador omnibox
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
          searchInputRef.current.select();
        }
        return;
      }
      // Ctrl + S: Guardar Boardview manualmente
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (guardarManualRef.current && puedeEditarMapaRef.current) {
          guardarManualRef.current();
        }
        return;
      }
      // Con solo el esquema a la vista, los atajos no tocan una placa que no se ve
      if (!svgRef.current && !esModoVistaRef.current && e.key !== 'Escape' && !((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key))) return;
      // Ctrl + D / Ctrl + Shift + D / Ctrl + Alt + D: Duplicar componente seleccionado (Molde Limpio / Misma Red / Eje H-V)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === 'D')) {
        if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'SELECT') {
          e.preventDefault();
          if (accionesGrupoRef.current) {
            accionesGrupoRef.current.clonar(Boolean(e.shiftKey));
          } else if (puedeEditarMapaRef.current && selectedCompId && duplicarCompRef.current) {
            duplicarCompRef.current(Boolean(e.shiftKey), Boolean(e.altKey));
          }
          return;
        }
      }
      // Ctrl + Z: Deshacer
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
        if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
          e.preventDefault();
          deshacer();
        }
      }
      // Ctrl + Y o Ctrl + Shift + Z: Rehacer
      if ((e.ctrlKey || e.metaKey) && (((e.key === 'z' || e.key === 'Z') && e.shiftKey) || e.key === 'y' || e.key === 'Y')) {
        if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
          e.preventDefault();
          rehacer();
        }
      }
      if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && puedeEditarMapaRef.current && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'SELECT') {
        if (toolRef.current === 'drawSMD' && modoSelloSmdRef.current && esTipoSelloSmd(tipoDrawingRef.current)) {
          e.preventDefault();
          setSelloRotado90(prev => !prev);
          return;
        }
        if (selectedCompId) {
          rotarComponente(selectedCompId);
        }
      }
      // Navegación de pads con flechas izquierda / derecha
      if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'SELECT') {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          if (esModoVistaRef.current && padsLineaActivaRef.current.length > 1 && navegarPadLineaRef.current) {
            navegarPadLineaRef.current(-1);
          } else if (retrocederRef.current) {
            retrocederRef.current();
          }
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          if (esModoVistaRef.current && padsLineaActivaRef.current.length > 1 && navegarPadLineaRef.current) {
            navegarPadLineaRef.current(1);
          } else if (avanzarRef.current) {
            avanzarRef.current();
          }
        }
      }
      // O: grabar OL | I: medir este pad con las puntas invertidas
      const teclaMedicion = !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
        ? teclasMedicionRef.current[e.key.toLowerCase()] : null;
      if (teclaMedicion) {
        e.preventDefault();
        teclaMedicion();
        return;
      }
      // L: asignar una línea a los pads seleccionados
      if ((e.key === 'l' || e.key === 'L') && !e.ctrlKey && !e.metaKey && !e.altKey && accionesGrupoRef.current && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        accionesGrupoRef.current.elegirLinea();
        return;
      }
      if (e.key === 'Delete' && accionesGrupoRef.current && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        accionesGrupoRef.current.pedirEliminar();
        return;
      }
      // Delete / Supr: Solicitar confirmación inline para eliminar componente seleccionado en Modo Estudio
      if (e.key === 'Delete' && puedeEditarMapaRef.current && selectedCompId && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'SELECT') {
        e.preventDefault();
        setSidebarAbierto(true);
        setConfirmarEliminarCompId(selectedCompId);
        return;
      }
      // Enter: Cerrar contorno PCB si estamos dibujándolo
      if (e.key === 'Enter' && toolRef.current === 'drawOutline' && outlineTempRef.current.length >= 3) {
        e.preventDefault();
        if (cerrarContornoPcbRef.current) cerrarContornoPcbRef.current();
        return;
      }
      // ESC: Cancela modal ayuda, modo fusión, contorno PCB, modo conectar pistas, estampado, medición guiada, bandeja FPC o dibujo
      if (e.key === 'Escape') {
        if (modalGeneradorIcAbiertoRef.current) {
          setModalGeneradorIcAbierto(false);
          setIcPreviewConfig(null);
        } else if (toolRef.current === 'drawOutline') {
          setOutlineTemp([]);
          setOutlineCursor(null);
          setTool('select');
        } else if (modoFusionPadOrigenRef.current) {
          setModoFusionPadOrigen(null);
        } else if (modalAyudaAbiertoRef.current) {
          setModalAyudaAbierto(false);
        } else if (modoConectarPistasRef.current) {
          setModoConectarPistas(false);
          setPadOrigenConexion(null);
        } else if (pinFpcActivoParaVincularRef.current) {
          setPinFpcActivoParaVincular(null);
        } else if (modoMedicionGuiadaRef.current) {
          setModoMedicionGuiada(false);
          setAvisoHudInline(null);
        } else if (drawerFpcAbiertoRef.current) {
          setDrawerFpcAbierto(false);
        } else if (esModoVistaRef.current) {
          setSelectedCompId(null);
          setSelectedPadId(null);
        } else if (accionesGrupoRef.current) {
          accionesGrupoRef.current.limpiar();
        } else {
          setDrawingStep(0);
          setPad1Temp(null);
          setPad2Temp(null);
          setTool('select');
        }
      }
    };
    const handleKeyUp = (e) => {
      if (e.key === 'Shift' || e.key === 'Control') {
        setIsShiftDown(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [selectedCompId, deshacer, rehacer]);

  // Clave de respaldo local para mediciones de diagnóstico (placa bajo prueba) sin ensuciar Firestore
  const storageDiagKey = useMemo(() => {
    const idBase = String(modeloId || nombreModelo || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
    const secBase = String(sectorPlaca || 'Placa_Completa').replace(/[^a-zA-Z0-9_-]/g, '_');
    return `boardview_diag_${idBase}_${secBase}`;
  }, [modeloId, nombreModelo, sectorPlaca]);

  // Restaurar mediciones de diagnóstico locales al entrar en Modo Diagnóstico o cambiar sector
  const diagHidratadoKeyRef = useRef(null);
  useEffect(() => {
    if (typeof window === 'undefined' || modoOperacion !== 'diagnostico' || placaExterna) return;
    if (diagHidratadoKeyRef.current === storageDiagKey) return;
    diagHidratadoKeyRef.current = storageDiagKey;
    try {
      const saved = localStorage.getItem(storageDiagKey);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (!parsed || !parsed.valores) return;
      setComponentes(prev => prev.map(comp => {
        if (!comp || !Array.isArray(comp.pads)) return comp;
        let cambiado = false;
        const nuevosPads = comp.pads.map(p => {
          const vGuard = parsed.valores[`${comp.id}__${p.id}`];
          if (!vGuard) return p;
          cambiado = true;
          return {
            ...p,
            ...(vGuard.valorActualDiodo ? { valorActualDiodo: vGuard.valorActualDiodo } : {}),
            ...(vGuard.valorActualDiodoInv ? { valorActualDiodoInv: vGuard.valorActualDiodoInv } : {}),
            ...(vGuard.valorActualVoltio ? { valorActualVoltio: vGuard.valorActualVoltio } : {}),
            ...(vGuard.valorActualUa ? { valorActualUa: vGuard.valorActualUa } : {}),
            ...(vGuard.valorActualOhmio ? { valorActualOhmio: vGuard.valorActualOhmio } : {})
          };
        });
        return cambiado ? { ...comp, pads: nuevosPads } : comp;
      }));
    } catch (e) { }
  }, [modoOperacion, storageDiagKey, placaExterna]);

  // Guardar mediciones de diagnóstico en localStorage (0 escrituras en Firestore)
  useEffect(() => {
    if (typeof window === 'undefined' || modoOperacion !== 'diagnostico' || placaExterna) return;
    const t = setTimeout(() => {
      try {
        const mapa = {};
        let count = 0;
        componentes.forEach(comp => {
          if (!comp || !Array.isArray(comp.pads)) return;
          comp.pads.forEach(p => {
            if (!p || p.tipo === 'GND' || p.netName === 'GND') return;
            const entry = {};
            if (p.valorActualDiodo && p.valorActualDiodo !== '---') entry.valorActualDiodo = p.valorActualDiodo;
            if (hayMedicion(p.valorActualDiodoInv)) entry.valorActualDiodoInv = p.valorActualDiodoInv;
            if (p.valorActualVoltio && p.valorActualVoltio !== '---') entry.valorActualVoltio = p.valorActualVoltio;
            if (p.valorActualUa && p.valorActualUa !== '---') entry.valorActualUa = p.valorActualUa;
            if (p.valorActualOhmio && p.valorActualOhmio !== '---') entry.valorActualOhmio = p.valorActualOhmio;
            if (Object.keys(entry).length > 0) {
              mapa[`${comp.id}__${p.id}`] = entry;
              count++;
            }
          });
        });
        if (count > 0) {
          localStorage.setItem(storageDiagKey, JSON.stringify({ valores: mapa, timestamp: Date.now() }));
        } else {
          localStorage.removeItem(storageDiagKey);
        }
      } catch (e) { }
    }, 350);
    return () => clearTimeout(t);
  }, [componentes, modoOperacion, storageDiagKey, placaExterna]);

  // Limpiar todas las mediciones de prueba (valorActual*) del sector actual
  const limpiarMedicionesPrueba = useCallback(() => {
    guardarSnapshotHistorial();
    setComponentes(prev => prev.map(comp => {
      if (!comp || !Array.isArray(comp.pads)) return comp;
      return {
        ...comp,
        pads: comp.pads.map(p => {
          const esGnd = p.tipo === 'GND' || (typeof p.netName === 'string' && p.netName.trim().toUpperCase() === 'GND');
          return {
            ...p,
            ...(p.valorActualDiodoInv ? { valorActualDiodoInv: '---' } : {}),
            valorActualDiodo: esGnd ? '0.000' : '---',
            valorActualVoltio: esGnd ? '0.000' : '---',
            valorActualUa: esGnd ? '0' : '---',
            valorActualOhmio: esGnd ? '0' : '---'
          };
        })
      };
    }));
    try {
      if (typeof window !== 'undefined' && !placaExterna) localStorage.removeItem(storageDiagKey);
    } catch (e) { }
    setAvisoHudInline({
      tipo: 'exito',
      texto: ' Mediciones de prueba limpiadas. Listo para una nueva placa.'
    });
  }, [guardarSnapshotHistorial, storageDiagKey, placaExterna]);

  // Promover mediciones tomadas en prueba a Valor Sano (Plantilla Placa Buena) en la escala activa
  const promoverMedicionesAPlacaBuena = useCallback(() => {
    if (!puedeEditar) return;
    const propS = getPropSano(activeScale);
    const propA = getPropActual(activeScale);
    let transferidos = 0;

    guardarSnapshotHistorial();
    setComponentes(prev => prev.map(comp => {
      if (!comp || !Array.isArray(comp.pads)) return comp;
      return {
        ...comp,
        pads: comp.pads.map(p => {
          const esGnd = p.tipo === 'GND' || (typeof p.netName === 'string' && p.netName.trim().toUpperCase() === 'GND');
          const vAct = p[propA];
          const conNormal = vAct && vAct !== '---';
          const conInvertida = activeScale === 'diodo' && hayMedicion(p.valorActualDiodoInv);
          if (!esGnd && (conNormal || conInvertida)) {
            transferidos++;
            return {
              ...p,
              ...(conNormal ? { [propS]: vAct, [propA]: '---' } : {}),
              ...(conInvertida ? { valorSanoDiodoInv: p.valorActualDiodoInv, valorActualDiodoInv: '---' } : {})
            };
          }
          return p;
        })
      };
    }));
    try {
      if (typeof window !== 'undefined' && !placaExterna) localStorage.removeItem(storageDiagKey);
    } catch (e) { }
    setModoOperacion('mapeo');
    setAvisoHudInline({
      tipo: 'exito',
      texto: transferidos > 0
        ? ` ${transferidos} valores promovidos a Placa Buena (${activeScale.toUpperCase()}). Recuerda pulsar "Guardar placa".`
        : ` No había mediciones actuales en ${activeScale.toUpperCase()} para transferir.`
    });
  }, [puedeEditar, activeScale, guardarSnapshotHistorial, storageDiagKey, placaExterna]);

  // Auto-persistencia hacia el modelo (SOLO en Modo Estudio y SOLO si cambió realmente la plantilla Golden, ignorando mediciones temporales de prueba)
  const onCambiosRef = useRef(onCambios);
  const ultimaFirmaPlantillaRef = useRef(null);
  const sectorFirmaRef = useRef(null);
  const sinEmitirRef = useRef(false); // hay un cambio que aún no llegó al modelo
  const enviadoRef = useRef(null); // lo último que se mandó a guardar
  useEffect(() => { onCambiosRef.current = onCambios; }, [onCambios]);
  useEffect(() => {
    // Vista temporal (Demo/CAD): no emitir nada hacia el modelo ni mover la línea base
    if (placaExterna) return;
    // Mirar otro sector no es un cambio
    const otroSector = sectorFirmaRef.current !== null && sectorFirmaRef.current !== sectorPlaca;
    sectorFirmaRef.current = sectorPlaca;
    const firmaActual = JSON.stringify({
      modelo: modeloId || nombreModelo || '',
      sector: sectorPlaca,
      caraA: imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl,
      caraB: imgPlacaCaraBUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraBUrl,
      esq: imgEsquemaUrl || '',
      rutas: rutasRedes,
      contorno: contornoPlaca,
      colorBitmap: colorPlacaBitmap,
      ensamble,
      comps: (componentes || []).map(c => ({
        id: c.id, nombre: c.nombre, tipo: c.tipo, subtipo: c.subtipo || null, cara: c.cara || 'A', x: c.x, y: c.y, w: c.w, h: c.h,
        esquinaGuia: c.esquinaGuia || null, bgaConfig: c.bgaConfig || null, lineas: c.lineas || null,
        pads: (c.pads || []).map(p => ({
          id: p.id, netName: p.netName, tipo: p.tipo, categoria: p.categoria, forma: p.forma, rol: p.rol || null,
          x_rel: p.x_rel, y_rel: p.y_rel, w: p.w, h: p.h, fpcRef: p.fpcRef || null, pin: p.pin,
          sDi: hayMedicion(p.valorSanoDiodoInv) ? p.valorSanoDiodoInv : undefined, sD: p.valorSanoDiodo, sV: p.valorSanoVoltio, sU: p.valorSanoUa, sO: p.valorSanoOhmio
        }))
      }))
    });

    if (ultimaFirmaPlantillaRef.current === null) {
      ultimaFirmaPlantillaRef.current = firmaActual;
      return;
    }

    if (modoOperacion !== 'mapeo' && !sinEmitirRef.current) {
      // Si cambió por carga inicial de modelo/sector fuera de Estudio, actualizar la línea base sin emitir onCambios
      ultimaFirmaPlantillaRef.current = firmaActual;
      return;
    }

    if (otroSector && !sinEmitirRef.current) {
      ultimaFirmaPlantillaRef.current = firmaActual;
      return;
    }

    if (!onCambiosRef.current || firmaActual === ultimaFirmaPlantillaRef.current) {
      sinEmitirRef.current = false;
      return;
    }

    sinEmitirRef.current = true;
    const t = setTimeout(() => {
      ultimaFirmaPlantillaRef.current = firmaActual;
      sinEmitirRef.current = false;
      const enviado = enviadoRef.current;
      const sectoresActualizados = {
        ...sectores,
        [sectorPlaca]: {
          nombre: sectorPlaca,
          imagenCaraA: imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl,
          imagenCaraB: imgPlacaCaraBUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraBUrl,
          imagenEsquema: imgEsquemaUrl,
          componentes: componentes,
          rutasRedes: rutasRedes,
          secuencias: secuencias,
          contornoPlaca: contornoPlaca,
          colorPlacaBitmap: colorPlacaBitmap,
          ...(ensamble ? { ensamble } : {})
        }
      };
      onCambiosRef.current({
        componentes,
        imagenPlacaCaraA: imgPlacaCaraAUrl,
        imagenPlacaCaraB: imgPlacaCaraBUrl,
        imagenEsquema: imgEsquemaUrl,
        sector: sectorPlaca,
        sectores: sectoresActualizados,
        yaGuardado: Boolean(enviado) && [componentes, contornoPlaca, ensamble, rutasRedes].every((v, i) => v === enviado[i])
      });
    }, 400);
    return () => clearTimeout(t);
  }, [componentes, imgPlacaCaraAUrl, imgPlacaCaraBUrl, imgEsquemaUrl, sectorPlaca, sectores, modoOperacion, rutasRedes, secuencias, contornoPlaca, colorPlacaBitmap, ensamble, modeloId, nombreModelo, placaExterna]);

  // Sonido Beep Sintetizado de Confirmación (Web Audio API)
  const audioRef = useRef(null);
  useEffect(() => () => { audioRef.current?.close(); audioRef.current = null; }, []);
  const playBeep = useCallback(() => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      // Un solo canal de sonido para toda la sesión: abrir uno por medición frenaba la grabación
      const ctx = audioRef.current || (audioRef.current = new AudioContext());
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch (e) { }
  }, []);

  // Fit to view (acepta dimensiones directas para evitar condiciones de carrera con refs)
  const conjuntoRef = useRef(null); // todas las caras a la vista, en coordenadas de la activa
  const conservarEncuadreRef = useRef(0); // hasta cuándo un cambio de cara no debe mover la vista
  const fitToView = useCallback((overrideSize = null) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const cw = rect.width;
    const ch = rect.height;
    const pad = 48;

    const sizeFuente = (overrideSize && overrideSize.w && overrideSize.h)
      ? overrideSize
      : (capaActiva === 'esquema' ? esquemaSizeRef.current : placaSizeRef.current);

    const baseW = sizeFuente?.w || 1024;
    const baseH = sizeFuente?.h || 1024;

    if (capaActiva !== 'esquema' && conjuntoRef.current) {
      const { caja, espejo, pie } = conjuntoRef.current;
      const alto = ch - pie;
      const zc = Math.max(0.05, Math.min(4, (cw - pad) / caja.w, (alto - pad) / caja.h));
      const izquierda = espejo === null ? caja.x : espejo - caja.x - caja.w;
      setZoom(zc);
      setPosicion({
        x: Math.round((cw - caja.w * zc) / 2 - izquierda * zc),
        y: Math.round((alto - caja.h * zc) / 2 - caja.y * zc)
      });
      return;
    }

    const scale = Math.min((cw - pad) / baseW, (ch - pad) / baseH);
    const z = Math.max(0.05, Math.min(4, scale));
    setZoom(z);
    setPosicion({
      x: Math.round((cw - baseW * z) / 2),
      y: Math.round((ch - baseH * z) / 2)
    });
  }, [capaActiva]);

  // Placa importada (PDF o CAD) sin foto propia: el tamaño sale de su contorno, no de la imagen de relleno
  const placaSinFoto = activeImgPlacaUrl === IMAGEN_PREDETERMINADA && contornoPlaca.length > 2;
  const placaImportadaRef = useRef(null);
  useEffect(() => {
    placaImportadaRef.current = { temporal: Boolean(placaExterna), puntos: placaSinFoto ? contornoPlaca : [], componentes };
  });

  // Cargar dimensiones de imagen Placa (según Cara A o Cara B activa)
  useEffect(() => {
    const importada = placaImportadaRef.current;
    if (!activeImgPlacaUrl || importada?.temporal) return;
    if (placaSinFoto) {
      const xs = [...importada.puntos.map(p => p.x), ...importada.componentes.map(c => c.x + c.w)];
      const ys = [...importada.puntos.map(p => p.y), ...importada.componentes.map(c => c.y + c.h)];
      const tam = { w: Math.ceil(Math.max(...xs)) + 40, h: Math.ceil(Math.max(...ys)) + 40 };
      const raf = requestAnimationFrame(() => {
        placaSizeRef.current = tam;
        setPlacaSize(tam);
        setShowPlaca(false);
        if (capaActiva === 'placa' && Date.now() > conservarEncuadreRef.current) fitToView(tam);
      });
      return () => cancelAnimationFrame(raf);
    }
    let cancelado = false;
    const img = new Image();
    img.onload = () => {
      if (cancelado) return;
      const w = img.naturalWidth || img.width || 1024;
      const h = img.naturalHeight || img.height || 1024;
      placaSizeRef.current = { w, h };
      setPlacaSize({ w, h });
      if (capaActiva === 'placa' && Date.now() > conservarEncuadreRef.current) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!cancelado) fitToView({ w, h });
          });
        });
      }
    };
    img.onerror = () => {
      placaSizeRef.current = { w: 1024, h: 1024 };
      setPlacaSize({ w: 1024, h: 1024 });
    };
    img.src = activeImgPlacaUrl;
    return () => { cancelado = true; };
  }, [activeImgPlacaUrl, placaSinFoto, sectorPlaca, fitToView, capaActiva]);

  // Cargar dimensiones de imagen Esquemático
  useEffect(() => {
    if (!imgEsquemaUrl) return;
    let cancelado = false;
    const img = new Image();
    img.onload = () => {
      if (cancelado) return;
      const w = img.naturalWidth || img.width || 1024;
      const h = img.naturalHeight || img.height || 1024;
      esquemaSizeRef.current = { w, h };
      setEsquemaSize({ w, h });
      if (capaActiva === 'esquema') {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!cancelado) fitToView({ w, h });
          });
        });
      }
    };
    img.onerror = () => {
      esquemaSizeRef.current = { w: 1024, h: 1024 };
      setEsquemaSize({ w: 1024, h: 1024 });
    };
    img.src = imgEsquemaUrl;
    return () => { cancelado = true; };
  }, [imgEsquemaUrl, fitToView, capaActiva]);

  // Re-centrar suavemente el eje horizontal cuando se abre/cierra el panel lateral o cambia el modo de vista
  const svgWidthPrevRef = useRef(null);
  const piezaElegidaRef = useRef(null);
  useEffect(() => { piezaElegidaRef.current = componentes.find(c => c.id === selectedCompId) || null; }, [componentes, selectedCompId]);
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const svg = svgRef.current;
      if (!svg) return;
      const nuevoAncho = svg.getBoundingClientRect().width;
      if (!nuevoAncho) return;
      if (svgWidthPrevRef.current !== null && Math.abs(nuevoAncho - svgWidthPrevRef.current) > 10) {
        const deltaX = (nuevoAncho - svgWidthPrevRef.current) / 2;
        const pieza = piezaElegidaRef.current;
        setPosicion(prev => {
          const x = Math.round(prev.x + deltaX);
          const centro = pieza ? x + (pieza.x + pieza.w / 2) * zoomRef.current : null;
          // Si al estrechar la vista la pieza elegida quedaría fuera, se centra en ella
          return centro !== null && (centro < 20 || centro > nuevoAncho - 20)
            ? { ...prev, x: Math.round(prev.x + nuevoAncho / 2 - (centro - deltaX)) }
            : { ...prev, x };
        });
      }
      svgWidthPrevRef.current = nuevoAncho;
    });
    return () => cancelAnimationFrame(raf);
  }, [esModoVista, sidebarAbierto, layoutConsulta, inspectorConsultaAbierto, modoDimension]);

  // Zoom al cursor
  useEffect(() => {
    // Mientras gira la rueda se mueve solo el dibujo; al parar se confirma, y entonces se recalculan las piezas una vez
    let confirmar = null;
    const pintarVista = (pos, z) => {
      const antes = posicionRef.current;
      const paso = z / zoomRef.current;
      zoomRef.current = z;
      posicionRef.current = pos;
      const grupo = grupoPlacaRef.current;
      grupo?.setAttribute('transform', grupo.getAttribute('transform').replace(/^translate\([^)]*\) scale\([^)]*\)/, `translate(${pos.x}, ${pos.y}) scale(${z})`));
      if (pildoraRedRef.current) {
        const { style } = pildoraRedRef.current;
        style.left = `${pos.x + (parseFloat(style.left) - antes.x) * paso}px`;
        style.top = `${Math.max(10, pos.y + (parseFloat(style.top) + 34 - antes.y) * paso - 34)}px`;
      }
      clearTimeout(confirmar);
      confirmar = setTimeout(() => {
        setZoom(zoomRef.current);
        setPosicion(posicionRef.current);
      }, 120);
    };
    const handleWheel = (e) => {
      if (!e.target.closest('#svg-boardview')) return;
      e.preventDefault();
      // Alt + Rueda en Sello SMD 1-Clic: ajusta el tamaño del fantasma en vivo sobre la foto
      if (e.altKey && toolRef.current === 'drawSMD' && modoSelloSmdRef.current && esTipoSelloSmd(tipoDrawingRef.current)) {
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        setSelloEscala(prev => Math.max(0.3, Math.min(6.0, Number((prev + delta).toFixed(1)))));
        return;
      }
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const oldZoom = zoomRef.current;
      const factor = Math.exp(-e.deltaY * 0.0015);
      const newZoom = Math.max(0.05, Math.min(10, oldZoom * factor));

      const pX = (mouseX - posicionRef.current.x) / oldZoom;
      const pY = (mouseY - posicionRef.current.y) / oldZoom;

      pintarVista({ x: mouseX - pX * newZoom, y: mouseY - pY * newZoom }, newZoom);
    };

    const container = svgContainerRef.current;
    if (container) {
      container.addEventListener('wheel', handleWheel, { passive: false });
    }
    return () => {
      clearTimeout(confirmar);
      if (container) container.removeEventListener('wheel', handleWheel);
    };
  }, [esModoVista, modoDimension, layoutConsulta]);

  const zoomCentro = (factor) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mouseX = rect.width / 2;
    const mouseY = rect.height / 2;
    const oldZoom = zoomRef.current;
    const newZoom = Math.max(0.05, Math.min(10, oldZoom * factor));
    const pX = (mouseX - posicionRef.current.x) / oldZoom;
    const pY = (mouseY - posicionRef.current.y) / oldZoom;
    setZoom(newZoom);
    setPosicion({ x: mouseX - pX * newZoom, y: mouseY - pY * newZoom });
  };

  // Subida y compresión automática de imágenes optimizadas con Canvas y Firebase Storage
  const manejarArchivoImagenPlaca = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      setComprimiendoImagen(true);
      const kbOriginal = Math.round(file.size / 1024);
      const { blob, dataUrl, width, height, sizeKB } = await optimizarYComprimirImagen(file, 1920, 380 * 1024);

      const modeloKey = (nombreModelo || 'modelo_general').toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const sectorKey = (sectorPlaca || 'placa_completa').toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const rutaStorage = `boardview/${modeloKey}/${sectorKey}_cara_${caraPlaca}_${Date.now()}.webp`;

      let finalUrl = '';
      try {
        finalUrl = await subirImagenStorage(blob, rutaStorage);
        // Si la imagen previa en esta cara era de Firebase Storage, la eliminamos para no acumular basura
        const urlAnterior = caraPlaca === 'A' ? imgPlacaCaraAUrl : imgPlacaCaraBUrl;
        if (esUrlFirebaseStorage(urlAnterior)) {
          eliminarImagenStorage(urlAnterior).catch(() => { });
        }
        setEstadoCargaImagen({
          tipo: 'éxito',
          mensaje: ` Foto Cara ${caraPlaca} subida a Storage: ${sizeKB} KB (original ${kbOriginal} KB, ${width}x${height}px).`
        });
      } catch (errStorage) {
        console.warn('Subida a Storage no disponible, usando fallback optimizado:', errStorage);
        finalUrl = dataUrl;
        setEstadoCargaImagen({
          tipo: 'aviso',
          mensaje: ` Foto Cara ${caraPlaca} optimizada: ${sizeKB} KB (original ${kbOriginal} KB, ${width}x${height}px). Lista para guardar.`
        });
      }

      if (caraPlaca === 'A') {
        setImgPlacaCaraAUrl(finalUrl);
      } else {
        setImgPlacaCaraBUrl(finalUrl);
      }
      setShowPlaca(true);
      setBannerGuiaCerrado(true);
    } catch (err) {
      console.error('Error al procesar imagen de placa:', err);
      setEstadoCargaImagen({
        tipo: 'error',
        mensaje: 'Error al procesar la imagen de la placa: ' + (err?.message || err)
      });
      alert('Error al procesar la imagen de la placa: ' + (err?.message || err));
    } finally {
      setComprimiendoImagen(false);
      e.target.value = '';
    }
  };

  const manejarArchivoImagenEsquema = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      setComprimiendoImagen(true);
      const kbOriginal = Math.round(file.size / 1024);
      const { blob, dataUrl, width, height, sizeKB } = await optimizarYComprimirImagen(file, 1920, 380 * 1024);

      const modeloKey = (nombreModelo || 'modelo_general').toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const sectorKey = (sectorPlaca || 'placa_completa').toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const rutaStorage = `boardview/${modeloKey}/${sectorKey}_esquema_${Date.now()}.webp`;

      let finalUrl = '';
      try {
        finalUrl = await subirImagenStorage(blob, rutaStorage);
        if (esUrlFirebaseStorage(imgEsquemaUrl)) {
          eliminarImagenStorage(imgEsquemaUrl).catch(() => { });
        }
        setEstadoCargaImagen({
          tipo: 'éxito',
          mensaje: ` Esquema subido a Storage: ${sizeKB} KB (original ${kbOriginal} KB, ${width}x${height}px).`
        });
      } catch (errStorage) {
        console.warn('Subida de esquema a Storage no disponible, usando fallback:', errStorage);
        finalUrl = dataUrl;
        setEstadoCargaImagen({
          tipo: 'aviso',
          mensaje: ` Esquema optimizado: ${sizeKB} KB (original ${kbOriginal} KB, ${width}x${height}px). Listo para guardar.`
        });
      }

      setImgEsquemaUrl(finalUrl);
      setShowEsquema(true);
    } catch (err) {
      console.error('Error al procesar esquema:', err);
      setEstadoCargaImagen({
        tipo: 'error',
        mensaje: 'Error al procesar esquema: ' + (err?.message || err)
      });
      alert('Error al procesar el esquema: ' + (err?.message || err));
    } finally {
      setComprimiendoImagen(false);
      e.target.value = '';
    }
  };

  // Eliminación limpia de foto de placa (Cara A o Cara B)
  const eliminarFotoPlaca = async () => {
    const urlActual = caraPlaca === 'A' ? imgPlacaCaraAUrl : imgPlacaCaraBUrl;
    const esPredet = urlActual === IMAGEN_PREDETERMINADA;

    if (!urlActual || (caraPlaca === 'A' && esPredet)) {
      alert(`La Cara ${caraPlaca} ya está vacía o tiene la imagen base predeterminada.`);
      return;
    }

    const confirma = window.confirm(
      `¿Deseas eliminar la foto de Cara ${caraPlaca} para el sector "${sectorPlaca}"?\n` +
      `Se borrará el archivo de la nube y se limpiará la placa.`
    );
    if (!confirma) return;

    try {
      setEliminandoImagen(true);
      if (esUrlFirebaseStorage(urlActual)) {
        await eliminarImagenStorage(urlActual);
      }
      if (caraPlaca === 'A') {
        setImgPlacaCaraAUrl(IMAGEN_PREDETERMINADA);
      } else {
        setImgPlacaCaraBUrl('');
      }
    } catch (err) {
      console.error('Error al eliminar foto de placa:', err);
      alert('Error al eliminar la foto: ' + (err?.message || err));
    } finally {
      setEliminandoImagen(false);
    }
  };

  // Eliminación limpia de diagrama esquemático
  const eliminarFotoEsquema = async () => {
    if (!imgEsquemaUrl) {
      alert('No hay plano esquemático cargado en este sector para eliminar.');
      return;
    }

    const confirma = window.confirm(
      `¿Deseas eliminar el plano esquemático del sector "${sectorPlaca}"?\n` +
      `Se borrará el archivo de la nube.`
    );
    if (!confirma) return;

    try {
      setEliminandoImagen(true);
      if (esUrlFirebaseStorage(imgEsquemaUrl)) {
        await eliminarImagenStorage(imgEsquemaUrl);
      }
      setImgEsquemaUrl('');
    } catch (err) {
      console.error('Error al eliminar esquema:', err);
      alert('Error al eliminar el esquema: ' + (err?.message || err));
    } finally {
      setEliminandoImagen(false);
    }
  };

  const pedirUrlPlaca = () => {
    const current = caraPlaca === 'A' ? imgPlacaCaraAUrl : imgPlacaCaraBUrl;
    const actual = current === IMAGEN_PREDETERMINADA ? '' : current;
    setModalUrlConfig({ abierto: true, tipo: 'placa', urlInput: actual || '' });
  };

  const pedirUrlEsquema = () => {
    setModalUrlConfig({ abierto: true, tipo: 'esquema', urlInput: imgEsquemaUrl || '' });
  };

  const aplicarModalUrl = () => {
    const urlLimpia = modalUrlConfig.urlInput.trim();
    if (modalUrlConfig.tipo === 'placa') {
      const urlAnterior = caraPlaca === 'A' ? imgPlacaCaraAUrl : imgPlacaCaraBUrl;
      if (esUrlFirebaseStorage(urlAnterior) && urlAnterior !== urlLimpia) {
        eliminarImagenStorage(urlAnterior).catch(() => { });
      }
      if (caraPlaca === 'A') {
        setImgPlacaCaraAUrl(urlLimpia || IMAGEN_PREDETERMINADA);
      } else {
        setImgPlacaCaraBUrl(urlLimpia);
      }
      setShowPlaca(true);
      setBannerGuiaCerrado(true);
    } else {
      if (esUrlFirebaseStorage(imgEsquemaUrl) && imgEsquemaUrl !== urlLimpia) {
        eliminarImagenStorage(imgEsquemaUrl).catch(() => { });
      }
      setImgEsquemaUrl(urlLimpia);
      setShowEsquema(true);
    }
    setModalUrlConfig({ abierto: false, tipo: 'placa', urlInput: '' });
  };

  const getCanvasCoords = (e) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const x = (clientX - posicionRef.current.x) / zoomRef.current;
    const y = (clientY - posicionRef.current.y) / zoomRef.current;
    return { x, y };
  };

  // Piezas de todos los sectores: un nombre provisional no se repite en ninguna parte del modelo
  const componentesModelo = () => reunirComponentesModelo(componentes, sectores, sectorPlaca);

  // Renombrar componente de forma autónoma y sincronizar automáticamente sus pines asociados (ej: L5000 ➔ L5000_P1 y L5000_P2)
  const aplicarPiezaRenombrada = (antes, despues) => {
    const { componentes: actualizados, redes } = propagarRenombre(componentes, antes, despues);
    guardarSnapshotHistorial(redes);
    setComponentes(actualizados);
    setRutasRedes(prev => renombrarRedesEnRutas(prev, redes));
    setSecuencias(prev => renombrarRedesEnSecuencias(prev, redes));
  };

  const renombrarComponente = (compId, nuevoNombre) => {
    const comp = componentes.find(c => c.id === compId);
    const nombreLimpio = nuevoNombre.trim();
    if (!puedeEditarMapa || !comp || !nombreLimpio || nombreLimpio === comp.nombre) return;
    if (esNombreRepetido(componentes, compId, nombreLimpio)) {
      setAvisoHudInline({ tipo: 'aviso', texto: `Ya hay otra pieza llamada ${nombreLimpio} en este sector. Se conservó ${comp.nombre}.` });
      return;
    }
    const oldNombre = comp.nombre;
    const nUpper = nombreLimpio.toUpperCase();

    // Detección inteligente del tipo por nomenclatura estándar de esquemáticos
    let tipoDetectado = comp.tipo;
    if (/^(L|FL|PL|LB)\d/i.test(nUpper) || /^BOBINA/i.test(nUpper)) {
      tipoDetectado = 'Bobina';
    } else if (/^(D|ZD|PD)\d/i.test(nUpper) || /^DIODO/i.test(nUpper)) {
      tipoDetectado = 'Diodo';
    } else if (/^(R|PR)\d/i.test(nUpper) || /^RESISTENCIA/i.test(nUpper)) {
      tipoDetectado = 'Resistencia';
    } else if (/^(C|PC)\d/i.test(nUpper) || /^CAP/i.test(nUpper)) {
      tipoDetectado = 'Capacitor';
    }

    const esSerie = tipoDetectado === 'Bobina' || tipoDetectado === 'Diodo' || tipoDetectado === 'Resistencia';

    const padsActualizados = comp.pads.map(pad => {
      // Si la pieza PASA A SER Bobina, Diodo o Resistencia (en serie) y su pin 2 estaba en GND, se libera.
      // Si ya era de ese tipo, el GND lo puso el técnico y se respeta.
      if (esSerie && tipoDetectado !== comp.tipo && pad.id === '2' && (pad.tipo === 'GND' || pad.netName === 'GND')) {
        const sufijoPad = tipoDetectado === 'Diodo' ? 'K' : 'P2';
        return {
          ...pad,
          tipo: 'DATA',
          netName: `${nombreLimpio}_${sufijoPad}`,
          ...SIN_INVERTIDA(pad),
          valorSanoDiodo: '---',
          valorActualDiodo: '---',
          valorSanoVoltio: '---',
          valorActualVoltio: '---',
          valorSanoUa: '---',
          valorActualUa: '---',
          valorSanoOhmio: '---',
          valorActualOhmio: '---'
        };
      }

      // Red propia y mismo tipo: se conserva el final del nombre (U?1_A1 pasa a U1401_A1)
      if (tipoDetectado === comp.tipo && pad.netName?.startsWith(`${oldNombre}_`)) {
        return { ...pad, netName: nombreLimpio + pad.netName.slice(oldNombre.length) };
      }

      // Si el pin tenía el formato NombreAnterior_P1 o NombreAnterior_P2 o similar, o estaba sin nombre
      if (!pad.netName || pad.netName === `${oldNombre}_P${pad.id}` || pad.netName.startsWith(`${oldNombre}_`) || pad.netName === '---') {
        const sufijoPad = (tipoDetectado === 'Diodo')
          ? (pad.id === '1' ? 'A' : 'K')
          : `P${pad.id}`;
        return {
          ...pad,
          netName: `${nombreLimpio}_${sufijoPad}`
        };
      }

      if (pad.netName === oldNombre) return { ...pad, netName: nombreLimpio };
      return pad;
    });

    aplicarPiezaRenombrada(comp, { ...comp, nombre: nombreLimpio, tipo: tipoDetectado, pads: padsActualizados });
  };

  // Invertir Pines (1 ↔ 2)
  const invertirPinesComponente = (compId) => {
    guardarSnapshotHistorial();
    setComponentes(prev => prev.map(comp => {
      if (comp.id !== compId) return comp;
      const pad1 = comp.pads.find(p => p.id === '1');
      const pad2 = comp.pads.find(p => p.id === '2');
      if (!pad1 || !pad2) return comp;

      const nuevoPad1 = {
        ...pad1,
        netName: pad2.netName,
        tipo: pad2.tipo,
        ...(pad1.valorSanoDiodoInv || pad2.valorSanoDiodoInv ? { valorSanoDiodoInv: pad2.valorSanoDiodoInv || '---' } : {}),
        ...(pad1.valorActualDiodoInv || pad2.valorActualDiodoInv ? { valorActualDiodoInv: pad2.valorActualDiodoInv || '---' } : {}),
        valorSanoDiodo: pad2.valorSanoDiodo,
        valorSanoVoltio: pad2.valorSanoVoltio,
        valorSanoUa: pad2.valorSanoUa,
        valorSanoOhmio: pad2.valorSanoOhmio,
        valorActualDiodo: pad2.valorActualDiodo,
        valorActualVoltio: pad2.valorActualVoltio,
        valorActualUa: pad2.valorActualUa,
        valorActualOhmio: pad2.valorActualOhmio
      };

      const nuevoPad2 = {
        ...pad2,
        netName: pad1.netName,
        tipo: pad1.tipo,
        ...(pad1.valorSanoDiodoInv || pad2.valorSanoDiodoInv ? { valorSanoDiodoInv: pad1.valorSanoDiodoInv || '---' } : {}),
        ...(pad1.valorActualDiodoInv || pad2.valorActualDiodoInv ? { valorActualDiodoInv: pad1.valorActualDiodoInv || '---' } : {}),
        valorSanoDiodo: pad1.valorSanoDiodo,
        valorSanoVoltio: pad1.valorSanoVoltio,
        valorSanoUa: pad1.valorSanoUa,
        valorSanoOhmio: pad1.valorSanoOhmio,
        valorActualDiodo: pad1.valorActualDiodo,
        valorActualVoltio: pad1.valorActualVoltio,
        valorActualUa: pad1.valorActualUa,
        valorActualOhmio: pad1.valorActualOhmio
      };

      return {
        ...comp,
        pads: [nuevoPad1, nuevoPad2]
      };
    }));
  };

  // Rotar Componente (90°)
  const rotarComponente = (id) => {
    guardarSnapshotHistorial();
    const rotEsquinaCW = { TL: 'TR', TR: 'BR', BR: 'BL', BL: 'TL' };
    setComponentes(prev => prev.map(comp => {
      if (comp.id !== id) return comp;
      const newW = comp.h;
      const newH = comp.w;
      const tieneGuia = Boolean(comp.esquinaGuia || comp.tipo === 'IC');
      const newPads = comp.pads.map(p => (
        tieneGuia
          ? {
              ...p,
              x_rel: Number((comp.h - (p.y_rel + p.h)).toFixed(1)),
              y_rel: p.x_rel,
              w: p.h,
              h: p.w
            }
          : {
              ...p,
              x_rel: p.y_rel,
              y_rel: p.x_rel,
              w: p.h,
              h: p.w
            }
      ));
      const nuevaEsquina = comp.esquinaGuia ? (rotEsquinaCW[comp.esquinaGuia] || 'TL') : undefined;
      const nuevoBgaConfig = comp.bgaConfig
        ? {
            ...comp.bgaConfig,
            filas: comp.bgaConfig.cols,
            cols: comp.bgaConfig.filas,
            margenX: comp.bgaConfig.margenY,
            margenY: comp.bgaConfig.margenX
          }
        : undefined;
      return {
        ...comp,
        w: newW,
        h: newH,
        ...(nuevaEsquina ? { esquinaGuia: nuevaEsquina } : {}),
        ...(nuevoBgaConfig ? { bgaConfig: nuevoBgaConfig } : {}),
        pads: newPads
      };
    }));
  };

  // Cambiar Conexión de Componente: En Serie (Paso de señal) vs A Tierra (GND Paralelo)
  const cambiarConexionComponente = (compId, modo) => {
    guardarSnapshotHistorial();
    setComponentes(prev => prev.map(comp => {
      if (comp.id !== compId) return comp;
      const pad1 = comp.pads.find(p => p.id === '1');
      const pad2 = comp.pads.find(p => p.id === '2');
      if (!pad1 || !pad2) return comp;

      const nuevosPads = comp.pads.map(p => {
        if (p.id !== '2') return p;
        if (modo === 'serie') {
          const sufijo = comp.tipo === 'Diodo' ? 'K' : 'P2';
          return {
            ...p,
            tipo: 'DATA',
            netName: `${comp.nombre}_${sufijo}`,
            ...SIN_INVERTIDA(p),
            valorSanoDiodo: '---',
            valorActualDiodo: '---',
            valorSanoVoltio: '---',
            valorActualVoltio: '---',
            valorSanoUa: '---',
            valorActualUa: '---',
            valorSanoOhmio: '---',
            valorActualOhmio: '---'
          };
        } else {
          return {
            ...p,
            tipo: 'GND',
            netName: 'GND',
            ...SIN_INVERTIDA(p),
            valorSanoDiodo: '0.000',
            valorActualDiodo: '0.000',
            valorSanoVoltio: '0.000',
            valorActualVoltio: '0.000',
            valorSanoUa: '0',
            valorActualUa: '0',
            valorSanoOhmio: '0',
            valorActualOhmio: '0'
          };
        }
      });

      return {
        ...comp,
        pads: nuevosPads
      };
    }));
  };

  // Centrar en Componente
  // Con padId se queda en ese pad; sin él, se toma la pieza entera
  const centrarEnComponente = (comp, padId = null) => {
    if (otraPlaca?.componentes.includes(comp)) {
      irAPlaca(otraPlaca.clave, comp.cara || 'A');
    } else if (comp.cara && comp.cara !== caraPlaca) {
      setCaraPlaca(comp.cara);
    }
    setSelectedCompId(comp.id);
    setSelectedPadId(padId ?? '1');
    setPiezaEntera(padId === null ? comp.id : null);
    if (!esModoVista) setSidebarAbierto(true);
    setMostrarResultadosBusqueda(false);
    setBusqueda('');

    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cw = rect.width || 800;
    const ch = rect.height || 600;
    // Una pieza grande (procesador, PMIC) se acerca solo hasta que cabe entera
    const cabe = Math.min((cw * 0.7) / Math.max(1, comp.w), (ch * 0.7) / Math.max(1, comp.h));
    const targetZoom = Math.min(cabe, Math.max(1.8, zoomRef.current));
    setZoom(targetZoom);
    const centroX = comp.x + comp.w / 2;
    // Al pasar a otra placa, el espejo gira sobre el ancho de esa
    const ancho = (otraPlaca?.componentes.includes(comp) && otraPlaca.ancho) || placaSize.w;
    setPosicion({
      x: cw / 2 - (espejoActivo ? ancho - centroX : centroX) * targetZoom,
      y: ch / 2 - (comp.y + comp.h / 2) * targetZoom
    });
  };

  // La posición de la ficha la lleva TooltipPad por su cuenta; aquí solo cambia el pad señalado
  const mostrarTooltipPad = (e, comp, pad) => {
    if (!esModoVista || isPanning) return;
    cursorTooltipRef.current = { x: e.clientX, y: e.clientY };
    setHoveredComp({ comp, pad });
  };

  // Manejo de Net Names dinámicos por categorías
  const agregarNetNamePersonalizado = (nuevo, categoria = null) => {
    if (!nuevo || !nuevo.trim()) return;
    const limpio = nuevo.trim().toUpperCase().replace(/\s+/g, '_');
    const catFinal = (categoria && categoria !== 'todas') ? categoria : (deducirCategoriaDeNet(limpio) || 'custom');

    if (!netNamesCustom.includes(limpio)) {
      setNetNamesCustom(prev => [...prev, limpio]);
    }

    // Persistir asociación permanente en localStorage para que cualquier pad la reconozca
    if (typeof window !== 'undefined') {
      try {
        const guardado = localStorage.getItem('catalogo_redes_personalizadas');
        const catalogo = guardado ? JSON.parse(guardado) : {};
        if (!catalogo[catFinal]) catalogo[catFinal] = [];
        if (!catalogo[catFinal].includes(limpio)) {
          catalogo[catFinal].push(limpio);
        }
        localStorage.setItem('catalogo_redes_personalizadas', JSON.stringify(catalogo));
      } catch (e) { }
    }

    if (selectedPadId) {
      actualizarPropiedadPad(selectedPadId, 'netName', limpio, catFinal);
    }

    // Sincronizar inmediatamente en todos los pads de la placa que compartan este netName
    setComponentes(prev => prev.map(comp => ({
      ...comp,
      pads: comp.pads.map(p => {
        if (p.netName && p.netName.toUpperCase() === limpio) {
          return {
            ...p,
            categoria: catFinal,
            tipo: catFinal
          };
        }
        return p;
      })
    })));

    setNuevoNetInput('');
  };

  const eliminarNetNamePersonalizado = (nombreABorrar) => {
    if (window.confirm(`¿Eliminar "${nombreABorrar}" de la lista sugerida de Net Names?`)) {
      setNetNamesCustom(prev => prev.filter(n => n !== nombreABorrar));
    }
  };

  // Al escribir se sugieren primero los nombres de esta placa
  const nombresPlaca = useMemo(() => (puedeEditarMapa ? lineasDePlaca(componentes) : []), [puedeEditarMapa, componentes]);
  const sugerenciasDeLinea = useMemo(() => (
    <datalist id="netname-sugerencias-main">
      {[...new Set([...nombresPlaca, ...netNamesCustom])].map(n => <option key={n} value={n} />)}
    </datalist>
  ), [nombresPlaca, netNamesCustom]);

  const netsParaMostrar = useMemo(() => {
    let catalogoDinamico = {};
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('catalogo_redes_personalizadas');
        if (saved) catalogoDinamico = JSON.parse(saved);
      } catch (e) { }
    }

    if (categoriaNetFiltro === 'todas') {
      const dinamicas = Object.values(catalogoDinamico).flat();
      return Array.from(new Set([...NET_NAMES_BASE, ...netNamesCustom, ...dinamicas]));
    }

    const baseItems = CATEGORIAS_NETS[categoriaNetFiltro]?.items || [];
    const dynItems = catalogoDinamico[categoriaNetFiltro] || [];
    const netsCoincidentes = netNamesCustom.filter(n => deducirCategoriaDeNet(n) === categoriaNetFiltro);

    return Array.from(new Set([...baseItems, ...dynItems, ...netsCoincidentes]));
  }, [categoriaNetFiltro, netNamesCustom]);

  // ¿La perilla del multímetro está en la escala del visor?
  const perillaCoincide = lecturaCoincide(activeScale, unidadLectura, modoLectura);
  const escalaDetectadaDial = perillaCoincide ? null : escalaDeLectura(unidadLectura, modoLectura);
  const dialMismatch = perillaCoincide
    ? null
    : `Multímetro en ${ESCALAS_CONFIG.find(e => e.id === escalaDetectadaDial)?.label.trim() || unidadLectura}`;

  // Cambiar escala activa
  const seleccionarEscala = (nuevaEscala) => {
    setActiveScale(nuevaEscala);
    if (onCambiarEscala) onCambiarEscala(nuevaEscala);
  };

  // --- Selección múltiple (Ctrl + clic, Ctrl + arrastrar en el fondo) ---
  const seleccionPosible = puedeEditarMapa && tool === 'select' && !modoMedicionGuiada &&
    !modoFusionPadOrigen && !modoConectarPistas && !pinFpcActivoParaVincular;
  // Se descarta al cambiar de herramienta o de modo, o al seleccionar una pieza por otra vía (buscador, lista)
  if (seleccionGuardada.length > 0 && (!seleccionPosible || selectedCompId)) setSeleccionMultiple([]);
  const seleccionMultiple = useMemo(
    () => (seleccionPosible && seleccionGuardada.length > 0 ? depurarSeleccion(seleccionGuardada, componentesVisibles) : []),
    [seleccionPosible, seleccionGuardada, componentesVisibles]
  );

  const limpiarGrupo = () => {
    setSeleccionMultiple([]);
    setClonesPorColocar(null);
    setConfirmarEliminarGrupo(false);
  };

  // El grupo parte de la pieza que ya estuviera seleccionada
  const grupoBase = (padExacto = false) => {
    if (seleccionMultiple.length > 0) return seleccionMultiple;
    const actual = componentesVisibles.find(c => c.id === selectedCompId);
    if (!actual) return [];
    return [padExacto && selectedPadId !== null ? elementoDePad(actual, selectedPadId) : elementoDeClic(actual, selectedPadId)];
  };
  const fijarGrupo = (nuevo) => {
    setSeleccionMultiple(nuevo);
    setClonesPorColocar(null);
    setConfirmarEliminarGrupo(false);
    setSelectedCompId(null);
    setSelectedPadId(null);
  };

  const alternarEnGrupo = (e, comp) => {
    const nodoPad = e.target.closest('[data-pad-id]');
    const pad = nodoPad ? comp.pads.find(p => String(p.id) === nodoPad.getAttribute('data-pad-id')) : null;
    // Con Shift se toma el pad exacto en cualquier pieza, para asignarle una línea
    if (e.shiftKey && pad) fijarGrupo(alternarPad(grupoBase(true), elementoDePad(comp, pad.id)));
    else fijarGrupo(alternarElemento(grupoBase(), elementoDeClic(comp, pad ? pad.id : null)));
  };

  const moverRecuadro = (e) => {
    const gesto = recuadroRef.current;
    if (!(e.buttons & 1)) {
      terminarRecuadro(true);
      return;
    }
    const nodo = recuadroNodoRef.current;
    if (!nodo) return;
    if (!gesto.rect && Math.hypot(e.clientX - gesto.clientX, e.clientY - gesto.clientY) < UMBRAL_ARRASTRE_PX) return;
    const c = getCanvasCoords(e);
    gesto.rect = {
      x: Math.min(gesto.inicio.x, c.x),
      y: Math.min(gesto.inicio.y, c.y),
      w: Math.abs(c.x - gesto.inicio.x),
      h: Math.abs(c.y - gesto.inicio.y)
    };
    nodo.setAttribute('x', gesto.rect.x);
    nodo.setAttribute('y', gesto.rect.y);
    nodo.setAttribute('width', gesto.rect.w);
    nodo.setAttribute('height', gesto.rect.h);
    nodo.style.display = '';
  };

  const terminarRecuadro = (cancelar = false) => {
    const gesto = recuadroRef.current;
    recuadroRef.current = null;
    if (recuadroNodoRef.current) recuadroNodoRef.current.style.display = 'none';
    if (!gesto?.rect || cancelar) return;
    const dentro = (gesto.soloPads ? padsEnRecuadro : elementosEnRecuadro)(componentesVisibles, gesto.rect);
    if (dentro.length > 0) fijarGrupo(sumarElementos(grupoBase(gesto.soloPads), dentro));
  };

  const iniciarClonadoGrupo = (conMismaRed) => {
    if (seleccionMultiple.length === 0) return;
    setConfirmarEliminarGrupo(false);
    setClonesPorColocar({ conMismaRed, cursor: lastMouseCanvasPosRef.current });
  };

  const colocarClonesGrupo = (dx, dy) => {
    if (!clonesPorColocar || seleccionMultiple.length === 0) return;
    const res = clonarSeleccion({
      componentes,
      seleccion: seleccionMultiple,
      modelo: componentesModelo(),
      abreviaturas: TIPO_ABREVIATURAS,
      dx,
      dy,
      conMismaRed: clonesPorColocar.conMismaRed
    });
    guardarSnapshotHistorial();
    setComponentes(res.componentes);
    setSeleccionMultiple(res.seleccion);
    setUltimoDesplazamiento({ dx, dy });
    setClonesPorColocar(null);
  };

  const eliminarGrupo = () => {
    const claves = new Set(seleccionMultiple.flatMap(s => {
      const comp = componentes.find(c => c.id === s.compId);
      return comp.pads.filter(p => s.padId === null || p.id === s.padId).map(p => crearPadKey(comp.id, p.id));
    }));
    guardarSnapshotHistorial();
    setComponentes(prev => eliminarSeleccion(prev, seleccionMultiple));
    setRutasRedes(prev => repararRutasTrasEliminarPads(prev, claves));
    limpiarGrupo();
  };

  // Una línea para todos los pads elegidos, en un solo paso de Ctrl + Z
  const destinoLinea = useMemo(() => padsParaLinea(componentesVisibles, seleccionMultiple), [componentesVisibles, seleccionMultiple]);
  const asignarLineaAGrupo = (red, categoria = null, destino = destinoLinea) => {
    const { pads, dudosas } = destino;
    const norm = normalizarNetName(red);
    if (!norm) return;
    const pendientes = dudosas.length === 0 ? '' : ` Sin asignar: ${dudosas.slice(0, 4).join(', ')}${dudosas.length > 4 ? ` y ${dudosas.length - 4} más` : ''}. Elige su pad con Ctrl + Shift + clic.`;
    if (pads.length === 0) {
      setAvisoHudInline({ tipo: 'aviso', texto: `No se asignó ${norm}.${pendientes}` });
      return;
    }
    const cat = categoria || deducirCategoriaDeNet(norm);
    const res = asignarLinea(componentes, pads, norm, cat);
    guardarSnapshotHistorial();
    edicionMapaRealizadaRef.current = true;
    setComponentes(res.componentes);
    setRutasRedes(prev => pads.reduce((rutas, { comp, pad }) => autoConectarPadEnRedManual(rutas, componentes, comp, pad, norm), prev));
    setUltimaLinea(norm);
    limpiarGrupo();
    // Queda elegido un pad de la línea: se ve resaltada entera y se puede seguir sumando
    setSelectedCompId(pads[0].comp.id);
    setSelectedPadId(pads[0].pad.id);
    const cambiados = res.cambiados > 0 ? ` ${res.cambiados} ${res.cambiados === 1 ? 'tenía' : 'tenían'} otra línea.` : '';
    setAvisoHudInline({ tipo: dudosas.length > 0 ? 'aviso' : 'exito', texto: `${norm} asignada a ${pads.length} ${pads.length === 1 ? 'pad' : 'pads'}.${cambiados}${pendientes}` });
  };

  const aplicarLineasLeidas = (asignaciones) => {
    guardarSnapshotHistorial();
    edicionMapaRealizadaRef.current = true;
    setComponentes(prev => aplicarAsignaciones(prev, asignaciones, deducirCategoriaDeNet));
  };
  const confirmarPendientes = (redes) => {
    setModalLineasEsquema(false);
    limpiarGrupo();
    setTool('select');
    setPorConfirmar({ clave: claveActiva, redes });
  };
  // Líneas leídas del esquema: todas en un solo paso de Ctrl + Z
  const asignarLineasDeEsquema = ({ componentes: conLineas, asignaciones, pendientes, resumen, redes }) => {
    setModalLineasEsquema(false);
    guardarSnapshotHistorial();
    edicionMapaRealizadaRef.current = true;
    setComponentes(conLineas);
    if (pendientes.length > 0) confirmarPendientes(redes);
    const partes = [`${asignaciones.length} pads con línea`];
    if (resumen.bolas > 0) partes.push(`${resumen.bolas} bolas en ${resumen.chips} ${resumen.chips === 1 ? 'chip' : 'chips'}`);
    if (resumen.numeradas.length > 0) partes.push(`${resumen.numeradas.length} piezas con los números de pin del esquema`);
    setAvisoHudInline({ tipo: 'exito', texto: `${partes.join(', ')}. Si no te convence, Ctrl + Z lo deshace todo.` });
  };

  const grupoSoloLinea = tienePadsSueltos(componentesVisibles, seleccionMultiple);
  const nada = () => {};
  useEffect(() => {
    accionesGrupoRef.current = seleccionMultiple.length > 0
      ? {
        clonar: grupoSoloLinea ? nada : iniciarClonadoGrupo,
        pedirEliminar: grupoSoloLinea ? nada : () => setConfirmarEliminarGrupo(true),
        elegirLinea: () => botonLineaRef.current?.click(),
        limpiar: limpiarGrupo
      }
      : null;
  });

  // Eventos del Mouse
  // Arrastre de piezas y pads. Con Alt sobre un pad se mueve solo ese pad.
  const iniciarArrastre = (e, comp) => {
    const nodoPad = e.target.closest('[data-pad-id]');
    const pad = nodoPad ? comp.pads.find(p => String(p.id) === nodoPad.getAttribute('data-pad-id')) : null;
    if (pad) setSelectedPadId(pad.id);
    const soloPad = Boolean(pad && e.altKey && comp.pads.length > 1);
    if (e.altKey) e.preventDefault();
    arrastreRef.current = {
      compId: comp.id,
      padId: soloPad ? pad.id : null,
      nodos: [soloPad ? nodoPad : e.currentTarget],
      inicio: null,
      clientX: e.clientX,
      clientY: e.clientY,
      dx: 0,
      dy: 0,
      activo: false
    };
  };

  // Arrastrar cualquier elemento de la selección múltiple mueve el grupo entero
  const iniciarArrastreGrupo = (e, comp) => {
    const nodoPad = e.target.closest('[data-pad-id]');
    const pad = nodoPad ? comp.pads.find(p => String(p.id) === nodoPad.getAttribute('data-pad-id')) : null;
    const nodos = seleccionMultiple.map(s => {
      const pieza = svgRef.current?.querySelector(`[data-comp-id="${CSS.escape(s.compId)}"]`);
      return s.padId === null ? pieza : pieza?.querySelector(`[data-pad-id="${CSS.escape(String(s.padId))}"]`);
    });
    arrastreRef.current = {
      compId: comp.id,
      padClic: pad ? pad.id : comp.pads[0]?.id,
      grupo: seleccionMultiple,
      nodos: [...nodos, marcosGrupoRef.current].filter(Boolean),
      inicio: null,
      clientX: e.clientX,
      clientY: e.clientY,
      dx: 0,
      dy: 0,
      activo: false
    };
  };

  const moverArrastre = (e) => {
    const gesto = arrastreRef.current;
    if (!(e.buttons & 1)) { // el botón se soltó fuera de la ventana
      terminarArrastre();
      return;
    }
    if (!gesto.activo) {
      if (Math.hypot(e.clientX - gesto.clientX, e.clientY - gesto.clientY) < UMBRAL_ARRASTRE_PX) return;
      gesto.activo = true;
      // Al seleccionar puede aparecer una barra que desplaza la placa: se mide aquí, no al pulsar
      gesto.inicio = getCanvasCoords(gesto);
      setIsDraggingComp(true);
      setDragCompId(gesto.compId);
    }
    const coords = getCanvasCoords(e);
    // Con la vista ampliada, un punto entero de la foto es un salto visible
    const paso = zoomRef.current >= 2 ? 10 : 1;
    gesto.dx = Math.round((coords.x - gesto.inicio.x) * paso) / paso;
    gesto.dy = Math.round((coords.y - gesto.inicio.y) * paso) / paso;
    if (gesto.grupo && e.shiftKey) { // Shift: recto en horizontal o vertical
      if (Math.abs(gesto.dx) >= Math.abs(gesto.dy)) gesto.dy = 0;
      else gesto.dx = 0;
    }
    gesto.nodos.forEach(nodo => nodo.setAttribute('transform', `translate(${gesto.dx} ${gesto.dy})`));
  };

  const terminarArrastre = (cancelar = false) => {
    const gesto = arrastreRef.current;
    if (!gesto) return;
    arrastreRef.current = null;
    gesto.nodos.forEach(nodo => nodo.removeAttribute('transform'));
    if (!gesto.activo) {
      if (gesto.grupo && !cancelar) { // clic normal sobre el grupo: queda solo esa pieza
        limpiarGrupo();
        setSelectedCompId(gesto.compId);
        setSelectedPadId(gesto.padClic);
      }
      return;
    }
    omitirClicPadRef.current = Boolean(gesto.grupo);
    setIsDraggingComp(false);
    setDragCompId(null);
    if (cancelar || (!gesto.dx && !gesto.dy)) return;
    guardarSnapshotHistorial();
    if (gesto.grupo) {
      setComponentes(prev => moverSeleccion(prev, gesto.grupo, gesto.dx, gesto.dy));
      return;
    }
    setComponentes(prev => prev.map(c => {
      if (c.id !== gesto.compId) return c;
      return gesto.padId !== null ? moverPad(c, gesto.padId, gesto.dx, gesto.dy) : moverComponente(c, gesto.dx, gesto.dy);
    }));
  };

  // Ajuste fino con teclado. Devuelve false si no hay nada que mover, y la tecla conserva su uso normal.
  const moverConTeclado = (dx, dy, soloPad) => {
    if (!puedeEditarMapa || modoMedicionGuiada || tool !== 'select' || arrastreRef.current || !svgRef.current) return false;
    if (grupoSoloLinea) return false;
    if (seleccionMultiple.length > 0) {
      const claveGrupo = JSON.stringify(seleccionMultiple);
      if (ajusteTecladoRef.current?.clave !== claveGrupo || Date.now() - ajusteTecladoRef.current.t > 1000) guardarSnapshotHistorial();
      ajusteTecladoRef.current = { clave: claveGrupo, t: Date.now() };
      setComponentes(prev => moverSeleccion(prev, seleccionMultiple, dx, dy));
      return true;
    }
    const comp = componentes.find(c => c.id === selectedCompId);
    if (!comp) return false;
    const padId = soloPad && comp.pads.length > 1 ? selectedPadId : null;
    if (padId !== null && !comp.pads.some(p => p.id === padId)) return false;
    const clave = `${comp.id}|${padId ?? ''}`;
    const ahora = Date.now();
    const anterior = ajusteTecladoRef.current;
    if (!anterior || anterior.clave !== clave || ahora - anterior.t > 1000) guardarSnapshotHistorial();
    ajusteTecladoRef.current = { clave, t: ahora };
    setComponentes(prev => prev.map(c => {
      if (c.id !== comp.id) return c;
      return padId !== null ? moverPad(c, padId, dx, dy) : moverComponente(c, dx, dy);
    }));
    return true;
  };
  useEffect(() => {
    moverConTecladoRef.current = moverConTeclado;
    cancelarArrastreRef.current = () => {
      terminarArrastre(true);
      terminarRecuadro(true);
    };
  });

  const handleMouseDown = (e) => {
    if (e.target.closest('.interactive-handle')) return;
    const coords = getCanvasCoords(e);

    if (tool === 'pan' || e.button === 1 || e.button === 2 || (esModoVista && e.button === 0)) {
      e.preventDefault();
      panDownPosRef.current = { x: e.clientX, y: e.clientY, button: e.button };
      setIsPanning(true);
      setPanStart({ x: e.clientX - posicionRef.current.x, y: e.clientY - posicionRef.current.y });
      return;
    }

    if (tool === 'drawOutline' && e.button === 0) {
      e.preventDefault();
      const prevPt = outlineTemp.length > 0 ? outlineTemp[outlineTemp.length - 1] : null;
      let pt = { x: Math.round(coords.x), y: Math.round(coords.y) };
      if ((e.shiftKey || isShiftDown) && prevPt) {
        const dx = coords.x - prevPt.x;
        const dy = coords.y - prevPt.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= 1) {
          const angSnap = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
          pt = {
            x: Math.round(prevPt.x + Math.cos(angSnap) * dist),
            y: Math.round(prevPt.y + Math.sin(angSnap) * dist)
          };
        }
      }
      if (outlineTemp.length >= 3) {
        const p0 = outlineTemp[0];
        if (Math.hypot(pt.x - p0.x, pt.y - p0.y) <= Math.max(10, 14 / zoomRef.current)) {
          cerrarContornoPcb();
          return;
        }
      }
      setOutlineTemp(prev => [...prev, pt]);
      return;
    }

    if (tool === 'drawSMD') {
      e.preventDefault();
      // Modo Sello SMD en 1 Clic (para Capacitor, Resistencia, Bobina y Diodo)
      if (modoSelloSmd && esTipoSelloSmd(tipoDrawing) && e.button === 0) {
        const nuevoComp = construirComponenteSelloSMD({
          xCentro: coords.x,
          yCentro: coords.y,
          tipo: tipoDrawing,
          cara: caraPlaca,
          preset: selloPreset,
          escala: selloEscala,
          dimsCustom: selloDimsCustom,
          rotado90: selloRotado90,
          componentesExistentes: componentesModelo(),
          tipoAbreviaturas: TIPO_ABREVIATURAS
        });
        guardarSnapshotHistorial();
        setComponentes(prev => [...prev, nuevoComp]);
        setSelectedCompId(nuevoComp.id);
        setSelectedPadId('1');
        playBeep();
        if (!dibujoContinuo) {
          setTool('select');
          if (selloGhostGroupRef.current) selloGhostGroupRef.current.style.display = 'none';
        }
        return;
      }
      if (drawingStep === 0) {
        setDrawingStep(1);
        setStartPoint({ x: coords.x, y: coords.y });
        setPad1Temp({ x: coords.x, y: coords.y, w: 0, h: 0 });
      } else if (drawingStep === 2) {
        confirmComponentCreation();
      }
      return;
    }

    if (seleccionPosible && e.button === 0 && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      recuadroRef.current = { inicio: coords, clientX: e.clientX, clientY: e.clientY, rect: null, soloPads: e.shiftKey };
      return;
    }

    if (tool === 'select') {
      if (seleccionMultiple.length > 0) limpiarGrupo();
      // Clic en área vacía/fondo de la placa: desmarcar componente y pin seleccionado solo si no estamos en medición guiada ni estampado
      if (!modoMedicionGuiada && !pinFpcActivoParaVincular) {
        setSelectedCompId(null);
        setSelectedPadId(null);
      }
    }
  };

  const transformarPlaca = (pos, z = zoom) => (
    `translate(${pos.x}, ${pos.y}) scale(${z})${espejoActivo ? ` translate(${placaSize.w}, 0) scale(-1, 1)` : ''}`
  );
  const terminarPan = () => {
    setIsPanning(false);
    const { x, y } = posicionRef.current;
    if (x !== posicion.x || y !== posicion.y) setPosicion({ x, y });
  };

  const handleMouseMove = (e) => {
    const coords = getCanvasCoords(e);
    lastMouseCanvasPosRef.current = { x: coords.x, y: coords.y };
    if (statusCoordsRef.current) {
      statusCoordsRef.current.textContent = `x ${coords.x.toFixed(1)} · y ${coords.y.toFixed(1)}`;
    }
    if (tool === 'drawOutline') {
      const prevPt = outlineTemp.length > 0 ? outlineTemp[outlineTemp.length - 1] : null;
      if ((e.shiftKey || isShiftDown) && prevPt) {
        const dx = coords.x - prevPt.x;
        const dy = coords.y - prevPt.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= 1) {
          const angSnap = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
          setOutlineCursor({
            x: Math.round(prevPt.x + Math.cos(angSnap) * dist),
            y: Math.round(prevPt.y + Math.sin(angSnap) * dist)
          });
        } else {
          setOutlineCursor({ x: Math.round(coords.x), y: Math.round(coords.y) });
        }
      } else {
        setOutlineCursor({ x: Math.round(coords.x), y: Math.round(coords.y) });
      }
    }
    if (selloGhostGroupRef.current) {
      if (tool === 'drawSMD' && modoSelloSmd && esTipoSelloSmd(tipoDrawing) && !isPanning) {
        selloGhostGroupRef.current.setAttribute('transform', `translate(${redondear2(coords.x)}, ${redondear2(coords.y)})`);
        selloGhostGroupRef.current.style.display = '';
      } else {
        selloGhostGroupRef.current.style.display = 'none';
      }
    }

    if (isPanning) {
      // Al arrastrar la vista se mueve solo el dibujo, sin volver a calcular todas las piezas; se confirma al soltar
      const antes = posicionRef.current;
      const pos = { x: e.clientX - panStart.x, y: e.clientY - panStart.y };
      posicionRef.current = pos;
      grupoPlacaRef.current?.setAttribute('transform', transformarPlaca(pos, zoomRef.current));
      if (pildoraRedRef.current) {
        const { style } = pildoraRedRef.current;
        style.left = `${parseFloat(style.left) + pos.x - antes.x}px`;
        style.top = `${parseFloat(style.top) + pos.y - antes.y}px`;
      }
      return;
    }

    if (arrastreRef.current) {
      moverArrastre(e);
      return;
    }

    if (recuadroRef.current) {
      moverRecuadro(e);
      return;
    }

    if (isResizingComp && resizeCompId && resizeInitialComp) {
      const currentCoords = getCanvasCoords(e);
      const deltaX = currentCoords.x - resizeStartCoords.x;
      const deltaY = currentCoords.y - resizeStartCoords.y;

      const minW = Math.min(12, resizeInitialComp.w, 8 / zoomRef.current);
      const minH = Math.min(12, resizeInitialComp.h, 8 / zoomRef.current);
      let newW = redondear2(Math.max(minW, resizeInitialComp.w + deltaX));
      let newH = redondear2(Math.max(minH, resizeInitialComp.h + deltaY));
      if (resizeInitialComp.tipo === 'TestPoint' && !e.shiftKey) { // redondo, igual que al dibujarlo
        newW = Math.max(newW, newH);
        newH = newW;
      }

      // Si el usuario mantiene Ctrl: escala proporcional 1:1 (uniforme)
      if (e.ctrlKey) {
        const ratio = Math.max(newW / resizeInitialComp.w, newH / resizeInitialComp.h);
        newW = redondear2(resizeInitialComp.w * ratio);
        newH = redondear2(resizeInitialComp.h * ratio);
      }

      const compRedimensionado = componentes.find(c => c.id === resizeCompId);
      if (!compRedimensionado || (compRedimensionado.w === newW && compRedimensionado.h === newH)) return;
      guardarSnapshotUnaVez(snapshotGestoTomadoRef);

      const factorX = newW / resizeInitialComp.w;
      const factorY = newH / resizeInitialComp.h;

      if (resizeInitialComp.bgaConfig) {
        const recalc = recalcularPosicionPadsIC({
          ...resizeInitialComp,
          w: newW,
          h: newH
        });
        setComponentes(prev => prev.map(c => {
          if (c.id !== resizeCompId) return c;
          return {
            ...c,
            w: newW,
            h: newH,
            pads: recalc.pads
          };
        }));
        return;
      }

      const nuevosPads = resizeInitialComp.pads.map(p => ({
        ...p,
        x_rel: redondear2(p.x_rel * factorX),
        y_rel: redondear2(p.y_rel * factorY),
        w: redondear2(p.w * factorX),
        h: redondear2(p.h * factorY)
      }));

      setComponentes(prev => prev.map(c => {
        if (c.id !== resizeCompId) return c;
        return {
          ...c,
          w: newW,
          h: newH,
          pads: nuevosPads
        };
      }));
      return;
    }

    if (tool === 'drawSMD' && drawingStep === 1) {
      // El test point sale redondo; con Shift se deja ovalado
      setPad1Temp(recuadroDibujo(startPoint, coords, tipoDrawing === 'TestPoint' && !e.shiftKey));
      return;
    }

    if (tool === 'drawSMD' && drawingStep === 2 && pad1Temp) {
      const p1CenterX = pad1Temp.x + pad1Temp.w / 2;
      const p1CenterY = pad1Temp.y + pad1Temp.h / 2;

      let targetCenterX = coords.x;
      let targetCenterY = coords.y;

      const dx = coords.x - p1CenterX;
      const dy = coords.y - p1CenterY;

      const shouldLock = e.shiftKey || e.ctrlKey || isShiftDown;
      let lockedAxis = null;

      if (shouldLock) {
        if (Math.abs(dx) >= Math.abs(dy)) {
          targetCenterY = p1CenterY;
          lockedAxis = 'H';
        } else {
          targetCenterX = p1CenterX;
          lockedAxis = 'V';
        }
      }

      const x = redondear2(targetCenterX - pad1Temp.w / 2);
      const y = redondear2(targetCenterY - pad1Temp.h / 2);
      setPad2Temp({ x, y, w: pad1Temp.w, h: pad1Temp.h, lockedAxis });
      return;
    }

    if (isMatrixDragging && selectedCompId) {
      const compPiloto = componentes.find(c => c.id === selectedCompId);
      if (!compPiloto) return;

      const deltaX = coords.x - matrixStartPos.x;
      const deltaY = coords.y - matrixStartPos.y;

      let lockedDeltaX = deltaX;
      let lockedDeltaY = deltaY;

      // Si el usuario mantiene Ctrl: escala uniforme diagonal 1:1
      if (e.ctrlKey) {
        const mayor = Math.max(Math.abs(deltaX), Math.abs(deltaY));
        lockedDeltaX = Math.sign(deltaX || 1) * mayor;
        lockedDeltaY = Math.sign(deltaY || 1) * mayor;
      }

      const rows = parseInt(matrizRows) || 1;
      const cols = parseInt(matrizCols) || 1;

      const stepX = cols > 1 ? lockedDeltaX / (cols - 1) : 0;
      const stepY = rows > 1 ? lockedDeltaY / (rows - 1) : 0;

      const previews = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (r === 0 && c === 0) continue;
          previews.push({
            id: `clone_temp_${r}_${c}`,
            nombrePiloto: compPiloto.nombre,
            tipo: compPiloto.tipo,
            x: compPiloto.x + c * stepX,
            y: compPiloto.y + r * stepY,
            w: compPiloto.w,
            h: compPiloto.h,
            pads: compPiloto.pads.map(p => ({ ...p }))
          });
        }
      }
      setMatrixClonesPreview(previews);
    }
  };

  const handleMouseUp = (e) => {
    if (isPanning) {
      terminarPan();
      if (esModoVista && panDownPosRef.current && panDownPosRef.current.button === 0 && e) {
        const dist = Math.hypot(e.clientX - panDownPosRef.current.x, e.clientY - panDownPosRef.current.y);
        if (dist < 4) {
          setSelectedCompId(null);
          setSelectedPadId(null);
        }
      }
      panDownPosRef.current = null;
      return;
    }

    if (isResizingComp) {
      setIsResizingComp(false);
      setResizeCompId(null);
      setResizeInitialComp(null);
      return;
    }

    if (arrastreRef.current) {
      terminarArrastre();
      return;
    }

    if (recuadroRef.current) {
      terminarRecuadro();
      return;
    }

    if (tool === 'drawSMD' && drawingStep === 1 && pad1Temp) {
      const padFinal = medidaAlSoltar(pad1Temp, tipoDrawing, zoomRef.current);

      // Generador rápido de Peine FPC (1 o 2 filas auto-numeradas)
      if (tipoDrawing === 'Peine_FPC') {
        confirmPeineFpcCreation(padFinal);
        return;
      }

      // Creación en 1 paso para IC (U) o Conector (J)
      if (tipoDrawing === 'IC' || tipoDrawing === 'Conector') {
        confirmBoxComponentCreation(padFinal, tipoDrawing);
        return;
      }

      // Si es un PIN INDIVIDUAL (Pin FPC o Test Point), se crea de inmediato en 1 solo paso:
      if (tipoDrawing === 'Pin_FPC' || tipoDrawing === 'TestPoint') {
        confirmSinglePinCreation(padFinal, tipoDrawing);
        return;
      }

      // Si es componente tradicional de 2 o 3 pines:
      setPad1Temp(padFinal);
      setDrawingStep(2);
      return;
    }

    if (isMatrixDragging) {
      setIsMatrixDragging(false);
      if (matrixClonesPreview.length > 0) {
        guardarSnapshotHistorial();
        const consolidados = [];
        matrixClonesPreview.forEach(({ nombrePiloto, ...clone }) => {
          const nombre = siguienteDesignador([...componentesModelo(), ...consolidados], TIPO_ABREVIATURAS[clone.tipo] || 'C');
          consolidados.push({
            ...clone,
            id: `smd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            nombre,
            cara: clone.cara || caraPlaca,
            // Las redes con nombre propio se comparten; las provisionales no, o quedarían unidas entre sí
            pads: renombrarRedesPropias(clone.pads, nombrePiloto, nombre)
          });
        });
        setComponentes(prev => [...prev, ...consolidados]);
        setMatrixClonesPreview([]);
      }
    }
  };

  // Generador Rápido de Peine FPC (1 o 2 filas de pines auto-numerados en bloque)
  const confirmPeineFpcCreation = (rectTemp) => {
    if (!rectTemp) return;
    const totalPines = Math.max(2, Math.min(80, parseInt(peineFpcPines) || 20));
    const filas = peineFpcFilas === 1 ? 1 : 2;
    const nombreSugerido = siguienteDesignador(componentesModelo(), 'J');

    const esHorizontal = rectTemp.w >= rectTemp.h;
    const pinesPorFila = Math.ceil(totalPines / filas);
    const pads = [];

    if (esHorizontal) {
      const pasoX = rectTemp.w / pinesPorFila;
      const padW = redondear2(pasoX * 0.62);
      const padH = redondear2(rectTemp.h * (filas === 2 ? 0.34 : 0.72));
      const offsetX = (pasoX - padW) / 2;
      const margen = Math.min(2, rectTemp.h * 0.05);

      for (let i = 0; i < totalPines; i++) {
        const fila = filas === 2 ? (i < pinesPorFila ? 0 : 1) : 0;
        const col = fila === 0 ? i : (i - pinesPorFila);
        const xRel = redondear2(col * pasoX + offsetX);
        const yRel = filas === 2
          ? redondear2(fila === 0 ? margen : rectTemp.h - padH - margen)
          : redondear2((rectTemp.h - padH) / 2);

        pads.push({
          id: String(i + 1),
          netName: `${nombreSugerido}_P${i + 1}`,
          tipo: 'DATA',
          forma: 'rect',
          x_rel: xRel,
          y_rel: yRel,
          w: padW,
          h: padH,
          valorSanoDiodo: '---',
          valorSanoVoltio: '---',
          valorSanoUa: '---',
          valorSanoOhmio: '---',
          valorActualDiodo: '---',
          valorActualVoltio: '---',
          valorActualUa: '---',
          valorActualOhmio: '---'
        });
      }
    } else {
      const pasoY = rectTemp.h / pinesPorFila;
      const padH = redondear2(pasoY * 0.62);
      const padW = redondear2(rectTemp.w * (filas === 2 ? 0.34 : 0.72));
      const offsetY = (pasoY - padH) / 2;
      const margen = Math.min(2, rectTemp.w * 0.05);

      for (let i = 0; i < totalPines; i++) {
        const fila = filas === 2 ? (i < pinesPorFila ? 0 : 1) : 0;
        const row = fila === 0 ? i : (i - pinesPorFila);
        const yRel = redondear2(row * pasoY + offsetY);
        const xRel = filas === 2
          ? redondear2(fila === 0 ? margen : rectTemp.w - padW - margen)
          : redondear2((rectTemp.w - padW) / 2);

        pads.push({
          id: String(i + 1),
          netName: `${nombreSugerido}_P${i + 1}`,
          tipo: 'DATA',
          forma: 'rect',
          x_rel: xRel,
          y_rel: yRel,
          w: padW,
          h: padH,
          valorSanoDiodo: '---',
          valorSanoVoltio: '---',
          valorSanoUa: '---',
          valorSanoOhmio: '---',
          valorActualDiodo: '---',
          valorActualVoltio: '---',
          valorActualUa: '---',
          valorActualOhmio: '---'
        });
      }
    }

    const nuevoComp = {
      id: `fpc_peine_${Date.now()}`,
      nombre: nombreSugerido,
      tipo: 'Pin_FPC',
      cara: caraPlaca,
      x: rectTemp.x,
      y: rectTemp.y,
      w: rectTemp.w,
      h: rectTemp.h,
      pads
    };

    guardarSnapshotHistorial();
    setComponentes(prev => [...prev, nuevoComp]);
    setSelectedCompId(nuevoComp.id);
    setSelectedPadId('1');
    setPad1Temp(null);
    setPad2Temp(null);
    setDrawingStep(0);
    setTool('select');
    setAvisoHudInline({
      tipo: 'exito',
      texto: ` Conector ${nombreSugerido} (${totalPines} pines) creado. Puedes vincularlo con la Bandeja FPC.`
    });
  };

  // Creación en 1 paso de encapsulado IC (U) o Conector (J) para 2D/3D
  const confirmBoxComponentCreation = (boxTemp, tipo) => {
    if (!boxTemp) return;
    const prefix = tipo === 'IC' ? 'U' : 'J';
    const nombreSugerido = siguienteDesignador(componentesModelo(), prefix);
    const ladoMenor = Math.min(boxTemp.w, boxTemp.h);
    const pinSize = redondear2(Math.min(12, ladoMenor * 0.16));
    const margenPin = redondear2(Math.min(4, ladoMenor * 0.08));

    const nuevoComp = tipo === 'Conector'
      ? construirConectorDesdePreset({
          rect: boxTemp,
          tipoPreset: conectorPreset,
          totalPines: conectorNumPines,
          nombreSugerido,
          cara: caraPlaca
        })
      : {
          id: `${prefix.toLowerCase()}_${Date.now()}`,
          nombre: nombreSugerido,
          tipo,
          cara: caraPlaca,
          x: boxTemp.x,
          y: boxTemp.y,
          w: boxTemp.w,
          h: boxTemp.h,
          ...(tipo === 'IC' ? { esquinaGuia: 'TL' } : {}),
          pads: [
            {
              id: '1',
              netName: `${nombreSugerido}_P1`,
              tipo: 'DATA',
              x_rel: margenPin,
              y_rel: margenPin,
              w: pinSize,
              h: pinSize,
              valorSanoDiodo: '---',
              valorSanoVoltio: '---',
              valorSanoUa: '---',
              valorSanoOhmio: '---',
              valorActualDiodo: '---',
              valorActualVoltio: '---',
              valorActualUa: '---',
              valorActualOhmio: '---'
            }
          ]
        };

    guardarSnapshotHistorial();
    setComponentes(prev => [...prev, nuevoComp]);
    setSelectedCompId(nuevoComp.id);
    setSelectedPadId('1');
    setSidebarAbierto(true);
    setPad1Temp(null);
    setPad2Temp(null);
    setDrawingStep(0);
    if (tipo === 'IC') {
      setTool('select');
      setModalGeneradorIcAbierto(true);
      setAvisoHudInline({
        tipo: 'exito',
        texto: `IC ${nombreSugerido} trazado. Ajusta filas, márgenes y Pin 1 sobre la foto y pulsa Aplicar Matriz.`
      });
    } else {
      if (!dibujoContinuo) setTool('select');
      const descConector = nuevoComp.subtipo && FPC_CONNECTOR_PRESETS[nuevoComp.subtipo]
        ? `${FPC_CONNECTOR_PRESETS[nuevoComp.subtipo].label} (${nuevoComp.pads.length}p)`
        : `${nuevoComp.pads.length} pin(es)`;
      setAvisoHudInline({
        tipo: 'exito',
        texto: `${tipo} ${nombreSugerido} · ${descConector} creado.`
      });
    }
  };

  // Creación de Pin Único / Test Point / Pin FPC (1 Solo Pad)
  const confirmSinglePinCreation = (padTemp, tipo) => {
    if (!padTemp) return;
    const esTP = tipo === 'TestPoint';
    // Un pin FPC continúa el conector del pin seleccionado: J?1_P1, J?1_P2...
    const nombreSugerido = esTP
      ? siguienteDesignador(componentesModelo(), 'TP')
      : siguientePinFpcSuelto(componentesModelo(), componentes.find(c => c.id === selectedCompId));

    const nuevoComp = {
      id: `pin_${Date.now()}`,
      nombre: nombreSugerido,
      tipo: tipo,
      cara: caraPlaca,
      x: padTemp.x,
      y: padTemp.y,
      w: padTemp.w,
      h: padTemp.h,
      pads: [
        {
          id: '1',
          netName: nombreSugerido,
          tipo: 'DATA',
          forma: esTP ? 'circle' : 'rect',
          x_rel: 0,
          y_rel: 0,
          w: padTemp.w,
          h: padTemp.h,
          valorSanoDiodo: '---',
          valorSanoVoltio: '---',
          valorSanoUa: '---',
          valorSanoOhmio: '---',
          valorActualDiodo: '---',
          valorActualVoltio: '---',
          valorActualUa: '---',
          valorActualOhmio: '---'
        }
      ]
    };

    guardarSnapshotHistorial();
    setComponentes(prev => [...prev, nuevoComp]);
    setSelectedCompId(nuevoComp.id);
    setSelectedPadId('1');

    setPad1Temp(null);
    setPad2Temp(null);
    setDrawingStep(0);
    if (!dibujoContinuo) {
      setTool('select');
    }
  };

  // Creación de Componente SMD (2 o 3 pines)
  const confirmComponentCreation = () => {
    if (!pad1Temp || !pad2Temp) return;

    let minX = Math.min(pad1Temp.x, pad2Temp.x);
    let minY = Math.min(pad1Temp.y, pad2Temp.y);
    let maxX = Math.max(pad1Temp.x + pad1Temp.w, pad2Temp.x + pad2Temp.w);
    let maxY = Math.max(pad1Temp.y + pad1Temp.h, pad2Temp.y + pad2Temp.h);

    const prefix = TIPO_ABREVIATURAS[tipoDrawing] || 'C';
    const nombreSugerido = siguienteDesignador(componentesModelo(), prefix);

    const isGndDefault = tipoDrawing === 'Capacitor';
    const pad1Net = (tipoDrawing === 'Diodo') ? `${nombreSugerido}_A` : `${nombreSugerido}_P1`;
    const pad2Net = isGndDefault ? 'GND' : ((tipoDrawing === 'Diodo') ? `${nombreSugerido}_K` : `${nombreSugerido}_P2`);

    const padsIniciales = [
      {
        id: '1',
        netName: pad1Net,
        tipo: 'DATA',
        forma: 'rect',
        x_rel: redondear2(pad1Temp.x - minX),
        y_rel: redondear2(pad1Temp.y - minY),
        w: pad1Temp.w,
        h: pad1Temp.h,
        valorSanoDiodo: '---',
        valorSanoVoltio: '---',
        valorSanoUa: '---',
        valorSanoOhmio: '---',
        valorActualDiodo: '---',
        valorActualVoltio: '---',
        valorActualUa: '---',
        valorActualOhmio: '---'
      },
      {
        id: '2',
        netName: pad2Net,
        tipo: isGndDefault ? 'GND' : 'DATA',
        forma: 'rect',
        x_rel: redondear2(pad2Temp.x - minX),
        y_rel: redondear2(pad2Temp.y - minY),
        w: pad2Temp.w,
        h: pad2Temp.h,
        valorSanoDiodo: isGndDefault ? '0.000' : '---',
        valorSanoVoltio: isGndDefault ? '0.000' : '---',
        valorSanoUa: isGndDefault ? '0' : '---',
        valorSanoOhmio: isGndDefault ? '0' : '---',
        valorActualDiodo: isGndDefault ? '0.000' : '---',
        valorActualVoltio: isGndDefault ? '0.000' : '---',
        valorActualUa: isGndDefault ? '0' : '---',
        valorActualOhmio: isGndDefault ? '0' : '---'
      }
    ];

    // Soporte para Transistores (Encapsulado SOT-23 / 3 pines como 2E)
    if (tipoDrawing === 'Transistor') {
      const isHorizontal = Math.abs(pad1Temp.x - pad2Temp.x) > Math.abs(pad1Temp.y - pad2Temp.y);
      const separacion = Math.min(12, (isHorizontal ? pad1Temp.h : pad1Temp.w) * 0.8);
      const p3XRel = redondear2(isHorizontal ? ((pad1Temp.x + pad2Temp.x) / 2 - minX) : (pad1Temp.x - minX + pad1Temp.w + separacion));
      const p3YRel = redondear2(isHorizontal ? (pad1Temp.y - minY + pad1Temp.h + separacion) : ((pad1Temp.y + pad2Temp.y) / 2 - minY));

      padsIniciales.push({
        id: '3',
        netName: `${nombreSugerido}_P3`,
        tipo: 'DATA',
        forma: 'rect',
        x_rel: p3XRel,
        y_rel: p3YRel,
        w: pad1Temp.w,
        h: pad1Temp.h,
        valorSanoDiodo: '---',
        valorSanoVoltio: '---',
        valorSanoUa: '---',
        valorSanoOhmio: '---',
        valorActualDiodo: '---',
        valorActualVoltio: '---',
        valorActualUa: '---',
        valorActualOhmio: '---'
      });

      maxX = Math.max(maxX, minX + p3XRel + pad1Temp.w);
      maxY = Math.max(maxY, minY + p3YRel + pad1Temp.h);
    }

    const compW = redondear2(maxX - minX);
    const compH = redondear2(maxY - minY);

    const nuevoComp = {
      id: `smd_${Date.now()}`,
      nombre: nombreSugerido,
      tipo: tipoDrawing,
      cara: caraPlaca,
      x: minX,
      y: minY,
      w: compW,
      h: compH,
      pads: padsIniciales
    };

    guardarSnapshotHistorial();
    setComponentes(prev => [...prev, nuevoComp]);
    setSelectedCompId(nuevoComp.id);
    setSelectedPadId('1');

    setPad1Temp(null);
    setPad2Temp(null);
    setDrawingStep(0);
    if (!dibujoContinuo) {
      setTool('select');
    }
  };

  // Añadir un Pin extra a cualquier componente existente (Transistores, ICs o conectores)
  const agregarPinAComponente = (compId) => {
    guardarSnapshotHistorial();
    const nuevoId = siguienteIdPad(componentes.find(c => c.id === compId)?.pads);
    setComponentes(prev => prev.map(comp => {
      if (comp.id !== compId) return comp;
      const ultimoPad = comp.pads[comp.pads.length - 1];
      // Primer pad de una pieza sin pads: centrado y proporcional, para no agrandar la pieza
      const lado = Math.max(2, Math.min(20, Math.min(comp.w, comp.h) * 0.25));
      const lugar = ultimoPad
        ? { x_rel: redondear2(ultimoPad.x_rel + ultimoPad.w + Math.min(8, ultimoPad.w)), y_rel: ultimoPad.y_rel, w: ultimoPad.w, h: ultimoPad.h }
        : { x_rel: (comp.w - lado) / 2, y_rel: (comp.h - lado) / 2, w: lado, h: lado };
      const nuevoPad = {
        id: nuevoId,
        netName: `${comp.nombre}_P${nuevoId}`,
        tipo: 'DATA',
        forma: comp.tipo === 'TestPoint' ? 'circle' : 'rect',
        ...lugar,
        valorSanoDiodo: '---',
        valorSanoVoltio: '---',
        valorSanoUa: '---',
        valorSanoOhmio: '---',
        valorActualDiodo: '---',
        valorActualVoltio: '---',
        valorActualUa: '---',
        valorActualOhmio: '---'
      };
      const nuevosPads = [...comp.pads, nuevoPad];
      const maxRelX = Math.max(...nuevosPads.map(p => p.x_rel + p.w));
      const maxRelY = Math.max(...nuevosPads.map(p => p.y_rel + p.h));
      return {
        ...comp,
        w: Math.max(comp.w, maxRelX + 4),
        h: Math.max(comp.h, maxRelY + 4),
        pads: nuevosPads
      };
    }));
    setSelectedPadId(nuevoId);
  };

  // Eliminar un pin de un componente multi-pin (si solo tiene 1 pin, abre confirmación para eliminar el componente)
  const eliminarPinDeComponente = (compId, padId) => {
    const compObj = componentes.find(c => c.id === compId);
    if (!compObj) return;
    if (compObj.pads.length <= 1) {
      setConfirmarEliminarCompId(compId);
      return;
    }
    guardarSnapshotHistorial();
    setComponentes(prev => prev.map(comp => {
      if (comp.id !== compId) return comp;
      const nuevosPads = comp.pads.filter(p => p.id !== padId);
      return { ...comp, pads: nuevosPads };
    }));
    setRutasRedes(prev => repararRutasTrasEliminarPads(prev, new Set([crearPadKey(compId, padId)])));
    const restante = compObj.pads.find(p => p.id !== padId);
    if (restante) setSelectedPadId(restante.id);
  };

  const compActivo = componentes.find(c => c.id === selectedCompId);
  const padActivo = compActivo?.pads.find(p => p.id === selectedPadId);

  // Cerrar el calibrador de matriz IC si cambia la selección o se sale de Modo Estudio
  useEffect(() => {
    if (!puedeEditarMapa || !compActivo || compActivo.tipo !== 'IC') {
      if (modalGeneradorIcAbierto) setModalGeneradorIcAbierto(false);
      if (icPreviewConfig) setIcPreviewConfig(null);
    } else if (icPreviewConfig && icPreviewConfig.compId !== compActivo.id) {
      setIcPreviewConfig(null);
    }
  }, [puedeEditarMapa, compActivo, modalGeneradorIcAbierto, icPreviewConfig]);

  // Una pieza sin pad confirmado también puede tener línea activa: la elegida en su lista o la única que tiene
  const lineaSinPad = useMemo(() => {
    const pendientes = lineasPendientes(compActivo);
    if (pendientes.length === 0) return null;
    if (lineaElegida?.compId === compActivo.id && lineaElegida.padId === padActivo?.id && pendientes.some(p => p.red === lineaElegida.red)) return lineaElegida.red;
    return !puedeEditarMapa && (!padActivo || sinLinea(padActivo)) ? lineaUnica(compActivo) : null;
  }, [compActivo, padActivo, lineaElegida, puedeEditarMapa]);
  const elegirLineaDePieza = (red) => setLineaElegida({ compId: compActivo.id, padId: padActivo?.id, red });
  const activeNetName = lineaSinPad || ((padActivo && padActivo.netName && padActivo.netName !== 'NC' && padActivo.netName !== 'SIN_NET') ? padActivo.netName : null);

  // --- Todas las caras juntas en 2D: A y B lado a lado y, debajo, la placa montada ---
  const claveActiva = placaExterna ? (placaExterna.pdf?.activa || 'temporal') : sectorPlaca;
  const familiaPlacas = useMemo(() => {
    const sinRelleno = (url) => (url && url !== IMAGEN_PREDETERMINADA ? url : '');
    const actual = {
      clave: claveActiva, nombre: placaExterna ? nombreDeUnida(ensamble) : sectorPlaca, componentes, contorno: contornoPlaca, ensamble,
      fotoA: placaExterna ? '' : sinRelleno(imgPlacaCaraAUrl), fotoB: placaExterna ? '' : sinRelleno(imgPlacaCaraBUrl), ancho: placaSize.w
    };
    if (placaSuperior) {
      return {
        base: actual,
        superior: {
          clave: placaSuperior.parteId || placaSuperior.nombre, nombre: placaSuperior.nombre, componentes: placaSuperior.componentes,
          contorno: placaSuperior.contorno, ensamble: placaSuperior.ensamble,
          fotoA: sinRelleno(placaSuperior.fotoA), fotoB: sinRelleno(placaSuperior.fotoB), ancho: anchoDePlaca(placaSuperior)
        }
      };
    }
    // Está a la vista la placa montada: su base es la que manda en la colocación
    if (placaExterna) {
      const partes = placaExterna.pdf?.partes || [];
      const sosten = partes.find(p => p.id === partes.find(q => q.id === claveActiva)?.sobre);
      return sosten
        ? { base: { clave: sosten.id, componentes: sosten.placa.componentes, contorno: sosten.placa.outline, ensamble: sosten.placa.ensamble, ancho: sosten.placa.width }, superior: actual }
        : { base: actual, superior: null };
    }
    const sosten = sectores[ensamble?.montadaEn?.sector];
    if (!Array.isArray(sosten?.componentes) || ensamble.montadaEn.sector === sectorPlaca) return { base: actual, superior: null };
    const base = {
      clave: ensamble.montadaEn.sector, componentes: sosten.componentes, contorno: sosten.contornoPlaca || [], ensamble: sosten.ensamble,
      fotoA: sinRelleno(sosten.imagenCaraA), fotoB: sinRelleno(sosten.imagenCaraB)
    };
    return { base: { ...base, ancho: anchoDePlaca(base) }, superior: actual };
  }, [claveActiva, placaExterna, sectorPlaca, sectores, componentes, contornoPlaca, ensamble, imgPlacaCaraAUrl, imgPlacaCaraBUrl, placaSize.w, placaSuperior]);

  // La subplaca es otra placa: tiene su propia vista y nunca se dibuja junto a la principal
  const placasSeparadas = Boolean(familiaPlacas.superior?.ensamble?.montadaEn?.junto);

  // Elegir una placa en el selector deja solo la suya (con sus dos caras); "Todas las placas" las junta
  const placasVistas = useMemo(() => {
    if (!familiaPlacas.superior || (!soloPlaca && !placasSeparadas)) return familiaPlacas;
    const esBase = familiaPlacas.base.clave === claveActiva;
    return { base: esBase ? familiaPlacas.base : familiaPlacas.superior, superior: null };
  }, [soloPlaca, placasSeparadas, familiaPlacas, claveActiva]);

  // Foto de la placa real para calcar el borde: solo se ve mientras se dibuja el contorno, y con su cara sola
  const fotoGuia = useFotoGuia(`${claveActiva}|${caraPlaca}`);
  const guiaVisible = tool === 'drawOutline' && puedeEditarMapa ? fotoGuia.guia : null;
  const piezasCaraGuia = useMemo(
    () => (fotoGuia.ajustando ? componentes.filter(c => (c.cara || 'A') === caraPlaca) : []),
    [fotoGuia.ajustando, componentes, caraPlaca]
  );

  const { conjunto, hayVarias: hayVariasCaras, juntas: carasJuntas, alternar: alternarCarasJuntas } = useCarasJuntas({
    ...placasVistas,
    placaActiva: claveActiva,
    caraActiva: caraPlaca,
    disponible: capaActiva === 'placa' && !guiaVisible?.ajuste
  });
  const espejoActivo = esModoVista && espejoHorizontal;
  useEffect(() => {
    conjuntoRef.current = conjunto ? { ...conjunto, espejo: espejoActivo ? placaSize.w : null, pie: esModoVista ? 28 : 0 } : null;
  }, [conjunto, espejoActivo, placaSize.w, esModoVista]);

  // La otra placa del equipo (la montada, la subplaca o su principal): sus puntos también son parte de la línea.
  // La subplaca cuenta aunque no esté a la vista: al ir a uno de sus puntos se abre su vista.
  const otraPlaca = useMemo(() => {
    const { base, superior } = placasSeparadas ? familiaPlacas : placasVistas;
    if (!superior || (!conjunto && !placasSeparadas)) return null;
    const esBase = base.clave === claveActiva;
    const { clave, componentes: piezas, ancho } = esBase ? superior : base;
    return { clave, nombre: esBase ? nombreDeUnida(superior.ensamble) : 'Placa principal', componentes: piezas, ancho, esBase: !esBase, aparte: placasSeparadas };
  }, [conjunto, placasSeparadas, familiaPlacas, placasVistas, claveActiva]);

  // Pads que comparten la misma red eléctrica propagable en la placa
  const padsMismaRed = useMemo(() => {
    if (!activeNetName || !esRedPropagable(activeNetName)) return [];
    const netNorm = normalizarNetName(activeNetName);
    return componentes.flatMap(c => c.pads.filter(p => normalizarNetName(p.netName) === netNorm));
  }, [componentes, activeNetName]);

  // Lista ordenada de { comp, pad } para navegar la línea activa en Modo Consulta
  const padsLineaActivaLista = useMemo(() => {
    if (!activeNetName || !esRedPropagable(activeNetName)) return [];
    const netNorm = normalizarNetName(activeNetName);
    // Siempre en el mismo orden (principal y después superior), aunque se cambie de placa al recorrerla
    const piezas = !otraPlaca ? componentes : (otraPlaca.esBase ? [...otraPlaca.componentes, ...componentes] : [...componentes, ...otraPlaca.componentes]);
    return puntosDeLinea(piezas, netNorm);
  }, [componentes, otraPlaca, activeNetName]);

  const idxPadEnLinea = useMemo(() => {
    if (!selectedCompId) return -1;
    return padsLineaActivaLista.findIndex(
      item => item.comp.id === selectedCompId && (item.pad ? item.pad.id === selectedPadId && !lineaSinPad : Boolean(lineaSinPad))
    );
  }, [padsLineaActivaLista, selectedCompId, selectedPadId, lineaSinPad]);

  const irAPlacaRef = useRef(null); // cambia de placa dentro del conjunto; se asigna más abajo
  // `pad` null: la pieza lleva la línea `red` pero no se sabe en qué pad
  const seleccionarPadYNavegar = useCallback((comp, pad, red = null) => {
    if (!comp || (!pad && !red)) return;
    if (otraPlaca?.componentes.includes(comp)) {
      irAPlacaRef.current(otraPlaca.clave, comp.cara || 'A');
    } else if (comp.cara && comp.cara !== caraPlaca) {
      setCaraPlaca(comp.cara);
    }
    setSelectedCompId(comp.id);
    const padElegido = pad || comp.pads.find(sinLinea);
    setSelectedPadId(padElegido?.id ?? null);
    setPiezaEntera(null);
    setLineaElegida(pad ? null : { compId: comp.id, padId: padElegido?.id, red });
    if (!esModoVista && layoutConsulta === 'placa') setSidebarAbierto(true); // con el esquema al lado, el panel no vuelve a abrirse solo
    const zona = zonaDe({ comp, pad });
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cw = rect.width || 800;
    const ch = rect.height || 600;
    const targetZoom = Math.max(1.8, zoomRef.current);
    const ancho = (otraPlaca?.componentes.includes(comp) && otraPlaca.ancho) || placaSize.w;
    const centroX = comp.x + zona.x_rel + zona.w / 2;
    const padCx = espejoActivo ? ancho - centroX : centroX;
    const padCy = comp.y + zona.y_rel + zona.h / 2;
    setZoom(targetZoom);
    setPosicion({
      x: cw / 2 - padCx * targetZoom,
      y: ch / 2 - padCy * targetZoom
    });
  }, [caraPlaca, esModoVista, layoutConsulta, otraPlaca, espejoActivo, placaSize.w]);

  const verTodaLaLinea = useCallback((listaPads) => {
    const lista = (listaPads && listaPads.length > 0) ? listaPads : padsLineaActivaLista;
    const items = otraPlaca?.aparte ? lista.filter(it => !otraPlaca.componentes.includes(it.comp)) : lista; // solo lo que está a la vista
    if (!items || items.length === 0) return;
    const enCaraActual = items.filter(it => (it.comp.cara || 'A') === caraPlaca);
    const todas = conjuntoRef.current; // con todas las caras a la vista, la línea se encuadra entera
    const targetItems = todas || enCaraActual.length === 0 ? items : enCaraActual;
    if (enCaraActual.length === 0 && !todas && targetItems[0]?.comp?.cara) {
      setCaraPlaca(targetItems[0].comp.cara);
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    targetItems.forEach((item) => {
      const { comp } = item;
      const pad = zonaDe(item);
      const suCara = todas?.caras.find(c => c.componentes.includes(comp));
      const paso = suCara ? pasoEntreCaras(suCara, todas.activa) : { k: 1, dx: 0, dy: 0 };
      const px = (comp.x + pad.x_rel) * paso.k + paso.dx;
      const py = (comp.y + pad.y_rel) * paso.k + paso.dy;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px + pad.w * paso.k > maxX) maxX = px + pad.w * paso.k;
      if (py + pad.h * paso.k > maxY) maxY = py + pad.h * paso.k;
    });
    const svg = svgRef.current;
    if (!svg || !Number.isFinite(minX)) return;
    const rect = svg.getBoundingClientRect();
    const cw = rect.width || 800;
    const ch = rect.height || 600;
    const bw = Math.max(60, maxX - minX);
    const bh = Math.max(60, maxY - minY);
    const margin = 0.72;
    const nextZoom = Math.max(todas ? 0.05 : 0.25, Math.min(4, Math.min((cw * margin) / bw, (ch * margin) / bh)));
    const midX = espejoActivo ? placaSize.w - (minX + maxX) / 2 : (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    setZoom(nextZoom);
    setPosicion({
      x: cw / 2 - midX * nextZoom,
      y: ch / 2 - midY * nextZoom
    });
  }, [padsLineaActivaLista, otraPlaca, caraPlaca, espejoActivo, placaSize.w]);

  // "Pads por confirmar": deja a la vista la pieza y, si está en su misma cara, el punto donde se apoya la punta
  const confirmandoPads = Boolean(porConfirmar) && puedeEditarMapa && porConfirmar.clave === claveActiva;
  const enfocarMedida = useCallback((medida) => {
    setMedidaGuiada(medida && {
      compId: medida.comp.id,
      pads: medida.pads,
      refCompId: medida.referencia?.comp.id,
      refPadId: medida.referencia?.pad.id
    });
    if (!medida) return;
    const { comp, referencia } = medida;
    const cara = comp.cara || 'A';
    setCaraPlaca(cara);
    setSelectedCompId(comp.id);
    setSelectedPadId(null);
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect?.width) return;
    const cajas = [comp];
    if (referencia && (referencia.comp.cara || 'A') === cara) {
      const { comp: rc, pad } = referencia;
      cajas.push({ x: rc.x + pad.x_rel, y: rc.y + pad.y_rel, w: pad.w, h: pad.h });
    }
    const x1 = Math.min(...cajas.map(c => c.x));
    const y1 = Math.min(...cajas.map(c => c.y));
    const x2 = Math.max(...cajas.map(c => c.x + c.w));
    const y2 = Math.max(...cajas.map(c => c.y + c.h));
    const nuevoZoom = Math.max(0.25, Math.min(6, (rect.width * 0.6) / (x2 - x1), (rect.height * 0.6) / (y2 - y1)));
    setZoom(nuevoZoom);
    setPosicion({ x: rect.width / 2 - ((x1 + x2) / 2) * nuevoZoom, y: rect.height / 2 - ((y1 + y2) / 2) * nuevoZoom });
  }, []);
  const marcasMedida = useMemo(() => {
    if (!confirmandoPads || !medidaGuiada) return null;
    const comp = componentes.find(c => c.id === medidaGuiada.compId);
    if (!comp) return null;
    const refComp = componentes.find(c => c.id === medidaGuiada.refCompId);
    const refPad = refComp?.pads.find(p => p.id === medidaGuiada.refPadId);
    return { comp, pads: medidaGuiada.pads, referencia: refPad ? { comp: refComp, pad: refPad } : null };
  }, [confirmandoPads, medidaGuiada, componentes]);

  // Clic en el esquema: marca en la placa la pieza o la línea de ese texto. Solo se prepara con el esquema a la vista.
  const esquemaALaVista = layoutConsulta !== 'placa';
  const destinoDeEsquema = useMemo(
    () => (esquemaALaVista ? crearDestinos(otraPlaca ? [...componentes, ...otraPlaca.componentes] : componentes) : null),
    [esquemaALaVista, componentes, otraPlaca]
  );
  // Solo cambia si cambian los nombres: editar pads no obliga a leer otra vez las hojas
  const listaParaEsquema = useMemo(
    () => (esquemaALaVista ? [...new Set([...componentes, ...(otraPlaca?.componentes || [])].map(c => c.nombre))].sort().join('\n') : null),
    [esquemaALaVista, componentes, otraPlaca]
  );
  const nombresParaEsquema = useMemo(() => (listaParaEsquema === null ? null : new Set(listaParaEsquema.split('\n'))), [listaParaEsquema]);
  const puntoEsquema = compActivo ? { comp: compActivo, pad: piezaEntera === compActivo.id && selectedPadId === '1' ? null : padActivo || null } : null;
  // Modo Estudio: nombres de línea que existen en la placa o en su esquema, y a quién se le puede poner uno
  const [indiceEsquema, setIndiceEsquema] = useState(null); // { archivo, indice }; queda aunque se cierre el panel
  const indiceVigente = puedeEditarMapa && documentoEsquema && indiceEsquema?.archivo === documentoEsquema ? indiceEsquema.indice : null;
  const nombresEsquema = useMemo(() => (indiceVigente ? lineasDeIndice(indiceVigente) : []), [indiceVigente]);
  const lecturaPad = padActivo && pinLeido?.clave === `${compActivo.id}|${padActivo.id}` ? pinLeido : null;
  const nombresReales = useMemo(() => {
    const delPad = lecturaPad?.num ? [lecturaPad.red].filter(Boolean) : (lecturaPad?.redes || []);
    return { pad: delPad, placa: nombresPlaca, esquema: nombresEsquema };
  }, [lecturaPad, nombresPlaca, nombresEsquema]);
  // null: sin esquema leído no se puede afirmar que el nombre no exista
  const lineaExiste = useMemo(() => {
    const red = normalizarNetName(padActivo?.netName);
    if (!puedeEditarMapa || !esRedPropagable(red)) return null;
    if (componentes.some(c => c.pads.some(p => p !== padActivo && normalizarNetName(p.netName) === red))) return true;
    return indiceVigente ? indiceVigente.buscarNombre(red).length > 0 : null;
  }, [puedeEditarMapa, padActivo, componentes, indiceVigente]);
  const destinoDeLinea = !puedeEditarMapa || !esquemaALaVista ? null
    : seleccionMultiple.length > 0 ? { grupo: true, linea: '', etiqueta: `${destinoLinea.pads.length} ${destinoLinea.pads.length === 1 ? 'pad' : 'pads'}` }
      : padActivo ? { compId: compActivo.id, padId: padActivo.id, linea: sinLinea(padActivo) ? '' : normalizarNetName(padActivo.netName), etiqueta: `${compActivo.nombre} pin ${etiquetaPad(padActivo)}` }
        : null;
  const ponerLineaDelEsquema = (red, destino) => {
    if (destino.grupo) { if (seleccionMultiple.length > 0) asignarLineaAGrupo(red); return; }
    const comp = componentes.find(c => c.id === destino.compId);
    const pad = comp?.pads.find(p => p.id === destino.padId);
    if (!pad) return;
    if ((comp.cara || 'A') !== caraPlaca) setCaraPlaca(comp.cara || 'A');
    asignarLineaAGrupo(red, null, { pads: [{ comp, pad }], dudosas: [] });
  };
  const [enfoque3D, setEnfoque3D] = useState(null);
  const marcarEnPlacaRef = useRef(null);
  useEffect(() => {
    marcarEnPlacaRef.current = ({ tipo, nombre, comp, pads }, pad) => {
      if (modoDimension === '3d') setEnfoque3D({ piezas: tipo !== 'linea' ? [comp.id] : [pad, ...pads].map(p => p.comp.id) });
      if (tipo === 'pieza') { centrarEnComponente(comp); return; }
      if (tipo === 'pin') { seleccionarPadYNavegar(comp, pad); return; }
      seleccionarPadYNavegar(pad.comp, pad.pad, nombre);
      if (!otraPlaca?.componentes.includes(pad.comp)) verTodaLaLinea(pads);
    };
  });
  const elegirDesdeEsquema = (destino) => {
    const pad = destino.tipo === 'linea'
      ? destino.pads.find(p => componentes.includes(p.comp) && (p.comp.cara || 'A') === caraPlaca) || destino.pads[0]
      : destino.pad || null;
    if (layoutConsulta === 'esquema') {
      // La placa estaba oculta: primero se muestra y después se centra
      setLayoutConsulta('placa_esquema');
      setTimeout(() => marcarEnPlacaRef.current(destino, pad), 60);
    } else marcarEnPlacaRef.current(destino, pad);
    // Lo que queda elegido: el esquema no salta a ello, porque el clic salió de ahí
    const { comp, pad: elegido } = destino.tipo === 'linea' ? pad : destino;
    return { pieza: comp.nombre, clave: elegido ? `${comp.id}|${elegido.id}` : null };
  };

  const navegarPadLinea = useCallback((delta) => {
    const total = padsLineaActivaLista.length;
    if (total < 2) return;
    const baseIdx = idxPadEnLinea >= 0 ? idxPadEnLinea : 0;
    const nextIdx = (baseIdx + delta + total) % total;
    const target = padsLineaActivaLista[nextIdx];
    if (target) seleccionarPadYNavegar(target.comp, target.pad, target.pad ? null : lineasPendientes(target.comp).find(p => normalizarNetName(p.red) === normalizarNetName(activeNetName))?.red);
  }, [padsLineaActivaLista, idxPadEnLinea, seleccionarPadYNavegar, activeNetName]);

  useEffect(() => { padsLineaActivaRef.current = padsLineaActivaLista; }, [padsLineaActivaLista]);
  useEffect(() => { navegarPadLineaRef.current = navegarPadLinea; }, [navegarPadLinea]);

  // Lista ordenada de pads medibles en la cara activa (excluye GND y NC)
  const padsMediblesCaraActual = useMemo(() => {
    const lista = [];
    // En Estudio se graba el valor sano; en Diagnóstico, la medición de prueba
    const propGrabada = puedeEditarMapa ? getPropSano(activeScale) : getPropActual(activeScale);
    const compsCara = componentes.filter(c => (c.cara || 'A') === caraPlaca);

    compsCara.forEach(comp => {
      comp.pads.forEach(pad => {
        const netNorm = normalizarNetName(pad.netName);
        const tipoNorm = normalizarNetName(pad.tipo);
        const esGnd = netNorm === 'GND' || tipoNorm === 'GND';
        const esNc = netNorm === 'NC' || tipoNorm === 'NC';

        if (!esGnd && !esNc) {
          const val = pad[propGrabada];
          const medido = val !== undefined && val !== null && val !== '' && val !== '---';
          lista.push({
            compId: comp.id,
            padId: pad.id,
            comp,
            pad,
            compNombre: comp.nombre,
            netName: pad.netName || '---',
            medido,
            valorActual: val || '---'
          });
        }
      });
    });
    return lista;
  }, [componentes, caraPlaca, activeScale, puedeEditarMapa]);

  // Sincronizar el campo de texto local de medición actual cuando cambia el pad o la escala
  useEffect(() => {
    if (!selectedCompId || !selectedPadId) {
      setInputMedicionLocal('');
      return;
    }
    const comp = componentes.find(c => c.id === selectedCompId);
    const pad = comp?.pads.find(p => p.id === selectedPadId);
    const propActual = getPropActual(activeScale);
    const val = pad ? pad[propActual] : '';
    setInputMedicionLocal(val !== undefined && val !== '---' ? val : '');
  }, [selectedCompId, selectedPadId, activeScale, componentes]);

  // Evaluar color de pad (100% independiente: lee estrictamente los valores guardados en este pad)
  const obtenerColorDePad = useCallback((pad, compId) => {
    if (!pad) return '#d4af37';
    if (pad.tipo === 'GND' || pad.netName === 'GND') return COLOR_GND_RESERVADO;
    if (pad.tipo === 'NC' || pad.netName === 'NC') return COLOR_NC_RESERVADO;

    // En Modo Consulta IDE: Rojo coral (#ef4444) reservado exclusivamente para selección activa
    if (esModoVista) {
      const esSelExacto = compId === selectedCompId && pad.id === selectedPadId;
      const esMismaRed = activeNetName && esRedPropagable(activeNetName) &&
        normalizarNetName(pad.netName) === normalizarNetName(activeNetName);
      if (esSelExacto || esMismaRed) return COLOR_SELECCION_RESERVADO;
      if (mostrarBusesColores) {
        return obtenerColorSemanticoPad(pad.netName || pad.tipo, pad, themeColores);
      }
      return '#b89758';
    }

    const colorBaseRed = obtenerColorSemanticoPad(pad.netName || pad.tipo, pad, themeColores);

    return COLOR_PAD_MEDIDO[evaluarPad(pad, activeScale)?.nivel] || colorBaseRed;
  }, [esModoVista, selectedCompId, selectedPadId, activeNetName, mostrarBusesColores, themeColores, activeScale]);

  // Encuadrar cuando cambia el grupo de caras, no al pasar de una a otra dentro de él
  const claveConjunto = conjunto ? `${espejoActivo}/${conjunto.caras.map(c => `${c.id}:${c.foto?.w || 0}`).join('/')}` : (soloPlaca ? claveActiva : '');
  useEffect(() => {
    if (Date.now() < conservarEncuadreRef.current) return undefined;
    const raf = requestAnimationFrame(() => fitToView());
    return () => cancelAnimationFrame(raf);
  }, [claveConjunto, fitToView]);

  const caraBloqueada = Boolean(drawingStep > 0 || outlineTemp.length > 0 || modoConectarPistas || modoFusionPadOrigen || clonesPorColocar
    || modoMedicionGuiada || reproduccionActiva || isMatrixDragging);

  // Selector de sector: con varias placas en 2D, también decide si se ven todas o solo una
  const puedeVerTodas = Boolean(familiaPlacas.superior) && !placasSeparadas && carasJuntas && modoDimension === '2d' && capaActiva === 'placa';
  const viendoTodas = puedeVerTodas && !soloPlaca;
  const elegirSector = (valor) => {
    if (valor === TODAS_LAS_PLACAS) { setSoloPlaca(false); return; }
    if (valor !== sectorPlaca && placaExterna) { bloquearSectorPorPlacaExterna(); return; }
    setSoloPlaca(true);
    cambiarSector(valor);
  };
  const elegirPartePdf = (id) => {
    if (id === null) { setSoloPlaca(false); return; }
    setSoloPlaca(true);
    if (id !== claveActiva) cambiarPlanoPdf(id);
  };

  const irAPlaca = (clave, cara) => {
    conservarEncuadreRef.current = Date.now() + 1200;
    if (clave !== claveActiva && placaExterna) cambiarPlanoPdf(clave);
    else if (clave !== claveActiva) cambiarSector(clave, cara);
    setCaraPlaca(cara);
  };

  // Pasar a otra cara sin que nada se mueva en pantalla
  const elegirCaraVecina = (id, hallazgo) => {
    if (!conjunto) return;
    const destino = conjunto.caras.find(c => c.id === id);
    if (!destino) return;
    const { k, dx, dy } = pasoEntreCaras(destino, conjunto.activa);
    const z = zoomRef.current;
    const pos = posicionRef.current;
    irAPlaca(destino.placa, destino.cara);
    setZoom(z * k);
    setPosicion({
      x: pos.x + z * (espejoActivo ? placaSize.w - dx - k * destino.ancho : dx),
      y: pos.y + z * dy
    });
    setHoveredComp(null);
    setSelectedCompId(hallazgo?.comp.id ?? null);
    setSelectedPadId(hallazgo ? (hallazgo.pad?.id ?? hallazgo.comp.pads[0]?.id ?? null) : null);
    if (hallazgo && !esModoVista) setSidebarAbierto(true);
  };
  // Botones Cara A / Cara B: con todas las caras a la vista, acerca la elegida
  const mostrarCara = (cara) => {
    setCaraPlaca(cara);
    const destino = conjunto?.caras.find(c => c.placa === claveActiva && c.cara === cara);
    const rect = svgRef.current?.getBoundingClientRect();
    if (!destino || !rect?.width) return;
    const { x, y, w, h } = destino.caja;
    const z = Math.max(0.05, Math.min(4, (rect.width - 80) / w, (rect.height - 110) / h));
    const izquierda = espejoActivo ? placaSize.w - x - w : x;
    setZoom(z);
    setPosicion({ x: (rect.width - w * z) / 2 - izquierda * z, y: (rect.height - h * z) / 2 - y * z + 12 });
  };

  // Si en 3D se cambió de cara, el encuadre 2D anterior ya no corresponde
  const cara2DRef = useRef({ en3D: false, id: null });
  const idCaraActiva = conjunto?.activa.id || null;
  useEffect(() => {
    if (modoDimension === '3d') { cara2DRef.current.en3D = true; return undefined; }
    const { en3D, id } = cara2DRef.current;
    cara2DRef.current = { en3D: false, id: idCaraActiva };
    if (!en3D || id === idCaraActiva) return undefined;
    const raf = requestAnimationFrame(() => fitToView());
    return () => cancelAnimationFrame(raf);
  }, [modoDimension, idCaraActiva, fitToView]);

  const elegirCaraVecinaRef = useRef(null);
  useEffect(() => {
    elegirCaraVecinaRef.current = elegirCaraVecina;
    irAPlacaRef.current = irAPlaca;
  });
  const alElegirCaraVecina = useCallback((id, hallazgo) => elegirCaraVecinaRef.current(id, hallazgo), []);

  // Auto-avance inteligente en orden de creación omitiendo GND/NC con opción de saltar medidos
  // lineaMedida: la que se acaba de grabar en todos sus pads; esos ya no hay que medirlos
  const avanzarSiguientePadMedicion = useCallback((lineaMedida = null) => {
    if (padsMediblesCaraActual.length === 0) return;
    const idxActual = padsMediblesCaraActual.findIndex(
      item => item.compId === selectedCompId && item.padId === selectedPadId
    );

    let siguiente = null;

    if (soloPadsPendientes) {
      // Buscar el siguiente pad pendiente (no medido), sin ciclar sobre el pad que se acaba de medir
      const yaMedida = (item) => typeof lineaMedida === 'string' && normalizarNetName(item.netName) === lineaMedida;
      for (let i = 1; i < padsMediblesCaraActual.length + (idxActual === -1 ? 1 : 0); i++) {
        const nextIdx = (idxActual + i) % padsMediblesCaraActual.length;
        if (!padsMediblesCaraActual[nextIdx].medido && !yaMedida(padsMediblesCaraActual[nextIdx])) {
          siguiente = padsMediblesCaraActual[nextIdx];
          break;
        }
      }
    } else {
      if (idxActual !== -1 && idxActual < padsMediblesCaraActual.length - 1) {
        siguiente = padsMediblesCaraActual[idxActual + 1];
      } else if (idxActual === -1) {
        siguiente = padsMediblesCaraActual[0];
      }
    }

    if (siguiente) {
      setSelectedCompId(siguiente.compId);
      setSelectedPadId(siguiente.padId);
      centrarEnComponente(siguiente.comp, siguiente.padId);
      setAvisoHudInline(null);
    } else {
      setAvisoHudInline({
        tipo: 'exito',
        texto: ' ¡Todos los pads pendientes han sido medidos!'
      });
    }
  }, [padsMediblesCaraActual, selectedCompId, selectedPadId, soloPadsPendientes]);

  // Retroceder al pad anterior en la secuencia
  const retrocederPadMedicion = useCallback(() => {
    if (padsMediblesCaraActual.length === 0) return;
    const idxActual = padsMediblesCaraActual.findIndex(
      item => item.compId === selectedCompId && item.padId === selectedPadId
    );

    if (idxActual > 0) {
      const anterior = padsMediblesCaraActual[idxActual - 1];
      setSelectedCompId(anterior.compId);
      setSelectedPadId(anterior.padId);
      centrarEnComponente(anterior.comp, anterior.padId);
      setAvisoHudInline(null);
    }
  }, [padsMediblesCaraActual, selectedCompId, selectedPadId]);

  useEffect(() => {
    avanzarRef.current = avanzarSiguientePadMedicion;
  }, [avanzarSiguientePadMedicion]);

  useEffect(() => {
    retrocederRef.current = retrocederPadMedicion;
  }, [retrocederPadMedicion]);

  // Confirmar y aplicar medición actual ingresada manualmente o por sonda
  const confirmarMedicionActual = useCallback((valorEntrada, autoAvanzar = false) => {
    if (!selectedCompId || !selectedPadId) return;
    const propActual = getPropActual(activeScale);
    const valNorm = normalizarValorMedicion(valorEntrada);

    setComponentes(prev => actualizarPadConPropagacion({
      componentes: prev,
      compId: selectedCompId,
      padId: selectedPadId,
      propiedad: propActual,
      valor: valNorm,
      propagarRedSano,
      propagarRedActual
    }));

    playBeep();
    if (autoAvanzar && modoMedicionGuiada) {
      avanzarSiguientePadMedicion();
    }
  }, [selectedCompId, selectedPadId, activeScale, propagarRedSano, propagarRedActual, modoMedicionGuiada, avanzarSiguientePadMedicion, playBeep]);

  // ¿Se está midiendo este pad con las puntas al revés? Solo en diodo, y se apaga al pasar a otro pad
  const puntoActual = selectedCompId && selectedPadId ? `${selectedCompId}__${selectedPadId}` : null;
  if (puntoInvertido !== null && (puntoInvertido !== puntoActual || activeScale !== 'diodo')) setPuntoInvertido(null);
  const puntasInvertidas = activeScale === 'diodo' && puntoActual !== null && puntoInvertido === puntoActual;

  // Guardar una lectura del multímetro en el pad activo:
  // en Estudio va al valor sano; en Diagnóstico, a la medición de prueba.
  const guardarLectura = useCallback((valorEntrada, { invertida = false, avanzar = true } = {}) => {
    const pad = componentes.find(c => c.id === selectedCompId)?.pads.find(p => p.id === selectedPadId);
    if (!pad) return;
    guardarSnapshotHistorial();
    if (puedeEditarMapa) edicionMapaRealizadaRef.current = true;
    setComponentes(prev => actualizarPadConPropagacion({
      componentes: prev,
      compId: selectedCompId,
      padId: selectedPadId,
      propiedad: (puedeEditarMapa ? getPropSano(activeScale) : getPropActual(activeScale)) + (invertida ? 'Inv' : ''),
      valor: normalizarValorMedicion(lecturaEnUnidadBase(valorEntrada, unidadLectura, activeScale)),
      propagarRedSano,
      propagarRedActual
    }));
    playBeep();
    if (avanzar && modoMedicionGuiada) {
      const enTodaLaLinea = (puedeEditarMapa ? propagarRedSano : propagarRedActual) && esRedPropagable(pad.netName);
      avanzarSiguientePadMedicion(enTodaLaLinea ? normalizarNetName(pad.netName) : null);
    }
  }, [componentes, puedeEditarMapa, selectedCompId, selectedPadId, activeScale, unidadLectura, propagarRedSano, propagarRedActual, modoMedicionGuiada, avanzarSiguientePadMedicion, playBeep, guardarSnapshotHistorial]);

  const grabarMedicionActual = useCallback((valorEntrada) => {
    guardarLectura(valorEntrada, { invertida: puntasInvertidas });
  }, [guardarLectura, puntasInvertidas]);

  const { estado: estadoHold, retener: retenerHold } = useAutoHold({
    activo: autoHoldActivo && !esModoVista,
    valor: lecturaEnVivo,
    unidad: unidadLectura,
    modo: modoLectura,
    escala: activeScale,
    punto: puntoActual && `${puntoActual}${puntasInvertidas ? '|inv' : ''}`,
    grabar: grabarMedicionActual
  });

  // Botones Grabar y OL (y tecla O)
  const grabarAMano = (valor) => {
    if (valor !== 'OL' && !perillaCoincide) {
      setAvisoHudInline({ tipo: 'aviso', texto: `${dialMismatch}: no se grabó. Pon la misma escala en los dos.` });
      return;
    }
    grabarMedicionActual(valor);
    retenerHold();
  };

  const alternarPuntasInvertidas = () => {
    if (!padActivo || activeScale !== 'diodo') return;
    if (puntasInvertidas) { setPuntoInvertido(null); return; }
    // Si en el sentido normal marcaba OL y aún no se había anotado, se anota ahora
    const normal = puedeEditarMapa ? padActivo.valorSanoDiodo : padActivo.valorActualDiodo;
    if (lecturaEnVivo === 'OL' && perillaCoincide && !hayMedicion(normal)) guardarLectura('OL', { avanzar: false });
    setPuntoInvertido(puntoActual);
  };

  const teclasMedicionRef = useRef({});
  useEffect(() => {
    teclasMedicionRef.current = !esModoVista && padActivo && !lineaSinPad && !esPadSinMedida(padActivo)
      ? { o: () => grabarAMano('OL'), i: alternarPuntasInvertidas }
      : {};
  });

  // Iniciar o reanudar medición secuencial en orden
  const iniciarMedicionGuiada = () => {
    if (padsMediblesCaraActual.length === 0) {
      setAvisoHudInline({ tipo: 'aviso', texto: 'No hay pads medibles en esta cara de la placa.' });
      return;
    }

    setModoMedicionGuiada(true);
    setAutoHoldActivo(true);
    setAvisoHudInline(null);
    setPinFpcActivoParaVincular(null);

    // 1. Si el pad actualmente seleccionado es medible, enfocarlo y mantener el punto actual
    const idxActual = padsMediblesCaraActual.findIndex(
      item => item.compId === selectedCompId && item.padId === selectedPadId
    );
    if (idxActual !== -1) {
      centrarEnComponente(padsMediblesCaraActual[idxActual].comp, selectedPadId);
      return;
    }

    // 2. Si no, seleccionar el primer pad sin medición (!medido)
    const primerPendiente = padsMediblesCaraActual.find(item => !item.medido);
    if (primerPendiente) {
      setSelectedCompId(primerPendiente.compId);
      setSelectedPadId(primerPendiente.padId);
      centrarEnComponente(primerPendiente.comp, primerPendiente.padId);
      return;
    }

    // 3. Si todos están medidos, avisar inline en el HUD ofreciendo reiniciar desde el pad 1 (sin window.confirm)
    setAvisoHudInline({
      tipo: 'completado',
      texto: '¡Todos los pads ya tienen medición!',
      accionLabel: 'Reiniciar desde Pad 1',
      onAccion: () => {
        setSelectedCompId(padsMediblesCaraActual[0].compId);
        setSelectedPadId(padsMediblesCaraActual[0].padId);
        centrarEnComponente(padsMediblesCaraActual[0].comp, padsMediblesCaraActual[0].padId);
        setAvisoHudInline(null);
      }
    });
  };

  // Estampar pin de FPC seleccionado en un pad de la placa
  const estamparPinFpcEnPad = (comp, pad) => {
    if (!pinFpcActivoParaVincular) return;
    guardarSnapshotHistorial();

    const pin = pinFpcActivoParaVincular;
    const propS = getPropSano(activeScale);
    const propA = getPropActual(activeScale);
    const dest = pin.destinoTransferencia || destinoTransferenciaFpc;

    const extraProps = {
      fpcRef: {
        fpcId: String(pin.conectorId),
        pinId: pin.id,
        fpcNombre: pin.conectorNombre,
        pinNombre: pin.nombre
      }
    };

    // Protección estricta de NetName: Si el pad destino ya tiene un netName válido (no vacío ni '---'),
    // NUNCA se sobrescribe silenciosamente; se conserva el netName del pad y solo se transfiere la medición y fpcRef.
    const netActual = (pad.netName || '').trim();
    const padTieneNetValido = netActual !== '' && netActual !== '---';
    if (!padTieneNetValido && pin.nombre && pin.nombre.trim() !== '') {
      extraProps.netName = pin.nombre;
      extraProps.categoria = pin.categoria || deducirCategoriaDeNet(pin.nombre);
      extraProps.tipo = pin.tipo || 'DATA';
    }

    // Transferir todas las escalas disponibles del pin FPC sin sobrescribir con '---' valores existentes
    const conectorOrigen = conectoresFpc.find(c => String(c.id) === String(pin.conectorId));
    const pinOriginal = conectorOrigen?.pines?.find(p => String(p.id) === String(pin.id)) || pin;
    ['diodo', 'voltio', 'ua', 'ohmio'].forEach(escId => {
      const pS = getPropSano(escId);
      const pA = getPropActual(escId);
      const infoEsc = obtenerValoresPinFpc(pinOriginal, escId);
      if (dest === 'valorSano' || dest === 'ambos') {
        if (infoEsc.valorSano && infoEsc.valorSano !== '---') {
          extraProps[pS] = infoEsc.valorSano;
        }
      }
      if (dest === 'valorActual' || dest === 'ambos') {
        if (infoEsc.valorActual && infoEsc.valorActual !== '---') {
          extraProps[pA] = infoEsc.valorActual;
        }
      }
    });

    const propPrincipal = dest === 'valorActual' ? propA : propS;
    const valorPrincipal = extraProps[propPrincipal];

    setComponentes(prev => {
      if (valorPrincipal && valorPrincipal !== '---') {
        return actualizarPadConPropagacion({
          componentes: prev,
          compId: comp.id,
          padId: pad.id,
          propiedad: propPrincipal,
          valor: valorPrincipal,
          propagarRedSano,
          propagarRedActual,
          extraProps
        });
      }
      // Si en la escala activa el pin FPC no tenía valor, aplicar extraProps solo al pad sin borrar la red con '---'
      return prev.map(c => {
        if (c.id !== comp.id) return c;
        return {
          ...c,
          pads: c.pads.map(p => (p.id === pad.id ? { ...p, ...extraProps } : p))
        };
      });
    });

    setSelectedCompId(comp.id);
    setSelectedPadId(pad.id);
    playBeep();
  };

  // Aplicar emparejamiento automático FPC <-> Boardview
  const handleAplicarAutoMatch = ({ soloVacios }) => {
    guardarSnapshotHistorial();
    const resultado = autoMatchFpcBoardview({
      conectoresFpc,
      componentes,
      fpcId: fpcSeleccionadoId,
      escala: activeScale,
      destino: destinoTransferenciaFpc,
      soloVacios
    });

    setComponentes(resultado.componentesActualizados);
    playBeep();
    setAvisoHudInline({
      tipo: 'exito',
      texto: ` Se vincularon ${resultado.coincidenciasCount} pads con el FPC seleccionado.`
    });
  };

  const actualizarPropiedadPad = (padId, prop, valor, extraCategoria = null, compIdObjetivo = null) => {
    const cId = compIdObjetivo || selectedCompId;
    if (!cId) return;
    edicionMapaRealizadaRef.current = true;

    // Si es propiedad de medición (sano o actual), usar actualizador central con propagación
    const esPropSano = prop.startsWith('valorSano');
    const esPropActual = prop.startsWith('valorActual');

    if (esPropSano || esPropActual) {
      const valNorm = normalizarValorMedicion(valor);

      setComponentes(prev => actualizarPadConPropagacion({
        componentes: prev,
        compId: cId,
        padId,
        propiedad: prop,
        valor: valNorm,
        propagarRedSano,
        propagarRedActual
      }));
      return;
    }

    const valLimpio = String(valor || '').trim().toUpperCase();
    const catDeducida = extraCategoria || deducirCategoriaDeNet(valLimpio);

    setComponentes(prev => prev.map(comp => {
      const esCompActivo = comp.id === cId;
      const tieneMismaNet = prop === 'netName' && esRedPropagable(valLimpio) && comp.pads.some(p => normalizarNetName(p.netName) === normalizarNetName(valLimpio));

      if (!esCompActivo && !tieneMismaNet) return comp;

      let nuevosPads = comp.pads.map(p => {
        // Actualizar el pad seleccionado
        if (esCompActivo && p.id === padId) {
          let actualizacion = { [prop]: valor };

          if (prop === 'tipo') {
            const cat = extraCategoria || deducirCategoriaDeNet(valor, p);
            actualizacion.categoria = cat;
            if (valor === 'GND') {
              actualizacion = {
                ...actualizacion,
                netName: 'GND',
                categoria: 'tierra',
                valorSanoDiodo: '0.000',
                valorSanoVoltio: '0.000',
                valorSanoUa: '0',
                valorSanoOhmio: '0',
                valorActualDiodo: '0.000',
                valorActualVoltio: '0.000',
                valorActualUa: '0',
                valorActualOhmio: '0'
              };
            } else if (valor === 'NC') {
              actualizacion.netName = 'NC';
              actualizacion.categoria = 'tierra';
            } else {
              actualizacion.tipo = cat;
              if (p.netName === 'GND' || p.tipo === 'GND') {
                actualizacion.valorActualDiodo = '---';
                actualizacion.valorSanoDiodo = '---';
              }
            }
          } else if (prop === 'netName') {
            return padConLinea(p, valor, catDeducida);
          }

          return { ...p, ...actualizacion };
        }

        return p;
      });
      // Los demás pads de esa misma línea toman su categoría; los que no tienen nombre no se tocan
      if (prop === 'netName') nuevosPads = igualarCategoria(nuevosPads, valLimpio, catDeducida);

      return {
        ...comp,
        pads: nuevosPads
      };
    }));

    // Opción A: Si se asignó un netName propagable a un pad y esa red está en modo Manual,
    // conectarlo automáticamente al pad más cercano de esa misma red.
    if (prop === 'netName' && esRedPropagable(valor)) {
      const compObj = componentes.find(c => c.id === cId);
      const padObj = compObj?.pads.find(p => p.id === padId);
      if (compObj && padObj) {
        setRutasRedes(prev => autoConectarPadEnRedManual(prev, componentes, compObj, padObj, valor));
      }
    }
  };

  const ejecutarEliminacionComponente = (id) => {
    if (!puedeEditarMapa) return;
    const compObj = componentes.find(c => c.id === id);
    if (!compObj) return;
    guardarSnapshotHistorial();
    const padKeysEliminados = new Set((compObj.pads || []).map(p => crearPadKey(compObj.id, p.id)));
    setComponentes(prev => prev.filter(c => c.id !== id));
    setRutasRedes(prev => repararRutasTrasEliminarPads(prev, padKeysEliminados));
    if (selectedCompId === id) {
      setSelectedCompId(null);
      setSelectedPadId(null);
    }
    setConfirmarEliminarCompId(null);
    if (modoFusionPadOrigen?.compId === id) setModoFusionPadOrigen(null);
    setAvisoHudInline({
      tipo: 'exito',
      texto: `Componente "${compObj.nombre}" eliminado. Pistas adyacentes preservadas (Ctrl+Z para deshacer).`
    });
  };

  // Opción 2: Fusionar 2 componentes de 1 pad en un único componente SMD de 2 pines
  // preservando ambos netName, mediciones de las 4 escalas y migrando las pistas en rutasRedes.
  const fusionarDosPadsEnSmd = (compOrigenId, compDestinoId, tipoDestino = 'Resistencia') => {
    if (!puedeEditarMapa || !compOrigenId || !compDestinoId || compOrigenId === compDestinoId) return;
    const compA = componentes.find(c => c.id === compOrigenId);
    const compB = componentes.find(c => c.id === compDestinoId);
    if (!compA || !compB) return;

    if ((compA.cara || 'A') !== (compB.cara || 'A')) {
      setAvisoHudInline({ tipo: 'alerta', texto: 'Ambos pads deben estar en la misma cara de la placa para fusionarlos.' });
      return;
    }
    if ((compA.pads?.length || 0) !== 1 || (compB.pads?.length || 0) !== 1) {
      setAvisoHudInline({ tipo: 'alerta', texto: 'Selecciona un segundo componente de 1 solo pad para fusionar.' });
      return;
    }

    const padA = compA.pads[0];
    const padB = compB.pads[0];
    const ax1 = compA.x + padA.x_rel;
    const ay1 = compA.y + padA.y_rel;
    const ax2 = ax1 + padA.w;
    const ay2 = ay1 + padA.h;

    const bx1 = compB.x + padB.x_rel;
    const by1 = compB.y + padB.y_rel;
    const bx2 = bx1 + padB.w;
    const by2 = by1 + padB.h;

    const minX = Math.min(ax1, bx1);
    const minY = Math.min(ay1, by1);
    const maxX = Math.max(ax2, bx2);
    const maxY = Math.max(ay2, by2);

    const prefix = TIPO_ABREVIATURAS[tipoDestino] || 'R';
    const nombreNuevo = siguienteDesignador(componentesModelo(), prefix);
    const nuevoId = `smd_${Date.now()}`;

    const nuevoComp = {
      id: nuevoId,
      nombre: nombreNuevo,
      tipo: tipoDestino,
      cara: compA.cara || 'A',
      x: Math.round(minX),
      y: Math.round(minY),
      w: Math.max(10, Math.round(maxX - minX)),
      h: Math.max(10, Math.round(maxY - minY)),
      pads: [
        {
          ...padA,
          id: '1',
          x_rel: Math.round(ax1 - minX),
          y_rel: Math.round(ay1 - minY)
        },
        {
          ...padB,
          id: '2',
          x_rel: Math.round(bx1 - minX),
          y_rel: Math.round(by1 - minY)
        }
      ]
    };

    const mapaReemplazo = {
      [crearPadKey(compA.id, padA.id)]: crearPadKey(nuevoId, '1'),
      [crearPadKey(compB.id, padB.id)]: crearPadKey(nuevoId, '2')
    };

    guardarSnapshotHistorial();
    setComponentes(prev => [
      ...prev.filter(c => c.id !== compA.id && c.id !== compB.id),
      nuevoComp
    ]);
    setRutasRedes(prev => migrarRutasPorReemplazoPadKeys(prev, mapaReemplazo));
    setSelectedCompId(nuevoId);
    setSelectedPadId('1');
    setModoFusionPadOrigen(null);
    setAvisoHudInline({
      tipo: 'exito',
      texto: `Pads fusionados en ${tipoDestino} "${nombreNuevo}". Redes, mediciones y pistas conservadas (Ctrl+Z para deshacer).`
    });
  };

  const resultadosBusqueda = useMemo(() => {
    if (!busqueda.trim()) return [];
    const q = busqueda.trim().toLowerCase();
    // Primero los nombres que empiezan por lo escrito, para que el límite de 10 no los deje fuera
    const orden = (c) => { const n = c.nombre.toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : 2; };
    return [...componentes, ...(otraPlaca?.componentes || [])].filter(c =>
      c.nombre.toLowerCase().includes(q) ||
      c.tipo.toLowerCase().includes(q) ||
      c.pads.some(p =>
        (p.netName || '').toLowerCase().includes(q) ||
        `${c.nombre}.${etiquetaPad(p)}`.toLowerCase().includes(q)
      ) ||
      lineasPendientes(c).some(p => p.red.toLowerCase().includes(q))
    ).sort((a, b) => orden(a) - orden(b)).slice(0, 10);
  }, [componentes, otraPlaca, busqueda]);
  const lugarDePieza = (c) => (otraPlaca?.componentes.includes(c) ? otraPlaca.nombre : `Cara ${c.cara || 'A'}`);
  const lineasBusqueda = useMemo(
    () => (busqueda.trim() ? buscarLineas([...componentes, ...(otraPlaca?.componentes || [])], busqueda) : []),
    [componentes, otraPlaca, busqueda]
  );
  const verLineaBuscada = (red) => {
    const puntos = puntosDeLinea([...componentes, ...(otraPlaca?.componentes || [])], red);
    const deEstaCara = (p) => componentes.includes(p.comp) && (p.comp.cara || 'A') === caraPlaca;
    const punto = puntos.find(p => p.pad && deEstaCara(p)) || puntos.find(deEstaCara) || puntos[0];
    setMostrarResultadosBusqueda(false);
    setBusqueda('');
    // Mismo camino que al elegir una línea en el esquema: también enfoca en 3D
    marcarEnPlacaRef.current({ tipo: 'linea', nombre: lineasPendientes(punto.comp).find(p => normalizarNetName(p.red) === red)?.red || red, pads: puntos }, punto);
  };

  const renderTextosInteligentes = (comp) => {
    if (comp.tipo === 'IC' || comp.tipo === 'Conector') return null; // su encapsulado ya lleva el nombre
    const pad1 = comp.pads.find(p => p.id === '1');
    const pad2 = comp.pads.find(p => p.id === '2');
    if (!pad1 || !pad2) return null;

    // Hueco libre entre los dos pads, para no tapar sus números
    const [a, b] = pad1.x_rel + pad1.y_rel <= pad2.x_rel + pad2.y_rel ? [pad1, pad2] : [pad2, pad1];
    const huecoX = b.x_rel - (a.x_rel + a.w);
    const huecoY = b.y_rel - (a.y_rel + a.h);
    let area = { x: comp.x, y: comp.y, w: comp.w, h: comp.h };
    const huecoMinimo = Math.min(2, Math.min(comp.w, comp.h) * 0.2);
    if (huecoX > huecoMinimo && huecoX >= huecoY) area = { ...area, x: comp.x + a.x_rel + a.w, w: huecoX };
    else if (huecoY > huecoMinimo) area = { ...area, y: comp.y + a.y_rel + a.h, h: huecoY };

    return (
      <g opacity={showComponentNames ? 1 : 0} style={{ transition: 'opacity 0.2s' }}>
        <EtiquetaPieza {...area} texto={comp.nombre} />
      </g>
    );
  };

  // --- Gestión de Topología y Rutas Ortogonales Manuales por Red ---
  const rutaNetKeyActiva = useMemo(() => {
    if (!activeNetName || !esRedPropagable(activeNetName)) return null;
    return `${caraPlaca}__${normalizarNetName(activeNetName)}`;
  }, [activeNetName, caraPlaca]);

  const configRutaRedActiva = useMemo(() => {
    if (!rutaNetKeyActiva) return normalizarConfigRutaNet(null);
    return normalizarConfigRutaNet(rutasRedes?.[rutaNetKeyActiva]);
  }, [rutaNetKeyActiva, rutasRedes]);

  // Limpiar pad origen si cambia la red activa
  useEffect(() => {
    setPadOrigenConexion(null);
    if (!activeNetName || !esRedPropagable(activeNetName)) {
      setModoConectarPistas(false);
    }
  }, [activeNetName]);

  const actualizarRutaArista = useCallback((rutaNetKey, edgeKey, nuevosNodos) => {
    const cfgPrev = normalizarConfigRutaNet(rutasRedes?.[rutaNetKey]);
    const prevNodos = cfgPrev.nodos?.[edgeKey] ?? null;
    const nextNodos = nuevosNodos ?? null;
    if (JSON.stringify(prevNodos) === JSON.stringify(nextNodos)) return;

    guardarSnapshotHistorial();
    setRutasRedes(prev => {
      const copia = { ...prev };
      const cfg = normalizarConfigRutaNet(copia[rutaNetKey]);
      const nuevosNodosMap = { ...(cfg.nodos || {}) };
      if (nuevosNodos === null) {
        delete nuevosNodosMap[edgeKey];
      } else {
        nuevosNodosMap[edgeKey] = nuevosNodos;
      }

      const nextEntry = {
        _modo: cfg.modo,
        ...(cfg.modo === 'manual' && Array.isArray(cfg.aristas) ? { _aristas: cfg.aristas } : {}),
        _nodos: nuevosNodosMap,
        _sentido: cfg.sentido
      };
      copia[rutaNetKey] = nextEntry;
      return copia;
    });
  }, [rutasRedes, guardarSnapshotHistorial]);

  const cambiarModoTopologiaRed = useCallback((nuevoModo) => {
    if (!rutaNetKeyActiva || !activeNetName) return;
    guardarSnapshotHistorial();
    setModoConectarPistas(false);
    setPadOrigenConexion(null);
    setRutasRedes(prev => {
      const copia = { ...prev };
      const cfg = normalizarConfigRutaNet(copia[rutaNetKeyActiva]);
      if (nuevoModo === 'manual') {
        const netNorm = normalizarNetName(activeNetName);
        const puntosRed = [];
        componentesVisibles.forEach(c => {
          (c.pads || []).forEach(p => {
            if (p && esRedPropagable(p.netName) && normalizarNetName(p.netName) === netNorm) {
              puntosRed.push({
                padKey: `${c.id}:${p.id}`,
                x: c.x + p.x_rel + p.w / 2,
                y: c.y + p.y_rel + p.h / 2
              });
            }
          });
        });
        const { aristas } = resolverAristasRed(puntosRed, copia[rutaNetKeyActiva]);
        copia[rutaNetKeyActiva] = {
          _modo: 'manual',
          _aristas: aristas.map(a => a.edgeKey),
          _nodos: cfg.nodos || {},
          _sentido: cfg.sentido
        };
      } else {
        copia[rutaNetKeyActiva] = {
          _modo: nuevoModo,
          _nodos: cfg.nodos || {},
          _sentido: cfg.sentido
        };
      }
      return copia;
    });
    const etiqueta = nuevoModo === 'secuencial' ? ' Secuencial (1→N)' : (nuevoModo === 'mst' ? ' Auto (MST)' : ' Manual');
    setAvisoHudInline({
      tipo: 'exito',
      texto: `Pista ${activeNetName}: modo ${etiqueta} aplicado.`
    });
  }, [rutaNetKeyActiva, activeNetName, componentesVisibles, guardarSnapshotHistorial]);

  const eliminarAristaRed = useCallback((rutaNetKey, edgeKey, aristasActualesKeys = []) => {
    guardarSnapshotHistorial();
    setRutasRedes(prev => {
      const copia = { ...prev };
      const cfg = normalizarConfigRutaNet(copia[rutaNetKey]);
      const nuevasAristas = (Array.isArray(aristasActualesKeys) ? aristasActualesKeys : [])
        .filter(k => k !== edgeKey);
      const nuevosNodos = { ...(cfg.nodos || {}) };
      delete nuevosNodos[edgeKey];
      copia[rutaNetKey] = {
        _modo: 'manual',
        _aristas: nuevasAristas,
        _nodos: nuevosNodos,
        _sentido: cfg.sentido
      };
      return copia;
    });
    setAvisoHudInline({
      tipo: 'info',
      texto: ' Tramo eliminado (los pads y mediciones siguen intactos). Ctrl+Z para deshacer.'
    });
  }, [guardarSnapshotHistorial]);

  const resetearNodosAristaRed = useCallback((rutaNetKey, edgeKey) => {
    actualizarRutaArista(rutaNetKey, edgeKey, null);
    setAvisoHudInline({
      tipo: 'exito',
      texto: '↺ Codos del tramo restaurados a ortogonal automático.'
    });
  }, [actualizarRutaArista]);

  const limpiarPistasRedActiva = useCallback(() => {
    if (!rutaNetKeyActiva || !activeNetName) return;
    guardarSnapshotHistorial();
    setRutasRedes(prev => ({
      ...prev,
      [rutaNetKeyActiva]: {
        _modo: 'manual',
        _aristas: [],
        _nodos: {},
        _sentido: normalizarConfigRutaNet(prev?.[rutaNetKeyActiva]).sentido
      }
    }));
    setPadOrigenConexion(null);
    setModoConectarPistas(true);
    setAvisoHudInline({
      tipo: 'info',
      texto: ` Pistas de ${activeNetName} limpiadas. Haz clic en los pads en orden (1 → 2 → 3...) para unirlos.`
    });
  }, [rutaNetKeyActiva, activeNetName, guardarSnapshotHistorial]);

  const resetearRutasRedActiva = useCallback(() => {
    if (!rutaNetKeyActiva || !activeNetName) return;
    const cfg = normalizarConfigRutaNet(rutasRedes?.[rutaNetKeyActiva]);
    if (!cfg.nodos || Object.keys(cfg.nodos).length === 0) return;
    guardarSnapshotHistorial();
    setRutasRedes(prev => {
      const copia = { ...prev };
      const actual = normalizarConfigRutaNet(copia[rutaNetKeyActiva]);
      copia[rutaNetKeyActiva] = {
        _modo: actual.modo,
        ...(actual.modo === 'manual' && Array.isArray(actual.aristas) ? { _aristas: actual.aristas } : {}),
        _nodos: {},
        _sentido: actual.sentido
      };
      return copia;
    });
    setAvisoHudInline({
      tipo: 'exito',
      texto: `↺ Codos manuales de ${activeNetName} restaurados a trazado ortogonal limpio.`
    });
  }, [rutaNetKeyActiva, activeNetName, rutasRedes, guardarSnapshotHistorial]);

  const manejarClicPadEnModoConectar = useCallback((comp, pad) => {
    if (!modoConectarPistas || !puedeEditarMapa || !activeNetName || !rutaNetKeyActiva) return false;
    const activeNorm = normalizarNetName(activeNetName);
    const padNorm = normalizarNetName(pad?.netName);
    if (!esRedPropagable(pad?.netName) || padNorm !== activeNorm) {
      setAvisoHudInline({
        tipo: 'aviso',
        texto: ` Este pad pertenece a otra red. Selecciona un pad de ${activeNetName}.`
      });
      return true;
    }

    const padInfo = {
      padKey: `${comp.id}:${pad.id}`,
      x: comp.x + pad.x_rel + pad.w / 2,
      y: comp.y + pad.y_rel + pad.h / 2,
      compId: comp.id,
      padId: pad.id
    };

    if (!padOrigenConexion) {
      setPadOrigenConexion(padInfo);
      setAvisoHudInline({
        tipo: 'info',
        texto: ` Origen fijado en ${comp.nombre}:${etiquetaPad(pad)}. Haz clic en el siguiente pad de ${activeNetName}.`
      });
      return true;
    }

    if (padOrigenConexion.padKey === padInfo.padKey) {
      setPadOrigenConexion(null);
      setAvisoHudInline({
        tipo: 'info',
        texto: ' Origen liberado. Haz clic en otro pad para iniciar una nueva rama en "T".'
      });
      return true;
    }

    const nuevoEdgeKey = crearEdgeKey(padOrigenConexion.padKey, padInfo.padKey);

    // Calcular las aristas actuales antes de pasar a manual
    const puntosRed = [];
    componentesVisibles.forEach(c => {
      (c.pads || []).forEach(p => {
        if (p && esRedPropagable(p.netName) && normalizarNetName(p.netName) === activeNorm) {
          puntosRed.push({
            padKey: `${c.id}:${p.id}`,
            x: c.x + p.x_rel + p.w / 2,
            y: c.y + p.y_rel + p.h / 2
          });
        }
      });
    });
    const { configNet, aristas: aristasActuales } = resolverAristasRed(puntosRed, rutasRedes?.[rutaNetKeyActiva]);
    const keysActuales = aristasActuales.map(a => a.edgeKey);

    if (keysActuales.includes(nuevoEdgeKey)) {
      setPadOrigenConexion(padInfo);
      setAvisoHudInline({
        tipo: 'aviso',
        texto: ` Esos dos puntos ya están unidos (no se duplican líneas). Continuando desde ${comp.nombre}:${etiquetaPad(pad)}.`
      });
      return true;
    }

    guardarSnapshotHistorial();
    setRutasRedes(prev => {
      const copia = { ...prev };
      copia[rutaNetKeyActiva] = {
        _modo: 'manual',
        _aristas: [...keysActuales, nuevoEdgeKey],
        _nodos: configNet.nodos || {},
        _sentido: configNet.sentido || 1
      };
      return copia;
    });
    setPadOrigenConexion(padInfo);
    setAvisoHudInline({
      tipo: 'exito',
      texto: ` Tramo unido hacia ${comp.nombre}:${etiquetaPad(pad)}. Sigue haciendo clic para encadenar o Esc para terminar.`
    });
    return true;
  }, [modoConectarPistas, puedeEditarMapa, activeNetName, rutaNetKeyActiva, padOrigenConexion, componentesVisibles, rutasRedes, guardarSnapshotHistorial]);

  const invertirSentidoRedActiva = useCallback(() => {
    if (!rutaNetKeyActiva || !activeNetName) return;
    guardarSnapshotHistorial();
    let nuevoSentido = 1;
    setRutasRedes(prev => {
      const copia = { ...prev };
      const cfg = normalizarConfigRutaNet(copia[rutaNetKeyActiva]);
      nuevoSentido = cfg.sentido === -1 ? 1 : -1;
      copia[rutaNetKeyActiva] = {
        _modo: cfg.modo,
        ...(cfg.modo === 'manual' && Array.isArray(cfg.aristas) ? { _aristas: cfg.aristas } : {}),
        _nodos: cfg.nodos || {},
        _sentido: nuevoSentido
      };
      return copia;
    });
    setAvisoHudInline({
      tipo: 'exito',
      texto: `⇄ Sentido de flujo invertido en ${activeNetName} (${nuevoSentido === -1 ? 'Inverso ←' : 'Normal →'}).`
    });
  }, [rutaNetKeyActiva, activeNetName, guardarSnapshotHistorial]);

  // --- Reproductor de Animación Secuencial (Red Activa o Secuencia Multi-Red) ---
  const redesDisponiblesSector = useMemo(() => {
    const mapa = new globalThis.Map();
    componentesVisibles.forEach(c => {
      (c.pads || []).forEach(p => {
        if (!p || !esRedPropagable(p.netName)) return;
        const norm = normalizarNetName(p.netName);
        if (!mapa.has(norm)) mapa.set(norm, { netNorm: norm, netName: p.netName, count: 0 });
        mapa.get(norm).count++;
      });
    });
    return Array.from(mapa.values()).filter(r => r.count >= 2).sort((a, b) => a.netName.localeCompare(b.netName));
  }, [componentesVisibles]);

  const buscarComponentePuente = useCallback((netA, netB) => {
    if (!netA || !netB) return null;
    const normA = normalizarNetName(netA);
    const normB = normalizarNetName(netB);
    if (!normA || !normB || normA === normB) return null;
    for (const c of componentesVisibles) {
      if (!c || !Array.isArray(c.pads)) continue;
      let tieneA = false;
      let tieneB = false;
      for (const p of c.pads) {
        if (!p || !esRedPropagable(p.netName)) continue;
        const pn = normalizarNetName(p.netName);
        if (pn === normA) tieneA = true;
        if (pn === normB) tieneB = true;
      }
      if (tieneA && tieneB) return c;
    }
    return null;
  }, [componentesVisibles]);

  const iniciarReproduccionPasos = useCallback(({ modo = 'secuencia', secuenciaId = null, nombreTitulo = 'Recorrido', pasos = [] }) => {
    if (!Array.isArray(pasos) || pasos.length === 0) return;
    const primerPaso = pasos[0];
    setReproduccionActiva({
      modo,
      secuenciaId,
      nombreTitulo,
      pasos,
      pasoIdx: 0,
      netNorm: normalizarNetName(primerPaso.netName),
      progreso: 0,
      enPuente: false,
      compPuenteId: null,
      compPuenteNombre: null,
      pausado: false,
      velocidad: 1,
      loop: true
    });
    // Seleccionar un pad de la red inicial para mantener el contexto visual
    const norm0 = normalizarNetName(primerPaso.netName);
    for (const c of componentesVisibles) {
      const pMatch = (c.pads || []).find(p => p && normalizarNetName(p.netName) === norm0);
      if (pMatch) {
        setSelectedCompId(c.id);
        setSelectedPadId(pMatch.id);
        break;
      }
    }
    if (modoHilos === 'off') setModoHilos('activo');
  }, [componentesVisibles, modoHilos]);

  const iniciarAnimacionRedActiva = useCallback(() => {
    if (!activeNetName || !esRedPropagable(activeNetName)) return;
    iniciarReproduccionPasos({
      modo: 'red',
      nombreTitulo: activeNetName,
      pasos: [{
        netName: activeNetName,
        sentido: configRutaRedActiva.sentido || 1,
        etiqueta: 'Recorrido de continuidad'
      }]
    });
  }, [activeNetName, configRutaRedActiva.sentido, iniciarReproduccionPasos]);

  // Loop ligero de animación secuencial (0% CPU cuando está detenido o pausado)
  useEffect(() => {
    if (!reproduccionActiva || reproduccionActiva.pausado) return;
    let rafId = null;
    let lastTs = performance.now();

    const tick = (now) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;

      setReproduccionActiva(prev => {
        if (!prev || prev.pausado) return prev;
        const pasos = prev.pasos || [];
        if (pasos.length === 0) return null;

        const duracionPasoMs = 1900 / (prev.velocidad || 1);
        const duracionPuenteMs = 520 / (prev.velocidad || 1);

        if (prev.enPuente) {
          const nextProg = prev.progreso + dt / duracionPuenteMs;
          if (nextProg < 1) return { ...prev, progreso: nextProg };
          const nextIdx = prev.pasoIdx + 1;
          if (nextIdx >= pasos.length) {
            if (!prev.loop) return { ...prev, enPuente: false, progreso: 1, pausado: true };
            return {
              ...prev,
              pasoIdx: 0,
              netNorm: normalizarNetName(pasos[0].netName),
              progreso: 0,
              enPuente: false,
              compPuenteId: null,
              compPuenteNombre: null
            };
          }
          return {
            ...prev,
            pasoIdx: nextIdx,
            netNorm: normalizarNetName(pasos[nextIdx].netName),
            progreso: 0,
            enPuente: false,
            compPuenteId: null,
            compPuenteNombre: null
          };
        }

        const nextProg = prev.progreso + dt / duracionPasoMs;
        if (nextProg < 1) {
          return { ...prev, progreso: nextProg };
        }

        // Paso completado: verificar si hay siguiente paso y componente puente
        const nextIdx = prev.pasoIdx + 1;
        if (nextIdx < pasos.length) {
          const puente = buscarComponentePuente(pasos[prev.pasoIdx].netName, pasos[nextIdx].netName);
          if (puente) {
            return {
              ...prev,
              progreso: 0,
              enPuente: true,
              compPuenteId: puente.id,
              compPuenteNombre: puente.nombre
            };
          }
          return {
            ...prev,
            pasoIdx: nextIdx,
            netNorm: normalizarNetName(pasos[nextIdx].netName),
            progreso: 0,
            enPuente: false,
            compPuenteId: null,
            compPuenteNombre: null
          };
        }

        if (prev.loop) {
          return {
            ...prev,
            pasoIdx: 0,
            netNorm: normalizarNetName(pasos[0].netName),
            progreso: 0,
            enPuente: false,
            compPuenteId: null,
            compPuenteNombre: null
          };
        }

        return { ...prev, progreso: 1, pausado: true };
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [Boolean(reproduccionActiva), reproduccionActiva?.pausado, buscarComponentePuente]);

  // Sincronizar selección de pad cuando la secuencia cambia de red
  useEffect(() => {
    if (!reproduccionActiva || !reproduccionActiva.netNorm) return;
    const norm = reproduccionActiva.netNorm;
    const padActualNorm = padActivo ? normalizarNetName(padActivo.netName) : '';
    if (padActualNorm === norm) return;
    for (const c of componentesVisibles) {
      const pMatch = (c.pads || []).find(p => p && normalizarNetName(p.netName) === norm);
      if (pMatch) {
        setSelectedCompId(c.id);
        setSelectedPadId(pMatch.id);
        break;
      }
    }
  }, [reproduccionActiva?.netNorm]);

  const lanzarExportacionVideo = useCallback(async (titulo, pasos) => {
    if (!puedeEditarMapa || exportandoVideoProgreso !== null) return;
    const imgUrl = capaActiva === 'esquema' && imgEsquemaUrl
      ? imgEsquemaUrl
      : (caraPlaca === 'B' ? imgPlacaCaraBUrl : imgPlacaCaraAUrl);
    const size = capaActiva === 'esquema' ? esquemaSize : placaSize;
    try {
      setExportandoVideoProgreso(1);
      await exportarVideoAnimacionBoardview({
        imgUrl,
        placaSize: size,
        componentesVisibles,
        rutasRedes,
        caraPlaca,
        pasos,
        obtenerCategoriaInfo: obtenerColorRed,
        nombreTitulo: titulo || 'Secuencia PCB',
        nombreArchivo: `${(nombreModelo || 'placa').replace(/\s+/g, '_')}_${(titulo || 'secuencia').replace(/\s+/g, '_')}.webm`,
        velocidad: reproduccionActiva?.velocidad || 1,
        onProgreso: (pct) => setExportandoVideoProgreso(pct)
      });
      setAvisoHudInline({
        tipo: 'exito',
        texto: ` Video WebM exportado correctamente (${titulo}).`
      });
    } catch (err) {
      setAvisoHudInline({
        tipo: 'alerta',
        texto: ` No se pudo exportar el video: ${err?.message || 'Error desconocido'}`
      });
    } finally {
      setExportandoVideoProgreso(null);
    }
  }, [puedeEditarMapa, exportandoVideoProgreso, capaActiva, imgEsquemaUrl, caraPlaca, imgPlacaCaraBUrl, imgPlacaCaraAUrl, esquemaSize, placaSize, componentesVisibles, rutasRedes, nombreModelo, reproduccionActiva?.velocidad, obtenerColorRed]);

  // --- Duplicado Rápido de Componente (Ctrl + D: Molde Limpio | Ctrl + Shift + D: Misma Red | +Alt: Bloqueo Eje H/V) ---
  const duplicarComponenteSeleccionado = useCallback((conMismaRed = false, bloquearEje = false) => {
    if (!puedeEditarMapa || !selectedCompId) return;
    const orig = componentes.find(c => c && c.id === selectedCompId);
    if (!orig) return;

    const cursorPos = lastMouseCanvasPosRef.current;
    let destX = cursorPos
      ? Math.round(cursorPos.x - (orig.w || 20) / 2)
      : Math.round(orig.x + 14);
    let destY = cursorPos
      ? Math.round(cursorPos.y - (orig.h || 20) / 2)
      : Math.round(orig.y + 14);

    let ejeBloqueadoLabel = '';
    if (cursorPos && bloquearEje) {
      const dx = cursorPos.x - (orig.x + (orig.w || 20) / 2);
      const dy = cursorPos.y - (orig.y + (orig.h || 20) / 2);
      if (Math.abs(dx) >= Math.abs(dy)) {
        destY = Math.round(orig.y);
        ejeBloqueadoLabel = ' [Eje H]';
      } else {
        destX = Math.round(orig.x);
        ejeBloqueadoLabel = ' [Eje V]';
      }
    } else if (cursorPos) {
      // Imán suave de 10px para alinear fácilmente en fila o columna
      if (Math.abs(destX - orig.x) <= 10) destX = Math.round(orig.x);
      if (Math.abs(destY - orig.y) <= 10) destY = Math.round(orig.y);
    }

    const nuevoComp = clonarPieza(orig, {
      modelo: reunirComponentesModelo(componentes, sectores, sectorPlaca),
      prefijo: TIPO_ABREVIATURAS[orig.tipo] || 'C',
      x: destX,
      y: destY,
      conMismaRed
    });
    nuevoComp.cara = orig.cara || caraPlaca;
    const nombreNuevo = nuevoComp.nombre;
    const redPrincipalClon = conMismaRed
      ? nuevoComp.pads.find(p => p.tipo !== 'GND' && p.tipo !== 'NC' && esRedPropagable(p.netName))?.netName
      : null;

    guardarSnapshotHistorial();
    setComponentes(prev => [...prev, nuevoComp]);
    setSelectedCompId(nuevoComp.id);
    setSelectedPadId(nuevoComp.pads[0]?.id || '1');
    setAvisoHudInline({
      tipo: 'exito',
      texto: conMismaRed
        ? ` Clon de continuidad${ejeBloqueadoLabel}: ${nombreNuevo}${redPrincipalClon ? ` (${redPrincipalClon})` : ''}`
        : ` Molde limpio${ejeBloqueadoLabel}: ${nombreNuevo}`
    });
  }, [puedeEditarMapa, selectedCompId, componentes, sectores, sectorPlaca, caraPlaca, guardarSnapshotHistorial]);

  useEffect(() => {
    duplicarCompRef.current = duplicarComponenteSeleccionado;
  }, [duplicarComponenteSeleccionado]);

  // Copia mediciones de diagnóstico a valor sano SOLO donde el sano está vacío y SOLO si el usuario lo pide.
  const copiarMedicionesASanoVacio = () => {
    guardarSnapshotHistorial();
    setComponentes(prev => copiarActualASanoVacio(prev).componentes);
    setAvisoHudInline({ tipo: 'exito', texto: 'Mediciones copiadas a valor sano. Pulsa Guardar para conservarlas (Ctrl+Z para deshacer).' });
  };

  const ejecutarGuardadoManualBoardview = async () => {
    if (!onGuardar || !puedeEditar || guardando) return false;
    const adoptada = adoptarPlacaExterna();
    if (!adoptada) return false;
    const { principal, extra } = adoptada;

    const sinSano = copiarActualASanoVacio(principal.componentes).copiados;

    const sectoresConsolidados = {
      ...sectores,
      ...extra,
      [sectorPlaca]: {
        nombre: sectorPlaca,
        imagenCaraA: imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl,
        imagenCaraB: imgPlacaCaraBUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraBUrl,
        imagenEsquema: imgEsquemaUrl,
        componentes: principal.componentes,
        rutasRedes: principal.rutasRedes || {},
        secuencias: principal.secuencias || [],
        contornoPlaca: principal.outline,
        colorPlacaBitmap: colorPlacaBitmap,
        ...(principal.ensamble ? { ensamble: principal.ensamble } : {})
      }
    };
    enviadoRef.current = [principal.componentes, principal.outline, principal.ensamble ?? null, principal.rutasRedes];
    const res = await onGuardar({
      sectores: sectoresConsolidados,
      componentes: principal.componentes,
      imagenPlacaCaraA: imgPlacaCaraAUrl,
      imagenPlacaCaraB: imgPlacaCaraBUrl,
      imagenEsquema: imgEsquemaUrl,
      sector: sectorPlaca
    });
    if (res && res.ok) {
      setAvisoHudInline({
        tipo: 'exito',
        texto: `Placa guardada en línea: ${Object.entries(sectoresConsolidados).filter(([, sec]) => sec?.componentes?.length > 0).map(([sector, sec]) => `${sector}, ${sec.componentes.length} piezas`).join('; ') || sectorPlaca}.${sinSano > 0 ? ` ${sinSano} mediciones de diagnóstico no se guardaron como valor sano.` : ''}`,
        ...(sinSano > 0 ? { accionLabel: 'Son de placa buena', onAccion: () => copiarMedicionesRef.current?.() } : {})
      });
    } else {
      enviadoRef.current = null;
      setAvisoHudInline({
        tipo: 'alerta',
        texto: `La placa no se guardó en línea: ${res?.error || 'sin respuesta'}. Sigue sin guardar; inténtalo otra vez antes de salir.`
      });
    }
    return Boolean(res?.ok);
  };

  useEffect(() => {
    guardarManualRef.current = ejecutarGuardadoManualBoardview;
    copiarMedicionesRef.current = copiarMedicionesASanoVacio;
  });

  // Guardado automático: espera a que la placa nueva ya esté en pantalla y a que termine otro guardado en curso
  useEffect(() => {
    if (!guardarPendiente || guardando) return;
    setGuardarPendiente(false);
    guardarManualRef.current?.();
  }, [guardarPendiente, guardando]);

  // --- Funciones de Gestión y Navegación de Sectores y Caras ---

  // Reasigna / Renombra un sector transfiriendo todas las fotos y SMDs sin perder datos
  const reasignarSector = (sectorOrigen, sectorDestino) => {
    if (!sectorOrigen || !sectorDestino) return;
    const origen = sectorOrigen.trim();
    const destino = sectorDestino.trim();
    if (!destino || origen === destino) return;
    if (bloquearSectorPorPlacaExterna()) return;

    const esActivo = origen === sectorPlaca;
    const datosOrigen = esActivo ? {
      nombre: destino,
      imagenCaraA: imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl,
      imagenCaraB: imgPlacaCaraBUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraBUrl,
      imagenEsquema: imgEsquemaUrl,
      componentes: componentes,
      rutasRedes: rutasRedes,
      secuencias: secuencias,
      contornoPlaca: contornoPlaca,
      colorPlacaBitmap: colorPlacaBitmap,
      ...(ensamble ? { ensamble } : {})
    } : (sectores[origen] || {
      nombre: destino,
      imagenCaraA: '',
      imagenCaraB: '',
      imagenEsquema: '',
      componentes: [],
      rutasRedes: {},
      secuencias: []
    });

    const copia = { ...sectores };
    delete copia[origen];
    copia[destino] = {
      ...datosOrigen,
      nombre: destino
    };
    // Las placas montadas sobre el sector renombrado deben seguir apuntando a él
    Object.entries(copia).forEach(([nombre, sec]) => {
      if (sec?.ensamble?.montadaEn?.sector === origen) {
        copia[nombre] = { ...sec, ensamble: { ...sec.ensamble, montadaEn: { ...sec.ensamble.montadaEn, sector: destino } } };
      }
    });

    setSectores(copia);

    if (esActivo) {
      setSectorPlaca(destino);
      if (onCambios) {
        onCambios({
          sectores: copia,
          sector: destino,
          componentes: datosOrigen.componentes,
          imagenPlacaCaraA: datosOrigen.imagenCaraA,
          imagenPlacaCaraB: datosOrigen.imagenCaraB,
          imagenEsquema: datosOrigen.imagenEsquema
        });
      }
    } else {
      if (onCambios) {
        onCambios({
          sectores: copia,
          sector: sectorPlaca,
          componentes: componentes,
          imagenPlacaCaraA: imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl,
          imagenPlacaCaraB: imgPlacaCaraBUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraBUrl,
          imagenEsquema: imgEsquemaUrl
        });
      }
    }

    setModalReasignarSector(false);
    setBannerReasignarCerrado(true);
    playBeep();
  };

  // Conmuta de sector de forma segura preservando fotos y SMDs de cada área
  const cambiarSector = (nuevoNombreSector, caraObjetivo = null) => {
    if (!nuevoNombreSector) return;
    if (nuevoNombreSector === sectorPlaca) {
      if (caraObjetivo) setCaraPlaca(caraObjetivo);
      return;
    }
    if (bloquearSectorPorPlacaExterna()) return;

    // Si el sector actual tiene foto o componentes y el sector destino no tiene datos aún, ofrecer moverlos
    const tieneDatosActual = (componentes && componentes.length > 0) || (imgPlacaCaraAUrl && imgPlacaCaraAUrl !== IMAGEN_PREDETERMINADA) || (imgPlacaCaraBUrl && imgPlacaCaraBUrl !== IMAGEN_PREDETERMINADA);
    const destinoExistente = sectores[nuevoNombreSector];
    const destinoTieneDatos = destinoExistente && (
      (destinoExistente.componentes && destinoExistente.componentes.length > 0) ||
      (destinoExistente.imagenCaraA && destinoExistente.imagenCaraA !== IMAGEN_PREDETERMINADA) ||
      (destinoExistente.imagenCaraB && destinoExistente.imagenCaraB !== IMAGEN_PREDETERMINADA)
    );

    if (tieneDatosActual && !destinoTieneDatos) {
      const deseaMover = window.confirm(
        `Has seleccionado "${nuevoNombreSector}".\n\nEl sector actual ("${sectorPlaca}") tiene fotos o componentes mapeados.\n\n¿Deseas REASIGNAR y MOVER los datos actuales a "${nuevoNombreSector}"?\n\n• Pulsa ACEPTAR si subiste la foto creyendo estar en ${nuevoNombreSector}.\n• Pulsa CANCELAR si deseas abrir ${nuevoNombreSector} como un sector nuevo y vacío.`
      );
      if (deseaMover) {
        reasignarSector(sectorPlaca, nuevoNombreSector);
        if (caraObjetivo) setCaraPlaca(caraObjetivo);
        return;
      }
    }

    // 1. Snapshot del sector que estamos abandonando
    const sectoresActualizados = {
      ...sectores,
      [sectorPlaca]: {
        nombre: sectorPlaca,
        imagenCaraA: imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl,
        imagenCaraB: imgPlacaCaraBUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraBUrl,
        imagenEsquema: imgEsquemaUrl,
        componentes: componentes,
        rutasRedes: rutasRedes,
        secuencias: secuencias,
        contornoPlaca: contornoPlaca,
        colorPlacaBitmap: colorPlacaBitmap,
        ...(ensamble ? { ensamble } : {})
      }
    };

    // 2. Obtener datos del sector destino (o inicializarlo limpio si es nuevo)
    const destino = sectoresActualizados[nuevoNombreSector] || {
      nombre: nuevoNombreSector,
      imagenCaraA: '',
      imagenCaraB: '',
      imagenEsquema: '',
      componentes: [],
      rutasRedes: {},
      secuencias: []
    };

    sectoresActualizados[nuevoNombreSector] = destino;
    setSectores(sectoresActualizados);

    // 3. Cargar en estados reactivos del visor
    setCadOutline([]);
    setSectorPlaca(nuevoNombreSector);
    setImgPlacaCaraAUrl(destino.imagenCaraA || IMAGEN_PREDETERMINADA);
    setImgPlacaCaraBUrl(destino.imagenCaraB || '');
    // Una placa sin foto apaga "Mostrar Foto"; al ir a un sector con foto se vuelve a encender
    if ([destino.imagenCaraA, destino.imagenCaraB].some(img => img && img !== IMAGEN_PREDETERMINADA)) setShowPlaca(true);
    setImgEsquemaUrl(destino.imagenEsquema || '');
    setComponentes(Array.isArray(destino.componentes) ? destino.componentes : []);
    setRutasRedes(destino.rutasRedes || {});
    setSecuencias(Array.isArray(destino.secuencias) ? destino.secuencias : []);
    setContornoPlaca(Array.isArray(destino.contornoPlaca) ? destino.contornoPlaca : []);
    setColorPlacaBitmap(destino.colorPlacaBitmap || '#1c1f26');
    setEnsamble(destino.ensamble || null);
    setHistorialComps([]);
    setFuturoComps([]);
    if (caraObjetivo) {
      setCaraPlaca(caraObjetivo);
    }
    setSelectedCompId(null);
    setSelectedPadId('1');

    // 4. Notificar cambios hacia la app
    if (onCambios) {
      onCambios({
        sectores: sectoresActualizados,
        sector: nuevoNombreSector,
        yaGuardado: !sinEmitirRef.current,
        componentes: Array.isArray(destino.componentes) ? destino.componentes : [],
        imagenPlacaCaraA: destino.imagenCaraA || '',
        imagenPlacaCaraB: destino.imagenCaraB || '',
        imagenEsquema: destino.imagenEsquema || ''
      });
      sinEmitirRef.current = false; // ese aviso ya llevó lo que faltaba
    }
  };

  // Eliminar un sector
  const eliminarSector = (nombreAEliminar) => {
    if (bloquearSectorPorPlacaExterna()) return;
    if (Object.keys(sectores).length <= 1) {
      alert('Debe existir al menos un sector en la placa.');
      return;
    }
    if (window.confirm(`¿Estás seguro de eliminar el sector "${nombreAEliminar}" y sus componentes?`)) {
      const copia = { ...sectores };
      delete copia[nombreAEliminar];
      setSectores(copia);
      if (sectorPlaca === nombreAEliminar) {
        const primerDisp = Object.keys(copia)[0];
        cambiarSector(primerDisp);
      } else onCambios?.({ sectores: copia });
    }
  };

  // Metadatos de todos los sectores registrados en memoria
  const listaSectoresRegistrados = useMemo(() => {
    return Object.keys(sectores).map(key => {
      const sec = sectores[key] || {};
      const esActual = key === sectorPlaca;
      const comps = esActual ? componentes : (Array.isArray(sec.componentes) ? sec.componentes : []);
      const imgA = esActual ? imgPlacaCaraAUrl : (sec.imagenCaraA || '');
      const imgB = esActual ? imgPlacaCaraBUrl : (sec.imagenCaraB || '');
      const hasImgA = imgA && imgA !== IMAGEN_PREDETERMINADA && imgA !== '';
      const hasImgB = imgB && imgB !== IMAGEN_PREDETERMINADA && imgB !== '';
      const compsA = comps.filter(c => (c.cara || 'A') === 'A').length;
      const compsB = comps.filter(c => (c.cara || 'A') === 'B').length;
      const tieneDatos = comps.length > 0 || hasImgA || hasImgB;

      return {
        nombre: key,
        compsTotal: comps.length,
        compsA,
        compsB,
        hasImgA,
        hasImgB,
        tieneDatos,
        esActual
      };
    });
  }, [sectores, sectorPlaca, componentes, imgPlacaCaraAUrl, imgPlacaCaraBUrl]);

  // Sectores verdaderamente mapeados / disponibles (con datos o actualmente seleccionado)
  const sectoresDisponibles = useMemo(() => {
    return listaSectoresRegistrados.filter(s => s.tieneDatos || s.esActual);
  }, [listaSectoresRegistrados]);

  // Información del sector actualmente visible en pantalla
  const sectorActivoInfo = useMemo(() => {
    return listaSectoresRegistrados.find(s => s.nombre === sectorPlaca) || {
      nombre: sectorPlaca,
      compsTotal: componentes.length,
      compsA: componentes.filter(c => (c.cara || 'A') === 'A').length,
      compsB: componentes.filter(c => (c.cara || 'A') === 'B').length,
      hasImgA: activeImgPlacaUrl !== IMAGEN_PREDETERMINADA,
      hasImgB: !!imgPlacaCaraBUrl,
      tieneDatos: componentes.length > 0 || (activeImgPlacaUrl !== IMAGEN_PREDETERMINADA)
    };
  }, [listaSectoresRegistrados, sectorPlaca, componentes, activeImgPlacaUrl, imgPlacaCaraBUrl]);

  return (
    <div style={{
      ...styles.container,
      ...(esModoVista ? { backgroundColor: '#090a0c', borderColor: '#1f242d', boxShadow: 'none' } : {}),
      ...(fullscreen ? { borderRadius: 0, border: 'none' } : {})
    }}>
      {/* 1. BARRA SUPERIOR: ESTÁNDAR IDE MATE EN MODO CONSULTA | COMPLETA EN DIAGNÓSTICO/ESTUDIO */}
      {esModoVista ? (
        <>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '0 12px',
            height: '40px',
            backgroundColor: '#111317',
            borderBottom: '1px solid #1f242d',
            flexShrink: 0
          }}>
            {/* Izquierda: Identidad + Modelo + Conmutador de Modos */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#e5e7eb', display: 'inline-flex', alignItems: 'center', gap: '6px', letterSpacing: '0.01em' }}>
                <Map size={14} color="#60a5fa" /> Boardview
              </span>
              {nombreModelo && (
                <span style={{
                  fontSize: '0.72rem',
                  padding: '2px 8px',
                  borderRadius: '5px',
                  backgroundColor: '#161920',
                  color: '#cbd5e1',
                  fontWeight: 600,
                  border: '1px solid #1f242d',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '190px'
                }}>
                  {nombreModelo}
                </span>
              )}

              <div style={{ display: 'flex', backgroundColor: '#090a0c', padding: '2px', borderRadius: '6px', border: '1px solid #1f242d' }}>
                <button
                  type="button"
                  onClick={() => cambiarModoOperacion('vista')}
                  style={{
                    padding: '3px 9px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: '#1f242d',
                    color: '#f3f4f6',
                    fontWeight: 600,
                    fontSize: '0.71rem',
                    cursor: 'pointer'
                  }}
                >
                  Consulta
                </button>
                <button
                  type="button"
                  onClick={() => cambiarModoOperacion('diagnostico')}
                  style={{
                    padding: '3px 9px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: 'transparent',
                    color: '#8b92a5',
                    fontWeight: 600,
                    fontSize: '0.71rem',
                    cursor: 'pointer'
                  }}
                >
                  Diagnóstico
                </button>
                {puedeEditar && (
                  <button
                    type="button"
                    onClick={() => cambiarModoOperacion('mapeo')}
                    style={{
                      padding: '3px 9px',
                      borderRadius: '4px',
                      border: 'none',
                      backgroundColor: 'transparent',
                      color: '#8b92a5',
                      fontWeight: 600,
                      fontSize: '0.71rem',
                      cursor: 'pointer'
                    }}
                  >
                    Estudio
                  </button>
                )}
              </div>
            </div>

            {/* Centro: Omnibox Ctrl+K */}
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '380px' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: '#090a0c',
                border: '1px solid #1f242d',
                borderRadius: '6px',
                padding: '3px 8px'
              }}>
                <Search size={13} color="#6b7280" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Buscar componente, pad o línea (U1425, PP_VDD...)"
                  value={busqueda}
                  onChange={(e) => { setBusqueda(e.target.value); setMostrarResultadosBusqueda(true); }}
                  onFocus={() => setMostrarResultadosBusqueda(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && resultadosBusqueda.length + lineasBusqueda.length > 0) {
                      const q = busqueda.trim().toLowerCase();
                      if (lineasBusqueda.length > 0 && !resultadosBusqueda[0]?.nombre.toLowerCase().startsWith(q)) verLineaBuscada(lineasBusqueda[0].red);
                      else centrarEnComponente(resultadosBusqueda[0]);
                    } else if (e.key === 'Escape') {
                      setMostrarResultadosBusqueda(false);
                      searchInputRef.current?.blur();
                    }
                  }}
                  style={{
                    backgroundColor: 'transparent',
                    border: 'none',
                    color: '#e5e7eb',
                    fontSize: '0.74rem',
                    outline: 'none',
                    width: '100%',
                    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
                  }}
                />
                {busqueda ? (
                  <button
                    type="button"
                    onClick={() => { setBusqueda(''); setMostrarResultadosBusqueda(false); }}
                    style={{ background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', padding: 0, display: 'flex' }}
                  >
                    <X size={12} />
                  </button>
                ) : (
                  <span style={{
                    fontSize: '0.62rem',
                    color: '#6b7280',
                    backgroundColor: '#161920',
                    border: '1px solid #1f242d',
                    borderRadius: '4px',
                    padding: '1px 5px',
                    fontFamily: "Consolas, 'JetBrains Mono', monospace",
                    whiteSpace: 'nowrap'
                  }}>
                    Ctrl K
                  </span>
                )}
              </div>

              {mostrarResultadosBusqueda && (
                <ResultadosBusqueda
                  lineas={lineasBusqueda}
                  piezas={resultadosBusqueda}
                  lugarDe={lugarDePieza}
                  onLinea={verLineaBuscada}
                  onPieza={centrarEnComponente}
                  estilo={{ ...styles.searchResultsDropdown, width: '100%', maxHeight: '320px' }}
                />
              )}
            </div>

            {/* Derecha: Split View (Placa+Esquema | Placa | Esquema) + Inspector + Cerrar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <div style={{ display: 'flex', backgroundColor: '#090a0c', padding: '2px', borderRadius: '6px', border: '1px solid #1f242d' }}>
                <button
                  type="button"
                  onClick={() => setLayoutConsulta('placa_esquema')}
                  style={{
                    padding: '3px 8px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: layoutConsulta === 'placa_esquema' ? '#1f242d' : 'transparent',
                    color: layoutConsulta === 'placa_esquema' ? '#f3f4f6' : '#8b92a5',
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Placa + esquema
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutConsulta('placa')}
                  style={{
                    padding: '3px 8px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: layoutConsulta === 'placa' ? '#1f242d' : 'transparent',
                    color: layoutConsulta === 'placa' ? '#f3f4f6' : '#8b92a5',
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Placa
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutConsulta('esquema')}
                  style={{
                    padding: '3px 8px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: layoutConsulta === 'esquema' ? '#1f242d' : 'transparent',
                    color: layoutConsulta === 'esquema' ? '#f3f4f6' : '#8b92a5',
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Esquema
                </button>
              </div>

              <button
                type="button"
                onClick={() => setModalAyudaAbierto(true)}
                style={{
                  padding: '4px 7px',
                  borderRadius: '6px',
                  border: '1px solid #1f242d',
                  backgroundColor: modalAyudaAbierto ? '#1a2232' : '#161920',
                  color: modalAyudaAbierto ? '#60a5fa' : '#9ca3af',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title="Documentación interactiva y buscador de funciones / atajos"
              >
                <HelpCircle size={14} />
              </button>

              <button
                type="button"
                onClick={alternarInspector}
                style={{
                  padding: '4px 7px',
                  borderRadius: '6px',
                  border: '1px solid #1f242d',
                  backgroundColor: inspectorConsultaAbierto ? '#1a2232' : '#161920',
                  color: inspectorConsultaAbierto ? '#60a5fa' : '#8b92a5',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title="Mostrar / ocultar inspector derecho"
              >
                <PanelRight size={14} />
              </button>

              {onCerrar && (
                <button
                  type="button"
                  onClick={cerrarVisor}
                  style={{
                    padding: '4px 7px',
                    borderRadius: '6px',
                    border: '1px solid #1f242d',
                    backgroundColor: '#161920',
                    color: '#9ca3af',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                  title="Cerrar visor"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          {/* Sub-barra limpia del viewport en Modo Consulta */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            padding: '0 12px',
            minHeight: '34px',
            backgroundColor: '#0d0f13',
            borderBottom: '1px solid #1f242d',
            flexShrink: 0,
            flexWrap: 'wrap'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <select
                value={viendoTodas ? TODAS_LAS_PLACAS : sectorPlaca}
                onChange={(e) => elegirSector(e.target.value)}
                style={{
                  backgroundColor: '#161920',
                  color: '#e5e7eb',
                  border: '1px solid #1f242d',
                  borderRadius: '5px',
                  padding: '2px 8px',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  maxWidth: '210px'
                }}
                title="Elegir qué placa se ve"
              >
                {puedeVerTodas && <option value={TODAS_LAS_PLACAS}>Todas las placas</option>}
                {sectoresDisponibles.map(sec => (
                  <option key={sec.nombre} value={sec.nombre}>
                    {sec.nombre} ({sec.compsTotal})
                  </option>
                ))}
              </select>

              <div style={{ display: 'flex', backgroundColor: '#090a0c', padding: '2px', borderRadius: '5px', border: '1px solid #1f242d' }}>
                <button
                  type="button"
                  onClick={() => {
                    mostrarCara('A');
                    const compA = componentes.find(c => (c.cara || 'A') === 'A');
                    if (compA) { setSelectedCompId(compA.id); setSelectedPadId('1'); } else setSelectedCompId(null);
                  }}
                  style={{
                    padding: '2px 8px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: caraPlaca === 'A' ? '#1f242d' : 'transparent',
                    color: caraPlaca === 'A' ? '#f3f4f6' : '#8b92a5',
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Cara A {sectorActivoInfo.compsA > 0 ? `(${sectorActivoInfo.compsA})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    mostrarCara('B');
                    const compB = componentes.find(c => c.cara === 'B');
                    if (compB) { setSelectedCompId(compB.id); setSelectedPadId('1'); } else setSelectedCompId(null);
                  }}
                  style={{
                    padding: '2px 8px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: caraPlaca === 'B' ? '#1f242d' : 'transparent',
                    color: caraPlaca === 'B' ? '#f3f4f6' : '#8b92a5',
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Cara B {sectorActivoInfo.compsB > 0 ? `(${sectorActivoInfo.compsB})` : ''}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setModalExploradorSectores(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '3px 8px',
                  borderRadius: '5px',
                  border: '1px solid #1f242d',
                  backgroundColor: '#161920',
                  color: '#9ca3af',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <FolderOpen size={12} /> Sectores
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {/* Conmutador 2D | 3D */}
              <div style={{ display: 'flex', backgroundColor: '#090a0c', padding: '2px', borderRadius: '5px', border: '1px solid #1f242d' }}>
                <button
                  type="button"
                  onClick={() => setModoDimension('2d')}
                  style={{
                    padding: '2px 8px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: modoDimension === '2d' ? '#1f242d' : 'transparent',
                    color: modoDimension === '2d' ? '#f3f4f6' : '#8b92a5',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  2D
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModoDimension('3d');
                    if (layoutConsulta === 'esquema') setLayoutConsulta('placa');
                  }}
                  style={{
                    padding: '2px 8px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: modoDimension === '3d' ? '#1f242d' : 'transparent',
                    color: modoDimension === '3d' ? '#f3f4f6' : '#8b92a5',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                  title="Vista 3D procedural generada desde la placa"
                >
                  3D
                </button>
              </div>

              <button
                type="button"
                onClick={() => setEspejoHorizontal(prev => !prev)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '3px 8px',
                  borderRadius: '5px',
                  border: '1px solid #1f242d',
                  backgroundColor: espejoHorizontal ? '#1a2232' : '#161920',
                  color: espejoHorizontal ? '#60a5fa' : '#9ca3af',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
                title="Espejo horizontal (útil al observar la placa invertida)"
              >
                <FlipHorizontal size={12} /> Espejo
              </button>

              <button
                type="button"
                onClick={() => setModoHilos(prev => prev === 'activo' ? 'todos' : (prev === 'todos' ? 'off' : 'activo'))}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '3px 8px',
                  borderRadius: '5px',
                  border: '1px solid #1f242d',
                  backgroundColor: modoHilos === 'off' ? '#161920' : '#16202e',
                  color: modoHilos === 'off' ? '#8b92a5' : '#cbd5e1',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Link size={12} /> Hilos: {modoHilos === 'activo' ? 'Activa' : (modoHilos === 'todos' ? 'Todas' : 'Off')}
              </button>

              <button
                type="button"
                onClick={() => setModalColoresAbierto(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '3px 8px',
                  borderRadius: '5px',
                  border: '1px solid #1f242d',
                  backgroundColor: '#161920',
                  color: '#cbd5e1',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
                title="Configurar paleta de colores por tipo de línea"
              >
                <Palette size={12} /> Colores
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '3px', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '5px', padding: '1px 4px' }}>
                <button
                  type="button"
                  onClick={() => zoomCentro(1 / 1.25)}
                  style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '2px', display: 'flex' }}
                  title="Alejar"
                >
                  <ZoomOut size={12} />
                </button>
                <span style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", fontSize: '0.68rem', color: '#cbd5e1', minWidth: '36px', textAlign: 'center' }}>
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => zoomCentro(1.25)}
                  style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '2px', display: 'flex' }}
                  title="Acercar"
                >
                  <ZoomIn size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => fitToView()}
                  style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '2px', display: 'flex' }}
                  title="Encuadrar todo"
                >
                  <Maximize2 size={12} />
                </button>
              </div>

              {secuencias.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPanelSecuenciasAbierto(prev => !prev)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '3px 8px',
                    borderRadius: '5px',
                    border: '1px solid #1f242d',
                    backgroundColor: panelSecuenciasAbierto ? '#1f242d' : '#161920',
                    color: '#e5e7eb',
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <Play size={11} /> Secuencias ({secuencias.length})
                </button>
              )}
            </div>
          </div>
        </>
      ) : (
        <div style={styles.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: 'bold', color: '#60a5fa', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Map size={18} /> BOARDVIEW PRO
            </span>
            {nombreModelo && (
              <span style={{ fontSize: '0.75rem', padding: '2px 9px', borderRadius: '5px', backgroundColor: '#161920', color: '#cbd5e1', fontWeight: 600, border: '1px solid #1f242d', letterSpacing: '0.02em' }}>
                {nombreModelo}
              </span>
            )}

            {/* PANEL INTEGRADO: SECTOR Y CARA DE LA PLACA */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#111317',
              padding: '3px 8px',
              borderRadius: '7px',
              border: '1px solid #1f242d'
            }}>
              {/* Selector de Sector / Zona */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ fontSize: '0.65rem', color: '#8b92a5', fontWeight: 700 }}>SECTOR:</span>
                <select
                  value={viendoTodas ? TODAS_LAS_PLACAS : sectorPlaca}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      const custom = window.prompt("Ingresa el nombre del nuevo sector o área de la placa (ej: Backlight LCD):", "");
                      if (custom && custom.trim()) cambiarSector(custom.trim());
                    } else {
                      elegirSector(e.target.value);
                    }
                  }}
                  style={{
                    backgroundColor: '#161920',
                    color: '#e5e7eb',
                    border: '1px solid #1f242d',
                    borderRadius: '5px',
                    padding: '3px 8px',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    maxWidth: '185px'
                  }}
                  title="Seleccionar sector o sección de la placa base"
                >
                  <optgroup label="VISTA GENERAL (MACRO)">
                    {puedeVerTodas && <option value={TODAS_LAS_PLACAS}>Todas · activa: {sectorPlaca}</option>}
                    <option value="Placa Completa">
                      Placa Completa {sectores['Placa Completa']?.componentes?.length ? `(${sectores['Placa Completa'].componentes.length} SMD)` : ''}
                    </option>
                  </optgroup>

                  <optgroup label="SECTORES MAPEADOS EN ESTE MODELO">
                    {sectoresDisponibles
                      .filter(sec => sec.nombre !== 'Placa Completa')
                      .map(sec => (
                        <option key={sec.nombre} value={sec.nombre}>
                          {sec.nombre} (A: {sec.compsA} | B: {sec.compsB})
                        </option>
                      ))}
                  </optgroup>

                  <optgroup label="MAPEAR NUEVA SECCIÓN">
                    {SECTORES_PRESET
                      .filter(p => p !== 'Placa Completa' && !sectoresDisponibles.some(d => d.nombre === p))
                      .map(p => (
                        <option key={p} value={p}>
                          {p} (Sin mapear)
                        </option>
                      ))}
                    <option value="__custom__">+ Escribir nuevo sector...</option>
                  </optgroup>
                </select>

                {/* Botón directo de Reasignar Sector (solo en Modo Estudio) */}
                {puedeEditarMapa && (
                  <button
                    type="button"
                    onClick={() => {
                      setSectorModalOrigen(sectorPlaca);
                      setSectorDestinoInput(sectorPlaca === 'Placa Completa' ? 'Backlight / Pantalla LCD' : '');
                      setModalReasignarSector(true);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '3px',
                      background: '#161920',
                      border: '1px solid #3b82f6',
                      color: '#60a5fa',
                      padding: '3px 7px',
                      borderRadius: '5px',
                      fontSize: '0.7rem',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      transition: 'all 0.15s'
                    }}
                    title="Reasignar o renombrar este sector (mover fotos y componentes a otro sector sin perderlos)"
                  >
                    <Edit3 size={12} /> Reasignar
                  </button>
                )}
              </div>

              {/* Selector de Cara integrado al sector activo */}
              <div style={{ display: 'flex', backgroundColor: '#090a0c', padding: '2px', borderRadius: '6px', border: '1px solid #1f242d' }}>
                <button
                  type="button"
                  onClick={() => {
                    mostrarCara('A');
                    const compA = componentes.find(c => (c.cara || 'A') === 'A');
                    if (compA) { setSelectedCompId(compA.id); setSelectedPadId('1'); }
                    else { setSelectedCompId(null); }
                  }}
                  style={{
                    padding: '3px 8px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: caraPlaca === 'A' ? '#161920' : 'transparent',
                    color: caraPlaca === 'A' ? '#f3f4f6' : '#8b92a5',
                    fontWeight: 600,
                    fontSize: '0.71rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                  title={`Ver Cara A del sector "${sectorPlaca}"`}
                >
                  Cara A {sectorActivoInfo.compsA > 0 ? `(${sectorActivoInfo.compsA})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    mostrarCara('B');
                    const compB = componentes.find(c => c.cara === 'B');
                    if (compB) { setSelectedCompId(compB.id); setSelectedPadId('1'); }
                    else { setSelectedCompId(null); }
                  }}
                  style={{
                    padding: '3px 8px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: caraPlaca === 'B' ? '#161920' : 'transparent',
                    color: caraPlaca === 'B' ? '#f3f4f6' : '#8b92a5',
                    fontWeight: 600,
                    fontSize: '0.71rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                  title={`Ver Cara B del sector "${sectorPlaca}"`}
                >
                  Cara B {sectorActivoInfo.compsB > 0 ? `(${sectorActivoInfo.compsB})` : ''}
                </button>
              </div>

              {/* Badge visual claro y explícito: CARA + SECTOR (contextual) */}
              <span style={{
                fontSize: '0.71rem',
                padding: '2px 8px',
                borderRadius: '5px',
                background: sectorActivoInfo.tieneDatos ? 'rgba(16, 185, 129, 0.15)' : 'rgba(56, 189, 248, 0.12)',
                color: sectorActivoInfo.tieneDatos ? '#34d399' : '#38bdf8',
                border: `1px solid ${sectorActivoInfo.tieneDatos ? 'rgba(16, 185, 129, 0.4)' : 'rgba(56, 189, 248, 0.3)'}`,
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}>
                {sectorPlaca === 'Placa Completa' ? (
                  <>
                    <span style={{ color: '#38bdf8' }}> Placa Completa</span>
                    <span style={{ opacity: 0.6 }}>·</span>
                    <span style={{ color: caraPlaca === 'A' ? '#60a5fa' : '#c084fc' }}>Cara {caraPlaca} (Macro)</span>
                  </>
                ) : (
                  <>
                    <span style={{ color: caraPlaca === 'A' ? '#60a5fa' : '#c084fc' }}>Cara {caraPlaca}</span>
                    <span style={{ opacity: 0.6 }}>·</span>
                    <span style={{ color: '#38bdf8' }}> {sectorPlaca}</span>
                  </>
                )}
                <span style={{ fontSize: '0.62rem', opacity: 0.85 }}>({sectorActivoInfo.tieneDatos ? ' Mapeado' : ' Sin datos'})</span>
              </span>

              {/* Botón Explorador Modal */}
              <button
                type="button"
                onClick={() => setModalExploradorSectores(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: '#161920',
                  border: '1px solid #4b5563',
                  color: '#38bdf8',
                  padding: '3px 8px',
                  borderRadius: '5px',
                  fontSize: '0.7rem',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
                title="Abrir explorador detallado de sectores y caras"
              >
                <FolderOpen size={13} /> Explorador
              </button>
            </div>

            <div style={styles.divider} />

            {/* Selector de Modo: Consulta | Diagnóstico | Estudio */}
            <div style={{ display: 'flex', backgroundColor: '#090a0c', padding: '2px', borderRadius: '6px', border: '1px solid #1f242d' }}>
              <button
                type="button"
                onClick={() => cambiarModoOperacion('vista')}
                style={{
                  padding: '4px 9px',
                  borderRadius: '4px',
                  border: 'none',
                  backgroundColor: esModoVista ? '#1f242d' : 'transparent',
                  color: esModoVista ? '#f3f4f6' : '#8b92a5',
                  fontWeight: 600,
                  fontSize: '0.7rem',
                  cursor: 'pointer'
                }}
                title="Vista Consulta: interfaz técnica de solo lectura"
              >
                Consulta
              </button>
              <button
                type="button"
                onClick={() => cambiarModoOperacion('diagnostico')}
                style={{
                  padding: '4px 9px',
                  borderRadius: '4px',
                  border: 'none',
                  backgroundColor: esModoDiagnostico ? '#162032' : 'transparent',
                  color: esModoDiagnostico ? '#93c5fd' : '#8b92a5',
                  fontWeight: 600,
                  fontSize: '0.7rem',
                  cursor: 'pointer'
                }}
                title="Modo Diagnóstico: protege la plantilla de referencia y mide con multímetro USB"
              >
                Diagnóstico
              </button>
              {puedeEditar && (
                <button
                  type="button"
                  onClick={() => cambiarModoOperacion('mapeo')}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: puedeEditarMapa ? '#0d231c' : 'transparent',
                    color: puedeEditarMapa ? '#34d399' : '#8b92a5',
                    fontWeight: 600,
                    fontSize: '0.7rem',
                    cursor: 'pointer'
                  }}
                  title="Estudio de Edición: dibuja SMD, ICs, Peine FPC, sube fotos y guarda en la nube"
                >
                  Estudio
                </button>
              )}
            </div>

            {/* Controles compactos exclusivos para Modo Solo Ver (sin 2da barra) */}
            {esModoVista && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setModoHilos(prev => prev === 'activo' ? 'todos' : (prev === 'todos' ? 'off' : 'activo'))}
                  style={{
                    ...styles.imgBtn,
                    backgroundColor: modoHilos === 'off' ? '#111317' : (modoHilos === 'todos' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(6, 182, 212, 0.18)'),
                    borderColor: modoHilos === 'off' ? '#1f242d' : (modoHilos === 'todos' ? '#10b981' : '#06b6d4'),
                    color: modoHilos === 'off' ? '#9ca3af' : (modoHilos === 'todos' ? '#34d399' : '#22d3ee'),
                    fontWeight: 'bold'
                  }}
                  title="Alternar Hilos Borneo (Red Activa / Todas / Off)"
                >
                   Hilos: {modoHilos === 'activo' ? 'Activa' : (modoHilos === 'todos' ? 'Todas' : 'Off')}
                </button>
                {activeNetName && esRedPropagable(activeNetName) && (
                  <button
                    type="button"
                    onClick={() => (reproduccionActiva?.modo === 'red' ? setReproduccionActiva(null) : iniciarAnimacionRedActiva())}
                    style={{
                      ...styles.imgBtn,
                      backgroundColor: reproduccionActiva?.modo === 'red' ? 'rgba(16, 185, 129, 0.25)' : '#161920',
                      borderColor: reproduccionActiva?.modo === 'red' ? '#10b981' : '#1f242d',
                      color: reproduccionActiva?.modo === 'red' ? '#34d399' : '#e5e7eb',
                      fontWeight: 'bold'
                    }}
                    title="Animar el recorrido secuencial de los pads de esta línea"
                  >
                    {reproduccionActiva?.modo === 'red' ? '⏹ Detener' : '▶ Animar'}
                  </button>
                )}
                {secuencias.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPanelSecuenciasAbierto(prev => !prev)}
                    style={{
                      ...styles.imgBtn,
                      backgroundColor: panelSecuenciasAbierto ? 'rgba(245, 158, 11, 0.22)' : '#161920',
                      borderColor: panelSecuenciasAbierto ? '#f59e0b' : '#1f242d',
                      color: panelSecuenciasAbierto ? '#fbbf24' : '#e5e7eb',
                      fontWeight: 'bold'
                    }}
                    title="Ver secuencias animadas de funcionamiento de este sector"
                  >
                     Secuencias ({secuencias.length})
                  </button>
                )}
              </div>
            )}

            {/* Selector de Herramientas (Oculto en Modo Solo Ver) */}
            {!esModoVista && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '3px', background: '#111317', padding: '3px 4px', borderRadius: '8px', border: '1px solid #1f242d' }}>
                <button
                  onClick={() => { setTool('select'); setDrawingStep(0); }}
                  style={{
                    ...styles.toolBtn,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    background: tool === 'select' ? '#2563eb' : 'transparent',
                    color: tool === 'select' ? '#ffffff' : '#9ca3af',
                    boxShadow: tool === 'select' ? '0 0 8px rgba(37,99,235,0.6)' : 'none'
                  }}
                  title="Puntero de selección (Haz clic para seleccionar componentes o pins)"
                >
                  <MousePointer size={13} /> Puntero
                </button>
                {puedeEditarMapa && (
                  <>
                    <button
                      onClick={() => {
                        if (tool === 'drawSMD') {
                          setTool('select');
                          setDrawingStep(0);
                        } else {
                          setTool('drawSMD');
                          setDrawingStep(0);
                          setOutlineTemp([]);
                        }
                      }}
                      style={{
                        ...styles.toolBtn,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        background: tool === 'drawSMD' ? 'rgba(245, 158, 11, 0.25)' : 'transparent',
                        color: tool === 'drawSMD' ? '#fbbf24' : '#9ca3af',
                        border: tool === 'drawSMD' ? '1px solid #f59e0b' : '1px solid transparent',
                        boxShadow: tool === 'drawSMD' ? '0 0 10px rgba(245, 158, 11, 0.6)' : 'none',
                        animation: tool === 'drawSMD' ? 'pulseDrawBtn 1.6s infinite' : 'none'
                      }}
                      title="Dibujar Componente SMD (Haz clic para alternar o presiona ESC para salir)"
                    >
                      <Edit3 size={13} /> {tool === 'drawSMD' ? 'Dibujando SMD' : '+ Dibujar SMD'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (tool === 'drawOutline') {
                          setTool('select');
                          setOutlineTemp([]);
                          setOutlineCursor(null);
                        } else {
                          setTool('drawOutline');
                          setAvisoHudInline(null); // ocupa el mismo sitio que esta barra
                          setDrawingStep(0);
                          setOutlineTemp([]);
                        }
                      }}
                      style={{
                        ...styles.toolBtn,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        background: tool === 'drawOutline' ? '#162032' : 'transparent',
                        color: tool === 'drawOutline' ? '#93c5fd' : '#9ca3af',
                        border: tool === 'drawOutline' ? '1px solid #3b82f6' : '1px solid transparent'
                      }}
                      title="Trazar contorno real de la placa sobre la foto para modo Bitmap 2D y 3D"
                    >
                      <Hexagon size={13} /> Contorno PCB
                    </button>

                    <button
                      type="button"
                      onClick={() => setModalLineasEsquema(true)}
                      style={{ ...styles.toolBtn, display: 'flex', alignItems: 'center', gap: '4px', background: 'transparent', color: '#9ca3af', border: '1px solid transparent' }}
                      title="Leer el esquema PDF y poner a cada pad su línea"
                    >
                      <FileText size={13} /> Líneas del esquema
                    </button>
                  </>
                )}
                <button
                  onClick={() => { setTool('pan'); setDrawingStep(0); }}
                  style={{
                    ...styles.toolBtn,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    background: tool === 'pan' ? '#7c3aed' : 'transparent',
                    color: tool === 'pan' ? '#ffffff' : '#9ca3af',
                    boxShadow: tool === 'pan' ? '0 0 8px rgba(124,58,237,0.6)' : 'none'
                  }}
                  title="Desplaza la vista sin mover piezas (también con el botón central del ratón)"
                >
                  <Move size={13} /> Mover vista
                </button>

                {/* Separador sutil */}
                <div style={{ width: '1px', height: '18px', background: '#1f242d', margin: '0 2px' }} />

                {/* Botones Deshacer y Rehacer */}
                <button
                  onClick={deshacer}
                  disabled={historialComps.length === 0}
                  style={{
                    ...styles.toolBtn,
                    padding: '4px 7px',
                    color: historialComps.length > 0 ? '#38bdf8' : '#4b5563',
                    cursor: historialComps.length > 0 ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px'
                  }}
                  title="Deshacer cambio en componentes o pistas (Ctrl + Z)"
                >
                  <RotateCcw size={13} /> <span style={{ fontSize: '0.66rem' }}>Ctrl+Z</span>
                </button>
                <button
                  onClick={rehacer}
                  disabled={futuroComps.length === 0}
                  style={{
                    ...styles.toolBtn,
                    padding: '4px 7px',
                    color: futuroComps.length > 0 ? '#38bdf8' : '#4b5563',
                    cursor: futuroComps.length > 0 ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px'
                  }}
                  title="Rehacer cambio en componentes o pistas (Ctrl + Y)"
                >
                  <RotateCw size={13} /> <span style={{ fontSize: '0.66rem' }}>Ctrl+Y</span>
                </button>

                <div style={{ width: '1px', height: '18px', background: '#1f242d', margin: '0 2px' }} />

                {/* Botón Guía Rápida y Atajos (?) */}
                <button
                  type="button"
                  onClick={() => setModalAyudaAbierto(true)}
                  style={{
                    ...styles.toolBtn,
                    padding: '4px 7px',
                    color: '#38bdf8',
                    background: 'rgba(56, 189, 248, 0.1)',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px',
                    fontWeight: 'bold'
                  }}
                  title="Ver guía rápida, funciones de pistas y atajos de teclado (Ctrl+D, R, Esc...)"
                >
                  <HelpCircle size={13} /> <span style={{ fontSize: '0.66rem' }}>Ayuda</span>
                </button>
              </div>
            )}

            {tool === 'drawSMD' && puedeEditarMapa && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', animation: 'fadeIn 0.3s', background: '#090a0c', padding: '3px 8px', borderRadius: '8px', border: '1px solid #f59e0b', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.7rem', color: '#fbbf24', fontWeight: 'bold' }}>Dibujar:</span>
                <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap' }}>
                  {[
                    { id: 'Capacitor', label: 'Cap (C)', desc: '2 Pines - Filtro Pad 2 GND', color: '#60a5fa' },
                    { id: 'Bobina', label: 'Bobina (L)', desc: '2 Pines - Serie (Sin GND)', color: '#34d399' },
                    { id: 'Diodo', label: 'Diodo (D)', desc: '2 Pines - Serie Ánodo/Cátodo', color: '#f59e0b' },
                    { id: 'Resistencia', label: 'Res (R)', desc: '2 Pines - Serie (Sin GND)', color: '#c084fc' },
                    { id: 'IC', label: 'IC (U)', desc: 'Encapsulado de Circuito Integrado (1 paso)', color: '#94a3b8' },
                    { id: 'Conector', label: 'Conector (J)', desc: 'Cuerpo de Conector (1 paso)', color: '#38bdf8' },
                    { id: 'Pin_FPC', label: 'Pin FPC', desc: '1 Solo Pin Rectangular', color: '#06b6d4' },
                    { id: 'Peine_FPC', label: 'Peine FPC', desc: 'Genera conector completo (1 o 2 filas)', color: '#2dd4bf' },
                    { id: 'TestPoint', label: 'TestPoint', desc: '1 Solo Pin Circular', color: '#eab308' },
                    { id: 'Transistor', label: 'Trans (Q)', desc: '3 Pines (SOT-23 / 2E)', color: '#ec4899' }
                  ].map(item => {
                    const isSel = tipoDrawing === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setTipoDrawing(item.id);
                          setDrawingStep(0);
                          setPad1Temp(null);
                          setPad2Temp(null);
                        }}
                        style={{
                          padding: '3px 7px',
                          borderRadius: '5px',
                          border: isSel ? `1px solid ${item.color}` : '1px solid #1f242d',
                          background: isSel ? `${item.color}22` : '#161920',
                          color: isSel ? item.color : '#94a3b8',
                          fontSize: '0.67rem',
                          fontWeight: isSel ? 'bold' : 'normal',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                        title={`${item.label} - ${item.desc}`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
                {tipoDrawing === 'Conector' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '1px 6px', background: '#111317', borderRadius: '5px', border: '1px solid #2b4c7e' }}>
                    <span style={{ fontSize: '0.65rem', color: '#93c5fd', fontWeight: 600 }}>Tipo:</span>
                    <select
                      value={conectorPreset}
                      onChange={(e) => {
                        const nextPreset = e.target.value;
                        setConectorPreset(nextPreset);
                        const cfg = FPC_CONNECTOR_PRESETS[nextPreset];
                        if (cfg && cfg.defaultPines > 1) setConectorNumPines(cfg.defaultPines);
                      }}
                      style={{ background: '#161920', color: '#e5e7eb', border: '1px solid #1f242d', borderRadius: '4px', fontSize: '0.66rem', padding: '2px 4px' }}
                      title="Preset físico de conector para 2D y 3D"
                    >
                      {Object.values(FPC_CONNECTOR_PRESETS).map((pr) => (
                        <option key={pr.id} value={pr.id}>{pr.label}</option>
                      ))}
                    </select>
                    {conectorPreset !== 'libre' && (
                      <>
                        <span style={{ fontSize: '0.65rem', color: '#8b92a5' }}>Pines:</span>
                        <input
                          type="number"
                          min={FPC_CONNECTOR_PRESETS[conectorPreset]?.minPines || 2}
                          max={FPC_CONNECTOR_PRESETS[conectorPreset]?.maxPines || 80}
                          value={conectorNumPines}
                          onChange={(e) => {
                            const cfg = FPC_CONNECTOR_PRESETS[conectorPreset] || { minPines: 2, maxPines: 80 };
                            setConectorNumPines(Math.max(cfg.minPines, Math.min(cfg.maxPines, parseInt(e.target.value, 10) || cfg.minPines)));
                          }}
                          style={{ ...styles.numInput, width: '38px' }}
                          title="Cantidad total de pines (incluye los 2 lugs en Batería Híbrido)"
                        />
                      </>
                    )}
                  </div>
                )}
                {tipoDrawing === 'Peine_FPC' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '1px 6px', background: '#111317', borderRadius: '5px', border: '1px solid #0d9488' }}>
                    <span style={{ fontSize: '0.65rem', color: '#2dd4bf', fontWeight: 'bold' }}>Pines:</span>
                    <input
                      type="number"
                      min="2"
                      max="80"
                      value={peineFpcPines}
                      onChange={(e) => setPeineFpcPines(Math.max(2, Math.min(80, parseInt(e.target.value) || 2)))}
                      style={{ ...styles.numInput, width: '40px' }}
                      title="Cantidad total de pines del conector FPC"
                    />
                    <select
                      value={peineFpcFilas}
                      onChange={(e) => setPeineFpcFilas(parseInt(e.target.value))}
                      style={{ background: '#161920', color: '#e5e7eb', border: '1px solid #1f242d', borderRadius: '4px', fontSize: '0.66rem', padding: '2px 4px' }}
                      title="Distribución en 1 o 2 filas"
                    >
                      <option value={2}>2 filas</option>
                      <option value={1}>1 fila</option>
                    </select>
                  </div>
                )}
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.66rem', color: dibujoContinuo ? '#fbbf24' : '#9ca3af', cursor: 'pointer', marginLeft: '4px' }} title="Mantener herramienta activa tras crear cada componente (sal con ESC)">
                  <input
                    type="checkbox"
                    checked={dibujoContinuo}
                    onChange={(e) => setDibujoContinuo(e.target.checked)}
                  />
                  Ráfaga
                </label>
              </div>
            )}

            {/* Selector de Escalas de Medición (oculto en Modo Consulta ya que el tooltip muestra las 4 escalas) */}
            {!esModoVista && (
              <>
                <div style={styles.divider} />

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#111317', padding: '3px 4px', borderRadius: '8px', border: '1px solid #1f242d' }}>
                  <span style={{ fontSize: '0.68rem', color: '#9ca3af', fontWeight: 'bold', marginLeft: '4px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <Gauge size={13} /> Escala:
                  </span>
                  {ESCALAS_CONFIG.map(esc => {
                    const isSelected = activeScale === esc.id;
                    return (
                      <button
                        key={esc.id}
                        onClick={() => seleccionarEscala(esc.id)}
                        style={{
                          padding: '4px 9px',
                          borderRadius: '5px',
                          border: isSelected ? `1.5px solid ${esc.border}` : '1px solid transparent',
                          background: isSelected ? esc.color : 'transparent',
                          color: isSelected ? '#ffffff' : '#9ca3af',
                          fontWeight: 'bold',
                          fontSize: '0.72rem',
                          cursor: 'pointer',
                          transition: 'all 0.15s',
                          boxShadow: isSelected ? `0 0 8px ${esc.color}66` : 'none',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '3px'
                        }}
                        title={`Gira el dial del multímetro a ${esc.label} y haz clic aquí`}
                      >
                        {esc.label}
                      </button>
                    );
                  })}
                </div>

                <div style={styles.divider} />
              </>
            )}

            {/* Botones de AutoHold y Medición Guiada (ocultos en Modo Solo Ver) */}
            {!esModoVista && (
              <>
                <button
                  onClick={() => setAutoHoldActivo(!autoHoldActivo)}
                  style={{
                    ...styles.btn,
                    backgroundColor: autoHoldActivo ? 'rgba(16, 185, 129, 0.2)' : '#161920',
                    color: autoHoldActivo ? '#10b981' : '#9ca3af',
                    border: autoHoldActivo ? '1px solid #10b981' : '1px solid #1f242d',
                    boxShadow: autoHoldActivo ? '0 0 10px rgba(16,185,129,0.4)' : 'none'
                  }}
                  title="Captura automática de multímetro al estabilizar y auto-avance"
                >
                  <Zap size={14} /> {autoHoldActivo ? 'HOLD ON' : 'HOLD'}
                </button>

                {/* Botón de Iniciar Flujo de Medición Guiada */}
                <button
                  onClick={iniciarMedicionGuiada}
                  style={{
                    ...styles.btn,
                    backgroundColor: modoMedicionGuiada ? '#10b981' : '#3b82f6',
                    color: '#ffffff',
                    boxShadow: modoMedicionGuiada ? '0 0 10px rgba(16,185,129,0.5)' : 'none'
                  }}
                  title="Recorrer componentes en el orden creado para medir"
                >
                  <Play size={13} /> {modoMedicionGuiada ? 'Medición Activa' : 'Medir en Orden'}
                </button>
              </>
            )}

            {/* Botón de Bandeja FPC (solo en Modo Estudio) */}
            {puedeEditarMapa && conectoresFpc.length > 0 && (
              <button
                onClick={() => {
                  const nuevoEstado = !drawerFpcAbierto;
                  setDrawerFpcAbierto(nuevoEstado);
                  if (nuevoEstado && modoMedicionGuiada) {
                    setModoMedicionGuiada(false);
                  }
                }}
                style={{
                  ...styles.btn,
                  backgroundColor: drawerFpcAbierto ? '#0284c7' : '#161920',
                  color: drawerFpcAbierto ? '#ffffff' : '#38bdf8',
                  border: '1px solid #0284c7'
                }}
                title="Abrir bandeja visual de pines FPC para vincular y estampar mediciones"
              >
                <Layers size={13} /> Bandeja FPC ({conectoresFpc.length})
              </button>
            )}

            <div style={styles.divider} />

            {/* Buscador Rápido */}
            <div style={{ position: 'relative' }}>
              <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#111317', border: '1px solid #1f242d', borderRadius: '6px', padding: '2px 8px' }}>
                <Search size={14} color="#9ca3af" />
                <input
                  type="text"
                  placeholder="Buscar componente o net..."
                  value={busqueda}
                  onChange={(e) => { setBusqueda(e.target.value); setMostrarResultadosBusqueda(true); }}
                  onFocus={() => setMostrarResultadosBusqueda(true)}
                  style={styles.searchInput}
                />
                {busqueda && (
                  <button onClick={() => { setBusqueda(''); setMostrarResultadosBusqueda(false); }} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: 0 }}>
                    <X size={13} />
                  </button>
                )}
              </div>

              {mostrarResultadosBusqueda && (
                <ResultadosBusqueda
                  lineas={lineasBusqueda}
                  piezas={resultadosBusqueda}
                  lugarDe={lugarDePieza}
                  onLinea={verLineaBuscada}
                  onPieza={centrarEnComponente}
                  estilo={{ ...styles.searchResultsDropdown, width: '280px', maxHeight: '320px' }}
                />
              )}
            </div>
          </div>

          {/* Acciones de Guardado (Modo Mapeo) o Acciones de Prueba (Modo Diagnóstico) y Cierre */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {!esModoVista && (modoOperacion === 'diagnostico' ? (
              <>
                <button
                  type="button"
                  onClick={limpiarMedicionesPrueba}
                  style={{ ...styles.btn, backgroundColor: '#161920', color: '#f87171', border: '1px solid #1f242d', fontSize: '0.72rem' }}
                  title="Borrar todas las mediciones de prueba de esta placa para empezar otra"
                >
                   Limpiar Pruebas
                </button>
                {puedeEditar && (
                  <button
                    type="button"
                    onClick={promoverMedicionesAPlacaBuena}
                    style={{ ...styles.btn, backgroundColor: '#0284c7', color: '#fff', fontSize: '0.72rem' }}
                    title={`Copiar las mediciones actuales de ${activeScale.toUpperCase()} como valores de Referencia (Placa Buena)`}
                  >
                     Pasar a Placa Buena
                  </button>
                )}
              </>
            ) : (
              <>
                {onGuardar && puedeEditarMapa && !guardando && (placaExterna || cambiosPendientes) && (
                  <span role="status" style={{ fontSize: '12px', color: '#f59e0b', whiteSpace: 'nowrap' }}>Sin guardar</span>
                )}
                {onGuardar && puedeEditarMapa && (
                  <button
                    onClick={ejecutarGuardadoManualBoardview}
                    disabled={guardando}
                    title="Guardar la placa en línea: piezas, líneas, contorno, agujeros y mediciones (Ctrl + S). El esquema en PDF se guarda aparte, solo."
                    style={{
                      ...styles.btn,
                      backgroundColor: placaExterna || cambiosPendientes ? '#2563eb' : '#161920',
                      color: placaExterna || cambiosPendientes ? '#fff' : '#34d399',
                      border: `1px solid ${placaExterna || cambiosPendientes ? '#2563eb' : '#1f242d'}`,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {placaExterna || cambiosPendientes || guardando ? <Save size={14} /> : <Check size={14} />}
                    {guardando ? 'Guardando...' : (placaExterna || cambiosPendientes ? 'Guardar placa' : (componentes.length > 0 ? 'Placa guardada' : 'Sin placa todavía'))}
                  </button>
                )}
              </>
            ))}
            {onCerrar && (
              <button
                onClick={cerrarVisor}
                style={styles.closeFullscreenBtn}
                title="Cerrar pantalla completa"
              >
                <X size={18} />
              </button>
            )}
          </div>
        </div>
      )}

      {placaExterna && (
        <BannerPlacaExterna
          nombre={placaExterna.nombre}
          puedeAdoptar={puedeEditarMapa}
          onVolver={volverAMiPlaca}
          onAdoptar={adoptarYGuardar}
          pdf={placaExterna.pdf}
          onCambiarPlano={elegirPartePdf}
          puedeVerTodas={puedeVerTodas}
          viendoTodas={viendoTodas}
          onAlternarUnion={alternarUnionPdf}
        />
      )}

      {/* 2. BARRA COMPACTA DE CAPAS, HILOS BORNEO Y MATRIZ (Oculta en Modo Solo Ver) */}
      {!esModoVista && (
        <div style={{ ...styles.layerBar, position: 'relative', zIndex: 40 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>

            {/* La placa, el esquema o los dos a la vez, igual que en Consulta */}
            <Segmentado
              etiqueta="Qué se ve"
              opciones={[{ id: 'placa', label: 'Placa' }, { id: 'placa_esquema', label: 'Placa + esquema' }, { id: 'esquema', label: 'Esquema' }]}
              valor={layoutConsulta}
              onCambiar={setLayoutConsulta}
            />

            {/* Crear la placa desde un archivo: solo en Estudio, que es donde se crea y se guarda */}
            {puedeEditarMapa && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  onClick={() => cadFileInputRef.current?.click()}
                  style={styles.imgBtn}
                  title="Crear la placa desde el plano y el esquema en PDF (elige los dos a la vez) o desde un archivo Boardview (.pcb de XZZ, .bvr, .brd, .cad, .asc, .json). No se suben."
                >
                  <Upload size={12} /> PDF/CAD
                </button>
                <button
                  type="button"
                  onClick={cargarPlacaDemo}
                  style={styles.imgBtn}
                  title="Abrir una placa de demostración como vista temporal"
                >
                  Demo
                </button>
                <input
                  ref={cadFileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.pcb,.bvr,.brd,.cad,.asc,.json"
                  style={{ display: 'none' }}
                  onChange={cargarArchivoCadLocal}
                />
              </div>
            )}

            {/* Popover Compacto de Capas / Fotos / Opacidad */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => { setPopoverCapasAbierto(prev => !prev); setPopoverMatrizAbierto(false); }}
                style={{
                  ...styles.imgBtn,
                  backgroundColor: popoverCapasAbierto ? '#1e3a8a' : '#161920',
                  borderColor: popoverCapasAbierto ? '#3b82f6' : '#1f242d',
                  color: popoverCapasAbierto ? '#93c5fd' : '#e5e7eb'
                }}
                title="Gestionar foto, esquema, opacidad y subida de imágenes"
              >
                <ImageIcon size={12} /> {comprimiendoImagen ? 'Subiendo...' : 'Capas / Fotos'} ▾
              </button>

              {popoverCapasAbierto && (
                <div style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  left: 0,
                  zIndex: 200,
                  width: '320px',
                  backgroundColor: '#090a0c',
                  border: '1px solid #1f242d',
                  borderRadius: '10px',
                  padding: '12px',
                  boxShadow: '0 14px 35px rgba(0,0,0,0.75)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #161920', paddingBottom: '6px' }}>
                    <strong style={{ fontSize: '0.75rem', color: '#38bdf8' }}>
                      {pestanaCapas === 'placa' ? ` Foto Placa (Cara ${caraPlaca})` : ' Capa Esquemático'}
                    </strong>
                    <button type="button" onClick={() => setPopoverCapasAbierto(false)} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: 0 }}>
                      <X size={14} />
                    </button>
                  </div>

                  <Segmentado
                    etiqueta="Imagen de fondo"
                    opciones={[{ id: 'placa', label: 'Foto de placa' }, { id: 'esquema', label: 'Imagen de esquema' }]}
                    valor={pestanaCapas}
                    onCambiar={setPestanaCapas}
                  />

                  {pestanaCapas === 'placa' ? (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <label style={styles.checkboxLabel}>
                          <input type="checkbox" checked={showPlaca} onChange={(e) => setShowPlaca(e.target.checked)} />
                          Mostrar Foto
                        </label>
                        {showPlaca && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ fontSize: '0.65rem', color: '#9ca3af' }}>Opacidad:</span>
                            <input type="range" min="0.1" max="1.0" step="0.05" value={placaOpacity} onChange={(e) => setPlacaOpacity(parseFloat(e.target.value))} style={{ width: '75px', accentColor: '#3b82f6' }} />
                          </div>
                        )}
                      </div>

                      {puedeEditarMapa && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          <button
                            onClick={() => fileInputPlacaRef.current && fileInputPlacaRef.current.click()}
                            disabled={comprimiendoImagen || eliminandoImagen}
                            style={{ ...styles.imgBtn, opacity: (comprimiendoImagen || eliminandoImagen) ? 0.6 : 1 }}
                          >
                            <Upload size={12} /> {comprimiendoImagen ? 'Subiendo...' : 'Subir Foto'}
                          </button>
                          <button onClick={() => { setPopoverCapasAbierto(false); pedirUrlPlaca(); }} style={styles.imgBtn}>
                            <Link size={12} /> URL
                          </button>
                          <button
                            onClick={() => {
                              if (caraPlaca === 'A') setImgPlacaCaraAUrl(IMAGEN_PREDETERMINADA);
                              else setImgPlacaCaraBUrl('');
                            }}
                            style={styles.imgBtn}
                          >
                            <RotateCcw size={12} /> Predet.
                          </button>
                          {((caraPlaca === 'A' && imgPlacaCaraAUrl && imgPlacaCaraAUrl !== IMAGEN_PREDETERMINADA) || (caraPlaca === 'B' && Boolean(imgPlacaCaraBUrl))) && (
                            <button
                              onClick={eliminarFotoPlaca}
                              disabled={eliminandoImagen || comprimiendoImagen}
                              style={{ ...styles.imgBtn, color: '#f87171', borderColor: 'rgba(239,68,68,0.45)', backgroundColor: 'rgba(239,68,68,0.12)' }}
                            >
                              <Trash2 size={12} /> {eliminandoImagen ? 'Borrando...' : 'Eliminar'}
                            </button>
                          )}
                        </div>
                      )}

                      {activeImgPlacaUrl && activeImgPlacaUrl !== IMAGEN_PREDETERMINADA && (
                        <div style={{ fontSize: '0.66rem', color: '#38bdf8', background: 'rgba(56,189,248,0.08)', padding: '4px 8px', borderRadius: '5px', border: '1px solid rgba(56,189,248,0.25)' }}>
                          {esUrlFirebaseStorage(activeImgPlacaUrl) ? ' Firebase Storage' : ' WebP Optimizado'} · {placaSize.w}×{placaSize.h}px
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <label style={styles.checkboxLabel}>
                          <input type="checkbox" checked={showEsquema} onChange={(e) => setShowEsquema(e.target.checked)} />
                          Mostrar Esquema
                        </label>
                        {showEsquema && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ fontSize: '0.65rem', color: '#9ca3af' }}>Opacidad:</span>
                            <input type="range" min="0.1" max="1.0" step="0.05" value={esquemaOpacity} onChange={(e) => setEsquemaOpacity(parseFloat(e.target.value))} style={{ width: '75px', accentColor: '#8b5cf6' }} />
                          </div>
                        )}
                      </div>

                      {puedeEditarMapa && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          <button
                            onClick={() => fileInputEsquemaRef.current && fileInputEsquemaRef.current.click()}
                            disabled={comprimiendoImagen || eliminandoImagen}
                            style={{ ...styles.imgBtn, opacity: (comprimiendoImagen || eliminandoImagen) ? 0.6 : 1 }}
                          >
                            <Upload size={12} /> {comprimiendoImagen ? 'Subiendo...' : 'Subir Esquema'}
                          </button>
                          <button onClick={() => { setPopoverCapasAbierto(false); pedirUrlEsquema(); }} style={styles.imgBtn}>
                            <Link size={12} /> URL
                          </button>
                          {Boolean(imgEsquemaUrl) && (
                            <button
                              onClick={eliminarFotoEsquema}
                              disabled={eliminandoImagen || comprimiendoImagen}
                              style={{ ...styles.imgBtn, color: '#f87171', borderColor: 'rgba(239,68,68,0.45)', backgroundColor: 'rgba(239,68,68,0.12)' }}
                            >
                              <Trash2 size={12} /> {eliminandoImagen ? 'Borrando...' : 'Eliminar'}
                            </button>
                          )}
                        </div>
                      )}

                      {Boolean(imgEsquemaUrl) && (
                        <div style={{ fontSize: '0.66rem', color: '#c084fc', background: 'rgba(168,85,247,0.08)', padding: '4px 8px', borderRadius: '5px', border: '1px solid rgba(168,85,247,0.25)' }}>
                          {esUrlFirebaseStorage(imgEsquemaUrl) ? ' Firebase Storage' : ' WebP Optimizado'} · {esquemaSize.w}×{esquemaSize.h}px
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              <input ref={fileInputPlacaRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={manejarArchivoImagenPlaca} />
              <input ref={fileInputEsquemaRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={manejarArchivoImagenEsquema} />
            </div>

            <div style={styles.divider} />

            {/* Toggle de Hilos Visuales estilo Borneo (Ratsnest 0-bytes) */}
            <button
              type="button"
              onClick={() => setModoHilos(prev => prev === 'activo' ? 'todos' : (prev === 'todos' ? 'off' : 'activo'))}
              style={{
                ...styles.imgBtn,
                backgroundColor: modoHilos === 'off' ? '#111317' : (modoHilos === 'todos' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(6, 182, 212, 0.18)'),
                borderColor: modoHilos === 'off' ? '#1f242d' : (modoHilos === 'todos' ? '#10b981' : '#06b6d4'),
                color: modoHilos === 'off' ? '#9ca3af' : (modoHilos === 'todos' ? '#34d399' : '#22d3ee'),
                fontWeight: 'bold'
              }}
              title="Hilos visuales estilo Borneo: alterna entre Red Activa, Todas las Redes o Desactivado (0 bytes extra en Firestore)"
            >
               Hilos: {modoHilos === 'activo' ? 'Red Activa' : (modoHilos === 'todos' ? 'Todas' : 'Off')}
            </button>

            {/* Filtros de Capas Vectoriales */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {hayVariasCaras && (
                <label style={styles.checkboxLabel} title="Ver a la vez la Cara A, la Cara B y la otra placa del equipo">
                  <input type="checkbox" checked={carasJuntas} onChange={alternarCarasJuntas} />
                  Todas las caras
                </label>
              )}
              {puedeEditarMapa && tieneDosCaras && (
                <button
                  type="button"
                  onClick={cambiarCarasEntreSi}
                  disabled={caraBloqueada}
                  style={{ ...styles.imgBtn, opacity: caraBloqueada ? 0.5 : 1 }}
                  title="La Cara A es la que ves al abrir el equipo; la B va contra el marco. Púlsalo si están al revés"
                >
                  <ArrowLeftRight size={12} /> Intercambiar caras
                </button>
              )}
              <label style={styles.checkboxLabel} title="Contornos perimetrales de componentes SMD">
                <input type="checkbox" checked={showHitbox} onChange={(e) => setShowHitbox(e.target.checked)} />
                Bordes
              </label>
              <label style={styles.checkboxLabel}>
                <input type="checkbox" checked={showComponentNames} onChange={(e) => setShowComponentNames(e.target.checked)} />
                Nombres
              </label>
              <div
                style={{ display: 'inline-flex', alignItems: 'center', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '4px', padding: '1px', gap: '1px' }}
                title="Modo de visualización de encapsulados IC (BGA / QFN)"
              >
                <span style={{ fontSize: '0.64rem', color: '#6b7280', padding: '0 4px', fontWeight: 600 }}>IC:</span>
                {[
                  { id: 'rayos_x', label: 'Rayos X' },
                  { id: 'solido', label: 'Sólido' },
                  { id: 'solo_pads', label: 'Solo Pads' }
                ].map((opt) => {
                  const activo = modoVistaIC === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setModoVistaIC(opt.id)}
                      style={{
                        padding: '2px 6px',
                        borderRadius: '3px',
                        border: activo ? '1px solid #2b4c7e' : '1px solid transparent',
                        backgroundColor: activo ? '#162032' : 'transparent',
                        color: activo ? '#93c5fd' : '#8b92a5',
                        fontSize: '0.65rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Botón Secuencias: completo en Estudio; solo lectura discreto en Diagnóstico si ya existen secuencias */}
            {(puedeEditarMapa || secuencias.length > 0) && (
              <>
                <div style={styles.divider} />
                <button
                  type="button"
                  onClick={() => setPanelSecuenciasAbierto(prev => !prev)}
                  style={{
                    ...styles.imgBtn,
                    backgroundColor: panelSecuenciasAbierto ? 'rgba(245, 158, 11, 0.22)' : '#161920',
                    borderColor: panelSecuenciasAbierto ? '#f59e0b' : '#1f242d',
                    color: panelSecuenciasAbierto ? '#fbbf24' : '#e5e7eb',
                    fontWeight: 'bold'
                  }}
                  title={puedeEditarMapa
                    ? 'Crear secuencias multi-red, animar flujo paso a paso y exportar video WebM'
                    : 'Reproducir secuencias guardadas de este sector'}
                >
                   Secuencias {secuencias.length > 0 ? `(${secuencias.length})` : ''}
                </button>
              </>
            )}

            {/* Popover de Matriz (solo en Modo Mapeo) */}
            {puedeEditarMapa && (
              <>
                <div style={styles.divider} />
                <div style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => { setPopoverMatrizAbierto(prev => !prev); setPopoverCapasAbierto(false); }}
                    style={{
                      ...styles.imgBtn,
                      backgroundColor: matrizActiva ? 'rgba(0,255,255,0.16)' : '#161920',
                      borderColor: matrizActiva ? '#38bdf8' : '#1f242d',
                      color: matrizActiva ? '#38bdf8' : '#9ca3af',
                      fontWeight: matrizActiva ? 'bold' : 'normal'
                    }}
                    title="Clonar componentes en matriz (arrastrar el nodo cyan)"
                  >
                    ⊞ Matriz {matrizActiva ? `(${matrizRows}×${matrizCols})` : ''} ▾
                  </button>
                  {popoverMatrizAbierto && (
                    <div style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      left: 0,
                      zIndex: 200,
                      backgroundColor: '#090a0c',
                      border: '1px solid #1f242d',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      boxShadow: '0 12px 30px rgba(0,0,0,0.75)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      minWidth: '190px'
                    }}>
                      <label style={styles.checkboxLabel}>
                        <input type="checkbox" checked={matrizActiva} onChange={(e) => setMatrizActiva(e.target.checked)} />
                        <span style={{ color: matrizActiva ? '#38bdf8' : '#e5e7eb', fontWeight: 'bold' }}>Activar Clonado Matriz</span>
                      </label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '0.68rem', color: '#9ca3af' }}>Filas:</span>
                        <input type="number" min="1" max="20" value={matrizRows} onChange={(e) => setMatrizRows(Math.max(1, parseInt(e.target.value) || 1))} style={styles.numInput} />
                        <span style={{ color: '#6b7280', fontSize: '0.75rem' }}>×</span>
                        <span style={{ fontSize: '0.68rem', color: '#9ca3af' }}>Cols:</span>
                        <input type="number" min="1" max="20" value={matrizCols} onChange={(e) => setMatrizCols(Math.max(1, parseInt(e.target.value) || 1))} style={styles.numInput} />
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Indicador de Línea Activa + Controles de Topología de Pistas (1→N, Auto, Manual, Unir, Limpiar, Reset Codos) */}
          {activeNetName && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.73rem', color: '#38bdf8', flexWrap: 'wrap' }}>
              <span>Línea Activa:</span>
              <strong style={{ background: 'rgba(0,255,255,0.15)', padding: '2px 8px', borderRadius: '4px', border: '1px solid rgba(0,255,255,0.3)' }}>
                {activeNetName}
              </strong>
              {puedeEditarMapa && esRedPropagable(activeNetName) && (
                <>
                  {/* Selector compacto de modo de topología */}
                  <div style={{ display: 'inline-flex', alignItems: 'center', background: '#0b1120', border: '1px solid #1f242d', borderRadius: '6px', padding: '1px', gap: '2px' }}>
                    <button
                      type="button"
                      onClick={() => cambiarModoTopologiaRed('secuencial')}
                      style={{
                        padding: '2px 6px',
                        borderRadius: '4px',
                        border: 'none',
                        fontSize: '0.64rem',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        background: configRutaRedActiva.modo === 'secuencial' ? '#0284c7' : 'transparent',
                        color: configRutaRedActiva.modo === 'secuencial' ? '#ffffff' : '#94a3b8'
                      }}
                      title="Conectar pads en el orden exacto en que fueron creados (1→2→3→4→5)"
                    >
                       1→N
                    </button>
                    <button
                      type="button"
                      onClick={() => cambiarModoTopologiaRed('mst')}
                      style={{
                        padding: '2px 6px',
                        borderRadius: '4px',
                        border: 'none',
                        fontSize: '0.64rem',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        background: configRutaRedActiva.modo === 'mst' ? '#0284c7' : 'transparent',
                        color: configRutaRedActiva.modo === 'mst' ? '#ffffff' : '#94a3b8'
                      }}
                      title="Conectar automáticamente por cercanía (Árbol MST)"
                    >
                       Auto
                    </button>
                    <button
                      type="button"
                      onClick={() => cambiarModoTopologiaRed('manual')}
                      style={{
                        padding: '2px 6px',
                        borderRadius: '4px',
                        border: 'none',
                        fontSize: '0.64rem',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        background: configRutaRedActiva.modo === 'manual' ? '#7c3aed' : 'transparent',
                        color: configRutaRedActiva.modo === 'manual' ? '#ffffff' : '#94a3b8'
                      }}
                      title="Topología manual: edita qué pads se conectan entre sí"
                    >
                       Manual
                    </button>
                  </div>

                  {/* Botón Unir Pistas (conectar pads haciendo clic en cadena) */}
                  <button
                    type="button"
                    onClick={() => {
                      setModoConectarPistas(prev => {
                        const next = !prev;
                        if (!next) setPadOrigenConexion(null);
                        return next;
                      });
                    }}
                    style={{
                      ...styles.imgBtn,
                      padding: '2px 7px',
                      fontSize: '0.66rem',
                      fontWeight: 'bold',
                      color: modoConectarPistas ? '#042f2e' : '#34d399',
                      borderColor: modoConectarPistas ? '#10b981' : 'rgba(16, 185, 129, 0.45)',
                      backgroundColor: modoConectarPistas ? '#34d399' : 'rgba(16, 185, 129, 0.12)'
                    }}
                    title="Haz clic en Pad 1 → Pad 2 → Pad 3 para unir pistas en orden. Clic en el mismo pad abre otra rama en T. (Esc para salir)"
                  >
                    {modoConectarPistas ? ' Conectando… (Esc)' : ' Unir Pistas'}
                  </button>

                  {/* Botón Limpiar Pistas de la red activa */}
                  <button
                    type="button"
                    onClick={limpiarPistasRedActiva}
                    style={{
                      ...styles.imgBtn,
                      padding: '2px 7px',
                      fontSize: '0.66rem',
                      color: '#f87171',
                      borderColor: 'rgba(239, 68, 68, 0.45)',
                      backgroundColor: 'rgba(239, 68, 68, 0.12)'
                    }}
                    title="Borra solo las líneas de esta red (sin borrar pads ni mediciones) y activa Unir Pistas para rehacerlas desde cero"
                  >
                     Limpiar Pistas
                  </button>

                  {/* Botón Resetear Codos Manuales */}
                  {configRutaRedActiva.nodos && Object.keys(configRutaRedActiva.nodos).length > 0 && (
                    <button
                      type="button"
                      onClick={resetearRutasRedActiva}
                      style={{
                        ...styles.imgBtn,
                        padding: '2px 7px',
                        fontSize: '0.66rem',
                        color: '#fbbf24',
                        borderColor: 'rgba(245, 158, 11, 0.45)',
                        backgroundColor: 'rgba(245, 158, 11, 0.12)'
                      }}
                      title="Restaurar los codos arrastrados manualmente de esta red a trazado ortogonal limpio (conservando las conexiones)"
                    >
                      ↺ Reset Codos
                    </button>
                  )}

                  {/* Botón Invertir Sentido de Flujo */}
                  <button
                    type="button"
                    onClick={invertirSentidoRedActiva}
                    style={{
                      ...styles.imgBtn,
                      padding: '2px 7px',
                      fontSize: '0.66rem',
                      color: configRutaRedActiva.sentido === -1 ? '#f472b6' : '#38bdf8',
                      borderColor: configRutaRedActiva.sentido === -1 ? 'rgba(244, 114, 182, 0.5)' : 'rgba(56, 189, 248, 0.45)',
                      backgroundColor: configRutaRedActiva.sentido === -1 ? 'rgba(244, 114, 182, 0.15)' : 'rgba(56, 189, 248, 0.12)'
                    }}
                    title="Invertir la dirección/sentido en que circulan las rayitas de flujo en esta pista"
                  >
                    ⇄ {configRutaRedActiva.sentido === -1 ? 'Flujo ←' : 'Flujo →'}
                  </button>

                  {/* Botón Animar Flujo de esta Red */}
                  <button
                    type="button"
                    onClick={() => (reproduccionActiva?.modo === 'red' ? setReproduccionActiva(null) : iniciarAnimacionRedActiva())}
                    style={{
                      ...styles.imgBtn,
                      padding: '2px 7px',
                      fontSize: '0.66rem',
                      fontWeight: 'bold',
                      color: reproduccionActiva?.modo === 'red' ? '#042f2e' : '#a7f3d0',
                      borderColor: '#10b981',
                      backgroundColor: reproduccionActiva?.modo === 'red' ? '#34d399' : 'rgba(16, 185, 129, 0.15)'
                    }}
                    title="Animar el recorrido secuencial de los pads de esta red"
                  >
                    {reproduccionActiva?.modo === 'red' ? '⏹ Detener' : '▶ Animar'}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. AREA CENTRAL: LIENZO SVG + PANEL LATERAL */}
      <div style={{ display: 'flex', flex: 1, position: 'relative', minHeight: '500px', overflow: 'hidden' }}>

        {/* VISOR 3D PROCEDURAL (Cuando Modo Consulta está en 3D) */}
        {esModoVista && modoDimension === '3d' && layoutConsulta !== 'esquema' && (
          <Visor3DProceduralPCB
            componentes={componentes}
            placaSize={placaSize}
            cadOutline={cadOutline}
            contornoPlaca={contornoPlaca}
            colorPlacaBitmap={colorPlacaBitmap}
            imgCaraA={imgPlacaCaraAUrl || ''}
            imgCaraB={imgPlacaCaraBUrl || ''}
            caraPlaca={caraPlaca}
            selectedCompId={selectedCompId}
            selectedPadId={selectedPadId}
            activeNetName={activeNetName}
            rutasRedes={rutasRedes}
            onSeleccionarPad={seleccionarPadYNavegar}
            onCambiarCara={setCaraPlaca}
            onLimpiarSeleccion={() => { setSelectedCompId(null); setSelectedPadId('1'); }}
            enfoque={enfoque3D}
            ensamble={ensamble}
            placaSuperior={placaSuperior}
            onAbrirSuperior={abrirPlacaSuperior}
          />
        )}

        {/* LIENZO SVG 2D (Oculto si Modo Consulta está en '3D' o en solo 'esquema') */}
        {(!esModoVista || modoDimension === '2d') && layoutConsulta !== 'esquema' && (
          <div
            ref={svgContainerRef}
            style={{
              ...styles.canvasContainer,
              ...(esModoVista ? { backgroundColor: '#090a0c' } : {}),
              cursor: tool === 'pan' ? (isPanning ? 'grabbing' : 'grab') : (isDraggingComp ? 'move' : ((pinFpcActivoParaVincular || modoConectarPistas) ? 'crosshair' : 'default'))
            }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={() => {
              if (isPanning) terminarPan();
              terminarArrastre();
              terminarRecuadro(true);
              setHoveredComp(null);
              lastMouseCanvasPosRef.current = null;
              if (selloGhostGroupRef.current) selloGhostGroupRef.current.style.display = 'none';
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            {/* BARRA FLOTANTE DE REPRODUCCIÓN SECUENCIAL (Estudio, Consulta y Diagnóstico) */}
            {reproduccionActiva && (
              <div
                className="interactive-handle"
                onMouseDown={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  bottom: '18px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  zIndex: 65,
                  backgroundColor: 'rgba(9, 13, 22, 0.94)',
                  border: '1.5px solid #38bdf8',
                  borderRadius: '999px',
                  padding: '6px 14px',
                  boxShadow: '0 10px 28px rgba(0,0,0,0.7)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontSize: '0.73rem',
                  color: '#f8fafc',
                  flexWrap: 'wrap',
                  maxWidth: '92%'
                }}
              >
                <strong style={{ color: '#38bdf8' }}>
                  {reproduccionActiva.enPuente && reproduccionActiva.compPuenteNombre
                    ? ` Cruza ${reproduccionActiva.compPuenteNombre}`
                    : `Paso ${reproduccionActiva.pasoIdx + 1}/${reproduccionActiva.pasos.length}: ${reproduccionActiva.pasos[reproduccionActiva.pasoIdx]?.netName || ''}`}
                </strong>
                {reproduccionActiva.pasos[reproduccionActiva.pasoIdx]?.etiqueta && !reproduccionActiva.enPuente && (
                  <span style={{ color: '#cbd5e1', fontSize: '0.7rem' }}>
                    — {reproduccionActiva.pasos[reproduccionActiva.pasoIdx].etiqueta}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setReproduccionActiva(prev => prev ? { ...prev, pausado: !prev.pausado } : null)}
                  style={{ background: '#0284c7', color: '#fff', border: 'none', borderRadius: '6px', padding: '3px 8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.68rem' }}
                >
                  {reproduccionActiva.pausado ? '▶ Reanudar' : '⏸ Pausa'}
                </button>
                <button
                  type="button"
                  onClick={() => setReproduccionActiva(prev => {
                    if (!prev) return null;
                    const nextVel = prev.velocidad === 1 ? 1.5 : (prev.velocidad === 1.5 ? 0.5 : 1);
                    return { ...prev, velocidad: nextVel };
                  })}
                  style={{ background: '#161920', color: '#e2e8f0', border: '1px solid #1f242d', borderRadius: '6px', padding: '3px 7px', cursor: 'pointer', fontSize: '0.68rem' }}
                  title="Cambiar velocidad de animación"
                >
                  {reproduccionActiva.velocidad}x
                </button>
                <button
                  type="button"
                  onClick={() => setReproduccionActiva(prev => prev ? { ...prev, loop: !prev.loop } : null)}
                  style={{
                    background: reproduccionActiva.loop ? 'rgba(16, 185, 129, 0.2)' : '#161920',
                    color: reproduccionActiva.loop ? '#34d399' : '#94a3b8',
                    border: '1px solid #1f242d',
                    borderRadius: '6px',
                    padding: '3px 7px',
                    cursor: 'pointer',
                    fontSize: '0.68rem'
                  }}
                  title="Alternar bucle infinito"
                >
                  
                </button>
                {puedeEditarMapa && (
                  <button
                    type="button"
                    disabled={exportandoVideoProgreso !== null}
                    onClick={() => lanzarExportacionVideo(reproduccionActiva.nombreTitulo, reproduccionActiva.pasos)}
                    style={{
                      background: exportandoVideoProgreso !== null ? '#92400e' : '#7c3aed',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '3px 8px',
                      cursor: exportandoVideoProgreso !== null ? 'wait' : 'pointer',
                      fontWeight: 'bold',
                      fontSize: '0.68rem'
                    }}
                    title="Exportar esta secuencia animada como video .webm (100% en tu navegador)"
                  >
                    {exportandoVideoProgreso !== null ? ` ${exportandoVideoProgreso}%` : ' Video'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReproduccionActiva(null)}
                  style={{ background: '#dc2626', color: '#fff', border: 'none', borderRadius: '6px', padding: '3px 7px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.68rem' }}
                  title="Detener animación"
                >
                  ✕
                </button>
              </div>
            )}

            {/* PANEL DE SECUENCIAS MULTI-RED (Edición + Video solo en Estudio; Solo Lectura en Consulta y Diagnóstico) */}
            {panelSecuenciasAbierto && (
              <div
                className="interactive-handle"
                onMouseDown={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  top: '14px',
                  right: '14px',
                  zIndex: 70,
                  width: '340px',
                  maxHeight: '80vh',
                  overflowY: 'auto',
                  backgroundColor: '#090a0c',
                  border: '1.5px solid #f59e0b',
                  borderRadius: '12px',
                  padding: '14px',
                  color: '#e5e7eb',
                  boxShadow: '0 16px 40px rgba(0,0,0,0.8)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #161920', paddingBottom: '8px' }}>
                  <strong style={{ color: '#fbbf24', fontSize: '0.82rem' }}> Secuencias de Funcionamiento ({sectorPlaca})</strong>
                  <button type="button" onClick={() => setPanelSecuenciasAbierto(false)} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', fontWeight: 'bold' }}>✕</button>
                </div>

                {secuencias.length === 0 ? (
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8', background: '#111317', padding: '10px', borderRadius: '8px' }}>
                    No hay secuencias guardadas en este sector todavía.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {secuencias.map(seq => (
                      <div key={seq.id} style={{ background: '#111317', border: '1px solid #161920', borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                          <strong style={{ fontSize: '0.76rem', color: '#38bdf8' }}>{seq.nombre}</strong>
                          <span style={{ fontSize: '0.66rem', color: '#94a3b8' }}>{(seq.pasos || []).length} pasos</span>
                        </div>
                        <div style={{ fontSize: '0.66rem', color: '#cbd5e1' }}>
                          {(seq.pasos || []).map(p => p.netName).join(' → ')}
                        </div>
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '2px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              iniciarReproduccionPasos({
                                modo: 'secuencia',
                                secuenciaId: seq.id,
                                nombreTitulo: seq.nombre,
                                pasos: seq.pasos || []
                              });
                              setPanelSecuenciasAbierto(false);
                            }}
                            style={{ background: '#059669', color: '#fff', border: 'none', borderRadius: '5px', padding: '3px 8px', fontSize: '0.68rem', fontWeight: 'bold', cursor: 'pointer' }}
                          >
                            ▶ Reproducir
                          </button>
                          {puedeEditarMapa && (
                            <>
                              <button
                                type="button"
                                disabled={exportandoVideoProgreso !== null}
                                onClick={() => lanzarExportacionVideo(seq.nombre, seq.pasos || [])}
                                style={{ background: '#7c3aed', color: '#fff', border: 'none', borderRadius: '5px', padding: '3px 8px', fontSize: '0.68rem', fontWeight: 'bold', cursor: 'pointer' }}
                                title="Exportar video .webm (exclusivo de Estudio)"
                              >
                                {exportandoVideoProgreso !== null ? ` ${exportandoVideoProgreso}%` : ' Video'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSecuenciaEditandoId(seq.id);
                                  setSecuenciaDraftNombre(seq.nombre || '');
                                  setSecuenciaDraftPasos(Array.isArray(seq.pasos) ? seq.pasos : []);
                                }}
                                style={{ background: '#161920', color: '#cbd5e1', border: '1px solid #1f242d', borderRadius: '5px', padding: '3px 7px', fontSize: '0.66rem', cursor: 'pointer' }}
                              >
                                
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  guardarSnapshotHistorial();
                                  setSecuencias(prev => prev.filter(s => s.id !== seq.id));
                                }}
                                style={{ background: 'rgba(220,38,38,0.2)', color: '#f87171', border: '1px solid rgba(220,38,38,0.4)', borderRadius: '5px', padding: '3px 7px', fontSize: '0.66rem', cursor: 'pointer' }}
                              >
                                
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Creador / Editor de Secuencias (EXCLUSIVO DE MODO ESTUDIO) */}
                {puedeEditarMapa && (
                  <div style={{ borderTop: '1px solid #161920', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    <strong style={{ fontSize: '0.74rem', color: '#34d399' }}>
                      {secuenciaEditandoId ? ' Editando Secuencia' : ' Nueva Secuencia Multi-Red'}
                    </strong>
                    <input
                      type="text"
                      placeholder="Ej: Ruta de Carga VBUS → OVP → VSYS"
                      value={secuenciaDraftNombre}
                      onChange={(e) => setSecuenciaDraftNombre(e.target.value)}
                      style={{ background: '#090d16', color: '#f8fafc', border: '1px solid #1f242d', borderRadius: '6px', padding: '5px 8px', fontSize: '0.73rem' }}
                    />
                    <div style={{ display: 'flex', gap: '5px' }}>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          setSecuenciaDraftPasos(prev => [...prev, { netName: val, sentido: 1, etiqueta: '' }]);
                          e.target.value = '';
                        }}
                        style={{ flex: 1, background: '#090d16', color: '#f8fafc', border: '1px solid #1f242d', borderRadius: '6px', padding: '4px 6px', fontSize: '0.71rem' }}
                      >
                        <option value="">+ Agregar red del sector...</option>
                        {redesDisponiblesSector.map(r => (
                          <option key={r.netNorm} value={r.netName}>{r.netName} ({r.count} pads)</option>
                        ))}
                      </select>
                    </div>

                    {secuenciaDraftPasos.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '150px', overflowY: 'auto' }}>
                        {secuenciaDraftPasos.map((paso, idx) => (
                          <div key={`${paso.netName}_${idx}`} style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#161920', padding: '4px 6px', borderRadius: '6px', fontSize: '0.68rem' }}>
                            <span style={{ color: '#38bdf8', fontWeight: 'bold' }}>{idx + 1}.</span>
                            <span style={{ color: '#f8fafc', fontWeight: 'bold', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{paso.netName}</span>
                            <input
                              type="text"
                              placeholder="Nota (opcional)"
                              value={paso.etiqueta || ''}
                              onChange={(e) => {
                                const txt = e.target.value;
                                setSecuenciaDraftPasos(prev => prev.map((p, i) => i === idx ? { ...p, etiqueta: txt } : p));
                              }}
                              style={{ width: '90px', background: '#090d16', color: '#e2e8f0', border: '1px solid #1f242d', borderRadius: '4px', padding: '2px 4px', fontSize: '0.65rem' }}
                            />
                            <button
                              type="button"
                              onClick={() => setSecuenciaDraftPasos(prev => prev.map((p, i) => i === idx ? { ...p, sentido: p.sentido === -1 ? 1 : -1 } : p))}
                              style={{ background: '#090a0c', color: '#38bdf8', border: '1px solid #1f242d', borderRadius: '4px', padding: '2px 5px', cursor: 'pointer', fontSize: '0.65rem' }}
                              title="Cambiar sentido"
                            >
                              {paso.sentido === -1 ? '←' : '→'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSecuenciaDraftPasos(prev => prev.filter((_, i) => i !== idx))}
                              style={{ background: 'none', color: '#f87171', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        disabled={!secuenciaDraftNombre.trim() || secuenciaDraftPasos.length === 0}
                        onClick={() => {
                          const nombreLimpio = secuenciaDraftNombre.trim();
                          if (!nombreLimpio || secuenciaDraftPasos.length === 0) return;
                          if (secuenciaEditandoId) {
                            setSecuencias(prev => prev.map(s => s.id === secuenciaEditandoId ? { ...s, nombre: nombreLimpio, pasos: secuenciaDraftPasos } : s));
                          } else {
                            setSecuencias(prev => [...prev, { id: `seq_${Date.now()}`, nombre: nombreLimpio, pasos: secuenciaDraftPasos }]);
                          }
                          setSecuenciaEditandoId(null);
                          setSecuenciaDraftNombre('');
                          setSecuenciaDraftPasos([]);
                          setAvisoHudInline({ tipo: 'exito', texto: ` Secuencia "${nombreLimpio}" guardada en el sector. Pulsa "Guardar placa" para conservarla.` });
                        }}
                        style={{
                          flex: 1,
                          background: (!secuenciaDraftNombre.trim() || secuenciaDraftPasos.length === 0) ? '#161920' : '#10b981',
                          color: (!secuenciaDraftNombre.trim() || secuenciaDraftPasos.length === 0) ? '#6b7280' : '#fff',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '6px',
                          fontWeight: 'bold',
                          fontSize: '0.72rem',
                          cursor: (!secuenciaDraftNombre.trim() || secuenciaDraftPasos.length === 0) ? 'not-allowed' : 'pointer'
                        }}
                      >
                        {secuenciaEditandoId ? ' Actualizar Secuencia' : ' Guardar Secuencia'}
                      </button>
                      {secuenciaEditandoId && (
                        <button
                          type="button"
                          onClick={() => { setSecuenciaEditandoId(null); setSecuenciaDraftNombre(''); setSecuenciaDraftPasos([]); }}
                          style={{ background: '#1f242d', color: '#e2e8f0', border: 'none', borderRadius: '6px', padding: '6px 10px', fontSize: '0.72rem', cursor: 'pointer' }}
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* BANNER FLOTANTE: MODO UNIR PISTAS */}
            {modoConectarPistas && activeNetName && (
              <div style={{
                position: 'absolute',
                top: '12px',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 60,
                background: 'rgba(6, 78, 59, 0.94)',
                border: '1.5px solid #34d399',
                color: '#ecfdf5',
                padding: '6px 14px',
                borderRadius: '999px',
                fontSize: '0.74rem',
                fontWeight: 'bold',
                boxShadow: '0 8px 24px rgba(0,0,0,0.55)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                pointerEvents: 'auto'
              }}>
                <span>
                   Unir Pistas ({activeNetName}): Clic en Pad 1 → Pad 2 → Pad 3… (Clic en el mismo pad abre rama en &quot;T&quot;)
                </span>
                <button
                  type="button"
                  onClick={() => { setModoConectarPistas(false); setPadOrigenConexion(null); }}
                  style={{ background: '#047857', color: '#ffffff', border: '1px solid #6ee7b7', borderRadius: '6px', padding: '2px 8px', cursor: 'pointer', fontSize: '0.68rem', fontWeight: 'bold' }}
                >
                  Listo (Esc)
                </button>
              </div>
            )}
            {/* BANNER FLOTANTE: MODO ESTAMPADO FPC */}
            {pinFpcActivoParaVincular && (
              <div style={{
                position: 'absolute',
                top: '12px',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 110,
                backgroundColor: '#042f2eed',
                backdropFilter: 'blur(8px)',
                border: '1.5px solid #2dd4bf',
                borderRadius: '8px',
                padding: '8px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                boxShadow: '0 6px 20px rgba(0,0,0,0.6)',
                color: '#fff',
                fontSize: '0.75rem',
                animation: 'fadeIn 0.2s'
              }}>
                <span>
                   <strong>Modo Estampado:</strong> Haz clic en un pad para asignarle el Pin {pinFpcActivoParaVincular.id} ({pinFpcActivoParaVincular.nombre})
                </span>
                <button
                  type="button"
                  onClick={() => setPinFpcActivoParaVincular(null)}
                  style={{
                    padding: '3px 8px',
                    backgroundColor: '#161920',
                    color: '#f87171',
                    border: '1px solid #1f242d',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.7rem',
                    fontWeight: 'bold'
                  }}
                >
                  Cancelar (Esc)
                </button>
              </div>
            )}

            {/* MINI HUD FLOTANTE: MEDICIÓN GUIADA EN ORDEN */}
            {modoMedicionGuiada && (
              <div style={{
                position: 'absolute',
                top: pinFpcActivoParaVincular ? '60px' : '12px',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 109,
                backgroundColor: '#0c0f18ee',
                backdropFilter: 'blur(8px)',
                border: '1.5px solid #3b82f6',
                borderRadius: '8px',
                padding: '6px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                boxShadow: '0 6px 25px rgba(0,0,0,0.7)',
                color: '#fff',
                fontSize: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <button
                    type="button"
                    onClick={retrocederPadMedicion}
                    style={{
                      padding: '4px 8px',
                      backgroundColor: '#161920',
                      color: '#e5e7eb',
                      border: '1px solid #1f242d',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '2px',
                      fontSize: '0.72rem',
                      fontWeight: 'bold'
                    }}
                    title="Retroceder al pad anterior (Flecha Izquierda)"
                  >
                    <ChevronLeft size={14} /> Anterior
                  </button>

                  <button
                    type="button"
                    onClick={avanzarSiguientePadMedicion}
                    style={{
                      padding: '4px 8px',
                      backgroundColor: '#161920',
                      color: '#e5e7eb',
                      border: '1px solid #1f242d',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '2px',
                      fontSize: '0.72rem',
                      fontWeight: 'bold'
                    }}
                    title="Avanzar al siguiente pad (Flecha Derecha)"
                  >
                    Siguiente <ChevronRight size={14} />
                  </button>
                </div>

                {(() => {
                  const idxActual = padsMediblesCaraActual.findIndex(
                    item => item.compId === selectedCompId && item.padId === selectedPadId
                  );
                  const total = padsMediblesCaraActual.length;
                  const medidos = padsMediblesCaraActual.filter(item => item.medido).length;

                  return (
                    <div style={{ textAlign: 'center', minWidth: '140px' }}>
                      <div style={{ fontWeight: 'bold', color: '#38bdf8' }}>
                        Pad {idxActual !== -1 ? idxActual + 1 : '-'} de {total}
                        <span style={{ fontSize: '0.66rem', color: '#9ca3af', marginLeft: '6px' }}>
                          ({medidos}/{total} medidos)
                        </span>
                      </div>
                      <div style={{ fontSize: '0.67rem', color: '#e5e7eb' }}>
                        {padActivo?.netName || 'Sin Net'} <span style={{ color: '#6b7280' }}>({compActivo?.nombre || '---'})</span>
                      </div>
                    </div>
                  );
                })()}

                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: soloPadsPendientes ? '#10b981' : '#9ca3af', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={soloPadsPendientes}
                    onChange={(e) => setSoloPadsPendientes(e.target.checked)}
                  />
                  Saltar medidos
                </label>

                <button
                  type="button"
                  onClick={() => { setModoMedicionGuiada(false); setAvisoHudInline(null); }}
                  style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '2px' }}
                  title="Salir del modo medición guiada (Esc)"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {/* BANNER FLOTANTE: MODO FUSIÓN DE 2 PADS EN SMD */}
            {modoFusionPadOrigen && (
              <div
                className="interactive-handle"
                onMouseDown={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  top: '12px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  zIndex: 115,
                  backgroundColor: '#111317',
                  border: '1px solid #3b82f6',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  color: '#f3f4f6',
                  fontSize: '0.73rem',
                  pointerEvents: 'auto'
                }}
              >
                <span>
                  Haz clic en el segundo pad suelto para fusionarlos en <strong>{modoFusionPadOrigen.tipoDestino}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setModoFusionPadOrigen(null)}
                  style={{
                    padding: '2px 8px',
                    backgroundColor: '#161920',
                    color: '#9ca3af',
                    border: '1px solid #1f242d',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.68rem',
                    fontWeight: 600
                  }}
                >
                  Cancelar (Esc)
                </button>
              </div>
            )}

            {/* AVISOS INLINE NO BLOQUEANTES */}
            {avisoHudInline && (
              <div
                className="interactive-handle"
                onMouseDown={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  top: modoMedicionGuiada ? (pinFpcActivoParaVincular ? '105px' : '60px') : '12px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  zIndex: 112,
                  backgroundColor: avisoHudInline.tipo === 'exito' ? '#0d231c' : (avisoHudInline.tipo === 'completado' ? '#131d2e' : '#261c0c'),
                  border: `1px solid ${avisoHudInline.tipo === 'exito' ? '#10b981' : (avisoHudInline.tipo === 'completado' ? '#3b82f6' : '#f59e0b')}`,
                  borderRadius: '6px',
                  padding: '6px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  color: '#f3f4f6',
                  fontSize: '0.72rem',
                  pointerEvents: 'auto'
                }}>
                <span>{avisoHudInline.texto}</span>
                {avisoHudInline.accionLabel && (
                  <button
                    type="button"
                    onClick={avisoHudInline.onAccion}
                    style={{
                      padding: '2px 8px',
                      backgroundColor: '#3b82f6',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '4px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      fontSize: '0.68rem'
                    }}
                  >
                    {avisoHudInline.accionLabel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAvisoHudInline(null)}
                  style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: 0 }}
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {/* HUD de Medición del Multímetro (Esquina Superior Izquierda · Visible en Diagnóstico y Estudio, oculto en Solo Ver) */}
            {!esModoVista && (
              <div style={styles.hudContainer}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <div style={{ fontSize: '0.65rem', color: '#9ca3af', fontWeight: 'bold', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: ESCALAS_CONFIG.find(e => e.id === activeScale)?.color || '#3b82f6' }} />
                    {activeScale.toUpperCase()}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {(onConectarUsb || onDesconectarUsb) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (usbConectado) {
                            onDesconectarUsb && onDesconectarUsb();
                          } else {
                            onConectarUsb && onConectarUsb();
                          }
                        }}
                        style={{
                          pointerEvents: 'auto',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '2px 7px',
                          borderRadius: '5px',
                          border: usbConectado ? '1px solid #10b981' : '1px solid #4b5563',
                          backgroundColor: usbConectado ? 'rgba(16, 185, 129, 0.2)' : 'rgba(31, 41, 55, 0.92)',
                          color: usbConectado ? '#34d399' : '#e5e7eb',
                          fontSize: '0.62rem',
                          fontWeight: 'bold',
                          cursor: 'pointer',
                          transition: 'all 0.15s'
                        }}
                        title={usbConectado ? 'Multímetro USB conectado (Clic para desconectar)' : 'Conectar Multímetro USB (UT61E+) sin salir del Boardview'}
                      >
                        <Usb size={11} color={usbConectado ? '#10b981' : '#9ca3af'} />
                        {usbConectado ? 'USB ON' : 'Conectar'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAutoHoldActivo(!autoHoldActivo)}
                      style={{
                        pointerEvents: 'auto',
                        background: 'none',
                        border: 'none',
                        padding: '1px 3px',
                        fontSize: '0.63rem',
                        fontWeight: 'bold',
                        color: autoHoldActivo ? '#10b981' : '#6b7280',
                        cursor: 'pointer'
                      }}
                      title="Alternar Auto-Hold directamente desde el display"
                    >
                      {autoHoldActivo ? '● HOLD' : '○ HOLD'}
                    </button>
                  </div>
                </div>

                {/* Lectura en vivo principal */}
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '2px' }}>
                  <span
                    style={{
                      fontSize: '2rem',
                      fontWeight: 'bold',
                      fontFamily: 'Consolas, monospace',
                      color: '#f3f4f6'
                    }}
                  >
                    {lecturaEnVivo}
                  </span>
                  <span style={{ fontSize: '0.9rem', color: '#9ca3af', fontWeight: 'bold' }}>
                    {unidadLectura !== '---' ? unidadLectura : (activeScale === 'diodo' || activeScale === 'voltio' ? 'V' : (activeScale === 'ua' ? 'uA' : 'Ω'))}
                  </span>
                </div>

                {/* Alerta de Desajuste de Dial vs Escala */}
                {dialMismatch && (
                  <div style={styles.dialMismatchAlert}>
                    <AlertTriangle size={11} color="#f59e0b" />
                    <span>{dialMismatch}</span>
                    {escalaDetectadaDial && (
                      <button
                        onClick={() => seleccionarEscala(escalaDetectadaDial)}
                        style={styles.syncDialBtn}
                        title="Sincronizar escala del visor con el dial del multímetro"
                      >
                        Sincronizar
                      </button>
                    )}
                  </div>
                )}

                {padActivo && (
                  <div style={{ fontSize: '0.7rem', color: '#aaa', marginTop: '4px' }}>
                    Pad: <strong style={{ color: '#38bdf8' }}>{compActivo?.nombre} / Pin {etiquetaPad(padActivo)}</strong> ({padActivo.netName})
                  </div>
                )}
                {padActivo && puntasInvertidas && (
                  <div style={{ fontSize: '12px', color: '#93c5fd', marginTop: '4px' }}>Puntas invertidas</div>
                )}
                {padActivo && TEXTO_HOLD[estadoHold] && (
                  <div role="status" style={{ fontSize: '12px', color: estadoHold === 'guardado' ? '#34d399' : '#8b92a5', marginTop: '4px' }}>{TEXTO_HOLD[estadoHold]}</div>
                )}
              </div>
            )}

            {/* Zoom Controls Overlay (Oculto en Modo Consulta IDE porque ya está en la sub-barra) */}
            {!esModoVista && (
              <div style={styles.zoomControls}>
                <button onClick={() => zoomCentro(1.25)} style={styles.zoomBtn} title="Acercar"><ZoomIn size={16} /></button>
                <button onClick={() => zoomCentro(1 / 1.25)} style={styles.zoomBtn} title="Alejar"><ZoomOut size={16} /></button>
                <button onClick={() => fitToView()} style={styles.zoomBtn} title="Ajustar imagen a la vista"><Maximize2 size={15} /></button>
              </div>
            )}

            {/* Botón flotante para reabrir el panel de detalles cuando está oculto (solo en Diagnóstico y Estudio) */}
            {!sidebarAbierto && !esModoVista && (
              <button
                type="button"
                onClick={() => setSidebarAbierto(true)}
                style={{
                  position: 'absolute',
                  top: '16px',
                  right: '16px',
                  zIndex: 35,
                  backgroundColor: 'rgba(17, 24, 39, 0.95)',
                  color: '#38bdf8',
                  border: '1.5px solid #1f242d',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  fontSize: '0.75rem',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  boxShadow: '0 4px 15px rgba(0,0,0,0.6)',
                  backdropFilter: 'blur(6px)'
                }}
                title="Mostrar panel de Detalles de Selección"
              >
                <ChevronLeft size={16} /> Detalles de Selección
              </button>
            )}

            {/* Asistente Inteligente de Reasignación si está en Placa Completa con fotos o componentes (solo en Modo Estudio) */}
            {puedeEditarMapa && sectorPlaca === 'Placa Completa' && sectorActivoInfo.tieneDatos && !placaExterna && !placaSinFoto && !bannerReasignarCerrado && (
              <div style={{
                position: 'absolute',
                top: '16px',
                left: '50%',
                transform: 'translateX(-50%)',
                backgroundColor: 'rgba(17, 24, 39, 0.95)',
                border: '1.5px solid #f59e0b',
                borderRadius: '10px',
                padding: '7px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                boxShadow: '0 8px 25px rgba(245, 158, 11, 0.3)',
                backdropFilter: 'blur(8px)',
                zIndex: 34,
                maxWidth: '92%'
              }}>
                <span style={{ fontSize: '0.76rem', color: '#fef3c7' }}>
                   ¿Esta foto o área mapeada es de una sección específica (como Backlight)?
                </span>
                <button
                  type="button"
                  onClick={() => reasignarSector('Placa Completa', 'Backlight / Pantalla LCD')}
                  style={{
                    padding: '4px 10px',
                    backgroundColor: '#f59e0b',
                    color: '#000',
                    border: 'none',
                    borderRadius: '5px',
                    fontSize: '0.72rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                  title="Mover foto y componentes inmediatamente a 'Backlight / Pantalla LCD' sin perder nada"
                >
                   Reasignar a Backlight LCD
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSectorModalOrigen(sectorPlaca);
                    setSectorDestinoInput('');
                    setModalReasignarSector(true);
                  }}
                  style={{
                    padding: '4px 8px',
                    backgroundColor: '#1f242d',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '5px',
                    fontSize: '0.72rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                  title="Elegir otra sección"
                >
                  <Edit3 size={11} style={{ display: 'inline', marginRight: '3px' }} /> Otro sector...
                </button>
                <button
                  type="button"
                  onClick={() => setBannerReasignarCerrado(true)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#9ca3af',
                    cursor: 'pointer',
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                  title="Cerrar sugerencia"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Banner de Orientación Flotante No Invasivo (Se oculta automáticamente al subir imagen o dibujar, o con la X) */}
            {!bannerGuiaCerrado && componentesVisibles.length === 0 && activeImgPlacaUrl === IMAGEN_PREDETERMINADA && (
              <div style={{
                position: 'absolute',
                bottom: '22px',
                left: '50%',
                transform: 'translateX(-50%)',
                backgroundColor: 'rgba(17, 24, 39, 0.94)',
                border: '1px solid #1f242d',
                borderRadius: '12px',
                padding: '10px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                boxShadow: '0 12px 30px rgba(0,0,0,0.7)',
                backdropFilter: 'blur(8px)',
                zIndex: 30,
                maxWidth: '90%'
              }}>
                <Map size={18} color="#38bdf8" style={{ flexShrink: 0 }} />
                <span style={{ fontSize: '0.78rem', color: '#e5e7eb' }}>
                  Mapeando <strong>Cara {caraPlaca} · Sector "{sectorPlaca}"</strong>. Sube una foto de esta área usando <strong>"Subir Foto"</strong>, usa <strong style={{ color: '#38bdf8' }}>+ Dibujar SMD</strong> o crea la placa desde un plano con <strong>PDF/CAD</strong>.
                </span>
                <button
                  type="button"
                  onClick={() => { setTool('drawSMD'); setBannerGuiaCerrado(true); }}
                  style={{
                    padding: '4px 10px',
                    backgroundColor: '#3b82f6',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '0.72rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  + Dibujar SMD
                </button>
                <button
                  type="button"
                  onClick={() => setBannerGuiaCerrado(true)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#9ca3af',
                    cursor: 'pointer',
                    padding: '3px',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                  title="Cerrar aviso"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {/* BANNER FLOTANTE HUD cuando la herramienta Contorno PCB está activa */}
            {tool === 'drawOutline' && puedeEditarMapa && (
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
                  border: '1px solid #3b82f6',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  color: '#e5e7eb',
                  fontSize: '0.73rem',
                  flexWrap: 'wrap',
                  pointerEvents: 'auto'
                }}
              >
                <Segmentado
                  etiqueta="Qué se dibuja"
                  valor={trazoContorno}
                  onCambiar={(v) => { setOutlineTemp([]); setOutlineCursor(null); setTrazoContorno(v); }}
                  opciones={[{ id: 'borde', label: 'Borde de la placa' }, { id: 'agujero', label: 'Agujero' }]}
                />
                <span style={{ color: '#8b92a5' }}>
                  {outlineTemp.length > 0 ? `${outlineTemp.length} puntos. ` : ''}Clic en esquinas (Shift: 0°/45°/90°) y cierra en el punto verde o Enter.
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', paddingLeft: '6px', borderLeft: '1px solid #1f242d' }}>
                  {[
                    { hex: '#1c1f26', label: 'Carbón IDE' },
                    { hex: '#132a1e', label: 'Verde PCB' },
                    { hex: '#122136', label: 'Azul PCB' },
                    { hex: '#121418', label: 'Negro Mate' }
                  ].map(preset => (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => setColorPlacaBitmap(preset.hex)}
                      title={preset.label}
                      style={{
                        width: '15px',
                        height: '15px',
                        borderRadius: '50%',
                        backgroundColor: preset.hex,
                        border: colorPlacaBitmap === preset.hex ? '2px solid #f3f4f6' : '1px solid #4b5563',
                        cursor: 'pointer',
                        padding: 0
                      }}
                    />
                  ))}
                </div>
                {outlineTemp.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOutlineTemp(prev => prev.slice(0, -1))}
                    style={{ padding: '3px 7px', backgroundColor: '#161920', border: '1px solid #1f242d', color: '#cbd5e1', borderRadius: '4px', fontSize: '0.68rem', cursor: 'pointer' }}
                  >
                    Deshacer punto
                  </button>
                )}
                {outlineTemp.length >= 3 && (
                  <button
                    type="button"
                    onClick={cerrarContornoPcb}
                    style={{ padding: '3px 8px', backgroundColor: '#2563eb', border: 'none', color: '#ffffff', borderRadius: '4px', fontSize: '0.68rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    {trazoContorno === 'agujero' ? 'Cerrar agujero' : 'Cerrar contorno'}
                  </button>
                )}
                {trazoContorno === 'agujero' && ensamble?.huecos?.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEnsamble(prev => ({ ...prev, huecos: prev.huecos.slice(0, -1) }))}
                    style={{ padding: '3px 7px', backgroundColor: '#161920', border: '1px solid #1f242d', color: '#f87171', borderRadius: '4px', fontSize: '0.68rem', cursor: 'pointer' }}
                  >
                    Quitar último agujero ({ensamble.huecos.length})
                  </button>
                )}
                {trazoContorno === 'borde' && contornoPlaca.length > 2 && (
                  <button
                    type="button"
                    onClick={() => { guardarSnapshotHistorial(); setContornoPlaca([]); }}
                    style={{ padding: '3px 7px', backgroundColor: '#221518', border: '1px solid #471d22', color: '#f87171', borderRadius: '4px', fontSize: '0.68rem', cursor: 'pointer' }}
                  >
                    Borrar guardado
                  </button>
                )}
                <ControlesFotoGuia
                  fotoGuia={fotoGuia}
                  bloqueada={outlineTemp.length > 0}
                  onError={(texto) => setAvisoHudInline({ tipo: 'error', texto })}
                />
                <button
                  type="button"
                  onClick={() => { setOutlineTemp([]); setOutlineCursor(null); setTool('select'); }}
                  style={{ padding: '3px 8px', backgroundColor: '#161920', border: '1px solid #1f242d', color: '#9ca3af', borderRadius: '4px', fontSize: '0.68rem', cursor: 'pointer' }}
                >
                  {trazoContorno === 'agujero' ? 'Terminar (Esc)' : 'Cancelar (Esc)'}
                </button>
              </div>
            )}

            {/* Banner Flotante HUD cuando la herramienta Dibujar SMD está activa */}
            {tool === 'drawSMD' && (
              esTipoSelloSmd(tipoDrawing) ? (() => {
                const compRefCalib = extraerDimensionesDesdeComponente(compActivo)
                  ? compActivo
                  : ([...componentes].reverse().find(c => extraerDimensionesDesdeComponente(c)) || null);
                return (
                  <BarraSelloSMD
                    tipoDrawing={tipoDrawing}
                    modoSelloSmd={modoSelloSmd}
                    onToggleModoSello={(activar) => {
                      setModoSelloSmd(activar);
                      setDrawingStep(0);
                      setPad1Temp(null);
                      setPad2Temp(null);
                    }}
                    selloPreset={selloPreset}
                    onSeleccionarPreset={(p) => setSelloPreset(p)}
                    selloEscala={selloEscala}
                    onCambiarEscala={(delta) => setSelloEscala(prev => Math.max(0.3, Math.min(6.0, Number((prev + delta).toFixed(1)))))}
                    selloRotado90={selloRotado90}
                    onToggleRotar={() => setSelloRotado90(prev => !prev)}
                    selloDimsCustom={selloDimsCustom}
                    nombreCompCalibracion={compRefCalib?.nombre || null}
                    puedeCalibrarDesdeSeleccion={Boolean(compRefCalib)}
                    onCalibrarDesdeSeleccion={() => {
                      const dims = extraerDimensionesDesdeComponente(compRefCalib);
                      if (!dims) return;
                      setSelloDimsCustom({ w: dims.w, h: dims.h, padFrac: dims.padFrac });
                      setSelloPreset('custom');
                      setSelloEscala(1.0);
                      setSelloRotado90(Boolean(dims.rotadoInicial));
                    }}
                    dibujoContinuo={dibujoContinuo}
                    onToggleContinuo={(v) => setDibujoContinuo(v)}
                    drawingStep={drawingStep}
                    isShiftDown={isShiftDown}
                    onSalir={() => {
                      setTool('select');
                      setDrawingStep(0);
                      setPad1Temp(null);
                      setPad2Temp(null);
                      if (selloGhostGroupRef.current) selloGhostGroupRef.current.style.display = 'none';
                    }}
                  />
                );
              })() : (
                <div style={{
                  position: 'absolute',
                  top: '16px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  backgroundColor: 'rgba(15, 23, 42, 0.96)',
                  border: '2px solid #f59e0b',
                  borderRadius: '10px',
                  padding: '8px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  boxShadow: '0 8px 30px rgba(245, 158, 11, 0.45)',
                  backdropFilter: 'blur(8px)',
                  zIndex: 35,
                  animation: 'pulseGlow 2.5s infinite ease-in-out'
                }}>
                  <span style={{ fontSize: '0.82rem', color: '#fbbf24', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    DIBUJAR: {
                      tipoDrawing === 'Pin_FPC' ? 'Pin FPC (J) — 1 Solo Pin Rectangular' :
                        tipoDrawing === 'Peine_FPC' ? `Peine FPC (${peineFpcPines} pines · ${peineFpcFilas} fila${peineFpcFilas > 1 ? 's' : ''})` :
                          tipoDrawing === 'IC' ? 'IC (U) — Arrastra sobre el integrado' :
                            tipoDrawing === 'Conector' ? `Conector (J) — ${FPC_CONNECTOR_PRESETS[conectorPreset]?.label || 'Conector'}${conectorPreset !== 'libre' ? ` (${conectorNumPines}p)` : ''}` :
                              tipoDrawing === 'TestPoint' ? 'Test Point (TP) — 1 Solo Pin Circular' :
                                'Transistor (Q) — 3 Pines (SOT-23 / 2E)'
                    }
                  </span>
                  <span style={{ fontSize: '0.78rem', color: '#e2e8f0' }}>
                    {tipoDrawing === 'Peine_FPC' ? (
                      drawingStep === 0 ? 'Arrastra un rectángulo cubriendo el conector FPC en la foto' : 'Suelta el mouse para generar todos los pines auto-numerados'
                    ) : (tipoDrawing === 'IC' || tipoDrawing === 'Conector' || tipoDrawing === 'Pin_FPC' || tipoDrawing === 'TestPoint') ? (
                      drawingStep === 0 ? `Haz clic o arrastra sobre el ${tipoDrawing === 'IC' ? 'integrado' : (tipoDrawing === 'Conector' ? 'conector' : 'punto')}${tipoDrawing === 'TestPoint' ? ' (Shift: ovalado)' : ''}${dibujoContinuo ? ' (Ráfaga activa)' : ''}` : 'Suelta el mouse para fijar'
                    ) : (
                      <>
                        {drawingStep === 0 && 'Paso 1: Arrastra sobre el 1er Pad'}
                        {drawingStep === 1 && 'Paso 1: Suelta para fijar tamaño'}
                        {drawingStep === 2 && `Paso 2: Clic en el 2do Pad (${isShiftDown ? 'Eje bloqueado' : 'Shift alinea recto'})`}
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => { setTool('select'); setDrawingStep(0); setPad1Temp(null); setPad2Temp(null); }}
                    style={{
                      padding: '4px 10px',
                      backgroundColor: '#1f242d',
                      border: '1px solid #4b5563',
                      color: '#f3f4f6',
                      borderRadius: '6px',
                      fontSize: '0.73rem',
                      fontWeight: 'bold',
                      cursor: 'pointer'
                    }}
                    title="Salir del modo dibujo y volver al puntero (o presiona ESC)"
                  >
                    Salir a Puntero (ESC)
                  </button>
                </div>
              )
            )}

            {/* Modal Lateral Flotante para Calibrar Matriz BGA / QFN de un IC sobre la foto */}
            {puedeEditarMapa && modalGeneradorIcAbierto && compActivo?.tipo === 'IC' && (
              <ModalGeneradorIC
                comp={compActivo}
                onPreviewChange={(preview) => setIcPreviewConfig(preview)}
                onCancelar={() => {
                  setModalGeneradorIcAbierto(false);
                  setIcPreviewConfig(null);
                }}
                onAplicar={(resultado) => {
                  const nuevosIds = new Set(resultado.pads.map(p => String(p.id)));
                  const eliminadosKeys = new Set(
                    (compActivo.pads || [])
                      .filter(p => !nuevosIds.has(String(p.id)))
                      .map(p => crearPadKey(compActivo.id, p.id))
                  );

                  guardarSnapshotHistorial();
                  setComponentes(prev => prev.map(c => {
                    if (c.id !== compActivo.id) return c;
                    return {
                      ...c,
                      esquinaGuia: resultado.esquinaGuia,
                      bgaConfig: resultado.bgaConfig,
                      pads: resultado.pads
                    };
                  }));
                  if (eliminadosKeys.size > 0) {
                    setRutasRedes(prev => repararRutasTrasEliminarPads(prev, eliminadosKeys));
                  }
                  if (!nuevosIds.has(String(selectedPadId)) && resultado.pads[0]) {
                    setSelectedPadId(resultado.pads[0].id);
                  }
                  setModalGeneradorIcAbierto(false);
                  setIcPreviewConfig(null);
                  setAvisoHudInline({
                    tipo: 'exito',
                    texto: `${compActivo.nombre}: matriz ${resultado.bgaConfig.etiquetado.toUpperCase()} (${resultado.pads.length} pines, Pin 1 en ${resultado.esquinaGuia}) aplicada.`
                  });
                }}
              />
            )}

            {/* Notificación flotante de estado de carga y optimización de imágenes */}
            {estadoCargaImagen && (
              <div style={{
                position: 'absolute',
                top: tool === 'drawSMD' ? '65px' : '16px',
                left: '50%',
                transform: 'translateX(-50%)',
                backgroundColor: estadoCargaImagen.tipo === 'error' ? 'rgba(220, 38, 38, 0.95)' : (estadoCargaImagen.tipo === 'aviso' ? 'rgba(217, 119, 6, 0.95)' : 'rgba(16, 185, 129, 0.95)'),
                color: '#ffffff',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                borderRadius: '8px',
                padding: '7px 16px',
                fontSize: '0.75rem',
                fontWeight: 'bold',
                boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
                zIndex: 36,
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}>
                <span>{estadoCargaImagen.mensaje}</span>
                <button
                  onClick={() => setEstadoCargaImagen(null)}
                  style={{ background: 'transparent', border: 'none', color: '#ffffff', cursor: 'pointer', padding: 0 }}
                  title="Cerrar notificación"
                >
                  ✕
                </button>
              </div>
            )}

            <svg
              id="svg-boardview"
              ref={svgRef}
              width="100%"
              height="100%"
              style={{ display: 'block', backgroundColor: esModoVista ? '#090a0c' : '#0a0d16' }}
            >
              <defs>
                <pattern id="gridPattern" width="30" height="30" patternUnits="userSpaceOnUse">
                  <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#161920" strokeWidth="0.5" />
                </pattern>
                <style>{`
                @keyframes pulseDrawBtn {
                  0% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.7); }
                  70% { box-shadow: 0 0 0 6px rgba(245, 158, 11, 0); }
                  100% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); }
                }
                @keyframes pulseGlow {
                  0%, 100% { box-shadow: 0 8px 25px rgba(245, 158, 11, 0.35); border-color: #f59e0b; }
                  50% { box-shadow: 0 8px 32px rgba(245, 158, 11, 0.65); border-color: #fbbf24; }
                }
                @keyframes laserMarch {
                  0% { stroke-dashoffset: 0; }
                  100% { stroke-dashoffset: -20; }
                }
                @keyframes laserPulseGlow {
                  0% { filter: drop-shadow(0 0 3px #10b981); opacity: 0.9; }
                  50% { filter: drop-shadow(0 0 8px #38bdf8); opacity: 1; }
                  100% { filter: drop-shadow(0 0 3px #10b981); opacity: 0.9; }
                }
                @keyframes radarWave {
                  0% { r: 2; opacity: 0.9; stroke-width: 2px; }
                  100% { r: 16; opacity: 0; stroke-width: 0.5px; }
                }
                @keyframes pinRadarWave {
                  0% { r: 3; opacity: 0.95; stroke-width: 2.2px; }
                  65% { opacity: 0.45; stroke-width: 1.2px; }
                  100% { r: 18; opacity: 0; stroke-width: 0.3px; }
                }
                @keyframes pinGlowBreathing {
                  0% { filter: drop-shadow(0 0 2px #38bdf8); opacity: 0.9; }
                  50% { filter: drop-shadow(0 0 8px #38bdf8); opacity: 1; }
                  100% { filter: drop-shadow(0 0 2px #38bdf8); opacity: 0.9; }
                }
                .laser-measuring-rect {
                  stroke-dasharray: 6, 4;
                  animation: laserMarch 0.65s linear infinite, laserPulseGlow 1.4s ease-in-out infinite;
                }
                .laser-radar-pulse {
                  animation: radarWave 1.1s ease-out infinite;
                }
                .active-measuring-pad {
                  animation: laserPulseGlow 1.2s infinite ease-in-out;
                }
                .pin-radar-pulse {
                  animation: pinRadarWave 1.4s cubic-bezier(0.1, 0.7, 0.1, 1) infinite;
                }
                .pin-selected-glow-rect {
                  animation: pinGlowBreathing 1.6s ease-in-out infinite;
                }
              `}</style>
              </defs>
              {(!esModoVista || mostrarGridConsulta) && (
                <rect width="100%" height="100%" fill="url(#gridPattern)" opacity={esModoVista ? 0.25 : 1} />
              )}

              <g ref={grupoPlacaRef} transform={transformarPlaca(posicion)}>

                {conjunto && (
                  <>
                    <CarasVecinas
                      caras={conjunto.caras}
                      activa={conjunto.activa}
                      bloqueada={caraBloqueada}
                      dibujando={!esModoVista && tool !== 'select' && tool !== 'pan'}
                      verFoto={showPlaca}
                      colorPlaca={colorPlacaBitmap || '#1c1f26'}
                      nombres={showComponentNames}
                      detalle={zoom >= 0.7}
                      vistaIC={modoVistaIC}
                      colorDePad={obtenerColorDePad}
                      redActiva={esRedPropagable(activeNetName) ? normalizarNetName(activeNetName) : ''}
                      onElegir={alElegirCaraVecina}
                    />
                    <TituloCara cara={conjunto.activa} activa />
                  </>
                )}

                {/* CONTORNO VECTORIAL DE PLACA CAD O MODO BITMAP 2D (Cuando se apaga la foto real) */}
                {cadOutline.length > 2 ? (
                  <polygon
                    points={(ejeCara ? reflejar(cadOutline, ejeCara) : cadOutline).map(pt => `${pt.x},${pt.y}`).join(' ')}
                    fill={colorPlacaBitmap || '#181b22'}
                    stroke="#a38452"
                    strokeWidth="1.5"
                    vectorEffect="non-scaling-stroke"
                    style={{ pointerEvents: 'none' }}
                  />
                ) : !showPlaca && (
                  contornoPlaca.length > 2 ? (
                    <polygon
                      points={contornoVisto.map(pt => `${pt.x},${pt.y}`).join(' ')}
                      fill={colorPlacaBitmap || '#1c1f26'}
                      stroke="#a38452"
                      strokeWidth="1.5"
                      vectorEffect="non-scaling-stroke"
                      style={{ pointerEvents: 'none' }}
                    />
                  ) : (
                    <rect
                      x="0"
                      y="0"
                      width={placaSize.w}
                      height={placaSize.h}
                      rx="6"
                      fill={colorPlacaBitmap || '#1c1f26'}
                      stroke="#a38452"
                      strokeWidth="1.5"
                      vectorEffect="non-scaling-stroke"
                      style={{ pointerEvents: 'none' }}
                    />
                  )
                )}

                {guiaVisible?.ajuste && (
                  <image
                    data-guia
                    href={guiaVisible.foto.url}
                    width={guiaVisible.foto.w}
                    height={guiaVisible.foto.h}
                    transform={`matrix(${guiaVisible.ajuste.matriz.join(' ')})`}
                    preserveAspectRatio="none"
                    opacity={fotoGuia.opacidad}
                    style={{ pointerEvents: 'none', userSelect: 'none' }}
                  />
                )}

                {(!showPlaca || puedeEditarMapa) && <AgujerosPlaca ensamble={ensamble} cara={caraPlaca} soloBorde={showPlaca} />}

                <FranjaSeparadora franja={ensamble?.franja} cara={caraPlaca} />

                {/* Guía sutil del contorno trazado encima de la foto en Modo Estudio */}
                {showPlaca && contornoPlaca.length > 2 && puedeEditarMapa && (
                  <polygon
                    points={contornoVisto.map(pt => `${pt.x},${pt.y}`).join(' ')}
                    fill="none"
                    stroke="#a38452"
                    strokeWidth="1.2"
                    strokeDasharray="6 4"
                    vectorEffect="non-scaling-stroke"
                    opacity="0.75"
                    style={{ pointerEvents: 'none' }}
                  />
                )}

                {/* Vista previa en vivo mientras se traza Contorno PCB */}
                {tool === 'drawOutline' && outlineTemp.length > 0 && (
                  <g style={{ pointerEvents: 'none' }}>
                    <polyline
                      points={[
                        ...outlineTemp,
                        ...(outlineCursor ? [outlineCursor] : [])
                      ].map(pt => `${pt.x},${pt.y}`).join(' ')}
                      fill="none"
                      stroke="#a38452"
                      strokeWidth="1.8"
                      vectorEffect="non-scaling-stroke"
                    />
                    {outlineTemp.map((pt, idx) => (
                      <circle
                        key={`out_pt_${idx}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={idx === 0 ? 5.5 : 3.5}
                        fill={idx === 0 ? '#10b981' : '#f3f4f6'}
                        stroke="#090a0c"
                        strokeWidth="1.2"
                        vectorEffect="non-scaling-stroke"
                      />
                    ))}
                  </g>
                )}

                {/* CAPA 1: IMAGEN DE PLACA (CARA A / CARA B) */}
                {showPlaca && activeImgPlacaUrl && (
                  <g>
                    <rect
                      x="0"
                      y="0"
                      width={placaSize.w}
                      height={placaSize.h}
                      fill="none"
                      stroke={caraPlaca === 'A' ? "#3b82f6" : "#8b5cf6"}
                      strokeWidth="1"
                      strokeDasharray="8, 6"
                      vectorEffect="non-scaling-stroke"
                      opacity="0.4"
                      style={{ pointerEvents: 'none' }}
                    />
                    <image
                      href={activeImgPlacaUrl}
                      x="0"
                      y="0"
                      width={placaSize.w}
                      height={placaSize.h}
                      opacity={placaOpacity}
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    />
                  </g>
                )}

                {/* CAPA 2: IMAGEN DE ESQUEMÁTICO */}
                {showEsquema && imgEsquemaUrl && (
                  <g>
                    <rect
                      x="0"
                      y="0"
                      width={esquemaSize.w}
                      height={esquemaSize.h}
                      fill="none"
                      stroke="#8b5cf6"
                      strokeWidth="1"
                      strokeDasharray="8, 6"
                      vectorEffect="non-scaling-stroke"
                      opacity="0.4"
                      style={{ pointerEvents: 'none' }}
                    />
                    <image
                      href={imgEsquemaUrl}
                      x="0"
                      y="0"
                      width={esquemaSize.w}
                      height={esquemaSize.h}
                      opacity={esquemaOpacity}
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    />
                  </g>
                )}

                {/* CAPA 3: HILOS VISUALES ESTILO BORNEO (PISTAS DEBAJO DE LOS PADS SMD) */}
                <BoardviewRatsnest
                  componentesVisibles={componentesVisibles}
                  activeNetName={activeNetName}
                  modoHilos={modoHilos}
                  caraPlaca={caraPlaca}
                  rutasRedes={rutasRedes}
                  editable={puedeEditarMapa && tool === 'select' && !pinFpcActivoParaVincular}
                  capaRender="pistas"
                  modoConectarPistas={modoConectarPistas}
                  padOrigenConexion={padOrigenConexion}
                  reproduccionActiva={reproduccionActiva && !reproduccionActiva.enPuente ? reproduccionActiva : null}
                  getCanvasCoords={getCanvasCoords}
                  onActualizarRutaArista={actualizarRutaArista}
                  onEliminarArista={eliminarAristaRed}
                  onResetearNodosArista={resetearNodosAristaRed}
                  obtenerCategoriaInfo={obtenerColorRed}
                />

                {/* RENDERIZADO DE COMPONENTES SMD DE LA CARA ACTIVA */}
                {componentesVisibles.map((comp) => {
                  const isSelected = selectedCompId === comp.id;
                  const enPreviewGenerador = Boolean(modalGeneradorIcAbierto && icPreviewConfig && icPreviewConfig.compId === comp.id);
                  const padsRender = enPreviewGenerador ? icPreviewConfig.pads : comp.pads;
                  const esquinaGuiaIC = enPreviewGenerador ? icPreviewConfig.esquinaGuia : (comp.esquinaGuia || 'TL');
                  const vistaICActual = enPreviewGenerador ? 'rayos_x' : modoVistaIC;

                  const minDimIC = Math.min(comp.w, comp.h);
                  const dotRIC = Math.max(Math.min(1.8, minDimIC * 0.06), Math.min(4.2, minDimIC * 0.042));
                  const dotOffIC = Math.max(dotRIC + Math.min(1.5, minDimIC * 0.03), Math.min(7, minDimIC * 0.065));
                  const dotCxIC = (esquinaGuiaIC === 'TR' || esquinaGuiaIC === 'BR') ? (comp.x + comp.w - dotOffIC) : (comp.x + dotOffIC);
                  const dotCyIC = (esquinaGuiaIC === 'BL' || esquinaGuiaIC === 'BR') ? (comp.y + comp.h - dotOffIC) : (comp.y + dotOffIC);

                  return (
                    <g
                      key={comp.id}
                      data-comp-id={comp.id}
                      onMouseDown={(e) => {
                        omitirClicPadRef.current = false;
                        if (modoConectarPistas) {
                          e.stopPropagation();
                          return;
                        }
                        if (seleccionPosible && e.button === 0 && (e.ctrlKey || e.metaKey)) {
                          e.stopPropagation();
                          e.preventDefault();
                          omitirClicPadRef.current = true;
                          alternarEnGrupo(e, comp);
                          return;
                        }
                        if (seleccionMultiple.length > 0 && e.button === 0) {
                          const idPad = e.target.closest('[data-pad-id]')?.getAttribute('data-pad-id') ?? null;
                          const pad = comp.pads.find(p => String(p.id) === idPad);
                          if (!grupoSoloLinea && estaSeleccionado(seleccionMultiple, comp.id, pad ? pad.id : null)) {
                            e.stopPropagation();
                            iniciarArrastreGrupo(e, comp);
                            return;
                          }
                          limpiarGrupo();
                        }
                        if (tool === 'select') {
                          e.stopPropagation();
                          setSelectedCompId(comp.id);
                          if (!esModoVista) setSidebarAbierto(true);
                          if (e.button === 0 && puedeEditarMapa && !modoMedicionGuiada && !pinFpcActivoParaVincular) {
                            iniciarArrastre(e, comp);
                          }
                        } else if (tool === 'drawSMD' && drawingStep === 0) {
                          e.stopPropagation();
                          setTool('select');
                          setSelectedCompId(comp.id);
                          if (!esModoVista) setSidebarAbierto(true);
                        }
                      }}
                    >
                      {/* Encapsulado visual para Conector (J) */}
                      {comp.tipo === 'Conector' && (() => {
                        const tieneMultiPin = (comp.pads?.length || 0) >= 4 || comp.subtipo === 'fpc_bateria_hibrido';
                        const esHibrido = comp.subtipo === 'fpc_bateria_hibrido' || comp.pads?.some(p => p.rol === 'lug');
                        const horizontal = comp.w >= comp.h;
                        const ladoMenor = Math.min(comp.w, comp.h);
                        return (
                          <g style={{ pointerEvents: tool === 'select' ? 'move' : 'default' }}>
                            <rect
                              x={comp.x}
                              y={comp.y}
                              width={comp.w}
                              height={comp.h}
                              rx="2"
                              fill={tieneMultiPin ? 'rgba(13, 15, 19, 0.42)' : 'rgba(24, 28, 36, 0.65)'}
                              stroke={isSelected ? '#ef4444' : '#64748b'}
                              strokeWidth={isSelected ? '1.6' : '1'}
                              vectorEffect="non-scaling-stroke"
                            />
                            {/* Nervadura central sutil para FPC Batería Híbrido o B2B */}
                            {esHibrido && (
                              <rect
                                x={horizontal ? comp.x + comp.w * 0.24 : comp.x + comp.w * 0.44}
                                y={horizontal ? comp.y + comp.h * 0.44 : comp.y + comp.h * 0.24}
                                width={horizontal ? comp.w * 0.52 : comp.w * 0.12}
                                height={horizontal ? comp.h * 0.12 : comp.h * 0.52}
                                rx="1"
                                fill="rgba(17, 19, 23, 0.78)"
                                stroke="#2b3240"
                                strokeWidth="0.6"
                                vectorEffect="non-scaling-stroke"
                                style={{ pointerEvents: 'none' }}
                              />
                            )}
                            {showComponentNames && comp.pads.length === 0 && (
                              <EtiquetaPieza x={comp.x} y={comp.y} w={comp.w} h={comp.h} texto={comp.nombre} color={isSelected ? '#fca5a5' : '#e5e7eb'} max={Math.min(36, Math.min(comp.w, comp.h) * 0.3)} />
                            )}
                            {showComponentNames && comp.pads.length > 0 && (
                              <text
                                x={comp.x + comp.w / 2}
                                y={tieneMultiPin ? (comp.y - 2.5) : (comp.y + comp.h / 2 + 3)}
                                textAnchor="middle"
                                fill={isSelected ? '#fca5a5' : '#e5e7eb'}
                                style={{
                                  fontFamily: "Consolas, 'JetBrains Mono', monospace",
                                  fontSize: `${tieneMultiPin ? Math.max(Math.min(5, ladoMenor * 0.4), Math.min(10, ladoMenor * 0.2)) : Math.max(Math.min(6, ladoMenor * 0.4), Math.min(14, ladoMenor * 0.24))}px`,
                                  fontWeight: 'bold',
                                  pointerEvents: 'none',
                                  userSelect: 'none'
                                }}
                              >
                                {comp.nombre}
                              </text>
                            )}
                          </g>
                        );
                      })()}

                      {/* Encapsulado visual para IC (U) en modos Rayos X y Solo Pads (debajo de los pads) */}
                      {comp.tipo === 'IC' && vistaICActual !== 'solido' && (
                        <g style={{ pointerEvents: tool === 'select' ? 'move' : 'default' }}>
                          <rect
                            x={comp.x}
                            y={comp.y}
                            width={comp.w}
                            height={comp.h}
                            rx="2"
                            fill={vistaICActual === 'rayos_x' ? 'rgba(20, 23, 30, 0.28)' : 'transparent'}
                            stroke={isSelected ? '#ef4444' : '#64748b'}
                            strokeWidth={isSelected ? '1.6' : '1'}
                            strokeDasharray={vistaICActual === 'solo_pads' ? '3 2' : undefined}
                            vectorEffect="non-scaling-stroke"
                          />
                          {showComponentNames && comp.pads.length === 0 && (
                            <EtiquetaPieza x={comp.x} y={comp.y} w={comp.w} h={comp.h} texto={comp.nombre} color={isSelected ? '#fca5a5' : '#e5e7eb'} max={Math.min(36, minDimIC * 0.3)} />
                          )}
                          {showComponentNames && comp.pads.length > 0 && (
                            <text
                              x={comp.x + comp.w / 2}
                              y={comp.y - 2.5}
                              textAnchor="middle"
                              fill={isSelected ? '#fca5a5' : '#cbd5e1'}
                              style={{
                                fontFamily: "Consolas, 'JetBrains Mono', monospace",
                                fontSize: `${Math.max(Math.min(5, minDimIC * 0.25), Math.min(11, minDimIC * 0.14))}px`,
                                fontWeight: 'bold',
                                pointerEvents: 'none',
                                userSelect: 'none'
                              }}
                            >
                              {comp.nombre}
                            </text>
                          )}
                        </g>
                      )}

                      {/* Contorno perimetral opcional (Solo activo si el usuario marca "Bordes SMD") */}
                      {showHitbox && (
                        <rect
                          x={comp.x}
                          y={comp.y}
                          width={comp.w}
                          height={comp.h}
                          fill={isSelected ? 'rgba(59, 130, 246, 0.05)' : 'transparent'}
                          stroke={isSelected ? 'rgba(96, 165, 250, 0.6)' : 'rgba(255, 255, 255, 0.15)'}
                          strokeWidth="1"
                          vectorEffect="non-scaling-stroke"
                          style={{ cursor: tool === 'select' ? 'move' : 'default' }}
                        />
                      )}

                      {/* Destello dorado cuando la animación secuencial cruza este componente puente hacia otra red */}
                      {reproduccionActiva?.enPuente && reproduccionActiva?.compPuenteId === comp.id && (
                        <rect
                          x={comp.x - 4}
                          y={comp.y - 4}
                          width={comp.w + 8}
                          height={comp.h + 8}
                          rx="4"
                          fill="rgba(251, 191, 36, 0.3)"
                          stroke="#fbbf24"
                          strokeWidth="2.5"
                          vectorEffect="non-scaling-stroke"
                          style={{ pointerEvents: 'none' }}
                        />
                      )}

                      {/* Indicador visual elegante durante arrastre activo de componente */}
                      {isDraggingComp && dragCompId === comp.id && (
                        <rect
                          x={comp.x - 2}
                          y={comp.y - 2}
                          width={comp.w + 4}
                          height={comp.h + 4}
                          rx="3"
                          fill="rgba(59, 130, 246, 0.12)"
                          stroke="#3b82f6"
                          strokeWidth="1.5"
                          vectorEffect="non-scaling-stroke"
                          style={{ pointerEvents: 'none' }}
                        />
                      )}

                      {padsRender.map((pad) => {
                        const padX = comp.x + pad.x_rel;
                        const padY = comp.y + pad.y_rel;
                        const esPadCircular = pad.forma === 'circle' || comp.tipo === 'TestPoint';
                        const isPadSelected = selectedCompId === comp.id && selectedPadId === pad.id;
                        const isNetMatch = Boolean(
                          activeNetName &&
                          esRedPropagable(activeNetName) &&
                          normalizarNetName(pad.netName) === normalizarNetName(activeNetName)
                        );
                        const isHoveredFpcMatch = hoveredPinFpc && (
                          (pad.fpcRef && String(pad.fpcRef.pinId) === String(hoveredPinFpc.id)) ||
                          (esRedPropagable(pad.netName) && normalizarNetName(pad.netName) === normalizarNetName(hoveredPinFpc.nombre))
                        );

                        return (
                          <g key={pad.id} data-pad-id={pad.id}>
                            {/* ESTADO 1: MEDICIÓN ACTIVA CON AUTOHOLD (CARRERA LÁSER PERIMETRAL + RADAR) */}
                            {isPadSelected && autoHoldActivo && (
                              <g style={{ pointerEvents: 'none' }}>
                                <rect
                                  className="laser-measuring-rect"
                                  x={padX - 4}
                                  y={padY - 4}
                                  width={pad.w + 8}
                                  height={pad.h + 8}
                                  rx={esPadCircular ? (pad.w + 8) / 2 : 5}
                                  ry={esPadCircular ? (pad.h + 8) / 2 : 5}
                                  fill="rgba(16, 185, 129, 0.12)"
                                  stroke={estadoHold === 'midiendo' ? "#f59e0b" : "#10b981"}
                                  strokeWidth="2.5"
                                  vectorEffect="non-scaling-stroke"
                                />
                                <circle
                                  className="laser-radar-pulse"
                                  cx={padX + pad.w / 2}
                                  cy={padY + pad.h / 2}
                                  fill="none"
                                  stroke={estadoHold === 'midiendo' ? "#f59e0b" : "#10b981"}
                                  vectorEffect="non-scaling-stroke"
                                />
                                <circle
                                  cx={padX + pad.w / 2}
                                  cy={padY + pad.h / 2}
                                  r="2.5"
                                  fill="#10b981"
                                  stroke="#ffffff"
                                  strokeWidth="1"
                                  vectorEffect="non-scaling-stroke"
                                />
                              </g>
                            )}

                            {/* ESTADO 2: SELECCIÓN SIMPLE PARA CONSULTA / INSPECCIÓN */}
                            {isPadSelected && !autoHoldActivo && (
                              esModoVista ? (
                                <rect
                                  x={padX - 2.5}
                                  y={padY - 2.5}
                                  width={pad.w + 5}
                                  height={pad.h + 5}
                                  rx={esPadCircular ? (pad.w + 5) / 2 : 3}
                                  ry={esPadCircular ? (pad.h + 5) / 2 : 3}
                                  fill="none"
                                  stroke="#ffffff"
                                  strokeWidth="1.8"
                                  vectorEffect="non-scaling-stroke"
                                  style={{ pointerEvents: 'none' }}
                                />
                              ) : (
                                <g style={{ pointerEvents: 'none' }}>
                                  {/* Halo radar dinámico expansivo que irradia desde el exterior del pin */}
                                  <circle
                                    className="pin-radar-pulse"
                                    cx={padX + pad.w / 2}
                                    cy={padY + pad.h / 2}
                                    fill="none"
                                    stroke="#38bdf8"
                                    vectorEffect="non-scaling-stroke"
                                  />
                                  {/* Marco con respiración luminosa cian EXTERIOR, sin alterar el interior del pin */}
                                  <rect
                                    className="pin-selected-glow-rect"
                                    x={padX - 3}
                                    y={padY - 3}
                                    width={pad.w + 6}
                                    height={pad.h + 6}
                                    rx={esPadCircular ? (pad.w + 6) / 2 : 4}
                                    ry={esPadCircular ? (pad.h + 6) / 2 : 4}
                                    fill="none"
                                    stroke="#38bdf8"
                                    strokeWidth="2"
                                    vectorEffect="non-scaling-stroke"
                                  />
                                </g>
                              )
                            )}

                            {/* ESTADO 3: COINCIDENCIA DE LÍNEA / MISMO NET EN LA PLACA */}
                            {isNetMatch && !isPadSelected && (
                              esModoVista ? (
                                <rect
                                  x={padX - 1.5}
                                  y={padY - 1.5}
                                  width={pad.w + 3}
                                  height={pad.h + 3}
                                  rx={esPadCircular ? (pad.w + 3) / 2 : 2.5}
                                  ry={esPadCircular ? (pad.h + 3) / 2 : 2.5}
                                  fill="rgba(239, 68, 68, 0.16)"
                                  stroke="#ef4444"
                                  strokeWidth="1.4"
                                  vectorEffect="non-scaling-stroke"
                                  style={{ pointerEvents: 'none' }}
                                />
                              ) : (
                                <rect
                                  x={padX - 2}
                                  y={padY - 2}
                                  width={pad.w + 4}
                                  height={pad.h + 4}
                                  rx={esPadCircular ? (pad.w + 4) / 2 : 3}
                                  ry={esPadCircular ? (pad.h + 4) / 2 : 3}
                                  fill="rgba(0, 255, 255, 0.08)"
                                  stroke="#38bdf8"
                                  strokeWidth="1.5"
                                  vectorEffect="non-scaling-stroke"
                                  style={{ pointerEvents: 'none', filter: 'drop-shadow(0 0 3px rgba(0,255,255,0.4))' }}
                                />
                              )
                            )}

                            {/* RESALTADO TEMPORAL AL PASAR MOUSE SOBRE PIN FPC EN LA BANDEJA */}
                            {isHoveredFpcMatch && (
                              <rect
                                x={padX - 3}
                                y={padY - 3}
                                width={pad.w + 6}
                                height={pad.h + 6}
                                rx={esPadCircular ? (pad.w + 6) / 2 : 4}
                                ry={esPadCircular ? (pad.h + 6) / 2 : 4}
                                fill="none"
                                stroke="#f59e0b"
                                strokeWidth="2.5"
                                strokeDasharray="4 2"
                                vectorEffect="non-scaling-stroke"
                                style={{ pointerEvents: 'none', filter: 'drop-shadow(0 0 5px #f59e0b)' }}
                              />
                            )}

                            {/* Cuerpo metálico del pad con su color base/salud y borde blanco activo */}
                            <rect
                              x={padX}
                              y={padY}
                              width={pad.w}
                              height={pad.h}
                              rx={radioPad(pad.w, pad.h, esPadCircular)}
                              ry={radioPad(pad.w, pad.h, esPadCircular)}
                              fill={obtenerColorDePad(pad, comp.id)}
                              stroke={isPadSelected ? '#ffffff' : (isNetMatch ? (esModoVista ? '#ef4444' : '#38bdf8') : (isHoveredFpcMatch ? '#f59e0b' : '#000000'))}
                              strokeWidth={isPadSelected ? '2' : (isNetMatch ? '1.5' : '1')}
                              vectorEffect="non-scaling-stroke"
                              style={{ cursor: (pinFpcActivoParaVincular || modoConectarPistas) ? 'crosshair' : 'pointer', transition: 'fill 0.2s' }}
                              onMouseDown={(e) => {
                                // En edición el gesto sube a la pieza, para poder arrastrarla también desde un pad
                                const puedeArrastrar = tool === 'select' && e.button === 0 && puedeEditarMapa &&
                                  !modoFusionPadOrigen && !modoConectarPistas && !pinFpcActivoParaVincular && !modoMedicionGuiada;
                                if (!puedeArrastrar) e.stopPropagation();
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (omitirClicPadRef.current) {
                                  omitirClicPadRef.current = false;
                                  return;
                                }
                                if (modoFusionPadOrigen) {
                                  fusionarDosPadsEnSmd(modoFusionPadOrigen.compId, comp.id, modoFusionPadOrigen.tipoDestino);
                                  return;
                                }
                                if (modoConectarPistas) {
                                  manejarClicPadEnModoConectar(comp, pad);
                                  return;
                                }
                                if (pinFpcActivoParaVincular) {
                                  estamparPinFpcEnPad(comp, pad);
                                  return;
                                }
                                if (tool === 'select') {
                                  setSelectedCompId(comp.id);
                                  setSelectedPadId(pad.id);
                                  setPiezaEntera(null);
                                  if (!esModoVista) setSidebarAbierto(true);
                                } else if (tool === 'drawSMD' && drawingStep === 0) {
                                  setTool('select');
                                  setSelectedCompId(comp.id);
                                  setSelectedPadId(pad.id);
                                  if (!esModoVista) setSidebarAbierto(true);
                                }
                              }}
                              onMouseEnter={(e) => mostrarTooltipPad(e, comp, pad)}
                              onMouseLeave={() => { if (esModoVista) setHoveredComp(null); }}
                            />

                            {/* Número o identificador de pin legible dentro del pad */}
                            {(() => {
                              // Un punto de prueba tiene un solo pad: su nombre dice más que un "1"
                              if (comp.tipo === 'TestPoint' && comp.pads.length === 1 && showComponentNames) {
                                return <EtiquetaPieza x={padX} y={padY} w={pad.w} h={pad.h} texto={comp.nombre} color={isPadSelected ? '#ffffff' : '#111317'} max={8} />;
                              }
                              // Un pin FPC suelto muestra su número en el conector (J?1_P3 → 3)
                              const idStr = String(leerPinFpcSuelto(comp)?.pin ?? etiquetaPad(pad));
                              const factorLen = idStr.length >= 3 ? 0.36 : (idStr.length === 2 ? 0.45 : 0.62);
                              const ladoPad = Math.min(pad.w, pad.h);
                              const fontSizePad = Math.max(Math.min(2.2, ladoPad * 0.6), Math.min(8, ladoPad * factorLen));
                              return (
                                <text
                                  x={padX + pad.w / 2}
                                  y={padY + pad.h / 2 + fontSizePad * 0.35}
                                  textAnchor="middle"
                                  fill={pad.tipo === 'GND' ? '#d1d5db' : (isPadSelected ? '#ffffff' : '#111317')}
                                  style={{
                                    fontFamily: 'Consolas, monospace',
                                    fontSize: `${fontSizePad}px`,
                                    fontWeight: 'bold',
                                    pointerEvents: 'none',
                                    userSelect: 'none'
                                  }}
                                >
                                  {idStr}
                                </text>
                              );
                            })()}

                            {/* Valor de referencia sobre el pad cuando Valores está activo en Consulta */}
                            {esModoVista && mostrarValoresPads && zoom >= 1.4 && pad.tipo !== 'GND' && pad.netName !== 'GND' && (() => {
                              const vRef = extraerValorPad(pad, activeScale, 'sano');
                              if (!vRef || vRef === '---') return null;
                              return (
                                <text
                                  x={padX + pad.w / 2}
                                  y={padY + pad.h + 5.5}
                                  textAnchor="middle"
                                  fill="#34d399"
                                  style={{
                                    fontFamily: "Consolas, 'JetBrains Mono', monospace",
                                    fontSize: '4.5px',
                                    fontWeight: 'bold',
                                    pointerEvents: 'none',
                                    userSelect: 'none'
                                  }}
                                >
                                  {vRef}
                                </text>
                              );
                            })()}
                          </g>
                        );
                      })}

                      {renderTextosInteligentes(comp)}

                      {/* Encapsulado sólido (IC Montado) sobre los pads cuando modoVistaIC === 'solido' */}
                      {comp.tipo === 'IC' && vistaICActual === 'solido' && (
                        <g style={{ pointerEvents: tool === 'select' ? 'move' : 'default' }}>
                          <rect
                            x={comp.x}
                            y={comp.y}
                            width={comp.w}
                            height={comp.h}
                            rx="2"
                            fill="#161920"
                            fillOpacity={0.94}
                            stroke={isSelected ? '#ef4444' : '#4b5563'}
                            strokeWidth={isSelected ? '1.6' : '1.1'}
                            vectorEffect="non-scaling-stroke"
                          />
                          {showComponentNames && (
                            <text
                              x={comp.x + comp.w / 2}
                              y={comp.y + comp.h / 2 + 3}
                              textAnchor="middle"
                              fill="#e5e7eb"
                              style={{
                                fontFamily: "Consolas, 'JetBrains Mono', monospace",
                                fontSize: `${Math.max(Math.min(6, minDimIC * 0.3), Math.min(14, minDimIC * 0.22))}px`,
                                fontWeight: 'bold',
                                pointerEvents: 'none',
                                userSelect: 'none'
                              }}
                            >
                              {comp.nombre}
                            </text>
                          )}
                        </g>
                      )}

                      {/* Punto guía blanco (Pin 1) siempre visible en los 3 modos de visualización de IC */}
                      {comp.tipo === 'IC' && (
                        <circle
                          cx={dotCxIC}
                          cy={dotCyIC}
                          r={dotRIC}
                          fill="#f3f4f6"
                          stroke="#090a0c"
                          strokeWidth="1"
                          vectorEffect="non-scaling-stroke"
                          style={{ pointerEvents: 'none' }}
                        />
                      )}

                      {/* Tirador de Clonación en Matriz (cuando Matriz está activa y en Modo Mapeo) */}
                      {isSelected && matrizActiva && puedeEditarMapa && (
                        <circle
                          className="interactive-handle"
                          cx={comp.x + comp.w}
                          cy={comp.y + comp.h / 2}
                          r="6"
                          fill="#38bdf8"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                          vectorEffect="non-scaling-stroke"
                          style={{ cursor: 'ew-resize' }}
                          title="Arrastrar para clonar en matriz (Presiona Ctrl para espaciado diagonal uniforme)"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setIsMatrixDragging(true);
                            setMatrixStartPos(getCanvasCoords(e));
                            setMatrixClonesPreview([]);
                          }}
                        />
                      )}

                      {/* Tirador de Redimensionamiento Interactivo de Componente / Matriz (Esquina inferior derecha) */}
                      {isSelected && puedeEditarMapa && !confirmandoPads && (
                        <rect
                          className="interactive-handle comp-resize-handle"
                          x={comp.x + comp.w - 5 / Math.max(1, zoom)}
                          y={comp.y + comp.h - 5 / Math.max(1, zoom)}
                          width={10 / Math.max(1, zoom)}
                          height={10 / Math.max(1, zoom)}
                          rx={2 / Math.max(1, zoom)}
                          fill="#38bdf8"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                          vectorEffect="non-scaling-stroke"
                          style={{ cursor: 'nwse-resize' }}
                          title="Arrastrar para redimensionar (Mantén presionado Ctrl para escalar de forma proporcional uniforme)"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            snapshotGestoTomadoRef.current = false;
                            setIsResizingComp(true);
                            setResizeCompId(comp.id);
                            setResizeStartCoords(getCanvasCoords(e));
                            setResizeInitialComp({
                              x: comp.x,
                              y: comp.y,
                              w: comp.w,
                              h: comp.h,
                              nombre: comp.nombre,
                              tipo: comp.tipo,
                              esquinaGuia: comp.esquinaGuia,
                              bgaConfig: comp.bgaConfig,
                              pads: comp.pads.map(p => ({ ...p }))
                            });
                          }}
                        />
                      )}
                    </g>
                  );
                })}

                {esRedPropagable(activeNetName) && <MarcosPorConfirmar componentes={componentesVisibles} red={normalizarNetName(activeNetName)} />}

                {conjunto && activeNetName && modoHilos !== 'off' && (
                  <SaltosEntreCaras caras={conjunto.caras} activa={conjunto.activa} red={activeNetName} color={obtenerColorRed(activeNetName, padActivo).color} />
                )}

                {/* CAPA SUPERIOR DE CONTROLES DE DESLIZAMIENTO DE SEGMENTOS (ENCIMA DE LOS SMD PARA NO ARRASTRAR COMPONENTES POR ERROR) */}
                {puedeEditarMapa && tool === 'select' && !pinFpcActivoParaVincular && activeNetName && (
                  <BoardviewRatsnest
                    componentesVisibles={componentesVisibles}
                    activeNetName={activeNetName}
                    modoHilos={modoHilos}
                    caraPlaca={caraPlaca}
                    rutasRedes={rutasRedes}
                    editable={true}
                    capaRender="controles"
                    modoConectarPistas={modoConectarPistas}
                    padOrigenConexion={padOrigenConexion}
                    getCanvasCoords={getCanvasCoords}
                    onActualizarRutaArista={actualizarRutaArista}
                    onEliminarArista={eliminarAristaRed}
                    onResetearNodosArista={resetearNodosAristaRed}
                    obtenerCategoriaInfo={obtenerColorRed}
                  />
                )}

                {marcasMedida && <MarcasMedicion {...marcasMedida} cara={caraPlaca} zoom={zoom} />}

                {seleccionPosible && (
                  <CapaSeleccionMultiple
                    componentes={componentesVisibles}
                    seleccion={seleccionMultiple}
                    colocando={Boolean(clonesPorColocar) && seleccionMultiple.length > 0}
                    marcosRef={marcosGrupoRef}
                    recuadroRef={recuadroNodoRef}
                    lecturaRef={lecturaClonesRef}
                    contenedorRef={svgContainerRef}
                    cursorInicial={clonesPorColocar?.cursor || null}
                    ultimoDesplazamiento={ultimoDesplazamiento}
                    getCanvasCoords={getCanvasCoords}
                    onColocar={colocarClonesGrupo}
                    onCancelar={() => setClonesPorColocar(null)}
                  />
                )}

                {/* CLONES TEMPORALES DE MATRIZ */}
                {isMatrixDragging && matrixClonesPreview.map((clone) => (
                  <g key={clone.id} opacity="0.5" style={{ pointerEvents: 'none' }}>
                    <rect
                      x={clone.x}
                      y={clone.y}
                      width={clone.w}
                      height={clone.h}
                      fill="transparent"
                      stroke="#38bdf8"
                      strokeWidth="1"
                      strokeDasharray="4, 4"
                      vectorEffect="non-scaling-stroke"
                    />
                    {clone.pads.map((pad) => (
                      <rect
                        key={pad.id}
                        x={clone.x + pad.x_rel}
                        y={clone.y + pad.y_rel}
                        width={pad.w}
                        height={pad.h}
                        rx="2"
                        ry="2"
                        fill={pad.tipo === 'GND' ? '#4b5563' : '#d4af37'}
                        stroke="#000"
                        strokeWidth="0.5"
                        vectorEffect="non-scaling-stroke"
                      />
                    ))}
                    <text
                      x={clone.x + clone.w / 2}
                      y={clone.y + clone.h / 2 + 3}
                      textAnchor="middle"
                      style={{ fontFamily: 'Consolas, monospace', fontSize: '9px', fill: '#38bdf8' }}
                    >
                      {clone.nombre}
                    </text>
                  </g>
                ))}

                {/* DIBUJO TEMPORAL */}
                {tool === 'drawSMD' && modoSelloSmd && esTipoSelloSmd(tipoDrawing) && puedeEditarMapa && (
                  <g
                    ref={selloGhostGroupRef}
                    style={{ pointerEvents: 'none', display: 'none' }}
                  >
                    <rect
                      x={-selloGeometria.w / 2}
                      y={-selloGeometria.h / 2}
                      width={selloGeometria.w}
                      height={selloGeometria.h}
                      rx="2"
                      fill="rgba(59, 130, 246, 0.14)"
                      stroke="#93c5fd"
                      strokeWidth="1.2"
                      strokeDasharray="3, 2"
                      vectorEffect="non-scaling-stroke"
                    />
                    <rect
                      x={-selloGeometria.w / 2 + selloGeometria.pad1.x_rel}
                      y={-selloGeometria.h / 2 + selloGeometria.pad1.y_rel}
                      width={selloGeometria.pad1.w}
                      height={selloGeometria.pad1.h}
                      rx="1.5"
                      fill="rgba(212, 175, 55, 0.55)"
                      stroke="#d4af37"
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                    />
                    <rect
                      x={-selloGeometria.w / 2 + selloGeometria.pad2.x_rel}
                      y={-selloGeometria.h / 2 + selloGeometria.pad2.y_rel}
                      width={selloGeometria.pad2.w}
                      height={selloGeometria.pad2.h}
                      rx="1.5"
                      fill={tipoDrawing === 'Capacitor' ? 'rgba(75, 85, 99, 0.7)' : 'rgba(212, 175, 55, 0.55)'}
                      stroke={tipoDrawing === 'Capacitor' ? '#9ca3af' : '#d4af37'}
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                )}

                {tool === 'drawSMD' && (!modoSelloSmd || !esTipoSelloSmd(tipoDrawing)) && (
                  <g style={{ pointerEvents: 'none' }}>
                    {pad1Temp && (
                      <rect
                        x={pad1Temp.x}
                        y={pad1Temp.y}
                        width={pad1Temp.w}
                        height={pad1Temp.h}
                        rx={radioPad(pad1Temp.w, pad1Temp.h, tipoDrawing === 'TestPoint')}
                        ry={radioPad(pad1Temp.w, pad1Temp.h, tipoDrawing === 'TestPoint')}
                        fill="rgba(212, 175, 55, 0.4)"
                        stroke="#d4af37"
                        strokeWidth="1.5"
                        strokeDasharray="2, 2"
                        vectorEffect="non-scaling-stroke"
                      />
                    )}

                    {pad1Temp && pad2Temp && (() => {
                      const p1x = pad1Temp.x + pad1Temp.w / 2;
                      const p1y = pad1Temp.y + pad1Temp.h / 2;
                      const p2x = pad2Temp.x + pad2Temp.w / 2;
                      const p2y = pad2Temp.y + pad2Temp.h / 2;
                      const midX = (p1x + p2x) / 2;
                      const midY = (p1y + p2y) / 2;
                      const dist = Math.round(Math.hypot(p2x - p1x, p2y - p1y));

                      return (
                        <g>
                          {/* Línea guía temporal de medición entre pines (desaparece al confirmar) */}
                          <line
                            x1={p1x}
                            y1={p1y}
                            x2={p2x}
                            y2={p2y}
                            stroke={pad2Temp.lockedAxis ? '#38bdf8' : '#f59e0b'}
                            strokeWidth="1.5"
                            strokeDasharray="3, 3"
                            vectorEffect="non-scaling-stroke"
                          />
                          {/* Indicador numérico de distancia y eje en tiempo real */}
                          <g transform={`translate(${midX}, ${midY - 12})`}>
                            <rect
                              x="-36"
                              y="-9"
                              width="72"
                              height="16"
                              rx="4"
                              fill="#111317"
                              stroke={pad2Temp.lockedAxis ? '#38bdf8' : '#f59e0b'}
                              strokeWidth="1"
                              opacity="0.92"
                            />
                            <text
                              x="0"
                              y="2.5"
                              textAnchor="middle"
                              fill="#ffffff"
                              style={{ fontSize: '9px', fontFamily: 'Consolas, monospace', fontWeight: 'bold' }}
                            >
                              ↔ {dist}px {pad2Temp.lockedAxis ? `(${pad2Temp.lockedAxis === 'H' ? 'Horiz' : 'Vert'})` : ''}
                            </text>
                          </g>
                        </g>
                      );
                    })()}

                    {pad2Temp && (
                      <rect
                        x={pad2Temp.x}
                        y={pad2Temp.y}
                        width={pad2Temp.w}
                        height={pad2Temp.h}
                        fill="rgba(212, 175, 55, 0.4)"
                        stroke={pad2Temp.lockedAxis ? '#38bdf8' : '#d4af37'}
                        strokeWidth="1.5"
                        strokeDasharray="2, 2"
                        vectorEffect="non-scaling-stroke"
                      />
                    )}

                    {pad1Temp && pad2Temp && (
                      <rect
                        x={Math.min(pad1Temp.x, pad2Temp.x)}
                        y={Math.min(pad1Temp.y, pad2Temp.y)}
                        width={Math.max(pad1Temp.x + pad1Temp.w, pad2Temp.x + pad2Temp.w) - Math.min(pad1Temp.x, pad2Temp.x)}
                        height={Math.max(pad1Temp.y + pad1Temp.h, pad2Temp.y + pad2Temp.h) - Math.min(pad1Temp.y, pad2Temp.y)}
                        fill="transparent"
                        stroke="rgba(255, 255, 255, 0.4)"
                        strokeWidth="1"
                        strokeDasharray="3, 3"
                        vectorEffect="non-scaling-stroke"
                      />
                    )}
                  </g>
                )}

              </g>
            </svg>

            {seleccionMultiple.length > 0 && (
              <BarraSeleccionMultiple
                cantidad={seleccionMultiple.length}
                soloLinea={grupoSoloLinea}
                padsLinea={destinoLinea.pads.length}
                lineaSugerida={lineaComun(destinoLinea.pads) || ultimaLinea}
                botonLineaRef={botonLineaRef}
                colorDeRed={obtenerColorRed}
                tiposCustom={tiposCustom}
                nombresReales={nombresReales}
                onAgregarTipo={(nuevo, cat) => { if (nuevo?.trim()) agregarNetNamePersonalizado(nuevo, cat || 'custom'); }}
                onAsignarLinea={asignarLineaAGrupo}
                colocando={Boolean(clonesPorColocar)}
                puedeRepetir={Boolean(ultimoDesplazamiento)}
                confirmando={confirmarEliminarGrupo}
                lecturaRef={lecturaClonesRef}
                elevada={Boolean(reproduccionActiva)}
                onClonar={iniciarClonadoGrupo}
                onPedirEliminar={() => setConfirmarEliminarGrupo(true)}
                onEliminar={eliminarGrupo}
                onCancelarEliminar={() => setConfirmarEliminarGrupo(false)}
                onCancelarColocar={() => setClonesPorColocar(null)}
                onLimpiar={limpiarGrupo}
              />
            )}

            {/* Ficha del pad bajo el cursor (solo en Consulta, para no estorbar al editar o medir) */}
            {esModoVista && hoveredComp && !isPanning && (() => {
              const { comp, pad } = hoveredComp;
              const norm = normalizarNetName(pad.netName);
              return (
                <TooltipPad
                  comp={comp}
                  pad={pad}
                  familia={obtenerCategoriaInfo(pad.netName || pad.tipo, pad, themeColores)}
                  escala={activeScale}
                  padsEnLinea={esRedPropagable(pad.netName)
                    ? componentes.reduce((n, c) => n + c.pads.filter(p => normalizarNetName(p.netName) === norm).length, 0)
                    : 0}
                  cursorRef={cursorTooltipRef}
                  contenedorRef={svgContainerRef}
                />
              );
            })()}

            {/* PÍLDORA FLOTANTE DE RED ANCLADA AL PAD SELECCIONADO (Solo Modo Consulta IDE) */}
            {esModoVista && compActivo && padActivo && activeNetName && (() => {
              const rawCx = compActivo.x + padActivo.x_rel + padActivo.w / 2;
              const cx = espejoHorizontal ? (placaSize.w - rawCx) : rawCx;
              const cy = compActivo.y + padActivo.y_rel;
              const sx = posicion.x + cx * zoom;
              const sy = posicion.y + cy * zoom;
              return (
                <div
                  ref={pildoraRedRef}
                  className="interactive-handle"
                  onMouseDown={(e) => e.stopPropagation()}
                  style={{
                    position: 'absolute',
                    left: `${sx}px`,
                    top: `${Math.max(10, sy - 34)}px`,
                    transform: 'translateX(-50%)',
                    zIndex: 45,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#111317',
                    border: '1px solid #2a313e',
                    borderRadius: '6px',
                    padding: '3px 8px',
                    fontFamily: "Consolas, 'JetBrains Mono', monospace",
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    color: '#f3f4f6',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'auto'
                  }}
                >
                  <span>{activeNetName}</span>
                  <button
                    type="button"
                    onClick={() => { setSelectedCompId(null); setSelectedPadId(null); }}
                    style={{ background: 'none', border: 'none', color: '#8b92a5', cursor: 'pointer', padding: 0, display: 'flex' }}
                    title="Limpiar selección (Esc)"
                  >
                    <X size={12} />
                  </button>
                </div>
              );
            })()}

            {/* NAVEGADOR FLOTANTE INFERIOR DE PADS DE LA LÍNEA (< Anterior | 1 de N | Siguiente >) */}
            {esModoVista && padsLineaActivaLista.length > 1 && (
              <div
                className="interactive-handle"
                onMouseDown={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  bottom: '40px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  zIndex: 45,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '2px',
                  backgroundColor: '#111317',
                  border: '1px solid #1f242d',
                  borderRadius: '8px',
                  padding: '3px',
                  pointerEvents: 'auto'
                }}
              >
                <button
                  type="button"
                  onClick={() => navegarPadLinea(-1)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 10px',
                    borderRadius: '5px',
                    border: 'none',
                    backgroundColor: 'transparent',
                    color: '#cbd5e1',
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                  title="Pad anterior de la línea (Flecha Izquierda)"
                >
                  <ChevronLeft size={13} /> Anterior
                </button>
                <span
                  style={{
                    padding: '0 10px',
                    fontFamily: "Consolas, 'JetBrains Mono', monospace",
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: '#f3f4f6',
                    borderLeft: '1px solid #1f242d',
                    borderRight: '1px solid #1f242d'
                  }}
                >
                  {idxPadEnLinea >= 0 ? idxPadEnLinea + 1 : 1} de {padsLineaActivaLista.length}
                </span>
                <button
                  type="button"
                  onClick={() => navegarPadLinea(1)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 10px',
                    borderRadius: '5px',
                    border: 'none',
                    backgroundColor: 'transparent',
                    color: '#cbd5e1',
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                  title="Siguiente pad de la línea (Flecha Derecha)"
                >
                  Siguiente <ChevronRight size={13} />
                </button>
              </div>
            )}

            {/* BARRA INFERIOR DE FILTROS DE CAPAS (Solo Modo Consulta IDE) */}
            {esModoVista && (
              <div
                className="interactive-handle"
                onMouseDown={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: '28px',
                  backgroundColor: '#0d0f13',
                  borderTop: '1px solid #1f242d',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 12px',
                  zIndex: 40
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  <div style={{ display: 'flex', backgroundColor: '#090a0c', padding: '1px', borderRadius: '4px', border: '1px solid #1f242d', marginRight: '4px' }}>
                    <button
                      type="button"
                      onClick={() => setShowPlaca(true)}
                      style={{
                        padding: '1px 7px',
                        borderRadius: '3px',
                        border: 'none',
                        backgroundColor: showPlaca ? '#1f242d' : 'transparent',
                        color: showPlaca ? '#f3f4f6' : '#8b92a5',
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Foto
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPlaca(false)}
                      style={{
                        padding: '1px 7px',
                        borderRadius: '3px',
                        border: 'none',
                        backgroundColor: !showPlaca ? '#162032' : 'transparent',
                        color: !showPlaca ? '#93c5fd' : '#8b92a5',
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                      title="Ocultar fotografía y mostrar contorno Bitmap vectorial"
                    >
                      Bitmap
                    </button>
                  </div>

                  {!showPlaca && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '3px', marginRight: '4px' }} title="Color de placa en modo Bitmap">
                      {['#1c1f26', '#132a1e', '#122136', '#121418'].map(hex => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setColorPlacaBitmap(hex)}
                          style={{
                            width: '12px',
                            height: '12px',
                            borderRadius: '50%',
                            backgroundColor: hex,
                            border: colorPlacaBitmap === hex ? '1.5px solid #f3f4f6' : '1px solid #4b5563',
                            cursor: 'pointer',
                            padding: 0
                          }}
                        />
                      ))}
                    </div>
                  )}

                  {[
                    ...(hayVariasCaras ? [{ id: 'caras', label: 'Caras', title: 'Ver todas las caras a la vez: Cara A, Cara B y la otra placa del equipo', active: carasJuntas, toggle: alternarCarasJuntas }] : []),
                    { id: 'grid', label: 'Cuadrícula', active: mostrarGridConsulta, toggle: () => setMostrarGridConsulta(prev => !prev) },
                    { id: 'buses', label: 'Buses', active: mostrarBusesColores, toggle: () => setMostrarBusesColores(prev => !prev) },
                    { id: 'bordes', label: 'Bordes', active: showHitbox, toggle: () => setShowHitbox(prev => !prev) },
                    { id: 'nombres', label: 'Nombres', active: showComponentNames, toggle: () => setShowComponentNames(prev => !prev) },
                    { id: 'valores', label: 'Valores', active: mostrarValoresPads, toggle: () => setMostrarValoresPads(!mostrarValoresPads) }
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      title={item.title}
                      onClick={item.toggle}
                      style={{
                        padding: hayVariasCaras ? '2px 5px' : '2px 8px',
                        whiteSpace: 'nowrap',
                        borderRadius: '4px',
                        border: item.active ? '1px solid #2b4c7e' : '1px solid transparent',
                        backgroundColor: item.active ? '#162032' : 'transparent',
                        color: item.active ? '#93c5fd' : '#8b92a5',
                        fontSize: '0.69rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      {item.label}
                    </button>
                  ))}

                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      backgroundColor: '#090a0c',
                      border: '1px solid #1f242d',
                      borderRadius: '4px',
                      padding: '1px',
                      marginLeft: '4px',
                      gap: '1px'
                    }}
                    title="Visualización de ICs BGA / QFN en 2D"
                  >
                    <span style={{ fontSize: '0.64rem', color: '#6b7280', padding: '0 4px', fontWeight: 600 }}>IC:</span>
                    {[
                      { id: 'rayos_x', label: 'Rayos X' },
                      { id: 'solido', label: 'Sólido' },
                      { id: 'solo_pads', label: 'Solo Pads' }
                    ].map((opt) => {
                      const activo = modoVistaIC === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setModoVistaIC(opt.id)}
                          style={{
                            padding: '1px 4px',
                            whiteSpace: 'nowrap',
                            borderRadius: '3px',
                            border: activo ? '1px solid #2b4c7e' : '1px solid transparent',
                            backgroundColor: activo ? '#162032' : 'transparent',
                            color: activo ? '#93c5fd' : '#8b92a5',
                            fontSize: '0.66rem',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <span style={{ flex: 1, minWidth: 0, marginLeft: '8px', textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.68rem', color: '#8b92a5' }}>
                  {activeNetName ? `Línea activa: ${activeNetName}` : 'Haz clic en un pad para inspeccionar'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* PANEL DE DOCUMENTO / ESQUEMÁTICO DIVIDIDO (todos los modos: PDF local o imagen vinculada) */}
        {esquemaALaVista && (
          <VisorDocumentoSplit
            layoutConsulta={layoutConsulta}
            imgEsquemaUrl={imgEsquemaUrl}
            sectorPlaca={sectorPlaca}
            activeNetName={activeNetName}
            selectedCompName={compActivo?.nombre || null}
            punto={puntoEsquema}
            anchoInspector={esModoVista ? (inspectorConsultaAbierto ? 310 : 0) : confirmandoPads ? 310 : sidebarAbierto ? sidebarAncho : 0}
            onIndice={setIndiceEsquema}
            destinoLinea={destinoDeLinea}
            onPonerLinea={puedeEditarMapa ? ponerLineaDelEsquema : null}
            piezas={nombresParaEsquema}
            onPinDePad={setPinLeido}
            onCerrar={() => setLayoutConsulta('placa')}
            archivo={documentoEsquema}
            onArchivo={cambiarDocumentoEsquema}
            destinoDe={destinoDeEsquema}
            onElegirDestino={elegirDesdeEsquema}
          />
        )}

        {/* INSPECTOR TÉCNICO DERECHO DE SOLO LECTURA (Modo Consulta IDE) */}
        {esModoVista && inspectorConsultaAbierto && (
          <InspectorConsultaPro
            componentes={componentes}
            otraPlaca={otraPlaca}
            compActivo={compActivo}
            padActivo={padActivo}
            pinLeido={padActivo && pinLeido?.clave === `${compActivo.id}|${padActivo.id}` ? pinLeido.num : null}
            activeNetName={activeNetName}
            activeScale={activeScale}
            onCambiarEscala={seleccionarEscala}
            fpcs={fpcs}
            fpcBateria={fpcBateria}
            themeColores={themeColores}
            reproduccionActiva={reproduccionActiva}
            onAnimarRed={iniciarAnimacionRedActiva}
            onDetenerAnimacion={() => setReproduccionActiva(null)}
            onSeleccionarPad={seleccionarPadYNavegar}
            onVerEnEsquema={documentoEsquema && layoutConsulta === 'placa' ? () => setLayoutConsulta('placa_esquema') : null}
            onVerTodaLaLinea={verTodaLaLinea}
            onElegirLinea={elegirLineaDePieza}
            onLimpiarSeleccion={() => { setSelectedCompId(null); setSelectedPadId(null); }}
          />
        )}

        {/* SIDEBAR DERECHO: DETALLES, EDICIÓN, TIPO DE LÍNEA Y NET NAMES (Oculto en Modo Solo Ver) */}
        {confirmandoPads && (
          <PanelConfirmarPads
            componentes={componentes}
            redes={porConfirmar.redes}
            onAsignar={aplicarLineasLeidas}
            onEnfocar={enfocarMedida}
            onCerrar={() => { setPorConfirmar(null); setMedidaGuiada(null); }}
          />
        )}
        {sidebarAbierto && !esModoVista && !confirmandoPads && (
          <div style={{
            ...styles.sidebar,
            width: `${sidebarAncho}px`,
            minWidth: `${sidebarAncho}px`
          }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1f242d', paddingBottom: '6px', marginBottom: '10px' }}>
                <h3 style={styles.sidebarTitle}>Detalles de Selección</h3>
                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => setSidebarAncho(prev => prev === 390 ? 450 : 390)}
                    style={{
                      background: sidebarAncho === 450 ? 'rgba(59, 130, 246, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                      border: sidebarAncho === 450 ? '1px solid #3b82f6' : '1px solid #1f242d',
                      color: sidebarAncho === 450 ? '#60a5fa' : '#9ca3af',
                      cursor: 'pointer',
                      padding: '3px 6px',
                      borderRadius: '5px',
                      fontSize: '0.68rem',
                      fontWeight: 'bold',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '3px'
                    }}
                    title="Cambiar ancho del panel (390px / 450px) para ver todas las escalas sin recorte"
                  >
                    ↔ {sidebarAncho}px
                  </button>
                  {compActivo && puedeEditarMapa && (
                    <>
                      <button
                        onClick={() => invertirPinesComponente(compActivo.id)}
                        style={styles.actionSmallBtn}
                        title="Invertir Pin 1 y Pin 2 (GND ↔ DATA)"
                      >
                        <ArrowLeftRight size={12} /> Invertir (1↔2)
                      </button>
                      <button
                        onClick={() => rotarComponente(compActivo.id)}
                        style={styles.actionSmallBtn}
                        title="Rotar componente 90° (Tecla R)"
                      >
                        <RotateCw size={12} /> Rotar 90°
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setSidebarAbierto(false)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid #1f242d',
                      color: '#9ca3af',
                      cursor: 'pointer',
                      padding: '3px 6px',
                      borderRadius: '5px',
                      display: 'flex',
                      alignItems: 'center',
                      marginLeft: '4px'
                    }}
                    title="Esconder panel de selección"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {!puedeEditarMapa && (
                <div style={{
                  marginBottom: '10px',
                  padding: '6px 9px',
                  borderRadius: '6px',
                  backgroundColor: 'rgba(2, 132, 199, 0.12)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  color: '#7dd3fc',
                  fontSize: '0.68rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}>
                  <Lock size={12} style={{ flexShrink: 0 }} />
                  <span>Plantilla Golden protegida. Solo se editan mediciones de prueba (guardado local).</span>
                </div>
              )}

              {compActivo ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <LineasDePieza comp={compActivo} activa={activeNetName} onElegir={elegirLineaDePieza} />

                  {/* Info General Componente */}
                  <div style={styles.infoCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <CampoNombrePieza
                        key={compActivo.id}
                        compId={compActivo.id}
                        nombre={compActivo.nombre}
                        editable={puedeEditarMapa}
                        onConfirmar={renombrarComponente}
                      />
                      <select
                        value={compActivo.tipo}
                        disabled={!puedeEditarMapa}
                        onChange={(e) => {
                          if (!puedeEditarMapa) return;
                          const nuevoTipo = e.target.value;
                          const antiguoTipo = compActivo.tipo;
                          const antiguoPrefix = TIPO_ABREVIATURAS[antiguoTipo] || 'C';
                          const nuevoPrefix = TIPO_ABREVIATURAS[nuevoTipo] || 'C';

                          const cambiarTipo = (c) => {
                            let nuevoNombre = c.nombre;
                            if (esDesignadorProvisional(nuevoNombre)) {
                              nuevoNombre = siguienteDesignador(componentesModelo(), nuevoPrefix);
                            } else if (nuevoNombre.startsWith(antiguoPrefix)) {
                              nuevoNombre = nuevoPrefix + nuevoNombre.slice(antiguoPrefix.length);
                              if (esNombreRepetido(componentes, c.id, nuevoNombre)) nuevoNombre = siguienteDesignador(componentesModelo(), nuevoPrefix);
                            }

                            let nuevosPads = c.pads;
                            const esSerie = nuevoTipo === 'Bobina' || nuevoTipo === 'Diodo' || nuevoTipo === 'Resistencia';
                            const esParalelo = nuevoTipo === 'Capacitor';

                            if (esSerie && c.pads.some(p => p.id === '2' && (p.tipo === 'GND' || p.netName === 'GND'))) {
                              const sufijoP2 = nuevoTipo === 'Diodo' ? 'K' : 'P2';
                              const sufijoP1 = nuevoTipo === 'Diodo' ? 'A' : 'P1';
                              nuevosPads = c.pads.map(p => {
                                if (p.id === '2') {
                                  return {
                                    ...p,
                                    tipo: 'DATA',
                                    netName: `${nuevoNombre}_${sufijoP2}`,
                                    valorSanoDiodo: '---',
                                    valorActualDiodo: '---',
                                    valorSanoVoltio: '---',
                                    valorActualVoltio: '---',
                                    valorSanoUa: '---',
                                    valorActualUa: '---',
                                    valorSanoOhmio: '---',
                                    valorActualOhmio: '---'
                                  };
                                }
                                if (p.id === '1' && (p.netName === `${c.nombre}_P1` || p.netName === `${c.nombre}_A`)) {
                                  return { ...p, netName: `${nuevoNombre}_${sufijoP1}` };
                                }
                                if (p.netName && p.netName.startsWith(`${c.nombre}_`)) {
                                  return { ...p, netName: p.netName.replace(`${c.nombre}_`, `${nuevoNombre}_`) };
                                }
                                return p;
                              });
                            } else if (esParalelo && !c.pads.some(p => p.id === '2' && (p.tipo === 'GND' || p.netName === 'GND'))) {
                              nuevosPads = c.pads.map(p => {
                                if (p.id === '2') {
                                  return {
                                    ...p,
                                    tipo: 'GND',
                                    netName: 'GND',
                                    valorSanoDiodo: '0.000',
                                    valorActualDiodo: '0.000',
                                    valorSanoVoltio: '0.000',
                                    valorActualVoltio: '0.000',
                                    valorSanoUa: '0',
                                    valorActualUa: '0',
                                    valorSanoOhmio: '0',
                                    valorActualOhmio: '0'
                                  };
                                }
                                if (p.netName && p.netName.startsWith(`${c.nombre}_`)) {
                                  return { ...p, netName: p.netName.replace(`${c.nombre}_`, `${nuevoNombre}_`) };
                                }
                                return p;
                              });
                            } else {
                              nuevosPads = renombrarRedesPropias(c.pads, c.nombre, nuevoNombre);
                            }

                            return {
                              ...c,
                              tipo: nuevoTipo,
                              nombre: nuevoNombre,
                              pads: nuevosPads
                            };
                          };
                          aplicarPiezaRenombrada(compActivo, cambiarTipo(compActivo));
                        }}
                        style={styles.selectDark}
                        title="Cambiar tipo de componente"
                      >
                        {TIPOS_COMPONENTE.map(t => (
                          <option key={t} value={t}>
                            {t === 'Bobina' ? 'Bobina (L)' : (t === 'Capacitor' ? 'Capacitor (C)' : (t === 'Resistencia' ? 'Resistencia (R)' : (t === 'Diodo' ? 'Diodo (D)' : (t === 'IC' ? 'IC (U)' : (t === 'Conector' ? 'Conector (J)' : (t === 'Pin_FPC' ? 'Pin FPC (J)' : (t === 'TestPoint' ? 'Test Point (TP)' : 'Transistor (Q)')))))))}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Controles estructurales de componente (Cara, Circuito y Eliminar: solo en Modo Estudio) */}
                    {puedeEditarMapa && (
                      <>
                        {/* Selector de Cara para el Componente Activo */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #161920' }}>
                          <span style={{ fontSize: '0.7rem', color: '#9ca3af', fontWeight: 'bold' }}>Cara en "{sectorPlaca}":</span>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button
                              type="button"
                              onClick={() => setComponentes(prev => prev.map(c => c.id === compActivo.id ? { ...c, cara: 'A' } : c))}
                              style={{
                                padding: '3px 8px',
                                borderRadius: '4px',
                                border: 'none',
                                background: (compActivo.cara || 'A') === 'A' ? '#2563eb' : '#161920',
                                color: (compActivo.cara || 'A') === 'A' ? '#fff' : '#9ca3af',
                                fontSize: '0.68rem',
                                fontWeight: 'bold',
                                cursor: 'pointer'
                              }}
                            >
                              Cara A
                            </button>
                            <button
                              type="button"
                              onClick={() => setComponentes(prev => prev.map(c => c.id === compActivo.id ? { ...c, cara: 'B' } : c))}
                              style={{
                                padding: '3px 8px',
                                borderRadius: '4px',
                                border: 'none',
                                background: compActivo.cara === 'B' ? '#7c3aed' : '#161920',
                                color: compActivo.cara === 'B' ? '#fff' : '#9ca3af',
                                fontSize: '0.68rem',
                                fontWeight: 'bold',
                                cursor: 'pointer'
                              }}
                            >
                              Cara B
                            </button>
                          </div>
                        </div>

                        {/* Configurador de Matriz BGA / QFN y Punto Guía Pin 1 (solo para IC) */}
                        {compActivo.tipo === 'IC' && (
                          <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #161920', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                              <span style={{ fontSize: '0.7rem', color: '#9ca3af', fontWeight: 'bold' }}>
                                Matriz IC:
                              </span>
                              <span style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", fontSize: '0.68rem', color: '#93c5fd' }}>
                                {compActivo.bgaConfig
                                  ? `${(compActivo.bgaConfig.etiquetado || 'bga').toUpperCase()} ${compActivo.bgaConfig.filas}×${compActivo.bgaConfig.cols} · ${compActivo.pads.length}p`
                                  : `${compActivo.pads.length} pad${compActivo.pads.length === 1 ? '' : 's'}`}
                              </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                              <span style={{ fontSize: '0.68rem', color: '#8b92a5' }}>Pin 1 (Punto blanco):</span>
                              <div style={{ display: 'inline-flex', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '4px', padding: '1px', gap: '2px' }}>
                                {['TL', 'TR', 'BL', 'BR'].map((esq) => {
                                  const activa = (compActivo.esquinaGuia || 'TL') === esq;
                                  return (
                                    <button
                                      key={esq}
                                      type="button"
                                      onClick={() => {
                                        guardarSnapshotHistorial();
                                        setComponentes(prev => prev.map(c => {
                                          if (c.id !== compActivo.id) return c;
                                          if (c.bgaConfig) {
                                            return recalcularPosicionPadsIC(c, { ...c.bgaConfig, esquinaGuia: esq });
                                          }
                                          return { ...c, esquinaGuia: esq };
                                        }));
                                      }}
                                      style={{
                                        padding: '2px 6px',
                                        borderRadius: '3px',
                                        border: activa ? '1px solid #2b4c7e' : '1px solid transparent',
                                        backgroundColor: activa ? '#162032' : 'transparent',
                                        color: activa ? '#f3f4f6' : '#6b7280',
                                        fontFamily: "Consolas, 'JetBrains Mono', monospace",
                                        fontSize: '0.65rem',
                                        fontWeight: 600,
                                        cursor: 'pointer'
                                      }}
                                    >
                                      {esq}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setModalGeneradorIcAbierto(prev => !prev)}
                              style={{
                                ...styles.btn,
                                width: '100%',
                                justifyContent: 'center',
                                backgroundColor: modalGeneradorIcAbierto ? '#162032' : '#161920',
                                color: modalGeneradorIcAbierto ? '#93c5fd' : '#e5e7eb',
                                border: modalGeneradorIcAbierto ? '1px solid #3b82f6' : '1px solid #2b3240'
                              }}
                              title="Abrir calibrador en vivo sobre la foto para generar rejilla BGA o pines perimetrales QFN"
                            >
                              <Grid size={13} /> {compActivo.bgaConfig ? 'Re-calibrar Matriz BGA / QFN' : 'Configurar Matriz BGA / QFN'}
                            </button>
                          </div>
                        )}

                        {/* Selector de Circuito: En Serie vs A Tierra (Multi-pin) o Señal vs GND (1 Pin) */}
                        {compActivo.tipo !== 'IC' && (compActivo.pads.length > 1 ? (() => {
                          const tienePinGnd = compActivo.pads.some(p => p.id === '2' && (p.tipo === 'GND' || p.netName === 'GND'));
                          return (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px', paddingTop: '6px', borderTop: '1px solid #161920' }}>
                              <span style={{ fontSize: '0.7rem', color: '#9ca3af', fontWeight: 'bold' }}>Circuito:</span>
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <button
                                  type="button"
                                  onClick={() => cambiarConexionComponente(compActivo.id, 'serie')}
                                  style={{
                                    padding: '3px 8px',
                                    borderRadius: '4px',
                                    border: !tienePinGnd ? '1px solid #10b981' : '1px solid #1f242d',
                                    background: !tienePinGnd ? 'rgba(16, 185, 129, 0.2)' : '#161920',
                                    color: !tienePinGnd ? '#10b981' : '#9ca3af',
                                    fontSize: '0.68rem',
                                    fontWeight: 'bold',
                                    cursor: 'pointer'
                                  }}
                                  title="Ambos pines en serie (paso de línea activa sin masa GND, típico en Bobinas L, Diodos D y Resistencias R)"
                                >
                                   En Serie (Paso)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => cambiarConexionComponente(compActivo.id, 'tierra')}
                                  style={{
                                    padding: '3px 8px',
                                    borderRadius: '4px',
                                    border: tienePinGnd ? '1px solid #6b7280' : '1px solid #1f242d',
                                    background: tienePinGnd ? 'rgba(107, 114, 128, 0.3)' : '#161920',
                                    color: tienePinGnd ? '#f3f4f6' : '#9ca3af',
                                    fontSize: '0.68rem',
                                    fontWeight: 'bold',
                                    cursor: 'pointer'
                                  }}
                                  title="Pin 2 conectado a tierra GND (típico en Capacitores de filtro o bobinas de voltaje negativo AMOLED)"
                                >
                                   A Tierra (GND)
                                </button>
                              </div>
                            </div>
                          );
                        })() : (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px', paddingTop: '6px', borderTop: '1px solid #161920' }}>
                            <span style={{ fontSize: '0.7rem', color: '#9ca3af', fontWeight: 'bold' }}>Función del Pin:</span>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <button
                                type="button"
                                onClick={() => {
                                  if (compActivo.pads[0]) {
                                    actualizarPropiedadPad(compActivo.pads[0].id, 'tipo', 'DATA');
                                    if (compActivo.pads[0].netName === 'GND') {
                                      actualizarPropiedadPad(compActivo.pads[0].id, 'netName', `${compActivo.nombre}_P1`);
                                    }
                                  }
                                }}
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: '4px',
                                  border: compActivo.pads[0]?.tipo !== 'GND' && compActivo.pads[0]?.netName !== 'GND' ? '1px solid #06b6d4' : '1px solid #1f242d',
                                  background: compActivo.pads[0]?.tipo !== 'GND' && compActivo.pads[0]?.netName !== 'GND' ? 'rgba(6, 182, 212, 0.2)' : '#161920',
                                  color: compActivo.pads[0]?.tipo !== 'GND' && compActivo.pads[0]?.netName !== 'GND' ? '#22d3ee' : '#9ca3af',
                                  fontSize: '0.68rem',
                                  fontWeight: 'bold',
                                  cursor: 'pointer'
                                }}
                              >
                                 Línea / Señal
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (compActivo.pads[0]) {
                                    actualizarPropiedadPad(compActivo.pads[0].id, 'tipo', 'GND');
                                    actualizarPropiedadPad(compActivo.pads[0].id, 'netName', 'GND');
                                  }
                                }}
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: '4px',
                                  border: compActivo.pads[0]?.tipo === 'GND' || compActivo.pads[0]?.netName === 'GND' ? '1px solid #6b7280' : '1px solid #1f242d',
                                  background: compActivo.pads[0]?.tipo === 'GND' || compActivo.pads[0]?.netName === 'GND' ? 'rgba(107, 114, 128, 0.3)' : '#161920',
                                  color: compActivo.pads[0]?.tipo === 'GND' || compActivo.pads[0]?.netName === 'GND' ? '#f3f4f6' : '#9ca3af',
                                  fontSize: '0.68rem',
                                  fontWeight: 'bold',
                                  cursor: 'pointer'
                                }}
                              >
                                 Tierra (GND)
                              </button>
                            </div>
                          </div>
                        ))}

                        {/* Opción 2: Fusionar 2 pads sueltos en 1 componente SMD (Resistencia / Capacitor / Bobina / Diodo) */}
                        {compActivo.tipo !== 'IC' && compActivo.pads.length === 1 && (
                          <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #1f242d', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <select
                              value={tipoFusionDestino}
                              onChange={(e) => setTipoFusionDestino(e.target.value)}
                              style={{
                                backgroundColor: '#111317',
                                color: '#e5e7eb',
                                border: '1px solid #1f242d',
                                borderRadius: '5px',
                                padding: '4px 6px',
                                fontSize: '0.7rem',
                                cursor: 'pointer'
                              }}
                              title="Tipo de componente SMD al fusionar"
                            >
                              <option value="Resistencia">Resistencia (R)</option>
                              <option value="Capacitor">Capacitor (C)</option>
                              <option value="Bobina">Bobina (L)</option>
                              <option value="Diodo">Diodo (D)</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                if (modoFusionPadOrigen?.compId === compActivo.id) {
                                  setModoFusionPadOrigen(null);
                                } else {
                                  setModoFusionPadOrigen({ compId: compActivo.id, tipoDestino: tipoFusionDestino });
                                }
                              }}
                              style={{
                                ...styles.btn,
                                flex: 1,
                                justifyContent: 'center',
                                padding: '5px 8px',
                                fontSize: '0.7rem',
                                backgroundColor: modoFusionPadOrigen?.compId === compActivo.id ? '#162032' : '#161920',
                                color: modoFusionPadOrigen?.compId === compActivo.id ? '#93c5fd' : '#cbd5e1',
                                border: modoFusionPadOrigen?.compId === compActivo.id ? '1px solid #3b82f6' : '1px solid #1f242d'
                              }}
                              title="Une este pad suelto con otro pad suelto en un solo componente SMD conservando redes, mediciones y pistas"
                            >
                              <Link size={12} /> {modoFusionPadOrigen?.compId === compActivo.id ? 'Selecciona 2do pad...' : 'Fusionar con 2do pad'}
                            </button>
                          </div>
                        )}

                        {/* Opción 1: Eliminación confiable con confirmación inline en el sidebar */}
                        {confirmarEliminarCompId === compActivo.id ? (
                          <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                            <button
                              type="button"
                              onClick={() => ejecutarEliminacionComponente(compActivo.id)}
                              style={{
                                ...styles.btn,
                                flex: 1,
                                justifyContent: 'center',
                                backgroundColor: '#ef4444',
                                color: '#ffffff',
                                border: '1px solid #ef4444'
                              }}
                            >
                              <Trash2 size={13} /> Confirmar eliminar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmarEliminarCompId(null)}
                              style={{
                                ...styles.btn,
                                backgroundColor: '#161920',
                                color: '#9ca3af',
                                border: '1px solid #1f242d'
                              }}
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmarEliminarCompId(compActivo.id)}
                            style={{ ...styles.btn, backgroundColor: '#221518', color: '#f87171', border: '1px solid #471d22', marginTop: '8px', width: '100%', justifyContent: 'center' }}
                            title="Eliminar este componente (Tecla Supr / Delete)"
                          >
                            <Trash2 size={13} /> Eliminar Componente
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {/* Info del Pad Seleccionado con selector dinámico de pines */}
                  <div style={styles.editSection}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <h4 style={styles.sectionTitle}>{padActivo ? `Edición de Pin / Pad ${etiquetaPad(padActivo)}` : 'Pads de la pieza'}</h4>
                      <div style={{
                        display: 'flex',
                        gap: '4px',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        maxHeight: compActivo.pads.length > 16 ? '130px' : 'none',
                        overflowY: compActivo.pads.length > 16 ? 'auto' : 'visible',
                        width: compActivo.pads.length > 16 ? '100%' : 'auto'
                      }}>
                        {compActivo.pads.map((p) => {
                          const isSelected = selectedPadId === p.id;
                          let labelPin = `Pin ${etiquetaPad(p)}`;
                          if (compActivo.tipo === 'Diodo') {
                            labelPin = p.id === '1' ? ' Ánodo' : ' Cátodo';
                          } else if (compActivo.tipo === 'Bobina') {
                            labelPin = p.id === '1' ? ' In' : ' Out';
                          } else if (compActivo.tipo === 'Transistor') {
                            labelPin = p.id === '1' ? 'B (Base)' : (p.id === '2' ? 'E (Emisor)' : (p.id === '3' ? 'C (Colector)' : `P${p.id}`));
                          } else if (compActivo.tipo === 'TestPoint') {
                            labelPin = `TP ${p.id}`;
                          } else if (compActivo.tipo === 'Pin_FPC') {
                            labelPin = `Pin ${leerPinFpcSuelto(compActivo)?.pin ?? p.id}`;
                          }

                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setSelectedPadId(p.id)}
                              style={{
                                ...styles.padSelectorBtn,
                                ...(isSelected && styles.padSelectorBtnActive),
                                fontSize: '0.68rem',
                                padding: '3px 6px'
                              }}
                              title={`Seleccionar ${labelPin} (${p.netName || 'NC'})`}
                            >
                              {labelPin} ({p.netName || 'NC'})
                            </button>
                          );
                        })}

                        {puedeEditarMapa && (
                          <>
                            <button
                              type="button"
                              onClick={() => agregarPinAComponente(compActivo.id)}
                              style={{
                                background: 'rgba(16, 185, 129, 0.2)',
                                border: '1px solid #10b981',
                                color: '#34d399',
                                borderRadius: '4px',
                                padding: '2px 6px',
                                fontSize: '0.68rem',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '2px'
                              }}
                              title="Añadir un pin extra a este componente (ideal para transistores, integrados, FPC)"
                            >
                              + Pin
                            </button>

                            {padActivo && compActivo.pads.length > 1 && (
                              <button
                                type="button"
                                onClick={() => eliminarPinDeComponente(compActivo.id, padActivo.id)}
                                style={{
                                  background: 'rgba(239, 68, 68, 0.15)',
                                  border: '1px solid rgba(239, 68, 68, 0.4)',
                                  color: '#f87171',
                                  borderRadius: '4px',
                                  padding: '2px 5px',
                                  fontSize: '0.65rem',
                                  cursor: 'pointer'
                                }}
                                title={`Eliminar el pin actual (${padActivo.id})`}
                              >
                                ✕
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {!padActivo && (
                      <p style={{ margin: 0, fontSize: '0.75rem', color: '#8b92a5' }}>
                        {compActivo.pads.length > 0
                          ? 'Elige un pad para ver y editar su línea y sus mediciones.'
                          : !puedeEditarMapa
                            ? 'Esta pieza todavía no tiene pads. Se agregan en Modo Estudio.'
                            : compActivo.tipo === 'IC'
                              ? 'Esta pieza todavía no tiene pads. Crea todos con "Configurar Matriz BGA / QFN" o de uno en uno con "+ Pin".'
                              : 'Esta pieza todavía no tiene pads. Agrégalos con "+ Pin" y arrástralos a su sitio.'}
                      </p>
                    )}

                    {padActivo && (<>
                    {/* Categoría y Net Name: Editables en Modo Estudio, lectura limpia en Modo Diagnóstico */}
                    {puedeEditarMapa ? (
                      <>
                        {/* Selector Avanzado de Tipo de Línea */}
                        <div style={styles.formGroup}>
                          <label style={styles.label}>Tipo de Línea (Categoría)</label>
                          <SelectorTipoLinea
                            valor={padActivo.netName || padActivo.tipo || 'DATA'}
                            colorDeRed={obtenerColorRed}
                            nombreComponente={compActivo?.nombre || ''}
                            idPad={padActivo ? etiquetaPad(padActivo) : ''}
                            onChange={(val, cat) => {
                              actualizarPropiedadPad(padActivo.id, 'netName', val, cat);
                            }}
                            tiposCustom={tiposCustom}
                            nombresReales={nombresReales}
                            onAgregarTipo={(nuevo, cat) => {
                              if (nuevo && nuevo.trim()) {
                                agregarNetNamePersonalizado(nuevo, cat || 'custom');
                              }
                            }}
                            onEliminarTipo={(tipoABorrar) => {
                              if (setTiposCustom) {
                                setTiposCustom(tiposCustom.filter(t => t !== tipoABorrar));
                              }
                            }}
                          />
                        </div>

                        {/* Net Name (Línea Específica) + Gestor de Nombres */}
                        <div style={styles.formGroup}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label style={styles.label}>Net Name (Nombre de Pista / Señal)</label>
                            <button
                              type="button"
                              onClick={() => setMostrarGestorNets(!mostrarGestorNets)}
                              style={{ background: 'none', border: 'none', color: '#60a5fa', fontSize: '0.65rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
                            >
                              <Tag size={11} /> {mostrarGestorNets ? 'Cerrar Gestor' : 'Gestionar Nets'}
                            </button>
                          </div>

                          <div style={{ display: 'flex', gap: '4px' }}>
                            <input
                              type="text"
                              list="netname-sugerencias-main"
                              value={padActivo.netName}
                              disabled={!puedeEditarMapa}
                              onChange={(e) => {
                                if (!puedeEditarMapa) return;
                                actualizarPropiedadPad(padActivo.id, 'netName', e.target.value);
                              }}
                              placeholder="Ej: PP_VDD_MAIN"
                              style={{ ...styles.inputDark, flex: 1, color: '#38bdf8', fontWeight: 'bold', opacity: puedeEditarMapa ? 1 : 0.7 }}
                            />
                            {puedeEditarMapa && (
                              <button
                                type="button"
                                onClick={() => agregarNetNamePersonalizado(padActivo.netName, padActivo.categoria || deducirCategoriaDeNet(padActivo.netName))}
                                style={{ ...styles.btn, backgroundColor: '#1f242d', color: '#38bdf8', padding: '4px 8px', fontSize: '0.7rem' }}
                                title="Guardar este nombre en la lista de sugerencias de Net Names"
                              >
                                + Guardar Net
                              </button>
                            )}
                          </div>

                          {sugerenciasDeLinea}
                          <LineaSegunEsquema
                            pieza={compActivo.nombre}
                            linea={padActivo.netName}
                            lectura={lecturaPad}
                            existe={lineaExiste}
                            onUsar={(red) => actualizarPropiedadPad(padActivo.id, 'netName', red)}
                            onVerEsquema={documentoEsquema && !esquemaALaVista ? () => setLayoutConsulta('placa_esquema') : null}
                          />

                          {/* Popover / Desplegable del Gestor de Net Names con Categorías y Lista Vertical */}
                          {mostrarGestorNets && (
                            <div style={styles.gestorNetsCard}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                <span style={{ fontSize: '0.72rem', fontWeight: 'bold', color: '#60a5fa' }}>Catálogo de Net Names</span>
                                <span style={{ fontSize: '0.65rem', color: '#9ca3af' }}>{netsParaMostrar.length} redes</span>
                              </div>

                              {/* 1. Selector Combobox de Categoría (Reemplaza botones horizontales) */}
                              <div style={{ marginBottom: '8px' }}>
                                <select
                                  value={categoriaNetFiltro}
                                  onChange={(e) => setCategoriaNetFiltro(e.target.value)}
                                  style={{
                                    width: '100%',
                                    background: '#111317',
                                    color: '#38bdf8',
                                    border: '1px solid #3b82f6',
                                    borderRadius: '6px',
                                    padding: '5px 8px',
                                    fontSize: '0.74rem',
                                    fontWeight: 'bold',
                                    outline: 'none',
                                    cursor: 'pointer'
                                  }}
                                >
                                  {Object.keys(CATEGORIAS_NETS).map(k => (
                                    <option key={k} value={k}>{CATEGORIAS_NETS[k].label}</option>
                                  ))}
                                </select>
                              </div>

                              {/* 2. Formulario para guardar nueva red en la categoría activa */}
                              <div style={{ display: 'flex', gap: '4px', marginBottom: '8px' }}>
                                <input
                                  type="text"
                                  placeholder={`Nueva red (${CATEGORIAS_NETS[categoriaNetFiltro]?.label.split(' ')[1] || 'red'})...`}
                                  value={nuevoNetInput}
                                  onChange={(e) => setNuevoNetInput(e.target.value)}
                                  style={{ ...styles.inputDark, fontSize: '0.72rem', padding: '4px 6px', flex: 1 }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      agregarNetNamePersonalizado(nuevoNetInput, categoriaNetFiltro);
                                    }
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() => agregarNetNamePersonalizado(nuevoNetInput, categoriaNetFiltro)}
                                  disabled={!nuevoNetInput.trim()}
                                  style={{
                                    ...styles.btn,
                                    backgroundColor: nuevoNetInput.trim() ? '#0284c7' : '#1f242d',
                                    color: 'white',
                                    padding: '4px 8px',
                                    fontSize: '0.68rem',
                                    whiteSpace: 'nowrap',
                                    cursor: nuevoNetInput.trim() ? 'pointer' : 'not-allowed'
                                  }}
                                  title="Guardar en esta categoría localmente para reusar siempre"
                                >
                                   Guardar
                                </button>
                              </div>

                              {/* 3. Lista VERTICAL de Net Names (1 columna vertical con scroll sin recortes horizontales) */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '150px', overflowY: 'auto', paddingRight: '2px', scrollbarWidth: 'thin' }}>
                                {netsParaMostrar.length > 0 ? (
                                  netsParaMostrar.map((net) => {
                                    const isSelected = padActivo.netName === net;
                                    const esEstandar = Object.values(CATEGORIAS_NETS).some(c => c.items && c.items.includes(net));
                                    return (
                                      <div
                                        key={net}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'space-between',
                                          background: isSelected ? 'rgba(0,255,255,0.18)' : '#111317',
                                          border: isSelected ? '1px solid #38bdf8' : '1px solid #1f242d',
                                          borderRadius: '5px',
                                          padding: '5px 8px',
                                          cursor: 'pointer',
                                          transition: 'all 0.15s'
                                        }}
                                        onClick={() => {
                                          const cat = (categoriaNetFiltro && categoriaNetFiltro !== 'todas') ? categoriaNetFiltro : deducirCategoriaDeNet(net);
                                          actualizarPropiedadPad(padActivo.id, 'netName', net, cat);
                                        }}
                                        onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.backgroundColor = '#161920'; }}
                                        onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.backgroundColor = '#111317'; }}
                                      >
                                        <span
                                          style={{
                                            fontWeight: 'bold',
                                            fontSize: '0.74rem',
                                            color: isSelected ? '#38bdf8' : '#f3f4f6',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis'
                                          }}
                                          title={`Asignar "${net}" a este pin`}
                                        >
                                          {net}
                                        </span>
                                        {!esEstandar && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              eliminarNetNamePersonalizado(net);
                                            }}
                                            style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '0 4px', fontSize: '0.7rem', fontWeight: 'bold' }}
                                            title="Eliminar este Net Name de la lista personal"
                                          >
                                            ✕
                                          </button>
                                        )}
                                      </div>
                                    );
                                  })
                                ) : (
                                  <div style={{ fontSize: '0.72rem', color: '#64748b', textAlign: 'center', padding: '10px 0' }}>
                                    No hay redes en esta categoría.
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '7px 10px',
                        backgroundColor: '#0c0f18',
                        borderRadius: '6px',
                        border: '1px solid #161920'
                      }}>
                        <div>
                          <div style={{ fontSize: '0.62rem', color: '#9ca3af' }}>Pista / Señal (Net):</div>
                          <strong style={{ fontSize: '0.82rem', color: '#38bdf8' }}>{padActivo.netName || 'Sin Net'}</strong>
                        </div>
                        {(() => {
                          const catInfo = obtenerCategoriaInfo(padActivo.netName || padActivo.tipo, padActivo, themeColores);
                          return (
                            <span style={{
                              fontSize: '0.64rem',
                              padding: '2px 7px',
                              borderRadius: '5px',
                              backgroundColor: `${catInfo.color}22`,
                              border: `1px solid ${catInfo.color}66`,
                              color: catInfo.color,
                              fontWeight: 'bold'
                            }}>
                              {catInfo.label}
                            </span>
                          );
                        })()}
                      </div>
                    )}

                    <div style={styles.divider} />

                    {/* Medición en vivo HUD Panel */}
                    <div style={styles.liveRecordBox}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: ESCALAS_CONFIG.find(e => e.id === activeScale)?.border || '#60a5fa' }}>
                          Captura ({activeScale.toUpperCase()})
                        </span>
                        <button
                          onClick={() => setAutoHoldActivo(!autoHoldActivo)}
                          style={{
                            fontSize: '0.65rem',
                            fontWeight: 'bold',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            border: 'none',
                            backgroundColor: autoHoldActivo ? '#10b981' : '#1f242d',
                            color: '#fff',
                            cursor: 'pointer'
                          }}
                        >
                          {autoHoldActivo ? 'HOLD ACTIVO' : 'ACTIVAR HOLD'}
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => grabarAMano(lecturaEnVivo)}
                          disabled={lecturaEnVivo === '----'}
                          style={{ ...styles.btn, flex: 1, backgroundColor: ESCALAS_CONFIG.find(e => e.id === activeScale)?.color || '#3b82f6', color: 'white' }}
                          title={puedeEditarMapa ? `Guardar en Valor Sano (${activeScale.toUpperCase()})` : `Registrar medición en escala ${activeScale.toUpperCase()}`}
                        >
                          Grabar {activeScale.toUpperCase()}: {lecturaEnVivo}
                        </button>

                        <button
                          onClick={() => grabarAMano('OL')}
                          style={{ ...styles.btn, backgroundColor: '#f97316', color: 'white' }}
                          title="Grabar OL en este pad (O)"
                        >
                          OL
                        </button>
                      </div>
                      <div style={{ fontSize: '0.6rem', color: '#9ca3af', marginTop: '6px', textAlign: 'center' }}>
                        HOLD graba solo cuando la lectura se queda quieta. OL no se graba solo: confírmalo con el botón o la tecla O.
                      </div>
                    </div>

                    {/* Toggles de Sincronización / Propagación de Red */}
                    {activeNetName && !lineaSinPad && esRedPropagable(activeNetName) && (
                      <div style={{
                        marginTop: '10px',
                        padding: '8px 10px',
                        backgroundColor: '#111317',
                        borderRadius: '8px',
                        border: '1px solid #161920',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px'
                      }}>
                        <div style={{ fontSize: '0.7rem', color: '#9ca3af', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>Red: <strong style={{ color: '#38bdf8' }}>{activeNetName}</strong></span>
                          <span style={{ color: '#38bdf8', fontWeight: 'bold' }}>{padsMismaRed.length} puntos en placa</span>
                        </div>
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: propagarRedSano ? '#34d399' : '#6b7280', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={propagarRedSano}
                              onChange={(e) => setPropagarRedSano(e.target.checked)}
                            />
                            Propagar Sano
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: propagarRedActual ? '#f59e0b' : '#6b7280', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={propagarRedActual}
                              onChange={(e) => setPropagarRedActual(e.target.checked)}
                            />
                            Propagar Med. Actual
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Panel de Valores: Enfocado en la Escala Activa */}
                    {(() => {
                      const cfgEscalaActiva = ESCALAS_CONFIG.find(e => e.id === activeScale) || ESCALAS_CONFIG[0];
                      const propSanoActivo = getPropSano(activeScale);
                      const estadoMedido = esPadSinMedida(padActivo) ? null : evaluarPad(padActivo, activeScale);
                      const valSano = padActivo[propSanoActivo];

                      // Coincidencia con FPC activo para sugerencia rápida
                      const conectorParaSugerencia = fpcSeleccionadoId
                        ? conectoresFpc.find(c => String(c.id) === String(fpcSeleccionadoId))
                        : conectoresFpc[0];
                      const padNetNorm = normalizarNetName(padActivo.netName);
                      const pinFpcCoincidente = (conectorParaSugerencia && padNetNorm && esRedPropagable(padNetNorm))
                        ? conectorParaSugerencia.pines.find(p =>
                          normalizarNetName(p.nombre) === padNetNorm ||
                          String(p.id) === padNetNorm ||
                          `PIN_${p.id}` === padNetNorm
                        )
                        : null;
                      const valoresFpcSugeridos = pinFpcCoincidente
                        ? obtenerValoresPinFpc(pinFpcCoincidente, activeScale)
                        : null;
                      const valorFpcDisponible = valoresFpcSugeridos
                        ? (valoresFpcSugeridos.valorSano !== '---' ? valoresFpcSugeridos.valorSano : valoresFpcSugeridos.valorActual)
                        : null;

                      return (
                        <div style={{ marginTop: '10px' }}>
                          {/* Tarjeta Principal de la Escala Seleccionada */}
                          <div style={{
                            backgroundColor: '#0c0f18',
                            border: `1px solid ${cfgEscalaActiva.color}55`,
                            borderRadius: '10px',
                            padding: '12px',
                            boxShadow: `0 0 15px ${cfgEscalaActiva.color}15`
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                              <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: cfgEscalaActiva.border, display: 'flex', alignItems: 'center', gap: '5px' }}>
                                {cfgEscalaActiva.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => setMostrarTodasEscalas(!mostrarTodasEscalas)}
                                style={{ background: 'none', border: 'none', color: '#9ca3af', fontSize: '0.68rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
                                title="Ver o editar las demás escalas de este pad"
                              >
                                {mostrarTodasEscalas ? '▲ Ocultar otras' : '▼ Ver todas las escalas'}
                              </button>
                            </div>

                            {puedeEditarMapa ? (
                              /* MODO ESTUDIO: Único campo permanente para el Valor Guardado (nunca usa el campo volátil de prueba) */
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                  <label style={{ fontSize: '0.68rem', color: '#9ca3af' }}>
                                    Valor Guardado en este Pad ({cfgEscalaActiva.unidad}):
                                  </label>
                                  {valSano && valSano !== '---' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        guardarSnapshotHistorial();
                                        actualizarPropiedadPad(padActivo.id, propSanoActivo, '---');
                                      }}
                                      style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: '0.65rem', cursor: 'pointer', textDecoration: 'underline' }}
                                      title="Borrar explícitamente el valor de este pad"
                                    >
                                      Borrar valor
                                    </button>
                                  )}
                                </div>
                                <input
                                  type="text"
                                  placeholder="---"
                                  value={valSano !== undefined && valSano !== '---' ? valSano : ''}
                                  onFocus={() => {
                                    snapshotTomadoSanoRef.current = false;
                                  }}
                                  onChange={(e) => {
                                    if (!snapshotTomadoSanoRef.current) {
                                      guardarSnapshotHistorial();
                                      snapshotTomadoSanoRef.current = true;
                                    }
                                    const raw = e.target.value;
                                    actualizarPropiedadPad(padActivo.id, propSanoActivo, raw.trim() === '' ? '---' : raw.replace(',', '.'));
                                  }}
                                  style={{
                                    width: '100%',
                                    padding: '8px',
                                    backgroundColor: '#111317',
                                    border: `1px solid ${cfgEscalaActiva.border}`,
                                    borderRadius: '6px',
                                    color: '#fff',
                                    fontWeight: 'bold',
                                    fontSize: '0.95rem',
                                    textAlign: 'center',
                                    outline: 'none'
                                  }}
                                  title="Valor permanente de este pad (solo cambia si escribes aquí)"
                                />
                              </div>
                            ) : (
                              /* MODO MEDICIÓN / DIAGNÓSTICO: Referencia 100% blindada (solo lectura) + Medición de Prueba aislada */
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', alignItems: 'center' }}>
                                <div>
                                  <label style={{ fontSize: '0.68rem', color: '#9ca3af', display: 'block', marginBottom: '4px' }}>
                                    Ref. Guardada ({cfgEscalaActiva.unidad}):
                                  </label>
                                  <div
                                    style={{
                                      width: '100%',
                                      padding: '8px',
                                      backgroundColor: '#090d16',
                                      border: '1px solid #1f242d',
                                      borderRadius: '6px',
                                      color: '#10b981',
                                      fontWeight: 'bold',
                                      fontSize: '0.95rem',
                                      textAlign: 'center',
                                      userSelect: 'none'
                                    }}
                                    title="Valor de referencia blindado (no editable en Modo Medición)"
                                  >
                                    {valSano && valSano !== '---' ? valSano : '---'}
                                  </div>
                                </div>

                                <div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                    <label style={{ fontSize: '0.68rem', color: '#9ca3af' }}>
                                      Medición Prueba:
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        confirmarMedicionActual('---', false);
                                        valorInicialMedicionActualRef.current = '---';
                                      }}
                                      style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: '0.65rem', cursor: 'pointer', textDecoration: 'underline' }}
                                      title="Limpiar medición temporal de este pad"
                                    >
                                      Limpiar
                                    </button>
                                  </div>
                                  <input
                                    type="text"
                                    placeholder="---"
                                    value={inputMedicionLocal}
                                    onFocus={() => {
                                      focoMedicionKeyRef.current = `${compActivo.id}__${padActivo.id}__${activeScale}`;
                                      valorInicialMedicionActualRef.current = inputMedicionLocal || '';
                                    }}
                                    onChange={(e) => setInputMedicionLocal(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        const norm = normalizarValorMedicion(inputMedicionLocal);
                                        confirmarMedicionActual(norm, true);
                                        valorInicialMedicionActualRef.current = norm;
                                      }
                                    }}
                                    onBlur={() => {
                                      const currentKey = `${compActivo.id}__${padActivo.id}__${activeScale}`;
                                      if (focoMedicionKeyRef.current !== currentKey) return;
                                      focoMedicionKeyRef.current = null;
                                      const norm = normalizarValorMedicion(inputMedicionLocal);
                                      const inicialNorm = normalizarValorMedicion(valorInicialMedicionActualRef.current);
                                      if (norm !== inicialNorm) {
                                        confirmarMedicionActual(norm, false);
                                        valorInicialMedicionActualRef.current = norm;
                                      }
                                    }}
                                    style={{
                                      width: '100%',
                                      padding: '8px',
                                      backgroundColor: '#111317',
                                      border: `1px solid ${obtenerColorDePad(padActivo, compActivo.id)}`,
                                      borderRadius: '6px',
                                      color: obtenerColorDePad(padActivo, compActivo.id),
                                      fontWeight: 'bold',
                                      fontSize: '0.95rem',
                                      textAlign: 'center',
                                      outline: 'none'
                                    }}
                                    title="Medición temporal de diagnóstico (guardada localmente, no altera la referencia)"
                                  />
                                </div>
                              </div>
                            )}

                            {!puedeEditarMapa && estadoMedido && (
                              <div style={{ marginTop: '8px', padding: '4px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, color: estadoMedido.color, backgroundColor: estadoMedido.fondo }}>
                                {estadoMedido.texto}
                              </div>
                            )}

                            {activeScale === 'diodo' && !esPadSinMedida(padActivo) && (
                              <MedicionInvertida
                                key={puntoActual}
                                pad={padActivo}
                                activa={puntasInvertidas}
                                onAlternar={alternarPuntasInvertidas}
                                enEstudio={puedeEditarMapa}
                                onCambiarSano={(v) => { guardarSnapshotHistorial(); actualizarPropiedadPad(padActivo.id, 'valorSanoDiodoInv', v); }}
                                onCambiarActual={(v) => { guardarSnapshotHistorial(); actualizarPropiedadPad(padActivo.id, 'valorActualDiodoInv', v); }}
                              />
                            )}

                            {/* Sugerencia Rápida si existe coincidencia en FPC */}
                            {valorFpcDisponible && valorFpcDisponible !== '---' && (
                              <div style={{
                                marginTop: '10px',
                                padding: '6px 8px',
                                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                                border: '1px solid rgba(16, 185, 129, 0.3)',
                                borderRadius: '6px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center'
                              }}>
                                <span style={{ fontSize: '0.68rem', color: '#34d399' }}>
                                   En FPC ({pinFpcCoincidente.nombre}): <strong>{valorFpcDisponible} {cfgEscalaActiva.unidad}</strong>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    guardarSnapshotHistorial();
                                    if (puedeEditarMapa) {
                                      actualizarPropiedadPad(padActivo.id, propSanoActivo, valorFpcDisponible);
                                    } else {
                                      confirmarMedicionActual(valorFpcDisponible, false);
                                    }
                                  }}
                                  style={{
                                    padding: '2px 7px',
                                    backgroundColor: '#10b981',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '4px',
                                    fontSize: '0.65rem',
                                    fontWeight: 'bold',
                                    cursor: 'pointer'
                                  }}
                                  title={puedeEditarMapa ? 'Copiar valor de FPC a Valor Sano permanente' : 'Copiar valor de FPC a Medición Actual'}
                                >
                                  Copiar
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Vista Expandible de Todas las Escalas Secundarias */}
                          {mostrarTodasEscalas && (
                            <div style={{ marginTop: '8px', padding: '10px', backgroundColor: '#0c0f18', borderRadius: '8px', border: '1px solid #161920', animation: 'fadeIn 0.2s' }}>
                              <div style={{ fontSize: '0.68rem', color: '#9ca3af', fontWeight: 'bold', marginBottom: '6px' }}>
                                Otras Escalas Secundarias
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                                {ESCALAS_CONFIG.filter(e => e.id !== activeScale).map(esc => {
                                  const propS = getPropSano(esc.id);
                                  const propA = getPropActual(esc.id);
                                  const vS = padActivo[propS];
                                  const vA = padActivo[propA];

                                  return (
                                    <div key={esc.id} style={{ backgroundColor: '#111317', padding: '6px', borderRadius: '6px', border: '1px solid #27303f' }}>
                                      <div style={{ fontSize: '0.65rem', color: esc.border, fontWeight: 'bold' }}>{esc.label}</div>
                                      {puedeEditarMapa ? (
                                        <input
                                          type="text"
                                          placeholder="---"
                                          value={vS !== undefined && vS !== '---' ? vS : ''}
                                          onChange={(e) => {
                                            guardarSnapshotHistorial();
                                            const raw = e.target.value;
                                            actualizarPropiedadPad(padActivo.id, propS, raw.trim() === '' ? '---' : raw.replace(',', '.'));
                                          }}
                                          style={{ ...styles.smallInput, width: '100%', fontSize: '0.75rem', padding: '2px 4px', margin: '3px 0', textAlign: 'center' }}
                                        />
                                      ) : (
                                        <div style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 'bold', textAlign: 'center', margin: '4px 0' }}>
                                          {vS && vS !== '---' ? vS : '---'}
                                        </div>
                                      )}
                                      {!puedeEditarMapa && (
                                        <div style={{ fontSize: '0.65rem', color: '#9ca3af', textAlign: 'center', marginTop: '2px' }}>
                                          Act: <strong style={{ color: vA && vA !== '---' ? esc.color : '#6b7280' }}>{vA || '---'}</strong>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    </>)}

                  </div>

                </div>
              ) : (
                <div style={{ color: '#9ca3af', fontSize: '0.8rem', textAlign: 'center', marginTop: '40px' }}>
                  <HelpCircle size={32} style={{ color: '#4b5563', margin: '0 auto 10px auto', display: 'block' }} />
                  Haz clic en un componente o pad para ver y editar sus propiedades.
                </div>
              )}
            </div>

            {/* Lista Resumen de Componentes en Orden de Creación (Filtrada por Cara Activa) */}
            <div style={{ marginTop: 'auto', borderTop: '1px solid #1f242d', paddingTop: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <h4 style={{ ...styles.sectionTitle }}>
                  {sectorPlaca === 'Placa Completa'
                    ? `Cara ${caraPlaca} ·  Placa Completa (${componentesVisibles.length})`
                    : `Cara ${caraPlaca} ·  ${sectorPlaca} (${componentesVisibles.length})`}
                  <span style={{ fontSize: '0.65rem', color: '#6b7280', fontWeight: 'normal', marginLeft: '6px' }}>Total Sector: {componentes.length}</span>
                </h4>
                <span style={{ fontSize: '0.65rem', color: '#9ca3af' }}>Orden Creación</span>
              </div>
              <div style={styles.compListContainer}>
                {componentesVisibles.map((c, idx) => (
                  <div
                    key={c.id}
                    onClick={() => { setSelectedCompId(c.id); setSelectedPadId('1'); }}
                    style={{
                      ...styles.compListItem,
                      backgroundColor: selectedCompId === c.id ? '#3b82f6' : '#111317',
                      color: selectedCompId === c.id ? '#fff' : '#d1d5db'
                    }}
                  >
                    <span>#{idx + 1} {c.nombre}</span>
                    <span style={{ fontSize: '0.65rem', opacity: 0.7 }}>{c.tipo}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* BANDEJA RETRÁCTIL DE PINES FPC */}
        <BandejaPinesFPC
          abierto={drawerFpcAbierto}
          onCerrar={() => {
            setDrawerFpcAbierto(false);
            setPinFpcActivoParaVincular(null);
          }}
          conectoresFpc={conectoresFpc}
          fpcSeleccionadoId={fpcSeleccionadoId}
          onCambiarFpcSeleccionado={(id) => setFpcSeleccionadoId(id)}
          componentes={componentes}
          escala={activeScale}
          destinoTransferencia={destinoTransferenciaFpc}
          onCambiarDestinoTransferencia={(dest) => setDestinoTransferenciaFpc(dest)}
          pinFpcActivoParaVincular={pinFpcActivoParaVincular}
          onSeleccionarPinParaVincular={(pin) => {
            setPinFpcActivoParaVincular(pin);
            if (pin && modoMedicionGuiada) {
              setModoMedicionGuiada(false);
            }
          }}
          onAplicarAutoMatch={handleAplicarAutoMatch}
          onHoverPin={(pin) => setHoveredPinFpc(pin)}
          onLeavePin={() => setHoveredPinFpc(null)}
        />

      </div>

      {/* MODAL MODERNO DE ENLACES DE IMAGEN (POSTIMAGES / URL DIRECTA) */}
      {modalUrlConfig.abierto && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(6px)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#111317',
            border: '1.5px solid #1f242d',
            borderRadius: '12px',
            padding: '20px',
            width: '100%',
            maxWidth: '480px',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1f242d', paddingBottom: '10px' }}>
              <span style={{ fontSize: '0.95rem', fontWeight: 'bold', color: '#60a5fa', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Link size={18} /> {modalUrlConfig.tipo === 'placa' ? `URL Imagen: Cara ${caraPlaca} · ${sectorPlaca}` : `URL Esquema: ${sectorPlaca}`}
              </span>
              <button
                onClick={() => setModalUrlConfig({ abierto: false, tipo: 'placa', urlInput: '' })}
                style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '0.75rem', color: '#9ca3af', margin: 0, lineHeight: 1.4 }}>
              Pega el enlace directo de la imagen (ej: <code style={{ color: '#38bdf8' }}>https://i.postimg.cc/...</code>).
              Al usar enlaces directos de <strong>PostImages.org</strong>, no consumes espacio en la base de datos.
            </p>

            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder="https://i.postimg.cc/..."
                value={modalUrlConfig.urlInput}
                onChange={(e) => setModalUrlConfig(prev => ({ ...prev, urlInput: e.target.value }))}
                style={{ ...styles.inputDark, flex: 1, padding: '8px 10px', fontSize: '0.8rem' }}
                autoFocus
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    const text = await navigator.clipboard.readText();
                    if (text) setModalUrlConfig(prev => ({ ...prev, urlInput: text.trim() }));
                  } catch (e) {
                    alert('No se pudo acceder al portapapeles. Pega manualmente con Ctrl + V.');
                  }
                }}
                style={{ ...styles.btn, backgroundColor: '#1f242d', color: '#e5e7eb', whiteSpace: 'nowrap' }}
              >
                <Clipboard size={14} /> Pegar
              </button>
            </div>

            {modalUrlConfig.urlInput && (
              <div style={{ backgroundColor: '#0a0d16', borderRadius: '8px', padding: '8px', textAlign: 'center', border: '1px solid #161920' }}>
                <div style={{ fontSize: '0.65rem', color: '#6b7280', marginBottom: '4px' }}>Previsualización:</div>
                <img
                  src={modalUrlConfig.urlInput}
                  alt="Preview"
                  style={{ maxHeight: '140px', maxWidth: '100%', objectFit: 'contain', borderRadius: '4px' }}
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => setModalUrlConfig({ abierto: false, tipo: 'placa', urlInput: '' })}
                style={{ ...styles.btn, backgroundColor: '#161920', color: '#9ca3af' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={aplicarModalUrl}
                style={{ ...styles.btn, backgroundColor: '#3b82f6', color: '#ffffff' }}
              >
                Aplicar Imagen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL SUBMENÚ: EXPLORADOR DE SECTORES Y CARAS DE LA PLACA */}
      {modalExploradorSectores && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.78)',
          backdropFilter: 'blur(7px)',
          zIndex: 3500,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#111317',
            border: '1px solid #1f242d',
            borderRadius: '14px',
            width: '100%',
            maxWidth: '680px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 60px rgba(0,0,0,0.85)'
          }}>
            {/* Encabezado del Explorador */}
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid #161920',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#090a0c'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FolderOpen size={20} color="#38bdf8" />
                  <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1rem', fontWeight: 'bold' }}>
                    EXPLORADOR DE SECTORES Y CARAS
                  </h3>
                </div>
                <p style={{ margin: '4px 0 0 0', color: '#9ca3af', fontSize: '0.74rem' }}>
                  Modelo: <strong style={{ color: '#38bdf8' }}>{nombreModelo ? nombreModelo.toUpperCase() : 'PLACA ACTIVA'}</strong> · Vista en pantalla: <strong style={{ color: '#38bdf8' }}>Cara {caraPlaca} · {sectorPlaca}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalExploradorSectores(false)}
                style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '6px' }}
                title="Cerrar ventana"
              >
                <X size={20} />
              </button>
            </div>

            {/* Cuerpo del Explorador */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '22px' }}>

              {/* Sección 1: Sectores Disponibles / Guardados en este modelo */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#10b981', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={16} /> SECTORES DISPONIBLES EN ESTE MODELO ({sectoresDisponibles.length})
                  </span>
                  <span style={{ fontSize: '0.7rem', color: '#6b7280' }}>
                    Selecciona una cara para abrirla directamente en el visor
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {sectoresDisponibles.map((sec) => (
                    <div
                      key={sec.nombre}
                      style={{
                        backgroundColor: sec.esActual ? 'rgba(56, 189, 248, 0.08)' : '#161920',
                        border: sec.esActual ? '1px solid #38bdf8' : '1px solid #1f242d',
                        borderRadius: '10px',
                        padding: '12px 16px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        flexWrap: 'wrap'
                      }}
                    >
                      <div style={{ flex: 1, minWidth: '220px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <strong style={{ color: '#ffffff', fontSize: '0.9rem' }}>{sec.nombre}</strong>
                          {sec.esActual && (
                            <span style={{ fontSize: '0.65rem', background: '#38bdf8', color: '#000', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                              ACTIVO EN PANTALLA
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: '10px', fontSize: '0.72rem', color: '#9ca3af', flexWrap: 'wrap' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ color: sec.compsA > 0 ? '#60a5fa' : '#6b7280', fontWeight: 'bold' }}> Cara A:</span>
                            {sec.compsA} SMD {sec.hasImgA ? '·  Foto' : '· ✕ Sin foto'}
                          </span>
                          <span>•</span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ color: sec.compsB > 0 ? '#a78bfa' : '#6b7280', fontWeight: 'bold' }}> Cara B:</span>
                            {sec.compsB} SMD {sec.hasImgB ? '·  Foto' : '· ✕ Sin foto'}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => {
                            cambiarSector(sec.nombre, 'A');
                            setModalExploradorSectores(false);
                          }}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: 'none',
                            background: sec.esActual && caraPlaca === 'A' ? '#2563eb' : '#1f242d',
                            color: '#ffffff',
                            fontSize: '0.74rem',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            boxShadow: sec.esActual && caraPlaca === 'A' ? '0 0 8px rgba(37,99,235,0.5)' : 'none'
                          }}
                          title={`Cargar Cara A del sector "${sec.nombre}"`}
                        >
                           Cara A · {sec.nombre}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            cambiarSector(sec.nombre, 'B');
                            setModalExploradorSectores(false);
                          }}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: 'none',
                            background: sec.esActual && caraPlaca === 'B' ? '#7c3aed' : '#1f242d',
                            color: '#ffffff',
                            fontSize: '0.74rem',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            boxShadow: sec.esActual && caraPlaca === 'B' ? '0 0 8px rgba(124,58,237,0.5)' : 'none'
                          }}
                          title={`Cargar Cara B del sector "${sec.nombre}"`}
                        >
                           Cara B · {sec.nombre}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSectorModalOrigen(sec.nombre);
                            setSectorDestinoInput(sec.nombre === 'Placa Completa' ? 'Backlight / Pantalla LCD' : '');
                            setModalReasignarSector(true);
                          }}
                          style={{
                            padding: '6px 10px',
                            borderRadius: '6px',
                            border: '1px solid #3b82f6',
                            background: 'rgba(59, 130, 246, 0.12)',
                            color: '#60a5fa',
                            fontSize: '0.74rem',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                          title={`Reasignar o renombrar el sector "${sec.nombre}"`}
                        >
                          <Edit3 size={13} /> Reasignar
                        </button>
                        {Object.keys(sectores).length > 1 && (
                          <button
                            type="button"
                            onClick={() => eliminarSector(sec.nombre)}
                            style={{
                              padding: '6px 8px',
                              borderRadius: '6px',
                              border: '1px solid #4b5563',
                              background: 'transparent',
                              color: '#ef4444',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center'
                            }}
                            title="Eliminar este sector"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sección 2: Mapear una Nueva Zona / Sector */}
              <div style={{ borderTop: '1px solid #161920', paddingTop: '16px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <Plus size={16} /> CREAR O MAPEAR OTRO SECTOR DE LA PLACA
                </span>
                <p style={{ margin: '0 0 12px 0', color: '#9ca3af', fontSize: '0.72rem' }}>
                  Selecciona una zona sugerida para mapear un sector con su propia foto de placa y componentes independientes:
                </p>

                {/* Chips de Sectores Sugeridos no mapeados */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px' }}>
                  {SECTORES_PRESET
                    .filter(preset => !sectoresDisponibles.some(d => d.nombre === preset))
                    .map(preset => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          cambiarSector(preset, 'A');
                          setModalExploradorSectores(false);
                        }}
                        style={{
                          background: '#161920',
                          border: '1px dashed #4b5563',
                          color: '#d1d5db',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          fontSize: '0.72rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        + {preset}
                      </button>
                    ))}
                </div>

                {/* Formulario de Sector Personalizado */}
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={nuevoSectorInput}
                    onChange={(e) => setNuevoSectorInput(e.target.value)}
                    placeholder="Escribir nombre de sector personalizado (ej: Subplaca Carga)..."
                    style={{
                      flex: 1,
                      backgroundColor: '#0b0f19',
                      border: '1px solid #1f242d',
                      color: '#ffffff',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      outline: 'none'
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && nuevoSectorInput.trim()) {
                        cambiarSector(nuevoSectorInput.trim(), 'A');
                        setNuevoSectorInput('');
                        setModalExploradorSectores(false);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (nuevoSectorInput.trim()) {
                        cambiarSector(nuevoSectorInput.trim(), 'A');
                        setNuevoSectorInput('');
                        setModalExploradorSectores(false);
                      }
                    }}
                    style={{
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      fontWeight: 'bold',
                      cursor: 'pointer'
                    }}
                  >
                    + Mapear Sector
                  </button>
                </div>
              </div>

            </div>

            {/* Footer del Modal */}
            <div style={{
              padding: '12px 20px',
              borderTop: '1px solid #161920',
              backgroundColor: '#090a0c',
              display: 'flex',
              justifyContent: 'flex-end'
            }}>
              <button
                type="button"
                onClick={() => setModalExploradorSectores(false)}
                style={{
                  padding: '6px 16px',
                  backgroundColor: '#1f242d',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                Cerrar
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL MODERNO PARA REASIGNAR / RENOMBRAR SECTOR */}
      {modalReasignarSector && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.82)',
          backdropFilter: 'blur(8px)',
          zIndex: 4000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#111317',
            border: '1.5px solid #38bdf8',
            borderRadius: '14px',
            width: '100%',
            maxWidth: '520px',
            boxShadow: '0 25px 60px rgba(0,0,0,0.85)',
            overflow: 'hidden'
          }}>
            <div style={{
              padding: '14px 18px',
              borderBottom: '1px solid #161920',
              backgroundColor: '#090a0c',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Edit3 size={18} color="#38bdf8" />
                <h3 style={{ margin: 0, color: '#ffffff', fontSize: '0.95rem', fontWeight: 'bold' }}>
                  REASIGNAR / RENOMBRAR SECTOR
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalReasignarSector(false)}
                style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ background: '#161920', padding: '12px 14px', borderRadius: '8px', border: '1px solid #1f242d', fontSize: '0.78rem', color: '#d1d5db' }}>
                <div>Sector origen a reasignar: <strong style={{ color: '#38bdf8' }}>{sectorModalOrigen || sectorPlaca}</strong></div>
                <div style={{ fontSize: '0.72rem', color: '#9ca3af', marginTop: '4px' }}>
                  Se transferirá la foto de la placa (Cara A y B) y los <strong>{componentes.length}</strong> componentes SMD mapeados a la nueva sección sin perder nada.
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#9ca3af', marginBottom: '8px' }}>
                  Selecciona la sección correcta:
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {[
                    'Backlight / Pantalla LCD',
                    'Área Carga / PMIC',
                    'Área CPU / Memoria UFS',
                    'Área Conectores FPC',
                    'Área RF / Transceiver',
                    'Área Audio / Códec',
                    'Área Cámaras / Sensores',
                    'Wi-Fi & Bluetooth',
                    'Placa Completa'
                  ].map(sec => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSectorDestinoInput(sec)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: sectorDestinoInput === sec ? '1.5px solid #38bdf8' : '1px solid #1f242d',
                        background: sectorDestinoInput === sec ? 'rgba(0, 255, 255, 0.15)' : '#161920',
                        color: sectorDestinoInput === sec ? '#38bdf8' : '#d1d5db',
                        fontSize: '0.72rem',
                        fontWeight: sectorDestinoInput === sec ? 'bold' : 'normal',
                        cursor: 'pointer'
                      }}
                    >
                      {sec === 'Backlight / Pantalla LCD' ? ' ' : ''}
                      {sec === 'Placa Completa' ? ' ' : ''}
                      {sec}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#9ca3af', marginBottom: '6px' }}>
                  O escribe un nombre personalizado:
                </label>
                <input
                  type="text"
                  value={sectorDestinoInput}
                  onChange={(e) => setSectorDestinoInput(e.target.value)}
                  placeholder="Ej: Subplaca Carga, Conector Flex..."
                  style={{
                    width: '100%',
                    backgroundColor: '#0b0f19',
                    border: '1px solid #1f242d',
                    borderRadius: '6px',
                    padding: '8px 12px',
                    color: '#fff',
                    fontSize: '0.8rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && sectorDestinoInput.trim()) {
                      reasignarSector(sectorModalOrigen || sectorPlaca, sectorDestinoInput.trim());
                    }
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setModalReasignarSector(false)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '6px',
                    border: '1px solid #1f242d',
                    background: 'transparent',
                    color: '#9ca3af',
                    fontSize: '0.75rem',
                    cursor: 'pointer'
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!sectorDestinoInput.trim()}
                  onClick={() => reasignarSector(sectorModalOrigen || sectorPlaca, sectorDestinoInput.trim())}
                  style={{
                    padding: '7px 16px',
                    borderRadius: '6px',
                    border: 'none',
                    background: sectorDestinoInput.trim() ? '#2563eb' : '#1f242d',
                    color: '#fff',
                    fontSize: '0.75rem',
                    fontWeight: 'bold',
                    cursor: sectorDestinoInput.trim() ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Check size={14} /> Reasignar Todo a Este Sector
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {avisoSinGuardar && (
        <AvisoSinGuardar
          guardando={guardando}
          onCancelar={() => setAvisoSinGuardar(false)}
          onDescartar={() => onCerrar(true)}
          onGuardar={async () => {
            if (await ejecutarGuardadoManualBoardview()) onCerrar();
            else setAvisoSinGuardar(false);
          }}
        />
      )}

      {esquemaModelo.aviso && (
        <FranjaEsquema
          aviso={esquemaModelo.aviso}
          nota={cambiosPendientes || placaExterna ? 'La placa todavía no está guardada.' : ''}
          onReintentar={esquemaModelo.reintentar}
          onCerrar={esquemaModelo.cerrarAviso}
        />
      )}

      {/* BARRA DE ESTADO INFERIOR (22px, Solo Modo Consulta IDE) */}
      {esModoVista && (() => {
        const totalPads = componentes.reduce((acc, c) => acc + (c.pads?.length || 0), 0);
        const netsSet = new Set();
        componentes.forEach(c => (c.pads || []).forEach(p => { if (esRedPropagable(p.netName)) netsSet.add(normalizarNetName(p.netName)); }));
        return (
          <div style={{
            height: '22px',
            backgroundColor: '#0b0d11',
            borderTop: '1px solid #1f242d',
            padding: '0 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.67rem',
            color: '#6b7280',
            fontFamily: "Consolas, 'JetBrains Mono', monospace",
            flexShrink: 0
          }}>
            <span>
              {modoDimension === '3d'
                ? 'Vista 3D generada desde la placa · arrastra para girar · Shift + arrastrar para mover'
                : `${totalPads.toLocaleString()} pads · ${netsSet.size.toLocaleString()} líneas · ${componentes.length.toLocaleString()} componentes`}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <span>{imgEsquemaUrl || documentoEsquema ? 'Esquema disponible' : 'Sin esquema vinculado'}</span>
              <span ref={statusCoordsRef} style={{ color: '#9ca3af', minWidth: '115px', textAlign: 'right' }}>
                x 0.0 · y 0.0
              </span>
            </div>
          </div>
        );
      })()}

      {/* MODAL DE CONFIGURACIÓN DE COLORES POR TIPO DE LÍNEA */}
      <ModalColoresLineas
        abierto={modalColoresAbierto}
        onCerrar={() => setModalColoresAbierto(false)}
        onGuardar={(cfg) => setThemeColores(cfg)}
      />

      {/* MODAL DE DOCUMENTACIÓN INTERACTIVA Y BUSCADOR DE FUNCIONES (?) */}
      {fotoGuia.ajustando && (
        <ModalFotoGuia
          foto={fotoGuia.guia.foto}
          componentes={piezasCaraGuia}
          contorno={contornoVisto}
          ensamble={ensamble}
          cara={caraPlaca}
          inicial={fotoGuia.guia.ajuste}
          onAplicar={fotoGuia.aplicar}
          onCerrar={fotoGuia.cerrarAjuste}
        />
      )}

      {pdfsPorCargar && puedeEditarMapa && (
        <ModalCargarPlanos
          archivosIniciales={pdfsPorCargar}
          categoriaDe={deducirCategoriaDeNet}
          sector={sectorPlaca}
          piezasActuales={(placaExterna?.respaldo.componentes || componentes).length}
          onUsar={usarPlanos}
          onVer={verPlanos}
          onCerrar={() => setPdfsPorCargar(null)}
        />
      )}

      {modalLineasEsquema && puedeEditarMapa && (
        <ModalLineasEsquema
          componentes={componentes}
          documento={documentoEsquema}
          onDocumento={cambiarDocumentoEsquema}
          categoriaDe={deducirCategoriaDeNet}
          onAsignar={asignarLineasDeEsquema}
          onConfirmar={confirmarPendientes}
          onCerrar={() => setModalLineasEsquema(false)}
        />
      )}

      <ModalAyudaDocs
        abierto={modalAyudaAbierto}
        onCerrar={() => setModalAyudaAbierto(false)}
        modoActual={modoOperacion}
      />
    </div>
  );
}

// --- ESTILOS EN JAVASCRIPT INLINE (Dark High-Tech UI) ---
const styles = {
  container: {
    backgroundColor: '#111317',
    color: '#f3f4f6',
    fontFamily: 'Consolas, monospace, system-ui',
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    width: '100%',
    borderRadius: '12px',
    border: '2px solid #1f242d',
    overflow: 'hidden',
    boxSizing: 'border-box',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.4)'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 15px',
    backgroundColor: '#161920',
    borderBottom: '2px solid #1f242d',
    flexWrap: 'wrap',
    gap: '8px'
  },
  layerBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '6px 15px',
    backgroundColor: '#111317',
    borderBottom: '1.5px solid #161920',
    flexWrap: 'wrap',
    gap: '8px'
  },
  divider: {
    width: '1px',
    height: '22px',
    backgroundColor: '#1f242d',
    alignSelf: 'center'
  },
  btn: {
    padding: '6px 12px',
    borderRadius: '6px',
    border: 'none',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '0.75rem',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    transition: 'all 0.15s ease-in-out',
    userSelect: 'none'
  },
  toolBtn: {
    padding: '5px 10px',
    borderRadius: '6px',
    border: 'none',
    color: '#9ca3af',
    background: 'transparent',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '0.75rem',
    transition: 'all 0.15s'
  },
  toolBtnActive: {
    color: '#38bdf8',
    backgroundColor: '#161920',
    boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.5)'
  },
  selectDark: {
    backgroundColor: '#111317',
    border: '1px solid #1f242d',
    color: 'white',
    borderRadius: '6px',
    padding: '4px 8px',
    fontSize: '0.75rem',
    cursor: 'pointer',
    outline: 'none'
  },
  numInput: {
    backgroundColor: '#111317',
    border: '1px solid #1f242d',
    color: '#38bdf8',
    borderRadius: '6px',
    padding: '4px',
    width: '36px',
    textAlign: 'center',
    fontSize: '0.75rem',
    outline: 'none'
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '0.75rem',
    color: '#d1d5db',
    cursor: 'pointer',
    userSelect: 'none'
  },
  searchInput: {
    backgroundColor: 'transparent',
    border: 'none',
    color: 'white',
    padding: '4px 6px',
    fontSize: '0.75rem',
    outline: 'none',
    width: '150px'
  },
  searchResultsDropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    marginTop: '4px',
    width: '240px',
    backgroundColor: '#161920',
    border: '1.5px solid #1f242d',
    borderRadius: '6px',
    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.6)',
    zIndex: 9999,
    maxHeight: '200px',
    overflowY: 'auto'
  },
  canvasContainer: {
    position: 'relative',
    flex: 1,
    height: '100%',
    minHeight: '500px',
    backgroundColor: '#0a0d16',
    overflow: 'hidden',
    userSelect: 'none'
  },
  imgBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    padding: '3px 7px',
    borderRadius: '4px',
    border: '1px solid #1f242d',
    backgroundColor: '#161920',
    color: '#e5e7eb',
    cursor: 'pointer',
    fontSize: '0.65rem',
    fontWeight: 'bold',
    transition: 'all 0.15s',
    outline: 'none'
  },
  actionSmallBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '3px',
    padding: '3px 6px',
    borderRadius: '4px',
    border: '1px solid #4b5563',
    backgroundColor: '#1f242d',
    color: '#38bdf8',
    cursor: 'pointer',
    fontSize: '0.65rem',
    fontWeight: 'bold',
    transition: 'all 0.15s',
    outline: 'none'
  },
  padSelectorBtn: {
    padding: '2px 8px',
    borderRadius: '4px',
    border: '1px solid #1f242d',
    backgroundColor: '#161920',
    color: '#9ca3af',
    cursor: 'pointer',
    fontSize: '0.65rem',
    fontWeight: 'bold'
  },
  padSelectorBtnActive: {
    backgroundColor: '#3b82f6',
    color: 'white',
    borderColor: '#60a5fa'
  },
  closeFullscreenBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '6px',
    border: '1px solid #1f242d',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    color: '#f87171',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background-color 0.2s',
    outline: 'none'
  },
  zoomControls: {
    position: 'absolute',
    bottom: '15px',
    left: '15px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    zIndex: 10
  },
  zoomBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '6px',
    border: '1px solid #1f242d',
    backgroundColor: 'rgba(31, 41, 55, 0.85)',
    color: '#ffffff',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background-color 0.2s',
    outline: 'none'
  },
  hudContainer: {
    position: 'absolute',
    top: '15px',
    left: '15px',
    padding: '10px 14px',
    borderRadius: '8px',
    backgroundColor: 'rgba(17, 24, 39, 0.9)',
    border: '2px solid #1f242d',
    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.5)',
    zIndex: 10,
    minWidth: '200px',
    pointerEvents: 'none'
  },
  dialMismatchAlert: {
    marginTop: '4px',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    border: '1px solid #f59e0b',
    borderRadius: '4px',
    padding: '2px 6px',
    fontSize: '0.65rem',
    color: '#fef08a',
    pointerEvents: 'auto'
  },
  syncDialBtn: {
    marginLeft: 'auto',
    background: '#f59e0b',
    color: '#000',
    border: 'none',
    borderRadius: '3px',
    padding: '1px 5px',
    fontSize: '0.6rem',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  drawingBanner: {
    position: 'absolute',
    bottom: '15px',
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '8px 16px',
    borderRadius: '20px',
    backgroundColor: '#d97706',
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: '0.8rem',
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.5)',
    zIndex: 10,
    pointerEvents: 'none',
    border: '1px solid #f59e0b',
    display: 'flex',
    alignItems: 'center',
    gap: '10px'
  },
  sidebar: {
    width: '390px',
    minWidth: '390px',
    borderLeft: '2px solid #1f242d',
    backgroundColor: '#161920',
    padding: '12px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    boxSizing: 'border-box'
  },
  sidebarTitle: {
    fontSize: '0.85rem',
    fontWeight: 'bold',
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    margin: 0
  },
  infoCard: {
    backgroundColor: '#111317',
    padding: '10px',
    borderRadius: '8px',
    border: '1.5px solid #1f242d'
  },
  editSection: {
    backgroundColor: '#111317',
    padding: '10px',
    borderRadius: '8px',
    border: '1.5px solid #1f242d',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  sectionTitle: {
    fontSize: '0.8rem',
    fontWeight: 'bold',
    color: '#60a5fa',
    margin: 0
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '3px'
  },
  label: {
    fontSize: '0.7rem',
    color: '#9ca3af',
    fontWeight: 'bold'
  },
  subLabel: {
    fontSize: '0.6rem',
    color: '#6b7280',
    fontWeight: 'bold',
    display: 'block'
  },
  inputDark: {
    backgroundColor: '#161920',
    border: '1px solid #1f242d',
    color: 'white',
    borderRadius: '6px',
    padding: '5px 8px',
    outline: 'none',
    fontSize: '0.75rem',
    width: '100%',
    boxSizing: 'border-box'
  },
  smallInput: {
    backgroundColor: '#161920',
    border: '1px solid #1f242d',
    color: '#10b981',
    borderRadius: '4px',
    padding: '4px',
    width: '100%',
    fontSize: '0.75rem',
    fontWeight: 'bold',
    textAlign: 'center',
    outline: 'none'
  },
  liveRecordBox: {
    backgroundColor: '#161920',
    padding: '8px',
    borderRadius: '6px',
    border: '1px dashed #4b5563'
  },
  gridValoresSanos: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '6px',
    marginTop: '4px'
  },
  registrosContainer: {
    marginTop: '6px',
    borderTop: '1px dashed #1f242d',
    paddingTop: '6px'
  },
  gridRegistros: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    rowGap: '3px',
    fontSize: '0.75rem',
    color: '#9ca3af'
  },
  gestorNetsCard: {
    backgroundColor: '#090a0c',
    border: '1px solid #1f242d',
    borderRadius: '6px',
    padding: '8px',
    marginTop: '4px',
    animation: 'fadeIn 0.2s'
  },
  compListContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
    maxHeight: '160px',
    overflowY: 'auto',
    border: '1px solid #1f242d',
    borderRadius: '6px',
    padding: '4px'
  },
  compListItem: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '5px 8px',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    transition: 'all 0.1s'
  }
};
