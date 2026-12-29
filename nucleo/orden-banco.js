// Qué ejercicio sale primero al buscar, agregar o reemplazar: lo que la persona ya usa, después lo común (polea, peso del
// cuerpo, con ayuda, con lastre, mancuernas, barra) y al final las máquinas específicas y el banco ampliado. Francisco, 7
// de diciembre de 2026: "da máquinas muy específicas en vez de poleas con peso, ayuda, lastre, etc.".
// Es solo el orden en que se muestran: "preferencia" (contenido/ejercicios.json) sigue siendo del generador de planes.
import { normalizar, nombrePrincipal } from './catalogo.js';
import { leerBusqueda, calzaUnidad, paraComparar } from './sinonimos-ejercicios.js';

// De más a menos común dentro de cada movimiento. Las variantes de una familia van seguidas.
const COMUNES = [
  // Espalda
  'jalon_polea', 'dominadas', 'dominadas_asistidas', 'dominadas_lastre', 'dominadas_banda', 'remo_polea', 'remo_barra', 'remo_mancuerna', 'remo_maquina',
  'dominadas_supinas', 'dominadas_supinas_asistidas', 'dominadas_supinas_lastre', 'dominadas_neutras', 'dominadas_neutras_asistidas',
  'jalon_agarre_cerrado', 'jalon_neutro', 'jalon_supino', 'jalon_un_brazo', 'jalon_maquina', 'remo_polea_un_brazo', 'remo_polea_v', 'remo_polea_ancho', 'remo_t', 'pullover_polea',
  // Pecho
  'press_banca_barra', 'press_banca_mancuernas', 'press_inclinado_mancuernas', 'press_inclinado_barra', 'press_pecho_maquina', 'flexiones',
  'fondos', 'fondos_asistidos', 'fondos_lastre', 'fondos_banda', 'cruce_poleas', 'aperturas_maquina', 'aperturas_mancuernas',
  // Hombro
  'press_hombro_mancuernas', 'press_militar_barra', 'elevaciones_laterales', 'elevaciones_laterales_polea', 'press_hombro_maquina', 'face_pull', 'posterior_polea', 'posterior_maquina', 'elevaciones_frontales',
  // Bíceps y tríceps
  'curl_mancuernas', 'curl_barra', 'curl_polea', 'curl_martillo', 'curl_barra_ez', 'curl_inclinado', 'curl_predicador_maquina', 'curl_maquina',
  'triceps_polea', 'triceps_cuerda', 'triceps_sobre_cabeza', 'triceps_mancuerna', 'rompecraneos', 'fondos_triceps', 'fondos_triceps_asistidos', 'fondos_triceps_lastre', 'fondos_banco', 'triceps_maquina',
  // Pierna y glúteo
  'sentadilla_barra', 'sentadilla_mancuernas', 'sentadilla_goblet', 'sentadilla_smith', 'sentadilla_corporal', 'prensa', 'sentadilla_hack', 'bulgara_mancuernas', 'bulgara',
  'zancadas_mancuernas', 'zancadas_caminando', 'zancadas_corporal', 'extension_cuadriceps', 'curl_femoral_sentado', 'curl_femoral_acostado',
  'hip_thrust_barra', 'hip_thrust_maquina', 'hip_thrust_smith', 'patada_gluteo_polea', 'puente_gluteo', 'patada_gluteo_maquina',
  'peso_muerto_rumano_barra', 'peso_muerto_rumano_mancuernas', 'peso_muerto_barra', 'abductora', 'aductora', 'pantorrilla_de_pie', 'pantorrilla_maquina', 'pantorrilla_prensa',
  // Abdomen
  'crunch_polea', 'crunch', 'crunch_lastre', 'crunch_maquina', 'plancha', 'elevacion_rodillas_colgado', 'elevacion_piernas_colgado', 'rueda_abdominal',
];
const PUESTO = new Map(COMUNES.map((id, i) => [id, i]));
/** El puesto de un ejercicio entre los comunes; los demás van después, por su preferencia. */
const puesto = e => PUESTO.get(e.id) ?? 1000 + (Number(e.preferencia) || 9);

