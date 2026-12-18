// Cuándo avisar que Entreno no pudo guardar en el teléfono (revisión del 18 de diciembre de 2026).
// El 13 de octubre de 2026 se quitó el aviso fijo arriba de la pantalla con el botón de respaldo: interrumpía el
// entrenamiento. Pero desde entonces un guardado fallido no se veía en ninguna parte, y quien seguía anotando podía
// perder la sesión al cerrar la app. Ahora sale un aviso corto, de los que se van solos y quedan en la campana: solo si
// el fallo sigue unos segundos después (no por un tropiezo que el siguiente guardado arregla), y como mucho cada
// 10 minutos mientras siga fallando.

/** Espera antes de avisar: si el siguiente guardado funciona, no se avisa nada. */
export const ESPERA_AVISO_GUARDADO_MS = 2500;
/** Mientras siga fallando, el aviso se repite como mucho cada tanto. */
export const REPETIR_AVISO_GUARDADO_MS = 10 * 60_000;

/** Si toca mostrar el aviso ahora: hay un fallo vigente y no se avisó en el último rato. */
export function tocaAvisoGuardado({ fallo, ultimoAviso = null, ahora }) {
  if (!fallo) return false;
  return ultimoAviso == null || ahora - ultimoAviso >= REPETIR_AVISO_GUARDADO_MS;
}

/** El texto del aviso: dice qué pasó y dónde está el respaldo. */
export function textoAvisoGuardado(fallo) {
  const texto = String(fallo || '').trim();
  if (/Perfil/.test(texto)) return texto;
  return /respaldo/i.test(texto) ? `${texto} Está en Perfil, Respaldo.` : `${texto} Descarga un respaldo en Perfil, Respaldo.`.trim();
}
