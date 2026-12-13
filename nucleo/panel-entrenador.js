// Panel del entrenador (docs/57-entrenador.md): lo que necesita para decidir sobre cada alumno, y las instrucciones que
// le deja a la IA del alumno. Lógica pura: la usan la función del servidor `entrenador`, el resumen que lee la IA
// (nucleo/mcp.js: ver_resumen) y la app.
//
// Qué se muestra y por qué:
//  1. Asistencia de las últimas 2 semanas contra el plan (lo que más pesa para decidir si el plan calza con su vida).
//  2. Cómo se sintió, el esfuerzo anotado y la tendencia de los ejercicios principales (si progresa o se estancó).
//  3. Notas de sesión: dolor, técnica rota y lo marcado "Que la vea mi entrenador".
//  4. Alertas ordenadas: primero lo urgente (dolor que preocupa), después lo que conviene revisar.
// Nada de ciclo menstrual, medidas del cuerpo ni fotos: el alumno no los comparte con el entrenador.
import { estadoDelPlan } from './registrado.js';
import { sumarDias, nombreDia } from './agenda.js';
import { contextoIA } from './contexto-ia.js';
import { semanaPorMusculo, lunesDe } from './volumen-semana.js';

const HECHAS = new Set(['hecha', 'recuperada', 'adelantada', 'hecha_sin_registro']);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fechaChile = iso => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
const entre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const n = v => (v == null || v === '' ? null : Number(v));
const kg = v => String(Math.round(Number(v) * 100) / 100).replace('.', ',');
/** "jueves 26 de noviembre": como se nombra un día en el panel y en lo que lee la IA. */
export const diaLargo = f => `${nombreDia(f)} ${Number(f.slice(8))} de ${MESES[Number(f.slice(5, 7)) - 1]}`;

/** La versión y el texto que acepta el alumno al vincularse (la base pide esta versión: version_consentimiento_entrenador). */
export const VERSION_CONSENTIMIENTO_ENTRENADOR = 'entrenador_v1';
export const QUE_VE_EL_ENTRENADOR = Object.freeze({
  ve: ['Tus sesiones anotadas: ejercicios, pesos, repeticiones y esfuerzo', 'Tu plan y los días que entrenaste o faltaste',
    'Cómo te sentiste en cada sesión, tus notas y tus comentarios', 'Tus check-ins semanales', 'Las molestias y lesiones que registraste'],
  no_ve: ['Tu ciclo menstrual', 'Tus medidas del cuerpo', 'Tus fotos', 'Tu conversación con el coach'],
  ademas: 'Tu entrenador puede revisarlos en Entreno o con su propia IA conectada a Entreno (por ejemplo ChatGPT o Claude), y dejarle instrucciones a tu coach con IA; las ves aquí. Nada cambia tu plan sin que lo aceptes. Puedes terminar el vínculo cuando quieras: desde ese momento deja de ver tus datos.',
});

export const ALCANCES = Object.freeze({ siempre: 'Siempre', proxima_sesion: 'Solo la próxima sesión', fecha: 'Solo ese día' });
export const LARGO_INSTRUCCION = 600;

/**
 * Las sesiones del historial (datos.historial) como las lee el núcleo de la app: con fecha y sin origen las anotadas en Entreno.
 * @param {any[]} [historial]
 * @returns {any[]}
 */
export function sesionesDelHistorial(historial = []) {
  return historial.map(s => ({ ...s, fecha: s.fecha || (s.inicio ? fechaChile(s.inicio) : null), origen: s.origen === 'app' ? undefined : s.origen }))
    .filter(s => s.fecha);
}

// ── Instrucciones ──────────────────────────────────────────────────────────

/**
 * Revisa una instrucción antes de guardarla. Devuelve el error para mostrar o null.
 * @param {any} i {texto, alcance, fecha?, hasta?, ejercicio_id?}
 * @param {{hoy?: string, indice?: any}} [opciones]
 */
