// Imágenes de los ejercicios: el dibujo de cómo se hace (cuando llega de ChatGPT) o, mientras tanto, el ícono de su
// máquina; si no usa máquina, la imagen del músculo que más trabaja. Nunca se pide una imagen que no existe.
import { IMAGENES, indice, esc, R } from './comun.js';
import { COLUMNAS_FIGURA, CUADROS, CUADROS_FIGURA } from '../nucleo/cuadros-movimiento.js';
import { imagenMusculo } from './musculos.js';
import { icono } from './iconos.js';

// La máquina que mejor representa el ejercicio va primero (la prensa dice más que "banco").
const ORDEN_EQUIPO = ['rueda_abdominal', 'banco_predicador', 'barra_ez', 'prensa', 'extension_cuadriceps', 'curl_femoral', 'hip_thrust_maquina', 'abductora', 'kickback_maquina', 'jalon', 'smith',
  'poleas', 'maquinas', 'barra_dominadas', 'paralelas', 'barra_rack', 'kettlebells', 'mancuernas', 'bandas', 'escaladora', 'trotadora', 'bicicleta', 'remoergometro', 'banco'];

export const hayImagen = ruta => IMAGENES.has(ruta);
export const dibujoEjercicio = id => (hayImagen(`img/ejercicios/${id}.webp`) ? `img/ejercicios/${id}.webp` : null);

/** La figura 3D de un ejercicio (herramientas/figuras.mjs), de hombre o de mujer según el perfil; si falta una, la otra. */
function figura(id, carpeta = 'img/figuras') {
  const hombre = `${carpeta}/${id}.webp`, mujer = `${carpeta}/${id}_mujer.webp`;
  return (R()?.sexo === 'femenino' ? [mujer, hombre] : [hombre, mujer]).find(hayImagen) || null;
}

/** El ejercicio en movimiento, para la ficha (nucleo/cuadros-movimiento.js): la figura 3D o, mientras no llega, la
 *  ilustración en cuatro cuadros. Si no hay ninguna, null. */
export function tiraEjercicio(id) {
  const src = figura(id);
  if (src) return { src, mini: srcMiniatura(id), cuadros: CUADROS_FIGURA, columnas: COLUMNAS_FIGURA };
  return hayImagen(`img/movimiento/${id}.webp`) ? { src: `img/movimiento/${id}.webp`, mini: srcMiniatura(id), cuadros: CUADROS } : null;
}

/** La imagen chica que corresponde hoy: si una ruta guardada es la de un ejercicio que ya tiene figura 3D, esa. */
export function imagenVigente(ruta) {
  const id = /^img\/ejercicios\/mini\/(\w+)\.webp$/.exec(ruta || '')?.[1];
  return id && figura(id, 'img/figuras/mini') || ruta;
}

/** Ícono de la máquina principal de un ejercicio, o null si no usa ninguna. */
export function maquinaDe(ej) {
  const eq = ORDEN_EQUIPO.find(q => ej.equipamiento?.includes(q) && hayImagen(`img/equipos/${q}.webp`));
  return eq ? { id: eq, src: `img/equipos/${eq}.webp` } : null;
}

/** Misma referencia en las listas, las opciones de cambio y la copia sin conexión. */
function referencia(id) {
  const ruta = imagenVigente(`img/ejercicios/mini/${id}.webp`);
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