// Máquinas que no hay en todos los gimnasios y no se reconocen por la regla de abajo.
const ESPECIFICAS = new Set(['remo_maquina_cable', 'abductor_de_pie']);
/** Máquina específica: isolateral (Hammer Strength y parecidas) o una variante rara de otra máquina. */
export const esEspecifica = e => Boolean(e) && !e.propio && !e.extra && (ESPECIFICAS.has(e.id) || /iso ?lateral/.test(normalizar(`${nombrePrincipal(e)} ${e.nombre_hevy || ''}`))
  || (e.preferencia >= 5 && e.equipamiento.length === 1 && e.equipamiento[0] === 'maquinas'));

/** Con qué se hace, en el orden de los botones del banco. */
export const TIPOS_CARGA = Object.freeze([['polea', 'Polea'], ['mancuernas', 'Mancuernas'], ['barra', 'Barra'], ['maquina', 'Máquina'], ['corporal', 'Peso corporal'], ['ayuda', 'Con ayuda'], ['lastre', 'Con lastre']]);
// El equipo del catálogo dice dónde se hace, no con qué se carga: el predicador es de barra, el remo invertido cuelga de la Smith.
const TIPO_FIJO = { curl_predicador_barra: 'barra', remo_invertido: 'corporal', hiperextension_gluteo: 'lastre' };
const APOYO = new Set(['banco', 'barra_dominadas', 'paralelas', 'banco_predicador', 'rueda_abdominal']);
/** El tipo de carga de un ejercicio (TIPOS_CARGA); null en cardio, movilidad y bandas, que se buscan por equipo. */
export function tipoDeCarga(e) {
  if (TIPO_FIJO[e.id]) return TIPO_FIJO[e.id];
  if (e.tipo === 'cardio' || e.tipo === 'movilidad') return null;
  const q = e.equipamiento, hay = (...xs) => xs.some(x => q.includes(x));
  if (e.asistido || (hay('bandas') && (hay('barra_dominadas', 'paralelas') || /\basistid/.test(normalizar(nombrePrincipal(e)))))) return 'ayuda';
  if (e.lastre || (q.every(x => APOYO.has(x)) && /\bcon (lastre|peso(?! (del cuerpo|corporal)))\b/.test(normalizar(nombrePrincipal(e))))) return 'lastre';
  if (hay('mancuernas', 'kettlebells')) return 'mancuernas';
  if (hay('barra_rack', 'barra_ez')) return 'barra';
  if (hay('poleas', 'jalon')) return 'polea';
  if (hay('bandas')) return null;
  return q.every(x => APOYO.has(x)) ? 'corporal' : 'maquina';
}

// "dominadas" encuentra "Dominada", y "jalones", "Jalón".
const formas = p => [p, ...(p.length > 4 && p.endsWith('s') ? [p.slice(0, -1)] : []), ...(p.length > 5 && p.endsWith('es') ? [p.slice(0, -2)] : [])];
/** ¿Está la palabra en ese texto ya normalizado? Con inicio, solo al comienzo de una palabra. */
export const tienePalabra = (contenido, p, inicio = false) => formas(p).some(f => (inicio ? ` ${contenido}`.includes(` ${f}`) : contenido.includes(f)));
// Cómo se busca un músculo, además de su nombre.
const OTRO_MUSCULO = { core: 'abdominal abdomen core', aductor_abductor: 'aductor abductor' };
/** Los nombres con que se busca un músculo, normalizados. */
export const textoMusculo = (m, nombres = {}) => normalizar(`${m.replaceAll('_', ' ')} ${nombres[m] || ''} ${OTRO_MUSCULO[m] || ''}`);

