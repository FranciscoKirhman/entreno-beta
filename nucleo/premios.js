// Premios del cardio, el calentamiento y el estiramiento: rachas, hitos y la meta de cardio de la semana. El cardio es
// lo que más cuesta motivarse a hacer, así que cada vez que se hace hay algo que celebrar (Francisco, 4 de diciembre de
// 2026: "mucho feedback, muchos premios, animaciones"). Aquí solo la cuenta; la celebración está en app/premios-ui.js.
//
// Una racha cuenta sesiones de entrenamiento seguidas (no días): descansar no la corta, saltarse el cardio en una
// sesión sí. La sesión de hoy, si aún no tiene cardio, no corta la racha: todavía se puede hacer.

import { cardioDeSerie } from './actividades-cardio.js';
import { nombrePrincipal } from './catalogo.js';

const ALTO_PISO_M = 3; // un piso de escaladora son unos 3 m de subida

// Hitos de lo acumulado. Las comparaciones son para que la cifra se sienta: 62 pisos es la Gran Torre Santiago; el
// Aconcagua mide 6.961 m y el Everest 8.849 m (a 3 m por piso, unos 2.320 y 2.950 pisos).
const HITOS = {
  minutos: [
    [60, 'Tu primera hora de cardio'], [300, '5 horas de cardio en total'], [600, '10 horas de cardio en total'],
    [1200, '20 horas de cardio en total'], [3000, '50 horas de cardio en total'], [6000, '100 horas de cardio en total'],
  ],
  pisos: [
    [62, '62 pisos: subiste la Gran Torre Santiago entera'], [250, '250 pisos subidos'], [500, '500 pisos subidos'],
    [1000, '1.000 pisos: unos 3 km hacia arriba'], [2320, '2.320 pisos: la altura del Aconcagua'],
    [2950, '2.950 pisos: la altura del Everest'], [5000, '5.000 pisos subidos'], [10000, '10.000 pisos subidos'],
  ],
  km: [
    [5, 'Tus primeros 5 km'], [10, '10 km en total'], [21.1, 'Una media maratón en total'], [42.2, 'Una maratón en total'],
    [120, '120 km: como ir de Santiago a Valparaíso'], [500, '500 km en total'], [1000, '1.000 km en total'],
  ],
};
const RACHAS = [3, 5, 10, 20, 30, 50];
const VECES = [1, 5, 10, 25, 50, 100];
export const META_OMS = 150; // minutos de actividad aeróbica moderada a la semana que recomienda la OMS (2020)
const NOMBRE = { cardio: 'cardio', est: 'estiramiento', cal: 'calentamiento' };

/** El lunes de la semana de una fecha 'YYYY-MM-DD'. */
export function lunesDe(fecha) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * El cardio de cada sesión guardada: minutos, pisos y km (las series de ejercicios de tipo cardio).
 * @returns Map fecha → {seg, pisos, km}
 */
export function cardioPorSesion(sesiones = [], porId) {
  const out = new Map();
  for (const s of sesiones) {
    if (!s?.fecha) continue;
    const t = out.get(s.fecha) || { seg: 0, pisos: 0, km: 0 };
    for (const x of s.series || []) {
      // La bicicleta, el remo, el baile y las actividades propias se guardan por nombre: también suman a la semana
      // (hasta el 21 de diciembre de 2026 no contaban para la meta ni para la racha).
      const ej = porId?.get(x.ejercicio_id) || cardioDeSerie(x);
      if (ej?.tipo !== 'cardio' && !cardioDeSerie(x)) continue;
      const seg = Number(x.duracion_seg) || 0;
      if (seg <= 0 || seg > 4 * 3600) continue; // las marcas imposibles (importadas) no suman
      t.seg += seg;
      if (/escaladora/i.test(ej.id) || /escaladora/i.test(nombrePrincipal(ej))) t.pisos += Math.max(0, Number(x.reps) || 0);
      // Los hitos de km son de caminar y trotar: los km de la bicicleta los cumplirían en un día.
      if (x.ejercicio_id) t.km += Math.max(0, Number(x.distancia_m) || 0) / 1000;
    }
    out.set(s.fecha, t);
  }
  return out;
}

