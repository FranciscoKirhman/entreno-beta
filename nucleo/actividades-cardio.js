// Las actividades de cardio y cómo se reconocen en un texto del plan o en una serie guardada. Va sin importar nada, para
// que la usen el cardio, los premios y el servidor sin dar vueltas entre módulos.
//
// Francisco, 21 de diciembre de 2026: "hoy bailé en vez de hacer escalera y no tengo cómo poner el cardio dentro de las
// opciones, que son demasiado limitadas". Se sumaron once actividades y "Otra actividad", con el nombre que uno escriba.

const PIERNA = ['cadera', 'rodilla', 'tobillo'];

/**
 * sinId: no está en el catálogo de ejercicios de la base (series.ejercicio_id apunta ahí), así que se guarda por nombre.
 * mide: qué se anota además del tiempo: 'pisos', 'km' o nada (en un baile no hay kilómetros que escribir).
 */
export const CARDIOS = [
  { id: 'caminata', nombre: 'Caminata', otros: ['Caminar', 'Walking'], mide: 'km', equipamiento: [], carga_articular: PIERNA, imagen: 'img/ejercicios/mini/caminata.webp' },
  { id: 'caminata_inclinada', nombre: 'Caminata inclinada', mide: 'km', equipamiento: ['trotadora'], carga_articular: PIERNA, imagen: 'img/ejercicios/mini/caminata_inclinada.webp' },
  { id: 'trotadora', nombre: 'Trotadora', otros: ['Caminadora', 'Cinta de correr', 'Treadmill'], mide: 'km', equipamiento: ['trotadora'], carga_articular: PIERNA, imagen: 'img/ejercicios/mini/trotadora.webp' },
  { id: 'trote', nombre: 'Trote al aire libre', otros: ['Correr', 'Running', 'Jogging'], mide: 'km', equipamiento: [], carga_articular: PIERNA, imagen: 'img/ejercicios/mini/trote.webp' },
  { id: 'bicicleta', nombre: 'Bicicleta estática', otros: ['Bicicleta fija', 'Bici', 'Stationary bike'], sinId: true, mide: 'km', equipamiento: ['bicicleta'], carga_articular: ['cadera', 'rodilla'], imagen: 'img/equipos/bicicleta.webp' },
  { id: 'remoergometro', nombre: 'Remo ergómetro', otros: ['Remadora', 'Máquina de remo', 'Rowing', 'Concept2'], sinId: true, mide: 'km', equipamiento: ['remoergometro'], carga_articular: ['lumbar', 'hombro', 'codo', 'rodilla'], imagen: 'img/equipos/remoergometro.webp' },
  { id: 'escaladora', nombre: 'Escaladora', otros: ['Escalera infinita', 'Stairmaster', 'Stair climber', 'Stepmill'], mide: 'pisos', equipamiento: ['escaladora'], carga_articular: PIERNA, imagen: 'img/ejercicios/mini/escaladora.webp' },
  { id: 'saltos_tijera', nombre: 'Saltos de tijera', otros: ['Jumping jacks'], equipamiento: [], carga_articular: ['hombro', 'rodilla', 'tobillo'], imagen: 'img/ejercicios/mini/saltos_tijera.webp' },
  { id: 'patinador', nombre: 'Saltos de patinador', equipamiento: [], carga_articular: PIERNA, imagen: 'img/ejercicios/mini/patinador.webp' },
  { id: 'baile', nombre: 'Baile', sinId: true, equipamiento: [], carga_articular: PIERNA, imagen: 'img/cardio/baile.webp' },
  { id: 'eliptica', nombre: 'Elíptica', otros: ['Elliptical'], sinId: true, mide: 'km', equipamiento: [], carga_articular: ['cadera', 'rodilla'], imagen: 'img/cardio/eliptica.webp' },
  { id: 'spinning', nombre: 'Spinning', sinId: true, equipamiento: [], carga_articular: ['cadera', 'rodilla'], imagen: 'img/cardio/spinning.webp' },
  { id: 'ciclismo', nombre: 'Ciclismo al aire libre', sinId: true, mide: 'km', equipamiento: [], carga_articular: ['cadera', 'rodilla'], imagen: 'img/cardio/ciclismo.webp' },
  { id: 'cuerda', nombre: 'Saltar la cuerda', otros: ['Salto a la comba', 'Comba', 'Brincar la cuerda', 'Jump rope'], sinId: true, equipamiento: [], carga_articular: ['rodilla', 'tobillo'], imagen: 'img/cardio/cuerda.webp' },
  { id: 'natacion', nombre: 'Natación', otros: ['Nadar', 'Swimming'], sinId: true, mide: 'km', equipamiento: [], carga_articular: ['hombro'], imagen: 'img/cardio/natacion.webp' },
  { id: 'trekking', nombre: 'Trekking', otros: ['Senderismo', 'Hiking'], sinId: true, mide: 'km', equipamiento: [], carga_articular: PIERNA, imagen: 'img/cardio/trekking.webp' },
  { id: 'futbol', nombre: 'Fútbol', sinId: true, equipamiento: [], carga_articular: PIERNA, imagen: 'img/cardio/futbol.webp' },
  { id: 'tenis_padel', nombre: 'Tenis o pádel', sinId: true, equipamiento: [], carga_articular: ['hombro', 'codo', 'rodilla', 'tobillo'], imagen: 'img/cardio/tenis_padel.webp' },
  { id: 'boxeo', nombre: 'Boxeo', sinId: true, equipamiento: [], carga_articular: ['hombro', 'codo', 'muneca'], imagen: 'img/cardio/boxeo.webp' },
  { id: 'clase_grupal', nombre: 'Clase grupal', sinId: true, equipamiento: [], carga_articular: PIERNA, imagen: 'img/cardio/clase_grupal.webp' },
];

