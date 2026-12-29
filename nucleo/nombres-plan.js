// El nombre de cada ejercicio dentro del plan. La cuenta guarda solo el id: al leer el plan, el servidor le pone el nombre
// (supabase/functions/_compartido/datos.ts: planActivo) y el teléfono no lo hacía. Por eso, en Ajustar hoy, "Una máquina
// está ocupada" mostraba opciones en blanco y sacar una zona decía "Saldrían de hoy , , ,"; y Anotar un día pasado
// mostraba tarjetas sin título (22 de diciembre de 2026). El chat no fallaba: responde con el plan del servidor.

/** Le pone el nombre del catálogo a cada ejercicio del plan que no lo trae. Cambia y devuelve el mismo plan. */
export function ponerNombres(plan, indice) {
  for (const d of plan?.dias || []) for (const e of d?.ejercicios || []) {
    const nombre = !e.nombre && indice?.porId?.get(e.ejercicio_id)?.nombre;
    if (nombre) e.nombre = nombre;
  }
  return plan;
}

/** Pone en el plan el nombre con que la persona ve hoy cada ejercicio (nucleo/nombres-elegidos.js). Cambia el mismo plan. */
export function renombrarPlan(plan, indice) {
  for (const d of plan?.dias || []) for (const x of [d, d?.planificado]) for (const e of x?.ejercicios || []) {
    const nombre = indice?.porId?.get(e.ejercicio_id)?.nombre;
    if (nombre && e.nombre !== nombre) e.nombre = nombre;
  }
  return plan;
}

/**
 * El plan como texto, para saber si cambió mientras se sincronizaba. Sin el nombre de los ejercicios: ese es solo lo que
 * se ve, y elegir otro no puede hacer pasar el plan por editado ni dejar sin bajar el de la cuenta.
 */
export const textoPlan = plan => JSON.stringify(plan, function (k, v) { return k === 'nombre' && this.ejercicio_id ? undefined : v; });
