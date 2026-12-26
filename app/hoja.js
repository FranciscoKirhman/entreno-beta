// Hoja que sube desde abajo con opciones, como el "tipo de serie" de Hevy. Cada opción puede traer un botón "?" que
// despliega su explicación sin elegirla. Se cierra tocando afuera, con Escape, al elegir o arrastrándola hacia abajo.
import { notaEnUnaLinea } from '../nucleo/nota-corta.js';
import { esc } from './comun.js';
import { icono } from './iconos.js';
// El sello verde de una opción (o.sello: "Última vez: 3 dic"), como en el banco (app/sello-datos.js).
const SELLO = icono('visto');
import { sinMovimiento } from './movimiento.js';
import { retirarFondo, vigilarFondo } from '../nucleo/retirar-fondo.js';
import { lugarMenu } from '../nucleo/lugar-menu.js';

let alCerrar = null;

/** La opción se aplica de inmediato. El fondo absorbe los toques durante el cierre para que un segundo toque
 *  no llegue a una serie o un campo que estaba debajo, también con movimiento reducido. Se retira a los 400 ms,
 *  o cuando termina el toque que tenga encima (nucleo/retirar-fondo.js). */
export function cerrarHoja() {
  const fondo = document.getElementById('hoja');
  document.removeEventListener('keydown', teclaEscape);
  const f = alCerrar; alCerrar = null;
  if (fondo) {
    fondo.removeAttribute('id');
    fondo.querySelector('.hoja').inert = true;
    fondo.classList.add('cerrando');
    fondo.classList.remove('abierta');
    if (sinMovimiento()) fondo.querySelector('.hoja').hidden = true;
    if (fondo.retirar) fondo.retirar(); else retirarFondo(fondo);
  }
  f?.();
  // Después de este paso: si se abre otra hoja en el mismo toque, el aviso en espera sigue esperando.
  if (fondo) setTimeout(() => document.dispatchEvent?.(new CustomEvent('hoja-cerrada')), 0);
}
const teclaEscape = ev => { if (ev.key === 'Escape') cerrarHoja(); };

/**
 * Arrastrar la hoja hacia abajo la cierra, como en el teléfono: desde el asa o el título, o desde cualquier parte si
 * su contenido ya está arriba del todo. La hoja sigue al dedo; pasado un tercio de su alto, o con un tirón rápido,
 * se va; si no, vuelve a su lugar. Al soltar, la propia transición de la hoja termina el recorrido.
 */
function arrastrarParaCerrar(fondo) {
  const hoja = fondo.querySelector('.hoja');
  let toque = null;
  const soltar = () => {
    const t = toque; toque = null;
    if (!t?.activo) return;
    hoja.style.transition = ''; hoja.style.transform = '';
    fondo.style.transition = ''; fondo.style.background = '';
    const rapido = t.velocidad > 0.5 && t.dy > 24;
    if (t.dy > hoja.offsetHeight / 3 || rapido) cerrarHoja();
  };
  hoja.addEventListener('touchstart', ev => {
    if (ev.touches.length !== 1 || fondo.classList.contains('cerrando')) { toque = null; return; }
    // Una rueda o un control que se arrastra (data-sin-arrastre) no cierra la hoja al moverlo hacia abajo.
    if (ev.target.closest('[data-sin-arrastre]')) { toque = null; return; }
    const p = ev.touches[0];
    const agarre = ev.target.closest('.asa, h3') && !ev.target.closest('button');
    toque = { x: p.clientX, y: p.clientY, puede: Boolean(agarre) || hoja.scrollTop <= 0, activo: false, dy: 0, velocidad: 0, ultimo: { y: p.clientY, t: performance.now() } };
  }, { passive: true });
  hoja.addEventListener('touchmove', ev => {
    if (!toque) return;
    const p = ev.touches[0], dy = p.clientY - toque.y, dx = p.clientX - toque.x;
    if (!toque.activo) {
      if (!toque.puede || dy < -4 || Math.abs(dx) > Math.abs(dy) + 4) { toque = null; return; } // es desplazar la lista
      if (dy < 6) return;
      toque.activo = true;
      toque.y = p.clientY; // sin salto: la hoja empieza a moverse desde aquí
      hoja.style.transition = 'none'; fondo.style.transition = 'none';
    }
    ev.preventDefault();
    const ahora = performance.now();
    toque.velocidad = (p.clientY - toque.ultimo.y) / Math.max(1, ahora - toque.ultimo.t);
    toque.ultimo = { y: p.clientY, t: ahora };
    toque.dy = Math.max(0, p.clientY - toque.y);
    hoja.style.transform = `translateY(${toque.dy}px)`;
    fondo.style.background = `rgba(0,0,0,${(0.42 * (1 - Math.min(1, toque.dy / hoja.offsetHeight))).toFixed(3)})`;
  }, { passive: false });
  hoja.addEventListener('touchend', soltar);
  hoja.addEventListener('touchcancel', () => { if (toque) { toque.dy = 0; toque.velocidad = 0; } soltar(); });
}

