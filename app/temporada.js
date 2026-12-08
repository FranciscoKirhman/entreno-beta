import { ritmoHoy } from './ritmo.js';
import { cambiosDelBorrador } from '../nucleo/resumen-ciclo.js';
import { NOMBRE_MUSCULO } from './musculos.js';
// La temporada (macrociclo, nucleo/ciclos.js) en la vista Semana: los bloques con su fase, en qué semana vas,
// la propuesta de adelantar la descarga cuando vienes cansado y armar el bloque siguiente al terminar.
import { E, guardar, R, D, C, esc, $, hoy, indice, fechaCorta, cambiarPlan, mostrarSemana, avisar, alGuardarPlanCuenta } from './comun.js';
import { derivar } from '../nucleo/derivar.js';
import { borradorCiclo, respuestasDelCiclo, aplicarBorrador, guardarEnBorrador } from '../nucleo/ciclo-siguiente.js';
import { macroDelPlan, semanaDe, propuestaDescarga, adelantarDescarga, aplicarFase } from '../nucleo/ciclos.js';
import { generarPlan } from '../nucleo/motor-plan.js';
import { progresoNivel } from '../nucleo/nivel.js';
import { validarPlan } from '../nucleo/validador.js';
import { seriesAnotadas } from '../nucleo/semanal.js';
import { sumarDias } from '../nucleo/agenda.js';
import { bloqueSiguienteDisponible, bloquePorEmpezar, conDiasQueQuedan, lunesDesde } from '../nucleo/bloque-siguiente.js';
import * as nube from './nube.js';
import { datoCambiado } from './datos-nube.js';
import { descargaHtml } from './estados-visuales.js';
import { imagenAsistente } from './cuestionario.js';

/** Macrociclo del plan vigente; se guarda cuando cambia (plan nuevo, bloque siguiente o bloque más corto). */
export function macroActual() {
  const m = macroDelPlan(E.plan, E.macro, { nivel: D().nivel });
  if (JSON.stringify(m) !== JSON.stringify(E.macro)) { E.macro = m; guardar(); }
  return m;
}

/** Días en que se entrenó: series marcadas en Entrenar y sesiones guardadas o importadas. Para el nivel (nucleo/nivel.js). */
export const fechasEntrenadas = () => [...new Set([
  ...Object.entries(E.registro || {}).filter(([, ejs]) => Object.values(ejs || {}).some(l => (l || []).some(x => x?.hecho))).map(([f]) => f),
  ...(E.sesiones || []).map(x => x.fecha).filter(Boolean),
])];

/** Historial para el motor: lo anotado en las últimas 8 semanas. */
export const historialReciente = () => seriesAnotadas(E.sesiones, E.registro, sumarDias(hoy(), -56), { maquinaActual: true });

const bienestarRegistros = () => Object.entries(E.bienestar || {}).filter(([, b]) => b?.puntaje != null).map(([fecha, b]) => ({ fecha, puntaje: b.puntaje }));
const claveNo = p => `${E.plan.inicio}|${p.actual}`;

/** Propuesta de adelantar la descarga, si corresponde y no se descartó esta semana. */
function propuesta() {
  const p = E.plan?.dias?.length ? propuestaDescarga(E.plan, hoy(), bienestarRegistros()) : null;
  return p && !E.descargaNo?.[claveNo(p)] ? p : null;
}

/** Aviso corto para Hoy. */
export function avisoDescargaCorto() {
  return propuesta() ? `<div class="aviso ojo estado-ilustrado aviso-descarga">
    ${imagenAsistente('descanso', 'estado-personaje')}
    <div class="estado-texto"><p>Vienes con poca energía: te propongo adelantar la descarga.</p><button type="button" class="enlace" data-ir-semana>Verlo</button></div>
  </div>` : '';
}

