// La pantalla entre Empezar y la sesión: qué cambió hoy y por qué, en cinco segundos (nucleo/antes-de-entrenar.js).
//
// Francisco, 21 de diciembre de 2026: "nadie ve las historias... quizás debería haber una pantalla entre medio, que te
// tomara 5 segundos, para entender qué está pasando". No frena nada (regla 12 de AGENTS.md): el botón se llena en cinco
// segundos y entra solo, tocarlo entra al tiro, y tocar el texto detiene la cuenta para leer con calma. Mantener apretado
// la pausa mientras dura el dedo y al soltar sigue donde iba, como las historias (22 de diciembre de 2026). Sale una vez
// por sesión y solo si hay algo que contar.
import { E, esc, D, indice, guardar, peso } from './comun.js';
import { esAsistido } from '../nucleo/catalogo.js';
import { antesDeEntrenar } from '../nucleo/antes-de-entrenar.js';
import { icono } from './iconos.js';
import { sinMovimiento } from './movimiento.js';
import { pesoDeHoy, comparableHoy } from './hoy.js';

const SEGUNDOS = 5;
// Desde cuándo un toque es mantener apretado (lo mismo que en app/historias.js).
const MANTENER_MS = 220;
const ICONO = { semana: 'calendario', descarga: 'luna', partida: 'fuego', intensa: 'fuego', sube: 'sube', baja: 'baja', nuevo: 'mas' };

/** Lo que hay que contar de la sesión de hoy, o null si no hay nada o ya se mostró. */
export function novedadesDeHoy(dia) {
  if (!dia || E.antesVisto?.[dia.fecha] === dia.foco) return null;
  // En los asistidos el peso es la ayuda: que baje es avanzar, así que no se compara como las demás cargas.
  const cargaDe = e => (esAsistido(indice.porId.get(e.ejercicio_id)) ? null : pesoDeHoy(e, dia));
  const x = antesDeEntrenar({ plan: E.plan, dia, sesiones: E.sesiones || [], derivados: D() || {}, cargaDe, pesoTexto: peso,
    nombreDe: e => indice.porId.get(e.ejercicio_id)?.nombre, comparable: (s, e) => comparableHoy(s, e, dia) });
  return x.lineas.length ? x : null;
}

/**
 * Muestra la pantalla y sigue con la sesión.
 * @param alEmpezar (botón) => void
 * @param alCambiar abre Tu semana, desde el aviso de que el reparto cambió
 */
export function mostrarAntes({ dia, novedades, alEmpezar, alCambiar, volver = null }) {
  document.getElementById('antes-de-entrenar')?.remove();
  const quieto = sinMovimiento();
  const caja = document.createElement('div');
  caja.id = 'antes-de-entrenar';
  caja.className = `previa-hoy${quieto ? ' en-pausa' : ''}`;
  caja.setAttribute('role', 'dialog');
  caja.setAttribute('aria-modal', 'true');
  caja.setAttribute('aria-labelledby', 'antes-titulo');
  caja.style.setProperty('--previa-segundos', `${SEGUNDOS}s`);
  caja.innerHTML = `<button type="button" class="previa-hoy-cerrar" data-antes="cerrar">Cancelar</button>
    <div class="previa-hoy-texto">
      <h2 id="antes-titulo">${esc(novedades.titulo)}</h2>
      ${novedades.principal ? `<p class="previa-hoy-principal">Lo principal: ${esc(novedades.principal)}</p>` : ''}
      <ul>${novedades.lineas.map(l => `<li><span class="previa-hoy-icono" aria-hidden="true">${icono(ICONO[l.tipo] || 'mas')}</span><div><strong>${esc(l.titulo)}</strong>${(l.pesos || []).map(x => `<p class="previa-hoy-peso"><span>${esc(x.nombre)}</span> <b>${esc(x.cambio)}</b></p>`).join('')}${l.texto ? `<p>${esc(l.texto)}</p>` : ''}${l.cambiar ? '<button type="button" class="enlace" data-antes="semana">Cambiar mi semana</button>' : ''}</div></li>`).join('')}</ul>
    </div>
    <button type="button" class="boton primario grande previa-hoy-empezar" data-antes="empezar"><span>Empezar</span></button>`;
  document.body.append(caja);
  const app = document.getElementById('app');
  if (app) app.inert = true;
  // Solo si el texto no cabe se puede deslizar: así, con el dedo quieto, el teléfono no toma el gesto para él.
  const texto = caja.querySelector('.previa-hoy-texto');
  texto.classList.toggle('desplaza', texto.scrollHeight > texto.clientHeight + 1);
  let reloj = null, quedan = SEGUNDOS * 1000, desdeCuando = 0, fija = quieto, dedo = null, tragarClic = false;
  const parar = () => { clearTimeout(reloj); reloj = null; };
  const correr = () => {
    if (fija || reloj != null) return;
    caja.classList.remove('sostenida'); desdeCuando = performance.now(); reloj = setTimeout(seguir, quedan);
  };
  const sostener = () => {
    if (reloj == null) return;
    parar(); quedan = Math.max(0, quedan - (performance.now() - desdeCuando)); caja.classList.add('sostenida');
  };
  const cerrar = () => { parar(); if (app) app.inert = false; caja.remove(); document.removeEventListener('keydown', tecla); document.removeEventListener('visibilitychange', alEsconder); };
  const pausar = () => { parar(); fija = true; dedo = null; caja.classList.add('en-pausa'); };
  const seguir = () => {
    if (!caja.isConnected) return;
    const boton = caja.querySelector('.previa-hoy-empezar'), desde = boton.getBoundingClientRect();
    E.antesVisto = { [dia.fecha]: dia.foco }; guardar();
    cerrar(); alEmpezar(desde);
  };
  const tecla = ev => { if (ev.key === 'Escape') { cerrar(); volver?.focus?.(); } };
  // Con la pantalla apagada o en otra app la cuenta no corre: la sesión no empieza sin que la persona la vea.
  const alEsconder = () => { if (document.hidden) pausar(); };
  caja.addEventListener('click', ev => {
    const que = ev.target.closest('[data-antes]')?.dataset.antes;
    if (que === 'empezar') return seguir();
    if (que === 'cerrar') { cerrar(); volver?.focus?.(); return; }
    if (que === 'semana') { cerrar(); return alCambiar(); }
    // El clic que llega al soltar después de mantener apretado no es un toque: la cuenta sigue.
    if (tragarClic) { tragarClic = false; return; }
    pausar();
  });
  // Mantener apretado pausa y soltar sigue. Los botones funcionan solos; un toque corto en el texto la deja quieta.
  caja.addEventListener('pointerdown', ev => {
    tragarClic = false;
    if (dedo || ev.target.closest('button')) return;
    dedo = { id: ev.pointerId, desde: performance.now() }; sostener();
  });
  caja.addEventListener('pointerup', ev => {
    if (!dedo || ev.pointerId !== dedo.id) return;
    const largo = performance.now() - dedo.desde >= MANTENER_MS;
    dedo = null;
    if (!largo) return pausar();
    tragarClic = true; correr();
  });
  // El teléfono tomó el gesto (deslizar un texto largo, por ejemplo): está leyendo, así que queda quieta.
  caja.addEventListener('pointercancel', ev => { if (dedo && ev.pointerId === dedo.id) pausar(); });
  caja.addEventListener('contextmenu', ev => ev.preventDefault());
  document.addEventListener('keydown', tecla);
  document.addEventListener('visibilitychange', alEsconder);
  caja.querySelector('.previa-hoy-empezar').focus({ preventScroll: true });
  correr();
}
