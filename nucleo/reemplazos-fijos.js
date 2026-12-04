// Los cambios de ejercicio "desde hoy en adelante" que la persona eligió: quedan en sus respuestas (respuestas.reemplazos,
// {de: a}) para que un plan o un bloque nuevo no le devuelva el ejercicio que sacó. Antes el cambio llegaba solo hasta
// el final del bloque, y con "variar" el motor volvía a elegir el de antes justamente porque no estaba en el plan
// anterior (Francisco, 4 de diciembre de 2026: "le pido que cambie un ejercicio para todos los días de ahora en adelante
// y me vuelve a dar el mismo ejercicio de antes").

const MAXIMO = 40;

/**
 * El ejercicio que va en lugar de `id`, siguiendo la cadena (A por B y después B por C: A va como C). null si no hay.
 * @param {Record<string, string>|undefined} reemplazos
 */
export function destinoReemplazo(reemplazos, id) {
  if (!reemplazos || typeof reemplazos !== 'object') return null;
  let actual = id;
  const vistos = new Set([id]);
  while (typeof reemplazos[actual] === 'string' && !vistos.has(reemplazos[actual])) {
    actual = reemplazos[actual];
    vistos.add(actual);
  }
  return actual === id ? null : actual;
}

/**
 * Las respuestas con un cambio fijo más: `de` sale de los planes nuevos y entra `a`. Elegir `a` también lo saca de los
 * evitados (lo eligió), y si antes se había cambiado `a` por otro, ese cambio se olvida (ahora lo quiere de vuelta).
 * @returns las respuestas nuevas (copia); las mismas si no hay nada que anotar
 */
export function anotarReemplazo(r, de, a) {
  if (!r || !de || !a || de === a) return r;
  const mapa = {};
  for (const [k, v] of Object.entries(r.reemplazos || {})) {
    if (k === a || k === de) continue;
    mapa[k] = v === de ? a : v; // lo que iba a `de` ahora va directo a `a`
  }
  mapa[de] = a;
  for (const [k, v] of Object.entries(mapa)) if (k === v) delete mapa[k];
  const claves = Object.keys(mapa);
  const reemplazos = Object.fromEntries(claves.slice(Math.max(0, claves.length - MAXIMO)).map(k => [k, mapa[k]]));
  const prohibidos = (r.prohibidos || []).filter(x => x !== a);
  return { ...r, reemplazos, ...(r.prohibidos ? { prohibidos } : {}) };
}

/** Las respuestas sin el cambio fijo de `de` (vuelve a poder aparecer en los planes nuevos). */
export function quitarReemplazo(r, de) {
  if (!r?.reemplazos?.[de]) return r;
  const { [de]: _, ...resto } = r.reemplazos;
  return { ...r, reemplazos: resto };
}

/** Los cambios fijos válidos, como lista {de, a} en el orden en que se anotaron (para mostrarlos en Mi plan). */
export function listaReemplazos(r, indice = null) {
  return Object.entries(r?.reemplazos || {})
    .filter(([de, a]) => typeof a === 'string' && de !== a && (!indice || (indice.porId.get(de) && indice.porId.get(a))))
    .map(([de, a]) => ({ de, a }));
}
