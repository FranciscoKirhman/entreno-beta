// Lo obligatorio de cada paso del cuestionario y qué se le dice a quien toca Siguiente sin haberlo completado (antes el
// botón quedaba apagado sin decir nada). Los pasos que no están aquí se pueden saltar. `donde` es lo que falta, en la
// pantalla: hasta ahí se lleva a la persona.
const FALTA = {
  objetivo: [[r => !!r.objetivo_principal, 'Elige un objetivo para seguir.', '[data-set="objetivo_principal"]']],
  nivel: [[r => !!r.tiempo_entrenando, 'Elige hace cuánto entrenas para seguir.', '[data-set="tiempo_entrenando"]']],
  sobre_ti: [[r => r.mayor_18 === true, 'Para seguir, marca «Tengo 18 años o más».', '[data-check="mayor_18"]']],
  final: [
    [r => r.terminos === true, 'Para armar tu plan, marca los términos.', '[data-check="terminos"]'],
    [r => r.privacidad === true, 'Para armar tu plan, marca la privacidad.', '[data-check="privacidad"]'],
  ],
};

export const esObligatorio = paso => Boolean(FALTA[paso]);

/** Lo primero que falta en ese paso, o null si se puede seguir. */
export function queFalta(paso, r) {
  const x = (FALTA[paso] || []).find(([listo]) => !listo(r));
  return x ? { texto: x[1], donde: x[2] } : null;
}