export function validarInstruccion(i = {}, { hoy, indice } = {}) {
  const texto = String(i.texto ?? '').trim();
  if (texto.length < 3) return 'Escribe la instrucción.';
  if (texto.length > LARGO_INSTRUCCION) return `La instrucción puede tener hasta ${LARGO_INSTRUCCION} caracteres.`;
  if (!ALCANCES[i.alcance || 'siempre']) return 'Elige cuándo vale la instrucción.';
  const fecha = /^\d{4}-\d{2}-\d{2}$/;
  if (i.alcance === 'fecha' && !fecha.test(i.fecha || '')) return 'Elige el día.';
  if (i.alcance === 'fecha' && hoy && i.fecha < hoy) return 'Ese día ya pasó.';
  if (i.hasta != null && i.hasta !== '' && !fecha.test(i.hasta)) return 'La fecha de término no es válida.';
  if (i.hasta && hoy && i.hasta < hoy) return 'La fecha de término ya pasó.';
  if (i.ejercicio_id && indice && !indice.porId.has(i.ejercicio_id)) return 'Ese ejercicio no está en el catálogo.';
  return null;
}

/**
 * Las instrucciones que valen hoy.
 * @param {any[]} instrucciones filas de instrucciones_entrenador
 * @param {{hoy?: string, ultimaSesion?: string | null}} [opciones] ultimaSesion: cuándo se guardó la última sesión del
 *   alumno (sesiones.creado, ISO): una de "la próxima sesión" vale hasta que se guarde una sesión después de escrita
 *   (durante esa sesión todavía vale).
 */
export function instruccionesVigentes(instrucciones = [], { hoy, ultimaSesion = null } = {}) {
  return instrucciones.filter(i => {
    if (i.activa === false) return false;
    if (i.alcance === 'fecha') return i.fecha === hoy;
    if (i.alcance === 'proxima_sesion') return !ultimaSesion || Date.parse(ultimaSesion) <= Date.parse(i.creado);
    return !i.hasta || i.hasta >= hoy;
  }).sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
}

/**
 * Lo que recibe la IA del alumno en ver_resumen: el texto, de qué ejercicio habla y hasta cuándo vale. Sin ids.
 * @param {any[]} [vigentes]
 * @param {any} [indice]
 */
export function instruccionesParaIA(vigentes = [], indice) {
  return vigentes.map(i => ({
    instruccion: String(i.texto).trim(),
    ...(i.ejercicio_id ? { ejercicio: indice?.porId.get(i.ejercicio_id)?.nombre || i.ejercicio_id } : {}),
    vale: i.alcance === 'fecha' ? 'solo hoy' : i.alcance === 'proxima_sesion' ? 'solo en la próxima sesión' : i.hasta ? `hasta el ${diaLargo(i.hasta)}` : 'hasta que tu entrenador la quite',
    desde: i.creado ? diaLargo(fechaChile(i.creado)) : null,
  }));
}

/** Las instrucciones de un ejercicio, para mostrarlas en su tarjeta durante la sesión. */
export const instruccionesDeEjercicio = (vigentes = [], ejercicioId) => vigentes.filter(i => i.ejercicio_id === ejercicioId);

// ── Resumen de un alumno ───────────────────────────────────────────────────

/**
 * Asistencia de los últimos `dias` días (sin contar hoy) contra el plan.
 * @param {any} plan
 * @param {any[]} sesiones
 * @param {{hoy: string, dias?: number, marcas?: object}} opciones
 */
export function asistencia(plan, sesiones, { hoy, dias = 14, marcas = {} } = {}) {
  const desde = sumarDias(hoy, -dias);
  const enVentana = s => s.fecha >= desde && s.fecha < hoy && (s.series || []).some(x => x.tipo !== 'calentamiento');
  const hechasTotal = sesiones.filter(enVentana).length;
  if (!plan?.dias?.length) return { planificadas: 0, hechas: 0, porcentaje: null, sesiones: hechasTotal, faltas: [] };
  const reg = estadoDelPlan(plan, sesiones, { hoy, marcas });
  const del = plan.dias.filter(d => d.fecha >= desde && d.fecha < hoy && d.ejercicios?.length && d.firme !== false);
  const hechas = del.filter(d => HECHAS.has(reg.porDia.get(d.fecha)?.t));
  const faltas = del.filter(d => !HECHAS.has(reg.porDia.get(d.fecha)?.t)).map(d => ({ fecha: d.fecha, foco: d.foco || null }));
  return { planificadas: del.length, hechas: hechas.length, porcentaje: del.length ? Math.round((hechas.length / del.length) * 100) : null, sesiones: hechasTotal, faltas };
}

