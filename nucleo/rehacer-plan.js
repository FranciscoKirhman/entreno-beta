// Rehacer el plan sin perder la temporada (13 de diciembre de 2026). "Rehacer el plan" tenía tres huecos por donde el
// mesociclo volvía al bloque 1 (Base): con un bloque que todavía no parte (semanaDe da null antes del inicio), en la
// última semana de un bloque (no quedan sesiones desde el lunes) y cuando una semana tenía una sesión de menos o de más.
// Aquí se decide qué camino toma Rehacer, con lo mismo que usan "Elegirlo de nuevo" y "Armar el bloque siguiente", sin
// tocar nada: la app lo calcula una vez para mostrar el antes y el después, y otra para aplicarlo.
import { generarPlan } from './motor-plan.js';
import { aplicarFase, semanaDe, macroDelPlan } from './ciclos.js';
import { validarPlan } from './validador.js';
import { rehacerDesde, repartirDesde, cambianLosDias, cambianLosDiasDeLaSemana, revisarHastaElLunes } from './ciclo-siguiente.js';
import { pausaDe, planTrasPausa, cargasTrasPausa } from './pausas.js';
import { bloquePorEmpezar, bloqueSiguienteDisponible, conDiasQueQuedan, lunesDesde } from './bloque-siguiente.js';
import { sumarDias } from './agenda.js';
import { semanaConReglaVieja } from './division.js';

/**
 * Si el bloque del plan se puede elegir de nuevo en sus mismas fechas: mientras no parte (bloquePorEmpezar) y también el
 * mismo lunes en que parte, si ese día todavía no se entrenó. Así Rehacer el lunes de inicio cambia desde hoy y no desde
 * el lunes siguiente (antes la semana 1 entera quedaba como estaba).
 * @returns {{desde: string}|null}
 */
export function bloqueAElegir(plan, hoy, { yaEntreno = false } = {}) {
  return bloquePorEmpezar(plan, hoy) || (!yaEntreno && plan?.inicio === hoy ? bloquePorEmpezar(plan, sumarDias(hoy, -1)) : null);
}

/**
 * Arma un bloque de la temporada: el que sigue (rehacer false) o el mismo otra vez, en sus fechas (rehacer true, lo que
 * hace "Elegirlo de nuevo"). Con la fase del bloque si cabe en las reglas; si no, el plan base con el número de bloque.
 * Lo que queda del plan actual antes de que parta se conserva, revisado contra las respuestas nuevas.
 * @param {any} o { actual, macro, rehacer, desde, respuestas, derivados, indice, hoy, ritmo, historial, noPuedoAntes }
 * @returns {{ plan, sig, anteriores } | { bloqueado: true, mensaje }}
 */
export function armarBloque({ actual, macro, rehacer, desde, respuestas, derivados, indice, hoy, ritmo = null, historial = [], noPuedoAntes = [] }) {
  const sig = macro?.bloques.find(b => b.n === macro.actual + (rehacer ? 0 : 1));
  const ctx = { derivados, respuestas, indice, hoy: desde };
  // Si a la persona le gusta variar, el bloque nuevo cambia algunos ejercicios del que termina. Al elegirlo de nuevo,
  // "los de antes" son los que entrenó, no los del bloque que no alcanzó a empezar.
  const anteriores = new Set(rehacer ? historial.map(x => x.ejercicio_id) : (actual?.dias || []).flatMap(d => d.ejercicios.map(e => e.ejercicio_id)));
  const base = generarPlan({ ...ctx, ritmo, historial, anteriores, previo: actual });
  if (base.bloqueado) return { bloqueado: true, mensaje: base.mensaje };
  let plan = sig ? aplicarFase(base, sig, { minutos: derivados.duracion_min, ritmo }) : base;
  if (sig && !validarPlan(plan, ctx).ok) plan = { ...base, bloque: sig.n };
  // Lo que queda del bloque actual solo sale si cae en un día recién marcado: si ya estaba marcado y la sesión sigue
  // ahí, es porque la persona entrena ese día (regla 11).
  plan = conDiasQueQuedan(actual, plan, hoy, { respuestas, derivados, indice, noPuedoAntes });
  return { plan, sig, anteriores };
}

