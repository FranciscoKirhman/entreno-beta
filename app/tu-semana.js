// Tu semana (alternativas 57 y 58, Francisco las eligió el 21 de diciembre de 2026). Antes, cambiar cómo se reparten
// los días de pierna y de tren superior era una pregunta del cuestionario dentro de Perfil, y después había que volver a
// Perfil, tocar «Aplicar a mi plan» y confirmar (Francisco: "está muy escondido... que sea lo más simple posible").
//
// 57: una pantalla para toda la semana, desde la tarjeta Tu semana de Plan, desde Días y duración de Ajustes del plan y
// desde la sección Tu semana de Perfil. Días, minutos y el reparto, que cambia según los días (con 3, qué se repite; con 4
// o más, los dos días de pierna y los dos de tren superior, separados o mezclados). «Así queda» muestra la semana que
// viene con sus ejercicios y marca lo nuevo. «Usar desde el lunes» rehace el plan desde ese lunes, como Rehacer, y abajo
// aparece Deshacer, que vuelve al plan y a las respuestas de antes.
// 58: en Plan, una sesión de pierna o de tren superior que viene tiene «Cambiar qué entrenas»: una hoja corta con las
// dos formas de esos días y cómo queda cada uno.
//
// El reparto lo decide el motor (nucleo/division.js); aquí solo se eligen las respuestas y se muestra lo que sale.
import { E, R, C, esc, $, hoy, fechaCorta, guardar, mostrarMensaje, avisar, subirRespuestas } from './comun.js';
import { derivar } from '../nucleo/derivar.js';
import { abrirHoja } from './hoja.js';
import { avanceEnBoton } from './boton-avance.js';
import { ofrecerDeshacer } from './deshacer-ui.js';
import { icono } from './iconos.js';
import { textoCambioReparto } from '../nucleo/division.js';
import { sumarDias } from '../nucleo/agenda.js';
import * as nube from './nube.js';

let armarPlanFn = null, previaFn = null;
/** app.js entrega cómo rehacer el plan y cómo calcular la previa (a través de configurarMiPlan). */
export function configurarTuSemana({ armarPlan, previaSemana }) { armarPlanFn = armarPlan; previaFn = previaSemana; }

// Lo que se va eligiendo, sin guardar hasta «Usar».
let cambios = {};
const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const DIA_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const diaDe = f => new Date(f + 'T12:00:00Z').getUTCDay();
const PIERNA = new Set(['pierna_a', 'pierna_b', 'pierna_posterior', 'pierna_anterior']);
const TORSO = new Set(['torso_a', 'torso_b', 'torso_empuje', 'torso_tiron']);
// Con el paso de los días saltado no hay dias_meta: cuentan los mismos que usa el plan (nucleo/derivar.js).
const diasDe = r => Number(r.dias_meta) || derivar(r, C, hoy()).dias_meta;
const OPCIONES_DIAS = r => [...new Set([2, 3, 4, 5, 6, diasDe(r)])].sort((a, b) => a - b);
const OPCIONES_MIN = r => [...new Set(['45', '60', '75', '90', String(r.duracion_min || 60)])].sort((a, b) => a - b);

const ahora = () => ({ ...R(), ...cambios });
const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const hayCambios = () => Object.entries(cambios).some(([k, v]) => !igual(v, R()[k]));

/** Cómo se lee la semana en una línea: «4 días · 90 min · pierna separada». */
export function resumenSemana(r = R()) {
  const n = diasDe(r), partes = [`${n} días`, `${r.duracion_min || 60} min`];
  if (n === 3 && r.reparto === 'pierna') partes.push('2 de pierna');
  else if (n === 3 && r.reparto === 'torso') partes.push('2 de tren superior');
  else if (n === 3 && r.reparto === 'cuerpo') partes.push('cuerpo completo');
  else if (n >= 4) {
    const p = r.dias_pierna === 'foco' ? 'pierna separada' : r.dias_pierna === 'mezclados' ? 'pierna mezclada' : '';
    const t = n <= 5 ? (r.dias_torso === 'foco' ? 'empuje y tirón separados' : r.dias_torso === 'mezclados' ? 'torso mezclado' : '') : '';
    partes.push(...[p, t].filter(Boolean));
  }
  return partes.join(' · ');
}

