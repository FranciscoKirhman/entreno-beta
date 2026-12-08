// Los cambios por aceptar, arriba en Entrenar. Antes solo estaban en el mensaje del Coach o dentro de Perfil, Ajustes, Tu IA,
// y Francisco no encontró cómo aceptar uno (7 de diciembre de 2026). Van en grande y también durante la sesión: escondidos,
// parecía que el cambio no había llegado (8 de diciembre). Aceptar no toca lo anotado hoy (app/propuesta-chat.js).
import { E, guardar, avisar } from './comun.js';
import { propuestaChatHtml, confirmarCambioChat } from './propuesta-chat.js';
import * as nube from './nube.js';
import { retiradosAlCambiar } from '../nucleo/series-retiradas.js';

const CADA_MS = 15000;
let lista = [], usuario = null, leidoEn = 0, ocupada = false, revisar = null;
const vigentes = () => (usuario && usuario === nube.usuarioId() ? lista : [])
  .filter(p => !(Date.parse(p.vence) <= Date.now()) && !(E.chat || []).some(m => m.propuesta?.id === p.id && ['aplicada', 'descartada', 'no_disponible'].includes(m.estadoPropuesta)));

/** La propuesta más nueva, entera y con sus dos botones. Las demás aparecen al resolver esta. */
export function propuestasHtml({ enCurso = false } = {}) {
  const p = vigentes()[0];
  return p ? `<section class="tarjeta por-aceptar" aria-labelledby="por-aceptar-titulo"><h2 id="por-aceptar-titulo">${p.paquete?.plan || p.plan ? 'Tu plan tiene cambios' : 'Tienes cambios'} por aceptar</h2>${propuestaChatHtml(p)}
    ${enCurso ? '<p class="pequeno">Lo que anotaste hoy sigue guardado.</p>' : ''}
    <button type="button" class="boton primario grande" data-propuesta-si="${p.id}">Aceptar</button><button type="button" class="enlace" data-propuesta-no="${p.id}">Descartar</button></section>` : '';
}

async function traer() {
  const uid = nube.usuarioId();
  if (!uid || !nube.conectado() || navigator.onLine === false || (uid === usuario && Date.now() - leidoEn < CADA_MS)) return false;
  const antes = vigentes().map(p => p.id).join();
  leidoEn = Date.now();
  if (uid !== usuario) { usuario = uid; lista = []; }
  try {
    const r = await nube.propuestasIA();
    if (uid !== nube.usuarioId()) return false;
    lista = r.propuestas || [];
  } catch { return false; } // sin señal: se mira la próxima vez
  return vigentes().map(p => p.id).join() !== antes;
}

/** Enlaza los botones y mira si hay algo nuevo; repinta solo si cambió. */
export function enlazarPropuestas(raiz, repintar) {
  const enPantalla = () => document.getElementById('vista-entrenar') && !document.getElementById('hoja');
  revisar = () => traer().then(cambio => { if (cambio && enPantalla()) repintar(); });
  revisar();
  raiz.querySelectorAll('[data-propuesta-si], [data-propuesta-no]').forEach(b => b.onclick = async () => {
    if (ocupada) return;
    ocupada = true;
    const estado = E, id = b.dataset.propuestaSi || b.dataset.propuestaNo, si = Boolean(b.dataset.propuestaSi), texto = b.textContent;
    raiz.querySelectorAll('.por-aceptar button').forEach(x => { x.disabled = true; });
    b.textContent = si ? 'Guardando…' : 'Descartando…';
    let aviso = null;
    try {
      if (si) {
        const anterior = E.plan, listo = await confirmarCambioChat(id);
        // Si el cambio saca un ejercicio de la sesión en curso, sus series hechas se guardan igual (como en cambiarPlan).
        if (listo && E === estado && E.plan !== anterior && Object.keys(E.registro || {}).length) {
          E.retirados = retiradosAlCambiar(anterior, E.plan, { registro: E.registro, sesiones: E.sesiones, retirados: E.retirados || {} });
          guardar();
        }
        if (listo) aviso = E.chatPorTraer ? 'Aceptado. Falta traerlo a este teléfono: sincroniza cuando tengas señal.' : 'Listo, tu plan quedó cambiado.';
      } else {
        await nube.descartarPropuestaIA(id);
        if (E === estado) {
          for (const m of E.chat || []) if (m.propuesta?.id === id) { m.estadoPropuesta = 'descartada'; m.opciones = null; delete m.propuesta.paquete; }
          if (E.chatPorTraer?.id === id && !E.chatPorTraer.confirmado) delete E.chatPorTraer;
          guardar();
        }
        aviso = 'Descartado. Tu plan sigue igual.';
      }
      lista = lista.filter(p => p.id !== id);
    } catch (e) { aviso = e.message; leidoEn = 0; }
    finally { ocupada = false; b.textContent = texto; raiz.querySelectorAll('.por-aceptar button').forEach(x => { x.disabled = false; }); }
    if (E !== estado) return;
    if (aviso) avisar(aviso);
    if (enPantalla()) repintar();
  });
}

// Al volver a la app con Entrenar abierto también se mira si llegó algo.
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.getElementById('vista-entrenar')) revisar?.(); });
