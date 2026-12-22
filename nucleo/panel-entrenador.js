// Panel del entrenador (docs/57-entrenador.md): lo que necesita para decidir sobre cada alumno, y las instrucciones que
// le deja a la IA del alumno. Lógica pura: la usan la función del servidor `entrenador`, el resumen que lee la IA
// (nucleo/mcp.js: ver_resumen) y la app.
//
// Qué se muestra y por qué:
//  1. Asistencia de las últimas 2 semanas contra el plan (lo que más pesa para decidir si el plan calza con su vida).
//  2. Cómo se sintió, el esfuerzo anotado y la tendencia de los ejercicios principales (si progresa o se estancó).
//  3. Notas de sesión: dolor, técnica rota y lo marcado "Que la vea mi entrenador".
//  4. Alertas ordenadas: primero lo urgente (dolor que preocupa), después lo que conviene revisar.
//  5. Qué decidir hoy: de las alertas salen hasta 3 decisiones, cada una con su dato y una instrucción lista para
//     revisar (decisionesAlumno, decidirHoy). La app las calcula con lo que ya trae cada alumno, sin otra consulta.
// Nada de ciclo menstrual, medidas del cuerpo ni fotos: el alumno no los comparte con el entrenador.
import { estadoDelPlan } from './registrado.js';
import { sumarDias, nombreDia } from './agenda.js';
import { contextoIA, reconocerDescarga } from './contexto-ia.js';
import { semanaPorMusculo, musculosContraFranja, lunesDe } from './volumen-semana.js';
import { porSesion } from './progreso-ejercicio.js';
import { deMaquinaActual } from './maquinas.js';
import { esAsistido } from './catalogo.js';
import { NOMBRE_ZONA } from './motor-plan.js';

const HECHAS = new Set(['hecha', 'recuperada', 'adelantada', 'hecha_sin_registro']);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fechaChile = iso => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
const entre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const n = v => (v == null || v === '' ? null : Number(v));
const kg = v => String(Math.round(Number(v) * 100) / 100).replace('.', ',');
/** "jueves 26 de noviembre": como se nombra un día en el panel y en lo que lee la IA. */
export const diaLargo = f => `${nombreDia(f)} ${Number(f.slice(8))} de ${MESES[Number(f.slice(5, 7)) - 1]}`;
/** "miércoles 16, viernes 18 y lunes 21 de diciembre": el mes se dice una vez si es el mismo. */
const variosDias = fs => fs.map((f, i) => (fs[i + 1]?.slice(0, 7) === f.slice(0, 7) ? `${nombreDia(f)} ${Number(f.slice(8))}` : diaLargo(f))).join(', ').replace(/, ([^,]*)$/, ' y $1');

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
  if (!plan?.dias?.length) return { planificadas: 0, hechas: 0, porcentaje: null, sesiones: hechasTotal, faltas: [], faltas_seguidas: 0 };
  const reg = estadoDelPlan(plan, sesiones, { hoy, marcas });
  const del = plan.dias.filter(d => d.fecha >= desde && d.fecha < hoy && d.ejercicios?.length && d.firme !== false);
  const hechas = del.filter(d => HECHAS.has(reg.porDia.get(d.fecha)?.t));
  const faltas = del.filter(d => !HECHAS.has(reg.porDia.get(d.fecha)?.t)).map(d => ({ fecha: d.fecha, foco: d.foco || null }));
  // Cuántas de las últimas sesiones del plan, contando hacia atrás desde ayer, quedaron sin hacer.
  const ordenados = [...del].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const hasta = ordenados.findIndex(d => HECHAS.has(reg.porDia.get(d.fecha)?.t));
  return { planificadas: del.length, hechas: hechas.length, porcentaje: del.length ? Math.round((hechas.length / del.length) * 100) : null, sesiones: hechasTotal, faltas,
    faltas_seguidas: hasta < 0 ? ordenados.length : hasta };
}

/**
 * Semana por semana (de lunes a domingo, la más antigua primero): cuántas sesiones del plan tocaban y cuántas hizo.
 * De la semana en curso se cuenta lo que tocaba hasta hoy. El plan activo es uno solo: en las semanas anteriores a su
 * inicio no se sabe cuántas tocaban (planificadas: null) y se muestran las sesiones anotadas.
 * @param {any} plan
 * @param {any[]} sesiones con fecha
 * @param {{hoy: string, semanas?: number, marcas?: object}} opciones
 * @returns {{lunes: string, planificadas: number | null, hechas: number, sesiones: number, en_curso: boolean, descarga: boolean}[]}
 */
