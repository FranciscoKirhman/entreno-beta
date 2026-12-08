// Lo que cuenta la historia para armar el bloque siguiente (app/armar-bloque.js): qué es un bloque, qué busca el que
// viene y por qué toca ahora, en palabras simples y adaptado a la persona (8 de diciembre de 2026: al apretar "Armar el
// bloque siguiente" no se entendía qué era). Los textos dicen la meta; las cantidades salen siempre del plan armado,
// porque el tiempo de la sesión y los topes pueden dejar las series casi iguales aunque la fase pida más o menos.
import { semanasDelBloque } from './mesociclo.js';

/** Cada fase de nucleo/ciclos.js en simple. `meta` va en el título: "4 semanas para...". */
const FASE_SIMPLE = {
  base: { meta: 'Que cada movimiento te salga bien', notaras: 'Terminas con varias repeticiones guardadas, a propósito.' },
  acumulacion: { meta: 'Juntar buenas series para ganar músculo', notaras: 'Aquí lo que cuenta es la constancia.' },
  acumulacion_alta: { meta: 'Empujar un poco más', notaras: 'Este es el más exigente.' },
  intensificacion: { meta: 'Levantar más peso', notaras: 'En los principales haces menos repeticiones, con más peso.' },
  mantencion: { meta: 'Cuidar lo que ya ganaste', notaras: 'Lo importante es no bajar los pesos.' },
};
const META_SEGUN_OBJETIVO = {
  bajar_grasa: { acumulacion: 'Cuidar tu músculo mientras bajas grasa' },
  ganar_fuerza: { acumulacion: 'Construir la base para levantar más' },
  salud: { acumulacion: 'Ganar músculo y fuerza para el día a día' },
};

/** La fase en palabras simples, según el objetivo de la persona. */
export function faseSimple(fase, objetivo) {
  const f = FASE_SIMPLE[fase] || FASE_SIMPLE.acumulacion;
  return { ...f, meta: META_SEGUN_OBJETIVO[objetivo]?.[fase] || f.meta };
}

/** Por qué toca este bloque después del que termina. */
export function porQueAhora(anterior, fase, { nueva = false, rehacer = false } = {}) {
  if (rehacer) return 'Todavía no empieza, así que lo puedes elegir de nuevo.';
  if (nueva) return 'Terminaste la temporada. Partes otra vuelta, con los pesos que levantas ahora.';
  if (fase === 'mantencion') return 'Vienes de varias semanas de trabajo. Ahora toca aflojar un poco sin perder lo ganado.';
  if (fase === 'intensificacion') return anterior === 'intensificacion' ? 'Otro bloque de peso: sigues desde lo que ya levantas.' : 'Ya juntaste trabajo. Ahora lo usas para mover más peso.';
  if (fase === 'acumulacion_alta') return 'Tu cuerpo ya se acostumbró a este ritmo. Ahora le damos un empujón.';
  if (anterior === 'base') return 'Ya practicaste los movimientos. Ahora toca sumar.';
  return 'Repites este tipo de bloque, pero partes desde los pesos que ya levantas.';
}

/** Cuánto cambia de verdad el trabajo de la semana, con las series de los dos planes. */
export function cambioDeSeries(antes, despues) {
  const d = despues - antes;
  if (!antes || !despues) return '';
  return d === 0 ? 'Son las mismas series por semana que ahora.' : `${Math.abs(d) === 1 ? 'Es 1 serie' : `Son ${Math.abs(d)} series`} ${d > 0 ? 'más' : 'menos'} por semana que ahora.`;
}

const QUE_SEMANA = {
  partida: 'Partes con calma y encuentras tus pesos.',
  volumen: 'Haces más series que la semana anterior.',
  carga: 'Las mismas series. Si te salen todas las repeticiones, sube el peso.',
  intensidad: 'Menos series, con más peso.',
  descarga: 'Semana liviana, a propósito: descansas sin dejar de entrenar.',
};

