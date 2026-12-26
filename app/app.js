import { ritmoHoy } from './ritmo.js';
import { recuperarCuentaPrincipal } from './recuperar-cuenta.js';
// App Entreno. Funciona sin cuenta (todo en este navegador) y con cuenta (Supabase). Usa el mismo núcleo
// que el servidor: nucleo/*.js.
//
//   node herramientas/servir.mjs  →  http://127.0.0.1:5173/app/
import { sincronizarDatosTelefono, limpiarProgresionSesion } from './datos-nube.js';
import { revisarSesionEnCuenta, alReponerSesion } from './sesion-nube.js';
import { hevyAlAbrir } from './hevy-auto.js';
import { conPropios, idsPropios } from '../nucleo/propios.js';
import { planAlSincronizar } from '../nucleo/plan-al-sincronizar.js';
import { reservaEnEscala } from '../nucleo/esfuerzo.js';
import { baseParaGuardar, conservarPlanLocal, MENSAJE_CONFLICTO } from '../nucleo/base-plan.js';
import { C, E, guardar, R, esc, $, hoy, indice, mostrarMensaje, empezarDeNuevo, entrarEjemplo, salirEjemplo, modoEjemplo, errorGuardado, errorRetornoCuenta, activarCuenta, perfilDePrueba, recuperarCopia, claveSesionCuenta, marcarCuentaRecuperada, ordenarCopias, EXTRAS, asegurarExtras, usaExtras, subirRespuestas } from './comun.js';
import { anotarEnCuenta, hayBorrador, huellaRespuestas, firmaAlPreferir, respuestasSubidas, unirConCuenta, juntarAlSubir, adoptarUnidas } from '../nucleo/respuestas-cuenta.js';
import { motivoCuenta, porGuardar, resultadoCuenta } from '../nucleo/estado-cuenta.js';
import { conEstado } from './estado-cuenta.js';
import { prepararSesion, unirSesiones } from '../nucleo/sincronizacion.js';
import { historialDeEjemplo } from '../nucleo/historial-ejemplo.js';
import { derivar } from '../nucleo/derivar.js';
import { generarPlan } from '../nucleo/motor-plan.js';
import { textoCambioReparto } from '../nucleo/division.js';
import { abrirHoja } from './hoja.js';
import { conDiasQueQuedan } from '../nucleo/bloque-siguiente.js';
import { rehacerPlan } from '../nucleo/rehacer-plan.js';
import { textoPausa } from '../nucleo/pausas.js';
import { textoCambioFirmes } from '../nucleo/sesion-opcional.js';
import { vistaHoy, irAlEjercicioEnCurso, reponerDescansoGuardado } from './hoy.js';
import { vistaEntrenar } from './entrenar.js';
import { vistaRutina } from './rutinas.js';
import { pintarMiniSesion } from './mini-sesion.js';
import { observarCuerpos } from './cuerpo.js';
import { elegirSeccionProgreso } from './progreso-hevy.js';
import { vistaFicha } from './ficha.js';
import { vistaDiaPasado } from './dia-pasado.js';
import { vistaSemana } from './semana.js';
import { vistaCoach, revisarSemanaSiToca, marcarNovedadCoach, proponerDescargaSiToca, proponerSemanaAMediasSiToca, proponerPausaSiToca, proponerTiempoSiToca } from './coach-ui.js';
import { vistaProgreso } from './progreso.js';
import { vistaMiPlan, configurarMiPlan } from './mi-plan.js';
import { borradorCiclo, aplicarBorrador } from '../nucleo/ciclo-siguiente.js';
import { vistaMas } from './mas.js';
import { cerrarPanelMas } from './mas-paneles.js';
import { vistaEntrenador } from './entrenador.js';
import { vistaBanco } from './banco.js';
import { vistaCheckin } from './checkin.js';
import { historialReciente, fechasEntrenadas, macroActual, bloqueElegido } from './temporada.js';
import { vistaRapido, vistaPerfil, vistaSeccion, firmaRespuestas } from './cuestionario.js';
import { vistaPlan } from './plan.js';
import { vistaResumen } from './resumen.js';
import { vistaBienvenida, vistaEleccion, eleccionPendiente } from './inicio.js';
import { progresoNivel } from '../nucleo/nivel.js';
import { programarAvisos } from './avisos.js';
import { actualizarPantalla, sesionEnCurso } from './pantalla.js';
import { dejarPendiente, subirPendientes } from './cola.js';
import { completarCierres } from './cierre-sesion.js';
import { anotarSinc, pintarCampana, configurarCampana, pedirSincronizar } from './campana.js';
import * as nube from './nube.js';
// Cada guardado de respuestas se junta con lo que tiene la cuenta (app/nube.js): lo que llegó de allá queda también aquí,
// para que el plan que se arme en este teléfono lo use (24 de diciembre de 2026).
nube.alSubirRespuestas({
  campos: usuario => (nube.usuarioId() === usuario ? E.respuestasCampos : null),
  adoptar: (unidas, enviadas, usuario) => {
    if (nube.usuarioId() !== usuario) return;
    const nuevas = adoptarUnidas(R(), enviadas, unidas);
    if (nuevas !== R()) { E.respuestas = nuevas; guardar(); }
  },
});
import { sinCuenta, abrirEntrar } from './cuenta-ui.js';
import { abrirCiclo } from './ciclo-ui.js';
import { icono } from './iconos.js';
import { CONFIG } from './config.js';
import { sinSenalHtml } from './estados-visuales.js';
import { entrarVista, entrarPose, dibujarGraficos, instalarDespliegue, instalarTitulo, actualizarTitulo } from './movimiento.js';
import './principios.js';
import './sin-deshacer-escritura.js';
import { instalarAtras, accionAtras, esVuelta, recordarPantalla, alturaDe, volviendoConGesto } from './atras.js';
import { alOcultar, cambiarPlan, avisar as avisarAhora, fechaCorta, mostrarSemana } from './comun.js';
import { estadoMesociclo } from '../nucleo/mesociclo.js';
import { fechaSesionActiva } from '../nucleo/sesion-activa.js';
import { dejadasSinUsar, devolverReemplazados } from '../nucleo/dia-aparte.js';
import { pantallaGuardada, retornoGuardado } from '../nucleo/retorno-app.js';
import { actualizarChatConfirmado, configurarAceptar } from './propuesta-chat.js';
import { instalarActualizacion, guardarImagenesDelPlan, revisarEspacio } from './actualizacion.js';
import { anotarApertura } from './medicion.js';

// ── Plan y cuenta ───────────────────────────────────────────────────────────
/** Sin lugar elegido se supone un gimnasio completo, y la pantalla del plan lo dice. */
function conLugarSupuesto(r) {
  if (!r.lugares?.length) {
    const x = C.secciones.flatMap(s => s.preguntas).find(q => q.id === 'lugares').presets[0];
    r.lugares = [{ nombre: x.nombre, tipo: x.tipo, equipamiento: [...x.equipamiento], principal: true, preset: x.id, supuesto: true }];
  }
  r.lugares = r.lugares.map((l, i) => ({ ...l, principal: i === 0 }));
  return r;
}

/** Los días que casi nunca puede con que se armó el plan vigente (E.firmaPlan guarda esas respuestas), o null si no se
 *  sabe. Así Rehacer sin señal solo quita lo que cae en un día recién marcado, como el servidor (regla 11). */
function noPuedoDelPlan() {
  try { const r = E.firmaPlan ? JSON.parse(E.firmaPlan) : null; return r && typeof r === 'object' && !Array.isArray(r) ? r.dias_no_puedo || [] : null; }
  catch { return null; }
}

/**
 * Qué haría Rehacer con estas respuestas (nucleo/rehacer-plan.js), sin tocar nada. Sirve para mostrar el antes y el
 * después del reparto y para avisar si la temporada vuelve a empezar, y después para aplicarlo con lo mismo.
 */
function rehacerPropuesto(r = null, noPuedoAntes = noPuedoDelPlan(), seguirSemana = false) {
  const anterior = E.plan?.dias?.length && !E.plan.libre && !E.plan.bloqueado ? E.plan : null;
  if (!r) {
    r = structuredClone(R());
    if (borradorCiclo(r)) r = aplicarBorrador(r, hoy());
    conLugarSupuesto(r);
  }
  return rehacerPlan({ anterior, macro: anterior ? macroActual() : null, respuestas: r, derivados: derivar(r, C, hoy()), indice, hoy: hoy(), ritmo: ritmoHoy(), historial: historialReciente(), yaEntreno: fechasEntrenadas().includes(hoy()), noPuedoAntes, entrenadas: fechasEntrenadas(), seguirSemana });
}

