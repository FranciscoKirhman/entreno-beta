import { articulacionesBloqueadas, cargaZonaBloqueada } from './catalogo.js';
import { duracionSesion, minutosCardio } from './motor-plan.js';
import { validarPlan } from './validador.js';
import { tramosDeCardio } from './calentamiento.js';

// Usa las ilustraciones existentes del ejercicio o del equipo correspondiente.
export const CARDIOS = [
  { id: 'caminata', nombre: 'Caminata', equipamiento: [], carga_articular: ['cadera', 'rodilla', 'tobillo'], imagen: 'img/ejercicios/mini/caminata.webp' },
  { id: 'caminata_inclinada', nombre: 'Caminata inclinada', equipamiento: ['trotadora'], carga_articular: ['cadera', 'rodilla', 'tobillo'], imagen: 'img/ejercicios/mini/caminata_inclinada.webp' },
  { id: 'trotadora', nombre: 'Trotadora', equipamiento: ['trotadora'], carga_articular: ['cadera', 'rodilla', 'tobillo'], imagen: 'img/ejercicios/mini/trotadora.webp' },
  { id: 'trote', nombre: 'Trote al aire libre', equipamiento: [], carga_articular: ['cadera', 'rodilla', 'tobillo'], imagen: 'img/ejercicios/mini/trote.webp' },
  { id: 'bicicleta', nombre: 'Bicicleta estática', equipamiento: ['bicicleta'], carga_articular: ['cadera', 'rodilla'], imagen: 'img/equipos/bicicleta.webp' },
  { id: 'remoergometro', nombre: 'Remo ergómetro', equipamiento: ['remoergometro'], carga_articular: ['lumbar', 'hombro', 'codo', 'rodilla'], imagen: 'img/equipos/remoergometro.webp' },
  { id: 'escaladora', nombre: 'Escaladora', equipamiento: ['escaladora'], carga_articular: ['cadera', 'rodilla', 'tobillo'], imagen: 'img/ejercicios/mini/escaladora.webp' },
  { id: 'saltos_tijera', nombre: 'Saltos de tijera', equipamiento: [], carga_articular: ['hombro', 'rodilla', 'tobillo'], imagen: 'img/ejercicios/mini/saltos_tijera.webp' },
  { id: 'patinador', nombre: 'Saltos de patinador', equipamiento: [], carga_articular: ['cadera', 'rodilla', 'tobillo'], imagen: 'img/ejercicios/mini/patinador.webp' },
];

/** La escaladora se nombra de muchas formas: "Escaleras 15 minutos", "Escalera", "Stair Machine". */
export const esEscalera = texto => /escal(era|eras|adora)|stair/i.test(String(texto || ''));
export function cardioDeTexto(texto) {
  if (esEscalera(texto)) return CARDIOS.find(c => c.id === 'escaladora');
  return [...CARDIOS].sort((a, b) => b.nombre.length - a.nombre.length).find(c => String(texto || '').toLowerCase().startsWith(c.nombre.toLowerCase().replace(/ estática| al aire libre/g, ''))) || null;
}
/** El cardio marcado como hecho → una serie para guardar. La marca puede traer los minutos reales y la distancia
 *  (opcionales, como el cardio por distancia y tiempo de Hevy); si no, cuentan los minutos del plan. */
export function registroCardio(texto, marca) {
  if (!texto || !marca?.hecho || marca.texto !== texto) return null;
  const minutos = Number(marca.minutos), km = Number(marca.distancia_km);
  const seg = minutos > 0 ? Math.round(minutos * 60) : tramosDeCardio(texto).reduce((n, t) => n + t.seg, 0);
  if (!seg) return null;
  const c = cardioDeTexto(texto);
  return { ejercicio_id: ['bicicleta', 'remoergometro'].includes(c?.id) ? null : c?.id || null,
    ejercicio_nombre: c?.nombre || 'Cardio', tipo: 'efectiva', carga_kg: null, reps: null, duracion_seg: seg, rir: null, rpe: null,
    // Los pisos van en reps, igual que "Stair Machine (Floors)" de Hevy; la escaladora no lleva distancia.
    ...(c?.id === 'escaladora' ? { reps: Number(marca.pisos) > 0 ? Math.round(Number(marca.pisos)) : null } : km > 0 ? { distancia_m: Math.round(km * 1000) } : {}) };
}

