// La sesión con que abre Entrenar (26 de diciembre de 2026). Francisco: "que un usuario que no lee nada, que solamente
// llega y entrena, funcione bien", y después: que mire lo que entrenó de verdad y sus preferencias, y que si hay dos
// posibilidades ("te toca pierna hoy, pero también te faltó uno de torso") pueda elegir desde el principio.
//
// Aquí solo se decide qué mostrar: una recomendada, ya marcada, y a veces otra al lado. Nada cambia en el plan hasta que
// la persona toca Empezar (o algo de esa sesión): ese toque, con la sesión a la vista, es su sí (regla 10 de AGENTS.md).
//
// La regla:
//  1. Cuenta lo entrenado de lunes a ayer, de piernas y de tren superior. Lo no marcado no se hizo, y no se pregunta.
//  2. Si la sesión de hoy del plan calza, esa es. No calza si su lado ya completó la semana, si ese lado se entrenó ayer
//     fuerte, si viene atrasada de otra semana y no es del lado que la persona prioriza, si al lado prioritario le falta
//     una de esta semana, o si el otro lado lleva 10 días o más sin entrenarse.
//  3. Si no calza, o hoy no había sesión: el lado que lleva 10 días o más sin entrenarse; si no, el que va más atrás en
//     su semana; si empatan, el que la persona prioriza en sus músculos (nucleo/semana-balance.js: ladoPrioritario).
//  4. Dentro del lado, la sesión que hace más tiempo no hace.
//  5. La otra opción es la que el plan traía para hoy, o una del otro lado que viene más adelante en la semana, con su día.
//     Se ofrece solo si calza: no repite lo de ayer ni deja pegados dos días de lo mismo. Si cambiar un día por otro los
//     pega, las del medio se corren un lugar.
//  6. Nada de días pasados (Francisco, 28 de diciembre de 2026: "opciones de días futuros y que tengan sentido, no de días
//     pasados"). La única excepción es la pierna perdida de esta misma semana de quien prioriza piernas, y solo como la
//     recomendada; nunca si marcó "No voy a ir" o le dijo "Seguir igual" al coach por esa semana.
// Lo que la persona puso ella misma para hoy no se discute.
//
// Evidencia y criterio: la pierna tarda 48 a 72 horas en recuperarse y el tren superior 24 o menos (Sousa 2024, J Hum
// Kinet); elegir el orden de las sesiones rinde parecido a seguirlo fijo (Colquhoun 2017, J Strength Cond Res). Los 10
// días y contar una sesión desde 4 series son criterio de la app.
import { sumarDias, diaSemana, nombreDia, nombreSimple, sesionDe, intercambiar, moverSesion, recuperarSesion, esDiaExtra } from './agenda.js';
import { esDeTrabajoGuardada } from './registro.js';
import { GRANDES } from './orden-semana.js';
import { categoria, semanaTipica, ladoPrioritario, delDia, deSesion, NOMBRE } from './semana-balance.js';
import { parecido, PARECIDO } from './registrado.js';

export const SIN_TOCAR = 10, MIN_SERIES = 4;
const CHOQUE = 4;          // series de un mismo músculo grande en los dos días
const LADOS = ['piernas', 'superior'];
const otroDe = l => (l === 'piernas' ? 'superior' : 'piernas');
const lunesDe = f => sumarDias(f, -((diaSemana(f) + 6) % 7));
const entre = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const entrena = d => Boolean(d?.ejercicios?.length) && !d.libre && d.foco !== 'Sesión libre';
const fechaDe = s => s?.fecha || String(s?.inicio || '').slice(0, 10);
const seriesDe = s => (s?.series || []).filter(x => x.ejercicio_id && esDeTrabajoGuardada(x)).length;

/** Series por músculo grande de una lista [ejercicio, series]. */
function porMusculo(pares, indice) {
  const m = new Map();
  for (const [id, n] of pares) for (const x of indice?.porId?.get(id)?.musculos_primarios || []) if (GRANDES.has(x)) m.set(x, (m.get(x) || 0) + n);
  return m;
}
/** ¿La sesión repite fuerte lo de ayer? Dos días de piernas seguidos, siempre; de tren superior, si comparten un músculo
 *  grande (empuje después de tirón no choca). */
