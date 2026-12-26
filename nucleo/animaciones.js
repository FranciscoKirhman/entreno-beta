// Los movimientos de todos los ejercicios, calentamientos y estiramientos, para animar la figura de app/figura.js.
// Cada familia (sentadilla, bisagra, press, remo...) es un movimiento con parámetros: cada ejercicio elige su familia y
// sus ajustes (carga, banco, polea). Todo se calcula con proporciones humanas: los pies quedan en el suelo, las manos en
// la barra y la carga sobre la mitad del pie cuando la técnica lo pide.
//
// Convenciones: metros; x hacia adelante, y hacia arriba; suelo en y = 0. Ángulos en grados desde la vertical hacia
// arriba, positivos hacia adelante (180 es hacia abajo). De pie, la figura mira hacia +x; acostada boca arriba, la
// cabeza va hacia −x (así la cara mira al techo); boca abajo, la cabeza va hacia +x.
// s va de 0 a 1 dentro de cada repetición; las fases dicen el ritmo. Los que van hacia el costado o giran se ven de
// frente: están en nucleo/animaciones-frente.js (vista: 'frente').
import { desde, dosSegmentos, raiz, columna, RADIO_DISCO } from './animacion-ejercicios.js';
import { FRENTE, PASOS_FRENTE, proyectarPose, ik as ikEspacio } from './animaciones-frente.js';

const R = g => (g * Math.PI) / 180;
const D = (o, largo, g) => desde(o, largo, R(g));
const mix = (a, b, s) => a + (b - a) * s;
const mixP = (p, q, s) => ({ x: mix(p.x, q.x, s), y: mix(p.y, q.y, s) });
const mas = (p, x, y) => ({ x: p.x + x, y: p.y + y });
const angulo = (a, b) => (Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI;
const distancia = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const largoBrazo = m => m.brazo + m.antebrazo;
const GLUTEO_ATRAS = 0.15; // cuánto sobresale el glúteo detrás de la articulación de la cadera, con el tronco inclinado

// ── Fases (ritmo de cada repetición) ──────────────────────────────────────────────────────────────────────────
const F = (nombre, seg, de, a, extra = {}) => ({ nombre, seg, de, a, ...extra });
export const RITMOS = {
  bajaSube: [F('Baja', 2, 0, 1), F('Abajo', 0.3, 1, 1), F('Sube', 1.2, 1, 0), F('Arriba', 0.7, 0, 0)],
  empuja: [F('Baja', 2, 0, 1), F('Abajo', 0.3, 1, 1), F('Empuja', 1, 1, 0), F('Arriba', 0.6, 0, 0)],
  tira: [F('Tira', 1, 0, 1), F('Aprieta', 0.4, 1, 1), F('Vuelve', 2, 1, 0), F('Estira', 0.4, 0, 0)],
  sube: [F('Sube', 1, 0, 1), F('Arriba', 0.5, 1, 1), F('Baja', 2, 1, 0), F('Abajo', 0.3, 0, 0)],
  extiende: [F('Extiende', 1, 0, 1), F('Aprieta', 0.4, 1, 1), F('Vuelve', 2, 1, 0), F('Pausa', 0.3, 0, 0)],
  levanta: [F('Sube', 1.4, 1, 0), F('Arriba', 0.6, 0, 0), F('Baja', 1.8, 0, 1), F('Abajo', 0.4, 1, 1)],
  balanceo: [F('Sube', 0.7, 1, 0), F('Arriba', 0.15, 0, 0), F('Baja', 0.7, 0, 1), F('Abajo', 0.1, 1, 1)],
  mantiene: [F('Entra', 1.2, 0, 1), F('Mantén', 3.6, 1, 1, { respira: true }), F('Sale', 1, 1, 0), F('Descansa', 0.5, 0, 0)],
  sostiene: [F('Mantén', 4, 1, 1, { respira: true })],
  alterna: [F('Un lado', 1.4, 0, 1), F('Vuelve', 1, 1, 0), F('Pausa', 0.3, 0, 0)],
  unaYOtra: [F('Una rodilla', 1.2, 0, 0.25, { esfuerzo: false }), F('Baja', 1.1, 0.25, 0.5, { esfuerzo: false }), F('La otra', 1.2, 0.5, 0.75, { esfuerzo: false }), F('Baja', 1.1, 0.75, 1, { esfuerzo: false })],
  camina: [F('Camina', 1.1, 0, 1, { lineal: true })],
  trota: [F('Trota', 0.72, 0, 1, { lineal: true })],
  sube_escalon: [F('Sube', 1.6, 0, 1, { lineal: true })],
  circulos: [F('Gira', 2.4, 0, 1, { lineal: true })],
};
/** Con RITMOS.unaYOtra: cuánto está arriba cada lado (este y el otro). Primero sube uno y vuelve; después, el otro. */
const alternaDos = s => [Math.max(0, 1 - Math.abs(s - 0.25) / 0.25), Math.max(0, 1 - Math.abs(s - 0.75) / 0.25)];
/** Una oscilación suave para respirar mientras se mantiene una postura (0 fuera de "Mantén"). */
const respira = (fase, enFase) => (fase?.respira ? Math.sin((enFase / 3.6) * Math.PI * 2) : 0);

// ── Piezas del cuerpo ─────────────────────────────────────────────────────────────────────────────────────────
/** Pie desde el tobillo. ang: dirección del talón a la punta (0 = plano hacia adelante; positivo, punta arriba). */
export function pie(m, tobillo, ang = 0) {
  const d = { x: Math.cos(R(ang)), y: Math.sin(R(ang)) }, suela = { x: d.y, y: -d.x }, h = m.tobillo, L = m.pie;
  return {
    tobillo,
    talon: { x: tobillo.x - d.x * 0.27 * L + suela.x * h, y: tobillo.y - d.y * 0.27 * L + suela.y * h },
    punta: { x: tobillo.x + d.x * 0.73 * L + suela.x * h, y: tobillo.y + d.y * 0.73 * L + suela.y * h },
  };
}
/** Pie apoyado en la punta (talón levantado o pie apuntando hacia abajo). */
function pieDesdePunta(m, punta, ang) {
  const d = { x: Math.cos(R(ang)), y: Math.sin(R(ang)) }, suela = { x: d.y, y: -d.x };
  return pie(m, { x: punta.x - d.x * 0.73 * m.pie - suela.x * m.tobillo, y: punta.y - d.y * 0.73 * m.pie - suela.y * m.tobillo }, ang);
}
/** Pie apoyado en el talón (punta hacia arriba). */
function pieDesdeTalon(m, talon, ang) {
  const d = { x: Math.cos(R(ang)), y: Math.sin(R(ang)) }, suela = { x: d.y, y: -d.x };
  return pie(m, { x: talon.x + d.x * 0.27 * m.pie - suela.x * m.tobillo, y: talon.y + d.y * 0.27 * m.pie - suela.y * m.tobillo }, ang);
}
/** Pie que sigue a la pierna: la punta hacia el lado de la tibia (para pies en el aire). extra: punta más abajo (+). */
function pieDeLaPierna(m, rodilla, tobillo, extra = 0) {
  const u = { x: tobillo.x - rodilla.x, y: tobillo.y - rodilla.y }, L = Math.hypot(u.x, u.y) || 1;
  return pie(m, tobillo, (Math.atan2(u.x / L, -u.y / L) * 180) / Math.PI - extra);
}
/** Elige entre las dos soluciones de dos segmentos la que queda hacia "pref". */
function ik(a, objetivo, l1, l2, pref) {
  const c1 = dosSegmentos(a, objetivo, l1, l2, 1), c2 = dosSegmentos(a, objetivo, l1, l2, -1), medio = mixP(a, objetivo, 0.5);
  const puntaje = c => (c.x - medio.x) * pref.x + (c.y - medio.y) * pref.y;
  return puntaje(c1) >= puntaje(c2) ? c1 : c2;
}
const brazoIK = (m, hombro, mano, pref = { x: 0, y: -1 }, kb = 1, ka = 1) => ({ codo: ik(hombro, mano, m.brazo * kb, m.antebrazo * ka, pref), mano });
/**
 * Brazo con el codo siempre del mismo lado de la línea del hombro a la mano (lado: 1 o -1, el de dosSegmentos). Sirve
 * cuando la mano da vueltas alrededor del hombro y elegir el codo "hacia un punto fijo" lo haría saltar de un lado al otro.
 */
const brazoLado = (m, hombro, mano, lado, kb = 1, ka = 1) => ({ codo: dosSegmentos(hombro, mano, m.brazo * kb, m.antebrazo * ka, lado), mano });
/**
 * Brazo con el codo abierto hacia el costado (press de hombros, press de banca, jalón ancho, face pull). El codo se
 * calcula en el espacio y se proyecta de lado: así el antebrazo queda bajo la carga y el brazo se ve más corto, como en
 * la realidad, en vez de doblarse entero hacia adelante. separa: a qué distancia del centro del cuerpo va la mano (en
 * metros, para 1,75 m de estatura); codo: hacia dónde se dobla, con z hacia el costado.
 */
const MEDIO_HOMBRO = 0.189; // del centro del cuerpo al hombro, como en la figura de frente
function brazoAbierto(m, hombro, mano, separa = 0.3, codo = { x: 0, y: -1, z: 0.8 }) {
  const e = escalaDe(m), { medio, fin } = ikEspacio({ ...hombro, z: MEDIO_HOMBRO * e }, { ...mano, z: separa * e }, m.brazo, m.antebrazo, codo);
  return { codo: { x: medio.x, y: medio.y }, mano: { x: fin.x, y: fin.y } };
}
const escalaDe = m => m.pierna / 0.4305; // 1 para 1,75 m
/** Cuánto alcanza hacia arriba o abajo un brazo casi estirado si la mano va "dx" adelante y separada "separa" del centro. */
const alcance = (m, dx = 0, separa = MEDIO_HOMBRO, k = 0.985) => Math.sqrt(Math.max(0, (largoBrazo(m) * k) ** 2 - dx * dx - ((separa - MEDIO_HOMBRO) * escalaDe(m)) ** 2));
/** Un punto que gira alrededor de un eje fijo (la manilla de una palanca): a la altura "y", del lado indicado del eje. */
const enPalanca = (eje, radio, y, lado) => ({ x: eje.x + lado * Math.sqrt(Math.max(0, radio * radio - (y - eje.y) ** 2)), y });
/** Una dirección en el sistema del tronco (t hacia la cabeza, f hacia el pecho), para elegir el codo según el cuerpo y no el mundo. */
const enDireccionTronco = (cadera, hombro, t, f) => { const L = distancia(cadera, hombro) || 1, u = { x: (hombro.x - cadera.x) / L, y: (hombro.y - cadera.y) / L }; return { x: u.x * t + u.y * f, y: u.y * t - u.x * f }; };
const brazoFK = (m, hombro, a1, a2 = a1, kb = 1, ka = 1) => { const codo = D(hombro, m.brazo * kb, a1); return { codo, mano: D(codo, m.antebrazo * ka, a2) }; };
const piernaIK = (m, cadera, tobillo, pref = { x: 1, y: 0.2 }) => ik(cadera, tobillo, m.muslo, m.pierna, pref);
/** Cabeza sobre los hombros, con su eje en "ang" grados. */
function cabeza(m, hombro, ang) { const base = D(hombro, m.cuello * 0.35, ang); return { base, cabeza: D(base, m.cuello * 0.65 + m.cabeza, ang) }; }
/** Cabeza apoyada en el suelo o en un banco que está a la altura "piso" (acostado boca arriba, la cabeza hacia −x). */
function cabezaApoyada(m, hombro, piso = 0) {
  const base = mas(hombro, -m.cuello * 0.35, 0), d = m.cuello * 0.65 + m.cabeza, dy = Math.max(-d * 0.9, piso + m.cabeza * 0.98 - base.y);
  return { base, cabeza: mas(base, -Math.sqrt(d * d - Math.min(d * 0.95, Math.abs(dy)) ** 2), dy) };
}
/** Un punto del tronco: u a lo largo (desde la cadera) y v hacia el pecho. */
function enTronco(cadera, hombro, u, v) {
  const L = distancia(cadera, hombro) || 1, t = { x: (hombro.x - cadera.x) / L, y: (hombro.y - cadera.y) / L }, frente = { x: t.y, y: -t.x };
  return { x: cadera.x + t.x * u + frente.x * v, y: cadera.y + t.y * u + frente.y * v };
}
/** De pie: tobillo en x, pierna, muslo y tronco con sus ángulos. */
function dePie(m, { pierna = 0, muslo = 0, tronco = 0, x = 0 } = {}) {
  const p = pie(m, { x, y: m.tobillo });
  const rodilla = D(p.tobillo, m.pierna, pierna), cadera = D(rodilla, m.muslo, -muslo), hombro = D(cadera, m.tronco, tronco);
  return { ...p, rodilla, cadera, hombro };
}
/** Sentado en un asiento: cadera fija, muslo hacia adelante y pies en el suelo. */
function sentado(m, { cadera = { x: 0, y: 0.5 }, tronco = -5, muslo = 92, pies = 0.02 } = {}) {
  const rodillaAprox = D(cadera, m.muslo, muslo);
  const tobillo = { x: rodillaAprox.x + pies, y: m.tobillo };
  const rodilla = piernaIK(m, cadera, tobillo, { x: 0.3, y: 1 });
  return { ...pie(m, tobillo), rodilla, cadera, hombro: D(cadera, m.tronco, tronco) };
}
/** Acostado boca arriba con la cadera en "cadera": el tronco hacia atrás (cabeza hacia −x). incl: grados sobre la horizontal. */
function bocaArriba(m, cadera, incl = 0) { return { cadera, hombro: D(cadera, m.tronco, -(90 - incl)) }; }
const pasoMitad = p => (p.talon.x + p.punta.x) / 2;
/** Solo la pierna (para la pierna del otro lado): sin hombro ni brazos, que siguen siendo los del cuerpo. */
const soloPierna = p => ({ talon: p.talon, punta: p.punta, tobillo: p.tobillo, rodilla: p.rodilla });

// ── Equipo ────────────────────────────────────────────────────────────────────────────────────────────────────
const barraCon = (c, r = 0.225, capa = 'frente') => [{ tipo: 'disco', centro: mas(c, -0.015, 0.01), r, capa: 'fondo' }, { tipo: 'barra', centro: c, capa }];
const mancuernas = (cerca, lejos = mas(cerca, 0.02, 0.012)) => [{ tipo: 'mancuerna', centro: lejos, capa: 'fondo' }, { tipo: 'mancuerna', centro: cerca, capa: 'frente' }];
/** Agarre neutro (martillo): cada mancuerna se ve de perfil, cruzada al antebrazo; la del otro brazo asoma detrás. */
function mancuernasPerfil(codo, mano) {
  const d = { x: mano.x - codo.x, y: mano.y - codo.y }, L = Math.hypot(d.x, d.y) || 1, p = { x: -d.y / L, y: d.x / L };
  const una = (c, capa) => ({ tipo: 'mancuernaBarra', a: mas(c, p.x * 0.15, p.y * 0.15), b: mas(c, -p.x * 0.15, -p.y * 0.15), capa });
  return [una(mas(mano, 0.02, 0.012), 'fondo'), una(mano, 'frente')];
}
/**
 * Máquina de palancas (squat lunge): de pie entre dos brazos rígidos con discos, que giran desde un eje bajo detrás de la
 * persona. La manilla va al costado de las piernas y sigue el arco del brazo (enPalanca), casi vertical.
 */
const EJE_PALANCAS = { x: -1.15, y: 0.5 };
const manillaPalancas = (y, x) => enPalanca(EJE_PALANCAS, x - EJE_PALANCAS.x, y, 1);
/** La mano en la manilla con el brazo estirado: baja del hombro hasta el arco. x: dónde queda a la altura del eje. */
function brazoEnPalancas(m, hombro, x) {
  const L = largoBrazo(m) * 0.98;
  let mano = { x, y: hombro.y - L };
  for (let i = 0; i < 8; i++) { const p = manillaPalancas(mano.y, x); mano = { x: p.x, y: hombro.y - Math.sqrt(Math.max(0, L * L - (hombro.x - p.x) ** 2)) }; }
  return { codo: mixP(hombro, mano, m.brazo / largoBrazo(m)), mano };
}
const palancas = mano => [
  { tipo: 'poste', x: EJE_PALANCAS.x, y2: EJE_PALANCAS.y, capa: 'fondo' },
  { tipo: 'disco', centro: mixP(EJE_PALANCAS, mano, 0.72), r: 0.2, capa: 'fondo' },
  { tipo: 'capsula', a: EJE_PALANCAS, b: mano, ancho: 0.04, color: 'estructura', capa: 'fondo', palancas: true },
  { tipo: 'mango', centro: mano, capa: 'frente' },
];
const banco = (a, b, extra = {}) => ({ tipo: 'banco', a, b, capa: 'fondo', ...extra });
const cable = (desde, hasta) => [{ tipo: 'cable', desde, hasta, capa: 'fondo' }, { tipo: 'mango', centro: hasta, capa: 'frente' }];
/** Asiento (y respaldo si el tronco va reclinado). frente: dónde termina el asiento; en las máquinas de rodilla, justo detrás de la rodilla. */
const asiento = (cadera, tronco, m, alto = 0.45, frente = cadera.x + 0.25) => [banco({ x: cadera.x - 0.2, y: alto }, { x: frente, y: alto })]
  .concat(tronco < -1 ? [banco(enTronco(cadera, D(cadera, m.tronco, tronco), 0.02, -0.12), enTronco(cadera, D(cadera, m.tronco, tronco), m.tronco + 0.1, -0.12), { patas: false })] : []);

/**
 * Palanca de una máquina: un brazo rígido que gira sobre su eje (la rodilla en la extensión y el curl femoral, el codo en
 * el tríceps) y lleva la almohadilla. Se dibuja delgada y por delante, como el brazo de la máquina que queda de este
 * lado: así se ve que el eje coincide con la articulación.
 */
const palanca = (eje, almohadilla, r = 0.055) => [
  { tipo: 'capsula', a: eje, b: almohadilla, ancho: 0.024, color: 'estructura', capa: 'frente', palanca: true },
  { tipo: 'mango', centro: eje, r: 0.022, capa: 'frente', eje: true },
  { tipo: 'rodillo', centro: almohadilla, r, capa: 'frente', almohadilla: true },
];
/** Un punto a "t" del hueso de a a b, corrido "d" metros hacia el lado "ang" (grados, como D). */
const sobreHueso = (a, b, t, d, ang) => D(mixP(a, b, t), d, ang);

/**
 * Tronco que se enrolla (abdominales): la cadera queda quieta, la columna sale con dirección "angulo" y se curva
 * "flexion" grados hacia el pecho. Entrega el hombro, un punto del tronco (en(u, v), como enTronco pero por la columna),
 * la dirección final para la cabeza y los datos que usa la figura para dibujar el tronco curvo.
 */
function troncoCurvo(m, cadera, angulo, flexion) {
  const en = columna(cadera, angulo, flexion, m.tronco);
  return { hombro: en(m.tronco), en, final: angulo + flexion, columna: { angulo, flexion, largo: m.tronco } };
}

/** Arma la pose completa: agrega la cabeza si falta. */
function armar(m, p, cabezaAng) {
  if (!p.cabeza) Object.assign(p, cabeza(m, p.hombro, cabezaAng ?? angulo(p.cadera, p.hombro) * 0.5));
  return p;
}

// ── Piernas ───────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Sentadilla. carga: 'espalda' (barra alta), 'frente' (copa), 'zercher', 'lados' (mancuernas), 'palancas', 'libre' (brazos
 * al frente). El tronco se inclina lo justo para dejar la carga sobre la mitad del pie.
 */
export function sentadilla({ carga = 'espalda', profundidad = 100, tobillo = 30, smith = false, cajon = false } = {}) {
  const posar = (s, m) => {
    const base = pie(m, { x: 0, y: m.tobillo }), mitad = pasoMitad(base);
    const rodilla = D(base.tobillo, m.pierna, mix(1, tobillo, s)), cadera = D(rodilla, m.muslo, -mix(0, profundidad, s));
    const con = tau => {
      const hombro = D(cadera, m.tronco, tau);
      const punto = { espalda: enTronco(cadera, hombro, m.tronco + 0.03, -0.04), frente: enTronco(cadera, hombro, m.tronco - 0.1, 0.2), frontal: enTronco(cadera, hombro, m.tronco + 0.01, 0.1), zercher: enTronco(cadera, hombro, m.tronco * 0.55, 0.2) }[carga];
      // Con carga colgando (mancuernas), la carga cae bajo los hombros y es la que se equilibra.
      const cm = punto ? punto.x : carga === 'libre' ? cadera.x * 0.55 + hombro.x * 0.25 + (hombro.x + largoBrazo(m)) * 0.2 : hombro.x;
      return { hombro, punto, cm };
    };
    const tau = raiz(t => con(t).cm - mitad, -10, 75);
    const { hombro, punto } = con(tau);
    let brazos, equipo = [];
    if (carga === 'espalda') { brazos = brazoIK(m, hombro, mas(punto, 0.01, 0), { x: 0, y: -1 }, 0.6, 0.85); equipo = barraCon(punto, 0.225, 'medio'); }
    else if (carga === 'frente') { // Copa: la mancuerna va vertical y pegada al pecho, con las manos bajo la cabeza de arriba y los codos hacia el suelo.
      const arriba = mas(punto, 0, 0.11), abajo = mas(punto, 0, -0.17);
      brazos = brazoAbierto(m, hombro, mas(punto, -0.01, 0.045), 0.05, { x: 0.25, y: -1, z: 0.25 }); equipo = [{ tipo: 'mancuernaBarra', a: arriba, b: abajo, capa: 'medio' }]; }
    else if (carga === 'zercher') { brazos = { codo: punto, mano: enTronco(cadera, hombro, m.tronco * 0.9, 0.24) }; equipo = barraCon(punto, 0.225, 'frente'); }
    else if (carga === 'frontal') { brazos = brazoIK(m, hombro, mas(punto, 0.02, 0.02), { x: 1, y: -0.2 }, 0.95, 0.95); equipo = barraCon(punto, 0.225, 'medio'); }
    // Con cinturón: el peso cuelga de la cadera y las manos se afirman adelante.
    else if (carga === 'cinturon') { brazos = brazoIK(m, hombro, { x: 0.5, y: 1.02 }, { x: 0, y: -1 }); const gancho = mas(cadera, 0.12, -0.04); equipo = [{ tipo: 'poste', x: 0.62, y2: 1.1, capa: 'fondo' }, { tipo: 'capsula', a: { x: 0.62, y: 1.02 }, b: brazos.mano, ancho: 0.035, color: 'estructura', capa: 'fondo' }, { tipo: 'cable', desde: gancho, hasta: { x: gancho.x, y: 0.05 }, capa: 'frente' }, { tipo: 'mango', centro: gancho, capa: 'frente' }]; }
    else if (carga === 'libre') brazos = brazoFK(m, hombro, 90, 90);
    else if (carga === 'palancas') { brazos = brazoEnPalancas(m, hombro, mitad); equipo = palancas(brazos.mano); }
    else { brazos = brazoFK(m, hombro, 180, 180); equipo = mancuernas(brazos.mano); }
    if (smith) equipo.unshift({ tipo: 'rieles', x: punto ? punto.x : hombro.x, capa: 'fondo' });
    return { ...base, rodilla, cadera, hombro, ...brazos, equipo, ...cabeza(m, hombro, tau * 0.45), angulos: { rodilla: mix(1, tobillo, s) + mix(0, profundidad, s), tronco: tau } };
  };
  return {
    fases: RITMOS.bajaSube,
    pose(s, m) {
      const p = posar(s, m);
      if (cajon) { const abajo = posar(1, m); p.equipo.unshift({ tipo: 'cajon', x1: abajo.cadera.x - 0.42, x2: abajo.cadera.x + 0.05, alto: abajo.cadera.y - 0.12, capa: 'fondo' }); }
      return p;
    },
  };
}

/**
 * Prensa: la espalda y la pelvis en el respaldo, los pies en la plataforma, que corre por su riel (45° o horizontal). Baja
 * hasta justo antes de que la pelvis se despegue, sin que los talones se levanten (ExRx, Sled 45° Leg Press y Lever Seated
 * Leg Press). pantorrilla: las piernas quedan estiradas y la planta en el borde de abajo de la plataforma, con los talones
 * libres; solo se mueven los tobillos y la plataforma corre por el riel sin girar (ExRx, Sled 45° Calf Press).
 */
