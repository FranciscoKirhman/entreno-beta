// Lo que hace cada semana del plan con un ejercicio, en un solo lugar: lo usan el generador (nucleo/motor-plan.js y
// nucleo/ciclos.js) y agregar un ejercicio a mano (nucleo/editar-sesion.js), así nunca se separan. Antes agregar solo
// conocía la descarga, y el peso sugerido salía de la semana normal aunque el ejercicio quedara de descarga (Francisco,
// 15 de diciembre de 2026: agregó face pull en descarga y salió con RIR 1). Decisión del mismo día: respetar la semana,
// cualquiera sea, y decirlo con la opción de usar los valores normales.
import { reservaMinima } from './reserva-minima.js';
import { RIR_MAXIMO_ESCALA } from './esfuerzo.js';

/** Las fases del bloque (macrociclo, nucleo/ciclos.js): multiplican las series, mueven las reps de los principales y la reserva. */
export const FASES = {
  base: { nombre: 'Base', enfoque: 'Aprender y asentar los movimientos con volumen moderado.', series: 0.9, reps: 0, rir: 1 },
  acumulacion: { nombre: 'Acumulación', enfoque: 'Más volumen para ganar músculo, en rangos de repeticiones medios.', series: 1.0, reps: 0, rir: 0 },
  acumulacion_alta: { nombre: 'Acumulación alta', enfoque: 'El bloque con más series: empujar el crecimiento muscular.', series: 1.15, reps: 0, rir: 0 },
  intensificacion: { nombre: 'Intensificación', enfoque: 'Menos series y más carga: convertir el músculo ganado en fuerza.', series: 0.85, reps: -2, rir: 0 },
  mantencion: { nombre: 'Mantención', enfoque: 'Volumen mínimo para mantener lo ganado mientras se baja grasa o en épocas con poco tiempo.', series: 0.8, reps: 0, rir: 0 },
};

export const seriesDescarga = n => (n <= 1 ? n : Math.max(2, Math.ceil(n / 2)));
/** Una semana normal pasada a descarga: la mitad de las series (mínimo 2) y 2 repeticiones más de reserva. */
export const comoDescarga = e => ({ ...e, series: seriesDescarga(e.series), rir: Math.min(RIR_MAXIMO_ESCALA, e.rir + 2) });

/**
 * Las reglas de una semana dentro del bloque. La semana 3, la última antes de la descarga, con experiencia lleva una
 * repetición menos de reserva; las primeras (semanas_conservadoras del perfil) van con 3 o más.
 */
export function reglasDeSemana(semana, { semanaDescarga = 4, derivados: d = {} } = {}) {
  const descarga = semana === semanaDescarga;
  const conservadora = !descarga && semana <= (d.semanas_conservadoras || 0);
  const intensificar = !descarga && semana === 3 && !conservadora && !d.conservador && d.nivel !== 'principiante';
  return { descarga, conservadora, intensificar };
}

/** La reserva de un ejercicio en una semana que no es de descarga. El core y lo que se mide en segundos no bajan. */
export function rirDeSemana(e, ej, reglas, d = {}) {
  if (reglas.conservadora) return Math.min(RIR_MAXIMO_ESCALA, Math.max(e.rir, 3));
  if (reglas.intensificar && (e.unidad || 'reps') === 'reps' && ej?.tipo !== 'core') return Math.min(RIR_MAXIMO_ESCALA, Math.max(e.rir - 1, d.rir_minimo ?? 0, reservaMinima(ej)));
  return Math.min(RIR_MAXIMO_ESCALA, e.rir);
}

/** La fase del bloque sobre un ejercicio (lo que hace aplicarFase en ciclos.js). Lo que se mide en segundos o metros no cambia. */
export function conFase(e, fase) {
  const f = FASES[fase];
  if (!f || e.unidad === 'seg' || e.unidad === 'm') return { ...e };
  const out = { ...e, series: Math.max(1, Math.min(6, Math.round(e.series * f.series))), rir: Math.min(RIR_MAXIMO_ESCALA, e.rir + f.rir) };
  if (f.reps && e.prioridad === 1) {
    out.reps_min = Math.max(3, e.reps_min + f.reps);
    out.reps_max = Math.max(out.reps_min + 1, e.reps_max + f.reps);
  }
  return out;
}

const TITULOS = { descarga: 'Descarga', conservadora: 'Semana de partida', intensificar: 'Más cerca del fallo' };

