// Vista Hoy, como en Hevy: check-in de bienestar, suplementos y la sesión del día con los músculos que entrenas (con
// sus imágenes), "Ajustar hoy" (poco tiempo, cansancio, no puedo, otra opción, dolor: siempre pregunta antes de cambiar) y
// cada ejercicio con su miniatura, su ficha (cómo se hace y por qué), el menú ⋯ y la tabla de series: tipo
// (calentamiento, normal, al fallo, drop set), lo de la vez anterior, cronómetro de descanso y superseries.
import { conNombres } from '../nucleo/series-retiradas.js';
import { datoCambiado, cicloCambiado } from './datos-nube.js';
import { E, guardar, guardarPronto, R, D, C, K, indice, hoy, ahora, esc, $, fechaCorta, ctxNucleo, escala, opcionesRadio, chk, cambiarPlan, recordarReemplazo, recordarOrden, subirRespuestas, numero, coma, mostrarMensaje, avisar, unidadPeso, enUnidad, aKilos, peso, volumenTexto, seriesTexto, modoEjemplo } from './comun.js';
import { estadoDelPlan } from '../nucleo/registrado.js';
import { sesionesPorRevisar } from '../nucleo/sin-registro.js';
import { recordsDeSerie, recordAlAlcance, textoRecordAlAlcance } from '../nucleo/records.js';
import { nombrePrincipal, esAsistido, conLastre, sinCargaExterna, tieneEquipo, comoLastre, PASO_LASTRE } from '../nucleo/catalogo.js';
import { propuestaNivel, subirNivel, OPCIONES_NIVEL } from '../nucleo/siguiente-nivel.js';
import { sufijo, porReps, camposGuardados, modoCardio, relojTexto, leerReloj } from '../nucleo/unidades.js';
import { evaluarDia, ajustarSesion, TEXTO_RECOMENDACION } from '../nucleo/bienestar.js';
import { cicloActivo, estadoCiclo, registrarInicio, NOMBRE_FASE, SINTOMAS } from '../nucleo/ciclo-menstrual.js';
import { discosPorLado, discosDisponibles, BARRAS_KG, BARRAS_LB } from '../nucleo/discos.js';
import { checklist } from '../nucleo/suplementos.js';
import { sesionDe } from '../nucleo/agenda.js';
import { incrementoPara, cargaSugerida, registrosParaCarga, prescripcion, repsObjetivo, lugaresDe, conDosMancuernas, deMaquina, delMismoLugar } from '../nucleo/motor-plan.js';
import { prioridadEsfuerzo, consejoSerie } from '../nucleo/series.js';
import { faseSemana } from '../nucleo/mesociclo.js';
import { ajusteDelDia, previasDeHoy } from '../nucleo/fatiga-sesion.js';
import { redDePeso } from '../nucleo/red-peso.js';
import { pesoDePartida, textoPartida, textoPrimeraVez } from '../nucleo/peso-partida.js';
import { sesionViva, aplicarViva } from '../nucleo/sesion-viva.js';
import { mismoMovimiento } from '../nucleo/movimientos.js';
import { restanAceptar, contarSegundo, huellaAjuste, ajusteVigente, pendienteAlDia } from '../nucleo/cuenta-viva.js';
import { alternativas } from '../nucleo/checkin.js';
import { lugarDeSesion, puedeElegirLugar, elegirLugar, sinEquipoEn } from '../nucleo/lugar-sesion.js';
import { filasTrasAjuste, ajustarTiempo, hechasDelDia, duracionReal, minutosRestantes, resumenSesion, recorteGrande, rechazosDeTiempo, RECHAZOS_PARA_CALLAR } from '../nucleo/tiempo-sesion.js';
import { factorRitmo, minutosDe as minutosARitmo, textoRitmo, accesoriosHoy, topeSeriesHoy } from './ritmo.js';
import { descansosDeSesion, paraGuardar as descansosParaGuardar } from '../nucleo/descansos.js';
import { TIPOS_SERIE, tipoDe, etiquetas, cuantasFilas, anterior, cifras, tipoParaGuardar, tipoConEsfuerzo } from '../nucleo/registro.js';
import { seriesAnotadas } from '../nucleo/semanal.js';
import { avisoCheckin } from './checkin.js';
import { avisoDescargaCorto } from './temporada.js';
import { subirACuenta } from './cola.js';
import { marcarPorCerrar } from './cierre-sesion.js';
import { iniciarDescanso, detenerDescanso, detenerDescansoDe, hayDescanso, iniciarTramos, avisoViva, pausarDescanso, seguirDescanso, reponerDescanso } from './descanso.js';
import { ejercicioDeNota } from '../nucleo/cambio-por-nota.js';
import { dependeDeMaquina, enMaquina, ultimaMaquina, nombreMaquina, calzaCon, maquinaEn } from '../nucleo/maquinas.js';
import { abrirMaquinas, maquinas, nombresMaquinas } from './maquinas-ui.js';
import { admiteUnBrazo, modoDeMano, muestraMitad, sinUnBrazo, diciendoTotal, kgVisto, kgTotal, MARCA_TOTAL } from '../nucleo/brazos.js';
import { cargaDeManos, conLasDosManos } from '../nucleo/manos.js';
import { porLados, comoUnaSerie, ladoDebil } from '../nucleo/lados.js';
import { ESCALERAS, NIVEL_INICIAL, nivelDeEscalera, anotarEscalera, pasoDeEscalera } from '../nucleo/escaleras-calentamiento.js';
import { cierreEjercicioHtml, esCierre } from './cierre-ejercicio.js';
import { celebrarAlDibujar, enlazarCierres } from './cierre-animacion.js';
import { tramosDePaso, tramosDeCardio, seriesDeCalentamiento, descansoCalentamiento, rangoDescansoCalentamiento, modoCalentamiento, textoCalentamientoCorporal, CAMBIO_DE_LADO_SEG } from '../nucleo/calentamiento.js';
import { descansoDelPlan, descansoTipico, baseCalentamiento } from '../nucleo/descanso-ejercicio.js';
import { seriesFuera, rescatarSeriesFuera } from '../nucleo/plan-al-sincronizar.js';
import { calentamientoDeSesion, minutosCalentamiento, partePaso, aproximacionesDelPlan, conAproximaciones, nivelesAproximacion, zonasDeSesion } from '../nucleo/calentamiento-sesion.js';
import { estiramientoArmado, estiramientoPendiente } from './estiramiento-hoy.js';
import { pasoEstiramiento, musculoEstiramiento, NIVEL_INICIAL_ESTIRAMIENTO } from '../nucleo/estiramiento-sesion.js';
import { articulacionesBloqueadas } from '../nucleo/catalogo.js';
import { comprobacionHoy, comprobaciones, punteria, textoComprobacion } from '../nucleo/comprobacion-rir.js';
import { tecnicaPendiente, avisoTecnica } from '../nucleo/tecnica-primero.js';
import { tecnicaDe } from '../nucleo/ficha.js';
import { sumarDias } from '../nucleo/agenda.js';
import { senalesSobrecarga } from '../nucleo/sobrecarga.js';
import { actualizarPantalla } from './pantalla.js';
import { abrirHoja, abrirMenu } from './hoja.js';
import { grupos, unir, separar, deshacer, copiarSuperseries, despuesDeSerie, etiquetaSuperserie } from '../nucleo/superseries.js';
import { icono } from './iconos.js';
import { miniatura } from './imagenes.js';
import { NOMBRE_MUSCULO, lista, mayuscula, imagenesMusculos } from './musculos.js';
import { seguir, abrirAjustarHoy, elegirSesionDeMiSemana, ultimoCambioDeHoy, deshacerCambioDeHoy } from './cambios-ui.js';
import { abrirTiempo, etiquetaTiempo, firmaDe, volverAlPlan, ajustableHoy, soloCardioHoy } from './tiempo-ui.js';
import { abrirCalculadoras } from './herramientas-coach.js';
import { preguntaCardio } from './cardio-guardar-ui.js';
import { celebrarPremio, cuentaCardio, cuentaPasos, premiosCardioHtml, recordCardioHoy, abrirRachaCardio } from './premios-ui.js';
import { aplicarOpcion } from '../nucleo/coach.js';
import { nombreAsistente, asistenteActual, imagenAsistente } from './cuestionario.js';
import { capasAsistente } from '../nucleo/asistente-capas.js';
import * as nube from './nube.js';
import { descansoHtml, sesionCompletaHtml } from './estados-visuales.js';
import { repintarConservando, celebrar, sinMovimiento, entrarPaso, selectorDe, destacar, entrarFila, girarNumero, chispas, voltearEjercicio } from './movimiento.js';
import { activarTecladoSeries } from './teclado-series.js';
import { mandarAlCoach } from './coach-ui.js';
import { abrirChatEjercicio, resumenHiloHtml } from './chat-ejercicio.js';
import { mensajeNotaEjercicio, respuestaDeNota, idsConNota, pesoParaTabla } from '../nucleo/nota-al-coach.js';
import { mensajeSesionCoach } from './resumen.js';
import { notasDeSesionTexto, huellaNotas } from '../nucleo/revision-semanal.js';
import { msActivos, minutosAlGuardar, alternarPausa, inicioPara } from '../nucleo/duracion-sesion.js';
import { editarDuracionGuardada, camposDuracionHtml, enlazarCamposDuracion, errorDuracion } from './duracion-sesion.js';
import { mostrarMedalla } from './medalla.js';
import { montarAnimaciones } from './animacion-ui.js';
import { animacionDePaso, ejercicioDelPaso } from '../nucleo/animaciones.js';
import { modoEsfuerzo, escalaDe, aRpe, deRpe, rpeDeSerie, textoEsfuerzo, significado, rpeDelPlan } from '../nucleo/esfuerzo.js';
import { enlazarOrdenArrastre } from './ordenar-arrastre.js';
import { editarSesion } from '../nucleo/editar-sesion.js';
import { proponerEdicion, ordenarSesion } from './editar-sesion-ui.js';
import { aplicarTamanoTexto } from './tamano-texto.js';
import { enlazarDeslizarSeries } from './deslizar-serie.js';
import { protegerDialogo } from './modal.js';
import { ofrecerAccion } from './deshacer-ui.js';
import { ordenFijoDe } from '../nucleo/orden-fijo.js';
import { siguienteSerie } from '../nucleo/siguiente-serie.js';
import { pesoSiguiente, ajusteVale, rangoPedido, consejoVisible } from '../nucleo/proximo-peso.js';
import { fechaSesionActiva } from '../nucleo/sesion-activa.js';
import { serieCompleta } from '../nucleo/serie-completa.js';
import { errorEscrito, esMismoToque } from '../nucleo/serie-escrita.js';
import { ilustracionesCalentamiento } from '../nucleo/imagenes-calentamiento.js';
import { IMAGENES, TECNICA } from './comun.js';
import { faltaEnLaSemana } from '../nucleo/sesion-a-medias.js';
import { elegirCardio } from './cardio-ui.js';
import { abrirMetaCardio, proximaMeta } from './meta-cardio.js';
import { registroCardio, esEscalera, cardioDeTexto, esDeCardio, cardioDelDia, sinRitmo } from '../nucleo/cardio.js';
import { metaCardio } from '../nucleo/progreso-cardio.js';
import { esAparte, esDelDia, guardadaEnDia, anotadoAparte, cerrarAparte, marcaAparte } from '../nucleo/dia-aparte.js';
import { dibujoVigente, figuraEjercicio, hayImagen, imagenVigente, srcMiniatura } from './imagenes.js';
import { abrirAjustesSesion, ajuste } from './ajustes-sesion.js';
import { cuerpoHtml, intensidades } from './cuerpo.js';


const app = () => $('app');
/**
 * Arrastrar cambia solo el orden de hoy. Con un toque queda para siempre en ese día de la semana: en lo que falta del
 * bloque y en los planes nuevos (nucleo/orden-fijo.js). Sin tocar nada, la próxima vez vuelve el orden del plan.
 */
function ofrecerSiempreAsi(f, repintar) {
  const dia = E.plan?.dias.find(d => d.fecha === f);
  const ids = (dia?.ejercicios || []).map(e => e.ejercicio_id).filter(Boolean);
  if (!dia?.plantilla || E.plan.libre || ids.length < 2 || ordenFijoDe(R(), dia.plantilla).join() === ids.join()) return;
  ofrecerAccion(`Orden de hoy guardado. ¿Lo dejo así en cada ${dia.foco}?`, 'Siempre así', async () => {
    const r = editarSesion({ tipo: 'ordenar', orden: ids, alcance: 'adelante' }, { ...ctxNucleo(), hoy: f, registro: E.registro, sesiones: E.sesiones });
    if (r.error) return avisar(r.error);
    recordarOrden(dia.plantilla, ids, nube);
    const aviso = r.siguientes ? await cambiarPlan(r.plan, `Orden fijo en ${dia.foco}.`, nube) : null;
    E.mensaje = null; guardar();
    avisar(aviso || `Listo: ${dia.foco} irá siempre en este orden. Se quita en Plan, Ejercicios.`);
    repintar();
  });
}
/** Lo que quedó sin hacer en la semana (una sesión hecha en parte), en una línea al abrir la sesión que tiene espacio. No cambia nada. */
function faltaSemanaHtml(plan, f) {
  if (enCurso(f)) return '';
  const r = faltaEnLaSemana(plan, E.sesiones, f, { hoy: f, marcas: E.marcasPlan || {}, indice });
  return r ? `<p class="aviso-semana pequeno" role="note">${esc(r.texto)}</p>` : '';
}

let desmarcada = null; // la última serie desmarcada, {clave, t}: volver a marcarla al tiro es una corrección (marcarSerie)
let ultimaMarca = null; // la última marca tocada, para no contar dos veces un doble toque (nucleo/serie-escrita.js)
// Cada llegada desde el banco se anima una vez: repintar la pantalla con lo mismo no la repite.
const volteados = new WeakSet();
export function vistaHoy(ir, extra) {
  liberarDialogo?.(); liberarDialogo = null;
  const f = fechaSesionActiva(E, hoy());
  const plan = E.plan;
  if (!plan || plan.bloqueado) return ir('inicio');
  const dia = sesionDe(plan, f);
  if (dia) { ponerAproximaciones(dia, f); completarInicio(dia, f); }
  const b = E.bienestar[f];
  const proxima = plan.dias.find(d => d.fecha > f);
  // Lo registrado (en la app o importado de Hevy) dice qué sesión del plan se hizo y qué quedó pendiente.
  const reg = estadoDelPlan(plan, E.sesiones, { hoy: f, marcas: E.marcasPlan || {} });
  const hechaEnHevy = Boolean(dia) && !dia.libre && dia.foco !== 'Sesión libre' && reg.hoy.de === f && Boolean(reg.porDia.get(f)?.sesion?.origen);
  // La sesión es una pantalla aparte, como en Hevy: sin sesión para hoy (descanso) o ya registrada en Hevy, Entrenar.
  if (!dia || (hechaEnHevy && !extra?.sesion && !enCurso(f))) return ir('entrenar');
  document.body.classList.add('en-sesion');
  app().innerHTML = `<div id="vista-hoy" class="pantalla-sesion">
    ${cabSesionHtml(dia)}
    ${pasosAbierta?.fecha === f ? pantallaPasosHtml(dia, f) : ''}
    ${hechaEnHevy ? registradoHoyHtml(reg, dia, f, proxima) : ''}
    ${bienestarHtml(f, b, dia)}
    ${faltaSemanaHtml(plan, f)}
    ${sesionHoy(dia)}
    ${barraPausaHtml(f)}
  </div>`;
  aplicarTamanoTexto();
  enlazar(ir, dia);
  liberarDialogo = protegerDialogo($('pantalla-pasos'));
  montarAnimaciones(app(), caja => animacionDePaso({ name: caja.dataset.pasoNombre, clave: caja.dataset.pasoClave, agregar_id: caja.dataset.pasoEj }));
  document.getElementById('abrir-revision')?.addEventListener('click', () => ir('coach', { revisar: true }));
  actualizarPantalla(); // al empezar o al marcar la primera serie se pide la pantalla encendida; al guardar, se suelta
  mostrarMensaje();
  correrSolapa();
  // Al volver de la ficha de un ejercicio, la pantalla queda en ese ejercicio.
  if (extra?.ej) requestAnimationFrame(() => document.getElementById(`ej-${extra.ej}`)?.scrollIntoView({ block: 'center' }));
  // Llega de cambiar un ejercicio en el banco: el nombre viejo se va y entra el nuevo (app/movimiento.js).
  if (extra?.ej && extra.cambiado && !volteados.has(extra)) {
    volteados.add(extra);
    requestAnimationFrame(() => voltearEjercicio(document.getElementById(`ej-${extra.ej}`), extra.cambiado));
  }
  celebrarSiSeCompleto(f);
}

// Por lados, la columna de repeticiones es angosta y "10 a 15" no cabe en una línea (Francisco, 3 de diciembre de 2026:
// "no dice ni 15"). Ahí el rango va en dos líneas ("10 a" y "15") sobre el campo vacío; al escribir desaparece.
const enCeldaRango = (si, input, e) => (si
  ? `<span class="celda-rango">${input}<span class="rango-dos" aria-hidden="true"><span>${esc(e.reps_min)} a</span><span>${esc(e.reps_max)}</span></span></span>`
  : input);

/** Si hay un ajuste de tiempo por decidir, la pantalla va a él y no al ejercicio: cambia la sesión entera y tiene que
 *  verse (propuestaTiempo). @returns true si fue. */
function irAlAjustePendiente(f) {
  if (E.vivaPend?.[f]?.tipo !== 'tiempo') return false;
  const aviso = document.querySelector('[data-viva-pendiente]');
  if (!aviso) return false;
  aviso.scrollIntoView({ block: 'center', behavior: sinMovimiento() ? 'auto' : 'smooth' });
  return true;
}

/** De verdad a la vista: la pantalla encendida y, en el centro del botón, el botón (ni la cabecera, ni una hoja encima,
 *  ni fuera de la pantalla). */
function aLaVista(boton) {
  if (!boton || document.visibilityState !== 'visible') return false;
  const r = boton.getBoundingClientRect(), el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return Boolean(el) && (el === boton || boton.contains(el));
}

/** Con la sesión empezada, al llegar a Hoy la pantalla queda en el ejercicio que se está haciendo: el de la serie que
 *  sigue a la última marcada. Sin series marcadas, Hoy parte arriba. */
export function irAlEjercicioEnCurso() {
  const f = fechaSesionActiva(E, hoy()), dia = sesionDe(E.plan, f);
  if (!dia || !enCurso(f)) return;
  if (irAlAjustePendiente(f)) return;
  const sigue = siguienteSerie(dia, dia.ejercicios.map((e, k) => filasDe(f, e, k)));
  if (!sigue) return;
  const control = document.querySelector(`#vista-hoy [data-hecho="${CSS.escape(sigue.ejercicioId)}"][data-i="${sigue.filaIndice}"]`);
  control?.closest('.serie-contenedor')?.scrollIntoView({ block: 'center', behavior: sinMovimiento() ? 'auto' : 'smooth' });
  control?.focus({ preventScroll: true });
}

/** La serie recién marcada: el visto se dibuja, la fila toma su color y la barra de avance crece desde donde estaba.
 *  Solo esa serie y una vez: el próximo repintado ya no trae la clase. */
function serieRecienMarcada(id, i, anchoAntes) {
  const check = document.querySelector(`#vista-hoy [data-hecho="${CSS.escape(id)}"][data-i="${i}"]`);
  check?.classList.add('recien');
  check?.closest('.serie')?.classList.add('recien');
  const barra = document.querySelector('#avance .medidor i');
  if (barra && !sinMovimiento() && barra.style.width !== anchoAntes) barra.animate([{ width: anchoAntes }, { width: barra.style.width }], { duration: 280, easing: 'cubic-bezier(.2,.7,.3,1)' });
}

// La sesión completa se celebra una sola vez: al pasar de series pendientes a todas hechas en esta misma pantalla.
// Abrir la app con la sesión ya completa, repintar, volver de una ficha o guardar de nuevo no la repiten.
let completaAntes = null;
const celebradas = new Set();
function celebrarSiSeCompleto(f) {
  const tarjeta = document.querySelector('#vista-hoy .sesion-completa');
  const ahora = { fecha: f, completa: Boolean(tarjeta) };
  const recien = ahora.completa && completaAntes?.fecha === f && !completaAntes.completa && !celebradas.has(f);
  completaAntes = ahora;
  if (!recien) return;
  celebradas.add(f);
  celebrar(tarjeta, tarjeta.querySelector('.estado-personaje'), capasAsistente(asistenteActual(), IMAGENES));
  // La tarjeta aparece sobre "Terminar sesión": si el botón queda fuera de la pantalla, se acerca hasta verlo.
  requestAnimationFrame(() => {
    const b = document.getElementById('terminar')?.getBoundingClientRect();
    if (b && b.bottom > innerHeight - 90) document.getElementById('terminar').scrollIntoView({ block: 'center', behavior: sinMovimiento() ? 'auto' : 'smooth' });
  });
}

/** Sesiones de los últimos 7 días sin registro: un aviso corto que abre la revisión en el Coach (ahí se responde). */
function avisoSinRegistro(f) {
  const n = sesionesPorRevisar(E.plan, E.sesiones, { hoy: f, marcas: E.marcasPlan || {}, despues: E.revisarDespues || {} }).length;
  if (!n) return '';
  return `<button type="button" class="aviso-revision" id="abrir-revision">${icono('calendario')}<span><strong>${n === 1 ? 'Una sesión sin registro' : `${n} sesiones sin registro`}</strong><small>¿La${n === 1 ? '' : 's'} hiciste? Revisar en el Coach</small></span>${icono('flecha', 'icono aviso-revision-flecha')}</button>`;
}

/** Lo registrado hoy en Hevy (importado): qué sesión del plan fue, sus cifras y lo que viene. */
function registradoHoyHtml(reg, dia, f, proxima) {
  const importadas = reg.hoy.sesiones.filter(s => s.origen && s.origen !== 'ejemplo');
  if (!importadas.length) return '';
  const deDia = reg.hoy.de ? sesionDe(E.plan, reg.hoy.de) : null;
  const series = importadas.flatMap(s => s.series || []);
  const deTrabajo = x => !['calentamiento', 'drop', 'descarga'].includes(x.tipo);
  const trabajo = series.filter(deTrabajo);
  const volumen = trabajo.reduce((a, x) => a + (Number(x.carga_kg) || 0) * (Number(x.reps) || 0), 0);
  const porEj = [];
  for (const x of series) {
    const nombre = indice.porId.get(x.ejercicio_id)?.nombre || x.ejercicio_nombre || 'Ejercicio';
    let g = porEj.find(y => y.nombre === nombre);
    if (!g) porEj.push(g = { nombre, series: [] });
    g.series.push(x);
  }
  const texto = xs => {
    const conReps = xs.filter(x => deTrabajo(x) && x.reps != null);
    const minutos = Math.round(xs.reduce((a, x) => a + (Number(x.duracion_seg) || 0), 0) / 60);
    return [conReps.length ? seriesTexto(conReps) : '', minutos ? `${minutos} min` : ''].filter(Boolean).join(' · ') || 'anotado';
  };
  const nota = deDia && reg.hoy.de !== f ? `Es la del ${fechaCorta(reg.hoy.de)}${dia ? `; la de hoy, ${dia.foco}, sigue abajo` : ''}.`
    : reg.hoy.de === f && proxima ? `Después: ${proxima.foco}, el ${fechaCorta(proxima.fecha)}.` : '';
  return `<section class="tarjeta hecha-hoy">
    <p class="sobretitulo">Hoy · registrada en Hevy${importadas[0].hora ? ` a las ${esc(importadas[0].hora)}` : ''}</p>
    <h3>✓ ${esc(deDia?.foco || importadas[0].titulo || 'Entrenamiento')}</h3>
    <p class="pequeno suave">${trabajo.length} series de trabajo${volumen ? ` · volumen ${esc(volumenTexto(volumen))}` : ''}.${nota ? ` ${esc(nota)}` : ''}</p>
    <details class="extra"><summary>Ver lo que hiciste</summary><ul class="pequeno detalle-h">${porEj.map(g => {
      const cal = g.series.filter(x => x.tipo === 'calentamiento').length;
      return `<li><strong>${esc(g.nombre)}</strong>: ${esc(texto(g.series))}${cal ? ` <span class="suave">(+${cal} de calentamiento)</span>` : ''}</li>`;
    }).join('')}</ul></details>
  </section>`;
}

// "¿Cómo estás hoy?": opcional y plegado desde el inicio. Cada botón guarda al tocarlo (sin "Listo"); con sueño, ánimo
// y energía respondidos se pliega solo y muestra el resumen. Un envío sin respuestas no cuenta.
const PREGUNTAS_B = [
  { campo: 'sueno_horas', texto: 'Dormí', aria: 'Horas que dormiste', opciones: [[5, '5 o menos'], [6, '6 h'], [7, '7 h'], [8, '8 h'], [9, '9 o más']] },
  { campo: 'animo', texto: 'Ánimo', opciones: [[1, 'Muy bajo'], [2, 'Bajo'], [3, 'Normal'], [4, 'Bien'], [5, 'Muy bien']] },
  { campo: 'cansancio', texto: 'Energía', opciones: [[5, 'Agotado'], [4, 'Cansado'], [3, 'Normal'], [2, 'Bien'], [1, 'Fresco']] },
];
const ENFERMO = [['no', 'No'], ['resfrio', 'Resfrío leve'], ['fiebre_o_cuerpo', 'Fiebre o cuerpo cortado']];
const PRINCIPALES = PREGUNTAS_B.map(p => p.campo);
const respondioAlgo = b => Boolean(b) && (PRINCIPALES.some(k => b[k] != null) || (b.enfermo && b.enfermo !== 'no') || Boolean(b.sintomas_ciclo?.length));
let cicloPreguntado = null; // en un día difícil del ciclo, "¿Cómo estás hoy?" se abre sola una vez
let bienestarAbierto = false; // sigue abierto mientras se responde, aunque la vista se vuelva a dibujar
let planHechoAbierto = false; // la sesión del plan ya hecha en Hevy, abierta para anotar algo: no se pliega en cada toque

function resumenBienestar(b) {
  const palabra = (campo, v) => PREGUNTAS_B.find(p => p.campo === campo).opciones.find(([x]) => x === v)?.[1];
  return [
    b.sueno_horas != null && `dormiste ${b.sueno_horas >= 9 ? '9 o más' : b.sueno_horas <= 5 ? '5 o menos' : b.sueno_horas} h`,
    b.animo != null && `ánimo ${palabra('animo', b.animo).toLowerCase()}`,
    b.cansancio != null && `energía ${palabra('cansancio', b.cansancio).toLowerCase()}`,
    b.enfermo && b.enfermo !== 'no' && ENFERMO.find(([v]) => v === b.enfermo)[1].toLowerCase(),
    b.sintomas_ciclo?.length && SINTOMAS.filter(([v]) => b.sintomas_ciclo.includes(v)).map(([, t]) => t.toLowerCase()).join(', '),
  ].filter(Boolean).join(' · ');
}

/** El ciclo dentro de "¿Cómo estás hoy?": en qué día va, "Me llegó" y los síntomas. Solo si se activó. */
function cicloHtml(f, b, dia) {
  const r = R();
  if (!cicloActivo(r)) return '';
  const c = estadoCiclo(r, f);
  const texto = !c ? 'Marca cuándo empezó tu última regla y te digo en qué día vas.'
    : c.hormonal ? 'Con anticonceptivo hormonal no hay fases: si tienes síntomas, márcalos abajo.'
    : `Día ${c.dia}${c.predice ? ` de unos ${c.largo}` : ''}${c.fase ? `, ${NOMBRE_FASE[c.fase]}` : ''}.${c.proxima ? (c.atraso ? ` La regla venía hace ${c.atraso} ${c.atraso === 1 ? 'día' : 'días'}, según lo estimado: si llegó, márcalo.` : ` Próxima regla cerca del ${fechaCorta(c.proxima)}.`) : ''}${c.dificil ? ` Marcaste estos días como difíciles${dia ? ': si hoy te cuesta, márcalo arriba o en los síntomas y te ofrezco la sesión liviana' : ''}.` : ''}`;
  return `<div class="pregunta-b ciclo-b"><span class="pequeno suave">Ciclo</span>
      <p class="pequeno">${esc(texto)}</p>
      <div class="fila-ciclo"><button type="button" class="boton" id="ciclo-hoy">Me llegó hoy</button><label class="pequeno">Otro día <input type="date" id="ciclo-otro" max="${f}" aria-label="Día en que empezó la regla"></label></div>
    </div>
    <div class="pregunta-b"><span class="pequeno suave">Síntomas del ciclo</span><div class="escala-b dos" role="group" aria-label="Síntomas del ciclo">${SINTOMAS.map(([v, t]) =>
      `<button type="button" data-b-sintoma="${v}" aria-pressed="${Boolean(b?.sintomas_ciclo?.includes(v))}">${t}</button>`).join('')}</div></div>
    <p class="pequeno suave">La evidencia no muestra que el ciclo cambie la fuerza en promedio: guíate por cómo te sientes. Lo que marcas aquí queda en este teléfono y, si entraste, en tu cuenta (privado).</p>`;
}

function bienestarHtml(f, b, dia) {
  const hay = respondioAlgo(b);
  if (dia && !hay && cicloPreguntado !== f && estadoCiclo(R(), f)?.dificil) { bienestarAbierto = true; cicloPreguntado = f; }
  const fila = p => `<div class="pregunta-b"><span class="pequeno suave">${p.texto}</span><div class="escala-b" role="group" aria-label="${p.aria || p.texto}">${p.opciones.map(([v, t]) =>
    `<button type="button" data-b-campo="${p.campo}" data-b-valor="${v}" aria-pressed="${b?.[p.campo] === v}"${p.campo === 'sueno_horas' ? ` aria-label="${t.replace(' h', ' horas').replace(' o ', ' horas o ')}"` : ''}>${t}</button>`).join('')}</div></div>`;
  const aviso = hay && dia && b.recomendacion && b.recomendacion !== 'normal' && !b.aviso_visto
    ? `<div class="aviso ojo">${esc(b.motivos?.length ? `Por lo que contaste (${b.motivos.join(', ')}): ` : '')}${esc(TEXTO_RECOMENDACION[b.recomendacion])}
        <div class="fila-botones"><button type="button" class="boton primario" id="aplicar-bienestar">Ajustar la sesión</button><button type="button" class="boton" id="normal-igual">Hacerla normal igual</button></div></div>` : '';
  return `<details class="tarjeta bienestar-caja" id="bienestar-caja"${bienestarAbierto ? ' open' : ''}>
    <summary><span class="bienestar-titulo">${hay ? 'Hoy' : '¿Cómo estás hoy?'}</span><span class="pequeno suave bienestar-sub">${hay ? esc(resumenBienestar(b)) : 'Opcional · 10 segundos'}</span></summary>
    <div class="bienestar-rapido">
      ${PREGUNTAS_B.map(fila).join('')}
      <div class="pregunta-b"><span class="pequeno suave">¿Enfermo?</span><div class="escala-b tres" role="group" aria-label="¿Enfermo?">${ENFERMO.map(([v, t]) =>
        `<button type="button" data-b-campo="enfermo" data-b-valor="${v}" aria-pressed="${(b?.enfermo || 'no') === v && hay}">${t}</button>`).join('')}</div></div>
      ${cicloHtml(f, b, dia)}
      <p class="pequeno suave">Se guarda al tocar. Ajusta la sesión de hoy si hace falta y, con el tiempo, cuándo toca descargar.</p>
    </div>
  </details>${aviso}`;
}

// ── Filas de cada ejercicio ─────────────────────────────────────────────────
const idDe = (e, k) => e.ejercicio_id || `i${k}`;
const deTrabajo = t => t === 'normal' || t === 'fallo';
const filasGuardadas = (f, id) => E.filas?.[f]?.[id] ?? null;
/** Las filas de un ejercicio hoy, sin huecos: las que dejó la persona o, si no tocó nada, las del plan. */
function filasDe(f, e, k) {
  const lista = E.registro[f]?.[idDe(e, k)] || [];
  return Array.from({ length: cuantasFilas(e, lista, filasGuardadas(f, idDe(e, k))) }, (_, i) => lista[i] || {});
}
/** Deja la lista del registro con una fila real por cada fila que se ve (para cambiar tipos, agregar o quitar). */
function materializar(f, e, k) {
  const id = idDe(e, k);
  const lista = ((E.registro[f] ||= {})[id] ||= []);
  const n = cuantasFilas(e, lista, filasGuardadas(f, id));
  lista.length = Math.max(lista.length, n);
  for (let j = 0; j < n; j++) lista[j] ||= {};
  lista.length = n;
  return { lista, n };
}
const fijarFilas = (f, id, n) => { ((E.filas ||= {})[f] ||= {})[id] = n; };
const lugarDe = dia => lugarDeSesion(lugaresDe(R()), dia, E.lugarSesion);
/**
 * Con más de un lugar en el perfil, decir a mano dónde se hace esta sesión. No cambia el plan: cambia con qué se
 * comparan las máquinas, el escalón de peso y el lugar con que se guarda. Si algún ejercicio pide un equipo que ese
 * lugar no tiene, se avisa cuáles son para cambiarlos desde su menú.
 */
function elegirLugarDeHoy(dia, volver, alCambiar) {
  const lugares = lugaresDe(R()).filter(x => x.nombre), actual = lugarDe(dia)?.nombre;
  abrirHoja({
    titulo: '¿Dónde entrenas hoy?', volver,
    nota: 'En las máquinas y poleas, los pesos se comparan con lo que hiciste en ese mismo lugar.',
    opciones: lugares.map(l => ({ valor: l.nombre, icono: icono(l.nombre === actual ? 'visto' : 'casa'), nombre: l.nombre })),
    alElegir: nombre => {
      if (nombre === actual) return;
      E.lugarSesion = elegirLugar(E.lugarSesion, dia.fecha, nombre, lugarDeSesion(lugaresDe(R()), dia, null)?.nombre);
      redGuardada.clear();
      guardar();
      const faltan = sinEquipoEn(lugarDe(dia), dia.ejercicios.map(e => indice.porId.get(e.ejercicio_id)));
      alCambiar();
      avisar(faltan.length
        ? `Hoy en ${nombre}. Ahí no tienes el equipo para ${lista(faltan.map(ej => ej.nombre))}: cámbialos desde su menú.`
        : `Hoy en ${nombre}.`, faltan.length ? 'ojo' : 'neutro');
    },
  });
}
/** Bajo el ejercicio, una línea con lo último que habló con el coach sobre él; tocarla abre la hoja (app/chat-ejercicio.js). */
function respuestaNotaHtml(f, idEj) {
  return resumenHiloHtml(f, idsConNota(idEj, E.vivaHecho?.[f]), idEj);
}
// Mientras alguna nota espera respuesta, se mira el chat y se actualiza solo ese recuadro (sin repintar la sesión,
// para no cortar lo que se está escribiendo).
let vigiaNotas = null;
function vigilarNotas(f, repintar = null) {
  clearInterval(vigiaNotas);
  const esperando = () => (E.chat || []).some((m, k) => m.rol === 'persona' && (m.notaEj?.fecha === f || m.desdeEj?.fecha === f) && (m.porEnviar || E.chat[k + 1]?.rol !== 'coach' || E.chat[k + 1]?.pendiente));
  if (!esperando()) return;
  const conPeso = () => JSON.stringify(Object.keys(pesosDeNotas(f)));
  const antes = conPeso();
  vigiaNotas = setInterval(() => {
    const cajas = document.querySelectorAll('#vista-hoy [data-respuesta-nota]');
    if (!cajas.length) return clearInterval(vigiaNotas);
    cajas.forEach(c => { const h = respuestaNotaHtml(f, c.dataset.respuestaNota); if (c.innerHTML !== h) { c.innerHTML = h; c.classList.add('recien'); } });
    // Llegó una respuesta con "Para la tabla": se repinta para que el peso pase a la tabla como ajuste en vivo, salvo
    // que la persona esté escribiendo (se verá al siguiente dibujo).
    if (repintar && conPeso() !== antes && !document.activeElement?.matches?.('input, textarea')) { clearInterval(vigiaNotas); return repintar(); }
    if (!esperando()) clearInterval(vigiaNotas);
  }, 1200);
}
/**
 * Los pesos que el coach dejó para la tabla en sus respuestas a notas de hoy ("Para la tabla: 34,5 kg × 8"), por
 * ejercicio: {[ejercicio_id]: {kg, reps, indice}}. Antes respondía el peso en el texto y la tabla seguía vacía o con otro.
 */
