// Mi plan: lo que la persona deja elegido para su siguiente ciclo (bloque) y el historial de sus músculos prioridad.
// El borrador vive en las respuestas (respuestas.ciclo_siguiente), así viaja con la cuenta y el respaldo como el resto
// del perfil. Se aplica recién al armar el bloque siguiente, que la persona confirma con un botón (AGENTS.md, regla 10).

import { esDiaExtra, diaSemana } from './agenda.js';
import { fraseFirmes, conFraseFirmes } from './sesion-opcional.js';
import { diasQueQuedan } from './bloque-siguiente.js';

/** Lo que el borrador puede cambiar del perfil. */
export const CAMPOS_CICLO = ['musculos_prioridad', 'dias_meta', 'duracion_min', 'rotacion', 'cambios_ejercicios'];
const MAX_HISTORIAL = 20;

/** El borrador del siguiente ciclo, solo con sus campos válidos, o null si no hay nada elegido. */
export function borradorCiclo(r) {
  const b = r?.ciclo_siguiente;
  if (!b || typeof b !== 'object') return null;
  const limpio = Object.fromEntries(CAMPOS_CICLO.filter(k => b[k] !== undefined).map(k => [k, structuredClone(b[k])]));
  // Compatibilidad con las copias completas de la primera versión del feed: recuperar solo las decisiones
  // identificables en sus respuestas, nunca reponer el resto de una lista antigua sobre el perfil actual.
  const cambios = {};
  for (const [id, x] of Object.entries(r.preguntas_coach || {}).sort((a, b) => (a[1].fecha || '').localeCompare(b[1].fecha || ''))) {
    if (!id.startsWith('nuevo:')) continue;
    const ejercicio = id.split(':').at(-1);
    if (x.opcion === 'favorito' && b.favoritos?.includes?.(ejercicio)) cambios[ejercicio] = 'favorito';
    if (x.opcion === 'sacar' && b.prohibidos?.includes?.(ejercicio)) cambios[ejercicio] = 'evitar';
  }
  for (const [id, accion] of Object.entries(b.cambios_ejercicios || {})) if (['favorito', 'evitar'].includes(accion)) cambios[id] = accion;
  delete limpio.cambios_ejercicios;
  if (Object.keys(cambios).length) limpio.cambios_ejercicios = cambios;
  return Object.keys(limpio).length ? limpio : null;
}

/** Las respuestas con las que se arma el siguiente ciclo: el perfil con el borrador encima. */
export function respuestasDelCiclo(r) {
  const b = borradorCiclo(r);
  if (!b) return r;
  const { cambios_ejercicios, ...campos } = b;
  const nuevo = { ...r, ...campos };
  if (cambios_ejercicios) {
    const favoritos = new Set(r.favoritos || []), prohibidos = new Set(r.prohibidos || []);
    for (const [id, accion] of Object.entries(cambios_ejercicios)) {
      if (accion === 'favorito') { favoritos.add(id); prohibidos.delete(id); }
      else { prohibidos.add(id); favoritos.delete(id); }
    }
    nuevo.favoritos = [...favoritos]; nuevo.prohibidos = [...prohibidos];
  }
  return nuevo;
}


/** Una decisión por ejercicio: sumar a una lista y quitar de la otra, sobre el perfil que esté vigente. */
export function guardarCambioEjercicio(r, id, accion) {
  const b = { ...(borradorCiclo(r) || {}) }, cambios = { ...b.cambios_ejercicios };
  if (['favorito', 'evitar'].includes(accion)) cambios[id] = accion; else delete cambios[id];
  if (Object.keys(cambios).length) b.cambios_ejercicios = cambios; else delete b.cambios_ejercicios;
  const nuevo = { ...r };
  if (Object.keys(b).length) nuevo.ciclo_siguiente = b; else delete nuevo.ciclo_siguiente;
  return nuevo;
}

const igualLista = (a = [], b = []) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

