// El orden de la semana: que dos días seguidos no trabajen fuerte los mismos músculos (21 de diciembre de 2026).
// El bloque 3 de la primera cuenta salió con un día de accesorios (pecho, bíceps, tríceps y hombro) justo después de Torso
// B, que había trabajado lo mismo. Francisco: "arregla la regla en vez de parchar". Antes el motor ponía las sesiones en
// los días en el orden de la plantilla, sin mirar el día anterior.
//
// Evidencia: entrenar al fallo atrasa la recuperación de 24 a 48 horas ("Time course of recovery following resistance
// training leading or not to failure", Eur J Appl Physiol, 2017, PMID 28965198), y con el mismo volumen la frecuencia
// semanal cambia poco la ganancia muscular ("Resistance training frequency and skeletal muscle hypertrophy", J Sci Med
// Sport 22:361, 2019, PMID 30236847). Separar el mismo músculo unas 48 horas no quita nada y deja llegar descansado.
//
// La regla: con los días ya elegidos, se busca el orden de las sesiones que menos repite músculos en días seguidos (menos
// de 48 horas). Si el orden de la plantilla ya es el mejor, queda igual; si hay empate, gana el que menos se mueve de él.
// Solo cambia el orden: el reparto (qué sesiones hay) es el que eligió la persona o el que se mantiene.

/** Qué músculos carga cada movimiento de una plantilla. El deltoides posterior va aparte: no choca con el press. */
export const MUSCULOS_DE_PATRON = Object.freeze({
  empuje_horizontal: ['pecho', 'triceps', 'hombro'], empuje_vertical: ['hombro', 'triceps'], pecho_aislado: ['pecho'],
  tiron_horizontal: ['espalda', 'biceps', 'deltoide_posterior'], tiron_vertical: ['espalda', 'biceps'],
  hombro_aislado: ['hombro'], hombro_posterior: ['deltoide_posterior'], biceps: ['biceps'], triceps: ['triceps'],
  sentadilla: ['cuadriceps', 'gluteo'], unilateral_pierna: ['cuadriceps', 'gluteo'], extension_rodilla: ['cuadriceps'],
  bisagra: ['femoral', 'gluteo', 'lumbar'], extension_cadera: ['gluteo'], flexion_rodilla: ['femoral'],
  extension_lumbar: ['lumbar'], abduccion: ['gluteo'], aduccion: ['aductor'], pantorrilla: ['pantorrilla'],
});

/** Los grupos grandes pesan el doble: son los que más tardan en recuperarse y los que dan nombre al día. */
export const GRANDES = new Set(['pecho', 'espalda', 'cuadriceps', 'femoral', 'gluteo', 'hombro']);
/** Lo principal del día pesa más que un accesorio (prioridad 1 y 2 frente a 3). Lo de prioridad 4 es un remate corto que
 *  sale primero si falta tiempo: no cuenta, así una extensión lumbar al final no mueve la semana entera. */
const PESO_PRIORIDAD = { 1: 3, 2: 2, 3: 1, 4: 0 };

/**
 * La carga de una sesión por músculo, según los movimientos de su plantilla (y los extra que se le sumen).
 * @param huecos [[patron, prioridad], ...]
 * @returns Map músculo → carga
 */
export function cargaDeHuecos(huecos) {
  const carga = new Map();
  for (const [patron, prioridad] of huecos || []) {
    if (!(PESO_PRIORIDAD[prioridad] ?? 1)) continue;
    for (const m of MUSCULOS_DE_PATRON[patron] || []) carga.set(m, (carga.get(m) || 0) + (PESO_PRIORIDAD[prioridad] ?? 1));
  }
  return carga;
}

/** Cuánto se repiten dos sesiones: por cada músculo, lo menos que lo carga cada una (los grandes, el doble). */
export function choque(a, b) {
  let total = 0;
  for (const [m, x] of a) if (b.has(m)) total += Math.min(x, b.get(m)) * (GRANDES.has(m) ? 2 : 1);
  return total;
}

