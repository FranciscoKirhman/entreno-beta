// Qué pasó con las figuras 3D en este teléfono: si la película se ve y, si no, en qué paso se cayó y con qué error. Sirve
// para saber por una captura por qué un teléfono no la muestra. Se ve en Perfil, al final (versión de prueba), junto a los
// tiempos (app/medicion.js). Queda solo en este teléfono, no se envía, y no dice nada de la persona ni de su entrenamiento.
const CLAVE = 'entreno-figuras-3d', MAX = 6;
let sinGuardar = null; // lo anotado cuando no hay espacio: se ve mientras la app siga abierta

function leer() {
  let d = sinGuardar;
  if (!d) try { d = JSON.parse(localStorage.getItem(CLAVE)); } catch { /* sin acceso o dañado: parte vacío */ }
  return Array.isArray(d?.fallas) ? d : { fallas: [], vista: null };
}
function guardar(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); sinGuardar = null; } catch { sinGuardar = d; } }
const ahora = () => new Date().toLocaleString('es-CL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Una caída. forma: cómo se abrió el decodificador; paso: qué estaba haciendo; error: lo que dijo el teléfono, si dijo. */
export function anotarFalla({ forma, paso, error = null, salieron, ms }) {
  const dijo = error ? `${error.name || 'Error'}: ${String(error.message || '').slice(0, 120)}` : 'sin aviso del teléfono';
  const d = leer();
  d.fallas.unshift(`${ahora()}, ${forma}, ${paso}: ${dijo} (${salieron} ${salieron === 1 ? 'cuadro' : 'cuadros'}, ${Math.round(ms)} ms)`);
  d.fallas.length = Math.min(d.fallas.length, MAX);
  guardar(d);
}

/** La primera vez que se ve una película en esta apertura. */
export function anotarVista({ forma, ms }) {
  guardar({ ...leer(), vista: `${ahora()}, ${forma}, primer cuadro a los ${Math.round(ms)} ms` });
}

/** Las filas para el detalle de Perfil: [nombre, texto]. existe: si el teléfono trae decodificador. */
export function filasFiguras(existe) {
  const { fallas, vista } = leer(), ua = navigator.userAgent.match(/iPhone OS [\d_]+|Android [\d.]+|Mac OS X [\d_]+|Version\/[\d.]+|Chrome\/\d+/g) || [];
  const instalada = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  return [
    ['Figuras 3D', `${existe ? 'con decodificador' : 'sin decodificador: se usa la tira de respaldo'}, ${instalada ? 'app instalada' : 'en el navegador'}${ua.length ? `, ${ua.join(', ').replaceAll('_', '.')}` : ''}`],
    ['Última película vista', vista || 'ninguna'],
    ['Caídas de la película', fallas.length ? fallas.join('\n') : 'ninguna'],
  ];
}
