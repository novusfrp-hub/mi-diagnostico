// components/boardview/ModalCargarPlanos.jsx
// Crea la placa desde los PDF de un equipo en un solo paso: plano y esquema juntos, con una sola revisión.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Check, Eye, FileText, Plus, X } from 'lucide-react';
import { Barra, Boton, EstilosBase, Etiqueta, T } from '../ui/piezas';
import { armarPartes, coincidencia, leerLineas, reconocerPdf, repartirPapeles, voltearPrincipal } from '../../utils/cargarPlanos';
import { reflejar } from '../../utils/ensamblePlacas';
import { sinLinea } from '../../utils/lineasPieza';

const numero = (n) => n.toLocaleString('es');
const padsConLinea = (componentes) => componentes.reduce((n, c) => n + c.pads.filter((p) => !sinLinea(p) && p.netName !== 'NC').length, 0);
const cuantos = (n, uno, varios) => `${numero(n)} ${n === 1 ? uno : varios}`;

/** Silueta de una cara, para comprobar de un vistazo que es la correcta. */
function MiniCara({ placa, cara, titulo, alto = 132 }) {
  const piezas = placa.componentes.filter((c) => (c.cara || 'A') === cara);
  const eje = placa.ensamble?.ejeB;
  const borde = cara === 'B' && eje ? reflejar(placa.outline, eje) : placa.outline;
  const puntos = [...borde, ...piezas.flatMap((c) => [{ x: c.x, y: c.y }, { x: c.x + c.w, y: c.y + c.h }])];
  if (piezas.length === 0) return null;
  const xs = puntos.map((p) => p.x);
  const ys = puntos.map((p) => p.y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - x, Math.max(...ys) - y];
  const m = Math.max(w, h) * 0.02;
  return (
    <figure style={{ flex: '1 1 0', minWidth: 0, margin: 0 }}>
      <svg role="img" aria-label={titulo} viewBox={`${x - m} ${y - m} ${w + 2 * m} ${h + 2 * m}`} style={{ display: 'block', width: '100%', height: `${alto}px`, backgroundColor: T.fondo, border: `1px solid ${T.borde}`, borderRadius: '6px' }}>
        {borde.length > 2 && <path d={`M${borde.map((p) => `${p.x} ${p.y}`).join('L')}Z`} fill={T.control} stroke={T.icono} vectorEffect="non-scaling-stroke" />}
        <path d={piezas.map((c) => `M${c.x} ${c.y}h${c.w}v${c.h}h${-c.w}Z`).join('')} fill={T.boton} />
      </svg>
      <figcaption style={{ marginTop: '4px', fontSize: '11px', color: T.suave }}>{titulo}</figcaption>
    </figure>
  );
}

function Fila({ valor, children, color = T.valor, ejemplos = [] }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', padding: '4px 0' }}>
      <span style={{ width: '48px', flexShrink: 0, textAlign: 'right', fontFamily: T.mono, fontSize: '13px', fontWeight: 600, color }}>{numero(valor)}</span>
      <span title={ejemplos.join(', ') || undefined} style={{ minWidth: 0 }}>{children}</span>
    </div>
  );
}

