// La nota de un ejercicio, enviada al coach en el momento (app/hoy.js): el botón Enviar la manda por la misma cola del
// chat y la respuesta se muestra bajo la nota, sin salir de la sesión. Sin señal o sin cuenta queda en la cola del
// chat ("por enviar") y sale sola cuando se puede.

const n = x => String(Math.round(Number(x) * 100) / 100).replace('.', ',');
export const PARA_LA_TABLA = 'Para la tabla:';

/**
 * El peso que el coach dejó para la tabla en su respuesta a una nota ("Para la tabla: 34,5 kg × 8"), o null. La app lo
 * pone como ajuste en vivo del ejercicio (nucleo/sesion-viva.js: tipo ajustar), con el antes, el después y Rechazar.
 * Si el coach dice el peso en la línea pero no lo pone ahí, no se adivina desde el texto libre.
 */
export function pesoParaTabla(texto) {
  const lineas = String(texto || '').split('\n').map(l => l.replace(/[*_`]/g, '').trim()).filter(Boolean);
  for (const l of lineas.reverse()) {
    const m = l.match(/^para la tabla:\s*(\d+(?:[.,]\d+)?)\s*kg(?:\s*(?:×|x|por)\s*(\d+)(?:\s*(?:a|-|–)\s*(\d+))?)?/i);
    if (!m) continue;
    const kg = Number(m[1].replace(',', '.'));
    if (!(kg > 0) || kg > 500) return null;
    const reps = m[2] ? Number(m[2]) : null;
    return { kg, reps: reps > 0 && reps <= 100 ? reps : null };
  }
  return null;
}

/**
 * Lo que se ve en el chat (texto) y lo que recibe la IA (paraIA): la nota con lo que pide el plan y lo hecho hoy en
 * ese ejercicio, para que responda sobre esta sesión y no en general.
 * @param e      ejercicio del plan {series, reps_min, reps_max, rir, carga_kg, unidad}
 * @param hechas filas hechas hoy [{kg, reps, rir, tipo}]
 * @param tabla  lo que la tabla muestra en gris {kg, reps?, origen?}: el coach parte de ahí y no de un peso vacío del
 *               plan. Antes recibía solo el del plan (vacío en 115 de 192 ejercicios del bloque de Francisco) y calculaba
 *               el suyo con datos viejos: el 25 de noviembre de 2026 pidió 40 kg en un press que salió con 34,5.
 */
export function mensajeNotaEjercicio({ nombre, foco, nota, e = {}, hechas = [], tabla = null, brazos = null }) {
  const limpia = String(nota || '').trim().replace(/\s+/g, ' ').slice(0, 500);
  if (!limpia) return null;
  const unidad = e.unidad === 'seg' ? ' s' : e.unidad === 'm' ? ' m' : '';
  const pide = e.series ? `${e.series} × ${e.reps_min}${e.reps_max !== e.reps_min ? ` a ${e.reps_max}` : ''}${unidad}${e.rir != null ? `, ${e.rir} en reserva` : ''}${e.carga_kg != null ? `, ${n(e.carga_kg)} kg` : ''}` : null;
  const hecho = hechas.filter(x => x && (x.reps != null || x.kg != null)).map(x => `${x.kg != null ? `${n(x.kg)} kg × ` : ''}${x.reps ?? '?'}${x.rir != null ? ` (${n(x.rir)} en reserva)` : ''}${x.tipo && x.tipo !== 'normal' ? ` [${x.tipo}]` : ''}`);
  return {
    texto: `${nombre}: ${limpia}`,
    paraIA: [`Estoy entrenando ahora${foco ? ` (${foco})` : ''} y todavía no termino la sesión. Nota en ${nombre}: "${limpia}".`,
      pide ? `El plan pide ${pide}.` : '',
      hecho.length ? `Hoy llevo en este ejercicio: ${hecho.join('; ')}.` : 'Todavía no hago ninguna serie de este ejercicio hoy.',
      tabla?.kg > 0 ? `La tabla de la app me muestra en gris ${n(tabla.kg)} kg${tabla.reps ? ` × ${tabla.reps}` : ''}${tabla.origen ? ` (${tabla.origen})` : ''}.` : 'La tabla de la app no tiene peso para este ejercicio.',
      brazos ? `Los kilos de este ejercicio son el total de los dos brazos${brazos === 'uno' ? '. Hoy lo hago con un brazo por vez y la app me muestra la mitad: si me hablas de peso, dime cuánto es por brazo, pero en la línea para la tabla pon el total' : brazos === 'mano' ? '. Trabajo con las dos manos a la vez y la app me muestra lo de cada mano: si me hablas de peso, dime cuánto es por mano, pero en la línea para la tabla pon el total' : ''}.` : '',
      'Respóndeme ahora, en dos o tres frases, para leer entre series: qué hago con lo que queda de este ejercicio.',
      `Si hablas de peso, usa mis series recientes y no pesos de máquina o polea de hace más de dos meses sin bajarlos al menos un 20%. Si cambias o confirmas el peso de trabajo, termina con una línea exacta "${PARA_LA_TABLA} <kg> kg × <repeticiones>" (un solo peso y un solo número de repeticiones, no un rango): la app la copia a la tabla.`].filter(Boolean).join(' '),
  };
}

/**
 * En qué va la nota enviada de un ejercicio en una fecha, mirando el chat: la última enviada manda.
 * indice es la respuesta del coach en el chat; seguimiento, la última respuesta a un botón tocado bajo esa nota
 * (lo que agrega decidir con deNota), para mostrar su vista previa y sus botones ahí mismo.
 * @returns {{estado: 'sin' | 'cola' | 'pensando' | 'respondida', texto?: string, conPropuesta?: boolean, nota?: string,
 *   indice?: number, seguimiento?: number}}
 */
export function respuestaDeNota(chat = [], { fecha, id }) {
  let i = -1;
  chat.forEach((m, k) => { if (m.rol === 'persona' && m.notaEj?.fecha === fecha && m.notaEj?.id === id) i = k; });
  if (i < 0) return { estado: 'sin' };
  const persona = chat[i], nota = persona.notaEj.nota;
  if (persona.porEnviar) return { estado: 'cola', nota };
  const r = chat[i + 1];
  if (!r || r.rol !== 'coach') return { estado: 'pensando', nota };
  if (r.pendiente) return { estado: 'pensando', nota };
  let seguimiento = -1;
  for (let k = i + 2; k < chat.length; k++) if (chat[k].rol === 'coach' && chat[k].deNota?.fecha === fecha && chat[k].deNota?.id === id) seguimiento = k;
  return { estado: 'respondida', nota, texto: r.texto || '', conPropuesta: Boolean(r.propuesta || r.opciones?.length), indice: i + 1,
    ...(seguimiento > 0 ? { seguimiento } : {}) };
}

/**
 * Bajo qué ejercicio se ve una nota enviada: el suyo y, si un ajuste en vivo lo puso en lugar de otro
 * (nucleo/sesion-viva.js: "la máquina está ocupada" lo reemplaza), también el que reemplazó. Sin esto, la nota enviada y
 * la respuesta del coach desaparecían de la sesión justo cuando la nota provocaba el cambio. El texto de la nota no se
 * mueve: en el ejercicio nuevo, "ocupada" volvería a reemplazarlo.
 * @param vivaHecho los ajustes en vivo aceptados de la fecha, por su id (`nota-ocupada:<ejercicio de antes>:<firma>`)
 */
export function idsConNota(id, vivaHecho = {}) {
  const desde = Object.entries(vivaHecho || {})
    .filter(([, h]) => h?.tipo === 'reemplazar' && h.ejercicio_id === id)
    .map(([clave]) => clave.split(':')[1]).filter(x => x && x !== id);
  return [id, ...desde];
}
