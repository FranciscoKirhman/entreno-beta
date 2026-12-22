// Armar el bloque siguiente en una sola pantalla (alternativa 53, Francisco la eligió el 18 de diciembre de 2026; antes,
// desde el 8 de diciembre, era una historia de 3 pantallas). Abre con el bloque ya armado y «Armar mi bloque» abajo.
// Cada fila (músculos primero, días y minutos, ejercicios) se abre ahí mismo, una a la vez, y lo que cambia se ve al
// tiro: las series, los días o cuántos ejercicios son nuevos, con «Cambia» y lo de antes. «Ver los N días» muestra la
// primera semana con los ejercicios nuevos marcados. Usa el visor de app/historias.js sin reloj. Lo elegido vive aquí
// hasta confirmar; salir no cambia el plan ni el borrador, y al volver siguen puestas las respuestas. Los músculos usan
// las mismas piezas que la hoja de Plan (app/musculos-primero.js, alternativa 56). Los textos salen de
// nucleo/armar-bloque.js y el plan, de app/temporada.js.
import { E, R, esc, hoy, indice, fechaCorta, avisar, peso } from './comun.js';
import { abrirHistoria, cerrarHistoria } from './historias.js';
import { abrirHoja } from './hoja.js';
import { icono } from './iconos.js';
import { deslizarMarca } from './movimiento.js';
import { avanceEnBoton } from './boton-avance.js';
import { minutosDe } from './ritmo.js';
import { NOMBRE_MUSCULO } from './musculos.js';
import { planBloqueSiguiente, armarBloqueSiguiente, firmaCiclo, macroActual } from './temporada.js';
import { macroDelPlan, semanaDe } from '../nucleo/ciclos.js';
import { bloqueSiguienteDisponible } from '../nucleo/bloque-siguiente.js';
import { respuestasDelCiclo } from '../nucleo/ciclo-siguiente.js';
import { compararInicioBloques, primeraSemanaDelBloque, cambiosDelBorrador } from '../nucleo/resumen-ciclo.js';
import { validarPlan } from '../nucleo/validador.js';
import { textoCambioReparto } from '../nucleo/division.js';
import { descansoDelPlan } from '../nucleo/descanso-ejercicio.js';
import { volumenSemanal } from '../nucleo/motor-plan.js';
import { chipsMusculosHtml, contadorHtml, barrasHtml, atrasAhora } from './musculos-primero.js';
import { guionBloque, OPCIONES_EJERCICIOS } from '../nucleo/armar-bloque.js';

// Lo elegido y aún sin confirmar. Vale para este perfil, este bloque y estas preferencias: si después se cambian en Mi
// plan o en la historia del bloque, mandan las nuevas.
const clavePreferencias = () => { const r = respuestasDelCiclo(R()); return JSON.stringify([E.plan?.inicio, r.musculos_prioridad, r.dias_meta, r.duracion_min, r.rotacion]); };
let memoria = { de: null, clave: null, cambios: {} };

const nombreEj = e => indice.porId.get(e.ejercicio_id)?.nombre || e.nombre || 'Ejercicio';
// El descanso como lo usa la sesión: un 0 que sobró de una superserie no es "descanso 0 s" (nucleo/descanso-ejercicio.js).
const descansoTexto = e => {
  const d = descansoDelPlan(e, indice.porId.get(e.ejercicio_id), { enSuperserie: Boolean(e.superserie) });
  if (!d) return d === 0 && e.superserie ? ' · en superserie' : '';
  const min = Math.floor(d / 60), seg = d % 60;
  return ` · descanso ${min ? `${min} min` : ''}${min && seg ? ' ' : ''}${seg ? `${seg} s` : ''}`;
};
const dosis = e => `${e.series} × ${e.reps_min} a ${e.reps_max}${e.unidad === 'seg' ? ' s' : e.unidad === 'm' ? ' m' : ''}${e.carga_kg ? ` · ${peso(e.carga_kg)}` : ''} · ${e.rir} en reserva${descansoTexto(e)}`;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** El plan con lo elegido, revisado. */
function calcular(forzar, cambios) {
  const r = planBloqueSiguiente({ forzar, cambios });
  if (!r) return null;
  const v = r.bloqueado ? null : validarPlan(r.plan, { respuestas: r.respuestas, derivados: r.derivados, indice, hoy: hoy() });
  const errores = r.bloqueado ? [r.mensaje] : v.errores.map(a => a.mensaje);
  return { ...r, errores: [...new Set(errores)], avisos: [...new Set(v ? v.advertencias.map(a => a.mensaje) : [])], bloqueado: Boolean(r.bloqueado || !v.ok), firma: firmaCiclo() };
}

