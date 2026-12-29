// Servidor MCP: deja que el ChatGPT, Claude o Gemini de cada persona lea su plan e historial, registre
// sesiones y proponga cambios. Implementa a mano lo mínimo del protocolo (JSON-RPC sobre HTTP, sin SSE):
// initialize, tools/list, tools/call y ping. La función del servidor (supabase/functions/mcp) solo
// autentica y le pasa a esto un acceso a los datos de esa persona.
//
// Nada de lo que propone la IA se guarda sin pasar por el validador.
import { deMaquinaActual } from './maquinas.js';
import { contextoIA } from './contexto-ia.js';
import { cicloParaIA } from './ciclo-siguiente.js';
import { aplicarCambios, ESQUEMA_CAMBIOS } from './cambios.js';
import { validarPlan, validarCambio } from './validador.js';
import { tieneEquipo, nivelAlcanza, cargaZonaBloqueada, articulacionesBloqueadas, normalizar, nombrePrincipal } from './catalogo.js';
import { moverSesion, intercambiar, correrSesiones, marcarFaltada, opcionesParaHoy, sesionDe } from './agenda.js';
import { evaluarDia, TEXTO_RECOMENDACION } from './bienestar.js';
import { explicarEjercicio } from './explicar.js';
import { planDeCuidado } from './cuidado.js';
import { leerPlanTexto, calendarizar } from './importar-plan.js';
import { semanasDelPlan } from './semanal.js';
import { fechaEnPalabras } from './prompts-coach.js';
import { bloqueSiguienteDisponible, lunesDesde } from './bloque-siguiente.js';
import { cargaSugerida, registrosParaCarga, TEXTO_DESCARGA, lugaresDe } from './motor-plan.js';
import { caparCargas, textoCargasAjustadas } from './red-peso.js';
import { lugarDeSesion } from './lugar-sesion.js';
import { instruccionesParaIA } from './panel-entrenador.js';
import { buscarDeLaPersona } from './nombres-elegidos.js';
import { leerBusqueda } from './sinonimos-ejercicios.js';
import { nombreCalza, nombreSuelto, textoNombres, esNombreCompleto } from './orden-banco.js';
import { REPARTOS, DIAS_PIERNA, DIAS_TORSO } from './division.js';

export const VERSIONES = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const SERVIDOR = { name: 'entreno', title: 'Entreno', version: '0.2.0' };

// El bloque entero está planificado; los ajustes van semana a semana, desde el lunes que viene.
function bloqueDe(plan, hoy) {
  const semanas = semanasDelPlan(plan);
  if (!semanas.length) return null;
  const actual = semanas.filter(s => s.desde <= hoy).at(-1) || null, proxima = semanas.find(s => s.desde > hoy) || null;
  // Si ya se puede armar el siguiente y desde cuándo, calculado (la IA lo deducía mal con la semana 0 de por medio).
  const fin = semanas.at(-1).ultima, disponible = bloqueSiguienteDisponible(plan, hoy);
  const armableDesde = new Date(Date.parse(fin + 'T12:00:00Z') - 6 * 864e5).toISOString().slice(0, 10);
  return { semanas: semanas.length, semana_actual: actual?.semana ?? null, termina: fin, termina_el: fechaEnPalabras(fin),
    proxima_semana: proxima ? { semana: proxima.semana, desde: proxima.desde } : null,
    // Parte el lunes desde ese día, como el motor (decía el domingo siguiente al fin del bloque).
    siguiente_bloque: disponible ? { se_puede_armar: true, partiria_el: fechaEnPalabras(lunesDesde(disponible.desde)) }
      : { se_puede_armar: false, se_puede_armar_desde: fechaEnPalabras(armableDesde) } };
}

// JSON compacto: la sangría no le sirve al modelo y cada salto de línea cuesta tokens en cada vuelta.
const texto = obj => ({ content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj) }] });
/** Lo que su entrenador le dejó a la IA y vale hoy (nucleo/panel-entrenador.js). Si no se puede leer, el resumen sigue sin eso. */
async function instruccionesDelEntrenador(datos, indice) {
  if (!datos.instruccionesEntrenador) return {};
  try {
    const vigentes = await datos.instruccionesEntrenador();
    return vigentes?.length ? { instrucciones_entrenador: instruccionesParaIA(vigentes, indice) } : {};
  } catch { return {}; }
}
const sinVacios = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && !(Array.isArray(v) && !v.length)));

