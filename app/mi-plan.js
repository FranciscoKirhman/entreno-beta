import { ritmoHoy } from './ritmo.js';
// Pestaña Mi plan, en este orden (Francisco, 5 de noviembre de 2026: "hay mucho texto; primero el calendario, los
// entrenamientos futuros colapsados en solo el nombre pero expandibles, un botón para ver los pasados, después las series
// acumuladas por músculo y después botones claros para el resto"):
//   1. Una línea con el bloque y su avance.
//   2. Las próximas sesiones, cada una en una fila con su día y su nombre, que se abre para ver los ejercicios; las
//      pasadas, con cómo quedó cada una, detrás de un botón.
//   3. Las series de esta semana por músculo, hechas de las que tocan.
//   4. Tres botones: Mover o faltar, Ejercicios (el banco, favoritos y evitados) y Ajustes del plan, que reúne objetivo,
//      días, lugar, prioridades, cuidados, siguiente ciclo, deshacer, compartir, importar y rehacer (Francisco, 6 de
//      diciembre de 2026: "los menús son un despelote, hay cosas repetidas"). Progreso está en Perfil.
// Nada cambia el plan sin que la persona lo vea antes (AGENTS.md, regla 10): las prioridades muestran cómo queda y el
// siguiente ciclo guarda un borrador que se aplica al armar el bloque (nucleo/ciclo-siguiente.js).
import { E, R, D, C, guardar, esc, $, hoy, indice, fechaCorta, cambiarPlan, avisar, mostrarMensaje, peso, ctxNucleo, subirRespuestas } from './comun.js';
import { semanaPorMusculo } from '../nucleo/volumen-semana.js';
import { seriesAnotadas } from '../nucleo/semanal.js';
import { NOMBRE_MUSCULO, mayuscula } from './musculos.js';
import { macroActual, planBloqueSiguiente, resumenCambiosCicloHtml, lunesDesde, historialReciente, tarjetaDescarga, enlazarTemporada, avisoBloqueSiguiente, bloqueElegido } from './temporada.js';
import { misRutinasHtml, enlazarRutinas } from './rutinas.js';
import { avisoPausa } from './esta-semana.js';
import { abrirArmarBloque } from './armar-bloque.js';
import { semanaDe, aplicarFase } from '../nucleo/ciclos.js';
import { bloqueSiguienteDisponible, bloquePorEmpezar } from '../nucleo/bloque-siguiente.js';
import { estadoDelPlan, enParte } from '../nucleo/registrado.js';
import { generarPlan, volumenSemanal, NOMBRE_ZONA, PLANTILLAS } from '../nucleo/motor-plan.js';
import { minutosDe } from './ritmo.js';
import { cardioGuardado } from '../nucleo/cardio.js';
import { derivar } from '../nucleo/derivar.js';
import { sumarDias, esDiaExtra } from '../nucleo/agenda.js';
import { semanaAbierta, estaAbierta } from '../nucleo/semanas-mi-plan.js';
import { normalizar } from '../nucleo/catalogo.js';
import { buscarEjercicios } from '../nucleo/editar-sesion.js';
import { usosDe } from '../nucleo/orden-banco.js';
import { planATexto } from '../nucleo/importar-plan.js';
import { listaReemplazos, quitarReemplazo } from '../nucleo/reemplazos-fijos.js';
import { listaOrdenes, quitarOrden } from '../nucleo/orden-fijo.js';
import { borradorCiclo, respuestasDelCiclo, guardarEnBorrador, guardarCambioEjercicio, cambioPrioridades, anotarCambio, semanasDesde } from '../nucleo/ciclo-siguiente.js';
import { suplementosHtml, indicacionesHtml, notasEntrenadorHtml, enlazarCuidados } from './cuidados.js';
import { abrirCambiosPlan, hayCambiosPlan } from './cambios-plan.js';
import { abrirHoja } from './hoja.js';
import { abrirMusculosPrimero } from './musculos-primero.js';
import { vistaTuSemana, tarjetaTuSemanaHtml, configurarTuSemana, cambiarQueEntrenas, zonaDelDia } from './tu-semana.js';
import { importarHtml, enlazarImportar } from './importar-plan-ui.js';
import { vistaValidacion } from './validacion.js';
import { seguir, elegirDiaPara } from './cambios-ui.js';
import { enlazarOrdenSesiones } from './ordenar-sesiones.js';
import { ordenarSesiones } from '../nucleo/arrastre-semana.js';
import { aplicarOpcion } from '../nucleo/coach.js';
import { icono } from './iconos.js';
import * as nube from './nube.js';
import { sinMovimiento, destacar } from './movimiento.js';
import { avanceEnBoton } from './boton-avance.js';
import { entrenadorHtml, enlazarEntrenador } from './entrenador-alumno.js';

