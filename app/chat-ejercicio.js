// "Hablar con Cami" desde un ejercicio de la sesión (pedido el 15 de diciembre de 2026, opción B con el chip de la C):
// una hoja desde abajo con la conversación de hoy sobre ese ejercicio, lo que pide el plan, un chip "Sobre: ejercicio"
// que se puede quitar y una caja que se vacía al mandar. La nota para el entrenador queda aparte, bajo el ejercicio.
// Todo va al mismo historial del Coach (app/coach-ui.js: mandarAlCoach), marcado con el ejercicio (nucleo/tema-chat.js).
import { E, esc } from './comun.js';
import { abrirHoja, cerrarHoja } from './hoja.js';
import { icono } from './iconos.js';
import { mandarAlCoach, respuestaCoachHtml, elegirOpcionNota } from './coach-ui.js';
import { nombreAsistente, imagenAsistente } from './cuestionario.js';
import { hiloDeEjercicio, estadoDelHilo } from '../nucleo/tema-chat.js';
import * as nube from './nube.js';

const cara = pose => `<span class="coach-avatar" aria-hidden="true">${imagenAsistente(pose, 'asistente-mini')}</span>`;
const sinMarcas = t => String(t || '').replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();
const ID_VALIDO = /^[a-z0-9_-]{1,80}$/;

/** Lo que dice la persona en el hilo: lo escrito (sin el "Face pull:" que se agrega para el Coach). */
const textoPersona = m => m.notaEj?.nota || m.texto;

/** La conversación de un ejercicio en la hoja: lo enviado a la derecha y las respuestas con sus botones. */
export function hiloHtml(f, ids) {
  const hilo = hiloDeEjercicio(E.chat || [], { fecha: f, ids }), quien = esc(nombreAsistente());
  if (!hilo.length) return nube.hay() && !nube.usuarioId()
    ? `<p class="chat-ej-vacio pequeno">Para que ${quien} te responda tienes que entrar a tu cuenta. Sin cuenta, lo que escribas queda en cola.</p><button type="button" class="boton" data-entrar-cuenta>Entrar a mi cuenta</button>`
    : `<p class="chat-ej-vacio pequeno suave">Pregúntale lo que necesites de este ejercicio: el peso, la técnica, una molestia. Responde aquí, entre series.</p>`;
  const ultimoCoach = [...hilo].reverse().find(k => E.chat[k]?.rol === 'coach' && !E.chat[k].pendiente);
  return hilo.map(k => {
    const m = E.chat[k];
    if (m.rol === 'persona') return `<p class="nota-enviada">${m.porEnviar ? '<span class="sr-only">En cola: </span>' : '<span class="sr-only">Enviaste: </span>'}${esc(textoPersona(m))}</p>${m.porEnviar ? `<p class="nota-estado chat-ej-cola">${!nube.usuarioId() ? `En cola: ${quien} responde cuando entres a tu cuenta.` : 'En cola: sale sola cuando haya señal.'}</p>` : ''}`;
    if (m.pendiente) return `<div class="nota-coach esperando" role="status">${cara('pensando')}<div class="nota-globo"><span class="escribiendo" aria-hidden="true"><i></i><i></i><i></i></span><p class="nota-estado">${quien} está respondiendo. Sigue con tu serie: la respuesta queda aquí.</p></div></div>`;
    return `<div class="nota-coach">${cara('explica')}<div class="nota-globo">${respuestaCoachHtml(k, { sugerencias: k === ultimoCoach && k === hilo.at(-1) })}</div></div>`;
  }).join('') + (E.chat[hilo.at(-1)]?.rol === 'persona' && !E.chat[hilo.at(-1)].porEnviar ? `<div class="nota-coach esperando" role="status">${cara('pensando')}<div class="nota-globo"><span class="escribiendo" aria-hidden="true"><i></i><i></i><i></i></span><p class="nota-estado">${quien} está respondiendo.</p></div></div>` : '');
}