export function prensa({ angulo: riel = 45, pantorrilla = false } = {}) {
  return {
    fases: pantorrilla ? RITMOS.sube : RITMOS.empuja,
    pose(s, m) {
      const tronco = riel === 45 ? -55 : -22, cadera = { x: 0, y: 0.5 }, hombro = D(cadera, m.tronco, tronco);
      const d = { x: Math.cos(R(riel)), y: Math.sin(R(riel)) }, perp = { x: -d.y, y: d.x }, largo = (m.muslo + m.pierna) * 0.96;
      const tobillo = { x: cadera.x + d.x * (largo - (pantorrilla ? 0.02 : 0.42 * s)), y: cadera.y + d.y * (largo - (pantorrilla ? 0.02 : 0.42 * s)) };
      const rodilla = piernaIK(m, cadera, tobillo, perp);
      // La plataforma es perpendicular al riel; el pie apoya entero, o solo la planta si trabaja la pantorrilla.
      const p = pie(m, tobillo, riel + 90 - (pantorrilla ? mix(-16, 24, s) : 0));
      const largoPie = { x: p.punta.x - p.talon.x, y: p.punta.y - p.talon.y }, planta = mas(p.talon, largoPie.x * 0.75, largoPie.y * 0.75);
      const sobre = pantorrilla ? planta : p.talon, hondo = (sobre.x - cadera.x) * d.x + (sobre.y - cadera.y) * d.y; // dónde está la plataforma en el riel
      const base = mas(cadera, d.x * (hondo + 0.025), d.y * (hondo + 0.025));
      const plataforma = { tipo: 'plataforma', a: mas(base, perp.x * (pantorrilla ? -0.01 : -0.06), perp.y * (pantorrilla ? -0.01 : -0.06)), b: mas(base, perp.x * 0.42, perp.y * 0.42), capa: 'frente', plataforma: true };
      // El riel: por donde corre la plataforma, desde atrás del asiento.
      const rielA = mas(base, d.x * 0.06 + perp.x * 0.2, d.y * 0.06 + perp.y * 0.2), rielB = mas(cadera, d.x * 0.3 + perp.x * 0.2, d.y * 0.3 + perp.y * 0.2);
      const mano = mas(cadera, 0.12, -0.02);
      return armar(m, { ...p, rodilla, cadera, hombro, ...brazoIK(m, hombro, mano, { x: 0, y: -1 }), equipo: [{ tipo: 'capsula', a: rielB, b: rielA, ancho: 0.04, color: 'estructura', capa: 'fondo' }, ...asiento(cadera, tronco, m, 0.42), plataforma] }, angulo(cadera, hombro) * 0.8);
    },
  };
}

/**
 * Sentadilla hack: la espalda en el respaldo inclinado y los hombros bajo las almohadillas; los pies, un poco adelante en
 * la plataforma. El respaldo corre por su riel: caderas y hombros bajan en esa línea, sin que la espalda se despegue
 * (ExRx, Sled Hack Squat).
 */
export function hack() {
  return {
    fases: RITMOS.bajaSube,
    pose(s, m) {
      const tau = -38, t = { x: Math.sin(R(tau)), y: Math.cos(R(tau)) }, recorrido = 0.38;
      const plataforma = { x: 0.3, y: 0.12 }, inclinaPie = 18; // la plataforma levanta la punta
      const p = pieDesdeTalon(m, plataforma, inclinaPie);
      const arriba = mas(p.tobillo, -0.34, 0.78), cadera = mas(arriba, -t.x * recorrido * s, -t.y * recorrido * s);
      const rodilla = piernaIK(m, cadera, p.tobillo, { x: 1, y: 0.3 }), hombro = D(cadera, m.tronco, tau);
      const respaldo = banco(enTronco(cadera, hombro, -0.05, -0.13), enTronco(cadera, hombro, m.tronco + 0.12, -0.13), { patas: false });
      const rielArriba = enTronco(mas(arriba, 0, 0), D(arriba, m.tronco, tau), m.tronco + 0.25, -0.22), rielAbajo = mas(rielArriba, -t.x * 1.5, -t.y * 1.5);
      const base = { tipo: 'plataforma', a: mas(p.talon, -0.05 * Math.cos(R(inclinaPie)), -0.05 * Math.sin(R(inclinaPie)) - 0.03), b: mas(p.punta, 0.06 * Math.cos(R(inclinaPie)), 0.06 * Math.sin(R(inclinaPie)) - 0.03), capa: 'fondo' };
      // Las manos toman las manillas junto a las almohadillas de los hombros, con los codos hacia abajo.
      return armar(m, { ...p, rodilla, cadera, hombro, ...brazoIK(m, hombro, enTronco(cadera, hombro, m.tronco - 0.08, 0.14), { x: -t.x, y: -t.y }), equipo: [{ tipo: 'capsula', a: rielAbajo, b: rielArriba, ancho: 0.04, color: 'estructura', capa: 'fondo' }, base, respaldo, { tipo: 'rodillo', centro: mas(hombro, -0.02, 0.07), capa: 'frente' }] }, 0);
    },
  };
}

// Modelos de referencia con pivote fijo. El respaldo rota con el brazo, sin riel de hack.
function sentadillaPalanca(pendulo) {
  return { fases: RITMOS.bajaSube, pose(s, m) {
    const L = m.muslo + m.pierna, radio = (pendulo ? 1.6 : 1.12) * L;
    const pieFijo = pieDesdeTalon(m, {x:0,y:0.11}, pendulo ? 18 : 10);
    const inicio = mas(pieFijo.tobillo, -0.34*L, 0.92*L);
    const inclinacion = pendulo ? -24 : -12;
    const hombroInicial = D(inicio,m.tronco,inclinacion);
    const angulo = pendulo ? 61 : 76;
    const eje = D(hombroInicial,radio,angulo+180);
    const giro = (pendulo ? 18 : 23)*s;
    const hombro = D(eje,radio,angulo+giro);
    const cadera = D(hombro,m.tronco,180+inclinacion+giro);
    const rodilla = piernaIK(m,cadera,pieFijo.tobillo);
    const apoyo = (u,v)=>enTronco(cadera,hombro,u,v);
    const equipo = [
      { tipo:'plataforma',a:mas(pieFijo.talon,-0.05,-0.045),b:mas(pieFijo.punta,0.09,-0.01),capa:'fondo' },
      { tipo:'poste',x:eje.x,y2:eje.y,capa:'fondo' },
      { tipo:'capsula',a:eje,b:hombro,ancho:0.055,color:'estructura',capa:'fondo' },
      { tipo:'rodillo',centro:eje,r:0.055,capa:'fondo' },
      banco(apoyo(-0.05,-0.13),apoyo(m.tronco+0.09,-0.13),{patas:false}),
      { tipo:'rodillo',centro:apoyo(m.tronco+0.075,0),capa:'frente' }
    ];
    return armar(m,{...pieFijo,rodilla,cadera,hombro,...brazoIK(m,hombro,apoyo(m.tronco-0.08,0.15),{x:0,y:-1}),equipo},inclinacion+giro);
  }};
}

// El paso termina antes de la bajada. Al volver se recoge el mismo pie que se adelantó o retrocedió.
function zancada(adelante, smith=false, conPalancas=false) {
  return { fases:[F(adelante?'Paso adelante':'Paso atrás',0.85,0,0.4,{esfuerzo:false}),F('Baja',1.45,0.4,1),
    F('Abajo',0.25,1,1),F('Sube',1,1,0.4,{esfuerzo:true}),F('Junta los pies',0.85,0.4,0,{esfuerzo:false}),F('Pausa',0.4,0,0)],
    pose(s,m){
      const L=m.muslo+m.pierna, paso=Math.min(1,s/0.4), baja=Math.max(0,(s-0.4)/0.6);
      const vuelo=0.075*L*Math.sin(Math.PI*paso);
      const delante=pie(m,{x:adelante?0.87*L*paso:0,y:m.tobillo+(adelante?vuelo:0)});
      const atras=pieDesdePunta(m,{x:0.73*m.pie-(adelante?0:0.87*L*paso),y:adelante?0:vuelo},-44*paso-13*baja);
      const guiada=smith||conPalancas, x=guiada?-0.20*L:delante.tobillo.x-0.28*L*paso;
      const cadera={x,y:m.tobillo+L*(0.965-0.10*paso-0.39*baja)};
      const rodilla=piernaIK(m,cadera,delante.tobillo);
      const lejos={...atras,rodilla:piernaIK(m,cadera,atras.tobillo,{x:1,y:-0.25})};
      const hombro=D(cadera,m.tronco,guiada?6:4+6*baja);
      const centro=enTronco(cadera,hombro,m.tronco+0.03,-0.04);
      const brazos=smith?brazoIK(m,hombro,centro,{x:0,y:-1},0.6,0.85):conPalancas?brazoEnPalancas(m,hombro,hombro.x):brazoFK(m,hombro,182);
      const equipo=smith?[{tipo:'rieles',x:centro.x,capa:'fondo'},...barraCon(centro,0.225,'medio')]:conPalancas?palancas(brazos.mano):mancuernas(brazos.mano);
      return {...delante,rodilla,cadera,hombro,...brazos,equipo,...cabeza(m,hombro,5),lejos};
    }};
}

/** Bisagra de cadera (peso muerto rumano, buenos días, bisagra sin carga). La carga baja vertical sobre la mitad del pie. */
export function rumano({ carga = 'barra', baja = 70, smith = false, pared = false } = {}) {
  return {
    fases: RITMOS.bajaSube,
    pose(s, m) {
      const base = pie(m, { x: 0, y: m.tobillo }), mitad = pasoMitad(base), L = largoBrazo(m);
      // La cadera va atrás con las rodillas apenas dobladas (unos 30°) y las canillas casi verticales: el centro de masa
      // queda sobre la mitad del pie. Antes el muslo terminaba casi horizontal, como una sentadilla.
      const cuerpoEn = t => {
        const tronco = mix(5, baja, t), rodilla = D(base.tobillo, m.pierna, mix(2, 4, t));
        const con = phi => { const cadera = D(rodilla, m.muslo, -phi); return { cadera, hombro: D(cadera, m.tronco, tronco) }; };
        return { tronco, rodilla, ...con(raiz(phi => { const c = con(phi); return c.cadera.x * 0.55 + c.hombro.x * 0.45 - mitad; }, -10, 60)) };
      };
      const { tronco, rodilla, cadera, hombro } = cuerpoEn(s);
      let brazos;
      if (carga === 'palancas') brazos = brazoEnPalancas(m, hombro, mitad + 0.05);
      else if (carga === 'manos') brazos = brazoIK(m, hombro, enTronco(cadera, hombro, 0.05, 0.13), enDireccionTronco(cadera, hombro, 0, -1)); // el codo va siempre por detrás de la espalda
      else {
        // La carga baja vertical, pegada a las piernas y sobre la mitad del pie: los hombros quedan delante de ella. En la
        // polea la cuerda pasa entre las piernas, así que al bajar las manos van hacia atrás.
        const x = carga === 'polea' ? mix(mitad + 0.06, -0.12, s) : mitad + 0.05;
        const dx = Math.max(-L * 0.93, Math.min(L * 0.93, x - hombro.x)), mano = { x: hombro.x + dx, y: hombro.y - Math.sqrt(Math.max(0, (L * 0.98) ** 2 - dx * dx)) };
        brazos = { codo: mixP(hombro, mano, m.brazo / L), mano };
      }
      const equipo = carga === 'barra' ? barraCon(brazos.mano) : carga === 'mancuernas' ? mancuernas(brazos.mano) : carga === 'polea' ? [{ tipo: 'poste', x: -1.1, y2: 1.6, capa: 'fondo' }, ...cable({ x: -1.05, y: 0.2 }, brazos.mano)] : carga === 'palancas' ? palancas(brazos.mano) : [];
      if (smith) equipo.unshift({ tipo: 'rieles', x: brazos.mano.x, capa: 'fondo' });
      // Bisagra hacia la pared: el glúteo la toca justo al final del recorrido (la pared se dibuja de x a x + 0,08).
      if (pared) equipo.unshift({ tipo: 'pared', x: cuerpoEn(1).cadera.x - GLUTEO_ATRAS - 0.08, capa: 'fondo', pared: true });
      return { ...base, rodilla, cadera, hombro, ...brazos, equipo, ...cabeza(m, hombro, tronco * 0.85) };
    },
  };
}

/** Peso muerto desde el suelo: la barra sube pegada a las piernas sobre la mitad del pie. En la máquina de palancas las
 *  manillas parten más altas, en el tope, y siguen el arco del brazo. */
export function pesoMuerto({ smith = false, conPalancas = false } = {}) {
  return {
    fases: RITMOS.levanta,
    pose(s, m) {
      // Abajo, la cadera queda más alta que las rodillas y los hombros un poco delante de la barra (antes la cadera bajaba
      // hasta la altura de las rodillas, como en una sentadilla).
      const base = pie(m, { x: 0, y: m.tobillo }), mitad = pasoMitad(base), rodilla = D(base.tobillo, m.pierna, mix(2, 9, s));
      const L = largoBrazo(m) * 0.98, arriba = m.tobillo + m.pierna + m.muslo + m.tronco - L * 1.01;
      const manoY = mix(arriba, conPalancas ? 0.33 : 0.225, s), barraX = conPalancas ? manillaPalancas(manoY, mitad + 0.045).x : mitad + 0.045, adelante = 0.075 * Math.sin(Math.min(1, s) * Math.PI / 2) - 0.02 * (1 - s);
      const objetivo = { x: barraX + adelante, y: manoY + Math.sqrt(L * L - adelante * adelante) };
      const cadera = ik(rodilla, objetivo, m.muslo, m.tronco, { x: -1, y: 0.2 }), hombro = D(cadera, m.tronco, angulo(cadera, objetivo));
      const mano = { x: barraX, y: hombro.y - Math.sqrt(Math.max(0, L * L - (hombro.x - barraX) ** 2)) };
      const brazos = { codo: mixP(hombro, mano, m.brazo / largoBrazo(m)), mano }, equipo = conPalancas ? palancas(brazos.mano) : barraCon(brazos.mano);
      if (smith) equipo.unshift({ tipo: 'rieles', x: brazos.mano.x, capa: 'fondo' });
      return { ...base, rodilla, cadera, hombro, ...brazos, equipo, ...cabeza(m, hombro, angulo(cadera, hombro) * 0.8) };
    },
  };
}

/** Buenos días: barra en la espalda, rodillas apenas dobladas; el tronco baja y la barra sigue sobre la mitad del pie. */
export function buenosDias() {
  return {
    fases: RITMOS.bajaSube,
    pose(s, m) {
      const base = pie(m, { x: 0, y: m.tobillo }), mitad = pasoMitad(base), rodilla = D(base.tobillo, m.pierna, mix(2, 8, s)), tau = mix(8, 68, s);
      const con = phi => { const cadera = D(rodilla, m.muslo, -phi), hombro = D(cadera, m.tronco, tau); return { cadera, hombro, barra: enTronco(cadera, hombro, m.tronco + 0.03, -0.04) }; };
      // El equilibrio va por el centro de masa: la cadera va atrás con las piernas casi rectas.
      const { cadera, hombro, barra } = con(raiz(phi => { const c = con(phi); return c.cadera.x * 0.55 + c.hombro.x * 0.45 - mitad; }, -10, 60));
      return { ...base, rodilla, cadera, hombro, ...brazoIK(m, hombro, mas(barra, 0.01, 0), enDireccionTronco(cadera, hombro, -1, -0.2), 0.6, 0.85), equipo: barraCon(barra, 0.225, 'medio'), ...cabeza(m, hombro, tau * 0.8) }; // los codos hacia la cadera, sigan al tronco al inclinarse
    },
  };
}

/** Swing con kettlebell: bisagra explosiva; los brazos van de entre las piernas a la altura del pecho. */
export function swing() {
  return {
    fases: RITMOS.balanceo,
    pose(s, m) {
      const base = pie(m, { x: 0, y: m.tobillo }), mitad = pasoMitad(base), rodilla = D(base.tobillo, m.pierna, mix(3, 14, s)), tau = mix(0, 58, s);
      const con = phi => { const cadera = D(rodilla, m.muslo, -phi), hombro = D(cadera, m.tronco, tau); return { cadera, hombro }; };
      const { cadera, hombro } = con(raiz(phi => { const c = con(phi); return c.cadera.x * 0.6 + c.hombro.x * 0.4 - mitad; }, -10, 90));
      const brazos = brazoFK(m, hombro, mix(92, 204, s), mix(92, 204, s));
      return { ...base, rodilla, cadera, hombro, ...brazos, equipo: [{ tipo: 'kettlebell', centro: D(brazos.mano, 0.13, mix(92, 204, s)), capa: 'frente' }], ...cabeza(m, hombro, tau * 0.7) };
    },
  };
}

/**
 * Hip thrust y puente de glúteo: los hombros apoyados (en el banco o en el suelo); la cadera sube hasta alinear
 * hombros, cadera y rodillas. carga: 'barra', 'maquina' o 'ninguna'.
 */
export function hipThrust({ suelo = false, carga = 'barra', smith = false, marcha = false } = {}) {
  return {
    fases: marcha ? RITMOS.unaYOtra : RITMOS.sube,
    pose(s, m) {
      const hombro = suelo ? { x: -0.7, y: 0.12 } : { x: -0.72, y: 0.44 };
      const th = marcha ? (suelo ? 26 : 2) : mix(suelo ? 4 : -30, suelo ? 26 : 2, s);
      // En el Smith la barra sube vertical: la cadera sube derecho y la espalda se corre un poco sobre el banco.
      if (smith) hombro.x += m.tronco * (Math.cos(R(2)) - Math.cos(R(th)));
      const cadera = { x: hombro.x + m.tronco * Math.cos(R(th)), y: hombro.y + m.tronco * Math.sin(R(th)) };
      const base = pie(m, { x: suelo ? 0.02 : 0.04, y: m.tobillo }), rodilla = piernaIK(m, cadera, base.tobillo, { x: 0.2, y: 1 });
      const barra = smith ? mas(cadera, 0.02, 0.15) : enTronco(cadera, hombro, -0.02, 0.15);
      const brazos = suelo ? brazoFK(m, hombro, 97, 97) : brazoIK(m, hombro, mas(barra, -0.04, 0.02), { x: 0, y: -1 });
      const equipo = [];
      if (!suelo) equipo.push(banco({ x: -1.15, y: 0.4 }, { x: -0.6, y: 0.4 }));
      if (carga === 'barra' || smith) equipo.push(...barraCon(barra));
      if (carga === 'maquina') equipo.push({ tipo: 'rodillo', centro: barra, r: 0.06, capa: 'frente' });
      if (smith) equipo.unshift({ tipo: 'rieles', x: barra.x, capa: 'fondo' });
      const p = { ...base, rodilla, cadera, hombro, ...brazos, equipo, ...(suelo ? cabezaApoyada(m, hombro) : cabeza(m, hombro, angulo(cadera, hombro) + 12)) };
      if (marcha) { // una rodilla sube hacia el pecho mientras la otra sostiene, y después la otra
        const quieta = { rodilla, ...base };
        const sube = k => {
          const baja = (angulo(rodilla, base.tobillo) + 360) % 360; // la pierna se dobla hacia adelante: el pie nunca pasa por arriba
          const rod = D(cadera, m.muslo, mix(angulo(cadera, rodilla), 4, k)), tob = D(rod, m.pierna, mix(baja, 100, k)), a = pie(m, tob), b = pieDeLaPierna(m, rod, tob, -20), u = Math.min(1, k * 3);
          return { rodilla: rod, tobillo: tob, talon: mixP(a.talon, b.talon, u), punta: mixP(a.punta, b.punta, u) };
        };
        const [cerca, lejos] = alternaDos(s);
        Object.assign(p, cerca > 0 ? sube(cerca) : quieta);
        p.lejos = lejos > 0 ? sube(lejos) : quieta;
      }
      return p;
    },
  };
}

/** Estocada, zancada y búlgara: el pie de adelante (este lado) y el de atrás (el otro lado). trasero: 'suelo' o 'banco'. */
export function estocada({ trasero = 'suelo', carga = 'ninguna', smith = false } = {}) {
  return {
    fases: RITMOS.bajaSube,
    pose(s, m) {
      const delante = pie(m, { x: 0, y: m.tobillo });
      const atras = trasero === 'banco' ? pie(m, { x: -0.78, y: 0.52 }, 196) : pieDesdePunta(m, { x: -0.72, y: 0 }, -mix(38, 52, s));
      const cadera = { x: trasero === 'banco' ? -0.22 : -0.3, y: mix(trasero === 'banco' ? 0.86 : 0.84, trasero === 'banco' ? 0.5 : 0.52, s) };
      const rodilla = piernaIK(m, cadera, delante.tobillo, { x: 1, y: 0.3 }), rodillaAtras = piernaIK(m, cadera, atras.tobillo, { x: 0.2, y: -1 });
      const hombro = D(cadera, m.tronco, smith ? 6 : trasero === 'banco' ? mix(5, 14, s) : 4); // en el Smith la barra baja vertical: el tronco no se inclina
      const brazos = carga === 'mancuernas' ? brazoFK(m, hombro, 182, 182) : carga === 'barra' ? brazoIK(m, hombro, enTronco(cadera, hombro, m.tronco + 0.04, -0.03), { x: 0, y: -1 }, 0.6, 0.85) : brazoIK(m, hombro, enTronco(cadera, hombro, 0.06, 0.1), { x: -1, y: 0 });
      const equipo = carga === 'mancuernas' ? mancuernas(brazos.mano) : carga === 'barra' ? barraCon(enTronco(cadera, hombro, m.tronco + 0.03, -0.04), 0.225, 'medio') : [];
      if (trasero === 'banco') equipo.unshift(banco({ x: -1.25, y: 0.45 }, { x: -0.7, y: 0.45 }));
      if (smith) equipo.unshift({ tipo: 'rieles', x: hombro.x - 0.04, capa: 'fondo' });
      return { ...delante, rodilla, cadera, hombro, ...brazos, equipo, ...cabeza(m, hombro, 3), lejos: { ...atras, rodilla: rodillaAtras } };
    },
  };
}

/** Subida al cajón: un pie arriba, se sube con esa pierna y la otra acompaña. */
export function stepUp({ carga = 'ninguna' } = {}) {
  return {
    fases: RITMOS.sube,
    pose(s, m) {
      const alto = 0.4, arriba = pie(m, { x: 0.16, y: alto + m.tobillo });
      const cadera = { x: mix(-0.12, 0.12, s), y: mix(0.78, alto + 0.9, s) };
      const rodilla = piernaIK(m, cadera, arriba.tobillo, { x: 1, y: 0.3 });
      let tobAtras = mixP({ x: -0.28, y: m.tobillo }, mas(cadera, -0.05, -0.62), Math.max(0, (s - 0.35) / 0.65));
      let rodAtras = piernaIK(m, cadera, tobAtras, { x: 1, y: 0.1 });
      let atras = s < 0.35 ? pie(m, tobAtras) : pieDeLaPierna(m, rodAtras, tobAtras, 15);
      const bajo = Math.min(atras.talon.y, atras.punta.y);
      if (bajo < 0) { // al despegar, el pie no puede atravesar el suelo: se levanta un poco antes
        tobAtras = mas(tobAtras, 0, -bajo); rodAtras = piernaIK(m, cadera, tobAtras, { x: 1, y: 0.1 }); atras = pieDeLaPierna(m, rodAtras, tobAtras, 15);
      }
      const hombro = D(cadera, m.tronco, mix(14, 4, s));
      const brazos = carga === 'mancuernas' ? brazoFK(m, hombro, 182, 182) : brazoFK(m, hombro, 172, 160);
      const equipo = [{ tipo: 'cajon', x1: -0.08, x2: 0.5, alto, capa: 'fondo' }, ...(carga === 'mancuernas' ? mancuernas(brazos.mano) : [])];
      return { ...arriba, rodilla, cadera, hombro, ...brazos, equipo, ...cabeza(m, hombro, 4), lejos: { ...atras, rodilla: rodAtras } };
    },
  };
}

// ── Empujes ───────────────────────────────────────────────────────────────────────────────────────────────────
/** Press en banco (plano o inclinado), con barra o mancuernas: la barra baja al pecho y sube sobre los hombros. */
export function pressBanco({ carga = 'barra', inclinacion = 0, smith = false, cerrado = false } = {}) {
  return {
    fases: RITMOS.empuja,
    pose(s, m) {
      const { cadera, hombro } = bocaArriba(m, { x: 0, y: 0.55 }, inclinacion);
      const base = pie(m, { x: 0.42, y: m.tobillo }), rodilla = piernaIK(m, cadera, base.tobillo, { x: 0.3, y: 1 });
      const pecho = enTronco(cadera, hombro, m.tronco * (inclinacion ? 0.86 : cerrado ? 0.66 : 0.74), 0.15), abajo = mas(pecho, 0, 0.05);
      // Los codos se abren hacia el costado y bajan junto al banco: el antebrazo queda vertical bajo la carga. Con agarre
      // cerrado van pegados al cuerpo. En el Smith la barra baja derecho por los rieles, sin correrse hacia el lado.
      const separa = cerrado ? MEDIO_HOMBRO : carga === 'barra' ? 0.4 : mix(0.25, 0.42, s);
      const xArriba = smith ? abajo.x : hombro.x + (inclinacion ? 0.03 : 0.07), arriba = { x: xArriba, y: hombro.y + alcance(m, xArriba - hombro.x, carga === 'barra' ? separa : 0.25) };
      const brazos = brazoAbierto(m, hombro, mixP(arriba, abajo, s), separa, cerrado ? { x: 0.8, y: -1, z: 0.25 } : { x: 0.25, y: -1, z: 0.6 }), mano = brazos.mano;
      const equipo = [banco({ x: -1.05, y: 0.45 }, { x: 0.14, y: 0.45 })];
      if (inclinacion) equipo.push(banco(enTronco(cadera, hombro, 0, -0.1), enTronco(cadera, hombro, m.tronco + 0.2, -0.1), { patas: false }));
      equipo.push(...(carga === 'barra' ? barraCon(mano) : mancuernas(mano)));
      if (smith) equipo.unshift({ tipo: 'rieles', x: mano.x, capa: 'fondo' });
      return { ...base, rodilla, cadera, hombro, ...brazos, equipo, ...cabeza(m, hombro, angulo(cadera, hombro) + 8) };
    },
  };
}

