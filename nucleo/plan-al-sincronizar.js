// Sincronizar a mitad de una sesión no puede esconder lo anotado (Francisco, 9 de diciembre de 2026: "le apreté
// sincronizar y se perdió todo lo que tenía anotado de este entrenamiento"). Al sincronizar, si el plan de la cuenta
// era otro (lo cambió otro dispositivo, el coach, o hubo un choque con un cambio de este teléfono), la app ponía el de
// la cuenta tal cual. Las series anotadas seguían en el teléfono, pero eran de ejercicios que ya no estaban en la sesión
// de hoy: no se veían y, al terminar, no se guardaban. La regla, de Francisco el mismo día: "se guarda lo que tiene el
// usuario y se suman los ejercicios que faltan, manteniendo los que no estén en el nuevo plan pero a los que el usuario
// les puso peso, y si el nuevo plan tiene el mismo ejercicio, que quede con los datos que puso". Entonces, en cada día
// con datos tuyos y sin guardar:
//   1. Se suman al final los ejercicios del plan que llega que no estaban (en su orden).
//   2. Los que tienen datos tuyos (una serie marcada o con peso o repeticiones escritas) quedan con su versión de este
//      teléfono, vengan o no en el plan nuevo, en su lugar.
//   3. Los que no tienen datos tuyos siguen el plan que llega (si salen de él, salen).
// Y si ya pasó, Hoy ofrece traer de vuelta las series que quedaron fuera (seriesFuera y rescatarSeriesFuera).
import { borradorSesion, CLAVES_SESION } from './sesion-borrador.js';
import { retiradosAlCambiar } from './series-retiradas.js';
import { esAparte, guardadaEnDia, aparteConPlan } from './dia-aparte.js';
import { descansoTipico } from './descanso-ejercicio.js';
import { grupos, soltar, vueltas } from './superseries.js';

const ordenarDias = dias => dias.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));

/** El plan con este día en su fecha (reemplaza el que haya). No cambia `plan`. */
export function conDia(plan, dia) {
  if (!plan?.dias || !dia) return plan;
  return { ...plan, dias: ordenarDias([...plan.dias.filter(d => d.fecha !== dia.fecha), structuredClone(dia)]) };
}

/** La sesión empezada y sin guardar de este teléfono, con su día del plan: {fecha, datos, dia}, o null. */
export function sesionEnCurso(estado, hoy) {
  const b = borradorSesion(estado, hoy);
  if (!b) return null;
  return { ...b, datos: structuredClone(b.datos), dia: structuredClone(estado.plan?.dias?.find(d => d.fecha === b.fecha) || null) };
}

/** Lo que la persona puso en ese ejercicio ese día: una serie marcada, o con peso o repeticiones escritas. */
export const conDatos = (estado, fecha, id) => {
  const filas = estado.registro?.[fecha]?.[id];
  return Array.isArray(filas) && filas.some(s => s?.hecho || s?.kg != null || s?.reps != null);
};

/**
 * El día que llega (de la cuenta o del chat) junto con el de este teléfono, según la regla de arriba. Va en el orden de
 * este teléfono y lo que faltaba se suma al final, en el orden del día que llega: a media sesión, un ejercicio nuevo
 * arriba de lo ya hecho confundiría. Con datos tuyos, el nombre y lo demás del día son los de este teléfono (es la
 * sesión que estás haciendo). No cambia lo que recibe.
 */