/**
 * Bajo el ejercicio, una sola línea con lo último de su conversación, que abre la hoja. Así la tabla de series no baja.
 */
export function resumenHiloHtml(f, ids, idBoton) {
  const r = estadoDelHilo(E.chat || [], hiloDeEjercicio(E.chat || [], { fecha: f, ids })), quien = esc(nombreAsistente());
  if (r.estado === 'sin') return '';
  const texto = r.estado === 'cola' ? 'Tu mensaje está en cola: sale solo cuando haya señal.'
    : r.estado === 'pensando' ? `${nombreAsistente()} está respondiendo. Sigue con tu serie.`
      : sinMarcas(r.texto).slice(0, 120) + (sinMarcas(r.texto).length > 120 ? '…' : '');
  return `<button type="button" class="chat-ej-resumen${r.estado === 'pensando' ? ' esperando' : ''}" data-hablar="${esc(idBoton)}" aria-label="${esc(`Ver la conversación con ${nombreAsistente()} sobre este ejercicio`)}">${cara(r.estado === 'respondida' ? 'explica' : 'pensando')}<span class="chat-ej-resumen-texto">${r.estado === 'respondida' ? `<strong>${quien}:</strong> ` : ''}${esc(texto)}</span><span class="chat-ej-ver">${r.mensajes > 2 ? `${r.mensajes} mensajes` : 'Ver'}</span></button>`;
}

/**
 * Abre la hoja del ejercicio.
 * @param f            fecha de la sesión
 * @param id           el id del ejercicio en la sesión (app/hoy.js: idDe)
 * @param ids          los ids con que se ve su conversación (con los del ejercicio que reemplazó un ajuste en vivo)
 * @param ejercicioId  el id del catálogo, para marcar el tema (null en un ejercicio indicado por un profesional)
 * @param nombre       cómo se llama, para el título y el chip
 * @param contexto     una línea con la semana, lo que pide el plan y lo hecho hoy
 * @param armarMensaje (texto) => {texto, paraIA} con lo hecho hoy y lo que muestra la tabla (nucleo/nota-al-coach.js)
 * @param ir           para los botones que navegan
 * @param alMandar     al mandar algo: la sesión vuelve a mirar el chat para poner al día la línea bajo el ejercicio
 * @param alCambiar    repinta la sesión (un botón de la respuesta pudo cambiar el plan, o llegó un peso para la tabla)
 */
