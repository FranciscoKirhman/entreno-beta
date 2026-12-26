// Check-in semanal: unas preguntas opcionales de la semana, cómo te fue en cada ejercicio y cuánto sube, se mantiene
// o baja la carga de la semana siguiente (nucleo/semanal.js). Antes de la descarga, si te estás recuperando bien,
// ofrece alargar el bloque (nucleo/alargar-bloque.js). Nada cambia hasta que la persona confirma.
import { E, guardar, R, K, esc, $, hoy, indice, fechaCorta, cambiarPlan, peso, seriesTexto, mostrarSemana, aKilos, enUnidad, unidadPeso, numero, coma, avisar } from './comun.js';
import { semanaParaCheckin, proponerCheckin, aplicarCheckin } from '../nucleo/semanal.js';
import * as nube from './nube.js';
import { esAsistido } from '../nucleo/catalogo.js';
import { lugaresDe } from '../nucleo/motor-plan.js';
import { criteriosAlargar, alargarBloque } from '../nucleo/alargar-bloque.js';
import { nuevaMedida, agregarMedida } from '../nucleo/medidas.js';
import { datoCambiado } from './datos-nube.js';
import { abrirHoja } from './hoja.js';
import { revisarSemanaSiToca, mandarAlCoach } from './coach-ui.js';
import { loQueSeRepite } from '../nucleo/sesion-a-medias.js';

const kg = peso;
const claveDe = semana => `${E.plan.inicio}|${semana}`;

/** Fechas con al menos una serie anotada (terminada o marcada como hecha). */
function entrenadas() {
  const f = new Set(E.sesiones.map(s => s.fecha));
  for (const [fecha, porEj] of Object.entries(E.registro)) if (Object.values(porEj).some(l => (l || []).some(x => x?.hecho))) f.add(fecha);
  return f;
}

/** Qué semana toca revisar ahora (o null). La usan Hoy y Semana para mostrar el aviso. */
export function estadoCheckin() {
  if (!E.plan?.dias?.length) return null;
  const hechos = {};
  for (const k of Object.keys(E.checkins || {})) if (k.startsWith(`${E.plan.inicio}|`)) hechos[k.split('|')[1]] = true;
  return semanaParaCheckin(E.plan, hoy(), { hechos, entrenadas: entrenadas() });
}

/** Tarjeta corta para Hoy y Semana. `siempre`: también cuando todavía no toca (se puede adelantar) o ya se hizo. */
export function avisoCheckin(siempre = false) {
  const s = estadoCheckin();
  if (!s || (!siempre && (s.hecho || !s.toca))) return '';
  if (s.hecho) return `<section class="tarjeta fila-resumen"><span class="pequeno">✓ Check-in de la semana ${s.semana} hecho.</span><button type="button" class="enlace" data-ir-checkin="${s.semana}">Revisarlo</button></section>`;
  const texto = s.atrasado ? `Te faltó revisar la semana ${s.semana}. Hazlo antes de tu primera sesión de esta semana: así la carga parte bien.`
    : s.toca ? 'Revisa cómo te fue en cada ejercicio y confirma cuánto sube la próxima semana. Toma un minuto.'
      : `Se abre después de tu última sesión de la semana (${fechaCorta(s.ultima)}). Si quieres, puedes adelantarlo.`;
  return `<section class="tarjeta${s.toca ? ' destacada' : ''}"><h3>Check-in de la semana ${s.semana}</h3><p class="pequeno">${esc(texto)}</p>
    <div class="fila-botones"><button type="button" class="boton${s.toca ? ' primario' : ''}" data-ir-checkin="${s.semana}">${s.toca ? 'Hacer el check-in' : 'Adelantarlo'}</button></div></section>`;
}

const entradaPara = semana => ({ plan: E.plan, semana, sesiones: E.sesiones, registro: E.registro, notas: E.notas, indice, lugar: lugaresDe(R())[0], checkin: K });

