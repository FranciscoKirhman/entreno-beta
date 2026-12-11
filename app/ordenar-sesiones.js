// Ordenar las sesiones de una semana en Mi plan con el mismo gesto que los ejercicios de Hoy (app/ordenar-arrastre.js):
// mantener apretada una sesión 0,4 s casi sin moverse la levanta, las demás se corren para hacerle lugar y al soltar
// cae en su lugar (Francisco, 9 de diciembre de 2026). Las fechas no se mueven: mientras se arrastra, cada fila ya
// muestra el día que le tocaría (alCorrer), así se ve que cambia la sesión y no el día. No guarda nada: alSoltar(orden)
// recibe las fechas de origen en el orden nuevo. En el iPhone el dedo se sigue con touch*, porque pointer* se cancela
// apenas Safari desplaza la página; el touchmove no pasivo solo frena la página ya levantada la fila. Con mouse,
// pointer*. Un toque corto sigue abriendo la sesión.
const ESPERA = 400, HOLGURA = 8, CAIDA = 160, ESCALA = 1.03;

let cancelarActual = null;
if (typeof document !== 'undefined') {
  addEventListener('keydown', e => { if (e.key === 'Escape') cancelarActual?.(); });
  document.addEventListener('visibilitychange', () => cancelarActual?.());
}

/**
 * @param lista   el contenedor de las filas de una semana (.mp-sesiones)
 * @param o.alCorrer (filas, orden) => void: con cada cambio de lugar; orden[k] es el índice de la fila que va en el lugar k
 * @param o.alSoltar (fechas) => void: las fechas de origen (data-mp-dia) en el orden nuevo, solo si cambió
 */
