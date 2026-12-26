// Un entrenamiento aparte del plan: la sesión libre y las rutinas (26 de diciembre de 2026). Francisco abrió Sesión libre
// solo para mirar unos ejercicios, la descartó y la app ya le había borrado la sesión de pierna que tocaba ese día, en el
// teléfono y en la cuenta: "que nunca más pase eso". Antes la sesión libre reemplazaba el día en el plan y descartarla
// borraba lo anotado, pero no devolvía el día.
//
// La regla: abrir, armar, dejar o terminar una sesión aparte nunca reemplaza lo planificado.
//  1. Mientras está abierta, el día del plan en este teléfono es la sesión aparte y lleva adentro lo que tocaba
//     (`planificado`, o null si ese día no había sesión) y lo anotado de antes (`antes`). A la cuenta sube siempre lo que
//     tocaba (diasDeCuenta): ahí el día nunca se pierde, aunque el teléfono se borre.
//  2. Si se deja sin entrenar, vuelve lo que tocaba con lo que ya tenía anotado y no queda rastro (cerrarAparte). Nada
//     anotado y una hora sin usarla, o el día ya pasado, es haberla dejado (dejadasSinUsar).
//  3. Si se termina, queda en el historial como una sesión aparte (PREFIJO en id_externo, que ya viaja a la cuenta) y el
//     día sigue disponible: no lo da por hecho ni impide hacerlo el mismo día.
//  4. En un día sin sesión, la que se termina queda como la sesión de ese día, igual que antes.

// Lo de una sesión vive en E[clave][fecha] (nucleo/sesion-borrador.js).
export const CLAVES_SESION = ['inicioSesion', 'pausas', 'registro', 'filas', 'aproxPuestas', 'notas', 'pasos', 'pasosClaves', 'pasosSaltados',
  'pasosMedidas', 'pasosOmitidos', 'cardioHecho', 'retirados', 'vivaHecho', 'vivaNo', 'tiempoHoy'];
const CLAVES = [...CLAVES_SESION, 'vivaPend', 'sugeridos'];
const PREFIJO = 'aparte:';
export const DEJADA_MS = 60 * 60000;

/** El día del plan tiene abierta una sesión aparte. */
export const esAparte = d => Boolean(d) && d.planificado !== undefined;
/** Una sesión guardada que se hizo aparte de lo planificado de su día. */
export const sesionAparte = s => String(s?.id_externo || '').startsWith(PREFIJO);
export const marcaAparte = id => `${PREFIJO}${id}`;
/** Una sesión anotada en la app que es la de su día (no importada ni aparte). */
export const esDelDia = s => Boolean(s) && !s.origen && !sesionAparte(s);

const diaDe = (plan, f) => plan?.dias?.find(d => d.fecha === f) || null;
const ordenar = dias => dias.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
const conDatos = filas => Array.isArray(filas) && filas.some(s => s?.hecho || s?.kg != null || s?.reps != null);
const conHechas = filas => Array.isArray(filas) && filas.some(s => s?.hecho);
const seriesHechas = (estado, f) => Object.values(estado.registro?.[f] || {}).some(conHechas);

/** ¿La sesión de ese día ya se guardó? Con una aparte abierta, no: la que está en curso es la aparte. */
export const guardadaEnDia = (estado, f) => !esAparte(diaDe(estado.plan, f)) && (estado.sesiones || []).some(s => s.fecha === f && esDelDia(s));

/** Lo que tocaba ese día, en su fecha actual; null si no había sesión. */
export const planificadoDe = d => (d?.planificado ? { ...structuredClone(d.planificado), fecha: d.fecha } : null);

/** Los días como van en la cuenta: lo que tocaba, nunca la sesión aparte que está abierta en el teléfono. */
export function diasDeCuenta(dias) {
  return dias?.some(esAparte) ? dias.flatMap(d => (esAparte(d) ? planificadoDe(d) || [] : d)) : dias;
}
/** ¿El cambio solo toca la sesión aparte? Entonces en la cuenta no cambia nada y no hay qué subir. */
export function soloAparte(anterior, nuevo) {
  if (!anterior?.dias || !nuevo?.dias || ![...anterior.dias, ...nuevo.dias].some(esAparte)) return false;
  const cuenta = p => JSON.stringify({ ...p, dias: diasDeCuenta(p.dias) });
  return cuenta(anterior) === cuenta(nuevo);
}

