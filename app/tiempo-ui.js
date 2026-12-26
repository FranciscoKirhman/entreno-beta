// "Ajustar el tiempo": una rueda que se gira para elegir cuántos minutos hay hoy (como Down Dog), con la vista previa
// de cómo queda la sesión y el botón para confirmar. También "Tengo tiempo indefinido" y volver a la sesión del plan.
// Se puede abrir antes de empezar (minutos de la sesión completa) o a mitad. A mitad, la rueda muestra el tiempo total
// (lo que llevas más lo que queda), con un botón para verlo como tiempo restante: con lo que queda, la gente ponía su
// tiempo total y la sesión crecía de más (Francisco, 9 de noviembre de 2026). Lo hecho no se toca.
// El cálculo está en nucleo/tiempo-sesion.js; aquí solo la rueda, la hoja y el guardado.
import { E, hoy, esc, cambiarPlan, avisar, guardar, indice } from './comun.js';
import { sesionDe } from '../nucleo/agenda.js';
import { duracionSesion, minutosCardio } from '../nucleo/motor-plan.js';
import { ajustarTiempo, hechasDelDia, filasTrasAjuste, minutosRestantes, duracionReal, conMinutosCardio, RUEDA } from '../nucleo/tiempo-sesion.js';
import { factorRitmo, textoRitmo, accesoriosHoy, topeSeriesHoy } from './ritmo.js';
import { abrirHoja, cerrarHoja } from './hoja.js';
import { miniatura } from './imagenes.js';
import { icono } from './iconos.js';
import * as nube from './nube.js';
import { msActivos } from '../nucleo/duracion-sesion.js';
import { cardioHabitualHoy } from './cardio-ui.js';
import { estiramientoPendiente, conEstiramiento } from './estiramiento-hoy.js';

/** Minutos que lleva la sesión de hoy (sin las pausas), o 0 si no empezó. */
const llevaHoy = f => { const inicio = E.inicioSesion?.[f]; return inicio ? Math.max(0, Math.round(msActivos({ inicio, pausa: E.pausas?.[f] || null, ahora: Date.now() }) / 60000)) : 0; };

const GRADOS = 330; // la rueda deja un hueco arriba para que el mínimo y el máximo no se toquen
const R_ANILLO = 92, C = 120;
export const firmaDe = d => JSON.stringify({ ejercicios: d.ejercicios, cardio: d.cardio ?? null });
const redondear = n => Math.min(RUEDA.max, Math.max(RUEDA.min, Math.round(n / RUEDA.paso) * RUEDA.paso));
const nombre = id => indice.porId.get(id)?.nombre || id;

/** Si la sesión de hoy se puede ajustar: tiene pesas, o hoy se dejó en solo cardio (su base guardada sí las tiene). */
export const ajustableHoy = dia => Boolean(dia?.ejercicios?.length) || Boolean(E.tiempoHoy?.[dia?.fecha]?.firma === firmaDe(dia) && E.tiempoHoy[dia.fecha].base?.ejercicios?.length);
/** Hoy en solo cardio, elegido en Ajustar tiempo. */
export const soloCardioHoy = dia => !dia?.ejercicios?.length && Boolean(dia?.cardio) && ajustableHoy(dia);

/** La sesión del plan sin ajustar: la guardada al primer ajuste de hoy, mientras nadie haya cambiado el día de otra forma. */
function baseDe(f, dia) {
  const g = E.tiempoHoy?.[f];
  // El estiramiento de cierre cuenta en los minutos mientras falte (app/estiramiento-hoy.js); no se guarda en la base.
  const estiramiento = estiramientoPendiente(g && g.firma === firmaDe(dia) && g.base?.ejercicios?.length ? { ...dia, ejercicios: g.base.ejercicios } : dia, f);
  if (g && g.firma === firmaDe(dia)) return { ...g, base: { ...g.base, estiramiento } };
  return { base: { ejercicios: structuredClone(dia.ejercicios), cardio: dia.cardio ?? null, calentamiento: dia.calentamiento, estiramiento }, minutos: undefined };
}

