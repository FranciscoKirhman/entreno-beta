// Tu año: la entrada de fin de año en Entrenar y las historias animadas que abre (app/wrapped/). Sale del 31 de
// diciembre al 7 de enero, sobre la fecha y nunca con una sesión en curso. La X la quita hasta que se vuelve a abrir la
// app, y vista una vez deja de saltar. Los números salen de las sesiones de quien tiene la cuenta abierta
// (nucleo/wrapped.js); la historia de dos, además, de las veces que coincidió con su pareja anotada en la base.
import { ambitoDatos, E, R, guardar, hoy, indice, modoEjemplo } from './comun.js';
import * as nube from './nube.js';
import { anioDeWrapped, wrappedDe } from '../nucleo/wrapped.js';
import { enTexto } from '../nucleo/wrapped-texto.js';
import { codigoDe, conJuntos, leerCodigo, LARGO_MAXIMO } from '../nucleo/wrapped-juntos.js';
import { abrirHoja, cerrarHoja } from './hoja.js';
import { esAsistido, nombrePrincipal } from '../nucleo/catalogo.js';
import { sinMovimiento } from './movimiento.js';

let listo = null, de = null; // el año ya sumado: Entrenar se redibuja seguido y sumar miles de series cada vez pesa
function elAnio() {
  const anio = anioDeWrapped(hoy());
  if (!anio || modoEjemplo) return null;
  const nombre = R()?.apodo || '', clave = `${anio}|${E.sesiones?.length}|${E.sesiones?.at(-1)?.id}|${nombre}`;
  if (de !== clave || listo?.de !== E.sesiones) { de = clave; listo = { de: E.sesiones, w: wrappedDe({ sesiones: E.sesiones || [], anio, nombre, ejercicios: new Map(indice.ejercicios.map(e => [e.id, { nombre: nombrePrincipal(e), musculo: e.musculos_primarios?.[0] }])), asistidos: new Set(indice.ejercicios.filter(esAsistido).map(e => e.id)) }) }; }
  return listo.w && { anio, w: listo.w };
}

// El código de quien entrena contigo queda solo en este teléfono, y se borra cuando la entrada deja de salir.
const CLAVE_DOS = 'entreno-tu-anio-dos';
const codigoGuardado = anio => { try { const x = JSON.parse(localStorage.getItem(CLAVE_DOS) || 'null'); return x?.anio === anio ? x.codigo : null; } catch { return null; } };
const olvidarCodigo = () => { try { localStorage.removeItem(CLAVE_DOS); localStorage.removeItem(CLAVE_CUENTA); } catch { /* sin almacenamiento */ } };
const conDos = ({ anio, w }) => conJuntos(w, { sesiones: E.sesiones || [], anio, codigo: codigoGuardado(anio), cuenta: deLaCuenta(anio)?.datos });

// Con pareja anotada en la base la historia de dos sale sola. Lo último que contestó la cuenta queda en este teléfono, para
// verla también sin señal, y se borra junto con el código.
const CLAVE_CUENTA = 'entreno-tu-anio-cuenta', ESPERA_CUENTA = 7000;
let pedido = null, pedidoEn = 0, pedidoDe = '';
const deLaCuenta = anio => { try { const x = JSON.parse(localStorage.getItem(CLAVE_CUENTA) || 'null'); return x?.anio === anio && x.de === ambitoDatos ? x : null; } catch { return null; } };
const conSesion = () => nube.conectado() && nube.usuarioId() === ambitoDatos;

/** Pregunta por la pareja apenas la cuenta conecta. Falle o demore, nada se detiene: sigue lo que ya se sabía. */
function preguntar(x) {
  const clave = `${ambitoDatos}|${x.anio}|${E.sesiones?.length}`;
  if (pedido || (pedidoDe === clave && Date.now() - pedidoEn < 300000)) return pedido;
  return (pedido = (async () => {
    for (let i = 0; i < 60 && !conSesion(); i++) await new Promise(r => setTimeout(r, 250));
    if (!conSesion() || navigator.onLine === false) return;
    const de = ambitoDatos, datos = await conPlazo(nube.miAnioDeDos(x.anio), 15000);
    if (de !== ambitoDatos) return;
    pedidoEn = Date.now(); pedidoDe = clave;
    const antes = JSON.stringify(deLaCuenta(x.anio)?.datos ?? null);
    try { localStorage.setItem(CLAVE_CUENTA, JSON.stringify({ anio: x.anio, de, datos })); } catch { return; }
    if (JSON.stringify(datos ?? null) !== antes) setTimeout(() => alDia(x)); // después de quien ya esperaba la respuesta
  })().catch(e => console.warn('la historia de dos', e?.message || e)).finally(() => { pedido = null; }));
}

