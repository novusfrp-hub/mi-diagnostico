import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { compactarSector, expandirSector } from "../utils/componentesCompactos";
import { storage } from "../firebase";

/**
 * Determina si una URL pertenece a Firebase Storage
 */
export const esUrlFirebaseStorage = (url) => {
  return typeof url === 'string' && url.includes('firebasestorage.googleapis.com');
};

/**
 * Determina si una cadena es una imagen en base64 Data URL
 */
export const esDataUrl = (url) => {
  return typeof url === 'string' && url.startsWith('data:image/');
};

/**
 * Convierte un Data URL (base64) a un objeto Blob
 */
export const dataUrlToBlob = (dataUrl) => {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const partes = dataUrl.split(',');
  if (partes.length < 2) return null;
  
  const mimeMatch = partes[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/webp';
  const byteString = atob(partes[1]);
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  
  return new Blob([ab], { type: mime });
};

const lienzoDe = (img, w, h) => {
  const lienzo = document.createElement('canvas');
  lienzo.width = w;
  lienzo.height = h;
  const ctx = lienzo.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return lienzo;
};

const aWebp = (lienzo, calidad) => {
  const url = lienzo.toDataURL('image/webp', calidad);
  return url.startsWith('data:image/webp') ? url : lienzo.toDataURL('image/jpeg', calidad);
};

/** Bytes de la imagen que hay dentro de un Data URL, sin decodificarla. */
const bytesDe = (dataUrl) => Math.floor(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);

// Del mejor resultado al más ligero. Se usa el primero que cabe: ver los pads pide píxeles, pero por debajo
// de calidad 0.6 las manchas de la compresión tapan más de lo que ayuda el tamaño.
const CALIDADES_FOTO = [0.82, 0.72, 0.62];
const LADOS_FOTO = [1, 0.875, 0.75, 0.625, 0.5];

/**
 * Prepara una foto para la placa o el esquema: la más nítida que cabe en `maxBytes`, con lado mayor hasta `maxDim`.
 *
 * @param {File|Blob} file Archivo de imagen original
 * @returns {Promise<{ blob: Blob, dataUrl: string, width: number, height: number, sizeKB: number }>}
 */
export const optimizarYComprimirImagen = (file, maxDim = 2560, maxBytes = 380 * 1024) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      return reject(new Error('No se proporcionó ningún archivo de imagen.'));
    }

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = async () => {
      const origW = img.naturalWidth || 1024;
      const origH = img.naturalHeight || 1024;
      const k = Math.min(1, maxDim / Math.max(origW, origH));
      let mejor = null;

      const probar = (w, h, calidades) => {
        const lienzo = lienzoDe(img, w, h);
        for (const calidad of calidades) {
          const dataUrl = aWebp(lienzo, calidad);
          mejor = { dataUrl, width: w, height: h };
          if (bytesDe(dataUrl) <= maxBytes) return true;
        }
        return false;
      };

      const listo = LADOS_FOTO.some((lado) => probar(Math.max(1, Math.round(origW * k * lado)), Math.max(1, Math.round(origH * k * lado)), CALIDADES_FOTO));
      if (!listo) probar(mejor.width, mejor.height, [0.5, 0.4, 0.3]);
      URL.revokeObjectURL(objectUrl);

      const blob = dataUrlToBlob(mejor.dataUrl);
      resolve({ blob, ...mejor, sizeKB: Math.round(blob.size / 1024) });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen. Prueba con una foto JPG, PNG o WebP.'));
    };

    img.src = objectUrl;
  });
};

/**
 * Comprime un Data URL (base64) existente para que no supere un presupuesto estricto.
 * La foto conserva su ancho y alto: las piezas se ubican por sus píxeles, y si cambiara de medida
 * quedarían fuera de sitio al volver a abrir la placa. Lo que se pierde es nitidez.
 */
