// Reemplazar un ejercicio buscando en todo el banco, como Hevy, pero destacando los que trabajan los mismos músculos:
// primero las alternativas de siempre (nucleo/checkin.js), después el mismo patrón y los que comparten más músculos.
// Los que se miden distinto (una plancha en segundos por un crunch en repeticiones) van al final, en distintos: el
// reemplazo ajusta las series a su medida (Francisco, 15 de diciembre de 2026: buscar "plancha" para cambiar el crunch
// no mostraba nada).
import { medidaDe } from './motor-plan.js';
import { esEspecifica, masComun } from './orden-banco.js';

/** Los músculos principales que comparte con el que se reemplaza, en el orden de ese ejercicio. */
export const musculosEnComun = (base, e) => base.musculos_primarios.filter(m => e.musculos_primarios.includes(m));

// Primero cuántos músculos principales comparte; con los mismos, el mismo patrón (sentadilla, bisagra, empuje: casi el
// mismo movimiento) y lo revisado antes que el banco ampliado. Recién después cuenta que un principal de uno sea
// secundario del otro: antes eso ponía "sin revisión" sobre el hip thrust al buscar "hip" para cambiar la prensa.
const mismoPatron = (base, e) => Boolean(e.patron && e.patron !== 'otro' && e.patron === base.patron);
const cruzados = (base, e) => e.musculos_primarios.filter(m => base.musculos_secundarios.includes(m)).length
  + e.musculos_secundarios.filter(m => base.musculos_primarios.includes(m)).length;

/**
 * Separa los candidatos para reemplazar a base:
 *   mismos: los que comparten algún músculo principal, del más parecido al menos, con esos músculos (comunes);
 *   otros:  el resto que se mide igual, en el orden recibido;
 *   distintos: los que se miden de otra forma (segundos, repeticiones, metros), con su medida, al final.
 * sugeridos: ids que van primero (las alternativas de siempre). disponible(e): los que se pueden usar van antes.
 * mio(e): ya lo usa o es favorito. Entre los igual de parecidos, esos van primero y las máquinas específicas al final.
 */
export function paraReemplazar(base, candidatos, { sugeridos = [], disponible = () => true, mio = () => false } = {}) {
  const medida = medidaDe(base), mismos = [], otros = [], distintos = [];
  for (const e of candidatos) {
    if (e.id === base.id) continue;
    if (medidaDe(e) !== medida) { if (!['cardio', 'movilidad'].includes(medidaDe(e)) && !['cardio', 'movilidad'].includes(medida)) distintos.push(e); continue; }
    (musculosEnComun(base, e).length ? mismos : otros).push(e);
  }
  const primero = id => { const i = sugeridos.indexOf(id); return i < 0 ? Infinity : i; };
  mismos.sort((a, b) => Number(!disponible(a)) - Number(!disponible(b)) || primero(a.id) - primero(b.id) || Number(mio(b)) - Number(mio(a))
    || musculosEnComun(base, b).length - musculosEnComun(base, a).length || Number(mismoPatron(base, b)) - Number(mismoPatron(base, a))
    || Number(Boolean(a.extra)) - Number(Boolean(b.extra)) || Number(mio(b)) - Number(mio(a))
    || Number(esEspecifica(a)) - Number(esEspecifica(b)) || (mismoPatron(base, a) && mismoPatron(base, b) ? masComun(a, b) : 0) || cruzados(base, b) - cruzados(base, a)
    || masComun(a, b) || a.nombre.localeCompare(b.nombre, 'es'));
  // Entre los distintos, primero los que comparten músculo y los que ya hace.
  distintos.sort((a, b) => musculosEnComun(base, b).length - musculosEnComun(base, a).length || Number(mio(b)) - Number(mio(a)) || masComun(a, b) || a.nombre.localeCompare(b.nombre, 'es'));
  return { mismos: mismos.map(e => ({ ejercicio: e, comunes: musculosEnComun(base, e) })), otros, distintos: distintos.map(e => ({ ejercicio: e, medida: medidaDe(e) })) };
}
