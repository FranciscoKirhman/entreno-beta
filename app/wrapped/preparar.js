/* La carga: deja todo hecho antes de abrir (sombreadores, escenas, números y figuras) y mide el teléfono con las escenas
   de verdad, para elegir la calidad más alta que aguante fluida. Trabaja en pedazos cortos, con la pantalla a la vista y
   sin que nadie la esté tocando, para no trabar lo que hay debajo. */
import { crearLiquido, exige, hayObrero } from './liquido.js';
import { crearPelis, PIDE, tieneMalla } from './pelis.js';
import { historiasDe } from './historias.js';
import { tomasDe } from './resumen.js';
import { TOPE, PISO, puntosQueCaben } from './calidad.js';
const mediana = a => [...a].sort((x, y) => x - y)[a.length >> 1];
/** El tamaño que va a tener el visor: a lo alto de la pantalla, y nunca más ancho que un teléfono. */
export const visor = (an = innerWidth, al = innerHeight) => [Math.min(an, Math.round(al * .655)), al];

export function prepararWrapped({ w, medida = visor(), dprMax = 3, alAvance = () => {}, puede = () => true, plazo = 25000 }) {
  const o = { w, listo: null, avance: 0, roto: false, apurado: false, marcas: {}, puntos: {}, escala: 1.5, cada: 1 / 60, terminado: false }, t0 = performance.now(); let toque = 0, muerto = false, activo = 0;
  const nota = () => { toque = performance.now(); }, oye = ['pointerdown', 'pointermove', 'scroll', 'keydown'], pon = f => oye.forEach(e => window[f](e, nota, { passive: true, capture: true })); pon('addEventListener');
  const ms = n => new Promise(r => setTimeout(r, n));
  /** Deja pasar un cuadro; espera si la app no está a la vista o si la están usando. El plazo cuenta solo el tiempo trabajado. */
  const espera = () => document.hidden || (!o.apurado && (performance.now() - toque < 350 || !puede()));
  const respiro = async () => { do { const z = performance.now(), quieta = espera(); await ms(o.apurado ? 0 : quieta ? 120 : 12); if (muerto) throw Error('cancelada'); if (!quieta) activo += Math.min(300, performance.now() - z); if (activo > plazo) throw Error('demora'); } while (espera()); };
  o.apura = () => { o.apurado = true; };
  o.suelta = () => { if (muerto) return; muerto = true; pon('removeEventListener'); if (o.L) { o.L.gl.getExtension('WEBGL_lose_context')?.loseContext(); o.L = o.P = null; } };
  let hecho = 0, total = 1; const suma = (n, f = 1) => { hecho += n; o.avance = Math.min(1, hecho / total); alAvance(o.avance); };
  /** Milisegundos que tarda la tarjeta gráfica en n cuadros, sin detener la página mientras tanto. */
  async function tarda(gl, f, n) { const t = performance.now(); for (let i = 0; i < n; i++) f(i); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); const c = new MessageChannel(); let r; for (;;) { await new Promise(ok => { c.port1.onmessage = ok; c.port2.postMessage(0); }); const q = gl.clientWaitSync(s, 0, 0); if (q === gl.ALREADY_SIGNALED || q === gl.CONDITION_SATISFIED) { r = performance.now() - t; break; } if (q === gl.WAIT_FAILED || performance.now() - t > 2500) { r = NaN; break; } } gl.deleteSync(s); c.port1.close(); return r / n; }

  o.listo = (async () => {
    const hist = o.hist = historiasDe(w), usa = [...new Set(hist.flatMap(h => [h.peli, ...h.actos.map(a => a.peli)]).filter(Boolean))], formas = hist.flatMap(h => { h.f = {}; return Object.entries(h.formas).map(([n, fn]) => [h, n, fn]); });
    total = 40 + usa.length * 30 + 120 + formas.length * 22 + usa.length * 90 + 60; const marca = (n, t) => { o.marcas[n] = Math.round((o.marcas[n] || 0) + performance.now() - t); };
    /* el ritmo de la pantalla sin nada pesado: con el ahorro de batería son 30 cuadros y no 60 */
    const saltos = []; let ant = 0, mira = true; const pulso = n => { if (ant && n - ant < 60) saltos.push((n - ant) / 1000); ant = n; if (mira && saltos.length < 40) requestAnimationFrame(pulso); }; requestAnimationFrame(pulso);
    await respiro(); let t = performance.now(); const cv = o.cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); const L = o.L = crearLiquido(cv); if (!L) throw Error('sin-graficos'); cv.addEventListener('webglcontextlost', () => { o.roto = true; o.alPerder?.(); }); await respiro(); const P = o.P = crearPelis(L.gl), K = P.K, gl = L.gl; marca('motor', t); suma(40);
    /* los números y figuras se dibujan aquí y se inflan en el hilo aparte, mientras se arma lo demás */
    t = performance.now(); let vienen = 0; const sube = f => { if (muerto) return; L.subir(f); vienen--; suma(12); }; for (const [h, n, fn] of formas) { await respiro(); const f = h.f[n] = fn(); vienen++; suma(10); if (!hayObrero()) { await respiro(); exige(f); } if (f.dat) f.alListo = () => sube(f); else sube(f); } marca('dibujos', t);
    t = performance.now(); for (const n of usa) { while (hayObrero() && !(PIDE[n] || []).every(tieneMalla)) await respiro(); await respiro(); P.escena(n, w); suma(30); } marca('escenas', t);
    t = performance.now(); let va = 0; for (;;) { const [a, b] = K.compilados(), [c, d] = L.compilados(), q = (a + c) / (b + d) * 120; suma(q - va); va = q; if (a + c >= b + d) break; await respiro(); } marca('sombreadores', t);
    /* primera pasada de cada escena, que es la lenta, y después la medición */
    t = performance.now(); mira = false; o.cada = saltos.length > 8 ? Math.max(1 / 125, Math.min(1 / 28, mediana(saltos))) : 1 / 60; const [an, al] = medida, dpr = o.dpr = Math.min(dprMax, devicePixelRatio || 1), lado = e => [Math.round(an * e / 2) * 2, Math.round(al * e / 2) * 2], area = an * al, tomas = tomasDe(w, { L, P }), de = { isla: 'moais', estudio: 'discos', gimnasio: 'barra', torre: 'torre' }, prueba = {};
    for (const n of usa) { const T = tomas.find(x => x.id === de[n]) || (n === 'torre' && tomas.find(x => x.id === 'fuerza')); prueba[n] = T ? { va: () => { T.golpe = null; T.monta(); for (let i = 1; i <= 24; i++) { const q = K.pinta; K.pinta = () => {}; T.paso(i / 24 * T.dur, T.dur / 24); K.pinta = q; } }, sale: () => T.sale?.(), E: P.escena(n, w) } : { va: () => { const E = P.escena(n, w); E.hora?.(16, 1); E.humo = []; }, sale() {}, E: P.escena(n, w) }; }
    L.medir(an, al, dpr); const probar = lado(Math.min(dpr, 1.5)); K.medir(...probar); let base = 0;
    { const f = formas.map(([h, n]) => h.f[n]).find(x => x.t); if (f) { L.pone(0, f, 0, -al / an * 25, 1); L.capas[0].m.fija(1); } L.peli = [K.tex, K.tex]; L.av = 1; await tarda(gl, L.pintar, 1); await respiro(); base = Math.min(await tarda(gl, L.pintar, 2), await tarda(gl, L.pintar, 2)); L.vaciar(); suma(60); }
    const caben = o.cada * 1000 * .62; o.base = base;
    for (const n of usa) { const { va, sale, E } = prueba[n], px = probar[0] * probar[1]; await respiro(); let t1 = performance.now(); va(); (o.va ||= {})[n] = Math.round(performance.now() - t1); E.puntos = 0; await tarda(gl, () => K.pinta(E), 1); suma(40); await respiro(); let g = 1e9, c = 1e9; const uno = await tarda(gl, () => K.pinta(E), 1), lerdo = !(uno < caben * 8); if (lerdo) g = c = uno; else for (let i = 0; i < 2; i++) { E.puntos = 0; g = Math.min(g, await tarda(gl, () => K.pinta(E), 2)); E.puntos = px * .36; c = Math.min(c, await tarda(gl, () => K.pinta(E), 2)); await respiro(); } sale(); suma(50); const b = Math.max(0, (g - c) / (px * .64)), a = Math.max(0, g - b * px), sirve = g > .15; o.puntos[n] = E.puntos = lerdo ? Math.round(area * PISO) : sirve ? puntosQueCaben({ a: a + base, b, ms: caben, piso: area * PISO, tope: area * Math.min(dpr, TOPE) ** 2 }) : Math.round(area * Math.min(dpr, 1.8) ** 2); (o.medido ||= {})[n] = [+c.toFixed(2), +g.toFixed(2), +Math.sqrt(E.puntos / area).toFixed(2)]; }
    marca('medir', t); o.escala = Math.min(Math.min(dpr, TOPE), Math.sqrt(Math.max(area, ...Object.values(o.puntos)) / area)); await respiro(); K.medir(...lado(o.escala)); L.vaciar(); L.peli = [null, null];
    t = performance.now(); while (vienen > 0) { await respiro(); if (performance.now() - t0 > plazo) break; } marca('esperar', t);
    o.medida = medida; o.marcas.total = Math.round(performance.now() - t0); pon('removeEventListener'); o.terminado = true; o.avance = 1; alAvance(1); return o;
  })();
  o.listo.catch(() => {}); return o;
}
