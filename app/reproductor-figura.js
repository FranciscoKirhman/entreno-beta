// Muestra la película de una figura 3D (nucleo/pelicula-figura.js) en un lienzo, en cualquier cuadro y en los dos
// sentidos. Usa el decodificador del teléfono (WebCodecs, iPhone con iOS 16.4 o más). No es un <video>: en modo de bajo
// consumo el iPhone no deja que parta solo, y aquí hay que ir, volver, ir lento y seguir el dedo.
// Descomprimida entera ocuparía más de 80 MB: en memoria hay solo dos grupos de 8 cuadros, el que se ve y el que viene.
import { grupoDe, leerPelicula } from '../nucleo/pelicula-figura.js';

const US = 16667;        // la hora que lleva cada cuadro (en microsegundos): sirve para reconocerlo cuando sale
// Un grupo sale en centésimas (el primero demora más: hay que abrir el decodificador). Si no llega, quedó pegado.
const ESPERA_MS = 1500, ESPERA_PRIMERO_MS = 5000;
const INTENTOS = 3;      // caídas seguidas, sin sacar ningún grupo entre medio, antes de darse por vencido
const COLOR = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };
const GUARDADAS = 4;     // películas ya bajadas (unos 250 KB cada una): abrir en grande no la baja de nuevo

let sirve = typeof VideoDecoder === 'function' && typeof EncodedVideoChunk === 'function';
/** Si este teléfono puede mostrar las películas. */
export const puedePelicula = () => sirve;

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
  const { codec, avcC, ancho, alto, trozos, grupos } = pelicula, ctx = lienzo.getContext('2d');
  lienzo.width = ancho; lienzo.height = alto;
  const cuadros = new Map(), completos = new Set();
  let quiere = null, visto = '', aparecio = false, funciono = false, caidas = 0, copiar = false, terminado = false, sinDibujar = 0;
  let decodificador = null, enCurso = null, reloj = 0;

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
    } catch { return caer(++sinDibujar >= INTENTOS); } // un cuadro que ya no sirve (el iPhone recuperó su memoria)
    visto = clave;
    sinDibujar = 0;
    if (!aparecio) { aparecio = true; alMostrar?.(); }
  }

  /** Cierra el decodificador y olvida lo que estaba sacando. */
  function apagar() {
    clearTimeout(reloj);
    enCurso = null;
    const d = decodificador;
    decodificador = null;
    if (d && d.state !== 'closed') try { d.close(); } catch { /* ya estaba cerrado */ }
  }

  /** Se cayó (la app volvió del fondo, por ejemplo) o quedó pegado: parte de nuevo desde lo que se quiere ver. */
  function caer(definitivo = false) {
    vaciar();
    if (terminado) return;
    if (document.visibilityState !== 'hidden') caidas++;
    if (definitivo || caidas >= INTENTOS) {
      if (!funciono) sirve = false; // nunca sacó un cuadro: este teléfono no puede, y las demás fichas ya no lo intentan
      terminado = true;
      soltar();
      alFallar?.();
      return;
    }
    avanzar();
  }

  function vaciar() {
    apagar();
    for (const i of [...cuadros.keys()]) botar(i);
    completos.clear();
  }

  function encender() {
    const este = decodificador = new VideoDecoder({
      output: cuadro => recibir(este, cuadro),
      error: e => { if (este === decodificador) caer(e?.name === 'NotSupportedError'); },
    });
    este.configure({ codec, description: avcC, codedWidth: ancho, codedHeight: alto, optimizeForLatency: true, colorSpace: COLOR });
  }

  async function recibir(de, cuadro) {
    const i = Math.round(cuadro.timestamp / US);
    if (de === decodificador && enCurso) enCurso.salio = true;
    if (de !== decodificador || !quiere?.grupos.includes(grupoDe(grupos, i))) { cuadro.close(); return; }
    let imagen = cuadro;
    if (copiar) {
      try { imagen = await createImageBitmap(cuadro); } catch { imagen = null; }
      cuadro.close();
      if (!imagen) return;
      if (de !== decodificador || !quiere?.grupos.includes(grupoDe(grupos, i))) { imagen.close(); return; }
    }
    botar(i);
    cuadros.set(i, imagen);
    dibujar();
  }

  /** Saca el primer grupo que falta. De a uno: así, al arrastrar rápido, lo que ya no se quiere nunca hace fila. */
  function avanzar() {
    if (enCurso || !quiere || terminado || document.visibilityState === 'hidden') return;
    const g = quiere.grupos.find(x => !completos.has(x));
    if (g === undefined) return;
    const este = enCurso = { g, entero: true, salio: false };
    // Hay teléfonos que prestan pocos cuadros a la vez y esperan que se devuelvan: si salieron algunos y ahí quedó, se copian
    // y se devuelven de inmediato. Si no salió ninguno, es otra cosa (un teléfono ocupado): basta con partir de nuevo.
    reloj = setTimeout(() => { if (enCurso === este) { copiar ||= este.salio; caer(); } }, funciono ? ESPERA_MS : ESPERA_PRIMERO_MS);
    try {
      if (decodificador?.state !== 'configured') encender();
      const { de, a } = grupos[g];
      for (let i = de; i <= a; i++) decodificador.decode(new EncodedVideoChunk({ type: trozos[i].clave ? 'key' : 'delta', timestamp: i * US, duration: US, data: trozos[i].datos }));
      decodificador.flush().then(() => {
        if (enCurso !== este) return;
        clearTimeout(reloj);
        enCurso = null;
        caidas = 0;
        funciono = true;
        if (este.entero) completos.add(g);
        avanzar();
      }, () => { /* lo avisa error, o se apagó a propósito */ });
    } catch { caer(); }
  }

  function soltar() {
    vaciar();
    quiere = null;
    visto = '';
  }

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
    cerrar() { terminado = true; soltar(); },
    get enMemoria() { return cuadros.size; },
  };
}
