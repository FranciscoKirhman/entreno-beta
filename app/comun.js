import { migrarDescansos } from '../nucleo/descansos-guardados.js';
import { migrarProgresion } from '../nucleo/registro-progresion.js';
import { sufijo } from '../nucleo/unidades.js';
import { renombrarPlan, textoPlan } from '../nucleo/nombres-plan.js';
import { aplicarNombres } from '../nucleo/nombres-elegidos.js';
import { validarRespaldo } from '../nucleo/respaldo.js';
// Estado y utilidades que comparten las vistas de la app. Todo funciona sin cuenta (en este navegador);
// con cuenta, nube.js sincroniza con Supabase.
import { crearIndice, normalizar } from '../nucleo/catalogo.js';
import { derivar } from '../nucleo/derivar.js';
import { estadoDelPlan } from '../nucleo/registrado.js';
import { seriesAnotadas } from '../nucleo/semanal.js';
import { perfilPruebaActivo, clavePerfilPrueba, claveSesionPerfilPrueba, seleccionarPerfilPrueba } from '../nucleo/perfiles-prueba.js';
import { perfilDelRetornoCuenta } from '../nucleo/retorno-cuenta.js';
import { CONFIG } from './config.js';
import { leerCopia, escribirCopia, vaciarCopia, liberarEspacio, borrarCopia, usoAlmacenamiento } from './copia-entreno.js';
import { copiaYaEnCuenta } from '../nucleo/copia-en-cuenta.js';
import { medirGuardado, anotarApertura } from './medicion.js';
import { estadoDeCopia } from '../nucleo/copia-segura.js';
import { revisarTrasladoCuenta } from '../nucleo/consentimiento-nube.js';
import { corregirHistorial } from '../nucleo/corregir-historial.js';
import { EXTRA_A_CATALOGO, EXTRA_ASISTIDOS } from '../nucleo/extras.js';
import { compactarChat } from '../nucleo/compactar-chat.js';
import { filasAlCambiarPlan } from '../nucleo/tiempo-sesion.js';
import { retiradosAlCambiar } from '../nucleo/series-retiradas.js';
import { baseParaGuardar } from '../nucleo/base-plan.js';
import { anotarReemplazo } from '../nucleo/reemplazos-fijos.js';
import { anotarOrden } from '../nucleo/orden-fijo.js';
import { firmaAlPreferir, respuestasSubidas } from '../nucleo/respuestas-cuenta.js';
import { FALTA_CHAT, faltaSenal } from '../nucleo/estado-cuenta.js';
import { seguirAparte, soloAparte } from '../nucleo/dia-aparte.js';
import { tocaAvisoGuardado, textoAvisoGuardado, ESPERA_AVISO_GUARDADO_MS } from '../nucleo/aviso-guardado.js';

// La portada de la versión de prueba ya pidió estos archivos (herramientas/beta.mjs, precargas): se usa esa respuesta.
const pedir = u => { const p = globalThis.entrenoPrecarga?.[u]; if (p) delete globalThis.entrenoPrecarga[u]; return p || fetch(u); };
const cargar = u => pedir(u).then(r => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); });
// Imágenes que hay en app/img (las genera herramientas/imagenes.mjs): así no se piden las que todavía no existen.
// Va en el mismo grupo que el contenido para no esperar una vuelta más al abrir.
const disponibles = pedir('img/disponibles.json').then(r => (r.ok ? r.json() : [])).catch(() => []);
export const [C, catalogo, K, EVIDENCIA, PLANES, TECNICA] = await Promise.all(
  ['cuestionario', 'ejercicios', 'checkin', 'evidencia', 'planes', 'tecnica'].map(n => cargar(`../contenido/${n}.json`)));
anotarApertura('contenido');
// Banco ampliado (contenido/ejercicios-extra.json, datos MIT de hasaneyldrm/exercises-dataset, sin imágenes): se
// pueden buscar, agregar a mano y reconocer al importar, pero no tienen revisión profesional ni entran al plan
// automático (su patrón es 'otro', que el motor no usa) ni a las recomendaciones.
// Se carga aparte (asegurarExtras), no al abrir la app: pesa 200 KB. Al abrir solo si ya usaste alguno.
export const EXTRAS = [];
export const indice = crearIndice(catalogo);
let cargaExtras = null, cargaMaquinas = null;
/** Las máquinas del gimnasio y sus ejercicios (nucleo/maquinas-foto.js): se piden al abrir "Por foto de la máquina". */
export function asegurarMaquinas() { return (cargaMaquinas ||= cargar('../contenido/maquinas.json').then(d => d.maquinas).catch(e => { cargaMaquinas = null; throw e; })); }
/** Carga el banco ampliado una vez y lo suma al índice (sin pisar nombres del catálogo revisado). */
export function asegurarExtras() {
  return (cargaExtras ||= cargar('../contenido/ejercicios-extra.json').then(d => {
    for (const x of d?.ejercicios || []) {
      if (indice.porId.has(x.id)) continue;
      const e = { id: x.id, nombre: x.n, nombre_hevy: null, alias: [x.en], patron: 'otro', musculos_primarios: x.p, musculos_secundarios: x.s,
        equipamiento: x.q, carga_articular: [], nivel_minimo: 'principiante', tipo: x.t, preferencia: 9, extra: true, ...(EXTRA_ASISTIDOS.has(x.id) ? { asistido: true } : {}) };
      indice.porId.set(e.id, e);
      // Ya está en el catálogo revisado: un plan o una rutina vieja lo puede mostrar, pero no sale repetido al buscar.
      if (EXTRA_A_CATALOGO[x.id]) continue;
      EXTRAS.push(e); indice.ejercicios.push(e);
      for (const n of [e.nombre, ...e.alias]) { const k = normalizar(n); if (!indice.porNombre.has(k)) indice.porNombre.set(k, e); }
    }
    alinearNombres(); // uno del banco ampliado también puede tener el nombre que eligió la persona
    return EXTRAS;
  }).catch(() => { cargaExtras = null; return EXTRAS; }));
}
/** Si lo guardado usa ejercicios del banco ampliado, hay que tenerlos antes de dibujar. */
export const usaExtras = e => /"extra_\d/.test(JSON.stringify([e?.sesiones, e?.plan, e?.rutinas, e?.registro]));
export const IMAGENES = new Set(await disponibles);