/** Una entrada del historial de prioridades, o null si no cambió nada. `desde`: 'ciclo' o 'semana'. */
export function cambioPrioridades(antes = [], despues = [], { fecha, desde = 'ciclo' }) {
  if (igualLista(antes, despues)) return null;
  return { fecha, antes: [...antes], despues: [...despues], desde };
}

/** El historial con la entrada nueva primero (las últimas 20). */
export function anotarCambio(historial = [], entrada) {
  return entrada ? [entrada, ...historial].slice(0, MAX_HISTORIAL) : historial;
}

/**
 * Guarda en el borrador lo elegido para el siguiente ciclo. Un valor igual al del perfil se quita del borrador
 * (no hay cambio pendiente); si no queda nada, el borrador desaparece.
 * @returns nuevas respuestas (no modifica las recibidas)
 */
export function guardarEnBorrador(r, cambios) {
  const b = { ...(borradorCiclo(r) || {}) };
  for (const [k, v] of Object.entries(cambios)) {
    if (!CAMPOS_CICLO.includes(k)) continue;
    const igual = Array.isArray(v) ? igualLista(r[k], v) : String(r[k] ?? '') === String(v ?? '');
    if (igual || v == null) delete b[k]; else b[k] = structuredClone(v);
  }
  const nuevo = { ...r };
  if (Object.keys(b).length) nuevo.ciclo_siguiente = b; else delete nuevo.ciclo_siguiente;
  return nuevo;
}

/**
 * Al armar el bloque siguiente: el borrador pasa al perfil y se borra. Si cambiaron las prioridades, queda anotado.
 * @returns nuevas respuestas
 */
export function aplicarBorrador(r, fecha) {
  const b = borradorCiclo(r);
  const nuevo = { ...r };
  delete nuevo.ciclo_siguiente;
  if (!b) return nuevo;
  if (b.musculos_prioridad) {
    nuevo.historial_prioridades = anotarCambio(r.historial_prioridades, cambioPrioridades(r.musculos_prioridad, b.musculos_prioridad, { fecha, desde: 'ciclo' }));
  }
  const aplicado = respuestasDelCiclo({ ...nuevo, ciclo_siguiente: b });
  delete aplicado.ciclo_siguiente;
  return aplicado;
}

/**
 * Cambia los ejercicios del plan actual desde una fecha, con los de un plan nuevo armado con otras prioridades.
 * Las fechas, los días movidos y lo anterior a `desde` quedan igual: cada día toma los ejercicios del día del plan
 * nuevo con la misma plantilla en la misma semana del bloque (la descarga, de la descarga). Un día sin pareja queda
 * como estaba.
 * @returns {{ plan, cambiados: number }}
 */
export function semanasDesde(actual, nuevo, desde) {
  const plan = structuredClone(actual);
  const descargaNueva = nuevo.semana_descarga;
  const ultimaNormal = Math.max(1, (descargaNueva || (nuevo.semanas || 1) + 1) - 1);
  const semanaNueva = w => (w === actual.semana_descarga && descargaNueva ? descargaNueva : Math.min(w, ultimaNormal));
  let cambiados = 0;
  for (const d of plan.dias) {
    if (d.fecha < desde || !d.semana || !d.ejercicios?.length) continue;
    const w = semanaNueva(d.semana);
    const par = nuevo.dias.find(x => x.semana === w && x.plantilla && x.plantilla === d.plantilla);
    if (!par) continue;
    d.ejercicios = structuredClone(par.ejercicios);
    if (par.foco) d.foco = par.foco;
    cambiados++;
  }
  return { plan, cambiados };
}

/**
 * Rehacer a mitad de un bloque (11 de diciembre de 2026): antes armaba un plan nuevo desde el lunes, sin número de bloque,
 * y el mesociclo volvía al bloque 1 (Base): se perdía la fase en que iba la persona. Ahora las sesiones desde `desde`
 * (el lunes) toman las del plan nuevo, la k-ésima de cada semana con la k-ésima de su semana pareja (la descarga con la
 * descarga), y quedan las mismas fechas, semanas, bloque y fase. Pueden cambiar de nombre y de ejercicios (el reparto
 * nuevo). Si cambiaron los días por semana (la cantidad de sesiones de una semana típica no es la misma), devuelve
 * null: ahí se reparte de nuevo con repartirDesde, sin salir de la semana.
 * Una semana suelta con una sesión de menos o de más (se quitó o se movió una sesión) ya no cuenta como eso (13 de
 * diciembre de 2026: antes devolvía null y la temporada volvía a Base sin avisar). En esa semana cada sesión busca su
 * pareja primero por plantilla y después por el día de la semana más cercano; la que queda sin pareja no cambia.
 * @returns {{plan, cambiados: number} | null}
 */
