// Resumen de una sesión, como el de Hevy al guardar: se abre solo al terminar y desde el historial. Cuánto levantaste,
// los récords, lo que dice el coach con IA (qué salió bien y qué cuidar, leyendo la sesión contra el plan y la vez
// anterior), cada ejercicio y compartir. El comentario es la respuesta del chat a la sesión (app/coach-ui.js).
import { dependeDeMaquina, comoEnSesion, parecenOtraMaquina, maquinaEn, nombreMaquina } from '../nucleo/maquinas.js';
import { guardarMaquina, nuevaMaquina, nombresMaquinas, maquinas } from './maquinas-ui.js';
import { textoCardio } from '../nucleo/unidades.js';
import { textoRecordCardio } from '../nucleo/progreso-cardio.js';
import { E, esc, $, indice, hoy, fechaCorta, peso, volumenTexto, seriesTexto, avisar, IMAGENES, guardar } from './comun.js';
import { resumenSesion, fraseResumen, sesionCompleta } from '../nucleo/resumen-sesion.js';
import { sesionDe } from '../nucleo/agenda.js';
import { estadoDelPlan } from '../nucleo/registrado.js';
import { seriesAnotadas } from '../nucleo/semanal.js';
import { dice, nombreAsistente, imagenAsistente } from './cuestionario.js';
import { textoRico, pedirComentarioSesion, mencionadosHtml } from './coach-ui.js';
import { miniatura } from './imagenes.js';
import * as nube from './nube.js';
import { esAsistido } from '../nucleo/catalogo.js';
import { imagenSesion } from './imagen-sesion.js';
import { cuentaNuevaHtml, enlazarCuentaNueva } from './cuenta-ui.js';
import { cuerpoHtml, intensidades } from './cuerpo.js';
import { guardarComoRutina } from './rutinas.js';
import { editarDuracionGuardada } from './duracion-sesion.js';
import { icono } from './iconos.js';
import { ajustesHtml, enlazarAjustes, deshacerEjercicioDeSesion } from './progresion-sesion.js';
import { correccionesDeSesion, pasarSeriesA } from '../nucleo/cambio-por-nota.js';
import { sinUnBrazo, unBrazoEn, kgVisto } from '../nucleo/brazos.js';
import { subirACuenta } from './cola.js';
import { contarCifras, entrarEnOrden, destacar, marcarCopiado } from './movimiento.js';
import { reloj, tendenciaDescansos } from '../nucleo/descansos.js';
import { sesionAparte } from '../nucleo/dia-aparte.js';

const vistos = new Set(); // resúmenes ya abiertos en esta visita: las cifras se cuentan solo la primera vez
const nombreEj = (id, respaldo) => indice.porId.get(id)?.nombre || respaldo || 'Ejercicio';
// Insignia de cada récord (hoja RS01 del banco de imágenes). Mientras no esté cortada, se muestra la etiqueta "Récord".
const INSIGNIA = { peso: 'peso', e1rm: 'e1rm', volumen: 'volumen', reps_con_peso: 'repeticiones', reps: 'repeticiones', duracion: 'tiempo', menos_ayuda: 'peso', reps_con_ayuda: 'repeticiones', cardio_ritmo: 'tiempo', cardio_cantidad: 'repeticiones' };
/** La medalla de cada tipo de récord (también la usa la medalla que aparece al marcar la serie). */
export const srcInsignia = tipo => `img/resumen/${INSIGNIA[tipo] || 'completa'}.webp`;
const insignia = tipo => { const src = srcInsignia(tipo); return IMAGENES.has(src) ? `<img class="insignia" src="${src}" alt="" width="40" height="40" decoding="async">` : '<span class="chip-record">Récord</span>'; };
/** 45 → "45 segundos"; 1200 → "20 minutos"; 90 → "1:30 minutos". */
const tiempo = seg => (seg < 60 ? `${seg} segundos` : seg % 60 ? `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')} minutos` : `${seg / 60} minutos`);

