// Imágenes de los ejercicios: el dibujo de cómo se hace (cuando llega de ChatGPT) o, mientras tanto, el ícono de su
// máquina; si no usa máquina, la imagen del músculo que más trabaja. Nunca se pide una imagen que no existe.
import { IMAGENES, indice, esc } from './comun.js';
import { imagenMusculo } from './musculos.js';
import { icono } from './iconos.js';

// La máquina que mejor representa el ejercicio va primero (la prensa dice más que "banco").
const ORDEN_EQUIPO = ['rueda_abdominal', 'banco_predicador', 'barra_ez', 'prensa', 'extension_cuadriceps', 'curl_femoral', 'hip_thrust_maquina', 'abductora', 'kickback_maquina', 'jalon', 'smith',
  'poleas', 'maquinas', 'barra_dominadas', 'paralelas', 'barra_rack', 'kettlebells', 'mancuernas', 'bandas', 'escaladora', 'trotadora', 'bicicleta', 'remoergometro', 'banco'];

export const hayImagen = ruta => IMAGENES.has(ruta);
export const dibujoEjercicio = id => (hayImagen(`img/ejercicios/${id}.webp`) ? `img/ejercicios/${id}.webp` : null);

/** La misma ilustración en cuatro cuadros, para que se mueva en la ficha (nucleo/cuadros-movimiento.js), o null. */
export const tiraEjercicio = id => (hayImagen(`img/movimiento/${id}.webp`) ? { src: `img/movimiento/${id}.webp`, mini: srcMiniatura(id) } : null);

/** Ícono de la máquina principal de un ejercicio, o null si no usa ninguna. */
export function maquinaDe(ej) {
  const eq = ORDEN_EQUIPO.find(q => ej.equipamiento?.includes(q) && hayImagen(`img/equipos/${q}.webp`));
  return eq ? { id: eq, src: `img/equipos/${eq}.webp` } : null;
}

/** Misma referencia en las listas, las opciones de cambio y la copia sin conexión. */
function referencia(id) {
  const ruta = `img/ejercicios/mini/${id}.webp`;
  if (hayImagen(ruta)) return { src: ruta, tipo: 'ejercicio' };
  const ej = indice.porId.get(id);
  if (!ej) return null;
  const equipo = maquinaDe(ej);
  if (equipo) return { src: equipo.src, tipo: 'equipo' };
  const src = ej.musculos_primarios?.map(imagenMusculo).find(Boolean);
  return src ? { src, tipo: 'musculo' } : null;
}

export function srcMiniatura(id) {
  return referencia(id)?.src || null;
}

export function miniatura(id, clase = 'miniatura') {
  const ref = referencia(id);
  if (!ref) return `<span class="${clase} sin-imagen" aria-hidden="true">${icono('pesa')}</span>`;
  const titulo = { equipo: 'Equipo de referencia', musculo: 'Músculo de referencia' }[ref.tipo];
  return `<img class="${clase}${titulo ? ' maquina' : ''}" src="${esc(ref.src)}" alt="${titulo || ''}" width="96" height="96" decoding="async" draggable="false">`;
}
