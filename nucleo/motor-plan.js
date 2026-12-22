import { elegirOpcionales, opcionalesDelPlan, textoFirmes } from './sesion-opcional.js';
import { repartoDeLaSemana, vaEnElDia, esDePierna } from './division.js';
import { ordenarSemana, cargaDeHuecos, seguidos, sinRepetirVecino } from './orden-semana.js';
import { modoCardio } from './unidades.js';
import { admiteUnBrazo } from './brazos.js';
import { duracionEstimada, pesasReales } from './modelo-tiempo.js';
export { duracionEstimada } from './modelo-tiempo.js';
// Motor de reglas: arma un plan de 4 semanas sin IA. Es el plan del plan Gratis y la base que el coach
// Pro ajusta. Todo lo que hace está explicado en contenido/evidencia/.
import { calentamientoDeSesion, minutosCalentamiento } from './calentamiento-sesion.js';
import { conFatigaPrevia } from './fatiga-sesion.js';
import { esLumbarAislado, reservaMinima } from './reserva-minima.js';
import { grupos, soltar, vueltas } from './superseries.js';
import { nivelAlcanza, tieneEquipo, articulacionesBloqueadas, cargaZonaBloqueada, esAsistido } from './catalogo.js';
import { RIR_MAXIMO_ESCALA } from './esfuerzo.js';
import { seriesDescarga, comoDescarga, reglasDeSemana, rirDeSemana } from './semana-del-plan.js';
import { mismoMovimiento } from './movimientos.js';
import { destinoReemplazo } from './reemplazos-fijos.js';
import { enOrden, ordenFijoDe } from './orden-fijo.js';

// ── Plantillas de día ───────────────────────────────────────────────────────
// Cada hueco es [patrón, prioridad]. Prioridad 1 va primero y es lo último que se salta si falta tiempo.
// Todas las sesiones traen core en prioridad 3, y los torsos hombro lateral y posterior; la espalda baja entra cuando
// hay tiempo (Francisco, 4 de noviembre de 2026: "siento que despriorizaste zona media", "abs en todas las sesiones",
// "más espalda baja", "estás despriorizando hombros").
export const PLANTILLAS = {
  cuerpo_a: { foco: 'Cuerpo completo A', huecos: [['sentadilla', 1], ['empuje_horizontal', 1], ['tiron_horizontal', 1], ['bisagra', 2], ['empuje_vertical', 2], ['tiron_vertical', 2], ['core_estabilidad', 3], ['biceps', 4], ['triceps', 4]] },
  cuerpo_b: { foco: 'Cuerpo completo B', huecos: [['bisagra', 1], ['tiron_vertical', 1], ['empuje_horizontal', 1], ['unilateral_pierna', 2], ['tiron_horizontal', 2], ['hombro_aislado', 3], ['core_flexion', 3], ['flexion_rodilla', 4]] },
  cuerpo_c: { foco: 'Cuerpo completo C', huecos: [['sentadilla', 1], ['empuje_vertical', 1], ['tiron_vertical', 1], ['extension_cadera', 2], ['empuje_horizontal', 2], ['tiron_horizontal', 2], ['core_antirotacion', 3], ['hombro_posterior', 4]] },
  torso_a: { foco: 'Torso A', huecos: [['empuje_horizontal', 1], ['tiron_vertical', 1], ['empuje_vertical', 2], ['tiron_horizontal', 2], ['hombro_aislado', 3], ['biceps', 3], ['triceps', 3], ['core_flexion', 3], ['hombro_posterior', 4]] },
  torso_b: { foco: 'Torso B', huecos: [['tiron_horizontal', 1], ['empuje_horizontal', 1], ['tiron_vertical', 2], ['pecho_aislado', 2], ['hombro_posterior', 3], ['triceps', 3], ['biceps', 3], ['core_estabilidad', 3], ['hombro_aislado', 4], ['extension_lumbar', 4]] },
  pierna_a: { foco: 'Pierna A', huecos: [['sentadilla', 1], ['bisagra', 1], ['unilateral_pierna', 2], ['flexion_rodilla', 2], ['extension_rodilla', 3], ['abduccion', 3], ['core_estabilidad', 3], ['pantorrilla', 4]] },
  pierna_b: { foco: 'Pierna B', huecos: [['extension_cadera', 1], ['bisagra', 1], ['sentadilla', 2], ['flexion_rodilla', 2], ['extension_cadera', 3], ['aduccion', 3], ['core_flexion', 3], ['pantorrilla', 4]] },
  // Semana de 3 días repartida (nucleo/division.js).
  pierna_gluteo: { foco: 'Pierna: glúteo y femoral', huecos: [['extension_cadera', 1], ['bisagra', 1], ['flexion_rodilla', 2], ['abduccion', 2], ['core_estabilidad', 3], ['extension_cadera', 4]] },
  // El tren superior como lo describió Francisco (11 de diciembre de 2026): dos de espalda (un remo y un jalón o dominadas
  // asistidas), algo de pecho (press de banca), face pull, bíceps, hombro y tríceps.
  torso_unico: { foco: 'Tren superior', huecos: [['tiron_horizontal', 1], ['tiron_vertical', 1], ['empuje_horizontal', 1], ['hombro_posterior', 2], ['biceps', 3], ['hombro_aislado', 3], ['triceps', 3], ['core_flexion', 3]] },
  pierna_cuadriceps: { foco: 'Pierna: cuádriceps y glúteo', huecos: [['sentadilla', 1], ['unilateral_pierna', 2], ['extension_cadera', 2], ['extension_rodilla', 3], ['core_antirotacion', 3], ['pantorrilla', 4]] },
  pierna_unica: { foco: 'Pierna', huecos: [['sentadilla', 1], ['bisagra', 1], ['extension_cadera', 2], ['flexion_rodilla', 2], ['extension_rodilla', 3], ['core_antirotacion', 3], ['pantorrilla', 4]] },
  // Dos días de pierna con foco (nucleo/division.js, conFocoEnPierna). El tercer dato es el movimiento exacto (FIJOS): va
  // siempre que el lugar y los cuidados lo permitan, y los recortes no lo sacan.
  pierna_posterior: { foco: 'Pierna: glúteo y femoral', huecos: [['extension_cadera', 1, 'hip_thrust'], ['bisagra', 1, 'peso_muerto'], ['extension_cadera', 2, 'patada'], ['abduccion', 2, 'abductores'], ['flexion_rodilla', 3], ['core_estabilidad', 3]] },
  pierna_anterior: { foco: 'Pierna: cuádriceps y glúteo', huecos: [['sentadilla', 1, 'sentadilla_libre'], ['sentadilla', 1, 'prensa'], ['unilateral_pierna', 2, 'bulgara'], ['aduccion', 2, 'aductores'], ['extension_rodilla', 3], ['core_antirotacion', 3], ['pantorrilla', 4]] },
  // Dos días de tren superior con foco (nucleo/division.js, DIAS_TORSO, 15 de diciembre de 2026): cada uno trabaja grupos
  // distintos y toca una vez el otro lado, para que pecho y espalda sigan dos veces por semana con ejercicios distintos.
  torso_empuje: { foco: 'Tren superior: pecho, hombro y tríceps', huecos: [['empuje_horizontal', 1], ['empuje_vertical', 1], ['tiron_horizontal', 2], ['pecho_aislado', 2], ['triceps', 2], ['hombro_aislado', 3], ['triceps', 3], ['core_flexion', 3]] },
  torso_tiron: { foco: 'Tren superior: espalda y bíceps', huecos: [['tiron_vertical', 1], ['tiron_horizontal', 1], ['empuje_horizontal', 2], ['hombro_posterior', 2], ['biceps', 2], ['biceps', 3], ['core_estabilidad', 3], ['extension_lumbar', 4]] },
  empuje_a: { foco: 'Empuje A', huecos: [['empuje_horizontal', 1], ['empuje_vertical', 1], ['pecho_aislado', 2], ['hombro_aislado', 2], ['triceps', 3], ['core_flexion', 3]] },
  empuje_b: { foco: 'Empuje B', huecos: [['empuje_vertical', 1], ['empuje_horizontal', 1], ['hombro_aislado', 2], ['pecho_aislado', 2], ['triceps', 3], ['core_estabilidad', 3]] },
  tiron_a: { foco: 'Tirón A', huecos: [['tiron_vertical', 1], ['tiron_horizontal', 1], ['hombro_posterior', 2], ['biceps', 2], ['core_antirotacion', 3], ['extension_lumbar', 4]] },
  tiron_b: { foco: 'Tirón B', huecos: [['tiron_horizontal', 1], ['tiron_vertical', 1], ['biceps', 2], ['hombro_posterior', 2], ['core_flexion', 3]] },
};

// Los músculos que un día con foco no lleva como principales: ahí no entra un favorito que los trabaja.
export const NO_VAN = { pierna_posterior: ['cuadriceps'], torso_empuje: ['biceps'], torso_tiron: ['triceps'] };

// Qué ejercicios cuentan como cada movimiento fijo. Si ninguno se puede hacer, va otro del mismo patrón.
export const FIJOS = {
  hip_thrust: ['hip_thrust_barra', 'hip_thrust_maquina', 'hip_thrust_smith', 'hip_thrust_de_pie_maquina'],
  peso_muerto: ['peso_muerto_rumano_barra', 'peso_muerto_rumano_smith', 'peso_muerto_rumano_mancuernas', 'peso_muerto_barra', 'peso_muerto_sumo_barra', 'peso_muerto_smith'],
  patada: ['patada_gluteo_maquina', 'patada_gluteo_polea', 'patada_gluteo_suelo'],
  abductores: ['abductora', 'abductor_de_pie', 'abduccion_polea', 'caminata_lateral_banda'],
  sentadilla_libre: ['sentadilla_barra', 'sentadilla_mancuernas', 'sentadilla_goblet', 'sentadilla_cajon_barra', 'sentadilla_frontal_barra', 'sentadilla_smith', 'sentadilla_zercher', 'sentadilla_corporal'],
  prensa: ['prensa', 'prensa_horizontal'],
  bulgara: ['bulgara_mancuernas', 'bulgara', 'bulgara_smith'],
  aductores: ['aductora'],
};

// Con días de pierna con foco no se suma un aislado de glúteo ni de femoral: cada día ya trae los suyos, y el femoral
// extra era un segundo curl en la semana, en el día pedido para cuádriceps y glúteo (16 de diciembre de 2026).
const SIN_EXTRA_CON_FOCO = new Set(['gluteo', 'femoral']);

// Los principales de glúteo: el tope semanal de glúteo los recorta al último y les deja al menos 3 series.
const PRINCIPALES_GLUTEO = new Set(['hip_thrust', 'peso_muerto', 'patada', 'sentadilla_libre', 'prensa', 'bulgara'].flatMap(f => FIJOS[f]));

// Los músculos grandes, con los movimientos que los cubren. Lo usa "Esta semana tengo tiempo" (nucleo/semana-con-tiempo.js).
export const CUBRE_FIRME = {
  pecho: ['empuje_horizontal', 'pecho_aislado'], espalda: ['tiron_horizontal', 'tiron_vertical'], cuadriceps: ['extension_rodilla', 'sentadilla', 'unilateral_pierna'],
  femoral: ['flexion_rodilla', 'bisagra'], gluteo: ['extension_cadera', 'bisagra', 'unilateral_pierna'],
};
export const SEMANAS = {
  2: ['cuerpo_a', 'cuerpo_b'],
  3: ['cuerpo_a', 'cuerpo_b', 'cuerpo_c'],
  4: ['torso_a', 'pierna_a', 'torso_b', 'pierna_b'],
  5: ['torso_a', 'pierna_a', 'torso_b', 'pierna_b', 'cuerpo_c'],
  6: ['empuje_a', 'tiron_a', 'pierna_a', 'empuje_b', 'tiron_b', 'pierna_b'],
};

// Ejercicio aislado que se suma cuando una zona es prioritaria.
const EXTRA_POR_MUSCULO = {
  gluteo: 'extension_cadera', cuadriceps: 'extension_rodilla', femoral: 'flexion_rodilla', aductor_abductor: 'abduccion',
  pecho: 'pecho_aislado', espalda: 'tiron_horizontal', hombro: 'hombro_aislado', biceps: 'biceps', triceps: 'triceps', core: 'core_flexion',
};

// Qué movimiento del cuestionario (pregunta técnica) corresponde a cada patrón.
// Dominadas colgado del propio peso, sin máquina ni banda: piden técnica y fuerza que quien recién parte no tiene.
const DOMINADA_SIN_AYUDA = new Set(['dominadas', 'dominadas_supinas', 'dominadas_neutras', 'dominadas_lastre', 'dominadas_supinas_lastre']);
const TECNICA_DE = { sentadilla: 'sentadilla', bisagra: 'bisagra', empuje_horizontal: 'press_horizontal', tiron_horizontal: 'remo', empuje_vertical: 'press_vertical', tiron_vertical: 'dominada' };

// Días preferidos según cuántos se entrena (0 = domingo). Se reemplazan por el más cercano si no se puede.
const DIAS_PREFERIDOS = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 0] };

const TIPO_ORDEN = { compuesto: 0, aislamiento: 1, core: 2, cardio: 3, movilidad: 3 };
const ISOMETRICOS = new Set(['plancha', 'plancha_rodillas', 'plancha_lateral', 'plancha_lateral_elevacion', 'colgarse']);
/** Cómo se mide un ejercicio, para cambiarlo por otro que se anote igual (nucleo/reemplazar.js). */
export const medidaDe = ej => (ej.tipo === 'cardio' ? 'cardio' : ej.tipo === 'movilidad' ? 'movilidad' : ej.patron === 'transporte' ? 'm'
  : ISOMETRICOS.has(ej.id) || ej.medida === 'seg' ? 'seg' : 'reps');