/** Press de pecho sentado en máquina (plano o inclinado): las manijas avanzan desde el pecho. */
// Trayectoria lateral de referencia. La manilla gira alrededor de un eje fijo.
// El centro se calcula a partir de los dos extremos y la normal de la cuerda.
function arcoManilla(inicio, fin, s, radioNormal) {
  const medio=mixP(inicio,fin,0.5), largo=distancia(inicio,fin);
  const eje=mas(medio,-(fin.y-inicio.y)*radioNormal/largo,(fin.x-inicio.x)*radioNormal/largo);
  const giro=2*Math.atan2(largo/2,radioNormal), a=s*giro;
  const x=inicio.x-eje.x, y=inicio.y-eje.y;
  const mano=mas(eje,x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a));
  const piezas=[
    {tipo:'poste',x:eje.x,y2:eje.y,capa:'fondo'},
    {tipo:'capsula',a:eje,b:mano,ancho:0.035,color:'estructura',capa:'fondo'},
    {tipo:'rodillo',centro:eje,r:0.04,capa:'fondo'},
    {tipo:'mango',centro:mano,capa:'frente'}
  ];
  return {mano,piezas};
}

export function pressMaquina({inclinado=false, anguloSalida=inclinado?22:0, ancho=false}={}) {
  return {
    fases:[F('Empuja',1,0,1),F('Pausa',0.35,1,1),F('Vuelve',2,1,0),F('Inicio',0.55,0,0)],
    pose(s,m){
      const tau=anguloSalida>45?-16:-8;
      const cuerpo=sentado(m,{tronco:tau}), {cadera,hombro}=cuerpo;
      const L=largoBrazo(m), dir=R(anguloSalida);
      const altura=anguloSalida<0?-0.23:anguloSalida>0?-0.04:-0.15;
      const inicio=mas(hombro,L*(ancho?0.15:0.24),L*altura);
      // Termina con los brazos casi estirados (unos 155° de codo), en la dirección en que empuja la máquina.
      const separa=ancho?0.36:MEDIO_HOMBRO, k=0.97*L, z=(separa-MEDIO_HOMBRO)*escalaDe(m), h=L*altura;
      const largo=-h*Math.sin(dir)+Math.sqrt(k*k-z*z-(h*Math.cos(dir))**2);
      const fin=mas(hombro,largo*Math.cos(dir),largo*Math.sin(dir)+h);
      const {mano,piezas}=arcoManilla(inicio,fin,s,L*1.4);
      return armar(m,{...cuerpo,...(ancho?brazoAbierto(m,hombro,mano,separa,{x:-0.3,y:-1,z:1}):brazoLado(m,hombro,mano,-1)),
        equipo:[...asiento(cadera,tau,m),...piezas]},0);
    }
  };
}

// El remo comienza delante del cuerpo. En el jalón las manos parten sobre los hombros.
function tironPalanca({remo=false,ancho=false}={}) {
  return {fases:RITMOS.tira,pose(s,m){
    const cuerpo=sentado(m,{tronco:remo?4:-6,muslo:88});
    const {cadera,hombro,rodilla}=cuerpo,L=largoBrazo(m);
    const inicio=mas(hombro,L*(remo?0.76:0.22),L*(remo?0.59:ancho?0.80:0.87));
    const fin=mas(hombro,L*(remo?0.20:0.31),L*(remo?-0.26:-0.10));
    const {mano,piezas}=arcoManilla(inicio,fin,s,L*1.35);
    return armar(m,{...cuerpo,...(remo?brazoLado(m,hombro,mano,-1):brazoAbierto(m,hombro,mano,ancho?0.4:0.32,{x:0.35,y:-1,z:0.7})),
      equipo:[...asiento(cadera,0,m),{tipo:'rodillo',centro:mas(rodilla,-0.06,0.1),capa:'frente'},...piezas]},0);
  }};
}

/** Flexiones de brazos (en el suelo, con las manos en un banco o con las rodillas apoyadas): el cuerpo baja recto. */
export function flexion({ manos = 0, rodillas = false } = {}) {
  return {
    fases: RITMOS.bajaSube,
    pose(s, m) {
      const L = largoBrazo(m), mano = { x: 0, y: manos + 0.03 };
      let apoyo, largo, piernas;
      if (rodillas) { apoyo = { x: -0.86, y: 0.06 }; largo = m.muslo + m.tronco; }
      else { const p = pieDesdePunta(m, { x: -1.25, y: 0 }, -70); apoyo = p.tobillo; largo = m.pierna + m.muslo + m.tronco; piernas = p; }
      const arriba = Math.asin(Math.min(1, (mano.y + L * 0.96 - apoyo.y) / largo)), abajo = Math.asin(Math.max(0.02, (mano.y + 0.2 - apoyo.y) / largo));
      const th = mix(arriba, abajo, s), dir = { x: Math.cos(th), y: Math.sin(th) };
      const punto = d => ({ x: apoyo.x + dir.x * d, y: apoyo.y + dir.y * d });
      const hombro = punto(largo);
      // Las manos quedan bajo los hombros cuando los brazos están estirados.
      const manoX = apoyo.x + Math.cos(arriba) * largo;
      const brazos = brazoIK(m, hombro, { x: manoX, y: mano.y }, { x: -1, y: 0.5 });
      let p;
      if (rodillas) {
        const rodilla = apoyo, cadera = punto(m.muslo), tobillo = { x: rodilla.x - m.pierna * 0.95, y: 0.1 };
        p = { ...pieDeLaPierna(m, rodilla, tobillo, -10), rodilla, cadera };
      } else p = { ...piernas, rodilla: punto(m.pierna), cadera: punto(m.pierna + m.muslo) };
      const equipo = manos ? [banco({ x: manoX - 0.2, y: manos }, { x: manoX + 0.35, y: manos })] : [];
      return { ...p, hombro, ...brazos, equipo, ...cabeza(m, hombro, 90 - (th * 180) / Math.PI) };
    },
  };
}

/** Fondos en paralelas: el cuerpo baja entre las barras hasta que el brazo queda horizontal. */
export function fondos({ inclinacion = 18, asistido = false, banda = false, lastre = false } = {}) {
  return {
    fases: RITMOS.bajaSube,
    pose(s, m) {
      const mano = { x: 0, y: 1.15 }, L = largoBrazo(m);
      const hombro = mixP({ x: -0.03, y: mano.y + L * 0.96 }, { x: 0.05, y: mano.y + 0.24 }, s);
      const cadera = D(hombro, m.tronco, 180 + inclinacion), rodilla = D(cadera, m.muslo, 165), tobillo = D(rodilla, m.pierna, asistido ? 264 : 255);
      const equipo = [{ tipo: 'paralela', centro: mas(mano, 0, -0.02), capa: 'frente' }];
      if (asistido) equipo.push(banco(mas(rodilla, 0.09, -0.05), mas(rodilla, -0.34, -0.09), { patas: false }), { tipo: 'poste', x: rodilla.x - 0.16, y2: rodilla.y - 0.1, capa: 'fondo' }); // de rodillas sobre la almohadilla, como en las dominadas asistidas
      if (banda) equipo.push({ tipo: 'banda', puntos: [mano, mas(rodilla, 0.05, -0.04), mas(rodilla, -0.05, -0.06), mas(mano, 0.06, 0)], capa: 'medio' });
      if (lastre) equipo.push({ tipo: 'disco', centro: mas(cadera, 0.03, -0.3), r: 0.13, capa: 'frente' });
      return { ...pieDeLaPierna(m, rodilla, tobillo, 30), rodilla, cadera, hombro, ...brazoIK(m, hombro, mano, { x: -1, y: 0.1 }), equipo, ...cabeza(m, hombro, inclinacion * 0.6) };
    },
  };
}

/** Fondos en banco: las manos atrás en el banco, las piernas estiradas; la cadera baja junto al banco. */
export function fondoBanco() {
  return {
    fases: RITMOS.bajaSube,
    pose(s, m) {
      const mano = { x: -0.2, y: 0.47 }, L = largoBrazo(m);
      const hombro = mixP({ x: -0.16, y: mano.y + L * 0.95 }, { x: -0.12, y: mano.y + 0.3 }, s);
      // Los talones quedan donde llegan las piernas casi estiradas con la cadera arriba, y no se mueven.
      const caderaArriba = D({ x: -0.16, y: mano.y + L * 0.95 }, m.tronco, 184), alcance = (m.muslo + m.pierna) * 0.97;
      const talonX = caderaArriba.x + Math.sqrt(Math.max(0, alcance ** 2 - (caderaArriba.y - 0.09) ** 2));
      const cadera = D(hombro, m.tronco, 184), p = pieDesdeTalon(m, { x: talonX, y: 0 }, 68), rodilla = piernaIK(m, cadera, p.tobillo, { x: 0, y: 1 });
      return { ...p, rodilla, cadera, hombro, ...brazoIK(m, hombro, mano, { x: -1, y: 0 }), equipo: [banco({ x: -0.75, y: 0.45 }, { x: -0.15, y: 0.45 })], ...cabeza(m, hombro, 6) };
    },
  };
}

/** Press de hombros de pie o sentado: la carga sube desde la altura del mentón hasta quedar sobre la cabeza. */
export function pressVertical({ sentado: enAsiento = false, carga = 'barra', smith = false } = {}) {
  return {
    fases: RITMOS.empuja,
    pose(s, m) {
      const cuerpo = enAsiento ? sentado(m, { tronco: -3 }) : dePie(m, { pierna: 2, tronco: -2 });
      const { cadera, hombro } = cuerpo, conBarra = carga === 'barra';
      // Los codos van abiertos hacia el costado y bajo las manos: el antebrazo queda vertical en todo el recorrido (antes el
      // codo se iba entero hacia adelante y con mancuernas terminaba más alto que la mano).
      let separa = conBarra ? 0.3 : carga === 'maquina' ? 0.36 : mix(0.24, 0.42, s), codo = { x: conBarra ? 0.45 : 0.2, y: -1, z: 0.6 };
      const sobre = (x, sep) => ({ x: hombro.x + x, y: hombro.y + alcance(m, x, sep, 0.97) });
      let mano, piezas = null;
      if (conBarra) {
        // La barra pasa por delante de la cara y recién sobre la frente vuelve a quedar encima de los hombros. En el Smith
        // sube y baja siempre vertical, por delante de la cara (ExRx, Smith Shoulder Press).
        const delante = 0.155, final = sobre(smith ? delante : 0.02, separa), y = mix(final.y, hombro.y + 0.05, s), libre = hombro.y + 0.33;
        const u = Math.min(1, Math.max(0, (y - libre) / Math.max(1e-6, final.y - libre)));
        mano = { x: hombro.x + (smith ? delante : mix(delante, 0.02, u * u * (3 - 2 * u))), y };
      } else if (carga === 'maquina') {
        const abajo = mas(hombro, 0.08, 0.05), arriba = sobre(0.06, separa);
        ({ mano, piezas } = arcoManilla(abajo, arriba, 1 - Math.min(1, s), largoBrazo(m) * 1.2));
      } else if (carga === 'arnold') {
        // Press Arnold: abajo las mancuernas quedan frente a los hombros con los codos adelante y hacia el suelo; al subir, los
        // codos se abren al costado y desde ahí se empuja como un press normal.
        const medio = mas(hombro, 0.05, 0.08), frente = mas(hombro, 0.2, 0.05), u = Math.min(1, Math.max(0, (s - 0.5) / 0.5)), k = Math.min(1, s / 0.5);
        mano = s <= 0.5 ? mixP(sobre(0, 0.24), medio, k) : mixP(medio, frente, u);
        separa = s <= 0.5 ? mix(0.24, 0.4, k) : mix(0.4, 0.15, u);
        codo = { x: mix(0.2, 0.8, u), y: -1, z: mix(0.6, 0, u) };
      } else mano = mixP(sobre(0, 0.24), mas(hombro, 0.04, 0.05), s);
      const brazos = brazoAbierto(m, hombro, mano, separa, codo);
      const equipo = piezas || (conBarra ? barraCon(brazos.mano) : mancuernas(brazos.mano));
      if (enAsiento) equipo.unshift(...asiento(cadera, -3, m), banco(enTronco(cadera, hombro, 0, -0.12), enTronco(cadera, hombro, m.tronco + 0.05, -0.12), { patas: false }));
      if (smith) equipo.unshift({ tipo: 'rieles', x: mano.x, capa: 'fondo' });
      return armar(m, { ...cuerpo, ...brazos, equipo }, conBarra ? -8 * Math.min(1, s * 2) : 0);
    },
  };
}

// ── Tirones ───────────────────────────────────────────────────────────────────────────────────────────────────
/** Jalón al pecho sentado: la barra baja desde arriba hasta la parte alta del pecho. */
export function jalon({ escapular = false, agarre = 'ancho' } = {}) {
  return {
    fases: RITMOS.tira,
    pose(s, m) {
      if (escapular) { // los codos no se doblan: bajan los hombros, y la barra con ellos, unos centímetros
        const cuerpo = sentado(m, { tronco: -6, muslo: 88 }), L = largoBrazo(m), dx = 0.13, dy = Math.sqrt((L * 0.995) ** 2 - dx * dx);
        const alto = mas(cuerpo.hombro, dx, dy + 0.04), hombro = mas(cuerpo.hombro, 0, mix(0.04, -0.03, s)), mano = mas(hombro, dx, dy); // el brazo entero baja con el hombro
        return armar(m, { ...cuerpo, ...cabeza(m, cuerpo.hombro, 0), hombro, ...brazoLado(m, hombro, mano, -1), equipo: [...asiento(cuerpo.cadera, 0, m), { tipo: 'rodillo', centro: mas(cuerpo.rodilla, -0.06, 0.1), capa: 'frente' }, ...cable({ x: alto.x + 0.04, y: 2.35 }, mano), { tipo: 'barra', centro: mano, r: 0.02, capa: 'frente' }] }, 0);
      }
      const cerrado = agarre !== 'ancho';
      const tau = mix(-6, cerrado ? -12 : -18, s), cuerpo = sentado(m, { tronco: tau, muslo: 88 }), { cadera, hombro } = cuerpo, L = largoBrazo(m);
      const separa = cerrado ? MEDIO_HOMBRO : 0.38, bajo = agarre === 'neutro' ? 0.21 : 0.17;
      const mano = mas(mixP(mas(hombro, 0.13, alcance(m, 0.13, separa, 0.98)), mas(hombro, bajo, -0.05), s), 0.06 * Math.sin(Math.PI * Math.min(1, s)), 0); // pasa por delante de la cara, sin tocarla // la barra baja hasta la parte alta del pecho (ExRx)
      const polea = { x: cadera.x + 0.17 - m.tronco * Math.sin(R(6)), y: 2.35 };
      // El codo baja hasta quedar junto a las costillas, siempre del mismo lado (antes saltaba de atrás hacia adelante). Con
      // agarre ancho los codos van hacia el costado: de perfil el brazo se ve más corto.
      return armar(m, { ...cuerpo, ...(cerrado ? brazoLado(m, hombro, mano, -1) : brazoAbierto(m, hombro, mano, separa, { x: 0.3, y: -1, z: 0.6 })), equipo: [...asiento(cadera, 0, m), { tipo: 'rodillo', centro: mas(cuerpo.rodilla, -0.06, 0.1), capa: 'frente' }, ...cable(polea, mano), { tipo: 'barra', centro: mano, r: 0.02, capa: 'frente' }] }, 10 * s);
    },
  };
}

/** Pullover en polea: de pie frente a la polea alta, los brazos casi rectos bajan desde la altura de la cabeza a los muslos. */
export function pulloverPolea() {
  return {
    fases: RITMOS.tira,
    pose(s, m) {
      const base = dePie(m, { pierna: 4, muslo: -6, tronco: 20 }), a = mix(62, 172, s), brazos = brazoFK(m, base.hombro, a + 8, a - 8);
      return armar(m, { ...base, ...brazos, equipo: [{ tipo: 'poste', x: 1.2, y2: 2.2, capa: 'fondo' }, ...cable({ x: 1.12, y: 2.1 }, brazos.mano)] }, 14);
    },
  };
}

/** Pullover en máquina: sentado con la espalda apoyada, la barra baja en arco desde sobre la cabeza hasta el abdomen. */
export function pulloverMaquina() {
  return {
    fases: RITMOS.tira,
    pose(s, m) {
      const cuerpo = sentado(m, { tronco: -6 }), { cadera, hombro } = cuerpo, a = mix(6, 132, s), brazos = brazoFK(m, hombro, a - 8, a + 14);
      // La palanca gira en el hombro y se ve por delante del brazo, con la barra en la mano; termina frente al abdomen.
      const eje = mas(hombro, -0.02, 0), codo = brazos.codo;
      return armar(m, { ...cuerpo, ...brazos, equipo: [...asiento(cadera, -6, m), { tipo: 'poste', x: hombro.x - 0.3, y2: hombro.y, capa: 'fondo' }, { tipo: 'capsula', a: { x: hombro.x - 0.3, y: hombro.y }, b: eje, ancho: 0.045, color: 'estructura', capa: 'fondo' },
        { tipo: 'capsula', a: eje, b: D(eje, distancia(hombro, brazos.mano) + 0.02, angulo(hombro, brazos.mano)), ancho: 0.03, color: 'estructura', capa: 'fondo' }, { tipo: 'rodillo', centro: mas(codo, 0.05 * Math.sin(R(a + 90)), 0.05 * Math.cos(R(a + 90))), r: 0.045, capa: 'frente' }, { tipo: 'mango', centro: eje, r: 0.03, capa: 'frente' }, { tipo: 'mango', centro: brazos.mano, r: 0.03, capa: 'frente' }] }, 0);
    },
  };
}

/** Fondos sentado en máquina: las manillas bajan junto a la cadera hasta casi estirar los codos. */
export function fondosMaquina() {
  return {
    fases: RITMOS.extiende,
    pose(s, m) {
      const cuerpo = sentado(m, { tronco: -4 }), { cadera, hombro } = cuerpo, L = largoBrazo(m);
      // La manilla gira sobre un eje fijo detrás del asiento, así que baja en arco junto a la cadera.
      const inicio = mas(hombro, 0.1, -0.27), eje = mas(cadera, -0.36, 0.02), mano = enPalanca(eje, distancia(eje, inicio), mix(inicio.y, hombro.y - L * 0.9, s), 1);
      const piezas = [{ tipo: 'poste', x: eje.x, y2: eje.y, capa: 'fondo' }, { tipo: 'capsula', a: eje, b: mano, ancho: 0.04, color: 'estructura', capa: 'medio' }, { tipo: 'mango', centro: eje, r: 0.04, capa: 'medio' }, { tipo: 'mango', centro: mano, capa: 'frente' }];
      return armar(m, { ...cuerpo, ...brazoIK(m, hombro, mano, { x: -1, y: 0.2 }), equipo: [...asiento(cadera, -4, m), ...piezas] }, 0);
    },
  };
}

/** Hip thrust de pie en máquina: la almohadilla va delante de la cadera, que parte atrás y avanza hasta quedar derecho. */
export function hipThrustDePie() {
  const cuerpoEn = (s, m) => dePie(m, { pierna: mix(6, 1, s), muslo: mix(32, 0, s), tronco: mix(52, 0, s) });
  const almohadillaEn = c => enTronco(c.cadera, c.hombro, 0.0, 0.125); // apoyada en la cadera, sin separarse
  return {
    fases: RITMOS.extiende,
    pose(s, m) {
      const cuerpo = cuerpoEn(s, m), { cadera, hombro } = cuerpo, almohadilla = almohadillaEn(cuerpo);
      // La palanca sale de un eje bajo, adelante, y lleva la almohadilla; las manillas van sobre la misma palanca.
      const a = almohadillaEn(cuerpoEn(0, m)), b = almohadillaEn(cuerpoEn(1, m)), eje = { x: (a.x + b.x) / 2 + 0.42, y: 0.3 };
      const mano = mas(almohadilla, 0.2, 0.16);
      return armar(m, { ...cuerpo, ...brazoIK(m, hombro, mano, { x: -1, y: -0.3 }), equipo: [
        { tipo: 'poste', x: eje.x, y2: eje.y, capa: 'fondo' }, { tipo: 'capsula', a: eje, b: almohadilla, ancho: 0.05, color: 'estructura', capa: 'fondo' }, { tipo: 'capsula', a: almohadilla, b: mano, ancho: 0.03, color: 'estructura', capa: 'fondo' },
        { tipo: 'mango', centro: eje, r: 0.04, capa: 'fondo' }, { tipo: 'mango', centro: mano, capa: 'frente' }, { tipo: 'rodillo', centro: almohadilla, r: 0.05, capa: 'frente' }] }, 0);
    },
  };
}

/** Dominadas: colgado de la barra, el cuerpo sube hasta que el mentón pasa la barra. */
export function dominada({ asistida = false, banda = false, lastre = false, escapular = false, agarre = 'prono' } = {}) {
  return {
    fases: RITMOS.tira,
    pose(s, m) {
      const barra = { x: 0, y: 2.3 }, mano = mas(barra, 0, -0.02), separa = agarre === 'prono' && !escapular ? 0.32 : MEDIO_HOMBRO;
      const abajo = { x: -0.04, y: mano.y - alcance(m, 0.04, separa, 0.995) };
      // Arriba el mentón pasa la barra, que queda por delante del cuello (antes la barra cruzaba la cabeza). En las
      // escapulares los brazos siguen estirados: el hombro queda donde está y lo que sube es el tronco con la cabeza.
      const hombro = escapular ? abajo : mixP(abajo, { x: -0.18, y: mano.y - 0.08 }, s), base = escapular ? mas(hombro, 0, mix(-0.035, 0.035, s)) : hombro;
      // En la máquina asistida se va de rodillas sobre la almohadilla, que empuja hacia arriba: las piernas dobladas.
      const cadera = D(base, m.tronco, 172), rodilla = D(cadera, m.muslo, asistida ? 172 : 176), tobillo = D(rodilla, m.pierna, asistida ? 262 : 210);
      const equipo = [{ tipo: 'barraFija', centro: barra, capa: 'frente' }];
      if (asistida) equipo.push(banco(mas(rodilla, 0.09, -0.05), mas(rodilla, -0.34, -0.09), { patas: false }), { tipo: 'poste', x: rodilla.x - 0.14, y2: rodilla.y - 0.1, capa: 'fondo' });
      if (banda) equipo.push({ tipo: 'banda', puntos: [mano, mas(rodilla, 0.06, -0.03), mas(rodilla, -0.05, -0.06), mas(mano, 0.05, 0)], capa: 'medio' });
      if (lastre) equipo.push({ tipo: 'disco', centro: mas(cadera, 0.04, -0.32), r: 0.13, capa: 'frente' });
      const brazos = agarre === 'prono' && !escapular ? brazoAbierto(m, hombro, mano, separa, { x: 0.35, y: -1, z: 0.6 }) : brazoIK(m, hombro, mano, { x: 0.6, y: -1 });
      return { ...pieDeLaPierna(m, rodilla, tobillo, 35), rodilla, cadera, hombro, ...brazos, equipo, ...cabeza(m, base, 4) };
    },
  };
}

/** Remo inclinado con barra o mancuernas: el tronco queda quieto y la carga sube desde los brazos estirados al abdomen. */
export function remoInclinado({ carga = 'barra', tronco = 50, rodillas = 16, smith = false, suelo = false } = {}) {
  return {
    fases: suelo ? [F('Tira',1.3,0,1), ...RITMOS.tira.slice(1)] : RITMOS.tira,
    pose(s, m) {
      const base = pie(m, { x: 0, y: m.tobillo }), mitad = pasoMitad(base), rodilla = D(base.tobillo, m.pierna, rodillas);
      const con = phi => { const cadera = D(rodilla, m.muslo, -phi); return { cadera, hombro: D(cadera, m.tronco, tronco) }; };
      // El centro de masa (cuerpo y barra) queda sobre la mitad del pie: la cadera atrás y la barra un poco adelante.
      // Pendlay (suelo): la cadera queda alta, justo donde los brazos estirados llegan a la barra apoyada en el suelo.
      const L = largoBrazo(m), altoSuelo = RADIO_DISCO + Math.sqrt((L * 0.985) ** 2 - 0.05 ** 2);
      const { cadera, hombro } = con(suelo ? raiz(phi => con(phi).hombro.y - altoSuelo, 0, 110) : raiz(phi => { const c = con(phi); return c.cadera.x * 0.5 + c.hombro.x * 0.5 - mitad; }, -10, 120));
      const t = { x: (hombro.x - cadera.x) / m.tronco, y: (hombro.y - cadera.y) / m.tronco };
      // En el Smith la barra sube vertical bajo los hombros hasta tocar el tronco; libre, va hacia el abdomen.
      const toca = smith ? enTronco(cadera, hombro, m.tronco - (t.y * 0.16) / t.x, 0.16) : enTronco(cadera, hombro, m.tronco * 0.28, 0.16);
      // Pendlay (suelo): cada repetición parte con la barra apoyada en el suelo. Landmine: la punta de la barra gira sobre
      // su anclaje en el suelo, detrás, y la mano recorre ese arco.
      const colgando = suelo ? { x: hombro.x - 0.05, y: RADIO_DISCO } : mas(hombro, 0, -L * 0.97);
      let mano = mixP(colgando, toca, s);
      const ancla = { x: -1.45, y: 0.04 };
      if (carga === 'landmine') { const r = distancia(ancla, colgando), dy = mano.y - ancla.y; mano = { x: ancla.x + Math.sqrt(Math.max(0, r * r - dy * dy)), y: mano.y }; }
      const brazos = brazoIK(m, hombro, mano, { x: -0.6, y: 1 });
      const equipo = carga === 'barra' ? barraCon(mano) : carga === 'landmine'
        ? [{ tipo: 'capsula', a: ancla, b: mas(mano, 0.12, 0.02), ancho: 0.03, color: 'metal', capa: 'fondo', landmine: true }, { tipo: 'disco', centro: mas(mano, 0.1, 0.02), r: 0.15, capa: 'fondo' }, { tipo: 'mango', centro: mano, capa: 'frente' }]
        : mancuernas(mano);
      if (smith) equipo.unshift({ tipo: 'rieles', x: mano.x, capa: 'fondo' });
      return { ...base, rodilla, cadera, hombro, ...brazos, equipo, ...cabeza(m, hombro, tronco * 0.8) };
    },
  };
}

