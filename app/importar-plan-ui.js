// Importar un plan escrito (pegar el plan del entrenador o uno anotado). Vive en Mi plan, Ajustes del plan (51, 18 de
// diciembre de 2026): antes se abría en Perfil, así que tocarlo cambiaba de pestaña y Atrás volvía a otra parte.
import { R, D, esc, $, indice, hoy, cambiarPlan, fechaCorta } from './comun.js';
import { validarPlan } from '../nucleo/validador.js';
import { leerPlanTexto, calendarizar } from '../nucleo/importar-plan.js';
import * as nube from './nube.js';

// Lo escrito sigue ahí al salir y volver (como los borradores de Perfil).
const borrador = { texto: '', semanas: '4' };

export const importarHtml = () => `<section class="tarjeta">
    <p class="pequeno">Pega el plan que te dio tu entrenador o que tienes anotado. Una línea por ejercicio, con series × repeticiones. Los días se marcan con "Lunes", "Día 1", etc.</p>
    <textarea id="plan-texto" aria-label="Plan para importar" rows="8" placeholder="Lunes: Pierna&#10;Sentadilla 4x8 80kg&#10;Hip thrust 3x10 a 12 RIR 2&#10;&#10;Miércoles: Torso&#10;Press banca 4x6 a 8&#10;Jalón al pecho 3x10">${esc(borrador.texto)}</textarea>
    <label class="pequeno">Semanas a agendar <input type="number" id="plan-semanas" min="1" max="12" value="${esc(borrador.semanas)}" inputmode="numeric"></label>
    <div class="fila-botones"><button type="button" class="boton" id="importar">Revisar</button></div>
    <div id="resultado-importar"></div>
  </section>`;

export function enlazarImportar(ir) {
  $('plan-texto').addEventListener('input', ev => { borrador.texto = ev.target.value; });
  $('plan-semanas').addEventListener('input', ev => { borrador.semanas = ev.target.value; });
  $('importar').onclick = () => {
    const imp = leerPlanTexto($('plan-texto').value, indice);
    const out = $('resultado-importar');
    if (!imp.dias.length) { out.innerHTML = '<div class="aviso alerta">No encontré ejercicios. Cada ejercicio necesita series × repeticiones, por ejemplo "Sentadilla 4x8".</div>'; return; }
    const lunes = (() => { const d = new Date(hoy() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7)); return d.toISOString().slice(0, 10); })();
    const plan = calendarizar(imp, { inicio: lunes, semanas: Number($('plan-semanas').value) || 4, noPuedo: R().dias_no_puedo || [], indice });
    const v = validarPlan(plan, { derivados: D(), respuestas: R(), indice, hoy: hoy() });
    out.innerHTML = `<p class="pequeno">Desde el ${esc(fechaCorta(lunes))}:</p>
      <ul class="pequeno">${imp.dias.map(d => `<li><strong>${esc(d.titulo)}</strong>: ${d.ejercicios.map(e => e.ejercicio_id ? esc(indice.porId.get(e.ejercicio_id).nombre) : `<span class="chip descartado">¿${esc(e.nombre)}?</span>`).join(', ')}</li>`).join('')}</ul>
      ${imp.revisar.length ? `<div class="aviso ojo">No reconocí ${imp.revisar.length} ejercicio(s). Escríbelos de otra forma o pregúntale al coach; mientras, quedan fuera.</div>` : ''}
      ${v.errores.length ? `<div class="aviso alerta">${esc(v.errores.map(e => e.mensaje).join(' '))}</div>` : ''}
      ${v.ok ? '<button type="button" class="boton primario" id="aplicar-importado">Usar este plan</button>' : ''}`;
    $('aplicar-importado')?.addEventListener('click', async () => {
      await cambiarPlan(plan, 'Plan importado y agendado.', nube);
      borrador.texto = ''; borrador.semanas = '4';
      ir('semana');
    });
  };
}
