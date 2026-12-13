// Lo que cambia solo por unos días: volver después de una pausa, "Esta semana tengo tiempo" y un viaje. La lógica está en
// nucleo/pausas.js, nucleo/semana-con-tiempo.js y nucleo/viaje.js; aquí van la tarjeta, los botones y las hojas. Siempre
// se muestra cómo quedaría antes de cambiar el plan (regla 10).
import { E, esc, $, hoy, ctxNucleo, guardar, avisar } from './comun.js';
import { propuestaPausa } from '../nucleo/pausas.js';
import { puedeTenerTiempo } from '../nucleo/semana-con-tiempo.js';
import { LUGARES_VIAJE } from '../nucleo/viaje.js';
import { sumarDias } from '../nucleo/agenda.js';
import { proponer } from './cambios-ui.js';
import { abrirHoja } from './hoja.js';
import { icono } from './iconos.js';
import { imagenAsistente } from './cuestionario.js';

/** La propuesta para retomar después de una pausa, o null. La usan Entrenar y el Coach. */
export function pausaActual() {
  if (!E.plan?.dias?.length || E.plan.libre || E.plan.bloqueado || !Array.isArray(E.sesiones)) return null;
  return propuestaPausa({ ...ctxNucleo(), descartadas: E.sobrecargaNo || {} });
}

/** Tarjeta de Entrenar al volver: qué pasa con la semana y con los pesos, en una frase. */
export function avisoPausa() {
  const p = pausaActual();
  if (!p) return '';
  return `<section class="tarjeta destacada aviso-bloque estado-ilustrado" id="aviso-pausa">${imagenAsistente('animo', 'estado-personaje')}<div class="estado-texto"><h3>${esc(p.titulo)}</h3>
    <p class="pequeno">${esc(p.texto)}</p>
    <div class="fila-botones"><button type="button" class="boton" id="pausa-no">Seguir igual</button><button type="button" class="boton primario" id="pausa-ver" aria-haspopup="dialog">Ver cómo quedaría</button></div></div></section>`;
}
export function enlazarPausa(repintar) {
  $('pausa-no')?.addEventListener('click', () => {
    const p = pausaActual();
    if (p) { (E.sobrecargaNo ||= {})[p.clave] = true; for (const m of E.chat || []) if (m.clave === p.clave) m.opciones = null; guardar(); }
    repintar();
  });
  $('pausa-ver')?.addEventListener('click', ev => {
    const p = pausaActual();
    if (p) proponer(p.opciones[0].accion, { titulo: p.titulo, volver: ev.currentTarget, alCambiar: () => { for (const m of E.chat || []) if (m.clave === p.clave) m.opciones = null; guardar(); repintar(); } });
  });
}

/** Los dos cambios que valen por unos días, en la pantalla Semana. */
export function estaSemanaHtml() {
  const conTiempo = !puedeTenerTiempo(ctxNucleo()).error;
  return `<section class="tarjeta" id="esta-semana">
    <h3>Solo por unos días</h3>
    ${conTiempo ? `<button type="button" class="boton" id="con-tiempo" aria-haspopup="dialog">Esta semana tengo tiempo</button>
    <p class="pequeno suave">Reparto lo que te queda de la semana en 5 días. El día extra es opcional.</p>` : ''}
    <button type="button" class="boton" id="de-viaje" aria-haspopup="dialog">Me voy de viaje</button>
    <p class="pequeno suave">Sigues tu semana con lo que tengas a mano.</p>
  </section>`;
}
export function enlazarEstaSemana(alCambiar) {
  $('con-tiempo')?.addEventListener('click', ev => proponer({ tipo: 'semana_con_tiempo' }, { titulo: 'Esta semana tengo tiempo', volver: ev.currentTarget, alCambiar }));
  $('de-viaje')?.addEventListener('click', ev => abrirViaje({ volver: ev.currentTarget, alCambiar }));
}

function abrirViaje({ volver, alCambiar }) {
  const f = hoy(), fechas = { desde: f, hasta: sumarDias(f, 6) };
  abrirHoja({
    titulo: 'Me voy de viaje', nota: 'Elige las fechas y con qué vas a entrenar. Te muestro cómo queda antes de cambiar algo.', volver,
    contenido: `<div class="dos-col"><label class="pequeno">Desde <input type="date" id="viaje-desde" min="${f}" value="${fechas.desde}"></label><label class="pequeno">Hasta <input type="date" id="viaje-hasta" min="${f}" value="${fechas.hasta}"></label></div>`,
    opciones: [...Object.entries(LUGARES_VIAJE).map(([valor, l]) => ({ valor, icono: icono(valor === 'cuerpo' ? 'casa' : 'pesa'), nombre: l.nombre, ...(l.detalle ? { detalle: l.detalle } : {}) })),
      { valor: 'nada', icono: icono('cerrar'), nombre: 'No voy a entrenar', detalle: 'El plan no cambia; al volver te propongo cómo retomar' }],
    alElegir: con => {
      if (!fechas.desde || !fechas.hasta) return avisar('Elige las dos fechas del viaje.', 'ojo');
      proponer({ tipo: 'viaje', ...fechas, con }, { titulo: 'Me voy de viaje', volver, alCambiar });
    },
  });
  $('viaje-desde').onchange = ev => { fechas.desde = ev.target.value; };
  $('viaje-hasta').onchange = ev => { fechas.hasta = ev.target.value; };
}
