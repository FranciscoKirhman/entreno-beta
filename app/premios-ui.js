// Celebración del cardio, el calentamiento y el estiramiento: al marcar el cardio o al completar los pasos sube una
// tarjeta con lo logrado (los minutos de la semana, la racha, los hitos nuevos) y chispas. El cardio es lo que más cuesta
// hacer: cada vez merece algo (Francisco, 4 de diciembre de 2026). La cuenta está en nucleo/premios.js.
//
// Un momento, no un adorno: la tarjeta baja desde arriba una vez (sin tapar los botones de abajo), el ícono salta, la barra se llena desde lo que había y los hitos
// entran uno tras otro. Se va sola o al tocarla. Con "reducir movimiento" aparece quieta.
import { E, esc, indice, hoy as hoyDe } from './comun.js';
import { icono } from './iconos.js';
import { chispas, sinMovimiento } from './movimiento.js';
import { premiosCardio, premiosPasos, nuevosHitos } from '../nucleo/premios.js';
import { minutosCardio } from '../nucleo/motor-plan.js';
import { registroCardio, esEscalera } from '../nucleo/cardio.js';
import { recordsCardio, textoRecordCardio } from '../nucleo/progreso-cardio.js';

const TITULO = { cardio: '¡Cardio hecho!', est: '¡Estiramiento completo!', cal: '¡Calentamiento listo!' };
const ICONO = { cardio: 'corazon', est: 'persona', cal: 'fuego' };
const QUE = { cardio: 'con cardio', est: 'con estiramiento', cal: 'con calentamiento' };
let cierre = null;

/** Minutos de cardio que trae el plan esta semana (de lunes a domingo): la meta que se puede cumplir. */
export function metaSemanaCardio(plan, hoy = hoyDe()) {
  if (!plan?.dias?.length) return null;
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const lunes = d.toISOString().slice(0, 10);
  d.setUTCDate(d.getUTCDate() + 6);
  const domingo = d.toISOString().slice(0, 10);
  const total = plan.dias.filter(x => x.fecha >= lunes && x.fecha <= domingo).reduce((a, x) => a + (minutosCardio(x.cardio) || 0), 0);
  return total || null;
}

const fechasSesiones = () => (E.sesiones || []).map(s => s.fecha).filter(Boolean);

/** Premios del cardio con lo de hoy (marca: E.cardioHecho del día) o sin él. */
export function cuentaCardio(marca = null, f = hoyDe(), texto = marca?.texto) {
  const medida = texto ? (esEscalera(texto) ? 'pisos' : /caminata|trot|trote/i.test(texto) ? 'km' : null) : null;
  const deHoy = marca?.hecho ? { seg: Math.round((marca.minutos || 0) * 60), pisos: marca.pisos || 0, km: marca.distancia_km || 0 } : null;
  return premiosCardio({ sesiones: E.sesiones || [], porId: indice.porId, hoy: f, deHoy, metaSemana: metaSemanaCardio(E.plan, f), medida });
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

/** Lo que va bajo el título de la tarjeta de cardio: la semana, la racha y lo próximo, para tener algo que perseguir. */
export function premiosCardioHtml(p) {
  if (!p) return '';
  const parte = Math.min(1, p.semana / p.meta);
  const proximo = p.proximo ? `Te ${p.proximo.falta === 1 ? 'falta' : 'faltan'} ${conPunto(Math.ceil(p.proximo.falta))} ${p.proximo.tipo === 'minutos' ? 'min' : p.proximo.tipo} para: ${p.proximo.texto.toLowerCase()}.` : '';
  return `<div class="premios-cardio">
    <div class="premios-cardio-cab"><span><strong class="num">${p.semana}</strong> de ${p.meta} min esta semana</span>${p.racha > 1 ? `<span class="racha" aria-label="${p.racha} sesiones seguidas con cardio">${icono('fuego')}<b class="num">${p.racha}</b></span>` : ''}</div>
    <div class="premios-barra" role="progressbar" aria-label="Minutos de cardio esta semana" aria-valuemin="0" aria-valuemax="${p.meta}" aria-valuenow="${Math.min(p.meta, p.semana)}"><i style="width:${(parte * 100).toFixed(1)}%"></i></div>
    ${proximo ? `<p class="pequeno suave">${esc(proximo)}</p>` : ''}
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
 * @param o.extra  una línea más (por ejemplo, el récord de ritmo)
 */
export function celebrarPremio({ tipo, antes, despues, extra = '' }) {
  if (!despues) return;
  quitar(document.getElementById('premio'));
  const nuevos = nuevosHitos(antes, despues);
  const el = document.createElement('div');
  el.id = 'premio';
  el.className = `premio premio-${tipo}`;
  el.setAttribute('role', 'status');
  const sumado = tipo === 'cardio' ? Math.max(0, despues.semana - (antes?.semana || 0)) : 0;
  const linea = tipo === 'cardio'
    ? `${sumado ? `+${sumado} min · ` : ''}llevas <b class="num" data-contar="${despues.semana}">${antes?.semana || 0}</b> de ${despues.meta} min esta semana`
    : despues.racha > 1 ? `<b class="num">${despues.racha}</b> sesiones seguidas ${QUE[tipo]}` : despues.veces === 1 ? `Primera sesión ${QUE[tipo]}: así se parte` : `Van <b class="num">${despues.veces}</b> sesiones ${QUE[tipo]}`;
  const barra = tipo === 'cardio' ? `<div class="premios-barra grande" aria-hidden="true"><i style="width:${(Math.min(1, (antes?.semana || 0) / despues.meta) * 100).toFixed(1)}%" data-hasta="${(Math.min(1, despues.semana / despues.meta) * 100).toFixed(1)}%"></i></div>` : '';
  const racha = tipo === 'cardio' && despues.racha > 1 ? `<p class="premio-racha">${icono('fuego')} <b class="num">${despues.racha}</b> sesiones seguidas con cardio</p>` : '';
  const proximo = despues.proximo && !nuevos.length ? `<p class="premio-proximo">Lo próximo: ${esc(despues.proximo.texto.toLowerCase())}${tipo === 'cardio' ? '' : ` (faltan ${despues.proximo.falta})`}.</p>` : '';
  el.innerHTML = `<div class="premio-cab"><span class="premio-icono" aria-hidden="true">${icono(ICONO[tipo])}</span>
      <div><strong class="premio-titulo">${TITULO[tipo]}</strong><p class="premio-linea">${linea}</p></div>
      <button type="button" class="boton-icono premio-cerrar" aria-label="Cerrar">${icono('cerrar')}</button></div>
    ${barra}${racha}
    ${nuevos.length ? `<ul class="premio-hitos">${nuevos.map(h => `<li>${icono('trofeo')}<span>${esc(h.texto)}</span></li>`).join('')}</ul>` : ''}
    ${extra ? `<p class="premio-proximo">${esc(extra)}</p>` : ''}${proximo}`;
  el.addEventListener('click', () => quitar(el));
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
  cierre = setTimeout(() => quitar(el), nuevos.length ? 8000 : 5000);
}
