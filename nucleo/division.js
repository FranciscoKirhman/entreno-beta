// Cómo se reparte la semana de 3 días (8 de diciembre de 2026). Antes siempre era cuerpo completo: a una persona que venía
// de dos días de pierna y uno de torso, con glúteo como primera prioridad, el bloque nuevo le dejó un solo hip thrust.
// Aquí solo se decide el reparto; los ejercicios los elige nucleo/motor-plan.js.
import { familia, sumarDias } from './agenda.js';

const PIERNA = new Set(['gluteo', 'femoral', 'cuadriceps', 'aductor_abductor', 'pantorrilla']);
const TORSO = new Set(['pecho', 'espalda', 'hombro', 'biceps', 'triceps']);

export const SEMANA_PIERNA = ['pierna_gluteo', 'torso_unico', 'pierna_cuadriceps'];
export const SEMANA_TORSO = ['torso_a', 'pierna_unica', 'torso_b'];

/**
 * El reparto que la persona ya hacía: mira las sesiones de una semana normal del plan.
 * @returns 'pierna' (más días de pierna), 'torso' (más días de torso) o null (cuerpo completo, mezclado o sin plan)
 */
export function divisionDe(plan, indice) {
  const normales = (plan?.dias || []).filter(d => d.semana >= 1 && d.semana !== plan.semana_descarga && d.ejercicios?.length);
  const semanas = [...new Set(normales.map(d => d.semana))].map(w => normales.filter(d => d.semana === w));
  // La última semana normal con al menos 3 sesiones; las que quedaron a medias no dicen cómo se reparte.
  const dias = semanas.filter(x => x.length >= 3).at(-1);
  if (!dias) return null;
  const lado = d => {
    // El nombre de la sesión ya lo dice en los planes de la app y en casi todos los hechos a mano.
    const f = familia(d.plantilla);
    if (f === 'pierna' || f === 'torso') return f;
    if (f === 'empuje' || f === 'tiron') return 'torso';
    if (f === 'cuerpo') return 'mixto';
    return ladoDeEjercicios(d.ejercicios, indice);
  };
  const lados = dias.map(lado).filter(Boolean), n = x => lados.filter(y => y === x).length;
  if (n('mixto') || !n('pierna') || !n('torso')) return null;
  return n('pierna') >= n('torso') ? 'pierna' : 'torso';
}

/** Pierna, torso o mixto según los músculos principales de unos ejercicios ([{ejercicio_id, series}]); null si no hay. */
function ladoDeEjercicios(ejercicios, indice) {
  let pierna = 0, torso = 0;
  for (const e of ejercicios || []) {
    const m = indice.porId.get(e.ejercicio_id)?.musculos_primarios || [], n = Number(e.series) || 0;
    if (m.some(x => PIERNA.has(x))) pierna += n; else if (m.some(x => TORSO.has(x))) torso += n;
  }
  const total = pierna + torso;
  return !total ? null : pierna / total >= 0.65 ? 'pierna' : torso / total >= 0.65 ? 'torso' : 'mixto';
}

/**
 * El reparto según lo que de verdad entrenó en las últimas 4 semanas (el historial que recibe el motor: una fila por
 * serie, con su fecha). Sirve cuando el plan anterior ya salió revuelto: una persona que venía de dos días de pierna y
 * uno de tren superior recibió cuerpo completo al rehacer el plan, y al rehacerlo de nuevo seguía igual (Francisco, 11
 * de diciembre de 2026: "debería tomar en cuenta el plan anterior"). Unas pocas sesiones mezcladas no lo cambian.
 * @returns 'pierna', 'torso' o null
 */