/**
 * Un cambio del plan que mueve o intercambia el día con una sesión aparte abierta mueve lo que tocaba, no la sesión abierta:
 * esa sigue en su fecha, y debajo queda lo que llegó a ese día. Cambia `nuevo`, que es la copia que se va a guardar.
 */
export function seguirAparte(anterior, nuevo) {
  for (const a of (anterior?.dias || []).filter(esAparte)) {
    const movida = nuevo?.dias?.find(d => esAparte(d) && d.abierta === a.abierta && d.fecha !== a.fecha);
    if (!movida || nuevo.libre) continue;
    const original = planificadoDe(movida), llega = diaDe(nuevo, a.fecha);
    const { planificado, antes, abierta, ...suyo } = { ...movida, fecha: a.fecha };
    nuevo.dias = ordenar([...nuevo.dias.filter(d => d !== movida && d !== llega), ...(original ? [original] : []),
      { ...suyo, planificado: llega || null, antes, abierta }]);
  }
  return nuevo;
}

/** El plan con lo que tocaba ese día de vuelta en su lugar. No cambia lo que recibe. */
export function planDevuelto(plan, f) {
  const d = diaDe(plan, f);
  if (!esAparte(d)) return plan;
  const original = planificadoDe(d);
  return { ...plan, dias: ordenar([...plan.dias.filter(x => x !== d), ...(original ? [original] : [])]) };
}

const fotoDe = (estado, f) => Object.fromEntries(CLAVES.filter(k => estado[k]?.[f] != null).map(k => [k, structuredClone(estado[k][f])]));
const borrar = (estado, f) => { for (const k of CLAVES) if (estado[k]?.[f] !== undefined) delete estado[k][f]; };
const reponer = (estado, f, foto) => { borrar(estado, f); for (const [k, v] of Object.entries(foto || {})) (estado[k] ||= {})[f] = structuredClone(v); };

/**
 * Prepara la sesión aparte de hoy: `plan` ya trae el día nuevo. Le guarda adentro lo que tocaba y lo anotado de antes, y
 * deja limpio lo de hoy en `estado`. Con series o cardio ya hechos y sin guardar, eso se suma a la sesión aparte (como
 * antes: `junta`), para que al terminar quede todo guardado; igual, si se deja, vuelve a su sesión.
 * Cambia `estado` y el día de `plan`. @returns {{junta: boolean, deshacer: () => void}}
 */
export function abrirAparte(estado, plan, f, ahora = Date.now()) {
  const dia = diaDe(plan, f), actual = diaDe(estado.plan, f), foto = fotoDe(estado, f);
  if (!dia || plan.libre) return { junta: true, deshacer: () => {} };
  const junta = !guardadaEnDia(estado, f) && (seriesHechas(estado, f) || Boolean(estado.cardioHecho?.[f]?.hecho));
  dia.planificado = esAparte(actual) ? structuredClone(actual.planificado) : actual ? structuredClone(actual) : null;
  dia.antes = esAparte(actual) ? structuredClone(actual.antes || {}) : foto;
  dia.abierta = ahora;
  if (!junta) borrar(estado, f);
  return { junta, deshacer: () => reponer(estado, f, foto) };
}

/** ¿Se anotó algo en la sesión aparte que no venía de antes? */
export function anotadoAparte(estado, d) {
  const f = d.fecha, antes = d.antes || {};
  const nuevas = Object.entries(estado.registro?.[f] || {}).some(([id, filas]) => conDatos(filas) && JSON.stringify(filas) !== JSON.stringify(antes.registro?.[id]));
  return nuevas || Boolean(estado.cardioHecho?.[f]?.hecho) && !antes.cardioHecho?.hecho;
}

/**
 * Cierra la sesión aparte de ese día. Cambia `estado`.
 *  - dejada: vuelve lo que tocaba, con lo anotado de antes, y no queda nada de la sesión aparte.
 *  - terminada: ya se guardó en el historial. Vuelve lo que tocaba, listo para hacerse; lo que tenía hecho sin guardar ya
 *    quedó en la sesión guardada. En un día sin sesión, la que se hizo queda como la de ese día.
 * @returns {boolean} true si el plan de la cuenta cambia y hay que subirlo (solo un día sin sesión, terminada)
 */
