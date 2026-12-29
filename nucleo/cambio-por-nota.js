// Cambiar de ejercicio con una nota. Quien llega a la máquina y hace otra cosa lo escribe en la nota del ejercicio
// ("Va a ser incline level row", "Voy a hacer isolateral shoulder press") y sigue anotando las series ahí. Antes la app
// no lo leía: las series quedaban guardadas como el ejercicio del plan y "Para la próxima" bajaba las mancuernas por
// lo que se hizo en una máquina (Francisco, 1 de diciembre de 2026). Aquí se reconoce el ejercicio nombrado, en español
// o con su nombre de Hevy en inglés y con errores de tipeo, para que la sesión viva lo cambie (nucleo/sesion-viva.js)
// y para corregir una sesión ya guardada (pasarSeriesA).
import { normalizar, nombrePrincipal } from './catalogo.js';
import { buscarDeLaPersona } from './nombres-elegidos.js';
import { admiteUnBrazo, conMarcaTotal } from './brazos.js';

// Lo que anuncia el cambio. Sin una de estas frases, nombrar otro ejercicio no cuenta ("el remo me duele" no cambia).
const ANUNCIO = /\b(voy a hacer|voy a ser|voy con|vamos con|va a ser|sera|lo cambio por|lo cambie por|cambio por|cambie por|cambio a|cambie a|cambiado por|reemplazo por|lo reemplace por|reemplazado por|en vez de esto|mejor hago|hago|hice|lo hice en|lo hago en|lo hare en|hare|haciendo|me toco|esta ocupada hago|uso la|use la|en la maquina de)\b/;
// Lo que corta el nombre: lo que viene después ya es otra cosa ("porque", "que", una coma).
const CORTE = /\s(porque|pq|ya que|que|pero|para|y despues|despues|mejor que|en vez de)\s/;
// Palabras que no distinguen un ejercicio de otro.
const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'con', 'a', 'al', 'un', 'una', 'y', 'machine', 'maquina', 'the', 'por', 'para', 'mi', 'su']);
// Palabras que se escriben de varias formas: todas cuentan como la misma.
const IGUALES = { iso: 'isolateral', isolaterales: 'isolateral', level: 'lever', palanca: 'lever', hombro: 'hombros', shoulder: 'hombros', row: 'remo', pulldown: 'jalon', press: 'press', inclinado: 'incline', inclinada: 'incline', inclined: 'incline', chest: 'pecho', supported: 'apoyo', declinado: 'decline', alto: 'high', mancuerna: 'mancuernas', dumbbell: 'mancuernas', dumbbells: 'mancuernas', barbell: 'barra', cable: 'polea', poleas: 'polea' };

const palabras = t => normalizar(t).replace(/\biso lateral\b/g, 'isolateral').split(' ').filter(p => p && !VACIAS.has(p)).map(p => IGUALES[p] || p);
const distancia = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};
// Dos palabras son la misma con un error de tipeo, si son largas ("lever" y "levr"); las cortas, exactas.
const parecidas = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && distancia(a, b) <= 1);

/** Cuánto se parece lo escrito a un nombre (0 a 1): palabras en común sobre las del nombre y las escritas. */
function parecido(escritas, nombre) {
  const del = [...new Set(palabras(nombre))];
  if (!del.length || !escritas.length) return 0;
  const enComun = del.filter(p => escritas.some(q => parecidas(p, q))).length;
  return (2 * enComun) / (del.length + escritas.length);
}

/** Lo que viene después del anuncio, hasta el corte: el nombre del ejercicio que se va a hacer. null sin anuncio. */
export function nombreAnunciado(texto) {
  // Frase por frase: la coma o el punto también cortan el nombre ("lo cambié por X, la otra estaba ocupada").
  for (const frase of String(texto || '').split(/[,.;:!?¡¿()\n]/)) {
    const nombre = anunciadoEn(frase);
    if (nombre) return nombre;
  }
  return null;
}

function anunciadoEn(frase) {
  const t = ` ${normalizar(frase)} `;
  const m = ANUNCIO.exec(t);
  if (!m) return null;
  const resto = ` ${t.slice(m.index + m[0].length)} `;
  const c = CORTE.exec(resto);
  const nombre = (c ? resto.slice(0, c.index) : resto).trim();
  return nombre || null;
}

/**
 * El ejercicio al que se cambió, según la nota; null si la nota no anuncia un cambio o no se reconoce el nombre.
 * @param texto   la nota
 * @param indice  catálogo (nucleo/catalogo.js: crearIndice)
 * @param actual  id del ejercicio de la tarjeta: nombrarlo a él no es un cambio
 * @returns {object|null} el ejercicio del catálogo
 */
