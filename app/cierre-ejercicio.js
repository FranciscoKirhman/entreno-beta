// La tarjeta al terminar un ejercicio: lo hecho (series, la mejor, el total) y qué pasa la próxima vez, en vez de una
// línea de texto bajo la última serie. Pedido de Francisco, 1 de diciembre de 2026: "haz la tarjeta al final del
// ejercicio más linda". De los estilos que vio eligió que sale Logro y se recoge en Cinta, y que las barras de las
// series se queden como un gráfico chico en la Cinta ("B, las barras se quedan"): es el estilo 'animada', por defecto.
// La animación está en app/cierre-animacion.js. Los otros tres (Tarjeta, Cinta y Logro, quietos) siguen en Ajustes de
// la sesión (ajuste 'estiloCierre').
import { esc, coma, enUnidad, unidadPeso } from './comun.js';
import { icono } from './iconos.js';

export const ESTILOS_CIERRE = { animada: 'Logro que se recoge', tarjeta: 'Tarjeta', cinta: 'Cinta', logro: 'Logro' };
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
 * @param o.porBrazo el peso de las series es el de un brazo: el total levantado es el doble
 * @param o.vecesKg   2 si el peso anotado es el de una mano y se levantan dos (nucleo/manos.js)
 * @param o.consejo el de la última serie ({tipo, texto})
 * @param o.estilo  'animada' | 'tarjeta' | 'cinta' | 'logro'
 * @param o.id      el ejercicio (para la animación)
 * @param o.peso    true si el ejercicio se anota con peso
 */
export function cierreEjercicioHtml({ nombre, series = [], consejo, estilo = 'animada', peso = true, id = '', porBrazo = false, vecesKg = 1 }) {
  const texto = String(consejo?.texto || '').replace(LISTO, '');
  const v = veredicto(consejo || {}, texto);
  const u = unidadPeso();
  const kg = x => coma(enUnidad(x));
  const conPeso = peso && series.some(s => Number(s.kg) > 0);
  // La mejor: la de más peso y, con el mismo, la de más repeticiones.
  const mejor = [...series].sort((a, b) => (Number(b.kg) || 0) - (Number(a.kg) || 0) || (Number(b.reps) || 0) - (Number(a.reps) || 0))[0];
  const total = series.reduce((a, s) => a + (Number(s.kg) || 0) * (Number(s.reps) || 0), 0) * (porBrazo ? 2 : vecesKg);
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
  const est = ESTILOS_CIERRE[estilo] ? estilo : 'animada';
  const conBarras = series.length > 1;
  const tarjeta = (cual, { oculta = false, mini = false } = {}) => {
    const etiqueta = cual === 'cinta' && est === 'animada' ? 'button' : 'div';
    return `<${etiqueta}${etiqueta === 'button' ? ' type="button" data-cierre-abrir' : ''} class="cierre-ej estilo-${cual} tono-${v.tono}"${cual === 'logro' && est === 'animada' ? '' : ' role="status"'}${oculta ? ' hidden' : ''}${etiqueta === 'button' ? ` aria-label="${esc(`Listo: ${nombre}. ${proxima ? `Próxima: ${proxima[1]} ${proxima[2]}` : v.etiqueta}. Tocar para ver el detalle`)}"` : ''}>
    <span class="cierre-icono" aria-hidden="true">${icono(cual === 'logro' ? 'trofeo' : 'visto', 'icono')}</span>
    <span class="cierre-cuerpo">
      <span class="cierre-sobre">${esc(v.etiqueta)}</span>
      <span class="cierre-titulo">Listo: ${esc(nombre)}</span>
      <span class="cierre-cifras">${mini && conBarras ? `<span class="cierre-mini" aria-hidden="true">${barras}</span>` : ''}${cifras}</span>
      ${cual === 'logro' && conBarras ? `<span class="cierre-barras" aria-hidden="true">${barras}</span>` : ''}
      ${texto && texto.replace(/\.$/, '') !== v.etiqueta ? `<span class="cierre-texto">${esc(texto)}</span>` : ''}
    </span>
    <span class="cierre-proxima">${pastilla}</span>
    ${cual === 'logro' && est === 'animada' ? '<span class="cierre-reloj" aria-hidden="true"><b></b></span>' : ''}
  </${etiqueta}>`;
  };
  // Animada: las dos tarjetas en el mismo lugar. Se pinta la Cinta (lo que queda); la app anima el Logro solo al marcar
  // la última serie o al tocar la Cinta, así un repintado cualquiera no vuelve a celebrar.
  if (est === 'animada') return `<div class="cierre-anim tono-${v.tono}" data-cierre="${esc(id)}" role="status">${tarjeta('logro', { oculta: true })}${tarjeta('cinta', { mini: true })}</div>`;
  return tarjeta(est);
}
