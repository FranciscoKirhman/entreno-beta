// Premio de récord: al marcar una serie que es récord baja desde arriba la misma tarjeta que los premios del cardio y
// el estiramiento (app/premios-ui.js), con la insignia de ese récord, un título que dice qué se logró ("¡Más peso que
// nunca!") y chispas (Francisco, 5 de diciembre de 2026: "siguen viéndose como los antiguos"). Se va sola o al tocarla.
import { esc, IMAGENES } from './comun.js';
import { srcInsignia, textoRecord } from './resumen.js';
import { sinMovimiento, chispas } from './movimiento.js';
import { icono } from './iconos.js';

const TITULO = {
  peso: '¡Más peso que nunca!', volumen: '¡Más volumen que nunca!', e1rm: '¡Tu mejor máximo!', reps_con_peso: '¡Más repeticiones que nunca!',
  reps: '¡Más repeticiones que nunca!', duracion: '¡Tu mejor tiempo!', menos_ayuda: '¡Menos ayuda que nunca!', reps_con_ayuda: '¡Más repeticiones que nunca!',
  cardio_ritmo: '¡Tu mejor ritmo!', cardio_cantidad: '¡Más que nunca!',
};
const mayuscula = t => (t ? t[0].toUpperCase() + t.slice(1) : t);
let cierre = null;

function quitar(el) {
  clearTimeout(cierre);
  if (!el?.isConnected) return;
  el.classList.remove('visible');
  setTimeout(() => el.remove(), sinMovimiento() ? 0 : 260);
}

/** records: los de la serie recién marcada (recordsDeSerie); nombre: el del ejercicio. */
export function mostrarMedalla(records, nombre) {
  if (!records?.length) return;
  quitar(document.getElementById('medalla-record'));
  document.getElementById('premio')?.remove(); // una tarjeta a la vez arriba
  const [r, ...otros] = records, src = srcInsignia(r.tipo);
  const el = document.createElement('div');
  el.id = 'medalla-record';
  el.className = 'premio premio-record';
  el.setAttribute('role', 'status');
  el.innerHTML = `<div class="premio-cab"><span class="premio-icono premio-insignia" aria-hidden="true">${IMAGENES.has(src) ? `<img src="${src}" alt="" width="44" height="44" decoding="async">` : icono('trofeo')}</span>
      <div><strong class="premio-titulo">${esc(TITULO[r.tipo] || '¡Récord!')}</strong><p class="premio-linea"><b>${esc(nombre)}</b></p></div>
      <button type="button" class="boton-icono premio-cerrar" aria-label="Cerrar">${icono('cerrar')}</button></div>
    <p class="premio-proximo">${esc(mayuscula(textoRecord(r)))}.</p>
    ${otros.length ? `<ul class="premio-hitos">${otros.map(x => `<li>${icono('trofeo')}<span>${esc(mayuscula(textoRecord(x, { corto: true })))}</span></li>`).join('')}</ul>` : ''}`;
  el.addEventListener('click', () => quitar(el));
  document.body.append(el);
  requestAnimationFrame(() => {
    el.classList.add('visible');
    if (sinMovimiento()) return;
    const ic = el.querySelector('.premio-icono');
    // La insignia llega girando, se pasa un poco y se asienta, como el ícono de los otros premios.
    ic.animate([{ scale: '.4', rotate: '-24deg' }, { scale: '1.18', rotate: '8deg', offset: 0.6 }, { scale: '1', rotate: '0deg' }], { duration: 560, easing: 'cubic-bezier(.16,1,.3,1)', delay: 80 });
    setTimeout(() => chispas(ic, { cuantas: otros.length ? 18 : 12, fuerza: 1 }), 280);
    el.querySelectorAll('.premio-hitos li').forEach((li, k) => li.animate([{ opacity: 0, translate: '0 8px', scale: '.96' }, { opacity: 1, translate: '0 0', scale: '1' }],
      { duration: 380, delay: 480 + k * 140, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
  });
  navigator.vibrate?.(15);
  cierre = setTimeout(() => quitar(el), otros.length ? 5000 : 3500);
}
