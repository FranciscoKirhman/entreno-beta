// Subir al siguiente nivel cuando un ejercicio sale fácil (Francisco, 15 de diciembre de 2026, opción A entre series).
// Un ejercicio de peso corporal o por tiempo que sale al tope del rango sobrando mucho dos sesiones seguidas no mejora
// alargándolo: pasa a una variante más difícil (progresa_a en contenido/ejercicios.json) o se le suma peso (COMO_LASTRE,
// nucleo/catalogo.js). La app lo propone entre series y la persona elige: desde esta serie, desde la próxima sesión o
// seguir igual. Nunca lo cambia sola (reglas 10 y 12 de AGENTS.md).
// Evidencia (búsqueda del 15 de diciembre): en los isométricos no hay repeticiones que contar; lo práctico es anotar
// cuántos segundos más se aguantaban con buena técnica. Con la plancha limpia de 30 a 45 segundos de forma constante,
// conviene una variante más difícil en vez de alargarla (NASM).
import { comoLastre, conLastre, esAsistido, PASO_LASTRE } from './catalogo.js';

/** Segundos de sobra (en una serie por tiempo) desde los que la serie "sobraba". */
export const SOBRA_SEG = 15;
/** Repeticiones en reserva desde las que una serie al tope sobraba. */
export const SOBRA_RIR = 4;
/** Sin peso, a partir de estas repeticiones al tope ya conviene otra variante. */
export const REPS_SIN_PESO = 20;
/** El primer peso que se le suma a un isométrico (un disco de 5 kg en la espalda); después sube de a 2,5. */
export const PRIMER_DISCO_SEG = 5;
/** Con un asistido, la ayuda tiene que estar casi en el mínimo para proponer la versión sin ayuda. */
export const AYUDA_MINIMA = 10;
/** Las opciones entre series. */
export const OPCIONES_NIVEL = [
  { alcance: 'serie', texto: 'Cambiar desde esta serie' },
  { alcance: 'proxima', texto: 'Desde la próxima sesión' },
  { alcance: 'seguir', texto: 'Seguir igual' },
];

