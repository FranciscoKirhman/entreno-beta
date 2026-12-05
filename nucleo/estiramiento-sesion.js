// Estiramiento de cierre según los ejercicios de la sesión, para las sesiones que no lo traen (las armadas desde cero y
// las del motor del plan). Es opcional y corto: estirar después de entrenar ayuda a mantener la movilidad, pero no reduce de forma importante
// el dolor muscular de los días siguientes (Herbert, de Noronha y Kamper, Cochrane 2011). Cada paso dura 30 s por lado,
// dentro de los 10 a 30 s que recomienda el ACSM para mantener un estiramiento, y sube con el tiempo (abajo). Los nombres coinciden con las
// animaciones de nucleo/animaciones.js y con los cronómetros de nucleo/calentamiento.js.
import { zonasDeSesion } from './calentamiento-sesion.js';

// Cada músculo tiene más de una forma de estirarse (variantes) y rotan: la primera vez la de siempre, la siguiente otra,
// y así (Francisco, 4 de diciembre de 2026: "que sean variados y atingentes a los ejercicios realizados"). El nivel es
// del músculo, no de la forma: cambiar de variante no hace partir de cero. Una variante con equipo (banco, barra) solo
// sale si el lugar lo tiene. Todas tienen su animación en nucleo/animaciones.js.
const V = (name, how, equipo = []) => ({ name, how, equipo });
const PASOS = [
  { clave: 'est:pectoral', musculo: 'pecho', name: 'Pectoral en el marco de la puerta', lado: true, zona: 'torso', patrones: ['empuje_horizontal', 'pecho_aislado', 'empuje_vertical'], articulaciones: ['hombro'],
    how: 'Apoya el antebrazo en el marco con el codo a la altura del hombro. Avanza el cuerpo hasta sentir el pecho, sin dolor.',
    variantes: [V('Pecho con las manos entrelazadas atrás', 'De pie, entrelaza las manos detrás de la espalda con los brazos estirados. Súbelas de a poco y abre el pecho, sin inclinarte adelante.')] },
  { clave: 'est:biceps', musculo: 'bíceps y antebrazo', name: 'Bíceps y antebrazo en la pared', lado: true, zona: 'torso', patrones: ['tiron_horizontal', 'tiron_vertical', 'biceps'], articulaciones: ['hombro', 'codo', 'muneca'],
    how: 'Apoya la palma en la pared detrás de ti, con el brazo estirado. Gira el pecho hacia el otro lado hasta sentir el brazo.',
    variantes: [V('Antebrazo con la palma hacia arriba', 'Estira un brazo al frente con la palma hacia arriba. Con la otra mano baja los dedos hacia el suelo hasta sentir el antebrazo y el bíceps.')] },
  { clave: 'est:triceps', musculo: 'tríceps', name: 'Tríceps sobre la cabeza', lado: true, zona: 'torso', patrones: ['empuje_vertical', 'empuje_horizontal', 'triceps'], articulaciones: ['hombro', 'codo'],
    how: 'Lleva una mano detrás de la nuca y, con la otra, empuja suave el codo hacia atrás.',
    variantes: [V('Tríceps y dorsal de rodillas frente al banco', 'De rodillas, apoya los codos en el banco y junta las manos detrás de la nuca. Lleva la cadera atrás y baja el pecho hasta sentir los brazos y los costados.', ['banco'])] },
  { clave: 'est:dorsal', musculo: 'dorsal', name: 'Dorsal tomado de un poste, cadera atrás', zona: 'torso', patrones: ['tiron_vertical', 'tiron_horizontal'], articulaciones: ['hombro'],
    how: 'Toma un poste o una máquina firme con las dos manos a la altura de la cadera. Camina atrás y lleva la cadera atrás con la espalda larga, hasta sentir los costados.',
    variantes: [V('Dorsal colgado de la barra', 'Cuélgate de la barra con los brazos estirados y los pies apoyados si lo necesitas. Suelta los hombros y respira hondo.', ['barra_dominadas'])] },
  { clave: 'est:hombro', musculo: 'hombro de atrás', name: 'Hombro cruzado frente al pecho', lado: true, zona: 'torso', patrones: ['hombro_posterior', 'tiron_horizontal', 'hombro_aislado', 'empuje_vertical'], articulaciones: ['hombro'],
    how: 'Cruza un brazo estirado frente al pecho y, con la otra mano en el codo, acércalo al cuerpo. Los hombros quedan abajo.' },
  { clave: 'est:cuadriceps', musculo: 'cuádriceps', name: 'Cuádriceps de pie', lado: true, zona: 'pierna', patrones: ['sentadilla', 'unilateral_pierna', 'extension_rodilla'], articulaciones: ['rodilla'],
    how: 'Toma el tobillo y lleva el talón hacia el glúteo, con las rodillas juntas. Apóyate en algo si pierdes el equilibrio.',
    variantes: [V('Muslo de adelante con el empeine en el banco', 'Rodilla de atrás en el suelo, sobre algo blando, y el empeine apoyado en el banco detrás de ti. Sube el tronco y aprieta el glúteo hasta sentir el muslo.', ['banco'])] },
  { clave: 'est:isquiotibiales', musculo: 'isquiotibiales', name: 'Isquiotibiales acostado con banda o toalla', lado: true, zona: 'pierna', patrones: ['bisagra', 'flexion_rodilla'], articulaciones: ['cadera'],
    how: 'Boca arriba, pasa una banda o una toalla por la planta y sube la pierna estirada hasta sentir la parte de atrás del muslo.',
    variantes: [V('Femoral de pie con el talón en el banco', 'Apoya el talón en el banco con la pierna estirada. Inclina el tronco adelante desde la cadera, con la espalda larga, hasta sentir la parte de atrás del muslo.', ['banco'])] },
  { clave: 'est:gluteo', musculo: 'glúteo', name: 'Glúteo en figura 4 acostado', lado: true, zona: 'pierna', patrones: ['extension_cadera', 'sentadilla', 'bisagra', 'abduccion'], articulaciones: ['cadera', 'rodilla'],
    how: 'Boca arriba, cruza un tobillo sobre la rodilla contraria y lleva las dos piernas hacia el pecho.',
    variantes: [V('Glúteo cruzado sentado en el banco', 'Sentado, apoya un tobillo sobre la rodilla contraria. Inclina el tronco adelante con la espalda larga hasta sentir el glúteo.', ['banco'])] },
  { clave: 'est:flexor', musculo: 'flexor de cadera', name: 'Flexor de cadera en estocada', lado: true, zona: 'pierna', patrones: ['sentadilla', 'unilateral_pierna', 'extension_cadera'], articulaciones: ['rodilla', 'cadera', 'lumbar'],
    how: 'Rodilla de atrás en el suelo, sobre algo blando. Aprieta el glúteo y avanza la cadera sin arquear la espalda.',
    variantes: [V('Cadera de adelante en zancada de pie', 'Un pie adelante y el de atrás en la punta. Aprieta el glúteo de atrás, baja un poco y avanza la cadera sin arquear la espalda.')] },
  { clave: 'est:pantorrilla', musculo: 'pantorrilla', name: 'Pantorrilla en la pared', lado: true, zona: 'pierna', patrones: ['pantorrilla', 'unilateral_pierna'], articulaciones: ['tobillo'],
    how: 'Manos en la pared, la pierna de atrás estirada y el talón en el suelo. Inclínate hacia la pared.',
    variantes: [V('Gemelo en un escalón', 'Las puntas de los pies en el borde de un escalón o un disco, con una mano apoyada. Deja bajar los talones de a poco y quédate abajo.')] },
  { clave: 'est:aductores', musculo: 'aductores', name: 'Aductores en mariposa', zona: 'pierna', patrones: ['aduccion', 'sentadilla'], articulaciones: ['cadera', 'rodilla'],
    how: 'Sentado, junta las plantas de los pies. Inclina el tronco adelante con la espalda larga.',
    variantes: [V('Aductores en zancada lateral', 'Pies bien abiertos. Dobla una rodilla y lleva la cadera hacia ese lado, con la otra pierna estirada y el pie apoyado, hasta sentir la parte de adentro del muslo. Luego al otro lado.')] },
  { clave: 'est:lumbar', musculo: 'espalda baja', name: 'Espalda baja con rodillas al pecho, acostado', zona: 'pierna', patrones: ['bisagra', 'extension_cadera'], articulaciones: ['lumbar'],
    how: 'Boca arriba, toma las rodillas y llévalas suave hacia el pecho. Deja la espalda baja apoyada y respira hondo.',
    variantes: [V('Espalda baja en postura del niño', 'De rodillas, siéntate sobre los talones y lleva los brazos estirados adelante en el suelo. Deja caer el pecho y respira hondo.')] },
];
export const MAXIMO_PASOS = 5;

