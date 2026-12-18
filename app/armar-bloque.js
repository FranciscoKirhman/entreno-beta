// Armar el bloque siguiente como una historia corta (8 de diciembre de 2026, Francisco eligió la de 3 pantallas): qué
// trae el bloque, la propuesta del coach (se toca solo lo que se quiera cambiar) y cómo queda. Antes era una hoja con
// cifras y no se entendía. Usa el visor de app/historias.js sin reloj: cada pantalla espera. Lo elegido vive aquí hasta
// confirmar; salir no cambia el plan ni el borrador, y al volver siguen puestas las respuestas. Los textos salen de
// nucleo/armar-bloque.js y el plan, de app/temporada.js.
import { E, R, C, esc, hoy, indice, fechaCorta, avisar, peso } from './comun.js';
import { abrirHistoria, cerrarHistoria } from './historias.js';
import { abrirHoja } from './hoja.js';
import { icono } from './iconos.js';
import { deslizarMarca } from './movimiento.js';
import { avanceEnBoton } from './boton-avance.js';
import { minutosDe } from './ritmo.js';
import { NOMBRE_MUSCULO } from './musculos.js';
import { planBloqueSiguiente, armarBloqueSiguiente, firmaCiclo, macroActual } from './temporada.js';
import { macroDelPlan } from '../nucleo/ciclos.js';
import { bloqueSiguienteDisponible } from '../nucleo/bloque-siguiente.js';
import { respuestasDelCiclo } from '../nucleo/ciclo-siguiente.js';
import { compararInicioBloques, primeraSemanaDelBloque, cambiosDelBorrador } from '../nucleo/resumen-ciclo.js';
import { validarPlan } from '../nucleo/validador.js';
import { textoCambioReparto } from '../nucleo/division.js';
import { descansoDelPlan } from '../nucleo/descanso-ejercicio.js';
import { guionBloque, cambioDeSeries, OPCIONES_EJERCICIOS } from '../nucleo/armar-bloque.js';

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

