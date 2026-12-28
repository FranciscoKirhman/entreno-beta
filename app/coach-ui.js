// Vista Coach: el chat con la IA (las reglas de Entreno son una de sus herramientas, en el servidor). Nada cambia el
// plan sin que la persona lo confirme con un botón: el coach muestra cómo queda la sesión de hoy o la semana y
// pregunta; después ofrece ir a verlo. Las ideas de mensajes las propone la IA. Las notas de cada sesión y la revisión
// de cada semana (nucleo/revision-semanal.js) se mandan solas al coach y quedan a la vista en el chat.
// Arriba, si hay sesiones pasadas sin registro, pregunta si se hicieron (nucleo/sin-registro.js): "La hice", "No la
// hice" (alternativas con la semana a la vista antes de aceptar) o "Revisar después" (vuelve a preguntar mañana).
// Se ve como Mensajes (docs/36-coach-estilo-apple.md, app/coach.css): cabecera con la cara del coach, saludo con lo de
// hoy, campo redondo con ＋ (herramientas, app/herramientas-coach.js) y lo escrito sin señal queda en espera.
import { pausaActual } from './esta-semana.js';
import { propuestaChatHtml, confirmarCambioChat } from './propuesta-chat.js';
import { E, R, guardar, esc, $, ctxNucleo, cambiarPlan, hoy, avisar, IMAGENES, indice, recordarReemplazo, subirRespuestas } from './comun.js';
import { aplicarOpcion } from '../nucleo/coach.js';
import * as nube from './nube.js';
import { abrirEntrar } from './cuenta-ui.js';
import { sesionesPorRevisar, diaCorto } from '../nucleo/sin-registro.js';
import { sesionDe, sumarDias, diaSemana } from '../nucleo/agenda.js';
import { semanasCerradas } from '../nucleo/sesion-elegida.js';
import { sePuedeRecuperar } from './cambios-ui.js';
import { calendarioAsistencia } from '../nucleo/calendario-asistencia.js';
import { datoCambiado } from './datos-nube.js';
import { lista } from './musculos.js';
import { borradorNuevo } from '../nucleo/dia-pasado.js';
import { icono } from './iconos.js';
import { semanaPorRevisar, mensajeRevision } from '../nucleo/revision-semanal.js';
import { nombreAsistente, imagenAsistente, asistenteActual, elegirAsistente } from './cuestionario.js';
import { abrirHerramientas } from './herramientas-coach.js';
import { abrirHoja } from './hoja.js';
import { minutosDe } from './ritmo.js';
import { msActivos } from '../nucleo/duracion-sesion.js';
import { senalesSobrecarga, propuestaSobrecarga } from '../nucleo/sobrecarga.js';
import { semanaAMedias } from '../nucleo/semana-a-medias.js';
import { ofertaDeTiempo } from '../nucleo/tiempo-sesion.js';
import { esAsistido } from '../nucleo/catalogo.js';
import { historiasDeHoy, idHistoria } from '../nucleo/historias.js';
import { resumenSesionEnCurso } from '../nucleo/sesion-en-curso.js';
import { sesionEnCurso } from './pantalla.js';
import { fechaSesionActiva } from '../nucleo/sesion-activa.js';
import { ejerciciosMencionados } from '../nucleo/ejercicios-mencionados.js';
import { miniatura } from './imagenes.js';
import { sinGuiones } from '../nucleo/sin-guiones.js';
import { etiquetarMensaje, historialParaTema, temasDe } from '../nucleo/tema-chat.js';
import { prepararDictado, dictadoDisponible } from './dictado.js';
import { paraIADictado } from '../nucleo/dictado.js';
import { esDelDia } from '../nucleo/dia-aparte.js';
// Propuestas recién aceptadas: la próxima vez que se pintan, su visto se dibuja (una sola vez).
const aplicadasRecien = new WeakSet();
// La respuesta que acaba de llegar aparece subiendo un poco y aclarándose, una sola vez (coach.css, .llega).
const llegadasRecien = new WeakSet();

const borradores = new WeakMap(), decisiones = new WeakSet();
let consultaActual = null, limpiarRedaccion = () => {}, irActual = null, estadoChatTexto = null, pidiendoIdeas = null;
// Lo que pone lo nuevo del chat en la pantalla viva (vistaCoach) y la pantalla a la que pertenece.
let refrescarLista = null, vistaViva = null, revisarAbajoActual = null, dictarAhora = () => {};
function borradorChat() {
  if (!borradores.has(E)) borradores.set(E, { texto: E.borradorChat || '', archivo: null, lectura: 0, leyendo: false });
  return borradores.get(E);
}
// Una consulta que se cortó (la app pasó a segundo plano, se cayó la red o el servidor tardó) no se pierde: el
// servidor la termina y guarda la respuesta con el id de la consulta; aquí se pide cada pocos segundos.
const RECUPERAR_MS = 4 * 60_000, CADA_MS = 4000;
const recuperando = new Set();
function recuperarConsultaInterrumpida() {
  let cambio = false;
  for (const m of E.chat) if (m.pendiente && !(consultaActual?.estado === E && consultaActual.usuario === nube.usuarioId() && consultaActual.mensaje === m)) {
    if (m.consulta && Date.now() - (m.desde || 0) < RECUPERAR_MS && nube.conectado()) { esperarRespuesta(m); continue; }
    delete m.pendiente;
    m.texto = m.consulta ? 'No me llegó la respuesta de esta consulta. Puedes reintentarla: si ya estaba lista, no se vuelve a cobrar.' : 'La consulta se interrumpió. Revisa si llegó una propuesta antes de volver a enviarla.';
    m.opciones = m.consulta ? [{ etiqueta: 'Reintentar', accion: { tipo: 'reintentar', consulta: m.consulta } }] : [{ etiqueta: 'Revisar propuestas en Perfil', accion: { tipo: 'ir', vista: 'mas' } }];
    cambio = true;
  }
  if (cambio) guardar();
}

/** Pide la respuesta guardada de una consulta cortada hasta que llega o se acaba el plazo. */
async function esperarRespuesta(pendiente) {
  if (recuperando.has(pendiente.consulta)) return;
  recuperando.add(pendiente.consulta);
  const estado = E, usuario = nube.usuarioId(), vigente = () => E === estado && nube.usuarioId() === usuario && E.chat.includes(pendiente);
  pendiente.texto = 'Sigue pensando…';
  let desconocida = 0;
  try {
    while (vigente() && Date.now() - (pendiente.desde || 0) < RECUPERAR_MS) {
      await new Promise(r => setTimeout(r, CADA_MS));
      if (!vigente()) return;
      let r;
      try { r = await nube.respuestaChat(pendiente.consulta); } catch { continue; } // sin red: se sigue intentando
      if (!vigente()) return;
      if (r.estado === 'lista' && r.respuesta) { aplicarRespuesta(pendiente, r.respuesta); return; }
      // Nunca llegó al servidor: sin conexión vuelve a la cola; con conexión, después de unos intentos, se ofrece reintentar.
      if (r.estado === 'desconocida' && ++desconocida >= 3) break;
    }
    if (!vigente()) return;
    const persona = E.chat.find(m => m.rol === 'persona' && m.consulta === pendiente.consulta);
    E.chat = E.chat.filter(m => m !== pendiente);
    if (persona && (persona.tipo || sinSenal())) { persona.porEnviar = true; pausarCola(); }
    else E.chat.push({ rol: 'coach', app: true, texto: 'No me llegó la respuesta de esta consulta. Puedes reintentarla: si ya estaba lista, no se vuelve a cobrar.', opciones: [{ etiqueta: 'Reintentar', accion: { tipo: 'reintentar', consulta: pendiente.consulta } }] });
    guardar(); avisoChat(); pintarChat();
  } finally { recuperando.delete(pendiente.consulta); }
}

/** Pone la respuesta del servidor en el lugar de "Pensando…" (al llegar directo o al recuperarla). */
function aplicarRespuesta(pendiente, ia) {
  const persona = E.chat.find(m => m.rol === 'persona' && m.consulta === pendiente.consulta);
  const i = E.chat.indexOf(pendiente);
  const mensaje = { rol: 'coach', t: Date.now(), ...(persona?.ejercicio_ids ? { ejercicio_ids: persona.ejercicio_ids } : {}), texto: ia.texto || 'Listo.', propuesta: ia.propuesta || null, opciones: ia.propuesta ? confirmarIA(ia.propuesta.id) : ia.opciones || null, sugerencias: ia.sugerencias || null, enlace: ia.enlace || null, ...(persona?.sesionId ? { sesionId: persona.sesionId } : {}) };
  if (i >= 0) E.chat.splice(i, 1, mensaje); else E.chat.push(mensaje);
  llegadasRecien.add(mensaje);
  if (!$('vista-coach')?.isConnected) { E.chatSinLeer = true; marcarNovedadCoach(); }
  guardar(); avisoChat(); pintarChat();
  procesarColaCoach();
}

/** Lo que respondiste en "¿Cómo se sintió?" al guardar (E.sensaciones): con dos de las últimas tres sesiones brutales,
 *  el Coach propone bajar la carga de hoy; con dos muy fáciles, pide anotar el esfuerzo para que el plan sepa subir. */
function sensacionHtml() {
  const ultimas = [...E.sesiones].filter(s => !s.origen && E.sensaciones?.[s.id]).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 3);
  const n = t => ultimas.filter(s => E.sensaciones[s.id] === t).length;
  if (ultimas.length < 2) return '';
  if (n('brutal') >= 2) return `<section class="tarjeta aviso-sensacion"><h3>Tus últimas sesiones se sintieron brutales</h3>
    <p class="pequeno">Si se repite, conviene bajar un poco la carga o las series de hoy y dormir bien. Te muestro cómo quedaría antes de cambiar algo.</p>
    </section>`;
  if (n('facil') >= 2) return `<section class="tarjeta aviso-sensacion"><h3>Tus últimas sesiones se sintieron muy fáciles</h3>
    <p class="pequeno">El plan sube el peso cuando completas el rango con la reserva que pide. Anota el esfuerzo (RPE o RIR) de cada serie: así sabe cuándo subir antes.</p></section>`;
  return '';
}