/** Remo con mancuerna apoyado en el banco: una rodilla y una mano en el banco, la otra mano rema. */
export function remoUnBrazo() {
  return {
    fases: RITMOS.tira,
    pose(s, m) {
      const cadera = { x: -0.12, y: 0.86 }, hombro = D(cadera, m.tronco, 84);
      const p = pie(m, { x: -0.3, y: m.tobillo }), rodilla = piernaIK(m, cadera, p.tobillo, { x: 1, y: 0 });
      const rodLejos = { x: -0.02, y: 0.5 }, tobLejos = { x: -0.44, y: 0.5 };
      const manoApoyo = { x: hombro.x + 0.02, y: 0.5 }, L = largoBrazo(m);
      const mano = mixP(mas(hombro, 0.02, -L * 0.97), enTronco(cadera, hombro, 0.12, 0.12), s);
      return {
        ...p, rodilla, cadera, hombro, ...brazoIK(m, hombro, mano, { x: -0.6, y: 1 }),
        lejos: { ...pie(m, tobLejos, 180 + 10), rodilla: rodLejos, ...brazoIK(m, hombro, manoApoyo, { x: -1, y: 0 }) },
        equipo: [banco({ x: -0.6, y: 0.45 }, { x: hombro.x + 0.25, y: 0.45 }), { tipo: 'mancuerna', centro: mano, capa: 'frente' }],
        ...cabeza(m, hombro, 80),
      };
    },
  };
}

/** Remo sentado en polea o en máquina: las manos van desde adelante hasta el abdomen. */
export function remoSentado({ maquina = false, trayecto = 'medio', agarre = null } = {}) {
  return {
    fases: RITMOS.tira,
    pose(s, m) {
      const L = largoBrazo(m);
      if (maquina) {
        const cuerpo = sentado(m, { tronco: 14 }), { cadera, hombro } = cuerpo;
        // trayecto: 'medio' (hacia las costillas), 'bajo' (las manillas parten y terminan más abajo) o 'dy' (hacia abajo y atrás).
        const [dy0, dy1] = { medio: [-0.14, -0.2], bajo: [-0.3, -0.27], dy: [-0.05, -0.3] }[trayecto];
        const { mano, piezas } = arcoManilla(mas(hombro, Math.sqrt((L * 0.96) ** 2 - dy0 * dy0), dy0), mas(hombro, 0.05, dy1), s, L * 1.05);
        // El pecho va apoyado en la almohadilla todo el recorrido: el tronco no se mueve.
        const pecho = banco(enTronco(cadera, hombro, m.tronco * 0.42, 0.175), enTronco(cadera, hombro, m.tronco * 0.95, 0.175), { patas: false, capa: 'medio' });
        return armar(m, { ...cuerpo, ...brazoIK(m, hombro, mano, { x: -0.6, y: -0.8 }), equipo: [...asiento(cadera, 0, m), ...piezas, pecho] }, 8);
      }
      const ancho = agarre === 'ancho';
      const cadera = { x: 0, y: 0.38 }, tau = agarre ? mix(4, -3, s) : mix(20, -6, s), hombro = D(cadera, m.tronco, tau);
      const tobillo = { x: 0.91*(m.muslo+m.pierna), y: 0.22 }, rodilla = piernaIK(m, cadera, tobillo, { x: 0, y: 1 });
      const mano = mixP(mas(hombro, L * (ancho ? 0.82 : 0.95), -0.08), enTronco(cadera, hombro, m.tronco * (ancho ? 0.56 : 0.32), 0.16), s);
      const ancla = { x: 1.25, y: 0.36 };
      const equipo = [banco({ x: -0.45, y: 0.3 }, { x: 0.35, y: 0.3 }), { tipo: 'plataforma', a: { x: tobillo.x + m.tobillo + 0.04, y: 0.06 }, b: { x: tobillo.x + m.tobillo + 0.04, y: 0.4 }, capa: 'fondo' }];
      equipo.push(...cable(ancla, mano));
      return armar(m, { ...pie(m, tobillo, 80), rodilla, cadera, hombro, ...brazoIK(m, hombro, mano, { x: -1, y: -0.2 }, ancho ? 0.76 : 1), equipo }, tau * 0.5);
    },
  };
}

/**
 * Remo inclinado en máquina, de pie en la plataforma con el pecho en el apoyo inclinado: las manillas van en una palanca
 * con discos que gira adelante, y suben desde los brazos estirados hasta las costillas sin que el pecho se despegue.
 */
export function remoApoyado() {
  return {
    fases: RITMOS.tira,
    pose(s, m) {
      const alto = 0.1, base = pie(m, { x: 0, y: alto + m.tobillo }), rodilla = D(base.tobillo, m.pierna, 10), cadera = D(rodilla, m.muslo, -32), hombro = D(cadera, m.tronco, 46), L = largoBrazo(m);
      const inicio = mas(hombro, 0.14, -Math.sqrt((L * 0.97) ** 2 - 0.14 ** 2)), fin = enTronco(cadera, hombro, m.tronco * 0.5, 0.2);
      // El eje va adelante, a la altura del hombro y a la misma distancia del inicio y del final: la manilla sube hacia atrás.
      const medio = mixP(inicio, fin, 0.5), normal = angulo(inicio, fin) + 90, eje = D(medio, 0.7, normal), radio = distancia(eje, inicio), mano = enPalanca(eje, radio, mix(inicio.y, fin.y, s), -1);
      const apoyo = banco(enTronco(cadera, hombro, m.tronco * 0.45, 0.175), enTronco(cadera, hombro, m.tronco * 1.0, 0.175), { patas: false, capa: 'medio' });
      const equipo = [{ tipo: 'plataforma', a: { x: -0.16, y: alto - 0.025 }, b: { x: 0.3, y: alto - 0.025 }, capa: 'fondo' }, { tipo: 'capsula', a: mixP(apoyo.a, apoyo.b, 0.5), b: { x: hombro.x + 0.34, y: 0.03 }, ancho: 0.05, color: 'estructura', capa: 'fondo' },
        { tipo: 'poste', x: eje.x, y2: eje.y, capa: 'fondo' }, { tipo: 'disco', centro: mixP(mano, eje, 0.55), r: 0.15, capa: 'fondo' }, { tipo: 'capsula', a: eje, b: mano, ancho: 0.035, color: 'estructura', capa: 'fondo' }, { tipo: 'rodillo', centro: eje, r: 0.04, capa: 'fondo' }, { tipo: 'mango', centro: mano, capa: 'frente' }, apoyo];
      return { ...base, rodilla, cadera, hombro, ...brazoIK(m, hombro, mano, { x: -0.6, y: 1 }), equipo, ...cabeza(m, hombro, 34) };
    },
  };
}

/** Remo con banda, de pie: la banda va afirmada al frente a la altura del pecho y los codos van hacia atrás. */
export function remoBanda() {
  return {
    fases: RITMOS.tira,
    pose(s, m) {
      const cuerpo = dePie(m, { pierna: 5, muslo: 8, tronco: 4 }), { hombro } = cuerpo, L = largoBrazo(m), ancla = { x: hombro.x + 1.0, y: hombro.y - 0.14 };
      const mano = mixP(mas(hombro, L * 0.96, -0.1), mas(hombro, 0.08, -0.24), s);
      return armar(m, { ...cuerpo, ...brazoIK(m, hombro, mano, { x: -1, y: -0.2 }), equipo: [{ tipo: 'poste', x: ancla.x + 0.03, y2: 1.9, capa: 'fondo' }, { tipo: 'banda', puntos: [mano, ancla], capa: 'fondo' }] }, 2);
    },
  };
}

/** Remo invertido o en suspensión: boca arriba bajo la barra, el cuerpo recto sube hasta que el pecho llega a la barra. */
export function remoInvertido({ suspension = false } = {}) {
  return {
    fases: RITMOS.tira,
    pose(s, m) {
      const barra = { x: 0, y: 1.0 }, L = largoBrazo(m), largo = m.pierna + m.muslo + m.tronco;
      // Los talones van donde, al subir, el pecho llega a la barra: los hombros quedan un poco más allá de ella (antes la
      // barra terminaba sobre el cuello).
      const p0 = pieDesdeTalon(m, { x: 0, y: 0 }, 82), alcance = h => Math.asin(Math.min(1, (h - p0.tobillo.y) / largo));
      const talon = barra.x - 0.12 + Math.cos(alcance(barra.y - 0.14)) * largo - p0.tobillo.x;
      const p = pieDesdeTalon(m, { x: talon, y: 0 }, 82), apoyo = p.tobillo;
      const th = mix(alcance(barra.y - L * 0.96), alcance(barra.y - 0.14), s), dir = { x: -Math.cos(th), y: Math.sin(th) };
      const punto = d => ({ x: apoyo.x + dir.x * d, y: apoyo.y + dir.y * d }), hombro = punto(largo);
      const mano = { x: barra.x, y: barra.y - 0.02 };
      const equipo = suspension ? [{ tipo: 'banda', puntos: [{ x: barra.x, y: 2.4 }, mano], capa: 'fondo' }, { tipo: 'mango', centro: mano, capa: 'frente' }] : [{ tipo: 'barra', centro: barra, r: 0.022, capa: 'frente' }, { tipo: 'rieles', x: barra.x, capa: 'fondo' }];
      // Los codos van hacia la cadera, como en todo remo (antes apuntaban hacia la cabeza casi todo el recorrido).
      return { ...p, rodilla: punto(m.pierna), cadera: punto(m.pierna + m.muslo), hombro, ...brazoLado(m, hombro, mano, -1), equipo, ...cabeza(m, hombro, angulo(punto(0), hombro) + 6) };
    },
  };
}

// ── Brazos y hombros ──────────────────────────────────────────────────────────────────────────────────────────
const discosChicos = c => [{ tipo: 'disco', centro: mas(c, -0.01, 0.006), r: 0.14, capa: 'fondo' }, { tipo: 'barra', centro: c, capa: 'frente' }];
/**
 * Curl de bíceps. tipo: 'pie', 'predicador', 'inclinado' o 'tras' (polea por detrás). carga: 'barra', 'mancuernas',
 * 'polea' o 'maquina'. El codo queda quieto y el antebrazo sube.
 */
export function curl({ tipo = 'pie', carga = 'barra', agarre = 'supino' } = {}) {
  return {
    fases: RITMOS.sube,
    pose(s, m) {
      let cuerpo, a1, a2, equipo = [];
      if (tipo === 'predicador') { cuerpo = sentado(m, { tronco: 16 }); a1 = 138; a2 = mix(148, 26, s); }
      else if (tipo === 'elevado') { cuerpo = sentado(m, { tronco: -4 }); a1 = 82; a2 = mix(86, -50, s); } // brazos al frente, a la altura de los hombros
      else if (tipo === 'inclinado') { cuerpo = sentado(m, { tronco: -38, muslo: 96 }); a1 = 182; a2 = mix(182, 40, s); }
      else if (tipo === 'tras') { cuerpo = dePie(m, { pierna: 2 }); a1 = 196; a2 = mix(196, 62, s); }
      else { cuerpo = dePie(m, { pierna: 2 }); a1 = mix(178, 168, s); a2 = mix(176, 32, s); }
      const { cadera, hombro } = cuerpo, brazos = brazoFK(m, hombro, a1, a2);
      if (carga === 'barra') equipo.push(...discosChicos(brazos.mano));
      else if (carga === 'mancuernas') equipo.push(...(agarre === 'neutro' ? mancuernasPerfil(brazos.codo, brazos.mano) : mancuernas(brazos.mano)));
      else if (carga === 'polea') equipo.push(...cable(tipo === 'tras' ? { x: -0.55, y: 0.18 } : { x: 0.5, y: 0.14 }, brazos.mano));
      else equipo.push({ tipo: 'mango', centro: brazos.mano, capa: 'frente' });
      if (tipo === 'predicador' || tipo === 'elevado') {
        const dir = D({ x: 0, y: 0 }, 1, a1), abajo = { x: dir.y * 0.06, y: -dir.x * 0.06 };
        equipo.unshift({ tipo: 'banco', a: mas(D(hombro, m.brazo * 0.2, a1), abajo.x, abajo.y), b: mas(D(hombro, m.brazo * 1.05, a1), abajo.x, abajo.y), patas: false, capa: 'fondo' }, { tipo: 'poste', x: D(hombro, m.brazo * 0.6, a1).x, y2: D(hombro, m.brazo * 0.6, a1).y - 0.08, capa: 'fondo' });
      }
      if (tipo === 'predicador' || tipo === 'inclinado' || tipo === 'elevado') equipo.unshift(...asiento(cadera, tipo === 'inclinado' ? -38 : 0, m));
      return armar(m, { ...cuerpo, ...brazos, equipo }, tipo === 'predicador' ? 10 : tipo === 'inclinado' ? -20 : 0);
    },
  };
}

/** Tríceps. tipo: 'polea' (empuje hacia abajo), 'sobreCabeza', 'rompecraneos' o 'maquina'. */
export function triceps({ tipo = 'polea', carga = 'polea' } = {}) {
  return {
    fases: tipo === 'rompecraneos' ? RITMOS.empuja : RITMOS.extiende,
    pose(s, m) {
      if (tipo === 'rompecraneos') {
        const { cadera, hombro } = bocaArriba(m, { x: 0, y: 0.55 }), base = pie(m, { x: 0.42, y: m.tobillo });
        const brazos = brazoFK(m, hombro, -12, mix(-12, -122, s));
        return { ...base, rodilla: piernaIK(m, cadera, base.tobillo, { x: 0.3, y: 1 }), cadera, hombro, ...brazos, equipo: [banco({ x: -1.05, y: 0.45 }, { x: 0.14, y: 0.45 }), ...discosChicos(brazos.mano)], ...cabeza(m, hombro, angulo(cadera, hombro) + 8) };
      }
      if (tipo === 'maquina') {
        // Sentado, la parte de atrás de los brazos sobre la almohadilla inclinada, con los codos quietos en el eje de la
        // palanca; el antebrazo baja desde tocar el brazo hasta estirarlo (ExRx, Lever Triceps Extension).
        const cuerpo = sentado(m, { tronco: -4 }), { cadera, hombro } = cuerpo, a1 = 138, a2 = mix(8, 138, s), brazos = brazoFK(m, hombro, a1, a2);
        const apoyo = banco(sobreHueso(hombro, brazos.codo, 0.3, 0.06, a1 + 90), sobreHueso(hombro, brazos.codo, 1.08, 0.06, a1 + 90), { patas: false });
        return armar(m, { ...cuerpo, ...brazos, equipo: [...asiento(cadera, -4, m), apoyo, { tipo: 'poste', x: brazos.codo.x - 0.05, y2: brazos.codo.y - 0.1, capa: 'fondo' }, ...palanca(brazos.codo, brazos.mano, 0.03)] }, 0);
      }
      if (tipo === 'sobreCabeza') {
        const cuerpo = dePie(m, { pierna: 3, tronco: carga === 'polea' ? 12 : 0 }), { hombro } = cuerpo;
        const brazos = brazoFK(m, hombro, carga === 'polea' ? 12 : 6, mix(carga === 'polea' ? 236 : 232, carga === 'polea' ? 376 : 364, s)); // la mano baja por detrás de la nuca, no sobre el cuello
        const equipo = carga === 'polea' ? cable({ x: -0.55, y: 0.4 }, brazos.mano) : [{ tipo: 'mancuerna', centro: brazos.mano, capa: 'frente' }];
        return armar(m, { ...cuerpo, ...brazos, equipo }, 0);
      }
      const cuerpo = dePie(m, { pierna: 5, muslo: 8, tronco: 12 }), { hombro } = cuerpo;
      const brazos = brazoFK(m, hombro, 174, mix(78, 178, s));
      return armar(m, { ...cuerpo, ...brazos, equipo: cable({ x: hombro.x + 0.32, y: 2.2 }, brazos.mano) }, 6);
    },
  };
}

/** Elevación frontal: el brazo casi estirado sube hasta la altura del hombro. */
export function elevacionFrontal() {
  return {
    fases: RITMOS.sube,
    pose(s, m) {
      const cuerpo = dePie(m, { pierna: 2 }), brazos = brazoFK(m, cuerpo.hombro, mix(176, 92, s), mix(172, 86, s));
      return armar(m, { ...cuerpo, ...brazos, equipo: mancuernas(brazos.mano) }, 0);
    },
  };
}

/** Face pull: la cuerda llega a la cara con los codos altos. banda: con una banda en vez de polea. */
export function facePull({ banda = false } = {}) {
  return {
    fases: RITMOS.tira,
    pose(s, m) {
      const cuerpo = dePie(m, { pierna: 3, tronco: -4 }), { hombro } = cuerpo, L = largoBrazo(m);
      const mano = mixP(mas(hombro, L * 0.94, 0.12), mas(hombro, 0.1, 0.17), s), separa = mix(0.12, 0.26, s); // los puños llegan al lado de las orejas
      const ancla = { x: hombro.x + 0.85, y: hombro.y + 0.16 };
      const equipo = banda ? [{ tipo: 'banda', puntos: [mano, ancla], capa: 'fondo' }, { tipo: 'poste', x: ancla.x + 0.03, y2: 2, capa: 'fondo' }] : cable(ancla, mano);
      return armar(m, { ...cuerpo, ...brazoAbierto(m, hombro, mano, separa, { x: -0.2, y: 0.1, z: 1 }), equipo }, 0); // los codos se abren hacia los lados, a la altura de los hombros
    },
  };
}

/** Cruce de poleas (de arriba hacia abajo, o de abajo hacia arriba), visto de lado. */
export function cruce({ bajo = false } = {}) {
  return {
    fases: RITMOS.tira,
    pose(s, m) {
      const cuerpo = dePie(m, { pierna: 6, muslo: 6, tronco: bajo ? 4 : 14 }), { hombro } = cuerpo;
      const a = bajo ? mix(168, 76, s) : mix(48, 148, s), brazos = brazoFK(m, hombro, a, a - 6);
      return armar(m, { ...cuerpo, ...brazos, equipo: cable(bajo ? { x: hombro.x - 0.2, y: 0.15 } : { x: hombro.x - 0.15, y: 2.25 }, brazos.mano) }, 0);
    },
  };
}

/** Encogimiento de hombros: los hombros suben hacia las orejas con los brazos colgando. */
export function encogimiento({ carga = 'mancuernas' } = {}) {
  return {
    fases: RITMOS.sube,
    pose(s, m) {
      // Solo suben los hombros con los brazos rectos: la cabeza y el tronco quedan quietos, así se ve que llegan a las orejas.
      const base = dePie(m, { pierna: 2 }), hombro = mas(base.hombro, 0, mix(-0.02, 0.048, s)), brazos = brazoFK(m, hombro, 180, 180), { mano } = brazos;
      const eje = { x: base.hombro.x + 0.8, y: base.hombro.y - largoBrazo(m) - 0.1 };
      const equipo = carga === 'maquina' ? [{ tipo: 'poste', x: eje.x, y2: eje.y, capa: 'fondo' }, { tipo: 'disco', centro: mixP(mano, eje, 0.5), r: 0.16, capa: 'fondo' }, { tipo: 'capsula', a: eje, b: mano, ancho: 0.04, color: 'estructura', capa: 'fondo' }, { tipo: 'rodillo', centro: eje, r: 0.04, capa: 'fondo' }, { tipo: 'mango', centro: mano, capa: 'frente' }]
        : carga === 'barra' ? barraCon(mano) : mancuernas(mano);
      return { ...base, hombro, ...brazos, equipo, ...cabeza(m, base.hombro, 0) };
    },
  };
}

/** Curl de muñeca (palmas arriba) o extensión (palmas abajo): los antebrazos apoyados en los muslos. */
export function muneca({ extension = false, polea = false } = {}) {
  return {
    fases: RITMOS.sube,
    pose(s, m) {
      const cuerpo = sentado(m, { tronco: 28, cadera: { x: 0, y: 0.5 } }), { hombro, rodilla, cadera } = cuerpo;
      const muneca = mas(rodilla, 0.08, 0.06), codo = mas(cadera, 0.16, 0.08), giro = mix(extension ? 210 : 150, extension ? 120 : 60, s);
      const puno = D(muneca, 0.07, giro);
      return armar(m, { ...cuerpo, codo, mano: muneca, puno, equipo: [...asiento(cadera, 0, m), ...(polea ? cable({ x: 1.15, y: 0.14 }, puno) : discosChicos(puno))] }, 30);
    },
  };
}

// ── Piernas en máquina ────────────────────────────────────────────────────────────────────────────────────────
/**
 * Extensión de cuádriceps: sentado con la espalda en el respaldo y la parte de atrás de la rodilla en el borde del
 * asiento; la rodilla queda en el eje de la palanca y la almohadilla va sobre el frente de la pierna, justo arriba del
 * tobillo (ExRx, Lever Leg Extension). La pierna sube hasta quedar estirada.
 */
export function extensionCuadriceps({ respaldo = -10 } = {}) {
  return {
    fases: RITMOS.extiende,
    pose(s, m) {
      // El asiento es alto: con la rodilla doblada los pies quedan en el aire.
      const cadera = { x: 0, y: 0.64 }, hombro = D(cadera, m.tronco, respaldo), rodilla = D(cadera, m.muslo, 92), a = mix(186, 96, s), tobillo = D(rodilla, m.pierna, a);
      const almohadilla = sobreHueso(rodilla, tobillo, 0.84, 0.09, a - 90); // adelante de la tibia
      return armar(m, { ...pieDeLaPierna(m, rodilla, tobillo, 10), rodilla, cadera, hombro, ...brazoIK(m, hombro, mas(cadera, 0.1, -0.03)), equipo: [...asiento(cadera, respaldo, m, 0.57, rodilla.x - 0.06), ...palanca(rodilla, almohadilla)] }, 0);
    },
  };
}

/**
 * Curl femoral acostado, sentado o de pie: la rodilla se dobla contra la almohadilla, que va detrás de la pierna justo
 * arriba del tobillo, y la rodilla queda en el eje de la palanca (ExRx, Lever Lying, Seated y Standing Leg Curl).
 * Acostado: boca abajo, las rodillas justo pasado el borde del banco. Sentado: la espalda en el respaldo y una
 * almohadilla sobre los muslos, arriba de las rodillas. De pie: otra almohadilla delante del muslo y el peso en la otra pierna.
 */
export function curlFemoral({ tipo = 'acostado' } = {}) {
  return {
    fases: [F('Flexiona', 1, 0, 1), F('Mantén', 1, 1, 1), F('Vuelve', 2, 1, 0), F('Pausa', 0.3, 0, 0)],
    pose(s, m) {
      if (tipo === 'acostado') {
        const cadera = { x: 0.42, y: 0.66 }, hombro = D(cadera, m.tronco, 90), rodilla = D(cadera, m.muslo, 268), a = mix(270, 372, s), tobillo = D(rodilla, m.pierna, a);
        const almohadilla = sobreHueso(rodilla, tobillo, 0.88, 0.085, a + 90); // detrás de la pierna (arriba, boca abajo)
        return { ...pieDeLaPierna(m, rodilla, tobillo, 20), rodilla, cadera, hombro, ...brazoIK(m, hombro, mas(hombro, 0.26, -0.12), { x: 0, y: -1 }), equipo: [banco({ x: rodilla.x + 0.04, y: 0.58 }, { x: 1.2, y: 0.58 }), ...palanca(rodilla, almohadilla)], ...cabeza(m, hombro, 96) };
      }
      if (tipo === 'sentado') {
        const cadera = { x: 0, y: 0.66 }, hombro = D(cadera, m.tronco, -12), rodilla = D(cadera, m.muslo, 90), a = mix(96, 200, s), tobillo = D(rodilla, m.pierna, a);
        const almohadilla = sobreHueso(rodilla, tobillo, 0.88, 0.085, a + 90); // detrás de la pierna
        const muslo = sobreHueso(cadera, rodilla, 0.8, 0.13, 0); // la almohadilla de arriba sujeta los muslos
        return armar(m, { ...pieDeLaPierna(m, rodilla, tobillo, 10), rodilla, cadera, hombro, ...brazoIK(m, hombro, mas(muslo, -0.04, 0.03)), equipo: [...asiento(cadera, -12, m, 0.59, rodilla.x - 0.06), ...palanca(rodilla, almohadilla), { tipo: 'rodillo', centro: muslo, r: 0.05, capa: 'frente' }] }, 0);
      }
      if (tipo === 'rodillas') { // una rodilla sobre el apoyo, el tronco inclinado con los antebrazos apoyados y la otra pierna en el suelo
        const cuerpo = dePie(m, { pierna: 4, muslo: 6, tronco: 62 }), { cadera, hombro } = cuerpo;
        const rodilla = D(cadera, m.muslo, 168), a = mix(230, 318, s), tobillo = D(rodilla, m.pierna, a), codo = D(hombro, m.brazo, 176);
        const almohadilla = sobreHueso(rodilla, tobillo, 0.88, 0.085, a + 90);
        return armar(m, { ...cuerpo, codo, mano: D(codo, m.antebrazo, 92), lejos: { ...cuerpo }, rodilla, ...pieDeLaPierna(m, rodilla, tobillo, 20), equipo: [banco(mas(rodilla, -0.02, -0.055), mas(rodilla, 0.2, -0.055), { patas: false }), { tipo: 'poste', x: rodilla.x + 0.13, y2: rodilla.y - 0.09, capa: 'fondo' }, banco(mas(codo, -0.1, -0.06), mas(codo, 0.32, -0.06), { patas: false }), { tipo: 'poste', x: codo.x + 0.1, y2: codo.y - 0.08, capa: 'fondo' }, ...palanca(rodilla, almohadilla)] }, 70);
      }
      const cuerpo = dePie(m, { pierna: 2, tronco: 14 }), { cadera, hombro } = cuerpo;
      const rodilla = D(cadera, m.muslo, 176), a = mix(194, 292, s), tobillo = D(rodilla, m.pierna, a); // el pie que trabaja no apoya: parte apenas despegado del suelo
      const almohadilla = sobreHueso(rodilla, tobillo, 0.88, 0.085, a + 90), muslo = sobreHueso(cadera, rodilla, 0.78, 0.105, 86);
      return armar(m, { ...cuerpo, ...brazoIK(m, hombro, mas(hombro, 0.3, -0.24)), lejos: { ...cuerpo }, rodilla, ...pieDeLaPierna(m, rodilla, tobillo, -10), equipo: [{ tipo: 'poste', x: hombro.x + 0.38, y2: 1.3, capa: 'fondo' }, ...palanca(rodilla, almohadilla), { tipo: 'rodillo', centro: muslo, r: 0.05, capa: 'frente' }] }, 0);
    },
  };
}