function pesosDeNotas(f) {
  const out = {};
  for (const m of E.chat || []) {
    if (m.rol !== 'persona' || m.notaEj?.fecha !== f) continue;
    const r = respuestaDeNota(E.chat, m.notaEj);
    const p = r.estado === 'respondida' ? pesoParaTabla(r.texto) : null;
    if (p) out[m.notaEj.id] = { ...p, indice: r.indice };
  }
  return out;
}
/** De dónde sale el peso en gris, en pocas palabras, para que el coach parta de ahí. */
function origenCarga(e, c) {
  if (c.partida) return textoPartida({ ...c.partida, kg: c.kg }).replace(/^Peso de partida [^:]+: sale /, '').replace(/\. Tómalo.*$/, '');
  if (c.fatiga) return 'más liviano por lo que ya hice del mismo músculo hoy';
  if (c.red) return 'el plan pedía más, pero lo bajé a lo levantado hace poco';
  return e.carga_kg != null ? 'del plan' : 'de mis series recientes';
}
/** El primer ejercicio de la sesión con series de trabajo por hacer: ahí va la frase del récord al alcance. */
const esElQueSigue = (dia, f, k) => dia.ejercicios.findIndex((x, j) => filasDe(f, x, j).some(y => !y.hecho && deTrabajo(tipoDe(y)))) === k;
/** La máquina de hoy para un ejercicio (nucleo/maquinas.js): la elegida hoy o la de la última vez. null si no es de máquina. */
function maquinaHoy(id, dia) {
  if (!dependeDeMaquina(indice.porId.get(id)) || modoCardio({ ejercicio_id: id })) return null;
  return E.notas[dia?.fecha]?.[id]?.maquina ?? ultimaMaquina(E.sesiones, id, { hasta: dia?.fecha, lugar: lugarDe(dia)?.nombre });
}
/** Las series que sirven hoy para un ejercicio: mismo lugar (nucleo/motor-plan.js: delMismoLugar) y misma máquina. */
const comparables = (series, id, dia) => enMaquina(delMismoLugar(series, indice.porId.get(id), lugarDe(dia)?.nombre), id, maquinaHoy(id, dia) ?? 1);
const seriesAqui = (id, dia, registro = E.registro) => comparables(seriesAnotadas(E.sesiones, registro), id, dia);
/** Con más de una máquina, el peso según lo levantado en la de hoy; {varias: false} si hay una sola. */
function pesoEnMaquina(e, dia, f) {
  if (!e.ejercicio_id || maquinaHoy(e.ejercicio_id, dia) == null || maquinas(e.ejercicio_id).length < 2) return { varias: false, kg: null };
  return { varias: true, kg: cargaSugerida({ e, ej: indice.porId.get(e.ejercicio_id), lugar: lugarDe(dia), registros: registrosParaCarga(seriesAqui(e.ejercicio_id, dia), e.ejercicio_id, f) }) };
}
/** El ejercicio con el peso que vale en la máquina de hoy, para los consejos y los ajustes en vivo. */
const enSuMaquina = (e, dia, f) => (e.carga_kg != null && pesoEnMaquina(e, dia, f).varias ? { ...e, carga_kg: cargaPlanDe(e, dia, f) } : e);
const deTrabajoFila = x => ['normal', 'fallo'].includes(tipoDe(x));
/** Lo de la vez anterior sirve para el peso en gris si es de las últimas 8 semanas, o con barra o mancuernas. En una
 *  máquina o polea, lo de hace meses puede ser de otra máquina (nucleo/motor-plan.js: deMaquina): la patada de glúteo
 *  mostraba 42,5 kg de junio y salían 18. Se sigue viendo en "Anterior", con su fecha. */
const anteriorSirve = (ej, fechaPrev, f) => !fechaPrev || !deMaquina(ej) || fechaPrev >= sumarDias(f, -56);
const fechaAnterior = (fechaPrev, f) => (fechaPrev && fechaPrev < sumarDias(f, -28) ? new Date(`${fechaPrev}T12:00:00Z`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '') : '');
/**
 * El peso de un ejercicio según el plan o, si el plan no lo trae (recién cambiado o de un plan importado), el que sale
 * de su historial para las repeticiones y la reserva de hoy (nucleo/motor-plan.js: cargaSugerida). Antes se copiaba el
 * de la vez anterior tal cual: en una descarga quedaba el peso de una semana normal, casi al fallo.
 */
// Red de seguridad (nucleo/red-peso.js): si el plan pide mucho más que lo levantado hace poco, hoy parte con lo
// calculado. Se consulta varias veces por dibujo, así que el resultado se guarda mientras no cambien el plan ni el historial.
const redGuardada = new Map();
function redDe(e, dia, f) {
  if (e.carga_kg == null || !e.ejercicio_id || pesoEnMaquina(e, dia, f).varias) return null;
  const lugar = lugarDe(dia);
  const clave = [e.ejercicio_id, f, e.carga_kg, e.reps_min, e.reps_max, e.rir, e.unidad, lugar?.nombre, E.sesiones.length].join('|');
  if (!redGuardada.has(clave)) {
    if (redGuardada.size > 300) redGuardada.clear();
    redGuardada.set(clave, redDePeso({ e, ej: indice.porId.get(e.ejercicio_id), lugar,
      registros: registrosParaCarga(seriesAqui(e.ejercicio_id, dia, {}), e.ejercicio_id, f) }));
  }
  return redGuardada.get(clave);
}
/** "El plan pedía 27,5 kg y lo más pesado de tus últimas sesiones fue 20: parte con 20." */
function textoRed(x, modo = null) {
  const n = kg => coma(enUnidad(kgVisto(kg, modo)));
  return `El plan pedía ${n(x.plan)} ${unidadPeso()}${porCada(modo)} y lo más pesado de tus últimas sesiones fue ${n(x.masPesado)}: parte con ${n(x.kg)}. Si te sobra, sube.`;
}
function cargaPlanDe(e, dia, f) {
  // Con más de una máquina, el peso del plan vale si es de la de hoy. En una recién agregada no se inventa uno.
  const m = pesoEnMaquina(e, dia, f);
  if (m.varias) return m.kg != null && e.carga_kg != null && calzaCon(e.carga_kg, m.kg) ? e.carga_kg : m.kg;
  if (e.carga_kg != null && e.ejercicio_id) return redDe(e, dia, f)?.kg ?? e.carga_kg;
  if (e.carga_kg != null || !e.ejercicio_id) return e.carga_kg ?? null;
  return cargaSugerida({ e, ej: indice.porId.get(e.ejercicio_id), lugar: lugarDe(dia),
    registros: registrosParaCarga(seriesAqui(e.ejercicio_id, dia), e.ejercicio_id, f) }) ?? partidaDe(e, dia, f)?.kg ?? null;
}
/** Los dos lados de cada serie de trabajo de un ejercicio en una sesión guardada (nota del ejercicio), o null. */
function respuestasDeSesion(ejercicioId, fecha) {
  const s = E.sesiones.find(x => x.fecha === fecha && (x.series || []).some(y => y.ejercicio_id === ejercicioId));
  return s?.notas?.find(n => n.ejercicio_id === ejercicioId)?.respuestas || null;
}
function ladosDeSesion(ejercicioId, fecha) {
  return respuestasDeSesion(ejercicioId, fecha)?.lados || null;
}
/** Los segundos que sobraban en cada serie por tiempo de una sesión anterior (van en su nota). */
const sobraDeSesion = (ejercicioId, fecha) => respuestasDeSesion(ejercicioId, fecha)?.sobra || null;
/** Lo que se puede anotar en "Sobra": segundos que se aguantaban de más con buena técnica (el RIR de los isométricos). */
const SOBRAS = [['', '·'], ['0', '0'], ['5', '5'], ['10', '10'], ['20', '20+']];
/**
 * El siguiente nivel de un ejercicio, si toca proponerlo entre series (nucleo/siguiente-nivel.js): la vez anterior y
 * lo hecho hoy, al tope y sobrando. null si ya se eligió algo hoy o no toca.
 */
function nivelHoy(e, filas, previas, dia, nota) {
  if (!e.ejercicio_id || nota?.nivel || !previas?.series?.length) return null;
  const sobraPrev = e.unidad === 'seg' ? sobraDeSesion(e.ejercicio_id, previas.fecha) : null;
  const anterior = previas.series.map((s, i) => ({ ...s, sobra: sobraPrev?.[i] ?? null }));
  const hechas = filas.filter(x => x?.hecho && deTrabajo(tipoDe(x))).map(x => ({ carga_kg: x.kg ?? null, reps: comoUnaSerie(x).reps ?? null,
    rir: x.rpe != null ? 10 - x.rpe : x.rir ?? null, sobra: x.sobra ?? null }));
  return propuestaNivel({ e, ej: indice.porId.get(e.ejercicio_id), indice, anterior, hoy: hechas,
    descarga: dia?.semana != null && dia.semana === E.plan?.semana_descarga });
}
/** "El lado 2 salió 2 menos": qué hacer con eso. */
const textoLadoDebil = (d, seg) => `El lado ${d.lado} ${seg ? 'aguantó' : 'salió'} ${d.diferencia}${seg ? ' s' : ''} menos. ${seg ? `En la siguiente, parte por el lado ${d.lado}.` : `Parte por el lado ${d.lado}; para la próxima, ese lado marca el peso.`}`;
/** De qué es el peso que se ve cuando es la mitad de lo guardado. */
const porCada = modo => ({ uno: ' por brazo', mano: ' por mano' }[modo] || '');
/** Uno o dos brazos hoy (nucleo/brazos.js): lo elegido hoy o, si no, lo de la vez anterior que se eligió. 'mano' si se
 *  trabaja con las dos y la persona anota lo de cada una: se ve la mitad y se guarda el total. */
function brazosHoy(f, e, k) {
  const ej = indice.porId.get(e.ejercicio_id), o = { mancuernas: R()?.mancuernas };
  if (!admiteUnBrazo(ej, o)) return modoDeMano(ej, o);
  return E.notas[f]?.[idDe(e, k)]?.brazos ?? E.ajustesSesion?.brazos?.[e.ejercicio_id] ?? 'dos';
}
/** El peso del plan (en total). Con un brazo, a un total que se pueda repartir: la mitad es un peso que existe. */
function cargaConBrazos(e, dia, f) {
  const base = cargaPlanDe(e, dia, f), k = dia.ejercicios.indexOf(e), hoyB = k < 0 ? null : brazosHoy(f, e, k);
  if (!hoyB || base == null) return base;
  const ej = indice.porId.get(e.ejercicio_id);
  const inc = incrementoPara(ej, lugarDe(dia)) || 5;
  return hoyB === 'uno' && base > 0 ? Math.max(inc, Math.round(base / inc) * inc) : base;
}
// Peso de partida (nucleo/peso-partida.js) cuando ni el plan ni el historial reciente del ejercicio traen uno: de la
// misma máquina hace meses, de otro ejercicio del mismo movimiento o de uno parecido. Antes la casilla quedaba vacía.
const partidaGuardada = new Map();
function partidaDe(e, dia, f) {
  if (e.carga_kg != null || !e.ejercicio_id || pesoEnMaquina(e, dia, f).varias) return null;
  const lugar = lugarDe(dia);
  const clave = [e.ejercicio_id, f, e.reps_min, e.reps_max, e.rir, e.unidad, lugar?.nombre, E.sesiones.length].join('|');
  if (!partidaGuardada.has(clave)) {
    if (partidaGuardada.size > 300) partidaGuardada.clear();
    const ej = indice.porId.get(e.ejercicio_id);
    // Las máquinas de otro gimnasio no sirven (nucleo/motor-plan.js: delMismoLugar).
    const series = seriesAnotadas(E.sesiones, {}).filter(s => !s.lugar || !lugar?.nombre || s.lugar === lugar.nombre || !deMaquina(indice.porId.get(s.ejercicio_id)));
    const desdeHistorial = cargaSugerida({ e, ej, lugar, registros: registrosParaCarga(seriesAqui(e.ejercicio_id, dia), e.ejercicio_id, f) });
    partidaGuardada.set(clave, desdeHistorial != null ? null : pesoDePartida({ e, ej, lugar, series, fecha: f, ejercicios: indice.ejercicios }));
  }
  return partidaGuardada.get(clave);
}
/**
 * La carga de hoy: la del plan, con menos peso si lo ya hecho hoy de otro ejercicio del mismo músculo salió más duro de
 * lo pedido (nucleo/fatiga-sesion.js: ajusteDelDia). Así el press en máquina no parte con el peso de cuando se hace
 * fresco después de una banca casi al fallo, y moverlo en la lista no le cambia el peso.
 */
function cargaHoyDe(e, dia, f) {
  const base = cargaConBrazos(e, dia, f);
  const k = dia.ejercicios.indexOf(e), ej = indice.porId.get(e.ejercicio_id);
  const red = redDe(e, dia, f);
  const partida = partidaDe(e, dia, f);
  if (base == null || k < 0 || !ej || esAsistido(ej)) return { kg: base, fatiga: null, red, partida };
  const a = ajusteDelDia(dia.ejercicios, k, indice.porId, E.registro[f] || {});
  // Además, lo ya hecho del mismo músculo que en la lista va más abajo (subido sobre uno ya hecho, o hecho fuera de
  // orden) también cansa: la carga del plan solo supone lo de arriba (nucleo/fatiga-sesion.js: previasDeHoy).
  const p = previasDeHoy(dia.ejercicios, k, indice.porId, E.registro[f] || {});
  if (a.factor >= 1 && p.factor >= 1) return { kg: base, fatiga: null, red, partida };
  const inc = incrementoPara(ej, lugarDe(dia)) || 2.5;
  // Con esfuerzo de más, hacia abajo como siempre; solo por volumen, al escalón más cercano (como al mover).
  const redondeo = a.factor < 1 ? Math.floor : Math.round;
  const kg = Number(Math.max(inc, redondeo((base * a.factor * p.factor) / inc + 1e-9) * inc).toFixed(2));
  return kg < base ? { kg, fatiga: { ...a, base, porVolumen: p.factor < 1, hechas: p.hechas }, red, partida } : { kg: base, fatiga: null, red, partida };
}
/** Por qué parte más liviano: por lo que ya hiciste del mismo músculo (volumen), porque salió más duro de lo pedido, o
 *  las dos cosas. Solo dice "más duro" cuando lo fue. */
function textoFatiga({ kg, fatiga: x }, modo = null) {
  const duro = x.factor < 1;
  const series = `${coma(x.hechas)} ${x.hechas === 1 ? 'serie' : 'series'}`;
  const porque = x.porVolumen && duro ? `Ya hiciste ${series} del mismo músculo antes que este y te salieron más duras de lo pedido (unos ${coma(x.falta)} de reserva menos)`
    : x.porVolumen ? `Ya hiciste ${series} del mismo músculo antes que este`
    : `Lo que ya hiciste del mismo músculo te salió más duro de lo pedido (unos ${coma(x.falta)} de reserva menos)`;
  return `${porque}: parte con ${coma(enUnidad(kgVisto(kg, modo)))} en vez de ${coma(enUnidad(kgVisto(x.base, modo)))}.`;
}
/**
 * Consejo para la serie siguiente (nucleo/series.js), según reps, esfuerzo y fallo. Solo en las de trabajo.
 * Mira también las series ya hechas hoy y cuántas faltan: así dice cuánto bajar (o subir) y lo deja en gris.
 * Con un brazo, o anotando cada mano, el consejo habla de lo que se ve ("sube a 32,5") y lo que deja en gris se guarda en total.
 * @param alMenos las series que se suponen por hacer aunque no queden: el ajuste que agrega una serie pregunta con 1
 */
function aconsejar(dia, f, e, r, lista = [], i = -1, alMenos = 0) {
  const modo = brazosHoy(f, e, dia.ejercicios.indexOf(e));
  e = enSuMaquina(e, dia, f);
  if (!muestraMitad(modo)) return consejoDe(dia, f, e, r, lista, i, alMenos);
  const mitad = x => (x?.kg != null ? { ...x, kg: kgVisto(x.kg, modo) } : x);
  const c = consejoDe(dia, f, { ...e, ...(e.carga_kg != null ? { carga_kg: kgVisto(e.carga_kg, modo) } : {}) }, mitad(r), lista.map(mitad), i, alMenos, modo);
  return c?.kg != null ? { ...c, kg: kgTotal(c.kg, modo) } : c;
}
function consejoDe(dia, f, e, r, lista, i, alMenos, modo = null) {
  const ej = indice.porId.get(e.ejercicio_id);
  const previas = lista.slice(0, Math.max(0, i)).filter(x => x?.hecho && deTrabajo(tipoDe(x))).map(x => ({ ...comoUnaSerie(x), fallo: tipoDe(x) === 'fallo' }));
  r = comoUnaSerie(r); // por lados, aconseja con el lado más débil
  const quedan = i < 0 ? null : Math.max(alMenos, lista.slice(i + 1).filter(x => !x?.hecho && deTrabajo(tipoDe(x))).length);
  // lastre: a las de peso corporal que lo admiten se les suma peso para seguir, con el cómo de cada una
  // (nucleo/catalogo.js, comoLastre). Con el lastre ya anotado sube de a 2,5 kg y la serie siguiente lo deja en gris.
  // tecnica y correccion: técnica primero y la puntería de RIR (extrasHoy). La serie de comprobación dice lo suyo arriba.
  if (r.comprobacion) return null;
  // El calentamiento no aconseja nada ni cambia el peso de trabajo (Francisco, 21 de diciembre de 2026).
  if (tipoDe(r) === 'calentamiento') return null;
  // El escalón es el del lugar de hoy, el mismo que usan los ajustes en vivo.
  const paso = ej ? kgVisto(incrementoPara(ej, lugarDe(dia)), modo) ?? (comoLastre(ej) && Number(r.kg) > 0 ? PASO_LASTRE : null) : null;
  return deTrabajo(tipoDe(r)) ? consejoSerie(e, { ...r, fallo: tipoDe(r) === 'fallo' }, paso, { asistido: esAsistido(ej), lastre: comoLastre(ej) || Boolean(ej && indice.porId.has(`${ej.id}_lastre`)), previas, quedan,
    tecnica: extrasHoy.tecnica.get(e.ejercicio_id) || null, correccion: extrasHoy.correccion, fase: faseSemana(E.plan, dia.semana), compuesto: ej?.tipo === 'compuesto' }) : null;
}
/** El último ajuste en vivo que cambió el peso de un ejercicio, {kg, t}, o null. */
function ajusteKgDe(f, e) {
  const h = Object.values(E.vivaHecho?.[f] || {}).filter(x => x.ejercicio_id === e.ejercicio_id && x.carga_kg != null).sort((a, b) => b.t - a.t)[0];
  return h ? { kg: h.carga_kg, t: h.t } : null;
}
const ultimaDeTrabajo = filas => filas.reduce((u, x, j) => (x?.hecho && deTrabajo(tipoDe(x)) ? j : u), -1);
/**
 * El consejo de la última serie hecha de cada ejercicio, con la sesión como está ahora. Se guardaba al marcarla y quedaba
 * viejo si después se agregaba o quitaba una serie, o se corregían sus kilos.
 */
function consejosAlDia(dia, f) {
  dia.ejercicios.forEach((e, k) => {
    if (modoCardio(e)) return;
    const filas = filasDe(f, e, k), i = ultimaDeTrabajo(filas);
    if (i >= 0) filas[i].consejo = aconsejar(dia, f, e, filas[i], filas, i);
  });
}
/** Lo que la tabla muestra para la serie que sigue de un ejercicio, para que los ajustes en vivo usen ese peso. */
function proximoDe(dia, f, id) {
  const k = dia.ejercicios.findIndex(x => x.ejercicio_id === id), e = dia.ejercicios[k];
  if (!e) return null;
  const filas = filasDe(f, e, k), i = ultimaDeTrabajo(filas), ajuste = ajusteKgDe(f, e);
  return { kg: pesoSiguiente(filas, i + 1, { ajuste, cargaPlan: cargaHoyDe(e, dia, f).kg }), deAjuste: ajusteVale(ajuste, filas.slice(0, i + 1)),
    consejo: i < 0 ? null : aconsejar(dia, f, e, filas[i], filas, i, 1) };
}
/** Lo que pide la serie siguiente a una ya hecha: lo que sugirió su consejo o, si no sugirió nada, lo mismo que se hizo.
 *  Solo "te sobró" deja que el objetivo suba; antes un "sigue igual" volvía al tope del rango (10 dominadas y después
 *  pedía 12). */
const repsTrasSerie = r => (r?.hecho ? r.consejo?.reps ?? (r.consejo?.tipo === 'subir' ? null : Number(r.reps) || null) : null);
/**
 * Las repeticiones en gris de una serie de trabajo: las que dejan la reserva del plan con ese peso, según las dos últimas
 * sesiones del ejercicio (nucleo/motor-plan.js: repsObjetivo), en vez del tope del rango, que llevaba las series al
 * fallo. Con menos peso por fatiga (cargaHoyDe) se piden las mismas que con el peso fresco: para eso se bajó.
 */
function repsObjetivoDe(e, kg, f, dia) {
  if (e.unidad === 'seg') return e.reps_min;
  if (!e.ejercicio_id || e.unidad === 'm') return e.reps_max;
  const delDia = dia ? cargaHoyDe(e, dia, f) : null;
  const carga = delDia?.fatiga && Number(kg) === delDia.kg ? delDia.fatiga.base : kg;
  const ej = indice.porId.get(e.ejercicio_id);
  return repsObjetivo({ e, carga, asistido: esAsistido(ej), ej,
    registros: registrosParaCarga(seriesAqui(e.ejercicio_id, dia), e.ejercicio_id, f) });
}
/**
 * Las series de calentamiento de un ejercicio, como en el tablero: las que indica el plan o, si no, las que calcula la
 * app desde el peso de trabajo (lo escrito hoy, el plan o la vez anterior). Se calculan cada vez, así siguen al peso.
 */
function aproximacionesHoy(dia, e, lista, f) {
  const plan = aproximacionesDelPlan(dia, e);
  if (plan.length) return plan;
  const ej = indice.porId.get(e.ejercicio_id);
  const ant = e.ejercicio_id ? anterior(seriesAqui(e.ejercicio_id, dia), e.ejercicio_id, f) : null;
  const prev = anteriorSirve(ej, ant?.fecha, f) ? ant?.series[0] : null;
  const kgTrabajo = (lista || []).find(x => deTrabajoFila(x) && x.kg != null)?.kg ?? cargaConBrazos(e, dia, f) ?? prev?.carga_kg ?? null;
  // Con el cuerpo (dominadas, fondos) o con ayuda no hay "la mitad del peso": repeticiones fáciles (calentamientoCorporal).
  // Cuánto calienta: la subida completa, un tanteo o una serie liviana, según lo que ya trabajó antes hoy.
  const niveles = nivelesAproximacion({ dia, porId: indice.porId, bloqueadas: articulacionesBloqueadas(R().lesiones, f) });
  const nivel = niveles.get(e.ejercicio_id) || 'completo';
  return seriesDeCalentamiento(kgTrabajo, { incremento: (ej && incrementoPara(ej, lugarDe(dia))) || 2.5, barra: ej?.equipamiento.includes('barra_rack') ? 20 : 0, esquema: ajuste('esquemaCal'), modo: modoCalentamiento(ej), repsMin: e.reps_min, nivel,
    unBrazo: brazosHoy(f, e, dia.ejercicios.indexOf(e)) === 'uno' });
}
/**
 * Pone las series de calentamiento al comienzo de los ejercicios que las llevan (una vez por día y ejercicio: si la
 * persona las quita, no vuelven). Son filas C con su peso y repeticiones en gris; mientras nadie las toque, su cantidad
 * sigue a las que calcula la app (por ejemplo, al escribir el peso de trabajo).
 */
function ponerAproximaciones(dia, f) {
  const ids = conAproximaciones({ dia, porId: indice.porId, bloqueadas: articulacionesBloqueadas(R().lesiones, f) });
  let cambio = false;
  dia.ejercicios.forEach((e, k) => {
    if (!ids.has(e.ejercicio_id)) return;
    const id = idDe(e, k), puestas = ((E.aproxPuestas ||= {})[f] ||= {});
    const lista = E.registro[f]?.[id];
    if (!puestas[id]) {
      // Ya empezado (una serie hecha o algo escrito), no se le meten aproximaciones encima: al mover arriba un ejercicio
      // ya hecho, pasaba a ser de los dos primeros compuestos y aparecían dos series C sin hacer sobre las suyas, como si
      // el ejercicio se hubiera reiniciado (Francisco, 27 de octubre de 2026).
      if ((lista || []).some(x => tipoDe(x) === 'calentamiento' || x?.hecho || x?.kg != null || x?.reps != null)) { puestas[id] = true; cambio = true; return; }
      const { lista: l, n } = materializar(f, e, k);
      const aprox = aproximacionesHoy(dia, e, l, f);
      l.splice(0, 0, ...aprox.map((_, j) => ({ tipo: 'calentamiento', aprox: j })));
      fijarFilas(f, id, n + aprox.length);
      puestas[id] = true; cambio = true;
      return;
    }
    if (puestas[id] === 'editadas') return;
    // Sin tocar todavía: la cantidad sigue a la que calcula la app.
    const auto = (lista || []).filter(x => x?.aprox != null);
    if (!auto.length || auto.some(x => x.hecho || x.kg != null || x.reps != null)) return;
    const aprox = aproximacionesHoy(dia, e, lista, f);
    if (aprox.length === auto.length) return;
    const { lista: l, n } = materializar(f, e, k);
    const desde = l.findIndex(x => x?.aprox != null);
    l.splice(desde, auto.length, ...aprox.map((_, j) => ({ tipo: 'calentamiento', aprox: j })));
    fijarFilas(f, id, n - auto.length + aprox.length);
    cambio = true;
  });
  if (cambio) guardar();
}
/** Descanso de un ejercicio: el que eligió la persona para él o el del plan (nucleo/descanso-ejercicio.js: un 0 que sobró
 *  en un ejercicio de fuerza que va solo vale su descanso típico) o, sin dato, el descanso por defecto. */
const descansoDe = (e, k, dia) => E.descansos?.[idDe(e, k)]
  ?? descansoDelPlan(e, indice.porId.get(e.ejercicio_id), { enSuperserie: Boolean(dia && grupos(dia.ejercicios)[k]), rutina: Boolean(dia?.rutina) })
  ?? ajuste('descanso');
/** Descanso de la vuelta de una superserie: el que eligió en el último ejercicio o, si no, el más largo del plan. Una
 *  vuelta con todo en 0 (un import) descansa lo típico del ejercicio más exigente, salvo en una rutina de la persona. */
const descansoVuelta = (ejs, g, dia) => {
  const u = ejs[g.miembros.at(-1)], elegido = E.descansos?.[idDe(u, g.miembros.at(-1))];
  if (elegido != null) return elegido;
  return Math.max(...g.miembros.map(m => ejs[m].descanso_seg ?? ajuste('descanso')))
    || (dia?.rutina ? 0 : Math.max(...g.miembros.map(m => descansoTipico(indice.porId.get(ejs[m].ejercicio_id), ejs[m].prioridad))));
};
const nombreDe = e => e.nombre || indice.porId.get(e.ejercicio_id)?.nombre || '';
/** Lo de la vez anterior, como "Previous Workout Values" de Hevy: de la misma sesión del plan (por defecto, así Torso A
 *  se compara con Torso A) o de cualquiera. Sin una igual antes, cualquiera. */
function anteriorEj(id, f, foco, dia = null) {
  // La vez anterior es la del mismo lugar y la misma máquina.
  const aqui = series => comparables(series, id, dia);
  const todas = aqui(seriesAnotadas(E.sesiones, E.registro));
  if (ajuste('anterior') !== 'rutina' || !foco) return anterior(todas, id, f);
  return anterior(aqui(seriesAnotadas(E.sesiones.filter(s => (s.titulo || '') === foco), {})), id, f) || anterior(todas, id, f);
}
const mmss = seg => (seg ? `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}` : 'sin descanso');
/** 150 → "2 min 30 s", como la línea de descanso de Hevy. */
const largo = seg => [Math.floor(seg / 60) && `${Math.floor(seg / 60)} min`, seg % 60 && `${seg % 60} s`].filter(Boolean).join(' ');
const DESCANSOS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];

// Paneles abiertos ("Cómo te fue"): siguen abiertos aunque la vista se vuelva a dibujar.
const abiertos = new Set();

