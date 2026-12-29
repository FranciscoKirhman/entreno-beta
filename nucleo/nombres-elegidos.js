// El nombre con que cada persona ve un ejercicio (Francisco, 28 de diciembre de 2026: "si prefiero un nombre, debería
// poder seleccionarlo como el nombre que quiero que se llame ese ejercicio. O incluso poner un nombre que yo quiera").
// Por dentro el ejercicio sigue siendo el mismo: su id no cambia, y en el historial se guarda siempre el nombre
// principal, así un nombre propio no puede partir los registros, los récords ni la progresión.
//
// Se guarda en E.ajustesSesion.nombres = { id: nombre } y viaja con los ajustes de la sesión a la cuenta. En memoria,
// `nombre` pasa a ser el elegido (es lo que muestran todas las pantallas y las frases del núcleo) y `nombre_principal`
// conserva el de Entreno, para lo que se guarda y para las reglas que leen el nombre (nombrePrincipal, catalogo.js).
import { normalizar, buscar, nombrePrincipal } from './catalogo.js';
import { fichas, huella } from './sinonimos-ejercicios.js';

export const LARGO_NOMBRE = 60;
/** Lo que escribió la persona, en una línea y con un largo razonable. '' si no queda nada que se pueda leer. */
export function limpiarNombre(texto) {
  const t = [...String(texto ?? '').normalize('NFC')].filter(c => !/[\p{Cc}\p{Cf}]/u.test(c) || /\s/.test(c)).join('').trim().replace(/\s+/g, ' ');
  const corto = [...t].slice(0, LARGO_NOMBRE).join('').trim();
  return /[\p{L}\p{N}]/u.test(corto) ? corto : '';
}
/** El cardio se llama igual en todas partes: su nombre también es la marca con que el plan lo reconoce. */
export const seLePuedeCambiar = e => Boolean(e) && e.tipo !== 'cardio';
const validos = elegidos => Object.entries(elegidos && typeof elegidos === 'object' && !Array.isArray(elegidos) ? elegidos : {})
  .map(([id, n]) => [id, typeof n === 'string' ? limpiarNombre(n) : '']).filter(([, n]) => n);

function anotarPersonales(indice, xs) {
  indice.personales = new Map(xs.map(e => [normalizar(e.nombre), e]).filter(([k]) => k));
  indice.clavesPorLargo = null; // nucleo/ejercicios-mencionados.js las vuelve a armar con los nombres nuevos
}

/** Pone los nombres elegidos en el índice del teléfono (lo cambia). Lo que ya no está elegido vuelve al principal. */
export function aplicarNombres(indice, elegidos) {
  if (!indice?.porId) return indice;
  for (const e of indice.renombrados || []) { if (e.nombre_principal) e.nombre = e.nombre_principal; delete e.nombre_principal; }
  const xs = [];
  for (const [id, nombre] of validos(elegidos)) {
    const e = indice.porId.get(id);
    if (!seLePuedeCambiar(e) || nombre === e.nombre) continue;
    e.nombre_principal = e.nombre; e.nombre = nombre; xs.push(e);
  }
  indice.renombrados = xs;
  anotarPersonales(indice, xs);
  return indice;
}

/** Lo mismo en una copia, sin tocar el índice: en el servidor lo comparten todas las personas. */
export function indiceConNombres(indice, elegidos) {
  const cambios = new Map();
  for (const [id, nombre] of validos(elegidos)) {
    const e = indice.porId.get(id);
    if (seLePuedeCambiar(e) && nombre !== e.nombre) cambios.set(e, { ...e, nombre, nombre_principal: nombrePrincipal(e) });
  }
  if (!cambios.size) return indice;
  const suyo = e => cambios.get(e) || e;
  const copia = { ...indice, ejercicios: indice.ejercicios.map(suyo), porId: new Map([...indice.porId].map(([k, e]) => [k, suyo(e)])), porNombre: new Map([...indice.porNombre].map(([k, e]) => [k, suyo(e)])), porHuella: null };
  anotarPersonales(copia, [...cambios.values()]);
  return copia;
}

/** Los nombres elegidos con este cambio. Elegir el principal (o borrar el propio) lo quita. */
export function elegirNombre(elegidos, e, nombre) {
  const { [e.id]: _, ...resto } = elegidos || {}, limpio = limpiarNombre(nombre);
  return limpio && limpio !== nombrePrincipal(e) ? { ...resto, [e.id]: limpio } : resto;
}

