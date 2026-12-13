// El calentamiento que sube con el tiempo. Cada parte (temperatura, cadera, tobillo, glúteo, ensayo de la sentadilla y
// de la bisagra, hombro, empuje y tirón) tiene una escalera de 4 niveles: mientras más entrena la persona, más
// exigente y específica es cada parte, y arriba suma saltos cortos que preparan para levantar pesado. Pedido de
// Francisco, 1 de diciembre de 2026: "me importa cómo es la progresión en el tiempo: mientras más experimentado,
// necesito mejorar mi calentamiento".
// Cómo sube (lo que eligió): por constancia, cada parte después de 6 sesiones en que se marcó hecha. Al marcarla hay dos
// botones opcionales: "Muy fácil" dos veces seguidas la sube altiro, y "Me costó" no cuenta para subir y dos veces
// seguidas la baja. Tres semanas o más sin hacerla la bajan un nivel. Una molestia en la zona la deja en el nivel 1
// mientras dure, y los saltos nunca van con una molestia de rodilla, tobillo o espalda baja, ni para principiantes.

export const SESIONES_PARA_SUBIR = 6;
export const FACILES_PARA_SUBIR = 2;
export const COSTOS_PARA_BAJAR = 2;
export const DIAS_PAUSA = 21;
export const NIVEL_INICIAL = { principiante: 1, intermedio: 2, avanzado: 3 };

const MOV = '2 · Movilidad', ACT = '3 · Activación', ENS = '4 · Ensayo del movimiento';
const T = (seg, texto) => ({ seg, texto });

/**
 * Las escaleras. Cada nivel: name (con su dosis), how, imagen, seg (lo que dura), equipo (lo que necesita; sin eso se
 * usa el nivel de abajo), salto (nivel con saltos) y tramos (el cronómetro, solo en la temperatura).
 * zonas: articulaciones que carga (una zona bloqueada saca la parte entera); cuidado: las molestias que la afectan.
 */