export function rehacerDesde(actual, nuevo, desde) {
  const plan = structuredClone(actual);
  const descargaNueva = nuevo.semana_descarga;
  const ultimaNormal = Math.max(1, (descargaNueva || (nuevo.semanas || 1) + 1) - 1);
  const semanaNueva = w => (w === actual.semana_descarga && descargaNueva ? descargaNueva : Math.min(w, ultimaNormal));
  const sesiones = (dias, w) => dias.filter(d => d.semana === w && d.ejercicios?.length).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  if (sesionesTipicas(actual) !== sesionesTipicas(nuevo)) return null;
  const porSemana = new Map();
  for (const d of plan.dias) if (d.fecha >= desde && d.semana && d.ejercicios?.length) porSemana.set(d.semana, [...(porSemana.get(d.semana) || []), d]);
  if (!porSemana.size) return null;
  // Lo firme y lo opcional siguen al perfil si dice que hay días opcionales, o si los de ahora salieron de ahí. Si no, queda
  // lo que la persona marcó a mano en Mover o faltar o al bajar los días por un tiempo.
  const mandaPerfil = Boolean(fraseFirmes(nuevo.justificacion) || fraseFirmes(actual.justificacion));
  if (mandaPerfil) plan.justificacion = conFraseFirmes(plan.justificacion, fraseFirmes(nuevo.justificacion));
  let cambiados = 0;
  for (const [w, dias] of porSemana) {
    // La semana entera, también lo que ya pasó, para emparejar por posición: el lunes de la semana pareja con el lunes.
    const todas = sesiones(plan.dias, w), pares = sesiones(nuevo.dias, semanaNueva(w));
    const pareja = todas.length === pares.length ? new Map(todas.map((d, i) => [d, pares[i]])) : emparejarSueltas(todas, pares);
    for (const d of dias) {
      const par = pareja.get(d);
      if (!par) continue;
      // El lugar y lo demás del día van con sus ejercicios: con otro lugar, los ejercicios nuevos son de ese lugar
      // (auditoría, 14 de diciembre de 2026; antes el día seguía diciendo el lugar de antes).
      for (const k of ['plantilla', 'foco', 'racional', 'calentamiento', 'estiramiento', 'cardio', 'lugar', 'tipo', 'nota_cardio']) if (par[k] !== undefined) d[k] = structuredClone(par[k]);
      if (mandaPerfil && par.firme !== undefined) d.firme = par.firme;
      d.ejercicios = structuredClone(par.ejercicios);
      cambiados++;
    }
  }
  return { plan, cambiados };
}

/** Los planes del 13 de diciembre de 2026 con días opcionales: cuerpo completo y accesorios, en otros días. */
const conAccesorios = plan => (plan?.dias || []).some(d => String(d.plantilla || '').startsWith('opcional_'));
/** Si el reparto nuevo ya no calza día por día con el vigente. Los días firmes no cuentan: no cambian las sesiones. */
export const cambianLosDias = (actual, nuevo) => sesionesTipicas(actual) !== sesionesTipicas(nuevo) || conAccesorios(actual) !== conAccesorios(nuevo);

/**
 * Cambiaron los días por semana a mitad de bloque (Francisco, 13 de diciembre de 2026): sigue la semana en que iba y solo
 * se reparte de nuevo. Desde `desde` (un lunes) cada semana del bloque toma las sesiones y los días de su semana pareja
 * del plan nuevo (la descarga, de la descarga). El inicio, las semanas, la descarga, el bloque y la fase no cambian, y lo
 * anterior a `desde` queda igual. null si ya no quedan semanas.
 * @returns {{plan, cambiados: number} | null}
 */
