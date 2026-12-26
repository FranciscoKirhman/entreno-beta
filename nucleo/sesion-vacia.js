import { validarCambio } from './validador.js';
import { seriesRetiradas } from './series-retiradas.js';
import { esDelDia } from './dia-aparte.js';
import { registroCardio, cardioDelDia } from './cardio.js';

// Cambia solo la selección de hoy. Los registros realizados siguen perteneciendo a la persona.
export function prepararSesionVacia(ctx) {
  const { plan, hoy, respuestas, registro = {}, sesiones = [] } = ctx;
  if (!plan?.dias?.length || plan.bloqueado) return { error: 'Primero completa tu perfil y arma tu plan.' };
  // La alerta médica sin autorización y un plan terminado hace más de una semana avisan, no frenan (regla 12 de AGENTS.md).
  const anterior = plan.dias.find(d => d.fecha === hoy);
  if (anterior?.ejercicios.some(e => e.indicacion)) return { error: 'Hay ejercicios indicados por un profesional. Conserva esa sesión y agrega ejercicios desde el banco.' };
  const nuevo = structuredClone(plan);
  const semanaReal = Math.max(0, Math.floor((Date.parse(hoy) - Date.parse(plan.inicio)) / 604800000) + 1);
  const lugar = anterior?.lugar || respuestas.lugares?.find(l => l.principal)?.nombre || respuestas.lugares?.[0]?.nombre || 'Casa';
  const dia = { fecha: hoy, semana: hoy < plan.inicio ? 0 : (anterior?.semana ?? Math.min(plan.semanas, semanaReal)),
    foco: 'Sesión libre', lugar, libre: true, ejercicios: [], calentamiento: [], estiramiento: [], cardio: null, racional: 'Sesión armada por ti desde cero.' };
  nuevo.dias = nuevo.dias.filter(d => d.fecha !== hoy).concat(dia).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const v = validarCambio(plan, nuevo, ctx);
  if (!v.ok) return { error: v.errores.map(e => e.mensaje).join(' ') };
  const avisos = [
    ...(ctx.derivados?.alerta === 'bloqueo' ? [{ tipo: 'alerta_medica', fuerte: true, texto: ctx.derivados.mensaje_alerta || 'Hay una alerta médica sin autorización: te pedimos que un médico te autorice a entrenar.' }] : []),
    ...(!anterior && semanaReal > plan.semanas + 1 ? [{ tipo: 'plan_terminado', texto: 'Tu plan ya terminó. Entrena igual; cuando puedas, arma el bloque siguiente en Mi plan.' }] : []),
  ];
  const conservar = {};
  for (const e of anterior?.ejercicios || []) {
    const series = seriesRetiradas(e, { hoy, registro, sesiones });
    if (series.length) conservar[e.ejercicio_id] = { ejercicio: structuredClone(e), series };
  }
  // También se conserva cardio o ejercicios del historial que no estén en la selección actual.
  const cubiertos = new Set(Object.keys(conservar));
  for (const s of sesiones.find(s => s.fecha === hoy && esDelDia(s))?.series || []) {
    const id = s.ejercicio_id || `guardado:${s.ejercicio_nombre || 'Cardio'}`;
    if (cubiertos.has(id) || anterior?.ejercicios.some(e => e.ejercicio_id === id && registro[hoy]?.[id])) continue;
    (conservar[id] ||= { ejercicio: { ejercicio_id: s.ejercicio_id, nombre: s.ejercicio_nombre }, series: [] }).series.push(structuredClone(s));
  }
  // El cardio marcado hoy sigue en su marca, que manda sobre el plan (cardioDelDia): aquí no se copia, para no duplicarlo.
  const marca = ctx.cardioHecho?.[hoy], cardio = registroCardio(cardioDelDia(anterior?.cardio, marca), marca);
  if (cardio) {
    for (const [id, entrada] of Object.entries(conservar)) {
      entrada.series = entrada.series.filter(s => !(s.duracion_seg && !s.reps && s.ejercicio_nombre === cardio.ejercicio_nombre));
      if (!entrada.series.length) delete conservar[id];
    }
  }
  return { plan: nuevo, conservar, cantidad: 0, minutos: 0, avisos };
}
