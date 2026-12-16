// Dejar una sesión del plan como opcional, o volver a dejarla firme (Francisco, 14 de diciembre de 2026). Los días firmes
// del perfil dicen cuántos son, no cuáles, y al rehacer el plan cambian las sesiones. Aquí se elige la sesión y nada más
// cambia: ni su fecha ni sus ejercicios. No modifica el plan que recibe: la app lo muestra y pide el sí (regla 10).
import { sesionDe, nombreDia, familia } from './agenda.js';

/** Con menos, los músculos grandes no alcanzan a entrenarse dos veces por semana (la misma regla de nucleo/derivar.js). */
export const MINIMO_FIRMES = 2;
const FRASE = ' Este día es opcional: si no alcanzas, no se pierde nada importante.'; // la que escribe nucleo/motor-plan.js
const corta = f => `${nombreDia(f)} ${Number(f.slice(8))}`;

/** Las fechas que cambiarían: solo esa, o también la misma sesión en las semanas que siguen del plan. */
function fechasDe(plan, d, { todas, hechas, opcional }) {
  const otras = todas && d.plantilla ? plan.dias.filter(x => x.fecha > d.fecha && x.semana && x.plantilla === d.plantilla) : [];
  return [d, ...otras].filter(x => x.ejercicios?.length && !hechas.has(x.fecha) && (x.firme === false) !== opcional).map(x => x.fecha);
}

/**
 * @param fecha la sesión, de hoy en adelante y sin hacer
 * @param o.opcional true la deja opcional; false la vuelve firme
 * @param o.todas    también la misma sesión (la misma plantilla) en las semanas que siguen del plan
 * @param o.hechas   fechas con una sesión ya registrada: no cambian
 * @returns {{ok: true, plan, fechas: string[], texto: string} | {ok: false, error: string}}
 */
export function cambiarFirmeza(plan, fecha, { opcional = true, todas = false, hoy, hechas = new Set() } = {}) {
  const d = plan?.dias?.length ? sesionDe(plan, fecha) : null;
  if (!d?.ejercicios?.length) return { ok: false, error: 'Ese día no tiene sesión.' };
  if (fecha < hoy) return { ok: false, error: 'Ese día ya pasó: elige de hoy en adelante.' };
  if (hechas.has(fecha)) return { ok: false, error: 'Esa sesión ya está hecha.' };
  const fechas = fechasDe(plan, d, { todas, hechas, opcional });
  if (!fechas.length) return { ok: false, error: opcional ? 'Esa sesión ya es opcional.' : 'Esa sesión ya es firme.' };
  const nuevo = structuredClone(plan), cambian = new Set(fechas);
  for (const x of nuevo.dias) {
    if (!cambian.has(x.fecha)) continue;
    x.firme = !opcional;
    if (x.racional) x.racional = x.racional.replace(FRASE, '') + (opcional ? FRASE : '');
  }
  if (opcional) {
    const semanas = new Set(nuevo.dias.filter(x => cambian.has(x.fecha) && x.semana).map(x => x.semana));
    for (const w of semanas) {
      if (nuevo.dias.filter(x => x.semana === w && x.ejercicios?.length && x.firme !== false).length < MINIMO_FIRMES) {
        return { ok: false, error: `Deja al menos ${MINIMO_FIRMES} sesiones firmes por semana: con menos, los músculos grandes no alcanzan a entrenarse dos veces.` };
      }
    }
  }
  const como = opcional ? 'opcional' : 'firme';
  const texto = fechas.length === 1 ? `${d.foco} del ${corta(fechas[0])} queda ${como}.` : `${d.foco} queda ${como} desde el ${corta(fechas[0])}, en ${fechas.length} semanas.`;
  return { ok: true, plan: nuevo, fechas, texto };
}

// ── Los días firmes del perfil ──────────────────────────────────────────────
// Marcar 3 firmes de 4 es lo mismo que dejar una sesión opcional (Francisco, 14 de diciembre de 2026): la semana y sus
// ejercicios no cambian. Del 13 al 14 de diciembre el motor armaba cuerpo completo en los firmes y accesorios en el resto.
const ZONAS = { pierna: ['gluteo', 'femoral', 'cuadriceps', 'aductor_abductor', 'pantorrilla'], torso: ['pecho', 'espalda', 'hombro', 'biceps', 'triceps'],
  empuje: ['pecho', 'hombro', 'triceps'], tiron: ['espalda', 'biceps'] };
const ZONAS_SESION = { pierna_gluteo: ['gluteo', 'femoral'], pierna_cuadriceps: ['cuadriceps'], pierna_posterior: ['gluteo', 'femoral'], pierna_anterior: ['cuadriceps'],
  torso_empuje: ['pecho', 'hombro', 'triceps'], torso_tiron: ['espalda', 'biceps'] };