// Cómo sube cada estiramiento con el tiempo (pedido de Francisco, 4 de diciembre de 2026: "el stretch también tendría
// que ir mejorando"). Más tiempo total por músculo mejora más la movilidad (Thomas y otros, 2018: unos 5 minutos a la
// semana por músculo), y contraer y relajar (FNP) suma un poco más que estirar quieto (Konrad y otros, 2023). Sube como
// el calentamiento (nucleo/escaleras-calentamiento.js): 6 sesiones marcadas, o "Muy fácil" dos veces seguidas.
const NIVELES = [
  { seg: 30, dosis: '30 s', estimados: 65 },
  { seg: 45, dosis: '45 s', estimados: 95 },
  { seg: 60, dosis: '60 s', estimados: 125 },
  { seg: 60, dosis: '60 s con contraer y relajar', estimados: 125, fnp: true },
];
const FNP = ' Contraer y relajar: a los 20 s aprieta el músculo contra el apoyo 5 s sin moverte, suelta y llega un poco más lejos. Hazlo 2 veces en el minuto.';
export const NIVEL_INICIAL_ESTIRAMIENTO = 1;

/** Un estiramiento al nivel que va (1 a 4): su dosis, cómo se hace y lo que dura. null si la clave no existe. */
export function pasoEstiramiento(clave, nivel = NIVEL_INICIAL_ESTIRAMIENTO, { vez = 0, equipo = null } = {}) {
  const p = PASOS.find(x => x.clave === clave);
  if (!p) return null;
  const v = formasDe(p, equipo), forma = v[((Math.round(vez) || 0) % v.length + v.length) % v.length];
  const numero = Math.max(1, Math.min(NIVELES.length, Math.round(nivel) || 1)), d = NIVELES[numero - 1];
  return { clave, name: `${forma.name}, ${d.dosis}${p.lado ? ' por lado' : ''}`, how: `${forma.how}${d.fnp ? FNP : ''}`,
    seg_estimados: p.lado ? d.estimados : d.seg + 5, origen: 'estiramiento-v2', escalera: clave, nivel: numero };
}

