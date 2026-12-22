// El orden de ejercicios que la persona dejó "siempre así" para un día de su semana: queda en sus respuestas
// (respuestas.orden_ejercicios, { plantilla: [ids en orden] }), y todo plan o bloque nuevo sale con ese orden. Antes
// arrastrar un ejercicio valía solo para ese día y el Coach respondía que no podía dejarlo fijo, así que había que
// pedirlo cada vez (Francisco, 21 de diciembre de 2026: hubo que decirlo varias veces, y después se perdió igual).
import { ordenSinPartirSuperseries } from './superseries.js';

const DIAS_MAX = 20, IDS_MAX = 20;
const limpia = ids => [...new Set((Array.isArray(ids) ? ids : []).filter(x => typeof x === 'string' && x))].slice(0, IDS_MAX);

/** El orden guardado para esa plantilla; [] si no hay. */
export const ordenFijoDe = (r, plantilla) => limpia(r?.orden_ejercicios?.[plantilla]);

/**
 * Los ejercicios de una sesión en el orden pedido. Los que no están en la lista (uno nuevo del bloque) se quedan en su
 * lugar, y una superserie se mueve entera.
 * @returns la misma lista si no hay nada que mover; si no, una nueva con los mismos ejercicios (quien llama renumera `orden`)
 */
export function enOrden(ejercicios = [], ids = []) {
  const pedido = limpia(ids).filter(id => ejercicios.some(e => e.ejercicio_id === id));
  if (pedido.length < 2) return ejercicios;
  const conocidos = new Set(pedido), fila = [...pedido], clave = (e, i) => e.ejercicio_id || `i${i}`;
  const nuevo = ejercicios.map((e, i) => (conocidos.has(e.ejercicio_id) ? fila.shift() : clave(e, i)));
  const porClave = new Map(ejercicios.map((e, i) => [clave(e, i), e]));
  // Con ejercicios repetidos en la sesión no hay un orden por id que valga: se deja como está.
  if (porClave.size !== ejercicios.length) return ejercicios;
  const final = ordenSinPartirSuperseries(ejercicios, nuevo, clave);
  if (final.every((k, i) => k === clave(ejercicios[i], i))) return ejercicios;
  return final.map(k => porClave.get(k));
}

/** Las respuestas con el orden de un día fijado. Con menos de dos ejercicios no hay orden que guardar. */
export function anotarOrden(r, plantilla, ids) {
  const lista = limpia(ids);
  if (!r || !plantilla || lista.length < 2) return r;
  if (ordenFijoDe(r, plantilla).join() === lista.join()) return r;
  const { [plantilla]: _, ...otros } = r.orden_ejercicios || {};
  const pares = [...Object.entries(otros), [plantilla, lista]];
  return { ...r, orden_ejercicios: Object.fromEntries(pares.slice(-DIAS_MAX)) };
}

/** Las respuestas sin el orden fijo de ese día: vuelve a decidirlo Entreno. */
export function quitarOrden(r, plantilla) {
  if (!r?.orden_ejercicios?.[plantilla]) return r;
  const { [plantilla]: _, ...resto } = r.orden_ejercicios;
  return { ...r, orden_ejercicios: resto };
}

/** Los órdenes fijos como lista { plantilla, ids }, para mostrarlos en Plan y contárselos al Coach. */
export const listaOrdenes = r => Object.keys(r?.orden_ejercicios || {}).map(plantilla => ({ plantilla, ids: ordenFijoDe(r, plantilla) })).filter(x => x.ids.length > 1);
