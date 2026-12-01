// La tarjeta al terminar un ejercicio: lo hecho (series, la mejor, el total) y qué pasa la próxima vez, en vez de una
// línea de texto bajo la última serie. Pedido de Francisco, 1 de diciembre de 2026: "haz la tarjeta al final del
// ejercicio más linda, dame 3 ejemplos de estilos". Los tres estilos usan el mismo contenido; se elige en Ajustes de la
// sesión (ajuste 'estiloCierre'): Tarjeta (por defecto), Cinta (una franja corta) y Logro (con las barras de cada serie).
import { esc, coma, enUnidad, unidadPeso } from './comun.js';
import { icono } from './iconos.js';

export const ESTILOS_CIERRE = { tarjeta: 'Tarjeta', cinta: 'Cinta', logro: 'Logro' };
const LISTO = /^Listo con este ejercicio\.\s*/;

/** ¿El consejo es el del cierre del ejercicio (nucleo/series.js, con quedan = 0)? */
export const esCierre = consejo => LISTO.test(consejo?.texto || '');

// Lo que dice el consejo, en una etiqueta corta y un tono: verde si salió como se pedía o sobró, ámbar si costó.
function veredicto(c, texto) {
  if (c.tipo === 'subir' || /Te sobró/.test(texto)) return { tono: 'sube', etiqueta: 'Te sobró' };
  if (c.tipo === 'bien') return { tono: 'bien', etiqueta: 'Justo lo pedido' };
  if (/fallo/.test(texto)) return { tono: 'duro', etiqueta: 'Más duro de lo pedido' };
  if (/bajo el rango/.test(texto)) return { tono: 'duro', etiqueta: 'Bajo el rango' };
  return { tono: 'bien', etiqueta: 'Listo' };
}

/**
 * @param o.nombre  el ejercicio
 * @param o.series  series de trabajo hechas hoy: [{kg, reps}]
 * @param o.consejo el de la última serie ({tipo, texto})
 * @param o.estilo  'tarjeta' | 'cinta' | 'logro'
 * @param o.peso    true si el ejercicio se anota con peso
 */
export function cierreEjercicioHtml({ nombre, series = [], consejo, estilo = 'tarjeta', peso = true }) {
  const texto = String(consejo?.texto || '').replace(LISTO, '');
  const v = veredicto(consejo || {}, texto);
  const u = unidadPeso();
  const kg = x => coma(enUnidad(x));
  const conPeso = peso && series.some(s => Number(s.kg) > 0);
  // La mejor: la de más peso y, con el mismo, la de más repeticiones.
  const mejor = [...series].sort((a, b) => (Number(b.kg) || 0) - (Number(a.kg) || 0) || (Number(b.reps) || 0) - (Number(a.reps) || 0))[0];
  const total = series.reduce((a, s) => a + (Number(s.kg) || 0) * (Number(s.reps) || 0), 0);
  // La próxima vez: el peso que dice el consejo ("puede ir con 15 kg") o, si no dice otro, el de la última serie.
  const dice = /con ([\d.,]+) ?(kg|lb)/.exec(texto);
  const ultima = series.at(-1);
  const proxima = dice ? [dice[0], dice[1], dice[2]] : conPeso && Number(ultima?.kg) > 0 ? [null, kg(ultima.kg), u] : null;
  const cifras = [
    `<span><b class="num">${series.length}</b> ${series.length === 1 ? 'serie' : 'series'}</span>`,
    mejor ? `<span><b class="num">${conPeso ? `${kg(mejor.kg)} × ${mejor.reps ?? ''}` : `${mejor.reps ?? ''}`}</b> ${conPeso ? 'la mejor' : 'repeticiones, la mejor'}</span>` : '',
    conPeso && total ? `<span><b class="num">${Math.round(enUnidad(total)).toLocaleString('es-CL')}</b> ${u} en total</span>` : '',
  ].filter(Boolean).join('');
  // Las barras de cada serie (estilo Logro): el alto, el peso por las repeticiones de esa serie contra la más alta.
  const tope = Math.max(1, ...series.map(s => (Number(s.kg) || 1) * (Number(s.reps) || 0)));
  const barras = series.map(s => `<i style="height:${Math.max(12, Math.round(((Number(s.kg) || 1) * (Number(s.reps) || 0) / tope) * 100))}%"></i>`).join('');
  const pastilla = proxima ? `${icono(v.tono === 'sube' ? 'sube' : 'flecha', 'icono')}<span>Próxima: ${esc(proxima[1])} ${esc(proxima[2])}</span>` : `<span>${esc(v.etiqueta)}</span>`;
  const est = ESTILOS_CIERRE[estilo] ? estilo : 'tarjeta';
  return `<div class="cierre-ej estilo-${est} tono-${v.tono}" role="status">
    <span class="cierre-icono" aria-hidden="true">${icono(est === 'logro' ? 'trofeo' : 'visto', 'icono')}</span>
    <div class="cierre-cuerpo">
      <p class="cierre-sobre">${esc(v.etiqueta)}</p>
      <p class="cierre-titulo">Listo: ${esc(nombre)}</p>
      <div class="cierre-cifras">${cifras}</div>
      ${est === 'logro' && series.length > 1 ? `<div class="cierre-barras" aria-hidden="true">${barras}</div>` : ''}
      ${texto && texto.replace(/\.$/, '') !== v.etiqueta ? `<p class="cierre-texto">${esc(texto)}</p>` : ''}
    </div>
    <span class="cierre-proxima">${pastilla}</span>
  </div>`;
}