const num = x => (x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
const reservaDe = s => (num(s.rir) != null ? num(s.rir) : num(s.rpe) != null ? 10 - num(s.rpe) : null);
const kg = x => `${String(x).replace('.', ',')} kg`;
/** Lo hecho en una serie: los segundos en las de tiempo (la serie guardada los trae en duracion_seg). */
const hecho = (s, seg) => num(seg ? s.reps ?? s.duracion_seg : s.reps);

/**
 * Si una serie sobraba: al tope del rango y, por tiempo, con 15 segundos o más de sobra; por repeticiones, con 4 o más
 * en reserva, o 20 o más sin peso.
 * @param e  el ejercicio del plan {reps_max, unidad, carga_kg}
 * @param s  la serie {reps | duracion_seg, sobra?, rir?, rpe?, carga_kg?}
 */
export function serieSobrada(e, s) {
  if (!e || !s) return false;
  const seg = e.unidad === 'seg';
  const tope = num(e.reps_max);
  const x = hecho(s, seg);
  if (x == null || tope == null || x < tope) return false;
  if (seg) return num(s.sobra) != null && num(s.sobra) >= SOBRA_SEG;
  const r = reservaDe(s);
  if (r != null && r >= SOBRA_RIR) return true;
  return !(num(s.carga_kg) > 0) && x >= REPS_SIN_PESO;
}

/**
 * Si una sesión completa sobró: todas las series que pedía el plan, al tope y sobrando. Una sesión con menos series que
 * las pedidas no cuenta (sesión a medias, sección 9 de los pendientes).
 * @param e      el ejercicio del plan {series, reps_max, unidad}
 * @param series sus series de trabajo de esa sesión, en orden
 */
export function sesionSobrada(e, series) {
  const n = Math.max(1, num(e?.series) || 1);
  const lista = (series || []).filter(Boolean);
  if (lista.length < n) return false;
  return lista.slice(0, n).every(s => serieSobrada(e, s));
}

/**
 * El siguiente nivel de un ejercicio: una variante más difícil o, al final de la escalera, más peso.
 * @param ej     el ejercicio del catálogo
 * @param indice {porId}
 * @param o.carga  el peso con que se hace hoy (lastre o disco), si lleva
 * @param o.seg    se mide en segundos
 * @returns {{tipo: 'variante', ejercicio, texto} | {tipo: 'lastre', carga_kg, como, texto} | null}
 */
export function siguienteNivel(ej, indice, { carga = null, seg = false } = {}) {
  if (!ej) return null;
  const siguiente = ej.progresa_a ? indice?.porId?.get(ej.progresa_a) : null;
  if (siguiente) {
    return { tipo: 'variante', ejercicio: siguiente, texto: `pasar a ${siguiente.nombre}${conLastre(siguiente) ? ` con ${kg(PASO_LASTRE)}` : ''}` };
  }
  if (esAsistido(ej)) return null;
  const c = num(carga);
  if (c > 0 && (conLastre(ej) || comoLastre(ej) || seg)) {
    return { tipo: 'lastre', carga_kg: c + PASO_LASTRE, como: comoLastre(ej), texto: `subir a ${kg(c + PASO_LASTRE)}` };
  }
  const como = comoLastre(ej);
  if (como) {
    const primero = seg ? PRIMER_DISCO_SEG : PASO_LASTRE;
    return { tipo: 'lastre', carga_kg: primero, como, texto: `sumar ${kg(primero)} ${como}` };
  }
  return null;
}

/**
 * La propuesta entre series: la sesión anterior de ese ejercicio sobró entera, y hoy todas las series hechas hasta ahora
 * también (al menos una). Sin las dos, nada.
 * @param o.e        el ejercicio de hoy en el plan
 * @param o.ej       el ejercicio del catálogo
 * @param o.indice   {porId}
 * @param o.anterior las series de trabajo de la vez anterior (con su sobra si es por tiempo)
 * @param o.hoy      las series de trabajo ya hechas hoy, en orden
 * @param o.descarga semana de descarga: no se propone subir
 * @returns {{tipo, ejercicio?, carga_kg?, como?, texto, motivo, quedan}} | null
 */
export function propuestaNivel({ e, ej, indice, anterior, hoy, descarga = false }) {
  if (!e || !ej || descarga) return null;
  if (!['seg', 'reps', undefined, null].includes(e.unidad)) return null;
  const seg = e.unidad === 'seg';
  // Solo lo que no sube con el peso de siempre: peso corporal, lastre, asistidos casi sin ayuda y los por tiempo.
  const corporal = seg || ej.progresa_a || conLastre(ej) || comoLastre(ej);
  if (!corporal) return null;
  const hechasHoy = (hoy || []).filter(Boolean);
  if (!hechasHoy.length || !hechasHoy.every(s => serieSobrada(e, s))) return null;
  if (!sesionSobrada(e, anterior)) return null;
  if (esAsistido(ej)) {
    const ayuda = Math.max(0, ...[...hechasHoy, ...anterior].map(s => num(s.carga_kg) || 0));
    if (ayuda > AYUDA_MINIMA) return null; // primero se baja la ayuda (nucleo/progresion.js)
  }
  const carga = Math.max(0, ...hechasHoy.map(s => num(s.carga_kg) || 0), num(e.carga_kg) || 0) || null;
  const nivel = siguienteNivel(ej, indice, { carga, seg });
  if (!nivel) return null;
  const quedan = Math.max(0, (num(e.series) || 0) - hechasHoy.length);
  const motivo = seg
    ? `Dos sesiones al tope de ${e.reps_max} segundos y sobrando ${SOBRA_SEG} o más.`
    : `Dos sesiones al tope de ${e.reps_max} repeticiones con ${SOBRA_RIR} o más en reserva.`;
  return { ...nivel, motivo, quedan, texto: `${motivo} Te propongo ${nivel.texto}.` };
}

/**
 * Aplica el siguiente nivel elegido. No guarda nada: devuelve el plan como quedaría (tocar el botón es la confirmación).
 * - 'serie': hoy. Con una variante, el ejercicio de hoy queda con las series ya hechas y la variante entra justo después
 *   con las que faltan; con peso, las que faltan llevan el peso nuevo.
 * - 'proxima': las próximas veces de ese ejercicio en el plan, desde mañana; hoy sigue igual.
 * Al pasar a una variante, el rango se mantiene y se parte en el piso; el peso parte de cero, salvo la versión con
 * lastre, que parte con 2,5 kg.
 * @param plan  plan vigente
 * @param o.fecha     el día de hoy
 * @param o.de        ejercicio_id de hoy
 * @param o.nivel     lo que devolvió propuestaNivel (o siguienteNivel)
 * @param o.alcance   'serie' | 'proxima'
 * @param o.hechas    cuántas series de trabajo ya se hicieron hoy
 * @returns {{plan, cambiados: number, texto, reemplazoFijo?}} o {error}
 */
export function subirNivel(plan, { fecha, de, nivel, alcance, hechas = 0 }) {
  if (!plan?.dias || !nivel || !de) return { error: 'No encontré el plan.' };
  const nuevo = structuredClone(plan);
  const variante = nivel.tipo === 'variante' ? nivel.ejercicio : null;
  const pesoVariante = variante && conLastre(variante) ? PASO_LASTRE : null;
  const nota = variante ? 'Siguiente nivel: parte en el piso del rango.' : `Siguiente nivel: ${kg(nivel.carga_kg)}${nivel.como ? ` ${nivel.como}` : ''}.`;
  if (alcance === 'serie') {
    const dia = nuevo.dias.find(d => d.fecha === fecha);
    const k = dia?.ejercicios?.findIndex(x => x.ejercicio_id === de) ?? -1;
    if (k < 0) return { error: 'Ese ejercicio ya no está hoy.' };
    const e = dia.ejercicios[k];
    if (!variante) {
      e.carga_kg = nivel.carga_kg;
      e.nota = nota;
      return { plan: nuevo, cambiados: 1, texto: `Listo: desde esta serie, ${kg(nivel.carga_kg)}${nivel.como ? ` ${nivel.como}` : ''}.` };
    }
    if (dia.ejercicios.some(x => x.ejercicio_id === variante.id)) return { error: `${variante.nombre} ya está hoy.` };
    const quedan = Math.max(1, (Number(e.series) || 1) - hechas);
    const otra = { ...structuredClone(e), ejercicio_id: variante.id, series: quedan, carga_kg: pesoVariante, nota };
    delete otra.nombre;
    if (hechas > 0) {
      e.series = hechas;
      dia.ejercicios.splice(k + 1, 0, otra);
    } else dia.ejercicios[k] = otra;
    return { plan: nuevo, cambiados: 1, texto: `Listo: ${quedan === 1 ? 'la serie que queda va' : `las ${quedan} series que quedan van`} con ${variante.nombre}.` };
  }
  if (alcance !== 'proxima') return { error: 'No entendí desde cuándo.' };
  let cambiados = 0;
  for (const d of nuevo.dias.filter(x => x.fecha > fecha && x.tipo !== 'descanso')) {
    for (const e of d.ejercicios || []) {
      if (e.ejercicio_id !== de || e.indicacion) continue;
      if (variante) {
        if (d.ejercicios.some(x => x.ejercicio_id === variante.id)) continue;
        e.ejercicio_id = variante.id;
        delete e.nombre;
        e.carga_kg = pesoVariante;
      } else e.carga_kg = nivel.carga_kg;
      e.nota = nota;
      cambiados++;
    }
  }
  if (!cambiados) return { error: 'No quedan más veces de este ejercicio en el plan.' };
  const veces = cambiados === 1 ? 'la próxima sesión' : `las próximas ${cambiados} sesiones`;
  return { plan: nuevo, cambiados, ...(variante ? { reemplazoFijo: { de, a: variante.id } } : {}),
    texto: variante ? `Listo: ${variante.nombre} desde ${veces}.` : `Listo: ${kg(nivel.carga_kg)} desde ${veces}.` };
}
