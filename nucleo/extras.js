// Banco ampliado (contenido/ejercicios-extra.json): dos arreglos.
// 1. Los que pasaron al catálogo revisado (6 de diciembre de 2026). No salen dos veces al buscar, y lo que ya se anotó
//    con el del banco ampliado queda en el revisado (nucleo/corregir-historial.js).
// 2. Los que se hacen con la ayuda de una máquina: el peso anotado es la ayuda, no lo levantado.
const REVISADOS = [
  ['extra_0042', 'sentadilla_frontal_barra', 'Sentadilla frontal con barra'],
  ['extra_0741', 'sentadilla_hack_pies_juntos', 'Sentadilla hack de pies juntos'],
  ['extra_0336', 'zancadas_mancuernas', 'Zancada con mancuernas'],
  ['extra_0381', 'zancadas_atras_mancuernas', 'Zancada atrás con mancuernas'],
  ['extra_0117', 'peso_muerto_sumo_barra', 'Peso muerto sumo con barra'],
  ['extra_0196', 'pull_through_polea', 'Tirón entre las piernas con cuerda en polea'],
  ['extra_0594', 'pantorrilla_sentado', 'Elevación de pantorrilla sentado en máquina'],
  ['extra_0748', 'press_banca_smith', 'Press de banca en Smith'],
  ['extra_0757', 'press_inclinado_smith', 'Press de banca inclinado en Smith'],
  ['extra_0019', 'fondos_triceps_asistidos', 'Fondo de tríceps asistido de rodillas'],
  ['extra_1755', 'fondos_triceps_lastre', 'Fondos de tríceps con lastre'],
  ['extra_0030', 'press_banca_cerrado', 'Press de banca agarre cerrado con barra'],
  ['extra_0584', 'elevaciones_laterales_maquina', 'Elevación lateral en máquina'],
  ['extra_0245', 'jalon_supino', 'Jalón supino en polea'],
  ['extra_0238', 'pullover_polea', 'Jalón con brazos rectos en polea'],
  ['extra_0651', 'dominadas_neutras', 'Dominada agarre neutro'],
  ['extra_0015', 'dominadas_neutras_asistidas', 'Dominada paralela de agarre cerrado asistida'],
  ['extra_0293', 'remo_inclinado_mancuernas', 'Remo inclinado con mancuernas'],
  ['extra_0095', 'encogimientos_barra', 'Encogimiento de hombros con barra'],
  ['extra_0190', 'curl_polea_un_brazo', 'Curl a un brazo en polea'],
  ['extra_0165', 'curl_martillo_cuerda', 'Curl martillo con cuerda en polea'],
  ['extra_0247', 'curl_muneca_polea', 'Curl de muñeca en polea'],
  ['extra_0080', 'curl_inverso_barra', 'Curl inverso con barra'],
  ['extra_0472', 'elevacion_piernas_colgado', 'Elevación de piernas colgado'],
  ['extra_2285', 'pullover_maquina', 'Pullover en máquina'],
  ['extra_1451', 'fondos_maquina', 'Fondos sentado en máquina'],
  ['extra_0604', 'encogimientos_maquina', 'Encogimiento de hombros en máquina'],
  ['extra_0582', 'curl_femoral_rodillas', 'Curl femoral de rodillas en máquina'],
  ['extra_0606', 'remo_t_maquina', 'Remo en T en máquina'],
  ['extra_0578', 'peso_muerto_palancas', 'Peso muerto en máquina'],
];
/** id del banco ampliado → id del catálogo revisado. */
export const EXTRA_A_CATALOGO = Object.freeze(Object.fromEntries(REVISADOS.map(([extra, id]) => [extra, id])));
/** En la cuenta, lo del banco ampliado se guarda solo con su nombre: con esto recupera el id del revisado. */
export const REVISADOS_POR_NOMBRE = Object.freeze(REVISADOS.map(([, id, nombre]) => ({ id, nombre })));

/** Dominadas y fondos del banco ampliado con ayuda de una máquina. */
export const EXTRA_ASISTIDOS = new Set(['extra_0009', 'extra_0015', 'extra_0017', 'extra_0019', 'extra_0572', 'extra_1431', 'extra_1432', 'extra_2364']);
