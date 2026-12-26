// Buscar por la foto de la máquina (Francisco, 22 de diciembre de 2026: "uno se guía por las fotos de las máquinas para
// poder elegir los ejercicios que está haciendo en el momento"). Las máquinas y los ejercicios que se hacen en cada una
// están en contenido/maquinas.json; aquí se ordenan por zona y se elige la foto que muestra cada una.
import { normalizar } from './catalogo.js';
import { tienePalabra } from './orden-banco.js';

const ZONAS = [
  ['Varias zonas', []],
  ['Piernas y glúteo', ['cuadriceps', 'femoral', 'gluteo', 'pantorrilla', 'aductor_abductor']],
  ['Espalda', ['espalda', 'erectores', 'trapecio']],
  ['Pecho', ['pecho']],
  ['Hombro', ['hombro']],
  ['Brazos', ['biceps', 'triceps', 'antebrazo']],
  ['Abdomen', ['core']],
];
/** Smith, poleas, dominadas asistidas, paralelas: sirven para varios músculos y se buscan aparte. */
const deVarias = (m, musculos) => new Set(musculos).size >= (m.carga === 'polea' ? 2 : 3)
  && new Set(musculos.map(x => ZONAS.findIndex(([, ms]) => ms.includes(x)))).size > 1; // femoral, glúteo y cuádriceps son una sola zona

/**
 * @param maquinas de contenido/maquinas.json
 * @param porId    Map de ejercicios del catálogo
 * @param foto     id de ejercicio -> ruta de su miniatura, o null
 * @returns [{ zona, maquinas: [{ id, nombre, foto, ejercicios }] }], lo más común primero; todas las máquinas. La que no
 *   tiene una foto propia va con foto null, al final de su zona.
 */
export function maquinasPorZona(maquinas, { porId, foto }) {
  const zonas = new Map(ZONAS.map(([nombre]) => [nombre, []]));
  for (const m of [...maquinas].sort((a, b) => b.comun - a.comun)) {
    const propios = m.principal_de.filter(id => porId.has(id)), ejercicios = [...new Set([...propios, ...m.ejercicios.filter(id => porId.has(id))])];
    const portada = propios.map(foto).find(Boolean) || null;
    if (!ejercicios.length) continue;
    const musculo = porId.get(ejercicios[0]).musculos_primarios?.[0];
    const zona = deVarias(m, propios.map(id => porId.get(id).musculos_primarios?.[0])) ? 'Varias zonas' : ZONAS.find(([, ms]) => ms.includes(musculo))?.[0] || 'Varias zonas';
    // Dos máquinas con la misma foto se verían como una repetida, y la foto es de la más común: la otra va sin foto.
    const repetida = zonas.get(zona).some(x => x.foto && x.foto === portada);
    zonas.get(zona).push({ id: m.id, nombre: m.nombre, foto: repetida ? null : portada, ejercicios });
  }
  return [...zonas].filter(([, ms]) => ms.length).map(([zona, ms]) => ({ zona, maquinas: [...ms.filter(x => x.foto), ...ms.filter(x => !x.foto)] }));
}

// "Máquina de remo" o "la prensa" se buscan por lo que las distingue.
const DE_RELLENO = new Set(['maquina', 'maquinas', 'de', 'del', 'en', 'el', 'la', 'con', 'para', 'a']);

/** Las máquinas cuyo nombre (en español o inglés) calza con lo escrito en el buscador: primero las que calzan en
 *  español ("press" también es la prensa en inglés) y, entre ellas, lo más común. */
export function buscarMaquinas(maquinas, texto) {
  const palabras = normalizar(texto).split(' ').filter(p => p && !DE_RELLENO.has(p));
  if (!palabras.some(p => p.length > 2)) return [];
  const calza = contenido => palabras.every(p => tienePalabra(normalizar(contenido), p, true));
  return maquinas.filter(m => calza(`${m.nombre} ${m.ingles || ''}`))
    .sort((a, b) => calza(b.nombre) - calza(a.nombre) || b.comun - a.comun);
}

/**
 * Lo que se muestra con una máquina elegida en el banco. Si con los filtros (o por ser la del ejercicio que se cambia)
 * no queda nada que elegir en ella, nunca se dice "0 ejercicios": primero todo lo suyo sin los demás filtros y, si
 * tampoco, lo de las otras máquinas. `motivo` dice cuál de los dos pasó, para contarlo en pantalla.
 */
export function loDeMaquina({ suyos, filtrados, todos, fuera = null }) {
  const sirve = e => suyos.has(e.id) && e.id !== fuera;
  const lista = filtrados.filter(sirve);
  if (lista.length) return { lista, motivo: null };
  const todosSuyos = todos.filter(sirve);
  if (todosSuyos.length) return { lista: todosSuyos, motivo: 'filtros' };
  return { lista: filtrados.filter(e => e.id !== fuera), motivo: 'maquina' };
}
