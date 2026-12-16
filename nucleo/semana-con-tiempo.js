// "Esta semana tengo tiempo" (Francisco, 13 de diciembre de 2026): las series que quedan de la semana en curso se reparten
// en 5 días y se suman como máximo 2 a 4 series para las prioridades. El plan de las otras semanas no cambia.
// El día extra es opcional: no cuenta para la semana a medias (nucleo/semana-a-medias.js solo mira lo firme), no sube
// cargas por sí solo (nucleo/progresion.js). En la semana de descarga se puede igual, con aviso: la app no frena lo que la
// persona quiere entrenar (regla 12 de AGENTS.md, 15 de diciembre de 2026). Nada cambia sin confirmar.
import { sumarDias, diaSemana, nombreDia, esDiaExtra } from './agenda.js';
import { CUBRE_FIRME, cargaSugerida, duracionSesion, juntarSuperseries, lugaresDe, prescripcion, registrosParaCarga, volumenParaTopes } from './motor-plan.js';
import { articulacionesBloqueadas, cargaZonaBloqueada, nivelAlcanza, tieneEquipo } from './catalogo.js';
import { mismoMovimiento } from './movimientos.js';
import { semanaDe } from './ciclos.js';

export const DIAS_CON_TIEMPO = 5, MAX_SERIES_EXTRA = 4;
const SERIES_NUEVAS = 2, EJERCICIOS_POR_DIA = 5, QUEDAN = 3; // un ejercicio nuevo trae 2 series; cada sesión conserva 3
const entrena = d => Boolean(d?.ejercicios?.length);
const diaCorto = f => `${nombreDia(f)} ${Number(f.slice(8))}`;
const lista = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
const series = d => (d?.ejercicios || []).reduce((a, e) => a + (Number(e.series) || 0), 0);

/** Si hoy se puede ofrecer, y en qué días iría: { semana, libres, faltan } o { error }. */
export function puedeTenerTiempo({ plan, hoy, respuestas = {}, hechas = [] }) {
  const semana = plan?.dias?.length && !plan.libre && !plan.bloqueado ? semanaDe(plan, hoy) : null;
  if (!semana) return { error: 'Esta semana no tienes un bloque en curso.' };
  const dias = plan.dias.filter(d => d.semana === semana && entrena(d));
  if (dias.some(esDiaExtra)) return { error: 'Ya repartiste esta semana en más días.' };
  const faltan = DIAS_CON_TIEMPO - dias.length;
  if (faltan <= 0) return { error: `Tu semana ya tiene ${dias.length} días de entrenamiento.` };
  const lunes = sumarDias(plan.inicio, (semana - 1) * 7), ocupados = new Set([...plan.dias.filter(entrena).map(d => d.fecha), ...hechas]);
  const noPuedo = respuestas.dias_no_puedo || [];
  const libres = [0, 1, 2, 3, 4, 5, 6].map(k => sumarDias(lunes, k)).filter(f => f >= hoy && !ocupados.has(f) && !noPuedo.includes(diaSemana(f)));
  if (!libres.length) return { error: 'Esta semana ya no te queda un día libre para repartir.' };
  return { semana, faltan, libres, descarga: semana === plan.semana_descarga };
}

