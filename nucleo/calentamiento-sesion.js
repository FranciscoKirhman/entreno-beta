// Preparación por movimientos. Contenido general adaptado del tablero anterior, sin sus datos personales.
// Los pasos propios de un plan importado se conservan; solo se reemplaza el antiguo esquema genérico.
import { seriesDeCalentamiento, tramosDePaso, modoCalentamiento, textoCalentamientoCorporal } from './calentamiento.js';
import { ESCALERAS, NIVEL_INICIAL, pasoDeEscalera } from './escaleras-calentamiento.js';

export function aproximacionesDelPlan(dia, ejercicio) {
  return ejercicio.aproximaciones?.length ? ejercicio.aproximaciones : (dia.calentamiento || []).find(p => p.aproximaciones?.[ejercicio.ejercicio_id])?.aproximaciones[ejercicio.ejercicio_id] || [];
}

export function partePaso(nombre) {
  const m = String(nombre || '').match(/^(.+?),\s*(.+)$/);
  return m ? { nombre: m[1], dosis: m[2] } : { nombre: nombre || '', dosis: '' };
}

/**
 * Cuánto calienta cada ejercicio en su propia tabla (filas C), como lo haría un preparador físico (Francisco, 1 de
 * diciembre de 2026: "más específico, largo y progresivo"). Se recorre la sesión en orden y se lleva la cuenta de los
 * músculos que ya trabajaron:
 * - 'completo': el primer compuesto de sus músculos principales (la subida entera, nucleo/calentamiento.js).
 * - 'tanteo': un compuesto cuyos músculos principales ya trabajaron antes hoy (dos series para encontrar el peso).
 * - 'aislado': un aislado cuyo músculo todavía no trabajó, ni como principal ni como secundario (una serie liviana).
 * Los que ya vienen calientes no llevan. Antes calentaban solo los dos primeros compuestos, con 2 o 3 series iguales
 * para todos. Si el plan indica aproximaciones, mandan esas. Nunca los que cargan una zona bloqueada, ni el cardio, el
 * core o lo que va por tiempo.
 * @returns {Map<string, 'completo'|'tanteo'|'aislado'>}
 */
export function nivelesAproximacion({ dia, porId, bloqueadas = new Set() }) {
  const ejercicios = (dia.ejercicios || []).map(e => ({ e, ej: porId.get(e.ejercicio_id) }))
    .filter(x => x.ej && !['cardio', 'core', 'movilidad'].includes(x.ej.tipo) && x.e.unidad !== 'seg' && !(x.ej.carga_articular || []).some(z => bloqueadas.has(z)));
  const niveles = new Map();
  const indicadas = ejercicios.filter(x => aproximacionesDelPlan(dia, x.e).length);
  if (indicadas.length) { for (const x of indicadas) niveles.set(x.e.ejercicio_id, 'completo'); return niveles; }
  const principales = new Set(), tocados = new Set();
  for (const { e, ej } of ejercicios) {
    const prim = ej.musculos_primarios || [];
    if (ej.tipo === 'compuesto') niveles.set(e.ejercicio_id, prim.some(m => !principales.has(m)) ? 'completo' : 'tanteo');
    else if (prim.some(m => !tocados.has(m))) niveles.set(e.ejercicio_id, 'aislado');
    for (const m of prim) { principales.add(m); tocados.add(m); }
    for (const m of ej.musculos_secundarios || []) tocados.add(m);
  }
  return niveles;
}

/** Los ejercicios que llevan filas C (los de nivelesAproximacion). */
export function conAproximaciones(o) {
  return new Set(nivelesAproximacion(o).keys());
}

export function minutosCalentamiento(pasos) {
  if (!pasos?.length) return 0;
  return Math.ceil(pasos.reduce((s, p) => s + (p.seg_estimados ?? (tramosDePaso(p.name).reduce((a, t) => a + t.seg, 0) || (/aproximaci/i.test(p.name) ? 180 : 60))), 0) / 60);
}