/** El cardio que vale hoy: lo que la persona marcó como hecho manda sobre lo que diga el plan, que puede cambiar después
 *  (una propuesta, otro teléfono, la copia de la cuenta). Antes, si el texto del plan cambiaba, lo hecho no se guardaba
 *  (Francisco, 7 de diciembre de 2026: "no hice escaladora, hice caminata inclinada"). */
export const cardioDelDia = (texto, marca) => (marca?.hecho && marca.texto) || texto || null;

/** La marca de hoy después de elegir otro cardio en el banco. Ya hecho, cambiarlo corrige lo que se hizo: sigue hecho,
 *  con los minutos nuevos, y los km o pisos solo quedan si es la misma actividad. Quitarlo borra la marca. */
export function marcaAlCambiar(marca, { id, minutos }) {
  if (!marca?.hecho) return marca ?? null;
  const c = CARDIOS.find(x => x.id === id);
  if (!c) return null;
  return { ...(cardioDeTexto(marca.texto)?.id === id ? marca : {}), texto: textoCardio(c, minutos), hecho: true, minutos };
}

/** El cardio que quedó guardado en una sesión, en simple: "Caminata inclinada 10 min, 0,68 km". '' si no hay. */
export function cardioGuardado(sesion) {
  const cual = s => CARDIOS.find(c => (s.ejercicio_id ? c.id === s.ejercicio_id : c.nombre === s.ejercicio_nombre));
  return (sesion?.series || []).filter(s => Number(s.duracion_seg) > 0 && cual(s)).map(s => {
    const c = cual(s), km = Number(s.distancia_m) / 1000;
    const cuanto = c.id === 'escaladora' ? (s.reps ? `, ${s.reps} pisos` : '') : km > 0 ? `, ${km.toLocaleString('es-CL', { maximumFractionDigits: 2 })} km` : '';
    return `${c.nombre} ${Math.max(1, Math.round(s.duracion_seg / 60))} min${cuanto}`;
  }).join(' · ');
}

/** Solo frena lo que rompe datos (regla 12 de AGENTS.md): el equipo, una zona con lesión o lo excluido van como aviso. */
export function motivoNoCardio(cardio, ctx) {
  if (!ctx.plan?.dias?.length || ctx.plan.bloqueado) return 'Primero arma tu plan.';
  if (!cardio) return 'Esa opción no está en el banco.';
  return null;
}

/** El aviso de un cardio que carga una zona con lesión o indicación vigente (fuerte), o null. */
export function avisoCardio(cardio, ctx) {
  if (!cardio) return null;
  const zonas = articulacionesBloqueadas(ctx.respuestas?.lesiones || [], ctx.hoy);
  for (const i of ctx.indicaciones || []) if (!i.hasta || i.hasta >= ctx.hoy) for (const z of i.restricciones?.zonas || []) zonas.add(z);
  if (!cargaZonaBloqueada(cardio, zonas)) return null;
  return { tipo: 'zona', fuerte: true, texto: `${cardio.nombre} carga ${(cardio.carga_articular || []).filter(a => zonas.has(a)).join(', ')}, que tienes con lesión o indicación. Si lo haces, parte suave y para si duele.` };
}

// El ritmo (suave o moderado) no cambiaba nada en el plan y era un paso más antes de hacer cardio (Francisco, 4 de
// diciembre de 2026: "nunca ha sido importante... no entiendo por qué existe"). El texto dice la actividad y los minutos.
export const textoCardio = (c, minutos) => `${c.nombre} ${minutos} minutos.`;
export const CARDIO_MAX_MINUTOS = 600; // sin tope en la práctica (Francisco, 5 de diciembre de 2026: "podrían ser ilimitados"); 10 horas evita un error de tipeo

/**
 * Agrega, cambia o quita el cardio. alcance 'hoy' (por defecto) toca solo hoy; 'adelante' también deja ese cardio en
 * todos los días de entrenamiento que vienen del plan y devuelve cardioFijo, para que los planes nuevos lo mantengan
 * (respuestas.cardio_fijo). Con id null y 'adelante' se quita de hoy y de los días que vienen.
 */
