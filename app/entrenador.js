import { agenda, progreso } from './agenda-entrenador.js';
// Panel del entrenador (docs/57-entrenador.md): todos sus alumnos de un vistazo y la ficha de cada uno, con lo
// necesario para decidir (asistencia, esfuerzo, sensaciones, tendencias, notas, molestias y el plan) y las
// instrucciones que le deja a la IA de cada alumno. Los datos llegan de la función entrenador, de solo lectura.
import { E, esc, $, mostrarMensaje, indice, hoy } from './comun.js';
import * as nube from './nube.js';
import { icono } from './iconos.js';
import { ALCANCES, LARGO_INSTRUCCION, validarInstruccion, diaLargo } from '../nucleo/panel-entrenador.js';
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
  if (extra.alumno) return detalle(ir, extra.alumno);
  return lista(ir);
}

function cargarEstilos() {
  if ($('estilos-entrenador')) return;
  const l = document.createElement('link');
  l.id = 'estilos-entrenador'; l.rel = 'stylesheet'; l.href = new URL('./entrenador.css', import.meta.url).href;
  document.head.append(l);
}
const volverHtml = texto => `<button type="button" class="mas-volver panel-volver" id="panel-volver" data-atras>${icono('flecha')}<span>${esc(texto)}</span></button>`;

// ── Lista de alumnos ───────────────────────────────────────────────────────

async function lista(ir) {
  const raiz = $('app'), mio = ++pedido, cuentaInicial = nube.usuarioId();
  const vigente = () => mio === pedido && cuentaInicial === nube.usuarioId() && $('panel-cuerpo');
  raiz.innerHTML = `<div class="panel-entrenador">${volverHtml('Perfil')}<h1>Tus alumnos</h1><div id="panel-cuerpo"><p class="pequeno suave">Cargando…</p></div></div>`;
  $('panel-volver').onclick = () => ir('mas', { panel: 'entrenador' });
  let d;
  try { d = await nube.panelEntrenador(); }
  catch (e) { if (!vigente()) return; $('panel-cuerpo').innerHTML = errorHtml(e); $('panel-reintentar')?.addEventListener('click', () => lista(ir)); return; }
  if (!vigente()) return;
  const alumnos = d.alumnos || [];
  if (!alumnos.length) {
    $('panel-cuerpo').innerHTML = '<p class="aviso neutro">Todavía no tienes alumnos. En Perfil, Entrenador, crea un código y dáselo a tu alumno.</p>';
    return;
  }
  const cuenta = k => alumnos.filter(a => a.estado === k).length;
  $('panel-cuerpo').innerHTML = `<p class="pequeno suave panel-total">${alumnos.length} alumno${alumnos.length === 1 ? '' : 's'}${cuenta('urgente') ? `, ${cuenta('urgente')} urgente${cuenta('urgente') === 1 ? '' : 's'}` : ''}${cuenta('atento') ? `, ${cuenta('atento')} por revisar` : ''}. Hoy es ${esc(diaLargo(d.hoy || hoy()))}.</p>
    <div class="panel-alumnos">${alumnos.map(filaAlumno).join('')}</div>`;
  $('panel-cuerpo').querySelectorAll('[data-alumno]').forEach(b => b.onclick = () => ir('entrenador', { alumno: b.dataset.alumno }));
}