/** Lo de adentro de la hoja: título, nota, contenido y opciones. Un paso nuevo (pasoHoja) lo reemplaza sin cerrarla. */
function htmlHoja({ titulo, nota = '', notaOculta = false, notaEntera = false, contenido = '', opciones = [], atras = null, cerrar = 'Cancelar' }) {
  const corta = notaOculta || notaEntera ? null : notaEnUnaLinea(nota);
  // La salida siempre a la vista (lineamiento L3): así ninguna hoja necesita una opción «Dejar como está» (43).
  return `<div class="asa" aria-hidden="true"></div>
    ${atras ? '<button type="button" class="hoja-atras" data-atras><span aria-hidden="true">‹</span> Atrás</button>' : ''}
    ${cerrar ? `<button type="button" class="hoja-cancelar" data-cancelar>${esc(cerrar)}</button>` : ''}
    <h3 id="hoja-titulo">${esc(titulo)}${nota && notaOculta ? ' <button type="button" class="ayuda ayuda-titulo" data-ayuda-titulo aria-expanded="false" aria-label="¿Qué es?">?</button>' : ''}</h3>
    ${nota ? (corta ? `<p class="nota-hoja pequeno suave">${esc(corta.primera)} <button type="button" class="ayuda ayuda-nota" data-mas-nota aria-expanded="false" aria-label="Leer más">?</button></p><p class="nota-hoja-resto pequeno suave" hidden>${esc(corta.resto)}</p>`
      : `<p class="nota-hoja pequeno${nota.length > 90 && !notaOculta ? ' larga' : ' suave'}"${notaOculta ? ' hidden' : ''}>${esc(nota)}</p>`) : ''}
    ${contenido}
    <ul class="opciones-hoja">${opciones.map((o, i) => `<li${i && o.grupo !== opciones[i - 1].grupo ? ' class="grupo-nuevo"' : ''}>
      <div class="opcion-hoja">
        <button type="button" class="elegir${o.peligro ? ' peligro' : ''}" data-elegir="${esc(o.valor)}">${o.imagen ? `<img class="imagen-opcion" src="${esc(o.imagen)}" alt="" width="64" height="64">` : o.icono ? `<span class="letra icono-hoja ${esc(o.clase || '')}">${o.icono}</span>` : `<span class="letra ${esc(o.clase || '')}">${esc(o.letra)}</span>`}${o.detalle || o.sello ? `<span class="opcion-textos"><span>${esc(o.nombre)}</span>${o.sello ? `<span class="sello-datos">${SELLO}${esc(o.sello)}</span>` : ''}${o.detalle ? `<small>${esc(o.detalle)}</small>` : ''}</span>` : esc(o.nombre)}</button>
        ${o.ayuda ? `<button type="button" class="ayuda" data-ayuda="${esc(o.valor)}" aria-expanded="false" aria-label="¿Qué es ${esc(o.nombre.toLowerCase())}?">?</button>` : ''}
      </div>
      ${o.ayuda ? `<p class="explicacion pequeno" data-explica="${esc(o.valor)}" hidden>${esc(o.ayuda)}</p>` : ''}
    </li>`).join('')}</ul>`;
}

// Lo que responde a los toques de la hoja abierta: cambia con cada paso (pasoHoja), la hoja sigue siendo la misma.
let pasoActual = null;

/**
 * @param titulo   texto de arriba
 * @param nota     explicación corta bajo el título (opcional)
 * @param notaOculta la explicación queda detrás de un "?" junto al título
 * @param notaEntera no acortar la nota (por omisión, una larga queda en su primera frase y un "?")
 * @param contenido HTML ya escapado que va entre la nota y las opciones (por ejemplo, el dibujo de los discos)
 * @param opciones [{ valor, letra, imagen o icono (svg de iconos.js), clase, nombre, detalle?, ayuda?, peligro? }]
 * @param alElegir (valor) => void
 * @param atras    () => void: muestra "‹ Atrás" arriba (para el paso 2 de una hoja en pasos)
 * @param cerrar   texto del botón de arriba a la derecha que cierra sin elegir (por omisión «Cancelar»; '' lo quita)
 * @param alPintar (hoja) => void: después de dibujar, para enlazar controles del contenido
 * @param volver   foco a devolver al cerrar
 */
