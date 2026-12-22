import { agenda, progreso } from './agenda-entrenador.js';
// Panel del entrenador (docs/57-entrenador.md). Portada: qué decidir hoy (hasta 3) y una tarjeta por persona. Ficha: sus
// decisiones, las instrucciones para su coach, cumplimiento por semana, fuerza, series por músculo contra su rango y
// notas y molestias; los números crudos van plegados. Qué se decide lo eligen las reglas de nucleo/panel-entrenador.js. Los datos llegan de la función entrenador, de solo lectura.
import { E, esc, $, mostrarMensaje, indice, hoy } from './comun.js';
import * as nube from './nube.js';
import { icono } from './iconos.js';
import {
  ALCANCES, LARGO_INSTRUCCION, validarInstruccion, diaLargo, decidirHoy, decisionesAlumno, motivoDelEstado, queTocaHoy,
  fuerzaPrincipal, cumplimientoSemanal,
} from '../nucleo/panel-entrenador.js';
import { NOMBRE_ZONA } from '../nucleo/motor-plan.js';

const ESTADO = { urgente: ['Urgente', 'urgente'], atento: ['Por revisar', 'atento'], bien: ['Bien', 'bien'] };
const SENTIR = { 'muy fácil': 'fácil', justo: 'justo', brutal: 'brutal' };
const SUENO = { mal: 'durmió mal', regular: 'durmió regular', bien: 'durmió bien' };
const kg = v => (v == null ? '' : String(Math.round(Number(v) * 100) / 100).replace('.', ','));
const hace = d => (d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`);
const chipEstado = e => { const [t, c] = ESTADO[e] || ESTADO.bien; return `<span class="chip estado-${c}">${t}</span>`; };
const pedidoTexto = p => `${p.series} × ${p.reps_min}${p.reps_max !== p.reps_min ? ` a ${p.reps_max}` : ''}${p.rir != null ? `, RIR ${p.rir}` : ''}${p.kg ? `, ${kg(p.kg)} kg` : ''}`;
const serieTexto = s => (s.seg ? `${s.seg} s` : s.m ? `${kg(s.m)} m` : `${s.kg ? `${kg(s.kg)}×` : ''}${s.reps ?? '?'}`) + (s.rir != null ? ` (${kg(s.rir)})` : '') + (s.tipo ? ` ${s.tipo}` : '');

let pedido = 0; // la última consulta manda: una respuesta vieja no pinta encima de la nueva

export function vistaEntrenador(ir, extra = {}) {
  cargarEstilos();
  const raiz = $('app');
  if (!nube.conectado()) {
    raiz.innerHTML = `<div class="panel-entrenador">${volverHtml('Perfil')}<h1>Panel del entrenador</h1><p class="aviso ojo">Entra a tu cuenta para ver a tus alumnos.</p></div>`;
    $('panel-volver').onclick = () => ir('mas', { panel: 'entrenador' });
    return;
  }
  if (extra.alumno) return detalle(ir, extra.alumno, extra.decision);
  return lista(ir);
}

function cargarEstilos() {
  if ($('estilos-entrenador')) return;
  const l = document.createElement('link');
  l.id = 'estilos-entrenador'; l.rel = 'stylesheet'; l.href = new URL('./entrenador.css', import.meta.url).href;
  document.head.append(l);
}
const volverHtml = texto => `<button type="button" class="mas-volver panel-volver" id="panel-volver" data-atras>${icono('flecha')}<span>${esc(texto)}</span></button>`;

// ── Portada: qué decidir hoy y una tarjeta por persona ─────────────────────

const FILTROS = [['todos', 'Todos'], ['urgente', 'Urgente'], ['atento', 'Por revisar'], ['bien', 'Bien']];
const CON_FILTRO = 6; // con menos personas se ven todas de un vistazo
let filtro = 'todos'; // se conserva al volver de una ficha

async function lista(ir) {
  const raiz = $('app'), mio = ++pedido, cuentaInicial = nube.usuarioId();
  const vigente = () => mio === pedido && cuentaInicial === nube.usuarioId() && $('panel-cuerpo');
  raiz.innerHTML = `<div class="panel-entrenador">${volverHtml('Perfil')}<h1>Tus alumnos</h1><div id="panel-cuerpo"><p class="pequeno suave">Cargando…</p></div></div>`;
  $('panel-volver').onclick = () => ir('mas', { panel: 'entrenador' });
  let d;
  try { d = await nube.panelEntrenador(); }
  catch (e) { if (!vigente()) return; $('panel-cuerpo').innerHTML = errorHtml(e); $('panel-reintentar')?.addEventListener('click', () => lista(ir)); return; }
  if (!vigente()) return;
  pintarPortada(ir, d.alumnos || [], d.hoy || hoy());
}

function pintarPortada(ir, alumnos, dia) {
  if (!alumnos.length) {
    $('panel-cuerpo').innerHTML = '<p class="aviso neutro">Todavía no tienes alumnos. En Perfil, Entrenador, invita a tu alumno con el correo que usa en Entreno.</p>';
    return;
  }
  const cuenta = k => (k === 'todos' ? alumnos.length : alumnos.filter(a => a.estado === k).length);
  const conFiltro = alumnos.length >= CON_FILTRO;
  if (!conFiltro || !cuenta(filtro)) filtro = 'todos';
  const { decisiones, quedan } = decidirHoy(alumnos, { hoy: dia });
  $('panel-cuerpo').innerHTML = `
    <section class="panel-seccion" aria-labelledby="panel-decidir"><h2 id="panel-decidir">Qué decidir hoy</h2>
      ${decisiones.length ? `<ol class="tarjeta panel-decisiones">${decisiones.map((x, i) => decisionHtml(x, i, { nombre: x.nombre })).join('')}</ol>` : '<p class="aviso bien">Nada pendiente: no hay decisiones que tomar hoy.</p>'}
      ${quedan ? `<p class="pequeno suave">${quedan === 1 ? 'Queda 1 decisión menos importante' : `Quedan ${quedan} decisiones menos importantes`} en ${alumnos.length === 1 ? 'su ficha' : 'las fichas'}.</p>` : ''}
    </section>
    <section class="panel-seccion" aria-labelledby="panel-personas"><h2 id="panel-personas">${alumnos.length === 1 ? '1 persona' : `${alumnos.length} personas`}</h2>
      ${conFiltro ? `<div class="panel-filtros" role="group" aria-label="Filtrar por estado">${FILTROS.filter(([k]) => cuenta(k)).map(([k, texto]) => `<button type="button" data-filtro="${k}" aria-pressed="${k === filtro}">${texto} <b>${cuenta(k)}</b></button>`).join('')}</div>` : ''}
      <div class="panel-alumnos">${alumnos.map(a => tarjetaAlumno(a, dia)).join('')}</div>
    </section>`;
  const cuerpo = $('panel-cuerpo');
  const filtrar = () => {
    cuerpo.querySelectorAll('[data-filtro]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filtro === filtro)));
    cuerpo.querySelectorAll('[data-alumno]').forEach(b => { b.hidden = filtro !== 'todos' && b.dataset.estado !== filtro; });
  };
  cuerpo.querySelectorAll('[data-filtro]').forEach(b => b.onclick = () => { filtro = b.dataset.filtro; filtrar(); });
  cuerpo.querySelectorAll('[data-alumno]').forEach(b => b.onclick = () => ir('entrenador', { alumno: b.dataset.alumno }));
  cuerpo.querySelectorAll('[data-decision]').forEach(b => b.onclick = () => { const x = decisiones[Number(b.dataset.decision)]; ir('entrenador', { alumno: x.alumno, decision: x.tipo }); });
  filtrar();
}

/** Una decisión: qué pasó, el dato que la justifica, la pregunta y el botón que deja lista la instrucción (no la guarda). */
function decisionHtml(x, i, { nombre = null } = {}) {
  return `<li class="panel-decision nivel-${x.nivel}">
    <p class="panel-decision-titulo">${nombre ? `<span>${esc(nombre)}</span> ` : ''}<strong>${esc(x.titulo)}</strong>${x.nivel === 'urgente' ? ` ${chipEstado('urgente')}` : ''}</p>
    <p class="panel-decision-dato">${esc(x.dato)}.</p>
    <p class="panel-decision-pregunta">${esc(x.decidir)}</p>
    ${x.decidida ? `<p class="pequeno panel-decidida">${icono('visto')} Ya dejaste una instrucción.</p>` : `<button type="button" class="boton" data-decision="${i}">Preparar instrucción</button>`}</li>`;
}

const MES = f => `${Number(f.slice(8))}/${Number(f.slice(5, 7))}`;
/** Las últimas 4 semanas o, si el bloque es más nuevo, desde que partió. Un servidor anterior solo manda 2 semanas. */
function asistenciaDe(a, dia) {
  const m = a.asistencia_28_dias, s = m || a.asistencia_14_dias || {};
  const corto = m && (Date.parse(dia) - Date.parse(m.desde)) / 864e5 < 27.5;
  return { titulo: corto ? `Desde el ${MES(m.desde)}` : m ? '4 semanas' : '2 semanas', valor: s.planificadas ? `${s.hechas} de ${s.planificadas}` : `${s.sesiones ?? 0} ses.` };
}

function tarjetaAlumno(a, dia) {
  if (a.error) return `<button type="button" class="tarjeta panel-alumno" data-alumno="${esc(a.id)}"><span class="panel-alumno-cabeza"><strong>${esc(a.nombre)}</strong></span><span class="pequeno">${esc(a.error)}</span></button>`;
  const as = asistenciaDe(a, dia), toca = queTocaHoy(a, { hoy: dia }), u = a.ultima_sesion;
  return `<button type="button" class="tarjeta panel-alumno estado-borde-${(ESTADO[a.estado] || ESTADO.bien)[1]}" data-alumno="${esc(a.id)}" data-estado="${esc(a.estado)}">
    <span class="panel-alumno-cabeza"><strong>${esc(a.nombre)}${a.yo ? ' <span class="chip">Tú</span>' : ''}</strong>${chipEstado(a.estado)}</span>
    <span class="panel-motivo">${esc(motivoDelEstado(a, { hoy: dia }))}.</span>
    <span class="panel-hoy"><small>Hoy</small> ${esc(toca.texto)}</span>
    <span class="panel-cifras">
      <span><small>${esc(as.titulo)}</small><b>${esc(as.valor)}</b></span>
      <span class="panel-ultima"><small>Última sesión</small><b>${u ? esc([hace(u.hace_dias), u.titulo].filter(Boolean).join(', ')) : 'ninguna'}</b></span>
    </span>
    ${icono('flecha', 'icono panel-flecha')}
  </button>`;
}

const errorHtml = e => `<p class="aviso alerta" role="alert">${esc(e?.status === 403 ? 'Ya no tienes acceso a este alumno.' : e?.message || 'No pude abrir el panel.')}</p><div class="fila-botones"><button type="button" class="boton" id="panel-reintentar">Reintentar</button></div>`;

// ── Ficha de un alumno ─────────────────────────────────────────────────────

async function detalle(ir, id, decision = null) {
  const raiz = $('app'), mio = ++pedido, cuentaInicial = nube.usuarioId();
  const vigente = () => mio === pedido && cuentaInicial === nube.usuarioId() && $('panel-cuerpo');
  raiz.innerHTML = `<div class="panel-entrenador">${volverHtml('Alumnos')}<div id="panel-cuerpo"><h1>Alumno</h1><p class="pequeno suave">Cargando…</p></div></div>`;
  $('panel-volver').onclick = () => ir('entrenador');
  let d;
  try { d = await nube.panelEntrenador(id); }
  catch (e) { if (!vigente()) return; $('panel-cuerpo').innerHTML = `<h1>Alumno</h1>${errorHtml(e)}`; $('panel-reintentar')?.addEventListener('click', () => detalle(ir, id, decision)); return; }
  if (!vigente()) return;
  if (d?.alumno?.id !== id) {
    $('panel-cuerpo').textContent = 'La ficha no corresponde al alumno seleccionado. Vuelve a la lista.';
    return;
  }
  pintarDetalle(ir, id, d, decision);
}

const plegado = (titulo, html, clase = '') => `<details class="tarjeta panel-plegado ${clase}"><summary>${titulo}</summary><div>${html}</div></details>`;

function pintarDetalle(ir, id, d, preparar = null) {
  const as = d.asistencia_14_dias || {}, es = d.esfuerzo || {}, dia = hoy();
  const pendientes = (d.proximos_dias || []).filter(x => !x.realizada);
  const decisiones = decisionesAlumno(d, { hoy: dia }), toca = queTocaHoy(d, { hoy: dia });
  $('panel-cuerpo').innerHTML = `
    <header class="panel-ficha-cabeza"><h1>${esc(d.alumno.nombre)}</h1>${chipEstado(d.estado)}</header>
    <p class="panel-hoy"><small>Hoy</small> ${esc(toca.texto)}</p>
    <p class="pequeno suave">${[d.plan ? `Bloque del ${esc(diaLargo(d.plan.inicio))} al ${esc(diaLargo(d.plan.fin))}` : 'Sin plan activo', d.ultima_sesion ? `Última sesión ${hace(d.ultima_sesion.hace_dias)}` : 'Todavía no anota sesiones'].join('. ')}.</p>

    <section class="panel-seccion"><h2>Qué decidir</h2>
      ${decisiones.length ? `<ol class="tarjeta panel-decisiones">${decisiones.slice(0, 3).map((x, i) => decisionHtml(x, i)).join('')}</ol>` : '<p class="aviso bien">Nada que decidir: viene bien.</p>'}
      ${decisiones.length > 3 ? plegado(`${decisiones.length - 3} más`, `<ol class="panel-decisiones">${decisiones.slice(3).map((x, i) => decisionHtml(x, i + 3)).join('')}</ol>`) : ''}
    </section>

    <section class="tarjeta panel-seccion" id="panel-instrucciones">
      <h2>Instrucciones para su coach</h2>
      <p class="pequeno">Su coach las sigue y le dice que son de su entrenador. ${d.alumno.yo ? '' : 'Tu alumno las ve en su perfil. '}Nunca cambian el plan solas.</p>
      ${instruccionesHtml(d.instrucciones || [])}
      <form id="form-instruccion" class="panel-form">
        <label class="pequeno" for="instruccion-texto">Nueva instrucción</label>
        <textarea id="instruccion-texto" rows="4" maxlength="${LARGO_INSTRUCCION}" placeholder="Si le cuesta mucho la sentadilla, que baje el peso un 10% y priorice la técnica."></textarea>
        <div class="panel-form-fila">
          <label class="pequeno">Vale <select id="instruccion-alcance">${Object.entries(ALCANCES).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>
          <label class="pequeno" id="instruccion-fecha-caja" hidden>Día <input type="date" id="instruccion-fecha" min="${dia}"></label>
          <label class="pequeno">Ejercicio <select id="instruccion-ejercicio"><option value="">Cualquiera</option>${ejerciciosDe(d, decisiones).map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>
        </div>
        <div class="fila-botones"><button type="submit" class="boton primario">Dejar instrucción</button></div>
        <div id="instruccion-salida" role="status"></div>
      </form>
    </section>

    ${cumplimientoHtml(d, dia)}
    ${fuerzaHtml(d)}
    ${musculosHtml(d)}
    ${notasHtml(d)}

    <section class="panel-seccion"><h2>Todos los números</h2>
      ${plegado('Resumen de 2 semanas', `<ul class="lista-simple">
        <li><span>Sesiones del plan</span><small>${as.planificadas ? `${as.hechas} de ${as.planificadas}` : `${as.sesiones ?? 0} anotadas`}</small></li>
        <li><span>Esta semana</span><small>${d.semana_actual?.planificadas ? `${d.semana_actual.hechas} de ${d.semana_actual.planificadas}` : 'sin plan'}</small></li>
        <li><span>Esfuerzo promedio</span><small>${es.rpe_promedio != null ? `RPE ${kg(es.rpe_promedio)}` : 'sin datos'}</small></li>
        <li><span>Series de trabajo</span><small>${es.series_trabajo ?? 0}${es.al_fallo_sin_pedirlo ? `, ${es.al_fallo_sin_pedirlo} al fallo sin pedirlo` : ''}</small></li></ul>`)}
      ${plegado('Sesiones contra el plan', (d.sesiones_recientes || []).map(sesionHtml).join('') || '<p class="pequeno suave">Sin sesiones en las últimas semanas.</p>')}
      ${plegado('Calendario', '<div class="agenda" id="agenda-alumno"></div>')}
      ${plegado('Peso y repeticiones por ejercicio', '<div id="grafico-alumno"></div>')}
      ${pendientes.length ? plegado('Lo que viene en su plan', pendientes.map(p => `<details class="tarjeta panel-dia"><summary><strong>${esc(diaLargo(p.fecha))}</strong> ${esc(p.foco || '')}</summary><ul class="lista-simple">${p.ejercicios.map(e => `<li><span>${esc(e.ejercicio)}</span><small class="suave">${esc(pedidoTexto(e))}</small></li>`).join('')}</ul></details>`).join('')) : ''}
      ${d.checkins?.length ? plegado('Check-ins semanales', `<ul class="lista-simple">${d.checkins.map(c => `<li><span>${checkinTexto(c)}${c.faltas_por?.length ? `<br><small class="suave">Faltó por: ${esc(c.faltas_por.join(', '))}</small>` : ''}</span></li>`).join('')}</ul>`) : ''}
      ${d.alumno.yo ? '' : plegado('Cómo lo llamas en tu panel', `<form id="form-apodo" class="fila-chat"><input type="text" id="apodo-alumno" maxlength="40" value="${esc(d.alumno.nombre)}" aria-label="Nombre del alumno en tu panel"><button type="submit" class="boton">Guardar</button></form><p class="pequeno suave">Solo tú ves este nombre.</p>`)}
    </section>`;
  agenda($('agenda-alumno'), [{ d, nombre: d.alumno.nombre }], esc, pedidoTexto, null, dia);
  progreso(d.sesiones_recientes || [], $('grafico-alumno'), esc);
  enlazarDetalle(ir, id, d);
  let ultimoTexto = '';
  const prepararInstruccion = x => {
    const texto = $('instruccion-texto'), propio = texto.value.trim(), alcance = $('instruccion-alcance');
    // Lo que el entrenador ya escribió no se pierde: lo preparado se agrega debajo.
    texto.value = propio && propio !== ultimoTexto ? `${propio}\n${x.instruccion.texto}` : x.instruccion.texto;
    ultimoTexto = x.instruccion.texto;
    alcance.value = x.instruccion.alcance; alcance.onchange();
    $('instruccion-ejercicio').value = x.instruccion.ejercicio_id || '';
    $('instruccion-salida').innerHTML = '<p class="aviso neutro" role="status">Revísala, cámbiala si quieres y toca Dejar instrucción.</p>';
    $('form-instruccion').scrollIntoView({ block: 'center' });
    texto.focus({ preventScroll: true });
  };
  $('panel-cuerpo').querySelectorAll('[data-decision]').forEach(b => b.onclick = () => prepararInstruccion(decisiones[Number(b.dataset.decision)]));
  const pedida = preparar && decisiones.find(x => x.tipo === preparar && !x.decidida);
  if (pedida) prepararInstruccion(pedida);
}

const checkinTexto = c => esc([c.semana != null ? `Semana ${c.semana} de 5` : null, c.energia != null ? `energía ${c.energia} de 5` : null, c.estres != null ? `estrés ${c.estres} de 5` : null, SUENO[c.sueno]].filter(Boolean).join(', '));

/** Una columna por semana: el alto es lo que tocaba y lo lleno, lo que hizo. */
function cumplimientoHtml(d, dia) {
  // Un servidor anterior no manda las semanas: se cuentan las sesiones anotadas, sin decir cuántas tocaban.
  const semanas = d.cumplimiento_semanal || cumplimientoSemanal(null, d.sesiones_recientes || [], { hoy: dia });
  if (!semanas.length) return '';
  const max = Math.max(1, ...semanas.map(s => Math.max(s.planificadas || 0, s.planificadas == null ? s.sesiones : s.hechas)));
  const conPlan = semanas.filter(s => s.planificadas), hechas = conPlan.reduce((a, s) => a + s.hechas, 0), tocaban = conPlan.reduce((a, s) => a + s.planificadas, 0);
  const alto = v => `${Math.round((v / max) * 100)}%`;
  return `<section class="tarjeta panel-seccion"><h2>Cumplimiento por semana</h2>
    <p class="pequeno">${tocaban ? `Hizo ${hechas} de las ${tocaban} sesiones de su plan.` : 'Sesiones anotadas cada semana.'}</p>
    <ol class="panel-semanas">${semanas.map(s => {
    const sinPlan = s.planificadas == null, v = sinPlan ? s.sesiones : s.hechas;
    const dicho = `Semana del ${diaLargo(s.lunes)}: ${sinPlan ? `${v} sesiones anotadas` : `${v} de ${s.planificadas}`}${s.descarga ? ', descarga' : ''}${s.en_curso ? ', en curso' : ''}`;
    return `<li class="${sinPlan ? 'sin-plan' : ''}${s.en_curso ? ' en-curso' : ''}" aria-label="${esc(dicho)}" title="${esc(dicho)}"><span class="panel-columna" aria-hidden="true">${sinPlan ? '' : `<i class="tocaba" style="height:${alto(s.planificadas)}"></i>`}<i class="hizo" style="height:${alto(v)}"></i></span><b aria-hidden="true">${sinPlan ? v : `${v}/${s.planificadas}`}</b><small aria-hidden="true">${s.en_curso ? 'Ahora' : MES(s.lunes)}</small></li>`;
  }).join('')}</ol>
    ${semanas.some(s => s.planificadas == null) && tocaban ? '<p class="pequeno suave">En gris, semanas anteriores a este bloque: solo se sabe cuántas sesiones anotó.</p>' : ''}</section>`;
}

const TENDENCIA = { sube: ['sube', 'Sube'], baja: ['baja', 'Baja'], estable: ['pausa', 'Se mantiene'] };
function linea(puntos) {
  if (puntos.length < 2) return '<span class="panel-linea"></span>';
  const vs = puntos.map(p => p.valor), min = Math.min(...vs), ancho = Math.max(...vs) - min || 1;
  const t0 = Date.parse(puntos[0].fecha), largo = Date.parse(puntos.at(-1).fecha) - t0 || 1;
  const xy = puntos.map(p => [4 + ((Date.parse(p.fecha) - t0) / largo) * 80, Math.max(...vs) === min ? 16 : 28 - ((p.valor - min) / ancho) * 24]);
  return `<svg class="panel-linea" viewBox="0 0 88 32" aria-hidden="true"><polyline points="${xy.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}"/><circle cx="${xy.at(-1)[0]}" cy="${xy.at(-1)[1].toFixed(1)}" r="4"/></svg>`;
}
function fuerzaHtml(d) {
  const filas = fuerzaPrincipal(d);
  if (!filas.length) return '';
  return `<section class="tarjeta panel-seccion"><h2>Fuerza por ejercicio</h2><p class="pequeno">Máximo estimado de sus ejercicios principales, sesión por sesión.</p>
    <ul class="panel-fuerza">${filas.map(f => { const [ico, texto] = TENDENCIA[f.tendencia] || [null, 'Faltan sesiones para comparar'];
    return `<li><span class="panel-fuerza-nombre">${esc(f.ejercicio)}<small class="tendencia-${ico || 'nada'}">${ico && ico !== 'pausa' ? icono(ico) : ''}${texto}${f.por_semana && ico && ico !== 'pausa' ? ` ${kg(Math.abs(f.por_semana))} kg por semana` : ''}</small></span>${linea(f.puntos)}<b>${kg(f.actual)} kg</b></li>`; }).join('')}</ul></section>`;
}

const RANGO = { bajo: 'Muy bajo', cerca: 'Bajo', bien: 'En rango', alto: 'Alto' };
const ORDEN_RANGO = { bajo: 0, cerca: 1, alto: 2, bien: 3 };
function musculosHtml(d) {
  const m = d.musculos_rango;
  const nombre = f => esc((NOMBRE_ZONA[f.musculo] || f.musculo).replace(/^./, c => c.toUpperCase()));
  if (m?.filas?.length) {
    const [lo, hi] = m.rango, tope = Math.max(hi + 4, ...m.filas.map(f => f.reciente)), pc = v => `${Math.round((v / tope) * 100)}%`;
    return `<section class="tarjeta panel-seccion"><h2>Series por músculo</h2><p class="pequeno">Promedio por semana en los últimos 12 días. La franja marca su rango: ${lo} a ${hi} series.</p>
      <ul class="panel-rangos">${[...m.filas].sort((a, b) => ORDEN_RANGO[a.estado] - ORDEN_RANGO[b.estado]).map(f => `<li class="rango-${f.estado}"><span>${nombre(f)}</span><small>${kg(f.reciente)} series, <b>${RANGO[f.estado].toLowerCase()}</b></small><span class="panel-rango" aria-hidden="true"><u style="left:${pc(lo)};width:${pc(hi - lo)}"></u><i style="width:${pc(f.reciente)}"></i></span></li>`).join('')}</ul></section>`;
  }
  // Un servidor anterior no manda el rango: esta semana contra lo que pide su plan.
  if (!d.volumen_semana?.filas?.length) return '';
  return `<section class="tarjeta panel-seccion"><h2>Series por músculo</h2><p class="pequeno">Esta semana, contra lo que pide su plan.</p><ul class="panel-barras">${d.volumen_semana.filas.map(f => `<li><span>${nombre(f)}</span><span class="panel-barra" role="img" aria-label="${f.hechas} de ${f.planeadas} series"><i style="width:${Math.round((f.avance || 0) * 100)}%"></i></span><small>${kg(f.hechas)} de ${kg(f.planeadas)}</small></li>`).join('')}</ul></section>`;
}

/** Molestias activas, notas de cada ejercicio, comentarios de la sesión y el último check-in, juntos y lo más nuevo primero. */
function notasHtml(d) {
  const duele = n => (n.marcas || []).some(m => /molestia/.test(m));
  const filas = [
    ...(d.notas || []).map(n => ({ fecha: n.fecha, titulo: n.ejercicio, marcas: n.marcas || [], texto: n.nota, duele: duele(n) })),
    ...(d.comentarios || []).map(c => ({ fecha: c.fecha, titulo: c.sesion || 'Al terminar', marcas: [], texto: c.comentario })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const fila = x => `<li class="${x.duele ? 'duele' : ''}"><span><strong>${esc(x.titulo)}</strong>${x.marcas.length ? `: ${esc(x.marcas.join(', '))}` : ''}${x.texto ? `<br>«${esc(x.texto)}»` : ''}<br><small class="suave">${esc(diaLargo(x.fecha))}</small></span></li>`;
  const c = d.checkins?.[0];
  if (!filas.length && !d.molestias?.length && !c) return '';
  return `<section class="tarjeta panel-seccion"><h2>Notas y molestias</h2>
    ${d.molestias?.length ? `<p class="panel-molestias">${icono('curita')}<span>${d.molestias.map(m => `<strong>${esc((NOMBRE_ZONA[m.zona] || m.zona).replace(/^./, x => x.toUpperCase()))}</strong> (${esc(m.tipo)}${m.intensidad != null ? `, ${m.intensidad}/10` : ''})`).join(', ')}</span></p>` : ''}
    ${c && checkinTexto(c) ? `<p class="pequeno">Último check-in: ${checkinTexto(c)}.</p>` : ''}
    ${filas.length ? `<ul class="lista-simple panel-notas">${filas.slice(0, 4).map(fila).join('')}</ul>` : ''}
    ${filas.length > 4 ? `<details class="panel-mas"><summary>Ver ${filas.length - 4} más</summary><ul class="lista-simple panel-notas">${filas.slice(4).map(fila).join('')}</ul></details>` : ''}</section>`;
}

/** Los ejercicios que puede nombrar una instrucción: los de sus decisiones, los de su plan que vienen y los de sus sesiones recientes. */
function ejerciciosDe(d, decisiones = []) {
  const m = new Map();
  for (const { instruccion: { ejercicio_id: e } } of decisiones) if (e) m.set(e, indice.porId.get(e)?.nombre || e);
  for (const p of d.proximos_dias || []) for (const e of p.ejercicios) if (e.ejercicio_id) m.set(e.ejercicio_id, e.ejercicio);
  for (const s of d.sesiones_recientes || []) for (const e of s.ejercicios) if (e.ejercicio_id) m.set(e.ejercicio_id, e.ejercicio);
  return [...m].sort((a, b) => a[1].localeCompare(b[1], 'es'));
}

function instruccionesHtml(lista) {
  if (!lista.length) return '<p class="pequeno suave">Todavía no hay instrucciones.</p>';
  return `<ul class="lista-simple panel-instrucciones">${lista.map(i => `<li><span>${esc(i.texto)}<br><small class="suave">${esc(ALCANCES[i.alcance] || '')}${i.alcance === 'fecha' && i.fecha ? `: ${esc(diaLargo(i.fecha))}` : ''}${i.ejercicio_id ? `, ${esc(indice.porId.get(i.ejercicio_id)?.nombre || i.ejercicio_id)}` : ''}${i.vigente ? '' : ', no vale hoy'}</small></span><button type="button" class="boton chico" data-quitar-instruccion="${esc(i.id)}">Quitar</button></li>`).join('')}</ul>`;
}

function sesionHtml(s) {
  const sentir = s.se_sintio ? `, se sintió ${SENTIR[s.se_sintio] || s.se_sintio}` : '';
  return `<details class="tarjeta panel-sesion"><summary><strong>${esc(diaLargo(s.fecha))}</strong> ${esc(s.titulo || s.foco_del_plan || '')}<small class="suave">${s.duracion_min ? ` ${s.duracion_min} min` : ''}${esc(sentir)}${s.saltados?.length ? `, saltó ${s.saltados.length}` : ''}</small></summary>
    <table class="panel-tabla"><thead><tr><th>Ejercicio</th><th>Pedido</th><th>Hecho (RIR)</th></tr></thead><tbody>
    ${s.ejercicios.map(e => `<tr><td>${esc(e.ejercicio)}</td><td>${e.pedido ? esc(pedidoTexto(e.pedido)) : e.fuera_del_plan ? '<span class="chip">Fuera del plan</span>' : ''}</td><td>${esc(e.series.map(serieTexto).join(', ')) || 'sin series'}</td></tr>`).join('')}
    </tbody></table>
    ${s.saltados?.length ? `<p class="pequeno">No hizo: ${esc(s.saltados.join(', '))}.</p>` : ''}
    ${s.comentario ? `<p class="pequeno">"${esc(s.comentario)}"</p>` : ''}</details>`;
}

function enlazarDetalle(ir, id, d) {
  const estado = E, cuentaInicial = nube.usuarioId();
  const turno = pedido, formulario = $('form-instruccion');
  const vigente = () => turno === pedido && cuentaInicial === nube.usuarioId() && E === estado && formulario.isConnected;
  const alcance = $('instruccion-alcance'), cajaFecha = $('instruccion-fecha-caja');
  alcance.onchange = () => { cajaFecha.hidden = alcance.value !== 'fecha'; };
  const salida = (texto, tipo = 'alerta') => { $('instruccion-salida').innerHTML = `<p class="aviso ${tipo}" role="${tipo === 'alerta' ? 'alert' : 'status'}">${esc(texto)}</p>`; };
  $('form-instruccion').onsubmit = async ev => {
    ev.preventDefault();
    const i = { alumno: id, texto: $('instruccion-texto').value.trim(), alcance: alcance.value, fecha: alcance.value === 'fecha' ? $('instruccion-fecha').value : null, ejercicio_id: $('instruccion-ejercicio').value || null };
    const error = validarInstruccion(i, { hoy: hoy(), indice });
    if (error) return salida(error);
    const boton = ev.submitter || formulario.querySelector('button[type=submit]');
    if (boton.disabled) return;
    boton.disabled = true;
    try {
      const r = await nube.dejarInstruccion(i);
      if (!vigente()) return;
      d.instrucciones = [{ ...r.instruccion, vigente: true }, ...(d.instrucciones || [])];
      E.mensaje = 'Instrucción guardada: su coach la lee desde ahora.'; mostrarMensaje();
      pintarDetalle(ir, id, d);
    } catch (e) { if (vigente()) salida(e?.message || 'No pude guardar la instrucción.'); }
    finally { if (boton.isConnected) boton.disabled = false; }
  };
  $('panel-cuerpo').querySelectorAll('[data-quitar-instruccion]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try {
      await nube.quitarInstruccion(b.dataset.quitarInstruccion);
      if (!vigente()) return;
      d.instrucciones = (d.instrucciones || []).filter(x => x.id !== b.dataset.quitarInstruccion);
      E.mensaje = 'Quitaste la instrucción.'; mostrarMensaje();
      pintarDetalle(ir, id, d);
    } catch (e) { b.disabled = false; if (vigente()) salida(e?.message || 'No pude quitarla.'); }
  });
  $('form-apodo')?.addEventListener('submit', async ev => {
    ev.preventDefault();
    const apodo = $('apodo-alumno').value.trim();
    try { await nube.apodarAlumno(id, apodo); if (!vigente()) return; d.alumno.nombre = apodo || d.alumno.nombre; E.mensaje = 'Guardado.'; mostrarMensaje(); pintarDetalle(ir, id, d); }
    catch (e) { if (!vigente()) return; E.mensaje = e?.message || 'No pude guardarlo.'; mostrarMensaje(); }
  });
}
