// Volver después de una pausa (reglas de Francisco, 13 de diciembre de 2026). Una pausa es al menos una semana completa del
// plan sin entrenar, por lo que sea: enfermedad, lesión, viaje o vida. Manda cuántas semanas fueron, no el motivo:
//   - 1 semana: se retoma la semana que faltó, el bloque se corre 7 días y las cargas son las mismas.
//   - 2 a 3 semanas: se sigue donde iba, y la primera semana usa las cargas de la semana anterior.
//   - 4 semanas o más: se vuelve a la semana 1 del bloque, con cargas más bajas.
//   - Si en el bloque no se alcanzó a hacer ninguna sesión, parte en la semana 1.
// Nada cambia sin confirmar: el coach y Entrenar muestran cómo quedaría (regla 10 de AGENTS.md). Las semanas de la pausa
// quedan vacías: no cuentan como semanas a medias ni se preguntan sesión por sesión.
import { sumarDias, diaSemana, nombreDia, nombreSimple, familia, chocan, esDiaExtra } from './agenda.js';
import { incrementoPara, lugaresDe } from './motor-plan.js';
import { esAsistido } from './catalogo.js';
import { firmaPlan } from './semana-a-medias.js';

const DIA = 864e5, MAX_SEMANAS = 12; // la tabla planes acepta de 1 a 12
export const SEMANAS_CORTA = 2, SEMANAS_LARGA = 4;
const BAJA = 0.9, BAJA_MUCHO = 0.8, MUCHAS = 8; // 10% menos desde 4 semanas; 20% desde 8
const dias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DIA);
const lunesDe = f => sumarDias(f, -((diaSemana(f) + 6) % 7));
const entrena = d => Boolean(d?.ejercicios?.length) && d.foco !== 'Sesión libre';
const diaCorto = f => `${nombreDia(f)} ${Number(f.slice(8))}`;
const lugarDe = (respuestas, nombre) => { const ls = lugaresDe(respuestas || {}); return ls.find(l => l.nombre === nombre) || ls.find(l => l.principal) || ls[0] || null; };

/**
 * La pausa de la que se está volviendo, o null. Vale desde el lunes en que se vuelve y hasta que se entrena.
 * @param o.entrenadas fechas en que entrenó, dentro o fuera del plan: entrenar de viaje no es una pausa
 * @param o.descartadas {clave: true} lo que la persona dejó pasar
 * @returns {{tipo: 'una'|'corta'|'larga', semanas, dias, semana, actual, ultima, sinSesiones, clave, firma} | null}
 *   semana: la del bloque que se retoma; actual: en la que cae hoy por calendario; sinSesiones: nada hecho en el bloque
 */
export function pausaDe({ plan, hoy, entrenadas = [], descartadas = {} }) {
  if (!Array.isArray(plan?.dias) || !plan.dias.length || !plan.inicio || !plan.semanas || plan.libre || plan.bloqueado || plan.objetivo === 'importado') return null;
  const actual = Math.floor(dias(plan.inicio, hoy) / 7) + 1;
  if (actual < 2) return null;
  const ultima = entrenadas.filter(f => f && f <= hoy).sort().at(-1) || null;
  if (ultima && ultima >= sumarDias(plan.inicio, (actual - 1) * 7)) return null; // ya volvió a entrenar esta semana
  const sinSesiones = !ultima || ultima < plan.inicio;
  const desde = sinSesiones ? 1 : Math.floor(dias(plan.inicio, ultima) / 7) + 2;
  const semana = [...new Set(plan.dias.filter(d => d.semana >= desde && entrena(d)).map(d => d.semana))].sort((a, b) => a - b)[0];
  // Sin semanas por retomar (el bloque ya se había terminado) lo que toca es el bloque siguiente.
  if (!semana || semana >= actual) return null;
  const sin = dias(ultima || sumarDias(plan.inicio, -1), hoy) - 1;
  const semanas = Math.max(1, Math.floor(sin / 7));
  const clave = `pausa|${plan.inicio}|${lunesDe(hoy)}`;
  if (descartadas[clave]) return null;
  return { tipo: semanas >= SEMANAS_LARGA ? 'larga' : semanas >= SEMANAS_CORTA ? 'corta' : 'una', semanas, dias: sin, semana, actual, ultima, sinSesiones, clave, firma: firmaPlan(plan) };
}