export function abrirHoja(cfg) {
  const { volver = null } = cfg;
  cerrarHoja(); cerrarMenu();
  document.getElementById?.('barra-deshacer')?.remove(); // iba encima de la hoja y tapaba sus botones de abajo
  const fondo = document.createElement('div');
  fondo.id = 'hoja';
  fondo.className = 'hoja-fondo';
  const hoy = document.getElementById('vista-hoy');
  if (hoy) {
    fondo.classList.add('hoja-de-hoy');
    fondo.style.setProperty('--hoy-base', getComputedStyle(hoy).getPropertyValue('--hoy-base').trim() || '17px');
  }
  fondo.innerHTML = `<div class="hoja" role="dialog" aria-modal="true" aria-labelledby="hoja-titulo">${htmlHoja(cfg)}</div>`;
  pasoActual = cfg;
  document.body.append(fondo);
  fondo.retirar = vigilarFondo(fondo); // antes del clic de abajo: sabe si hay un dedo apoyado al cerrar
  alCerrar = volver ? () => volver.focus?.() : null;
  fondo.addEventListener('click', ev => {
    if (fondo.classList.contains('cerrando')) return; // ya se eligió: un segundo toque no confirma de nuevo
    if (ev.target === fondo) return cerrarHoja();
    if (ev.target.closest('[data-atras]')) return pasoActual.atras?.();
    if (ev.target.closest('[data-cancelar]')) return cerrarHoja();
    const masNota = ev.target.closest('[data-mas-nota]');
    if (masNota) {
      const p = fondo.querySelector('.nota-hoja-resto');
      p.hidden = !p.hidden;
      masNota.setAttribute('aria-expanded', String(!p.hidden));
      return;
    }
    const ayudaTitulo = ev.target.closest('[data-ayuda-titulo]');
    if (ayudaTitulo) {
      const p = fondo.querySelector('.nota-hoja');
      p.hidden = !p.hidden;
      ayudaTitulo.setAttribute('aria-expanded', String(!p.hidden));
      return;
    }
    const ayuda = ev.target.closest('[data-ayuda]');
    if (ayuda) {
      const p = fondo.querySelector(`[data-explica="${CSS.escape(ayuda.dataset.ayuda)}"]`);
      p.hidden = !p.hidden;
      ayuda.setAttribute('aria-expanded', String(!p.hidden));
      return;
    }
    const elegir = ev.target.closest('[data-elegir]');
    if (!elegir) return;
    const v = elegir.dataset.elegir, cfgElegir = pasoActual;
    // Una opción que lleva a otro paso de la misma hoja (sigue(valor) es true) la deja abierta: alElegir llama a pasoHoja.
    if (cfgElegir.sigue?.(v)) return cfgElegir.alElegir(v);
    alCerrar = null; cerrarHoja(); cfgElegir.alElegir(v);
  });
  document.addEventListener('keydown', teclaEscape);
  arrastrarParaCerrar(fondo);
  // El foco entra a la hoja (para el lector de pantalla y Escape), no a la primera opción: en el iPhone eso la
  // dejaba marcada con el borde naranjo, recortado por las esquinas de la lista.
  const hoja = fondo.querySelector('.hoja');
  hoja.tabIndex = -1;
  cfg.alPintar?.(hoja);
  requestAnimationFrame(() => { fondo.classList.add('abierta'); hoja.focus({ preventScroll: true }); document.dispatchEvent?.(new CustomEvent('cambio-abajo')); });
}

/**
 * El paso siguiente de la misma hoja, sin cerrarla ni abrir otra encima (lineamiento L1): cambia lo de adentro con un
 * fundido corto. Si no hay hoja abierta, la abre. Mismo formato que abrirHoja.
 */
export function pasoHoja(cfg) {
  const fondo = document.getElementById('hoja');
  if (!fondo || fondo.classList.contains('cerrando')) return abrirHoja(cfg);
  const hoja = fondo.querySelector('.hoja');
  pasoActual = cfg;
  hoja.innerHTML = htmlHoja(cfg);
  hoja.scrollTop = 0;
  hoja.classList.remove('paso-nuevo'); void hoja.offsetWidth; hoja.classList.add('paso-nuevo');
  // El foco va primero: así un paso con un campo para escribir (Otra actividad) puede quedarse con él y abrir el teclado.
  hoja.focus({ preventScroll: true });
  cfg.alPintar?.(hoja);
}

