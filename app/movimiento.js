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

/**
 * "Para la próxima" (app/progresion-sesion.js): lo de antes se tacha y lo nuevo sube rodando, solo los caracteres que
 * cambian ("80 kg" a "82,5 kg": rueda desde el "2"), como un contador. El aria-label del párrafo ya dice el cambio,
 * así que los pedazos van ocultos al lector; al terminar queda el texto de siempre.
 */
export function rodarCambio(item, retraso = 0) {
  const nuevo = item?.querySelector('.prox-cambio strong'), antes = item?.querySelector('.prox-antes')?.textContent || '';
  if (!nuevo || sinMovimiento() || !nuevo.animate) return;
  const texto = nuevo.textContent;
  let desde = 0;
  while (desde < texto.length && texto[desde] === antes[desde]) desde++;
  nuevo.classList.add('rodando');
  nuevo.textContent = '';
  const piezas = [...texto].map((c, i) => {
    const s = document.createElement('i');
    s.textContent = c;
    s.setAttribute('aria-hidden', 'true');
    nuevo.append(s);
    return i >= desde ? s : null;
  }).filter(Boolean);
  item.style.setProperty('--retraso', `${retraso}ms`);
  item.classList.add('prox-rueda');
  const anims = piezas.map((s, i) => s.animate([{ transform: 'translateY(105%)', opacity: 0.2 }, { transform: 'none', opacity: 1 }],
    { duration: 520, delay: retraso + 380 + i * 35, easing: 'cubic-bezier(.3,1.35,.5,1)', fill: 'backwards' }));
  Promise.all(anims.map(a => a.finished)).then(() => { if (nuevo.isConnected) { nuevo.textContent = texto; nuevo.classList.remove('rodando'); } }, () => {});
}

/**
 * Un botón que se aplica solo (Aplicar de "Para la próxima") se llena de izquierda a derecha con el tiempo que le
 * queda: se ve que va a pasar solo, sin leer la cuenta. `hecho` es la parte ya corrida (0 a 1).
 */
export function llenarBoton(boton, hecho, ms) {
  if (!boton || sinMovimiento() || !boton.animate || ms <= 0) return;
  const lleno = document.createElement('i');
  lleno.className = 'boton-lleno';
  lleno.setAttribute('aria-hidden', 'true');
  boton.classList.add('se-llena');
  boton.prepend(lleno);
  const p = Math.min(1, Math.max(0, hecho));
  lleno.animate([{ transform: `scaleX(${p})` }, { transform: 'scaleX(1)' }], { duration: ms, easing: 'linear', fill: 'forwards' });
}

/**
 * Empezar se vuelve la sesión: el botón vuela desde donde se tocó hasta "Terminar" en la cabecera de la sesión,
 * cambiando de forma y de texto en el camino, y los ejercicios entran uno tras otro. Llamar con la caja del botón
 * (getBoundingClientRect) tomada antes de cambiar de pantalla, y con la pantalla nueva ya pintada.
 */
export function volarAlDestino(desde, destino, { lista = [] } = {}) {
  if (!desde || !destino?.animate || sinMovimiento() || typeof requestAnimationFrame !== 'function') return;
  const texto = destino.textContent.trim();
  destino.style.visibility = 'hidden';
  // Es un adorno: si el teléfono se demora en dibujarlo, no parte, y nunca dura más que esto desde el toque. Antes podía
  // aparecer tarde y quedar un "Empezar" flotando sobre las series.
  const pedido = performance.now();
  let v = null;
  const fin = () => { destino.style.visibility = ''; v?.remove(); };
  setTimeout(fin, 900);
  [...lista].slice(0, 6).forEach((el, i) => animar(el, [{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 300, delay: 220 + i * 60, fill: 'backwards' }));
  // Dos cuadros: la pantalla nueva ya se acomodó (va arriba, o al ejercicio en curso) y la cabecera está en su lugar.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const hasta = destino.getBoundingClientRect(), cs = getComputedStyle(destino);
    if (!hasta.width || !destino.isConnected || performance.now() - pedido > 300) return fin();
    v = document.createElement('div');
    v.setAttribute('aria-hidden', 'true');
    v.style.cssText = `position:fixed;z-index:30;left:0;top:0;display:grid;place-items:center;overflow:hidden;white-space:nowrap;pointer-events:none;background:${cs.backgroundColor};color:${cs.color};font:${cs.font}`;
    v.innerHTML = `<span style="grid-area:1/1">Empezar</span><span style="grid-area:1/1;opacity:0">${texto.replace(/[<&]/g, '')}</span>`;
    document.body.append(v);
    const caja = r => ({ transform: `translate(${r.left}px, ${r.top}px)`, width: `${r.width}px`, height: `${r.height}px` });
    const vuelo = v.animate([{ ...caja(desde), borderRadius: '14px' }, { ...caja(hasta), borderRadius: cs.borderRadius }],
      { duration: 500, easing: 'cubic-bezier(.3,1.15,.4,1)', fill: 'forwards' });
    v.firstElementChild.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' });
    v.lastElementChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 200, fill: 'forwards' });
    vuelo.finished.then(fin, fin);
  }));
}