function chocaConAyer(dia, lado, ayer, indice) {
  return ayer.some(a => a.lado === lado && (lado === 'piernas'
    || [...porMusculo(delDia(dia), indice)].some(([m, n]) => Math.min(n, a.musculos.get(m) || 0) >= CHOQUE)));
}

/** Cuántas veces, desde hoy, quedan dos días seguidos con lo mismo: piernas y piernas, o un músculo grande repetido. */
function pegados(plan, hoy, indice) {
  const dias = plan.dias.filter(d => entrena(d) && d.fecha >= hoy && d.fecha <= sumarDias(hoy, 9));
  const info = new Map(dias.map(d => [d.fecha, { lado: categoria(delDia(d), indice), musculos: porMusculo(delDia(d), indice) }]));
  return dias.filter(d => { const x = info.get(d.fecha), y = info.get(sumarDias(d.fecha, 1)); return x.lado && y && chocaConAyer(d, x.lado, [y], indice); }).length;
}

/**
 * El plan con la sesión de `x` hoy, o null si no se puede. Si hoy había otra, se cambian los días; si eso deja pegados dos
 * días de lo mismo, la de hoy y las del medio se corren un lugar. `movidas`: [{de, a}], de dónde salió cada una. `choca`:
 * de ninguna forma quedó bien.
 */
function traerAHoy(plan, x, hoy, { hechas, indice, noPuedo }) {
  if (x.fecha === hoy) return { plan, movidas: [], choca: false };
  if (x.fecha < hoy) {
    // La de hoy pasa a un día libre de esta semana en que la persona sí puede; si no hay, se corren un día como siempre.
    if (sesionDe(plan, hoy)) {
      const libres = [];
      for (let f = sumarDias(hoy, 1); f <= sumarDias(lunesDe(hoy), 6); f = sumarDias(f, 1)) if (!sesionDe(plan, f) && !noPuedo.includes(diaSemana(f))) {
        const m = moverSesion(plan, hoy, f), t = m.ok && moverSesion(m.plan, x.fecha, hoy);
        if (t?.ok) libres.push({ plan: t.plan, movidas: [{ de: x.fecha, a: hoy }, { de: hoy, a: f }], choca: false, pegados: pegados(t.plan, hoy, indice) });
      }
      const { pegados: _, ...mejor } = libres.sort((a, b) => a.pegados - b.pegados)[0] || {};
      if (mejor.plan) return mejor;
    }
    const r = recuperarSesion(plan, x.fecha, hoy, { hechas });
    return r.ok ? { plan: r.plan, movidas: r.cambios.map(c => ({ de: c.de, a: c.a })), choca: false } : null;
  }
  const antes = pegados(plan, hoy, indice), bien = p => pegados(p, hoy, indice) <= antes;
  if (!sesionDe(plan, hoy)) {
    const r = moverSesion(plan, x.fecha, hoy);
    return r.ok ? { plan: r.plan, movidas: [{ de: x.fecha, a: hoy }], choca: !bien(r.plan) } : null;
  }
  const r = intercambiar(plan, hoy, x.fecha);
  if (!r.ok) return null;
  const cambio = { plan: r.plan, movidas: [{ de: x.fecha, a: hoy }, { de: hoy, a: x.fecha }], choca: !bien(r.plan) };
  if (!cambio.choca) return cambio;
  const fechas = plan.dias.filter(d => entrena(d) && !esDiaExtra(d) && d.fecha >= hoy && d.fecha <= x.fecha && !hechas.includes(d.fecha)).map(d => d.fecha).sort();
  let corrido = plan;
  for (let i = fechas.length - 1; i > 0; i--) { const y = intercambiar(corrido, fechas[i - 1], fechas[i]); if (!y.ok) return cambio; corrido = y.plan; }
  return bien(corrido) ? { plan: corrido, movidas: [{ de: x.fecha, a: hoy }, ...fechas.slice(1).map((a, i) => ({ de: fechas[i], a }))], choca: false } : cambio;
}

