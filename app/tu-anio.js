// Tu año: la entrada de fin de año en Entrenar y las historias animadas que abre (app/wrapped/). Sale del 31 de
// diciembre al 7 de enero, sobre la fecha y nunca con una sesión en curso. Se puede quitar, y vista una vez deja de
// saltar. Los números salen solo de las sesiones de quien tiene la cuenta abierta (nucleo/wrapped.js).
import { E, R, guardar, hoy, indice, modoEjemplo, avisar } from './comun.js';
import { anioDeWrapped, wrappedDe } from '../nucleo/wrapped.js';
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
const olvidarCodigo = () => { try { localStorage.removeItem(CLAVE_DOS); } catch { /* sin almacenamiento */ } };
const conDos = ({ anio, w }) => conJuntos(w, { sesiones: E.sesiones || [], anio, codigo: codigoGuardado(anio) });

/** La historia de dos: cada uno manda su código por donde quiera, y se cruza en el teléfono de quien lo pega. */
function sumarADos({ anio, w }, abrir) {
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
        const texto = codigoDe({ sesiones: E.sesiones || [], anio, nombre: w.nombre });
        try { if (navigator.share) { await navigator.share({ text: texto }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
        try { await navigator.clipboard.writeText(texto); ev.target.textContent = 'Copiado. Mándaselo.'; } catch { hoja.querySelector('#dos-codigo').value = texto; hoja.querySelector('#dos-error').textContent = 'Copia este texto y mándaselo.'; }
      };
    },
    alElegir: () => {
      const codigo = document.getElementById('dos-codigo')?.value || '', error = document.getElementById('dos-error');
      if (!leerCodigo(codigo, anio)) { error.textContent = 'Ese código no sirve. Pégalo entero, como te llegó.'; return; }
      if (!conJuntos(w, { sesiones: E.sesiones || [], anio, codigo }).juntos) { error.textContent = 'Partieron juntos muy pocas veces este año para contarlo.'; return; }
      try { localStorage.setItem(CLAVE_DOS, JSON.stringify({ anio, codigo: codigo.trim() })); } catch { error.textContent = 'No se pudo guardar en este teléfono.'; return; }
      cerrarHoja(); abrir();
    },
  });
}

/** Los estilos y la letra de los números se piden solo cuando la entrada sale: el resto del año no pesan nada. */
let vestido = null;
const vestir = () => (vestido ||= (async () => {
  const hoja = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./wrapped/wrapped.css', import.meta.url).href });
  const puesta = new Promise(r => { hoja.onload = hoja.onerror = r; });
  document.head.append(hoja);
  const letra = new FontFace('Anybody', `url(${new URL('./wrapped/anybody.woff2', import.meta.url).href}) format("woff2")`, { weight: '100 900', stretch: '50% 150%' });
  document.fonts.add(letra);
  await Promise.all([puesta, letra.load().catch(() => {})]);
})());

// El cero del año es un disco de pesas, la marca de estas historias.
const DISCO = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#1b2024"/><circle cx="20" cy="20" r="15.5" fill="none" stroke="#f6efe2" stroke-width="1.2"/><circle cx="20" cy="20" r="6.8" fill="#c9ccd2"/><circle cx="20" cy="20" r="2.6" fill="#1b2024"/><path d="M20 7.5v4M20 28.5v4M7.5 20h4M28.5 20h4" stroke="#f6efe2" stroke-width="2.6" stroke-linecap="round"/></svg>';

/** La entrada, o nada. enCurso: con una sesión empezada no se muestra. */
export function entradaAnioHtml({ enCurso = false } = {}) {
  const x = enCurso ? null : elAnio();
  if (!x && !anioDeWrapped(hoy())) olvidarCodigo();
  if (!x || E.tuAnio?.[x.anio] === 'quitado') return '';
  const vista = E.tuAnio?.[x.anio] === 'visto';
  return `<section class="wre${vista ? ' vista' : ''}" id="tu-anio" aria-label="Tu año en Entreno" hidden>
    <button type="button" class="wre-abre"><span class="wre-n" aria-hidden="true">${[...String(x.anio)].map((n, i) => (i === 1 && n === '0' ? `<i class="di" style="--i:1">${DISCO}</i>` : `<i style="--i:${i}">${n}</i>`)).join('')}</span><span class="wre-t"><b>Mi ${x.anio} en Entreno</b>${vista ? 'Tócalo para verlo de nuevo' : 'Tócalo para verlo'}</span></button>
    <button type="button" class="wre-x" aria-label="Quitar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></section>`;
}

