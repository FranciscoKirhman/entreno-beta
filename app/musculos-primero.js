// Un solo editor de «músculos primero» (alternativas 56 y 48, Francisco eligió el 18 de diciembre de 2026). Antes había
// tres: la pantalla de Prioridades de Mi plan, la fila del próximo bloque y la tarjeta de Siguiente ciclo, cada una con
// sus chips y sus textos. Ahora todas usan estas piezas: los músculos por zona, el punto en los que van más atrás en el
// bloque de ahora, cuántos van elegidos (hasta 3 rinden más) y las barras de series a la semana que cambian al tocar.
// En Plan y en Siguiente ciclo se abre como hoja (abrirMusculosPrimero); en el próximo bloque va dentro de su fila,
// porque esa pantalla ya está sobre la app (app/armar-bloque.js).
import { E, C, esc, hoy, indice } from './comun.js';
import { abrirHoja, cerrarHoja } from './hoja.js';
import { esAsistido } from '../nucleo/catalogo.js';
import { musculosAtras } from '../nucleo/historias.js';

/** Las zonas en el orden en que se piensan: arriba, abajo y el centro. Un músculo nuevo del catálogo cae en la última. */
const ZONAS = [
  ['Tren superior', ['pecho', 'espalda', 'hombro', 'biceps', 'triceps']],
  ['Tren inferior', ['gluteo', 'cuadriceps', 'femoral', 'aductor_abductor']],
  ['Centro', ['core']],
];
export const LIMITE_MUSCULOS = 3;

/** Los músculos que van más atrás en el bloque de ahora (los marca un punto). */
export function atrasAhora() {
  const asistidos = new Set(indice.ejercicios.filter(esAsistido).map(e => e.id));
  return musculosAtras({ sesiones: E.sesiones || [], plan: E.plan, indice, hoy: hoy(), asistidos });
}

/** Los chips por zona. `dato` es el atributo que lleva el id del músculo (cada pantalla escucha el suyo). */
export function chipsMusculosHtml({ elegidos = [], atras = [], dato = 'data-mpr-musculo', clase = 'mpr-chip' }) {
  const nombres = new Map(C.zonas.musculos);
  const usados = new Set(ZONAS.flatMap(([, ms]) => ms));
  const zonas = ZONAS.map(([t, ms]) => [t, ms.filter(m => nombres.has(m))]);
  const resto = [...nombres.keys()].filter(m => !usados.has(m));
  if (resto.length) zonas.at(-1)[1].push(...resto);
  const chip = m => `<button type="button" class="${clase}${atras.includes(m) ? ' mpr-atras' : ''}" ${dato}="${esc(m)}" aria-pressed="${elegidos.includes(m)}"${atras.includes(m) ? ` aria-label="${esc(nombres.get(m))}, va más atrás"` : ''}>${esc(nombres.get(m))}</button>`;
  return zonas.filter(([, ms]) => ms.length).map(([t, ms]) => `<p class="mpr-zona">${esc(t)}</p><div class="mpr-chips" role="group" aria-label="${esc(t)}">${ms.map(chip).join('')}</div>`).join('')
    + (atras.length ? '<p class="mpr-leyenda"><i aria-hidden="true"></i>Van más atrás en este bloque</p>' : '');
}

/** «2 de 3 elegidos» y, con más de 3, que igual se puede pero cada uno sube menos. */
export const contadorHtml = n => `<p class="mpr-contador" aria-live="polite"><b>${n}</b> de ${LIMITE_MUSCULOS} elegidos. Hasta ${LIMITE_MUSCULOS} rinden más.</p>${n > LIMITE_MUSCULOS ? '<p class="mpr-mucho">Con más de 3, cada uno sube menos.</p>' : ''}`;

/**
 * Series a la semana, ahora y después: una barra por músculo con una raya en lo de ahora. Primero los que cambian;
 * los que siguen igual solo si están elegidos.
 */
export function barrasHtml(antes = {}, despues = {}, elegidos = []) {
  const nombres = new Map(C.zonas.musculos);
  const filas = [...new Set([...Object.keys(antes), ...Object.keys(despues)])]
    .filter(m => nombres.has(m))
    .map(m => ({ m, a: Math.round(antes[m] || 0), d: Math.round(despues[m] || 0) }))
    .filter(x => x.a !== x.d || elegidos.includes(x.m))
    .sort((x, y) => Math.abs(y.d - y.a) - Math.abs(x.d - x.a) || y.d - x.d);
  if (!filas.length) return '<p class="mpr-vacio">Toca un músculo para ver cómo cambian tus series.</p>';
  const max = Math.max(1, ...filas.flatMap(x => [x.a, x.d]));
  const pct = n => `${(n / max * 100).toFixed(0)}%`;
  return `<ul class="mpr-barras">${filas.map(({ m, a, d }) => `<li><span class="mpr-nombre">${esc(nombres.get(m))}</span><span class="mpr-pista" aria-hidden="true"><b style="width:${pct(d)}"></b><s style="left:${pct(a)}"></s></span><em class="${d > a ? 'sube' : d < a ? 'baja' : ''}">${d > a ? `${a} → ${d}` : d < a ? `baja ${a - d}` : 'igual'}</em></li>`).join('')}</ul>
    <p class="mpr-nota">Series a la semana. La raya es lo que tienes ahora.</p>`;
}

