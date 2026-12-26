// La sesión que se ajusta mientras se hace. Lee lo hecho hoy (series, esfuerzo y notas) y arma cambios para lo que
// queda: quitar o agregar series y ejercicios, bajar o subir el peso, más reserva, o cambiar una máquina ocupada.
// La app muestra cada cambio con lo que había antes y lo que queda ahora, y lo aplica sola a los 10 segundos salvo que
// la persona lo rechace (app/hoy.js). Pedido de Francisco, 21 de octubre de 2026: "que no pregunte pero que diga que lo
// cambió y por qué", "que la persona pueda rechazar el cambio", "el botón aceptar solo 10 segundos y luego auto acepta",
// "que diga qué es lo anterior todo el tiempo" y "que cambie en base a notas".
// El peso y las repeticiones de la serie siguiente los ajusta además el consejo de cada serie (nucleo/series.js), y el
// peso de partida de cada ejercicio, nucleo/fatiga-sesion.js.
import { SERIES_SESION } from './fatiga-sesion.js';
import { repetidosDelDia } from './movimientos.js';
import { queCede, quedoPesado } from './bajo-rango.js';
import { rangoPedido } from './proximo-peso.js';

export const SEGUNDOS_PARA_ACEPTAR = 10;
const TRABAJO = new Set(['normal', 'fallo']);
const cuenta = ej => ej && ej.tipo !== 'core' && ej.tipo !== 'cardio' && ej.tipo !== 'movilidad';
const reservaDe = s => (s.tipo === 'fallo' ? 0 : s.rir != null ? Number(s.rir) : s.rpe != null ? 10 - Number(s.rpe) : null);
const deTrabajo = s => s && TRABAJO.has(s.tipo || 'normal');
const MUCHO = 10; // sobre esto un músculo ya tiene suficiente hoy
// Los días de pierna con foco en glúteo (nucleo/motor-plan.js) traen a propósito más series de glúteo que el tope por
// sesión: la sesión viva no las recorta (revisión del 18 de diciembre de 2026, "ambos días con enfoque en glúteo").
const FOCO_DEL_DIA = { pierna_posterior: ['gluteo'], pierna_anterior: ['gluteo'] };
const sinTildes = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const kgTexto = n => `${String(Math.round(n * 100) / 100).replace('.', ',')} kg`;
const bajarA = (kg, f, inc) => Math.max(inc, Math.floor((kg * f) / inc + 1e-9) * inc);
// Una firma corta del texto de la nota: si la persona la cambia, se vuelve a leer.
const firma = t => { let h = 0; for (const c of sinTildes(t)) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };

/** "3 × 10 a 15 con 54 kg": cómo está un ejercicio, para mostrar el antes y el ahora. */
export function describir(e) {
  if (!e) return 'no estaba';
  const reps = e.reps_min === e.reps_max ? `${e.reps_min}` : `${e.reps_min} a ${e.reps_max}`;
  return `${e.series} × ${reps}${e.carga_kg ? ` con ${kgTexto(Number(e.carga_kg))}` : ''}${e.rir != null ? `, ${e.rir} de reserva` : ''}`;
}

