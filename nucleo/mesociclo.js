// Dónde está la persona en su bloque (mesociclo), para la barra de arriba (Francisco, 5 de diciembre de 2026: "una
// barra de progreso que mire dónde estamos en el mesociclo, si estamos en descarga, si estamos sumando volumen").
// Lo que dice cada semana sale del plan mismo: las series de esa semana contra las de la anterior.

const DIA = 864e5;
const dias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DIA);

/** Series planificadas de una semana del bloque (los días sin ejercicios no cuentan). */
function seriesSemana(plan, semana) {
  return (plan.dias || []).filter(d => d.semana === semana).reduce((a, d) => a + (d.ejercicios || []).reduce((b, e) => b + (Number(e.series) || 0), 0), 0);
}

/**
 * @returns null sin plan con semanas o fuera del bloque; si no:
 *   {semana, semanas, semanaDescarga, fase: 'descarga'|'volumen'|'carga'|'intensidad'|'partida', titulo, detalle,
 *    progreso (0 a 1, cuánto de la semana de hoy pasó), diasADescarga (null en descarga o sin descarga)}
 */
export function estadoMesociclo(plan, hoy) {
  if (!plan?.dias?.length || plan.bloqueado || plan.libre || !plan.inicio || !(plan.semanas >= 1)) return null;
  const desde = dias(plan.inicio, hoy);
  if (desde < 0) return null;
  const semana = Math.floor(desde / 7) + 1;
  if (semana > plan.semanas) return null;
  const semanaDescarga = Number.isInteger(plan.semana_descarga) && plan.semana_descarga >= 1 && plan.semana_descarga <= plan.semanas ? plan.semana_descarga : null;
  const progreso = ((desde % 7) + 1) / 7;
  let fase;
  if (semana === semanaDescarga) fase = 'descarga';
  else if (semana === 1) fase = 'partida';
  else {
    const ahora = seriesSemana(plan, semana), antes = seriesSemana(plan, semana - 1);
    fase = !ahora || !antes || ahora > antes ? 'volumen' : ahora < antes ? 'intensidad' : 'carga';
  }
  const TITULO = { descarga: 'Descarga', partida: 'Partida del bloque', volumen: 'Sumando volumen', carga: 'Subiendo cargas', intensidad: 'Más carga, menos series' };
  const diasADescarga = semanaDescarga && semana < semanaDescarga ? (semanaDescarga - 1) * 7 - desde : null;
  const detalle = fase === 'descarga' ? 'para recuperar' : diasADescarga === 1 ? 'descarga mañana' : diasADescarga ? `descarga en ${diasADescarga} días` : '';
  return { semana, semanas: plan.semanas, semanaDescarga, fase, titulo: TITULO[fase], detalle, progreso, diasADescarga };
}
