// Arreglos al historial que vino de Hevy, aplicados al abrir (app/comun.js). No borran nada y se pueden repetir:
// 1. Una serie sin ejercicio del catálogo se vuelve a reconocer por su nombre de Hevy (el catálogo crece, por ejemplo
//    "Pendlay Row (Barbell)" → remo_pendlay, que no existía al importar).
// 2. "Bulgarian Split Squat" sin implemento no viene de Hevy: lo dejó la migración desde el tablero original, que
//    quitaba "(Dumbbell)". En Hevy se llama "Bulgarian Split Squat (Dumbbell)" (revisado contra las exportaciones el
//    15 de octubre de 2026), así que vuelve a ese nombre y a bulgara_mancuernas: su progreso no queda partido en dos.
// 3. Lo anotado con un ejercicio del banco ampliado que pasó al catálogo revisado queda en el revisado (nucleo/extras.js).
// 4. Lo anotado por lado en las isolaterales pasa a total (nucleo/brazos.js), también las series en curso (estado).
import { buscar } from './catalogo.js';
import { EXTRA_A_CATALOGO } from './extras.js';
import { sesionEnTotal, registroEnTotal } from './brazos.js';

const BULGARA_SIN_IMPLEMENTO = 'Bulgarian Split Squat';

/** Corrige las series en el lugar. estado: el del teléfono, para sus series en curso (una sola vez). @returns cuántas series cambió */
export function corregirHistorial(sesiones, indice, estado = null) {
  if (estado && !estado.brazosTotal) { registroEnTotal(estado.registro || {}); estado.brazosTotal = true; }
  let cambios = 0;
  for (const s of Array.isArray(sesiones) ? sesiones : []) {
    for (const x of [...(Array.isArray(s?.series) ? s.series : []), ...(Array.isArray(s?.notas) ? s.notas : [])]) {
      const id = EXTRA_A_CATALOGO[x?.ejercicio_id];
      if (id && indice.porId.has(id)) { x.ejercicio_id = id; cambios++; }
    }
    const total = sesionEnTotal(s);
    if (total !== s) { s.series = total.series; s.notas = total.notas; cambios++; }
    if (!String(s?.origen || '').startsWith('hevy')) continue;
    for (const x of Array.isArray(s.series) ? s.series : []) {
      if (x.ejercicio_nombre === BULGARA_SIN_IMPLEMENTO && x.ejercicio_id === 'bulgara') {
        x.ejercicio_id = 'bulgara_mancuernas'; x.ejercicio_nombre = `${BULGARA_SIN_IMPLEMENTO} (Dumbbell)`; cambios++;
      } else if (!x.ejercicio_id && x.ejercicio_nombre) {
        const e = buscar(indice, x.ejercicio_nombre);
        if (e) { x.ejercicio_id = e.id; cambios++; }
      }
    }
  }
  return cambios;
}