export const ESCALERAS = {
  temperatura: {
    nombre: 'temperatura', fase: '1 · Subir temperatura', zonas: ['rodilla', 'cadera', 'tobillo'], cuidado: ['rodilla', 'tobillo', 'cadera'],
    por_que: 'Sube la temperatura y el pulso de a poco antes de mover las cargas.',
    niveles: [
      { name: 'Marcha que sube de a poco, 5 minutos', how: 'Parte muy suave, a un ritmo en que puedes conversar, y a la mitad sube un poco. El cronómetro te avisa el cambio.', imagen: 'img/ejercicios/mini/caminata.webp', tramos: [T(150, 'Muy suave: puedes conversar'), T(150, 'Un poco más rápido')] },
      { name: 'Marcha que sube de a poco, 5 minutos', how: 'Parte muy suave, después sube un poco, y el último minuto ve a un ritmo en que hablar cuesta un poco (5 de 10).', imagen: 'img/ejercicios/mini/caminata.webp', tramos: [T(120, 'Muy suave: puedes conversar'), T(120, 'Un poco más rápido'), T(60, 'Más rápido: hablar cuesta un poco')] },
      { name: 'Marcha con 3 aceleraciones, 5 minutos', how: 'Cuatro minutos subiendo de a poco y, al final, tres aceleraciones de 10 segundos con 10 segundos suaves entre cada una.', imagen: 'img/ejercicios/mini/caminata.webp', tramos: [T(120, 'Muy suave: puedes conversar'), T(120, 'Un poco más rápido'), ...[1, 2, 3].flatMap(n => [T(10, `Acelera ${n} de 3`), T(10, 'Suave')])] },
      { name: 'Saltos suaves y skipping, 4 minutos', how: 'Un minuto caminando, un minuto de saltos de tijera suaves, un minuto de skipping (rodillas arriba) y un minuto de saltos en el lugar, cada vez un poco más vivo. Aterriza suave.', imagen: 'img/ejercicios/mini/saltos_tijera.webp', salto: true, tramos: [T(60, 'Camina'), T(60, 'Saltos de tijera suaves'), T(60, 'Skipping'), T(60, 'Saltos en el lugar')] },
    ],
  },
  cadera: {
    nombre: 'cadera', fase: MOV, zonas: ['cadera', 'rodilla'], cuidado: ['cadera'], por_que: 'Lleva la cadera a todo el recorrido que usarás en la sesión.',
    niveles: [
      { name: 'Círculos de cadera de pie, 5 chicos y 5 grandes por lado', how: 'Apóyate en algo firme. Levanta una rodilla y dibuja círculos hacia afuera, primero chicos y después grandes. Se mueve la cadera, sin girar la espalda.', imagen: 'img/articulaciones/cadera.webp', seg: 45 },
      { name: '90/90 de cadera con manos, 6 cambios por lado', how: 'Sentado en el suelo, una pierna delante y otra al costado, ambas a 90°. Apoya las manos atrás y cambia las rodillas al otro lado sin forzar.', imagen: 'img/articulaciones/cadera.webp', seg: 45 },
      { name: '90/90 de cadera sin manos, 6 cambios por lado', how: 'Sentado en el suelo, una pierna delante y otra al costado, ambas a 90°, con los brazos al frente y la espalda derecha. Cambia las rodillas al otro lado sin apoyar las manos. Al final de cada cambio levanta un poco la rodilla de atrás.', imagen: 'img/articulaciones/cadera.webp', seg: 50 },
      { name: 'Zancada larga con pausa abajo, 5 por lado', how: 'Paso largo adelante, baja hasta que la rodilla de atrás casi toque el suelo y quédate 3 segundos sintiendo cómo se abre la cadera de atrás. Vuelve y cambia.', imagen: 'img/ejercicios/mini/zancadas_corporal.webp', seg: 60 },
    ],
  },
  tobillo: {
    nombre: 'tobillo y rodilla', fase: MOV, zonas: ['tobillo', 'rodilla'], cuidado: ['tobillo', 'rodilla'], por_que: 'Prepara el apoyo del pie y el recorrido de la rodilla antes de bajar con peso.',
    niveles: [
      { name: 'Movilidad de tobillo contra pared, 8 por lado', how: 'Frente a la pared, lleva la rodilla hacia ella sin despegar el talón. Parte cerca de la pared y aleja el pie de a poco.', imagen: 'img/articulaciones/tobillo.webp', seg: 45 },
      { name: 'Movilidad de tobillo contra pared con pausa, 8 por lado', how: 'Frente a la pared, lleva la rodilla hacia ella sin despegar el talón. Al llegar lo más adelante que puedas, quédate 3 segundos con el talón apoyado.', imagen: 'img/articulaciones/tobillo.webp', seg: 50 },
      { name: 'Movilidad de tobillo contra pared con mancuerna, 6 por lado', how: 'Con una mancuerna liviana apoyada sobre la rodilla de adelante: el peso ayuda a llevar la rodilla más allá de la punta del pie.', imagen: 'img/articulaciones/tobillo.webp', seg: 50, equipo: ['mancuernas'] },
      { name: 'Sentadilla profunda quieto, 2 × 20 s', how: 'Baja lo más que puedas con los talones apoyados, codos por dentro de las rodillas, y quédate 20 segundos empujándolas suave hacia afuera. Dos veces.', imagen: 'img/ejercicios/mini/sentadilla_corporal.webp', seg: 50 },
    ],
  },
  gluteo: {
    nombre: 'glúteo', fase: ACT, zonas: ['cadera', 'lumbar'], cuidado: ['cadera', 'lumbar'], por_que: 'Activa el glúteo antes del trabajo de piernas, sin arquear la espalda.',
    niveles: [
      { name: 'Puente de glúteo, 12 repeticiones', how: 'Boca arriba, pies al ancho de cadera. Sube hasta alinear rodillas, cadera y hombros y baja lento. Mantén las costillas abajo.', imagen: 'img/ejercicios/mini/puente_gluteo.webp', seg: 40 },
      { name: 'Puente de glúteo con pausa, 10 repeticiones', how: 'Boca arriba, pies al ancho de cadera. Sube hasta alinear rodillas, cadera y hombros, quédate 2 segundos arriba apretando el glúteo y baja lento.', imagen: 'img/ejercicios/mini/puente_gluteo.webp', seg: 45 },
      { name: 'Puente de glúteo a una pierna, 8 por lado', how: 'Una pierna estirada en el aire. Sube con la otra sin que la cadera se ladee.', imagen: 'img/ejercicios/mini/puente_gluteo.webp', seg: 50 },
      { name: 'Puente de glúteo a una pierna con los hombros en un banco, 8 por lado', how: 'Espalda alta apoyada en un banco, como un hip thrust. Sube con una pierna, pausa de 1 segundo arriba y baja lento.', imagen: 'img/ejercicios/mini/puente_gluteo.webp', seg: 55, equipo: ['banco'] },
    ],
  },
  sentadilla: {
    nombre: 'ensayo de la sentadilla', fase: ENS, zonas: ['rodilla', 'cadera'], cuidado: ['rodilla', 'tobillo', 'lumbar'], por_que: 'Ensaya la sentadilla del día con todo su recorrido antes de cargarla.',
    niveles: [
      { name: 'Sentadilla con tu peso por tramos, 15 repeticiones', how: 'Cinco hasta un cuarto del recorrido, cinco hasta la mitad y cinco completas, con los talones apoyados.', imagen: 'img/ejercicios/mini/sentadilla_corporal.webp', seg: 50 },
      { name: 'Sentadilla goblet liviana con pausa, 8 repeticiones', how: 'Una mancuerna liviana en vertical, tomada por la cabeza de arriba con las dos manos y pegada al pecho. Baja sentándote entre los talones, quédate 2 segundos abajo con los codos por dentro de las rodillas y sube.', imagen: 'img/ejercicios/mini/sentadilla_goblet.webp', seg: 50, equipo: ['mancuernas'] },
      { name: 'Sentadilla goblet bajando en 3 segundos, 6 repeticiones', how: 'Una mancuerna liviana en vertical, pegada al pecho: baja contando 3 segundos, quédate 1 segundo abajo y sube con decisión, empujando el suelo con todo el pie.', imagen: 'img/ejercicios/mini/sentadilla_goblet.webp', seg: 50, equipo: ['mancuernas'] },
      { name: 'Sentadilla goblet y salto bajo, 3 × 3', how: 'Haz 3 sentadillas goblet livianas, deja la mancuerna en el suelo y da 3 saltos cortos hacia arriba, cayendo suave con las rodillas dobladas. Eso es una vuelta: haz 3 vueltas.', imagen: 'img/ejercicios/mini/sentadilla_goblet.webp', seg: 60, equipo: ['mancuernas'], salto: true },
    ],
  },
  bisagra: {
    nombre: 'ensayo de la bisagra', fase: ENS, zonas: ['cadera', 'lumbar'], cuidado: ['lumbar', 'cadera'], por_que: 'Ensaya el patrón del peso muerto antes de poner carga.',
    niveles: [
      { name: 'Bisagra de cadera hacia la pared, 12 repeticiones', how: 'De espaldas a la pared, echa la cadera atrás hasta tocarla, con las rodillas apenas dobladas. Aleja los pies un poco cada 4.', imagen: 'img/articulaciones/cadera.webp', seg: 40 },
      { name: 'Buenos días con un bastón, 10 repeticiones', how: 'Un bastón o palo apoyado en la espalda alta. Echa la cadera atrás con la espalda recta hasta sentir la parte de atrás del muslo, y vuelve apretando el glúteo.', imagen: 'img/ejercicios/mini/buenos_dias.webp', seg: 45 },
      { name: 'Peso muerto a una pierna sin peso, 6 por lado', how: 'De pie en una pierna, inclina el tronco adelante mientras la otra pierna va atrás, en una línea. Vuelve lento. Apóyate con un dedo en la pared si lo necesitas.', imagen: 'img/ejercicios/mini/peso_muerto_rumano_mancuernas.webp', seg: 55 },
      { name: 'Peso muerto a una pierna con mancuerna liviana, 6 por lado', how: 'De pie en una pierna, con una mancuerna liviana en la mano contraria: inclina el tronco adelante mientras la otra pierna va atrás, en una línea, y vuelve lento.', imagen: 'img/ejercicios/mini/peso_muerto_rumano_mancuernas.webp', seg: 55, equipo: ['mancuernas'] },
    ],
  },
  hombro: {
    nombre: 'hombro', fase: MOV, zonas: ['hombro'], cuidado: ['hombro'], por_que: 'Lleva el hombro de a poco a todo su recorrido antes de cargarlo.',
    niveles: [
      { name: 'Círculos de hombro, 10 chicos y 10 grandes', how: 'De pie, brazos sueltos. Parte con círculos chicos y ve agrandándolos, lentos y sin encoger los hombros hacia las orejas.', imagen: 'img/articulaciones/hombro.webp', seg: 40 },
      { name: 'Deslizamiento en pared, 10 repeticiones', how: 'Espalda y brazos en la pared, codos a 90°. Sube los brazos hasta donde mantengas el contacto, cada vez un poco más alto, sin arquear la espalda.', imagen: 'img/articulaciones/hombro.webp', seg: 40 },
      { name: 'Deslizamiento en pared con banda, 10 repeticiones', how: 'Espalda y brazos en la pared, codos a 90°, con una banda liviana entre las muñecas. Sube los brazos manteniéndola tensa, abriéndolos un poco, sin arquear la espalda.', imagen: 'img/equipos/bandas.webp', seg: 45, equipo: ['bandas'] },
      { name: 'Paso de banda sobre la cabeza, 10 repeticiones', how: 'Banda liviana tomada ancho, brazos estirados: pásala por sobre la cabeza hasta atrás y vuelve, lento. Si duele, toma la banda más ancha.', imagen: 'img/equipos/bandas.webp', seg: 45, equipo: ['bandas'] },
    ],
  },
  empuje: {
    nombre: 'ensayo del empuje', fase: ENS, zonas: ['hombro', 'codo', 'muneca'], cuidado: ['hombro', 'codo', 'muneca'], por_que: 'Prepara los omóplatos y ensaya el empuje antes del press.',
    niveles: [
      { name: 'Empuje de omóplatos en pared, 2 × 15 s', how: 'Manos en la pared. Empuja separando los omóplatos, como si alejaras el pecho de la pared, con los brazos estirados.', imagen: 'img/articulaciones/hombro.webp', seg: 40 },
      { name: 'Flexiones de omóplatos, 10 repeticiones', how: 'En posición de flexión (o con las rodillas apoyadas), sin doblar los codos: deja que el pecho baje entre los omóplatos y empuja el suelo para separarlos.', imagen: 'img/ejercicios/mini/flexiones.webp', seg: 40 },
      { name: 'Flexiones con pausa abajo, 6 repeticiones', how: 'Baja en 3 segundos, quédate 1 segundo a un puño del suelo y sube. Con las rodillas apoyadas si hace falta para que salgan limpias.', imagen: 'img/ejercicios/mini/flexiones.webp', seg: 45 },
      { name: 'Flexiones rápidas, 2 × 5', how: 'Baja controlado y sube lo más rápido que puedas, sin despegar las manos. Dos veces cinco, con 30 segundos entre medio.', imagen: 'img/ejercicios/mini/flexiones.webp', seg: 60, salto: true },
    ],
  },
  tiron: {
    nombre: 'ensayo del tirón', fase: ENS, zonas: ['hombro', 'codo', 'muneca'], cuidado: ['hombro', 'codo'], por_que: 'Activa la espalda alta antes de los tirones de esta sesión.',
    niveles: [
      { name: 'Face pull con banda, 15 repeticiones', how: 'Banda fija a la altura de la cara. Tira separando las manos y llevando los codos atrás, hombros abajo. Resistencia liviana.', imagen: 'img/equipos/bandas.webp', seg: 45, equipo: ['bandas'] },
      { name: 'Face pull con banda y pausa, 12 repeticiones', how: 'Banda fija a la altura de la cara. Tira separando las manos y llevando los codos atrás, hombros abajo, y atrás quédate 2 segundos con los omóplatos juntos.', imagen: 'img/equipos/bandas.webp', seg: 50, equipo: ['bandas'] },
      { name: 'Dominadas escapulares, 8 repeticiones', how: 'Cuelga de la barra con los brazos estirados. Sin doblar los codos, baja los hombros lejos de las orejas, aguanta 1 segundo y vuelve lento.', imagen: 'img/ejercicios/mini/dominadas_escapulares.webp', seg: 45, equipo: ['barra_dominadas'] },
      { name: 'Remo invertido rápido, 2 × 5', how: 'Bajo una barra baja (Smith o rack), cuerpo recto: sube el pecho a la barra lo más rápido que puedas y baja controlado. Dos veces cinco.', imagen: 'img/ejercicios/mini/remo_invertido.webp', seg: 60, equipo: ['smith'], salto: true },
    ],
  },
};

