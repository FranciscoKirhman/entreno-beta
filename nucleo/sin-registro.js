// Sesiones pasadas sin registro: qué preguntar y qué alternativas ofrecer si no se hicieron. Lo usan el Coach (al
// abrirlo y en el chat: "no entrené ayer") y el aviso de Hoy.
//
// 1. No tener registro no prueba que la persona faltó: se pregunta. Entran las pendientes (se sabe que no hay
//    registro) y las "sin datos" (después del último registro), de los últimos 7 días. Lo registrado en la app o
//    importado de Hevy se reconoce con nucleo/registrado.js, así una sesión ya hecha no se pregunta dos veces.
// 2. "La hice" la deja como hecha sin anotar (sin inventar ejercicios ni cifras). "No la hice" ofrece alternativas
//    hechas desde el plan real: días que la persona puede, sesiones ya hechas y sin dejar dos sesiones del mismo
//    grupo en días seguidos (nucleo/agenda.js).
// 3. Nada se aplica sin aceptar. Cada alternativa lleva la firma del plan con que se calculó: si el plan cambió (o ya
//    se aceptó), aceptar otra vez no duplica el cambio.
import { estadoDelPlan, VIGENCIA } from './registrado.js';
import { sesionDe, sumarDias, diaSemana, nombreDia, moverSesion, marcarFaltada, conflictos } from './agenda.js';
import { SERIES_SESION, cargasAlReordenar } from './fatiga-sesion.js';
import { comoDescarga, incrementoPara } from './motor-plan.js';
import { esAsistido } from './catalogo.js';
import { soltar } from './superseries.js';

const POR_REVISAR = new Set(['pendiente', 'sin_datos']);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** "lunes 5": como se nombra un día en las opciones. */
export const diaCorto = f => `${nombreDia(f)} ${Number(f.slice(8))}`;
const lunesDe = f => sumarDias(f, -((diaSemana(f) + 6) % 7));

/** Firma del plan (fecha y sesión de cada día): si cambia, una alternativa calculada antes ya no vale. */
export const firma = plan => (plan?.dias || []).map(d => `${d.fecha}:${d.foco}`).sort().join('|');

/**
 * Las sesiones de los últimos 7 días que quedaron sin registro y conviene preguntar.
 * despues: { 'AAAA-MM-DD' (fecha de la sesión): 'AAAA-MM-DD' (día en que se pidió revisarla después) }; se vuelven a
 * preguntar al día siguiente.
 */
export function sesionesPorRevisar(plan, sesiones = [], { hoy, marcas = {}, despues = {}, abierta = null } = {}) {
  if (!plan?.dias?.length || plan.libre) return [];
  const reg = estadoDelPlan(plan, sesiones, { hoy, marcas });
  const desde = sumarDias(hoy, -VIGENCIA);
  return (plan.dias || [])
    .filter(d => d.fecha < hoy && d.fecha >= desde && d.firme !== false && d.foco !== 'Sesión libre' && POR_REVISAR.has(reg.porDia.get(d.fecha)?.t))
    .filter(d => despues[d.fecha] !== hoy && d.fecha !== abierta) // una sesión en curso no quedó sin registro
    .sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
    .map(d => ({ fecha: d.fecha, foco: d.foco, estado: reg.porDia.get(d.fecha).t }));
}

/** Qué pasa con una sesión del plan según lo registrado: para no preguntar ni mover algo ya hecho. */
export function estadoDeSesion(plan, sesiones, fecha, { hoy, marcas = {} } = {}) {
  const reg = estadoDelPlan(plan, sesiones, { hoy, marcas });
  return reg.porDia.get(fecha) || null;
}