export function cumplimientoSemanal(plan, sesiones = [], { hoy, semanas = 8, marcas = {} } = {}) {
  const dias = (plan?.dias || []).filter(d => d.ejercicios?.length && d.firme !== false);
  const primero = dias.map(d => d.fecha).sort()[0];
  const reg = dias.length ? estadoDelPlan(plan, sesiones, { hoy, marcas }) : null;
  const esDescarga = reconocerDescarga(plan), hecha = d => HECHAS.has(reg.porDia.get(d.fecha)?.t);
  const filas = Array.from({ length: semanas }, (_, i) => {
    const lunes = sumarDias(lunesDe(hoy), -7 * (semanas - 1 - i)), domingo = sumarDias(lunes, 6);
    const suyos = dias.filter(d => d.fecha >= lunes && d.fecha <= domingo && (d.fecha < hoy || hecha(d) || d.fecha === hoy));
    return { lunes, planificadas: primero && domingo >= primero ? suyos.length : null, hechas: suyos.filter(hecha).length,
      sesiones: new Set(sesiones.filter(s => s.fecha >= lunes && s.fecha <= domingo).map(s => s.fecha)).size,
      en_curso: hoy >= lunes && hoy <= domingo, descarga: suyos.length > 0 && suyos.every(esDescarga) };
  });
  // Las semanas vacías de antes de su primera sesión no dicen nada.
  const desde = filas.findIndex(f => f.sesiones || f.planificadas != null);
  return desde < 0 ? [] : filas.slice(desde);
}

/**
 * Cuántas sesiones seguidas lleva sin superar su mejor marca (nucleo/progreso-ejercicio.js: porSesion, de la más
 * antigua a la más nueva). Con peso manda el máximo estimado; sin peso, las repeticiones. null si no se puede comparar.
 */
export function sesionesSinSubir(filas = []) {
  const campo = filas.every(f => f.e1rm != null) ? 'e1rm' : filas.every(f => f.peso == null && f.reps != null) ? 'reps' : null;
  if (!campo || filas.length < 2) return null;
  let mejor = 0;
  filas.forEach((f, i) => { if (f[campo] > filas[mejor][campo]) mejor = i; });
  return { veces: filas.length - 1 - mejor, mejor: filas[mejor].fecha, campo };
}
export const SIN_SUBIR = 3;

/** Los ejercicios principales (los 5 con más series en 8 semanas) que llevan 3 sesiones o más sin subir, el peor primero. */
function estancados(sesiones, plan, { hoy, indice }) {
  const esDescarga = reconocerDescarga(plan);
  // En la semana de descarga no se busca subir: no hay nada que decidir.
  const estaSemana = (plan?.dias || []).filter(d => d.ejercicios?.length && lunesDe(d.fecha) === lunesDe(hoy));
  if (estaSemana.length && estaSemana.every(esDescarga)) return [];
  const desde = sumarDias(hoy, -56);
  const series = deMaquinaActual(sesiones.filter(s => s.fecha >= desde && s.fecha <= hoy && !esDescarga(s))
    .flatMap(s => (s.series || []).filter(x => x.tipo !== 'calentamiento' && x.ejercicio_id).map(x => ({ ...x, fecha: s.fecha }))));
  const veces = new Map();
  for (const x of series) if (Number(x.reps) > 0) veces.set(x.ejercicio_id, (veces.get(x.ejercicio_id) || 0) + 1);
  return [...veces].filter(([id]) => !esAsistido(indice?.porId.get(id))).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => {
    const filas = porSesion(series, id), r = sesionesSinSubir(filas), ultima = filas.at(-1);
    return r && r.veces >= SIN_SUBIR && entre(ultima.fecha, hoy) <= 14 ? { id, ...r, ultima } : null;
  }).filter(Boolean).sort((a, b) => b.veces - a.veces);
}

export const ESFUERZO_DE_MAS = 1.5;
/**
 * Cuánto más se esforzó de lo que pedía el plan: el promedio de reserva pedida menos reserva anotada, en las series
 * normales con los dos datos. null con menos de 4 series.
 * @param {any} s el resultado de sesionContraPlan
 */