/**
 * Arma (o rehace) el plan con las respuestas y muestra la pantalla "Tu plan". Si el reparto de la semana cambiaría,
 * primero lo muestra y pide el sí (11 de diciembre de 2026, regla 10): con un no, el plan y el perfil quedan como estaban.
 * Rehacer no reinicia la temporada (13 de diciembre de 2026): con un bloque que todavía no parte hace lo mismo que
 * "Elegirlo de nuevo", y en su última semana arma el bloque siguiente. Si cambiaron los días por semana, sigue la semana y
 * reparte de nuevo; si cambió el objetivo, es un bloque nuevo, con la opción de seguir la semana; al volver de una pausa,
 * primero se aplica su regla (nucleo/pausas.js). Si igual tiene que volver al bloque 1, lo dice antes y pide el sí.
 */
async function armarPlan({ mensaje = null, repartoVisto = false, reinicioVisto = false, objetivoVisto = false, pausaVista = false, seguirSemana = false, alAvanzar = async () => {}, alTerminar = null } = {}) {
  const noPuedoAntes = noPuedoDelPlan();
  if (!repartoVisto || !reinicioVisto || !objetivoVisto || !pausaVista) {
    const visto = { mensaje, repartoVisto, reinicioVisto, objetivoVisto, pausaVista, seguirSemana, alAvanzar, alTerminar };
    let previa = null;
    try { previa = rehacerPropuesto(null, noPuedoAntes, seguirSemana); } catch { previa = null; }
    // Otro objetivo: un bloque nuevo, o seguir la semana con las sesiones del objetivo nuevo.
    if (!objetivoVisto && previa?.objetivo) return abrirHoja({
      titulo: 'Cambiaste tu objetivo', nota: 'Un objetivo nuevo parte mejor con un bloque nuevo, desde la semana 1. También puedes seguir en la semana en que vas.',
      opciones: [{ valor: 'nuevo', icono: icono('visto'), clase: 'confirmar', nombre: 'Empezar un bloque nuevo' },
        ...(previa.objetivo.puedeSeguir ? [{ valor: 'seguir', icono: icono('calendario'), nombre: 'Seguir en mi semana', detalle: 'Desde el lunes cambian las sesiones; el bloque y sus fechas quedan' }] : [])],
      alElegir: x => { armarPlan({ ...visto, objetivoVisto: true, seguirSemana: x === 'seguir' }); },
    });
    // Al volver de una pausa: qué pasa con la semana y con los pesos, antes de rehacer.
    if (!pausaVista && previa?.pausa) return abrirHoja({
      titulo: 'Volviste después de una pausa', nota: textoPausa(previa.pausa),
      opciones: [{ valor: 'si', icono: icono('visto'), clase: 'confirmar', nombre: 'Rehacer así' }],
      alElegir: x => { if (x === 'si') armarPlan({ ...visto, pausaVista: true }); },
    });
    // Qué sesiones quedan opcionales también se muestra antes, junto con el reparto o solo (nucleo/sesion-opcional.js).
    const t = repartoVisto ? null : textoCambioReparto(previa?.cambio), f = repartoVisto ? null : textoCambioFirmes(E.plan, previa?.plan);
    if (t) return abrirHoja({
      titulo: t.titulo, nota: t.porque,
      contenido: `<p class="pequeno">${esc(t.antes)}</p><p class="pequeno"><strong>${esc(t.despues)}</strong></p>${f ? `<p class="pequeno">${esc(`${f.titulo}. ${f.porque}`)}</p>` : ''}`,
      opciones: [{ valor: 'si', icono: icono('visto'), clase: 'confirmar', nombre: t.si }],
      alElegir: x => { if (x === 'si') armarPlan({ ...visto, repartoVisto: true }); },
    });
    if (f) return abrirHoja({
      titulo: f.titulo, nota: f.porque,
      opciones: [{ valor: 'si', icono: icono('visto'), clase: 'confirmar', nombre: 'Sí, rehacer así' }],
      alElegir: x => { if (x === 'si') armarPlan({ ...visto, repartoVisto: true }); },
    });
    if (!reinicioVisto && previa?.reinicia) return abrirHoja({
      titulo: 'Tu temporada vuelve a empezar', nota: TEXTO_REINICIO,
      opciones: [{ valor: 'si', icono: icono('visto'), clase: 'confirmar', nombre: 'Rehacer igual' }],
      alElegir: x => { if (x === 'si') armarPlan({ ...visto, repartoVisto: true, reinicioVisto: true }); },
    });
  }
  // Desde aquí se arma de verdad: el botón que lo pidió se vuelve una barra con el paso en curso (app/boton-avance.js).
  // Cada paso espera a que se pinte, antes del trabajo pesado que sigue.
  await alAvanzar(1);
  const estado = E, usuario = nube.usuarioId();
  // El plan se arma con lo que tiene la cuenta junto a lo de aquí: un pedido anotado en la cuenta (otro teléfono, el coach)
  // no se pierde por armar el plan en este teléfono con sus respuestas de antes (24 de diciembre de 2026).
  if (nube.conectado()) {
    try {
      const cuenta = await nube.cargarRespuestas();
      if (E !== estado || nube.usuarioId() !== usuario) return;
      const junto = juntarAlSubir(E.respuestasCampos, R(), cuenta);
      if (junto !== R()) { E.respuestas = junto; guardar(); }
    } catch { /* sin señal se arma con lo de aquí, y el guardado lo junta después */ }
  }
  // El plan de antes queda en Cambios del plan: la hoja de Rehacer dice que se puede deshacer, y antes no se podía
  // (11 de diciembre de 2026). También es el plan anterior que el motor toma en cuenta para el reparto de la semana.
  const anterior = E.plan?.dias?.length && !E.plan.libre && !E.plan.bloqueado ? structuredClone(E.plan) : null;
  if (anterior) E.cambiosPlan = [{ cuando: new Date().toISOString(), mensaje: 'Antes de rehacer el plan', plan: anterior }, ...(E.cambiosPlan || [])].slice(0, 3);
  // Un plan nuevo es un ciclo nuevo: lo elegido en Mi plan para el siguiente ciclo pasa al perfil (nucleo/ciclo-siguiente.js).
  if (borradorCiclo(R())) E.respuestas = aplicarBorrador(R(), hoy());
  const r = R();
  conLugarSupuesto(r);
  // El nivel sube con lo entrenado: se aplica al rehacer el plan.
  const nv = progresoNivel({ respuestas: r, fechas: fechasEntrenadas(), hoy: hoy() });
  if (nv.sube) { r.nivel_ganado = nv.alcanzado; mensaje = `Subiste a nivel ${nv.alcanzado}. ${mensaje || ''}`.trim(); }
  // Con un plan vigente, Rehacer sigue en la temporada (nucleo/rehacer-plan.js): el mismo bloque si todavía no parte,
  // desde el lunes a mitad de bloque (quedan el bloque, su fase y sus fechas) o el bloque siguiente en la última semana.
  await alAvanzar(2);
  const p = anterior ? rehacerPropuesto(r, noPuedoAntes, seguirSemana) : null;
  if (p && p.camino !== 'nuevo') {
    // cambiarPlan guarda su propia copia del plan de antes: no dos.
    E.cambiosPlan = (E.cambiosPlan || []).slice(1);
    E.firmaPlan = firmaRespuestas(); E.paso = 0;
    // La cuenta valida el plan con las respuestas que tiene: van primero, como en el camino del servidor.
    if (nube.conectado()) {
      await subirRespuestas(nube); // sin señal quedan marcadas y suben antes que el plan al sincronizar
      if (E !== estado || nube.usuarioId() !== usuario) return;
    }
    const fin = p.plan.dias.map(d => d.fecha).sort().at(-1);
    const texto = p.camino === 'mitad' ? `Plan rehecho desde el ${fechaCorta(p.lunes)}: sigues en el bloque ${p.bloque.n}, con su fase y sus fechas${p.reparte ? ', y tus sesiones repartidas en los días nuevos' : ''}.`
      : p.sinSesiones ? `Bloque ${p.sig.n} rehecho: como todavía no entrenabas en él, parte en la semana 1 el ${fechaCorta(p.plan.inicio)}.`
      : p.sig ? `Bloque ${p.sig.n} ${p.camino === 'elegir' ? 'rehecho' : 'armado'}: ${p.sig.nombre.toLowerCase()}. Parte el ${fechaCorta(p.plan.inicio)} y llega hasta el ${fechaCorta(fin)}.`
        : `Plan rehecho: parte el ${fechaCorta(p.plan.inicio)} y llega hasta el ${fechaCorta(fin)}.`;
    if (p.camino !== 'mitad') mostrarSemana(1);
    await alAvanzar(3);
    // Si hoy ya anotaste series, tu sesión de hoy se junta con la nueva y no se esconde nada (como al sincronizar).
    p.plan = planAlSincronizar(p.plan, E).plan;
    await alAvanzar(4);
    const aviso = await cambiarPlan(p.plan, `${mensaje ? `${mensaje} ` : ''}${texto}`, nube);
    if (aviso) avisarAhora(aviso);
    if (p.camino !== 'mitad' && E === estado && E.plan === p.plan) bloqueElegido();
    await alAvanzar('listo');
    // Tu semana (57) se queda en Plan y ofrece Deshacer; las demás entradas muestran «Tu plan».
    if (alTerminar) return alTerminar(texto);
    return ir('plan', { nuevo: true });
  }
  E.semana = 1; E.mensaje = mensaje; E.paso = 0;
  E.firmaPlan = firmaRespuestas();
  if (nube.conectado()) {
    try {
      const enviadas = structuredClone(r);
      await nube.guardarCuestionario(enviadas);
      if (E !== estado || nube.usuarioId() !== usuario) return;
      respuestasSubidas(E, enviadas);
      const res = await nube.generarPlan();
      if (E !== estado || nube.usuarioId() !== usuario) return;
      await alAvanzar(3);
      const plan = await nube.cargarPlan();
      if (E !== estado || nube.usuarioId() !== usuario) return;
      await alAvanzar(4);
      // Como al sincronizar: si hoy ya anotaste series, tu sesión de hoy se junta con la del plan nuevo y no se esconde
      // nada (nucleo/plan-al-sincronizar.js; antes el plan de la cuenta entraba tal cual, auditoría 14 de diciembre de 2026).
      const junto = plan ? planAlSincronizar(conPropios(plan, E.plan), E) : null;
      if (junto) { E.plan = junto.plan; E.retirados = junto.retirados; E.planBase = plan.id; } else E.plan = plan;
      bloqueElegido(); // recién lo armó: Entrenar no le pide elegirlo de nuevo
      E.mensaje = [mensaje, ...(res.notas || [])].filter(Boolean).join(' ') || null;
      guardar();
      await alAvanzar('listo');
      if (alTerminar) return alTerminar(E.mensaje || 'Plan rehecho con tu semana nueva.');
      return ir('plan', { nuevo: true });
    } catch (e) {
      if (E !== estado || nube.usuarioId() !== usuario) return;
      if (e.status === 409) { E.plan = { bloqueado: true, mensaje: e.datos?.mensaje }; guardar(); return ir('hoy'); }
      E.mensaje = `El servidor no respondió (${e.message}); armé el plan en este teléfono.`;
    }
  }
  // Parte con los pesos ya anotados y conserva lo que queda del plan actual hasta el lunes (semana 0). Solo sale lo que
  // cae en un día recién marcado (noPuedoAntes), como en el servidor: antes, sin señal, se quitaban las sesiones de los
  // días que casi nunca puede aunque la persona los entrenara (regla 11).
  const derivados = derivar(r, C, hoy());
  await alAvanzar(2);
  const nuevo = generarPlan({ derivados, respuestas: r, indice, hoy: hoy(), ritmo: ritmoHoy(), historial: historialReciente(), previo: anterior });
  if (nuevo.bloqueado) E.plan = nuevo;
  else {
    await alAvanzar(3);
    const junto = planAlSincronizar(conDiasQueQuedan(E.plan, nuevo, hoy(), { respuestas: r, derivados, indice, ...(noPuedoAntes ? { noPuedoAntes } : {}) }), E);
    E.plan = junto.plan; E.retirados = junto.retirados;
    bloqueElegido();
  }
  guardar();
  await alAvanzar(4);
  if (!E.plan.bloqueado) await alAvanzar('listo');
  if (alTerminar && !E.plan.bloqueado) return alTerminar('Plan rehecho con tu semana nueva.');
  ir(E.plan.bloqueado ? 'hoy' : 'plan', { nuevo: true });
}