/** Llegó algo nuevo cuando ya se preparaba, o ya estaba lista: se prepara otra vez, sin perder el toque de quien espera. */
function alDia(x) {
  const c = carga, y = elAnio();
  if (!c || abierto || !y || y.anio !== x.anio || c.clave === JSON.stringify(elMio(y))) return;
  const q = c.toque; c.toque = null; soltar();
  const n = preparar(y);
  if (q) { n.toque = q; n.o?.apura(); pintar(); }
}

/** El año como lo leen las historias: con la de dos si está el código, y si no, con la invitación en su lugar. */
const elMio = x => { const w = { ...conDos(x), anio: x.anio }; if (!w.juntos) w.invita = true; return w; };

/** Prueba un código pegado y, si sirve, lo guarda en este teléfono. Devuelve el año de dos o qué falta. */
function ponerCodigo(x, texto) {
  const sesiones = E.sesiones || [], codigo = String(texto || '').trim(), mio = codigoDe({ sesiones, anio: x.anio, nombre: x.w.nombre });
  if (codigo.includes(mio)) return { error: 'Ese es tu código. Falta el que te mandaron.' };
  if (!leerCodigo(codigo, x.anio)) return { error: 'Ese código no sirve. Pégalo entero, como te llegó.' };
  if (!conJuntos(x.w, { sesiones, anio: x.anio, codigo }).juntos) return { error: 'Partieron juntos muy pocas veces este año para contarlo.' };
  try { localStorage.setItem(CLAVE_DOS, JSON.stringify({ anio: x.anio, codigo })); } catch { return { error: 'No se pudo guardar en este teléfono.' }; }
  return { w: elMio(x) };
}

/** Manda el código por donde la persona quiera. Devuelve qué decirle, o el código para copiarlo a mano. */
async function mandarCodigo(x) {
  const texto = codigoDe({ sesiones: E.sesiones || [], anio: x.anio, nombre: x.w.nombre });
  try { if (navigator.share) { await navigator.share({ text: texto }); return 'Enviado. Ahora falta el suyo.'; } } catch (e) { if (e?.name === 'AbortError') return ''; }
  try { await navigator.clipboard.writeText(texto); return 'Copiado. Mándaselo.'; } catch { return { copia: texto }; }
}

/** La historia de dos desde el final: cada uno manda su código por donde quiera, y se cruza en el teléfono de quien lo pega. */
function sumarADos(x, abrir) {
  abrirHoja({
    titulo: 'Sumar a quien entrena contigo',
    nota: 'Mándale tu código y pega aquí el suyo.',
    contenido: `<div class="tu-anio-dos"><p class="pequeno suave">Tu código lleva tu nombre, a qué hora partiste cada entrenamiento del año y tus récords con barra. No lleva nada más, y no pasa por ninguna cuenta.</p>
      <button type="button" class="boton secundario" id="dos-mandar">Mandar mi código</button>
      <label class="pequeno" for="dos-codigo">El código que te mandaron</label>
      <textarea id="dos-codigo" rows="3" maxlength="${LARGO_MAXIMO}" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="ENTRENO."></textarea>
      <p class="crear-error" id="dos-error" role="alert"></p></div>`,
    opciones: [{ valor: 'sumar', clase: 'confirmar', nombre: 'Sumar y ver' }],
    sigue: () => true,
    alPintar: hoja => {
      hoja.querySelector('#dos-mandar').onclick = async ev => {
        const z = await mandarCodigo(x);
        if (z?.copia) { hoja.querySelector('#dos-codigo').value = z.copia; hoja.querySelector('#dos-error').textContent = 'Copia este texto y mándaselo.'; } else if (z) ev.target.textContent = z;
      };
    },
    alElegir: () => {
      const r = ponerCodigo(x, document.getElementById('dos-codigo')?.value);
      if (r.error) { document.getElementById('dos-error').textContent = r.error; return; }
      cerrarHoja(); abrir();
    },
  });
}

