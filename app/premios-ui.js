// Celebración del cardio, el calentamiento y el estiramiento: al marcar el cardio o al completar los pasos sube una
// tarjeta con lo logrado (los minutos de la semana, la racha, los hitos nuevos) y chispas. El cardio es lo que más cuesta
// hacer: cada vez merece algo (Francisco, 4 de diciembre de 2026). La cuenta está en nucleo/premios.js.
//
// Un momento, no un adorno: la tarjeta baja desde arriba una vez (sin tapar los botones de abajo), el ícono salta, la barra se llena desde lo que había y los hitos
// entran uno tras otro. Se va sola o al tocarla. Con "reducir movimiento" aparece quieta.
import { E, R, esc, indice, hoy as hoyDe } from './comun.js';
import { icono } from './iconos.js';
import { chispas, sinMovimiento } from './movimiento.js';
import { abrirHoja } from './hoja.js';
import { premiosCardio, premiosPasos, nuevosHitos, lunesDe } from '../nucleo/premios.js';
import { cardiosPorSemana, metaAutomatica, semanaCerrada } from '../nucleo/meta-cardio.js';
import { sumarDias } from '../nucleo/agenda.js';
import { registroCardio, esEscalera, cardioHabitual } from '../nucleo/cardio.js';
import { recordsCardio, textoRecordCardio } from '../nucleo/progreso-cardio.js';

const TITULO = { cardio: '¡Cardio hecho!', est: '¡Estiramiento completo!', cal: '¡Calentamiento listo!' };
const ICONO = { cardio: 'corazon', est: 'persona', cal: 'fuego' };
const QUE = { cardio: 'con cardio', est: 'con estiramiento', cal: 'con calentamiento' };
let cierre = null;

/** El cardio de siempre antes de esta semana, para que la meta no suba al hacer más; en la primera semana, el de ahora. */
function habitualDeLaSemana(f) {
  const lunes = lunesDe(f), antes = (E.sesiones || []).filter(s => s.fecha < lunes);
  return cardioHabitual(antes, f) || cardioHabitual(E.sesiones || [], f);
}
/** La meta elegida para esta semana (app/meta-cardio.js): {minutos, listo?}, o null. */
export const metaElegida = (f = hoyDe()) => E.ajustesSesion?.metaCardio?.[lunesDe(f)] || null;

const fechasSesiones = () => (E.sesiones || []).map(s => s.fecha).filter(Boolean);

/** Premios del cardio con lo de hoy (marca: E.cardioHecho del día) o sin él. */
export function cuentaCardio(marca = null, f = hoyDe(), texto = marca?.texto) {
  const medida = texto ? (esEscalera(texto) ? 'pisos' : /caminata|trot|trote/i.test(texto) ? 'km' : null) : null;
  const deHoy = marca?.hecho ? { seg: Math.round((marca.minutos || 0) * 60), pisos: marca.pisos || 0, km: marca.distancia_km || 0 } : null;
  const habitual = habitualDeLaSemana(f), tope = Math.min(6, Number(R()?.dias_meta) || 6), elegida = metaElegida(f), metas = E.ajustesSesion?.metaCardio;
  return { ...premiosCardio({ sesiones: E.sesiones || [], porId: indice.porId, hoy: f, deHoy, medida, metaSemana: elegida?.minutos || metaAutomatica({ plan: E.plan, hoy: f, habitual, tope }),
    porSemana: cardiosPorSemana(E.plan, habitual, tope), libre: x => semanaCerrada(metas, x) }), listo: Boolean(elegida?.listo), proximoLunes: sumarDias(lunesDe(f), 7) };
}
/** Premios del calentamiento ('cal') o del estiramiento ('est'). */
export function cuentaPasos(tipo, hechoHoy, f = hoyDe()) {
  const registros = E.ajustesSesion?.[tipo === 'est' ? 'estEscaleras' : 'calEscaleras'] || {};
  return premiosPasos({ tipo, registros, fechas: [...fechasSesiones(), f], hoy: f, hechoHoy });
}

const conPunto = n => Number(n).toLocaleString('es-CL');

