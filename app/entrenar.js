import { feedHtml, enlazarFeed, modeloFeed } from './feed.js';
// Entrenar: historias, la sesión de hoy, tu semana y actividad reciente. Mis rutinas, el próximo bloque y Deshacer un
// cambio viven en Mi plan (41, 18 de diciembre de 2026): Entrenar es solo hoy y la semana.
// La sesión sigue en app/hoy.js; minimizada, queda una barra sobre el menú (app/mini-sesion.js).
import { E, esc, $, fechaCorta, indice, guardar, D, ahora, mostrarMensaje, hoy } from './comun.js';
import { checklist } from '../nucleo/suplementos.js';
import { avisoCheckin } from './checkin.js';
import { avisoPausa, enlazarPausa } from './esta-semana.js';
import { avisoDescargaCorto } from './temporada.js';
import { descansoHtml, planPorPartir } from './estados-visuales.js';
import { estadoHoy, empezarHoy, descartarSesion, enPausa, reanudarSesion, volverAlDia, volverHtml, focoParaVolver, recordarMarcada } from './hoy.js';
import { esAparte } from '../nucleo/dia-aparte.js';
import { novedadesDeHoy, mostrarAntes } from './antes-de-entrenar.js';
import { volarAlDestino, plegarCarpeta } from './movimiento.js';
import { proponerSesionVacia } from './sesion-libre-ui.js';
import { elegirCardio, ponerCardioHabitual } from './cardio-ui.js';
import { proponer, elegirDiaPara, elegirSesionDeHoy, elegirSesionDeMiSemana, hayOtraSesionParaHoy, ultimoCambioDeHoy, deshacerCambioDeHoy, ponerSesionElegida, puestaPorLaPersona } from './cambios-ui.js';
import { sesionElegida, textoSemana, textoEfecto, semanasCerradas } from '../nucleo/sesion-elegida.js';
import { avisarQueNoVoy } from './calendario-asistencia.js';
import { ctxNucleo } from './comun.js';
import { abrirTiempo, minutosDeBoton, ajustableHoy, soloCardioHoy } from './tiempo-ui.js';
import { sufijo } from '../nucleo/unidades.js';
import { sesionDe } from '../nucleo/agenda.js';
import { minutosDe } from './ritmo.js';
import { cardioDelDia, cardioGuardado } from '../nucleo/cardio.js';
import { miniatura } from './imagenes.js';
import { icono } from './iconos.js';
import * as nube from './nube.js';
import { recordsPorSesion } from '../nucleo/records.js';
import { esAsistido } from '../nucleo/catalogo.js';
import { volumenTexto } from './comun.js';
import { filaHistoriasHtml, abrirPorId } from './historias.js';
import { entradaAnioHtml, enlazarEntradaAnio } from './tu-anio.js';
import { propuestasHtml, enlazarPropuestas } from './propuestas-ui.js';
import { semanaConReglaVieja, separabaEmpujeYTiron } from '../nucleo/division.js';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const nombreDia = iso => DIAS[new Date(iso + 'T12:00:00Z').getUTCDay()];
const nombreEj = e => e.nombre || indice.porId.get(e.ejercicio_id)?.nombre || 'Ejercicio';
let planAbierto = true; // la carpeta "Tu plan" se pliega y despliega como las carpetas de Hevy

/** Lunes a domingo de la semana de f. */
function semanaDe(f) {
  const d = new Date(f + 'T12:00:00Z'), dow = (d.getUTCDay() + 6) % 7;
  const lunes = new Date(d); lunes.setUTCDate(d.getUTCDate() - dow);
  const domingo = new Date(lunes); domingo.setUTCDate(lunes.getUTCDate() + 6);
  return [lunes.toISOString().slice(0, 10), domingo.toISOString().slice(0, 10)];
}

/** Estado de un día del plan, en corto, para la tarjeta de rutina. */
function chipDia(d, s) {
  const e = s.reg.porDia.get(d.fecha);
  if (d.fecha === s.f) return s.enCurso ? '<span class="chip en-curso">En curso</span>' : s.guardada || s.hechaEnHevy ? '<span class="chip firme">Hecha ✓</span>' : '<span class="chip hoy">Hoy</span>';
  if (['hecha', 'recuperada', 'adelantada', 'hecha_sin_registro'].includes(e?.t)) return '<span class="chip firme">Hecha ✓</span>';
  if (d.fecha < s.f) return e?.t === 'reemplazada' ? '<span class="chip">Se repite</span>' : '<span class="chip">No se hizo</span>';
  return `<span class="chip">${esc(nombreDia(d.fecha))}</span>`;
}

