// "Armar mi plan" (y "Armar mi bloque") se convierte en una barra que se llena mientras se arma, con lo que va haciendo
// escrito debajo: así se ve que la app trabaja y en qué. El botón se aplasta hasta ser una línea delgada y su margen
// crece lo mismo, para que nada de la pantalla salte. Al terminar la barra queda verde con "Plan listo" un instante.
// Con movimiento reducido no hay transición ni espera: solo el texto del paso.
import { sinMovimiento } from './movimiento.js';

export const PASOS_PLAN = ['Leyendo tus respuestas', 'Eligiendo los ejercicios', 'Repartiendo los días', 'Revisando la semana'];
const pintado = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const esperar = ms => new Promise(r => setTimeout(r, ms));
// Lo bastante para leer el primer paso y ver la barra llenarse; no más, para no frenar a nadie (regla 12).
const MINIMO_MS = 900, LISTO_MS = 350;

/**
 * Devuelve `avanzar(paso)`: 1 a 4 marca ese paso (la primera llamada convierte el botón), 'listo' llena la barra y
 * espera lo mínimo para que se vea. Cada llamada espera a que la pantalla se pinte, antes del trabajo pesado que sigue.
 * Si el botón ya no está en pantalla, no hace nada.
 */
export function avanceEnBoton(boton, { pasos = PASOS_PLAN, listo = 'Plan listo' } = {}) {
  let inicio = null, texto = null;
  const convertir = () => {
    inicio = performance.now();
    const cs = getComputedStyle(boton), alto = boton.offsetHeight;
    // El alto que se va se suma al margen, mitad arriba y mitad abajo.
    const extra = Math.max(0, (alto - 10) / 2);
    boton.style.height = `${alto}px`;
    boton.style.setProperty('--margen-arriba', `calc(${cs.marginTop} + ${extra}px)`);
    boton.style.setProperty('--margen-abajo', `calc(${cs.marginBottom} + ${extra}px)`);
    boton.style.setProperty('--p', '0');
    boton.insertAdjacentHTML('beforeend', '<span class="avance-relleno" aria-hidden="true"></span><span class="avance-paso" aria-live="polite"></span>');
    texto = boton.querySelector('.avance-paso');
    boton.disabled = true;
    boton.setAttribute('aria-busy', 'true');
    void boton.offsetHeight; // el alto de partida queda fijado antes de la clase, para que la transición corra
    boton.classList.add('con-avance');
  };
  return async paso => {
    if (!boton?.isConnected) return;
    if (inicio === null) convertir();
    if (paso === 'listo') {
      boton.style.setProperty('--p', '1');
      if (!sinMovimiento()) { const falta = MINIMO_MS - (performance.now() - inicio); if (falta > 0) await esperar(falta); }
      boton.classList.add('listo');
      texto.textContent = listo;
      boton.setAttribute('aria-label', listo);
      await (sinMovimiento() ? pintado() : esperar(LISTO_MS));
      return;
    }
    const n = Math.max(1, Math.min(pasos.length, Number(paso) || 1));
    boton.style.setProperty('--p', String(n / (pasos.length + 1)));
    texto.textContent = pasos[n - 1];
    boton.setAttribute('aria-label', pasos[n - 1]);
    await pintado();
  };
}