/** Todos los nombres de un ejercicio: el que ve la persona, el principal, el de Hevy, los otros y los que comparte. */
export const nombresDe = e => [...new Set([e.nombre, nombrePrincipal(e), e.nombre_hevy, ...(e.alias || []), ...(e.compartidos || [])])].filter(Boolean);
// Los nombres listos para comparar: con el banco ampliado son unos 5.000, y se busca con cada letra que se escribe.
const listos = new WeakMap();
const unaPalabra = n => !normalizar(n).includes(' ');
function comparables(e) {
  const firma = `${e.nombre}|${nombrePrincipal(e)}|${e.alias?.length || 0}`;
  let x = listos.get(e);
  if (x?.firma !== firma) { const solos = (e.compartidos || []).filter(unaPalabra), ns = nombresDe(e).filter(n => !solos.includes(n)); listos.set(e, x = { firma, visto: [paraComparar(e.nombre)], todos: ns.map(paraComparar), pegados: ns.map(n => normalizar(n).replaceAll(' ', '')), texto: normalizar(ns.join(' ')), solos: solos.map(normalizar) }); }
  return x;
}
/** El texto de todos sus nombres, normalizado. */
export const textoNombres = e => comparables(e).texto;
/** ¿Sus nombres dicen esta unidad de la búsqueda, con esas palabras o con las de otro país? */
export const nombreCalza = (e, u) => calzaUnidad(comparables(e).todos, u) || (u.clave.length >= 7 && !u.palabras && comparables(e).pegados.some(n => n.includes(u.clave)));
/** Escribió justo un nombre de una palabra que comparte con otro: "planchas" son también las flexiones; "plancha", no. */
export const nombreSuelto = (e, texto) => Boolean(e.compartidos) && comparables(e).solos.includes(normalizar(texto));
/** El nombre por el que apareció, si no es el que se ve: "También: Estocadas con mancuernas". */
export function nombrePorElQueSalio(e, texto) {
  const us = leerBusqueda(texto), palabras = normalizar(texto).split(' ').filter(Boolean);
  if (!palabras.length) return null;
  const literal = n => palabras.every(p => normalizar(n).includes(p));
  if (literal(e.nombre)) return null;
  const ns = nombresDe(e).filter(n => n !== e.nombre && (!unaPalabra(n) || !e.compartidos?.includes(n) || nombreSuelto(e, texto)));
  return ns.find(literal) || (us.every(u => calzaUnidad([paraComparar(e.nombre)], u)) ? null : ns.find(n => us.every(u => calzaUnidad([paraComparar(n)], u)))) || null;
}

const junto = x => normalizar(x).replaceAll(' ', '');
/** Escribió el nombre completo de un ejercicio, con más de una palabra. */
export const esNombreCompleto = (e, texto) => normalizar(texto).includes(' ') && esExacto(e, junto(texto));
/** Escribió el nombre: en español, el inglés de la máquina (con o sin "Machine") u otro nombre. */
const esExacto = (e, q) => [...nombresDe(e), e.nombre_hevy?.replace(/ \(Machine\)$/, '')].some(n => n && junto(n) === q);
/** Qué tan bien calza: 0 en el nombre o en el músculo que más trabaja; 1 en otro de sus nombres o músculos principales; 2, en lo demás. */
function calce(e, palabras, nombres, us) {
  const todas = t => palabras.every(p => tienePalabra(t, p, true));
  const [primero, ...otros] = e.musculos_primarios.map(m => textoMusculo(m, nombres));
  if (todas(normalizar(e.nombre)) || (primero && todas(primero)) || us.every(u => calzaUnidad(comparables(e).visto, u))) return 0;
  return todas(textoNombres(e)) || us.every(u => nombreCalza(e, u)) || otros.some(todas) || nombreSuelto(e, palabras.join(' ')) ? 1 : 2;
}

/**
 * Los ejercicios en el orden en que se muestran, separados en tres grupos:
 *   principales: lo que calza exacto, lo que ya usa y sus favoritos, y lo común;
 *   especificas: las máquinas específicas; arriba solo si las usa, las buscó por su nombre o nada común calza igual de bien;
 *   ampliado:    el banco sin revisión.
 * @param usos        Map id → sesiones en que lo hizo
 * @param favoritos   ids
 * @param disponible  (e) => false si hoy no se puede agregar (va después de los que sí)
 */
