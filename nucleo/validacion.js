// Validación (vista 64, Francisco la eligió el 22 de diciembre de 2026): una pantalla solo para leer, al final de
// Ajustes del plan, que explica el algoritmo de Entreno y del coach paso a paso. Cada decisión dice qué otras opciones
// había, qué dicen los estudios, por qué la elegimos, si está validada, el nivel de evidencia y los papers.
// El contenido vive en contenido/validacion.json (revisado contra el código del 21 de diciembre de 2026; el informe
// completo está en docs/61-validacion-evidencia.md). Aquí solo hay funciones puras para resumirlo y revisarlo.

export const ESTADOS = ['validado', 'parcial', 'sin_estudios'];
export const NIVELES = ['A', 'B', 'C', 'D'];

/** Todas las decisiones, con el paso al que pertenecen. */
export const decisionesDe = datos => (datos?.pasos || []).flatMap((p, i) => p.decisiones.map(d => ({ ...d, paso: i })));

/** Cuántas decisiones hay en cada estado. */
export function resumenValidacion(datos) {
  const decisiones = decisionesDe(datos);
  const cuenta = Object.fromEntries(ESTADOS.map(e => [e, decisiones.filter(d => d.estado === e).length]));
  return { pasos: datos?.pasos?.length || 0, decisiones: decisiones.length, ...cuenta };
}

/** La decisión a la que apunta un paso del algoritmo ({paso, decision}), con su tema y su posición. */
export function decisionDeRef(ref, datos) {
  const i = (datos?.pasos || []).findIndex(p => p.id === ref?.paso);
  const d = datos?.pasos?.[i]?.decisiones?.[ref?.decision];
  return d ? { ...d, tema: i, indice: ref.decision } : null;
}

/** Los papers de una decisión, en el orden en que se citan, con su id. Los que no existen se saltan. */
export const papersDe = (decision, datos) => (decision?.papers || []).map(id => (datos?.fuentes?.[id] ? { id, ...datos.fuentes[id] } : null)).filter(Boolean);

/**
 * Problemas del contenido: lo que haría que la pantalla mienta o se rompa. Vacío si está bien. La prueba lo exige
 * vacío, así un cambio del texto que deje un paper sin fuente, un estado raro o un guion no llega a la app.
 */
export function problemasValidacion(datos) {
  const p = [];
  const guion = /\s[-–—]\s|[–—]/;
  const texto = (donde, s) => {
    if (typeof s !== 'string' || !s.trim()) p.push(`${donde}: falta el texto`);
    else if (guion.test(s)) p.push(`${donde}: tiene un guion`);
  };
  if (!datos?.pasos?.length) return ['no hay pasos'];
  const ids = new Set();
  datos.pasos.forEach((paso, i) => {
    const donde = `paso ${i + 1}`;
    if (!paso.id || ids.has(paso.id)) p.push(`${donde}: id vacío o repetido`);
    ids.add(paso.id);
    texto(`${donde} título`, paso.titulo);
    texto(`${donde} qué hace`, paso.hace);
    if (!paso.decisiones?.length) p.push(`${donde}: sin decisiones`);
    (paso.decisiones || []).forEach((d, j) => {
      const dd = `${donde}, decisión ${j + 1}`;
      for (const k of ['titulo', 'alternativas', 'estudios', 'por_que']) texto(`${dd} ${k}`, d[k]);
      if (!ESTADOS.includes(d.estado)) p.push(`${dd}: estado "${d.estado}" no existe`);
      if (!NIVELES.includes(d.nivel)) p.push(`${dd}: nivel "${d.nivel}" no existe`);
      const papers = d.papers || [];
      for (const id of papers) if (!datos.fuentes?.[id]) p.push(`${dd}: el paper ${id} no está en fuentes`);
      // Sin estudios va con nivel D y sin papers; lo demás necesita al menos un paper que no esté retractado.
      if (d.estado === 'sin_estudios' && (d.nivel !== 'D' || papers.length)) p.push(`${dd}: sin estudios debe ser nivel D y sin papers`);
      if (d.estado !== 'sin_estudios' && !papers.some(id => datos.fuentes?.[id] && !datos.fuentes[id].retractado)) p.push(`${dd}: necesita un paper vigente`);
      if (d.nivel === 'D' && d.estado !== 'sin_estudios') p.push(`${dd}: nivel D es solo para lo que no tiene estudios`);
    });
  });
  // El algoritmo paso a paso: cada decisión que nombra debe existir, y cada decisión debe aparecer en algún paso.
  const usadas = new Set();
  (datos.flujo || []).forEach((etapa, i) => {
    const donde = `algoritmo ${i + 1}`;
    texto(`${donde} título`, etapa.titulo);
    texto(`${donde} cuándo`, etapa.cuando);
    if (!etapa.pasos?.length) p.push(`${donde}: sin pasos`);
    (etapa.pasos || []).forEach((s, j) => {
      texto(`${donde}, paso ${j + 1}`, s.texto);
      for (const r of s.decisiones || []) {
        const paso = datos.pasos.find(x => x.id === r.paso);
        if (!paso?.decisiones?.[r.decision]) p.push(`${donde}, paso ${j + 1}: la decisión ${r.paso} ${r.decision} no existe`);
        else usadas.add(`${r.paso}:${r.decision}`);
      }
    });
  });
  if (datos.flujo) datos.pasos.forEach(paso => paso.decisiones.forEach((d, j) => { if (!usadas.has(`${paso.id}:${j}`)) p.push(`la decisión "${d.titulo}" no aparece en el algoritmo`); }));
  for (const [id, f] of Object.entries(datos.fuentes || {})) {
    texto(`fuente ${id} cita`, f.cita);
    texto(`fuente ${id} hallazgo`, f.hallazgo);
    if (!/^https:\/\/[^\s]+$/.test(f.url || '')) p.push(`fuente ${id}: la dirección debe ser https`);
  }
  return p;
}