/** Un récord dicho en simple. corto: para el aviso al marcar la serie. */
export function textoRecord(r, { corto = false } = {}) {
  switch (r.tipo) {
    case 'peso': return corto ? `más peso que nunca (${peso(r.valor)})` : `más peso que nunca: ${peso(r.valor)} (antes ${peso(r.antes)})`;
    case 'e1rm': return corto ? `mejor máximo estimado (${peso(r.valor)})` : `tu mejor máximo estimado: ${peso(r.valor)}`;
    case 'volumen': return corto ? 'tu serie con más volumen' : `tu serie con más volumen: ${volumenTexto(r.valor)} entre peso y repeticiones`;
    case 'reps_con_peso': return `${r.valor} repeticiones con ${peso(r.kg)}, más que nunca`;
    case 'reps': return `${r.valor} repeticiones, más que nunca`;
    case 'duracion': return `${tiempo(r.valor)}, tu mejor tiempo`;
    case 'menos_ayuda': return corto ? `menos ayuda que nunca (${peso(r.valor)})` : `menos ayuda que nunca: ${peso(r.valor)} (antes ${peso(r.antes)})`;
    case 'reps_con_ayuda': return `${r.valor} repeticiones con ${peso(r.kg)} de ayuda, más que nunca`;
    case 'cardio_ritmo': case 'cardio_cantidad': return textoRecordCardio(r, { corto });
    default: return 'récord';
  }
}

function textoMal(m) {
  const nombre = nombreEj(m.ejercicio_id, m.nombre);
  if (m.tipo === 'no_hecho') return `${nombre}: no lo hiciste.`;
  if (m.tipo === 'menos_series') return `${nombre}: ${m.hechas} de ${m.plan} series.`;
  if (m.tipo === 'bajo_rango') return `${nombre}: una serie quedó en ${m.reps} repeticiones; ${m.reps_min === m.reps_max ? `el plan pedía ${m.reps_min}` : `el rango era ${m.reps_min} a ${m.reps_max}`}.`;
  if (m.tipo === 'fallo_no_pedido') return `${nombre}: llegaste al fallo y el plan pedía dejar ${m.rir} en reserva.`;
  if (m.tipo === 'menos_que_antes') return `${nombre}: menos volumen que la vez anterior (${volumenTexto(m.volumen)} contra ${volumenTexto(m.antes)}).`;
  return nombre;
}

/** Las series de un ejercicio en palabras: peso y repeticiones, o el tiempo si van por tiempo. */
function textoSeries(xs) {
  // Cardio: la escaladora en pisos y tiempo, la trotadora en km y tiempo.
  const cardio = xs.map(textoCardio);
  if (cardio.length && cardio.every(Boolean)) return cardio.join(', ');
  const conReps = xs.filter(x => x.reps != null);
  if (conReps.length) return seriesTexto(conReps);
  // Peso y distancia (caminata del granjero) o cardio con distancia: "24 kg × 30 m".
  const conDistancia = xs.filter(x => x.distancia_m != null);
  if (conDistancia.length) return conDistancia.map(x => `${x.carga_kg ? `${peso(x.carga_kg)} × ` : ''}${x.distancia_m >= 1000 ? `${String(Math.round(x.distancia_m / 100) / 10).replace('.', ',')} km` : `${x.distancia_m} m`}`).join(', ');
  const seg = xs.reduce((a, x) => a + (Number(x.duracion_seg) || 0), 0);
  return seg ? tiempo(seg) : `${xs.length} ${xs.length === 1 ? 'serie' : 'series'}`;
}

/** Con más de una máquina, el récord es de esa: " en Máquina 2". */
const enCual = (sesion, id) => (id && maquinas(id).length > 1 ? ` en ${nombreMaquina(maquinaEn(sesion, id), nombresMaquinas(id))}` : '');
/** Con un brazo, lo de cada brazo: "30 kg × 8 por brazo" (se guarda el total, nucleo/brazos.js). */
const textoHoy = (sesion, g) => `${maquinaEn(sesion, g.ejercicio_id) > 1 ? `${nombreMaquina(maquinaEn(sesion, g.ejercicio_id), nombresMaquinas(g.ejercicio_id))}: ` : ''}${textoDeHoy(sesion, g)}`;
const textoDeHoy = (sesion, g) => (unBrazoEn(sesion, g.ejercicio_id) ? `${textoSeries(g.series.map(x => ({ ...x, carga_kg: kgVisto(x.carga_kg, 'uno') })))} por brazo` : textoSeries(g.series));