/** Tarjeta para confirmar la descarga adelantada (Semana). */
export function tarjetaDescarga() {
  const p = propuesta();
  if (!p) return '';
  return `<section class="tarjeta destacada" id="propuesta-descarga">${descargaHtml({ titulo: '¿Adelantamos la descarga?', texto: p.motivo })}
    <p class="pequeno">La semana ${p.semana} (desde el ${esc(fechaCorta(p.desde))}) pasa a ser de descarga: mismos ejercicios, la mitad de las series y más reserva. El bloque termina ahí, se quita la semana ${p.quita} y el bloque siguiente parte una semana antes.</p>
    <div class="fila-botones"><button type="button" class="boton" id="descarga-no">Ahora no</button><button type="button" class="boton primario" id="descarga-si">Adelantar la descarga</button></div></section>`;
}

/** Tarjeta de la temporada: bloques, semana actual y, al terminar, el bloque siguiente. */
export function tarjetaTemporada() {
  const m = macroActual();
  if (!m) return '';
  const p = E.plan, f = hoy();
  const s = semanaDe(p, f);
  const ultimo = p.dias.map(d => d.fecha).sort().at(-1);
  const actual = m.bloques.find(b => b.n === m.actual);
  const sig = m.bloques.find(b => b.n === m.actual + 1);
  const celdas = b => Array.from({ length: b.semanas }, (_, i) => {
    const w = i + 1;
    const estado = b.n < m.actual || (b.n === m.actual && (s ? w < s : f > ultimo)) ? 'pasada' : b.n === m.actual && w === s ? 'hoy' : '';
    return `<i class="${[estado, w === b.semana_descarga ? 'descarga' : ''].filter(Boolean).join(' ')}"></i>`;
  }).join('');
  const donde = !s && f < p.inicio ? `Tu plan parte el ${fechaCorta(p.inicio)}.`
    : !s ? 'Terminaste este bloque.'
      : s === p.semana_descarga ? `Vas en la semana ${s} de ${p.semanas}: es la descarga.`
        : `Vas en la semana ${s} de ${p.semanas}; la descarga es la semana ${p.semana_descarga}, desde el ${fechaCorta(sumarDias(p.inicio, (p.semana_descarga - 1) * 7))}.`;
  // El bloque siguiente se arma desde la última semana del actual: así el mes que viene queda planificado antes.
  const disp = bloqueSiguienteDisponible(p, f), listo = Boolean(disp);
  const parte = disp ? lunesDesde(disp.desde) : null;
  return `<section class="tarjeta" id="temporada">
    ${s === p.semana_descarga ? descargaHtml({ texto: 'Menos series y más reserva para recuperar energía antes del siguiente bloque.' }) : '<h3>Tu temporada</h3>'}
    <div class="macro" role="img" aria-label="Bloque ${m.actual} de ${m.bloques.length}${s ? `, semana ${s} de ${p.semanas}` : ''}">
      ${m.bloques.map(b => `<div class="bloque${b.n === m.actual ? ' actual' : ''}" style="flex:${b.semanas}"><div class="celdas">${celdas(b)}</div><span>${esc(b.nombre)}</span></div>`).join('')}
    </div>
    <p class="pequeno"><strong>Bloque ${m.actual} de ${m.bloques.length} · ${esc(actual.nombre)}.</strong> ${esc(actual.enfoque)} ${esc(donde)}</p>
    <details class="extra"><summary>Qué viene y por qué</summary>
      <ol class="pequeno bloques">${m.bloques.map(b => `<li${b.n === m.actual ? ' class="actual"' : ''}><strong>${esc(b.nombre)}</strong>, ${esc(fechaCorta(b.inicio))} al ${esc(fechaCorta(b.fin))} (${b.semanas} semanas). ${esc(b.enfoque)}</li>`).join('')}</ol>
      <p class="pequeno suave">Cada bloque termina con una semana de descarga (las marcas con borde). Si vienes cansado, la app te propone adelantarla.</p>
    </details>
    ${listo ? `<p class="pequeno">${sig ? `Sigue el bloque ${sig.n}, ${esc(sig.nombre.toLowerCase())}.` : 'Terminaste la temporada: puedes empezar otra.'} Parte el ${esc(fechaCorta(parte))} con los pesos que anotaste${disp.quedan ? '; lo que te queda de este bloque no cambia' : ''}.</p>
      <div class="fila-botones"><button type="button" class="boton primario" id="bloque-siguiente">${sig ? `Armar el bloque ${sig.n}` : 'Empezar una temporada nueva'}</button></div>`
      : bloquePorEmpezar(p, f) ? '<div class="fila-botones"><button type="button" class="boton" id="bloque-siguiente">Elegirlo de nuevo</button></div>'
      : sig && s === p.semana_descarga ? `<p class="pequeno suave">En la última semana del bloque (desde el ${esc(fechaCorta(sumarDias(ultimo, -6)))}) armas el bloque ${sig.n}.</p>` : ''}
  </section>`;
}