// ── Inicio de la sesión, calentamiento y estiramiento ───────────────────────
// La sesión empieza con "Empezar entrenamiento" (o al marcar la primera serie o el primer paso): desde ahí corre el
// tiempo de la solapa de arriba. El calentamiento y el estiramiento son una pantalla aparte, paso a paso, como en el
// tablero (cada paso se marca y, si va por tiempo, trae su cronómetro); se pueden saltar y retomar desde su fila en Hoy.
// Al empezar, el calentamiento se abre solo; minimizado, queda abajo sobre el menú, como la canción que suena en Música.
// En una sesión armada desde cero no aparecen solos: con ejercicios puestos, se sugieren y la persona los agrega.
const reloj = seg => `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;
const esDesdeCero = dia => Boolean(dia?.libre) || dia?.foco === 'Sesión libre';
const inicioDe = f => E.inicioSesion?.[f] ?? null;
// Pausa de la sesión (nucleo/duracion-sesion.js): con el botón de arriba, junto a la duración. Se detienen el reloj de la
// sesión, el descanso con su aviso y la cuenta de los ajustes en vivo, y queda guardada aunque se cierre la app. No
// bloquea nada: todo se puede tocar, y marcar algo o partir un cronómetro la reanuda.
const pausaDe = f => E.pausas?.[f] || null;
const enPausa = f => Boolean(pausaDe(f)?.desde);
function cambiarPausa(f) {
  const antes = pausaDe(f), t = Date.now();
  (E.pausas ||= {})[f] = alternarPausa(antes, t);
  if (enPausa(f)) pausarDescanso();
  else {
    seguirDescanso();
    if (E.vivaPend?.[f]?.desde) E.vivaPend[f].desde += t - antes.desde; // le quedan los mismos segundos para rechazarlo
  }
  guardar();
  actualizarPantalla();
}
/** Reanuda si estaba en pausa. @returns si la reanudó */
export function reanudarSesion(f) {
  if (!enCurso(f) || !enPausa(f)) return false;
  cambiarPausa(f);
  return true;
}
/** Al abrir la app (app/app.js): sigue el descanso que corría cuando se cerró. */
export function reponerDescansoGuardado() {
  const f = fechaSesionActiva(E, hoy());
  return reponerDescanso({ enCurso: enCurso(f), pausada: enPausa(f) });
}
/** La hora para lo que cuenta dentro de la sesión: en pausa, la hora en que se pausó. */
const ahoraSesion = f => (enCurso(f) && pausaDe(f)?.desde) || Date.now();
/** Cuándo se marcó la última serie del día (para que guardar tarde no alargue la sesión). */
const ultimaSerieDe = f => Math.max(0, ...Object.values(E.registro[f] || {}).flatMap(l => (l || []).filter(x => x?.hecho && x.t).map(x => x.t))) || null;
const minutosDe = f => minutosAlGuardar({ inicio: inicioDe(f), pausa: pausaDe(f), ultimaSerie: ultimaSerieDe(f), ahora: Date.now() });
const guardadaHoy = f => guardadaEnDia(E, f);
const enCurso = f => Boolean(inicioDe(f)) && !guardadaHoy(f);
const sugeridoDe = (f, tipo) => E.sugeridos?.[f]?.[tipo] ?? null; // 'agregado' o 'descartado'
const NOMBRE_PASOS = { cal: 'Calentamiento', est: 'Estiramiento' };
export const SENSACIONES = [['facil', 'Muy fácil'], ['justo', 'Justo'], ['brutal', 'Brutal']];
let liberarDialogo = null;
let pasosAbierta = null; // { fecha, tipo, i }: la pantalla paso a paso abierta (sigue abierta al repintar Hoy)

/** Marca el comienzo de la sesión de hoy; false si ya había empezado. */
function empezarSesion(f) {
  if (inicioDe(f)) return false;
  (E.inicioSesion ||= {})[f] = Date.now();
  return true;
}
/** Una sesión con series marcadas antes de que existiera "Empezar" parte en su primera serie marcada. */
function completarInicio(dia, f) {
  if (inicioDe(f) || guardadaHoy(f)) return;
  const hechas = dia.ejercicios.flatMap((e, k) => filasDe(f, e, k)).filter(x => x.hecho);
  const t = hechas.map(x => Number(x.t)).filter(x => Number.isFinite(x) && x > 0 && x <= Date.now());
  if (hechas.length) { (E.inicioSesion ||= {})[f] = t.length ? Math.min(...t) : Date.now(); guardar(); }
}

/** El calentamiento completo de hoy (con las series de aproximación), según los ejercicios y sus pesos. */
function calentamientoCompleto(dia, f) {
  const todas = seriesAnotadas(E.sesiones, E.registro);
  const ejs = dia.ejercicios.map(e => indice.porId.get(e.ejercicio_id)).filter(Boolean);
  const lugar = lugarDe(dia);
  const cargas = Object.fromEntries(dia.ejercicios.map((e, k) => [e.ejercicio_id, filasDe(f, e, k).find(x => deTrabajo(tipoDe(x)) && x.kg != null)?.kg ?? cargaPlanDe(e, dia, f) ?? anterior(todas, e.ejercicio_id, f)?.series[0]?.carga_kg]));
  const opcionesCarga = Object.fromEntries(ejs.map(ej => [ej.id, { incremento: incrementoPara(ej, lugar) || 2.5, barra: ej.equipamiento.includes('barra_rack') ? 20 : 0, esquema: ajuste('esquemaCal') }]));
  // Las molestias registradas que no bloquean la zona: su preparación va primero (nucleo/calentamiento-sesion.js).
  const bloqueadas = articulacionesBloqueadas(R().lesiones, f);
  const cuidado = new Set((R().lesiones || []).filter(l => l.activa !== false && l.region && !bloqueadas.has(l.region)).map(l => l.region));
  return calentamientoDeSesion({ dia, porId: indice.porId, equipo: lugar?.equipamiento || [], bloqueadas, cuidado, cargas, opcionesCarga, minutos: R().duracion_min,
    niveles: nivelesCalentamiento(f), nivelPersona: D().nivel, veces: Object.fromEntries(Object.keys(ESCALERAS).map(c => [c, registrosParte(c).filter(x => x.f < f).length])) });
}
// Las series de aproximación van en la tabla de cada ejercicio (filas C): en la pantalla del calentamiento no se repiten.
const pasosGenerales = todos => todos.filter(p => !p.agregar_id && !/aproximaci/i.test(p.name));

/** Los pasos de hoy: los del plan o, si la sesión no los trae y la persona aceptó la sugerencia, los que arma la app. */
function pasosDe(dia, f, tipo) {
  if (tipo === 'cal') return esDesdeCero(dia) && sugeridoDe(f, 'cal') !== 'agregado' ? [] : pasosGenerales(calentamientoCompleto(dia, f));
  if (dia.estiramiento?.length) return dia.estiramiento;
  return sugeridoDe(f, 'est') === 'agregado' ? estiramientoArmado(dia, f) : [];
}
/** Lo que se sugiere agregar (calentamiento de una sesión desde cero; estiramiento de una sesión que no lo trae). */
function sugerenciaDe(dia, f, tipo) {
  if (sugeridoDe(f, tipo) || !dia.ejercicios.length) return [];
  if (tipo === 'cal') return esDesdeCero(dia) ? pasosGenerales(calentamientoCompleto(dia, f)) : [];
  return dia.estiramiento?.length ? [] : estiramientoArmado(dia, f);
}
/** Cómo va: qué pasos están hechos, cuál sigue y si se saltó. */
function estadoPasos(pasos, tipo, f) {
  const anteriores = E.pasos?.[f]?.[tipo] || [];
  const claves = E.pasosClaves?.[f]?.[tipo] || {};
  const hechos = pasos.map((p, i) => Boolean(p.clave ? claves[p.clave] ?? (p.indiceAnterior != null && anteriores[p.indiceAnterior]) : anteriores[i]));
  const n = hechos.filter(Boolean).length, sigue = hechos.findIndex(h => !h);
  return { hechos, n, completo: pasos.length > 0 && n === pasos.length, saltado: Boolean(E.pasosSaltados?.[f]?.[tipo]), sigue: Math.max(0, sigue) };
}
function marcarPaso(f, tipo, p, i, valor) {
  if (valor) reanudarSesion(f); // hacer un paso también es seguir
  if (p.clave) (((E.pasosClaves ||= {})[f] ||= {})[tipo] ||= {})[p.clave] = valor;
  else (((E.pasos ||= {})[f] ||= {})[tipo] ||= [])[i] = valor;
  // Una parte de la escalera del calentamiento (nucleo/escaleras-calentamiento.js): marcarla cuenta para subir.
  if ((tipo === 'cal' || tipo === 'est') && p.escalera) anotarParte(f, p.escalera, valor ? resultadoParte(f, p.escalera) || 'bien' : null);
}

// ── Escaleras del calentamiento: el nivel de cada parte sale de lo que se marcó cada día (E.ajustesSesion.calEscaleras,
// que viaja con la cuenta). Hoy se calienta con el nivel de antes de hoy, así el paso no cambia a mitad de sesión.
// Los estiramientos (claves 'est:…', nucleo/estiramiento-sesion.js) suben igual, con sus registros en estEscaleras.
const esEstiramiento = clave => String(clave).startsWith('est:');
const almacenParte = clave => (esEstiramiento(clave) ? 'estEscaleras' : 'calEscaleras');
const registrosParte = clave => E.ajustesSesion?.[almacenParte(clave)]?.[clave] || [];
const resultadoParte = (f, clave) => registrosParte(clave).find(x => x.f === f)?.r || null;
const nivelInicialPersona = () => NIVEL_INICIAL[D().nivel] ?? 2;
function nivelParte(clave, f, { conHoy = false } = {}) {
  return nivelDeEscalera(registrosParte(clave).filter(x => conHoy || x.f < f), { inicial: esEstiramiento(clave) ? NIVEL_INICIAL_ESTIRAMIENTO : nivelInicialPersona(), hoy: f });
}
const nivelesCalentamiento = f => Object.fromEntries(Object.keys(ESCALERAS).map(c => [c, nivelParte(c, f).nivel]));
/** Anota cómo le fue hoy en una parte (null: quitar lo de hoy) y avisa si con eso sube o baja de nivel. */
function anotarParte(f, clave, resultado) {
  const antes = nivelParte(clave, f, { conHoy: true }).nivel;
  const regs = resultado ? anotarEscalera(registrosParte(clave), f, resultado) : registrosParte(clave).filter(x => x.f !== f);
  ((E.ajustesSesion ||= {})[almacenParte(clave)] ||= {})[clave] = regs;
  datoCambiado('ajustes_sesion');
  const ahora = nivelParte(clave, f, { conHoy: true }).nivel;
  if (ahora === antes) return;
  if (esEstiramiento(clave)) {
    const paso = pasoEstiramiento(clave, ahora), nombre = musculoEstiramiento(clave) || (paso?.name || '').split(',')[0].toLowerCase(), dosis = (paso?.name || '').split(', ').slice(1).join(', ');
    return avisar(ahora > antes ? `Tu estiramiento de ${nombre} sube de nivel: desde la próxima sesión, ${dosis}.` : `Tu estiramiento de ${nombre} baja un nivel para que salga cómodo: desde la próxima sesión, ${dosis}.`);
  }
  const lugar = lugarDe(sesionDe(E.plan, f)), siguiente = pasoDeEscalera(clave, { nivel: ahora, equipo: lugar?.equipamiento || [], sinSaltos: D().nivel === 'principiante' });
  const nombre = ESCALERAS[clave].nombre;
  avisar(ahora > antes
    ? `Tu calentamiento de ${nombre} sube de nivel: desde la próxima sesión, ${siguiente ? siguiente.name.split(',')[0].toLowerCase() : 'el nivel siguiente'}.`
    : `Tu calentamiento de ${nombre} baja un nivel para que salga cómodo: desde la próxima sesión, ${siguiente ? siguiente.name.split(',')[0].toLowerCase() : 'el nivel anterior'}.`);
}

/** Bajo una parte de la escalera: en qué nivel va y cuánto falta para subir; ya hecha, "Muy fácil" y "Me costó". */
function escaleraFilaHtml(p, f, hecho) {
  // Lo de hoy ya cuenta para lo que falta (el paso de hoy sigue en su nivel hasta la próxima sesión).
  const e = nivelParte(p.escalera, f, { conHoy: true }), r = resultadoParte(f, p.escalera);
  const falta = p.zonasCuidado?.length ? 'suave por tu molestia' : e.nivel > p.nivel ? `sube a nivel ${e.nivel} la próxima sesión` : e.nivel < p.nivel ? `baja a nivel ${e.nivel} la próxima sesión`
    : p.nivel >= 4 ? 'nivel más alto' : e.faltan === 1 ? 'sube en 1 sesión' : `sube en ${e.faltan} sesiones`;
  return `<span class="escalera-nivel"><span class="escalera-puntos" aria-hidden="true">${[1, 2, 3, 4].map(n => `<i class="${n <= p.nivel ? 'lleno' : ''}"></i>`).join('')}</span>Nivel ${p.nivel} de 4 · ${falta}</span>`;
}
/** Ya hecha: "Muy fácil" y "Me costó", a todo el ancho de la fila y lado a lado (opcionales: sin tocar, cuenta como bien). */
function escaleraComoHtml(p, f) {
  const r = resultadoParte(f, p.escalera);
  return `<div class="escalera-como" role="group" aria-label="${esc(`Cómo te fue en ${p.name.split(',')[0]} (opcional)`)}"><button type="button" data-escalera="${esc(p.escalera)}" data-resultado="facil" aria-pressed="${r === 'facil'}">Muy fácil</button><button type="button" data-escalera="${esc(p.escalera)}" data-resultado="costo" aria-pressed="${r === 'costo'}">Me costó</button></div>`;
}

/** La fila del calentamiento o del estiramiento en Entrenar, que abre su pantalla; o la sugerencia para agregarlo. */
function filaPasosHtml(dia, f, tipo) {
  const pasos = pasosDe(dia, f, tipo);
  const dibujo = icono(tipo === 'cal' ? 'fuego' : 'persona');
  if (!pasos.length) {
    const sugeridos = sugerenciaDe(dia, f, tipo);
    if (!sugeridos.length) return '';
    const z = zonasDeSesion(dia.ejercicios.map(e => ({ e, ej: indice.porId.get(e.ejercicio_id) })).filter(x => x.ej && x.ej.tipo !== 'cardio'));
    const para = [z.torso && 'torso', z.pierna && 'piernas'].filter(Boolean).join(' y ');
    const que = tipo === 'cal' ? 'calentamiento' : 'estiramiento';
    return `<div class="fila-pasos sugerida" data-fila-pasos="${tipo}">
      <span class="fila-pasos-icono" aria-hidden="true">${dibujo}</span>
      <span class="fila-pasos-texto"><strong>${NOMBRE_PASOS[tipo]}</strong><small>${esc([`Sugerido${para ? ` para ${para}` : ''}`, tipo === 'est' && 'al terminar', `~${minutosCalentamiento(sugeridos)} min`].filter(Boolean).join(' · '))}</small></span>
      <button type="button" class="boton chico" data-sugerencia="${tipo}" data-valor="agregado" aria-label="Agregar el ${que}">Agregar</button>
      <button type="button" class="boton-icono" data-sugerencia="${tipo}" data-valor="descartado" aria-label="Hoy sin ${que}">${icono('cerrar')}</button>
    </div>`;
  }
  const s = estadoPasos(pasos, tipo, f);
  // Plegado en una línea, como pidió Francisco (docs/32, D6): se abre al tocarlo y sigue abierto al repintar.
  return `<details class="tarjeta pasos-tabla" data-panel="pasos-${tipo}" aria-label="${NOMBRE_PASOS[tipo]}"${abiertos.has(`pasos-${tipo}`) ? ' open' : ''}>
    <summary class="cab-tarjeta"><h3>${icono(tipo === 'cal' ? 'fuego' : 'persona', 'icono icono-pasos')} ${NOMBRE_PASOS[tipo]}</h3><span class="pequeno suave">${s.completo ? 'Hecho ✓' : `${s.n} de ${pasos.length} hechos`}</span></summary>
    <p class="pequeno suave">${tipo === 'cal' ? 'Toca ▶ para contar el tiempo y marca cada movimiento al terminarlo. Las aproximaciones están como filas C en cada ejercicio.' : 'Opcional al terminar. Toca ▶ para contar el tiempo y marca cada estiramiento al terminarlo.'}</p>
    <div class="pasos-tabla-cab" aria-hidden="true"><span>Movimiento y previsto</span><span>Tiempo</span><span>Hecho</span></div>
    ${pasos.map((p, i) => { const parte = partePaso(p.name), clave = p.clave || `${i}|${p.name}`;
      return `<div class="pasos-tabla-fila${s.hechos[i] ? ' completa' : ''}">
        <div><strong>${esc(parte.nombre)}</strong><small>${esc(parte.dosis || p.name)}</small>${p.escalera ? escaleraFilaHtml(p, f, s.hechos[i]) : ''}<details><summary>Cómo hacerlo</summary>${animacionDePaso(p) ? `<div class="paso-animacion" data-animar="${esc(parte.nombre)}" data-paso-nombre="${esc(p.name)}" data-paso-clave="${esc(p.clave || '')}" data-paso-ej="${esc(p.agregar_id || '')}"></div>` : ''}<p class="pequeno">${esc(p.how || 'Sigue la dosis indicada en el plan.')}</p></details></div>
        ${relojPaso(p, parte.nombre)}
        <button type="button" class="boton-icono paso-tabla-hecho" data-paso-tabla="${tipo}" data-paso-indice="${i}" aria-pressed="${s.hechos[i]}" aria-label="${esc(`${parte.nombre} hecho`)}">${s.hechos[i] ? icono('visto') : E.pasosOmitidos?.[f]?.[tipo]?.[clave] ? '×' : '○'}</button>
        ${p.escalera && s.hechos[i] ? escaleraComoHtml(p, f) : ''}
      </div>`; }).join('')}
  </details>`;
}

/** Calentamiento y estiramiento: un ▶ que cuenta su tiempo (por lado, si corresponde); lo que va por repeticiones solo
 *  se marca con el tick, sin nada que anotar. */
function relojPaso(p, nombre) {
  const tramos = p.tramos?.length ? p.tramos : tramosDePaso(p.name, p.seg_estimados), total = tramos.reduce((x, t) => x + t.seg, 0);
  return tramos.length ? `<button type="button" class="boton reloj-paso paso-play" data-tramos="${esc(JSON.stringify(tramos))}" data-final="¡Listo! Márcalo como hecho." aria-label="${esc(`Contar ${reloj(total)} de ${nombre}`)}">▶ <span class="num">${reloj(total)}</span></button>` : '<span aria-hidden="true"></span>';
}

/** La pantalla paso a paso: arriba Minimizar, el título y Saltar; el avance (cada paso se puede tocar); el paso con su
 *  animación, su cronómetro, cómo se hace y por qué; abajo Anterior y "Hecho, siguiente". */
function pantallaPasosHtml(dia, f) {
  const { tipo } = pasosAbierta;
  const pasos = pasosDe(dia, f, tipo);
  if (!pasos.length) { pasosAbierta = null; return ''; }
  const s = estadoPasos(pasos, tipo, f);
  const i = Math.min(pasosAbierta.i ?? s.sigue, pasos.length - 1);
  pasosAbierta.i = i;
  const p = pasos[i], parte = partePaso(p.name);
  const tramos = p.tramos?.length ? p.tramos : tramosDePaso(p.name, p.seg_estimados), total = tramos.reduce((x, t) => x + t.seg, 0);
  const animado = Boolean(animacionDePaso(p));
  // Donde hay figura 3D no se ve la ilustración antigua: si es la del paso ya está arriba en movimiento; si es otra, su foto nueva.
  const mismo = `img/ejercicios/${ejercicioDelPaso(p)}.webp`, conFigura = Boolean(figuraEjercicio(ejercicioDelPaso(p)));
  const ilustraciones = tipo === 'cal' ? ilustracionesCalentamiento(p, IMAGENES).filter(x => (!animado || x.tipo === 'movimiento') && !(animado && conFigura && x.src === mismo)).map(x => ({ ...x, src: dibujoVigente(x.src) })) : [];
  const nombreZona = p.name.toLowerCase().replaceAll('ñ', 'n');
  const zona = ['codo', 'hombro', 'rodilla', 'cadera', 'tobillo', 'lumbar', 'muneca', 'cuello'].find(z => nombreZona.includes(z));
  const imagen = !animado && !ilustraciones.length ? (hayImagen(p.imagen) ? imagenVigente(p.imagen) : null) || (zona ? `img/articulaciones/${zona}.webp` : null) : null;
  const ultimo = !s.hechos.some((h, k) => !h && k !== i); // al hacer este, no queda ninguno
  const sigue = s.hechos[i] ? (ultimo ? 'Cerrar' : 'Siguiente') : ultimo ? 'Hecho, terminar' : 'Hecho, siguiente';
  const entra = pasosAbierta.nueva; // sube una sola vez, al abrirla; al cambiar de paso no se repite
  pasosAbierta.nueva = false;
  const conFilasC = tipo === 'cal' && dia.ejercicios.some((e, k) => filasDe(f, e, k).some(x => tipoDe(x) === 'calentamiento'));
  return `<div class="pantalla-pasos${entra ? ' entra' : ''}" id="pantalla-pasos" role="dialog" aria-modal="true" aria-labelledby="pasos-titulo">
    <div class="pasos-cab">
      <button type="button" class="pasos-cab-boton" data-pasos="minimizar" aria-label="Minimizar">${icono('flecha', 'icono icono-abajo')}</button>
      <h2 id="pasos-titulo" tabindex="-1">${NOMBRE_PASOS[tipo]} <span class="num">${i + 1} de ${pasos.length}</span></h2>
      <button type="button" class="pasos-cab-boton derecha" data-pasos="saltar">${s.completo ? 'Cerrar' : 'Saltar'}</button>
    </div>
    <div class="pasos-segmentos">${pasos.map((x, k) => `<button type="button" class="segmento${s.hechos[k] ? ' hecho' : ''}${k === i ? ' actual' : ''}" data-pasos-ir="${k}" aria-label="${esc(`Paso ${k + 1}: ${partePaso(x.name).nombre}${s.hechos[k] ? ', hecho' : ''}`)}"${k === i ? ' aria-current="step"' : ''}><i></i></button>`).join('')}</div>
    <div class="pasos-cuerpo">
      ${p.fase ? `<span class="paso-fase">${esc(p.fase)}</span>` : ''}
      ${animado ? `<div class="paso-animacion pasos-animacion" data-animar="${esc(parte.nombre)}" data-paso-nombre="${esc(p.name)}" data-paso-clave="${esc(p.clave || '')}" data-paso-ej="${esc(p.agregar_id || '')}"></div>` : ''}
      ${animado && ilustraciones.length ? '<details class="paso-dibujo"><summary>Ver ilustración del movimiento</summary>' : ''}
      ${ilustraciones.map(x => `<figure class="paso-ilustracion${x.tipo === 'referencia' ? ' referencia' : ''}"><img src="${esc(x.src)}" alt="${esc(x.alt)}" width="768" height="512" decoding="async">${x.tipo === 'referencia' ? '<figcaption>Equipo o zona de referencia</figcaption>' : ''}</figure>`).join('')}
      ${animado && ilustraciones.length ? '</details>' : ''}
      ${imagen && hayImagen(imagen) ? `<img class="pasos-imagen" src="${esc(imagen)}" alt="" width="120" height="120">` : ''}
      <h3 class="pasos-nombre">${s.hechos[i] ? icono('visto', 'icono pasos-visto') : ''}${esc(parte.nombre)}</h3>
      ${parte.dosis ? `<p class="pasos-dosis">${esc(parte.dosis)}</p>` : ''}
      ${tramos.length ? `<button type="button" class="boton reloj-paso pasos-reloj" data-tramos="${esc(JSON.stringify(tramos))}" aria-label="Cronómetro de ${esc(reloj(total))}">▶ <span class="num">${reloj(total)}</span></button>` : ''}
      ${p.how ? `<p class="paso-instruccion">${esc(p.how)}</p>` : ''}
      ${p.por_que ? `<p class="paso-motivo pequeno">${esc(p.por_que)}</p>` : ''}
      ${i === 0 && conFilasC ? '<p class="pequeno suave">Las series livianas de cada ejercicio están en su tabla, en las filas C.</p>' : ''}
      ${i === 0 && tipo === 'est' ? '<p class="pequeno suave">Opcional. Ayuda a mantener la movilidad, pero no reduce de forma importante el dolor muscular de los días siguientes. Estira hasta sentir tensión, sin dolor.</p>' : ''}
    </div>
    <div class="pasos-pie">
      ${i > 0 ? '<button type="button" class="boton" data-pasos="anterior">Anterior</button>' : ''}
      <button type="button" class="boton primario" data-pasos="hecho">${sigue}</button>
    </div>
  </div>`;
}

/** Abajo, sobre el menú, como la canción que suena en Música: el paso del calentamiento que sigue, su cronómetro y
 *  "hecho". Solo con la sesión empezada, antes de la primera serie y con la pantalla cerrada; el descanso la tapa. */
function accesorioHtml(dia, f) {
  if (!enCurso(f) || pasosAbierta?.fecha === f) return '';
  const pasos = pasosDe(dia, f, 'cal');
  const s = estadoPasos(pasos, 'cal', f);
  if (!pasos.length || s.completo || s.saltado || avance(dia).hechas) return siguienteSerieHtml(dia, f);
  const p = pasos[s.sigue], parte = partePaso(p.name);
  const tramos = p.tramos?.length ? p.tramos : tramosDePaso(p.name, p.seg_estimados), total = tramos.reduce((x, t) => x + t.seg, 0);
  return `<div class="acc-pasos" id="acc-calentamiento">
    <button type="button" class="acc-abrir" data-abrir-pasos="cal" aria-label="${esc(`Calentamiento, paso ${s.sigue + 1} de ${pasos.length}: ${parte.nombre}. Abrir`)}">
      <span class="acc-icono" aria-hidden="true">${icono('fuego')}</span>
      <span class="acc-textos" aria-hidden="true"><strong>${esc(parte.nombre)}</strong><small>Calentamiento · ${s.sigue + 1} de ${pasos.length}</small></span>
    </button>
    ${tramos.length ? `<button type="button" class="acc-boton reloj-paso" data-tramos="${esc(JSON.stringify(tramos))}" aria-label="Cronómetro de ${esc(reloj(total))}">▶ <span class="num">${reloj(total)}</span></button>` : ''}
    <button type="button" class="acc-boton" data-acc-hecho aria-label="${esc(`${parte.nombre}: hecho, ir al siguiente`)}">${icono('visto')}</button>
  </div>`;
}

function siguienteSerieHtml(dia, f) {
  const siguiente = siguienteSerie(dia, dia.ejercicios.map((e, k) => filasDe(f, e, k)));
  if (!siguiente) return '';
  const { ejercicioIndice: k, filaIndice: i, etiqueta } = siguiente;
  const e = dia.ejercicios[k], id = idDe(e, k), filas = filasDe(f, e, k), r = filas[i];
  const tipo = tipoDe(r), posicion = filas.slice(0, i).filter(x => deTrabajo(tipoDe(x))).length;
  const previo = anterior(seriesAqui(e.ejercicio_id, dia), e.ejercicio_id, f)?.series[posicion];
  const aproximacion = r.aprox != null ? aproximacionesHoy(dia, e, filas, f)[r.aprox] : null;
  const kg = r.kg ?? (deTrabajo(tipo) ? pesoSiguiente(filas, i, { ajuste: ajusteKgDe(f, e), cargaPlan: cargaHoyDe(e, dia, f).kg, anterior: previo?.carga_kg }) : aproximacion?.kg);
  const hechaAntes = [...filas.slice(0, i)].reverse().find(x => x?.hecho && deTrabajo(tipoDe(x)));
  const reps = r.reps ?? (e.unidad === 'seg' ? e.reps_min : e.unidad === 'm' ? e.reps_max : deTrabajo(tipo) ? repsTrasSerie(hechaAntes) ?? repsObjetivoDe(e, kg, f, dia) : aproximacion?.reps);
  const modoB = brazosHoy(f, e, k);
  const repsTexto = r.reps == null && deTrabajo(tipo) && rangoPedido(hechaAntes?.consejo) || (reps ?? ''); // el mismo rango que la casilla
  const dosis = e.unidad === 'seg' ? `${reps ?? ''} s` : `${kg != null ? `${peso(kgVisto(kg, modoB))}${porCada(modoB)} × ` : ''}${repsTexto}${e.unidad === 'm' ? ' m' : ' reps'}`;
  return `<div class="acc-pasos acc-siguiente" id="acc-siguiente">
    <button type="button" class="acc-abrir" data-siguiente-serie aria-label="${esc(`Sigue: ${nombreDe(e)}, serie ${etiqueta}, ${dosis}. Ir a la serie`)}">
      <span class="acc-icono" aria-hidden="true">${icono('pesa')}</span>
      <span class="acc-textos"><strong>Sigue: ${esc(nombreDe(e))}</strong><small>Serie ${esc(etiqueta)} · ${esc(dosis)}</small></span>
      ${icono('flecha', 'icono fila-pasos-flecha')}
    </button>
  </div>`;
}

/** Arriba de la sesión, como Hevy: minimizar, el nombre, el temporizador y Terminar (o Empezar); debajo, duración,
 *  volumen y series, y una línea que se llena con las series hechas. */
function cabSesionHtml(dia) {
  const f = dia.fecha, a = avance(dia), corriendo = enCurso(f), guardada = guardadaHoy(f);
  // Con el ajuste, el volumen de arriba suma también las series de calentamiento hechas (como Hevy).
  const volCal = ajuste('calentamientoStats') ? dia.ejercicios.flatMap((e, k) => filasDe(f, e, k)).filter(x => x.hecho && tipoDe(x) === 'calentamiento').reduce((s, x) => s + (Number(x.kg) || 0) * (Number(x.reps) || 0), 0) : 0;
  const accion = corriendo ? '<button type="button" class="cab-sesion-principal" data-terminar>Terminar</button>'
    : guardada ? '<button type="button" class="cab-sesion-principal" data-terminar>Guardar</button>'
    : '<button type="button" class="cab-sesion-principal" data-empezar>Empezar</button>';
  return `<header class="cab-sesion" id="solapa">
    <div class="cab-sesion-fila">
      <button type="button" class="cab-sesion-boton" data-minimizar aria-label="${corriendo ? 'Minimizar la sesión' : 'Volver a Hoy'}">${icono('flecha', 'icono icono-abajo')}</button>
      <h1 class="cab-sesion-titulo"><button type="button" class="cab-sesion-menu" data-menu-sesion aria-haspopup="dialog" aria-label="${esc(`${dia.foco}: ajustar hoy, detalles y más`)}"><span>${esc(dia.foco)}</span>${icono('flecha', 'icono cab-sesion-chevron')}</button></h1>
      <button type="button" class="cab-sesion-boton" data-coach-sesion aria-label="Preguntarle al Coach">${icono('chat')}</button>
      <button type="button" class="cab-sesion-boton" data-temporizador aria-label="Tiempo: ajustar la sesión o un temporizador" aria-haspopup="dialog">${icono('reloj')}</button>
      ${accion}
    </div>
    <div class="cab-sesion-cifras">
      ${corriendo ? `<button type="button" class="cab-pausa" data-pausar aria-label="${enPausa(f) ? 'Reanudar' : 'Pausar'} la sesión">${icono(enPausa(f) ? 'reproducir' : 'pausa')}</button>` : ''}
      <span${corriendo || guardada ? ` class="cab-duracion${corriendo && enPausa(f) ? ' en-pausa' : ''}" role="button" tabindex="0" data-ajustar-duracion aria-label="Duración${corriendo && enPausa(f) ? ', en pausa' : ''}: pausar o corregir la hora de inicio y los minutos"` : ''}><small>${corriendo && enPausa(f) ? 'En pausa' : 'Duración'}</small><strong class="num"${corriendo ? ` role="timer" id="solapa-tiempo" data-fecha="${f}"` : ''}>${corriendo ? transcurrido(f) : guardada ? `${E.sesiones.find(s => s.fecha === f && esDelDia(s))?.duracion_min ?? 0} min` : '0:00'}</strong></span>
      <span><small>Volumen</small><strong class="num">${esc(volumenTexto(a.cifras.volumen + volCal))}</strong></span>
      <span><small>Series</small><strong class="num">${a.hechas} de ${a.total}</strong></span>
      ${cuerpoHtml(intensidades(dia.ejercicios.flatMap((e, k) => filasDe(f, e, k).filter(x => x.hecho && deTrabajo(tipoDe(x))).map(() => ({ ejercicio_id: e.ejercicio_id })))).intensidad, { tamano: 'mini', etiqueta: 'Músculos trabajados hoy' })}
    </div>
    <div class="avance cab-avance" id="avance" aria-hidden="true"><div class="medidor"><i style="width:${a.total ? Math.round((a.hechas / a.total) * 100) : 0}%"></i></div></div>
  </header>`;
}
/** Abajo, en el lugar del reloj de descanso: que se note que está en pausa y cómo seguir. */
const barraPausaHtml = f => (enCurso(f) && enPausa(f) ? `<div id="barra-pausa" role="status">
    <span class="barra-pausa-textos"><strong>Sesión en pausa</strong><small>Llevas ${transcurrido(f)}. También sigue al marcar una serie.</small></span>
    <button type="button" class="boton primario" data-pausar>Reanudar</button>
  </div>` : '');
function transcurrido(f) {
  const seg = Math.floor(msActivos({ inicio: inicioDe(f) || Date.now(), pausa: pausaDe(f), ahora: Date.now() }) / 1000);
  const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), s = seg % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
// Un solo reloj para la solapa: se detiene solo cuando la solapa ya no está (otra pestaña o sesión guardada).
let relojSolapa = null;
function correrSolapa() {
  clearInterval(relojSolapa); relojSolapa = null;
  if (!document.getElementById('solapa-tiempo')) return;
  relojSolapa = setInterval(() => {
    const el = document.getElementById('solapa-tiempo');
    if (!el) { clearInterval(relojSolapa); relojSolapa = null; return; }
    el.textContent = transcurrido(el.dataset.fecha);
  }, 1000);
}

/** Cardio: el texto del plan, su cronómetro y, si va por tramos de intensidad, una barra con cada tramo. */
/** El cardio del plan como una fila de Hevy: lo de la vez anterior ("60 en 16:36"), pisos o km, el tiempo como reloj
 *  y el visto. En gris va lo de la vez anterior (o el tiempo del plan): marcar sin escribir guarda eso. */
function filaCardioPlan(texto, marca, totalPlan, escalera) {
  const c = cardioDeTexto(texto), f = hoy();
  const previa = [...E.sesiones].filter(s => s.fecha < f).sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.hora || '').localeCompare(a.hora || ''))
    .flatMap(s => s.series || []).find(x => (c ? esDeCardio(x, c) : !x.ejercicio_id && x.ejercicio_nombre === 'Cardio'));
  const distPrev = previa ? (escalera ? previa.reps ?? null : previa.distancia_m != null ? previa.distancia_m / 1000 : null) : null;
  const antes = previa ? [distPrev != null ? (escalera ? `${distPrev}` : `${coma(distPrev)} km`) : '', relojTexto(previa.duracion_seg)].filter(Boolean).join('\n') : '';
  // Los km o pisos de la vez anterior solo van en gris si hoy es el mismo tiempo: 15 minutos con los km de 10 sería un
  // registro falso (7 de diciembre de 2026).
  const mismoTiempo = Boolean(previa) && (!totalPlan || Math.abs(totalPlan - previa.duracion_seg) <= 60);
  // En un baile o un partido no hay kilómetros que anotar: la fila pide solo el tiempo.
  const conDist = !c || Boolean(c.mide);
  const dist = escalera ? marca.pisos : marca.distancia_km, hecho = Boolean(marca.hecho);
  // La meta de hoy (nucleo/progreso-cardio.js): con el tiempo del plan, un poco más que el ritmo de las 2 últimas veces.
  const meta = c?.id ? metaCardio(E.sesiones.filter(s => s.fecha < f).flatMap(s => (s.series || []).map(x => ({ ...x, fecha: s.fecha }))), c.id, totalPlan) : null;
  return `<div class="tabla-series cardio cardio-plan${conDist ? '' : ' solo-tiempo'}">
      <div class="cab-series"><span aria-hidden="true">Serie</span><span aria-hidden="true">Anterior</span>${conDist ? `<span aria-hidden="true">${escalera ? 'Pisos' : 'Km'}</span>` : ''}<span aria-hidden="true">Tiempo</span><span aria-hidden="true">${icono('visto', 'icono icono-chico')}</span></div>
      <div class="serie cardio tipo-normal${hecho ? ' hecha' : ''}">
        <span class="tipo-serie" aria-hidden="true">1</span>
        <span class="antes num">${esc(antes)}</span>
        ${conDist ? `<input type="text" inputmode="${escalera ? 'numeric' : 'decimal'}" autocomplete="off" id="cardio-dist" value="${esc(dist != null ? coma(dist) : '')}" placeholder="${esc(distPrev != null && mismoTiempo ? coma(distPrev) : '')}" data-seg="${previa?.duracion_seg || ''}" aria-label="${escalera ? 'Pisos' : 'Kilómetros'}">` : ''}
        <input type="text" inputmode="numeric" autocomplete="off" id="cardio-tiempo" data-tiempo value="${esc(marca.minutos ? relojTexto(Math.round(marca.minutos * 60)) : '')}" placeholder="${esc(relojTexto(totalPlan || previa?.duracion_seg || null))}" aria-label="Tiempo, en minutos y segundos">
        <button type="button" class="check" id="cardio-hecho" aria-pressed="${hecho}" aria-label="Cardio hecho">${hecho ? icono('visto', 'visto-serie') : ''}</button>
      </div>
    </div>
    ${meta && !hecho ? `<p class="pequeno meta-cardio"><strong>${meta.sube ? 'Para subir tu ritmo' : 'Para mantener tu ritmo'}:</strong> ${esc(meta.texto)}. ${meta.sube ? 'Es un 3% más que tus 2 últimas veces.' : 'Es más tiempo que tus 2 últimas veces: con el mismo ritmo ya es mejor.'}</p>` : ''}
    <p class="pequeno suave">${mismoTiempo ? 'En gris, lo de la vez anterior: marcar sin escribir guarda eso.' : 'Anota el tiempo real; marcar sin escribir guarda el tiempo del plan.'}</p>`;
}

function cardioHtml(texto) {
  // Sin cardio en el plan, igual se puede sumar con un toque: el cardio es lo que más cuesta, hay que hacerlo fácil.
  if (!texto) return `<div class="fila-pasos sugerida" data-fila-cardio>
      <span class="fila-pasos-icono" aria-hidden="true">${icono('corazon')}</span>
      <span class="fila-pasos-texto"><strong>Cardio</strong><small>Hoy no viene en el plan · suma minutos a tu semana</small></span>
      <button type="button" class="boton chico" data-elegir-cardio>Agregar</button>
    </div>`;
  const tramos = tramosDeCardio(texto);
  const total = tramos.reduce((x, t) => x + t.seg, 0);
  const escalera = esEscalera(texto);
  const marca = E.cardioHecho?.[hoy()]?.texto === texto ? E.cardioHecho[hoy()] : {};
  const porRpe = tramos.length > 1 && tramos.every(t => t.rpe);
  const imagen = cardioDeTexto(texto)?.imagen;
  return `<section class="tarjeta cardio">
    <div class="cab-tarjeta"><h3>Cardio</h3><button type="button" class="boton chico" data-elegir-cardio>Cambiar</button>${total ? `<button type="button" class="boton chico reloj-paso" data-tramos="${esc(JSON.stringify(tramos))}" data-final="¡Cardio listo!">▶ ${reloj(total)}</button>` : ''}</div>
    ${premiosCardioHtml(cuentaCardio(marca.hecho ? marca : null, hoy(), texto))}
    ${imagen && hayImagen(imagen) ? `<img class="cardio-imagen" src="${imagen}" alt="" width="96" height="96">` : ''}<p class="pequeno">${esc(sinRitmo(texto))}</p>
    ${filaCardioPlan(texto, marca, total, escalera)}
    ${porRpe ? `<div class="tramos-cardio" aria-hidden="true">${tramos.map(t => `<i style="flex:${t.seg}"><b>${Math.round(t.seg / 60)}′</b><span>RPE ${esc(t.rpe)}</span></i>`).join('')}</div>` : ''}
  </section>`;
}

/** Esfuerzo de una serie (RPE por defecto, o RIR): la caja muestra el valor anotado o, en gris, el que pide el plan.
 *  Al tocarla se abre la hoja para elegirlo, como en Hevy (abrirEsfuerzo). Solo las series de trabajo la llevan: el
 *  calentamiento no tiene RPE (Francisco, 21 de diciembre de 2026). */
function cajaEsfuerzo(id, i, r, e, etiqueta) {
  const modo = modoEsfuerzo(R()), rpe = rpeDeSerie(r), texto = v => textoEsfuerzo(v, modo);
  const valor = deRpe(rpe, modo), delPlan = e.rir != null ? deRpe(rpeDelPlan(e.rir), modo) : null;
  const sigla = modo === 'rir' ? 'RIR' : 'RPE';
  return `<button type="button" class="caja-rir caja-esfuerzo" data-esfuerzo="${id}" data-i="${i}" aria-haspopup="dialog" aria-label="${esc(`${sigla} de la serie ${etiqueta}: ${valor != null ? texto(valor) : `sin anotar${delPlan != null ? `, el plan pide ${texto(delPlan)}` : ''}`}. Cambiar`)}">${valor == null && delPlan == null ? icono('medidor', 'icono icono-medidor') : `<span class="rir-valor${valor == null ? ' gris' : ''}" aria-hidden="true">${esc(texto(valor ?? delPlan))}</span>`}</button>`;
}

/** Series hechas y totales de la sesión, y sus cifras. */
function avance(dia) {
  // La ayuda de la máquina (asistidos) no es peso levantado: cuenta la serie, pero no suma al volumen.
  const conPeso = (id, x) => (esAsistido(indice.porId.get(id)) ? { ...x, kg: null } : x);
  // Lo hecho de un ejercicio que salió de hoy (reemplazado o quitado) se guarda al terminar, así que también cuenta.
  const fuera = Object.keys(E.retirados?.[dia.fecha] || {}).filter(id => !dia.ejercicios.some(e => e.ejercicio_id === id))
    .flatMap(id => (E.registro[dia.fecha]?.[id] || []).filter(x => x?.hecho).map(x => conPeso(id, x)));
  const filas = [...dia.ejercicios.flatMap((e, k) => filasDe(dia.fecha, e, k).map(x => conPeso(e.ejercicio_id, x))), ...fuera];
  // Las de calentamiento cuentan solo si se hicieron: saltarlas no deja la sesión incompleta.
  const cuentan = filas.filter(x => x.hecho || tipoDe(x) !== 'calentamiento');
  // Por lados, el volumen va con el lado más débil, como se guarda (nucleo/lados.js).
  return { hechas: cuentan.filter(x => x.hecho).length, total: cuentan.length, cifras: cifras(filas.map(comoUnaSerie), Date.now(), pausaDe(dia.fecha)) };
}
const avanceHtml = ({ hechas, total, cifras: c }) => `<div class="avance" id="avance" aria-live="polite">
  <div class="fila-avance"><span class="pequeno"><strong class="num">${hechas}</strong> de ${total} series${hechas && hechas === total ? ' · ¡completa!' : ''}</span><div class="medidor" aria-hidden="true"><i style="width:${total ? Math.round((hechas / total) * 100) : 0}%"></i></div></div>
  ${hechas ? `<p class="cifras pequeno suave">${c.minutos ? `${c.minutos} min · ` : ''}${c.series} de trabajo · volumen ${esc(volumenTexto(c.volumen))}</p>` : ''}
</div>`;

function detallesSesionHtml(dia) {
  const f = dia.fecha;
  const ejs = dia.ejercicios.map(e => indice.porId.get(e.ejercicio_id)).filter(Boolean);
  const prim = [...new Set(ejs.flatMap(ej => ej.musculos_primarios))];
  const sec = [...new Set(ejs.flatMap(ej => ej.musculos_secundarios))].filter(m => !prim.includes(m));
  // Solo donde de verdad no hay peso: con el peso de partida (nucleo/peso-partida.js) ya hay uno en gris.
  const eligePeso = dia.ejercicios.some(e => /^Elige un peso/.test(e.nota || '') && cargaPlanDe(e, dia, f) == null);
  // La duración cuenta el calentamiento solo si hoy lo hay (en una sesión desde cero, cuando se agregó).
  const calentamiento = pasosDe(dia, f, 'cal').length ? calentamientoCompleto(dia, f) : [];
  return `    <p class="suave pequeno">${dia.hora ? `${esc(dia.hora)} · ` : ''}~${minutosARitmo({ ...dia, calentamiento })} min · ${dia.ejercicios.length} ejercicio${dia.ejercicios.length === 1 ? '' : 's'}</p>
    ${prim.length ? `<div class="hoy-entrenas">${imagenesMusculos(prim.slice(0, 4))}<div><p class="sobretitulo">Hoy entrenas</p><p class="musculos-hoy">${esc(mayuscula(lista(prim.map(m => NOMBRE_MUSCULO[m] || m))))}</p>${sec.length ? `<p class="pequeno suave">Y un poco de ${esc(lista(sec.map(m => (NOMBRE_MUSCULO[m] || m).toLowerCase())))}</p>` : ''}</div></div>` : ''}
    <p class="suave pequeno">${esc(dia.racional || '')}</p>
    ${eligePeso ? '<p class="nota-sesion pequeno">Donde no hay peso, elige uno con el que te sobren las repeticiones de reserva (RIR) en la última serie. Lo anotas y la app ajusta desde ahí.</p>' : ''}
