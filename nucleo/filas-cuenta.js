// Guardar los lugares y las lesiones del cuestionario sin borrarlos y crearlos de nuevo (revisión del 18 de diciembre de
// 2026). Antes, cada guardado del cuestionario borraba todos los lugares de la cuenta y los volvía a crear: como los días
// del plan apuntan a su lugar (plan_dias.lugar_id, que se vacía al borrar el lugar), cada cambio de ajustes dejaba todos
// los días del plan sin lugar en la cuenta. Con las lesiones se perdía el historial. Ahora se compara lo que hay con lo
// que debe quedar: lo que sigue se mantiene (y se actualiza si cambió), lo nuevo se agrega y lo que sobra sale.

/** La fila de la cuenta para cada lugar del cuestionario. El primero es el principal. */
export function filaLugar(l, i, usuario) {
  return { user_id: usuario, nombre: l.nombre || `Lugar ${i + 1}`, tipo: l.tipo || 'gimnasio_completo', equipamiento: l.equipamiento || [],
    mancuerna_max_kg: l.mancuerna_max_kg || null, incremento_minimo_kg: Number(l.incremento_minimo_kg) || 2.5, principal: i === 0 };
}
/** La fila de la cuenta para cada lesión o molestia del cuestionario. */
export function filaLesion(l, usuario) {
  return { user_id: usuario, region: l.region, lado: l.lado || null, tipo: l.tipo || 'molestia', intensidad: l.intensidad ?? null,
    gatillantes: l.gatillantes || null, desde: l.desde || null, alta: l.alta || null, activa: true };
}

const texto = x => String(x ?? '').trim().toLowerCase();
/** Un lugar es el mismo si tiene el mismo nombre (los días del plan lo buscan por nombre al guardarse). */
export const claveLugar = f => texto(f.nombre);
/** Una lesión es la misma si es la misma zona, el mismo lado y el mismo tipo. */
export const claveLesion = f => `${texto(f.region)}|${texto(f.lado)}|${texto(f.tipo)}`;

// La cuenta devuelve los números como texto ("2.50") y los arreglos en otro orden posible: se comparan como valores.
const igual = (a, b) => {
  if (Array.isArray(a) || Array.isArray(b)) return JSON.stringify([...(a || [])].sort()) === JSON.stringify([...(b || [])].sort());
  if (a == null || b == null) return a == null && b == null;
  if (typeof a === 'number' || typeof b === 'number') return Number(a) === Number(b);
  return String(a) === String(b);
};
const cambio = (existente, fila) => Object.keys(fila).some(k => !igual(existente[k], fila[k]));

/**
 * Qué hacer para que la cuenta quede con `deseadas`, partiendo de `existentes` (con su id).
 * Devuelve { actualizar: filas con id (solo las que cambiaron), insertar: filas nuevas, sobran: las existentes que ya no van }.
 * Cada existente se usa una vez: dos lugares con el mismo nombre ocupan dos filas.
 */
export function planFilas(existentes, deseadas, claveDe) {
  const libres = Array.isArray(existentes) ? [...existentes] : [], actualizar = [], insertar = [];
  for (const fila of Array.isArray(deseadas) ? deseadas : []) {
    const i = libres.findIndex(e => claveDe(e) === claveDe(fila));
    if (i < 0) { insertar.push(fila); continue; }
    const [e] = libres.splice(i, 1);
    if (cambio(e, fila)) actualizar.push({ ...fila, id: e.id });
  }
  return { actualizar, insertar, sobran: libres };
}