const DIA_MS = 864e5;
const sumarDias = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * DIA_MS).toISOString().slice(0, 10);
const diaSemana = iso => new Date(iso + 'T12:00:00Z').getUTCDay();

/** Los descansos entre sesiones seguidas de una semana que se repite (domingo y lunes están pegados), en orden. */
const descansosEntre = dias => { const o = [...dias].sort((a, b) => a - b); return o.map((x, i) => (i ? x - o[i - 1] : x + 7 - o.at(-1))); };
const distanciaDia = (a, b) => Math.min(Math.abs(a - b), 7 - Math.abs(a - b));
const lunesPrimero = dias => [...dias].sort((a, b) => (a || 7) - (b || 7));

/** La racha más larga de días seguidos con sesión, en una semana que se repite. */
function rachaMasLarga(dias) {
  const con = new Set(dias);
  if (con.size >= 7) return 7;
  let mejor = 0;
  for (const d of con) { if (con.has((d + 6) % 7)) continue; let n = 1; while (con.has((d + n) % 7)) n++; mejor = Math.max(mejor, n); }
  return mejor;
}

/**
 * Los días de la semana en que se entrena. Sin días marcados son los preferidos (lunes y jueves; lunes, miércoles y
 * viernes; lunes, martes, jueves y viernes...). Con días que la persona casi nunca puede, se elige entre los libres la
 * combinación que no deja las sesiones más pegadas que la semana preferida y, entre esas, la más cercana a los días
 * preferidos. Antes se tomaba el día libre más cercano a cada preferido, uno por uno, y las sesiones quedaban pegadas
 * habiendo cómo separarlas: con miércoles, jueves, sábado y domingo libres, dos sesiones salían miércoles y jueves; con
 * el lunes ocupado, cuatro sesiones salían de martes a viernes seguidas.
 */
export function elegirDias(cantidad, noPuedo = []) {
  const libres = [1, 2, 3, 4, 5, 6, 0].filter(d => !noPuedo.includes(d));
  const n = Math.min(cantidad, libres.length);
  const preferidos = DIAS_PREFERIDOS[Math.min(7, Math.max(2, n))].slice(0, n);
  if (!n) return [];
  if (preferidos.every(d => libres.includes(d))) return lunesPrimero(preferidos);
  const pegadas = g => descansosEntre(g).filter(x => x === 1).length, minimo = g => (g.length < 2 ? 7 : Math.min(...descansosEntre(g)));
  const meta = { racha: rachaMasLarga(preferidos), pegadas: pegadas(preferidos), minimo: minimo(preferidos) };
  // En orden: no alargar la racha de días seguidos, no sumar días pegados, no achicar el descanso más corto y, al
  // final, moverse lo menos posible de los días preferidos.
  const costo = grupo => {
    const g = lunesPrimero(grupo);
    return [Math.max(0, rachaMasLarga(g) - meta.racha), Math.max(0, pegadas(g) - meta.pegadas), Math.max(0, meta.minimo - minimo(g)), g.reduce((a, x, i) => a + distanciaDia(x, preferidos[i]), 0)];
  };
  const menor = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
  let mejor = null, costoMejor = null;
  const combinar = (desde, grupo) => {
    if (grupo.length === n) { const c = costo(grupo); if (!mejor || menor(c, costoMejor)) { mejor = grupo; costoMejor = c; } return; }
    for (let i = desde; i < libres.length; i++) combinar(i + 1, [...grupo, libres[i]]);
  };
  combinar(0, []);
  return lunesPrimero(mejor);
}

// Mancuernas: cada persona anota el peso de cada una (lo habitual) o el total del par (Más, Unidades: "mancuernas" en
// las respuestas). Lo anotado se guarda tal cual; con "El par", los ejercicios de dos mancuernas suben de a 4 (2 por
// mano) y el tope del lugar es el doble. Los de una sola mancuerna (goblet, remo o tríceps a un brazo) no cambian: el
// catálogo los nombra "con mancuerna", en singular.
const UNA_MANCUERNA = new Set(['sentadilla_goblet', 'vuelta_al_mundo']);
export const conDosMancuernas = ej => Boolean(ej?.equipamiento?.includes('mancuernas')) && !UNA_MANCUERNA.has(ej.id)
  && !/con mancuerna(?!s)|goblet|a un brazo|a una mano/i.test(ej.nombre || '');
/** Los lugares de la persona con su forma de anotar las mancuernas: incrementoPara y topeMancuerna la leen del lugar. */
export const lugaresDe = r => (r?.lugares || []).map(l => (r.mancuernas === 'par' && l ? { ...l, mancuernas: 'par' } : l));
/** La mancuerna más pesada del lugar, en lo que se anota: con "El par", el doble en los ejercicios de dos. */
export function topeMancuerna(ej, lugar) {
  const max = Number(lugar?.mancuerna_max_kg) || null;
  return max && lugar?.mancuernas === 'par' && conDosMancuernas(ej) ? max * 2 : max;
}

export function incrementoPara(ej, lugar) {
  const disco = Number(lugar?.incremento_minimo_kg) || 2.5;
  if (ej.equipamiento.includes('barra_rack') || ej.equipamiento.includes('smith')) return disco * 2; // un disco por lado
  if (admiteUnBrazo(ej)) return 5; // isolaterales: el peso es el total, 2,5 por brazo (nucleo/brazos.js)
  if (ej.equipamiento.includes('mancuernas')) return lugar?.mancuernas === 'par' && conDosMancuernas(ej) ? 4 : 2;
  if (ej.equipamiento.includes('kettlebells')) return 4;
  if (ej.equipamiento.length === 0 || ej.equipamiento.every(e => ['banco', 'barra_dominadas', 'paralelas', 'bandas'].includes(e))) return null;
  return 2.5;
}

const redondearA = (x, paso) => Math.round(x / paso) * paso;

/** Ayuda de partida en un ejercicio asistido: la menor de la última sesión en que se hizo, o null si nunca se hizo. */
export function ayudaInicial(registros) {
  const conAyuda = registros.filter(s => Number(s.carga_kg) > 0);
  if (!conAyuda.length) return null;
  const ultima = conAyuda.reduce((m, s) => ((s.fecha || '') > m ? s.fecha || '' : m), '');
  const ayuda = Math.min(...conAyuda.filter(s => (s.fecha || '') === ultima).map(s => Number(s.carga_kg)));
  return ayuda < CARGA_MAXIMA_KG ? ayuda : null; // una ayuda mal escrita no pasa al plan
}

const n = v => (v === null || v === undefined || v === '' ? null : Number(v));

/**
 * Equipos cuyo kilo depende de la máquina: el de otra máquina u otro gimnasio no sirve para esta. En la beta, la patada
 * de glúteo en máquina de junio decía 54 kg × 15 y, en otra máquina cinco meses después, salieron 18. Barras,
 * mancuernas y discos pesan lo mismo en todas partes (docs/51-pesos-y-reserva.md).
 */
