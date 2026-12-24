// Las respuestas de la persona (y lo que deja "siempre así": orden, reemplazos, cardio fijo, lo que no quiere ver) entre
// el teléfono y la cuenta (22 de diciembre de 2026).
//
// Antes cada pantalla las mandaba a la cuenta y, si fallaba, nadie lo anotaba. En la sincronización siguiente llegaban
// las respuestas viejas de la cuenta y borraban la preferencia: funcionaba el primer día y después no (es una de las
// causas de "lo pidió varias veces y se rompió"). Y al revés: con una preferencia ya subida, el teléfono creía tener un
// borrador sin guardar y dejaba de recibir para siempre las respuestas cambiadas en otro teléfono.
//
// E.respuestasPendientes: hay algo que falta subir; va primero en la sincronización.
// E.respuestasEnCuenta: huella de las respuestas que se sabe que la cuenta tiene, iguales a las de aquí.
import { firmaPerfil } from './firma-perfil.js';

/** Huella corta de unas respuestas (la firma entera pesa varios kilobytes y el teléfono tiene poco espacio). */
export function huellaRespuestas(respuestas) {
  const texto = firmaPerfil(respuestas);
  if (texto == null) return null;
  let a = 5381, b = 52711;
  for (let i = 0; i < texto.length; i++) { const c = texto.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; }
  return `${texto.length}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}

const huellaCampo = v => { const t = JSON.stringify(v); if (t === undefined) return ''; let a = 5381; for (let i = 0; i < t.length; i++) a = (a * 33) ^ t.charCodeAt(i); return `${t.length}.${(a >>> 0).toString(36)}`; };
const huellasCampos = r => Object.fromEntries(Object.entries(r || {}).filter(([, v]) => v !== undefined).map(([k, v]) => [k, huellaCampo(v)]));

/** Anota en el estado que la cuenta ya tiene estas respuestas: la huella de todas y la de cada una. */
export function anotarEnCuenta(E, respuestas = E.respuestas) {
  E.respuestasEnCuenta = huellaRespuestas(respuestas);
  E.respuestasCampos = huellasCampos(respuestas);
}

/**
 * Las respuestas de este teléfono, con cambios sin subir, junto a las que tiene ahora la cuenta: manda lo de aquí en lo que
 * cambió aquí, y lo de la cuenta en todo lo demás (otro teléfono pudo contestar algo mientras este no tenía señal; antes
 * se subía todo y se lo borraba). Sin las huellas (una copia de antes) no se sabe qué cambió: ver conPreferenciasDeAqui.
 */
export function unirConCuenta(E, cuenta) {
  const aqui = E.respuestas || {}, base = E.respuestasCampos;
  if (!cuenta || !base) return aqui;
  const junto = {};
  for (const k of new Set([...Object.keys(cuenta), ...Object.keys(aqui)])) {
    const v = huellaCampo(aqui[k]) !== (base[k] ?? '') ? aqui[k] : cuenta[k];
    if (v !== undefined) junto[k] = v;
  }
  return JSON.stringify(ordenado(junto)) === JSON.stringify(ordenado(aqui)) ? aqui : junto;
}
const ordenado = r => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)));

/**
 * ¿Las respuestas de este teléfono tienen algo que la cuenta no? Sin huella (una copia de antes de este cambio) se usa
 * la regla anterior: son un borrador si el plan se armó con otras.
 */
export function hayBorrador(E) {
  if (E.respuestasPendientes) return true;
  if (E.respuestasEnCuenta) return huellaRespuestas(E.respuestas) !== E.respuestasEnCuenta;
  return Boolean(E.firmaPlan) && firmaPerfil(E.firmaPlan) !== firmaPerfil(E.respuestas);
}

/**
 * Una preferencia que el plan ya cumple (el ejercicio se cambió, el orden quedó puesto) no pide rehacerlo: si el plan
 * calzaba con las respuestas de antes, calza con las nuevas. Devuelve la firma del plan que corresponde.
 */
export function firmaAlPreferir(firmaPlan, antes, despues) {
  return firmaPlan && firmaPerfil(firmaPlan) === firmaPerfil(antes) ? firmaPerfil(despues) : firmaPlan;
}

/** La cuenta recibió `enviadas`. Si entremedio no cambió nada, ya no queda nada por subir. */
export function respuestasSubidas(E, enviadas) {
  if (JSON.stringify(E.respuestas) !== JSON.stringify(enviadas)) return false;
  delete E.respuestasPendientes;
  anotarEnCuenta(E, enviadas);
  return true;
}

const PREFERENCIAS_FIJAS = ['orden_ejercicios', 'reemplazos', 'cardio_fijo', 'prohibidos'];
/**
 * Llegaron respuestas de la cuenta (un cambio aceptado en el chat) y aquí queda algo sin subir. Con las huellas de cada
 * respuesta se juntan las dos (unirConCuenta). Sin ellas manda lo de la cuenta, que es más nuevo, y se conserva lo que la
 * persona había dejado fijo y la cuenta todavía no tiene.
 */
export function conPreferenciasDeAqui(cuenta, aqui, E = null) {
  if (E?.respuestasCampos) return unirConCuenta({ ...E, respuestas: aqui }, cuenta);
  const faltan = PREFERENCIAS_FIJAS.filter(k => aqui?.[k] !== undefined && cuenta?.[k] === undefined);
  return { ...cuenta, ...Object.fromEntries(faltan.map(k => [k, aqui[k]])) };
}

/**
 * Lo que se sube a la cuenta, junto a lo que la cuenta ya tiene (24 de diciembre de 2026). Cada guardado mandaba las
 * respuestas enteras de este teléfono: lo que se había contestado o corregido en la cuenta y este teléfono no tenía se
 * borraba en silencio. Pasó con un pedido de la segunda cuenta (los dos días de pierna separados): se anotó en la
 * cuenta el 18 de diciembre y el teléfono lo borró seis minutos después al rehacer el plan con sus respuestas de antes.
 * Con las huellas de cada respuesta (campos, de anotarEnCuenta) manda lo de aquí en lo que cambió aquí y lo de la cuenta
 * en lo demás (unirConCuenta). Sin huellas no se sabe qué cambió aquí: manda lo de aquí, pero lo que solo tiene la cuenta
 * se conserva. Devuelve `aqui` mismo si no hay nada que juntar.
 * @param {Record<string,string>|null|undefined} campos  E.respuestasCampos
 * @param {object} aqui    las respuestas que este teléfono quiere subir
 * @param {object|null} cuenta  las últimas respuestas guardadas en la cuenta
 */
export function juntarAlSubir(campos, aqui, cuenta) {
  if (!cuenta || typeof cuenta !== 'object' || !aqui || typeof aqui !== 'object') return aqui;
  if (campos) return unirConCuenta({ respuestas: aqui, respuestasCampos: campos }, cuenta);
  const faltan = Object.keys(cuenta).filter(k => aqui[k] === undefined && cuenta[k] !== undefined && cuenta[k] !== null);
  return faltan.length ? { ...aqui, ...Object.fromEntries(faltan.map(k => [k, cuenta[k]])) } : aqui;
}

/**
 * La cuenta guardó `unidas` cuando este teléfono mandó `enviadas`: lo que llegó de la cuenta pasa a las respuestas de
 * aquí, salvo lo que la persona cambió aquí mientras tanto. Devuelve las respuestas nuevas, o `aqui` si no cambia nada.
 */
export function adoptarUnidas(aqui, enviadas, unidas) {
  if (!aqui || !unidas || unidas === enviadas) return aqui;
  const t = v => JSON.stringify(v);
  const nuevas = { ...aqui };
  let cambio = false;
  for (const k of new Set([...Object.keys(unidas), ...Object.keys(enviadas || {})])) {
    if (t(unidas[k]) === t(enviadas?.[k]) || t(aqui[k]) !== t(enviadas?.[k])) continue;
    if (unidas[k] === undefined) delete nuevas[k]; else nuevas[k] = unidas[k];
    cambio = true;
  }
  return cambio ? nuevas : aqui;
}
