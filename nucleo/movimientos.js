// Ejercicios que son el mismo movimiento: cambian solo en hacerlo a un brazo o a dos, sentado o de pie, o con la polea
// un poco más arriba o más abajo. En un mismo día no van dos de la misma familia: es repetir el ejercicio, y si la
// persona hace solo uno se queda con menos series de las planeadas. Pedido de Francisco, 26 de noviembre de 2026, con
// "Elevaciones laterales en polea" y "Elevación lateral a un brazo en polea" el mismo día: "ambas son la misma".
// Dos ejercicios distintos para el mismo músculo (aperturas en máquina y cruce de poleas, curl con barra y predicador)
// no son una familia: trabajan distinto y pueden ir juntos.

export const FAMILIAS = Object.freeze([
  ['elevaciones_laterales_polea', 'elevacion_lateral_un_brazo'],
  ['elevaciones_laterales', 'elevaciones_laterales_sentado'],
  ['cruce_poleas', 'cruce_poleas_bajo'],
  ['triceps_polea', 'triceps_polea_unilateral', 'triceps_cuerda'],
  ['triceps_sobre_cabeza', 'triceps_sobre_cabeza_unilateral'],
  ['triceps_mancuerna', 'triceps_mancuerna_unilateral'],
  ['curl_predicador_barra', 'curl_predicador_ez', 'curl_predicador_mancuerna', 'curl_predicador_maquina', 'curl_predicador_maquina_unilateral'],
  ['curl_femoral_acostado', 'curl_femoral_sentado', 'curl_femoral_unilateral', 'curl_femoral_rodillas'],
  ['jalon_polea', 'jalon_maquina', 'jalon_un_brazo', 'jalon_isolateral', 'jalon_ancho_isolateral', 'jalon_neutro', 'jalon_supino'],
  ['press_hombro_maquina', 'press_hombro_isolateral'],
  ['remo_polea', 'remo_polea_un_brazo', 'remo_polea_ancho', 'remo_polea_v'],
  ['prensa', 'prensa_horizontal', 'prensa_unilateral'],
  ['sentadilla_hack', 'sentadilla_hack_pies_juntos', 'power_squat_maquina', 'sentadilla_pendulo'],
  ['extension_cuadriceps', 'extension_cuadriceps_unilateral', 'extension_cuadriceps_reclinado'],
  ['aperturas_maquina', 'aperturas_isolateral'],
  ['press_pecho_maquina', 'press_pecho_isolateral', 'press_ancho_isolateral'],
  ['pullover_polea', 'pullover_maquina'],
  ['encogimientos', 'encogimientos_barra', 'encogimientos_maquina'],
  ['hip_thrust_maquina', 'hip_thrust_de_pie_maquina'],
  ['zancadas_mancuernas', 'zancadas_atras_mancuernas', 'zancadas_atras_smith', 'zancadas_caminando', 'zancadas_palancas'],
  ['press_banca_smith', 'press_banca_barra'],
  ['press_inclinado_smith', 'press_inclinado_barra'],
  ['dominadas_escapulares', 'dominadas_escapulares_asistidas', 'jalon_escapular'],
  ['triceps_maquina', 'triceps_isolateral_maquina'],
  ['curl_polea', 'curl_polea_un_brazo'],
  ['remo_landmine', 'remo_t', 'remo_t_maquina'],
  ['crunch', 'crunch_lastre'],
  ['elevacion_rodillas_paralelas', 'elevacion_piernas_paralelas'],
  ['elevacion_rodillas_suelo', 'elevacion_piernas_suelo'],
  ['plancha', 'plancha_rodillas'],
  ['plancha_lateral', 'plancha_lateral_elevacion'],
]);

const FAMILIA = new Map(FAMILIAS.flatMap((f, i) => f.map(id => [id, i])));

/** La familia de un ejercicio (su propio id si no tiene). */
export const familiaDe = id => (FAMILIA.has(id) ? `familia:${FAMILIA.get(id)}` : id);

/** ¿Son el mismo movimiento? El mismo ejercicio también cuenta. */
export const mismoMovimiento = (a, b) => Boolean(a && b) && familiaDe(a) === familiaDe(b);

/**
 * Los repetidos de un día, en orden: para cada uno, cuál queda (el primero, o el que ya se empezó) y cuál sobra.
 * @param ejercicios  los del día, en orden ({ejercicio_id, series})
 * @param empezado    (ejercicio_id) => true si ya tiene series hechas hoy
 * @returns {{queda, sobra}[]} con los ejercicios del día (no copias)
 */
export function repetidosDelDia(ejercicios = [], empezado = () => false) {
  const vistos = new Map(), pares = [];
  for (const e of ejercicios) {
    const f = familiaDe(e.ejercicio_id), otro = vistos.get(f);
    if (!otro) { vistos.set(f, e); continue; }
    // Queda el que ya tiene series hechas; si ninguno o los dos, el primero.
    const [queda, sobra] = empezado(e.ejercicio_id) && !empezado(otro.ejercicio_id) ? [e, otro] : [otro, e];
    pares.push({ queda, sobra });
    vistos.set(f, queda);
  }
  return pares;
}