/**
 * Un ejercicio con lo que pide la semana del día: la fase del bloque, las reglas de la semana y la descarga, en el
 * mismo orden que el generador. El peso se calcula después, con lo que devuelve esto.
 * @param e la prescripción base (prescripcion de motor-plan)
 * @param o.plan, o.dia el plan y el día donde va; o.ej el ejercicio del catálogo; o.derivados del perfil
 * @param o.fueraDelPlan el día cae después del bloque: no se ajusta
 * @returns {{ejercicio, titulo, cambios: string[], tipo: 'descarga'|'conservadora'|'intensificar'|'fase'|null}}
 *   cambios dice en palabras qué cambió contra los valores normales; vacío si nada cambió
 */
export function ajusteDeSemana(e, { plan, dia, ej = null, derivados: d = {}, fueraDelPlan = false } = {}) {
  const sin = { ejercicio: { ...e }, titulo: null, cambios: [], tipo: null };
  if (!plan || !dia || fueraDelPlan || !Number.isInteger(dia.semana)) return sin;
  const reglas = reglasDeSemana(dia.semana, { semanaDescarga: plan.semana_descarga, derivados: d });
  let out;
  if (reglas.descarga) out = comoDescarga(e);
  else out = conFase({ ...e, rir: rirDeSemana(e, ej, reglas, d) }, plan.fase);
  const tipo = reglas.descarga ? 'descarga' : reglas.conservadora ? 'conservadora' : reglas.intensificar ? 'intensificar' : FASES[plan.fase] ? 'fase' : null;
  const titulo = tipo === 'fase' ? `Bloque de ${FASES[plan.fase].nombre.toLowerCase()}` : TITULOS[tipo] || null;
  const cambios = [];
  if (out.series !== e.series) cambios.push(`${out.series} ${out.series === 1 ? 'serie' : 'series'} en vez de ${e.series}`);
  if (out.reps_min !== e.reps_min || out.reps_max !== e.reps_max) cambios.push(`${out.reps_min} a ${out.reps_max} repeticiones en vez de ${e.reps_min} a ${e.reps_max}`);
  if (out.rir !== e.rir) cambios.push(`reserva de ${out.rir} en vez de ${e.rir}`);
  return { ejercicio: out, titulo, cambios, tipo };
}

/** El aviso al agregar, en una frase: "Semana de descarga: 2 series en vez de 3 y reserva de 4 en vez de 2." */
export function textoAjuste(a) {
  if (!a?.cambios?.length) return '';
  const lista = a.cambios.length === 1 ? a.cambios[0] : `${a.cambios.slice(0, -1).join(', ')} y ${a.cambios.at(-1)}`;
  const quien = a.tipo === 'descarga' ? 'Semana de descarga' : a.tipo === 'conservadora' ? 'Semana de partida del bloque' : a.tipo === 'intensificar' ? 'Última semana antes de la descarga' : a.titulo;
  return `${quien}: ${lista}.`;
}

/**
 * La línea arriba de la lista al agregar ejercicios, para saber de inmediato en qué semana se agrega (Francisco, 15 de
 * diciembre de 2026: "cuando uno va a agregar el ejercicio salga la lista, salga eso de descarga, fuera de la semana").
 * @returns {{tipo, texto}} o null cuando la semana no cambia nada de lo que se agregue
 */
export function semanaAlAgregar(plan, hoy, derivados = {}) {
  if (!plan?.dias?.length || plan.libre || !plan.inicio || !plan.semanas) return null;
  const semanaReal = Math.floor((Date.parse(hoy + 'T12:00:00Z') - Date.parse(plan.inicio + 'T12:00:00Z')) / 604800000) + 1;
  if (semanaReal < 1) return null;
  if (semanaReal > plan.semanas) return { tipo: 'fuera', texto: 'Tu bloque ya terminó: lo que agregues va con los valores normales.' };
  const dia = plan.dias.find(x => x.fecha === hoy);
  const semana = dia?.semana ?? semanaReal;
  const extra = dia ? '' : 'Hoy no está en tu semana del plan: lo que agregues queda como sesión extra. ';
  const r = reglasDeSemana(semana, { semanaDescarga: plan.semana_descarga, derivados });
  if (r.descarga) return { tipo: 'descarga', texto: `${extra}Semana de descarga: lo que agregues va con menos series y más reserva. Al agregarlo puedes usar los valores normales.` };
  if (r.conservadora) return { tipo: 'conservadora', texto: `${extra}Semana de partida del bloque: lo que agregues va con 3 o más de reserva.` };
  if (r.intensificar) return { tipo: 'intensificar', texto: `${extra}Última semana antes de la descarga: lo que agregues va con una repetición menos de reserva.` };
  return extra ? { tipo: 'extra', texto: extra.trim() } : null;
}
