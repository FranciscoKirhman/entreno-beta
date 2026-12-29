// Cronómetro de descanso entre series: parte solo al marcar una serie, con el descanso que indica el plan, y avisa
// al terminar (vibra en Android y suena un pitido corto). Se dibuja sobre el menú, fuera de la vista, así sigue
// corriendo aunque la vista se vuelva a dibujar o se cambie de pantalla. Cuenta por la hora en que termina, no por el
// tiempo que la app está abierta, y esa hora queda guardada: si el teléfono cierra la app, al volver sigue donde va
// (reponerDescanso; Francisco, 23 de diciembre de 2026: "el tiempo de descanso se corta cuando cierro la app").
import { imagenAsistente, asistenteActual } from './cuestionario.js';
import { entrarPose, entrarFila } from './movimiento.js';
import { ajuste } from './ajustes-sesion.js';
import { programarAvisoDescanso, cancelarAvisoDescanso } from './aviso-descanso.js';

let fin = 0, reloj = null, audio = null, etiqueta = '', siguientes = [], textoFinal = '¡A la siguiente serie!';
// Con varios tramos (el cardio que sube de a poco, un estiramiento por lados) se ve el nombre del tramo que corre.
let variosTramos = false;
// Series por tiempo (plancha y parecidas): al terminar, o al tocar Listo antes, se avisa cuántos segundos se hicieron.
let alFin = null, inicio = 0;
// El anillo alrededor del asistente se vacía con el tramo; inicioTramo y fin dicen cuánto queda.
let inicioTramo = 0;
// Descanso cumplido: en vez de cerrarse, el reloj cuenta cuánto te pasas ("+00:45"), hasta la serie siguiente, "Cerrar"
// o 5 minutos. Solo en el descanso entre series (no en los tramos ni en las series por tiempo). Los descansos más
// largos que los pedidos eran la mayor parte de los minutos de más (nucleo/descansos.js, 4 de noviembre de 2026).
let entreSeries = false, cumplido = 0, relojExtra = null;
// Si terminó con la app cerrada o escondida, al volver se dice igual cuánto hace que terminó, al menos 20 segundos
// (vistoCumplido: cuándo se mostró). Pasada media hora ya no es el descanso de esta serie y no se muestra.
let vistoCumplido = 0;
const EXTRA_MAX = 5 * 60_000, EXTRA_AVISO = 20_000, DESCANSO_VIEJO = 30 * 60_000;
const ANILLO = 2 * Math.PI * 22;
// El ajuste en vivo, arriba del reloj (avisoViva): mientras se descansa lo que se ve es esta barra, no la tarjeta del
// ejercicio, y el aviso tiene que llegar antes de que la persona deje la máquina (1 de diciembre de 2026).
let avisoTexto = '', avisoTocar = null;
// Con la sesión en pausa el reloj queda congelado; aquí va desde cuándo (pausarDescanso y seguirDescanso).
let congelado = 0;
// La serie que partió este descanso (app/hoy.js): desmarcar otra no lo detiene. alCumplir avisa a quien esté mirando otra
// pantalla (app/mini-sesion.js). Lo único que detiene el descanso es la pausa de la sesión, saltarlo, marcar lo que sigue
// o cerrar la sesión (pedido del 28 de diciembre de 2026: "el descanso casi nunca debería pararse").
let serie = '', alCumplir = null;
export const cuandoCumpla = fn => { alCumplir = fn; };
/** Si hay un descanso entre series corriendo o recién cumplido. */
export const hayDescanso = () => entreSeries && Boolean(reloj || relojExtra || congelado);
/** Lo que muestra el reloj, para la sesión minimizada (app/mini-sesion.js); null si no hay nada contando a la vista. */
export function estadoDescanso() {
  if (!reloj && !relojExtra) return null;
  if (relojExtra) return { tiempo: `+${formato(Math.floor((Date.now() - cumplido) / 1000))}`, etiqueta: 'Descanso cumplido', cumplido: true, parte: 0 };
  const queda = Math.max(0, fin - Date.now());
  return { tiempo: formato(Math.ceil(queda / 1000)), etiqueta, cumplido: false, parte: Math.min(1, queda / Math.max(1, fin - inicioTramo)) };
}
// Lo mínimo para seguir el descanso entre series en otra apertura. Los tramos y las series por tiempo no se guardan.
const CLAVE = 'entreno-descanso';
const olvidar = () => { try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };
function anotar() {
  if (!entreSeries) return;
  try { localStorage.setItem(CLAVE, JSON.stringify({ fin, inicioTramo, etiqueta, congelado, serie })); } catch { /* sin espacio: dura mientras la app siga abierta */ }
}
const hechos = () => Math.round((Date.now() - inicio) / 1000);
const formato = seg => `${String(Math.floor(seg / 60)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`; // 02:29, como Hevy

