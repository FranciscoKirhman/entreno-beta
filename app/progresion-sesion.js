// Para la próxima: al terminar una sesión, el resumen muestra cómo quedarían las próximas veces de cada ejercicio según
// lo que se hizo hoy (nucleo/progresion.js: ajustarTrasSesion), con el antes, el después y el porqué. Como la sesión
// viva, se aplica sola a los 10 segundos salvo que se rechace, y después se puede deshacer: es la segunda excepción a
// la regla 10 de AGENTS.md, pedida por Francisco el 25 de octubre de 2026. Si se sale del resumen antes, la cuenta
// sigue; si se cierra la app, se aplica al volver a abrirla.
import { unBrazoEn } from '../nucleo/brazos.js';
import { comoEnSesion, deOtraMaquina } from '../nucleo/maquinas.js';
import { E, R, indice, guardar, cambiarPlan, esc, peso, fechaCorta, hoy, avisar } from './comun.js';
import { ajustarTrasSesion, deshacerAjustes } from '../nucleo/progresion.js';
import { historialPorSemana } from '../nucleo/semanal.js';
import { esDeTrabajoGuardada } from '../nucleo/registro.js';
import { huellaNotas } from '../nucleo/revision-semanal.js';
import { sumarDias } from '../nucleo/agenda.js';
import { SEGUNDOS_PARA_ACEPTAR } from '../nucleo/sesion-viva.js';
import { comprobaciones, punteria } from '../nucleo/comprobacion-rir.js';
import { tecnicaPendiente } from '../nucleo/tecnica-primero.js';
import { lugaresDe } from '../nucleo/motor-plan.js';
import { lugarDeSesion } from '../nucleo/lugar-sesion.js';
import { textoSeries, sentidoCambio, ETIQUETA_CAMBIO } from '../nucleo/desempeno-ejercicio.js';
import { icono } from './iconos.js';
import { rodarCambio, llenarBoton } from './movimiento.js';
import { unidadPeso, enUnidad } from './comun.js';
import * as nube from './nube.js';
import { registrarProgresion } from '../nucleo/registro-progresion.js';
import { datoCambiado, limpiarProgresionSesion } from './datos-nube.js';

// Con la forma de anotar las mancuernas: con "El par", las de dos mancuernas suben de a 4.
const lugarDe = dia => lugarDeSesion(lugaresDe(R()), dia, E.lugarSesion);
const serieDeTrabajo = s => ({ ejercicio_id: s.ejercicio_id, carga_kg: s.carga_kg ?? null, reps: s.reps ?? null, duracion_seg: s.duracion_seg ?? null, rir: s.tipo === 'fallo' ? 0 : s.rir ?? null, rpe: s.rpe ?? null });
const trabajo = sesion => (sesion.series || []).filter(s => s.ejercicio_id && esDeTrabajoGuardada(s)).map(serieDeTrabajo);
// Para ajustar, además, qué series fueron al fallo (la puntería no las corrige) y cuál fue la de comprobación: la última
// al fallo del ejercicio cuya nota la trae (nucleo/comprobacion-rir.js).
function trabajoAjuste(sesion) {
  const comprobadas = new Set((sesion.notas || []).filter(n => n.respuestas?.comprobacion).map(n => n.ejercicio_id));
  const series = (sesion.series || []).filter(s => s.ejercicio_id && esDeTrabajoGuardada(s));
  const ultima = new Map(series.map((s, i) => [s, i]).filter(([s]) => s.tipo === 'fallo' && comprobadas.has(s.ejercicio_id)).map(([s, i]) => [s.ejercicio_id, i]));
  return series.map((s, i) => ({ ...serieDeTrabajo(s), ...(s.tipo !== 'fallo' ? {} : ultima.get(s.ejercicio_id) === i ? { comprobacion: true } : { fallo: true }) }));
}
// Si se guarda de nuevo la sesión con otras cifras, la propuesta se vuelve a calcular.
const huella = sesion => huellaNotas(JSON.stringify(trabajo(sesion)));
const restan = reg => Math.max(0, SEGUNDOS_PARA_ACEPTAR - Math.floor((Date.now() - (reg?.desde || 0)) / 1000));
// Lo que ya se aplicó con las cifras anteriores de esta sesión: la propuesta nueva se calcula sobre el plan sin eso.
const previos = reg => (reg?.estado === 'aplicado' ? reg.cambios : reg?.previos) || null;
const baseDe = reg => (previos(reg) ? deshacerAjustes(E.plan, previos(reg)) : E.plan);

