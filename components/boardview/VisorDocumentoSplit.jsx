// components/boardview/VisorDocumentoSplit.jsx
// Panel de Documento / Esquemático dividido (Modo Consulta IDE):
// - Abre archivos .pdf (VisorEsquemaPdf) e imágenes locales, 100% en el navegador ($0 Firebase Storage)
// - Al seleccionar una pieza en la placa, el PDF salta al sitio donde aparece
// - Soporta drag & drop de PDFs sobre el panel y revocación limpia de Blob URLs
// - Muestra también la imagen de esquemático vinculada al sector (con zoom +/- y ajustar)
// - Permite copiar en 1 clic el nombre de la red o componente activo
// - Borde izquierdo arrastrable para redimensionar el panel en vista Placa + Esquema

import React, { useState, useRef, useEffect } from 'react';
import {
  FileText, FolderOpen, Image as ImageIcon, X, Copy, Check,
  ZoomIn, ZoomOut, RotateCcw
} from 'lucide-react';
import VisorEsquemaPdf from './VisorEsquemaPdf';

const esImagenLocal = (file) => file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(file.name || '');
const esPdfLocal = (file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');

export default function VisorDocumentoSplit({
  layoutConsulta = 'placa_esquema',
  imgEsquemaUrl = '',
  sectorPlaca = '',
  activeNetName = null,
  selectedCompName = null,
  archivo = null, // File abierto desde el PC; lo guarda el componente padre
  onArchivo,
  onCerrar, // la X solo cierra el panel: el esquema sigue en el modelo
  anchoInspector = 0, // px que ocupa el inspector: la placa y el esquema se reparten el resto
  punto = null, // { comp, pad } elegido en la placa
  piezas = null,
  onPinDePad = null,
  onIndice = null, // textos del PDF, al terminar de abrirlo
  destinoLinea = null, // pads que pueden recibir una línea pulsada en el esquema
  onPonerLinea = null,
  destinoDe = null, // qué pieza o línea de la placa nombra un texto del esquema
  onElegirDestino = null
}) {
  const [urlLocal, setUrlLocal] = useState({ archivo: null, url: '' });
  const [pdfFallido, setPdfFallido] = useState(null); // archivo que el visor propio no pudo abrir
  const [fuenteActiva, setFuenteActiva] = useState('auto'); // 'auto' | 'local' | 'guardada'
  const [arrastrandoArchivo, setArrastrandoArchivo] = useState(false);
  const [copiadoTexto, setCopiadoTexto] = useState('');
  const [zoomImg, setZoomImg] = useState(1);
  const [anchoPorc, setAnchoPorc] = useState(50);
  const fileInputRef = useRef(null);
  const panelRef = useRef(null);

  // Las imágenes, y los PDF que el visor propio no abre (por ejemplo, con contraseña), usan una URL local
  const necesitaUrl = Boolean(archivo && (!esPdfLocal(archivo) || pdfFallido === archivo));
  useEffect(() => {
    if (!necesitaUrl) return undefined;
    const url = URL.createObjectURL(archivo);
    const raf = requestAnimationFrame(() => setUrlLocal({ archivo, url }));
    return () => {
      cancelAnimationFrame(raf);
      URL.revokeObjectURL(url);
    };
  }, [archivo, necesitaUrl]);

  const docLocal = archivo && {
    nombre: archivo.name || 'documento',
    tipo: esPdfLocal(archivo) ? 'pdf' : 'image',
    url: necesitaUrl && urlLocal.archivo === archivo ? urlLocal.url : ''
  };

  const cargarArchivoLocal = (file) => {
    if (!file || (!esPdfLocal(file) && !esImagenLocal(file))) return;
    if (archivo && !window.confirm(`Ya hay un esquema abierto: "${archivo.name || 'esquema del modelo'}".\n\n¿Reemplazarlo por "${file.name}"?`)) return;
    onArchivo(file);
    setFuenteActiva('local');
    setZoomImg(1);
  };

  const copiarTermino = async (texto) => {
    if (!texto) return;
    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoTexto(texto);
      setTimeout(() => setCopiadoTexto(''), 1500);
    } catch {}
  };

  // Arrastre ligero del separador izquierdo en vista Placa + Esquema
  const iniciarResize = (e) => {
    if (layoutConsulta !== 'placa_esquema') return;
    e.preventDefault();
    const padre = panelRef.current?.parentElement;
    if (!padre) return;
    const rectPadre = padre.getBoundingClientRect();
    const startX = e.clientX;
    const startWidthPx = panelRef.current.getBoundingClientRect().width;

    const onMove = (ev) => {
      const deltaX = startX - ev.clientX;
      const nuevoAnchoPx = startWidthPx + deltaX;
      const pct = Math.max(24, Math.min(72, (nuevoAnchoPx / Math.max(300, rectPadre.width - anchoInspector)) * 100));
      setAnchoPorc(Math.round(pct * 10) / 10);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const mostrarLocal = Boolean(docLocal && (fuenteActiva === 'local' || fuenteActiva === 'auto'));
  const mostrarGuardada = Boolean(!mostrarLocal && imgEsquemaUrl);
  const terminoCopiar = activeNetName || selectedCompName || '';

  return (
    <div
      ref={panelRef}
      onDragOver={(e) => { e.preventDefault(); setArrastrandoArchivo(true); }}
      onDragLeave={() => setArrastrandoArchivo(false)}
      onDrop={(e) => {
        e.preventDefault();
        setArrastrandoArchivo(false);
        const f = e.dataTransfer?.files?.[0];
        if (f) cargarArchivoLocal(f);
      }}
      style={{
        position: 'relative',
        flex: layoutConsulta === 'esquema' ? 1 : `0 0 calc((100% - ${anchoInspector}px) * ${anchoPorc / 100})`,
        minWidth: layoutConsulta === 'esquema' ? 0 : '280px',
        height: '100%',
        backgroundColor: '#0b0d11',
        borderLeft: layoutConsulta === 'placa_esquema' ? '1px solid #1f242d' : 'none',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {/* Separador arrastrable izquierdo en vista dividida */}
      {layoutConsulta === 'placa_esquema' && (
        <div
          onMouseDown={iniciarResize}
          title="Arrastra para redimensionar el panel de esquema"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: '5px',
            cursor: 'col-resize',
            zIndex: 20,
            backgroundColor: 'transparent'
          }}
        />
      )}

      {/* Input oculto para cargar PDF o imagen local */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf,image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) cargarArchivoLocal(f);
          e.target.value = '';
        }}
      />

      {/* Cabecera mate estilo IDE */}
      <div
        style={{
          minHeight: '34px',
          padding: '4px 10px',
          borderBottom: '1px solid #1f242d',
          backgroundColor: '#111317',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
          <FileText size={13} color="#93c5fd" />
          <span
            style={{
              fontSize: '0.73rem',
              color: '#e5e7eb',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: '180px'
            }}
            title={mostrarLocal ? docLocal.nombre : (mostrarGuardada ? `Esquemático ${sectorPlaca}` : 'Documento')}
          >
            {mostrarLocal ? docLocal.nombre : 'Documento'}
          </span>

          {/* Conmutador si hay tanto archivo local como imagen vinculada */}
          {docLocal && imgEsquemaUrl && (
            <div style={{ display: 'inline-flex', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '4px', padding: '1px' }}>
              <button
                type="button"
                onClick={() => setFuenteActiva('local')}
                style={{
                  padding: '2px 6px',
                  border: 'none',
                  borderRadius: '3px',
                  backgroundColor: mostrarLocal ? '#1f242d' : 'transparent',
                  color: mostrarLocal ? '#f3f4f6' : '#8b92a5',
                  fontSize: '0.66rem',
                  cursor: 'pointer'
                }}
              >
                Local
              </button>
              <button
                type="button"
                onClick={() => setFuenteActiva('guardada')}
                style={{
                  padding: '2px 6px',
                  border: 'none',
                  borderRadius: '3px',
                  backgroundColor: !mostrarLocal ? '#1f242d' : 'transparent',
                  color: !mostrarLocal ? '#f3f4f6' : '#8b92a5',
                  fontSize: '0.66rem',
                  cursor: 'pointer'
                }}
              >
                Guardada
              </button>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          {/* Copiar red o componente activo para buscar en el PDF con Ctrl+F */}
          {terminoCopiar && (
            <button
              type="button"
              onClick={() => copiarTermino(terminoCopiar)}
              title={`Copiar "${terminoCopiar}"`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px 7px',
                borderRadius: '4px',
                border: '1px solid #2b3240',
                backgroundColor: '#161920',
                color: copiadoTexto === terminoCopiar ? '#34d399' : '#cbd5e1',
                fontFamily: "Consolas, 'JetBrains Mono', monospace",
                fontSize: '0.67rem',
                cursor: 'pointer'
              }}
            >
              {copiadoTexto === terminoCopiar ? <Check size={11} /> : <Copy size={11} />}
              {terminoCopiar.length > 14 ? `${terminoCopiar.slice(0, 13)}…` : terminoCopiar}
            </button>
          )}

          {/* Controles de zoom cuando se muestra imagen */}
          {((mostrarLocal && docLocal?.tipo === 'image') || mostrarGuardada) && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', backgroundColor: '#090a0c', border: '1px solid #1f242d', borderRadius: '4px', padding: '1px 3px' }}>
              <button
                type="button"
                onClick={() => setZoomImg(prev => Math.max(0.4, Number((prev - 0.2).toFixed(1))))}
                title="Alejar imagen"
                style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '2px', display: 'inline-flex' }}
              >
                <ZoomOut size={12} />
              </button>
              <span style={{ fontFamily: "Consolas, 'JetBrains Mono', monospace", fontSize: '0.66rem', color: '#cbd5e1', minWidth: '34px', textAlign: 'center' }}>
                {Math.round(zoomImg * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomImg(prev => Math.min(4, Number((prev + 0.2).toFixed(1))))}
                title="Acercar imagen"
                style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '2px', display: 'inline-flex' }}
              >
                <ZoomIn size={12} />
              </button>
              <button
                type="button"
                onClick={() => setZoomImg(1)}
                title="Restablecer zoom"
                style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '2px', display: 'inline-flex' }}
              >
                <RotateCcw size={11} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Abrir esquemático PDF o imagen desde tu PC"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 8px',
              borderRadius: '4px',
              border: '1px solid #2b3240',
              backgroundColor: '#161920',
              color: '#e5e7eb',
              fontSize: '0.69rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <FolderOpen size={12} /> Abrir PDF
          </button>

          {onCerrar && (
            <button
              type="button"
              onClick={onCerrar}
              title="Cerrar el esquema y ver solo la placa"
              aria-label="Cerrar el esquema y ver solo la placa"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '3px',
                borderRadius: '4px',
                border: '1px solid #1f242d',
                backgroundColor: '#161920',
                color: '#9ca3af',
                cursor: 'pointer'
              }}
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Contenido principal: PDF local, imagen local/guardada o estado vacío */}
      <div
        style={{
          flex: 1,
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'auto',
          backgroundColor: '#0b0d11',
          outline: arrastrandoArchivo ? '2px dashed #3b82f6' : 'none',
          outlineOffset: '-6px'
        }}
      >
        {mostrarLocal && docLocal.tipo === 'pdf' && pdfFallido !== archivo ? (
          <VisorEsquemaPdf archivo={archivo} punto={punto} piezas={piezas} onPinDePad={onPinDePad} onIndice={onIndice} destinoLinea={destinoLinea} onPonerLinea={onPonerLinea} destinoDe={destinoDe} onElegirDestino={onElegirDestino} onFallo={() => setPdfFallido(archivo)} />
        ) : mostrarLocal && !docLocal.url ? null : mostrarLocal && docLocal.tipo === 'pdf' ? (
          <iframe
            src={docLocal.url}
            title={docLocal.nombre}
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              backgroundColor: '#161920'
            }}
          />
        ) : mostrarLocal && docLocal.tipo === 'image' ? (
          <div style={{ padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '100%', minHeight: '100%' }}>
            <img
              src={docLocal.url}
              alt={docLocal.nombre}
              style={{
                maxWidth: zoomImg === 1 ? '100%' : 'none',
                maxHeight: zoomImg === 1 ? '100%' : 'none',
                transform: `scale(${zoomImg})`,
                transformOrigin: 'center center',
                borderRadius: '4px'
              }}
            />
          </div>
        ) : mostrarGuardada ? (
          <div style={{ padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '100%', minHeight: '100%' }}>
            <img
              src={imgEsquemaUrl}
              alt={`Esquemático ${sectorPlaca}`}
              style={{
                maxWidth: zoomImg === 1 ? '100%' : 'none',
                maxHeight: zoomImg === 1 ? '100%' : 'none',
                transform: `scale(${zoomImg})`,
                transformOrigin: 'center center',
                borderRadius: '4px'
              }}
            />
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '24px', maxWidth: '300px' }}>
            <div style={{ display: 'inline-flex', padding: '10px', borderRadius: '8px', backgroundColor: '#111317', border: '1px solid #1f242d', color: '#8b92a5', marginBottom: '10px' }}>
              <FileText size={20} />
            </div>
            <div style={{ color: '#e5e7eb', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
              Visor de Esquemático PDF / Imagen
            </div>
            <div style={{ color: '#8b92a5', fontSize: '0.72rem', lineHeight: 1.45, marginBottom: '12px' }}>
              Abre o arrastra aquí un archivo <strong style={{ color: '#cbd5e1' }}>.pdf</strong> o imagen desde tu PC. El programa lo reduce y lo sube: después se carga solo al abrir este modelo.
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '5px',
                border: '1px solid #2b3240',
                backgroundColor: '#161920',
                color: '#f3f4f6',
                fontSize: '0.73rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <FolderOpen size={13} /> Seleccionar PDF o Imagen
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
