// La ilustración de un ejercicio en movimiento: qué cuadro de la tira se ve en cada momento de la repetición. La tira
// (app/img/movimiento/<id>.webp, herramientas/movimiento.mjs) trae cuatro cuadros, del músculo estirado al contraído. El
// ritmo es el mismo de la figura (nucleo/ritmo-animacion.js): la bajada de una prensa va lenta y el empuje, rápido.
import { enElTiempo, fasesDeEsfuerzo } from './ritmo-animacion.js';

export const CUADROS = 4;

// Para un ejercicio con ilustración y sin figura: tirar o empujar en 1 segundo, una pausa y volver en 2.
const RITMO = { fases: [
  { nombre: 'Esfuerzo', de: 0, a: 1, seg: 1 }, { nombre: 'Aprieta', de: 1, a: 1, seg: 0.4 },
  { nombre: 'Vuelve', de: 1, a: 0, seg: 2 }, { nombre: 'Pausa', de: 0, a: 0, seg: 0.4 }] };
export const ritmoDe = anim => anim || RITMO;

/** Si el esfuerzo termina en s = 0 (empujar: la prensa parte arriba y baja), la tira se recorre al revés. */
const alReves = anim => { const f = anim.fases.find((x, i) => fasesDeEsfuerzo(anim)[i] && x.de !== x.a); return Boolean(f && f.a < f.de); };

/** El cuadro a los t segundos, con decimales: 0 es estirado y CUADROS - 1, contraído. */
export function cuadroEn(anim, t) {
  const r = ritmoDe(anim), { s } = enElTiempo(r, t), x = Math.min(1, Math.max(0, s));
  return (alReves(r) ? 1 - x : x) * (CUADROS - 1);
}

/**
 * El segundo en que parte el movimiento, que es también el cuadro de la miniatura. En los de aislamiento es el final del
 * esfuerzo: un curl femoral con las piernas estiradas se confunde con la extensión, y una elevación lateral con los
 * brazos abajo es solo una persona de pie. En los demás, el comienzo.
 */
export function parteEn(anim, ejercicio) {
  if (!ejercicio || !(ejercicio.tipo === 'aislamiento' || ['core_flexion', 'extension_cadera'].includes(ejercicio.patron))) return 0;
  const total = ritmoDe(anim).fases.reduce((a, f) => a + f.seg, 0);
  let mejor = 0;
  for (let t = 0; t < total; t += 0.05) if (cuadroEn(anim, t) > cuadroEn(anim, mejor) + 0.001) mejor = t;
  return mejor;
}

/** Qué dibujar para un cuadro con decimales: el de abajo, el de encima y cuánto se ve el de encima. El cambio es corto,
 *  para que no se vean dos brazos a la vez durante medio recorrido. */
export function mezclaDe(x) {
  const abajo = Math.min(CUADROS - 1, Math.max(0, Math.floor(x))), encima = Math.min(CUADROS - 1, abajo + 1);
  const u = Math.min(1, Math.max(0, (x - abajo - 0.36) / 0.28));
  return { abajo, encima, opacidad: encima === abajo ? 0 : u * u * (3 - 2 * u) };
}