/** Otro ejercicio que ya se ve o se conoce con ese nombre: se avisa, no se impide (regla 12 de AGENTS.md). */
export function yaSeLlamaAsi(nombre, e, indice) {
  const n = normalizar(nombre);
  if (!n) return null;
  return indice.ejercicios.find(x => x.id !== e.id && normalizar(x.nombre) === n) || (indice.porNombre.get(n)?.id !== e.id && indice.porNombre.get(n)) || null;
}

/**
 * El ejercicio que la persona nombra: por el nombre que le puso, por cualquiera de los de siempre o dicho con las
 * palabras de otro país ("estocadas con pesas rusas"). null si calza con dos: ahí se pregunta, no se adivina.
 * El historial no usa esto (nucleo/corregir-historial.js), para que un nombre propio no mueva registros viejos.
 */
export function buscarDeLaPersona(indice, nombre) {
  const n = normalizar(nombre), suyo = indice.personales?.get(n);
  if (suyo) return indice.ejercicios.some(e => e !== suyo && normalizar(e.nombre) === n) ? null : suyo;
  const exacto = buscar(indice, nombre);
  const varios = indice.compartidos?.get(n);
  if (varios?.length > 1 && normalizar(nombrePrincipal(exacto)) !== n) return null;
  if (exacto || varios) return exacto || indice.porId.get(varios[0]);
  if (!indice.porHuella) {
    indice.porHuella = new Map();
    for (const e of indice.ejercicios) if (!e.extra && !e.propio) for (const x of [nombrePrincipal(e), e.nombre_hevy, ...(e.alias || [])].filter(Boolean)) {
      const k = huella(x), ya = indice.porHuella.get(k);
      indice.porHuella.set(k, ya === undefined || ya === e.id ? e.id : null);
    }
  }
  const h = huella(nombre);
  return (h.includes(' ') && indice.porId.get(indice.porHuella.get(h))) || null;
}

