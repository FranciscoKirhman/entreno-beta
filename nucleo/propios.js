// Ejercicios creados por la persona, como en Hevy: nombre, tipo, músculos y equipo. Se usan como cualquier otro
// (banco, Hoy, historial, récords, gráficos), pero viven en el teléfono y en el respaldo, no en el catálogo del
// servidor. Por eso, al subir a la cuenta, el plan va sin ellos y sus series van sin id (con su nombre, como lo
// importado de Hevy que no calza); al bajar se vuelven a juntar.
import { normalizar, nombrePrincipal } from './catalogo.js';
import { REVISADOS_POR_NOMBRE } from './extras.js';
import { sesionEnTotal } from './brazos.js';
import { medidaDe } from './motor-plan.js';
import { diasDeCuenta, esAparte } from './dia-aparte.js';

export const PREFIJO = 'propio_';
// "Propio" aquí es "no está en el catálogo del servidor": los creados por la persona y los del banco ampliado
// (extra_…), que suben sin id y con su nombre, y al bajar recuperan su id por el nombre (idsPropios).
export const PREFIJO_EXTRA = 'extra_';
export const esPropio = id => typeof id === 'string' && (id.startsWith(PREFIJO) || id.startsWith(PREFIJO_EXTRA));

// Qué tipo de ejercicio es: decide cómo se prescribe y se anota.
export const TIPOS_PROPIO = {
  peso: { nombre: 'Con peso', tipo: 'aislamiento', medida: 'reps' },
  principal: { nombre: 'Con peso, ejercicio principal', tipo: 'compuesto', medida: 'reps' },
  corporal: { nombre: 'Peso corporal', tipo: 'aislamiento', medida: 'reps' },
  tiempo: { nombre: 'Por tiempo (como la plancha)', tipo: 'core', medida: 'seg' },
  distancia: { nombre: 'Peso y distancia', tipo: 'aislamiento', medida: 'm' },
};

/**
 * @param datos { nombre, clase (de TIPOS_PROPIO), musculos: [ids], equipamiento: [ids] }
 * @param indice el catálogo con los propios ya cargados (para no repetir nombres)
 * @returns {{ejercicio} | {error}}
 */
export function crearPropio(datos, indice) {
  const nombre = String(datos.nombre || '').trim().replace(/\s+/g, ' ');
  if (nombre.length < 3) return { error: 'Escribe un nombre de al menos 3 letras.' };
  if (nombre.length > 60) return { error: 'El nombre puede tener hasta 60 letras.' };
  const clase = TIPOS_PROPIO[datos.clase] ? datos.clase : 'peso';
  if (!datos.musculos?.length) return { error: 'Elige al menos un músculo.' };
  const n = normalizar(nombre);
  const repetido = indice.ejercicios.find(e => [e.nombre, e.nombre_hevy, ...(e.alias || [])].some(x => x && normalizar(x) === n));
  if (repetido) return { error: `Ya existe "${repetido.nombre}". Búscalo en el banco.` };
  const base = n.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'ejercicio';
  let id = `${PREFIJO}${base}`;
  for (let i = 2; indice.porId.has(id); i++) id = `${PREFIJO}${base}_${i}`;
  const t = TIPOS_PROPIO[clase];
  return { ejercicio: {
    id, nombre, nombre_hevy: null, alias: [], patron: clase === 'distancia' ? 'transporte' : 'propio',
    musculos_primarios: datos.musculos.slice(0, 3), musculos_secundarios: [], equipamiento: clase === 'corporal' ? [] : [...new Set(datos.equipamiento || [])],
    carga_articular: [], nivel_minimo: 'principiante', tipo: t.tipo, preferencia: 9, propio: true, clase, medida: t.medida,
  } };
}