export const hoy = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
export const ahora = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Santiago' }).replace(' ', 'T').slice(0, 16);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = id => document.getElementById(id);
// Sin el punto de las abreviaturas: Safari escribe "lun., 16 nov." y, al final de una frase, quedaba "16 nov.."
// (beta, 11 de noviembre de 2026). Así lo hacían ya los gráficos y Mi plan.
export const fechaCorta = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/\./g, '');
export const presc = e => `${e.series} × ${e.reps_min}${e.reps_max !== e.reps_min ? ` a ${e.reps_max}` : ''}${sufijo(e)}${e.unidad === 'm' ? '' : ` · RIR ${e.rir}`}${e.carga_kg ? ` · ${peso(e.carga_kg)}` : ''}`;

// ── Unidad de peso: se guarda siempre en kilos; se muestra y se escribe en la unidad de la persona ─
const LB = 0.45359237;
export const unidadPeso = () => (E.respuestas?.unidad === 'lb' ? 'lb' : 'kg');
/** Kilos guardados → número en la unidad de la persona (las libras, redondeadas a media). */
export const enUnidad = kg => (kg == null || kg === '' ? null : unidadPeso() === 'lb' ? Math.round((kg / LB) * 2) / 2 : Number(kg));
/** Número escrito en la unidad de la persona → kilos para guardar. */
export const aKilos = v => (v == null ? null : unidadPeso() === 'lb' ? Math.round(v * LB * 100) / 100 : v);
/** "42,5 kg" o "93,5 lb". */
export const peso = kg => (kg == null || kg === '' ? '' : `${String(enUnidad(kg)).replace('.', ',')} ${unidadPeso()}`);
/** "40 kg × 10, 10 · 42,5 kg × 8": series agrupadas por peso, en la unidad de la persona. */
export function seriesTexto(series) {
  const partes = [];
  for (const s of series) {
    if (!partes.length || partes.at(-1).carga !== s.carga_kg) partes.push({ carga: s.carga_kg, reps: [] });
    partes.at(-1).reps.push(s.reps ?? '?');
  }
  return partes.map(p => `${p.carga ? `${peso(p.carga)} × ` : ''}${p.reps.join(', ')}`).join(' · ');
}
/** Volumen grande con separador de miles: "1.240 kg". */
export const volumenTexto = kg => `${Math.round(enUnidad(kg) || 0).toLocaleString('es-CL')} ${unidadPeso()}`;

// ── Estado guardado en este navegador ───────────────────────────────────────
const CLAVE_ORIGINAL = 'entreno-v2';
let errorPerfilPrueba = null;
export let errorRetornoCuenta = null;
// El acceso vuelve al perfil que lo pidió, antes de elegir sus claves de datos y sesión.
// Un retorno inválido conserva la selección actual; nunca se interpreta como una copia local dañada.
if (CONFIG.modoPrueba && typeof location !== 'undefined') {
  try {
    const retorno = perfilDelRetornoCuenta(location.href, localStorage);
    if (retorno) seleccionarPerfilPrueba(localStorage, retorno.perfilId);
  } catch (e) { errorRetornoCuenta = e.message; }
}
export const perfilDePrueba = (() => {
  try { return CONFIG.modoPrueba ? perfilPruebaActivo(localStorage) : null; }
  catch (e) { errorPerfilPrueba = e.message; return null; }
})();
const CLAVE_PERSONAL = perfilDePrueba ? clavePerfilPrueba(perfilDePrueba.id) : CLAVE_ORIGINAL;
const AMBITO_LOCAL = perfilDePrueba ? `prueba:${perfilDePrueba.id}` : 'local';
/** La sesión del correo también es independiente para cada botón de prueba. */
export const claveSesionCuenta = () => claveSesionPerfilPrueba(perfilDePrueba?.id || null);
let CLAVE = CLAVE_PERSONAL;
export let ambitoDatos = AMBITO_LOCAL;
export let modoEjemplo = false;
/** Avisos de cada guardado, sin argumentos (app/sesion-nube.js sube la sesión en curso). Nunca impiden guardar. */
export const alGuardar = new Set();
export let errorGuardado = errorPerfilPrueba;
let lecturaFallida = Boolean(errorPerfilPrueba);
// El reloj del aviso corto cuando no se puede guardar (programarAvisoGuardado, más abajo).
let relojAvisoGuardado = 0, ultimoAvisoGuardado = null;
const VACIO = () => ({
  vista: 'inicio', seccion: 0, respuestas: {}, plan: null, semana: 1,
  bienestar: {}, registro: {}, notas: {}, sesiones: [], chat: [], consentimientos: {},
  suplementos: [], tomas: [], indicaciones: [], checkins: {}, macro: null, descargaNo: {}, lugarSesion: {}, filas: {}, descansos: {}, descansosMedidos: {}, pedido: '', mensaje: null,
  marcasPlan: {},
});
export let E = VACIO();
try {
  if (errorPerfilPrueba) throw new Error(errorPerfilPrueba);
  const guardado = localStorage.getItem(CLAVE);
  if (perfilDePrueba && guardado == null) throw new Error('Falta la copia de ese perfil');
  const viejo = CLAVE_PERSONAL === CLAVE_ORIGINAL ? JSON.parse(localStorage.getItem('entreno-demo-v1') || 'null') : null;
  E = { ...E, ...(viejo ? { respuestas: viejo.respuestas, plan: viejo.plan } : {}), ...JSON.parse(guardado || '{}') };
  corregirHistorial(E.sesiones, indice, E); // solo en memoria: se guarda con el próximo cambio
  compactarChat(E.chat, { protegida: E.chatPorTraer?.id }); // propuestas viejas: sin su plan completo, igual en memoria
} catch { lecturaFallida = true; errorGuardado = errorPerfilPrueba || 'No pude leer tus datos guardados. Descarga un respaldo de esta sesión antes de cerrar.'; programarAvisoGuardado(); }
// La segunda copia (IndexedDB) se lee al cargar cada ámbito (al abrir y al entrar a una cuenta), antes de escribirla de
// nuevo: si el almacenamiento principal quedó atrás, recuperarCopia() la usa. alCargar guarda la hora del estado
// principal tal como estaba al cargarlo.
let revisionLocal = 0;
let alCargar = { clave: CLAVE, guardadoEn: lecturaFallida ? 0 : Number(E.guardadoEn) || 0, lectura: leerCopia(CLAVE), consumida: false, revisionInicial: revisionLocal };
// Los ejercicios que crea la persona (nucleo/propios.js) se suman al catálogo del teléfono: así el banco, Hoy, el
// validador y el historial los tratan como cualquier otro. Se rehace en cada guardado (cambia con la cuenta o el ejemplo).
export function alinearPropios() {
  migrarProgresion(E);
  migrarDescansos(E);
  if (!Array.isArray(indice.ejercicios)) return;
  const propios = Array.isArray(E.ejerciciosPropios) ? E.ejerciciosPropios : [];
  for (const [id, e] of indice.porId) if (e.propio) indice.porId.delete(id);
  for (let i = indice.ejercicios.length - 1; i >= 0; i--) if (indice.ejercicios[i].propio) indice.ejercicios.splice(i, 1);
  for (const e of propios) if (e?.id && !indice.porId.has(e.id)) { const ej = { ...e, propio: true }; indice.ejercicios.push(ej); indice.porId.set(ej.id, ej); }
  alinearNombres();
}
/** Los nombres que eligió la persona (nucleo/nombres-elegidos.js), en el catálogo, en su plan y en el día pasado a medio
 *  anotar. Se rehace en cada guardado: cambian con la cuenta, y el plan que baja de ella viene sin nombres. */