export function vistaCoach(ir, mensajeInicial) {
  recuperarConsultaInterrumpida();
  const borrador = borradorChat(), estadoVista = E, usuarioVista = nube.usuarioId();
  const editorAnterior = $('mensaje');
  const redaccionActiva = Boolean(editorAnterior && document.activeElement === editorAnterior && !mensajeInicial?.enfocarAlternativas);
  const seleccion = redaccionActiva ? [editorAnterior.selectionStart, editorAnterior.selectionEnd] : null;
  limpiarRedaccion();
  if (E.plan?.bloqueado) avisar('Revisa las indicaciones de tu perfil antes de armar un plan.');
  // Desde el menú ⋯ de un ejercicio llega {ejercicio, nombre}: preguntas sobre ese ejercicio y el texto empezado.
  const sobre = mensajeInicial && typeof mensajeInicial === 'object' && mensajeInicial.ejercicio ? mensajeInicial : null;
  const revisar = Boolean(mensajeInicial?.revisar); // desde el aviso de Hoy
  // Desde Tu plan: {plan: 'afinar' | 'explicar'} abre una conversación de planificación con la IA.
  const desdePlan = mensajeInicial && typeof mensajeInicial === 'object' && mensajeInicial.plan;
  if (desdePlan) E.chatModo = 'plan';
  // La sesión que sigue abierta (pasada la medianoche) no se pregunta: la barra de abajo la muestra en curso.
  const abierta = () => (sesionEnCurso() ? fechaSesionActiva(E, hoy()) : null);
  const leerPorRevisar = () => sesionesPorRevisar(E.plan, E.sesiones, { hoy: hoy(), marcas: E.marcasPlan || {}, despues: E.revisarDespues || {} }).filter(x => x.fecha !== abierta());
  let porRevisar = leerPorRevisar();
  const listaHtml = () => `${E.chat.map(burbuja).join('')}${E.chat.some(m => m.pendiente) ? '' : revisionHtml(porRevisar.filter(x => !abiertaEnChat(x.fecha)))}`;
  irActual = ir;
  if (E.chatSinLeer) { delete E.chatSinLeer; guardar(); marcarNovedadCoach(); }
  const quien = nombreAsistente(), adjunto = borrador.archivo || borrador.leyendo;
  $('app').innerHTML = `<div id="vista-coach" style="--coach-mini:url('${srcPose('explica')}')">
    ${cabeceraHtml()}
    ${E.chatModo === 'plan' ? `<div class="modo-plan"><span>${icono('calendario', 'icono icono-chico')} ${desdePlan === 'explicar' ? 'Tu plan explicado' : 'Afinando tu plan'}</span><button type="button" class="enlace" id="salir-modo-plan">Volver al chat</button></div>` : ''}
    ${sensacionHtml()}
    ${E.chat.length ? '' : holaHtml()}
    <div class="chat" id="chat" aria-live="polite">${listaHtml()}</div>
    <section id="permisos-chat" class="tarjeta" hidden></section>
    <button type="button" class="coach-abajo" id="coach-abajo" aria-label="Ir a lo último" hidden>${icono('flecha', 'icono icono-abajo')}</button>
    <div id="coach-redaccion">
      <div id="ideas-ia" class="coach-ideas" role="group" aria-label="Ideas del coach">${ideasHtml(sobre)}</div>
      <form id="form-chat" class="coach-campo">
        <button type="button" class="coach-plus" id="coach-herramientas" aria-label="Herramientas" aria-haspopup="dialog">${icono('mas')}</button>
        <div class="coach-entrada">
          <span class="adjunto-pildora" id="adjunto-pildora" ${adjunto ? '' : 'hidden'}>${icono('libro', 'icono icono-chico')}<span id="archivo-chat-nombre" role="status">${borrador.leyendo ? 'Leyendo el archivo…' : esc(borrador.archivo?.nombre || '')}</span><button type="button" id="quitar-archivo" aria-label="Quitar archivo">${icono('cerrar', 'icono icono-chico')}</button></span>
          <span class="adjunto-pildora tema-pildora" id="tema-pildora" hidden>${icono('pesa', 'icono icono-chico')}<span id="tema-nombre" role="status"></span><button type="button" id="quitar-tema" aria-label="Quitar el ejercicio: va como pregunta general">${icono('cerrar', 'icono icono-chico')}</button></span>
          <div class="dictado" id="dictado" hidden role="group" aria-label="Dictado"><span class="dictado-punto" aria-hidden="true"></span><span class="dictado-barras" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="dictado-tiempo" data-dictado-tiempo>0:00 de 2:00</span><p class="dictado-parcial" data-dictado-parcial aria-live="polite"></p><div class="dictado-botones"><button type="button" class="enlace" data-dictado-cancelar>Cancelar</button><button type="button" class="boton secundario" data-dictado-pausa>Pausa</button><button type="button" class="boton" data-dictado-listo>Listo</button></div></div>
          <div class="fila-entrada"><textarea id="mensaje" rows="1" maxlength="30000" placeholder="${iaSinCuenta() ? 'Entra a tu cuenta para conversar' : `Escríbele a ${esc(quien)}`}" aria-label="Mensaje"></textarea><button type="button" class="coach-mic" id="coach-mic" aria-label="Dictar: lo que digas se escribe aquí">${icono('microfono')}</button><button type="submit" class="coach-enviar" id="enviar-chat" aria-label="Enviar">${icono('enviar')}</button></div>
        </div>
      </form>
      <input id="archivo-chat" type="file" accept=".csv,.txt,text/csv,text/plain" hidden>
      <div id="estado-chat" class="coach-estado" role="status">${estadoChatTexto || ''}</div>
    </div>
  </div>`;
  $('perfil-chat')?.addEventListener('click', () => ir('perfil'));
  $('entrar-chat')?.addEventListener('click', () => abrirEntrar(ir));
  // El visor se carga al tocar el anillo: app/historias.js usa app/resumen.js, que importa este archivo.
  $('coach-historia')?.addEventListener('click', ev => { const b = ev.currentTarget; import('./historias.js').then(m => m.abrirPrimera({ volver: b, alCerrar: () => { if (vigente()) vistaCoach(ir, { respuesta: true }); } })); });
  revisarEstadoChat(ir);
  pedirIdeas(sobre);
  const vigente = () => E === estadoVista && nube.usuarioId() === usuarioVista && $('vista-coach')?.isConnected;
  $('mensaje').value = borrador.texto;
  crecer($('mensaje'));
  // La flecha se enciende cuando hay algo que mandar (texto o archivo), como en Mensajes.
  const flecha = () => { const b = $('enviar-chat'); if (b) b.disabled = !$('mensaje').value.trim() && !borrador.archivo; };
  // El archivo adjunto se ve como una píldora dentro del campo, con su ✕.
  const pintarAdjunto = () => {
    $('adjunto-pildora').hidden = !(borrador.archivo || borrador.leyendo);
    $('archivo-chat-nombre').textContent = borrador.leyendo ? 'Leyendo el archivo…' : borrador.archivo?.nombre || '';
    flecha();
  };
  // "Sobre: Face pull ×": de qué ejercicio va a hablar lo que se escribe (nucleo/tema-chat.js), para verlo y quitarlo
  // antes de mandar. Sin chip, la pregunta es general.
  const pintarTema = () => {
    const t = $('mensaje').value.trim(), pildora = $('tema-pildora');
    if (!t) borrador.sinTema = false;
    const anterior = [...E.chat].reverse().find(m => m.rol === 'persona' && !m.app);
    const ids = t ? etiquetarMensaje(t, { anterior, indice, quitado: Boolean(borrador.sinTema) }) : [];
    pildora.hidden = !ids.length;
    $('tema-nombre').textContent = ids.length ? `Sobre: ${ids.map(id => indice.porId.get(id)?.nombre || id).join(' y ')}` : '';
  };
  $('quitar-tema').onclick = () => { borrador.sinTema = true; pintarTema(); $('mensaje').focus(); };
  // Micrófono: lo dicho se escribe en la caja mientras se habla (app/dictado.js), con pausa, y queda para corregir.
  // Sin dictado en el navegador, el micrófono del teclado escribe igual en la caja.
  const dictado = prepararDictado({ campo: $('mensaje'), barra: $('dictado'), avisar: t => avisar(t, 'ojo'),
    alCambiar: t => { borrador.porVoz = Boolean(t.trim()); }, alTerminar: () => { delete $('form-chat').dataset.dictando; } });
  dictarAhora = ({ otro = false } = {}) => {
    if (!vigente()) return;
    borrador.otroAudio = otro;
    if (dictado.activo()) return;
    $('form-chat').dataset.dictando = '1';
    if (!dictadoDisponible() || !dictado.empezar()) {
      delete $('form-chat').dataset.dictando;
      $('mensaje').focus();
      avisar('Para dictar, toca el micrófono del teclado: lo que digas se escribe en la caja.');
    }
  };
  $('coach-mic').onclick = () => dictarAhora();
  flecha(); pintarTema();
  $('mensaje').oninput = ev => { crecer(ev.target); flecha(); pintarTema(); if (!vigente()) return; borrador.texto = ev.target.value; E.borradorChat = borrador.texto; guardar(); };
  $('quitar-archivo').onclick = () => {
    if (!vigente()) return;
    borrador.lectura++; borrador.leyendo = false; borrador.archivo = null;
    $('archivo-chat').value = ''; pintarAdjunto();
  };
  $('archivo-chat').onchange = async ev => {
    const f = ev.target.files[0]; if (!f) return;
    const lectura = ++borrador.lectura;
    borrador.leyendo = false;
    if (f.size > 200000 || !/\.(csv|txt)$/i.test(f.name)) { avisar('Elige un archivo CSV o TXT de hasta 200 KB.'); ev.target.value = ''; pintarAdjunto(); return; }
    borrador.leyendo = true; pintarAdjunto();
    try {
      const texto = await f.text();
      if (E !== estadoVista || nube.usuarioId() !== usuarioVista || lectura !== borrador.lectura) return;
      borrador.archivo = { tipo: /\.csv$/i.test(f.name) ? 'csv' : 'txt', texto, nombre: f.name };
    } catch {
      if (E === estadoVista && nube.usuarioId() === usuarioVista && lectura === borrador.lectura) avisar('No pude leer ese archivo. Elige otro o vuelve a intentarlo.');
    } finally {
      if (lectura === borrador.lectura) borrador.leyendo = false;
      if (vigente() && lectura === borrador.lectura) pintarAdjunto();
    }
  };
  const chat = $('chat');
  prepararRedaccion();
  // Al mandar con el dictado abierto, primero se cierra: así nada de lo que siga diciendo vuelve a la caja vacía.
  const alEnviar = () => { if (dictado.activo()) dictado.cerrar(); const t = $('mensaje').value.trim(); if (borrador.leyendo) return avisar('Espera a que termine de leer el archivo.'); if (t || borrador.archivo) return enviar(t || 'Quiero importar este archivo.', ir, borrador.archivo); };
  $('form-chat').onsubmit = ev => { ev.preventDefault(); return alEnviar(); };
  // Como en Mensajes: tocar la flecha no cierra el teclado. En el iPhone ese toque le quita el foco al campo antes del
  // click: el teclado se cerraba y la pantalla cambiaba de zona de desplazamiento justo al enviar.
  $('enviar-chat').addEventListener('touchend', ev => {
    const b = ev.currentTarget, t = ev.changedTouches?.[0], r = b.getBoundingClientRect();
    if (b.disabled || document.activeElement !== $('mensaje') || !t || t.clientX < r.left - 10 || t.clientX > r.right + 10 || t.clientY < r.top - 10 || t.clientY > r.bottom + 10) return;
    ev.preventDefault();
    alEnviar();
  });
  $('vista-coach').addEventListener('click', ev => { const b = ev.target.closest('.sugerencia'); if (b) enviar(b.textContent, ir); });
  // ＋: herramientas a un toque. Las de hoy cambian el plan con las reglas del teléfono (sin señal) y dejan una línea
  // con Deshacer; las del plan abren el chat encaminado; Importar y Pegar usan este mismo campo.
  $('coach-herramientas').onclick = ev => abrirHerramientas({
    ir, volver: ev.currentTarget,
    alCambiar: r => { if (!vigente()) return; E.mensaje = null; lineaCambio(r.texto); guardar(); actualizarChat(ir, { respuesta: true, seguir: true }); },
    alDolor: nube.conectado() && navigator.onLine !== false ? texto => enviar(texto, ir) : null, // sin señal, las reglas
    // Sin cuenta la IA no responde: explicar abre el plan explicado y afinar, los ajustes del plan (informe del usuario nuevo).
    planChat: modo => (iaSinCuenta() ? (modo === 'explicar' ? ir('plan') : ir('miplan', { panel: 'ajustes' })) : vistaCoach(ir, { plan: modo })),
    adjuntar: () => $('archivo-chat').click(),
    pegarPlan: () => { const m = $('mensaje'); m.placeholder = 'Pega aquí tu plan y envíalo'; m.focus(); },
  });
  $('coach-menu').onclick = ev => menuCoach(ir, ev.currentTarget);
  $('vista-coach').addEventListener('click', ev => {
    // Bajo la respuesta a un audio: mandar otro (cambia solo lo que se diga) o escribir.
    if (ev.target.closest('[data-voz-otro]')) return dictarAhora({ otro: true });
    if (ev.target.closest('[data-voz-escribir]')) { borrador.otroAudio = true; return $('mensaje').focus(); }
    const b = ev.target.closest('[data-coach-ir]');
    if (b) return ir(b.dataset.coachIr);
    const ej = ev.target.closest('[data-ver-ejercicio]');
    if (ej) return ir('ejercicio', { id: ej.dataset.verEjercicio, desde: 'coach' });
    if (ev.target.closest('[data-deshacer]')) deshacerCambio(ir);
  });
  chat.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-opcion], [data-cal-elegir]');
    if (!b) return;
    const msg = E.chat[Number(b.dataset.msg)];
    // Un día libre tocado en el calendario de las opciones: como "Elegir otra fecha" con ese día.
    const dia = b.dataset.calElegir, cal = msg?.calendario;
    const op = !msg ? null : dia ? (cal && msg.opciones?.length ? { etiqueta: `Hacerla el ${diaCorto(dia)}`, accion: { tipo: 'ver_alternativa', fecha: cal.fecha, opcion: 'fecha', destino: dia, base: cal.base } } : null)
      : opcionesMensaje(msg)?.[Number(b.dataset.opcion)];
    if (!op || decisiones.has(msg) || !vigente()) return;
    if (op.accion.tipo === 'ir') return ir(op.accion.vista); // los botones para ir a ver el cambio quedan
    if (op.accion.tipo === 'repetir_propuesta') {
      const original = E.chat.find(m => m.propuesta?.id === op.accion.id);
      const cambios = (original?.propuesta?.resumen || []).filter(x => !/^Actualizar el plan con \d+ sesiones$/.test(x));
      E.chat = E.chat.filter(m => m !== msg);
      return enviar(`Prepara de nuevo la propuesta que no pude aceptar, con mis datos de ahora${cambios.length ? `: ${cambios.join('; ')}` : ''}.`, ir);
    }
    if (op.accion.tipo === 'reintentar') {
      // La misma consulta (mismo id): si el servidor ya la tenía lista, la devuelve sin volver a cobrar.
      const persona = E.chat.find(m => m.rol === 'persona' && m.consulta === op.accion.consulta);
      if (!persona) return;
      E.chat = E.chat.filter(m => m !== msg);
      return enviar(persona.texto, ir, null, { existente: persona });
    }
    // El mensaje que pedía el permiso de la IA trae su botón: lo activa y manda lo que se había escrito, sin buscar otro
    // enlace ni volver a escribirlo. Va con otro id: el anterior quedó en "pensando" en el servidor.
    if (op.accion.tipo === 'activar_chat') {
      decisiones.add(msg); b.disabled = true;
      try { await nube.consentirChat(); }
      catch { if (vigente()) { avisar('No pude registrar el permiso. Reintenta con señal.'); decisiones.delete(msg); actualizarChat(ir, { respuesta: true }); } return; }
      decisiones.delete(msg);
      if (!vigente()) return;
      E.consentimientos.ia_transferencia = true;
      const persona = E.chat.find(m => m.rol === 'persona' && m.consulta === op.accion.consulta);
      E.chat = E.chat.filter(m => m !== msg);
      guardar();
      if (!persona) return actualizarChat(ir);
      if (borrador.texto.trim() === persona.texto.trim()) borrador.texto = E.borradorChat = '';
      delete persona.consulta;
      return enviar(persona.texto, ir, null, { existente: persona });
    }
    b.closest('.opciones-chat')?.querySelectorAll('button').forEach(x => { x.disabled = true; });
    try { await ejecutarOpcion(msg, op, ir); }
    finally { if (vigente()) actualizarChat(ir, { respuesta: true, seguir: true, enfocar: true }); }
  });
  // La pregunta por las sesiones sin registro (abajo, como mensaje del coach): cada respuesta se ve en el chat, como si
  // se hubiera escrito. Con dos o más, en el calendario se tocan las que se hicieron y "Guardar" las anota todas.
  chat.addEventListener('click', async ev => {
    const dia = ev.target.closest('[data-rev-dia]');
    if (dia) {
      if (!vigente()) return;
      const f = dia.dataset.revDia;
      if (marcadasRevision.has(f)) marcadasRevision.delete(f); else marcadasRevision.add(f);
      $('revision-registro').outerHTML = revisionHtml(porRevisar.filter(x => !abiertaEnChat(x.fecha)));
      // El foco queda en la fila de la lista (el calendario está oculto para el lector de pantalla).
      document.querySelector(`.rev-lista [data-rev-dia="${f}"]`)?.focus({ preventScroll: true });
      return;
    }
    const b = ev.target.closest('[data-revision]');
    if (!b) return;
    const { revision: r, fecha } = b.dataset, foco = sesionDe(E.plan, fecha)?.foco || 'la sesión';
    if (r === 'despues' || r === 'despues-todas') {
      const fechas = r === 'despues' ? [fecha] : porRevisar.map(x => x.fecha);
      for (const x of fechas) (E.revisarDespues ||= {})[x] = hoy();
      guardar(); actualizarChat(ir);
      avisar(r === 'despues' ? `Te pregunto de nuevo mañana por ${foco} del ${diaCorto(fecha)}.` : 'Te pregunto de nuevo mañana.');
      return;
    }
    if (b.disabled || !vigente()) return;
    b.disabled = true;
    if (r === 'guardar') {
      guardarRevision(porRevisar);
      actualizarChat(ir, { respuesta: true, seguir: true, enfocar: true });
      return;
    }
    try { await decidir(r === 'hice' ? { tipo: 'la_hice', fecha } : { tipo: 'no_hecha', fecha }, r === 'hice' ? `La hice: ${foco} del ${diaCorto(fecha)}` : `No hice ${foco} del ${diaCorto(fecha)}`, ir); }
    finally { if (vigente()) actualizarChat(ir, { respuesta: true, seguir: true, enfocar: true }); }
  });
  // Lo nuevo del chat sin volver a dibujar la pantalla: el campo, el teclado y la zona de desplazamiento siguen siendo los
  // mismos, así que nada puede saltar (Francisco, 9 de noviembre de 2026: "va al primer mensaje en vez de quedarse en el
  // lugar"). Lo que hizo la persona (enviar, tocar un botón) siempre se muestra; una respuesta que llega sola mueve la
  // pantalla solo si estaba abajo: quien subió a leer se queda donde está, con la flecha para bajar.
  refrescarLista = ({ respuesta = false, seguir = false, enfocar = false } = {}) => {
    if (!vigente()) return false;
    const cerca = distanciaAlFinal() < 240;
    porRevisar = leerPorRevisar();
    $('chat').innerHTML = listaHtml();
    const hola = document.querySelector('.coach-hola');
    if (hola && E.chat.length) hola.hidden = true;
    const linea = $('coach-estado');
    if (linea) linea.innerHTML = estadoCabeceraHtml();
    $('ideas-ia').innerHTML = ideasHtml(sobre);
    const campo = $('mensaje');
    if (campo.value !== borrador.texto) { campo.value = borrador.texto; crecer(campo); }
    pintarAdjunto();
    if (!respuesta) { alFinal(); requestAnimationFrame(() => { if (vigente()) alFinal(); }); }
    else if (seguir || cerca) mostrarUltimaRespuesta(estadoVista, usuarioVista, enfocar || document.activeElement !== campo);
    revisarAbajoActual?.();
    pedirIdeas(sobre);
    revisarSemanaSiToca();
    return true;
  };
  vistaViva = $('vista-coach');
  const pregunta = $('revision-registro');
  // Desde el aviso de Hoy: la pregunta está abajo, en lo último; el foco va a ella para que se lea primero.
  if (revisar && pregunta) {
    requestAnimationFrame(() => { if (vigente()) { alFinal(); $('revision-titulo')?.focus({ preventScroll: true }); } });
  }
  else if (redaccionActiva) {
    const editor = $('mensaje');
    requestAnimationFrame(() => {
      if (!vigente() || !editor?.isConnected) return;
      editor.focus({ preventScroll: true }); editor.setSelectionRange(...seleccion);
    });
  }
  // El chat se abre abajo, en lo último, como Mensajes (Francisco, 28 de octubre de 2026). Antes, con una sesión sin
  // registro se quedaba arriba. Una respuesta nueva se muestra desde sus opciones (mostrarUltimaRespuesta).
  if (mensajeInicial?.respuesta) mostrarUltimaRespuesta(estadoVista, usuarioVista, !redaccionActiva);
  else if (!(revisar && pregunta)) requestAnimationFrame(() => { if (vigente()) alFinal(); });
  if (typeof mensajeInicial === 'string') enviar(mensajeInicial, ir);
  else if (sobre) { const m = $('mensaje'); if (!borrador.texto) { m.value = `Sobre ${sobre.nombre}: `; borrador.texto = E.borradorChat = m.value; guardar(); } m.focus(); m.setSelectionRange(m.value.length, m.value.length); }
  if (desdePlan) enviar(desdePlan === 'explicar' ? 'Explícame mi plan día por día: qué trabaja cada día y por qué.' : 'Quiero afinar mi plan. Hazme las preguntas que necesites antes de cambiarlo.', ir);
  $('salir-modo-plan')?.addEventListener('click', () => { E.chatModo = null; guardar(); vistaCoach(ir); });
  // La revisión de la semana que terminó y lo que quedó por mandar (sin señal) salen al abrir el chat.
  revisarSemanaSiToca();
}

