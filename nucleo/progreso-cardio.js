// Progreso del cardio, como el de las pesas: en la escaladora cuentan los pisos y los pisos por minuto; en caminata,
// trotadora y trote, la distancia y la velocidad (km/h). "Más pisos en menos tiempo" es un récord de ritmo; "más
// pisos" o "más km" en una sesión, uno de cantidad. Las marcas imposibles (5 horas de escaladora, 34 km en 10
// minutos, como algunas importadas de Hevy) no cuentan: no pueden ganar ni bloquear un récord.
import { modoCardio } from './unidades.js';

const n = v => (v == null || v === '' ? null : Number(v));
const MIN_SEG_RITMO = 300; // con menos de 5 minutos el ritmo no se compara: un minuto rápido no es mejor cardio
const TOPE = { pisos: 8, km: 22 }; // pisos por minuto y km/h que una persona no supera en estas máquinas
const redondo1 = x => Math.round(x * 10) / 10;
const coma = x => String(redondo1(x)).replace('.', ',');

/**
 * Lo medible de una serie de cardio. null si no es cardio con modo (escaladora o por km) o si la marca es imposible.
 * @returns {{modo: 'pisos' | 'km', seg: number, cantidad: number | null, ritmo: number | null}}
 *          cantidad: pisos o km; ritmo: pisos por minuto o km/h (null con menos de 5 minutos o sin cantidad)
 */
export function medidaCardio(s) {
  const modo = modoCardio(s);
  const seg = n(s?.duracion_seg);
  if (!modo || !(seg >= 60) || seg > 4 * 3600) return null;
  const cantidad = modo === 'pisos' ? (n(s.reps) > 0 ? n(s.reps) : null) : (n(s.distancia_m) > 0 ? n(s.distancia_m) / 1000 : null);
  const ritmo = cantidad != null ? (modo === 'pisos' ? cantidad / (seg / 60) : cantidad / (seg / 3600)) : null;
  if (ritmo != null && ritmo > TOPE[modo]) return null;
  return { modo, seg, cantidad, ritmo: seg >= MIN_SEG_RITMO ? ritmo : null };
}

export const textoCantidad = (modo, x) => (modo === 'pisos' ? `${Math.round(x)} pisos` : `${coma(x)} km`);
export const textoRitmoCardio = (modo, x) => (modo === 'pisos' ? `${coma(x)} pisos por minuto` : `${coma(x)} km/h`);
const reloj = seg => `${Math.floor(seg / 60)}:${String(Math.round(seg % 60)).padStart(2, '0')}`;

/**
 * Récords de cardio de una serie contra las anteriores del mismo ejercicio.
 * @returns [{tipo: 'cardio_ritmo' | 'cardio_cantidad' | 'duracion', modo, valor, antes}]
 */
export function recordsCardio(previas, s) {
  const m = medidaCardio(s);
  if (!m) return [];
  const antes = previas.map(p => medidaCardio({ ...p, ejercicio_id: s.ejercicio_id })).filter(Boolean);
  if (!antes.length) return [];
  const out = [], mejor = f => Math.max(0, ...antes.map(f).filter(x => x != null));
  const conRitmo = antes.filter(a => a.ritmo != null);
  // 1% de margen: 3,30 contra 3,29 pisos por minuto es lo mismo con la precisión de la máquina.
  if (m.ritmo != null && conRitmo.length && m.ritmo > mejor(a => a.ritmo) * 1.01) out.push({ tipo: 'cardio_ritmo', modo: m.modo, valor: redondo1(m.ritmo), antes: redondo1(mejor(a => a.ritmo)) });
  const conCantidad = antes.filter(a => a.cantidad != null);
  if (m.cantidad != null && conCantidad.length && m.cantidad > mejor(a => a.cantidad)) out.push({ tipo: 'cardio_cantidad', modo: m.modo, valor: m.modo === 'pisos' ? m.cantidad : redondo1(m.cantidad), antes: m.modo === 'pisos' ? mejor(a => a.cantidad) : redondo1(mejor(a => a.cantidad)) });
  if (m.seg > mejor(a => a.seg)) out.push({ tipo: 'duracion', modo: m.modo, valor: m.seg, antes: mejor(a => a.seg) });
  return out;
}

/** Récord de cardio dicho en simple, para el resumen y la medalla. */
export function textoRecordCardio(r, { corto = false } = {}) {
  if (r.tipo === 'cardio_ritmo') return corto ? `tu mejor ritmo (${textoRitmoCardio(r.modo, r.valor)})` : `tu mejor ritmo: ${textoRitmoCardio(r.modo, r.valor)} (antes ${textoRitmoCardio(r.modo, r.antes)})`;
  if (r.tipo === 'cardio_cantidad') return corto ? `${textoCantidad(r.modo, r.valor)}, más que nunca` : `${textoCantidad(r.modo, r.valor)}, más que nunca (antes ${textoCantidad(r.modo, r.antes)})`;
  return null;
}

/** Lo de hoy contra la vez anterior del mismo cardio: 'mejor' si subió el ritmo (o la cantidad en el mismo tiempo o menos). */
export function comparacionCardio(anterior, actual) {
  const a = anterior && medidaCardio(anterior), b = actual && medidaCardio(actual);
  if (!a || !b || a.modo !== b.modo) return null;
  const texto = m => `${m.cantidad != null ? `${textoCantidad(m.modo, m.cantidad)} en ` : ''}${reloj(m.seg)}${m.ritmo != null ? ` (${textoRitmoCardio(m.modo, m.ritmo)})` : ''}`;
  let estado = 'igual';
  if (a.ritmo != null && b.ritmo != null) estado = b.ritmo > a.ritmo * 1.02 ? 'mejor' : b.ritmo < a.ritmo * 0.95 ? 'menos' : 'igual';
  else if (a.cantidad != null && b.cantidad != null && b.seg <= a.seg && b.cantidad > a.cantidad) estado = 'mejor';
  return { modo: b.modo, estado, hoy: texto(b), antes: texto(a) };
}

/**
 * La meta de la próxima vez para un cardio con su tiempo del plan: el ritmo de las últimas 2 sesiones (su mediana,
 * como las cargas) y un 3% más, redondeado hacia arriba; con mucho más tiempo que esas veces, el mismo ritmo.
 * null sin 2 marcas con ritmo o sin tiempo.
 * @param previas series anteriores de ese cardio, con fecha
 */
export function metaCardio(previas, id, seg) {
  if (!(seg >= MIN_SEG_RITMO)) return null;
  const ult = [...previas].filter(p => p.ejercicio_id === id).sort((x, y) => String(y.fecha).localeCompare(String(x.fecha)))
    .map(p => medidaCardio(p)).filter(m => m?.ritmo != null).slice(0, 2);
  if (ult.length < 2) return null;
  // Con bastante más tiempo que las últimas veces, la meta es sostener el mismo ritmo, no subirlo.
  const sube = seg <= Math.max(ult[0].seg, ult[1].seg) * 1.25;
  const ritmo = (ult[0].ritmo + ult[1].ritmo) / 2 * (sube ? 1.03 : 1), modo = ult[0].modo;
  const cantidad = modo === 'pisos' ? Math.ceil(ritmo * seg / 60) : Math.ceil(ritmo * seg / 3600 * 20) / 20; // km de a 50 m
  return { modo, cantidad, seg, sube, texto: `${textoCantidad(modo, cantidad)} en ${reloj(seg)}` };
}