export function alinearNombres() {
  aplicarNombres(indice, E.ajustesSesion?.nombres);
  renombrarPlan(E.plan, indice); renombrarPlan({ dias: [E.borradorPasado] }, indice);
}
export function guardar() {
  const reloj = () => globalThis.performance?.now?.() ?? Date.now();
  const inicio = reloj();
  if (esperaPronto) { clearTimeout(esperaPronto); esperaPronto = 0; } // lo escrito hasta ahora entra en este guardado
  revisionLocal += 1;
  alinearPropios();
  for (const fn of alGuardar) try { fn(); } catch { /* un aviso nunca impide guardar */ }
  try {
    if (lecturaFallida) throw new Error('Los datos anteriores no se pudieron leer');
    if (ambitoDatos !== AMBITO_LOCAL && !modoEjemplo && E.firmaPreferenciasCuenta) {
      const p = { unidad: E.respuestas?.unidad || 'kg', asistente: E.asistente || 'entrenadora' };
      if (JSON.stringify(p) !== E.firmaPreferenciasCuenta) E.preferenciasPendientes = p;
    }
    E.guardadoEn = Date.now();
    const texto = JSON.stringify(E);
    // La segunda copia se programa antes de escribir el principal: si este falla (sin espacio), la copia queda igual.
    escribirCopia(CLAVE, texto, E.guardadoEn);
    localStorage.setItem(CLAVE, texto);
    if (localStorage.getItem(CLAVE) !== texto) throw new Error('La copia guardada no coincide');
    try { medirGuardado(Math.round((reloj() - inicio) * 10) / 10, texto.length); } catch { /* medir nunca impide guardar */ }
    errorGuardado = null; sinEspacio = false;
    document.getElementById('error-guardado')?.remove();
    return true;
  } catch (e) {
    // Sin espacio (Safari da unos 5 MB y ahí conviven varias copias completas): se mueven las otras a IndexedDB y
    // se vuelve a guardar, una sola vez por ejecución (al cerrar se guarda varias veces seguidas).
    sinEspacio = !lecturaFallida && (e?.name === 'QuotaExceededError' || e?.code === 22 || /quota/i.test(e?.message || ''));
    errorGuardado = sinEspacio ? ESPACIO_LLENO : 'No se guardaron los últimos cambios en este teléfono. Descarga un respaldo antes de cerrar o recargar.';
    // El estado interno conserva el fallo; no se interrumpe el entrenamiento con un aviso persistente.
    document.getElementById('error-guardado')?.remove();
    // Mientras se libera espacio no se avisa: el aviso sale solo si después de liberar el guardado sigue sin caber
    // (18 de diciembre de 2026: el aviso salía a los 2,5 segundos aunque mover las otras copias todavía no terminaba).
    if (sinEspacio && !liberacion) {
      liberacion = liberarEspacio(MOVIBLE, DEJAR).then(() => guardar()).catch(() => false);
      liberacion.then(ok => { if (!ok) avisarSiFaltaCopia(); });
      return false;
    }
    if (sinEspacio) avisarSiFaltaCopia(); else programarAvisoGuardado();
    return false;
  }
}
// Sin espacio en el principal, el cambio igual queda en la segunda copia (IndexedDB, que tiene mucho más espacio): se
// escribió antes de intentar el principal, y al abrir se recupera desde ahí. Solo se avisa si esa copia tampoco quedó.
// 18 de diciembre de 2026: el aviso decía que el teléfono se había quedado sin espacio, aunque el teléfono tenía espacio
// de sobra (lo lleno era el principal, unos 5 MB que Safari da a cada página) y el cambio sí estaba guardado.
const ESPACIO_LLENO = 'No pude guardar el último cambio en este teléfono: se llenó el espacio que Safari le da a Entreno.';
function avisarSiFaltaCopia() {
  const clave = CLAVE, guardadoEn = E.guardadoEn;
  vaciarCopia().then(() => leerCopia(clave, { renovar: true }))
    .then(copia => { if (!((Number(copia?.guardadoEn) || 0) >= guardadoEn)) programarAvisoGuardado(); })
    .catch(() => programarAvisoGuardado());
}
// Sin aviso fijo (se quitó el 13 de octubre de 2026 porque interrumpía), pero un guardado que sigue fallando no pasa en
// silencio: un aviso corto que se va solo y queda en la campana, a los pocos segundos y como mucho cada 10 minutos
// (nucleo/aviso-guardado.js). Si el siguiente guardado funciona, no sale nada.
function programarAvisoGuardado() {
  if (relojAvisoGuardado || typeof setTimeout !== 'function') return;
  relojAvisoGuardado = setTimeout(() => {
    relojAvisoGuardado = 0;
    const ahora = Date.now();
    if (typeof document === 'undefined' || !tocaAvisoGuardado({ fallo: errorGuardado, ultimoAviso: ultimoAvisoGuardado, ahora })) return;
    ultimoAvisoGuardado = ahora;
    try { avisar(textoAvisoGuardado(errorGuardado), 'ojo'); } catch { /* el aviso nunca impide seguir */ }
  }, ESPERA_AVISO_GUARDADO_MS);
  relojAvisoGuardado?.unref?.(); // en las pruebas con Node, el reloj no deja el proceso esperando
}
// Las copias completas que se pueden pasar a IndexedDB sin perder nada: otras cuentas (se recuperan desde su copia al
// volver a ellas), el ejemplo y las copias de seguridad de una recuperación.
// Las copias locales (el perfil de antes de entrar con una cuenta, los perfiles de prueba de la primera beta y la
// migración antigua) también se mueven, pero solo con una cuenta abierta que ya tiene datos: el traslado del perfil
// local (resumenLocal, traerPerfilLocal) lo lee del principal y solo se ofrece con la cuenta vacía. Al volver al perfil
// local se recupera desde su copia, igual que otra cuenta.
// 18 de diciembre de 2026: tras el traslado de octubre esas copias quedaron para siempre en el principal, duplicando el
// historial en los 5 MB de Safari, y el iPhone ya no podía guardar la cuenta. Con un perfil de prueba activo de la
// primera beta, el arreglo de la mañana no las movía (solo miraba entreno-v2 como perfil personal).
const COPIA_DE_OTRO = /^entreno-(cuenta-|anterior-|antes-separar-demo$|ejemplo-v1$)/;
const COPIA_LOCAL = /^entreno-(v2|demo-v1|prueba-[a-z][a-z0-9_]*)$/;
const cuentaConDatos = () => ambitoDatos !== AMBITO_LOCAL && !modoEjemplo && !cuentaVaciaParaTraslado();
const MOVIBLE = k => k !== CLAVE && (COPIA_DE_OTRO.test(k) || ((COPIA_LOCAL.test(k) || k === CLAVE_PERSONAL) && cuentaConDatos()));
// Un perfil de prueba se lee del principal al abrir (sin su clave, la app no puede leer los datos): al moverlo o
// borrarlo queda un estado vacío sin hora, y su copia de IndexedDB, si la hay, se recupera al volver a ese perfil.
const DEJAR = k => (/^entreno-prueba-/.test(k) ? '{}' : null);
let sinEspacio = false, liberacion = null;
// Mientras se escribe en un campo, cada tecla no reescribe todo: se guarda 300 ms después de la última (guardarPronto).
// Marcar una serie, cambiar de pantalla, pasar al fondo o cualquier guardar() incluyen lo escrito hasta ese momento.
let esperaPronto = 0;
let personal = E;
export function guardarPronto() {
  revisionLocal += 1; // ya hay un cambio, aunque todavía no esté escrito (recuperarCopia no debe pisarlo)
  clearTimeout(esperaPronto);
  esperaPronto = setTimeout(guardar, 300);
}
/** Antes de quedarse sin espacio (app/actualizacion.js, al abrir): pasa a IndexedDB las copias que no son la activa. */
export const liberarOtrasCopias = () => liberarEspacio(MOVIBLE, DEJAR);
/**
 * Con la cuenta al día (todo lo pendiente ya subido, app/app.js), deja en el principal solo la copia de la cuenta: borra
 * las copias locales viejas que ya están enteras en la cuenta (nucleo/copia-en-cuenta.js) y pasa las demás copias
 * completas a IndexedDB. Devuelve cuántas copias borró.
 */