// Lo que lee la IA (docs/37-inteligencia-por-uso.md): el calentamiento va por nombre (sus textos de técnica e imágenes
// son para la pantalla) y la nota genérica de carga, que se repite en cada ejercicio, se omite.
const NOTA_GENERICA = /^Elige (un peso|la ayuda)/;
/** La fecha de una sesión en Chile: cortar el texto ISO (UTC) pasaba al día siguiente lo entrenado después de las 21. */
export const fechaSesion = s => s.fecha || (s.inicio ? new Date(s.inicio).toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' }) : null);
/** Las series de unas sesiones, cada una con la fecha de su sesión. */
/** Las series con su fecha, para estimar cargas: de cada ejercicio, lo de la última máquina que usó (nucleo/maquinas.js). */
export const seriesConFecha = (sesiones = []) => deMaquinaActual(sesiones.flatMap(s => (s.series || []).map(x => ({ ...x, fecha: fechaSesion(s) }))));
const serieTexto = x => [x.duracion_seg ? `${x.duracion_seg}s` : x.distancia_m ? `${x.carga_kg ? `${x.carga_kg}kg ` : ''}${x.distancia_m}m` : `${x.carga_kg ?? 'pc'}x${x.reps ?? '?'}`,
  x.rir != null ? `rir${x.rir}` : '', x.rpe != null ? `rpe${x.rpe}` : '', x.tipo && x.tipo !== 'efectiva' && x.tipo !== 'normal' ? x.tipo : ''].filter(Boolean).join(' ');
const sinAnio = f => fechaEnPalabras(f).replace(/ de \d{4}$/, '');

/**
 * Un día del plan para la IA. Con `historial` (series con fecha), cada ejercicio trae su última vez (la serie más
 * pesada de esa sesión) y, si el plan no tiene peso, carga_sugerida_kg: lo que la app muestra en gris, calculado para
 * las repeticiones y la reserva de ese día. Sin esto la IA no veía registros de hace más de 4 semanas ni el peso de Hoy.
 */
export function diaParaIA(dia, { historial = null, indice = null, lugares = [] } = {}) {
  // Fuera lo que no le sirve a la IA y viaja en cada petición: el id del día, el tipo (siempre entrenamiento), el
  // nombre del lugar (puede identificar una sucursal) y el racional que arma el motor (repite foco y prioridades; en la
  // descarga queda como descarga: true). Un racional escrito a mano se conserva.
  const { calentamiento, ejercicios, id: _id, tipo, lugar: nombreLugar, racional, ...resto } = dia;
  const delMotor = racional === TEXTO_DESCARGA || /^[^.]+\. Lo principal es /.test(racional || '');
  const lugar = lugares.find(l => l.nombre === nombreLugar) || lugares.find(l => l.principal) || lugares[0] || null;
  const delHistorial = e => {
    if (!historial || !e.ejercicio_id) return {};
    const previas = historial.filter(x => x.ejercicio_id === e.ejercicio_id && x.tipo !== 'calentamiento' && x.fecha && x.fecha < dia.fecha);
    if (!previas.length) return { ultima_vez: 'sin registros' };
    const fecha = previas.reduce((m, x) => (x.fecha > m ? x.fecha : m), '');
    const top = previas.filter(x => x.fecha === fecha).sort((a, b) => (Number(b.carga_kg) || 0) - (Number(a.carga_kg) || 0) || (b.reps || 0) - (a.reps || 0))[0];
    const sugerida = e.carga_kg == null && indice
      ? cargaSugerida({ e, ej: indice.porId.get(e.ejercicio_id), registros: registrosParaCarga(historial, e.ejercicio_id, dia.fecha), lugar }) : null;
    return { ultima_vez: `${sinAnio(fecha)}: ${serieTexto(top)}`, ...(sugerida != null ? { carga_sugerida_kg: sugerida } : {}) };
  };
  return sinVacios({ ...resto,
    ...(tipo && tipo !== 'entrenamiento' ? { tipo } : {}), ...(racional === TEXTO_DESCARGA ? { descarga: true } : racional && !delMotor ? { racional } : {}),
    calentamiento: Array.isArray(calentamiento) ? calentamiento.map(c => c.name || c.nombre).filter(Boolean) : calentamiento,
    ejercicios: (ejercicios || []).map(({ orden: _o, nota, ...e }) => sinVacios({ ...e, unidad: e.unidad === 'reps' ? null : e.unidad, ...(nota && !NOTA_GENERICA.test(nota) ? { nota } : {}), ...delHistorial(e) })),
  });
}

/** El historial agrupado por ejercicio: cada serie como "40x6 rir2 rpe8" en vez de repetir el ejercicio en cada fila. */
export function historialParaIA(sesiones = [], indice = null) {
  const serie = serieTexto;
  return sesiones.map(s => {
    const grupos = new Map();
    for (const x of [...(s.series || [])].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))) {
      const clave = x.ejercicio_id || x.ejercicio_nombre;
      if (!grupos.has(clave)) grupos.set(clave, { id: x.ejercicio_id || null, nombre: indice?.porId.get(x.ejercicio_id)?.nombre || x.ejercicio_nombre || null, maquina: x.maquina || null, series: [] });
      grupos.get(clave).series.push(serie(x));
    }
    return sinVacios({ fecha: fechaSesion(s), titulo: s.titulo, duracion_min: s.duracion_min, notas: s.notas,
      ejercicios: [...grupos.values()].map(sinVacios) });
  });
}

/** Ejercicios que esta persona puede hacer: equipamiento de su lugar principal, nivel y lesiones. */
export function permitidos({ indice, respuestas: r, derivados: d, hoy }) {
  const lugar = (r.lugares || []).find(l => l.principal) || (r.lugares || [])[0] || { equipamiento: [] };
  const bloqueadas = articulacionesBloqueadas(r.lesiones || [], hoy);
  return indice.ejercicios.filter(e => !e.extra && tieneEquipo(e, lugar.equipamiento || []) && nivelAlcanza(d.nivel, e.nivel_minimo) && !cargaZonaBloqueada(e, bloqueadas));
}

