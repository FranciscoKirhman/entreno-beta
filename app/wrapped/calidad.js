/* A qué calidad se dibuja, según lo que tardó este teléfono con las escenas de verdad. */
export const TOPE = 2.6, PISO = 1; // puntos por punto de pantalla: con el suavizado de bordes, sobre 2,6 ya no se nota
/** Cuántos puntos puede pintar una escena: cuesta a + b por punto, y le caben ms milisegundos. Entre el piso y el tope. */
export function puntosQueCaben({ a, b, ms, piso, tope }) { if (!(b > 0)) return tope; return Math.round(Math.max(piso, Math.min(tope, (ms - a) / b))); }