function caja() {
  let el = document.getElementById('descanso');
  if (!el) {
    el = document.createElement('div');
    el.id = 'descanso';
    el.setAttribute('role', 'timer');
    el.innerHTML = `<i class="descanso-linea" aria-hidden="true"><b></b></i><div class="descanso-cab"><span class="descanso-anillo" aria-hidden="true"><svg viewBox="0 0 48 48"><circle class="pista" cx="24" cy="24" r="22"/><circle class="progreso" cx="24" cy="24" r="22" stroke-dasharray="${ANILLO.toFixed(2)}"/></svg><span class="descanso-asistente"></span></span><div class="texto"><span class="etiqueta pequeno"></span><strong class="tiempo num"></strong></div></div>
      <button type="button" class="descanso-aviso" hidden></button>
      <div class="descanso-controles"><button type="button" class="boton" data-menos aria-label="Restar 15 segundos">−15</button>
      <button type="button" class="boton" data-mas aria-label="Sumar 15 segundos">+15</button>
      <button type="button" class="boton" data-listo>Saltar</button></div>`;
    // Como en Hevy: 15 segundos menos o más. Restar no deja el término antes de ahora.
    el.querySelector('[data-menos]').onclick = () => { if (!reloj) return; fin = Math.max(Date.now(), fin - 15_000); pintar(); reprogramar(); anotar(); };
    el.querySelector('[data-mas]').onclick = () => { if (!reloj) inicioTramo = Date.now(); fin = Math.max(fin, Date.now()) + 15_000; if (!reloj) correr(); pintar(); reprogramar(); anotar(); };
    el.querySelector('[data-listo]').onclick = detenerDescanso;
    el.querySelector('.descanso-aviso').onclick = () => avisoTocar?.();
    // Tocar el tiempo abre el reloj grande, como Hevy; tocarlo de nuevo lo achica.
    const texto = el.querySelector('.texto');
    texto.setAttribute('role', 'button'); texto.tabIndex = 0; texto.setAttribute('aria-label', 'Agrandar o achicar el reloj');
    const alternar = () => el.classList.toggle('grande');
    texto.onclick = alternar;
    texto.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternar(); } };
    document.body.append(el);
  }
  return el;
}

function pintarAviso(el) {
  const b = el.querySelector('.descanso-aviso');
  // Entra solo cuando aparece o cambia de qué se trata, no con cada segundo de la cuenta.
  const tema = avisoTexto.replace(/\(\d+ s\)/, '');
  const nuevo = Boolean(avisoTexto) && b.dataset.tema !== tema;
  b.hidden = !avisoTexto;
  if (b.textContent !== avisoTexto) b.textContent = avisoTexto;
  b.dataset.tema = tema;
  if (nuevo && el.classList.contains('visible')) entrarFila(b);
  document.body.classList.toggle('con-aviso-viva', Boolean(avisoTexto) && el.classList.contains('visible'));
}