/** Un peso más liviano, en el escalón de ese ejercicio. En un asistido el peso es la ayuda: más liviano es más ayuda. */
function masLiviano(carga, factor, ej, lugar) {
  if (!(Number(carga) > 0) || !ej) return carga ?? null;
  const inc = incrementoPara(ej, lugar) || 2.5;
  if (esAsistido(ej)) return Number((Math.ceil(carga / factor / inc - 1e-9) * inc).toFixed(2));
  const nueva = Math.floor((carga * factor) / inc + 1e-9) * inc;
  return Number(Math.min(carga, Math.max(inc, nueva)).toFixed(2));
}
const conCarga = (e, carga) => { if (carga === e.carga_kg) return; e.carga_kg = carga; if (/\d\s*kg/i.test(e.nota || '')) e.nota = null; };

/** Todas las cargas de un plan más bajas, después de 4 semanas o más sin entrenar. Lo indicado por un profesional no. */
export function cargasTrasPausa(plan, pausa, { indice, respuestas, desde = null }) {
  if (pausa?.tipo !== 'larga') return plan;
  const factor = pausa.semanas >= MUCHAS ? BAJA_MUCHO : BAJA, nuevo = structuredClone(plan);
  for (const d of nuevo.dias) if (d.semana >= 1 && (!desde || d.fecha >= desde)) for (const e of d.ejercicios || []) {
    if (!e.indicacion) conCarga(e, masLiviano(e.carga_kg, factor, indice.porId.get(e.ejercicio_id), lugarDe(respuestas, d.lugar)));
  }
  return nuevo;
}

/** Las sesiones firmes que por calendario ya pasaron esta semana pasan a días libres de la misma semana, sin pegarlas a
 *  una del mismo grupo. Devuelve las que no cupieron. */
function acomodar(plan, semana, lunes, hoy, noPuedo) {
  const deSemana = plan.dias.filter(d => d.semana === semana && entrena(d)), firmes = deSemana.filter(d => d.firme !== false);
  const fuera = [];
  for (const d of firmes.filter(x => x.fecha < hoy).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))) {
    const ocupadas = new Map(plan.dias.filter(x => x !== d && entrena(x) && x.fecha >= hoy).map(x => [x.fecha, x]));
    const sirve = f => !ocupadas.has(f) && [-1, 1].every(n => { const v = ocupadas.get(sumarDias(f, n)); return !v || !chocan(familia(v.plantilla), familia(d.plantilla)); });
    const libres = [0, 1, 2, 3, 4, 5, 6].map(k => sumarDias(lunes, k)).filter(f => f >= hoy && sirve(f) && !noPuedo.includes(diaSemana(f)));
    if (libres.length) d.fecha = libres[0]; else fuera.push(d);
  }
  return { firmes: firmes.length, fuera };
}

/**
 * El plan como quedaría al volver, sobre una copia. Si a la semana ya no le caben sus sesiones firmes (se vuelve un viernes),
 * parte el lunes siguiente.
 * @param o.bloque número del bloque en curso en la temporada, para que volver a la semana 1 no la reinicie
 * @returns {{plan, desde, reinicia: boolean, semana: object[]} | {error}}
 */
