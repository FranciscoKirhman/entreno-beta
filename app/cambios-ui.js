// Cambios al plan desde Hoy y desde la ficha de un ejercicio, sin pasar por el chat: la misma lógica del entrenador
// (nucleo/coach.js), en hojas que suben desde abajo. Siempre se muestra cómo quedaría y se pregunta antes de cambiar.
// También "Ajustar hoy", que comparten Hoy y la hoja ＋ del Coach.
import { E, R, C, hoy, esc, fechaCorta, ctxNucleo, cambiarPlan, guardar, avisar, recordarReemplazo } from './comun.js';
import { sesionDe, sesionesParaHoy, nombreSimple, sumarDias, diaSemana } from '../nucleo/agenda.js';
import { abrirTiempo } from './tiempo-ui.js';
import { nombreAsistente } from './cuestionario.js';
import { srcArticulacion } from './articulaciones.js';
import { responder, aplicarOpcion, PREGUNTAS_CUIDADO, SIGUE_A_TU_PROFESIONAL } from '../nucleo/coach.js';
import { abrirHoja, pasoHoja } from './hoja.js';
import { cambiarConDeshacer, ofrecerDeshacer } from './deshacer-ui.js';
import { icono } from './iconos.js';
import { esAparte, cerrarAparte, planificadoDe } from '../nucleo/dia-aparte.js';
import { soltarSesion } from '../nucleo/arrastre-semana.js';
import { cambiarFirmeza } from '../nucleo/sesion-opcional.js';
import { srcMiniatura } from './imagenes.js';
import { textoSello, ultimasDelUsuario } from './sello-datos.js';
import * as nube from './nube.js';
import { indice } from './comun.js';
import { macroActual, historialReciente } from './temporada.js';
import { ritmoHoy } from './ritmo.js';
import { sesionesDelReparto, hoyConSesion } from '../nucleo/sesion-del-reparto.js';
import { ladoPrioritario, recuperable } from '../nucleo/semana-balance.js';
import { textoCambio, semanasCerradas } from '../nucleo/sesion-elegida.js';

const iconoDe = a => (a.tipo === 'confirmar' ? ['visto', 'confirmar'] : a.tipo === 'nada' ? ['cerrar', 'nada'] : ['flecha', '']);

/**
 * Sigue una respuesta del entrenador ({texto, opciones?, plan?}): con opciones, una hoja para elegir; al elegir, la
 * respuesta siguiente (otra hoja), hasta que se confirma un cambio (se guarda) o se elige no cambiar nada.
 * @param o.titulo    título de la primera hoja
 * @param o.alCambiar (r) => void después de guardar el plan nuevo (r.ir dice qué pantalla mirar)
 * @param o.volver    foco a devolver al cerrar
 */
