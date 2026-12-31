// hooks/useEsquemaModelo.js
// El esquema de un modelo, sin pasos manuales. Al vincularlo se reduce en segundo plano y se sube; al abrir el modelo
// en cualquier equipo, baja solo. Queda una copia en este navegador para no volver a bajarlo cada vez.

import { useCallback, useEffect, useRef, useState } from 'react';
import { borrarEsquemaLocal, guardarEsquemaLocal, leerEsquemaLocal } from '../utils/esquemaPdfLocal';
import { MAXIMO, alIniciarSesion, bajarDeNube, borrarDeNube, consultarNube, haySesion, subirANube } from '../utils/esquemaNube';

// Junto a cada esquema: { modelo, antes, despues, listo, lote, subido, elegido }
//   lote: versión que tiene este navegador; elegido: lo puso alguien aquí y falta subirlo
const FICHA = '#ficha:';
const leerFicha = (id) => leerEsquemaLocal(FICHA + id).then((f) => f || {});
const anotar = async (id, cambios) => { const f = { ...(await leerFicha(id)), ...cambios }; await guardarEsquemaLocal(FICHA + id, f); return f; };
const esPdf = (a) => a.type === 'application/pdf' || /\.pdf$/i.test(a.name || '');
const mb = (n) => `${(n / 1048576).toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`;
const motivo = (err) => (err.code === 'permission-denied'
  ? 'Firebase no dio permiso. Revisa que tu cuenta esté activa y que las reglas de Firestore incluyan "esquemas".'
  : err.code === 'resource-exhausted' ? 'Se agotó la cuota gratuita de Firebase por hoy.' : 'Revisa tu conexión a internet.');

function reducir(archivo, onAvance) {
  return new Promise((resolve, reject) => {
    const hilo = new Worker(new URL('../utils/pdfReducirTrabajo.js', import.meta.url), { type: 'module' });
    const fin = (accion, valor) => { hilo.terminate(); accion(valor); };
    hilo.onmessage = ({ data }) => {
      if (data.listo) fin(resolve, data.listo);
      else if (data.danado) fin(reject, Object.assign(new Error(data.danado), { danado: true }));
      else if (data.paso) onAvance(data.paso, data.parte); // el lector de PDF también manda mensajes suyos
    };
    hilo.onerror = () => fin(reject, new Error('No se pudo reducir el PDF.'));
    hilo.postMessage(archivo);
  });
}