export function repartirDesde(actual, nuevo, desde) {
  const plan = structuredClone(actual), descargaNueva = nuevo.semana_descarga;
  const ultimaNormal = Math.max(1, (descargaNueva || (nuevo.semanas || 1) + 1) - 1);
  const pendientes = [...new Set(actual.dias.filter(d => d.semana && d.fecha >= desde && d.ejercicios?.length).map(d => d.semana))]
    .filter(w => sumar(actual.inicio, (w - 1) * 7 + 6) >= desde).sort((a, b) => a - b);
  if (!pendientes.length) return null;
  plan.dias = actual.dias.filter(d => !(d.fecha >= desde && pendientes.includes(d.semana))).map(d => structuredClone(d));
  const ocupadas = new Set(plan.dias.map(d => d.fecha));
  let cambiados = 0;
  for (const w of pendientes) {
    const pareja = w === actual.semana_descarga && descargaNueva ? descargaNueva : Math.min(w, ultimaNormal);
    const correr = Math.round((Date.parse(sumar(actual.inicio, (w - 1) * 7)) - Date.parse(sumar(nuevo.inicio, (pareja - 1) * 7))) / 864e5);
    for (const d of nuevo.dias.filter(x => x.semana === pareja)) {
      const fecha = sumar(d.fecha, correr);
      if (fecha < desde || ocupadas.has(fecha)) continue;
      plan.dias.push({ ...structuredClone(d), fecha, semana: w });
      cambiados++;
    }
  }
  plan.dias.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  if (nuevo.justificacion) plan.justificacion = nuevo.justificacion.replace(/Plan de \d+ semanas/, `Plan de ${actual.semanas} semanas`)
    .replace(/La semana \d+ es de descarga/, `La semana ${actual.semana_descarga} es de descarga`);
  return cambiados ? { plan, cambiados } : null;
}

