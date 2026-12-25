// "Por foto de la máquina": todas las máquinas con su foto, por zona, para encontrar el ejercicio mirando la que hay al
// frente (Francisco, 22 de diciembre de 2026). Al tocar una, el banco muestra solo lo que se hace en ella.
import { indice, esc, $, avisar, IMAGENES, asegurarMaquinas } from './comun.js';
import { abrirHoja, cerrarHoja } from './hoja.js';
import { imagenVigente } from './imagenes.js';
import { maquinasPorZona } from '../nucleo/maquinas-foto.js';

const foto = id => { const r = imagenVigente(`img/ejercicios/mini/${id}.webp`); return IMAGENES.has(r) ? r : null; };

export async function elegirMaquina({ volver, alElegir }) {
  let zonas;
  try { zonas = maquinasPorZona(await asegurarMaquinas(), { porId: indice.porId, foto }); }
  catch { return avisar('No pude cargar las máquinas. Prueba de nuevo cuando tengas señal.', 'ojo'); }
  abrirHoja({
    titulo: '¿Qué máquina tienes al frente?', volver,
    contenido: `<div class="maquinas-foto">${zonas.map(z => `<section><h4>${esc(z.zona)}</h4><div class="maquinas-foto-grilla">${z.maquinas.map(m => `<button type="button" data-maquina-foto="${esc(m.id)}"><img src="${esc(m.foto)}" alt="" width="96" height="96" loading="lazy" decoding="async"><span>${esc(m.nombre)}</span></button>`).join('')}</div></section>`).join('')}</div>`,
    opciones: [], alElegir: () => {},
  });
  $('hoja').querySelector('.maquinas-foto').onclick = ev => {
    const b = ev.target.closest('[data-maquina-foto]');
    if (!b) return;
    const m = zonas.flatMap(z => z.maquinas).find(x => x.id === b.dataset.maquinaFoto);
    cerrarHoja();
    alElegir({ id: m.id, nombre: m.nombre, foto: m.foto, ejercicios: new Set(m.ejercicios) });
  };
}