export async function ordenarCopias() {
  if (!cuentaConDatos() || !alCargar.consumida || lecturaFallida || (E.pendientes || []).length) return 0;
  const claves = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k !== CLAVE && (COPIA_LOCAL.test(k) || k === CLAVE_PERSONAL)) claves.push(k); }
  let borradas = 0;
  for (const k of claves) {
    let vieja;
    try { vieja = JSON.parse(localStorage.getItem(k) || 'null'); } catch { continue; }
    if (!vieja || !Object.keys(vieja).some(x => x !== 'guardadoEn') || !copiaYaEnCuenta(vieja, E)) continue;
    try { await borrarCopia(k); } catch { continue; } // sin IndexedDB no se borra nada
    localStorage.removeItem(k);
    const resto = DEJAR(k);
    if (resto != null) localStorage.setItem(k, resto);
    borradas += 1;
  }
  await liberarEspacio(MOVIBLE, DEJAR);
  if (sinEspacio) guardar();
  return borradas;
}
/** Guarda y, si falló por espacio, espera a que se libere y reintenta. Para lo que no puede seguir sin guardar. */
export async function guardarConEspacio() {
  if (guardar()) return true;
  if (!sinEspacio) return false;
  liberacion ||= liberarEspacio(MOVIBLE, DEJAR).then(() => guardar()).catch(() => false);
  await liberacion;
  return guardar();
}
/** Para el aviso: cuánto ocupa el almacenamiento principal y si falta espacio. */
export const estadoAlmacenamiento = () => ({ sinEspacio, ...usoAlmacenamiento() });
let claveAntesEjemplo = CLAVE_PERSONAL;
alinearPropios();
export function entrarEjemplo() {
  if (!modoEjemplo) { guardar(); personal = E; claveAntesEjemplo = CLAVE; }
  modoEjemplo = true; CLAVE = 'entreno-ejemplo-v1'; E = VACIO();
}
export function salirEjemplo() {
  modoEjemplo = false; CLAVE = claveAntesEjemplo; E = personal; guardar();
}
/** Una copia distinta por cuenta. Lo local solo se transfiere por elección explícita. */
export function activarCuenta(id = null) {
  if (modoEjemplo) salirEjemplo();
  const nueva = id ? `entreno-cuenta-${id}${perfilDePrueba ? '-prueba-' + perfilDePrueba.id : ''}` : CLAVE_PERSONAL;
  if (CLAVE === nueva) return;
  const sinCambiosDesdeCarga = !lecturaFallida && !alCargar.consumida && alCargar.clave === CLAVE && revisionLocal === alCargar.revisionInicial;
  if (!sinCambiosDesdeCarga && !guardar()) throw new Error('Respalda los cambios pendientes antes de cambiar de cuenta.');
  let datos;
  try { datos = JSON.parse(localStorage.getItem(nueva) || '{}'); }
  catch { throw new Error('No pude leer la copia de esa cuenta. Tus datos actuales se conservan.'); }
  E = { ...VACIO(), ...datos }; CLAVE = nueva; ambitoDatos = id || AMBITO_LOCAL; personal = E;
  corregirHistorial(E.sesiones, indice, E);
  compactarChat(E.chat, { protegida: E.chatPorTraer?.id });
  alCargar = { clave: nueva, guardadoEn: Number(datos.guardadoEn) || 0, lectura: leerCopia(nueva, { renovar: true }), consumida: false, revisionInicial: revisionLocal };
  // La copia nueva se recupera antes de guardar: no dar una hora nueva a un estado vacío todavía.
  lecturaFallida = false; alinearPropios();
}
export function resumenLocal() {
  const d = JSON.parse(localStorage.getItem(CLAVE_PERSONAL) || '{}');
  return { perfil: Boolean(Object.keys(d.respuestas || {}).length), sesiones: (d.sesiones || []).filter(s => s.origen !== 'ejemplo').length };
}
export function revisionTrasladoLocal() {
  return revisarTrasladoCuenta(JSON.parse(localStorage.getItem(CLAVE_PERSONAL) || '{}'), hoy());
}
// La recuperación se acredita solo en esta ejecución y para esta copia de la cuenta.
let cuentaLeida = null;
export function marcarCuentaRecuperada(usuario = null) { cuentaLeida = usuario ? { usuario, estado: E } : null; }
export function cuentaRecuperada(usuario) { return Boolean(usuario && cuentaLeida?.usuario === usuario && cuentaLeida.estado === E); }
export function cuentaVaciaParaTraslado() {
  return !E.plan && !E.planPendiente && !Object.keys(E.respuestas || {}).some(k => k !== 'unidad') && !E.sesiones.length
    && !E.indicaciones.length && !E.suplementos.length && !E.tomas.length && !Object.keys(E.bienestar).length
    && !Object.keys(E.notasFijas || {}).length && !E.ejerciciosPropios?.length && !E.medidas?.length;
}
export function traerPerfilLocal(usuario) {
  if (!cuentaRecuperada(usuario)) throw new Error('Primero hay que revisar qué tiene tu cuenta: Perfil, Cuenta.');
  if (CLAVE === CLAVE_PERSONAL || !cuentaVaciaParaTraslado()) throw new Error('La cuenta debe estar vacía para copiar el perfil local.');
  const d = JSON.parse(localStorage.getItem(CLAVE_PERSONAL) || '{}');
  const revision = revisarTrasladoCuenta(d, hoy());
  if (!revision.ok) throw new Error(revision.mensaje);
  E = { ...VACIO(), ...structuredClone(d), pendientes: [], chat: [] };
  E.sesiones = E.sesiones.filter(s => s.origen !== 'ejemplo').map(s => ({ ...s, enCuenta: false }));
  E.bienestar = Object.fromEntries(Object.entries(E.bienestar).map(([f, b]) => [f, { ...b, enCuenta: false }]));
  E.indicaciones = E.indicaciones.map(i => ({ ...i, enCuenta: false, archivo: null, archivoPendiente: false }));
  // Las fotos y documentos no se transfieren automáticamente entre ámbitos.
  if (!guardar()) throw new Error('No pude guardar la copia en este teléfono.');
}
// El historial ficticio antiguo se conserva aparte y se excluye del perfil personal.
if (E.sesiones.some(s => s.origen === 'ejemplo')) {
  try { localStorage.setItem('entreno-antes-separar-demo', JSON.stringify(E)); }
  catch { errorGuardado = 'No pude guardar la copia previa de tus datos. Descarga un respaldo antes de continuar.'; }
  if (!errorGuardado) { E.sesiones = E.sesiones.filter(s => s.origen !== 'ejemplo'); guardar(); }
}

