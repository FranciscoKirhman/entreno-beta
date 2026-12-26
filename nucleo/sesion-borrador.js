// La sesión en curso también en la cuenta (app/sesion-nube.js): si el teléfono se pierde o se apaga a mitad de sesión,
// lo anotado (series, notas, pasos, pausas) ya está en el servidor y otro teléfono sigue desde ahí. Lo de una sesión
// vive en E[clave][fecha]; el borrador es eso mismo para la fecha de la sesión empezada y sin guardar.
import { fechaSesionActiva } from './sesion-activa.js';
import { sumarDias } from './agenda.js';
import { CLAVES_SESION, guardadaEnDia as guardada, esAparte, anotadoAparte, aparteConPlan, DEJADA_MS } from './dia-aparte.js';

export { CLAVES_SESION };

const diaDe = (estado, fecha) => estado.plan?.dias?.find(d => d.fecha === fecha);
const empezada = (estado, fecha) => {
  const inicio = estado.inicioSesion?.[fecha];
  return (Number.isFinite(inicio) && inicio > 0) || Object.values(estado.registro?.[fecha] || {}).some(filas => Array.isArray(filas) && filas.some(s => s?.hecho));
};

/** La sesión empezada y sin guardar, como {fecha, datos: {clave: lo de esa fecha}}; null si no hay. No cambia `estado`. */
export function borradorSesion(estado, hoy) {
  const fecha = fechaSesionActiva(estado, hoy);
  if (!fecha || guardada(estado, fecha) || !empezada(estado, fecha)) return null;
  const datos = {};
  for (const k of CLAVES_SESION) if (estado[k]?.[fecha] != null) datos[k] = estado[k][fecha];
  // La sesión libre (o una rutina) viaja con su día: el plan de la cuenta trae lo que tocaba (nucleo/dia-aparte.js), y otro
  // teléfono mostraría esa sesión con series de ejercicios que no son suyos.
  const dia = diaDe(estado, fecha);
  return { fecha, datos, ...(esAparte(dia) ? { dia } : {}) };
}

/**
 * Pone en `estado` la sesión que llegó de la cuenta, si sirve: de hoy o de ayer, de un día que este teléfono puede
 * abrir (hoy o uno del plan), sin guardar aquí y sin ninguna sesión empezada en este teléfono (lo de aquí manda).
 * Cambia `estado`; devuelve si la puso.
 */
export function reponerBorrador(estado, borrador, hoy) {
  const fecha = borrador?.fecha;
  if (!fecha || !borrador.datos || typeof borrador.datos !== 'object' || fecha > hoy || fecha < sumarDias(hoy, -1)) return false;
  if (fecha !== hoy && !(estado.plan?.dias || []).some(d => d.fecha === fecha)) return false;
  // Una sesión libre puede seguir aunque la del día ya esté guardada: va aparte, y lo anotado de esa queda debajo.
  const libre = esAparte(borrador.dia);
  if (!libre && (guardada(estado, fecha) || empezada(estado, fecha)) || libre && empezada(estado, fecha) && !guardada(estado, fecha) || borradorSesion(estado, hoy)) return false;
  const datos = borrador.datos;
  if (!empezada({ inicioSesion: { [fecha]: datos.inicioSesion }, registro: { [fecha]: datos.registro } }, fecha)) return false; // vacío: nada que seguir
  const aparte = esAparte(borrador.dia) && estado.plan?.dias && !estado.plan.libre ? borrador.dia : null;
  // Abierta y dejada sin anotar nada: no se revive (nucleo/dia-aparte.js).
  if (aparte && !anotadoAparte({ registro: { [fecha]: datos.registro }, cardioHecho: { [fecha]: datos.cardioHecho } }, aparte)
    && (fecha < hoy || Date.now() - (aparte.abierta || 0) >= DEJADA_MS)) return false;
  for (const k of CLAVES_SESION) if (datos[k] != null) (estado[k] ||= {})[fecha] = structuredClone(datos[k]);
  if (aparte) estado.plan = { ...estado.plan, dias: [...estado.plan.dias.filter(d => d.fecha !== fecha), aparteConPlan(aparte, diaDe(estado, fecha))].sort((a, b) => (a.fecha < b.fecha ? -1 : 1)) };
  return true;
}
