// Orden de una sesión: las pesas primero, el core después y el cardio al final. Un ejercicio agregado (por la IA, el
// coach o "Ajustar tiempo") quedaba al final de la lista, después del core: el 5 de diciembre de 2026 una persona de la beta tenía
// plancha lateral antes de la hiperextensión de glúteo, y la aductora al final de todo ("el orden está raro").
// El resto del orden no se toca: es el que eligió el plan o la persona.

const RANGO = { core: 1, cardio: 2 };

/**
 * La misma lista con el core y el cardio movidos al final, sin cambiar el orden relativo de lo demás. Una superserie
 * que junta core con pesas se queda donde está su ejercicio de pesas. Sin catálogo, la lista queda igual.
 * @returns una lista nueva, con `orden` renumerado
 */
export function coreAlFinal(ejercicios = [], porId = null) {
  if (!porId) return ejercicios.map((e, i) => ({ ...e, orden: i }));
  const rango = e => {
    const r = RANGO[porId.get(e.ejercicio_id)?.tipo] || 0;
    if (!r || !e.superserie) return r;
    // En superserie, el rango del miembro de menor rango: la pareja va junta.
    return Math.min(...ejercicios.filter(x => x.superserie === e.superserie).map(x => RANGO[porId.get(x.ejercicio_id)?.tipo] || 0));
  };
  return ejercicios.map((e, i) => ({ e, i, r: rango(e) })).sort((a, b) => a.r - b.r || a.i - b.i).map(({ e }, i) => ({ ...e, orden: i }));
}

/** El core quedó antes de alguna pesa (para avisar en el validador). */
export const coreAntesDePesas = (ejercicios = [], porId) => {
  const ordenada = coreAlFinal(ejercicios, porId);
  return ordenada.some((e, i) => e.ejercicio_id !== ejercicios[i]?.ejercicio_id);
};