const NIVELES = { urgente: 0, atento: 1, bien: 2 };

/**
 * Alertas para el entrenador, de la más urgente a la menos. Cada una: {nivel: 'urgente' | 'atento', tipo, texto, fecha?}.
 * @param {any} datos {plan, sesiones, notas, asist, c (el resultado de contextoIA), hoy, indice}
 */
export function alertasAlumno(/** @type {any} */ { plan, sesiones, notas = [], asist, c, hoy, indice }) {
  const alertas = [];
  const nombre = id => indice?.porId.get(id)?.nombre || id;
  const desde14 = sumarDias(hoy, -14);
  // 1. Dolor o molestia que preocupa en las notas de las últimas 2 semanas.
  for (const x of notas.filter(x => String(x.fecha) >= desde14)) {
    const r = x.respuestas || {};
    if (r.molestia === 'me_preocupa' || n(r.dolor) >= 4) {
      alertas.push({ nivel: 'urgente', tipo: 'dolor', fecha: x.fecha,
        texto: `Dolor${r.dolor_zona ? ` en ${r.dolor_zona}` : ''}${r.dolor != null ? ` (${r.dolor}/10)` : ''} en ${nombre(x.ejercicio_id)}, ${diaLargo(x.fecha)}` });
    } else if (r.forma === 'rota') {
      alertas.push({ nivel: 'atento', tipo: 'tecnica', fecha: x.fecha, texto: `Técnica rota en ${nombre(x.ejercicio_id)}, ${diaLargo(x.fecha)}` });
    }
  }
  // 2. Días sin entrenar.
  const ultima = sesiones.filter(s => (s.series || []).some(x => x.tipo !== 'calentamiento')).map(s => s.fecha).sort().at(-1);
  const sinEntrenar = ultima ? entre(ultima, hoy) : null;
  if (plan?.dias?.length && (sinEntrenar == null || sinEntrenar >= 7)) {
    alertas.push({ nivel: sinEntrenar == null || sinEntrenar >= 14 ? 'urgente' : 'atento', tipo: 'sin_entrenar',
      texto: sinEntrenar == null ? 'No ha anotado ninguna sesión' : `Lleva ${sinEntrenar} días sin anotar una sesión` });
  }
  // 3. Asistencia baja.
  if (asist?.planificadas >= 3 && asist.porcentaje < 50) {
    alertas.push({ nivel: 'atento', tipo: 'asistencia', texto: `Hizo ${asist.hechas} de ${asist.planificadas} sesiones en 2 semanas` });
  }
  // 4. Sesiones que se sintieron brutales.
  const brutales = (c?.ultimas_sesiones || []).slice(0, 4).filter(s => s.se_sintio === 'brutal').length;
  if (brutales >= 2) alertas.push({ nivel: 'atento', tipo: 'brutal', texto: `${brutales} de sus últimas 4 sesiones se sintieron brutales` });
  // 5. Al fallo sin que el plan lo pida.
  const fallo = c?.esfuerzo_ultimas_2_semanas?.al_fallo_sin_pedirlo || 0;
  if (fallo >= 3) alertas.push({ nivel: 'atento', tipo: 'fallo', texto: `${fallo} series al fallo sin que el plan lo pidiera en 2 semanas` });
  // 6. Un ejercicio principal que baja.
  for (const t of (c?.tendencias || []).filter(t => t.tendencia === 'baja')) {
    alertas.push({ nivel: 'atento', tipo: 'baja', texto: `${t.ejercicio} viene bajando (${kg(Math.abs(t.kg_por_semana))} kg por semana de máximo estimado)` });
  }
  // 7. Check-in con poca energía o mal sueño.
  const ck = c?.ultimos_checkins?.[0];
  if (ck && (n(ck.energia) != null && n(ck.energia) <= 2 || ck.sueno === 'mal')) {
    alertas.push({ nivel: 'atento', tipo: 'checkin', texto: `Último check-in: ${[n(ck.energia) <= 2 ? `energía ${ck.energia} de 5` : null, ck.sueno === 'mal' ? 'durmió mal' : null].filter(Boolean).join(', ')}` });
  }
  // 8. Sin plan o el bloque termina pronto.
  if (!plan?.dias?.length) alertas.push({ nivel: 'atento', tipo: 'sin_plan', texto: 'No tiene un plan activo' });
  else {
    const fin = plan.dias.map(d => d.fecha).sort().at(-1);
    if (fin >= hoy && entre(hoy, fin) <= 6) alertas.push({ nivel: 'atento', tipo: 'fin_bloque', fecha: fin, texto: `Su bloque termina el ${diaLargo(fin)}` });
    else if (fin < hoy) alertas.push({ nivel: 'atento', tipo: 'fin_bloque', fecha: fin, texto: `Su bloque terminó el ${diaLargo(fin)}` });
  }
  return alertas.sort((a, b) => NIVELES[a.nivel] - NIVELES[b.nivel] || String(b.fecha || '').localeCompare(String(a.fecha || '')));
}

