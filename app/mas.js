import { validarRespaldo } from '../nucleo/respaldo.js';
import { htmlMedicion, completarMedicion } from './medicion.js';
// Vista Más: cuenta, ajustar con tu IA (copiar y pegar o conexión directa), importar un plan escrito y reiniciar.
import { E, guardar, reiniciar, empezarDeNuevo, R, D, esc, $, indice, hoy, cambiarPlan, fechaCorta, respaldo, restaurar, chk, mostrarMensaje, unidadPeso, modoEjemplo, activarCuenta, recuperarCopia, resumenLocal, traerPerfilLocal, revisionTrasladoLocal, cuentaRecuperada, cuentaVaciaParaTraslado, avisar, asegurarExtras } from './comun.js';
import { esExportacionHevy, importarParaTelefono } from '../nucleo/hevy-csv.js';
import { importarOtraApp } from '../nucleo/otras-apps.js';
import { lectorPesos, juntarPesos } from '../nucleo/salud-apple.js';
import { datoCambiado } from './datos-nube.js';
import { claveHevy, ultimaHevy, guardarClaveHevy, sincronizarHevy } from './hevy-auto.js';
import { soporte, configAvisos, cambiarAvisos, activarAvisos, notificar, enlaceCalendario } from './avisos.js';
import { CONFIG } from './config.js';
import { conexionIAHtml, enlazarConexionIA } from './conexion-ia.js';
import { entrenadorHtml, enlazarEntrenador } from './entrenador-alumno.js';
import { iaCopiarHtml, enlazarIACopiar } from './ia-copiar.js';
import { validarPlan } from '../nucleo/validador.js';
import { leerPlanTexto, calendarizar } from '../nucleo/importar-plan.js';
import { listarFotosLocales, guardarFotoLocal, restaurarFotosAtomicas } from './fotos-local.js';
import { historialDeEjemplo } from '../nucleo/historial-ejemplo.js';
import * as nube from './nube.js';
import { pintarProveedores } from './cuenta-ui.js';
import { encendidaDisponible, actualizarPantalla } from './pantalla.js';
import { estadoVistaMas, organizarMas } from './mas-paneles.js';

/** Tema elegido en este teléfono: 'auto' (como el teléfono), 'claro' u 'oscuro'. index.html lo aplica al abrir. */
// Color de acento, como los 8 de OpenGym: se guarda en este teléfono y se aplica antes de pintar (index.html).
const ACENTOS = [['naranjo', 'Naranjo'], ['azul', 'Azul'], ['verde', 'Verde'], ['turquesa', 'Turquesa'], ['morado', 'Morado'], ['rosado', 'Rosado'], ['rojo', 'Rojo'], ['amarillo', 'Amarillo']];
function acentoElegido() { try { return localStorage.getItem('entreno-acento') || 'naranjo'; } catch { return 'naranjo'; } }
function elegirAcento(a) {
  try { localStorage.setItem('entreno-acento', a); } catch { /* sin almacenamiento: dura hasta cerrar */ }
  if (a === 'naranjo') delete document.documentElement.dataset.acento; else document.documentElement.dataset.acento = a;
}
function temaElegido() {
  try { const t = localStorage.getItem('entreno-tema'); return t === 'claro' || t === 'oscuro' ? t : 'auto'; } catch { return 'auto'; }
}
function elegirTema(t) {
  try { if (t === 'auto') localStorage.removeItem('entreno-tema'); else localStorage.setItem('entreno-tema', t); } catch { /* sin almacenamiento: vale solo hasta cerrar */ }
  const poner = () => { if (t === 'auto') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = t; };
  // El cambio de claro a oscuro se funde en vez de saltar, donde el navegador lo permite.
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(poner); else poner();
}

/** Versión de prueba: volver a hacer el cuestionario y el historial de ejemplo. */
function pruebaHtml() {
  const hay = E.sesiones.some(x => x.origen === 'ejemplo');
  return `<section class="tarjeta destacada" data-mas-panel="prueba">
    <h3>Versión de prueba</h3>
    <p class="pequeno suave">Tus respuestas y registros se conservan al abrir. Puedes revisar el cuestionario sin borrar tu historial.${hay ? ' El historial de Progreso es de ejemplo: inventado, para probar.' : ''}</p>
    <div class="fila-botones"><button type="button" class="boton primario" id="prueba-de-nuevo">Hacer el cuestionario de nuevo</button>
      <button type="button" class="boton" id="prueba-ejemplo" ${modoEjemplo ? '' : 'disabled'}>${hay ? 'Quitar el historial de ejemplo' : 'Cargar historial de ejemplo'}</button></div>
  </section>`;
}

