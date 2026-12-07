// "¿Hiciste cardio?" en Guardar sesión, cuando el de hoy quedó sin marcar: Sí, Otro o No, con los minutos. Antes la sesión
// se guardaba sin el cardio y sin decir nada (Francisco, 7 de diciembre de 2026: "la app no está registrando bien el cardio").
import { $, esc } from './comun.js';
import { CARDIOS, CARDIO_MAX_MINUTOS, cardioDeTexto, textoCardio } from '../nucleo/cardio.js';
import { minutosCardio } from '../nucleo/motor-plan.js';

/**
 * @param texto el cardio de hoy en el plan, sin marcar; null si no hay nada que preguntar
 * @param marca lo anotado hoy sin marcar (minutos, km o pisos): si hay algo escrito, parte en "Sí"
 * @returns { html, enlazar(), leer() → { marca } | { error } | {} }
 */
export function preguntaCardio({ texto, marca, sesiones = [] }) {
  if (!texto) return { html: '', enlazar() {}, leer: () => ({}) };
  const plan = cardioDeTexto(texto), anotada = marca?.texto === texto ? marca : null;
  const escrito = Boolean(anotada && (anotada.minutos || anotada.distancia_km || anotada.pisos));
  const minutosPlan = Math.round(anotada?.minutos || minutosCardio(texto) || 10);
  const veces = id => sesiones.reduce((a, s) => a + (s.series || []).some(x => x.ejercicio_id === id), 0);
  const otros = CARDIOS.filter(c => c.id !== plan?.id).map((c, i) => ({ c, i, n: veces(c.id) })).sort((a, b) => b.n - a.n || a.i - b.i).map(x => x.c);
  // Se leen al escribir: al guardar, la hoja ya se cerró.
  let elegido = escrito ? 'si' : null, tocoMinutos = false, minutos = minutosPlan, cual = otros[0].id;
  const html = `<div class="guardar-sensacion guardar-cardio"><span class="pequeno suave">¿Hiciste ${esc((plan?.nombre || 'el cardio').toLowerCase())} hoy?</span>
      <div class="segmentos" role="radiogroup" aria-label="¿Hiciste cardio hoy?">${[['si', 'Sí'], ['otro', 'Otro cardio'], ['no', 'No']].map(([v, t]) => `<button type="button" role="radio" data-cardio-hice="${v}" aria-checked="${v === elegido}">${t}</button>`).join('')}</div>
      <div class="guardar-cardio-datos" id="guardar-cardio-datos"${elegido ? '' : ' hidden'}>
        <select id="guardar-cardio-cual" aria-label="Qué cardio hiciste" hidden>${otros.map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select>
        <label><input type="number" inputmode="numeric" id="guardar-cardio-min" min="1" max="${CARDIO_MAX_MINUTOS}" value="${minutosPlan}" aria-label="Minutos de cardio"> min</label>
      </div></div>`;
  return {
    html,
    enlazar() {
      $('guardar-cardio-min')?.addEventListener('input', ev => { tocoMinutos = true; minutos = Number(ev.target.value); });
      $('guardar-cardio-cual')?.addEventListener('change', ev => { cual = ev.target.value; });
      document.querySelectorAll('#hoja [data-cardio-hice]').forEach(b => b.onclick = () => {
        elegido = b.dataset.cardioHice;
        document.querySelectorAll('#hoja [data-cardio-hice]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
        $('guardar-cardio-datos').hidden = elegido === 'no';
        $('guardar-cardio-cual').hidden = elegido !== 'otro';
      });
    },
    leer() {
      if (elegido !== 'si' && elegido !== 'otro') return {};
      const n = minutos;
      if (!Number.isInteger(n) || n < 1 || n > CARDIO_MAX_MINUTOS) return { error: 'Escribe los minutos de cardio.' };
      // Sin tocar los minutos quedan los anotados en la sesión, con sus segundos.
      if (elegido === 'si') return { marca: { ...anotada, texto, hecho: true, minutos: tocoMinutos ? n : anotada?.minutos || n } };
      return { marca: { texto: textoCardio(CARDIOS.find(c => c.id === cual), n), hecho: true, minutos: n } };
    },
  };
}
