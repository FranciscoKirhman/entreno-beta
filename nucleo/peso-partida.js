// El peso de partida cuando no hay uno reciente que sirva. Antes, sin series de las últimas 8 semanas en ese mismo
// ejercicio (o con una máquina de hace meses), la casilla quedaba vacía con "Elige un peso con el que te sobren...",
// una nota que nadie lee: el 25 de noviembre de 2026 el press de hombros en máquina, las dos laterales y el cruce de
// poleas partieron sin kilos, y en el bloque de Francisco 115 de 192 ejercicios con peso no traían. "Muchas veces los
// ejercicios no tienen el peso que tengo que usar" (26 de noviembre de 2026).
//
// Por orden, lo primero que exista:
// 1. El mismo ejercicio hace 8 semanas a 5 meses en una máquina o polea: la cuenta de siempre (nucleo/motor-plan.js:
//    cargaInicial) y un 20% menos, porque puede ser otra máquina y después de una pausa cuesta volver. Con el press de
//    hombros (44 × 5 y 44 × 7 al fallo en julio) da 32,5 kg; ese día terminó en 34,5 × 8 a RPE 9. Más antiguo, no:
//    la patada de glúteo de hace cinco meses en otra máquina pedía 57,5 kg donde salían 18 (9 de noviembre de 2026).
// 2. Otro ejercicio del mismo movimiento (nucleo/movimientos.js) con series recientes: su carga llevada a las
//    repeticiones de hoy y un 10% menos (15% si cambia de un brazo a dos o al revés).
// 3. Un aislado del mismo patrón, mismo músculo y mismo equipo, con series recientes: un 15% menos.
// 2 y 3 no van entre ejercicios de dos mancuernas: lo anotado antes del 24 de diciembre de 2026 se lee como la suma de las
// dos, pero no siempre se anotó así, y copiar de uno a otro podía pedir el doble.
// Siempre al escalón de abajo y marcado como de partida: la app dice de dónde salió, y el consejo de la primera serie
// (nucleo/series.js) lo corrige desde ahí. Sin nada de eso, null: en un básico nuevo no se inventa un peso.
import { cargaInicial, registrosParaCarga, incrementoPara, topeMancuerna, deMaquina, conDosMancuernas } from './motor-plan.js';
import { mismoMovimiento } from './movimientos.js';

const unilateral = id => /unilateral|un_brazo|una_pierna/.test(id);

/**
 * @param e       prescripción del día {reps_min, reps_max, rir, unidad}
 * @param ej      el ejercicio del catálogo
 * @param lugar   el lugar de la sesión (escalones y tope de mancuernas)
 * @param series  todas las series anotadas [{ejercicio_id, fecha, carga_kg, reps, rir?, rpe?, tipo?}]
 * @param fecha   el día de la sesión
 * @param ejercicios el catálogo (indice.ejercicios)
 * @returns {{kg, fuente: 'antiguo'|'familia'|'parecido', de: string, desde?: string}|null}
 */
