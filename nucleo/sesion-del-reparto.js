// Hacer hoy una sesión de tu semana (11 de diciembre de 2026). Una persona de la beta tenía su semana repartida (dos de
// pierna y un tren superior) y el bloque nuevo le salió en cuerpo completo; para entrenar tren superior tuvo que armar
// una sesión libre, y su plan de hoy decía "Sesión libre". Francisco: "no puede ser que tenga que armar una sesión
// libre y no tenga la posibilidad de seguir su entrenamiento". Aquí: las sesiones de su reparto, armadas por el motor
// con su historial y la fase del bloque, y cómo queda hoy al elegir una sin perder lo ya anotado.
import { generarPlan } from './motor-plan.js';
import { aplicarFase } from './ciclos.js';
import { familia } from './agenda.js';
import { conDia, conDatos } from './plan-al-sincronizar.js';
import { esAparte } from './dia-aparte.js';
import { grupos, soltar, vueltas } from './superseries.js';

/**
 * Las sesiones de una semana normal del reparto de la persona (las que el motor arma con su plan anterior y su
 * historial), con la fase del bloque si se da. Sin reparto (cuerpo completo), ninguna.
 * @returns los días de esa semana, con su plantilla, nombre y ejercicios
 */
export function sesionesDelReparto({ derivados, respuestas, indice, hoy, historial = [], ritmo = null, previo = null, bloque = null }) {
  let plan = generarPlan({ derivados, respuestas, indice, hoy, historial, ritmo, previo });
  if (plan.bloqueado || !plan.dias?.length) return [];
  if (bloque) plan = aplicarFase(plan, bloque, { minutos: derivados.duracion_min, ritmo });
  const normales = plan.dias.filter(d => d.semana >= 1 && d.semana !== plan.semana_descarga && d.ejercicios?.length);
  const semana = Math.min(...normales.map(d => d.semana));
  const dias = normales.filter(d => d.semana === semana);
  return dias.some(d => familia(d.plantilla) === 'cuerpo') ? [] : dias;
}

/**
 * El plan con hoy convertido en esa sesión. Va en el orden de la sesión elegida; un ejercicio con datos de hoy (una
 * serie marcada o con peso o repeticiones escritas) ocupa el lugar de su mismo ejercicio o de su mismo movimiento, con
 * lo que anotó; lo hecho que no calza con ninguno queda primero (ya se hizo). Lo sin datos de hoy sale. La fecha, la
 * semana, el lugar y el cardio de hoy se conservan. No cambia lo que recibe.
 */
export function hoyConSesion(plan, fecha, sesion, estado, porId) {
  const actual = plan.dias.find(d => d.fecha === fecha);
  const patron = e => porId?.get(e.ejercicio_id)?.patron || null;
  const hechos = (actual?.ejercicios || []).filter(e => e.ejercicio_id && conDatos(estado, fecha, e.ejercicio_id));
  const usados = new Set(), lista = [];
  for (const e of sesion.ejercicios || []) {
    const mio = hechos.find(h => !usados.has(h) && (h.ejercicio_id === e.ejercicio_id || (patron(h) && patron(h) === patron(e))));
    if (mio) usados.add(mio);
    lista.push(structuredClone(mio || e));
  }
  const ejercicios = [...hechos.filter(h => !usados.has(h)).map(h => structuredClone(h)), ...lista];
  // Una superserie que quedó sin su pareja se hace como series normales, con el descanso de su vuelta.
  const v = vueltas(sesion.ejercicios || []), g = grupos(ejercicios);
  ejercicios.forEach((e, i) => { e.orden = i; if (e.superserie && !g[i]) soltar(e, v.get(e.superserie)); });
  const { libre, rutina, ...base } = actual || {};
  // Con una sesión libre abierta (nucleo/dia-aparte.js): si elige justo la que tocaba, es la de ese día, con lo que anotó; si
  // elige otra, sigue aparte y la que tocaba no se pierde.
  if (esAparte(actual) && actual.planificado?.plantilla && actual.planificado.plantilla === sesion.plantilla
    && !(estado?.sesiones || []).some(s => s.fecha === fecha && !s.origen)) { delete base.planificado; delete base.antes; delete base.abierta; }
  const dia = { ...base, fecha, semana: actual?.semana ?? sesion.semana, lugar: actual?.lugar ?? sesion.lugar,
    plantilla: sesion.plantilla, foco: sesion.foco, racional: sesion.racional, calentamiento: structuredClone(sesion.calentamiento || []),
    estiramiento: structuredClone(sesion.estiramiento || []), cardio: actual?.cardio ?? sesion.cardio ?? null, ejercicios };
  return conDia(plan, dia);
}
