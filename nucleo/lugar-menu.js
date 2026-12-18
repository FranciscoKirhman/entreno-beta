// Dónde se abre un menú flotante junto al botón que lo abrió (app/hoja.js, abrirMenu). Sin pantalla: solo cuentas.

/** Dónde va el menú: alineado al borde derecho del botón, abajo si cabe y si no arriba, siempre dentro de la pantalla.
 *  `origen` es el centro del botón medido desde el menú, para que crezca desde ahí. */
export function lugarMenu(boton, ancho, alto, pantalla, margen = 8, separacion = 6) {
  const left = Math.max(margen, Math.min(boton.right - ancho, pantalla.ancho - ancho - margen));
  const abajo = boton.bottom + separacion;
  const cabeAbajo = abajo + alto <= pantalla.alto - margen;
  const top = cabeAbajo ? abajo : Math.max(margen, boton.top - separacion - alto);
  return { left, top, origenX: boton.left + boton.width / 2 - left, origenY: boton.top + boton.height / 2 - top };
}