/** Solo la última sesión anotada en la app, de esta semana: las viejas del historial no proponen nada. */
function corresponde(sesion) {
  if (!sesion || sesion.origen || !E.plan?.dias?.length || E.plan.libre || E.plan.bloqueado) return false;
  if (sesion.fecha < sumarDias(hoy(), -7)) return false;
  const ultima = E.sesiones.filter(s => !s.origen).reduce((m, s) => (!m || s.fecha > m.fecha || (s.fecha === m.fecha && (s.hora || '') > (m.hora || '')) ? s : m), null);
  return ultima?.id === sesion.id;
}

function calcular(sesion, plan) {
  const dia = plan.dias.find(d => d.fecha === sesion.fecha);
  const calidades = Object.fromEntries((sesion.notas || []).filter(n => n.ejercicio_id).map(n => [n.ejercicio_id, n.respuestas || {}]));
  const otras = E.sesiones.filter(s => s.id !== sesion.id);
  // Técnica primero: si la vez anterior se rompió y hoy no se anotó cómo salió, el peso no sube (nucleo/tecnica-primero.js).
  for (const id of new Set((sesion.series || []).map(s => s.ejercicio_id).filter(Boolean))) {
    const r = calidades[id] || {}, pendiente = tecnicaPendiente(id, otras, sesion.fecha);
    if (pendiente && !r.forma && !r.rango) calidades[id] = { ...r, tecnica_pendiente: pendiente };
  }
  // La puntería de sus series de comprobación, con la de hoy: a quien le queda más de lo que anota, se le corrige.
  const correccion = punteria(comprobaciones([...otras, sesion]), sesion.fecha)?.correccion || 0;
  // El lugar donde de verdad se hizo (la sesión lo guarda): lo de una máquina solo ajusta los días del mismo lugar.
  const lugares = lugaresDe(R()), lugar = lugares.find(x => x.nombre === sesion.lugar) || lugarDe(dia);
  // Con otra máquina que la del peso del plan, ese ejercicio no se toca (nucleo/maquinas.js).
  const originales = cargasOriginales(sesion.fecha);
  const ajenos = deOtraMaquina(sesion, otras, Object.fromEntries([...new Set((sesion.series || []).map(s => s.ejercicio_id).filter(Boolean))].map(id => [id, originales[id]
    ?? (dia?.ejercicios.find(e => e.ejercicio_id === id) || plan.dias.filter(d => d.fecha > sesion.fecha).flatMap(d => d.ejercicios || []).find(e => e.ejercicio_id === id))?.carga_kg])));
  return ajustarTrasSesion({ plan, fecha: sesion.fecha, series: trabajoAjuste(sesion).filter(s => !ajenos.has(s.ejercicio_id)), indice, lugar, cargasOriginales: originales,
    mismoLugar: d => !lugar?.nombre || lugarDeSesion(lugares, d, null)?.nombre === lugar.nombre, historialSemanas: historialPorSemana(comoEnSesion(otras, sesion), sesion.fecha), calidades, correccion });
}

/** El peso que pedía el plan de cada ejercicio antes de que un ajuste en vivo lo cambiara ese día (el primero). */
function cargasOriginales(fecha) {
  const hechos = Object.values(E.vivaHecho?.[fecha] || {}).filter(h => h?.ejercicio_id && h.carga_antes != null).sort((a, b) => (a.t || 0) - (b.t || 0));
  const r = {};
  for (const h of hechos) if (!(h.ejercicio_id in r)) r[h.ejercicio_id] = h.carga_antes;
  return r;
}

function registrar(id, dato) {
  E.progresionSesion = registrarProgresion(E.progresionSesion, id, dato);
  datoCambiado('progresion_sesion');
}

/** Qué mostrar para la sesión: {estado: 'propuesta' | 'aplicado' | null, cambios, restan}. La cuenta de 10 segundos
 *  parte la primera vez que se muestra la propuesta. */
export function ajustesDeSesion(sesion) {
  if (!corresponde(sesion)) return { estado: null, cambios: [] };
  const reg = E.progresionSesion?.[sesion.id];
  const h = huella(sesion);
  if (reg?.huella === h && reg.estado === 'aplicado') return { estado: 'aplicado', cambios: reg.cambios };
  if (reg?.huella === h && reg.estado === 'descartado') return { estado: null, cambios: [] };
  const { cambios } = calcular(sesion, baseDe(reg));
  if (!cambios.length) return { estado: null, cambios: [] };
  if (!(reg?.estado === 'propuesta' && reg.huella === h)) registrar(sesion.id, { estado: 'propuesta', huella: h, desde: Date.now(), previos: previos(reg) });
  return { estado: 'propuesta', cambios, restan: restan(E.progresionSesion[sesion.id]) };
}

