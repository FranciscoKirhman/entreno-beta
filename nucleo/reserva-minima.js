// Hasta dónde se acerca al fallo cada ejercicio (8 de diciembre de 2026). Al cambiar un aislado que iba al fallo en la
// semana más dura, el que entraba heredaba ese 0: la extensión lumbar quedó "al fallo", con más peso que nunca y después
// del peso muerto rumano. La reserva es del ejercicio, no del lugar que ocupa en la sesión.

/** Extensión lumbar y lo que se le parece (hiperextensión, pull through): aislados que cargan la espalda baja. */
export const esLumbarAislado = ej => ej?.tipo === 'aislamiento' && Boolean(ej.carga_articular?.includes('lumbar'));

/** Lo mínimo que la app pide dejar en reserva: 2 en los aislados de espalda baja, 1 en compuestos y core, 0 en los demás. */
export const reservaMinima = ej => (esLumbarAislado(ej) ? 2 : ['compuesto', 'core'].includes(ej?.tipo) ? 1 : 0);

/** La reserva de un ejercicio que entra en el lugar de otro. Solo sube; sin reserva pedida, queda sin ella. */
export const reservaAlCambiar = (rir, ej) => (rir == null ? rir : Math.max(Number(rir), reservaMinima(ej)));

const CANSAN_LUMBAR = new Set(['bisagra', 'sentadilla', 'tiron_horizontal', 'extension_cadera']);
/** Si `otro` deja cansada la espalda baja para `ej`: peso muerto, sentadilla o remo con el torso inclinado antes de una
 *  extensión lumbar. En el catálogo no comparten músculo principal, así que la fatiga no los contaba. */
export const cansaLumbarDe = (ej, otro) => Boolean(ej?.musculos_primarios?.includes('erectores') && CANSAN_LUMBAR.has(otro?.patron) && otro.carga_articular?.includes('lumbar'));
