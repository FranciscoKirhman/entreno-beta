// Una sesión conserva su fecha al cruzar medianoche, hasta que se guarda.
// El estado recibido corresponde al perfil abierto: no se consulta otro perfil ni almacenamiento.
import { guardadaEnDia } from './dia-aparte.js';

export function fechaSesionActiva(estado, fechaHoy) {
  const fechas = (estado.plan?.dias || []).map(d => d.fecha)
    .filter(f => f <= fechaHoy && !guardadaEnDia(estado, f))
    .sort().reverse();
  for (const fecha of fechas) {
    const inicio = estado.inicioSesion?.[fecha];
    const empezada = Number.isFinite(inicio) && inicio > 0;
    const marcada = Object.values(estado.registro?.[fecha] || {})
      .some(filas => Array.isArray(filas) && filas.some(s => s?.hecho));
    if (empezada || marcada) return fecha;
  }
  return fechaHoy;
}
