// El estiramiento de cierre de la sesión de hoy, para mostrarlo (app/hoy.js) y para contar su tiempo
// (nucleo/tiempo-sesion.js): el del plan o, si la sesión no lo trae, el que arma la app y ofrece al final, salvo que la
// persona lo haya descartado. Antes sus minutos no contaban y el ajuste del tiempo al empezar llenaba con pesas lo que
// era para estirar (Francisco, 23 de noviembre de 2026; aprobado el 14 de diciembre: "está bien que cuente el estiramiento").
import { E, R, indice } from './comun.js';
import { estiramientoDeSesion, NIVEL_INICIAL_ESTIRAMIENTO } from '../nucleo/estiramiento-sesion.js';
import { articulacionesBloqueadas } from '../nucleo/catalogo.js';
import { lugaresDe } from '../nucleo/motor-plan.js';
import { lugarDeSesion } from '../nucleo/lugar-sesion.js';
import { nivelDeEscalera } from '../nucleo/escaleras-calentamiento.js';

// Cada estiramiento sube de nivel con lo que se marcó otros días (E.ajustesSesion.estEscaleras); hoy se usa el nivel de
// antes de hoy y su forma rota con las veces que se hizo, así el paso no cambia a mitad de sesión.
const registros = clave => E.ajustesSesion?.estEscaleras?.[clave] || [];

/** Los pasos que arma la app para una sesión que no trae estiramiento. */
export const estiramientoArmado = (dia, f) => estiramientoDeSesion({ dia, porId: indice.porId, bloqueadas: articulacionesBloqueadas(R().lesiones, f),
  nivelDe: clave => nivelDeEscalera(registros(clave).filter(x => x.f < f), { inicial: NIVEL_INICIAL_ESTIRAMIENTO, hoy: f }).nivel,
  vecesDe: clave => registros(clave).filter(x => x.f < f).length, equipo: lugarDeSesion(lugaresDe(R()), dia, E.lugarSesion)?.equipamiento || null });

/** Los pasos de estiramiento que tendrá hoy, o [] si no habrá: el del plan, o el que ofrece la app si no se descartó. */
export function estiramientoHoy(dia, f) {
  if (!dia?.ejercicios?.length) return [];
  if (dia.estiramiento?.length) return dia.estiramiento;
  if (E.sugeridos?.[f]?.est === 'descartado') return [];
  return estiramientoArmado(dia, f);
}

/** Ya no ocupa tiempo: se saltó o se marcaron todos sus pasos (lo mismo que estadoPasos de app/hoy.js). */
export function estiramientoHecho(dia, f) {
  if (E.pasosSaltados?.[f]?.est) return true;
  const pasos = estiramientoHoy(dia, f);
  if (!pasos.length) return true;
  const anteriores = E.pasos?.[f]?.est || [], claves = E.pasosClaves?.[f]?.est || {};
  return pasos.every((p, i) => Boolean(p.clave ? claves[p.clave] ?? (p.indiceAnterior != null && anteriores[p.indiceAnterior]) : anteriores[i]));
}

/** El estiramiento que todavía ocupa tiempo hoy: sus pasos, o null si ya se hizo, se saltó o no habrá. */
export const estiramientoPendiente = (dia, f) => (estiramientoHecho(dia, f) ? null : estiramientoHoy(dia, f));

/** El día con su estiramiento pendiente, solo para calcular minutos (no se guarda). */
export const conEstiramiento = (dia, f) => (dia ? { ...dia, estiramiento: estiramientoPendiente(dia, f) } : dia);