export async function seguir(r, { titulo, alCambiar, volver = null }) {
  // La aceptación de los ejercicios de cuidado se guarda como la guarda el chat (app/coach-ui.js).
  if (r.consentimiento) {
    E.consentimientos[r.consentimiento] = true; guardar();
    if (nube.conectado()) nube.consentir(r.consentimiento).catch(() => {});
  }
  if (r.plan) {
    const aviso = await cambiarPlan(r.plan, r.texto, nube);
    if (E.plan === r.plan) recordarReemplazo(r.reemplazoFijo, nube);
    if (aviso) avisar(aviso);
    else if (r.deshacer && E.plan === r.plan) { E.mensaje = null; guardar(); }
    alCambiar?.(r);
    // Lo que se sacó por dolor se deshace ahí mismo, sin ir a buscarlo a Mi plan.
    if (!aviso && r.deshacer && E.plan === r.plan) ofrecerDeshacer(r.texto, { alCambiar: () => alCambiar?.(r) });
    return;
  }
  // Un dolor o una señal de alarma se leen completos en una hoja que solo cierra la persona: nunca como aviso que se va.
  const cuidado = r.cuidado || r.alarma || r.hoja;
  if (r.cuidado?.tipo === 'requiere_contexto' && r.dicho) return preguntarContexto(r, { titulo, alCambiar, volver });
  const lista = r.opciones || [];
  if (!lista.length && !cuidado) { avisar(r.texto); return; }
  const confirma = lista.some(o => o.accion?.tipo === 'confirmar');
  const ultimas = ultimasDelUsuario();
  const c = r.cuidado?.tipo === 'plan' ? r.cuidado : null; // los ejercicios de cuidado van en lista, no en un párrafo
  abrirHoja({
    titulo: r.titulo || (confirma ? '¿Lo cambio?' : r.alarma ? 'Para y busca ayuda' : titulo),
    nota: c ? [`Fase ${c.fase.nombre.toLowerCase()}. ${c.fase.regla}`, c.evaluar, r.nada, c.aviso].filter(Boolean).join(' ')
      : confirma && !r.titulo ? r.texto?.replace(/\s*¿Lo cambio\?$/, '') : r.texto, // el título ya lo pregunta
    notaEntera: Boolean(cuidado),
    cerrar: cuidado && !lista.length ? 'Cerrar' : 'Cancelar',
    // Cómo quedaría la semana, día por día, con lo que cambia.
    contenido: c ? `<ul class="cuidado-lista">${c.ejercicios.map(e => `<li><strong>${esc(e.nombre)}</strong><span>${esc(e.dosis)}</span><small>${esc(e.como)}</small></li>`).join('')}</ul>`
      : r.semana?.length ? `<ul class="semana-chat">${r.semana.map(d => `<li class="${d.libre ? 'libre' : d.cambio ? 'cambia' : ''}"><span class="num">${esc(fechaCorta(d.fecha))}</span><strong>${esc(d.foco)}</strong>${d.cambio ? `<small>${esc(d.cambio)}</small>` : ''}</li>`).join('')}</ul>` : '',
    volver,
    opciones: lista.map((o, i) => {
      const [ic, clase] = iconoDe(o.accion || {});
      // Al elegir con qué cambiar un ejercicio, se ve su dibujo o su máquina (también cuando elegirlo ya lo confirma).
      const cambio = o.accion?.tipo === 'confirmar' ? o.accion.accion : o.accion;
      const imagen = cambio?.tipo === 'reemplazar_hoy' ? srcMiniatura(cambio.a) : null;
      const sello = cambio?.tipo === 'reemplazar_hoy' ? textoSello(cambio.a, ultimas) : '';
      return { valor: String(i), ...(imagen ? { imagen } : { icono: icono(ic) }), clase, nombre: o.etiqueta, ...(sello ? { sello } : {}), ...(o.nota ? { detalle: o.nota } : {}) };
    }),
    alElegir: v => seguir(aplicarOpcion(lista[Number(v)].accion, ctxNucleo()), { titulo, alCambiar, volver }),
  });
}

/** Antes de los ejercicios de cuidado faltan dos datos. En las hojas no hay dónde escribir: se tocan, y con lo que la
 *  persona ya contó siguen las mismas reglas del entrenador. La opción de sacar lo que carga la zona queda a mano. */
function preguntarContexto(r, o) {
  const { titulo, volver } = o, sacar = r.opciones || [];
  const paso2 = desde => ({
    titulo: '¿Tienes algo de esto?', volver, notaEntera: true, atras: () => pasoHoja(paso1()),
    nota: 'Hormigueo, adormecimiento, chasquido, hinchazón rápida, fiebre, o que empezó con un golpe o una caída. O indicaciones de un médico o kinesiólogo para esa zona.',
    opciones: PREGUNTAS_CUIDADO.senales.map(([nombre], i) => ({ valor: String(i), icono: icono(i ? 'flecha' : 'visto'), nombre })),
    alElegir: v => {
      const detalle = PREGUNTAS_CUIDADO.senales[Number(v)][1];
      return seguir(detalle ? responder(`${r.dicho}, ${desde}, ${detalle}`, ctxNucleo())
        : { texto: SIGUE_A_TU_PROFESIONAL, opciones: sacar, cuidado: { tipo: 'indicacion' } }, o);
    },
  });
  const paso1 = () => ({
    titulo: '¿Desde cuándo te duele?', volver, notaEntera: true, cerrar: 'Cancelar',
    nota: ['Para darte ejercicios de cuidado necesito dos datos más.', r.nada].filter(Boolean).join(' '),
    opciones: [...PREGUNTAS_CUIDADO.desde.map(([nombre], i) => ({ valor: String(i), icono: icono('reloj'), nombre })),
      ...sacar.map((x, i) => ({ valor: `sacar${i}`, icono: icono('flecha'), nombre: x.etiqueta, grupo: 'sacar' }))],
    sigue: v => !v.startsWith('sacar'),
    alElegir: v => (v.startsWith('sacar') ? seguir(aplicarOpcion(sacar[Number(v.slice(5))].accion, ctxNucleo()), { ...o, titulo })
      : pasoHoja(paso2(PREGUNTAS_CUIDADO.desde[Number(v)][1]))),
  });
  abrirHoja(paso1());
}