// ── La cara del coach: cabecera, saludo y menú ⋯ ─────────────────────────────────────────────────────────────
/** La imagen de una pose del coach elegido (o su imagen base si esa pose no está). */
function srcPose(pose) {
  const id = asistenteActual(), con = `img/asistentes/${id}/${pose}.webp`;
  return IMAGENES.has(con) ? con : `img/asistentes/${id}.webp`;
}
const sinSenal = () => typeof navigator !== 'undefined' && navigator.onLine === false;
/** Cabecera como un contacto en Mensajes: cara, nombre y en qué está (en línea, sin señal, mensajes en espera). */
function estadoCabeceraHtml() {
  const espera = E.chat.filter(m => m.porEnviar).length;
  const [clase, texto] = !nube.hay() || !nube.usuarioId() ? ['', 'Sin cuenta']
    : sinSenal() ? ['en-espera', espera ? `Sin señal · ${espera} en espera` : 'Sin señal']
    : espera ? ['en-espera', `${espera} en espera`]
    : ['en-linea', E.chatModo === 'plan' ? 'Afinando tu plan' : 'Tu coach'];
  return `<span class="punto-estado ${clase}"></span>${esc(texto)}`;
}
function cabeceraHtml() {
  return `<header class="coach-cabecera"><h1 class="sr-only">Coach</h1>
    <div class="coach-quien">${historiaNueva()
      ? `<button type="button" class="coach-avatar con-historia" id="coach-historia" aria-label="${esc(`${nombreAsistente()} tiene una historia nueva: verla`)}">${imagenAsistente('saludo', 'asistente-mini')}</button>`
      : `<span class="coach-avatar">${imagenAsistente(sinSenal() ? 'sin_senal' : 'saludo', 'asistente-mini')}</span>`}<strong>${esc(nombreAsistente())}</strong><small id="coach-estado">${estadoCabeceraHtml()}</small></div>
    <button type="button" class="coach-mas" id="coach-menu" aria-label="Más opciones del chat" aria-haspopup="dialog">${icono('puntos')}</button>
  </header>`;
}
/** Una historia de la semana, el mes o el año que todavía no se vio: un anillo en la cara del coach, como Instagram. */
const historiaNueva = () => historiasDeHoy({ sesiones: E.sesiones || [], plan: E.plan, hoy: hoy() }).some(x => !E.historiasVistas?.[idHistoria(x)]);
/** Con el chat vacío: saludo según la hora, lo que toca hoy en una línea y botones para actuar. */
/** Hay servidor pero nadie entró: el chat con IA no puede responder (sin servidor, en modo local, no se avisa). */
const iaSinCuenta = () => nube.hay() && !nube.usuarioId();

function holaHtml() {
  const h = new Date().getHours(), saludo = h < 12 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
  const conPlan = Array.isArray(E.plan?.dias) && !E.plan.bloqueado;
  // Una sesión abierta (también la de ayer, pasada la medianoche) manda sobre lo que diga el calendario.
  const abierta = conPlan && sesionEnCurso() ? sesionDe(E.plan, fechaSesionActiva(E, hoy())) : null;
  const dia = abierta || (conPlan ? sesionDe(E.plan, hoy()) : null), proxima = conPlan && !dia ? E.plan.dias.find(d => d.fecha > hoy()) : null;
  const registrada = Boolean(dia) && E.sesiones.some(s => s.fecha === dia.fecha && esDelDia(s));
  const linea = !E.plan ? 'Cuéntame qué quieres entrenar. Para armar tu primer plan, completa tu edad y acepta los términos en tu perfil.'
    : !conPlan ? 'Revisa las indicaciones de tu perfil antes de armar un plan.'
    : abierta ? `Tienes ${abierta.foco} en curso.`
    : dia && registrada ? `Hoy registraste ${dia.foco}.`
    : dia ? `Hoy toca ${dia.foco}: ${dia.ejercicios.length} ${dia.ejercicios.length === 1 ? 'ejercicio' : 'ejercicios'}, unos ${minutosDe(dia)} min.`
    : proxima ? `Hoy descansas. La próxima es ${proxima.foco}, el ${diaCorto(proxima.fecha)}.` : 'Hoy descansas.';
  const acciones = !E.plan ? '<button type="button" class="boton primario" id="perfil-chat">Completar mi perfil</button>'
    : dia ? '<button type="button" class="boton primario" data-coach-ir="hoy">' + (sesionEnCurso() ? 'Seguir la sesión' : registrada ? 'Ver la sesión' : 'Empezar') + '</button><button type="button" class="boton" data-coach-ir="semana">Ver la semana</button>'
    : conPlan ? '<button type="button" class="boton" data-coach-ir="semana">Ver la semana</button>' : '';
  const nota = iaSinCuenta() ? '<div class="coach-sin-cuenta"><p class="pequeno">Sin cuenta puedes usar las herramientas del ＋: tu plan explicado, cambiar lo de hoy y las calculadoras. Para que te responda lo que escribas, entra a tu cuenta.</p><button type="button" class="boton" id="entrar-chat">Entrar o crear cuenta</button></div>'
    : sinSenal() ? '<p class="pequeno">Sin señal: lo que escribas queda en espera y las herramientas del ＋ funcionan igual.</p>' : '';
  return `<section class="coach-hola">${imagenAsistente(sinSenal() ? 'sin_senal' : 'saludo', 'asistente-grande')}<h2>${saludo}</h2><p>${esc(linea)}</p>${nota}<div class="coach-acciones">${acciones}</div></section>`;
}
/** ⋯: lo que se usa poco y no debe estar a mano (borrar, el permiso de la IA). */
function menuCoach(ir, volver) {
  const iaActiva = nube.conectado() && E.consentimientos?.ia_transferencia === true;
  abrirHoja({
    titulo: nombreAsistente(), volver,
    opciones: [
      { valor: 'asistente', icono: icono('persona'), nombre: 'Cambiar de coach' },
      ...(iaActiva ? [{ valor: 'ia', icono: icono('cerrar'), nombre: 'Desactivar la IA' }] : []),
      ...(E.chat.length ? [{ valor: 'borrar', icono: icono('basurero'), nombre: 'Borrar la conversación', peligro: true }] : []),
    ],
    alElegir: v => {
      if (v === 'afinar' || v === 'explicar') return vistaCoach(ir, { plan: v });
      // Se elige aquí mismo y se vuelve al chat con el coach nuevo (informe del usuario nuevo: llevaba a Perfil).
      if (v === 'asistente') return abrirHoja({
        titulo: 'Cambiar de coach', volver, nota: 'Cambiarlo no cambia tu plan.',
        contenido: elegirAsistente().replaceAll('data-asistente=', 'data-elegir='), opciones: [],
        alElegir: id => { E.asistente = id; guardar(); vistaCoach(ir); avisar(`Ahora te acompaña ${nombreAsistente()}.`); },
      });
      if (v === 'ia') return revocarIA(ir);
      if (v === 'borrar') {
        if (E.chat.some(m => m.pendiente) || E.chat.some(m => decisiones.has(m))) return avisar('Espera a que termine esta consulta o decisión antes de borrar la conversación.');
        abrirHoja({
          titulo: '¿Borrar la conversación?', volver, nota: 'Se borra de este teléfono y de tu cuenta. Tu plan y tus sesiones no cambian.',
          opciones: [{ valor: 'si', icono: icono('basurero'), nombre: 'Borrar', peligro: true }, { valor: 'no', icono: icono('cerrar'), nombre: 'Cancelar' }],
          alElegir: x => {
            if (x !== 'si') return;
            E.chat = []; E.chatBorrado = Date.now(); guardar(); vistaCoach(ir);
            // También los mensajes guardados por fila (migración 20261215000000). Antes de esa migración la tabla no
            // existe y no hay nada que borrar.
            if (nube.conectado() && nube.borrarMensajesCoach) nube.borrarMensajesCoach().catch(e => { if (!['PGRST205', '42P01'].includes(e?.code)) avisar('No pude borrar la conversación guardada en tu cuenta. Vuelve a borrarla cuando tengas señal.', 'ojo'); });
          },
        });
      }
    },
  });
}