export function divisionDeHistorial(historial, indice, hoy, prioridades = []) {
  if (!historial?.length || !hoy) return null;
  const desde = sumarDias(hoy, -28), porFecha = new Map();
  for (const x of historial) if (x.fecha >= desde && x.fecha <= hoy && x.ejercicio_id) porFecha.set(x.fecha, [...(porFecha.get(x.fecha) || []), { ejercicio_id: x.ejercicio_id, series: 1 }]);
  // Una sesión de verdad tiene al menos 3 ejercicios distintos: uno o dos sueltos no dicen cómo se reparte la semana.
  const sesiones = [...porFecha.values()].filter(xs => new Set(xs.map(x => x.ejercicio_id)).size >= 3);
  const lados = sesiones.map(xs => ladoDeEjercicios(xs, indice)).filter(Boolean), n = x => lados.filter(y => y === x).length;
  const pierna = n('pierna'), torso = n('torso');
  if (!pierna || !torso || pierna + torso < 3 || n('mixto') * 2 > pierna + torso) return null;
  if (pierna !== torso) return pierna > torso ? 'pierna' : 'torso';
  // Parejo (dos y dos): deciden las prioridades.
  const pp = prioridades.filter(m => PIERNA.has(m)).length, pt = prioridades.filter(m => TORSO.has(m)).length;
  return pt > pp ? 'torso' : 'pierna';
}

/** Las semanas normales de un plan (sin la de descarga ni la semana 0), cada una con sus sesiones por fecha. */
function semanasNormales(plan) {
  const normales = (plan?.dias || []).filter(d => d.semana >= 1 && d.semana !== plan.semana_descarga && d.ejercicios?.length && !String(d.plantilla || '').startsWith('extra_')); // el día extra no es del reparto
  return [...new Set(normales.map(d => d.semana))].map(w => normales.filter(d => d.semana === w).sort((a, b) => (a.fecha < b.fecha ? -1 : 1)));
}

/** La semana que dice cómo se repartía el plan: la última semana normal con más sesiones; null si no hay. */
export function semanaDeReferencia(plan) {
  const semanas = semanasNormales(plan), max = Math.max(0, ...semanas.map(x => x.length));
  return max ? semanas.filter(x => x.length === max).at(-1) : null;
}

/**
 * Las sesiones de una semana normal del plan anterior, en su orden: el reparto exacto que la persona hacía. Solo si
 * todas sus plantillas existen, no se repiten y son tantas como los días de ahora. Cuerpo completo también se mantiene
 * (11 de diciembre de 2026): quien lo entrenaba no pidió cambiarlo.
 */
export function semanaDelPlan(plan, conocidas, dias) {
  const semana = semanasNormales(plan).filter(x => x.length === dias && x.every(d => d.plantilla)).at(-1)?.map(d => d.plantilla);
  if (!semana || new Set(semana).size !== semana.length || !semana.every(t => conocidas[t])) return null;
  return semana;
}

const mismaSemana = (a, b) => [...a].sort().join() === [...b].sort().join();

/** Los repartos de 3 días que se pueden elegir en el perfil (respuestas.reparto), con cómo se nombran. */
export const REPARTOS = Object.freeze({
  pierna: 'dos días de pierna y uno de tren superior',
  torso: 'dos días de tren superior y uno de pierna',
  cuerpo: 'cuerpo completo los tres días',
});

/**
 * Con 4 a 6 días, los dos de pierna pueden ir mezclados (Pierna A y Pierna B) o con foco: uno de glúteo y femoral y otro de
 * cuádriceps y glúteo (respuestas.dias_pierna, 14 de diciembre de 2026). Cambia solo esas dos sesiones de la semana.
 */
const FOCO = { pierna_a: 'pierna_posterior', pierna_b: 'pierna_anterior' }, MEZCLA = { pierna_posterior: 'pierna_a', pierna_anterior: 'pierna_b' };
export const DIAS_PIERNA = Object.freeze({ foco: 'un día de glúteo y femoral, y otro de cuádriceps y glúteo', mezclados: 'los dos días de pierna mezclados' });
export const conFocoEnPierna = (semana, eleccion) => semana.map(t => (eleccion === 'foco' ? FOCO : eleccion === 'mezclados' ? MEZCLA : {})[t] || t);

/**
 * Lo mismo para los dos días de tren superior (respuestas.dias_torso, 15 de diciembre de 2026): Torso A y Torso B, o con
 * foco, uno de pecho, hombro y tríceps y otro de espalda y bíceps, con ejercicios distintos entre los dos.
 */
const FOCO_TORSO = { torso_a: 'torso_empuje', torso_b: 'torso_tiron' }, MEZCLA_TORSO = { torso_empuje: 'torso_a', torso_tiron: 'torso_b' };
export const DIAS_TORSO = Object.freeze({ foco: 'un día de pecho, hombro y tríceps, y otro de espalda y bíceps', mezclados: 'los dos días de tren superior mezclados' });
export const conFocoEnTorso = (semana, eleccion) => semana.map(t => (eleccion === 'foco' ? FOCO_TORSO : eleccion === 'mezclados' ? MEZCLA_TORSO : {})[t] || t);