/**
 * Cómo quedaría el plan con estos cambios a las respuestas, sin guardar nada (Tu semana, 57): el mismo camino que
 * Rehacer, con lo elegido para el siguiente ciclo y el lugar supuesto, como armarPlan.
 */
function previaSemana(cambios) {
  const r = structuredClone(R());
  const base = borradorCiclo(r) ? aplicarBorrador(r, hoy()) : r;
  conLugarSupuesto(base);
  return rehacerPropuesto({ ...base, ...cambios }, noPuedoDelPlan(), false);
}

const TEXTO_REINICIO = 'Con lo que cambiaste, las semanas que quedan de este bloque ya no calzan con el plan nuevo. Si sigues, el plan nuevo parte el lunes como bloque 1 de una temporada nueva y se pierde la fase en que ibas.';

/** Devuelve lo que tocaba en los días con una sesión libre que se dejó sin usar. Es solo de este teléfono: en la cuenta
 *  nunca dejó de estar. */
function cerrarDejadas() {
  if (!E.plan?.dias?.length) return;
  const vuelven = dejadasSinUsar(E, hoy());
  if (!vuelven.length) return;
  const deHoy = vuelven.find(x => x.fecha === hoy())?.foco;
  if (deHoy) E.mensaje = `Cerré la sesión que dejaste sin anotar nada. Hoy sigue ${deHoy}.`;
  guardar();
}
/** Un día que una versión anterior reemplazó por una sesión libre que no se usó: vuelve desde Cambios del plan, y sube a la
 *  cuenta. Con la cuenta ya al día, para no pisar un arreglo hecho allá. */
async function devolverDiasReemplazados() {
  const r = devolverReemplazados(E, hoy());
  if (!r) return;
  const nombres = r.dias.map(d => `${d.foco} del ${fechaCorta(d.fecha)}`);
  const aviso = await cambiarPlan(r.plan, `Recuperé ${nombres.join(' y ')}: una sesión libre sin usar la había reemplazado.`, nube);
  if (aviso) avisarAhora(aviso);
}