/** La tarjeta de arriba en Plan (57). */
export const tarjetaTuSemanaHtml = () => `<button type="button" class="tarjeta ts-entrada" data-ts-abrir>
  <span class="ts-entrada-textos"><strong>Tu semana</strong><small>${esc(resumenSemana())}</small></span><span class="mp-enlace">Cambiar ${icono('flecha', 'icono icono-chico')}</span></button>`;

/** Los días de la semana que viene en el plan nuevo, con lo que cambia respecto del de ahora. */
function semanaQueViene(p) {
  if (!p?.plan?.dias?.length) return [];
  const lunes = p.lunes || p.plan.inicio, fin = sumarDias(lunes, 7);
  const antes = new Map((E.plan?.dias || []).filter(d => d.ejercicios?.length).map(d => [d.fecha, d.foco]));
  return p.plan.dias.filter(d => d.fecha >= lunes && d.fecha < fin && d.ejercicios?.length)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map(d => ({ fecha: d.fecha, foco: d.foco, ejs: d.ejercicios.slice(0, 3).map(e => e.nombre || e.ejercicio_id), nuevo: antes.get(d.fecha) !== d.foco }));
}

function previa() {
  try { return previaFn?.(cambios) || null; } catch { return null; }
}

const tarjetas = (campo, opciones, valor, sugerido) => `<div class="ts-tarjetas" role="radiogroup">${opciones.map(([v, t, d]) => `<button type="button" class="ts-tarjeta" role="radio" data-ts-campo="${campo}" data-v="${v}" aria-checked="${v === valor}"><strong>${esc(t)}</strong><span>${esc(d)}</span>${v === sugerido ? '<em class="ts-sugerido">Sugerido para tu foco en glúteo</em>' : ''}</button>`).join('')}</div>`;
const segmento = (campo, opciones, valor, nombre) => `<div class="ts-seg" role="radiogroup" aria-label="${esc(nombre)}">${opciones.map(([v, t]) => `<button type="button" role="radio" data-ts-campo="${campo}" data-v="${esc(v)}" aria-checked="${String(v) === String(valor)}">${esc(t)}</button>`).join('')}</div>`;