/**
 * Pantorrillas de pie o en máquina: la punta del pie en el borde de un escalón o bloque, con el talón libre; el talón baja
 * hasta estirar la pantorrilla y sube lo más alto posible, girando sobre la planta (ExRx, Lever Standing Calf Raise). En
 * máquina, los hombros van bajo la almohadilla. Las rodillas quedan rectas.
 */
export function pantorrilla({ maquina = false } = {}) {
  return {
    fases: RITMOS.sube,
    pose(s, m) {
      const alto = maquina ? 0.13 : 0.15, borde = { x: 0.16, y: alto }, p = pieSobreBorde(m, borde, mix(-18, 26, s));
      const rodilla = D(p.tobillo, m.pierna, 2), cadera = D(rodilla, m.muslo, 0), hombro = D(cadera, m.tronco, 0);
      const equipo = [{ tipo: 'cajon', x1: borde.x, x2: borde.x + 0.32, alto, capa: 'fondo' }];
      if (maquina) equipo.push({ tipo: 'rodillo', centro: mas(hombro, -0.02, 0.07), capa: 'frente' }, { tipo: 'poste', x: hombro.x - 0.3, y2: 2, capa: 'fondo' });
      return armar(m, { ...p, rodilla, cadera, hombro, ...(maquina ? brazoIK(m, hombro, mas(hombro, 0.05, 0.1)) : brazoFK(m, hombro, 180, 180)), equipo }, 0);
    },
  };
}
/** Pantorrilla sentado: la almohadilla sobre los muslos, junto a las rodillas, sube y baja con ellas (ExRx, Lever Seated Calf Raise). */
export function pantorrillaSentado() {
  return {
    fases: RITMOS.sube,
    pose(s, m) {
      const alto = 0.15, borde = { x: 0.16, y: alto }, p = pieSobreBorde(m, borde, mix(-16, 26, s));
      const cadera = { x: p.tobillo.x - m.muslo * 0.97, y: alto + m.pierna }, rodilla = piernaIK(m, cadera, p.tobillo, { x: 1, y: 1 }), hombro = D(cadera, m.tronco, 4);
      const almohadilla = sobreHueso(cadera, rodilla, 0.84, 0.12, 0);
      const equipo = [...asiento(cadera, 0, m, cadera.y - 0.08, cadera.x + 0.2), { tipo: 'cajon', x1: borde.x, x2: borde.x + 0.32, alto, capa: 'fondo' },
        { tipo: 'capsula', a: { x: borde.x + 0.42, y: 0.5 }, b: almohadilla, ancho: 0.04, color: 'estructura', capa: 'fondo' }, { tipo: 'poste', x: borde.x + 0.42, y2: 0.52, capa: 'fondo' }, { tipo: 'rodillo', centro: almohadilla, r: 0.06, capa: 'frente' }];
      return armar(m, { ...p, rodilla, cadera, hombro, ...brazoIK(m, hombro, mas(almohadilla, -0.02, 0.07), { x: -0.2, y: -1 }), equipo }, 0);
    },
  };
}
/** La planta (bajo la base de los dedos) apoyada en "borde"; sube: grados que el talón está sobre la horizontal (negativo, bajo el borde). */
function pieSobreBorde(m, borde, sube) {
  const d = { x: Math.cos(R(-sube)), y: Math.sin(R(-sube)) }, suela = { x: d.y, y: -d.x };
  return pie(m, { x: borde.x - d.x * 0.41 * m.pie - suela.x * m.tobillo, y: borde.y - d.y * 0.41 * m.pie - suela.y * m.tobillo }, -sube);
}

/** Extensión lumbar en máquina: sentado, el tronco vuelve desde inclinado hasta quedar recto. */
export function extensionLumbar() {
  return {
    fases: RITMOS.extiende,
    pose(s, m) {
      const cuerpo = sentado(m, { tronco: mix(38, -8, s) }), { cadera, hombro } = cuerpo;
      return armar(m, { ...cuerpo, ...brazoIK(m, hombro, enTronco(cadera, hombro, m.tronco * 0.8, 0.14), enDireccionTronco(cadera, hombro, -1, 0.4)), equipo: [...asiento(cadera, 0, m), { tipo: 'rodillo', centro: enTronco(cadera, hombro, m.tronco * 0.75, -0.13), capa: 'fondo' }] }, mix(30, 0, s));
    },
  };
}

// ── Core ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** Acostado boca arriba con rodillas dobladas y pies en el suelo: el punto de partida de varios abdominales. */
function supino(m, incl, { pies = 0.46, cadera = { x: 0, y: 0.11 } } = {}) {
  const t = bocaArriba(m, cadera, incl), base = pie(m, { x: pies, y: m.tobillo });
  return { ...base, ...t, rodilla: piernaIK(m, t.cadera, base.tobillo, { x: 0.2, y: 1 }) };
}
const conCabeza = (m, p, extra = 10) => ({ ...p, ...cabeza(m, p.hombro, angulo(p.cadera, p.hombro) + extra) });

/**
 * Abdominales con flexión del tronco. tipo: 'crunch', 'completo' (sit-up), 'declinado', 'maquina', 'polea' (de
 * rodillas), 'inverso' (la pelvis sube), 'navaja' (brazos y piernas se juntan), 'tocarPies', 'bicicleta' y 'hollow'.
 */
export function abdominal({ tipo = 'crunch', lastre = false } = {}) {
  return {
    fases: tipo === 'navaja' ? [F('Sube',1.5,0,1), ...RITMOS.sube.slice(1)] : tipo === 'bicicleta' ? RITMOS.alterna : tipo === 'hollow' ? RITMOS.circulos : RITMOS.sube,
    pose(s, m) {
      if (tipo === 'polea') {
        // De rodillas bajo la polea alta, la cadera quieta: la columna parte un poco arqueada y se enrolla llevando los
        // codos hacia los muslos (ExRx, Cable Kneeling Crunch).
        const rodilla = { x: 0, y: 0.06 }, cadera = D(rodilla, m.muslo, 4), t = troncoCurvo(m, cadera, 26, mix(-14, 62, s));
        const mano = t.en(m.tronco + 0.08, 0.12), tobillo = { x: -0.43, y: 0.08 };
        return { ...pie(m, tobillo, 205), rodilla, cadera, hombro: t.hombro, columna: t.columna, ...brazoIK(m, t.hombro, mano, { x: 0, y: -1 }), equipo: cable({ x: 0.55, y: 2.1 }, mano), ...cabeza(m, t.hombro, t.final - 30) };
      }
      if (tipo === 'maquina') {
        // Sentado con la espalda y la cadera contra el respaldo: la cadera queda quieta y la columna se enrolla (ExRx, Lever Seated Crunch).
        const cuerpo = sentado(m, { tronco: -6 }), { cadera } = cuerpo, t = troncoCurvo(m, cadera, -6, mix(0, 50, s));
        return armar(m, { ...cuerpo, hombro: t.hombro, columna: t.columna, ...brazoIK(m, t.hombro, t.en(m.tronco * 0.9, 0.16), { x: 0.3, y: -1 }), equipo: [...asiento(cadera, -6, m), { tipo: 'rodillo', centro: t.en(m.tronco * 0.85, 0.2), capa: 'frente' }] }, t.final * 0.7); // la zona lumbar queda en el respaldo
      }
      if (tipo === 'declinado') {
        // La cadera queda quieta en el banco inclinado y la columna se enrolla con el disco en el pecho.
        const cadera = { x: 0, y: 0.69 }, c = troncoCurvo(m, cadera, -100.5, mix(0, 52, s)), tobillo = { x: 0.48, y: 0.6 }, rodilla = piernaIK(m, cadera, tobillo, { x: 0, y: 1 }), manos = c.en(m.tronco * 0.78, 0.13);
        return { ...pie(m, tobillo, 20), rodilla, cadera, hombro: c.hombro, columna: c.columna, ...brazoIK(m, c.hombro, mas(manos, 0, 0.02), { x: 0.3, y: 1 }), equipo: [banco({ x: -0.95, y: 0.39 }, { x: 0.5, y: 0.66 }), { tipo: 'disco', centro: c.en(m.tronco * 0.75, 0.2), r: 0.12, capa: 'frente' }, { tipo: 'rodillo', centro: { x: 0.56, y: 0.74 }, capa: 'frente' }], ...cabeza(m, c.hombro, c.final + 10) };
      }
      if (tipo === 'inverso') {
        // Los hombros y la cabeza quedan en el suelo: lo que sube es la cadera, con las rodillas hacia el pecho.
        const hombro = { x: -m.tronco, y: 0.125 }, cadera = D(hombro, m.tronco, mix(90.5, 70, s)), rodilla = D(cadera, m.muslo, mix(0, -58, s)), tobillo = D(rodilla, m.pierna, mix(92, 40, s));
        return { ...pieDeLaPierna(m, rodilla, tobillo), cadera, hombro, rodilla, ...brazoFK(m, hombro, 94, 94), equipo: [{ tipo: 'colchoneta', x1: -1, x2: 0.7, capa: 'fondo' }], ...cabezaApoyada(m, hombro) };
      }
      if (tipo === 'navaja' || tipo === 'tocarPies' || tipo === 'hollow') {
        const vaiven = tipo === 'hollow' ? Math.sin(s * Math.PI * 2) * 8 : 0;
        const incl = tipo === 'navaja' ? mix(2, 50, s) : tipo === 'tocarPies' ? mix(4, 30, s) : 20 + vaiven;
        const piernas = tipo === 'navaja' ? mix(88, 40, s) : tipo === 'tocarPies' ? 4 : 70 - vaiven;
        const t = bocaArriba(m, { x: 0, y: 0.11 }, incl), rodilla = D(t.cadera, m.muslo, piernas), tobillo = D(rodilla, m.pierna, piernas);
        const brazo = tipo === 'navaja' ? mix(-96, 42, s) : tipo === 'tocarPies' ? mix(-20, 20, s) : -100;
        return conCabeza(m, { ...pieDeLaPierna(m, rodilla, tobillo, -10), ...t, rodilla, ...brazoFK(m, t.hombro, brazo, brazo) });
      }
      if (tipo === 'bicicleta') {
        const t = bocaArriba(m, { x: 0, y: 0.11 }, 30);
        const pierna = (k) => { const rod = D(t.cadera, m.muslo, mix(70, -12, k)), tob = D(rod, m.pierna, mix(76, 98, k)); return { rodilla: rod, ...pieDeLaPierna(m, rod, tob) }; };
        // Cada codo va a la rodilla contraria: con la rodilla de este lado recogida se adelanta el codo del otro lado.
        const oreja = mas(cabeza(m, t.hombro, angulo(t.cadera, t.hombro) + 14).cabeza, -0.02, -0.03);
        const codoA = k => brazoAbierto(m, t.hombro, oreja, 0.1, { x: mix(-0.6, 1, k), y: mix(0.5, 0.8, k), z: mix(1, 0.05, k) });
        return { ...t, ...pierna(s), ...codoA(1 - s), lejos: { ...pierna(1 - s), ...codoA(s) }, equipo: [{ tipo: 'colchoneta', x1: -1, x2: 0.9, capa: 'fondo' }], ...cabeza(m, t.hombro, angulo(t.cadera, t.hombro) + 14) };
      }
      if (tipo === 'completo') { // el abdominal completo sube el tronco entero doblando la cadera
        const p = supino(m, mix(3, 78, s)), manos = cabeza(m, p.hombro, angulo(p.cadera, p.hombro) + 10).cabeza;
        return conCabeza(m, { ...p, ...brazoIK(m, p.hombro, mas(manos, 0, 0.02), { x: 0.3, y: 1 }) });
      }
      // El crunch enrolla la columna: la zona lumbar queda en el suelo y suben los omóplatos.
      const p = supino(m, 3), t = troncoCurvo(m, p.cadera, -87, mix(0, 40, s)), manos = t.en(m.tronco * 0.78, 0.13);
      return { ...p, hombro: t.hombro, columna: t.columna, ...brazoIK(m, t.hombro, mas(manos, 0, 0.02), { x: 0.3, y: 1 }), equipo: lastre ? [{ tipo: 'disco', centro: t.en(m.tronco * 0.75, 0.2), r: 0.12, capa: 'frente' }] : [], ...cabeza(m, t.hombro, t.final + 10) };
    },
  };
}

/** Elevación de rodillas colgado de la barra o en paralelas (con la espalda en el respaldo). */
export function elevacionRodillas({ paralelas = false, piernasRectas = false } = {}) {
  return {
    fases: RITMOS.sube,
    pose(s, m) {
      const L = largoBrazo(m);
      const hombro = paralelas ? { x: 0, y: 1.58 } : { x: -0.04, y: 2.28 - Math.sqrt((L * 0.995) ** 2 - 0.04 ** 2) }; // colgado, con los brazos estirados
      // Las rodillas suben hacia el pecho, más arriba que la cadera, y colgado la pelvis se enrolla un poco hacia adelante.
      const cadera = D(hombro, m.tronco, paralelas ? 180 : mix(180, 173, s)), rodilla = D(cadera, m.muslo, mix(178, piernasRectas ? 88 : 60, s));
      const tobillo = D(rodilla, m.pierna, piernasRectas ? mix(178, 88, s) : mix(182, 188, s));
      const brazos = paralelas ? { codo: mas(hombro, 0.02, -0.3), mano: mas(hombro, 0.3, -0.28) } : brazoIK(m, hombro, { x: 0, y: 2.28 }, { x: 0.6, y: -1 });
      const equipo = paralelas ? [{ tipo: 'banco', a: mas(brazos.codo, -0.05, -0.04), b: mas(brazos.mano, 0.05, -0.04), patas: false, capa: 'fondo' }, banco(enTronco(cadera, hombro, 0, -0.13), enTronco(cadera, hombro, m.tronco + 0.1, -0.13), { patas: false }), { tipo: 'poste', x: hombro.x - 0.2, y2: 1.7, capa: 'fondo' }] : [{ tipo: 'barraFija', centro: { x: 0, y: 2.3 }, capa: 'frente' }];
      return { ...pieDeLaPierna(m, rodilla, tobillo, 25), rodilla, cadera, hombro, ...brazos, equipo, ...cabeza(m, hombro, 2) };
    },
  };
}

/** Plancha (sobre antebrazos, o con las rodillas apoyadas): se mantiene el cuerpo recto respirando. */
export function plancha({ rodillas = false } = {}) {
  return {
    fases: RITMOS.sostiene,
    pose(s, m, fase, enFase) {
      const r = respira(fase, enFase) * 0.006, codo = { x: 0, y: 0.04 }, hombro = { x: 0, y: 0.04 + m.brazo * 0.98 + r };
      let p;
      if (rodillas) {
        const rodilla = { x: -0.78, y: 0.06 }, th = Math.atan2(hombro.y - rodilla.y, hombro.x - rodilla.x), dir = { x: Math.cos(th), y: Math.sin(th) };
        p = { rodilla, cadera: { x: rodilla.x + dir.x * m.muslo, y: rodilla.y + dir.y * m.muslo }, ...pie(m, { x: rodilla.x - m.pierna * 0.95, y: 0.1 }, 160) };
        p.hombro = { x: rodilla.x + dir.x * (m.muslo + m.tronco), y: rodilla.y + dir.y * (m.muslo + m.tronco) };
      } else {
        const largo = m.pierna + m.muslo + m.tronco, pf = pieDesdePunta(m, { x: 0, y: 0 }, -72);
        const th = Math.asin((hombro.y - pf.tobillo.y) / largo), dir = { x: Math.cos(th), y: Math.sin(th) };
        const apoyo = { x: hombro.x - dir.x * largo, y: pf.tobillo.y }, corre = apoyo.x - pf.tobillo.x, punto = d => ({ x: apoyo.x + dir.x * d, y: apoyo.y + dir.y * d });
        p = { talon: mas(pf.talon, corre, 0), punta: mas(pf.punta, corre, 0), tobillo: apoyo, rodilla: punto(m.pierna), cadera: punto(m.pierna + m.muslo), hombro: punto(largo) };
      }
      return { ...p, codo: mas(codo, 0, 0), mano: mas(codo, m.antebrazo * 0.95, 0), equipo: [{ tipo: 'colchoneta', x1: -1.5, x2: 0.4, capa: 'fondo' }], ...cabeza(m, p.hombro, 90 - (Math.atan2(p.hombro.y - p.cadera.y, p.hombro.x - p.cadera.x) * 180) / Math.PI) };
    },
  };
}

/** Bicho muerto: boca arriba, brazos al techo y piernas en 90-90; este brazo baja atrás mientras la otra pierna se estira. */
export function bichoMuerto() {
  return {
    fases: RITMOS.alterna,
    pose(s, m) {
      const t = bocaArriba(m, { x: 0, y: 0.11 }, 2);
      const rodilla = D(t.cadera, m.muslo, 2), tobillo = D(rodilla, m.pierna, 92);
      const rodL = D(t.cadera, m.muslo, mix(2, 80, s)), tobL = D(rodL, m.pierna, mix(92, 82, s));
      return conCabeza(m, { ...pieDeLaPierna(m, rodilla, tobillo), ...t, rodilla, ...brazoFK(m, t.hombro, mix(4, -86, s), mix(4, -86, s)), lejos: { rodilla: rodL, ...pieDeLaPierna(m, rodL, tobL), ...brazoFK(m, t.hombro, 4, 4) }, equipo: [{ tipo: 'colchoneta', x1: -1, x2: 0.7, capa: 'fondo' }] });
    },
  };
}

/** Pájaro-perro: en cuatro apoyos, este brazo va adelante y la otra pierna atrás, con la espalda quieta. */
export function birdDog() {
  return {
    fases: RITMOS.alterna,
    pose(s, m) {
      const rodilla = { x: 0, y: 0.05 }, cadera = D(rodilla, m.muslo, 0), hombro = D(cadera, m.tronco, CUATRO_APOYOS(m)), tobillo = mas(rodilla, -m.pierna * 0.98, 0.04);
      const sube = Math.sqrt(s), rodL = D(cadera, m.muslo, mix(180, 268, sube)), tobL = D(rodL, m.pierna, 268);
      const tobAhora = s < 0.3 ? mixP(tobillo, tobL, s / 0.3) : tobL;
      const apoyoL = { rodilla: rodL, ...pie(m, tobAhora, pieEnAlto(s)) };
      return { ...pie(m, tobillo, 175), rodilla, cadera, hombro, ...brazoFK(m, hombro, mix(180, 88, s), mix(180, 88, s)), lejos: { ...apoyoL, ...brazoFK(m, hombro, 180, 180) }, equipo: [{ tipo: 'colchoneta', x1: -0.7, x2: 0.9, capa: 'fondo' }], ...cabeza(m, hombro, 96) };
    },
  };
}

/** Rueda abdominal de rodillas: los brazos llevan la rueda hacia adelante con el tronco firme, y vuelven. */
export function ruedaAbdominal() {
  return {
    fases: RITMOS.bajaSube,
    pose(s, m) {
      const rodilla = { x: 0, y: 0.06 }, cadera = D(rodilla, m.muslo, mix(28, 62, s)), hombro = D(cadera, m.tronco, mix(66, 84, s));
      // Los brazos van estirados todo el recorrido: la rueda queda donde llegan las manos.
      const rueda = { x: hombro.x + Math.sqrt((largoBrazo(m) * 0.985) ** 2 - (hombro.y - 0.09) ** 2), y: 0.09 }, tobillo = mas(rodilla, -m.pierna * 0.97, 0.05);
      return { ...pie(m, tobillo, 175), rodilla, cadera, hombro, ...brazoIK(m, hombro, rueda, { x: -1, y: 0 }), equipo: [{ tipo: 'disco', centro: rueda, r: 0.09, capa: 'frente' }], ...cabeza(m, hombro, 86) };
    },
  };
}

// ── Caminar, trotar y subir ───────────────────────────────────────────────────────────────────────────────────
/**
 * Marcha en el lugar (sin avanzar, como en una cinta). correr: trote. granjero: con mancuernas. cinta: dibuja la cinta
 * (inclinada si inclinacion > 0).
 */
export function marcha({ correr = false, granjero = false, cinta = false, inclinacion = 0 } = {}) {
  return {
    fases: correr ? RITMOS.trota : RITMOS.camina,
    pose(s, m) {
      const ampMuslo = correr ? 32 : 18, base = correr ? 6 : 2;
      const pierna = fase => {
        const c = Math.cos(fase * Math.PI * 2), muslo = base + ampMuslo * c;
        const flex = fase < 0.6 ? (correr ? 22 : 6) + (correr ? 18 : 10) * Math.sin((Math.PI * fase) / 0.6) : (correr ? 22 : 6) + (correr ? 85 : 52) * Math.sin((Math.PI * (fase - 0.6)) / 0.4);
        const rodilla = D({ x: 0, y: 0 }, m.muslo, 180 - muslo), tobillo = D(rodilla, m.pierna, 180 - muslo + flex);
        return { rodilla, tobillo };
      };
      const cerca = pierna(s), lejos = pierna((s + 0.5) % 1);
      // En la cinta inclinada cada pie va a la altura que tiene la cinta en ese punto y con su misma inclinación.
      const pendiente = Math.tan(R(inclinacion)), enCinta = l => {
        if (!inclinacion) return { ...l, ...pieDeLaPierna(m, l.rodilla, l.tobillo, -6) };
        const plano = pieDeLaPierna(m, l.rodilla, l.tobillo, -6), g = angulo(plano.talon, plano.punta), tobillo = mas(l.tobillo, 0, 0.045 + pendiente * l.tobillo.x);
        return { rodilla: piernaIK(m, { x: 0, y: 0 }, tobillo, { x: 1, y: 0.1 }), ...pie(m, tobillo, 90 - g + inclinacion) };
      };
      const pies = [cerca, lejos].map(enCinta);
      const bajo = Math.min(...pies.flatMap(p => [p.talon, p.punta]).map(q => q.y - pendiente * q.x));
      const sube = inclinacion ? 0.01 + pendiente * 0.75 : correr ? 0.01 : 0;
      const mover = p => ({ x: p.x, y: p.y - bajo + sube });
      const [a, b] = pies.map(p => ({ rodilla: mover(p.rodilla), tobillo: mover(p.tobillo), talon: mover(p.talon), punta: mover(p.punta) }));
      const cadera = mover({ x: 0, y: 0 }), hombro = D(cadera, m.tronco, correr ? 9 : inclinacion ? 7 : 3);
      const giro = (correr ? 34 : 22) * Math.cos(s * Math.PI * 2);
      const brazo = k => (granjero ? brazoFK(m, hombro, 180, 180) : correr ? brazoFK(m, hombro, 180 - k, 90 - k) : brazoFK(m, hombro, 180 - k, 170 - k));
      const equipo = [];
      if (cinta) equipo.push({ tipo: 'cinta', x1: -0.75, y1: -0.03, x2: 0.75, y2: -0.03 + Math.tan(R(inclinacion)) * 1.5, capa: 'fondo' });
      const brazoCerca = brazo(-giro), brazoLejos = brazo(giro);
      if (granjero) equipo.push(...mancuernas(brazoCerca.mano, mas(brazoLejos.mano, 0.02, 0.01)));
      return { ...a, cadera, hombro, ...brazoCerca, lejos: { ...b, ...brazoLejos }, equipo, ...cabeza(m, hombro, 2) };
    },
  };
}

/** Marcha en el suelo: boca arriba con los pies apoyados, sube una rodilla hacia el pecho y vuelve; después, la otra. */
export function marchaSuelo() {
  return {
    fases: RITMOS.unaYOtra,
    pose(s, m) {
      const base = supino(m, 1), a1 = angulo(base.cadera, base.rodilla), a2 = angulo(base.rodilla, base.tobillo), [esta, otra] = alternaDos(s);
      const pierna = k => { const rodilla = D(base.cadera, m.muslo, mix(a1, -14, k)), tobillo = D(rodilla, m.pierna, mix(a2, 98, k)); return { rodilla, ...pie(m, tobillo, mix(0, 84, k * k)) }; };
      return { ...base, ...pierna(esta), ...brazoFK(m, base.hombro, 94, 94), lejos: pierna(otra), equipo: [{ tipo: 'colchoneta', x1: -1, x2: 0.7, capa: 'fondo' }], ...cabezaApoyada(m, base.hombro) };
    },
  };
}