const TORSO = new Set(['empuje_horizontal', 'empuje_vertical', 'tiron_horizontal', 'tiron_vertical', 'pecho_aislado', 'hombro_posterior', 'hombro_aislado', 'biceps', 'triceps']);
const PIERNA = new Set(['sentadilla', 'bisagra', 'extension_cadera', 'unilateral_pierna', 'flexion_rodilla', 'extension_rodilla', 'abduccion', 'aduccion', 'pantorrilla']);
const generico = p => /^5 minutos de cardio suave$|^Series de aproximación del primer ejercicio$/i.test(p.name);
const clave = name => `propio:${name}`;

/**
 * Zonas que la sesión trabaja de verdad: una zona cuenta si tiene un ejercicio compuesto, dos o más ejercicios, o si es
 * la única. Así una abductora en un día de torso no arma un calentamiento de piernas.
 */
export function zonasDeSesion(ejercicios) {
  const cuenta = { torso: [], pierna: [] };
  for (const x of ejercicios) {
    if (TORSO.has(x.ej.patron)) cuenta.torso.push(x.ej);
    else if (PIERNA.has(x.ej.patron)) cuenta.pierna.push(x.ej);
  }
  const activa = xs => xs.length && (xs.some(ej => ej.tipo === 'compuesto') || xs.length >= 2 || xs.length === ejercicios.length);
  return { torso: Boolean(activa(cuenta.torso)), pierna: Boolean(activa(cuenta.pierna)), tiron: cuenta.torso.some(ej => ej.patron.startsWith('tiron')) };
}
// Zona de un paso escrito a mano (del tablero o de un plan importado), para usarlo solo los días que la trabajan.
const ZONA_PASO = [
  [/bici|caminadora|caminata|marcha|cardio|trote|el[ií]ptica/i, 'temperatura'],
  [/aproximaci/i, 'aproximacion'],
  [/cadera|bisagra|puente|tobillo|90\s*\/\s*90|abducci|aducci|sentadilla|gl[uú]teo|zancada|rodilla|femoral|cu[aá]driceps|pierna/i, 'pierna'],
  [/dorsal|colgar|jal[oó]n|dominada/i, 'tiron'],
  [/hombro|tor[aá]cica|face pull|dislocaci|rotaci[oó]n externa|pared|serrato|om[oó]plato|pecho|mu[ñn]eca|codo|jal[oó]n|remo|press/i, 'torso'],
  [/dead bug|bird dog|plancha|core|abdomen/i, 'core'],
];
export const zonaDePaso = nombre => ZONA_PASO.find(([re]) => re.test(nombre))?.[1] || 'otra';
/** Si un paso escrito a mano sirve hoy: lo general siempre; lo de torso o piernas, solo si la sesión trabaja esa zona. */
const sirveHoy = (zona, zonas) => (zona === 'torso' ? zonas.torso : zona === 'tiron' ? zonas.torso && zonas.tiron : zona === 'pierna' ? zonas.pierna : zona === 'core' ? zonas.pierna : true);
const deTorso = zona => zona === 'torso' || zona === 'tiron';
// Pasos escritos a mano que equivalen a uno que arma la app, para no repetirlos al completar.
const EQUIVALE = [[/c[ií]rculos de hombro|deslizamiento en pared|wall slide/i, 'esc:hombro'], [/tor[aá]cica/i, 'toracica'], [/serrato|om[oó]platos/i, 'esc:empuje'],
  [/face pull/i, 'esc:tiron'], [/tobillo/i, 'esc:tobillo'], [/c[ií]rculos de cadera|90\s*\/\s*90/i, 'esc:cadera'], [/bisagra/i, 'esc:bisagra'], [/puente de gl[uú]teo/i, 'esc:gluteo'], [/mu[ñn]eca/i, 'muneca']];
const equivalente = nombre => EQUIVALE.find(([re]) => re.test(nombre))?.[1] || null;

/**
 * minutos: duración de la sesión del perfil. En sesiones cortas (60 minutos o menos) el calentamiento se acorta a
 * unos 10 minutos: 3 de cardio que sube de a poco, los 2 o 3 ejercicios de movilidad y activación que más sirven hoy
 * (uno por zona, el más específico, primero) y aproximación solo del primer ejercicio principal. Antes duraba unos 20 minutos siempre, y en una
 * sesión de 45 dejaba lugar para tres ejercicios.
 */