/** Las formas de un estiramiento que se pueden hacer con el equipo del lugar (null: no se sabe, todas). */
const formasDe = (p, equipo) => [{ name: p.name, how: p.how, equipo: [] }, ...(p.variantes || [])].filter(v => !equipo || v.equipo.every(q => equipo.includes(q)));
/** El músculo que estira una clave, para los avisos ("tu estiramiento de pecho sube de nivel"). */
export const musculoEstiramiento = clave => PASOS.find(x => x.clave === clave)?.musculo || null;
/** Todas las formas de cada estiramiento (para las pruebas y la revisión). */
export const formasEstiramiento = () => PASOS.map(p => ({ clave: p.clave, lado: Boolean(p.lado), formas: formasDe(p, null) }));

/**
 * Pasos de estiramiento para los ejercicios de hoy: solo de las zonas que la sesión trabaja de verdad (zonasDeSesion),
 * los que corresponden a sus movimientos, sin cargar una articulación bloqueada, y como mucho MAXIMO_PASOS. Entre los
 * que sirven van primero los que más tocan los ejercicios de hoy, y los que se han hecho menos veces suben: así la
 * selección también rota. Torso y piernas se alternan para que ninguna zona se quede sin pasos al cortar.
 * @param nivelDe clave → nivel de ese estiramiento (por defecto el inicial)
 * @param vecesDe clave → cuántas sesiones se hizo antes de hoy (elige la forma de hoy y ordena)
 * @param equipo  equipo del lugar (null: no se sabe)
 */
export function estiramientoDeSesion({ dia, porId, bloqueadas = new Set(), nivelDe = () => NIVEL_INICIAL_ESTIRAMIENTO, vecesDe = () => 0, equipo = null }) {
  const ejercicios = (dia?.ejercicios || []).map(e => ({ e, ej: porId.get(e.ejercicio_id) })).filter(x => x.ej && x.ej.tipo !== 'cardio');
  const zonas = zonasDeSesion(ejercicios);
  const cuantos = p => ejercicios.filter(x => p.patrones.includes(x.ej.patron)).length;
  const sirve = p => zonas[p.zona] && cuantos(p) > 0 && !p.articulaciones.some(z => bloqueadas.has(z));
  const puntaje = p => (Number(vecesDe(p.clave)) || 0) - 3 * cuantos(p);
  const elegidos = PASOS.filter(sirve).map((p, i) => ({ p, i, k: puntaje(p) })).sort((a, b) => a.k - b.k || a.i - b.i).map(x => x.p);
  const torso = elegidos.filter(p => p.zona === 'torso'), pierna = elegidos.filter(p => p.zona === 'pierna');
  const mezcla = [];
  for (let i = 0; mezcla.length < elegidos.length; i++) { if (torso[i]) mezcla.push(torso[i]); if (pierna[i]) mezcla.push(pierna[i]); }
  return mezcla.slice(0, MAXIMO_PASOS).map(p => pasoEstiramiento(p.clave, nivelDe(p.clave), { vez: vecesDe(p.clave), equipo }));
}