/** Desactivar la IA desde el menú ⋯: una respuesta tardía no toca otra cuenta ni otra pantalla. */
async function revocarIA(ir) {
  const estado = E, usuario = nube.usuarioId();
  try { await nube.consentirChat(false); } catch { if (E === estado && usuario === nube.usuarioId()) avisar('No pude cambiar el permiso. Reintenta con señal.'); return; }
  if (E !== estado || usuario !== nube.usuarioId()) return;
  E.consentimientos.ia_transferencia = false; estadoChatTexto = null; guardar();
  if ($('vista-coach')?.isConnected) vistaCoach(ir);
}

// ── Cambios hechos con las herramientas: una línea gris con Deshacer, como en Mail ────────────────────────────
/** El cambio vale para Deshacer mientras sea el último guardado (E.cambiosPlan[0], app/cambios-plan.js). */
function lineaCambio(texto) {
  const copia = E.cambiosPlan?.[0];
  for (const m of E.chat) delete m.deshacer;
  E.chat.push({ rol: 'coach', sistema: true, texto: String(texto || 'Listo, cambié tu plan.').replace(/^Listo:?\s*/i, ''), ...(copia ? { deshacer: copia.cuando } : {}) });
}
async function deshacerCambio(ir) {
  const m = E.chat.findLast(x => x.deshacer), copia = E.cambiosPlan?.[0];
  if (!m || copia?.cuando !== m.deshacer) { avisar('Ese cambio ya no es el último. Puedes deshacerlo desde Plan, Deshacer un cambio del plan.'); return; }
  delete m.deshacer;
  const aviso = await cambiarPlan(structuredClone(copia.plan), null, nube);
  if (aviso) { avisar(aviso); return; }
  E.mensaje = null;
  E.chat.push({ rol: 'coach', sistema: true, texto: 'Deshiciste el cambio: el plan quedó como antes.' });
  guardar(); actualizarChat(ir, { respuesta: true, seguir: true });
}

// ── Ideas de mensajes: las propone la IA con tu plan y cómo vienes (una vez al día, o al cambiar algo) ──────────
const claveIdeas = sobre => `${hoy()}|${E.sesiones.length}|${E.plan?.inicio || ''}|${sobre?.ejercicio || ''}`;
/** Solo cuando el último mensaje del coach no trae sus propias respuestas rápidas ni botones. */
function ideasVisibles() {
  const ultimo = E.chat.at(-1);
  return !(ultimo?.sugerencias?.length || (ultimo?.rol === 'coach' && ultimo.opciones?.length) || E.chat.some(m => m.pendiente));
}
function ideasHtml(sobre) {
  const ideas = E.ideasChat?.clave === claveIdeas(sobre) ? E.ideasChat.ideas : [];
  return ideasVisibles() ? ideas.map(x => `<button type="button" class="sugerencia">${esc(x)}</button>`).join('') : '';
}
async function pedirIdeas(sobre) {
  const clave = claveIdeas(sobre);
  if (!nube.conectado() || E.consentimientos?.ia_transferencia === false || E.ideasChat?.clave === clave || pidiendoIdeas === clave) return;
  const estado = E, usuario = nube.usuarioId();
  pidiendoIdeas = clave;
  try {
    const r = await nube.chat(sobre ? `Sobre el ejercicio ${sobre.nombre}` : 'ideas', [], null, 'ideas');
    if (E !== estado || nube.usuarioId() !== usuario) return;
    if (r.requiere_permiso) return;
    E.ideasChat = { clave, ideas: (r.sugerencias || []).slice(0, 4) };
    guardar();
    const caja = $('ideas-ia');
    if (caja?.isConnected) caja.innerHTML = ideasHtml(sobre);
  } catch { /* sin ideas: el chat sigue igual */ } finally { if (pidiendoIdeas === clave) pidiendoIdeas = null; }
}

// ── Lo que se manda solo al coach: notas de la sesión y revisión de la semana ────────────────────────────────
/** El punto en la pestaña Coach cuando llegó una respuesta sin estar mirando el chat. */
export function marcarNovedadCoach() {
  document.querySelector('#nav [data-ir="coach"]')?.classList.toggle('con-novedad', Boolean(E.chatSinLeer));
}
/** Deja el mensaje a la vista en el chat y lo manda en cuanto se pueda (con señal y el permiso de la IA). */
export function mandarAlCoach({ texto, paraIA, modo, tipo, sesionId, notaEj, desdeEj, ejercicioIds }) {
  // notaEj: lo escrito desde un ejercicio en plena sesión, sobre ese ejercicio; desdeEj: escrito desde su hoja pero sin el
  // chip "Sobre: X" (pregunta general). Con eso Hoy muestra la conversación en la hoja del ejercicio (nucleo/tema-chat.js).
  // ejercicioIds: de qué ejercicio habla, para que a la IA vaya solo lo de ese ejercicio.
  E.chat.push({ rol: 'persona', texto, tipo, modo, t: Date.now(), ...(paraIA && paraIA !== texto ? { paraIA } : {}), ...(sesionId ? { sesionId } : {}), ...(notaEj ? { notaEj } : {}), ...(desdeEj ? { desdeEj } : {}), ...(ejercicioIds ? { ejercicio_ids: ejercicioIds } : {}), porEnviar: true });
  guardar(); avisoChat();
  pintarChat();
  procesarColaCoach();
}
/** Si terminó una semana del plan y no se revisó, la pide (una vez por semana). */
export function revisarSemanaSiToca() {
  const s = semanaPorRevisar(E.plan, hoy(), E.revisionesIA || {});
  // Una semana a medias la propone el coach con sus reglas (proponerSemanaAMediasSiToca): la revisión con IA no se suma,
  // tampoco si la persona eligió "Seguir igual".
  const aMedias = s && (semanaMedias()?.semana === s.semana || E.sobrecargaNo?.[`medias|${E.plan.inicio}|${s.semana}`]);
  if (s && !aMedias && nube.conectado() && E.consentimientos?.ia_transferencia !== false) {
    (E.revisionesIA ||= {})[s.clave] = true;
    mandarAlCoach({ ...mensajeRevision(s), modo: 'semana', tipo: 'revision' });
  } else procesarColaCoach();
}
/**
 * A quien entrena más duro de lo pedido y lo está pagando, el coach le propone adelantar la descarga (nucleo/sobrecarga.js):
 * un mensaje en el chat, una vez por semana del bloque, con "Ver cómo quedaría" antes de cambiar nada. Si no está en el
 * Coach, la pestaña queda con el punto de novedad. Se revisa al navegar (app.js: ir), así sale apenas hay datos.
 */
/** La semana del bloque que terminó, si quedó a medias, con lo que conviene (nucleo/semana-a-medias.js). */
function semanaMedias() {
  if (!E.plan?.dias?.length || !Array.isArray(E.sesiones)) return null;
  if (pausaActual()) return null; // después de una semana sin entrenar manda la regla de las pausas
  const c = ctxNucleo();
  return semanaAMedias({ plan: E.plan, sesiones: E.sesiones, bienestar: E.bienestar || {}, marcas: E.marcasPlan || {}, hoy: c.hoy, indice, respuestas: c.respuestas || {}, hechas: c.hechas, descartadas: E.sobrecargaNo || {} });
}
/**
 * Una semana que quedó a medias: el coach ofrece la opción que mejor calza con los datos (pasar a menos días, primero lo
 * que faltó, repetirla o descargar), con el porqué, y deja las otras a mano; cada una muestra cómo quedaría antes de
 * cambiar nada. Una vez por semana, y después de que la persona dijo qué pasó con las sesiones sin registro.
 */
export function proponerSemanaAMediasSiToca() {
  if (!Array.isArray(E.chat)) return false;
  const p = semanaMedias();
  if (!p?.ofrecer || E.chat.some(m => m.clave === p.clave)) return false;
  // Solo vale la de la semana que acaba de terminar: los botones de una anterior ya hablan de días que pasaron.
  for (const m of E.chat) if (m.tipo === 'semana_a_medias') m.opciones = null;
  E.chat.push({ rol: 'coach', app: true, tipo: 'semana_a_medias', clave: p.clave, texto: p.texto, opciones: p.opciones });
  if (!$('vista-coach')?.isConnected) { E.chatSinLeer = true; marcarNovedadCoach(); }
  guardar();
  return true;
}
/** Al volver de una pausa, el coach propone cómo retomar (nucleo/pausas.js). Una vez por semana; la tarjeta de Entrenar lo repite. */
export function proponerPausaSiToca() {
  if (!Array.isArray(E.chat)) return false;
  const p = pausaActual();
  if (!p || E.chat.some(m => m.clave === p.clave)) return false;
  for (const m of E.chat) if (['pausa', 'semana_a_medias'].includes(m.tipo)) m.opciones = null; // los de antes ya no valen
  E.chat.push({ rol: 'coach', app: true, tipo: 'pausa', clave: p.clave, texto: `${p.titulo}. ${p.texto}`, opciones: p.opciones });
  if (!$('vista-coach')?.isConnected) { E.chatSinLeer = true; marcarNovedadCoach(); }
  guardar();
  return true;
}
export function proponerDescargaSiToca() {
  if (!E.plan?.dias?.length || !Array.isArray(E.sesiones) || !Array.isArray(E.chat)) return false;
  const senales = senalesSobrecarga({ plan: E.plan, sesiones: E.sesiones, bienestar: E.bienestar || {}, hoy: hoy(), asistidos: new Set(indice.ejercicios.filter(esAsistido).map(e => e.id)) });
  const p = propuestaSobrecarga({ plan: E.plan, hoy: hoy(), senales, descartadas: E.sobrecargaNo || {} });
  if (!p || E.chat.some(m => m.clave === p.clave)) return false;
  E.chat.push({ rol: 'coach', app: true, tipo: 'descarga', clave: p.clave, texto: p.texto, opciones: p.opciones });
  if (!$('vista-coach')?.isConnected) { E.chatSinLeer = true; marcarNovedadCoach(); }
  guardar();
  return true;
}
/** Tras dos rechazos del ajuste de tiempo, el coach ofrece una sola vez poner en el perfil lo que duran las sesiones. */
export function proponerTiempoSiToca() {
  if (!E.plan?.dias?.length || !Array.isArray(E.sesiones) || !Array.isArray(E.chat)) return false;
  const p = ofertaDeTiempo({ vivaNo: E.vivaNo || {}, hoy: hoy(), perfilMin: R()?.duracion_min, descartadas: E.sobrecargaNo || {},
    sesiones: E.sesiones.map(s => ({ fecha: s.fecha || String(s.inicio || '').slice(0, 10), duracion_min: s.duracion_min, series: s.series })) });
  if (!p || E.chat.some(m => m.clave === p.clave)) return false;
  E.chat.push({ rol: 'coach', app: true, tipo: 'tiempo', clave: p.clave, texto: p.texto, opciones: p.opciones });
  if (!$('vista-coach')?.isConnected) { E.chatSinLeer = true; marcarNovedadCoach(); }
  guardar();
  return true;
}
/** Si un envío falló con señal (servidor caído, red que no responde), la cola espera 30 s antes de reintentar: así
 *  repintar el chat no la vuelve a mandar en bucle. Volver la señal ('online') la manda de inmediato. */
let pausaCola = 0, reintentoCola = null;
function pausarCola() {
  pausaCola = Date.now() + 30000;
  if (!reintentoCola && typeof setTimeout === 'function') reintentoCola = setTimeout(() => { reintentoCola = null; procesarColaCoach(); }, 30000);
}
function procesarColaCoach({ forzar = false } = {}) {
  const m = E.chat.find(x => x.porEnviar);
  if (!m || !nube.conectado() || sinSenal() || E.consentimientos?.ia_transferencia === false || E.chat.some(x => x.pendiente)) return;
  if (!forzar && Date.now() < pausaCola) return;
  enviar(m.texto, irActual, null, { existente: m }).then(ok => { if (ok) procesarColaCoach(); });
}
function pintarChat() {
  if ($('vista-coach')?.isConnected && irActual) actualizarChat(irActual, { respuesta: true });
}
/** Lo nuevo del chat, si está a la vista. Sin una pantalla viva de esta misma cuenta, la dibuja entera. */
function actualizarChat(ir, opciones = {}) {
  const vista = $('vista-coach');
  if (!vista?.isConnected) return;
  if (vista !== vistaViva || refrescarLista?.(opciones) !== true) vistaCoach(ir, { respuesta: Boolean(opciones.respuesta), enfocarAlternativas: Boolean(opciones.enfocar) });
}

/** El campo crece con el texto hasta unas cinco líneas, como iMessage; recién ahí se desplaza por dentro (T24). */
function crecer(t) {
  t.style.height = 'auto';
  t.style.height = `${Math.min(t.scrollHeight + 2, 140)}px`;
}

/** Sin teclado, el documento es la única zona de desplazamiento: reserva el alto real del editor y del menú. La
 *  distancia al menú sale de su alto (no de su posición en pantalla, que en el iPhone cambia al mover la página).
 *  Con el teclado abierto, el chat entero ocupa solo la zona visible (visualViewport: arriba y alto, nunca innerHeight,
 *  que en el iPhone dejaba la caja muy arriba del teclado): cabecera arriba, mensajes al medio y caja abajo, como en
 *  Mensajes. Al abrir el teclado se ve lo último; al cerrarlo, la página vuelve a donde estaba el chat. */