export function planTrasPausa(plan, pausa, { hoy, indice, respuestas = {}, bloque = null }) {
  const noPuedo = respuestas.dias_no_puedo || [], reinicia = pausa.tipo === 'larga' || pausa.semana === 1;
  const armar = actual => {
    const nuevo = structuredClone(plan), lunes = sumarDias(plan.inicio, (actual - 1) * 7);
    // El día extra era de esa semana: no se retoma.
    nuevo.dias = nuevo.dias.filter(d => !esDiaExtra(d) || (!reinicia && d.semana < pausa.semana));
    if (reinicia) {
      // Vuelve a la semana 1: las semanas del bloque, sin las que quedaron vacías en otra pausa, parten de nuevo.
      const semanas = [...new Set(plan.dias.filter(d => d.semana >= 1 && d.ejercicios?.length).map(d => d.semana))].sort((a, b) => a - b);
      // El peso de referencia es el último que pedía el plan para ese ejercicio en esa sesión, no el de hace semanas.
      const referencia = new Map();
      if (pausa.tipo === 'larga') for (const d of plan.dias.filter(x => x.semana >= pausa.semana && x.semana !== plan.semana_descarga).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))) {
        for (const e of d.ejercicios || []) { const k = `${d.plantilla}|${e.ejercicio_id}|${e.reps_min}`; if (!referencia.has(k) && e.carga_kg != null) referencia.set(k, e.carga_kg); }
      }
      nuevo.dias = nuevo.dias.filter(d => semanas.includes(d.semana)).map(d => {
        const s = semanas.indexOf(d.semana) + 1, correr = (actual - 1 + s - d.semana) * 7;
        if (d.semana !== plan.semana_descarga) for (const e of d.ejercicios || []) { const r = referencia.get(`${d.plantilla}|${e.ejercicio_id}|${e.reps_min}`); if (r != null && !e.indicacion) conCarga(e, r); }
        return { ...d, semana: s, fecha: sumarDias(d.fecha, correr) };
      });
      nuevo.inicio = lunes;
      nuevo.semanas = semanas.length;
      if (plan.semana_descarga) nuevo.semana_descarga = semanas.indexOf(plan.semana_descarga) + 1 || null;
      nuevo.bloque = plan.bloque ?? bloque ?? 1;
      return { nuevo: cargasTrasPausa(nuevo, pausa, { indice, respuestas }), semana: 1, lunes };
    }
    const k = actual - pausa.semana;
    if (plan.semanas + k > MAX_SEMANAS) return { error: `El bloque ya tiene ${plan.semanas} semanas y no se puede correr más. Arma tu próximo bloque en Mi plan.` };
    for (const d of nuevo.dias) if (d.semana >= pausa.semana) { d.semana += k; d.fecha = sumarDias(d.fecha, 7 * k); }
    nuevo.semanas += k;
    if (nuevo.semana_descarga >= pausa.semana) nuevo.semana_descarga += k;
    if (nuevo.justificacion) nuevo.justificacion = nuevo.justificacion.replace(/Plan de \d+ semanas/, `Plan de ${nuevo.semanas} semanas`)
      .replace(/La semana \d+ es de descarga/, `La semana ${nuevo.semana_descarga} es de descarga`);
    if (pausa.tipo === 'corta') {
      const previas = [...new Set(plan.dias.filter(d => d.semana >= 1 && d.semana < pausa.semana && entrena(d)).map(d => d.semana))].sort((a, b) => b - a)[0];
      const antes = plan.dias.filter(d => d.semana === previas);
      for (const d of nuevo.dias.filter(x => x.semana === actual)) for (const e of d.ejercicios || []) {
        const igual = x => x.ejercicio_id === e.ejercicio_id && x.reps_min === e.reps_min;
        const previo = (antes.find(x => x.plantilla === d.plantilla)?.ejercicios || []).find(igual) || antes.flatMap(x => x.ejercicios || []).find(igual);
        if (previo?.carga_kg == null || e.indicacion) continue;
        // Nunca más pesado que lo que ya pedía: se vuelve igual o más liviano (en un asistido, con igual o más ayuda).
        const asistido = esAsistido(indice.porId.get(e.ejercicio_id) || {});
        if (e.carga_kg == null || (asistido ? previo.carga_kg > e.carga_kg : previo.carga_kg < e.carga_kg)) conCarga(e, previo.carga_kg);
      }
    }
    return { nuevo, semana: actual, lunes };
  };
  let r = armar(pausa.actual);
  if (r.error) return r;
  const a = acomodar(r.nuevo, r.semana, r.lunes, hoy, noPuedo);
  if (a.fuera.length * 2 >= a.firmes && a.fuera.length) { r = armar(pausa.actual + 1); if (r.error) return r; }
  const { nuevo, semana, lunes } = r;
  nuevo.dias.sort((x, y) => (x.fecha < y.fecha ? -1 : x.fecha > y.fecha ? 1 : 0));
  const pasadas = new Set(nuevo.dias.filter(d => d.semana === semana && entrena(d) && d.fecha < hoy).map(d => d.fecha));
  const vista = nuevo.dias.filter(d => d.semana === semana && entrena(d)).map(d => ({ fecha: d.fecha, foco: d.foco, cambio: pasadas.has(d.fecha) ? 'Ese día ya pasó' : d.firme === false ? 'Opcional' : '' }));
  return { plan: nuevo, desde: lunes, reinicia, semana: vista };
}