/**
 * Si la persona venía separando empuje y tirón (21 de diciembre de 2026). Francisco entrenaba Empuje A y B y Tirón A y B, y
 * su bloque 3 salió con Torso A, Torso B y cuerpo completo, que juntan las dos cosas el mismo día, sin que nadie se lo
 * preguntara ("por qué está juntando jalón y empuje el mismo día"). Mira las sesiones del plan anterior que ya pasaron
 * (las últimas 4 semanas, también la semana 0 que trae lo de antes) y, si no hay, la semana de referencia: separaba si
 * tenía al menos dos días de empuje o de tirón y más que días de tren superior mezclado o de cuerpo completo.
 */
export function separabaEmpujeYTiron(previo, hoy) {
  const conEjercicios = (previo?.dias || []).filter(d => d.ejercicios?.length && !String(d.plantilla || '').startsWith('extra_'));
  const desde = hoy ? sumarDias(hoy, -28) : null;
  const pasados = hoy ? conEjercicios.filter(d => d.fecha >= desde && d.fecha < hoy) : [];
  const dias = pasados.length ? pasados : semanaDeReferencia(previo) || [];
  const separados = dias.filter(d => ['empuje', 'tiron'].includes(familia(d.plantilla)) || ['torso_empuje', 'torso_tiron'].includes(d.plantilla)).length;
  const mezclados = dias.filter(d => ['torso_a', 'torso_b', 'torso_c', 'torso_unico'].includes(d.plantilla) || familia(d.plantilla) === 'cuerpo').length;
  return separados >= 2 && separados > mezclados;
}

/**
 * Un plan armado con la regla de días opcionales del 13 de diciembre de 2026 (sesiones "opcional_a" y compañía, y la semana
 * de los días firmes, que con 5 firmes mezcla tren superior y cuerpo completo). Esa regla se quitó el 14 de diciembre, pero
 * los bloques que alcanzó a armar siguen así hasta que se rehagan: la app lo avisa y ofrece arreglarlo.
 * @returns true si desde hoy le queda alguna sesión de esa regla
 */
export function semanaConReglaVieja(plan, hoy) {
  return (plan?.dias || []).some(d => d.semana >= 1 && (!hoy || d.fecha >= hoy) && d.ejercicios?.length && String(d.plantilla || '').startsWith('opcional_'));
}

/** La semana con lo que eligió para sus días de pierna y de tren superior (4 a 6 días), o null si no eligió nada. */
function conLoElegido(semana, d) {
  if (!DIAS_PIERNA[d.dias_pierna] && !DIAS_TORSO[d.dias_torso]) return null;
  return conFocoEnTorso(conFocoEnPierna(semana, d.dias_pierna), d.dias_torso);
}
/** Cómo se dice lo elegido para 4 a 6 días: "un día de glúteo y femoral, y otro de cuádriceps y glúteo", y lo del torso. */
const textoElegido = d => [DIAS_PIERNA[d.dias_pierna], DIAS_TORSO[d.dias_torso]].filter(Boolean).join('; y ');

/** Las plantillas del reparto elegido para 3 días, o null si no eligió (o eligió algo que no existe). */
export function semanaElegida(reparto, porDefecto) {
  return reparto === 'pierna' ? [...SEMANA_PIERNA] : reparto === 'torso' ? [...SEMANA_TORSO] : reparto === 'cuerpo' ? [...porDefecto] : null;
}

/**
 * La regla única del reparto de la semana (11 de diciembre de 2026). Francisco: "un usuario no va a pedir que le cambien
 * el plan salvo que haya una explicación". Todos los caminos que arman un plan o un bloque pasan por aquí (el motor):
 *
 * 1. Se mantiene la semana del plan anterior, sesión por sesión, si tiene los mismos días y cada sesión se puede armar.
 * 2. Solo cambia si algo lo exige: otra cantidad de días, un lugar sin equipo o una lesión que deja una sesión sin
 *    ejercicios, sesiones que el motor no conoce (plan importado o hecho a mano), o un plan anterior que salió en cuerpo
 *    completo cuando lo entrenado fue repartido (el error que se corrige).
 * 3. Cuando cambia, devuelve el antes, el después y el porqué, para que la app lo muestre y pida el sí (regla 10).
 *
 * Sin plan anterior (el primero) no hay cambio que avisar: manda lo que entrenó y, si no, las prioridades.
 * @param p.hay        si una plantilla se puede armar con el lugar, el nivel, las lesiones y lo que la persona sacó
 * @param p.hayEquipo  lo mismo mirando solo el lugar y el nivel (para decir si fue el equipo o la lesión)
 * @returns {{ plantillas: string[], cambio: null | { antes: string[], despues: string[], motivo: string, porque: string } }}
 */
