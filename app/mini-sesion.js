// Sesión minimizada, como en Hevy: fuera de la pantalla de la sesión, una barra sobre el menú con el nombre, el tiempo
// que lleva y "Seguir" (o "Reanudar", si está en pausa). Se dibuja fuera de la vista, así no se pierde al cambiar de pantalla.
// Descartar no va aquí: un basurero junto a "Seguir" asustaba; está en la sesión y en la tarjeta de Hoy, con confirmación.
import { E, esc } from './comun.js';
import { estadoHoy, transcurrido, enPausa, reanudarSesion } from './hoy.js';
import { icono } from './iconos.js';
import { avisar } from './comun.js';
import { cuandoCumpla, estadoDescanso } from './descanso.js';

let reloj = null;
const detalle = s => (enPausa(s.f) ? `En pausa, llevas ${transcurrido(s.f)}` : `${transcurrido(s.f)} · ${s.avance.hechas} de ${s.avance.total} series`);

/** Con el descanso corriendo, la barra es el reloj: el tiempo en grande, igual que en la sesión, y verde al terminar. En
 *  letra chica bajo el nombre parecía que el descanso se había detenido (28 de diciembre de 2026). */
function pintarDetalle(barra, s) {
  const d = enPausa(s.f) ? null : estadoDescanso(); // en pausa el descanso también está detenido
  const poner = (id, texto) => { const el = barra.querySelector(id); if (el.textContent !== texto) el.textContent = texto; };
  poner('#mini-sesion-titulo', d ? d.tiempo : s.dia.foco);
  poner('#mini-sesion-detalle', d ? d.etiqueta : detalle(s));
  barra.classList.toggle('descansando', Boolean(d));
  barra.classList.toggle('cumplido', Boolean(d?.cumplido));
  barra.style.setProperty('--resta', `${((d?.parte ?? 0) * 100).toFixed(1)}%`);
}

/** El descanso terminó mientras se miraba otra cosa (una ficha, el chat, una hoja encima): se dice arriba. Con el reloj a la
 *  vista no hace falta, y no queda en la campanita: solo sirve en el momento. */
cuandoCumpla(etiqueta => {
  const r = document.getElementById('descanso')?.getBoundingClientRect();
  const arriba = r?.height ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
  if (arriba?.closest('#descanso')) return;
  avisar(etiqueta.startsWith('Temporizador') ? 'Terminó el temporizador.' : 'Terminó tu descanso: a la siguiente serie.', 'bien momento');
});

export function pintarMiniSesion(vista, ir) {
  let barra = document.getElementById('mini-sesion');
  const s = E.plan ? estadoHoy() : null;
  // No en la sesión ni encima de ella (el selector de ejercicios), donde no hay pestañas.
  const ver = Boolean(s?.enCurso && s.dia) && vista !== 'entrenar' && vista !== 'hoy' && vista !== 'inicio' && !document.body.classList.contains('en-sesion');
  clearInterval(reloj); reloj = null;
  document.body.classList.toggle('con-mini-sesion', ver);
  if (!ver) { barra?.remove(); return; }
  if (!barra) {
    barra = document.createElement('div');
    barra.id = 'mini-sesion';
    barra.setAttribute('role', 'region');
    barra.setAttribute('aria-label', 'Sesión en curso');
    document.body.append(barra);
  }
  barra.innerHTML = `<button type="button" class="mini-sesion-abrir" data-seguir>
      <span class="mini-sesion-icono" aria-hidden="true">${icono('pesa')}</span>
      <span class="mini-sesion-textos"><strong id="mini-sesion-titulo">${esc(s.dia.foco)}</strong><small id="mini-sesion-detalle"></small></span>
    </button>
    <button type="button" class="mini-sesion-seguir" data-seguir${enPausa(s.f) ? ' data-reanudar' : ''}>${enPausa(s.f) ? 'Reanudar' : 'Seguir'}</button>`;
  barra.querySelectorAll('[data-seguir]').forEach(b => b.onclick = () => { if (b.hasAttribute('data-reanudar')) reanudarSesion(s.f); ir('hoy', { sesion: true }); });
  reloj = setInterval(() => {
    if (!barra.isConnected) { clearInterval(reloj); reloj = null; return; }
    pintarDetalle(barra, s);
  }, 250);
  pintarDetalle(barra, s);
}