export function pesoDePartida({ e, ej, lugar = null, series = [], fecha, ejercicios = [] }) {
  if (!ej || (e?.unidad && e.unidad !== 'reps') || !(e?.reps_min > 0) || ej.tipo === 'cardio') return null;
  const inc = incrementoPara(ej, lugar);
  if (!inc) return null;
  const reps = Math.min(e.reps_min + 1, e.reps_max ?? Infinity), rir = e.rir ?? 2;
  const tope = ej.equipamiento?.includes('mancuernas') ? topeMancuerna(ej, lugar) : null;
  const abajo = kg => {
    const x = Math.floor(kg / inc + 1e-9) * inc;
    return x > 0 ? Number((tope ? Math.min(x, tope) : x).toFixed(2)) : null;
  };
  const desde = (id, factor) => {
    const regs = registrosParaCarga(series, id, fecha);
    if (!regs.length) return null;
    const antiguo = regs.every(s => s.antiguo);
    // De otro ejercicio solo sirve lo reciente; lo de hace meses en otra máquina es adivinar dos veces.
    if (antiguo && id !== ej.id) return null;
    const base = cargaInicial(regs, reps, rir, 0.01, null);
    if (base == null) return null;
    const kg = abajo(base * factor);
    return kg ? { kg, antiguo, desde: regs.map(s => s.fecha).filter(Boolean).sort().at(-1) } : null;
  };

  // 1. Lo de hace meses en la misma máquina o polea (con barra o mancuernas ya lo usa cargaSugerida).
  if (deMaquina(ej)) {
    const r = desde(ej.id, 0.8);
    const dias = r?.desde && fecha ? (Date.parse(`${fecha}T12:00:00Z`) - Date.parse(`${r.desde}T12:00:00Z`)) / 864e5 : Infinity;
    if (r?.antiguo && dias <= 150) return { kg: r.kg, fuente: 'antiguo', de: ej.nombre, desde: r.desde };
  }
  if (conDosMancuernas(ej)) return null;
  const recientes = id => series.some(s => s.ejercicio_id === id);
  const porNombre = new Map(ejercicios.map(x => [x.id, x]));
  // 2. El mismo movimiento con otro nombre.
  const familia = ejercicios.filter(x => x.id !== ej.id && mismoMovimiento(x.id, ej.id) && recientes(x.id) && !conDosMancuernas(x));
  for (const x of familia) {
    const cambia = unilateral(x.id) !== unilateral(ej.id);
    if (cambia && ej.tipo !== 'aislamiento') continue; // a una pierna o a un brazo un básico cambia demasiado
    const r = desde(x.id, cambia ? 0.85 : 0.9);
    if (r) return { kg: r.kg, fuente: 'familia', de: porNombre.get(x.id)?.nombre || x.id, desde: r.desde };
  }
  // 3. Un aislado parecido: mismo patrón, mismo músculo principal y el mismo equipo.
  if (ej.tipo === 'aislamiento') {
    const equipo = [...(ej.equipamiento || [])].sort().join('+');
    const parecidos = ejercicios.filter(x => x.id !== ej.id && x.tipo === 'aislamiento' && x.patron === ej.patron
      && x.musculos_primarios?.[0] === ej.musculos_primarios?.[0] && [...(x.equipamiento || [])].sort().join('+') === equipo
      && unilateral(x.id) === unilateral(ej.id) && recientes(x.id) && !conDosMancuernas(x));
    for (const x of parecidos) {
      const r = desde(x.id, 0.85);
      if (r) return { kg: r.kg, fuente: 'parecido', de: x.nombre, desde: r.desde };
    }
  }
  return null;
}

/** "Peso de partida: sale de lo que hiciste en julio en esta máquina, un 15% más liviano. Si te sobra, sube." */
export function textoPartida(p, formato = kg => `${String(kg).replace('.', ',')} kg`) {
  if (!p) return '';
  const que = p.fuente === 'antiguo' ? 'de lo que hiciste en esta máquina hace más de dos meses, un 20% más liviano por si es otra máquina'
    : p.fuente === 'familia' ? `de tus series de ${p.de}, que es el mismo movimiento`
      : `de tus series de ${p.de}, que es parecido`;
  return `Peso de partida ${formato(p.kg)}: sale ${que}. Tómalo como serie de prueba; la app ajusta la siguiente con lo que anotes.`;
}

/** Sin historial ni peso que sugerir: cómo elegir el primero, con las repeticiones y la reserva de ese ejercicio. */
export function textoPrimeraVez(e) {
  const rango = e.reps_max && e.reps_max !== e.reps_min ? `${e.reps_min} a ${e.reps_max}` : `${e.reps_min}`;
  const rir = Number(e.rir) || 0;
  const sobren = rir > 0 ? ` y te ${rir === 1 ? 'sobre' : 'sobren'} ${String(rir).replace('.', ',')}` : '';
  return `Primera vez: parte con un peso con el que hagas ${rango} repeticiones${sobren}. Si te ${rir > 0 ? 'sobran más' : 'sobran'}, súbelo.`;
}
