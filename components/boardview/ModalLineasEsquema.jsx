// components/boardview/ModalLineasEsquema.jsx
// Lee un esquema PDF, muestra a cuántos pads les puede poner su línea y la asigna si el usuario acepta.
// El PDF no sale del navegador.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, FileText, FolderOpen, X } from 'lucide-react';
import { Barra, Boton, EstilosBase, T } from '../ui/piezas';
import { leerRedesDeEsquema } from '../../utils/esquemaRedesLector';
import { aplicarEsquema, cruzarEsquema } from '../../utils/esquemaAPlaca';
import { redesGuardadas } from '../../utils/lineasPieza';

const numero = (n) => n.toLocaleString('es');

function Fila({ valor, texto, ejemplos = [], color = T.valor }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', padding: '6px 0', borderBottom: `1px solid ${T.borde}` }}>
      <span style={{ width: '56px', flexShrink: 0, textAlign: 'right', fontFamily: T.mono, fontSize: '13px', fontWeight: 600, color }}>{numero(valor)}</span>
      <span style={{ minWidth: 0 }}>
        {texto}
        {ejemplos.length > 0 && (
          <span title={ejemplos.join(', ')} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: T.mono, fontSize: '11px', color: T.suave }}>{ejemplos.join(', ')}</span>
        )}
      </span>
    </div>
  );
}

