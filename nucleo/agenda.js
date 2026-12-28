// Agenda viva: mover, reagendar e intercambiar sesiones del plan. Lo usan el chat de la app, la IA de la
// persona (conector MCP) y la demo. Todas las funciones devuelven un plan nuevo y la lista de cambios; nunca
// modifican el plan que reciben.
//
// Regla de fondo (contenido/evidencia/00-principios.md): no juntar dos sesiones pesadas del mismo grupo en días
// seguidos, y si no cabe todo, se pierde primero lo opcional.

const DIA_MS = 864e5;
const NOMBRES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const sumarDias = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * DIA_MS).toISOString().slice(0, 10);
export const diaSemana = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
export const nombreDia = iso => NOMBRES[diaSemana(iso)];
const lunesDe = iso => sumarDias(iso, -((diaSemana(iso) + 6) % 7));

/** El día que agrega "Esta semana tengo tiempo" (nucleo/semana-con-tiempo.js): no es parte del reparto del plan. */
export const esDiaExtra = d => String(d?.plantilla || '').startsWith('extra_');

/** Grupo muscular de un día del plan, para no repetirlo en días seguidos. */
export function familia(plantilla) {
  // Una sesión libre no tiene plantilla: la cuenta la devuelve en null (no undefined) y al día siguiente Entrenar no abría.
  plantilla = String(plantilla ?? '');
  // Los planes armados a mano usan otros nombres: "inferior_a" y "gluteo_b" son pierna; "superior", torso.
  if (/^(pierna|inferior|gluteo)/.test(plantilla)) return 'pierna';
  if (/^(torso|superior)/.test(plantilla)) return 'torso';
  if (plantilla.startsWith('empuje')) return 'empuje';
  if (plantilla.startsWith('tiron')) return 'tiron';
  if (plantilla.startsWith('cuerpo')) return 'cuerpo';
  return plantilla || 'otro';
}
// Qué grupos chocan entre sí en días seguidos (cuerpo completo choca con todo).
export const chocan = (a, b) => a === b || a === 'cuerpo' || b === 'cuerpo';

export const sesionDe = (plan, fecha) => plan.dias.find(d => d.fecha === fecha) || null;
/**
 * Cómo le dice la persona a una sesión, para un botón: "Inferior A: glúteo y femoral" es "glúteo y femoral" (la letra no
 * le dice nada) y "Tren superior: espalda, pecho y hombro" es "tren superior".
 */
export function nombreSimple(foco = '') {
  const [antes, despues] = String(foco).split(':').map(x => x.trim());
  const nombre = despues && /\s[A-F]$/.test(antes) ? despues : antes;
  return nombre.charAt(0).toLowerCase() + nombre.slice(1);
}
const copiar = plan => structuredClone(plan);
const ordenar = plan => { plan.dias.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0)); return plan; };

/** Avisos si una fecha queda pegada a otra sesión del mismo grupo. */
export function conflictos(plan, fecha, plantilla, ignorar = null) {
  const f = familia(plantilla);
  return [-1, 1].map(d => sumarDias(fecha, d))
    .map(v => plan.dias.find(x => x.fecha === v && x !== ignorar))
    .filter(x => x && chocan(familia(x.plantilla), f))
    .map(x => `Queda pegado a ${x.foco} del ${nombreDia(x.fecha)} ${Number(x.fecha.slice(8))}.`);
}

/**
 * Mueve una sesión a otra fecha. Si la fecha ya tiene sesión, no la mueve (usar intercambiar). Los días que la persona
 * marcó que casi nunca puede guían lo que la app elige sola, no lo que ella pide (Francisco, 9 de noviembre de 2026: pedir
 * ese día "es una forma de decir que sí puedo"): aquí la fecha ya está elegida, así que no se discute ni se advierte.
 * diaMarcado le avisa a la IA, por si la fecha la eligió ella y no la persona.
 */
export function moverSesion(plan, de, a, { noPuedo = [] } = {}) {
  if (de === a) return { ok: false, plan, error: 'Esa sesión ya está en ese día.' };
  const nuevo = copiar(plan);
  const s = sesionDe(nuevo, de);
  if (!s) return { ok: false, plan, error: `No hay sesión el ${de}.` };
  if (sesionDe(nuevo, a)) return { ok: false, plan, error: `Ya hay una sesión el ${nombreDia(a)} ${a.slice(8)}. Puedo intercambiarlas.` };
  const avisos = conflictos(nuevo, a, s.plantilla, s);
  s.fecha = a;
  s.semana = s.semana; // la semana del bloque no cambia aunque se mueva de día
  return { ok: true, plan: ordenar(nuevo), cambios: [{ tipo: 'mover', de, a, foco: s.foco }], avisos, ...(noPuedo.includes(diaSemana(a)) ? { diaMarcado: true } : {}) };
}