export function calentamientoDeSesion({ dia, porId, equipo = [], bloqueadas = new Set(), cuidado = new Set(), cargas = {}, opcionesCarga = {}, minutos = null, niveles = {}, nivelPersona = 'intermedio', veces = {} }) {
  const corta = Number(minutos) > 0 && Number(minutos) <= 60;
  // En sesiones cortas cada minuto de calentamiento general es uno menos de pesas: se queda en 2 o 3 ejercicios, y lo
  // más largo del calentamiento va en las series de aproximación de cada ejercicio, que preparan justo lo que sigue.
  const maxPasos = Number(minutos) <= 45 ? 3 : 4;
  const esCuidado = p => (p.zonasCuidado || []).length > 0;
  const orden = f => ['1 · Subir temperatura', '2 · Movilidad', '3 · Activación', '4 · Ensayo del movimiento'].indexOf(f) + 1 || 9;
  const actuales = (dia.calentamiento || []).map(p => typeof p === 'string' ? { name: p, how: '' } : p);
  const personalizado = actuales.length && !actuales.some(p => p.origen === 'sesion-v1') && !(actuales.length >= 2 && actuales.slice(0, 2).every(generico));
  const ejerciciosHoy = (dia.ejercicios || []).map(e => ({ e, ej: porId.get(e.ejercicio_id) })).filter(x => x.ej && x.ej.tipo !== 'cardio');
  const zonas = zonasDeSesion(ejerciciosHoy);
  if (personalizado) {
    // Los pasos escritos a mano se conservan tal cual, pero solo los que sirven para los ejercicios de hoy: un plan
    // movido o editado no puede dejar un calentamiento de piernas en un día de torso. Si una zona de hoy queda sin
    // pasos, se completa con los que arma la app para esa zona.
    const conZona = actuales.map((p, i) => ({ p, i, zona: zonaDePaso(p.name) }));
    const escritosConZona = conZona.some(x => deTorso(x.zona) || x.zona === 'pierna');
    const usados = escritosConZona ? conZona.filter(x => sirveHoy(x.zona, zonas)) : conZona;
    const pasosPropios = usados.map(({ p, i }) => propio(p, i));
    if (!escritosConZona || !ejerciciosHoy.length) return pasosPropios;
    // Se completa la zona de hoy que quedó sin pasos o a la que se le quitaron pasos que no correspondían.
    const quitado = conZona.length > usados.length;
    const completar = {
      torso: zonas.torso && (quitado || !usados.some(x => deTorso(x.zona))),
      pierna: zonas.pierna && (quitado || !usados.some(x => x.zona === 'pierna')),
    };
    if (!completar.torso && !completar.pierna) return pasosPropios;
    const yaEstan = new Set(usados.map(x => equivalente(x.p.name)).filter(Boolean));
    const generados = calentamientoDeSesion({ dia: { ...dia, calentamiento: [] }, porId, equipo, bloqueadas, cargas, opcionesCarga })
      .filter(x => x.fase !== '1 · Subir temperatura' && !String(x.clave).startsWith('aprox:') && !yaEstan.has(x.clave)
        && (completar.torso && zonaDeClave(x.clave) === 'torso' || completar.pierna && zonaDeClave(x.clave) === 'pierna'));
    const antesDeAprox = pasosPropios.findIndex(x => zonaDePaso(x.name) === 'aproximacion');
    if (antesDeAprox < 0) return [...pasosPropios, ...generados];
    return [...pasosPropios.slice(0, antesDeAprox), ...generados, ...pasosPropios.slice(antesDeAprox)];
  }
  return generado(actuales, ejerciciosHoy, zonas);

  /** Un paso escrito a mano, con su imagen y, si es el de aproximación, las cargas indicadas. */
  function propio(p, i) {
    const n = p.name.toLowerCase();
    const zona = ['hombro', 'codo', 'cadera', 'rodilla', 'tobillo', 'muneca', 'lumbar', 'cuello'].find(z => n.includes(z));
    const id = /puente/.test(n) ? 'puente_gluteo' : /dead bug/.test(n) ? 'dead_bug' : /bird dog/.test(n) ? 'bird_dog' : null;
    const imagen = id ? `img/ejercicios/mini/${id}.webp` : /banda/.test(n) ? 'img/equipos/bandas.webp' : /colgar|barra/.test(n) ? 'img/equipos/barra_dominadas.webp' : zona ? `img/articulaciones/${zona}.webp` : /torácica/.test(n) ? 'img/musculos/espalda.webp' : /bici|cardio|camin/.test(n) ? 'img/ejercicios/mini/caminata.webp' : null;
    const primero = dia.ejercicios?.[0];
    const indicadas = primero ? aproximacionesDelPlan(dia, primero) : [];
    const aproximacion = /series de aproximaci/i.test(n) && indicadas.length;
    return { ...p, clave: p.clave || clave(p.name), indiceAnterior: i, imagen: p.imagen || imagen,
      ...(aproximacion ? { imagen: `img/ejercicios/mini/${primero.ejercicio_id}.webp`, series: indicadas.map(s => ({ ...s })), agregar_id: primero.ejercicio_id } : {}) };
  }

  /** El calentamiento que arma la app para los ejercicios de hoy. */
  function generado(actuales, ejercicios, zonas) {
  if (!ejercicios.length) return [];
  const patrones = new Set(ejercicios.map(x => x.ej.patron));
  const pasos = [];
  // Cada serie de aproximación toma unos 45 segundos: pocas repeticiones y 30 a 60 s de descanso (descansoCalentamiento).
  const agregar = (id, name, how, por_que, fase, zonas, imagen, seg_estimados) => {
    if (zonas.some(z => bloqueadas.has(z)) || pasos.some(p => p.clave === id)) return;
    const zonasCuidado = /^Por tu molestia/.test(por_que) ? [...cuidado] : [];
    pasos.push({ clave: id, name, how, por_que, fase, imagen, seg_estimados, origen: 'sesion-v1', ...(zonasCuidado.length ? { zonasCuidado } : {}) });
  };
  // Cada parte sale de su escalera (nucleo/escaleras-calentamiento.js), al nivel que lleva la persona en ella.
  const nivelDe = clave => niveles[clave] ?? NIVEL_INICIAL[nivelPersona] ?? 2;
  const desdeEscalera = (clave, extra = {}) => {
    const esc = ESCALERAS[clave];
    if (esc.zonas.some(z => bloqueadas.has(z))) return null;
    const n = pasoDeEscalera(clave, { nivel: nivelDe(clave), equipo, cuidado, sinSaltos: nivelPersona === 'principiante', vez: veces[clave] || 0 });
    if (!n || pasos.some(p => p.clave === (clave === 'temperatura' ? 'temperatura' : `esc:${clave}`))) return null;
    const por_que = n.molestia ? `Por tu molestia de ${NOMBRE_ZONA[n.molestia] || n.molestia}, va en el nivel más suave mientras dure. ${esc.por_que}` : esc.por_que;
    const paso = { clave: clave === 'temperatura' ? 'temperatura' : `esc:${clave}`, name: n.name, how: n.how, por_que, fase: esc.fase, imagen: n.imagen, seg_estimados: n.seg,
      escalera: clave, nivel: n.numero, origen: 'sesion-v1', ...(n.molestia ? { zonasCuidado: [n.molestia] } : {}), ...extra };
    if (n.tramos) {
      // En una sesión corta el cardio dura 3 minutos, con los mismos tramos más cortos.
      const total = n.tramos.reduce((a, t) => a + t.seg, 0), f = corta ? 180 / total : 1;
      paso.tramos = n.tramos.map(t => ({ ...t, seg: Math.max(10, Math.round((t.seg * f) / 5) * 5) }));
      if (corta) paso.tramos.at(-1).seg += 180 - paso.tramos.reduce((a, t) => a + t.seg, 0); // justo 3 minutos
      paso.seg_estimados = paso.tramos.reduce((a, t) => a + t.seg, 0);
      if (corta) paso.name = paso.name.replace(/\d+ minutos/, `${Math.round(paso.seg_estimados / 60)} minutos`);
      if (equipo.includes('bicicleta') && !n.salto) Object.assign(paso, { name: paso.name.replace(/^Marcha/, 'Bicicleta o caminata'), imagen: 'img/equipos/bicicleta.webp' });
    }
    pasos.push(paso);
    return paso;
  };
  desdeEscalera('temperatura');
  // Movilidad, activación y ensayo: cada parte que hoy sirve, en su escalera. Específico: solo las partes que preparan
  // una articulación o un movimiento que hoy se carga. Progresivo dentro de la sesión (de lo general a lo del día) y
  // con el tiempo (cada parte sube de nivel con la constancia).
  const cargan = new Set(ejercicios.flatMap(x => x.ej.carga_articular || []));
  const tiene = (...ps) => ps.some(x => patrones.has(x));
  const empuje = [...patrones].some(x => x.startsWith('empuje')), tiron = ejercicios.find(x => x.ej.patron.startsWith('tiron'));
  if (zonas.torso) {
    desdeEscalera('hombro');
    agregar('toracica', 'Movilidad torácica sentado, 8 por lado', 'Sentado, manos en la nuca. Gira el pecho sin mover la cadera, cada vez un poco más. Se mueve la espalda alta, sin forzar la zona baja.', 'Ensaya el control del tronco que usarás en presses y remos.', '2 · Movilidad', ['lumbar', 'cuello', 'hombro'], 'img/musculos/espalda.webp', 45);
    if (cargan.has('muneca') || (cargan.has('codo') && [...patrones].some(x => ['empuje_horizontal', 'empuje_vertical', 'biceps', 'triceps'].includes(x))))
      agregar('muneca', 'Círculos de muñeca y codo, 10 por lado', 'Brazos al frente: dibuja círculos con las muñecas y después dobla y estira los codos, primero lento y después a ritmo normal.', 'Las muñecas y los codos sostienen la barra o las manillas en los ejercicios de hoy.', '2 · Movilidad', [], 'img/articulaciones/muneca.webp', 30);
    if (empuje) desdeEscalera('empuje');
    if (tiron && !desdeEscalera('tiron')) {
      // Sin el equipo de la escalera (banda, barra), se ensaya el tirón del día con su propio equipo.
      if (tiron.ej.patron === 'tiron_vertical' && modoCalentamiento(tiron.ej)) {
        // Unas dominadas no se hacen "12 livianas": con el cuerpo se ensaya colgado, sin doblar los codos.
        agregar(`ensayo:${tiron.ej.id}`, 'Dominadas escapulares, 8 repeticiones', 'Cuelga de la barra con los brazos estirados. Sin doblar los codos, baja los hombros lejos de las orejas, aguanta 1 segundo y vuelve lento.', `Prepara hombros y espalda para ${tiron.ej.nombre.toLowerCase()} sin cansar los brazos.`, '4 · Ensayo del movimiento', ['hombro'], 'img/ejercicios/mini/dominadas_escapulares.webp', 45);
      } else {
        agregar(`ensayo:${tiron.ej.id}`, `${tiron.ej.nombre}, 12 repeticiones livianas`, 'Usa una carga fácil y haz el recorrido lento, sin balancear el tronco. Mantén los hombros lejos de las orejas. Esta serie prepara el movimiento, sin buscar el fallo.', 'Ensaya el tirón que aparece en tu sesión, usando su mismo equipo.', '4 · Ensayo del movimiento', tiron.ej.carga_articular || [], `img/ejercicios/mini/${tiron.ej.id}.webp`, 45);
      }
    }
  }
  if (zonas.pierna) {
    desdeEscalera('cadera');
    if (tiene('sentadilla', 'unilateral_pierna') || cargan.has('rodilla')) desdeEscalera('tobillo');
    desdeEscalera('gluteo');
    if (tiene('sentadilla', 'unilateral_pierna')) desdeEscalera('sentadilla');
    if (tiene('bisagra')) desdeEscalera('bisagra');
  }
  // Una molestia en una zona que hoy se carga va primero entre los de movilidad.
  pasos.sort((a, b) => (a.clave === 'temperatura' ? -1 : b.clave === 'temperatura' ? 1 : 0) || (esCuidado(b) - esCuidado(a)) || orden(a.fase) - orden(b.fase));
  if (corta) {
    // Primero lo de una molestia, después el ensayo o la activación de cada zona (lo más específico de hoy) y después
    // en orden, hasta el máximo; al final quedan en el orden de siempre, de lo general a lo específico.
    const movilidad = pasos.filter(p => p.clave !== 'temperatura');
    const zonaDe = p => (zonaDeClave(p.clave) === 'torso' ? 'torso' : zonaDeClave(p.clave) === 'pierna' ? 'pierna' : 'otra');
    const elegidos = movilidad.filter(esCuidado).slice(0, maxPasos);
    for (const z of ['pierna', 'torso']) {
      const dez = movilidad.filter(p => zonaDe(p) === z);
      const uno = dez.find(p => p.fase === '4 · Ensayo del movimiento') || dez.find(p => p.fase === '3 · Activación') || dez[0];
      if (uno && elegidos.length < maxPasos && !elegidos.includes(uno)) elegidos.push(uno);
    }
    for (const p of movilidad) if (elegidos.length < maxPasos && !elegidos.includes(p)) elegidos.push(p);
    for (let i = pasos.length - 1; i >= 0; i--) if (pasos[i].clave !== 'temperatura' && !elegidos.includes(pasos[i])) pasos.splice(i, 1);
  }
  const extras = actuales.filter(p => !p.origen && !generico(p));
  for (const p of extras) pasos.push({ ...p, clave: clave(p.name), indiceAnterior: actuales.indexOf(p), fase: 'Preparación de tu plan' });
  const principales = ejercicios.filter(x => x.ej.tipo === 'compuesto').slice(0, corta ? 1 : 2);
  for (const { e, ej } of principales.length ? principales : ejercicios.slice(0, 1)) {
    if ((ej.carga_articular || []).some(z => bloqueadas.has(z))) continue;
    const indicadas = aproximacionesDelPlan(dia, e);
    const modo = modoCalentamiento(ej);
    const series = indicadas.length ? indicadas.map(s => ({ ...s })) : seriesDeCalentamiento(cargas[ej.id] ?? e.carga_kg, { ...(opcionesCarga[ej.id] || { barra: ej.equipamiento.includes('barra_rack') ? 20 : 0 }), modo, repsMin: e.reps_min });
    const how = modo && !indicadas.length ? textoCalentamientoCorporal(series, modo)
      : 'Cada serie sube el peso y baja las repeticiones: la primera es muy fácil y la última se parece a la de trabajo, pero corta. Ninguna debe cansarte. Descansa poco entre las primeras y un poco más antes de la primera serie de trabajo; el reloj te lo marca. Si no hay un peso indicado, elige una carga fácil y regístrala.';
    pasos.push({ clave: `aprox:${ej.id}`, name: `Aproximación: ${ej.nombre}`, how, por_que: modo ? 'Prepara el movimiento sin cansarte: con el cuerpo no hay un peso que subir de a poco. Esta serie no cuenta como trabajo ni como volumen efectivo.' : 'Prepara este ejercicio con su propio peso. Estas series no cuentan como trabajo ni como volumen efectivo.', fase: '5 · Series con peso', imagen: `img/ejercicios/mini/${ej.id}.webp`, series, agregar_id: ej.id, seg_estimados: series.length * 45, origen: 'sesion-v1' });
  }
  // Las marcas del antiguo cardio se conservan; la antigua aproximación no marca ejercicios diferentes.
  const anterior = actuales.findIndex(p => /^5 minutos de cardio suave$/.test(p.name));
  if (anterior >= 0 && pasos[0]?.clave === 'temperatura') pasos[0].indiceAnterior = anterior;
  return pasos;
  }
}
/** Zona de un paso que arma la app (por su clave). */
const zonaDeClave = c => (['toracica', 'muneca', 'esc:hombro', 'esc:empuje', 'esc:tiron'].includes(c) || String(c).startsWith('ensayo:') ? 'torso'
  : ['esc:cadera', 'esc:tobillo', 'esc:gluteo', 'esc:sentadilla', 'esc:bisagra'].includes(c) ? 'pierna' : 'otra');
const NOMBRE_ZONA = { hombro: 'hombro', codo: 'codo', muneca: 'muñeca', lumbar: 'espalda baja', cadera: 'cadera', rodilla: 'rodilla', tobillo: 'tobillo', cuello: 'cuello' };
