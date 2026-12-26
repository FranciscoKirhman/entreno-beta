// Lo que falta de la semana, mirando lo entrenado de verdad (26 de diciembre de 2026). La segunda cuenta abrió la app un
// sábado y le tocaba Torso B, con dos días de tren superior y uno de piernas ya hechos en la semana. Una sesión de la
// semana anterior se había corrido al lunes con su número de semana, y la semana siguió con todas las suyas: quedaron
// tres de tren superior y una de piernas entre lunes y domingo. Cualquier camino que corra sesiones (recuperar, mover,
// rehacer) puede dejar una semana así. Aquí están las piezas para mirar la semana real; qué sesión se muestra hoy lo decide
// nucleo/sesion-elegida.js.
//
// Cada sesión se clasifica por sus series de trabajo: piernas (cuádriceps, glúteo, femoral, aductores, pantorrilla) o
// tren superior (pecho, espalda, trapecio, hombro, bíceps, tríceps, antebrazo). Lo típico de la semana es la cantidad
// que más se repite entre las semanas del bloque.
import { familia } from './agenda.js';
import { esDeTrabajoGuardada } from './registro.js';

const PIERNAS = new Set(['cuadriceps', 'gluteo', 'femoral', 'aductor_abductor', 'pantorrilla']);
const SUPERIOR = new Set(['pecho', 'espalda', 'trapecio', 'hombro', 'biceps', 'triceps', 'antebrazo']);
const MAYORIA = 0.6;
export const NOMBRE = { piernas: 'piernas', superior: 'tren superior' };

/** 'piernas', 'superior' o null (core, cardio o mezcla pareja), según dónde caen las series. */
export function categoria(pares, indice) {
  let p = 0, s = 0;
  for (const [id, n] of pares) {
    const m = indice?.porId?.get(id)?.musculos_primarios || [];
    if (m.some(x => PIERNAS.has(x))) p += n; else if (m.some(x => SUPERIOR.has(x))) s += n;
  }
  const total = p + s;
  if (!total) return null;
  return p / total >= MAYORIA ? 'piernas' : s / total >= MAYORIA ? 'superior' : null;
}
export const delDia = d => (d?.ejercicios || []).map(e => [e.ejercicio_id, Number(e.series) || 0]);
export const deSesion = s => {
  const m = new Map();
  for (const x of s?.series || []) if (x.ejercicio_id && esDeTrabajoGuardada(x)) m.set(x.ejercicio_id, (m.get(x.ejercicio_id) || 0) + 1);
  return [...m];
};
/**
 * El lado que la persona prioriza, sacado de sus músculos prioritarios (en orden): cada uno pesa más cuanto más arriba
 * está, y un lado es el prioritario con el 60 % o más del peso. Con glúteo, espalda, femoral, core, cuádriceps, bíceps y
 * tríceps sale piernas; con hombro, pecho y bíceps, tren superior. null si no hay prioridades o quedan parejas.
 * Francisco, 26 de diciembre de 2026: una sesión perdida del lado que no se prioriza no se recupera ni se arrastra a otra
 * semana; la del lado prioritario sí se puede ofrecer.
 */
export function ladoPrioritario(respuestas) {
  const lista = Array.isArray(respuestas?.musculos_prioridad) ? respuestas.musculos_prioridad : [];
  let p = 0, s = 0;
  lista.forEach((m, i) => { const peso = lista.length - i; if (PIERNAS.has(m)) p += peso; else if (SUPERIOR.has(m)) s += peso; });
  if (!p && !s) return null;
  return p / (p + s) >= MAYORIA ? 'piernas' : s / (p + s) >= MAYORIA ? 'superior' : null;
}
/** ¿Se puede recuperar una sesión perdida con esta plantilla? Sin lado prioritario, todas. */
export function recuperable(plantilla, lado) {
  if (!lado) return true;
  const f = familia(plantilla);
  if (f === 'pierna') return lado === 'piernas';
  if (['torso', 'empuje', 'tiron'].includes(f)) return lado === 'superior';
  return true;
}

const entrena = d => Boolean(d?.ejercicios?.length) && !d.libre && d.foco !== 'Sesión libre';

/** Cuántas sesiones de cada categoría trae una semana del bloque: la cantidad que más se repite (la mayor si empatan). */
export function semanaTipica(plan, indice) {
  const porSemana = new Map();
  for (const d of plan?.dias || []) {
    if (!d.semana || !entrena(d)) continue;
    const c = categoria(delDia(d), indice);
    if (!c) continue;
    const s = porSemana.get(d.semana) || { piernas: 0, superior: 0 };
    s[c]++; porSemana.set(d.semana, s);
  }
  const moda = k => {
    const veces = new Map();
    for (const s of porSemana.values()) veces.set(s[k], (veces.get(s[k]) || 0) + 1);
    return [...veces].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0;
  };
  return porSemana.size ? { piernas: moda('piernas'), superior: moda('superior') } : null;
}