// Otras formas de cada nivel, con la misma dosis y el mismo objetivo: rotan sesión a sesión para que el calentamiento
// no sea siempre igual (Francisco, 4 de diciembre de 2026: "variados y atingentes a los ejercicios realizados"). El nivel
// es de la parte, no de la forma. Una forma con equipo solo sale si el lugar lo tiene. Por nivel: [forma, ...].
const CAD = 'img/articulaciones/cadera.webp', HOM = 'img/articulaciones/hombro.webp', BAN = 'img/equipos/bandas.webp';
export const OTRAS_FORMAS = {
  cadera: [
    [{ name: 'Balanceo de pierna adelante y atrás, 10 por lado', how: 'Apóyate en algo firme y balancea una pierna adelante y atrás, cada vez un poco más alto, con la espalda quieta.', imagen: CAD, seg: 40 }],
    [{ name: 'Estocada con giro del tronco, 5 por lado', how: 'Paso largo adelante, las manos en el suelo por dentro del pie de adelante. Sube un brazo al techo girando el pecho, vuelve y cambia de lado.', imagen: CAD, seg: 55 }],
    [{ name: 'Sentadilla cosaca lenta, 5 por lado', how: 'Pies bien abiertos. Baja hacia un lado con la otra pierna estirada y la punta hacia arriba, y pasa al otro lado sin subir del todo.', imagen: CAD, seg: 55 }],
    [{ name: 'Zancada lateral con pausa abajo, 5 por lado', how: 'Paso largo al costado, baja hacia ese lado con la otra pierna estirada y quédate 3 segundos abajo. Vuelve y cambia.', imagen: CAD, seg: 55 }],
  ],
  tobillo: [
    [{ name: 'Elevaciones de talón lentas, 15 repeticiones', how: 'De pie, sube a la punta de los pies en 2 segundos y baja en 2, con una mano apoyada si lo necesitas.', imagen: 'img/ejercicios/mini/pantorrilla_de_pie.webp', seg: 45 }],
    [{ name: 'Movilidad de tobillo en estocada con rebote suave, 8 por lado', how: 'En estocada con la rodilla de atrás en el suelo, lleva la rodilla de adelante más allá de la punta del pie sin despegar el talón, con un pequeño rebote.', imagen: 'img/articulaciones/tobillo.webp', seg: 50 }],
  ],
  gluteo: [
    [{ name: 'Puente de glúteo abriendo las rodillas, 12 repeticiones', how: 'Boca arriba, sube la cadera y, arriba, abre un poco las rodillas hacia afuera antes de bajar. Mantén las costillas abajo.', imagen: 'img/ejercicios/mini/puente_gluteo.webp', seg: 40 }],
    [{ name: 'Puente de glúteo alternando los pies arriba, 8 por lado', how: 'Sube la cadera y, sin que baje ni se ladee, despega un pie unos centímetros y luego el otro.', imagen: 'img/ejercicios/mini/puente_gluteo.webp', seg: 45 }],
  ],
  sentadilla: [
    [{ name: 'Sentadilla con tu peso y pausa abajo, 10 repeticiones', how: 'Baja hasta donde llegues con los talones apoyados, quédate 2 segundos y sube. Cada vez un poco más profundo.', imagen: 'img/ejercicios/mini/sentadilla_corporal.webp', seg: 50 }],
    [{ name: 'Sentadilla goblet liviana abriendo las rodillas, 8 repeticiones', how: 'Con una mancuerna liviana junto al pecho, baja y, abajo, usa los codos para empujar suave las rodillas hacia afuera 2 segundos.', imagen: 'img/ejercicios/mini/sentadilla_goblet.webp', seg: 50, equipo: ['mancuernas'] }],
  ],
  bisagra: [
    [{ name: 'Bisagra de cadera con las manos en la cadera, 12 repeticiones', how: 'Manos en los huesos de la cadera. Échala atrás con la espalda recta hasta sentir la parte de atrás del muslo y vuelve apretando el glúteo.', imagen: CAD, seg: 40 }],
    [{ name: 'Bisagra de cadera con un bastón en la espalda, 10 repeticiones', how: 'Un bastón a lo largo de la espalda que toque la cabeza, la espalda alta y el sacro. Echa la cadera atrás sin que se despegue ninguno de los tres.', imagen: CAD, seg: 45 }],
  ],
  hombro: [
    [{ name: 'Círculos de hombro con los brazos en cruz, 10 adelante y 10 atrás', how: 'Brazos estirados a los lados, a la altura de los hombros. Dibuja círculos chicos que crecen de a poco, sin encoger los hombros.', imagen: HOM, seg: 40 }],
    [{ name: 'Ángeles en el suelo, 10 repeticiones', how: 'Boca arriba con las rodillas dobladas, brazos en W apoyados en el suelo. Súbelos a Y deslizando sin despegarlos y vuelve.', imagen: HOM, seg: 40 }],
    [{ name: 'Rotación externa con banda, 2 × 12', how: 'Codo pegado al costado y doblado a 90°, la banda en la mano. Gira el antebrazo hacia afuera sin despegar el codo y vuelve lento.', imagen: BAN, seg: 45, equipo: ['bandas'] }],
  ],
  empuje: [
    [{ name: 'Escápulas en cuatro apoyos, 12 repeticiones', how: 'En cuatro apoyos con los brazos estirados: deja que el pecho baje entre las escápulas y empuja el suelo para separarlas.', imagen: HOM, seg: 40 }],
    [{ name: 'Flexiones inclinadas en el banco, 8 repeticiones', how: 'Manos en el borde del banco, cuerpo recto. Baja el pecho al banco en 2 segundos y sube, separando los omóplatos arriba.', imagen: 'img/ejercicios/mini/flexiones_inclinadas.webp', seg: 40, equipo: ['banco'] }],
  ],
  tiron: [
    [{ name: 'Remo con banda y pausa, 12 repeticiones', how: 'Banda fija a la altura del pecho. Tira llevando los codos atrás y junta los omóplatos 1 segundo. Resistencia liviana.', imagen: 'img/ejercicios/mini/remo_banda.webp', seg: 45, equipo: ['bandas'] }],
    [],
    [{ name: 'Colgarse de la barra con hombros activos, 3 × 10 s', how: 'Cuelga con los brazos estirados y baja los hombros lejos de las orejas, sin doblar los codos. Diez segundos, tres veces.', imagen: 'img/ejercicios/mini/dominadas_escapulares.webp', seg: 50, equipo: ['barra_dominadas'] }],
  ],
};