/**
 * Corre una sesión y las que le siguen (beta, 4 de diciembre de 2026: "hoy no iré, mueve ambas sesiones 1 día"): la de
 * `desde` pasa `dias` días adelante y, si ahí ya hay una, esa también se corre, en cadena, hasta caer en un día libre.
 * Las que no están en la cadena no se tocan. Lo hecho no se corre (`hechas`).
 */
export function correrSesiones(plan, desde, { dias = 1, hechas = [], maximo = 7 } = {}) {
  if (!Number.isInteger(dias) || dias < 1 || dias > 3) return { ok: false, plan, error: 'Se puede correr entre 1 y 3 días.' };
  const nuevo = copiar(plan);
  if (!sesionDe(nuevo, desde)) return { ok: false, plan, error: `No hay sesión el ${nombreDia(desde)} ${Number(desde.slice(8))}.` };
  const cadena = [];
  for (let f = desde; sesionDe(nuevo, f); f = sumarDias(f, dias)) {
    if (hechas.includes(f)) return { ok: false, plan, error: `La sesión del ${nombreDia(f)} ${Number(f.slice(8))} ya está hecha: no la corro.` };
    cadena.push(sesionDe(nuevo, f));
    if (cadena.length > maximo) return { ok: false, plan, error: 'Son demasiadas sesiones seguidas para correrlas todas.' };
  }
  const cambios = cadena.map(s => ({ tipo: 'mover', de: s.fecha, a: sumarDias(s.fecha, dias), foco: s.foco }));
  for (const s of cadena) s.fecha = sumarDias(s.fecha, dias);
  const avisos = [...new Set(cadena.flatMap(s => conflictos(nuevo, s.fecha, s.plantilla, s)))];
  return { ok: true, plan: ordenar(nuevo), cambios, avisos };
}

/**
 * Recupera hoy una sesión que quedó sin hacer en los últimos días (Francisco, 5 de diciembre de 2026: "el viernes tenía
 * glúteo y no lo hice; quiero hacerlo hoy y el empuje mañana"): la de hoy y las que le siguen se corren un día, en
 * cadena hasta un día libre, y la pendiente pasa a hoy. Lo hecho no se mueve.
 */
export function recuperarSesion(plan, de, hoy, { hechas = [] } = {}) {
  if (de >= hoy) return { ok: false, plan, error: 'Solo se recupera una sesión de días anteriores.' };
  if (hechas.includes(de)) return { ok: false, plan, error: 'Esa sesión ya está hecha.' };
  if (!sesionDe(plan, de)?.ejercicios?.length) return { ok: false, plan, error: `No hay sesión el ${nombreDia(de)} ${Number(de.slice(8))}.` };
  let base = plan, corridas = [];
  if (sesionDe(plan, hoy)) {
    const c = correrSesiones(plan, hoy, { dias: 1, hechas });
    if (!c.ok) return c;
    base = c.plan; corridas = c.cambios;
  }
  const m = moverSesion(base, de, hoy);
  if (!m.ok) return m;
  return { ok: true, plan: m.plan, cambios: [...m.cambios, ...corridas], corridas, avisos: m.avisos || [] };
}

/** Intercambia dos sesiones de fecha ("hoy hago torso y las piernas otro día"). */
export function intercambiar(plan, fechaA, fechaB) {
  // Un día consigo mismo no cambia nada: antes el botón decía "Listo" sin haber hecho nada.
  if (fechaA === fechaB) return { ok: false, plan, error: 'Esa sesión ya está en ese día.' };
  const nuevo = copiar(plan);
  const a = sesionDe(nuevo, fechaA), b = sesionDe(nuevo, fechaB);
  if (!a || !b) return { ok: false, plan, error: 'Una de las dos fechas no tiene sesión.' };
  a.fecha = fechaB; b.fecha = fechaA;
  const avisos = [...conflictos(nuevo, fechaA, b.plantilla, b), ...conflictos(nuevo, fechaB, a.plantilla, a)];
  return { ok: true, plan: ordenar(nuevo), cambios: [{ tipo: 'intercambiar', fechas: [fechaA, fechaB], focos: [b.foco, a.foco] }], avisos };
}