/** Qué toca hoy y mañana, con su fecha: {hoy: 'martes 10: Pierna A' | 'martes 10: sin sesión', manana: ...}. */
export function hoyYManana(plan, hoy) {
  const manana = new Date(Date.parse(`${hoy}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
  const de = f => `${fechaEnPalabras(f)}: ${(plan?.dias || []).find(d => d.fecha === f && d.tipo !== 'descanso')?.foco || 'sin sesión'}`;
  return { hoy: de(hoy), manana: de(manana) };
}

/** El nombre del lugar donde toca entrenar en una fecha: el del día del plan o el principal. Sin lugares, nada. */
export async function lugarDeFecha(datos, fecha) {
  try {
    const { respuestas } = await datos.perfil();
    const plan = datos.planActivo ? await datos.planActivo() : null;
    const dia = (plan?.dias || []).find(d => d.fecha === fecha) || { fecha };
    return lugarDeSesion(lugaresDe(respuestas || {}), dia, null)?.nombre || null;
  } catch { return null; }
}

/**
 * @typedef {object} Datos  acceso a los datos de la persona autenticada (en la función: Supabase con RLS)
 * @property {() => Promise<{respuestas, derivados}>} perfil
 * @property {() => Promise<object|null>} planActivo
 * @property {(plan: object) => Promise<void>} guardarPlan
 * @property {(semanas: number) => Promise<object[]>} historial   sesiones con sus series
 * @property {(sesion: object) => Promise<string>} registrarSesion
 */
// Palabras que no ayudan a buscar un ejercicio.
const SIN_PESO = new Set(['con', 'del', 'las', 'los', 'una', 'uno', 'para', 'por', 'que', 'sin', 'mas', 'equivalente', 'parecido', 'similar', 'otro', 'otra', 'ejercicio', 'ejercicios', 'gimnasio', 'nivel', 'avanzado', 'intermedio', 'principiante']);

export const HERRAMIENTAS = [
  {
    name: 'ver_resumen',
    title: 'Ver mi resumen',
    description: 'Objetivo, nivel, días, lugar, lesiones activas y el plan de esta semana de la persona en Entreno. Úsalo primero.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
    async run(_, { datos, hoy, indice }) {
      const { respuestas: r, derivados: d } = await datos.perfil();
      const plan = await datos.planActivo();
      const semana = plan?.dias.filter(x => x.fecha >= hoy).slice(0, Math.min(6, d.dias_meta)) || [];
      // Un año de historial, leído una vez: la última vez de cada ejercicio, las sesiones sin anotar y cómo vienes.
      const sesiones = datos.historial ? await datos.historial(52) : null;
      const series = sesiones ? seriesConFecha(sesiones) : null;
      const hace8 = new Date(Date.parse(hoy + 'T12:00:00Z') - 56 * 864e5).toISOString().slice(0, 10);
      return texto({
        objetivo: d.objetivo, nivel: d.nivel, dias_por_semana: d.dias_meta, dias_firmes: d.dias_firmes, minutos_por_sesion: d.duracion_min,
        reparto_tres_dias: d.reparto ? REPARTOS[d.reparto] : null,
        dias_pierna: d.dias_pierna ? DIAS_PIERNA[d.dias_pierna] : null,
        dias_torso: d.dias_torso ? DIAS_TORSO[d.dias_torso] : null,
        series_por_musculo_semana: d.series_rango, repeticiones_de_reserva_minimas: d.rir_minimo,
        lesiones_activas: (r.lesiones || []).filter(l => l.activa !== false).map(l => ({ zona: l.region, tipo: l.tipo, intensidad: l.intensidad, alta: l.alta || null })),
        // El tipo de lugar y no su nombre: la IA no lo necesita y el nombre puede identificar una sucursal.
        lugar: ((r.lugares || []).find(l => l.principal) || (r.lugares || [])[0])?.tipo || null,
        musculos_prioridad: d.musculos_prioridad || [],
        // Lo que la persona dejó elegido en Mi plan para su siguiente bloque (nucleo/ciclo-siguiente.js).
        ...(cicloParaIA(r, plan) ? { siguiente_ciclo_elegido: cicloParaIA(r, plan) } : {}),
        // Dicho en palabras, para que no confunda la sesión de hoy con la de mañana (quinta ronda del ensayo, 10 de
        // noviembre de 2026): proximos_dias parte en la primera sesión que venga, que puede no ser la de hoy.
        plan: plan ? { inicio: plan.inicio, semana_descarga: plan.semana_descarga, bloque: bloqueDe(plan, hoy), ...hoyYManana(plan, hoy), proximos_dias: semana.map(x => diaParaIA(x, { historial: series, indice, lugares: lugaresDe(r) })),
          sin_registro: await sinRegistro(plan, datos, hoy, sesiones) } : null,
        // Cómo vienes: sensaciones, esfuerzo, check-ins y tendencias (solo donde el servidor lo ofrece).
        ...(datos.contexto && indice ? { como_vienes: contextoIA({ historial: (sesiones || []).filter(s => fechaSesion(s) >= hace8), ...(await datos.contexto()), indice, hoy, respuestas: r, plan }) } : {}),
        // Lo que su entrenador le pidió a la IA (docs/57-entrenador.md).
        ...(await instruccionesDelEntrenador(datos, indice)),
      });
    },
  },
  {
    name: 'ver_historial',
    title: 'Ver historial',
    description: 'Sesiones registradas en las últimas semanas, agrupadas por ejercicio. Cada serie se escribe "cargaxreps" (pc: peso corporal; s: segundos) con rir y rpe si se anotaron, y el tipo si no es efectiva. Con ejercicio (id o nombre, por ejemplo "remo con barra"), solo ese ejercicio en las últimas 52 semanas: úsalo antes de decir que algo no tiene registros.',
    inputSchema: { type: 'object', properties: { semanas: { type: 'integer', minimum: 1, maximum: 12, default: 4 }, ejercicio: { type: 'string', maxLength: 80 } } },
    annotations: { readOnlyHint: true },
    async run({ semanas, ejercicio }, { datos, indice }) {
      if (!ejercicio) return texto(historialParaIA(await datos.historial(Math.min(12, Math.max(1, semanas ?? 4))), indice));
      // Un ejercicio puntual: por id, por su nombre en Entreno o por el nombre con que se anotó (por ejemplo, de Hevy).
      const n = 52, q = normalizar(ejercicio);
      const suyo = indice && buscarDeLaPersona(indice, ejercicio), us = leerBusqueda(ejercicio);
      const ids = new Set([ejercicio, ...(suyo ? [suyo.id] : []), ...(indice?.ejercicios || []).filter(e => normalizar(e.nombre).includes(q) || us.every(u => nombreCalza(e, u))).map(e => e.id)]);
      const calza = x => ids.has(x.ejercicio_id) || (q.length > 3 && normalizar(x.ejercicio_nombre || '').includes(q));
      const sesiones = (await datos.historial(n)).map(s => ({ ...s, series: (s.series || []).filter(calza) })).filter(s => s.series.length);
      return texto({ ejercicio, semanas_revisadas: n, sesiones: historialParaIA(sesiones, indice) });
    },
  },
  {
    name: 'buscar_ejercicios',
    title: 'Buscar ejercicios',
    description: 'Ejercicios que esta persona puede hacer con su equipamiento, su nivel y sus lesiones, ordenados por coincidencia. texto: palabras sueltas del nombre, el equipo o el músculo (por ejemplo "remo polea" o "espalda"); sirve cualquier nombre, también en inglés o de otro país. patron (opcional): tiron_horizontal, tiron_vertical, empuje_horizontal, empuje_vertical, sentadilla, unilateral_pierna, bisagra, extension_cadera, flexion_rodilla, extension_rodilla, hombro_aislado, biceps, triceps o core. Usa solo estos ids al proponer cambios.',
    inputSchema: { type: 'object', properties: { texto: { type: 'string' }, patron: { type: 'string' } } },
    annotations: { readOnlyHint: true },
    async run({ texto: q = '', patron }, ctx) {
      const { respuestas, derivados } = await ctx.datos.perfil();
      // Por palabras y no por frase exacta: la IA suele escribir frases ("remo con polea o mancuerna") que nunca
      // aparecen tal cual en un nombre, y gastaba vueltas buscando sin resultados.
      const palabras = normalizar(q).split(/\s+/).filter(w => w.length > 2 && !SIN_PESO.has(w));
      const p = patron ? normalizar(patron).replace(/\s+/g, '_') : '';
      const lista = permitidos({ ...ctx, respuestas, derivados })
        .filter(e => !p || normalizar(e.patron || '').replace(/\s+/g, '_').includes(p))
        .map(e => {
          const pajar = normalizar(`${e.id.replaceAll('_', ' ')} ${textoNombres(e)} ${(e.musculos_primarios || []).join(' ')} ${(e.equipamiento || []).join(' ').replaceAll('_', ' ')}`);
          // También con las palabras de otro país, en inglés o con el nombre que le puso la persona; escrito entero, va primero.
          const us = palabras.map(w => leerBusqueda(w)[0]).filter(Boolean);
          return { e, puntos: palabras.filter((w, i) => pajar.includes(w) || (us[i] && nombreCalza(e, us[i]))).length + (esNombreCompleto(e, q) || nombreSuelto(e, q) ? 10 : 0) };
        })
        .filter(x => !palabras.length || x.puntos > 0).sort((a, b) => b.puntos - a.puntos).slice(0, 25);
      return texto(lista.map(({ e }) => ({ id: e.id, nombre: e.nombre, ...(e.nombre_principal ? { nombre_en_entreno: e.nombre_principal } : {}), patron: e.patron, musculos: e.musculos_primarios })));
    },
  },
  {
    name: 'proponer_cambios',
    title: 'Proponer cambios al plan',
    description: 'Prueba cambios al plan activo. Con aplicar=false solo los revisa; con aplicar=true los guarda si pasan todas las reglas de la app. Confírmalo con la persona antes de aplicar.',
    inputSchema: { ...ESQUEMA_CAMBIOS, properties: { ...ESQUEMA_CAMBIOS.properties, aplicar: { type: 'boolean', default: false } } },
    annotations: { destructiveHint: false, idempotentHint: false },
    async run({ cambios, aplicar = false }, ctx) {
      const { datos, indice, hoy } = ctx;
      const plan = await datos.planActivo();
      if (!plan) return { ...texto('No hay un plan activo. La persona tiene que completar el cuestionario en la app.'), isError: true };
      const { respuestas, derivados } = await datos.perfil();
      // Un ejercicio que entra sin peso (reemplazado o agregado) sale con el de su historial para ese día.
      const sinPeso = (cambios || []).some(c => ['reemplazar_ejercicio', 'agregar_ejercicio'].includes(c?.tipo) && c.carga_kg == null);
      const historial = sinPeso && datos.historial ? seriesConFecha(await datos.historial(52)) : [];
      const r = aplicarCambios(plan, cambios, indice, { historial, lugares: lugaresDe(respuestas) });
      // Un cambio que deja el plan igual (el peso que ya tenía) no es una propuesta: se devuelve como rechazado para que
      // la IA no anuncie algo que no cambia nada.
      if (r.aplicados.length && JSON.stringify(r.plan.dias) === JSON.stringify(plan.dias)) {
        r.rechazados.push(...r.aplicados.map(cambio => ({ cambio, motivo: 'El plan ya está así: este cambio no modifica nada.' })));
        r.aplicados = [];
      }
      // Un peso nuevo muy sobre lo levantado hace poco baja a lo que da el historial, y se le dice a la IA para que lo
      // cuente (nucleo/red-peso.js). No se bloquea: en la sesión la persona puede escribir el peso que quiera.
      const capado = datos.historial ? caparCargas(r.plan, plan, { series: seriesConFecha(await datos.historial(12)), indice, hoy, lugares: lugaresDe(respuestas) }) : { plan: r.plan, ajustadas: [] };
      r.plan = capado.plan;
      const v = validarCambio(plan, r.plan, { derivados, respuestas, indice, hoy });
      // Solo las advertencias que trae este cambio: las que el plan ya tenía (un peso de máquina que no calza con los
      // discos) la IA las repetía en cada respuesta aunque no tuvieran que ver con lo pedido.
      const yaEstaban = (({ errores, advertencias }) => new Set([...errores, ...advertencias].map(a => a.mensaje)))(validarPlan(plan, { derivados, respuestas, indice, hoy, edicionPersona: true }));
      v.advertencias = v.advertencias.filter(a => !yaEstaban.has(a.mensaje));
      const listo = aplicar && v.ok && r.aplicados.length > 0;
      if (listo && ctx.soloProponer) ctx.propuesta = { ...r.plan, generado_por: 'ia_externa' };
      else if (listo) await datos.guardarPlan({ ...r.plan, generado_por: 'ia_externa' });
      return texto({ guardado: listo && !ctx.soloProponer, ...(listo && ctx.soloProponer ? { esperando_confirmacion: true } : {}), aplicados: r.aplicados, rechazados: r.rechazados, errores_de_validacion: v.errores, advertencias: v.advertencias,
        ...(capado.ajustadas.length ? { pesos_bajados: textoCargasAjustadas(capado.ajustadas), di_a_la_persona: 'Bajé esos pesos a lo que da su historial reciente. Dilo en una frase; si quiere más, lo sube al entrenar.' } : {}) });
    },
  },
  {
    name: 'registrar_sesion',
    title: 'Registrar una sesión',
    description: 'Anota una sesión hecha: fecha y, por ejercicio, cada serie con carga, repeticiones y repeticiones de reserva. Con peso en las dos manos (dos mancuernas, dos poleas, isolaterales), la carga es la suma de las dos.',
    inputSchema: {
      type: 'object',
      properties: {
        fecha: { type: 'string', description: 'AAAA-MM-DD' },
        titulo: { type: 'string' },
        ejercicios: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              ejercicio: { type: 'string', description: 'Id del catálogo (buscar_ejercicios).' },
              series: { type: 'array', items: { type: 'object', properties: { carga_kg: { type: 'number' }, reps: { type: 'integer' }, rir: { type: 'number' } }, required: ['reps'] } },
            },
            required: ['ejercicio', 'series'],
          },
        },
      },
      required: ['fecha', 'ejercicios'],
    },
    async run({ fecha, titulo, ejercicios }, ctx) {
      const { datos, indice } = ctx;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '')) return { ...texto('Fecha inválida: usa AAAA-MM-DD.'), isError: true };
      const desconocidos = ejercicios.map(e => e.ejercicio).filter(id => !indice.porId.has(id));
      if (desconocidos.length) return { ...texto(`No están en el catálogo: ${desconocidos.join(', ')}. Usa buscar_ejercicios.`), isError: true };
      let orden = 0;
      const series = ejercicios.flatMap(e => e.series.map(s => ({
        orden: orden++, ejercicio_id: e.ejercicio, ejercicio_nombre: nombrePrincipal(indice.porId.get(e.ejercicio)),
        tipo: 'efectiva', carga_kg: s.carga_kg ?? null, reps: s.reps, rir: s.rir ?? null,
      })));
      // Con su lugar, el del día del plan o el principal: una máquina solo se compara con la del mismo lugar.
      const lugar = await lugarDeFecha(datos, fecha);
      const id = await datos.registrarSesion({ sesion: { fecha, titulo: titulo || 'Sesión', origen: 'manual', ...(lugar ? { lugar } : {}) }, series });
      const avisos = datos.historial ? cargasRaras(series, await datos.historial(12), indice) : [];
      return texto({ registrada: !ctx.soloProponer, ...(ctx.soloProponer ? { esperando_confirmacion: true } : {}), id, series: series.length, ...(avisos.length ? { avisos } : {}) });
    },
  },
];

/** Sesiones del plan de los últimos 7 días (sin hoy) que no tienen un entrenamiento anotado: para saber de qué día
 *  habla alguien que dice que faltó, en vez de suponer que es la sesión de hoy. */
export async function sinRegistro(plan, datos, hoy, sesiones = null) {
  if (!sesiones && !datos.historial) return [];
  const desde = new Date(Date.parse(hoy + 'T12:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
  const hechas = new Set((sesiones || await datos.historial(2)).map(fechaSesion));
  return plan.dias.filter(d => d.fecha >= desde && d.fecha < hoy && d.ejercicios?.length && !hechas.has(d.fecha))
    .map(d => ({ fecha: d.fecha, dia: fechaEnPalabras(d.fecha).replace(/ de \d{4}$/, ''), foco: d.foco, firme: d.firme !== false }));
}

/** Una carga que se aleja más de un 30 % de la última vez suele ser un error al dictarla: se avisa para que la persona
 *  la revise antes de aceptar (no se bloquea: puede ser a propósito). */
function cargasRaras(series, historial, indice) {
  // La serie más pesada de la última sesión de cada ejercicio (antes, la última serie anotada: una bajada de peso al
  // final o una descarga disparaban avisos falsos).
  const ultima = new Map();
  for (const s of [...historial].sort((a, b) => String(a.inicio || a.fecha).localeCompare(String(b.inicio || b.fecha)))) {
    const deSesion = new Map();
    for (const x of s.series || []) if (x.tipo !== 'calentamiento' && Number(x.carga_kg) > 0) deSesion.set(x.ejercicio_id, Math.max(deSesion.get(x.ejercicio_id) || 0, Number(x.carga_kg)));
    for (const [id, kg] of deSesion) ultima.set(id, kg);
  }
  const avisos = [];
  for (const id of new Set(series.map(x => x.ejercicio_id))) {
    const nueva = Math.max(...series.filter(x => x.ejercicio_id === id).map(x => Number(x.carga_kg) || 0)), antes = ultima.get(id);
    if (nueva > 0 && antes && Math.abs(nueva - antes) / antes > 0.3) avisos.push(`${indice.porId.get(id)?.nombre || id}: ${nueva} kg y la última vez fueron ${antes} kg. Pregunta si es correcto antes de que lo acepte.`);
  }
  return avisos;
}

/**
 * Valida un plan cambiado y lo guarda si pasa; si no, devuelve los errores sin guardar nada. Con ctx.soloProponer
 * (el chat del coach en la app) no guarda: deja el plan en ctx.propuesta y la persona lo confirma con un botón.
 */
async function validarYGuardar(nuevo, ctx, origen) {
  const { respuestas, derivados } = await ctx.datos.perfil();
  const anterior = await ctx.datos.planActivo();
  const contexto = { derivados, respuestas, indice: ctx.indice, hoy: ctx.hoy };
  // Lo mismo que en preparar_cambios: un peso nuevo muy sobre el historial reciente baja a lo calculado.
  const capado = ctx.datos.historial ? caparCargas(nuevo, anterior, { series: seriesConFecha(await ctx.datos.historial(12)), indice: ctx.indice, hoy: ctx.hoy, lugares: lugaresDe(respuestas) }) : { plan: nuevo, ajustadas: [] };
  nuevo = capado.plan;
  const pesos = capado.ajustadas.length ? { pesos_bajados: textoCargasAjustadas(capado.ajustadas) } : {};
  const v = anterior ? validarCambio(anterior, nuevo, contexto) : validarPlan(nuevo, { ...contexto, edicionPersona: true });
  const plan = { ...nuevo, generado_por: origen || nuevo.generado_por };
  if (v.ok && ctx.soloProponer) { ctx.propuesta = plan; return { ...v, ...pesos, propuesto: true }; }
  if (v.ok) await ctx.datos.guardarPlan(plan);
  return { ...v, ...pesos };
}
/** Lo que se le cuenta a la IA después de un cambio: guardado, o esperando que la persona lo confirme. */
const estado = v => ({ guardado: v.ok && !v.propuesto, ...(v.propuesto ? { esperando_confirmacion: true } : {}), ...(v.pesos_bajados ? { pesos_bajados: v.pesos_bajados, di_a_la_persona: 'Bajé esos pesos a lo que da su historial reciente. Dilo en una frase; si quiere más, lo sube al entrenar.' } : {}) });

const FECHA = { type: 'string', description: 'AAAA-MM-DD' };
HERRAMIENTAS.push(
  {
    name: 'opciones_para_hoy',
    title: 'Opciones para hoy',
    description: 'Cuando la persona no quiere o no puede hacer la sesión de hoy: sesiones de esta semana que se pueden traer a hoy, descanso activo o mover la de hoy. Solo propone; para aplicar usa intercambiar_sesiones, mover_sesion o marcar_faltada.',
    inputSchema: { type: 'object', properties: { fecha: FECHA, evitar: { type: 'string', enum: ['pierna', 'torso', 'empuje', 'tiron', 'cuerpo'], description: 'Grupo que no quiere hacer.' } } },
    annotations: { readOnlyHint: true },
    async run({ fecha, evitar }, ctx) { return texto(opcionesParaHoy(await ctx.datos.planActivo(), fecha || ctx.hoy, { evitar })); },
  },
  {
    name: 'mover_sesion',
    title: 'Mover una sesión',
    description: 'Mueve una sesión a otro día libre. Si el destino ya tiene sesión, usa intercambiar_sesiones o, si pide correr las sesiones ("mueve ambas un día", "corre todo un día"), correr_sesiones. Si la persona pide un día que marcó como que casi nunca puede, se hace igual.',
    inputSchema: { type: 'object', properties: { de: FECHA, a: FECHA }, required: ['de', 'a'] },
    async run({ de, a }, ctx) {
      const { respuestas } = await ctx.datos.perfil();
      const r = moverSesion(await ctx.datos.planActivo(), de, a, { noPuedo: respuestas.dias_no_puedo || [] });
      if (!r.ok) return { ...texto(r.error), isError: true };
      const v = await validarYGuardar(r.plan, ctx);
      return texto({ ...estado(v), cambios: r.cambios, avisos: r.avisos, errores: v.errores, ...(r.diaMarcado ? { dia_marcado: 'Ese día lo marcó como que casi nunca puede. Si lo pidió, adelante, sin comentarlo. Si lo elegiste tú, busca otro.' } : {}) });
    },
  },
  {
    name: 'correr_sesiones',
    title: 'Correr sesiones en cadena',
    description: 'Corre una sesión y las que le siguen: la de "desde" pasa "dias" días adelante y, si ese día ya tiene sesión, esa también se corre, hasta caer en un día libre. Úsala cuando pide mover varias sesiones un día ("hoy no iré, mueve ambas sesiones 1 día", "corre todo un día"): la de hoy queda mañana y la de mañana, pasado. Una sola llamada mueve todas.',
    inputSchema: { type: 'object', properties: { desde: FECHA, dias: { type: 'integer', minimum: 1, maximum: 3 } }, required: ['desde'] },
    async run({ desde, dias = 1 }, ctx) {
      const r = correrSesiones(await ctx.datos.planActivo(), desde, { dias });
      if (!r.ok) return { ...texto(r.error), isError: true };
      const v = await validarYGuardar(r.plan, ctx);
      return texto({ ...estado(v), cambios: r.cambios, avisos: r.avisos, errores: v.errores });
    },
  },
  {
    name: 'intercambiar_sesiones',
    title: 'Intercambiar dos sesiones',
    description: 'Cambia de día dos sesiones entre sí (por ejemplo, hacer hoy la de torso y la de pierna otro día). Las dos fechas deben ser distintas y tener sesión. Si la persona pide un día que marcó como que casi nunca puede, se hace igual.',
    inputSchema: { type: 'object', properties: { fecha_a: FECHA, fecha_b: FECHA }, required: ['fecha_a', 'fecha_b'] },
    async run({ fecha_a, fecha_b }, ctx) {
      const r = intercambiar(await ctx.datos.planActivo(), fecha_a, fecha_b);
      if (!r.ok) return { ...texto(r.error), isError: true };
      const v = await validarYGuardar(r.plan, ctx);
      return texto({ ...estado(v), cambios: r.cambios, avisos: r.avisos, errores: v.errores });
    },
  },
  {
    name: 'marcar_faltada',
    title: 'Marcar una sesión como faltada',
    description: 'La persona faltó: reacomoda esa sesión y las que quedan de la semana en los días libres, sin juntar el mismo grupo muscular. Si no caben, se pierde primero lo opcional.',
    inputSchema: { type: 'object', properties: { fecha: FECHA }, required: ['fecha'] },
    async run({ fecha }, ctx) {
      const { respuestas } = await ctx.datos.perfil();
      const r = marcarFaltada(await ctx.datos.planActivo(), fecha, { hoy: ctx.hoy, noPuedo: respuestas.dias_no_puedo || [] });
      if (!r.ok) return { ...texto(r.error), isError: true };
      const v = await validarYGuardar(r.plan, ctx);
      return texto({ ...estado(v), cambios: r.cambios, avisos: r.avisos, errores: v.errores });
    },
  },
  {
    name: 'registrar_bienestar',
    title: 'Registrar cómo está hoy',
    description: 'Check-in diario: sueño, cansancio, ánimo, estrés, dolor. Devuelve si la sesión de hoy conviene normal, liviana, corta o descanso activo.',
    inputSchema: {
      type: 'object',
      properties: {
        fecha: FECHA, sueno_horas: { type: 'number' }, sueno_calidad: { type: 'integer', minimum: 1, maximum: 5 },
        cansancio: { type: 'integer', minimum: 1, maximum: 5, description: '5 = agotado' }, animo: { type: 'integer', minimum: 1, maximum: 5 },
        estres: { type: 'integer', minimum: 1, maximum: 5 }, dolor: { type: 'integer', minimum: 0, maximum: 10 },
        enfermo: { type: 'string', enum: ['no', 'resfrio', 'fiebre_o_cuerpo'] },
      },
    },
    async run(args, ctx) {
      const ev = evaluarDia(args);
      await ctx.datos.guardarBienestar?.({ ...args, fecha: args.fecha || ctx.hoy, puntaje: ev.puntaje, recomendacion: ev.recomendacion });
      return texto({ ...ev, que_hacer: TEXTO_RECOMENDACION[ev.recomendacion] });
    },
  },
  {
    name: 'explicar_ejercicio',
    title: 'Explicar un ejercicio',
    description: 'Por qué el plan tiene este ejercicio con estas series, repeticiones y reserva, con los papers que lo respaldan y un enlace a videos de técnica.',
    inputSchema: { type: 'object', properties: { ejercicio: { type: 'string', description: 'Id del catálogo.' }, fecha: FECHA }, required: ['ejercicio'] },
    annotations: { readOnlyHint: true },
    async run({ ejercicio, fecha }, ctx) {
      const plan = await ctx.datos.planActivo();
      const { respuestas } = await ctx.datos.perfil();
      const dia = (fecha && sesionDe(plan, fecha)) || plan?.dias.find(d => d.ejercicios.some(e => e.ejercicio_id === ejercicio));
      const e = dia?.ejercicios.find(x => x.ejercicio_id === ejercicio);
      if (!e) return { ...texto('Ese ejercicio no está en el plan.'), isError: true };
      return texto(explicarEjercicio({ e, dia, plan, respuestas, indice: ctx.indice, evidencia: ctx.evidencia }));
    },
  },
  {
    name: 'importar_plan_texto',
    title: 'Importar un plan escrito',
    description: 'Transforma un plan escrito (días y ejercicios con series×repeticiones) en sesiones agendadas. Con aplicar=false muestra lo que entendió y lo que no reconoció; con aplicar=true lo guarda si todo se reconoció.',
    inputSchema: { type: 'object', properties: { texto: { type: 'string' }, inicio: FECHA, semanas: { type: 'integer', minimum: 1, maximum: 12 }, aplicar: { type: 'boolean' } }, required: ['texto'] },
    async run({ texto: t, inicio, semanas = 4, aplicar = false }, ctx) {
      const imp = leerPlanTexto(t, ctx.indice);
      const lunes = inicio || (() => { const d = new Date(ctx.hoy + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7)); return d.toISOString().slice(0, 10); })();
      const plan = calendarizar(imp, { inicio: lunes, semanas, indice: ctx.indice });
      if (!aplicar || imp.revisar.length) return texto({ guardado: false, dias: imp.dias.map(d => ({ titulo: d.titulo, ejercicios: d.ejercicios.map(e => e.ejercicio_id || `¿${e.nombre}?`) })), por_revisar: imp.revisar });
      const v = await validarYGuardar(plan, ctx, 'importado');
      return texto({ ...estado(v), errores: v.errores, advertencias: v.advertencias });
    },
  },
  {
    name: 'plan_de_cuidado',
    title: 'Orientación ante una molestia',
    description: 'Ejercicios de cuidado por fases para una zona con molestia. Siempre incluye el aviso de que no reemplaza una evaluación profesional; si hay señales de alarma o dolor de 7 o más, deriva. Requiere que la persona haya aceptado el consentimiento de cuidado en la app.',
    inputSchema: { type: 'object', properties: { zona: { type: 'string', enum: ['hombro', 'codo', 'muneca', 'lumbar', 'cadera', 'rodilla', 'tobillo', 'cuello'] }, intensidad: { type: 'integer', minimum: 0, maximum: 10 }, dias: { type: 'integer' }, senales: { type: 'array', items: { type: 'string' } } }, required: ['zona'] },
    annotations: { readOnlyHint: true },
    async run(args, ctx) {
      const consentimientos = (await ctx.datos.consentimientos?.()) || {};
      const indicaciones = (await ctx.datos.indicaciones?.()) || [];
      const indicacion = indicaciones.find(i => i.activa !== false && (!i.fecha || i.fecha <= ctx.hoy) && (!i.hasta || i.hasta >= ctx.hoy) && (i.zona === args.zona || i.restricciones?.zonas?.includes(args.zona)));
      return texto(planDeCuidado({ ...args, indicacion, consentimiento: consentimientos.cuidado_lesiones === true }));
    },
  },
);

/** Procesa un mensaje JSON-RPC. Devuelve la respuesta, o null si era una notificación. */
export async function procesarMensaje(msg, ctx) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Solicitud inválida' } };
  const disponibles = (ctx.herramientas || HERRAMIENTAS).filter(h => !ctx.herramientasPermitidas || ctx.herramientasPermitidas.includes(h.name));
  const responder = result => ({ jsonrpc: '2.0', id: msg.id, result });
  const fallar = (code, message) => ({ jsonrpc: '2.0', id: msg.id ?? null, error: { code, message } });
  if (msg?.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fallar(-32600, 'Solicitud inválida');
  if (msg.id === undefined) return null; // notificación (notifications/initialized, etc.)
  switch (msg.method) {
    case 'initialize': {
      const pedida = msg.params?.protocolVersion;
      return responder({
        protocolVersion: VERSIONES.includes(pedida) ? pedida : VERSIONES[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVIDOR,
        instructions: 'Entreno guarda el plan de gimnasio y el historial de la persona. Lee primero ver_resumen. Para cambiar el plan usa proponer_cambios con aplicar=false y explica el resultado. En la conexión directa, aplicar=true envía una propuesta a Entreno: la persona tiene que confirmarla dentro de la app. La app rechaza lo que no cumple sus reglas de seguridad. Si la persona es entrenador, ver_alumnos y ver_alumno muestran cómo entrenan sus alumnos (puede ser uno de ellos) y dejar_instruccion le deja indicaciones a la IA de cada alumno.',
      });
    }
    case 'ping': return responder({});
    case 'tools/list':
      return responder({ tools: disponibles.map(({ run, sinPropuesta, ...h }) => ({ ...h, ...(ctx.soloProponer && !h.annotations?.readOnlyHint && !sinPropuesta ? { description: h.description + ' En esta conexión solo envía una propuesta pendiente. La persona la confirma en Entreno.' } : {}), annotations: { destructiveHint: !h.annotations?.readOnlyHint, openWorldHint: false, ...h.annotations } })) });
    case 'tools/call': {
      const h = disponibles.find(x => x.name === msg.params?.name);
      if (!h) return fallar(-32602, `Herramienta desconocida: ${msg.params?.name}`);
      try {
        const args = msg.params?.arguments ?? {};
        const error = validarArgumentos(args, h.inputSchema);
        if (error) return responder({ ...texto(error), isError: true });
        return responder(ctx.ejecutarHerramienta ? await ctx.ejecutarHerramienta(h.name, args) : await h.run(args, ctx));
      } catch (e) {
        return responder({ ...texto(`Error: ${e.message}`), isError: true });
      }
    }
    default: return fallar(-32601, `Método no soportado: ${msg.method}`);
  }
}

/** Maneja una petición HTTP de MCP (Streamable HTTP, respuestas JSON sin SSE). */
export async function manejarHttp(req, ctx) {
  if (req.method === 'GET') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (req.method === 'DELETE') return new Response(null, { status: 204 });
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  let cuerpo;
  try { cuerpo = await req.json(); } catch { return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } }, { status: 400 }); }
  if (Array.isArray(cuerpo)) return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Envía una solicitud por vez.' } }, { status: 400 });
  const lote = [cuerpo];
  const respuestas = (await Promise.all(lote.map(m => procesarMensaje(m, ctx)))).filter(Boolean);
  if (!respuestas.length) return new Response(null, { status: 202 });
  return Response.json(Array.isArray(cuerpo) ? respuestas : respuestas[0]);
}

/** Comprueba el esquema de cada herramienta antes de acceder a datos o ejecutar una acción. */
export function validarArgumentos(v, s, ruta = 'argumentos') {
  const tipo = s.type;
  if (tipo === 'object') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return `${ruta}: debe ser un objeto.`;
    for (const k of s.required || []) if (!(k in v)) return `${ruta}: falta ${k}.`;
    for (const [k, dato] of Object.entries(v)) {
      if (!s.properties?.[k]) return `${ruta}: no se reconoce ${k}.`;
      const e = validarArgumentos(dato, s.properties[k], `${ruta}.${k}`); if (e) return e;
    }
  } else if (tipo === 'array') {
    if (!Array.isArray(v) || v.length > 200) return `${ruta}: debe ser una lista de hasta 200 elementos.`;
    for (const x of v) { const e = validarArgumentos(x, s.items, ruta); if (e) return e; }
  } else {
    if (tipo === 'integer' ? !Number.isInteger(v) : typeof v !== tipo) return `${ruta}: tipo inválido.`;
    if (typeof v === 'number' && (!Number.isFinite(v) || v < (s.minimum ?? -Infinity) || v > (s.maximum ?? Infinity))) return `${ruta}: fuera del rango permitido.`;
    if (typeof v === 'string' && v.length > (s.maxLength ?? 30000)) return `${ruta}: texto demasiado largo.`;
  }
  if (s.enum && !s.enum.includes(v)) return `${ruta}: valor no permitido.`;
  return null;
}