/**
 * Qué sesión mostrar hoy. No cambia nada.
 * @param o.hechas     fechas del plan ya hechas
 * @param o.saltadas   fechas marcadas como "No voy a ir"
 * @param o.marcadas   fechas que la persona dijo haber hecho sin anotar
 * @param o.cerradas   semanas del bloque a las que dijo "Seguir igual" (semanasCerradas): lo que faltó ahí no vuelve
 * @param o.puestaPorLaPersona  la sesión de hoy la eligió o movió ella: se respeta
 * @returns {{opciones: {clave, foco, lado, fecha, delPlan, nota, plan, movidas}[], hecho, cupo, cubierta, sinSesion}} | null
 *   opciones[0] es la recomendada; hay una o dos. null: nada que decidir (sin plan repartido en piernas y tren superior,
 *   día ya hecho o saltado, o descanso), y Entrenar sigue como siempre.
 */
export function sesionElegida({ plan, sesiones = [], hoy, indice, hechas = [], saltadas = [], marcadas = [], cerradas = [], respuestas = null, puestaPorLaPersona = false }) {
  if (!plan?.dias?.length || plan.libre || plan.bloqueado || !plan.inicio || plan.inicio > hoy || hechas.includes(hoy) || saltadas.includes(hoy)) return null;
  const deHoy = sesionDe(plan, hoy);
  if (deHoy && !entrena(deHoy)) return null; // solo cardio o una sesión libre: la armó la persona
  const cupo = semanaTipica(plan, indice);
  if (!cupo?.piernas || !cupo?.superior) return null; // cuerpo completo, o un solo lado
  const ladoDe = d => categoria(delDia(d), indice);
  const z = deHoy ? ladoDe(deHoy) : null;
  if (deHoy && (!z || esDiaExtra(deHoy))) return null;

  // Lo entrenado, por día.
  const lunes = lunesDe(hoy), ayerF = sumarDias(hoy, -1);
  const hechos = sesiones.filter(s => fechaDe(s) < hoy && fechaDe(s) >= sumarDias(hoy, -28) && seriesDe(s) >= MIN_SERIES)
    .map(s => ({ fecha: fechaDe(s), sesion: s, pares: deSesion(s) })).map(h => ({ ...h, lado: categoria(h.pares, indice) }));
  const conRegistro = new Set(hechos.map(h => h.fecha));
  for (const f of marcadas) { const d = sesionDe(plan, f); if (f < hoy && !conRegistro.has(f) && entrena(d)) hechos.push({ fecha: f, dia: d, pares: delDia(d), lado: ladoDe(d) }); }
  const hecho = { piernas: 0, superior: 0 }, ultima = { piernas: null, superior: null };
  for (const h of hechos) if (h.lado) {
    if (h.fecha >= lunes) hecho[h.lado]++;
    if (!ultima[h.lado] || h.fecha > ultima[h.lado]) ultima[h.lado] = h.fecha;
  }
  const ayer = hechos.filter(h => h.fecha === ayerF && h.lado).map(h => ({ lado: h.lado, musculos: porMusculo(h.pares, indice) }));
  const dias = l => (ultima[l] ? entre(ultima[l], hoy) : null);

  // Las sesiones que se pueden traer a hoy: las que vienen en la semana y, si hoy no había sesión, las de los próximos 7
  // días. De los días que ya pasaron, solo la pierna de esta semana de quien prioriza piernas.
  const prioridad = ladoPrioritario(respuestas);
  const recuperable = d => prioridad === 'piernas' && ladoDe(d) === 'piernas' && !cerradas.includes(d.semana);
  const libres = plan.dias.filter(d => entrena(d) && !esDiaExtra(d) && d.fecha !== hoy && d.fecha >= lunes && d.fecha <= sumarDias(hoy, 7) && !hechas.includes(d.fecha) && !saltadas.includes(d.fecha) && d.firme !== false
    && (d.fecha > hoy || recuperable(d)));
  const domingo = sumarDias(lunes, 6);
  // Cuándo se hizo por última vez algo como esa sesión: por sus ejercicios, porque el nombre cambia entre semanas.
  const vezDe = new Map();
  for (const l of LADOS) {
    const tipos = [...(z === l ? [deHoy] : []), ...libres.filter(d => ladoDe(d) === l)];
    for (const h of hechos.filter(x => x.lado === l)) {
      const como = h.sesion || { series: h.pares.map(([id]) => ({ ejercicio_id: id })) };
      const ps = tipos.map(d => parecido(d, como)), mejor = Math.max(0, ...ps);
      if (mejor >= PARECIDO) tipos.forEach((d, i) => { if (ps[i] === mejor && (vezDe.get(d) || '') < h.fecha) vezDe.set(d, h.fecha); });
    }
  }
  // `alLado`: para la segunda opción, solo de los días que vienen y solo si la semana queda bien.
  const candidata = (l, { alLado = false } = {}) => {
    const suyas = libres.filter(d => ladoDe(d) === l && (!alLado || d.fecha > hoy)), semana = suyas.filter(d => d.fecha <= domingo);
    const lista = (semana.length || deHoy ? semana : suyas).sort((a, b) => ((vezDe.get(a) || '') < (vezDe.get(b) || '') ? -1 : (vezDe.get(a) || '') > (vezDe.get(b) || '') ? 1 : a.fecha < b.fecha ? -1 : 1));
    const todas = [...(z === l ? [deHoy] : []), ...lista];
    let conChoque = null;
    for (const d of todas.filter(x => !chocaConAyer(x, l, ayer, indice))) {
      const r = traerAHoy(plan, d, hoy, { hechas, indice, noPuedo: respuestas?.dias_no_puedo || [] });
      if (r && !r.choca) return { dia: d, lado: l, ...r };
      if (r) conChoque ||= { dia: d, lado: l, ...r };
    }
    return alLado ? null : conChoque;
  };
  const falta = l => cupo[l] - hecho[l];
  const semanaHoy = Math.floor(entre(plan.inicio, hoy) / 7) + 1;
  // Las de esta semana que ya debían estar hechas y no lo están.
  const debidas = l => plan.dias.filter(d => entrena(d) && !esDiaExtra(d) && d.firme !== false && d.fecha >= lunes && d.fecha < hoy && !saltadas.includes(d.fecha) && !cerradas.includes(d.semana) && !(d.semana >= 1 && d.semana < semanaHoy) && ladoDe(d) === l).length;
  const atraso = l => Math.max(0, Math.min(falta(l), debidas(l) - hecho[l]));
  const vale = Object.fromEntries(LADOS.map(l => [l, falta(l) > 0 ? candidata(l) : null]));
  const olvidada = l => Boolean(vale[l]) && dias(l) != null && dias(l) >= SIN_TOCAR && (dias(otroDe(l)) ?? 0) < dias(l);

  const delPlan = deHoy ? { dia: deHoy, lado: z, plan, movidas: [] } : null;
  const cubierta = falta('piernas') <= 0 && falta('superior') <= 0;
  let primera = null;
  if (delPlan) {
    const o = otroDe(z), atrasada = deHoy.semana >= 1 && deHoy.semana < semanaHoy && prioridad && prioridad !== z;
    const calza = vale[z]?.dia === deHoy && !(atrasada && vale[o]) && !(o === 'piernas' && prioridad === o && atraso(o) > 0 && vale[o]) && !olvidada(o);
    if (puestaPorLaPersona || calza || !LADOS.some(l => vale[l])) primera = delPlan;
  }
  if (!primera) {
    const ls = LADOS.filter(l => vale[l]);
    if (!ls.length) return null;
    const parte = l => falta(l) / cupo[l];
    const olvidado = ls.find(olvidada);
    const l = olvidado || (ls.length === 1 ? ls[0] : parte('piernas') !== parte('superior') ? (parte('piernas') > parte('superior') ? 'piernas' : 'superior')
      : prioridad || ((dias('superior') ?? 99) > (dias('piernas') ?? 99) ? 'superior' : 'piernas'));
    primera = vale[l];
  }
  // La otra: la que el plan traía hoy, si no quedó primera; o una del otro lado que viene, si a ese lado le falta.
  const otra = otroDe(primera.lado), segunda = delPlan && primera.dia !== deHoy ? delPlan : falta(otra) > 0 ? candidata(otra, { alLado: true }) : null;
  const notaDe = (x, i) => {
    if (i === 0) return puestaPorLaPersona && x.dia === deHoy ? 'La que elegiste' : 'Te toca';
    if (x.dia === deHoy) return 'Estaba para hoy';
    return x.dia.fecha === sumarDias(hoy, 1) ? 'Adelantar la de mañana' : `Adelantar la del ${nombreDia(x.dia.fecha)}`;
  };
  const opciones = [primera, segunda].filter(Boolean).map((x, i) => ({
    clave: `${x.dia.fecha}|${x.dia.foco}`, foco: x.dia.foco, lado: x.lado, fecha: x.dia.fecha, delPlan: x.dia === deHoy, nota: notaDe(x, i), plan: x.plan, movidas: x.movidas,
  }));
  return { opciones, hecho, cupo: { piernas: cupo.piernas, superior: cupo.superior }, cubierta, sinSesion: !deHoy };
}