export default function ModalLineasEsquema({ componentes, documento, categoriaDe, onDocumento, onAsignar, onConfirmar, onCerrar }) {
  const [archivo, setArchivo] = useState(documento);
  const [estado, setEstado] = useState({ fase: 'inicio' }); // inicio | leyendo | listo | error
  const raizRef = useRef(null);
  const archivoRef = useRef(null);
  const vivoRef = useRef(true);

  useEffect(() => {
    vivoRef.current = true;
    raizRef.current?.focus();
    return () => { vivoRef.current = false; };
  }, []);

  // Los atajos del visor no deben actuar debajo de esta ventana
  useEffect(() => {
    const tecla = (e) => {
      e.stopImmediatePropagation();
      if (e.key === 'Escape') onCerrar();
      else if (e.ctrlKey && ['s', 'k', 'd', 'f', 'z', 'y'].includes(e.key.toLowerCase())) e.preventDefault();
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [onCerrar]);

  const leer = useCallback(async (pdf) => {
    setEstado({ fase: 'leyendo', pagina: 0, total: 0 });
    try {
      const redes = await leerRedesDeEsquema(pdf, componentes.map((c) => c.nombre), (pagina, total) => {
        if (vivoRef.current) setEstado({ fase: 'leyendo', pagina, total });
      });
      if (!vivoRef.current) return;
      if (redes.size === 0) {
        setEstado({ fase: 'error', texto: 'No se encontraron conexiones de esta placa en el PDF. Se leen los hechos con OrCAD (Xiaomi, Motorola), los de Samsung y los de iPhone, si su texto se puede seleccionar.' });
        return;
      }
      setEstado({ fase: 'listo', redes, ...aplicarEsquema(componentes, redes, categoriaDe) });
      if (pdf !== documento) onDocumento(pdf); // ya se sabe que es el esquema de esta placa
    } catch (err) {
      if (vivoRef.current) setEstado({ fase: 'error', texto: err.message || 'No se pudo leer el esquema.' });
    }
  }, [componentes, documento, categoriaDe, onDocumento]);

  const elegir = (e) => {
    const pdf = e.target.files?.[0];
    e.target.value = '';
    if (!pdf) return;
    setArchivo(pdf);
    leer(pdf);
  };

  const { fase, asignaciones = [], pendientes = [], resumen } = estado;
  // Pendientes de una lectura anterior
  const guardadas = useMemo(() => redesGuardadas(componentes), [componentes]);
  const porConfirmar = useMemo(() => (guardadas.size > 0 ? cruzarEsquema(componentes, guardadas).pendientes.length : 0), [componentes, guardadas]);
  const hayAlgo = fase === 'listo' && asignaciones.length + pendientes.length + resumen.bolas + resumen.conLista.length + resumen.numeradas.length > 0;
  const leyendo = fase === 'leyendo';
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 4700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backgroundColor: 'rgba(0,0,0,0.6)' }}>
      <div
        ref={raizRef}
        className="bv-raiz interactive-handle"
        role="dialog"
        aria-modal="true"
        aria-label="Líneas del esquema"
        tabIndex={-1}
        style={{ display: 'flex', flexDirection: 'column', width: '520px', maxWidth: '100%', maxHeight: '100%', backgroundColor: T.panel, border: `1px solid ${T.borde}`, borderRadius: '8px', overflow: 'hidden', outline: 'none', fontFamily: T.ui, fontSize: '12px', lineHeight: 1.45, color: T.texto }}
      >
        <EstilosBase />
        <Barra>
          <h2 style={{ flex: 1, margin: 0, fontSize: '13px', fontWeight: 600, color: T.valor }}>Líneas del esquema</h2>
          <Boton icono={X} etiqueta="Cerrar (Esc)" onClick={onCerrar} />
        </Barra>

        <div style={{ padding: '12px', overflowY: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <FileText size={14} color={T.icono} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span title={archivo?.name} style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: archivo ? T.valor : T.suave }}>
              {archivo ? archivo.name || 'Esquema de este modelo' : 'Elige el esquema en PDF de esta placa.'}
            </span>
            <Boton icono={FolderOpen} disabled={leyendo} onClick={() => archivoRef.current?.click()}>{archivo ? 'Elegir otro' : 'Elegir PDF'}</Boton>
            <input ref={archivoRef} type="file" accept=".pdf,application/pdf" onChange={elegir} style={{ display: 'none' }} />
          </div>

          <div role="status">
            {leyendo && <span style={{ color: T.suave }}>{estado.total ? `Leyendo página ${estado.pagina} de ${estado.total}...` : 'Abriendo el PDF...'}</span>}
            {fase === 'error' && <span style={{ color: T.aviso }}>{estado.texto}</span>}
            {fase === 'inicio' && porConfirmar > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <span style={{ flex: 1 }}>Quedan {numero(porConfirmar)} piezas de una lectura anterior con pads por confirmar.</span>
                <Boton onClick={() => onConfirmar(guardadas)}>Confirmarlas</Boton>
              </div>
            )}
            {fase === 'inicio' && archivo && <span style={{ color: T.suave }}>Los pads que ya tienen línea no se tocan.</span>}
            {fase === 'listo' && (
              <>
                <Fila valor={asignaciones.length} color={T.ok} texto="pads recibirán su línea" />
                {resumen.bolas > 0 && <Fila valor={resumen.bolas} color={T.ok} texto={`bolas con su línea en ${numero(resumen.chips)} chips que el plano trae sin pads; su posición es aproximada`} />}
                {resumen.numeradas.length > 0 && <Fila valor={resumen.numeradas.length} color={T.ok} texto="piezas usarán en la placa los mismos números de pin del esquema" ejemplos={resumen.numeradas} />}
                {resumen.conLista.length > 0 && <Fila valor={resumen.conLista.length} texto="piezas sin pads en el plano: verás la lista de sus líneas" ejemplos={resumen.conLista} />}
                <Fila valor={resumen.dudosas.length + resumen.parciales} texto="piezas con pads por confirmar con el multímetro: el plano no permite saber qué pad es cada pin" ejemplos={resumen.dudosas} />
                <Fila valor={resumen.distintas.length} texto="piezas que no coinciden entre el plano y el esquema" ejemplos={resumen.distintas} />
                <Fila valor={resumen.sinEsquema.length} texto="piezas que no se encontraron en el esquema" ejemplos={resumen.sinEsquema} />
                <p style={{ margin: '8px 0 0', color: T.suave }}>Solo se asignan los pads seguros; los que ya tenían línea no se tocan.{pendientes.length > 0 ? ' Después se abre un panel que te guía con los que quedan por confirmar.' : ''}</p>
              </>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', height: '40px', padding: '0 12px', flexShrink: 0, borderTop: `1px solid ${T.borde}` }}>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          {fase === 'listo'
            ? (
              <Boton icono={Check} tono="primario" disabled={!hayAlgo} onClick={() => onAsignar(estado)}>
                {asignaciones.length + resumen.bolas > 0 ? `Asignar ${numero(asignaciones.length + resumen.bolas)} pads` : resumen.numeradas.length > 0 ? `Numerar ${numero(resumen.numeradas.length)} piezas` : pendientes.length === 0 ? 'Asignar' : `Confirmar ${numero(pendientes.length)} piezas`}
              </Boton>
            )
            : <Boton tono="primario" disabled={!archivo || leyendo} onClick={() => leer(archivo)}>Leer esquema</Boton>}
        </div>
      </div>
    </div>
  );
}
