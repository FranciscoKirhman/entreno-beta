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
