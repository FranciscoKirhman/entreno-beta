import { esDelDia } from './dia-aparte.js';
/** Una serie anotada es progreso parcial; solo guardar la sesión la termina. */
export function estadoSesion(fecha, sesiones = [], registro = {}) {
  if (sesiones.some(s => s.fecha === fecha && esDelDia(s) && s.finalizada !== false)) return 'terminada';
  if (Object.values(registro[fecha] || {}).some(l => Array.isArray(l) && l.some(x => x?.hecho))) return 'en_curso';
  return 'pendiente';
}
export function resumenSemana(dias, semana) {
  const sesiones = dias.filter(d => d.semana === semana);
  return { sesiones: sesiones.length, fechas: [...new Set(sesiones.map(d => d.fecha))].sort(), dias: [...new Set(sesiones.map(d => new Date(d.fecha + 'T12:00:00Z').getUTCDay()))] };
}
