// Cumplió el esfuerzo pedido y no llegó a las repeticiones: ¿menos peso o menos repeticiones? Lo decide la fase del
// bloque, no la persona (Francisco, 7 de diciembre de 2026: "según la fase del mesociclo debería ser elegida, no es una
// decisión que debería hacer el usuario"). Lo usan el consejo entre series (series.js), los ajustes en vivo
// (sesion-viva.js) y "Para la próxima" (progresion.js), para que los tres digan lo mismo.

/** Las fases en que manda el peso (nucleo/mesociclo.js). En partida, volumen, descarga o sin bloque, manda el rango. */
const MANDA_PESO = new Set(['carga', 'intensidad']);

/** Las repeticiones que habrían salido dejando justo la reserva pedida: 8 con 4 de reserva, pidiendo 1, son 11. */
export const repsConReserva = (reps, reserva, rir) => Number(reps) + (reserva ?? 0) - (Number(rir) || 0);

/** El peso quedó alto: salieron menos que el mínimo y, respetando la reserva pedida tampoco se llegaba. Sin esfuerzo anotado no se sabe. */
export const quedoPesado = (e, reps, reserva) => reserva != null && Number(reps) < (Number(e.reps_min) || 0)
  && repsConReserva(reps, reserva, e.rir) < (Number(e.reps_min) || 0);

/**
 * 'reps': mismo peso y menos repeticiones. 'peso': menos peso para volver al rango.
 * Mantener el peso es solo para los ejercicios grandes, en semanas de subir cargas y si faltó poco (1 repetición o un 20%
 * del mínimo). Más abajo que eso, el peso estaba mal puesto y la fase no lo arregla.
 */
export function queCede({ fase = null, compuesto = false } = {}, e, reps, reserva) {
  const minimo = Number(e.reps_min) || 0;
  const cerca = repsConReserva(reps, reserva, e.rir) >= minimo - Math.max(1, Math.round(minimo * 0.2));
  return MANDA_PESO.has(fase) && compuesto && cerca ? 'reps' : 'peso';
}
