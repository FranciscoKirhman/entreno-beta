// La tarjeta que dice cómo está la cuenta, igual en Perfil, en Cuenta y en la campanita (nucleo/estado-cuenta.js).
// Se vuelve a pintar sola cuando algo sube, falla o vuelve la señal.
import { E, esc } from './comun.js';
import { estadoCuenta } from '../nucleo/estado-cuenta.js';
import * as nube from './nube.js';

let trabajando = 0;
const cuando = iso => {
  const d = new Date(iso), dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5);
  const hora = d.toLocaleTimeString('es-CL', { hour: 'numeric', minute: '2-digit', hour12: false });
  return dias === 0 ? `hoy a las ${hora}` : dias === 1 ? `ayer a las ${hora}` : `el ${d.toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}`;
};
const ahora = () => estadoCuenta(E, { senal: navigator.onLine !== false, trabajando: trabajando > 0, cuando });
const SIMBOLO = { guardado: '<path d="M5 12.5 9.5 17 19 7"/>', guardando: '<path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4h-4"/>', falta: '<path d="M12 7v6M12 16.5v.5"/>' };

/** `boton`: atributos del botón ('' si la tarjeta entera lleva a Cuenta). `siempre`: con todo guardado, ofrece revisar. */
export function tarjetaCuentaHtml({ boton = null, siempre = false } = {}) {
  if (!nube.conectado()) return '';
  return `<div class="cuenta-estado" data-cuenta-estado${siempre ? ' data-siempre' : ''}><span class="cuenta-estado-icono" aria-hidden="true"></span>
    <span class="cuenta-estado-texto" role="status"><strong></strong><small></small></span>
    ${boton == null ? '' : `<button type="button" class="boton" ${boton}></button>`}</div>`;
}

export function pintarEstadoCuenta() {
  const tarjetas = document.querySelectorAll('[data-cuenta-estado]');
  if (!tarjetas.length || !nube.conectado()) return;
  const e = ahora();
  for (const t of tarjetas) {
    t.dataset.clave = e.clave;
    t.querySelector('.cuenta-estado-icono').innerHTML = `<svg viewBox="0 0 24 24">${SIMBOLO[e.clave]}</svg>`;
    t.querySelector('strong').textContent = e.titulo;
    t.querySelector('small').innerHTML = esc(e.detalle);
    const b = t.querySelector('button');
    if (!b) continue;
    const texto = e.boton || ('siempre' in t.dataset && e.clave === 'guardado' && navigator.onLine !== false ? 'Revisar de nuevo' : '');
    b.hidden = !texto; b.textContent = texto;
    b.classList.toggle('primario', Boolean(e.boton));
  }
}

/** Mientras dura el trabajo, la tarjeta dice que está guardando. */
export async function conEstado(fn) {
  trabajando++; pintarEstadoCuenta();
  try { return await fn(); }
  finally { trabajando--; pintarEstadoCuenta(); }
}

addEventListener('online', pintarEstadoCuenta);
addEventListener('offline', pintarEstadoCuenta);