export function enlazarOrdenSesiones(lista, { alCorrer = () => {}, alSoltar }) {
  const filas = () => [...lista.querySelectorAll(':scope > [data-mp-dia]')];
  if (filas().length < 2 || !lista.querySelector(':scope > [data-mp-ordenable]')) return;
  let espera = null, a = null, cayendo = false;
  const dejarDeEsperar = () => { clearTimeout(espera?.reloj); espera = null; };

  function esperar(fila, x, y, dedo, mouse) {
    dejarDeEsperar();
    espera = { fila, x, y, dedo, mouse };
    espera.reloj = setTimeout(() => { const e = espera; espera = null; levantar(e); }, ESPERA);
  }

  function levantar({ fila, y, dedo, mouse }) {
    if (!fila.isConnected) return;
    const todas = filas(), i0 = todas.indexOf(fila), sy = scrollY;
    const cajas = todas.map(x => x.getBoundingClientRect());
    const arriba = cajas.map(c => c.top + sy), alto = cajas.map(c => c.height);
    lista.classList.add('mp-reordenando'); fila.classList.add('mp-levantada');
    navigator.vibrate?.(10);
    a = { filas: todas, i0, fila, dedo, mouse, arriba, alto, desde: y + sy, y, lugar: i0, orden: todas.map((_, k) => k), destino: [...arriba] };
    fila.style.transform = `scale(${ESCALA})`;
    a.rodando = requestAnimationFrame(rodar);
  }

  function mover(y) {
    a.y = y;
    // La fila levantada no sale de su semana: más arriba de la primera o más abajo de la última no hay lugar.
    const min = a.arriba[0] - a.arriba[a.i0], max = a.arriba.at(-1) + a.alto.at(-1) - a.arriba[a.i0] - a.alto[a.i0];
    const dy = Math.min(max, Math.max(min, y + scrollY - a.desde));
    a.fila.style.transform = `translateY(${dy}px) scale(${ESCALA})`;
    // Cambia de lugar a media fila: una de abajo sube cuando el centro de la levantada pasa su borde de arriba, y una
    // de arriba baja cuando lo pasa su borde de abajo.
    const centro = a.arriba[a.i0] + a.alto[a.i0] / 2 + dy;
    let lugar = 0;
    a.filas.forEach((_, k) => { if (k !== a.i0 && centro > a.arriba[k] + (k < a.i0 ? a.alto[k] : 0)) lugar++; });
    if (lugar === a.lugar) return;
    a.lugar = lugar;
    const otras = a.filas.map((_, k) => k).filter(k => k !== a.i0);
    a.orden = [...otras.slice(0, lugar), a.i0, ...otras.slice(lugar)];
    let top = a.arriba[0];
    a.orden.forEach(k => { a.destino[k] = top; top += a.alto[k]; });
    a.filas.forEach((x, k) => { if (k !== a.i0) x.style.transform = a.destino[k] === a.arriba[k] ? '' : `translateY(${a.destino[k] - a.arriba[k]}px)`; });
    alCorrer(a.filas, a.orden);
  }

  // Con el dedo quieto cerca del borde de arriba o de abajo (sobre la barra de pestañas), la página se desplaza sola.
  function rodar() {
    if (!a) return;
    const arribaVisible = 60, abajoVisible = innerHeight - 110;
    const v = a.y < arribaVisible ? -Math.min(12, 2 + (arribaVisible - a.y) / 4) : a.y > abajoVisible ? Math.min(12, 2 + (a.y - abajoVisible) / 4) : 0;
    if (v) { scrollBy(0, v); mover(a.y); }
    a.rodando = requestAnimationFrame(rodar);
  }

  function soltar() {
    const g = a; a = null;
    cancelAnimationFrame(g.rodando);
    cayendo = true;
    g.fila.style.transition = `transform ${CAIDA}ms ease`;
    g.fila.style.transform = `translateY(${g.destino[g.i0] - g.arriba[g.i0]}px)`;
    setTimeout(() => terminar(g, false), CAIDA);
  }

  function cancelar() {
    const g = a; a = null;
    cancelAnimationFrame(g.rodando);
    terminar(g, true);
  }

  function terminar(g, cancelado) {
    cayendo = false;
    const cambio = !cancelado && g.orden.some((k, i) => k !== i);
    if (cambio) g.orden.forEach(k => lista.append(g.filas[k]));
    g.filas.forEach(x => { x.style.transform = ''; x.style.transition = ''; });
    g.fila.classList.remove('mp-levantada');
    lista.classList.remove('mp-reordenando');
    if (!cambio) { alCorrer(g.filas, g.filas.map((_, k) => k)); return; }
    alSoltar(g.orden.map(k => g.filas[k].dataset.mpDia));
  }

  // Al soltar con mouse, el clic que sigue no abre ni cierra la sesión.
  const tragarClic = () => {
    const fn = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    addEventListener('click', fn, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', fn, { capture: true }), 400);
  };
  const alMoverMouse = e => {
    if (a?.mouse && e.pointerId === a.dedo) { e.preventDefault(); mover(e.clientY); }
    else if (espera?.mouse && e.pointerId === espera.dedo && Math.hypot(e.clientX - espera.x, e.clientY - espera.y) > HOLGURA) dejarDeEsperar();
  };
  const alSoltarMouse = e => {
    if (a?.mouse && e.pointerId === a.dedo) { tragarClic(); e.type === 'pointercancel' ? cancelar() : soltar(); }
    else if (espera?.mouse) dejarDeEsperar();
    if (!a) { removeEventListener('pointermove', alMoverMouse); removeEventListener('pointerup', alSoltarMouse); removeEventListener('pointercancel', alSoltarMouse); }
  };
  cancelarActual = () => { dejarDeEsperar(); if (a) cancelar(); };

  // Se levanta desde la fila cerrada (el día y el nombre); lo de adentro de una sesión abierta (sus ejercicios y botones)
  // sigue siendo lo suyo.
  const filaDe = t => {
    const s = t?.closest?.('summary'), x = s?.parentElement;
    return x?.parentElement === lista && x.matches('[data-mp-ordenable]') ? x : null;
  };
  const delDedo = (ev, id) => [...ev.changedTouches].find(t => t.identifier === id);
  lista.addEventListener('touchstart', ev => {
    const fila = filaDe(ev.target);
    if (a || cayendo || ev.touches.length > 1 || !fila) { dejarDeEsperar(); return; }
    const t = ev.changedTouches[0];
    esperar(fila, t.clientX, t.clientY, t.identifier, false);
  }, { passive: true });
  lista.addEventListener('touchmove', ev => {
    if (a && !a.mouse) { const t = delDedo(ev, a.dedo); if (t) { ev.preventDefault(); mover(t.clientY); } return; }
    const t = espera && !espera.mouse && delDedo(ev, espera.dedo);
    if (t && Math.hypot(t.clientX - espera.x, t.clientY - espera.y) > HOLGURA) dejarDeEsperar();
  }, { passive: false });
  // Ya levantada, soltar no es un toque: no abre ni cierra la sesión.
  lista.addEventListener('touchend', ev => {
    if (a && !a.mouse && delDedo(ev, a.dedo)) { ev.preventDefault(); soltar(); } else dejarDeEsperar();
  }, { passive: false });
  lista.addEventListener('touchcancel', () => { if (a && !a.mouse) cancelar(); else dejarDeEsperar(); });
  lista.addEventListener('pointerdown', ev => {
    const fila = filaDe(ev.target);
    if (ev.pointerType === 'touch' || ev.button !== 0 || a || cayendo || !fila) return;
    esperar(fila, ev.clientX, ev.clientY, ev.pointerId, true);
    addEventListener('pointermove', alMoverMouse); addEventListener('pointerup', alSoltarMouse); addEventListener('pointercancel', alSoltarMouse);
  });
  lista.addEventListener('contextmenu', ev => { if (filaDe(ev.target)) ev.preventDefault(); });
}
