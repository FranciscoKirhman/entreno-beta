import { E, $, R, ctxNucleo, cambiarPlan, avisar, recordarCardioFijo, hoy, guardar } from './comun.js';
import { sesionDe } from '../nucleo/agenda.js';
import { minutosDe } from './ritmo.js';
import { CARDIOS, CARDIO_MAX_MINUTOS, motivoNoCardio, avisoCardio, editarCardio, cardioHabitual, marcaAlCambiar } from '../nucleo/cardio.js';
import { abrirHoja } from './hoja.js';
import { hayImagen } from './imagenes.js';
import { icono } from './iconos.js';
import { metaElegida } from './premios-ui.js';
import * as nube from './nube.js';

export function elegirCardio({ volver, alCambiar }) {
  // Primero los que la persona más hace (caminata inclinada, caminata y escaladora, en el caso de Francisco y de otra persona de la beta).
  const veces = id => (E.sesiones || []).reduce((a, s) => a + (s.series || []).some(x => x.ejercicio_id === id), 0);
  const opciones = [...CARDIOS].map((c, i) => ({ c, i, n: veces(c.id) })).sort((a, b) => b.n - a.n || a.i - b.i).map(({ c }) => c).map(c => {
    const motivo = motivoNoCardio(c, ctxNucleo()), aviso = avisoCardio(c, ctxNucleo());
    return { valor: c.id, imagen: hayImagen(c.imagen) ? c.imagen : null, nombre: `${c.nombre}${motivo ? ' · No disponible' : ''}`,
      ayuda: motivo || aviso?.texto || 'Elige los minutos y revisa antes de guardar.' };
  });
  const dia = E.plan?.dias.find(d => d.fecha === ctxNucleo().hoy);
  abrirHoja({ titulo: 'Banco de cardio', nota: '9 opciones con imágenes. Al confirmar eliges si es solo hoy o desde hoy, siempre.', volver,
    opciones: [...opciones, ...(dia?.cardio ? [{ valor: 'quitar', nombre: 'Quitar el cardio de hoy', icono: icono('cerrar'), peligro: true }] : []),
      ...(R()?.cardio_fijo ? [{ valor: 'quitar_fijo', nombre: 'Quitar el cardio desde hoy, siempre', detalle: 'Hoy, los días que vienen y tus planes nuevos', icono: icono('cerrar'), peligro: true }] : [])],
    alElegir: id => {
      if (id === 'quitar') return confirmar({ id: null }, alCambiar);
      if (id === 'quitar_fijo') return confirmar({ id: null, alcance: 'adelante' }, alCambiar);
      const c = CARDIOS.find(x => x.id === id), motivo = motivoNoCardio(c, ctxNucleo());
      if (motivo) { avisar(motivo); return elegirCardio({ volver, alCambiar }); }
      abrirHoja({ titulo: c.nombre, nota: 'Elige el tiempo. Puedes escribir otro número de minutos.',
        opciones: [10, 15, 20, 30, 45, 60, 90].map(n => ({ valor: String(n), imagen: hayImagen(c.imagen) ? c.imagen : null, nombre: `${n} minutos` })),
        alElegir: n => confirmar({ id: c.id, minutos: Number(n) }, alCambiar) });
      // Alternativa editable para duraciones que no están en los accesos rápidos.
      const lista = document.querySelector('#hoja .opciones-hoja');
      lista.insertAdjacentHTML('beforebegin', `<form id="cardio-minutos-form" class="cardio-minutos"><label for="cardio-minutos">Minutos</label><input id="cardio-minutos" type="number" inputmode="numeric" min="1" max="${CARDIO_MAX_MINUTOS}" value="20" required><button class="boton" type="submit">Elegir</button></form>`);
      $('cardio-minutos-form').onsubmit = ev => { ev.preventDefault(); const n = Number($('cardio-minutos').value); if (Number.isInteger(n) && n >= 1 && n <= CARDIO_MAX_MINUTOS) confirmar({ id: c.id, minutos: n }, alCambiar); };
    } });
}
function confirmar(accion, alCambiar) {
  const estado = E, usuario = nube.usuarioId(), r = editarCardio(accion, ctxNucleo());
  if (r.error) return abrirHoja({ titulo: 'Revisar el cardio', nota: r.error.replace(/[–—]/g, ' a '),
    opciones: [{ valor: 'volver', nombre: 'Elegir otro tiempo o actividad', icono: icono('flecha') }], alElegir: () => elegirCardio({ alCambiar }) });
  // Al agregar cardio se elige el alcance, como al cambiar un ejercicio: "Desde hoy, siempre" lo deja en los días que
  // vienen y en los planes nuevos; "Solo hoy" no toca nada más.
  const siempre = accion.id !== null && !accion.alcance ? editarCardio({ ...accion, alcance: 'adelante' }, ctxNucleo()) : null;
  const quitarFijo = accion.id === null && accion.alcance === 'adelante';
  // A tu ritmo, como el botón Ajustar tiempo. Solo el dato, sin advertencias: el cardio se incentiva, no se desanima
  // (Francisco, 4 de diciembre de 2026: "que diga que queda en 92 minutos y listo").
  const minutos = minutosDe(sesionDe(r.plan, hoy())) ?? r.minutosSesion;
  const largo = minutos ? ` La sesión de hoy queda en unos ${minutos} minutos.` : '';
  const nota = quitarFijo ? `Se quitaría el cardio de hoy y de ${r.dias} días que vienen, y tus planes nuevos lo pondrán solo si te sirve para tu objetivo.`
    : `${r.texto || 'Se quitaría el cardio de hoy.'}${largo}${r.aviso ? ` Ojo: ${r.aviso.texto}` : ''}`;
  const opciones = siempre && !siempre.error
    ? [{ valor: 'siempre', nombre: 'Desde hoy, siempre', detalle: `Hoy, los ${siempre.dias} días que vienen y tus planes nuevos`, icono: icono('visto') },
      { valor: 'si', nombre: 'Solo hoy', icono: icono('visto') }, { valor: 'no', nombre: 'Dejar como está', icono: icono('flecha') }]
    : [{ valor: 'si', nombre: quitarFijo ? 'Confirmar y quitar' : accion.id === null ? 'Confirmar y quitar cardio' : 'Confirmar cardio', icono: icono('visto') },
      { valor: 'no', nombre: 'Dejar como está', icono: icono('flecha') }];
  abrirHoja({ titulo: quitarFijo ? 'Quitar el cardio fijo' : accion.id === null ? 'Quitar el cardio de hoy' : 'Confirmar cardio', nota, opciones,
    alElegir: async v => {
      if (v === 'no') return;
      const elegida = v === 'siempre' ? { ...accion, alcance: 'adelante' } : accion, previa = v === 'siempre' ? siempre : r;
      if (estado !== E || usuario !== nube.usuarioId()) return avisar('La cuenta cambió. Vuelve a revisar el cardio.');
      const actual = editarCardio(elegida, ctxNucleo());
      if (actual.error) return avisar(actual.error);
      if (JSON.stringify(actual.plan) !== JSON.stringify(previa.plan)) return confirmar(accion, alCambiar);
      const mensaje = elegida.alcance === 'adelante' ? (elegida.id === null ? 'Cardio quitado desde hoy.' : 'Cardio fijado desde hoy, siempre.')
        : elegida.id === null ? 'Cardio quitado de hoy.' : 'Cardio actualizado para hoy.';
      // Si ya estaba marcado como hecho, cambiarlo corrige lo que se hizo: antes la marca se perdía y no se guardaba.
      const f = hoy();
      if (E.cardioHecho?.[f]?.hecho) { const m = marcaAlCambiar(E.cardioHecho[f], elegida); if (m) E.cardioHecho[f] = m; else delete E.cardioHecho[f]; }
      const aviso = await cambiarPlan(actual.plan, mensaje, nube);
      if (aviso) avisar(aviso);
      else if ('cardioFijo' in actual) recordarCardioFijo(actual.cardioFijo, nube);
      alCambiar?.();
    } });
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
  const yaHecha = (E.sesiones || []).some(s => s.fecha === f && !s.origen);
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