/** Récord de hoy en el cardio (mejor ritmo o más pisos o km que nunca), dicho en simple; '' si no hay. */
export function recordCardioHoy(texto, marca, f = hoyDe()) {
  const s = registroCardio(texto, marca);
  if (!s?.ejercicio_id) return '';
  const previas = (E.sesiones || []).filter(x => x.fecha !== f).flatMap(x => (x.series || []).filter(y => y.ejercicio_id === s.ejercicio_id));
  const r = recordsCardio(previas, s).find(x => x.tipo === 'cardio_ritmo') || recordsCardio(previas, s).find(x => x.tipo === 'cardio_cantidad');
  const t = r && textoRecordCardio(r);
  return t ? `Récord: ${t}.` : '';
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** "domingo 13 de diciembre". */
export const fechaDicha = f => `${['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][new Date(`${f}T12:00:00Z`).getUTCDay()]} ${Number(f.slice(8))} de ${MESES[Number(f.slice(5, 7)) - 1]}`;
const seguidas = n => (n === 1 ? '1 sesión' : `${n} sesiones seguidas`);

/** Al tocar el fueguito: la racha en grande, cuánto falta para completar el mes y sus días con cardio. */
export function abrirRachaCardio(p, volver = null) {
  const m = p.mes, n = m.hechos.length, mes = MESES[m.mes], hechos = new Set(m.hechos);
  const sigue = !p.racha ? (p.hoyHecho ? '' : 'Haz cardio hoy y enciende la racha.')
    : !p.hoyHecho ? `Haz cardio hoy y llegas a ${p.racha + 1}.`
    : p.proximaRacha ? `${p.proximaRacha - p.racha === 1 ? 'Falta 1' : `Faltan ${p.proximaRacha - p.racha}`} para llegar a ${p.proximaRacha} seguidas.` : '';
  const marca = p.mejorRacha > p.racha ? `Tu mejor racha: ${p.mejorRacha}.` : p.racha > 1 ? 'Es tu mejor racha.' : '';
  const falta = !m.falta ? `¡Completaste ${mes}!` : m.alcanza ? `${m.falta === 1 ? 'Te falta 1 sesión' : `Te faltan ${m.falta} sesiones`} para completar ${mes}` : `Van ${n} en ${mes}. Cada una suma`;
  const dias = Array.from({ length: m.largo }, (_, i) => i + 1)
    .map(d => `<i${d === 1 ? ` style="grid-column:${m.primero + 1}"` : ''} class="${hechos.has(d) ? 'con' : d > m.dia ? 'futuro' : ''}${d === m.dia ? ' hoy' : ''}">${hechos.has(d) ? icono('fuego') : d}</i>`).join('');
  abrirHoja({ titulo: 'Racha de cardio', volver, opciones: [{ valor: 'listo', nombre: 'Listo' }], alElegir: () => volver?.focus?.(),
    contenido: `<div class="racha-hoja">
      <div class="racha-grande${p.racha ? '' : ' apagada'}">${icono('fuego')}<strong class="num">${p.racha}</strong><span>${p.racha === 1 ? 'sesión con cardio' : 'sesiones seguidas con cardio'}</span>${p.racha > 1 ? `<small>desde el ${Number(p.desde.slice(8))} de ${MESES[Number(p.desde.slice(5, 7)) - 1]}</small>` : ''}</div>
      ${sigue || marca ? `<p class="racha-sigue">${[sigue && `<b>${sigue}</b>`, marca].filter(Boolean).join(' ')}</p>` : ''}
      <div class="racha-mes">
        <div class="racha-mes-cab"><strong>${falta}</strong><span class="num">${n} de ${m.meta}</span></div>
        <div class="premios-barra grande" role="progressbar" aria-label="Sesiones con cardio en ${mes}" aria-valuemin="0" aria-valuemax="${m.meta}" aria-valuenow="${Math.min(n, m.meta)}"><i style="width:${(Math.min(1, n / m.meta) * 100).toFixed(1)}%"></i></div>
        <div class="racha-dias num" role="img" aria-label="${n ? `Días con cardio en ${mes}: ${m.hechos.join(', ')}` : `Sin cardio todavía en ${mes}`}">${['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'].map(x => `<b>${x}</b>`).join('')}${dias}</div>
      </div>
    </div>` });
  const llama = document.querySelector('#hoja .racha-grande .icono');
  if (p.racha && llama && !sinMovimiento()) setTimeout(() => chispas(llama, { cuantas: 10, fuerza: 0.8 }), 260);
}

/** Lo que va bajo el título de la tarjeta de cardio: la semana, la racha y lo próximo, para tener algo que perseguir. */
export function premiosCardioHtml(p) {
  if (!p) return '';
  const parte = Math.min(1, p.semana / p.meta);
  const proximo = p.proximo ? `Te ${p.proximo.falta === 1 ? 'falta' : 'faltan'} ${conPunto(Math.ceil(p.proximo.falta))} ${p.proximo.tipo === 'minutos' ? 'min' : p.proximo.tipo} para: ${p.proximo.texto.toLowerCase()}.` : '';
  const cumplida = p.semana >= p.meta, linea = p.listo ? `Meta cumplida. La nueva parte el ${fechaDicha(p.proximoLunes)}.` : cumplida ? '' : proximo;
  return `<div class="premios-cardio">
    <div class="premios-cardio-cab"><button type="button" class="meta-semana" data-meta-cardio aria-haspopup="dialog" aria-label="${`${p.semana} de ${p.meta} minutos de cardio esta semana. Cambiar la meta`}"><span><strong class="num">${p.semana}</strong> ${p.listo ? '' : `de ${p.meta} `}min esta semana</span>${icono('flecha')}</button><button type="button" class="racha${p.racha ? '' : ' apagada'}" data-racha-cardio aria-haspopup="dialog" aria-label="${esc(`Racha de cardio: ${seguidas(p.racha)}. Ver el mes`)}"><span>${icono('fuego')}<b class="num">${p.racha}</b></span></button></div>
    <div class="premios-barra" role="progressbar" aria-label="Minutos de cardio esta semana" aria-valuemin="0" aria-valuemax="${p.meta}" aria-valuenow="${Math.min(p.meta, p.semana)}"><i style="width:${(parte * 100).toFixed(1)}%"></i></div>
    ${linea ? `<p class="pequeno suave">${esc(linea)}</p>` : ''}${cumplida && !p.listo ? '<button type="button" class="boton chico meta-nueva" data-meta-cardio aria-haspopup="dialog">Modifica tu meta</button>' : ''}
  </div>`;
}

function quitar(el) {
  clearTimeout(cierre);
  if (!el?.isConnected) return;
  el.classList.remove('visible');
  setTimeout(() => el.remove(), sinMovimiento() ? 0 : 260);
}

/**
 * Sube la tarjeta del premio.
 * @param o.tipo   'cardio' | 'est' | 'cal'
 * @param o.antes  la cuenta sin lo de hoy (premiosCardio o premiosPasos)
 * @param o.despues la cuenta con lo de hoy
 * @param o.meta   con la meta de la semana cumplida: {recomendada, domingo, abrir}, para elegir la siguiente al tocar la tarjeta
 * @param o.extra  una línea más (por ejemplo, el récord de ritmo)
 */
export function celebrarPremio({ tipo, antes, despues, extra = '', meta = null }) {
  if (!despues) return;
  quitar(document.getElementById('premio'));
  const nuevos = nuevosHitos(antes, despues);
  const el = document.createElement('div');
  el.id = 'premio';
  el.className = `premio premio-${tipo}`;
  el.setAttribute('role', 'status');
  const sumado = tipo === 'cardio' ? Math.max(0, despues.semana - (antes?.semana || 0)) : 0;
  const linea = tipo === 'cardio'
    ? `${sumado ? `+${sumado} min · ` : ''}llevas <b class="num" data-contar="${despues.semana}">${antes?.semana || 0}</b> ${despues.listo ? '' : `de ${despues.meta} `}min esta semana`
    : despues.racha > 1 ? `<b class="num">${despues.racha}</b> sesiones seguidas ${QUE[tipo]}` : despues.veces === 1 ? `Primera sesión ${QUE[tipo]}: así se parte` : `Van <b class="num">${despues.veces}</b> sesiones ${QUE[tipo]}`;
  const barra = tipo === 'cardio' ? `<div class="premios-barra grande" aria-hidden="true"><i style="width:${(Math.min(1, (antes?.semana || 0) / despues.meta) * 100).toFixed(1)}%" data-hasta="${(Math.min(1, despues.semana / despues.meta) * 100).toFixed(1)}%"></i></div>` : '';
  const racha = tipo === 'cardio' && despues.racha > 1 ? `<button type="button" class="premio-racha" data-racha-cardio aria-haspopup="dialog">${icono('fuego')} <b class="num">${despues.racha}</b> sesiones seguidas con cardio ${icono('flecha')}</button>` : '';
  const proximo = despues.proximo && !nuevos.length ? `<p class="premio-proximo">Lo próximo: ${esc(despues.proximo.texto.toLowerCase())}${tipo === 'cardio' ? '' : ` (faltan ${despues.proximo.falta})`}.</p>` : '';
  el.innerHTML = `<div class="premio-cab"><span class="premio-icono" aria-hidden="true">${icono(ICONO[tipo])}</span>
      <div><strong class="premio-titulo">${TITULO[tipo]}</strong><p class="premio-linea">${linea}</p></div>
      <button type="button" class="boton-icono premio-cerrar" aria-label="Cerrar">${icono('cerrar')}</button></div>
    ${barra}${racha}
    ${nuevos.length ? `<ul class="premio-hitos">${nuevos.map(h => `<li>${icono('trofeo')}<span>${esc(h.texto)}</span></li>`).join('')}</ul>` : ''}
    ${extra ? `<p class="premio-proximo">${esc(extra)}</p>` : ''}${meta ? `<button type="button" class="boton primario premio-meta" data-meta-nueva aria-haspopup="dialog">Modifica tu meta</button><p class="premio-proximo">Sugerencia: <strong>${esc(meta.recomendada)} min esta semana</strong>. La semana termina el ${fechaDicha(meta.domingo)}.</p>` : proximo}`;
  el.addEventListener('click', ev => { quitar(el); if (ev.target.closest('[data-racha-cardio]')) abrirRachaCardio(despues); else if (meta && !ev.target.closest('.premio-cerrar')) meta.abrir(); });
  document.body.append(el);
  requestAnimationFrame(() => {
    el.classList.add('visible');
    if (sinMovimiento()) { el.querySelector('[data-hasta]')?.style.setProperty('width', el.querySelector('[data-hasta]').dataset.hasta); el.querySelectorAll('[data-contar]').forEach(b => { b.textContent = b.dataset.contar; }); return; }
    const ic = el.querySelector('.premio-icono');
    ic.animate([{ scale: '.5', rotate: '-12deg' }, { scale: '1.15', rotate: '6deg', offset: 0.6 }, { scale: '1', rotate: '0deg' }], { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)', delay: 80 });
    setTimeout(() => chispas(ic, { cuantas: nuevos.length ? 18 : 10, fuerza: nuevos.length ? 1.2 : 0.8 }), 260);
    // La barra se llena desde lo que había, y la cifra cuenta a la par.
    const i = el.querySelector('[data-hasta]');
    if (i) setTimeout(() => { i.style.width = i.dataset.hasta; }, 300);
    el.querySelectorAll('[data-contar]').forEach(b => {
      const desde = Number(b.textContent) || 0, hasta = Number(b.dataset.contar), t0 = performance.now() + 300;
      const paso = t => { const p = Math.max(0, Math.min(1, (t - t0) / 700)); b.textContent = Math.round(desde + (hasta - desde) * (1 - (1 - p) ** 3)); if (p < 1 && b.isConnected) requestAnimationFrame(paso); };
      requestAnimationFrame(paso);
    });
    el.querySelectorAll('.premio-hitos li').forEach((li, k) => li.animate([{ opacity: 0, translate: '0 8px', scale: '.96' }, { opacity: 1, translate: '0 0', scale: '1' }],
      { duration: 380, delay: 520 + k * 140, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
  });
  cierre = setTimeout(() => quitar(el), meta ? 15000 : nuevos.length ? 8000 : 5000);
}