function prepararRedaccion() {
  const panel = $('coach-redaccion'), app = $('app'), nav = $('nav'), editor = $('mensaje'), vista = $('vista-coach');
  const vv = typeof visualViewport !== 'undefined' ? visualViewport : null;
  let observador, activo = false, pegadoAbajo = true; // se abre abajo, en lo último
  // En el teléfono basta con que el campo tenga el foco: en iOS reciente la ventana se achica junto con el teclado,
  // así que innerHeight y visualViewport miden lo mismo y la diferencia no sirve para saber si está abierto.
  const tactil = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const escribiendo = () => document.activeElement === editor && (tactil || (vv && innerHeight - vv.height > 120));
  // La barra de las flechas y el ✓ de iOS queda fuera de la zona visible, así que la caja va justo encima (en el iPhone
  // de Francisco, 25 de octubre, el relleno fijo de 64 px dejaba un hueco). A veces iOS la pasa adentro un momento
  // después: con el teclado abierto, la zona visible crece de 40 a 100 px (401 y luego 469 en el simulador). Entonces
  // la caja sube justo lo que creció (--coach-barra-ios, app/coach.css), para no quedar detrás de la barra.
  let menor = 0;
  const ubicar = () => {
    if (!panel.isConnected) { limpiar(); return; }
    const teclado = Boolean(escribiendo()), cuerpo = document.body;
    // El iPhone avisa el foco antes de achicar la zona visible: si se estaba viendo lo último, se vuelve a bajar en
    // cada cambio de alto (el teclado terminando de abrir, la fila de sugerencias); si subiste a leer, no se mueve.
    const pegado = teclado && (!activo || vista.scrollHeight - vista.scrollTop - vista.clientHeight < 40);
    if (teclado) {
      cuerpo.style.setProperty('--coach-vv-arriba', `${vv ? Math.max(0, vv.offsetTop) : 0}px`);
      cuerpo.style.setProperty('--coach-vv-alto', vv ? `${vv.height}px` : '100dvh');
      const alto = vv ? vv.height : 0;
      if (!menor || alto < menor) menor = alto;
      const crecio = alto - menor;
      cuerpo.style.setProperty('--coach-barra-ios', `${crecio >= 40 && crecio <= 100 ? Math.round(crecio) : 0}px`);
    }
    if (teclado !== activo) {
      const alFinal = teclado || vista.scrollHeight - vista.scrollTop - vista.clientHeight < 40, desde = vista.scrollTop;
      activo = teclado;
      cuerpo.classList.toggle('escribiendo-coach', teclado);
      if (!teclado) { menor = 0; scrollTo(0, alFinal ? document.documentElement.scrollHeight : desde); }
    }
    if (pegado) vista.scrollTop = vista.scrollHeight;
  };
  const medir = () => {
    if (!panel.isConnected) { limpiar(); return; }
    const distancia = nav && !nav.hidden ? `calc(env(safe-area-inset-bottom,0px) + ${nav.offsetHeight + 16}px)` : 'calc(env(safe-area-inset-bottom,0px) + 12px)';
    app.style.setProperty('--coach-menu-distancia', distancia);
    app.style.setProperty('--coach-redaccion-alto', `${Math.round(panel.offsetHeight)}px`);
    // Con el teclado, si la caja crece con el texto, lo último sigue a la vista. Sin teclado, igual si estabas abajo:
    // las ideas llegan después de abrir y la caja crece encima de lo último.
    if (activo && vista.scrollHeight - vista.scrollTop - vista.clientHeight < 80) vista.scrollTop = vista.scrollHeight;
    else if (!activo && pegadoAbajo) alFinal();
  };
  const alSalir = () => setTimeout(ubicar, 0);
  // Ir a lo último: aparece al subir a leer (más de unos 240 px del final), como en Mensajes y WhatsApp.
  const abajo = $('coach-abajo');
  const revisarAbajo = () => {
    if (!abajo?.isConnected) { limpiar(); return; }
    const d = distanciaAlFinal();
    abajo.hidden = d < 240; pegadoAbajo = d < 80;
  };
  revisarAbajoActual = revisarAbajo;
  if (abajo) abajo.onclick = () => { abajo.hidden = true; alFinal({ suave: true }); };
  function limpiar() {
    observador?.disconnect(); vv?.removeEventListener('resize', ubicar); vv?.removeEventListener('scroll', ubicar);
    window.removeEventListener?.('scroll', revisarAbajo); vista?.removeEventListener('scroll', revisarAbajo);
    document.body?.classList.remove('escribiendo-coach'); activo = false; menor = 0;
  }
  window.addEventListener?.('scroll', revisarAbajo, { passive: true }); vista.addEventListener('scroll', revisarAbajo, { passive: true });
  medir();
  if (typeof ResizeObserver !== 'undefined') { observador = new ResizeObserver(medir); observador.observe(panel); }
  vv?.addEventListener('resize', ubicar); vv?.addEventListener('scroll', ubicar);
  editor.addEventListener('focus', ubicar); editor.addEventListener('blur', alSalir);
  limpiarRedaccion = limpiar;
}

/** Las alternativas y la aceptación quedan sobre el editor; una respuesta larga conserva un solo scroll. */
function mostrarUltimaRespuesta(estado, usuario, enfocar) {
  const indice = E.chat.findLastIndex(m => m.rol === 'coach');
  const mensaje = $(`mensaje-chat-${indice}`);
  if (!mensaje) return;
  requestAnimationFrame(() => {
    if (E !== estado || nube.usuarioId() !== usuario || !mensaje.isConnected) return;
    const opciones = mensaje.querySelector('.opciones-chat'), primera = opciones?.querySelector('button');
    const disponible = $('coach-redaccion').getBoundingClientRect().top - 64;
    const destino = mensaje.getBoundingClientRect().height <= disponible ? mensaje
      : opciones?.getBoundingClientRect().height <= disponible ? opciones : primera || mensaje;
    destino.scrollIntoView({ block: destino === primera ? 'start' : 'end', behavior: 'instant' });
    if (enfocar) (primera || mensaje).focus({ preventScroll: true });
  });
}

/** Una opción de un mensaje del coach, tocada en el chat o bajo la nota de un ejercicio: la misma vista previa, la
 *  misma confirmación y el mismo registro en el chat. deNota marca lo que se agrega al chat para mostrarlo bajo esa nota. */
async function ejecutarOpcion(msg, op, ir, { deNota } = {}) {
  const estado = E, uid = nube.usuarioId();
  decisiones.add(msg);
  try {
    const aceptada = await decidir(op.accion, op.etiqueta, ir, { deNota });
    if (E !== estado || nube.usuarioId() !== uid) return;
    if (aceptada) { msg.opciones = null; msg.estadoPropuesta = op.accion.tipo === 'confirmar_ia' ? 'aplicada' : op.accion.tipo === 'descartar_ia' ? 'descartada' : null; if (msg.estadoPropuesta === 'aplicada') aplicadasRecien.add(msg); }
    else if (op.accion.id && E.chatPorTraer?.id === op.accion.id) msg.estadoPropuesta = 'por_comprobar';
    guardar();
  } finally { decisiones.delete(msg); if (deNota) pintarChat(); } // en el chat, quien llama repinta
}
/**
 * Bajo la nota de un ejercicio (app/hoy.js): la respuesta del coach con su formato, su propuesta y sus botones, los
 * mismos del chat (Francisco, 12 de noviembre de 2026: "la respuesta sirve, pero podría tener botones"). Los botones
 * llevan data-msg y data-opcion, como en el chat; elegirOpcionNota los ejecuta.
 * @param i índice del mensaje del coach en E.chat
 */
