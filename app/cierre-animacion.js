// La animación de la tarjeta al terminar un ejercicio (estilo 'animada' de app/cierre-ejercicio.js): sale el Logro, con
// un rebote corto, las barras de cada serie creciendo una tras otra y los kilos contándose hacia arriba; a los 2,5
// segundos se pliega y queda como Cinta. Al plegarse, las partes de abajo se recogen hacia arriba una tras otra, el
// trofeo pasa a visto, y el título, "Próxima" y las barras viajan a su lugar en la Cinta (las barras quedan como un
// gráfico chico). Tocar la Cinta vuelve a abrir el Logro, que se pliega solo a los 4 segundos.
// Elegida por Francisco el 1 de diciembre de 2026 ("B, las barras se quedan"). Es la única animación de la app que
// cambia el tamaño de un dibujo (las barras y el ícono se achican): él la pidió así. Con "Reducir movimiento" no se
// anima nada y queda la Cinta.
import { sinMovimiento } from './movimiento.js';
import { icono } from './iconos.js';

const ESPERA = 2500, ESPERA_ABIERTA = 4000;
const SALIDA = 'cubic-bezier(.32,0,.15,1)', RESORTE = 'cubic-bezier(.34,1.4,.64,1)';
const fin = a => a.finished.catch(() => {});
const rel = (el, base) => { const r = el.getBoundingClientRect(), b = base.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }; };
const enCurso = new WeakMap(); // por envoltorio: el temporizador del plegado, para cancelarlo si se vuelve a tocar

// La celebración sigue aunque la sesión se vuelva a dibujar mientras dura (al cerrar la hoja del esfuerzo, por ejemplo):
// se recuerda qué ejercicio y desde cuándo, y el dibujo nuevo retoma el Logro donde iba, sin repetir la entrada.
let viva = null; // {id, desde, espera}

/** Al marcar la última serie de un ejercicio: su Logro sale en el próximo dibujo de la sesión. */
export function celebrarAlDibujar(id) { viva = { id, desde: Date.now(), espera: ESPERA }; }

/** Muestra el Logro y lo pliega a los 2,5 segundos (o 4, si se abrió tocando la Cinta). */
export function celebrarCierre(envoltorio, { abierta = false } = {}) {
  if (!envoltorio?.isConnected || sinMovimiento()) return;
  viva = { id: envoltorio.dataset.cierre, desde: Date.now(), espera: abierta ? ESPERA_ABIERTA : ESPERA };
  mostrar(envoltorio, 0);
}

function mostrar(envoltorio, pasado) {
  const logro = envoltorio.querySelector('.estilo-logro'), cinta = envoltorio.querySelector('.estilo-cinta');
  if (!logro || !cinta) return;
  clearTimeout(enCurso.get(envoltorio));
  cinta.hidden = true; logro.hidden = false;
  const queda = viva.espera + 460 - pasado;
  if (pasado < 250) entrada(logro, viva.espera);
  else logro.querySelector('.cierre-reloj b')?.animate([{ transform: `scaleX(${queda / (viva.espera + 460)})` }, { transform: 'scaleX(0)' }], { duration: queda, easing: 'linear', fill: 'forwards' });
  enCurso.set(envoltorio, setTimeout(() => { if (envoltorio.isConnected) { viva = null; plegar(envoltorio); } }, queda));
}

// La entrada: la tarjeta con un rebote, el trofeo después, las barras una tras otra y los kilos contándose.
function entrada(logro, espera) {
  logro.animate([{ opacity: 0, transform: 'translateY(12px) scale(.94)' }, { opacity: 1, transform: 'translateY(0) scale(1.015)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' });
  logro.querySelector('.cierre-icono')?.animate([{ transform: 'scale(.4) rotate(-20deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 120, easing: RESORTE, fill: 'backwards' });
  logro.querySelectorAll('.cierre-barras i').forEach((b, i) => b.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 420, delay: 260 + i * 110, easing: RESORTE, fill: 'backwards' }));
  // El total de kilos (la última cifra con más de 3 dígitos) se cuenta desde 0.
  const total = [...logro.querySelectorAll('.cierre-cifras b')].at(-1);
  const meta = Number(String(total?.textContent || '').replace(/\./g, ''));
  if (total && meta >= 100) {
    const t0 = performance.now();
    const contar = t => { const p = Math.min(1, (t - t0) / 700); total.textContent = Math.round(meta * (1 - (1 - p) ** 3)).toLocaleString('es-CL'); if (p < 1 && total.isConnected) requestAnimationFrame(contar); };
    requestAnimationFrame(contar);
  }
  logro.querySelector('.cierre-reloj b')?.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: espera + 460, easing: 'linear', fill: 'forwards' });
}

