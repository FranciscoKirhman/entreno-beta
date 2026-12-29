// Campanita arriba a la derecha: los avisos de sincronización (lo que subió a la cuenta, lo que espera señal, lo que
// llegó de Hevy) se anotan aquí en vez de salir como aviso flotante. El punto rojo marca un problema sin leer; lo que
// salió bien se anota sin punto. Al abrirla se ven los avisos en una hoja y el punto se apaga.
//
// Arriba va el estado de la cuenta, el mismo de Perfil (app/estado-cuenta.js), con un botón solo si falta algo. Al tocarlo
// la campanita se vuelve a abrir con el resultado: antes la hoja se cerraba y no se veía nada. El guardado del plan también se
// anota aquí: el rechazo del servidor con punto rojo y, cuando por fin se guarda, que quedó en la cuenta (Francisco,
// 5 de noviembre de 2026: "sincronicé pero no salió en la campana").
import { motivoCuenta } from '../nucleo/estado-cuenta.js';
import { E, guardar, esc, avisar, alGuardarPlanCuenta, alAvisar, configurarAvisos } from './comun.js';
import { abrirHoja } from './hoja.js';
import { pintarEstadoCuenta, tarjetaCuentaHtml } from './estado-cuenta.js';
import * as nube from './nube.js';

const MAX = 30;
let sincronizar = null; // lo pone app.js: la sincronización completa de la cuenta

const SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>';

/** app.js entrega cómo sincronizar la cuenta, para el botón de la hoja. */
export function configurarCampana(opciones) { sincronizar = opciones.sincronizar; }

/**
 * Anota un aviso de sincronización. `problema`: enciende el punto rojo. `resuelve`: todo quedó al día (true), así que
 * los problemas anteriores dejan de marcar el punto, o solo los de un tipo ('plan'). Si el último aviso dice lo mismo,
 * solo se actualiza la hora.
 */
export function anotarSinc(texto, { problema = false, resuelve = false, tipo = null } = {}) {
  const lista = E.avisosSinc ||= [];
  if (resuelve) lista.forEach(x => { if (resuelve === true || x.tipo === resuelve) x.leido = true; });
  const cuando = new Date().toISOString();
  if (lista[0]?.texto === texto) Object.assign(lista[0], { cuando, problema, leido: lista[0].leido && !problema });
  else lista.unshift({ texto, cuando, problema, leido: !problema, ...(tipo ? { tipo } : {}) });
  lista.length = Math.min(lista.length, MAX);
  guardar();
  pintarCampana();
  pintarEstadoCuenta();
}

/**
 * Los avisos flotantes también quedan aquí, como en el centro de notificaciones del teléfono: se ven solo unos
 * segundos, así que lo que dijeron (un cambio del plan, un ajuste de la sesión) se puede volver a leer. Lo que solo
 * avisa que algo está en curso ("Sincronizando…") no se guarda. Un aviso de cuidado deja el punto hasta abrirla.
 */
alAvisar.add(({ texto, tipo, cuando }) => {
  if (/…$/.test(String(texto).trim())) return;
  if (/\bmomento\b/.test(tipo)) return; // el fin del descanso: solo sirve en el momento (app/mini-sesion.js)
  const lista = E.avisosSinc ||= [];
  if (lista[0]?.texto === texto) lista[0].cuando = cuando;
  else lista.unshift({ texto, cuando, problema: false, leido: tipo !== 'ojo', tipo: 'aviso' });
  lista.length = Math.min(lista.length, MAX);
  guardar();
  pintarCampana();
});
configurarAvisos(cuando => abrirCampana(document.getElementById('campana'), { desde: cuando ? Date.parse(cuando) : null }));

const conPunto = t => { const s = String(t || '').trim(); return /[.!?]$/.test(s) ? s : `${s}.`; };
// El guardado del plan en la cuenta (app/comun.js, cambiarPlan).
alGuardarPlanCuenta.add(({ rechazo, sinSenal, guardado, bloqueado }) => {
  if (bloqueado) return pedirSincronizar(bloqueado);
  if (guardado) anotarSinc('Tu plan quedó guardado en la cuenta.', { resuelve: 'plan', tipo: 'plan' });
  else if (rechazo) anotarSinc(`Un cambio de tu plan no se pudo guardar en tu cuenta: ${conPunto(rechazo)} Sigue en este teléfono y se vuelve a intentar solo.`, { problema: true, tipo: 'plan' });
  else if (sinSenal) anotarSinc('El cambio de tu plan quedó en este teléfono y se guarda solo en tu cuenta cuando haya señal.', { tipo: 'plan' });
});

const sinLeer = () => (E.avisosSinc || []).some(x => !x.leido);