export async function aplicarAjustes(sesion) {
  const reg = E.progresionSesion?.[sesion.id];
  const { plan, cambios } = calcular(sesion, baseDe(reg));
  if (!cambios.length) { registrar(sesion.id, { estado: 'descartado', huella: huella(sesion) }); return; }
  const n = cambios.length;
  registrar(sesion.id, { estado: 'aplicado', huella: huella(sesion), cambios });
  const aviso = await cambiarPlan(plan, `Próximas sesiones ajustadas a lo de ${fechaCorta(sesion.fecha)} (${n} ${n === 1 ? 'ejercicio' : 'ejercicios'})`, nube);
  avisar(aviso || (n === 1 ? 'Listo: la próxima vez de ese ejercicio ya está ajustada.' : `Listo: ${n} ejercicios ajustados para las próximas sesiones.`));
}

export async function deshacerAjustesSesion(sesion) {
  const reg = E.progresionSesion?.[sesion.id];
  if (reg?.estado !== 'aplicado') return;
  registrar(sesion.id, { estado: 'descartado', huella: reg.huella });
  const aviso = await cambiarPlan(deshacerAjustes(E.plan, reg.cambios), `Ajuste de las próximas sesiones deshecho (${fechaCorta(sesion.fecha)})`, nube);
  avisar(aviso || 'Listo: tus próximas sesiones quedaron como estaban.');
}

/**
 * La sesión se corrigió y las series de un ejercicio eran de otro (nucleo/cambio-por-nota.js): lo que "Para la próxima"
 * ya cambió por ese ejercicio se deshace, porque salió de series que no eran suyas (el press de hombros con mancuernas
 * bajó a 38 por lo hecho en la máquina isolateral, 29 de noviembre de 2026). Lo demás de esa sesión queda como estaba.
 * @returns el aviso, o null si no había nada aplicado de ese ejercicio
 */
export async function deshacerEjercicioDeSesion(sesion, ejercicioId) {
  const reg = E.progresionSesion?.[sesion.id];
  const quitar = reg?.estado === 'aplicado' ? (reg.cambios || []).filter(c => c.ejercicio_id === ejercicioId) : [];
  if (!quitar.length) return null;
  registrar(sesion.id, { ...reg, cambios: reg.cambios.filter(c => c.ejercicio_id !== ejercicioId) });
  const nombre = quitar[0].nombre || ejercicioId;
  const aviso = await cambiarPlan(deshacerAjustes(E.plan, quitar), `Ajuste de ${nombre} deshecho: esas series eran de otro ejercicio (${fechaCorta(sesion.fecha)})`, nube);
  return aviso || `Listo: ${nombre} quedó como estaba antes de esa sesión.`;
}

export function descartarAjustes(sesion) { registrar(sesion.id, { estado: 'descartado', huella: huella(sesion) }); }

/** Si "Para la próxima" trae cambios para esta sesión que todavía no se mostraron (app/cierre-sesion.js). No anota
 *  nada: la cuenta de 10 segundos parte recién cuando el resumen la muestra. */
export function faltaMostrarAjustes(sesion) {
  return corresponde(sesion) && !E.progresionSesion?.[sesion.id] && calcular(sesion, E.plan).cambios.length > 0;
}

/** Lo que quedó en cuenta regresiva y ya cumplió los 10 segundos (por ejemplo, si se cerró la app): se aplica. */
export async function aplicarPendientes() {
  // Con cuenta, el historial puede estar cargando: aquí solo vence la antigüedad.
  limpiarProgresionSesion(nube.usuarioId() ? null : E.sesiones);
  for (const [id, reg] of Object.entries(E.progresionSesion || {})) {
    const sesion = E.sesiones.find(s => s.id === id);
    if (reg.estado !== 'propuesta' || restan(reg) > 0 || !sesion || !corresponde(sesion) || reg.huella !== huella(sesion)) continue;
    await aplicarAjustes(sesion);
  }
}

const dosis = (v, total = false) => `${v.carga_kg != null ? `${peso(v.carga_kg)}${total ? ' en total' : ''} × ` : ''}${v.reps_min === v.reps_max ? v.reps_min : `${v.reps_min} a ${v.reps_max}`}`;