/**
 * Las pantallas de la historia. No arma ni guarda nada.
 * @param macro la temporada con el bloque nuevo ya puesto (macroDelPlan con el plan nuevo)
 * @param anterior la fase del bloque que termina, o null
 * @param nueva true si parte otra temporada
 * @param rehacer true si ya estaba armado, no ha empezado y se elige de nuevo
 */
export function guionBloque({ plan, macro, anterior = null, nueva = false, rehacer = false, hoy }) {
  const b = macro?.bloques.find(x => x.n === macro.actual) || null;
  const fase = b?.fase || plan.fase || 'acumulacion', simple = faseSimple(fase, plan.objetivo);
  const semanas = (semanasDelBloque(plan, hoy) || []).map(w => ({ semana: w.semana, series: w.series, sesiones: w.sesiones, descarga: w.fase === 'descarga', desde: w.desde, titulo: w.fase === 'descarga' ? 'Descarga' : w.fase === 'partida' ? 'Partida' : w.titulo, texto: QUE_SEMANA[w.fase] }));
  const livianas = semanas.filter(w => w.descarga).length, fuertes = semanas.length - livianas;
  return {
    tipo: 'armar', id: `armar|${plan.inicio}`, titulo: 'Tu próximo bloque', fase, bloque: b?.n || 1,
    // Lo que dice el coach en la propuesta y en cada elección.
    frases: {
      propuesta: 'Lo armé con lo que ya haces. Toca lo que quieras cambiar.',
      prioridades: fase === 'mantencion' || fase === 'intensificacion' ? 'Elige hasta 3. Aunque este bloque es de menos series, esos reciben más que el resto.' : 'Elige hasta 3: reciben más series que el resto.',
      tiempo: fase === 'acumulacion_alta' ? 'Es el bloque más exigente: elige lo que de verdad vas a cumplir.' : 'Elige lo que de verdad vas a cumplir. Eso vale más que el plan perfecto.',
      ejercicios: fase === 'intensificacion' ? 'En un bloque de peso, repetir ayuda a ver cuánto subes.' : fase === 'base' ? 'Repetir ayuda a que la técnica te salga sin pensar.' : 'Todas funcionan: elige la que te den ganas de hacer.',
    },
    pantallas: [
      { id: 'que-viene', tema: 'morado', pose: 'explica', etiqueta: `Tu bloque ${b?.n || 1}${macro?.bloques.length > 1 ? ` de ${macro.bloques.length}` : ''}`, titulo: semanas.length > 1 ? `${semanas.length} semanas para ${simple.meta[0].toLowerCase()}${simple.meta.slice(1)}` : simple.meta, boton: '¿Qué me propones?',
        detalle: `Un bloque, o mesociclo, son unas semanas con una sola meta. ${simple.notaras}`, semanas, frase: porQueAhora(anterior, fase, { nueva, rehacer }),
        resumen: { titulo: livianas ? `${fuertes} ${fuertes === 1 ? 'semana fuerte' : 'semanas fuertes'} y ${livianas} liviana${livianas === 1 ? '' : 's'}` : `${fuertes} ${fuertes === 1 ? 'semana' : 'semanas'}`, texto: semanas.at(-1)?.descarga ? 'La última es para recuperar.' : 'Toca una para ver qué trae.' } },
      { id: 'propuesta', tema: 'azul', pose: 'pregunta', etiqueta: 'Mi propuesta', titulo: '¿Te calza?', boton: 'Me calza' },
      { id: 'listo', tema: 'naranjo', pose: 'celebra', etiqueta: 'Así queda' },
    ],
  };
}

/** Los tres caminos para los ejercicios: id, nombre, para qué sirve y cómo se dice en la propuesta. */
export const OPCIONES_EJERCICIOS = [
  ['mismos', 'Los mismos', 'Es más fácil ver cuánto avanzas.', 'Los mismos ejercicios'],
  ['algunos', 'Cambiar algunos', 'Siguen los principales y rota el resto.', 'Cambian algunos ejercicios'],
  ['variar', 'Variar más', 'Para no aburrirte.', 'Más ejercicios distintos'],
];
