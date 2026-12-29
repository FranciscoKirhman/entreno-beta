// Las palabras con que se nombra lo mismo en cada país, y en inglés (Francisco, 28 de diciembre de 2026: "estoy buscando
// el ejercicio, soy de otro país, o lo conozco por otro nombre, debo poder encontrarlo fácilmente"). Con esto se busca en
// todo el banco, también en el ampliado, sin escribirle nombres uno por uno: "estocada con pesas" encuentra la zancada
// con mancuernas. Los nombres propios de un ejercicio están en herramientas/datos/otros-nombres.mjs.
// De dónde sale cada palabra que no es evidente: docs/69-nombres-de-ejercicios.md.
import { normalizar } from './catalogo.js';

// No distinguen un ejercicio de otro: "press de banca" y "press banca" son lo mismo.
const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'con', 'a', 'al', 'y', 'para', 'por', 'un', 'una', 'the', 'with', 'on', 'of']);
/** "gemelos" y "gemelo", "jalones" y "jalón", "lunges" y "lunge". */
export const singular = p => (p.length > 5 && /[nrlds]es$/.test(p) && !/ses$/.test(p) ? (EN_E.has(p.slice(0, -1)) ? p.slice(0, -1) : p.slice(0, -2)) : p.length > 3 && p.endsWith('s') && !p.endsWith('ss') ? p.slice(0, -1) : p);
// En inglés terminan en "e": el plural solo agrega la "s".
const EN_E = new Set(['machine', 'incline', 'decline', 'cable', 'inverse', 'raise', 'double', 'side', 'wide', 'single', 'dumbbell', 'bridge', 'handle', 'plate', 'suspension']);
// "A un brazo" es una sola cosa: sin esto, "unilateral" encontraba todo lo que nombra un brazo o una pierna.
const UN_BRAZO = /\b(un brazo|una mano|(one|single) (arm|hand))\b/g, UNA_PIERNA = /\b(una pierna|(one|single) leg)\b/g;
/** Las palabras que cuentan de un texto, en singular y sin tildes. */
export function fichas(texto) {
  const todas = normalizar(texto).replace(UN_BRAZO, 'unbrazo').replace(UNA_PIERNA, 'unapierna').split(' ').filter(Boolean), utiles = todas.filter(p => !VACIAS.has(p));
  return (utiles.length ? utiles : todas).map(singular);
}