/** El lunes en que parte un plan armado desde ese día (como nucleo/motor-plan.js). */
export { lunesDesde };

/** El bloque ya se eligió en la historia (o la persona dijo que así está bien): Entrenar no lo vuelve a preguntar. */
export function bloqueElegido() {
  (E.ajustesSesion ||= {}).bloqueElegido = E.plan?.inicio;
  datoCambiado('ajustes_sesion');
}

/** Aviso para Entrenar: en la última semana del bloque, armar el siguiente; antes de que parta uno que no se eligió en
 *  la historia (lo armó el chat, o la app antes de que existiera), elegirlo. Quien recién llega no lo ve. */
export function avisoBloqueSiguiente() {
  const disp = E.plan?.dias?.length ? bloqueSiguienteDisponible(E.plan, hoy()) : null;
  if (!disp) {
    if (!bloquePorEmpezar(E.plan, hoy()) || E.ajustesSesion?.bloqueElegido === E.plan.inicio || !fechasEntrenadas().length) return '';
    const focos = [...new Set(E.plan.dias.filter(d => d.semana === 1).map(d => d.foco))].join(', ');
    return `<section class="tarjeta destacada aviso-bloque estado-ilustrado">${imagenAsistente('calendario', 'estado-personaje')}<div class="estado-texto"><h3>Elige tu próximo bloque</h3>
      <p class="pequeno">Parte el ${esc(fechaCorta(E.plan.inicio))}. Ahora tienes: ${esc(focos)}.</p>
      <div class="fila-botones"><button type="button" class="boton" data-bloque-asi>Así está bien</button><button type="button" class="boton primario" data-bloque-siguiente>Elegir</button></div></div></section>`;
  }
  const termino = disp.fin < hoy();
  return `<section class="tarjeta destacada aviso-bloque estado-ilustrado">${imagenAsistente('calendario', 'estado-personaje')}<div class="estado-texto"><h3>${termino ? 'Tu plan terminó' : `Tu plan termina el ${esc(fechaCorta(disp.fin))}`}</h3>
    <p class="pequeno">Te cuento qué viene, eliges lo tuyo y queda listo. Parte el ${esc(fechaCorta(lunesDesde(disp.desde)))}.</p>
    <div class="fila-botones"><button type="button" class="boton primario" data-bloque-siguiente>Armar mi próximo bloque</button></div></div></section>`;
}

/**
 * El bloque siguiente sin guardarlo (para la vista previa de Mi plan). Usa el perfil con el borrador del siguiente
 * ciclo encima (nucleo/ciclo-siguiente.js). `forzar`: armarlo aunque falte más de una semana para que termine el
 * actual; parte el lunes que viene y lo que queda del actual hasta ese día no cambia.
 * Si el bloque del plan todavía no parte, se arma ese mismo de nuevo (`rehacer`), en sus fechas.
 * @returns {{ plan, sig, nv, anteriores, respuestas, derivados, rehacer } | { bloqueado: true, mensaje } | null}
 */
