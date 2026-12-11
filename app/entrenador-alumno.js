// Perfil, Entrenador (docs/57-entrenador.md): tener un entrenador y ser entrenador de otros.
// Las invitaciones llegan al perfil de la cuenta y el alumno decide si las acepta.
import { E, esc, $, mostrarMensaje, indice } from './comun.js';
import * as nube from './nube.js';
import { QUE_VE_EL_ENTRENADOR, VERSION_CONSENTIMIENTO_ENTRENADOR as VERSION, instruccionesParaIA, diaLargo } from '../nucleo/panel-entrenador.js';

const fechaDe = iso => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
const horaDe = iso => new Date(iso).toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit' });

export function entrenadorHtml({ soloAlumno = false } = {}) {
  return `${soloAlumno
    ? '<p class="pequeno">Revisa quién te invitó y decide qué compartir antes de aceptar.</p>'
    : '<h3>Entrenador</h3><p class="pequeno">Un entrenador revisa cómo entrenas y le deja instrucciones a tu coach con IA. También puedes ser entrenador de otras personas, o el tuyo propio.</p>'}
    ${!nube.hay() ? '<p class="aviso ojo">Esta beta todavía no tiene servidor de cuentas.</p>'
      : !nube.conectado() ? '<p class="aviso ojo">Primero entra a tu cuenta en Ajustes, Cuenta.</p>'
      : '<div id="entrenador-estado" class="entrenador-estado" aria-live="polite"><p class="pequeno suave">Cargando…</p></div>'}`;
}

function queVeHtml() {
  return `<details class="entrenador-que-ve"><summary>Qué verá tu entrenador</summary>
    <p class="pequeno"><strong>Ve:</strong></p><ul class="pequeno">${QUE_VE_EL_ENTRENADOR.ve.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <p class="pequeno"><strong>No ve:</strong></p><ul class="pequeno">${QUE_VE_EL_ENTRENADOR.no_ve.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <p class="pequeno">${esc(QUE_VE_EL_ENTRENADOR.ademas)}</p></details>
    <label class="casilla pequeno"><input type="checkbox" id="entrenador-acepto"> Leí qué verá mi entrenador y acepto compartirlo.</label>`;
}

function invitacionHtml(invitacion) {
  const nombre = invitacion.nombre && invitacion.nombre !== invitacion.correo
    ? `${invitacion.nombre} (${invitacion.correo})` : invitacion.correo;
  return `<div class="entrenador-invitacion">
    <p class="pequeno"><strong>${esc(nombre)}</strong> quiere ser tu entrenador.</p>
    <div class="fila-botones"><button type="button" class="boton primario" data-aceptar-entrenador="${esc(invitacion.id)}">Aceptar invitación</button>
      <button type="button" class="boton" data-rechazar-entrenador="${esc(invitacion.id)}">Rechazar</button></div>
  </div>`;
}

function estadoHtml(v, instrucciones, invitaciones, soloAlumno) {
  const yo = v.mi_entrenador;
  // 1. Mi entrenador.
  const mio = yo
    ? `<section class="entrenador-bloque"><h4>${yo.yo ? 'Eres tu propio entrenador' : `${esc(yo.nombre)} es tu entrenador`}</h4>
        <p class="pequeno suave">Desde el ${esc(diaLargo(fechaDe(yo.desde)))}.${!yo.yo && yo.revisiones?.length ? ` Revisó tus datos por última vez el ${esc(diaLargo(fechaDe(yo.revisiones[0])))} a las ${esc(horaDe(yo.revisiones[0]))}.` : ''}</p>
        ${instrucciones.length ? `<p class="pequeno"><strong>${yo.yo ? "Lo que le pediste" : "Lo que le pidió"} a tu coach:</strong></p><ul class="lista-simple entrenador-instrucciones">${instruccionesParaIA(instrucciones, indice).map(i => `<li><span>${esc(i.instruccion)}${i.ejercicio ? ` <span class="chip">${esc(i.ejercicio)}</span>` : ''}</span><small class="suave">${esc(i.vale)}</small></li>`).join('')}</ul>`
          : '<p class="pequeno suave">Todavía no le deja instrucciones a tu coach.</p>'}
        ${queVeResumen()}
        <div class="fila-botones"><button type="button" class="boton" data-terminar-entrenador="${esc(yo.id)}">${yo.yo ? 'Dejar de ser mi propio entrenador' : 'Terminar con mi entrenador'}</button></div></section>`
    : `<section class="entrenador-bloque"><h4>Tener un entrenador</h4>
        ${invitaciones.length ? '' : '<p class="pequeno">Dale a tu entrenador el correo que usas en Entreno. Su invitación aparecerá aquí.</p>'}
        ${!soloAlumno || invitaciones.length ? queVeHtml() : ''}
        ${invitaciones.map(invitacionHtml).join('')}
        ${soloAlumno ? '' : '<div class="fila-botones"><button type="button" class="boton" id="ser-mi-entrenador">Ser mi propio entrenador</button></div>'}</section>`;
  const salida = '<div id="entrenador-salida" role="status"></div>';
  if (soloAlumno) return mio + salida;
  const alumnosOtros = v.alumnos.filter(a => !a.yo);
  const propio = v.alumnos.some(a => a.yo);
  const entrenador = `<section class="entrenador-bloque"><h4>Soy entrenador</h4>
    ${alumnosOtros.length ? `<p class="pequeno">Tienes ${alumnosOtros.length} alumno${alumnosOtros.length === 1 ? '' : 's'}${propio ? ' y te entrenas a ti' : ''}: ${alumnosOtros.map(a => esc(a.nombre)).join(', ')}.</p>` : propio ? '<p class="pequeno">Te entrenas a ti.</p>' : ''}
    ${v.alumnos.length ? '<div class="fila-botones"><button type="button" class="boton primario" id="abrir-panel-entrenador">Abrir el panel del entrenador</button></div>' : ''}
    <form id="form-invitar-alumno" class="fila-chat entrenador-form">
      <input type="email" id="correo-del-alumno" autocomplete="off" maxlength="254" required placeholder="Correo del alumno" aria-label="Correo del alumno">
      <button type="submit" class="boton">Invitar</button>
    </form></section>`;
  return mio + entrenador + salida;
}

