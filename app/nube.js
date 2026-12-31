// Cuenta y sincronización con Supabase. Si el servidor no está disponible, la app sigue funcionando en este
// navegador y nube.hay() devuelve false.
import { CONFIG } from './config.js';
import { aIso } from '../nucleo/hevy-csv.js';
import { rirEnEscala } from '../nucleo/esfuerzo.js';
import { sesionDelServidor } from '../nucleo/sincronizacion.js';
import { planSinPropios, sinIdPropio } from '../nucleo/propios.js';
import { planParaCuenta } from '../nucleo/plan-cuenta.js';
import { ponerNombres } from '../nucleo/nombres-plan.js';
import { indice } from './comun.js';
import { perfilPruebaActivo, claveSesionPerfilPrueba } from '../nucleo/perfiles-prueba.js';
import { destinoCuenta, esRetornoCuenta, limpiarRetornoCuenta, perfilDelRetornoCuenta } from '../nucleo/retorno-cuenta.js';
import { exigirPermisoSaludCuestionario } from '../nucleo/consentimiento-nube.js';
import { conPlazo, PLAZO_FUNCION_MS, PLAZO_SESION_MS } from '../nucleo/plazo.js';
import { planFilas, filaLugar, filaLesion, claveLugar, claveLesion } from '../nucleo/filas-cuenta.js';
import { juntarAlSubir } from '../nucleo/respuestas-cuenta.js';

let supa = null, sesion = null, porEnlace = false, perfilSesion = null;
const errorAcceso = mensaje => Object.assign(new Error(mensaje), { code: 'acceso_retornado_fallido' });

/** Solo el ámbito de la copia del teléfono, sin validar ni dar acceso al servidor antes de iniciar la cuenta. */
export function usuarioGuardado({ claveSesion = 'entreno-sesion' } = {}) {
  if (!CONFIG.supabaseUrl) return null;
  try {
    const id = JSON.parse(localStorage.getItem(claveSesion) || 'null')?.user?.id;
    return typeof id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id) ? id : null;
  } catch { return null; }
}

export async function iniciar({ claveSesion = null, vigente = () => true } = {}) {
  // El correo trae un código y un enlace. Si se entró tocando el enlace, la URL vuelve con ?code=… y
  // supabase-js lo canjea al iniciar (flujo PKCE: solo funciona en el navegador que pidió el correo).
  if (!CONFIG.supabaseUrl) return false; // versión de prueba: todo queda en este teléfono
  const url = new URL(location.href);
  const conCodigo = url.searchParams.has('code'), conRetorno = esRetornoCuenta(url);
  let cliente = null;
  porEnlace = false;
  try {
    // La autorización de IA abre una página independiente y usa el mismo botón elegido en Entreno.
    const retorno = CONFIG.modoPrueba ? perfilDelRetornoCuenta(url, localStorage) : null;
    const perfil = claveSesion === null && CONFIG.modoPrueba && !retorno ? perfilPruebaActivo(localStorage) : null;
    const storageKey = claveSesion ?? claveSesionPerfilPrueba(retorno ? retorno.perfilId : perfil?.id || null);
    if (retorno && storageKey !== claveSesionPerfilPrueba(retorno.perfilId)) throw errorAcceso('El perfil de este enlace cambió. Abre Entreno, elige tu perfil y pide otro acceso. Tus datos se conservan.');
    const hash = new URLSearchParams(url.hash.slice(1));
    const { createClient } = await import('./vendor/supabase-2.118.0.js');
    if (!vigente()) return false;
    cliente = createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, { auth: { persistSession: true, storageKey, flowType: 'pkce', detectSessionInUrl: !conRetorno } });
    supa = cliente; sesion = null;
    perfilSesion = storageKey.startsWith('entreno-sesion-prueba-') ? storageKey.slice('entreno-sesion-prueba-'.length) : null;
    if (url.searchParams.has('error') || hash.has('error')) {
      const cancelado = (url.searchParams.get('error') || hash.get('error')) === 'access_denied';
      throw errorAcceso(cancelado ? 'Cancelaste el acceso. Puedes volver a entrar desde Más. Tus datos se conservan.' : 'No pude completar el acceso. Intenta de nuevo o entra con tu correo. Tus datos se conservan.');
    }
    if (conCodigo) {
      // Canjear explícitamente permite informar un enlace vencido o abierto en otro navegador,
      // incluso si ese navegador conservaba una sesión anterior.
      const { error } = await cliente.auth.exchangeCodeForSession(url.searchParams.get('code'));
      if (!vigente() || supa !== cliente) { if (supa === cliente) { supa = null; sesion = null; } return false; }
      if (error) throw errorAcceso('No pude completar el acceso. Abre el enlace en el mismo navegador donde lo pediste, o solicita uno nuevo desde este teléfono. Tus datos se conservan.');
    }
    const { data, error } = await cliente.auth.getSession();
    if (!vigente() || supa !== cliente) { if (supa === cliente) { supa = null; sesion = null; } return false; }
    if (error || (conCodigo && !data?.session)) throw errorAcceso('No pude recuperar el acceso. Pide otro enlace desde este teléfono. Tus datos se conservan.');
    sesion = data.session;
    cliente.auth.onAuthStateChange((_e, s) => { if (supa === cliente) sesion = s; });
    porEnlace = conCodigo && Boolean(sesion);
    return true;
  } catch (e) {
    if (!vigente()) { if (cliente && supa === cliente) { supa = null; sesion = null; } return false; }
    if (conRetorno) {
      if (cliente && supa === cliente) sesion = null;
      throw errorAcceso(e.code === 'acceso_retornado_fallido' ? e.message : 'No pude completar el acceso. Intenta de nuevo o entra con tu correo. Tus datos se conservan.');
    }
    // Una sesión vencida o una falla de red no vuelve inexistente el servidor. Mantener el cliente permite
    // volver a entrar desde Cuenta; false conserva la copia local y evita activar otra cuenta sin autenticar.
    if (!cliente) { supa = null; sesion = null; }
    else if (supa === cliente) sesion = null;
    return false;
  }
  finally {
    if (conRetorno && location.href === url.href) { const limpia = new URL(limpiarRetornoCuenta(url)); history.replaceState(null, '', limpia.pathname + limpia.search + limpia.hash); }
  }
}
/** true si en esta carga se completó el regreso del correo, Google o Apple. */
export const entroPorEnlace = () => porEnlace;
export const hay = () => Boolean(supa);
export const conectado = () => Boolean(sesion);
export const correo = () => sesion?.user?.email || null;
export const usuarioId = () => sesion?.user?.id || null;
const uid = () => sesion.user.id;
// Una operación con varios pasos conserva su cuenta: cada espera puede devolver el control a la pantalla de acceso.
function ambitoActual() {
  const cliente = supa, usuario = usuarioId();
  const comprobar = () => {
    if (!cliente || !usuario || supa !== cliente || usuarioId() !== usuario) throw new Error('La cuenta cambió durante la sincronización.');
  };
  comprobar();
  return { cliente, usuario, comprobar, async consultar(hacer) { comprobar(); const r = await hacer(); comprobar(); return r; } };
}
export async function cargarPreferencias() {
  return ok(await supa.from('perfiles').select('unidad, asistente, preferencias_actualizadas').eq('id', uid()).single());
}
export async function guardarPreferencias(p) {
  ok(await supa.from('perfiles').update({ unidad: p.unidad, asistente: p.asistente, preferencias_actualizadas: new Date().toISOString() }).eq('id', uid()));
}