/** Días libres para entrenar entre dos fechas (inclusive): sin sesión, no bloqueados y no ocupados. */
function libres(plan, desde, hasta, noPuedo, ocupadas = new Set()) {
  const out = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
    if (!noPuedo.includes(diaSemana(f)) && !sesionDe(plan, f) && !ocupadas.has(f)) out.push(f);
  }
  return out;
}

/**
 * "Falté el martes": la sesión perdida y las que quedan de la semana se reacomodan en los días libres que
 * quedan, sin juntar el mismo grupo. Si no caben, se pierde primero lo opcional y después la de menor prioridad.
 */
/** La racha más larga de días seguidos entre unas fechas. */
function racha(fechas) {
  let max = 0, n = 0, previa = null;
  for (const f of [...new Set(fechas)].sort()) { n = previa && sumarDias(previa, 1) === f ? n + 1 : 1; max = Math.max(max, n); previa = f; }
  return max;
}

export function marcarFaltada(plan, fecha, { hoy, noPuedo = [], hechas = [] }) {
  const s = sesionDe(plan, fecha);
  if (!s) return { ok: false, plan, error: `No hay sesión el ${fecha}.` };
  const nuevo = copiar(plan);
  const domingo = sumarDias(lunesDe(fecha), 6);
  // Lo ya hecho (registrado en la app o en Hevy, nucleo/registrado.js) no se mueve; si hoy ya se entrenó, desde mañana.
  const yaHechas = new Set(hechas);
  let desde = sumarDias(hoy > fecha ? hoy : fecha, hoy > fecha ? 0 : 1);
  if (yaHechas.has(desde)) desde = sumarDias(desde, 1);
  // Sesiones por reacomodar: la perdida + las que quedan desde mañana hasta el domingo, menos las ya hechas.
  const pendientes = nuevo.dias.filter(d => d.fecha === fecha || (d.fecha >= desde && d.fecha <= domingo && !yaHechas.has(d.fecha)));
  const resto = nuevo.dias.filter(d => !pendientes.includes(d));
  const base = { ...nuevo, dias: resto };
  const dias = libres(base, desde, domingo, noPuedo);
  // Si sobran sesiones, salen las opcionales y luego las de menos días firmes.
  let lista = [...pendientes].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const perdidas = [];
  const sacarUna = () => {
    const fuera = lista.find(d => !d.firme) || lista.at(-1);
    perdidas.push(fuera);
    lista = lista.filter(d => d !== fuera);
  };
  while (lista.length > dias.length) sacarUna();
  // Asignación en orden, saltando un día si quedaría pegado al mismo grupo y hay margen.
  const fechaOriginal = new Map(lista.map(d => [d, d.fecha]));
  const asignar = () => {
    const asignadas = [];
    let i = 0;
    for (const d of lista) {
      const restantes = lista.length - asignadas.length;
      let j = i;
      while (j < dias.length - (restantes - 1)) {
        const prueba = { ...base, dias: [...resto, ...asignadas] };
        if (!conflictos(prueba, dias[j], d.plantilla).length || j === dias.length - restantes) break;
        j++;
      }
      d.fecha = dias[j];
      asignadas.push(d);
      i = j + 1;
    }
    return asignadas;
  };
  // Correr todo un día no puede dejar más días seguidos de entrenamiento que los que trae el plan (al menos 3): con 6
  // días y el lunes faltado, ocupar el domingo libre dejaba 8 seguidos hasta el martes siguiente. Antes de eso sale lo
  // opcional, y la sesión faltada se retoma la semana que viene.
  const tope = Math.max(3, racha(plan.dias.filter(d => d.ejercicios?.length).map(d => d.fecha)));
  const ventana = f => f >= sumarDias(lunesDe(fecha), -7) && f <= sumarDias(domingo, 7);
  let asignadas = asignar();
  while (lista.length > 1 && racha([...resto, ...asignadas].filter(d => d.ejercicios?.length && ventana(d.fecha)).map(d => d.fecha)) > tope) {
    for (const d of lista) d.fecha = fechaOriginal.get(d);
    sacarUna();
    asignadas = asignar();
  }
  for (const d of asignadas) if (fechaOriginal.get(d) !== d.fecha) d._movida = fechaOriginal.get(d);
  const final = ordenar({ ...nuevo, dias: [...resto, ...asignadas] });
  const cambios = asignadas.filter(d => d._movida).map(d => ({ tipo: 'mover', de: d._movida, a: d.fecha, foco: d.foco }));
  for (const d of final.dias) delete d._movida;
  const avisos = perdidas.map(d => `No cabe ${d.foco} esta semana${d.firme ? '' : ' (era opcional)'}; se retoma en la próxima.`);
  return { ok: true, plan: final, cambios, avisos, perdidas: perdidas.map(d => ({ fecha: d.fecha, foco: d.foco })) };
}

