// "Por foto de la máquina": todas las máquinas con su foto, por zona, para encontrar el ejercicio mirando la que hay al
// frente (Francisco, 22 de diciembre de 2026). Al tocar una, el banco muestra solo lo que se hace en ella.
import { indice, esc, $, avisar, IMAGENES, asegurarMaquinas } from './comun.js';
import { abrirHoja, cerrarHoja } from './hoja.js';
import { imagenVigente } from './imagenes.js';
import { buscarMaquinas, maquinasPorZona } from '../nucleo/maquinas-foto.js';
import { icono } from './iconos.js';

const foto = id => { const r = imagenVigente(`img/ejercicios/mini/${id}.webp`); return IMAGENES.has(r) ? r : null; };

const elegida = m => ({ id: m.id, nombre: m.nombre, foto: m.foto, ejercicios: new Set(m.ejercicios) });
/** La foto de la máquina o, si no tiene una propia, un ícono (nunca la foto de otra). */
export const fotoMaquina = (m, lado) => (m.foto ? `<img src="${esc(m.foto)}" alt="" width="${lado}" height="${lado}" loading="lazy" decoding="async">` : `<span class="maquina-sin-foto" aria-hidden="true">${icono('pesa')}</span>`);

/** Las máquinas que calzan con lo escrito en el buscador, con su foto (datos: contenido/maquinas.json). */
export function maquinasEscritas(datos, texto) {
  const ids = buscarMaquinas(datos, texto).map(m => m.id);
  if (!ids.length) return [];
  const todas = new Map(maquinasPorZona(datos, { porId: indice.porId, foto }).flatMap(z => z.maquinas).map(m => [m.id, m]));
  return ids.map(id => todas.get(id)).filter(Boolean).map(elegida);
}

export async function elegirMaquina({ volver, alElegir }) {
  let zonas;
  try { zonas = maquinasPorZona(await asegurarMaquinas(), { porId: indice.porId, foto }); }
  catch { return avisar('No pude cargar las máquinas. Prueba de nuevo cuando tengas señal.', 'ojo'); }
  abrirHoja({
    titulo: '¿Qué máquina tienes al frente?', volver,
    contenido: `<div class="maquinas-foto">${zonas.map(z => `<section><h4>${esc(z.zona)}</h4><div class="maquinas-foto-grilla">${z.maquinas.map(m => `<button type="button" data-maquina-foto="${esc(m.id)}">${fotoMaquina(m, 96)}<span>${esc(m.nombre)}</span></button>`).join('')}</div></section>`).join('')}</div>`,
    opciones: [], alElegir: () => {},
  });
  $('hoja').querySelector('.maquinas-foto').onclick = ev => {
    const b = ev.target.closest('[data-maquina-foto]');
    if (!b) return;
    const m = zonas.flatMap(z => z.maquinas).find(x => x.id === b.dataset.maquinaFoto);
    cerrarHoja();
    alElegir(elegida(m));
  };
}
