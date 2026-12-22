// Cuánto dura una sesión: desde "Empezar" hasta ahora, sin las pausas. Al guardar, si pasó mucho desde la última
// serie marcada (la guardaste al llegar a la casa o al otro día), la sesión termina poco después de esa serie: así una
// sesión del lunes guardada el martes no queda de 24 horas.

export const MARGEN_ULTIMA_SERIE_MS = 15 * 60e3; // más que esto sin marcar nada: ya habías terminado
export const ENFRIAR_MS = 2 * 60e3; // lo que se suma después de la última serie

/**
 * La pausa de una sesión: { total, desde, tramos }.
 *  - total: milisegundos de las pausas ya terminadas.
 *  - desde: cuándo empezó la pausa en curso, o null.
 *  - tramos: [[inicio, fin], ...] de las terminadas, para saber cuáles caen entre dos series. Una pausa guardada antes
 *    de que existieran los tramos no los trae: se usa solo su total.
 */
export const enPausa = pausa => Boolean(pausa?.desde);

/** Milisegundos de pausa hasta `ahora`. */
export const msPausa = (pausa, ahora) => (pausa?.total || 0) + (pausa?.desde ? Math.max(0, ahora - pausa.desde) : 0);

/** Milisegundos de pausa entre dos momentos. Sin tramos (una pausa antigua) solo cuenta la pausa en curso. */
export function msPausaEntre(pausa, desde, hasta) {
  if (!pausa || !(hasta > desde)) return 0;
  const tramos = [...(pausa.tramos || []), ...(pausa.desde ? [[pausa.desde, Infinity]] : [])];
  return tramos.reduce((a, [ini, fin]) => a + Math.max(0, Math.min(fin, hasta) - Math.max(ini, desde)), 0);
}

/** Pausas entre el inicio de la sesión y `fin`. Sin tramos no se sabe cuándo fueron y se resta el total. */
const msPausaSesion = (pausa, inicio, fin) => (pausa?.tramos ? msPausaEntre(pausa, inicio, fin) : Math.min(msPausa(pausa, fin), Math.max(0, fin - inicio)));

/** Tiempo activo de la sesión en milisegundos. */
export function msActivos({ inicio, pausa = null, ahora }) {
  if (!inicio) return 0;
  return Math.max(0, ahora - inicio - msPausaSesion(pausa, inicio, ahora));
}

/** Cuándo tuvo que empezar la sesión para llevar `ms` activos ahora: se camina hacia atrás saltando las pausas. */
export function inicioPara({ ms, pausa = null, ahora }) {
  if (pausa && !pausa.tramos) return ahora - ms - msPausa(pausa, ahora);
  let t = pausa?.desde || ahora, falta = ms;
  for (const [ini, fin] of [...(pausa?.tramos || [])].sort((a, b) => b[0] - a[0])) {
    if (falta <= t - fin) break;
    falta -= Math.max(0, t - fin);
    t = ini;
  }
  return t - falta;
}

/**
 * Minutos a guardar. ultimaSerie: cuándo se marcó la última serie (o null).
 * El margen después de la última serie se mide sin las pausas: salir media hora y volver a terminar no es guardar tarde.
 * @returns número de minutos (1 o más) o null sin inicio
 */
export function minutosAlGuardar({ inicio, pausa = null, ultimaSerie = null, ahora }) {
  if (!inicio) return null;
  let fin = pausa?.desde || ahora; // en pausa, la sesión se detuvo ahí
  if (ultimaSerie && fin - ultimaSerie - msPausaEntre(pausa, ultimaSerie, fin) > MARGEN_ULTIMA_SERIE_MS) fin = ultimaSerie + ENFRIAR_MS;
  return Math.max(1, Math.round((fin - inicio - msPausaSesion(pausa, inicio, fin)) / 6e4)); // solo las pausas de antes del término
}

/** Pausar o reanudar: devuelve la pausa nueva. */
export function alternarPausa(pausa, ahora) {
  const total = pausa?.total || 0, desde = pausa?.desde || null;
  const tramos = pausa?.tramos || (total ? null : []); // con un total antiguo sin detalle, sigue sin detalle
  if (!desde) return { total, desde: ahora, ...(tramos ? { tramos } : {}) };
  const fin = Math.max(desde, ahora);
  return { total: total + fin - desde, desde: null, ...(tramos ? { tramos: [...tramos, [desde, fin]] } : {}) };
}