/** La sesión en texto para pegarla en ChatGPT, Claude o Gemini. Sin nombre, correo, peso corporal ni datos de salud. */
function textoParaIA({ sesion, r, dia, foco }) {
  const presc = e => `${e.series} × ${e.reps_min}${e.reps_max !== e.reps_min ? ` a ${e.reps_max}` : ''}${e.unidad === 'seg' ? ' s' : e.unidad === 'm' ? ' m' : ''}${e.unidad === 'm' ? '' : `, ${e.rir} en reserva`}${e.carga_kg ? `, ${peso(e.carga_kg)}` : ''}`;
  return [
    'Te paso una sesión de gimnasio que registré en la app Entreno. Dime en simple qué salió bien, qué ajustarías para la próxima y por qué. Responde en español.',
    '',
    `Sesión: ${foco}, ${fechaCorta(sesion.fecha)}${r.minutos ? `, ${r.minutos} minutos` : ''}.`,
    ...r.porEjercicio.map(g => {
      const e = dia?.ejercicios.find(x => x.ejercicio_id === g.ejercicio_id);
      return `- ${nombreEj(g.ejercicio_id, g.nombre)}: ${textoHoy(sesion, g)}${e ? ` (el plan pedía ${presc(e)})` : ''}${g.anterior.length ? `; la vez anterior: ${textoSeries(g.anterior)}` : ''}`;
    }),
    ...(r.records.length ? ['', 'Récords:', ...r.records.map(x => `- ${nombreEj(x.ejercicio_id)}: ${textoRecord(x)}`)] : []),
    ...(r.mal.length ? ['', 'Lo que no salió como el plan:', ...r.mal.map(m => `- ${textoMal(m)}`)] : []),
    '',
    'Las cargas van en la unidad que uso; "en reserva" son las repeticiones que me quedaban (RIR).',
  ].join('\n');
}

/** Las series de trabajo anteriores a la sesión: las de días anteriores y las de otra sesión más temprano ese día
 *  (por ejemplo, una de Hevy en la mañana y otra en la app en la tarde). */
function historialAntes(sesion) {
  const otras = E.sesiones.filter(s => s !== sesion && (s.fecha < sesion.fecha || (s.fecha === sesion.fecha && (s.hora || '') < (sesion.hora || '99:99'))));
  return seriesAnotadas(comoEnSesion(sinUnBrazo(otras), sesion), {}); // los récords son de dos brazos y de la misma máquina
}

/** "Es tu sesión número 25", como la felicitación de Hevy: cuenta las sesiones guardadas hasta esta. */
function numeroSesionHtml(sesion) {
  const propias = [...E.sesiones]
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || String(a.hora || '').localeCompare(String(b.hora || '')));
  const n = propias.indexOf(sesion) + 1;
  return n > 0 ? `<p class="numero-sesion"><strong class="num">${n}</strong><span>${n === 1 ? '¡Tu primera sesión!' : `Es tu sesión número ${n.toLocaleString('es-CL')}`}</span></p>` : '';
}

/** Lo que dice el coach con IA de esta sesión: la respuesta del chat al mensaje de la sesión (mensajeSesionCoach).
 *  Mientras llega, o si falta señal o cuenta, lo dice en una línea. */
function comentarioCoachHtml(sesion) {
  const pregunta = E.chat.findLast(m => m.rol === 'persona' && m.sesionId === sesion.id);
  const respuesta = E.chat.findLast(m => m.rol === 'coach' && m.sesionId === sesion.id && !m.pendiente);
  const quien = nombreAsistente();
  const cara = pose => `<span class="coach-avatar">${imagenAsistente(pose, 'asistente-mini')}</span>`;
  if (respuesta) return `<div class="coach-dice">${cara('explica')}<div><h3>${esc(quien)} dice</h3><div class="texto-coach">${textoRico(respuesta.texto)}</div>${mencionadosHtml(respuesta.texto)}
    <button type="button" class="enlace seguir" data-seguir-coach>Seguir en el Coach&nbsp;›</button></div></div>`;
  const linea = (pose, texto, boton = '') => `<div class="coach-dice">${cara(pose)}<div><h3>${esc(quien)}</h3><p class="pequeno suave">${texto}</p>${boton}</div></div>`;
  if (pregunta?.porEnviar) return linea('sin_senal', 'Te comento la sesión cuando vuelva la señal.');
  if (pregunta) return linea('pensando', '<span class="escribiendo" role="status" aria-label="Revisando tu sesión…"><i></i><i></i><i></i></span>');
  if (!nube.hay() || !nube.usuarioId()) return linea('saludo', `Con tu cuenta, ${esc(quien)} comenta cada sesión: qué salió bien y qué cuidar la próxima.`);
  return linea('pregunta', 'Esta sesión todavía no tiene comentario.', '<button type="button" class="boton" data-pedir-comentario>Pedir comentario</button>');
}

/**
 * Cada ejercicio de la sesión con su imagen: lo hecho, la vez anterior y una marca de cómo le fue (récord, más o menos
 * que la vez anterior, rango completo). Se toca para abrir su ficha. Las marcas salen de nucleo/resumen-sesion.js.
 */