let quedoPorSenal = false; // volvió la señal a media sesión y falta ponerse al día (alDiaPorSenal, abajo)
/** Al entrar: si la cuenta ya tiene plan, se usa ese; si no, se sube lo de este teléfono. */
async function sincronizarAlEntrar({ forzar = false } = {}) {
  activarCuenta(nube.usuarioId());
  marcarCuentaRecuperada();
  const estadoInicial = E, usuarioInicial = nube.usuarioId();
  const recuperada = await recuperarCopia();
  if (nube.usuarioId() !== usuarioInicial || !recuperada && E !== estadoInicial) throw new Error('La cuenta cambió durante la sincronización.');
  await recuperarCuentaPrincipal();
  const estado = E, usuario = nube.usuarioId();
  let respuestasAlEntrar = JSON.stringify(E.respuestas);
  let planAlEntrar = JSON.stringify(E.plan);
  const preferenciasAlEntrar = JSON.stringify({ unidad: R().unidad, asistente: E.asistente });
  const comprobar = () => { if (E !== estado || nube.usuarioId() !== usuario) throw new Error('La cuenta cambió durante la sincronización.'); };
  const consultar = async fn => {
    comprobar(); const resultado = await fn(); comprobar(); return resultado;
  };
  const avisos = [];
  const avisar = (parte, e) => {
    comprobar();
    avisos.push({ parte, mensaje: e.datos?.errores?.map(x => x.mensaje).join(' ') || e.message });
  };
  let planIntentado = false, planGuardado = false, conflictoPlan = false;
  if (E.chatPorTraer) {
    if (!await consultar(() => actualizarChatConfirmado())) throw new Error('La cuenta cambió al recuperar los cambios del chat.');
    respuestasAlEntrar = JSON.stringify(E.respuestas); planAlEntrar = JSON.stringify(E.plan);
  }
  if (E.preferenciasPendientes) {
    const enviadas = structuredClone(E.preferenciasPendientes), firma = JSON.stringify(enviadas);
    await consultar(() => nube.guardarPreferencias(enviadas));
    E.firmaPreferenciasCuenta = firma;
    if (JSON.stringify(E.preferenciasPendientes) === firma) delete E.preferenciasPendientes;
    guardar(); // cualquier preferencia nueva conserva su pendiente hasta que se confirme su propia subida
  }
  // Las preferencias de la persona van antes de leer las de la cuenta: si no, las viejas de allá las borraban.
  // Si otro teléfono contestó algo mientras tanto, se juntan las dos: aquí solo manda lo que cambió aquí.
  const enviarRespuestas = async () => {
    const antes = R(), junto = E.respuestasCampos ? unirConCuenta(E, await consultar(() => nube.cargarRespuestas())) : antes;
    if (junto !== antes && E.respuestas === antes) {
      E.respuestas = junto;
      if (E.firmaPlan) E.firmaPlan = firmaAlPreferir(E.firmaPlan, antes, junto);
      respuestasAlEntrar = JSON.stringify(junto); guardar();
    }
    const enviadas = structuredClone(R());
    await consultar(() => nube.guardarCuestionario(enviadas));
    respuestasSubidas(E, enviadas);
  };
  if (E.respuestasPendientes) {
    try { await enviarRespuestas(); guardar(); }
    catch (e) { avisar('Tus preferencias', e); }
  }
  if (E.planPendiente) {
    const enviado = structuredClone(E.planPendiente), firma = JSON.stringify(enviado);
    planIntentado = true;
    try {
      await enviarRespuestas();
      const r = await consultar(() => nube.guardarPlan(enviado, baseParaGuardar(E)));
      if (JSON.stringify(E.plan) === firma) { E.plan = { ...E.plan, id: r.id }; planAlEntrar = JSON.stringify(E.plan); }
      if (JSON.stringify(E.planPendiente) === firma) delete E.planPendiente;
      E.planBase = r.id;
      // El plan que se había cambiado en el teléfono (y quizás rechazado) ya está en la cuenta: la campanita lo dice.
      planGuardado = true; delete E.planRechazado;
      guardar();
    } catch (e) {
      // El plan cambió en la cuenta mientras este teléfono tenía un cambio sin subir: manda el de la cuenta, y lo de
      // este teléfono queda en Cambios del plan para recuperarlo con un toque (nucleo/base-plan.js).
      if (e.status === 409 && e.datos?.conflicto && JSON.stringify(E.planPendiente) === firma) {
        conservarPlanLocal(E);
        planAlEntrar = JSON.stringify(E.plan); // así la lectura de abajo toma el plan de la cuenta
        conflictoPlan = true;
        guardar();
      } else avisar('Plan', e);
    }
  }
  const [respuestas, plan] = await consultar(() => Promise.all([nube.cargarRespuestas(), nube.cargarPlan()]));
  if (respuestas) {
    if (!E.planPendiente && !hayBorrador(E) && JSON.stringify(E.respuestas) === respuestasAlEntrar) {
      const antes = E.respuestas;
      E.respuestas = { ...respuestas, escala_esfuerzo: R().escala_esfuerzo ?? respuestas.escala_esfuerzo, mancuernas: R().mancuernas ?? respuestas.mancuernas };
      if (E.firmaPlan) E.firmaPlan = firmaAlPreferir(E.firmaPlan, antes, E.respuestas);
      anotarEnCuenta(E, respuestas);
    } else if (!E.respuestasPendientes && huellaRespuestas(respuestas) === huellaRespuestas(E.respuestas)) anotarEnCuenta(E, respuestas);
    else {
      // Con algo distinto aquí (un borrador, o un cambio durante la sincronización) igual llega lo que se anotó en la cuenta
      // y este teléfono no cambió: antes se quedaba sin eso hasta que la persona dejara de tener borrador, y al rehacer el
      // plan lo subía borrado (24 de diciembre de 2026).
      const junto = juntarAlSubir(E.respuestasCampos, E.respuestas, respuestas);
      if (junto !== E.respuestas) { E.respuestas = junto; guardar(); }
    }
  }
  if (plan) {
    // Lo que tiene la persona se guarda: en cada día con datos suyos se juntan su sesión y la de la cuenta (se suman los
    // ejercicios que faltan y quedan los suyos con datos, con lo que anotó; nucleo/plan-al-sincronizar.js). Antes
    // Sincronizar ponía el plan de la cuenta tal cual y lo anotado de la sesión dejaba de verse (9 de diciembre de 2026).
    if (!E.planPendiente && JSON.stringify(E.plan) === planAlEntrar) {
      const r = planAlSincronizar(conPropios(plan, E.plan), E);
      E.plan = r.plan; E.retirados = r.retirados; E.planBase = plan.id;
    }
    if (conflictoPlan) { E.mensaje = MENSAJE_CONFLICTO; avisos.push({ parte: 'Plan', mensaje: MENSAJE_CONFLICTO }); }
  }
  else if (!planIntentado && !E.planPendiente && R().objetivo_principal && E.plan?.dias?.length && !E.plan.bloqueado && !E.plan.id && !E.plan.libre) {
    // Perfil local copiado a una cuenta vacía: se sube su plan tal cual (el servidor lo valida), sin armar otro.
    const enviado = structuredClone(E.plan), firma = JSON.stringify(enviado);
    try {
      await enviarRespuestas();
      const r = await consultar(() => nube.guardarPlan(enviado));
      if (JSON.stringify(E.plan) === firma) E.plan.id = r.id;
    }
    catch (e) {
      comprobar();
      if (JSON.stringify(E.plan) === firma) E.planPendiente = enviado;
      avisar('Plan', e);
    }
  }
  else if (!E.planPendiente && R().objetivo_principal && !E.plan?.libre) await consultar(() => armarPlan()); // quien entrena sin plan lo arma cuando quiera
  let p = await consultar(() => nube.cargarPreferencias());
  if (!p.preferencias_actualizadas) { p = { unidad: R().unidad || 'kg', asistente: E.asistente || 'entrenadora' }; await consultar(() => nube.guardarPreferencias(p)); }
  if (JSON.stringify({ unidad: R().unidad, asistente: E.asistente }) === preferenciasAlEntrar) { R().unidad = p.unidad; E.asistente = p.asistente || 'entrenadora'; }
  E.firmaPreferenciasCuenta = JSON.stringify({ unidad: p.unidad, asistente: p.asistente || 'entrenadora' });
  const locales = structuredClone({ suplementos: E.suplementos, tomas: E.tomas, consentimientos: E.consentimientos });
  const firmaLocales = JSON.stringify(locales);
  try {
    const recibidos = await consultar(() => nube.subirLocal(locales));
    if (JSON.stringify({ suplementos: E.suplementos, tomas: E.tomas, consentimientos: E.consentimientos }) === firmaLocales) E.suplementos = recibidos;
    else avisar('Suplementos y permisos', new Error('Hay cambios nuevos pendientes de enviar.'));
  } catch (e) { avisar('Suplementos y permisos', e); }
  // Sesiones e indicaciones anotadas sin cuenta: a la cola, que las sube con su id (sin duplicar).
  for (const s of E.sesiones.filter(x => !x.enCuenta && x.origen !== 'ejemplo')) {
    Object.assign(s, prepararSesion(s));
    const { id, enCuenta, ...datos } = s;
    if (!(E.pendientes || []).some(x => x.tipo === 'sesion' && x.clave === id)) dejarPendiente('sesion', id, datos);
  }
  for (const i of E.indicaciones.filter(x => !x.enCuenta)) { i.id ||= crypto.randomUUID(); if (!(E.pendientes || []).some(x => x.tipo === 'indicacion' && x.clave === i.id)) dejarPendiente('indicacion', i.id, i); }
  for (const [fecha, b] of Object.entries(E.bienestar)) if (!b.enCuenta) {
    const datos = Object.fromEntries(nube.CAMPOS_BIENESTAR.filter(k => b[k] !== undefined).map(k => [k, b[k]]));
    if (!(E.pendientes || []).some(x => x.tipo === 'bienestar' && x.clave === fecha)) dejarPendiente('bienestar', fecha, datos);
  }
  try { for (const i of await consultar(() => nube.cargarIndicaciones())) if (!E.indicaciones.some(x => x.id === i.id)) E.indicaciones.push(i); }
  catch (e) { avisar('Indicaciones', e); }
  guardar();
  await consultar(() => subirPendientes({ forzar }));
  // Ejercicios propios, medidas, notas fijas y fechas del ciclo (antes solo en el teléfono).
  try { await consultar(() => sincronizarDatosTelefono()); } catch (e) { avisar('Datos del teléfono', e); }
  // Sesiones y bienestar a la vez. De las sesiones, solo lo que cambió desde la vez anterior (todo con "Sincronizar
  // ahora", forzar, o la primera vez en este teléfono); las que ya están en el teléfono se conservan (unirSesiones).
  const marca = !forzar && E.sincSesiones?.usuario === usuario ? E.sincSesiones.hasta : null;
  const [cambiadas, bienestarCuenta] = await consultar(() => Promise.all([nube.cargarSesionesCambiadas(marca), nube.cargarBienestar()]));
  // Lo del banco ampliado vuelve sin id y lo recupera por su nombre: en un teléfono que todavía no lo usaba, el banco no
  // estaba cargado y esas series quedaban fuera del historial del ejercicio.
  if (cambiadas.sesiones.some(s => s.series?.some(x => !x.ejercicio_id))) { await asegurarExtras().catch(() => {}); comprobar(); }
  E.sesiones = unirSesiones(E.sesiones, idsPropios(cambiadas.sesiones, [...(E.ejerciciosPropios || []), ...EXTRAS]), E.pendientes || []);
  limpiarProgresionSesion(E.sesiones);
  if (cambiadas.hasta) E.sincSesiones = { usuario, hasta: cambiadas.hasta };
  E.bienestar = { ...bienestarCuenta, ...Object.fromEntries(Object.entries(E.bienestar).filter(([, b]) => !b.enCuenta)) };
  // La sesión que quedó empezada en otro teléfono (app/sesion-nube.js), si aquí no hay otra. Va después de traer las
  // sesiones: una que allá ya se guardó no revive.
  try { if (await consultar(() => revisarSesionEnCuenta())) E.mensaje = SESION_REPUESTA; }
  catch { comprobar(); /* sin señal: se mira antes de la primera subida */ }
  const pendientes = E.pendientes?.length || 0;
  const { completa, mensaje } = resultadoCuenta({ falta: porGuardar(E), avisos, planGuardado, sesiones: E.sesiones.length });
  // Va a la campanita, no a un aviso flotante (el de una versión anterior que haya quedado guardado se descarta).
  if (E.mensaje === E.sincronizacionCuenta?.mensaje) E.mensaje = null;
  // Con el plan ya guardado, el rechazo anterior del plan deja de marcar el punto aunque falte otra cosa.
  E.sincronizacionCuenta = { completa, pendientes, avisos, mensaje, cuando: new Date().toISOString() };
  anotarSinc(mensaje, completa ? { resuelve: true } : { problema: true, ...(planGuardado ? { resuelve: 'plan' } : {}) });
  comprobar();
  if (completa) marcarCuentaRecuperada(usuario);
  guardar();
  // Todo subido y bajado: en el teléfono queda una sola copia completa, la de la cuenta (18 de diciembre de 2026).
  if (completa) ordenarCopias().catch(() => {});
  return E.sincronizacionCuenta;
}

