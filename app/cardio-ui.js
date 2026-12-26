import { E, R, esc, ctxNucleo, cambiarPlan, avisar, recordarCardioFijo, hoy, guardar } from './comun.js';
import { sesionDe } from '../nucleo/agenda.js';
import { esDelDia } from '../nucleo/dia-aparte.js';
import { minutosDe } from './ritmo.js';
import { CARDIOS, cardioPorId, actividadPropia, esDeCardio, cardioDeSerie, motivoNoCardio, avisoCardio, editarCardio, cardioHabitual, marcaAlCambiar, minutosAlElegir } from '../nucleo/cardio.js';
import { abrirHoja, pasoHoja } from './hoja.js';
import { hayImagen } from './imagenes.js';
import { icono } from './iconos.js';
import { metaElegida } from './premios-ui.js';
import * as nube from './nube.js';

/**
 * Elegir o cambiar el cardio de hoy en una sola hoja de dos pasos (alternativa 22, lineamientos L1, L3, L6): primero
 * la actividad, después si es solo hoy o desde hoy, siempre. No se preguntan los minutos: quedan los de la última vez
 * (nucleo/cardio.js, minutosAlElegir) y el tiempo real se anota al hacerlo. Antes eran tres hojas seguidas: actividad,
 * minutos y alcance (Francisco, 18 de diciembre de 2026: "no veo necesario marcarle un minuto antes de hacer el cardio").
 */
