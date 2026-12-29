// El año de una persona para las historias animadas de fin de año (app/wrapped/). Sale solo de sus sesiones guardadas:
// nada de salud, medidas ni conversaciones, y ningún dato de otra persona. Lo que no alcanza a contar algo entendible
// no va: cada historia de app/wrapped/historias.js aparece solo si aquí viene su dato.
import { esDeTrabajoGuardada } from './registro.js';

const MOAI_KG = 9860; // moai promedio, Easter Island Statue Project
export const MIN_SESIONES = 24;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const BARRA = { press_banca_barra: 'press de banca', hip_thrust_barra: 'hip thrust', sentadilla_barra: 'sentadilla', peso_muerto_barra: 'peso muerto', peso_muerto_rumano_barra: 'peso muerto rumano', press_militar_barra: 'press militar' };
const DOMINADAS_CON_AYUDA = /^dominadas_.*(asistid|banda)/;
const DOMINADAS = new Set(['dominadas', 'dominadas_lastre', 'dominadas_supinas', 'dominadas_supinas_lastre', 'dominadas_neutras']);
const SESION_CON_NOMBRE_DEL_PLAN = /^(torso|piernas?|empuje|tir[oó]n|full|cuerpo|tren|entrenamiento|sesi[oó]n)\b/i;
// Un título lo escribió la persona, pero la imagen se comparte: lo que suena a salud queda fuera.
const DE_SALUD = /menstru|\bregla\b|per[ií]odo|sangr|dolor|duele|lesi|enferm|fiebr|resfr|gripe|ansie|depre|triste|[🩸🤒🤕🤮🤧💊🩹🏥]/iu;
// Y lo que nombra el cuerpo o lo compara con un animal: dicho en el gimnasio es broma, en una imagen para compartir no.
const DE_CUERPO = /\bpot[oi]|\bcul[oa]|trasero|gl[uú]te|\btet|patita|[🍑🍆🍒🦍🐒🐵🐷🐖🐘🐳🐋🐮🐄🐻🐥🐣🐤🐔🦣🕳🤡💀]/iu;
// Un título propio dice algo: ni solo músculos, ni una frase que queda colgando al sacarle el emoji.
const MUSCULO = /^(pecho|espalda|hombros?|brazos?|b[ií]ceps|tr[ií]ceps|piernas?|abs|core|cardio|full|upper|lower|push|pull|y|\+|e)$/i;
const diceAlgo = t => !t.split(' ').every(p => MUSCULO.test(p)) && !/ (ft|pal|para|de|del|con|y|e|por|a|al|en|la|el)$/i.test(` ${t}`) && !/\d/.test(t);
const seGuarda = t => !DE_SALUD.test(t) && !DE_CUERPO.test(t);
// Los dos tipos de atleta: el nombre se cambia aquí.
const TIPOS = { racha: n => ({ nombre: 'La Imparable', frase: `Entrenaste ${n} semanas seguidas.` }), fuerza: () => ({ nombre: 'El Titán', frase: 'Levantas pesado, y vuelves a los pocos días.' }) };
// Para sacar una historia, su nombre va aquí: hora, pesado, barra, fuerza, prensa, dominadas, escaladora, pisos, coleccion, titulo, titulos, emoji.
export const FUERA = ['emoji'];
const EMOJI = /\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}\uFE0F?)*/gu;