/**
 * "Hoy no quiero hacer piernas, ¿qué otra opción tienes?": sesiones de esta semana de otro grupo que se
 * pueden traer a hoy (intercambiando), más dos alternativas que siempre existen.
 */
export function opcionesParaHoy(plan, hoy, { evitar = null } = {}) {
  const actual = sesionDe(plan, hoy);
  // Las de esta semana; si no queda ninguna (por ejemplo, el plan empieza el lunes), las de los próximos 7 días.
  const finSemana = sumarDias(lunesDe(hoy), 6);
  const fin = plan.dias.some(d => d.fecha > hoy && d.fecha <= finSemana) ? finSemana : sumarDias(hoy, 7);
  const candidatas = plan.dias.filter(d => d.fecha > hoy && d.fecha <= fin && d !== actual
    && (!evitar || familia(d.plantilla) !== evitar) && (!actual || familia(d.plantilla) !== familia(actual.plantilla)));
  const opciones = candidatas.map(d => {
    const r = actual ? intercambiar(plan, hoy, d.fecha) : moverSesion(plan, d.fecha, hoy);
    return { tipo: actual ? 'intercambiar' : 'traer', fecha: d.fecha, foco: d.foco, avisos: r.avisos || [], ok: r.ok };
  }).filter(o => o.ok).sort((a, b) => a.avisos.length - b.avisos.length).slice(0, 3);
  opciones.push({ tipo: 'descanso_activo', foco: 'Descanso activo: 20 a 30 minutos de caminata o bicicleta suave y movilidad', avisos: [] });
  if (actual) opciones.push({ tipo: 'mover', foco: `Mover ${actual.foco} al próximo día libre`, avisos: [] });
  return { hoy: actual ? { fecha: hoy, foco: actual.foco } : null, opciones };
}

/**
 * Quiere entrenar hoy, o hacer hoy otra sesión: las de los próximos 7 días, una por nombre, sin la de hoy ni lo ya hecho.
 * Si hoy hay sesión se intercambian los días; si no, la elegida se trae a hoy. Cada una trae la acción que lo hace.
 */
export function sesionesParaHoy(plan, hoy, { hechas = [], pendientes = false, saltadas = [], cerradas = [], recuperable = () => true } = {}) {
  const actual = sesionDe(plan, hoy);
  if (!plan?.dias?.length || (actual && hechas.includes(hoy))) return [];
  const fin = sumarDias(hoy, 7), vistas = new Set(actual?.ejercicios?.length ? [actual.foco] : []), out = [];
  // Primero lo que quedó pendiente en los 3 días anteriores de esta semana (la más reciente primero): se trae a hoy y lo de
  // hoy se corre. Lo de una semana que ya terminó no vuelve (28 de diciembre de 2026), y `cerradas` son las semanas del
  // bloque a las que la persona dijo "Seguir igual".
  if (pendientes) for (const d of [...plan.dias].reverse()) {
    // Lo que la persona marcó como "No voy a ir" no vuelve como pendiente, ni lo del lado que no prioriza (26 de diciembre
    // de 2026, nucleo/semana-balance.js: recuperable).
    if (d.fecha >= hoy || d.fecha < sumarDias(hoy, -3) || d.fecha < lunesDe(hoy) || cerradas.includes(d.semana) || !d.ejercicios?.length || d.libre || hechas.includes(d.fecha) || saltadas.includes(d.fecha) || !recuperable(d.plantilla) || vistas.has(d.foco)) continue;
    const r = recuperarSesion(plan, d.fecha, hoy, { hechas });
    if (!r.ok) continue;
    vistas.add(d.foco);
    out.push({ tipo: 'recuperar', fecha: d.fecha, foco: d.foco, ejercicios: d.ejercicios, avisos: r.avisos || [], corridas: r.corridas, accion: { tipo: 'recuperar', de: d.fecha, a: hoy } });
  }
  for (const d of plan.dias) {
    if (d.fecha <= hoy || d.fecha > fin || !d.ejercicios?.length || d.libre || hechas.includes(d.fecha) || vistas.has(d.foco)) continue;
    const r = actual ? intercambiar(plan, hoy, d.fecha) : moverSesion(plan, d.fecha, hoy);
    if (!r.ok) continue;
    vistas.add(d.foco);
    out.push({ tipo: actual ? 'intercambiar' : 'traer', fecha: d.fecha, foco: d.foco, ejercicios: d.ejercicios, avisos: r.avisos || [],
      accion: actual ? { tipo: 'intercambiar', fechas: [hoy, d.fecha] } : { tipo: 'mover', de: d.fecha, a: hoy } });
  }
  return out;
}