// El plegado. Una copia del Logro (la caja) se achica hasta la Cinta mientras sus partes se recogen; lo que se queda
// (trofeo, título, "Próxima" y las barras) vuela a su lugar en la Cinta. Al final aparece la Cinta real justo ahí.
async function plegar(envoltorio) {
  const logro = envoltorio.querySelector('.estilo-logro'), cinta = envoltorio.querySelector('.estilo-cinta');
  if (logro.hidden) return;
  const q = (el, s) => el.querySelector(s);
  const L = rel(logro, envoltorio);
  const de = { icono: rel(q(logro, '.cierre-icono'), envoltorio), titulo: rel(q(logro, '.cierre-titulo'), envoltorio), prox: rel(q(logro, '.cierre-proxima span'), envoltorio), barras: q(logro, '.cierre-barras') && rel(q(logro, '.cierre-barras'), envoltorio) };
  cinta.hidden = false; cinta.style.visibility = 'hidden';
  const C = rel(cinta, envoltorio);
  const a = { icono: rel(q(cinta, '.cierre-icono'), envoltorio), titulo: rel(q(cinta, '.cierre-titulo'), envoltorio), prox: rel(q(cinta, '.cierre-proxima span'), envoltorio), mini: q(cinta, '.cierre-mini') && rel(q(cinta, '.cierre-mini'), envoltorio) };
  const tamTitulo = [logro, cinta].map(x => parseFloat(getComputedStyle(q(x, '.cierre-titulo')).fontSize));
  const tamProx = [logro, cinta].map(x => parseFloat(getComputedStyle(q(x, '.cierre-proxima span')).fontSize));
  const colores = [getComputedStyle(q(logro, '.cierre-proxima')).color, getComputedStyle(q(cinta, '.cierre-proxima')).color];

  const capa = document.createElement('div'); capa.className = 'cierre-capa'; envoltorio.append(capa);
  const caja = logro.cloneNode(true); caja.classList.add('cierre-caja');
  Object.assign(caja.style, { left: `${L.x}px`, top: `${L.y}px`, width: `${L.w}px`, height: `${L.h}px` });
  q(caja, '.cierre-reloj')?.remove();
  caja.insertAdjacentHTML('afterbegin', '<span class="cierre-tinte"></span><span class="cierre-borde"></span>');
  for (const s of ['.cierre-icono', '.cierre-titulo', '.cierre-proxima span', '.cierre-proxima .icono', '.cierre-barras']) { const el = q(caja, s); if (el) el.style.visibility = 'hidden'; }
  capa.append(caja);
  logro.style.visibility = 'hidden';

  const D = 620, curva = { duration: D, easing: SALIDA, fill: 'forwards' };
  envoltorio.style.height = `${L.h}px`;
  envoltorio.animate([{ height: `${L.h}px` }, { height: `${C.h}px` }], curva);
  caja.animate([{ left: `${L.x}px`, top: `${L.y}px`, width: `${L.w}px`, height: `${L.h}px`, borderRadius: '20px' },
    { left: `${C.x}px`, top: `${C.y}px`, width: `${C.w}px`, height: `${C.h}px`, borderRadius: '12px' }], curva);
  q(caja, '.cierre-tinte').animate([{ opacity: 0 }, { opacity: 1 }], { ...curva, duration: D * .8 });
  q(caja, '.cierre-borde').animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { ...curva, delay: D * .35, duration: D * .65, fill: 'both' });
  // De abajo hacia arriba: la pastilla de "Próxima", el texto, las cifras y la etiqueta de arriba.
  ['.cierre-proxima', '.cierre-texto', '.cierre-barras', '.cierre-cifras', '.cierre-sobre'].map(s => q(caja, s)).filter(Boolean).forEach((el, i) => {
    el.style.overflow = 'hidden';
    const h = el.offsetHeight;
    el.animate([{ height: `${h}px`, opacity: 1, transform: 'none' }, { height: '0px', opacity: 0, marginTop: '-8px', transform: 'translateY(-10px) scale(.96)' }], { duration: 280, delay: i * 60, easing: SALIDA, fill: 'forwards' });
  });
  const volar = (html, desde, hasta, escala, estilo = {}) => {
    const v = document.createElement('div'); v.className = 'cierre-vuela'; v.innerHTML = html;
    Object.assign(v.style, { left: `${desde.x}px`, top: `${desde.y}px`, width: `${desde.w}px`, height: `${desde.h}px` }, estilo);
    capa.append(v);
    const [ex, ey] = Array.isArray(escala) ? escala : [escala, escala];
    v.animate([{ transform: 'none' }, { transform: `translate(${hasta.x - desde.x}px, ${hasta.y - desde.y}px) scale(${ex}, ${ey})` }], curva);
    return v;
  };
  // El trofeo se achica y, a mitad de camino, pasa a visto con un salto.
  const ic = volar(`<span class="cierre-icono" style="width:${de.icono.w}px;height:${de.icono.h}px">${icono('trofeo', 'icono')}</span>`, de.icono, a.icono, a.icono.w / de.icono.w).firstElementChild;
  fin(ic.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.6)', opacity: .2 }], { duration: D * .35, delay: D * .2, easing: 'ease-in', fill: 'forwards' })).then(() => {
    ic.innerHTML = icono('visto', 'icono');
    ic.animate([{ transform: 'scale(.6)', opacity: .2 }, { transform: 'scale(1)', opacity: 1 }], { duration: D * .45, easing: RESORTE, fill: 'forwards' });
  });
  const titulo = q(logro, '.cierre-titulo');
  volar(`<span style="display:block;font-size:${tamTitulo[0]}px;font-weight:700;line-height:1.25;white-space:nowrap">${titulo.innerHTML}</span>`, de.titulo, a.titulo, tamTitulo[1] / tamTitulo[0], { width: 'auto' });
  volar(`<span style="display:block;font-size:${tamProx[0]}px;font-weight:700;white-space:nowrap">${q(logro, '.cierre-proxima span').innerHTML}</span>`, de.prox, a.prox, tamProx[1] / tamProx[0], { width: 'auto' })
    .firstElementChild.animate([{ color: colores[0] }, { color: colores[1] }], { duration: D * .5, delay: D * .2, fill: 'both' });
  if (de.barras && a.mini) volar(q(logro, '.cierre-barras').outerHTML.replace('style="', 'style="width:100%;height:100%;'), de.barras, a.mini, [a.mini.w / de.barras.w, a.mini.h / de.barras.h]);

  await Promise.all([...capa.getAnimations({ subtree: true }), ...envoltorio.getAnimations()].map(fin));
  if (!envoltorio.isConnected) return;
  cinta.style.visibility = '';
  logro.hidden = true; logro.style.visibility = '';
  capa.remove();
  envoltorio.getAnimations().forEach(x => x.cancel()); envoltorio.style.height = '';
  // Lo de la Cinta que no viajó (las cifras) aparece suave.
  q(cinta, '.cierre-cifras')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
}

/** Después de cada dibujo de la sesión: retoma el Logro que estaba celebrando y enlaza las Cintas (tocar una abre su
 *  Logro otra vez). */
export function enlazarCierres(raiz) {
  if (viva && !sinMovimiento()) {
    const pasado = Date.now() - viva.desde;
    const el = raiz.querySelector(`.cierre-anim[data-cierre="${CSS.escape(viva.id)}"]`);
    if (pasado > viva.espera + 460) viva = null;
    else if (el) mostrar(el, pasado);
  }
  raiz.querySelectorAll('.cierre-anim [data-cierre-abrir]').forEach(b => { b.onclick = () => celebrarCierre(b.closest('.cierre-anim'), { abierta: true }); });
}