function cadaEjercicioHtml(r, sesion) {
  const marca = g => {
    const de = (lista, tipo) => lista.some(x => x.tipo === tipo && x.ejercicio_id === g.ejercicio_id);
    if (!g.ejercicio_id) return '';
    if (r.records.some(x => x.ejercicio_id === g.ejercicio_id)) return '<span class="marca-ej record">Récord</span>';
    if (de(r.bien, 'mejor_que_antes')) return '<span class="marca-ej sube">▲ Más que la vez anterior</span>';
    if (de(r.bien, 'cardio_mejor')) return `<span class="marca-ej sube">▲ Mejor ritmo que la vez anterior</span>`;
    if (de(r.mal, 'menos_que_antes')) return '<span class="marca-ej baja">▼ Menos que la vez anterior</span>';
    if (de(r.bien, 'rango_completo')) return '<span class="marca-ej sube">Rango completo</span>';
    return '';
  };
  const fila = g => {
    const cuerpo = `${miniatura(g.ejercicio_id)}<span class="ej-resumen-texto"><strong>${esc(nombreEj(g.ejercicio_id, g.nombre))}</strong><span>${esc(g.cardio?.hoy || textoHoy(sesion, g))}</span>${g.anterior.length ? `<small class="suave">La vez anterior: ${esc(g.cardio?.antes || textoSeries(g.anterior))}</small>` : ''}${marca(g)}</span>`;
    return `<li>${indice.porId.has(g.ejercicio_id) ? `<button type="button" class="ej-resumen" data-ver-ejercicio="${esc(g.ejercicio_id)}">${cuerpo}</button>` : `<div class="ej-resumen">${cuerpo}</div>`}</li>`;
  };
  return `<ul class="ejs-resumen">${r.porEjercicio.map(fila).join('')}</ul>`;
}

/** La sesión comparada con su día del plan y con la vez anterior. */
function datosResumen(sesion) {
  // El día del plan con que se compara: el de su fecha si se anotó en la app; si vino de Hevy, el que más se le
  // parece (nucleo/registrado.js), que puede ser de otro día si se recuperó o se adelantó.
  let dia = null;
  if (E.plan) {
    // Una sesión libre o una rutina hecha aparte no se compara con lo que tocaba ese día (nucleo/dia-aparte.js).
    if (sesionAparte(sesion)) dia = null;
    else if (!sesion.origen) dia = sesionDe(E.plan, sesion.fecha);
    else {
      const reg = estadoDelPlan(E.plan, E.sesiones, { hoy: hoy(), marcas: E.marcasPlan || {} });
      const fecha = [...reg.porDia].find(([, e]) => e.sesion === sesion)?.[0];
      dia = fecha ? sesionDe(E.plan, fecha) : null;
    }
  }
  const asistidos = new Set((sesion.series || []).map(s => s.ejercicio_id).filter(x => esAsistido(indice.porId.get(x))));
  const r = resumenSesion({ sesion, dia, historial: historialAntes(sesion), asistidos });
  r.records = r.records.filter(x => !unBrazoEn(sesion, x.ejercicio_id)); // con un brazo no hay récord
  return { r, dia, foco: dia?.foco || sesion.titulo || 'Entrenamiento' };
}

/** El mensaje que recibe el coach con IA al guardar una sesión: lo hecho contra el plan y la vez anterior, los
 *  récords y, si hay, las notas para el entrenador. Su respuesta es el comentario del resumen. */
export function mensajeSesionCoach(sesion, notas = null) {
  const { r, dia, foco } = datosResumen(sesion);
  return [textoParaIA({ sesion, r, dia, foco }).split('\n').slice(2, -2).join('\n').trim(), notas].filter(Boolean).join('\n\n');
}

/**
 * Los descansos reales de la sesión (nucleo/descansos.js, guardados al terminar en E.descansosMedidos): cuánto se descansó en
 * los básicos y en los accesorios contra lo pedido, cuánto tomó cambiar de ejercicio y cuántos minutos sumó eso. Con
 * más sesiones medidas, también la tendencia. Sin horas de series (una sesión de Hevy o anotada después), no aparece.
 */