export const comprimirDataUrlDeEmergencia = (dataUrl, maxBytes = 130 * 1024) => {
  return new Promise((resolve) => {
    if (!esDataUrl(dataUrl) || bytesDe(dataUrl) <= maxBytes) return resolve(dataUrl);

    const img = new Image();
    img.onload = () => {
      const { naturalWidth: w, naturalHeight: h } = img;
      let mejor = dataUrl;
      // Primero baja la calidad; si no alcanza, también el detalle (se reduce y se vuelve a ampliar)
      for (const [detalle, calidades] of [[1, [0.7, 0.6, 0.5, 0.4]], [0.75, [0.5, 0.4]], [0.5, [0.45, 0.35]], [0.35, [0.3]], [0.2, [0.3]]]) {
        const fuente = detalle === 1 ? img : lienzoDe(img, Math.max(1, Math.round(w * detalle)), Math.max(1, Math.round(h * detalle)));
        const lienzo = lienzoDe(fuente, w, h);
        for (const calidad of calidades) {
          const prueba = aWebp(lienzo, calidad);
          if (prueba.length < mejor.length) mejor = prueba;
          if (bytesDe(mejor) <= maxBytes) return resolve(mejor);
        }
      }
      resolve(mejor);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
};

// Firestore admite 1 048 576 bytes por documento. Se deja margen para lo que su propio formato agrega.
export const LIMITE_MODELO = 980_000;

const codificador = new TextEncoder();
/** Lo que ocupa un valor en Firestore: texto + 1, número 8, sí/no y vacío 1, y el nombre de cada campo. */
export const pesoFirestore = (valor) => {
  if (typeof valor === 'string') return (esDataUrl(valor) ? valor.length : codificador.encode(valor).length) + 1;
  if (typeof valor === 'number') return 8;
  if (Array.isArray(valor)) return valor.reduce((n, v) => n + pesoFirestore(v), 0);
  if (valor && typeof valor === 'object') {
    return Object.entries(valor).reduce((n, [k, v]) => n + (v === undefined ? 0 : codificador.encode(k).length + 1 + pesoFirestore(v)), 0);
  }
  return 1;
};

const recorrerImagenes = (valor, hacer) => {
  if (esDataUrl(valor)) return hacer(valor);
  if (Array.isArray(valor)) return valor.map((v) => recorrerImagenes(v, hacer));
  if (valor && Object.getPrototypeOf(valor) === Object.prototype) {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, recorrerImagenes(v, hacer)]));
  }
  return valor;
};

/**
 * Hace caber el modelo en `limite` repartiendo el espacio entre todas sus fotos: generales, de sectores y las demás.
 * Las que ya son ligeras no se tocan; las más pesadas bajan hasta un tope común.
 */
export const ajustarFotosAlLimite = async (modelo, limite = LIMITE_MODELO) => {
  const total = pesoFirestore(modelo);
  if (total <= limite) return modelo;

  const veces = new Map(); // la misma foto puede estar en varios sectores
  recorrerImagenes(modelo, (url) => { veces.set(url, (veces.get(url) || 0) + 1); return url; });
  if (veces.size === 0) return modelo;

  let libre = limite - total;
  veces.forEach((n, url) => { libre += url.length * n; });
  // Tope común: las fotos que pesan menos que su parte ceden lo que les sobra a las demás
  let partes = [...veces.values()].reduce((a, n) => a + n, 0);
  let tope = 0;
  for (const [url, n] of [...veces].sort((p, q) => p[0].length - q[0].length)) {
    tope = libre / partes;
    if (url.length > tope) break;
    libre -= url.length * n;
    partes -= n;
  }

  const nuevas = new Map();
  for (const url of veces.keys()) {
    nuevas.set(url, url.length > tope ? await comprimirDataUrlDeEmergencia(url, Math.max(6 * 1024, Math.floor((tope - 40) * 0.75))) : url);
  }
  return recorrerImagenes(modelo, (url) => nuevas.get(url));
};

// Variable en memoria para recordar si Firebase Storage está activo y con permisos
let storageDisponible = null;

/**
 * Envuelve una promesa con un tiempo de espera límite (timeout).
 * Si el servidor o Firebase Storage no responde en 'ms' milisegundos, cancela y rechaza.
 */
export const withTimeout = (promise, ms = 3500, errorMsg = 'Tiempo de espera agotado') => {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(errorMsg));
      }, ms);
      // Limpiar timer si la promesa resuelve antes
      promise.finally(() => clearTimeout(timer));
    })
  ]);
};

/**
 * Sube un Blob o Archivo a Firebase Storage y retorna la URL pública de descarga.
 * Protegido con timeout estricto de 3.5 segundos para evitar cuelgues de red.
 * 
 * @param {Blob|File} archivoOBlob 
 * @param {string} rutaDestino Ruta en el Storage (ej: 'boardview/samsung_a12/placa_cara_a_123.webp')
 * @returns {Promise<string>} URL de descarga pública
 */
