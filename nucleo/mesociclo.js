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
const TITULO = { descarga: 'Descarga', partida: 'Partida del bloque', volumen: 'Sumando volumen', carga: 'Subiendo cargas', intensidad: 'Más carga, menos series' };
const descargaDe = plan => (Number.isInteger(plan.semana_descarga) && plan.semana_descarga >= 1 && plan.semana_descarga <= plan.semanas ? plan.semana_descarga : null);
const valido = plan => Boolean(plan?.dias?.length && !plan.bloqueado && !plan.libre && plan.inicio && plan.semanas >= 1);

/** Qué toca en la semana n: descarga, partida o, según las series contra la semana anterior, volumen, carga o intensidad. */
function faseDe(plan, n) {
  if (n === descargaDe(plan)) return 'descarga';
  if (n === 1) return 'partida';
  const ahora = seriesSemana(plan, n), antes = seriesSemana(plan, n - 1);
  return !ahora || !antes || ahora > antes ? 'volumen' : ahora < antes ? 'intensidad' : 'carga';
}

/** La fase de una semana del plan, o null sin bloque. La usa lo que decide entre bajar el peso o las repeticiones. */
export const faseSemana = (plan, semana) => (valido(plan) && semana >= 1 && semana <= plan.semanas ? faseDe(plan, semana) : null);

export function estadoMesociclo(plan, hoy) {
  if (!valido(plan)) return null;
  const desde = dias(plan.inicio, hoy);
  if (desde < 0) return null;
  const semana = Math.floor(desde / 7) + 1;
  if (semana > plan.semanas) return null;
  const semanaDescarga = descargaDe(plan);
  const progreso = ((desde % 7) + 1) / 7;
  const fase = faseDe(plan, semana);
  const diasADescarga = semanaDescarga && semana < semanaDescarga ? (semanaDescarga - 1) * 7 - desde : null;
  const detalle = fase === 'descarga' ? 'para recuperar' : diasADescarga === 1 ? 'descarga mañana' : diasADescarga ? `descarga en ${diasADescarga} días` : '';
  return { semana, semanas: plan.semanas, semanaDescarga, fase, titulo: TITULO[fase], detalle, progreso, diasADescarga };
}

/**
 * Cada semana del bloque, para la hoja que se abre al tocar la barra (Francisco, 6 de diciembre de 2026: "que uno lo
 * pueda apretar y ver la información de tu ciclo").
 * @returns null sin bloque; si no, una lista de {semana, desde, hasta, fase, titulo, sesiones, series, estado: 'hecha'|'ahora'|'viene'}
 */
export function semanasDelBloque(plan, hoy) {
  if (!valido(plan)) return null;
  const actual = Math.floor(dias(plan.inicio, hoy) / 7) + 1;
  const masDias = (f, n) => new Date(Date.parse(f + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
  return Array.from({ length: plan.semanas }, (_, i) => {
    const n = i + 1, fase = faseDe(plan, n);
    const ds = plan.dias.filter(d => d.semana === n && (d.ejercicios?.length || d.cardio));
    return {
      semana: n, desde: masDias(plan.inicio, i * 7), hasta: masDias(plan.inicio, i * 7 + 6), fase, titulo: TITULO[fase],
      sesiones: ds.length, series: seriesSemana(plan, n), estado: n < actual ? 'hecha' : n === actual ? 'ahora' : 'viene',
    };
  });
}