const fechaUTC = f => new Date(`${f}T12:00:00Z`);
const enPalabras = f => `${Number(f.slice(8))} de ${MESES[Number(f.slice(5, 7)) - 1]}`;
const semana = f => Math.floor((fechaUTC(f) / 864e5 + 3) / 7); // parte en lunes
const EN_LETRAS = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const contar = xs => { const m = new Map(); for (const x of xs) m.set(x, (m.get(x) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
const mayorEn = xs => xs.indexOf(Math.max(...xs));

/** Cuándo sale en Entrenar: del 31 de diciembre al 7 de enero. Devuelve el año que se cuenta, o null. */
export function anioDeWrapped(hoy) {
  const a = Number(hoy.slice(0, 4)), md = hoy.slice(5);
  return md === '12-31' ? a : md >= '01-01' && md <= '01-07' ? a - 1 : null;
}

/** El levantamiento con barra que más hizo: con cuánto partió, hasta dónde llegó y su día con más repeticiones ahí. */
function barraDe(ss) {
  const por = new Map();
  for (const s of ss) for (const x of s.trabajo) if (BARRA[x.ejercicio_id] && Number(x.carga_kg) > 0 && Number(x.reps) > 0) {
    const dias = por.get(x.ejercicio_id) || por.set(x.ejercicio_id, new Map()).get(x.ejercicio_id);
    (dias.get(s.fecha) || dias.set(s.fecha, []).get(s.fecha)).push({ kg: Number(x.carga_kg), reps: Number(x.reps) });
  }
  const [id, dias] = [...por.entries()].filter(([, d]) => d.size >= 6).sort((a, b) => b[1].size - a[1].size)[0] || [];
  if (!id) return null;
  const lista = [...dias.entries()], max = xs => Math.max(...xs.map(x => x.kg));
  const parte = max(lista[0][1]), tope = Math.max(...lista.map(([, xs]) => max(xs)));
  if (tope < 40) return null;
  const conTope = lista.map(([fecha, xs]) => ({ fecha, reps: xs.filter(x => x.kg === tope).reduce((a, x) => a + x.reps, 0) })).filter(x => x.reps);
  const primera = conTope[0], mejor = conTope.reduce((a, x) => (x.reps > a.reps ? x : a)), pasos = [];
  if (tope >= parte * 1.4 && parte >= 30) pasos.push({ kg: parte, reps: 1, mudo: true, texto: `Con ese peso empezaste en ${MESES[Number(lista[0][0].slice(5, 7)) - 1]}.` });
  pasos.push({ kg: tope, reps: Math.min(primera.reps, 12), texto: primera.reps === 1 && !pasos.length ? `El ${enPalabras(primera.fecha)} lo hiciste una vez.` : `A ese peso llegaste el ${enPalabras(primera.fecha)}.` });
  if (pasos.length < 2 && mejor.fecha > primera.fecha && mejor.reps >= primera.reps * 2 && mejor.reps <= 40) pasos.push({ kg: tope, reps: Math.min(mejor.reps, 12), mudo: mejor.reps > 12, texto: `El ${enPalabras(mejor.fecha)} lo hiciste ${EN_LETRAS[mejor.reps] || mejor.reps} veces en el mismo día.` });
  return { nombre: BARRA[id], pasos };
}

/** Lo más pesado de cada mes en el levantamiento que más subió. Solo si subió: de una baja no se hace una historia. */
function fuerzaDe(ss) {
  const por = new Map();
  for (const s of ss) for (const x of s.trabajo) if (BARRA[x.ejercicio_id] && Number(x.carga_kg) > 0 && Number(x.reps) > 0) {
    const m = Number(s.fecha.slice(5, 7)) - 1, t = por.get(x.ejercicio_id) || por.set(x.ejercicio_id, new Map()).get(x.ejercicio_id);
    t.set(m, Math.max(t.get(m) || 0, Number(x.carga_kg)));
  }
  const [mejor] = [...por.entries()].map(([id, t]) => {
    const meses = [...t.entries()].sort((a, b) => a[0] - b[0]), de = meses[0][1], a = Math.max(...meses.map(([, kg]) => kg));
    return { nombre: BARRA[id], meses, de, a, sube: Math.round((a - de) * 100) / 100, mesTope: meses.find(([, kg]) => kg === a)[0] };
  }).filter(f => f.meses.length >= 5 && f.a >= 40 && f.sube >= 5).sort((x, y) => y.sube * y.a - x.sube * x.a); // cuánto subió, pesado por lo que mueve
  return mejor || null;
}

/** Corto, para leerlo mientras caen los discos: sin lo que va entre paréntesis ni "con barra". */
const corto = n => n.replace(/\s*\([^)]*\)/g, '').replace(/ (con barra|de piernas|libre)\b/g, '').trim();
const kilos = xs => xs.reduce((a, x) => a + (Number(x.carga_kg) || 0) * (Number(x.reps) || 0), 0);

/** La sesión de más kilos, con los cinco ejercicios que más pusieron. Cada kilo sale de una serie de trabajo. */
function pesadoDe(ss, asistidos, ficha) {
  const de = s => s.trabajo.filter(x => !asistidos.has(x.ejercicio_id)), s = ss.reduce((a, x) => (kilos(de(x)) > kilos(de(a)) ? x : a)), kg = Math.round(kilos(de(s)));
  const por = new Map(); for (const x of de(s)) if (ficha(x)) por.set(x.ejercicio_id, [...(por.get(x.ejercicio_id) || []), x]);
  const ej = [...por.values()].map(xs => [corto(ficha(xs[0]).nombre), Math.round(kilos(xs))]).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return kg >= MOAI_KG / 2 && ej.length >= 2 ? { kg, min: s.min, fecha: `El ${enPalabras(s.fecha)}`, ej } : null;
}

/** La prensa: cada vez que subió su tope, del primer día al más pesado. Hasta cinco pasos, siempre con el primero y el último. */
function prensaDe(ss) {
  const pasos = [];
  for (const s of ss) { const kg = Math.max(0, ...s.trabajo.filter(x => x.ejercicio_id === 'prensa' && Number(x.reps) > 0).map(x => Number(x.carga_kg) || 0)); if (kg > (pasos.at(-1)?.[0] || 0)) pasos.push([kg, enPalabras(s.fecha)]); }
  if (pasos.length < 2 || pasos.at(-1)[0] < pasos[0][0] * 1.15) return null;
  const n = Math.min(5, pasos.length);
  return { pasos: Array.from({ length: n }, (_, i) => pasos[Math.round(i * (pasos.length - 1) / (n - 1))]) };
}

/** A qué hora parte sus sesiones, y la hora que más se repite. */
function horaDe(ss) {
  const lista = ss.map(s => /^(\d\d):(\d\d)/.exec(s.hora)).filter(Boolean).map(m => Number(m[1]) + Math.round(Number(m[2]) / 0.6) / 100).filter(h => h >= 5 && h < 23);
  if (lista.length < MIN_SESIONES || lista.length < ss.length * 0.8) return null;
  const n = Array(24).fill(0); for (const h of lista) n[Math.floor(h)]++;
  return Math.max(...n) <= 60 ? { lista, mas: mayorEn(n) } : null; // más de 60 a la misma hora no caben en el cielo
}

const ZONA = { cuadriceps: 'pierna', gluteo: 'pierna', femoral: 'pierna', aductor_abductor: 'pierna', pantorrilla: 'pierna', espalda: 'espalda', trapecio: 'espalda', erectores: 'espalda', pecho: 'pecho', hombro: 'hombro', biceps: 'brazo', triceps: 'brazo', antebrazo: 'brazo', core: 'abdomen' };
/** Los ejercicios distintos del año y en cuántas sesiones salió cada uno. Lo que no está en el catálogo no se cuenta. */
function coleccionDe(ss, ficha) {
  const por = new Map(); for (const s of ss) for (const [id, x] of new Map(s.trabajo.filter(ficha).map(x => [x.ejercicio_id, x]))) { const v = por.get(id) || [ficha(x).nombre, 0, ZONA[ficha(x).musculo] || 'cardio']; v[1]++; por.set(id, v); }
  const lista = [...por.values()].sort((a, b) => b[1] - a[1]);
  return lista.length >= 20 ? { lista: lista.slice(0, 300) } : null;
}

const emojisDe = t => t.match(EMOJI) || [];
/** Títulos con emoji escritos una sola vez, repartidos por el año y sin repetir emoji. */
function titulosDe(ss, veces) {
  const buenos = ss.filter(s => veces.get(s.t) === 1 && emojisDe(s.t).length && seGuarda(s.t) && (/ \+ /.test(s.t) || !SESION_CON_NOMBRE_DEL_PLAN.test(s.t)))
    .map(s => ({ texto: s.t.replace(EMOJI, '').replace(/\s+/g, ' ').trim(), emoji: emojisDe(s.t).at(-1), fecha: enPalabras(s.fecha) }))
    .filter(x => diceAlgo(x.texto) && x.texto.length >= 4 && x.texto.length <= 30 && x.texto.split(' ').every(p => p.length <= 13));
  const unicos = buenos.filter((x, i) => buenos.findIndex(y => y.emoji === x.emoji) === i);
  const elegir = xs => { const n = Math.min(7, xs.length); return Array.from({ length: n }, (_, i) => xs[Math.round(i * (xs.length - 1) / (n - 1))]); };
  if (unicos.length >= 4) return { titulos: elegir(unicos) };
  // Quien escribe sus títulos sin emoji: se limpia la fecha del final y el dibujo lo pone la historia.
  const secos = ss.filter(s => veces.get(s.t) === 1 && !emojisDe(s.t).length && seGuarda(s.t) && !SESION_CON_NOMBRE_DEL_PLAN.test(s.t))
    .map(s => ({ texto: s.t.replace(/\s*[–-]\s*[\d/ -]+$/, '').replace(/\s*[–-]\s+/g, ' ').trim(), fecha: enPalabras(s.fecha) }))
    .filter(x => diceAlgo(x.texto) && !/[:(]/.test(x.texto) && x.texto.includes(' ') && x.texto.length <= 32 && x.texto.split(' ').every(p => p.length <= 13));
  return secos.length < 4 ? null : { titulos: elegir(secos).map((x, i) => ({ texto: x.texto, emoji: ['🔬', '🚀', '🧱', '👑', '🔥', '💪', '⚡'][i], fecha: x.fecha })), premio: 'a los nombres más técnicos' };
}

/**
 * @param sesiones las del teléfono (todas); se usan las del año con al menos una serie de trabajo
 * @param ejercicios Map de id a { nombre, musculo } del catálogo; sin él no salen el día más pesado ni la colección
 * @param nombre como la persona se llama a sí misma en su perfil, o vacío
 * @returns el objeto que leen las historias, o null si el año no alcanza para contarlo
 */
export function wrappedDe({ sesiones = [], anio, asistidos = new Set(), ejercicios = new Map(), nombre = '' }) {
  const ss = sesiones.filter(s => s.fecha?.startsWith(`${anio}-`) && s.origen !== 'ejemplo')
    .map(s => ({ fecha: s.fecha, hora: s.hora || '', min: Number(s.duracion_min) || 0, t: String(s.titulo || '').trim(), trabajo: (s.series || []).filter(esDeTrabajoGuardada) }))
    .filter(s => s.trabajo.length).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora));
  const kg = Math.round(ss.reduce((a, s) => a + s.trabajo.filter(x => !asistidos.has(x.ejercicio_id)).reduce((b, x) => b + (Number(x.carga_kg) || 0) * (Number(x.reps) || 0), 0), 0));
  if (ss.length < MIN_SESIONES || kg < MOAI_KG * 3) return null;
  const meses = Array(12).fill(0), dias = Array(7).fill(0);
  for (const s of ss) { meses[Number(s.fecha.slice(5, 7)) - 1]++; dias[fechaUTC(s.fecha).getUTCDay()]++; }
  const semanas = [...new Set(ss.map(s => semana(s.fecha)))];
  let racha = 1, va = 1; for (let i = 1; i < semanas.length; i++) { va = semanas[i] === semanas[i - 1] + 1 ? va + 1 : 1; racha = Math.max(racha, va); }
  const todo = ss.flatMap(s => s.trabajo), reps = f => todo.filter(f).reduce((a, x) => a + (Number(x.reps) || 0), 0);
  const w = { nombre: nombre.trim().slice(0, 14), sesiones: ss.length, lista: ss.map(s => [Number(s.fecha.slice(5, 7)) - 1, 0]), meses, mejorMes: mayorEn(meses), kg, moais: Math.round(kg / MOAI_KG),
    semanas: semanas.length, racha, rachaViva: va === racha, horas: Math.round(ss.reduce((a, s) => a + s.min, 0) / 60), dia: DIAS[mayorEn(dias)], diaN: Math.max(...dias), anio };
  const constante = racha >= 12 && racha / semanas.length >= 0.8;
  w.tipo = TIPOS[constante ? 'racha' : 'fuerza'](racha);
  w.color = constante ? 'rojo' : 'azul';
  const barra = barraDe(ss); if (barra) w.barra = barra;
  const fuerza = fuerzaDe(ss); if (fuerza) w.fuerza = fuerza;
  const ficha = x => ejercicios.get(x.ejercicio_id), hora = horaDe(ss), pesado = pesadoDe(ss, asistidos, ficha), prensa = prensaDe(ss), coleccion = coleccionDe(ss, ficha);
  Object.assign(w, hora && { hora }, pesado && { pesado }, prensa && { prensa }, coleccion && { coleccion });
  const solas = reps(x => DOMINADAS.has(x.ejercicio_id)), todas = solas + reps(x => DOMINADAS_CON_AYUDA.test(x.ejercicio_id));
  if (solas >= 120) w.dominadas = solas; else if (todas >= 120) Object.assign(w, { dominadas: todas, conAyuda: true });
  // La escaladora: el tiempo o los pisos, lo que haya anotado. Más de dos horas seguidas es un cronómetro olvidado.
  const esc = ss.map(s => s.trabajo.filter(x => x.ejercicio_id === 'escaladora')).filter(xs => xs.length), conTiempo = esc.filter(xs => xs.some(x => Number(x.duracion_seg) > 0 && Number(x.duracion_seg) <= 7200)).length, conPisos = esc.filter(xs => xs.some(x => Number(x.reps) > 0)).length, seg = esc.flat().map(x => Number(x.duracion_seg) || 0).filter(x => x <= 7200).reduce((a, x) => a + x, 0), pisos = reps(x => x.ejercicio_id === 'escaladora');
  if (seg >= 3 * 3600 && seg <= 12 * 3600) w.escaladora = { horas: seg / 3600, veces: esc.length };
  else if (seg >= 1800 && seg < 3 * 3600) w.escaladora = { horas: seg / 3600, veces: conTiempo, minutos: Math.round(seg / 60) }; // poco tiempo anotado: se cuenta en minutos y se dice de cuántas veces
  if (pisos >= 124) { w.pisos = pisos; if (conPisos < esc.length * 0.8) w.pisosDe = [conPisos, esc.length]; } // anotó pisos solo algunas veces: la historia lo dice
  const conTitulo = ss.filter(s => s.t), titulos = contar(conTitulo.map(s => s.t)), veces = new Map(titulos);
  const rep = titulos.find(([t]) => (emojisDe(t).length || !SESION_CON_NOMBRE_DEL_PLAN.test(t)) && seGuarda(t) && t.length <= 40);
  if (rep?.[1] >= 8 && rep[1] <= 60) w.titulo = { texto: rep[0], veces: rep[1] }; // son globos: más de 60 no caben
  const emojis = contar(conTitulo.filter(s => s.t !== w.titulo?.texto).flatMap(s => [...new Set(emojisDe(s.t))])).find(([e]) => seGuarda(e));
  if (emojis?.[1] >= 10 && emojis[1] <= 200) w.emoji = { e: emojis[0], n: emojis[1] };
  const propios = titulosDe(conTitulo, veces); if (propios) { w.titulos = propios.titulos; if (propios.premio) w.premio = propios.premio; }
  for (const k of FUERA) delete w[k];
  return w;
}