// ── Qué nombres se ofrecen en la ficha ───────────────────────────────────────
const ESPANOL = /[áéíóúñ]|(?:^| )(de|del|con|en|al|a la|a una|a un|sin|para|por|tras|la|el)(?: |$)|(?:ad[oa]s?|id[oa]s?|os[oa]|dora|libre|recta|juntos)(?: |$)/i;
const PALABRA_ES = /^(sentadilla|bulgara|prensa|estocada|desplante|zancada|tijera|lagartija|flexion|plancha|puente|remo|jalon|dominada|fondo|dorsalera|femoral|gemelo|pantorrilla|abductor|abductora|aductor|aductora|abdominal|navaja|lateral|frontal|curl neutro|apertura|contractora|mariposa|pajaro|rompecraneo|predicador|martillo|bicho|bicicleta|hiperextension|espinal|extension|vuelo|copa|antebrazo|encogimiento|trapecio|rueda|giro|lenador|colgado|bandera|crunch inverso|crunch cruzado|crunch declinado|crunch bicicleta|serrucho|hack en|elevacion|patada|subida|peso|press (militar|plano|frances|inclinado|declinado|banca|muy)|banca|empuje|depresion|retraccion|balanceo|caminata|paseo|cruce|cuadricep|tricep|bicep|toque|marcha|pullover en|sillon|silla|camilla|caminar|trotar|salto|curl bayesiano|contractora|hacka|jaca|cinta|dorsalera|serrucho|caminadora|escalera|barra t|paralela|tiron|jalada|polea|pecho|hombro|banco|empujes|cruces|curl (scott|predicador|invertido|inverso|cerrado))/;
const PALABRA_EN = /\b(raises?|lunges?|squats?|walks?|dips?|rows?|machine|cable|flag|pulldown|pullups?|pushups?|skaters?|flys?|raised|dumbbell|barbell|press down|db|bb)\b/;
/** ¿Está en inglés (o es una sigla)? "Hip thrust con barra" cuenta como español: así se dice acá. */
export const enIngles = n => !ESPANOL.test(n) && (PALABRA_EN.test(normalizar(n)) || !PALABRA_ES.test(normalizar(n).replace(/s( |$)/g, '$1')));
// Los códigos de máquina ("SHUA SH-G6913") sirven para buscar, no para llamar así a un ejercicio.
const esCodigo = n => /\d{3,}|squat lunge$|deadlift & squat machine$/i.test(n) || /\(\w+ machine, /i.test(n);

// La misma frase con la palabra de otro país, cuando el género calza y no hay que cambiar nada más.
const FEMENINO = /\b\w+(ada|ida|iva|osa|nta|una|undas?)s?\b/i;
const CAMBIOS = [
  [/\bZancadas?\b/i, m => (/s$/i.test(m) ? 'Estocadas' : 'Estocada')],
  [/\bZancadas?\b/i, m => (/s$/i.test(m) ? 'Desplantes' : 'Desplante'), r => !FEMENINO.test(r)],
  [/\bpantorrillas?\b/i, () => 'gemelos'],
  [/\bFlexi(ón|ones) de brazos\b/i, m => (/ones/i.test(m) ? 'Lagartijas' : 'Lagartija')],
  [/\bElevaci(ón|ones) lateral(es)?\b/i, m => (/ones/i.test(m) ? 'Vuelos laterales' : 'Vuelo lateral'), r => !FEMENINO.test(r)],
  [/\bElevaci(ón|ones) frontal(es)?\b/i, m => (/ones/i.test(m) ? 'Vuelos frontales' : 'Vuelo frontal'), r => !FEMENINO.test(r)],
  [/\bPeso muerto rumano\b/i, () => 'RDL'],
  [/\bPeso muerto rumano\b/i, () => 'Peso muerto romano'],
  [/\bCurl femoral\b/i, () => 'Curl de isquiotibiales'],
  [/\bCurl predicador\b/i, () => 'Curl Scott'],
  [/\bRompecráneos\b/i, () => 'Press francés'],
  [/\bSubida al (cajón|banco)\b/i, () => 'Step up'],
  [/\bHiperextensión\b/i, () => 'Extensión de espalda'],
  [/\bRemo al mentón\b/i, () => 'Remo al cuello'],
  [/\ben Smith\b/i, () => 'en multipower'],
  [/\bcon banda( elástica)?$/i, () => 'con liga'],
  [/\bcon banda( elástica)?$/i, () => 'con elástico'],
  [/\bcon pesas rusas$/i, () => 'con kettlebells'], [/\bcon pesa rusa$/i, () => 'con kettlebell'],
  [/\bcon kettlebell$/i, () => 'con pesa rusa'],
  [/\bbarra Z\b/, () => 'barra EZ'], [/\bbarra EZ\b/, () => 'barra Z'],
  [/\bacostad([oa])\b/i, m => (/a$/i.test(m) ? 'tumbada' : 'tumbado')],
  [/\bbalón suizo\b/i, () => 'pelota de pilates'],
];
/** El mismo nombre dicho con la palabra de otro país: "Zancada con mancuernas" → "Estocada con mancuernas". */
export function variantesDelNombre(nombre) {
  const xs = [];
  for (const [re, poner, sirve = () => true] of CAMBIOS) {
    const m = re.exec(nombre);
    if (!m || !sirve(nombre.slice(0, m.index) + nombre.slice(m.index + m[0].length))) continue;
    const puesto = nombre.slice(0, m.index) + poner(m[0]) + nombre.slice(m.index + m[0].length);
    xs.push(puesto.charAt(0).toUpperCase() + puesto.slice(1));
  }
  return xs;
}

// "Zancada" y "Zancadas", o "Press banca" y "Press de banca", son el mismo nombre: se ofrece uno.
const igual = n => fichas(n).join(' ');
/** Los nombres entre los que se puede elegir, sin el principal: primero en español, después en inglés. */
export function opcionesDeNombre(e) {
  if (!e) return { espanol: [], ingles: [] };
  const principal = nombrePrincipal(e), vistos = new Set([igual(principal)]), espanol = [], ingles = [];
  for (const n of [...(e.alias || []), ...(e.compartidos || []), ...(e.propio ? [] : variantesDelNombre(principal)), e.nombre_hevy]) {
    if (!n || esCodigo(n)) continue;
    const k = igual(n), limpio = n.charAt(0).toUpperCase() + n.slice(1);
    // "Squat (Barbell)" es como lo escribe Hevy: sirve para elegir solo si no hay otro en inglés.
    if (vistos.has(k) || (n === e.nombre_hevy && /\(/.test(n) && ingles.length > 1)) continue;
    vistos.add(k); (enIngles(n) ? ingles : espanol).push(limpio);
  }
  return { espanol, ingles };
}