/**
 * Muestra (o quita, con texto vacío) el ajuste en vivo sobre el reloj de descanso. Lo llama app/hoy.js cada vez que
 * pinta la sesión. alTocar: qué hacer al tocarlo (ir a la tarjeta del ejercicio, donde se acepta o rechaza).
 */
export function avisoViva(texto = '', alTocar = null) {
  avisoTexto = texto || ''; avisoTocar = alTocar;
  const el = document.getElementById('descanso');
  if (el) pintarAviso(el);
}

function pintar() {
  const el = caja();
  pintarAviso(el);
  let resta = Math.ceil((fin - Date.now()) / 1000);
  // Cronómetro por tramos (calentamiento, estiramiento, cardio): al terminar uno, aviso corto y sigue el próximo.
  if (resta <= 0 && reloj && siguientes.length) {
    const s = siguientes.shift();
    fin = Date.now() + s.seg * 1000; etiqueta = s.texto; resta = s.seg; inicioTramo = Date.now();
    navigator.vibrate?.(200);
    if (audio && ajuste('sonido')) pitido();
  }
  resta = Math.max(0, resta);
  el.querySelector('.tiempo').textContent = formato(resta);
  el.querySelector('.etiqueta').textContent = resta ? etiqueta : textoFinal;
  el.classList.toggle('calentando', Boolean(resta) && (etiqueta.startsWith('Calentamiento') || variosTramos)); // el descanso variable y cada tramo se explican
  // Cuatro veces por segundo, con una transición lineal de 250 ms: se vacía de forma continua. Solo cambia el trazo.
  const queda = Math.max(0, fin - Date.now()), total = Math.max(1, fin - inicioTramo);
  el.querySelector('.descanso-anillo .progreso').style.strokeDashoffset = (ANILLO * (1 - queda / total)).toFixed(2);
  el.querySelector('.descanso-linea b').style.width = `${((queda / total) * 100).toFixed(1)}%`; // la línea de arriba, como Hevy
  el.classList.toggle('ultimos', queda > 0 && queda <= 3000);
  const personaje = el.querySelector('.descanso-asistente');
  const pose = resta ? 'cronometro' : 'animo', asistente = asistenteActual();
  // El cronómetro se actualiza cuatro veces por segundo; la imagen solo cambia al cambiar la pose o el asistente.
  if (personaje.dataset.pose !== pose || personaje.dataset.asistente !== asistente) {
    personaje.innerHTML = imagenAsistente(pose, 'descanso-personaje', asistente);
    personaje.dataset.pose = pose; personaje.dataset.asistente = asistente;
    entrarPose(personaje.firstElementChild); // una entrada corta, solo cuando cambia
  }
  // A la vista al terminar: el aviso del servidor sobra (la barra ya avisa), se cancela unos segundos antes.
  if (resta <= 3 && document.visibilityState === 'visible') cancelarAvisoDescanso();
  if (!resta && reloj) terminar();
}
// El aviso con la app cerrada sigue al descanso (app/aviso-descanso.js): solo el de entre series, sin tramos ni series por tiempo.
const reprogramar = () => { if (reloj && !alFin && !siguientes.length) programarAvisoDescanso(Math.round((fin - Date.now()) / 1000), etiqueta.startsWith('Temporizador') ? 'Terminó el temporizador' : '¡A la siguiente serie!'); };

function correr() {
  clearInterval(reloj);
  reloj = setInterval(pintar, 250); // con la hora de término, no se atrasa aunque el teléfono frene la app
  quitarExtra();
  caja().classList.remove('termino');
}

function quitarExtra() {
  clearInterval(relojExtra);
  relojExtra = null; cumplido = 0;
  const el = document.getElementById('descanso');
  if (!el) return;
  el.classList.remove('extra', 'pasado');
  el.querySelector('[data-listo]').textContent = 'Saltar';
  el.querySelector('[data-listo]').removeAttribute('aria-label');
}