/**
 * Lo que se ve de un alumno en la lista del panel: una fila para comparar a varios de un vistazo.
 * @param {any} datos {historial, plan, contexto: {sensaciones, checkins, notas, comentarios}, respuestas, marcas, instrucciones, ultimaSesion, hoy, indice}
 */
export function resumenAlumno(/** @type {any} */ { historial = [], plan = null, contexto = {}, respuestas = {}, marcas = {}, instrucciones = [], ultimaSesion = null, hoy, indice }) {
  const sesiones = sesionesDelHistorial(historial);
  const c = contextoIA({ historial, ...contexto, indice, hoy, respuestas, plan });
  const asist = asistencia(plan, sesiones, { hoy, marcas });
  const semana = asistencia(plan, sesiones, { hoy: sumarDias(hoy, 1), dias: entre(lunesDe(hoy), hoy) + 1, marcas });
  const alertas = alertasAlumno({ plan, sesiones, notas: contexto.notas || [], asist, c, hoy, indice });
  const ultima = sesiones.filter(s => (s.series || []).some(x => x.tipo !== 'calentamiento')).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const registro = plan?.dias?.length ? estadoDelPlan(plan, sesiones, { hoy, marcas }) : null;
  const proxima = (plan?.dias || []).filter(d => d.fecha >= hoy && !HECHAS.has(registro?.porDia.get(d.fecha)?.t) && d.ejercicios?.length).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  return {
    estado: alertas[0]?.nivel || 'bien',
    alertas,
    ultima_sesion: ultima ? { fecha: ultima.fecha, titulo: ultima.titulo || null, hace_dias: entre(ultima.fecha, hoy) } : null,
    proxima_sesion: proxima ? { fecha: proxima.fecha, foco: proxima.foco || null } : null,
    asistencia_14_dias: asist,
    semana_actual: { hechas: semana.hechas, planificadas: semana.planificadas },
    esfuerzo: c.esfuerzo_ultimas_2_semanas,
    sensaciones: c.ultimas_sesiones.map(s => s.se_sintio).filter(Boolean),
    tendencias: c.tendencias,
    ultimo_checkin: c.ultimos_checkins[0] || null,
    objetivo: plan?.objetivo || respuestas.objetivo || null,
    instrucciones_activas: instruccionesVigentes(instrucciones, { hoy, ultimaSesion }).length,
  };
}

/**
 * Una sesión hecha, ejercicio por ejercicio, contra lo que pedía el plan ese día.
 * @param {any} sesion
 * @param {any} plan
 * @param {any} [indice]
 */
