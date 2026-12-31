// utils/esquemaNube.js
// Guarda en línea el esquema ya reducido de cada modelo, en la misma base de datos que las placas (Firestore).
// No usa Firebase Storage, que exige un plan de pago. Un documento admite 1 MiB: el archivo va en trozos.
//   esquemas/{modeloId}                 -> { lote, partes, bytes, antes, tipo, archivo, modelo, fecha }
//   esquemas/{modeloId}/partes/{lote-n} -> { datos }
// Los trozos se suben antes que la ficha: nadie ve un esquema a medias.

import { Bytes, deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

const TROZO = 900 * 1024;
export const MAXIMO = 15 * 1024 * 1024; // el plan gratuito da 1 GiB para todo

const fichaDe = (id) => doc(db, 'esquemas', String(id));
const parteDe = (id, lote, n) => doc(db, 'esquemas', String(id), 'partes', `${lote}-${n}`);

/** Los esquemas solo se ven con la sesión iniciada. Espera a que Firebase la recupere. */
export async function haySesion() {
  await auth.authStateReady();
  return Boolean(auth.currentUser);
}

/** Avisa cuando se inicia sesión. Devuelve la función que deja de escuchar. */
export const alIniciarSesion = (accion) => auth.onAuthStateChanged((usuario) => { if (usuario) accion(); });

export async function consultarNube(id) {
  const r = await getDoc(fichaDe(id));
  return r.exists() ? r.data() : null;
}

const borrarPartes = async (id, ficha) => {
  for (let n = 0; n < (ficha?.partes || 0); n++) await deleteDoc(parteDe(id, ficha.lote, n));
};

/** `lote` identifica esta versión: si la subida se corta, repetirla con el mismo no deja restos. */
export async function subirANube(id, archivo, { lote, modelo, antes }, onAvance = () => {}) {
  const datos = new Uint8Array(await archivo.arrayBuffer());
  const previa = await consultarNube(id);
  const partes = Math.ceil(datos.length / TROZO);
  for (let n = 0; n < partes; n++) {
    await setDoc(parteDe(id, lote, n), { datos: Bytes.fromUint8Array(datos.subarray(n * TROZO, (n + 1) * TROZO)) });
    onAvance((n + 1) / partes);
  }
  await setDoc(fichaDe(id), { lote, partes, bytes: datos.length, antes, tipo: archivo.type || 'application/pdf', archivo: archivo.name, modelo: modelo || '', fecha: Date.now() });
  if (previa && previa.lote !== lote) await borrarPartes(id, previa).catch((err) => console.warn('Quedaron restos del esquema anterior:', err));
}

export async function bajarDeNube(id, ficha, onAvance = () => {}) {
  let hechas = 0;
  const trozos = await Promise.all(Array.from({ length: ficha.partes }, async (_, n) => {
    const r = await getDoc(parteDe(id, ficha.lote, n));
    onAvance(++hechas / ficha.partes);
    return r.exists() ? r.data().datos.toUint8Array() : new Uint8Array(0);
  }));
  const archivo = new File(trozos, ficha.archivo, { type: ficha.tipo });
  if (archivo.size !== ficha.bytes) throw new Error('El esquema en línea está incompleto.');
  return archivo;
}

export async function borrarDeNube(id) {
  const ficha = await consultarNube(id);
  if (!ficha) return;
  await deleteDoc(fichaDe(id));
  await borrarPartes(id, ficha);
}
