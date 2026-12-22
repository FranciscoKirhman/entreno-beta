// Validación (vista 64 y su vista Algoritmo, Francisco las eligió el 22 de diciembre de 2026). Una pantalla solo para
// leer, en Mi plan, Ajustes del plan, sección Más: explica cómo decide Entreno y en qué estudios se basa cada decisión.
// Tiene dos vistas:
// - Algoritmo: lo que pasa, en el orden real del código (armar el plan, cada sesión, cada semana y bloque, Cami). Cada
//   paso enlaza las decisiones que aplica.
// - Por tema: los 12 temas, cada uno con qué hace el algoritmo y sus decisiones (otras opciones, qué dicen los
//   estudios, por qué la elegimos, estado, nivel de evidencia y papers).
// El contenido está en contenido/validacion.json y se pide recién al abrir. Nada de esto cambia el plan.
import { esc, $ } from './comun.js';
import { icono } from './iconos.js';
import { resumenValidacion, papersDe, decisionDeRef } from '../nucleo/validacion.js';

let datosCache = null;
const datos = () => (datosCache ||= fetch('../contenido/validacion.json').then(r => {
  if (!r.ok) throw new Error('No se pudo cargar Validación');
  return r.json();
}).catch(e => { datosCache = null; throw e; }));

// La vista elegida y el tema abierto siguen al volver.
let vista = 'algoritmo';

const SIGNO = { validado: '✓', parcial: '◐', sin_estudios: '○' };
const estadoHtml = (d, D) => `<span class="val-estado val-${d.estado}"><span aria-hidden="true">${SIGNO[d.estado]}</span>${esc(D.estados[d.estado])}</span>`;
const nivelHtml = (d, D) => `<span class="val-nivel" title="${esc(D.niveles[d.nivel])}">Evidencia ${esc(d.nivel)}</span>`;
const volverHtml = (texto, id) => `<button type="button" class="volver" id="${id}">${icono('flecha', 'icono flecha-atras')} ${texto}</button>`;

function papersHtml(d, D) {
  const ps = papersDe(d, D);
  if (!ps.length) return '<p class="pequeno suave val-sin">Sin estudios: es una decisión de la app.</p>';
  return `<ul class="val-papers">${ps.map(p => `<li${p.retractado ? ' class="retractado"' : ''}><a href="${esc(p.url)}" target="_blank" rel="noopener"><strong>${esc(p.cita)}</strong><span>${esc(p.hallazgo)}</span><em>${p.retractado ? 'Retractado: no se usa como respaldo' : 'Ver estudio'}</em></a></li>`).join('')}</ul>`;
}

const decisionHtml = (d, D, id) => `<article class="tarjeta val-decision" id="${id}">
  <h3>${esc(d.titulo)}</h3>
  <div class="val-marcas">${estadoHtml(d, D)}${nivelHtml(d, D)}</div>
  <dl>
    <dt>Otras opciones</dt><dd>${esc(d.alternativas)}</dd>
    <dt>Qué dicen los estudios</dt><dd>${esc(d.estudios)}</dd>
    <dt>Por qué lo decidimos</dt><dd>${esc(d.por_que)}</dd>
  </dl>
  ${papersHtml(d, D)}
</article>`;

function resumenHtml(D) {
  const r = resumenValidacion(D);
  const tramo = (k, color) => `<i style="width:${(r[k] / r.decisiones) * 100}%;background:var(--${color})"></i>`;
  return `<section class="tarjeta val-resumen">
    <strong>${r.decisiones} decisiones del algoritmo</strong>
    <div class="val-barra" role="img" aria-label="${r.validado} validadas, ${r.parcial} validadas en parte, ${r.sin_estudios} sin estudios">${tramo('validado', 'good')}${tramo('parcial', 'warning')}${tramo('sin_estudios', 'ink-muted')}</div>
    <p class="pequeno">${SIGNO.validado} ${r.validado} validadas · ${SIGNO.parcial} ${r.parcial} validadas en parte · ${SIGNO.sin_estudios} ${r.sin_estudios} sin estudios</p>
    <p class="pequeno suave">Ninguna decisión va contra los estudios. Validado en parte quiere decir que los estudios respaldan la dirección, pero el número exacto lo eligió la app.</p>
    <details class="val-niveles"><summary>Qué significa el nivel de evidencia</summary>
      <dl>${Object.entries(D.niveles).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    </details>
  </section>`;
}

function algoritmoHtml(D) {
  return D.flujo.map((etapa, i) => `<section class="val-etapa">
    <h2 class="titulo-seccion">${i + 1}. ${esc(etapa.titulo)}</h2>
    <p class="pequeno suave">${esc(etapa.cuando)}</p>
    <ol class="val-flujo">${etapa.pasos.map(s => `<li><p>${esc(s.texto)}</p>${s.decisiones.length ? `<div class="val-enlaces">${s.decisiones.map(ref => {
      const d = decisionDeRef(ref, D);
      return d ? `<button type="button" class="chip val-chip val-${d.estado}" data-val-tema="${d.tema}" data-val-decision="${d.indice}"><span aria-hidden="true">${SIGNO[d.estado]}</span>${esc(d.titulo)}</button>` : '';
    }).join('')}</div>` : ''}</li>`).join('')}</ol>
  </section>`).join('');
}