/** La tarjeta "Para la próxima" del resumen ('' si no hay nada que mostrar). */
export function ajustesHtml(sesion) {
  const { estado, cambios, restan: n } = ajustesDeSesion(sesion);
  if (!estado) return '';
  const hecho = estado === 'aplicado';
  // Cada cambio de un vistazo: el nombre, hacia dónde va en una palabra, antes y después en grande, lo que hiciste hoy
  // (para juzgarlo) y el porqué en chico.
  const hoyDe = id => textoSeries((sesion.series || []).filter(s => s.ejercicio_id === id && esDeTrabajoGuardada(s)).map(s => ({ kg: s.carga_kg ?? null, reps: s.reps ?? null, seg: s.duracion_seg ?? null })), unidadPeso(), enUnidad);
  const items = cambios.map(c => {
    const sentido = sentidoCambio(c.antes, c.despues), total = unBrazoEn(sesion, c.ejercicio_id), hechoHoy = hoyDe(c.ejercicio_id); // aquí los kilos son de los dos brazos
    return `<div class="prox-item prox-${sentido}${hecho ? ' hecho' : ''}">
      <div class="prox-cab"><b>${esc(c.nombre)}</b><span class="prox-chip">${esc(ETIQUETA_CAMBIO[sentido])}</span></div>
      <p class="prox-cambio" aria-label="${esc(`Antes ${dosis(c.antes, total)}, ${hecho ? 'ahora' : 'quedaría'} ${dosis(c.despues, total)}`)}"><span class="prox-antes">${esc(dosis(c.antes, total))}</span>${icono('flecha')}<strong>${esc(dosis(c.despues, total))}</strong></p>
      ${hechoHoy ? `<p class="prox-dato"><span>Hoy</span>${esc(hechoHoy)}${total ? ' (en total)' : ''}</p>` : ''}
      <p class="prox-porque">${esc(c.motivo)} Desde el ${esc(fechaCorta(c.desde))}.</p>
    </div>`;
  }).join('');
  return `<h3>Para la próxima</h3>
    <p class="pequeno suave">${hecho ? 'Tu plan quedó ajustado con lo de hoy:' : 'Con lo que hiciste hoy, así quedan las próximas veces de estos ejercicios. Se aplica solo en unos segundos; si no te convence, recházalo.'}</p>
    ${items}
    ${hecho
    ? '<div class="fila-botones"><button type="button" class="boton" data-ajustes="deshacer">Deshacer</button></div>'
    : `<div class="fila-propuesta"><button type="button" class="boton chico primario" data-ajustes="aplicar"><span>Aplicar (<span data-ajustes-cuenta>${n}</span>)</span></button><button type="button" class="boton chico" data-ajustes="dejar">Rechazar</button></div>`}`;
}

// Sesiones cuyo "Para la próxima" ya rodó en esta apertura de la app: volver al resumen no lo repite.
const mostradas = new Set();

// Un reloj por sesión: abrir otro resumen no cancela la cuenta que quedó corriendo.
const relojes = new Map();
const parar = id => { const r = relojes.get(id); if (r) { clearTimeout(r.aplicar); clearInterval(r.cuenta); relojes.delete(id); } };

/** Los botones de la tarjeta y su cuenta regresiva: a los 10 segundos se aplica, aunque ya no esté a la vista. */
export function enlazarAjustes(caja, sesion) {
  if (!caja) return;
  const id = sesion.id;
  parar(id);
  const repintar = () => { if (!caja.isConnected) return; const html = ajustesHtml(sesion); if (html) caja.innerHTML = html; else caja.remove(); };
  const aplicar = async () => {
    parar(id);
    const r = E.progresionSesion?.[id];
    if (r?.estado === 'propuesta' && r.huella === huella(sesion)) await aplicarAjustes(sesion);
    repintar();
  };
  caja.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-ajustes]');
    if (!b) return;
    b.disabled = true;
    if (b.dataset.ajustes === 'aplicar') return aplicar();
    parar(id);
    if (b.dataset.ajustes === 'deshacer') await deshacerAjustesSesion(sesion);
    else descartarAjustes(sesion);
    repintar();
  });
  const reg = E.progresionSesion?.[id];
  if (reg?.estado !== 'propuesta' || !caja.querySelector('[data-ajustes="aplicar"]')) return;
  if (restan(reg) <= 0) { aplicar(); return; }
  // La primera vez que se muestra: lo de antes se tacha y lo nuevo sube rodando; el botón se llena con lo que falta.
  if (!mostradas.has(id)) { mostradas.add(id); caja.querySelectorAll('.prox-item').forEach((it, i) => rodarCambio(it, i * 220)); }
  llenarBoton(caja.querySelector('[data-ajustes="aplicar"]'), (Date.now() - (reg.desde || Date.now())) / (SEGUNDOS_PARA_ACEPTAR * 1000), restan(reg) * 1000);
  relojes.set(id, {
    aplicar: setTimeout(aplicar, restan(reg) * 1000 + 50),
    cuenta: setInterval(() => {
      const el = caja.isConnected && caja.querySelector('[data-ajustes-cuenta]');
      if (el) el.textContent = restan(E.progresionSesion?.[id]);
    }, 1000),
  });
}

// Al abrir la app: lo que quedó en cuenta regresiva cuando se cerró. Espera un poco a que la cuenta traiga el plan.
const alAbrir = setTimeout(() => { aplicarPendientes().catch(() => {}); }, 4000);
alAbrir?.unref?.();