const PROPIO = 'propio:';
// Una serie sin id puede ser un ejercicio propio por tiempo o algo importado: con esta marca se sabe que fue cardio.
const MARCA = 'Cardio: ';
const sinTildes = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const raiz = c => sinTildes(c.nombre.replace(/ estática| al aire libre/g, ''));
const PORLARGO = [...CARDIOS].sort((a, b) => b.nombre.length - a.nombre.length);

/** El nombre que escribió la persona, listo para el plan: sin números ni puntuación, que confundirían los minutos. */
export const limpiarActividad = t => {
  const n = String(t || '').replace(/[\d.:;,<>|\n\r–—-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim();
  return n.length < 2 ? '' : n[0].toUpperCase() + n.slice(1);
};
const propio = nombre => ({ id: PROPIO + nombre, nombre, sinId: true, propio: true, equipamiento: [], carga_articular: [], imagen: 'img/cardio/otra.webp' });

/** Una actividad escrita a mano. Si ya está en la lista ("baile", "natacion"), es esa. null si no dice nada. */
export function actividadPropia(texto) {
  const nombre = limpiarActividad(texto);
  return nombre ? CARDIOS.find(c => sinTildes(c.nombre) === sinTildes(nombre) || raiz(c) === sinTildes(nombre)) || propio(nombre) : null;
}

/** La actividad de un id, también de una escrita a mano ("propio:Zumba"). */
export const cardioPorId = id => CARDIOS.find(c => c.id === id)
  || (String(id || '').startsWith(PROPIO) && limpiarActividad(String(id).slice(PROPIO.length)) ? propio(limpiarActividad(String(id).slice(PROPIO.length))) : null);

/** La escaladora se nombra de muchas formas: "Escaleras 15 minutos", "Escalera", "Stair Machine". */
export const esEscalera = texto => /escal(era|eras|adora)|stair/i.test(String(texto || ''));

/** La actividad de un texto del plan ("Baile 20 minutos."). null si el texto no nombra ninguna. */
export function cardioDeTexto(texto) {
  if (esEscalera(texto)) return CARDIOS.find(c => c.id === 'escaladora');
  const t = sinTildes(texto);
  // Palabra entera: "Baile" no es "Bailetón", que alguien pudo escribir como su propia actividad.
  const conocida = PORLARGO.find(c => t.startsWith(raiz(c)) && !/[a-z]/.test(t[raiz(c).length] || ''));
  if (conocida) return conocida;
  // Solo la forma exacta que escribe textoCardio: "Intervalos: 6 × 1 minuto..." o una frase del plan no son una actividad.
  const m = String(texto || '').match(/^([^\d.:;,]{2,40}) \d+ minutos\./);
  return m && !/^(intervalos|cardio)\b/i.test(m[1]) ? propio(limpiarActividad(m[1])) : null;
}

/** Las actividades que calzan con lo buscado en el banco: "baile", "spinning", "trotar no", "eliptica". Hasta 3. */
export function buscarCardio(texto) {
  const t = sinTildes(String(texto || '').trim());
  if (t.length < 3) return [];
  if (esEscalera(t)) return CARDIOS.filter(c => c.id === 'escaladora');
  // Como se le diga en cada país ("caminadora", "cinta", "comba"): primero lo que calza con su nombre.
  const calza = n => { const x = sinTildes(n); return x.startsWith(t) || x.split(/\s+/).some(p => p.startsWith(t)); };
  return [...CARDIOS.filter(c => calza(c.nombre)), ...CARDIOS.filter(c => !calza(c.nombre) && (c.otros || []).some(calza))].slice(0, 3);
}

/** Cómo se guarda en una serie: con el id del catálogo si lo tiene; si no, por el nombre. */
export const serieDeCardio = c => ({ ejercicio_id: c && !c.sinId ? c.id : null, ejercicio_nombre: c?.propio ? MARCA + c.nombre : c?.nombre || 'Cardio' });

/** ¿Esta serie guardada es de esta actividad? La bicicleta, el baile y las demás sin id se reconocen por el nombre. */
export const esDeCardio = (serie, c) => Boolean(serie && c) && (serie.ejercicio_id ? serie.ejercicio_id === c.id : serie.ejercicio_nombre === serieDeCardio(c).ejercicio_nombre);

/** La actividad de cardio de una serie guardada, o null si no es cardio. */
export function cardioDeSerie(s) {
  if (!s) return null;
  if (s.ejercicio_id) return CARDIOS.find(c => c.id === s.ejercicio_id) || null;
  const n = String(s.ejercicio_nombre || '');
  return CARDIOS.find(c => c.sinId && c.nombre === n) || (n.startsWith(MARCA) ? cardioPorId(PROPIO + n.slice(MARCA.length)) : null);
}