/**
 * Qué sesiones de la semana quedan opcionales, `n` de ellas. En orden:
 *  1. las que ya eran opcionales en el plan anterior (`antes`): si la persona eligió una, se respeta;
 *  2. cuerpo completo en una semana de torso y pierna: repite lo de las demás;
 *  3. del grupo con más sesiones, para que no quede un grupo sin ningún día firme;
 *  4. del grupo que menos trabaja las prioridades y, si da lo mismo, no pierna;
 *  5. la última letra: antes Torso B que Torso A.
 * @returns {Set<number>} los lugares en la semana (no las plantillas: una semana importada puede repetir una sesión)
 */
export function elegirOpcionales(plantillas, n, { prioridades = [], antes = [] } = {}) {
  const peso = zonas => (zonas || []).reduce((a, m) => a + (prioridades.includes(m) ? prioridades.length - prioridades.indexOf(m) : 0), 0);
  const fuera = new Set(), mezcla = plantillas.some(t => familia(t) !== 'cuerpo');
  while (fuera.size < Math.min(n, plantillas.length)) {
    const quedan = plantillas.map((t, i) => ({ t, i })).filter(x => !fuera.has(x.i)), cuantas = t => quedan.filter(x => familia(x.t) === familia(t)).length;
    const clave = ({ t }) => [antes.includes(t) ? 0 : 1, mezcla && familia(t) === 'cuerpo' ? 0 : 1, -cuantas(t), peso(ZONAS[familia(t)]), familia(t) === 'pierna' ? 1 : 0, peso(ZONAS_SESION[t])];
    const letra = ({ t }) => t.match(/_([a-f])$/)?.[1] || '';
    const comparar = (a, b) => {
      const x = clave(a), y = clave(b), k = x.findIndex((v, j) => v !== y[j]);
      return k >= 0 ? x[k] - y[k] : letra(b).localeCompare(letra(a)) || b.i - a.i;
    };
    fuera.add(quedan.sort(comparar)[0].i);
  }
  return fuera;
}

/** Las sesiones opcionales de la última semana normal del plan. */
export function opcionalesDelPlan(plan) {
  const dias = (plan?.dias || []).filter(d => d.semana >= 1 && d.semana !== plan.semana_descarga && d.plantilla && d.ejercicios?.length);
  const ultima = Math.max(0, ...dias.map(d => d.semana));
  return dias.filter(d => d.semana === ultima && d.firme === false).map(d => d.plantilla);
}

// La frase de la justificación del plan: dice cuáles son opcionales y, al rehacer, si eso salió del perfil.
const FIRMES = /; \d+ firmes y \d+ opcional(?:es)? \([^)]*\)/;
/** "; 3 firmes y 1 opcional (Torso B)", o '' si todas son firmes. */
export const textoFirmes = (total, focos) => (focos.length ? `; ${total - focos.length} firmes y ${focos.length} ${focos.length === 1 ? 'opcional' : 'opcionales'} (${focos.join(', ')})` : '');
export const fraseFirmes = (justificacion = '') => String(justificacion || '').match(FIRMES)?.[0] || '';
/** La justificación con otra frase de firmes (o sin ella), al final de la frase de los días. */
export function conFraseFirmes(justificacion, frase) {
  const sin = String(justificacion || '').replace(FIRMES, '');
  return frase ? sin.replace(/(\d+ días: [^.;]*)(?:;[^.]*)?\./, (_, dias) => `${dias}${frase}.`) : sin;
}

/** Qué sesiones quedan opcionales al rehacer, si no son las mismas de antes: la app lo muestra y pide el sí. null si no cambia. */
export function textoCambioFirmes(antes, despues) {
  if (!antes || !despues) return null;
  const focos = p => [...new Set(opcionalesDelPlan(p).map(t => p.dias.find(d => d.plantilla === t)?.foco || 'Sesión'))];
  const lista = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
  const a = focos(antes), b = focos(despues);
  if ([...a].sort().join('|') === [...b].sort().join('|')) return null;
  return { titulo: b.length ? `${lista(b)} ${b.length > 1 ? 'quedan opcionales' : 'queda opcional'}` : 'Todas tus sesiones quedan firmes',
    porque: b.length ? `Las demás quedan firmes. Si no vas a ${b.length > 1 ? 'las opcionales' : 'la opcional'}, no ${b.length > 1 ? 'quedan pendientes' : 'queda pendiente'}.` : `Antes ${a.length > 1 ? 'eran opcionales' : 'era opcional'} ${lista(a)}.` };
}