const marcar = (anio, como) => { E.tuAnio = { ...E.tuAnio, [anio]: como }; guardar(); };

export function enlazarEntradaAnio(raiz) {
  const el = raiz.querySelector('#tu-anio'), x = el && elAnio();
  if (!x) return;
  vestir().then(() => { if (el.isConnected) el.hidden = false; });
  el.querySelector('.wre-abre').onclick = () => { const r = el.getBoundingClientRect(); abrirAnio(x, { x: r.left + r.width * 0.25, y: r.top + r.height / 2 }, el); };
  el.querySelector('.wre-x').onclick = () => {
    marcar(x.anio, 'quitado');
    const fin = () => el.remove();
    if (sinMovimiento()) return fin();
    el.animate([{ height: `${el.offsetHeight}px`, opacity: 1 }, { height: '0px', opacity: 0, marginTop: 0, marginBottom: 0 }], { duration: 220, easing: 'ease-in' }).onfinish = fin;
  };
}

/** El video o la imagen, con la hoja de compartir del teléfono; si no hay, se descarga. */
async function compartir(blob, nombre, anio) {
  const archivo = new File([blob], `mi-${anio}-${nombre}`, { type: blob.type });
  if (navigator.canShare?.({ files: [archivo] })) return navigator.share({ files: [archivo] });
  const url = URL.createObjectURL(blob), enlace = Object.assign(document.createElement('a'), { href: url, download: archivo.name });
  document.body.append(enlace); enlace.click(); enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

let abriendo = false;
async function abrirAnio({ anio, w: solo }, desde, el) {
  if (abriendo) return;
  abriendo = true;
  const w = conDos({ anio, w: solo });
  // El sonido solo parte dentro del toque: se prepara antes de esperar los archivos.
  const A = window.AudioContext || window.webkitAudioContext, audio = A ? new A({ latencyHint: 'interactive' }) : null;
  audio?.resume?.().catch(() => {});
  const barra = document.querySelector('meta[name="theme-color"]'), color = barra?.content;
  let inertes = [];
  try {
    const [{ abrirWrapped }, { usarObrero }, { guardaMalla }] = await Promise.all([import('./wrapped/motor.js'), import('./wrapped/liquido.js'), import('./wrapped/pelis.js'), vestir()]);
    let hilo = null;
    try { hilo = new Worker(new URL('./wrapped/calculo.js', import.meta.url), { type: 'module' }); usarObrero(hilo, guardaMalla); } catch { /* sin hilo aparte calcula aquí mismo */ }
    inertes = [...document.body.children].map(n => [n, n.inert]);
    for (const [n] of inertes) n.inert = true;
    document.documentElement.classList.add('con-historias');
    const cerrar = motivo => {
      for (const [n, antes] of inertes) n.inert = antes;
      document.documentElement.classList.remove('con-historias');
      if (barra) barra.content = color;
      hilo?.terminate();
      if (motivo === 'sin-graficos') { audio?.close?.(); avisar('No se pudo abrir: este teléfono no muestra estas animaciones.'); return; }
      marcar(anio, 'visto');
      if (motivo === 'sumar') setTimeout(() => sumarADos({ anio, w: solo }, () => abrirAnio({ anio, w: solo }, null, el)), 60);
      if (el.isConnected) { el.classList.add('vista'); el.querySelector('.wre-t').lastChild.textContent = 'Tócalo para verlo de nuevo'; el.querySelector('.wre-abre').focus({ preventScroll: true }); }
    };
    await abrirWrapped({ en: document.body, w: { ...w, anio }, desde, audio, sumar: !w.juntos, compartir: (b, nombre) => compartir(b, nombre, anio), alCerrar: cerrar, alColor: c => { if (barra) barra.content = c; } });
  } catch (e) {
    console.error(e);
    for (const [n, antes] of inertes) n.inert = antes;
    document.documentElement.classList.remove('con-historias');
    audio?.close?.();
    avisar('No se pudo abrir tu año. Prueba de nuevo con señal.');
  } finally { abriendo = false; }
}
