// Anotar un día pasado o corregir una sesión ya guardada, como en Hevy. Se trabaja sobre un borrador:
//   { fecha, titulo, duracion_min, comentario, id?, ejercicios: [{ ejercicio_id, nombre, unidad, series: [{ kg, reps, rir, tipo }] }] }
// kg va siempre en kilos; en las series por tiempo, reps son segundos. Al guardar se arma la sesión con el mismo
// formato que guarda Hoy, así el historial, los récords, el resumen y la cuenta la tratan igual.

import { conNombres } from './series-retiradas.js';
import { unidadDe, camposGuardados, modoCardio } from './unidades.js';
import { porLados, delLadoDebil } from './lados.js';
import { admiteUnBrazo, MARCA_TOTAL } from './brazos.js';
// Uno o dos brazos (nucleo/brazos.js) y lado 1 y lado 2 (nucleo/lados.js) también al anotar un día pasado: el borrador
// guarda brazos en el ejercicio y reps2 (el lado 2) en cada serie, y al guardar van en la nota del ejercicio, igual que
// en Hoy (Francisco, 2 de diciembre de 2026: "vamos a tener que empezar a trabajar con esta nueva data").

const vacia = () => ({ kg: null, reps: null, rir: null, tipo: 'efectiva' });

/** Un borrador nuevo para una fecha: con los ejercicios del plan de ese día (series vacías), o vacío. */
export function borradorNuevo(fecha, dia = null) {
  return {
    fecha, titulo: dia?.foco || 'Sesión', duracion_min: null, comentario: '',
    ejercicios: (dia?.ejercicios || []).filter(e => e.ejercicio_id).map(e => ({
      ejercicio_id: e.ejercicio_id, nombre: e.nombre, unidad: unidadDe(e),
      plan: { series: e.series, reps_min: e.reps_min, reps_max: e.reps_max, rir: e.rir, carga_kg: e.carga_kg ?? null },
      series: Array.from({ length: e.series || 1 }, vacia),
    })),
  };
}

/** Una sesión guardada en el teléfono → borrador para corregirla. */
export function borradorDeSesion(s, indice) {
  const ejercicios = [];
  for (const x of s.series || []) {
    const clave = x.ejercicio_id || x.ejercicio_nombre;
    let g = ejercicios.find(e => (e.ejercicio_id || e.nombre) === clave);
    if (!g) ejercicios.push(g = { ejercicio_id: x.ejercicio_id || null, nombre: indice?.porId.get(x.ejercicio_id)?.nombre_principal ? indice.porId.get(x.ejercicio_id).nombre : x.ejercicio_nombre || indice?.porId.get(x.ejercicio_id)?.nombre || 'Ejercicio', unidad: x.reps != null ? 'reps' : x.duracion_seg != null ? 'seg' : x.distancia_m != null ? 'm' : 'reps', series: [] });
    // Cardio (escaladora, trotadora): pisos o km, y tiempo, como en Entrenar.
    const cardio = modoCardio(x);
    if (cardio) { g.series.push({ dist: cardio === 'pisos' ? x.reps ?? null : x.distancia_m != null ? x.distancia_m / 1000 : null, seg: x.duracion_seg ?? null, tipo: x.tipo || 'efectiva' }); continue; }
    g.series.push({ kg: x.carga_kg ?? null, reps: g.unidad === 'seg' ? x.duracion_seg ?? null : g.unidad === 'm' ? x.distancia_m ?? null : x.reps ?? null, rir: x.rir ?? (x.rpe != null ? Math.max(0, 10 - x.rpe) : null), tipo: x.tipo || 'efectiva', distancia_m: x.distancia_m });
  }
  // Lo que dice la nota de cada ejercicio: con un brazo, y los dos lados de cada serie de trabajo.
  for (const g of ejercicios) {
    const r = (s.notas || []).find(n => n.ejercicio_id && n.ejercicio_id === g.ejercicio_id)?.respuestas || {};
    if (r.brazos === 'uno') g.brazos = 'uno';
    const trabajo = g.series.filter(x => ['efectiva', 'fallo'].includes(x.tipo || 'efectiva'));
    (r.lados || []).forEach(([a, b], i) => { if (trabajo[i] && a != null) Object.assign(trabajo[i], { reps: a, reps2: b ?? a }); });
  }
  // id_externo: una sesión aparte de su día lo sigue siendo al corregirla (nucleo/dia-aparte.js).
  return { id: s.id, ...(s.id_externo ? { id_externo: s.id_externo } : {}), fecha: s.fecha, hora: s.hora, titulo: s.titulo || 'Sesión', duracion_min: s.duracion_min ?? null, comentario: s.comentario || '', notas: s.notas || [], ejercicios };
}

