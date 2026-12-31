// La historia de dos en Mi año. Dos cuentas anotadas como pareja en la base la ven sola: la función mi_anio_de_dos entrega
// el apodo de la otra y a qué hora partieron las veces que coincidieron, nada más. El resto puede sumarla a mano: cada
// persona manda un código de texto con la hora en que partió cada entrenamiento y los récords con barra, y el cruce se hace
// en el teléfono de quien lo pega. Ninguno de los dos caminos lleva títulos, medidas ni salud.
import { esDeTrabajoGuardada } from './registro.js';
import { sesionDelServidor } from './sincronizacion.js';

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
    return { nombre: aNombre(o.n), horas, records };
  } catch { return null; }
}

const aNombre = n => (typeof n === 'string' ? n : '').replace(/[<>&"]/g, '').trim().slice(0, 14) || 'La otra persona';

/** Lo que entrega mi_anio_de_dos, en la misma forma que un código leído. Null si la cuenta no tiene pareja ese año. */
export function leerCuenta(datos, anio) {
  if (!Array.isArray(datos?.partidas)) return null;
  const horas = datos.partidas.slice(0, 1500).filter(i => Number.isFinite(Date.parse(i))).map(inicio => sesionDelServidor({ inicio, origen: 'app' }))
    .filter(s => s.fecha.startsWith(`${anio}-`)).map(s => diaDelAnio(s.fecha) * 1440 + Number(s.hora.slice(0, 2)) * 60 + Number(s.hora.slice(3, 5)));
  return horas.length ? { nombre: aNombre(datos.nombre), horas, records: {}, cifras: leerCifras(datos.cifras) } : null;
}

const num = x => { const n = Number(x); return x !== null && Number.isFinite(n) && n >= 0 ? n : 0; };
const minutos = t => { const m = /^(\d\d):(\d\d)$/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const deFecha = f => (/^\d{4}-\d\d-\d\d$/.test(f || '') ? f : null);
/** "Hip thrust con barra" se lee "hip thrust" en medio de una frase. */
const deEjercicio = n => { const t = String(n || '').replace(/[<>&"]/g, '').replace(/\s*\([^)]*\)/g, '').replace(/ (con barra|de piernas|libre)\b/g, '').trim().slice(0, 34); return t && t[0].toLowerCase() + t.slice(1); };
/** Las cifras de mi_anio_de_dos_cifras, revisadas. Lo que no viene o viene raro queda afuera, y su historia no sale. */
export function leerCifras(c) {
  const lado = l => l && { sesiones: num(l.sesiones), series: num(l.series), reps: num(l.reps), kg: num(l.kg), ejercicios: num(l.ejercicios), hora: num(l.hora),
    madrugon: deFecha(l.madrugon?.[0]) && minutos(l.madrugon[1]) !== null ? [l.madrugon[0], minutos(l.madrugon[1])] : null,
    tope: deEjercicio(l.tope?.[1]) && num(l.tope[2]) ? [deEjercicio(l.tope[1]), num(l.tope[2]), num(l.tope[3])] : null };
  const yo = lado(c?.yo), otra = lado(c?.otra);
  if (!yo?.sesiones || !otra?.sesiones || !yo.kg || !otra.kg) return null;
  const p = c.pesado, x = c.comun;
  return { yo, otra, pesado: deFecha(p?.dia) && num(p.yo) && num(p.otra) ? { dia: p.dia, yo: num(p.yo), otra: num(p.otra) } : null,
    dias: { n: num(c.dias?.n), kg: num(c.dias?.kg) }, meses: Object.fromEntries(Object.entries(c.meses || {}).filter(([m]) => Number(m) >= 1 && Number(m) <= 12).map(([m, n]) => [m, num(n)])),
    comun: deEjercicio(x?.nombre) && num(x.yo?.[0]) && num(x.otra?.[0]) && num(x.yo[1]) && num(x.otra[1]) ? { nombre: deEjercicio(x.nombre), yo: x.yo.slice(0, 2).map(num), otra: x.otra.slice(0, 2).map(num) } : null };
}

/** Suma al año la historia de dos, con lo de la cuenta o con un código. Sin ninguno, o con pocos días juntos, devuelve el mismo año. */
export function conJuntos(w, { sesiones = [], anio, codigo, cuenta }) {
  const otra = leerCuenta(cuenta, anio) || leerCodigo(codigo, anio);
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
  for (const [id, nombre] of Object.entries(CON_BARRA)) for (const [kg, d] of mia.records[id] || []) if (otra.records[id]?.some(r => r[0] === kg && r[1] === d) && kg > (empate?.kg || 0)) { const f = fecha(anio, d); empate = { kg, texto: `El ${f.getUTCDate()} de ${MESES[f.getUTCMonth()]} llegaron al mismo peso en ${nombre}, el mismo día.` }; }
  const lista = w.lista.map(([m], i) => [m, juntas.has(i) ? 1 : 0]);
  return { ...w, lista, juntos: { n: carrera.length, otro: otra.nombre, de10: Math.round(carrera.length / w.sesiones * 10), carrera, ...(empate && { empate }), ...(otra.cifras && { cifras: otra.cifras }) } };
}