/**
 * Escaladora: los escalones bajan y el cuerpo queda a la misma altura. Cada pie se apoya entero en su escalón, baja con
 * él mientras la pierna se estira y, cuando queda atrás, sube dos escalones con la rodilla doblada.
 */
export function escaladora() {
  return {
    fases: RITMOS.sube_escalon,
    pose(s, m) {
      const e = escalaDe(m), largo = 0.3 * e, alto = 0.19 * e, base = 0.43, L = m.muslo + m.pierna, apoyo = 0.6;
      const cadera = { x: 0.06, y: base - 0.2 * alto + m.tobillo + L * 0.945 }, hombro = D(cadera, m.tronco, 6);
      const enEscalon = o => ({ x: o * largo - 0.23 * m.pie, y: base + o * alto + m.tobillo }); // o: en qué escalón va, contado desde el que queda bajo el cuerpo
      const pierna = f => {
        if (f < apoyo) { const p = pie(m, enEscalon(1 - 2 * f)); return { ...p, rodilla: piernaIK(m, cadera, p.tobillo, { x: 1, y: 0.2 }) }; }
        const q = (f - apoyo) / (1 - apoyo), desde = enEscalon(1 - 2 * apoyo), hasta = enEscalon(1), u = q * q * (3 - 2 * q);
        const tobillo = { x: mix(desde.x, hasta.x, u) - 0.06 * Math.sin(Math.PI * q), y: mix(desde.y, hasta.y, Math.sqrt(u)) + 0.09 * Math.sin(Math.PI * q) };
        return { ...pie(m, tobillo, -26 * Math.sin(Math.PI * Math.min(1, q * 1.15))), rodilla: piernaIK(m, cadera, tobillo, { x: 1, y: 0.2 }) };
      };
      // La escalera se corta en los bordes de la máquina; los escalones entran por arriba y salen por abajo.
      const x1 = -0.46, x2 = 0.68, corre = 2 * s, contorno = [], nivel = x => Math.floor(x / largo + 0.5 + corre) - corre, y = x => base + nivel(x) * alto;
      contorno.push({ x: x1, y: 0.02 }, { x: x1, y: y(x1) });
      for (let k = Math.ceil(x1 / largo + 0.5 + corre); ; k++) { const x = (k - 0.5 - corre) * largo; if (x >= x2) break; if (x <= x1) continue; contorno.push({ x, y: base + (k - 1 - corre) * alto }, { x, y: base + (k - corre) * alto }); }
      contorno.push({ x: x2, y: y(x2 - 1e-6) }, { x: x2, y: 0.02 });
      const giro = 20 * Math.cos(s * Math.PI * 2), brazo = k => brazoFK(m, hombro, 180 - k, 100 - k), baranda = cadera.y + 0.2;
      const equipo = [{ tipo: 'poligono', puntos: contorno, color: 'tapiz', capa: 'fondo' }, { tipo: 'poste', x: x2 + 0.02, y2: baranda + 0.32, capa: 'fondo' }, { tipo: 'capsula', a: { x: x2, y: baranda }, b: { x: -0.05, y: baranda - 0.05 }, ancho: 0.03, color: 'estructura', capa: 'fondo' }];
      return { ...pierna(s), cadera, hombro, ...brazo(-giro), lejos: { ...pierna((s + 0.5) % 1), ...brazo(giro) }, equipo, ...cabeza(m, hombro, 3) };
    },
  };
}

/**
 * Zancadas caminando: un paso largo, baja, sube empujando con la pierna de adelante y el pie de atrás sigue de largo para
 * dar el paso siguiente, con la otra pierna. La vista acompaña al cuerpo y las marcas del suelo muestran que avanza.
 */
export function zancadasCaminando({ carga = 'ninguna' } = {}) {
  return {
    fases: [['Paso', 0.95, 0, 0.15], ['Baja', 1.2, 0.15, 0.3], ['Sube y avanza', 1.5, 0.3, 0.5], ['Paso con la otra', 0.95, 0.5, 0.65], ['Baja', 1.2, 0.65, 0.8], ['Sube y avanza', 1.5, 0.8, 1]].map(([n, seg, de, a]) => F(n, seg, de, a, { esfuerzo: /Sube/.test(n) })),
    pose(s, m) {
      const L = m.muslo + m.pierna, P = 0.87 * L, vuelta = s >= 0.5 ? 1 : 0, h = Math.min(1, Math.max(0, s - vuelta * 0.5) / 0.5);
      const paso = Math.min(1, h / 0.3), baja = h < 0.6 ? Math.max(0, (h - 0.3) / 0.3) : 1 - (h - 0.6) / 0.4, sube = Math.max(0, (h - 0.6) / 0.4), alzado = 0.17 * L;
      // El pie que da el paso parte en el aire, al lado del que apoya; el que queda atrás termina así, listo para el paso siguiente.
      const delante = pie(m, { x: P * paso, y: m.tobillo + alzado * Math.cos((paso * Math.PI) / 2) }, mix(-14, 0, paso) + 10 * Math.sin(Math.PI * paso));
      const enPunta = pieDesdePunta(m, { x: 0.73 * m.pie, y: 0 }, -44 * paso - 13 * Math.min(1, baja + sube)), q = Math.max(0, (sube - 0.25) / 0.75);
      const cadera = { x: P * paso - 0.28 * L * paso * (1 - sube), y: m.tobillo + L * (0.965 - 0.1 * paso * (1 - sube) - 0.39 * baja) };
      const atras = q > 0 ? pie(m, mas(mixP(enPunta.tobillo, { x: P, y: m.tobillo + alzado }, q), 0, 0.05 * Math.sin(Math.PI * q)), mix(-57, -14, q)) : enPunta;
      const conRodilla = (p, pref) => ({ ...p, rodilla: piernaIK(m, cadera, p.tobillo, pref) });
      const correr = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, mas(v, -cadera.x, 0)])); // la vista sigue a la cadera
      const pd = correr(conRodilla(delante, { x: 1, y: 0.3 })), pa = correr(conRodilla(atras, { x: 1, y: -0.25 })), aqui = { x: 0, y: cadera.y }, hombro = D(aqui, m.tronco, 4 + 5 * baja);
      const conPeso = carga === 'mancuernas', brazos = conPeso ? brazoFK(m, hombro, 182) : brazoIK(m, hombro, enTronco(aqui, hombro, 0.06, 0.1), { x: -1, y: 0 });
      const separa = P / 2, corre = (((vuelta * P + cadera.x) % separa) + separa) % separa, marcas = [];
      for (let x = -1.2 - corre; x < 1.2; x += separa) { const a = Math.max(-1, x), b = Math.min(1, x + 0.12); if (b - a > 0.01) marcas.push({ tipo: 'capsula', a: { x: a, y: -0.035 }, b: { x: b, y: -0.035 }, ancho: 0.014, color: 'estructura', capa: 'fondo' }); }
      const [cerca, lejos] = vuelta ? [pa, pd] : [pd, pa];
      return { ...cerca, cadera: aqui, hombro, ...brazos, equipo: [...marcas, ...(conPeso ? mancuernas(brazos.mano) : [])], ...cabeza(m, hombro, 4), lejos };
    },
  };
}

/** Colgarse de la barra (agarre o estiramiento del dorsal): se mantiene colgado respirando. */
export function colgado() {
  return {
    fases: RITMOS.sostiene,
    pose(s, m, fase, enFase) {
      const barra = { x: 0, y: 2.3 }, L = largoBrazo(m), r = respira(fase, enFase);
      // Los brazos cuelgan estirados todo el rato: lo que se mueve al respirar es apenas el tronco.
      const hombro = { x: -0.03, y: barra.y - 0.02 - Math.sqrt((L * 0.995) ** 2 - 0.03 ** 2) }, cadera = D(hombro, m.tronco, 178 + r), rodilla = D(cadera, m.muslo, 178), tobillo = D(rodilla, m.pierna, 186);
      return { ...pieDeLaPierna(m, rodilla, tobillo, 40), rodilla, cadera, hombro, ...brazoIK(m, hombro, mas(barra, 0, -0.02), { x: 0.6, y: -1 }), equipo: [{ tipo: 'barraFija', centro: barra, capa: 'frente' }], ...cabeza(m, hombro, 0) };
    },
  };
}

/** Respiración 90-90: boca arriba con caderas y rodillas en 90 grados, los pies apoyados en la pared. */
export function respiracion9090() {
  return {
    fases: RITMOS.sostiene,
    pose(s, m, fase, enFase) {
      const t = bocaArriba(m, { x: 0, y: 0.11 }, 1 + respira(fase, enFase) * 1.5), rodilla = D(t.cadera, m.muslo, 4), tobillo = D(rodilla, m.pierna, 92);
      return conCabeza(m, { ...pieDeLaPierna(m, rodilla, tobillo), ...t, rodilla, ...brazoFK(m, t.hombro, 94, 94), equipo: [{ tipo: 'pared', x: tobillo.x + 0.1, capa: 'fondo' }] });
    },
  };
}

// ── Estiramientos (entra, mantiene respirando y sale) ─────────────────────────────────────────────────────────
const sostener = pose => ({ fases: RITMOS.mantiene, pose });
/** El punto más cercano a q que la mano alcanza desde el hombro (con el brazo casi estirado). */
const alcanzar = (m, hombro, q) => { const d = distancia(hombro, q), L = largoBrazo(m) * 0.98; return d <= L ? q : mixP(hombro, q, L / d); };
const brazosColgando = (m, hombro) => brazoFK(m, hombro, 178, 176);

export const ESTIRAMIENTOS = {
  /** Pectoral en el marco de la puerta: el antebrazo apoyado atrás y el cuerpo avanza. */
  pectoral: () => sostener((s, m, f, e) => {
    const cuerpo = dePie(m, { pierna: mix(0, 8, s), tronco: mix(0, 10, s) + respira(f, e) }), { hombro } = cuerpo;
    const codo = mas(hombro, -0.24, -0.02), mano = mas(codo, -0.02, 0.24), atras = dePie(m, { x: -0.4, pierna: -6 });
    return armar(m, { ...cuerpo, codo, mano, lejos: { ...soloPierna(atras), rodilla: piernaIK(m, cuerpo.cadera, atras.tobillo, { x: 1, y: 0 }), ...brazosColgando(m, hombro) }, equipo: [{ tipo: 'marco', x: codo.x - 0.1, capa: 'fondo' }] }, 0);
  }),
  /** Flexor de cadera en estocada: la rodilla de atrás en el suelo y la cadera avanza. */
  flexorCadera: () => sostener((s, m, f, e) => {
    const delante = pie(m, { x: 0.15, y: m.tobillo }), rodAtras = { x: -0.42, y: 0.06 }, tobAtras = mas(rodAtras, -m.pierna * 0.97, 0.05);
    const cadera = { x: mix(-0.36, -0.22, s) + respira(f, e) * 0.01, y: 0.5 }, hombro = D(cadera, m.tronco, -2);
    const rodilla = piernaIK(m, cadera, delante.tobillo, { x: 1, y: 0.3 });
    return armar(m, { ...delante, rodilla, cadera, hombro, ...brazoIK(m, hombro, mas(rodilla, -0.02, 0.06), { x: -0.5, y: -1 }), lejos: { ...pie(m, tobAtras, 175), rodilla: piernaIK(m, cadera, rodAtras, { x: 0, y: -1 }), tobillo: tobAtras } }, 0);
  }),
  /** Glúteo en figura 4 acostado: un tobillo sobre la otra rodilla y ambas piernas hacia el pecho. */
  gluteo: () => sostener((s, m, f, e) => {
    const t = bocaArriba(m, { x: 0, y: 0.11 }, 2), ang = mix(10, -32, s) - respira(f, e) * 2;
    const rodL = D(t.cadera, m.muslo, ang), tobL = D(rodL, m.pierna, ang + 92);
    const tobillo = mas(rodL, 0.04, 0.05), rodilla = piernaIK(m, t.cadera, tobillo, { x: 0.3, y: 1 });
    return conCabeza(m, { ...pieDeLaPierna(m, rodilla, tobillo), ...t, rodilla, ...brazoIK(m, t.hombro, mas(rodL, -0.06, -0.04), { x: -0.3, y: 1 }), lejos: { rodilla: rodL, ...pieDeLaPierna(m, rodL, tobL) }, equipo: [{ tipo: 'colchoneta', x1: -1, x2: 0.6, capa: 'fondo' }] });
  }),
  /** Isquiotibiales acostado con banda: una pierna estirada hacia el techo, la otra en el suelo. */
  isquiotibiales: () => sostener((s, m, f, e) => {
    const t = bocaArriba(m, { x: 0, y: 0.11 }, 1), ang = mix(40, -6, s) - respira(f, e) * 2;
    const rodilla = D(t.cadera, m.muslo, ang), tobillo = D(rodilla, m.pierna, ang), p = pieDeLaPierna(m, rodilla, tobillo, -5);
    const rodL = D(t.cadera, m.muslo, 89), tobL = D(rodL, m.pierna, 89);
    const mano = enTronco(t.cadera, t.hombro, m.tronco * 0.9, 0.3);
    return conCabeza(m, { ...p, ...t, rodilla, ...brazoIK(m, t.hombro, mano, { x: -0.5, y: 1 }), lejos: { rodilla: rodL, ...pieDeLaPierna(m, rodL, tobL, -20) }, equipo: [{ tipo: 'banda', puntos: [mano, p.punta], capa: 'frente' }, { tipo: 'colchoneta', x1: -1, x2: 1.1, capa: 'fondo' }] });
  }),
  /** Aductores en mariposa: sentado, las plantas juntas y el tronco se inclina adelante. */
  aductor: () => PASOS_FRENTE.mariposa(), // plantas juntas y rodillas a los lados: se entiende de frente
  /** Cuádriceps de pie: una pierna sostiene y la mano lleva el talón de la otra hacia el glúteo. */
  cuadriceps: () => sostener((s, m, f, e) => {
    const cuerpo = dePie(m, { pierna: 1 }), { cadera, hombro } = cuerpo;
    const rodilla = D(cadera, m.muslo, mix(176, 186, s)), tobillo = D(rodilla, m.pierna, mix(205, 352, s) + respira(f, e));
    const p = pieDeLaPierna(m, rodilla, tobillo, -15);
    return armar(m, { ...cuerpo, rodilla, ...p, ...brazoIK(m, hombro, mas(tobillo, 0, -0.02), { x: -1, y: 0 }), lejos: { ...cuerpo, ...brazoFK(m, hombro, 150, 140) } }, 0);
  }),
  /** Pantorrilla en la pared: las manos en la pared, la pierna de atrás estirada con el talón en el suelo. */
  pantorrilla: () => sostener((s, m, f, e) => {
    const delante = pie(m, { x: 0.15, y: m.tobillo }), atras = pie(m, { x: -0.62, y: m.tobillo });
    const cadera = { x: mix(-0.25, -0.15, s) + respira(f, e) * 0.008, y: 0.86 }, hombro = D(cadera, m.tronco, mix(12, 22, s));
    const pared = hombro.x + 0.55, mano = { x: pared - 0.02, y: hombro.y + 0.05 };
    return armar(m, { ...delante, rodilla: piernaIK(m, cadera, delante.tobillo, { x: 1, y: 0.2 }), cadera, hombro, ...brazoIK(m, hombro, mano, { x: 0, y: -1 }), lejos: { ...atras, rodilla: piernaIK(m, cadera, atras.tobillo, { x: 1, y: 0 }) }, equipo: [{ tipo: 'pared', x: pared, capa: 'fondo' }] }, 8);
  }),
  dorsal: colgado,
  /** Bíceps y antebrazo en la pared: el brazo estirado atrás con la palma apoyada. */
  biceps: () => sostener((s, m, f, e) => {
    const cuerpo = dePie(m, { pierna: 1, tronco: mix(0, 4, s) }), { hombro } = cuerpo, brazos = brazoFK(m, hombro, mix(200, 258, s) + respira(f, e), mix(200, 260, s));
    // La pared no se mueve: la palma llega a ella al final y ahí se queda.
    const final = brazoFK(m, dePie(m, { pierna: 1, tronco: 4 }).hombro, 258, 260);
    return armar(m, { ...cuerpo, ...brazos, equipo: [{ tipo: 'pared', x: final.mano.x - 0.1, capa: 'fondo', pared: true }] }, 0);
  }),
  /** Tríceps sobre la cabeza: el codo arriba, la mano detrás de la nuca y la otra mano empuja el codo. */
  triceps: () => sostener((s, m, f, e) => {
    const cuerpo = dePie(m, { pierna: 1 }), { hombro } = cuerpo, brazos = brazoFK(m, hombro, mix(150, -8, s), mix(150, 186, s) + respira(f, e));
    return armar(m, { ...cuerpo, ...brazos, lejos: { ...cuerpo, ...brazoLado(m, hombro, mas(brazos.codo, 0.03, 0.02), -1) } }, mix(0, 10, s));
  }),
  // ── Variantes (4 de diciembre de 2026): cada músculo tiene más de una forma de estirarse y rotan sesión a sesión.
  /** Pecho con las manos entrelazadas atrás: de pie, los brazos estirados atrás suben y el pecho se abre. */
  manosAtras: () => sostener((s, m, f, e) => {
    const cuerpo = dePie(m, { pierna: 1, tronco: mix(0, -4, s) }), { hombro } = cuerpo, a = mix(192, 222, s) + respira(f, e) * 2;
    return armar(m, { ...cuerpo, ...brazoFK(m, hombro, a, a + 3), lejos: { ...cuerpo, ...brazoFK(m, hombro, a + 1, a + 4) } }, mix(0, -8, s));
  }),
  /** Antebrazo con la palma hacia arriba: el brazo estirado al frente y la otra mano baja los dedos. */
  antebrazo: () => sostener((s, m, f, e) => {
    const cuerpo = dePie(m, { pierna: 1 }), { hombro } = cuerpo, brazo = brazoFK(m, hombro, mix(165, 94, s), mix(165, 94, s));
    const dedos = mas(brazo.mano, mix(0, 0.035, s), mix(0, -0.06, s) - respira(f, e) * 0.006);
    return armar(m, { ...cuerpo, ...brazo, lejos: { ...cuerpo, ...brazoIK(m, hombro, alcanzar(m, hombro, mas(dedos, -0.02, 0)), { x: 0.2, y: -1 }) } }, 0);
  }),
  /** Tríceps y dorsal de rodillas frente al banco: los codos en el banco, las manos detrás de la nuca y la cadera atrás. */
  tricepsBanco: () => sostener((s, m, f, e) => {
    const rodilla = { x: 0, y: 0.05 }, tobillo = mas(rodilla, -m.pierna * 0.98, 0.04);
    const posar = t => { const cadera = D(rodilla, m.muslo, mix(8, -28, t)), hombro = D(cadera, m.tronco, mix(62, 94, t)); return { cadera, hombro, codo: D(hombro, m.brazo, mix(80, 98, t)) }; };
    const { cadera, hombro, codo } = posar(s), fin = posar(1), r = respira(f, e) * 0.006;
    const mano = mas(D(codo, m.antebrazo, 292), 0, r);
    return conCabeza(m, { ...pie(m, tobillo, 175), rodilla, cadera, hombro, codo, mano, lejos: { codo: mas(codo, 0.01, 0), mano: mas(mano, 0.01, 0) },
      equipo: [banco({ x: fin.codo.x - 0.12, y: fin.codo.y - 0.05 }, { x: fin.codo.x + 0.45, y: fin.codo.y - 0.05 }), { tipo: 'colchoneta', x1: -0.6, x2: 0.3, capa: 'fondo' }] }, -6);
  }),
  /** Dorsal tomado de un poste: las manos en el poste a la altura de la cadera, la cadera va atrás y la espalda queda larga. */
  dorsalPoste: () => sostener((s, m, f, e) => {
    const posar = t => dePie(m, { pierna: mix(1, 8, t), muslo: mix(1, 26, t), tronco: mix(18, 80, t) });
    const cuerpo = posar(s), fin = posar(1), r = respira(f, e) * 0.008;
    const mano = mas(D(fin.hombro, largoBrazo(m) * 0.97, 84), 0, 0);
    return armar(m, { ...cuerpo, hombro: mas(cuerpo.hombro, -r, 0), ...brazoIK(m, mas(cuerpo.hombro, -r, 0), alcanzar(m, mas(cuerpo.hombro, -r, 0), mano), { x: 0, y: 1 }),
      equipo: [{ tipo: 'poste', x: mano.x + 0.05, y2: 1.9, capa: 'fondo' }, { tipo: 'mango', centro: mano, capa: 'frente' }] }, mix(10, 70, s));
  }),
  /** Cadera y muslo con el empeine en el banco (sofá): la rodilla de atrás en el suelo, la tibia contra el banco. */
  sofa: () => sostener((s, m, f, e) => {
    const delante = pie(m, { x: 0.22, y: m.tobillo }), rodAtras = { x: -0.4, y: 0.06 }, tobAtras = D(rodAtras, m.pierna, -6);
    const cadera = D(rodAtras, m.muslo, mix(2, 16, s) + respira(f, e) * 1.2), hombro = D(cadera, m.tronco, mix(14, -2, s));
    const rodilla = piernaIK(m, cadera, delante.tobillo, { x: 1, y: 0.3 }), apoyo = pie(m, tobAtras, 186);
    return armar(m, { ...delante, rodilla, cadera, hombro, ...brazoIK(m, hombro, alcanzar(m, hombro, mas(rodilla, -0.03, 0.05)), { x: -0.5, y: -1 }),
      lejos: { ...apoyo, rodilla: rodAtras }, equipo: [banco({ x: -1.15, y: Math.min(apoyo.talon.y, apoyo.punta.y) - 0.01 }, { x: tobAtras.x - 0.02, y: Math.min(apoyo.talon.y, apoyo.punta.y) - 0.01 }), { tipo: 'colchoneta', x1: -0.6, x2: 0.5, capa: 'fondo' }] }, 0);
  }),
  /** Cadera de adelante en zancada de pie: un pie adelante, el de atrás en la punta, se aprieta el glúteo y la cadera avanza. */
  zancadaDePie: () => sostener((s, m, f, e) => {
    const delante = pie(m, { x: 0.26, y: m.tobillo }), atras = pieDesdePunta(m, { x: -0.36, y: 0 }, -38);
    const cadera = { x: mix(-0.08, -0.02, s) + respira(f, e) * 0.008, y: mix(0.8, 0.74, s) }, hombro = D(cadera, m.tronco, mix(2, -4, s));
    const rodilla = piernaIK(m, cadera, delante.tobillo, { x: 1, y: 0.3 });
    return armar(m, { ...delante, rodilla, cadera, hombro, ...brazoIK(m, hombro, enTronco(cadera, hombro, 0.04, -0.02), { x: -1, y: 0 }),
      lejos: { ...atras, rodilla: piernaIK(m, cadera, atras.tobillo, { x: 1, y: -0.2 }), ...brazoIK(m, hombro, enTronco(cadera, hombro, 0.04, -0.03), { x: -1, y: 0 }) } }, 0);
  }),
  /** Femoral de pie con el talón en el banco: la pierna estirada sobre el banco y el tronco se inclina con la espalda larga. */
  femoralBanco: () => sostener((s, m, f, e) => {
    const cuerpo = dePie(m, { pierna: 0, muslo: 0, tronco: mix(4, 42, s) + respira(f, e) * 1.5 }), { cadera, hombro } = cuerpo;
    const rodilla = D(cadera, m.muslo, 118), tobillo = D(rodilla, m.pierna, 118), p = pie(m, tobillo, 72);
    const banca = Math.min(p.talon.y, p.punta.y) - 0.005;
    return armar(m, { ...p, rodilla, cadera, hombro, ...brazoIK(m, hombro, alcanzar(m, hombro, mixP(rodilla, tobillo, mix(0, 0.35, s))), { x: 0, y: -1 }),
      lejos: { ...soloPierna(cuerpo), ...brazoIK(m, hombro, alcanzar(m, hombro, mixP(rodilla, tobillo, mix(0, 0.3, s))), { x: 0, y: -1 }) }, equipo: [banco({ x: p.talon.x - 0.12, y: banca }, { x: p.talon.x + 0.45, y: banca })] }, mix(10, 40, s));
  }),
  /** Glúteo cruzado sentado en el banco: un tobillo sobre la otra rodilla y el tronco se inclina adelante. */
  gluteoSentado: () => sostener((s, m, f, e) => {
    const lejos = sentado(m, { tronco: mix(-3, 34, s) + respira(f, e) * 1.5 }), { cadera, hombro } = lejos;
    const tobillo = mas(lejos.rodilla, 0.01, 0.07), rodilla = D(cadera, m.muslo * 0.78, 74);
    return armar(m, { ...pieDeLaPierna(m, rodilla, tobillo, -60), rodilla, cadera, hombro, ...brazoIK(m, hombro, mas(rodilla, 0, 0.03), { x: 0, y: -1 }),
      lejos: { ...soloPierna(lejos), ...brazoIK(m, hombro, alcanzar(m, hombro, mas(tobillo, 0.02, 0.02)), { x: 0, y: -1 }) }, equipo: asiento(cadera, 0, m) }, mix(0, 30, s));
  }),
  /** Gemelo en un escalón: las puntas en el borde y los talones bajan, con una mano apoyada. */
  gemeloEscalon: () => sostener((s, m, f, e) => {
    const alto = 0.18, p = pieDesdePunta(m, { x: 0.02, y: alto }, mix(0, 24, s) + respira(f, e) * 1.5);
    const rodilla = D(p.tobillo, m.pierna, 1), cadera = D(rodilla, m.muslo, -1), hombro = D(cadera, m.tronco, 2);
    const mano = alcanzar(m, hombro, { x: 0.5, y: hombro.y - 0.12 });
    return armar(m, { ...p, rodilla, cadera, hombro, ...brazoIK(m, hombro, mano, { x: 0, y: -1 }), lejos: { ...p, rodilla, ...brazosColgando(m, hombro) },
      equipo: [{ tipo: 'cajon', x1: -0.1, x2: 0.36, alto, capa: 'fondo' }, { tipo: 'poste', x: 0.56, y2: 1.8, capa: 'fondo' }] }, 0);
  }),
  /** Espalda baja: rodillas al pecho acostado, las manos bajo las rodillas. */
  rodillasPecho: () => sostener((s, m, f, e) => {
    const t = bocaArriba(m, { x: 0, y: 0.11 }, 1), ang = mix(8, -42, s) - respira(f, e) * 2;
    const rodilla = D(t.cadera, m.muslo, ang), tobillo = D(rodilla, m.pierna, mix(155, 104, s));
    return conCabeza(m, { ...pieDeLaPierna(m, rodilla, tobillo), ...t, rodilla, ...brazoIK(m, t.hombro, alcanzar(m, t.hombro, mixP(rodilla, tobillo, 0.22)), { x: -0.3, y: 1 }),
      lejos: { rodilla: mas(rodilla, 0.01, 0), ...pieDeLaPierna(m, mas(rodilla, 0.01, 0), mas(tobillo, 0.01, 0)) }, equipo: [{ tipo: 'colchoneta', x1: -1, x2: 0.7, capa: 'fondo' }] });
  }),
  /** Postura del niño: de rodillas, la cadera se sienta en los talones y los brazos quedan estirados adelante en el suelo. */
  nino: () => sostener((s, m, f, e) => {
    const rodilla = { x: 0, y: 0.05 }, tobillo = mas(rodilla, -m.pierna * 0.98, 0.04);
    const posar = t => { const cadera = D(rodilla, m.muslo, mix(-8, -62, t)); return { cadera, hombro: D(cadera, m.tronco, mix(80, 96, t)) }; };
    const { cadera, hombro } = posar(s), fin = posar(1), mano = { x: fin.hombro.x + largoBrazo(m) * 0.93, y: 0.04 }, r = respira(f, e) * 0.006;
    return conCabeza(m, { ...pie(m, tobillo, 175), rodilla, cadera, hombro: mas(hombro, 0, r), ...brazoIK(m, mas(hombro, 0, r), mano, { x: 0, y: 1 }),
      lejos: brazoIK(m, mas(hombro, 0, r), mas(mano, 0.01, 0), { x: 0, y: 1 }), equipo: [{ tipo: 'colchoneta', x1: -0.7, x2: 1, capa: 'fondo' }] }, 4);
  }),
};