export function ejercicioDeNota(texto, indice, actual = null) {
  const nombre = nombreAnunciado(texto);
  if (!nombre) return null;
  const escritas = [...new Set(palabras(nombre))];
  if (!escritas.length) return null;
  // Escrito igual a uno de sus nombres, o con el que le puso la persona: es ese. Si calza con dos, y uno es el de la
  // tarjeta, no hay cambio.
  if (actual && indice.compartidos?.get(normalizar(nombre))?.includes(actual)) return null;
  const exacto = buscarDeLaPersona(indice, nombre);
  if (exacto && !exacto.propio && !exacto.extra) return exacto.id === actual ? null : exacto;
  const delActual = actual ? indice.porId.get(actual) : null;
  let mejor = null, puntaje = 0;
  for (const ej of indice.ejercicios) {
    if (ej.propio || ej.extra) continue;
    // Una palabra suelta ("voy a hacer remo") no dice cuál: sin esto calzaba con "Remo en máquina", uno de sus otros nombres.
    const otros = (ej.alias || []).filter(n => escritas.length > 1 || !normalizar(n).includes(' '));
    // Si calza igual con el nombre de uno y con otro nombre de otro, gana el nombre.
    let p = Math.max(...[ej.nombre, nombrePrincipal(ej), ej.nombre_hevy].filter(Boolean).map(n => parecido(escritas, n)), ...otros.map(n => parecido(escritas, n) - 0.01));
    // Con dos parecidos, gana el del mismo movimiento que el de la tarjeta (un remo por otro remo).
    if (delActual && ej.patron === delActual.patron) p += 0.02;
    if (p > puntaje) { mejor = ej; puntaje = p; }
  }
  if (!mejor || puntaje < 0.74 || mejor.id === actual) return null;
  return mejor;
}

/**
 * Corrige una sesión guardada: las series y la nota de un ejercicio pasan a otro. Lo demás queda igual.
 * @returns la sesión nueva (copia), o la misma si no había nada que pasar
 */
export function pasarSeriesA(sesion, deId, ej) {
  if (!sesion || !ej || deId === ej.id || !(sesion.series || []).some(s => s.ejercicio_id === deId)) return sesion;
  const yaEstaba = (sesion.series || []).some(s => s.ejercicio_id === ej.id);
  const series = sesion.series.map(s => (s.ejercicio_id === deId ? { ...s, ejercicio_id: ej.id, ejercicio_nombre: nombrePrincipal(ej) } : s));
  // Si el ejercicio nuevo ya tenía nota ese día, se queda con la suya: la del anterior se pierde con él.
  const notas = (sesion.notas || []).flatMap(n => (n.ejercicio_id !== deId ? [n] : yaEstaba && (sesion.notas || []).some(x => x.ejercicio_id === ej.id) ? [] : [{ ...n, ejercicio_id: ej.id }]));
  // Si el nuevo es isolateral, el peso ya viene en total: sin la marca se duplicaría (nucleo/brazos.js).
  return { ...sesion, series, notas: admiteUnBrazo(ej) ? conMarcaTotal(notas, [ej.id], sesion.fecha) : notas };
}

// De peso corporal → el mismo con la ayuda de una máquina.
const CON_AYUDA = { dominadas: 'dominadas_asistidas', dominadas_supinas: 'dominadas_supinas_asistidas', dominadas_neutras: 'dominadas_neutras_asistidas', dominadas_escapulares: 'dominadas_escapulares_asistidas', fondos: 'fondos_asistidos', fondos_triceps: 'fondos_triceps_asistidos' };
/** Desde cuántos kilos y repeticiones se pregunta si eran ayuda: 20 kg de lastre con 8 o más repeticiones es muy raro. */
const AYUDA = { kg: 20, reps: 8 };
/**
 * ¿Los kilos de un ejercicio de peso corporal eran la ayuda de la máquina? (6 de diciembre de 2026: dominadas
 * escapulares con 61 kg por 20, porque no existía la versión asistida.) No se cambia solo: la app pregunta.
 * @returns {{de, a, kg}[]}
 */
function ayudasDeSesion(sesion, indice) {
  return Object.entries(CON_AYUDA).flatMap(([de, id]) => {
    const raras = (sesion?.series || []).filter(s => s.ejercicio_id === de && Number(s.carga_kg) >= AYUDA.kg && Number(s.reps) >= AYUDA.reps);
    const a = indice.porId.get(id);
    return raras.length && a ? [{ de, a, kg: Math.max(...raras.map(s => Number(s.carga_kg))) }] : [];
  });
}

/**
 * Las correcciones que propone una sesión guardada: cada ejercicio cuya nota dice que se hizo otro, y los de peso
 * corporal con tantos kilos que parecen la ayuda de una máquina.
 * @param eraLastre ids que la persona ya confirmó que eran peso agregado
 * @returns {{de, a, nota?, kg?}[]} de: id anotado; a: el ejercicio del catálogo; con nota, lo dice ella; con kg, la ayuda
 */
export function correccionesDeSesion(sesion, indice, { eraLastre = [] } = {}) {
  const porNota = correccionesPorNota(sesion, indice), vistos = new Set([...eraLastre, ...porNota.map(c => c.de)]);
  return [...porNota, ...ayudasDeSesion(sesion, indice).filter(c => !vistos.has(c.de))];
}

function correccionesPorNota(sesion, indice) {
  const conSeries = new Set((sesion?.series || []).map(s => s.ejercicio_id).filter(Boolean));
  return (sesion?.notas || []).flatMap(n => {
    if (!n.ejercicio_id || !conSeries.has(n.ejercicio_id) || !n.nota) return [];
    const a = ejercicioDeNota(n.nota, indice, n.ejercicio_id);
    return a ? [{ de: n.ejercicio_id, a, nota: n.nota }] : [];
  });
}
