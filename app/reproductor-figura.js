// Muestra la película de una figura 3D (nucleo/pelicula-figura.js) en un lienzo, en cualquier cuadro y en los dos
// sentidos. Usa el decodificador del teléfono (WebCodecs, iPhone con iOS 16.4 o más). No es un <video>: en modo de bajo
// consumo el iPhone no deja que parta solo, y aquí hay que ir, volver, ir lento y seguir el dedo.
// Descomprimida entera ocuparía más de 80 MB: en memoria hay solo dos grupos de 8 cuadros, el que se ve y el que viene.
// Si el teléfono no logra mostrarla, avisa (alFallar) y la app sigue con la tira de la misma figura (app/imagenes.js). El
// motivo queda anotado en el teléfono (app/registro-figuras.js).
import { enAnexoB, grupoDe, leerPelicula } from '../nucleo/pelicula-figura.js';
import { anotarFalla, anotarVista } from './registro-figuras.js';

const US = 16667;        // la hora que lleva cada cuadro (en microsegundos): sirve para reconocerlo cuando sale
// Un grupo sale en centésimas (el primero demora más: hay que abrir el decodificador). Si no llega, quedó pegado.
const ESPERA_MS = 1500, ESPERA_PRIMERO_MS = 4000;
const PAUSAS_MS = [300, 1000]; // antes de cada nuevo intento: una caída por algo pasajero no gasta todos en un instante
const GUARDADAS = 4;     // películas ya bajadas (unos 250 KB cada una): abrir en grande no la baja de nuevo

// Las dos maneras de entregar H.264. isConfigSupported no ayuda a elegir: Safari dice que sí a configuraciones que después
// fallan (comprobado el 26 de diciembre de 2026), así que se prueba con la película misma. Cada una pide lo mínimo: el
// color, las medidas y la prisa no cambian nada ni en Safari ni en Chrome.
const FORMAS = [
  { nombre: 'avcC', abrir: p => ({ codec: p.codec, description: p.avcC }), trozos: p => p.trozos },
  { nombre: 'anexo B', abrir: p => ({ codec: p.codec }), trozos: p => enAnexoB(p) },
];
// Lo que se sabe de este teléfono, para todas las fichas: con qué forma funciona, si ya mostró una película y si hay que
// devolverle cada cuadro de inmediato.
let forma = 0, funciono = false, copiar = false;
export const hayDecodificador = () => typeof VideoDecoder === 'function' && typeof EncodedVideoChunk === 'function';
let sirve = hayDecodificador();
/** Si este teléfono puede mostrar las películas. */
export const puedePelicula = () => sirve;
// Darse por vencido dura hasta salir y volver a la app: el iPhone puede cerrar el decodificador por algo pasajero.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') return;
  sirve = hayDecodificador();
  if (!funciono) forma = 0;
});

const bajadas = new Map();
/** Baja y lee una película. Si falla no queda guardada: el siguiente intento la pide de nuevo. */
export function bajarPelicula(src) {
  const hay = bajadas.get(src);
  bajadas.delete(src);
  const p = hay || fetch(src).then(r => { if (!r.ok) throw new Error(`${src}: ${r.status}`); return r.arrayBuffer(); }).then(leerPelicula);
  bajadas.set(src, p);
  if (!hay) p.catch(() => { if (bajadas.get(src) === p) bajadas.delete(src); });
  while (bajadas.size > GUARDADAS) bajadas.delete(bajadas.keys().next().value);
  return p;
}

/**
 * El reproductor de una película en un lienzo.
 *   mostrar(x, grupos): el cuadro x (con decimales se mezclan los dos vecinos) y los grupos que se van a necesitar, en
 *     orden. Si el cuadro todavía no está, se ve el anterior y este aparece apenas sale; siempre gana el último pedido.
 *   soltar(): libera los cuadros y el decodificador, sin borrar lo que se ve. El siguiente mostrar() lo abre de nuevo.
 * alMostrar: cuando aparece el primer cuadro. alFallar: cuando el teléfono no logra mostrarla.
 */