// ── Menú flotante ──
// El ⋯ de un ejercicio abre un menú que nace del botón tocado (crece desde ahí con un pequeño rebote), en vez de una hoja
// que sube desde abajo: el dedo no tiene que viajar y se ve de dónde salió. Mismo formato de opciones que abrirHoja.
// Se cierra tocando afuera, con Escape o al elegir; las flechas recorren las opciones.
let menuAlCerrar = null;

export function cerrarMenu() {
  const velo = document.getElementById('menu-flotante');
  document.removeEventListener('keydown', teclaMenu);
  const f = menuAlCerrar; menuAlCerrar = null;
  if (velo) {
    velo.removeAttribute('id');
    velo.querySelector('.menu-flotante').inert = true;
    velo.classList.add('cerrando');
    velo.classList.remove('abierto');
    if (velo.retirar) velo.retirar(); else retirarFondo(velo);
  }
  f?.();
}

function teclaMenu(ev) {
  const velo = document.getElementById('menu-flotante');
  if (!velo) return;
  if (ev.key === 'Escape') { ev.preventDefault(); return cerrarMenu(); }
  if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp' && ev.key !== 'Home' && ev.key !== 'End') return;
  ev.preventDefault();
  const items = [...velo.querySelectorAll('[role="menuitem"]')];
  const i = items.indexOf(document.activeElement);
  const n = ev.key === 'Home' ? 0 : ev.key === 'End' ? items.length - 1
    : ev.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
  items[n]?.focus();
}

/**
 * @param desde    el botón que abre el menú (también recibe el foco al cerrar sin elegir)
 * @param titulo   nombre del menú para el lector de pantalla
 * @param opciones [{ valor, icono (svg de iconos.js), clase, nombre, detalle?, grupo?, peligro? }]
 * @param alElegir (valor) => void
 */
export function abrirMenu({ desde, titulo = '', opciones, alElegir }) {
  cerrarHoja(); cerrarMenu();
  const velo = document.createElement('div');
  velo.id = 'menu-flotante';
  velo.className = 'menu-velo';
  velo.innerHTML = `<div class="menu-flotante" role="menu" aria-label="${esc(titulo)}">${opciones.map((o, i) => `<button type="button" role="menuitem" class="menu-opcion${o.peligro ? ' peligro' : ''}${i && o.grupo !== opciones[i - 1].grupo ? ' grupo-nuevo' : ''}" data-elegir="${esc(o.valor)}">${o.icono ? `<span class="icono-menu ${esc(o.clase || '')}">${o.icono}</span>` : ''}<span class="menu-textos"><span>${esc(o.nombre)}</span>${o.detalle ? `<small>${esc(o.detalle)}</small>` : ''}</span></button>`).join('')}</div>`;
  document.body.append(velo);
  velo.retirar = vigilarFondo(velo);
  const menu = velo.querySelector('.menu-flotante');
  const r = desde.getBoundingClientRect();
  const vv = window.visualViewport;
  const pantalla = { ancho: vv?.width || window.innerWidth, alto: vv?.height || window.innerHeight };
  const ancho = Math.min(menu.offsetWidth, pantalla.ancho - 16);
  menu.style.maxHeight = `${pantalla.alto - 16}px`;
  const alto = Math.min(menu.offsetHeight, pantalla.alto - 16);
  const l = lugarMenu(r, ancho, alto, pantalla);
  Object.assign(menu.style, { left: `${l.left}px`, top: `${l.top}px`, transformOrigin: `${l.origenX}px ${l.origenY}px` });
  menuAlCerrar = () => desde.focus?.({ preventScroll: true });
  velo.addEventListener('click', ev => {
    if (velo.classList.contains('cerrando')) return;
    const elegir = ev.target.closest('[data-elegir]');
    if (!elegir) return cerrarMenu();
    const v = elegir.dataset.elegir;
    menuAlCerrar = null; cerrarMenu(); alElegir(v);
  });
  document.addEventListener('keydown', teclaMenu);
  menu.tabIndex = -1;
  requestAnimationFrame(() => { velo.classList.add('abierto'); menu.focus({ preventScroll: true }); });
}