export function planBloqueSiguiente({ forzar = false, cambios = null } = {}) {
  const porEmpezar = bloquePorEmpezar(E.plan, hoy()), rehacer = Boolean(porEmpezar);
  const disp = porEmpezar || bloqueSiguienteDisponible(E.plan, hoy()) || (forzar && E.plan?.dias?.length && !E.plan.libre && !E.plan.bloqueado ? { desde: hoy() } : null);
  if (!disp) return null;
  const m = macroDelPlan(E.plan, E.macro, { nivel: D().nivel });
  const sig = m?.bloques.find(b => b.n === m.actual + (rehacer ? 0 : 1));
  // El nivel sube entre bloques, con lo que se entrenó.
  const nv = progresoNivel({ respuestas: R(), fechas: fechasEntrenadas(), hoy: hoy() });
  const respuestas = { ...respuestasDelCiclo(R()), ...(cambios || {}), ...(nv.sube ? { nivel_ganado: nv.alcanzado } : {}) };
  const derivados = derivar(respuestas, C, hoy());
  const ctx = { derivados, respuestas, indice, hoy: disp.desde };
  // Si a la persona le gusta variar, el bloque nuevo cambia algunos ejercicios del que termina.
  // Al elegirlo de nuevo, "los de antes" son los que entrenó, no los del bloque que no alcanzó a empezar.
  const historial = historialReciente();
  const anteriores = new Set(rehacer ? historial.map(x => x.ejercicio_id) : (E.plan?.dias || []).flatMap(d => d.ejercicios.map(e => e.ejercicio_id)));
  const base = generarPlan({ ...ctx, ritmo: ritmoHoy(), historial, anteriores, previo: E.plan });
  if (base.bloqueado) return { bloqueado: true, mensaje: base.mensaje };
  let plan = sig ? aplicarFase(base, sig, { minutos: derivados.duracion_min, ritmo: ritmoHoy() }) : base;
  if (sig && !validarPlan(plan, ctx).ok) plan = { ...base, bloque: sig.n }; // si la fase no cabe en tus reglas, el plan base
  // Lo que queda del bloque actual solo sale si cae en un día recién marcado en este cambio: si ya estaba marcado y la
  // sesión sigue ahí, es porque la persona entrena ese día (como en el chat, nucleo/agente-chat.js).
  plan = conDiasQueQuedan(E.plan, plan, hoy(), { respuestas, derivados, indice, noPuedoAntes: R().dias_no_puedo || [] });
  return { plan, sig, nv, anteriores, respuestas, derivados, rehacer };
}

/** Aplica exactamente la propuesta que se acaba de confirmar. `cambios`: lo elegido en la historia (app/armar-bloque.js). */
export async function armarBloqueSiguiente(r, cambios = {}) {
  if (E.chatPorTraer) { for (const fn of alGuardarPlanCuenta) fn({ bloqueado: 'Sincroniza los cambios del chat antes de modificar el plan.' }); return false; }
  const original = E;
  const { plan, sig, nv, anteriores, rehacer } = r;
  // Lo elegido para el siguiente ciclo pasa al perfil (y a la cuenta) junto con el bloque nuevo.
  const elegido = guardarEnBorrador(R(), cambios), tenia = Boolean(borradorCiclo(R()) || borradorCiclo(elegido));
  E.respuestas = aplicarBorrador(elegido, hoy());
  if (nv.sube) R().nivel_ganado = nv.alcanzado;
  mostrarSemana(1);
  const subio = nv.sube ? ` Subiste a nivel ${nv.alcanzado}: el plan sube un poco el volumen.` : '';
  const nuevos = new Set(plan.dias.flatMap(d => d.ejercicios.map(e => e.ejercicio_id)).filter(id => !anteriores.has(id))).size;
  const variedad = nuevos && ['variar', 'algunos'].includes(R().rotacion) ? ` Como te gusta variar, ${nuevos === 1 ? 'cambió 1 ejercicio' : `cambiaron ${nuevos} ejercicios`}.` : '';
  const fin = plan.dias.map(d => d.fecha).sort().at(-1);
  await cambiarPlan(plan, (sig ? `Bloque ${sig.n} armado: ${sig.nombre.toLowerCase()}. Parte el ${fechaCorta(plan.inicio)} y llega hasta el ${fechaCorta(fin)}, con los pesos que anotaste.` : `${rehacer ? 'Bloque armado' : 'Temporada nueva'}: parte el ${fechaCorta(plan.inicio)} y llega hasta el ${fechaCorta(fin)}.`) + subio + variedad, nube);
  if (E !== original || E.plan !== plan) return false;
  bloqueElegido();
  if (tenia && nube.conectado()) nube.guardarCuestionario(structuredClone(R())).catch(() => {});
  return true;
}


