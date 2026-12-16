// Dictado en el chat del Coach (opción A del 15 de diciembre de 2026, "Micrófono 2"): lo que se dice se va escribiendo
// en la caja, con pausa para seguir hablando, y queda para corregir antes de mandar. Aquí, lo que no depende del
// navegador: cómo se une lo dicho a lo escrito, el tiempo y lo que va a la IA. La grabación está en app/dictado.js.

export const MAX_DICTADO_MS = 120000;

/** Lo escrito antes y lo dicho, con un espacio entre medio y la primera letra en mayúscula si empieza el mensaje. */
export function unirDictado(base, dicho) {
  const b = String(base || '').replace(/\s+$/, ''), d = String(dicho || '').replace(/\s+/g, ' ').trim();
  if (!d) return b;
  if (!b) return d.charAt(0).toUpperCase() + d.slice(1);
  return `${b}${/[.!?]$/.test(b) ? ' ' + d.charAt(0).toUpperCase() + d.slice(1) : ' ' + d}`;
}

/** "0:23 de 2:00". */
export function tiempoDictado(ms, max = MAX_DICTADO_MS) {
  const f = x => { const s = Math.max(0, Math.floor(x / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  return `${f(Math.min(ms, max))} de ${f(max)}`;
}

/**
 * Lo que va a la IA: el texto con la marca de que se dictó (puede traer nombres mal entendidos, "vulgares" por
 * búlgaras). "Otro audio" después de una propuesta dice que cambia solo eso, sobre la propuesta anterior.
 */
export function paraIADictado(texto, { otro = false } = {}) {
  const t = String(texto || '').trim();
  return otro
    ? `(Lo dije por audio, sobre tu propuesta anterior: cambia solo esto y deja lo demás igual) ${t}`
    : `(Lo dije por audio: puede traer nombres mal entendidos) ${t}`;
}