// ── Calentamiento ─────────────────────────────────────────────────────────────────────────────────────────────
export const CALENTAMIENTOS = {
  /** Círculos de hombro: los brazos estirados dan vueltas grandes y lentas. */
  circulosHombro: () => ({ fases: RITMOS.circulos, pose(s, m) { const c = dePie(m, { pierna: 1 }), a = 180 + 360 * s; return armar(m, { ...c, ...brazoFK(m, c.hombro, a, a - 4), lejos: { ...c, ...brazoFK(m, c.hombro, a, a - 4) } }, 0); } }),
  /** Deslizamiento en pared: la espalda y los brazos apoyados, los brazos suben de W a Y. */
  deslizamientoPared: () => PASOS_FRENTE.deslizamientoPared(), // los brazos van pegados a la pared: se entiende de frente
  /** Empuje de omóplatos en pared: apoyado con los brazos estirados, el pecho se aleja de la pared. */
  serrato: () => ({ fases: RITMOS.extiende, pose(s, m) {
    // Las manos quedan fijas en la pared y los brazos estirados: al separar los omóplatos el tronco se aleja de la pared
    // unos centímetros (el cuerpo gira apenas sobre los tobillos) y el hombro queda donde estaba.
    const c0 = dePie(m, { pierna: 8, tronco: 12, x: -0.1 }), L = largoBrazo(m) * 0.97, mano = { x: c0.hombro.x + L, y: c0.hombro.y + 0.02 };
    const c = dePie(m, { pierna: mix(8, 4.5, s), tronco: 12, x: -0.1 }), hacia = { x: c.hombro.x - mano.x, y: c.hombro.y - mano.y }, d = Math.hypot(hacia.x, hacia.y);
    const hombro = { x: mano.x + (hacia.x / d) * L, y: mano.y + (hacia.y / d) * L };
    return armar(m, { ...c, hombro, ...brazoIK(m, hombro, mano, { x: 0, y: -1 }), equipo: [{ tipo: 'pared', x: mano.x + 0.04, capa: 'fondo', pared: true }] }, 6);
  } }),
  facePull: () => facePull({ banda: true }),
  /** Círculos de cadera de pie: la rodilla sube y dibuja un círculo hacia afuera. */
  circulosCadera: () => ({ fases: RITMOS.circulos, pose(s, m) {
    const c = dePie(m, { pierna: 1 }), muslo = 120 - 30 * Math.cos(s * Math.PI * 2), rodilla = D(c.cadera, m.muslo, 180 - muslo + 0), tobillo = D(rodilla, m.pierna, 180 - muslo + 75);
    return armar(m, { ...c, rodilla, ...pieDeLaPierna(m, rodilla, tobillo, 10), ...brazoFK(m, c.hombro, 150, 120), lejos: { ...c }, equipo: [{ tipo: 'pared', x: c.hombro.x + 0.62, capa: 'fondo' }] }, 0);
  } }),
  /** Movilidad de tobillo contra la pared: la rodilla avanza sobre la punta del pie sin levantar el talón. */
  tobillo: () => ({ fases: RITMOS.extiende, pose(s, m) {
    // Medio arrodillado: la rodilla de atrás en el suelo; la cadera queda a un muslo de cada rodilla.
    const delante = pie(m, { x: 0, y: m.tobillo }), rodilla = D(delante.tobillo, m.pierna, mix(8, 38, s)), atras = { x: -0.5, y: 0.06 };
    const cadera = ik(rodilla, atras, m.muslo, m.muslo, { x: 0, y: 1 }), hombro = D(cadera, m.tronco, 6), pared = delante.punta.x + 0.12;
    return armar(m, { ...delante, rodilla, cadera, hombro, ...brazoIK(m, hombro, { x: pared - 0.02, y: hombro.y }, { x: 0, y: -1 }), lejos: { ...pie(m, mas(atras, -m.pierna * 0.95, 0.04), 175), rodilla: atras }, equipo: [{ tipo: 'pared', x: pared, capa: 'fondo' }] }, 0);
  } }),
  bisagra: () => rumano({ carga: 'manos', baja: 55, pared: true }),
  flexionCodo: () => curl({ carga: 'mancuernas' }),
  /** Activación de dorsal con banda: los brazos estirados bajan desde adelante hasta los muslos. */
  dorsal: () => ({ fases: RITMOS.tira, pose(s, m) {
    const c = dePie(m, { pierna: 6, muslo: 10, tronco: 14 }), a = mix(52, 172, s), b = brazoFK(m, c.hombro, a, a - 4), ancla = { x: c.hombro.x + 0.9, y: 2.0 };
    return armar(m, { ...c, ...b, equipo: [{ tipo: 'banda', puntos: [b.mano, ancla], capa: 'fondo' }, { tipo: 'poste', x: ancla.x + 0.03, y2: 2.1, capa: 'fondo' }] }, 6);
  } }),
  /** Paso de banda sobre la cabeza: los brazos estirados pasan desde adelante hasta atrás por arriba. */
  pasoBanda: () => ({ fases: [F('Pasa', 2.2, 0, 1, { esfuerzo: false }), F('Atrás', 0.4, 1, 1), F('Vuelve', 2.2, 1, 0), F('Adelante', 0.4, 0, 0)], pose(s, m) { // movilidad: ida y vuelta al mismo ritmo
    const c = dePie(m, { pierna: 1 }), a = mix(168, -168, s), b = brazoFK(m, c.hombro, a, a);
    return armar(m, { ...c, ...b, equipo: [{ tipo: 'banda', puntos: [b.mano, mas(b.mano, 0.01, 0.01)], capa: 'frente' }] }, 0);
  } }),
  colgarse: colgado,
  /** Extensión terminal de rodilla con banda: la banda tira de la rodilla y la pierna se estira por completo. */
  rodillaBanda: () => ({ fases: RITMOS.extiende, pose(s, m) {
    const p = pie(m, { x: 0, y: m.tobillo }), rodilla = D(p.tobillo, m.pierna, mix(18, 0, s)), cadera = D(rodilla, m.muslo, -mix(22, 0, s)), hombro = D(cadera, m.tronco, mix(10, 2, s));
    const atras = dePie(m, { x: -0.3, pierna: -4 }), ancla = { x: 0.7, y: rodilla.y };
    return armar(m, { ...p, rodilla, cadera, hombro, ...brazoFK(m, hombro, 176, 170), lejos: { ...soloPierna(atras), rodilla: piernaIK(m, cadera, atras.tobillo, { x: 1, y: 0 }) }, equipo: [{ tipo: 'banda', puntos: [mas(rodilla, -0.06, 0), ancla], capa: 'frente' }, { tipo: 'poste', x: ancla.x + 0.03, y2: 0.9, capa: 'fondo' }] }, 0);
  } }),
  /** Movilidad de cuello: la cabeza baja y sube despacio, sin forzar. */
  cuello: () => PASOS_FRENTE.cuello(), // gira la cabeza a cada lado: se ve de frente
  /** Muñecas en cuatro apoyos: las palmas quietas bajo los hombros y el peso va unos centímetros adelante y vuelve. */
  muneca: () => ({
    fases: RITMOS.extiende,
    pose(s, m) {
      const rodilla = { x: 0, y: 0.05 }, tobillo = mas(rodilla, -m.pierna * 0.98, 0.04), largo = largoBrazo(m);
      const cadera0 = D(rodilla, m.muslo, 0), mano = { x: cadera0.x + Math.sqrt(m.tronco ** 2 - (0.035 + largo - cadera0.y) ** 2), y: 0.035 };
      const cadera = D(rodilla, m.muslo, mix(0, 11, s)), hombro = dosSegmentos(cadera, mano, m.tronco, largo - 1e-4, 1);
      return armar(m, { ...pie(m, tobillo, 175), rodilla, cadera, hombro, ...brazoIK(m, hombro, mano, { x: -1, y: 0 }), equipo: [{ tipo: 'colchoneta', x1: -0.7, x2: 0.9, capa: 'fondo' }] }, 100);
    },
  }),
  marcha: () => marcha(), // marcha suave en el lugar
  puente: () => hipThrust({ suelo: true, carga: 'ninguna' }),
  remoLiviano: () => remoInclinado({ carga: 'mancuernas' }),
};

// ── Glúteos y espalda baja ────────────────────────────────────────────────────────────────────────────────────
/** El pie de la pierna que se estira atrás: parte con el empeine en el suelo y, ya en alto, gira de a poco hasta empujar con el talón. */
const pieEnAlto = s => { const k = Math.min(1, Math.max(0, (s - 0.45) / 0.55)); return mix(-185, -52, k * k * (3 - 2 * k)); };
/** Ángulo del tronco en cuatro apoyos: con los brazos estirados las manos quedan justo en el suelo, no debajo de él. */
const CUATRO_APOYOS = m => (Math.acos((0.035 + largoBrazo(m) - 0.05 - m.muslo) / m.tronco) * 180) / Math.PI;
/** Patada de glúteo: de pie en polea o máquina (una pierna sostiene) o en cuatro apoyos en el suelo. */
export function patadaGluteo({ tipo = 'polea' } = {}) {
  return {
    fases: RITMOS.extiende,
    pose(s, m) {
      if (tipo === 'suelo') {
        const rodilla = { x: 0, y: 0.05 }, cadera = D(rodilla, m.muslo, 0), hombro = D(cadera, m.tronco, CUATRO_APOYOS(m)), tobillo = mas(rodilla, -m.pierna * 0.98, 0.04);
        const sube = 1 - (1 - s) ** 2, rodC = D(cadera, m.muslo, mix(180, 262, sube)), tobC = D(rodC, m.pierna, mix(268, 262, sube)); // la rodilla se despega rápido del suelo
        const tobAhora = s < 0.2 ? mixP(tobillo, tobC, s / 0.2) : tobC;
        return { ...pie(m, tobAhora, pieEnAlto(s)), rodilla: rodC, cadera, hombro, ...brazoFK(m, hombro, 180, 180), lejos: { rodilla, ...pie(m, tobillo, 175) }, equipo: [{ tipo: 'colchoneta', x1: -0.7, x2: 0.9, capa: 'fondo' }], ...cabeza(m, hombro, 96) };
      }
      const apoyo = dePie(m, { pierna: 4, muslo: 18, tronco: 30 }), { cadera, hombro } = apoyo;
      const muslo = mix(166, 212, s), rodilla = D(cadera, m.muslo, muslo), tobillo = D(rodilla, m.pierna, tipo === 'maquina' ? muslo + 70 : muslo + mix(48, 4, s)); // la rodilla parte doblada y el pie no toca el suelo
      const p = pieDeLaPierna(m, rodilla, tobillo, tipo === 'maquina' ? 70 : -30); // en polea, la punta hacia la tibia
      const equipo = tipo === 'maquina' ? [{ tipo: 'rodillo', centro: mas(p.talon, -0.03, 0.02), capa: 'frente' }, { tipo: 'poste', x: hombro.x + 0.32, y2: 1.3, capa: 'fondo' }] : [{ tipo: 'poste', x: hombro.x + 0.4, y2: 1.9, capa: 'fondo' }, { tipo: 'capsula', a: mas(hombro, 0.4, -0.12), b: mas(hombro, 0.32, -0.12), ancho: 0.035, color: 'estructura', capa: 'fondo' }, ...cable({ x: hombro.x + 0.36, y: 0.12 }, mas(tobillo, 0.02, -0.02))]; // las manos se afirman en la torre de la polea
      return armar(m, { ...p, rodilla, cadera, hombro, ...brazoIK(m, hombro, mas(hombro, 0.32, -0.12)), lejos: { ...apoyo }, equipo }, 20);
    },
  };
}

/** Hiperextensión a 45 grados: las piernas fijas y el tronco sube desde colgando hasta alinearse con ellas. */
export function hiperextension() {
  return {
    fases: RITMOS.sube,
    pose(s, m) {
      const tobillo = { x: -0.62, y: 0.24 }, dir = 45, rodilla = D(tobillo, m.pierna, dir), cadera = D(rodilla, m.muslo, dir), hombro = D(cadera, m.tronco, mix(168, dir, s));
      const abajo = { x: 0.075, y: -0.075 }; // el apoyo va bajo los muslos, del lado del cuádriceps
      const apoyo = { tipo: 'banco', a: mas(D(rodilla, 0.05, dir), abajo.x, abajo.y), b: mas(D(cadera, 0.05, dir), abajo.x, abajo.y), patas: false, capa: 'fondo' };
      const centro = mixP(apoyo.a, apoyo.b, 0.5);
      return armar(m, { ...pie(m, tobillo, dir - 90), rodilla, cadera, hombro, ...brazoIK(m, hombro, enTronco(cadera, hombro, m.tronco * 0.8, 0.14), enDireccionTronco(cadera, hombro, -0.3, 1)), equipo: [{ tipo: 'poste', x: centro.x, y2: centro.y, capa: 'fondo' }, apoyo, { tipo: 'plataforma', a: mas(tobillo, -0.05, -0.1), b: mas(tobillo, 0.16, -0.1), capa: 'fondo' }, { tipo: 'poste', x: tobillo.x + 0.05, y2: tobillo.y - 0.1, capa: 'fondo' }] }, angulo(cadera, hombro) * 0.9);
    },
  };
}

/** Dragon flag: hombros en el banco y el cuerpo recto baja como una tabla. */
export function dragonFlag() {
  return {
    fases: RITMOS.bajaSube,
    pose(s, m) {
      const hombro = { x: -0.6, y: 0.56 }, th = R(mix(70, 14, s)), dir = { x: Math.cos(th), y: Math.sin(th) };
      const punto = d => ({ x: hombro.x + dir.x * d, y: hombro.y + dir.y * d });
      const cadera = punto(m.tronco), rodilla = punto(m.tronco + m.muslo), tobillo = punto(m.tronco + m.muslo + m.pierna);
      return { ...pieDeLaPierna(m, rodilla, tobillo, -20), rodilla, cadera, hombro, ...brazoIK(m, hombro, { x: -0.98, y: 0.5 }, { x: 0, y: 1 }), equipo: [banco({ x: -1.05, y: 0.45 }, { x: 0.1, y: 0.45 })], ...cabezaApoyada(m, hombro, 0.47) }; // la cabeza queda en el banco, no debajo de él
    },
  };
}

/** Elevación de piernas en el suelo (rectas o con las rodillas dobladas). */
export function elevacionPiernasSuelo({ rodillas = false } = {}) {
  return {
    fases: RITMOS.sube,
    pose(s, m) {
      const t = bocaArriba(m, { x: 0, y: 0.11 }, 2), muslo = mix(86, rodillas ? -8 : 4, s), rodilla = D(t.cadera, m.muslo, muslo), tobillo = D(rodilla, m.pierna, rodillas ? mix(88, 90, s) : muslo);
      return conCabeza(m, { ...pieDeLaPierna(m, rodilla, tobillo, -10), ...t, rodilla, ...brazoFK(m, t.hombro, 92, 92), equipo: [{ tipo: 'colchoneta', x1: -1, x2: 1.1, capa: 'fondo' }] });
    },
  };
}

// ── Un solo lado ──────────────────────────────────────────────────────────────────────────────────────────────
/**
 * La versión a un brazo de una animación: el brazo de este lado hace el movimiento y el del otro lado descansa. donde:
 * 'costado' (cuelga junto al cuerpo o se apoya en la cadera), 'muslo' (la mano sobre el muslo, sentado) o 'apoyo' (en el
 * mismo apoyo que el otro brazo, como el cojín del predicador).
 */
function aUnBrazo(anim, donde = 'costado') {
  return {
    ...anim,
    pose(s, m, fase, enFase) {
      const p = anim.pose(s, m, fase, enFase), base = anim.pose(0, m, fase, 0);
      const mano = donde === 'muslo' ? mixP(p.cadera, p.rodilla, 0.7) : donde === 'apoyo' ? base.mano : null;
      const brazo = mano ? brazoIK(m, p.hombro, mas(mano, 0, donde === 'muslo' ? 0.08 : 0), { x: 0.3, y: -1 }) : brazoIK(m, p.hombro, enTronco(p.cadera, p.hombro, 0.02, 0.05), { x: -0.2, y: -1 });
      return { ...p, lejos: { ...(p.lejos || {}), ...brazo } };
    },
  };
}
/** La prensa a una pierna: la otra descansa doblada, con el pie fuera de la plataforma. */
function aUnaPierna(anim) {
  return {
    ...anim,
    pose(s, m, fase, enFase) {
      const p = anim.pose(s, m, fase, enFase), rodilla = D(p.cadera, m.muslo, 58), tobillo = D(rodilla, m.pierna, 168);
      return { ...p, lejos: { ...(p.lejos || {}), rodilla, ...pieDeLaPierna(m, rodilla, tobillo, 20) } };
    },
  };
}

/** Máquinas de rodilla a una pierna: la otra se queda donde parte el movimiento. */
function otraPiernaQuieta(anim) {
  return {
    ...anim,
    pose(s, m, fase, enFase) {
      const p = anim.pose(s, m, fase, enFase), base = anim.pose(0, m, fase, 0);
      return { ...p, lejos: { ...(p.lejos || {}), ...soloPierna(base) } };
    },
  };
}