export const reiniciar = () => { lecturaFallida = false; E = VACIO(); guardar(); };
/**
 * Al abrir: si la segunda copia es más reciente que el almacenamiento principal (el teléfono lo borró o una escritura
 * falló), vuelve a lo último que se escribió. Devuelve true si recuperó algo.
 */
export async function recuperarCopia() {
  const carga = alCargar, { clave, guardadoEn } = carga, revision = revisionLocal;
  if (carga.consumida || modoEjemplo || CLAVE !== clave) return false;
  const copia = await carga.lectura;
  if (carga !== alCargar || CLAVE !== clave || modoEjemplo || carga.consumida) return false;
  carga.consumida = true;
  // Si la persona guardó algo mientras se leía la copia, conserva esos cambios actuales.
  if (revision !== revisionLocal) return false;
  const estado = estadoDeCopia(guardadoEn, copia);
  if (!estado) return false;
  E = { ...VACIO(), ...estado };
  corregirHistorial(E.sesiones, indice, E);
  personal = E;
  lecturaFallida = false; errorGuardado = null;
  guardar();
  return true;
}
/** La navegación automática nunca debe convertir una copia todavía sin recuperar en una escritura nueva. */
export function guardarRetorno(pantalla) {
  if (!modoEjemplo && !alCargar.consumida) return false;
  E.pantallaGuardada = pantalla;
  return guardar();
}
// Al pasar al fondo o cerrar se guarda una sola vez: primero se anota lo que pidan las vistas (la pantalla para volver,
// app/app.js), después se guarda y la segunda copia se escribe de inmediato. Un pagehide justo después de pasar al
// fondo, sin cambios entre medio, no vuelve a escribir.
const antesDeOcultar = [];
export const alOcultar = fn => { antesDeOcultar.push(fn); };
let revisionOculta = null;
function guardarAlOcultar() {
  if (lecturaFallida || !(modoEjemplo || alCargar.consumida)) return;
  if (revisionOculta === revisionLocal && !esperaPronto) return;
  for (const fn of antesDeOcultar) { try { fn(); } catch { /* la pantalla de retorno es opcional */ } }
  guardar();
  revisionOculta = revisionLocal;
  vaciarCopia();
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') guardarAlOcultar(); });
  globalThis.addEventListener?.('pagehide', guardarAlOcultar);
}
/** Versión de prueba: borra el cuestionario y el plan para volver a probarlos, y deja lo anotado (historial,
 *  series, notas, suplementos e indicaciones). */
export function empezarDeNuevo() {
  E.vista = 'cuestionario'; E.paso = 0; E.seccion = 0;
  E.mensaje = 'Puedes revisar tus respuestas. Tus registros y tu perfil se conservan.';
  guardar();
}

/** Respaldo de todo lo anotado en este teléfono. Desde la versión 2 incluye las fotos de progreso: [{id, fecha, angulo, datos}]. */
export const respaldo = (fotos = []) => ({ app: 'entreno', version: 2, creado: new Date().toISOString(), estado: E, fotos });
export function restaurar(r) {
  validarRespaldo(r, new Set([...[...indice.porId.values()].filter(e => !e.propio).map(e => e.id), ...(r.estado?.ejerciciosPropios || []).map(e => e?.id)]));
  const antes = E, bloqueoAnterior = lecturaFallida;
  lecturaFallida = false;
  E = { ...VACIO(), ...structuredClone(r.estado), vista: 'hoy', mensaje: null };
  corregirHistorial(E.sesiones, indice, E);
  if (!modoEjemplo) E.sesiones = E.sesiones.filter(s => s.origen !== 'ejemplo');
  if (!guardar()) { E = antes; lecturaFallida = bloqueoAnterior; throw new Error('No pude guardar el respaldo. Tus datos anteriores se conservan.'); }
}
/** Muestra esa semana del plan la próxima vez que se abra Semana (si no, se abre la semana en curso). */
export const sesionVista = { semanaElegida: false };
export function mostrarSemana(n) { E.semana = n; sesionVista.semanaElegida = true; }
export const R = () => E.respuestas;
export const D = () => derivar(R(), C, hoy());

