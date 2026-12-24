// Uno o dos brazos. Las máquinas isolaterales (y el remo inclinado con apoyo de pecho) se pueden hacer con los dos
// brazos juntos o con uno por vez. Francisco, 1 de diciembre de 2026, eligió un interruptor en el ejercicio ("Dos
// brazos · Un brazo") que queda para la próxima vez:
// - El peso se guarda siempre en total, como se anotaba antes y como lo importa Hevy. Con dos brazos se ve el total; con
//   uno, la mitad, que es lo que levanta ese brazo (Francisco, 6 de diciembre de 2026: "un brazo es el peso que estoy
//   levantando por cada brazo y dos brazos el peso en conjunto"). Cambiar el interruptor no cambia lo levantado.
// - Con un brazo, una serie de calentamiento menos (cada una se hace dos veces) y la serie dura el doble.
// Las de dos mancuernas para los brazos (press, curl, elevaciones: nucleo/manos.js) tienen el mismo interruptor cuando la
// persona anota las dos juntas. Con "Cada mano" la tabla muestra lo de una mano (modo 'mano'), se trabaja con las dos a la
// vez y se guarda igual el total.
// El modo de cada sesión se guarda en la nota del ejercicio (respuestas.brazos), que ya viaja con la sesión.
import { parDeBrazos, conLasDosManos } from './manos.js';

/** ¿El ejercicio se puede hacer con uno o con dos brazos? @param o.mancuernas cómo anota las mancuernas ('par' o 'mano') */
export const admiteUnBrazo = (ej, { mancuernas = null } = {}) => Boolean(ej) && (/isolateral/.test(ej.id) || /iso[- ]?lateral/i.test(ej.nombre_hevy || '') || ej.id === 'remo_inclinado_maquina'
  || (mancuernas === 'par' && parDeBrazos(ej)));

/** Cómo se ve el peso si la persona anota lo de cada mano y el ejercicio lleva peso en las dos: 'mano', o null. */
export const modoDeMano = (ej, { mancuernas = null } = {}) => (mancuernas === 'mano' && conLasDosManos(ej) ? 'mano' : null);
/** ¿La casilla muestra la mitad de lo guardado? Con un brazo por vez ('uno') o anotando cada mano ('mano'). */
export const muestraMitad = modo => modo === 'uno' || modo === 'mano';
/** Lo que se ve en la casilla: el total con dos brazos, la mitad con uno o por mano. */
export const kgVisto = (kg, modo) => (kg == null || !muestraMitad(modo) ? kg : kg / 2);
/** Lo que se guarda de lo escrito en la casilla: siempre el total. */
export const kgTotal = (kg, modo) => (kg == null || !muestraMitad(modo) ? kg : kg * 2);

/** En un aviso que habla del total mientras la tabla muestra lo de un brazo: "60 kg" pasa a "60 kg en total". */
export const diciendoTotal = t => String(t ?? '').replace(/(\d) (kg|lb)\b(?! en total)/g, '$1 $2 en total');

// Entre el 1 y el 6 de diciembre de 2026 la columna decía "kg/lado" con uno y con dos brazos, así que lo de esos días es
// la mitad del total. Lo nuevo lleva esta marca en la nota del ejercicio; lo que no la trae se pasa a total una vez. El
// plazo cubre a los teléfonos que tarden en actualizarse. Lo de Hevy siempre fue total.
export const MARCA_TOTAL = { peso_anotado: 'total' };
const POR_LADO = { desde: '2026-12-01', hasta: '2026-12-20' };
const esIsolateral = id => /isolateral/.test(id || '') || id === 'remo_inclinado_maquina';
const enPlazo = fecha => fecha >= POR_LADO.desde && fecha <= POR_LADO.hasta;
const doble = kg => (kg == null ? kg : Math.round(Number(kg) * 200) / 100);

/** La sesión con lo anotado por lado pasado a total (copia), o la misma si no hay nada que pasar. Se puede repetir. */
export function sesionEnTotal(s) {
  if (!s || !enPlazo(s.fecha || '') || (s.origen && s.origen !== 'app')) return s;
  const notas = s.notas || [];
  const ids = [...new Set((s.series || []).map(x => x.ejercicio_id).filter(esIsolateral))]
    .filter(id => !notas.some(n => n.respuestas?.peso_anotado === 'total' && (n.ejercicio_id === id || (!n.ejercicio_id && /^propio_/.test(id))))); // la nota de un ejercicio propio vuelve de la cuenta sin su id
  if (!ids.length) return s;
  return { ...s, series: s.series.map(x => (ids.includes(x.ejercicio_id) ? { ...x, carga_kg: doble(x.carga_kg) } : x)), notas: conMarcaTotal(notas, ids, s.fecha) };
}

/** Las notas con la marca de peso total en esos ejercicios. */
export function conMarcaTotal(notas = [], ids = [], fecha = null) {
  const faltan = ids.filter(id => !notas.some(n => n.ejercicio_id === id));
  return [...notas.map(n => (ids.includes(n.ejercicio_id) ? { ...n, respuestas: { ...(n.respuestas || {}), ...MARCA_TOTAL } } : n)),
    ...faltan.map(id => ({ fecha, ejercicio_id: id, respuestas: { ...MARCA_TOTAL }, nota: null, para_entrenador: false }))];
}

/** Lo mismo con las series en curso del teléfono ({fecha: {ejercicio: filas}}), en el lugar. Una sola vez por teléfono, y
 *  solo hasta el día del cambio: un teléfono nuevo ya anota en total. */
export function registroEnTotal(registro = {}) {
  for (const [fecha, porEj] of Object.entries(registro)) {
    if (fecha < POR_LADO.desde || fecha > '2026-12-06') continue;
    for (const [id, filas] of Object.entries(porEj || {})) {
      if (!esIsolateral(id) || !Array.isArray(filas)) continue;
      porEj[id] = filas.map(x => (x ? { ...x, ...(x.kg != null ? { kg: doble(x.kg) } : {}), ...(x.consejo?.kg != null ? { consejo: { ...x.consejo, kg: doble(x.consejo.kg) } } : {}) } : x));
    }
  }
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