export function respuestaCoachHtml(i, { sugerencias = false } = {}) {
  const m = E.chat[i];
  if (!m) return '';
  const opciones = opcionesMensaje(m), ocupada = decisiones.has(m);
  return `<div class="texto-chat">${textoRico(m.texto)}</div>${mencionadosHtml(m.texto)}${m.propuesta ? propuestaChatHtml({ ...m.propuesta, estado: m.estadoPropuesta || m.propuesta.estado, recien: aplicadasRecien.delete(m) }) : ''}${opciones?.length ? opcionesHtml(opciones, i, ocupada) : ''}${sugerencias && m.sugerencias?.length && !opciones?.length ? `<div class="chips respuestas-rapidas" role="group" aria-label="Respuestas rápidas">${m.sugerencias.map(x => `<button type="button" class="sugerencia" data-nota-sugerencia="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}`;
}
/** Un botón tocado bajo la nota: "ir" navega; reintentar y activar el permiso viven en el chat; lo demás, como en el chat.
 *  Devuelve true si se quedó en la sesión. */
export async function elegirOpcionNota(i, k, ir, deNota) {
  const msg = E.chat[i], op = msg && opcionesMensaje(msg)?.[k];
  if (!op || decisiones.has(msg)) return;
  if (op.accion.tipo === 'ir') { ir(op.accion.vista); return false; }
  if (['reintentar', 'activar_chat', 'repetir_propuesta'].includes(op.accion.tipo)) { ir('coach'); return false; }
  await ejecutarOpcion(msg, op, ir, { deNota });
  return true; // sigue en la sesión: hay que repintarla (el plan pudo cambiar)
}

/** Ejecuta una opción (del chat o de la revisión): la deja escrita como respuesta de la persona y aplica su resultado. */
async function decidir(accion, etiqueta, ir, { deNota } = {}) {
  const estado = E, uid = nube.usuarioId();
  const vigente = () => E === estado && uid === nube.usuarioId();
  if (accion.tipo === 'anotar_pasado') {
    // Anotar los detalles de una sesión hecha: abre "Anotar un día pasado" con esa fecha (sin pisar un borrador con datos).
    const b = E.borradorPasado, conDatos = b?.ejercicios?.some(e => e.series?.some(x => x.reps != null || x.duracion_seg != null));
    if (!conDatos || b.fecha === accion.fecha) E.borradorPasado = conDatos ? b : borradorNuevo(accion.fecha, sesionDe(E.plan, accion.fecha));
    else avisar('Tienes un día pasado a medio anotar: termínalo o descártalo antes.');
    guardar();
    ir('pasado'); return true;
  }
  const marca = deNota ? { deNota } : {};
  E.chat.push({ rol: 'persona', texto: etiqueta, ...marca });
  let r, aceptada = true;
  if (accion.tipo === 'confirmar_ia' || accion.tipo === 'descartar_ia') {
    try {
      if (accion.tipo === 'confirmar_ia') {
        if (!await confirmarCambioChat(accion.id)) return false;
        r = { texto: E.chatPorTraer ? 'Aceptaste estos cambios y se guardaron en tu cuenta. Llegan solos a este teléfono cuando haya señal.' : 'Listo, aceptaste estos cambios. Ya están guardados en tu cuenta.', ir: 'semana', opciones: irA('semana') };
      } else {
        await nube.descartarPropuestaIA(accion.id);
        if (!vigente()) return false;
        if (E.chatPorTraer?.id === accion.id && !E.chatPorTraer.confirmado) delete E.chatPorTraer;
        r = { texto: 'Descartaste esta propuesta.' };
      }
      if (!vigente()) return false;
    } catch (e) {
      if (!vigente()) return false;
      r = { texto: e.message }; aceptada = false;
      // La propuesta quedó vieja (venció o cambió algo de la cuenta, como el "Para la próxima" que se aplica al terminar
      // una sesión): un toque le pide al coach la misma propuesta con los datos de ahora, sin volver a escribirla
      // (Francisco, 29 de noviembre de 2026: aceptó el cambio de press y solo recibió "pide una propuesta nueva").
      if (accion.tipo === 'confirmar_ia' && /cambiaron|venci|ya no est/i.test(e.message || '')) r.opciones = [{ etiqueta: 'Prepararla de nuevo', accion: { tipo: 'repetir_propuesta', id: accion.id } }];
    }
  } else r = aplicarOpcion(accion, ctxNucleo());
  if (r.descartar) (E.sobrecargaNo ||= {})[r.descartar] = true; // "Ahora no": esta semana no se vuelve a proponer
  // "Seguir igual" cierra esa semana: los botones de más arriba para recuperar algo de ella ya no valen (28 de diciembre de 2026).
  if (accion.tipo === 'semana_a_medias_no') {
    const cerradas = semanasCerradas(E.plan, E.sobrecargaNo), vieja = o => o.accion?.tipo === 'no_hecha' && cerradas.includes(sesionDe(E.plan, o.accion.fecha)?.semana);
    for (const m of E.chat) if (m.opciones?.some(vieja)) { m.opciones = m.opciones.filter(o => !vieja(o)); if (!m.opciones.length) m.opciones = null; }
  }
  // El tiempo por sesión que la persona aceptó subir: va a sus respuestas y a la cuenta, como cualquier cambio del perfil.
  if (r.duracion_min && R()) {
    const antes = structuredClone(R());
    R().duracion_min = typeof R().duracion_min === 'number' ? r.duracion_min : String(r.duracion_min);
    subirRespuestas(nube, { antes });
  }
  if (r.consentimiento) {
    E.consentimientos[r.consentimiento] = true;
    if (nube.conectado()) nube.consentir(r.consentimiento).catch(() => {});
  }
  // "la hice" o "la salto": manda sobre lo deducido. Se sube a la cuenta como el calendario de asistencia (antes quedaba
  // solo en el teléfono).
  if (r.marca) { (E.marcasPlan ||= {})[r.marca.fecha] = r.marca.valor; datoCambiado('calendario_asistencia'); }
  const aviso = r.plan ? await cambiarPlan(r.plan, null, nube) : null;
  if (r.plan && E.plan === r.plan) recordarReemplazo(r.reemplazoFijo, nube);
  // Recuperada en otro día: ya no es una falta (el calendario de la pregunta la había dejado como no hecha).
  // Repartida en otras sesiones (r.marca) sigue siendo una falta.
  if (accion.tipo === 'aceptar_alternativa' && r.plan && !r.marca && E.plan === r.plan && E.marcasPlan?.[accion.fecha] === 'saltada') { delete E.marcasPlan[accion.fecha]; datoCambiado('calendario_asistencia'); }
  if (!vigente()) return false;
  if (r.plan && E.plan !== r.plan) aceptada = false;
  const cambio = Boolean(r.plan && !aviso) || r.marca?.valor === 'saltada';
  // Mover o intercambiar con un toque, sin otra pregunta: se puede deshacer ahí mismo.
  const conDeshacer = r.plan && !aviso && ['intercambiar', 'mover', 'recuperar'].includes(accion.accion?.tipo) && E.cambiosPlan?.[0]?.cuando;
  if (conDeshacer) for (const m of E.chat) delete m.deshacer;
  E.chat.push({ rol: 'coach', app: true, texto: aviso || r.texto, opciones: r.opciones || (cambio ? irA(r.ir) : null), semana: r.semana || null, calendario: r.calendario || null, ...(conDeshacer ? { deshacer: conDeshacer } : {}), ...marca });
  guardar();
  return aceptada;
}

const NUMEROS = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete'];
const mayus = t => t.replace(/^./, c => c.toUpperCase());
/** En el calendario de la pregunta: las fechas que la persona tocó como hechas (se olvidan si cambian las preguntadas). */
let marcadasRevision = new Set(), fechasRevision = '';

/**
 * La pregunta por las sesiones sin registro va abajo, en el chat, como un mensaje del coach: es lo primero que se ve al
 * abrir (Francisco, 28 de octubre de 2026: "que parta preguntando si hice la última sesión, o las sesiones en un
 * calendario si me faltan"). Una: "¿Hiciste Glúteo A el martes 27?" con La hice, No la hice o Revisar después. Dos o
 * más: un calendario de esas semanas donde se tocan las que se hicieron; lo demás queda como no hecho al guardar.
 */
function revisionHtml(xs) {
  if (!xs.length) return '';
  if (xs.length === 1) {
    const [x] = xs;
    return `<section class="burbuja coach revision-registro" id="revision-registro" aria-labelledby="revision-titulo">
      <h2 id="revision-titulo" tabindex="-1">¿Hiciste <strong>${esc(x.foco)}</strong> el ${esc(diaCorto(x.fecha))}?</h2>
      <p class="pequeno suave">No tengo su registro. Si no la hiciste, te muestro alternativas antes de cambiar nada.</p>
      <div class="revision-botones" role="group" aria-label="${esc(`${x.foco} del ${diaCorto(x.fecha)}`)}">
        <button type="button" class="boton primario" data-revision="hice" data-fecha="${x.fecha}">La hice</button>
        <button type="button" class="boton" data-revision="no" data-fecha="${x.fecha}">No la hice</button>
        <button type="button" class="enlace" data-revision="despues" data-fecha="${x.fecha}">Revisar después</button>
      </div>
    </section>`;
  }
  const clave = xs.map(x => x.fecha).join();
  if (clave !== fechasRevision) { fechasRevision = clave; marcadasRevision = new Set(); }
  const porFecha = new Map(xs.map(x => [x.fecha, x])), f0 = hoy();
  const hechas = xs.filter(x => marcadasRevision.has(x.fecha)).length;
  const celda = d => {
    const x = porFecha.get(d.fecha), num = Number(d.fecha.slice(8));
    if (x) {
      const si = marcadasRevision.has(d.fecha);
      return `<button type="button" class="cal-dia rev-dia ${si ? 'cal-verde' : 'cal-rojo'}" data-rev-dia="${d.fecha}" aria-pressed="${si}" tabindex="-1" aria-hidden="true"><span>${num}</span><small>${si ? '✓' : '?'}</small></button>`;
    }
    // Lo demás, solo para ubicarse: lo registrado, hoy, lo que viene y los días libres.
    const clase = d.color === 'verde' ? 'cal-verde' : d.fecha === f0 ? 'cal-azul' : d.dia ? 'cal-gris' : 'rev-libre';
    const marca = d.color === 'verde' ? '✓' : d.fecha === f0 ? 'Hoy' : d.etiqueta === 'Falta confirmada' ? '×' : d.dia ? '•' : '';
    return `<span class="cal-dia rev-otro ${clase}" aria-hidden="true"><span>${num}</span><small>${marca}</small></span>`;
  };
  return `<section class="burbuja coach revision-registro revision-calendario" id="revision-registro" aria-labelledby="revision-titulo">
    <h2 id="revision-titulo" tabindex="-1">Tienes ${NUMEROS[xs.length] || xs.length} sesiones sin registro. ¿Cuáles hiciste?</h2>
    <p class="pequeno suave">Toca las que hiciste. Las demás quedan como no hechas y tu semana sigue igual.</p>
    <div class="cal-grid rev-cal">
      ${['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'].map(d => `<span class="cal-letra" aria-hidden="true">${d}</span>`).join('')}
      ${diasRevision(xs).map(celda).join('')}
    </div>
    <ul class="rev-lista" aria-label="Sesiones sin registro">${xs.map(x => {
      const si = marcadasRevision.has(x.fecha);
      return `<li><button type="button" class="rev-fila${si ? ' hecha' : ''}" data-rev-dia="${x.fecha}" aria-pressed="${si}"><span><strong>${esc(x.foco)}</strong><small>${esc(mayus(diaCorto(x.fecha)))}</small></span><span class="rev-estado">${si ? `${icono('visto', 'icono icono-chico')} La hice` : 'No la hice'}</span></button></li>`;
    }).join('')}</ul>
    <div class="revision-botones">
      <button type="button" class="boton primario" data-revision="guardar">${hechas ? 'Guardar' : 'No hice ninguna'}</button>
      <button type="button" class="enlace" data-revision="despues-todas">Revisar después</button>
    </div>
  </section>`;
}

/** Los días del calendario de la pregunta: desde el lunes de la primera sesión sin registro hasta el domingo de esta
 *  semana, con lo que dice el calendario de asistencia de cada uno (registrado, hoy, planificado). */
function diasRevision(xs) {
  const f0 = hoy(), desde = sumarDias(xs[0].fecha, -((diaSemana(xs[0].fecha) + 6) % 7)), hasta = sumarDias(f0, 6 - ((diaSemana(f0) + 6) % 7));
  const info = new Map();
  for (const mes of new Set([desde.slice(0, 7), hasta.slice(0, 7)])) {
    for (const d of calendarioAsistencia(E.plan, E.sesiones, { hoy: f0, mes, marcas: E.marcasPlan || {} }).dias) info.set(d.fecha, d);
  }
  const out = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) out.push({ fecha: f, ...(info.get(f) || {}) });
  return out;
}

/** "No la hice" de esa fecha sigue abierto (sus alternativas son lo último del chat): no se vuelve a preguntar debajo. */
const abiertaEnChat = fecha => { const m = E.chat.at(-1); return m?.rol === 'coach' && (m.opciones || []).some(o => o.accion?.fecha === fecha); };

/** Guarda lo marcado en el calendario: las tocadas como hechas (sin inventar series) y las demás como no hechas, sin
 *  mover nada. Queda escrito en el chat, con botones para anotar lo hecho o recuperar lo que faltó. */
function guardarRevision(xs) {
  const hechas = xs.filter(x => marcadasRevision.has(x.fecha)), no = xs.filter(x => !marcadasRevision.has(x.fecha));
  E.marcasPlan ||= {};
  for (const x of hechas) E.marcasPlan[x.fecha] = 'hecha';
  for (const x of no) E.marcasPlan[x.fecha] = 'saltada';
  datoCambiado('calendario_asistencia');
  const de = x => `${x.foco} del ${diaCorto(x.fecha)}`;
  // Si con esto la semana quedó a medias, cómo seguir va abajo (proponerSemanaAMediasSiToca) y no se ofrece recuperar
  // cada sesión de esa semana: sumarlas a la que viene acumula más fatiga que beneficio.
  const medias = semanaMedias(), deLaSemana = x => medias?.ofrecer && sesionDe(E.plan, x.fecha)?.semana === medias.semana;
  // Y de los días que ya pasaron solo se ofrece lo mismo que en Entrenar: la pierna de esta semana de quien prioriza piernas.
  const recuperar = no.filter(x => !deLaSemana(x) && sePuedeRecuperar(sesionDe(E.plan, x.fecha), hoy())), abajo = no.some(deLaSemana);
  E.chat.push({ rol: 'persona', texto: [hechas.length && `Hice ${lista(hechas.map(de))}.`, no.length && `No hice ${lista(no.map(de))}.`].filter(Boolean).join(' ') });
  E.chat.push({ rol: 'coach', app: true,
    texto: `Anotado. ${hechas.length ? `${mayus(lista(hechas.map(de)))} ${hechas.length === 1 ? 'quedó como hecha' : 'quedaron como hechas'}, sin series anotadas. ` : ''}${no.length ? `${mayus(lista(no.map(de)))} ${no.length === 1 ? 'quedó' : 'quedaron'} sin hacer${abajo ? '. ' : ' y tu semana sigue igual. '}` : ''}${hechas.length ? 'Si quieres, anota lo que hiciste' : ''}${hechas.length && recuperar.length ? ' o recupera lo que faltó.' : recuperar.length ? 'Si quieres, recupera lo que faltó.' : hechas.length ? '.' : ''}${abajo ? `${hechas.length ? ' ' : ''}Abajo te propongo cómo seguir.` : ''}`.trim(),
    opciones: [...hechas.slice(-2).map(x => ({ etiqueta: `Anotar ${x.foco}`, accion: { tipo: 'anotar_pasado', fecha: x.fecha } })),
      ...recuperar.slice(-2).reverse().map(x => ({ etiqueta: `Recuperar ${x.foco}`, accion: { tipo: 'no_hecha', fecha: x.fecha } }))] });
  marcadasRevision = new Set(); fechasRevision = '';
  guardar();
  proponerSemanaAMediasSiToca();
}

/** Con el teclado abierto el chat se desplaza por dentro; sin teclado, la página. */
const conTeclado = () => Boolean(document.body?.classList.contains('escribiendo-coach'));
/** Cuánto falta para ver lo último del chat. */
function distanciaAlFinal() {
  const vista = $('vista-coach'), pagina = document.documentElement;
  if (!vista) return 0;
  if (conTeclado()) return vista.scrollHeight - vista.scrollTop - vista.clientHeight;
  return pagina ? pagina.scrollHeight - (window.scrollY || 0) - (window.innerHeight || 0) : 0;
}
/** Lleva a lo último del chat. */
function alFinal({ suave = false } = {}) {
  const vista = $('vista-coach');
  if (!vista) return;
  const behavior = suave && !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'smooth' : 'auto';
  if (conTeclado()) vista.scrollTo?.({ top: vista.scrollHeight, behavior });
  else if (document.documentElement) window.scrollTo?.({ top: document.documentElement.scrollHeight, behavior });
}

/** Botones para ir a ver lo que cambió. */
const irA = donde => [
  ...(donde === 'hoy' ? [{ etiqueta: 'Ver el entrenamiento de hoy', accion: { tipo: 'ir', vista: 'hoy' } }] : []),
  { etiqueta: 'Ver la semana', accion: { tipo: 'ir', vista: 'semana' } },
];
const confirmarIA = id => [{ etiqueta: 'Aceptar estos cambios', accion: { tipo: 'confirmar_ia', id } }, { etiqueta: 'Descartar', accion: { tipo: 'descartar_ia', id } }];
function opcionesMensaje(m) {
  const pendiente = m.propuesta?.id && E.chatPorTraer?.id === m.propuesta.id;
  if (pendiente || (m.estadoPropuesta === 'por_comprobar' && m.propuesta?.id)) return [
    { etiqueta: 'Revisar mi cuenta en Perfil', accion: { tipo: 'ir', vista: 'mas' } },
    ...(!pendiente || !E.chatPorTraer.confirmado ? [{ etiqueta: 'Descartar', accion: { tipo: 'descartar_ia', id: m.propuesta.id } }] : []),
  ];
  if (['aplicada', 'descartada', 'no_disponible'].includes(m.estadoPropuesta)) return null;
  // "Ver la semana" solo va con los cambios (los traen sus opciones); una respuesta común no lleva botones.
  return m.opciones?.length ? m.opciones : m.rol === 'coach' && !m.pendiente && !m.sistema && !(Array.isArray(E.plan?.dias) && !E.plan.bloqueado)
    ? [{ etiqueta: 'Completar mi perfil', accion: { tipo: 'ir', vista: 'perfil' } }] : null;
}

/** Los botones de un mensaje del coach (en el chat y bajo la nota de un ejercicio). */
const opcionesHtml = (opciones, i, ocupada) => `<div class="opciones-chat" ${ocupada ? 'aria-busy="true"' : ''}>${opciones.map((o, k) => `<button type="button" ${ocupada ? 'disabled' : ''} class="boton${['confirmar', 'confirmar_ia', 'aceptar_alternativa'].includes(o.accion?.tipo) && k === 0 ? ' primario' : ''}" data-msg="${i}" data-opcion="${k}"${o.letra ? ` aria-label="${esc(`Opción ${o.letra}: ${o.etiqueta}`)}"` : ''}>${o.letra ? `<b class="letra-opcion" aria-hidden="true">${esc(o.letra)}</b>` : ''}${esc(o.etiqueta)}</button>${o.nota ? `<span class="pequeno suave nota-opcion">${esc(o.nota)}</span>` : ''}${o.avisos?.length ? `<span class="pequeno suave">${esc(o.avisos.join(' '))}</span>` : ''}`).join('')}</div>`;

/**
 * Los ejercicios que nombra el coach, con su imagen (nucleo/ejercicios-mencionados.js): se tocan para abrir la ficha.
 * Va bajo el texto en el chat, bajo la nota de un ejercicio y en el comentario del resumen.
 */
export function mencionadosHtml(texto) {
  const ids = ejerciciosMencionados(texto, indice);
  return ids.length ? `<div class="ejs-mencionados" role="group" aria-label="Ejercicios nombrados">${ids.map(id => `<button type="button" class="ej-mencionado" data-ver-ejercicio="${esc(id)}" aria-label="${esc(`Ver ${indice.porId.get(id).nombre}`)}">${miniatura(id, 'miniatura chica')}<span>${esc(indice.porId.get(id).nombre)}</span></button>`).join('')}</div>` : '';
}

/** El texto de la IA con formato simple y seguro: párrafos, **negrita** y listas con "- ". Todo se escapa antes. */
export function textoRico(t, { conservarGuiones = false } = {}) {
  const linea = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  const bloques = [];
  // Lo que escribe el coach sale sin guiones (nucleo/sin-guiones.js); lo que escribió la persona no se toca.
  for (const l of (conservarGuiones ? String(t || '') : sinGuiones(t)).split('\n')) {
    const item = l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/), titulo = l.match(/^\s*#{1,4}\s+(.*)$/);
    if (item) { const u = bloques.at(-1); if (u?.tipo === 'ul') u.items.push(item[1]); else bloques.push({ tipo: 'ul', items: [item[1]] }); }
    else if (titulo) bloques.push({ tipo: 'h', texto: titulo[1] });
    else if (!l.trim()) bloques.push({ tipo: 'corte' });
    else { const u = bloques.at(-1); if (u?.tipo === 'p') u.texto += ' ' + l.trim(); else bloques.push({ tipo: 'p', texto: l.trim() }); }
  }
  return bloques.map(b => (b.tipo === 'ul' ? `<ul>${b.items.map(x => `<li>${linea(x)}</li>`).join('')}</ul>` : b.tipo === 'h' ? `<p><strong>${linea(b.texto)}</strong></p>` : b.tipo === 'p' ? `<p>${linea(b.texto)}</p>` : '')).join('');
}

const esperaTexto = () => (!nube.usuarioId() ? 'se envía al entrar a tu cuenta' : E.consentimientos?.ia_transferencia === false ? 'se envía al activar la IA' : 'se envía con señal');
const LETRAS_DIA = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'];
/**
 * El calendario de las opciones para una sesión que no se hizo (nucleo/sin-registro.js, calendarioNoHecha): la que
 * faltó, lo hecho, lo que viene, los días que no puedes y la letra de cada opción en el día adonde la lleva. Mientras
 * las opciones siguen abiertas, los días libres se tocan para ponerla ahí.
 */
function calendarioChatHtml(cal, i, activo) {
  const f0 = hoy();
  const celda = d => {
    const num = Number(d.fecha.slice(8));
    const clase = d.letra ? 'cal-naranjo' : d.tipo === 'faltada' ? 'cal-rojo' : d.tipo === 'hecha' ? 'cal-verde' : d.tipo === 'sesion' || d.tipo === 'saltada' ? 'cal-gris' : d.fecha === f0 ? 'cal-azul' : 'rev-libre';
    const marca = d.letra || (d.tipo === 'faltada' ? '×' : d.tipo === 'hecha' ? '✓' : d.tipo === 'sesion' ? '•' : d.tipo === 'saltada' ? '×' : d.tipo === 'no_puedo' ? '·' : d.fecha === f0 ? 'Hoy' : '');
    const que = d.tipo === 'faltada' ? `${d.foco}, la que no hiciste` : d.foco ? `${d.foco}${d.tipo === 'hecha' ? ', hecha' : d.tipo === 'saltada' ? ', saltada' : ''}` : d.tipo === 'no_puedo' ? 'no puedes entrenar' : 'libre';
    const nombre = `${mayus(diaCorto(d.fecha))}: ${d.letra ? `opción ${d.letra}, ` : ''}${que}`;
    if (activo && d.elegible) return `<button type="button" class="cal-dia cal-elegible${d.letra ? ' cal-naranjo' : d.fecha === f0 ? ' cal-azul' : ''}" data-cal-elegir="${d.fecha}" data-msg="${i}" aria-label="${esc(`Ponerla el ${diaCorto(d.fecha)}${d.letra ? ` (opción ${d.letra})` : ''}`)}"><span>${num}</span><small>${esc(d.letra || (d.fecha === f0 ? 'Hoy' : '+'))}</small></button>`;
    return `<span class="cal-dia cal-chat-dia ${clase}${d.tipo === 'saltada' ? ' tachada' : ''}" role="img" aria-label="${esc(nombre)}" title="${esc(nombre)}"><span>${num}</span><small>${esc(marca)}</small></span>`;
  };
  const tocables = activo && cal.dias.some(d => d.elegible);
  return `<div class="cal-grid rev-cal cal-opciones" role="group" aria-label="Calendario de las opciones">${LETRAS_DIA.map(l => `<span class="cal-letra" aria-hidden="true">${l}</span>`).join('')}${cal.dias.map(celda).join('')}</div>
    <p class="pequeno suave cal-leyenda-chat">× la que no hiciste · • sesión del plan · ✓ hecha · la letra es adónde la lleva cada opción${tocables ? ' · toca un día libre (+) para ponerla ahí' : ''}</p>`;
}

function burbuja(m, i) {
  // Lo que pasó (un cambio con las herramientas, deshacerlo): una línea gris centrada, con Deshacer si vale.
  if (m.sistema) return `<p id="mensaje-chat-${i}" tabindex="-1" class="linea-sistema">${esc(m.texto)}${m.deshacer ? ' · <button type="button" data-deshacer>Deshacer</button>' : ''}</p>`;
  // Mientras piensa: la forma de una respuesta, con líneas grises que brillan (no tres puntos), para que se note que viene texto.
  if (m.pendiente) return `<div id="mensaje-chat-${i}" tabindex="-1" class="burbuja coach esqueleto-coach"><span class="esqueleto" role="status" aria-label="${esc(nombreAsistente())} está escribiendo"><i></i><i></i><i></i></span></div>`;
  const opciones = opcionesMensaje(m), ocupada = decisiones.has(m);
  // semana: cómo quedaría (o quedó) la semana, día por día, con lo que cambia marcado.
  const calendario = m.calendario?.dias?.length ? calendarioChatHtml(m.calendario, i, Boolean(m.opciones?.length)) : '';
  const semana = m.semana?.length ? `<ul class="semana-chat">${m.semana.map(d => `<li class="${d.libre ? 'libre' : d.cambio ? 'cambia' : ''}"><span class="num">${esc(diaCorto(d.fecha))}</span><strong>${esc(d.foco)}</strong>${d.cambio ? `<small>${esc(d.cambio)}</small>` : ''}</li>`).join('')}</ul>` : '';
  // Las notas de una sesión y la revisión semanal se escribieron solas: llevan su etiqueta y el mismo formato del coach.
  const etiqueta = m.tipo === 'sesion' ? 'Tu sesión' : m.tipo === 'nota' ? 'Nota de la sesión' : m.tipo === 'revision' ? 'Revisión semanal' : m.tipo === 'descarga' ? 'Propuesta de descarga' : m.tipo === 'semana_a_medias' ? 'Semana a medias' : m.tipo === 'pausa' ? 'De vuelta' : '';
  // Lo hablado sobre un ejercicio, en la sesión o aquí, lleva su nombre: el historial es uno solo, pero se ve de qué trata.
  const temas = m.rol === 'persona' ? (m.ejercicio_ids || (indice.porId?.has(m.notaEj?.id) ? [m.notaEj.id] : [])) : [];
  const fechaSesion = m.notaEj?.fecha || m.desdeEj?.fecha;
  const sobre = !etiqueta && (temas.length || fechaSesion) ? `<span class="tipo-mensaje tema-mensaje">${icono('pesa', 'icono icono-chico')} ${esc([temas.length ? `Sobre ${temas.map(id => indice.porId.get(id)?.nombre || id).join(' y ')}` : '', fechaSesion ? `en la sesión del ${diaCorto(fechaSesion)}` : ''].filter(Boolean).join(', '))}</span>` : '';
  const cabeza = sobre || etiqueta ? `${sobre}${etiqueta ? `<span class="tipo-mensaje">${icono(m.tipo === 'revision' || m.tipo === 'descarga' || m.tipo === 'semana_a_medias' || m.tipo === 'pausa' ? 'calendario' : m.tipo === 'sesion' ? 'pesa' : 'lapiz', 'icono icono-chico')} ${etiqueta}${m.porEnviar ? ` · ${esperaTexto()}` : ''}</span>` : ''}` : '';
  // Lo escrito sin señal: el mensaje queda a la vista, más tenue, con "En espera" debajo.
  const espera = m.porEnviar && !etiqueta ? `<span class="estado-envio">En espera · ${esperaTexto()}</span>` : '';
  return `<div id="mensaje-chat-${i}" tabindex="-1" class="burbuja ${m.rol}${llegadasRecien.delete(m) ? ' llega' : ''}${etiqueta ? ' automatico' : ''}${espera ? ' en-espera' : ''}${m.propuesta ? ' con-propuesta' : ''}">${cabeza}<div class="texto-chat">${m.rol === 'coach' || etiqueta ? textoRico(m.texto, { conservarGuiones: m.rol !== 'coach' }) : esc(m.texto)}${m.enlace ? ` <a class="enlace" href="${esc(m.enlace)}" target="_blank" rel="noopener">Ver videos</a>` : ''}</div>${m.rol === 'coach' ? mencionadosHtml(m.texto) : ''}${calendario}${semana}${m.propuesta ? propuestaChatHtml({ ...m.propuesta, estado: m.estadoPropuesta || m.propuesta.estado, recien: aplicadasRecien.delete(m) }) : ''}${opciones?.length ? opcionesHtml(opciones, i, ocupada) : ''}${m.rol === 'coach' && i === E.chat.length - 1 && E.chat[i - 1]?.porVoz ? `<div class="voz-acciones" role="group" aria-label="Responder"><button type="button" class="boton secundario" data-voz-otro>${icono('microfono', 'icono icono-chico')} Otro audio</button><button type="button" class="boton secundario" data-voz-escribir>${icono('lapiz', 'icono icono-chico')} Escribir</button></div>` : ''}${m.deshacer ? '<button type="button" class="enlace deshacer-chat" data-deshacer>Deshacer</button>' : ''}${m.sugerencias?.length && i === E.chat.length - 1 ? `<div class="chips respuestas-rapidas" role="group" aria-label="Respuestas rápidas">${m.sugerencias.map(x => `<button type="button" class="sugerencia">${esc(x)}</button>`).join('')}</div>` : ''}</div>${espera}`;
}

/**
 * Lo que va a la IA como conversación anterior. Lo que escribe la app (aceptaste, no se pudo guardar, sin cuenta) va
 * como aviso de la app y no como mensaje del coach: la IA lo tomaba como dicho por ella y, ante un "ok", volvía a armar
 * la misma propuesta. Las líneas grises de las herramientas y lo que espera salir no van.
 */
export function historialParaIA(previos) {
  return previos.filter(m => !m.pendiente && !m.porEnviar && !m.sistema).slice(-7)
    .map(m => (m.app ? { rol: 'persona', texto: `(Aviso de la app, no lo escribió nadie) ${m.texto}`.slice(0, 4000) } : { rol: m.rol, texto: m.texto.slice(0, 4000) }));
}

// Un sí escrito justo después de una propuesta: es tocar "Aceptar estos cambios", sin otra vuelta a la IA.
const AFIRMATIVAS = new Set(['ok', 'oka', 'okey', 'oki', 'okay', 'si', 'sip', 'dale', 'ya', 'listo', 'bueno', 'perfecto', 'de acuerdo', 'acepto',
  'aceptar', 'hazlo', 'va', 'vale', 'ok dale', 'si dale', 'dale si', 'ya dale', 'si acepto', 'si hazlo', 'si por favor', 'si porfa', 'ok gracias',
  'si gracias', 'dale gracias', 'acepto los cambios', 'aceptar estos cambios', 'si acepto los cambios', 'ok acepto', 'perfecto gracias']);
const comoFrase = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
function propuestaAbiertaPara(texto) {
  if (!AFIRMATIVAS.has(comoFrase(texto))) return null;
  const msg = E.chat.at(-1);
  if (msg?.rol !== 'coach' || !msg.propuesta?.id || decisiones.has(msg)) return null;
  const op = opcionesMensaje(msg)?.find(o => o.accion?.tipo === 'confirmar_ia' && o.accion.id === msg.propuesta.id);
  return op ? { msg, op } : null;
}
async function aceptarConTexto({ msg, op }, texto, ir, borrador) {
  const estado = E, usuario = nube.usuarioId();
  if (borrador.texto.trim() === texto.trim()) { borrador.texto = E.borradorChat = ''; const campo = $('mensaje'); if (campo?.isConnected) { campo.value = ''; crecer(campo); } }
  decisiones.add(msg);
  try {
    const aceptada = await decidir(op.accion, texto, ir);
    if (E !== estado || usuario !== nube.usuarioId()) return false;
    if (aceptada) { msg.opciones = null; msg.estadoPropuesta = 'aplicada'; aplicadasRecien.add(msg); }
    else if (E.chatPorTraer?.id === op.accion.id) msg.estadoPropuesta = 'por_comprobar';
    guardar();
    return aceptada;
  } finally { decisiones.delete(msg); if (E === estado && $('vista-coach')?.isConnected) actualizarChat(ir, { respuesta: true, seguir: true }); }
}

/** Con una sesión empezada, la sesión como está en este teléfono, para mandarla junto al mensaje del chat: el servidor
 *  solo conoce el plan guardado y no ve lo que se cambió ni lo que ya se hizo (nucleo/sesion-en-curso.js). Va en un
 *  campo aparte del mensaje. Solo en el chat normal; '' si no hay sesión. */
function sesionParaChat(modo) {
  try {
    if (modo !== 'chat' || !sesionEnCurso()) return '';
    const f = fechaSesionActiva(E, hoy()), dia = sesionDe(E.plan, f);
    const inicio = E.inicioSesion?.[f], minutos = inicio ? msActivos({ inicio: new Date(inicio).getTime(), pausa: E.pausas?.[f] || null, ahora: Date.now() }) / 6e4 : null;
    return resumenSesionEnCurso(dia, E.registro[f] || {}, { nombreDe: e => e.nombre || indice.porId.get(e.ejercicio_id)?.nombre || 'Ejercicio', minutos: minutos > 0 && minutos < 600 ? minutos : null });
  } catch { return ''; }
}
/** existente: un mensaje que ya está en el chat esperando salir (nota de sesión o revisión semanal). */
async function enviar(texto, ir, archivo = null, { existente = null } = {}) {
  recuperarConsultaInterrumpida();
  if (E.chat.some(m => m.pendiente)) { if (!existente) avisar('Hay una consulta en curso. Puedes seguir escribiendo mientras termina.'); return false; }
  if (archivo && !nube.conectado()) { avisar('Entra a tu cuenta en Perfil para revisar este archivo. Se conserva aquí mientras mantengas la app abierta.'); return false; }
  const estado = E, usuario = nube.usuarioId();
  const borrador = borradorChat();
  const abierta = !existente && !archivo && propuestaAbiertaPara(texto);
  if (abierta) return aceptarConTexto(abierta, texto, ir, borrador);
  let completada = true, consulta;
  const persona = existente || { rol: 'persona', texto, t: Date.now() };
  // De qué ejercicio habla (nucleo/tema-chat.js): lo que se escribe en Coach se marca por los nombres completos que trae
  // o hereda el de la pregunta anterior; el chip "Sobre: X" de la caja deja verlo y quitarlo antes de mandar.
  if (!existente && !persona.ejercicio_ids) {
    const anterior = [...E.chat].reverse().find(m => m.rol === 'persona' && !m.app);
    const ids = etiquetarMensaje(texto, { anterior, indice, quitado: Boolean(borrador.sinTema) });
    if (ids.length) persona.ejercicio_ids = ids;
    borrador.sinTema = false;
    // Dictado (app/dictado.js): la IA sabe que puede traer nombres mal entendidos; tras "Otro audio" o "Escribir" bajo
    // una propuesta, que cambie solo lo dicho.
    if (borrador.porVoz || borrador.otroAudio) {
      if (borrador.porVoz) persona.porVoz = true;
      if (!persona.paraIA) persona.paraIA = borrador.porVoz ? paraIADictado(texto, { otro: Boolean(borrador.otroAudio) }) : `(Sobre tu propuesta anterior: cambia solo esto y deja lo demás igual) ${texto}`;
    }
    borrador.porVoz = false; borrador.otroAudio = false;
  }
  if (existente) delete existente.porEnviar; else E.chat.push(persona);
  persona.consulta ||= typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
  const modo = existente?.modo || (E.chatModo === 'plan' ? 'plan' : 'chat');
  // Como en Mensajes: al enviar, el campo queda vacío de inmediato. Si la consulta falla, lo escrito vuelve al campo.
  const vaciado = !existente && (nube.conectado() || iaSinCuenta()) && borrador.texto.trim() === texto.trim() && Boolean(texto.trim());
  if (vaciado) { borrador.texto = E.borradorChat = ''; const campo = $('mensaje'); if (campo?.isConnected) { campo.value = ''; crecer(campo); } const tema = $('tema-pildora'); if (tema) tema.hidden = true; }
  const enVista = () => Boolean($('vista-coach')?.isConnected);
  // El chat es siempre con IA: las reglas de Entreno son una herramienta de la IA en el servidor. Sin cuenta o sin
  // señal no hay coach; se explica qué falta.
  const r = { requiere_ia: true, texto: !nube.hay() || !nube.usuarioId() ? 'El coach con IA necesita tu cuenta: entra en Perfil, Ajustes, Cuenta. Tu plan explicado se abre sin cuenta en ＋, Explícame mi plan.' : 'No hay conexión: el coach con IA responde cuando vuelva la señal. Lo que escribiste queda aquí.' };
  if (nube.conectado() && sinSenal()) {
    // Sin señal: queda en espera en el chat y sale solo al volver la conexión (procesarColaCoach).
    persona.porEnviar = true;
    if (!existente && borrador.texto.trim() === texto.trim()) borrador.texto = E.borradorChat = '';
    if (!existente && archivo && borrador.archivo === archivo) borrador.archivo = null;
    guardar(); avisoChat();
    if (enVista()) actualizarChat(ir);
    return false;
  }
  if (nube.conectado()) {
    const mensaje = { rol: 'coach', texto: 'Pensando…', pendiente: true, consulta: persona.consulta, desde: Date.now() };
    consulta = consultaActual = { estado, usuario, mensaje };
    E.chat.splice(E.chat.indexOf(persona) + 1, 0, mensaje);
    guardar();
    if (enVista()) actualizarChat(ir);
    try {
      // En el chat, lo anterior va según el tema: los mensajes de ese ejercicio, o los generales (nucleo/tema-chat.js).
      const previos = E.chat.slice(0, E.chat.indexOf(persona)), temas = modo === 'chat' ? temasDe(persona) : [];
      const historial = modo === 'chat' ? historialParaTema(previos, temas) : historialParaIA(previos);
      const sesionFecha = persona.notaEj?.fecha || persona.desdeEj?.fecha || null;
      // Sobre un ejercicio, la sesión completa no va: el mensaje ya trae lo hecho en ese ejercicio y el servidor suma sus cargas.
      const ia = await nube.chat(persona.paraIA || texto, historial, archivo ? { tipo: archivo.tipo, texto: archivo.texto } : null, modo, persona.consulta, temas.length ? '' : sesionParaChat(modo),
        { ejercicio_ids: temas, texto_visible: persona.paraIA ? persona.texto : '', sesion_fecha: sesionFecha });
      if (E !== estado || usuario !== nube.usuarioId()) return false;
      if (ia.estado === 'pensando') { consultaActual = null; esperarRespuesta(mensaje); return false; } // ya la estaba respondiendo
      E.chat = E.chat.filter(m => m !== mensaje);
      if (existente && ia.requiere_permiso) {
        // Sin el permiso de la IA, la nota queda a la vista esperando; se manda al activarlo.
        existente.porEnviar = true; E.consentimientos.ia_transferencia = false; guardar();
        if (enVista()) { actualizarChat(ir, { respuesta: true }); revisarEstadoChat(ir); }
        return false;
      }
      completada = !ia.requiere_ia && !ia.requiere_permiso && !ia.motivo;
      const pidePermiso = ia.requiere_permiso ? { app: true, opciones: [{ etiqueta: 'Activar el chat y enviar', accion: { tipo: 'activar_chat', consulta: persona.consulta } }] } : {};
      E.chat.splice(E.chat.indexOf(persona) + 1, 0, { rol: 'coach', t: Date.now(), ...(persona.ejercicio_ids ? { ejercicio_ids: persona.ejercicio_ids } : {}), texto: ia.texto || r.texto, propuesta: ia.propuesta || null, opciones: ia.propuesta ? confirmarIA(ia.propuesta.id) : ia.opciones || null, sugerencias: ia.sugerencias || null, enlace: ia.enlace || null, ...(persona.sesionId ? { sesionId: persona.sesionId } : {}), ...pidePermiso });
      llegadasRecien.add(E.chat[E.chat.indexOf(persona) + 1]);
      if (!enVista()) { E.chatSinLeer = true; marcarNovedadCoach(); }
      else if (ia.requiere_permiso) revisarEstadoChat(ir);
    } catch (e) {
      if (E !== estado || usuario !== nube.usuarioId()) return false;
      completada = false;
      // La red se cortó o el servidor tardó (un 504 llega sin CORS: también es TypeError): la consulta pudo llegar y
      // el servidor la termina igual. Se espera su respuesta guardada en vez de darla por perdida o reenviarla.
      if (!sinSenal() && (e?.name === 'TypeError' || [502, 503, 504, 546].includes(e?.status))) {
        if (consultaActual === consulta) consultaActual = null;
        guardar(); esperarRespuesta(mensaje);
        return false;
      }
      E.chat = E.chat.filter(m => m !== mensaje);
      // Lo que salió solo, o lo que no salió por falta de señal, vuelve a esperar; otros errores se muestran.
      if (existente) { existente.porEnviar = true; pausarCola(); }
      else if (sinSenal() || e?.name === 'TypeError') { // fetch sin red: "Failed to fetch"
        persona.porEnviar = true; pausarCola();
        if (borrador.texto.trim() === texto.trim()) borrador.texto = E.borradorChat = '';
      }
      else E.chat.push({ rol: 'coach', app: true, texto: `No pude completar la consulta. Se conserva lo escrito y el archivo para que decidas cuándo reintentar. ${e.message}` });
    } finally { if (consultaActual === consulta) consultaActual = null; }
  } else if (existente) {
    existente.porEnviar = true; guardar(); return false;
  } else {
    // Sin cuenta o sin señal: se dice qué falta y lo escrito queda en el borrador.
    completada = false;
    // El mismo mensaje enviado otra vez (lo escrito sigue en el campo): no se repite el par, solo se avisa.
    const antes = E.chat.at(-3), aviso = E.chat.at(-2);
    if (aviso?.app && aviso.texto === r.texto && antes?.rol === 'persona' && antes.texto === texto) { E.chat.pop(); avisar(r.texto); }
    else E.chat.push({ rol: 'coach', app: true, texto: r.texto, ...(!nube.usuarioId() ? { opciones: [{ etiqueta: 'Entrar a mi cuenta', accion: { tipo: 'ir', vista: 'mas' } }] } : {}) });
  }
  if (completada && !existente) {
    if (borrador.texto.trim() === texto.trim()) borrador.texto = E.borradorChat = '';
    if (archivo && borrador.archivo === archivo) borrador.archivo = null;
  } else if (vaciado && !iaSinCuenta() && !persona.porEnviar && !borrador.texto) borrador.texto = E.borradorChat = texto;
  guardar(); avisoChat();
  if (enVista()) actualizarChat(ir, { respuesta: true });
  return completada;
}

/** Avisa a otras pantallas (el resumen de la sesión) que el chat cambió. */
const avisoChat = () => { if (typeof document !== 'undefined') document.dispatchEvent?.(new Event('coach-chat')); };

/** El comentario del coach para una sesión guardada (lo pide el resumen, app/resumen.js): sale como mensaje de la
 *  sesión; si no hay señal, queda en espera. La respuesta lleva el mismo sesionId. */
export function pedirComentarioSesion(sesion, paraIA) {
  if (E.chat.some(m => m.rol === 'persona' && m.sesionId === sesion.id)) return;
  E.chat.push({ rol: 'persona', texto: `¿Cómo me fue en ${sesion.titulo || 'la sesión'} del ${diaCorto(sesion.fecha)}?`, paraIA, tipo: 'sesion', modo: 'nota', sesionId: sesion.id, porEnviar: true });
  guardar(); avisoChat(); pintarChat(); procesarColaCoach();
}
// Al volver la señal, sale lo que quedó en espera.
if (typeof window !== 'undefined') window.addEventListener('online', () => procesarColaCoach({ forzar: true }));

async function revisarEstadoChat(ir) {
  if (!nube.conectado()) return;
  const out = $('estado-chat'), usuario = nube.usuarioId(), estado = E;
  try {
    const r = await nube.estadoChat();
    if (E !== estado || usuario !== nube.usuarioId()) return;
    // El permiso puede venir de otro teléfono: así la cola de notas sabe si puede salir.
    if (r.disponible && E.consentimientos.ia_transferencia !== r.autorizado) { E.consentimientos.ia_transferencia = r.autorizado; guardar(); if (r.autorizado) procesarColaCoach(); }
    if (!out.isConnected) return;
    if (!r.disponible) out.textContent = estadoChatTexto = 'IA sin activar';
    else if (r.autorizado) {
      // Todo anda: sin texto (desactivar la IA está en el menú ⋯).
      estadoChatTexto = null; out.textContent = '';
    } else {
      estadoChatTexto = null;
      out.innerHTML = '<button class="enlace" id="ver-permiso-chat">Activar IA</button>';
      const panel = $('permisos-chat');
      panel.innerHTML = '<h2 id="permiso-chat-titulo" tabindex="-1">Chat con OpenAI</h2><p>Para usar IA, tus mensajes, archivos TXT y los datos necesarios de tu plan, historial, preferencias, suplementos y bienestar se envían a OpenAI cuando los consultes. Las lesiones requieren además tu permiso de salud. Tú aceptas cada cambio.</p><button class="boton" id="activar-chat">Permitir el chat con OpenAI</button><p id="permiso-chat-error" role="status"></p>';
      $('ver-permiso-chat').onclick = () => {
        if (E !== estado || usuario !== nube.usuarioId() || !panel.isConnected) return;
        panel.hidden = false; panel.scrollIntoView({ block: 'end', behavior: 'instant' });
        $('permiso-chat-titulo').focus({ preventScroll: true });
      };
      $('activar-chat').onclick = async ev => { ev.currentTarget.disabled = true; try { await nube.consentirChat(); if (E !== estado || usuario !== nube.usuarioId()) return; E.consentimientos.ia_transferencia = true; guardar(); if (panel.isConnected && out.isConnected) vistaCoach(ir); } catch { if (E === estado && usuario === nube.usuarioId() && panel.isConnected) { $('permiso-chat-error').textContent = 'No pude registrar el permiso. Reintenta con señal.'; ev.currentTarget.disabled = false; } } };
    }
  } catch { if (out.isConnected) out.textContent = ''; }
}