function propuestaTexto(it) {
  const rango = `${it.reps_min} a ${it.reps_max} reps`;
  // En los asistidos el peso es la ayuda: subir de nivel es bajar la ayuda.
  if (esAsistido(indice.porId.get(it.ejercicio_id))) {
    if (it.accion === 'subir_carga') return `Baja la ayuda a ${kg(it.carga_kg)}`;
    if (it.accion === 'bajar_carga') return `Sube la ayuda a ${kg(it.carga_kg)}`;
    if (it.accion === 'mantener' && it.carga_kg) return `Misma ayuda: ${kg(it.carga_kg)}`;
  }
  switch (it.accion) {
    case 'subir_carga': return `Sube a ${kg(it.carga_kg)}${it.reps_max !== it.antes.reps_max ? ` · ${rango}` : ''}`;
    case 'bajar_carga': return `Baja a ${kg(it.carga_kg)}`;
    case 'subir_reps': return it.carga_kg ? `${kg(it.carga_kg)} · hasta ${it.reps_max} reps` : `Sube a ${rango}`;
    case 'subir_reps_dentro': return `${it.carga_kg ? kg(it.carga_kg) : 'Mismo peso'} · 1 repetición más`;
    default: return it.carga_kg ? `Se mantiene en ${kg(it.carga_kg)}` : 'Se mantiene';
  }
}

/** "50 kg × 12, 12, 11 · llegaste al fallo" */
const hechasTexto = hechas => seriesTexto(hechas) + (hechas.some(s => s.rir === 0) ? ' · llegaste al fallo' : '');

const ETIQUETA = { subir: 'Sube', mantener: 'Mantiene', bajar: 'Baja' };

// Las preguntas de la semana (contenido/checkin.json): todas opcionales. Energía, sueño y estrés deciden si se ofrece
// alargar el bloque; las faltas explican la adherencia. Peso y cintura solo con el permiso de las medidas, y van a
// Medidas (no a la tabla de check-ins).
const pregunta = id => K.semanal.preguntas.find(q => q.id === id);
const borradores = {}; // respuestas sin confirmar, por semana (al alargar el bloque se vuelve a dibujar)