/** Todas las entradas (Entrenar, Semana y Siguiente ciclo) abren esta historia. `forzar`: empezarlo antes. */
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
  const h = guionBloque({ plan: r.plan, macro: macroDelPlan(r.plan, ahora, { nivel: r.derivados.nivel }), anterior, nueva: !r.sig && !r.rehacer, rehacer: r.rehacer, hoy: hoy() });
  const vista = { semana: null, editar: null, detalle: false };
  const perfil = () => ({ ...respuestasDelCiclo(R()), ...memoria.cambios });
  let enviado = false;

  const pie = (principal, atras = true) => `<div class="arm-pie">${atras ? `<button type="button" class="hist-accion secundaria arm-atras" data-arm-atras aria-label="Atrás">${icono('flecha')}</button>` : ''}${principal}</div>`;
  const chips = (campo, opciones, valor, antes) => `<div class="hist-chips arm-fila" role="radiogroup" aria-label="${campo === 'dias_meta' ? 'Días por semana' : 'Minutos por sesión'}">${opciones.map(v => `<button type="button" class="hist-chip" role="radio" data-arm-campo="${campo}" data-v="${esc(v)}" aria-checked="${String(v) === String(valor)}">${esc(v)}${String(v) === String(antes) ? '<small>ahora</small>' : ''}</button>`).join('')}</div>`;

  const igual = (campo, a, b) => (campo === 'musculos_prioridad' ? [...(a || [])].sort().join() === [...(b || [])].sort().join() : String(a ?? (campo === 'rotacion' ? 'algunos' : '')) === String(b ?? (campo === 'rotacion' ? 'algunos' : '')));
  const cambio = campos => (campos.every(c => igual(c, perfil()[c], R()[c])) ? 'Como hasta ahora' : 'Cambia en este bloque');
  const musculos = () => (perfil().musculos_prioridad || []).map(m => (NOMBRE_MUSCULO[m] || m).toLowerCase());
  const EDITAR = {
    prioridades: {
      icono: 'objetivo', titulo: '¿Qué músculos van primero?', frase: h.frases.prioridades,
      fila: () => ({ titulo: musculos().length ? `Primero: ${enLista(musculos())}` : 'Todos los músculos parejos', detalle: cambio(['musculos_prioridad']) }),
      html: () => {
        const elegidos = perfil().musculos_prioridad || [];
        return `<div class="hist-chips" role="group" aria-label="Músculos que van primero">${C.zonas.musculos.map(([m, t]) => `<button type="button" class="hist-chip" data-arm-musculo="${m}" aria-pressed="${elegidos.includes(m)}">${esc(t)}</button>`).join('')}</div>
          ${elegidos.length > 3 ? '<p class="hist-nota">Más de 3: igual se puede, pero cada uno crece menos.</p>' : ''}`;
      },
    },
    tiempo: {
      icono: 'calendario', titulo: '¿Cuánto puedes entrenar?', frase: h.frases.tiempo,
      fila: () => ({ titulo: `${plural(Number(perfil().dias_meta) || 3, 'día', 'días')} de ${perfil().duracion_min || 60} minutos`, detalle: cambio(['dias_meta', 'duracion_min']) }),
      html: () => {
        const x = perfil(), dias = [...new Set([2, 3, 4, 5, 6, Number(R().dias_meta) || 3])].sort((a, b) => a - b);
        const minutos = [...new Set(['30', '45', '60', '75', '90', String(R().duracion_min || 60)])].sort((a, b) => a - b);
        return `<p class="arm-pregunta">Días por semana</p>${chips('dias_meta', dias, x.dias_meta, R().dias_meta)}<p class="arm-pregunta">Minutos por sesión</p>${chips('duracion_min', minutos, x.duracion_min, R().duracion_min)}`;
      },
    },
    ejercicios: {
      icono: 'cambiar', titulo: '¿Cambiamos ejercicios?', frase: h.frases.ejercicios,
      fila: () => ({ titulo: OPCIONES_EJERCICIOS.find(([id]) => id === (perfil().rotacion || 'algunos'))[3], detalle: cambio(['rotacion']) }),
      html: () => {
        const v = perfil().rotacion || 'algunos', antes = R().rotacion || 'algunos';
        return `<div class="arm-opciones" role="radiogroup" aria-label="Ejercicios">${OPCIONES_EJERCICIOS.map(([id, t, d], i) => `<button type="button" class="arm-opcion" style="--i:${i}" role="radio" data-arm-campo="rotacion" data-v="${id}" aria-checked="${id === v}"><strong>${esc(t)}${id === antes ? ' <small>ahora</small>' : ''}</strong><span>${esc(d)}</span></button>`).join('')}</div>`;
      },
    },
  };

  const PANTALLA = {
    'que-viene': p => {
      const w = p.semanas.find(x => x.semana === vista.semana), max = Math.max(1, ...p.semanas.map(x => x.series));
      return `<p class="hist-detalle">${esc(p.detalle)}</p>${p.semanas.length ? `<div class="arm-semanas" role="group" aria-label="Semanas del bloque">${p.semanas.map((x, i) => `<button type="button" class="arm-semana${x.descarga ? ' descarga' : ''}" style="--i:${i};--alto:${(x.series / max * 100).toFixed(0)}%" data-arm-semana="${x.semana}" aria-pressed="${x === w}" aria-label="Semana ${x.semana}, ${x.series} series"><span class="arm-columna"><i></i></span><span>${x.semana}</span></button>`).join('')}</div>
        <div class="arm-panel" aria-live="polite">${w ? `<small>Semana ${w.semana} · ${plural(w.sesiones, 'sesión', 'sesiones')} · ${w.series} series</small><strong>${esc(w.titulo)}</strong><span>${esc(w.texto)}</span>` : `<strong>${esc(p.resumen.titulo)}</strong><span>${esc(p.resumen.texto)}</span>`}</div>` : ''}`;
    },
    // Cada fila de la propuesta abre su elección; "Listo" vuelve a la propuesta.
    propuesta: () => {
      if (vista.editar) return EDITAR[vista.editar].html();
      return `<ul class="hist-lista arm-propuesta">${Object.entries(EDITAR).map(([id, x], i) => { const f = x.fila(); return `<li style="--i:${i}"><button type="button" data-arm-editar="${id}"><span class="hist-insignia-chica">${icono(x.icono)}</span><span><strong>${esc(f.titulo)}</strong><small>${esc(f.detalle)}</small></span><b>Cambiar</b></button></li>`; }).join('')}</ul>`;
    },
    listo: () => {
      const lista = (titulo, xs) => (xs.length ? `<div class="hist-nota"><strong>${titulo}</strong><ul>${xs.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : '');
      if (r.bloqueado) return lista('Así no puedo armarlo', r.errores) + '<p class="hist-detalle">Vuelve atrás y cambia tus respuestas.</p>';
      const c = comparar(), dias = primeraSemanaDelBloque(r.plan), min = dias.map(minutosDe).filter(Boolean);
      const fin = r.plan.dias.map(d => d.fecha).sort().at(-1), disp = bloqueSiguienteDisponible(E.plan, hoy());
      const duracion = min.length ? (Math.min(...min) === Math.max(...min) ? `unos ${min[0]} minutos` : `de ${Math.min(...min)} a ${Math.max(...min)} minutos`) : '';
      const nombres = ids => ids.map(id => indice.porId.get(id)?.nombre || id).join(', ');
      if (vista.detalle) {
        // Favoritos y evitados pendientes del feed: entran con este bloque, así que se dicen.
        const gustos = cambiosDelBorrador(R()).filter(g => g.id).map(g => `${indice.porId.get(g.id)?.nombre || g.id}: ${g.despues === 'favorito' ? 'queda como favorito' : 'ya no aparece'}`);
        return `${c.entran.length ? `<p class="hist-detalle"><strong>Entran:</strong> ${esc(nombres(c.entran))}.</p>` : ''}${c.salen.length ? `<p class="hist-detalle"><strong>Salen:</strong> ${esc(nombres(c.salen))}.</p>` : ''}${lista('Tus gustos', gustos)}
          ${dias.map(d => `<div class="arm-dia"><strong>${esc(d.foco)}</strong><small>${esc(fechaCorta(d.fecha))} · unos ${minutosDe(d)} min</small><ul>${(d.ejercicios || []).map(e => `<li>${esc(nombreEj(e))}<small>${esc(dosis(e))}</small></li>`).join('')}</ul></div>`).join('')}`;
      }
      // Si el reparto de la semana cambia, se dice con el antes, el después y el porqué: "Armar mi bloque" es el sí
      // (nucleo/division.js, 11 de diciembre de 2026).
      const reparto = textoCambioReparto(r.plan.cambio_reparto);
      // Qué toca cada día va primero: ahí se nota si el bloque sigue lo que la persona prefiere.
      const filas = [
        ['calendario', dias.map(d => d.foco).join(' · '), `${plural(c.despues.sesiones, 'sesión', 'sesiones')} por semana${duracion ? `, ${duracion}` : ''}`],
        ['objetivo', musculos().length ? `Primero: ${enLista(musculos())}` : 'Todos los músculos parejos', cambioDeSeries(c.antes.series, c.despues.series)],
        ['cambiar', c.entran.length ? plural(c.entran.length, 'ejercicio nuevo', 'ejercicios nuevos') : 'Los mismos ejercicios', c.entran.length ? 'Los demás siguen, con tus pesos' : 'Con los pesos que ya anotaste'],
      ];
      return `<ul class="hist-lista arm-resumen">${filas.map(([i, t, d], k) => `<li style="--i:${k}"><span class="hist-insignia-chica">${icono(i)}</span><span><strong>${esc(t)}</strong>${d ? `<small>${esc(d)}</small>` : ''}</span></li>`).join('')}</ul>
        ${reparto ? `<div class="hist-nota" data-arm-reparto><strong>${esc(reparto.titulo)}</strong><p>${esc(reparto.porque)}</p><p>${esc(reparto.antes)}</p><p><strong>${esc(reparto.despues)}</strong></p></div>` : ''}
        ${r.nv.sube ? `<p class="hist-nota">Subes a nivel ${esc(r.nv.alcanzado)}: el plan suma un poco de trabajo.</p>` : ''}
        ${r.rehacer ? (r.plan.dias.some(d => !d.semana) ? `<p class="hist-nota">Lo que tienes antes del ${esc(fechaCorta(r.plan.inicio))} no cambia.</p>` : '') : forzar && !disp ? `<p class="hist-nota">Lo estás adelantando: las sesiones de tu bloque de ahora desde el ${esc(fechaCorta(r.plan.inicio))} se reemplazan por estas.</p>` : disp?.quedan ? '<p class="hist-nota">Lo que te queda de este bloque no cambia.</p>' : ''}
        ${r.avisos.length ? `<details class="hist-nota"><summary>Ten en cuenta (${r.avisos.length})</summary><ul>${r.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul></details>` : ''}
        <button type="button" class="arm-enlace" data-arm-detalle>Ver los ejercicios</button>`;
    },
  };

  const html = p => {
    const e = p.id === 'propuesta' ? EDITAR[vista.editar] : null, listo = p.id === 'listo', enDetalle = listo && vista.detalle && !r.bloqueado;
    const titulo = e ? e.titulo : enDetalle ? 'Tu primera semana' : listo ? (r.bloqueado ? 'Hay algo que ajustar' : `Parte el ${fechaCorta(r.plan.inicio)}`) : p.titulo;
    const principal = e ? '<button type="button" class="hist-accion" data-arm-editar="">Listo</button>'
      : !listo ? `<button type="button" class="hist-accion" data-arm-seguir>${esc(p.boton)}</button>`
        : r.bloqueado ? '' : '<button type="button" class="hist-accion" data-arm-confirmar>Armar mi bloque</button>';
    if (p.id === 'propuesta') p.frase = e ? e.frase : h.frases.propuesta; // el coach habla de lo que se está mirando
    return `<div class="hist-contenido" tabindex="-1"><div class="arm-centro"><p class="hist-etiqueta">${esc(e ? 'Tú eliges' : p.etiqueta)}</p><h2 class="hist-titulo">${esc(titulo)}</h2>${PANTALLA[p.id](p)}</div></div>`
      + (listo ? '' : '%coach%') + pie(principal, p.id !== 'que-viene' && !e);
  };

  async function confirmar(boton) {
    if (enviado || r.bloqueado) return;
    if (E !== original) { cerrarHistoria(); avisar('Cambió la cuenta. Abre de nuevo tu próximo bloque.'); return; }
    if (r.firma !== firmaCiclo()) { cerrarHistoria(); avisar('Tus datos cambiaron. Abre de nuevo tu próximo bloque y revísalo.'); return; }
    enviado = true;
    const cambios = memoria.cambios;
    // "Armar mi bloque" se vuelve una barra con el paso en curso; la historia se cierra cuando el bloque ya quedó guardado.
    const avanzar = avanceEnBoton(boton, { pasos: ['Leyendo lo que elegiste', 'Repartiendo tus semanas', 'Guardando tu bloque'], listo: 'Bloque listo' });
    await avanzar(1); await avanzar(2);
    const listo = await armarBloqueSiguiente(r, cambios);
    if (listo) { await avanzar(3); await avanzar('listo'); }
    cerrarHistoria();
    if (listo) { memoria = { de: null, clave: null, cambios: {} }; alConfirmar(); }
  }

  function enlazar(escena, { ir, i, redibujar }) {
    const al = (sel, f) => escena.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => f(b.dataset, b)));
    const elegir = cambio => { memoria.cambios = { ...memoria.cambios, ...cambio }; redibujar(); };
    al('[data-arm-editar]', d => { vista.editar = d.armEditar || null; ir(i); });
    al('[data-arm-semana]', d => { const n = Number(d.armSemana); vista.semana = vista.semana === n ? null : n; redibujar(); });
    al('[data-arm-musculo]', d => { const ya = perfil().musculos_prioridad || []; elegir({ musculos_prioridad: ya.includes(d.armMusculo) ? ya.filter(m => m !== d.armMusculo) : [...ya, d.armMusculo] }); });
    al('[data-arm-campo]', d => elegir({ [d.armCampo]: d.armCampo === 'dias_meta' ? Number(d.v) : d.v }));
    al('[data-arm-detalle]', () => { vista.detalle = true; ir(i); });
    al('[data-arm-atras]', () => { if (vista.detalle) { vista.detalle = false; ir(i); } else ir(i - 1); });
    al('[data-arm-seguir]', () => ir(i + 1));
    al('[data-arm-confirmar]', (d, b) => confirmar(b));
    // La semana elegida: su marca se desliza desde la que estaba (app/movimiento.js).
    deslizarMarca(escena.querySelector('.arm-semanas'), escena.querySelector('.arm-semana[aria-pressed="true"]'), { clave: 'arm-semana' });
  }

  // Al llegar al final, el plan se arma con lo elegido.
  const alEntrar = p => { if (p.id === 'listo') { if (!vista.detalle) r = calcular(forzar, memoria.cambios) || r; } else vista.detalle = false; if (p.id !== 'propuesta') vista.editar = null; };
  abrirHistoria(h, { volver, guiada: { html, enlazar, alEntrar } });
}

const enLista = xs => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0] || '');