const mayus = t => (t ? t[0].toUpperCase() + t.slice(1) : t);
const nombreZona = m => NOMBRE_ZONA[m] || m;
const listaZonas = xs => xs.length ? xs.map(nombreZona).map(mayus).join(', ') : 'ninguno';
const nombreEj = id => indice.porId.get(id)?.nombre || id;
const coma = x => String(Math.round(x * 10) / 10).replace('.', ',');
const OPCIONES = id => C.secciones.flatMap(s => s.preguntas || []).find(q => q.id === id)?.opciones || [];
const HECHA = ['hecha', 'recuperada', 'adelantada', 'hecha_sin_registro'];
const DIA = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
/** "Lun 9": el día de la semana y el del mes. */
const diaCorto = f => `${DIA[new Date(f + 'T12:00:00Z').getUTCDay()]} ${Number(f.slice(8))}`;
/** "16 nov": el día y el mes, sin el día de la semana. */
const diaMes = f => new Date(f + 'T12:00:00Z').toLocaleDateString('es-CL', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
/** Cómo quedó una sesión pasada (nucleo/registrado.js, estadoDelPlan). Lo que no está aquí es que no se hizo. */
const ESTADO_PASADA = { hecha: 'Hecha', recuperada: 'Hecha', adelantada: 'Hecha', hecha_sin_registro: 'Hecha sin anotar', saltada: 'Saltada', reemplazada: 'Movida', omitida: 'Opcional' };

// Lo que se busca en favoritos y evitados.
let buscarFav = '', buscarEvitar = '';
// Las sesiones pasadas se ven al tocar su botón; quedan abiertas mientras la persona siga en Mi plan.
let verPasadas = false;
// Semanas que la persona abrió o cerró (lunes: true o false); se recuerdan mientras siga en la app. La que parte abierta
// la elige nucleo/semanas-mi-plan.js. destinoPlan es la sesión a la que se llegó buscando, si la hay.
let semanasElegidas = {}, destinoPlan = null;
// La última semana ordenada con el dedo: su línea gris con Deshacer se ve mientras sea el último cambio del plan.
let ultimoOrden = null;
const ordenVigente = () => (ultimoOrden && E.cambiosPlan?.[0]?.cuando === ultimoOrden.cuando ? ultimoOrden : null);
/** Lo empezado hoy (la hora de inicio o una serie marcada o escrita) se queda en su día: sus series son de esa fecha. */
function fechasQuietas() {
  const f = hoy(), inicio = E.inicioSesion?.[f];
  const empezada = (Number.isFinite(inicio) && inicio > 0)
    || Object.values(E.registro?.[f] || {}).some(filas => Array.isArray(filas) && filas.some(x => x?.hecho || x?.kg != null || x?.reps != null));
  return new Set([...E.sesiones.map(x => x.fecha), ...(empezada ? [f] : [])]);
}

/** Lunes de la semana de f. */
const lunesDe = f => sumarDias(f, -((new Date(f + 'T12:00:00Z').getUTCDay() + 6) % 7));
/** El lunes que viene (si hoy es lunes, el de la otra semana: esta ya empezó). */
const proximoLunes = () => sumarDias(lunesDe(hoy()), 7);
const finDelPlan = () => (E.plan?.dias || []).map(d => d.fecha).sort().at(-1);
/** Cuándo parte el siguiente ciclo: el lunes después de que termina el actual. */
const inicioSiguiente = () => { const fin = finDelPlan(); return fin ? lunesDesde(sumarDias(fin, 1)) : proximoLunes(); };

const SUBPANTALLAS = { ejercicios: 'Ejercicios', cuidados: 'Cuidados', ajustes: 'Ajustes del plan' };
/** El volver de las pantallas que se abren desde Ajustes del plan. */
const volverAjustesHtml = () => `<button type="button" class="volver" id="mp-volver" data-vuelve-a="miplan">${icono('flecha', 'icono flecha-atras')} Ajustes del plan</button>`;

export function vistaMiPlan(ir, extra = {}) {
  const panel = extra?.panel;
  // Músculos primero ya no es una pantalla: un enlace viejo abre la hoja sobre Ajustes del plan.
  if (panel === 'prioridades') { vistaSub(ir, 'ajustes'); return abrirPrioridades(null, { alTerminar: () => vistaSub(ir, 'ajustes') }); }
  if (panel === 'importar') return vistaImportar(ir);
  if (panel === 'validacion') return vistaValidacion(ir);
  if (panel === 'tu-semana') return vistaTuSemana(ir, { desde: extra?.desde });
  if (panel === 'ciclo') return vistaCiclo(ir);
  if (panel === 'entrenador') return vistaAceptarEntrenador(ir);
  if (SUBPANTALLAS[panel]) return vistaSub(ir, panel);
  const p = E.plan, conPlan = Boolean(p?.dias?.length && !p.libre);
  if (extra?.fecha) { destinoPlan = extra.fecha; delete semanasElegidas[lunesDe(extra.fecha)]; }
  const repintar = () => { const y = scrollY; vistaMiPlan(ir); scrollTo(0, y); };
  $('app').innerHTML = `<div id="vista-miplan">
    <h1>Mi plan</h1>
    <div class="mp-enganche-entrenador" hidden><button type="button" class="boton" data-mp-ir="entrenador">Aceptar entrenador</button></div>
    ${conPlan && !avisoPausa() ? avisoBloqueSiguiente() : ''}
    ${conPlan ? `${tarjetaTuSemanaHtml()}${bloqueHtml()}${calendarioHtml()}${tarjetaDescarga()}${seriesHtml()}` : sinPlanHtml()}
    <h2 class="titulo-seccion">Mis rutinas</h2>
    <div class="botones-rutinas"><button type="button" class="boton fila-boton" data-rutina-nueva>${icono('mas')} Nueva rutina</button></div>
    ${misRutinasHtml()}
    ${botonesHtml(conPlan)}
  </div>`;
  const raiz = $('vista-miplan');
  // La invitación de un entrenador: solo si hay una pendiente. Lo demás del entrenador está en Perfil.
  if (nube.conectado()) nube.misInvitacionesEntrenador().then(x => { if (x?.length) raiz.querySelector('.mp-enganche-entrenador')?.removeAttribute('hidden'); }).catch(() => {});
  // Mis rutinas y el próximo bloque, que antes estaban en Entrenar (41, 18 de diciembre de 2026).
  enlazarRutinas(ir, repintar);
  raiz.querySelector('[data-bloque-asi]')?.addEventListener('click', () => { bloqueElegido(); repintar(); });
  raiz.querySelector('[data-bloque-siguiente]')?.addEventListener('click', ev => abrirArmarBloque({ volver: ev.currentTarget, alConfirmar: () => ir('semana') }));
  raiz.querySelectorAll('[data-mp-ir]').forEach(b => b.onclick = () => {
    const v = b.dataset.mpIr;
    if (v === 'prioridades') return abrirPrioridades(b, { alTerminar: () => vistaMiPlan(ir) });
    if (v === 'ciclo' || v === 'entrenador' || SUBPANTALLAS[v]) return ir('miplan', { panel: v });
    if (v === 'banco') return ir('banco', { desde: 'miplan', despues: null });
    ir(v);
  });
  // Abrir o cerrar una semana no repinta: el details se abre solo y aquí solo se recuerda.
  raiz.querySelectorAll('details.mp-sem').forEach(d => d.addEventListener('toggle', () => { semanasElegidas[d.dataset.mpSem] = d.open; }));
  if (extra?.fecha) raiz.querySelector(`[data-mp-dia="${CSS.escape(extra.fecha)}"]`)?.scrollIntoView({ block: 'center' });
  raiz.querySelector('[data-mp-pasadas]')?.addEventListener('click', () => { verPasadas = !verPasadas; repintar(); });
  raiz.querySelectorAll('[data-mp-resumen]').forEach(b => b.onclick = () => ir('resumen', { id: b.dataset.mpResumen, desde: 'miplan' }));
  raiz.querySelectorAll('[data-mp-hoy]').forEach(b => b.onclick = () => ir('hoy', { sesion: true }));
  raiz.querySelectorAll('[data-mp-rehacer]').forEach(b => b.onclick = () => armarPlanFn?.({ alAvanzar: avanceEnBoton(b) }));
  raiz.querySelectorAll('[data-mp-mover]').forEach(b => b.onclick = () => elegirDiaPara(b.dataset.mpMover, { volver: b, alCambiar: repintar }));
  // Tu semana (57) y cambiar qué entrenas un día (58).
  raiz.querySelector('[data-ts-abrir]')?.addEventListener('click', () => ir('miplan', { panel: 'tu-semana' }));
  raiz.querySelectorAll('[data-mp-que]').forEach(b => b.onclick = () => cambiarQueEntrenas(b.dataset.mpQue, ir, b));
  raiz.querySelector('[data-mp-deshacer]')?.addEventListener('click', () => deshacerOrden(repintar));
  raiz.querySelectorAll('details.mp-sem .mp-sesiones').forEach(lista => enlazarOrdenSesiones(lista, { alCorrer: rotularLugares, alSoltar: orden => guardarOrden(lista, orden, repintar) }));
  enlazarTemporada(repintar);
  sesionesMovidas(raiz);
  mostrarMensaje();
}

/** La invitación pertenece al alumno. El panel para administrar alumnos queda en otra ruta. */
function vistaAceptarEntrenador(ir) {
  $('app').innerHTML = `<div id="vista-miplan">
    <button type="button" class="volver" id="mp-volver-entrenador" data-atras data-vuelve-a="miplan">${icono('flecha', 'icono flecha-atras')} Mi plan</button>
    <h1 tabindex="-1" id="mp-titulo-entrenador">Aceptar entrenador</h1>
    <section class="tarjeta">${entrenadorHtml({ soloAlumno: true })}
      ${nube.hay() && !nube.conectado() ? '<button type="button" class="boton" id="mp-cuenta-entrenador">Ir a mi cuenta</button>' : ''}
    </section>
  </div>`;
  $('mp-volver-entrenador').onclick = () => {
    ir('miplan');
    document.querySelector('[data-mp-ir="entrenador"]')?.focus({ preventScroll: true });
  };
  $('mp-cuenta-entrenador')?.addEventListener('click', () => ir('mas', { panel: 'cuenta' }));
  enlazarEntrenador(ir, { soloAlumno: true });
  $('mp-titulo-entrenador').focus({ preventScroll: true });
}

// Una sesión que cambió de día desde la última vez que se vio Mi plan (la movió el coach, "Mover" o "Hacer hoy"): llega
// deslizándose desde el lado de su día anterior, con un halo, y un aviso corto dice de qué día a qué día.
const fechaVista = new Map();
/**
 * Mientras se arrastra, cada fila muestra el día del lugar donde quedaría: las fechas no se mueven, se mueven las
 * sesiones. "Hoy" va con el día; "Opcional", con la sesión.
 */
function rotularLugares(filas, orden) {
  const fechas = filas.map(x => x.dataset.mpDia), f = hoy();
  orden.forEach((k, lugar) => {
    const fila = filas[k], fecha = fechas[lugar], esHoy = fecha === f;
    fila.querySelector('.mp-fecha').textContent = diaCorto(fecha);
    fila.classList.toggle('hoy', esHoy);
    const chip = esHoy ? 'Hoy' : fila.hasAttribute('data-mp-opcional') ? 'Opcional' : '';
    let el = fila.querySelector('.mp-chip');
    if (!chip) { el?.remove(); return; }
    if (!el) { el = document.createElement('span'); fila.querySelector('.mp-foco').after(el); }
    el.className = `chip mp-chip${esHoy ? ' hoy' : ''}`;
    el.textContent = chip;
  });
}

/** Al soltar: el orden nuevo de la semana se guarda al tiro, como el de los ejercicios de Hoy, y queda Deshacer. */
async function guardarOrden(lista, orden, repintar) {
  const fechas = [...orden].sort();
  const r = ordenarSesiones(E.plan, fechas, orden, { hoy: hoy(), bloqueadas: fechasQuietas() });
  if (!r.ok) { if (r.error) avisar(r.error, 'ojo'); return repintar(); }
  // Las filas ya quedaron donde se soltaron: sin la animación de "sesión movida" (sesionesMovidas) encima.
  for (const d of r.plan.dias) if (r.movidas.some(m => m.a === d.fecha)) fechaVista.set(`${d.semana ?? ''}|${d.plantilla || d.foco || ''}`, d.fecha);
  const guardando = cambiarPlan(r.plan, `Semana ordenada: ${r.texto}`, nube);
  if (E.plan === r.plan) {
    E.mensaje = null;
    ultimoOrden = { cuando: E.cambiosPlan?.[0]?.cuando, lunes: lista.closest('[data-mp-sem]')?.dataset.mpSem, avisos: r.avisos };
  }
  repintar();
  const aviso = await guardando;
  if (aviso) { avisar(aviso); repintar(); }
}

/** Deshacer el último orden: vuelve la copia del plan de antes, mientras siga siendo el último cambio. */
async function deshacerOrden(repintar) {
  const copia = E.cambiosPlan?.[0];
  if (!ordenVigente() || !copia) return;
  ultimoOrden = null;
  for (const d of copia.plan.dias) fechaVista.set(`${d.semana ?? ''}|${d.plantilla || d.foco || ''}`, d.fecha);
  const guardando = cambiarPlan(structuredClone(copia.plan), 'Orden de la semana deshecho.', nube);
  E.mensaje = null;
  repintar();
  const aviso = await guardando;
  if (aviso) { avisar(aviso); repintar(); }
}

function sesionesMovidas(raiz) {
  const movidas = [];
  for (const el of raiz.querySelectorAll('[data-mp-clave]')) {
    const clave = el.dataset.mpClave, antes = fechaVista.get(clave), ahora = el.dataset.mpDia;
    if (antes && antes !== ahora) movidas.push({ el, antes, ahora });
    fechaVista.set(clave, ahora);
  }
  for (const { el, antes, ahora } of movidas.slice(0, 2)) {
    el.scrollIntoView({ block: 'center', behavior: sinMovimiento() ? 'auto' : 'smooth' });
    if (!sinMovimiento()) el.animate([{ transform: `translateY(${antes < ahora ? -36 : 36}px)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: 250, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    destacar(el);
  }
}

/** Favoritos y evitados, cuidados y ajustes del plan: cada uno en su pantalla, con volver a Mi plan. */
function vistaSub(ir, panel) {
  const contenido = panel === 'ejercicios' ? ejerciciosHtml() : panel === 'cuidados' ? `${indicacionesHtml()}${suplementosHtml()}${notasEntrenadorHtml()}` : ajustesHtml();
  $('app').innerHTML = `<div id="vista-miplan" class="mp-sub">
    ${panel === 'cuidados' ? volverAjustesHtml() : `<button type="button" class="volver" id="mp-volver" data-vuelve-a="miplan">${icono('flecha', 'icono flecha-atras')} Mi plan</button>`}
    <h1>${SUBPANTALLAS[panel]}</h1>
    ${contenido}
  </div>`;
  const raiz = $('vista-miplan');
  const repintar = () => { const y = scrollY; vistaSub(ir, panel); scrollTo(0, y); };
  $('mp-volver').onclick = () => (panel === 'cuidados' ? ir('miplan', { panel: 'ajustes' }) : ir('miplan'));
  $('mp-banco')?.addEventListener('click', () => ir('banco', { desde: 'miplan', despues: null }));
  if (panel === 'ejercicios') enlazarEjercicios(repintar);
  if (panel === 'cuidados') enlazarCuidados(repintar, ir);
  if (panel === 'ajustes') enlazarAjustes(ir, raiz);
  mostrarMensaje();
}

function sinPlanHtml() {
  return `<section class="tarjeta mp-ciclo"><h3>Sin plan por ahora</h3><p class="pequeno suave">Entrenas con sesiones libres. Puedes armar un plan con tus respuestas cuando quieras.</p><button type="button" class="boton primario" data-mp-rehacer>Armar mi plan</button></section>`;
}

/** Una línea con el bloque, la semana y cuándo termina, y una barra fina con el avance. */
function bloqueHtml() {
  const p = E.plan, m = macroActual(), f = hoy(), s = semanaDe(p, f);
  const actual = m?.bloques.find(b => b.n === m.actual);
  const pasados = p.dias.filter(d => d.fecha < f).length;
  const avance = Math.round(Math.min(1, Math.max(0, pasados / p.dias.length)) * 100);
  const semana = s ? `semana ${s} de ${p.semanas}${s === p.semana_descarga ? ', de descarga' : ''}` : f < p.inicio ? `parte el ${diaMes(p.inicio)}` : 'bloque terminado';
  const texto = `${m && actual ? `Bloque ${m.actual} de ${m.bloques.length}` : 'Tu bloque'} · ${semana} · termina el ${diaMes(finDelPlan())}`;
  return `<div class="mp-bloque"><p class="pequeno suave">${esc(texto)}</p><div class="mp-barra" role="img" aria-label="${avance}% del bloque"><i style="width:${avance}%"></i></div></div>`;
}

/** "3 × 8 a 12 · 60 kg": lo que pide el plan de un ejercicio. */
function dosis(e) {
  const reps = e.reps_min === e.reps_max ? `${e.reps_min}` : `${e.reps_min} a ${e.reps_max}`;
  const unidad = e.unidad === 'seg' ? ' s' : e.unidad === 'm' ? ' m' : '';
  return `${e.series} × ${reps}${unidad}${e.carga_kg != null ? ` · ${peso(e.carga_kg)}` : ''}`;
}

/** Sesiones agrupadas por semana: "Esta semana", "La próxima semana", "Semana del 16 nov", con la descarga marcada. */
function porSemana(dias) {
  const lunes = lunesDe(hoy()), grupos = new Map();
  for (const d of dias) { const l = lunesDe(d.fecha); if (!grupos.has(l)) grupos.set(l, []); grupos.get(l).push(d); }
  return [...grupos].map(([l, ds]) => {
    const nombre = l === lunes ? 'Esta semana' : l === sumarDias(lunes, 7) ? 'La próxima semana' : l === sumarDias(lunes, -7) ? 'La semana pasada' : `Semana del ${diaMes(l)}`;
    return [`${nombre}${ds.some(d => d.semana != null && d.semana === E.plan.semana_descarga) ? ' · descarga' : ''}`, ds, l];
  });
}

/** Una sesión en una fila (día y nombre); al tocarla se abren sus ejercicios. */
function sesionHtml(d, estado, pasada, quietas = null) {
  const esHoy = d.fecha === hoy();
  // Una por hacer, de hoy en adelante y sin empezar, se cambia de día manteniéndola apretada (app/ordenar-sesiones.js) o
  // con "Cambiar de día", que muestra los días y pide el sí (app/cambios-ui.js).
  const ordenable = !pasada && quietas && d.fecha >= hoy() && !quietas.has(d.fecha);
  const hecha = HECHA.includes(estado?.t);
  const chip = pasada ? (enParte(estado?.parte) ? `Hecha en parte, ${Math.round(estado.parte * 100)}%` : ESTADO_PASADA[estado?.t] || 'No se hizo') : esHoy ? 'Hoy' : d.firme === false ? 'Opcional' : '';
  const clase = pasada ? (hecha ? 'hecha' : 'falta') : esHoy ? 'hoy' : '';
  const accion = pasada ? (estado?.sesion?.id ? `<button type="button" class="enlace" data-mp-resumen="${esc(estado.sesion.id)}">Ver lo que hiciste</button>` : '')
    : ordenable || esHoy ? `<span class="mp-acciones">${ordenable ? `<button type="button" class="enlace" data-mp-mover="${esc(d.fecha)}">Cambiar de día</button>` : ''}${ordenable && zonaDelDia(d) ? `<button type="button" class="enlace" data-mp-que="${esc(d.fecha)}">Cambiar qué entrenas</button>` : ''}${esHoy ? '<button type="button" class="enlace" data-mp-hoy>Ir a la sesión</button>' : ''}</span>` : '';
  const ejercicios = (d.ejercicios || []).map(e => `<li><span>${esc(e.nombre || nombreEj(e.ejercicio_id))}</span><span class="num">${esc(dosis(e))}</span></li>`).join('');
  // En una sesión ya hecha va el cardio que se guardó, no el que traía el plan (Francisco, 7 de diciembre de 2026).
  const cardio = hecha && estado?.sesion ? cardioGuardado(estado.sesion) : d.cardio;
  return `<details class="mp-sesion${esHoy ? ' hoy' : ''}" data-mp-dia="${esc(d.fecha)}"${ordenable ? ' data-mp-ordenable' : ''}${d.firme === false ? ' data-mp-opcional' : ''} data-mp-clave="${esc(`${d.semana ?? ''}|${d.plantilla || d.foco || ''}`)}"${!pasada && d.fecha === destinoPlan ? ' open' : ''}>
    <summary><span class="mp-fecha">${esc(diaCorto(d.fecha))}</span><span class="mp-foco">${esc(d.foco)}</span>${chip ? `<span class="chip mp-chip ${clase}">${esc(chip)}</span>` : ''}</summary>
    <div class="mp-detalle">${ejercicios ? `<ul class="mp-ejs">${ejercicios}</ul>` : ''}${cardio ? `<p class="pequeno">${esc(cardio)}</p>` : ''}
      <p class="pequeno suave mp-pie"><span>~${minutosDe(d)} min</span>${accion}</p></div>
  </details>`;
}

/** Primero: lo que viene, de la más próxima a la última del bloque; lo pasado, detrás de un botón. */
function calendarioHtml() {
  const p = E.plan, f = hoy();
  const reg = estadoDelPlan(p, E.sesiones, { hoy: f, marcas: E.marcasPlan || {} });
  const conSesion = p.dias.filter(d => d.ejercicios?.length || d.cardio);
  const hecha = d => HECHA.includes(reg.porDia.get(d.fecha)?.t);
  const proximas = conSesion.filter(d => d.fecha >= f && !hecha(d)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const pasadas = conSesion.filter(d => d.fecha < f || hecha(d)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const lista = (dias, pasada) => porSemana(dias).map(([titulo, ds]) => `<p class="mp-grupo">${esc(titulo)}</p>
    <div class="mp-sesiones">${ds.map(d => sesionHtml(d, reg.porDia.get(d.fecha), pasada)).join('')}</div>`).join('');
  // Lo que viene: la primera semana con sesiones abierta y las demás en una fila con sus nombres en gris. Cada semana
  // es un details nativo: abrirla no repinta, no mueve la pantalla ni cierra otra.
  const abierta = semanaAbierta(proximas.map(d => d.fecha), { hoy: f, destino: destinoPlan });
  const quietas = fechasQuietas(), orden = ordenVigente();
  const semanas = dias => porSemana(dias).map(([titulo, ds, l]) => `<details class="mp-sem" data-mp-sem="${l}"${estaAbierta(l, abierta, semanasElegidas) ? ' open' : ''}>
    <summary><span class="mp-sem-textos"><span class="mp-sem-titulo">${esc(titulo)}</span><span class="mp-sem-nombres">${esc(ds.map(d => d.foco).filter(Boolean).join(', '))}</span></span></summary>
    <div class="mp-sesiones">${ds.map(d => sesionHtml(d, reg.porDia.get(d.fecha), false, quietas)).join('')}</div>
    ${orden?.lunes === l ? `<p class="mp-cambio pequeno" role="status"><span>Semana ordenada.${orden.avisos.length ? ` Ojo: ${esc(orden.avisos.join(' '))}` : ''}</span><button type="button" class="enlace" data-mp-deshacer>Deshacer</button></p>` : ''}
  </details>`).join('');
  return `<h2 class="titulo-seccion">Próximas sesiones</h2>
    ${proximas.length ? semanas(proximas) : '<p class="pequeno suave mp-vacio">No te quedan sesiones en este bloque.</p>'}
    ${pasadas.length ? `<button type="button" class="boton mp-ver-pasadas" data-mp-pasadas aria-expanded="${verPasadas}">${verPasadas ? 'Ocultar las pasadas' : `Ver las pasadas (${pasadas.length})`}</button>
    ${verPasadas ? `<div class="mp-pasadas">${lista(pasadas, true)}</div>` : ''}` : ''}`;
}

/** Series de esta semana por músculo: las hechas de las que tocan (las que ayudan cuentan media, como en Progreso). */
function seriesHtml() {
  const r = semanaPorMusculo({ series: seriesAnotadas(E.sesiones, E.registro), plan: E.plan, indice, hoy: hoy() });
  const filas = r.filas.filter(x => x.planeadas >= 1 || x.hechas >= 1);
  if (!filas.length) return '';
  const prioridad = new Set(R().musculos_prioridad || []);
  const n = x => String(Math.round(x));
  return `<h2 class="titulo-seccion">Series de esta semana por músculo</h2>
  <section class="tarjeta mp-series">
    <ul class="barras-semana">${filas.map(x => `<li${prioridad.has(x.musculo) ? ' class="prioridad"' : ''}><span class="nombre-musculo">${esc(mayuscula(NOMBRE_MUSCULO[x.musculo] || x.musculo))}</span><span class="pista" aria-hidden="true"><i style="width:${Math.round(x.avance * 100)}%"></i></span><span class="num pequeno">${n(x.hechas)}${x.planeadas ? ` de ${n(x.planeadas)}` : ''}</span></li>`).join('')}</ul>
    ${prioridad.size ? '<p class="pequeno suave mp-leyenda">En naranjo, tus músculos prioridad.</p>' : ''}
  </section>`;
}

/** Lo demás, en botones: cada uno abre su pantalla. */
function botonesHtml(conPlan) {
  const botones = [
    conPlan && ['semana', 'calendario', 'Mover o faltar'],
    ['ejercicios', 'pesa', 'Ejercicios'],
    ['ajustes', 'ajustes', 'Ajustes del plan'],
  ].filter(Boolean);
  return `<h2 class="titulo-seccion">Ajustes</h2>
  <div class="tablero-progreso mp-tablero">${botones.map(([id, ic, t]) => `<button type="button" class="tablero-boton" data-mp-ir="${id}">${icono(ic)}<span>${esc(t)}</span>${icono('flecha', 'icono tablero-flecha')}</button>`).join('')}</div>`;
}

/** Favoritos y evitados, con buscador para sumar. Cuentan al armar un plan o un bloque nuevo. */
const nombreDiaPlan = plantilla => E.plan?.dias.find(d => d.plantilla === plantilla)?.foco || PLANTILLAS[plantilla]?.foco || plantilla;
function ejerciciosHtml() {
  const r = R();
  const fav = r.favoritos || [], evit = r.prohibidos || [], cambiados = listaReemplazos(r, indice);
  const buscador = (id, valor, lista, accion) => `<label class="pequeno sr-only" for="${id}">Buscar ejercicio</label><input type="search" id="${id}" class="mp-buscar" placeholder="Buscar un ejercicio" value="${esc(valor || '')}" autocomplete="off">
      <ul class="lista-simple mp-resultados" id="${id}-res">${resultadosHtml(valor, lista, accion)}</ul>`;
  return `<button type="button" class="mp-fila mp-banco" id="mp-banco">${icono('pesa')}<span class="mp-texto"><span>Banco de ejercicios</span><small>Todos los ejercicios, con cómo se hacen</small></span>${icono('flecha', 'icono mp-flecha')}</button>
  <section class="tarjeta mp-ejercicios">
    <h3>Favoritos</h3>
    <p class="pequeno suave">Siempre en tu plan, si tu lugar tiene con qué.</p>
    <div class="chips">${fav.map(id => `<span class="chip firme">${esc(nombreEj(id))} <button type="button" class="enlace mp-quitar" data-quitar-fav="${esc(id)}" aria-label="Quitar ${esc(nombreEj(id))} de favoritos">${icono('cerrar', 'icono icono-chico')}</button></span>`).join('') || '<span class="pequeno suave">Todavía no eliges favoritos.</span>'}</div>
    <details class="extra"${buscarFav ? ' open' : ''}><summary>Agregar un favorito</summary>${buscador('mp-buscar-fav', buscarFav, fav, 'agregar-fav')}</details>
    <h3>Evitados</h3>
    <p class="pequeno suave">No aparecen en tus planes nuevos.</p>
    <ul class="lista-simple">${evit.map(id => `<li><span>${esc(nombreEj(id))}</span><button type="button" class="enlace" data-permitir="${esc(id)}">Volver a permitir</button></li>`).join('') || '<li class="pequeno suave">Ninguno.</li>'}</ul>
    <details class="extra"${buscarEvitar ? ' open' : ''}><summary>Evitar otro ejercicio</summary>${buscador('mp-buscar-evitar', buscarEvitar, evit, 'agregar-evitar')}</details>
    ${cambiados.length ? `<h3>Cambiados</h3>
    <p class="pequeno suave">Los que cambiaste desde hoy en adelante. En tus planes nuevos va el segundo en vez del primero.</p>
    <ul class="lista-simple">${cambiados.map(c => `<li><span>${esc(nombreEj(c.de))} <span aria-hidden="true">→</span><span class="sr-only">por</span> ${esc(nombreEj(c.a))}</span><button type="button" class="enlace" data-quitar-cambio="${esc(c.de)}">Quitar</button></li>`).join('')}</ul>` : ''}
    ${listaOrdenes(r).length ? `<h3>Orden fijo</h3>
    <p class="pequeno suave">Los días que ordenaste con «Siempre así».</p>
    <ul class="lista-simple">${listaOrdenes(r).map(o => `<li><span><b>${esc(nombreDiaPlan(o.plantilla))}</b>: ${o.ids.map(id => esc(nombreEj(id))).join(', ')}</span><button type="button" class="enlace" data-quitar-orden="${esc(o.plantilla)}">Quitar</button></li>`).join('')}</ul>` : ''}
    ${r.cardio_fijo?.nombre ? `<h3>Cardio fijo</h3>
    <ul class="lista-simple"><li><span>${esc(r.cardio_fijo.nombre)}, ${esc(String(r.cardio_fijo.minutos))} minutos a ritmo ${esc(r.cardio_fijo.ritmo === 'moderado' ? 'moderado' : 'suave')} (suave en los días de pierna)</span><button type="button" class="enlace" data-quitar-cardio-fijo>Quitar</button></li></ul>` : ''}
    <p class="pequeno suave">Cuentan desde el siguiente ciclo o al rehacer el plan.</p>
  </section>`;
}

/** Hasta 6 ejercicios del banco que contienen lo escrito y no están ya en la lista. */
function resultadosHtml(valor, lista, accion) {
  const t = normalizar(valor || '');
  const res = t.length < 2 ? [] : buscarEjercicios(indice, { texto: t, usos: usosDe(E.sesiones) }).filter(e => !lista.includes(e.id)).slice(0, 6);
  return res.map(e => `<li><span>${esc(e.nombre)}</span><button type="button" class="enlace" data-${accion}="${esc(e.id)}">Agregar</button></li>`).join('')
    || (t.length >= 2 ? '<li class="pequeno suave">No encontré ese ejercicio.</li>' : '');
}

function guardarRespuestas(nuevas) {
  E.respuestas = nuevas; subirRespuestas(nube);
}

function enlazarEjercicios(repintar) {
  const cambiar = (campo, fn, aviso, id) => { guardarRespuestas({ ...guardarCambioEjercicio(R(), id, null), [campo]: fn(R()[campo] || []) }); avisar(aviso); repintar(); };
  const enlazarAgregar = () => {
  document.querySelectorAll('[data-agregar-fav]').forEach(b => b.onclick = () => {
    const id = b.dataset.agregarFav; buscarFav = '';
    // Un favorito no puede estar evitado a la vez.
    guardarRespuestas({ ...R(), prohibidos: (R().prohibidos || []).filter(x => x !== id) });
    cambiar('favoritos', xs => [...new Set([...xs, id])], `${nombreEj(id)} quedó en favoritos.`, id);
  });
  document.querySelectorAll('[data-agregar-evitar]').forEach(b => b.onclick = () => {
    const id = b.dataset.agregarEvitar; buscarEvitar = '';
    guardarRespuestas({ ...R(), favoritos: (R().favoritos || []).filter(x => x !== id) });
    cambiar('prohibidos', xs => [...new Set([...xs, id])], `${nombreEj(id)} no aparece en tus planes nuevos.`, id);
    // Si está en lo que queda del plan, se ofrece cambiarlo ya: elegir el reemplazo es la confirmación.
    const hechas = new Set(E.sesiones.map(s => s.fecha));
    const dia = E.plan?.dias?.find(d => d.fecha >= hoy() && !hechas.has(d.fecha) && d.ejercicios.some(e => e.ejercicio_id === id));
    if (!dia) return;
    const alt = aplicarOpcion({ tipo: 'elegir_alternativa', fecha: dia.fecha, ejercicio: id }, ctxNucleo());
    if (!alt.opciones?.length) return;
    seguir({ titulo: '¿Lo cambio también en tu plan actual?', texto: `${nombreEj(id)} está en tus próximas sesiones. Elige qué hacer en su lugar, o cierra para dejarlo hasta el siguiente ciclo.`,
      opciones: alt.opciones.filter(o => o.accion?.tipo === 'reemplazar_hoy').map(o => ({ etiqueta: o.etiqueta, accion: { tipo: 'confirmar', accion: { ...o.accion, alcance: 'adelante' } } })) },
      { titulo: 'Cambiar en tu plan', alCambiar: repintar });
  });
  };
  enlazarAgregar();
  document.querySelectorAll('[data-quitar-fav]').forEach(b => b.onclick = () => cambiar('favoritos', xs => xs.filter(x => x !== b.dataset.quitarFav), `${nombreEj(b.dataset.quitarFav)} ya no es favorito.`, b.dataset.quitarFav));
  document.querySelectorAll('[data-quitar-cambio]').forEach(b => b.onclick = () => {
    const de = b.dataset.quitarCambio;
    guardarRespuestas(quitarReemplazo(R(), de)); avisar(`${nombreEj(de)} puede volver a tus planes nuevos.`); repintar();
  });
  document.querySelectorAll('[data-quitar-orden]').forEach(b => b.onclick = () => {
    const p = b.dataset.quitarOrden;
    guardarRespuestas(quitarOrden(R(), p)); avisar(`Tus planes nuevos ordenan ${nombreDiaPlan(p)} con las reglas de Entreno.`); repintar();
  });
  document.querySelectorAll('[data-quitar-cardio-fijo]').forEach(b => b.onclick = () => {
    const { cardio_fijo: _, ...resto } = R();
    guardarRespuestas(resto); avisar('Tus planes nuevos pondrán cardio según lo que haces y tu objetivo.'); repintar();
  });
  document.querySelectorAll('[data-permitir]').forEach(b => b.onclick = () => cambiar('prohibidos', xs => xs.filter(x => x !== b.dataset.permitir), `${nombreEj(b.dataset.permitir)} puede volver a tus planes.`, b.dataset.permitir));
  // El buscador repinta solo sus resultados, para no perder el teclado.
  $('mp-buscar-fav')?.addEventListener('input', ev => { buscarFav = ev.target.value; $('mp-buscar-fav-res').innerHTML = resultadosHtml(buscarFav, R().favoritos || [], 'agregar-fav'); enlazarAgregar(); });
  $('mp-buscar-evitar')?.addEventListener('input', ev => { buscarEvitar = ev.target.value; $('mp-buscar-evitar-res').innerHTML = resultadosHtml(buscarEvitar, R().prohibidos || [], 'agregar-evitar'); enlazarAgregar(); });
}

function ajustesHtml() {
  const fila = (id, ic, texto, sub = '') => `<button type="button" class="mp-fila" data-mp-ajuste="${id}">${icono(ic)}<span class="mp-texto"><span>${texto}</span>${sub ? `<small>${sub}</small>` : ''}</span>${icono('flecha', 'icono mp-flecha')}</button>`;
  const d = D();
  const conPlan = E.plan?.dias?.length && !E.plan.bloqueado && !E.plan.libre;
  const cambios = borradorCiclo(R());
  return `<h2 class="titulo-seccion">Qué entrenas</h2>
  <div class="mp-lista">
    ${fila('objetivo', 'objetivo', 'Objetivo')}
    ${fila('tiempo', 'reloj', 'Días y duración', esc(`${d.dias_meta} días${d.dias_firmes < d.dias_meta ? ` (${d.dias_firmes} firmes)` : ''} · ${d.duracion_min} min`))}
    ${fila('lugar', 'casa', 'Lugar y equipo')}
    ${conPlan ? fila('prioridades', 'estrella', 'Músculos prioridad') : ''}
    ${fila('cuidados', 'curita', 'Cuidados', 'Molestias, indicaciones y suplementos')}
  </div>
  <h2 class="titulo-seccion">Cambios al plan</h2>
  <div class="mp-lista">
    ${conPlan ? fila('explicado', 'libro', 'Ver mi plan explicado') : ''}
    ${conPlan ? fila('ciclo', 'cambiar', 'Siguiente ciclo', cambios ? 'Con cambios guardados' : '') : ''}
    ${hayCambiosPlan() ? fila('deshacer', 'cambiar', 'Deshacer un cambio del plan') : ''}
    ${conPlan ? fila('compartir', 'enviar', 'Compartir mi plan') : ''}
    ${fila('importar', 'bajar', 'Importar un plan que ya tengo')}
    ${fila('rehacer', 'cambiar', 'Rehacer el plan con mis respuestas', 'Sigue tu semana; lo registrado no cambia')}
  </div>
  <h2 class="titulo-seccion">Más</h2>
  <div class="mp-lista">
    ${fila('validacion', 'libro', 'Validación', 'Cómo decide Entreno y en qué estudios se basa')}
  </div>
  <div id="mp-compartido"></div>`;
}

let armarPlanFn = null;
/** app.js entrega cómo rehacer el plan (con el cuestionario y el servidor). */
export function configurarMiPlan({ armarPlan, previaSemana }) { armarPlanFn = armarPlan; configurarTuSemana({ armarPlan, previaSemana }); }

function enlazarAjustes(ir, raiz) {
  const aSeccion = id => { E.seccionPerfil = id; E.seccionDesde = 'miplan'; guardar(); ir('seccion'); };
  raiz.querySelectorAll('[data-mp-rehacer]').forEach(b => b.onclick = () => armarPlanFn?.({ alAvanzar: avanceEnBoton(b) }));
  raiz.querySelectorAll('[data-mp-mover]').forEach(b => b.onclick = () => elegirDiaPara(b.dataset.mpMover, { volver: b, alCambiar: repintar }));
  raiz.querySelector('[data-mp-deshacer]')?.addEventListener('click', () => deshacerOrden(repintar));
  raiz.querySelectorAll('details.mp-sem .mp-sesiones').forEach(lista => enlazarOrdenSesiones(lista, { alCorrer: rotularLugares, alSoltar: orden => guardarOrden(lista, orden, repintar) }));
  raiz.querySelectorAll('[data-mp-ajuste]').forEach(b => b.onclick = async () => {
    const v = b.dataset.mpAjuste;
    // Días y duración abre Tu semana (57) cuando hay plan: ahí se cambia y se aplica en el mismo lugar.
    if (v === 'tiempo' && E.plan?.dias?.length && !E.plan.libre && !E.plan.bloqueado) return ir('miplan', { panel: 'tu-semana' });
    if (['objetivo', 'tiempo', 'lugar'].includes(v)) return aSeccion(v);
    if (v === 'explicado') return ir('plan');
    if (v === 'prioridades') return abrirPrioridades(b, { alTerminar: () => vistaMiPlan(ir, { panel: 'ajustes' }) });
    if (v === 'ciclo' || v === 'cuidados') return ir('miplan', { panel: v });
    if (v === 'deshacer') return abrirCambiosPlan(b, { alCambiar: () => vistaMiPlan(ir) });
    if (v === 'importar') return ir('miplan', { panel: 'importar' });
    if (v === 'validacion') return ir('miplan', { panel: 'validacion' });
    if (v === 'rehacer') return abrirHoja({
      titulo: '¿Rehago el plan?', volver: b,
      nota: `Se arma de nuevo con tus respuestas${borradorCiclo(R()) ? ' y lo que elegiste para el siguiente ciclo' : ''}, desde el próximo lunes. Sigues en la semana en que vas. Lo que ya registraste no cambia, y puedes deshacerlo.`,
      opciones: [{ valor: 'si', icono: icono('visto'), clase: 'confirmar', nombre: 'Sí, rehacerlo' }],
      alElegir: () => armarPlanFn?.(),
    });
    if (v === 'compartir') {
      // Compartir el plan como texto (como las rutinas de Hevy): la otra persona lo pega en "Importar un plan".
      const texto = planATexto(E.plan, { semana: semanaDe(E.plan, hoy()) || 1 });
      try { if (navigator.share) { await navigator.share({ title: 'Mi plan de Entreno', text: texto }); return; } } catch { return; }
      $('mp-compartido').innerHTML = `<pre class="prompt">${esc(texto)}</pre><p class="pequeno" id="mp-copiado"></p>`;
      try { await navigator.clipboard.writeText(texto); $('mp-copiado').textContent = 'Copiado. Quien lo reciba lo pega en Mi plan, Ajustes del plan, Importar un plan.'; }
      catch { $('mp-copiado').textContent = 'Selecciona el texto y cópialo.'; }
    }
  });
}

// ── Cambiar prioridades ──────────────────────────────────────────────────────────────────────────────────────────

/** Plan actual con las prioridades nuevas desde el lunes que viene (lo de antes queda igual). */
function planDesdeSemana(musculos) {
  const lunes = proximoLunes();
  const respuestas = { ...R(), musculos_prioridad: musculos };
  const derivados = derivar(respuestas, C, hoy());
  // Los mismos días del bloque: solo cambian los ejercicios (semanasDesde los empareja por plantilla).
  const semanaTipo = [...new Set(E.plan.dias.filter(x => x.semana >= 1 && x.plantilla && !esDiaExtra(x)).map(x => x.plantilla))];
  let nuevo = generarPlan({ derivados, respuestas, indice, hoy: lunes, previo: E.plan, semanaTipo, ritmo: ritmoHoy(), historial: historialReciente() });
  if (nuevo.bloqueado) return { bloqueado: true, mensaje: nuevo.mensaje };
  const m = macroActual(), actual = m?.bloques.find(b => b.n === m.actual);
  if (actual) nuevo = aplicarFase(nuevo, actual, { minutos: derivados.duracion_min, ritmo: ritmoHoy() });
  return { ...semanasDesde(E.plan, nuevo, lunes), lunes };
}

/** Series a la semana por músculo de un plan, en una semana dada. */
const volumen = (plan, semana) => volumenSemanal(plan.dias, indice.porId, semana);

// Vista previa en vivo (49): las series de antes y después, para las barras de la hoja de músculos primero (56).
function previaPrioridades(eleccion, desde, lunes) {
  const p = E.plan;
  if (desde === 'semana') {
    const r = planDesdeSemana(eleccion);
    if (r.bloqueado) return { error: r.mensaje };
    const w = semanaDe(r.plan, lunes) || 1;
    return { antes: volumen(p, w), despues: volumen(r.plan, w) };
  }
  const r = planBloqueSiguiente({ forzar: true, cambios: { musculos_prioridad: eleccion } });
  const sem = r?.plan ? Math.min(...r.plan.dias.filter(d => d.semana >= 1).map(d => d.semana)) : 1;
  return !r ? null : r.bloqueado ? { error: r.mensaje } : { antes: volumen(p, semanaDe(p, hoy()) || 1), despues: volumen(r.plan, sem) };
}

/** Importar un plan escrito, dentro de Mi plan (51): Atrás vuelve a Ajustes del plan y la pestaña no cambia. */
function vistaImportar(ir) {
  $('app').innerHTML = `<div id="vista-miplan" class="mp-sub">${volverAjustesHtml()}<h1>Importar un plan</h1>${importarHtml()}</div>`;
  $('mp-volver').onclick = () => ir('miplan', { panel: 'ajustes' });
  enlazarImportar(ir);
}

/**
 * Músculos primero (56 y 48, 18 de diciembre de 2026): la misma hoja desde Ajustes del plan y desde Siguiente ciclo.
 * Antes era una pantalla aparte con su propio «¿Desde cuándo?» y su comparación. `soloCiclo`: desde Siguiente ciclo
 * se guarda para ese ciclo. `alTerminar` redibuja lo que quedó abajo.
 */
function abrirPrioridades(volver, { soloCiclo = false, alTerminar }) {
  const r = respuestasDelCiclo(R()), actuales = r.musculos_prioridad || [];
  const lunes = proximoLunes(), siguiente = inicioSiguiente();
  // A mitad de ciclo solo tiene sentido si al bloque le queda al menos una semana después del lunes que viene.
  const quedaSemana = !soloCiclo && E.plan?.dias?.some(d => d.fecha >= lunes);
  const cuando = [
    { id: 'ciclo', nombre: 'Próximo bloque', nota: `Desde el ${fechaCorta(siguiente)}. El bloque de ahora sigue igual.` },
    ...(quedaSemana ? [{ id: 'semana', nombre: fechaCorta(lunes), nota: `Desde el lunes ${fechaCorta(lunes)}. Cambian los ejercicios de lo que queda del bloque.` }] : []),
  ];
  abrirMusculosPrimero({
    volver, actuales, cuando,
    previa: (eleccion, desde) => previaPrioridades(eleccion, desde, lunes),
    boton: desde => (desde === 'semana' ? `Cambiar desde el ${fechaCorta(lunes)}` : `Guardar para el ${fechaCorta(siguiente)}`),
    alGuardar: async (eleccion, desde) => {
      if (desde === 'semana') {
        const plan = planDesdeSemana(eleccion);
        if (plan.bloqueado) { avisar(plan.mensaje); return alTerminar(); }
        const antes = R().musculos_prioridad || [];
        // Lo pendiente para el siguiente ciclo deja de tener sentido: el cambio ya se aplica.
        const sinPendiente = guardarEnBorrador({ ...R(), musculos_prioridad: [...eleccion] }, { musculos_prioridad: eleccion });
        guardarRespuestas({ ...sinPendiente, historial_prioridades: anotarCambio(R().historial_prioridades, cambioPrioridades(antes, eleccion, { fecha: hoy(), desde: 'semana' })) });
        const aviso = await cambiarPlan(plan.plan, `Prioridades cambiadas desde el ${fechaCorta(plan.lunes)}: ${listaZonas(eleccion).toLowerCase()}.`, nube);
        if (aviso) avisar(aviso);
      } else {
        guardarRespuestas(guardarEnBorrador(R(), { musculos_prioridad: [...eleccion] }));
        avisar(`Guardado: desde el ${fechaCorta(siguiente)} van primero ${listaZonas(eleccion).toLowerCase()}.`);
      }
      alTerminar();
    },
  });
}

// ── Siguiente ciclo ──────────────────────────────────────────────────────────────────────────────────────────────

function vistaCiclo(ir) {
  const p = E.plan;
  if (!p?.dias?.length || p.libre || p.bloqueado) return ir('miplan');
  const m = macroActual();
  const rehacer = bloquePorEmpezar(p, hoy()); // el bloque armado todavía no parte: se elige ese mismo, no el que viene después
  const sig = m?.bloques.find(b => b.n === m.actual + (rehacer ? 0 : 1));
  const disp = rehacer || bloqueSiguienteDisponible(p, hoy());
  const parte = disp ? lunesDesde(disp.desde) : inicioSiguiente();
  const r = respuestasDelCiclo(R());
  const b = borradorCiclo(R()) || {};
  const previa = planBloqueSiguiente({ forzar: true });
  const vol = previa?.plan ? volumen(previa.plan, Math.min(...previa.plan.dias.filter(d => d.semana >= 1).map(d => d.semana))) : {};
  const semana1 = previa?.plan ? previa.plan.dias.filter(d => d.semana === 1) : [];
  const seg = (campo, opciones, valor) => `<div class="segmentos mp-seg" role="group">${opciones.map(([v, t]) => `<button type="button" data-ciclo-campo="${campo}" data-v="${esc(v)}" aria-pressed="${String(valor) === String(v)}">${esc(t)}</button>`).join('')}</div>`;
  const cambio = k => (b[k] !== undefined ? ' <span class="chip hoy">Cambia</span>' : '');
  $('app').innerHTML = `<div id="vista-miplan" class="mp-sub">
    ${volverAjustesHtml()}
    <h1>Siguiente ciclo</h1>
    <section class="tarjeta mp-ciclo">
      <p class="pequeno suave">${sig ? `Bloque ${sig.n} de ${m.bloques.length}` : rehacer ? 'Tu próximo bloque' : 'Temporada nueva'} · parte el ${esc(fechaCorta(parte))}</p>
      <h3>${esc(sig?.nombre || (rehacer ? 'Tu próximo bloque' : 'Otra vuelta desde el primer bloque'))}</h3>
      <p class="pequeno">${esc(sig?.enfoque || (rehacer ? 'Todavía no empieza.' : 'Terminas la temporada: la siguiente parte con tus pesos de ahora.'))}</p>
    </section>
    <p class="pequeno suave">Lo que elijas acá queda guardado y se aplica cuando ${rehacer ? 'elijas de nuevo este bloque, que todavía no empieza' : 'armes el bloque siguiente. El bloque actual no cambia'}.</p>
    <h2 class="titulo-seccion">Cambios pendientes</h2>
    <section class="tarjeta">${resumenCambiosCicloHtml(R(), { quitar: true })}</section>
    <h2 class="titulo-seccion">Músculos prioridad${cambio('musculos_prioridad')}</h2>
    <button type="button" class="tarjeta mp-semana" id="mp-ciclo-prioridades"><span>${esc(listaZonas(r.musculos_prioridad || []))}</span><span class="pequeno mp-enlace">Cambiar ${icono('flecha', 'icono icono-chico')}</span></button>
    <h2 class="titulo-seccion">Días por semana${cambio('dias_meta')}</h2>
    ${seg('dias_meta', [2, 3, 4, 5, 6].map(n => [n, String(n)]), r.dias_meta)}
    <h2 class="titulo-seccion">Minutos por sesión${cambio('duracion_min')}</h2>
    ${seg('duracion_min', OPCIONES('duracion_min').map(([v]) => [v, v]), r.duracion_min)}
    <h2 class="titulo-seccion">Ejercicios${cambio('rotacion')}</h2>
    ${seg('rotacion', [['mismos', 'Mantener'], ['algunos', 'Rotar'], ['variar', 'Variar']], r.rotacion || 'algunos')}
    <p class="pequeno suave">${esc({ mismos: 'Repite los mismos para comparar tu progreso.', variar: 'Cambia varios ejercicios para no aburrirte.' }[r.rotacion] || 'Mantiene los principales y cambia algunos.')} Los favoritos se mantienen siempre y los evitados no vuelven.</p>
    ${previa?.bloqueado ? `<div class="aviso alerta">${esc(previa.mensaje)}</div>` : ''}
    ${!previa?.plan ? '' : `<details class="tarjeta mp-previa"><summary>Ver cómo quedaría</summary>
      <p class="pequeno">${semana1.length} sesiones a la semana: ${esc(semana1.map(d => `${d.foco} (~${minutosDe(d)} min)`).join(', '))}.</p>
      <ul class="lista-simple pequeno">${Object.entries(vol).filter(([k, n]) => NOMBRE_ZONA[k] && n).sort((x, y) => y[1] - x[1]).map(([k, n]) => `<li><span>${esc(mayus(nombreZona(k)))}${(r.musculos_prioridad || []).includes(k) ? ' <span class="chip-prioridad">Prioridad</span>' : ''}</span><span class="num">${coma(n)} series</span></li>`).join('')}</ul>
      <details class="extra"><summary>Ejercicios de la primera semana</summary>${semana1.map(d => `<p class="pequeno"><strong>${esc(d.foco)}:</strong> ${esc(d.ejercicios.map(e => nombreEj(e.ejercicio_id)).join(', '))}</p>`).join('')}</details>
      <p class="pequeno suave">Los ejercicios pueden variar un poco al armarlo, según lo que anotes de aquí a esa fecha.</p>
    </details>`}
    <div class="fila-botones">
      ${disp ? `<button type="button" class="boton primario" id="mp-armar">${rehacer ? 'Elegirlo de nuevo' : sig ? `Armar el bloque ${sig.n}` : 'Empezar una temporada nueva'}</button>`
        : `<button type="button" class="boton" id="mp-antes">Empezarlo antes, el ${esc(fechaCorta(proximoLunes()))}</button>`}
      ${Object.keys(b).length ? '<button type="button" class="boton" id="mp-borrador-no">Descartar los cambios</button>' : ''}
    </div>
    ${disp ? '' : `<p class="pequeno suave">Desde el ${esc(fechaCorta(sumarDias(finDelPlan(), -6)))} te aviso aquí para revisar y confirmar el siguiente bloque.</p>`}
  </div>`;
  const repintar = () => { const y = scrollY; vistaCiclo(ir); scrollTo(0, y); };
  $('mp-volver').onclick = () => ir('miplan', { panel: 'ajustes' });
  $('mp-ciclo-prioridades').onclick = ev => abrirPrioridades(ev.currentTarget, { soloCiclo: true, alTerminar: repintar });
  document.querySelectorAll('[data-ciclo-campo]').forEach(x => x.onclick = () => {
    const campo = x.dataset.cicloCampo;
    const v = campo === 'dias_meta' ? Number(x.dataset.v) : x.dataset.v;
    guardarRespuestas(guardarEnBorrador(R(), { [campo]: v }));
    repintar();
  });
  document.querySelectorAll('[data-ciclo-quitar-ejercicio]').forEach(x => x.onclick = () => { guardarRespuestas(guardarCambioEjercicio(R(), x.dataset.cicloQuitarEjercicio, null)); repintar(); });
  $('mp-borrador-no')?.addEventListener('click', () => { const r2 = { ...R() }; delete r2.ciclo_siguiente; guardarRespuestas(r2); avisar('Descarté los cambios del siguiente ciclo.'); repintar(); });
  document.querySelectorAll('[data-ciclo-quitar-campo]').forEach(x => x.onclick = () => { guardarRespuestas(guardarEnBorrador(R(), { [x.dataset.cicloQuitarCampo]: null })); repintar(); });
  $('mp-armar')?.addEventListener('click', ev => abrirArmarBloque({ volver: ev.currentTarget, alConfirmar: () => ir('miplan') }));
  $('mp-antes')?.addEventListener('click', ev => abrirArmarBloque({ forzar: true, volver: ev.currentTarget, alConfirmar: () => ir('miplan') }));
  mostrarMensaje();
}