export function repartoDeLaSemana({ previo = null, historial = [], indice, hoy, dias, derivados: d, conocidas, porDefecto, hay, hayEquipo = hay, lugar = null }) {
  const ref = semanaDeReferencia(previo);
  const todoCuerpo = ref?.every(x => familia(x.plantilla) === 'cuerpo');
  // El reparto que la persona eligió en su perfil (respuestas.reparto) manda sobre lo deducido, aunque no haya plan
  // anterior ni historial (13 de diciembre de 2026). Si la sesión elegida no se puede armar, sigue la regla de siempre.
  const conPierna = dias >= 4 ? conLoElegido(semanaDelPlan(previo, conocidas, dias) || porDefecto, d) : null;
  const elegida = dias === 3 ? semanaElegida(d.reparto, porDefecto) : conPierna;
  const preferida = elegida?.every(hay) ? elegida : null;
  // Un plan anterior en cuerpo completo que la persona entrenó repartido: vuelve a lo que entrenó.
  const recuperado = dias === 3 && todoCuerpo && !preferida ? divisionDeHistorial(historial, indice, hoy, d.musculos_prioridad) : null;
  const igual = recuperado ? null : semanaDelPlan(previo, conocidas, dias);
  // Empuje y tirón separados se respetan aunque el plan anterior los haya juntado: solo cambia si la persona eligió
  // mezclarlos en su perfil (dias_torso) o si la sesión separada no se puede armar (21 de diciembre de 2026).
  const separar = dias >= 4 && !DIAS_TORSO[d.dias_torso] && separabaEmpujeYTiron(previo, hoy);
  const separada = xs => {
    if (!separar) return xs;
    const ys = conFocoEnTorso(xs, 'foco');
    return ys.every(hay) ? ys : xs;
  };
  // La semana anterior se mantiene sesión por sesión (con su orden) si ya es el reparto elegido.
  if (igual?.every(hay) && (!preferida || mismaSemana(igual, preferida)) && mismaSemana(separada(igual), igual)) return { plantillas: [...igual], cambio: null };

  let plantillas = [...porDefecto];
  if (preferida) plantillas = [...preferida];
  else if (dias === 3) {
    const previa = recuperado || divisionDe(previo, indice) || divisionDeHistorial(historial, indice, hoy, d.musculos_prioridad);
    // Con un plan anterior en cuerpo completo que se entrenó así, las prioridades no lo cambian solas.
    const division = todoCuerpo && !recuperado && ref.length === 3 ? null : divisionTresDias({ previa, prioridades: d.musculos_prioridad, nivel: d.nivel, firmes: dias });
    const semana = division === 'pierna' ? SEMANA_PIERNA : division === 'torso' ? SEMANA_TORSO : null;
    if (semana?.every(hay)) plantillas = [...semana];
  }
  if (igual?.every(hay) && !preferida && !recuperado) plantillas = [...igual];
  const sinSeparar = plantillas;
  plantillas = separada(plantillas);
  const antes = (ref || []).map(x => x.plantilla || '');
  if (!ref || mismaSemana(antes, plantillas)) return { plantillas, cambio: null };

  const foco = x => x.foco || conocidas[x.plantilla]?.foco || x.plantilla || 'Sesión';
  const cambio = { antes: ref.map(foco), despues: plantillas.map(t => conocidas[t]?.foco || t), motivo: 'otro', porque: '' };
  const faltan = antes.filter(t => conocidas[t] && !hay(t));
  if (ref.length !== dias) {
    cambio.motivo = 'dias';
    cambio.porque = `Ahora entrenas ${dias} ${dias === 1 ? 'día' : 'días'} por semana y antes ${ref.length}: con otra cantidad de días, las sesiones se reparten de nuevo.`;
  } else if (preferida) {
    cambio.motivo = 'preferencia';
    cambio.porque = `En tu perfil elegiste ${dias === 3 ? REPARTOS[d.reparto] : textoElegido(d)}: la semana se arma así.`;
  } else if (!mismaSemana(sinSeparar, plantillas) || (separar && antes.some(t => t.startsWith('opcional_')))) {
    cambio.motivo = 'separados';
    cambio.porque = 'Venías entrenando empuje y tirón en días separados, y este bloque los juntaba en tren superior y cuerpo completo sin preguntarte: vuelven separados.';
  } else if (recuperado) {
    cambio.motivo = 'historial';
    cambio.porque = `Tu plan anterior salió en cuerpo completo, pero en las últimas 4 semanas entrenaste ${recuperado === 'pierna' ? 'dos días de pierna y uno de tren superior' : 'dos días de tren superior y uno de pierna'}: vuelve ese reparto.`;
  } else if (faltan.length) {
    const t = faltan[0], porEquipo = !hayEquipo(t);
    cambio.motivo = porEquipo ? 'equipo' : 'lesion';
    cambio.porque = porEquipo
      ? `${lugar ? `En ${lugar}` : 'Donde entrenas'} no hay equipo para armar la sesión ${conocidas[t].foco}, así que la semana se reparte de otra forma.`
      : `Con tu lesión o los ejercicios que sacaste, la sesión ${conocidas[t].foco} se queda sin ejercicios suficientes, así que la semana se reparte de otra forma.`;
  } else if (antes.some(t => t.startsWith('opcional_'))) {
    // Los planes del 13 de diciembre de 2026 con días opcionales traían cuerpo completo y accesorios.
    cambio.motivo = 'opcionales';
    cambio.porque = 'Los días opcionales ya no cambian el reparto: vuelven las sesiones de siempre, y la que no es segura queda como opcional.';
  } else if (antes.some(t => !conocidas[t])) {
    cambio.motivo = 'desconocido';
    cambio.porque = 'Tu plan anterior tenía sesiones hechas a mano o importadas que no puedo repetir tal cual: armé el reparto más parecido.';
  } else {
    cambio.porque = 'Tu plan anterior tenía una sesión repetida o sin nombre que no puedo repetir tal cual: armé el reparto más parecido.';
  }
  return { plantillas, cambio };
}