export function agruparBanco(ejercicios, { texto = '', nombresMusculos = {}, usos = new Map(), favoritos = [], disponible = () => true } = {}) {
  const palabras = normalizar(texto).split(' ').filter(Boolean), q = palabras.join(''), fav = new Set(favoritos), us = leerBusqueda(texto);
  const xs = ejercicios.map(e => {
    const nivel = palabras.length ? calce(e, palabras, nombresMusculos, us) : 0, exacto = Boolean(q) && esExacto(e, q);
    // Una sola palabra ("dominadas", "jalón") nombra a toda la familia: ahí manda la variante que la persona usa.
    return { e, nivel, completo: exacto && palabras.length > 1, exacto, mio: nivel < 2 && (usos.has(e.id) || fav.has(e.id) || Boolean(e.propio)), uso: usos.get(e.id) || 0, puede: disponible(e), especifica: esEspecifica(e), puesto: puesto(e) };
  });
  const si = (a, b) => Number(b) - Number(a);
  xs.sort((a, b) => si(a.completo, b.completo) || si(a.nivel < 2, b.nivel < 2) || si(a.puede, b.puede) || si(a.mio, b.mio) || a.nivel - b.nivel || b.uso - a.uso || si(a.exacto, b.exacto)
    || a.puesto - b.puesto || a.e.nombre.localeCompare(b.e.nombre, 'es'));
  const comun = Math.min(3, ...xs.filter(x => !x.especifica && !x.e.extra).map(x => x.nivel));
  const grupos = { principales: [], especificas: [], ampliado: [] };
  for (const x of xs) {
    const arriba = x.mio || x.completo;
    grupos[x.e.extra && !arriba ? 'ampliado' : x.especifica && !arriba && x.nivel >= comun ? 'especificas' : 'principales'].push(x.e);
  }
  return grupos;
}
/** Lo mismo, en una sola lista. */
export const ordenarBanco = (ejercicios, opciones) => Object.values(agruparBanco(ejercicios, opciones)).flat();

/** Compara dos ejercicios por lo comunes que son: las máquinas específicas, al final. */
export const masComun = (a, b) => Number(esEspecifica(a)) - Number(esEspecifica(b)) || puesto(a) - puesto(b);

const MOVIMIENTOS = ['tiron_vertical', 'tiron_horizontal', 'empuje_horizontal', 'empuje_vertical', 'hombro_aislado', 'biceps', 'triceps', 'sentadilla', 'bisagra', 'extension_cadera', 'flexion_rodilla', 'core_flexion'];
/** Para abrir el banco sin escribir nada: lo más común de cada movimiento que se puede agregar hoy. */
export function comunesDelBanco(ejercicios, { disponible = () => true } = {}) {
  const xs = ejercicios.filter(e => PUESTO.has(e.id)).sort(masComun);
  return MOVIMIENTOS.map(m => xs.find(e => e.patron === m && disponible(e))).filter(Boolean);
}

/**
 * La última fecha en que hiciste cada ejercicio, de tus sesiones guardadas (también las traídas de Hevy). Para el sello
 * verde al agregar o reemplazar un ejercicio (Francisco, 9 de diciembre de 2026: "ponle un sello verde a aquellos que
 * tienen datos del usuario, que diga última vez hecho y la fecha").
 */
export function ultimasVeces(sesiones = []) {
  const ultimas = new Map();
  for (const s of sesiones) {
    if (!s?.fecha) continue;
    for (const x of s.series || []) if (x.ejercicio_id && !(ultimas.get(x.ejercicio_id) >= s.fecha)) ultimas.set(x.ejercicio_id, s.fecha);
  }
  return ultimas;
}

/** "Última vez: hoy", "ayer", "3 dic" o, de otro año, "3 dic 2025". */
export function textoUltimaVez(fecha, hoy) {
  if (!fecha) return '';
  const ayer = new Date(Date.parse(`${hoy}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);
  if (fecha === hoy) return 'Última vez: hoy';
  if (fecha === ayer) return 'Última vez: ayer';
  const d = new Date(`${fecha}T12:00:00Z`), mes = d.toLocaleDateString('es-CL', { month: 'short', timeZone: 'UTC' }).replace(/\./g, '');
  return `Última vez: ${d.getUTCDate()} ${mes}${fecha.slice(0, 4) === hoy.slice(0, 4) ? '' : ` ${fecha.slice(0, 4)}`}`;
}

/** En cuántas sesiones guardadas está cada ejercicio. */
export function usosDe(sesiones = []) {
  const usos = new Map();
  for (const s of sesiones) for (const id of new Set((s.series || []).map(x => x.ejercicio_id).filter(Boolean))) usos.set(id, (usos.get(id) || 0) + 1);
  return usos;
}