`;
}

/**
 * La sesión viva de hoy (nucleo/sesion-viva.js). Cada cambio se muestra con su porqué, lo que había antes y lo que queda
 * ahora; se aplica solo a los 10 segundos o al tocar "Aceptar", y "Rechazar" lo descarta por hoy. Uno a la vez. Lo
 * aplicado queda escrito en su ejercicio todo el día (E.vivaHecho), y lo rechazado no vuelve (E.vivaNo).
 */
let vivaActual = null, relojViva = null;
const grisAnterior = new Map(); // peso en gris de cada fila en el dibujo anterior (para girarlo cuando cambia)
// Fase 2 del plan del 28 de octubre de 2026: la serie de comprobación de hoy, la técnica pendiente de cada ejercicio y la
// puntería de RIR con que se corrige el consejo de cada serie. Se calculan al pintar la sesión (sesionHoy).
let extrasHoy = { comprobacion: null, tecnica: new Map(), correccion: 0, ultima: null, sePasa: false, actual: null };
// Si viene entrenando más duro de lo pedido (nucleo/sobrecarga.js): al fallo cuando el plan pedía reserva, o con más
// peso que el del plan. Basta el esfuerzo; la propuesta de descarga del coach pide además alguna señal de costo.
// Se calcula una vez por día y por sesión guardada.
let sobrecargaHoy = { clave: null, sePasa: false };
function sePasaHoy(f) {
  const clave = `${f}|${E.plan?.inicio}|${(E.sesiones || []).length}|${(E.sesiones || []).at(-1)?.id || ''}`;
  if (sobrecargaHoy.clave !== clave) {
    const asistidos = new Set(indice.ejercicios.filter(esAsistido).map(e => e.id));
    const s = E.plan?.dias?.length ? senalesSobrecarga({ plan: E.plan, sesiones: E.sesiones || [], bienestar: E.bienestar || {}, hoy: f, asistidos }) : null;
    sobrecargaHoy = { clave, sePasa: Boolean(s && s.sesiones >= 3 && s.senales.some(x => x.tipo === 'esfuerzo')) };
  }
  return sobrecargaHoy.sePasa;
}
function extrasDe(dia, f) {
  const tecnica = new Map(dia.ejercicios.filter(e => e.ejercicio_id).map(e => [e.ejercicio_id, tecnicaPendiente(e.ejercicio_id, E.sesiones, f)]).filter(([, m]) => m));
  const hechas = comprobaciones(E.sesiones.filter(s => s.fecha < f));
  // La de hoy queda en el ejercicio donde se anotó la predicción, aunque después ya no "toque" (por ejemplo, al guardar).
  const notas = E.notas[f] || {};
  let comprobacion = dia.ejercicios.find((e, k) => notas[idDe(e, k)]?.prediccion != null || notas[idDe(e, k)]?.comprobacion)?.ejercicio_id || null;
  if (!comprobacion && f === hoy() && !guardadaHoy(f)) {
    // Lo que carga una zona con molestia no va al fallo: las lesiones del perfil y las molestias de las últimas 2 semanas.
    const molestias = E.sesiones.filter(s => s.fecha >= sumarDias(f, -14)).flatMap(s => (s.notas || []).filter(n => ['leve', 'me_preocupa'].includes(n.respuestas?.molestia)).map(n => n.respuestas.dolor_zona));
    const zonas = [...articulacionesBloqueadas(R().lesiones, f), ...molestias.filter(Boolean)];
    comprobacion = comprobacionHoy({ dia, sesiones: E.sesiones, hoy: f, indice, plan: E.plan, zonas, pendiente: id => tecnica.get(id) || null, saltada: E.comprobacionNo || null })?.ejercicio_id || null;
  }
  // "Para aquí" va solo en el ejercicio de la serie que sigue: en todos a la vez sería ruido.
  const actual = siguienteSerie(dia, dia.ejercicios.map((e, k) => filasDe(f, e, k)))?.ejercicioIndice ?? null;
  return { comprobacion, tecnica, correccion: punteria(hechas, f)?.correccion || 0, ultima: hechas.at(-1) || null, sePasa: sePasaHoy(f), actual };
}
/**
 * Al empezar, la sesión se ajusta al tiempo de tu perfil, a tu ritmo (app/ritmo.js): si a tu ritmo no cabe, sale lo
 * menos importante (el core se acorta, no sale); si sobra bastante, entran accesorios opcionales, hasta lo razonable.
 * Es un cambio de la sesión viva: se ve el antes y el después, se aplica solo a los 10 segundos que se haya visto
 * (nucleo/cuenta-viva.js) y se puede rechazar, o deshacer después con un toque desde su nota.
 * Una vez por día; si ya elegiste el tiempo con la rueda, no se propone. Pedido de Francisco, 4 de noviembre de 2026:
 * "el tiempo se debería ajustar apenas empezar la sesión".
 */
function propuestaTiempo(dia, f) {
  if (!dia?.ejercicios?.length || esDesdeCero(dia) || E.tiempoHoy?.[f]?.firma === firmaDe(dia)) return null;
  const disponibles = Number(R().duracion_min) || null;
  if (!disponibles) return null;
  const hechas = hechasDelDia(E.registro?.[f]), empezada = Object.values(hechas).some(h => h.empezado);
  // Ya con varias series hechas, la sesión sigue como va: el ajuste es para el comienzo.
  if (Object.values(hechas).reduce((a, h) => a + h.trabajo, 0) > 3) return null;
  const marca = E.cardioHecho?.[f], cardioHecho = Boolean(marca?.hecho);
  const ritmo = factorRitmo();
  // El estiramiento de cierre también ocupa tiempo: si no se cuenta, el ajuste suma pesas y no queda para estirar.
  const base = { ejercicios: structuredClone(dia.ejercicios), cardio: dia.cardio ?? null, calentamiento: dia.calentamiento, estiramiento: estiramientoPendiente(dia, f) };
  const transcurridos = empezada ? Math.round(msActivos({ inicio: inicioDe(f), pausa: pausaDe(f), ahora: Date.now() }) / 6e4) : 0; // sin las pausas
  const quedan = Math.max(15, disponibles - transcurridos);
  const ahora = empezada ? minutosRestantes(base, hechas, cardioHecho, ritmo) : duracionReal(base, ritmo);
  if (ahora == null) return null;
  const sacarOpcionales = R().opcionales_al_empezar === true;
  const opcionales = sacarOpcionales ? base.ejercicios.filter(e => e.prioridad >= 4 && !hechas[e.ejercicio_id]?.empezado) : [];
  // Sin los opcionales, la pareja de una superserie que queda sola pasa a series normales y el orden se rehace.
  const sinSueltas = ejs => ejs.map((e, i) => ({ ...e, orden: i, superserie: e.superserie && ejs.filter(x => x.superserie === e.superserie).length > 1 ? e.superserie : null }));
  const baseAjuste = opcionales.length ? { ...base, ejercicios: sinSueltas(base.ejercicios.filter(e => !opcionales.includes(e))) } : base;
  // En la semana de descarga la sesión corta es a propósito: al empezar no se rellena con accesorios ni series (el 5 de
  // diciembre de 2026 la descarga de una persona de la beta subió a 3 series en los básicos y sumó dos ejercicios con 2 de reserva).
  const descarga = dia.semana != null && dia.semana === E.plan?.semana_descarga;
  const accesorios = !sacarOpcionales && !descarga && ahora < quedan - 15 ? accesoriosHoy(dia) : [];
  if (ahora <= quedan + 5 && !accesorios.length && !opcionales.length) return null;
  const r = opcionales.length && (duracionReal(baseAjuste, ritmo) ?? Infinity) <= quedan
    ? { ...baseAjuste, minutos: duracionReal(baseAjuste, ritmo), quitados: [], agregados: [] }
    : ajustarTiempo(baseAjuste, { minutos: quedan, hechas, cardioHecho, ritmo, accesorios, porId: indice.porId, topeSeries: topeSeriesHoy(), descarga, quitarCardio: false });
  r.quitados.push(...opcionales.map(e => e.ejercicio_id));
  if (!r.superseries?.length && !r.quitados.length && !r.agregados.length && r.cardio === base.cardio && JSON.stringify(r.ejercicios.map(e => e.series)) === JSON.stringify(base.ejercicios.map(e => e.series))) return null;
  const nombre = id => indice.porId.get(id)?.nombre || id;
  const ritmoTexto = textoRitmo();
  const juntas = r.superseries?.length ? `; junto ${r.superseries.map(ids => ids.map(nombre).join(' con ')).join(', ')} en superserie, sin quitar ejercicios` : '';
  const crece = r.agregados.length > 0 && !r.quitados.length;
  // Cabía igual: lo opcional sale porque la persona eligió mantener su tiempo sin lo opcional (preguntas del coach).
  const porPedido = opcionales.length > 0 && ahora <= quedan + 5;
  if (!crece && !porPedido && recorteGrande(base.ejercicios, r.ejercicios)) return null;
  // Rechazado dos veces en tres semanas: no se vuelve a proponer un recorte al empezar. El coach ofrece una vez subir el
  // tiempo del perfil (nucleo/tiempo-sesion.js) y Ajustar tiempo sigue a mano para el día que haga falta.
  if (!crece && !porPedido && rechazosDeTiempo(E.vivaNo || {}, f) >= RECHAZOS_PARA_CALLAR) return null;
  return {
    id: `tiempo:${f}`, tipo: 'tiempo', ejercicio_id: null, nombre: 'Tiempo de hoy',
    accion: crece ? `sumar ${lista(r.agregados.map(nombre).map(x => x.toLowerCase()))} como opcional` : `ajustar la sesión a tus ${disponibles} minutos`,
    hecho: crece ? `Sumé ${lista(r.agregados.map(nombre).map(x => x.toLowerCase()))} como opcional` : `Ajusté la sesión a tus ${disponibles} minutos`,
    motivo: crece ? `tienes ${disponibles} minutos y la sesión toma unos ${ahora}${ritmoTexto ? `, ${ritmoTexto}` : ''}`
      : porPedido ? `elegiste mantener tus ${disponibles} minutos sin lo opcional; hoy no van: ${lista(r.quitados.map(nombre))}`
        : `${empezada ? 'lo que falta' : 'la sesión'} toma unos ${ahora} minutos${ritmoTexto ? ` ${ritmoTexto}` : ''}${r.quitados.length ? `; hoy no van: ${lista(r.quitados.map(nombre))}` : ''}${juntas}`,
    antes: resumenSesion({ ejercicios: base.ejercicios, cardio: base.cardio, minutos: ahora }),
    ahora: resumenSesion({ ejercicios: r.ejercicios, cardio: r.cardio, minutos: r.minutos }),
    ejercicios: r.ejercicios, cardio: r.cardio, base, minutos: quedan,
  };
}
function vivaDe(dia, f) {
  if (!enCurso(f)) return null;
  const lugar = lugarDe(dia), equipo = lugar?.equipamiento || [];
  const enPlan = new Set((E.plan?.dias || []).flatMap(d => d.ejercicios.map(e => e.ejercicio_id)));
  const conHistorial = new Set(seriesAnotadas(E.sesiones, {}).map(s => s.ejercicio_id));
  // Nunca otro del mismo movimiento que el día ya trae (nucleo/movimientos.js): sería repetir el ejercicio.
  const patronesDia = new Set(dia.ejercicios.map(e => indice.porId.get(e.ejercicio_id)).filter(ej => ej?.tipo === 'aislamiento').map(ej => ej.patron));
  const candidato = (m, excluir) => indice.ejercicios
    .filter(ej => ej.musculos_primarios[0] === m && ej.tipo === 'aislamiento' && !ej.propio && !ej.extra && !excluir.has(ej.id) && tieneEquipo(ej, equipo)
      && !patronesDia.has(ej.patron) && ![...excluir].some(id => mismoMovimiento(id, ej.id)))
    .sort((a, b) => (enPlan.has(b.id) - enPlan.has(a.id)) || (conHistorial.has(b.id) - conHistorial.has(a.id)) || a.preferencia - b.preferencia)[0] || null;
  const alternativa = (id, excluir) => alternativas(id, { indice, equipamiento: equipo, bloqueadas: articulacionesBloqueadas(R().lesiones, f), nivel: D().nivel, excluir: [...excluir] })[0] || null;
  const g = E.tiempoHoy?.[f];
  const disponibles = g && g.minutos === null ? null : Number(g?.minutos ?? R().duracion_min) || null;
  const notas = Object.fromEntries(Object.entries(E.notas[f] || {}).map(([id, n]) => [id, n?.nota || '']));
  // Lo que falta y no son pesas (cardio como ejercicio o al final, core): también ocupa el tiempo que queda.
  const noPesas = e => ['cardio', 'core', 'movilidad'].includes(indice.porId.get(e.ejercicio_id)?.tipo);
  const marcaCardio = E.cardioHecho?.[f];
  const restoMin = minutosRestantes({ ejercicios: dia.ejercicios.filter(noPesas), cardio: dia.cardio, estiramiento: estiramientoPendiente(dia, f) }, hechasDelDia(E.registro[f] || {}), Boolean(marcaCardio?.hecho), factorRitmo());
  const v = sesionViva({ ...dia, ejercicios: dia.ejercicios.map(e => enSuMaquina(e, dia, f)) }, E.registro[f] || {}, { notas, porId: indice.porId, minutos: avance(dia).cifras.minutos, disponibles, restoMin,
    prioridad: R().musculos_prioridad || [], candidato, alternativa, incrementoDe: ej => incrementoPara(ej, lugar),
    cambioPorNota: (id, texto) => ejercicioDeNota(texto, indice, id), fase: faseSemana(E.plan, dia.semana), proximo: id => proximoDe(dia, f, id) });
  const ya = { ...(E.vivaNo?.[f] || {}), ...(E.vivaHecho?.[f] || {}) };
  // Un ajuste de tiempo que espera a verse no pisa lo que cambió mientras tanto: se calcula de nuevo con lo de ahora.
  // Con más de 3 series hechas ya no se propone (propuestaTiempo), y la sesión sigue como va.
  const huella = huellaAjuste(firmaDe(dia), hechasDelDia(E.registro?.[f]));
  if (!ajusteVigente(E.vivaPend?.[f], huella)) { delete E.vivaPend[f]; guardar(); }
  // El ajuste de tiempo va primero: después, lo de cada ejercicio.
  const tiempo = ya[`tiempo:${f}`] || E.vivaPend?.[f] ? null : propuestaTiempo(dia, f);
  // Lo que el coach dejó para la tabla en su respuesta a una nota: pasa al ejercicio como ajuste en vivo (con el antes,
  // el después y Rechazar), siempre que le queden series y el peso sea otro que el de la tabla.
  const delCoach = Object.entries(pesosDeNotas(f)).flatMap(([id, p]) => {
    const e = dia.ejercicios.find(x => x.ejercicio_id === id);
    if (!e || (e.unidad || 'reps') !== 'reps') return [];
    const hechas = (E.registro[f]?.[id] || []).filter(x => x?.hecho && deTrabajo(tipoDe(x))).length;
    if (hechas >= (Number(e.series) || 0)) return [];
    const actual = cargaHoyDe(e, dia, f).kg;
    if (actual != null && Math.abs(Number(actual) - p.kg) < 0.01) return []; // lo confirmó: no hay nada que cambiar
    const kg = `${coma(enUnidad(p.kg))} ${unidadPeso()}`;
    return [{ id: `coach-peso:${id}:${p.kg}:${p.indice}`, tipo: 'ajustar', ejercicio_id: id, nombre: nombreDe(e), carga_kg: p.kg,
      accion: `poner ${kg} en lo que queda`, hecho: `Puse ${kg} en lo que queda`, motivo: `${nombreAsistente()} lo recomendó en su respuesta a tu nota` }];
  });
  const nuevas = [...(tiempo ? [tiempo] : []), ...delCoach, ...v.propuestas].filter(p => !ya[p.id]).map(p => {
    const k = ['ajustar', 'agregar_serie'].includes(p.tipo) ? dia.ejercicios.findIndex(x => x.ejercicio_id === p.ejercicio_id) : -1;
    return k >= 0 && muestraMitad(brazosHoy(f, dia.ejercicios[k], k)) ? { ...p, accion: diciendoTotal(p.accion), hecho: diciendoTotal(p.hecho) } : p;
  });
  // El pendiente se calculó con las series que había: si se marcó otra, se pone al día antes de que se aplique solo.
  if (E.vivaPend?.[f]) {
    const vigente = pendienteAlDia(E.vivaPend[f], nuevas, ahoraSesion(f));
    if (vigente !== E.vivaPend[f]) { if (vigente) E.vivaPend[f] = vigente; else delete E.vivaPend[f]; guardar(); }
  }
  if (!E.vivaPend?.[f] && nuevas.length) { (E.vivaPend ||= {})[f] = { ...nuevas[0], desde: ahoraSesion(f), ...(nuevas[0].tipo === 'tiempo' ? { huella } : {}) }; guardar(); }
  // Vista previa del cambio pendiente: lo que hay y lo que quedaría, siempre a la vista.
  const pend = E.vivaPend?.[f] || null;
  const previa = pend && pend.tipo !== 'tiempo' && aplicarViva(dia.ejercicios, pend, E.registro[f] || {}, (id, orden, como) => {
    const ej = indice.porId.get(id);
    return { ejercicio_id: id, nombre: ej.nombre, orden, ...(como ? { series: como.series, reps_min: como.reps_min, reps_max: como.reps_max, rir: como.rir } : { ...prescripcion(ej, 3, D()), series: 3 }) };
  });
  // La nota del recorte se ve mientras la sesión siga como la dejó: con eso se puede volver al plan con un toque. Si
  // después cambió (por ejemplo, llegó otro plan de la cuenta), ya no cuenta lo que pasa ahora.
  const recorteVigente = E.tiempoHoy?.[f]?.firma === firmaDe(dia);
  const hechos = Object.values(E.vivaHecho?.[f] || {}).filter(h => h.tipo !== 'tiempo' || recorteVigente);
  return { ...v, pendiente: pend && { ...pend, antes: previa ? previa.antes : pend.antes, ahora: previa ? previa.ahora : pend.ahora }, hechos };
}
/** El texto corto del ajuste en vivo para la barra de descanso: el pendiente o, si no hay, el último aplicado en los
 *  últimos 3 minutos. El de tiempo no: cambia la sesión entera y se decide arriba, en la pantalla. */
const RECIENTE_MS = 3 * 60_000;
/** Un ajuste de peso con una serie hecha después: esa serie ya dejó otro peso, así que el del ajuste no se repite. */
const pesoSuperado = (h, f) => h.carga_kg != null && !ajusteVale({ kg: h.carga_kg, t: h.t }, E.registro[f]?.[h.ejercicio_id] || []);
function irAlAvisoViva() {
  const el = document.querySelector('[data-viva-pendiente]') || document.querySelector('.ajuste-vivo.hecho.reciente');
  el?.scrollIntoView({ block: 'center', behavior: sinMovimiento() ? 'auto' : 'smooth' });
}
function textoAvisoViva(o) {
  const pend = o?.pendiente;
  if (pend && pend.tipo !== 'tiempo') return `${pend.nombre ? `${pend.nombre}: ` : ''}voy a ${pend.accion} (${restanAceptar(pend, ahoraSesion(fechaSesionActiva(E, hoy())))} s). Toca para ver.`;
  // Lo ya aplicado se recuerda solo mientras a ese ejercicio le queden series: terminado, ya no sirve.
  const f = fechaSesionActiva(E, hoy()), dia = sesionDe(E.plan, f);
  const quedan = id => { const e = dia?.ejercicios.find(x => x.ejercicio_id === id); return e && (E.registro[f]?.[id] || []).filter(x => x?.hecho && deTrabajo(tipoDe(x))).length < (Number(e.series) || 0); };
  const h = (o?.hechos || []).filter(x => x.tipo !== 'tiempo' && x.t && Date.now() - x.t < RECIENTE_MS && quedan(x.ejercicio_id) && !pesoSuperado(x, f)).sort((a, b) => b.t - a.t)[0];
  return h ? `Ajuste en vivo: ${h.hecho}.` : '';
}
// La nota cambió el ejercicio solo hoy: si el de antes sigue en las próximas sesiones, un toque lo deja cambiado también
// ahí y en los planes nuevos (Francisco, 4 de diciembre de 2026: lo cambiaba cada semana y volvía el de antes).
function siempreHtml(h) {
  if (h.tipo !== 'reemplazar' || !h.de || !h.id) return '';
  const f = fechaSesionActiva(E, hoy());
  if (h.siempre) return '<p class="pequeno suave">También quedó en tus próximas sesiones.</p>';
  const n = (E.plan?.dias || []).filter(d => d.fecha > f && d.ejercicios.some(e => e.ejercicio_id === h.de)).length;
  if (!n) return '';
  return `<div class="fila-propuesta"><button type="button" class="boton chico" data-viva-siempre="${esc(h.id)}">También ${n === 1 ? 'en la próxima sesión' : `en las ${n} sesiones que vienen`}</button></div>`;
}
// ejercicioId null: lo de toda la sesión (agregar un ejercicio, abajo); 'tiempo': el ajuste de tiempo, arriba.
const vivaHtml = (o, ejercicioId) => {
  const deSesion = t => t === 'agregar_ejercicio' || t === 'tiempo';
  const es = t => (ejercicioId === 'tiempo' ? t === 'tiempo' : ejercicioId == null ? t === 'agregar_ejercicio' : false);
  const pend = o?.pendiente && (ejercicioId == null || ejercicioId === 'tiempo' ? es(o.pendiente.tipo) : o.pendiente.ejercicio_id === ejercicioId && !deSesion(o.pendiente.tipo)) ? o.pendiente : null;
  const hechos = (o?.hechos || []).filter(h => (ejercicioId == null || ejercicioId === 'tiempo' ? es(h.tipo) : h.ejercicio_id === ejercicioId && !deSesion(h.tipo)));
  return `${hechos.map(h => `<div class="ajuste-vivo hecho${h.t && Date.now() - h.t < RECIENTE_MS ? ' reciente' : ''}"><p><b>Ajuste en vivo:</b> ${esc(h.hecho)}, porque ${esc(h.motivo)}.</p>${pesoSuperado(h, fechaSesionActiva(E, hoy())) ? '' : `<p class="pequeno antes-ahora">Antes: ${esc(h.antes)} · Ahora: ${esc(h.ahora)}</p>`}${h.tipo === 'tiempo' ? '<div class="fila-propuesta"><button type="button" class="boton chico" data-tiempo-plan>Volver a la sesión del plan</button></div>' : ''}${siempreHtml(h)}</div>`).join('')}
  ${pend ? `<div class="ajuste-vivo pendiente" data-viva-pendiente><p><b>Voy a ${esc(pend.accion)}</b>, porque ${esc(pend.motivo)}.</p>
    <p class="pequeno antes-ahora">Antes: ${esc(pend.antes)} · Quedaría: ${esc(pend.ahora)}</p>
    <div class="fila-propuesta"><button type="button" class="boton chico primario" data-viva-si><span>Aceptar (<span data-viva-cuenta>${restanAceptar(pend, ahoraSesion(fechaSesionActiva(E, hoy())))}</span>)</span></button><button type="button" class="boton chico" data-viva-no>Rechazar</button></div></div>` : ''}`;
};

// Series anotadas hoy que no se ven: de ejercicios que quedaron fuera de la sesión cuando Sincronizar trajo otro plan a
// media sesión (nucleo/plan-al-sincronizar.js; Francisco, 9 de diciembre de 2026). Siguen en el teléfono: un toque las
// trae de vuelta, y la tarjeta dice cuáles son.
function rescateHtml(dia) {
  const fuera = seriesFuera(E, dia.fecha);
  if (!fuera.length) return '';
  const total = fuera.reduce((n, x) => n + x.hechas, 0);
  const nombres = fuera.map(x => indice.porId.get(x.ejercicio_id)?.nombre || x.ejercicio_id);
  const lista = nombres.length < 2 ? nombres.join('') : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
  return `<div class="aviso ojo rescate-series" role="status"><p><strong>${total === 1 ? '1 serie anotada no se ve' : `${total} series anotadas no se ven`}</strong></p>
    <p class="pequeno">${esc(lista)} ${nombres.length === 1 ? 'quedó' : 'quedaron'} fuera de la sesión al traer tu cuenta. Siguen guardadas en este teléfono.</p>
    <button type="button" class="boton primario" data-rescatar-series>Traerlas de vuelta</button></div>`;
}

function sesionHoy(dia) {
  const f = dia.fecha;
  // En este orden: el consejo de cada serie usa la técnica y la puntería de hoy, y los ajustes en vivo usan el consejo.
  extrasHoy = extrasDe(dia, f);
  if (enCurso(f)) consejosAlDia(dia, f);
  vivaActual = vivaDe(dia, f);
  const notas = E.notas[f] || {};
  const progreso = avance(dia), guardada = guardadaHoy(f);
  const todas = seriesAnotadas(E.sesiones, E.registro);
  // "Ajustar hoy" y los detalles se abren desde el nombre de la sesión, arriba (data-menu-sesion): así la primera
  // serie queda más arriba, como en Hevy. Los botones siguen aquí, escondidos, con sus manejadores.
  return `<section class="sesion-cab compacta" aria-label="Sesión de hoy" hidden>
    <div class="sesion-controles">
      <button type="button" class="boton chico" id="ajustar-hoy">${icono('ajustes')} Ajustar hoy</button>
      <button type="button" class="boton-icono" id="ver-detalles-sesion" aria-label="Detalles de la sesión">${icono('info')}</button>
    </div>
  </section>
  ${ajustableHoy(dia) && !guardada ? `<div class="fila-tiempo"><button type="button" class="boton chico boton-tiempo" id="ajustar-tiempo" aria-haspopup="dialog">${icono('reloj')}<span>${esc(etiquetaTiempo(dia))}</span><b>Ajustar tiempo</b></button></div>` : ''}
  ${rescateHtml(dia)}
  ${deshacerHtml(dia, f, guardada)}
  ${volverHtml(dia)}
  ${!guardada && !focoParaVolver(dia) && (dia.libre || /^cuerpo/.test(dia.plantilla || '')) ? `<button type="button" class="boton hoy-mi-semana" data-mi-semana aria-haspopup="dialog">${icono('calendario')}<span>Elegir la sesión de mi semana</span></button>` : ''}
  ${vivaHtml(vivaActual, 'tiempo')}
  ${filaPasosHtml(dia, f, 'cal')}
  ${dia.ejercicios.length || soloCardioHoy(dia) ? '' : `<div class="sesion-vacia-estado">${icono('pesa')}<h2>Comienza</h2><p class="suave">Agrega un ejercicio para empezar tu sesión</p></div>`}
  <ol class="ejercicios-hoy">${dia.ejercicios.map((e, k) => ejercicioHoy(e, k, f, e.ejercicio_id ? anteriorEj(e.ejercicio_id, f, dia.foco, dia) : null, notas[idDe(e, k)] || {}, dia)).join('')}</ol>
  ${vivaHtml(vivaActual, null)}
  ${cardioHtml(cardioDelDia(dia.cardio, E.cardioHecho?.[f]))}
  ${filaPasosHtml(dia, f, 'est')}
  ${progreso.total && progreso.hechas === progreso.total ? sesionCompletaHtml({ guardada }) : ''}
  <div class="fin-sesion">
    <button type="button" class="boton agregar-ejercicio" id="agregar-ejercicio-hoy">${icono('mas')} Agregar ejercicio</button>
    ${enCurso(f) || guardada ? `<button type="button" class="boton primario grande" id="terminar" data-terminar>${guardada ? 'Guardar de nuevo' : 'Terminar sesión'}</button>` : ''}
    <div class="fila-fin-sesion">
      <button type="button" class="boton" id="ajustes-sesion">${icono('ajustes')} Ajustes</button>
      ${enCurso(f) ? '<button type="button" class="boton peligro" id="descartar-sesion">Descartar sesión</button>' : ''}
    </div>
  </div>
  ${enCurso(f) || guardada ? '' : '<div class="acciones-sesion"><button type="button" class="boton primario grande" id="empezar" data-empezar>Empezar entrenamiento</button></div>'}
