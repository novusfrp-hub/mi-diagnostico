// utils/esquemaPdfLocal.js
// Recuerda el esquema de cada modelo en este navegador (IndexedDB). Nunca se sube a la nube.

const BASE = 'boardview_esquemas';
const TABLA = 'archivos';

function conTabla(modo, accion) {
  return new Promise((resolve, reject) => {
    const abrir = indexedDB.open(BASE, 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore(TABLA);
    abrir.onerror = () => reject(abrir.error);
    abrir.onsuccess = () => {
      const db = abrir.result;
      const tx = db.transaction(TABLA, modo);
      const pedido = accion(tx.objectStore(TABLA));
      tx.oncomplete = () => { db.close(); resolve(pedido.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

export const guardarEsquemaLocal = (modeloId, archivo) => conTabla('readwrite', (t) => t.put(archivo, String(modeloId)));
export const leerEsquemaLocal = (modeloId) => conTabla('readonly', (t) => t.get(String(modeloId)));
export const borrarEsquemaLocal = (modeloId) => conTabla('readwrite', (t) => t.delete(String(modeloId)));
