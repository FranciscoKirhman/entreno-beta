// Lado 1 y lado 2. Los ejercicios que se hacen de a un lado (a un brazo, a una pierna, la plancha lateral, la búlgara,
// la subida al cajón, las zancadas, el remo con mancuerna; y las isolaterales cuando se eligió "Un brazo") anotan cada
// serie con un número por lado. "Lado 1" es el que se hace primero, sea el izquierdo o el derecho. Pedido de Francisco,
// 2 de diciembre de 2026, con la maqueta de la plancha lateral.
// Lo que se guarda en la serie (y usan la progresión, los récords y el volumen) es el lado más débil: el que manda. Los
// dos lados viajan en la nota del ejercicio (respuestas.lados), una pareja por serie de trabajo.

import { nombrePrincipal } from './catalogo.js';

/** De a un lado aunque el nombre no lo diga. */
const DE_UN_LADO = new Set(['plancha_lateral', 'plancha_lateral_elevacion', 'remo_mancuerna', 'curl_predicador_mancuerna']);

/** ¿Se anota por lados? @param o.brazos 'uno' si una isolateral va con un brazo (nucleo/brazos.js) */
export function porLados(ej, { brazos = null } = {}) {
  if (!ej) return false;
  return brazos === 'uno' || ej.patron === 'unilateral_pierna' || DE_UN_LADO.has(ej.id) || /\b(a un brazo|a una pierna|unilateral)\b/i.test(nombrePrincipal(ej));
}

/** Lo que vale la serie: el lado más débil si están los dos; si no, el que esté. */
export function delLadoDebil(fila) {
  const a = fila?.reps, b = fila?.reps2;
  if (a == null || a === '') return b ?? null;
  if (b == null || b === '') return a;
  return Math.min(Number(a), Number(b));
}

/** La fila como se guarda y se compara: con el lado más débil en las repeticiones (o segundos). */
export const comoUnaSerie = fila => (fila?.reps2 != null && fila.reps2 !== '' ? { ...fila, reps: delLadoDebil(fila) } : fila);

/**
 * El lado más débil de la sesión, si se nota: en dos o más series ese lado salió al menos 2 repeticiones (o 5 segundos)
 * menos que el otro, y nunca al revés. null si van parejos.
 * @param filas las series de trabajo hechas, con reps (lado 1) y reps2 (lado 2)
 * @returns {{lado: 1|2, diferencia}} diferencia: la media, redondeada
 */
export function ladoDebil(filas = [], { seg = false } = {}) {
  const umbral = seg ? 5 : 2;
  const pares = filas.filter(x => x?.reps != null && x?.reps2 != null).map(x => Number(x.reps) - Number(x.reps2));
  const dos = pares.filter(d => d >= umbral), uno = pares.filter(d => -d >= umbral);
  const cual = dos.length >= 2 && !uno.length ? { lado: 2, ds: dos } : uno.length >= 2 && !dos.length ? { lado: 1, ds: uno.map(d => -d) } : null;
  return cual ? { lado: cual.lado, diferencia: Math.round(cual.ds.reduce((a, d) => a + d, 0) / cual.ds.length) } : null;
}