/** Lo mismo que escribirle al entrenador, pero en hojas: "solo tengo 30 minutos", "dormí mal", "falté hoy". */
export const preguntar = (texto, o) => seguir(responder(texto, ctxNucleo()), o);
/** Una acción directa del entrenador (por ejemplo, {tipo: 'elegir_alternativa', fecha, ejercicio}). */
export const proponer = (accion, o) => seguir(aplicarOpcion(accion, ctxNucleo()), o);

const mayuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
const fechaEnPalabras = f => new Date(`${f}T12:00:00Z`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', timeZone: 'UTC' }).replace(',', '');
/** ¿Se puede ofrecer esta sesión que ya pasó? Solo una pierna de esta semana, si se priorizan piernas y no se cerró esa semana. */
export const sePuedeRecuperar = (d, f) => Boolean(d) && recuperable(d.plantilla, ladoPrioritario(R())) && d.fecha >= sumarDias(f, -((diaSemana(f) + 6) % 7)) && !semanasCerradas(E.plan, E.sobrecargaNo).includes(d.semana);
/** Las otras sesiones para hoy: las que vienen y, de esta semana, la pierna perdida de quien prioriza piernas. Nada que
 *  la persona haya marcado como "No voy a ir" ni de una semana a la que le dijo "Seguir igual" al coach. */
function otrasParaHoy() {
  const lado = ladoPrioritario(R()), saltadas = Object.entries(E.marcasPlan || {}).filter(([, v]) => v === 'saltada').map(([k]) => k);
  return sesionesParaHoy(E.plan, hoy(), { hechas: ctxNucleo().hechas || [], pendientes: true, saltadas, cerradas: semanasCerradas(E.plan, E.sobrecargaNo), recuperable: p => recuperable(p, lado) });
}
export const hayOtraSesionParaHoy = () => Boolean(E.plan?.dias?.length && otrasParaHoy().length);
// El último cambio hecho desde Entrenar, para ofrecer Deshacer ahí mismo mientras siga siendo el último del plan.
let cambioDeHoy = null;
export const ultimoCambioDeHoy = () => (cambioDeHoy && E.cambiosPlan?.[0]?.cuando === cambioDeHoy.cuando && cambioDeHoy.fecha === hoy() ? cambioDeHoy.texto : null);
/** Deja Deshacer para un cambio de hoy hecho en otra pantalla (la Sesión libre, app/sesion-libre-ui.js). */
export const marcarCambioDeHoy = (copia, texto) => { cambioDeHoy = { cuando: copia.cuando, fecha: hoy(), texto }; };
export async function deshacerCambioDeHoy(alCambiar) {
  const copia = E.cambiosPlan?.[0];
  if (!copia || copia.cuando !== cambioDeHoy?.cuando) return;
  cambioDeHoy = null;
  // Una sesión libre abierta se deshace entera, con lo suyo: el día queda como estaba (nucleo/dia-aparte.js).
  if (esAparte(sesionDe(E.plan, hoy())) && !esAparte(sesionDe(copia.plan, hoy()))) { cerrarAparte(E, hoy()); guardar(); return alCambiar?.(); }
  const aviso = await cambiarPlan(structuredClone(copia.plan), null, nube);
  if (aviso) avisar(aviso);
  alCambiar?.();
}

/**
 * Entrenar hoy otra sesión, o entrenar en un día sin sesión: las de los próximos días, cada una con lo que pasa con la de
 * hoy. Tocar una ya es el sí: la pantalla muestra de inmediato el entrenamiento nuevo, con Deshacer al lado. Los días
 * marcados como que casi nunca puede no se discuten: si la persona lo pide aquí, es que hoy sí puede.
 */
export function elegirSesionDeHoy({ volver = null, alCambiar, alVacia = null } = {}) {
  const f = hoy(), actual = sesionDe(E.plan, f), opciones = otrasParaHoy();
  const conSesion = actual?.ejercicios?.length;
  abrirHoja({
    titulo: '¿Qué entrenas hoy?',
    volver,
    opciones: [
      ...opciones.map((o, i) => ({ valor: String(i), imagen: o.ejercicios?.[0]?.ejercicio_id ? srcMiniatura(o.ejercicios[0].ejercicio_id) : null, icono: icono('pesa'), nombre: mayuscula(nombreSimple(o.foco)),
        detalle: o.tipo === 'recuperar' ? `Quedó pendiente del ${fechaEnPalabras(o.fecha)}${o.corridas?.length ? `. ${mayuscula(nombreSimple(o.corridas[0].foco))} pasa al ${fechaEnPalabras(o.corridas[0].a)}` : ''}`
          : conSesion ? `${mayuscula(nombreSimple(actual.foco))} pasa al ${fechaEnPalabras(o.fecha)}` : `Es la del ${fechaEnPalabras(o.fecha)}` })),
      ...(alVacia ? [{ valor: 'vacia', icono: icono('mas'), nombre: 'Sesión vacía', detalle: 'Eliges los ejercicios tú' }] : []),
    ],
    alElegir: async v => {
      if (v === 'vacia') return alVacia?.();
      const o = opciones[Number(v)];
      const r = aplicarOpcion({ tipo: 'confirmar', accion: o.accion }, ctxNucleo());
      if (!r.plan) { avisar(r.texto); return; }
      // El plan del teléfono cambia al tiro y la pantalla lo muestra sin esperar al servidor, que confirma después.
      const guardado = cambiarPlan(r.plan, r.texto, nube);
      if (E.plan === r.plan) {
        E.mensaje = null;
        cambioDeHoy = { cuando: E.cambiosPlan?.[0]?.cuando, fecha: f, texto: o.tipo === 'recuperar' ? `La trajiste del ${fechaEnPalabras(o.fecha)}${o.corridas?.length ? `; ${nombreSimple(o.corridas[0].foco)} pasó al ${fechaEnPalabras(o.corridas[0].a)}` : ''}.` : conSesion ? `${mayuscula(nombreSimple(actual.foco))} pasó al ${fechaEnPalabras(o.fecha)}.` : `Es la del ${fechaEnPalabras(o.fecha)}.` };
        alCambiar?.();
      }
      const aviso = await guardado;
      if (aviso) { avisar(aviso); alCambiar?.(); }
    },
  });
}

/**
 * La sesión de hoy la puso la persona (la movió, la cambió o la eligió) hoy mismo o en los últimos días: Entrenar no le
 * recomienda otra. Se lee de las copias que cambiarPlan deja para deshacer (las últimas tres). Una copia hecha con una
 * sesión libre abierta cuenta por lo que tocaba ese día: abrirla y cerrarla no es elegir otra sesión.
 */
export function puestaPorLaPersona(f) {
  const loQueTocaba = d => (esAparte(d) ? planificadoDe(d) : d), ahora_ = loQueTocaba(sesionDe(E.plan, f))?.foco;
  return Boolean(ahora_) && (E.cambiosPlan || []).some(c => c.mensaje !== 'Antes de rehacer el plan' && String(c.cuando || '') >= sumarDias(f, -3)
    && c.plan?.inicio === E.plan.inicio && loQueTocaba(sesionDe(c.plan, f))?.foco !== ahora_);
}

/**
 * Deja en el plan la opción marcada en Entrenar (nucleo/sesion-elegida.js), con Deshacer ahí mismo como al hacer hoy
 * otra sesión. El teléfono cambia al tiro; la cuenta confirma después y, si no la acepta, se avisa.
 * @returns true si el plan del teléfono quedó con esa sesión hoy
 */
export function ponerSesionElegida(opcion) {
  const f = hoy(), texto = textoCambio(opcion, f);
  const guardado = cambiarPlan(opcion.plan, `Hoy: ${opcion.foco}. ${texto}`, nube);
  guardado.then(aviso => { if (aviso) avisar(aviso); });
  if (E.plan !== opcion.plan) return false;
  E.mensaje = null;
  cambioDeHoy = { cuando: E.cambiosPlan?.[0]?.cuando, fecha: f, texto };
  return true;
}

/**
 * Hacer hoy una sesión de tu semana (11 de diciembre de 2026): las de tu reparto (por ejemplo Tren superior y tus días de
 * pierna), armadas con tu historial y la fase del bloque, aunque el plan haya salido en cuerpo completo o hoy sea una
 * sesión libre. Lo ya anotado hoy se queda y se suma lo que falta (nucleo/sesion-del-reparto.js). Tocar una es el sí;
 * queda Deshacer en Entrenar, como al hacer hoy otra sesión.
 */
export function elegirSesionDeMiSemana({ volver = null, alCambiar } = {}) {
  const f = hoy(), ctx = ctxNucleo(), m = macroActual(), bloque = m?.bloques.find(b => b.n === m.actual) || null;
  const dias = sesionesDelReparto({ derivados: ctx.derivados, respuestas: ctx.respuestas, indice, hoy: f, historial: historialReciente(), ritmo: ritmoHoy(), previo: E.plan, bloque });
  const actual = sesionDe(E.plan, f);
  const opciones = dias.filter(d => d.foco !== actual?.foco);
  if (!opciones.length) { avisar('No encontré otra sesión de tu semana para hoy. Puedes cambiar ejercicios desde la sesión.'); return; }
  abrirHoja({
    titulo: '¿Qué sesión de tu semana haces hoy?', volver,
    nota: 'Lo que ya anotaste hoy se queda y se suma lo que falta.',
    opciones: opciones.map((d, i) => ({ valor: String(i), imagen: d.ejercicios[0]?.ejercicio_id ? srcMiniatura(d.ejercicios[0].ejercicio_id) : null, icono: icono('pesa'),
      nombre: d.foco, detalle: `${d.ejercicios.length} ejercicios` })),
    alElegir: async v => {
      const d = opciones[Number(v)];
      const plan = hoyConSesion(E.plan, f, d, E, indice.porId);
      // cambiarPlan no guarda copia de un plan libre: sin la suya, Deshacer apuntaba a una copia más vieja y devolvía
      // otro plan (auditoría, 14 de diciembre de 2026). La copia se guarda aquí, y Deshacer solo aparece con copia nueva.
      if (E.plan?.libre) E.cambiosPlan = [{ cuando: new Date().toISOString(), mensaje: 'Antes de elegir la sesión de hoy', plan: structuredClone(E.plan) }, ...(E.cambiosPlan || [])].slice(0, 3);
      const copiaAntes = E.plan?.libre ? null : E.cambiosPlan?.[0];
      const guardado = cambiarPlan(plan, `Hoy: ${d.foco}, con lo que ya anotaste.`, nube);
      if (E.plan === plan) {
        E.mensaje = null;
        const copia = E.cambiosPlan?.[0];
        cambioDeHoy = copia && copia !== copiaAntes ? { cuando: copia.cuando, fecha: f, texto: `Hoy es ${d.foco}.` } : null;
        alCambiar?.();
      }
      const aviso = await guardado;
      if (aviso) { avisar(aviso); alCambiar?.(); }
    },
  });
}

/** Mover la sesión del día `de` al día `a` (o intercambiarlas). Sin avisos se mueve al tiro y abajo queda Deshacer (44,
 *  18 de diciembre de 2026); con avisos (un día que casi nunca puede, una sesión ya hecha cerca) se muestra cómo quedaría
 *  y se pide el sí. `paso`: viene de la lista de días, así que la pregunta es el paso 2 de esa misma hoja. */
const armarMover = (de, a) => soltarSesion(E.plan, de, a, { hoy: hoy(), noPuedo: R().dias_no_puedo || [], hechas: new Set(E.sesiones.map(s => s.fecha)) });
export function proponerMover(de, a, { volver = null, alCambiar, atras = null } = {}) {
  const r = armarMover(de, a);
  if (!r.ok) { if (r.error) avisar(r.error, 'ojo'); return; }
  if (!r.avisos.length) { cambiarConDeshacer(r.plan, r.texto, { alCambiar }); return; }
  (atras ? pasoHoja : abrirHoja)({
    titulo: r.tipo === 'intercambiar' ? '¿Intercambiar las sesiones?' : '¿Mover la sesión?', volver, atras,
    nota: `${r.texto} Ojo: ${r.avisos.join(' ')}`,
    opciones: [{ valor: 'si', icono: icono('visto'), clase: 'confirmar', nombre: r.tipo === 'intercambiar' ? 'Intercambiar igual' : 'Mover igual' }],
    alElegir: () => {
      const final = armarMover(de, a); // con el plan de ahora: pudo llegar otro mientras la hoja estaba abierta
      if (!final.ok) { if (final.error) avisar(final.error, 'ojo'); return; }
      cambiarConDeshacer(final.plan, final.texto, { alCambiar });
    },
  });
}

/** Dejar una sesión como opcional, o volver a dejarla firme: solo esa o también en las semanas que siguen. La hoja dice qué
 *  cambia y qué no; elegir una de las dos es el sí. Queda en "Deshacer un cambio del plan". */
export function proponerFirmeza(fecha, { volver = null, alCambiar } = {}) {
  const d = sesionDe(E.plan, fecha), opcional = d?.firme !== false;
  const armar = todas => cambiarFirmeza(E.plan, fecha, { opcional, todas, hoy: hoy(), hechas: new Set(E.sesiones.map(s => s.fecha)) });
  const una = armar(false), varias = armar(true);
  if (!una.ok) { avisar(una.error, 'ojo'); return; }
  const como = opcional ? 'opcional' : 'firme';
  abrirHoja({
    titulo: `¿Dejar ${d.foco} como ${como}?`, volver,
    nota: opcional ? 'Ahora es firme. Como opcional, si no vas no queda pendiente. Su día y sus ejercicios no cambian.' : 'Ahora es opcional. Como firme, si no vas queda pendiente. Su día y sus ejercicios no cambian.',
    opciones: [
      { valor: 'una', icono: icono('visto'), nombre: `Solo el ${fechaEnPalabras(fecha)}` },
      ...(varias.ok && varias.fechas.length > 1 ? [{ valor: 'varias', icono: icono('calendario'), nombre: 'Todas las semanas de este bloque', detalle: `Desde el ${fechaEnPalabras(fecha)}: ${varias.fechas.length} sesiones` }] : [])
    ],
    alElegir: async v => {
      const r = armar(v === 'varias'); // con el plan de ahora: pudo llegar otro mientras la hoja estaba abierta
      if (!r.ok) { avisar(r.error, 'ojo'); return; }
      const aviso = await cambiarPlan(r.plan, `Listo: ${r.texto}`, nube);
      if (aviso) avisar(aviso);
      alCambiar?.();
    },
  });
}

/** "Mover a otro día": los próximos 7 días, libres o con la sesión que cambiaría de lugar. Los días marcados como que casi
 *  nunca puede se avisan, pero no se bloquean. La sesión nunca se pierde. */
export function elegirDiaPara(de, { volver = null, alCambiar } = {}) {
  const desde = hoy(), noPuedo = R().dias_no_puedo || [], hechas = new Set(E.sesiones.map(s => s.fecha));
  const opciones = Array.from({ length: 8 }, (_, i) => sumarDias(desde, i))
    .filter(a => soltarSesion(E.plan, de, a, { hoy: desde, noPuedo, hechas }).ok)
    .map(a => {
      const s = sesionDe(E.plan, a), marcado = noPuedo.includes(new Date(`${a}T12:00:00Z`).getUTCDay());
      return { valor: a, icono: icono(s ? 'cambiar' : 'calendario'), nombre: `${mayuscula(fechaEnPalabras(a))}${a === desde ? ' (hoy)' : ''}`, detalle: `${s ? `${s.foco}: se intercambian` : 'Libre'}${marcado ? '. Marcaste que casi nunca puedes' : ''}` };
    });
  if (!opciones.length) return avisar('No hay otro día disponible en la próxima semana.');
  const paso1 = () => ({ titulo: '¿A qué día la muevo?', volver, opciones,
    sigue: a => Boolean(armarMover(de, a).avisos?.length), // con avisos, la pregunta es el paso 2 de esta misma hoja
    alElegir: a => proponerMover(de, a, { volver, alCambiar, atras: () => pasoHoja(paso1()) }) });
  abrirHoja(paso1());
}

const articulo = z => (z === 'lumbar' ? 'la zona lumbar' : `${['muneca', 'cadera', 'rodilla'].includes(z) ? 'la' : 'el'} ${C.zonas.articulaciones.find(x => x[0] === z)[1].toLowerCase()}`);

/**
 * "Ajustar hoy": las mismas opciones desde Hoy y desde la hoja ＋ del Coach. Usa las reglas del entrenador en el
 * teléfono, así funciona sin señal y sin IA; siempre muestra cómo quedaría y pregunta antes de cambiar.
 * @param o.alDolor (texto) => void: qué hacer con "me duele el hombro 4/10" (por ejemplo, mandarlo al chat).
 *                  Sin alDolor, lo responden las reglas en hojas.
 * @param o.alChat  () => void: la opción "Hablar con…" (solo si se pasa)
 */
export function abrirAjustarHoy({ titulo = 'Ajustar hoy', volver = null, alCambiar, alDolor = null, alChat = null } = {}) {
  const fecha = hoy(), dia = sesionDe(E.plan, fecha);
  const o = { titulo, volver, alCambiar };
  if (!dia) return seguir(responder('hoy no quiero hacer esto, ¿qué otra opción tienes?', ctxNucleo()), { ...o, titulo: 'Hoy no tienes sesión' });
  abrirHoja({
    titulo, volver,
    nota: 'Te muestro cómo quedaría y te pregunto antes de cambiar algo.',
    opciones: [
      { valor: 'tiempo', icono: icono('reloj'), nombre: 'Ajustar el tiempo' },
      { valor: 'cansado', icono: icono('luna'), nombre: 'Dormí mal o estoy cansado' },
      { valor: 'maquina', icono: icono('cambiar'), nombre: 'Una máquina está ocupada' },
      { valor: 'otra', icono: icono('calendario'), nombre: 'Prefiero entrenar otra cosa' },
      { valor: 'falte', icono: icono('flecha'), nombre: 'Hoy no puedo, moverla' },
      { valor: 'dolor', icono: icono('curita'), clase: 'tipo-fallo', nombre: 'Me duele algo' },
      ...(alChat ? [{ valor: 'chat', icono: icono('chat'), nombre: `Hablar con ${nombreAsistente()}` }] : []),
    ],
    alElegir: v => (v === 'chat' ? alChat?.() : accionHoy(v, { ...o, alDolor })),
  });
}

/** Una opción de "Ajustar hoy" por su nombre: tiempo, cansado, maquina, otra, falte o dolor. */
export function accionHoy(v, { titulo = 'Ajustar hoy', volver = null, alCambiar, alDolor = null } = {}) {
  const fecha = hoy(), dia = sesionDe(E.plan, fecha), o = { titulo, volver, alCambiar };
  if (!dia && v !== 'dolor') return seguir(responder('hoy no quiero hacer esto, ¿qué otra opción tienes?', ctxNucleo()), { ...o, titulo: 'Hoy no tienes sesión' });
  // La rueda: elige los minutos (más o menos que el plan, o sin límite) y muestra cómo queda antes de cambiar.
  if (v === 'tiempo') abrirTiempo({ volver, alCambiar: () => alCambiar?.({ ir: 'hoy' }) });
  else if (v === 'cansado') preguntar('dormí mal y estoy cansado', o);
  else if (v === 'maquina') preguntar('la máquina está ocupada', { ...o, titulo: '¿Qué máquina está ocupada?' });
  else if (v === 'otra') preguntar('hoy no quiero hacer esto, ¿qué otra opción tienes?', { ...o, titulo: 'Otra opción para hoy' });
  else if (v === 'falte') proponer({ tipo: 'falte', fecha }, o);
  else if (v === 'dolor') elegirDolor({ volver, alElegir: texto => (alDolor ? alDolor(texto) : preguntar(texto, { ...o, titulo: 'Para tu dolor' })) });
}

/** ¿Dónde y cuánto duele? Dos hojas tocables que arman "me duele el hombro 4/10" (las reglas piden zona e intensidad). */
export function elegirDolor({ volver = null, alElegir }) {
  abrirHoja({
    titulo: '¿Dónde te duele?', volver,
    opciones: C.zonas.articulaciones.map(([z, t]) => ({ valor: z, imagen: srcArticulacion(z), icono: icono('curita'), clase: 'tipo-fallo', nombre: t })),
    alElegir: z => abrirHoja({
      titulo: '¿Cuánto te duele?', volver, nota: 'De 0 a 10. Si es fuerte, aparece de golpe o viene con hormigueo, para y consulta.',
      opciones: [[2, 'Poco (2 de 10)'], [4, 'Molesta (4 de 10)'], [6, 'Bastante (6 de 10)'], [8, 'Mucho (8 de 10)']].map(([n, t]) => ({ valor: String(n), icono: icono('curita'), clase: 'tipo-fallo', nombre: t })),
      alElegir: n => alElegir(`me duele ${articulo(z)} ${n}/10`),
    }),
  });
}
