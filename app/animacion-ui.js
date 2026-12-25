// Animaciones de ejercicios dentro de la app, con el movimiento de nucleo/animaciones.js. En todas partes (la ficha, los
// pasos de Hoy, los calentamientos y los estiramientos) la figura es la anatómica: de lado, app/figura-anatomica.js; de
// frente, app/figura-anatomica-frente.js. Los músculos del catálogo van en rojo (nunca como medición de activación) y el
// ritmo es el de nucleo/ritmo-animacion.js. Las miniaturas siguen siendo imágenes.
// Un ejercicio con su ilustración en cuatro cuadros (app/img/movimiento, herramientas/movimiento.mjs) mueve esa misma
// ilustración en vez de la figura: la foto que se tocó en la lista es la que se mueve (Francisco, 22 de diciembre de 2026).
// Desde el 24 de diciembre de 2026 la figura 3D (app/img/figuras) reemplaza a la ilustración a medida que llega: 24 cuadros.
// La figura es de hombre o de mujer según el sexo del perfil, se encuadra sola y se mueve únicamente mientras está a la
// vista (un solo reloj para todas). Si el teléfono pide reducir movimiento, queda quieta y se puede ver con un toque.
import { R, esc, indice } from './comun.js';
import { varianteDe, VARIANTES } from './figura.js';
import { crearFiguraAnatomica } from './figura-anatomica.js';
import { crearFiguraAnatomicaFrente } from './figura-anatomica-frente.js';
import { proyectarPose } from '../nucleo/animaciones-frente.js';
import { medidas } from '../nucleo/animacion-ejercicios.js';
import { enElTiempo } from '../nucleo/ritmo-animacion.js';
import { encuadre, musculosDePaso } from '../nucleo/animaciones.js';
import { CUADROS, cuadroEn, lugarDe, mezclaDe, ritmoDe } from '../nucleo/cuadros-movimiento.js';
import { sinMovimiento } from './movimiento.js';

const K = 100; // píxeles por metro dentro del dibujo
let activas = [], cuadro = 0;
const mirar = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver(es => { for (const e of es) { const a = activas.find(x => x.caja === e.target); if (a) { a.visible = e.isIntersecting; a.ultimo = null; } } seguir(); }, { rootMargin: '80px' })
  : null;

function pintar(a) {
  const { s, fase, enFase, aire = 0, total } = enElTiempo(a.anim, a.tiempo);
  if (a.barra) {
    a.barra.value = Math.round(1000 * (a.tiempo % total) / total);
    if (a.etiqueta.textContent !== fase.nombre) {
      a.etiqueta.textContent = fase.nombre;
      a.barra.setAttribute('aria-valuetext', fase.nombre);
    }
  }
  if (a.cuadros) return pintarCuadros(a);
  const p = a.anim.pose(s, a.m, fase, enFase);
  a.figura.dibujar({ ...(a.anim.vista === 'frente' ? proyectarPose(p, a.anim.camara) : p), radioCabeza: a.m.cabeza }, { aire });
}
/** La tira de cuadros: el de abajo y, un instante, el siguiente encima. Solo toca lo que cambió. */
function pintarCuadros(a) {
  const { abajo, encima, opacidad } = mezclaDe(cuadroEn(a.anim, a.tiempo, a.n), a.n), lugar = i => lugarDe(i, a.n, a.columnas);
  const poner = (el, prop, v) => { if (el.style[prop] !== v) el.style[prop] = v; };
  poner(a.cuadros[0], 'backgroundPosition', lugar(abajo));
  poner(a.cuadros[1], 'backgroundPosition', lugar(encima));
  poner(a.cuadros[1], 'opacity', opacidad.toFixed(2));
}
function seguir() {
  activas = activas.filter(a => {
    if (!a.caja.isConnected) mirar?.unobserve(a.caja);
    return a.caja.isConnected;
  });
  if (cuadro || !activas.some(a => a.visible && a.corre)) return;
  const paso = ahora => {
    cuadro = 0;
    if (activas.some(a => !a.caja.isConnected)) return seguir();
    let continuar = false;
    const hoja = document.getElementById('hoja');
    for (const a of activas) {
      // Mientras la figura baja se ve su foto fija: el movimiento parte cuando llega (onload llama a seguir).
      if (!a.visible || !a.corre || a.carga && !a.carga.lista) continue;
      continuar = true;
      // La que quedó tapada por una hoja no se dibuja: sigue desde donde iba cuando la hoja se cierra.
      if (hoja && !hoja.contains(a.caja)) { a.ultimo = null; continue; }
      if (a.ultimo != null) a.tiempo += Math.min(80, ahora - a.ultimo) * a.velocidad / 1000;
      a.ultimo = ahora;
      pintar(a);
    }
    if (continuar) cuadro = requestAnimationFrame(paso);
  };
  cuadro = requestAnimationFrame(paso);
}

