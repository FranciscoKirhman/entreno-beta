// Pantalla de inicio. Quien llega elige entre armar su plan (el cuestionario) o entrenar sin plan (una sesión
// vacía), y después puede crear su cuenta. Quien ya tiene plan elige al abrir la app, una vez al día, entre la sesión
// planificada y una sesión vacía.
import { C, E, R, guardar, esc, $, hoy, fechaCorta, modoEjemplo } from './comun.js';
import { hayImagen, miniatura } from './imagenes.js';
import { proponerSesionVacia } from './sesion-libre-ui.js';
import { cuentaNuevaHtml, enlazarCuentaNueva, sinCuenta } from './cuenta-ui.js';
import { entrarEnOrden } from './movimiento.js';
import { planLibre, eleccionDeHoy } from '../nucleo/plan-libre.js';
import { minutosDe } from './ritmo.js';
import * as nube from './nube.js';

// El lugar supuesto (gimnasio completo) y la unidad no cuentan como haber empezado el cuestionario.
const respondio = () => Object.keys(R()).some(k => !['unidad', 'lugares'].includes(k) || (k === 'lugares' && R().lugares.some(l => !l.supuesto)));
const fechaLarga = f => new Date(f + 'T12:00:00Z').toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/** Una opción grande del inicio: todo el recuadro se toca. Su nombre es el título; el texto, su descripción. */
const opcion = (id, titulo, texto, accion, extra = '') => `<button type="button" class="tarjeta opcion-inicio" id="${id}" aria-labelledby="${id}-t" aria-describedby="${id}-d">
    ${extra}<span class="opcion-titulo" id="${id}-t">${titulo}</span><span class="pequeno" id="${id}-d">${texto}</span><span class="opcion-accion" aria-hidden="true">${accion}</span></button>`;

/** Entrenar sin plan: la sesión vacía de hoy en un plan libre. Con un plan de verdad, se pregunta antes (sesión vacía). */
function entrenarSinPlan(ir, volver) {
  if (E.plan && !E.plan.libre) return proponerSesionVacia({ volver, alCambiar: () => { E.eleccionInicio = hoy(); guardar(); ir('hoy', { sesion: true }); } });
  const r = R();
  // Sin lugar elegido se supone un gimnasio completo, igual que al armar el plan; el cuestionario lo pregunta después.
  if (!r.lugares?.length) {
    const x = C.secciones.flatMap(s => s.preguntas).find(q => q.id === 'lugares').presets[0];
    r.lugares = [{ nombre: x.nombre, tipo: x.tipo, equipamiento: [...x.equipamiento], principal: true, preset: x.id, supuesto: true }];
  }
  r.unidad ||= 'kg';
  E.plan = planLibre(E.plan, { hoy: hoy(), lugar: (r.lugares.find(l => l.principal) || r.lugares[0]).nombre });
  E.eleccionInicio = hoy();
  E.mensaje = 'Sesión vacía lista. Agrega tus ejercicios desde el banco.';
  guardar();
  ir('hoy', { sesion: true });
}

/**
 * Para quien llega: primero entrar a la cuenta que ya tiene (Google o correo), después empezar como nuevo (armar el
 * plan) o entrenar sin plan. Antes la cuenta iba al final, bajo las dos opciones y el saludo del coach, y quien ya tenía
 * cuenta no la veía (Francisco, 6 de diciembre de 2026: "un usuario nuevo, un usuario que ya existe y un login simple
 * por Google ... en la primera página").
 */
export function vistaBienvenida(ir, { abrirEjemplo }) {
  const sigue = respondio(), portada = 'img/pantallas/inicio.webp', entrar = sinCuenta();
  $('app').innerHTML = `<div id="vista-inicio">
    ${hayImagen(portada) ? `<img class="inicio-portada" src="${portada}" alt="" width="1024" height="683" decoding="async">` : ''}
    <h1>Tu compañero de entrenamiento</h1>
    ${entrar ? cuentaNuevaHtml({ titulo: 'Entrar o crear cuenta', texto: 'Entra y se cargan tu plan y tus sesiones. Si es tu primera vez, la cuenta se crea sola.', correo: 'Entrar con mi correo' }) : ''}
    ${nube.conectado() && !E.plan ? `<section class="tarjeta"><h3>Recuperar mi entrenamiento</h3><p class="pequeno">Entraste como ${esc(nube.correo())}, pero esta cuenta todavía no tiene un plan. Los datos de otro teléfono o del tablero anterior necesitan trasladarse a ella.</p><button type="button" class="boton" id="recuperar-datos">Recuperar mis datos</button></section>` : ''}
    ${entrar ? '<h2 class="inicio-sub">Soy nuevo</h2>' : ''}
    <div class="opciones-inicio">
      ${opcion('empezar', sigue ? 'Seguir armando mi plan' : 'Armar mi plan', 'Unas preguntas cortas y te armo un plan para tu semana, con el porqué de cada ejercicio.', sigue ? 'Seguir con el cuestionario' : 'Empezar el cuestionario')}
      ${opcion('sin-plan', 'Entrenar sin plan', 'Empiezas una sesión vacía y eliges tus ejercicios desde el banco. El plan lo armas cuando quieras.', 'Empezar sesión vacía')}
    </div>
    <p class="pequeno inicio-otros"><button type="button" class="enlace" id="ejemplo">Ver un ejemplo</button><button type="button" class="enlace" id="a-respaldo">Restaurar un respaldo</button></p>
  </div>`;
  $('empezar').onclick = () => ir('cuestionario');
  $('sin-plan').onclick = ev => entrenarSinPlan(ir, ev.currentTarget);
  $('ejemplo').onclick = abrirEjemplo;
  $('a-respaldo').onclick = () => ir('mas');
  $('recuperar-datos')?.addEventListener('click', () => ir('mas'));
  enlazarCuentaNueva(ir);
  entrarEnOrden([document.querySelector('#vista-inicio .inicio-portada'), document.querySelector('#vista-inicio .cuenta-nueva'), ...document.querySelectorAll('#vista-inicio .opcion-inicio')]);
}

