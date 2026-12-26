// Deshacer en vez de preguntar (lineamiento L7, docs/lineamientos: confirmar solo lo que no se puede deshacer). Un cambio
// del plan que se puede revertir se hace al tiro, y abajo aparece una barra con lo que cambió y el botón Deshacer.
// Deshacer vuelve a la copia que cambiarPlan guardó en E.cambiosPlan; esa vuelta también queda guardada, así que se
// puede rehacer desde Deshacer un cambio del plan. Elegido por Francisco el 18 de diciembre de 2026 (42, 44, 45).
import { E, avisar, cambiarPlan, guardar, sobreLasBarras, vigilarAbajo } from './comun.js';
import * as nube from './nube.js';

const DURA = 8000; // ms: lo bastante para leerla y decidir; mientras se toca o se enfoca, espera; al soltarla vuelve a contar
let reloj = null;

function quitar() {
  clearTimeout(reloj);
  const el = document.getElementById('barra-deshacer');
  if (!el) return;
  el.classList.remove('visible');
  setTimeout(() => { if (!el.classList.contains('visible')) el.remove(); }, 260);
}

/** La barra de abajo con un texto y un botón. La usan Deshacer y «Siempre así» (el orden de la sesión, app/hoy.js). */
export function ofrecerAccion(texto, boton, alTocar) {
  document.getElementById('barra-deshacer')?.remove();
  const el = document.createElement('div');
  el.id = 'barra-deshacer';
  el.setAttribute('role', 'status');
  el.innerHTML = '<span class="barra-deshacer-texto"></span><button type="button" class="barra-deshacer-boton"></button>';
  el.firstChild.textContent = texto;
  el.lastChild.textContent = boton;
  el.lastChild.addEventListener('click', () => { quitar(); alTocar(); });
  const seguir = () => { clearTimeout(reloj); reloj = setTimeout(quitar, DURA); };
  el.addEventListener('pointerenter', () => clearTimeout(reloj));
  // Sin esto, un toque en el texto la dejaba para siempre, encima de los botones de abajo (persona de prueba, 22 de diciembre).
  el.addEventListener('pointerleave', seguir);
  el.addEventListener('focusin', () => clearTimeout(reloj));
  el.addEventListener('focusout', seguir);
  document.body.append(el);
  // Sobre lo que haya abajo, para no caer encima de "Seguir" ni de "Empezar entrenamiento".
  requestAnimationFrame(() => { sobreLasBarras(el); el.classList.add('visible'); document.dispatchEvent?.(new CustomEvent('cambio-abajo')); vigilarAbajo(); });
  seguir();
}

/** Muestra la barra para el último cambio del plan. `alCambiar` repinta la pantalla después de deshacer. */
export function ofrecerDeshacer(texto, { alCambiar } = {}) {
  const copia = E.cambiosPlan?.[0], estado = E;
  if (!copia) { avisar(texto); return; }
  ofrecerAccion(texto, 'Deshacer', async () => {
    // Solo si sigue siendo el último cambio de esta cuenta: si llegó otro, Deshacer un cambio del plan elige cuál.
    if (E !== estado || E.cambiosPlan?.[0]?.cuando !== copia.cuando) { avisar('Llegó otro cambio. Revísalo en Mi plan, Deshacer un cambio.', 'ojo'); return; }
    const aviso = await cambiarPlan(structuredClone(copia.plan), `Deshice: ${texto.replace(/^Listo: /, '').replace(/\.$/, '')}.`, nube);
    if (aviso) avisar(aviso);
    alCambiar?.();
  });
}

/** Cambia el plan y ofrece Deshacer en vez del aviso de siempre (el mensaje queda en la lista de cambios). */
export async function cambiarConDeshacer(plan, texto, { alCambiar } = {}) {
  const aviso = await cambiarPlan(plan, texto, nube);
  if (aviso) { avisar(aviso); alCambiar?.(); return aviso; }
  E.mensaje = null; guardar();
  alCambiar?.();
  ofrecerDeshacer(texto, { alCambiar });
  return null;
}