/** El plan para subir a la cuenta: sin los ejercicios propios (el servidor solo conoce el catálogo). */
export function planSinPropios(plan) {
  // Con una sesión libre abierta, a la cuenta va lo que tocaba ese día (nucleo/dia-aparte.js).
  const dias = diasDeCuenta(plan?.dias);
  if (dias !== plan?.dias) plan = { ...plan, dias };
  if (!plan?.dias?.some(d => d.ejercicios?.some(e => esPropio(e.ejercicio_id)))) return plan;
  return { ...plan, dias: plan.dias.map(d => ({ ...d, ejercicios: d.ejercicios.filter(e => !esPropio(e.ejercicio_id)).map((e, i) => ({ ...e, orden: i })) })) };
}

// Los ejercicios fuera del catálogo de cada día del plan, con su posición: fecha → [[ejercicio, índice], …].
const propiosPorDia = plan => new Map(diasDeCuenta(plan?.dias || []).map(d => [d.fecha, (d.ejercicios || []).map((e, i) => [e, i]).filter(([e]) => esPropio(e.ejercicio_id))]).filter(([, xs]) => xs.length));

function juntar(planCuenta, propios) {
  if (!propios.size) return planCuenta;
  const conSuyos = d => {
    const xs = d && propios.get(d.fecha);
    if (!xs) return d;
    const ejercicios = [...d.ejercicios];
    for (const [e, i] of xs) if (!ejercicios.some(x => x.ejercicio_id === e.ejercicio_id)) ejercicios.splice(Math.min(i, ejercicios.length), 0, e);
    return { ...d, ejercicios: ejercicios.map((e, i) => ({ ...e, orden: i })) };
  };
  return { ...planCuenta, dias: planCuenta.dias.map(d => (esAparte(d) ? { ...d, planificado: d.planificado && conSuyos({ ...d.planificado, fecha: d.fecha }) } : conSuyos(d))) };
}

/** Al bajar el plan de la cuenta, vuelve a poner los ejercicios propios del plan del teléfono en sus días. */
export function conPropios(planCuenta, planLocal) {
  if (!planCuenta?.dias || !planLocal?.dias?.length) return planCuenta;
  return juntar(planCuenta, propiosPorDia(planLocal));
}

/**
 * Lo que el plan de la cuenta no guarda (ejercicios propios y del banco ampliado), para guardarlo aparte en la cuenta
 * y que otro teléfono lo recupere: { inicio, dias: [{ fecha, ejercicios: [[ejercicio, índice], …] }] }, o {} sin ellos.
 */
export function propiosDelPlan(plan) {
  const xs = propiosPorDia(plan);
  return xs.size ? { inicio: plan.inicio || null, dias: [...xs].map(([fecha, ejercicios]) => ({ fecha, ejercicios })) } : {};
}

/** El plan con los propios guardados en la cuenta (solo si son de este mismo plan, por su fecha de inicio). */
export function conPropiosGuardados(plan, guardado) {
  if (!plan?.dias || !guardado?.dias?.length || (guardado.inicio || null) !== (plan.inicio || null)) return plan;
  return juntar(plan, new Map(guardado.dias.map(d => [d.fecha, d.ejercicios])));
}

/** Series y notas para la cuenta: las de un ejercicio propio van sin id, con su nombre; la nota lleva el id en sus respuestas. */
export const sinIdPropio = xs => (xs || []).map(x => (esPropio(x.ejercicio_id) ? { ...x, ejercicio_id: null, ...(x.respuestas ? { respuestas: { ...x.respuestas, ejercicio: x.ejercicio_id } } : {}) } : x));

/** Al bajar las sesiones: las series sin id cuyo nombre es el de un ejercicio propio (o uno del banco ampliado que ya se revisó) recuperan su id.
 *  Además, lo anotado por lado en las isolaterales pasa a total (nucleo/brazos.js). */
