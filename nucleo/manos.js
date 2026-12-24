// Cuánto peso va en las manos. Al sumar los kilos levantados (peso por repeticiones) la app contaba una sola mano en los
// ejercicios que se cargan con las dos: con dos mancuernas de 20 anotadas "cada una", 10 repeticiones sumaban 200 kg y
// no 400. Francisco, 23 de diciembre de 2026: "muchos ejercicios que usan peso en 2 manos todavía se cuentan como una
// mano".
// Lo anotado no se toca: el peso guardado, los récords de peso, el máximo estimado y la progresión siguen con el número
// que la persona escribió. Solo cambia la suma de kilos, y se calcula al mirar, así que lo de antes y lo de ahora se
// comparan igual.
// Cada ejercicio con mancuernas, pesas rusas o poleas del catálogo está en una de estas listas. La prueba
// nucleo/manos.test.js falla si uno nuevo no está: hay que decidir cómo se cuenta antes de agregarlo.

/** Una mancuerna en cada mano, para los brazos: tienen "Dos brazos · Un brazo" cuando se anota el par. */
const PAR_BRAZOS = new Set([
  'press_banca_mancuernas', 'press_inclinado_mancuernas', 'aperturas_mancuernas', 'press_hombro_mancuernas',
  'press_hombro_sentado_mancuernas', 'press_hombro_de_pie_mancuernas', 'press_arnold', 'elevaciones_laterales',
  'elevaciones_laterales_sentado', 'elevaciones_frontales', 'remo_inclinado_mancuernas', 'encogimientos',
  'curl_mancuernas', 'curl_martillo', 'curl_inclinado', 'curl_muneca',
]);
/** Una mancuerna en cada mano, para las piernas o para caminar: cuentan las dos, sin elegir brazo. */
const PAR_PIERNAS = new Set([
  'sentadilla_mancuernas', 'peso_muerto_rumano_mancuernas', 'bulgara_mancuernas', 'step_up_mancuernas', 'zancada_cruzada',
  'zancadas_caminando', 'zancadas_mancuernas', 'zancadas_atras_mancuernas', 'caminata_granjero',
  // De peso corporal: si se les suma peso, la app pide "una mancuerna en cada mano" (nucleo/catalogo.js: COMO_LASTRE).
  'bulgara', 'step_up', 'zancadas_corporal',
]);
/** Una sola mancuerna o pesa rusa: con las dos manos (goblet, tríceps sobre la cabeza) o con una. No se duplica. */
const UNA_PESA = new Set([
  'sentadilla_goblet', 'triceps_mancuerna', 'triceps_mancuerna_unilateral', 'remo_mancuerna', 'curl_predicador_mancuerna',
  'vuelta_al_mundo', 'sentadilla_sumo_kb', 'swing_kettlebell',
]);
/** Dos poleas a la vez, una en cada mano: se anota la placa de un lado y se levantan las dos. */
const DOS_POLEAS = new Set(['cruce_poleas', 'cruce_poleas_bajo', 'elevaciones_laterales_polea', 'posterior_polea']);
/** Una sola polea, con una barra, una cuerda o un brazo: la placa ya es todo el peso. */
const UNA_POLEA = new Set([
  'pull_through_polea', 'patada_gluteo_polea', 'abduccion_polea', 'elevacion_lateral_un_brazo', 'face_pull', 'triceps_polea',
  'triceps_polea_unilateral', 'triceps_cuerda', 'triceps_sobre_cabeza', 'triceps_sobre_cabeza_unilateral', 'pullover_polea',
  'jalon_un_brazo', 'remo_maquina_cable', 'remo_polea', 'remo_polea_ancho', 'remo_polea_v', 'remo_polea_un_brazo', 'curl_polea',
  'curl_polea_un_brazo', 'curl_martillo_cuerda', 'curl_tras_espalda', 'curl_muneca_polea', 'crunch_polea', 'pallof',
  'giro_polea', 'lenador',
]);

// Banco ampliado (contenido/ejercicios-extra.json). Sus nombres dicen "con mancuernas" o "con mancuerna"; aquí van los
// que no lo dicen bien y los de dos poleas o dos pesas rusas.
/** Mancuernas en el suelo como apoyo, o una sola sobre la pierna: no son dos en las manos. */
const EXTRA_NO_PAR = new Set(['extra_1274', 'extra_0660', 'extra_0727', 'extra_1380', 'extra_1381']);
const EXTRA_DOS_PESAS = new Set(['extra_0526', 'extra_0527', 'extra_0528', 'extra_0529', 'extra_0530', 'extra_0553', 'extra_1345', 'extra_1438']);
const EXTRA_DOS_POLEAS = new Set(['extra_0153', 'extra_0154', 'extra_0155', 'extra_0158', 'extra_0170', 'extra_0171', 'extra_0179',
  'extra_0185', 'extra_0188', 'extra_0225', 'extra_0227', 'extra_0240', 'extra_1269', 'extra_1270']);
const esExtra = id => /^extra_/.test(id || '');

/**
 * Cómo se carga: 'par' (una mancuerna o pesa rusa en cada mano), 'poleas' (dos poleas a la vez), 'una' (una sola pieza o
 * una sola polea) o null si no es de mancuernas, pesas rusas ni poleas, o si nadie lo ha clasificado.
 */
export function cargaDeManos(ej) {
  if (!ej?.id) return null;
  if (PAR_BRAZOS.has(ej.id) || PAR_PIERNAS.has(ej.id) || EXTRA_DOS_PESAS.has(ej.id)) return 'par';
  if (DOS_POLEAS.has(ej.id) || EXTRA_DOS_POLEAS.has(ej.id)) return 'poleas';
  if (UNA_PESA.has(ej.id) || UNA_POLEA.has(ej.id)) return 'una';
  if (!esExtra(ej.id)) return null;
  const nombre = ej.nombre || '';
  if ((ej.equipamiento || []).includes('mancuernas')) return EXTRA_NO_PAR.has(ej.id) || /con mancuerna(?!s)|goblet|a un brazo|a una mano/i.test(nombre) ? 'una' : 'par';
  return (ej.equipamiento || []).some(q => q === 'kettlebells' || q === 'poleas') ? 'una' : null;
}

/** Con una mancuerna (o pesa rusa) en cada mano. */
export const conDosMancuernas = ej => cargaDeManos(ej) === 'par';
/** De esos, los que trabajan los brazos: se pueden hacer con los dos o con uno por vez. */
export const parDeBrazos = ej => PAR_BRAZOS.has(ej?.id);

/**
 * Por cuánto se multiplica el peso anotado para tener lo levantado con las dos manos.
 * @param mancuernas cómo anota la persona las de dos mancuernas (respuestas.mancuernas): 'mano' (cada una), 'par' (las dos
 *   juntas) o nada si todavía no lo dice. Sin saberlo no se duplica: quien ya anota el par quedaría con el doble.
 */
export function vecesPeso(ej, mancuernas = null) {
  const c = cargaDeManos(ej);
  return c === 'poleas' || (c === 'par' && mancuernas === 'mano') ? 2 : 1;
}