export const subirImagenStorage = async (archivoOBlob, rutaDestino) => {
  if (storageDisponible === false) {
    throw new Error('Firebase Storage no disponible temporalmente en este cliente.');
  }
  if (!archivoOBlob) throw new Error('No se proporcionó ningún archivo para subir.');
  if (!rutaDestino) throw new Error('Ruta de almacenamiento no especificada.');

  try {
    const storageRef = ref(storage, rutaDestino);
    const contentType = archivoOBlob.type || 'image/webp';
    
    // Subir con timeout máximo de 3.5 segundos
    await withTimeout(
      uploadBytes(storageRef, archivoOBlob, {
        contentType,
        cacheControl: 'public,max-age=31536000'
      }),
      3500,
      'Firebase Storage no respondió en 3.5s. Verifique reglas y conexión.'
    );

    const downloadUrl = await withTimeout(
      getDownloadURL(storageRef),
      2500,
      'No se pudo obtener la URL de descarga en 2.5s.'
    );
    storageDisponible = true;
    return downloadUrl;
  } catch (error) {
    storageDisponible = false;
    console.warn('Firebase Storage no disponible o con permisos restringidos. Se usará almacenamiento optimizado en Firestore:', error?.message || error);
    throw error;
  }
};

/**
 * Elimina una imagen de Firebase Storage de forma segura.
 * Si la URL no es de Firebase Storage (ej: PostImages, predeterminada, dataURL), no hace nada.
 * 
 * @param {string} urlOPath URL pública o ruta en el Storage
 * @returns {Promise<boolean>} true si se eliminó o no requería eliminación
 */
export const eliminarImagenStorage = async (urlOPath) => {
  if (!urlOPath || typeof urlOPath !== 'string') return true;
  if (!esUrlFirebaseStorage(urlOPath)) return true;

  try {
    const storageRef = ref(storage, urlOPath);
    await deleteObject(storageRef);
    return true;
  } catch (error) {
    // Si el archivo ya no existía (storage/object-not-found), no es un error fatal
    if (error?.code === 'storage/object-not-found') {
      return true;
    }
    console.warn('Advertencia al eliminar archivo de Firebase Storage:', error);
    return false;
  }
};

/**
 * Migra un Data URL (base64) existente a Firebase Storage y retorna la nueva URL.
 * 
 * @param {string} dataUrl String en base64
 * @param {string} rutaDestino Ruta en Storage
 * @returns {Promise<string>} Nueva URL en Storage
 */
export const migrarBase64AStorage = async (dataUrl, rutaDestino) => {
  if (!esDataUrl(dataUrl) || storageDisponible === false) return dataUrl;
  
  const blob = dataUrlToBlob(dataUrl);
  if (!blob) return dataUrl;

  try {
    const url = await subirImagenStorage(blob, rutaDestino);
    return url;
  } catch (error) {
    storageDisponible = false;
    return dataUrl;
  }
};

/**
 * Escanea un objeto de modelo de Hardware DB y migra automáticamente cualquier
 * imagen que esté guardada como base64 (Data URL) hacia Firebase Storage.
 * Retorna una copia limpia del modelo con URLs ligeras de Storage.
 * 
 * @param {object} modelo Objeto completo del modelo (Samsung, Xiaomi, etc.)
 * @returns {Promise<object>} Modelo con imágenes migradas a URLs de Storage
 */