/** Los estilos y la letra de los números se piden solo cuando la entrada sale: el resto del año no pesan nada. */
let vestido = null, vestida = false;
const vestir = () => (vestido ||= (async () => {
  const hoja = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./wrapped/wrapped.css', import.meta.url).href });
  const puesta = new Promise(r => { hoja.onload = hoja.onerror = r; });
  document.head.append(hoja);
  const letra = new FontFace('Anybody', `url(${new URL('./wrapped/anybody.woff2', import.meta.url).href}) format("woff2")`, { weight: '100 900', stretch: '50% 150%' });
  document.fonts.add(letra);
  await Promise.all([puesta, letra.load().catch(() => {})]);
  vestida = true;
})());

// El cero del año es un disco de pesas, la marca de estas historias.
const DISCO = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#1b2024"/><circle cx="20" cy="20" r="15.5" fill="none" stroke="#f6efe2" stroke-width="1.2"/><circle cx="20" cy="20" r="6.8" fill="#c9ccd2"/><circle cx="20" cy="20" r="2.6" fill="#1b2024"/><path d="M20 7.5v4M20 28.5v4M7.5 20h4M28.5 20h4" stroke="#f6efe2" stroke-width="2.6" stroke-linecap="round"/></svg>';

/** La entrada, o nada. enCurso: con una sesión empezada no se muestra. */
export function entradaAnioHtml({ enCurso = false } = {}) {
  if (enCurso) soltar();
  const x = enCurso ? null : elAnio();
  if (!x && !anioDeWrapped(hoy())) olvidarCodigo();
  if (!x) return '';
  return `<section class="wre" id="tu-anio" data-anio="${x.anio}" aria-label="Tu año en Entreno" hidden>
    <button type="button" class="wre-abre"><span class="wre-n" aria-hidden="true">${[...String(x.anio)].map((n, i) => (i === 1 && n === '0' ? `<i class="di" style="--i:1">${DISCO}</i>` : `<i style="--i:${i}">${n}</i>`)).join('')}</span><span class="wre-t"><b>Mi ${x.anio} en Entreno</b><span class="wre-que"></span></span><span class="wre-barra" role="progressbar" aria-label="Preparando" aria-valuemin="0" aria-valuemax="100"><i></i></span></button>
    <button type="button" class="wre-x" aria-label="Quitar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></section>`;
}

// La X dura mientras la app sigue abierta: al cerrarla, o al salir de ella y volver, la entrada sale de nuevo.
let quitada = false;
const mostrar = () => { const el = banda(), x = el && elAnio(); if (!x || !vestida || quitada) return; el.hidden = false; pintar(); if (!visto(x.anio)) setTimeout(() => el.isConnected && !quitada && preparar(x), 400); };
document.addEventListener('visibilitychange', () => { if (document.hidden || !quitada) return; quitada = false; mostrar(); });

const marcar = (anio, como) => { E.tuAnio = { ...E.tuAnio, [anio]: como }; guardar(); };
const visto = anio => E.tuAnio?.[anio] === 'visto';

export function enlazarEntradaAnio(raiz) {
  const el = raiz.querySelector('#tu-anio'), x = el && elAnio();
  if (!x) return;
  // Se prepara sola si todavía no se ha visto; ya vista, recién al tocarla.
  preguntar(x);
  vestir().then(() => { if (el.isConnected) mostrar(); });
  el.querySelector('.wre-abre').onclick = () => { const r = el.getBoundingClientRect(); tocar(x, { x: r.left + r.width * 0.25, y: r.top + r.height / 2 }); };
  el.querySelector('.wre-x').onclick = () => {
    quitada = true; soltar();
    const fin = () => { el.hidden = quitada; };
    if (sinMovimiento()) return fin();
    el.animate([{ height: `${el.offsetHeight}px`, opacity: 1 }, { height: '0px', opacity: 0, marginTop: 0, marginBottom: 0 }], { duration: 220, easing: 'ease-in' }).onfinish = fin;
  };
}

// La carga. Antes de abrir se deja todo hecho y se mide el teléfono (wrapped/preparar.js), para que las historias corran
// a la calidad más alta que aguante y sin tirones. Trabaja en pedazos cortos, solo con la entrada a la vista.
let carga = null, abierto = false, vigia = 0, perdidas = 0, parte = 0, sinGraficos = false;
const SE_SUELTA = 180000; // sin verla, o ya cerrada, la memoria de la tarjeta gráfica se devuelve a los 3 minutos
const banda = () => document.getElementById('tu-anio');
const aLaVista = () => !!banda()?.getClientRects().length && !document.getElementById('hoja');