function vistaBloqueada() {
  $('app').innerHTML = `<h1>Antes de armar tu plan</h1><div class="aviso alerta">${esc(E.plan.mensaje)}</div>
    <div class="fila-botones"><button type="button" class="boton primario" id="autorizado">${esc(C.reglas.alerta_medica[0].confirmacion)}</button><button type="button" class="boton" id="volver">Revisar respuestas</button></div>`;
  $('autorizado').onclick = () => { R().autorizacion_medica = true; armarPlan(); };
  $('volver').onclick = () => { E.seccionPerfil = 'salud'; ir('seccion'); };
}

function vistaInicio() {
  vistaBienvenida(ir, { abrirEjemplo: () => { if (nube.conectado()) { E.mensaje = 'Sal de tu cuenta antes de abrir el ejemplo local.'; mostrarMensaje(); return; } entrarEjemplo(); E.respuestas = structuredClone(EJEMPLO); E.sesiones = historialDeEjemplo(hoy(), indice); armarPlan(); } });
  mostrarMensaje();
}

function vistaConError(reintentar) {
  $('app').innerHTML = `<section class="tarjeta" role="alert"><h1>No pude abrir esta pantalla</h1><p>Lo que anotaste sigue guardado.</p><button type="button" class="boton primario" id="reintentar-vista">Reintentar</button></section>`;
  $('reintentar-vista').onclick = reintentar;
}