export function vistaMas(ir, { armarPlan, sincronizarAlEntrar, panel = null }) {
  const estadoMas = estadoVistaMas();
  if (!panel && estadoMas?.panel === 'respaldo') estadoMas.panel = null;
  $('app').innerHTML = `<div id="vista-mas">
    <h1>Perfil</h1>
    ${CONFIG.modoPrueba ? pruebaHtml() : ''}
    <section class="tarjeta" id="cuenta">${cuentaHtml()}</section>
    ${instalada() ? '' : `<section class="tarjeta" data-mas-panel="instalar"><h3>Instalarla en el teléfono</h3>
      <p class="pequeno"><strong>iPhone:</strong> en Safari, botón Compartir y "Agregar a pantalla de inicio".<br><strong>Android:</strong> en Chrome, menú ⋮ e "Instalar app".<br>Queda con su ícono y abre sin señal en el gimnasio.</p></section>`}

    <section class="tarjeta" id="recordatorios">${recordatoriosHtml()}</section>

    <section class="tarjeta" data-mas-panel="pantalla">
      <h3>Unidades</h3>
      <div class="fila-unidad"><span>Peso</span><div class="segmentos" role="group" aria-label="Unidad de peso">${['kg', 'lb'].map(u => `<button type="button" data-unidad="${u}" aria-pressed="${unidadPeso() === u}">${u}</button>`).join('')}</div></div>
      <p class="pequeno suave">Todo se guarda en kilos; en libras se muestra redondeado a media libra. Distancia y medidas del cuerpo se suman cuando la app las registre.</p>
      <div class="fila-unidad"><span>Esfuerzo</span><div class="segmentos" role="group" aria-label="Cómo anotar el esfuerzo de cada serie">${[['rpe', 'RPE'], ['rir', 'RIR']].map(([v, t]) => `<button type="button" data-escala-esfuerzo="${v}" aria-pressed="${(R().escala_esfuerzo === 'rir' ? 'rir' : 'rpe') === v}">${t}</button>`).join('')}</div></div>
      <p class="pequeno suave">RPE va de 6 a 10, con medios: 8,5 es que quizás salían 2 más. RIR cuenta las repeticiones que quedaban: 2 es que salían 2 más. Se guardan los dos, así puedes cambiar cuando quieras.</p>
      <div class="fila-unidad"><span>Mancuernas</span><div class="segmentos" role="group" aria-label="Qué peso anotas en los ejercicios con dos mancuernas">${[['mano', 'Cada una'], ['par', 'El par']].map(([v, t]) => `<button type="button" data-mancuernas="${v}" aria-pressed="${(R().mancuernas === 'par' ? 'par' : 'mano') === v}">${t}</button>`).join('')}</div></div>
      <p class="pequeno suave">Con dos de 12 kg, "Cada una" es anotar 12 y "El par", 24. Elige la forma en que ya lo anotas: lo anotado antes no se convierte. Con el par, el peso sube de a 4 kg (2 por mano); con una sola mancuerna, como en la sentadilla goblet, va su peso.</p>
    </section>

    <section class="tarjeta" id="pantalla">
      <h3>Pantalla</h3>
      <div class="fila-unidad"><span>Tema</span><div class="segmentos" role="group" aria-label="Tema">${[['auto', 'Auto'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([v, t]) => `<button type="button" data-elegir-tema="${v}" aria-pressed="${temaElegido() === v}">${t}</button>`).join('')}</div></div>
      <div class="fila-unidad fila-acento"><span>Color</span><div class="acentos" role="group" aria-label="Color de la app">${ACENTOS.map(([v, t]) => `<button type="button" class="acento acento-${v}" data-elegir-acento="${v}" aria-pressed="${acentoElegido() === v}" aria-label="${t}"></button>`).join('')}</div></div>
      <label class="pequeno casilla"><input type="checkbox" id="pantalla-encendida"${chk(E.pantallaEncendida !== false)}> Mantener la pantalla encendida mientras entrenas</label>
      <p class="pequeno suave">Auto sigue al teléfono. La pantalla queda encendida desde la primera serie marcada hasta guardar la sesión${encendidaDisponible() ? '' : ' (este navegador no lo permite)'}.</p>
    </section>

    <section class="tarjeta" id="conexiones">${conexionesHtml()}</section>

    <section class="tarjeta" data-mas-panel="respaldo">
      <h3>Respaldo</h3>
      <p class="pequeno">Descarga un respaldo para conservar una copia de lo anotado en este teléfono. Las series todavía en curso y las fotos locales pueden no estar en la cuenta.</p>
      ${E.consentimientos.fotos_progreso ? '<label class="pequeno casilla"><input type="checkbox" id="respaldo-fotos" checked> Incluir mis fotos de progreso (el archivo pesa más)</label>' : ''}
      <div class="fila-botones"><button type="button" class="boton" id="descargar-respaldo">Descargar respaldo</button>
        <label class="boton">Restaurar un respaldo<input type="file" id="archivo-respaldo" accept="application/json,.json" hidden></label></div>
      <div id="estado-respaldo"></div>
    </section>

    <section class="tarjeta" id="tu-ia">${iaCopiarHtml()}</section>

    <section class="tarjeta" id="conectar-ia">${conexionIAHtml()}</section>

    <section class="tarjeta" data-mas-panel="entrenador" id="entrenador">${entrenadorHtml()}</section>

    <section class="tarjeta" data-mas-panel="importar">
      <h3>Importar un plan que ya tengo</h3>
      <p class="pequeno">Pega el plan que te dio tu entrenador o que tienes anotado. Una línea por ejercicio, con series × repeticiones. Los días se marcan con "Lunes", "Día 1", etc.</p>
      <textarea id="plan-texto" aria-label="Plan para importar" rows="8" placeholder="Lunes: Pierna&#10;Sentadilla 4x8 80kg&#10;Hip thrust 3x10 a 12 RIR 2&#10;&#10;Miércoles: Torso&#10;Press banca 4x6 a 8&#10;Jalón al pecho 3x10"></textarea>
      <label class="pequeno">Semanas a agendar <input type="number" id="plan-semanas" min="1" max="12" value="4" inputmode="numeric"></label>
      <div class="fila-botones"><button type="button" class="boton" id="importar">Revisar</button></div>
      <div id="resultado-importar"></div>
    </section>

    <section class="tarjeta" data-mas-panel="plan">
      <h3>Tu plan</h3>
      <p class="pequeno suave">El plan, sus ajustes y compartirlo están en la pestaña Mi plan.</p>
      <div class="fila-botones"><button type="button" class="boton primario" id="perfil">Completar mi perfil</button></div>
      <div class="fila-botones"><button type="button" class="boton" id="borrar-local">Borrar todo de este teléfono</button></div>
    </section>
    ${CONFIG.modoPrueba ? `<section class="tarjeta" data-mas-panel="prueba"><h3>Rendimiento en este teléfono</h3>${htmlMedicion()}</section>` : ''}
    <p class="pequeno suave">Versión ${esc(CONFIG.version)}</p>
  </div>`;
  completarMedicion();
  enlazarCuenta(ir, sincronizarAlEntrar);
  $('prueba-de-nuevo')?.addEventListener('click', () => { empezarDeNuevo(); ir('cuestionario'); });
  $('prueba-ejemplo')?.addEventListener('click', () => {
    if (!modoEjemplo) return;
    const hay = E.sesiones.some(x => x.origen === 'ejemplo');
    E.sesiones = hay ? E.sesiones.filter(x => x.origen !== 'ejemplo') : [...E.sesiones, ...historialDeEjemplo(hoy(), indice)];
    E.sinEjemplo = hay;
    E.mensaje = hay ? 'Saqué el historial de ejemplo.' : 'Cargué 8 semanas de historial de ejemplo.';
    guardar();
    vistaMas(ir, { armarPlan, sincronizarAlEntrar });
  });
  enlazarRecordatorios();
  // RPE o RIR y las mancuernas viajan con la cuenta junto a los ajustes de la sesión (app/datos-nube.js).
  document.querySelectorAll('[data-escala-esfuerzo]').forEach(b => b.onclick = () => { R().escala_esfuerzo = b.dataset.escalaEsfuerzo; E.mensaje = `Esfuerzo en ${b.dataset.escalaEsfuerzo === 'rir' ? 'RIR (repeticiones en reserva)' : 'RPE (de 6 a 10)'}.`; datoCambiado('ajustes_sesion'); vistaMas(ir, { armarPlan, sincronizarAlEntrar }); }, ir);
  document.querySelectorAll('[data-mancuernas]').forEach(b => b.onclick = () => { R().mancuernas = b.dataset.mancuernas; E.mensaje = b.dataset.mancuernas === 'par' ? 'Mancuernas: anotas el peso del par.' : 'Mancuernas: anotas el peso de cada una.'; datoCambiado('ajustes_sesion'); vistaMas(ir, { armarPlan, sincronizarAlEntrar }); }, ir);
  document.querySelectorAll('[data-unidad]').forEach(b => b.onclick = () => { R().unidad = b.dataset.unidad; E.mensaje = `Peso en ${b.dataset.unidad === 'lb' ? 'libras' : 'kilos'}.`; guardar(); vistaMas(ir, { armarPlan, sincronizarAlEntrar }); }, ir);
  enlazarConexiones(() => vistaMas(ir, { armarPlan, sincronizarAlEntrar }));
  document.querySelectorAll("[data-elegir-acento]").forEach(b => b.onclick = () => {
    elegirAcento(b.dataset.elegirAcento);
    document.querySelectorAll("[data-elegir-acento]").forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  });
  // data-elegir-tema y no data-tema: <html data-tema> es el que pinta el tema.
  document.querySelectorAll('[data-elegir-tema]').forEach(b => b.onclick = () => {
    elegirTema(b.dataset.elegirTema);
    document.querySelectorAll('[data-elegir-tema]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  });
  $('pantalla-encendida').onchange = ev => { E.pantallaEncendida = ev.target.checked; guardar(); actualizarPantalla(); };
  enlazarIACopiar(ir);
  enlazarConexionIA(async () => { await sincronizarAlEntrar({ forzar: true }); vistaMas(ir, { armarPlan, sincronizarAlEntrar }); }, ir);
  enlazarEntrenador(ir);
  $('importar').onclick = () => {
    const imp = leerPlanTexto($('plan-texto').value, indice);
    const out = $('resultado-importar');
    if (!imp.dias.length) { out.innerHTML = '<div class="aviso alerta">No encontré ejercicios. Cada ejercicio necesita series × repeticiones, por ejemplo "Sentadilla 4x8".</div>'; return; }
    const lunes = (() => { const d = new Date(hoy() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7)); return d.toISOString().slice(0, 10); })();
    const plan = calendarizar(imp, { inicio: lunes, semanas: Number($('plan-semanas').value) || 4, noPuedo: R().dias_no_puedo || [], indice });
    const v = validarPlan(plan, { derivados: D(), respuestas: R(), indice, hoy: hoy() });
    out.innerHTML = `<p class="pequeno">Desde el ${esc(fechaCorta(lunes))}:</p>
      <ul class="pequeno">${imp.dias.map(d => `<li><strong>${esc(d.titulo)}</strong>: ${d.ejercicios.map(e => e.ejercicio_id ? esc(indice.porId.get(e.ejercicio_id).nombre) : `<span class="chip descartado">¿${esc(e.nombre)}?</span>`).join(', ')}</li>`).join('')}</ul>
      ${imp.revisar.length ? `<div class="aviso ojo">No reconocí ${imp.revisar.length} ejercicio(s). Escríbelos de otra forma o pregúntale al coach; mientras, quedan fuera.</div>` : ''}
      ${v.errores.length ? `<div class="aviso alerta">${esc(v.errores.map(e => e.mensaje).join(' '))}</div>` : ''}
      ${v.ok ? '<button type="button" class="boton primario" id="aplicar-importado">Usar este plan</button>' : ''}`;
    $('aplicar-importado')?.addEventListener('click', async () => { await cambiarPlan(plan, 'Plan importado y agendado.', nube); ir('semana'); });
  };
  $('descargar-respaldo').onclick = async ev => {
    const boton = ev.currentTarget, estado = $('estado-respaldo');
    const nombre = `entreno-respaldo-${hoy()}.json`;
    let fotos = [];
    if ($('respaldo-fotos')?.checked) {
      boton.disabled = true; estado.innerHTML = '<p class="pequeno">Preparando las fotos…</p>';
      try { fotos = await fotosParaRespaldo(); }
      catch (e) { estado.innerHTML = `<div class="aviso alerta">No pude leer las fotos (${esc(e.message)}). Desmarca "Incluir mis fotos" para descargar el resto.</div>`; boton.disabled = false; return; }
      finally { boton.disabled = false; }
    }
    const texto = JSON.stringify(respaldo(fotos));
    estado.innerHTML = `<p class="pequeno">Respaldo listo: ${esc(megas(texto.length))}${fotos.length ? `, con ${fotos.length} foto${fotos.length === 1 ? '' : 's'}` : ''}.</p>`;
    const archivo = new File([texto], nombre, { type: 'application/json' });
    // En el teléfono, compartir deja guardarlo en Archivos, Drive o mandarlo por correo; en el computador, se descarga.
    if (navigator.canShare?.({ files: [archivo] })) {
      try { await navigator.share({ files: [archivo], title: 'Respaldo de Entreno' }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(archivo);
    estado.insertAdjacentHTML('beforeend', `<a class="enlace" href="${url}" download="${nombre}">Guardar ${esc(nombre)}</a>`);
  };
  $('archivo-respaldo').onchange = async ev => {
    const f = ev.target.files[0]; if (!f) return;
    const out = $('estado-respaldo');
    let r;
    if (f.size > 100000000) { out.innerHTML = '<div class="aviso alerta">Ese respaldo supera los 100 MB. No cambié tus datos. Usa un respaldo sin fotos y conserva las imágenes por separado.</div>'; return; }
    try { r = JSON.parse(await f.text()); restaurarValido(r); }
    catch (e) { out.innerHTML = `<div class="aviso alerta">${esc(e.message.startsWith('Ese archivo') ? e.message : 'No pude leer ese archivo. Elige un respaldo descargado desde esta app.')}</div>`; return; }
    if (nube.conectado() || modoEjemplo) { out.innerHTML = '<div class="aviso alerta">Para restaurar tus datos personales, vuelve a tu perfil local y sal de tu cuenta. El respaldo no se envía al servidor.</div>'; return; }
    let anterior;
    try { anterior = respaldo(await fotosParaRespaldo()); }
    catch { out.innerHTML = '<div class="aviso alerta">No pude preparar la copia anterior con tus fotos. No cambié tus datos.</div>'; return; }
    const urlAnterior = URL.createObjectURL(new Blob([JSON.stringify(anterior)], { type: 'application/json' }));
    const nFotos = r.fotos?.length || 0;
    out.innerHTML = `<div class="aviso ojo">Respaldo del ${esc(fechaCorta(r.creado.slice(0, 10)))}. Reemplaza tu perfil y registros, y suma ${nFotos} fotos. Primero guarda tu copia anterior.</div>
      <a class="boton" id="copia-anterior" href="${urlAnterior}" download="entreno-antes-restaurar.json">Descargar copia anterior</a>
      <button type="button" class="boton primario" id="confirmar-respaldo" disabled>Restaurar</button>`;
    $('copia-anterior').onclick = () => { $('confirmar-respaldo').disabled = false; };
    $('confirmar-respaldo').onclick = async ev => {
      ev.currentTarget.disabled = true;
      let estadoCambiado = false;
      try {
        const fotos = await Promise.all((r.fotos || []).map(async f => ({ id: f.id, fecha: f.fecha, angulo: f.angulo, blob: await (async () => { const blob = await (await fetch(f.datos)).blob(); const imagen = await createImageBitmap(blob); imagen.close(); return blob; })() })));
        await asegurarExtras(); // el respaldo puede traer ejercicios del banco ampliado
        await restaurarFotosAtomicas(fotos, () => { restaurar(r); estadoCambiado = true; });
        E.mensaje = `Respaldo restaurado, con ${fotos.length} fotos.`;
        guardar(); ir(E.plan ? 'hoy' : 'inicio');
        URL.revokeObjectURL(urlAnterior);
      } catch (e) {
        let recuperado = true;
        if (estadoCambiado) { try { restaurar(anterior); } catch { recuperado = false; } }
        out.insertAdjacentHTML('beforeend', `<div class="aviso alerta">No pude completar la restauración. ${recuperado ? 'Conservé tus datos anteriores.' : 'Usa la copia anterior descargada para recuperar tus datos.'} ${esc(e.message)}</div>`);
      }
    };
  };
  $('perfil').onclick = () => ir('perfil');
  $('borrar-local').onclick = ev => {
    const b = ev.currentTarget;
    if (!b.dataset.confirmar) { b.dataset.confirmar = '1'; b.textContent = 'Toca de nuevo para borrar todo de este teléfono'; return; }
    reiniciar(); ir('inicio');
  };
  organizarMas({ estado: estadoMas, ir, repintar: () => vistaMas(ir, { armarPlan, sincronizarAlEntrar }) });
  if (panel) $('vista-mas')?.dispatchEvent(new CustomEvent('abrir-ajuste-mas', { detail: panel }));
  mostrarMensaje();
}

// La hora en formato de 24 horas, cada media hora (informe del usuario nuevo: el reloj del iPhone mostraba a. m. y p. m.).
// Una hora guardada que no cae en la media hora se agrega tal cual para no cambiarla sin querer.
function horasHtml(actual) {
  const horas = Array.from({ length: 38 }, (_, i) => `${String(5 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
  if (actual && !horas.includes(actual)) horas.push(actual), horas.sort();
  return horas.map(h => `<option value="${h}"${h === actual ? ' selected' : ''}>${h}</option>`).join('');
}

function recordatoriosHtml() {
  const s = soporte(), c = configAvisos();
  const activos = c.activos && s.permiso === 'granted';
  const puede = s.hay && !(s.ios && !s.instalada) && s.permiso !== 'denied';
  const estado = s.ios && !s.instalada ? '<div class="aviso ojo">En iPhone, los avisos solo funcionan con la app instalada en la pantalla de inicio: en Safari, botón Compartir y "Agregar a pantalla de inicio". Después ábrela desde su ícono y actívalos aquí.</div>'
    : !s.hay ? '<div class="aviso ojo">Este navegador no permite avisos. Usa el calendario, más abajo.</div>'
      : s.permiso === 'denied' ? `<div class="aviso ojo">Los avisos están bloqueados. ${s.ios ? 'Actívalos en Ajustes → Notificaciones → Entreno B.' : 'Actívalos en los permisos del sitio (el ícono junto a la dirección) o en los ajustes de la app.'}</div>`
        : activos ? '<div class="aviso bien">Avisos activos en este teléfono.</div>' : '';
  return `<h3>Recordatorios</h3>
    <p class="pequeno">Te avisa de la sesión del día y de tus suplementos a su hora.</p>
    ${estado}
    <div class="opciones-aviso">
      <div class="opcion"><input type="checkbox" id="av-entrenar"${chk(c.entrenar)}><div><label for="av-entrenar">La sesión del día</label>
        <p class="pequeno suave">1 hora antes si la sesión tiene hora; si no, a las <select id="av-hora" aria-label="Hora del aviso de la sesión">${horasHtml(c.horaEntreno)}</select></p></div></div>
      <div class="opcion"><input type="checkbox" id="av-sup"${chk(c.suplementos)}><div><label for="av-sup">Suplementos</label>
        <p class="pequeno suave">A la hora de cada uno${E.suplementos.length ? '' : ' (se agregan en Mi plan)'}.</p></div></div>
    </div>
    ${puede || activos ? `<div class="fila-botones">${activos ? '<button type="button" class="boton" id="av-probar">Probar un aviso</button><button type="button" class="boton" id="av-apagar">Apagar avisos</button>' : '<button type="button" class="boton primario" id="av-activar">Activar avisos</button>'}</div>` : ''}
    <p class="pequeno suave">Para que suenen aunque la app esté cerrada, agrégalos a tu calendario.</p>
    <details class="av-detalle"><summary class="pequeno">Por qué</summary><p class="pequeno suave">El teléfono no puede abrir la app a una hora fija: estos avisos llegan con la app abierta (en Android, también un rato después de cerrarla). Si cambias el plan o los suplementos, vuelve a agregarlos al calendario.</p></details>
    ${E.plan?.dias ? `<div class="fila-botones">${enlaceCalendario()}</div>${s.ios ? '' : '<p class="pequeno suave">En Android, si tu calendario no abre el archivo, impórtalo en calendar.google.com → Configuración → Importar.</p>'}` : ''}
    <p class="pequeno" id="av-estado"></p>`;
}

function enlazarRecordatorios() {
  const repintar = () => { $('recordatorios').innerHTML = recordatoriosHtml(); enlazarRecordatorios(); };
  $('av-entrenar').onchange = e => { cambiarAvisos({ entrenar: e.target.checked }); repintar(); };
  $('av-sup').onchange = e => { cambiarAvisos({ suplementos: e.target.checked }); repintar(); };
  $('av-hora').onchange = e => { if (e.target.value) { cambiarAvisos({ horaEntreno: e.target.value }); repintar(); } };
  $('av-activar')?.addEventListener('click', async () => {
    const permiso = await activarAvisos();
    repintar();
    if (permiso === 'granted') notificar('Avisos activos', 'Así te va a avisar Entreno.', 'prueba').catch(() => {});
    else $('av-estado').textContent = 'No se activaron: el teléfono no dio permiso.';
  });
  $('av-probar')?.addEventListener('click', () => notificar('Entreno', 'Así se ven tus avisos.', 'prueba').catch(e => { $('av-estado').textContent = `No se pudo mostrar el aviso: ${e.message}`; }));
  $('av-apagar')?.addEventListener('click', () => { cambiarAvisos({ activos: false }); repintar(); });
}

const megas = bytes => (bytes < 1e5 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1).replace('.', ',')} MB`);
const aDataUrl = blob => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(r.error); r.readAsDataURL(blob); });

/** Fotos de progreso para el respaldo: las de este teléfono o, con cuenta, las de la cuenta. */
async function fotosParaRespaldo() {
  const lista = nube.conectado() ? await nube.listarFotos() : await listarFotosLocales();
  const out = [];
  for (const f of lista) {
    const blob = f.blob || await fetch(f.url).then(x => { if (!x.ok) throw new Error(`foto del ${f.fecha}: ${x.status}`); return x.blob(); });
    out.push({ id: String(f.id), fecha: f.fecha, angulo: f.angulo || null, datos: await aDataUrl(blob) });
  }
  return out;
}

/** Guarda una foto del respaldo (en este teléfono o, con cuenta, en la cuenta). Solo acepta imágenes. */
async function restaurarFoto(f) {
  if (typeof f?.datos !== 'string' || !/^data:image\/(jpeg|png|webp|heic|heif|gif);base64,/.test(f.datos) || !/^\d{4}-\d{2}-\d{2}$/.test(f.fecha || '')) return false;
  const blob = await (await fetch(f.datos)).blob();
  const archivo = new File([blob], `${f.fecha}.${blob.type.split('/')[1].replace('jpeg', 'jpg')}`, { type: blob.type });
  if (nube.conectado()) await nube.subirFoto({ fecha: f.fecha, angulo: f.angulo, archivo });
  else await guardarFotoLocal({ id: f.id, fecha: f.fecha, angulo: f.angulo, archivo }); // mismo id: restaurar dos veces no duplica
  return true;
}

// ── Conexiones con otras apps ───────────────────────────────────────────────
const ICONOS = {
  hevy: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  ia: '<path d="M12 3.5l1.8 4.7 4.7 1.8-4.7 1.8L12 16.5l-1.8-4.7L5.5 10l4.7-1.8z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  salud: '<path d="M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3c0 5.4-7.5 10-7.5 10z"/>',
};
const icono = n => `<span class="icono-app" aria-hidden="true"><svg viewBox="0 0 24 24">${ICONOS[n]}</svg></span>`;

function conexionesHtml() {
  const importadas = E.sesiones.filter(s => s.origen === 'hevy');
  const ultima = importadas.map(s => s.fecha).sort().at(-1);
  return `<h3>Conexiones</h3>
    <ul class="conexiones">
      <li>
        <div class="cab-conexion">${icono('hevy')}<strong>Hevy</strong><label class="accion-conexion">Importar<input type="file" id="archivo-hevy" accept=".csv,text/csv" hidden></label></div>
        <p class="pequeno suave">Trae tu historial de Hevy: la app lo usa para "la vez anterior" y para partir el plan con tus pesos reales. En Hevy: Perfil → Ajustes → Exportar e importar datos → Exportar entrenamientos; guarda el archivo y elígelo aquí.</p>
        ${importadas.length ? `<p class="pequeno">Importadas: ${importadas.length} ${importadas.length === 1 ? 'sesión' : 'sesiones'} (la última, ${esc(fechaCorta(ultima))}). <button type="button" class="enlace" id="quitar-hevy">Quitar lo importado</button></p>` : ''}
        <details class="extra"${claveHevy() ? ' open' : ''}><summary>Con Hevy Pro, que entren solas</summary>
          <p class="pequeno suave">Con la clave de la API de Hevy (en Hevy: Ajustes, Desarrollador), al abrir la app se traen tus entrenamientos nuevos, sin exportar el archivo. La clave queda solo en este teléfono: no va en el respaldo ni a tu cuenta.</p>
          ${claveHevy() ? `<p class="pequeno">Clave guardada.${ultimaHevy() ? ` Última revisión: ${esc(new Date(ultimaHevy()).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(/\./g, ''))}.` : ''}</p>
            <div class="fila-botones"><button type="button" class="boton" id="hevy-traer">Traer ahora</button><button type="button" class="enlace" id="hevy-quitar-clave">Quitar la clave</button></div>`
          : `<form id="form-hevy-clave" class="fila-chat"><input type="password" id="hevy-clave" autocomplete="off" placeholder="Clave de la API de Hevy" aria-label="Clave de la API de Hevy" required><button type="submit" class="boton primario">Guardar y traer</button></form>`}
        </details>
        <div id="estado-hevy"></div>
      </li>
      <li>
        <div class="cab-conexion">${icono('hevy')}<strong>Strong o FitNotes</strong><label class="accion-conexion">Importar<input type="file" id="archivo-otra-app" accept=".csv,text/csv" hidden></label></div>
        <p class="pequeno suave">Trae tu historial desde otra app. En Strong: Perfil → Ajustes → Exportar datos. En FitNotes: Ajustes → Copia de seguridad → Exportar CSV. Los ejercicios que no calzan con el banco quedan con su nombre.</p>
        <div id="estado-otra-app"></div>
      </li>
      <li>
        <div class="cab-conexion">${icono('salud')}<strong>Apple Salud: tu peso</strong><label class="accion-conexion">Importar<input type="file" id="archivo-salud" accept=".xml,text/xml,application/xml" hidden></label></div>
        <p class="pequeno suave">Trae tu peso a Medidas del cuerpo. En el iPhone: app Salud → tu foto → Exportar todos los datos de salud; en Archivos, toca el .zip para abrirlo y elige export.xml. Se lee en el teléfono; solo se guarda el peso, un valor por día, sin reemplazar el que anotaste.</p>
        <div id="estado-salud"></div>
      </li>
      <li>
        <div class="cab-conexion">${icono('ia')}<strong>ChatGPT y Claude</strong><a class="accion-conexion" href="#tu-ia">Usar ahora</a></div>
        <p class="pequeno suave">Tu IA arma o ajusta el plan y la app lo revisa con sus reglas antes de guardarlo. Copiando y pegando funciona sin cuenta; la conexión directa con ChatGPT requiere una cuenta.</p>
      </li>
    </ul>`;
}

function enlazarConexiones(repintar) {
  $('archivo-hevy').onchange = async ev => {
    const archivo = ev.target.files[0];
    if (!archivo) return;
    const out = $('estado-hevy');
    const texto = await archivo.text();
    if (!esExportacionHevy(texto)) { out.innerHTML = '<div class="aviso alerta">Ese archivo no es la exportación de entrenamientos de Hevy (workout_data.csv).</div>'; return; }
    let r;
    await asegurarExtras();
    try { r = importarParaTelefono(texto, indice, E.sesiones); }
    catch (e) { out.innerHTML = `<div class="aviso alerta">No pude leer el archivo: ${esc(e.message)}</div>`; return; }
    E.sesiones.push(...r.nuevas);
    E.sesiones.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
    E.mensaje = r.nuevas.length ? `Importé ${r.nuevas.length} ${r.nuevas.length === 1 ? 'sesión' : 'sesiones'} de Hevy${r.total > r.nuevas.length ? ` (las otras ${r.total - r.nuevas.length} ya estaban)` : ''}.` : 'Esas sesiones ya estaban importadas.';
    if (r.sinCatalogo.length) E.mensaje += ` ${r.sinCatalogo.length} ejercicio${r.sinCatalogo.length === 1 ? '' : 's'} no calza${r.sinCatalogo.length === 1 ? '' : 'n'} con el catálogo y no cuenta${r.sinCatalogo.length === 1 ? '' : 'n'} para "la vez anterior": ${r.sinCatalogo.slice(0, 4).join(', ')}${r.sinCatalogo.length > 4 ? '…' : ''}.`;
    guardar(); repintar();
  };
  // Strong o FitNotes por archivo (nucleo/otras-apps.js), como permite OpenGym.
  $('archivo-otra-app').onchange = async ev => {
    const archivo = ev.target.files[0];
    if (!archivo) return;
    const out = $('estado-otra-app');
    let r;
    await asegurarExtras(); // los nombres del banco ampliado también se reconocen
    try { r = importarOtraApp(await archivo.text(), indice, E.sesiones, { unidad: unidadPeso() }); }
    catch (e) { out.innerHTML = `<div class="aviso alerta">${esc(e.message)}</div>`; return; }
    E.sesiones.push(...r.nuevas);
    E.sesiones.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
    E.mensaje = r.nuevas.length ? `Importé ${r.nuevas.length} ${r.nuevas.length === 1 ? 'sesión' : 'sesiones'} de ${r.nombre}${r.total > r.nuevas.length ? ` (las otras ${r.total - r.nuevas.length} ya estaban)` : ''}.` : `Esas sesiones de ${r.nombre} ya estaban importadas.`;
    if (r.sinCatalogo.length) E.mensaje += ` ${r.sinCatalogo.length} ejercicio${r.sinCatalogo.length === 1 ? '' : 's'} no calza${r.sinCatalogo.length === 1 ? '' : 'n'} con el banco: ${r.sinCatalogo.slice(0, 4).join(', ')}${r.sinCatalogo.length > 4 ? '…' : ''}.`;
    guardar(); repintar();
  };
  // Peso desde Apple Salud: el export.xml se lee por partes (puede pesar cientos de MB).
  $('archivo-salud').onchange = async ev => {
    const archivo = ev.target.files[0];
    if (!archivo) return;
    const out = $('estado-salud');
    if (!E.consentimientos.medidas_cuerpo) { out.innerHTML = '<div class="aviso ojo">Primero acepta guardar tus medidas en Progreso → Medidas del cuerpo: el peso es un dato de salud.</div>'; return; }
    out.innerHTML = '<p class="pequeno suave" role="status">Leyendo el archivo…</p>';
    try {
      const lector = lectorPesos(), leer = archivo.stream().pipeThrough(new TextDecoderStream()).getReader();
      for (let x = await leer.read(); !x.done; x = await leer.read()) lector.agregar(x.value);
      const pesos = lector.pesos();
      if (!pesos.length) { out.innerHTML = '<div class="aviso ojo">No encontré registros de peso en ese archivo. Revisa que sea export.xml de Apple Salud.</div>'; return; }
      const r = juntarPesos(E.medidas || [], pesos);
      E.medidas = r.medidas;
      datoCambiado('medidas_cuerpo');
      E.mensaje = r.nuevos ? `Traje ${r.nuevos} ${r.nuevos === 1 ? 'día' : 'días'} de peso desde Apple Salud. Lo ves en Progreso → Medidas.` : 'Esos pesos ya estaban.';
      guardar(); repintar();
    } catch (e) { out.innerHTML = `<div class="aviso alerta">No pude leer el archivo: ${esc(e.message)}</div>`; }
  };
  // Hevy por la API: guardar la clave, traer ahora o quitarla.
  const traer = async (boton, { nueva = false } = {}) => {
    const out = $('estado-hevy');
    if (boton) boton.disabled = true;
    out.innerHTML = '<p class="pequeno suave" role="status">Trayendo de Hevy…</p>';
    try {
      const r = await sincronizarHevy();
      E.mensaje = r.nuevas.length ? `Llegaron ${r.nuevas.length === 1 ? '1 sesión' : `${r.nuevas.length} sesiones`} de Hevy.` : 'No había sesiones nuevas en Hevy.';
      if (r.sinCatalogo.length) E.mensaje += ` ${r.sinCatalogo.length} ejercicio${r.sinCatalogo.length === 1 ? '' : 's'} no calza${r.sinCatalogo.length === 1 ? '' : 'n'} con el catálogo: ${r.sinCatalogo.slice(0, 4).join(', ')}${r.sinCatalogo.length > 4 ? '…' : ''}.`;
      const aviso = E.mensaje; E.mensaje = null;
      guardar(); repintar(); avisar(aviso);
    } catch (e) {
      if (nueva) guardarClaveHevy(null); // una clave que no funcionó no se guarda
      out.innerHTML = `<div class="aviso alerta">${esc(e.message)}</div>`; if (boton) boton.disabled = false;
    }
  };
  $('form-hevy-clave')?.addEventListener('submit', ev => { ev.preventDefault(); guardarClaveHevy($('hevy-clave').value); traer(ev.submitter, { nueva: true }); });
  $('hevy-traer')?.addEventListener('click', ev => traer(ev.currentTarget));
  $('hevy-quitar-clave')?.addEventListener('click', () => { guardarClaveHevy(null); E.mensaje = 'Quité la clave de Hevy. Lo ya traído se queda.'; guardar(); repintar(); });
  $('quitar-hevy')?.addEventListener('click', ev => {
    const b = ev.currentTarget;
    if (!b.dataset.confirmar) { b.dataset.confirmar = '1'; b.textContent = 'Toca de nuevo para quitarlo'; return; }
    E.sesiones = E.sesiones.filter(s => s.origen !== 'hevy');
    E.mensaje = 'Quité lo importado de Hevy. Lo anotado en la app sigue igual.';
    guardar(); repintar();
  });
}

/** Ya abierta como app instalada (no en una pestaña del navegador). */
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** Revisa que un archivo sea un respaldo antes de ofrecer restaurarlo (restaurar() vuelve a revisar). */
function restaurarValido(r) {
  validarRespaldo(r, new Set(indice.porId.keys()));
}

function cuentaHtml() {
  if (!nube.hay()) return E.errorAccesoCuenta ? `<h3>Cuenta</h3><p class="aviso alerta" role="alert">${esc(E.errorAccesoCuenta)}</p><p class="pequeno">Vuelve a abrir Entreno para pedir otro acceso. Tu perfil local se conserva.</p>` : '<h3>Versión de prueba</h3><p class="pequeno">Todo lo que anotas queda guardado solo en este teléfono. Las cuentas, la sincronización y la IA del coach llegan con la beta.</p>';
  const revision = nube.conectado() && cuentaVaciaParaTraslado() && resumenLocal().perfil ? revisionTrasladoLocal() : null;
  if (nube.conectado()) return `<h3>Cuenta</h3><p>Entraste como <strong class="correo-cuenta">${esc(nube.correo())}</strong>. Tu plan y tus sesiones guardadas se sincronizan con esta cuenta.</p>
    ${R().demo_privada ? '<p class="pequeno">Demo privada con historial importado. El cuestionario es ficticio y las pruebas de interfaz no son entrenamientos reales.</p>' : ''}
    <p class="pequeno">El historial guardado se recupera en tus otros dispositivos. Las series todavía en curso permanecen en este teléfono hasta guardar la sesión. Las fotos y documentos locales se conservan por separado.</p>
    <button type="button" class="boton" id="sincronizar">Sincronizar ahora</button><p id="estado-sincronizacion" role="status"></p>
    ${revision ? `<div class="aviso ojo"><strong>Tu perfil sigue en este teléfono</strong><p class="pequeno">${cuentaRecuperada(nube.usuarioId()) ? 'La cuenta está vacía. Revisa el traslado y confírmalo para ver tu plan en otros dispositivos.' : 'Primero toca Sincronizar ahora para comprobar si la cuenta tiene datos.'} Tu perfil local conserva ${resumenLocal().sesiones} sesiones.</p>${revision.ok ? '' : `<p class="pequeno" role="alert">${esc(revision.mensaje)}</p><button type="button" class="boton" id="completar-local">Completar mi perfil local</button><p class="pequeno">Vuelves al perfil de este teléfono. Después entra de nuevo con tu cuenta para revisar el traslado.</p>`}</div><button type="button" class="boton primario" id="copiar-local" ${cuentaRecuperada(nube.usuarioId()) && revision.ok ? '' : 'disabled'}>Revisar traslado del perfil local</button>` : ''}
    <div class="fila-botones"><button type="button" class="boton" id="descargar">Descargar mis datos</button><button type="button" class="boton" id="salir">Salir</button></div>
    <div class="fila-botones"><button type="button" class="boton" id="borrar-cuenta">Borrar mi cuenta</button></div><div id="datos-descargados"></div>`;
  return `<h3>Entrar o crear tu cuenta</h3><p class="pequeno">Con tu cuenta, tu plan y tus sesiones quedan guardados y el coach con IA te responde. Entra con Google o recibe un acceso por correo, sin contraseña. Si es tu primera vez, la cuenta se crea sola.</p>
    <div class="cuenta-proveedores" data-proveedores></div>
    <form id="form-correo" class="fila-chat"><input type="email" id="correo" required placeholder="tu@correo.cl" autocomplete="email" aria-label="Correo"><button type="submit" class="boton primario">Mandar acceso</button></form>
    <button type="button" class="enlace" id="ya-tengo-codigo">Ya tengo un código</button>
    <form id="form-codigo" class="fila-chat" hidden><input type="text" id="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="Código del correo" aria-label="Código"><button type="submit" class="boton primario">Entrar</button></form>
    <p class="${E.errorAccesoCuenta ? 'aviso alerta' : 'pequeno'}" id="estado-cuenta" role="${E.errorAccesoCuenta ? 'alert' : 'status'}">${esc(E.errorAccesoCuenta || '')}</p>`;
}

function enlazarCuenta(ir, sincronizarAlEntrar) {
  pintarProveedores();
  $('completar-local')?.addEventListener('click', async ev => {
    const b = ev.currentTarget, estado = E, usuario = nube.usuarioId();
    b.disabled = true;
    try {
      await nube.salir();
      if (E !== estado || nube.usuarioId()) return;
      activarCuenta(); await recuperarCopia(); ir('perfil');
    } catch (e) { if (E === estado && (!nube.usuarioId() || nube.usuarioId() === usuario)) b.textContent = `No pude volver al perfil local: ${e.message}. Reintenta.`; }
    finally { b.disabled = false; }
  });
  $('ya-tengo-codigo')?.addEventListener('click', () => {
    if (!$('correo').reportValidity()) return;
    $('form-codigo').hidden = false;
    $('codigo').focus();
  });
  $('sincronizar')?.addEventListener('click', async ev => {
    const b = ev.currentTarget, estado = E, usuario = nube.usuarioId(), salida = $('estado-sincronizacion');
    const vigente = () => E === estado && nube.usuarioId() === usuario && $('estado-sincronizacion') === salida;
    b.disabled = true; salida.textContent = 'Sincronizando…';
    const trasladoInicial = $('copiar-local');
    if (trasladoInicial) { trasladoInicial.disabled = true; delete trasladoInicial.dataset.confirmar; trasladoInicial.textContent = 'Revisar traslado del perfil local'; }
    try { const resultado = await sincronizarAlEntrar({ forzar: true }); if (vigente()) {
      salida.textContent = resultado.mensaje;
      const traslado = $('copiar-local');
      if (traslado) traslado.disabled = !resultado.completa || !cuentaRecuperada(usuario) || !cuentaVaciaParaTraslado() || !revisionTrasladoLocal().ok;
    } }
    catch (e) { if (vigente()) salida.textContent = `No pude sincronizar: ${e.message}. Tus datos del teléfono se conservan.`; }
    finally { if (vigente()) b.disabled = false; }
  });
  $('copiar-local')?.addEventListener('click', async ev => {
    const b = ev.currentTarget;
    if (!cuentaRecuperada(nube.usuarioId()) || !cuentaVaciaParaTraslado()) { delete b.dataset.confirmar; b.textContent = 'Recupera esta cuenta con Sincronizar ahora antes de revisar el traslado.'; return; }
    const permisos = revisionTrasladoLocal();
    if (!permisos.ok) { delete b.dataset.confirmar; delete b.dataset.usuario; b.textContent = permisos.mensaje; return; }
    if (!b.dataset.confirmar) { b.dataset.confirmar = '1'; b.dataset.usuario = nube.usuarioId(); b.textContent = `Confirmar traslado a ${nube.correo()}: perfil y ${resumenLocal().sesiones} sesiones, sin fotos ni documentos`; return; }
    if (b.dataset.usuario !== nube.usuarioId()) { delete b.dataset.confirmar; b.textContent = 'La cuenta cambió. Vuelve a revisar el traslado.'; return; }
    let estado = E;
    const usuario = nube.usuarioId(), vigente = () => E === estado && nube.usuarioId() === usuario;
    b.disabled = true;
    try {
      const revision = await sincronizarAlEntrar({ forzar: true });
      if (!vigente()) return;
      if (!revision.completa || !cuentaRecuperada(usuario) || !cuentaVaciaParaTraslado()) {
        delete b.dataset.confirmar;
        E.mensaje = !revision.completa ? revision.mensaje : 'La cuenta ya tiene datos. Se conservan ambas copias y el traslado necesita revisión.';
        guardar(); ir('mas'); return;
      }
      const permisosActuales = revisionTrasladoLocal();
      if (!permisosActuales.ok) { delete b.dataset.confirmar; delete b.dataset.usuario; b.textContent = permisosActuales.mensaje; return; }
      traerPerfilLocal(usuario); estado = E;
      const resultado = await sincronizarAlEntrar();
      if (!vigente()) return;
      E.mensaje = resultado.completa ? 'Perfil enviado a la cuenta. Se conserva la copia local; las fotos y documentos no se trasladaron.' : `El perfil se copió a este teléfono para el traslado. ${resultado.mensaje} Las fotos y documentos no se trasladaron.`;
      guardar(); ir(resultado.completa && E.plan ? 'hoy' : 'mas');
    } catch (e) { if (vigente()) { E.mensaje = `No pude completar el traslado: ${e.message}. La copia local se conserva. Reintenta la sincronización.`; guardar(); ir('mas'); } }
    finally { b.disabled = false; }
  });
  $('form-correo')?.addEventListener('submit', async ev => {
    ev.preventDefault();
    const boton = ev.currentTarget.querySelector('button[type="submit"]'), estado = E, usuario = nube.usuarioId(), salida = $('estado-cuenta');
    const vigente = () => E === estado && nube.usuarioId() === usuario && $('estado-cuenta') === salida;
    if (boton.disabled) return;
    boton.disabled = true;
    try { await nube.pedirCodigo($('correo').value.trim()); if (!vigente()) return; delete E.errorAccesoCuenta; guardar(); $('form-codigo').hidden = false; salida.className = 'pequeno'; salida.setAttribute('role', 'status'); salida.textContent = 'Revisa el correo para entrar en este dispositivo. Si trae un código, escríbelo aquí; si trae un enlace, ábrelo en este mismo navegador.'; $('codigo').focus(); }
    catch (e) { if (vigente()) salida.textContent = `No se pudo mandar el acceso: ${e.message}`; }
    finally { boton.disabled = false; }
  });
  $('form-codigo')?.addEventListener('submit', async ev => {
    ev.preventDefault();
    const origen = E, salida = $('estado-cuenta');
    try { await nube.verificarCodigo($('correo').value.trim(), $('codigo').value); }
    catch (e) { if (E === origen && $('estado-cuenta') === salida) salida.textContent = `El código no funcionó: ${e.message}`; return; }
    if (E !== origen) return;
    activarCuenta(nube.usuarioId());
    const estado = E, usuario = nube.usuarioId(), vigente = () => E === estado && nube.usuarioId() === usuario;
    try { await sincronizarAlEntrar(); if (!vigente()) return; E.mensaje = `Entraste como ${nube.correo()}.`; } // si quedó algo pendiente, lo dice la campanita
    catch (e) { if (!vigente()) return; E.mensaje = `Entraste, pero no pude sincronizar: ${e.message}. Reintenta en Perfil.`; }
    guardar(); ir(E.plan ? 'hoy' : 'mas', E.plan ? undefined : { panel: 'cuenta' });
  });
  $('salir')?.addEventListener('click', async () => { await nube.salir(); activarCuenta(); await recuperarCopia(); E.mensaje = 'Saliste de tu cuenta. Volviste al perfil local. La copia de la cuenta se conserva por separado.'; guardar(); ir('mas'); });
  $('descargar')?.addEventListener('click', async () => {
    const d = await nube.descargarDatos();
    const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }));
    $('datos-descargados').innerHTML = `<a class="enlace" href="${url}" download="mis-datos-entreno.json">Guardar el archivo con tus datos</a>`;
  });
  $('borrar-cuenta')?.addEventListener('click', async ev => {
    const b = ev.currentTarget;
    if (!b.dataset.confirmar) { b.dataset.confirmar = '1'; b.textContent = 'Toca de nuevo: se borra tu cuenta y todo lo guardado en ella'; return; }
    await nube.borrarCuenta(); activarCuenta(); await recuperarCopia(); E.mensaje = 'La cuenta del servidor fue borrada. El perfil local se conserva; las copias descargadas no se borran automáticamente.'; guardar(); ir('mas');
  });
}