const mismos = (a, b) => a.length === b.length && a.every(m => b.includes(m));

/**
 * La hoja de Plan y de Siguiente ciclo.
 * @param actuales  los músculos de ahora (para saber si algo cambió)
 * @param cuando    [{ id, nombre, nota }] desde cuándo vale (si hay una sola, no se muestra la elección)
 * @param previa    (elegidos, cuandoId) => { antes, despues } o { error }: se calcula un instante después de tocar
 * @param boton     (cuandoId) => texto del botón cuando algo cambió
 * @param alGuardar (elegidos, cuandoId) => promesa
 */
export function abrirMusculosPrimero({ volver = null, actuales = [], elegidos = actuales, cuando = [], cuandoInicial = cuando[0]?.id, previa, boton, alGuardar }) {
  let eleccion = [...elegidos], desde = cuando.some(c => c.id === cuandoInicial) ? cuandoInicial : cuando[0]?.id;
  const atras = atrasAhora();
  const cuandoHtml = () => (cuando.length > 1 ? `<div class="mpr-cuando" role="radiogroup" aria-label="Desde cuándo">${cuando.map(c => `<button type="button" role="radio" data-mpr-cuando="${esc(c.id)}" aria-checked="${c.id === desde}">${esc(c.nombre)}</button>`).join('')}</div>` : '')
    + `<p class="mpr-cuando-nota">${esc(cuando.find(c => c.id === desde)?.nota || '')}</p>`;
  abrirHoja({
    titulo: 'Músculos primero', volver, opciones: [],
    contenido: `<div class="mpr">${cuandoHtml()}${chipsMusculosHtml({ elegidos: eleccion, atras })}<div class="mpr-cuenta">${contadorHtml(eleccion.length)}</div>
      <div class="mpr-previa" aria-live="polite"></div><button type="button" class="boton primario mpr-guardar" disabled>Sin cambios</button></div>`,
    alPintar: hoja => {
      const raiz = hoja.querySelector('.mpr'), guardar = raiz.querySelector('.mpr-guardar');
      let pedida = 0;
      const pintar = () => {
        const igual = mismos(eleccion, actuales);
        raiz.querySelector('.mpr-cuenta').innerHTML = contadorHtml(eleccion.length);
        guardar.disabled = igual;
        guardar.textContent = igual ? 'Sin cambios' : boton(desde);
        const caja = raiz.querySelector('.mpr-previa'), n = ++pedida;
        if (igual) { caja.innerHTML = barrasHtml({}, {}, []); return; }
        caja.classList.add('calculando');
        // Un instante después, para que el toque responda al tiro; si ya se tocó otra cosa, esta cuenta quedó vieja.
        setTimeout(() => {
          if (n !== pedida || !caja.isConnected) return;
          const r = previa(eleccion, desde);
          caja.classList.remove('calculando');
          caja.innerHTML = r?.error ? `<p class="aviso alerta">${esc(r.error)}</p>` : r ? barrasHtml(r.antes, r.despues, eleccion) : '';
        }, 30);
      };
      raiz.addEventListener('click', async ev => {
        const m = ev.target.closest('[data-mpr-musculo]');
        if (m) {
          const id = m.dataset.mprMusculo;
          eleccion = eleccion.includes(id) ? eleccion.filter(x => x !== id) : [...eleccion, id];
          m.setAttribute('aria-pressed', String(eleccion.includes(id)));
          return pintar();
        }
        const c = ev.target.closest('[data-mpr-cuando]');
        if (c) {
          desde = c.dataset.mprCuando;
          raiz.querySelectorAll('[data-mpr-cuando]').forEach(b => b.setAttribute('aria-checked', String(b === c)));
          raiz.querySelector('.mpr-cuando-nota').textContent = cuando.find(x => x.id === desde)?.nota || '';
          return pintar();
        }
        if (ev.target.closest('.mpr-guardar') && !guardar.disabled) {
          guardar.disabled = true;
          cerrarHoja();
          await alGuardar([...eleccion], desde);
        }
      });
      pintar();
    },
  });
}