/** Todas las entradas (Plan, Semana y Siguiente ciclo) abren esta pantalla. `forzar`: empezarlo antes. */
export function abrirArmarBloque({ forzar = false, volver = null, alConfirmar = () => {} } = {}) {
  const original = E;
  if (memoria.de !== E || memoria.clave !== clavePreferencias()) memoria = { de: E, clave: clavePreferencias(), cambios: {} };
  let r = calcular(forzar, memoria.cambios);
  if (!r) { avisar('Todavía no está disponible el siguiente bloque.'); return; }
  if (!r.plan) { // una alerta impide armar cualquier plan: no hay bloque que contar
    abrirHoja({ titulo: 'Todavía no puedo armarlo', nota: r.errores.join(' '), opciones: [{ valor: 'no', nombre: 'Entendido' }], alElegir: () => {}, volver });
    return;
  }
  const ahora = macroActual(), anterior = ahora?.bloques.find(b => b.n === ahora.actual - (r.rehacer ? 1 : 0))?.fase || null;
  // Al elegirlo de nuevo no se compara con el que no alcanzó a empezar: lo nuevo es lo que no viene entrenando.
  const comparar = () => {
    const c = compararInicioBloques(E.plan, r.plan);
    return r.rehacer ? { ...c, antes: { ...c.antes, series: 0 }, entran: c.despues.ejercicios.filter(id => !r.anteriores.has(id)), salen: [] } : c;
  };
  const guion = () => guionBloque({ plan: r.plan, macro: macroDelPlan(r.plan, ahora, { nivel: r.derivados.nivel }), anterior, nueva: !r.sig && !r.rehacer, rehacer: r.rehacer, hoy: hoy() });
  let h = guion();
  const portada = h.pantallas[0];
  // abierta: la fila que está abierta (una a la vez). detalle: la lista de los días.
  const vista = { semana: null, abierta: null, detalle: false };
  const perfil = () => ({ ...respuestasDelCiclo(R()), ...memoria.cambios });
  const atras = atrasAhora();
  let enviado = false;

  const pie = (principal, atrasBoton) => `<div class="arm-pie">${atrasBoton ? `<button type="button" class="hist-accion secundaria arm-atras" data-arm-atras aria-label="Atrás">${icono('flecha')}</button>` : ''}${principal}</div>`;
  const chips = (campo, opciones, valor, antes) => `<div class="hist-chips arm-fila" role="radiogroup" aria-label="${campo === 'dias_meta' ? 'Días por semana' : 'Minutos por sesión'}">${opciones.map(v => `<button type="button" class="hist-chip" role="radio" data-arm-campo="${campo}" data-v="${esc(v)}" aria-checked="${String(v) === String(valor)}">${esc(v)}${String(v) === String(antes) ? '<small>ahora</small>' : ''}</button>`).join('')}</div>`;

  const igual = (campo, a, b) => (campo === 'musculos_prioridad' ? [...(a || [])].sort().join() === [...(b || [])].sort().join() : String(a ?? (campo === 'rotacion' ? 'algunos' : '')) === String(b ?? (campo === 'rotacion' ? 'algunos' : '')));
  const cambia = campos => !campos.every(c => igual(c, perfil()[c], R()[c]));
  const nombresMusculos = ms => (ms || []).map(m => (NOMBRE_MUSCULO[m] || m).toLowerCase());
  const textoMusculos = ms => (nombresMusculos(ms).length ? `Primero: ${enLista(nombresMusculos(ms))}` : 'Todos los músculos parejos');
  const textoTiempo = x => `${plural(Number(x.dias_meta) || 3, 'día', 'días')} de ${x.duracion_min || 60} minutos`;
  const textoEjercicios = x => OPCIONES_EJERCICIOS.find(([id]) => id === (x.rotacion || 'algunos'))[3];
  const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const semana1 = () => (r.plan ? primeraSemanaDelBloque(r.plan) : []);
  const volumen = (plan, w) => volumenSemanal(plan.dias, indice.porId, w);

  // Las tres filas. Cada una dice lo de ahora, si cambia y lo de antes, y al abrirse muestra cómo queda.
  const FILAS = {
    prioridades: {
      icono: 'objetivo', campos: ['musculos_prioridad'], titulo: () => textoMusculos(perfil().musculos_prioridad), antes: () => textoMusculos(R().musculos_prioridad),
      html: () => {
        const elegidos = perfil().musculos_prioridad || [];
        const sem = r.plan ? Math.min(...r.plan.dias.filter(d => d.semana >= 1).map(d => d.semana)) : 1;
        const barras = r.plan && E.plan?.dias?.length ? barrasHtml(volumen(E.plan, semanaDe(E.plan, hoy()) || 1), volumen(r.plan, sem), elegidos) : '';
        return `${chipsMusculosHtml({ elegidos, atras, dato: 'data-arm-musculo', clase: 'hist-chip mpr-h' })}${contadorHtml(elegidos.length)}${barras}`;
      },
    },
    tiempo: {
      icono: 'calendario', campos: ['dias_meta', 'duracion_min'], titulo: () => textoTiempo(perfil()), antes: () => textoTiempo(R()),
      html: () => {
        const x = perfil(), dias = [...new Set([2, 3, 4, 5, 6, Number(R().dias_meta) || 3])].sort((a, b) => a - b);
        const minutos = [...new Set(['30', '45', '60', '75', '90', String(R().duracion_min || 60)])].sort((a, b) => a - b);
        const cuales = semana1().map(d => DIAS[new Date(d.fecha + 'T12:00:00Z').getUTCDay()]);
        return `<p class="arm-pregunta">Días por semana</p>${chips('dias_meta', dias, x.dias_meta, R().dias_meta)}<p class="arm-pregunta">Minutos por sesión</p>${chips('duracion_min', minutos, x.duracion_min, R().duracion_min)}
          ${cuales.length ? `<p class="arm-efecto">Entrenas ${esc(enLista(cuales))}.</p>` : ''}`;
      },
    },
    ejercicios: {
      icono: 'cambiar', campos: ['rotacion'], titulo: () => textoEjercicios(perfil()), antes: () => textoEjercicios(R()),
      html: () => {
        const v = perfil().rotacion || 'algunos', antes = R().rotacion || 'algunos';
        const n = r.plan ? comparar().entran.length : 0;
        return `<div class="arm-opciones" role="radiogroup" aria-label="Ejercicios">${OPCIONES_EJERCICIOS.map(([id, t, d], i) => `<button type="button" class="arm-opcion" style="--i:${i}" role="radio" data-arm-campo="rotacion" data-v="${id}" aria-checked="${id === v}"><strong>${esc(t)}${id === antes ? ' <small>ahora</small>' : ''}</strong><span>${esc(d)}</span></button>`).join('')}</div>
          ${r.plan ? `<p class="arm-efecto">${n ? `${esc(plural(n, 'ejercicio nuevo', 'ejercicios nuevos'))}. Los demás siguen con tus pesos.` : 'Los mismos ejercicios, con tus pesos.'}</p>` : ''}`;
      },
    },
  };

  const filasHtml = () => `<ul class="arm-filas">${Object.entries(FILAS).map(([id, f]) => {
    const abierta = vista.abierta === id, cambio = cambia(f.campos);
    return `<li class="arm-fila-b${abierta ? ' abierta' : ''}"><button type="button" class="arm-fila-boton" data-arm-abrir="${id}" aria-expanded="${abierta}"><span class="hist-insignia-chica">${icono(f.icono)}</span><span class="arm-fila-texto"><strong>${esc(f.titulo())}${cambio ? ' <em class="arm-cambia">Cambia</em>' : ''}</strong>${cambio ? `<small>Antes: ${esc(f.antes().toLowerCase())}</small>` : ''}</span><span class="arm-chevron" aria-hidden="true">${icono('flecha')}</span></button>${abierta ? `<div class="arm-dentro">${f.html()}</div>` : ''}</li>`;
  }).join('')}</ul>`;

  const semanasHtml = () => {
    const p = h.pantallas[0], w = p.semanas.find(x => x.semana === vista.semana), max = Math.max(1, ...p.semanas.map(x => x.series));
    if (!p.semanas.length) return '';
    return `<div class="arm-semanas" role="group" aria-label="Semanas del bloque">${p.semanas.map((x, i) => `<button type="button" class="arm-semana${x.descarga ? ' descarga' : ''}" style="--i:${i};--alto:${(x.series / max * 100).toFixed(0)}%" data-arm-semana="${x.semana}" aria-pressed="${x === w}" aria-label="Semana ${x.semana}, ${x.series} series"><span class="arm-columna"><i></i></span><span>${x.semana}</span></button>`).join('')}</div>
      ${w ? `<div class="arm-panel" aria-live="polite"><small>Semana ${w.semana} · ${plural(w.sesiones, 'sesión', 'sesiones')} · ${w.series} series</small><strong>${esc(w.titulo)}</strong><span>${esc(w.texto)}</span></div>` : ''}`;
  };

  const detalleHtml = () => {
    const c = comparar(), nuevos = new Set(c.entran);
    const lista = (titulo, xs) => (xs.length ? `<div class="hist-nota"><strong>${titulo}</strong><ul>${xs.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : '');
    // Favoritos y evitados pendientes del feed: entran con este bloque, así que se dicen.
    const gustos = cambiosDelBorrador(R()).filter(g => g.id).map(g => `${indice.porId.get(g.id)?.nombre || g.id}: ${g.despues === 'favorito' ? 'queda como favorito' : 'ya no aparece'}`);
    const salen = c.salen.map(id => indice.porId.get(id)?.nombre || id);
    return `${salen.length ? `<p class="hist-detalle"><strong>Salen:</strong> ${esc(salen.join(', '))}.</p>` : ''}${lista('Tus gustos', gustos)}
      ${semana1().map(d => `<div class="arm-dia"><strong>${esc(d.foco)}</strong><small>${esc(fechaCorta(d.fecha))} · unos ${minutosDe(d)} min</small><ul>${(d.ejercicios || []).map(e => `<li>${esc(nombreEj(e))}${nuevos.has(e.ejercicio_id) ? ' <em class="arm-nuevo">Nuevo</em>' : ''}<small>${esc(dosis(e))}</small></li>`).join('')}</ul></div>`).join('')}`;
  };

  const notasHtml = () => {
    if (!r.plan) return '';
    const disp = bloqueSiguienteDisponible(E.plan, hoy());
    // Si el reparto de la semana cambia, se dice con el antes, el después y el porqué: "Armar mi bloque" es el sí
    // (nucleo/division.js, 11 de diciembre de 2026).
    const reparto = textoCambioReparto(r.plan.cambio_reparto);
    return `${reparto ? `<div class="hist-nota" data-arm-reparto><strong>${esc(reparto.titulo)}</strong><p>${esc(reparto.porque)}</p><p>${esc(reparto.antes)}</p><p><strong>${esc(reparto.despues)}</strong></p></div>` : ''}
      ${r.nv.sube ? `<p class="hist-nota">Subes a nivel ${esc(r.nv.alcanzado)}: el plan suma un poco de trabajo.</p>` : ''}
      ${r.rehacer ? (r.plan.dias.some(d => !d.semana) ? `<p class="hist-nota">Lo que tienes antes del ${esc(fechaCorta(r.plan.inicio))} no cambia.</p>` : '') : forzar && !disp ? `<p class="hist-nota">Lo estás adelantando: las sesiones de tu bloque de ahora desde el ${esc(fechaCorta(r.plan.inicio))} se reemplazan por estas.</p>` : disp?.quedan ? '<p class="hist-nota">Lo que te queda de este bloque no cambia.</p>' : ''}
      ${r.avisos.length ? `<details class="hist-nota"><summary>Ten en cuenta (${r.avisos.length})</summary><ul>${r.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul></details>` : ''}`;
  };

  const html = () => {
    const enDetalle = vista.detalle && r.plan && !r.bloqueado;
    const titulo = enDetalle ? 'Tu primera semana' : r.bloqueado ? 'Hay algo que ajustar' : `${portada.etiqueta} está listo`;
    const nota = !enDetalle && r.plan ? `<p class="hist-detalle">Parte el ${esc(fechaCorta(r.plan.inicio))}. ${esc(h.pantallas[0].resumen.titulo)}.</p>` : '';
    const errores = r.bloqueado ? `<div class="hist-nota"><strong>Así no puedo armarlo</strong><ul>${r.errores.map(a => `<li>${esc(a)}</li>`).join('')}</ul><p>Cambia algo abajo.</p></div>` : '';
    const cuerpo = enDetalle ? detalleHtml()
      : `${errores}${r.bloqueado ? '' : semanasHtml()}${filasHtml()}${notasHtml()}${r.plan ? `<button type="button" class="arm-enlace" data-arm-detalle>Ver los ${plural(semana1().length, 'día', 'días')}</button>` : ''}`;
    const principal = r.bloqueado ? '' : '<button type="button" class="hist-accion" data-arm-confirmar>Armar mi bloque</button>';
    return `<div class="hist-contenido" tabindex="-1"><div class="arm-arriba"><h2 class="hist-titulo">${esc(titulo)}</h2>${nota}${cuerpo}</div></div>`
      + pie(enDetalle ? '' : principal, enDetalle) + (enDetalle || r.bloqueado ? '' : '<p class="arm-pie-nota">Tus pesos siguen.</p>');
  };

  async function confirmar(boton) {
    if (enviado || r.bloqueado) return;
    if (E !== original) { cerrarHistoria(); avisar('Cambió la cuenta. Abre de nuevo tu próximo bloque.'); return; }
    if (r.firma !== firmaCiclo()) { cerrarHistoria(); avisar('Tus datos cambiaron. Abre de nuevo tu próximo bloque y revísalo.'); return; }
    enviado = true;
    const cambios = memoria.cambios;
    // "Armar mi bloque" se vuelve una barra con el paso en curso; la pantalla se cierra cuando el bloque ya quedó guardado.
    const avanzar = avanceEnBoton(boton, { pasos: ['Leyendo lo que elegiste', 'Repartiendo tus semanas', 'Guardando tu bloque'], listo: 'Bloque listo' });
    await avanzar(1); await avanzar(2);
    const listo = await armarBloqueSiguiente(r, cambios);
    if (listo) { await avanzar(3); await avanzar('listo'); }
    cerrarHistoria();
    if (listo) { memoria = { de: null, clave: null, cambios: {} }; alConfirmar(); }
  }

  function enlazar(escena, { redibujar }) {
    const al = (sel, f) => escena.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => f(b.dataset, b)));
    // Cada elección rearma el bloque al tiro, así la fila abierta muestra cómo queda.
    const elegir = cambio => {
      memoria.cambios = { ...memoria.cambios, ...cambio };
      r = calcular(forzar, memoria.cambios) || r;
      if (r.plan) h = guion();
      redibujar();
    };
    al('[data-arm-abrir]', d => { vista.abierta = vista.abierta === d.armAbrir ? null : d.armAbrir; redibujar(); });
    al('[data-arm-semana]', d => { const n = Number(d.armSemana); vista.semana = vista.semana === n ? null : n; redibujar(); });
    al('[data-arm-musculo]', d => { const ya = perfil().musculos_prioridad || []; elegir({ musculos_prioridad: ya.includes(d.armMusculo) ? ya.filter(m => m !== d.armMusculo) : [...ya, d.armMusculo] }); });
    al('[data-arm-campo]', d => elegir({ [d.armCampo]: d.armCampo === 'dias_meta' ? Number(d.v) : d.v }));
    al('[data-arm-detalle]', () => { vista.detalle = true; redibujar(); escena.querySelector('.hist-contenido')?.scrollTo(0, 0); });
    al('[data-arm-atras]', () => { vista.detalle = false; redibujar(); });
    al('[data-arm-confirmar]', (d, b) => confirmar(b));
    // La semana elegida: su marca se desliza desde la que estaba (app/movimiento.js).
    deslizarMarca(escena.querySelector('.arm-semanas'), escena.querySelector('.arm-semana[aria-pressed="true"]'), { clave: 'arm-semana' });
  }

  abrirHistoria({ ...h, pantallas: [{ id: 'bloque', tema: 'naranjo', pose: 'celebra', etiqueta: portada.etiqueta }] }, { volver, guiada: { html, enlazar } });
}

const enLista = xs => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0] || '');
