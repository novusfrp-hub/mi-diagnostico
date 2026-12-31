// utils/cargarPlanos.js
// De los PDF de un equipo a su placa con líneas: reconoce cuál es el plano y cuál el esquema y los cruza.
// Todo ocurre en el navegador; ningún archivo se sube.

import { buscarPlanosPdf } from './planoPdfLector';
import { leerRedesDeEsquema } from './esquemaRedesLector';
import { aplicarEsquema } from './esquemaAPlaca';
import { acompanarVolteo, intercambiarCaras, juntarPlanos, partesPorPagina } from './ensamblePlacas';

const piezasDe = (planos) => planos.reduce((n, p) => n + p.placa.componentes.length, 0);

/** Qué es un PDF: { archivo, papel: 'plano' | 'esquema' | 'error', planos?, total?, texto? }. */
export async function reconocerPdf(archivo, onAvance) {
  try {
    const { total, planos } = await buscarPlanosPdf(await archivo.arrayBuffer(), onAvance);
    return { archivo, papel: 'plano', planos, total };
  } catch (err) {
    if (err.sinPlanos) return { archivo, papel: 'esquema' };
    return { archivo, papel: 'error', texto: err.message || 'No se pudo leer el PDF.' };
  }
}

/** Reparte los papeles. Un solo PDF puede traer las dos cosas: los planos y, en las demás páginas, el esquema. */
export function repartirPapeles(leidos) {
  const plano = leidos.filter((l) => l.papel === 'plano').sort((a, b) => piezasDe(b.planos) - piezasDe(a.planos))[0] || null;
  const aparte = leidos.filter((l) => l.papel === 'esquema').pop() || null;
  const juntos = !aparte && plano && plano.total > new Set(plano.planos.map((p) => p.pagina)).size ? plano : null;
  return { plano, esquema: aparte || juntos };
}

export const leerLineas = (esquema, planos, onAvance) => (
  leerRedesDeEsquema(esquema, planos.flatMap((p) => p.placa.componentes.map((c) => c.nombre)), onAvance)
);

/** Qué parte de las piezas (0 a 1) tiene en el esquema los mismos pines y GND. Muy baja: es de otro equipo. */
export const coincidencia = ({ piezas, distintas, sinEsquema }) => 1 - (distintas.length + sinEsquema.length) / piezas;

/** Las placas del plano con sus líneas puestas, y la suma de lo que se asignó y lo que quedó pendiente. */
export function armarPartes(planos, { redes = null, unir = true, categoriaDe }) {
  const partes = unir ? juntarPlanos(planos) : partesPorPagina(planos);
  const resumen = { piezas: piezasDe(planos), pads: 0, pendientes: 0, chips: 0, bolas: 0, conLista: [], distintas: [], sinEsquema: [] };
  if (!redes?.size) return { partes, resumen };
  // Un nombre que está en la principal y en la subplaca son dos piezas distintas: el esquema no dice de cuál habla
  const deBase = new Set(partes[0].placa.componentes.map((c) => c.nombre));
  const repetidos = new Set(partes.filter((p) => p.placa.ensamble?.montadaEn?.junto)
    .flatMap((p) => p.placa.componentes.map((c) => c.nombre)).filter((n) => deBase.has(n)));
  const claras = repetidos.size > 0 ? new Map([...redes].filter(([nombre]) => !repetidos.has(nombre))) : redes;
  return {
    partes: partes.map((parte) => {
      const cruce = aplicarEsquema(parte.placa.componentes, claras, categoriaDe);
      resumen.pads += cruce.asignaciones.length;
      resumen.pendientes += cruce.pendientes.length;
      resumen.chips += cruce.resumen.chips;
      resumen.bolas += cruce.resumen.bolas;
      resumen.conLista.push(...cruce.resumen.conLista);
      resumen.distintas.push(...cruce.resumen.distintas);
      resumen.sinEsquema.push(...cruce.resumen.sinEsquema);
      return { ...parte, placa: { ...parte.placa, componentes: cruce.componentes } };
    }),
    resumen
  };
}

/** Aplica un cambio de caras a una parte del PDF, cuyo contorno se llama `outline`. */
export function voltearParte(parte, voltear = acompanarVolteo) {
  const { contorno, ...resto } = voltear({ ...parte.placa, contorno: parte.placa.outline });
  const conPaginas = voltear === intercambiarCaras || parte.placa.ensamble.montadaEn?.junto;
  return { ...parte, paginas: conPaginas ? [...parte.paginas].reverse() : parte.paginas, placa: { ...parte.placa, ...resto, outline: contorno } };
}

/** La Cara A de la placa principal pasa a ser la B, y las unidas a ella la acompañan. */
export function voltearPrincipal(partes) {
  const [base] = partes;
  return partes.map((parte) => {
    if (parte === base) return voltearParte(parte, intercambiarCaras);
    return parte.sobre === base.id ? voltearParte(parte) : parte;
  });
}
