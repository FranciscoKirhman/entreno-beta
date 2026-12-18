// Movimiento breve, siempre opcional: si la persona pidió reducir movimiento en su sistema, nada se anima. Solo
// opacidad y desplazamientos cortos: nunca se agranda ni se deforma un dibujo, y nada se repite en bucle.
import { GOLPE_PUNO } from '../nucleo/asistente-capas.js';

const reducir = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: true };
export const sinMovimiento = () => reducir.matches;
const SUAVE = 'cubic-bezier(.2,.7,.3,1)';

function animar(el, cuadros, opciones) {
  if (!el?.animate || sinMovimiento()) return null;
  return el.animate(cuadros, { easing: SUAVE, ...opciones });
}

/** Paso nuevo con el teclado: el foco va a su título, para que se lea qué cambió. */
export function enfocarTitulo(raiz) {
  const h = raiz?.querySelector('h1, h2');
  if (!h) return;
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
}

/** Entrada de una vista nueva: aparece y sube 6 px. Al volver atrás, entra desde la izquierda. */
export function entrarVista(el, vuelta = false) {
  el?.getAnimations?.().forEach(a => a.cancel());
  return animar(el, el?.querySelector('#vista-hoy')
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ opacity: 0, translate: vuelta ? '-14px 0' : '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: vuelta ? 200 : 180 });
}

/** Cambio de paso del cuestionario: entra desde el lado hacia donde se avanza (1) o se retrocede (-1). */
export const entrarPaso = (el, direccion = 1) => animar(el, [{ opacity: 0, translate: `${direccion * 14}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 200 });

/** Entrada escalonada de varias piezas (la portada y las opciones del inicio): una tras otra, cada 60 ms. */
export function entrarEnOrden(elementos, { paso = 60, desde = 40 } = {}) {
  [...elementos].filter(Boolean).forEach((el, i) => animar(el, [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }],
    { duration: 240, delay: desde + i * paso, fill: 'backwards' }));
}

/**
 * Las cifras grandes (minutos, kilos, series) se cuentan desde 0 hasta su valor en 600 ms, una sola vez por elemento.
 * Lee el número tal como está escrito ("3.698", "95"); lo que no es un número se deja quieto.
 */
const contadas = new WeakSet();
export function contarCifras(elementos) {
  if (sinMovimiento() || typeof requestAnimationFrame !== 'function') return;
  for (const el of [...elementos].filter(Boolean)) {
    const texto = el.textContent.trim();
    if (contadas.has(el) || !/^\d{1,3}(\.\d{3})*$|^\d+$/.test(texto)) continue;
    contadas.add(el);
    const meta = Number(texto.replace(/\./g, '')), t0 = performance.now();
    if (meta < 2) continue;
    const paso = t => { const p = Math.min(1, Math.max(0, (t - t0) / 600)); el.textContent = Math.round(meta * (1 - (1 - p) ** 3)).toLocaleString('es-CL'); if (p < 1 && el.isConnected) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  }
}

/** Un cambio recién hecho se marca con un halo del color de "bien" que se apaga (una vez, 900 ms). */
export const destacar = el => animar(el, [{ boxShadow: '0 0 0 3px var(--good)' }, { boxShadow: '0 0 0 3px transparent' }], { duration: 900, easing: 'ease-out' });

/** Un número que cambió solo (el peso en gris que sugiere la app): gira en el eje horizontal para que se note. */
export const girarNumero = el => animar(el, [{ transform: 'rotateX(90deg)', opacity: 0.2 }, { transform: 'rotateX(0deg)', opacity: 1 }], { duration: 320 });

/** Una fila nueva (una serie agregada por un ajuste) entra desde arriba. */
export const entrarFila = el => animar(el, [{ opacity: 0, translate: '0 -8px' }, { opacity: 1, translate: '0 0' }], { duration: 260 });

/**
 * Chispas: un puñado de puntos que salen del centro de "el", suben abriéndose y caen (una sola vez, menos de 1 s).
 * Para lo que se celebra: un récord o la sesión completa. No tapa nada ni recibe toques.
 */
export function chispas(el, { cuantas = 12, fuerza = 1 } = {}) {
  if (!el?.isConnected || sinMovimiento() || typeof document === 'undefined' || !document.body.animate) return;
  const r = el.getBoundingClientRect();
  if (!r.width) return;
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const colores = ['var(--accent)', 'var(--good)', '#F5B83D', 'var(--serie-1)'];
  for (let i = 0; i < cuantas; i++) {
    const p = document.createElement('i');
    const lado = 5 + (i % 3) * 2;
    p.setAttribute('aria-hidden', 'true');
    p.style.cssText = `position:fixed;left:${x - lado / 2}px;top:${y - lado / 2}px;width:${lado}px;height:${lado}px;border-radius:${i % 2 ? '50%' : '2px'};background:${colores[i % colores.length]};pointer-events:none;z-index:40`;
    document.body.append(p);
    const angulo = (i / cuantas) * Math.PI * 2 + Math.random() * 0.5, lejos = (34 + Math.random() * 38) * fuerza;
    const dx = Math.cos(angulo) * lejos, dy = Math.sin(angulo) * lejos - 18 * fuerza;
    // Sube y se abre rápido, después cae y se apaga: dos tramos, como algo lanzado.
    p.animate([{ translate: '0 0', scale: '.4', opacity: 1 }, { translate: `${dx.toFixed(1)}px ${dy.toFixed(1)}px`, scale: '1', opacity: 1, offset: 0.45, easing: 'cubic-bezier(.4,0,1,1)' },
      { translate: `${(dx * 1.25).toFixed(1)}px ${(dy + 46 * fuerza).toFixed(1)}px`, scale: '.5', rotate: `${i % 2 ? 140 : -140}deg`, opacity: 0 }],
      { duration: 700 + Math.random() * 200, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'forwards' });
    setTimeout(() => p.remove(), 1000); // por reloj: con la app en segundo plano la animación no avanza y los puntos quedarían
  }
}

/** Entrada breve de una pose del asistente (al aparecer o al cambiar de pose). */
export const entrarPose = el => animar(el, [{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: 200 });

/**
 * Celebración de una sola vez: la tarjeta aparece y el dibujo da un salto corto, sin cambiar de tamaño. Con las capas del
 * asistente (nucleo/asistente-capas.js: capasAsistente), además levanta el puño: el cuerpo queda fijo y el brazo gira en
 * el hombro. Si las capas no están listas a tiempo, salta como antes; con "reducir movimiento", nada se mueve.
 */
export async function celebrar(tarjeta, personaje, capas = null) {
  animar(tarjeta, [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 260 });
  const brazo = capas && !sinMovimiento() ? await conCapas(personaje, capas) : null;
  animar(brazo?.parentElement || personaje, [{ translate: '0 0' }, { translate: '0 -10px', offset: 0.35 }, { translate: '0 0', offset: 0.7 }, { translate: '0 -4px', offset: 0.85 }, { translate: '0 0' }],
    { duration: 600, delay: brazo ? 0 : 60 }); // en total, menos de 700 ms
  if (brazo) animar(brazo, GOLPE_PUNO, { duration: 600, easing: 'linear' });
  chispas(brazo?.parentElement || personaje, { cuantas: 16, fuerza: 1.3 });
}

/** Cambia la pose por sus capas (cuerpo y brazo) cuando las dos imágenes ya se pueden dibujar; si tardan, null. */
async function conCapas(img, { cuerpo, brazo, origen }) {
  const capas = [cuerpo, brazo].map(src => Object.assign(new Image(320, 320), { src, alt: '', decoding: 'async' }));
  const listas = await Promise.race([Promise.all(capas.map(c => c.decode())).then(() => true, () => false), new Promise(r => setTimeout(() => r(false), 250))]);
  if (!listas || !img?.isConnected) return null;
  const caja = document.createElement('span');
  caja.className = `${img.className} personaje-capas`;
  caja.setAttribute('aria-hidden', 'true');
  capas[1].className = 'personaje-brazo';
  capas[1].style.transformOrigin = origen;
  caja.append(...capas);
  img.replaceWith(caja);
  return capas[1];
}

const ESTILO = ['backgroundColor', 'borderColor', 'boxShadow', 'color'];
const estiloDe = el => { const c = getComputedStyle(el); return Object.fromEntries(ESTILO.map(k => [k, c[k]])); };

/** Selector para reencontrar un control después de repintar: su id, su nombre y valor, o sus atributos data-*. */
export function selectorDe(el) {
  if (!el || el === document.body || !el.tagName) return null;
  if (el.id) return `#${CSS.escape(el.id)}`;
  if (el.tagName === 'INPUT' && el.name) return `input[name="${CSS.escape(el.name)}"]${['radio', 'checkbox'].includes(el.type) ? `[value="${CSS.escape(el.value)}"]` : ''}`;
  // Las casillas de una misma lista comparten sus data-* y se distinguen por su valor.
  const datos = [...el.attributes].filter(a => a.name.startsWith('data-') || (a.name === 'value' && ['radio', 'checkbox'].includes(el.type)));
  return datos.length ? el.tagName.toLowerCase() + datos.map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('') : null;
}

/**
 * Repinta una vista sin mover la pantalla ni perder el foco del teclado. Si se indica el control tocado, su borde y
 * su fondo pasan del estado anterior al nuevo en 140 ms (solo color: nada cambia de tamaño ni empuja a los demás).
 */
export function repintarConservando(pintar, tocado = null) {
  const y = scrollY, enfocado = document.activeElement;
  const selector = selectorDe(tocado), selectorFoco = selectorDe(enfocado);
  const visible = el => el.closest('label') || el; // una casilla se ve en su etiqueta
  const antes = tocado?.isConnected ? estiloDe(visible(tocado)) : null;
  pintar();
  scrollTo(0, y);
  const foco = selectorFoco && document.querySelector(selectorFoco);
  if (foco && foco !== document.activeElement) foco.focus({ preventScroll: true });
  const nuevo = selector && document.querySelector(selector);
  if (nuevo && antes) {
    const despues = estiloDe(visible(nuevo));
    if (ESTILO.some(k => antes[k] !== despues[k])) animar(visible(nuevo), [antes, despues], { duration: 140, easing: 'ease-out' });
  }
  return nuevo;
}

/**
 * Gráficos que se dibujan al llegar a una pantalla: las líneas se trazan de izquierda a derecha en 600 ms (sus puntos
 * aparecen cuando la línea pasa, y el área bajo la línea del progreso aparece detrás) y las barras crecen desde la
 * izquierda. Cada gráfico se dibuja la primera vez que queda a la vista; las barras se recortan, no se estiran, así sus
 * bordes redondeados no se deforman.
 */
const LINEA = 600;
/** Traza un gráfico ahora (también al cambiar de medida o de período). Devuelve sus animaciones. */
export function trazarGrafico(g) {
  if (!g?.animate || sinMovimiento()) return [];
  const anims = [];
  const svg = g.querySelector('svg');
  const ancho = svg?.viewBox?.baseVal?.width || 1;
  g.querySelectorAll('.g-linea, .gh-linea:not(.en-curso)').forEach(l => {
    const largo = l.getTotalLength?.() || 0;
    const caja = largo ? l.getBBox?.() : null;
    if (!largo || !caja) return;
    const x0 = caja.x / ancho, x1 = (caja.x + caja.width) / ancho;
    anims.push(l.animate([{ strokeDasharray: `${largo} ${largo}`, strokeDashoffset: largo }, { strokeDasharray: `${largo} ${largo}`, strokeDashoffset: 0 }],
      { duration: Math.max(120, (x1 - x0) * LINEA), delay: x0 * LINEA, easing: 'linear', fill: 'backwards' }));
  });
  g.querySelectorAll('.g-punto, .gh-punto').forEach(p => anims.push(animar(p, [{ opacity: 0 }, { opacity: 1 }],
    { duration: 160, delay: (p.cx.baseVal.value / ancho) * LINEA, fill: 'backwards' })));
  g.querySelectorAll('.gh-area, .gh-linea.en-curso').forEach(a => anims.push(animar(a, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: LINEA * 0.6, fill: 'backwards' })));
  g.querySelectorAll('.pista i, .pista-franja i').forEach((b, i) => anims.push(animar(b, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
    { duration: 420, delay: Math.min(i, 8) * 40, fill: 'backwards' })));
  return anims.filter(Boolean);
}

let observador = null, enEspera = [];
export function dibujarGraficos(raiz) {
  observador?.disconnect();
  observador = null;
  enEspera.forEach(a => a.finish()); // los que nunca llegaron a la vista quedan dibujados (por si se vuelve a verlos)
  enEspera = [];
  if (!raiz || sinMovimiento() || !raiz.animate || typeof IntersectionObserver !== 'function') return;
  const grupos = [...raiz.querySelectorAll('.grafico, .grafico-hevy, .barras-semana, .franja-musculos')];
  if (!grupos.length) return;
  const dibujar = trazarGrafico;
  // Los que ya se ven se dibujan de inmediato; los de más abajo esperan, sin dibujar, hasta asomarse.
  const esperando = new Map();
  observador = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    observador?.unobserve(e.target);
    (esperando.get(e.target) || []).forEach(a => { a.play(); enEspera = enEspera.filter(x => x !== a); });
  }), { threshold: 0.35 });
  for (const g of grupos) {
    const r = g.getBoundingClientRect(), anims = dibujar(g);
    if (r.top < innerHeight * 0.9 && r.bottom > 0) continue;
    anims.forEach(a => a.pause());
    esperando.set(g, anims);
    enEspera.push(...anims);
    observador.observe(g);
  }
}