function filaAlumno(a) {
  if (a.error) return `<button type="button" class="tarjeta panel-alumno" data-alumno="${esc(a.id)}"><span class="panel-alumno-cabeza"><strong>${esc(a.nombre)}</strong></span><span class="pequeno">${esc(a.error)}</span></button>`;
  const as = a.asistencia_14_dias || {};
  return `<button type="button" class="tarjeta panel-alumno estado-borde-${(ESTADO[a.estado] || ESTADO.bien)[1]}" data-alumno="${esc(a.id)}">
    <span class="panel-alumno-cabeza"><strong>${esc(a.nombre)}${a.yo ? ' <span class="chip">Tú</span>' : ''}</strong>${chipEstado(a.estado)}</span>
    <span class="panel-cifras">
      <span><small>2 semanas</small><b>${as.planificadas ? `${as.hechas} de ${as.planificadas}` : `${as.sesiones ?? 0} ses.`}</b></span>
      <span><small>Esta semana</small><b>${a.semana_actual?.planificadas ? `${a.semana_actual.hechas} de ${a.semana_actual.planificadas}` : 'sin plan'}</b></span>
      <span><small>Última</small><b>${a.ultima_sesion ? hace(a.ultima_sesion.hace_dias) : 'nunca'}</b></span>
    </span>
    ${a.alertas?.length ? `<span class="panel-alertas">${a.alertas.slice(0, 3).map(x => `<span class="panel-alerta ${x.nivel}">${esc(x.texto)}</span>`).join('')}${a.alertas.length > 3 ? `<span class="pequeno suave">y ${a.alertas.length - 3} más</span>` : ''}</span>` : '<span class="pequeno suave">Nada que revisar.</span>'}
    ${a.instrucciones_activas ? `<span class="pequeno suave">${a.instrucciones_activas} instrucción${a.instrucciones_activas === 1 ? '' : 'es'} para su coach</span>` : ''}
    ${icono('flecha', 'icono panel-flecha')}
  </button>`;
}

const errorHtml = e => `<p class="aviso alerta" role="alert">${esc(e?.status === 403 ? 'Ya no tienes acceso a este alumno.' : e?.message || 'No pude abrir el panel.')}</p><div class="fila-botones"><button type="button" class="boton" id="panel-reintentar">Reintentar</button></div>`;

// ── Ficha de un alumno ─────────────────────────────────────────────────────

async function detalle(ir, id) {
  const raiz = $('app'), mio = ++pedido, cuentaInicial = nube.usuarioId();
  const vigente = () => mio === pedido && cuentaInicial === nube.usuarioId() && $('panel-cuerpo');
  raiz.innerHTML = `<div class="panel-entrenador">${volverHtml('Alumnos')}<div id="panel-cuerpo"><h1>Alumno</h1><p class="pequeno suave">Cargando…</p></div></div>`;
  $('panel-volver').onclick = () => ir('entrenador');
  let d;
  try { d = await nube.panelEntrenador(id); }
  catch (e) { if (!vigente()) return; $('panel-cuerpo').innerHTML = `<h1>Alumno</h1>${errorHtml(e)}`; $('panel-reintentar')?.addEventListener('click', () => detalle(ir, id)); return; }
  if (!vigente()) return;
  if (d?.alumno?.id !== id) {
    $('panel-cuerpo').textContent = 'La ficha no corresponde al alumno seleccionado. Vuelve a la lista.';
    return;
  }
  pintarDetalle(ir, id, d);
}