/** El cambio para nucleo/coach.js (calcularCambio): { plan, ir, semana, propone, hecho } o { error }. */
export function cambioConTiempo(_accion, ctx) {
  const { plan, hoy, indice, respuestas = {}, derivados = {}, hechas = [] } = ctx, puede = puedeTenerTiempo(ctx);
  if (puede.error) return puede;
  const nuevo = structuredClone(plan), { semana } = puede, porId = indice.porId;
  const deSemana = () => nuevo.dias.filter(d => d.semana === semana && entrena(d));
  const antes = new Map(deSemana().map(d => [d.fecha, series(d)]));
  // Días separados entre sí cuando se puede: de los libres, los que quedan más lejos de los otros días extra.
  const fechas = [];
  while (fechas.length < Math.min(puede.faltan, puede.libres.length)) {
    const lejos = f => Math.min(9, ...fechas.map(x => Math.abs(Date.parse(x) - Date.parse(f)) / 864e5));
    fechas.push(puede.libres.filter(f => !fechas.includes(f)).sort((a, b) => lejos(b) - lejos(a) || (a < b ? -1 : 1))[0]);
  }
  fechas.sort();
  // La sesión de hoy puede estar empezada: se mueve solo lo de los días que vienen.
  const fuentes = deSemana().filter(d => d.fecha > hoy && !hechas.includes(d.fecha));
  const modelo = fuentes[0] || deSemana()[0];
  const extras = fechas.map((fecha, i) => ({ fecha, semana, plantilla: `extra_tiempo_${i + 1}`, foco: fechas.length > 1 ? `Día extra ${i + 1}` : 'Día extra', tipo: 'entrenamiento', firme: false, lugar: modelo?.lugar ?? null,
    racional: 'Esta semana tienes más tiempo: aquí va parte de los accesorios de tus otras sesiones, para que cada una sea más liviana, y un poco más de tus prioridades.', calentamiento: [], cardio: null, ejercicios: [] }));
  const lugares = lugaresDe(respuestas), lugar = lugares.find(l => l.nombre === modelo?.lugar) || lugares.find(l => l.principal) || lugares[0] || { equipamiento: [] };
  const minutos = derivados.duracion_min || 60;
  const cabe = (x, e) => x.ejercicios.length < EJERCICIOS_POR_DIA && !x.ejercicios.some(y => y.ejercicio_id === e.ejercicio_id || mismoMovimiento(y.ejercicio_id, e.ejercicio_id))
    && duracionSesion({ ...x, ejercicios: [...x.ejercicios, e] }) <= minutos;
  // 1. Repartir: los accesorios de las sesiones con más series pasan al día extra, sin cambiar sus series ni su peso.
  const total = deSemana().reduce((a, d) => a + series(d), 0), promedio = total / (antes.size + extras.length);
  // Si al final no va al día extra, lo firme tiene que bastar: no sale lo que deja un músculo grande con menos de dos días.
  const musculos = e => porId.get(e.ejercicio_id)?.musculos_primarios || [];
  const sobra = (d, e) => Object.keys(CUBRE_FIRME).every(m => !musculos(e).includes(m) || d.ejercicios.some(y => y !== e && musculos(y).includes(m))
    || deSemana().filter(x => x.firme !== false && x.ejercicios.some(y => musculos(y).includes(m))).length > 2);
  for (let vuelta = 0; vuelta < 40; vuelta++) {
    const x = [...extras].sort((a, b) => series(a) - series(b))[0];
    const movible = fuentes.filter(d => d.ejercicios.length > QUEDAN && series(d) > promedio).sort((a, b) => series(b) - series(a)).flatMap(d => d.ejercicios
      .filter(e => e.ejercicio_id && !e.indicacion && e.prioridad >= 2 && !['core', 'cardio'].includes(porId.get(e.ejercicio_id)?.tipo) && sobra(d, e) && cabe(x, e))
      .sort((a, b) => b.prioridad - a.prioridad || b.orden - a.orden).map(e => ({ d, e })))[0];
    if (!movible || series(x) >= promedio) break;
    movible.d.ejercicios = movible.d.ejercicios.filter(e => e !== movible.e);
    const { superserie: _, ...solo } = movible.e;
    x.ejercicios.push(solo);
  }
  // 2. Un poco más para las prioridades: 2 series a una o a dos, sin pasar el tope semanal de ese músculo.
  let sumadas = 0;
  const conMas = [], tope = (derivados.series_rango?.[1] || 16) + 4, bloqueadas = articulacionesBloqueadas(respuestas.lesiones || [], hoy);
  for (const m of respuestas.musculos_prioridad || []) {
    if (sumadas + SERIES_NUEVAS > MAX_SERIES_EXTRA) break;
    const v = volumenParaTopes([...nuevo.dias, ...extras], porId, semana);
    const pasa = ej => [...ej.musculos_primarios.map(k => [k, 1]), ...ej.musculos_secundarios.map(k => [k, 0.5])].some(([k, n]) => (v[k] || 0) + n * SERIES_NUEVAS > tope);
    const enSemana = new Set(deSemana().flatMap(d => d.ejercicios.map(e => e.ejercicio_id)));
    const cand = indice.ejercicios.filter(e => e.musculos_primarios.includes(m) && ['aislamiento', 'core'].includes(e.tipo) && !e.extra && !e.propio && tieneEquipo(e, lugar.equipamiento || [])
      && nivelAlcanza(derivados.nivel || 'intermedio', e.nivel_minimo) && !cargaZonaBloqueada(e, bloqueadas) && !(respuestas.prohibidos || []).includes(e.id) && !pasa(e))
      // Primero los que ya hace en la semana: son conocidos y tienen peso.
      .sort((a, b) => Number(enSemana.has(b.id)) - Number(enSemana.has(a.id)) || a.preferencia - b.preferencia);
    for (const ej of cand) {
      const e = { ejercicio_id: ej.id, nombre: ej.nombre, orden: 0, prioridad: 3, ...prescripcion(ej, 3, derivados), series: SERIES_NUEVAS, carga_kg: null, nota: null };
      e.carga_kg = cargaSugerida({ e, ej, registros: registrosParaCarga(ctx.historial || [], ej.id, hoy), lugar });
      const x = [...extras].sort((a, b) => series(a) - series(b)).find(y => cabe(y, e));
      if (!x) continue;
      x.ejercicios.push(e);
      sumadas += SERIES_NUEVAS; conMas.push(m);
      break;
    }
  }
  // Un día extra con un solo ejercicio no vale el viaje: se quedan los que tienen con qué.
  const sirven = extras.filter(x => x.ejercicios.length >= 2);
  if (!sirven.length || sirven.length < extras.length) {
    if (extras.length > 1) return cambioConMenos(ctx, _accion, sirven.length || 1);
    return { error: 'Lo que te queda de esta semana ya es corto: no alcanza para repartirlo en más días.' };
  }
  for (const d of [...fuentes, ...extras]) {
    d.ejercicios = juntarSuperseries(d.ejercicios.map(e => (e.superserie && d.ejercicios.filter(y => y.superserie === e.superserie).length < 2 ? (({ superserie: _, ...r }) => r)(e) : e)));
    d.ejercicios.forEach((e, i) => { e.orden = i; });
  }
  nuevo.dias = [...nuevo.dias, ...extras].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  const vista = deSemana().map(d => { const a = antes.get(d.fecha), n = series(d); return { fecha: d.fecha, foco: d.foco, cambio: a == null ? `Nuevo, ${n} series` : a !== n ? `${n} series en vez de ${a}` : '' }; });
  const cuando = lista(extras.map(x => `el ${diaCorto(x.fecha)}`));
  return { plan: nuevo, ir: 'semana', semana: vista, sumadas, prioridades: conMas,
    ...(puede.descarga ? { aviso: 'Esta semana es de descarga: lo que toca es recuperar. Si igual quieres entrenar más días, lo reparto con los valores de la descarga.' } : {}),
    propone: `${puede.descarga ? 'Ojo, esta semana es de descarga, pensada para recuperar. ' : ''}Esta semana entrenarías ${antes.size + extras.length} días: ${cuando} ${extras.length > 1 ? 'se suman' : 'se suma'}, con accesorios de tus otras sesiones, que quedan más cortas${sumadas ? `, y ${sumadas} series más para tus prioridades` : ''}. Lo principal queda en tus días de siempre: lo extra es opcional.`,
    hecho: `Listo: repartí tu semana en ${antes.size + extras.length} días.` };
}

/** Con poco que repartir, se arman menos días extra en vez de uno casi vacío. */
function cambioConMenos(ctx, accion, cuantos) {
  const puede = puedeTenerTiempo(ctx), ocupar = puede.libres.slice(cuantos);
  return cambioConTiempo(accion, { ...ctx, hechas: [...(ctx.hechas || []), ...ocupar] });
}
