// utils/boardviewRouteRepair.js
// Utilidades puras para integridad topológica de rutasRedes:
// 1. Limpieza de claves huérfanas y auto-puente (A—B—C -> A—C) al eliminar pads/componentes.
// 2. Migración exacta de aristas y codos al fusionar 2 pads sueltos en 1 componente SMD.
// 3. Auto-conexión al pad más cercano cuando se asigna una red en modo 'manual' a un pad nuevo.

import { normalizarConfigRutaNet, crearEdgeKey } from '../components/BoardviewRatsnest';
import { normalizarNetName, esRedPropagable } from './boardviewNetUtils';

function extraerExtremosEdgeKey(edgeKey) {
  if (typeof edgeKey !== 'string') return null;
  // padKey tiene formato "${compId}__${padId}" y edgeKey "${padKeyA}__${padKeyB}".
  // Como compId puede contener "_" pero no "__", dividimos por "__".
  const parts = edgeKey.split('__');
  if (parts.length === 4) {
    return [`${parts[0]}__${parts[1]}`, `${parts[2]}__${parts[3]}`];
  }
  if (parts.length === 2) {
    return [parts[0], parts[1]];
  }
  return null;
}

/**
 * Limpia aristas/nodos huérfanos tras eliminar uno o varios padKeys y,
 * en modo 'manual', aplica auto-puente si un pad eliminado tenía exactamente 2 vecinos.
 */
export function repararRutasTrasEliminarPads(rutasRedes = {}, padKeysEliminadosSet) {
  if (!rutasRedes || typeof rutasRedes !== 'object' || !padKeysEliminadosSet || padKeysEliminadosSet.size === 0) {
    return rutasRedes || {};
  }

  const resultado = {};

  Object.entries(rutasRedes).forEach(([netKey, rawConfig]) => {
    const cfg = normalizarConfigRutaNet(rawConfig);

    // 1. Filtrar nodos manuales cuya arista referencie algún pad eliminado
    const nuevosNodos = {};
    Object.entries(cfg.nodos || {}).forEach(([edgeKey, pts]) => {
      const par = extraerExtremosEdgeKey(edgeKey);
      if (!par) {
        nuevosNodos[edgeKey] = pts;
        return;
      }
      if (!padKeysEliminadosSet.has(par[0]) && !padKeysEliminadosSet.has(par[1])) {
        nuevosNodos[edgeKey] = pts;
      }
    });

    // 2. Si es modo manual, limpiar aristas y auto-puentear nodos intermedios (grado 2)
    let nuevasAristas = cfg.aristas;
    if (cfg.modo === 'manual' && Array.isArray(cfg.aristas)) {
      let lista = [...cfg.aristas];

      padKeysEliminadosSet.forEach((padKeyElim) => {
        const vecinos = [];
        const restantes = [];
        lista.forEach((ek) => {
          const par = extraerExtremosEdgeKey(ek);
          if (!par) return;
          if (par[0] === padKeyElim) {
            if (!padKeysEliminadosSet.has(par[1])) vecinos.push(par[1]);
          } else if (par[1] === padKeyElim) {
            if (!padKeysEliminadosSet.has(par[0])) vecinos.push(par[0]);
          } else {
            restantes.push(ek);
          }
        });

        // Auto-puente: si tenía exactamente 2 vecinos válidos, unirlos para no cortar la línea
        if (vecinos.length === 2 && vecinos[0] !== vecinos[1]) {
          const puenteKey = crearEdgeKey(vecinos[0], vecinos[1]);
          if (!restantes.includes(puenteKey)) {
            restantes.push(puenteKey);
          }
        }
        lista = restantes;
      });

      nuevasAristas = lista;
    }

    const tieneNodos = Object.keys(nuevosNodos).length > 0;
    const tieneAristas = Array.isArray(nuevasAristas) && nuevasAristas.length > 0;

    if (cfg.modo === 'manual') {
      if (tieneAristas || tieneNodos || cfg.sentido === -1) {
        resultado[netKey] = {
          _modo: 'manual',
          _aristas: nuevasAristas || [],
          _nodos: nuevosNodos,
          _sentido: cfg.sentido
        };
      }
    } else if (tieneNodos || cfg.modo !== 'secuencial' || cfg.sentido === -1) {
      resultado[netKey] = {
        _modo: cfg.modo,
        _aristas: nuevasAristas,
        _nodos: nuevosNodos,
        _sentido: cfg.sentido
      };
    }
  });

  return resultado;
}

/**
 * Migra las claves padKey dentro de rutasRedes al fusionar 2 pads sueltos en 1 componente SMD,
 * conservando todas las conexiones y codos manuales sin perder la pista.
 */