export default function ModalCargarPlanos({ archivosIniciales, categoriaDe, sector, piezasActuales, componentes, onUsar, onVer, onSoloEsquema, onCerrar }) {
  const [archivos, setArchivos] = useState(archivosIniciales);
  const [leido, setLeido] = useState(null); // { lista, plano, esquema, redes, errorLineas } de `archivos`
  const [avance, setAvance] = useState('');
  const [volteada, setVolteada] = useState(false);
  const [encima, setEncima] = useState(false);
  const raizRef = useRef(null);
  const entradaRef = useRef(null);
  const reconocidosRef = useRef(new Map()); // no se vuelve a leer un PDF que ya se reconoció

  useEffect(() => { raizRef.current?.focus(); }, []);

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

  useEffect(() => {
    let vivo = true;
    const avisar = (texto) => { if (vivo) setAvance(texto); };
    (async () => {
      const lista = [];
      for (const archivo of archivos) {
        if (!reconocidosRef.current.has(archivo)) {
          const r = await reconocerPdf(archivo, (n, total) => avisar(`Reconociendo ${archivo.name}: página ${n} de ${total}...`));
          reconocidosRef.current.set(archivo, r);
        }
        if (!vivo) return;
        lista.push(reconocidosRef.current.get(archivo));
      }
      const { plano, esquema } = repartirPapeles(lista);
      let redes = null;
      let errorLineas = null;
      if (plano && esquema) {
        try {
          redes = await leerLineas(esquema.archivo, plano.planos, (n, total) => avisar(`Leyendo las líneas del esquema: página ${n} de ${total}...`));
        } catch (err) {
          errorLineas = err.message || 'No se pudieron leer las líneas del esquema.';
        }
      }
      if (vivo) setLeido({ archivos, lista, plano, esquema, redes, errorLineas });
    })();
    return () => { vivo = false; };
  }, [archivos]);

  const listo = leido?.archivos === archivos ? leido : null;
  const armado = useMemo(() => {
    if (!listo?.plano) return null;
    const { planos } = listo.plano;
    const conLineas = armarPartes(planos, { redes: listo.redes, categoriaDe });
    const coinciden = listo.redes?.size > 0 ? coincidencia(conLineas.resumen) : 1;
    // El esquema de otro equipo acierta por casualidad en unas pocas piezas: no se usa ninguna
    return coinciden < 0.5 ? { ...armarPartes(planos, { categoriaDe }), ajeno: true, coinciden } : { ...conLineas, ajeno: false };
  }, [listo, categoriaDe]);
  const partes = useMemo(() => (armado && volteada ? voltearPrincipal(armado.partes) : armado?.partes), [armado, volteada]);

  const sumar = useCallback((nuevos) => {
    const pdfs = [...nuevos].filter((f) => /\.pdf$/i.test(f.name));
    if (pdfs.length === 0) return;
    setArchivos((prev) => [...prev, ...pdfs.filter((f) => !prev.some((p) => p.name === f.name && p.size === f.size))]);
  }, []);

  const principal = partes?.[0];
  const unidas = principal ? partes.filter((p) => p.sobre === principal.id) : []; // placa superior o subplaca
  const sueltas = partes ? partes.filter((p) => p !== principal && !unidas.includes(p)) : [];
  const { resumen, ajeno, coinciden } = armado || {};
  const dosCaras = principal?.placa.componentes.some((c) => c.cara === 'B') && principal.placa.componentes.some((c) => c.cara !== 'B');
  const etiquetaDe = (l) => {
    if (l.papel === 'error') return ['aviso', 'No se pudo leer'];
    if (l === listo.plano) return ['ok', l === listo.esquema && listo.redes?.size > 0 && !ajeno ? 'Plano y esquema' : 'Plano'];
    if (l === listo.esquema) return ajeno ? ['aviso', 'No se usa'] : ['ok', 'Esquema'];
    return ['aviso', 'No se usa'];
  };
  // Con una placa ya abierta, el PDF puede servir solo de esquema. Se propone si esa placa sabe más que el plano.
  const documentoSolo = componentes.length === 0 ? null : listo ? (listo.esquema || listo.plano)?.archivo : archivos.length === 1 ? archivos[0] : null;
  const lineasActuales = useMemo(() => padsConLinea(componentes), [componentes]);
  const lineasNuevas = useMemo(() => (principal ? padsConLinea(principal.placa.componentes) : 0), [principal]);
  const mejorSolo = Boolean(documentoSolo) && lineasActuales > lineasNuevas;
  const entregar = (accion) => accion({
    nombre: listo.plano.archivo.name,
    plano: listo.plano,
    partes,
    redes: listo.redes?.size && !ajeno ? listo.redes : null,
    documento: ((!ajeno && listo.esquema) || listo.plano).archivo
  });

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 4700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backgroundColor: 'rgba(0,0,0,0.6)' }}>
      <div
        ref={raizRef}
        className="bv-raiz interactive-handle"
        role="dialog"
        aria-modal="true"
        aria-label="Crear la placa desde sus PDF"
        tabIndex={-1}
        onDragOver={(e) => { e.preventDefault(); setEncima(true); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setEncima(false); }}
        onDrop={(e) => { e.preventDefault(); setEncima(false); sumar(e.dataTransfer.files); }}
        style={{ display: 'flex', flexDirection: 'column', width: '600px', maxWidth: '100%', maxHeight: '100%', backgroundColor: T.panel, border: `1px solid ${encima ? T.activoBorde : T.borde}`, borderRadius: '8px', overflow: 'hidden', outline: 'none', fontFamily: T.ui, fontSize: '12px', lineHeight: 1.45, color: T.texto }}
      >
        <EstilosBase />
        <Barra>
          <h2 style={{ flex: 1, margin: 0, fontSize: '13px', fontWeight: 600, color: T.valor }}>Crear la placa desde sus PDF</h2>
          <Boton icono={X} etiqueta="Cerrar (Esc)" onClick={onCerrar} />
        </Barra>

        <div style={{ padding: '12px', overflowY: 'auto' }}>
          {archivos.map((archivo) => {
            const l = listo?.lista.find((x) => x.archivo === archivo);
            const [tono, texto] = l ? etiquetaDe(l) : [];
            return (
              <div key={`${archivo.name}-${archivo.size}`} style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '32px', borderBottom: `1px solid ${T.borde}` }}>
                <FileText size={14} color={T.icono} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span title={archivo.name} style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{archivo.name}</span>
                {l?.papel === 'error' && <span title={l.texto} style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: T.suave }}>{l.texto}</span>}
                {texto && <Etiqueta tono={tono}>{texto}</Etiqueta>}
                <Boton icono={X} etiqueta={`Quitar ${archivo.name}`} onClick={() => setArchivos((prev) => prev.filter((f) => f !== archivo))} />
              </div>
            );
          })}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
            <Boton icono={Plus} onClick={() => entradaRef.current?.click()}>Agregar PDF</Boton>
            <span style={{ color: T.suave }}>O arrástralo aquí.</span>
            <input ref={entradaRef} type="file" multiple accept=".pdf,application/pdf" style={{ display: 'none' }} onChange={(e) => { sumar(e.target.files); e.target.value = ''; }} />
          </div>

          <div role="status" style={{ marginTop: '12px' }}>
            {!listo && <span style={{ color: T.suave }}>{avance || 'Abriendo los PDF...'}</span>}
            {listo && !listo.plano && (
              <span style={{ color: T.aviso }}>
                {listo.esquema && componentes.length > 0
                  ? 'Este PDF no trae el plano. Para usarlo con la placa que ya tienes abierta, pulsa "Usar solo como esquema".'
                  : listo.esquema
                  ? 'Falta el plano: el PDF que muestra las piezas en su sitio. Si la placa ya está creada, ábrela antes en su sector.'
                  : 'Agrega el plano de la placa y, si lo tienes, su esquema.'}
              </span>
            )}
            {principal && (
              <>
                {[principal, ...unidas].map((parte) => (
                  <div key={parte.id} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                    {['A', 'B'].map((cara, i) => (
                      <MiniCara
                        key={cara}
                        placa={parte.placa}
                        cara={cara}
                        alto={parte === principal ? 132 : 84}
                        titulo={`${parte === principal ? '' : `${parte.titulo.split(' ·')[0]} · `}Cara ${cara} · pág. ${parte.paginas[i]} · ${cuantos(parte.placa.componentes.filter((c) => (c.cara || 'A') === cara).length, 'pieza', 'piezas')}`}
                      />
                    ))}
                  </div>
                ))}
                {dosCaras && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <Boton icono={ArrowLeftRight} onClick={() => setVolteada((v) => !v)}>Intercambiar caras</Boton>
                    <span style={{ color: T.suave }}>La Cara A es la que miras primero al abrir el equipo.</span>
                  </div>
                )}
                {resumen.pads > 0 && <Fila valor={resumen.pads} color={T.ok}>pads recibirán su línea del esquema</Fila>}
                {resumen.bolas > 0 && <Fila valor={resumen.bolas} color={T.ok}>bolas con su línea en {cuantos(resumen.chips, 'chip', 'chips')}; su posición es aproximada</Fila>}
                {resumen.conLista.length > 0 && <Fila valor={resumen.conLista.length} ejemplos={resumen.conLista}>piezas sin pads en el plano: verás la lista de sus líneas</Fila>}
                {resumen.pendientes > 0 && <Fila valor={resumen.pendientes}>piezas por confirmar después con el multímetro</Fila>}
                {resumen.pads > 0 && resumen.distintas.length + resumen.sinEsquema.length > 0 && (
                  <Fila valor={resumen.distintas.length + resumen.sinEsquema.length} ejemplos={[...resumen.distintas, ...resumen.sinEsquema]}>piezas que no coinciden con el esquema o no están en él; quedan sin línea</Fila>
                )}
                {!listo.esquema && <p style={{ margin: '8px 0 0', color: T.suave }}>{'Sin esquema, los pads quedan sin línea. Puedes agregarlo ahora o después con "Líneas del esquema".'}</p>}
                {listo.esquema === listo.plano && listo.redes?.size === 0 && <p style={{ margin: '8px 0 0', color: T.suave }}>En las demás páginas de este PDF no se encontraron líneas que se puedan leer. Si tienes el esquema en otro archivo, agrégalo.</p>}
                {listo.esquema && listo.esquema !== listo.plano && listo.redes?.size === 0 && <p style={{ margin: '8px 0 0', color: T.aviso }}>De este esquema todavía no se pueden leer las líneas: solo de los hechos con OrCAD (Xiaomi, Motorola), Samsung e iPhone. Queda vinculado para consultarlo desde cada pieza.</p>}
                {listo.errorLineas && <p style={{ margin: '8px 0 0', color: T.aviso }}>{listo.errorLineas}</p>}
                {ajeno && listo.esquema === listo.plano && <p style={{ margin: '8px 0 0', color: T.aviso }}>El esquema de este PDF está dibujado de una forma que todavía no se lee bien, así que los pads quedan sin línea. Puedes consultarlo desde cada pieza.</p>}
                {ajeno && listo.esquema !== listo.plano && <p style={{ margin: '8px 0 0', color: T.aviso }}>El esquema parece de otro equipo: solo coincide el {Math.round(coinciden * 100)} % de las piezas. No se usará.</p>}
                {principal.placa.sinContorno && <p style={{ margin: '8px 0 0', color: T.suave }}>{'El plano no trae el borde de la placa: se pone un rectángulo. Calca el real después con "Contorno PCB".'}</p>}
                {sueltas.length > 0 && <p style={{ margin: '8px 0 0', color: T.aviso }}>{sueltas.map((p) => p.titulo).join(', ')}: no {sueltas.length === 1 ? 'encaja' : 'encajan'} con esta placa y no se {sueltas.length === 1 ? 'guardará' : 'guardarán'}{'. Para verlas, pulsa "Solo ver".'}</p>}
                {mejorSolo && <p style={{ margin: '8px 0 0', color: T.ok }}>La placa que tienes abierta es más completa: {numero(lineasActuales)} pads con línea; la de este PDF tendría {numero(lineasNuevas)}. Conviene usar el PDF solo como esquema.</p>}
                {piezasActuales > 0 && <p style={{ margin: '8px 0 0', color: T.aviso }}>El sector {sector} ya tiene {cuantos(piezasActuales, 'pieza', 'piezas')}: al usar esta placa se reemplazan.</p>}
              </>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', height: '40px', padding: '0 12px', flexShrink: 0, borderTop: `1px solid ${T.borde}` }}>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton icono={Eye} disabled={!principal} etiqueta="Abrirla como vista temporal, sin tocar el modelo" onClick={() => entregar(onVer)}>Solo ver</Boton>
          <Boton icono={Check} tono={mejorSolo ? undefined : 'primario'} disabled={!principal} onClick={() => entregar(onUsar)}>{piezasActuales > 0 ? 'Reemplazar la placa' : 'Usar en este modelo'}</Boton>
          {componentes.length > 0 && <Boton icono={FileText} tono={mejorSolo ? 'primario' : undefined} disabled={!documentoSolo} etiqueta="Ver este PDF junto a la placa abierta, sin cambiarla" onClick={() => onSoloEsquema(documentoSolo)}>Usar solo como esquema</Boton>}
        </div>
      </div>
    </div>
  );
}
