// Cómo está la cuenta, en una sola frase (22 de diciembre de 2026). Antes lo decían tres lugares con palabras distintas
// ("Sincronización incompleta", "elementos pendientes", "Se pausó después de varios intentos") y había que elegir entre
// dos botones. Francisco: los menús de sincronizar son "súper complejos". Ahora hay un estado y, si falta algo que la
// app no puede resolver sola, un botón.

const contar = (n, uno, varios) => (n ? [`${n === 1 ? uno : `${n} ${varios}`}`] : []);
/** "a, b y c". */
export const enFrase = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
const mayuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
const conPunto = t => { const s = String(t || '').trim(); return !s || /[.!?]$/.test(s) ? s : `${s}.`; };

/** Lo que está en este teléfono y todavía no en la cuenta, en palabras de la persona. */
export function porGuardar(E) {
  const cola = E.pendientes || [], de = tipo => cola.filter(x => x.tipo === tipo).length;
  const otros = Object.entries(E.nubeDatos || {}).some(([k, v]) => v?.pendiente && (k !== 'medidas_cuerpo' || E.consentimientos?.medidas_cuerpo === true));
  return [
    ...contar(de('sesion'), 'una sesión', 'sesiones'),
    ...contar(de('indicacion'), 'una indicación médica', 'indicaciones médicas'),
    ...contar(de('bienestar'), 'cómo te sentiste un día', 'días de cómo te sentiste'),
    ...contar(cola.filter(x => !['sesion', 'indicacion', 'bienestar'].includes(x.tipo)).length, 'un dato', 'datos'),
    ...(E.planPendiente ? ['un cambio de tu plan'] : []),
    ...(E.respuestasPendientes ? ['tus preferencias'] : []),
    ...(E.preferenciasPendientes ? ['tus ajustes'] : []),
    ...(otros ? ['otras anotaciones'] : []),
  ];
}

/**
 * @param E estado del teléfono, con cuenta abierta
 * @returns {{ clave: 'guardado'|'guardando'|'falta', titulo, detalle, boton: string|null }} `boton`: solo si tocar
 *   algo ayuda. Sin señal no hay botón, porque se guarda solo cuando vuelve.
 */
export function estadoCuenta(E, { senal = true, trabajando = false, cuando = () => '' } = {}) {
  if (trabajando) return { clave: 'guardando', titulo: 'Guardando en tu cuenta', detalle: 'Puedes seguir usando la app.', boton: null };
  const falta = porGuardar(E), ultima = E.sincronizacionCuenta;
  if (falta.length) {
    const que = `${mayuscula(enFrase(falta))}.`;
    if (!senal) return { clave: 'falta', titulo: 'Falta guardar algo', detalle: `${que} Está en este teléfono y se guarda solo cuando vuelva la señal.`, boton: null };
    const motivo = E.planPendiente && E.planRechazado?.motivo || cola(E)?.error;
    return { clave: 'falta', titulo: 'Falta guardar algo', detalle: `${que} Está en este teléfono.${motivo ? ` Motivo: ${conPunto(motivo)}` : ''}`, boton: 'Guardar ahora' };
  }
  if (E.chatPorTraer) return { clave: 'falta', titulo: 'Falta traer un cambio', detalle: `Aceptaste un cambio en el chat y todavía no llega a este teléfono.${senal ? '' : ' Llega solo cuando vuelva la señal.'}`, boton: senal ? 'Traer ahora' : null };
  if (!ultima) return { clave: 'falta', titulo: 'Falta revisar tu cuenta', detalle: senal ? 'Todavía no comparo este teléfono con tu cuenta.' : 'Se revisa sola cuando vuelva la señal.', boton: senal ? 'Revisar ahora' : null };
  if (!ultima.completa) {
    const motivo = ultima.avisos?.map(x => `${x.parte}: ${conPunto(x.mensaje)}`).join(' ') || '';
    return { clave: 'falta', titulo: 'Falta terminar de revisar tu cuenta', detalle: `Lo de este teléfono está guardado. ${senal ? motivo : 'Se revisa sola cuando vuelva la señal.'}`.trim(), boton: senal ? 'Intentar de nuevo' : null };
  }
  const n = (E.sesiones || []).length, hora = ultima.cuando ? cuando(ultima.cuando) : '';
  return { clave: 'guardado', titulo: 'Todo guardado en tu cuenta', detalle: `${n === 1 ? '1 sesión' : `${n} sesiones`}.${hora ? ` Revisado ${hora}.` : ''}`, boton: null };
}
const cola = E => (E.pendientes || []).find(x => x.error);

/** Cómo terminó de ponerse al día la cuenta, para los avisos. */
export function resultadoCuenta({ falta = [], avisos = [], planGuardado = false, sesiones = 0 } = {}) {
  const completa = !falta.length && !avisos.length, plan = planGuardado ? ' Tu plan quedó guardado.' : '';
  if (completa) return { completa, mensaje: `Todo guardado en tu cuenta.${plan} ${sesiones === 1 ? '1 sesión' : `${sesiones} sesiones`}.` };
  return { completa, mensaje: [falta.length ? `Falta guardar ${enFrase(falta)}.` : 'Falta terminar de revisar tu cuenta.', plan.trim(), ...avisos.map(x => `${x.parte}: ${conPunto(x.mensaje)}`), 'Lo de este teléfono se conserva.'].filter(Boolean).join(' ') };
}

/** El cambio aceptado en el chat todavía no llega a este teléfono: la app lo trae sola (app/campana.js). */
export const FALTA_CHAT = 'Falta traer a este teléfono el cambio que aceptaste en el chat. Después puedes seguir cambiando tu plan.';

/** El error es de conexión, no una respuesta de la cuenta: un rechazo siempre muestra su motivo. */
export const faltaSenal = e => !e?.status && !e?.datos && /fetch|network|load failed|conexi|internet/i.test(e?.message || '');
/** Por qué no se pudo, en español: el navegador contesta "Load failed" o "Failed to fetch" cuando no hay señal. */
export const motivoCuenta = e => (faltaSenal(e) ? 'no hay señal.' : conPunto(e?.message || 'no respondió'));
