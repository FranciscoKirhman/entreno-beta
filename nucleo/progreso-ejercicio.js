// Progreso de un ejercicio, como los gráficos de Hevy y el ritmo del tablero: por cada sesión, la carga más alta, el
// máximo estimado (1RM), el volumen y las repeticiones; y cuánto cambió el máximo estimado en las últimas semanas.
// Trabaja con las series de trabajo anotadas (semanal.seriesAnotadas). En los asistidos el peso es la ayuda de la
// máquina: no hay máximo estimado ni volumen, y la mejor sesión es la de menos ayuda.
import { e1rm } from './motor-plan.js';
import { sumarDias } from './agenda.js';
import { medidaCardio } from './progreso-cardio.js';

const n = v => (v == null || v === '' ? null : Number(v));
const dias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const medio = x => Math.round(x * 2) / 2;

/**
 * Una fila por sesión en que se hizo el ejercicio, de la más antigua a la más nueva.
 * @param o.vecesKg 2 si el peso anotado es el de una mano y se levantan dos (nucleo/manos.js): solo cambia volumen y serie
 * @returns [{fecha, peso, e1rm, volumen, serie, reps, duracion, distancia, ritmo_cardio, series}] peso: la carga más alta (en asistidos, la menor ayuda)
 */
export function porSesion(series, id, { asistido = false, vecesKg = 1 } = {}) {
  const fechas = new Map();
  for (const s of series) if (s.ejercicio_id === id && (n(s.reps) > 0 || n(s.duracion_seg) > 0 || n(s.distancia_m) > 0)) (fechas.get(s.fecha) || fechas.set(s.fecha, []).get(s.fecha)).push(s);
  return [...fechas.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([fecha, xs]) => {
    const conPeso = xs.filter(s => n(s.carga_kg) > 0 && n(s.reps) > 0);
    const conKg = xs.filter(s => n(s.carga_kg) > 0); // también las de peso y distancia
    const max = f => (xs.length ? Math.max(0, ...xs.map(s => n(f(s)) || 0)) : 0) || null;
    return {
      fecha, series: xs,
      peso: conKg.length ? (asistido ? Math.min(...conKg.map(s => n(s.carga_kg))) : Math.max(...conKg.map(s => n(s.carga_kg)))) : null,
      e1rm: !asistido && conPeso.length ? medio(Math.max(...conPeso.map(e1rm))) : null,
      volumen: !asistido && conPeso.length ? Math.round(conPeso.reduce((a, s) => a + n(s.carga_kg) * n(s.reps), 0) * vecesKg) : null,
      // Mejor serie (como "Best Set Volume" de Hevy): la serie con más peso por repeticiones.
      serie: !asistido && conPeso.length ? Math.round(Math.max(...conPeso.map(s => n(s.carga_kg) * n(s.reps))) * vecesKg) : null,
      reps: max(s => s.reps),
      duracion: max(s => s.duracion_seg),
      distancia: max(s => s.distancia_m),
      // Cardio: el mejor ritmo de la sesión (pisos por minuto o km/h), sin marcas imposibles.
      ritmo_cardio: (r => (r.length ? Math.round(Math.max(...r) * 10) / 10 : null))(xs.map(s => medidaCardio({ ...s, ejercicio_id: id })?.ritmo).filter(x => x != null)),
    };
  });
}

/** Qué medidas tienen datos, en el orden en que se muestran. */
export function medidasCon(filas, { asistido = false } = {}) {
  const hay = k => filas.filter(f => f[k] != null).length >= 1;
  return (asistido ? ['peso', 'reps'] : ['peso', 'e1rm', 'serie', 'volumen', 'ritmo_cardio', 'reps', 'duracion', 'distancia']).filter(hay);
}

export const PERIODOS = [['1m', '1 mes', 30], ['3m', '3 meses', 91], ['6m', '6 meses', 182], ['1a', '1 año', 365], ['todo', 'Todo', null]];
/** El período con que abre el gráfico: el más corto que muestra al menos 6 sesiones (si no, Todo). Así un ejercicio
 *  que no se hizo en meses no abre con dos puntos sueltos. */
export function periodoInicial(filas, hoy, minimo = 6) {
  for (const [id, , d] of PERIODOS) {
    if (d == null) return id;
    const desde = sumarDias(hoy, -d + 1);
    if (filas.filter(f => f.fecha >= desde).length >= minimo) return id;
  }
  return 'todo';
}

/** Primer día del período: 1, 3 o 6 meses, 1 año o desde la primera sesión (sin período válido, 3 meses). */
export function desdePeriodo(periodo, hoy, filas) {
  const p = PERIODOS.find(x => x[0] === periodo) || PERIODOS[1];
  const primera = filas[0]?.fecha || hoy;
  return p[2] ? sumarDias(hoy, -p[2] + 1) : (primera < hoy ? primera : sumarDias(hoy, -6));
}

/** Los períodos con al menos una sesión que tenga esa medida (para apagar los botones que mostrarían un gráfico vacío). */
export function periodosConDatos(filas, hoy, medida) {
  const con = filas.filter(f => f[medida] != null);
  return new Set(PERIODOS.map(([id]) => id).filter(id => con.some(f => f.fecha >= desdePeriodo(id, hoy, filas) && f.fecha <= hoy)));
}

/**
 * Ritmo de progreso: la recta que mejor pasa por la medida de cada sesión en las últimas semanas (mínimos cuadrados),
 * para que una sesión mala o muy buena no lo cambie todo.
 * @param campo 'e1rm' (por defecto), 'peso', 'reps' o 'duracion'
 * @returns {{campo, desde, hasta, porSemana, semanas, sesiones, tendencia: 'sube' | 'estable' | 'baja'} | null}
 *   null si hay menos de 3 sesiones o abarcan menos de 2 semanas.
 */
export function ritmo(filas, hoy, { campo = 'e1rm', semanas = 8 } = {}) {
  const inicio = sumarDias(hoy, -semanas * 7 + 1);
  const ps = filas.filter(f => f.fecha >= inicio && f.fecha <= hoy && f[campo] != null);
  if (ps.length < 3 || dias(ps[0].fecha, ps.at(-1).fecha) < 14) return null;
  const xs = ps.map(p => dias(ps[0].fecha, p.fecha)), ys = ps.map(p => p[campo]);
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  const pendiente = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const desde = my + pendiente * (xs[0] - mx), hasta = my + pendiente * (xs.at(-1) - mx);
  const porSemana = pendiente * 7;
  // Menos de un 0,25% por semana (o de un cuarto de kilo, repetición o segundo) es estar estable.
  const umbral = Math.max(0.25, Math.abs(my) * 0.0025);
  const redondear = campo === 'reps' || campo === 'duracion' ? Math.round : medio;
  return {
    campo, desde: redondear(desde), hasta: redondear(hasta), porSemana: Math.round(porSemana * 10) / 10,
    semanas: Math.max(2, Math.round(dias(ps[0].fecha, ps.at(-1).fecha) / 7)), sesiones: ps.length,
    tendencia: Math.abs(porSemana) < umbral ? 'estable' : porSemana > 0 ? 'sube' : 'baja',
  };
}