const CAMPO_CICLO = { musculos_prioridad: 'Músculos prioridad', dias_meta: 'Días por semana', duracion_min: 'Minutos por sesión', rotacion: 'Ejercicios' };
const valorCiclo = (campo, valor) => campo === 'musculos_prioridad' ? (valor || []).map(m => NOMBRE_MUSCULO[m] || m).join(', ') || 'Sin prioridad'
  : campo === 'rotacion' ? ({ mismos: 'Mantener', algunos: 'Rotar', variar: 'Variar' }[valor] || 'Rotar') : String(valor ?? 'Sin elegir');
const preferenciaEjercicio = valor => ({ favorito: 'Favorito', evitar: 'Evitado', sin_preferencia: 'Sin preferencia' }[valor]);

/** Resumen compartido por la edición del borrador y su confirmación. Quitar usa los guardados existentes. */
export function resumenCambiosCicloHtml(respuestas, { quitar = false } = {}) {
  const cambios = cambiosDelBorrador(respuestas);
  if (!cambios.length) return '<p class="pequeno suave">No tienes cambios pendientes en tus preferencias.</p>';
  return `<ul class="lista-simple ciclo-cambios">${cambios.map(c => {
    const nombre = c.id ? indice.porId.get(c.id)?.nombre || c.id : CAMPO_CICLO[c.campo];
    const valor = v => c.id ? preferenciaEjercicio(v) : valorCiclo(c.campo, v);
    return `<li><div><strong>${esc(nombre)}</strong> <span class="chip hoy">Cambia</span><p class="pequeno">Ahora: ${esc(valor(c.antes))}<br>Siguiente: ${esc(valor(c.despues))}</p></div>${quitar ? `<button type="button" class="enlace" ${c.id ? `data-ciclo-quitar-ejercicio="${esc(c.id)}"` : `data-ciclo-quitar-campo="${c.campo}"`} aria-label="Quitar el cambio de ${esc(nombre)}">Quitar</button>` : ''}</li>`;
  }).join('')}</ul>`;
}

/** Todo lo que cambia la propuesta del bloque: si cambió desde que se mostró, hay que mostrarla de nuevo. */
export const firmaCiclo = () => JSON.stringify([E.plan, R(), E.registro, E.sesiones, E.inicioSesion, E.descansosMedidos, E.macro, hoy()]);

/** Botones de las tarjetas. `volver` repinta la vista; `armar` abre la historia del bloque siguiente. */
export function enlazarTemporada(volver, armar = null) {
  $('descarga-no')?.addEventListener('click', () => {
    const p = propuestaDescarga(E.plan, hoy(), bienestarRegistros());
    if (p) E.descargaNo = { ...(E.descargaNo || {}), [claveNo(p)]: true };
    guardar(); volver();
  });
  $('descarga-si')?.addEventListener('click', async () => {
    const p = propuestaDescarga(E.plan, hoy(), bienestarRegistros());
    if (!p) return volver();
    await cambiarPlan(adelantarDescarga(E.plan, p.semana, undefined, indice.porId), `Descarga adelantada: la semana ${p.semana} es de descarga y el bloque termina el ${fechaCorta(sumarDias(p.desde, 6))}.`, nube);
    mostrarSemana(p.semana); guardar(); volver();
  });
  $('bloque-siguiente')?.addEventListener('click', ev => armar?.({ volver: ev.currentTarget, alConfirmar: volver }));
}