function temasHtml(D) {
  return `<div class="mp-lista val-temas">${D.pasos.map((t, i) => {
    const v = t.decisiones.filter(d => d.estado === 'validado').length;
    return `<button type="button" class="mp-fila" data-val-tema="${i}"><span class="val-num">${i + 1}</span><span class="mp-texto"><span>${esc(t.titulo)}</span><small>${t.decisiones.length} decisiones · ${v} validadas</small></span>${icono('flecha', 'icono mp-flecha')}</button>`;
  }).join('')}</div>`;
}

/** Validación: la pantalla principal, con las dos vistas. */
export async function vistaValidacion(ir, { tema = null, decision = null } = {}) {
  $('app').innerHTML = `<div id="vista-miplan" class="mp-sub val">${volverHtml('Ajustes del plan', 'mp-volver')}<h1>Validación</h1><p class="pequeno suave">Cargando…</p></div>`;
  $('mp-volver').onclick = () => ir('miplan', { panel: 'ajustes' });
  let D;
  try { D = await datos(); } catch {
    $('vista-miplan').querySelector('.pequeno').textContent = 'No se pudo abrir Validación. Revisa la conexión y vuelve a intentarlo.';
    return;
  }
  if (tema != null && D.pasos[tema]) return vistaTema(ir, D, tema, decision);
  const pintar = () => {
    $('app').innerHTML = `<div id="vista-miplan" class="mp-sub val">${volverHtml('Ajustes del plan', 'mp-volver')}
      <h1>Validación</h1>
      <p>Cómo decide Entreno tu plan y en qué estudios se basa cada decisión. Es solo para leer: nada de esto cambia tu plan.</p>
      ${resumenHtml(D)}
      <div class="segmentos val-vistas" role="tablist" aria-label="Cómo verlo">${[['algoritmo', 'Algoritmo'], ['temas', 'Por tema']].map(([v, t]) => `<button type="button" role="tab" data-val-vista="${v}" aria-selected="${v === vista}">${t}</button>`).join('')}</div>
      ${vista === 'algoritmo' ? `<p class="pequeno suave">Lo que pasa, en el orden en que lo hace la app. Toca una decisión para ver por qué y sus estudios.</p>${algoritmoHtml(D)}` : temasHtml(D)}
      <p class="pequeno suave val-pie">Revisado contra el código el ${esc(D.revisado.split('-').reverse().join('/'))}.</p>
    </div>`;
    const raiz = $('vista-miplan');
    $('mp-volver').onclick = () => ir('miplan', { panel: 'ajustes' });
    raiz.querySelectorAll('[data-val-vista]').forEach(b => b.onclick = () => { vista = b.dataset.valVista; const y = scrollY; pintar(); scrollTo(0, y); });
    raiz.querySelectorAll('[data-val-tema]').forEach(b => b.onclick = () => {
      const d = b.dataset.valDecision;
      vistaTema(ir, D, Number(b.dataset.valTema), d == null ? null : Number(d));
    });
  };
  pintar();
}

/** Un tema: qué hace el algoritmo y sus decisiones. Con `decision`, baja hasta esa decisión. */
function vistaTema(ir, D, i, decision = null) {
  const t = D.pasos[i], sig = D.pasos[i + 1];
  $('app').innerHTML = `<div id="vista-miplan" class="mp-sub val">${volverHtml('Validación', 'val-volver')}
    <p class="pequeno suave val-paso">Tema ${i + 1} de ${D.pasos.length}</p>
    <h1>${esc(t.titulo)}</h1>
    <section class="tarjeta val-hace"><h2>Qué hace el algoritmo</h2><p>${esc(t.hace)}</p></section>
    <h2 class="titulo-seccion">Las decisiones y por qué</h2>
    ${t.decisiones.map((d, j) => decisionHtml(d, D, `val-d-${j}`)).join('')}
    ${sig ? `<button type="button" class="boton fila-boton val-siguiente" data-val-siguiente>Siguiente: ${esc(sig.titulo)} ${icono('flecha', 'icono mp-flecha')}</button>` : ''}
  </div>`;
  $('val-volver').onclick = () => vistaValidacion(ir);
  $('vista-miplan').querySelector('[data-val-siguiente]')?.addEventListener('click', () => vistaTema(ir, D, i + 1));
  const destino = decision != null ? $(`val-d-${decision}`) : null;
  if (destino) destino.scrollIntoView({ block: 'start' }); else scrollTo(0, 0);
}