export const sanitizarYMigrarModeloAStorage = async (modelo) => {
  if (!modelo || typeof modelo !== 'object') return modelo;
  
  // 1. Deduplicación Estricta PRIMERO: purgar duplicados que multiplican el peso x3 o x4
  const deduplicado = deduplicarImagenesModelo({ ...modelo });

  // 2. Si cabe en Firestore, se guarda tal cual: así no hay subidas lentas a Storage y el guardado es inmediato
  if (pesoFirestore(deduplicado) <= LIMITE_MODELO) {
    return deduplicado;
  }

  // 3. Si no cabe y Storage está habilitado, intentar migrar
  const modClon = { ...deduplicado };
  const modeloKey = (modClon.marca || 'modelo') + '_' + (modClon.nombre || modClon.id || 'general');
  const sanitizedKey = modeloKey.toLowerCase().replace(/[^a-z0-9_]/g, '_');

  if (storageDisponible !== false) {
    const intentarMigracion = async (dataUrl, ruta) => {
      if (storageDisponible === false || !esDataUrl(dataUrl)) return dataUrl;
      try {
        return await migrarBase64AStorage(dataUrl, ruta);
      } catch (e) {
        return dataUrl;
      }
    };

    if (esDataUrl(modClon.boardviewImagenPlacaCaraA)) {
      modClon.boardviewImagenPlacaCaraA = await intentarMigracion(
        modClon.boardviewImagenPlacaCaraA,
        `boardview/${sanitizedKey}/migrado_cara_a_${Date.now()}.webp`
      );
    }
    if (esDataUrl(modClon.boardviewImagenPlacaCaraB)) {
      modClon.boardviewImagenPlacaCaraB = await intentarMigracion(
        modClon.boardviewImagenPlacaCaraB,
        `boardview/${sanitizedKey}/migrado_cara_b_${Date.now()}.webp`
      );
    }
    if (esDataUrl(modClon.boardviewImagenEsquema)) {
      modClon.boardviewImagenEsquema = await intentarMigracion(
        modClon.boardviewImagenEsquema,
        `boardview/${sanitizedKey}/migrado_esquema_${Date.now()}.webp`
      );
    }
  }

  // 4. Lo que siga sin caber se reparte entre todas las fotos, también las de los sectores
  return ajustarFotosAlLimite(modClon);
};

/**
 * Pasa el modelo por un filtro que elimina campos legacy duplicados que contengan
 * cadenas Base64 idénticas, y evita duplicar fotos idénticas dentro de cada sector.
 */
export const deduplicarImagenesModelo = (modelo) => {
  if (!modelo || typeof modelo !== 'object') return modelo;
  const mod = { ...modelo };

  // Eliminar duplicados legacy en la raíz si ya existen en Cara A
  if (mod.boardviewImagenPlacaCaraA) {
    // También sobra si la foto ya está en su sector: pasa al guardar con otro sector abierto
    const enUnSector = Object.values(mod.boardviewSectores || {}).some((sec) => (
      sec && esDataUrl(sec.imagenCaraA) && sec.imagenCaraA === mod.boardviewImagenPlaca
    ));
    if (mod.boardviewImagenPlaca === mod.boardviewImagenPlacaCaraA || enUnSector) {
      delete mod.boardviewImagenPlaca;
    }
    if (mod.imgPlaca === mod.boardviewImagenPlacaCaraA) {
      delete mod.imgPlaca;
    }
  }

  if (mod.boardviewImagenEsquema && mod.imgEsquema === mod.boardviewImagenEsquema) {
    delete mod.imgEsquema;
  }

  // En sectores: Si un sector tiene exactamente la misma foto que la raíz, marcar como herencia
  if (mod.boardviewSectores && typeof mod.boardviewSectores === 'object') {
    const sectoresDeduplicados = {};
    for (const [secKey, secVal] of Object.entries(mod.boardviewSectores)) {
      if (secVal && typeof secVal === 'object') {
        const clonSec = { ...secVal };
        if (clonSec.imagenCaraA && clonSec.imagenCaraA === mod.boardviewImagenPlacaCaraA && esDataUrl(clonSec.imagenCaraA)) {
          clonSec.imagenCaraA = '__HEREDAR_RAIZ__';
        }
        if (clonSec.imagenCaraB && clonSec.imagenCaraB === mod.boardviewImagenPlacaCaraB && esDataUrl(clonSec.imagenCaraB)) {
          clonSec.imagenCaraB = '__HEREDAR_RAIZ__';
        }
        if (clonSec.imagenEsquema && clonSec.imagenEsquema === mod.boardviewImagenEsquema && esDataUrl(clonSec.imagenEsquema)) {
          clonSec.imagenEsquema = '__HEREDAR_RAIZ__';
        }
        sectoresDeduplicados[secKey] = clonSec;
      } else {
        sectoresDeduplicados[secKey] = secVal;
      }
    }
    mod.boardviewSectores = sectoresDeduplicados;

    // Ahorro de peso Firestore (límite 1MB): si el sector activo ya guarda sus componentes dentro de boardviewSectores,
    // evitar duplicar el mismo arreglo gigante en la raíz boardviewComponentes.
    const sectorActivoKey = mod.boardviewSector || 'Placa Completa';
    if (
      mod.boardviewSectores[sectorActivoKey] &&
      Array.isArray(mod.boardviewSectores[sectorActivoKey].componentes) &&
      Array.isArray(mod.boardviewComponentes)
    ) {
      mod.boardviewComponentes = '__HEREDAR_SECTOR__';
    }

    // Las placas grandes viajan como texto corto; rehidratarImagenesModelo las devuelve a su forma normal
    mod.boardviewSectores = Object.fromEntries(
      Object.entries(mod.boardviewSectores).map(([k, sec]) => [k, compactarSector(sec)])
    );
  }

  return mod;
};

