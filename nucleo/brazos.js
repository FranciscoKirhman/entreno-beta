// Uno o dos brazos. Las máquinas isolaterales (y el remo inclinado con apoyo de pecho) se pueden hacer con los dos
// brazos juntos o con uno por vez. Francisco, 1 de diciembre de 2026, eligió un interruptor en el ejercicio ("Dos
// brazos · Un brazo") que queda para la próxima vez:
// - El peso se anota siempre por lado.
// - Con un brazo, una serie de calentamiento menos (cada una se hace dos veces) y la serie dura el doble.
// - Al cambiar de modo, el peso en gris se ajusta: con un brazo se levanta un poco más por lado (un 5%, el déficit
//   bilateral), y al volver a dos, un poco menos. Así no se mezcla el historial de un modo con el del otro.
// El modo de cada sesión se guarda en la nota del ejercicio (respuestas.brazos), que ya viaja con la sesión.

export const FACTOR_UN_BRAZO = 1.05;

/** ¿El ejercicio se puede hacer con uno o con dos brazos? */
export const admiteUnBrazo = ej => Boolean(ej) && (/isolateral/.test(ej.id) || /iso[- ]?lateral/i.test(ej.nombre_hevy || '') || ej.id === 'remo_inclinado_maquina');

/**
 * El modo con que se hizo un ejercicio la última vez antes de una fecha: 'uno' o 'dos'; null si nunca se hizo.
 * @param sesiones las guardadas, con sus notas ({ejercicio_id, respuestas: {brazos}})
 */
export function ultimoModo(sesiones = [], ejercicioId, antesDe) {
  const conEj = sesiones.filter(s => s.fecha < antesDe && (s.series || []).some(x => x.ejercicio_id === ejercicioId))
    .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : (b.hora || '').localeCompare(a.hora || '')));
  if (!conEj.length) return null;
  return (conEj[0].notas || []).find(n => n.ejercicio_id === ejercicioId)?.respuestas?.brazos === 'uno' ? 'uno' : 'dos';
}

/**
 * El peso por lado para hoy si cambió el modo desde la última vez: un 5% más con un brazo, un 5% menos al volver a
 * dos, al escalón más cercano del equipo. Sin cambio (o sin peso), el mismo.
 */
export function pesoPorModo(kg, { hoy = 'dos', antes = null, incremento = 2.5 } = {}) {
  if (!(kg > 0) || !antes || antes === hoy) return kg;
  const f = hoy === 'uno' ? FACTOR_UN_BRAZO : 1 / FACTOR_UN_BRAZO;
  const inc = incremento > 0 ? incremento : 2.5;
  return Math.max(inc, Math.round(Math.round((kg * f) / inc) * inc * 100) / 100);
}

/** ¿En esa sesión el ejercicio se hizo con un brazo? (lo dice su nota) */
export const unBrazoEn = (sesion, ejercicioId) => (sesion?.notas || []).some(n => n.ejercicio_id === ejercicioId && n.respuestas?.brazos === 'uno');

/**
 * Las sesiones sin las series hechas con un brazo: los récords son de dos brazos (Francisco, 2 de diciembre de 2026:
 * "queremos que estén balanceados, deberían ser récords de dos brazos"). Lo de un brazo queda anotado igual, pero no
 * marca récords ni sirve de comparación para uno.
 */
export function sinUnBrazo(sesiones = []) {
  return sesiones.map(s => ((s.notas || []).some(n => n.respuestas?.brazos === 'uno')
    ? { ...s, series: (s.series || []).filter(x => !unBrazoEn(s, x.ejercicio_id)) } : s));
}
