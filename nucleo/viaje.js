// Viaje (Francisco, 13 de diciembre de 2026): si hay con qué entrenar, la semana sigue y solo cambian los ejercicios que no
// se pueden hacer, por otros del mismo movimiento o, si no hay, del mismo músculo. Si no va a entrenar, el plan no cambia:
// al volver cuenta como pausa, según los días (nucleo/pausas.js). Nada cambia sin confirmar.
import { nombreDia, sumarDias } from './agenda.js';
import { alternativas } from './checkin.js';
import { articulacionesBloqueadas, cargaZonaBloqueada, esAsistido, nivelAlcanza, tieneEquipo } from './catalogo.js';
import { cargaSugerida, incrementoPara, juntarSuperseries, lugaresDe, registrosParaCarga } from './motor-plan.js';
import { conFatigaDe } from './fatiga-sesion.js';
import { reservaAlCambiar } from './reserva-minima.js';
import { mismoMovimiento } from './movimientos.js';

/** Con qué se puede contar en un viaje. `equipo` null: un gimnasio como el de siempre, nada que cambiar. */
export const LUGARES_VIAJE = {
  gimnasio: { nombre: 'Un gimnasio completo', equipo: null },
  mancuernas: { nombre: 'Mancuernas', detalle: 'Un hotel o una casa con mancuernas', equipo: ['mancuernas', 'banco', 'bandas'] },
  cuerpo: { nombre: 'Solo mi cuerpo', detalle: 'Sin equipo', equipo: [] },
};
export const MAX_DIAS_VIAJE = 60;
const diaCorto = f => `${nombreDia(f)} ${Number(f.slice(8))}`;

/** El cambio para nucleo/coach.js: accion { tipo: 'viaje', desde, hasta, con }. { plan, ir, semana, propone, hecho } o { error }. */
export function cambioViaje({ desde, hasta, con }, ctx) {
  const { plan, hoy, indice, respuestas = {}, derivados = {}, hechas = [] } = ctx, lugarViaje = LUGARES_VIAJE[con];
  if (con === 'nada') return { error: 'Bien, descansa: no cambié tu plan. Cuando vuelvas, te propongo cómo retomarlo según los días que pasaron.' };
  if (!lugarViaje) return { error: 'Elige con qué vas a entrenar.' };
  if (!/^\d{4}-\d\d-\d\d$/.test(desde || '') || !/^\d{4}-\d\d-\d\d$/.test(hasta || '') || hasta < desde) return { error: 'Revisa las fechas: la vuelta tiene que ser después de la ida.' };
  if (hasta < hoy) return { error: 'Ese viaje ya pasó.' };
  if (hasta > sumarDias(desde, MAX_DIAS_VIAJE)) return { error: `Puedo adaptar hasta ${MAX_DIAS_VIAJE} días de viaje.` };
  const nuevo = structuredClone(plan), lugares = lugaresDe(respuestas);
  const dias = nuevo.dias.filter(d => d.fecha >= desde && d.fecha <= hasta && d.fecha >= hoy && !hechas.includes(d.fecha) && d.ejercicios?.length);
  if (!dias.length) return { error: 'No tienes sesiones en esas fechas: no hay nada que cambiar.' };
  const cambios = new Map(), semana = [];
  for (const d of dias) {
    const lugar = lugares.find(l => l.nombre === d.lugar) || lugares.find(l => l.principal) || lugares[0] || { equipamiento: [] };
    // Lo que sirve en el viaje y también en su lugar de siempre, que es contra lo que se revisa el plan.
    const equipo = lugarViaje.equipo ? lugarViaje.equipo.filter(x => (lugar.equipamiento || []).includes(x)) : lugar.equipamiento || [];
    const bloqueadas = articulacionesBloqueadas(respuestas.lesiones || [], d.fecha), nivel = derivados.nivel || 'intermedio', prohibidos = new Set(respuestas.prohibidos || []);
    const quedan = [], nuevos = [], usados = new Set(d.ejercicios.map(e => e.ejercicio_id));
    let salen = 0;
    for (const e of d.ejercicios) {
      const ej = indice.porId.get(e.ejercicio_id);
      if (!ej || tieneEquipo(ej, equipo)) { quedan.push(e); continue; }
      const repetido = x => prohibidos.has(x.id) || usados.has(x.id) || [...usados].some(id => id !== ej.id && mismoMovimiento(id, x.id));
      const previa = cambios.get(ej.id);
      const otra = (previa && !repetido(previa) && tieneEquipo(previa, equipo) ? previa : null) || alternativas(ej.id, { indice, equipamiento: equipo, bloqueadas, nivel, excluir: [...usados, ...prohibidos] }).find(x => !repetido(x))
        || indice.ejercicios.filter(x => x.tipo === ej.tipo && !x.extra && !x.propio && x.musculos_primarios.some(m => ej.musculos_primarios.includes(m)) && tieneEquipo(x, equipo)
          && nivelAlcanza(nivel, x.nivel_minimo) && !cargaZonaBloqueada(x, bloqueadas) && !repetido(x)).sort((a, b) => a.preferencia - b.preferencia)[0];
      if (!otra) { salen++; continue; }
      const n = { ...e, ejercicio_id: otra.id, nombre: otra.nombre, carga_kg: null, rir: reservaAlCambiar(e.rir, otra) };
      n.carga_kg = cargaSugerida({ e: n, ej: otra, registros: registrosParaCarga(ctx.historial || [], otra.id, d.fecha), lugar });
      n.nota = n.carga_kg != null ? `Cambiado por tu viaje: el peso sale de tu historial con ${otra.nombre}.` : 'Cambiado por tu viaje. Elige un peso con la misma reserva.';
      usados.add(otra.id); cambios.set(ej.id, otra); nuevos.push(otra.id); quedan.push(n);
    }
    if (!quedan.length) return { error: `Con eso no encontré ejercicios para ${d.foco} del ${diaCorto(d.fecha)}. Si no vas a entrenar, elige esa opción y al volver retomas el plan.` };
    d.ejercicios = juntarSuperseries(quedan.map(e => (e.superserie && quedan.filter(y => y.superserie === e.superserie).length < 2 ? (({ superserie: _, ...r }) => r)(e) : e)));
    for (const id of nuevos) d.ejercicios = conFatigaDe(d.ejercicios, id, indice.porId, y => incrementoPara(y, lugar), esAsistido);
    d.ejercicios.forEach((e, i) => { e.orden = i; });
    semana.push({ fecha: d.fecha, foco: d.foco, cambio: [nuevos.length && `${nuevos.length} ${nuevos.length === 1 ? 'ejercicio cambia' : 'ejercicios cambian'}`, salen && `${salen} ${salen === 1 ? 'sale' : 'salen'}`].filter(Boolean).join(' y ') });
  }
  if (semana.every(x => !x.cambio)) return { error: 'Con eso puedes hacer tus sesiones tal como están: no hay nada que cambiar.' };
  const pares = [...cambios].slice(0, 4).map(([id, b]) => `${indice.porId.get(id).nombre} por ${b.nombre}`);
  return { plan: nuevo, ir: 'semana', semana,
    propone: `Del ${diaCorto(desde)} al ${diaCorto(hasta)} sigues tu semana y tu bloque, con lo que tienes a mano.${pares.length ? ` Cambiaría ${pares.join('; ')}${cambios.size > 4 ? ` y ${cambios.size - 4} más` : ''}.` : ''} Al volver, tus ejercicios son los de siempre.`,
    hecho: 'Listo: adapté tus sesiones del viaje. Al volver, sigues con tus ejercicios de siempre.' };
}