/** La entrada se redibuja con Hoy: aquí toma el estado de la carga que ya venía. */
function pintar() {
  const el = banda();
  if (!el) return;
  const anio = Number(el.dataset.anio), cargando = carga ? carga.estado === 'carga' : !visto(anio) && !sinGraficos;
  el.className = `wre ${cargando ? (carga?.toque ? 'carga apura' : 'carga') : visto(anio) ? 'vista' : 'llena'}`;
  const que = cargando ? (carga?.toque ? 'Ya casi, se abre solo' : 'Preparando…') : visto(anio) ? 'Tócalo para verlo de nuevo' : 'Listo, tócalo', letra = el.querySelector('.wre-que');
  if (letra.textContent !== que) letra.textContent = que;
  avanzar();
}
function avanzar() {
  const barra = banda()?.querySelector('.wre-barra'), f = carga?.avance || 0;
  if (!barra) return;
  barra.firstElementChild.style.transform = `scaleX(${f.toFixed(3)})`;
  barra.setAttribute('aria-valuenow', Math.round(f * 100));
}

function soltar() {
  const c = carga;
  if (!c || abierto) return;
  carga = null; clearInterval(vigia);
  c.toque?.audio?.close?.();
  c.o?.suelta(); c.obrero?.(null); c.hilo?.terminate();
}

function vigilar(c) {
  let ultima = Date.now();
  clearInterval(vigia);
  vigia = setInterval(() => {
    if (carga !== c) return;
    if (document.getElementById('vista-hoy')) { soltar(); return; } // empezó a entrenar
    if (abierto || (aLaVista() && !document.hidden && !c.cerrada)) ultima = Date.now();
    if (Date.now() - ultima > SE_SUELTA) { soltar(); pintar(); }
  }, 2000);
}

const conPlazo = (p, ms) => { let r; return Promise.race([p, new Promise((_, no) => { r = setTimeout(() => no(Error('sin-señal')), ms); })]).finally(() => clearTimeout(r)); };

function preparar(x) {
  if (carga?.o?.terminado && !abierto && (carga.o.roto || carga.o.L?.gl.isContextLost())) soltar(); // se la quitaron mientras no se veía
  const w = elMio(x), clave = JSON.stringify(w);
  if (carga?.clave === clave || (carga && abierto)) return carga;
  soltar();
  const c = carga = { clave, w, estado: 'carga', avance: 0, toque: null, o: null, hilo: null, obrero: null, sin: null, cerrada: false };
  pintar(); vigilar(c);
  (async () => {
    if (sinGraficos) throw Error('sin-graficos');
    const [{ prepararWrapped }, { usarObrero }, { guardaMalla }] = await conPlazo(Promise.all([import('./wrapped/preparar.js'), import('./wrapped/liquido.js'), import('./wrapped/pelis.js'), import('./wrapped/motor.js'), vestir()]), 20000);
    // Sin saber todavía si hay pareja, se espera a la cuenta un momento: así la historia de dos entra de una vez.
    if (ambitoDatos !== 'local' && !deLaCuenta(x.anio) && navigator.onLine !== false && preguntar(x)) {
      await conPlazo(pedido, ESPERA_CUENTA).catch(() => {});
      if (carga !== c) return;
      c.w = elMio(x); c.clave = JSON.stringify(c.w);
    }
    if (carga !== c) return;
    c.obrero = usarObrero;
    try { c.hilo = new Worker(new URL('./wrapped/calculo.js', import.meta.url), { type: 'module' }); usarObrero(c.hilo, guardaMalla); } catch { /* sin hilo aparte calcula aquí mismo */ }
    c.o = prepararWrapped({ w: c.w, puede: aLaVista, alAvance: f => { if (carga === c) { c.avance = f; avanzar(); } } });
    // El teléfono puede quitarle la tarjeta gráfica a la app cuando está atrás: se prepara otra vez, sin insistir.
    c.o.alPerder = () => { if (carga !== c || abierto) return; const q = c.toque; c.toque = null; soltar(); if (++perdidas < 3 && !visto(x.anio)) { const n = preparar(x); if (q) { n.toque = q; n.o?.apura(); } } else q?.audio?.close?.(); pintar(); };
    if (c.toque) c.o.apura();
    await c.o.listo;
  })().catch(e => {
    if (carga !== c) return;
    console.warn('tu año', e);
    // Sin gráficos o sin archivos: las cifras en palabras. Si lo que falló fue la carga, se abre preparando sobre la marcha.
    if (e?.message === 'sin-graficos') sinGraficos = true;
    c.sin = c.o && !sinGraficos ? 'carga' : 'texto';
    c.o?.suelta(); c.o = null; c.obrero?.(null); c.hilo?.terminate(); c.hilo = null;
  }).then(() => {
    if (carga !== c) return;
    const q = c.toque; c.toque = null; c.estado = 'lista'; pintar();
    if (q && aLaVista()) abrirAnio(x, c, q); else q?.audio?.close?.();
  });
  return c;
}