/**
 * Rehidrata en memoria un modelo recién leído de Firestore, restableciendo
 * cualquier campo alias heredado o sectores marcados con '__HEREDAR_RAIZ__'.
 */
export const rehidratarImagenesModelo = (modelo) => {
  if (!modelo || typeof modelo !== 'object') return modelo;
  const mod = { ...modelo };

  const caraAPrincipal = mod.boardviewImagenPlacaCaraA || mod.boardviewImagenPlaca || mod.imgPlaca || '';
  if (!mod.boardviewImagenPlacaCaraA && caraAPrincipal) {
    mod.boardviewImagenPlacaCaraA = caraAPrincipal;
  }
  if (!mod.boardviewImagenPlaca && caraAPrincipal) {
    mod.boardviewImagenPlaca = caraAPrincipal;
  }

  if (mod.boardviewSectores && typeof mod.boardviewSectores === 'object') {
    const sectoresRehidratados = {};
    for (const [secKey, secVal] of Object.entries(mod.boardviewSectores)) {
      if (secVal && typeof secVal === 'object') {
        const clonSec = { ...expandirSector(secVal) };
        if (clonSec.imagenCaraA === '__HEREDAR_RAIZ__') {
          clonSec.imagenCaraA = caraAPrincipal;
        }
        if (clonSec.imagenCaraB === '__HEREDAR_RAIZ__') {
          clonSec.imagenCaraB = mod.boardviewImagenPlacaCaraB || '';
        }
        if (clonSec.imagenEsquema === '__HEREDAR_RAIZ__') {
          clonSec.imagenEsquema = mod.boardviewImagenEsquema || '';
        }
        sectoresRehidratados[secKey] = clonSec;
      } else {
        sectoresRehidratados[secKey] = secVal;
      }
    }
    mod.boardviewSectores = sectoresRehidratados;

    // Rehidratar boardviewComponentes si fue deduplicado en Firestore
    if (mod.boardviewComponentes === '__HEREDAR_SECTOR__' || !Array.isArray(mod.boardviewComponentes)) {
      const sectorActivoKey = mod.boardviewSector || 'Placa Completa';
      const secActivo = mod.boardviewSectores[sectorActivoKey] || Object.values(mod.boardviewSectores)[0];
      mod.boardviewComponentes = Array.isArray(secActivo?.componentes) ? secActivo.componentes : [];
    }
  }

  return mod;
};

/** Respaldo de la placa para este navegador: una foto repetida en la raíz y en los sectores se escribe una sola vez. */
export const armarRespaldoLocal = (mod) => {
  const raiz = { imagenCaraA: mod.boardviewImagenPlacaCaraA, imagenCaraB: mod.boardviewImagenPlacaCaraB, imagenEsquema: mod.boardviewImagenEsquema };
  const sectores = mod.boardviewSectores && Object.fromEntries(Object.entries(mod.boardviewSectores).map(([k, sec]) => [
    k,
    sec && typeof sec === 'object'
      ? { ...sec, ...Object.fromEntries(Object.entries(raiz).filter(([campo, url]) => esDataUrl(url) && sec[campo] === url).map(([campo]) => [campo, '__HEREDAR_RAIZ__'])) }
      : sec
  ]));
  return {
    sectores,
    componentes: mod.boardviewComponentes,
    imagenPlacaCaraA: raiz.imagenCaraA,
    imagenPlacaCaraB: raiz.imagenCaraB,
    imagenEsquema: raiz.imagenEsquema,
    sector: mod.boardviewSector,
    _timestamp: Date.now()
  };
};