// Cada línea es una misma cosa: escribir una encuentra las otras.
const GRUPOS = [
  // Movimientos
  'zancada; estocada; desplante; lunge',
  'sentadilla; squat; cuclilla',
  'peso muerto; deadlift',
  'peso muerto rumano; peso muerto romano; rdl; romanian deadlift',
  'sentadilla bulgara; bulgarian split squat; zancada bulgara; estocada bulgara; desplante bulgaro',
  'hack; jaca; hacka',
  'prensa; leg press; press pierna',
  'hip thrust; empuje cadera',
  'puente gluteo; puente cadera; glute bridge; hip bridge',
  'patada; kickback',
  'patada gluteo; glute kickback; kickback gluteo',
  'buenos dias; good morning',
  'hiperextension; hyperextension; back extension; extension espalda; extension lumbar; espinal',
  'abductor; abductora; abduccion; abduction',
  'aductor; aductora; aduccion; adduction',
  'extension cuadricep; extension pierna; leg extension; sillon cuadricep; silla cuadricep; camilla cuadricep',
  'curl femoral; leg curl; hamstring curl; curl isquiotibial; curl isquio; flexion pierna; camilla femoral; camilla isquiotibial; camilla isquio',
  'elevacion talon; elevacion pantorrilla; elevacion gemelo; calf raise',
  'flexion brazo; lagartija; push up; pushup; press up; flexion pecho',
  'dominada; pull up; pullup; chin up; chinup',
  'fondo; dip',
  'jalon; pulldown; pull down; jalada',
  'jalon pecho; lat pulldown; polea pecho; tiron pecho; jalon dorsal; jalada pecho',
  'remo; row',
  'remo menton; remo cuello; upright row; remo vertical',
  'press banca; bench press; press plano; banco plano; banca plana; pecho plano',
  'press militar; press hombro; overhead press; shoulder press; ohp',
  'apertura; fly; flye',
  'contractora; mariposa; peck deck; pec deck; butterfly; pec fly; apertura maquina; chest fly machine',
  'cruce polea; cruce cable; crossover; cable fly',
  'elevacion lateral; lateral raise; vuelo lateral',
  'elevacion frontal; front raise; vuelo frontal',
  'pajaro; apertura inversa; reverse fly; revers fly; rear delt; deltoide posterior; hombro posterior; vuelo posterior; elevacion posterior',
  'encogimiento; shrug',
  'press frances; french press; skull crusher; skullcrusher; rompecraneo',
  'tricep nuca; extension tricep sobre cabeza; overhead tricep extension; overhead extension; copa',
  'crunch; abdominal; abdominale; abs; encogimiento abdominal',
  'sit up; abdominal completo',
  'plancha; plank',
  'escalador; mountain climber',
  'subida cajon; subida banco; subida escalon; step up; stepup',
  'cajon; box',
  'giro; twist',
  'cargada; clean',
  'arranque; arrancada; snatch',
  'envion; jerk; dos tiempo',
  'balanceo; swing',
  'caminata granjero; paseo granjero; farmer walk; farmer carry',
  'salto; jump',
  'estiramiento; stretch; elongacion',
  'martillo; hammer',
  'predicador; preacher; scott',
  'concentrado; concentration',
  'pullover; pull over',
  // Músculos
  'pantorrilla; gemelo; calf; calve',
  'femoral; isquiotibial; isquio; isquiosural; hamstring',
  'gluteo; glute',
  'cuadricep; quad; quadricep',
  'pecho; pectoral',
  'hombro; deltoide',
  'muneca; wrist; antebrazo; forearm',
  'trapecio; trap',
  // Con qué
  'mancuerna; dumbbell; db',
  'kettlebell; pesa rusa; kb',
  'barra; barbell',
  'barra z; barra ez; ez bar; ez barbell',
  'polea; cable',
  'smith; multipower; multi power; barra guiada',
  'banda; banda elastica; elastico; liga; goma; band; resistance band',
  'maquina; machine; lever',
  'disco; plate',
  'cuerda; rope; soga',
  'trx; suspension',
  'balon suizo; pelota suiza; fitball; pelota pilates; stability ball; exercise ball; swiss ball',
  'balon medicinal; pelota medicinal; medicine ball',
  'rueda abdominal; ab wheel; ab roller; rodillo abdominal',
  // Cómo
  'inclinado; inclinada; incline',
  'declinado; declinada; decline',
  'sentado; sentada; seated',
  'pie; parado; parada; standing',
  'acostado; acostada; tumbado; tumbada; tendido; lying',
  'rodilla; kneeling; arrodillado',
  'inverso; inversa; invertido; invertida; reverse; inverted',
  'supino; supina; supinado; underhand',
  'neutro; neutra; neutral',
  'cerrado; close grip; estrecho; narrow',
  'ancho; ancha; wide; abierto',
  'asistido; asistida; ayuda; assisted',
  'lastre; weighted',
  'alternado; alternada; alternate; alternating',
  'frontal; front',
];
// En un solo sentido: escribir la primera encuentra las otras, pero no al revés.
const TAMBIEN = [
  'pesa; mancuerna; dumbbell', // "con pesas" son mancuernas; quien busca mancuernas no quiere las pesas rusas
  'tijera; zancada; split squat', // en España, "tijeras"; los saltos de tijera son otra cosa y siguen saliendo por su nombre
  'vuelo; elevacion; raise; apertura',
  'cola; gluteo',
  'peso; lastre; weighted',
  'unilateral; un brazo; una pierna',
];
const frase = t => fichas(t).join(' ');
const partes = linea => [...new Set(linea.split(';').map(frase).filter(Boolean))];
const IGUALES = new Map();
const sumar = (clave, xs) => { const ya = IGUALES.get(clave) || new Set(); for (const x of xs) if (x !== clave) ya.add(x); IGUALES.set(clave, ya); };
const PRIMERA = new Map(); // cada frase → la que representa a su grupo, para saber si dos nombres dicen lo mismo
for (const linea of GRUPOS) { const xs = partes(linea); for (const x of xs) { sumar(x, xs); if (!PRIMERA.has(x)) PRIMERA.set(x, xs[0]); } }
for (const linea of TAMBIEN) { const [clave, ...xs] = partes(linea); sumar(clave, xs); }
const LARGO = Math.max(...[...IGUALES.keys()].map(k => k.split(' ').length));
/** Todas las palabras de los sinónimos, para corregir errores de tipeo. */
export const PALABRAS_SINONIMAS = new Set([...IGUALES.keys()].flatMap(k => k.split(' ')));

