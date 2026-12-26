// Hojas de la app (app/hoja.js): la nota larga se acorta a su primera frase y un «?» muestra el resto.
/** Una nota larga queda en su primera frase y un «?» que muestra el resto (52, 18 de diciembre de 2026). Nunca se esconde
 *  un aviso («Ojo», «Aviso», «No se puede»): esa nota se muestra entera. */
export function notaEnUnaLinea(nota) {
  const t = String(nota || '');
  // Tampoco lo que hay que saber antes de elegir: qué pasa con las series hechas y la pregunta de hasta cuándo.
  if (t.length <= 110 || /\b(Ojo|Aviso|no se puede|No se puede)\b/.test(t) || /quedan guardadas|¿Solo hoy o toda la semana\?/.test(t)) return null;
  const i = t.indexOf('. ');
  if (i < 20 || i > 100) return null;
  return { primera: t.slice(0, i + 1), resto: t.slice(i + 2) };
}
