// Deshacer un cambio del plan, como OpenGym con los cambios de su Coach: cada cambio aceptado guarda una copia del plan
// anterior (app/comun.js, cambiarPlan). Volver a una copia también es un cambio, así que se puede rehacer. Lo que ya
// registraste no cambia: las sesiones están aparte del plan.
import { E, avisar } from './comun.js';
import { cambiarConDeshacer } from './deshacer-ui.js';
import { abrirHoja } from './hoja.js';
import { icono } from './iconos.js';

const cuando = iso => new Date(iso).toLocaleString('es-CL', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(/\./g, '');
const sinPunto = t => String(t || 'Cambio del plan').replace(/^Listo:\s*/i, '').replace(/\.$/, '');

export const hayCambiosPlan = () => Boolean(E.cambiosPlan?.length);

export function abrirCambiosPlan(volver, { alCambiar } = {}) {
  const lista = E.cambiosPlan || [];
  if (!lista.length) { avisar('Todavía no hay cambios del plan para deshacer.'); return; }
  abrirHoja({
    titulo: 'Deshacer un cambio del plan', volver,
    nota: 'Elige uno y el plan vuelve a como estaba antes. Lo registrado no cambia.',
    opciones: lista.map((c, i) => ({ valor: String(i), icono: icono('flecha'), nombre: `${sinPunto(c.mensaje)} (${cuando(c.cuando)})` })),
    alElegir: async v => {
      // Elegirlo ya es el sí (42, 18 de diciembre de 2026): se vuelve atrás al tiro y abajo queda Deshacer.
      const c = lista[Number(v)];
      await cambiarConDeshacer(structuredClone(c.plan), `Plan devuelto a como estaba antes de: ${sinPunto(c.mensaje).toLowerCase()}.`, { alCambiar });
    },
  });
}
