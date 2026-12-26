// Animaciones de ejercicios dentro de la app, con el movimiento de nucleo/animaciones.js. En todas partes (la ficha, los
// pasos de Hoy, los calentamientos y los estiramientos) la figura es la anatómica: de lado, app/figura-anatomica.js; de
// frente, app/figura-anatomica-frente.js. Los músculos del catálogo van en rojo (nunca como medición de activación) y el
// ritmo es el de nucleo/ritmo-animacion.js. Las miniaturas siguen siendo imágenes.
// Un ejercicio con su ilustración en cuatro cuadros (app/img/movimiento, herramientas/movimiento.mjs) mueve esa misma
// ilustración en vez de la figura: la foto que se tocó en la lista es la que se mueve (Francisco, 22 de diciembre de 2026).
// Desde el 24 de diciembre de 2026 la figura 3D (app/img/figuras) reemplaza a la ilustración a medida que llega: una tira de
// 24 cuadros o, desde el 26 de diciembre, una película de 63 cuadros nítidos (app/reproductor-figura.js).
// La figura es de hombre o de mujer según el sexo del perfil, se encuadra sola y se mueve únicamente mientras está a la
// vista (un solo reloj para todas). Si el teléfono pide reducir movimiento, queda quieta y se puede ver con un toque.
import { R, esc, indice } from './comun.js';
import { varianteDe, VARIANTES } from './figura.js';
import { crearFiguraAnatomica } from './figura-anatomica.js';
import { crearFiguraAnatomicaFrente } from './figura-anatomica-frente.js';
import { proyectarPose } from '../nucleo/animaciones-frente.js';
import { medidas } from '../nucleo/animacion-ejercicios.js';
import { enElTiempo } from '../nucleo/ritmo-animacion.js';
import { ejercicioDelPaso, encuadre, musculosDePaso } from '../nucleo/animaciones.js';
import { CUADROS, cuadroEn, lugarDe, mezclaDe, parteEn, ritmoDe } from '../nucleo/cuadros-movimiento.js';
import { grupoDe, gruposAlRecorrer, gruposQueVienen } from '../nucleo/pelicula-figura.js';
import { figuraEjercicio } from './imagenes.js';
import { anotarFalla } from './registro-figuras.js';
import { bajarPelicula, crearReproductor } from './reproductor-figura.js';
import { sinMovimiento } from './movimiento.js';

const K = 100; // píxeles por metro dentro del dibujo
let activas = [], cuadro = 0;
const mirar = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver(es => {
    for (const e of es) {
      const a = activas.find(x => x.caja === e.target);
      if (!a) continue;
      a.visible = e.isIntersecting;
      a.ultimo = null;
      if (!a.visible) a.cine?.soltar();
      // Salió de la vista antes de su primer cuadro (la hoja que viene subiendo): hay que pedirlo de nuevo.
      else if (a.cine && !a.carga.lista) pintar(a);
    }
    seguir();
  }, { rootMargin: '80px' })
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
  if (a.cine !== undefined) return pintarPelicula(a);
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
/**
 * La película: en marcha se mezclan los dos cuadros vecinos, para que en cámara lenta y al partir o frenar no avance a
 * saltitos; quieta se ve un cuadro entero, sin mezcla. Al recorrer con el dedo se pide el lugar tocado y el que sigue.
 */