export const nuevaSerie = vacia;

/** Las series para guardar: solo las que traen repeticiones o segundos, en el formato de Hoy. */
export function seriesDelBorrador(b) {
  const out = [];
  let orden = 0;
  for (const e of b.ejercicios) {
    for (const s of e.series) {
      if (modoCardio(e)) {
        if (!(Number(s.dist) > 0 || Number(s.seg) > 0)) continue;
        out.push({ orden: orden++, ejercicio_id: e.ejercicio_id, ejercicio_nombre: e.nombre, tipo: s.tipo || 'efectiva', ...camposGuardados(e, s), rpe: null, rir: null });
        continue;
      }
      if (!(Number(s.reps) > 0)) continue;
      const rir = s.tipo === 'fallo' || e.unidad === 'm' ? (s.tipo === 'fallo' ? 0 : null) : s.rir ?? null;
      out.push({ orden: orden++, ejercicio_id: e.ejercicio_id, ejercicio_nombre: e.nombre, tipo: s.tipo || 'efectiva',
        // Por lados, la serie guarda el lado más débil (el lado 2 vacío es igual al lado 1).
        ...camposGuardados(e, { ...s, reps: Number(delLadoDebil(s.reps2 == null || s.reps2 === '' ? { reps: s.reps } : s)) }), rpe: rir == null ? null : 10 - rir, rir,
        ...(s.distancia_m && e.unidad !== 'm' ? { distancia_m: s.distancia_m } : {}) });
    }
  }
  return out;
}

/** Qué falta para poder guardar, o null. */
export function problemaBorrador(b, hoy) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.fecha || '')) return 'Elige la fecha.';
  if (b.fecha > hoy) return 'No se puede anotar un día que todavía no llega.';
  if (!seriesDelBorrador(b).length) return 'Anota al menos una serie con repeticiones o segundos.';
  return null;
}

/**
 * Las notas de la sesión con lo de brazos y lados de cada ejercicio (respuestas.brazos y respuestas.lados).
 * @param o.mancuernas cómo anota las de dos mancuernas (respuestas.mancuernas): con 'par' también tienen uno o dos brazos
 * @param indice para saber qué ejercicios van por lados; sin él, las notas quedan como estaban
 */
export function notasDelBorrador(b, indice = null, { mancuernas = null } = {}) {
  const notas = (b.notas || []).map(n => ({ ...n, respuestas: { ...(n.respuestas || {}) } }));
  if (!indice) return notas;
  for (const e of b.ejercicios) {
    const ej = indice.porId.get(e.ejercicio_id);
    if (!ej) continue;
    const conBrazos = admiteUnBrazo(ej, { mancuernas }), brazos = conBrazos && e.brazos === 'uno' ? 'uno' : null;
    const pares = porLados(ej, { brazos }) ? e.series.filter(x => ['efectiva', 'fallo'].includes(x.tipo || 'efectiva') && Number(x.reps) > 0).map(x => [Number(x.reps), x.reps2 == null || x.reps2 === '' ? Number(x.reps) : Number(x.reps2)]) : [];
    let n = notas.find(x => x.ejercicio_id === e.ejercicio_id);
    if (!n && !conBrazos && !pares.length) continue;
    if (!n) notas.push(n = { fecha: b.fecha, ejercicio_id: e.ejercicio_id, respuestas: {}, nota: null, para_entrenador: false });
    if (brazos) n.respuestas.brazos = 'uno'; else delete n.respuestas.brazos;
    if (conBrazos) Object.assign(n.respuestas, MARCA_TOTAL);
    if (pares.length) n.respuestas.lados = pares; else delete n.respuestas.lados;
  }
  return notas;
}

/** La sesión lista para guardar (mantiene el id si se está corrigiendo). */
export function sesionDelBorrador(b, nuevoId, indice = null, { mancuernas = null } = {}) {
  const n = Number(b.duracion_min);
  return { id: b.id || nuevoId, ...(b.id_externo ? { id_externo: b.id_externo } : {}), fecha: b.fecha, hora: b.hora || null, // sin hora inventada: la cuenta usa mediodía
    titulo: (b.titulo || '').trim() || 'Sesión',
    duracion_min: n > 0 ? Math.round(n) : null, comentario: (b.comentario || '').trim() || null, series: conNombres(seriesDelBorrador(b), indice?.porId), notas: notasDelBorrador(b, indice, { mancuernas }) };
}
