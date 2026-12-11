// Qué descanso vale para un ejercicio del plan. Un 0 guardado solo quiere decir "sin descanso" en el cardio, la
// movilidad, dentro de una superserie (sigue el ejercicio siguiente) o en una rutina armada por la persona. En un
// ejercicio de fuerza que va solo, un 0 es un resto: de una superserie que se separó, de un ejercicio al que le
// quitaron la pareja al armar el bloque siguiente o de un import (el tablero anota "sin descanso" dentro de sus
// superseries). Ahí vale su descanso típico, el mismo que pone el motor. Y el calentamiento nunca queda sin
// descanso: en la beta, unas dominadas con "Descanso: apagado" dejaron el calentamiento sin descanso (11 de
// noviembre de 2026).

/** Cardio y movilidad no llevan descanso entre series. */
export const sinDescansoPorNaturaleza = ej => ['cardio', 'movilidad'].includes(ej?.tipo);

/**
 * El descanso típico de un ejercicio que va solo, en segundos, como lo pone el motor (motor-plan.js, prescripcion):
 * core 1 min, aislamiento 1 min 15 s, transporte (caminata del granjero) 1 min 30 s, básico principal 2 min 30 s
 * (3 min con objetivo de fuerza), otro básico 2 min.
 */
export function descansoTipico(ej, prioridad = 2, { fuerza = false } = {}) {
  if (!ej) return 90;
  if (sinDescansoPorNaturaleza(ej)) return 0;
  if (ej.tipo === 'core') return 60;
  if (ej.patron === 'transporte') return 90;
  if (ej.tipo !== 'compuesto') return 75;
  return prioridad === 1 ? (fuerza ? 180 : 150) : 120;
}

/**
 * El descanso del plan para un ejercicio, ya interpretado: el guardado, salvo un 0 que sobró en un ejercicio de fuerza
 * que va solo, que pasa a su descanso típico. Sin dato devuelve null (cada pantalla usa su descanso por defecto).
 * @param e   el ejercicio del plan ({ejercicio_id, descanso_seg, prioridad})
 * @param ej  su ficha del catálogo (indice.porId)
 * @param o.enSuperserie si hoy va en una superserie (ahí el 0 es "sigue el siguiente")
 * @param o.rutina       si el día es una rutina de la persona (ahí el 0 lo eligió ella)
 */
export function descansoDelPlan(e, ej, { enSuperserie = false, rutina = false } = {}) {
  const d = e?.descanso_seg;
  if (d == null) return null;
  if (d > 0 || enSuperserie || rutina || !ej || sinDescansoPorNaturaleza(ej)) return d;
  return descansoTipico(ej, e.prioridad);
}

/**
 * La base del descanso de los calentamientos: el de las series de trabajo o, si está apagado, el típico del
 * ejercicio. Así el calentamiento siempre tiene su descanso, corto entre calentamientos y largo antes de la primera
 * de trabajo (calentamiento.js, descansoCalentamiento).
 */
export const baseCalentamiento = (trabajo, ej, prioridad) => (trabajo > 0 ? trabajo : descansoTipico(ej, prioridad));