function pintarPelicula(a) {
  if (!a.cine) return; // todavía baja: se ve la foto fija
  const x = cuadroEn(a.anim, a.tiempo, a.pelicula.n), i = Math.round(x);
  a.cine.mostrar(a.corre ? x : i, a.corre ? gruposQueVienen(a.pelicula, a.anim, a.tiempo, a.velocidad) : gruposAlRecorrer(a.pelicula, i, a.antes));
  a.antes = i;
}
/** Deja de seguir una animación y libera lo que tenía en memoria. */
function olvidar(a) {
  mirar?.unobserve(a.caja);
  a.cine?.cerrar();
}
// Al ir al fondo el iPhone puede cerrar el decodificador y borrar el lienzo: se suelta todo y, a la vuelta, se dibuja de
// nuevo donde estaba, también si estaba en pausa.
document.addEventListener('visibilitychange', () => {
  for (const a of activas) {
    if (!a.cine) continue;
    if (document.visibilityState === 'hidden') a.cine.soltar();
    else if (a.visible) { a.ultimo = null; pintar(a); }
  }
});
function seguir() {
  activas = activas.filter(a => {
    if (!a.caja.isConnected) olvidar(a);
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
      if (hoja && !hoja.contains(a.caja)) { a.ultimo = null; a.cine?.soltar(); continue; }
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
 * figura 3D o su ilustración en cuadros, o { src, mini, pelicula: true } si la figura es una película; mientras baja, se ve
 * la miniatura, que es el mismo dibujo. desde: el segundo en que parte la tira (nucleo/cuadros-movimiento.js, parteEn).
 */
export function montarAnimacion(caja, anim, { nombre = '', musculos = null, controles = null, tira = null, desde = 0, corre = !sinMovimiento() } = {}) {
  if (!caja || !anim && !tira) return;
  // Una caja puede reutilizarse al cambiar de ejercicio sin salir de la pantalla.
  activas = activas.filter(a => { if (a.caja === caja) olvidar(a); return a.caja !== caja; });
  const a = { caja, visible: !mirar, corre, tiempo: tira ? desde : 0, ultimo: null, velocidad: 1 };
  Object.assign(a, tira?.pelicula ? montarPelicula(a, anim, tira, nombre) : tira ? montarTira(caja, anim, tira, nombre) : montarFigura(caja, anim, nombre, musculos));
  const original = anim;
  anim = a.anim;
  if (controles) controles.hidden = false;
  // Si la figura no llega, no hay nada que pausar ni recorrer: los botones se esconden hasta que llegue.
  const verBotones = si => {
    if (controles) controles.hidden = !si;
    const b = caja.querySelector('.ver-movimiento');
    if (b) b.hidden = !si;
  };
  if (a.carga) Object.assign(a.carga, { alFallar: () => verBotones(false), alLlegar: () => verBotones(true) });
  // El teléfono no logró mostrar la película: la tira de la misma figura, desde donde iba, y si no hay, la foto fija.
  if (tira?.pelicula) a.carga.sinPelicula = () => {
    if (!tira.respaldo) { verBotones(false); fotoNitida(caja.querySelector('.tira'), tira); avisoSinMovimiento(caja, 'Este teléfono no pudo mostrar el movimiento.'); return; }
    const ampliar = caja.querySelector('.ampliar-figura');
    montarAnimacion(caja, original, { nombre, musculos, controles, tira: tira.respaldo, desde: a.tiempo, corre: a.corre });
    if (ampliar) caja.append(ampliar);
  };
  if (controles || !a.corre) {
    const b = document.createElement('button');
    b.type = 'button';
    const reproducir = valor => {
      a.corre = valor;
      a.ultimo = null;
      b.textContent = valor ? 'Pausar' : 'Reproducir';
      if (!valor && a.cine) pintar(a); // en pausa se ve un cuadro entero, no la mezcla de dos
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
        const lugar = Number(a.barra.value); // antes de pausar: al pintar, la barra vuelve a donde iba el reloj
        reproducir(false);
        a.tiempo = Math.min(0.999999, lugar / 1000) * total;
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

const avisoSinMovimiento = (caja, texto) => { if (!caja.querySelector('.tira-sin-red')) caja.insertAdjacentHTML('beforeend', `<p class="tira-sin-red" role="status">${texto}</p>`); };
/** Sin señal y sin copia guardada: queda la foto fija y se dice por qué no se mueve. Vuelve sola con la señal. */
function alVolverLaSenal(caja, marco, pedir) {
  avisoSinMovimiento(caja, navigator.onLine === false ? 'Sin señal: el movimiento aparece cuando vuelva.' : 'No se pudo cargar el movimiento.');
  addEventListener('online', () => {
    if (!caja.isConnected || !caja.contains(marco)) return;
    caja.querySelector('.tira-sin-red')?.remove();
    pedir();
  }, { once: true });
}

/** El marco con la foto fija de fondo: se queda debajo (el movimiento la tapa entera), así no hay un pestañeo en blanco. */
function marcoCon(caja, mini, nombre, dentro) {
  caja.classList.remove('figura-anatomica');
  caja.classList.add('con-tira');
  caja.innerHTML = `<div class="tira" role="img" aria-label="${esc(`Cómo se mueve: ${nombre}`)}"${mini ? ` style="background-image:url('${esc(mini)}')"` : ''}>${dentro}</div>`;
  return caja.firstElementChild;
}

/** La figura 3D en película (app/reproductor-figura.js). Completa "a" cuando llega; el reloj parte con el primer cuadro. */
function montarPelicula(a, anim, { src, mini, respaldo }, nombre) {
  const { caja } = a, marco = marcoCon(caja, mini, nombre, '<canvas aria-hidden="true"></canvas>'), lienzo = marco.firstElementChild;
  const carga = { lista: false, alFallar: null, alLlegar: null, sinPelicula: null }, vigente = () => caja.isConnected && caja.contains(marco);
  const desde = performance.now(), pedir = () => bajarPelicula(src).then(p => {
    if (!vigente()) return;
    a.pelicula = p;
    a.cine = crearReproductor(lienzo, p, {
      alMostrar: () => { carga.lista = true; carga.alLlegar?.(); seguir(); },
      alFallar: () => { if (vigente()) carga.sinPelicula?.(); },
    });
    pintar(a);
  }).catch(e => {
    if (!vigente()) return;
    // Con señal y sin película (no llegó entera o el teléfono no la aceptó): la tira. Sin señal, se espera a que vuelva.
    if (respaldo && navigator.onLine !== false) {
      anotarFalla({ forma: 'archivo', paso: 'bajar', error: e, salieron: 0, ms: performance.now() - desde });
      return carga.sinPelicula?.();
    }
    carga.alFallar?.();
    alVolverLaSenal(caja, marco, pedir);
  });
  pedir();
  return { anim: ritmoDe(anim), pelicula: null, cine: null, carga };
}

/** La tira de la figura 3D o la ilustración en cuadros, dentro de la caja. */
/** Sin movimiento queda la foto de la misma figura en grande y, debajo, la miniatura mientras llega o si no hay señal. */
function fotoNitida(marco, { foto, mini }) {
  if (foto) marco.style.backgroundImage = [foto, mini].filter(Boolean).map(x => `url('${x}')`).join(', ');
}
function montarTira(caja, anim, { src, mini, foto, cuadros: n = CUADROS, columnas = n }, nombre) {
  const marco = marcoCon(caja, mini, nombre, '<i></i><i></i>'), cuadros = [...marco.children], img = new Image();
  for (const c of cuadros) c.style.backgroundSize = `${100 * columnas}% ${100 * n / columnas}%`;
  const carga = { lista: false, alFallar: null, alLlegar: null };
  img.onload = () => {
    for (const c of cuadros) c.style.backgroundImage = `url('${src}')`;
    if (n === CUADROS) marco.style.backgroundImage = 'none'; // la ilustración es transparente: sin esto la foto fija se ve detrás, encimada
    carga.lista = true;
    carga.alLlegar?.();
    seguir();
  };
  img.onerror = () => {
    fotoNitida(marco, { foto, mini });
    carga.alFallar?.();
    alVolverLaSenal(caja, marco, () => { img.src = src; });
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
 * o los que estira o activa el calentamiento o estiramiento. Si el paso es un ejercicio que ya tiene figura 3D, se ve esa.
 */
export function montarAnimaciones(raiz, buscar) {
  raiz?.querySelectorAll('[data-animar]').forEach(caja => {
    const anim = buscar(caja);
    if (!anim) { caja.remove(); return; }
    const paso = { name: caja.dataset.pasoNombre || caja.dataset.animar, clave: caja.dataset.pasoClave, agregar_id: caja.dataset.pasoEj };
    const id = ejercicioDelPaso(paso), tira = figuraEjercicio(id);
    const montar = () => montarAnimacion(caja, anim, { nombre: caja.dataset.animar, musculos: musculosDePaso(paso, x => indice.porId.get(x)), tira, desde: tira ? parteEn(anim, indice.porId.get(id)) : 0 });
    // La figura 3D se baja: en una lista plegada ("Cómo hacerlo"), recién al abrirla.
    const plegada = tira && caja.closest('details:not([open])');
    if (plegada) plegada.addEventListener('toggle', montar, { once: true }); else montar();
  });
}