/**
 * La marca de lo elegido (la píldora de la semana, el anillo del día) se desliza desde donde estaba hasta el botón
 * nuevo y se pasa apenas antes de quedar. Las pantallas se vuelven a dibujar enteras, así que se recuerda dónde quedó
 * cada marca (por `clave`) y se anima desde ahí si el cambio es reciente. Con movimiento reducido no hay marca: queda el
 * estilo de siempre del botón elegido. El contenedor tiene que estar posicionado (position:relative).
 * @param contenedor  la fila o la grilla
 * @param elegido     el botón elegido (o null)
 * @param clave       qué marca es, para recordar dónde quedó
 * @param clase       clase de la marca (su estilo va en el CSS de cada pantalla)
 * @param margen      cuánto sobresale la marca del botón, por lado (el anillo del día)
 * @param color       la marca toma el color del texto del botón elegido
 */
const marcas = new Map();
export function deslizarMarca(contenedor, elegido, { clave, clase = 'pildora', margen = 0, color = false } = {}) {
  if (!contenedor) return;
  contenedor.querySelector(`:scope > .${clase}`)?.remove();
  if (!elegido || sinMovimiento()) { marcas.delete(clave); contenedor.classList.remove('con-pildora'); return; }
  const r = { x: elegido.offsetLeft - margen, y: elegido.offsetTop - margen, w: elegido.offsetWidth + 2 * margen, h: elegido.offsetHeight + 2 * margen };
  const caja = c => ({ transform: `translate(${c.x}px, ${c.y}px)`, width: `${c.w}px`, height: `${c.h}px` });
  const marca = document.createElement('i');
  marca.className = clase;
  marca.setAttribute('aria-hidden', 'true');
  Object.assign(marca.style, caja(r));
  if (color) marca.style.color = getComputedStyle(elegido).color;
  // Al final: con el mismo z-index, se pinta sobre el fondo de los demás botones y bajo su texto.
  contenedor.append(marca);
  contenedor.classList.add('con-pildora');
  const antes = marcas.get(clave), ahora = performance.now();
  marcas.set(clave, { ...r, t: ahora });
  if (antes && ahora - antes.t < 5000 && (antes.x !== r.x || antes.y !== r.y || antes.w !== r.w)) {
    marca.animate([caja(antes), caja(r)], { duration: 380, easing: 'cubic-bezier(.3,1.35,.5,1)' });
  }
}