// ── Qué animación tiene cada ejercicio del catálogo ──────────────────────────────────────────────────────────
const MAPA = {
  sentadilla_barra: () => sentadilla(), sentadilla_smith: () => sentadilla({ smith: true }), sentadilla_mancuernas: () => sentadilla({ carga: 'lados' }),
  sentadilla_corporal: () => sentadilla({ carga: 'libre' }), sentadilla_cajon_barra: () => sentadilla({ cajon: true, profundidad: 88 }), sentadilla_goblet: () => sentadilla({ carga: 'frente' }),
  sentadilla_zercher: () => sentadilla({ carga: 'zercher' }), sentadilla_hack: () => hack(),
  prensa: () => prensa(), prensa_horizontal: () => prensa({ angulo: 0 }), prensa_unilateral: () => aUnaPierna(prensa()),
  bulgara_mancuernas: () => estocada({ trasero: 'banco', carga: 'mancuernas' }), bulgara: () => estocada({ trasero: 'banco' }), bulgara_smith: () => estocada({ trasero: 'banco', carga: 'barra', smith: true }),
  step_up: () => stepUp(), step_up_mancuernas: () => stepUp({ carga: 'mancuernas' }),
  zancadas_caminando: () => zancadasCaminando({ carga: 'mancuernas' }), zancadas_corporal: () => zancadasCaminando(),
  extension_cuadriceps: () => extensionCuadriceps(),
  peso_muerto_rumano_barra: () => rumano(), peso_muerto_rumano_smith: () => rumano({ smith: true }), peso_muerto_rumano_mancuernas: () => rumano({ carga: 'mancuernas' }),
  peso_muerto_barra: () => pesoMuerto(), peso_muerto_smith: () => pesoMuerto({ smith: true }), buenos_dias: () => buenosDias(), swing_kettlebell: () => swing(),
  hip_thrust_barra: () => hipThrust(), hip_thrust_maquina: () => hipThrust({ carga: 'maquina' }), hip_thrust_smith: () => hipThrust({ smith: true }),
  puente_gluteo: () => hipThrust({ suelo: true, carga: 'ninguna' }), hiperextension_gluteo: () => hiperextension(),
  patada_gluteo_maquina: () => patadaGluteo({ tipo: 'maquina' }), patada_gluteo_polea: () => patadaGluteo(), patada_gluteo_suelo: () => patadaGluteo({ tipo: 'suelo' }),
  extension_lumbar_maquina: () => extensionLumbar(),
  curl_femoral_acostado: () => curlFemoral(), curl_femoral_sentado: () => curlFemoral({ tipo: 'sentado' }), curl_femoral_de_pie: () => curlFemoral({ tipo: 'pie' }),
  pantorrilla_maquina: () => pantorrilla({ maquina: true }), pantorrilla_prensa: () => prensa({ pantorrilla: true }), pantorrilla_de_pie: () => pantorrilla(),
  press_banca_barra: () => pressBanco(), press_banca_mancuernas: () => pressBanco({ carga: 'mancuernas' }),
  press_inclinado_barra: () => pressBanco({ inclinacion: 32 }), press_inclinado_mancuernas: () => pressBanco({ carga: 'mancuernas', inclinacion: 32 }),
  press_pecho_maquina: () => pressMaquina(), press_pecho_inclinado_maquina: () => pressMaquina({ inclinado: true }), press_pecho_isolateral: () => pressMaquina(), press_inclinado_isolateral: () => pressMaquina({ inclinado: true }), press_declinado_isolateral: () => pressMaquina({anguloSalida:-12}),
  flexiones: () => flexion(), flexiones_inclinadas: () => flexion({ manos: 0.45 }),
  fondos: () => fondos(), fondos_asistidos: () => fondos({ asistido: true }), fondos_lastre: () => fondos({ lastre: true }), fondos_triceps: () => fondos({ inclinacion: 4 }),
  fondos_banco: () => fondoBanco(),
  triceps_polea: () => triceps(), triceps_polea_unilateral: () => aUnBrazo(triceps()), triceps_cuerda: () => triceps(),
  triceps_sobre_cabeza: () => triceps({ tipo: 'sobreCabeza' }), triceps_sobre_cabeza_unilateral: () => aUnBrazo(triceps({ tipo: 'sobreCabeza' })),
  triceps_mancuerna: () => triceps({ tipo: 'sobreCabeza', carga: 'mancuerna' }), triceps_mancuerna_unilateral: () => aUnBrazo(triceps({ tipo: 'sobreCabeza', carga: 'mancuerna' })),
  triceps_maquina: () => triceps({ tipo: 'maquina' }), rompecraneos: () => triceps({ tipo: 'rompecraneos' }),
  press_militar_barra: () => pressVertical(), press_militar_sentado_barra: () => pressVertical({ sentado: true }),
  press_hombro_smith: () => pressVertical({ sentado: true, smith: true }), press_hombro_sentado_smith: () => pressVertical({ sentado: true, smith: true }), press_hombro_de_pie_smith: () => pressVertical({ smith: true }),
  press_hombro_mancuernas: () => pressVertical({ sentado: true, carga: 'mancuernas' }), press_hombro_sentado_mancuernas: () => pressVertical({ sentado: true, carga: 'mancuernas' }),
  press_hombro_de_pie_mancuernas: () => pressVertical({ carga: 'mancuernas' }), press_hombro_maquina: () => pressVertical({ sentado: true, carga: 'maquina' }), press_hombro_isolateral: () => pressVertical({ sentado: true, carga: 'maquina' }), press_arnold: () => pressVertical({ sentado: true, carga: 'arnold' }),
  elevaciones_frontales: () => elevacionFrontal(), face_pull: () => facePull(),
  jalon_polea: () => jalon(), jalon_maquina: () => tironPalanca(), jalon_isolateral: () => tironPalanca(), remo_alto_isolateral: () => tironPalanca({remo:true}), jalon_agarre_cerrado: () => jalon({agarre:'neutro'}),
  dominadas: () => dominada(), dominadas_asistidas: () => dominada({ asistida: true }), dominadas_banda: () => dominada({ banda: true }), dominadas_lastre: () => dominada({ lastre: true }),
  dominadas_supinas: () => dominada({ agarre: 'supino' }), dominadas_supinas_lastre: () => dominada({ lastre: true, agarre: 'supino' }), dominadas_supinas_asistidas: () => dominada({ asistida: true, agarre: 'supino' }), dominadas_escapulares: () => dominada({ escapular: true }),
  remo_maquina: () => remoSentado({ maquina: true }), remo_maquina_cable: () => remoSentado({ maquina: true }), remo_polea: () => remoSentado(), remo_polea_un_brazo: () => aUnBrazo(remoSentado(), 'muslo'),
  remo_isolateral: () => remoSentado({ maquina: true }), remo_isolateral_discos: () => remoSentado({ maquina: true }), remo_isolateral_bajo: () => remoSentado({ maquina: true, trayecto: 'bajo' }),
  remo_inclinado_maquina: () => remoApoyado(),
  remo_barra: () => remoInclinado(), remo_pendlay: () => remoInclinado({ tronco: 78, rodillas: 4, suelo: true }), remo_smith: () => remoInclinado({ smith: true }), remo_banda: () => remoBanda(),
  remo_mancuerna: () => remoUnBrazo(), remo_landmine: () => remoInclinado({ tronco: 45, carga: 'landmine' }), remo_invertido: () => remoInvertido(), remo_suspension: () => remoInvertido({ suspension: true }),
  encogimientos: () => encogimiento(),
  curl_mancuernas: () => curl({ carga: 'mancuernas' }), curl_barra: () => curl(), curl_barra_ez: () => curl(), curl_polea: () => curl({ carga: 'polea' }), curl_maquina: () => curl({ tipo: 'predicador', carga: 'maquina' }),
  curl_martillo: () => curl({ carga: 'mancuernas', agarre: 'neutro' }), curl_predicador_barra: () => curl({ tipo: 'predicador' }), curl_predicador_ez: () => curl({ tipo: 'predicador' }),
  curl_predicador_mancuerna: () => curl({ tipo: 'predicador', carga: 'mancuernas' }), curl_predicador_maquina: () => curl({ tipo: 'predicador', carga: 'maquina' }), curl_predicador_maquina_unilateral: () => aUnBrazo(curl({ tipo: 'predicador', carga: 'maquina' }), 'apoyo'),
  curl_inclinado: () => curl({ tipo: 'inclinado', carga: 'mancuernas' }), curl_tras_espalda: () => curl({ tipo: 'tras', carga: 'polea' }),
  curl_muneca: () => muneca(), extension_muneca_barra: () => muneca({ extension: true }),
  caminata_granjero: () => marcha({ granjero: true }), colgarse: () => colgado(),
  crunch: () => abdominal(), crunch_maquina: () => abdominal({ tipo: 'maquina' }), crunch_lastre: () => abdominal({ lastre: true }), crunch_declinado: () => abdominal({ tipo: 'declinado' }),
  crunch_polea: () => abdominal({ tipo: 'polea' }), crunch_bicicleta: () => abdominal({ tipo: 'bicicleta' }), crunch_inverso: () => abdominal({ tipo: 'inverso' }), abdominal_completo: () => abdominal({ tipo: 'completo' }),
  navaja: () => abdominal({ tipo: 'navaja' }), v_up: () => abdominal({ tipo: 'navaja' }), codo_rodilla: () => abdominal({ tipo: 'bicicleta' }), tocar_pies: () => abdominal({ tipo: 'tocarPies' }), hollow_rock: () => abdominal({ tipo: 'hollow' }),
  dragon_flag: () => dragonFlag(), elevacion_rodillas_colgado: () => elevacionRodillas(), elevacion_rodillas_paralelas: () => elevacionRodillas({ paralelas: true }),
  elevacion_piernas_paralelas: () => elevacionRodillas({ paralelas: true, piernasRectas: true }), elevacion_rodillas_suelo: () => elevacionPiernasSuelo({ rodillas: true }), elevacion_piernas_suelo: () => elevacionPiernasSuelo(),
  plancha: () => plancha(), plancha_rodillas: () => plancha({ rodillas: true }), dead_bug: () => bichoMuerto(), rueda_abdominal: () => ruedaAbdominal(), bird_dog: () => birdDog(),
  marcha: () => marchaSuelo(), puente_marcha: () => hipThrust({ suelo: true, carga: 'ninguna', marcha: true }),
  escaladora: () => escaladora(), trotadora: () => marcha({ cinta: true }), caminata: () => marcha(), caminata_inclinada: () => marcha({ cinta: true, inclinacion: 8 }), trote: () => marcha({ correr: true }),
  respiracion_90_90: () => respiracion9090(),
  // Agregados el 6 de diciembre de 2026.
  sentadilla_frontal_barra: () => sentadilla({ carga: 'frontal', tobillo: 34 }),
  sentadilla_hack_pies_juntos: () => hack(),
  power_squat_maquina: () => sentadillaPalanca(false),
  sentadilla_pendulo: () => sentadillaPalanca(true),
  sentadilla_cinturon: () => sentadilla({ carga: 'cinturon' }),
  extension_cuadriceps_unilateral: () => otraPiernaQuieta(extensionCuadriceps()),
  zancadas_mancuernas: () => zancada(true),
  zancadas_atras_mancuernas: () => zancada(false),
  zancadas_atras_smith: () => zancada(false, true),
  pull_through_polea: () => rumano({ carga: 'polea', baja: 62 }),
  curl_femoral_unilateral: () => otraPiernaQuieta(curlFemoral()),
  pantorrilla_sentado: () => pantorrillaSentado(),
  press_banca_smith: () => pressBanco({ smith: true }),
  press_inclinado_smith: () => pressBanco({ inclinacion: 32, smith: true }),
  // La máquina de palancas, 26 de diciembre de 2026.
  peso_muerto_rumano_palancas: () => rumano({ carga: 'palancas' }), peso_muerto_palancas: () => pesoMuerto({ conPalancas: true }),
  sentadilla_palancas: () => sentadilla({ carga: 'palancas' }), zancadas_palancas: () => zancada(false, false, true),
  fondos_banda: () => fondos({ banda: true }), fondos_triceps_lastre: () => fondos({ inclinacion: 4, lastre: true }),
  fondos_triceps_asistidos: () => fondos({ inclinacion: 4, asistido: true }),
  press_banca_cerrado: () => pressBanco({ cerrado: true }),
  triceps_isolateral_maquina: () => triceps({ tipo: 'maquina' }),
  jalon_supino: () => jalon({ agarre: 'supino' }),
  jalon_neutro: () => jalon({ agarre: 'neutro' }),
  pullover_polea: () => pulloverPolea(),
  jalon_escapular: () => jalon({ escapular: true }),
  dominadas_neutras: () => dominada({ agarre: 'neutro' }),
  dominadas_neutras_asistidas: () => dominada({ asistida: true, agarre: 'neutro' }),
  dominadas_escapulares_asistidas: () => dominada({ asistida: true, escapular: true }),
  remo_polea_ancho: () => remoSentado({ agarre: 'ancho' }),
  remo_polea_v: () => remoSentado({ agarre: 'v' }),
  remo_inclinado_mancuernas: () => remoInclinado({ carga: 'mancuernas' }),
  remo_t: () => remoInclinado({ tronco: 45, carga: 'landmine' }),
  encogimientos_barra: () => encogimiento({ carga: 'barra' }),
  curl_polea_un_brazo: () => aUnBrazo(curl({ carga: 'polea' })),
  curl_martillo_cuerda: () => curl({ carga: 'polea' }),
  curl_muneca_polea: () => muneca({ polea: true }),
  curl_inverso_barra: () => curl(),
  elevacion_piernas_colgado: () => elevacionRodillas({ piernasRectas: true }),
  // Máquinas agregadas el 6 de diciembre de 2026.
  press_super_inclinado_isolateral: () => pressMaquina({anguloSalida:65}),
  press_ancho_isolateral: () => pressMaquina({ancho:true}),
  fondos_maquina: () => fondosMaquina(),
  jalon_ancho_isolateral: () => tironPalanca({ancho:true}),
  pullover_maquina: () => pulloverMaquina(),
  remo_dy_isolateral: () => remoSentado({ maquina: true, trayecto: 'dy' }),
  remo_t_maquina: () => remoApoyado(),
  encogimientos_maquina: () => encogimiento({ carga: 'maquina' }),
  curl_elevado_maquina: () => curl({ tipo: 'elevado', carga: 'maquina' }),
  curl_femoral_rodillas: () => curlFemoral({ tipo: 'rodillas' }),
  extension_cuadriceps_reclinado: () => extensionCuadriceps({ respaldo: -38 }),
  hip_thrust_de_pie_maquina: () => hipThrustDePie(),
  ...FRENTE,
};

/** Ejercicios del catálogo que todavía no tienen animación (quedan con su ilustración). Hoy, ninguno. */
export const PENDIENTES = {};

const cache = new Map();
/** La animación de un ejercicio del catálogo, o null si todavía no tiene (PENDIENTES). */
export function animacionDe(id) {
  if (!MAPA[id]) return null;
  if (!cache.has(id)) cache.set(id, MAPA[id]());
  return cache.get(id);
}
export const idsConAnimacion = () => Object.keys(MAPA);

// Pasos de calentamiento y estiramientos, por su nombre (vienen del plan, del tablero o del calentamiento de la sesión).
// Estos se reconocen por el nombre aunque vengan como ensayo de un ejercicio: su movimiento es otro.
// El tercer dato, si está, es el ejercicio del catálogo que tiene ese mismo movimiento (ejercicioDelPaso).
const PASOS_PRIMERO = [[/dominadas escapulares/i, () => dominada({ escapular: true }), 'dominadas_escapulares']];
const PASOS = [
  // Las variantes de estiramiento van primero: algunas nombran un músculo que otro paso también nombra (aductores, dorsal).
  [/manos entrelazadas atr[aá]s/i, () => ESTIRAMIENTOS.manosAtras()], [/palma hacia arriba/i, () => ESTIRAMIENTOS.antebrazo()],
  [/de rodillas frente al banco/i, () => ESTIRAMIENTOS.tricepsBanco()], [/dorsal tomado de un poste/i, () => ESTIRAMIENTOS.dorsalPoste()],
  [/hombro cruzado/i, () => PASOS_FRENTE.hombroCruzado()], [/empeine en el banco/i, () => ESTIRAMIENTOS.sofa()],
  [/tal[oó]n en el banco/i, () => ESTIRAMIENTOS.femoralBanco()], [/gl[uú]teo cruzado/i, () => ESTIRAMIENTOS.gluteoSentado()],
  [/zancada de pie/i, () => ESTIRAMIENTOS.zancadaDePie()], [/gemelo en un escal[oó]n/i, () => ESTIRAMIENTOS.gemeloEscalon()],
  [/zancada lateral/i, () => PASOS_FRENTE.aductorLateral()], [/rodillas al pecho/i, () => ESTIRAMIENTOS.rodillasPecho()],
  [/postura del ni[ñn]o/i, () => ESTIRAMIENTOS.nino()],
  [/dead bug/i, () => bichoMuerto(), 'dead_bug'], [/cardio suave/i, () => CALENTAMIENTOS.marcha()],
  [/c[ií]rculos de hombro/i, () => CALENTAMIENTOS.circulosHombro()], [/deslizamiento en pared/i, () => CALENTAMIENTOS.deslizamientoPared()],
  [/om[oó]platos|serrato/i, () => CALENTAMIENTOS.serrato()], [/face pull/i, () => CALENTAMIENTOS.facePull()], [/c[ií]rculos de cadera/i, () => CALENTAMIENTOS.circulosCadera()],
  [/tobillo/i, () => CALENTAMIENTOS.tobillo()], [/bisagra/i, () => CALENTAMIENTOS.bisagra()], [/flexi[oó]n y extensi[oó]n de codo/i, () => CALENTAMIENTOS.flexionCodo()],
  [/activaci[oó]n de dorsal/i, () => CALENTAMIENTOS.dorsal()], [/paso de banda/i, () => CALENTAMIENTOS.pasoBanda()], [/terminal de rodilla/i, () => CALENTAMIENTOS.rodillaBanda()],
  [/movilidad de cuello/i, () => CALENTAMIENTOS.cuello()], [/marcha|bicicleta o caminata|caminata suave/i, () => CALENTAMIENTOS.marcha()], [/puente de gl[uú]teo/i, () => CALENTAMIENTOS.puente(), 'puente_gluteo'],
  [/colgarse|colgado/i, () => colgado(), 'colgarse'],
  [/pectoral/i, () => ESTIRAMIENTOS.pectoral()], [/flexor de cadera/i, () => ESTIRAMIENTOS.flexorCadera()], [/gl[uú]teo.*figura|figura.?4/i, () => ESTIRAMIENTOS.gluteo()],
  [/isquiotibiales/i, () => ESTIRAMIENTOS.isquiotibiales()], [/aductor|mariposa/i, () => ESTIRAMIENTOS.aductor()], [/cu[aá]driceps/i, () => ESTIRAMIENTOS.cuadriceps()],
  [/pantorrilla/i, () => ESTIRAMIENTOS.pantorrilla()], [/b[ií]ceps y antebrazo/i, () => ESTIRAMIENTOS.biceps()], [/tr[ií]ceps sobre la cabeza/i, () => ESTIRAMIENTOS.triceps()],
  // Vistos de frente: giran o van hacia el costado.
  [/tor[aá]cica/i, () => PASOS_FRENTE.toracica()], [/90\s*\/\s*90 de cadera/i, () => PASOS_FRENTE.cadera9090()], [/rotaci[oó]n externa/i, () => PASOS_FRENTE.rotacionExterna()],
  [/cuello y trapecio/i, () => PASOS_FRENTE.cuelloTrapecio()], [/mu[ñn]eca/i, () => CALENTAMIENTOS.muneca()],
];
// Pasos de calentamiento que son un ejercicio del catálogo con otra dosis: usan su animación y sus músculos (Francisco, 5
// de diciembre de 2026: "sentadilla goblet mal explicado, sin animaciones"). Van después de PASOS: un estiramiento con el
// mismo nombre gana.
const PASOS_EJERCICIO = [
  [/sentadilla goblet/i, 'sentadilla_goblet'], [/sentadilla (con tu peso|profunda)/i, 'sentadilla_corporal'],
  [/zancada larga/i, 'zancadas_corporal'], [/buenos d[ií]as/i, 'buenos_dias'], [/elevaciones? de tal[oó]n/i, 'pantorrilla_de_pie'],
  [/flexiones inclinadas/i, 'flexiones_inclinadas'], [/^flexiones/i, 'flexiones'], [/remo invertido/i, 'remo_invertido'],
  [/remo con banda/i, 'remo_banda'], [/saltos de tijera|saltos suaves/i, 'saltos_tijera'],
];
const ejercicioDePaso = nombre => PASOS_EJERCICIO.find(([re]) => re.test(nombre))?.[1] || null;
const cachePasos = new Map();
/** El ejercicio del catálogo que se ve en un paso, en el mismo orden que animacionDePaso, o null si el movimiento es propio
 *  del calentamiento o del estiramiento. Con él la app sabe si ya tiene su figura 3D (app/animacion-ui.js). */
export function ejercicioDelPaso(paso) {
  const nombre = typeof paso === 'string' ? paso : paso?.name || '';
  const ej = typeof paso === 'object' && (paso?.agregar_id || String(paso?.clave || '').replace(/^(ensayo|aprox):/, ''));
  const primero = PASOS_PRIMERO.find(([re]) => re.test(nombre));
  if (primero) return primero[2];
  if (ej && MAPA[ej]) return ej;
  if (!nombre) return null;
  const propio = PASOS.find(([re]) => re.test(nombre));
  return propio ? propio[2] || null : ejercicioDePaso(nombre);
}
/** La animación de un paso de calentamiento o estiramiento, por su nombre; null si no tiene. Los ensayos y las aproximaciones usan la del ejercicio. */
export function animacionDePaso(paso) {
  const nombre = typeof paso === 'string' ? paso : paso?.name || '';
  const ej = typeof paso === 'object' && (paso.agregar_id || String(paso.clave || '').replace(/^(ensayo|aprox):/, ''));
  const primero = PASOS_PRIMERO.findIndex(([re]) => re.test(nombre));
  if (primero >= 0) { const k = `primero:${primero}`; if (!cachePasos.has(k)) cachePasos.set(k, PASOS_PRIMERO[primero][1]()); return cachePasos.get(k); }
  if (ej && MAPA[ej]) return animacionDe(ej);
  if (!nombre) return null;
  const [, crear] = PASOS.find(([re]) => re.test(nombre)) || [];
  if (!crear) { const id = ejercicioDePaso(nombre); return id && MAPA[id] ? animacionDe(id) : null; }
  const clave = PASOS.findIndex(([re]) => re.test(nombre));
  if (!cachePasos.has(clave)) cachePasos.set(clave, crear());
  return cachePasos.get(clave);
}

// Músculos de cada paso de calentamiento o estiramiento, para la figura anatómica: en los estiramientos, los que se
// estiran; en los calentamientos, los que se mueven o activan. No están en el catálogo de ejercicios: es lo que dice cada
// paso, pensado para que un kinesiólogo lo revise (docs/55-revision-animaciones.md). Mismo orden de búsqueda que PASOS.
const MUSCULOS_PASOS = [
  [/manos entrelazadas atr[aá]s/i, ['pecho'], ['hombro']], [/palma hacia arriba/i, ['antebrazo', 'biceps'], []],
  [/de rodillas frente al banco/i, ['triceps', 'espalda'], []], [/dorsal tomado de un poste/i, ['espalda'], ['triceps']],
  [/hombro cruzado/i, ['hombro'], ['trapecio']], [/empeine en el banco/i, ['cuadriceps'], []],
  [/tal[oó]n en el banco/i, ['femoral'], ['pantorrilla']], [/gl[uú]teo cruzado/i, ['gluteo'], []],
  [/zancada de pie/i, [], ['cuadriceps']], [/gemelo en un escal[oó]n/i, ['pantorrilla'], []],
  [/zancada lateral/i, ['aductor_abductor'], []], [/rodillas al pecho/i, ['erectores'], ['gluteo']],
  [/postura del ni[ñn]o/i, ['erectores', 'espalda'], []], [/dorsal colgado/i, ['espalda'], ['antebrazo']],
  [/dominadas escapulares/i, ['espalda'], ['trapecio', 'antebrazo']], [/dead bug/i, ['core'], ['erectores']], [/cardio suave/i, [], ['cuadriceps', 'gluteo', 'pantorrilla']],
  [/c[ií]rculos de hombro/i, ['hombro'], ['trapecio']], [/deslizamiento en pared/i, ['trapecio'], ['hombro']],
  [/om[oó]platos|serrato/i, [], ['hombro', 'trapecio', 'pecho']], [/face pull/i, ['hombro'], ['trapecio']],
  [/c[ií]rculos de cadera/i, ['gluteo'], ['aductor_abductor']], [/tobillo/i, ['pantorrilla'], []], [/bisagra/i, ['femoral', 'gluteo'], ['erectores']],
  [/flexi[oó]n y extensi[oó]n de codo/i, ['biceps', 'triceps'], []], [/activaci[oó]n de dorsal/i, ['espalda'], ['triceps']],
  [/paso de banda/i, ['hombro'], ['pecho']], [/terminal de rodilla/i, ['cuadriceps'], []], [/movilidad de cuello/i, ['trapecio'], []],
  [/marcha|bicicleta o caminata|caminata suave/i, [], ['cuadriceps', 'gluteo', 'pantorrilla']], [/puente de gl[uú]teo/i, ['gluteo'], ['femoral']],
  [/colgarse|colgado/i, ['antebrazo'], ['espalda']],
  [/pectoral/i, ['pecho'], ['hombro']], [/flexor de cadera/i, [], ['cuadriceps']], [/gl[uú]teo.*figura|figura.?4/i, ['gluteo'], []],
  [/isquiotibiales/i, ['femoral'], []], [/aductor|mariposa/i, ['aductor_abductor'], []], [/cu[aá]driceps/i, ['cuadriceps'], []],
  [/pantorrilla/i, ['pantorrilla'], []], [/b[ií]ceps y antebrazo/i, ['biceps', 'antebrazo'], []], [/tr[ií]ceps sobre la cabeza/i, ['triceps'], []],
  [/tor[aá]cica/i, [], ['espalda', 'core']], [/90\s*\/\s*90 de cadera/i, ['gluteo'], ['aductor_abductor']], [/rotaci[oó]n externa/i, ['hombro'], []],
  [/cuello y trapecio/i, ['trapecio'], []], [/mu[ñn]eca/i, ['antebrazo'], []],
];
/**
 * El catálogo junta aductores y abductores en "aductor_abductor". Para pintar el que corresponde: 'abductor' en los que
 * separan la pierna (abductora, caminata lateral, plancha lateral) y 'aductor' en el resto (aductora, sentadillas, prensa,
 * donde trabaja el aductor mayor).
 */
export const zonaCadera = ej => (ej?.patron === 'abduccion' || ej?.patron === 'core_estabilidad' ? 'abductor' : 'aductor');

/**
 * Los músculos que se pintan en la animación de un paso: { primarios, secundarios }. Si el paso es un ejercicio del
 * catálogo (un ensayo, una aproximación o uno agregado), los del ejercicio, con "ejercicio(id)"; si no, los del paso.
 * Un paso sin músculos conocidos queda sin rojo.
 */
export function musculosDePaso(paso, ejercicio = () => null) {
  const nombre = typeof paso === 'string' ? paso : paso?.name || '';
  const id = typeof paso === 'object' && (paso.agregar_id || String(paso.clave || '').replace(/^(ensayo|aprox):/, ''));
  const ej = id && MAPA[id] && !PASOS_PRIMERO.some(([re]) => re.test(nombre)) ? ejercicio(id) : null;
  if (ej) return { primarios: ej.musculos_primarios || [], secundarios: ej.musculos_secundarios || [], cadera: zonaCadera(ej) };
  const fila = MUSCULOS_PASOS.find(([re]) => re.test(nombre));
  const comoEj = !fila && ejercicioDePaso(nombre) ? ejercicio(ejercicioDePaso(nombre)) : null;
  if (comoEj) return { primarios: comoEj.musculos_primarios || [], secundarios: comoEj.musculos_secundarios || [], cadera: zonaCadera(comoEj) };
  return { primarios: fila?.[1] || [], secundarios: fila?.[2] || [], ...(/aductor|mariposa/i.test(nombre) ? { cadera: 'aductor' } : {}) };
}

/** El cuadro que ocupa una animación en todas sus fases (metros), para encuadrarla sin cortar el cuerpo ni el equipo. */
export function encuadre(anim, m) {
  let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
  const ver = (q, r = 0) => { if (!q || !Number.isFinite(q.x)) return; x1 = Math.min(x1, q.x - r); x2 = Math.max(x2, q.x + r); y1 = Math.min(y1, q.y - r); y2 = Math.max(y2, q.y + r); };
  if (anim.vista === 'frente') {
    for (let k = 0; k <= 8; k++) {
      const p = proyectarPose(anim.pose(k / 8, m, anim.fases[0], 0), anim.camara);
      [...p.hombros, ...p.caderas, ...p.brazos.flatMap(b => [b.codo, b.mano]), ...p.piernas.flatMap(pi => [pi.rodilla, pi.tobillo, pi.talon, pi.punta])].forEach(q => ver(q, 0.08));
      ver(p.cabeza, m.cabeza + 0.05);
      for (const e of p.equipo || []) if (e.encuadra !== false) [e.centro, e.a, e.b, ...(e.puntos || [])].forEach(q => ver(q, e.centro ? e.r || 0.08 : 0.02));
    }
    if (anim.suelo !== false) y1 = Math.min(y1, 0);
    const lado = Math.max(x2 - x1, y2 - y1) + 0.3, cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    return anim.suelo !== false ? { x: cx - lado / 2, y: y1 - 0.08, lado } : { x: cx - lado / 2, y: cy - lado / 2, lado };
  }
  for (const s of [0, 0.25, 0.5, 0.75, 1]) {
    const p = anim.pose(s, m, anim.fases[0], 0);
    for (const k of ['talon', 'punta', 'tobillo', 'rodilla', 'cadera', 'hombro', 'codo', 'mano']) { ver(p[k], 0.08); ver(p.lejos?.[k], 0.08); }
    ver(p.cabeza, m.cabeza + 0.04);
    for (const e of p.equipo || []) { if (e.centro) ver(e.centro, e.r || 0.1); if (e.a) ver(e.a); if (e.b) ver(e.b); }
  }
  y1 = Math.min(y1, 0);
  const lado = Math.max(x2 - x1, y2 - y1) + 0.3, cx = (x1 + x2) / 2;
  return { x: cx - lado / 2, y: y1 - 0.08, lado };
}