export const EQUIPO_DE_MAQUINA = new Set(['maquinas', 'poleas', 'smith', 'prensa', 'jalon', 'extension_cuadriceps', 'curl_femoral', 'abductora', 'hip_thrust_maquina', 'kickback_maquina']);
export const deMaquina = ej => (ej?.equipamiento || []).some(x => EQUIPO_DE_MAQUINA.has(x));
const mediana = xs => { const s = [...xs].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
/** Lo de hace más de 8 semanas (registrosParaCarga lo marca): sirve con cuidado, y en una máquina no sirve. */
const soloAntiguo = registros => registros.length > 0 && registros.every(s => s.antiguo);

/** Repeticiones hasta el fallo que tenía la serie: reps + reserva (de RIR o de RPE). */
const repsAlFallo = s => n(s.reps) + (n(s.rir) != null ? n(s.rir) : n(s.rpe) != null ? Math.max(0, 10 - n(s.rpe)) : 2);
export const e1rm = s => n(s.carga_kg) * (1 + repsAlFallo(s) / 30); // Epley

/**
 * El máximo estimado con que se calculan el peso del plan y las repeticiones en gris: la mediana de las series de trabajo
 * de las dos últimas sesiones del ejercicio. Antes era la mejor serie (de las dos últimas sesiones para las repeticiones y
 * de 8 semanas, o de todo el historial, para el peso del plan). Probado con todo el historial de la beta (9 de noviembre
 * de 2026), la mejor serie creía que quedaban 1,5 a 2,2 repeticiones más de las que de verdad quedaban, y en la mitad de
 * las series 2 o más: la mejor serie es el mejor día, no el de hoy. La mediana acierta en promedio.
 */
export function e1rmReferencia(registros = []) {
  const validas = registros.filter(s => n(s.carga_kg) > 0 && n(s.reps) > 0);
  if (!validas.length) return null;
  const ultimas = [...new Set(validas.map(s => s.fecha || ''))].sort().slice(-2);
  return mediana(validas.filter(s => ultimas.includes(s.fecha || '')).map(e1rm));
}

/** Sobre esto un peso no es creíble: el validador (nucleo/validador.js, regla carga) rechaza 500 kg o más. */
export const CARGA_MAXIMA_KG = 500;

/** Carga para hacer `reps` dejando `rir` en reserva, según las dos últimas sesiones (e1rmReferencia). Nunca más de un
 *  15% sobre lo más pesado que ya levantó: si un dato viene mal, el plan no puede mandar a levantar de más. */
export function cargaInicial(registros, reps, rir, incremento, maximo) {
  const validas = registros.filter(s => n(s.carga_kg) > 0 && n(s.reps) > 0);
  if (!validas.length || !incremento) return null;
  let carga = e1rmReferencia(validas) / (1 + (reps + rir) / 30);
  const masPesada = Math.max(...validas.map(s => n(s.carga_kg)));
  carga = Math.min(carga, Math.max(masPesada * 1.15, masPesada + incremento));
  carga = Math.floor(carga / incremento) * incremento;
  if (maximo) carga = Math.min(carga, maximo);
  // Un historial con un peso mal escrito (999 kg) no puede dar un plan que el validador rechaza (acepta menos de 500):
  // sin peso, la persona lo elige y la app aprende de lo que anote.
  return carga > 0 && carga < CARGA_MAXIMA_KG ? Number(carga.toFixed(2)) : null;
}

/**
 * En una máquina, polea o Smith, solo sirven las series hechas en el mismo lugar: el kilo de una máquina no es el de la
 * misma máquina en otro gimnasio. Las series sin lugar (todo lo anterior al 10 de noviembre de 2026 y lo importado)
 * cuentan como siempre, para no perder el historial. Barra, mancuernas y discos se comparan entre lugares.
 */
export function delMismoLugar(series, ej, lugar) {
  if (!lugar || !deMaquina(ej)) return series;
  return series.filter(s => !s.lugar || s.lugar === lugar);
}

/** Las series de un ejercicio que sirven para estimar su carga: las de las 8 semanas antes de `fecha` o, si no hay, las
 *  de la última vez que se hizo, aunque sea hace meses. Así un récord de hace un año no manda sobre cómo viene ahora. */
export function registrosParaCarga(series, id, fecha, semanas = 8) {
  const previas = series.filter(s => s.ejercicio_id === id && s.tipo !== 'calentamiento' && (!fecha || !s.fecha || s.fecha < fecha));
  const desde = fecha ? sumarDias(fecha, -7 * semanas) : '';
  const recientes = previas.filter(s => s.fecha && s.fecha >= desde);
  if (recientes.length) return recientes;
  const ultima = previas.reduce((m, s) => ((s.fecha || '') > m ? s.fecha : m), '');
  // Van marcadas: con barra o mancuernas sirven con cuidado; en una máquina, no (cargaSugerida, repsObjetivo).
  return previas.filter(s => (s.fecha || '') === ultima).map(s => ({ ...s, antiguo: true }));
}

/** La carga de un ejercicio que el plan no trae (recién cambiado, agregado o de un plan importado): la de su historial
 *  llevada a las repeticiones y la reserva de ese día, con la misma fórmula que las cargas iniciales del bloque. Una
 *  descarga pide más reserva, así que sale más liviana que copiar el peso de una semana normal. */
export function cargaSugerida({ e, ej, registros = [], lugar = null }) {
  if (!ej || (e.unidad && e.unidad !== 'reps') || !(e.reps_min > 0)) return null;
  const antiguo = soloAntiguo(registros);
  // Lo de hace meses en una máquina o polea puede ser de otra máquina: que la persona elija, y la app aprende de lo que
  // anote (el consejo de cada serie y Para la próxima). Así no vuelve a pedir 57,5 kg donde salen 18.
  if (antiguo && deMaquina(ej)) return null;
  if (esAsistido(ej)) return ayudaInicial(registros);
  const maxMancuerna = ej.equipamiento.includes('mancuernas') ? topeMancuerna(ej, lugar) : null;
  const inc = incrementoPara(ej, lugar);
  const carga = cargaInicial(registros, Math.min(e.reps_min + 1, e.reps_max ?? Infinity), e.rir ?? 2, inc, maxMancuerna);
  if (carga == null || !antiguo || !inc) return carga;
  // Con barra o mancuernas, lo de hace más de 8 semanas parte cerca de un 10% más liviano: después de una pausa cuesta
  // volver. Al escalón más cercano, sin bajar de uno.
  return Number(Math.min(carga, Math.max(inc, Math.round((carga * 0.9) / inc) * inc)).toFixed(2));
}

/**
 * Las repeticiones que se piden en una serie de trabajo: las que dejan la reserva del plan (RIR) con ese peso, según el
 * máximo estimado de las dos últimas sesiones del ejercicio (la mediana: e1rmReferencia), dentro del rango. Antes se pedía siempre el tope del
 * rango, pero el peso se calcula para pocas repeticiones sobre el mínimo (cargaSugerida): con 70 kg en 6 a 10 y RIR 2
 * el gris decía 10 y la serie terminaba al fallo (remo con barra en la beta, 20 de octubre de 2026: 8, 10 y 9 a RPE 9,5 a 10).
 * Sin peso, sin historial o en un asistido (el peso es la ayuda), el tope del rango, como antes.
 * @param e         prescripción {reps_min, reps_max, rir, unidad}
 * @param carga     kg de la serie (lo que está en gris)
 * @param registros series de trabajo anteriores del ejercicio [{fecha, carga_kg, reps, rir?, rpe?}] (registrosParaCarga)
 */
export function repsObjetivo({ e, carga, registros = [], asistido = false, ej = null }) {
  const tope = e.reps_max ?? e.reps_min ?? null;
  if (asistido || (e.unidad && e.unidad !== 'reps') || !(e.reps_min > 0) || !tope) return tope;
  // Lo de hace meses en una máquina no dice cuántas salen con esta: el rango, y la persona ajusta.
  if (soloAntiguo(registros) && deMaquina(ej)) return tope;
  // Sin peso (dominadas, fondos): las que salían hasta el fallo en las dos últimas sesiones, menos la reserva pedida.
  // Antes era siempre el tope, y la serie siguiente a un "sigue igual" pedía más de lo que se acababa de hacer.
  if (!(n(carga) > 0)) {
    const sinPeso = registros.filter(s => !(n(s.carga_kg) > 0) && n(s.reps) > 0);
    if (!sinPeso.length) return tope;
    const ultimas = [...new Set(sinPeso.map(s => s.fecha || ''))].sort().slice(-2);
    const alFallo = Math.max(...sinPeso.filter(s => ultimas.includes(s.fecha || '')).map(repsAlFallo));
    return Math.max(e.reps_min, Math.min(tope, Math.floor(alFallo) - (e.rir ?? 2)));
  }
  const validas = registros.filter(s => n(s.carga_kg) > 0 && n(s.reps) > 0);
  if (!validas.length) return tope;
  const reps = Math.floor(30 * (e1rmReferencia(validas) / n(carga) - 1) + 1e-9) - (e.rir ?? 2);
  return Math.max(e.reps_min, Math.min(tope, reps));
}

export function prescripcion(ej, prioridad, d) {
  const obj = d.objetivo;
  const fuerza = obj === 'ganar_fuerza' || (obj === 'deporte' && prioridad === 1);
  const suave = obj === 'salud' || obj === 'volver' || d.nivel === 'principiante';
  const compuesto = ej.tipo === 'compuesto';
  let series = 3, reps = [8, 12];
  const porTiempo = ISOMETRICOS.has(ej.id) || ej.medida === 'seg'; // ej.medida: la de un ejercicio propio
  // Por tiempo, de 20 a 45 segundos: con eso limpio de forma constante se pasa al siguiente nivel en vez de alargarla
  // (nucleo/siguiente-nivel.js; Francisco, 15 de diciembre de 2026).
  if (ej.tipo === 'core') reps = porTiempo ? [20, 45] : [10, 15];
  else if (fuerza && compuesto && prioridad === 1) { series = d.nivel === 'principiante' ? 3 : 4; reps = d.nivel === 'principiante' ? [5, 8] : [3, 6]; }
  else if (compuesto && prioridad === 1) reps = suave ? [8, 12] : [6, 10];
  else if (!compuesto) reps = [10, 15];
  if (suave && !compuesto) series = 2;
  const rir = Math.max(compuesto ? d.rir_objetivo.compuestos : d.rir_objetivo.aislamiento, d.rir_minimo, esLumbarAislado(ej) ? 2 : 0);
  const descanso = ej.tipo === 'core' ? 60 : !compuesto ? 75 : prioridad === 1 ? (fuerza ? 180 : 150) : 120;
  // Cardio agregado a la sesión. El que se anota en pisos o km y tiempo (escaladora, trotadora, caminata, trote): una
  // serie de 10 a 20 minutos. Los demás (saltos de tijera, patinador) van por segundos: 2 a 3 minutos, como al
  // agregarlos desde el banco (nucleo/editar-sesion.js). Sin descanso después.
  if (ej.tipo === 'cardio') return modoCardio({ ejercicio_id: ej.id })
    ? { series: 1, reps_min: 10, reps_max: 20, unidad: 'reps', rir: Math.min(RIR_MAXIMO_ESCALA, rir), descanso_seg: 0 }
    : { series: 1, reps_min: 120, reps_max: 180, unidad: 'seg', rir: Math.min(RIR_MAXIMO_ESCALA, rir), descanso_seg: 0 };
  // Transporte con peso (caminata del granjero): se mide en metros, con descanso de accesorio.
  if (ej.patron === 'transporte') return { series: suave ? 2 : 3, reps_min: 20, reps_max: 40, unidad: 'm', rir: Math.min(RIR_MAXIMO_ESCALA, rir), descanso_seg: 90 };
  return { series, reps_min: reps[0], reps_max: reps[1], unidad: porTiempo ? 'seg' : 'reps', rir: Math.min(RIR_MAXIMO_ESCALA, rir), descanso_seg: descanso };
}

/**
 * Minutos que toma un día: calentamiento + series × (tiempo bajo tensión + descanso) + cambio de ejercicio.
 * En una superserie se descansa una vez por vuelta (el descanso más largo de sus ejercicios), no después de cada uno.
 */
/** Incluye calentamiento, transiciones de pesas y cardio, usando el extremo mayor de un rango. */
export function minutosCardio(texto) {
  if (!texto) return 0;
  if (/6 × 1 minuto fuerte y 1 minuto suave/.test(texto)) return 12;
  const m = texto.match(/(\d+)(?: a (\d+))? minutos?/);
  return m ? Number(m[2] || m[1]) : null;
}
export function duracionSesion(dia, ritmo = null) {
  const cardio = minutosCardio(dia.cardio);
  return cardio === null ? null : (ritmo ? (dia.calentamiento?.length ? minutosCalentamiento(dia.calentamiento) : 8) + pesasReales(dia.ejercicios || [], ritmo) : duracionEstimada(dia.ejercicios || [], dia.calentamiento?.length ? minutosCalentamiento(dia.calentamiento) : 8)) + cardio + (cardio ? 2 : 0);
}

/** Series por semana de cada músculo: 1 por serie si es principal y 0,5 si es secundario. */
export function volumenSemanal(dias, porId, semana = 1) {
  const v = {};
  for (const dia of dias.filter(x => x.semana === semana)) {
    for (const e of dia.ejercicios) {
      const ej = porId.get(e.ejercicio_id);
      if (!ej) continue;
      for (const m of ej.musculos_primarios) v[m] = (v[m] || 0) + e.series;
      for (const m of ej.musculos_secundarios) v[m] = (v[m] || 0) + e.series * 0.5;
    }
  }
  return v;
}

/**
 * El volumen semanal para los topes por músculo: igual que volumenSemanal, salvo el hombro, que cuenta solo lo que lo
 * trabaja como principal (press militar, laterales, posterior). El hombro de cada press de pecho es la parte de
 * adelante y ya va de sobra; contarlo recortaba las laterales y el posterior (Francisco, 4 de noviembre de 2026).
 */
export function volumenParaTopes(dias, porId, semana = 1) {
  const v = volumenSemanal(dias, porId, semana);
  v.hombro = dias.filter(x => x.semana === semana).reduce((a, x) => a + x.ejercicios.reduce((b, e) => b + (porId.get(e.ejercicio_id)?.musculos_primarios.includes('hombro') ? e.series : 0), 0), 0);
  if (!v.hombro) delete v.hombro;
  return v;
}

const CALENTAMIENTO_ZONA = {
  hombro: { name: 'Rotación externa con banda, 2 × 15', how: 'Codo pegado al cuerpo y a 90°. Gira el antebrazo hacia afuera sin mover el codo.' },
  codo: { name: 'Flexión y extensión de codo con 1 kg, 2 × 15', how: 'Lento y sin dolor. Solo para calentar la articulación.' },
  lumbar: { name: 'Dead bug 2 × 8 y bird dog 2 × 8', how: 'Espalda baja apoyada en el suelo en el dead bug; en el bird dog, sin arquear.' },
  rodilla: { name: 'Extensión terminal de rodilla con banda, 2 × 15', how: 'Banda detrás de la rodilla. Estira la pierna del todo apretando el cuádriceps.' },
  muneca: { name: 'Círculos y flexión de muñeca, 1 minuto', how: 'Apoya las palmas en el suelo y lleva el peso adelante y atrás con suavidad.' },
  cadera: { name: '90/90 de cadera, 6 cambios por lado', how: 'Sentado en el suelo, gira las dos rodillas al otro lado sin usar las manos.' },
  tobillo: { name: 'Movilidad de tobillo contra la pared, 10 por lado', how: 'Lleva la rodilla a tocar la pared sin despegar el talón.' },
  cuello: { name: 'Movilidad de cuello, 1 minuto', how: 'Giros e inclinaciones lentas, sin forzar.' },
};

/**
 * Arma el plan.
 * @param {object} p
 * @param p.derivados  resultado de derivar()
 * @param p.respuestas respuestas del cuestionario
 * @param p.indice     crearIndice(catalogo)
 * @param p.hoy        'AAAA-MM-DD'
 * @param p.historial  series efectivas recientes [{ejercicio_id, carga_kg, reps, rir?, rpe?, fecha}]
 */
/** @param anteriores ids de los ejercicios del bloque que termina: si a la persona le gusta variar, se cambian algunos.
 *  @param previo el plan que termina: su reparto de la semana se mantiene salvo que algo lo exija (nucleo/division.js).
 *  @param semanaTipo las plantillas exactas de la semana, para cambiar ejercicios a mitad de bloque sin cambiar los días. */
export function generarPlan({ derivados: d, respuestas: r, indice, hoy, historial = /** @type {Array<Record<string, any>>} */ ([]), anteriores = null, ritmo = null, previo = /** @type {any} */ (null), semanaTipo = /** @type {string[] | null} */ (null) }) {
  const estimar = (e, cal = 8) => ritmo ? cal + pesasReales(e, ritmo) : duracionEstimada(e, cal);
  const minutosDia = dia => duracionSesion(dia, ritmo);
  // La alerta médica sin autorización ya no impide armar el plan: es un aviso fuerte (Francisco, 15 de diciembre de
  // 2026, regla 12 de AGENTS.md). El plan sale conservador: derivar deja la reserva en 3 o más las primeras semanas.
  if (d.errores?.length) return { bloqueado: true, mensaje: d.errores.join(' ') };

  const lugares = r.lugares?.length ? lugaresDe(r) : [{ nombre: 'Casa', tipo: 'casa', equipamiento: [] }];
  const lugar = lugares.find(l => l.principal) || lugares[0];
  const equipo = lugar.equipamiento || [];
  const bloqueadas = articulacionesBloqueadas(r.lesiones || [], hoy);
  const prohibidos = new Set(r.prohibidos || []);
  const favoritos = new Set(r.favoritos || []); // también recibe los movimientos fijos de la semana, para que no se recorten
  const preferidos = new Set(r.favoritos || []);
  // Los cambios "desde hoy en adelante" que eligió la persona (nucleo/reemplazos-fijos.js): donde iría el que sacó, va
  // el que eligió, si se puede hacer ahí. Si no se puede (otro gimnasio, una lesión), vuelve el de antes.
  const fijoDe = id => {
    const ej = indice.porId.get(destinoReemplazo(r.reemplazos, id));
    return ej && tieneEquipo(ej, equipo) && nivelAlcanza(d.nivel, ej.nivel_minimo) && !prohibidos.has(ej.id) && !cargaZonaBloqueada(ej, bloqueadas) ? ej : null;
  };
  const usoHistorial = new Map();
  for (const s of historial) usoHistorial.set(s.ejercicio_id, (usoHistorial.get(s.ejercicio_id) || 0) + 1);

  // Semana tipo
  const nSesiones = Math.min(6, d.dias_meta);
  const dias = elegirDias(nSesiones, r.dias_no_puedo || []);
  // Cada día repartido necesita con qué: al menos 3 movimientos, 2 de ellos grandes. Sin equipo o con una lesión que lo
  // vacía, no se usa.
  const alcanza = conLesion => t => {
    const posibles = [...new Set(PLANTILLAS[t].huecos.map(([p]) => p))].map(p => indice.ejercicios.filter(e => e.patron === p && tieneEquipo(e, equipo)
      && nivelAlcanza(d.nivel, e.nivel_minimo) && (!conLesion || !prohibidos.has(e.id) && !cargaZonaBloqueada(e, bloqueadas)))).filter(l => l.length);
    return posibles.filter(l => l[0].tipo !== 'core').length >= 3 && posibles.filter(l => l.some(e => e.tipo === 'compuesto')).length >= 2;
  };
  // El reparto de la semana: se mantiene el del plan anterior salvo que algo lo exija, y si cambia queda el antes, el
  // después y el porqué en el plan, para que la app lo muestre y pida el sí (nucleo/division.js, repartoDeLaSemana).
  // Los días firmes no cambian el reparto ni los ejercicios (Francisco, 14 de diciembre de 2026): se arma la semana entera y
  // recién al final se decide qué sesiones quedan opcionales (nucleo/sesion-opcional.js, elegirOpcionales).
  const reparto = repartoDeLaSemana({ previo, historial, indice, hoy, dias: dias.length, derivados: d, conocidas: PLANTILLAS,
    porDefecto: SEMANAS[Math.max(2, dias.length)].slice(0, dias.length), hay: alcanza(true), hayEquipo: alcanza(false), lugar: lugar.nombre || null });
  const fija = semanaTipo?.length === dias.length && semanaTipo.every(t => PLANTILLAS[t]);
  // Qué día va cada sesión: el orden que menos repite músculos en días seguidos (nucleo/orden-semana.js). Con la semana
  // fija (cambiar ejercicios a mitad de bloque) los días no se tocan.
  const cargaPlantilla = t => cargaDeHuecos(PLANTILLAS[t]?.huecos || []);
  // Las sesiones se arman en el orden del reparto (los movimientos fijos y lo que no se repite en la semana dependen de
  // ese orden) y cada una va al día que le toca: diaDe[i] es el día de la semana de plantillas[i].
  const plantillas = fija ? [...semanaTipo] : [...reparto.plantillas];
  const ordenada = fija ? plantillas : ordenarSemana(plantillas, dias, cargaPlantilla).plantillas;
  const diaDe = fija ? [...dias] : plantillas.map(t => dias[ordenada.indexOf(t)]);
  // Cuánto carga un músculo lo que se entrena el día antes y el día después de la sesión i.
  const cargaVecina = (i, m) => plantillas.reduce((a, t, j) => a + (j !== i && seguidos(diaDe[i], diaDe[j]) ? cargaPlantilla(t).get(m) || 0 : 0), 0);
  const menosVecina = (m, lista) => [...lista].sort((a, b) => cargaVecina(plantillas.indexOf(a), m) - cargaVecina(plantillas.indexOf(b), m));
  const firmes = Math.min(d.dias_firmes, dias.length);
  const opcionales = elegirOpcionales(plantillas, plantillas.length - firmes, { prioridades: d.musculos_prioridad, antes: opcionalesDelPlan(previo) });

  // Zonas prioritarias: un aislado extra en los días que ya trabajan esa zona.
  const extras = new Map();
  const repartida = plantillas.includes('pierna_gluteo');
  const conFoco = plantillas.includes('pierna_posterior');
  const puede = (m, t) => !(repartida || conFoco) || vaEnElDia(m, t);
  for (const [i, m] of d.musculos_prioridad.entries()) {
    const patron = EXTRA_POR_MUSCULO[m];
    if (!patron) continue;
    // Con foco, los días de pierna ya traen lo suyo, también el femoral (su curl va en el día de glúteo y femoral).
    if (conFoco && esDePierna(m)) continue;
    // En la semana repartida lo extra va en el otro día que puede recibirlo, no dos veces el mismo movimiento en uno: así
    // cada prioridad se trabaja dos veces por semana. Las tres primeras entran antes que las demás.
    if (repartida) {
      // Entre los días que pueden recibirlo, el que no tiene ese músculo el día antes ni el día después.
      const otro = menosVecina(m, plantillas.filter(t => puede(m, t) && !PLANTILLAS[t].huecos.some(([pat]) => pat === patron)))[0];
      if (otro && m !== 'core') extras.set(otro, [...(extras.get(otro) || []), [patron, i < 3 ? 2 : 3]]);
      continue;
    }
    // Los días que ya trabajan esa zona, primero los que no la repiten el día antes o después.
    const candidatos = menosVecina(m, plantillas.filter(t => PLANTILLAS[t].huecos.some(([pat]) => pat === patron))).slice(0, 2);
    for (const t of candidatos.length ? candidatos : menosVecina(m, plantillas).slice(0, 1)) {
      extras.set(t, [...(extras.get(t) || []), [patron, 2]]);
    }
  }

  // Lo que dice el historial de cada ejercicio (series de trabajo con fecha): si el máximo estimado no subió en las
  // últimas 4 semanas respecto de las 4 anteriores, está estancado; si las dominadas salen de 12 o más sin peso en dos
  // días distintos de las últimas 6 semanas, toca sumarles lastre.
  const trabajo = historial.filter(x => x.tipo !== 'calentamiento' && x.fecha);
  const e1rm = x => (Number(x.carga_kg) > 0 && x.reps ? Number(x.carga_kg) * (1 + x.reps / 30) : 0);
  const mejor = (id, desde, hasta) => Math.max(0, ...trabajo.filter(x => x.ejercicio_id === id && x.fecha >= desde && x.fecha < hasta).map(e1rm));
  const estancado = id => { const a = mejor(id, sumarDias(hoy, -28), hoy), b = mejor(id, sumarDias(hoy, -56), sumarDias(hoy, -28)); return a > 0 && b > 0 && a <= b * 1.01; };
  const LASTRE = { dominadas: 'dominadas_lastre', dominadas_supinas: 'dominadas_supinas_lastre' };
  const pesados = new Set(); // básicos estancados que van en un rango más pesado (se cuentan en la justificación)
  const pideLastre = id => new Set(trabajo.filter(x => x.ejercicio_id === id && x.fecha >= sumarDias(hoy, -42) && !(Number(x.carga_kg) > 0) && x.reps >= 12).map(x => x.fecha)).size >= 2;

  const usadosSemana = new Map();
  // Con foco en los días de pierna o de tren superior, ningún ejercicio (ni otro de su mismo movimiento) se repite en la
  // semana (pedido de una persona de la beta, 15 de diciembre de 2026: "no me tires los mismos ejercicios 2 veces a la
  // semana"). Mientras se arma la semana mira lo elegido; después, lo que quedó en cada día. Si no hay otro, el hueco
  // principal o fijo usa el que haya, y los demás quedan vacíos. Con 6 días no cuenta: empuje, tirón y pierna van dos
  // veces por diseño, y sin repetir el segundo día de cada uno se queda sin con qué.
  const sinRepetir = plantillas.length <= 5 && plantillas.some(t => ['pierna_posterior', 'pierna_anterior', 'torso_empuje', 'torso_tiron'].includes(t));
  let semanaArmada = /** @type {any[] | null} */ (null);
  const enLaSemana = () => (semanaArmada ? semanaArmada.flatMap(x => x.ejercicios.map(e => e.ejercicio_id)) : [...usadosSemana.keys()]);
  const repiteSemana = e => { const ids = enLaSemana(); return ids.some(id => id === e.id || mismoMovimiento(id, e.id)); };
  const tecnica = r.tecnica || {};
  const elegir = (patron, usadosDia, prioridad = 3, fijo = null) => {
    const tecnicaFloja = ['no', 'mas_o_menos'].includes(tecnica[TECNICA_DE[patron]]);
    const posibles = indice.ejercicios.filter(e => e.patron === patron && tieneEquipo(e, equipo)
      && nivelAlcanza(d.nivel, e.nivel_minimo) && !prohibidos.has(e.id)
      && !cargaZonaBloqueada(e, bloqueadas) && !usadosDia.has(e.id)
      // Nunca dos del mismo movimiento el mismo día (nucleo/movimientos.js): lateral en polea a uno y a dos brazos es repetir.
      && ![...usadosDia].some(id => mismoMovimiento(id, e.id)));
    const nuevos = sinRepetir ? posibles.filter(e => !repiteSemana(e)) : posibles;
    const exactosDe = l => (fijo ? l.filter(e => FIJOS[fijo].includes(e.id)) : []);
    const exactos = exactosDe(nuevos).length ? exactosDe(nuevos) : exactosDe(posibles);
    const cand = exactos.length ? exactos : nuevos.length || !(fijo || prioridad === 1) ? nuevos : posibles;
    if (!cand.length) return null;
    const puntaje = e => {
      let p = e.preferencia * 10;
      // Un favorito va siempre en la semana, pero si no trabaja una prioridad no ocupa más de dos días.
      if (preferidos.has(e.id) && !((usadosSemana.get(e.id) || 0) >= 2 && d.musculos_prioridad.length && !e.musculos_primarios.some(m => d.musculos_prioridad.includes(m)))) p -= 100;
      p -= Math.min(20, usoHistorial.get(e.id) || 0);
      if (tecnicaFloja && e.equipamiento.includes('barra_rack')) p += 15;
      // "Dominadas o jalón" en "no lo he hecho" o "más o menos": jalón o asistidas antes que colgarse sin ayuda (el
      // cuestionario promete una variante más fácil de aprender; antes salían dominadas 4 × 6 a 10 sin ayuda). Con
      // historial pesa menos: quien ya las hace las sigue teniendo.
      if (tecnicaFloja && DOMINADA_SIN_AYUDA.has(e.id)) p += 15;
      // Variedad entre los días A y B del mismo tipo: otro remo, otro press (pesa más que la costumbre del historial).
      if (r.rotacion !== 'mismos' && usadosSemana.has(e.id) && !favoritos.has(e.id)) p += 22;
      if (LASTRE[e.id] && pideLastre(e.id)) p += 30;
      // Quien hace 12 o más dominadas sin peso no necesita la versión asistida (salía en el día B por variedad).
      if (esAsistido(e) && Object.keys(LASTRE).some(pideLastre)) p += 40;
      if (Object.entries(LASTRE).some(([base, l]) => l === e.id && pideLastre(base))) p -= 30;
      if (r.rotacion === 'variar' && usadosSemana.has(e.id)) p += 10;
      // Variedad entre bloques: con "variar" cambian los que se puede; con "algunos", solo los complementarios (los
      // principales se mantienen para comparar el progreso). Pesa más que la costumbre del historial (hasta 20).
      if (anteriores?.has(e.id) && !favoritos.has(e.id) && (r.rotacion === 'variar' || (r.rotacion === 'algunos' && prioridad > 1))) p += 25;
      return p;
    };
    // El cambio fijo va en el lugar del que salió; si ya está hoy (o su mismo movimiento), se pasa al siguiente candidato:
    // nunca vuelve el que se sacó mientras su reemplazo se pueda hacer.
    for (const e of cand.sort((a, b) => puntaje(a) - puntaje(b) || a.id.localeCompare(b.id))) {
      const fijo = fijoDe(e.id);
      if (!fijo) return e;
      if (!usadosDia.has(fijo.id) && ![...usadosDia].some(id => mismoMovimiento(id, fijo.id)) && !(sinRepetir && fijo.id !== e.id && repiteSemana(fijo))) return fijo;
    }
    return null;
  };

  // Para el peso cuentan las últimas 8 semanas, hoy incluido, o la última vez marcada como antigua (registrosParaCarga):
  // antes contaba todo el historial, y un récord de hace un año mandaba sobre cómo viene ahora.
  const historialDe = id => registrosParaCarga(historial, id, hoy ? sumarDias(hoy, 1) : null);
  const cargasRef = (r.cargas_referencia || []).map(c => ({ ejercicio_id: c.ejercicio_id, carga_kg: c.peso_kg, reps: c.repeticiones, rir: 2 }));
  /** Un ejercicio del plan con su prescripción y, si hay historial, su carga inicial. */
  const armar = (ej, prioridad, orden, principal = false) => {
    const pr = prescripcion(ej, prioridad, d);
    // El primer básico de cada día: con nivel avanzado, 4 series; si está estancado, un rango más pesado (5 a 8).
    if (principal && pr.unidad === 'reps') {
      if (d.nivel === 'avanzado') pr.series = Math.max(pr.series, 4);
      if (estancado(ej.id) && pr.reps_max > 8) { pr.reps_min = 5; pr.reps_max = 8; pesados.add(ej.nombre); }
    }
    const inc = incrementoPara(ej, lugar);
    // En los asistidos el peso es la ayuda: se parte con la de la última vez (el máximo estimado no aplica).
    const asistido = esAsistido(ej);
    const carga = cargaSugerida({ e: pr, ej, lugar,
      registros: asistido ? historialDe(ej.id) : [...historialDe(ej.id), ...cargasRef.filter(c => c.ejercicio_id === ej.id)] });
    return {
      ejercicio_id: ej.id, nombre: ej.nombre, orden, prioridad, ...pr, carga_kg: carga,
      nota: carga == null && pr.unidad === 'reps' && inc
        ? asistido
          ? `Elige la ayuda de la máquina con la que te sobren ${pr.rir} repeticiones en la última serie. Anótala y la app la ajusta desde ahí.`
          : `Elige un peso con el que te sobren ${pr.rir} repeticiones en la última serie. Anótalo y la app lo ajusta desde ahí.`
        : null,
    };
  };

  const fijos = new Set();
  // Lo que trabajan los días de al lado que no son de cuerpo completo (para llenar un día de cuerpo completo).
  const vecinoEspecifico = i => m => plantillas.reduce((a, t, j) => a + (j !== i && !String(t).startsWith('cuerpo') && seguidos(diaDe[i], diaDe[j]) ? cargaPlantilla(t).get(m) || 0 : 0), 0);
  const plantillaDias = plantillas.map((t, i) => {
    const propios = [...PLANTILLAS[t].huecos, ...(extras.get(t) || [])];
    const huecos = String(t).startsWith('cuerpo') ? sinRepetirVecino(propios, vecinoEspecifico(i)) : propios;
    const usadosDia = new Set();
    let ejercicios = [];
    for (const [patron, prioridad, fijo] of huecos.sort((a, b) => a[1] - b[1])) {
      const ej = elegir(patron, usadosDia, prioridad, fijo);
      if (!ej) continue;
      if (fijo) fijos.add(ej.id);
      usadosDia.add(ej.id);
      usadosSemana.set(ej.id, (usadosSemana.get(ej.id) || 0) + 1);
      ejercicios.push({ ej, prioridad });
    }
    // Sesiones cortas (60 minutos o menos): los accesorios de músculos distintos van de a dos en superserie (bíceps
    // con tríceps, hombro con core), con un descanso por vuelta. Ocupan un solo lugar de la sesión, así un torso de
    // una hora no se queda sin brazos ni hombro. Los principales siguen en series normales, con su descanso completo.
    if (d.duracion_min <= 60) emparejarAccesorios(ejercicios);
    // Lo que no cabe en el tiempo disponible se va desde la prioridad más baja (una superserie cuenta como un lugar).
    let lugares = 0;
    ejercicios = ejercicios.filter((x, k) => {
      // El primer core del día no ocupa lugar: va en todas las sesiones, y el tiempo decide después (lo acorta, no lo saca).
      if (x.ej.tipo === 'core' && !ejercicios.slice(0, k).some(y => y.ej.tipo === 'core')) return true;
      const compañero = x.superserie && ejercicios.findIndex((y, j) => j !== k && y.superserie === x.superserie);
      if (!(x.superserie && compañero >= 0 && compañero < k)) lugares++;
      return lugares <= d.ejercicios_por_sesion;
    });
    // Entre básicos de la misma prioridad va primero el que la persona más ha entrenado (su principal, como la banca).
    // En la semana repartida, antes que eso, el que trabaja una prioridad: el día de torso parte por espalda si lo es.
    const alFinal = x => (repartida && !x.ej.musculos_primarios.some(m => d.musculos_prioridad.includes(m)) ? 1 : 0);
    ejercicios.sort((a, b) => a.prioridad - b.prioridad || TIPO_ORDEN[a.ej.tipo] - TIPO_ORDEN[b.ej.tipo]
      || (a.prioridad === 1 ? alFinal(a) - alFinal(b) : 0)
      || (a.prioridad === 1 ? (usoHistorial.get(b.ej.id) || 0) - (usoHistorial.get(a.ej.id) || 0) : 0));
    ejercicios = juntarSuperseries(ejercicios);
    return {
      plantilla: t, foco: PLANTILLAS[t].foco, dia_semana: diaDe[i], firme: !opcionales.has(i),
      ejercicios: ejercicios.map(({ ej, prioridad, superserie }, orden) => ({ ...armar(ej, prioridad, orden, orden === 0 && prioridad === 1 && ej.tipo === 'compuesto'), ...(superserie ? { superserie } : {}) })),
    };
  });

  for (const id of fijos) favoritos.add(id);
  semanaArmada = plantillaDias;

  // Favoritos: si se pueden hacer y no quedaron en la semana (dos favoritos del mismo movimiento, o un movimiento
  // que la semana no tiene), entran en lugar de un ejercicio parecido o se suman al día que más los necesita.
  const sePuede = ej => ej && ej.tipo !== 'cardio' && tieneEquipo(ej, equipo) && nivelAlcanza(d.nivel, ej.nivel_minimo)
    && !prohibidos.has(ej.id) && !cargaZonaBloqueada(ej, bloqueadas);
  for (const id of favoritos) {
    const ej = indice.porId.get(id);
    if (!sePuede(ej) || plantillaDias.some(x => x.ejercicios.some(e => e.ejercicio_id === id))) continue;
    // En los días con foco, un favorito no entra al día que no trabaja su músculo (un step up, que es de cuádriceps, no va
    // al día de solo glúteo y femoral), y si el movimiento fijo de la semana ya ocupa su hueco, el fijo lo reemplaza: con
    // los días de pierna con foco, las búlgaras van en lugar del step up (decisión del 15 de diciembre de 2026, el pedido
    // más nuevo de la segunda persona de la beta fija las búlgaras y deja el primer día de pierna sin cuádriceps).
    const permitidos = plantillaDias.filter(x => !(NO_VAN[x.plantilla] || []).some(m => ej.musculos_primarios.includes(m)));
    const conFoco = plantillaDias.some(x => NO_VAN[x.plantilla]);
    if (conFoco && plantillaDias.some(x => x.ejercicios.some(e => fijos.has(e.ejercicio_id) && indice.porId.get(e.ejercicio_id)?.patron === ej.patron))) continue;
    if (!permitidos.length) continue;
    const parecido = (e, criterio) => !favoritos.has(e.ejercicio_id) && criterio(indice.porId.get(e.ejercicio_id));
    const reemplazo = [e2 => e2.patron === ej.patron, e2 => e2.musculos_primarios.some(m => ej.musculos_primarios.includes(m)) && e2.tipo === ej.tipo]
      .map(c => permitidos.flatMap(x => x.ejercicios.filter(e => parecido(e, c) && !x.ejercicios.some(y => y.ejercicio_id === id)).map(e => ({ x, e }))))
      .find(l => l.length);
    if (reemplazo) {
      const { x, e } = reemplazo.sort((a, b) => b.e.prioridad - a.e.prioridad)[0];
      x.ejercicios[x.ejercicios.indexOf(e)] = armar(ej, e.prioridad, e.orden);
    } else {
      const x = [...permitidos].sort((a, b) => a.ejercicios.length - b.ejercicios.length)[0];
      x.ejercicios.push(armar(ej, 2, x.ejercicios.length));
      x.ejercicios.sort((a, b) => a.prioridad - b.prioridad || TIPO_ORDEN[indice.porId.get(a.ejercicio_id).tipo] - TIPO_ORDEN[indice.porId.get(b.ejercicio_id).tipo]);
    }
  }

  // Un día que la lesión dejó sin ejercicios grandes (por ejemplo, empuje con el hombro lesionado) suma básicos de espalda
  // y pierna permitidos: antes quedaban días de 23 minutos con tríceps y core.
  const adaptados = [];
  for (const x of plantillaDias) {
    if (!bloqueadas.size || x.ejercicios.some(e => indice.porId.get(e.ejercicio_id)?.tipo === 'compuesto')) continue;
    for (const patron of ['tiron_horizontal', 'sentadilla', 'bisagra', 'tiron_vertical', 'unilateral_pierna', 'extension_cadera']) {
      if (x.ejercicios.filter(e => indice.porId.get(e.ejercicio_id)?.tipo === 'compuesto').length >= 3) break;
      const ej = elegir(patron, new Set(x.ejercicios.map(e => e.ejercicio_id)), 2);
      if (!ej || ej.tipo !== 'compuesto') continue;
      usadosSemana.set(ej.id, (usadosSemana.get(ej.id) || 0) + 1);
      x.ejercicios.push(armar(ej, 2, x.ejercicios.length));
    }
    if (x.ejercicios.some(e => indice.porId.get(e.ejercicio_id)?.tipo === 'compuesto')) {
      x.ejercicios.sort((a, b) => a.prioridad - b.prioridad || TIPO_ORDEN[indice.porId.get(a.ejercicio_id).tipo] - TIPO_ORDEN[indice.porId.get(b.ejercicio_id).tipo]);
      x.ejercicios.forEach((e, i) => { e.orden = i; });
      adaptados.push(x.foco);
    }
  }
  // Lo que entró por otro camino (favoritos, días adaptados) también respeta los cambios fijos.
  for (const x of plantillaDias) {
    x.ejercicios = x.ejercicios.map(e => {
      const fijo = fijoDe(e.ejercicio_id);
      if (!fijo || x.ejercicios.some(y => y.ejercicio_id === fijo.id)) return e;
      return { ...armar(fijo, e.prioridad, e.orden), ...(e.superserie ? { superserie: e.superserie } : {}) };
    });
  }
  // El primer básico de cada día (prioridad 1 y compuesto): los recortes de volumen y de tiempo lo tocan al último, para
  // que no quede con menos series que los accesorios (y la justificación diga lo que el plan hace).
  const principalDe = new Map(plantillaDias.map(x => { const e = x.ejercicios[0]; return [x.plantilla, e && e.prioridad === 1 && indice.porId.get(e.ejercicio_id)?.tipo === 'compuesto' ? e.ejercicio_id : null]; }));
  const esPrincipal = (x, e) => principalDe.get(x.plantilla) === e.ejercicio_id;
  const esBasico = e => e.prioridad === 1 && indice.porId.get(e.ejercicio_id)?.tipo === 'compuesto';
  const esPrincipalGluteo = e => (PRINCIPALES_GLUTEO.has(e.ejercicio_id) ? 1 : 0);

  // Core: uno por sesión, en todas (dos si el core es prioritario, o un favorito). Antes eran 4 a la semana y los días
  // con más ejercicios se quedaban sin core. Con 5 o más días va en 2 series, para que no sume más que la espalda.
  const esCoreEj = e => indice.porId.get(e.ejercicio_id)?.tipo === 'core';
  const coreLibre = e => esCoreEj(e) && !favoritos.has(e.ejercicio_id);
  const maxCore = (r.musculos_prioridad || []).includes('core') ? 2 : 1;
  for (const x of plantillaDias) {
    while (x.ejercicios.filter(coreLibre).length > maxCore) x.ejercicios = x.ejercicios.filter(e => e !== [...x.ejercicios].reverse().find(coreLibre));
    if (plantillaDias.length >= 5) for (const e of x.ejercicios.filter(coreLibre)) e.series = Math.min(e.series, 2);
  }
  // El único core del día: los recortes de tiempo lo tratan como algo entre los accesorios y los básicos.
  const unicoCore = (lista, e) => esCoreEj(e) && lista.filter(esCoreEj).length === 1;

  // Ajuste de volumen: subir a los músculos prioritarios hasta el tope del rango y no pasarse en ninguno.
  const porId = indice.porId;
  const [lo, hi] = d.series_rango;
  const conSemana = plantillaDias.map(x => ({ ...x, semana: 1 }));
  semanaArmada = conSemana; // desde aquí los cambios van en esta copia
  const CONTADOS = ['femoral', 'gluteo', 'cuadriceps', 'aductor_abductor', 'espalda', 'pecho', 'hombro', 'biceps', 'triceps'];
  const tope = hi + 2, duro = hi + 4; // sobre `duro` el validador rechaza el plan
  // Con los días de pierna con foco, el glúteo llega hasta el límite duro (20 series con el rango de 10 a 16; 17 con el
  // ajuste por mal sueño): así el día de glúteo y femoral lleva el hip thrust en 4 series y la semana unas 20 de glúteo,
  // como propuso la revisión del 16 de diciembre de 2026 y aceptó la segunda cuenta (12 a 20 series por semana tienen
  // respaldo en los estudios). Los demás músculos, el tope de siempre.
  const topeDe = m => (m === 'gluteo' && conFoco ? duro : tope);
  const prioritario = m => d.musculos_prioridad.includes(m);
  const aporta = (e, m) => { const ej = porId.get(e.ejercicio_id); return ej.musculos_primarios.includes(m) ? 1 : ej.musculos_secundarios.includes(m) ? 0.5 : 0; };
  const tocan = m => conSemana.flatMap(x => x.ejercicios.map(e => ({ x, e }))).filter(({ e }) => aporta(e, m) > 0);
  // Para el tope del hombro cuenta solo lo que lo trabaja como principal: el hombro de cada press es la parte de
  // adelante, y por él se recortaban las laterales y el posterior (Francisco, 4 de noviembre de 2026).
  const volumenTope = () => volumenParaTopes(conSemana, porId);
  const trabajan = m => tocan(m).filter(({ e }) => aporta(e, m) === 1);
  const fav = ({ e }) => favoritos.has(e.ejercicio_id);
  // 1. Recortar lo que pasa el tope, también lo que llega por músculos secundarios (el hombro en cada press):
  //    primero series de lo que no es favorito, después sacar lo menos prioritario, al final series de favoritos.
  //    Si aun así queda sobre el límite duro, se baja hasta 2 series y se sacan ejercicios principales repetidos.
  const atascados = new Set(); // lo que no se puede recortar más (todo es favorito): se sigue con los demás músculos
  for (let vuelta = 0; vuelta < 400; vuelta++) {
    const v = volumenTope();
    const m = CONTADOS.find(k => (v[k] || 0) > topeDe(k) && !atascados.has(k));
    if (!m) break;
    // Con los días de pierna con foco, el glúteo se recorta al revés (16 de diciembre de 2026): primero lo que lo trabaja
    // como secundario (abductora, extensión lumbar) y los accesorios, y al último los principales (hip thrust, peso
    // muerto, patada, sentadilla, prensa, búlgaras), que quedan con al menos 3 series mientras el glúteo no pase el límite
    // duro, y no se sacan. Antes bajaba primero lo que más aporta, y el día de glúteo quedaba con hip thrust, rumano y
    // patada en 2 series y la abductora en 4. Sin foco, el orden de siempre.
    const gluteo = m === 'gluteo' && conFoco, protegido = e => gluteo && esPrincipalGluteo(e);
    const orden = gluteo
      ? (a, b) => aporta(a.e, m) - aporta(b.e, m) || esPrincipalGluteo(a.e) - esPrincipalGluteo(b.e) || b.e.prioridad - a.e.prioridad
      : (a, b) => aporta(b.e, m) - aporta(a.e, m) || b.e.prioridad - a.e.prioridad;
    const piso = x => (protegido(x.e) && (v[m] || 0) <= duro ? 3 : 2);
    const t = m === 'hombro' ? tocan(m).filter(({ e }) => aporta(e, m) === 1) : tocan(m);
    // Un básico de prioridad 1 no baja de 3 series por aquí (ni el primero del día de las suyas): antes se sacaba un
    // accesorio que también cuenta para el músculo.
    const serieNoFav = t.filter(x => !fav(x) && x.e.series > piso(x) && !esPrincipal(x.x, x.e) && !(esBasico(x.e) && x.e.series <= 3)).sort(orden)[0];
    const sobra = t.filter(x => !fav(x) && x.e.prioridad >= 2 && x.x.ejercicios.length > 2 && !protegido(x.e))
      .sort((a, b) => b.e.prioridad - a.e.prioridad || (gluteo ? aporta(a.e, m) - aporta(b.e, m) : aporta(b.e, m) - aporta(a.e, m)))[0];
    const serieFav = t.filter(x => fav(x) && x.e.series > piso(x)).sort(orden)[0];
    // Nunca a 1 serie: casi no aporta. En la beta de pruebas, una prensa de principiante quedaba en 1 serie con la
    // extensión de cuádriceps en 4. Si con 2 series sigue sobre el límite, se saca un ejercicio (duro2).
    const duro1 = (v[m] || 0) > duro && t.filter(x => !fav(x) && x.e.series > 2).sort(orden)[0];
    const duro2 = (v[m] || 0) > duro && t.filter(x => !fav(x) && x.x.ejercicios.length > 2).sort(orden)[0];
    // Un movimiento fijo de los días de pierna con foco sale solo si el músculo sigue sobre el límite (quien empieza tiene
    // 12 series de glúteo como máximo, y con los fijos en 2 series suma 13). Uno elegido como favorito, no.
    const deMas = (v[m] || 0) > duro && t.filter(x => fijos.has(x.e.ejercicio_id) && !preferidos.has(x.e.ejercicio_id) && x.e.prioridad >= 2 && x.x.ejercicios.length > 2).sort(orden)[0];
    if (serieNoFav) serieNoFav.e.series--;
    else if (sobra) sobra.x.ejercicios = sobra.x.ejercicios.filter(e => e !== sobra.e);
    else if (serieFav) serieFav.e.series--;
    else if (duro1) duro1.e.series--;
    else if (duro2) duro2.x.ejercicios = duro2.x.ejercicios.filter(e => e !== duro2.e);
    else if (deMas) { deMas.x.ejercicios = deMas.x.ejercicios.filter(e => e !== deMas.e); favoritos.delete(deMas.e.ejercicio_id); }
    else atascados.add(m);
  }
  // Con foco, el principal del día de glúteo y femoral (el hip thrust) va con 4 series mientras ningún músculo que trabaja
  // pase su tope: es el ejercicio que más glúteo carga, y la propuesta aceptada el 16 de diciembre de 2026 lo pone en 4.
  if (conFoco) {
    for (const x of conSemana.filter(y => y.plantilla === 'pierna_posterior')) {
      const e = x.ejercicios.find(y => esPrincipal(x, y));
      if (!e || !esPrincipalGluteo(e)) continue;
      // Si no cabe, se hace lugar con lo que trabaja el glúteo sin ser principal (la abductora, de 3 a 2 series).
      const ej = porId.get(e.ejercicio_id), pasa = () => ej.musculos_primarios.filter(k => CONTADOS.includes(k)).some(k => (volumenTope()[k] || 0) + 1 > topeDe(k));
      const lugar = () => tocan('gluteo').filter(y => !esPrincipalGluteo(y.e) && y.e.series > 2 && !esPrincipal(y.x, y.e))
        .sort((a, b) => aporta(a.e, 'gluteo') - aporta(b.e, 'gluteo') || b.e.prioridad - a.e.prioridad)[0];
      // De a una serie, hasta 4: quien empieza parte con 2 y no salta a 4 de una vez si el glúteo no da para tanto.
      while (e.series < 4) {
        const bajados = [];
        for (let y = pasa() && lugar(); y; y = pasa() && lugar()) { y.e.series--; bajados.push(y.e); }
        if (pasa()) { bajados.forEach(y => y.series++); break; } // no alcanzó: queda como estaba
        e.series++;
      }
    }
  }
  const agregadas = new Map(); // ejercicios sumados por zona prioritaria: primero uno a cada una, después un segundo
  let limiteExtra = 1;
  // 2. Subir lo que falta: hasta el piso, o hasta el tope del rango si es prioritario. Una zona prioritaria puede
  //    llegar más alto que las demás; las no prioritarias no pasan el tope de su rango.
  for (let vuelta = 0; vuelta < 200; vuelta++) {
    const v = volumenSemanal(conSemana, porId);
    let cambio = false;
    for (const m of CONTADOS) {
      const meta = prioritario(m) ? hi : lo;
      if ((v[m] || 0) >= meta) continue;
      const cabe = ({ e }) => {
        const ej = porId.get(e.ejercicio_id);
        return e.series < 4 && [...ej.musculos_primarios, ...ej.musculos_secundarios]
          .every(k => !CONTADOS.includes(k) || (v[k] || 0) + (ej.musculos_primarios.includes(k) ? 1 : 0.5) <= (prioritario(k) ? topeDe(k) : hi));
      };
      const c = trabajan(m).filter(cabe).sort((a, b) => a.e.prioridad - b.e.prioridad)[0];
      if (c) { c.e.series++; cambio = true; break; }
      // Una zona prioritaria sin ejercicio que pueda crecer: se suma uno para ella en el día con más tiempo libre.
      // Si no hay tiempo en ningún día, ocupa el lugar de un accesorio que no es favorito ni trabaja otra prioridad.
      if (prioritario(m) && EXTRA_POR_MUSCULO[m] && !(conFoco && SIN_EXTRA_CON_FOCO.has(m)) && (agregadas.get(m) || 0) < limiteExtra) {
        agregadas.set(m, (agregadas.get(m) || 0) + 1);
        // Primero los días que ya trabajan esa zona (la extensión de rodilla va en un día de pierna).
        // Y no dos del mismo movimiento el mismo día.
        const yaTiene = x => (x.ejercicios.some(e => porId.get(e.ejercicio_id).patron === EXTRA_POR_MUSCULO[m]) ? 1 : 0);
        const laTrabaja = x => (x.ejercicios.some(e => aporta(e, m) > 0) ? 0 : 1);
        const dias = conSemana.filter(x => puede(m, x.plantilla)).sort((a, b) => yaTiene(a) - yaTiene(b) || laTrabaja(a) - laTrabaja(b) || estimar(a.ejercicios) - estimar(b.ejercicios));
        for (const reemplazar of [false, true]) {
          for (const x of dias) {
            const ej = elegir(EXTRA_POR_MUSCULO[m], new Set(x.ejercicios.map(e => e.ejercicio_id)));
            if (!ej || !ej.musculos_primarios.includes(m) || !cabe({ e: { ejercicio_id: ej.id, series: 2 } })) continue;
            const nuevo = { ...armar(ej, 2, x.ejercicios.length), series: 2 };
            const sale = reemplazar && x.ejercicios.filter(e => e.prioridad >= 2 && !favoritos.has(e.ejercicio_id) && !unicoCore(x.ejercicios, e)
              && !porId.get(e.ejercicio_id).musculos_primarios.some(prioritario)).sort((a, b) => b.prioridad - a.prioridad || b.orden - a.orden)[0];
            if (reemplazar && !sale) continue;
            const quedan = x.ejercicios.filter(e => e !== sale);
            // Sumar tiene que caber en el tiempo; reemplazar, al menos no alargar la sesión.
            const tope = reemplazar ? Math.max(estimar(x.ejercicios), d.duracion_min * 1.1) : d.duracion_min * 1.1;
            if (estimar([...quedan, nuevo]) > tope) continue;
            x.ejercicios = [...quedan, { ...nuevo, series: reemplazar ? Math.max(2, sale.series) : 2 }];
            cambio = true;
            break;
          }
          if (cambio) break;
        }
        if (cambio) break;
      }
    }
    if (!cambio && limiteExtra < 2) { limiteExtra = 2; continue; }
    if (!cambio) break;
  }

  // Si una sesión no cabe en el tiempo, se va sacando lo que menos cuesta perder, de a una serie o un ejercicio:
  // primero series de lo que no es favorito ni trabaja una zona prioritaria, después esos ejercicios, y recién
  // ahí series de lo prioritario y de los favoritos. Un ejercicio se saca antes de dejarlo en 2 series si no
  // importa, pero no el último de la semana para una zona grande o prioritaria (que no quede sin espalda).
  // Si aun así no cabe: descansos más cortos y, al final, menos ejercicios.
  const importa = e => (favoritos.has(e.ejercicio_id) ? 2 : 0) + (porId.get(e.ejercicio_id).musculos_primarios.some(prioritario) ? 1 : 0);
  const GRANDES = ['espalda', 'pecho', 'cuadriceps', 'gluteo', 'femoral', 'hombro'];
  const ultimo = e => porId.get(e.ejercicio_id).musculos_primarios.some(m => (GRANDES.includes(m) || prioritario(m))
    && conSemana.reduce((n, x) => n + x.ejercicios.filter(y => porId.get(y.ejercicio_id).musculos_primarios.includes(m)).length, 0) === 1);
  for (const x of conSemana) {
    const sobra = () => estimar(x.ejercicios) > d.duracion_min * 1.1;
    // Lo que deja un músculo bajo el piso de su rango cuesta más: así se recorta primero lo que sobra (por ejemplo, un
    // segundo remo de una prioridad que ya está en su tope) antes que los brazos o los aductores.
    const acciones = () => { const v = volumenSemanal(conSemana, porId); const bajoPiso = (e, n) => porId.get(e.ejercicio_id).musculos_primarios.some(k => CONTADOS.includes(k) && (v[k] || 0) - n < lo); return x.ejercicios.flatMap(e => [
      ...(e.series > 2 ? [{ e, costo: importa(e) + (e.series <= 3 ? 1 : 0) + (esPrincipal(x, e) && e.series > 3 && d.nivel === 'avanzado' ? 2 : esBasico(e) && e.series <= 3 ? 1 : 0) + (bajoPiso(e, 1) ? 1 : 0), hacer: () => { e.series--; } }] : []),
      ...(x.ejercicios.length > 2 ? [{ e, costo: importa(e) + 1.5 + (ultimo(e) ? 3 : 0) + (esBasico(e) ? 1.5 : 0) + (bajoPiso(e, e.series) ? 2 : 0) + (favoritos.has(e.ejercicio_id) ? 3 : 0) + (unicoCore(x.ejercicios, e) ? 4 : 0), hacer: () => { x.ejercicios = x.ejercicios.filter(y => y !== e); } }] : []),
    ]).sort((a, b) => a.costo - b.costo || b.e.prioridad - a.e.prioridad || b.e.orden - a.e.orden); };
    while (sobra()) { const [a] = acciones(); if (!a) break; a.hacer(); }
    for (const e of x.ejercicios) if (sobra()) e.descanso_seg = Math.min(e.descanso_seg, 90);
    const prio = e => (unicoCore(x.ejercicios, e) ? 1.5 : e.prioridad);
    const menor = () => [...x.ejercicios].sort((a, b) => importa(a) - importa(b) || prio(b) - prio(a) || b.orden - a.orden)[0];
    while (sobra() && x.ejercicios.length > 1) x.ejercicios = x.ejercicios.filter(y => y !== menor());
  }

  // Después de recortar por tiempo, una zona prioritaria no puede quedar con menos series que el promedio de las que
  // no lo son: se le devuelven series, o un ejercicio, en los días donde todavía queda tiempo.
  const cabeTiempo = (x, extra) => estimar([...x.ejercicios, ...extra]) <= d.duracion_min * 1.1;
  for (let vuelta = 0; vuelta < 40; vuelta++) {
    const v = volumenSemanal(conSemana, porId);
    const resto = CONTADOS.filter(k => !prioritario(k) && v[k]);
    const prom = resto.reduce((a, k) => a + v[k], 0) / (resto.length || 1);
    const m = CONTADOS.find(k => prioritario(k) && (v[k] || 0) > 0 && v[k] < prom && v[k] < tope);
    if (!m) break;
    const enTope = id => { const ej = porId.get(id); return [...ej.musculos_primarios, ...ej.musculos_secundarios]
      .some(k => CONTADOS.includes(k) && (v[k] || 0) + (ej.musculos_primarios.includes(k) ? 1 : 0.5) > (prioritario(k) ? tope : hi)); };
    const crece = trabajan(m).find(({ x, e }) => e.series < 4 && !enTope(e.ejercicio_id) && cabeTiempo(x, [{ ...e, series: 1 }]));
    if (crece) { crece.e.series++; continue; }
    let puesto = false;
    for (const x of conSemana.filter(y => puede(m, y.plantilla))) {
      const ej = EXTRA_POR_MUSCULO[m] && !(conFoco && SIN_EXTRA_CON_FOCO.has(m)) && elegir(EXTRA_POR_MUSCULO[m], new Set(x.ejercicios.map(e => e.ejercicio_id)));
      if (!ej || !ej.musculos_primarios.includes(m) || enTope(ej.id)) continue;
      const nuevo = { ...armar(ej, 2, x.ejercicios.length), series: 2 };
      if (!cabeTiempo(x, [nuevo])) continue;
      x.ejercicios.push(nuevo);
      puesto = true;
      break;
    }
    if (!puesto) break;
  }
  // Pantorrilla como prioridad: al menos una vez por semana, en un día de pierna. Va en los huecos de menor prioridad, así
  // que el tope de ejercicios la dejaba siempre fuera y elegirla no cambiaba nada (8 de diciembre de 2026). Si no cabe,
  // ocupa el lugar de un accesorio cuyo músculo se trabaja con otro ejercicio en la semana, mejor si es el mismo día.
  const musculosDe = e => porId.get(e.ejercicio_id).musculos_primarios;
  if (prioritario('pantorrilla') && !conSemana.some(x => x.ejercicios.some(e => musculosDe(e).includes('pantorrilla')))) {
    const otros = (lista, e) => lista.some(y => y !== e && musculosDe(y).some(m => musculosDe(e).includes(m)));
    const todos = conSemana.flatMap(x => x.ejercicios);
    const opciones = conSemana.filter(x => puede('pantorrilla', x.plantilla) && x.ejercicios.some(e => musculosDe(e).some(m => ['cuadriceps', 'femoral', 'gluteo'].includes(m)))).flatMap(x => {
      const ej = elegir('pantorrilla', new Set(x.ejercicios.map(e => e.ejercicio_id)), 2);
      if (!ej) return [];
      const nuevo = { ...armar(ej, 3, x.ejercicios.length), series: 2 };
      if (cabeTiempo(x, [nuevo])) return [{ x, nuevo, sale: null, costo: 0 }];
      return x.ejercicios.filter(e => e.prioridad >= 2 && !favoritos.has(e.ejercicio_id) && porId.get(e.ejercicio_id).tipo === 'aislamiento' && otros(todos, e))
        .map(e => ({ x, nuevo: { ...nuevo, ...(e.superserie ? { superserie: e.superserie } : {}) }, sale: e, costo: (otros(x.ejercicios, e) ? 1 : 2) * 10 + e.series }));
    });
    const [o] = opciones.sort((a, b) => a.costo - b.costo || estimar(a.x.ejercicios) - estimar(b.x.ejercicios));
    if (o) o.x.ejercicios = [...o.x.ejercicios.filter(e => e !== o.sale), o.nuevo];
  }
  // Espalda baja directa una vez por semana cuando las sesiones son de 60 minutos o más (Francisco, 10 de noviembre de
  // 2026). Antes solo venía en dos plantillas y con la prioridad más baja: en el barrido faltaba en 3 de cada 4 planes
  // de gimnasio y nunca estaba en semanas de 2 o 3 días. Va con 2 series al final del día con más holgura que no sea de
  // pierna (el día siguiente a una bisagra pesada ya la carga), si cabe sin pasarse del tiempo.
  const esLumbar = e => porId.get(e.ejercicio_id).musculos_primarios.includes('erectores');
  if (d.duracion_min >= 60 && !conSemana.some(x => x.ejercicios.some(esLumbar))) {
    const dePierna = x => (x.plantilla || '').startsWith('pierna') ? 1 : 0;
    const dias = [...conSemana].sort((a, b) => dePierna(a) - dePierna(b) || estimar(a.ejercicios) - estimar(b.ejercicios));
    // No puede dejar ningún músculo sobre el límite que el validador rechaza (también cuenta media serie para glúteo y
    // femoral, que en la mayoría de los planes ya están en su tope).
    const pasaTope = ej => {
      const v = volumenTope();
      return [...ej.musculos_primarios.map(k => [k, 1]), ...ej.musculos_secundarios.map(k => [k, 0.5])].some(([k, n]) => CONTADOS.includes(k)
        && (v[k] || 0) + n * 2 > duro);
    };
    const cabe = (x, lista) => estimar(lista, 10) <= d.duracion_min;
    for (const x of dias) {
      const ej = elegir('extension_lumbar', new Set(x.ejercicios.map(e => e.ejercicio_id)));
      if (!ej || !ej.musculos_primarios.includes('erectores')) break;
      const nuevo = { ...armar(ej, 4, x.ejercicios.length), series: 2 };
      if (pasaTope(ej) || !cabe(x, [...x.ejercicios, nuevo])) continue;
      x.ejercicios.push(nuevo);
      break;
    }
  }
  // Sesiones cortas: un músculo que quedó bajo el piso de su rango (brazos, aductores, pecho u hombro en 4 días de 45 o
  // 60 minutos) suma un accesorio de 2 series en superserie con otro accesorio del día, si cabe con el calentamiento
  // real. Antes el remo extra de una prioridad ocupaba el lugar de bíceps y tríceps y el torso quedaba sin brazos.
  if (d.duracion_min <= 60) {
    const sinLugar = new Set();
    const tipoDe = e => porId.get(e.ejercicio_id)?.tipo;
    const comparten = (a, b) => porId.get(a.ejercicio_id).musculos_primarios.some(m => porId.get(b.ejercicio_id).musculos_primarios.includes(m));
    for (let vuelta = 0; vuelta < 24; vuelta++) {
      const v = volumenSemanal(conSemana, porId);
      const m = CONTADOS.filter(k => !prioritario(k) && !sinLugar.has(k) && EXTRA_POR_MUSCULO[k] && (v[k] || 0) < lo).sort((a, b) => (v[a] || 0) - (v[b] || 0))[0];
      if (!m) break;
      let puesto = false;
      for (const x of [...conSemana].sort((a, b) => estimar(a.ejercicios) - estimar(b.ejercicios))) {
        const ej = elegir(EXTRA_POR_MUSCULO[m], new Set(x.ejercicios.map(e => e.ejercicio_id)));
        if (!ej || ej.tipo === 'compuesto' || !ej.musculos_primarios.includes(m)) continue;
        // Sin pasar el tope de otro músculo (la abductora suma glúteo).
        if ([...ej.musculos_primarios, ...ej.musculos_secundarios].some(k => k !== m && CONTADOS.includes(k) && (v[k] || 0) + (ej.musculos_primarios.includes(k) ? 2 : 1) > (prioritario(k) ? tope : hi))) continue;
        const nuevo = { ...armar(ej, 4, x.ejercicios.length), series: 2 };
        const socio = x.ejercicios.find(e => !e.superserie && ['aislamiento', 'core'].includes(tipoDe(e)) && !comparten(e, nuevo));
        const letra = 'ABCDEFGH'.split('').find(l => !x.ejercicios.some(e => e.superserie === l));
        let lista = juntarSuperseries([...x.ejercicios.map(e => (e === socio && letra ? { ...e, superserie: letra } : e)), { ...nuevo, ...(socio && letra ? { superserie: letra } : {}) }]);
        // Si no cabe, se le quita una serie (hasta cinco) a lo que tiene de sobra: más de 2 series, no es el primer
        // básico ni un básico en 3, y sus músculos siguen sobre el piso sin esa serie.
        const sobra = l => l.filter(e => e.series > 2 && !esPrincipal(x, e) && !(esBasico(e) && e.series <= 3) && !favoritos.has(e.ejercicio_id)
          && porId.get(e.ejercicio_id).musculos_primarios.every(k => !CONTADOS.includes(k) || (v[k] || 0) - 1 >= lo))
          .sort((a, b) => b.prioridad - a.prioridad || b.orden - a.orden)[0];
        for (let n = 0; n < 5 && estimar(lista, 10) > d.duracion_min; n++) {
          const e = sobra(lista);
          if (!e) break;
          lista = lista.map(y => (y === e ? { ...y, series: y.series - 1 } : y));
        }
        if (estimar(lista, 10) > d.duracion_min) continue;
        x.ejercicios = lista;
        puesto = true;
        break;
      }
      if (!puesto) sinLugar.add(m);
    }
  }
  // La única pantorrilla de la semana, si es prioridad, no es lo primero que sale al ajustar el tiempo.
  const pantorrillas = conSemana.flatMap(x => x.ejercicios).filter(e => musculosDe(e).includes('pantorrilla'));
  const unicaPantorrilla = e => prioritario('pantorrilla') && pantorrillas.length === 1 && pantorrillas[0].ejercicio_id === e.ejercicio_id;
  for (const x of conSemana) { x.ejercicios = juntarSuperseries(x.ejercicios); x.ejercicios.forEach((e, i) => { e.orden = i; }); }

  // Calendario: 4 semanas desde el próximo lunes; la cuarta es de descarga.
  const lunes = sumarDias(hoy, (8 - diaSemana(hoy)) % 7 || 0);
  const zonasCalentar = [...new Set((r.lesiones || []).filter(l => l.activa !== false && !bloqueadas.has(l.region)).map(l => l.region))];
  const cardio = cardioPara(r, indice, equipo);
  const diasPlan = [];
  for (let semana = 1; semana <= 4; semana++) {
    for (const [i, x] of conSemana.entries()) {
      const offset = (x.dia_semana === 0 ? 7 : x.dia_semana) - 1;
      // Las reglas de cada semana están en nucleo/semana-del-plan.js (reglasDeSemana y rirDeSemana): semanas de partida
      // con 3 o más de reserva; la semana 3, con experiencia, una menos (sin bajar de 1 en los compuestos, de 2 en la
      // espalda baja ni de 0 en los otros aislados, ni del mínimo del perfil); el core y lo que va en segundos no bajan.
      // Agregar un ejercicio a mano usa las mismas, así nunca se separan.
      const reglas = reglasDeSemana(semana, { semanaDescarga: 4, derivados: d });
      const descarga = reglas.descarga;
      diasPlan.push({
        fecha: sumarDias(lunes, (semana - 1) * 7 + offset), semana, plantilla: x.plantilla, foco: x.foco,
        tipo: 'entrenamiento', firme: x.firme, lugar: lugar.nombre || null,
        racional: racional(x, descarga),
        calentamiento: [
          { name: '5 minutos de cardio suave', how: 'Bicicleta, trotadora o escaladora a ritmo cómodo.' },
          { name: 'Series de aproximación del primer ejercicio', how: 'Una serie con la mitad del peso y otra con tres cuartos, pocas repeticiones.' },
          ...zonasCalentar.map(z => CALENTAMIENTO_ZONA[z]).filter(Boolean),
        ],
        cardio: cardio(x, i),
        ejercicios: descarga ? descargaDia(x.ejercicios, e => indice.porId.get(e.ejercicio_id)?.tipo === 'core', e => favoritos.has(e.ejercicio_id))
          : x.ejercicios.map(e => ({ ...e, rir: rirDeSemana(e, porId.get(e.ejercicio_id), reglas, d) })),
      });
    }
  }
  const preparar = dia => {
    dia.calentamiento = calentamientoDeSesion({ dia, porId: indice.porId, equipo, bloqueadas, minutos: d.duracion_min,
      opcionesCarga: Object.fromEntries(dia.ejercicios.map(e => { const ej = indice.porId.get(e.ejercicio_id); return [e.ejercicio_id, { incremento: ej ? incrementoPara(ej, lugar) : 2.5, barra: ej?.equipamiento.includes('barra_rack') ? 20 : 0 }]; })) });
  };
  // Lo que deja un músculo bajo el piso de su rango en la semana (los brazos de un torso de 60 minutos).
  const vSemana = volumenSemanal(conSemana, porId);
  const dejaBajoPiso = e => porId.get(e.ejercicio_id).musculos_primarios.some(k => CONTADOS.includes(k) && (vSemana[k] || 0) - e.series < lo);
  for (const dia of diasPlan) {
    preparar(dia);
    const objetivoCardio = minutosCardio(dia.cardio) || 0;
    // Recortar accesorios para respetar el tiempo; después ajustar el cardio al espacio disponible. Las pesas llenan el
    // tiempo y el cardio no les quita series: quien hace cardio (lo marcó en el cuestionario, tiene un cardio favorito o
    // lo fijó "desde hoy, siempre") lo hace encima, y la sesión dura un poco más (más abajo). Guardarle 10 minutos
    // dentro del tiempo costaba unas 20 series por semana, y Francisco prefiere una sesión más larga (4 de diciembre de
    // 2026: "no tengo problema en que mi sesión dure 120 minutos"); quien quiera otra mezcla la cambia en Ajustar tiempo.
    // Con cualquier tiempo: el cardio se incentiva, no se recorta (Francisco, 4 de diciembre de 2026).
    const encima = objetivoCardio > 0 && quiereCardio(r, indice);
    while (minutosDia({ ...dia, cardio: null }) > d.duracion_min && dia.ejercicios.length) {
      const protegido = e => (r.favoritos || []).includes(e.ejercicio_id) || (indice.porId.get(e.ejercicio_id)?.musculos_primarios || []).some(m => (r.musculos_prioridad || []).includes(m));
      const candidatos = dia.ejercicios.filter(e => !favoritos.has(e.ejercicio_id) || e.series > 2); // con 2 series, lo siguiente es sacarlo: un favorito se queda
      const resguardo = e => (protegido(e) || (principalDe.get(dia.plantilla) === e.ejercicio_id && e.series > 3 && d.nivel === 'avanzado') ? 1 : 0);
      const lista = candidatos.length ? candidatos : dia.ejercicios;
      const prio = e => (unicoCore(dia.ejercicios, e) || unicaPantorrilla(e) ? 1.5 : esLumbar(e) && d.duracion_min >= 60 ? 2.5 : e.prioridad);
      let ultimo = [...lista].sort((a, b) => resguardo(a) - resguardo(b) || prio(b) - prio(a) || b.orden - a.orden)[0];
      // Antes de sacar un básico, el único core del día o algo que deja un músculo bajo su piso, se le quita una serie a
      // otro que tenga más de 2 (el primero del día, si hace falta).
      if (ultimo.series <= 2 && (esBasico(ultimo) || unicoCore(dia.ejercicios, ultimo) || dejaBajoPiso(ultimo))) ultimo = [...lista].filter(e => e.series > 2).sort((a, b) => b.orden - a.orden)[0] || ultimo;
      // Antes que dejar un ejercicio en 1 serie (que casi no aporta), se saca.
      if (ultimo.series > 2) ultimo.series--;
      else dia.ejercicios.splice(dia.ejercicios.indexOf(ultimo), 1);
      dia.ejercicios = juntarSuperseries(dia.ejercicios);
      preparar(dia);
    }
    const disponible = Math.max(0, d.duracion_min - minutosDia({ ...dia, cardio: null }) - 2);
    // Encima de las pesas: los minutos que fijó "desde hoy, siempre" o, si no fijó nada, 10. Sin pasar el margen que el
    // validador acepta sobre el tiempo (con los minutos del modelo, como él los cuenta).
    const margen = Math.min(15, Math.max(5, Math.round(d.duracion_min * 0.2)));
    const cabeValidador = d.duracion_min + margen - duracionSesion({ ...dia, cardio: null }) - 2;
    const sobre = encima ? Math.min(r.cardio_fijo?.minutos ? objetivoCardio : Math.min(objetivoCardio, CARDIO_MINIMO), cabeValidador) : 0;
    if (encima && objetivoCardio > disponible && sobre >= 5) {
      const n = Math.max(disponible, sobre);
      // Los intervalos ("6 × 1 minuto fuerte...") no se acortan cambiando un número: pasan a ritmo cómodo.
      const simple = /^[^\d:]+ (\d+)(?: a \d+)? minutos? /.test(dia.cardio);
      if (n < objetivoCardio) dia.cardio = simple ? dia.cardio.replace(/(\d+)(?: a \d+)? minutos?/, `${n} minutos`) : `${dia.cardio.split(/\d| en intervalos|:/)[0].trim()} ${n} minutos.`;
      // Cuánto se pasa del tiempo por el cardio, para el resumen del plan (no se guarda).
      const pasa = minutosDia(dia) - d.duracion_min;
      if (pasa > 0) dia.cardio_encima = pasa;
    } else if (objetivoCardio > disponible) {
      dia.cardio = disponible >= 5 ? `${dia.cardio.split(/\d| en intervalos|:/)[0].trim()} ${disponible} minutos.` : null;
      dia.nota_cardio = 'La dosis de cardio original no cabe en este tiempo. Puedes dedicarle una sesión aparte.';
    }
  }
  for (const dia of diasPlan.filter(x => x.semana === 4)) {
    const base = diasPlan.find(x => x.semana === 1 && x.plantilla === dia.plantilla);
    dia.ejercicios = descargaDia(base.ejercicios, e => porId.get(e.ejercicio_id)?.tipo === 'core', e => favoritos.has(e.ejercicio_id));
    preparar(dia);
  }
  // El orden que la persona dejó "siempre así" para ese día (nucleo/orden-fijo.js) manda sobre el de las reglas. Va al
  // final: qué ejercicios entran y cuáles se recortan se decide igual que siempre.
  for (const dia of diasPlan) {
    const lista = enOrden(dia.ejercicios, ordenFijoDe(r, dia.plantilla));
    if (lista === dia.ejercicios) continue;
    dia.ejercicios = lista;
    dia.ejercicios.forEach((e, i) => { e.orden = i; });
    preparar(dia);
  }
  // Lo que va después de otros ejercicios del mismo músculo no rinde como fresco: su carga baja (nucleo/fatiga-sesion.js).
  for (const dia of diasPlan) dia.ejercicios = conFatigaPrevia(dia.ejercicios, porId, ej => incrementoPara(ej, lugar), esAsistido);
  diasPlan.sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  // Lo que se dice del primer básico, según cómo quedó la semana 1 después de los recortes.
  const conPrincipal = diasPlan.filter(x => x.semana === 1 && principalDe.get(x.plantilla));
  const con4 = conPrincipal.filter(x => (x.ejercicios.find(e => e.ejercicio_id === principalDe.get(x.plantilla))?.series || 0) >= 4).length;
  const fraseBasico = d.nivel !== 'avanzado' || !con4 ? '' : con4 === conPrincipal.length ? 'El primer básico de cada día lleva 4 series.'
    : `El primer básico lleva 4 series en ${con4} de los ${conPrincipal.length} días; en el resto el tiempo no alcanza.`;

  return {
    bloqueado: false,
    inicio: lunes, semanas: 4, semana_descarga: 4,
    objetivo: d.objetivo, estructura: 'fija', generado_por: 'reglas',
    lugar: lugar.nombre || null,
    justificacion: [justificacion(d, dias, plantillas, bloqueadas, opcionales),
      fraseBasico,
      adaptados.length ? `${[...new Set(adaptados)].join(' y ')} ${adaptados.length > 1 ? 'suman' : 'suma'} espalda y pierna, porque la lesión deja fuera sus ejercicios grandes.` : '',
      pesados.size ? `Sin subir en las últimas 4 semanas, van en un rango más pesado (5 a 8): ${[...pesados].join(', ')}.` : ''].filter(Boolean).join(' '),
    dias: diasPlan,
    // Solo si el reparto de la semana cambia respecto del plan anterior (y no a mitad de bloque): la app lo muestra.
    ...(reparto.cambio && !fija ? { cambio_reparto: reparto.cambio } : {}),
  };
}

/** Accesorios (no compuestos) de músculos principales distintos, de a dos, con letra de superserie. Primero bíceps con
 *  tríceps; después cualquier par que no comparta músculo. Marca cada elegido con { superserie: 'A' | 'B' ... }. */
function emparejarAccesorios(items) {
  const libres = items.filter(x => x.ej.tipo !== 'compuesto' && x.ej.tipo !== 'cardio' && !x.superserie);
  const distintos = (a, b) => !a.ej.musculos_primarios.some(m => b.ej.musculos_primarios.includes(m));
  const letras = 'ABCDEFGH';
  let n = 0;
  const unir = (a, b) => { a.superserie = b.superserie = letras[n++]; };
  const de = patron => libres.find(x => x.ej.patron === patron && !x.superserie);
  const bi = de('biceps'), tri = de('triceps');
  if (bi && tri) unir(bi, tri);
  for (const a of libres) {
    if (a.superserie) continue;
    const b = libres.find(x => x !== a && !x.superserie && distintos(a, x));
    if (b) unir(a, b);
  }
}

/** Deja cada par de superserie seguido (el segundo justo después del primero); una letra sola se quita. */
export function juntarSuperseries(lista) {
  const out = [];
  for (const x of lista) {
    if (out.includes(x)) continue;
    out.push(x);
    const otro = x.superserie && lista.find(y => y !== x && y.superserie === x.superserie);
    if (otro) out.push(otro);
  }
  const v = vueltas(lista);
  for (const x of out) if (x.superserie && !out.some(y => y !== x && y.superserie === x.superserie)) soltar(x, v.get(x.superserie));
  return out;
}

export const TEXTO_DESCARGA = 'Semana de descarga: la mitad de las series en los básicos, 2 en lo demás, y más repeticiones de reserva, con los mismos ejercicios. Sirve para llegar fresco al próximo bloque.';

/**
 * Series de un ejercicio en la descarga: la mitad, pero no menos de 2 (lo que ya era 1 queda en 1). Una serie suelta
 * casi no vale el traslado y el calentamiento de la máquina: el 5 de diciembre de 2026 la descarga de una persona de la beta tenía cuatro
 * ejercicios de 1 serie (Francisco: "es raro poner 1 sola serie"). La descarga baja igual: los básicos a la mitad y
 * todo con 2 repeticiones más de reserva.
 */
// La descarga vive en nucleo/semana-del-plan.js, con las otras reglas de la semana: agregar a mano usa las mismas.
export { seriesDescarga, comoDescarga };

/**
 * Un día pasado a descarga. Cada ejercicio como comoDescarga; si con el mínimo de 2 series el día no baja a cerca del
 * 60 % (un día de puros ejercicios de 2 series), sale entero el accesorio menos importante, nunca un principal ni el
 * único core y dejando al menos 3 ejercicios: mejor uno menos que varios de 1 serie. Si aún así no baja (pocos
 * ejercicios), lo menos importante queda en 1 serie, para que la descarga siempre tenga menos que la semana normal.
 * @param esCore (e) => si es de core; sin él no se saca ningún ejercicio entero
 * @param seQueda (e) => si no se puede sacar entero, aunque baje de series: los favoritos ("esos no se tocan nunca",
 *   11 de diciembre de 2026; antes la descarga sacaba la patada de glúteo de quien la tenía como favorita)
 */
export function descargaDia(ejercicios = [], esCore = null, seQueda = null) {
  const suma = xs => xs.reduce((a, e) => a + (Number(e.series) || 0), 0);
  const antes = suma(ejercicios), meta = Math.round(antes * 0.6);
  let lista = ejercicios.map((e, i) => ({ ...comoDescarga(e), orden: e.orden ?? i }));
  const menos = xs => [...xs].sort((a, b) => b.prioridad - a.prioridad || b.orden - a.orden);
  const sacable = () => (esCore ? menos(lista).find(e => e.prioridad >= 2 && !seQueda?.(e) && !(esCore(e) && lista.filter(esCore).length === 1)) : null);
  while (suma(lista) > meta && lista.length > 3 && sacable()) { const x = sacable(); lista = lista.filter(e => e !== x); }
  for (const e of menos(lista)) { if (antes <= 1 || suma(lista) < antes) break; if (e.series > 1) e.series--; }
  return lista.map((e, i) => ({ ...e, orden: i }));
}

function racional(x, descarga) {
  if (descarga) return TEXTO_DESCARGA;
  const prim = x.ejercicios.filter(e => e.prioridad === 1).map(e => e.nombre);
  return `${x.foco}. Lo principal es ${prim.join(' y ') || 'el primer ejercicio'}. Si falta tiempo, se salta desde el final.${x.firme ? '' : ' Este día es opcional: si no alcanzas, no se pierde nada importante.'}`;
}

const CARDIO_MINIMO = 10;
/** La persona hace cardio y lo quiere en el plan: no es solo una sugerencia por su objetivo. */
export const quiereCardio = (r, indice) => Boolean(r.cardio_fijo?.nombre) || (r.cardio_actual || []).some(c => c && c !== 'ninguno')
  || (r.favoritos || []).some(id => indice.porId.get(id)?.tipo === 'cardio');

function cardioPara(r, indice, equipo) {
  const para = r.cardio_para;
  // El cardio fijado "desde hoy, siempre" manda: la misma actividad y los mismos minutos, después de las pesas.
  const fijo = r.cardio_fijo;
  const ejFijo = fijo?.id ? indice.porId.get(fijo.id) : null;
  if (fijo?.nombre && Number.isInteger(fijo.minutos) && fijo.minutos > 0 && (!ejFijo || tieneEquipo(ejFijo, equipo))) {
    return () => `${fijo.nombre} ${fijo.minutos} minutos. Después de las pesas.`;
  }
  const hace = (r.cardio_actual || []).filter(c => c !== 'ninguno');
  // Los cardios marcados como favoritos (y que se pueden hacer ahí) mandan; si son varios, se turnan entre los días.
  const favoritos = (r.favoritos || []).map(id => indice.porId.get(id)).filter(e => e?.tipo === 'cardio' && tieneEquipo(e, equipo));
  if (!favoritos.length && !hace.length && !['bajar_grasa', 'recomposicion', 'salud'].includes(r.objetivo_principal)) return () => null;
  const comun = hace.includes('escaladora') ? 'Escaladora' : hace.includes('bici') ? 'Bicicleta' : hace.includes('trote') ? 'Trote suave' : 'Caminata inclinada';
  return (x, i) => {
    const tipo = favoritos.length ? favoritos[i % favoritos.length].nombre : comun;
    // Con la actividad que hace: "Intervalos" solo no decía en qué, y al acortarlo quedaba "Intervalos 10 minutos" (11 de
    // diciembre de 2026, en la escaladora de una persona de la beta).
    if (para === 'condicion' && x.plantilla.startsWith('torso')) return `${favoritos.length || hace.length ? `${tipo} en intervalos` : 'Intervalos'}: 6 × 1 minuto fuerte y 1 minuto suave. Después de las pesas.`;
    if (x.plantilla.startsWith('pierna')) return `${tipo} 10 minutos suave, solo para soltar.`;
    return `${tipo} 20 a 30 minutos a ritmo moderado: puedes hablar pero no cantar. Después de las pesas.`;
  };
}

export const NOMBRE_DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const NOMBRE_ZONA = {
  gluteo: 'glúteo', cuadriceps: 'cuádriceps', femoral: 'femoral', aductor_abductor: 'aductores y abductores', pecho: 'pecho',
  espalda: 'espalda', hombro: 'hombro', biceps: 'bíceps', triceps: 'tríceps', core: 'core',
  codo: 'codo', muneca: 'muñeca', lumbar: 'zona lumbar', cadera: 'cadera', rodilla: 'rodilla', tobillo: 'tobillo', cuello: 'cuello',
};
const nombres = ids => [...ids].map(z => NOMBRE_ZONA[z] || z).join(', ');

function justificacion(d, dias, plantillas, bloqueadas, opcionales = new Set()) {
  const partes = [
    `Plan de 4 semanas para ${{ ganar_musculo: 'ganar músculo', ganar_fuerza: 'ganar fuerza', bajar_grasa: 'bajar grasa sin perder músculo', recomposicion: 'bajar grasa y ganar músculo', salud: 'salud general', deporte: 'rendir en tu deporte', volver: 'volver a entrenar' }[d.objetivo] || d.objetivo}, nivel ${d.nivel}.`,
    `${dias.length} días: ${dias.map(x => NOMBRE_DIA[x]).join(', ')}${textoFirmes(plantillas.length, plantillas.filter((_, i) => opcionales.has(i)).map(t => PLANTILLAS[t].foco))}.`,
    `Cada músculo entre ${d.series_rango[0]} y ${d.series_rango[1]} series a la semana${d.musculos_prioridad.length ? `, más en ${nombres(d.musculos_prioridad)}` : ''}.`,
    'La carga sube solo cuando completas todas las series en el tope de repeticiones. La semana 4 es de descarga.',
  ];
  if (d.semanas_conservadoras < 3 && !d.conservador && d.nivel !== 'principiante') partes.push('La semana 3 pide una repetición menos de reserva, para subir la exigencia justo antes de la descarga.');
  if (d.duracion_min <= 60) partes.push('Como la sesión es corta, el calentamiento dura unos 10 minutos y los accesorios van en superserie.');
  if (bloqueadas.size) partes.push(`Mientras dure la lesión, el plan no carga: ${nombres(bloqueadas)}.`);
  if (d.alerta === 'aviso') partes.push('Las dos primeras semanas van más suaves por lo que contestaste en salud.');
  return partes.join(' ');
}
