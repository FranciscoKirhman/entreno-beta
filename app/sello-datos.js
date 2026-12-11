// Sello verde en las listas para agregar o reemplazar un ejercicio: los que ya hiciste dicen cuándo fue la última vez
// (Francisco, 9 de diciembre de 2026). Así se reconoce de un vistazo lo que ya tiene tus pesos y tu historial.
import { E, esc, hoy } from './comun.js';
import { icono } from './iconos.js';
import { ultimasVeces, textoUltimaVez } from '../nucleo/orden-banco.js';

/** La última vez de cada ejercicio, de las sesiones guardadas (calcularla una vez por lista). */
export const ultimasDelUsuario = () => ultimasVeces(E.sesiones || []);
/** El texto del sello ("Última vez: 3 dic"), o '' si nunca lo hiciste. */
export const textoSello = (id, ultimas = ultimasDelUsuario()) => textoUltimaVez(ultimas.get(id), hoy());
/** El sello en HTML, o '' si nunca lo hiciste. */
export function selloDatos(id, ultimas = ultimasDelUsuario()) {
  const texto = textoSello(id, ultimas);
  return texto ? `<span class="sello-datos">${icono('visto')}${esc(texto)}</span>` : '';
}