/**
 * Reparte las sesiones en las horas libres del calendario (eventos de Google Calendar importados como ICS).
 * @param ocupados [{inicio: ISO, fin: ISO}] en hora local (sin zona) o con zona
 * @param o.ventana  ['HH:MM', 'HH:MM'] horario en que la persona puede entrenar
 * @param o.minutos  duración de la sesión más el traslado
 */
export function reagendarConCalendario(plan, ocupados, { desde, hasta, noPuedo = [], ventana = ['06:30', '21:30'], minutos = 90, preferida = null }) {
  const nuevo = copiar(plan);
  const aMin = hhmm => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5);
  const local = iso => (iso.length <= 16 ? iso : new Date(iso).toLocaleString('sv-SE', { timeZone: 'America/Santiago' }).replace(' ', 'T').slice(0, 16));
  const ocupadoEn = f => ocupados.map(e => ({ i: local(e.inicio), f: local(e.fin) }))
    .filter(e => e.i.slice(0, 10) <= f && e.f.slice(0, 10) >= f)
    .map(e => [e.i.slice(0, 10) < f ? 0 : aMin(e.i.slice(11, 16)), e.f.slice(0, 10) > f ? 1440 : aMin(e.f.slice(11, 16))]);
  // Primer hueco del día de largo `minutos` dentro de la ventana, el más cercano a la hora preferida.
  const hueco = f => {
    const bloques = ocupadoEn(f).sort((a, b) => a[0] - b[0]);
    const [v0, v1] = ventana.map(aMin);
    const huecos = [];
    let t = v0;
    for (const [b0, b1] of bloques) { if (b0 - t >= minutos) huecos.push(t); t = Math.max(t, b1); }
    if (v1 - t >= minutos) huecos.push(t);
    const valido = huecos.filter(h => h + minutos <= v1);
    if (!valido.length) return null;
    const p = preferida ? aMin(preferida) : v0;
    const h = valido.map(h0 => Math.min(Math.max(h0, p), v1 - minutos)).filter(h0 => !bloques.some(([b0, b1]) => h0 < b1 && h0 + minutos > b0))
      .sort((a, b) => Math.abs(a - p) - Math.abs(b - p))[0] ?? valido[0];
    return `${String(Math.floor(h / 60)).padStart(2, '0')}:${String(h % 60).padStart(2, '0')}`;
  };
  const cambios = [], avisos = [];
  const usadas = new Set(nuevo.dias.filter(d => d.fecha < desde || d.fecha > hasta).map(d => d.fecha));
  for (const d of nuevo.dias.filter(x => x.fecha >= desde && x.fecha <= hasta).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))) {
    let h = !noPuedo.includes(diaSemana(d.fecha)) ? hueco(d.fecha) : null;
    if (h && !usadas.has(d.fecha)) { d.hora = h; usadas.add(d.fecha); continue; }
    // Buscar el día más cercano (±3) en la misma semana con hueco, sin otra sesión y sin chocar.
    const lunes = lunesDe(d.fecha), domingo = sumarDias(lunes, 6);
    const cand = [1, -1, 2, -2, 3, -3].map(n => sumarDias(d.fecha, n))
      .filter(f => f >= lunes && f <= domingo && f >= desde && f <= hasta && !usadas.has(f) && !noPuedo.includes(diaSemana(f))
        && !nuevo.dias.some(x => x !== d && x.fecha === f));
    const elegido = cand.find(f => hueco(f) && !conflictos({ ...nuevo, dias: nuevo.dias.filter(x => x !== d) }, f, d.plantilla).length)
      || cand.find(f => hueco(f));
    if (elegido) {
      cambios.push({ tipo: 'mover', de: d.fecha, a: elegido, foco: d.foco, hora: hueco(elegido) });
      d.fecha = elegido; d.hora = hueco(elegido); usadas.add(elegido);
    } else {
      avisos.push(`No encontré un hueco de ${minutos} minutos para ${d.foco} cerca del ${d.fecha}.`);
      usadas.add(d.fecha);
    }
  }
  return { ok: true, plan: ordenar(nuevo), cambios, avisos };
}