export function sesionContraPlan(sesion, plan, indice) {
  const dia = (plan?.dias || []).find(d => d.fecha === sesion.fecha);
  const pedido = new Map((dia?.ejercicios || []).map(e => [e.ejercicio_id, e]));
  const grupos = new Map();
  for (const x of [...(sesion.series || [])].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))) {
    const id = x.ejercicio_id || x.ejercicio_nombre;
    (grupos.get(id) || grupos.set(id, []).get(id)).push(x);
  }
  const ejercicios = [...grupos].map(([id, xs]) => {
    const p = pedido.get(id), trabajo = xs.filter(x => x.tipo !== 'calentamiento');
    return {
      ejercicio: indice?.porId.get(id)?.nombre || xs[0].ejercicio_nombre || id, ejercicio_id: xs[0].ejercicio_id || null,
      series: trabajo.map(x => ({ kg: n(x.carga_kg), reps: n(x.reps), rir: x.rir != null ? n(x.rir) : x.rpe != null ? 10 - n(x.rpe) : null,
        ...(x.duracion_seg ? { seg: n(x.duracion_seg) } : {}), ...(x.distancia_m ? { m: n(x.distancia_m) } : {}), ...(x.tipo && x.tipo !== 'efectiva' ? { tipo: x.tipo } : {}) })),
      ...(p ? { pedido: { series: p.series, reps_min: p.reps_min, reps_max: p.reps_max, rir: p.rir ?? null, kg: p.carga_kg ?? null } } : { fuera_del_plan: Boolean(dia) }),
    };
  });
  const hechos = new Set(grupos.keys());
  const saltados = (dia?.ejercicios || []).filter(e => !hechos.has(e.ejercicio_id)).map(e => indice?.porId.get(e.ejercicio_id)?.nombre || e.nombre || e.ejercicio_id);
  return { fecha: sesion.fecha, titulo: sesion.titulo || dia?.foco || null, duracion_min: sesion.duracion_min ?? null, comentario: sesion.comentario || null,
    foco_del_plan: dia?.foco || null, ejercicios, saltados };
}

/**
 * La ficha completa de un alumno: el resumen más las sesiones recientes contra el plan, el volumen de la semana por
 * músculo, los próximos días, las notas y las instrucciones.
 * @param {any} datos lo mismo que resumenAlumno, más lesiones
 */
export function detalleAlumno(datos, ampliar = false) {
  const { historial = [], plan = null, contexto = {}, respuestas = {}, instrucciones = [], ultimaSesion = null, lesiones = [], hoy, indice } = datos;
  const sesiones = sesionesDelHistorial(historial);
  const resumen = resumenAlumno(datos);
  const registro = ampliar && plan?.dias?.length ? estadoDelPlan(plan, sesiones, { hoy, marcas: datos.marcas || {} }) : null;
  const c = contextoIA({ historial, ...contexto, indice, hoy, respuestas, plan });
  const series = sesiones.flatMap(s => (s.series || []).filter(x => x.tipo !== 'calentamiento').map(x => ({ ...x, fecha: s.fecha })));
  let volumen = null;
  try { volumen = indice ? semanaPorMusculo({ series, plan, indice, hoy }) : null; } catch { volumen = null; }
  const comentarios = new Map((contexto.comentarios || []).map(k => [k.fecha, k.comentario]));
  return {
    ...resumen,
    ...(ampliar ? { semanas_historial: 12 } : {}),
    sesiones_recientes: [...sesiones].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, ampliar ? 96 : 8)
      .map(s => ({ ...sesionContraPlan({ ...s, comentario: s.comentario || comentarios.get(s.fecha) }, plan, indice), se_sintio: c.ultimas_sesiones.find(u => u.fecha === s.fecha)?.se_sintio || null })),
    volumen_semana: volumen,
    proximos_dias: (plan?.dias || []).filter(d => d.fecha >= hoy && d.ejercicios?.length).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, ampliar ? Infinity : 7)
      .map(d => ({ ...(ampliar ? { opcional: d.firme === false, realizada: HECHAS.has(registro?.porDia.get(d.fecha)?.t) } : {}), fecha: d.fecha, foco: d.foco || null, ejercicios: d.ejercicios.map(e => ({ ejercicio: indice?.porId.get(e.ejercicio_id)?.nombre || e.nombre || e.ejercicio_id, ejercicio_id: e.ejercicio_id,
        series: e.series, reps_min: e.reps_min, reps_max: e.reps_max, rir: e.rir ?? null, kg: e.carga_kg ?? null })) })),
    notas: c.notas_de_sesion || [],
    comentarios: c.comentarios_de_sesion || [],
    checkins: c.ultimos_checkins,
    molestias: lesiones.filter(l => l.activa !== false).map(l => ({ zona: l.region, tipo: l.tipo, intensidad: l.intensidad ?? null, desde: l.desde || null })),
    plan: plan ? { inicio: plan.inicio, fin: plan.dias.map(d => d.fecha).sort().at(-1) || null, semanas: plan.semanas, semana_descarga: plan.semana_descarga ?? null, objetivo: plan.objetivo } : null,
    instrucciones: instrucciones.filter(i => i.activa !== false).map(i => ({ ...i, vigente: instruccionesVigentes([i], { hoy, ultimaSesion }).length > 0 })),
  };
}
