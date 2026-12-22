// Buscar por la foto de la máquina (Francisco, 22 de diciembre de 2026: "uno se guía por las fotos de las máquinas para
// poder elegir los ejercicios que está haciendo en el momento"). Las máquinas y los ejercicios que se hacen en cada una
// están en contenido/maquinas.json; aquí se ordenan por zona y se elige la foto que muestra cada una.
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
const deVarias = (m, musculos) => new Set(musculos).size >= (m.carga === 'polea' ? 2 : 3);

/**
 * @param maquinas de contenido/maquinas.json
 * @param porId    Map de ejercicios del catálogo
 * @param foto     id de ejercicio -> ruta de su miniatura, o null
 * @returns [{ zona, maquinas: [{ id, nombre, foto, ejercicios }] }], lo más común primero; solo máquinas con foto
 */
export function maquinasPorZona(maquinas, { porId, foto }) {
  const zonas = new Map(ZONAS.map(([nombre]) => [nombre, []]));
  for (const m of [...maquinas].sort((a, b) => b.comun - a.comun)) {
    const propios = m.principal_de.filter(id => porId.has(id)), ejercicios = [...new Set([...propios, ...m.ejercicios.filter(id => porId.has(id))])];
    const portada = propios.map(foto).find(Boolean);
    if (!ejercicios.length || !portada) continue;
    const musculo = porId.get(ejercicios[0]).musculos_primarios?.[0];
    const zona = deVarias(m, propios.map(id => porId.get(id).musculos_primarios?.[0])) ? 'Varias zonas' : ZONAS.find(([, ms]) => ms.includes(musculo))?.[0] || 'Varias zonas';
    // Dos máquinas que muestran la misma foto se ven como una repetida: queda la más común.
    if (zonas.get(zona).some(x => x.foto === portada)) continue;
    zonas.get(zona).push({ id: m.id, nombre: m.nombre, foto: portada, ejercicios });
  }
  return [...zonas].filter(([, ms]) => ms.length).map(([zona, ms]) => ({ zona, maquinas: ms }));
}