export function migrarRutasPorReemplazoPadKeys(rutasRedes = {}, mapaReemplazo = {}) {
  if (!rutasRedes || typeof rutasRedes !== 'object' || !mapaReemplazo || Object.keys(mapaReemplazo).length === 0) {
    return rutasRedes || {};
  }

  const resultado = {};

  Object.entries(rutasRedes).forEach(([netKey, rawConfig]) => {
    const cfg = normalizarConfigRutaNet(rawConfig);

    // 1. Migrar nodos (invirtiendo orden de vértices si cambia el orden canónico A < B)
    const nuevosNodos = {};
    Object.entries(cfg.nodos || {}).forEach(([edgeKey, pts]) => {
      const par = extraerExtremosEdgeKey(edgeKey);
      if (!par) {
        nuevosNodos[edgeKey] = pts;
        return;
      }
      const [oldA, oldB] = par;
      const newA = mapaReemplazo[oldA] || oldA;
      const newB = mapaReemplazo[oldB] || oldB;
      if (newA === newB) return;

      const nuevaKey = crearEdgeKey(newA, newB);
      const invertido = (oldA < oldB) !== (newA < newB);
      nuevosNodos[nuevaKey] = (invertido && Array.isArray(pts)) ? [...pts].reverse() : pts;
    });

    // 2. Migrar aristas en modo manual
    let nuevasAristas = cfg.aristas;
    if (Array.isArray(cfg.aristas)) {
      const setAristas = new Set();
      cfg.aristas.forEach((ek) => {
        const par = extraerExtremosEdgeKey(ek);
        if (!par) return;
        const newA = mapaReemplazo[par[0]] || par[0];
        const newB = mapaReemplazo[par[1]] || par[1];
        if (newA === newB) return;
        setAristas.add(crearEdgeKey(newA, newB));
      });
      nuevasAristas = Array.from(setAristas);
    }

    resultado[netKey] = {
      _modo: cfg.modo,
      _aristas: nuevasAristas,
      _nodos: nuevosNodos,
      _sentido: cfg.sentido
    };
  });

  return resultado;
}

/**
 * Opción A: Cuando se asigna una red en modo 'manual' a un pad nuevo (o recién reconectado),
 * lo enlaza automáticamente al pad más cercano de esa misma red en la misma cara si aún no tiene arista.
 */
export function autoConectarPadEnRedManual(rutasRedes = {}, componentes = [], compObjetivo, padObjetivo, nuevoNetName) {
  if (!compObjetivo || !padObjetivo || !esRedPropagable(nuevoNetName)) return rutasRedes;
  const cara = compObjetivo.cara === 'B' ? 'B' : 'A';
  const netNorm = normalizarNetName(nuevoNetName);
  const netKey = `${cara}__${netNorm}`;
  const rawConfig = rutasRedes?.[netKey];
  if (!rawConfig) return rutasRedes;

  const cfg = normalizarConfigRutaNet(rawConfig);
  if (cfg.modo !== 'manual' || !Array.isArray(cfg.aristas)) return rutasRedes;

  const nuevoPadKey = `${compObjetivo.id}__${padObjetivo.id}`;
  // Si ya participa en alguna arista de esta red, no duplicar conexión
  const yaConectado = cfg.aristas.some((ek) => {
    const par = extraerExtremosEdgeKey(ek);
    return par && (par[0] === nuevoPadKey || par[1] === nuevoPadKey);
  });
  if (yaConectado) return rutasRedes;

  const nx = compObjetivo.x + padObjetivo.x_rel + padObjetivo.w / 2;
  const ny = compObjetivo.y + padObjetivo.y_rel + padObjetivo.h / 2;

  let mejorKey = null;
  let mejorDist = Infinity;

  componentes.forEach((c) => {
    if ((c.cara || 'A') !== cara) return;
    (c.pads || []).forEach((p) => {
      if (c.id === compObjetivo.id && p.id === padObjetivo.id) return;
      if (normalizarNetName(p.netName) !== netNorm) return;
      const px = c.x + p.x_rel + p.w / 2;
      const py = c.y + p.y_rel + p.h / 2;
      const d = Math.abs(px - nx) + Math.abs(py - ny);
      if (d < mejorDist) {
        mejorDist = d;
        mejorKey = `${c.id}__${p.id}`;
      }
    });
  });

  if (!mejorKey) return rutasRedes;

  const nuevaEdge = crearEdgeKey(nuevoPadKey, mejorKey);
  if (cfg.aristas.includes(nuevaEdge)) return rutasRedes;

  return {
    ...rutasRedes,
    [netKey]: {
      _modo: 'manual',
      _aristas: [...cfg.aristas, nuevaEdge],
      _nodos: cfg.nodos || {},
      _sentido: cfg.sentido
    }
  };
}
