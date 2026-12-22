// Lo escrito en una serie antes de marcarla (22 de diciembre de 2026). Al probar la app con usuarios inventados, "ocho" se
// contaba en silencio como las 12 repeticiones del plan, y una serie de -5 kg quedaba en verde y restaba del volumen.
// Aquí se frena solo lo que no es un número posible (regla 12 de AGENTS.md: la app nunca bloquea lo que la persona quiere
// hacer): un peso muy alto o muchas repeticiones se anotan igual.
const CAMPOS = {
  kg: { nombre: 'el peso', ejemplo: '42,5', max: 9999, minimo: 0 },
  reps: { nombre: 'las repeticiones', ejemplo: '8', max: 9999, minimo: 0, entero: true },
  reps2: { nombre: 'las repeticiones del lado 2', ejemplo: '8', max: 9999, minimo: 0, entero: true },
  dist: { nombre: 'la distancia', ejemplo: '2,5', max: 9999, minimo: 0 },
};

/**
 * @param escrito { kg, reps, reps2, dist }: el texto de cada campo, tal como está en la pantalla (vacío: sin escribir)
 * @param numero  el lector de números de la app (app/comun.js)
 * @returns { campo, texto } de lo primero que no se entiende, o null si se puede marcar
 */
export function errorEscrito(escrito, numero) {
  for (const [campo, c] of Object.entries(CAMPOS)) {
    const t = String(escrito?.[campo] ?? '').trim();
    if (!t) continue;
    const n = numero(t);
    if (n == null || n < c.minimo || n > c.max) return { campo, texto: `No entendí ${c.nombre}: "${t.slice(0, 12)}". Escríbelo con números, por ejemplo ${c.ejemplo}.` };
    if (c.entero && !Number.isInteger(n)) return { campo, texto: `${c.nombre[0].toUpperCase()}${c.nombre.slice(1)} van enteras, por ejemplo ${c.ejemplo}.` };
  }
  return null;
}

/** Un segundo toque al tiro sobre la misma marca es el mismo toque, no "desmarcar": con las manos cansadas se toca dos veces. */
export const MISMO_TOQUE_MS = 450;
export const esMismoToque = (anterior, clave, ahora) => Boolean(anterior && anterior.clave === clave && ahora - anterior.t < MISMO_TOQUE_MS);
