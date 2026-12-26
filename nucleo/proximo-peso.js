// El peso de la serie que sigue: un solo cálculo para la casilla en gris, lo que se guarda al marcar sin escribir, la
// línea bajo la última serie, la barra "Sigue" y el ajuste en vivo. Antes cada uno sacaba el suyo: el 26 de diciembre de
// 2026, después de 40 × 10 y 60 × 10, la línea decía 65, la casilla 42,5 y el ajuste 62,5 para la misma serie.
import { tipoDe } from './registro.js';

const trabajo = s => ['normal', 'fallo'].includes(tipoDe(s));

/** El ajuste en vivo manda hasta que se hace una serie después de él: desde ahí manda lo que salió en esa serie. */
export const ajusteVale = (ajuste, antes) => Boolean(ajuste && ajuste.kg != null && !antes.some(s => s?.hecho && trabajo(s) && (s.t || 0) > (ajuste.t || 0)));

/**
 * @param lista filas del ejercicio hoy
 * @param i     la fila por la que se pregunta: cuenta solo lo que está antes
 * @param o.ajuste    el último ajuste en vivo que cambió el peso, {kg, t}, o null
 * @param o.cargaPlan el peso con que parte hoy, si todavía no hay nada anotado
 * @param o.anterior  el de la vez anterior, si no hay otro
 * @returns kg o null
 */
export function pesoSiguiente(lista, i, { ajuste = null, cargaPlan = null, anterior = null } = {}) {
  const antes = (lista || []).slice(0, i).filter(s => s && trabajo(s));
  if (ajusteVale(ajuste, antes)) return ajuste.kg;
  const ultima = antes.filter(s => s.kg != null).at(-1);
  return (ultima?.hecho ? ultima.consejo?.kg : null) ?? ultima?.kg ?? cargaPlan ?? anterior ?? null;
}

/** El rango que pidió el consejo para la serie que sigue, como se muestra ("6 a 8"), o null si no pidió uno. */
export const rangoPedido = consejo => (consejo?.rango && consejo.rango[1] > consejo.rango[0] ? consejo.rango.join(' a ') : null);

/**
 * La línea bajo la última serie hecha. Si después de esa serie un ajuste en vivo cambió el peso, la línea dice el del
 * ajuste. Y si un ajuste está por agregar una serie, el cierre ("la próxima vez...") espera: el aviso ya dice qué sigue.
 * @param o.ajuste    el ajuste en vivo, {kg, t}
 * @param o.quedan    series de trabajo por hacer
 * @param o.pendiente el ajuste en vivo por aplicarse de este ejercicio, o null
 * @param o.peso      kg => "62,5 kg", como se ve en la tabla
 */
export function consejoVisible(serie, { ajuste = null, quedan = 0, pendiente = null, peso = kg => `${kg} kg` } = {}) {
  const c = serie?.consejo;
  if (!quedan && pendiente?.tipo === 'agregar_serie') return null;
  if (quedan && ajusteVale(ajuste, [serie]) && ajuste.kg !== (c?.kg ?? Number(serie.kg))) {
    const rango = rangoPedido(c);
    return { tipo: ajuste.kg < Number(serie.kg) ? 'bajar' : ajuste.kg > Number(serie.kg) ? 'subir' : 'bien', texto: `La siguiente con ${peso(ajuste.kg)}${rango ? ` para ${rango} repeticiones` : ''}, por el ajuste en vivo.` };
  }
  return c?.texto ? { tipo: c.tipo || 'bien', texto: c.texto } : null;
}
