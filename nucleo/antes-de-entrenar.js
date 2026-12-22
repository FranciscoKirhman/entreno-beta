// Lo que conviene saber antes de empezar la sesión de hoy: qué cambió y por qué, en tres líneas como mucho.
//
// Francisco, 21 de diciembre de 2026: su semana pasó de empuje y tirón a torsos mezclados "sin una explicación de por
// medio", y las historias que lo cuentan "nadie las ve, están muy alejadas; uno llega e inmediatamente aprieta el entreno".
// Aquí solo va lo que se puede comprobar con el plan y lo registrado: si no se sabe el porqué, no se inventa.
import { sumarDias } from './agenda.js';
import { reglasDeSemana } from './semana-del-plan.js';

const MAX_LINEAS = 3;
const coma = n => String(Math.round(n * 100) / 100).replace('.', ',');
const enLista = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
const unicos = xs => [...new Set(xs.filter(Boolean))];
const deTrabajo = s => !['calentamiento', 'aproximacion'].includes(s.tipo) && Number(s.reps) > 0;

/** El reparto cambió con este bloque: los nombres de las sesiones de las dos semanas de antes contra los de ahora. */
function cambioDeSemana({ plan, dia, sesiones }) {
  if (!plan.inicio || dia.fecha < plan.inicio || dia.fecha >= sumarDias(plan.inicio, 7)) return null;
  const cambio = plan.cambio_reparto;
  const deAntes = sesiones.filter(s => s.fecha < plan.inicio && s.fecha >= sumarDias(plan.inicio, -14) && (s.series || []).length);
  const antes = cambio?.antes?.length ? unicos(cambio.antes) : unicos(deAntes.map(s => s.titulo));
  const ahora = cambio?.despues?.length ? unicos(cambio.despues)
    : unicos(plan.dias.filter(d => d.fecha >= plan.inicio && d.fecha < sumarDias(plan.inicio, 7) && d.ejercicios?.length).map(d => d.foco));
  // Una sola sesión distinta puede ser una sesión libre: el reparto cambió si ninguno de los nombres de antes sigue.
  if (!antes.length || !ahora.length || (!cambio && (antes.length < 2 || antes.some(x => ahora.includes(x))))) return null;
  return { tipo: 'semana', titulo: 'Tu semana cambió', texto: `Antes: ${enLista(antes)}. Ahora: ${enLista(ahora)}.${cambio?.porque ? ` ${cambio.porque}` : ''}`, cambiar: true };
}

/** En qué semana del bloque va y por qué se siente distinta. Una semana normal no dice nada. */
function tipoDeSemana({ plan, dia, derivados }) {
  if (!Number.isInteger(dia.semana)) return null;
  const r = reglasDeSemana(dia.semana, { semanaDescarga: plan.semana_descarga, derivados });
  if (r.descarga) return { tipo: 'descarga', titulo: 'Semana de descarga', texto: 'Menos series y más reserva, para que te recuperes y llegues con fuerza al bloque que sigue.' };
  if (r.conservadora) return { tipo: 'partida', titulo: 'Semana de partida', texto: 'Va más suave a propósito: deja 3 o más repeticiones en reserva y sube desde aquí.' };
  if (r.intensificar) return { tipo: 'intensa', titulo: 'La semana más exigente', texto: 'Pide una repetición menos de reserva, justo antes de la descarga.' };
  return null;
}

/** La última vez de cada ejercicio, con su peso de trabajo más alto y si completó el tope de repeticiones. */
function ultimaVez(id, { sesiones, dia, tope }) {
  const s = sesiones.filter(x => x.fecha < dia.fecha && (x.series || []).some(y => y.ejercicio_id === id && deTrabajo(y)))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.hora || '').localeCompare(a.hora || ''))[0];
  if (!s) return null;
  const xs = s.series.filter(y => y.ejercicio_id === id && deTrabajo(y)), kg = Math.max(...xs.map(y => Number(y.carga_kg) || 0));
  return { fecha: s.fecha, kg, alTope: tope > 0 && xs.every(y => Number(y.reps) >= tope) };
}

