import { E, $, R, ctxNucleo, cambiarPlan, avisar, recordarCardioFijo, hoy } from './comun.js';
import { sesionDe } from '../nucleo/agenda.js';
import { minutosDe } from './ritmo.js';
import { CARDIOS, motivoNoCardio, editarCardio } from '../nucleo/cardio.js';
import { abrirHoja } from './hoja.js';
import { hayImagen } from './imagenes.js';
import { icono } from './iconos.js';
import * as nube from './nube.js';

export function elegirCardio({ volver, alCambiar }) {
  const opciones = CARDIOS.map(c => {
    const motivo = motivoNoCardio(c, ctxNucleo());
    return { valor: c.id, imagen: hayImagen(c.imagen) ? c.imagen : null, nombre: `${c.nombre}${motivo ? ' · No disponible' : ''}`,
      ayuda: motivo || 'Elige los minutos y revisa antes de guardar.' };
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
        opciones: [5, 10, 15, 20, 30, 45, 60].map(n => ({ valor: String(n), imagen: hayImagen(c.imagen) ? c.imagen : null, nombre: `${n} minutos` })),
        alElegir: n => ritmo(c, Number(n), alCambiar) });
      // Alternativa editable para duraciones que no están en los accesos rápidos.
      const lista = document.querySelector('#hoja .opciones-hoja');
      lista.insertAdjacentHTML('beforebegin', '<form id="cardio-minutos-form" class="cardio-minutos"><label for="cardio-minutos">Minutos</label><input id="cardio-minutos" type="number" min="1" max="60" value="10" required><button class="boton" type="submit">Elegir</button></form>');
      $('cardio-minutos-form').onsubmit = ev => { ev.preventDefault(); const n = Number($('cardio-minutos').value); if (Number.isInteger(n) && n >= 1 && n <= 60) ritmo(c, n, alCambiar); };
    } });
}
function ritmo(c, minutos, alCambiar) {
  abrirHoja({ titulo: `${c.nombre}, ${minutos} minutos`, opciones: [
    { valor: 'suave', nombre: 'Ritmo suave', imagen: hayImagen(c.imagen) ? c.imagen : null },
    { valor: 'moderado', nombre: 'Ritmo moderado', imagen: hayImagen(c.imagen) ? c.imagen : null }],
    alElegir: ritmo => confirmar({ id: c.id, minutos, ritmo }, alCambiar) });
}
function confirmar(accion, alCambiar) {
  const estado = E, usuario = nube.usuarioId(), r = editarCardio(accion, ctxNucleo());
  if (r.error) return abrirHoja({ titulo: 'Revisar el cardio', nota: r.error.replace(/[–—]/g, ' a '),
    opciones: [{ valor: 'volver', nombre: 'Elegir otro tiempo o actividad', icono: icono('flecha') }], alElegir: () => elegirCardio({ alCambiar }) });
  // Al agregar cardio se elige el alcance, como al cambiar un ejercicio: "Desde hoy, siempre" lo deja en los días que
  // vienen y en los planes nuevos; "Solo hoy" no toca nada más.
  const siempre = accion.id !== null && !accion.alcance ? editarCardio({ ...accion, alcance: 'adelante' }, ctxNucleo()) : null;
  const quitarFijo = accion.id === null && accion.alcance === 'adelante';
  // A tu ritmo, como el botón Ajustar tiempo: con los minutos del modelo, la nota decía 92 y el botón 97 sin el cardio.
  const minutos = minutosDe(sesionDe(r.plan, hoy())) ?? r.minutosSesion;
  const largo = minutos ? ` La sesión de hoy quedaría en unos ${minutos} minutos${r.tiempo && minutos > r.tiempo ? `, más que tus ${r.tiempo}: si no alcanzas, bájalo en Ajustar tiempo` : ''}.` : '';
  const nota = quitarFijo ? `Se quitaría el cardio de hoy y de ${r.dias} días que vienen, y tus planes nuevos lo pondrán solo si te sirve para tu objetivo.`
    : `${r.texto || 'Se quitaría el cardio de hoy.'}${largo}${siempre && !siempre.error ? ' En los próximos días de pierna va a ritmo suave.' : ''}`;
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
      const aviso = await cambiarPlan(actual.plan, mensaje, nube);
      if (aviso) avisar(aviso);
      else if ('cardioFijo' in actual) recordarCardioFijo(actual.cardioFijo, nube);
      alCambiar?.();
    } });
}
