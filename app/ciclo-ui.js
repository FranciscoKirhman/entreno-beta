// La barra del ciclo de arriba se puede tocar: abre una hoja con cada semana del bloque, qué toca en cada una, cuándo
// viene la descarga y qué pasa después (Francisco, 6 de diciembre de 2026: "que uno lo pueda apretar y ver la
// información de tu ciclo").
import { E, esc, hoy } from './comun.js';
import { abrirHoja } from './hoja.js';
import { icono } from './iconos.js';
import { estadoMesociclo, semanasDelBloque } from '../nucleo/mesociclo.js';
import { macroActual } from './temporada.js';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const diaMes = f => `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1]}`;
const rango = (a, b) => (a.slice(5, 7) === b.slice(5, 7) ? `${Number(a.slice(8, 10))} al ${diaMes(b)}` : `${diaMes(a)} al ${diaMes(b)}`);
const QUE_ES = {
  partida: 'Partes con algo de reserva para tomar el ritmo.',
  volumen: 'Más series que la semana anterior.',
  carga: 'Las mismas series, con más peso.',
  intensidad: 'Menos series y más peso.',
  descarga: 'Menos series y más reserva: el cuerpo recupera y vuelves más fuerte.',
};

export function abrirCiclo(volver, ir) {
  const f = hoy(), s = estadoMesociclo(E.plan, f), semanas = semanasDelBloque(E.plan, f);
  if (!s || !semanas) return;
  const m = macroActual(), bloque = m?.bloques?.length > 1 ? `Bloque ${m.actual} de ${m.bloques.length} · ` : '';
  const fin = semanas.at(-1).hasta;
  const filas = semanas.map(w => `<li class="ciclo-semana ${w.estado}${w.fase === 'descarga' ? ' desc' : ''}"${w.estado === 'ahora' ? ' aria-current="true"' : ''}>
      <span class="ciclo-num">${w.semana}</span>
      <span class="ciclo-textos"><strong>${esc(w.titulo)}${w.estado === 'ahora' ? ' <span class="chip hoy">Ahora</span>' : ''}</strong>
        <small>${esc(rango(w.desde, w.hasta))} · ${w.sesiones} ${w.sesiones === 1 ? 'sesión' : 'sesiones'} · ${w.series} series</small>
        ${w.estado === 'ahora' || (w.fase === 'descarga' && w.estado === 'viene') ? `<small class="ciclo-que">${esc(QUE_ES[w.fase])}</small>` : ''}</span>
    </li>`).join('');
  abrirHoja({
    titulo: 'Tu ciclo', volver,
    nota: `${bloque}Semana ${s.semana} de ${s.semanas}${s.detalle ? ` · ${s.detalle}` : ''}. Termina el ${diaMes(fin)}.`,
    contenido: `<ol class="ciclo-semanas">${filas}</ol>`,
    opciones: [
      { valor: 'plan', icono: icono('calendario'), nombre: 'Ver mi plan' },
      { valor: 'ciclo', icono: icono('cambiar'), nombre: 'Siguiente ciclo', detalle: 'Lo que cambia en el próximo bloque' },
    ],
    alElegir: v => (v === 'plan' ? ir('miplan') : ir('miplan', { panel: 'ciclo' })),
  });
}