/** Fecha escrita con número: "el 2 de octubre", "2 oct" o "2/10" (del año en curso; si quedaría en el futuro, del anterior). */
export function fechaEscrita(texto, hoy) {
  const t = String(texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  let dia, mes;
  const conMes = t.match(/\b(\d{1,2})\s*(?:de\s+)?(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\b/);
  const conBarra = t.match(/\b(\d{1,2})\s*[/-]\s*(\d{1,2})\b/);
  if (conMes) { dia = Number(conMes[1]); mes = MESES.findIndex(m => m.startsWith(conMes[2] === 'set' ? 'sep' : conMes[2])) + 1; }
  else if (conBarra) { dia = Number(conBarra[1]); mes = Number(conBarra[2]); }
  else return null;
  if (!(mes >= 1 && mes <= 12 && dia >= 1 && dia <= 31)) return null;
  let anio = Number(hoy.slice(0, 4));
  const armar = a => `${a}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  if (armar(anio) > hoy) anio -= 1;
  const f = armar(anio);
  return Number.isNaN(Date.parse(f + 'T12:00:00Z')) || new Date(f + 'T12:00:00Z').getUTCDate() !== dia ? null : f;
}

/** Siguiente fecha en que se puede entrenar (no marcada como "no puedo" ni ya entrenada). */
function siguienteValida(f, { noPuedo, hechas }) {
  let x = sumarDias(f, 1);
  for (let i = 0; i < 14 && (noPuedo.includes(diaSemana(x)) || hechas.includes(x)); i++) x = sumarDias(x, 1);
  return x;
}
const valida = (f, { noPuedo, hechas }) => !noPuedo.includes(diaSemana(f)) && !hechas.includes(f);

/**
 * Pone la sesión de "fecha" en "destino". Si "destino" ya tiene una sesión, esa pasa al siguiente día en que se puede
 * entrenar, y así en cadena hasta caer en un día libre (como correr las sesiones). Nunca toca lo ya hecho.
 */
export function correr(plan, fecha, destino, { noPuedo = [], hechas = [], hasta, elegido = false } = {}) {
  if (hechas.includes(fecha)) return null;
  const nuevo = structuredClone(plan);
  let mover = sesionDe(nuevo, fecha), a = destino;
  // elegido: el día lo tocó la persona, así que vale aunque lo haya marcado como que casi nunca puede.
  if (!mover || (elegido ? hechas.includes(destino) : !valida(destino, { noPuedo, hechas }))) return null;
  const cambios = [];
  const limite = hasta || sumarDias(destino, 14);
  while (mover) {
    const desplazada = nuevo.dias.find(x => x.fecha === a && x !== mover);
    if (desplazada && hechas.includes(desplazada.fecha)) return null;
    cambios.push({ foco: mover.foco, de: mover.fecha, a });
    mover.fecha = a;
    mover = desplazada || null;
    if (mover) { a = siguienteValida(a, { noPuedo, hechas }); if (a > limite) return null; }
  }
  nuevo.dias.sort((x, y) => (x.fecha < y.fecha ? -1 : 1));
  const avisos = cambios.flatMap(c => conflictos(nuevo, c.a, sesionDe(nuevo, c.a).plantilla, sesionDe(nuevo, c.a)));
  return { plan: nuevo, cambios, avisos: [...new Set(avisos)] };
}

/** "suma Press inclinado y Remo sentado, 2 series cada uno" (en la descarga también 2, "como descarga", con más reserva). */
function textoSuma(x) {
  const ns = x.series?.length === x.ids.length ? x.series : x.ids.map(() => 2);
  const series = n => `${n} serie${n === 1 ? '' : 's'}`;
  const cuanto = ns.every(n => n === ns[0]) ? `${series(ns[0])}${ns.length > 1 ? ' cada uno' : ''}` : x.nombres.map((nombre, i) => `${nombre}: ${series(ns[i])}`).join('; ');
  return `suma ${x.nombres.join(' y ')}, ${cuanto}${x.descarga ? ', como descarga' : ''}`;
}

/**
 * Cómo queda la semana: desde la sesión que no se hizo (o desde hoy) hasta 7 días adelante, o hasta el último día que
 * cambia. Los días que quedan sin sesión por el cambio también aparecen, para ver de dónde salió cada una.
 */
export function semanaDe(plan, { hoy, cambios = [], marcas = {}, saltada = null, sumas = [] } = {}) {
  const desde = [hoy, saltada, ...cambios.map(c => c.de)].filter(Boolean).sort()[0];
  const fin = [sumarDias(hoy, 6), ...cambios.map(c => c.a), ...sumas.map(x => x.fecha)].sort().at(-1);
  const movida = new Map(cambios.map(c => [c.a, c.de]));
  // Repartida: cada sesión dice lo que suma de la que no se hizo.
  const suma = new Map(sumas.map(x => [x.fecha, x]));
  const dias = plan.dias.filter(d => d.fecha >= desde && d.fecha <= fin).map(d => ({
    fecha: d.fecha, foco: d.foco,
    cambio: d.fecha === saltada ? 'saltada' : movida.has(d.fecha) ? `antes el ${diaCorto(movida.get(d.fecha))}`
      : suma.has(d.fecha) ? textoSuma(suma.get(d.fecha)) : marcas[d.fecha] === 'saltada' ? 'saltada' : null,
  }));
  for (const c of cambios) if (!plan.dias.some(d => d.fecha === c.de)) dias.push({ fecha: c.de, foco: 'Sin sesión', cambio: `${c.foco} pasa ${c.a === hoy ? 'a hoy' : `al ${diaCorto(c.a)}`}`, libre: true });
  return dias.sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
}

/** Lo que pasa con las demás sesiones, en una frase. */
function demas(cambios, fecha) {
  const otras = cambios.filter(c => c.de !== fecha);
  if (!otras.length) return 'Las demás sesiones no cambian.';
  return otras.map(c => `${c.foco} pasa del ${diaCorto(c.de)} al ${diaCorto(c.a)}`).join('; ') + '. Las demás no cambian.';
}

/**
 * Alternativas para una sesión que no se hizo. Devuelve {sesion, opciones, fechasLibres} o {error}.
 * Cada opción: {id, titulo, detalle, diferencia, avisos, cambios, plan (nuevo), saltar?}. La última siempre es saltarla.
 * ctx: { hoy, respuestas: {dias_no_puedo}, hechas: [fechas ya hechas] }.
 */
export function alternativasNoHecha(plan, fecha, ctx) {
  const { hoy } = ctx, noPuedo = ctx.respuestas?.dias_no_puedo || [], hechas = ctx.hechas || [];
  const s = sesionDe(plan, fecha);
  if (!s) return { error: `El ${diaCorto(fecha)} no tenías sesión.` };
  if (fecha > hoy) return { error: `${s.foco} del ${diaCorto(fecha)} todavía no pasa.` };
  if (hechas.includes(fecha)) return { error: `${s.foco} del ${diaCorto(fecha)} ya está registrada como hecha.` };
  const regla = { noPuedo, hechas };
  const hasta = sumarDias(hoy, 13);
  const vistas = new Set([firma(plan)]);
  const opciones = [];
  const agregar = (id, r, titulo, diferencia) => {
    if (!r) return;
    const f = firma(r.plan);
    if (vistas.has(f)) return;
    vistas.add(f);
    const destino = r.cambios.find(c => c.de === fecha)?.a;
    opciones.push({ id, titulo, detalle: demas(r.cambios, fecha), diferencia, avisos: r.avisos || [], cambios: r.cambios, plan: r.plan, destino });
  };
  // A. Hacerla hoy, aunque hoy esté marcado: quien está mirando esto puede elegirlo. Las demás siguen igual, o la de hoy se corre.
  if (fecha < hoy && !hechas.includes(hoy)) {
    const r = correr(plan, fecha, hoy, { ...regla, hasta, elegido: true });
    agregar('hoy', r, `Hacer ${s.foco} hoy`, r?.cambios.length > 1 ? 'Recuperas hoy y la sesión de hoy se corre.' : 'Recuperas hoy, sin mover nada más.');
  }
  // B. Ponerla en el día de la próxima sesión y correr las siguientes.
  const proxima = plan.dias.filter(d => d.fecha > hoy && d.fecha !== fecha && !hechas.includes(d.fecha)).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))[0];
  if (proxima && valida(proxima.fecha, regla)) {
    agregar('correr', correr(plan, fecha, proxima.fecha, { ...regla, hasta }), `Hacer ${s.foco} el ${diaCorto(proxima.fecha)}`, 'Mantienes el orden del plan: lo que venía se corre un día libre.');
  }
  // C. Ponerla en el próximo día libre, sin tocar las demás.
  const libres = fechasLibres(plan, { hoy, noPuedo, hechas, desde: sumarDias(hoy, 1), hasta });
  if (libres.length) agregar('libre', correr(plan, fecha, libres[0], { ...regla, hasta }), `Hacer ${s.foco} el ${diaCorto(libres[0])}`, 'Usas un día libre y no mueves nada más.');
  // D. La reacomodación completa de siempre ("Falté"): la sesión y las que quedan de la semana en los días libres.
  const completa = marcarFaltada(plan, fecha, { hoy, noPuedo, hechas });
  if (completa.ok && completa.cambios.length) agregar('semana', { plan: completa.plan, cambios: completa.cambios, avisos: completa.avisos }, 'Reacomodar toda la semana', 'Junta lo que queda de la semana en los días libres más próximos.');
  // Las que dejan dos sesiones del mismo grupo en días seguidos solo quedan si no hay otra forma de recuperarla.
  const sinChoque = opciones.filter(o => !o.avisos.length);
  const finales = sinChoque.length ? sinChoque : opciones;
  // E. Repartirla: sus ejercicios principales van de a 2 series a las próximas sesiones, sin sumar un día.
  const porId = ctx.indice?.porId || ctx.porId;
  const rep = porId && repartir(plan, fecha, { hoy, hechas, porId });
  if (rep) {
    finales.push({ id: 'repartir', titulo: `Repartir ${s.foco} en las próximas sesiones`, detalle: `${rep.sumas.map(x => `${x.nombres.join(' y ')} al ${x.foco} del ${diaCorto(x.fecha)}`).join('; ')}.`,
      diferencia: `No sumas un día ni mueves nada: lo principal va de a 2 series en lo que viene${rep.sumas.some(x => x.descarga) ? '; en la semana de descarga va como descarga (la mitad de las series y más reserva), para no quitarte la recuperación' : ''}.${rep.quedan.length ? ` No caben: ${rep.quedan.join(', ')}.` : ''}`, avisos: [], cambios: [], sumas: rep.sumas, plan: rep.plan, repartir: true });
  }
  // Y si no quiere ninguna: saltarla, sin recuperar nada.
  finales.push({ id: 'saltar', titulo: `Saltar ${s.foco}: no recuperarla`, detalle: 'Las demás sesiones de la semana siguen igual.', diferencia: 'No recuperas esta sesión: la semana no cambia y lo que no hiciste mantiene su peso.', avisos: [], cambios: [], plan, saltar: true });
  return { sesion: { fecha, foco: s.foco }, opciones: finales, fechasLibres: libres };
}

/**
 * Repartir una sesión que no se hizo en las próximas: sus ejercicios más importantes, de a 2 series y hasta 2 por
 * sesión, en las próximas 3 sesiones sin hacer (primero las que ya trabajan esos músculos). Sin repetir un ejercicio
 * que la sesión ya tiene ni pasar 12 series de un músculo en una sesión. Así no se pierde entera y no se suma un día
 * (Francisco, 4 de noviembre de 2026: "la opción de perderla o distribuirla en días").
 *
 * En la semana de descarga lo repartido también va como descarga (la mitad de las series y 2 repeticiones más de
 * reserva, nucleo/motor-plan.js: comoDescarga), igual que cualquier ejercicio que se suma a esa semana
 * (nucleo/editar-sesion.js). Antes llegaba con la reserva de la semana normal (1) a una sesión de descarga que pide 3 o
 * 4 (Francisco, 5 de noviembre de 2026: un viernes que no podía, repartido en la descarga del lunes).
 * @returns {{plan, sumas: [{fecha, foco, ids, nombres, series, descarga}], quedan: string[]} | null} null si no cabe nada
 *   series: las de cada ejercicio sumado, en el orden de ids; descarga: si ese día es de la semana de descarga
 */
// El orden de una sesión es parte del plan (Francisco, 9 de noviembre de 2026: "el orden del entrenamiento dejó de ser
// intencional"). Antes, lo repartido iba al final: un press inclinado con barra después de los curls y de la plancha.
const NIVEL_TIPO = { compuesto: 0, aislamiento: 1, core: 2, cardio: 3, movilidad: 3 };
const pesoEquipo = ej => ((ej?.equipamiento || []).includes('barra_rack') ? 0 : (ej?.equipamiento || []).some(x => ['mancuernas', 'kettlebells', 'barra_ez'].includes(x)) ? 1 : 2);
/**
 * Dónde va un ejercicio sumado a otra sesión: los básicos antes que los aislados, y el core y el cardio al final; junto a
 * lo que trabaja el mismo músculo, con barra antes que con mancuernas y estas antes que en máquina; nunca antes del
 * primero de la sesión (su ejercicio principal) ni en medio de una superserie.
 * @returns el índice donde insertarlo en `lista` (ordenada)
 */
export function posicionIntencional(lista, nuevo, porId) {
  if (!lista.length) return 0;
  const ej = e => porId.get(e.ejercicio_id), nivel = e => NIVEL_TIPO[ej(e)?.tipo] ?? 1, prim = e => ej(e)?.musculos_primarios || [];
  const n = nivel(nuevo), ms = prim(nuevo), p = pesoEquipo(ej(nuevo));
  const iguales = lista.map((_, k) => k).filter(k => nivel(lista[k]) === n && prim(lista[k]).some(m => ms.includes(m)));
  let pos;
  if (iguales.length) pos = iguales.find(k => k > 0 && pesoEquipo(ej(lista[k])) > p) ?? iguales.at(-1) + 1;
  else pos = lista.reduce((u, e, k) => (nivel(e) <= n ? k : u), -1) + 1;
  pos = Math.min(Math.max(pos, 1), lista.length);
  while (pos < lista.length && lista[pos - 1].superserie && lista[pos].superserie === lista[pos - 1].superserie) pos++;
  return pos;
}

export function repartir(plan, fecha, { hoy, hechas = [], porId, porSesion = 2, cuantas = 3, incrementoDe = ej => incrementoPara(ej, null) } = {}) {
  const s = sesionDe(plan, fecha);
  if (!s || !porId) return null;
  const nuevo = structuredClone(plan);
  const enDescarga = d => plan.semana_descarga != null && d.semana === plan.semana_descarga;
  const destinos = nuevo.dias.filter(d => d.fecha >= hoy && d.fecha !== fecha && !hechas.includes(d.fecha) && d.ejercicios?.length && d.firme !== false)
    .sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).slice(0, cuantas);
  if (!destinos.length) return null;
  const ej = id => porId.get(id);
  const prim = id => ej(id)?.musculos_primarios || [];
  const cuenta = id => ej(id) && !['core', 'cardio', 'movilidad'].includes(ej(id).tipo);
  const seriesDe = (d, m) => d.ejercicios.reduce((a, e) => a + (cuenta(e.ejercicio_id) && prim(e.ejercicio_id).includes(m) ? Number(e.series) || 0 : 0), 0);
  const puestos = new Map(destinos.map(d => [d.fecha, []]));
  const quedan = [];
  const candidatos = s.ejercicios.filter(e => ej(e.ejercicio_id) && !['cardio', 'movilidad'].includes(ej(e.ejercicio_id).tipo))
    .sort((a, b) => (a.prioridad ?? 3) - (b.prioridad ?? 3) || (a.orden ?? 0) - (b.orden ?? 0)).slice(0, porSesion * cuantas);
  for (const e of candidatos) {
    const ms = prim(e.ejercicio_id), series = Math.min(2, Number(e.series) || 2);
    const comparte = d => d.ejercicios.some(x => prim(x.ejercicio_id).some(m => ms.includes(m)));
    const d = destinos.filter(x => puestos.get(x.fecha).length < porSesion && !x.ejercicios.some(y => y.ejercicio_id === e.ejercicio_id)
      && (!cuenta(e.ejercicio_id) || ms.every(m => seriesDe(x, m) + series <= SERIES_SESION.aviso)))
      .sort((a, b) => comparte(b) - comparte(a) || puestos.get(a.fecha).length - puestos.get(b.fecha).length || (a.fecha < b.fecha ? -1 : 1))[0];
    if (!d) { quedan.push(ej(e.ejercicio_id).nombre); continue; }
    // Va solo a otra sesión: si traía el 0 de una superserie, vuelve con descanso (superseries.js, soltar).
    const sumado = { ...soltar({ ...structuredClone(e), series, prioridad: 3 }, 0), superserie: null };
    // Sin reserva anotada (por ejemplo, una plancha por tiempo) solo bajan las series.
    const descarga = enDescarga(d), conReserva = sumado.rir != null && Number.isFinite(Number(sumado.rir));
    const final = !descarga ? sumado : conReserva ? comoDescarga({ ...sumado, rir: Number(sumado.rir) }) : { ...comoDescarga({ ...sumado, rir: 0 }), rir: sumado.rir };
    final.nota = descarga
      ? `De ${s.foco} del ${diaCorto(fecha)}, que no se hizo: ${final.series} serie${final.series === 1 ? '' : 's'} como el resto de la descarga${final.rir != null ? `, con ${final.rir} repeticiones de reserva` : ''}, para no perderla entera.`
      : `De ${s.foco} del ${diaCorto(fecha)}, que no se hizo: ${series} series para no perderla entera.`;
    // En su lugar, no al final, y con el peso de esa posición: viene fresco de su sesión (o cansado, según dónde iba) y
    // llega después de lo que tenga antes del mismo músculo; lo que queda detrás también se recalcula.
    const antes = [...d.ejercicios].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
    let despues = [...antes];
    despues.splice(posicionIntencional(antes, final, porId), 0, final);
    const origen = [...s.ejercicios].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)).map(x => (x === e ? final : x));
    const k = despues.indexOf(final);
    despues = cargasAlReordenar(origen, despues, porId, incrementoDe, esAsistido, x => x === final);
    // Si llega más descansado que en su sesión, no sube: el descuento por cansancio es una estimación, y es mejor pedir
    // una repetición menos que una de más (docs/51-pesos-y-reserva.md). Más cansado, sí baja.
    if (Number(despues[k].carga_kg) > Number(final.carga_kg)) despues[k] = final;
    despues = cargasAlReordenar(antes, despues, porId, incrementoDe, esAsistido);
    d.ejercicios = despues.map((x, k) => ({ ...x, orden: k }));
    puestos.get(d.fecha).push(e.ejercicio_id);
  }
  const sumas = destinos.filter(d => puestos.get(d.fecha).length).map(d => ({
    fecha: d.fecha, foco: d.foco, ids: puestos.get(d.fecha), nombres: puestos.get(d.fecha).map(id => ej(id).nombre),
    series: puestos.get(d.fecha).map(id => d.ejercicios.find(x => x.ejercicio_id === id).series), descarga: enDescarga(d),
  }));
  return sumas.length ? { plan: nuevo, sumas, quedan } : null;
}

/**
 * El calendario de las opciones: desde el lunes de la semana de la sesión que no se hizo hasta el domingo de la semana
 * que viene, con lo hecho, lo que viene, los días que no puede y adónde lleva cada opción (su letra). Los días libres
 * de hoy en adelante se pueden tocar para ponerla ahí.
 * @param opciones [{letra, destino}]
 * @returns {{dias: [{fecha, tipo, foco?, letra?, elegible}]}}
 *   tipo: 'faltada' | 'hecha' | 'saltada' | 'sesion' | 'libre' | 'no_puedo' | 'pasado'
 */
export function calendarioNoHecha(plan, fecha, { hoy, noPuedo = [], hechas = [], marcas = {}, opciones = [] } = {}) {
  const desde = lunesDe(fecha < hoy ? fecha : hoy), hasta = sumarDias(lunesDe(hoy), 13);
  // Dos opciones que la ponen el mismo día muestran las dos letras (hacerla hoy y reacomodar la semana desde hoy).
  const letras = new Map();
  for (const o of opciones.filter(x => x.destino && x.letra)) letras.set(o.destino, (letras.get(o.destino) || '') + o.letra);
  const dias = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
    const d = sesionDe(plan, f);
    const tipo = f === fecha ? 'faltada' : hechas.includes(f) ? 'hecha' : d && marcas[f] === 'saltada' ? 'saltada' : d ? 'sesion'
      : noPuedo.includes(diaSemana(f)) ? 'no_puedo' : f < hoy ? 'pasado' : 'libre';
    // Los días marcados como que casi nunca puede también se tocan: elegirlo es decir que ese día sí puede.
    dias.push({ fecha: f, tipo, ...(d ? { foco: d.foco } : {}), ...(letras.has(f) ? { letra: letras.get(f) } : {}), elegible: (tipo === 'libre' || tipo === 'no_puedo') && f >= hoy });
  }
  return { dias };
}

/** Días en que se puede poner una sesión (sin sesión, sin "no puedo" y sin entrenar), para elegir otra fecha. */
export function fechasLibres(plan, { hoy, noPuedo = [], hechas = [], desde = hoy, hasta = sumarDias(hoy, 13) } = {}) {
  const out = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) if (valida(f, { noPuedo, hechas }) && !sesionDe(plan, f)) out.push(f);
  return out;
}

/** La alternativa elegida a otra fecha (la persona eligió el día). */
export function alternativaEnFecha(plan, fecha, destino, ctx) {
  const s = sesionDe(plan, fecha);
  if (!s) return { error: `El ${diaCorto(fecha)} no tenías sesión.` };
  if ((ctx.hechas || []).includes(fecha)) return { error: `${s.foco} del ${diaCorto(fecha)} ya está registrada como hecha.` };
  const r = correr(plan, fecha, destino, { noPuedo: ctx.respuestas?.dias_no_puedo || [], hechas: ctx.hechas || [], hasta: sumarDias(ctx.hoy, 20), elegido: true });
  if (!r) return { error: `No puedo poner ${s.foco} el ${diaCorto(destino)}.` };
  return { id: `fecha:${destino}`, titulo: `Hacer ${s.foco} el ${diaCorto(destino)}`, detalle: demas(r.cambios, fecha), diferencia: 'La fecha la elegiste tú.', avisos: r.avisos, cambios: r.cambios, plan: r.plan, destino };
}