/**
 * Ejercicio cambiado (desde el ⋯, el banco o un ajuste en vivo): el nombre viejo sube y se va, el nuevo entra desde
 * abajo, la miniatura gira como una carta y la tarjeta se ilumina un momento. El nombre viejo es solo un dibujo
 * (oculto al lector); la tarjeta ya tiene el nombre nuevo.
 */
export function voltearEjercicio(tarjeta, nombreAntes = '') {
  const textos = tarjeta?.querySelector('.ej-textos');
  if (!textos?.animate || sinMovimiento()) return;
  const cab = textos.parentElement;
  if (nombreAntes) {
    const viejo = document.createElement('span');
    viejo.className = 'nombre ej-nombre-viejo';
    viejo.setAttribute('aria-hidden', 'true');
    viejo.textContent = nombreAntes;
    viejo.style.cssText = `left:${textos.offsetLeft}px;top:${textos.offsetTop}px;width:${textos.offsetWidth}px`;
    cab.append(viejo);
    const sale = viejo.animate([{ translate: '0 0', opacity: 1 }, { translate: '0 -110%', opacity: 0 }], { duration: 240, easing: 'ease-in', fill: 'forwards' });
    const quitar = () => viejo.remove();
    sale.finished.then(quitar, quitar);
    setTimeout(quitar, 600);
  }
  textos.animate([{ translate: '0 70%', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 420, delay: 90, easing: 'cubic-bezier(.3,1.25,.5,1)', fill: 'backwards' });
  animar(cab.querySelector('.ej-abrir, .miniatura'), [{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg)', offset: 0.5 }, { transform: 'rotateY(0)' }], { duration: 420 });
  setTimeout(() => destacar(tarjeta), 380);
}

/**
 * Lo que se despliega (los <details> de toda la app) crece hasta su alto y al cerrar se recoge, también en el iPhone:
 * Safari no sabe animar ::details-content (principios.css lo hace donde se puede), así que aquí se anima el alto del
 * <details> con un clic en su resumen. Los que ya maneja el navegador, los que otro código atendió y los toques en un
 * botón dentro del resumen quedan como siempre.
 */
const EN_CURSO = new WeakMap();
export function instalarDespliegue(raiz = typeof document !== 'undefined' ? document : null) {
  if (!raiz || (typeof CSS !== 'undefined' && CSS.supports?.('interpolate-size', 'allow-keywords'))) return;
  raiz.addEventListener('click', ev => {
    if (ev.defaultPrevented || sinMovimiento()) return;
    const resumen = ev.target.closest?.('summary');
    const d = resumen?.parentElement;
    if (!d || d.tagName !== 'DETAILS' || resumen !== d.querySelector(':scope > summary') || !d.animate) return;
    if (ev.target.closest('a, button, input, select, textarea, label') && ev.target.closest('summary') === resumen && ev.target !== resumen) return;
    ev.preventDefault();
    // Un toque a medio camino da vuelta lo que estaba pasando.
    const previo = EN_CURSO.get(d), desde = d.getBoundingClientRect().height; // el alto de ahora, aunque vaya a medias
    previo?.anim.cancel();
    const abrir = previo ? !previo.abrir : !d.open;
    d.style.overflow = 'clip';
    if (abrir) d.open = true;
    const cs = getComputedStyle(d), bordes = d.offsetHeight - d.clientHeight;
    // Cerrado se ve solo el resumen, con el relleno y el borde de la caja.
    const hasta = abrir ? d.offsetHeight : resumen.offsetHeight + bordes + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const a = d.animate([{ height: `${desde}px` }, { height: `${hasta}px` }], { duration: abrir ? 300 : 220, easing: abrir ? 'cubic-bezier(.2,.8,.2,1)' : 'cubic-bezier(.4,0,.2,1)' });
    EN_CURSO.set(d, { anim: a, abrir });
    if (abrir) [...d.children].filter(c => c !== resumen).forEach(c => animar(c, [{ opacity: 0, translate: '0 -4px' }, { opacity: 1, translate: '0 0' }], { duration: 240, delay: 60 }));
    a.onfinish = () => { if (!abrir) d.open = false; d.style.overflow = ''; EN_CURSO.delete(d); };
    a.oncancel = () => { d.style.overflow = ''; };
  });
}

/**
 * Las carpetas de Entrenar ("Tu plan", "Mis rutinas") se repintan enteras al plegarse: aquí se recoge el contenido
 * antes de repintar, o crece después, y la flecha gira con un rebote. `alternar` cambia el estado y repinta; `id` es
 * el del botón de la carpeta, para encontrarlo en la pantalla nueva.
 */
export function plegarCarpeta(boton, alternar) {
  const caja = boton?.closest('section');
  const flecha = s => s?.querySelector('.carpeta-flecha');
  if (!caja?.animate || sinMovimiento()) { alternar(); return; }
  const id = boton.id, abierta = boton.getAttribute('aria-expanded') === 'true', desde = caja.offsetHeight;
  const giro = (el, a, b) => animar(el, [{ transform: `rotate(${a}deg)` }, { transform: `rotate(${b}deg)` }], { duration: 380, easing: 'cubic-bezier(.3,1.45,.5,1)' });
  if (abierta) {
    caja.style.overflow = 'clip';
    giro(flecha(caja), 90, 0);
    const a = caja.animate([{ height: `${desde}px` }, { height: `${boton.offsetHeight}px` }], { duration: 220, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    let hecho = false;
    const fin = () => { if (hecho) return; hecho = true; alternar(); };
    a.finished.then(fin, fin);
    setTimeout(fin, 400);
    return;
  }
  alternar();
  const nueva = document.getElementById(id)?.closest('section');
  if (!nueva) return;
  const hasta = nueva.offsetHeight;
  nueva.style.overflow = 'clip';
  giro(flecha(nueva), 0, 90);
  const a = nueva.animate([{ height: `${desde}px` }, { height: `${hasta}px` }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
  const limpiar = () => { nueva.style.overflow = ''; };
  a.finished.then(limpiar, limpiar);
  [...nueva.children].filter(c => c.id !== id).forEach((c, i) => animar(c, [{ opacity: 0, translate: '0 -4px' }, { opacity: 1, translate: '0 0' }], { duration: 240, delay: 60 + i * 40 }));
}

/**
 * Copiar se vuelve visto: el botón dice "Copiado" con un visto que se dibuja, en verde, y a los 1,8 s vuelve a ser el
 * botón de siempre. El aviso escrito de abajo se queda (lo lee el lector de pantalla y explica qué hacer).
 */
const copiados = new WeakMap();
export function marcarCopiado(boton) {
  if (!boton) return;
  if (!copiados.has(boton)) copiados.set(boton, { html: boton.innerHTML });
  const antes = copiados.get(boton);
  clearTimeout(antes.reloj);
  boton.classList.add('copiado');
  boton.innerHTML = '<svg class="icono visto-copiado" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 9.5 17 19 7"/></svg><span>Copiado</span>';
  antes.reloj = setTimeout(() => {
    if (!boton.isConnected) return;
    boton.classList.remove('copiado');
    boton.innerHTML = antes.html;
    animar(boton, [{ opacity: 0.4 }, { opacity: 1 }], { duration: 220 });
  }, 1800);
}

/**
 * Título que se achica al bajar (Mi plan, Progreso y Perfil), como las apps del iPhone: el título grande se achica y se
 * apaga al subir la página, y su nombre aparece chico en una barra de arriba, translúcida. Sigue al dedo (no corre por
 * reloj). Con movimiento reducido no hay barra: el título se va con la página, como siempre.
 */
const VISTAS_TITULO = '#vista-miplan > h1, #vista-progreso > h1, #vista-mas > h1';
let barraTitulo = null, marcoTitulo = 0;
export function actualizarTitulo() {
  if (typeof document === 'undefined') return;
  const h1 = sinMovimiento() ? null : document.querySelector(VISTAS_TITULO);
  if (!h1) { if (barraTitulo) barraTitulo.classList.remove('ver'); return; }
  if (!barraTitulo) {
    barraTitulo = document.createElement('div');
    barraTitulo.className = 'titulo-chico';
    barraTitulo.setAttribute('aria-hidden', 'true'); // el título de verdad sigue en la página
    barraTitulo.innerHTML = '<span></span>';
    document.body.append(barraTitulo);
  }
  // Sin cuenta la barra se va con la página (no queda pegada): la barra chica va arriba del todo, no a media pantalla.
  const cabecera = document.querySelector('.barra');
  const arriba = cabecera && getComputedStyle(cabecera).position === 'sticky' ? cabecera.offsetHeight : 0;
  barraTitulo.style.top = `${arriba}px`;
  barraTitulo.firstChild.textContent = h1.textContent.trim();
  barraTitulo.classList.add('ver');
  const r = h1.getBoundingClientRect(), alto = barraTitulo.offsetHeight + arriba, y = scrollY;
  // 0 arriba del todo; 1 cuando la base del título llega a la mitad de la barra chica (el título va pegado arriba, así
  // que se cuenta lo que se bajó, no dónde quedó).
  const recorrido = Math.max(r.height, r.top + y + r.height - alto / 2);
  const t = Math.min(1, Math.max(0, y / recorrido));
  h1.style.transformOrigin = 'left bottom';
  h1.style.opacity = String(1 - t);
  h1.style.transform = t ? `scale(${(1 - t * 0.12).toFixed(3)})` : '';
  barraTitulo.style.setProperty('--t', t.toFixed(3));
}
export function instalarTitulo() {
  if (typeof addEventListener !== 'function') return;
  const pedir = () => { cancelAnimationFrame(marcoTitulo); marcoTitulo = requestAnimationFrame(actualizarTitulo); };
  addEventListener('scroll', pedir, { passive: true });
  // Una pantalla que se repinta a la misma altura (Mi plan al cambiar algo) trae un título nuevo, sin desplazarse.
  const app = document.getElementById('app');
  if (app && typeof MutationObserver === 'function') new MutationObserver(pedir).observe(app, { childList: true });
}