/**
 * El nivel de una parte, repasando lo que se marcó cada día.
 * @param registros [{f: 'AAAA-MM-DD', r: 'bien' | 'facil' | 'costo'}], uno por día, en cualquier orden
 * @param o.inicial nivel con que se partió (NIVEL_INICIAL según la experiencia)
 * @param o.hoy     para la pausa de hoy: 3 semanas sin hacerla bajan un nivel aunque hoy no se haya marcado
 * @returns {{nivel, hechas, faltan, faciles, costos}} faltan: sesiones para subir por constancia
 */
export function nivelDeEscalera(registros = [], { inicial = 2, hoy = null } = {}) {
  let nivel = Math.max(1, Math.min(4, inicial)), hechas = 0, faciles = 0, costos = 0, antes = null;
  const reiniciar = () => { hechas = 0; faciles = 0; costos = 0; };
  const pausa = (a, b) => a && b && (Date.parse(b) - Date.parse(a)) / 864e5 >= DIAS_PAUSA;
  for (const { f, r } of [...registros].filter(x => x?.f).sort((a, b) => (a.f < b.f ? -1 : 1))) {
    if (pausa(antes, f)) { nivel = Math.max(1, nivel - 1); reiniciar(); }
    antes = f;
    if (r === 'costo') {
      costos++; faciles = 0;
      if (costos >= COSTOS_PARA_BAJAR) { nivel = Math.max(1, nivel - 1); reiniciar(); }
      continue;
    }
    hechas++; costos = 0;
    faciles = r === 'facil' ? faciles + 1 : 0;
    if (nivel < 4 && (hechas >= SESIONES_PARA_SUBIR || faciles >= FACILES_PARA_SUBIR)) { nivel++; reiniciar(); }
  }
  if (hoy && pausa(antes, hoy)) { nivel = Math.max(1, nivel - 1); reiniciar(); }
  return { nivel, hechas, faltan: nivel >= 4 ? 0 : SESIONES_PARA_SUBIR - hechas, faciles, costos };
}

