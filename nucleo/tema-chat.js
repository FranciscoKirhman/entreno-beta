// De qué ejercicio habla cada mensaje con el coach, y qué parte de la conversación va a la IA según el tema
// (pedido el 15 de diciembre de 2026: "cada ejercicio ve solo lo suyo"). Un mensaje sobre un ejercicio lleva
// ejercicio_ids; la IA recibe los mensajes de ese ejercicio y no los de otros. Uno general recibe los generales.
import { ejerciciosMencionados } from './ejercicios-mencionados.js';

// Una pregunta que sigue la charla ("¿y si le bajo el peso?") hereda el ejercicio de la anterior si fue hace poco.
export const HEREDA_MS = 30 * 60e3;
// Como mucho dos ejercicios por mensaje: con más, el contexto de cada uno se diluye.
export const MAX_TEMAS = 2;
// Lo que va a la IA como conversación anterior: con tema, todos los de ese tema hasta este tope; sin tema, los últimos
// generales. El servidor acepta hasta 12 mensajes de 4.000 caracteres (nucleo/agente-chat.js, validarEntradaChat).
export const HISTORIAL_TEMA = 10;
export const HISTORIAL_GENERAL = 6;
const TOPE_CARACTERES = 9000;

const idsDe = m => (Array.isArray(m?.ejercicio_ids) ? m.ejercicio_ids : m?.notaEj?.ejercicioId ? [m.notaEj.ejercicioId] : []);
export { idsDe as temasDe };

/**
 * Los ejercicios de un mensaje nuevo.
 * @param texto           lo que se escribió
 * @param ejercicioActual el ejercicio desde el que se escribe (la hoja de un ejercicio de la sesión): manda, sin adivinar
 * @param anterior        el último mensaje de la persona en el chat ({t, ejercicio_ids})
 * @param quitado         la persona quitó el chip "Sobre: X": el mensaje es general
 * @param indice          el índice del catálogo, para los nombres completos que nombra el texto
 * @returns {string[]}
 */
export function etiquetarMensaje(texto, { ejercicioActual = null, anterior = null, indice = null, quitado = false, ahora = Date.now() } = {}) {
  if (quitado) return [];
  if (ejercicioActual) return [ejercicioActual];
  const nombrados = indice ? ejerciciosMencionados(texto, indice, { max: MAX_TEMAS }) : [];
  if (nombrados.length) return nombrados;
  const previos = idsDe(anterior);
  if (previos.length && anterior?.t && ahora - anterior.t >= 0 && ahora - anterior.t < HEREDA_MS) return previos.slice(0, MAX_TEMAS);
  return [];
}

const cruza = (a, b) => a.some(x => b.includes(x));
const util = m => m && !m.pendiente && !m.porEnviar && !m.sistema && typeof m.texto === 'string' && m.texto.trim();

/**
 * La conversación anterior que va a la IA según el tema. Con ejercicios, solo los mensajes que los nombran (nunca los
 * de otro ejercicio). Sin ejercicios, los últimos generales, sin los de ningún ejercicio. Los avisos de la app van como
 * aviso y no como dichos por el coach (ver historialParaIA en app/coach-ui.js).
 * @returns {{rol: 'persona'|'coach', texto: string}[]}
 */
export function historialParaTema(previos = [], ids = []) {
  const conTema = ids.length > 0;
  const elegidos = previos.filter(util).filter(m => (conTema ? cruza(idsDe(m), ids) : idsDe(m).length === 0))
    .slice(-(conTema ? HISTORIAL_TEMA : HISTORIAL_GENERAL));
  const salida = elegidos.map(m => (m.app ? { rol: 'persona', texto: `(Aviso de la app, no lo escribió nadie) ${m.texto}`.slice(0, 4000) } : { rol: m.rol === 'coach' ? 'coach' : 'persona', texto: m.texto.slice(0, 4000) }));
  // Un tope total para que un tema largo no cueste más que una pregunta general: se quitan los más antiguos.
  let total = salida.reduce((n, m) => n + m.texto.length, 0);
  while (salida.length > 2 && total > TOPE_CARACTERES) total -= salida.shift().texto.length;
  return salida;
}

/**
 * La conversación de un ejercicio en una sesión, para la hoja "Hablar con Cami": lo que se escribió desde ese
 * ejercicio (con o sin el chip), las respuestas del coach y lo elegido en sus botones (deNota). Índices de E.chat, en orden.
 * @param ids los ids con que se ve ese ejercicio en la sesión (nucleo/nota-al-coach.js: idsConNota)
 */
export function hiloDeEjercicio(chat = [], { fecha, ids = [] }) {
  const es = x => x && x.fecha === fecha && ids.includes(x.id);
  const fuera = new Set();
  chat.forEach((m, k) => {
    if (m?.rol === 'persona' && (es(m.notaEj) || es(m.desdeEj))) {
      fuera.add(k);
      if (chat[k + 1]?.rol === 'coach') fuera.add(k + 1);
    } else if (es(m?.deNota)) fuera.add(k);
  });
  return [...fuera].sort((a, b) => a - b);
}

/** En qué va la conversación de un ejercicio: lo último que pasó, para una línea bajo el ejercicio. */
export function estadoDelHilo(chat = [], hilo = []) {
  if (!hilo.length) return { estado: 'sin' };
  const ultimo = chat[hilo.at(-1)];
  if (ultimo?.rol === 'persona') return { estado: ultimo.porEnviar ? 'cola' : 'pensando', mensajes: hilo.length };
  if (ultimo?.pendiente) return { estado: 'pensando', mensajes: hilo.length };
  return { estado: 'respondida', texto: String(ultimo?.texto || ''), indice: hilo.at(-1), mensajes: hilo.length };
}