`;
}

function respuestasEjercicioHtml(e, id, nota) {
  const preguntas = K.por_ejercicio.preguntas.filter(p => !p.mostrar_si || Object.entries(p.mostrar_si).every(([q, vals]) => vals.includes(nota[q])));
  return `    ${e.nota && !/^Elige un peso/.test(e.nota) ? `<p class="pequeno suave">${esc(e.nota)}</p>` : ''}
      <div class="preguntas-ej">
        ${preguntas.map(p => `<div><span class="pequeno">${esc(p.texto)}</span>${p.tipo === 'escala'
          ? escala(`n-${id}-${p.id}`, p.min, p.max, nota[p.id], p.extremos, `data-nota="${id}" data-p="${p.id}" data-num`)
          : opcionesRadio(`n-${id}-${p.id}`, p.zonas ? [] : p.opciones, nota[p.id], `data-nota="${id}" data-p="${p.id}"`)}${p.zonas ? `<select data-nota="${id}" data-p="${p.id}"><option value="">Elige</option>${C.zonas[p.zonas].map(([z, t]) => `<option value="${z}"${nota[p.id] === z ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}</div>`).join('')}
        <label class="pequeno"><input type="checkbox" data-nota="${id}" data-p="para_entrenador"${chk(nota.para_entrenador)}> Que la vea mi entrenador</label>
      </div>
`;
}

/** Los minutos de un cardio del plan (los agregados antes de pisos y km venían en segundos). */
const minCardio = (e, x) => (x == null ? null : e.unidad === 'seg' ? Math.round(x / 60) : x);
/** Una serie de cardio, como Hevy: pisos (o km) y tiempo. Lo anterior va como "34 en 10:00". */
function filaCardio({ id, i, r, t, prev, e, cardio, etiq, nombre }) {
  const pisos = cardio === 'pisos';
  const distPrev = prev ? (pisos ? prev.reps : prev.distancia_m != null ? prev.distancia_m / 1000 : null) : null;
  const antes = prev ? [distPrev != null ? (pisos ? `${distPrev}` : `${coma(distPrev)} km`) : '', relojTexto(prev.duracion_seg)].filter(Boolean).join(' en ') : '';
  return `<div class="serie-contenedor"><button type="button" class="quitar-serie" data-quitar-serie="${id}" data-i="${i}" aria-label="Quitar la serie ${etiq[i]} de ${esc(nombre)}" tabindex="-1" hidden>Quitar</button><div class="serie tipo-${t}${r.hecho ? ' hecha' : ''} cardio">
      <button type="button" class="tipo-serie" data-tipo-serie="${id}" data-i="${i}" aria-label="Serie ${etiq[i]}, ${TIPOS_SERIE[t].nombre.toLowerCase()}. Cambiar el tipo">${etiq[i]}</button>
      <span class="antes num">${esc(antes)}</span>
      <input type="text" inputmode="${pisos ? 'numeric' : 'decimal'}" autocomplete="off" data-ej="${id}" data-i="${i}" data-c="dist" value="${esc(r.dist != null ? coma(r.dist) : '')}" placeholder="${esc(distPrev != null ? coma(distPrev) : '')}" aria-label="${pisos ? 'Pisos' : 'Kilómetros'}, serie ${etiq[i]}">
      <input type="text" inputmode="numeric" autocomplete="off" data-ej="${id}" data-i="${i}" data-c="seg" data-tiempo value="${esc(relojTexto(r.seg))}" placeholder="${esc(relojTexto(prev?.duracion_seg ?? (e.reps_max ? minCardio(e, e.reps_max) * 60 : null)))}" aria-label="Tiempo, en minutos y segundos, serie ${etiq[i]}">
      <button type="button" class="check" data-hecho="${id}" data-i="${i}" aria-pressed="${Boolean(r.hecho)}" aria-label="Serie ${etiq[i]} hecha">${r.hecho ? icono('visto', 'visto-serie') : ''}</button>
    </div></div>`;
}

/** Dominadas, fondos o asistidos con su fila C sin hacer: se dice en palabras qué hacer, porque no hay "la mitad del
 *  peso" que leer en la fila (Francisco, 28 de octubre de 2026: "calentamiento dominadas poco claro"). */
const calentarCorporal = (ej, aprox, filas) => Boolean(modoCalentamiento(ej) && aprox[0]?.reps
  && filas.some(x => x?.aprox != null && !x.hecho) && !filas.some(x => x?.hecho && deTrabajo(tipoDe(x))));

/** Técnica primero (nucleo/tecnica-primero.js): qué pasó la vez anterior, los pasos de la ficha y la pregunta de hoy, que
 *  queda en la nota del ejercicio como en "Cómo te fue". */
function tecnicaHtml(e, id, nota, ej) {
  const motivo = extrasHoy.tecnica.get(e.ejercicio_id);
  if (!motivo) return '';
  const a = avisoTecnica(motivo, ej ? tecnicaDe(ej, TECNICA).pasos : []), campo = Object.keys(a.si)[0];
  return `<div class="aviso-ej tecnica-primero">
      <p><b>Técnica primero.</b> ${esc(a.texto)}</p>
      <details data-panel="tec-${id}"${abiertos.has(`tec-${id}`) ? ' open' : ''}><summary>Cómo hacerlo</summary>${a.pasos.length ? `<ol>${a.pasos.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}<p>${esc(a.como)}</p></details>
      <div class="fila-pregunta" role="group" aria-label="${esc(a.pregunta)}"><span>${esc(a.pregunta)}</span>
        <span class="botones"><button type="button" class="boton chico" data-tecnica="${id}" data-valor="si" aria-pressed="${nota[campo] === a.si[campo]}">Sí</button><button type="button" class="boton chico" data-tecnica="${id}" data-valor="no" aria-pressed="${nota[campo] === a.no[campo]}">Todavía no</button></span></div>
    </div>`;
}

/** "Para aquí" (fase 2 del plan del 28 de octubre de 2026): a quien viene entrenando más duro de lo pedido, el número
 *  donde parar en la serie que sigue para dejar la reserva del plan. Con la sesión de hoy ya hecha, nada. */
function paraAquiHtml(e, k, siguiente) {
  if (!extrasHoy.sePasa || k !== extrasHoy.actual || !siguiente?.reps || !(e.rir > 0) || ['seg', 'm'].includes(e.unidad) || modoCardio(e) || extrasHoy.comprobacion === e.ejercicio_id) return '';
  const cual = /^\d+$/.test(String(siguiente.etiqueta)) ? `En la serie ${siguiente.etiqueta}` : 'En la serie que sigue';
  return `<div class="aviso-ej para-aqui"><p><b>Para aquí.</b> ${cual}, para en ${siguiente.reps} aunque te queden ganas: deja ${e.rir} en reserva. La última tiene que salir igual de limpia que la primera.</p></div>`;
}

/** La serie de comprobación de hoy (nucleo/comprobacion-rir.js): antes, cuántas cree que salen; después, la puntería. */
function comprobacionHtml(e, id, nota, filas) {
  if (extrasHoy.comprobacion !== e.ejercicio_id) return '';
  const c = nota.comprobacion;
  if (c) return `<div class="aviso-ej comprobacion"><p><b>Serie de comprobación.</b> ${esc(textoComprobacion(c.predichas, c.reales))}</p></div>`;
  const pred = nota.prediccion ?? null, u = extrasHoy.ultima;
  // Sin una serie de trabajo por hacer ya no hay dónde comprobar: queda para otro día.
  if (pred == null && !filas.some(x => deTrabajo(tipoDe(x)) && !x.hecho)) return '';
  const opciones = Array.from({ length: 38 }, (_, i) => i + 3).map(n => `<option value="${n}"${pred === n ? ' selected' : ''}>${n}</option>`).join('');
  return `<div class="aviso-ej comprobacion">
      <p><b>Serie de comprobación.</b> La última serie de hoy va hasta que la repetición siguiente ya no salga con buena técnica: así sabes cuánto te queda de verdad.${u ? ` La vez anterior creíste ${u.predichas} y salieron ${u.reales}.` : ''}</p>
      <label class="fila-pregunta"><span>${pred == null ? 'Antes de empezarla, ¿cuántas crees que salen?' : 'Creíste que salen'}</span><select data-comprobacion="${id}"><option value="">Elige</option>${opciones}</select></label>
      ${pred == null ? '' : '<p class="pequeno suave">Es la serie F de abajo: escribe cuántas salieron y márcala.</p>'}
      <button type="button" class="enlace" data-comprobacion-no="${id}">Hoy no</button>
    </div>`;
}

/** El aviso entre series para subir al siguiente nivel, con sus tres salidas (o dos, si ya no quedan series hoy). */
function nivelHtml(id, p) {
  const opciones = OPCIONES_NIVEL.filter(o => o.alcance !== 'serie' || p.quedan > 0);
  return `<div class="aviso-nivel" role="note"><p>${esc(p.texto)}</p><div class="aviso-nivel-botones">${opciones.map((o, j) =>
    `<button type="button" class="boton chico${j === 0 ? ' primario' : ''}" data-nivel="${id}" data-alcance="${o.alcance}">${esc(o.texto)}</button>`).join('')}</div></div>`;
}
function ejercicioHoy(e, k, f, previas, nota, dia) {
  const id = idDe(e, k);
  const aprox = filasDe(f, e, k).some(x => x?.aprox != null) ? aproximacionesHoy(dia, e, E.registro[f]?.[id], f) : [];
  const g = grupos(dia.ejercicios)[k];
  const ej = indice.porId.get(e.ejercicio_id);
  const filas = filasDe(f, e, k);
  const etiq = etiquetas(filas);
  // Por tiempo con disco (la plancha con peso, nucleo/siguiente-nivel.js): aparece la columna de kilos.
  const segKg = e.unidad === 'seg' && (Number(e.carga_kg) > 0 || filas.some(x => Number(x?.kg) > 0));
  // Subir al siguiente nivel: el aviso va entre series y la serie que sigue se marca en verde.
  const nivel = nivelHoy(e, filas, previas, dia, nota);
  const u = unidadPeso();
  const seg = e.unidad === 'seg';
  const dist = e.unidad === 'm'; // peso y distancia, como la caminata del granjero
  const cardio = modoCardio(e); // escaladora en pisos y tiempo; trotadora, caminata y trote en km y tiempo
  const conEsfuerzo = ajuste('esfuerzo'); // la columna RPE o RIR se puede ocultar en Ajustes de la sesión
  // Qué es el peso anotado: la ayuda de la máquina (asistidos) o lo que se agrega al cuerpo (lastre).
  const ejCat = indice.porId.get(e.ejercicio_id);
  const queEs = esAsistido(ejCat) ? 'ayuda' : conLastre(ejCat) ? 'lastre' : '';
  // Con peso en las dos manos, el encabezado dice si va el de cada una o el de las dos juntas (Más, Unidades). Se guarda
  // siempre la suma (nucleo/manos.js). Sin saberlo, se lee como la suma y se pregunta una vez, aquí mismo.
  const dos = !queEs && conLasDosManos(ejCat), juntas = dos && R()?.mancuernas === 'par', poleas = cargaDeManos(ejCat) === 'poleas';
  const preguntaPar = dos && ejCat.equipamiento.some(q => ['mancuernas', 'kettlebells', 'poleas'].includes(q)) && R() && !R().mancuernas;
  // Isolaterales: con dos brazos se ve el total y con uno, lo de cada brazo; se guarda el total (nucleo/brazos.js).
  const maquina = e.ejercicio_id ? maquinaHoy(e.ejercicio_id, dia) : null;
  const brazos = brazosHoy(f, e, k), visto = kg => kgVisto(kg, brazos);
  // De a un lado por vez (nucleo/lados.js): una columna por lado. El lado 2 copia el lado 1 salvo que se escriba otro.
  const lados = !cardio && !dist && porLados(ejCat, { brazos });
  const prevLados = lados && previas?.fecha ? ladosDeSesion(e.ejercicio_id, previas.fecha) : null;
  const cabKg = queEs || (brazos === 'uno' ? u : brazos === 'mano' ? `${u} c/u` : brazos === 'dos' || juntas ? `${u} total` : u); // con un brazo hay dos columnas de reps y no cabe más
  const nombreKg = `${u === 'lb' ? 'Libras' : 'Kilos'}${queEs ? ` de ${queEs}` : brazos === 'uno' ? ' de cada brazo' : brazos === 'mano' ? (poleas ? ' de cada polea' : ' de cada mancuerna') : juntas ? (poleas ? ' de las dos poleas' : ' de las dos mancuernas') : brazos ? ' en total' : ''}`;
  let iTrabajo = 0; // posición entre las series de trabajo, para mostrar lo de la vez anterior
  let repsHoy = null; // las repeticiones que sugirió el consejo de la última serie hecha
  let repsAconsejadas = null; // solo si el consejo pidió un número distinto: ahí el gris muestra ese y no el rango
  let rangoAconsejado = null; // el rango que pidió ese consejo ("6 a 8"): el mismo que dice su texto
  let pidioMenos = false; // el consejo pidió menos por cumplir el esfuerzo: ahí no se busca el récord
  let siguiente = null; // la primera serie de trabajo por hacer, con sus repeticiones en gris (para "Para aquí")
  // Un ajuste en vivo que cambió el peso (nota "pesado", "fácil"…): manda en las filas que quedan.
  const ajusteKg = ajusteKgDe(f, e);
  const cargaHoy = cardio ? { kg: null, fatiga: null } : cargaHoyDe(e, dia, f);
  const cargaPlan = cargaHoy.kg;
  // El consejo del entrenador va solo bajo la última serie de trabajo hecha: las anteriores ya se leyeron.
  const ultimaHecha = ultimaDeTrabajo(filas);
  const lineaConsejo = ultimaHecha < 0 ? null : consejoVisible(filas[ultimaHecha], { ajuste: ajusteKg, quedan: filas.filter(x => !x.hecho && deTrabajo(tipoDe(x))).length,
    pendiente: vivaActual?.pendiente?.ejercicio_id === e.ejercicio_id ? vivaActual.pendiente : null, peso: kg => `${coma(enUnidad(visto(kg)))} ${u}` });
  const debil = lados ? ladoDebil(filas.filter(x => x.hecho && deTrabajo(tipoDe(x))), { seg }) : null;
  // Terminado (todas las de trabajo hechas, sin un ajuste por decidir en él): el consejo final va en la tarjeta de
  // cierre (app/cierre-ejercicio.js) en vez de una línea bajo la última serie.
  const conCierre = !cardio && ultimaHecha >= 0 && !filas.some(x => !x.hecho && deTrabajo(tipoDe(x))) && esCierre(filas[ultimaHecha].consejo)
    && vivaActual?.pendiente?.ejercicio_id !== e.ejercicio_id;
  // "+ Calentamiento" a la vista (lo pidió Francisco el 4 de octubre; antes solo estaba en el menú ⋮): en los ejercicios
  // con peso, mientras no tengan series de calentamiento ni una de trabajo hecha. Va donde aparecen esas series.
  const calHtml = !cardio && !seg && !dist && !queEs && ejCat && !sinCargaExterna(ejCat)
    && !filas.some(x => tipoDe(x) === 'calentamiento') && !filas.some(x => x.hecho && deTrabajo(tipoDe(x)))
    ? `<button type="button" class="agregar-cal" data-agregar-cal="${id}" aria-label="${esc(`Agregar series de calentamiento a ${e.nombre || ej?.nombre || ''}`)}">+ Calentamiento</button>` : '';
  const filasHtml = filas.map((r, i) => {
    const t = tipoDe(r);
    const trabajo = deTrabajo(t);
    const prev = trabajo ? previas?.series[iTrabajo++] : null;
    if (cardio) return filaCardio({ id, i, r, t, prev, e, cardio, etiq, nombre: e.nombre || ej?.nombre || id });
    // En gris va lo que se guarda si marcas sin escribir: lo que ya levantaste hoy, el plan (o lo calculado desde tu
    // historial si el plan no trae peso) o la vez anterior.
    // Las de calentamiento puestas por la app traen su peso y repeticiones en gris (aproximacionesHoy).
    const sug = r.aprox != null ? aprox[r.aprox] : null;
    const kgGris = trabajo ? pesoSiguiente(filas, i, { ajuste: ajusteKg, cargaPlan, anterior: anteriorSirve(ej, previas?.fecha, f) ? prev?.carga_kg : null }) : sug?.kg ?? null;
    const repsGris = seg ? e.reps_min : trabajo && repsHoy != null ? repsHoy : dist ? e.reps_max : trabajo ? repsObjetivoDe(e, kgGris, f, dia) : sug?.reps ?? null;
    // El récord al alcance, para buscarlo cuando conviene (no si se acaba de pedir menos por cumplir el esfuerzo): solo en la serie que sigue de toda la sesión (una frase a la
    // vez en pantalla), con la sesión empezada, y si queda a dos repeticiones o menos de las pedidas.
    let alcance = '';
    if (trabajo && !r.hecho && !pidioMenos && brazos !== 'uno' && !siguiente && t !== 'fallo' && !seg && !dist && e.ejercicio_id && enCurso(f) && esElQueSigue(dia, f, k)) {
      const comoSerie = x => ({ carga_kg: x.kg ?? null, reps: x.reps ?? null });
      const antes = [...seriesAqui(e.ejercicio_id, dia, {}).filter(x => x.ejercicio_id === e.ejercicio_id && x.fecha <= f && x.brazos !== 'uno'),
        ...filas.slice(0, i).filter(x => x?.hecho && deTrabajo(tipoDe(x))).map(comoSerie)];
      alcance = textoRecordAlAlcance(recordAlAlcance(antes, { carga_kg: r.kg ?? kgGris, reps: r.reps ?? repsGris },
        { asistido: esAsistido(ejCat), descarga: dia.semana != null && dia.semana === E.plan?.semana_descarga }));
    }
    // Lo que se ve en gris: el rango del plan ("6 a 8"), no un solo número (Francisco, 11 de noviembre de 2026). Si
    // el consejo de la serie anterior ya pidió un número para esta, se ve ese. Al marcar sin escribir se sigue
    // guardando el número calculado (repsGris), que queda a la vista en el campo.
    const conRango = trabajo && !seg && !dist && Boolean(rangoAconsejado || (repsAconsejadas == null && e.reps_min != null && e.reps_max != null && Number(e.reps_max) > Number(e.reps_min)));
    const repsVista = conRango ? rangoAconsejado || `${e.reps_min} a ${e.reps_max}` : seg ? relojTexto(repsGris) : repsGris ?? '';
    // La serie que sigue, en verde, cuando se puede mejorar: el aviso de subir de nivel o el último consejo fue subir.
    const mejorable = trabajo && !r.hecho && !siguiente && (nivel || lineaConsejo?.tipo === 'subir');
    if (trabajo && !r.hecho && !siguiente) siguiente = { etiqueta: etiq[i], reps: repsGris };
    if (trabajo && r.hecho) { repsHoy = repsTrasSerie(r); repsAconsejadas = r.consejo?.reps ?? null; rangoAconsejado = rangoPedido(r.consejo); pidioMenos = Boolean(r.consejo?.verRango && rangoAconsejado); }
    const parPrev = prev && prevLados ? prevLados[iTrabajo - 1] : null;
    const antes = prev && parPrev ? (seg ? `${parPrev[0]}·${parPrev[1]} s` : `${prev.carga_kg != null ? `${coma(enUnidad(visto(prev.carga_kg)))} × ` : ''}${parPrev[0]}·${parPrev[1]}`)
      : prev ? (seg ? ((prev.duracion_seg ?? prev.reps) != null ? `${prev.duracion_seg ?? prev.reps} s` : '')
      : dist ? `${prev.carga_kg != null ? `${coma(enUnidad(prev.carga_kg))} × ` : ''}${prev.distancia_m != null ? `${prev.distancia_m} m` : ''}`
      : `${prev.carga_kg != null ? `${coma(enUnidad(visto(prev.carga_kg)))} × ` : ''}${prev.reps ?? ''}`) : '';
    // Debajo, cuántas repeticiones sobraron esa vez, en palabras ("@ 7,5 rpe" no lo entendía un usuario nuevo).
    const rpePrev = prev && !seg && !dist ? prev.rpe ?? (prev.rir != null ? 10 - prev.rir : null) : null;
    const sobraron = rpePrev != null ? Math.floor(10 - rpePrev) : null;
    const esfPrev = sobraron != null && conEsfuerzo ? (rpePrev >= 10 ? 'al fallo' : sobraron === 1 ? 'sobró 1' : sobraron < 1 ? 'al límite' : `sobraron ${sobraron}`) : '';
    // Lo de hace más de 4 semanas lleva su fecha: "Anterior" puede ser de meses atrás.
    const cuando = antes ? fechaAnterior(previas?.fecha, f) : '';
    const antesHtml = `${esc(antes)}${esfPrev ? `<small class="antes-esf">${esc(esfPrev)}</small>` : ''}${cuando ? `<small class="antes-esf">${esc(cuando)}</small>` : ''}`;
    // Como en Hevy, tocar lo de la vez anterior lo copia a la fila (sin marcarla).
    const copiar = prev && !r.hecho && antes ? ` data-copiar="${id}" data-i="${i}" data-kg="${prev.carga_kg ?? ''}" data-reps="${seg ? prev.duracion_seg ?? prev.reps ?? '' : dist ? prev.distancia_m ?? '' : prev.reps ?? ''}"` : '';
    return `<div class="serie-contenedor"><button type="button" class="quitar-serie" data-quitar-serie="${id}" data-i="${i}" aria-label="Quitar la serie ${etiq[i]} de ${esc(e.nombre || ej?.nombre || id)}" tabindex="-1" hidden>Quitar</button><div class="serie tipo-${t}${r.hecho ? ' hecha' : ''}${seg ? ' seg' : dist ? ' dist' : !conEsfuerzo ? ' sin-esfuerzo' : ''}${lados ? ' lados' : ''}${r.record?.length && r.hecho ? ' con-record' : ''}${segKg ? ' con-kg' : ''}${mejorable ? ' mejorable' : ''}">
      <button type="button" class="tipo-serie" data-tipo-serie="${id}" data-i="${i}" aria-label="Serie ${etiq[i]}, ${TIPOS_SERIE[t].nombre.toLowerCase()}${r.record?.length && r.hecho ? ', récord' : ''}. Cambiar el tipo">${etiq[i]}${r.record?.length && r.hecho ? icono('trofeo', 'icono trofeo-serie') : ''}</button>
      ${copiar ? `<button type="button" class="antes num"${copiar} aria-label="${esc(`La vez anterior: ${antes} ${esfPrev}. Copiar a la serie ${etiq[i]}`)}">${antesHtml}</button>` : `<span class="antes num">${antesHtml}</span>`}
      ${seg && !segKg ? '' : `<input type="text" inputmode="decimal" autocomplete="off" data-ej="${id}" data-i="${i}" data-c="kg" value="${esc(coma(enUnidad(visto(r.kg))))}" placeholder="${esc(coma(enUnidad(visto(kgGris))))}" aria-label="${nombreKg}, serie ${etiq[i]}">`}
      ${enCeldaRango(lados && conRango, `<input type="text" inputmode="numeric" autocomplete="off" data-ej="${id}" data-i="${i}" data-c="reps"${seg ? ' data-tiempo' : ''}${conRango ? ` class="con-rango${lados ? ' rango-doble' : ''}"` : ''} value="${esc(seg ? relojTexto(r.reps) : r.reps ?? '')}" placeholder="${esc(repsVista)}" aria-label="${seg ? 'Tiempo, en minutos y segundos' : dist ? 'Metros' : 'Repeticiones'}${lados ? ', lado 1' : ''}, serie ${etiq[i]}">`, e)}
      ${lados ? enCeldaRango(conRango, `<input type="text" inputmode="numeric" autocomplete="off" data-ej="${id}" data-i="${i}" data-c="reps2"${seg ? ' data-tiempo' : ''}${conRango && r.reps == null ? ' class="con-rango rango-doble"' : ''} value="${esc(seg ? relojTexto(r.reps2) : r.reps2 ?? '')}" placeholder="${esc(r.reps != null ? (seg ? relojTexto(r.reps) : r.reps) : repsVista)}" aria-label="${seg ? 'Tiempo' : 'Repeticiones'}, lado 2, serie ${etiq[i]}. Si lo dejas vacío, es igual al lado 1">`, e) : ''}
      ${seg ? (r.hecho ? (trabajo && conEsfuerzo ? `<select class="sobra-serie" data-ej="${id}" data-i="${i}" data-c="sobra" aria-label="${esc(`Segundos que te sobraban con buena técnica, serie ${etiq[i]}`)}">${SOBRAS.map(([v, t]) => `<option value="${v}"${String(r.sobra ?? '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select>` : '<span aria-hidden="true"></span>') : !ajuste('cronoFila') ? '<span aria-hidden="true"></span>' : `<button type="button" class="crono-serie" data-crono="${id}" data-i="${i}" aria-label="Contar los segundos de la serie ${etiq[i]}">${icono('reloj', 'icono')}</button>`) : dist || !conEsfuerzo ? '' : trabajo ? cajaEsfuerzo(id, i, r, e, etiq[i]) : '<span aria-hidden="true"></span>'}
      <button type="button" class="check" data-hecho="${id}" data-i="${i}" aria-pressed="${Boolean(r.hecho)}" aria-label="Serie ${etiq[i]} hecha">${r.hecho ? icono('visto', 'visto-serie') : ''}</button>
      ${lados && trabajo && i === ultimaHecha && debil ? `<p class="consejo bajar lado-debil">${esc(textoLadoDebil(debil, seg))}</p>` : ''}
      ${lineaConsejo && i === ultimaHecha && !conCierre ? `<p class="consejo ${lineaConsejo.tipo}">${esc(lineaConsejo.texto)}</p>` : ''}
      ${alcance ? `<p class="consejo record-alcance">${icono('trofeo')}<span>${esc(alcance)}</span></p>` : ''}</div></div>`;
  }).join('');
  // En una superserie, el descanso va al terminar la vuelta (se elige en el último ejercicio).
  const desc = g ? descansoVuelta(dia.ejercicios, g, dia) : descansoDe(e, k, dia);
  // Con calentamientos, su descanso es variable y se dice aparte (nucleo/calentamiento.js). Nunca queda en 0: si el
  // descanso de trabajo está apagado, se calcula con el típico del ejercicio (nucleo/descanso-ejercicio.js).
  const nCal = filas.filter(x => tipoDe(x) === 'calentamiento').length, rCal = rangoDescansoCalentamiento(nCal, baseCalentamiento(desc, ej, e.prioridad));
  const descTexto = g && g.pos < g.total ? 'Sin descanso, sigue la superserie'
    : `Descanso ${desc ? relojTexto(desc) : 'apagado'}${rCal && rCal[1] ? ` · calentamiento ${rCal[0] === rCal[1] ? relojTexto(rCal[0]) : `${relojTexto(rCal[0])} a ${relojTexto(rCal[1])}`}` : ''}`;
  const nombre = e.nombre || ej?.nombre || id;
  return `<li class="ej tarjeta${g ? ` en-superserie ss-${g.letra}${g.pos === 1 ? ' ss-inicio' : ''}${g.pos === g.total ? ' ss-fin' : ''}` : ''}" id="ej-${id}" data-orden-id="${e.ejercicio_id || `i${k}`}"${g ? ` aria-label="${esc(nombre)}, superserie ${g.letra}, ejercicio ${g.pos} de ${g.total}"` : ''}>
    <div class="ej-cab">
      ${ej ? `<button type="button" class="ej-abrir" data-ficha="${e.ejercicio_id}" aria-label="${esc(nombre)}: cómo se hace y por qué">${miniatura(e.ejercicio_id)}</button>` : `<span class="miniatura vacia"></span>`}
      <div class="ej-textos"><span class="nombre">${g ? `<span class="chip-ss">${etiquetaSuperserie(g)}</span>` : ''}${esc(nombre)}</span>
        <span class="ej-sub num">${esc(cardio ? `${e.series} × ${minCardio(e, e.reps_min)}${e.reps_max !== e.reps_min ? ` a ${minCardio(e, e.reps_max)}` : ''} min` : `${e.series} × ${e.reps_min}${e.reps_max !== e.reps_min ? ` a ${e.reps_max}` : ''}${sufijo(e)}${dist ? '' : e.rir > 0 ? ` · deja ${coma(e.rir)} en reserva` : ' · al fallo'}${queEs && e.carga_kg ? ` · ${peso(e.carga_kg)} de ${queEs}` : ''}`)}</span>
        ${ej ? '' : '<span class="chip">Indicado por tu profesional</span>'}
        ${ej && E.notasFijas?.[e.ejercicio_id] ? `<button type="button" class="nota-fija" data-nota-fija="${id}" aria-label="Nota fija: ${esc(E.notasFijas[e.ejercicio_id])}. Editar">${icono('lapiz', 'icono icono-chico')}<span>${esc(E.notasFijas[e.ejercicio_id])}</span></button>` : ''}</div>
      <button type="button" class="boton-icono menu-ej" data-mas="${id}" aria-label="Más opciones de ${esc(nombre)}">${icono('puntos')}</button>
    </div>
    <textarea class="nota-ej" rows="1" data-nota="${id}" data-p="nota" data-visible placeholder="Nota para tu entrenador" aria-label="Nota para tu entrenador sobre ${esc(nombre)}">${esc(nota.nota || '')}</textarea>
    <div class="nota-acciones"><button type="button" class="nota-accion" data-hablar="${id}" aria-label="${esc(`Hablar con ${nombreAsistente()} sobre ${nombre}`)}">${icono('chat')}<span>Hablar con ${esc(nombreAsistente())}</span></button>${ej ? `<button type="button" class="nota-accion" data-nota-para-mi="${id}" aria-label="${esc(`Guardar como nota para mí: aparece cada vez que haga ${nombre}`)}">${icono('lapiz')}<span>Guardar para mí</span></button>` : ''}</div>
    <div class="nota-respuesta" data-respuesta-nota="${id}" aria-live="polite">${respuestaNotaHtml(f, id)}</div>
    ${muestraMitad(brazos) ? diciendoTotal(vivaHtml(vivaActual, e.ejercicio_id)) : vivaHtml(vivaActual, e.ejercicio_id)}
    ${cargaHoy.red && !filas.some(x => x.hecho && deTrabajo(tipoDe(x))) ? `<p class="consejo bajar" data-red-peso>${esc(textoRed(cargaHoy.red, brazos))}</p>` : ''}
    ${cargaHoy.partida && !filas.some(x => x.hecho && deTrabajo(tipoDe(x))) ? `<p class="consejo" data-peso-partida>${esc(textoPartida({ ...cargaHoy.partida, kg: cargaHoy.kg ?? cargaHoy.partida.kg }, kg => `${coma(enUnidad(visto(kg)))} ${unidadPeso()}`))}</p>` : ''}
    ${cargaHoy.fatiga && !filas.some(x => x.hecho && deTrabajo(tipoDe(x))) ? `<p class="consejo bajar">${esc(textoFatiga(cargaHoy, brazos))}</p>` : ''}
    ${!cardio && !seg && !dist && !queEs && ejCat && !sinCargaExterna(ejCat) && cargaPlan == null && !(maquina > 1) && !previas?.series?.length && !filas.some(x => x.hecho || x.kg != null) ? `<p class="consejo" data-primera-vez>${esc(textoPrimeraVez(e))}</p>` : ''}
    ${calentarCorporal(ejCat, aprox, filas) ? `<p class="nota-sesion pequeno"><strong>Calentamiento, fila C:</strong> ${esc(textoCalentamientoCorporal(aprox, modoCalentamiento(ejCat)))}</p>` : ''}
    ${tecnicaHtml(e, id, nota, ej)}
    ${comprobacionHtml(e, id, nota, filas)}
    ${paraAquiHtml(e, k, siguiente)}
    ${g && g.pos < g.total ? `<div class="linea-descanso sin-toque linea-ss">${icono('reloj')} <span>${esc(descTexto)}</span><button type="button" class="separar-ss" data-separar-ss="${id}" aria-label="Separar la superserie ${g.letra}">Separar</button></div>` : `<button type="button" class="linea-descanso" data-descanso-ej="${id}">${icono('reloj')} ${esc(descTexto)}</button>`}
    ${maquina && maquinas(e.ejercicio_id).length > 1 ? `<div class="maquina-fila"><button type="button" class="maquina-ej" data-maquina="${id}">${icono('pesa', 'icono icono-chico')}<span>${esc(nombreMaquina(maquina, nombresMaquinas(e.ejercicio_id)))}</span>${icono('flecha', 'icono icono-chico')}</button><span class="maquina-para pequeno suave">Cada una guarda sus pesos</span></div>${maquina > 1 && cargaPlan == null && !previas ? '<p class="consejo">Primera vez en esta máquina: parte liviano.</p>' : ''}` : ''}
    ${brazos === 'dos' || brazos === 'uno' ? `<div class="brazos-ej"><div class="segmentos" role="group" aria-label="${esc(`Uno o dos brazos en ${e.nombre || ej?.nombre || ''}`)}">${[['dos', 'Dos brazos'], ['uno', 'Un brazo']].map(([v, t]) => `<button type="button" data-brazos="${id}" data-modo="${v}" aria-pressed="${brazos === v}">${t}</button>`).join('')}</div>${cargaPlan ? `<span class="pequeno suave">${brazos === 'dos' ? `Anota el total: ${coma(enUnidad(cargaPlan))} ${u} son ${coma(enUnidad(cargaPlan / 2))} por brazo` : 'Anota lo de cada brazo. Un lado y después el otro, sin descanso'}</span>` : ''}</div>` : ''}
    ${preguntaPar ? `<div class="brazos-ej"><span class="pequeno suave">¿Qué peso anotas?</span><div class="segmentos" role="group" aria-label="Qué peso anotas en los ejercicios con peso en las dos manos">${[['mano', 'Cada mano'], ['par', 'Las dos juntas']].map(([v, t]) => `<button type="button" data-anoto-mancuernas="${v}" aria-pressed="false">${t}</button>`).join('')}</div></div>` : ''}
    <div class="tabla-series${cardio ? ' cardio' : seg ? ' seg' : dist ? ' dist' : !conEsfuerzo ? ' sin-esfuerzo' : ''}${lados ? ' lados' : ''}${segKg ? ' con-kg' : ''}">
      ${cardio ? `<div class="cab-series"><span aria-hidden="true">Serie</span><span aria-hidden="true">Anterior</span><span aria-hidden="true">${cardio === 'pisos' ? 'Pisos' : 'Km'}</span><span aria-hidden="true">Tiempo</span><span aria-hidden="true">${icono('visto', 'icono icono-chico')}</span></div>` : `<div class="cab-series"><span aria-hidden="true">Serie</span><span aria-hidden="true">Anterior</span>${seg && !segKg ? '' : `<span aria-hidden="true">${cabKg}</span>`}${lados ? '<span aria-hidden="true">Lado 1</span><span aria-hidden="true">Lado 2</span>' : `<span aria-hidden="true">${seg ? 'Seg' : dist ? 'Metros' : brazos === 'uno' ? 'Reps c/u' : 'Reps'}</span>`}${seg ? `<span aria-hidden="true">${conEsfuerzo ? 'Sobra' : ''}</span>` : dist || !conEsfuerzo ? '' : `<button type="button" class="cab-rir" data-ayuda-rir aria-label="Qué es el ${modoEsfuerzo(R()) === 'rir' ? 'RIR' : 'RPE'}">${modoEsfuerzo(R()) === 'rir' ? 'RIR' : 'RPE'}</button>`}<span aria-hidden="true">${icono('visto', 'icono icono-chico')}</span></div>`}
      ${calHtml}${filasHtml}
    </div>
    ${nivel ? nivelHtml(id, nivel) : ''}
    ${conCierre ? cierreEjercicioHtml({ nombre: e.nombre || ej?.nombre || id, series: filas.filter(x => x.hecho && deTrabajo(tipoDe(x))).map(x => ({ ...comoUnaSerie(x), kg: visto(x.kg) })), porBrazo: muestraMitad(brazos), consejo: filas[ultimaHecha].consejo, estilo: ajuste('estiloCierre'), peso: !seg && !queEs, id }) : ''}
    <div class="fila-agregar"><button type="button" class="boton agregar-serie" data-agregar="${id}">+ Agregar serie</button><button type="button" class="boton" data-agregar-despues="${e.ejercicio_id}" aria-label="${esc(`Agregar un ejercicio después de ${e.nombre || ej?.nombre || id}`)}">+ Agregar ejercicio</button></div>

  </li>`;
}

function enlazar(ir, dia) {
  const f = dia?.fecha || hoy();
  $('bienestar-caja')?.addEventListener('toggle', ev => { bienestarAbierto = ev.target.open; });
  $('plan-hecho')?.addEventListener('toggle', ev => { planHechoAbierto = ev.target.open; });
  document.querySelectorAll('[data-b-campo]').forEach(boton => boton.onclick = async () => {
    const campo = boton.dataset.bCampo;
    const valor = campo === 'enfermo' ? boton.dataset.bValor : Number(boton.dataset.bValor);
    const antes = E.bienestar[f] || {};
    const datos = { sueno_horas: null, sueno_calidad: null, cansancio: null, animo: null, enfermo: 'no', ...antes, [campo]: antes[campo] === valor && campo !== 'enfermo' ? null : valor };
    guardarBienestarDia(datos);
  });
  // Síntomas del ciclo: se marcan y desmarcan; cuentan para ofrecer la sesión liviana.
  document.querySelectorAll('[data-b-sintoma]').forEach(boton => boton.onclick = () => {
    const antes = E.bienestar[f] || {}, v = boton.dataset.bSintoma;
    const sintomas = (antes.sintomas_ciclo || []).includes(v) ? antes.sintomas_ciclo.filter(x => x !== v) : [...(antes.sintomas_ciclo || []), v];
    guardarBienestarDia({ sueno_horas: null, sueno_calidad: null, cansancio: null, animo: null, enfermo: 'no', ...antes, sintomas_ciclo: sintomas }, { mantenerAbierto: true });
  });
  const marcarRegla = fecha => {
    const r = registrarInicio(R(), fecha, f);
    if (r.error) return avisar(r.error);
    Object.assign(R(), r.respuestas);
    bienestarAbierto = true;
    E.mensaje = fecha === f ? 'Anotado: te llegó hoy. Recalculé tu ciclo.' : `Anotado: te llegó el ${fechaCorta(fecha)}. Recalculé tu ciclo.`;
    guardar();
    cicloCambiado();
    vistaHoyMantener(ir);
  };
  $('ciclo-hoy')?.addEventListener('click', () => marcarRegla(f));
  $('ciclo-otro')?.addEventListener('change', ev => ev.target.value && marcarRegla(ev.target.value));
  function guardarBienestarDia(datos, { mantenerAbierto = false } = {}) {
    const r = evaluarDia({ ...datos, dia_dificil_ciclo: Boolean(estadoCiclo(R(), f)?.dificil) });
    const { aviso_visto, motivos, puntaje, recomendacion, enCuenta, ...limpio } = datos;
    // Si la recomendación no cambió y ya se respondió (ajustar o hacerla normal), no se vuelve a ofrecer: aplicarla dos veces sumaba reserva dos veces.
    E.bienestar[f] = { ...limpio, puntaje: r.puntaje, recomendacion: r.recomendacion, motivos: r.motivos, ...(aviso_visto && recomendacion === r.recomendacion ? { aviso_visto } : {}) };
    if (!datos.sintomas_ciclo?.length) delete E.bienestar[f]?.sintomas_ciclo;
    if (!respondioAlgo(E.bienestar[f])) delete E.bienestar[f];
    // Con sueño, ánimo y energía respondidos, la tarjeta se pliega sola.
    bienestarAbierto = mantenerAbierto || !PRINCIPALES.every(k => E.bienestar[f]?.[k] != null);
    guardar();
    vistaHoyMantener(ir);
    if (nube.conectado() && E.bienestar[f]) {
      const { motivos: m, ...subir } = E.bienestar[f];
      subirACuenta('bienestar', f, subir).catch(() => {});
    }
  }
  $('aplicar-bienestar')?.addEventListener('click', async ev => {
    const b = E.bienestar[f];
    // Un toque, una vez: antes la pantalla esperaba al servidor sin mostrar nada ("el botón no funciona", Francisco, 16 de
    // noviembre de 2026) y un segundo toque en esa espera sumaba la reserva dos veces.
    if (!b || b.aviso_visto) return;
    ev.currentTarget.disabled = true;
    b.aviso_visto = true;
    const nuevo = structuredClone(E.plan);
    sesionDe(nuevo, f).ejercicios = ajustarSesion(sesionDe(nuevo, f).ejercicios, b.recomendacion).map((e, i) => ({ ...e, orden: i }));
    // El plan del teléfono cambia al tiro y la pantalla lo muestra sin esperar al servidor, que confirma después.
    const guardado = cambiarPlan(nuevo, `Sesión de hoy ajustada: ${TEXTO_RECOMENDACION[b.recomendacion]}`, nube);
    vistaHoy(ir);
    const aviso = await guardado;
    if (aviso) avisar(aviso);
  });
  $('normal-igual')?.addEventListener('click', () => { E.bienestar[f].aviso_visto = true; guardar(); vistaHoyMantener(ir); });
  document.querySelectorAll('[data-toma]').forEach(b => b.onclick = () => {
    E.tomas.push({ suplemento_id: b.dataset.toma, fecha: f, hora: ahora().slice(11) });
    guardar();
    if (nube.conectado()) nube.registrarToma(b.dataset.toma, f, ahora().slice(11)).catch(() => {});
    vistaHoy(ir);
  });
  document.querySelectorAll('[data-ir-checkin]').forEach(b => b.onclick = () => ir('checkin', b.dataset.irCheckin));
  document.querySelectorAll('[data-ir-semana]').forEach(b => b.onclick = () => ir('semana'));
  $('agregar-ejercicio-hoy')?.addEventListener('click', () => ir('banco', { desde: 'hoy', despues: null }));
  $('sesion-deshacer')?.addEventListener('click', () => deshacerCambioDeHoy(() => ir('hoy', { sesion: true })));
  document.querySelectorAll('[data-elegir-cardio]').forEach(b => b.onclick = () => elegirCardio({ volver: b, alCambiar: () => vistaHoy(ir) }));
  if (!dia) return;

  $('ver-detalles-sesion')?.addEventListener('click', ev => abrirHoja({
    titulo: 'Detalles de la sesión', contenido: detallesSesionHtml(dia), volver: ev.currentTarget,
    opciones: [{ valor: 'cerrar', icono: icono('visto'), nombre: 'Listo' }], alElegir: () => {},
  }));
  const raiz = $('vista-hoy');
  // Tocar la duración: corregir la hora en que empezaste o los minutos que llevas (si apretaste Empezar tarde o temprano).
  const ajustarDuracion = ev => {
    if (ev.type === 'keydown' && !['Enter', ' '].includes(ev.key)) return;
    ev.preventDefault();
    // Ya guardada: se corrige la sesión guardada (y se vuelve a subir a la cuenta).
    const guardadaYa = !enCurso(f) && E.sesiones.find(s => s.fecha === f && esDelDia(s));
    if (guardadaYa) return editarDuracionGuardada(guardadaYa, { volver: ev.currentTarget, alCambiar: repintar });
    const hhmm = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    let inicio = inicioDe(f) || Date.now();
    const minutos = t => Math.round(msActivos({ inicio: t, pausa: pausaDe(f), ahora: Date.now() }) / 6e4); // las pausas no cuentan
    const pausado = Math.max(0, Math.round((Date.now() - inicio) / 6e4) - minutos(inicio));
    abrirHoja({
      titulo: 'Duración de la sesión', volver: ev.currentTarget,
      nota: `Cambia la hora en que empezaste o los minutos que llevas: el otro se ajusta solo.${pausado ? ` Las pausas (${pausado} min) no cuentan.` : ''}`,
      contenido: `<div class="ajustar-duracion"><label>Empezaste a las<input type="time" id="duracion-inicio" value="${hhmm(inicio)}"></label>
        <label>Llevas (minutos)<input type="text" inputmode="numeric" id="duracion-minutos" value="${minutos(inicio)}" autocomplete="off"></label></div>`,
      opciones: [{ valor: 'guardar', icono: icono('visto'), clase: 'confirmar', nombre: 'Guardar' },
        { valor: 'pausa', icono: icono('reloj'), nombre: enPausa(f) ? 'Reanudar la sesión' : 'Pausar la sesión' }],
      alElegir: v => {
        if (v === 'pausa') { cambiarPausa(f); repintar(); return; }
        if (v !== 'guardar') return;
        if (inicio > Date.now() || Date.now() - inicio > 12 * 3600e3) { avisar('Elige una hora de inicio de las últimas 12 horas.'); return; }
        (E.inicioSesion ||= {})[f] = inicio; guardar(); repintar();
      },
    });
    const hora = $('duracion-inicio'), mins = $('duracion-minutos');
    hora.oninput = () => {
      const [h, m] = hora.value.split(':').map(Number);
      if (!Number.isFinite(h) || !Number.isFinite(m)) return;
      const d = new Date(); d.setHours(h, m, 0, 0);
      if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1); // 23:30 escrito a las 00:20 es de ayer
      inicio = d.getTime(); mins.value = minutos(inicio);
    };
    mins.oninput = () => { const n = numero(mins.value); if (n == null || n < 0 || n > 720) return; inicio = inicioPara({ ms: n * 6e4, pausa: pausaDe(f), ahora: Date.now() }); hora.value = hhmm(inicio); };
  };
  raiz.querySelector('[data-ajustar-duracion]')?.addEventListener('click', ajustarDuracion);
  raiz.querySelector('[data-ajustar-duracion]')?.addEventListener('keydown', ajustarDuracion);
  raiz.querySelectorAll('[data-pausar]').forEach(b => b.addEventListener('click', () => { cambiarPausa(f); repintar(); }));
  raiz.querySelector('[data-menu-sesion]')?.addEventListener('click', ev => {
    const b = ev.currentTarget, corriendo = enCurso(f);
    abrirHoja({
      titulo: dia.foco, volver: b,
      opciones: [
        { valor: 'ajustar', icono: icono('ajustes'), nombre: 'Ajustar hoy' },
        ...(dia.ejercicios.length > 1 ? [{ valor: 'ordenar', icono: icono('cambiar'), nombre: 'Ordenar ejercicios' }] : []),
        ...(puedeElegirLugar(lugaresDe(R())) ? [{ valor: 'lugar', icono: icono('casa'), nombre: `Lugar: ${lugarDe(dia)?.nombre || ''}` }] : []),
        { valor: 'calculadoras', icono: icono('medidor'), nombre: 'Calculadoras' },
        ...(corriendo ? [{ valor: 'pausa', icono: icono('reloj'), nombre: enPausa(f) ? 'Reanudar la sesión' : 'Pausar la sesión' }] : []),
        { valor: 'detalles', icono: icono('info'), nombre: 'Detalles de la sesión' },
        ...(corriendo ? [{ valor: 'descartar', icono: icono('basurero'), clase: 'quitar', nombre: 'Descartar sesión', peligro: true }] : []),
      ],
      alElegir: v => {
        if (v === 'pausa') { cambiarPausa(f); return repintar(); }
        if (v === 'ordenar') return ordenarSesion({ volver: b, alCambiar: repintar });
        if (v === 'calculadoras') return abrirCalculadoras(b);
        if (v === 'lugar') return elegirLugarDeHoy(dia, b, repintar);
        const boton = { ajustar: 'ajustar-hoy', detalles: 'ver-detalles-sesion', ajustes: 'ajustes-sesion', descartar: 'descartar-sesion' }[v];
        if (boton) $(boton)?.click();
      },
    });
  });
  // Como las series: un toque marca el movimiento como hecho y otro lo desmarca, sin preguntar.
  raiz.querySelectorAll('[data-paso-tabla]').forEach(b => b.onclick = () => {
    const tipo = b.dataset.pasoTabla, i = Number(b.dataset.pasoIndice), p = pasosDe(dia, f, tipo)[i], clave = p.clave || `${i}|${p.name}`;
    const hecho = b.getAttribute('aria-pressed') === 'true';
    const antes = estadoPasos(pasosDe(dia, f, tipo), tipo, f).completo;
    marcarPaso(f, tipo, p, i, !hecho);
    (((E.pasosOmitidos ||= {})[f] ||= {})[tipo] ||= {})[clave] = false;
    guardar(); repintarConservando(() => vistaHoy(ir), b);
    // El último paso: la tarjeta del premio, con la racha y los hitos (app/premios-ui.js).
    if (!antes && estadoPasos(pasosDe(dia, f, tipo), tipo, f).completo) celebrarPasos(tipo);
  });
  // "Muy fácil" o "Me costó" en una parte ya hecha: cambia cómo cuenta hoy para su escalera (tocar de nuevo vuelve a "bien").
  raiz.querySelectorAll('[data-escalera]').forEach(b => b.onclick = () => {
    const clave = b.dataset.escalera, r = b.dataset.resultado;
    anotarParte(f, clave, resultadoParte(f, clave) === r ? 'bien' : r);
    guardar(); repintarConservando(() => vistaHoy(ir), b);
  });
  raiz.querySelectorAll('[data-agregar-despues]').forEach(b=>b.onclick=()=>ir('banco',{desde:'hoy',despues:b.dataset.agregarDespues}));
  // La lista ya quedó en el orden nuevo al soltar: se repinta de inmediato (cambiarPlan cambia el plan antes de esperar
  // a la cuenta) para que los botones usen el orden nuevo, y si el cambio no se acepta vuelve el de antes.
  enlazarOrdenArrastre(raiz, async orden => {
    const r = editarSesion({ tipo: 'ordenar', orden }, { ...ctxNucleo(), hoy: f, registro: E.registro, sesiones: E.sesiones });
    if (r.error) { avisar(r.error); return repintar(); }
    const guardando = cambiarPlan(r.plan, 'Orden de hoy actualizado.', nube);
    // El orden nuevo ya se ve en la lista: sin aviso verde encima de las series (queda el nombre para deshacer).
    E.mensaje = null;
    repintar();
    const aviso = await guardando;
    if (aviso) return avisar(aviso);
    ofrecerSiempreAsi(f, repintar);
  });
  const repintar = () => vistaHoyMantener(ir);
  // Partir un cronómetro en pausa reanuda la sesión: sin eso, la barra de la pausa lo taparía.
  const conReloj = partir => { const seguia = reanudarSesion(f); partir(); if (seguia) repintar(); };
  raiz.querySelector('[data-volver-al-dia]')?.addEventListener('click', () => volverAlDia(f, () => ir('entrenar')));
  raiz.querySelector('[data-mi-semana]')?.addEventListener('click', ev => elegirSesionDeMiSemana({ volver: ev.currentTarget, alCambiar: repintar }));
  raiz.querySelector('[data-rescatar-series]')?.addEventListener('click', async () => {
    const r = rescatarSeriesFuera(E, f, indice.porId);
    if (!r) return repintar();
    const guardando = cambiarPlan(r.plan, `Volvieron a la sesión ${r.ids.length === 1 ? '1 ejercicio' : `${r.ids.length} ejercicios`} con lo que anotaste.`, nube);
    repintar();
    const aviso = await guardando;
    if (aviso) avisar(aviso);
  });
  const celebrarPasos = tipo => celebrarPremio({ tipo, antes: cuentaPasos(tipo, false, f), despues: cuentaPasos(tipo, true, f) });
  // Lo hecho manda sobre el plan (nucleo/cardio.js).
  const cardioHoy = () => cardioDelDia(dia.cardio, E.cardioHecho?.[f]);
  const marcaCardioActual = () => {
    E.cardioHecho ||= {};
    const texto = cardioHoy();
    if (E.cardioHecho[f]?.texto !== texto) E.cardioHecho[f] = { texto, hecho: false };
    return E.cardioHecho[f];
  };
  // El fueguito: la racha y lo que falta para completar el mes (app/premios-ui.js).
  raiz.querySelector('[data-racha-cardio]')?.addEventListener('click', ev => { const m = marcaCardioActual(); abrirRachaCardio(cuentaCardio(m.hecho ? m : null, f, m.texto), ev.currentTarget); });
  // La meta de la semana: subirla, bajarla o quedarse con lo hecho (app/meta-cardio.js).
  const abrirMeta = volver => { const m = marcaCardioActual(); abrirMetaCardio(cuentaCardio(m.hecho ? m : null, f, m.texto), { volver, f, alCambiar: repintar }); };
  raiz.querySelectorAll('[data-meta-cardio]').forEach(b => { b.onclick = () => abrirMeta(b); });
  // Cardio del plan como fila de Hevy: el visto marca o desmarca; sin nada escrito, usa los valores en gris.
  $('cardio-hecho')?.addEventListener('click', () => {
    const m = marcaCardioActual(), escalera = esEscalera(m.texto);
    const antes = m.hecho ? null : cuentaCardio(null, f, m.texto);
    if (!m.hecho) {
      const dist = $('cardio-dist'), tiempo = $('cardio-tiempo');
      if (!m.minutos && tiempo?.placeholder) { const r = leerReloj(tiempo.placeholder); if (r.seg) m.minutos = r.seg / 60; }
      if ((escalera ? m.pisos == null : m.distancia_km == null) && Math.abs((m.minutos || 0) * 60 - Number(dist?.dataset.seg || 0)) <= 60) { const v = numero(dist?.placeholder || ''); if (v != null) { if (escalera) m.pisos = v; else m.distancia_km = v; } }
    }
    m.hecho = !m.hecho;
    if (m.hecho) reanudarSesion(f);
    guardar(); repintar();
    // Cada cardio se celebra: los minutos de la semana, la racha y los hitos nuevos (app/premios-ui.js).
    if (!m.hecho) return;
    const despues = cuentaCardio(m, f);
    celebrarPremio({ tipo: 'cardio', antes, despues, extra: recordCardioHoy(m.texto, m, f), meta: despues.semana >= despues.meta && !despues.listo ? { ...proximaMeta(despues, f), abrir: abrirMeta } : null });
  });
  // Las mediciones se pueden anotar antes de marcar hecho y se conservan al desmarcar.
  $('cardio-dist')?.addEventListener('input', ev => { const m = marcaCardioActual(), v = numero(ev.target.value); if (esEscalera(m.texto)) m.pisos = v == null ? null : Math.round(v); else m.distancia_km = v; guardarPronto(); });
  $('cardio-tiempo')?.addEventListener('input', ev => { const r = leerReloj(ev.target.value); if (ev.target.value !== r.texto) ev.target.value = r.texto; marcaCardioActual().minutos = r.seg ? r.seg / 60 : null; guardarPronto(); });
  for (const id of ['cardio-dist', 'cardio-tiempo']) $(id)?.addEventListener('focus', ev => { const t = ev.target; if (t.value) setTimeout(() => t.setSelectionRange(0, t.value.length), 0); });
  // 0:90 queda como 1:30 al salir del campo, como Hevy.
  $('cardio-tiempo')?.addEventListener('blur', ev => { const r = leerReloj(ev.target.value); if (r.seg) ev.target.value = relojTexto(r.seg); });
  const ejercicioDe = id => { const k = dia.ejercicios.findIndex((x, j) => idDe(x, j) === id); return { e: dia.ejercicios[k], k }; };
  const lugar = lugaresDe(R())[0];
  const consejo = (e, r, lista = [], i = -1) => aconsejar(dia, f, e, r, lista, i);

  // Escribir kilos (o libras) y repeticiones: se guarda en kilos, sin volver a dibujar.
  raiz.addEventListener('input', ev => {
    const t = ev.target;
    if (t.dataset.ej && ['kg', 'reps', 'reps2', 'rir', 'dist', 'seg'].includes(t.dataset.c)) {
      const { e, k } = ejercicioDe(t.dataset.ej);
      const { lista } = materializar(f, e, k);
      // El campo de tiempo, como Hevy: los números entran desde la derecha y se ve como reloj (15:00).
      let v;
      if (t.dataset.tiempo !== undefined) { const reloj = leerReloj(t.value); if (t.value !== reloj.texto) t.value = reloj.texto; v = reloj.seg; }
      else v = numero(t.value);
      const r = { ...lista[t.dataset.i] };
      if (t.dataset.c === 'rir') {
        // La reserva se escribe como RIR (0 a 5) y se guarda también como RPE, que usa el resto de la app.
        const rir = v == null ? null : Math.max(0, Math.min(5, Math.round(v * 2) / 2)); // pasos de medio
        r.rir = rir; r.rpe = rir == null ? null : 10 - rir;
        if (r.hecho) r.consejo = consejo(e, r, lista, Number(t.dataset.i));
      } else r[t.dataset.c] = t.dataset.c === 'kg' ? kgTotal(aKilos(v), brazosHoy(f, e, k)) : v;
      // Corregir lo anotado en la serie de comprobación corrige la puntería.
      const nc = E.notas[f]?.[t.dataset.ej];
      if (r.hecho && r.comprobacion && nc?.prediccion && Number(r.reps) > 0) nc.comprobacion = { predichas: nc.prediccion, reales: Number(r.reps), kg: r.kg ?? null };
      lista[t.dataset.i] = r;
      // El lado 2 vacío muestra lo del lado 1: se supone igual mientras no se escriba otro.
      // Con rango, el lado 2 deja de mostrar "10 a 15" en dos líneas y pasa a mostrar el número del lado 1.
      if (t.dataset.c === 'reps') { const l2 = t.closest('.serie')?.querySelector('[data-c="reps2"]'); if (l2 && !l2.value) { l2.placeholder = t.value || l2.placeholder; if (l2.closest('.celda-rango')) { l2.classList.toggle('rango-doble', !t.value); l2.classList.toggle('con-rango', !t.value); } } }
      guardarPronto(); // cada tecla: se guarda al terminar de escribir (comun.js)
    } else if (t.dataset.nota && t.tagName === 'TEXTAREA') {
      if (t.dataset.visible !== undefined) {
        t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`;
        const n = (E.notas[f] ||= {})[t.dataset.nota] ||= {};
        if (n.para_entrenador === undefined && t.value.trim()) n.para_entrenador = true; // es una nota para el entrenador
      }
      guardarNota(t.dataset.nota, 'nota', t.value, true);
    }
  });
  // Al terminar de escribir el RIR de una serie hecha, se actualiza el consejo para la siguiente.
  let corregida = false; // se corrigieron los kilos o las repeticiones de una serie ya hecha
  const completarAlSalir = ev => {
    const t = ev.target;
    if (ev.type === 'focusout' && t.dataset.c === 'rir') return;
    if (!t.dataset.ej || !['kg', 'reps', 'rir', 'dist', 'seg'].includes(t.dataset.c)) return;
    const { e, k } = ejercicioDe(t.dataset.ej), { lista } = materializar(f, e, k);
    const i = Number(t.dataset.i), r = lista[i];
    // Peso corporal sin peso en gris (ni del plan, ni de hoy, ni de la vez anterior): se marca sin escribir kilos.
    const sinCarga = sinCargaExterna(indice.porId.get(e.ejercicio_id)) && sugerencia(e, lista, i).kg == null;
    // Si el foco iba a otro campo (Siguiente, o las flechas del teclado del iPhone), sigue ahí después de dibujar.
    const destino = ev.type === 'focusout' ? selectorDe(ev.relatedTarget) : null;
    if (!r.hecho && serieCompleta(r, e, { sinCarga })) {
      marcarSerie(t.dataset.ej, i);
      const nuevo = destino && document.querySelector(destino);
      if (nuevo && document.activeElement !== nuevo) nuevo.focus({ preventScroll: true });
    }
    else if (t.dataset.c === 'rir') repintar();
    // Corregir una serie hecha cambia lo que viene: al salir del campo se dibuja de nuevo con el consejo al día.
    else if (r.hecho && ev.type === 'change') corregida = true;
    else if (corregida && ev.type === 'focusout') {
      corregida = false;
      repintar();
      const nuevo = destino && document.querySelector(destino);
      if (nuevo && document.activeElement !== nuevo) nuevo.focus({ preventScroll: true });
    }
  };
  // "Sobra" en una serie por tiempo: los segundos que se aguantaban de más. Con eso se decide el siguiente nivel.
  raiz.addEventListener('change', ev => {
    const t = ev.target;
    if (t.dataset.c !== 'sobra' || !t.dataset.ej) return;
    const { e, k } = ejercicioDe(t.dataset.ej), { lista } = materializar(f, e, k);
    const i = Number(t.dataset.i);
    lista[i] = { ...lista[i], sobra: t.value === '' ? null : Number(t.value) };
    guardar();
    repintar();
  });
  raiz.addEventListener('change', completarAlSalir);
  raiz.addEventListener('focusout', completarAlSalir);
  activarTecladoSeries(raiz);
  raiz.querySelectorAll('textarea.nota-ej').forEach(t => { if (t.value) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; } });
  $('vista-hoy').querySelectorAll('[data-ayuda-rir]').forEach(b => b.onclick = () => abrirHoja({
    titulo: modoEsfuerzo(R()) === 'rir' ? 'RIR: repeticiones en reserva' : 'RPE: esfuerzo de la serie', volver: b,
    nota: modoEsfuerzo(R()) === 'rir'
      ? 'Cuántas repeticiones más te salían con buena técnica. 0 es al fallo, 2 es que te quedaban 2. En gris está la reserva que pide el plan; anota la real. Puedes cambiar a RPE en Perfil, Unidades.'
      : 'Qué tan duro fue, de 6 a 10. 10 es al fallo; 9 es que salía 1 más; 8,5 es que quizás salían 2 más. En gris está lo que pide el plan; anota lo real. Puedes cambiar a RIR en Perfil, Unidades.',
    opciones: [{ valor: 'ok', icono: icono('visto'), clase: 'confirmar', nombre: 'Entendido' }], alElegir: () => {},
  }));

  // El esfuerzo de una serie, como en Hevy: número grande, qué significa y la escala; cada toque se guarda al tiro.
  raiz.querySelectorAll('[data-esfuerzo]').forEach(b => b.onclick = () => abrirEsfuerzo(b.dataset.esfuerzo, Number(b.dataset.i), b));
  function abrirEsfuerzo(id, i, volver) {
    const { e, k } = ejercicioDe(id), modo = modoEsfuerzo(R());
    const { lista } = materializar(f, e, k), r = lista[i] || {};
    const sigla = modo === 'rir' ? 'RIR' : 'RPE', etiq = etiquetas(filasDe(f, e, k))[i];
    const texto = v => textoEsfuerzo(v, modo);
    const kgVer = r.kg ?? sugerencia(e, lista, i).kg;
    const repsVer = r.reps ?? repsObjetivoDe(e, kgVer, f, dia);
    let elegido = deRpe(rpeDeSerie(r), modo);
    const delPlan = e.rir != null ? deRpe(rpeDelPlan(e.rir), modo) : null;
    // La caja de debajo se vuelve a dibujar al guardar. El cierre debe enfocar la caja nueva, no el nodo retirado.
    const volverALaCaja = { focus: () => document.querySelector(`#vista-hoy [data-esfuerzo="${CSS.escape(id)}"][data-i="${i}"]`)?.focus({ preventScroll: true }) };
    const completarEsfuerzo = () => {
      const { e: actual, k: pos } = ejercicioDe(id), filas = materializar(f, actual, pos).lista, fila = filas[i];
      const sinCarga = sinCargaExterna(indice.porId.get(actual.ejercicio_id)) && sugerencia(actual, filas, i).kg == null;
      if (!fila || fila.hecho || !serieCompleta(fila, actual, { sinCarga })) return false;
      marcarSerie(id, i);
      return true;
    };
    const grande = v => { const sig = significado(aRpe(v ?? delPlan, modo)); return `<strong class="esfuerzo-numero${v == null ? ' gris' : ''}" id="esfuerzo-numero">${esc(texto(v ?? delPlan) || '·')}</strong>
      <span class="esfuerzo-titulo">${esc(v == null ? (delPlan != null ? 'Lo que pide el plan' : 'Elige un valor') : sig?.titulo || '')}</span>
      <span class="esfuerzo-detalle">${esc(sig?.detalle || '')}</span>`; };
    abrirHoja({
      titulo: `Esfuerzo de la serie (${sigla})`, volver: volverALaCaja,
      contenido: `<div class="esfuerzo-hoja">
        <p class="esfuerzo-sub">${esc(`Serie ${etiq}: ${kgVer != null ? `${coma(enUnidad(kgVisto(kgVer, brazosHoy(f, e, k))))} ${unidadPeso()}` : 'sin peso'}${repsVer != null ? ` × ${repsVer} reps` : ''}`)}</p>
        <div class="esfuerzo-grande" id="esfuerzo-grande" aria-live="polite">${grande(elegido)}</div>
        <div class="esfuerzo-escala" role="radiogroup" aria-label="${sigla}">${escalaDe(modo).map(v => `<button type="button" role="radio" data-valor="${v}" aria-checked="${v === elegido}" tabindex="${v === elegido || (elegido == null && v === (delPlan ?? escalaDe(modo)[4])) ? 0 : -1}">${esc(texto(v))}</button>`).join('')}</div>
        <button type="button" class="boton primario grande esfuerzo-listo" data-elegir="listo">Listo ${icono('visto', 'icono')}</button>
        ${elegido != null ? '<button type="button" class="enlace esfuerzo-quitar" data-elegir="quitar">Quitar el esfuerzo de esta serie</button>' : ''}
      </div>`,
      opciones: [],
      alElegir: v => {
        if (v === 'quitar') guardarEsfuerzo(id, i, null);
        if (v !== 'listo' || !completarEsfuerzo()) repintar();
        volverALaCaja.focus();
      },
    });
    const hoja = document.querySelector('#hoja .esfuerzo-hoja');
    if (!hoja) return;
    const elegir = boton => {
      elegido = Number(boton.dataset.valor);
      guardarEsfuerzo(id, i, aRpe(elegido, modo));
      hoja.querySelectorAll('[role="radio"]').forEach(x => { const si = x === boton; x.setAttribute('aria-checked', String(si)); x.tabIndex = si ? 0 : -1; });
      $('esfuerzo-grande').innerHTML = grande(elegido);
      // El valor ya está guardado aunque se cierre con Escape, afuera o arrastrando. Actualiza también su caja y,
      // con cifras reales completas, marca la serie sin cerrar la hoja ni mover su foco.
      if (!completarEsfuerzo()) repintar();
    };
    hoja.addEventListener('click', ev => { const x = ev.target.closest('[role="radio"]'); if (x) elegir(x); });
    hoja.addEventListener('keydown', ev => {
      const x = ev.target.closest('[role="radio"]');
      if (!x || !['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
      const todos = [...hoja.querySelectorAll('[role="radio"]')], j = todos.indexOf(x) + (ev.key === 'ArrowRight' ? 1 : -1);
      if (todos[j]) { ev.preventDefault(); todos[j].focus(); elegir(todos[j]); }
    });
    requestAnimationFrame(() => hoja.querySelector('[role="radio"][tabindex="0"]')?.focus());
  }
  /** Guarda el esfuerzo de una serie en RPE y en RIR (rir = 10 − rpe), y su consejo si ya está hecha. */
  function guardarEsfuerzo(id, i, rpe) {
    const { e, k } = ejercicioDe(id), { lista } = materializar(f, e, k);
    const r = { ...lista[i], rpe, rir: rpe == null ? null : Math.round((10 - rpe) * 2) / 2 };
    // RPE 10 pone la F de fallo; menos de 10 la saca (nucleo/registro.js: tipoConEsfuerzo).
    const tipo = tipoConEsfuerzo(lista[i], rpe);
    if (tipo !== tipoDe(lista[i])) { r.tipo = tipo; delete r.fallo; }
    if (r.hecho) r.consejo = consejo(e, r, lista, i);
    lista[i] = r;
    guardar();
  }

  const quitarFila = (id, i) => {
    const { e, k } = ejercicioDe(id), { lista, n } = materializar(f, e, k);
    if (lista[i]?.aprox != null) (((E.aproxPuestas ||= {})[f] ||= {}))[id] = 'editadas';
    lista.splice(i, 1); fijarFilas(f, id, n - 1);
    guardar(); repintar(); avisar('Serie quitada.');
  };
  enlazarDeslizarSeries(raiz, quitarFila);

  // Tocar el número de la serie: elegir el tipo (como en Hevy), con una explicación detrás de cada "?".
  raiz.querySelectorAll('[data-tipo-serie]').forEach(b => b.onclick = () => {
    const { e, k } = ejercicioDe(b.dataset.tipoSerie);
    const i = Number(b.dataset.i);
    abrirHoja({
      titulo: 'Tipo de serie', volver: b,
      nota: 'La C es calentamiento: prepara el músculo y no cuenta como serie. Los números son tus series de trabajo.',
      opciones: [
        ...Object.entries(TIPOS_SERIE).map(([valor, x]) => ({ valor, letra: x.letra || '1', clase: `tipo-${valor}`, nombre: x.nombre, ayuda: x.ayuda })),
        ...(e.ejercicio_id ? [{ valor: 'superserie', letra: 'S', clase: 'tipo-superserie', nombre: grupos(dia.ejercicios)[k] ? `Superserie ${grupos(dia.ejercicios)[k].letra}` : 'Superserie',
          ayuda: 'Une este ejercicio con otro, sin descanso entre ellos: descansas al terminar la vuelta. Se aplica al ejercicio completo.' }] : []),
        { valor: 'quitar', letra: '✕', clase: 'quitar', nombre: 'Quitar la serie', peligro: true },
      ],
      alElegir: t => {
        if (t === 'superserie') { superserie(idDe(e, k), b); return; }
        const { lista, n } = materializar(f, e, k);
        if (t === 'quitar') { quitarFila(idDe(e, k), i); return; }
        else {
          const r = { ...lista[i], tipo: t };
          delete r.fallo;
          if (t !== 'fallo') delete r.comprobacion;
          if (t === 'fallo') { r.rpe = 10; r.rir = 0; }
          else if (r.rpe === 10) { r.rpe = null; r.rir = null; }
          if (!deTrabajo(t)) { delete r.rpe; delete r.rir; delete r.consejo; }
          if (r.hecho) r.consejo = consejo(e, r, lista, i);
          lista[i] = r;
        }
        guardar(); repintar();
      },
    });
  });

  // Superserie: unir este ejercicio con otro del día (o sacarlo). Se repite en este mismo día de las semanas siguientes.
  const superserie = (id, b) => {
    const { e, k } = ejercicioDe(id);
    const g = grupos(dia.ejercicios);
    const otros = dia.ejercicios.map((x, j) => ({ x, j })).filter(({ x, j }) => j !== k && x.ejercicio_id && !(g[k] && g[j]?.letra === g[k].letra));
    const seRepite = E.plan.dias.some(x => x.plantilla && x.plantilla === dia.plantilla && x.fecha > f);
    abrirHoja({
      titulo: g[k] ? `Superserie ${g[k].letra}` : 'Hacer superserie',
      nota: `Dos o más ejercicios seguidos, sin descanso entre ellos: descansas al terminar la vuelta. Ahorra tiempo y va mejor con ejercicios que no usan los mismos músculos, como bíceps con tríceps o pecho con espalda.${seRepite ? ' Queda así también en las próximas semanas.' : ''}`,
      volver: b,
      opciones: [
        ...otros.map(({ x, j }) => ({ valor: String(j), letra: g[j] ? etiquetaSuperserie(g[j]) : '+', nombre: `${g[k] ? 'Sumar' : 'Con'} ${nombreDe(x)}` })),
        // Con dos, sacar uno ya la deshace: queda solo "Separar", que además no cambia el orden.
        ...(g[k]?.total > 2 ? [{ valor: 'separar', letra: '✕', clase: 'quitar', nombre: 'Sacar de la superserie', peligro: true }] : []),
        ...(g[k] ? [{ valor: 'deshacer', letra: '✕', clase: 'quitar', nombre: `Separar la superserie ${g[k].letra}`, peligro: true }] : []),
      ],
      alElegir: async v => {
        if (v === 'deshacer') return separarSuperserie(id, b);
        const nuevo = structuredClone(E.plan);
        const d = sesionDe(nuevo, f);
        d.ejercicios = v === 'separar' ? separar(d.ejercicios, k) : unir(d.ejercicios, k, Number(v));
        const futuros = nuevo.dias.filter(x => x.plantilla && x.plantilla === d.plantilla && x.fecha > f);
        for (const x of futuros) x.ejercicios = copiarSuperseries(d.ejercicios, x.ejercicios);
        const otro = v === 'separar' ? null : nombreDe(dia.ejercicios[Number(v)]);
        await cambiarPlan(nuevo, v === 'separar' ? `${nombreDe(e)} salió de la superserie.` : `Superserie: ${nombreDe(e)} con ${otro}${futuros.length ? ', también en las próximas semanas' : ''}.`, nube);
        repintar();
      },
    });
  };

  // Separar la superserie entera, a un toque desde la tarjeta (Francisco, 28 de octubre de 2026): cada ejercicio vuelve a
  // su lugar con su descanso y lo hecho se conserva. Si la superserie sigue en las próximas semanas, se pregunta hasta dónde.
  const separarSuperserie = (id, b) => {
    const { k } = ejercicioDe(id);
    const g = grupos(dia.ejercicios)[k];
    if (!g) return;
    const ids = new Set(g.miembros.map(m => dia.ejercicios[m].ejercicio_id).filter(Boolean));
    const nombres = lista(g.miembros.map(m => nombreDe(dia.ejercicios[m])));
    const conSuperserie = x => grupos(x.ejercicios).some((s, j) => s && ids.has(x.ejercicios[j].ejercicio_id));
    const siguen = (E.plan.dias || []).filter(x => x.plantilla && x.plantilla === dia.plantilla && x.fecha > f && conSuperserie(x));
    const aplicar = async adelante => {
      const nuevo = structuredClone(E.plan);
      const d = sesionDe(nuevo, f);
      d.ejercicios = deshacer(d.ejercicios, ids);
      if (adelante) for (const x of nuevo.dias.filter(x => x.plantilla && x.plantilla === d.plantilla && x.fecha > f)) x.ejercicios = deshacer(x.ejercicios, ids);
      await cambiarPlan(nuevo, `Superserie ${g.letra} separada${adelante ? ', también en las próximas semanas' : ' por hoy'}: ${nombres} van cada uno con su descanso.`, nube);
      repintar();
    };
    if (!siguen.length) return aplicar(false);
    abrirHoja({
      titulo: `Separar la superserie ${g.letra}`,
      nota: `${mayuscula(nombres)} vuelven a ir por separado, cada uno con su descanso. Lo que ya hiciste se conserva.`,
      volver: b,
      opciones: [{ valor: 'hoy', icono: icono('calendario'), nombre: 'Solo hoy' }, { valor: 'adelante', icono: icono('calendario'), nombre: 'Hoy y las próximas semanas' }],
      alElegir: v => aplicar(v === 'adelante'),
    });
  };
  raiz.querySelectorAll('[data-separar-ss]').forEach(b => b.onclick = () => separarSuperserie(b.dataset.separarSs, b));

  // Agregar una serie al final, o un calentamiento al principio.
  const agregarFila = (id, calentar) => {
    const { e, k } = ejercicioDe(id);
    const { lista, n } = materializar(f, e, k);
    let nuevas = [{}];
    if (calentar) {
      // Como la calculadora de Hevy: series livianas según el peso de trabajo, con su peso y repeticiones en gris
      // (se toman al marcar), igual que las que pone la app.
      const calculadas = aproximacionesHoy(dia, e, lista, f);
      nuevas = calculadas.map((x, j) => ({ tipo: 'calentamiento', aprox: j, _s: x }));
      const yaHay = lista.filter(x => tipoDe(x) === 'calentamiento').length;
      lista.splice(yaHay, 0, ...nuevas.map(({ _s, ...x }) => x));
    } else lista.push({});
    fijarFilas(f, idDe(e, k), n + nuevas.length);
    guardar(); repintar();
    if (calentar) avisar(nuevas.length > 1 || nuevas[0]._s?.kg ? `${nuevas.length} ${nuevas.length === 1 ? 'serie' : 'series'} de calentamiento agregadas: ${nuevas.map(x => `${coma(enUnidad(kgVisto(x._s?.kg, brazosHoy(f, e, k))))} × ${x._s?.reps}`).join(', ')}.` : 'Serie de calentamiento agregada: escribe el peso.');
  };
  raiz.querySelectorAll('[data-agregar]').forEach(b => b.onclick = () => agregarFila(b.dataset.agregar, false));
  raiz.querySelectorAll('[data-agregar-cal]').forEach(b => b.onclick = () => agregarFila(b.dataset.agregarCal, true));

  // Empezar (arriba o abajo): parte el tiempo de la sesión.
  raiz.querySelectorAll('[data-empezar]').forEach(b => b.onclick = () => {
    empezarSesion(f);
    pasosAbierta = null;
    guardar(); repintar();
    actualizarPantalla();
    if (irAlAjustePendiente(f)) return;
    document.querySelector('.pasos-tabla, #vista-hoy .ej [data-hecho]')?.closest('.pasos-tabla, .ej')?.scrollIntoView({ block: 'start', behavior: sinMovimiento() ? 'auto' : 'smooth' });
  });
  // Minimizar, como la flecha de Hevy: la sesión sigue corriendo y queda una barra sobre las pestañas.
  raiz.querySelector('[data-minimizar]')?.addEventListener('click', () => ir('entrenar'));
  // El reloj de arriba es donde se busca el tiempo (Francisco, 9 de noviembre de 2026: "les cuesta encontrarlo"): primero
  // Ajustar tiempo, que queda a mano a mitad de sesión aunque se haya bajado, y después un temporizador suelto.
  raiz.querySelector('[data-temporizador]')?.addEventListener('click', ev => {
    const volver = ev.currentTarget, ajustable = ajustableHoy(dia) && !guardadaHoy(f);
    abrirHoja({
      titulo: 'Tiempo', volver,
      opciones: [
        ...(ajustable ? [{ valor: 'ajustar', icono: icono('ajustes'), nombre: 'Ajustar tiempo de la sesión', detalle: etiquetaTiempo(dia) }] : []),
        ...[30, 60, 90, 120, 180, 300].map(x => ({ valor: String(x), icono: icono('reloj'), nombre: `Temporizador de ${largo(x)}` })),
      ],
      alElegir: x => (x === 'ajustar' ? abrirTiempo({ volver, alCambiar: repintar, cambiar: reemplazarId }) : conReloj(() => iniciarDescanso(Number(x), 'Temporizador'))),
    });
  });
  // La línea "Descanso" de cada ejercicio abre su selector, como en Hevy.
  raiz.querySelectorAll('[data-descanso-ej]').forEach(b => b.onclick = () => abrirDescanso(b.dataset.descansoEj, b));
  // Tocar lo de la vez anterior lo copia a la fila.
  raiz.querySelectorAll('[data-copiar]').forEach(b => b.onclick = () => {
    const { e, k } = ejercicioDe(b.dataset.copiar), { lista } = materializar(f, e, k), i = Number(b.dataset.i);
    const kg = b.dataset.kg === '' ? null : Number(b.dataset.kg), reps = b.dataset.reps === '' ? null : Number(b.dataset.reps);
    lista[i] = { ...lista[i], ...(kg != null && e.unidad !== 'seg' ? { kg } : {}), ...(reps != null ? { reps } : {}) };
    guardar(); repintar();
    document.querySelector(`#vista-hoy [data-hecho="${CSS.escape(b.dataset.copiar)}"][data-i="${i}"]`)?.focus({ preventScroll: true });
  });
  $('ajustes-sesion')?.addEventListener('click', ev => abrirAjustesSesion(ev.currentTarget, { ir, alCambiar: repintar }));
  $('descartar-sesion')?.addEventListener('click', ev => descartarSesion({ volver: ev.currentTarget, alDescartar: () => ir('entrenar') }));

  // Calentamiento y estiramiento: su fila (o la barra de abajo) abre la pantalla paso a paso.
  const abrirPasos = tipo => {
    if (E.pasosSaltados?.[f]?.[tipo]) { delete E.pasosSaltados[f][tipo]; guardar(); }
    pasosAbierta = { fecha: f, tipo, i: null, nueva: true };
    repintar();
    $('pasos-titulo')?.focus({ preventScroll: true });
  };
  raiz.querySelectorAll('[data-abrir-pasos]').forEach(b => b.onclick = () => abrirPasos(b.dataset.abrirPasos));
  // Sugerencia (sesión desde cero o sin estiramiento): agregarla o descartarla por hoy.
  raiz.querySelectorAll('[data-sugerencia]').forEach(b => b.onclick = () => {
    const tipo = b.dataset.sugerencia;
    ((E.sugeridos ||= {})[f] ||= {})[tipo] = b.dataset.valor;
    if (b.dataset.valor === 'agregado' && E.pasosSaltados?.[f]) delete E.pasosSaltados[f][tipo]; // agregarlo es querer hacerlo
    guardar(); repintar();
    if (b.dataset.valor === 'agregado') document.querySelector(`[data-abrir-pasos="${tipo}"]`)?.focus({ preventScroll: true });
  });
  // La barra de abajo: "hecho" marca el paso que sigue sin abrir la pantalla.
  raiz.querySelector('[data-acc-hecho]')?.addEventListener('click', () => {
    const pasos = pasosDe(dia, f, 'cal'), s = estadoPasos(pasos, 'cal', f);
    marcarPaso(f, 'cal', pasos[s.sigue], s.sigue, true);
    guardar(); repintar();
    if (estadoPasos(pasos, 'cal', f).completo) celebrarPasos('cal');
    else document.querySelector('#acc-calentamiento [data-acc-hecho]')?.focus({ preventScroll: true });
  });
  // La pantalla paso a paso.
  const pantalla = $('pantalla-pasos');
  if (pantalla && pasosAbierta) {
    const { tipo } = pasosAbierta;
    const pasos = pasosDe(dia, f, tipo);
    const cerrar = () => {
      pasosAbierta = null;
      repintar();
      document.querySelector(`#acc-calentamiento .acc-abrir, [data-abrir-pasos="${tipo}"]`)?.focus({ preventScroll: true });
    };
    const irA = (k, direccion) => {
      pasosAbierta.i = k;
      repintar();
      const cuerpo = document.querySelector('#pantalla-pasos .pasos-cuerpo');
      if (cuerpo && direccion) entrarPaso(cuerpo, direccion);
      $('pasos-titulo')?.focus({ preventScroll: true });
    };
    pantalla.addEventListener('keydown', ev => { if (ev.key === 'Escape') cerrar(); });
    pantalla.addEventListener('click', ev => {
      const b = ev.target.closest('[data-pasos], [data-pasos-ir]');
      if (!b) return;
      const i = pasosAbierta.i;
      if (b.dataset.pasosIr != null) return irA(Number(b.dataset.pasosIr), Math.sign(Number(b.dataset.pasosIr) - i));
      const accion = b.dataset.pasos;
      if (accion === 'minimizar') return cerrar();
      if (accion === 'anterior') return irA(Math.max(0, i - 1), -1);
      if (accion === 'saltar') {
        if (!estadoPasos(pasos, tipo, f).completo) ((E.pasosSaltados ||= {})[f] ||= {})[tipo] = true;
        guardar();
        return cerrar();
      }
      if (accion === 'hecho') {
        const s = estadoPasos(pasos, tipo, f);
        if (!s.hechos[i]) {
          marcarPaso(f, tipo, pasos[i], i, true);
          s.hechos[i] = true;
          if (s.hechos.every(Boolean)) setTimeout(() => celebrarPasos(tipo), 350); // al cerrar la pantalla
          if (tipo === 'cal' && empezarSesion(f)) actualizarPantalla(); // hacer el calentamiento ya es entrenar
          guardar();
        }
        const despues = s.hechos.findIndex((h, k) => !h && k > i), antes = s.hechos.findIndex(h => !h);
        const k = despues >= 0 ? despues : antes;
        if (k < 0) { cerrar(); avisar(tipo === 'cal' ? 'Calentamiento listo. A las series.' : 'Estiramiento listo.'); return; }
        irA(k, 1);
      }
    });
  }
  raiz.querySelector('[data-siguiente-serie]')?.addEventListener('click', irAlEjercicioEnCurso);
  raiz.querySelectorAll('.reloj-paso').forEach(b => b.onclick = () => conReloj(() => iniciarTramos(JSON.parse(b.dataset.tramos), b.dataset.final || '¡Listo!')));
  // Series por tiempo, como en Hevy: cuenta hacia atrás desde lo escrito o lo del plan y, al terminar (o al tocar
  // Listo antes), anota los segundos hechos y marca la serie, que parte el descanso.
  raiz.querySelectorAll('[data-crono]').forEach(b => b.onclick = () => {
    const id = b.dataset.crono, i = Number(b.dataset.i);
    const { e, k } = ejercicioDe(id), { lista } = materializar(f, e, k);
    const meta = Number(lista[i]?.reps) > 0 ? Number(lista[i].reps) : e.reps_min;
    const estado = E; // si cambia la cuenta o el día mientras corre, no se anota en otro lado
    const nombreEj = e.nombre || indice.porId.get(e.ejercicio_id)?.nombre || 'Serie';
    // Por lados (plancha lateral): lado 1, unos segundos para cambiar de postura y lado 2, con un solo toque.
    const lados = porLados(indice.porId.get(e.ejercicio_id), { brazos: brazosHoy(f, e, k) });
    const tramos = lados
      ? [{ seg: meta, texto: `Serie ${i + 1} · lado 1` }, { seg: CAMBIO_DE_LADO_SEG, texto: 'Cambia de lado', cambio: true }, { seg: meta, texto: `Serie ${i + 1} · lado 2` }]
      : [{ seg: meta, texto: `${nombreEj}, serie ${i + 1}` }];
    conReloj(() => iniciarTramos(tramos, '¡Listo!', { alTerminar: segundos => {
      if (segundos < 3) return; // un toque por error no anota nada
      if (E !== estado || f !== fechaSesionActiva(E, hoy())) return;
      const { lista: actual } = materializar(f, e, k);
      // Con "Listo" antes de tiempo, cada lado se queda con lo que alcanzó a contar.
      const dosLados = lados ? { reps: Math.min(segundos, meta), reps2: Math.max(0, segundos - meta - CAMBIO_DE_LADO_SEG) || null } : { reps: segundos };
      actual[i] = { ...actual[i], ...dosLados };
      guardar();
      if (!actual[i].hecho) marcarSerie(id, i); else repintar();
    } }));
  });

  // Marcar una serie: si no escribió nada, toma lo de la serie anterior de hoy, lo de la vez anterior o lo del plan.
  // Lo que se guarda al marcar sin escribir (lo que está en gris): el peso escrito antes hoy, el del plan o el de la
  // vez anterior en esa misma serie.
  function sugerencia(e, lista, i) {
    const posicion = lista.slice(0, i).filter(x => deTrabajo(tipoDe(x))).length;
    const ant = e.ejercicio_id ? anteriorEj(e.ejercicio_id, f, dia.foco, dia) : null, prev = ant?.series[posicion] ?? null;
    const delAnterior = anteriorSirve(indice.porId.get(e.ejercicio_id), ant?.fecha, f) ? prev?.carga_kg : null;
    // El mismo cálculo que la casilla (nucleo/proximo-peso.js): lo que se guarda es lo que se ve, también con un ajuste en vivo.
    return { kg: pesoSiguiente(lista, i, { ajuste: ajusteKgDe(f, e), cargaPlan: cargaHoyDe(e, dia, f).kg, anterior: delAnterior }), prev };
  }
  function marcarSerie(id, i) {
    const { e, k } = ejercicioDe(id);
    const { lista, n } = materializar(f, e, k);
    const r = { ...lista[i] };
    const t = tipoDe(r);
    const cardio = modoCardio(e);
    // La serie de comprobación se anota con lo que salió de verdad: sin repeticiones escritas no se marca.
    if (!r.hecho && r.comprobacion && r.reps == null) {
      avisar('Escribe cuántas repeticiones salieron en la serie de comprobación y márcala.');
      document.querySelector(`#vista-hoy input[data-ej="${CSS.escape(id)}"][data-i="${i}"][data-c="reps"]`)?.focus();
      return;
    }
    if (cardio && !r.hecho && r.seg == null && r.dist == null) {
      // Cardio marcado sin escribir: lo de la vez anterior o el tiempo del plan.
      const { prev } = sugerencia(e, lista, i);
      r.seg = prev?.duracion_seg ?? (e.reps_max ? minCardio(e, e.reps_max) * 60 : null);
      r.dist = cardio === 'pisos' ? prev?.reps ?? null : prev?.distancia_m != null ? prev.distancia_m / 1000 : null;
    } else if (!r.hecho && deTrabajo(t) && !cardio) {
      const { kg, prev } = sugerencia(e, lista, i);
      if (r.kg == null && e.unidad !== 'seg') r.kg = kg;
      const hechaAntes = [...lista.slice(0, i)].reverse().find(x => x?.hecho && deTrabajo(tipoDe(x)));
      if (r.reps == null) r.reps = (e.unidad === 'seg' ? e.reps_min : repsTrasSerie(hechaAntes) ?? repsObjetivoDe(e, r.kg, f, dia)) ?? prev?.reps ?? null;
    } else if (!r.hecho && r.aprox != null) {
      // Una serie de calentamiento sin escribir se marca con el peso y las repeticiones que estaban en gris.
      const s = aproximacionesHoy(dia, e, lista, f)[r.aprox];
      if (r.kg == null && s?.kg != null) r.kg = s.kg;
      if (r.reps == null && s?.reps != null) r.reps = s.reps;
    }
    // Por lados, el lado 2 sin escribir es igual al lado 1 (se supone parejo mientras no se diga otra cosa).
    if (!r.hecho && deTrabajo(t) && r.reps != null && r.reps2 == null && porLados(indice.porId.get(e.ejercicio_id), { brazos: brazosHoy(f, e, k) })) r.reps2 = r.reps;
    if (!r.hecho) { r.t ||= Date.now(); empezarSesion(f); } // marcar la primera serie también empieza la sesión
    if (!r.hecho) reanudarSesion(f); // marcar una serie reanuda
    r.hecho = !r.hecho;
    // Desmarcar y volver a marcar al tiro es corregir: el descanso que ya corría no se detiene ni parte de cero.
    const clave = `${f}|${id}|${i}`, corrige = r.hecho && desmarcada?.clave === clave && Date.now() - desmarcada.t < 20_000 && r.t < desmarcada.t;
    const partio = { de: clave, desde: corrige ? r.t : 0 };
    desmarcada = r.hecho ? null : { clave, t: Date.now() };
    r.consejo = r.hecho && !cardio ? consejo(e, r, lista, i) : null;
    // Con la predicción anotada, la serie de comprobación da la puntería (nucleo/comprobacion-rir.js).
    const nc = E.notas[f]?.[id];
    if (r.comprobacion && nc?.prediccion) {
      if (r.hecho) nc.comprobacion = { predichas: nc.prediccion, reales: Number(r.reps), kg: r.kg ?? null };
      else delete nc.comprobacion;
    }
    // Récord, como en Hevy: contra todo lo anterior de ese ejercicio y las series previas de hoy.
    let recs = [];
    // Con un brazo no hay récord: los récords son de dos brazos (nucleo/brazos.js: sinUnBrazo).
    if (r.hecho && deTrabajo(t) && e.ejercicio_id && !cardio && brazosHoy(f, e, k) !== 'uno') {
      const comoSerie = x => ({ ...camposGuardados(e, comoUnaSerie(x)), rir: x.rir ?? (x.rpe != null ? 10 - x.rpe : null) });
      // Lo anterior incluye otra sesión de hoy ya guardada (por ejemplo, una de Hevy en la mañana).
      const previas = [...enMaquina(seriesAnotadas(sinUnBrazo(E.sesiones), {}), e.ejercicio_id, maquinaHoy(e.ejercicio_id, dia) ?? 1).filter(x => x.ejercicio_id === e.ejercicio_id && x.fecha <= f),
        ...lista.slice(0, i).filter(x => x?.hecho && deTrabajo(tipoDe(x))).map(comoSerie)];
      recs = recordsDeSerie(previas, comoSerie(r), { asistido: esAsistido(indice.porId.get(e.ejercicio_id)) }).map(x => ({ ...x, ejercicio_id: e.ejercicio_id }));
    }
    r.record = recs.length ? recs.map(x => x.tipo) : undefined;
    lista[i] = r;
    guardar();
    // Descanso hasta la serie siguiente (sin descanso antes de un drop set); con la última de la sesión, guardarla.
    let siguienteSS = null;
    const a = avance(dia);
    if (r.hecho && a.hechas === a.total) { detenerDescanso(); avisar('¡Sesión completa! Toca "Terminar sesión" para guardarla.'); }
    else if (corrige && hayDescanso()) { /* sigue el descanso que ya corría */ }
    else if (r.hecho) {
      const quedan = lista.slice(0, n).filter(x => !x.hecho).length;
      // Calentamiento: descanso variable (corto entre calentamientos, más largo antes de la primera de trabajo).
      const cals = lista.slice(0, n).map((x, j) => [x, j]).filter(([x]) => tipoDe(x) === 'calentamiento').map(([, j]) => j);
      const jCal = cals.indexOf(i), ultimoCal = jCal === cals.length - 1;
      const g = grupos(dia.ejercicios);
      // El calentamiento descansa según el descanso de trabajo (en una superserie, el de la vuelta) y, si está
      // apagado, según el típico del ejercicio: antes heredaba el 0 y no había descanso.
      const trabajoSeg = g[k] ? descansoVuelta(dia.ejercicios, g[k], dia) : descansoDe(e, k, dia);
      const seg = t === 'calentamiento' ? descansoCalentamiento(jCal, cals.length, baseCalentamiento(trabajoSeg, indice.porId.get(e.ejercicio_id), e.prioridad)) : trabajoSeg;
      if (i + 1 < n && tipoDe(lista[i + 1]) === 'drop') detenerDescanso();
      else if (g[k] && t !== 'calentamiento') {
        // Superserie: sin descanso hasta el último ejercicio de la vuelta; ahí, el descanso de la vuelta.
        const pendientes = dia.ejercicios.map((x, j) => filasDe(f, x, j).filter(y => !y.hecho).length);
        const sig = despuesDeSerie(dia.ejercicios, k, pendientes);
        const quien = j => `${etiquetaSuperserie(g[j])} ${nombreDe(dia.ejercicios[j])}`;
        const vuelta = descansoVuelta(dia.ejercicios, g[k], dia);
        if (!sig.descansar) { detenerDescanso(); avisar(`Superserie: sigue con ${quien(sig.siguiente)}, sin descanso.`); siguienteSS = sig.siguiente; }
        else if (vuelta) {
          document.getElementById('aviso-flotante')?.classList.remove('visible');
          iniciarDescanso(vuelta, sig.siguiente != null ? `Descanso · vuelve a ${etiquetaSuperserie(g[sig.siguiente])}` : 'Descanso · sigue otro ejercicio', partio);
        }
      } else if (seg && t === 'calentamiento') iniciarDescanso(seg, ultimoCal ? 'Calentamiento listo: descanso largo' : `Calentamiento ${jCal + 1} de ${cals.length}: descanso corto`, partio);
      else if (seg) iniciarDescanso(seg, quedan ? `Descanso · falta${quedan === 1 ? '' : 'n'} ${quedan} serie${quedan === 1 ? '' : 's'}` : 'Descanso · sigue otro ejercicio', partio);
    } else detenerDescansoDe(clave); // desmarcar otra serie no toca el descanso
    const anchoAntes = document.querySelector('#avance .medidor i')?.style.width || '0%';
    // La última serie de trabajo del ejercicio: su Logro sale al dibujar y se pliega en Cinta (app/cierre-animacion.js).
    if (r.hecho && deTrabajo(t) && !lista.slice(0, n).some(x => !x.hecho && deTrabajo(tipoDe(x)))) celebrarAlDibujar(id);
    repintar();
    if (r.hecho) serieRecienMarcada(id, i, anchoAntes);
    if (recs.length && ajuste('avisoRecord')) mostrarMedalla(recs, nombreDe(e));
    // Superserie, como el desplazamiento inteligente de Hevy: la pantalla baja sola al ejercicio que sigue.
    if (siguienteSS != null && ajuste('superserieSigue')) requestAnimationFrame(() => document.getElementById(`ej-${idDe(dia.ejercicios[siguienteSS], siguienteSS)}`)?.scrollIntoView({ block: 'start', behavior: sinMovimiento() ? 'auto' : 'smooth' }));
  }
  raiz.querySelector('[data-coach-sesion]')?.addEventListener('click', () => ir('coach'));
  raiz.querySelectorAll('[data-hecho]').forEach(b => b.onclick = () => {
    const id = b.dataset.hecho, i = Number(b.dataset.i), clave = `${f}|${id}|${i}`, ahora = Date.now();
    if (esMismoToque(ultimaMarca, clave, ahora)) return;
    const campo = c => document.querySelector(`#vista-hoy input[data-ej="${CSS.escape(id)}"][data-i="${i}"][data-c="${c}"]`);
    if (b.getAttribute('aria-pressed') !== 'true') {
      const mal = errorEscrito(Object.fromEntries(['kg', 'reps', 'reps2', 'dist'].map(c => [c, campo(c)?.dataset.tiempo === undefined ? campo(c)?.value : ''])), numero);
      if (mal) { avisar(mal.texto, 'ojo'); campo(mal.campo)?.focus(); return; }
    }
    ultimaMarca = { clave, t: ahora };
    marcarSerie(id, i);
  });
  // La máquina de hoy: queda en la nota de hoy y, al guardar, es la de la próxima vez (app/maquinas-ui.js).
  const elegirMaquina = (id, volver) => {
    const { e } = ejercicioDe(id);
    abrirMaquinas({ id: e.ejercicio_id, nombre: nombreDe(e), actual: maquinaHoy(e.ejercicio_id, dia), volver,
      elegir: n => { ((E.notas[f] ||= {})[id] ||= {}).maquina = n; guardar(); repintar(); } });
  };
  raiz.querySelectorAll('[data-maquina]').forEach(b => b.onclick = () => elegirMaquina(b.dataset.maquina, b));
  // Cada mano o las dos juntas: la misma opción de Perfil, Unidades. Solo cambia lo que se ve y se escribe: se guarda la suma.
  raiz.querySelectorAll('[data-anoto-mancuernas]').forEach(b => b.onclick = () => {
    R().mancuernas = b.dataset.anotoMancuernas;
    datoCambiado('ajustes_sesion');
    guardar();
    avisar(`Anotado: ${R().mancuernas === 'par' ? 'el peso es el de las dos juntas' : 'el peso es el de cada mano y se guarda la suma de las dos'}. Se cambia en Perfil, Unidades.`);
    repintar();
  });
  // Uno o dos brazos: queda en la nota de hoy (viaja con la sesión) y como preferencia para la próxima vez.
  raiz.querySelectorAll('[data-brazos]').forEach(b => b.onclick = () => {
    const { e, k } = ejercicioDe(b.dataset.brazos);
    ((E.notas[f] ||= {})[b.dataset.brazos] ||= {}).brazos = b.dataset.modo;
    ((E.ajustesSesion ||= {}).brazos ||= {})[e.ejercicio_id] = b.dataset.modo;
    // El consejo que ya estaba escrito habla del peso del otro modo: se vuelve a escribir.
    const { lista } = materializar(f, e, k);
    lista.forEach((x, i) => { if (x?.hecho && x.consejo) lista[i] = { ...x, consejo: consejo(e, x, lista, i) }; });
    datoCambiado('ajustes_sesion');
    guardar();
    repintar();
  });

  raiz.addEventListener('change', ev => {
    const t = ev.target;
    if (!t.dataset.nota || t.tagName === 'TEXTAREA') return;
    const v = t.type === 'checkbox' ? t.checked : t.dataset.num !== undefined ? Number(t.value) : t.value;
    guardarNota(t.dataset.nota, t.dataset.p, v);
    if (t.dataset.p === 'molestia') repintar();
  });
  function guardarNota(id, p, v, escribiendo = false) { ((E.notas[f] ||= {})[id] ||= {})[p] = v; (escribiendo ? guardarPronto : guardar)(); }
  // Técnica primero: "Sí" o "Todavía no" quedan en la nota del ejercicio, como en "Cómo te fue"; tocar de nuevo lo quita.
  raiz.querySelectorAll('[data-tecnica]').forEach(b => b.onclick = () => {
    const { e } = ejercicioDe(b.dataset.tecnica), motivo = e && extrasHoy.tecnica.get(e.ejercicio_id);
    if (!motivo) return;
    const a = avisoTecnica(motivo), [campo, valor] = Object.entries(b.dataset.valor === 'si' ? a.si : a.no)[0];
    const n = (E.notas[f] ||= {})[b.dataset.tecnica] ||= {};
    if (n[campo] === valor) delete n[campo]; else n[campo] = valor;
    guardar(); repintar();
  });
  // Serie de comprobación: elegir cuántas salen deja la última serie de trabajo al fallo (F); "Hoy no" la deja para otro
  // día y esa serie vuelve a ser normal.
  const soltarComprobacion = lista => lista.forEach((x, j) => {
    if (!x?.comprobacion || x.hecho) return;
    const { comprobacion, ...resto } = x;
    lista[j] = { ...resto, tipo: 'normal', rpe: null, rir: null };
  });
  raiz.querySelectorAll('select[data-comprobacion]').forEach(s => s.onchange = () => {
    const id = s.dataset.comprobacion, { e, k } = ejercicioDe(id), { lista } = materializar(f, e, k);
    const n = (E.notas[f] ||= {})[id] ||= {}, v = Number(s.value) || null;
    soltarComprobacion(lista);
    if (v) {
      n.prediccion = v;
      const i = lista.map(x => deTrabajo(tipoDe(x))).lastIndexOf(true);
      if (i >= 0 && !lista[i].hecho) lista[i] = { ...lista[i], tipo: 'fallo', rpe: 10, rir: 0, comprobacion: true };
    } else delete n.prediccion;
    guardar(); repintar();
  });
  raiz.querySelectorAll('[data-comprobacion-no]').forEach(b => b.onclick = () => {
    const id = b.dataset.comprobacionNo, { e, k } = ejercicioDe(id);
    soltarComprobacion(materializar(f, e, k).lista);
    const n = E.notas[f]?.[id];
    if (n) { delete n.prediccion; delete n.comprobacion; }
    E.comprobacionNo = f;
    guardar(); repintar();
  });
  raiz.querySelectorAll('details[data-panel]').forEach(d => d.addEventListener('toggle', () => { d.open ? abiertos.add(d.dataset.panel) : abiertos.delete(d.dataset.panel); }));

  // Ficha del ejercicio: cómo se hace, qué trabaja, tus marcas, por qué está en tu plan y alternativas.
  raiz.querySelectorAll('[data-ficha]').forEach(b => b.onclick = () => ir('ejercicio', { id: b.dataset.ficha, desde: 'hoy' }));

  const abrirComoTeFue = (e, id, volver) => {
    abrirHoja({ titulo: 'Cómo te fue', contenido: respuestasEjercicioHtml(e, id, E.notas[f]?.[id] || {}), volver,
      opciones: [{ valor: 'listo', icono: icono('visto'), nombre: 'Listo' }], alElegir: repintar });
    $('hoja').addEventListener('change', ev => {
      const t = ev.target;
      if (t.dataset.nota !== id) return;
      guardarNota(id, t.dataset.p, t.type === 'checkbox' ? t.checked : t.dataset.num !== undefined ? Number(t.value) : t.value);
      if (t.dataset.p === 'molestia') abrirComoTeFue(e, id, volver);
    });
  };

  // Menú ⋯ de cada ejercicio.
  raiz.querySelectorAll('[data-mas]').forEach(b => b.onclick = () => {
    const id = b.dataset.mas;
    const { e, k } = ejercicioDe(id);
    const ej = indice.porId.get(e.ejercicio_id);
    const g = grupos(dia.ejercicios)[k];
    const desc = g ? descansoVuelta(dia.ejercicios, g, dia) : descansoDe(e, k, dia);
    // Trece opciones juntas no se leen (informe del usuario nuevo, 6 dic 2026): tres grupos cortos. Las notas y lo que
    // quita el ejercicio van en una opción cada uno; los videos están en Cómo se hace. El menú nace del ⋯ que se tocó
    // (app/hoja.js, abrirMenu), y también sus submenús; solo la explicación larga sigue en una hoja.
    abrirMenu({
      titulo: nombreDe(e), desde: b,
      opciones: [
        ...(ej ? [{ grupo: 1, valor: 'historial', icono: icono('grafico'), nombre: 'Ver historial' }] : []),
        ...(ej ? [{ grupo: 1, valor: 'cambiar', icono: icono('cambiar'), nombre: 'Reemplazar ejercicio' }] : []),
        ...(ej ? [{ grupo: 1, valor: 'ficha', icono: icono('libro'), nombre: 'Cómo se hace' }] : []),
        { grupo: 2, valor: 'descanso', icono: icono('reloj'), nombre: `Descanso: ${mmss(desc)}${g ? ' (al terminar la vuelta)' : ''}` },
        ...(ej && ajuste('discos') && ej.equipamiento.some(q => q === 'barra_rack' || q === 'smith') ? [{ grupo: 2, valor: 'discos', icono: icono('pesa'), nombre: 'Discos por lado' }] : []),
        ...(ej && maquinaHoy(e.ejercicio_id, dia) != null && maquinas(e.ejercicio_id).length < 2 ? [{ grupo: 2, valor: 'maquina', icono: icono('pesa'), nombre: 'Usé otra máquina' }] : []),
        { grupo: 2, valor: 'notas', icono: icono('lapiz'), nombre: 'Notas' },
        { grupo: 2, valor: 'mas', icono: icono('mas'), nombre: 'Más', detalle: 'Calentamiento, superserie, coach' },
        { grupo: 3, valor: 'quitar', icono: icono('basurero'), nombre: 'Quitar ejercicio', peligro: true },
      ],
      alElegir: function elegir(v) {
        if (v === 'mas') abrirMenu({ titulo: nombreDe(e), desde: b, opciones: [
          { valor: 'calentar', icono: icono('fuego'), clase: 'tipo-calentamiento', nombre: 'Agregar series de calentamiento' },
          ...(ej ? [{ valor: 'superserie', icono: icono('cadena'), nombre: g ? `Superserie ${g.letra}: cambiar o sacar` : 'Agregar a superserie' }] : []),
          ...(ej && porReps(e) ? [{ valor: 'prioriza', icono: icono('objetivo'), nombre: 'Si no me salen las repeticiones' }] : []),
          { valor: 'preguntar', icono: icono('chat'), nombre: `Preguntar a ${nombreAsistente()}` },
        ], alElegir: elegir });
        else if (v === 'ficha') ir('ejercicio', { id: e.ejercicio_id, desde: 'hoy', pestana: 'como' });
        else if (v === 'historial') ir('ejercicio', { id: e.ejercicio_id, desde: 'hoy', pestana: 'historial' });
        else if (v === 'cambiar') reemplazar(e, b);
        else if (v === 'calentar') agregarFila(id, true);
        else if (v === 'maquina') elegirMaquina(id, b);
        else if (v === 'discos') calculadoraDiscos(e, k, b);
        else if (v === 'notas') {
          if (!ej) return abrirComoTeFue(e, id, b);
          abrirMenu({ titulo: 'Notas', desde: b, opciones: [
            { valor: 'como', icono: icono('lapiz'), nombre: 'Cómo te fue hoy', detalle: 'Queda en esta sesión' },
            { valor: 'fija', icono: icono('lapiz'), nombre: E.notasFijas?.[e.ejercicio_id] ? 'Editar mi nota fija' : 'Nota fija', detalle: 'Aparece siempre que hagas este ejercicio' },
          ], alElegir: x => (x === 'fija' ? editarNotaFija(e, b) : abrirComoTeFue(e, id, b)) });
        }
        else if (v === 'superserie') superserie(id, b);
        else if (v === 'prioriza') abrirHoja({ titulo: 'Si no te salen las repeticiones', nota: prioridadEsfuerzo(e, ej).texto, volver: b, opciones: [{ valor: 'ok', icono: icono('visto'), clase: 'confirmar', nombre: 'Entendido' }], alElegir: () => {} });
        else if (v === 'preguntar') ir('coach', { ejercicio: e.ejercicio_id, nombre: nombreDe(e) });
        else if (v === 'quitar') {
          const soloHoy = () => proponerEdicion({ tipo: 'quitar', ejercicio: id }, { volver: b, alCambiar: repintar });
          if (!ej) return soloHoy();
          abrirMenu({ titulo: `Quitar ${nombreDe(e)}`, desde: b, opciones: [
            { valor: 'hoy', icono: icono('basurero'), nombre: 'Solo de esta sesión' },
            { valor: 'nunca', icono: icono('cerrar'), clase: 'quitar', nombre: 'No volver a hacerlo', detalle: 'Lo cambio por otro desde hoy', peligro: true },
          ], alElegir: x => (x === 'nunca' ? noVolver(e, b) : soloHoy()) });
        }
        else if (v === 'descanso') abrirDescanso(id, b);
      },
    });
  });

  // Reemplazar, como Hevy: se abre el banco entero, con lo que trabaja los mismos músculos arriba y marcado (app/banco.js,
  // nucleo/reemplazar.js). Se elige uno y abajo dice cómo quedaría; "Solo hoy" o "Hoy y las que vienen" es la
  // confirmación (regla 10). Las series ya hechas se guardan igual al terminar (app/comun.js, cambiarPlan).
  function reemplazar(e) {
    ir('banco', { desde: 'hoy', despues: null, reemplazar: { id: e.ejercicio_id, fecha: f } });
  }
  // Desde la lista de Ajustar tiempo (máquina ocupada).
  function reemplazarId(id) { ir('banco', { desde: 'hoy', despues: null, reemplazar: { id, fecha: f } }); }

  // Descanso entre series de un ejercicio (en una superserie, el de la vuelta, que se guarda en el último ejercicio).
  function abrirDescanso(id, b) {
    const { e, k } = ejercicioDe(id);
    const g = grupos(dia.ejercicios)[k];
    const idDescanso = g ? idDe(dia.ejercicios[g.miembros.at(-1)], g.miembros.at(-1)) : id;
    const desc = g ? descansoVuelta(dia.ejercicios, g, dia) : descansoDe(e, k, dia);
    abrirHoja({
      titulo: g ? `Descanso de la superserie ${g.letra}` : `Descanso: ${nombreDe(e)}`, volver: b,
      nota: g ? 'Se descansa al terminar la vuelta, no entre los ejercicios de la superserie.' : 'El cronómetro parte solo al marcar una serie.',
      opciones: DESCANSOS.map(x => ({ valor: String(x), icono: x === desc ? icono('visto') : '', clase: 'confirmar', nombre: x ? largo(x) : 'Apagado' })),
      alElegir: x => { (E.descansos ||= {})[idDescanso] = Number(x); guardar(); repintar(); },
    });
  }

  // Nota fija, como Hevy: aparece cada vez que haces ese ejercicio (la altura del asiento, el agarre). Es del
  // ejercicio, no del día; la nota para el entrenador sigue siendo de cada sesión.
  function editarNotaFija(e, volver) {
    const actual = E.notasFijas?.[e.ejercicio_id] || '';
    let texto = actual;
    abrirHoja({
      titulo: `Nota para mí: ${nombreDe(e)}`, volver,
      nota: 'Aparece cada vez que haces este ejercicio. Por ejemplo, la altura del asiento o el agarre.',
      contenido: `<textarea id="texto-nota-fija" class="campo-nota-fija" rows="3" maxlength="200" aria-label="Nota fija" placeholder="Asiento en 4, agarre ancho">${esc(actual)}</textarea>`,
      opciones: [{ valor: 'guardar', icono: icono('visto'), clase: 'confirmar', nombre: 'Guardar' },
        ...(actual ? [{ valor: 'borrar', icono: icono('cerrar'), nombre: 'Borrar la nota', peligro: true }] : [])],
      alElegir: v => {
        const t = v === 'borrar' ? '' : texto.trim();
        E.notasFijas ||= {};
        if (t) E.notasFijas[e.ejercicio_id] = t; else delete E.notasFijas[e.ejercicio_id];
        datoCambiado('notas_fijas'); repintar();
      },
    });
    const campo = $('texto-nota-fija');
    campo.oninput = () => { texto = campo.value; };
    campo.focus();
  }
  raiz.querySelectorAll('[data-nota-fija]').forEach(b => b.onclick = () => editarNotaFija(ejercicioDe(b.dataset.notaFija).e, b));
  // Los dos botones bajo la nota. No le quitan el foco al campo al tocarlos (en iOS hay que frenar también mousedown):
  // salir del campo repinta la sesión y el toque se perdería.
  raiz.querySelectorAll('.nota-accion').forEach(b => { for (const tipo of ['pointerdown', 'mousedown']) b.addEventListener(tipo, ev => ev.preventDefault()); });
  const campoNota = id => raiz.querySelector(`textarea.nota-ej[data-nota="${CSS.escape(id)}"]`);
  // Hablar con Cami: una hoja con la conversación de hoy sobre ese ejercicio (app/chat-ejercicio.js). Lo que se escribe
  // ahí no es la nota para el entrenador: esa queda en su caja, bajo el ejercicio.
  const hablar = (id, volver) => {
    const { e, k } = ejercicioDe(id);
    if (!e) return;
    const filasTabla = filasDe(f, e, k), hechas = filasTabla.filter(x => x.hecho);
    const pide = `${e.series} × ${e.reps_min}${e.reps_max !== e.reps_min ? ` a ${e.reps_max}` : ''}${sufijo(e)}${e.rir != null && e.unidad !== 'min' ? `, ${coma(e.rir)} en reserva` : ''}`;
    const semana = dia.semana ? `Semana ${dia.semana}${E.plan?.semana_descarga === dia.semana ? ', descarga' : ''}` : '';
    const contexto = [semana, `Hoy: ${pide}`, hechas.length ? `${hechas.length} ${hechas.length === 1 ? 'serie hecha' : 'series hechas'}` : 'Sin series todavía'].filter(Boolean).join(' · ');
    // Lo que va a la IA: lo pedido, lo hecho y lo que la tabla muestra en gris para la próxima serie (nucleo/nota-al-coach.js).
    const armarMensaje = texto => {
      const ahoraFilas = filasDe(f, e, k), cargaTabla = cargaHoyDe(e, dia, f);
      const proxima = ahoraFilas.findIndex(x => !x.hecho && deTrabajo(tipoDe(x)));
      const empezado = ahoraFilas.some(x => x.hecho && deTrabajo(tipoDe(x)));
      const kgTabla = proxima >= 0 ? sugerencia(e, ahoraFilas, proxima).kg : cargaTabla?.kg;
      const tabla = kgTabla > 0 ? { kg: kgTabla, origen: empezado ? 'lo que dejó el consejo de mi serie anterior' : origenCarga(e, cargaTabla) } : null;
      return mensajeNotaEjercicio({ nombre: nombreDe(e), foco: dia.foco, nota: texto, e, tabla, brazos: brazosHoy(f, e, k), hechas: ahoraFilas.filter(x => x.hecho).map(x => ({ kg: x.kg ?? null, reps: x.reps ?? null, rir: x.rir ?? (x.rpe != null ? 10 - x.rpe : null), tipo: tipoDe(x) })) });
    };
    abrirChatEjercicio({ f, id, ids: idsConNota(id, E.vivaHecho?.[f]), ejercicioId: e.ejercicio_id || null, nombre: nombreDe(e), contexto, armarMensaje, ir, volver,
      alCambiar: () => repintar(), alMandar: () => vigilarNotas(f, repintar) });
  };
  raiz.querySelectorAll('.nota-acciones [data-hablar]').forEach(b => b.onclick = () => hablar(b.dataset.hablar, b));
  // Guardar para mí: pasa a ser la nota que aparece cada vez que sale este ejercicio, y no va al entrenador.
  raiz.querySelectorAll('[data-nota-para-mi]').forEach(b => b.onclick = () => {
    const id = b.dataset.notaParaMi, { e } = ejercicioDe(id), campo = campoNota(id), texto = campo?.value.trim().slice(0, 200);
    if (!e?.ejercicio_id || !texto) return;
    const antes = E.notasFijas?.[e.ejercicio_id];
    (E.notasFijas ||= {})[e.ejercicio_id] = texto;
    datoCambiado('notas_fijas');
    const nota = (E.notas[f] ||= {})[id] ||= {};
    nota.nota = ''; delete nota.para_entrenador;
    guardar(); campo.blur(); repintar();
    avisar(`Guardada para ti: aparece cada vez que hagas ${nombreDe(e)}.${antes && antes !== texto ? ' Reemplazó la que tenías.' : ''}`, 'bien');
  });
  // La línea bajo el ejercicio se pinta sola mientras espera respuesta (vigilarNotas): su botón se enlaza aquí.
  raiz.querySelectorAll('[data-respuesta-nota]').forEach(caja => {
    caja.onclick = ev => { const b = ev.target.closest('[data-hablar]'); if (b) hablar(b.dataset.hablar, b); };
  });
  vigilarNotas(f, repintar);

  // Calculadora de discos, como Hevy: para la próxima serie sin marcar (lo escrito o lo que está en gris), cuánto va a
  // cada lado de la barra. La barra se elige y queda guardada para ese ejercicio.
  function calculadoraDiscos(e, k, volver) {
    const id = idDe(e, k), { lista } = materializar(f, e, k);
    const u = unidadPeso(), lb = u === 'lb';
    const i = lista.findIndex(x => !x?.hecho);
    const kg = i < 0 ? null : lista[i].kg ?? (deTrabajo(tipoDe(lista[i])) ? sugerencia(e, lista, i).kg : null);
    const barras = lb ? BARRAS_LB : BARRAS_KG;
    const barra = (E.barras || {})[e.ejercicio_id] ?? barras[0];
    const total = kg == null ? null : enUnidad(kg);
    const r = total == null ? null : discosPorLado(total, { barra, discos: discosDisponibles(lugar?.incremento_minimo_kg, u) });
    const n = x => coma(Math.round(x * 100) / 100);
    const lado = r?.porLado.flatMap(x => Array.from({ length: x.n }, () => x.peso)) || [];
    const dibujo = r && !r.porLado.length ? '' : `<div class="barra-discos" aria-hidden="true"><span class="manga"></span><span class="tope"></span>${lado.map(p => `<span class="disco d${String(p).replace('.', '_')}" style="--alto:${Math.round(34 + 66 * Math.min(1, p / (lb ? 45 : 25)))}%"></span>`).join('')}</div>`;
    const texto = !r ? 'Escribe el peso de la serie y vuelve a abrir la calculadora.'
      : r.falta < 0 ? `Es menos que la barra sola (${n(barra)} ${u}).`
      : !r.porLado.length ? `Solo la barra de ${n(barra)} ${u}.`
      : `A cada lado: ${r.porLado.map(x => `${x.n > 1 ? `${x.n} × ` : ''}${n(x.peso)}`).join(' + ')} ${u}, con la barra de ${n(barra)} ${u}.${r.falta > 0 ? ` Con tus discos llegas a ${n(r.lograble)} ${u}: faltan ${n(r.falta)}.` : ''}`;
    abrirHoja({
      titulo: r ? `Discos para ${n(total)} ${u}` : 'Calculadora de discos', volver,
      contenido: `${dibujo}<p class="pequeno texto-discos">${esc(texto)}</p>`,
      opciones: [...barras.map(x => ({ valor: String(x), icono: x === barra ? icono('visto') : '', clase: 'confirmar', nombre: `Barra de ${n(x)} ${u}` })),
        { valor: 'listo', icono: icono('flecha'), nombre: 'Listo' }],
      alElegir: v => { if (v === 'listo') return; (E.barras ||= {})[e.ejercicio_id] = Number(v); guardar(); calculadoraDiscos(e, k, volver); },
    });
  }

  // No volver a hacer un ejercicio: queda en "prohibidos" (los planes nuevos no lo usan) y se cambia desde hoy en
  // adelante por el que elija la persona. Va directo a elegir el reemplazo (46, 18 de diciembre de 2026): la opción
  // de antes ya decía «Lo cambio por otro desde hoy», así que la hoja «¿No volver a hacer…?» preguntaba dos veces.
  // Elegir el reemplazo es la confirmación; Cancelar deja todo como estaba.
  const noVolver = (e, b) => {
    const nombre = nombreDe(e);
    // Queda fuera de los planes nuevos recién cuando se confirma el reemplazo (o si no hay con qué reemplazarlo).
    const prohibir = () => {
      const r = R(), antes = structuredClone(r);
      r.prohibidos = [...new Set([...(r.prohibidos || []), e.ejercicio_id])];
      subirRespuestas(nube, { antes });
    };
    const alt = aplicarOpcion({ tipo: 'elegir_alternativa', fecha: f, ejercicio: e.ejercicio_id }, ctxNucleo());
    if (!alt.opciones?.length) { prohibir(); avisar(`${nombre} no vuelve a aparecer en tus planes nuevos. ${alt.texto}`); return; }
    seguir({ titulo: `En vez de ${nombre}`, texto: 'Desde hoy en adelante, y no vuelve en tus planes nuevos. Puedes volver a permitirlo en Mi plan, Ejercicios.', opciones: alt.opciones.map(o => ({ etiqueta: o.etiqueta, accion: { tipo: 'confirmar', accion: { ...o.accion, alcance: 'adelante' } } })) },
      { titulo: `En vez de ${nombre}`, volver: b, alCambiar: () => { prohibir(); repintar(); } });
  };

  // Ajustar hoy: lo mismo que contarle al entrenador, con la vista previa y la confirmación en hojas.
  // Ajustar hoy (compartido con la hoja ＋ del Coach, app/cambios-ui.js): reglas del teléfono, sin señal ni IA.
  $('ajustar-hoy').onclick = () => abrirAjustarHoy({
    volver: $('ajustar-hoy'), alCambiar: r => (r.ir === 'semana' ? ir('semana') : repintar()),
    alChat: () => ir('coach'),
  });
  // La rueda del tiempo (app/tiempo-ui.js): cuántos minutos hay hoy, antes de empezar o a mitad de la sesión.
  if ($('ajustar-tiempo')) $('ajustar-tiempo').onclick = () => abrirTiempo({ volver: $('ajustar-tiempo'), alCambiar: repintar, cambiar: reemplazarId });
  // Sesión viva (nucleo/sesion-viva.js): el cambio pendiente se acepta solo a los 10 segundos, o con "Aceptar".
  /** Lo que respondió la cuenta: si no lo guardó o el plan ya es otro, se dice. */
  const terminarDeGuardar = async (guardando, nuevo) => {
    const aviso = await guardando;
    if (aviso && E.plan !== nuevo) avisar(aviso);
    else if (aviso) repintar(); // el aviso quedó en E.mensaje
  };
  const aceptarViva = async () => {
    const p = E.vivaPend?.[f];
    if (!p) return;
    delete E.vivaPend[f];
    const nuevo = structuredClone(E.plan), d = sesionDe(nuevo, f);
    if (!d) { guardar(); return; }
    // El ajuste de tiempo cambia la sesión entera, y queda guardado como el de la rueda: "Volver a la sesión del plan".
    if (p.tipo === 'tiempo') {
      d.ejercicios = p.ejercicios; d.cardio = p.cardio;
      const guardando = cambiarPlan(nuevo, `Ajuste en vivo: ${p.hecho}.`, nube);
      if (E.plan !== nuevo) { const aviso = await guardando; if (aviso) avisar(aviso); return; }
      for (const e of d.ejercicios) {
        const lista = E.registro[f]?.[e.ejercicio_id];
        if (!lista) continue;
        const t = filasTrasAjuste(lista, e.series);
        E.registro[f][e.ejercicio_id] = t.lista;
        if (E.filas?.[f]?.[e.ejercicio_id] != null) E.filas[f][e.ejercicio_id] = t.filas;
      }
      E.tiempoHoy = { [f]: { base: p.base, firma: firmaDe(d), minutos: p.minutos } };
      ((E.vivaHecho ||= {})[f] ||= {})[p.id] = { tipo: 'tiempo', ejercicio_id: null, hecho: p.hecho, motivo: p.motivo, antes: p.antes, ahora: p.ahora, carga_kg: null, t: Date.now() };
      guardar();
      repintar();
      await terminarDeGuardar(guardando, nuevo);
      return;
    }
    const lugar = lugarDe(d), registros = id => registrosParaCarga(seriesAqui(id, d), id, f);
    const nuevoEjercicio = (id, orden, como = null) => {
      const ej = indice.porId.get(id), pr = como ? { series: como.series, reps_min: como.reps_min, reps_max: como.reps_max, unidad: como.unidad || 'reps', rir: como.rir, descanso_seg: como.descanso_seg } : { ...prescripcion(ej, 3, D()), series: 3 };
      const carga = cargaSugerida({ e: pr, ej, lugar, registros: registros(id) });
      return { ejercicio_id: id, nombre: ej.nombre, ...pr, prioridad: como?.prioridad ?? 3, orden, carga_kg: carga,
        nota: carga == null ? `Ajuste en vivo. Elige un peso con el que te sobren ${pr.rir} repeticiones.` : `Ajuste en vivo: ${p.motivo}.` };
    };
    const cargaAntes = d.ejercicios.find(e => e.ejercicio_id === p.ejercicio_id)?.carga_kg ?? null;
    const r = aplicarViva(d.ejercicios, p, E.registro[f] || {}, nuevoEjercicio);
    d.ejercicios = r.ejercicios;
    // El plan cambia aquí al tiro y la cuenta responde después (cambiarPlan). Lo aplicado se anota sin esperarla: antes,
    // mientras respondía, la tabla seguía con el peso viejo y el mismo ajuste se volvía a proponer (dos series de más).
    const guardando = cambiarPlan(nuevo, `Ajuste en vivo: ${p.hecho}.`, nube);
    if (E.plan !== nuevo) { const aviso = await guardando; if (aviso) avisar(aviso); return; }
    // La nota dijo que se hace otro ejercicio: lo anotado (series, filas y la nota) pasa al nuevo, porque se hizo ahí.
    if (p.tipo === 'reemplazar' && p.mover && d.ejercicios.some(e => e.ejercicio_id === p.a)) {
      for (const tabla of [E.registro, E.filas, E.notas]) {
        const delDia = tabla?.[f];
        if (delDia?.[p.ejercicio_id] != null && delDia[p.a] == null) { delDia[p.a] = delDia[p.ejercicio_id]; delete delDia[p.ejercicio_id]; }
      }
    }
    for (const e of d.ejercicios) {
      const lista = E.registro[f]?.[e.ejercicio_id];
      if (!lista) continue;
      const t = filasTrasAjuste(lista, e.series);
      E.registro[f][e.ejercicio_id] = t.lista;
      if (E.filas?.[f]?.[e.ejercicio_id] != null) E.filas[f][e.ejercicio_id] = t.filas;
    }
    const destino = p.tipo === 'reemplazar' ? p.a : p.ejercicio_id;
    ((E.vivaHecho ||= {})[f] ||= {})[p.id] = { id: p.id, tipo: p.tipo, ejercicio_id: destino, hecho: p.hecho, motivo: p.motivo, antes: r.antes, ahora: r.ahora,
      // El cambio que pidió la nota ("Voy a hacer..."): se recuerda el de antes para ofrecer dejarlo en las próximas.
      ...(p.tipo === 'reemplazar' && p.mover ? { de: p.ejercicio_id } : {}),
      carga_kg: p.tipo === 'ajustar' || p.tipo === 'agregar_serie' ? p.carga_kg ?? null : null,
      // El peso que pedía el plan antes del cambio: "Para la próxima" compara con ese (app/progresion-sesion.js).
      carga_antes: p.tipo === 'ajustar' || p.tipo === 'agregar_serie' ? cargaAntes : null, t: Date.now() };
    guardar();
    repintar();
    // Que se note lo que cambió: el aviso con un halo y, si se agregó una serie, la fila nueva entrando.
    const tarjeta = document.getElementById(`ej-${destino}`);
    destacar(tarjeta?.querySelector('.ajuste-vivo.hecho.reciente'));
    if (p.tipo === 'agregar_serie') entrarFila([...(tarjeta?.querySelectorAll('.serie-contenedor') || [])].at(-1));
    if (p.tipo === 'reemplazar') voltearEjercicio(tarjeta, indice.porId.get(p.ejercicio_id)?.nombre || '');
    await terminarDeGuardar(guardando, nuevo);
  };
  clearInterval(relojViva); relojViva = null;
  if (E.vivaPend?.[f] && !enPausa(f)) { // en pausa nada se aplica solo
    if (restanAceptar(E.vivaPend[f]) <= 0) aceptarViva();
    else relojViva = setInterval(() => {
      const p = E.vivaPend?.[f], el = document.querySelector('[data-viva-cuenta]');
      if (!p || !el) { clearInterval(relojViva); relojViva = null; return; }
      const n = contarSegundo(p, aLaVista(el.closest('button')));
      el.textContent = n;
      avisoViva(textoAvisoViva(vivaActual), irAlAvisoViva);
      if (n <= 0) { clearInterval(relojViva); relojViva = null; aceptarViva(); }
    }, 1000);
  }
  // El ajuste también va sobre el reloj de descanso: es lo que se ve entre series. Tocarlo lleva a la tarjeta.
  avisoViva(textoAvisoViva(vivaActual), irAlAvisoViva);
  enlazarCierres(raiz);
  // El peso en gris que cambió desde el dibujo anterior (lo sugirió el consejo o un ajuste) gira.
  raiz.querySelectorAll('.serie:not(.hecha) input[data-c="kg"]').forEach(x => {
    const clave = `${f}|${x.dataset.ej}|${x.dataset.i}`, antes = grisAnterior.get(clave);
    if (!x.value && antes != null && antes !== x.placeholder) girarNumero(x);
    grisAnterior.set(clave, x.placeholder);
  });
  raiz.querySelector('[data-viva-si]')?.addEventListener('click', () => { clearInterval(relojViva); relojViva = null; aceptarViva(); });
  raiz.querySelector('[data-viva-no]')?.addEventListener('click', () => {
    clearInterval(relojViva); relojViva = null;
    const p = E.vivaPend?.[f];
    if (p) { ((E.vivaNo ||= {})[f] ||= {})[p.id] = true; delete E.vivaPend[f]; guardar(); }
    repintar();
  });
  // El cambio por nota, también en las próximas sesiones y en los planes nuevos (tocar es la confirmación, regla 10).
  raiz.querySelectorAll('[data-viva-siempre]').forEach(b => b.addEventListener('click', async () => {
    const h = E.vivaHecho?.[f]?.[b.dataset.vivaSiempre];
    if (!h?.de) return;
    b.disabled = true;
    const r = aplicarOpcion({ tipo: 'confirmar', accion: { tipo: 'reemplazar_hoy', fecha: f, de: h.de, a: h.ejercicio_id, alcance: 'adelante' } }, ctxNucleo());
    if (!r.plan) { avisar(r.texto); b.disabled = false; return; }
    const aviso = await cambiarPlan(r.plan, r.texto, nube);
    if (E.plan === r.plan) { recordarReemplazo(r.reemplazoFijo, nube); h.siempre = true; guardar(); }
    avisar(aviso || r.texto);
    repintar();
  }));
  // Subir al siguiente nivel: tocar una opción es la confirmación (regla 10). "Seguir igual" no lo vuelve a ofrecer hoy.
  raiz.querySelectorAll('[data-nivel]').forEach(b => b.addEventListener('click', async () => {
    const id = b.dataset.nivel, alcance = b.dataset.alcance;
    const { e, k } = ejercicioDe(id);
    const n = (E.notas[f] ||= {})[id] ||= {};
    if (alcance === 'seguir') { n.nivel = 'seguir'; guardar(); repintar(); return; }
    const filas = filasDe(f, e, k);
    const p = nivelHoy(e, filas, anteriorEj(e.ejercicio_id, f, dia.foco, dia), dia, null);
    if (!p) { repintar(); return; }
    b.disabled = true;
    const hechas = filas.filter(x => x?.hecho && deTrabajo(tipoDe(x))).length;
    const r = subirNivel(E.plan, { fecha: f, de: e.ejercicio_id, nivel: p, alcance, hechas });
    if (r.error) { avisar(r.error); b.disabled = false; return; }
    const aviso = await cambiarPlan(r.plan, r.texto, nube);
    if (E.plan === r.plan) {
      n.nivel = alcance;
      // Desde esta serie con otra variante: las series por hacer de este ejercicio pasan a la variante.
      const lista = E.registro[f]?.[id];
      if (alcance === 'serie' && p.tipo === 'variante' && Array.isArray(lista)) E.registro[f][id] = lista.filter(x => x?.hecho || !deTrabajo(tipoDe(x)));
      if (r.reemplazoFijo) recordarReemplazo(r.reemplazoFijo, nube);
      guardar();
    }
    avisar(aviso || r.texto);
    repintar();
  }));
  // La nota del recorte: deshacerlo con un toque, sin pasar por la rueda.
  raiz.querySelector('[data-tiempo-plan]')?.addEventListener('click', () => volverAlPlan({ f, alCambiar: repintar }));
  // Al terminar de escribir una nota de ejercicio, se lee: "pesado", "fácil", "me duele", "ocupada" cambian lo que queda.
  raiz.addEventListener('focusout', ev => { if (ev.target.matches?.('textarea[data-nota]') && enCurso(f)) setTimeout(repintar, 0); });

  // Terminar sesión (abajo o en la solapa): queda en el historial local y, con cuenta, en el servidor.
  let terminando = false;
  const terminarSesion = async ({ titulo = dia.foco, comentario = '', sensacion = null, minutos: minutosElegidos = null, horaInicio = null } = {}) => {
    if (terminando) return;
    const series = [], notas = [];
    let orden = 0;
    dia.ejercicios.forEach((e, k) => {
      const id = idDe(e, k);
      for (const r of filasDe(f, e, k).filter(x => x.hecho)) {
        const tipo = tipoParaGuardar(r);
        series.push({ orden: orden++, ejercicio_id: e.ejercicio_id, ejercicio_nombre: nombrePrincipal(indice.porId.get(e.ejercicio_id)) || e.nombre || id, tipo,
          ...camposGuardados(e, comoUnaSerie(r)),
          rpe: r.rpe ?? null, rir: tipo === 'fallo' ? 0 : r.rpe != null ? 10 - r.rpe : null });
      }
      const n = { ...((E.notas[f] || {})[id] || {}) };
      // Un brazo se guarda en la nota del ejercicio, aunque hoy no se haya tocado el interruptor (venía de la vez anterior).
      if (brazosHoy(f, e, k) === 'uno') n.brazos = 'uno';
      // La máquina también va en la nota, desde la segunda (nucleo/maquinas.js).
      const maquina = e.ejercicio_id ? maquinaHoy(e.ejercicio_id, dia) : null, suNombre = maquina && nombresMaquinas(e.ejercicio_id)[maquina];
      delete n.maquina; delete n.maquina_nombre;
      if (maquina > 1) n.maquina = maquina;
      if (suNombre) n.maquina_nombre = suNombre;
      if (brazosHoy(f, e, k)) Object.assign(n, MARCA_TOTAL); // el peso va en total, con uno o con dos brazos
      // Por lados: los dos números de cada serie de trabajo (la serie guarda el más débil).
      if (porLados(indice.porId.get(e.ejercicio_id), { brazos: brazosHoy(f, e, k) })) {
        const pares = filasDe(f, e, k).filter(x => x.hecho && deTrabajo(tipoDe(x))).map(x => [x.reps ?? null, x.reps2 ?? x.reps ?? null]);
        if (pares.length) n.lados = pares;
      }
      // Por tiempo: lo que sobraba en cada serie de trabajo (nucleo/siguiente-nivel.js lo usa para subir de nivel).
      if (e.unidad === 'seg') {
        const sobra = filasDe(f, e, k).filter(x => x.hecho && deTrabajo(tipoDe(x))).map(x => x.sobra ?? null);
        if (sobra.some(x => x != null)) n.sobra = sobra;
      }
      if (Object.keys(n).length) {
        const { nota, para_entrenador, ...respuestas } = n;
        notas.push({ fecha: f, ejercicio_id: e.ejercicio_id, respuestas, nota: nota || null, para_entrenador: Boolean(para_entrenador) });
      }
    });
    const cardio = registroCardio(cardioHoy(), E.cardioHecho?.[f]);
    for (const [id, retirado] of Object.entries(E.retirados?.[f] || {})) {
      if (cardio && id === `cardio:${cardio.ejercicio_nombre}`) continue; // copia de versiones anteriores: ya va en la marca
      if (dia.ejercicios.some(e => e.ejercicio_id === id)) continue;
      series.push(...conNombres(retirado.series, indice.porId).map(s => ({ ...s, orden: orden++ })));
      const n = E.notas[f]?.[id];
      const marca = admiteUnBrazo(indice.porId.get(id), { mancuernas: R()?.mancuernas }) ? MARCA_TOTAL : null;
      if (n || marca) { const { nota, para_entrenador, ...respuestas } = { ...n, ...marca }; notas.push({ fecha: f, ejercicio_id: id, respuestas, nota: nota || null, para_entrenador: Boolean(para_entrenador) }); }
    }
    if (cardio) series.push({ ...cardio, orden: orden++ });
    if (!series.length) { avisar('Marca al menos una serie como hecha.'); return; }
    // El id es del teléfono y se mantiene al guardar de nuevo: así la cuenta la reemplaza en vez de duplicarla.
    // Las sesiones importadas (Hevy) de ese día no se tocan.
    terminando = true;
    // Una sesión libre o una rutina se guarda aparte: no reemplaza la del día ni la da por hecha (nucleo/dia-aparte.js).
    const aparte = esAparte(dia), anteriorGuardada = aparte ? null : E.sesiones.find(s => s.fecha === f && esDelDia(s));
    const id = anteriorGuardada?.id || crypto.randomUUID();
    if (!aparte) E.sesiones = E.sesiones.filter(s => !(s.fecha === f && esDelDia(s)));
    // La hora es la de inicio (como Hevy); sin ella, la de ahora.
    const hora = horaInicio || anteriorGuardada?.hora || ahora().slice(11);
    // Lo que duró: lo escrito al guardar o, si no, desde "Empezar" (o la primera serie) hasta ahora.
    const minutos = minutosElegidos != null ? minutosElegidos : anteriorGuardada ? anteriorGuardada.duracion_min : inicioDe(f) ? minutosDe(f) : avance(dia).cifras.minutos ?? (cardio ? Math.round(cardio.duracion_seg / 60) : null);
    // Con su lugar: una máquina solo se compara con la misma máquina del mismo gimnasio (docs/51, sección 6).
    const externo = aparte && dia.planificado ? { id_externo: marcaAparte(id) } : {};
    E.sesiones.push({ id, ...externo, fecha: f, hora, titulo, duracion_min: minutos, series, notas, ...(comentario ? { comentario } : {}), ...(lugarDe(dia)?.nombre ? { lugar: lugarDe(dia).nombre } : {}) });
    // Queda por cerrar hasta que el coach la reciba y "Para la próxima" se muestre: si algo corta el guardado (sin
    // señal, la app cerrada), se completa solo al volver a abrir la app (app/cierre-sesion.js).
    marcarPorCerrar(id);
    // Cómo se sintió (como OpenGym): aparte de la sesión, así no se pierde cuando la cuenta trae su copia.
    if (sensacion) (E.sensaciones ||= {})[id] = sensacion; else if (E.sensaciones) delete E.sensaciones[id];
    if (sensacion || anteriorGuardada) datoCambiado('sensaciones');
    // Los descansos reales (nucleo/descansos.js), desde la hora de cada serie marcada: aparte, como la sensación, porque
    // la tabla series no guarda la hora. Se recalculan si se guarda de nuevo; quedan los de las últimas 40 sesiones.
    const descansos = descansosParaGuardar(descansosDeSesion({ ejercicios: dia.ejercicios.map((e, k) => ({ ...e, brazos: brazosHoy(f, e, k) })), filas: dia.ejercicios.map((e, k) => filasDe(f, e, k)), tipoDe, porId: indice.porId, pausa: pausaDe(f) }), f);
    if (descansos || E.descansosMedidos?.[id]) {
      const resto = Object.entries(E.descansosMedidos || {}).filter(([k]) => k !== id).sort((a, b) => (a[1]?.fecha < b[1]?.fecha ? 1 : -1)).slice(0, 39);
      E.descansosMedidos = Object.fromEntries(descansos ? [[id, descansos], ...resto] : resto);
      datoCambiado('descansos');
    }
    E.mensaje = `Sesión guardada: ${series.length} serie${series.length === 1 ? '' : 's'}.${aparte && dia.planificado?.ejercicios?.length && !E.sesiones.some(s => s.fecha === f && esDelDia(s)) ? ` ${dia.planificado.foco} sigue disponible.` : ''}`;
    detenerDescanso();
    // Lo que tocaba vuelve a su lugar. En un día sin sesión, la que se hizo queda como la de ese día y sube a la cuenta.
    const planAntes = E.plan, subirDia = aparte && cerrarAparte(E, f, { terminada: true });
    if (subirDia) { const conDia = E.plan; E.plan = planAntes; cambiarPlan(conDia, E.mensaje, nube).then(aviso => { if (aviso) avisar(aviso); }); }
    guardar();
    // La sesión (lo hecho contra el plan, récords y las notas para el entrenador) va al coach con IA: su respuesta queda
    // en el chat y es el comentario del resumen. Una vez por versión: guardar de nuevo sin cambios no la repite.
    const nombres = new Map(dia.ejercicios.map(e => [e.ejercicio_id, e.nombre]));
    const textoNotas = notasDeSesionTexto({ fecha: f, titulo, comentario, notas: notas.map(n => ({ ...n, nombre: nombres.get(n.ejercicio_id) })) }, indice);
    const guardada = E.sesiones.find(s => s.id === id);
    const texto = guardada && mensajeSesionCoach(guardada, textoNotas);
    const huella = texto && `${id}:${huellaNotas(texto)}`;
    const alCoach = huella && !E.notasAlCoach?.[huella] && !modoEjemplo && nube.hay() && nube.usuarioId();
    if (alCoach) (E.notasAlCoach ||= {})[huella] = true;
    const pedidas = () => (E.chat || []).filter(m => m.rol === 'persona' && m.sesionId === id).length, antes = pedidas();
    // Como Hevy: al guardar se abre el resumen (récords, cuánto levantaste y lo que dice el coach). Ya quedó en el
    // teléfono, así que no espera la subida: con mala señal en el gimnasio la pantalla quedaba quieta y otro toque en
    // Guardar no hacía nada, porque la sesión seguía "terminando".
    pasosAbierta = null;
    ir('resumen', { id });
    if (nube.conectado()) {
      // Si subió o quedó esperando señal lo cuenta la campanita (app/campana.js), no el aviso de guardado.
      await subirACuenta('sesion', id, { ...externo, fecha: f, hora, titulo, duracion_min: minutos, series, notas, ...(comentario ? { comentario } : {}) }).catch(() => {});
    }
    // Al coach después de subirla, como antes. Si mientras tanto tocó "Pedir comentario" en el resumen, no se repite.
    if (alCoach && pedidas() === antes) {
      // En el chat se ve lo que escribió la persona (o una línea); la IA recibe la sesión completa.
      mandarAlCoach({ texto: textoNotas || `Terminé ${titulo || dia.foco}.`, paraIA: texto, modo: 'nota', tipo: 'sesion', sesionId: id });
    }
  };
  // Terminar, como en Hevy: antes de guardar, una pantalla con el título, las cifras, cómo te fue y lo que no se marcó.
  raiz.querySelectorAll('[data-terminar]').forEach(b => b.onclick = () => {
    const a = avance(dia), anterior = esAparte(dia) ? null : E.sesiones.find(s => s.fecha === f && esDelDia(s));
    const sinMarcar = a.total - a.hechas, cardioHecho = Boolean(registroCardio(cardioHoy(), E.cardioHecho?.[f]));
    if (!a.hechas && !cardioHecho) { avisar('Marca al menos una serie como hecha.'); return; }
    // Sin pausas y, si guardas mucho después de la última serie, hasta poco después de ella (nucleo/duracion-sesion.js).
    const minutos = anterior ? anterior.duracion_min : inicioDe(f) ? minutosDe(f) : null;
    const cuando = new Date(f + 'T12:00:00Z').toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
    let titulo = anterior?.titulo || dia.foco, comentario = anterior?.comentario || '', sensacion = (anterior && E.sensaciones?.[anterior.id]) || null;
    // Hora de inicio y duración, editables como en "Save Workout" de Hevy.
    const hhmm = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    const duracion = { hora: anterior?.hora || (inicioDe(f) ? hhmm(inicioDe(f)) : null), minutos };
    // Con el cardio de hoy sin marcar se pregunta ahí mismo: antes se guardaba la sesión sin él y sin decir nada.
    const errorAlGuardar = () => (duracion.minutos != null && errorDuracion(duracion.minutos)) || cardioSesion.leer().error || null;
    const cardioSesion = preguntaCardio({ texto: cardioHecho ? null : dia.cardio, marca: E.cardioHecho?.[f], sesiones: E.sesiones });
    abrirHoja({
      titulo: anterior ? 'Guardar de nuevo' : 'Guardar sesión', volver: b,
      contenido: `<div class="guardar-sesion">
        <label class="guardar-titulo"><span class="pequeno suave">Título</span><input type="text" id="guardar-titulo" maxlength="80" value="${esc(titulo)}"></label>
        <div class="guardar-cifras">
          <span><small>Volumen</small><strong class="num">${esc(volumenTexto(a.cifras.volumen))}</strong></span>
          <span><small>Series</small><strong class="num">${a.hechas}</strong></span>
        </div>
        ${sinMarcar > 0 ? `<p class="aviso ojo pequeno">${sinMarcar === 1 ? 'Queda 1 serie sin marcar' : `Quedan ${sinMarcar} series sin marcar`}. ${a.hechas === 0 ? 'Se guarda solo el cardio.' : a.hechas === 1 ? 'Se guarda la que marcaste.' : `Se guardan las ${a.hechas} que marcaste.`}</p>` : ''}
        ${cardioSesion.html}
        <p class="pequeno suave guardar-cuando">${icono('calendario', 'icono icono-chico')} ${esc(mayuscula(cuando))}</p>
        ${camposDuracionHtml(duracion)}
        <div class="guardar-sensacion"><span class="pequeno suave">¿Cómo se sintió?</span><div class="segmentos" role="radiogroup" aria-label="¿Cómo se sintió?">${SENSACIONES.map(([v, t]) => `<button type="button" role="radio" data-sensacion="${v}" aria-checked="${v === sensacion}">${t}</button>`).join('')}</div></div>
        <label class="guardar-nota"><span class="pequeno suave">¿Cómo te fue?</span><textarea id="guardar-comentario" rows="3" maxlength="500" placeholder="Deja una nota de la sesión">${esc(comentario)}</textarea></label>
      </div>`,
      opciones: [
        { valor: 'guardar', icono: icono('visto'), clase: 'confirmar', nombre: anterior ? 'Guardar de nuevo' : 'Guardar sesión' },
        { valor: 'volver', icono: icono('flecha'), nombre: 'Volver a la sesión' },
        ...(anterior ? [] : [{ valor: 'descartar', icono: icono('basurero'), clase: 'quitar', nombre: 'Descartar sesión', peligro: true }]),
      ],
      // Con algo mal escrito la hoja queda abierta: antes se cerraba sin guardar y se perdían el título y la nota.
      sigue: v => v === 'guardar' && Boolean(errorAlGuardar()),
      alElegir: v => {
        if (v === 'guardar') {
          if (errorAlGuardar()) return avisar(errorAlGuardar(), 'ojo');
          const { marca } = cardioSesion.leer();
          if (marca) (E.cardioHecho ||= {})[f] = marca;
          terminarSesion({ titulo: titulo.trim() || dia.foco, comentario: comentario.trim(), sensacion, minutos: duracion.minutos, horaInicio: duracion.hora });
        }
        else if (v === 'descartar') descartarSesion({ volver: b, alDescartar: () => ir('entrenar') });
      },
    });
    enlazarCamposDuracion(duracion);
    cardioSesion.enlazar();
    $('guardar-titulo')?.addEventListener('input', ev => { titulo = ev.target.value; });
    $('guardar-comentario')?.addEventListener('input', ev => { comentario = ev.target.value; });
    document.querySelectorAll('#hoja [data-sensacion]').forEach(x => x.onclick = () => {
      sensacion = sensacion === x.dataset.sensacion ? null : x.dataset.sensacion;
      document.querySelectorAll('#hoja [data-sensacion]').forEach(y => y.setAttribute('aria-checked', String(y.dataset.sensacion === sensacion)));
    });
  });
}

/** Descartar la sesión en curso, como en Hevy: borra lo anotado hoy (series, notas, pasos) después de confirmar.
 *  Las sesiones ya guardadas y las importadas de Hevy no se tocan. */
export function descartarSesion({ volver = null, alDescartar } = {}) {
  const f = fechaSesionActiva(E, hoy()), dia = E.plan && sesionDe(E.plan, f), foco = esAparte(dia) && dia.planificado ? nombreAlVolver(dia) : null;
  abrirHoja({
    titulo: '¿Descartar la sesión?', volver,
    nota: `Se borra lo que anotaste hoy en esta sesión: series, notas y pasos. No se puede deshacer.${foco ? ` ${foco} vuelve como estaba.` : ''}`,
    opciones: [{ valor: 'si', icono: icono('basurero'), clase: 'quitar', nombre: 'Sí, descartar', peligro: true }, { valor: 'no', icono: icono('flecha'), nombre: 'No, seguir entrenando' }],
    alElegir: v => {
      if (v !== 'si') return;
      if (foco || esAparte(dia)) return volverAlDia(f, alDescartar);
      for (const k of ['inicioSesion', 'pausas', 'registro', 'filas', 'aproxPuestas', 'notas', 'pasos', 'pasosClaves', 'pasosSaltados', 'pasosMedidas', 'cardioHecho', 'retirados']) if (E[k]?.[f]) delete E[k][f];
      detenerDescanso();
      pasosAbierta = null;
      guardar();
      actualizarPantalla();
      avisar('Sesión descartada.');
      alDescartar?.();
    },
  });
}

/** Cierra la sesión libre (o la rutina) sin guardarla: vuelve lo que tocaba, con lo que ya tenía anotado, y no queda rastro
 *  (nucleo/dia-aparte.js). */
export function volverAlDia(f = fechaSesionActiva(E, hoy()), alVolver = null) {
  const antes = E.plan && sesionDe(E.plan, f), foco = antes?.planificado && nombreAlVolver(antes);
  cerrarAparte(E, f);
  detenerDescanso();
  pasosAbierta = null;
  guardar();
  actualizarPantalla();
  avisar(foco ? `Hoy sigue ${foco}.` : 'Sesión descartada.');
  alVolver?.();
}
/** La sesión que Entrenar traía marcada antes de abrir la aparte: puede no ser la del plan (nucleo/sesion-elegida.js), y es a
 *  la que se vuelve. */
let marcadaHoy = null; // {fecha, foco}
export const recordarMarcada = (fecha, foco) => { marcadaHoy = foco ? { fecha, foco } : null; };
const nombreAlVolver = dia => (marcadaHoy?.fecha === dia.fecha ? marcadaHoy.foco : dia.planificado.foco);
/** "Volver a Pierna B": con una sesión aparte abierta y nada anotado en ella, un toque basta. */
export const focoParaVolver = dia => (esAparte(dia) && dia.planificado?.ejercicios?.length && !anotadoAparte(E, dia) ? nombreAlVolver(dia) : null);
export const volverHtml = dia => {
  const foco = focoParaVolver(dia);
  return foco ? `<button type="button" class="boton hoy-mi-semana" data-volver-al-dia>${icono('flecha', 'icono flecha-atras')}<span>Volver a ${esc(foco)}</span></button>` : '';
};

/** Lo que hay que saber de hoy para la pestaña Entrenar (app/entrenar.js). */
export function estadoHoy() {
  const f = fechaSesionActiva(E, hoy());
  const plan = E.plan, dia = plan ? sesionDe(plan, f) : null;
  const reg = estadoDelPlan(plan, E.sesiones, { hoy: f, marcas: E.marcasPlan || {} });
  const hechaEnHevy = Boolean(dia) && !dia.libre && dia.foco !== 'Sesión libre' && reg.hoy.de === f && Boolean(reg.porDia.get(f)?.sesion?.origen);
  return { f, dia, reg, hechaEnHevy, proxima: plan?.dias.find(d => d.fecha > f), enCurso: enCurso(f), guardada: guardadaHoy(f),
    avance: dia ? avance(dia) : null, inicio: inicioDe(f), registradoHtml: dia || reg.hoy.sesiones.length ? registradoHoyHtml(reg, dia, f, plan?.dias.find(d => d.fecha > f)) : '',
    avisoSinRegistro: avisoSinRegistro(f) };
}
/** Empieza la sesión de hoy desde Entrenar (parte el tiempo y pide la pantalla encendida). */
/** Deshacer la Sesión libre recién empezada (app/sesion-libre-ui.js): queda hasta la primera serie marcada o el próximo
 *  cambio del plan, sin reloj que lo apure (lineamientos L7 y L15). */
function deshacerHtml(dia, f, guardada) {
  const texto = !guardada && dia.libre ? ultimoCambioDeHoy() : null;
  if (!texto || dia.ejercicios.some(e => (E.registro[f]?.[e.ejercicio_id] || []).some(x => x?.hecho))) return '';
  return `<p class="hoy-entrenar-cambio sesion-deshacer pequeno" role="status">${esc(texto)} <button type="button" class="enlace" id="sesion-deshacer">Deshacer</button></p>`;
}
export function empezarHoy() {
  const f = fechaSesionActiva(E, hoy());
  if (empezarSesion(f)) guardar();
  actualizarPantalla();
}
/** El peso que la sesión de hoy muestra en gris para un ejercicio, en kg. Lo usa la pantalla antes de empezar. */
export const pesoDeHoy = (e, dia) => cargaPlanDe(e, dia, dia.fecha);
/** Si lo levantado en esa sesión se compara con el peso de hoy: mismo lugar y misma máquina (app/antes-de-entrenar.js). */
export const comparableHoy = (sesion, e, dia) => comparables(seriesAnotadas([sesion]), e.ejercicio_id, dia).some(s => s.ejercicio_id === e.ejercicio_id);
export { transcurrido, enPausa };

/** Vuelve a dibujar Hoy sin mover la pantalla ni perder el campo o el botón donde estaba el foco. */
function vistaHoyMantener(ir) {
  repintarConservando(() => vistaHoy(ir));
}