export function editarCardio({ id, minutos, alcance = 'hoy' }, ctx) {
  if (!ctx.plan?.dias?.length || ctx.plan.bloqueado) return { error: 'Primero arma tu plan.' };
  const cardio = CARDIOS.find(c => c.id === id);
  if (id !== null) {
    const motivo = motivoNoCardio(cardio, ctx);
    if (motivo) return { error: motivo };
    if (!Number.isInteger(minutos) || minutos < 1 || minutos > CARDIO_MAX_MINUTOS) return { error: `Elige entre 1 y ${CARDIO_MAX_MINUTOS} minutos.` };
  }
  const adelante = alcance === 'adelante';
  const plan = structuredClone(ctx.plan);
  let dia = plan.dias.find(d => d.fecha === ctx.hoy);
  const proximos = adelante ? plan.dias.filter(d => d.fecha > ctx.hoy && d.tipo !== 'descanso' && (d.ejercicios || []).length) : [];
  if (!dia && id === null && !proximos.some(d => d.cardio)) return { error: 'Hoy no hay cardio para quitar.' };
  if (!dia && id !== null) {
    dia = { fecha: ctx.hoy, semana: Math.max(1, Math.floor((Date.parse(ctx.hoy) - Date.parse(plan.inicio)) / 604800000) + 1),
      foco: 'Cardio', lugar: ctx.respuestas.lugares?.find(l => l.principal)?.nombre || ctx.respuestas.lugares?.[0]?.nombre,
      ejercicios: [], calentamiento: [], estiramiento: [], racional: 'Cardio elegido por ti para hoy.' };
    plan.dias.push(dia); plan.dias.sort((a, b) => a.fecha.localeCompare(b.fecha));
  }
  if (dia) dia.cardio = id === null ? null : textoCardio(cardio, minutos);
  for (const d of proximos) d.cardio = id === null ? null : textoCardio(cardio, minutos);
  // Solo bloquea lo que el cambio de cardio empeora: un problema que el plan ya tenía en otro día (por ejemplo, un
  // ejercicio repetido) no puede impedir agregar o quitar el cardio de hoy. Antes se revisaba el plan entero y el aviso
  // de un ejercicio repetido bloqueaba el cardio (beta, 2 de diciembre de 2026).
  // El tiempo es una estimación y el cardio lo pide la persona: pasarse de sus minutos es un aviso (la hoja muestra
  // cuánto queda la sesión), no un veto, igual que en validarCambio (Francisco, 13 de octubre y 4 de diciembre de 2026).
  const clave = e => [e.codigo, e.fecha || '', e.ejercicio || '', e.musculo || ''].join('|');
  const yaEstaban = new Set(validarPlan(ctx.plan, { ...ctx, edicionPersona: true }).errores.map(clave));
  const nuevos = validarPlan(plan, { ...ctx, edicionPersona: true }).errores.filter(e => !yaEstaban.has(clave(e)));
  if (nuevos.length) return { error: nuevos.map(e => e.mensaje).join(' ') };
  return { plan, texto: dia?.cardio ?? null, aviso: id === null ? null : avisoCardio(cardio, ctx), minutosSesion: dia ? duracionSesion(dia) : null, tiempo: ctx.derivados?.duracion_min ?? null, dias: proximos.length,
    ...(adelante ? { cardioFijo: id === null ? null : { id, nombre: cardio.nombre, minutos } } : {}) };
}

/**
 * El mismo cardio en varias sesiones del plan, o ninguno (id null): al elegir la meta de la semana (app/meta-cardio.js).
 * @returns {{plan, cambio: boolean}|{error}}
 */
export function cardioEnFechas({ id, minutos, fechas }, ctx) {
  if (!ctx.plan?.dias?.length || ctx.plan.bloqueado) return { error: 'Primero arma tu plan.' };
  const cardio = CARDIOS.find(c => c.id === id), motivo = id === null ? null : motivoNoCardio(cardio, ctx);
  if (motivo) return { error: motivo };
  const texto = id === null ? null : textoCardio(cardio, Math.min(CARDIO_MAX_MINUTOS, minutos));
  const plan = structuredClone(ctx.plan), dias = plan.dias.filter(d => fechas.includes(d.fecha) && (d.cardio || null) !== texto);
  for (const d of dias) d.cardio = texto;
  return { plan, cambio: dias.length > 0, aviso: id === null ? null : avisoCardio(cardio, ctx) };
}

