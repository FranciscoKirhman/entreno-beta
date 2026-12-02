// Perfil, Entrenador (docs/57-entrenador.md): tener un entrenador y ser entrenador de otros.
// Como alumno: vincularse con el código del entrenador (o crear uno para dárselo), ver qué comparte, qué le pidió su
// entrenador a la IA y cuándo revisó sus datos, y terminar el vínculo. Como entrenador: crear un código para un alumno,
// canjear el de un alumno, ser su propio entrenador y abrir el panel.
import { E, esc, $, mostrarMensaje, indice } from './comun.js';
import * as nube from './nube.js';
import { QUE_VE_EL_ENTRENADOR, VERSION_CONSENTIMIENTO_ENTRENADOR as VERSION, instruccionesParaIA, diaLargo } from '../nucleo/panel-entrenador.js';

const fechaDe = iso => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
const horaDe = iso => new Date(iso).toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit' });
const codigoLegible = c => `${c.slice(0, 4)} ${c.slice(4)}`;

export function entrenadorHtml() {
  return `<h3>Entrenador</h3>
    <p class="pequeno">Un entrenador revisa cómo entrenas y le deja instrucciones a tu coach con IA. También puedes ser entrenador de otras personas, o el tuyo propio.</p>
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

function codigoHtml(c) {
  return `<div class="entrenador-codigo"><span class="entrenador-codigo-texto" aria-label="Código ${esc(c.codigo.split('').join(' '))}">${esc(codigoLegible(c.codigo))}</span>
    <span class="pequeno suave">${c.rol === 'entrenador' ? 'Para un alumno' : 'Para tu entrenador'}. Vence el ${esc(diaLargo(fechaDe(c.vence)))}. Sirve una vez.</span>
    <button type="button" class="boton chico" data-copiar-codigo="${esc(c.codigo)}">Copiar</button></div>`;
}

function estadoHtml(v, instrucciones) {
  const yo = v.mi_entrenador;
  const alumnosOtros = v.alumnos.filter(a => !a.yo);
  const propio = v.alumnos.some(a => a.yo);
  // 1. Mi entrenador.
  const mio = yo
    ? `<section class="entrenador-bloque"><h4>${yo.yo ? 'Eres tu propio entrenador' : `${esc(yo.nombre)} es tu entrenador`}</h4>
        <p class="pequeno suave">Desde el ${esc(diaLargo(fechaDe(yo.desde)))}.${!yo.yo && yo.revisiones?.length ? ` Revisó tus datos por última vez el ${esc(diaLargo(fechaDe(yo.revisiones[0])))} a las ${esc(horaDe(yo.revisiones[0]))}.` : ''}</p>
        ${instrucciones.length ? `<p class="pequeno"><strong>${yo.yo ? "Lo que le pediste" : "Lo que le pidió"} a tu coach:</strong></p><ul class="lista-simple entrenador-instrucciones">${instruccionesParaIA(instrucciones, indice).map(i => `<li><span>${esc(i.instruccion)}${i.ejercicio ? ` <span class="chip">${esc(i.ejercicio)}</span>` : ''}</span><small class="suave">${esc(i.vale)}</small></li>`).join('')}</ul>`
          : '<p class="pequeno suave">Todavía no le deja instrucciones a tu coach.</p>'}
        ${queVeResumen()}
        <div class="fila-botones"><button type="button" class="boton" data-terminar-entrenador="${esc(yo.id)}">${yo.yo ? 'Dejar de ser mi propio entrenador' : 'Terminar con mi entrenador'}</button></div></section>`
    : `<section class="entrenador-bloque"><h4>Tener un entrenador</h4>
        <p class="pequeno">Pídele a tu entrenador su código y escríbelo aquí, o crea uno para dárselo tú.</p>
        ${queVeHtml()}
        <form id="form-canjear-alumno" class="fila-chat entrenador-form"><input type="text" id="codigo-de-entrenador" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="Código" aria-label="Código de tu entrenador"><button type="submit" class="boton primario">Vincularme</button></form>
        <div class="fila-botones"><button type="button" class="boton" id="crear-codigo-alumno">Crear un código para mi entrenador</button>
          <button type="button" class="boton" id="ser-mi-entrenador">Ser mi propio entrenador</button></div></section>`;
  // 2. Soy entrenador.
  const entrenador = `<section class="entrenador-bloque"><h4>Soy entrenador</h4>
    <p class="pequeno">${alumnosOtros.length ? `Tienes ${alumnosOtros.length} alumno${alumnosOtros.length === 1 ? '' : 's'}${propio ? ' y te entrenas a ti' : ''}: ${alumnosOtros.map(a => esc(a.nombre)).join(', ')}.` : propio ? 'Te entrenas a ti. Crea un código para sumar alumnos.' : 'Crea un código y dáselo a tu alumno, o escribe el código que te dio.'}</p>
    ${v.alumnos.length ? '<div class="fila-botones"><button type="button" class="boton primario" id="abrir-panel-entrenador">Abrir el panel del entrenador</button></div>' : ''}
    <div class="fila-botones"><button type="button" class="boton" id="crear-codigo-entrenador">Crear un código para un alumno</button></div>
    <form id="form-canjear-entrenador" class="fila-chat entrenador-form"><input type="text" id="codigo-de-alumno" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="Código" aria-label="Código de un alumno"><button type="submit" class="boton">Agregar</button></form>
    ${v.codigos.length ? `<p class="pequeno"><strong>Códigos vigentes</strong></p>${v.codigos.map(codigoHtml).join('')}` : ''}</section>`;
  return mio + entrenador + '<div id="entrenador-salida" role="status"></div>';
}

function queVeResumen() {
  return `<details class="entrenador-que-ve"><summary>Qué ve tu entrenador</summary>
    <ul class="pequeno">${QUE_VE_EL_ENTRENADOR.ve.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <p class="pequeno">No ve: ${esc(QUE_VE_EL_ENTRENADOR.no_ve.join(', ').toLowerCase())}.</p></details>`;
}

export function enlazarEntrenador(ir) {
  const caja = $('entrenador-estado');
  if (!caja) return;
  const estado = E, uid = nube.usuarioId();
  const vigente = () => E === estado && uid === nube.usuarioId() && caja.isConnected;
  const salida = texto => { const s = $('entrenador-salida'); if (s) { s.innerHTML = `<p class="aviso alerta" role="alert">${esc(texto)}</p>`; } };
  const avisar = texto => { E.mensaje = texto; mostrarMensaje(); };

  async function pintar() {
    try {
      const [v, instrucciones] = await Promise.all([nube.misVinculosEntrenador(), nube.instruccionesDeMiEntrenador().catch(() => [])]);
      if (!vigente()) return;
      caja.innerHTML = estadoHtml(v, instrucciones || []);
      enlazar(v);
    } catch {
      if (vigente()) caja.innerHTML = '<p class="pequeno">No pude revisar tu entrenador. Revisa tu conexión e intenta de nuevo.</p><div class="fila-botones"><button type="button" class="boton" id="entrenador-reintentar">Reintentar</button></div>';
      $('entrenador-reintentar')?.addEventListener('click', pintar);
    }
  }

  /** Ejecuta una acción con el botón deshabilitado y vuelve a pintar; el error de la base se muestra tal cual. */
  async function hacer(boton, accion, texto) {
    if (boton) boton.disabled = true;
    try { const r = await accion(); if (r === false) return; if (texto) avisar(typeof texto === 'function' ? texto(r) : texto); await pintar(); }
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
    $('crear-codigo-entrenador')?.addEventListener('click', ev => hacer(ev.currentTarget, () => nube.crearCodigoEntrenador('entrenador'), r => `Tu código para un alumno: ${codigoLegible(r.codigo)}. Vence en 7 días.`));
    $('crear-codigo-alumno')?.addEventListener('click', ev => { const a = acepto(); if (a) hacer(ev.currentTarget, () => nube.crearCodigoEntrenador('alumno', a), r => `Dale este código a tu entrenador: ${codigoLegible(r.codigo)}.`); });
    // Ser su propio entrenador: crea un código de entrenador y lo canjea como alumno, con el mismo consentimiento.
    $('ser-mi-entrenador')?.addEventListener('click', ev => {
      const a = acepto();
      if (a) hacer(ev.currentTarget, async () => { const c = await nube.crearCodigoEntrenador('entrenador'); return nube.canjearCodigoEntrenador(c.codigo, a); }, 'Ahora eres tu propio entrenador. Abre el panel desde aquí.');
    });
    $('form-canjear-alumno')?.addEventListener('submit', ev => {
      ev.preventDefault();
      const codigo = $('codigo-de-entrenador').value.trim(), a = codigo ? acepto() : null;
      if (!codigo) return salida('Escribe el código de tu entrenador.');
      if (a) hacer(ev.submitter, () => nube.canjearCodigoEntrenador(codigo, a), 'Listo: ya tienes entrenador.');
    });
    $('form-canjear-entrenador')?.addEventListener('submit', ev => {
      ev.preventDefault();
      const codigo = $('codigo-de-alumno').value.trim();
      if (!codigo) return salida('Escribe el código que te dio tu alumno.');
      hacer(ev.submitter, () => nube.canjearCodigoEntrenador(codigo), 'Listo: sumaste un alumno. Lo ves en el panel del entrenador.');
    });
    caja.querySelectorAll('[data-terminar-entrenador]').forEach(b => b.addEventListener('click', () => {
      const propio = v.mi_entrenador?.yo;
      if (!confirm(propio ? '¿Dejar de ser tu propio entrenador? Se apagan las instrucciones que dejaste para tu coach.' : '¿Terminar con tu entrenador? Desde ahora deja de ver tus datos y se apagan sus instrucciones para tu coach.')) return;
      hacer(b, () => nube.terminarEntrenador(b.dataset.terminarEntrenador), propio ? 'Ya no eres tu propio entrenador.' : 'Terminaste con tu entrenador: ya no ve tus datos.');
    }));
    caja.querySelectorAll('[data-copiar-codigo]').forEach(b => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copiarCodigo); b.textContent = 'Copiado'; }
      catch { b.textContent = codigoLegible(b.dataset.copiarCodigo); }
    }));
  }
  pintar();
}