/**
 * Qué hay que elegir hoy al abrir la app, o null. Con un plan no hay nada que elegir: se abre el entrenamiento del día, sin
 * "¿Cómo entrenas hoy?" de por medio (Francisco, 9 de noviembre de 2026: esperan verlo de inmediato). La pregunta queda
 * para quien entrena sin plan, que todavía no tiene un entrenamiento que mostrar.
 */
export const eleccionPendiente = () => {
  if (modoEjemplo) return null;
  const x = eleccionDeHoy({ plan: E.plan, hoy: hoy(), registro: E.registro, sesiones: E.sesiones, elegido: E.eleccionInicio });
  return x?.libre ? x : null;
};

/** Para quien entrena sin plan: armar el plan o una sesión vacía. */
export function vistaEleccion(ir) {
  const x = eleccionDeHoy({ plan: E.plan, hoy: hoy(), registro: {}, sesiones: [] });
  if (!x) return ir('hoy', { sesion: true });
  const dia = x.dia, ejercicios = dia?.ejercicios || [];
  const series = ejercicios.reduce((n, e) => n + (Number(e.series) || 0), 0);
  const minutos = dia && !x.libre ? minutosDe(dia) : null;
  const minis = ejercicios.slice(0, 3).map(e => miniatura(e.ejercicio_id, 'miniatura chica')).join('');
  const elegirPlan = () => { E.eleccionInicio = hoy(); guardar(); ir('hoy', { sesion: true }); };
  $('app').innerHTML = `<div id="vista-eleccion">
    <span class="sobretitulo">${esc(fechaLarga(hoy()))}</span>
    <h1>¿Cómo entrenas hoy?</h1>
    <div class="opciones-inicio">
      ${x.libre ? opcion('eleccion-cuestionario', respondio() ? 'Seguir armando mi plan' : 'Armar mi plan', 'Unas preguntas cortas y te armo un plan para tu semana.', respondio() ? 'Seguir con el cuestionario' : 'Empezar el cuestionario')
        : dia ? opcion('eleccion-plan', 'Entrenamiento planificado', `${esc(dia.foco)}. Sesión planificada: ${ejercicios.length} ${ejercicios.length === 1 ? 'ejercicio' : 'ejercicios'}, ${series} series${minutos ? `, unos ${minutos} minutos` : ''}.`, 'Empezar la sesión planificada', minis ? `<span class="opcion-minis" aria-hidden="true">${minis}</span>` : '')
        : opcion('eleccion-plan', 'Hoy toca descanso', x.proxima ? `La próxima sesión planificada es ${esc(x.proxima.foco)}, el ${esc(fechaCorta(x.proxima.fecha))}.` : 'Hoy no tienes una sesión planificada.', 'Ir a Hoy')}
      ${x.libre ? opcion('eleccion-vacia', 'Entrenar sin plan', 'Una sesión vacía: eliges tus ejercicios desde el banco.', 'Empezar sesión vacía')
        : opcion('eleccion-vacia', 'Empezar entrenamiento vacío', 'Empiezas sin ejercicios y eliges desde el banco. Antes te muestro cómo queda hoy y lo confirmas.', 'Empezar sesión vacía')}
    </div>
    ${cuentaNuevaHtml()}
  </div>`;
  $('eleccion-plan')?.addEventListener('click', elegirPlan);
  $('eleccion-cuestionario')?.addEventListener('click', () => { E.eleccionInicio = hoy(); guardar(); ir('cuestionario'); });
  $('eleccion-vacia').onclick = ev => entrenarSinPlan(ir, ev.currentTarget);
  entrarEnOrden(document.querySelectorAll('#vista-eleccion .opcion-inicio'));
  enlazarCuentaNueva(ir);
}
