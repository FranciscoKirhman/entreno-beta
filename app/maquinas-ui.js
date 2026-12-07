// Elegir la máquina de un ejercicio (nucleo/maquinas.js): la hoja que abre el botón "Máquina 1" de la tarjeta. Agregar otra
// es un toque, sin formulario. Si lo anotado antes mezcla pesos de dos máquinas, ahí mismo se dice cuáles fueron de cuál.
import { E, esc, guardar, peso, fechaCorta, avisar } from './comun.js';
import { abrirHoja } from './hoja.js';
import { icono } from './iconos.js';
import { subirACuenta } from './cola.js';
import * as nube from './nube.js';
import { datoCambiado } from './datos-nube.js';
import { maquinaEn, maquinasDe, nombreMaquina, pasarAMaquina } from '../nucleo/maquinas.js';

/** Las agregadas o con nombre: {1: 'Matrix', 2: ''}. Viajan con los ajustes de la sesión. */
export const nombresMaquinas = id => E.ajustesSesion?.maquinas?.[id] || {};
export const maquinas = id => maquinasDe(E.sesiones, id, Object.keys(nombresMaquinas(id)));
function anotar(id, n, nombre) {
  const todas = ((E.ajustesSesion ||= {}).maquinas ||= {});
  todas[id] = { ...todas[id], [n]: nombre ?? todas[id]?.[n] ?? '' };
  datoCambiado('ajustes_sesion');
}
const veces = id => E.sesiones.filter(s => (s.series || []).some(x => x.ejercicio_id === id && x.tipo !== 'calentamiento' && Number(x.carga_kg) > 0)).sort((a, b) => (b.fecha + (b.hora || '')).localeCompare(a.fecha + (a.hora || '')));
function mejor(s, id) {
  const x = s.series.filter(y => y.ejercicio_id === id && y.tipo !== 'calentamiento').reduce((m, y) => (!m || Number(y.carga_kg) > Number(m.carga_kg) ? y : m), null);
  return `${peso(x.carga_kg)}${x.reps ? ` × ${x.reps}` : ''}`;
}

/** Pasa un ejercicio de una sesión guardada a otra máquina, aquí y en la cuenta. */
export async function guardarMaquina(sesion, id, n) {
  if (maquinaEn(sesion, id) === n) return;
  const nueva = pasarAMaquina(sesion, id, n, nombresMaquinas(id)[n] || '');
  E.sesiones = E.sesiones.map(s => (s.id === sesion.id ? nueva : s));
  guardar();
  if (nube.conectado()) { const { id: idSesion, ...datos } = nueva; await subirACuenta('sesion', idSesion, datos); }
}
/** Agrega una máquina al ejercicio y devuelve su número. */
export function nuevaMaquina(id) {
  const n = Math.max(...maquinas(id)) + 1;
  for (const x of maquinas(id)) anotar(id, x);
  anotar(id, n);
  return n;
}

/** Cuáles de las veces anteriores fueron en esta máquina. */
function repartir(id, n, { volver, listo }) {
  const lista = veces(id).slice(0, 8), nombre = nombreMaquina(n, nombresMaquinas(id));
  abrirHoja({
    titulo: `¿Cuáles fueron en ${nombre}?`, volver,
    contenido: `<div class="repartir-maquinas">${lista.map(s => `<label><input type="checkbox" value="${esc(s.id)}"${maquinaEn(s, id) === n ? ' checked' : ''}><span>${esc(fechaCorta(s.fecha))}</span><b class="num">${esc(mejor(s, id))}</b></label>`).join('')}</div>`,
    opciones: [{ valor: 'guardar', icono: icono('visto'), clase: 'confirmar', nombre: 'Listo' }],
    alElegir: async () => {
      const marcadas = new Set([...document.querySelectorAll('.repartir-maquinas input:checked')].map(x => x.value));
      for (const s of lista) if (marcadas.has(s.id)) await guardarMaquina(s, id, n); else if (maquinaEn(s, id) === n) await guardarMaquina(s, id, n === 1 ? Math.max(...maquinas(id)) : 1);
      listo();
    },
  });
}
/** ¿Lo anotado últimamente mezcla pesos muy distintos? Entonces conviene preguntar de cuál máquina era cada vez. */
function mezclado(id) {
  const kg = veces(id).slice(0, 6).map(s => Math.max(...s.series.filter(x => x.ejercicio_id === id && x.tipo !== 'calentamiento').map(x => Number(x.carga_kg) || 0)));
  return kg.length > 1 && Math.min(...kg) / Math.max(...kg) < 0.7;
}

/**
 * @param o.actual  número de la de hoy
 * @param o.elegir  (n) => void  deja esa para hoy y vuelve a dibujar
 */
export function abrirMaquinas({ id, nombre, actual, elegir, volver }) {
  const todas = maquinas(id), nombres = nombresMaquinas(id), hay = veces(id).length > 0;
  abrirHoja({
    titulo: `¿En qué máquina? ${nombre}`, volver,
    nota: 'Cada máquina guarda sus propios pesos.',
    opciones: [
      ...todas.map(n => { const s = veces(id).find(x => maquinaEn(x, id) === n); return { grupo: 1, valor: String(n), icono: icono(n === actual ? 'visto' : 'pesa'), nombre: nombreMaquina(n, nombres), detalle: s ? `${mejor(s, id)}, ${fechaCorta(s.fecha)}` : 'Sin pesos todavía' }; }),
      { grupo: 2, valor: 'otra', icono: icono('mas'), nombre: 'Es otra máquina', detalle: 'Agregar una nueva' },
      { grupo: 2, valor: 'nombre', icono: icono('lapiz'), nombre: `Ponerle nombre a ${nombreMaquina(actual, nombres)}` },
      ...(todas.length > 1 && hay ? [{ grupo: 2, valor: 'repartir', icono: icono('calendario'), nombre: `Qué veces fueron en ${nombreMaquina(actual, nombres)}` }] : []),
    ],
    alElegir: v => {
      if (v === 'otra') {
        const n = nuevaMaquina(id);
        elegir(n);
        if (mezclado(id)) return repartir(id, n, { volver, listo: () => elegir(n) });
        return avisar(`${nombreMaquina(n)} agregada. Parte liviano: la app aprende tu peso en esta.`);
      }
      if (v === 'repartir') return repartir(id, actual, { volver, listo: () => elegir(actual) });
      if (v === 'nombre') {
        abrirHoja({ titulo: 'Nombre de la máquina', volver, contenido: `<input id="nombre-maquina" type="text" maxlength="30" autocomplete="off" aria-label="Nombre de la máquina" placeholder="Ejemplo: Matrix, la del fondo" value="${esc(nombres[actual] || '')}">`,
          opciones: [{ valor: 'guardar', icono: icono('visto'), clase: 'confirmar', nombre: 'Guardar' }],
          alElegir: () => { anotar(id, actual, document.getElementById('nombre-maquina').value.trim()); guardar(); elegir(actual); } });
        document.getElementById('nombre-maquina').focus();
        return;
      }
      elegir(Number(v));
    },
  });
}
