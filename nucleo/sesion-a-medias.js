// Sesión hecha a medias: algunos ejercicios sí y otros no (pedido de Francisco, 15 de diciembre de 2026, sección 9 de
// los pendientes). La app no pregunta nada al terminar: si se dejó algo, lo más probable es que no se quiso, o que se
// hizo otro ejercicio para probar. Lo que importa es qué hace la app con eso, en silencio:
//   - El día queda "hecha en parte" con su porcentaje (nucleo/registrado.js, parteHecha).
//   - Todo lo hecho cuenta, del plan o agregado, en las series de sus músculos.
//   - Lo no hecho mantiene su peso y no se arrastra: no se suma a la sesión siguiente ni crea sesiones extra.
//   - Lo que cubre la semana (faltaEnLaSemana): si a un músculo le faltan series y queda una sesión de la semana con
//     espacio para ese músculo, esa sesión lo dice en una línea al abrirla. No cambia nada.
//   - Lo que se repite se aprende (loQueSeRepite): un ejercicio del plan saltado 3 veces mientras se hace otro del mismo
//     músculo, o un ejercicio agregado 3 veces, aparece en el check-in semanal como sugerencia. Nunca cambia el plan solo.
import { estadoDelPlan } from './registrado.js';
import { esDeTrabajoGuardada } from './registro.js';
import { sumarDias, diaSemana } from './agenda.js';

export const FALTAN_MIN = 2;     // menos de esto que falte a un músculo en la semana no vale una línea
export const TOPE_SESION = 10;   // series de un músculo en una sesión: más rinde poco (semana-a-medias.js)
export const VECES = 3;          // desde cuántas veces algo se repite y se sugiere

const NOMBRE_MUSCULO = {
  gluteo: 'glúteo', cuadriceps: 'cuádriceps', femoral: 'femoral', aductor_abductor: 'aductores y abductores', pecho: 'pecho',
  espalda: 'espalda', hombro: 'hombro', biceps: 'bíceps', triceps: 'tríceps', core: 'core', pantorrilla: 'pantorrilla',
  antebrazo: 'antebrazo', trapecio: 'trapecio', erectores: 'zona lumbar',
};
export const nombreMusculo = m => NOMBRE_MUSCULO[m] || String(m).replace(/_/g, ' ');
const lunesDe = f => sumarDias(f, -((diaSemana(f) + 6) % 7));
const lista = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
const entrena = d => Boolean(d?.ejercicios?.length) && d.foco !== 'Sesión libre';
const musculos = (id, indice) => [...new Set(indice?.porId?.get(id)?.musculos_primarios || [])];
const nombre = (id, indice) => indice?.porId?.get(id)?.nombre || id;

/** Series de trabajo de una sesión guardada por ejercicio (todas, del plan o agregadas). */
function trabajo(sesion) {
  const m = new Map();
  for (const s of sesion?.series || []) if (s?.ejercicio_id && esDeTrabajoGuardada(s)) m.set(s.ejercicio_id, (m.get(s.ejercicio_id) || 0) + 1);
  return m;
}
function porMusculo(pares, indice, acc = {}) {
  for (const [id, n] of pares) for (const m of musculos(id, indice)) acc[m] = (acc[m] || 0) + n;
  return acc;
}
const delPlan = d => (d.ejercicios || []).map(e => [e.ejercicio_id, Number(e.series) || 0]);

/**
 * Lo que le faltó a cada músculo en las sesiones ya hechas de la semana de `fecha`, si `fecha` es la sesión de la semana
 * que tiene espacio para sumarlo. Solo mira sesiones hechas (en parte o enteras): una sesión no hecha tiene su propio
 * aviso (pendientes, semana a medias). Lo hecho de más en un músculo (un ejercicio agregado) cubre lo que faltó.
 * @returns {{musculos: {musculo, faltan}[], texto: string} | null}
 */
