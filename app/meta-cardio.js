// La meta de cardio de la semana, al tocarla en la tarjeta de cardio o en "¡Cardio hecho!": la recomendada, otra más alta o
// quedarse con lo hecho, y cuándo termina la semana. La cuenta está en nucleo/meta-cardio.js.
import { E, esc, hoy as hoyDe, ctxNucleo, cambiarPlan, avisar } from './comun.js';
import { abrirHoja } from './hoja.js';
import { icono } from './iconos.js';
import { datoCambiado } from './datos-nube.js';
import { cardioHabitualHoy } from './cardio-ui.js';
import { fechaDicha } from './premios-ui.js';
import { CARDIOS, cardioPorId, cardioEnFechas, motivoNoCardio } from '../nucleo/cardio.js';
import { minutosPorSesion, restoDeSemana, siguienteMeta } from '../nucleo/meta-cardio.js';
import { lunesDe } from '../nucleo/premios.js';
import { esDelDia } from '../nucleo/dia-aparte.js';
import * as nube from './nube.js';

const TOPE = 600;

/** Lo que queda de la semana y la meta recomendada. p: la cuenta de cardio (app/premios-ui.js: cuentaCardio). */
export function proximaMeta(p, f = hoyDe()) {
  const resto = restoDeSemana({ plan: E.plan, hoy: f, hoyListo: p.hoyHecho || (E.sesiones || []).some(s => s.fecha === f && esDelDia(s)) });
  const habitual = cardioHabitualHoy();
  return { ...resto, habitual, recomendada: p.semana >= p.meta ? siguienteMeta({ semana: p.semana, sesiones: resto.fechas.length, minutos: habitual?.minutos }) : p.meta };
}

export function abrirMetaCardio(p, { volver = null, alCambiar, f = hoyDe() } = {}) {
  const x = proximaMeta(p, f), n = x.fechas.length, cumplida = p.semana >= p.meta;
  const minimo = Math.floor(p.semana / 5) * 5 + 5;
  // Si su cardio de siempre es una actividad escrita a mano, también va en la lista.
  const suya = cardioPorId(x.habitual?.id), opcionesCardio = [...(suya?.propio ? [suya] : []), ...CARDIOS].filter(c => !motivoNoCardio(c, ctxNucleo()));
  let meta = Math.max(minimo, x.recomendada), id = (opcionesCardio.find(c => c.id === x.habitual?.id) || opcionesCardio[0])?.id || null;
  const recomendada = meta, estado = E, usuario = nube.usuarioId();
  const detalle = () => (n && id ? `${n === 1 ? 'Queda 1 sesión' : `Quedan ${n} sesiones`}: ${minutosPorSesion(meta, p.semana, n)} min${n === 1 ? '' : ' en cada una'}.` : `Te faltan ${meta - p.semana} min. Hazlos cualquier día.`);
  abrirHoja({ titulo: cumplida ? '¡Meta cumplida! ¿Vamos por más?' : 'Tu meta de cardio', volver,
    contenido: `<div class="meta-cardio">
      <p class="meta-cardio-semana">Llevas <b class="num">${p.semana} min</b>. La semana termina el ${fechaDicha(x.domingo)}.</p>
      <div class="meta-cardio-paso"><button type="button" data-paso="-5" aria-label="5 minutos menos">−</button>
        <output aria-live="polite"><strong class="num"></strong><small></small></output>
        <button type="button" data-paso="5" aria-label="5 minutos más">+</button></div>
      ${n && id ? `<label class="meta-cardio-que"><span>Con qué</span><select>${opcionesCardio.map(c => `<option value="${esc(c.id)}"${c.id === id ? ' selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>` : ''}
      <p class="meta-cardio-detalle"></p>
    </div>`,
    opciones: [{ valor: 'meta', nombre: 'Poner esta meta', icono: icono('objetivo') },
      ...(p.semana > 0 ? [{ valor: 'listo', nombre: 'Quedarme con lo que hice', detalle: `Sin más cardio esta semana. El ${fechaDicha(x.proximoLunes)} parte otra meta`, icono: icono('visto') }] : [])],
    alElegir: async v => {
      if (estado !== E || usuario !== nube.usuarioId()) return avisar('La cuenta cambió. Vuelve a elegir tu meta.');
      const listo = v === 'listo', fechas = listo ? x.fechas.filter(d => d > f) : x.fechas;
      if (fechas.length && (listo || id)) {
        const r = cardioEnFechas({ id: listo ? null : id, minutos: minutosPorSesion(meta, p.semana, n), fechas }, ctxNucleo());
        if (r.error) return avisar(r.error);
        const aviso = r.cambio ? await cambiarPlan(r.plan, listo ? 'Cardio de la semana listo.' : `Meta de la semana: ${meta} min de cardio.`, nube) : null;
        if (aviso) return avisar(aviso);
      }
      ((E.ajustesSesion ||= {}).metaCardio ||= {})[lunesDe(f)] = listo ? { minutos: p.semana, listo: f } : { minutos: meta };
      datoCambiado('ajustes_sesion');
      alCambiar?.();
    } });
  const raiz = document.querySelector('#hoja .meta-cardio');
  const pintar = () => {
    raiz.querySelector('output strong').textContent = `${meta} min`;
    raiz.querySelector('output small').textContent = meta === recomendada ? (cumplida ? 'Recomendada' : 'Tu meta de ahora') : meta > recomendada ? `${meta - recomendada} más` : `${recomendada - meta} menos`;
    raiz.querySelector('.meta-cardio-detalle').textContent = detalle();
    raiz.querySelector('[data-paso="-5"]').disabled = meta <= minimo;
    raiz.querySelector('[data-paso="5"]').disabled = meta >= TOPE;
  };
  raiz.querySelectorAll('[data-paso]').forEach(b => { b.onclick = () => { meta = Math.min(TOPE, Math.max(minimo, meta + Number(b.dataset.paso))); pintar(); }; });
  raiz.querySelector('select')?.addEventListener('change', ev => { id = ev.target.value; });
  pintar();
}