// ── Navegación ──────────────────────────────────────────────────────────────
const VISTAS_CON_PLAN = ['hoy', 'entrenar', 'rutina', 'semana', 'progreso', 'checkin', 'plan', 'resumen', 'eleccion', 'miplan'];
// Cuatro pestañas, que son lugares (lineamiento L16; menú 39 a 41 elegido el 18 de diciembre de 2026): Hoy (la sesión de
// hoy y tu semana), Plan (el plan, Mis rutinas, el próximo bloque y sus ajustes), Progreso y Coach. Perfil y los ajustes
// de la app van en el botón redondo de arriba a la derecha. En la sesión, sin pestañas, el Coach queda en un botón flotante.
const PESTANA = { eleccion: 'entrenar', hoy: 'entrenar', resumen: 'entrenar', rutina: 'miplan', semana: 'miplan', banco: 'miplan', checkin: 'entrenar', plan: 'miplan', perfil: 'mas', seccion: 'mas', pasado: 'progreso', datos: 'mas', entrenador: 'mas', };
/** De dónde se abrió una ficha o un resumen. La ficha abierta desde un resumen cuenta como el resumen. */
const origenDe = extra => (extra?.desde === 'resumen' ? extra.vuelta?.desde : extra?.desde);
/** La pestaña que se marca. El resumen al terminar la sesión no trae origen: es de Entrenar (antes no se marcaba ninguna). */
function pestanaDe(vista, extra, { dePerfil = false, seccionDesde = null } = {}) {
  const base = ['ejercicio', 'resumen'].includes(vista) ? origenDe(extra) || 'entrenar' : vista;
  return base === 'seccion' && seccionDesde === 'miplan' ? 'miplan' : PESTANA[base] || base;
}
/** Si Progreso se abrió desde Perfil. Se conserva al ir a una ficha, un resumen o un día pasado y volver. */
function sigueDePerfil(antes, vista, extra) {
  if (vista === 'progreso') return extra?.desde ? extra.desde === 'perfil' : antes;
  return antes && (vista === 'pasado' || (['ejercicio', 'resumen'].includes(vista) && origenDe(extra) === 'progreso'));
}
let progresoDePerfil = false;
let antesDeFicha = null, finEntrada = null, extraActual = null, primeraVista = true, retornoInicial = null;
let planConImagenes, sexoConImagenes;
function ir(vista, extra) {
  if (vista === 'hoy' && primeraVista && eleccionPendiente()) vista = 'eleccion';
  if (VISTAS_CON_PLAN.includes(vista) && (!E.plan)) vista = 'inicio';
  if (VISTAS_CON_PLAN.includes(vista) && E.plan?.bloqueado) { vistaBloqueada(); return; }
  if (vista === 'plan' && E.plan?.libre) vista = 'inicio'; // sin plan todavía: armarlo o seguir sin plan
  if (E.vista === 'eleccion' && vista !== 'eleccion') E.eleccionInicio = hoy(); // ya eligió (o se fue a otra pestaña)
  // Un plan guardado antes del tope de reserva (16 de noviembre de 2026) puede traer 5: se deja en la escala al abrirlo.
  if (E.plan !== planConImagenes && reservaEnEscala(E.plan)) guardar();
  // Plan nuevo, u otro sexo en el perfil (cambia la figura): sus dibujos, para verlos sin señal.
  if (E.plan !== planConImagenes || R()?.sexo !== sexoConImagenes) { planConImagenes = E.plan; sexoConImagenes = R()?.sexo; guardarImagenesDelPlan(); }
  // Una sesión libre abierta solo para mirar y dejada sin anotar nada: vuelve lo que tocaba (nucleo/dia-aparte.js).
  if (primeraVista || vista === 'entrenar') cerrarDejadas();
  const anterior = E.vista;
  // La sesión es una pantalla aparte: llegar a 'hoy' sin sesión en curso ni pedirla (al abrir la app, después de un
  // cambio del Coach) muestra Entrenar. Volver de una ficha o del banco sí vuelve a la sesión.
  if (vista === 'hoy' && !extra && !sesionEnCurso() && (primeraVista || !['ejercicio', 'banco', 'hoy'].includes(anterior))) vista = 'entrenar';
  document.body.classList.toggle('en-sesion', vista === 'hoy');
  // Al abrir una ficha se recuerda dónde estaba la persona; al volver, queda en el mismo ejercicio y a la misma altura.
  if (vista === 'ejercicio' && anterior !== 'ejercicio') antesDeFicha = { vista: anterior, y: scrollY, id: extra?.id };
  const volviendo = anterior === 'ejercicio' && antesDeFicha?.vista === vista ? antesDeFicha : null;
  if (vista !== 'ejercicio') antesDeFicha = null;
  progresoDePerfil = sigueDePerfil(progresoDePerfil, vista, extra);
  if (vista === 'progreso' && progresoDePerfil) extra = { ...extra, desde: 'perfil' };
  // Un mensaje que se manda al abrir el Coach se manda una vez: repintar o volver a abrir la app no lo repite.
  extraActual = vista === 'coach' && (typeof extra === 'string' || extra?.plan) ? null : extra;
  E.vista = vista; guardar();
  $('nav').hidden = !E.plan || E.plan.bloqueado;
  if ($('ir-perfil')) $('ir-perfil').hidden = $('nav').hidden;
  const pestana = pestanaDe(vista, extra, { dePerfil: progresoDePerfil, seccionDesde: E.seccionDesde });
  document.querySelectorAll('#nav [data-ir]').forEach(b => b.setAttribute('aria-current', String(b.dataset.ir === pestana)));
  $('ir-perfil')?.setAttribute('aria-current', String(pestana === 'mas'));
  if (E.plan && !E.plan.bloqueado) { proponerDescargaSiToca(); proponerPausaSiToca(); proponerSemanaAMediasSiToca(); proponerTiempoSiToca(); }
  marcarNovedadCoach();
  pintarModo();
  pintarCampana();
  // "Mis datos" (el respaldo) está en Perfil, Ajustes: la ruta datos lleva ahí.
  const vistas = {
    inicio: vistaInicio, eleccion: () => vistaEleccion(ir), cuestionario: () => vistaRapido(ir, armarPlan), perfil: () => vistaPerfil(ir, armarPlan), seccion: () => vistaSeccion(ir),
    plan: () => vistaPlan(ir, { armarPlan, nuevo: extra?.nuevo }), hoy: () => vistaHoy(ir, extra), entrenar: () => vistaEntrenar(ir, { armarPlan }), rutina: () => vistaRutina(ir), ejercicio: () => vistaFicha(ir, extra || {}), semana: () => vistaSemana(ir),
    banco: () => vistaBanco(ir, extra || {}), coach: () => vistaCoach(ir, extra), checkin: () => vistaCheckin(ir, extra), resumen: () => vistaResumen(ir, extra || {}), progreso: () => vistaProgreso(ir, extra || {}), miplan: () => vistaMiPlan(ir, extra), pasado: () => vistaDiaPasado(ir, extra || {}), datos: () => ir('mas', { panel: 'respaldo' }), entrenador: () => vistaEntrenador(ir, extra || {}), mas: () => vistaMas(ir, { armarPlan, sincronizarAlEntrar: o => conEstado(() => sincronizarAlEntrar(o)), panel: extra?.panel }),
  };
  // Al volver atrás, la pantalla queda a la altura donde se dejó (la misma que se vio debajo al deslizar).
  const vuelta = vista !== anterior && (esVuelta(anterior, vista) || volviendoConGesto());
  if (vista !== anterior) recordarPantalla(anterior, $('app'));
  if (quedoPorSenal && !sesionEnCurso()) setTimeout(alDiaPorSenal, 1500);
  // Si una pantalla falla, se dice: antes el menú marcaba la pestaña nueva y se seguía viendo la anterior (7 dic 2026).
  try { (vistas[vista] || vistaInicio)(); }
  catch (error) { console.error(error); vistaConError(() => ir(vista, extra)); }
  mostrarMensaje(); // los avisos se muestran una vez, flotando sobre el menú
  window.scrollTo(0, vuelta ? alturaDe(vista) || 0 : 0);
  // Al llegar a Hoy (o al abrir la app ahí) con la sesión empezada, la pantalla queda en el ejercicio que sigue.
  if (vista === 'hoy' && (vista !== anterior || primeraVista) && !volviendo && !extra?.ej && !retornoInicial) requestAnimationFrame(irAlEjercicioEnCurso);
  if (retornoInicial?.vista === vista) {
    const y = retornoInicial.y; retornoInicial = null;
    // El chat siempre abre en lo último: con el teclado abierto la posición guardada es 0, el primer mensaje.
    if (vista !== 'coach') requestAnimationFrame(() => scrollTo(0, y));
  }
  primeraVista = false;
  if (volviendo) requestAnimationFrame(() => {
    scrollTo(0, volviendo.y);
    const id = CSS.escape(volviendo.id || '');
    document.querySelector(`[data-ficha="${id}"], [data-banco-ver="${id}"], [data-recom-ver="${id}"]`)?.focus({ preventScroll: true });
  });
  // Solo al cambiar de pantalla: repintar la misma (por ejemplo, al anotar una serie) no se anima.
  // Si se volvió con el gesto, la pantalla ya se vio entrar mientras se deslizaba.
  if (vista !== anterior && !volviendoConGesto()) {
    entrarVista($('app'), esVuelta(anterior, vista));
    $('app').classList.add('entrando'); // las poses de la pantalla nueva entran una vez (estilos.css)
    clearTimeout(finEntrada); finEntrada = setTimeout(() => $('app').classList.remove('entrando'), 500);
  }
  if (vista !== anterior) dibujarGraficos(vuelta ? null : $('app')); // al volver, los gráficos ya están dibujados
  requestAnimationFrame(actualizarTitulo); // la barra del título chico, según la pantalla y su altura
  pintarMiniSesion(E.vista, ir); // fuera de la sesión, la barra de la sesión en curso sobre el menú
  programarAvisos(); // recordatorios de hoy con lo último (sesión hecha, suplemento tomado)
  actualizarPantalla(); // con una sesión en curso, la pantalla no se apaga sola
}
// Tocar una pestaña abre su portada (en Progreso, sin la subpantalla que quedó abierta), como Hevy.
// Con una sesión en curso, tocar Entrenar vuelve a ella.
$('ir-perfil')?.addEventListener('click', () => { cerrarPanelMas(); ir('mas'); });
$('nav').addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (!b) return; if (b.dataset.ir === 'progreso') elegirSeccionProgreso(null); if (b.dataset.ir === 'mas') cerrarPanelMas(); if (b.dataset.ir === 'entrenar' && sesionEnCurso()) return ir('hoy', { sesion: true }); ir(b.dataset.ir); });

/** La barra del bloque (Francisco, 5 de diciembre de 2026): semana, qué toca y un tramo por semana; el de hoy se llena
 *  día a día y la descarga va rayada. null si no hay bloque en curso. */
function mesocicloHtml() {
  const s = estadoMesociclo(E.plan, hoy());
  if (!s) return null;
  const tramos = Array.from({ length: s.semanas }, (_, i) => {
    const n = i + 1, clases = [n < s.semana ? 'hecha' : n === s.semana ? 'ahora' : '', n === s.semanaDescarga ? 'desc' : ''].filter(Boolean).join(' ');
    return `<i${clases ? ` class="${clases}"` : ''}${n === s.semana ? ` style="--p:${(s.progreso * 100).toFixed(0)}%"` : ''}></i>`;
  }).join('');
  const texto = `Semana ${s.semana} de ${s.semanas} · ${s.titulo}`;
  return `<span class="meso-fila"><b class="meso-titulo${s.fase === 'descarga' ? ' es-desc' : ''}">${esc(texto)}</b>${s.detalle ? `<span class="meso-detalle">${esc(s.detalle)}</span>` : ''}</span>
    <span class="meso-tramos" role="progressbar" aria-label="${esc(`${texto}${s.detalle ? `, ${s.detalle}` : ''}`)}" aria-valuemin="1" aria-valuemax="${s.semanas}" aria-valuenow="${s.semana}">${tramos}</span>`;
}