export function abrirChatEjercicio({ f, id, ids, ejercicioId, nombre, contexto, armarMensaje, ir, alCambiar, alMandar, volver }) {
  const quien = nombreAsistente();
  let conTema = true, vigia = null, pintado = '';
  const chip = () => conTema
    ? `<span class="adjunto-pildora tema-pildora">${icono('pesa', 'icono icono-chico')}<span>Sobre: ${esc(nombre)}</span><button type="button" data-quitar-tema aria-label="Quitar el ejercicio: va como pregunta general">${icono('cerrar', 'icono icono-chico')}</button></span>`
    : `<button type="button" class="enlace chat-ej-poner" data-poner-tema>Pregunta general. Volver a hablar de ${esc(nombre)}</button>`;
  abrirHoja({
    titulo: `${quien} · ${nombre}`, volver, opciones: [], alElegir: () => {},
    contenido: `<div class="chat-ej">
      ${contexto ? `<p class="chat-ej-contexto pequeno">${esc(contexto)}</p>` : ''}
      <div class="chat-ej-hilo" data-sin-arrastre aria-live="polite">${hiloHtml(f, ids)}</div>
      <form class="chat-ej-caja coach-campo" data-sin-arrastre>
        <div class="coach-entrada"><div data-chip>${chip()}</div>
          <div class="fila-entrada"><textarea rows="1" maxlength="500" data-chat-ej placeholder="Escríbele a ${esc(quien)}" aria-label="${esc(`Mensaje a ${quien} sobre ${nombre}`)}"></textarea><button type="submit" class="coach-enviar" data-enviar-ej aria-label="Enviar" disabled>${icono('enviar')}</button></div>
        </div>
      </form>
    </div>`,
  });
  const hoja = document.querySelector('#hoja .hoja');
  if (!hoja) return;
  hoja.classList.add('hoja-chat-ej');
  hoja.addEventListener('click', ev => { if (ev.target.closest('[data-entrar-cuenta]')) { cerrarHoja(); ir('mas', { panel: 'cuenta' }); } });
  const caja = hoja.querySelector('[data-chat-ej]'), enviar = hoja.querySelector('[data-enviar-ej]'), hiloEl = hoja.querySelector('.chat-ej-hilo');
  const abajo = () => { hiloEl.lastElementChild?.scrollIntoView?.({ block: 'end' }); };
  const pintar = () => {
    const h = hiloHtml(f, ids);
    if (h === pintado) return;
    pintado = h; hiloEl.innerHTML = h; abajo();
  };
  pintado = hiloEl.innerHTML; abajo();
  const crecer = () => { caja.style.height = 'auto'; caja.style.height = `${Math.min(caja.scrollHeight, 140)}px`; enviar.disabled = !caja.value.trim(); };
  caja.addEventListener('input', crecer);
  // Mientras la hoja está abierta, la conversación se pone al día sola (llega la respuesta, sale lo que estaba en cola).
  vigia = setInterval(() => { if (!hoja.isConnected || !document.getElementById('hoja')?.contains(hoja)) { clearInterval(vigia); return; } pintar(); }, 1000);
  const mandar = texto => {
    const limpio = String(texto || '').trim().slice(0, 500);
    if (!limpio) return;
    if (conTema) {
      const m = armarMensaje(limpio);
      if (!m) return;
      mandarAlCoach({ texto: m.texto, paraIA: m.paraIA, modo: 'chat', tipo: 'nota_ejercicio', notaEj: { fecha: f, id, nota: limpio }, ejercicioIds: ejercicioId && ID_VALIDO.test(ejercicioId) ? [ejercicioId] : [] });
    } else {
      // Sin el chip: pregunta general. Queda en esta hoja para leer la respuesta, pero a la IA va como cualquier mensaje del Coach.
      mandarAlCoach({ texto: limpio, modo: 'chat', tipo: 'chat', desdeEj: { fecha: f, id }, ejercicioIds: [] });
    }
    alMandar?.();
    pintar();
  };
  hoja.querySelector('form').addEventListener('submit', ev => {
    ev.preventDefault();
    const t = caja.value;
    // Como en Mensajes: al mandar, la caja queda vacía.
    caja.value = ''; crecer();
    mandar(t);
    caja.focus();
  });
  caja.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && matchMedia('(hover: hover)').matches) { ev.preventDefault(); hoja.querySelector('form').requestSubmit(); } });
  hoja.addEventListener('click', async ev => {
    const b = ev.target.closest('button');
    if (!b || b.disabled) return;
    if (b.matches('[data-quitar-tema], [data-poner-tema]')) {
      conTema = b.matches('[data-poner-tema]');
      hoja.querySelector('[data-chip]').innerHTML = chip();
      return caja.focus();
    }
    if (b.dataset.verEjercicio) { cerrarHoja(); return ir('ejercicio', { id: b.dataset.verEjercicio, desde: 'hoy' }); }
    if (b.dataset.notaSugerencia) return mandar(b.dataset.notaSugerencia);
    if (b.dataset.opcion == null) return;
    hiloEl.querySelectorAll('.opciones-chat button').forEach(x => { x.disabled = true; });
    const quedo = await elegirOpcionNota(Number(b.dataset.msg), Number(b.dataset.opcion), (...a) => { cerrarHoja(); ir(...a); }, { fecha: f, id });
    pintado = ''; pintar();
    if (quedo) alCambiar?.();
  });
}