/** Lo que dice una nota, en pocas categorías. Las molestias leves no se tratan como lesión: solo se aliviana. */
export function leerNota(texto) {
  const t = sinTildes(texto);
  if (!t.trim()) return null;
  if (/ocupad|no hay (la |una )?maquina|no esta la maquina|sin maquina/.test(t)) return 'ocupada';
  // Lo negado no cuenta, y lo demás de la frase sí: "ya no me duele" no cambia nada, pero "sin dolor, pero muy pesado"
  // y "no fue fácil, me costó" son pesado (revisiones del 11 y 12 de noviembre de 2026).
  // El dolor nunca se pierde: solo lo niegan las formas explícitas ("no me duele", "ya no molesta", "sin dolor", "nada
  // de dolor", "ningún dolor", "no siento dolor"). "No aguanto el dolor" y "no soporto el dolor" son dolor, y fuerte.
  const sinDolorNegado = t
    .replace(/\b(ya )?no (me |te |le |se )?(duele|dolio|molesta|molesto|pincha|tira)\w*/g, ' ')
    .replace(/\b(sin|nada de|ningun|ninguna|cero) (dolor(es)?|molestias?|tiron(es)?|pinchazos?)\b/g, ' ')
    .replace(/\b(ya )?no (tengo|tuve|siento|senti|hay|hubo|queda|quedo) (ningun |ninguna |nada de |mas )?(dolor(es)?|molestias?)\b/g, ' ');
  if (/(duele|dolio|dolor|molest|pincha|tiron)/.test(sinDolorNegado)) {
    const fuerte = /(mucho|fuerte|no puedo|no pude|para[rd]|grave|no aguanto|no soporto|insoportable)/.test(sinDolorNegado)
      && !/\b(no (es |fue |me duele |duele )?(mucho|tanto|fuerte|grave)|un poco|poquito|leve|apenas)\b/.test(sinDolorNegado);
    return fuerte ? 'dolor_fuerte' : 'molestia';
  }
  const NEGADO = /\b(no|ya no|nada|sin|ningun|ninguna|tampoco)\b(\s+\w+){0,2}\s+$/;
  const afirma = re => [...t.matchAll(new RegExp(re.source, 'g'))].some(m => !NEGADO.test(`${t.slice(0, m.index)} `));
  if (afirma(/(facil|liviano|me sobr|podia mas|podria mas|suave|quedo corto)/)) return 'facil';
  // "Muerto" es cansancio, salvo en el nombre del ejercicio: "voy a hacer peso muerto rumano en Smith" bajaba el peso
  // (simulación con los datos de la beta, 4 de diciembre de 2026).
  if (afirma(/(pesad|me costo|muy duro|dificil|reventad|(?<!peso )muert[oa]|agotad)/) || /(no pude|no llegue|no alcance)/.test(t)) return 'pesado';
  return null;
}

/**
 * @param dia       el día del plan, con sus ejercicios en orden
 * @param registro  E.registro[fecha]: {[ejercicio_id]: filas}
 * @param o.notas   {[ejercicio_id]: texto de la nota de hoy}
 * @param o.porId   catálogo por id
 * @param o.minutos minutos que lleva la sesión; o.disponibles, los que tiene (null: sin límite)
 * @param o.prioridad músculos que la persona quiere priorizar
 * @param o.candidato (musculo, excluir) => ejercicio del catálogo para agregar
 * @param o.alternativa (ejercicio_id, excluir) => ejercicio parecido para una máquina ocupada
 * @param o.incrementoDe (ej) => escalón en kg
 * @param o.restoMin minutos que todavía faltan de lo que no son pesas (cardio y core por hacer): no son tiempo libre
 * @param o.cambioPorNota (ejercicio_id, texto) => ejercicio del catálogo que la nota dice que se hace en su lugar
 *                  (nucleo/cambio-por-nota.js: "Va a ser incline level row"), o null
 * @param o.fase    la fase del bloque: en semanas de subir cargas, un ejercicio grande que queda apenas bajo el rango con la
 *                  reserva pedida sigue con su peso (nucleo/bajo-rango.js)
 * @param o.proximo (ejercicio_id) => {kg, consejo, deAjuste}: el peso que la tabla muestra para la serie que sigue, el
 *                  consejo de la última hecha como si quedara otra (nucleo/series.js), y si ese peso ya es de un ajuste.
 *                  Con esto los ajustes usan ese mismo peso y no uno propio; sin esto (null) lo sacan de lo levantado.
 * @returns {{propuestas: object[], hechas: {[musculo]: number}}}
 *   propuesta: {id, tipo, ejercicio_id, nombre, accion (lo que va a hacer), hecho (lo que hizo), motivo, cambio}
 */