/** aviso: null | { tipo: 'avance' | 'listo' | 'reintentar' | 'info' | 'error', texto, parte? } */
export default function useEsquemaModelo(clave, modelo, puedeSubir) {
  const [esquema, setEsquema] = useState({ clave: null, archivo: null });
  const [estado, setEstado] = useState({ clave: null, aviso: null });
  const [intento, setIntento] = useState(0);
  const claveRef = useRef(clave);
  const modeloRef = useRef(modelo);
  const vigenteRef = useRef(new Map()); // último archivo de cada modelo en esta visita; null si se quitó
  const enCursoRef = useRef(new Set());
  useEffect(() => { claveRef.current = clave; modeloRef.current = modelo; });

  const avisar = useCallback((id, aviso) => { if (claveRef.current === id) setEstado({ clave: id, aviso }); }, []);
  const mostrar = useCallback((id, archivo) => {
    vigenteRef.current.set(id, archivo);
    if (claveRef.current === id) setEsquema({ clave: id, archivo });
  }, []);

  const bajar = useCallback(async (id, enNube) => {
    const antes = vigenteRef.current.get(id);
    const avance = (parte) => avisar(id, { tipo: 'avance', texto: 'Bajando el esquema', parte });
    avance(0);
    let archivo;
    try {
      archivo = await bajarDeNube(id, enNube, avance);
    } catch (err) {
      // Lo pudieron reemplazar justo ahora desde otro equipo
      const nueva = await consultarNube(id);
      if (!nueva || nueva.lote === enNube.lote) throw err;
      return bajar(id, nueva);
    }
    if (vigenteRef.current.get(id) !== antes) return undefined; // mientras tanto se eligió otro aquí
    mostrar(id, archivo);
    avisar(id, { tipo: 'listo', texto: 'Esquema del modelo cargado.' });
    await guardarEsquemaLocal(id, archivo);
    await guardarEsquemaLocal(FICHA + id, { modelo: enNube.modelo, antes: enNube.antes, despues: archivo.size, listo: true, lote: enNube.lote, subido: true });
    return undefined;
  }, [avisar, mostrar]);

  // Reduce y sube. Si se cierra la página a medias, sigue la próxima vez que se abra el modelo.
  const procesar = useCallback(async (id, archivo) => {
    if (enCursoRef.current.has(archivo)) return;
    enCursoRef.current.add(archivo);
    const vigente = () => vigenteRef.current.get(id) === archivo;
    try {
      let ficha = await leerFicha(id);
      let final = archivo;
      if (!ficha.listo) {
        let r = { archivo, antes: archivo.size, despues: archivo.size };
        if (esPdf(archivo)) {
          avisar(id, { tipo: 'avance', texto: 'Reduciendo el PDF', parte: 0 });
          let ultimo = '';
          r = await reducir(archivo, (texto, parte) => {
            const paso = `${texto}${Math.floor(parte * 20)}`;
            if (paso !== ultimo && vigente()) { ultimo = paso; avisar(id, { tipo: 'avance', texto, parte }); }
          }).catch((err) => { if (err.danado) throw err; console.warn('El esquema se guarda sin reducir:', err); return r; });
        }
        if (!vigente()) return;
        final = r.archivo;
        await guardarEsquemaLocal(id, final);
        ficha = await anotar(id, { listo: true, antes: r.antes, despues: r.despues, lote: crypto.randomUUID().slice(0, 13) });
      }
      const peso = ficha.antes > ficha.despues ? `Esquema reducido de ${mb(ficha.antes)} a ${mb(ficha.despues)}.` : 'Esquema listo.';
      if (!puedeSubir) { avisar(id, { tipo: 'info', texto: `${peso} Queda solo en este navegador: tu cuenta no puede subir esquemas.` }); return; }
      if (final.size > MAXIMO) { avisar(id, { tipo: 'info', texto: `El esquema pesa ${mb(final.size)} aun reducido y el máximo en línea es ${mb(MAXIMO)}. Queda solo en este navegador.` }); return; }
      try {
        if (!await haySesion()) throw Object.assign(new Error('sin sesión'), { code: 'permission-denied' });
        await subirANube(id, final, ficha, (parte) => { if (vigente()) avisar(id, { tipo: 'avance', texto: 'Subiendo el esquema', parte }); });
        if (!vigente()) return;
        await anotar(id, { subido: true, elegido: false });
        avisar(id, { tipo: 'listo', texto: `${peso} Subido: ya se abre desde cualquier equipo.` });
      } catch (err) {
        console.warn('No se pudo subir el esquema:', err);
        if (vigente()) avisar(id, { tipo: 'reintentar', texto: `${peso} No se pudo subir. ${motivo(err)}` });
      }
    } catch (err) {
      console.warn('No se pudo guardar el esquema:', err);
      if (vigente()) avisar(id, { tipo: 'error', texto: err.danado ? `${err.message} No se sube.` : 'El navegador no pudo guardar el esquema. Libera espacio en el disco e inténtalo otra vez.' });
    } finally {
      enCursoRef.current.delete(archivo);
    }
  }, [avisar, puedeSubir]);

  // Al abrir el modelo: primero la copia de este navegador; después se mira si en línea hay otra más nueva
  useEffect(() => {
    if (!clave) return undefined;
    let cancelado = false;
    let dejarDeEscuchar = null;
    (async () => {
      const [local, ficha] = await Promise.all([leerEsquemaLocal(clave), leerFicha(clave)]).catch(() => [null, {}]);
      if (cancelado || enCursoRef.current.has(vigenteRef.current.get(clave))) return;
      if (local) mostrar(clave, local);
      if (local && ficha.elegido) {
        if (puedeSubir || !ficha.listo) procesar(clave, local); // sin permiso de subir ya se avisó la primera vez
        return;
      }
      const inicial = vigenteRef.current.get(clave);
      if (!await haySesion()) {
        if (cancelado) return;
        // La sesión se puede iniciar con el modelo ya abierto
        dejarDeEscuchar = alIniciarSesion(() => setIntento((n) => n + 1));
        if (!local) avisar(clave, { tipo: 'info', texto: 'Inicia sesión para cargar el esquema de este modelo.' });
        return;
      }
      try {
        const enNube = await consultarNube(clave);
        if (cancelado || vigenteRef.current.get(clave) !== inicial) return; // se eligió otro mientras tanto
        if (enNube) { if (!local || ficha.lote !== enNube.lote) await bajar(clave, enNube); return; }
        if (!local) return;
        if (ficha.subido) {
          // Alguien lo quitó del modelo desde otro equipo
          await borrarEsquemaLocal(clave);
          await borrarEsquemaLocal(FICHA + clave);
          if (!cancelado) mostrar(clave, null);
        } else procesar(clave, local); // de antes de que existiera la copia en línea
      } catch (err) {
        console.warn('No se pudo consultar el esquema en línea:', err);
        if (!cancelado && !local) avisar(clave, { tipo: 'reintentar', texto: `No se pudo cargar el esquema. ${motivo(err)}` });
      }
    })();
    return () => { cancelado = true; dejarDeEscuchar?.(); };
  }, [clave, intento, avisar, bajar, mostrar, procesar, puedeSubir]);

  const vincular = useCallback(async (archivo) => {
    if (!clave) { setEsquema({ clave, archivo }); return; }
    if (!archivo) {
      const enTodas = puedeSubir && (await leerFicha(clave).catch(() => ({}))).subido;
      if (enTodas && !window.confirm('Se quitará el esquema de este modelo en todos los equipos.\n\n¿Quitarlo?')) return;
      try {
        if (enTodas) await borrarDeNube(clave);
      } catch (err) {
        console.warn('No se pudo quitar el esquema en línea:', err);
        avisar(clave, { tipo: 'error', texto: `No se pudo quitar el esquema. ${motivo(err)}` });
        return;
      }
      mostrar(clave, null);
      setEstado({ clave, aviso: null });
      await borrarEsquemaLocal(clave).catch(() => {});
      await borrarEsquemaLocal(FICHA + clave).catch(() => {});
      return;
    }
    mostrar(clave, archivo);
    setEstado({ clave, aviso: null });
    try {
      await guardarEsquemaLocal(FICHA + clave, { modelo: modeloRef.current, elegido: true });
      await guardarEsquemaLocal(clave, archivo);
    } catch (err) {
      console.warn('El navegador no pudo guardar una copia del esquema:', err);
    }
    procesar(clave, archivo);
  }, [clave, avisar, mostrar, procesar, puedeSubir]);

  const reintentar = useCallback(() => { setEstado({ clave: null, aviso: null }); setIntento((n) => n + 1); }, []);
  const cerrarAviso = useCallback(() => setEstado({ clave: null, aviso: null }), []);

  return {
    archivo: esquema.clave === clave ? esquema.archivo : null,
    vincular,
    aviso: estado.clave === clave ? estado.aviso : null,
    cerrarAviso,
    reintentar
  };
}