/** Si dos días de la semana (0 domingo a 6 sábado) quedan seguidos, también del domingo al lunes. */
export const seguidos = (a, b) => (a - b + 7) % 7 === 1 || (b - a + 7) % 7 === 1;

/** Lo que se repite en días seguidos con las sesiones en ese orden (`cargas[i]` va en `dias[i]`). */
export function choqueDeLaSemana(cargas, dias) {
  let total = 0;
  for (let i = 0; i < dias.length; i++) for (let j = i + 1; j < dias.length; j++) if (seguidos(dias[i], dias[j])) total += choque(cargas[i], cargas[j]);
  return total;
}

function* permutaciones(n) {
  const p = [...Array(n).keys()], c = Array(n).fill(0);
  yield [...p];
  for (let i = 0; i < n;) {
    if (c[i] < i) { const k = i % 2 ? c[i] : 0; [p[k], p[i]] = [p[i], p[k]]; yield [...p]; c[i]++; i = 0; }
    else { c[i] = 0; i++; }
  }
}

/**
 * El orden de las sesiones en los días elegidos que menos repite músculos en días seguidos.
 * @param plantillas las sesiones en su orden de siempre
 * @param dias los días de la semana, en orden (0 domingo a 6 sábado), uno por sesión
 * @param cargaDe plantilla → Map músculo → carga (cargaDeHuecos)
 * @returns { plantillas, antes, despues } las sesiones ordenadas y lo que se repetía antes y después
 */
export function ordenarSemana(plantillas, dias, cargaDe) {
  const n = plantillas.length, cargas = plantillas.map(cargaDe);
  const antes = choqueDeLaSemana(cargas, dias);
  if (n < 2 || n !== dias.length || !antes) return { plantillas: [...plantillas], antes, despues: antes };
  let mejor = null;
  for (const p of permutaciones(n)) {
    const costo = choqueDeLaSemana(p.map(i => cargas[i]), dias);
    // En el empate, el que menos se mueve: cuántas sesiones cambian de día, y después cuánto se corre cada una.
    const movidas = p.filter((x, i) => x !== i).length, corrido = p.reduce((a, x, i) => a + Math.abs(x - i), 0);
    const clave = [costo, movidas, corrido];
    if (!mejor || menor(clave, mejor.clave)) mejor = { p, clave };
  }
  return { plantillas: mejor.p.map(i => plantillas[i]), antes, despues: mejor.clave[0] };
}

const menor = (a, b) => { for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k] < b[k]; return false; };

/**
 * Llenar el día mirando a sus vecinos. Un día de cuerpo completo siempre comparte músculos con el día de al lado (con 5
 * días, cuerpo completo el sábado después de pierna el viernes). Ahí lo grande que el vecino ya trabaja como principal
 * baja a accesorio (prioridad 3): menos series y al final, y el día se centra en lo que el vecino no tocó. Solo en los días
 * de cuerpo completo y solo frente a un vecino que no es de cuerpo completo: un día de pierna o de torso no pierde lo suyo,
 * y tres días de cuerpo completo seguidos (cuando la persona no puede otros) quedan como estaban.
 * @param huecos los movimientos del día [[patron, prioridad, fijo?], ...]
 * @param cargaVecina músculo → cuánto lo trabajan los días de al lado que no son de cuerpo completo
 */
export function sinRepetirVecino(huecos, cargaVecina) {
  return huecos.map(h => {
    const [patron, prioridad] = h;
    if (prioridad > 2 || h[2]) return h;
    const repite = (MUSCULOS_DE_PATRON[patron] || []).some(m => GRANDES.has(m) && cargaVecina(m) >= PESO_PRIORIDAD[1]);
    return repite ? [patron, 3, ...h.slice(2)] : h;
  });
}