export function sesionViva(dia, registro = {}, { notas = {}, porId, minutos = null, disponibles = null, prioridad = [], candidato = null, alternativa = null, incrementoDe = () => 2.5, restoMin = 0, cambioPorNota = null, fase = null, proximo = null } = {}) {
  const ejs = dia?.ejercicios || [];
  const filas = e => registro[e.ejercicio_id] || [];
  const hechasDe = e => filas(e).filter(s => s?.hecho && deTrabajo(s));
  const faltan = e => Math.max(0, (e.series || 0) - hechasDe(e).length);
  const hechas = {};
  for (const e of ejs) {
    const ej = porId.get(e.ejercicio_id);
    if (!cuenta(ej)) continue;
    for (const m of ej.musculos_primarios) hechas[m] = (hechas[m] || 0) + hechasDe(e).length;
  }
  const empezada = ejs.some(e => filas(e).some(s => s?.hecho)) || Object.values(notas).some(Boolean);
  const propuestas = [];
  // Dos ejercicios que son el mismo movimiento (nucleo/movimientos.js): se juntan en uno con las series de los dos, para
  // no repetir el ejercicio ni perder series. Va desde que la sesión está en curso, antes de la primera serie.
  for (const { queda, sobra } of repetidosDelDia(ejs, id => (registro[id] || []).some(s => s?.hecho))) {
    if (hechasDe(sobra).length) continue;
    const sumadas = Number(sobra.series) || 0, nombreQueda = porId.get(queda.ejercicio_id)?.nombre || queda.ejercicio_id;
    const nombreSobra = porId.get(sobra.ejercicio_id)?.nombre || sobra.ejercicio_id;
    propuestas.push({ id: `juntar:${sobra.ejercicio_id}:${queda.ejercicio_id}`, tipo: 'juntar', ejercicio_id: queda.ejercicio_id, sobra: sobra.ejercicio_id, nombre: nombreQueda,
      series: Math.min(6, (Number(queda.series) || 0) + sumadas),
      accion: `juntar ${nombreSobra} con ${nombreQueda}: ${Math.min(6, (Number(queda.series) || 0) + sumadas)} series en total`,
      hecho: `Junté ${nombreSobra} con ${nombreQueda}`,
      motivo: 'son el mismo ejercicio, y así no pierdes series' });
  }
  if (!empezada) return { propuestas, hechas };
  const lleno = (ej, n) => ej.musculos_primarios.every(m => (hechas[m] || 0) >= n);
  // Un ejercicio de un músculo con foco (los que la persona prioriza y el glúteo en sus días con foco) no baja a 2 series
  // ni sale por llevar muchas series hoy: solo sale si pasa el tope duro por sesión.
  const foco = new Set([...(prioridad || []), ...(FOCO_DEL_DIA[dia?.plantilla] || [])]);
  const conFoco = ej => ej.musculos_primarios.some(m => foco.has(m));
  const minimoHechas = ej => Math.min(...ej.musculos_primarios.map(m => hechas[m] || 0));
  const poner = p => propuestas.push(p);
  // Rendimiento bajo hoy: dos o más ejercicios con sus dos últimas series bajo el rango, o al fallo cuando se pedía
  // reserva. Entonces lo opcional (los accesorios que sumó el tiempo, prioridad 4) sale y no se agrega nada: "si digo 3
  // horas y mi performance es pésima, obvio habrá que modificar" (Francisco, 4 de noviembre de 2026).
  // Las dos últimas bajo el rango. No cuentan las que van según lo pedido: con el peso recién bajado entre una y otra (ya se
  // corrigió), o en una semana de subir cargas, donde menos repeticiones con el mismo peso es el plan.
  const segunFase = (e, s) => reservaDe(s) != null && reservaDe(s) >= (e.rir ?? 0) && quedoPesado(e, s.reps, reservaDe(s))
    && queCede({ fase, compuesto: porId.get(e.ejercicio_id)?.tipo === 'compuesto' }, e, s.reps, reservaDe(s)) === 'reps';
  const bajoRango = (e, ult) => ult.length === 2 && ult.every(s => Number(s.reps) < (e.reps_min || 0))
    && !(Number(ult[1].kg) > 0 && Number(ult[1].kg) < Number(ult[0].kg)) && !ult.every(s => segunFase(e, s));
  const flojo = e => {
    const ult = hechasDe(e).slice(-2);
    return ult.length === 2 && (bajoRango(e, ult) || ult.every(s => e.rir >= 1 && reservaDe(s) != null && reservaDe(s) <= 0));
  };
  const flojos = ejs.filter(e => cuenta(porId.get(e.ejercicio_id)) && (e.unidad || 'reps') === 'reps' && flojo(e)).length;

  ejs.forEach((e, k) => {
    const ej = porId.get(e.ejercicio_id);
    if (!cuenta(ej) || (e.unidad || 'reps') !== 'reps') return;
    const h = hechasDe(e), quedan = faltan(e), nombre = ej.nombre, inc = incrementoDe(ej) || 2.5;
    const base = { ejercicio_id: e.ejercicio_id, nombre };
    // El peso de la tabla para la serie que sigue. Las notas parten de lo recién levantado (o del último ajuste), no del
    // peso con que partió el plan, y nunca van en contra de lo que ya aconsejó la última serie.
    const sigue = proximo?.(e.ejercicio_id) || null, consejo = h.length ? sigue?.consejo || null : null;
    const tabla = Number(sigue?.kg) || null, levantado = Number(h.at(-1)?.kg) || null;
    const desdeKg = sigue ? (sigue.deAjuste ? tabla : levantado ?? tabla) : Number(e.carga_kg) || null;

    // La nota dice que se hace otro ejercicio ("Va a ser incline level row"): se cambia, y lo ya anotado pasa con él,
    // porque se hizo en ese otro (Francisco, 1 de diciembre de 2026). Va antes que todo lo demás de la nota.
    const otro = notas[e.ejercicio_id] && cambioPorNota ? cambioPorNota(e.ejercicio_id, notas[e.ejercicio_id]) : null;
    if (otro && !ejs.some(x => x.ejercicio_id === otro.id)) {
      const anotadas = filas(e).filter(s => s?.hecho).length;
      return poner({ ...base, id: `nota-cambio:${e.ejercicio_id}:${otro.id}:${firma(notas[e.ejercicio_id])}`, tipo: 'reemplazar', a: otro.id, mover: true,
        accion: `cambiarlo por ${otro.nombre}${anotadas ? ` y pasar ahí ${anotadas === 1 ? 'la serie anotada' : `las ${anotadas} series anotadas`}` : ''}`,
        hecho: `Lo cambié por ${otro.nombre}${anotadas ? `, con ${anotadas === 1 ? 'la serie anotada' : `las ${anotadas} series anotadas`}` : ''}`,
        motivo: `tu nota dice «${String(notas[e.ejercicio_id]).trim().slice(0, 60)}»` });
    }
    // Notas: lo que la persona escribió de este ejercicio cambia lo que queda de él.
    const nota = leerNota(notas[e.ejercicio_id]);
    if (nota) {
      const id = `nota-${nota}:${e.ejercicio_id}:${firma(notas[e.ejercicio_id])}`;
      if (nota === 'ocupada' && !h.length && alternativa) {
        const otro = alternativa(e.ejercicio_id, new Set(ejs.map(x => x.ejercicio_id)));
        if (otro) return poner({ ...base, id, tipo: 'reemplazar', a: otro.id, accion: `cambiarlo por ${otro.nombre}`, hecho: `Lo cambié por ${otro.nombre}`, motivo: 'anotaste que la máquina está ocupada' });
      }
      if (nota === 'dolor_fuerte' && quedan) return poner({ ...base, id, tipo: 'quitar_series', series: h.length, accion: quedan === 1 ? 'quitar la serie que queda' : `quitar las ${quedan} que quedan`, hecho: quedan === 1 ? 'Quité la serie que quedaba' : `Quité las ${quedan} que quedaban`, motivo: 'anotaste que duele bastante; si sigue, cuéntaselo al coach' });
      // El peso al que va, no "un escalón": así se lee sin hacer la cuenta (28 de octubre de 2026).
      if ((nota === 'molestia' || nota === 'pesado') && quedan && desdeKg) {
        const f = nota === 'molestia' ? 0.9 : 0.95, nuevo = Math.min(bajarA(desdeKg, f, inc), tabla ?? Infinity);
        return poner({ ...base, id, tipo: 'ajustar', carga_kg: nuevo, rir: Math.min(4, (e.rir ?? 2) + (nota === 'molestia' ? 1 : 0)),
          accion: `bajar a ${kgTexto(nuevo)} lo que queda`, hecho: `Bajé a ${kgTexto(nuevo)} lo que queda`, motivo: nota === 'molestia' ? 'anotaste una molestia: más liviano y con una de reserva más' : 'anotaste que te está costando' });
      }
      if (nota === 'facil' && quedan && desdeKg) {
        const nuevo = Math.max(desdeKg + inc, tabla ?? 0);
        return poner({ ...base, id, tipo: 'ajustar', carga_kg: nuevo, accion: `subir a ${kgTexto(nuevo)} lo que queda`, hecho: `Subí a ${kgTexto(nuevo)} lo que queda`, motivo: 'anotaste que está fácil' });
      }
    }

    // Las dos últimas series bajo el rango o al fallo pidiendo reserva: lo que queda ya no suma.
    const ult = h.slice(-2);
    const bajo = bajoRango(e, ult);
    const alFallo = ult.length === 2 && ult.every(s => e.rir >= 1 && reservaDe(s) != null && reservaDe(s) <= 0);
    // Bajo el rango pero sin llegar al fallo, y con dos o más series por hacer: el peso quedó alto. Se baja cerca de
    // un 10% y se sigue, en vez de perder las series que quedan (revisión del 11 de noviembre de 2026).
    // Con el esfuerzo anotado ya lo dijo el consejo de la última serie, y su peso está en la tabla: no hay otro que poner.
    if (quedan >= 2 && bajo && !alFallo && consejo && reservaDe(h.at(-1)) != null) return;
    if (quedan >= 2 && bajo && !alFallo && e.carga_kg && bajarA(Number(e.carga_kg), 0.9, inc) < Number(e.carga_kg)) {
      const nuevo = bajarA(Number(e.carga_kg), 0.9, inc);
      return poner({ ...base, id: `bajar-peso:${e.ejercicio_id}`, tipo: 'ajustar', carga_kg: nuevo, accion: `bajar a ${kgTexto(nuevo)} lo que queda`, hecho: `Bajé a ${kgTexto(nuevo)} lo que queda`,
        motivo: `las dos últimas quedaron bajo ${e.reps_min} sin llegar al fallo: con menos peso entras al rango` });
    }
    if (quedan && (bajo || alFallo)) {
      return poner({ ...base, id: `quitar-series:${e.ejercicio_id}`, tipo: 'quitar_series', series: h.length,
        accion: quedan === 1 ? 'quitar la serie que queda' : `quitar las ${quedan} que quedan`, hecho: quedan === 1 ? 'Quité la serie que quedaba' : `Quité las ${quedan} que quedaban`,
        motivo: `las dos últimas ${bajo ? `quedaron bajo ${e.reps_min}` : 'llegaron al fallo'} y ya tienes el estímulo` });
    }
    // Un opcional que no empieza, en un día de rendimiento bajo: sale.
    if (!h.length && k > 0 && (e.prioridad ?? 3) >= 4 && flojos >= 2) {
      return poner({ ...base, id: `quitar-opcional:${e.ejercicio_id}`, tipo: 'quitar_ejercicio', accion: 'sacarlo por hoy', hecho: 'Lo saqué por hoy',
        motivo: `es opcional y hoy vienes con menos rendimiento: ${flojos} ejercicios quedaron bajo lo pedido` });
    }
    // Un ejercicio que no empieza y cuyos músculos ya pasaron el tope por sesión: sale; si van cerca, queda en 2.
    if (!h.length && k > 0 && lleno(ej, conFoco(ej) ? SERIES_SESION.tope : SERIES_SESION.aviso)) {
      return poner({ ...base, id: `quitar-ejercicio:${e.ejercicio_id}`, tipo: 'quitar_ejercicio', accion: 'sacarlo por hoy', hecho: 'Lo saqué por hoy',
        motivo: `${ej.musculos_primarios.length > 1 ? 'esos músculos ya llevan' : 'ese músculo ya lleva'} ${minimoHechas(ej)} series hoy y más rinden poco` });
    }
    if (!h.length && k > 0 && !conFoco(ej) && lleno(ej, MUCHO - 2) && e.series > 2) {
      return poner({ ...base, id: `menos-series:${e.ejercicio_id}`, tipo: 'quitar_series', series: 2, accion: `dejarlo en 2 series en vez de ${e.series}`, hecho: `Lo dejé en 2 series en vez de ${e.series}`,
        motivo: `llegas con ${minimoHechas(ej)} series del mismo músculo` });
    }
    // Con más de 10 series del músculo hoy, lo que queda va con una repetición más de reserva.
    if (quedan && e.rir != null && e.rir < 3 && lleno(ej, MUCHO)) {
      return poner({ ...base, id: `reserva:${e.ejercicio_id}`, tipo: 'ajustar', rir: e.rir + 1, accion: `dejar ${e.rir + 1} de reserva en vez de ${e.rir}`, hecho: `Ahora deja ${e.rir + 1} de reserva en vez de ${e.rir}`,
        motivo: `esos músculos ya llevan más de ${MUCHO} series hoy` });
    }
    // Todas las series fáciles y espacio en el músculo: una serie más, un escalón más arriba. Se avisa antes de la
    // última serie, no después: con el ejercicio terminado la persona ya se fue de la máquina y el aviso llegaba tarde
    // (Francisco, 1 de diciembre de 2026: "los ajustes en vivo deben ser rápidos y avisarlos antes"). Terminado sin
    // aviso previo (por ejemplo, con las series marcadas juntas), se propone igual.
    const faciles = h.length >= 1 && h.every(s => (reservaDe(s) != null && reservaDe(s) >= (e.rir ?? 2) + 1.5) || (Number(s.reps) > (e.reps_max || 99) && (reservaDe(s) ?? e.rir) >= (e.rir ?? 2)));
    const antesDeLaUltima = quedan === 1 && h.length >= 1;
    // El peso es el del consejo de la última serie. Si ese consejo no es subir (técnica primero, descarga), tampoco se
    // agrega una serie "porque te sobró".
    if (((!quedan && h.length >= 2) || antesDeLaUltima) && faciles && !lleno(ej, MUCHO) && e.series < 6 && (!consejo || consejo.tipo === 'subir')) {
      const kg = Number(h.at(-1).kg), sube = consejo ? consejo.kg ?? null : kg > 0 ? kg + inc : null;
      const rango = sube ? rangoPedido(consejo) : null, para = rango ? ` para ${rango} repeticiones` : '';
      const sobro = h.length === 1 ? 'la primera serie' : `las ${h.length} series`;
      if (antesDeLaUltima) {
        poner({ ...base, id: `agregar-serie:${e.ejercicio_id}`, tipo: 'agregar_serie', carga_kg: sube, antes_de_la_ultima: true,
          accion: `agregar una serie más${sube ? ` y hacer lo que queda con ${kgTexto(sube)}${para}` : ''}`, hecho: `Agregué una serie más${sube ? ` y subí a ${kgTexto(sube)} lo que queda` : ''}`,
          motivo: `te sobró en ${sobro}: quedan 2 series, no te vayas de la máquina` });
      } else {
        poner({ ...base, id: `agregar-serie:${e.ejercicio_id}`, tipo: 'agregar_serie', carga_kg: sube,
          accion: `agregar una serie más${sube ? ` con ${kgTexto(sube)}${para}` : ''}`, hecho: `Agregué una serie más${sube ? ` con ${kgTexto(sube)}` : ''}`, motivo: `te sobró en ${sobro}` });
      }
    }
  });

  // Todo lo de pesas hecho, con tiempo de sobra y un músculo del día corto: un ejercicio más para él.
  const pendientes = ejs.filter(e => cuenta(porId.get(e.ejercicio_id)) && faltan(e) > 0);
  // El cardio y el core que faltan también ocupan tiempo: antes se ofrecía un ejercicio más "porque quedan 20
  // minutos" con 20 minutos de escaladora por hacer (Francisco, 11 de noviembre de 2026).
  const sobra = disponibles == null ? 20 : disponibles - (minutos ?? 0) - (Number(restoMin) || 0);
  if (!pendientes.length && candidato && sobra >= 12 && flojos < 2) {
    const delDia = [...new Set(ejs.flatMap(e => (cuenta(porId.get(e.ejercicio_id)) ? porId.get(e.ejercicio_id).musculos_primarios : [])))];
    const m = [...prioridad, ...delDia].find(x => delDia.includes(x) && (hechas[x] || 0) < MUCHO - 2);
    const ej = m ? candidato(m, new Set(ejs.map(e => e.ejercicio_id))) : null;
    if (ej) poner({ id: `agregar-ejercicio:${ej.id}`, tipo: 'agregar_ejercicio', ejercicio_id: ej.id, nombre: ej.nombre, accion: `agregar ${ej.nombre}, 3 series`, hecho: `Agregué ${ej.nombre}, 3 series`,
      motivo: `te ${disponibles == null ? 'queda tiempo' : `quedan unos ${Math.round(sobra)} minutos`} y ${m} lleva ${hechas[m] || 0} series hoy` });
  }
  return { propuestas, hechas };
}

