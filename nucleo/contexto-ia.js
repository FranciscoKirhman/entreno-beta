// Lo que la IA lee además del plan (ver_resumen): cómo se sintieron las últimas sesiones, el esfuerzo anotado, las
// respuestas de los check-ins, las notas de las sesiones (para el entrenador), la tendencia de los ejercicios
// principales y los ejercicios favoritos o evitados.
// Va resumido (pocas cifras por tema) para gastar menos y que la IA explique con datos reales, no inventados.
import { listaOrdenes } from './orden-fijo.js';
import { porSesion, ritmo } from './progreso-ejercicio.js';
import { deMaquinaActual } from './maquinas.js';
import { resumenParaEntrenador } from './notas.js';
import { TEXTO_DESCARGA } from './motor-plan.js';

const SENTIR = { facil: 'muy fácil', justo: 'justo', brutal: 'brutal' };
const fechaDe = s => s.fecha || (s.inicio ? new Date(s.inicio).toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' }) : '');
const deTrabajo = x => x.tipo !== 'calentamiento';
const promedio = xs => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
// Las sesiones de descarga llevan menos carga y series a propósito: se marcan y quedan fuera de las tendencias y del
// esfuerzo, para que la IA no las lea como una baja de rendimiento. Se reconocen por el título (las de Hevy) o porque
// ese día del plan es de descarga: las anotadas en Entreno se titulan con el foco del día ("Torso A").
const tituloDescarga = s => /^descarga\b/i.test(String(s.titulo || s.foco || '').trim());
/** Dice si una sesión fue de descarga: por su título o porque ese día del plan lo es. La usa también el panel del entrenador. */
export function reconocerDescarga(plan) {
  const fechas = new Set((plan?.dias || []).filter(d => (plan.semana_descarga && d.semana === plan.semana_descarga) || d.racional === TEXTO_DESCARGA || tituloDescarga(d)).map(d => d.fecha));
  return s => tituloDescarga(s) || fechas.has(fechaDe(s));
}
const rpeDe = x => (x.rpe != null ? Number(x.rpe) : x.rir != null ? 10 - Number(x.rir) : null);

/**
 * @param historial sesiones con series (como datos.historial): {id, inicio, titulo, series:[{ejercicio_id, tipo, carga_kg, reps, rir, rpe}]}
 * @param sensaciones {[id de sesión]: 'facil'|'justo'|'brutal'}
 * @param checkins [{creado, respuestas: {semana, energia, sueno, estres, obstaculos}}]
 * @param notas [{fecha, ejercicio_id, respuestas, nota, para_entrenador}] (notas_ejercicio de la cuenta)
 * @param comentarios [{fecha, titulo, comentario}] lo escrito en "¿Cómo te fue?" al guardar la sesión
 */
export function contextoIA({ historial = [], sensaciones = {}, checkins = [], notas = [], comentarios = [], indice, hoy, respuestas = {}, plan = null }) {
  const nombre = id => indice?.porId.get(id)?.nombre || id;
  const diasPlan = plan?.dias || [];
  const esDescarga = reconocerDescarga(plan);
  // La reserva que pedía el plan ese día: una serie al fallo que el plan pedía (semana 3 de aislados) no es un exceso.
  const rirPlan = new Map(diasPlan.flatMap(d => (d.ejercicios || []).map(e => [`${d.fecha}|${e.ejercicio_id}`, e.rir])));
  const sesiones = [...historial].sort((a, b) => fechaDe(b).localeCompare(fechaDe(a)));
  const ultimas = sesiones.slice(0, 6).map(s => {
    const trabajo = (s.series || []).filter(deTrabajo), rpes = trabajo.map(rpeDe).filter(v => v != null);
    return { fecha: fechaDe(s), titulo: s.titulo || null, ...(esDescarga(s) ? { descarga: true } : {}), series_trabajo: trabajo.length, rpe_promedio: promedio(rpes),
      ...(sensaciones[s.id] ? { se_sintio: SENTIR[sensaciones[s.id]] || sensaciones[s.id] } : {}) };
  });
  const desde = new Date(Date.parse(hoy + 'T12:00:00Z') - 13 * 864e5).toISOString().slice(0, 10);
  const recientes = sesiones.filter(s => fechaDe(s) >= desde && !esDescarga(s)).flatMap(s => (s.series || []).filter(deTrabajo).map(x => ({ ...x, fecha: fechaDe(s) })));
  const rpes = recientes.map(rpeDe).filter(v => v != null);
  const alFallo = recientes.filter(x => rpeDe(x) != null && rpeDe(x) >= 10), pedido = x => rirPlan.get(`${x.fecha}|${x.ejercicio_id}`) === 0;
  const esfuerzo = { series_trabajo: recientes.length, con_esfuerzo_anotado: rpes.length, rpe_promedio: promedio(rpes),
    al_fallo_sin_pedirlo: alFallo.filter(x => !pedido(x)).length, al_fallo_pedido_por_el_plan: alFallo.filter(pedido).length };
  // Tendencia de los 5 ejercicios más hechos con peso: máximo estimado y cuánto cambia por semana.
  const todas = sesiones.filter(s => !esDescarga(s)).flatMap(s => (s.series || []).filter(deTrabajo).map(x => ({ ...x, fecha: fechaDe(s) })));
  // Con más de una máquina para el mismo ejercicio, la tendencia es la de la última que usó (nucleo/maquinas.js).
  const series = deMaquinaActual(todas), variasMaquinas = [...new Set(todas.filter(x => x.maquina > 1).map(x => x.ejercicio_id))];
  const veces = new Map();
  for (const x of series) if (x.ejercicio_id && Number(x.carga_kg) > 0) veces.set(x.ejercicio_id, (veces.get(x.ejercicio_id) || 0) + 1);
  const tendencias = [...veces].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => {
    const filas = porSesion(series, id), r = ritmo(filas, hoy, { campo: 'e1rm' });
    const ult = filas.at(-1);
    return { ejercicio: nombre(id), ultimo_maximo_estimado_kg: ult?.e1rm ?? null, ultima_vez: ult?.fecha ?? null,
      ...(r ? { tendencia: r.tendencia, kg_por_semana: Math.round(r.porSemana * 10) / 10 } : { tendencia: 'sin datos suficientes' }) };
  });
  const ultimosCheckins = [...checkins].sort((a, b) => String(b.creado).localeCompare(String(a.creado))).slice(0, 3).map(c => {
    const r = c.respuestas || {};
    return { semana: r.semana ?? null, energia: r.energia ?? null, sueno: r.sueno ?? null, estres: r.estres ?? null, faltas_por: r.obstaculos?.length ? r.obstaculos : null };
  });
  // Notas de las últimas 3 semanas: primero lo que preocupa (dolor, técnica rota) y lo marcado para el entrenador.
  const desdeNotas = new Date(Date.parse(hoy + 'T12:00:00Z') - 20 * 864e5).toISOString().slice(0, 10);
  const notasSesion = resumenParaEntrenador(notas.filter(n => String(n.fecha) >= desdeNotas), indice).slice(0, 8)
    .map(({ fecha, ejercicio, marcas, nota }) => ({ fecha, ejercicio, ...(marcas.length ? { marcas } : {}), ...(nota ? { nota: String(nota).slice(0, 300) } : {}) }));
  const comentariosSesion = comentarios.filter(c => String(c.fecha) >= desdeNotas && String(c.comentario || '').trim())
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 5)
    .map(c => ({ fecha: c.fecha, sesion: c.titulo || null, comentario: String(c.comentario).trim().slice(0, 300) }));
  return {
    ultimas_sesiones: ultimas,
    ...(notasSesion.length ? { notas_de_sesion: notasSesion } : {}),
    ...(comentariosSesion.length ? { comentarios_de_sesion: comentariosSesion } : {}), esfuerzo_ultimas_2_semanas: esfuerzo, ultimos_checkins: ultimosCheckins, tendencias,
    ...(variasMaquinas.length ? { usa_mas_de_una_maquina_en: variasMaquinas.slice(0, 10).map(nombre), nota_maquinas: 'El mismo ejercicio en otra máquina pesa distinto: un cambio de kilos entre máquinas no es subir ni bajar de fuerza.' } : {}),
    ejercicios_favoritos: (respuestas.favoritos || []).map(nombre), ejercicios_evitados: (respuestas.prohibidos || []).map(nombre),
    ...(Object.keys(respuestas.reemplazos || {}).length ? { ejercicios_cambiados_para_siempre: Object.entries(respuestas.reemplazos).slice(-15).map(([de, a]) => `${nombre(de)} por ${nombre(a)}`) } : {}),
    ...(listaOrdenes(respuestas).length ? { orden_fijo_de_ejercicios: listaOrdenes(respuestas).map(o => ({ dia: o.plantilla, orden: o.ids.map(nombre) })) } : {}),
    ...(respuestas.cardio_fijo?.nombre ? { cardio_fijo_siempre: `${respuestas.cardio_fijo.nombre} ${respuestas.cardio_fijo.minutos} minutos a ritmo ${respuestas.cardio_fijo.ritmo}, suave en los días de pierna` } : {}),
  };
}