/** Anota cómo le fue hoy en una parte (reemplaza lo de hoy si ya había). Devuelve los registros nuevos, con los últimos 60. */
export function anotarEscalera(registros = [], fecha, resultado = 'bien') {
  return [...registros.filter(x => x.f !== fecha), { f: fecha, r: resultado }].sort((a, b) => (a.f < b.f ? -1 : 1)).slice(-60);
}

/**
 * El paso de una parte para hoy, al nivel que corresponde y que se puede hacer.
 * @param o.nivel     el de nivelDeEscalera
 * @param o.equipo    el del lugar de hoy: un nivel que pide otro equipo baja al anterior que se pueda
 * @param o.cuidado   molestias registradas: si afectan la parte, nivel 1
 * @param o.sinSaltos principiante: los niveles con saltos no
 * @returns {object|null} el nivel elegido (con su número) o null si ninguno se puede hacer
 */
export function pasoDeEscalera(clave, { nivel = 2, equipo = [], cuidado = new Set(), sinSaltos = false, vez = 0 } = {}) {
  const esc = ESCALERAS[clave];
  if (!esc) return null;
  const molestia = esc.cuidado.find(z => cuidado.has(z)) || null;
  const saltosNo = sinSaltos || ['rodilla', 'tobillo', 'lumbar'].some(z => cuidado.has(z));
  let n = molestia ? 1 : Math.max(1, Math.min(4, nivel));
  const sirve = x => (!x.salto || !saltosNo) && (x.equipo || []).every(q => equipo.includes(q));
  // Las formas del nivel que se pueden hacer aquí; la de hoy rota con las veces que se hizo la parte (vez).
  const formas = k => [esc.niveles[k - 1], ...(OTRAS_FORMAS[clave]?.[k - 1] || [])].filter(sirve);
  while (n >= 1 && !formas(n).length) n--;
  if (n < 1) return null;
  const f = formas(n), forma = f[((Math.round(vez) || 0) % f.length + f.length) % f.length];
  return { ...esc.niveles[n - 1], ...forma, numero: n, molestia };
}