export async function pedirCodigo(email, destino = location.origin + location.pathname) {
  const { error } = await supa.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: destinoCuenta(destino, perfilSesion) } });
  if (error) throw error;
}
export async function verificarCodigo(email, token) {
  const { data, error } = await supa.auth.verifyOtp({ email, token: token.trim(), type: 'email' });
  if (error) throw error;
  sesion = data.session;
}
export async function salir() {
  const { cliente, usuario } = ambitoActual();
  const resultado = await cliente.auth.signOut();
  if (resultado?.error) throw resultado.error;
  if (supa === cliente && (!sesion || usuarioId() === usuario)) sesion = null;
}

/** Entrar o crear la cuenta con Google o Apple. Sale a su página y vuelve con ?code=…, que iniciar() canjea. */
export async function entrarCon(proveedor) {
  if (!['google', 'apple'].includes(proveedor)) throw new Error('Ese proveedor de acceso no está disponible.');
  if (!supa) throw new Error('No pude conectar con el servidor. Reintenta cuando tengas señal.');
  const { error } = await supa.auth.signInWithOAuth({ provider: proveedor, options: { redirectTo: destinoCuenta(location.origin + location.pathname, perfilSesion), ...(proveedor === 'google' ? { queryParams: { prompt: 'select_account' } } : {}) } });
  if (error) throw error;
}
let proveedores = null;
/** Los proveedores activados en el servidor ({ google, apple }). Un botón solo aparece si su proveedor está listo. */
export function proveedoresDisponibles() {
  if (!CONFIG.supabaseUrl) return Promise.resolve({});
  proveedores ||= fetch(`${CONFIG.supabaseUrl}/auth/v1/settings`, { headers: { apikey: CONFIG.supabaseAnonKey } })
    .then(r => (r.ok ? r.json() : {}))
    .then(d => ({ google: d.external?.google === true, apple: d.external?.apple === true }))
    .catch(() => { proveedores = null; return {}; });
  return proveedores;
}