/** Lo que te pasas del descanso: verde los primeros 20 segundos (a la serie) y después en color de aviso. */
function pintarExtra() {
  const el = document.getElementById('descanso');
  const pasa = Date.now() - cumplido;
  if (!el || (pasa > EXTRA_MAX && Date.now() - vistoCumplido > EXTRA_AVISO)) { detenerDescanso(); return; }
  const seg = Math.floor(pasa / 1000);
  el.querySelector('.tiempo').textContent = `+${formato(seg)}`;
  el.querySelector('.etiqueta').textContent = 'Descanso cumplido';
  el.querySelector('.tiempo').setAttribute('aria-label', `Descanso cumplido hace ${seg} segundos`);
  el.classList.toggle('pasado', pasa >= EXTRA_AVISO);
  el.classList.toggle('termino', pasa < EXTRA_AVISO);
}

function pitido() {
  try {
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + 0.4);
  } catch { /* sin sonido */ }
}

function terminar() {
  if (entreSeries && Date.now() - fin > DESCANSO_VIEJO) { detenerDescanso(); return; }
  clearInterval(reloj);
  reloj = null;
  navigator.vibrate?.([200, 100, 200]);
  if (audio && ajuste('sonido')) pitido();
  if (alFin) {
    // Normalmente anota la serie y parte el descanso; si no hay descanso, se cierra.
    const f = alFin; alFin = null; f(hechos());
    if (!reloj) detenerDescanso();
    return;
  }
  caja().classList.add('termino');
  if (entreSeries) {
    cumplido = fin; vistoCumplido = Date.now(); // desde que terminó de verdad, aunque recién se vea ahora
    const el = caja();
    el.classList.add('extra');
    el.querySelector('[data-listo]').textContent = 'Cerrar';
    el.querySelector('[data-listo]').setAttribute('aria-label', 'Cerrar el reloj de descanso');
    clearInterval(relojExtra);
    relojExtra = setInterval(pintarExtra, 1000);
    pintarExtra();
    alCumplir?.(etiqueta);
    return;
  }
  setTimeout(() => { if (!reloj && !congelado) detenerDescanso(); }, 5000);
}

/** Parte el descanso. Hay que llamarla desde un toque: en iPhone el sonido solo se habilita así.
 *  de: la serie que lo parte. desde: la hora en que partió, si se vuelve a marcar una serie desmarcada por error. */
export function iniciarDescanso(segundos, texto = 'Descanso', { de = '', desde = 0 } = {}) {
  iniciarTramos([{ seg: segundos, texto }], '¡A la siguiente serie!');
  entreSeries = true; serie = de;
  if (desde) { fin = desde + segundos * 1000; inicioTramo = inicio = desde; pintar(); }
  reprogramar();
  anotar();
}

/** Al abrir la app: el descanso que corría cuando se cerró sigue por la hora, con lo que de verdad queda, o dice cuánto
 *  hace que terminó. En pausa sigue detenido hasta reanudar. Lo llama app/hoy.js (reponerDescansoGuardado).
 *  @returns si había uno que seguir */
export function reponerDescanso({ enCurso = false, pausada = false } = {}) {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch { /* sin almacenamiento o ilegible */ }
  if (reloj || relojExtra || congelado || !d) return false;
  const texto = String(d.etiqueta || 'Descanso');
  const detenido = Number(d.congelado) || 0;
  // Sin la sesión en curso (se guardó o se descartó) solo sigue un temporizador suelto.
  if (!Number.isFinite(d.fin) || !(enCurso || texto.startsWith('Temporizador')) || (!detenido && Date.now() - d.fin > DESCANSO_VIEJO)) { olvidar(); return false; }
  fin = d.fin; inicioTramo = Number(d.inicioTramo) || Date.now(); inicio = inicioTramo; etiqueta = texto;
  siguientes = []; alFin = null; variosTramos = false; textoFinal = '¡A la siguiente serie!'; entreSeries = true; serie = String(d.serie || '');
  // En iPhone el sonido se habilita con un toque, y esta apertura todavía no tiene ninguno.
  document.addEventListener('click', prepararAudio, { once: true, capture: true });
  if (detenido) {
    congelado = detenido;
    if (!pausada) seguirDescanso();
    return true;
  }
  caja().classList.add('visible');
  document.body.classList.add('con-descanso');
  correr();
  if (pausada) pausarDescanso(); else pintar();
  return true;
}