/** Tarjeta de rutina, como Hevy: nombre, ⋯, los ejercicios en gris y el botón ancho. */
function rutinaHtml(d, s) {
  const nombres = d.ejercicios.map(nombreEj);
  const lista = nombres.length > 4 ? `${nombres.slice(0, 4).join(', ')} y ${nombres.length - 4} más` : nombres.join(', ');
  const esHoy = d.fecha === s.f;
  const hecha = /Hecha/.test(chipDia(d, s));
  const boton = !esHoy && !hecha && d.fecha > s.f
    ? `<button type="button" class="boton" data-traer="${esc(d.fecha)}">Hacer hoy esta rutina</button>` : '';
  return `<li class="rutina${esHoy ? ' es-hoy' : ''}">
    <div class="rutina-cab"><h3>${esc(d.foco)}</h3>${chipDia(d, s)}</div>
    <p class="pequeno suave rutina-ejercicios">${esc(lista || 'Sin ejercicios todavía')}</p>
    <p class="pequeno suave rutina-datos">${esc(`${fechaCorta(d.fecha)} · ~${minutosDe(d)} min · ${d.ejercicios.length} ejercicio${d.ejercicios.length === 1 ? '' : 's'}`)}</p>
    ${boton}
  </li>`;
}

const dosisDe = e => `${e.series} × ${e.reps_min}${e.reps_max !== e.reps_min ? ` a ${e.reps_max}` : ''}${sufijo(e)}${e.carga_kg != null ? ` · ${String(e.carga_kg).replace('.', ',')} kg` : ''}`;

/** Bajo el título de hoy: qué se mueve si se empieza la opción marcada, y cómo va la semana. */
function textoEleccion(e) {
  if (!e) return '';
  if (e.cubierta) return 'Tu semana ya está cubierta: esta es de más.';
  return [e.sinSesion ? 'Hoy no tenías sesión; si vas a entrenar, te sirve esta.' : '', textoEfecto(e.marcada, hoy()), textoSemana(e)].filter(Boolean).join(' ');
}

/**
 * Lo primero que se ve al tocar Entrenar: el entrenamiento de hoy, entero, sin abrir nada. Quien entra a entrenar no lee: lo
 * espera de inmediato (Francisco, 9 de noviembre de 2026). Arriba Empezar y, a la vista, Ajustar tiempo, que costaba
 * encontrar, y Cambiar sesión, para hacer hoy otra sin pasar por el chat. Ver un ejercicio no inicia la sesión.
 */