/** Las semanas del bloque que la persona cerró con "Seguir igual" (nucleo/semana-a-medias.js), de E.sobrecargaNo. */
export const semanasCerradas = (plan, respondidas = {}) => Object.keys(respondidas || {}).filter(k => respondidas[k] && k.startsWith(`medias|${plan?.inicio}|`)).map(k => Number(k.split('|')[2]));

/** La semana en una línea: "Esta semana: piernas 1 de 2, tren superior 2 de 2." Sin nada hecho todavía no se dice nada:
 *  un lunes, "0 de 2" se lee como algo que se debe. */
export const textoSemana = e => (e.hecho.piernas || e.hecho.superior ? `Esta semana: ${NOMBRE.piernas} ${e.hecho.piernas} de ${e.cupo.piernas}, ${NOMBRE.superior} ${e.hecho.superior} de ${e.cupo.superior}.` : '');

const mayuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
const elDia = f => `${nombreDia(f)} ${Number(f.slice(8))}`;
/** Qué pasa con las otras sesiones si se hace esa opción: "Empuje A pasa al martes 29 y tirón A al miércoles 30." */
function corridas(opcion, hoy, verbo) {
  const xs = opcion.movidas.filter(m => m.a !== hoy).sort((a, b) => (a.a < b.a ? -1 : 1)).map(m => ({ foco: nombreSimple(sesionDe(opcion.plan, m.a)?.foco || ''), a: m.a }));
  if (!xs.length) return '';
  const partes = xs.map((x, i) => `${i ? x.foco : mayuscula(x.foco)} ${i ? '' : `${verbo} `}al ${elDia(x.a)}`);
  return `${partes.length < 2 ? partes[0] : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`}.`;
}
/** Antes de empezar, para que se vea qué cambia. Vacío si la opción es la del plan. */
export const textoEfecto = (opcion, hoy) => (!opcion?.movidas.length ? '' : corridas(opcion, hoy, 'pasa') || (opcion.fecha > hoy ? `Adelantas la del ${elDia(opcion.fecha)}.` : ''));
/** Después de empezarla, para Deshacer: "Torso B pasó al domingo 27." */
export const textoCambio = (opcion, hoy) => corridas(opcion, hoy, 'pasó') || (opcion.fecha < hoy ? `La trajiste del ${elDia(opcion.fecha)}.` : `La adelantaste desde el ${elDia(opcion.fecha)}.`);
