// Más de una máquina para el mismo ejercicio. En un gimnasio hay dos jalones y la polea de uno pesa el doble que la del
// otro: 60 kg en una, 30 en la otra, la misma fuerza (Francisco, 6 de diciembre de 2026; en su historial, 75 kg el 26 de
// noviembre y 34 el 3 de diciembre). Sin saberlo, la app lo leía como una baja. Cada ejercicio de máquina, polea o Smith
// lleva su "Máquina 1", 2, 3… y lo de una solo se compara con lo de esa misma.
// - El número viaja en la nota del ejercicio (respuestas.maquina), solo desde la 2: lo que no dice nada es la 1.
// - Con más de una, el peso del plan vale si calza con lo que se levanta en la de hoy; si no, manda lo de esa máquina.
import { sesionEnTotal } from './brazos.js';
import { deMaquina } from './motor-plan.js';

const LIBRE = ['barra_rack', 'barra_ez', 'mancuernas'], SIN_POLEA = ['remo_invertido', 'curl_predicador_barra', 'hiperextension_gluteo'];
/** ¿El peso de este ejercicio depende de la máquina? Un curl predicador con barra usa su apoyo, pero el peso es el de la barra. */
export const dependeDeMaquina = ej => deMaquina(ej) && !SIN_POLEA.includes(ej.id) && !ej.equipamiento.some(q => LIBRE.includes(q));
/** El nombre que trae la máquina en el gimnasio, en inglés: "Iso-Lateral High Row". null si no es de máquina. */
export const nombreIngles = ej => (dependeDeMaquina(ej) && ej.nombre_hevy && !/[áéíóúñ]/i.test(ej.nombre_hevy) ? ej.nombre_hevy.replace(/ \(Machine\)$/, '').replace(/ - /g, ', ') : null);

const notaDe = (s, id) => (s?.notas || []).find(n => n.ejercicio_id === id);
/** El número de la máquina con que se hizo un ejercicio en una sesión guardada. */
export const maquinaEn = (sesion, id) => Math.max(1, Math.floor(Number(notaDe(sesion, id)?.respuestas?.maquina)) || 1);
const conEj = (sesiones, id) => (sesiones || []).filter(s => (s.series || []).some(x => x.ejercicio_id === id));
const orden = (a, b) => (a.fecha || '').localeCompare(b.fecha || '') || (a.hora || '').localeCompare(b.hora || '');

/** Los números de máquina de un ejercicio: la 1, las de las sesiones y las agregadas a mano (numeros). */
export function maquinasDe(sesiones, id, numeros = []) {
  return [...new Set([1, ...conEj(sesiones, id).map(s => maquinaEn(s, id)), ...numeros.map(Number).filter(n => n >= 1)])].sort((a, b) => a - b);
}

/** La de la última vez (hasta una fecha y en el mismo lugar, si se dan). */
export function ultimaMaquina(sesiones, id, { hasta = null, lugar = null } = {}) {
  const s = conEj(sesiones, id).filter(x => (!hasta || x.fecha <= hasta) && (!lugar || !x.lugar || x.lugar === lugar)).sort(orden).at(-1);
  return s ? maquinaEn(s, id) : 1;
}

/** "Máquina 2" o el nombre que le puso la persona. */
export const nombreMaquina = (n, nombres = {}) => String(nombres?.[n] || '').trim() || `Máquina ${n}`;

const deLaSerie = s => Number(s.maquina) || 1;
/** Las series (nucleo/semanal.js: seriesAnotadas) de un ejercicio en una máquina. Las de otros ejercicios siguen igual. */
export const enMaquina = (series, id, n) => series.filter(s => s.ejercicio_id !== id || deLaSerie(s) === n);

/** Para estimar cargas: de cada ejercicio, solo lo de la última máquina que se usó. */
export function deMaquinaActual(series = []) {
  if (!series.some(s => deLaSerie(s) > 1)) return series;
  const ultima = new Map();
  for (const s of series) { const u = ultima.get(s.ejercicio_id); if (!u || (s.fecha || '') >= u.fecha) ultima.set(s.ejercicio_id, { fecha: s.fecha || '', n: deLaSerie(s) }); }
  return series.filter(s => deLaSerie(s) === ultima.get(s.ejercicio_id).n);
}

/** Las sesiones sin las series hechas en otra máquina que la de esta sesión: para récords, "menos que antes" y estancamiento. */
export function comoEnSesion(sesiones, sesion) {
  const hoy = new Map((sesion?.series || []).filter(x => x.ejercicio_id).map(x => [x.ejercicio_id, maquinaEn(sesion, x.ejercicio_id)]));
  return sesiones.map(s => {
    const otra = id => hoy.has(id) && maquinaEn(s, id) !== hoy.get(id);
    return (s.series || []).some(x => otra(x.ejercicio_id)) ? { ...s, series: s.series.filter(x => !otra(x.ejercicio_id)) } : s;
  });
}