/** Un toque en la entrada: abre, o si todavía carga lo apura y se abre sola al terminar. */
function tocar(x, desde) {
  if (abierto || carga?.toque) return;
  // El sonido solo parte dentro del toque: se prepara antes de esperar nada.
  const A = window.AudioContext || window.webkitAudioContext, audio = A ? new A({ latencyHint: 'interactive' }) : null;
  audio?.resume?.().catch(() => {});
  const c = preparar(x);
  if (c.estado === 'carga') { c.toque = { desde, audio }; c.o?.apura(); pintar(); return; }
  abrirAnio(x, c, { desde, audio });
}

/** Sin animaciones también hay año: las mismas cifras, en palabras. */
function verEnTexto(c) {
  abrirHoja({
    titulo: `Mi ${c.w.anio} en Entreno`,
    nota: sinGraficos ? 'Este teléfono no muestra las animaciones. Estas son tus cifras.' : 'Las animaciones no alcanzaron a bajar. Estas son tus cifras; con señal, vuelve a probar.',
    notaEntera: true,
    contenido: `<dl class="tu-anio-texto">${enTexto(c.w).map(([n, que]) => `<div><dt>${que}</dt><dd>${n}</dd></div>`).join('')}</dl>`,
    opciones: [{ valor: 'listo', clase: 'confirmar', nombre: 'Listo' }],
    sigue: () => true,
    alElegir: () => cerrarHoja(),
  });
}

/** El video o la imagen, con la hoja de compartir del teléfono; si no hay, se descarga. */
async function compartir(blob, nombre, anio) {
  const archivo = new File([blob], `mi-${anio}-${nombre}`, { type: blob.type });
  if (navigator.canShare?.({ files: [archivo] })) return navigator.share({ files: [archivo] });
  const url = URL.createObjectURL(blob), enlace = Object.assign(document.createElement('a'), { href: url, download: archivo.name });
  document.body.append(enlace); enlace.click(); enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function abrirAnio(x, c, { desde, audio }) {
  if (abierto) return;
  if (c.sin === 'texto') { audio?.close?.(); soltar(); pintar(); return verEnTexto(c); }
  abierto = true;
  const { anio } = x, barra = document.querySelector('meta[name="theme-color"]'), color = barra?.content;
  let inertes = [];
  const volver = () => {
    for (const [n, antes] of inertes) n.inert = antes;
    document.documentElement.classList.remove('con-historias');
    if (barra) barra.content = color;
    abierto = false;
  };
  try {
    const { abrirWrapped } = await import('./wrapped/motor.js');
    inertes = [...document.body.children].map(n => [n, n.inert]);
    for (const [n] of inertes) n.inert = true;
    document.documentElement.classList.add('con-historias');
    const cerrar = (motivo, k) => {
      volver();
      if (motivo === 'sin-graficos') { audio?.close?.(); sinGraficos = true; soltar(); pintar(); verEnTexto(c); return; }
      // Se quedó sin tarjeta gráfica a mitad de camino: se prepara otra vez y sigue en la historia donde iba.
      if (motivo === 'perdido') { audio?.close?.(); parte = k; soltar(); pintar(); preparar(x); return; }
      c.cerrada = true; parte = 0;
      marcar(anio, 'visto');
      if (!c.o || c.o.roto) soltar();
      pintar();
      if (motivo === 'sumar') setTimeout(() => sumarADos(x, () => { banda()?.scrollIntoView({ block: 'nearest' }); tocar(x, null); }), 60);
      else banda()?.querySelector('.wre-abre').focus({ preventScroll: true });
    };
    await abrirWrapped({ en: document.body, w: c.w, desde, audio, preparado: c.o, parte, sumar: !c.w.juntos, dos: { mandar: () => mandarCodigo(x), poner: texto => { const q = ponerCodigo(x, texto); if (q.w) { c.w = q.w; c.clave = JSON.stringify(q.w); } return q; } }, compartir: (b, nombre) => compartir(b, nombre, anio), alCerrar: cerrar, alColor: q => { if (barra) barra.content = q; } });
  } catch (e) {
    console.error(e);
    document.querySelector('.wr-fuera')?.remove();
    volver(); audio?.close?.(); soltar(); pintar();
    verEnTexto(c);
  }
}