/** Si una zona va en ese día de la semana repartida. El día de cuádriceps recibe también la segunda vuelta de torso. */
export const vaEnElDia = (musculo, plantilla) => (PIERNA.has(musculo) ? plantilla.startsWith('pierna') && !(musculo === 'cuadriceps' && plantilla === 'pierna_posterior') : TORSO.has(musculo) ? !['pierna_gluteo', 'pierna_posterior', 'pierna_anterior'].includes(plantilla) : true);
export const esDePierna = musculo => PIERNA.has(musculo);

/**
 * El reparto para 3 días, o null para cuerpo completo. Manda lo que la persona ya hacía; si no hay, las prioridades: dos
 * o más de pierna y más que las de torso. Quien empieza, sigue con cuerpo completo:
 * si falta a una sesión, no se queda una semana sin torso.
 */
export function divisionTresDias({ previa = null, prioridades = [], nivel, firmes }) {
  if (previa) return previa;
  const pierna = prioridades.filter(m => PIERNA.has(m)).length, torso = prioridades.filter(m => TORSO.has(m)).length;
  return nivel !== 'principiante' && firmes >= 3 && pierna >= 2 && pierna > torso ? 'pierna' : null;
}

const enLista = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);

/**
 * Lo que la app muestra antes de aplicar un cambio de reparto (regla 10 de AGENTS.md): el antes, el después y el porqué.
 * Texto plano: quien lo pinta lo escapa.
 */
export function textoCambioReparto(cambio) {
  if (!cambio) return null;
  return {
    titulo: 'Cambia cómo se reparte tu semana',
    porque: cambio.porque,
    antes: `Antes: ${enLista(cambio.antes)}.`,
    despues: `Ahora: ${enLista(cambio.despues)}.`,
    si: 'Sí, armarlo así',
    no: 'No, dejar mi plan como está',
  };
}
