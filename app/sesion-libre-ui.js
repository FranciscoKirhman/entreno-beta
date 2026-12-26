import { E, ctxNucleo, avisar } from './comun.js';
import { prepararSesionVacia } from '../nucleo/sesion-vacia.js';
import { agregarVarios } from './editar-sesion-ui.js';
import { marcarCambioDeHoy } from './cambios-ui.js';
import * as nube from './nube.js';
import { sesionDe } from '../nucleo/agenda.js';
import { abrirAparte } from '../nucleo/dia-aparte.js';

// Sesión vacía (alternativas 27 y 29 de las selecciones, 18 de diciembre de 2026): abre el banco directo, con el título
// Sesión libre. Elegir con qué empiezas y tocar "Empezar con N ejercicios" es el sí; Cancelar deja todo como estaba. Antes
// había una hoja con un párrafo largo y "Confirmar y empezar vacía" antes de poder elegir nada. Después de empezar queda
// Deshacer en la sesión hasta el próximo cambio, sin reloj (lineamientos L7 y L15).
const contexto = () => ({ ...ctxNucleo(), registro: E.registro, sesiones: E.sesiones, cardioHecho: E.cardioHecho });
const sinGuiones = t => t.replace(/[–—]/g, ' a ');

/** El plan de hoy como Sesión libre, sin aplicarlo: el banco lo usa para mostrar y validar lo que eliges. */
export const sesionLibrePrevia = () => prepararSesionVacia(contexto());

let alEmpezar = null, cuenta = null;
/** Abre el banco en modo Sesión libre. vuelve: la pantalla a la que vuelve Cancelar. */
export function proponerSesionVacia({ alCambiar, ir, vuelve = 'entrenar' }) {
  const r = sesionLibrePrevia();
  if (r.error) return avisar(sinGuiones(r.error));
  alEmpezar = alCambiar; cuenta = { estado: E, usuario: nube.usuarioId() };
  ir('banco', { desde: 'libre', despues: null, vuelve });
}

/**
 * Lo elegido en el banco: se abre una sesión aparte con esos ejercicios. Lo que tocaba hoy queda guardado debajo y vuelve al
 * dejarla o al terminarla; en la cuenta no cambia (nucleo/dia-aparte.js, 26 de diciembre de 2026). Las series ya hechas hoy
 * y sin guardar se suman a la sesión libre, como antes.
 */
export async function empezarSesionLibre(ids) {
  if (cuenta && (E !== cuenta.estado || nube.usuarioId() !== cuenta.usuario)) { avisar('La cuenta cambió. Vuelve a elegir tus ejercicios.'); return false; }
  const r = sesionLibrePrevia();
  if (r.error) { avisar(sinGuiones(r.error)); return false; }
  const f = contexto().hoy;
  const copiaAntes = E.cambiosPlan?.[0], planAntes = E.plan;
  const { junta, deshacer } = abrirAparte(E, r.plan, f);
  if (junta) conservarHechas(E, f, r.conservar);
  const agregados = await agregarVarios(ids, { planBase: r.plan, mensaje: nombres => `Sesión libre con ${nombres}.` });
  if (!agregados || E.plan === planAntes) { deshacer(); return false; }
  if (r.avisos?.length) avisar(r.avisos.map(x => x.texto).join(' '));
  // Con una sesión del plan debajo, el botón "Volver a…" hace de Deshacer (app/hoy.js: volverHtml).
  const copia = E.cambiosPlan?.[0];
  if (copia && copia !== copiaAntes && !sesionDe(E.plan, f)?.planificado) marcarCambioDeHoy(copia, 'Hoy es una sesión libre.');
  const fn = alEmpezar; alEmpezar = cuenta = null;
  fn?.(agregados);
  return agregados;
}

/** Las series hechas hoy de la sesión que había pasan a la que se abre: al terminar quedan guardadas con ella. */
export function conservarHechas(estado, f, conservar) {
  Object.assign((estado.retirados ||= {})[f] ||= {}, conservar);
  for (const [id, entrada] of Object.entries(conservar)) {
    if (entrada.ejercicio.ejercicio_id !== id || estado.registro[f]?.[id]) continue;
    ((estado.registro[f] ||= {})[id]) = entrada.series.map(s => ({ hecho: true, tipo: s.tipo === 'efectiva' ? 'normal' : s.tipo, kg: s.carga_kg, reps: s.reps ?? s.distancia_m ?? s.duracion_seg, rir: s.rir, rpe: s.rpe }));
  }
}