/** Contexto que esperan las funciones del núcleo (coach, agenda, explicar). */
/** Fechas del plan ya hechas (en la app o en Hevy): al reacomodar la semana, esas no se mueven. */
function hechasDelPlan() {
  if (!E.plan?.dias?.length) return [];
  const r = estadoDelPlan(E.plan, E.sesiones, { hoy: hoy(), marcas: E.marcasPlan || {} });
  return [...r.porDia].filter(([, e]) => ['hecha', 'recuperada', 'adelantada', 'hecha_sin_registro'].includes(e.t)).map(([f]) => f);
}
function fechasConEntreno() {
  const enRegistro = Object.entries(E.registro || {}).filter(([, ejs]) => Object.values(ejs || {}).some(l => Array.isArray(l) && l.some(x => x?.hecho))).map(([f]) => f);
  const marcadas = Object.entries(E.marcasPlan || {}).filter(([, v]) => v === 'hecha').map(([f]) => f);
  return [...new Set([...enRegistro, ...marcadas, ...(E.sesiones || []).map(x => x.fecha).filter(Boolean)])];
}
export const ctxNucleo = () => ({
  plan: E.plan, hoy: hoy(), respuestas: R(), derivados: D(), indice, evidencia: EVIDENCIA, consentimientos: E.consentimientos, indicaciones: E.indicaciones, registro: E.registro,
  hechas: hechasDelPlan(),
  // Para las pausas (nucleo/pausas.js): cualquier día entrenado cuenta, también lo marcado como hecho sin anotar.
  entrenadas: fechasConEntreno(),
  bloque: E.macro?.actual ?? null,
  // Series anotadas con fecha, para calcular el peso de un ejercicio cambiado (se arma solo si se usa).
  get historial() { return seriesAnotadas(E.sesiones, E.registro, '', { maquinaActual: true }); },
});

/** Cambia el plan local y, con cuenta, lo guarda en el servidor (que lo valida). */
/** Cambia el plan aquí y, con cuenta, en el servidor. Devuelve el aviso si el servidor no lo aceptó (o null). */
/** Avisos de cambio del plan (app/datos-nube.js sube aparte sus ejercicios propios). Se llaman con (anterior, nuevo). */
export const alCambiarPlan = new Set();
/**
 * Cómo terminó el guardado del plan en la cuenta, para la campanita (app/campana.js): {rechazo} si el servidor no lo
 * aceptó, {sinSenal} si no se pudo llegar a él, y {guardado: true} cuando un plan que había quedado rechazado por fin
 * se guarda. El aviso flotante dura un par de segundos; en la campanita el rechazo queda con su punto rojo hasta que se
 * revisa (Francisco, 5 de noviembre de 2026: el rechazo del servidor no aparecía en la campana).
 */
export const alGuardarPlanCuenta = new Set();
/**
 * Un cambio de ejercicio "desde hoy en adelante" queda en las respuestas (nucleo/reemplazos-fijos.js) y en la cuenta:
 * así un plan o un bloque nuevo no devuelve el ejercicio que se sacó. fijo: {de, a}, o null (no hace nada).
 */
export function recordarReemplazo(fijo, nube) {
  if (!fijo?.de || !fijo?.a || !E.respuestas) return;
  const antes = E.respuestas, nuevas = anotarReemplazo(antes, fijo.de, fijo.a);
  if (nuevas === antes) return;
  E.respuestas = nuevas; subirRespuestas(nube, { antes });
}
/** Guarda el cardio fijado "desde hoy, siempre" (o lo quita con null) para que los planes nuevos lo mantengan. */
export function recordarCardioFijo(fijo, nube) {
  if (!E.respuestas || fijo === undefined) return;
  const antes = E.respuestas, { cardio_fijo: _, ...resto } = antes;
  E.respuestas = fijo ? { ...resto, cardio_fijo: fijo } : resto; subirRespuestas(nube, { antes });
}
export async function cambiarPlan(plan, mensaje, nube) {
  const estado = E, usuario = nube?.usuarioId?.();
  if (E.chatPorTraer) {
    const aviso = FALTA_CHAT;
    E.mensaje = aviso; guardar();
    for (const fn of alGuardarPlanCuenta) fn({ bloqueado: aviso });
    return aviso;
  }
  seguirAparte(E.plan, plan); // con una sesión libre abierta, mover el día mueve lo que tocaba
  // Lo de una sesión libre abierta queda en este teléfono: en la cuenta sigue lo que tocaba ese día (nucleo/dia-aparte.js).
  const remoto = nube?.conectado() && !plan.libre && (E.planPendiente || !soloAparte(E.plan, plan));
  // La base de este cambio: el plan de la cuenta que el teléfono tenía antes de tocarlo. Con un cambio todavía sin
  // subir, la base sigue siendo la de ese primer cambio (nucleo/base-plan.js).
  if (!E.planPendiente && E.plan?.id) E.planBase = E.plan.id;
  // La copia pendiente también impide confirmar otra propuesta mientras esta
  // escritura sigue en curso, y permite recuperarla si se cierra la app.
  if (remoto) E.planPendiente = structuredClone(plan);
  else if (plan.libre) delete E.planPendiente;
  // Antes de cambiar, una copia del plan anterior para poder deshacerlo (como los cambios del Coach de OpenGym). Solo las
  // últimas tres: un plan pesa, y el teléfono tiene poco espacio. Lo registrado nunca está en la copia ni se toca.
  if (E.plan && !E.plan.libre && plan !== E.plan && textoPlan(E.plan) !== textoPlan(plan)) {
    E.cambiosPlan = [{ cuando: new Date().toISOString(), mensaje: mensaje || 'Cambio del plan', plan: structuredClone(E.plan) }, ...(E.cambiosPlan || [])].slice(0, 3);
  }
  const anterior = E.plan;
  // Un ejercicio que sale de la sesión en curso (reemplazado, ajustado) conserva sus series hechas para guardarlas.
  if (Object.keys(E.registro || {}).length) E.retirados = retiradosAlCambiar(anterior, plan, { registro: E.registro, sesiones: E.sesiones, retirados: E.retirados || {} });
  filasAlCambiarPlan(anterior, plan, E.registro, E.filas);
  E.plan = plan; E.mensaje = mensaje || null; guardar();
  for (const fn of alCambiarPlan) fn(anterior, plan);
  // El plan libre (entrenar sin plan) queda en el teléfono; las sesiones sí se sincronizan.
  if (!remoto) return null;
  const firma = textoPlan(plan);
  const vigente = () => E === estado && nube?.usuarioId?.() === usuario && E.plan === plan && textoPlan(E.plan) === firma && !E.chatPorTraer;
  const cambioDeAmbito = 'La cuenta o el plan cambió mientras se guardaba. Revisa el estado actual antes de continuar.';
  try {
    const r = await nube.guardarPlan(plan, baseParaGuardar(E));
    if (!vigente()) return cambioDeAmbito;
    const habiaRechazo = Boolean(E.planRechazado);
    E.plan.id = r.id; E.planBase = r.id; delete E.planPendiente; delete E.planRechazado; guardar();
    if (habiaRechazo) for (const fn of alGuardarPlanCuenta) fn({ guardado: true });
    return null;
  }
  catch (e) {
    if (!vigente()) return cambioDeAmbito;
    // El plan cambió en la cuenta: no es un rechazo del plan. Queda pendiente y la sincronización lo resuelve mostrando
    // cuál queda (app/app.js), sin cambiarle la sesión a media serie.
    if (e.status === 409 && e.datos?.conflicto) {
      const aviso = 'Tu plan cambió desde otro teléfono. Lo que hiciste quedó guardado aquí, y al revisar tu cuenta te digo cuál queda.';
      E.mensaje = aviso; E.planPendiente = structuredClone(plan); guardar();
      for (const fn of alGuardarPlanCuenta) fn({ sinSenal: aviso });
      return aviso;
    }
    const motivo = e.datos?.errores?.map(x => x.mensaje).join(' ') || e.message;
    const aviso = faltaSenal(e) ? 'Listo en este teléfono. Se guarda solo en tu cuenta cuando haya señal.' : `Se cambió en este teléfono, pero tu cuenta no lo aceptó: ${motivo}`;
    E.mensaje = aviso; guardar();
    E.planPendiente = structuredClone(plan);
    // Con respuesta del servidor es un rechazo; sin respuesta, falta de señal (se sube al sincronizar).
    if (e.status) E.planRechazado = { cuando: new Date().toISOString(), motivo };
    guardar();
    for (const fn of alGuardarPlanCuenta) fn(e.status ? { rechazo: motivo } : { sinSenal: motivo });
    return aviso;
  }
}