/**
 * Encabezado: sin señal (lo anotado se guarda igual), el ejemplo, el botón para entrar si no hay cuenta abierta, o la
 * barra del bloque; sin bloque, el correo. Entrar va antes que la barra: el 5 de diciembre de 2026 la barra tapó el
 * "Sin cuenta" de antes y una persona de la beta, fuera de su cuenta, no encontraba cómo volver a entrar.
 */
function pintarModo() {
  const m = $('modo');
  // En la bienvenida no: ahí está la tarjeta "Ya tengo cuenta" y la píldora la repetía (prueba de usuario nuevo, 6 dic).
  // Durante la sesión tampoco: ocupaba la parte de arriba, junto a Terminar.
  const enSesion = E.vista === 'hoy' || (['banco', 'ejercicio'].includes(E.vista) && sesionEnCurso());
  const entrar = !modoEjemplo && navigator.onLine && sinCuenta() && E.vista !== 'inicio' && !enSesion;
  m.classList.toggle('entrar', entrar);
  m.removeAttribute('aria-haspopup');
  if (entrar) {
    const html = `${icono('persona')}<span>Entrar a tu cuenta</span>`;
    if (m.dataset.html !== html) { m.innerHTML = html; m.dataset.html = html; }
    m.classList.remove('meso', 'sin-senal');
    m.onclick = () => abrirEntrar(ir);
    m.setAttribute('role', 'button'); m.tabIndex = 0; m.hidden = false;
    m.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); m.click(); } };
    return;
  }
  const meso = !modoEjemplo && navigator.onLine ? mesocicloHtml() : null;
  m.classList.toggle('meso', Boolean(meso));
  if (meso) {
    if (m.dataset.html !== meso) { m.innerHTML = meso; m.dataset.html = meso; }
    // Se toca y abre la hoja del ciclo (app/ciclo-ui.js).
    m.onclick = () => abrirCiclo(m, ir);
    m.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); m.click(); } };
    m.setAttribute('role', 'button'); m.setAttribute('aria-haspopup', 'dialog'); m.tabIndex = 0; m.hidden = false; m.classList.remove('sin-senal');
    return;
  }
  const texto = modoEjemplo ? `${navigator.onLine ? '' : 'Sin señal · '}Ejemplo ficticio · Volver a mis datos` : !navigator.onLine ? 'Sin señal · se guarda igual' : nube.conectado() ? (R().demo_privada ? 'Demo privada · Perfil ficticio' : nube.correo() || 'Cuenta') : nube.hay() ? 'Sin cuenta' : '';
  const aviso = perfilDePrueba && !modoEjemplo ? `${perfilDePrueba.nombre}${texto ? ' · ' + texto : ''}` : texto;
  const html = !navigator.onLine ? sinSenalHtml(aviso) : esc(aviso);
  if (m.dataset.html !== html) { m.innerHTML = html; m.dataset.html = html; } // sin parpadeo al cambiar de pantalla
  m.onclick = modoEjemplo ? () => { salirEjemplo(); ir(E.plan ? 'hoy' : 'inicio'); } : null;
  m.setAttribute('role', modoEjemplo ? 'button' : 'status');
  m.tabIndex = modoEjemplo ? 0 : -1;
  m.onkeydown = e => { if (modoEjemplo && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); m.click(); } };
  m.hidden = !aviso || (enSesion && texto === 'Sin cuenta');
  m.classList.toggle('sin-senal', !navigator.onLine);
}
addEventListener('online', pintarModo);
addEventListener('offline', () => { pintarModo(); entrarPose($('modo').querySelector('.modo-personaje')); });

// Respuestas de ejemplo: una persona inventada, intermedia, con molestia de codo y prioridad en glúteo.
const EJEMPLO = {
  apodo: 'Ejemplo', fecha_nacimiento: '1995-05-05', sexo: 'femenino', objetivo_principal: 'recomposicion', prioridad_recomposicion: 'grasa',
  musculos_prioridad: ['gluteo'], tiempo_entrenando: '6_24m', constancia: '3_4',
  tecnica: { sentadilla: 'mas_o_menos', bisagra: 'mas_o_menos', press_horizontal: 'domino', remo: 'domino', press_vertical: 'mas_o_menos', dominada: 'no' },
  estilo_prescripcion: 'exacto', rotacion: 'algunos', dias_meta: 4, dias_firmes: 3, dias_no_puedo: [5], duracion_min: '60', estructura: 'fija',
  lugares: [{ nombre: 'Gimnasio', tipo: 'gimnasio_completo', principal: true, incremento_minimo_kg: 2.5, mancuerna_max_kg: 30,
    equipamiento: ['barra_rack', 'smith', 'banco', 'mancuernas', 'poleas', 'prensa', 'extension_cuadriceps', 'curl_femoral', 'hip_thrust_maquina', 'abductora', 'kickback_maquina', 'maquinas', 'jalon', 'bandas', 'escaladora'] }],
  consentimiento_salud: true, tamizaje: { corazon: false, dolor_pecho: false, mareo: false, cronica: false, medicamentos: false, osteoarticular: false, supervision: false },
  embarazo: 'no', lesiones: [{ region: 'codo', tipo: 'molestia', lado: 'izquierdo', intensidad: 2, activa: true }],
  favoritos: ['hip_thrust_barra', 'prensa'], sueno_horas: '6_7', turnos: false, estres: 3, llegas_cansado: 3,
  cardio_actual: ['escaladora'], cardio_para: 'condicion', registro: 'app', dia_checkin: 0, unidad: 'kg',
  terminos: true, privacidad: true, ia_transferencia: true,
};

// Versión de prueba en el celular: guarda la app para que abra sin señal en el gimnasio (app/actualizacion.js).
instalarActualizacion();
instalarDespliegue(); // lo que se despliega crece hasta su alto, también en el iPhone
instalarTitulo(); // el título grande de Mi plan, Progreso y Perfil se achica al bajar
revisarEspacio();

// Primero la copia de este perfil y su segunda copia. La red no participa en el primer dibujo.
activarCuenta(nube.usuarioGuardado({ claveSesion: claveSesionCuenta() }));
// Si el almacenamiento principal quedó atrás de la segunda copia del teléfono, se vuelve a lo último que se escribió.
const avisarRecuperado = async () => { if (await recuperarCopia()) anotarSinc('Recuperé lo último que anotaste desde la copia de seguridad de este teléfono.'); };
await avisarRecuperado();
// El banco ampliado: ya, si lo guardado usa alguno de sus ejercicios; si no, después de abrir.
if (usaExtras(E)) await asegurarExtras(); else setTimeout(asegurarExtras, 3000);
// La app restaura su propia posición después de dibujar, sin una segunda corrección del navegador.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
retornoInicial = retornoGuardado(E.pantallaGuardada, E, hoy());
// Sin plan y en Perfil (salió a buscar el código a su correo): vuelve a Cuenta, lista para ponerlo, no a un Perfil vacío.
if (!E.plan && (retornoInicial?.vista || E.vista) === 'mas') retornoInicial = { vista: 'mas', extra: { panel: 'cuenta' } };
// Con plan, la primera vez del día se elige entre la sesión planificada y una vacía (salvo a mitad del cuestionario).
ir(!retornoInicial && !['cuestionario', 'perfil', 'seccion'].includes(E.vista) && eleccionPendiente() ? 'eleccion'
  : retornoInicial?.vista || (['cuestionario', 'hoy', 'semana', 'coach', 'progreso', 'miplan', 'mas', 'checkin', 'plan', 'perfil', 'seccion'].includes(E.vista) && (E.plan || E.vista !== 'mas') ? E.vista : (E.plan ? 'hoy' : 'inicio')), retornoInicial?.extra);