export function elegirCardio({ volver, alCambiar, id = null }) {
  const cuenta = { estado: E, usuario: nube.usuarioId() };
  // Si el cardio de hoy ya está marcado, cambiarlo corrige lo hecho: se quedan los minutos anotados.
  const minutosPara = v => {
    const marca = E.cardioHecho?.[hoy()];
    if (marca?.hecho && Number(marca.minutos) >= 1) return Math.round(marca.minutos);
    return minutosAlElegir(v, { sesiones: E.sesiones || [], hoy: hoy(), textoPlan: E.plan?.dias.find(d => d.fecha === ctxNucleo().hoy)?.cardio });
  };
  const paso1 = () => {
    // Primero los que la persona más hace.
    const veces = c => (E.sesiones || []).reduce((a, s) => a + (s.series || []).some(x => esDeCardio(x, c)), 0);
    // Las que escribió antes también quedan en la lista, para no escribirlas de nuevo.
    const propias = new Map((E.sesiones || []).flatMap(s => s.series || []).map(cardioDeSerie).filter(c => c?.propio).map(c => [c.id, c]));
    const opciones = [...CARDIOS, ...propias.values()].map((c, i) => ({ c, i, n: veces(c) })).sort((a, b) => b.n - a.n || a.i - b.i).map(({ c }) => c).map(c => {
      const motivo = motivoNoCardio(c, ctxNucleo()), aviso = avisoCardio(c, ctxNucleo());
      return { valor: c.id, imagen: hayImagen(c.imagen) ? c.imagen : null, icono: icono('corazon'), nombre: `${c.nombre}${motivo ? ' · No disponible' : ''}`,
        ...(motivo || aviso ? { ayuda: motivo || aviso.texto } : {}) };
    });
    const dia = E.plan?.dias.find(d => d.fecha === ctxNucleo().hoy);
    return { titulo: dia?.cardio ? 'Cambiar cardio' : 'Elegir cardio', volver,
      opciones: [{ valor: 'otra', nombre: 'Otra actividad', detalle: 'Escribe la que hiciste', imagen: hayImagen('img/cardio/otra.webp') ? 'img/cardio/otra.webp' : null, icono: icono('mas') }, ...opciones, ...(dia?.cardio ? [{ valor: 'quitar', nombre: 'Quitar el cardio de hoy', icono: icono('cerrar'), peligro: true, grupo: 'quitar' }] : []),
        ...(R()?.cardio_fijo ? [{ valor: 'quitar_fijo', nombre: 'Quitar el cardio desde hoy, siempre', detalle: 'Hoy, los días que vienen y tus planes nuevos', icono: icono('cerrar'), peligro: true, grupo: 'quitar' }] : [])],
      sigue: () => true,
      alElegir: v => v === 'otra' ? pasoHoja(pasoOtra()) : pasoHoja(paso2(v === 'quitar' ? { id: null } : v === 'quitar_fijo' ? { id: null, alcance: 'adelante' }
        : { id: v, minutos: minutosPara(v) })) };
  };
  const atras = () => pasoHoja(paso1());
  /** Cualquier otra cosa que cuente como cardio, con el nombre que le ponga la persona. */
  const pasoOtra = () => ({ titulo: 'Otra actividad', atras,
    contenido: `<label class="cardio-otra"><span class="pequeno suave">¿Qué hiciste?</span><input type="text" id="cardio-otra" maxlength="40" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="Por ejemplo, zumba"></label>`,
    opciones: [{ valor: 'seguir', nombre: 'Seguir', icono: icono('flecha') }], sigue: () => true,
    alPintar: hoja => {
      const campo = hoja.querySelector('#cardio-otra');
      campo?.focus();
      campo?.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); hoja.querySelector('[data-elegir="seguir"]')?.click(); } });
    },
    alElegir: () => {
      const c = actividadPropia(document.getElementById('cardio-otra')?.value);
      if (!c) { avisar('Escribe el nombre de la actividad.'); document.getElementById('cardio-otra')?.focus(); return; }
      pasoHoja(paso2({ id: c.id, minutos: minutosPara(c.id) }));
    } });
  const paso2 = accion => {
    const r = editarCardio(accion, ctxNucleo());
    const c = cardioPorId(accion.id);
    if (r.error) return { titulo: c?.nombre || 'Revisar el cardio', nota: r.error.replace(/[–—]/g, ' a '), atras,
      opciones: [{ valor: 'otro', nombre: 'Elegir otro cardio', icono: icono('flecha') }], sigue: () => true, alElegir: atras };
    const quitarFijo = accion.id === null && accion.alcance === 'adelante';
    // A tu ritmo, como el botón Ajustar tiempo. Solo el dato, sin advertencias: el cardio se incentiva, no se desanima
    // (Francisco, 4 de diciembre de 2026: "que diga que queda en 92 minutos y listo").
    const minutos = minutosDe(sesionDe(r.plan, hoy())) ?? r.minutosSesion;
    const largo = minutos ? `La sesión de hoy queda en unos ${minutos} minutos.` : '';
    if (accion.id === null) return { titulo: quitarFijo ? 'Quitar el cardio fijo' : 'Quitar el cardio de hoy', atras,
      nota: quitarFijo ? `Sale de hoy y de ${r.dias} días que vienen. Tus planes nuevos lo pondrán solo si te sirve.` : largo || 'Hoy queda sin cardio.',
      opciones: [{ valor: 'si', nombre: quitarFijo ? 'Quitar desde hoy' : 'Quitar de hoy', icono: icono('cerrar'), peligro: true }],
      alElegir: () => aplicar(accion, r, alCambiar, cuenta) };
    // Al elegir se decide el alcance, como al cambiar un ejercicio: "Solo hoy" no toca nada más y va primero (lo más seguro);
    // "Desde hoy, siempre" lo deja en los días que vienen y en los planes nuevos.
    const siempre = editarCardio({ ...accion, alcance: 'adelante' }, ctxNucleo());
    const imagen = c && hayImagen(c.imagen) ? `<img src="${esc(c.imagen)}" alt="" width="72" height="72">` : '';
    return { titulo: c.nombre, atras,
      contenido: `<div class="cardio-paso">${imagen}<p>Unos ${accion.minutos} minutos en tu plan. El tiempo real lo anotas al hacerlo.${largo ? `<br><span class="pequeno suave">${esc(largo)}</span>` : ''}${r.aviso ? `<br><span class="pequeno">${esc(r.aviso.texto)}</span>` : ''}</p></div>`,
      opciones: [{ valor: 'hoy', nombre: 'Solo hoy', icono: icono('visto') },
        ...(siempre.error ? [] : [{ valor: 'siempre', nombre: 'Desde hoy, siempre', detalle: `Hoy, los ${siempre.dias} días que vienen y tus planes nuevos`, icono: icono('visto') }])],
      alElegir: v => v === 'siempre' ? aplicar({ ...accion, alcance: 'adelante' }, siempre, alCambiar, cuenta) : aplicar(accion, r, alCambiar, cuenta) };
  };
  abrirHoja(paso1());
  if (id) pasoHoja(paso2({ id, minutos: minutosPara(id) })); // ya se eligió en el buscador del banco: directo a cuándo
}

