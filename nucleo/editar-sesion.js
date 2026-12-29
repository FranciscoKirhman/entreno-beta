// Edición manual de hoy: agregar, quitar y ordenar ejercicios, solo hoy o desde hoy en adelante (las sesiones que
// vienen con la misma plantilla). Prepara una copia, no toca lo demás y valida antes de guardar.
import { modoCardio } from './unidades.js';
import { normalizar, tieneEquipo, nivelAlcanza, articulacionesBloqueadas, cargaZonaBloqueada, esAsistido } from './catalogo.js';
import { prescripcion, duracionSesion, incrementoPara, lugaresDe, cargaSugerida, registrosParaCarga, delMismoLugar } from './motor-plan.js';
import { cargasAlReordenar, conFatigaDe } from './fatiga-sesion.js';
import { validarCambio } from './validador.js';
import { ajusteDeSemana, textoAjuste } from './semana-del-plan.js';
import { grupos, ordenSinPartirSuperseries, soltar, vueltas } from './superseries.js';
import { seriesRetiradas } from './series-retiradas.js';
import { calentamientoDeSesion } from './calentamiento-sesion.js';
import { enOrden } from './orden-fijo.js';
import { ordenarBanco, textoMusculo, tienePalabra, tipoDeCarga, nombreCalza, nombresDe, nombreSuelto, textoNombres } from './orden-banco.js';
import { leerBusqueda, corregir, fichas, PALABRAS_SINONIMAS } from './sinonimos-ejercicios.js';

// Las palabras que existen en el banco, para reconocer las mal escritas. Se junta una vez y otra si llegan más ejercicios.
const vocabularios = new WeakMap();
function vocabulario(indice, nombresMusculos) {
  const firma = `${indice.ejercicios.length}|${[...(indice.personales?.keys() || [])].join('|')}`;
  let v = vocabularios.get(indice);
  if (v?.firma !== firma) vocabularios.set(indice, v = { firma, palabras: new Set([...PALABRAS_SINONIMAS, ...indice.ejercicios.flatMap(e => [...nombresDe(e), ...e.musculos_primarios.map(m => textoMusculo(m, nombresMusculos))]).flatMap(fichas)]) });
  return v.palabras;
}
const calzaCon = (texto, nombresMusculos, nombresEquipos) => {
  const palabras = normalizar(texto).split(' ').filter(Boolean), unidades = leerBusqueda(texto);
  return e => {
    if (!palabras.length) return true;
    // Del equipo cuenta su nombre, no los ejemplos entre paréntesis: con "Otras máquinas guiadas (press de pecho, remo,
    // pec deck, hack, dominadas asistidas)", buscar "dominadas" traía todas las máquinas y partía por Abdominal en máquina.
    const contenido = `${textoNombres(e)} ` + normalizar([...e.equipamiento, ...e.equipamiento.map(q => (nombresEquipos[q] || '').replace(/\(.*?\)/g, ' ')),
      ...[...e.musculos_primarios, ...e.musculos_secundarios].flatMap(m => [m, textoMusculo(m, nombresMusculos)])].join(' '));
    if (palabras.every(p => tienePalabra(contenido, p)) || nombreSuelto(e, texto)) return true;
    // Con las palabras de otro país o en inglés ("estocada con pesas"), o mezclando nombre, equipo y músculo.
    return unidades.every(u => nombreCalza(e, u) || (u.palabras?.map(p => p.clave) || [u.clave]).every(p => tienePalabra(contenido, p)));
  };
};
/**
 * Lo que se quiso escribir ("zancasdas" → "zancada"), solo cuando tal como está no hay ningún ejercicio en todo el banco.
 * null si no hay nada que corregir.
 */
export function busquedaCorregida(indice, texto, { nombresMusculos = {}, nombresEquipos = {} } = {}) {
  if (normalizar(texto).length < 4 || indice.ejercicios.some(calzaCon(texto, nombresMusculos, nombresEquipos))) return null;
  const otro = corregir(texto, vocabulario(indice, nombresMusculos))?.replaceAll('unbrazo', 'un brazo').replaceAll('unapierna', 'una pierna');
  return otro && indice.ejercicios.some(calzaCon(otro, nombresMusculos, nombresEquipos)) ? otro : null;
}

/**
 * Busca en el banco. Con texto, en el orden de nucleo/orden-banco.js (lo común primero); sin texto, por letra.
 * Sirve cualquiera de sus nombres, los de otro país o en inglés, y con una letra mal escrita.
 * tipo: con qué se carga (TIPOS_CARGA). usos, favoritos y disponible: ver agruparBanco.
 */