/**
 * Pone la animación dentro de "caja". nombre: para el lector de pantalla. musculos: { primarios, secundarios } del
 * catálogo, que se pintan en rojo; sin músculos, la figura queda gris. tira: { src, mini, cuadros, columnas } si el ejercicio tiene su
 * figura 3D o su ilustración en cuadros; mientras baja, se ve la miniatura, que es el mismo dibujo. desde: el
 * segundo en que parte la tira (nucleo/cuadros-movimiento.js, parteEn).
 */
export function montarAnimacion(caja, anim, { nombre = '', musculos = null, controles = null, tira = null, desde = 0 } = {}) {
  if (!caja || !anim && !tira) return;
  // Una caja puede reutilizarse al cambiar de ejercicio sin salir de la pantalla.
  activas = activas.filter(a => a.caja !== caja);
  mirar?.unobserve(caja);
  const a = { caja, visible: !mirar, corre: !sinMovimiento(), tiempo: tira ? desde : 0, ultimo: null, velocidad: 1, ...(tira ? montarTira(caja, anim, tira, nombre) : montarFigura(caja, anim, nombre, musculos)) };
  anim = a.anim;
  if (controles) controles.hidden = false;
  // Si la figura no llega, no hay nada que pausar ni recorrer: los botones se esconden hasta que llegue.
  const verBotones = si => {
    if (controles) controles.hidden = !si;
    const b = caja.querySelector('.ver-movimiento');
    if (b) b.hidden = !si;
  };
  if (a.carga) Object.assign(a.carga, { alFallar: () => verBotones(false), alLlegar: () => verBotones(true) });
  if (controles || !a.corre) {
    const b = document.createElement('button');
    b.type = 'button';
    const reproducir = valor => {
      a.corre = valor;
      a.ultimo = null;
      b.textContent = valor ? 'Pausar' : 'Reproducir';
      seguir();
    };
    b.onclick = () => reproducir(!a.corre);
    if (controles) {
      controles.innerHTML = '<div><strong></strong><button type="button" aria-pressed="false">Cámara lenta</button></div><input type="range" min="0" max="1000" value="0" aria-label="Recorrer la repetición">';
      a.etiqueta = controles.querySelector('strong');
      a.barra = controles.querySelector('input');
      const lento = controles.querySelector('button');
      lento.before(b);
      lento.onclick = () => {
        a.velocidad = a.velocidad === 1 ? 0.4 : 1;
        lento.setAttribute('aria-pressed', String(a.velocidad !== 1));
      };
      const total = anim.fases.reduce((t, f) => t + f.seg, 0);
      a.barra.onpointerdown = () => reproducir(false);
      a.barra.oninput = () => {
        reproducir(false);
        a.tiempo = Math.min(0.999999, Number(a.barra.value) / 1000) * total;
        pintar(a);
      };
    } else {
      b.className = 'ver-movimiento';
      caja.append(b);
    }
    reproducir(a.corre);
  }
  activas.push(a);
  pintar(a);
  mirar?.observe(caja);
  seguir();
}