/** El texto del cardio sin el ritmo que traían los planes viejos ("a ritmo suave"): el ritmo no se pide (Francisco, 4 de diciembre de 2026). */
export const sinRitmo = texto => String(texto || '').replace(/,?\s*(?:(?:a|con) )?(?:un )?ritmo (?:suave|moderado|c[oó]modo|tranquilo)(?: a moderado)?/gi, '').replace(/\s*Reducido para respetar tu tiempo\.?/gi, '').replace(/\s+\./g, '.').trim();

/**
 * El cardio de siempre de la persona: el último que hizo en los últimos 60 días (si ese día hizo dos, el que más hace) y
 * los minutos de esa vez (de a 5, entre 10 y 60). null si no hace cardio.
 * Para dárselo por defecto cuando el plan no trae (Francisco, 5 de diciembre de 2026: "sigue sin darme cardio por default").
 * Antes ganaba el más repetido y le volvía a poner la escaladora al día siguiente de hacer caminata (7 de diciembre).
 */
export function cardioHabitual(sesiones = [], hoy, { disponible = () => true } = {}) {
  const desde = new Date(`${hoy}T12:00:00Z`); desde.setUTCDate(desde.getUTCDate() - 60);
  const inicio = desde.toISOString().slice(0, 10);
  const por = new Map();
  for (const s of [...sesiones].filter(x => x?.fecha >= inicio && x.fecha <= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const seg = new Map();
    for (const x of s.series || []) {
      const c = CARDIOS.find(k => k.id === x.ejercicio_id);
      const d = Number(x.duracion_seg) || 0;
      if (c && d > 0 && d <= 4 * 3600) seg.set(c.id, (seg.get(c.id) || 0) + d);
    }
    for (const [id, d] of seg) { const v = por.get(id) || { id, veces: 0, ultima: '', minutos: 0 }; v.veces++; v.ultima = s.fecha; v.minutos = d / 60; por.set(id, v); }
  }
  const mejor = [...por.values()].filter(v => disponible(CARDIOS.find(c => c.id === v.id))).sort((a, b) => b.ultima.localeCompare(a.ultima) || b.veces - a.veces)[0];
  if (!mejor) return null;
  const minutos = Math.min(60, Math.max(10, Math.round(mejor.minutos / 5) * 5));
  return { id: mejor.id, nombre: CARDIOS.find(c => c.id === mejor.id).nombre, minutos, texto: textoCardio(CARDIOS.find(c => c.id === mejor.id), minutos) };
}

/**
 * Los minutos que quedan en el plan al elegir un cardio, sin preguntarlos: el tiempo real se anota al hacerlo, en la
 * fila del cardio (Francisco, 18 de diciembre de 2026: "no veo necesario marcarle un minuto antes de hacer el cardio").
 * La última vez que hizo ese cardio en los últimos 60 días; si no, los del cardio de hoy en el plan; si no, 20.
 * Redondeado de 5 en 5, entre 5 y 90.
 */
export function minutosAlElegir(id, { sesiones = [], hoy, textoPlan = null } = {}) {
  const desde = new Date(`${hoy}T12:00:00Z`); desde.setUTCDate(desde.getUTCDate() - 60);
  const inicio = desde.toISOString().slice(0, 10);
  const ultima = [...sesiones].filter(s => s?.fecha >= inicio && s.fecha <= hoy && (s.series || []).some(x => x.ejercicio_id === id && Number(x.duracion_seg) > 0))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.hora || '').localeCompare(a.hora || ''))[0];
  const seg = ultima ? ultima.series.filter(x => x.ejercicio_id === id).reduce((a, x) => a + (Number(x.duracion_seg) || 0), 0) : 0;
  const bruto = seg > 0 && seg <= 4 * 3600 ? seg / 60 : minutosCardio(textoPlan) || 20;
  return Math.min(90, Math.max(5, Math.round(bruto / 5) * 5));
}