export function juntarDia(diaNuevo, diaLocal, estado, fecha) {
  if (!diaLocal) return structuredClone(diaNuevo);
  if (esAparte(diaLocal)) return aparteConPlan(diaLocal, diaNuevo); // la sesión libre sigue abierta y guarda lo que toca
  if (!diaNuevo) return structuredClone(diaLocal);
  const datos = e => Boolean(e.ejercicio_id) && conDatos(estado, fecha, e.ejercicio_id);
  const nuevos = diaNuevo.ejercicios || [], locales = diaLocal.ejercicios || [];
  const enNuevo = new Map(nuevos.map(e => [e.ejercicio_id, e]));
  const lista = locales.filter(e => datos(e) || enNuevo.has(e.ejercicio_id)).map(e => structuredClone(datos(e) ? e : enNuevo.get(e.ejercicio_id)));
  for (const e of nuevos) if (!lista.some(x => x.ejercicio_id === e.ejercicio_id)) lista.push(structuredClone(e));
  // Una superserie que quedó sin su pareja se hace como series normales, con el descanso de su vuelta.
  const v = vueltas([...locales, ...nuevos]), g = grupos(lista);
  lista.forEach((e, i) => { e.orden = i; if (e.superserie && !g[i]) soltar(e, v.get(e.superserie)); });
  const base = locales.some(datos) ? diaLocal : diaNuevo;
  return { ...structuredClone(base), ejercicios: lista };
}

/** Las fechas con datos tuyos en alguna serie y sin una sesión guardada ese día. */
const fechasConDatos = estado => Object.keys(estado.registro || {}).filter(f => !guardadaEnDia(estado, f)
  && Object.keys(estado.registro[f] || {}).some(id => conDatos(estado, f, id)));

/**
 * El plan que queda al traer otro (el de la cuenta, el de un cambio confirmado en el chat): el que llega, con cada día
 * que tiene datos tuyos juntado con el de este teléfono (juntarDia). Y lo hecho de un ejercicio que igual sale de un
 * día, en retirados, para guardarlo al terminar.
 * @returns {{plan, retirados, juntados: string[]}} juntados: las fechas donde se juntaron los dos días
 */
export function planAlSincronizar(planNuevo, estado) {
  let plan = planNuevo;
  const juntados = [];
  if (planNuevo?.dias && estado.plan?.dias) {
    // Una sesión aparte abierta sigue abierta aunque todavía no tenga nada anotado (nucleo/dia-aparte.js).
    const abiertas = estado.plan.dias.filter(esAparte).map(d => d.fecha);
    for (const f of new Set([...fechasConDatos(estado), ...abiertas])) {
      const local = estado.plan.dias.find(d => d.fecha === f), nuevo = planNuevo.dias.find(d => d.fecha === f);
      if (!local) continue;
      const dia = juntarDia(nuevo, local, estado, f);
      if (JSON.stringify(dia) === JSON.stringify(nuevo)) continue;
      plan = conDia(plan, dia);
      juntados.push(f);
    }
  }
  const retirados = retiradosAlCambiar(estado.plan, plan, { registro: estado.registro || {}, sesiones: estado.sesiones || [], retirados: estado.retirados || {} });
  return { plan, retirados, juntados };
}

/**
 * Después de reemplazar todo con lo de la cuenta (app/recuperar-cuenta.js): vuelve a poner la sesión en curso que
 * había en el teléfono, si la cuenta no la tiene guardada, y junta su día con el de la cuenta. Cambia `estado`;
 * devuelve si la puso.
 */
export function reponerSesionEnCurso(estado, enCurso) {
  if (!enCurso || (!esAparte(enCurso.dia) && guardadaEnDia(estado, enCurso.fecha))) return false;
  for (const k of CLAVES_SESION) if (enCurso.datos[k] != null) (estado[k] ||= {})[enCurso.fecha] = structuredClone(enCurso.datos[k]);
  if (enCurso.dia) estado.plan = conDia(estado.plan, juntarDia(estado.plan?.dias?.find(d => d.fecha === enCurso.fecha), enCurso.dia, estado, enCurso.fecha));
  return true;
}

/**
 * Las series hechas de un día que no se ven: de ejercicios que no están en su sesión del plan ni en retirados. Cada una
 * con cuántas series hechas tiene y cuándo se marcó la primera (para ordenarlas como se hicieron).
 * @returns {{ejercicio_id, hechas: number, primera: number}[]}
 */