const CALZA = 0.15;
/** ¿El peso del plan es de esta máquina? Lo es si está a un 15% o menos de lo que se levanta en ella. */
export const calzaCon = (plan, real) => plan == null || real == null || !(Number(real) > 0) || Math.abs(Number(plan) / Number(real) - 1) <= CALZA;

/**
 * Los ejercicios de una sesión cuyo peso no dice nada del plan: tienen más de una máquina y lo levantado hoy no calza con
 * lo que pedía. "Para la próxima" no los toca; la tabla ya saca el peso de la máquina que se elija.
 * @param pedidos {id: kg del plan ese día}
 */
export function deOtraMaquina(sesion, sesiones, pedidos = {}) {
  return new Set([...new Set((sesion?.series || []).map(x => x.ejercicio_id).filter(Boolean))].filter(id => {
    if (pedidos[id] == null || maquinasDe([...sesiones, sesion], id).length < 2) return false;
    const kg = sesion.series.filter(x => x.ejercicio_id === id && x.tipo !== 'calentamiento' && Number(x.carga_kg) > 0).map(x => Number(x.carga_kg)).sort((a, b) => a - b);
    return kg.length > 0 && !calzaCon(pedidos[id], kg[kg.length >> 1]);
  }));
}

const maximo = (s, id) => Math.max(0, ...(s.series || []).filter(x => x.ejercicio_id === id && x.tipo !== 'calentamiento' && Number(x.carga_kg) > 0 && Number(x.reps) > 0 && Number(x.reps) <= 20)
  .map(x => Number(x.carga_kg) * (1 + Number(x.reps) / 30)));
const mejorKg = (s, id) => Math.max(0, ...(s.series || []).filter(x => x.ejercicio_id === id && x.tipo !== 'calentamiento').map(x => Number(x.carga_kg) || 0));
const SALTO = 0.6;

/**
 * Los ejercicios cuyo peso cambió tanto desde la vez anterior (a menos del 60% o a más de su inverso, en máximo
 * estimado) que parecen de otra máquina. No cambia nada: el resumen pregunta.
 * @param sirve    (id) => true si es de máquina, polea o Smith
 * @param mismas   ids que la persona ya dijo que eran la misma máquina
 * @returns {{id, antes, ahora, fecha}[]}
 */
export function parecenOtraMaquina(sesion, sesiones, { sirve = () => true, mismas = [] } = {}) {
  return [...new Set((sesion?.series || []).map(x => x.ejercicio_id).filter(Boolean))].flatMap(id => {
    if (mismas.includes(id) || !sirve(id)) return [];
    const n = maquinaEn(sesion, id);
    const previa = conEj(sesiones, id).filter(s => s.id !== sesion.id && s.fecha < sesion.fecha && maquinaEn(s, id) === n && maximo(s, id) > 0
      && Date.parse(sesion.fecha) - Date.parse(s.fecha) <= 56 * 864e5).sort(orden).at(-1);
    const a = previa ? maximo(previa, id) : 0, b = maximo(sesion, id);
    if (!a || !b || (b / a >= SALTO && b / a <= 1 / SALTO)) return [];
    return [{ id, antes: mejorKg(previa, id), ahora: mejorKg(sesion, id), fecha: previa.fecha }];
  });
}

/** La sesión con un ejercicio pasado a otra máquina (copia). La 1 se guarda sin número. */
export function pasarAMaquina(sesion, id, n, nombre = '') {
  const notas = sesion.notas || [], { maquina, maquina_nombre, ...r } = notaDe(sesion, id)?.respuestas || {};
  const respuestas = { ...r, ...(n > 1 ? { maquina: n } : {}), ...(nombre ? { maquina_nombre: nombre } : {}) };
  return { ...sesion, notas: notaDe(sesion, id) ? notas.map(x => (x.ejercicio_id === id ? { ...x, respuestas } : x))
    : [...notas, { fecha: sesion.fecha, ejercicio_id: id, respuestas, nota: null, para_entrenador: false }] };
}

/** Una sesión del servidor con lo que dicen sus notas puesto en las series (máquina, y el peso total de las
 *  isolaterales: nucleo/brazos.js), sin las notas: el historial que lee la IA no las lleva. */
export function historialDelServidor({ notas_ejercicio, ...s }, fecha) {
  const t = sesionEnTotal({ ...s, fecha, notas: notas_ejercicio || [] });
  return { ...s, series: (t.series || []).map(x => { const n = maquinaEn(t, x.ejercicio_id); return x.ejercicio_id && n > 1 ? { ...x, maquina: n } : x; }) };
}
