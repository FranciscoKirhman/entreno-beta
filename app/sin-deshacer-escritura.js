// Sin el aviso «Deshacer escritura» del iPhone (Francisco, 23 de diciembre de 2026). iOS lo muestra al agitar el teléfono
// cuando la página tiene algo tecleado que se pueda deshacer, y caminar entre series con el teléfono en la mano basta.
// Una app web no puede apagar ese gesto, pero sí dejarlo sin nada que deshacer: WebKit olvida lo tecleado en toda la
// página cada vez que se cierra un marco (FrameLoader::closeURL llama a clearUndoRedoOperations). Por eso, poco después de
// escribir y al salir de un campo, se pone y se saca un marco vacío. No toca el texto, el foco ni el teclado.
export const ESPERA_MS = 250;

const CAMPO = 'input, textarea, [contenteditable]';

/** Hace que el navegador olvide lo tecleado. Lo escrito en los campos queda igual. */
export function olvidarEscritura(doc = document) {
  const marco = doc.createElement('iframe');
  marco.hidden = true;
  marco.tabIndex = -1;
  marco.setAttribute('aria-hidden', 'true');
  // Fuera de <body>: ahí hay observadores (modal.js) que revisarían la página en cada tecla.
  doc.documentElement.append(marco);
  marco.remove();
}

/** Solo en iPhone y iPad: en un computador, deshacer con el teclado sigue funcionando. */
export const esIOS = (nav = navigator) => 'standalone' in nav && nav.maxTouchPoints > 0;

export function instalarSinDeshacer(doc = document) {
  let reloj = null;
  const olvidar = () => { clearTimeout(reloj); reloj = null; olvidarEscritura(doc); };
  doc.addEventListener('input', ev => {
    if (!ev.target?.matches?.(CAMPO)) return;
    clearTimeout(reloj);
    // A mitad de una letra compuesta o de un dictado se espera a que termine.
    reloj = ev.isComposing ? null : setTimeout(olvidar, ESPERA_MS);
  }, true);
  doc.addEventListener('compositionend', () => { clearTimeout(reloj); reloj = setTimeout(olvidar, ESPERA_MS); }, true);
  // Al salir del campo se olvida al tiro, pero después de que la app guarde lo anotado (change y blur).
  doc.addEventListener('focusout', ev => {
    if (!ev.target?.matches?.(CAMPO)) return;
    clearTimeout(reloj); reloj = setTimeout(olvidar, 0);
  }, true);
}

if (typeof document !== 'undefined' && typeof navigator !== 'undefined' && esIOS()) instalarSinDeshacer();