export function seriesFuera(estado, fecha) {
  const dia = estado.plan?.dias?.find(d => d.fecha === fecha);
  const enSesion = new Set((dia?.ejercicios || []).map(e => e.ejercicio_id));
  const retirados = estado.retirados?.[fecha] || {};
  return Object.entries(estado.registro?.[fecha] || {})
    .filter(([id, filas]) => !id.startsWith('cardio:') && !enSesion.has(id) && !retirados[id] && Array.isArray(filas))
    .map(([ejercicio_id, filas]) => {
      const hechas = filas.filter(s => s?.hecho);
      return { ejercicio_id, hechas: hechas.length, primera: Math.min(...hechas.map(s => Number(s.t) || Infinity)) };
    })
    .filter(x => x.hechas > 0)
    .sort((a, b) => a.primera - b.primera);
}

/** Un ejercicio armado desde lo anotado, cuando ninguna copia del plan lo tiene: sus series, sus repeticiones y su peso. */
function desdeLoAnotado(id, filas, ej, orden) {
  const hechas = filas.filter(s => s?.hecho), reps = hechas.map(s => Number(s.reps)).filter(n => n > 0);
  const kg = [...hechas].reverse().find(s => s.kg != null)?.kg ?? null;
  return { ejercicio_id: id, orden, prioridad: 3, series: Math.max(filas.length, 1), reps_min: reps.length ? Math.min(...reps) : 8,
    reps_max: reps.length ? Math.max(...reps) : 12, rir: 2, unidad: ej?.medida === 'seg' ? 'seg' : 'reps', descanso_seg: descansoTipico(ej, 3), carga_kg: kg };
}

/**
 * El plan con las series que quedaron fuera de vuelta en su sesión. Si una copia de Cambios del plan tiene ese día con
 * todos esos ejercicios (lo que había en este teléfono antes de sincronizar), vuelve ese día, más lo hecho de los que
 * hoy están y no estaban ahí. Si no, cada ejercicio se agrega al final, en el orden en que se hizo, armado con su
 * versión de una copia o con lo anotado. No cambia `estado`.
 * @returns {{plan, ids: string[], desdeCopia: boolean} | null}
 */
export function rescatarSeriesFuera(estado, fecha, porId) {
  const fuera = seriesFuera(estado, fecha);
  const dia = estado.plan?.dias?.find(d => d.fecha === fecha);
  if (!fuera.length || !dia) return null;
  const ids = fuera.map(x => x.ejercicio_id);
  const copias = (estado.cambiosPlan || []).map(c => c.plan?.dias?.find(d => d.fecha === fecha)).filter(Boolean);
  const completa = copias.find(d => ids.every(id => d.ejercicios?.some(e => e.ejercicio_id === id)));
  const conHechas = e => (estado.registro?.[fecha]?.[e.ejercicio_id] || []).some(s => s?.hecho);
  let ejercicios;
  if (completa) {
    ejercicios = [...completa.ejercicios.map(e => structuredClone(e)), ...dia.ejercicios.filter(e => conHechas(e) && !completa.ejercicios.some(x => x.ejercicio_id === e.ejercicio_id)).map(e => structuredClone(e))];
  } else {
    ejercicios = [...dia.ejercicios.map(e => structuredClone(e))];
    for (const id of ids) {
      const deCopia = copias.map(d => d.ejercicios?.find(e => e.ejercicio_id === id)).find(Boolean);
      ejercicios.push(deCopia ? structuredClone(deCopia) : desdeLoAnotado(id, estado.registro[fecha][id], porId?.get(id), ejercicios.length));
    }
  }
  // Un ejercicio de superserie que vuelve sin su pareja se hace como series normales, con el descanso de su vuelta (el
  // mismo error del descanso en 0 del PR 83, por este camino; auditoría, 14 de diciembre de 2026).
  const v = vueltas([...copias.flatMap(d => d.ejercicios || []), ...dia.ejercicios]), g = grupos(ejercicios);
  ejercicios.forEach((e, i) => { e.orden = i; if (e.superserie && !g[i]) soltar(e, v.get(e.superserie)); });
  // Con la copia vuelve también el nombre y lo demás de ese día (era la sesión que se estaba haciendo).
  return { plan: conDia(estado.plan, { ...structuredClone(completa || dia), ejercicios }), ids, desdeCopia: Boolean(completa) };
}