const punto = grados => {
  const a = (grados - 90 + (360 - GRADOS) / 2) * Math.PI / 180;
  return [C + R_ANILLO * Math.cos(a), C + R_ANILLO * Math.sin(a)];
};
const gradosDe = v => ((v - RUEDA.min) / (RUEDA.max - RUEDA.min)) * GRADOS;
function arco(desde, hasta) {
  const [x1, y1] = punto(desde), [x2, y2] = punto(hasta);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${R_ANILLO} ${R_ANILLO} 0 ${hasta - desde > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function ruedaHtml(v, planMin, pregunta, cambio = '', extra = '', despues = '') {
  const [mx, my] = punto(gradosDe(redondear(planMin)));
  return `<div class="tiempo-rueda" data-sin-arrastre>
    <button type="button" class="boton-icono tiempo-menos" data-paso="-1" aria-label="Cinco minutos menos">−</button>
    <svg viewBox="0 0 240 240" class="rueda" aria-hidden="true">
      <path class="rueda-pista" d="${arco(0, GRADOS)}"/>
      <path class="rueda-valor" d="${arco(0, Math.max(0.01, gradosDe(v)))}"/>
      <circle class="rueda-plan" cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="4"/>
      <circle class="rueda-perilla" cx="${punto(gradosDe(v))[0].toFixed(1)}" cy="${punto(gradosDe(v))[1].toFixed(1)}" r="14"/>
    </svg>
    <div class="rueda-centro" role="slider" tabindex="0" aria-label="${esc(pregunta)}" aria-valuemin="${RUEDA.min}" aria-valuemax="${RUEDA.max}" aria-valuenow="${v}" aria-valuetext="${v} minutos">
      <strong class="num">${v}</strong><span>minutos</span>
    </div>
    <button type="button" class="boton-icono tiempo-mas" data-paso="1" aria-label="Cinco minutos más">+</button>
  </div>
  ${cambio}
  ${extra}
  <p class="tiempo-resumen pequeno" aria-live="polite"></p>
  ${despues}`;
}

// Cuánto cardio va dentro de la sesión: una barra de pesas y cardio que se arrastra con el dedo, minuto a minuto, y una
// casilla para escribir los minutos exactos. Las pesas se acomodan al resto del tiempo; "Sin cardio" y "Solo cardio"
// son de un toque (Francisco, 4 de diciembre de 2026: "si quiero poner exactamente 16 minutos... cero cardio... cero
// pesas... moviendo el dedo con una especie de slider").
const nombreCardio = texto => (texto || '').split(/\d| en intervalos|:/)[0].trim() || 'Cardio';
function cardioHtml(nombreC) {
  return `<div class="tiempo-cardio">
    <div class="tiempo-reparto-cab">
      <span class="tiempo-reparto-pesas-txt"><i class="punto pesas" aria-hidden="true"></i>Pesas <b class="num" data-reparto-pesas></b></span>
      <label class="tiempo-cardio-campo"><i class="punto cardio" aria-hidden="true"></i><span>${esc(nombreC)}</span>
        <input type="number" inputmode="numeric" min="0" step="1" class="num" data-cardio-input aria-label="Minutos de ${esc(nombreC.toLowerCase())}"><span>min</span></label>
    </div>
    <div class="tiempo-reparto" role="slider" tabindex="0" aria-label="Reparto del tiempo entre pesas y cardio" aria-valuemin="0" data-reparto>
      <span class="tiempo-reparto-pesas"></span><span class="tiempo-reparto-cardio"></span><span class="tiempo-reparto-asa" aria-hidden="true"></span>
    </div>
    <div class="tiempo-reparto-atajos">
      <button type="button" class="enlace" data-cardio-atajo="0">Sin cardio</button>
      <button type="button" class="enlace" data-cardio-atajo="todo">Solo cardio</button>
    </div>
  </div>`;
}

function listaHtml() {
  return `<details class="tiempo-ejercicios">
    <summary><span>Elegir ejercicios</span><span class="pequeno suave"><span class="num" data-tiempo-lista-cuenta></span> van hoy</span></summary>
    <p class="pequeno suave">Saca los que hoy no puedes (máquina ocupada) o vuelve a poner los que quieras. La app reparte el tiempo entre los que quedan.</p>
    <ul class="tiempo-ej-lista" data-tiempo-lista></ul>
  </details>`;
}

/** Qué cambia respecto de la sesión del plan, en pocas palabras. A mitad de la sesión cuenta solo lo que falta. */
function resumen(r, base, hechas, enCurso, delPlan = false, lleva = null) {
  const faltan = ejs => ejs.reduce((a, e) => a + Math.max(0, e.series - (enCurso ? hechas[e.ejercicio_id]?.trabajo || 0 : 0)), 0);
  const series = faltan(r.ejercicios), antes = faltan(base.ejercicios);
  const ejercicios = r.ejercicios.filter(e => !enCurso || e.series > (hechas[e.ejercicio_id]?.trabajo || 0)).length;
  const cardio = minutosCardio(r.cardio);
  // Solo cardio: no hace falta la lista de lo que sale, son todas las pesas.
  if (!r.ejercicios.length && cardio && !enCurso) return `Hoy solo cardio: ${nombreCardio(r.cardio).toLowerCase()} ${cardio} minutos, sin pesas. Unos ${r.minutos} minutos.`;
  const partes = [`${ejercicios} ejercicio${ejercicios === 1 ? '' : 's'}`, `${series} serie${series === 1 ? '' : 's'}${series !== antes ? ` (el plan trae ${antes})` : ''}`];
  if (r.cardio !== base.cardio) partes.push(cardio ? `cardio de ${cardio} min` : 'sin cardio');
  const fuera = r.quitados.length ? ` Hoy no ${r.quitados.length === 1 ? 'va' : 'van'}: ${r.quitados.map(nombre).join(', ')}.` : '';
  const juntas = r.superseries?.length ? ` En superserie: ${r.superseries.map(ids => ids.map(nombre).join(' con ')).join(', ')}.` : '';
  const suma = r.agregados?.length ? ` Suma, como opcional: ${r.agregados.map(nombre).join(', ')}.` : '';
  // Aunque se pidan tres horas, la sesión crece hasta lo razonable (series por músculo y por sesión).
  const tope = r.tope ? ' Más que esto no suma: hoy ya tiene lo que rinde, y más series serían cansancio para las próximas sesiones.' : '';
  const inicio = delPlan ? (enCurso ? 'Lo que falta del plan: ' : 'Así viene en el plan: ') : enCurso ? 'Te quedaría: ' : '';
  const minutos = enCurso && lleva != null ? `Unos ${r.minutos + lleva} minutos en total (llevas ${lleva})` : `Unos ${r.minutos} minutos${enCurso ? ' más' : ''}`;
  return `${inicio}${partes.join(' · ')}. ${minutos}.${fuera}${suma}${juntas}${tope}`;
}

/**
 * Guarda la sesión de hoy con el tiempo elegido. Elegir es decidir: un ajuste automático pendiente ya no corre, y con
 * "plan" tampoco se propone de nuevo hoy, aunque se haya elegido antes de empezar, y la nota del recorte se va.
 * @param o.minutos un número, null (sin límite) o 'plan'
 */
async function guardarTiempo({ f, r, minutos, base, mensaje, alCambiar }) {
  const nuevo = structuredClone(E.plan), d = sesionDe(nuevo, f);
  d.ejercicios = r.ejercicios; d.cardio = r.cardio;
  const aviso = await cambiarPlan(nuevo, mensaje, nube);
  if (E.plan !== nuevo) { if (aviso) avisar(aviso); return; }
  // Las filas de cada ejercicio siguen a sus series nuevas, sin borrar lo hecho ni lo escrito.
  for (const e of d.ejercicios) {
    const lista = E.registro?.[f]?.[e.ejercicio_id];
    if (!lista) continue;
    const t = filasTrasAjuste(lista, e.series);
    E.registro[f][e.ejercicio_id] = t.lista;
    if (E.filas?.[f]?.[e.ejercicio_id] != null) E.filas[f][e.ejercicio_id] = t.filas;
  }
  // Solo se guarda el día de hoy: la base de otros días ya no sirve.
  const { estiramiento: _, ...guardable } = base; // el estiramiento se recalcula cada vez (baseDe)
  E.tiempoHoy = minutos === 'plan' ? {} : { [f]: { base: guardable, firma: firmaDe(d), minutos } };
  const id = `tiempo:${f}`;
  if (E.vivaPend?.[f]?.tipo === 'tiempo') delete E.vivaPend[f];
  if (minutos === 'plan') {
    ((E.vivaNo ||= {})[f] ||= {})[id] = true;
    if (E.vivaHecho?.[f]) delete E.vivaHecho[f][id];
  }
  guardar();
  avisar(aviso || mensaje);
  alCambiar?.();
}

/** Vuelve a la sesión del plan sin abrir la rueda: el botón de la nota del recorte, en Hoy. */
export function volverAlPlan({ f = hoy(), alCambiar } = {}) {
  const dia = E.plan && sesionDe(E.plan, f);
  if (!dia) return null;
  const { base } = baseDe(f, dia);
  const r = { ejercicios: structuredClone(base.ejercicios), cardio: base.cardio };
  return guardarTiempo({ f, r, minutos: 'plan', base, mensaje: 'Sesión de hoy de vuelta como venía en el plan.', alCambiar });
}

/**
 * Abre la hoja con la rueda para la sesión de hoy.
 * @param o.alCambiar () => void después de guardar
 */
export function abrirTiempo({ volver = null, alCambiar, cambiar = null } = {}) {
  const f = hoy(), dia = E.plan && sesionDe(E.plan, f);
  if (!dia || !ajustableHoy(dia)) { avisar('Hoy no tienes una sesión con ejercicios para ajustar.'); return; }
  const { base, minutos: elegido } = baseDe(f, dia);
  // Sin cardio en el plan de hoy, la barra de pesas y cardio igual está, desde 0 minutos, con el cardio de siempre (o el
  // que se eligió hoy) (Francisco, 5 de diciembre de 2026: "no me sale en el tiempo ajuste de cardio y pesos").
  const baseC = base.cardio ? base : { ...base, cardio: dia.cardio || cardioHabitualHoy()?.texto || 'Caminata inclinada 20 minutos.' };
  const hechas = hechasDelDia(E.registro?.[f]);
  const marca = E.cardioHecho?.[f];
  const cardioHecho = Boolean(marca?.hecho);
  const enCurso = Object.values(hechas).some(h => h.empezado);
  // Los minutos van a tu ritmo (app/ritmo.js); con más tiempo entran accesorios, hasta el máximo razonable.
  const ritmo = factorRitmo();
  const opciones = { hechas, cardioHecho, ritmo, accesorios: accesoriosHoy({ ...dia, ejercicios: base.ejercicios }), porId: indice.porId, topeSeries: topeSeriesHoy(),
    descarga: dia.semana != null && dia.semana === E.plan?.semana_descarga };
  // A mitad de la sesión, los minutos de abajo (planMin, ahora, lo que calcula ajustarTiempo) son los que quedan; la
  // rueda muestra el total salvo que se elija ver el restante.
  const planMin = enCurso ? minutosRestantes(base, hechas, cardioHecho, ritmo) : duracionReal(base, ritmo) ?? duracionSesion(base) ?? 60;
  const diaT = conEstiramiento(dia, f);
  const ahora = enCurso ? minutosRestantes(diaT, hechas, cardioHecho, ritmo) : duracionReal(diaT, ritmo) ?? planMin;
  const lleva = enCurso ? llevaHoy(f) : 0;
  let modo = enCurso && E.tiempoModo === 'restante' ? 'restante' : 'total';
  const total = () => enCurso && modo === 'total';
  const mostrar = restantes => (total() ? restantes + lleva : restantes);
  const aRestantes = n => (total() ? Math.max(RUEDA.min, n - lleva) : n);
  const minimo = () => (total() ? redondear(lleva + RUEDA.min) : RUEDA.min);
  // Lo elegido se guarda como total (E.tiempoHoy, igual que el tiempo del perfil que usa la sesión viva).
  let v = Math.max(minimo(), redondear(elegido != null ? (total() ? elegido : elegido - lleva) : mostrar(ahora)));
  const ajustada = E.tiempoHoy?.[f]?.firma === firmaDe(dia);
  const preguntaDe = () => (!enCurso ? '¿Cuánto tiempo tienes hoy?' : total() ? '¿Cuánto dura tu sesión en total?' : '¿Cuánto tiempo te queda?');
  const pregunta = preguntaDe();
  const enTotal = () => (total() ? ' en total' : '');
  // La rueda va de 5 en 5: en la marca del plan, la sesión queda tal como viene (86 minutos no se recortan a 85).
  // Minutos de cardio elegidos en la hoja: null mientras no se toquen (el cardio se ajusta solo, como siempre). Si hoy
  // ya se eligió otro cardio, se parte de ese.
  const cardioPlan = base.cardio ? minutosCardio(base.cardio) : 0;
  const conCardio = cardioPlan !== null && minutosCardio(baseC.cardio) !== null && !cardioHecho;
  // Con cardio elegido en la barra se ajusta desde la sesión con cardio; sin él, desde la del plan.
  const desde = () => (cm || sin ? baseC : base);
  let cm = conCardio && ajustada && (dia.cardio ?? null) !== base.cardio ? minutosCardio(dia.cardio) ?? 0 : null;
  // Solo cardio: hoy se guardó sin pesas (o se elige en la barra). Lo más que puede durar el cardio es el tiempo elegido
  // menos el calentamiento y la transición (a mitad de la sesión, lo que queda).
  let sin = conCardio && ajustada && !dia.ejercicios.length;
  const conUno = conMinutosCardio(baseC.cardio, 1);
  const fijoSinPesas = enCurso ? minutosRestantes({ ejercicios: [], cardio: conUno, estiramiento: base.estiramiento }, hechas, false, ritmo) - 1
    : (duracionReal({ ejercicios: [], cardio: conUno, calentamiento: base.calentamiento, estiramiento: base.estiramiento }, ritmo) ?? 11) - 1;
  const maxCardio = n => Math.max(5, aRestantes(n) - fijoSinPesas);
  // Ejercicios que la persona eligió hacer (fijos) o sacó (fuera) en la lista de abajo: mandan sobre la sugerencia.
  const fijos = new Set(), fuera = new Set();
  const esPlan = n => n === redondear(mostrar(planMin)) && !sin && (cm == null || cm === cardioPlan) && !fijos.size && !fuera.size;
  // Los minutos de lo ajustado se cuentan igual que en Hoy (con el estiramiento que tendrá esa sesión): antes la hoja y el
  // aviso decían 35 y la pantalla 32 (auditoría, 26 de diciembre de 2026).
  const comoEnHoy = r => {
    const d = conEstiramiento({ ...dia, ejercicios: r.ejercicios, cardio: r.cardio }, f);
    return { ...r, minutos: (enCurso ? minutosRestantes(d, hechas, cardioHecho, ritmo) : duracionReal(d, ritmo)) ?? r.minutos };
  };
  const calcular = n => (esPlan(n) ? { ejercicios: structuredClone(base.ejercicios), cardio: base.cardio, minutos: planMin, quitados: [], agregados: [] }
    : comoEnHoy(ajustarTiempo(desde(), { minutos: aRestantes(n), ...opciones, cardioMin: sin ? maxCardio(n) : cm == null ? null : Math.min(cm, maxCardio(n)), sinPesas: sin, fijos: [...fijos], fuera: [...fuera] })));
  // Si la sesión no crece hasta lo pedido (el tope de lo razonable), el botón dice los minutos que de verdad tendrá.
  const textoBoton = n => { if (esPlan(n)) return `Dejar la sesión del plan (unos ${mostrar(planMin)} min${enTotal()})`; const r = calcular(n), m = mostrar(r.minutos); return r.tope && m < n - 5 ? `Ajustar: unos ${m} minutos${enTotal()}, lo razonable para hoy` : m === n ? `Ajustar a ${n} minutos${enTotal()}` : `Ajustar: unos ${m} minutos${enTotal()}`; };
  const textoCambio = () => (modo === 'total' ? `Llevas ${lleva} min · Ver tiempo restante` : 'Ver tiempo total');
  const cambio = enCurso ? `<button type="button" class="enlace tiempo-modo" data-tiempo-modo>${esc(textoCambio())}</button>` : '';

  abrirHoja({
    titulo: pregunta, volver,
    // La rueda y el resumen de abajo ya dicen cómo queda: el detalle del ritmo se abre con el "?" del título.
    notaOculta: true,
    nota: enCurso ? `Lo que ya hiciste se queda. Lo que falta del plan toma unos ${planMin} minutos${textoRitmo() ? `, ${textoRitmo()}` : ''}.`
      : `La sesión del plan toma unos ${planMin} minutos${textoRitmo() ? `, ${textoRitmo()}` : ''}. Con menos tiempo sale lo menos importante; con más, entran series y accesorios.`,
    contenido: ruedaHtml(v, mostrar(planMin), pregunta, cambio, conCardio ? cardioHtml(nombreCardio(baseC.cardio)) : '', listaHtml()),
    opciones: [
      { valor: 'aplicar', icono: icono('visto'), clase: 'confirmar', nombre: textoBoton(v) },
      { valor: 'indefinido', icono: icono('reloj'), nombre: 'Tengo tiempo indefinido' },
      ...(ajustada && !esPlan(v) ? [{ valor: 'plan', icono: icono('flecha'), nombre: `Volver a la sesión del plan (unos ${mostrar(planMin)} min${enTotal()})` }] : []),
    ],
    alElegir: valor => aplicar(valor === 'aplicar' ? (esPlan(v) ? 'plan' : v) : valor === 'indefinido' ? null : 'plan'),
  });

  const hoja = document.querySelector('#hoja .hoja');
  const svg = hoja.querySelector('.rueda'), centro = hoja.querySelector('.rueda-centro');
  const texto = hoja.querySelector('.tiempo-resumen'), boton = hoja.querySelector('[data-elegir="aplicar"]');
  const pintar = () => {
    hoja.querySelector('.rueda-valor').setAttribute('d', arco(0, Math.max(0.01, gradosDe(v))));
    const [x, y] = punto(gradosDe(v));
    const p = hoja.querySelector('.rueda-perilla'); p.setAttribute('cx', x.toFixed(1)); p.setAttribute('cy', y.toFixed(1));
    // En la marca del plan, el dial dice los mismos minutos que el botón y el resumen (la rueda va de 5 en 5).
    const dicho = esPlan(v) ? mostrar(planMin) : v;
    centro.querySelector('strong').textContent = dicho;
    centro.setAttribute('aria-valuenow', v); centro.setAttribute('aria-valuetext', `${dicho} minutos`);
    boton.lastChild.textContent = textoBoton(v);
    const r = calcular(v);
    texto.textContent = resumen(r, base, hechas, enCurso, esPlan(v), total() ? lleva : null);
    if (conCardio) pintarCardio(r);
    pintarLista(r);
  };
  // La lista de ejercicios: cada uno se puede sacar o volver a poner (la app marca lo que sugiere quitar), y "Cambiar"
  // lleva a reemplazarlo cuando la máquina está ocupada (Francisco, 4 de diciembre de 2026: "quizás no puedo hacer un
  // ejercicio porque hay gente en esa máquina, pero hago otra que está libre").
  const lista = hoja.querySelector('[data-tiempo-lista]');
  const pintarLista = r => {
    if (!lista) return;
    const va = new Map(r.ejercicios.map(e => [e.ejercicio_id, e]));
    const filas = [...base.ejercicios.map(e => e.ejercicio_id), ...(r.agregados || [])].filter((id, i, a) => a.indexOf(id) === i);
    const n = filas.filter(id => va.has(id)).length;
    hoja.querySelector('[data-tiempo-lista-cuenta]').textContent = `${n} de ${filas.length}`;
    lista.innerHTML = filas.map(id => {
      const e = va.get(id), empezado = hechas[id]?.empezado, opcional = (r.agregados || []).includes(id);
      const estado = e ? (empezado ? 'Empezado' : fijos.has(id) ? 'Lo elegiste' : opcional ? 'Opcional, suma tiempo' : `${e.series} serie${e.series === 1 ? '' : 's'}`)
        : fuera.has(id) ? 'Lo sacaste' : 'Sugerido para quitar hoy';
      return `<li class="tiempo-ej${e ? '' : ' fuera'}">
        <button type="button" class="tiempo-ej-va" data-tiempo-ej="${esc(id)}" aria-pressed="${Boolean(e)}"${empezado ? ' disabled' : ''} aria-label="${esc(`${nombre(id)}: ${e ? 'va hoy, tocar para sacarlo' : 'no va hoy, tocar para hacerlo'}`)}">
          <span class="tiempo-ej-check" aria-hidden="true">${e ? icono('visto') : ''}</span>${miniatura(id)}
          <span class="tiempo-ej-texto"><strong>${esc(nombre(id))}</strong><small>${esc(estado)}</small></span>
        </button>
        ${cambiar && !empezado ? `<button type="button" class="enlace tiempo-ej-cambiar" data-tiempo-cambiar="${esc(id)}" aria-label="${esc(`Cambiar ${nombre(id)} por otro ejercicio`)}">Cambiar</button>` : ''}
      </li>`;
    }).join('');
  };
  lista?.addEventListener('click', ev => {
    const b = ev.target.closest('[data-tiempo-ej]'), c = ev.target.closest('[data-tiempo-cambiar]');
    if (c) { cerrarHoja(); cambiar(c.dataset.tiempoCambiar); return; }
    if (!b || b.disabled) return;
    const id = b.dataset.tiempoEj;
    if (b.getAttribute('aria-pressed') === 'true') { fuera.add(id); fijos.delete(id); } else { fijos.add(id); fuera.delete(id); }
    pintar();
    lista.querySelector(`[data-tiempo-ej="${CSS.escape(id)}"]`)?.focus();
  });
  // La barra: a la izquierda las pesas, a la derecha el cardio; el asa queda donde se cruzan. Muestra los minutos que de
  // verdad quedan (los del ajuste automático mientras no se toque).
  const reparto = hoja.querySelector('[data-reparto]'), campo = hoja.querySelector('[data-cardio-input]');
  let escribiendo = false; // mientras se escribe, la casilla no se reescribe (el cursor no salta)
  const pintarCardio = r => {
    const max = maxCardio(v), c = sin ? max : Math.min(max, minutosCardio(r.cardio) ?? 0);
    const pesas = sin ? 0 : Math.max(0, r.minutos - c - (c ? 2 : 0));
    hoja.querySelector('[data-reparto-pesas]').textContent = r.ejercicios.length ? `${pesas} min` : 'sin pesas';
    hoja.querySelector('.tiempo-reparto-pesas').style.flexGrow = String(max - c);
    hoja.querySelector('.tiempo-reparto-cardio').style.flexGrow = String(c);
    hoja.querySelector('.tiempo-reparto-asa').style.left = `${((max - c) / max) * 100}%`;
    // El valor es lo que va a la izquierda del asa (las pesas): así la flecha derecha mueve el asa a la derecha y sube el valor.
    reparto.dataset.cardio = c;
    reparto.setAttribute('aria-valuemax', max); reparto.setAttribute('aria-valuenow', max - c);
    reparto.setAttribute('aria-valuetext', sin ? `Solo cardio, ${c} minutos` : c ? `${c} minutos de cardio` : 'Sin cardio');
    campo.max = max;
    if (!escribiendo) campo.value = c;
  };
  // Elegir los minutos: 0 es sin cardio; el máximo, solo cardio (sin pesas).
  const fijarCardio = n => {
    const max = maxCardio(v);
    cm = Math.min(max, Math.max(0, Math.round(n)));
    sin = cm >= max;
    pintar();
  };
  if (reparto) {
    const desdeDedo = ev => {
      const r = reparto.getBoundingClientRect(), max = maxCardio(v);
      const x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
      // Cerca de los bordes, el extremo: así cero cardio o cero pesas salen sin apuntar al minuto.
      fijarCardio(x > 0.97 ? 0 : x < 0.03 ? max : (1 - x) * max);
    };
    let arrastrando = false;
    reparto.addEventListener('pointerdown', ev => { arrastrando = true; try { reparto.setPointerCapture(ev.pointerId); } catch { /* sigue sin captura */ } desdeDedo(ev); ev.preventDefault(); });
    reparto.addEventListener('pointermove', ev => { if (arrastrando) desdeDedo(ev); });
    const soltarBarra = () => { arrastrando = false; };
    reparto.addEventListener('pointerup', soltarBarra); reparto.addEventListener('pointercancel', soltarBarra);
    const actual = () => (sin ? maxCardio(v) : Number(reparto.dataset.cardio) || 0);
    // Como el asa: a la derecha (o arriba) más pesas y menos cardio; Inicio es solo cardio y Fin, sin cardio.
    reparto.addEventListener('keydown', ev => {
      const d = { ArrowRight: -1, ArrowUp: -1, ArrowLeft: 1, ArrowDown: 1, PageUp: -5, PageDown: 5 }[ev.key];
      if (d) { fijarCardio(actual() + d); ev.preventDefault(); }
      else if (ev.key === 'Home') { fijarCardio(maxCardio(v)); ev.preventDefault(); }
      else if (ev.key === 'End') { fijarCardio(0); ev.preventDefault(); }
    });
    campo.addEventListener('input', () => { const n = parseInt(campo.value, 10); if (Number.isFinite(n)) { escribiendo = true; fijarCardio(n); escribiendo = false; } });
    campo.addEventListener('blur', () => { campo.value = reparto.dataset.cardio; });
    campo.addEventListener('keydown', ev => { if (ev.key === 'Enter') campo.blur(); });
    hoja.querySelectorAll('[data-cardio-atajo]').forEach(b => b.addEventListener('click', () => fijarCardio(b.dataset.cardioAtajo === 'todo' ? maxCardio(v) : 0)));
  }
  const fijar = n => { const nuevo = Math.max(minimo(), redondear(n)); if (nuevo !== v) { v = nuevo; pintar(); } };
  // Total o restante: la rueda pasa al otro y se recuerda para la próxima vez.
  hoja.querySelector('[data-tiempo-modo]')?.addEventListener('click', ev => {
    v = modo === 'total' ? Math.max(RUEDA.min, redondear(v - lleva)) : redondear(v + lleva);
    modo = modo === 'total' ? 'restante' : 'total';
    E.tiempoModo = modo; guardar();
    ev.currentTarget.textContent = textoCambio();
    // Con el espacio antes del botón de ayuda, si lo hay.
    const titulo = hoja.querySelector('#hoja-titulo').firstChild;
    titulo.textContent = preguntaDe() + (titulo.nextSibling ? ' ' : '');
    centro.setAttribute('aria-label', preguntaDe());
    const [px, py] = punto(gradosDe(redondear(mostrar(planMin))));
    const marca = hoja.querySelector('.rueda-plan'); marca.setAttribute('cx', px.toFixed(1)); marca.setAttribute('cy', py.toFixed(1));
    v = Math.max(minimo(), v);
    pintar();
  });
  // Girar: el ángulo del dedo alrededor del centro da los minutos. Un salto de más de media vuelta es pasar por el
  // hueco de arriba: se queda en el extremo en vez de dar la vuelta.
  const desdePuntero = (ev, salto = false) => {
    const r = svg.getBoundingClientRect();
    const x = ev.clientX - (r.left + r.width / 2), y = ev.clientY - (r.top + r.height / 2);
    let g = (Math.atan2(y, x) * 180 / Math.PI + 90 + 360) % 360 - (360 - GRADOS) / 2;
    g = Math.min(GRADOS, Math.max(0, g));
    const n = RUEDA.min + (g / GRADOS) * (RUEDA.max - RUEDA.min);
    if (!salto && Math.abs(n - v) > (RUEDA.max - RUEDA.min) / 2) return; // tocar el anillo sí salta directo
    fijar(n);
  };
  let girando = false;
  svg.addEventListener('pointerdown', ev => {
    girando = true;
    try { svg.setPointerCapture(ev.pointerId); } catch { /* sin captura, el giro sigue mientras el dedo esté sobre la rueda */ }
    desdePuntero(ev, true); ev.preventDefault();
  });
  svg.addEventListener('pointermove', ev => { if (girando) desdePuntero(ev); });
  const soltar = () => { girando = false; };
  svg.addEventListener('pointerup', soltar); svg.addEventListener('pointercancel', soltar);
  hoja.querySelectorAll('[data-paso]').forEach(b => b.addEventListener('click', () => fijar(v + Number(b.dataset.paso) * RUEDA.paso)));
  centro.addEventListener('keydown', ev => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 2, PageDown: -2 }[ev.key];
    if (d) { fijar(v + d * RUEDA.paso); ev.preventDefault(); }
    else if (ev.key === 'Home') { fijar(RUEDA.min); ev.preventDefault(); }
    else if (ev.key === 'End') { fijar(RUEDA.max); ev.preventDefault(); }
  });
  pintar();

  async function aplicar(minutos) {
    if (minutos === 'plan') { cm = null; sin = false; fijos.clear(); fuera.clear(); } // la sesión del plan trae su cardio y sus pesas
    const r = minutos === 'plan' ? calcular(redondear(mostrar(planMin))) : comoEnHoy(ajustarTiempo(desde(), { minutos: minutos == null ? null : aRestantes(minutos), ...opciones,
      cardioMin: sin ? maxCardio(minutos ?? v) : cm, sinPesas: sin, fijos: [...fijos], fuera: [...fuera] }));
    const n = r.quitados.length;
    const salen = n ? ` Hoy no ${n === 1 ? 'va' : 'van'} ${n} de ${base.ejercicios.length} ejercicios.` : '';
    const delPlan = `unos ${mostrar(planMin)} minutos${enTotal()}`;
    const mensaje = minutos === 'plan' ? (ajustada ? `Sesión de hoy de vuelta como venía en el plan: ${delPlan}.` : `Tu sesión no cambió: es la del plan, ${delPlan}.`) : minutos == null ? `Sesión de hoy sin límite: unos ${mostrar(r.minutos)} minutos${enTotal()}, lo más que rinde hoy.${salen}`
      : r.tope && mostrar(r.minutos) < minutos - 5 ? `Sesión de hoy ajustada: unos ${mostrar(r.minutos)} minutos${enTotal()}, lo razonable para hoy.${salen}` : `Sesión de hoy ajustada a ${mostrar(r.minutos) === minutos ? '' : 'unos '}${mostrar(r.minutos)} minutos${enTotal()}.${salen}`;
    // Se guarda el total: lo que queda más lo que ya pasó.
    const guardado = minutos === 'plan' || minutos == null ? minutos : total() ? minutos : minutos + lleva;
    await guardarTiempo({ f, r, minutos: guardado, base, mensaje, alCambiar });
  }
}