/** Guarda el cambio elegido, si el plan no cambió mientras la hoja estaba abierta. */
async function aplicar(elegida, previa, alCambiar, { estado, usuario }) {
  if (estado !== E || usuario !== nube.usuarioId()) return avisar('La cuenta cambió. Vuelve a revisar el cardio.');
  const actual = editarCardio(elegida, ctxNucleo());
  if (actual.error) return avisar(actual.error);
  if (JSON.stringify(actual.plan) !== JSON.stringify(previa.plan)) return avisar('Tu plan cambió mientras elegías. Vuelve a elegir el cardio.');
  const mensaje = elegida.alcance === 'adelante' ? (elegida.id === null ? 'Cardio quitado desde hoy.' : 'Cardio fijado desde hoy, siempre.')
    : elegida.id === null ? 'Cardio quitado de hoy.' : 'Cardio actualizado para hoy.';
  // Si ya estaba marcado como hecho, cambiarlo corrige lo que se hizo: antes la marca se perdía y no se guardaba.
  const f = hoy();
  if (E.cardioHecho?.[f]?.hecho) { const m = marcaAlCambiar(E.cardioHecho[f], elegida); if (m) E.cardioHecho[f] = m; else delete E.cardioHecho[f]; }
  const aviso = await cambiarPlan(actual.plan, mensaje, nube);
  if (aviso) avisar(aviso);
  else if ('cardioFijo' in actual) recordarCardioFijo(actual.cardioFijo, nube);
  alCambiar?.();
}

/** El cardio de siempre de la persona (nucleo/cardio.js, cardioHabitual), que se pueda hacer hoy; null si no hace cardio. */
export const cardioHabitualHoy = () => cardioHabitual(E.sesiones || [], hoy(), { disponible: c => !motivoNoCardio(c, ctxNucleo()) });

/**
 * Si la sesión de hoy no trae cardio y la persona hace cardio, le pone el de siempre (Francisco, 5 de diciembre de 2026:
 * "sigue sin darme cardio la aplicación por default"). Una vez por día y por sesión: si después lo quita (Ajustar tiempo,
 * Banco de cardio) o lo deshace, no vuelve. Pasa por cambiarPlan como cualquier cambio, así que se sincroniza y se deshace.
 * @returns true si lo puso (para volver a dibujar)
 */
export async function ponerCardioHabitual() {
  const f = hoy(), d = E.plan?.dias?.length && !E.plan.bloqueado ? sesionDe(E.plan, f) : null;
  if (!d?.ejercicios?.length || d.tipo === 'descanso') return false;
  if (metaElegida(f)?.listo) return false; // se quedó con lo que hizo esta semana (app/meta-cardio.js)
  E.cardioDefecto ||= {};
  if (E.cardioDefecto[f] === d.foco) return false;
  const yaHecha = (E.sesiones || []).some(s => s.fecha === f && esDelDia(s));
  // Si el cardio ya va como un ejercicio de la sesión, no se suma otro.
  const comoEjercicio = d.ejercicios.some(e => CARDIOS.some(c => c.id === e.ejercicio_id));
  if (d.cardio || comoEjercicio || yaHecha || E.cardioHecho?.[f]?.hecho) { E.cardioDefecto = { [f]: d.foco }; guardar(); return false; }
  const h = cardioHabitualHoy();
  if (!h) return false;
  E.cardioDefecto = { [f]: d.foco }; guardar();
  const r = editarCardio({ id: h.id, minutos: h.minutos }, ctxNucleo());
  if (r.error || !r.plan) return false;
  await cambiarPlan(r.plan, `Cardio de siempre en la sesión de hoy: ${r.texto}`, nube);
  return Boolean(sesionDe(E.plan, f)?.cardio);
}