function queVeResumen() {
  return `<details class="entrenador-que-ve"><summary>Qué ve tu entrenador</summary>
    <ul class="pequeno">${QUE_VE_EL_ENTRENADOR.ve.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <p class="pequeno">No ve: ${esc(QUE_VE_EL_ENTRENADOR.no_ve.join(', ').toLowerCase())}.</p></details>`;
}

export function enlazarEntrenador(ir, { soloAlumno = false } = {}) {
  const caja = $('entrenador-estado');
  if (!caja) return;
  const estado = E, uid = nube.usuarioId();
  const vigente = () => E === estado && uid === nube.usuarioId() && caja.isConnected;
  const salida = texto => { const s = $('entrenador-salida'); if (s) { s.innerHTML = `<p class="aviso alerta" role="alert">${esc(texto)}</p>`; } };
  const avisar = texto => { E.mensaje = texto; mostrarMensaje(); };

  async function pintar() {
    try {
      const [v, instrucciones, invitaciones] = await Promise.all([
        nube.misVinculosEntrenador(),
        nube.instruccionesDeMiEntrenador().catch(() => []),
        nube.misInvitacionesEntrenador()
      ]);
      if (!vigente()) return;
      caja.innerHTML = estadoHtml(v, instrucciones || [], invitaciones, soloAlumno);
      enlazar(v);
    } catch {
      if (vigente()) caja.innerHTML = '<p class="pequeno">No pude revisar tu entrenador. Revisa tu conexión e intenta de nuevo.</p><div class="fila-botones"><button type="button" class="boton" id="entrenador-reintentar">Reintentar</button></div>';
      $('entrenador-reintentar')?.addEventListener('click', pintar);
    }
  }

  /** Ejecuta una acción con el botón deshabilitado y vuelve a pintar; el error de la base se muestra tal cual. */
  async function hacer(boton, accion, texto) {
    if (boton) boton.disabled = true;
    try {
      await accion();
      if (!vigente()) return;
      if (texto) avisar(texto);
      await pintar();
    }
    catch (e) { if (vigente()) salida(e?.message || 'No pude completar eso. Intenta de nuevo.'); }
    finally { if (boton?.isConnected) boton.disabled = false; }
  }
  const acepto = () => {
    if ($('entrenador-acepto')?.checked) return VERSION;
    salida('Primero lee qué verá tu entrenador y marca que aceptas.');
    return null;
  };

  function enlazar(v) {
    $('abrir-panel-entrenador')?.addEventListener('click', () => ir?.('entrenador'));
    $('ser-mi-entrenador')?.addEventListener('click', ev => {
      const a = acepto();
      if (a) hacer(ev.currentTarget, () => nube.responderInvitacionEntrenador(uid, a), 'Ahora eres tu propio entrenador.');
    });
    $('form-invitar-alumno')?.addEventListener('submit', ev => {
      ev.preventDefault();
      const correo = $('correo-del-alumno').value.trim();
      hacer(ev.submitter, () => nube.invitarAlumnoEntrenador(correo),
        'Si esa cuenta puede vincularse, verá la invitación en Mi plan, Aceptar entrenador.');
    });
    caja.querySelectorAll('[data-aceptar-entrenador]').forEach(b => b.addEventListener('click', () => {
      const a = acepto();
      if (a) hacer(b, () => nube.responderInvitacionEntrenador(b.dataset.aceptarEntrenador, a), 'Listo, ya tienes entrenador.');
    }));
    caja.querySelectorAll('[data-rechazar-entrenador]').forEach(b => b.addEventListener('click', () =>
      hacer(b, () => nube.responderInvitacionEntrenador(b.dataset.rechazarEntrenador), 'Rechazaste la invitación.')));
    caja.querySelectorAll('[data-terminar-entrenador]').forEach(b => b.addEventListener('click', () => {
      const propio = v.mi_entrenador?.yo;
      if (!confirm(propio ? '¿Dejar de ser tu propio entrenador? Se apagan las instrucciones que dejaste para tu coach.' : '¿Terminar con tu entrenador? Desde ahora deja de ver tus datos y se apagan sus instrucciones para tu coach.')) return;
      hacer(b, () => nube.terminarEntrenador(b.dataset.terminarEntrenador), propio ? 'Ya no eres tu propio entrenador.' : 'Terminaste con tu entrenador: ya no ve tus datos.');
    }));
  }
  pintar();
}