function hoyHtml(s, eleccion = null) {
  const d = s.dia, cardio = cardioDelDia(d?.cardio, E.cardioHecho?.[s.f]);
  if (!d) return descansoHtml(s.proxima, { compacta: true });
  if (s.hechaEnHevy) return `${s.registradoHtml}<button type="button" class="boton primario grande" data-ir-sesion>Ver la sesión del plan</button>`;
  // Hoy en solo cardio (Ajustar tiempo, sin pesas): se ve el cardio y se puede volver a ajustar.
  const a = s.avance, hay = d.ejercicios.length > 0, soloCardio = soloCardioHoy(d);
  const pausada = s.enCurso && enPausa(s.f);
  const estado = s.enCurso ? `${pausada ? 'En pausa' : 'En curso'} · ${a.hechas} de ${a.total} series` : s.guardada ? `Guardada hoy · ${a.hechas} de ${a.total} series` : soloCardio ? 'Hoy solo cardio' : `${d.ejercicios.length} ejercicio${d.ejercicios.length === 1 ? '' : 's'}`;
  const cambio = ultimoCambioDeHoy();
  return `<section class="tarjeta hoy-entrenar">
    ${opcionesHoyHtml(eleccion)}
    <div class="hoy-entrenar-cab">
      <h2 class="${eleccion?.opciones.length > 1 ? 'sr-only' : 'hoy-entrenar-titulo'}">${esc(d.foco)}</h2>
      <p class="pequeno suave">${esc(estado)}</p>
      ${!s.enCurso && !s.guardada && E.marcasPlan?.[s.f] === 'saltada' ? '<p class="pequeno" role="status">Hoy descansas. Si cambias de idea, toca Empezar.</p>' : ''}
      ${textoEleccion(eleccion) ? `<p class="pequeno suave">${esc(textoEleccion(eleccion))}</p>` : ''}
    </div>
    ${cambio ? `<p class="hoy-entrenar-cambio pequeno" role="status">${esc(cambio)} <button type="button" class="enlace" id="hoy-deshacer">Deshacer</button></p>` : ''}
    ${s.enCurso ? `<button type="button" class="boton primario grande" data-ir-sesion${pausada ? ' data-reanudar' : ''}>${pausada ? 'Reanudar' : 'Seguir'} la sesión</button>`
      : s.guardada ? '<button type="button" class="boton primario grande" data-ir-sesion>Ver la sesión</button>'
      : '<button type="button" class="boton primario grande" data-empezar-hoy>Empezar</button>'}
    ${eleccion?.cubierta && !eleccion.sinSesion ? '<button type="button" class="enlace" id="hoy-saltar">Hoy descanso</button>' : ''}
    ${volverHtml(d)}
    ${!s.guardada && !focoParaVolver(d) && (d.libre || /^cuerpo/.test(d.plantilla || '')) ? `<button type="button" class="boton hoy-mi-semana" id="hoy-mi-semana" aria-haspopup="dialog">${icono('calendario')}<span>Elegir la sesión de mi semana</span></button>` : ''}
    ${ajustableHoy(d) && !s.guardada ? `<div class="hoy-entrenar-acciones">
      <button type="button" class="boton hoy-tiempo" id="hoy-ajustar-tiempo" aria-haspopup="dialog">${icono('reloj')}<span>Ajustar tiempo</span><b class="num">${esc(minutosDeBoton(d))}</b></button>
      ${!s.enCurso && hayOtraSesionParaHoy() ? `<button type="button" class="boton hoy-cambiar" id="hoy-otra-sesion" aria-haspopup="dialog">${icono('cambiar')}<span>Cambiar sesión</span></button>` : ''}
      ${!s.enCurso ? `<button type="button" class="boton hoy-mover" id="hoy-mover" aria-haspopup="dialog">${icono('flecha')}<span>Mover a otro día</span></button>` : ''}
    </div>` : ''}
    ${hay || soloCardio ? `<ol class="hoy-entrenar-lista">${(s.guardada && hechosHoy(d, s.f).length ? hechosHoy(d, s.f) : d.ejercicios).map(e => `<li><button type="button" data-ir-sesion="${esc(e.ejercicio_id || '')}" aria-label="${esc(`Ver ${nombreEj(e)} en la sesión de hoy`)}">${e.ejercicio_id ? miniatura(e.ejercicio_id) : '<span class="miniatura vacia"></span>'}<span><strong>${esc(nombreEj(e))}</strong><small class="num">${esc(dosisDe(e))}</small></span></button></li>`).join('')}
      ${cardio ? `<li class="hoy-entrenar-cardio pequeno suave">${esc(cardio)}</li>` : ''}</ol>` : ''}
    ${s.enCurso && !focoParaVolver(d) ? '<button type="button" class="enlace hoy-descartar" id="descartar-en-entrenar">Descartar sesión</button>' : ''}
  </section>`;
}

/** Ya guardada, la tarjeta muestra lo que se hizo, no lo que decía el plan. */
const hechosHoy = (d, f) => d.ejercicios.filter(e => (E.registro[f]?.[e.ejercicio_id] || []).some(x => x?.hecho));