/** Parte un texto en frases conocidas, la más larga primero: "peso muerto rumano" antes que "peso muerto". */
function unidades(texto) {
  const f = fichas(texto), xs = [];
  for (let i = 0; i < f.length;) {
    let n = Math.min(LARGO, f.length - i);
    while (n > 1 && !IGUALES.has(f.slice(i, i + n).join(' '))) n--;
    xs.push(f.slice(i, i + n)); i += n;
  }
  return xs;
}

/** Lo que se escribió, listo para comparar: cada unidad con las otras formas de decirla. */
export function leerBusqueda(texto) {
  const us = unidades(texto);
  return us.map((palabras, i) => {
    const clave = palabras.join(' '), ultima = i === us.length - 1;
    let otras = [...(IGUALES.get(clave) || [])];
    // Mientras se escribe ("estoc"), ya se buscan las otras formas de la palabra.
    if (ultima && palabras.length === 1 && clave.length >= 4 && !IGUALES.has(clave))
      otras = [...new Set([...IGUALES].filter(([k]) => !k.includes(' ') && k.startsWith(clave)).flatMap(([k, v]) => [k, ...v]))];
    return { clave, palabras: palabras.length > 1 ? palabras.map(p => ({ clave: p, otras: [...(IGUALES.get(p) || [])] })) : null, otras };
  });
}

/** Un nombre listo para comparar con leerBusqueda: " zancada mancuerna ". */
export const paraComparar = nombre => ` ${fichas(nombre).join(' ')} `;
const dice = (nombres, frase) => nombres.some(n => n.includes(` ${frase} `));
const calzaPalabra = (nombres, u) => nombres.some(n => n.includes(` ${u.clave}`)) || u.otras.some(o => dice(nombres, o));
/** ¿Alguno de estos nombres (ya con paraComparar) dice esto, con las mismas palabras o con las de otro país? */
export const calzaUnidad = (nombres, u) => dice(nombres, u.clave) || u.otras.some(o => dice(nombres, o)) || (u.palabras ? u.palabras.every(p => calzaPalabra(nombres, p)) : calzaPalabra(nombres, u));

/** Dos nombres con la misma huella dicen lo mismo: "Estocadas con pesas rusas" y "Zancada con kettlebell". */
export const huella = nombre => [...new Set(unidades(nombre).flatMap(f => { const k = f.join(' '); return (PRIMERA.get(k) || k).split(' '); }))].sort().join(' ');

// ── Errores de tipeo ─────────────────────────────────────────────────────────
/** Letras de diferencia entre dos palabras, contando dos cambiadas de lugar como una. Más de `tope`, no importa cuántas. */
export function distancia(a, b, tope = 2) {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let previa2 = null, previa = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    for (let j = 1; j <= b.length; j++) {
      const igual = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(previa[j] + 1, fila[j - 1] + 1, previa[j - 1] + igual);
      if (previa2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, previa2[j - 2] + 1);
      fila.push(v);
    }
    if (Math.min(...fila) > tope) return tope + 1;
    previa2 = previa; previa = fila;
  }
  return previa[b.length];
}

/**
 * El texto con las palabras mal escritas cambiadas por la más parecida que existe: "zancasda" → "zancada".
 * @param vocabulario Set de palabras conocidas (fichas)
 * @returns {string|null} null si no hay nada que corregir o una palabra no se parece a ninguna
 */
export function corregir(texto, vocabulario) {
  const xs = fichas(texto);
  let cambio = false;
  const corregidas = xs.map(p => {
    if (vocabulario.has(p) || p.length < 4 || /\d/.test(p)) return p;
    const tope = p.length >= 8 ? 2 : 1;
    let mejor = null, d = tope + 1;
    for (const v of vocabulario) {
      // En una palabra de cuatro letras, otra letra es otra palabra ("casa" y "caja"): solo una que falta o cambiada de lugar.
      if (v.length < 4 || (p.length === 4 && v.length === 4 && [...v].sort().join() !== [...p].sort().join())) continue;
      const x = distancia(p, v, tope);
      // Con dos igual de parecidas, la que empieza con la misma letra: es raro equivocarse en la primera.
      if (x < d || (x === d && x <= tope && v[0] === p[0] && mejor[0] !== p[0])) { d = x; mejor = v; }
    }
    if (mejor) cambio = true;
    return mejor || p;
  });
  return cambio ? corregidas.join(' ') : null;
}