reponerDescansoGuardado(); // el descanso entre series sigue por la hora aunque el teléfono haya cerrado la app
requestAnimationFrame(() => requestAnimationFrame(() => { $('app').dataset.cargaMs = String(Math.round(performance.now())); anotarApertura('dibujo'); }));
observarCuerpos(); // figuras del cuerpo (app/cuerpo.js): se dibujan solas al aparecer
// Atrás: deslizar desde el borde izquierdo o el botón atrás del teléfono (app/atras.js).
instalarAtras(() => accionAtras({ vista: E.vista, extra: extraActual, ir, conPlan: Boolean(E.plan) }));
// Con la clave de Hevy Pro, lo nuevo de Hevy entra solo; si llega algo, se redibuja la vista (sin mover la pantalla).
let repintadoPendiente = false;
function repintarSinMover() {
  if (document.querySelector('#hoja, #pantalla-pasos') || document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')) { repintadoPendiente = true; return; }
  repintadoPendiente = false;
  const y = scrollY; ir(E.vista, extraActual); scrollTo(0, y);
}
document.addEventListener('focusout', () => setTimeout(() => { if (repintadoPendiente) repintarSinMover(); }, 0));
// Abierta sin señal: la sesión de otro teléfono puede llegar después, antes de la primera subida (app/sesion-nube.js).
const SESION_REPUESTA = 'Seguimos con la sesión que empezaste en otro teléfono.';
alReponerSesion.add(() => { E.mensaje = SESION_REPUESTA; guardar(); repintarSinMover(); });
document.addEventListener('click', () => { if (repintadoPendiente) setTimeout(repintarSinMover, 250); });
// Al pasar al fondo o cerrar, la pantalla para volver entra en el único guardado de ese momento (comun.js: alOcultar).
const guardarPantalla = () => { E.pantallaGuardada = pantallaGuardada(E.vista, extraActual, scrollY, E.vista === 'hoy' ? fechaSesionActiva(E, hoy()) : hoy()); };
alOcultar(guardarPantalla);

// Lo que se ve en pantalla, sin lo que cambia en cada sincronización aunque no cambie nada visible.
const volatiles = new Set(['guardadoEn', 'avisosSinc', 'sincronizacionCuenta', 'sincSesiones', 'pantallaGuardada', 'firmaPreferenciasCuenta', 'respuestasPendientes', 'respuestasEnCuenta', 'respuestasCampos']);
const firmaVisible = () => JSON.stringify(E, (k, v) => (volatiles.has(k) ? undefined : v));
async function iniciarEnSegundoPlano() {
  const alIniciar = E, usuarioAlIniciar = nube.usuarioId();
  const firmaAntes = firmaVisible(), extraAntes = extraActual;
  let iniciado;
  try { iniciado = await nube.iniciar({ claveSesion: claveSesionCuenta(), vigente: () => E === alIniciar }); }
  catch (e) {
    if (E !== alIniciar || nube.usuarioId() !== usuarioAlIniciar) return;
    E.mensaje = errorRetornoCuenta || (e.code === 'acceso_retornado_fallido' ? e.message : 'No pude abrir tu cuenta. Pide otro acceso desde Perfil, Cuenta. Tus datos del teléfono se conservan.');
    E.errorAccesoCuenta = E.mensaje;
    E.vista = 'mas'; extraActual = { panel: 'cuenta' };
    guardar(); repintarSinMover(); return;
  }
  if (E !== alIniciar) return;
  // Recién ahora se sabe si hay una cuenta abierta: el encabezado se pinta de nuevo (el botón Entrar o la barra), y la
  // bienvenida también, para que muestre "Ya tengo cuenta" (sin esto, en el iPhone no aparecía).
  pintarModo();
  if (document.getElementById('vista-inicio')) repintarSinMover();
  // Si no se pudo verificar la cuenta sin señal, se conserva su copia local. No cambia a otro perfil.
  if (iniciado) { delete E.errorAccesoCuenta; activarCuenta(nube.usuarioId()); await avisarRecuperado(); }
  // Perfil se pintó antes de saber si había cuenta: sin esto seguía diciendo "Versión de prueba" a quien ya había entrado.
  if (document.getElementById('vista-mas') && nube.hay()) repintarSinMover();
  if (nube.conectado()) {
    const estado = E, usuario = nube.usuarioId(), vigente = () => E === estado && nube.usuarioId() === usuario;
    let resultado;
    try { resultado = await sincronizarAlEntrar(); }
    catch (e) { if (vigente()) anotarSinc(`No pude revisar tu cuenta al abrir: ${motivoCuenta(e)} Sigues con lo de este teléfono.`, { problema: navigator.onLine }); }
    if (!vigente()) return;
    anotarApertura('cuenta');
    // Con la cuenta al día: la revisión de la semana que terminó y las notas que quedaron sin enviar.
    if (resultado) await devolverDiasReemplazados().catch(e => console.warn('No pude devolver un día reemplazado', e));
    if (!vigente()) return;
    revisarSemanaSiToca();
    if (nube.entroPorEnlace()) {
      if (resultado?.completa) E.mensaje = `Entraste como ${nube.correo()}.`;
      E.vista = E.plan ? 'hoy' : 'mas';
      extraActual = E.plan ? null : { panel: 'cuenta' };
    }
  }
  // Solo se redibuja si la cuenta trajo algo distinto: así la pantalla no salta al abrir cuando todo estaba al día.
  if (extraActual !== extraAntes || firmaVisible() !== firmaAntes) repintarSinMover();
  // Lo que faltó de una sesión guardada (el comentario del coach, "Para la próxima") se completa solo (app/cierre-sesion.js).
  try { completarCierres(ir); } catch (e) { console.warn('No pude completar el cierre de la sesión', e); }
  guardarImagenesDelPlan();
  hevyAlAbrir(() => { if (['hoy', 'semana', 'progreso', 'miplan'].includes(E.vista)) repintarSinMover(); });
}
// Dejar que la copia llegue a la pantalla antes de cargar el cliente de cuentas o hacer consultas.
const ponerAlDia = () => conEstado(() => sincronizarAlEntrar({ forzar: true }));
configurarCampana({ sincronizar: ponerAlDia });
configurarAceptar({ sincronizar: ponerAlDia, alBloquear: motivo => pedirSincronizar(motivo, { yaIntentado: true }) });
configurarMiPlan({ armarPlan, previaSemana });
requestAnimationFrame(() => setTimeout(() => iniciarEnSegundoPlano().catch(e => console.warn('No pude iniciar la cuenta', e)).finally(() => { ultimaSinc = Date.now(); }), 0));
// Al volver a la app después de un rato se pone al día con la cuenta, como al abrir: otro dispositivo pudo guardar una
// sesión, cambiar el plan o seguir el chat, y una app instalada puede pasar días sin cerrarse (antes lo de otro
// dispositivo no aparecía hasta cerrarla y abrirla). No a media sesión: ahí manda este teléfono y lo anotado sube solo
// (app/sesion-nube.js). La pantalla se redibuja solo si llegó algo distinto, y nunca mientras se escribe o hay una hoja
// abierta (repintarSinMover).
const RATO_SINC_MS = 3 * 60000;
let ultimaSinc = 0, poniendoAlDia = false;
async function ponerAlDiaAlVolver({ yaMismo = false } = {}) {
  if (document.visibilityState !== 'visible' || poniendoAlDia || !ultimaSinc || !yaMismo && Date.now() - ultimaSinc < RATO_SINC_MS) return;
  if (!nube.conectado() || navigator.onLine === false || sesionEnCurso()) return;
  poniendoAlDia = true;
  const estado = E, usuario = nube.usuarioId(), firmaAntes = firmaVisible();
  try { await sincronizarAlEntrar(); }
  catch { /* sin señal o la cuenta cambió: sigue la copia del teléfono y se intenta en la próxima vuelta */ }
  finally { poniendoAlDia = false; ultimaSinc = Date.now(); }
  if (E !== estado || nube.usuarioId() !== usuario) return;
  if (firmaVisible() !== firmaAntes) repintarSinMover();
  try { completarCierres(ir); } catch (e) { console.warn('No pude completar el cierre de la sesión', e); }
}
document.addEventListener('visibilitychange', () => { ponerAlDiaAlVolver().catch(e => console.warn('No pude poner la app al día', e)); });
// Volvió la señal y quedaba algo que la cola de sesiones no sube (el plan, las preferencias, un cambio aceptado en el chat):
// se resuelve sin pedir nada. A media sesión manda este teléfono: queda anotado y se hace al cambiar de pantalla después
// de terminarla.
function alDiaPorSenal() {
  if (!porGuardar(E).length && !E.chatPorTraer) { quedoPorSenal = false; return; }
  quedoPorSenal = sesionEnCurso();
  if (!quedoPorSenal) ponerAlDiaAlVolver({ yaMismo: true }).catch(e => console.warn('No pude poner la app al día', e));
}
addEventListener('online', alDiaPorSenal);
