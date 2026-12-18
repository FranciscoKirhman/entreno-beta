// El micrófono de la caja del Coach (opción A, "Micrófono 2", 15 de diciembre de 2026): lo que se dice se va escribiendo
// en la caja mientras se habla, con pausa para seguir hablando, y queda para corregir antes de mandar.
// Usa el dictado del navegador (SpeechRecognition): gratis y en vivo. Donde no existe (o falla, como puede pasar en la
// app instalada en el iPhone), queda el micrófono del teclado, que también escribe en la caja.
// Pendiente: el dictado de OpenAI (gpt-live-transcribe), con nombres de ejercicios como pista (docs/05-pendientes.md).
import { unirDictado, tiempoDictado, MAX_DICTADO_MS } from '../nucleo/dictado.js';

const Reconocedor = () => (typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null);
export const dictadoDisponible = () => Boolean(Reconocedor());

/**
 * Prepara el dictado sobre una caja de texto.
 * @param campo     el textarea donde se escribe
 * @param barra     el recuadro con el tiempo, lo que se está entendiendo y los botones (Cancelar, Pausa, Listo)
 * @param alCambiar (texto) cada vez que cambia lo escrito, para guardar el borrador y encender la flecha
 * @param avisar    (texto) un aviso de una línea bajo la caja
 * @param alTerminar al cerrar la barra (Listo o Cancelar)
 */
export function prepararDictado({ campo, barra, alCambiar, avisar, alTerminar }) {
  let rec = null, estado = 'quieto', base = '', dicho = '', inicial = '', usadoMs = 0, desde = 0, reloj = null;
  const $b = sel => barra.querySelector(sel);
  const parcial = $b('[data-dictado-parcial]'), tiempo = $b('[data-dictado-tiempo]'), pausa = $b('[data-dictado-pausa]');
  const ms = () => usadoMs + (estado === 'escuchando' ? Date.now() - desde : 0);
  const pintar = () => {
    tiempo.textContent = tiempoDictado(ms());
    pausa.textContent = estado === 'escuchando' ? 'Pausa' : 'Seguir hablando';
    barra.classList.toggle('en-pausa', estado !== 'escuchando');
  };
  const escribir = (enCurso = '') => {
    // Un resultado que llega tarde, cuando ya se cerró la barra o se mandó el mensaje, no vuelve a llenar la caja.
    if (estado === 'quieto') return;
    campo.value = unirDictado(base, dicho);
    parcial.textContent = enCurso;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    alCambiar?.(campo.value);
  };
  // Se sueltan todos los avisos del reconocedor antes de detenerlo: el navegador puede entregar un último resultado
  // después de stop(), y ese texto volvía a la caja ya enviada (revisión del 18 de diciembre de 2026).
  const parar = () => { if (rec) { const r = rec; rec = null; r.onend = null; r.onresult = null; r.onerror = null; try { r.stop(); } catch { /* ya estaba detenido */ } } clearInterval(reloj); };
  const pausar = (motivo = '') => {
    if (estado === 'escuchando') usadoMs += Date.now() - desde;
    estado = 'pausa'; parar(); parcial.textContent = ''; pintar();
    if (motivo) avisar?.(motivo);
  };
  const escuchar = () => {
    const R = Reconocedor();
    if (!R) return false;
    if (ms() >= MAX_DICTADO_MS) { pausar('Llegaste a los 2 minutos. Revisa el texto y mándalo.'); return true; }
    base = campo.value; dicho = '';
    rec = new R();
    rec.lang = 'es-CL'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = ev => {
      let enCurso = '';
      for (let k = ev.resultIndex; k < ev.results.length; k++) {
        const r = ev.results[k];
        if (r.isFinal) dicho = `${dicho} ${r[0].transcript}`; else enCurso += r[0].transcript;
      }
      escribir(enCurso.trim());
    };
    rec.onerror = ev => {
      if (ev.error === 'no-speech' || ev.error === 'aborted') return;
      pausar(ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
        ? 'Activa el micrófono para Entreno en los ajustes del teléfono, o dicta con el micrófono del teclado.'
        : 'No pude escuchar. Toca Seguir hablando o dicta con el micrófono del teclado.');
    };
    // El navegador corta solo tras un silencio: mientras no se haya pausado, sigue escuchando.
    rec.onend = () => { if (estado === 'escuchando') { usadoMs += Date.now() - desde; rec = null; desde = Date.now(); escuchar(); } };
    try { rec.start(); } catch { pausar('No pude abrir el micrófono. Dicta con el micrófono del teclado.'); return true; }
    estado = 'escuchando'; desde = Date.now();
    clearInterval(reloj);
    reloj = setInterval(() => { if (!barra.isConnected) return cerrar(); if (ms() >= MAX_DICTADO_MS) pausar('Llegaste a los 2 minutos. Revisa el texto y mándalo.'); else pintar(); }, 250);
    pintar();
    return true;
  };
  const cerrar = () => { estado = 'quieto'; parar(); barra.hidden = true; parcial.textContent = ''; alTerminar?.(); };
  pausa.onclick = () => (estado === 'escuchando' ? pausar() : escuchar());
  $b('[data-dictado-listo]').onclick = () => { cerrar(); campo.focus(); };
  $b('[data-dictado-cancelar]').onclick = () => { cerrar(); campo.value = inicial; campo.dispatchEvent(new Event('input', { bubbles: true })); alCambiar?.(inicial); };
  return {
    activo: () => estado !== 'quieto',
    /** Empieza a escuchar. Devuelve false si el navegador no dicta (queda el micrófono del teclado). */
    empezar() {
      if (estado !== 'quieto') return true;
      inicial = campo.value; usadoMs = 0; barra.hidden = false;
      if (!escuchar()) { barra.hidden = true; return false; }
      return true;
    },
    cerrar,
  };
}