/** La pantalla (57). `desde`: 'perfil' vuelve a Perfil; si no, a Plan. */
export function vistaTuSemana(ir, { desde = 'miplan', nueva = true } = {}) {
  if (nueva) cambios = {};
  const r = ahora(), n = diasDe(r);
  const conGluteo = (r.musculos_prioridad || []).includes('gluteo');
  const volverA = desde === 'perfil' ? 'Tu perfil' : 'Plan';
  const reparto = n === 3
    ? `<h2 class="titulo-seccion">Con 3 días, ¿qué se repite?</h2>${segmento('reparto', [['pierna', 'Pierna'], ['torso', 'Tren superior'], ['cuerpo', 'Nada, cuerpo completo']], r.reparto, 'Qué se repite')}`
    : n >= 4 ? `<h2 class="titulo-seccion">Tus 2 días de pierna</h2>${tarjetas('dias_pierna', [['foco', 'Separados', 'Glúteo y femoral un día, cuádriceps y glúteo el otro'], ['mezclados', 'Mezclados', 'Pierna completa los dos días']], r.dias_pierna, conGluteo ? 'foco' : null)}
      ${n <= 5 ? `<h2 class="titulo-seccion">Tus 2 días de tren superior</h2>${tarjetas('dias_torso', [['foco', 'Separados', 'Empuje un día (pecho, hombro, tríceps), tirón el otro (espalda, bíceps)'], ['mezclados', 'Mezclados', 'Torso completo los dos días']], r.dias_torso, null)}` : ''}` : '';
  const noPuedo = r.dias_no_puedo || [];
  $('app').innerHTML = `<div id="vista-miplan" class="mp-sub ts">
    <button type="button" class="volver" id="ts-volver">${icono('flecha', 'icono flecha-atras')} ${volverA}</button>
    <h1>Cambiar mi semana</h1>
    <h2 class="titulo-seccion">Días por semana</h2>${segmento('dias_meta', OPCIONES_DIAS(R()).map(x => [x, String(x)]), n, 'Días por semana')}
    <h2 class="titulo-seccion">Minutos por día</h2>${segmento('duracion_min', OPCIONES_MIN(R()).map(x => [x, x]), String(r.duracion_min || 60), 'Minutos por día')}
    ${reparto}
    <h2 class="titulo-seccion">Así queda</h2>
    <div id="ts-previa" aria-live="polite">${hayCambios() ? '<p class="pequeno suave">Calculando…</p>' : '<p class="pequeno suave">Cambia algo y aquí ves tu semana nueva.</p>'}</div>
    <details class="extra ts-mas"><summary>Más: días que casi nunca puedes</summary>
      <div class="ts-pills" role="group" aria-label="Días que casi nunca puedes">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-ts-nopuedo="${d}" aria-pressed="${noPuedo.includes(d)}">${DIA[d]}</button>`).join('')}</div></details>
    <div class="ts-barra"><button type="button" class="boton primario" id="ts-usar" disabled>Sin cambios</button></div>
  </div>`;
  const repintar = () => { const y = scrollY; vistaTuSemana(ir, { desde, nueva: false }); scrollTo(0, y); };
  $('ts-volver').onclick = () => { cambios = {}; desde === 'perfil' ? ir('perfil') : ir('miplan'); };
  document.querySelectorAll('[data-ts-campo]').forEach(b => b.onclick = () => {
    const campo = b.dataset.tsCampo, v = campo === 'dias_meta' ? Number(b.dataset.v) : b.dataset.v;
    cambios = { ...cambios, [campo]: v };
    repintar();
  });
  document.querySelectorAll('[data-ts-nopuedo]').forEach(b => b.onclick = () => {
    const d = Number(b.dataset.tsNopuedo), ya = ahora().dias_no_puedo || [];
    cambios = { ...cambios, dias_no_puedo: ya.includes(d) ? ya.filter(x => x !== d) : [...ya, d].sort() };
    repintar();
    document.querySelector('.ts-mas')?.setAttribute('open', '');
  });
  if (hayCambios()) {
    const estado = E, pedida = JSON.stringify(cambios);
    // Un instante después de pintar, para que el toque responda al tiro; si ya se tocó otra cosa, esta cuenta quedó vieja.
    setTimeout(() => {
      const caja = $('ts-previa');
      if (!caja || E !== estado || JSON.stringify(cambios) !== pedida) return;
      const p = previa(), boton = $('ts-usar');
      if (!p?.plan || p.plan.bloqueado || p.bloqueado) {
        caja.innerHTML = `<div class="aviso alerta">${esc(p?.mensaje || p?.plan?.mensaje || 'Así no puedo armar tu semana. Prueba con otra opción.')}</div>`;
        return;
      }
      const dias = semanaQueViene(p), t = textoCambioReparto(p.cambio), lunes = p.lunes || p.plan.inicio;
      caja.innerHTML = `<ul class="ts-dias">${dias.map(d => `<li${d.nuevo ? ' class="nuevo"' : ''}><span class="ts-d">${esc(DIA[diaDe(d.fecha)])}</span><span class="ts-t"><strong>${esc(d.foco)}${d.nuevo ? ' <em class="ts-nuevo">Nuevo</em>' : ''}</strong><small>${esc(d.ejs.join(', '))}</small></span></li>`).join('')}</ul>
        ${t ? `<p class="pequeno ts-porque">${esc(t.porque)}</p>` : ''}<p class="pequeno suave">Desde el ${esc(DIA_LARGO[diaDe(lunes)])} ${esc(fechaCorta(lunes))}. Lo que ya anotaste no cambia.</p>`;
      boton.disabled = false;
      boton.textContent = `Usar desde el ${DIA_LARGO[diaDe(lunes)]} ${fechaCorta(lunes)}`;
    }, 30);
  }
  $('ts-usar').addEventListener('click', ev => usar(ev.currentTarget, ir, desde));
  mostrarMensaje();
}

/** Guarda las respuestas y rehace el plan desde el lunes, sin otra confirmación (la pantalla ya mostró cómo queda). */
async function usar(boton, ir, desde) {
  if (!armarPlanFn || boton.disabled) return;
  boton.disabled = true;
  const antes = structuredClone(R()), firmaAntes = E.firmaPlan, estado = E;
  guardarRespuestas({ ...R(), ...cambios });
  cambios = {};
  await armarPlanFn({
    repartoVisto: true, alAvanzar: boton.isConnected ? avanceEnBoton(boton) : async () => {},
    alTerminar: texto => {
      ir(desde === 'perfil' ? 'perfil' : 'miplan');
      // Deshacer vuelve al plan de antes y también a las respuestas de antes, así Perfil no dice que cambiaste algo.
      ofrecerDeshacer(texto || 'Tu semana cambió.', { alCambiar: () => {
        if (E !== estado) return;
        guardarRespuestas(antes); E.firmaPlan = firmaAntes; guardar();
        ir(desde === 'perfil' ? 'perfil' : 'miplan');
      } });
    },
  });
}

function guardarRespuestas(nuevas) {
  E.respuestas = nuevas; subirRespuestas(nube);
}

/** El día de una sesión de pierna o de tren superior que se puede cambiar (58), o null. */
export const zonaDelDia = d => (PIERNA.has(d?.plantilla) ? 'pierna' : TORSO.has(d?.plantilla) ? 'torso' : null);

/**
 * 58: tocar un día. Una hoja corta con las dos formas de esos días; cada opción dice cómo queda ese día y el otro.
 * Se aplica al tiro, como en la 57, con Deshacer.
 */
export function cambiarQueEntrenas(fecha, ir, volver) {
  const d = E.plan?.dias?.find(x => x.fecha === fecha), zona = zonaDelDia(d);
  if (!zona) return;
  const campo = zona === 'pierna' ? 'dias_pierna' : 'dias_torso';
  const opciones = [['foco', 'Separados'], ['mezclados', zona === 'pierna' ? 'Pierna completa los dos días' : 'Torso completo los dos días']].map(([v, nombre]) => {
    const p = (() => { try { return previaFn?.({ [campo]: v }); } catch { return null; } })();
    const dias = semanaQueViene(p).filter(x => (p.plan.dias.find(y => y.fecha === x.fecha)?.plantilla && zonaDelDia(p.plan.dias.find(y => y.fecha === x.fecha)) === zona));
    const detalle = dias.length ? dias.map(x => `${DIA_LARGO[diaDe(x.fecha)]}: ${x.foco.toLowerCase()}`).join('; ') : '';
    return { valor: v, nombre: v === 'foco' ? (zona === 'pierna' ? 'Separar los días de pierna' : 'Separar empuje y tirón') : nombre, detalle, icono: icono(v === 'foco' ? 'cambiar' : 'calendario') };
  });
  const actual = R()[campo];
  abrirHoja({
    titulo: `¿Qué entrenas el ${DIA_LARGO[diaDe(fecha)]}?`, volver,
    nota: 'Cuenta desde el lunes que viene. Esta semana sigue igual.',
    opciones: opciones.map(o => ({ ...o, nombre: o.valor === actual ? `${o.nombre} (como ahora)` : o.nombre })),
    alElegir: v => {
      if (v === actual) return;
      cambios = { [campo]: v };
      const falso = document.createElement('button');
      usar(falso, ir, 'miplan').catch(() => avisar('No pude cambiar tu semana. Prueba de nuevo.'));
    },
  });
}

/** La sección Tu semana de Perfil abre esta pantalla cuando ya hay un plan (el cuestionario sigue para armar el primero). */
export const abreTuSemana = seccion => seccion === 'tiempo' && Boolean(E.plan?.dias?.length) && !E.plan.libre && !E.plan.bloqueado;
export const _paraPruebas = { resumenSemana, semanaQueViene, zonaDelDia };
