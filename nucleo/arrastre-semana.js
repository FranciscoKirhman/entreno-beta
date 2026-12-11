// Semana arrastrable: en el calendario de Mover o faltar, mantener apretada una sesión por hacer y soltarla en otro día.
// Aquí solo se decide qué pasaría (mover a un día libre o intercambiar con la sesión que haya), con los mismos avisos
// que el botón Mover (dos del mismo grupo seguidas). La app lo muestra y pide el sí antes de cambiar el plan.
import { moverSesion, intercambiar, sesionDe, nombreDia, familia, chocan, sumarDias } from './agenda.js';

const corta = f => `${nombreDia(f)} ${Number(f.slice(8))}`;

/** Se puede levantar: una sesión del plan de hoy en adelante que no está hecha ni avisada como falta. */
export function sePuedeArrastrar(x, hoy) {
  return Boolean(x?.dia) && x.fecha >= hoy && !x.confirmado && ['naranjo', 'azul'].includes(x.color);
}

/**
 * Qué pasa al soltar la sesión del día `de` sobre el día `a`. No cambia nada: devuelve el plan como quedaría.
 * @param hechas fechas con sesión ya registrada (no se intercambia con una hecha)
 * @returns {{ok: true, plan, texto, avisos: string[], tipo: 'mover' | 'intercambiar'} | {ok: false, error}}
 */
export function soltarSesion(plan, de, a, { hoy, noPuedo = [], hechas = new Set() } = {}) {
  if (!de || !a || de === a) return { ok: false, error: '' };
  const origen = sesionDe(plan, de);
  if (!origen) return { ok: false, error: 'Ese día no tiene sesión para mover.' };
  if (a < hoy) return { ok: false, error: 'Ese día ya pasó: elige de hoy en adelante.' };
  if (hechas.has(a)) return { ok: false, error: 'Ese día ya tiene una sesión hecha.' };
  const destino = sesionDe(plan, a);
  const r = destino ? intercambiar(plan, de, a) : moverSesion(plan, de, a, { noPuedo });
  if (!r.ok) return { ok: false, error: r.error };
  const texto = destino
    ? `${origen.foco} pasa al ${corta(a)} y ${destino.foco} al ${corta(de)}.`
    : `${origen.foco} pasa del ${corta(de)} al ${corta(a)}.`;
  return { ok: true, plan: r.plan, texto, avisos: r.avisos || [], tipo: destino ? 'intercambiar' : 'mover' };
}

const conSesion = d => Boolean(d.ejercicios?.length || d.cardio);
const enLista = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);

/**
 * Ordenar las sesiones de una semana como los ejercicios de Hoy: en Mi plan, mantener apretada una sesión y soltarla en
 * otro lugar de la lista (Francisco, 9 de diciembre de 2026: "se debería poder mover los días al mantenerlo apretado
 * como se hace para los ejercicios"). Las fechas se quedan donde están y las sesiones se corren: la que queda en el
 * lugar k va a la fecha k. Soltar el Tirón A del sábado arriba de todo lo deja hoy y corre las demás. No cambia nada:
 * devuelve el plan como quedaría, con los mismos avisos que Mover (dos del mismo grupo seguidas; cortos, porque la lista
 * ya muestra los días).
 * @param fechas las fechas de la lista, en orden
 * @param orden  las mismas fechas, en el orden nuevo de sus sesiones
 * @param o.bloqueadas fechas cuya sesión no se mueve (empezada o hecha)
 * @returns {{ok: true, plan, texto, avisos: string[], movidas: {foco, de, a}[]} | {ok: false, error}}
 */
export function ordenarSesiones(plan, fechas, orden, { hoy, bloqueadas = new Set() } = {}) {
  const mismas = Array.isArray(fechas) && Array.isArray(orden) && fechas.length === orden.length && new Set(fechas).size === fechas.length
    && [...fechas].sort().join() === [...orden].sort().join();
  if (!mismas) return { ok: false, error: 'La lista cambió mientras la ordenabas: vuelve a intentarlo.' };
  const cambian = fechas.filter((f, i) => orden[i] !== f);
  if (!cambian.length) return { ok: false, error: '' };
  if (cambian.some(f => f < hoy)) return { ok: false, error: 'Ese día ya pasó: elige de hoy en adelante.' };
  if (cambian.some(f => bloqueadas.has(f))) return { ok: false, error: 'Una sesión empezada o hecha se queda en su día.' };
  const nuevo = structuredClone(plan);
  const porFecha = new Map(fechas.map(f => [f, nuevo.dias.find(d => d.fecha === f && conSesion(d))]));
  if ([...porFecha.values()].some(d => !d)) return { ok: false, error: 'Una de esas fechas ya no tiene sesión.' };
  const movidas = fechas.map((f, i) => ({ foco: porFecha.get(orden[i]).foco, de: orden[i], a: f })).filter(m => m.de !== m.a);
  fechas.forEach((f, i) => { porFecha.get(orden[i]).fecha = f; });
  nuevo.dias.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  // Dos del mismo grupo en días seguidos: un aviso por par, no uno desde cada lado.
  const pares = new Map();
  for (const m of movidas) {
    const d = nuevo.dias.find(x => x.fecha === m.a && conSesion(x));
    for (const v of [sumarDias(m.a, -1), sumarDias(m.a, 1)]) {
      const x = nuevo.dias.find(y => y.fecha === v && conSesion(y));
      if (!x || !chocan(familia(x.plantilla), familia(d.plantilla))) continue;
      const [p, q] = x.fecha < d.fecha ? [x, d] : [d, x];
      pares.set(p.fecha, `${p.foco} y ${q.foco} quedan seguidas.`);
    }
  }
  const texto = `${enLista(movidas.map((m, i) => `${m.foco}${i ? '' : ' pasa'} al ${corta(m.a)}`))}.`;
  return { ok: true, plan: nuevo, texto, avisos: [...pares.values()], movidas };
}
