// La historia de dos en Mi año: cada teléfono solo tiene las sesiones de su dueño, y así se queda. Cada persona manda, si
// quiere, un código de texto con la hora en que partió cada entrenamiento y los récords con barra; el cruce se hace en el
// teléfono de quien lo pega. Nada pasa por la base. El código no lleva ejercicios, títulos, medidas ni salud.
import { esDeTrabajoGuardada } from './registro.js';

export const LARGO_MAXIMO = 8000;
const MARCA = 'ENTRENO', CERCA = 30, MINIMO = 12; // juntos: partieron con 30 minutos o menos de diferencia
const CON_BARRA = { hip_thrust_barra: 'hip thrust', press_banca_barra: 'press de banca', sentadilla_barra: 'sentadilla', peso_muerto_barra: 'peso muerto', peso_muerto_rumano_barra: 'peso muerto rumano', press_militar_barra: 'press militar' };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const diaDelAnio = f => Math.round((Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)) - 1, Number(f.slice(8, 10))) - Date.UTC(Number(f.slice(0, 4)), 0, 1)) / 864e5);
const fecha = (anio, d) => new Date(Date.UTC(anio, 0, 1 + d));

/** Lo que va en el código: minutos del año en que partió cada sesión y, por levantamiento, cada récord con su día. */
function partidas(sesiones, anio) {
  const ss = sesiones.filter(s => s.fecha?.startsWith(`${anio}-`) && s.origen !== 'ejemplo').map(s => ({ s, xs: (s.series || []).filter(esDeTrabajoGuardada), h: /^(\d\d):(\d\d)/.exec(s.hora || '') })).filter(x => x.xs.length)
    .sort((a, b) => `${a.s.fecha}${a.s.hora || ''}`.localeCompare(`${b.s.fecha}${b.s.hora || ''}`));
  const con = ss.map(({ s, h }, i) => h && { i, m: diaDelAnio(s.fecha) * 1440 + Number(h[1]) * 60 + Number(h[2]) }).filter(Boolean).sort((a, b) => a.m - b.m);
  const horas = con.map(x => x.m), lugares = con.map(x => x.i), records = {}; // lugares: qué sesión del año es cada una
  for (const { s, xs } of ss) for (const x of xs) {
    const id = x.ejercicio_id, kg = Number(x.carga_kg) || 0;
    if (!CON_BARRA[id] || !(Number(x.reps) > 0) || kg < 40) continue;
    const r = records[id] ||= [], ult = r.at(-1);
    if (kg <= (ult?.[0] || 0)) continue;
    if (ult?.[1] === diaDelAnio(s.fecha)) ult[0] = kg; else r.push([kg, diaDelAnio(s.fecha)]);
  }
  return { horas, lugares, records };
}

const aTexto = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deTexto = t => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));

/** El código que se manda. nombre: como la persona se llama en su perfil. */
export function codigoDe({ sesiones = [], anio, nombre = '' }) {
  const { horas, records } = partidas(sesiones, anio);
  let antes = 0; const saltos = horas.map(h => { const d = h - antes; antes = h; return d.toString(36); }).join('.');
  return `${MARCA}.${aTexto({ a: anio, n: nombre.trim().slice(0, 14), h: saltos, r: records })}`;
}

/** Lee un código pegado, aunque venga con texto alrededor. Devuelve null si no sirve: es texto de afuera y no se confía en él. */
export function leerCodigo(texto, anio) {
  const t = String(texto || '').slice(0, LARGO_MAXIMO), m = /ENTRENO\.([\w-]{20,})/.exec(t);
  if (!m) return null;
  try {
    const o = deTexto(m[1]);
    if (o.a !== anio || typeof o.h !== 'string') return null;
    let h = 0; const horas = o.h.split('.').slice(0, 1500).map(x => (h += parseInt(x, 36)));
    if (!horas.length || horas.some(x => !Number.isInteger(x) || x < 0 || x >= 367 * 1440)) return null;
    const records = {}; for (const id of Object.keys(CON_BARRA)) records[id] = (Array.isArray(o.r?.[id]) ? o.r[id] : []).slice(0, 60).map(x => [Number(x?.[0]), Number(x?.[1])]).filter(([kg, d]) => kg > 0 && kg < 1000 && d >= 0 && d < 367);
    return { nombre: (typeof o.n === 'string' ? o.n : '').replace(/[<>&"]/g, '').trim().slice(0, 14) || 'La otra persona', horas, records };
  } catch { return null; }
}

/** Suma al año la historia de dos. Sin un código válido, o con pocos días juntos, devuelve el mismo año. */
export function conJuntos(w, { sesiones = [], anio, codigo }) {
  const otra = leerCodigo(codigo, anio);
  if (!w || !otra) return w;
  const mia = partidas(sesiones, anio), libres = new Set(otra.horas.keys()), carrera = [], juntas = new Set();
  for (const [q, h] of mia.horas.entries()) {
    let mejor = -1, dif = CERCA + 1;
    for (const k of libres) { const d = Math.abs(otra.horas[k] - h); if (d < dif) { dif = d; mejor = k; } }
    if (mejor < 0) continue;
    libres.delete(mejor);
    const mes = fecha(anio, Math.floor(h / 1440)).getUTCMonth();
    carrera.push([mes, otra.horas[mejor] === h ? '=' : h < otra.horas[mejor] ? 'yo' : 'el']);
    juntas.add(mia.lugares[q]);
  }
  if (carrera.length < MINIMO) return w;
  // El mismo récord el mismo día: el más pesado de todos los que calcen.
  let empate = null;
  for (const [id, nombre] of Object.entries(CON_BARRA)) for (const [kg, d] of mia.records[id] || []) if (otra.records[id].some(r => r[0] === kg && r[1] === d) && kg > (empate?.kg || 0)) { const f = fecha(anio, d); empate = { kg, texto: `El ${f.getUTCDate()} de ${MESES[f.getUTCMonth()]} llegaron al mismo peso en ${nombre}, el mismo día.` }; }
  const lista = w.lista.map(([m], i) => [m, juntas.has(i) ? 1 : 0]);
  return { ...w, lista, juntos: { n: carrera.length, otro: otra.nombre, de10: Math.round(carrera.length / w.sesiones * 10), carrera, ...(empate && { empate }) } };
}
