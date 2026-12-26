// Ilustraciones decorativas: acompañan el texto sin tapar los datos ni las acciones.
import { E, esc, fechaCorta, hoy } from './comun.js';
import { imagenAsistente } from './cuestionario.js';
import { hayImagen } from './imagenes.js';

/** El plan recién armado que todavía no parte: decir "Hoy descansas" confundía a quien recién llega (22 de diciembre). */
export const planPorPartir = () => Boolean(E.plan?.inicio > hoy() && !E.plan.dias?.some(d => d.fecha < E.plan.inicio) && !(E.sesiones || []).length);

/** "lunes 28": como se dice, sin el mes. */
const diaDicho = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', timeZone: 'UTC' }).replace(',', '');

export function descansoHtml(proxima, { compacta = false } = {}) {
  const parte = proxima && planPorPartir();
  // En Entrenar, como Hevy: una línea, así el inicio rápido y las rutinas se ven de inmediato.
  if (compacta) return `<section class="tarjeta descanso-compacto">
    ${imagenAsistente('descanso', 'descanso-cara')}
    <div class="descanso-texto"><strong>${parte ? `Tu plan parte el ${esc(diaDicho(proxima.fecha))}` : 'Hoy descansas'}</strong>${proxima ? `<span class="pequeno suave">${parte ? 'Si quieres, haz hoy la primera sesión.' : `Próxima: ${esc(proxima.foco)}, ${esc(fechaCorta(proxima.fecha))}`}</span>` : ''}</div>
    <button type="button" class="boton-chico" id="entrenar-igual">${parte ? 'Empezar hoy' : 'Entrenar igual'}</button>
  </section>`;
  return `<section class="tarjeta descanso-ilustrado">
    <div class="estado-ilustrado">
      <div class="estado-texto"><h3>${parte ? 'Todavía no parte tu plan' : 'Hoy descansas'}</h3><p class="suave">${parte ? 'Si quieres, haz hoy la primera sesión.' : 'Un espacio para recuperar energía.'}</p></div>
      ${imagenAsistente('descanso', 'estado-personaje')}
    </div>
    ${proxima ? `<p class="pequeno suave proxima-sesion">La próxima es <strong>${esc(proxima.foco)}</strong>, el ${esc(fechaCorta(proxima.fecha))}.</p>` : ''}
    <button type="button" class="boton" id="entrenar-igual">Quiero entrenar hoy igual</button>
  </section>`;
}

export function sesionCompletaHtml({ guardada = false } = {}) {
  return `<div class="estado-ilustrado sesion-completa" role="status">
    <div class="estado-texto"><h3>¡Series completas!</h3><p class="pequeno suave">${guardada ? 'Si hiciste ajustes, puedes guardar la sesión de nuevo.' : 'Toca Terminar sesión para guardar tu entrenamiento.'}</p></div>
    ${imagenAsistente('celebra', 'estado-personaje')}
  </div>`;
}

export function descargaHtml({ titulo = 'Semana de descarga', texto = '' } = {}) {
  return `<div class="estado-ilustrado descarga-ilustrada">
    <div class="estado-texto"><h3>${esc(titulo)}</h3>${texto ? `<p class="pequeno suave">${esc(texto)}</p>` : ''}</div>
    ${imagenAsistente('descanso', 'estado-personaje')}
  </div>`;
}

/** El aviso de conexión conserva el texto que explica qué se guarda, con la pose del asistente elegido. */
export const sinSenalHtml = texto => `${imagenAsistente('sin_senal', 'modo-personaje')}<span>${esc(texto)}</span>`;

export function bienvenidaProgreso() {
  return `<section class="tarjeta estado-ilustrado progreso-ilustrado">
    <div class="estado-texto"><h3>Cómo te ha ido hasta ahora</h3><p class="pequeno suave">Tu semana, tus sesiones y lo que vas registrando.</p></div>
    ${imagenAsistente('progreso', 'estado-personaje')}
  </section>`;
}

export function historialVacio() {
  const src = 'img/pantallas/sin_historial.webp';
  return `<div class="historial-vacio">${hayImagen(src) ? `<img src="${src}" alt="" width="144" height="144" loading="lazy" decoding="async">` : ''}
    <p class="pequeno suave">Todavía no hay sesiones. Marca tus series en la pestaña Hoy, o importa tu historial de Hevy en Perfil.</p>
  </div>`;
}
