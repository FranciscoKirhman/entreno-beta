// La película de una figura 3D (app/img/figuras/<id>.bin, herramientas/figuras.mjs): 63 cuadros de 960 px en H.264, del
// músculo estirado al contraído, solo la ida. La app la recorre hacia adelante y hacia atrás (app/reproductor-figura.js).
// Es un formato propio y mínimo para no leer mp4 en el teléfono: un encabezado con lo que pide el decodificador y después
// los trozos tal como salieron. Números de menor a mayor (little endian):
//
//   0  "FIG1"            4  ancho (2)      6  alto (2)      8  cuántos cuadros (2)      10  largo de avcC (2)
//   12 avcC (perfil y parámetros del H.264), después 4 bytes por cuadro (el tamaño y, en el bit más alto, si es clave)
//      y después los trozos, uno tras otro
//
// Un cuadro clave se dibuja solo; los demás necesitan los anteriores desde el último clave. Por eso se pide de a grupos:
// un clave y los que lo siguen (8 cuadros).
import { cuadroEn } from './cuadros-movimiento.js';

const MARCA = 'FIG1', FIJO = 12, CLAVE = 0x80000000;

/** Junta una película. trozos: [{ datos: Uint8Array, clave }]. */
export function armarPelicula({ ancho, alto, avcC, trozos }) {
  const inicio = FIJO + avcC.length + 4 * trozos.length;
  const salida = new Uint8Array(inicio + trozos.reduce((a, t) => a + t.datos.length, 0)), v = new DataView(salida.buffer);
  for (let i = 0; i < 4; i++) salida[i] = MARCA.charCodeAt(i);
  [ancho, alto, trozos.length, avcC.length].forEach((x, i) => v.setUint16(4 + 2 * i, x, true));
  salida.set(avcC, FIJO);
  let lugar = inicio;
  trozos.forEach((t, i) => {
    v.setUint32(FIJO + avcC.length + 4 * i, (t.datos.length | (t.clave ? CLAVE : 0)) >>> 0, true);
    salida.set(t.datos, lugar);
    lugar += t.datos.length;
  });
  return salida;
}

/**
 * Lee una película: { codec, avcC, ancho, alto, n, trozos: [{ datos, clave }], grupos: [{ de, a }] } (a: el último cuadro
 * del grupo). Un archivo cortado o de otra cosa es un error: es como si no hubiera llegado.
 */
export function leerPelicula(archivo) {
  const b = archivo instanceof Uint8Array ? archivo : new Uint8Array(archivo), mal = que => { throw new Error(`Película: ${que}`); };
  if (b.length < FIJO || String.fromCharCode(...b.subarray(0, 4)) !== MARCA) mal('no es una figura');
  const v = new DataView(b.buffer, b.byteOffset, b.length), [ancho, alto, n, largo] = [4, 6, 8, 10].map(i => v.getUint16(i, true));
  let lugar = FIJO + largo + 4 * n;
  if (!n || largo < 4 || b.length < lugar) mal('encabezado incompleto');
  const avcC = b.subarray(FIJO, FIJO + largo), trozos = [], grupos = [];
  for (let i = 0; i < n; i++) {
    const x = v.getUint32(FIJO + largo + 4 * i, true), tamano = x & ~CLAVE, clave = (x & CLAVE) !== 0;
    if (!i && !clave) mal('no parte con un cuadro clave');
    trozos.push({ datos: b.subarray(lugar, lugar + tamano), clave });
    lugar += tamano;
    if (clave) grupos.push({ de: i, a: i }); else grupos.at(-1).a = i;
  }
  if (lugar !== b.length) mal('llegó cortada');
  const codec = `avc1.${[...avcC.subarray(1, 4)].map(x => x.toString(16).padStart(2, '0')).join('')}`;
  return { codec, avcC, ancho, alto, n, trozos, grupos };
}

const PARTIDA = [0, 0, 0, 1];

/**
 * Los mismos trozos en la otra manera de empaquetar H.264 (anexo B): los parámetros del avcC van delante de cada cuadro
 * clave y cada parte comienza con 0 0 0 1 en vez de su largo. Hay decodificadores que aceptan una y no la otra, y con esta
 * ffmpeg la lee sin mp4 (herramientas/figuras.mjs).
 */
export function enAnexoB({ avcC, trozos }) {
  if ((avcC[4] & 3) !== 3) throw new Error('Película: largos que no son de 4 bytes');
  const parametros = [];
  let i = 5;
  for (const mascara of [31, 255]) { // primero los SPS (su cuenta viene en 5 bits) y después los PPS
    for (let n = avcC[i++] & mascara; n > 0; n--) {
      const largo = avcC[i] << 8 | avcC[i + 1];
      parametros.push(...PARTIDA, ...avcC.subarray(i + 2, i + 2 + largo));
      i += 2 + largo;
    }
  }
  return trozos.map(({ datos, clave }) => {
    const antes = clave ? parametros.length : 0, salida = new Uint8Array(antes + datos.length), v = new DataView(salida.buffer);
    if (clave) salida.set(parametros);
    salida.set(datos, antes);
    for (let j = antes; j < salida.length;) { const largo = v.getUint32(j); v.setUint32(j, 1); j += 4 + largo; }
    return { datos: salida, clave };
  });
}

/** El grupo donde está el cuadro i. */
export const grupoDe = (grupos, i) => grupos.findIndex(g => i >= g.de && i <= g.a);

const MIRA = 1.6, PASO = 0.02; // segundos hacia adelante: más que cualquier pausa entre la ida y la vuelta

/**
 * Los grupos que hay que tener a los t segundos, primero el del cuadro que se ve: ese y el que viene. Se miran los cuadros
 * que se van a ver en el siguiente momento, así que en la pausa del final ya pide el grupo por el que se vuelve.
 */
export function gruposQueVienen({ grupos, n }, anim, t, velocidad = 1, cuantos = 2) {
  const salen = [];
  for (let d = 0; d <= MIRA; d += PASO) {
    const x = cuadroEn(anim, t + d * velocidad, n);
    // Entre dos cuadros se ven los dos: el más cercano va primero.
    for (const i of [Math.round(x), Math.floor(x), Math.ceil(x)]) {
      const g = grupoDe(grupos, i);
      if (!salen.includes(g)) salen.push(g);
      if (salen.length === cuantos) return salen;
    }
  }
  return salen;
}

/** Al recorrer con el dedo: el grupo del cuadro pedido y el vecino hacia donde va. antes: el cuadro del pedido anterior. */
export function gruposAlRecorrer({ grupos }, i, antes = i) {
  const g = grupoDe(grupos, i), vecino = g + (i < antes ? -1 : 1);
  return grupos[vecino] ? [g, vecino] : [g];
}