const semanasDichas = n => (n === 1 ? 'una semana' : `${n} semanas`);
/** Lo que se hace con la pausa, en una frase: la usan la propuesta, la vista previa y Rehacer el plan. */
export function textoPausa(pausa) {
  if (pausa.tipo === 'larga') return `Fueron ${semanasDichas(pausa.semanas)} sin entrenar: vuelves a la semana 1 del bloque, con cargas más bajas.`;
  if (pausa.sinSesiones || pausa.semana === 1) return 'Todavía no haces ninguna sesión de este bloque: partes en la semana 1.';
  if (pausa.tipo === 'corta') return `Fueron ${semanasDichas(pausa.semanas)} sin entrenar: sigues donde ibas, y la primera semana usas las cargas de la semana anterior.`;
  return 'Fue una semana sin entrenar: retomas la semana que faltó, con las mismas cargas, y el bloque se corre 7 días.';
}

/** El mensaje del coach y la tarjeta de Entrenar al volver, con sus botones, o null. */
export function propuestaPausa(ctx) {
  const pausa = pausaDe(ctx);
  if (!pausa || planTrasPausa(ctx.plan, pausa, ctx).error) return null;
  return { clave: pausa.clave, pausa, titulo: pausa.sinSesiones ? 'Partamos tu bloque desde el principio' : 'Qué bueno que volviste', texto: textoPausa(pausa),
    opciones: [{ etiqueta: 'Ver cómo quedaría', accion: { tipo: 'volver_de_pausa', firma: pausa.firma } }, { etiqueta: 'Seguir igual', accion: { tipo: 'pausa_no', clave: pausa.clave } }] };
}

/** El cambio para nucleo/coach.js (calcularCambio): la pausa se calcula de nuevo con los datos de ahora. */
export function cambioPausa(accion, ctx) {
  if (accion.firma && accion.firma !== firmaPlan(ctx.plan)) return { error: 'Tu plan cambió desde esa propuesta, así que no lo toqué.' };
  const pausa = pausaDe({ ...ctx, descartadas: {} });
  if (!pausa) return { error: 'Ya volviste a entrenar: el plan sigue como está.' };
  const r = planTrasPausa(ctx.plan, pausa, ctx);
  if (r.error) return r;
  const parte = r.desde > ctx.hoy ? ` Partes el ${diaCorto(r.desde)}.` : '';
  const pasadas = r.semana.filter(x => x.cambio === 'Ese día ya pasó').map(x => nombreSimple(x.foco));
  return { plan: r.plan, ir: 'semana', semana: r.semana, propone: `${textoPausa(pausa)}${parte}${pasadas.length ? ` Esta semana ya no alcanza para ${pasadas.join(' ni ')}.` : ''}`,
    hecho: `Listo: ${r.reinicia ? 'partes en la semana 1 del bloque' : 'retomas tu plan donde iba'}.${parte}` };
}