/** Los días de la semana de una semana típica del plan (la combinación que más se repite), como texto: '1,3,5'. */
function diasTipicos(plan) {
  const porSemana = new Map();
  for (const d of plan?.dias || []) if (d.semana && d.semana !== plan.semana_descarga && d.ejercicios?.length && !esDiaExtra(d)) porSemana.set(d.semana, [...(porSemana.get(d.semana) || []), diaSemana(d.fecha)]);
  const veces = new Map();
  for (const xs of porSemana.values()) { const k = [...new Set(xs)].sort().join(); veces.set(k, (veces.get(k) || 0) + 1); }
  return [...veces].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

/**
 * Si el plan nuevo entrena otros días de la semana con la misma cantidad (lunes, miércoles y viernes pasan a martes,
 * jueves y sábado). rehacerDesde empareja sesión con sesión y deja las fechas de antes: con otros días, corresponde
 * repartir de nuevo (repartirDesde), como cuando cambia la cantidad (auditoría, 14 de diciembre de 2026).
 */
export const cambianLosDiasDeLaSemana = (actual, nuevo) => {
  const a = diasTipicos(actual), b = diasTipicos(nuevo);
  return Boolean(a && b && a !== b);
};

/**
 * Lo que queda de esta semana (de hoy al día antes de `desde`) revisado contra las respuestas nuevas, como al armar un
 * plan nuevo (nucleo/bloque-siguiente.js, diasQueQuedan): sale lo que carga una zona recién lesionada, lo que la persona
 * evita y lo que no tiene equipo. Rehacer a mitad de bloque solo cambia desde el lunes, y sin esto el press del viernes
 * seguía con el hombro recién lesionado (auditoría, 14 de diciembre de 2026). Un día que casi nunca puede solo saca una
 * sesión si se marcó recién (noPuedoAntes, regla 11). No cambia lo que recibe.
 * @returns {{plan, descartados: any[], quitados: any[]}}
 */
export function revisarHastaElLunes(plan, hoy, desde, ctx) {
  const r = diasQueQuedan(plan, { inicio: desde }, hoy, { ...ctx, noPuedoAntes: ctx?.noPuedoAntes ?? ctx?.respuestas?.dias_no_puedo ?? [] });
  // Solo cambian los días a los que se les quitó algo: los demás quedan tal cual (sin renumerar ni tocar la reserva).
  const tocados = new Set(r.quitados.map(x => x.fecha));
  const revisados = new Map(r.dias.filter(d => tocados.has(d.fecha)).map(d => [d.fecha, d]));
  const fuera = new Set(r.descartados.map(x => x.fecha));
  const dias = plan.dias.filter(d => !fuera.has(d.fecha)).map(d => (revisados.has(d.fecha) ? { ...revisados.get(d.fecha), semana: d.semana } : structuredClone(d)));
  return { plan: { ...structuredClone(plan), dias }, descartados: r.descartados, quitados: r.quitados };
}

/** Sesiones de una semana típica del plan: la cantidad que más se repite entre las semanas que no son de descarga. */
function sesionesTipicas(plan) {
  const cuenta = new Map();
  for (const d of plan?.dias || []) if (d.semana && d.semana !== plan.semana_descarga && d.ejercicios?.length && !esDiaExtra(d)) cuenta.set(d.semana, (cuenta.get(d.semana) || 0) + 1);
  const veces = new Map();
  for (const n of cuenta.values()) veces.set(n, (veces.get(n) || 0) + 1);
  return [...veces].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0;
}

const diaDeLaSemana = f => new Date(f + 'T12:00:00Z').getUTCDay();
/** Pareja de cada sesión de una semana que no tiene la misma cantidad que su semana en el plan nuevo: primero la misma
 *  plantilla, después el día de la semana más cercano (el más temprano si empatan). */
function emparejarSueltas(todas, pares) {
  const pareja = new Map(), libres = [...pares];
  for (const d of todas) {
    const i = libres.findIndex(p => p.plantilla && p.plantilla === d.plantilla);
    if (i >= 0) pareja.set(d, libres.splice(i, 1)[0]);
  }
  for (const d of todas.filter(x => !pareja.has(x))) {
    if (!libres.length) break;
    const distancia = p => Math.abs(diaDeLaSemana(p.fecha) - diaDeLaSemana(d.fecha));
    const i = libres.reduce((m, p, k) => (distancia(p) < distancia(libres[m]) ? k : m), 0);
    pareja.set(d, libres.splice(i, 1)[0]);
  }
  return pareja;
}

/**
 * Quita del borrador los campos que se acaban de cambiar por otro camino (el chat con proponer_requisitos): lo más
 * nuevo manda y el borrador no lo vuelve a pisar en el siguiente ciclo.
 * @returns nuevas respuestas
 */
export function quitarDelBorrador(r, campos) {
  const b = borradorCiclo(r);
  if (!b) return r;
  for (const k of campos) delete b[k];
  if (campos.some(k => ['favoritos', 'prohibidos'].includes(k))) delete b.cambios_ejercicios;
  const nuevo = { ...r };
  if (Object.keys(b).length) nuevo.ciclo_siguiente = b; else delete nuevo.ciclo_siguiente;
  return nuevo;
}

const sumar = (f, n) => new Date(Date.parse(f + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
/** El lunes en que parte el bloque siguiente: el primero después del último día del plan. */
export function inicioDelSiguiente(plan) {
  const fin = (plan?.dias || []).map(d => d.fecha).sort().at(-1);
  if (!fin) return null;
  const dia = sumar(fin, 1);
  return sumar(dia, (8 - new Date(dia + 'T12:00:00Z').getUTCDay()) % 7);
}

/** Para la IA (ver_resumen): lo que la persona ya eligió para su siguiente bloque y cuándo parte, o null. */
export function cicloParaIA(r, plan) {
  const b = borradorCiclo(r);
  if (!b) return null;
  return { parte: inicioDelSiguiente(plan), cambios: b, nota: 'Elegido por la persona en Mi plan; se aplica al armar el siguiente bloque.' };
}