/**
 * Qué hace "Rehacer el plan" con el plan vigente. No cambia nada.
 *  1. elegir: el bloque todavía no parte (o parte hoy y no se ha entrenado): el mismo bloque otra vez, en sus fechas,
 *     como "Elegirlo de nuevo". Antes volvía al bloque 1.
 *  2. mitad: a mitad de bloque, desde el lunes cambian las sesiones y quedan el bloque, su fase y sus fechas.
 *  3. siguiente: en la última semana del bloque no queda nada desde el lunes: se arma el bloque que sigue, como "Armar
 *     el bloque siguiente". Antes partía una temporada nueva.
 *  4. nuevo: un plan nuevo, como siempre (en la app, el servidor si hay cuenta). `reinicia` dice que con eso la
 *     temporada en curso vuelve a empezar, para pedir el sí antes.
 * Reglas de semanas (Francisco, 13 de diciembre de 2026):
 *  - Cambian los días por semana: sigue la semana y se reparte de nuevo (repartirDesde), sin armar un bloque nuevo.
 *  - Ninguna sesión hecha en el bloque: el mismo bloque parte en la semana 1.
 *  - Cambia el objetivo: bloque nuevo, con la opción de seguir la semana (`objetivo.puedeSeguir`, y seguirSemana: true).
 *  - Al volver de una pausa, primero se aplica su regla (nucleo/pausas.js) y después se rehace. `pausa` dice cuál fue.
 * `cambio`: el cambio de reparto de la semana que trae el plan nuevo, si lo hay (nucleo/division.js).
 * @param {any} o { anterior, macro, respuestas, derivados, indice, hoy, ritmo, historial, yaEntreno, noPuedoAntes, entrenadas, seguirSemana }
 *   noPuedoAntes: los días que casi nunca puede con que se armó el plan vigente; null si no se sabe.
 *   entrenadas: las fechas en que entrenó; null si no se saben (ahí no se miran las pausas ni las sesiones hechas).
 */
