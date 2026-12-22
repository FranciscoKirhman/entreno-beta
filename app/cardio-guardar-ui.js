// "¿Hiciste cardio?" en Guardar sesión, cuando el de hoy quedó sin marcar: Sí, Otro o No, con los minutos. Antes la sesión
// se guardaba sin el cardio y sin decir nada (Francisco, 7 de diciembre de 2026: "la app no está registrando bien el cardio").
import { $, esc } from './comun.js';
import { hayImagen } from './imagenes.js';
import { icono } from './iconos.js';
import { CARDIOS, CARDIO_MAX_MINUTOS, cardioDeTexto, cardioDeSerie, cardioPorId, actividadPropia, esDeCardio, textoCardio } from '../nucleo/cardio.js';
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
  const veces = c => sesiones.reduce((a, s) => a + (s.series || []).some(x => esDeCardio(x, c)), 0);
  /** Los minutos de la última vez que hizo ese cardio, para partir con ellos (50). */
  const ultimos = c => {
    const s = [...sesiones].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).find(z => (z.series || []).some(x => esDeCardio(x, c) && x.duracion_seg));
    const seg = s?.series.filter(x => esDeCardio(x, c)).reduce((n, x) => n + (x.duracion_seg || 0), 0);
    return seg ? Math.max(1, Math.round(seg / 60)) : null;
  };
  const propias = new Map(sesiones.flatMap(s => s.series || []).map(cardioDeSerie).filter(c => c?.propio).map(c => [c.id, c]));
  const otros = [...CARDIOS, ...propias.values()].filter(c => c.id !== plan?.id).map((c, i) => ({ c, i, n: veces(c) })).sort((a, b) => b.n - a.n || a.i - b.i).map(x => x.c);
  // Se leen al escribir: al guardar, la hoja ya se cerró.
  let elegido = escrito ? 'si' : null, tocoMinutos = false, minutos = minutosPlan, cual = otros[0].id, escrita = '';
  const html = `<div class="guardar-sensacion guardar-cardio"><span class="pequeno suave">¿Hiciste ${esc((plan?.nombre || 'el cardio').toLowerCase())} hoy?</span>
      <div class="segmentos" role="radiogroup" aria-label="¿Hiciste cardio hoy?">${[['si', 'Sí'], ['otro', 'Otro cardio'], ['no', 'No']].map(([v, t]) => `<button type="button" role="radio" data-cardio-hice="${v}" aria-checked="${v === elegido}">${t}</button>`).join('')}</div>
      <div class="guardar-cardio-datos" id="guardar-cardio-datos"${elegido ? '' : ' hidden'}>
        <div class="cardio-tarjetas" id="guardar-cardio-cual" role="radiogroup" aria-label="Qué cardio hiciste" hidden>${otros.map(c => { const m = ultimos(c); return `<button type="button" role="radio" class="cardio-tarjeta" data-cardio-cual="${c.id}" aria-checked="${c.id === cual}">${hayImagen(c.imagen) ? `<img src="${esc(c.imagen)}" alt="" width="56" height="56">` : `<span class="cardio-tarjeta-sin" aria-hidden="true">${icono('corazon')}</span>`}<span>${esc(c.nombre)}</span>${m ? `<small>La última vez, ${m} min</small>` : ''}</button>`; }).join('')}<button type="button" role="radio" class="cardio-tarjeta" data-cardio-cual="otra" aria-checked="false"><span class="cardio-tarjeta-sin" aria-hidden="true">${icono('mas')}</span><span>Otra actividad</span></button></div>
        <input type="text" id="guardar-cardio-otra" maxlength="40" autocomplete="off" autocapitalize="sentences" placeholder="Por ejemplo, zumba" aria-label="Qué actividad hiciste" hidden>
        <label><input type="number" inputmode="numeric" id="guardar-cardio-min" min="1" max="${CARDIO_MAX_MINUTOS}" value="${minutosPlan}" aria-label="Minutos de cardio"> min</label>
      </div></div>`;
  return {
    html,
    enlazar() {
      $('guardar-cardio-otra')?.addEventListener('input', ev => { escrita = ev.target.value; });
      $('guardar-cardio-min')?.addEventListener('input', ev => { tocoMinutos = true; minutos = Number(ev.target.value); });
      // Tarjetas con la imagen y los minutos de la última vez, en vez de una lista desplegable (50, 18 de diciembre de 2026).
      document.querySelectorAll('#hoja [data-cardio-cual]').forEach(b => b.onclick = () => {
        cual = b.dataset.cardioCual;
        document.querySelectorAll('#hoja [data-cardio-cual]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
        const otra = $('guardar-cardio-otra');
        otra.hidden = cual !== 'otra';
        if (cual === 'otra') return otra.focus();
        const m = ultimos(cardioPorId(cual));
        if (m && !tocoMinutos) { minutos = m; $('guardar-cardio-min').value = String(m); }
      });
      document.querySelectorAll('#hoja [data-cardio-hice]').forEach(b => b.onclick = () => {
        elegido = b.dataset.cardioHice;
        document.querySelectorAll('#hoja [data-cardio-hice]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
        $('guardar-cardio-datos').hidden = elegido === 'no';
        $('guardar-cardio-cual').hidden = elegido !== 'otro';
        $('guardar-cardio-otra').hidden = elegido !== 'otro' || cual !== 'otra';
      });
    },
    leer() {
      if (elegido !== 'si' && elegido !== 'otro') return {};
      const n = minutos;
      if (!Number.isInteger(n) || n < 1 || n > CARDIO_MAX_MINUTOS) return { error: 'Escribe los minutos de cardio.' };
      // Sin tocar los minutos quedan los anotados en la sesión, con sus segundos.
      if (elegido === 'si') return { marca: { ...anotada, texto, hecho: true, minutos: tocoMinutos ? n : anotada?.minutos || n } };
      const c = cual === 'otra' ? actividadPropia(escrita) : cardioPorId(cual);
      if (!c) return { error: 'Escribe qué actividad hiciste.' };
      return { marca: { texto: textoCardio(c, n), hecho: true, minutos: n } };
    },
  };
}