/** Para el botón Ajustar tiempo de Entrenar, en corto: "70 min" (el total, también a mitad de la sesión) o "Sin límite". */
export function minutosDeBoton(dia) {
  const t = etiquetaTiempo(dia);
  if (t === 'Sin límite de tiempo') return 'Sin límite';
  const m = t.match(/(\d+) min/);
  return m ? `${m[1]} min` : '';
}
/** El texto del botón de Hoy: cuánto dura la sesión; si ya empezó, el total y a qué hora terminas. */
export function etiquetaTiempo(dia) {
  const f = dia.fecha, hechas = hechasDelDia(E.registro?.[f]);
  const marca = E.cardioHecho?.[f];
  const enCurso = Object.values(hechas).some(h => h.empezado);
  const ritmo = factorRitmo();
  const diaT = conEstiramiento(dia, f);
  const min = enCurso ? minutosRestantes(diaT, hechas, Boolean(marca?.hecho), ritmo) : duracionReal(diaT, ritmo) ?? duracionSesion(diaT);
  const g = E.tiempoHoy?.[f];
  const sinLimite = g && g.firma === firmaDe(dia) && g.minutos === null;
  if (sinLimite) return 'Sin límite de tiempo';
  if (min == null) return 'Ajustar el tiempo';
  if (!enCurso) return `Unos ${min} min`;
  // A mitad de la sesión, también a qué hora terminarías a este ritmo del plan.
  const fin = new Date(Date.now() + min * 60000);
  return `Unos ${min + llevaHoy(f)} min en total · terminas ${fin.getHours()}:${String(fin.getMinutes()).padStart(2, '0')}`;
}