/** Sesiones seguidas, desde la más reciente, en que se cumple "hizo". Hoy sin hacer no corta (todavía puede). */
function racha(fechas, hizo, hoy, libre = () => false) {
  let n = 0;
  for (const f of [...fechas].sort().reverse()) {
    if (hizo(f)) n++;
    else if (f === hoy || libre(f)) continue;
    else break;
  }
  return n;
}

/** La racha más larga que ha tenido, con la misma regla. */
function mejorRacha(fechas, hizo, hoy, libre) {
  let n = 0, mejor = 0;
  for (const f of [...fechas].sort()) { if (hizo(f)) mejor = Math.max(mejor, ++n); else if (f !== hoy && !libre(f)) n = 0; }
  return mejor;
}

/**
 * El mes de calendario: los días con cardio y cuántos faltan para la meta, que son las sesiones con cardio por semana
 * llevadas al mes. La meta no baja si se falta un día; si ya no caben las que faltan, alcanza es false.
 * @param dias fechas con cardio
 */
export function mesDeCardio({ dias, porSemana = 3, hoy }) {
  const [a, m] = hoy.split('-').map(Number), largo = new Date(Date.UTC(a, m, 0)).getUTCDate(), dia = Number(hoy.slice(8));
  const hechos = [...dias].filter(f => f.slice(0, 7) === hoy.slice(0, 7) && f <= hoy).map(f => Number(f.slice(8))).sort((x, y) => x - y);
  const meta = Math.max(1, Math.round(porSemana * largo / 7)), falta = Math.max(0, meta - hechos.length);
  const quedan = largo - dia + (hechos.includes(dia) ? 0 : 1);
  return { hechos, meta, falta, alcanza: falta <= quedan, largo, dia, primero: (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7, mes: m - 1 };
}

const hitoAlcanzado = (lista, valor) => lista.filter(([n]) => valor >= n);
const proximo = (lista, valor) => lista.find(([n]) => valor < n) || null;

/**
 * Premios del cardio.
 * @param o.sesiones   sesiones guardadas ({fecha, series})
 * @param o.porId      catálogo
 * @param o.hoy        fecha de hoy
 * @param o.deHoy      el cardio de hoy aún sin guardar: {seg, pisos, km} o null
 * @param o.metaSemana minutos de cardio del plan esta semana (la meta que se puede cumplir); sin plan, 60
 * @param o.libre      (fecha) => true si esa semana ya estaba cumplida: sin cardio, no corta la racha
 * @param o.porSemana  sesiones con cardio por semana en el plan, para la meta del mes; sin plan, 3
 * @param o.medida     'pisos' | 'km' | null: lo que mide el cardio de hoy, para elegir el próximo hito
 */
export function premiosCardio({ sesiones = [], porId, hoy, deHoy = null, metaSemana = null, medida = null, porSemana = null, libre = () => false }) {
  const porSesion = cardioPorSesion(sesiones.filter(s => s.fecha !== hoy || !deHoy), porId);
  if (deHoy?.seg > 0) porSesion.set(hoy, { seg: deHoy.seg, pisos: deHoy.pisos || 0, km: deHoy.km || 0 });
  const fechas = new Set([...sesiones.map(s => s.fecha).filter(Boolean), ...(deHoy ? [hoy] : [])]);
  const hizo = f => (porSesion.get(f)?.seg || 0) >= 60;
  const total = { minutos: 0, pisos: 0, km: 0 };
  let semana = 0;
  const lunes = lunesDe(hoy);
  for (const [f, t] of porSesion) {
    total.minutos += t.seg / 60; total.pisos += t.pisos; total.km += t.km;
    if (f >= lunes && f <= hoy) semana += t.seg / 60;
  }
  const r = racha(fechas, hizo, hoy, libre);
  const hitos = [
    ...Object.entries(HITOS).flatMap(([tipo, lista]) => hitoAlcanzado(lista, total[tipo]).map(([n, texto]) => ({ id: `cardio:${tipo}:${n}`, texto }))),
    ...RACHAS.filter(n => r >= n).map(n => ({ id: `cardio:racha:${n}`, texto: `${n} sesiones seguidas con cardio` })),
    ...(semana >= META_OMS ? [{ id: `cardio:oms:${lunes}`, texto: `${META_OMS} minutos esta semana: lo que recomienda la OMS` }] : []),
  ];
  const meta = Math.max(10, Math.round(metaSemana || 60));
  if (semana >= meta) hitos.push({ id: `cardio:meta:${lunes}`, texto: 'Cumpliste tu meta de cardio de la semana' });
  // Lo que viene: el hito más cercano en proporción, para tener algo a la vista.
  const proximos = Object.entries(HITOS).map(([tipo, lista]) => ({ tipo, h: proximo(lista, total[tipo]) })).filter(x => x.h && (x.tipo !== 'pisos' || total.pisos > 0) && (x.tipo !== 'km' || total.km > 0))
    .map(x => ({ texto: x.h[1], falta: x.h[0] - total[x.tipo], parte: total[x.tipo] / x.h[0], tipo: x.tipo })).sort((a, b) => b.parte - a.parte);
  // Con un cardio de hoy, el hito que le corresponde (pisos en la escaladora, km caminando); si no hay, los minutos.
  const cerca = (medida && (proximos.find(x => x.tipo === medida) || proximos.find(x => x.tipo === 'minutos'))) || proximos[0] || null;
  const conCardio = [...porSesion.keys()].filter(hizo);
  const detalle = { hoyHecho: hizo(hoy), mejorRacha: mejorRacha(fechas, hizo, hoy, libre), desde: r ? conCardio.filter(f => f <= hoy).sort().at(-r) : null,
    proximaRacha: RACHAS.find(n => n > r) || null, mes: mesDeCardio({ dias: conCardio, porSemana: porSemana || 3, hoy }) };
  return { ...detalle, racha: r, semana: Math.round(semana), meta, oms: META_OMS, total: { minutos: Math.round(total.minutos), pisos: Math.round(total.pisos), km: Math.round(total.km * 10) / 10, metros: Math.round(total.pisos * ALTO_PISO_M) }, hitos, proximo: cerca };
}

/**
 * Premios del calentamiento o del estiramiento: en cuántas sesiones se hizo y la racha.
 * @param o.registros   {clave: [{f, r}]} de E.ajustesSesion.calEscaleras o estEscaleras (cada parte marcada por día)
 * @param o.fechas      fechas de las sesiones de entrenamiento (para la racha), hoy incluido si se entrena
 * @param o.hechoHoy    hoy se completó (aunque no haya registros de escalera, como los pasos sin nivel)
 */
export function premiosPasos({ tipo, registros = {}, fechas = [], hoy, hechoHoy = false }) {
  const dias = new Set(Object.values(registros).flatMap(l => (l || []).map(x => x.f)));
  if (hechoHoy) dias.add(hoy); else dias.delete(hoy);
  const todas = new Set([...fechas, ...(hechoHoy ? [hoy] : [])]);
  const r = racha(todas, f => dias.has(f), hoy);
  const veces = dias.size;
  const nombre = NOMBRE[tipo];
  const hitos = [
    ...VECES.filter(n => veces >= n).map(n => ({ id: `${tipo}:veces:${n}`, texto: n === 1 ? `Tu primer ${nombre}` : `${n} sesiones con ${nombre}` })),
    ...RACHAS.filter(n => r >= n).map(n => ({ id: `${tipo}:racha:${n}`, texto: `${n} sesiones seguidas con ${nombre}` })),
  ];
  const sigue = VECES.find(n => veces < n);
  return { racha: r, veces, hitos, proximo: sigue ? { texto: `${sigue} sesiones con ${nombre}`, falta: sigue - veces } : null };
}

/** Los hitos de "despues" que no estaban en "antes": lo que se celebra ahora. */
export const nuevosHitos = (antes, despues) => {
  const ya = new Set((antes?.hitos || []).map(h => h.id));
  return (despues?.hitos || []).filter(h => !ya.has(h.id));
};