function cumplimientoHtml(s) {
  const [lunes, domingo] = semanaDe(hoy());
  const dias = (E.plan?.dias || []).filter(d => d.fecha >= lunes && d.fecha <= domingo && d.firme !== false);
  const sesiones = dias.filter(d => d.ejercicios?.length || d.cardio);
  const completas = new Set(['hecha', 'recuperada', 'adelantada', 'hecha_sin_registro']);
  const estado = d => s.reg.porDia.get(d.fecha);
  const cardioDelRegistro = d => cardioGuardado(estado(d)?.sesion) ||
    (!d.ejercicios?.length && E.sesiones.some(x => x.fecha === d.fecha && cardioGuardado(x)));
  const hecha = d => completas.has(estado(d)?.t) || (!d.ejercicios?.length && cardioDelRegistro(d));
  const cardio = dias.filter(d => d.cardio);
  const conCardio = cardio.filter(d => E.cardioHecho?.[d.fecha]?.hecho || cardioDelRegistro(d));
  const faltaRegistro = d => !(s.enCurso && d.fecha === s.f) && (estado(d)?.t === 'sin_datos' ||
    (!d.ejercicios?.length && d.fecha < hoy() && !hecha(d) && !E.cardioHecho?.[d.fecha]?.hecho));
  const sinRegistro = sesiones.filter(faltaRegistro);
  const hechas = sesiones.filter(hecha).length;
  let resumen = planPorPartir() ? `Tu primera semana parte el ${esc(fechaCorta(E.plan.inicio))}.` : 'Esta semana no tienes sesiones fijas programadas.';
  if (sesiones.length) {
    resumen = sinRegistro.length === sesiones.length ? 'Todavía no hay datos de cumplimiento para esta semana.'
      : `Sesiones del plan registradas: <strong>${hechas} de ${sesiones.length}</strong>`;
  }
  const avanceCardio = !conCardio.length && cardio.every(faltaRegistro) ? 'Sin datos' : `${conCardio.length} de ${cardio.length}`;
  return `<section class="tarjeta" aria-labelledby="semana-alumno">
    <h2 id="semana-alumno">Tu semana</h2>
    <p>${resumen}</p>
    ${sinRegistro.length ? `<p class="pequeno suave">${sinRegistro.length === 1 ? 'Hay una sesión pasada sin registro.' : `Hay ${sinRegistro.length} sesiones pasadas sin registro.`}</p>` : ''}
    ${cardio.length ? `<p>Cardio del plan registrado: <strong>${avanceCardio}</strong></p>` : ''}
    <button type="button" class="enlace" id="abrir-graficos">Ver gráficos de progreso</button>
  </section>`;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** Al empezar un mes, la celebración del anterior, como los logros mensuales de Hevy (julio de 2026). Una vez por mes. */
function mesHtml(f) {
  const d = new Date(f.slice(0, 8) + '01T12:00:00Z'); d.setUTCDate(0);
  const mes = d.toISOString().slice(0, 7);
  if (Number(f.slice(8)) > 7 || E.mesCelebrado === mes) return '';
  const xs = E.sesiones.filter(x => x.fecha.startsWith(mes));
  if (!xs.length) return '';
  const horas = Math.round(xs.reduce((a, x) => a + (Number(x.duracion_min) || 0), 0) / 6) / 10;
  const vol = xs.flatMap(x => x.series || []).filter(x => x.tipo !== 'calentamiento' && !esAsistido(indice.porId.get(x.ejercicio_id))).reduce((a, x) => a + (Number(x.carga_kg) || 0) * (Number(x.reps) || 0), 0);
  const recs = recordsPorSesion(E.sesiones, { asistidos: new Set(indice.ejercicios.filter(esAsistido).map(e => e.id)) });
  const nRec = xs.reduce((a, x) => a + ((x.id && recs.get(x.id)) || []).length, 0);
  const cifra = (v, t) => `<span><strong class="num">${v}</strong><small>${t}</small></span>`;
  return `<section class="tarjeta mes-cerrado" aria-label="${esc(`Tu ${MESES[d.getUTCMonth()]}`)}">
    <p class="sobretitulo">¡Cerraste ${MESES[d.getUTCMonth()]}!</p>
    <div class="mes-cifras">${cifra(xs.length, xs.length === 1 ? 'sesión' : 'sesiones')}${cifra(String(horas).replace('.', ','), 'horas')}${cifra(esc(volumenTexto(vol)), 'levantados')}${cifra(nRec, nRec === 1 ? 'récord' : 'récords')}</div>
    <div class="fila-botones"><button type="button" class="boton" id="mes-ver">Ver el resumen</button><button type="button" class="boton" id="mes-listo">Listo</button></div>
  </section>`;
}

// Armar o rehacer el plan (app/app.js, armarPlan): llega al abrir Entrenar y queda para cuando la vista se vuelve a pintar.
let armarPlanDesdeEntrenar = null;

/**
 * Un bloque armado con la regla vieja de días opcionales (13 de diciembre de 2026) se queda así hasta rehacerlo: el 21 de
 * diciembre partió uno que juntaba empuje y tirón en Torso A y B y cuerpo completo. Se avisa con lo que pasa y un botón que
 * muestra el antes, el después y el porqué antes de cambiar nada (regla 10). Desaparece al rehacer o al decir que no.
 */
function avisoRepartoViejo() {
  if (!armarPlanDesdeEntrenar || !semanaConReglaVieja(E.plan, hoy()) || E.ajustesSesion?.repartoViejoVisto === E.plan.inicio) return '';
  const separaba = separabaEmpujeYTiron(E.plan, hoy());
  return `<section class="tarjeta destacada aviso-reparto-viejo"><h3>${separaba ? 'Tu bloque juntó empuje y tirón' : 'Tu bloque quedó con días de relleno'}</h3>
    <p class="pequeno">${separaba ? 'Venías con días de empuje y días de tirón, y este bloque los mezcla en Torso y cuerpo completo. Se armó con una regla que ya se corrigió.' : 'Este bloque se armó con una regla de días opcionales que ya se corrigió.'} Te muestro cómo quedaría antes de cambiar algo; la sesión de hoy no se toca si ya la empezaste.</p>
    <div class="fila-botones"><button type="button" class="boton" data-reparto-viejo-no>Dejarlo así</button><button type="button" class="boton primario" data-reparto-viejo>Ver el arreglo</button></div></section>`;
}

/**
 * La sesión con que abre Entrenar (nucleo/sesion-elegida.js, 26 de diciembre de 2026): la que toca según lo entrenado de
 * verdad ya viene marcada, y la otra que también cabe queda al lado, a un toque. Mirar o cambiar de opción no toca el
 * plan: la vista se dibuja sobre una copia, y recién Empezar (o entrar a la sesión, o ajustarla) la guarda.
 */
let opcionTocada = null; // {fecha, clave}: la que la persona marcó; vale hasta que cambie el día o el plan
function eleccionDeHoy(s) {
  // Con una sesión libre o una rutina abierta no se recomienda otra: lo de hoy vuelve al cerrarla (nucleo/dia-aparte.js).
  if (s.enCurso || s.guardada || s.hechaEnHevy || s.f !== hoy() || planPorPartir() || esAparte(sesionDe(E.plan, s.f))) return null;
  const ctx = ctxNucleo(), marcas = Object.entries(E.marcasPlan || {});
  const e = sesionElegida({ plan: E.plan, sesiones: E.sesiones || [], hoy: s.f, indice, hechas: ctx.hechas || [], respuestas: ctx.respuestas,
    cerradas: semanasCerradas(E.plan, E.sobrecargaNo), saltadas: marcas.filter(([, v]) => v === 'saltada').map(([k]) => k), marcadas: marcas.filter(([, v]) => v === 'hecha').map(([k]) => k), puestaPorLaPersona: puestaPorLaPersona(s.f) });
  if (!e) return null;
  const marcada = (opcionTocada?.fecha === s.f && e.opciones.find(o => o.clave === opcionTocada.clave)) || e.opciones[0];
  return { ...e, marcada };
}

/** Las dos opciones de hoy, una al lado de la otra. Con una sola no hay nada que elegir: queda el título de siempre. */
function opcionesHoyHtml(e) {
  if (!e || e.opciones.length < 2) return '';
  return `<div class="hoy-opciones" role="radiogroup" aria-label="Qué entrenas hoy">${e.opciones.map(o => `<button type="button" class="hoy-opcion" role="radio" aria-checked="${o === e.marcada}" data-opcion-hoy="${esc(o.clave)}">
      <small>${esc(o.nota)}</small><strong>${esc(o.foco)}</strong></button>`).join('')}</div>`;
}

export function vistaEntrenar(ir, { armarPlan = null } = {}) {
  if (armarPlan) armarPlanDesdeEntrenar = armarPlan;
  // El cardio de siempre, si hoy no trae: al ponerlo se vuelve a dibujar con él.
  ponerCardioHabitual().then(puso => { if (puso && document.getElementById('vista-entrenar')) vistaEntrenar(ir); }).catch(() => {});
  const s = estadoHoy(), eleccion = eleccionDeHoy(s), marcada = eleccion?.marcada;
  const feed = modeloFeed();
  // La pantalla se dibuja con el plan como quedaría con la opción marcada: hoy y la lista de la semana dicen lo mismo.
  const plan = marcada?.plan || E.plan;
  if (marcada) s.dia = sesionDe(plan, s.f);
  if (!esAparte(s.dia)) recordarMarcada(s.f, marcada?.foco);
  // Esta semana; si ya no le queda ninguna sesión por delante (o el plan parte la próxima), la próxima.
  let [desde, hasta] = semanaDe(s.f), cual = 'esta semana';
  if (!(plan?.dias || []).some(d => d.fecha >= s.f && d.fecha <= hasta)) {
    const sig = new Date(hasta + 'T12:00:00Z'); sig.setUTCDate(sig.getUTCDate() + 1);
    [desde, hasta] = semanaDe(sig.toISOString().slice(0, 10)); cual = 'la próxima semana';
  }
  const semana = (plan?.dias || []).filter(d => d.fecha >= desde && d.fecha <= hasta);
  const sups = checklist(E.suplementos, E.tomas, s.f, ahora());
  const fecha = new Date(s.f + 'T12:00:00Z').toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  // Al volver de una pausa primero se decide cómo retomar: hasta entonces no se ofrece armar el bloque siguiente.
  const pausa = s.enCurso ? '' : avisoPausa();
  $('app').innerHTML = `<div id="vista-entrenar">
    <h1 class="sr-only">Hoy</h1>
    ${entradaAnioHtml({ enCurso: s.enCurso })}
    <span class="sobretitulo">${esc(fecha)}</span>
    ${propuestasHtml({ enCurso: s.enCurso })}
    ${pausa}
    ${s.enCurso ? '' : avisoRepartoViejo()}
    ${hoyHtml(s, eleccion)}
    ${cumplimientoHtml(s)}
    ${filaHistoriasHtml()}
    <div class="entrenar-herramientas"><button type="button" class="boton" id="sesion-vacia">Sesión vacía</button></div>
    <section class="carpeta-rutinas entrenar-semana">
      <button type="button" class="carpeta-cab" id="carpeta-plan" aria-expanded="${planAbierto}">${icono('flecha', `icono carpeta-flecha${planAbierto ? ' abierta' : ''}`)}<span>Tu plan, ${cual} (${semana.length})</span></button>
      ${planAbierto ? `<ul class="rutinas">${semana.map(d => rutinaHtml(d, s)).join('') || '<li class="pequeno suave">Esta semana no tiene sesiones.</li>'}</ul>` : ''}
    </section>
    ${D().mensaje_alerta ? `<div class="aviso ${D().alerta === 'bloqueo' ? 'alerta' : 'ojo'}">${esc(D().mensaje_alerta)}</div>` : ''}
    ${avisoCheckin()}
    ${avisoDescargaCorto()}
    ${mesHtml(s.f)}
    ${sups.length ? `<section class="tarjeta"><h3>Suplementos</h3><ul class="lista-check">${sups.map(x => `<li class="${x.estado}"><button type="button" class="check" data-toma="${x.suplemento_id}" ${x.estado === 'tomada' ? 'disabled aria-pressed="true"' : 'aria-pressed="false"'} aria-label="Marcar ${esc(x.nombre)} como tomado">${x.estado === 'tomada' ? '✓' : ''}</button><span>${esc(x.nombre)}${x.dosis ? ` · ${esc(x.dosis)}` : ''}</span><span class="suave pequeno">${x.hora || ''}${x.estado === 'atrasada' ? ' · atrasado' : ''}</span></li>`).join('')}</ul></section>` : ''}
    ${feedHtml(feed)}
  </div>`;
  const raiz = $('vista-entrenar');
  enlazarEntradaAnio(raiz);
  // Lo que se hace con la sesión a la vista (empezarla, entrar, ajustarla, moverla) primero la deja puesta en el plan.
  // false si el plan no se puede cambiar ahora (ya se avisó): así no parte otra sesión que la que se ve.
  const fijar = () => !marcada?.movidas.length || E.plan === marcada.plan || ponerSesionElegida(marcada);
  raiz.querySelectorAll('[data-opcion-hoy]').forEach(b => b.onclick = () => {
    if (b.dataset.opcionHoy === marcada.clave) return;
    opcionTocada = { fecha: s.f, clave: b.dataset.opcionHoy };
    vistaEntrenar(ir);
    document.querySelector('.hoy-opcion[aria-checked="true"]')?.focus({ preventScroll: true });
  });
  $('hoy-saltar')?.addEventListener('click', () => avisarQueNoVoy(s.f, () => vistaEntrenar(ir)));
  $('abrir-graficos').onclick = () => ir('progreso', { desde: 'entrenar' });
  $('descartar-en-entrenar')?.addEventListener('click', ev => descartarSesion({ volver: ev.currentTarget, alDescartar: () => vistaEntrenar(ir) }));
  raiz.querySelector('[data-volver-al-dia]')?.addEventListener('click', () => volverAlDia(s.f, () => vistaEntrenar(ir)));
  enlazarPropuestas(raiz, () => vistaEntrenar(ir));
  enlazarFeed(raiz, ir, () => vistaEntrenar(ir), feed);
  raiz.querySelectorAll('[data-ir-sesion]').forEach(b => b.onclick = () => { if (!fijar()) return; if (b.hasAttribute('data-reanudar')) reanudarSesion(s.f); ir('hoy', { sesion: true, ...(b.dataset.irSesion ? { ej: b.dataset.irSesion } : {}) }); });
  // "Cambiar" en la lista de ejercicios lleva al banco para reemplazarlo (máquina ocupada), como ⋯ Reemplazar.
  $('hoy-ajustar-tiempo')?.addEventListener('click', ev => { if (!fijar()) return; abrirTiempo({ volver: ev.currentTarget, alCambiar: () => vistaEntrenar(ir),
    cambiar: id => ir('banco', { desde: 'hoy', despues: null, reemplazar: { id, fecha: hoy() } }) }); });
  $('hoy-mi-semana')?.addEventListener('click', ev => elegirSesionDeMiSemana({ volver: ev.currentTarget, alCambiar: () => vistaEntrenar(ir) }));
  $('hoy-otra-sesion')?.addEventListener('click', ev => elegirSesionDeHoy({ volver: ev.currentTarget, alCambiar: () => vistaEntrenar(ir), alVacia: () => proponerSesionVacia({ ir, alCambiar: ids => { empezarHoy(); ir('hoy', { sesion: true, ej: ids?.[0] }); } }) }));
  // La persona elige el día: antes marcaba una falta y la sesión podía quedar fuera de la semana.
  $('hoy-mover')?.addEventListener('click', ev => { if (!fijar()) return; elegirDiaPara(hoy(), { volver: ev.currentTarget, alCambiar: () => vistaEntrenar(ir) }); });
  $('hoy-deshacer')?.addEventListener('click', () => { opcionTocada = null; deshacerCambioDeHoy(() => vistaEntrenar(ir)); });
  // Las historias de la semana, el mes y el año (app/historias.js): al cerrar, el anillo deja de estar nuevo.
  raiz.querySelectorAll('[data-historia]').forEach(b => b.onclick = () => abrirPorId(b.dataset.historia, { volver: b, alCerrar: () => vistaEntrenar(ir) }));
  raiz.querySelectorAll('[data-empezar-hoy]').forEach(b => b.onclick = () => {
    if (!fijar()) return;
    const empezar = desde => {
      empezarHoy(); ir('hoy', { sesion: true });
      // El botón vuela hasta Terminar en la cabecera de la sesión (app/movimiento.js).
      volarAlDestino(desde, document.querySelector('#vista-hoy .cab-sesion-principal'), { lista: document.querySelectorAll('#vista-hoy .ejercicios-hoy > li') });
    };
    // Si hoy cambió algo, primero se cuenta qué y por qué; sin novedades se entra directo.
    const novedades = novedadesDeHoy(s.dia);
    if (!novedades) return empezar(b.getBoundingClientRect());
    mostrarAntes({ dia: s.dia, novedades, volver: b, alEmpezar: empezar, alCambiar: () => ir('miplan', { panel: 'tu-semana' }) });
  });
  // Hoy sin sesión y con ganas de entrenar: elegir aquí mismo, sin pasar por el chat (antes mandaba un mensaje al coach).
  $('entrenar-igual')?.addEventListener('click', ev => elegirSesionDeHoy({ volver: ev.currentTarget, alCambiar: () => vistaEntrenar(ir), alVacia: () => proponerSesionVacia({ ir, alCambiar: ids => { empezarHoy(); ir('hoy', { sesion: true, ej: ids?.[0] }); } }) }));
  $('sesion-vacia').onclick = () => proponerSesionVacia({ ir, alCambiar: ids => { empezarHoy(); ir('hoy', { sesion: true, ej: ids?.[0] }); } });
  raiz.querySelectorAll('[data-elegir-cardio]').forEach(b => b.onclick = () => elegirCardio({ volver: b, alCambiar: () => ir('hoy', { sesion: true }) }));
  const cerrarMes = () => { const d = new Date(s.f.slice(0, 8) + '01T12:00:00Z'); d.setUTCDate(0); E.mesCelebrado = d.toISOString().slice(0, 7); guardar(); };
  $('mes-listo')?.addEventListener('click', () => { cerrarMes(); vistaEntrenar(ir); });
  $('mes-ver')?.addEventListener('click', () => { cerrarMes(); ir('progreso'); });
  $('abrir-revision')?.addEventListener('click', () => ir('coach', { revisar: true }));
  raiz.querySelectorAll('[data-ir-checkin]').forEach(b => b.onclick = () => ir('checkin', b.dataset.irCheckin));
  raiz.querySelectorAll('[data-ir-semana]').forEach(b => b.onclick = () => ir('semana'));
  enlazarPausa(() => vistaEntrenar(ir));
  raiz.querySelector('[data-reparto-viejo]')?.addEventListener('click', () => armarPlanDesdeEntrenar?.());
  raiz.querySelector('[data-reparto-viejo-no]')?.addEventListener('click', () => {
    E.ajustesSesion = { ...(E.ajustesSesion || {}), repartoViejoVisto: E.plan.inicio }; guardar(); vistaEntrenar(ir);
  });
  $('carpeta-plan').onclick = ev => plegarCarpeta(ev.currentTarget, () => { planAbierto = !planAbierto; vistaEntrenar(ir); $('carpeta-plan')?.focus(); });
  // Hacer hoy otra sesión de la semana: el entrenador muestra cómo queda y pregunta (mover o intercambiar los días).
  raiz.querySelectorAll('[data-traer]').forEach(b => b.onclick = () => {
    // La lista muestra el plan con la opción marcada: de vuelta a la fecha que esa sesión tiene hoy en el plan.
    const de = marcada?.movidas.find(m => m.a === b.dataset.traer)?.de ?? b.dataset.traer;
    if (de === s.f) { opcionTocada = { fecha: s.f, clave: eleccion.opciones.find(o => o.delPlan)?.clave }; vistaEntrenar(ir); return; }
    const accion = sesionDe(E.plan, s.f) ? { tipo: 'intercambiar', fechas: [s.f, de] } : { tipo: 'mover', de, a: s.f };
    proponer(accion, { titulo: `Hacer hoy ${sesionDe(E.plan, de)?.foco || 'esta sesión'}`, volver: b, alCambiar: () => ir('hoy', { sesion: true }) });
  });
  raiz.querySelectorAll('[data-toma]').forEach(b => b.onclick = () => {
    E.tomas.push({ suplemento_id: b.dataset.toma, fecha: s.f, hora: ahora().slice(11) });
    guardar();
    if (nube.conectado()) nube.registrarToma(b.dataset.toma, s.f, ahora().slice(11)).catch(() => {});
    vistaEntrenar(ir);
  });
  mostrarMensaje();
}