function descansosHtml(sesion) {
  const d = E.descansosMedidos?.[sesion.id];
  if (!d) return '';
  const fila = (nombre, x) => (x ? `<li><span>${nombre}</span><strong class="num">${reloj(x.real)}</strong><small class="suave">${x.real > x.pedido + 20 ? `pedía ${reloj(x.pedido)}` : 'lo pedido'}</small></li>` : '');
  const largos = (d.porEjercicio || []).filter(p => p.real > p.pedido + 45).sort((a, b) => (b.real - b.pedido) - (a.real - a.pedido)).slice(0, 3);
  const t = tendenciaDescansos(E.descansosMedidos);
  const extra = d.extraMin >= 3 ? `Descansar más de lo pedido y cambiar de ejercicio sumaron unos ${d.extraMin} minutos a la sesión.` : 'Descansaste casi lo que pedía el plan.';
  return `<section class="tarjeta descansos-resumen"><h3>Tus descansos</h3>
    <p class="pequeno suave">Desde que marcas una serie hasta que empiezas la siguiente: ya no cuenta lo que dura la serie ni prepararla.</p>
    <ul class="lista-descansos">${fila('Básicos', d.basicos)}${fila('Accesorios', d.accesorios)}${d.cambios ? `<li><span>Cambio de ejercicio</span><strong class="num">${reloj(d.cambios.real)}</strong><small class="suave">entre la última serie y la primera del siguiente</small></li>` : ''}</ul>
    <p class="pequeno">${esc(extra)}${d.largas ? ` Hubo ${d.largas === 1 ? 'una pausa' : `${d.largas} pausas`} de más de 8 minutos sin marcar, que no cuenta${d.largas === 1 ? '' : 'n'} como descanso.` : ''}</p>
    ${largos.length ? `<p class="pequeno suave">Los más largos: ${esc(largos.map(p => `${nombreEj(p.ejercicio_id)} ${reloj(p.real)} (pedía ${reloj(p.pedido)})`).join(', '))}.</p>` : ''}
    ${t && t.sesiones >= 3 && t.basicos ? `<p class="pequeno suave">En tus últimas ${t.sesiones} sesiones: ${reloj(t.basicos.real)} en los básicos, cuando el plan pide ${reloj(t.basicos.pedido)}.</p>` : ''}
    ${d.extraMin >= 8 ? '<p class="pequeno">Para terminar en tu tiempo: cuando el reloj marque el descanso cumplido, parte con la serie. Si prefieres descansar más, al empezar la app ajusta la sesión a tu ritmo.</p>' : ''}
  </section>`;
}

/**
 * Las notas que dicen que se hizo otro ejercicio ("Voy a hacer isolateral shoulder press"): las series quedaron
 * guardadas con el del plan. Un botón las pasa al de la nota (nucleo/cambio-por-nota.js) y deshace lo que "Para la
 * próxima" cambió por ellas. Pedido de Francisco, 1 de diciembre de 2026: "arregla el registro".
 */
function correccionesHtml(sesion) {
  const xs = correccionesDeSesion(sesion, indice, { eraLastre: E.eraLastre?.[sesion.id] });
  // El peso cambió mucho de una vez a otra en una máquina: puede ser otra máquina (nucleo/maquinas.js).
  const descarga = E.plan?.dias?.some(d => d.fecha === sesion.fecha && d.semana != null && d.semana === E.plan.semana_descarga);
  const otras = descarga || sesion.origen ? [] : parecenOtraMaquina(sesion, E.sesiones, { mismas: [...(E.mismaMaquina?.[sesion.id] || []), ...xs.map(c => c.de)], sirve: id => dependeDeMaquina(indice.porId.get(id)) && indice.porId.get(id).tipo !== 'cardio' });
  if (!xs.length && !otras.length) return '';
  return `<section class="tarjeta correccion-registro"><h3>¿Corregimos el registro?</h3>${xs.map(c => {
    const n = (sesion.series || []).filter(x => x.ejercicio_id === c.de).length;
    if (c.kg) return `<div class="correccion-item"><p>En <b>${esc(nombreEj(c.de))}</b> anotaste hasta ${esc(peso(c.kg))}. ¿Era la ayuda de la máquina?</p>
      <button type="button" class="boton primario" data-corregir-de="${esc(c.de)}" data-corregir-a="${esc(c.a.id)}">Sí, era ayuda</button>
      <button type="button" class="boton" data-era-lastre="${esc(c.de)}">No, era peso agregado</button></div>`;
    return `<div class="correccion-item"><p>Tu nota en <b>${esc(nombreEj(c.de))}</b> dice «${esc(c.nota)}», pero ${n === 1 ? 'la serie quedó guardada' : `las ${n} series quedaron guardadas`} como ${esc(nombreEj(c.de))}.</p>
      <button type="button" class="boton primario" data-corregir-de="${esc(c.de)}" data-corregir-a="${esc(c.a.id)}">Pasar ${n === 1 ? 'la serie' : 'las series'} a ${esc(c.a.nombre)}</button></div>`;
  }).join('')}${otras.map(o => `<div class="correccion-item"><p><b>${esc(nombreEj(o.id))}</b>: ${esc(peso(o.ahora))} hoy y ${esc(peso(o.antes))} el ${esc(fechaCorta(o.fecha))}. ¿Era otra máquina?</p>
      ${maquinas(o.id).filter(n => n !== maquinaEn(sesion, o.id)).map((n, i) => `<button type="button" class="boton${i ? '' : ' primario'}" data-era-maquina="${esc(o.id)}" data-n="${n}">Sí, ${esc(nombreMaquina(n, nombresMaquinas(o.id)))}</button>`).join('')}
      <button type="button" class="boton${maquinas(o.id).length > 1 ? '' : ' primario'}" data-era-maquina="${esc(o.id)}">Sí, ${maquinas(o.id).length > 1 ? 'una nueva' : 'otra máquina'}</button>
      <button type="button" class="boton" data-misma-maquina="${esc(o.id)}">No, la misma</button></div>`).join('')}</section>`;
}

