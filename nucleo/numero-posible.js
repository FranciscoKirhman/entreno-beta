// Números del cuestionario que no pueden ser (22 de diciembre de 2026): una estatura de -170 o un peso de 0 entraban sin
// aviso y ensuciaban los cálculos. Los rangos de contenido/cuestionario.json son lo habitual, no un límite: una persona
// puede quedar fuera, así que solo se frena lo que está muy lejos (regla 12 de AGENTS.md).
/**
 * @param p pregunta del cuestionario, con min, max y unidad si los tiene
 * @param v número leído (null: vacío, siempre se puede dejar en blanco)
 * @returns texto que explica qué escribir, o null si se acepta
 */
export function numeroImposible(p, v) {
  if (v == null || p?.min == null || p?.max == null) return null;
  if (p.unidad === 'cm' && v > 0 && v < 3) return `Escríbela en centímetros: ${Math.round(v * 100)}.`;
  if (v > 0 && v >= p.min / 3 && v <= p.max * 2) return null;
  return `Ese número no parece correcto. Lo habitual es entre ${p.min} y ${p.max} ${p.unidad || ''}`.trim() + '.';
}
