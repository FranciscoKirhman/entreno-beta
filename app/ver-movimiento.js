// La figura en grande, en una hoja (app/hoja.js): se toca la figura de la ficha, o la imagen chica mientras se eligen
// ejercicios, y se ve cómo se hace sin salir de donde se estaba (Francisco, 25 de diciembre de 2026: "poder apretarlo
// para poder ver el detalle, cómo funciona el ejercicio").
import { TECNICA, indice, esc } from './comun.js';
import { abrirHoja } from './hoja.js';
import { icono } from './iconos.js';
import { dibujoEjercicio, tiraEjercicio } from './imagenes.js';
import { montarAnimacion } from './animacion-ui.js';
import { animacionDe, zonaCadera } from '../nucleo/animaciones.js';
import { parteEn } from '../nucleo/cuadros-movimiento.js';
import { tecnicaDe } from '../nucleo/ficha.js';
import { NOMBRE_MUSCULO, lista, mayuscula } from './musculos.js';

const musculos = xs => mayuscula(lista(xs.map(m => NOMBRE_MUSCULO[m] || m)));

/** Si hay algo que mostrar: figura 3D, ilustración o animación. Los creados y el banco ampliado no tienen. */
export const hayMovimiento = id => Boolean(tiraEjercicio(id) || dibujoEjercicio(id) || animacionDe(id));

export function verMovimiento(id, { volver = null } = {}) {
  const ej = indice.porId.get(id);
  if (!ej || !hayMovimiento(id)) return;
  const tira = tiraEjercicio(id), anim = animacionDe(id), dibujo = tira || anim ? null : dibujoEjercicio(id);
  const t = tecnicaDe(ej, TECNICA);
  abrirHoja({
    titulo: ej.nombre, volver, cerrar: 'Cerrar', opciones: [],
    contenido: `<div class="movimiento-grande">
      ${dibujo ? `<img class="ficha-dibujo" src="${dibujo}" alt="Cómo se hace: ${esc(ej.nombre)}" width="960" height="640">`
        : '<div class="ficha-animacion" data-figura-grande></div><div class="control-repeticion" data-sin-arrastre></div>'}
      <p class="pequeno suave">Principal: ${esc(musculos(ej.musculos_primarios))}${ej.musculos_secundarios.length ? `<br>Secundarios: ${esc(musculos(ej.musculos_secundarios))}` : ''}</p>
      <ol class="pasos">${t.pasos.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      ${t.ojo.length ? `<p class="pequeno"><strong>Evita</strong> · ${esc(t.ojo.join(' '))}</p>` : ''}
    </div>`,
    alElegir: () => {},
    alPintar: hoja => {
      const caja = hoja.querySelector('[data-figura-grande]');
      if (caja) montarAnimacion(caja, anim, { tira, desde: parteEn(anim, ej), controles: hoja.querySelector('.control-repeticion'), nombre: ej.nombre, musculos: { primarios: ej.musculos_primarios, secundarios: ej.musculos_secundarios, cadera: zonaCadera(ej) } });
    },
  });
}

/** Deja la figura de la ficha como un botón: al tocarla se abre en grande. */
export function ampliable(caja, id) {
  const ej = indice.porId.get(id);
  if (!caja || !ej) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ampliar-figura';
  b.setAttribute('aria-label', `Ver en grande cómo se hace: ${ej.nombre}`);
  b.setAttribute('aria-haspopup', 'dialog');
  b.innerHTML = `<span aria-hidden="true">${icono('ampliar')}</span>`;
  b.onclick = () => verMovimiento(id, { volver: b });
  caja.append(b);
}
