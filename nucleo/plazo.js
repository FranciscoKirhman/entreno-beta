// Tiempo límite para una llamada a la cuenta. Con la red colgada (pasa en el iPhone al salir del gimnasio o con poca
// señal) un fetch puede quedar esperando para siempre: el Coach se quedaba en "Pensando…" y la cola de subidas
// (app/cola.js), que va de a una, no subía nada más. Al cumplirse el plazo se corta la llamada y se informa como un 504,
// igual que un servidor que tardó: el Coach busca la respuesta guardada y la cola reintenta después.
// Revisión del 18 de diciembre de 2026.

/** Plazo de las funciones del servidor: el Coach con IA puede tardar, y el servidor corta las suyas a los 150 s. */
export const PLAZO_FUNCION_MS = 150_000;
/** Plazo para subir una sesión: es una sola consulta a la base. */
export const PLAZO_SESION_MS = 45_000;

/**
 * Corre `hacer(signal)` con un tiempo límite. `signal` va al fetch para cortarlo de verdad.
 * Si se cumple el plazo, rechaza con un error de estado 504 cuyo mensaje dice que la conexión no respondió.
 */
export async function conPlazo(ms, hacer) {
  const corte = typeof AbortController === 'function' ? new AbortController() : null;
  let reloj;
  const plazo = new Promise((_, rechazar) => {
    reloj = setTimeout(() => {
      corte?.abort();
      rechazar(Object.assign(new Error('La conexión no respondió a tiempo.'), { status: 504, sinRespuesta: true }));
    }, ms);
  });
  try {
    return await Promise.race([Promise.resolve().then(() => hacer(corte?.signal)), plazo]);
  } finally { clearTimeout(reloj); }
}