/** La figura 3D o la ilustración en cuadros, dentro de la caja. */
function montarTira(caja, anim, { src, mini, cuadros: n = CUADROS, columnas = n }, nombre) {
  caja.classList.remove('figura-anatomica');
  caja.classList.add('con-tira');
  caja.innerHTML = `<div class="tira" role="img" aria-label="${esc(`Cómo se mueve: ${nombre}`)}"${mini ? ` style="background-image:url('${esc(mini)}')"` : ''}><i></i><i></i></div>`;
  const marco = caja.firstElementChild, cuadros = [...marco.children], img = new Image();
  for (const c of cuadros) c.style.backgroundSize = `${100 * columnas}% ${100 * n / columnas}%`;
  const carga = { lista: false, alFallar: null, alLlegar: null };
  // La foto fija se queda debajo (los cuadros la tapan enteros): así no hay un pestañeo en blanco al cambiar.
  img.onload = () => {
    for (const c of cuadros) c.style.backgroundImage = `url('${src}')`;
    carga.lista = true;
    carga.alLlegar?.();
    seguir();
  };
  // Sin señal y sin copia guardada: queda la foto fija y se dice por qué no se mueve. Vuelve sola con la señal.
  img.onerror = () => {
    carga.alFallar?.();
    if (!caja.querySelector('.tira-sin-red')) caja.insertAdjacentHTML('beforeend', `<p class="tira-sin-red" role="status">${navigator.onLine === false ? 'Sin señal: el movimiento aparece cuando vuelva.' : 'No se pudo cargar el movimiento.'}</p>`);
    addEventListener('online', () => {
      if (!caja.isConnected || !caja.contains(marco)) return;
      caja.querySelector('.tira-sin-red')?.remove();
      img.src = src;
    }, { once: true });
  };
  img.src = src;
  return { anim: ritmoDe(anim), cuadros, n, columnas, carga };
}

/** La figura anatómica dibujada con el movimiento de nucleo/animaciones.js. */
function montarFigura(caja, anim, nombre, musculos) {
  caja.classList.remove('con-tira');
  const variante = varianteDe(R()), m = medidas(VARIANTES[variante].estatura), e = encuadre(anim, m);
  const x = e.x * K, y = -(e.y + e.lado) * K, lado = e.lado * K;
  caja.innerHTML = `<svg viewBox="${x.toFixed(1)} ${y.toFixed(1)} ${lado.toFixed(1)} ${lado.toFixed(1)}" role="img" aria-label="${esc(`Cómo se mueve: ${nombre}`)}">
    ${anim.suelo === false ? '' : `<line x1="${(x - 10).toFixed(1)}" y1="0" x2="${(x + lado + 10).toFixed(1)}" y2="0" stroke="var(--line)" stroke-width="1.5"/>`}<g></g></svg>`;
  const crear = anim.vista === 'frente' ? crearFiguraAnatomicaFrente : crearFiguraAnatomica;
  caja.classList.add('figura-anatomica');
  const figura = crear(caja.querySelector('g'), { escala: K, variante, musculos: musculos || {}, sombra: anim.suelo !== false });
  return { anim, m, figura };
}

/**
 * Monta todas las animaciones marcadas con [data-animar] dentro de "raiz", con la función que entrega cada una. Los
 * músculos salen del paso (data-paso-nombre, data-paso-clave y data-paso-ej): los del ejercicio si es uno del catálogo,
 * o los que estira o activa el calentamiento o estiramiento.
 */
export function montarAnimaciones(raiz, buscar) {
  raiz?.querySelectorAll('[data-animar]').forEach(caja => {
    const anim = buscar(caja);
    if (!anim) { caja.remove(); return; }
    const paso = { name: caja.dataset.pasoNombre || caja.dataset.animar, clave: caja.dataset.pasoClave, agregar_id: caja.dataset.pasoEj };
    montarAnimacion(caja, anim, { nombre: caja.dataset.animar, musculos: musculosDePaso(paso, id => indice.porId.get(id)) });
  });
}