export function esfuerzoDeMas(s) {
  const pares = (s?.ejercicios || []).flatMap(e => (e.pedido?.rir == null ? [] : e.series.filter(x => x.rir != null && !x.tipo).map(x => [Number(e.pedido.rir), x.rir])));
  if (pares.length < 4) return null;
  const media = i => pares.reduce((a, p) => a + p[i], 0) / pares.length;
  return { series: pares.length, pedida: media(0), anotada: media(1), diferencia: media(0) - media(1) };
}

const NIVELES = { urgente: 0, atento: 1, bien: 2 };

/**
 * Alertas para el entrenador, de la más urgente a la menos. Cada una: {nivel: 'urgente' | 'atento', tipo, texto, fecha?}
 * y, si habla de un ejercicio, ejercicio_id y ejercicio (para preparar la instrucción).
 * @param {any} datos {plan, sesiones, notas, asist, c (el resultado de contextoIA), hoy, indice}
 */
export function alertasAlumno(/** @type {any} */ { plan, sesiones, notas = [], asist, c, hoy, indice }) {
  const alertas = [];
  const nombre = id => indice?.porId.get(id)?.nombre || id;
  const desde14 = sumarDias(hoy, -14), desde7 = sumarDias(hoy, -7);
  const zona = z => NOMBRE_ZONA[z] || z;
  // 1. Dolor o molestia que preocupa en las notas de las últimas 2 semanas.
  for (const x of notas.filter(x => String(x.fecha) >= desde14)) {
    const r = x.respuestas || {}, de = { fecha: x.fecha, ejercicio_id: x.ejercicio_id || null, ejercicio: nombre(x.ejercicio_id), ...(r.dolor_zona ? { zona: zona(r.dolor_zona) } : {}) };
    if (r.molestia === 'me_preocupa' || n(r.dolor) >= 4) {
      alertas.push({ nivel: 'urgente', tipo: 'dolor', ...de,
        texto: `Dolor${r.dolor_zona ? ` en ${zona(r.dolor_zona)}` : ''}${r.dolor != null ? ` (${r.dolor}/10)` : ''} en ${nombre(x.ejercicio_id)}, ${diaLargo(x.fecha)}` });
    } else if (r.forma === 'rota') {
      alertas.push({ nivel: 'atento', tipo: 'tecnica', ...de, texto: `Técnica rota en ${nombre(x.ejercicio_id)}, ${diaLargo(x.fecha)}` });
    } else if (String(x.fecha) >= desde7 && (r.molestia === 'leve' || n(r.dolor) > 0)) {
      alertas.push({ nivel: 'atento', tipo: 'molestia', ...de,
        texto: `Molestia leve${r.dolor_zona ? ` en ${zona(r.dolor_zona)}` : ''}${n(r.dolor) > 0 ? ` (${r.dolor}/10)` : ''} en ${nombre(x.ejercicio_id)}, ${diaLargo(x.fecha)}` });
    }
  }
  // 2. Días sin entrenar.
  const ultima = sesiones.filter(s => (s.series || []).some(x => x.tipo !== 'calentamiento')).map(s => s.fecha).sort().at(-1);
  const sinEntrenar = ultima ? entre(ultima, hoy) : null;
  if (plan?.dias?.length && (sinEntrenar == null || sinEntrenar >= 7)) {
    alertas.push({ nivel: sinEntrenar == null || sinEntrenar >= 14 ? 'urgente' : 'atento', tipo: 'sin_entrenar',
      texto: sinEntrenar == null ? 'No ha anotado ninguna sesión' : `Lleva ${sinEntrenar} días sin anotar una sesión` });
  }
  // Faltó a las últimas sesiones del plan (y no entrenó otra cosa después).
  const ultimaFalta = asist?.faltas?.map(f => f.fecha).sort().at(-1);
  if (ultima && asist?.faltas_seguidas >= 2 && ultima < ultimaFalta) {
    const fechas = asist.faltas.map(f => f.fecha).sort().slice(-asist.faltas_seguidas);
    alertas.push({ nivel: 'atento', tipo: 'faltas', fecha: ultimaFalta, veces: fechas.length,
      texto: `Sin registro en sus últimas ${fechas.length} sesiones del plan: ${variosDias(fechas.slice(-3))}` });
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
  // La última sesión terminó mucho más cerca del fallo que lo pedido.
  const reciente = sesiones.filter(s => s.fecha >= desde7 && s.fecha <= hoy).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const demas = reciente && !reconocerDescarga(plan)(reciente) ? esfuerzoDeMas(sesionContraPlan(reciente, plan, indice)) : null;
  if (demas?.diferencia >= ESFUERZO_DE_MAS) {
    const uno = v => String(Math.round(v * 10) / 10).replace('.', ',');
    alertas.push({ nivel: 'atento', tipo: 'esfuerzo_de_mas', fecha: reciente.fecha,
      texto: `El ${diaLargo(reciente.fecha)} terminó con RIR ${uno(demas.anotada)} en promedio y el plan pedía ${uno(demas.pedida)} (${demas.series} series)` });
  }
  // 6. Un ejercicio principal que baja.
  for (const t of (c?.tendencias || []).filter(t => t.tendencia === 'baja')) {
    alertas.push({ nivel: 'atento', tipo: 'baja', ejercicio: t.ejercicio, ejercicio_id: indice?.ejercicios?.find(e => e.nombre === t.ejercicio)?.id || null, texto: `${t.ejercicio} viene bajando (${kg(Math.abs(t.kg_por_semana))} kg por semana de máximo estimado)` });
  }
  // Un ejercicio principal que no sube. Si ya viene bajando, lo dice la alerta anterior.
  for (const x of estancados(sesiones, plan, { hoy, indice }).filter(x => !alertas.some(a => a.tipo === 'baja' && a.ejercicio === nombre(x.id))).slice(0, 2)) {
    const mejorSerie = [...x.ultima.series].sort((a, b) => Number(b.carga_kg || 0) - Number(a.carga_kg || 0) || Number(b.reps) - Number(a.reps))[0];
    alertas.push({ nivel: 'atento', tipo: 'sin_subir', fecha: x.ultima.fecha, ejercicio_id: x.id, ejercicio: nombre(x.id), veces: x.veces,
      texto: `${nombre(x.id)} lleva ${x.veces} sesiones sin subir (la última, ${Number(mejorSerie.carga_kg) > 0 ? `${kg(mejorSerie.carga_kg)} kg por ` : ''}${mejorSerie.reps} repeticiones)` });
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
  const mes = asistencia(plan, sesiones, { hoy, dias: 28, marcas }), primerDia = (plan?.dias || []).map(d => d.fecha).sort()[0], hace28 = sumarDias(hoy, -28);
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
    // Con un bloque más nuevo que 4 semanas, se cuenta desde que partió.
    asistencia_28_dias: { hechas: mes.hechas, planificadas: mes.planificadas, sesiones: mes.sesiones, desde: primerDia > hace28 ? primerDia : hace28 },
    semana_actual: { hechas: semana.hechas, planificadas: semana.planificadas },
    esfuerzo: c.esfuerzo_ultimas_2_semanas,
    sensaciones: c.ultimas_sesiones.map(s => s.se_sintio).filter(Boolean),
    tendencias: c.tendencias,
    ultimo_checkin: c.ultimos_checkins[0] || null,
    objetivo: plan?.objetivo || respuestas.objetivo || null,
    instrucciones_activas: instruccionesVigentes(instrucciones, { hoy, ultimaSesion }).length,
    // Las que ya dejó, para no pedir de nuevo una decisión que ya tomó.
    instrucciones_recientes: instrucciones.filter(i => i.activa !== false && i.creado).slice(0, 10).map(i => ({ texto: i.texto, ejercicio_id: i.ejercicio_id || null, creado: i.creado })),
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
 * @param {any} datos lo mismo que resumenAlumno, más lesiones y derivados (para el rango de series de su nivel)
 */
export function detalleAlumno(datos, ampliar = false) {
  const { historial = [], plan = null, contexto = {}, respuestas = {}, instrucciones = [], ultimaSesion = null, lesiones = [], hoy, indice } = datos;
  const sesiones = sesionesDelHistorial(historial);
  const resumen = resumenAlumno(datos);
  const registro = ampliar && plan?.dias?.length ? estadoDelPlan(plan, sesiones, { hoy, marcas: datos.marcas || {} }) : null;
  const c = contextoIA({ historial, ...contexto, indice, hoy, respuestas, plan });
  const series = sesiones.flatMap(s => (s.series || []).filter(x => x.tipo !== 'calentamiento').map(x => ({ ...x, fecha: s.fecha })));
  const rango = datos.derivados?.series_rango || null;
  let volumen = null;
  try { volumen = indice ? semanaPorMusculo({ series, plan, indice, hoy }) : null; } catch { volumen = null; }
  const comentarios = new Map((contexto.comentarios || []).map(k => [k.fecha, k.comentario]));
  return {
    ...resumen,
    ...(ampliar ? { semanas_historial: 12, cumplimiento_semanal: cumplimientoSemanal(plan, sesiones, { hoy, marcas: datos.marcas || {} }),
      musculos_rango: rango && indice && series.length ? { rango, filas: musculosContraFranja({ series, indice, hoy, rango }).filas } : null } : {}),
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

// ── Qué decidir hoy ────────────────────────────────────────────────────────

const alHacer = a => (a.ejercicio ? ` al hacer ${a.ejercicio}` : ' al entrenar');
const enEjercicio = a => (a.ejercicio ? `En ${a.ejercicio}` : 'En ese ejercicio');
const PIDE_RESERVA = 'Recuérdale dejar las repeticiones de reserva que pide el plan. Si la primera serie sale más dura de lo pedido, que baje el peso cerca de un 5% en las que siguen.';
const VOLVER = 'Pregúntale qué le impidió entrenar. Si fue falta de tiempo, ofrécele mover la sesión a otro día o hacer una versión corta con los ejercicios principales. Que no intente recuperar todo de una vez.';

/**
 * Qué decisión sale de cada tipo de alerta. peso: cuánto importa (de más a menos). tema: de un mismo tema se muestra
 * solo la más importante de cada persona. La instrucción es un punto de partida: el entrenador la revisa y la guarda.
 */
export const DECISIONES = Object.freeze({
  dolor: { peso: 100, tema: 'dolor', titulo: 'Dolor que preocupa', decidir: '¿Cambias el ejercicio o le bajas la carga?', alcance: 'siempre',
    texto: a => `Si vuelve a sentir dolor${a.zona ? ` (${a.zona})` : ''}${alHacer(a)}, que pare y cambie a una variante que no le duela. Que no suba el peso hasta tener una sesión sin dolor.` },
  faltas: { peso: 90, tema: 'asistencia', titulo: a => (a.veces ? `Faltó ${a.veces} veces seguidas` : 'Faltó varias veces seguidas'), decidir: '¿Mueves sus días o acortas la sesión?', alcance: 'proxima_sesion', texto: () => VOLVER },
  sin_entrenar: { peso: 85, tema: 'asistencia', titulo: 'No está entrenando', decidir: '¿Cómo lo haces volver?', alcance: 'proxima_sesion',
    texto: () => 'Cuando vuelva, que parta con una sesión más corta y con menos peso que la última vez. Pregúntale qué días puede entrenar de verdad.' },
  sin_plan: { peso: 80, tema: 'plan', titulo: 'No tiene plan', decidir: '¿Qué plan le conviene?', alcance: 'proxima_sesion',
    texto: () => 'No tiene un plan activo. Ayúdale a armarlo con los días y el tiempo que de verdad tiene.' },
  asistencia: { peso: 75, tema: 'asistencia', titulo: 'Hace menos de la mitad del plan', decidir: '¿Le bajas los días por semana?', alcance: 'proxima_sesion',
    texto: () => 'Está haciendo menos de la mitad de las sesiones. Pregúntale qué días puede de verdad y ofrécele ajustar el plan a esos días.' },
  esfuerzo_de_mas: { peso: 70, tema: 'esfuerzo', titulo: 'Mucho más esfuerzo del pedido', decidir: '¿Le bajas el peso o lo dejas así?', alcance: 'proxima_sesion', texto: () => PIDE_RESERVA },
  tecnica: { peso: 65, tema: 'tecnica', titulo: 'Se le rompió la técnica', decidir: '¿Repite el peso o baja?', alcance: 'siempre',
    texto: a => `${enEjercicio(a)}, primero la técnica: el mismo peso o un poco menos hasta que marque que salió limpia.` },
  molestia: { peso: 60, tema: 'dolor', titulo: 'Anotó una molestia', decidir: '¿Sigue igual o cambias el ejercicio?', alcance: 'proxima_sesion',
    texto: a => `Pregúntale cómo sigue la molestia${a.zona ? ` (${a.zona})` : ''}${alHacer(a)}. Si aparece de nuevo, que no suba el peso y pruebe una variante más cómoda.` },
  brutal: { peso: 55, tema: 'esfuerzo', titulo: 'Sesiones demasiado duras', decidir: '¿Le bajas la exigencia?', alcance: 'proxima_sesion', texto: () => PIDE_RESERVA },
  fallo: { peso: 50, tema: 'esfuerzo', titulo: 'Llega al fallo sin que el plan lo pida', decidir: '¿Le pides más reserva?', alcance: 'proxima_sesion', texto: () => PIDE_RESERVA },
  baja: { peso: 48, tema: 'fuerza', titulo: 'Un ejercicio viene bajando', decidir: '¿Repite el peso o descansa más?', alcance: 'siempre',
    texto: a => `${enEjercicio(a)} viene bajando. Pregúntale cómo ha dormido y si algo le molesta, y que repita el peso o lo baje un poco antes de exigirse más.` },
  sin_subir: { peso: 45, tema: 'fuerza', titulo: a => (a.veces ? `${a.veces} sesiones sin subir` : 'Un ejercicio no sube'), decidir: '¿Cambias el estímulo o esperas?', alcance: 'siempre',
    texto: a => `${enEjercicio(a)}, antes de agregar peso que busque una repetición más con el mismo. Si no sale, que descanse 2 a 3 minutos entre series.` },
  checkin: { peso: 40, tema: 'energia', titulo: 'Semana con poca energía', decidir: '¿Le alivianas la semana?', alcance: 'proxima_sesion',
    texto: () => 'Si no llega con energía, ofrécele una sesión más corta y sin series al fallo.' },
  fin_bloque: { peso: 30, tema: 'plan', titulo: 'Cambio de bloque', decidir: '¿Qué cambia en el siguiente?', alcance: 'proxima_sesion',
    texto: () => 'Pregúntale qué le gustó y qué le costó de este bloque, y ayúdale a armar el siguiente.' },
});

const palabras = t => new Set(String(t || '').toLowerCase().match(/[a-záéíóúñü]{4,}/g) || []);
/**
 * Ya dejó una instrucción después de lo que pasó: una del mismo ejercicio o, si la decisión no es de un ejercicio, una
 * general que conserve al menos la mitad de lo preparado (el entrenador la puede editar). Ante la duda, sigue pendiente.
 */
function yaDecidida(alerta, texto, instrucciones, hoy) {
  const desde = alerta.fecha || sumarDias(hoy, -7), mias = [...palabras(texto)];
  return instrucciones.some(i => {
    if (!i.creado || (i.ejercicio_id || null) !== (alerta.ejercicio_id || null) || fechaChile(i.creado) < desde) return false;
    if (alerta.ejercicio_id) return true;
    const suyas = palabras(i.texto);
    return mias.filter(p => suyas.has(p)).length >= mias.length / 2;
  });
}

/**
 * Las decisiones de un alumno, la más importante primero: lo urgente antes y después por peso. Una por tema.
 * Sirve con el resumen de la lista y con la ficha.
 * @param {any} a
 * @param {{hoy: string}} opciones
 * @returns {{tipo: string, nivel: string, peso: number, titulo: string, dato: string, decidir: string, fecha: string | null, decidida: boolean, instruccion: {texto: string, alcance: string, ejercicio_id: string | null}}[]}
 */
export function decisionesAlumno(a, { hoy }) {
  const instrucciones = a?.instrucciones || a?.instrucciones_recientes || [], temas = new Set();
  return (a?.alertas || []).filter(x => DECISIONES[x.tipo]).map(x => {
    const d = DECISIONES[x.tipo], texto = d.texto(x);
    return { tipo: x.tipo, tema: d.tema, nivel: x.nivel, peso: d.peso, titulo: typeof d.titulo === 'function' ? d.titulo(x) : d.titulo, dato: x.texto, decidir: d.decidir,
      fecha: x.fecha || null, decidida: yaDecidida(x, texto, instrucciones, hoy), instruccion: { texto, alcance: d.alcance, ejercicio_id: x.ejercicio_id || null } };
  }).sort((x, y) => Number(x.decidida) - Number(y.decidida) || NIVELES[x.nivel] - NIVELES[y.nivel] || y.peso - x.peso || String(y.fecha || '').localeCompare(String(x.fecha || '')))
    .filter(x => !temas.has(x.tema) && temas.add(x.tema)).map(({ tema, ...x }) => x);
}

/**
 * "Qué decidir hoy": las decisiones pendientes más importantes entre todos los alumnos.
 * @param {any[]} alumnos la lista del panel
 * @param {{hoy: string, maximo?: number}} opciones
 */
export function decidirHoy(alumnos = [], { hoy, maximo = 3 }) {
  const todas = alumnos.filter(a => !a.error).flatMap(a => decisionesAlumno(a, { hoy }).filter(d => !d.decidida).map(d => ({ ...d, alumno: a.id, nombre: a.nombre })))
    .sort((x, y) => NIVELES[x.nivel] - NIVELES[y.nivel] || y.peso - x.peso || String(y.fecha || '').localeCompare(String(x.fecha || '')) || String(x.nombre).localeCompare(String(y.nombre), 'es'));
  return { decisiones: todas.slice(0, maximo), quedan: Math.max(0, todas.length - maximo) };
}

/** El motivo del color de un alumno, en una frase. */
export function motivoDelEstado(a, { hoy }) {
  const primera = decisionesAlumno(a, { hoy }).find(d => d.nivel === a.estado);
  if (primera) return primera.dato;
  if (a.alertas?.length) return a.alertas[0].texto;
  const m = a.asistencia_28_dias || a.asistencia_14_dias;
  return m?.planificadas && m.hechas / m.planificadas >= 0.8 ? 'Viene cumpliendo su plan' : 'Nada que revisar';
}

/** Lo que le toca hoy: {tipo: 'entreno' | 'hecho' | 'descanso' | 'sin_plan', texto}. */
export function queTocaHoy(a, { hoy }) {
  const p = a.proxima_sesion, u = a.ultima_sesion;
  if (u?.fecha === hoy) return { tipo: 'hecho', texto: `Ya entrenó${u.titulo ? `: ${u.titulo}` : ''}` };
  if (p?.fecha === hoy) return { tipo: 'entreno', texto: p.foco || 'Entrena' };
  if (p) return { tipo: 'descanso', texto: `Descansa. Sigue el ${entre(hoy, p.fecha) < 14 ? `${nombreDia(p.fecha)} ${Number(p.fecha.slice(8))}` : diaLargo(p.fecha)}${p.foco ? `: ${p.foco}` : ''}` };
  return { tipo: 'sin_plan', texto: (a.alertas || []).some(x => x.tipo === 'sin_plan') ? 'Sin plan activo' : 'Sin sesiones por delante' };
}

/**
 * La fuerza de cada ejercicio principal para la ficha: su máximo estimado sesión por sesión, con la tendencia que ya
 * calculó el servidor (nucleo/contexto-ia.js). Las sesiones de descarga y las series sin peso no entran.
 * @param {any} d la ficha
 */
export function fuerzaPrincipal(d) {
  const sesiones = [...(d?.sesiones_recientes || [])].filter(s => !/^descarga/i.test(`${s.foco_del_plan || s.titulo || ''}`.trim())).sort((a, b) => a.fecha.localeCompare(b.fecha));
  return (d?.tendencias || []).map(t => {
    const series = sesiones.flatMap(s => s.ejercicios.filter(e => e.ejercicio === t.ejercicio)
      .flatMap(e => e.series.map(x => ({ ejercicio_id: 'x', fecha: s.fecha, carga_kg: x.kg, reps: x.reps, rir: x.rir }))));
    const puntos = porSesion(series, 'x').filter(f => f.e1rm != null).map(f => ({ fecha: f.fecha, valor: f.e1rm }));
    return { ejercicio: t.ejercicio, actual: t.ultimo_maximo_estimado_kg ?? puntos.at(-1)?.valor ?? null, tendencia: t.tendencia, por_semana: t.kg_por_semana ?? null, puntos };
  }).filter(x => x.actual != null);
}