export function cerrarAparte(estado, f, { terminada = false } = {}) {
  const d = diaDe(estado.plan, f);
  if (!esAparte(d)) return false;
  if (terminada && !d.planificado) {
    const { planificado, antes, abierta, ...dia } = d;
    estado.plan = { ...estado.plan, dias: estado.plan.dias.map(x => (x === d ? dia : x)) };
    return true;
  }
  let foto = d.antes || {};
  if (terminada && !(estado.sesiones || []).some(s => s.fecha === f && esDelDia(s))) {
    // Lo hecho sin guardar ya se guardó con la aparte: el día parte limpio. Queda lo ajustado antes (el tiempo) y lo escrito.
    const hecho = Object.values(foto.registro || {}).some(conHechas) || foto.cardioHecho?.hecho;
    const { inicioSesion, pausas, ...resto } = foto;
    foto = hecho ? (foto.tiempoHoy ? { tiempoHoy: foto.tiempoHoy } : {}) : resto;
  }
  estado.plan = planDevuelto(estado.plan, f);
  reponer(estado, f, foto);
  return false;
}

/**
 * Cierra las sesiones aparte que se dejaron sin anotar nada: las de un día que ya pasó y las abiertas hace una hora o más.
 * Con algo anotado no se toca nunca. Cambia `estado`; devuelve lo que volvió: [{fecha, foco}] (foco null: día sin sesión).
 */
export function dejadasSinUsar(estado, hoy, ahora = Date.now()) {
  const vuelven = [];
  for (const d of (estado.plan?.dias || []).filter(esAparte)) {
    if (anotadoAparte(estado, d) || (d.fecha === hoy && ahora - (d.abierta || 0) < DEJADA_MS)) continue;
    cerrarAparte(estado, d.fecha);
    vuelven.push({ fecha: d.fecha, foco: d.planificado?.foco || null });
  }
  return vuelven;
}

/**
 * El día que llega (de la cuenta, del chat o de un plan rehecho) con una sesión aparte abierta aquí: sigue la de este
 * teléfono, y lo que tocaba pasa a ser lo que llega. Una copia vieja de la cuenta puede traer la sesión libre en vez de lo
 * que tocaba: en ese caso vale lo que tiene este teléfono.
 */
export function aparteConPlan(local, nuevo) {
  const llega = esAparte(nuevo) ? nuevo.planificado : nuevo ? structuredClone(nuevo) : null;
  return { ...structuredClone(local), planificado: esReemplazo(llega) && local.planificado ? structuredClone(local.planificado) : llega };
}
const esReemplazo = d => Boolean(d) && !esAparte(d) && (Boolean(d.libre) || Boolean(d.rutina) || d.foco === 'Sesión libre');

/**
 * Un teléfono que ya guardó un día reemplazado, de cuando pasaba: hoy o los 3 días anteriores (lo que todavía se puede
 * recuperar), sin nada anotado ni guardado. Si las copias de Cambios del plan tienen lo que tocaba, el plan con eso de
 * vuelta. No cambia lo que recibe. @returns {{plan, dias: [{fecha, foco}]} | null}
 */
export function devolverReemplazados(estado, hoy) {
  if (!estado.plan?.dias?.length || estado.plan.libre || estado.plan.bloqueado) return null;
  const desde = new Date(Date.parse(`${hoy}T12:00:00Z`) - 3 * 864e5).toISOString().slice(0, 10), dias = [];
  let plan = estado.plan;
  for (const d of estado.plan.dias) {
    const f = d.fecha;
    if (!esReemplazo(d) || f < desde || f > hoy || Object.values(estado.registro?.[f] || {}).some(conDatos) || estado.cardioHecho?.[f]?.hecho
      || (estado.sesiones || []).some(s => s.fecha === f)) continue;
    // La copia más nueva de antes del reemplazo dice qué había ese día.
    const copia = (estado.cambiosPlan || []).find(c => c.plan?.dias?.length && c.plan.inicio === estado.plan.inicio && !esReemplazo(diaDe(c.plan, f)));
    const previo = diaDe(copia?.plan, f), original = esAparte(previo) ? planificadoDe(previo) : previo;
    if (!original?.ejercicios?.length || estado.plan.dias.some(x => x !== d && x.semana === original.semana && x.foco === original.foco)) continue;
    plan = { ...plan, dias: plan.dias.map(x => (x.fecha === f ? structuredClone(original) : x)) };
    dias.push({ fecha: f, foco: original.foco });
  }
  return dias.length ? { plan, dias } : null;
}