export function crearReproductor(lienzo, pelicula, { alMostrar = null, alFallar = null } = {}) {
  const { ancho, alto, grupos } = pelicula, ctx = lienzo.getContext('2d');
  lienzo.width = ancho; lienzo.height = alto;
  const cuadros = new Map(), completos = new Set();
  let quiere = null, visto = '', aparecio = false, caidas = 0, terminado = false, noDibuja = false;
  let decodificador = null, trozos = null, enCurso = null, reloj = 0, pausa = 0;

  const botar = i => { cuadros.get(i)?.close(); cuadros.delete(i); };

  function dibujar() {
    if (!quiere) return;
    const abajo = Math.floor(quiere.x), encima = Math.ceil(quiere.x), parte = Math.round((quiere.x - abajo) * 20) / 20;
    // Si de los dos vecinos hay uno solo (el otro grupo viene saliendo), ese.
    const usa = (parte === 0 ? [abajo] : parte === 1 ? [encima] : [abajo, encima]).filter(i => cuadros.has(i));
    if (!usa.length) return;
    const clave = usa.length > 1 ? `${abajo}+${parte}` : String(usa[0]);
    if (clave === visto) return;
    try {
      ctx.globalAlpha = 1;
      ctx.drawImage(cuadros.get(usa[0]), 0, 0, ancho, alto);
      if (usa.length > 1) { ctx.globalAlpha = parte; ctx.drawImage(cuadros.get(encima), 0, 0, ancho, alto); }
      // La primera vez se comprueba que el cuadro de verdad quedó en el lienzo: la figura es opaca en todas partes.
      if (!funciono && !ctx.getImageData(ancho / 2, alto / 2, 1, 1).data[3]) throw new Error('el lienzo quedó vacío');
    } catch (e) { noDibuja = true; return caer('dibujar', e); } // un cuadro que ya no sirve (el iPhone recuperó su memoria)
    visto = clave;
    noDibuja = false;
    if (!aparecio) { aparecio = true; alMostrar?.(); }
  }

  /** Cierra el decodificador y olvida lo que estaba sacando. */
  function apagar() {
    clearTimeout(reloj);
    clearTimeout(pausa);
    pausa = 0;
    enCurso = null;
    const d = decodificador;
    decodificador = null;
    if (d && d.state !== 'closed') try { d.close(); } catch { /* ya estaba cerrado */ }
  }

  /**
   * Se cayó o quedó pegado. Si este teléfono ya mostró una película es algo pasajero (la app volvió del fondo, por
   * ejemplo): parte de nuevo desde lo que se quiere ver. Si nunca ha mostrado una, prueba la otra forma de entregarla.
   */
  function caer(paso, error = null) {
    const { salieron = 0, desde = performance.now() } = enCurso || {};
    vaciar();
    if (terminado || document.visibilityState === 'hidden') return; // en el fondo es normal: se retoma al volver
    anotarFalla({ forma: FORMAS[forma].nombre + (copiar ? ' con copia' : ''), paso, error, salieron, ms: performance.now() - desde });
    caidas++;
    const pegado = paso === 'esperar';
    // Hay teléfonos que prestan pocos cuadros a la vez y esperan que se devuelvan: si salieron algunos y ahí quedó, se
    // copian y se devuelven de inmediato.
    if (pegado && salieron && !copiar) copiar = true;
    else if (!funciono) forma++;
    const nada = !funciono && !FORMAS[forma];
    // Si nunca ha mostrado una, no se espera dos veces: se ve el respaldo y la próxima ficha sigue probando.
    if (nada || caidas > PAUSAS_MS.length || pegado && !funciono) {
      if (nada) forma = 0;
      if (nada || funciono) sirve = false;
      terminado = true;
      soltar();
      document.removeEventListener('visibilitychange', avanzar);
      alFallar?.();
      return;
    }
    pausa = setTimeout(() => { pausa = 0; avanzar(); }, PAUSAS_MS[caidas - 1]);
  }

  function vaciar() {
    apagar();
    for (const i of [...cuadros.keys()]) botar(i);
    completos.clear();
  }

  function encender() {
    const este = decodificador = new VideoDecoder({
      output: cuadro => recibir(este, cuadro),
      error: e => { if (este === decodificador) caer('decodificar', e); },
    });
    trozos = FORMAS[forma].trozos(pelicula);
    este.configure(FORMAS[forma].abrir(pelicula));
  }

  async function recibir(de, cuadro) {
    const i = Math.round(cuadro.timestamp / US);
    if (de === decodificador && enCurso) enCurso.salieron++;
    if (de !== decodificador || !quiere?.grupos.includes(grupoDe(grupos, i))) { cuadro.close(); return; }
    let imagen = cuadro;
    if (copiar) {
      let error = null;
      try { imagen = await createImageBitmap(cuadro); } catch (e) { error = e; }
      cuadro.close();
      if (error) { if (de === decodificador) caer('copiar', error); return; }
      if (de !== decodificador || !quiere?.grupos.includes(grupoDe(grupos, i))) { imagen.close(); return; }
    }
    botar(i);
    cuadros.set(i, imagen);
    dibujar();
  }

  /** Saca el primer grupo que falta. De a uno: así, al arrastrar rápido, lo que ya no se quiere nunca hace fila. */
  function avanzar() {
    if (enCurso || pausa || !quiere || terminado || document.visibilityState === 'hidden') return;
    const g = quiere.grupos.find(x => !completos.has(x));
    if (g === undefined) return;
    const este = enCurso = { g, entero: true, salieron: 0, desde: performance.now() };
    reloj = setTimeout(() => { if (enCurso === este) caer('esperar'); }, funciono ? ESPERA_MS : ESPERA_PRIMERO_MS);
    let paso = 'abrir';
    try {
      if (decodificador?.state !== 'configured') encender();
      paso = 'entregar';
      const { de, a } = grupos[g];
      for (let i = de; i <= a; i++) decodificador.decode(new EncodedVideoChunk({ type: trozos[i].clave ? 'key' : 'delta', timestamp: i * US, duration: US, data: trozos[i].datos }));
      decodificador.flush().then(() => {
        if (enCurso !== este) return;
        if (!este.salieron) return caer('sacar'); // dijo que terminó y no entregó nada
        clearTimeout(reloj);
        enCurso = null;
        if (!noDibuja) caidas = 0;
        if (!funciono) { funciono = true; anotarVista({ forma: FORMAS[forma].nombre + (copiar ? ' con copia' : ''), ms: performance.now() - este.desde }); }
        if (este.entero) completos.add(g);
        avanzar();
      }, () => { /* lo avisa error, o se apagó a propósito */ });
    } catch (e) { caer(paso, e); }
  }

  function soltar() {
    vaciar();
    quiere = null;
    visto = '';
  }

  // Lo que quedó a medias al salir de la app se retoma al volver, aunque la figura esté en pausa o no haya aparecido.
  document.addEventListener('visibilitychange', avanzar);
  return {
    n: pelicula.n,
    mostrar(x, pide) {
      if (terminado) return;
      quiere = { x, grupos: pide };
      if (enCurso && !pide.includes(enCurso.g)) enCurso.entero = false; // se pidió otro lugar: lo que salga no se guarda
      for (const g of [...completos]) if (!pide.includes(g)) completos.delete(g);
      for (const i of [...cuadros.keys()]) if (!pide.includes(grupoDe(grupos, i))) botar(i);
      dibujar();
      avanzar();
    },
    soltar,
    cerrar() { terminado = true; soltar(); document.removeEventListener('visibilitychange', avanzar); },
    get enMemoria() { return cuadros.size; },
  };
}