export function idsPropios(sesiones, propios = []) {
  const porNombre = new Map([...REVISADOS_POR_NOMBRE, ...propios].map(p => [normalizar(nombrePrincipal(p)), p.id]));
  const suyo = n => (!n.ejercicio_id && esPropio(n.respuestas?.ejercicio) ? { ...n, ejercicio_id: n.respuestas.ejercicio } : n);
  return sesiones.map(s => sesionEnTotal({ ...s, ...(s.notas ? { notas: s.notas.map(suyo) } : {}), series: (s.series || []).map(x => (!x.ejercicio_id && porNombre.has(normalizar(x.ejercicio_nombre)) ? { ...x, ejercicio_id: porNombre.get(normalizar(x.ejercicio_nombre)) } : x)) }));
}

// Palabras que no dicen nada del ejercicio ("de", "con", "en"): no cuentan al buscar parecidos.
const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'con', 'a', 'al', 'y', 'para', 'por', 'un', 'una', 'the', 'with', 'on']);
// Lo que el nombre dice del equipo manda sobre el del parecido: "curl con polea" va con poleas aunque el más parecido sea con barra.
const EQUIPO_POR_PALABRA = [[/^mancuern|^dumbbell/, 'mancuernas'], [/^polea|^cable/, 'poleas'], [/^kettlebell|^pesa rusa/, 'kettlebells'], [/^smith/, 'smith'], [/^banda|^elastic/, 'bandas'], [/^barra$|^barbell/, 'barra_rack'], [/^maquina|^machine/, 'maquinas']];
const palabras = t => normalizar(t).split(' ').filter(p => p.length > 1 && !VACIAS.has(p));
const calza = (p, q) => p === q || (p.length >= 4 && q.length >= 4 && (p.startsWith(q.slice(0, 5)) || q.startsWith(p.slice(0, 5))));

/**
 * Crear ejercicio (alternativa 32 de las selecciones, 18 de diciembre de 2026): con el nombre escrito, una propuesta de
 * músculo principal, otros músculos, equipo y tipo, sacada de los ejercicios del banco que más se le parecen por nombre.
 * Sin IA pagada. Es solo un punto de partida: la persona cambia lo que quiera antes de crearlo.
 * @returns {{principal, otros, equipo, clase, parecidos} | null} null si ningún ejercicio del banco se le parece.
 */
export function proponerPropio(nombre, indice) {
  const buscadas = palabras(nombre);
  if (!buscadas.length) return null;
  const puntaje = e => {
    const suyas = [e.nombre, e.nombre_hevy, ...(e.alias || [])].filter(Boolean).flatMap(palabras);
    return buscadas.filter(p => suyas.some(q => calza(p, q))).length;
  };
  const top = indice.ejercicios.filter(e => !e.propio && !e.extra).map(e => ({ e, n: puntaje(e) })).filter(x => x.n > 0)
    .sort((a, b) => b.n - a.n || (a.e.preferencia ?? 9) - (b.e.preferencia ?? 9)).slice(0, 5);
  if (!top.length) return null;
  const mejor = top[0].n, cerca = top.filter(x => x.n === mejor);
  const votos = new Map();
  for (const { e, n } of cerca) e.musculos_primarios.forEach((m, i) => votos.set(m, (votos.get(m) || 0) + n * (i ? 1 : 2)));
  const principal = [...votos].sort((a, b) => b[1] - a[1])[0][0];
  const otros = [...new Set([...cerca.flatMap(x => x.e.musculos_primarios), ...cerca[0].e.musculos_secundarios])].filter(m => m !== principal).slice(0, 2);
  const porPalabra = EQUIPO_POR_PALABRA.find(([re]) => buscadas.some(p => re.test(p)))?.[1];
  const e0 = cerca[0].e;
  const equipo = porPalabra ? [porPalabra] : [...e0.equipamiento];
  const medida = medidaDe(e0);
  const clase = medida === 'seg' ? 'tiempo' : medida === 'm' ? 'distancia' : !equipo.length ? 'corporal' : e0.tipo === 'compuesto' ? 'principal' : 'peso';
  return { principal, otros, equipo, clase, parecidos: cerca.slice(0, 3).map(x => x.e.nombre) };
}