export function buscarEjercicios(indice, { texto = '', musculo = '', equipo = '', tipo = '', nombresMusculos = {}, nombresEquipos = {}, usos, favoritos, disponible } = {}) {
  let palabras = normalizar(texto).split(' ').filter(Boolean);
  const pasa = e => !((musculo && ![...e.musculos_primarios, ...e.musculos_secundarios].includes(musculo)) || (equipo && !e.equipamiento.includes(equipo)) || (tipo && tipoDeCarga(e) !== tipo));
  let xs = indice.ejercicios.filter(pasa).filter(calzaCon(texto, nombresMusculos, nombresEquipos));
  const corregida = !xs.length && palabras.length ? busquedaCorregida(indice, texto, { nombresMusculos, nombresEquipos }) : null;
  if (corregida) { texto = corregida; palabras = texto.split(' '); xs = indice.ejercicios.filter(pasa).filter(calzaCon(texto, nombresMusculos, nombresEquipos)); }
  return palabras.length ? ordenarBanco(xs, { texto, nombresMusculos, usos, favoritos, disponible }) : xs.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/**
 * Lo único que frena agregar un ejercicio: lo que rompería los datos (sin plan, un ejercicio que no existe). Lo demás es
 * decisión de la persona (regla 12 de AGENTS.md, Francisco, 15 de diciembre de 2026: "la app nunca debería bloquear nada
 * de lo que quiera hacer el usuario"): el equipo, el nivel, una zona con lesión o algo que había excluido van como aviso
 * (avisosAlAgregar), y si ya está hoy se le suma una serie.
 */
export function motivoNoAgregar(ej, ctx) {
  const { plan } = ctx;
  if (!plan?.dias?.length || plan.bloqueado) return 'Primero arma tu plan.';
  if (!ej) return 'El ejercicio no está en el banco.';
  return null;
}

/**
 * Lo que la app no sugiere por su cuenta (recomendaciones, armado del plan): ahí sigue sus reglas de equipo, nivel, zonas
 * y exclusiones. Es distinto de lo que la persona elige agregar, que nunca se frena (motivoNoAgregar).
 */
export function motivoNoSugerir(ej, ctx) {
  const base = motivoNoAgregar(ej, ctx);
  if (base) return base;
  const { plan, hoy, respuestas: r = {}, derivados: d = {} } = ctx;
  const dia = plan.dias.find(x => x.fecha === hoy);
  if (dia?.ejercicios.some(e => e.ejercicio_id === ej.id)) return 'Ya está en la sesión de hoy.';
  const lugar = r.lugares?.find(l => l.nombre === dia?.lugar) || r.lugares?.find(l => l.principal) || r.lugares?.[0];
  if (!tieneEquipo(ej, lugar?.equipamiento || [])) return 'No tienes su equipo en el lugar de hoy.';
  if (!nivelAlcanza(d.nivel, ej.nivel_minimo)) return `Requiere nivel ${ej.nivel_minimo}.`;
  if (cargaZonaBloqueada(ej, zonasRestringidas(ctx))) return 'Carga una zona que tienes restringida.';
  if (r.prohibidos?.includes(ej.id)) return 'Lo excluiste en tu perfil.';
  return null;
}

/** Zonas que hoy tiene restringidas la persona: lesiones activas e indicaciones vigentes. */
export function zonasRestringidas(ctx) {
  const zonas = articulacionesBloqueadas(ctx.respuestas?.lesiones || [], ctx.hoy);
  for (const i of ctx.indicaciones || []) if (!i.hasta || i.hasta >= ctx.hoy) for (const z of i.restricciones?.zonas || []) zonas.add(z);
  return zonas;
}

/**
 * Los avisos al agregar un ejercicio, para la vista previa. Nunca impiden agregarlo. tipo: nivel, zona (fuerte), ya_esta,
 * plan_terminado. El equipo no avisa: si la persona lo agrega es porque lo tiene, y la lista de equipo de cada lugar es
 * solo una guía (Francisco, 15 de diciembre de 2026). Lo excluido en el perfil tampoco: si lo empieza a hacer, ya no lo
 * está evitando.
 * @returns {{tipo: string, texto: string, fuerte?: boolean}[]}
 */
export function avisosAlAgregar(ej, ctx) {
  const { plan, hoy, derivados: d } = ctx;
  if (!ej || !plan?.dias?.length) return [];
  const avisos = [];
  const dia = plan.dias.find(x => x.fecha === hoy);
  if (dia?.ejercicios.some(e => e.ejercicio_id === ej.id)) avisos.push({ tipo: 'ya_esta', texto: 'Ya está en la sesión de hoy: le sumo una serie al que está.' });
  const zonas = zonasRestringidas(ctx);
  if (cargaZonaBloqueada(ej, zonas)) {
    const cuales = (ej.carga_articular || []).filter(a => zonas.has(a)).join(', ');
    avisos.push({ tipo: 'zona', fuerte: true, texto: `Carga ${cuales}, que tienes con lesión o indicación. Si lo haces, parte liviano y para si duele.` });
  }
  if (d && !nivelAlcanza(d.nivel, ej.nivel_minimo)) avisos.push({ tipo: 'nivel', texto: `Es un ejercicio de nivel ${ej.nivel_minimo}. Parte liviano y sube cuando te salga con buena técnica.` });
  if (!dia && plan.inicio) {
    const semanaReal = Math.max(0, Math.floor((Date.parse(hoy) - Date.parse(plan.inicio)) / 604800000) + 1);
    if (semanaReal > plan.semanas + 1) avisos.push({ tipo: 'plan_terminado', texto: 'Tu plan ya terminó. Lo agrego igual; cuando puedas, arma el bloque siguiente en Mi plan.' });
  }
  return avisos;
}

// Superseries: si al quitar u ordenar un ejercicio queda solo o separado de su pareja, se hace como serie normal.
// v: el descanso de cada vuelta antes de quitar (si sale el último de la superserie, se llevaba el de la vuelta).
function sinSuperseriesSueltas(dia, v = vueltas(dia.ejercicios)) {
  const g = grupos(dia.ejercicios);
  dia.ejercicios.forEach((e, i) => { e.orden = i; if (!g[i] && e.superserie) soltar(e, v.get(e.superserie)); });
}
/** "Desde hoy en adelante": las sesiones que vienen con la misma plantilla que hoy (la sesión libre no tiene). */
export const siguientes = (plan, dia, accion = { alcance: 'adelante' }) => (accion.alcance === 'adelante' && dia?.plantilla
  ? plan.dias.filter(x => x.fecha > dia.fecha && x.plantilla === dia.plantilla) : []);

export function editarSesion(accion, ctx) {
  const { plan, hoy, indice, derivados: d } = ctx;
  if (!plan?.dias?.length || plan.bloqueado) return { error: 'Primero arma tu plan.' };
  const nuevo = structuredClone(plan);
  let dia = nuevo.dias.find(x => x.fecha === hoy);
  let ejercicio, fueraDelPlan = false, afectados = 0, avisos = [], ajusteHoy = null;
  if (accion.tipo === 'agregar') {
    const ej = indice.porId.get(accion.ejercicio);
    const motivo = motivoNoAgregar(ej, ctx);
    if (motivo) return { error: motivo };
    avisos = avisosAlAgregar(ej, ctx);
    // Ya está hoy: se le suma una serie al que está, en vez de repetirlo (decisión del 15 de diciembre de 2026).
    const yaEsta = dia?.ejercicios.find(e => e.ejercicio_id === ej.id);
    if (yaEsta) {
      yaEsta.series = Math.min(10, (yaEsta.series || 0) + 1);
      ejercicio = yaEsta;
    }
    if (!yaEsta && !dia) {
      // En la semana de margen después del plan, el día nuevo queda en la última semana: un respaldo no acepta
      // semanas fuera del plan. No es descarga aunque la última lo sea, porque el bloque ya terminó.
      const semanaReal = Math.max(0, Math.floor((Date.parse(hoy) - Date.parse(plan.inicio)) / 604800000) + 1);
      // Un plan que terminó hace más de una semana deja agregar igual, con aviso (avisosAlAgregar).
      fueraDelPlan = semanaReal > plan.semanas;
      dia = { fecha: hoy, semana: Math.min(plan.semanas, semanaReal), foco: 'Sesión libre', lugar: ctx.respuestas.lugares?.find(l => l.principal)?.nombre || ctx.respuestas.lugares?.[0]?.nombre,
        ejercicios: [], calentamiento: [], estiramiento: [], cardio: null, racional: 'Sesión armada por ti para hoy.' };
      nuevo.dias.push(dia); nuevo.dias.sort((a, b) => a.fecha.localeCompare(b.fecha));
    }
    // La semana del plan manda también en lo agregado a mano: fase del bloque, semana de partida, semana 3 y descarga
    // (nucleo/semana-del-plan.js, las mismas reglas del generador). El peso se calcula después del ajuste: antes salía de
    // la semana normal aunque el ejercicio quedara de descarga. Con accion.valores 'normales' va la prescripción base.
    const nuevoEj = (x, fuera) => {
      let p = prescripcion(ej, 2, d);
      // Escaladora y trotadora se anotan como Hevy (pisos o km, y tiempo): una serie de 10 a 20 minutos. Los otros
      // cardios (saltos) siguen por segundos.
      const cardio = modoCardio({ ejercicio_id: ej.id });
      if (cardio) Object.assign(p, { series: 1, reps_min: 10, reps_max: 20, unidad: 'reps', descanso_seg: 0 });
      else if (ej.tipo === 'cardio') Object.assign(p, { series: 1, reps_min: 120, reps_max: 180, unidad: 'seg', descanso_seg: 0 });
      if (ej.tipo === 'movilidad') Object.assign(p, { series: 1, reps_min: 30, reps_max: 45, unidad: 'seg', descanso_seg: 0 });
      const ajuste = accion.valores === 'normales' ? null : ajusteDeSemana(p, { plan, dia: x, ej, derivados: d, fueraDelPlan: fuera });
      if (ajuste) p = ajuste.ejercicio;
      if (x === dia) ajusteHoy = ajuste;
      // Con historial, parte con el peso que da lo último que levantó (el mismo cálculo que el gris de la sesión): así
      // el plan guardado, y el coach que lo lee, saben con cuánto va. Sin historial queda sin peso y la persona lo elige.
      let carga = null;
      try {
        const lugares = lugaresDe(ctx.respuestas || {}), lugar = lugares.find(l => l.nombre === x.lugar) || lugares.find(l => l.principal) || lugares[0];
        const series = delMismoLugar(ctx.historial || [], ej, lugar?.nombre);
        if ((p.unidad || 'reps') === 'reps' && !cardio) carga = cargaSugerida({ e: p, ej, lugar, registros: registrosParaCarga(series, ej.id, hoy) });
      } catch { carga = null; }
      const nuevoE = { ejercicio_id: ej.id, nombre: ej.nombre, ...p, prioridad: 2, orden: x.ejercicios.length, carga_kg: carga ?? null,
        nota: `${ajuste?.tipo === 'descarga' && ajuste.cambios.length ? 'Agregado por ti, con la descarga.' : 'Agregado por ti.'} ${cardio ? `Anota ${cardio === 'pisos' ? 'los pisos' : 'los km'} y el tiempo.` : p.unidad === 'seg' ? 'Registra los segundos de cada serie.' : p.unidad === 'm' ? 'Anota el peso y los metros de cada serie.' : 'Elige un peso con la reserva indicada.'}` };
      return nuevoE;
    };
    if (!yaEsta) {
      ejercicio = nuevoEj(dia, fueraDelPlan);
      const posicion = accion.despues ? dia.ejercicios.findIndex(e => e.ejercicio_id === accion.despues) : -1;
      dia.ejercicios.splice(posicion < 0 ? dia.ejercicios.length : posicion + 1, 0, ejercicio);
      // Lo que va antes del mismo músculo también cansa a lo agregado: su peso sale de cuando se hizo fresco.
      const conFatiga = x => {
        const lugares = lugaresDe(ctx.respuestas || {}), lugar = lugares.find(l => l.nombre === x.lugar) || lugares.find(l => l.principal) || lugares[0];
        x.ejercicios = conFatigaDe(x.ejercicios, ej.id, indice.porId, y => incrementoPara(y, lugar), esAsistido);
      };
      conFatiga(dia);
      ejercicio = dia.ejercicios.find(e => e.ejercicio_id === ej.id);
      for (const x of siguientes(nuevo, dia, accion)) if (!x.ejercicios.some(e => e.ejercicio_id === ej.id)) { x.ejercicios.push(nuevoEj(x, false)); conFatiga(x); afectados++; }
    }
  } else if (accion.tipo === 'quitar') {
    const k = dia?.ejercicios.findIndex((e, i) => (e.ejercicio_id || `i${i}`) === accion.ejercicio) ?? -1;
    if (k < 0) return { error: 'Ese ejercicio ya no está en la sesión.' };
    ejercicio = dia.ejercicios[k];
    if (ejercicio.indicacion) return { error: 'Este ejercicio forma parte de una indicación profesional.' };
    const vueltasAntes = vueltas(dia.ejercicios);
    dia.ejercicios.splice(k, 1);
    sinSuperseriesSueltas(dia, vueltasAntes);
    for (const x of siguientes(nuevo, dia, accion)) {
      const j = x.ejercicios.findIndex(e => e.ejercicio_id === ejercicio.ejercicio_id && !e.indicacion);
      if (j >= 0 && ejercicio.ejercicio_id) { const v = vueltas(x.ejercicios); x.ejercicios.splice(j, 1); sinSuperseriesSueltas(x, v); afectados++; }
    }
  } else if (accion.tipo === 'ordenar') {
    // El orden nuevo, por id. Lo que no venga en la lista queda al final, en su orden de antes.
    if (!dia?.ejercicios.length) return { error: 'Hoy no hay ejercicios para ordenar.' };
    const lugares = lugaresDe(ctx.respuestas);
    const lugarDe = x => lugares.find(l => l.nombre === x.lugar) || lugares.find(l => l.principal) || lugares[0];
    // Cada carga va a su lugar nuevo (nucleo/fatiga-sesion.js: cargasAlReordenar): cuenta lo que queda antes del mismo
    // músculo, aunque salga con la reserva pedida. Lo que ya se empezó hoy (una serie hecha o algo escrito) no cambia.
    const empezado = e => (ctx.registro?.[hoy]?.[e.ejercicio_id] || []).some(x => x?.hecho || x?.kg != null || x?.reps != null);
    const ordenar = (x, tocar, pedido = accion.orden || []) => {
      const antes = [...x.ejercicios];
      // Una superserie se mueve entera: mover uno de sus ejercicios lleva a los demás (nucleo/superseries.js).
      const clave = (e, i) => e.ejercicio_id || `i${i}`, porClave = new Map(x.ejercicios.map((e, i) => [clave(e, i), e]));
      x.ejercicios = ordenSinPartirSuperseries(x.ejercicios, pedido, clave).map(k => porClave.get(k));
      sinSuperseriesSueltas(x);
      x.ejercicios = cargasAlReordenar(antes, x.ejercicios, indice.porId, ej => incrementoPara(ej, lugarDe(x)), esAsistido, tocar);
    };
    ordenar(dia, e => !empezado(e));
    for (const x of siguientes(nuevo, dia, accion)) { const antes = x.ejercicios.map(e => e.ejercicio_id).join(); ordenar(x, undefined, enOrden(x.ejercicios, accion.orden).map((e, i) => e.ejercicio_id || `i${i}`)); if (x.ejercicios.map(e => e.ejercicio_id).join() !== antes) afectados++; }
  } else return { error: 'No reconozco ese cambio.' };
  // La preparación y sus minutos siguen a los ejercicios elegidos; las indicaciones importadas se conservan.
  if (accion.tipo === 'agregar' || accion.tipo === 'quitar') for (const x of [dia, ...siguientes(nuevo, dia, accion)]) {
    const lugar = ctx.respuestas.lugares?.find(l => l.nombre === x.lugar) || ctx.respuestas.lugares?.find(l => l.principal) || ctx.respuestas.lugares?.[0];
    x.calentamiento = calentamientoDeSesion({ dia: x, porId: indice.porId, equipo: lugar?.equipamiento || [], bloqueadas: articulacionesBloqueadas(ctx.respuestas.lesiones || [], x.fecha), minutos: ctx.respuestas.duracion_min });
  }
  // Un error que el plan ya traía no bloquea agregar ni quitar (nucleo/validador.js: validarCambio).
  const v = validarCambio(plan, nuevo, ctx);
  if (!v.ok) return { error: v.errores.map(e => e.mensaje).join(' ') };
  // semana: lo que la semana del plan cambió en lo agregado hoy, para el aviso con "Usar valores normales".
  const semana = ajusteHoy?.cambios.length ? { tipo: ajusteHoy.tipo, titulo: ajusteHoy.titulo, texto: textoAjuste(ajusteHoy) } : null;
  return { plan: nuevo, ejercicio, minutos: duracionSesion(dia), cantidad: dia.ejercicios.length, advertencias: v.advertencias, avisos, siguientes: afectados, semana,
    ...(accion.tipo === 'quitar' ? { conservar: seriesRetiradas(ejercicio, ctx) } : {}) };
}