/**
 * @param cargaDe (ejercicio) => kg de hoy que muestra la sesión, o null
 * @param pesoTexto (kg) => "42,5 kg", en la unidad de la persona
 * @param nombreDe (ejercicio) => su nombre en el catálogo. El plan que viene de la cuenta trae solo el id: sin esto la
 *   pantalla decía "undefined, de 40 kg a 42,5 kg" (22 de diciembre de 2026)
 * @param comparable (sesión, ejercicio) => si ese peso se puede comparar con el de hoy (mismo lugar y misma máquina)
 * @returns {{ titulo, principal, lineas: [{tipo, titulo, texto, pesos?: [{nombre, cambio}], cambiar?}] }} lineas vacío: no
 *   hay nada que contar
 */
export function antesDeEntrenar({ plan, dia, sesiones = [], derivados = {}, cargaDe = e => e.carga_kg ?? null, pesoTexto = kg => `${coma(kg)} kg`,
  nombreDe = () => null, comparable = () => true }) {
  const nombre = e => e.nombre || nombreDe(e) || 'Ejercicio';
  const ejercicios = (dia?.ejercicios || []).filter(e => e.ejercicio_id);
  const principal = enLista(ejercicios.filter(e => e.prioridad === 1).slice(0, 2).map(nombre));
  const base = { titulo: dia?.foco || 'Sesión de hoy', principal, lineas: [] };
  if (!plan?.dias?.length || !ejercicios.length || plan.libre || dia.libre) return base;
  const descarga = dia.semana === plan.semana_descarga;
  const suben = [], bajan = [], nuevos = [];
  const hayHistorial = sesiones.some(s => s.fecha < dia.fecha && (s.series || []).length);
  for (const e of ejercicios) {
    if (!ultimaVez(e.ejercicio_id, { sesiones, dia })) { if (hayHistorial) nuevos.push(nombre(e)); continue; }
    // El peso de otra máquina o de otro gimnasio no dice si hoy sube o baja.
    const antes = ultimaVez(e.ejercicio_id, { sesiones: sesiones.filter(s => comparable(s, e)), dia, tope: e.reps_max });
    const kg = Number(cargaDe(e));
    // Si en pantalla se leen iguales (por ejemplo, al redondear a libras), no hay cambio que contar.
    if (!antes || !(kg > 0) || !(antes.kg > 0) || pesoTexto(kg) === pesoTexto(antes.kg)) continue;
    if (kg > antes.kg) suben.push({ e, kg, antes });
    else if (kg < antes.kg) bajan.push({ e, kg, antes });
  }
  // Cada ejercicio en su renglón: de corrido, dos nombres largos con sus pesos no se alcanzaban a leer en cinco segundos.
  const pesos = (xs, titulo, porque) => (xs.length ? { tipo: titulo === 'Hoy subes' ? 'sube' : 'baja', titulo,
    pesos: xs.slice(0, 2).map(x => ({ nombre: nombre(x.e), cambio: `De ${pesoTexto(x.antes.kg)} a ${pesoTexto(x.kg)}` })),
    texto: [xs.length > 2 ? `Y ${xs.length - 2} más.` : '', porque].filter(Boolean).join(' ') } : null);
  const lineas = [
    cambioDeSemana({ plan, dia, sesiones }),
    tipoDeSemana({ plan, dia, derivados }),
    pesos(suben, 'Hoy subes', suben.length && suben.slice(0, 2).every(x => x.antes.alTope) ? 'La última vez llegaste al tope de repeticiones.' : ''),
    // En la descarga el peso baja por la semana, que ya lo dice.
    descarga ? null : pesos(bajan, 'Hoy bajas', 'Si te sobra, sube en la sesión.'),
    nuevos.length ? { tipo: 'nuevo', titulo: nuevos.length === 1 ? 'Ejercicio nuevo' : `${nuevos.length} ejercicios nuevos`, texto: `${enLista(nuevos.slice(0, 3))}${nuevos.length > 3 ? ` y ${nuevos.length - 3} más` : ''}. No los tienes registrados antes: parte liviano y anota lo que hagas.` } : null,
  ].filter(Boolean).slice(0, MAX_LINEAS);
  if (nuevos.length === 1) { const l = lineas.find(x => x.tipo === 'nuevo'); if (l) l.texto = `${nuevos[0]}. No lo tienes registrado antes: parte liviano y anota lo que hagas.`; }
  return { ...base, lineas };
}