function pintarDetalle(ir, id, d) {
  const as = d.asistencia_14_dias || {}, es = d.esfuerzo || {};
  const ejercicios = ejerciciosDe(d);
  const pendientes = (d.proximos_dias || []).filter(dia => !dia.realizada);
  $('panel-cuerpo').innerHTML = `
    <header class="panel-ficha-cabeza"><h1>${esc(d.alumno.nombre)}</h1>${chipEstado(d.estado)}</header>
    <p class="pequeno suave">${[d.objetivo ? `Objetivo: ${esc(d.objetivo)}` : null, d.plan ? `Bloque del ${esc(diaLargo(d.plan.inicio))} al ${esc(diaLargo(d.plan.fin))}` : 'Sin plan activo', d.alumno.desde ? `Tu alumno desde el ${esc(diaLargo(new Date(d.alumno.desde).toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' })))}` : null].filter(Boolean).join('. ')}.</p>

    <section class="agenda" id="agenda-alumno"></section>
    <section class="panel-seccion" id="grafico-alumno"></section>
    <div class="cifras-resumen panel-cifras-grandes">
      <div class="cifra"><small>Asistencia, 2 semanas</small><strong>${as.porcentaje != null ? `${as.porcentaje}%` : 'Sin datos'}</strong><small>${as.planificadas ? `${as.hechas} de ${as.planificadas} sesiones` : `${as.sesiones ?? 0} sesiones`}</small></div>
      <div class="cifra"><small>Esta semana</small><strong>${d.semana_actual?.hechas ?? 0}${d.semana_actual?.planificadas ? ` de ${d.semana_actual.planificadas}` : ''}</strong><small>hechas de las que tocaban</small></div>
      <div class="cifra"><small>Esfuerzo, 2 semanas</small><strong>${es.rpe_promedio != null ? `RPE ${kg(es.rpe_promedio)}` : 'Sin datos'}</strong><small>${es.series_trabajo ?? 0} series${es.al_fallo_sin_pedirlo ? `, ${es.al_fallo_sin_pedirlo} al fallo sin pedirlo` : ''}</small></div>
      <div class="cifra"><small>Última sesión</small><strong>${d.ultima_sesion ? hace(d.ultima_sesion.hace_dias) : 'nunca'}</strong><small>${d.proxima_sesion ? `Próxima: ${esc(diaLargo(d.proxima_sesion.fecha))}` : 'Sin próxima sesión'}</small></div>
    </div>

    ${d.alertas?.length ? `<section class="panel-seccion"><h2>Para revisar</h2>${d.alertas.map(x => `<p class="aviso ${x.nivel === 'urgente' ? 'alerta' : 'ojo'}">${esc(x.texto)}</p>`).join('')}</section>` : '<p class="aviso bien">Nada que revisar: viene bien.</p>'}

    <section class="tarjeta panel-seccion" id="panel-instrucciones">
      <h2>Instrucciones para su coach</h2>
      <p class="pequeno">Lo que escribas aquí lo lee la IA de ${esc(d.alumno.yo ? 'tu' : 'su')} app en cada conversación y en cada nota de la sesión. Cuando aplique una, le dirá que fue sugerencia de su entrenador. ${d.alumno.yo ? '' : 'Tu alumno ve estas instrucciones en su perfil.'}</p>
      ${instruccionesHtml(d.instrucciones || [])}
      <form id="form-instruccion" class="panel-form">
        <label class="pequeno" for="instruccion-texto">Nueva instrucción</label>
        <textarea id="instruccion-texto" rows="3" maxlength="${LARGO_INSTRUCCION}" placeholder="Si le cuesta mucho la sentadilla, que baje el peso un 10% y priorice la técnica."></textarea>
        <div class="panel-form-fila">
          <label class="pequeno">Vale <select id="instruccion-alcance">${Object.entries(ALCANCES).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>
          <label class="pequeno" id="instruccion-fecha-caja" hidden>Día <input type="date" id="instruccion-fecha" min="${hoy()}"></label>
          <label class="pequeno">Ejercicio <select id="instruccion-ejercicio"><option value="">Cualquiera</option>${ejercicios.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>
        </div>
        <div class="fila-botones"><button type="submit" class="boton primario">Dejar instrucción</button></div>
        <div id="instruccion-salida" role="status"></div>
      </form>
    </section>

    <details class="panel-seccion"><summary>Sesiones recientes</summary>${(d.sesiones_recientes || []).map(sesionHtml).join('') || '<p class="pequeno suave">Sin sesiones en las últimas semanas.</p>'}</details>

    ${d.tendencias?.length ? `<section class="tarjeta panel-seccion"><h2>Tendencia de sus ejercicios principales</h2><ul class="lista-simple">${d.tendencias.map(t => `<li><span>${esc(t.ejercicio)}<br><small class="suave">${t.ultimo_maximo_estimado_kg ? `Máximo estimado ${kg(t.ultimo_maximo_estimado_kg)} kg` : ''}${t.ultima_vez ? `, ${esc(diaLargo(t.ultima_vez))}` : ''}</small></span>${t.tendencia === 'sube' ? `<span class="chip subir">Sube ${kg(t.kg_por_semana)} kg/sem</span>` : t.tendencia === 'baja' ? `<span class="chip bajar">Baja ${kg(Math.abs(t.kg_por_semana))} kg/sem</span>` : `<span class="chip">${esc(t.tendencia)}</span>`}</li>`).join('')}</ul></section>` : ''}

    ${d.volumen_semana?.filas?.length ? `<section class="tarjeta panel-seccion"><h2>Series de esta semana por músculo</h2><ul class="panel-barras">${d.volumen_semana.filas.map(f => `<li><span>${esc(NOMBRE_ZONA[f.musculo] || f.musculo)}</span><span class="panel-barra" role="img" aria-label="${f.hechas} de ${f.planeadas} series"><i style="width:${Math.round((f.avance || 0) * 100)}%"></i></span><small>${kg(f.hechas)} de ${kg(f.planeadas)}</small></li>`).join('')}</ul></section>` : ''}

    ${d.notas?.length || d.comentarios?.length ? `<section class="tarjeta panel-seccion"><h2>Lo que contó al entrenar</h2><ul class="lista-simple">${(d.notas || []).map(n => `<li><span><strong>${esc(n.ejercicio)}</strong>${n.marcas?.length ? `: ${esc(n.marcas.join(', '))}` : ''}${n.nota ? `<br>"${esc(n.nota)}"` : ''}</span><small class="suave">${esc(diaLargo(n.fecha))}</small></li>`).join('')}${(d.comentarios || []).map(c => `<li><span>${c.sesion ? `<strong>${esc(c.sesion)}</strong><br>` : ''}"${esc(c.comentario)}"</span><small class="suave">${esc(diaLargo(c.fecha))}</small></li>`).join('')}</ul></section>` : ''}

    ${d.checkins?.length ? `<section class="tarjeta panel-seccion"><h2>Check-ins semanales</h2><ul class="lista-simple">${d.checkins.map(c => `<li><span>${[c.semana != null ? `Semana: ${c.semana} de 5` : null, c.energia != null ? `energía ${c.energia} de 5` : null, c.estres != null ? `estrés ${c.estres} de 5` : null, SUENO[c.sueno]].filter(Boolean).join(', ')}${c.faltas_por?.length ? `<br><small class="suave">Faltó por: ${esc(c.faltas_por.join(', '))}</small>` : ''}</span></li>`).join('')}</ul></section>` : ''}

    ${d.molestias?.length ? `<section class="tarjeta panel-seccion"><h2>Molestias y lesiones</h2><ul class="lista-simple">${d.molestias.map(m => `<li><span>${esc(NOMBRE_ZONA[m.zona] || m.zona)}</span><small class="suave">${esc(m.tipo)}${m.intensidad != null ? `, ${m.intensidad}/10` : ''}</small></li>`).join('')}</ul></section>` : ''}

    ${pendientes.length ? `<section class="panel-seccion"><h2>Lo que viene en su plan</h2>${pendientes.map(p => `<details class="tarjeta panel-dia"><summary><strong>${esc(diaLargo(p.fecha))}</strong> ${esc(p.foco || '')}</summary><ul class="lista-simple">${p.ejercicios.map(e => `<li><span>${esc(e.ejercicio)}</span><small class="suave">${esc(pedidoTexto(e))}</small></li>`).join('')}</ul></details>`).join('')}</section>` : ''}

    ${d.alumno.yo ? '' : `<section class="tarjeta panel-seccion"><h2>Cómo lo llamas</h2><form id="form-apodo" class="fila-chat"><input type="text" id="apodo-alumno" maxlength="40" value="${esc(d.alumno.nombre)}" aria-label="Nombre del alumno en tu panel"><button type="submit" class="boton">Guardar</button></form><p class="pequeno suave">Solo tú ves este nombre.</p></section>`}
  `;
  agenda($('agenda-alumno'), [{ d, nombre: d.alumno.nombre }], esc, pedidoTexto, null, hoy());
  progreso(d.sesiones_recientes || [], $('grafico-alumno'), esc);
  enlazarDetalle(ir, id, d);
}

/** Los ejercicios que puede nombrar una instrucción: los de su plan que vienen y los de sus sesiones recientes. */
function ejerciciosDe(d) {
  const m = new Map();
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