/** Número escrito por la persona. Recibe con manga ancha lo que la gente escribe de verdad: "42,5", "42.5", " 42,5 kg",
 *  "1.250,5" o "1,250.5". Vacío o inválido → null. */
export function numero(v) {
  let t = String(v ?? '').replace(/\s+/g, '').replace(/(kgs?|lbs?|min|km|reps?)\.?$/i, '');
  if (t === '') return null;
  if (t.includes(',') && t.includes('.')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else t = t.replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
/** Número para mostrar en un campo, con coma decimal. */
export const coma = x => (x == null || x === '' ? '' : String(x).replace('.', ','));

// ── Avisos flotantes ────────────────────────────────────────────────────────
let relojAviso = null, marcoAviso = 0;
/** Milisegundos que se ve un aviso: 4 segundos, y hasta 6,5 si el texto es largo, como una notificación del teléfono. */
export const duracionAviso = texto => Math.min(6500, Math.max(4000, 2500 + String(texto).length * 30));
/** Quién se entera de cada aviso: la campanita los guarda (app/campana.js). */
export const alAvisar = new Set();
let abrirAvisos = null;
/** La campanita entrega cómo abrirse en un aviso: tocar el aviso flotante lo abre ahí, con el texto completo. */
export const configurarAvisos = fn => { abrirAvisos = fn; };
// Las barras de abajo sobre las que se para un aviso, para no tapar "Seguir", "Deshacer" ni los botones de la sesión.
const BARRAS_ABAJO = '.nav-inferior, #mini-sesion, #coach-redaccion, .acciones-sesion, .acc-pasos, .ts-barra, .pie-rapido, #barra-pausa, #barra-deshacer, #descanso.visible:not(.grande)';

/** Deja el aviso abajo, sobre lo que haya ahí (una barra o una hoja), así no tapa títulos ni "Cancelar". Con el teclado
 *  abierto o el descanso a pantalla completa va arriba. Devuelve false si una hoja alta no le deja lugar. */
function ubicarAviso(el) {
  const alto = window.innerHeight, arriba = () => { el.style.top = 'calc(env(safe-area-inset-top,0px) + 8px)'; el.style.bottom = 'auto'; };
  el.style.top = el.style.bottom = '';
  const hoja = document.querySelector('#hoja .hoja');
  if (hoja) {
    // Sobre la hoja; si Deshacer ya está ahí, sobre él.
    const barra = document.querySelector('#barra-deshacer.visible');
    const base = hoja.offsetHeight + (barra && barra !== el && barra.style.visibility !== 'hidden' ? barra.offsetHeight + 8 : 0);
    if (alto - base < el.offsetHeight + 60) { arriba(); return false; }
    el.style.bottom = `${base + 8}px`;
    return true;
  }
  if ((window.visualViewport?.height ?? alto) < alto - 120 || document.querySelector('#descanso.visible.grande')) { arriba(); return true; }
  sobreLasBarras(el);
  return true;
}
/** Sube `el` sobre las barras que haya abajo (el menú, la sesión minimizada, los botones de la sesión o Deshacer). */
export function sobreLasBarras(el) {
  const alto = window.innerHeight;
  const topes = [...(document.querySelectorAll?.(BARRAS_ABAJO) || [])]
    .filter(x => x !== el && getComputedStyle(x).visibility !== 'hidden')
    .map(x => x.getBoundingClientRect()).filter(r => r.height && r.top < alto && r.bottom > alto - 220).map(r => r.top);
  el.style.bottom = topes.length ? `${Math.round(alto - Math.min(...topes)) + 8}px` : '';
}
let enEspera = null; // el aviso que no cupo sobre una hoja alta: sale al cerrarla
let vigia = null;
/** Lo de abajo cambia solo (otra pantalla, la sesión que se minimiza, el descanso, una hoja): el aviso y Deshacer que
 *  estén a la vista se vuelven a ubicar. */
export function recolocar() {
  const barra = document.getElementById('barra-deshacer'), el = document.getElementById('aviso-flotante');
  const hayBarra = barra?.classList.contains('visible');
  // Sin lugar sobre una hoja alta, Deshacer se esconde para no tapar sus botones, y vuelve si queda espacio.
  if (hayBarra) { barra.style.visibility = ''; if (!ubicarAviso(barra)) barra.style.visibility = 'hidden'; }
  const hayAviso = el?.classList.contains('visible');
  if (hayAviso && !ubicarAviso(el) && !el.classList.contains('ojo')) {
    enEspera = { texto: el.firstChild.textContent };
    el.classList.remove('visible'); clearTimeout(relojAviso);
  }
  if (!hayBarra && !hayAviso) { clearInterval(vigia); vigia = null; }
}
/** Mira lo de abajo mientras haya algo a la vista, y deja de mirar cuando no queda nada. */
export function vigilarAbajo() { vigia ||= globalThis.setInterval?.(recolocar, 150) ?? null; }
if (typeof document !== 'undefined') {
  document.addEventListener?.('cambio-abajo', recolocar);
  document.addEventListener?.('hoja-cerrada', () => {
    const e = enEspera;
    if (!e || document.getElementById('hoja')) return;
    enEspera = null;
    mostrarAviso(document.getElementById('aviso-flotante'), e.texto);
  });
}

function mostrarAviso(el, texto) {
  cancelAnimationFrame(marcoAviso);
  clearTimeout(relojAviso);
  marcoAviso = requestAnimationFrame(() => {
    // Con una hoja que llena la pantalla, lo que salió bien espera a que se cierre; lo que no resultó se ve al tiro.
    if (!ubicarAviso(el) && !el.classList.contains('ojo')) { enEspera = { texto }; el.classList.remove('visible'); return; }
    el.classList.add('visible');
    relojAviso = setTimeout(() => el.classList.remove('visible'), duracionAviso(texto));
    vigilarAbajo();
  });
}

/**
 * Aviso abajo, sobre la barra: se ve desde cualquier parte de la página, se va solo en 4 a 6,5
 * segundos y, al tocarlo, se abre en Avisos con el texto completo. Lo que no resultó lleva el punto naranjo, no el
 * verde (Francisco, 5 de noviembre de 2026).
 */
export function avisar(texto, tipo = /no se pudo|no pude|no se activ|no lo acept|rechaz|bloquead|todavía no|marca al menos/i.test(texto) ? 'ojo' : 'bien') {
  let el = document.getElementById('aviso-flotante');
  if (!el) {
    el = document.createElement('div');
    el.id = 'aviso-flotante';
    el.setAttribute('role', 'status');
    // Como una notificación del teléfono: tocarla la abre, con el texto completo y los avisos anteriores (la campanita).
    // Antes tocarla la cerraba, y quien la tocaba para leerla no alcanzaba a ver nada (beta, 9 de noviembre de 2026).
    // Si se toca antes de terminar de aparecer, la entrada pendiente se cancela: si no, volvía a aparecer y sin reloj.
    el.addEventListener('click', () => { cancelAnimationFrame(marcoAviso); el.classList.remove('visible'); clearTimeout(relojAviso); abrirAvisos?.(el.dataset.cuando); });
    document.body.append(el);
  }
  const cuando = new Date().toISOString();
  el.className = `aviso ${tipo}`;
  el.dataset.cuando = cuando;
  // La línea fina de abajo se descuenta con el tiempo que le queda al aviso (principios.css, 15).
  el.innerHTML = `<span class="aviso-texto"></span><span class="aviso-ver" aria-hidden="true">›</span><i class="aviso-resta" aria-hidden="true" style="--dur:${duracionAviso(texto)}ms"></i>`;
  el.firstChild.textContent = texto;
  for (const fn of alAvisar) { try { fn({ texto, tipo, cuando }); } catch { /* el aviso se ve igual */ } }
  enEspera = null;
  mostrarAviso(el, texto);
}
/** Muestra una sola vez el mensaje que dejó la última acción (E.mensaje). */
export function mostrarMensaje() {
  if (!E.mensaje) return;
  avisar(E.mensaje);
  E.mensaje = null;
  guardar();
}

// Formularios pequeños que se repiten.
export const chk = c => (c ? ' checked' : '');
export function escala(nombre, min, max, v, extremos, attrs = '') {
  let s = '<div class="escala">';
  for (let i = min; i <= max; i++) s += `<label><input type="radio" name="${nombre}" ${attrs} value="${i}"${chk(Number(v) === i)}>${i}</label>`;
  return s + `</div>${extremos ? `<div class="extremos"><span>${esc(extremos[0])}</span><span>${esc(extremos[1])}</span></div>` : ''}`;
}
export function opcionesRadio(nombre, opciones, v, attrs = '') {
  return `<div class="chips">${opciones.map(([val, t]) => `<label><input type="radio" name="${nombre}" ${attrs} value="${esc(val)}"${chk(String(v) === String(val))}>${esc(t)}</label>`).join('')}</div>`;
}

/** Todo lo de este teléfono ya está en la cuenta: no hay nada que la persona tenga que respaldar. */
export const cuentaAlDia = () => cuentaConDatos() && !(E.pendientes || []).length && !errorGuardado;

/** El orden "siempre así" de un día queda en las respuestas (nucleo/orden-fijo.js) y en la cuenta: lo usan los planes nuevos. */
export function recordarOrden(plantilla, ids, nube) {
  if (!E.respuestas) return;
  const antes = E.respuestas, nuevas = anotarOrden(antes, plantilla, ids);
  if (nuevas === antes) return;
  E.respuestas = nuevas; subirRespuestas(nube, { antes });
}

/**
 * Las respuestas cambiaron: se guardan aquí y van a la cuenta. Si no llegan (sin señal o un error), quedan marcadas y
 * suben primero en la próxima sincronización, así las viejas de la cuenta no las borran (nucleo/respuestas-cuenta.js).
 * `antes`: las respuestas de antes, solo cuando el plan ya cumple lo nuevo; así el Perfil no pide rehacerlo.
 * @returns {Promise<boolean>} true si quedaron en la cuenta (o si no hay cuenta donde guardarlas).
 */
export async function subirRespuestas(nube, { antes = null } = {}) {
  if (antes && E.firmaPlan) E.firmaPlan = firmaAlPreferir(E.firmaPlan, antes, E.respuestas);
  const estado = E, deCuenta = !modoEjemplo && ambitoDatos !== AMBITO_LOCAL;
  if (deCuenta) E.respuestasPendientes = true;
  guardar();
  if (!deCuenta) return true;
  if (!nube?.conectado?.()) return false;
  const enviadas = structuredClone(E.respuestas);
  try { await nube.guardarCuestionario(enviadas); }
  catch { return false; }
  if (E !== estado) return false;
  const listas = respuestasSubidas(E, enviadas);
  if (listas) guardar();
  return listas;
}