export function rehacerPlan({ anterior, macro, respuestas, derivados, indice, hoy, ritmo = null, historial = [], yaEntreno = false, noPuedoAntes = null, entrenadas = null, seguirSemana = false }) {
  const todo = arguments[0], cambiaObjetivo = Boolean(anterior?.objetivo && anterior.objetivo !== 'importado' && macro && derivados.objetivo !== anterior.objetivo);
  const pausa = anterior && entrenadas && !cambiaObjetivo ? pausaDe({ plan: anterior, hoy, entrenadas }) : null;
  if (pausa) {
    const r = planTrasPausa(anterior, pausa, { hoy, indice, respuestas, bloque: macro?.actual });
    if (!r.error) {
      const sigue = rehacerPlan({ ...todo, anterior: r.plan, macro: macroDelPlan(r.plan, macro, { nivel: derivados.nivel }), entrenadas: null });
      if (sigue.plan) return { ...sigue, pausa, plan: cargasTrasPausa(sigue.plan, pausa, { indice, respuestas, desde: sigue.lunes || sigue.plan.inicio }) };
    }
  }
  const comun = { actual: anterior, macro, respuestas, derivados, indice, hoy, ritmo, historial, noPuedoAntes: noPuedoAntes ?? respuestas.dias_no_puedo ?? [] };
  const nuevo = (extra = {}) => {
    const p = generarPlan({ derivados, respuestas, indice, hoy, ritmo, historial, previo: anterior });
    return { camino: 'nuevo', cambio: p.bloqueado ? null : p.cambio_reparto || null, ...extra };
  };
  if (!anterior) return nuevo();
  if (cambiaObjetivo && !seguirSemana) {
    const sigue = semanaDe(anterior, hoy) ? rehacerPlan({ ...todo, seguirSemana: true }) : null;
    return nuevo({ objetivo: { antes: anterior.objetivo, despues: derivados.objetivo, puedeSeguir: sigue?.camino === 'mitad' } });
  }
  const elegir = bloqueAElegir(anterior, hoy, { yaEntreno });
  if (elegir) {
    const r = armarBloque({ ...comun, rehacer: true, desde: elegir.desde });
    if (!r.bloqueado) return { camino: 'elegir', ...r, cambio: r.plan.cambio_reparto || null };
  }
  const bloque = semanaDe(anterior, hoy) && macro?.bloques.find(b => b.n === macro.actual);
  if (!bloque) return nuevo(); // sin bloque en curso no hay temporada que perder
  // Un bloque armado con la regla vieja de días opcionales (nucleo/division.js, semanaConReglaVieja) se arregla desde hoy
  // si todavía no entrenó, o desde mañana, y no recién el lunes: el reparto de esta semana también estaba mal (21 de
  // diciembre de 2026, el bloque partió ese lunes con empuje y tirón juntos).
  const vieja = semanaConReglaVieja(anterior, hoy);
  const lunes = vieja ? (yaEntreno ? sumarDias(hoy, 1) : hoy) : lunesDesde(sumarDias(hoy, 1));
  // Nada hecho en el bloque: el mismo bloque, desde la semana 1. Lo que queda de esta semana se conserva.
  if (!vieja && entrenadas && !cambiaObjetivo && !entrenadas.some(f => f >= anterior.inicio && f <= hoy)) {
    const r = armarBloque({ ...comun, rehacer: true, desde: lunes });
    if (!r.bloqueado) return { camino: 'elegir', ...r, plan: { ...r.plan, bloque: bloque.n }, sinSesiones: true, cambio: r.plan.cambio_reparto || null };
  }
  if (!anterior.dias.some(d => d.fecha >= lunes && d.semana && d.ejercicios?.length)) {
    const disp = bloqueSiguienteDisponible(anterior, hoy);
    const r = disp ? armarBloque({ ...comun, rehacer: false, desde: disp.desde }) : null;
    if (r && !r.bloqueado) return { camino: 'siguiente', ...r, cambio: r.plan.cambio_reparto || null };
    return nuevo({ reinicia: true });
  }
  const base = generarPlan({ derivados, respuestas, indice, hoy: vieja ? lunesDesde(sumarDias(lunes, -6)) : lunes, ritmo, historial, previo: anterior });
  if (base.bloqueado) return nuevo();
  const conFase = aplicarFase(base, bloque, { minutos: derivados.duracion_min, ritmo });
  // Otros días de la semana con la misma cantidad también se reparten de nuevo: antes quedaban las fechas de antes.
  const reparte = cambianLosDias(anterior, conFase) || cambianLosDiasDeLaSemana(anterior, conFase), rehecho = reparte ? repartirDesde(anterior, conFase, lunes) : rehacerDesde(anterior, conFase, lunes);
  // Lo que queda de esta semana también se revisa contra lo nuevo (una lesión, un ejercicio que evitas, el equipo).
  if (rehecho?.cambiados) rehecho.plan = revisarHastaElLunes(rehecho.plan, hoy, lunes, { respuestas, derivados, indice, noPuedoAntes: comun.noPuedoAntes }).plan;
  if (rehecho?.cambiados) {
    if (cambiaObjetivo) Object.assign(rehecho.plan, { objetivo: derivados.objetivo, bloque: bloque.n, fase: rehecho.plan.fase || bloque.fase });
    return { camino: 'mitad', plan: rehecho.plan, bloque, lunes, ...(reparte ? { reparte } : {}), cambio: base.cambio_reparto || null };
  }
  return nuevo({ reinicia: true });
}