function escalaHtml(id, valor) {
  const q = pregunta(id);
  const numeros = Array.from({ length: q.max - q.min + 1 }, (_, i) => q.min + i);
  return `<fieldset class="pregunta-semana"><legend>${esc(q.texto)}</legend>
    <div class="escala-semana">${numeros.map(n => `<label><input type="radio" name="${id}" value="${n}"${Number(valor) === n ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div>
    <div class="escala-extremos pequeno suave"><span>${q.min}: ${esc(q.extremos[0])}</span><span>${q.max}: ${esc(q.extremos[1])}</span></div></fieldset>`;
}
function unaHtml(id, valor, tipo = 'radio') {
  const q = pregunta(id);
  const elegido = v => (tipo === 'radio' ? valor === v : (valor || []).includes(v));
  return `<fieldset class="pregunta-semana"><legend>${esc(q.texto)}</legend>
    <div class="opciones-semana">${q.opciones.map(([v, t]) => `<label><input type="${tipo}" name="${id}" value="${esc(v)}"${elegido(v) ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>`;
}
function preguntasHtml(r, { faltas }) {
  const medir = E.consentimientos?.medidas_cuerpo === true;
  const u = unidadPeso();
  return `<section class="tarjeta preguntas-semana"><h3>Tu semana</h3><p class="pequeno suave">Opcional. Con energía, sueño y estrés la app decide si te conviene alargar el bloque o mantener la descarga.</p>
    ${escalaHtml('energia', r.energia)}
    ${unaHtml('sueno', r.sueno)}
    ${escalaHtml('estres', r.estres)}
    ${faltas ? unaHtml('obstaculos', r.obstaculos, 'checkbox') : ''}
    ${medir ? `<fieldset class="pregunta-semana"><legend>Peso y cintura de esta semana</legend><p class="pequeno suave">Se guardan en Progreso, Medidas, para ver tu tendencia.</p>
      <div class="medidas-semana"><label>Peso (${u})<input type="text" inputmode="decimal" name="peso" value="${esc(r.peso != null ? coma(enUnidad(r.peso)) : '')}" autocomplete="off"></label>
      <label>Cintura (cm)<input type="text" inputmode="decimal" name="cintura" value="${esc(r.cintura != null ? coma(r.cintura) : '')}" autocomplete="off"></label></div></fieldset>` : ''}
  </section>`;
}
function leerRespuestas(form) {
  const d = new FormData(form), n = k => (d.get(k) ? Number(d.get(k)) : null);
  const peso = numero(d.get('peso') || ''), cintura = numero(d.get('cintura') || '');
  return { energia: n('energia'), sueno: d.get('sueno') || null, estres: n('estres'), obstaculos: d.getAll('obstaculos'),
    peso: peso == null ? null : aKilos(peso), cintura };
}
function alargarHtml(c, marcado) {
  if (!c.aplica) return '';
  if (!c.ofrecer) return `<details class="tarjeta alargar-bloque"><summary class="pequeno">¿Alargar el bloque una semana? Por ahora no conviene</summary>
    <ul class="criterios">${c.criterios.map(x => `<li class="${x.ok ? 'si' : 'no'}">${x.ok ? '✓' : '·'} ${esc(x.texto)}</li>`).join('')}</ul></details>`;
  return `<section class="tarjeta destacada alargar-bloque"><h3>Te estás recuperando bien</h3>
    <p class="pequeno">Puedes sumar una semana más de trabajo y dejar la descarga para la semana siguiente. Se cumple todo esto:</p>
    <ul class="criterios">${c.criterios.map(x => `<li class="si">✓ ${esc(x.texto)}</li>`).join('')}</ul>
    <label class="casilla"><input type="checkbox" name="alargar"${marcado ? ' checked' : ''}> Alargar el bloque una semana</label></section>`;
}

export function vistaCheckin(ir, semanaPedida) {
  if (!E.plan || E.plan.bloqueado) return ir('inicio');
  const estado = estadoCheckin();
  const semana = Number(semanaPedida) || estado?.semana;
  if (!semana || !E.plan.dias.some(d => d.semana === semana + 1)) return ir('semana');
  const p = proponerCheckin(entradaPara(semana));
  const hecho = E.checkins?.[claveDe(semana)];
  const conRegistro = p.items.filter(i => i.hechas.length || i.cambia);
  const sinRegistro = p.items.filter(i => !i.hechas.length && !i.cambia);
  const cambian = conRegistro.filter(i => i.cambia && !p.descarga);
  const porDia = [...new Set(conRegistro.map(i => i.plantilla))].map(pl => ({ foco: conRegistro.find(i => i.plantilla === pl).foco, items: conRegistro.filter(i => i.plantilla === pl) }));
  const sesionesHechas = p.dias.filter(d => d.series).length, firmes = p.dias.filter(d => d.firme);
  const fechas = E.plan.dias.filter(d => d.semana === semana).map(d => d.fecha).sort();
  const respuestas = borradores[semana] || hecho?.respuestas || {};
  // Lo que se repite en las sesiones (un ejercicio cambiado por otro, uno agregado): se sugiere, nunca se cambia solo.
  const repite = loQueSeRepite(E.plan, E.sesiones, { hoy: hoy(), marcas: E.marcasPlan || {}, indice, descartadas: E.sugerenciasDescartadas || {} });

  $('app').innerHTML = `<div id="vista-checkin">
    <h1>Check-in semanal</h1>
    <p class="suave pequeno">Semana ${semana} · ${esc(fechaCorta(fechas[0]))} al ${esc(fechaCorta(fechas.at(-1)))}</p>
    ${p.banderas.map(b => `<div class="aviso alerta">${esc(b.mensaje)}</div>`).join('')}
    <section class="tarjeta">
      <p>Hiciste <strong class="num">${sesionesHechas}</strong> de ${p.dias.length} sesiones${firmes.length < p.dias.length ? ` (${firmes.filter(d => d.series).length} de ${firmes.length} firmes)` : ''} y anotaste <strong class="num">${p.series}</strong> series.</p>
      ${conRegistro.length && !p.descarga ? `<p class="pequeno">Para la semana ${p.siguiente}: ${['subir', 'bajar', 'mantener'].map(t => [t, conRegistro.filter(i => i.tipo === t).length]).filter(([, n]) => n).map(([t, n]) => `${n} ${t === 'subir' ? (n === 1 ? 'sube' : 'suben') : t === 'bajar' ? (n === 1 ? 'baja' : 'bajan') : (n === 1 ? 'se mantiene' : 'se mantienen')}`).join(', ')}. Desmarca lo que no quieras cambiar.</p>` : ''}
      ${hecho ? `<p class="pequeno suave">Ya lo hiciste el ${esc(fechaCorta(hecho.fecha))}. Si cambiaste algo de la semana, puedes revisarlo de nuevo.</p>` : ''}
    </section>
    ${p.descarga ? `<div class="aviso ojo">La semana ${p.siguiente} es de descarga: mismos ejercicios, la mitad de las series y más reserva. Las cargas no se cambian; lo de esta semana queda guardado para el próximo bloque.</div>` : ''}
    ${!p.series ? '<div class="aviso ojo">No anotaste series esta semana, así que las cargas se mantienen. Marca cada serie con ✓ en la pestaña Hoy para que la app pueda ajustarlas.</div>' : ''}
    ${repite.length ? `<section class="tarjeta se-repite"><h3>Lo que se repite</h3>${repite.map(x => `<div class="se-repite-item"><p>${esc(x.texto)}</p><div class="fila-botones"><button type="button" class="boton" data-repite-no="${esc(x.clave)}">No, gracias</button><button type="button" class="boton primario" data-repite-si="${esc(x.clave)}">Sí, déjalo</button></div></div>`).join('')}<p class="pequeno suave">Si dices que sí, el coach te muestra cómo quedaría el plan y nada cambia hasta que lo aceptes.</p></section>` : ''}
    <form id="form-checkin">
      ${preguntasHtml(respuestas, { faltas: sesionesHechas < p.dias.length })}
      <div id="oferta-alargar">${alargarHtml(criteriosAlargar(E.plan, p, respuestas), borradores[semana]?.alargar)}</div>
      ${porDia.map(g => `<section class="tarjeta"><h3>${esc(g.foco)}</h3><ul class="ajustes">${g.items.map(it => {
        const marca = it.cambia && !p.descarga;
        return `<li><label class="ajuste${marca ? '' : ' fijo'}">
          ${marca ? `<input type="checkbox" name="aceptar" value="${esc(it.clave)}" checked>` : '<span class="sin-check" aria-hidden="true"></span>'}
          <span class="cuerpo">
            <span class="fila-ajuste"><span class="nombre">${esc(it.nombre)}</span><span class="chip ${it.tipo}">${ETIQUETA[it.tipo]}</span></span>
            <span class="propuesta num">${esc(propuestaTexto(it))}</span>
            ${it.hechas.length ? `<span class="pequeno suave">Hiciste ${esc(hechasTexto(it.hechas))}</span>` : ''}
            <span class="pequeno">${esc(it.motivo)}</span>
          </span></label></li>`;
      }).join('')}</ul></section>`).join('')}
      ${sinRegistro.length ? `<section class="tarjeta"><h3>Sin series anotadas</h3><p class="pequeno suave">Se mantienen: ${esc(sinRegistro.map(i => i.nombre).join(', '))}.</p></section>` : ''}
      <div class="fila-botones">
        <button type="button" class="boton" id="ahora-no">Ahora no</button>
        <button type="submit" class="boton primario" id="aplicar-checkin">${cambian.length ? `Aplicar a la semana ${p.siguiente}` : 'Listo'}</button>
      </div>
    </form>
  </div>`;

  const actualizarBoton = () => {
    const n = document.querySelectorAll('input[name="aceptar"]:checked').length;
    $('aplicar-checkin').textContent = n ? `Aplicar ${n} cambio${n === 1 ? '' : 's'}` : 'Listo, sin cambios';
  };
  if (cambian.length) actualizarBoton();
  $('form-checkin').addEventListener('change', actualizarBoton);
  // La oferta de alargar se recalcula al contestar energía, sueño y estrés.
  $('form-checkin').addEventListener('change', ev => {
    if (!['energia', 'sueno', 'estres'].includes(ev.target.name)) return;
    const marcado = $('form-checkin').querySelector('[name="alargar"]')?.checked;
    $('oferta-alargar').innerHTML = alargarHtml(criteriosAlargar(E.plan, p, leerRespuestas($('form-checkin'))), marcado);
  });
  $('ahora-no').onclick = () => ir('semana');
  document.querySelectorAll('[data-repite-si], [data-repite-no]').forEach(b => b.addEventListener('click', () => {
    const clave = b.dataset.repiteSi || b.dataset.repiteNo, x = repite.find(r => r.clave === clave);
    if (!x) return;
    (E.sugerenciasDescartadas ||= {})[clave] = hoy();
    guardar();
    if (b.dataset.repiteSi) {
      mandarAlCoach({ texto: x.mensaje, modo: 'chat', tipo: 'chat', ejercicioIds: [x.id, x.por].filter(Boolean) });
      ir('coach');
    } else vistaCheckin(ir, semana);
  }));
  $('form-checkin').onsubmit = async ev => {
    ev.preventDefault();
    const respuestasForm = leerRespuestas(ev.target);
    // Peso y cintura van a Medidas (con su permiso), como si se anotaran en Progreso.
    if (E.consentimientos?.medidas_cuerpo === true && (respuestasForm.peso != null || respuestasForm.cintura != null)) {
      const r = nuevaMedida({ peso_kg: respuestasForm.peso, cintura_cm: respuestasForm.cintura }, hoy());
      if (r.error) { avisar(r.error); return; }
      E.medidas = agregarMedida(E.medidas || [], r.medida); datoCambiado('medidas_cuerpo');
    }
    const { peso: _p, cintura: _c, ...respuestasSemana } = respuestasForm;
    if (ev.target.querySelector('[name="alargar"]')?.checked) {
      const plan = alargarBloque(E.plan, semana);
      const desc = plan.dias.filter(d => d.semana === plan.semana_descarga).map(d => d.fecha).sort()[0];
      abrirHoja({
        titulo: 'Alargar el bloque', volver: $('aplicar-checkin'),
        nota: `La semana ${p.siguiente} pasa a ser de trabajo, con los mismos días y ejercicios de esta semana. La descarga queda para la semana ${plan.semana_descarga}${desc ? `, desde el ${fechaCorta(desc)}` : ''}, y el plan pasa de ${E.plan.semanas} a ${plan.semanas} semanas. Después revisas cuánto sube cada carga.`,
        opciones: [{ valor: 'si', clase: 'confirmar', nombre: 'Sí, alargar el bloque' }, { valor: 'no', nombre: 'No, mantener la descarga' }],
        alElegir: async v => {
          if (v !== 'si') return;
          borradores[semana] = { ...respuestasSemana, alargar: false };
          const aviso = await cambiarPlan(plan, `Bloque alargado: la descarga queda para la semana ${plan.semana_descarga}.`, nube);
          if (aviso) avisar(aviso);
          vistaCheckin(ir, semana);
        },
      });
      return;
    }
    delete borradores[semana];
    const aceptar = [...document.querySelectorAll('input[name="aceptar"]:checked')].map(i => i.value);
    const aceptados = p.items.filter(i => aceptar.includes(i.clave));
    const cuenta = t => aceptados.filter(i => i.tipo === t).length;
    const partes = [cuenta('subir') && `${cuenta('subir')} sube${cuenta('subir') === 1 ? '' : 'n'}`, cuenta('bajar') && `${cuenta('bajar')} baja${cuenta('bajar') === 1 ? '' : 'n'}`, cuenta('mantener') && `${cuenta('mantener')} queda${cuenta('mantener') === 1 ? '' : 'n'} con el peso que anotaste`].filter(Boolean);
    const mensaje = aceptar.length ? `Semana ${p.siguiente} ajustada: ${partes.join(', ')}.` : `Check-in de la semana ${semana} listo. La semana ${p.siguiente} queda igual.`;
    E.checkins = { ...(E.checkins || {}), [claveDe(semana)]: { fecha: hoy(), aplicados: aceptar, respuestas: respuestasSemana } };
    if (aceptar.length) {
      const { plan } = aplicarCheckin(entradaPara(semana), aceptar);
      await cambiarPlan(plan, mensaje, nube); // si el servidor no lo acepta, deja su aviso en E.mensaje
    } else { E.mensaje = mensaje; guardar(); }
    if (nube.conectado()) {
      nube.guardarCheckin({ semana, plan_inicio: E.plan.inicio, respuestas: respuestasSemana, banderas: p.banderas.map(b => b.id), series: p.series, sesiones: sesionesHechas,
        cambios: aceptados.map(i => ({ ejercicio_id: i.ejercicio_id, plantilla: i.plantilla, accion: i.accion, regla: i.regla, carga_kg: i.carga_kg, reps_min: i.reps_min, reps_max: i.reps_max })) })
        .catch(e => console.warn('Check-in no guardado en la cuenta', e))
        .finally(() => revisarSemanaSiToca()); // con el check-in en la cuenta, el coach revisa la semana si ya terminó
    }
    mostrarSemana(p.siguiente);
    guardar();
    ir('semana');
  };
}
