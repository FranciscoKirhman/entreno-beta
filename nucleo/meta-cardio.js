// La meta de cardio de la semana (8 de diciembre de 2026). Salía de los minutos que traía el plan, pero el cardio de siempre
// se pone el mismo día que se entrena (app/cardio-ui.js: ponerCardioHabitual): la meta solo sumaba los días que ya habían
// pasado y se cumplía el martes. Ahora cuenta todas las sesiones de la semana y, al cumplirla, se elige la siguiente.
import { sumarDias } from './agenda.js';
import { minutosCardio } from './motor-plan.js';
import { lunesDe } from './premios.js';

const a5 = n => Math.ceil(n / 5 - 1e-9) * 5;
const entrena = d => Boolean(d.ejercicios?.length) && d.tipo !== 'descanso';

/** La meta de la app: lo que trae cada sesión de la semana o, si no trae y la persona hace cardio, sus minutos de siempre.
 *  @param tope los días por semana que se propuso: una semana con sesiones corridas (hasta 7) no sube la meta por eso */
export function metaAutomatica({ plan, hoy, habitual = null, tope = 6 }) {
  const lunes = lunesDe(hoy), domingo = sumarDias(lunes, 6);
  const dias = (plan?.dias || []).filter(d => d.fecha >= lunes && d.fecha <= domingo), con = dias.filter(d => d.cardio);
  const faltan = habitual ? Math.max(0, Math.min(dias.filter(d => !d.cardio && entrena(d)).length, tope - con.length)) : 0;
  return con.reduce((n, d) => n + (minutosCardio(d.cardio) || 0), 0) + faltan * (habitual?.minutos || 0) || null;
}

/** Cuántas sesiones con cardio tiene una semana normal: de ahí sale la meta del mes. */
export function cardiosPorSemana(plan, habitual = null, tope = 6) {
  const n = {};
  for (const d of plan?.dias || []) if (d.semana >= 1 && (d.cardio || (habitual && entrena(d)))) n[d.semana] = (n[d.semana] || 0) + 1;
  return Math.min(tope, Math.max(0, ...Object.values(n))) || null;
}

/** Lo que queda de la semana: el domingo en que termina, el lunes siguiente y las sesiones donde todavía cabe cardio. */
export function restoDeSemana({ plan, hoy, hoyListo = false }) {
  const domingo = sumarDias(lunesDe(hoy), 6);
  return { domingo, proximoLunes: sumarDias(domingo, 1),
    fechas: (plan?.dias || []).filter(d => entrena(d) && d.fecha <= domingo && (d.fecha > hoy || (d.fecha === hoy && !hoyListo))).map(d => d.fecha) };
}

/** La meta que sigue a una cumplida: lo hecho más el cardio de siempre en cada sesión que queda (al menos una vez). */
export const siguienteMeta = ({ semana, sesiones, minutos = 15 }) => a5(semana + Math.max(1, sesiones) * minutos);

/** Minutos por sesión para llegar a la meta, de a 5. */
export const minutosPorSesion = (meta, semana, sesiones) => Math.max(5, a5((meta - semana) / Math.max(1, sesiones)));

/** Si esa sesión cae después de "Quedarme con lo que hice": la semana ya estaba cumplida y no corta la racha.
 *  @param metas {lunes: {minutos, listo?: fecha}} (E.ajustesSesion.metaCardio) */
export const semanaCerrada = (metas, fecha) => { const x = metas?.[lunesDe(fecha)]?.listo; return Boolean(x && fecha >= x); };
