// Cómo se reparte la semana de 3 días (8 de diciembre de 2026). Antes siempre era cuerpo completo: a una persona que venía
// de dos días de pierna y uno de torso, con glúteo como primera prioridad, el bloque nuevo le dejó un solo hip thrust.
// Aquí solo se decide el reparto; los ejercicios los elige nucleo/motor-plan.js.
import { familia, sumarDias } from './agenda.js';

const PIERNA = new Set(['gluteo', 'femoral', 'cuadriceps', 'aductor_abductor', 'pantorrilla']);
const TORSO = new Set(['pecho', 'espalda', 'hombro', 'biceps', 'triceps']);

export const SEMANA_PIERNA = ['pierna_gluteo', 'torso_unico', 'pierna_cuadriceps'];
export const SEMANA_TORSO = ['torso_a', 'pierna_unica', 'torso_b'];

/**
 * El reparto que la persona ya hacía: mira las sesiones de una semana normal del plan.
 * @returns 'pierna' (más días de pierna), 'torso' (más días de torso) o null (cuerpo completo, mezclado o sin plan)
 */
export function divisionDe(plan, indice) {
  const normales = (plan?.dias || []).filter(d => d.semana >= 1 && d.semana !== plan.semana_descarga && d.ejercicios?.length);
  const semanas = [...new Set(normales.map(d => d.semana))].map(w => normales.filter(d => d.semana === w));
  // La última semana normal con al menos 3 sesiones; las que quedaron a medias no dicen cómo se reparte.
  const dias = semanas.filter(x => x.length >= 3).at(-1);
  if (!dias) return null;
  const lado = d => {
    // El nombre de la sesión ya lo dice en los planes de la app y en casi todos los hechos a mano.
    const f = familia(d.plantilla);
    if (f === 'pierna' || f === 'torso') return f;
    if (f === 'empuje' || f === 'tiron') return 'torso';
    if (f === 'cuerpo') return 'mixto';
    return ladoDeEjercicios(d.ejercicios, indice);
  };
  const lados = dias.map(lado).filter(Boolean), n = x => lados.filter(y => y === x).length;
  if (n('mixto') || !n('pierna') || !n('torso')) return null;
  return n('pierna') >= n('torso') ? 'pierna' : 'torso';
}

/** Pierna, torso o mixto según los músculos principales de unos ejercicios ([{ejercicio_id, series}]); null si no hay. */
function ladoDeEjercicios(ejercicios, indice) {
  let pierna = 0, torso = 0;
  for (const e of ejercicios || []) {
    const m = indice.porId.get(e.ejercicio_id)?.musculos_primarios || [], n = Number(e.series) || 0;
    if (m.some(x => PIERNA.has(x))) pierna += n; else if (m.some(x => TORSO.has(x))) torso += n;
  }
  const total = pierna + torso;
  return !total ? null : pierna / total >= 0.65 ? 'pierna' : torso / total >= 0.65 ? 'torso' : 'mixto';
}

/**
 * El reparto según lo que de verdad entrenó en las últimas 4 semanas (el historial que recibe el motor: una fila por
 * serie, con su fecha). Sirve cuando el plan anterior ya salió revuelto: una persona que venía de dos días de pierna y
 * uno de tren superior recibió cuerpo completo al rehacer el plan, y al rehacerlo de nuevo seguía igual (Francisco, 11
 * de diciembre de 2026: "debería tomar en cuenta el plan anterior"). Unas pocas sesiones mezcladas no lo cambian.
 * @returns 'pierna', 'torso' o null
 */
export function divisionDeHistorial(historial, indice, hoy, prioridades = []) {
  if (!historial?.length || !hoy) return null;
  const desde = sumarDias(hoy, -28), porFecha = new Map();
  for (const x of historial) if (x.fecha >= desde && x.fecha <= hoy && x.ejercicio_id) porFecha.set(x.fecha, [...(porFecha.get(x.fecha) || []), { ejercicio_id: x.ejercicio_id, series: 1 }]);
  // Una sesión de verdad tiene al menos 3 ejercicios distintos: uno o dos sueltos no dicen cómo se reparte la semana.
  const sesiones = [...porFecha.values()].filter(xs => new Set(xs.map(x => x.ejercicio_id)).size >= 3);
  const lados = sesiones.map(xs => ladoDeEjercicios(xs, indice)).filter(Boolean), n = x => lados.filter(y => y === x).length;
  const pierna = n('pierna'), torso = n('torso');
  if (!pierna || !torso || pierna + torso < 3 || n('mixto') * 2 > pierna + torso) return null;
  if (pierna !== torso) return pierna > torso ? 'pierna' : 'torso';
  // Parejo (dos y dos): deciden las prioridades.
  const pp = prioridades.filter(m => PIERNA.has(m)).length, pt = prioridades.filter(m => TORSO.has(m)).length;
  return pt > pp ? 'torso' : 'pierna';
}

/**
 * Las sesiones de una semana normal del plan anterior, en su orden: el reparto exacto que la persona hacía. Solo si está
 * repartido (sin cuerpo completo), todas sus plantillas existen y son tantas como los días de ahora.
 */
export function semanaDelPlan(plan, conocidas, dias) {
  const normales = (plan?.dias || []).filter(d => d.semana >= 1 && d.semana !== plan.semana_descarga && d.ejercicios?.length && d.plantilla);
  const semanas = [...new Set(normales.map(d => d.semana))].map(w => normales.filter(d => d.semana === w).sort((a, b) => (a.fecha < b.fecha ? -1 : 1)));
  const semana = semanas.filter(x => x.length === dias).at(-1)?.map(d => d.plantilla);
  if (!semana || new Set(semana).size !== semana.length || !semana.every(t => conocidas[t]) || semana.some(t => familia(t) === 'cuerpo')) return null;
  return semana;
}

/** Si una zona va en ese día de la semana repartida. El día de cuádriceps recibe también la segunda vuelta de torso. */
export const vaEnElDia = (musculo, plantilla) => (PIERNA.has(musculo) ? plantilla.startsWith('pierna') : TORSO.has(musculo) ? plantilla !== 'pierna_gluteo' : true);

/**
 * El reparto para 3 días, o null para cuerpo completo. Manda lo que la persona ya hacía; si no hay, las prioridades: dos
 * o más de pierna y más que las de torso. Quien empieza, o tiene menos de 3 días seguros, sigue con cuerpo completo:
 * si falta a una sesión, no se queda una semana sin torso.
 */
export function divisionTresDias({ previa = null, prioridades = [], nivel, firmes }) {
  if (previa) return previa;
  const pierna = prioridades.filter(m => PIERNA.has(m)).length, torso = prioridades.filter(m => TORSO.has(m)).length;
  return nivel !== 'principiante' && firmes >= 3 && pierna >= 2 && pierna > torso ? 'pierna' : null;
}