async function corregirRegistro(sesion, de, a) {
  const ej = indice.porId.get(a);
  const nueva = pasarSeriesA(sesion, de, ej);
  if (nueva === sesion) return;
  E.sesiones = E.sesiones.map(s => (s.id === sesion.id ? nueva : s));
  // Los descansos medidos por ejercicio también pasan al nuevo.
  for (const p of E.descansosMedidos?.[sesion.id]?.porEjercicio || []) if (p.ejercicio_id === de) p.ejercicio_id = a;
  guardar();
  if (nube.conectado()) { const { id: idSesion, ...datos } = nueva; await subirACuenta('sesion', idSesion, datos); }
  const aviso = await deshacerEjercicioDeSesion(nueva, de);
  avisar(aviso ? `Registro corregido: ahora es ${ej.nombre}. ${aviso}` : `Registro corregido: ahora es ${ej.nombre}.`);
}

export function vistaResumen(ir, { id, desde = null } = {}) {
  const sesion = E.sesiones.find(s => s.id === id) || E.sesiones.filter(s => !s.origen).at(-1);
  if (!sesion) return ir('hoy');
  const { r, dia, foco } = datosResumen(sesion);
  const n = r.records.length;
  const cifra = (valor, texto) => `<div class="cifra"><strong class="num">${valor}</strong><span class="pequeno suave">${texto}</span></div>`;
  $('app').innerHTML = `<div id="vista-resumen">
    <span class="sobretitulo">${esc(fechaCorta(sesion.fecha))}${sesion.hora ? ` · ${esc(sesion.hora)}` : ''}${sesion.origen === 'hevy' ? ' · Hevy' : ''}</span>
    <h1>${esc(sesion.titulo && !sesion.origen ? sesion.titulo : foco)}</h1>
    ${numeroSesionHtml(sesion)}
    ${E.sensaciones?.[sesion.id] ? `<p class="sensacion-resumen">Se sintió: <strong>${esc({ facil: 'muy fácil', justo: 'justo', brutal: 'brutal' }[E.sensaciones[sesion.id]])}</strong></p>` : ''}
    ${sesion.comentario ? `<p class="comentario-resumen">${esc(sesion.comentario)}</p>` : ''}
    ${dice('celebra', fraseResumen(r, dia))}
    ${sesionCompleta(r, dia) && !r.mal.length && IMAGENES.has('img/resumen/completa.webp') ? '<img class="medalla-completa" src="img/resumen/completa.webp" alt="Sesión completa" width="64" height="64" decoding="async">' : ''}
    <div class="cifras-resumen">
      <button type="button" class="cifra cifra-editable" id="editar-duracion" aria-label="Duración: ${r.minutos ?? 'sin dato'} minutos. Corregir la duración y la hora"><strong class="num">${r.minutos == null ? 'sin dato' : r.minutos < 1 ? 'menos de 1' : `${r.minutos}`}</strong><span class="pequeno suave">${r.minutos === 1 ? 'minuto' : 'minutos'} ${icono('lapiz', 'icono icono-chico')}</span></button>
      ${cifra(esc(volumenTexto(r.volumen)), 'levantados en total')}
      ${cifra(r.seriesTrabajo, r.seriesTrabajo === 1 ? 'serie de trabajo' : 'series de trabajo')}
      ${cifra(r.ejercicios, r.ejercicios === 1 ? 'ejercicio' : 'ejercicios')}
    </div>
    ${correccionesHtml(sesion)}
    ${descansosHtml(sesion)}
    ${(() => { const t = intensidades((sesion.series || []).filter(x => x.tipo !== 'calentamiento' && x.ejercicio_id)); return Object.keys(t.porMusculo).length ? `<section class="tarjeta cuerpo-resumen"><h3>Lo que entrenaste</h3>${cuerpoHtml(t.intensidad, { tamano: 'grande', etiqueta: 'Lo que entrenaste' })}</section>` : ''; })()}
    ${n ? `<section class="tarjeta"><h3>Récords</h3><ul class="lista-resumen record">${r.records.map(x => `<li>${insignia(x.tipo)} ${esc(nombreEj(x.ejercicio_id))}${esc(enCual(sesion, x.ejercicio_id))}: ${esc(textoRecord(x))}</li>`).join('')}</ul></section>` : ''}
    <section class="tarjeta" id="coach-dice" aria-live="polite">${comentarioCoachHtml(sesion)}</section>
    ${(() => { const html = ajustesHtml(sesion); return html ? `<section class="tarjeta" id="ajustes-proxima" aria-live="polite">${html}</section>` : ''; })()}
    <section class="tarjeta" id="cada-ejercicio"><h3>Cada ejercicio</h3>${cadaEjercicioHtml(r, sesion)}</section>
    <button type="button" class="boton fila-boton guardar-rutina" id="guardar-como-rutina">Guardar como rutina</button>
    <details class="extra" id="resumen-ia"><summary>Preguntarle a tu IA por esta sesión</summary>
      <p class="pequeno">Copia la sesión (ejercicios, series, lo que pedía el plan y los récords; sin tu nombre ni datos de salud) y pégala en ChatGPT, Claude o Gemini para que te diga qué ajustar.</p>
      <div class="fila-botones"><button type="button" class="boton" id="copiar-ia">Copiar para mi IA</button></div>
      <p class="pequeno" id="copiado-ia" role="status"></p>
      <div class="fila-botones enlaces-ia"><a class="boton" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Abrir ChatGPT</a><a class="boton" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Abrir Claude</a><a class="boton" href="https://gemini.google.com/" target="_blank" rel="noopener noreferrer">Abrir Gemini</a></div>
    </details>
    <div class="fila-botones"><button type="button" class="boton" id="compartir-resumen">Compartir</button><button type="button" class="boton" id="imagen-resumen">Imagen para compartir</button></div>
    <div id="imagen-compartir"></div>
    ${desde ? '' : cuentaNuevaHtml({ titulo: 'Guarda tus sesiones en una cuenta', texto: 'Así no las pierdes si cambias de teléfono. Puedes hacerlo ahora o después en Perfil.' })}
    <div class="fila-botones"><button type="button" class="boton primario" id="volver-hoy">Listo</button></div>
  </div>`;
  $('volver-hoy').onclick = () => ir('hoy');
  // Un ejercicio tocado (en la lista o entre los que nombra el coach) abre su ficha, y Atrás vuelve a este resumen.
  $('vista-resumen').addEventListener('click', ev => {
    const b = ev.target.closest('[data-ver-ejercicio]');
    if (b) ir('ejercicio', { id: b.dataset.verEjercicio, desde: 'resumen', vuelta: { id: sesion.id, desde } });
  });
  enlazarAjustes($('ajustes-proxima'), sesion);
  // El comentario llega cuando responde la IA: se repinta solo esa tarjeta mientras el resumen está abierto.
  const caja = $('coach-dice');
  caja.addEventListener('click', ev => {
    if (ev.target.closest('[data-seguir-coach]')) ir('coach');
    if (ev.target.closest('[data-pedir-comentario]')) { pedirComentarioSesion(sesion, mensajeSesionCoach(sesion)); caja.innerHTML = comentarioCoachHtml(sesion); }
  });
  const alResponder = () => { if (!caja.isConnected) return document.removeEventListener('coach-chat', alResponder); caja.innerHTML = comentarioCoachHtml(sesion); };
  document.addEventListener('coach-chat', alResponder);
  enlazarCuentaNueva(ir);
  // Imagen para historias, como Hevy: sin peso corporal ni fotos. Si el teléfono deja compartir archivos, abre su menú;
  // si no, se muestra para guardarla.
  $('imagen-resumen').onclick = async ev => {
    const b = ev.currentTarget; b.disabled = true;
    try {
      const mejor = xs => {
        const conPeso = xs.filter(x => Number(x.carga_kg) > 0);
        if (conPeso.length) { const m = conPeso.reduce((a, x) => (Number(x.carga_kg) * 100 + (Number(x.reps) || 0) > Number(a.carga_kg) * 100 + (Number(a.reps) || 0) ? x : a)); return `${peso(m.carga_kg)} × ${m.reps ?? (m.distancia_m != null ? `${m.distancia_m} m` : '')}`; }
        return textoSeries(xs);
      };
      const blob = await imagenSesion({
        titulo: foco, fecha: fechaCorta(sesion.fecha),
        cifras: [[r.minutos ?? '·', 'minutos'], [volumenTexto(r.volumen), 'levantados'], [r.seriesTrabajo, 'series']],
        ejercicios: r.porEjercicio.map(g => [nombreEj(g.ejercicio_id, g.nombre), mejor(g.series)]),
        records: r.records.map(x => `${nombreEj(x.ejercicio_id)}: ${textoRecord(x, { corto: true })}`),
      });
      const archivo = new File([blob], `entreno-${sesion.fecha}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [archivo] })) { try { await navigator.share({ files: [archivo], title: foco }); } catch { /* cerró el menú */ } return; }
      const url = URL.createObjectURL(blob);
      $('imagen-compartir').innerHTML = `<img class="imagen-sesion" src="${url}" alt="Imagen de la sesión para compartir" width="270" height="480"><div class="fila-botones"><a class="boton" href="${url}" download="${archivo.name}">Guardar la imagen</a></div>`;
    } catch (e) { avisar(e.message || 'No pude armar la imagen.'); }
    finally { b.disabled = false; }
  };
  // Como el botón de Hevy para ChatGPT y Claude: el texto se copia y la persona lo pega en su IA (la app no lo envía).
  $('vista-resumen').querySelectorAll('[data-era-lastre]').forEach(b => b.onclick = () => {
    E.eraLastre = { ...(E.eraLastre || {}), [sesion.id]: [...(E.eraLastre?.[sesion.id] || []), b.dataset.eraLastre] };
    guardar(); vistaResumen(ir, { id: sesion.id, desde });
  });
  $('vista-resumen').querySelectorAll('[data-era-maquina]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    const id = b.dataset.eraMaquina, n = Number(b.dataset.n) || nuevaMaquina(id);
    await guardarMaquina(sesion, id, n);
    const aviso = await deshacerEjercicioDeSesion(E.sesiones.find(s => s.id === sesion.id), id);
    avisar(`Listo: quedó en ${nombreMaquina(n, nombresMaquinas(id))}, con sus propios pesos.${aviso ? ` ${aviso}` : ''}`);
    vistaResumen(ir, { id: sesion.id, desde });
  });
  $('vista-resumen').querySelectorAll('[data-misma-maquina]').forEach(b => b.onclick = () => {
    E.mismaMaquina = { ...(E.mismaMaquina || {}), [sesion.id]: [...(E.mismaMaquina?.[sesion.id] || []), b.dataset.mismaMaquina] };
    guardar(); vistaResumen(ir, { id: sesion.id, desde });
  });
  $('vista-resumen').querySelectorAll('[data-corregir-de]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    await corregirRegistro(sesion, b.dataset.corregirDe, b.dataset.corregirA);
    vistaResumen(ir, { id: sesion.id, desde });
    destacar(document.getElementById('cada-ejercicio'));
  });
  // La primera vez que se abre el resumen de una sesión, las cifras se cuentan y "Para la próxima" entra en orden.
  if (!vistos.has(sesion.id)) {
    vistos.add(sesion.id);
    contarCifras($('vista-resumen').querySelectorAll('.cifras-resumen .cifra strong'));
    entrarEnOrden($('vista-resumen').querySelectorAll('#ajustes-proxima .prox-item'), { desde: 200, paso: 90 });
  }
  $('guardar-como-rutina').onclick = () => guardarComoRutina(sesion, ir);
  $('editar-duracion').onclick = ev => editarDuracionGuardada(sesion, { volver: ev.currentTarget, alCambiar: () => vistaResumen(ir, { id: sesion.id, desde }) });
  $('copiar-ia').onclick = async () => {
    const texto = textoParaIA({ sesion, r, dia, foco });
    try { await navigator.clipboard.writeText(texto); $('copiado-ia').textContent = 'Copiado. Abre tu IA y pégalo.'; marcarCopiado($('copiar-ia')); }
    catch {
      try { if (navigator.share) { await navigator.share({ title: foco, text: texto }); return; } } catch { return; }
      $('copiado-ia').textContent = 'No pude copiar: usa Compartir.';
    }
  };
  $('compartir-resumen').onclick = async () => {
    // Sin peso corporal ni fotos: solo lo de la sesión.
    const texto = [`${foco}, ${fechaCorta(sesion.fecha)}.`, `${r.minutos ? `${r.minutos} minutos, ` : ''}${volumenTexto(r.volumen)} levantados, ${r.seriesTrabajo} series de trabajo.`,
      ...r.records.map(x => `Récord en ${nombreEj(x.ejercicio_id)}: ${textoRecord(x)}.`)].join('\n');
    try {
      if (navigator.share) await navigator.share({ title: foco, text: texto });
      else { await navigator.clipboard.writeText(texto); avisar('Copié el resumen: pégalo donde quieras.'); }
    } catch { /* la persona cerró el menú de compartir */ }
  };
}
