// El año en palabras: lo que se muestra cuando el teléfono no puede con las animaciones o no alcanzan a bajar. Son las
// mismas cifras de nucleo/wrapped.js, sin inventar ni sumar nada.
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const miles = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** @returns pares [cifra, qué es], en el orden de las historias; lo que no hay no sale */
export function enTexto(w) {
  if (!w) return [];
  const filas = [[miles(w.sesiones), 'entrenamientos'], [miles(w.kg), 'kilos levantados'], [miles(w.meses[w.mejorMes]), `entrenamientos en ${MESES[w.mejorMes]}, tu mes más lleno`]];
  if (w.semanas > 1) filas.push([miles(w.semanas), 'semanas entrenando']);
  if (w.horas > 1) filas.push([miles(w.horas), 'horas en total']);
  if (w.dominadas) filas.push([miles(w.dominadas), w.conAyuda ? 'dominadas, contando las que llevan ayuda' : 'dominadas en el año']);
  if (w.pisos) filas.push([miles(w.pisos), 'pisos de escaladora']);
  if (w.coleccion) filas.push([miles(w.coleccion.lista.length), 'ejercicios distintos']);
  if (w.juntos) filas.push([miles(w.juntos.n), 'entrenamientos juntos']);
  return filas;
}
