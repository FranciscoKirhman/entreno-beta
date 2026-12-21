// Cuándo una copia vieja del teléfono se puede borrar entera (18 de diciembre de 2026).
// En el teléfono quedaban copias completas de antes de la cuenta: el perfil local de octubre y los perfiles de prueba
// de la primera beta. Se borran solo si todo lo anotado en ellas ya está en la cuenta abierta (el traslado de octubre
// subió las sesiones con su mismo id). Si falta cualquier cosa, la copia no se borra: queda aparte en IndexedDB, fuera
// de los 5 MB de Safari, y se recupera al volver a ese perfil. El plan, las respuestas y los ajustes no cuentan:
// la cuenta tiene los suyos.

const ids = xs => new Set((Array.isArray(xs) ? xs : []).map(x => x?.id).filter(Boolean));
const lista = xs => (Array.isArray(xs) ? xs : []);
const anotada = s => s && (s.kg != null || s.reps != null || s.hecho);
const clave = t => `${t?.suplemento_id}|${t?.fecha}|${t?.hora}`;

/** true si todo lo anotado en la copia vieja está en el estado de la cuenta; ante la duda, false. */
export function copiaYaEnCuenta(vieja, cuenta) {
  if (!vieja || typeof vieja !== 'object' || Array.isArray(vieja) || !cuenta || typeof cuenta !== 'object') return false;
  if (lista(vieja.pendientes).length) return false;
  const sesiones = ids(cuenta.sesiones), fechas = new Set(lista(cuenta.sesiones).map(s => s?.fecha));
  if (!lista(vieja.sesiones).filter(s => s?.origen !== 'ejemplo').every(s => s?.id && sesiones.has(s.id))) return false;
  // Series marcadas de un día que nunca se cerró como sesión: no están en la cuenta.
  for (const [fecha, dia] of Object.entries(vieja.registro || {})) {
    if (Object.values(dia || {}).some(xs => lista(xs).some(anotada)) && !fechas.has(fecha)) return false;
  }
  for (const campo of ['indicaciones', 'ejerciciosPropios', 'suplementos']) {
    const enCuenta = ids(cuenta[campo]);
    if (!lista(vieja[campo]).every(x => x?.id && enCuenta.has(x.id))) return false;
  }
  for (const campo of ['bienestar', 'notasFijas']) {
    const enCuenta = cuenta[campo] && typeof cuenta[campo] === 'object' ? cuenta[campo] : {};
    if (!Object.keys(vieja[campo] || {}).every(k => k in enCuenta)) return false;
  }
  const medidas = new Set(lista(cuenta.medidas).map(m => m?.fecha));
  if (!lista(vieja.medidas).every(m => m?.fecha && medidas.has(m.fecha))) return false;
  const tomas = new Set(lista(cuenta.tomas).map(clave));
  return lista(vieja.tomas).every(t => tomas.has(clave(t)));
}