/** Dibuja (o esconde) la campanita en la barra de arriba. Se ve con cuenta o si hay avisos anotados. */
export function pintarCampana() {
  const barra = document.querySelector('.barra');
  if (!barra) return;
  let b = document.getElementById('campana');
  if (!b) {
    b = document.createElement('button');
    b.type = 'button'; b.id = 'campana'; b.className = 'campana';
    b.innerHTML = `${SVG}<span class="campana-punto" hidden></span>`;
    b.addEventListener('click', () => abrirCampana(b));
    barra.append(b);
  }
  // Sin plan todavía la campana no tiene nada que contar (informe del usuario nuevo); los avisos de sincronización sí.
  b.hidden = E.vista === 'inicio' || !E.avisosSinc?.length && (!nube.conectado() || !E.plan);
  const punto = sinLeer();
  b.querySelector('.campana-punto').hidden = !punto;
  b.setAttribute('aria-label', punto ? 'Avisos, hay algo por revisar' : 'Avisos');
}

const hora = iso => {
  const d = new Date(iso), h = d.toLocaleTimeString('es-CL', { hour: 'numeric', minute: '2-digit' });
  const dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  return dias === 0 ? `Hoy ${h}` : dias === 1 ? `Ayer ${h}` : `${d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }).replace(/\./g, '')} ${h}`;
};

/** @param desde milisegundos: los avisos anotados desde ahí se destacan (el resultado de "Guardar ahora"). */
function abrirCampana(boton, { desde = null } = {}) {
  const lista = E.avisosSinc || [];
  const reciente = x => desde != null && Date.parse(x.cuando) >= desde;
  const items = lista.length
    ? `<ul class="campana-lista">${lista.map(x => `<li class="${x.problema ? 'problema' : ''}${x.leido ? '' : ' nuevo'}${reciente(x) ? ' reciente' : ''}"><span class="pequeno">${esc(hora(x.cuando))}${reciente(x) ? ' · recién' : ''}</span>${esc(x.texto)}</li>`).join('')}</ul>`
    : '<p class="pequeno campana-vacia">Aquí quedan los avisos de la app.</p>';
  const opciones = lista.length ? [{ valor: 'borrar', letra: '×', nombre: 'Borrar avisos' }] : [];
  lista.forEach(x => { x.leido = true; });
  guardar(); pintarCampana();
  abrirHoja({
    titulo: 'Avisos', contenido: tarjetaCuentaHtml({ boton: sincronizar ? 'data-elegir="guardar"' : null, siempre: true }) + items, opciones, volver: boton,
    alElegir: async valor => {
      if (valor === 'borrar') { E.avisosSinc = []; guardar(); pintarCampana(); return; }
      const desde = Date.now(), estado = E;
      avisar('Guardando en tu cuenta…');
      await ponerAlDia();
      // Lo pidió la persona: el resultado se ve en la campanita, salvo que mientras tanto haya abierto otra hoja o cambiado de cuenta.
      if (E === estado && !document.getElementById('hoja')) abrirCampana(boton, { desde });
    },
  });
  pintarEstadoCuenta();
}

async function ponerAlDia() {
  try { await sincronizar(); }
  catch (e) { anotarSinc(`No pude revisar tu cuenta: ${motivoCuenta(e)} Lo de este teléfono se conserva.`, { problema: navigator.onLine !== false }); }
}

/**
 * Algo no se puede hacer hasta poner al día la cuenta. La app lo hace sola y avisa cuando se puede seguir; solo si no
 * resulta abre una ventana con el motivo y el botón. `yaIntentado`: quien llama ya lo intentó recién.
 */
export async function pedirSincronizar(motivo, { yaIntentado = false } = {}) {
  if (!sincronizar || !nube.conectado()) { avisar(motivo, 'ojo'); return; }
  const estado = E, falta = () => E.planPendiente || E.chatPorTraer || E.pendientes?.some(x => x.tipo === 'indicacion');
  if (!yaIntentado && navigator.onLine !== false) {
    avisar('Poniendo al día tu cuenta…');
    await ponerAlDia();
    if (E !== estado) return;
    if (!falta()) { avisar('Listo, ya puedes seguir.'); return; }
  }
  if (document.getElementById('hoja')) return;
  abrirHoja({
    titulo: 'Un momento', contenido: `<p class="aviso ojo campana-cola">${esc(motivo)}</p>${tarjetaCuentaHtml({ boton: 'data-elegir="guardar"' })}`,
    opciones: [], cerrar: 'Ahora no', // la salida arriba a la derecha (43)
    alElegir: async valor => {
      if (valor !== 'guardar') return;
      const desde = Date.now();
      avisar('Poniendo al día tu cuenta…');
      await ponerAlDia();
      if (E !== estado || document.getElementById('hoja')) return;
      if (!falta()) avisar('Listo, ya puedes seguir.');
      else abrirCampana(document.getElementById('campana'), { desde });
    },
  });
  pintarEstadoCuenta();
}