export function faltaEnLaSemana(plan, sesiones, fecha, { hoy, marcas = {}, indice } = {}) {
  const lunes = lunesDe(fecha), domingo = sumarDias(lunes, 6);
  const dias = (plan?.dias || []).filter(d => entrena(d) && d.fecha >= lunes && d.fecha <= domingo).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const abierta = dias.find(d => d.fecha === fecha);
  if (!abierta || fecha < hoy) return null;
  const reg = estadoDelPlan(plan, sesiones, { hoy, marcas });
  if (reg.porDia.get(fecha)?.sesion) return null; // ya hecha
  const planeado = {}, hecho = {};
  for (const d of dias) {
    const e = reg.porDia.get(d.fecha);
    if (d.fecha >= fecha || !e?.sesion) continue;
    porMusculo(delPlan(d), indice, planeado);
    porMusculo([...trabajo(e.sesion)], indice, hecho);
  }
  const faltan = Object.keys(planeado).map(m => ({ musculo: m, faltan: planeado[m] - (hecho[m] || 0) })).filter(x => x.faltan >= FALTAN_MIN);
  if (!faltan.length) return null;
  // Cada músculo lo dice una sola sesión: la primera que queda en la semana con espacio para ese músculo.
  const quedan = dias.filter(d => d.fecha >= hoy && !reg.porDia.get(d.fecha)?.sesion && reg.porDia.get(d.fecha)?.t !== 'saltada');
  const espacio = (d, m) => (porMusculo(delPlan(d), indice)[m] || 0) < TOPE_SESION;
  const aqui = faltan.filter(x => quedan.find(d => espacio(d, x.musculo))?.fecha === fecha)
    .sort((a, b) => b.faltan - a.faltan).slice(0, 2)
    .map(x => ({ ...x, faltan: Math.min(x.faltan, TOPE_SESION - (porMusculo(delPlan(abierta), indice)[x.musculo] || 0)) }));
  if (!aqui.length) return null;
  const partes = aqui.map(x => `${x.faltan} series de ${nombreMusculo(x.musculo)}`);
  return { musculos: aqui, texto: `Esta semana quedaron ${lista(partes)} sin hacer. Si te sobra energía, puedes sumarlas hoy; si no, sigue igual.` };
}

/**
 * Lo que se repite en las sesiones hechas del plan, hasta `hoy`:
 *  - cambiar: un ejercicio del plan que se saltó VECES o más mientras en la misma sesión se hacía otro, agregado, del
 *    mismo músculo. Solo si todavía queda en el plan.
 *  - agregar: un ejercicio que no estaba en el día del plan y se hizo VECES o más. Solo si no queda en el plan.
 * `descartadas`: claves que la persona ya dejó pasar. Nunca cambia el plan: el check-in lo pregunta.
 * @returns {{clave, tipo: 'cambiar'|'agregar', id, por?, veces, titulo, texto, mensaje}[]}
 */
export function loQueSeRepite(plan, sesiones, { hoy, marcas = {}, indice, descartadas = {} } = {}) {
  const reg = estadoDelPlan(plan, sesiones, { hoy, marcas });
  const dias = (plan?.dias || []).filter(entrena);
  const futuros = new Set(dias.filter(d => d.fecha >= hoy).flatMap(d => (d.ejercicios || []).map(e => e.ejercicio_id)));
  const pares = new Map(), agregados = new Map();
  for (const d of dias) {
    const e = reg.porDia.get(d.fecha);
    if (!e?.sesion || d.fecha >= hoy) continue;
    const hechos = trabajo(e.sesion), planIds = new Set((d.ejercicios || []).map(x => x.ejercicio_id));
    const extra = [...hechos.keys()].filter(id => !planIds.has(id));
    for (const id of extra) agregados.set(id, (agregados.get(id) || 0) + 1);
    for (const id of planIds) {
      if (hechos.has(id)) continue;
      const mios = musculos(id, indice);
      for (const otro of extra) if (musculos(otro, indice).some(m => mios.includes(m))) {
        const k = `${id}>${otro}`;
        pares.set(k, (pares.get(k) || 0) + 1);
      }
    }
  }
  const out = [], usados = new Set();
  for (const [k, veces] of [...pares].sort((a, b) => b[1] - a[1])) {
    const [id, por] = k.split('>');
    if (veces < VECES || !futuros.has(id) || futuros.has(por) || usados.has(id) || usados.has(por)) continue;
    usados.add(id); usados.add(por);
    const clave = `cambiar:${id}:${por}`;
    if (descartadas[clave]) continue;
    const a = nombre(id, indice), b = nombre(por, indice);
    out.push({ clave, tipo: 'cambiar', id, por, veces, titulo: `${b} en vez de ${a}`,
      texto: `Las últimas ${veces} veces dejaste ${a} y en su lugar hiciste ${b}. ¿Lo dejo en tu plan?`,
      mensaje: `En mis sesiones dejé ${a} ${veces} veces y en su lugar hice ${b}. ¿Me propones cambiarlo en el plan? Muéstrame cómo quedaría antes de cambiar nada.` });
  }
  for (const [id, veces] of [...agregados].sort((a, b) => b[1] - a[1])) {
    if (veces < VECES || futuros.has(id) || usados.has(id)) continue;
    const clave = `agregar:${id}`;
    if (descartadas[clave]) continue;
    const a = nombre(id, indice);
    out.push({ clave, tipo: 'agregar', id, veces, titulo: a,
      texto: `Agregaste ${a} en ${veces} sesiones y no está en tu plan. ¿Lo dejo en tu plan?`,
      mensaje: `Agregué ${a} en ${veces} sesiones. ¿Me propones dejarlo en el plan? Muéstrame cómo quedaría antes de cambiar nada.` });
  }
  return out;
}