function prepararAudio() {
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch { audio = null; }
}

/** Cronómetro por tramos [{seg, texto}] (calentamiento, estiramiento, cardio): avisa en cada cambio y al terminar.
 *  alTerminar(segundos): para una serie por tiempo, recibe los segundos hechos al terminar o al tocar Listo antes. */
export function iniciarTramos(tramos, final = '¡Listo!', { alTerminar = null } = {}) {
  if (!tramos?.length) return;
  entreSeries = false; congelado = 0; serie = '';
  olvidar();
  alFin = alTerminar; inicio = Date.now();
  prepararAudio();
  variosTramos = tramos.filter(t => !t.cambio).length > 1;
  const [primero, ...resto] = tramos;
  fin = Date.now() + primero.seg * 1000;
  inicioTramo = Date.now();
  etiqueta = primero.texto;
  siguientes = resto;
  textoFinal = final;
  caja().classList.add('visible');
  document.body.classList.add('con-descanso');
  correr();
  pintar();
}

/** La sesión se pausó: lo que esté contando se congela y el aviso con la app cerrada se cancela. Un descanso ya cumplido
 *  se cierra. Lo llama app/hoy.js. Mientras dura la pausa el reloj no se ve en ninguna pantalla: quieto y con sus botones
 *  parecía pegado, y +15 lo echaba a andar en plena pausa. */
export function pausarDescanso() {
  if (congelado) return;
  if (!reloj) { detenerDescanso(); return; }
  cancelarAvisoDescanso();
  clearInterval(reloj);
  reloj = null;
  congelado = Date.now();
  anotar();
  caja().classList.remove('visible');
  document.body.classList.remove('con-descanso', 'con-aviso-viva');
}

/** La sesión siguió: el reloj continúa donde quedó. El descanso entre series no: si la pausa duró más que lo que
 *  faltaba, ya se descansó. Un temporizador suelto, un tramo o una serie por tiempo siempre siguen. */
export function seguirDescanso() {
  if (!congelado) return;
  const pausa = Date.now() - congelado, faltaba = fin - congelado;
  if (entreSeries && !etiqueta.startsWith('Temporizador') && pausa >= faltaba) { detenerDescanso(); return; }
  congelado = 0;
  fin += pausa; inicio += pausa; inicioTramo += pausa;
  audio?.resume?.();
  caja().classList.add('visible');
  document.body.classList.add('con-descanso');
  correr();
  pintar();
  if (entreSeries) { reprogramar(); anotar(); }
}

/** Se desmarcó una serie: el descanso termina solo si lo había partido ella. */
export function detenerDescansoDe(clave) { if (entreSeries && serie === clave) detenerDescanso(); }

export function detenerDescanso() {
  cancelarAvisoDescanso();
  olvidar();
  const corriendo = Boolean(reloj), f = alFin;
  quitarExtra();
  entreSeries = false; congelado = 0; serie = '';
  clearInterval(reloj);
  reloj = null;
  siguientes = [];
  alFin = null;
  document.getElementById('descanso')?.classList.remove('visible', 'termino', 'ultimos', 'grande');
  document.body.classList.remove('con-descanso', 'con-aviso-viva');
  if (f && corriendo) f(hechos()); // Listo antes de tiempo: cuenta lo hecho hasta ahí
}
