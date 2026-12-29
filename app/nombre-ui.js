// El nombre con que cada persona ve un ejercicio, en su ficha: elegir uno de los otros, escribir uno propio o volver al de
// Entreno (Francisco, 28 de diciembre de 2026). La regla está en nucleo/nombres-elegidos.js.
import { nombrePrincipal } from '../nucleo/catalogo.js';
import { LARGO_NOMBRE, elegirNombre, limpiarNombre, opcionesDeNombre, seLePuedeCambiar, yaSeLlamaAsi } from '../nucleo/nombres-elegidos.js';
import { E, indice, esc, avisar } from './comun.js';
import { datoCambiado } from './datos-nube.js';
import { abrirHoja, cerrarHoja } from './hoja.js';
import { icono } from './iconos.js';

/** Bajo el título de la ficha: cómo lo llama Entreno si la persona le puso otro, otros nombres y el botón para cambiarlo. */
export function nombresFichaHtml(ej) {
  if (!ej || ej.propio) return '';
  const { espanol, ingles } = opcionesDeNombre(ej), otros = [...espanol.slice(0, 3), ...ingles.slice(0, espanol.length ? 1 : 2)].filter(n => n !== ej.nombre);
  return `<div class="ficha-nombres">${ej.nombre_principal ? `<p class="suave">En Entreno: ${esc(ej.nombre_principal)}</p>` : ''}${otros.length ? `<p class="suave">También: ${esc(otros.join(', '))}</p>` : ''}
    ${seLePuedeCambiar(ej) ? `<button type="button" class="enlace" id="cambiar-nombre">Cambiar el nombre</button>` : ''}</div>`;
}

/** La hoja para elegirlo. alCambiar() redibuja la ficha con el nombre nuevo. */
export function elegirNombreEnHoja(ej, { volver, alCambiar }) {
  const principal = nombrePrincipal(ej), { espanol, ingles } = opcionesDeNombre(ej);
  const opciones = [{ nombre: principal, detalle: 'El nombre de Entreno', grupo: 0 }, ...espanol.map(nombre => ({ nombre, grupo: 1 })), ...ingles.map(nombre => ({ nombre, detalle: 'En inglés', grupo: 2 }))];
  const propio = opciones.every(o => o.nombre !== ej.nombre) ? ej.nombre : '';
  const usar = nombre => {
    const n = limpiarNombre(nombre);
    if (!n) return;
    const otro = n === principal ? null : yaSeLlamaAsi(n, ej, indice);
    E.ajustesSesion = { ...(E.ajustesSesion || {}), nombres: elegirNombre(E.ajustesSesion?.nombres, ej, n) };
    datoCambiado('ajustes_sesion'); // guardar() pone el nombre en toda la app (alinearNombres)
    alCambiar();
    // Con el aviso del otro ejercicio, el nombre nuevo no se repite: ya se ve en el título, y el aviso muestra solo tres líneas.
    avisar(n === principal ? 'Volvió al nombre de Entreno.' : otro ? `Listo. Ojo: ${nombrePrincipal(otro)} también se conoce así.` : `Ahora se llama ${n}.`);
  };
  abrirHoja({
    titulo: '¿Cómo quieres llamarlo?', volver, notaEntera: true,
    nota: 'Lo ves así en toda la app, solo tú. Tus registros no cambian y lo encuentras por cualquiera de sus nombres.',
    contenido: `<form class="nombre-propio" id="nombre-propio"><label class="pequeno" for="nombre-propio-texto">Escribe el tuyo</label>
      <div><input type="text" id="nombre-propio-texto" maxlength="${LARGO_NOMBRE}" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" value="${esc(propio)}" placeholder="${esc(ej.nombre)}"><button type="submit" class="boton primario" disabled>Usar</button></div>
      <p class="pequeno suave" id="nombre-propio-aviso" role="status"></p></form>${opciones.length > 1 ? '<p class="nombre-o pequeno">O elige uno</p>' : ''}`,
    opciones: opciones.map((o, i) => ({ ...o, valor: String(i), ...(o.nombre === ej.nombre ? { icono: icono('visto'), clase: 'confirmar', detalle: o.detalle ? `${o.detalle} · el que ves ahora` : 'El que ves ahora' } : { letra: '' }) })),
    alElegir: v => usar(opciones[Number(v)].nombre),
    alPintar: hoja => {
      const campo = hoja.querySelector('#nombre-propio-texto'), boton = hoja.querySelector('#nombre-propio button'), aviso = hoja.querySelector('#nombre-propio-aviso');
      campo.oninput = () => {
        const n = limpiarNombre(campo.value), otro = n && n !== principal && yaSeLlamaAsi(n, ej, indice);
        boton.disabled = !n || n === ej.nombre;
        aviso.textContent = otro ? `${nombrePrincipal(otro)} también se conoce así. Puedes usarlo igual.` : '';
      };
      hoja.querySelector('#nombre-propio').onsubmit = ev => { ev.preventDefault(); if (boton.disabled) return; const n = campo.value; cerrarHoja(); usar(n); };
    },
  });
}
