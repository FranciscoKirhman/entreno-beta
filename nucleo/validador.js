// Revisa un plan antes de guardarlo, venga del motor de reglas, del coach Pro o de la IA de la persona.
// Si hay errores, el plan no se guarda: se reintenta o se usa el plan de reglas.
import { tieneEquipo, nivelAlcanza, articulacionesBloqueadas, cargaZonaBloqueada } from './catalogo.js';
import { incrementoPara, duracionSesion, volumenParaTopes, lugaresDe, topeMancuerna, conDosMancuernas, CARGA_MAXIMA_KG } from './motor-plan.js';
import { grupos } from './superseries.js';
import { conSemanasPrevias } from './semanas-plan.js';
import { seriesPorMusculo, SERIES_SESION } from './fatiga-sesion.js';
import { esLumbarAislado } from './reserva-minima.js';
import { repetidosDelDia } from './movimientos.js';

const CONTADOS = ['femoral', 'gluteo', 'cuadriceps', 'aductor_abductor', 'espalda', 'pecho', 'hombro', 'biceps', 'triceps'];

/**
 * @returns {{ok: boolean, errores: {fecha?, ejercicio?, codigo, mensaje}[], advertencias: object[]}}
 */
export function validarPlan(plan, { derivados: d, respuestas: r, indice, hoy, edicionPersona = false }) {
  plan = conSemanasPrevias(plan);
  const errores = [], advertencias = [];
  const err = (codigo, mensaje, extra = {}) => errores.push({ codigo, mensaje, ...extra });
  const adv = (codigo, mensaje, extra = {}) => advertencias.push({ codigo, mensaje, ...extra });

  // La app nunca bloquea lo que la persona quiere hacer (regla 12 de AGENTS.md, 15 de diciembre de 2026): la alerta médica
  // sin autorización es un aviso fuerte, no un veto. El plan ya parte conservador (más reserva, semanas suaves).
  if (d.alerta === 'bloqueo') adv('alerta_medica', 'Hay una alerta médica sin autorización: te pedimos que un médico te autorice a entrenar.', { fuerte: true });
  if (!Array.isArray(plan.dias) || !plan.dias.length) {
    err('sin_dias', 'El plan no tiene días.');
    return { ok: false, errores, advertencias };
  }

  const lugares = r.lugares?.length ? lugaresDe(r) : [{ nombre: 'Casa', equipamiento: [] }];
  const lugarDe = nombre => lugares.find(l => l.nombre === nombre) || lugares.find(l => l.principal) || lugares[0];
  const noPuedo = new Set(r.dias_no_puedo || []);
  // Quien empieza no llega al fallo: al menos 2 de reserva, o lo que pida una alerta médica.
  const rirMinimo = Math.max(d.rir_minimo, d.nivel === 'principiante' ? 2 : 0);
  // Margen de una semana a cada lado: mover o adelantar una sesión unos días es normal; meses fuera, no.
  const dia = (f, n) => new Date(Date.parse(f + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const desde = dia(plan.inicio, -7);
  const fin = dia(plan.inicio, plan.semanas * 7 + 7);

  for (const dia of plan.dias) {
    const donde = { fecha: dia.fecha };
    // Entrenar después de que el plan terminó es decisión de la persona (regla 12): en su edición, una fecha posterior es
    // un aviso para armar el bloque siguiente. Antes del inicio sigue siendo un error de datos.
    if (dia.fecha < desde) err('fecha_fuera', `${dia.fecha} está muy fuera del plan (${plan.inicio} a ${fin}).`, donde);
    else if (dia.fecha >= fin) (edicionPersona ? adv : err)('fecha_fuera', `${dia.fecha} está muy fuera del plan (${plan.inicio} a ${fin}).`, donde);
    if (noPuedo.has(new Date(dia.fecha + 'T12:00:00Z').getUTCDay())) adv('dia_no_disponible', `${dia.fecha} cae en un día que marcaste que no puedes.`, donde);
    const lugar = lugarDe(dia.lugar);
    const bloqueadas = articulacionesBloqueadas(r.lesiones || [], dia.fecha);
    const vistos = new Set();
    for (const e of dia.ejercicios || []) {
      const en = { ...donde, ejercicio: e.ejercicio_id };
      // Lo indicado por un profesional se respeta tal cual: no se revisa contra el catálogo ni el equipamiento.
      if (e.indicacion) continue;
      const ej = indice.porId.get(e.ejercicio_id);
      if (!ej) { err('ejercicio_desconocido', `"${e.ejercicio_id}" no está en el catálogo.`, en); continue; }
      // Lo que la persona edita se avisa, no se rechaza (regla 12): el equipo, el nivel, una zona con lesión o un
      // ejercicio repetido. Un plan que arma la app o la IA sigue con todas sus reglas.
      const regla = edicionPersona ? adv : err;
      if (vistos.has(ej.id)) regla('repetido', `${ej.nombre} aparece dos veces el mismo día.`, en);
      vistos.add(ej.id);
      if (!tieneEquipo(ej, lugar.equipamiento || [])) regla('sin_equipo', `${ej.nombre} necesita ${ej.equipamiento.join(', ')} y ${lugar.nombre || 'ese lugar'} no lo tiene.`, en);
      if (cargaZonaBloqueada(ej, bloqueadas)) regla('zona_lesionada', `${ej.nombre} carga ${ej.carga_articular.filter(a => bloqueadas.has(a)).join(', ')}, que está lesionado.`, { ...en, fuerte: true });
      if (!nivelAlcanza(d.nivel, ej.nivel_minimo)) regla('nivel', `${ej.nombre} es para nivel ${ej.nivel_minimo}.`, en);
      // 0 series o un número que no es entero rompe los datos; más de 10 es raro pero posible si la persona lo elige.
      if (!Number.isInteger(e.series) || e.series < 1) err('series', `${ej.nombre}: ${e.series} series no es válido (1 a 10).`, en);
      else if (e.series > 10) regla('series', `${ej.nombre}: ${e.series} series no es válido (1 a 10).`, en);
      const tope = e.unidad === 'seg' ? 180 : e.unidad === 'm' ? 400 : 30;
      if (!(e.reps_min >= 1 && e.reps_max >= e.reps_min && e.reps_max <= tope)) err('repeticiones', `${ej.nombre}: rango ${e.reps_min} a ${e.reps_max} no es válido.`, en);
      if (!(Number.isFinite(e.rir) && e.rir >= 0)) err('reserva', `${ej.nombre}: ${e.rir} repeticiones de reserva no es válido.`, en);
      else if (!(e.rir >= rirMinimo && e.rir <= 5)) regla('reserva', `${ej.nombre}: ${e.rir} repeticiones de reserva; el mínimo para ti es ${rirMinimo}.`, en);
      else if (esLumbarAislado(ej) && e.rir < 2) adv('reserva_lumbar', `${ej.nombre}: deja 2 repeticiones de reserva. La espalda baja no va al fallo.`, en);
      if (e.carga_kg != null) {
        const inc = incrementoPara(ej, lugar);
        if (!(e.carga_kg > 0 && e.carga_kg < CARGA_MAXIMA_KG)) err('carga', `${ej.nombre}: ${e.carga_kg} kg no es válido.`, en);
        // Solo donde el peso se arma con discos o mancuernas fijas: las máquinas y poleas tienen placas de otros pesos
        // (61 kg en un curl femoral es normal) y el aviso se repetía en cada propuesta.
        else if (inc && ['barra_rack', 'smith', 'mancuernas', 'kettlebells'].some(q => ej.equipamiento.includes(q)) && Math.abs(e.carga_kg / inc - Math.round(e.carga_kg / inc)) > 1e-6
          && !(ej.equipamiento.includes('barra_rack') && (e.carga_kg - 20) % inc === 0)) {
          adv('incremento', `${ej.nombre}: ${e.carga_kg} kg no se arma con los discos de ${lugar.nombre || 'tu gimnasio'} (sube de a ${inc} kg).`, en);
        }
        const max = topeMancuerna(ej, lugar), par = lugar.mancuernas === 'par' && conDosMancuernas(ej);
        // La nota con un peso muy distinto de la carga: el 6 de diciembre de 2026 el remo de una persona de la beta decía "En descarga:
        // 27,5 kg" con 5 kg de carga. Un plan nuevo no se guarda así; en uno que ya existía, es un aviso.
        const kgNota = [...new Set([...String(e.nota || '').matchAll(/(\d+(?:[.,]\d+)?)\s*kg/gi)].map(x => Number(x[1].replace(',', '.'))))];
        if (kgNota.length === 1 && kgNota[0] > 0 && Math.max(kgNota[0], e.carga_kg) / Math.min(kgNota[0], e.carga_kg) > 1.5) {
          (edicionPersona ? adv : err)('nota_carga', `${ej.nombre}: la nota dice ${String(kgNota[0]).replace('.', ',')} kg y la carga es ${String(e.carga_kg).replace('.', ',')} kg. Deja las dos iguales.`, en);
        }
        if (ej.equipamiento.includes('mancuernas') && max && e.carga_kg > max) regla('mancuerna_max', `${ej.nombre}: ${e.carga_kg} kg y ${par ? `el par más pesado suma ${max} kg` : `la mancuerna más pesada es de ${max} kg`}.`, en);
      }
    }
    // Superseries: una letra de la A a la H; si quedó suelta o separada, no se aplica (se avisa).
    const letras = (dia.ejercicios || []).map(e => e.superserie).filter(x => x != null);
    if (letras.some(l => !/^[A-H]$/.test(l))) err('superserie', `${dia.fecha}: superserie con una letra que no es de la A a la H.`, donde);
    else {
      const g = grupos(dia.ejercicios || []);
      if ((dia.ejercicios || []).some((e, i) => e.superserie && !g[i])) adv('superserie_suelta', `${dia.fecha}: una superserie quedó con un solo ejercicio o separada; se hace como serie normal.`, donde);
    }
    const minutos = duracionSesion(dia);
    // La semana 0 son los días que quedan del bloque anterior al armar el siguiente: ya cumplían el plan del que vienen
    // y no se rearman, así que acortar los minutos del bloque nuevo no los vuelve inválidos.
    // Los minutos son una estimación: pasarse un poco es un aviso, no un veto (Francisco, 21 de octubre de 2026). Bloquea
    // solo si se pasa más que el margen: un 20% del tiempo disponible, entre 5 y 15 minutos (90 min aguanta hasta 105).
    const margen = Math.min(15, Math.max(5, Math.round(d.duracion_min * 0.2)));
    if (dia.semana !== 0 && (minutos === null || minutos > d.duracion_min)) {
      const grave = minutos === null || minutos > d.duracion_min + margen;
      (edicionPersona || !grave ? adv : err)('duracion', `${dia.fecha}: la sesión dura unos ${minutos} minutos y tienes ${d.duracion_min}.`, { ...donde, valor: minutos });
    }
    // Series de un mismo músculo en una sesión (nucleo/fatiga-sesion.js): sobre 12 se avisa; sobre 16, un plan armado
    // por la app o la IA se rechaza (una edición de la persona solo avisa).
    if (dia.semana !== 0) {
      for (const [m, n] of Object.entries(seriesPorMusculo(dia.ejercicios || [], indice.porId))) {
        if (n <= SERIES_SESION.aviso) continue;
        const texto = `${dia.fecha}: ${n} series de ${m} en una sola sesión. Sobre ${SERIES_SESION.aviso}, cada serie extra rinde poco y cansa igual.`;
        (n > SERIES_SESION.tope && !edicionPersona ? err : adv)('series_sesion', texto, { ...donde, musculo: m, valor: n });
      }
      // Dos ejercicios del mismo movimiento el mismo día (nucleo/movimientos.js): es repetir el ejercicio. Se avisa; la
      // sesión en curso los junta (nucleo/sesion-viva.js) y la app no los vuelve a sumar.
      for (const { queda, sobra } of repetidosDelDia(dia.ejercicios || [])) {
        const n = id => indice.porId.get(id)?.nombre || id;
        adv('ejercicio_repetido', `${dia.fecha}: ${n(sobra.ejercicio_id)} es el mismo ejercicio que ${n(queda.ejercicio_id)}. Mejor uno solo con las series de los dos.`, { ...donde, ejercicio_id: sobra.ejercicio_id });
      }
      // Un básico casi al fallo temprano, con más trabajo del mismo músculo después, deja sin margen lo que sigue. La
      // semana 3 baja la reserva a propósito.
      const ejs = dia.ejercicios || [];
      ejs.forEach((e, k) => {
        const ej = indice.porId.get(e.ejercicio_id);
        if (dia.semana === 3 || !ej || ej.tipo !== 'compuesto' || !(e.rir <= 1)) return;
        const sigue = ejs.slice(k + 1).some(x => { const o = indice.porId.get(x.ejercicio_id); return o && o.tipo !== 'core' && o.musculos_primarios.some(m => ej.musculos_primarios.includes(m)); });
        if (sigue) adv('reserva_temprana', `${dia.fecha}: ${ej.nombre} con ${e.rir} de reserva y después viene más del mismo músculo. Conviene dejar 2 y acercarse al fallo al final.`, { ...donde, ejercicio: e.ejercicio_id });
      });
    }
  }

  // Volumen por músculo en una semana normal (la 1) y que la descarga baje. El hombro cuenta lo que lo trabaja como
  // principal, como en el motor (volumenParaTopes): el de cada press de pecho no recorta las laterales.
  const v = volumenParaTopes(plan.dias, indice.porId, 1);
  const [lo, hi] = d.series_rango;
  for (const m of CONTADOS) {
    const s = v[m] || 0;
    if (s > hi + 4) (edicionPersona ? adv : err)('volumen_alto', `${m}: ${s} series a la semana; tu tope es ${hi}.`, { musculo: m, valor: s });
    else if (s > 0 && s < lo / 2) adv('volumen_bajo', `${m}: solo ${s} series a la semana.`);
  }
  // La descarga se compara con la semana normal más grande, no con la 1: un plan rehecho a mitad de semana trae una
  // semana 1 de transición con menos días (la beta, 4 de noviembre de 2026: 68 series contra 110 de una semana normal,
  // y sumar 2 series de abdominales a cada sesión de la descarga quedaba vetado).
  if (plan.semana_descarga) {
    const total = sem => plan.dias.filter(x => x.semana === sem).reduce((a, x) => a + x.ejercicios.reduce((b, e) => b + e.series, 0), 0);
    const normales = [...new Set(plan.dias.map(x => x.semana))].filter(s => s !== plan.semana_descarga);
    if (normales.length && total(plan.semana_descarga) >= Math.max(...normales.map(total))) err('descarga', 'La semana de descarga no tiene menos series que una semana normal.');
  }
  return { ok: errores.length === 0, errores, advertencias };
}

const claveError = e => [e.codigo, e.fecha || '', e.ejercicio || '', e.musculo || ''].join('|');
/**
 * Revisa un cambio a un plan que ya existía: solo bloquean los errores que trae el cambio. Si el plan ya tenía uno
 * (por ejemplo, un ejercicio importado con menos reserva que tu mínimo), queda como advertencia. El tiempo y el volumen recomendados
 * son avisos para una edición elegida por la persona, nunca un veto.
 * @returns {{ok: boolean, errores: object[], advertencias: object[]}}
 */
export function validarCambio(antes, despues, ctx) {
  const va = validarPlan(antes, { ...ctx, edicionPersona: true });
  const previos = new Map(va.errores.map(e => [claveError(e), e.valor ?? 0]));
  const v = validarPlan(despues, { ...ctx, edicionPersona: true });
  // Una nota que contradice la carga y que trae el cambio (lo escribió la IA) sí bloquea; la que ya estaba, no.
  const notasPrevias = new Set(va.advertencias.filter(a => a.codigo === 'nota_carga').map(claveError));
  const notaNueva = v.advertencias.filter(a => a.codigo === 'nota_carga' && !notasPrevias.has(claveError(a)));
  v.advertencias = v.advertencias.filter(a => !notaNueva.includes(a));
  v.errores.push(...notaNueva);
  // Pasarse del tiempo disponible no bloquea un cambio que pide la persona (Francisco, 13 de octubre de 2026): la vista
  // previa ya dice cuánto dura la sesión, así que queda como advertencia.
  const esNuevo = e => (!previos.has(claveError(e)) || (e.valor ?? 0) > previos.get(claveError(e))) && e.codigo !== 'duracion';
  const errores = v.errores.filter(esNuevo);
  return { ok: errores.length === 0, errores, advertencias: [...v.advertencias, ...v.errores.filter(e => !esNuevo(e))] };
}

/**
 * Revisa el mismo plan con preferencias nuevas: solo bloquea lo que las preferencias empeoran. Lo que ya estaba fuera
 * de los límites por una edición de la persona (una sesión más larga, más series) no obliga a rearmar el plan.
 * @returns {{ok: boolean, errores: object[], advertencias: object[]}}
 */
export function validarPreferencias(plan, ctxAntes, ctxDespues) {
  const previos = new Map(validarPlan(plan, ctxAntes).errores.map(e => [claveError(e), e.valor ?? 0]));
  const v = validarPlan(plan, ctxDespues);
  const esNuevo = e => !previos.has(claveError(e)) || (e.valor ?? 0) > previos.get(claveError(e));
  const errores = v.errores.filter(esNuevo);
  return { ok: errores.length === 0, errores, advertencias: [...v.advertencias, ...v.errores.filter(e => !esNuevo(e))] };
}