async function funcion(nombre, { metodo = 'POST', cuerpo } = {}) {
  const ambito = ambitoActual(), token = sesion.access_token;
  // Con tiempo límite (nucleo/plazo.js): una red colgada ya no deja el Coach en "Pensando…" para siempre.
  const [r, d] = await ambito.consultar(() => conPlazo(PLAZO_FUNCION_MS, async signal => {
    const r = await fetch(`${CONFIG.funcionesUrl}/${nombre}`, {
      method: metodo, signal,
      headers: { Authorization: `Bearer ${token}`, apikey: CONFIG.supabaseAnonKey, 'Content-Type': 'application/json' },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    return [r, await r.json().catch(() => ({}))];
  }));
  if (!r.ok) throw Object.assign(new Error(d.error || `El servidor respondió ${r.status}`), { datos: d, status: r.status });
  return d;
}
const ok = ({ data, error }) => { if (error) throw error; return data; };

// ── Cuestionario, lugares, lesiones y consentimientos ──────────────────────
const TIPOS_CONSENTIMIENTO = { terminos: 'terminos', privacidad: 'privacidad', consentimiento_salud: 'datos_salud', ia_transferencia: 'ia_transferencia', seguimiento_ciclo: 'ciclo_menstrual', marketing: 'marketing' };

// Los guardados del cuestionario van de a uno: dos seguidos (un ajuste y luego otro) comparaban la misma lista de lugares
// y podían crear el mismo lugar dos veces.
let guardandoCuestionario = Promise.resolve();
export async function guardarCuestionario(respuestas) {
  exigirPermisoSaludCuestionario(respuestas);
  const ambito = ambitoActual();
  const turno = guardandoCuestionario.catch(() => {}).then(() => escribirCuestionario(ambito, respuestas));
  guardandoCuestionario = turno;
  return turno;
}
// Antes de subir se lee lo que tiene la cuenta y se junta (nucleo/respuestas-cuenta.js: juntarAlSubir): cada guardado
// mandaba las respuestas enteras del teléfono y borraba lo que se había anotado en la cuenta sin pasar por él (24 de
// diciembre de 2026). La app dice qué respuestas sabe que la cuenta tiene (campos) y recibe lo que quedó (adoptar).
let alSubir = { campos: () => null, adoptar: () => {} };
export function alSubirRespuestas(o) { alSubir = { ...alSubir, ...o }; }
async function escribirCuestionario(ambito, enviadas) {
  const { cliente, usuario } = ambito;
  const ultima = ok(await ambito.consultar(() => cliente.from('cuestionarios').select('respuestas').eq('user_id', usuario).order('creado', { ascending: false }).limit(1)));
  const respuestas = juntarAlSubir(alSubir.campos(usuario), enviadas, ultima?.[0]?.respuestas ?? null);
  ok(await ambito.consultar(() => cliente.from('cuestionarios').insert({ user_id: usuario, version_cuestionario: 1, respuestas })));
  if (respuestas !== enviadas) alSubir.adoptar(respuestas, enviadas, usuario);
  // Lugares y lesiones se comparan con lo que ya está en la cuenta (nucleo/filas-cuenta.js): lo que sigue igual no se
  // toca, así los días del plan no pierden su lugar y las lesiones guardan su historial.
  const lugares = planFilas(ok(await ambito.consultar(() => cliente.from('lugares').select('*').eq('user_id', usuario))),
    (respuestas.lugares || []).map((l, i) => filaLugar(l, i, usuario)), claveLugar);
  if (lugares.actualizar.length) ok(await ambito.consultar(() => cliente.from('lugares').upsert(lugares.actualizar)));
  if (lugares.insertar.length) ok(await ambito.consultar(() => cliente.from('lugares').insert(lugares.insertar)));
  if (lugares.sobran.length) ok(await ambito.consultar(() => cliente.from('lugares').delete().eq('user_id', usuario).in('id', lugares.sobran.map(f => f.id))));
  // Una lesión que ya no está queda inactiva en vez de borrarse; si vuelve, se reactiva la misma fila.
  const lesiones = planFilas(ok(await ambito.consultar(() => cliente.from('lesiones').select('*').eq('user_id', usuario))),
    (respuestas.lesiones || []).map(l => filaLesion(l, usuario)), claveLesion);
  if (lesiones.actualizar.length) ok(await ambito.consultar(() => cliente.from('lesiones').upsert(lesiones.actualizar)));
  if (lesiones.insertar.length) ok(await ambito.consultar(() => cliente.from('lesiones').insert(lesiones.insertar)));
  const activas = lesiones.sobran.filter(f => f.activa !== false).map(f => f.id);
  if (activas.length) ok(await ambito.consultar(() => cliente.from('lesiones').update({ activa: false }).eq('user_id', usuario).in('id', activas)));
  const consentimientos = Object.entries(TIPOS_CONSENTIMIENTO).filter(([k]) => typeof respuestas[k] === 'boolean')
    .map(([k, tipo]) => ({ user_id: usuario, tipo, version: CONFIG.versionConsentimientos, otorgado: respuestas[k] }));
  if (consentimientos.length) ok(await ambito.consultar(() => cliente.from('consentimientos').insert(consentimientos)));
}
export async function consentir(tipo, otorgado = true) {
  ok(await supa.from('consentimientos').insert({ user_id: uid(), tipo, version: CONFIG.versionConsentimientos, otorgado }));
}
export async function consentirChat(otorgado = true) {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  ok(await ambito.consultar(() => cliente.from('consentimientos').insert({ user_id: usuario, tipo: 'ia_transferencia', version: 'chat_v2', otorgado })));
}
export async function cargarRespuestas() {
  const d = ok(await supa.from('cuestionarios').select('respuestas').order('creado', { ascending: false }).limit(1));
  return d[0]?.respuestas || null;
}

// ── Plan ────────────────────────────────────────────────────────────────────
export const generarPlan = () => funcion('generar-plan');
// El plan de la cuenta solo guarda ejercicios del catálogo (nucleo/propios.js); los propios y los del banco ampliado van
// aparte, en datos_telefono (plan_propios, app/datos-nube.js).
// Con la base (el plan de la cuenta del que partió este cambio) el servidor no deja que una copia vieja pise un plan
// más nuevo: responde 409 con conflicto (nucleo/base-plan.js: baseParaGuardar). Sin base conocida se guarda como antes.
export const guardarPlan = (plan, base = null) => funcion('guardar-plan', { cuerpo: { plan: planParaCuenta(planSinPropios(plan)), ...(base ? { base } : {}) } });
export async function cargarPlan() {
  const p = ok(await supa.from('planes').select('*, plan_dias(*, plan_ejercicios(*), lugares(nombre))').eq('estado', 'activo').maybeSingle());
  if (!p) return null;
  return ponerNombres({
    id: p.id, inicio: p.inicio, semanas: p.semanas, semana_descarga: p.semana_descarga, objetivo: p.objetivo,
    estructura: p.estructura, generado_por: p.generado_por, justificacion: p.justificacion,
    // El bloque de la temporada: con él, un bloque siguiente armado en el chat avanza la temporada (nucleo/ciclos.js).
    ...(p.bloque ? { bloque: p.bloque, ...(p.fase ? { fase: p.fase } : {}) } : {}),
    dias: p.plan_dias.sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).map(d => ({
      fecha: d.fecha, semana: d.semana, plantilla: d.plantilla, foco: d.foco, tipo: d.tipo, firme: d.firme, hora: d.hora?.slice(0, 5) || null,
      lugar: d.lugares?.nombre || null, racional: d.racional, calentamiento: d.calentamiento, estiramiento: d.estiramiento, cardio: d.cardio,
      ejercicios: d.plan_ejercicios.sort((a, b) => a.orden - b.orden).map(e => ({
        ejercicio_id: e.ejercicio_id, orden: e.orden, prioridad: e.prioridad, series: e.series, reps_min: e.reps_min, reps_max: e.reps_max,
        unidad: e.unidad, rir: rirEnEscala(e.rir), descanso_seg: e.descanso_seg, carga_kg: e.carga_kg == null ? null : Number(e.carga_kg), nota: e.nota,
        rango_extendido: e.rango_extendido, ...(e.superserie ? { superserie: e.superserie } : {}),
      })),
    })),
  }, indice);
}

// ── Día a día ───────────────────────────────────────────────────────────────
export async function guardarBienestar(fecha, b) {
  // Solo las columnas de la tabla: los síntomas del ciclo quedan en el teléfono.
  ok(await supa.from('bienestar_diario').upsert({ user_id: uid(), fecha, ...Object.fromEntries(CAMPOS_BIENESTAR.filter(k => b[k] !== undefined).map(k => [k, b[k]])) }));
}
/**
 * Sube una sesión con el id que le dio el teléfono. Si ya estaba (un reintento, o "Guardar de nuevo"), se
 * reemplazan sus series y notas: subirla dos veces no la duplica. La llama la cola (app/cola.js).
 */
export async function registrarSesion({ id, fecha, hora, titulo, duracion_min, series = [], notas = [], origen, id_externo, comentario, lugar }) {
  if (origen === 'ejemplo') throw new Error('El historial ficticio no se sube a una cuenta.');
  const cuerpo = { sesion: { id, inicio: aIso(`${fecha}T${hora || '12:00'}`), titulo, duracion_min: duracion_min ?? null,
    origen: origen === 'hevy' ? 'hevy_csv' : ['strong', 'fitnotes'].includes(origen) ? 'manual' : origen || 'app', id_externo: id_externo || null, comentario: comentario || null, ...(lugar ? { lugar } : {}) }, filas: sinIdPropio(series), notas: sinIdPropio(notas) };
  const token = sesion.access_token;
  // Con tiempo límite: la cola sube de a una, y una subida colgada dejaba todo lo demás esperando. Subirla de nuevo no duplica.
  const [r, d] = await conPlazo(PLAZO_SESION_MS, async signal => {
    const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/rpc/guardar_sesion_completa`, { method: 'POST', signal, headers: { apikey: CONFIG.supabaseAnonKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
    return [r, await r.json().catch(() => ({}))];
  });
  if (!r.ok) throw Object.assign(new Error(d.message || `No pude guardar la sesión (${r.status}).`), { status: r.status });
  return id;
}
export async function cargarSesiones() {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  const filas = []; let desde = 0;
  for (;;) {
    const lote = ok(await ambito.consultar(() => cliente.from('sesiones').select('*, series(*), notas_ejercicio(*)').eq('user_id', usuario).order('inicio').order('id').range(desde, desde + 499)));
    filas.push(...lote); if (lote.length < 500) break; desde += 500;
  }
  ultimaActualizacion = filas.reduce((m, f) => (f.actualizado && (!m || f.actualizado > m) ? f.actualizado : m), null);
  return filas.map(sesionDelServidor);
}
let ultimaActualizacion = null;
/**
 * Al abrir: solo las sesiones creadas o cambiadas (también sus series o notas) desde la marca de la vez anterior, con
 * 5 minutos de margen; sin marca, todas. Devuelve la marca para la próxima vez. Si el servidor todavía no tiene la
 * columna (supabase/migrations/20261024000000_sesiones_actualizado.sql), trae todo como antes.
 */
export async function cargarSesionesCambiadas(marca = null) {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  // Supabase manda microsegundos; Safari solo lee milisegundos.
  const t = marca ? Date.parse(String(marca).replace(/(\.\d{3})\d+/, '$1')) : NaN;
  const desde = Number.isFinite(t) ? new Date(t - 5 * 60000).toISOString() : null;
  if (!desde) {
    const sesiones = await cargarSesiones();
    return { sesiones, hasta: ultimaActualizacion, completa: true };
  }
  const filas = []; let pos = 0;
  try {
    for (;;) {
      const lote = ok(await ambito.consultar(() => cliente.from('sesiones').select('*, series(*), notas_ejercicio(*)').eq('user_id', usuario)
        .gt('actualizado', desde).order('inicio').order('id').range(pos, pos + 499)));
      filas.push(...lote); if (lote.length < 500) break; pos += 500;
    }
  } catch (e) {
    if (e?.code === '42703' || /actualizado/.test(e?.message || '')) { const sesiones = await cargarSesiones(); return { sesiones, hasta: ultimaActualizacion, completa: true }; }
    throw e;
  }
  const hasta = filas.reduce((m, f) => (f.actualizado && f.actualizado > m ? f.actualizado : m), marca);
  return { sesiones: filas.map(sesionDelServidor), hasta, completa: false };
}
export async function cargarBienestar() {
  const filas = ok(await supa.from('bienestar_diario').select('*').order('fecha'));
  return Object.fromEntries(filas.map(({ user_id, fecha, creado, actualizado, ...b }) => [fecha, { ...b, enCuenta: true }]));
}

// ── Indicaciones de tu médico o kinesiólogo (tabla y bucket privado "indicaciones") ─
const EXTENSION = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/heic': 'heic', 'image/heif': 'heif', 'image/webp': 'webp' };

/** Sube la indicación con el id del teléfono (reintentar no la duplica) y, si viene, su foto o PDF. */
export async function guardarIndicacion(ind, archivo = null) {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  let ruta = ind.archivo || null;
  if (archivo) {
    ruta = `${usuario}/${ind.id}.${EXTENSION[archivo.type] || 'bin'}`;
    ok(await ambito.consultar(() => cliente.storage.from('indicaciones').upload(ruta, archivo, { contentType: archivo.type, upsert: true })));
  }
  ok(await ambito.consultar(() => cliente.from('indicaciones').upsert({
    id: ind.id, user_id: usuario, profesional: ind.profesional || null, fecha: ind.fecha || null, hasta: ind.hasta || null,
    restricciones: ind.restricciones || {}, ejercicios: ind.ejercicios || [], notas: ind.notas || null, archivo: ruta, activa: ind.activa !== false,
  }, { onConflict: 'id' })));
  return ruta;
}
export async function cargarIndicaciones() {
  const filas = ok(await supa.from('indicaciones').select('id, profesional, fecha, hasta, restricciones, ejercicios, notas, archivo').eq('activa', true).order('creado'));
  return filas.map(f => ({ ...f, enCuenta: true }));
}
/** Enlace temporal (1 hora) para ver el archivo de una indicación. */
export async function verArchivoIndicacion(ruta) {
  const { data, error } = await supa.storage.from('indicaciones').createSignedUrl(ruta, 3600);
  if (error) throw error;
  return data.signedUrl;
}
/** Check-in semanal: lo propuesto y lo que la persona aceptó (tabla checkins). */
export async function guardarCheckin({ semana, plan_inicio, respuestas = {}, banderas, series, sesiones, cambios }) {
  ok(await supa.from('checkins').insert({ user_id: uid(), tipo: 'semanal', respuestas: { ...respuestas, semana, plan_inicio },
    resumen_automatico: { series, sesiones }, banderas_rojas: banderas, cambios_aplicados: cambios }));
}
// consulta: id de la consulta (lo genera el teléfono). Si se corta, la respuesta se pide con respuestaChat.
// sesionEnCurso va en su propio campo: el servidor la agrega solo al mensaje para la IA, nunca al texto que leen la
// alarma y las reglas (nucleo/sesion-en-curso.js).
// tema: {ejercicio_ids, texto_visible, sesion_fecha} (nucleo/tema-chat.js): de qué ejercicio habla y lo que se ve en el
// chat, para que el servidor arme el contexto de ese ejercicio y guarde la conversación (migración 20261215000000).
export const chat = (mensaje, historial, archivo, modo = 'chat', consulta = null, sesionEnCurso = '', tema = {}) => funcion('coach', { cuerpo: { mensaje, historial, ...(archivo ? { archivo } : {}), ...(modo !== 'chat' ? { modo } : {}), ...(consulta ? { consulta } : {}), ...(sesionEnCurso ? { sesion_en_curso: sesionEnCurso } : {}),
  ...(tema.ejercicio_ids?.length ? { ejercicio_ids: tema.ejercicio_ids } : {}), ...(tema.texto_visible ? { texto_visible: tema.texto_visible.slice(0, 4000) } : {}), ...(tema.sesion_fecha ? { sesion_fecha: tema.sesion_fecha } : {}) } });
/** Borrar la conversación en la app también la borra de la cuenta: el documento y los mensajes guardados por fila. */
export async function borrarMensajesCoach() { ok(await supa.from('mensajes_coach').delete().eq('user_id', uid())); }
export const respuestaChat = consulta => funcion(`coach?consulta=${encodeURIComponent(consulta)}`, { metodo: 'GET' });
export const estadoChat = () => funcion('coach', { metodo: 'GET' });
export async function cargarSuplementos() {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  const filas = ok(await ambito.consultar(() => cliente.from('suplementos').select('id, nombre, dosis, horas, dias, activo').eq('user_id', usuario)));
  return filas.map(s => ({ ...s, horas: (s.horas || []).map(h => h.slice(0, 5)) }));
}
export async function cargarTomas() {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  return ok(await ambito.consultar(() => cliente.from('suplementos_tomas').select('suplemento_id, fecha, hora').eq('user_id', usuario).order('fecha')));
}

// ── Suplementos ─────────────────────────────────────────────────────────────
export async function guardarSuplemento(s) {
  return ok(await supa.from('suplementos').upsert({ id: s.id, user_id: uid(), nombre: s.nombre, dosis: s.dosis || null, horas: s.horas || [], dias: s.dias || [], activo: s.activo !== false }).select('id').single()).id;
}
export const CAMPOS_BIENESTAR = ['sueno_horas', 'sueno_calidad', 'cansancio', 'animo', 'estres', 'dolor', 'dolor_zona', 'enfermo', 'puntaje', 'recomendacion', 'sintomas_ciclo'];

/**
 * Al entrar: sube lo anotado en este teléfono antes de tener cuenta (bienestar, suplementos y tomas) y
 * trae los suplementos de la cuenta si este teléfono no tiene. Devuelve la lista de suplementos a usar.
 */
export async function subirLocal({ bienestar = {}, suplementos = [], tomas = [], consentimientos = {} }) {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  // Consentimientos dados en este teléfono antes de entrar (fotos, cuidado de lesiones…): quedan registrados
  // con fecha y versión, una vez por tipo.
  const dados = Object.keys(consentimientos).filter(k => consentimientos[k] === true);
  if (dados.length) {
    const ya = new Set(ok(await ambito.consultar(() => cliente.from('consentimientos').select('tipo').eq('user_id', usuario).eq('otorgado', true).eq('version', CONFIG.versionConsentimientos))).map(x => x.tipo));
    for (const tipo of dados.filter(t => !ya.has(t))) await ambito.consultar(() => consentir(tipo));
  }
  const filas = Object.entries(bienestar).map(([fecha, b]) => ({ user_id: usuario, fecha, ...Object.fromEntries(CAMPOS_BIENESTAR.filter(k => b[k] !== undefined).map(k => [k, b[k]])) }));
  if (filas.length) ok(await ambito.consultar(() => cliente.from('bienestar_diario').upsert(filas)));
  for (const x of suplementos) await ambito.consultar(() => guardarSuplemento(x));
  if (tomas.length) {
    const ya = ok(await ambito.consultar(() => cliente.from('suplementos_tomas').select('suplemento_id, fecha, hora').eq('user_id', usuario)));
    const clave = t => `${t.suplemento_id}|${t.fecha}|${String(t.hora || '').slice(0, 5)}`;
    const hay = new Set(ya.map(clave));
    const nuevas = tomas.filter(t => !hay.has(clave(t))).map(t => ({ user_id: usuario, suplemento_id: t.suplemento_id, fecha: t.fecha, hora: t.hora || null }));
    if (nuevas.length) ok(await ambito.consultar(() => cliente.from('suplementos_tomas').insert(nuevas)));
  }
  if (suplementos.length) return suplementos;
  const enCuenta = ok(await ambito.consultar(() => cliente.from('suplementos').select('id, nombre, dosis, horas, dias, activo').eq('user_id', usuario).eq('activo', true)));
  return enCuenta.map(x => ({ ...x, horas: (x.horas || []).map(h => h.slice(0, 5)) }));
}
export async function borrarSuplemento(id) { ok(await supa.from('suplementos').delete().eq('id', id)); }
export async function registrarToma(suplemento_id, fecha, hora) { ok(await supa.from('suplementos_tomas').insert({ user_id: uid(), suplemento_id, fecha, hora })); }

// ── Fotos de progreso (bucket privado) ─────────────────────────────────────
export async function subirFoto({ fecha, angulo, archivo }) {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  const ruta = `${usuario}/${fecha}-${Date.now()}.${(archivo.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`;
  ok(await ambito.consultar(() => cliente.storage.from('fotos-progreso').upload(ruta, archivo, { contentType: archivo.type })));
  ok(await ambito.consultar(() => cliente.from('fotos_progreso').insert({ user_id: usuario, fecha, archivo: ruta, angulo })));
}
export async function listarFotos() {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  const filas = ok(await ambito.consultar(() => cliente.from('fotos_progreso').select('id, fecha, angulo, archivo').eq('user_id', usuario).order('fecha')));
  const out = [];
  for (const f of filas) {
    const { data } = await ambito.consultar(() => cliente.storage.from('fotos-progreso').createSignedUrl(f.archivo, 3600));
    out.push({ ...f, url: data?.signedUrl });
  }
  return out;
}
export async function borrarFoto(f) {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  ok(await ambito.consultar(() => cliente.storage.from('fotos-progreso').remove([f.archivo])));
  ok(await ambito.consultar(() => cliente.from('fotos_progreso').delete().eq('user_id', usuario).eq('id', f.id)));
}

// ── Cuenta ──────────────────────────────────────────────────────────────────
export const descargarDatos = () => funcion('cuenta', { metodo: 'GET' });

// ── Lo que antes quedaba solo en el teléfono (migración 20261013000000) ─────
// Ejercicios propios, medidas del cuerpo y notas fijas: un documento por tipo. Fechas de la regla: ciclo_registros.
export const cargarDatosTelefono = async () => ok(await supa.from('datos_telefono').select('clave, valor, actualizado'));
// signal: para cortar una petición que quedó colgada (app/sesion-nube.js la usa con plazo).
export async function guardarDatoTelefono(clave, valor, { signal } = {}) {
  const consulta = supa.from('datos_telefono').upsert({ user_id: uid(), clave, valor, actualizado: new Date().toISOString() });
  ok(await (signal ? consulta.abortSignal(signal) : consulta));
}
/** Una sola clave de datos_telefono ({valor, actualizado} o null), sin traer las demás. */
export async function cargarDatoTelefono(clave, { signal } = {}) {
  const consulta = supa.from('datos_telefono').select('valor, actualizado').eq('clave', clave);
  return ok(await (signal ? consulta.abortSignal(signal) : consulta).maybeSingle());
}
export async function borrarDatoTelefono(clave) { ok(await supa.from('datos_telefono').delete().eq('clave', clave)); }
export const cargarIniciosRegla = async () => ok(await supa.from('ciclo_registros').select('inicio_regla')).map(x => x.inicio_regla);
/** Deja en la cuenta exactamente estas fechas de inicio de la regla. */
export async function guardarIniciosRegla(fechas) {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  const actuales = ok(await ambito.consultar(() => cliente.from('ciclo_registros').select('inicio_regla').eq('user_id', usuario))).map(x => x.inicio_regla);
  const sobran = actuales.filter(f => !fechas.includes(f)), faltan = fechas.filter(f => !actuales.includes(f));
  if (sobran.length) ok(await ambito.consultar(() => cliente.from('ciclo_registros').delete().eq('user_id', usuario).in('inicio_regla', sobran)));
  if (faltan.length) ok(await ambito.consultar(() => cliente.from('ciclo_registros').insert(faltan.map(f => ({ user_id: usuario, inicio_regla: f })))));
}
export async function borrarCuenta() {
  const ambito = ambitoActual();
  await ambito.consultar(() => funcion('cuenta', { metodo: 'DELETE' }));
  ambito.comprobar();
  await ambito.cliente.auth.signOut();
  // signOut también avisa que la sesión terminó; conserva una cuenta distinta que pudiera haber entrado mientras tanto.
  if (supa === ambito.cliente && (!sesion || usuarioId() === ambito.usuario)) sesion = null;
}

// Conexión directa: el proveedor de identidad conserva claves y tokens OAuth.
export const detallesAutorizacion = id => supa.auth.oauth.getAuthorizationDetails(id).then(ok);
export const aprobarAutorizacion = id => supa.auth.oauth.approveAuthorization(id, { skipBrowserRedirect: true }).then(ok);
export const negarAutorizacion = id => supa.auth.oauth.denyAuthorization(id, { skipBrowserRedirect: true }).then(ok);
export async function autorizarConexionIA(clientId) {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  ok(await ambito.consultar(() => cliente.from('conexiones_ia').upsert({ user_id: usuario, client_id: clientId, activa: true, version_permiso: 2, actualizado: new Date().toISOString() })));
}
export async function conexionesIA() {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  const [g, permisos] = await Promise.all([
    ambito.consultar(() => cliente.auth.oauth.listGrants()).then(ok),
    ambito.consultar(() => cliente.from('conexiones_ia').select('client_id, activa, version_permiso').eq('user_id', usuario)).then(ok),
  ]);
  const grants = g.items || g.grants || (Array.isArray(g) ? g : []);
  return grants.map(x => ({ ...x, ...permisos.find(p => p.client_id === (x.client?.id || x.client_id)) }));
}
export async function revocarConexionIA(clientId) {
  const ambito = ambitoActual(), { cliente, usuario } = ambito;
  // Primero se bloquean las herramientas; incluso un token todavía vigente deja de funcionar.
  ok(await ambito.consultar(() => cliente.from('conexiones_ia').update({ activa: false }).eq('user_id', usuario).eq('client_id', clientId)));
  ok(await ambito.consultar(() => cliente.auth.oauth.revokeGrant({ clientId })));
}
export const propuestasIA = () => funcion('propuestas-ia', { metodo: 'GET' });
export const estadoPropuestaIA = id => funcion(`propuestas-ia?id=${encodeURIComponent(id)}`, { metodo: 'GET' });
export const confirmarPropuestaIA = id => funcion('propuestas-ia', { cuerpo: { id } });
export const descartarPropuestaIA = id => funcion('propuestas-ia', { metodo: 'DELETE', cuerpo: { id } });

export async function cargarConsentimientos() {
  const filas = ok(await supa.from('consentimientos').select('tipo, otorgado, creado').order('creado'));
  return Object.fromEntries(filas.map(f => [f.tipo, f.otorgado]));
}

// La historia de dos en Mi año: null si la cuenta no tiene pareja anotada (supabase/migrations/20261231125516_anio_de_dos.sql).
// Las cifras de los dos van aparte: si fallan, la historia sale igual con los días juntos.
export const miAnioDeDos = async anio => {
  const a = ambitoActual(), [dos, cifras] = await a.consultar(() => Promise.all([a.cliente.rpc('mi_anio_de_dos', { anio }), a.cliente.rpc('mi_anio_de_dos_cifras', { anio })]));
  const datos = ok(dos);
  return datos && { ...datos, ...(!cifras.error && cifras.data && { cifras: cifras.data }) };
};

// ── Entrenador y alumnos (docs/57-entrenador.md) ───────────────────────────
// Los vínculos y las invitaciones van por funciones de la base (comprueban quién pide); el panel, por la función entrenador.
export const misVinculosEntrenador = async () => ok(await supa.rpc('mis_vinculos_entrenador'));
export const misInvitacionesEntrenador = async () => ok(await supa.rpc('mis_invitaciones_entrenador'));
export const invitarAlumnoEntrenador = async correo => ok(await supa.rpc('invitar_alumno_entrenador', { correo }));
export const responderInvitacionEntrenador = async (entrenador, acepta = null) =>
  ok(await supa.rpc('responder_invitacion_entrenador', { entrenador, acepta }));
export const terminarEntrenador = async otro => ok(await supa.rpc('terminar_entrenador', { otro }));
export const apodarAlumno = async (alumno, apodo) => ok(await supa.rpc('apodar_alumno', { alumno, apodo }));
/** Lo que mi entrenador le dejó a mi coach con IA (las veo todas, también las que ya no valen hoy). */
export const instruccionesDeMiEntrenador = async () => ok(await supa.from('instrucciones_entrenador')
  .select('id, texto, ejercicio_id, alcance, fecha, hasta, creado, activa').eq('alumno_id', uid()).eq('activa', true).order('creado', { ascending: false }));
export const estudioEntrenador = alumno => funcion('entrenador?estudio=1&alumno=' + encodeURIComponent(alumno), { metodo: 'GET' });
export const reservaEntrenador = (alumno, datos) => funcion('entrenador', { cuerpo: { accion: 'reserva', alumno, datos } });
export const panelEntrenador = (alumno = null) => funcion(alumno ? `entrenador?alumno=${encodeURIComponent(alumno)}` : 'entrenador', { metodo: 'GET' });
export const dejarInstruccion = i => funcion('entrenador', { cuerpo: { accion: 'instruccion', ...i } });
export const quitarInstruccion = id => funcion('entrenador', { cuerpo: { accion: 'quitar_instruccion', id } });