/**
 * Aplica un cambio al día. Nunca saca lo hecho: quitar series deja al menos las ya hechas y un ejercicio empezado no
 * sale ni se reemplaza.
 * @param nuevoEjercicio (ejercicio_id, orden, como) => prescripción para agregar o reemplazar (la arma la app)
 * @returns {{ejercicios, antes, ahora}} antes y ahora: cómo estaba y cómo quedó el ejercicio, en palabras
 */
export function aplicarViva(ejercicios, p, registro = {}, nuevoEjercicio = null) {
  const lista = ejercicios.map(e => ({ ...e }));
  const hechas = id => (registro[id] || []).filter(s => s?.hecho && deTrabajo(s)).length;
  const i = lista.findIndex(e => e.ejercicio_id === p.ejercicio_id);
  const antes = i < 0 ? 'no estaba' : p.tipo === 'reemplazar' ? `${p.nombre}: ${describir(lista[i])}` : describir(lista[i]);
  let ahora = antes;
  if (p.tipo === 'quitar_series' && i >= 0) { lista[i].series = Math.max(hechas(lista[i].ejercicio_id), Math.min(lista[i].series, p.series)); ahora = describir(lista[i]); }
  else if (p.tipo === 'quitar_ejercicio' && i >= 0 && !hechas(lista[i].ejercicio_id)) { lista.splice(i, 1); ahora = 'fuera por hoy'; }
  else if (p.tipo === 'juntar' && i >= 0) {
    const j = lista.findIndex(e => e.ejercicio_id === p.sobra);
    if (j >= 0 && !hechas(p.sobra)) {
      lista[i].series = Math.max(hechas(lista[i].ejercicio_id), p.series);
      lista.splice(j, 1);
      ahora = describir(lista[j < i ? i - 1 : i]);
    }
  }
  else if (p.tipo === 'agregar_serie' && i >= 0) { lista[i].series += 1; if (p.carga_kg) lista[i].carga_kg = p.carga_kg; ahora = describir(lista[i]); }
  else if (p.tipo === 'ajustar' && i >= 0) { if (p.carga_kg != null) lista[i].carga_kg = p.carga_kg; if (p.rir != null) lista[i].rir = p.rir; ahora = describir(lista[i]); }
  // Con la nota que dice que se hace otro (p.mover), las series anotadas pasan al nuevo: la app las mueve en el registro.
  else if (p.tipo === 'reemplazar' && i >= 0 && (p.mover || !hechas(lista[i].ejercicio_id)) && nuevoEjercicio && !lista.some(e => e.ejercicio_id === p.a)) {
    lista[i] = nuevoEjercicio(p.a, i, lista[i]);
    ahora = `${lista[i].nombre}: ${describir(lista[i])}`;
  }
  else if (p.tipo === 'agregar_ejercicio' && i < 0 && nuevoEjercicio) { lista.push(nuevoEjercicio(p.ejercicio_id, lista.length)); ahora = describir(lista.at(-1)); }
  return { ejercicios: lista.map((e, k) => ({ ...e, orden: k })), antes, ahora };
}
