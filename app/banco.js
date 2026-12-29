import { datoCambiado } from './datos-nube.js';
import { C, E, indice, esc, $, ctxNucleo, hoy, guardar, avisar, cambiarPlan, IMAGENES, asegurarExtras, asegurarMaquinas, EXTRAS, recordarReemplazo } from './comun.js';
import * as nube from './nube.js';
import { aplicarOpcion, calcularCambio } from '../nucleo/coach.js';
import { paraReemplazar, musculosEnComun } from '../nucleo/reemplazar.js';
import { abrirHoja, cerrarHoja, pasoHoja } from './hoja.js';
import { crearPropio, proponerPropio, TIPOS_PROPIO } from '../nucleo/propios.js';
import { buscarEjercicios, busquedaCorregida, motivoNoAgregar } from '../nucleo/editar-sesion.js';
import { enIngles } from '../nucleo/nombres-elegidos.js';
import { agruparBanco, comunesDelBanco, usosDe, esNombreCompleto, tipoDeCarga, TIPOS_CARGA, nombrePorElQueSalio } from '../nucleo/orden-banco.js';
import { nombreIngles } from '../nucleo/maquinas.js';
import { loDeMaquina } from '../nucleo/maquinas-foto.js';
import { medidaDe } from '../nucleo/motor-plan.js';
import { semanaAlAgregar } from '../nucleo/semana-del-plan.js';
import { miniatura, hayImagen } from './imagenes.js';
import { NOMBRE_MUSCULO, mayuscula, nombresMusculos } from './musculos.js';
import { icono } from './iconos.js';
import { proponerEdicion, agregarVarios } from './editar-sesion-ui.js';
import { hayMovimiento, verMovimiento } from './ver-movimiento.js';
import { elegirCardio } from './cardio-ui.js';
import { CARDIOS, buscarCardio } from '../nucleo/actividades-cardio.js';
import { pintarRecomendaciones, textoRazones } from './recomendaciones-ui.js';
import { recomendarEjercicios } from '../nucleo/recomendar-ejercicios.js';
import { sesionLibrePrevia, empezarSesionLibre } from './sesion-libre-ui.js';
import { selloDatos, ultimasDelUsuario } from './sello-datos.js';
import { agregarARutina } from './rutinas.js';
import { elegirMaquina, fotoMaquina, maquinasEscritas } from './maquinas-foto-ui.js';

let despuesDe = null;
// Reemplazar desde la sesión ({ id, fecha }): el banco elige uno y destaca los que trabajan los mismos músculos.
let reemplazo = null;
// tipo: con qué se carga (polea, con ayuda, con lastre…), los botones bajo el buscador.
// maquina: la que se eligió por su foto ({ nombre, foto, ejercicios }), o null.
let maquina = null;
let datosMaquinas = null; // contenido/maquinas.json, para encontrarlas por su nombre
let texto = '', musculo = '', equipo = '', tipo = '', ultimoDesde = 'miplan', soloFuera = true, conAmpliado = true;
// Agregar a la sesión (alternativas 24 y 26): pestañas Para hoy, Recientes y Todos; en Todos, los músculos en una fila y
// lo demás (equipo, tipo de carga, banco ampliado, los que ya están hoy) detrás de Filtros (lineamientos L4 y L5).
let pestana = 'hoy', vuelveLibre = 'entrenar';
// Desde la sesión, como el "Agregar ejercicio" de Hevy: se eligen varios y se agregan juntos (o como superserie).
const elegidos = new Set();
/** Los ejercicios hechos hace poco, del más reciente al más antiguo (para la sección Recientes). */
const recientes = () => [...new Set([...E.sesiones].sort((a, b) => b.fecha.localeCompare(a.fecha)).flatMap(x => (x.series || []).map(y => y.ejercicio_id)))].filter(id => indice.porId.get(id)).slice(0, 8);
const EQUIPO = Object.fromEntries(C.secciones.flatMap(s => s.preguntas || []).find(p => p.equipamiento)?.equipamiento || []);
/** El nombre del equipo sin sus ejemplos: "Otras máquinas guiadas". */
const nombreEquipo = q => (EQUIPO[q] || mayuscula(q.replaceAll('_', ' '))).replace(/ \(.*\)$/, '');
const NOMBRE_TIPO = Object.fromEntries(TIPOS_CARGA);
export function vistaBanco(ir, entrada = {}) {
  const { desde = ultimoDesde, despues = despuesDe } = entrada;
  // Entrar desde un botón (Agregar ejercicio, Agregar ejercicio aquí, Mi plan, una rutina) dice dónde va lo agregado y
  // parte sin la búsqueda ni los filtros de la vez anterior. Volver de una ficha o cambiar un filtro conserva las dos cosas: antes, el
  // "aquí" de una vez anterior se quedaba y "Agregar ejercicio" metía el ejercicio en medio, no al final.
  if ('vuelve' in entrada) vuelveLibre = entrada.vuelve;
  if ('despues' in entrada) { maquina = null; texto = musculo = equipo = tipo = ''; pestana = desde === 'libre' ? 'recientes' : 'hoy'; reemplazo = entrada.reemplazar || null; if (reemplazo) elegidos.clear(); }
  despuesDe = despues;
  if (desde !== ultimoDesde) elegidos.clear();
  ultimoDesde = desde;
  // Sesión libre (app/sesion-libre-ui.js): se eligen igual que al agregar, y el botón de abajo empieza la sesión.
  const libre = desde === 'libre', previaLibre = libre ? sesionLibrePrevia() : null;
  const sesion = desde === 'hoy' || desde === 'rutina' || libre; // elegir varios: para la sesión, una rutina o la sesión libre
  document.body.classList.toggle('en-sesion', sesion); // encima de la sesión, sin pestañas
  const base = sesion && reemplazo ? indice.porId.get(reemplazo.id) : null;
  if (!base) reemplazo = null;
  const conPestanas = (desde === 'hoy' || libre) && !base;
  const vuelveA = libre ? vuelveLibre : desde;
  const opciones = (xs, nombres, valor) => xs.map(x => `<option value="${esc(x)}"${x === valor ? ' selected' : ''}>${esc(nombres[x] || mayuscula(x.replaceAll('_', ' ')))}</option>`).join('');
  const musculos = [...new Set(indice.ejercicios.flatMap(e => [...e.musculos_primarios, ...e.musculos_secundarios]))].sort();
  const equipos = [...new Set(indice.ejercicios.flatMap(e => e.equipamiento))].sort();
  const propios = E.ejerciciosPropios?.length || 0, conTecnica = indice.ejercicios.filter(e => !e.propio && !e.extra).length;
  // En la sesión van abajo: Cardio y Crear ya tienen su botón, y arriba quedan los ejercicios.
  const accesos = `<div class="banco-accesos">
      <button type="button" class="banco-acceso-fila" id="banco-cardio">${icono('pulso')}<span><strong>Cardio</strong><small>${CARDIOS.length} actividades con imágenes</small></span>${icono('flecha', 'icono banco-chevron')}</button>
      <button type="button" class="banco-acceso-fila" id="crear-propio">${icono('mas')}<span><strong>Crear tu ejercicio</strong><small>Si no está en el banco</small></span>${icono('flecha', 'icono banco-chevron')}</button>
    </div>`;
  // Al agregar a la sesión, la semana del plan se ve de entrada: descarga, partida, semana 3 o un día fuera de la semana
  // (Francisco, 15 de diciembre de 2026). Lo agregado ya sale ajustado a esa semana (nucleo/semana-del-plan.js).
  const semanaHoy = desde === 'hoy' && !base ? semanaAlAgregar(E.plan, hoy(), ctxNucleo().derivados) : null;
  // Como en la app de Apple: título, buscador, filtros en píldoras, accesos en una lista agrupada y el banco en filas
  // ordenadas por letra, cada una con su miniatura y un + para sumarla a hoy (con vista previa antes de cambiar).
  $('app').innerHTML = `<div id="vista-banco"${base ? ' class="reemplazando"' : conPestanas ? ' class="con-pestanas"' : ''}>
    ${base ? `<div class="banco-cab-sesion"><button type="button" class="enlace" id="banco-volver" data-vuelve-a="${desde}">Cancelar</button><h1>Reemplazar</h1><span class="enlace banco-cab-espacio" aria-hidden="true">Cancelar</span></div>
    <p class="banco-reemplazo-de">En vez de <strong>${esc(base.nombre)}</strong>. Arriba, lo que trabaja ${esc(nombresMusculos(base.musculos_primarios))}.</p>`
      : sesion ? `<div class="banco-cab-sesion"><button type="button" class="enlace" id="banco-volver" data-vuelve-a="${vuelveA}">Cancelar</button><h1>${libre ? 'Sesión libre' : 'Agregar ejercicio'}</h1><button type="button" class="enlace" id="banco-crear">Crear</button></div>${libre ? '<p class="banco-libre-nota suave">Elige con qué empiezas. Tu plan de los otros días no cambia.</p>' : ''}${semanaHoy ? `<p class="aviso ojo pequeno banco-semana" role="note">${esc(semanaHoy.texto)}</p>` : ''}`
      : `<button type="button" class="volver" id="banco-volver" data-vuelve-a="${esc(desde)}">${icono('flecha', 'icono flecha-atras')} ${desde === 'miplan' ? 'Mi plan' : 'Perfil'}</button>
    <h1>Banco de ejercicios</h1>
    <p class="banco-resumen suave">${conTecnica} con técnica${propios ? ` y ${propios} ${propios === 1 ? 'creado' : 'creados'} por ti` : ''}. Toca uno para ver cómo se hace; con + lo sumas a hoy, aunque hoy descanses.</p>`}
    <div class="banco-buscador" role="search">
      ${icono('buscar', 'icono banco-lupa')}
      <label for="banco-buscar" class="sr-only">Buscar por nombre en español o inglés, músculo o equipo</label>
      <input type="search" id="banco-buscar" placeholder="${sesion ? 'Buscar ejercicio' : 'Cualquier nombre, músculo o equipo'}" value="${esc(texto)}" autocomplete="off" enterkeyhint="search">
    </div>
    <div id="banco-por-foto"></div>
    ${conPestanas ? `<div class="segmentos banco-pestanas" role="tablist" aria-label="Qué ejercicios ver">${[...(libre ? [] : [['hoy', 'Para hoy']]), ['recientes', 'Recientes'], ['todos', 'Todos']].map(([v, t]) => `<button type="button" role="tab" data-pestana="${v}" aria-selected="${v === pestana}">${t}</button>`).join('')}</div>` : ''}
    ${sesion ? `<div class="banco-barra-musculos" id="banco-barra-musculos"><div class="banco-musculos" id="banco-musculos" role="group" aria-label="Músculo"></div><button type="button" class="banco-filtros-boton" id="banco-filtros-boton" aria-haspopup="dialog">Filtros</button></div>` : ''}
    ${sesion ? '' : `<div class="banco-tipos" id="banco-tipos" role="group" aria-label="Con qué se hace"></div>
    <div class="banco-filtros" role="group" aria-label="Filtros del banco">
      <button type="button" class="banco-filtro${equipo ? ' activo' : ''}" data-filtro="equipo" aria-haspopup="dialog">${esc(equipo ? nombreEquipo(equipo) : 'Todo el equipo')}</button>
      <button type="button" class="banco-filtro${musculo ? ' activo' : ''}" data-filtro="musculo" aria-haspopup="dialog">${esc(musculo ? mayuscula(NOMBRE_MUSCULO[musculo] || musculo) : 'Todos los músculos')}</button>
    </div>`}
    ${sesion ? '' : accesos}
    <div id="banco-cardio-hallado" hidden></div>
    <div id="banco-maquina-hallada" hidden></div>
    <div id="banco-recientes"></div>
    <section class="banco-recomendaciones" id="banco-recomendaciones" aria-label="Recomendaciones de ejercicios"></section>
    <p id="banco-otra-maquina" class="aviso ojo pequeno" role="status" hidden></p>
    <section id="banco-mismos" class="banco-mismos" aria-label="Ejercicios que trabajan los mismos músculos" hidden></section>
    <p id="banco-tapados" class="aviso ojo pequeno" role="status" hidden></p>
    ${sesion && !libre ? accesos : ''}
    ${sesion ? '' : `<div class="banco-filtros banco-casillas" role="group" aria-label="Qué mostrar">
      <label class="banco-filtro banco-filtro-casilla banco-filtro-fuera${soloFuera ? ' activo' : ''}"><input type="checkbox" id="banco-fuera"${soloFuera ? ' checked' : ''}> Solo los que no están hoy</label>
      <label class="banco-filtro banco-filtro-casilla${conAmpliado ? ' activo' : ''}"><input type="checkbox" id="banco-ampliado"${conAmpliado ? ' checked' : ''}> Incluir el banco ampliado (sin revisión)</label>
    </div>`}
    <h2 class="banco-titulo-lista" id="banco-titulo-todos">Todos los ejercicios</h2>
    <p id="banco-cantidad" class="banco-cantidad suave" role="status" aria-live="polite"></p>
    <div id="banco-lista" class="banco-indice"></div>
    ${sesion ? '<div class="banco-elegidos" id="banco-elegidos" hidden></div>' : ''}
  </div>`;
  const letra = e => e.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').charAt(0).toUpperCase();
  // La última vez de cada ejercicio (sello verde): se calcula una vez por dibujo, en pintar.
  let ultimas = new Map();
  let busquedaUsada = ''; // lo escrito o, si tenía un error de tipeo, lo que se buscó
  const fila = (e, ctx, extra = '') => {
    const motivo = motivoNoAgregar(e, ctx);
    const detalle = [e.musculos_primarios.map(m => mayuscula(NOMBRE_MUSCULO[m] || m)).slice(0, 2).join(', '), e.equipamiento.includes('kettlebells') ? EQUIPO.kettlebells : NOMBRE_TIPO[tipoDeCarga(e)] || e.equipamiento.map(nombreEquipo).slice(0, 2).join(', ') || 'Peso corporal'].filter(Boolean).join(' · ');
    // Al reemplazar, los que comparten un músculo principal lo dicen en color: "Mismo músculo: cuádriceps y glúteo".
    const comunes = base ? musculosEnComun(base, e) : [];
    const mismo = comunes.length ? `<small class="banco-mismo-musculo">Mismo músculo: ${esc(nombresMusculos(comunes))}</small>` : '';
    // Buscado por su nombre en inglés o por otro nombre (Francisco, 6 de diciembre de 2026: "pulldown machine"): se
    // muestra ese nombre, para que se vea por qué apareció.
    const otro = nombrePorElQueSalio(e, busquedaUsada);
    const otroHtml = otro ? `<small class="banco-otro-nombre">${otro === e.nombre_principal ? 'En Entreno' : enIngles(otro) ? 'En inglés' : 'También'}: ${esc(otro)}</small>`
      : e.nombre_principal ? `<small class="banco-ingles">En Entreno: ${esc(e.nombre_principal)}</small>` : nombreIngles(e) ? `<small class="banco-ingles" lang="en">${esc(nombreIngles(e))}</small>` : '';
    const mini = miniatura(e.id).replace('<img ', '<img loading="lazy" ');
    // En la sesión, la imagen chica es un botón aparte: muestra cómo se hace sin elegir ni perder lo elegido.
    const conVer = sesion && hayMovimiento(e.id);
    const textoFila = `${conVer ? '' : mini}<span class="banco-item-texto"><strong>${esc(e.nombre)}${e.propio ? ' <span class="chip">Tuyo</span>' : e.extra ? ' <span class="chip chip-sin-revision">Sin revisión</span>' : ''}</strong>${otroHtml}${mismo}${selloDatos(e.id, ultimas)}<small>${esc(detalle)}</small>${extra}${motivo ? `<small class="banco-motivo">${esc(motivo)}</small>` : ''}</span>`;
    // En la sesión, tocar la fila la elige (como Hevy) y la ficha queda en el botón de información.
    if (sesion) return `<li class="banco-item${elegidos.has(e.id) ? ' elegido' : ''}">
      ${conVer ? `<button type="button" class="banco-item-mini" data-banco-mover="${e.id}" aria-haspopup="dialog" aria-label="Ver cómo se hace ${esc(e.nombre)}">${mini}<span aria-hidden="true">${icono('ampliar')}</span></button>` : ''}
      <button type="button" class="banco-item-ficha" data-banco-elegir="${e.id}" aria-pressed="${elegidos.has(e.id)}"${motivo ? ' disabled' : ''} aria-label="${esc(motivo ? `${e.nombre}: ${motivo}` : `Elegir ${e.nombre}`)}">${textoFila}</button>
      <button type="button" class="banco-item-agregar banco-item-info" data-banco-ver="${e.id}" aria-label="Ver ficha de ${esc(e.nombre)}">${icono('info')}</button>
    </li>`;
    return `<li class="banco-item">
      <button type="button" class="banco-item-ficha" data-banco-ver="${e.id}" aria-label="Ver ficha de ${esc(e.nombre)}">${textoFila}</button>
      <button type="button" class="banco-item-agregar" data-banco-agregar="${e.id}" aria-label="${esc(motivo ? `No se puede agregar ${e.nombre}: ${motivo}` : `Agregar ${e.nombre} a hoy`)}"${motivo ? ' disabled' : ''}>${icono('mas')}</button>
    </li>`;
  };
  /** Los resultados en su orden: lo común, las máquinas específicas y el banco ampliado, cada grupo con su título. */
  const gruposHtml = (grupos, ctx) => grupos.filter(([, es]) => es.length).map(([titulo, es], i) => `<section class="banco-letra" aria-label="${esc(titulo || 'Resultados')}" style="contain-intrinsic-size:auto ${es.length * 72 + 34}px">${titulo && i ? `<h3 aria-hidden="true">${esc(titulo)}</h3>` : ''}<ul class="banco-grupo">${es.map(e => fila(e, ctx)).join('')}</ul></section>`).join('');
  const pintar = () => {
    // Un solo contexto por dibujo: armarlo en cada fila (unas 1.300 con el banco ampliado) tomaba unos 250 ms al abrir
    // el banco y en cada letra escrita (medido en el simulador el 25 de octubre).
    const ctx = previaLibre?.plan ? { ...ctxNucleo(), plan: previaLibre.plan } : ctxNucleo();
    const enHoy = new Set(ctx.plan?.dias.find(d => d.fecha === ctx.hoy)?.ejercicios.map(e => e.ejercicio_id) || []);
    // Al reemplazar, lo que ya está hoy nunca se ofrece (quedaría repetido).
    const motivos = new Map(), disponible = e => { if (!motivos.has(e.id)) motivos.set(e.id, motivoNoAgregar(e, ctx)); return !motivos.get(e.id); };
    const usos = usosDe(E.sesiones), favoritos = E.respuestas?.favoritos || [];
    ultimas = ultimasDelUsuario();
    // Con una máquina elegida se ve todo lo que se hace en ella, también lo que ya está hoy (dice que ya está).
    const visible = e => (!(soloFuera && !maquina || base) || !enHoy.has(e.id)) && (conAmpliado || !e.extra);
    const corregida = texto.trim() ? busquedaCorregida(indice, texto, { nombresMusculos: NOMBRE_MUSCULO, nombresEquipos: EQUIPO }) : null;
    busquedaUsada = corregida || texto;
    const porFiltros = buscarEjercicios(indice, { texto: busquedaUsada, musculo, equipo, nombresMusculos: NOMBRE_MUSCULO, nombresEquipos: EQUIPO }).filter(visible);
    let sinTipo = maquina ? porFiltros.filter(e => maquina.ejercicios.has(e.id)) : porFiltros;
    let xs = tipo ? sinTipo.filter(e => tipoDeCarga(e) === tipo) : sinTipo;
    // Con una máquina que no deja nada que elegir se muestran otros, y se dice (nucleo/maquinas-foto.js). Con algo
    // escrito no: ahí ya se avisa lo que tapa un filtro, con "Quitar filtros".
    const deMaquina = maquina && !texto.trim() && loDeMaquina({ suyos: maquina.ejercicios, fuera: base?.id, todos: indice.ejercicios.filter(visible),
      filtrados: tipo ? porFiltros.filter(e => tipoDeCarga(e) === tipo) : porFiltros });
    if (deMaquina) xs = deMaquina.lista;
    if (deMaquina?.motivo) sinTipo = deMaquina.lista;
    $('banco-otra-maquina').hidden = !deMaquina?.motivo || !xs.length;
    if (!$('banco-otra-maquina').hidden) $('banco-otra-maquina').textContent = deMaquina.motivo === 'filtros'
      ? `En ${maquina.nombre} no hay nada con esos filtros. Estos son los suyos, aunque sean de otro músculo o tipo.`
      : `En ${maquina.nombre} no queda otro ejercicio para elegir. Estos son de otra máquina.`;
    // Solo los tipos que tienen algo con lo escrito: "dominadas" deja Peso corporal, Con ayuda y Con lastre.
    const revisados = sinTipo.filter(e => !e.extra), hay = new Set((revisados.length ? revisados : sinTipo).map(tipoDeCarga));
    if ($('banco-tipos')) $('banco-tipos').innerHTML = TIPOS_CARGA.filter(([t]) => hay.has(t) || t === tipo).map(([t, n]) => `<button type="button" class="banco-tipo" data-tipo="${t}" aria-pressed="${t === tipo}">${n}</button>`).join('');
    const grupos = lista => { const g = agruparBanco(lista, { texto: busquedaUsada, nombresMusculos: NOMBRE_MUSCULO, usos, favoritos, disponible }); return [['', g.principales], ['Máquinas específicas', g.especificas], ['Más ejercicios, sin revisión', g.ampliado]]; };
    // Mientras escribes, los resultados van justo bajo el buscador, como Hevy: sin los accesos ni las recomendaciones,
    // que los dejaban unos 900 px más abajo, detrás del teclado.
    // Con un filtro, igual: directo a la lista.
    const buscando = Boolean(texto.trim()), filtrando = Boolean(buscando || musculo || equipo || tipo || maquina);
    pintarPorFoto();
    const halladoCardio = buscando && !base && desde !== 'rutina' ? buscarCardio(texto) : [];
    pintarCardioHallado(halladoCardio);
    // Escribir el nombre de una máquina la muestra con su foto, en una fila que se desliza: al tocarla, sus ejercicios.
    const halladas = buscando && !base && !maquina && datosMaquinas ? maquinasEscritas(datosMaquinas, texto) : [];
    pintarMaquinaHallada(halladas);
    $('vista-banco').classList.toggle('buscando', buscando);
    $('vista-banco').classList.toggle('filtrando', filtrando);
    if (!filtrando && !base && !sesion) pintarRecomendaciones(xs, ir, despuesDe);
    if (sesion) pintarBarraSesion(sinTipo, ctx, xs, buscando);
    // Reemplazar: arriba "Trabajan lo mismo" (las alternativas de siempre, después el mismo patrón y más músculos en
    // común); sin buscar, los 12 primeros y abajo todo el banco por letra. Buscando, todos los que calzan arriba y el
    // resto debajo, en "Otros ejercicios". Solo se ofrecen los que se miden igual (nucleo/reemplazar.js).
    const mostrados = new Set(xs);
    if (base) {
      const sugeridos = [...xs.filter(e => esNombreCompleto(e, busquedaUsada)).map(e => e.id), ...(aplicarOpcion({ tipo: 'elegir_alternativa', fecha: reemplazo.fecha, ejercicio: base.id }, ctx).opciones || []).map(o => o.accion?.a).filter(Boolean)];
      const { mismos, otros, distintos } = paraReemplazar(base, xs, { sugeridos, disponible, mio: e => usos.has(e.id) || favoritos.includes(e.id) });
      const arriba = filtrando ? mismos : mismos.slice(0, 12);
      // Los que se miden distinto van al final, con lo que pasa al elegirlos (Francisco, 15 de diciembre de 2026: buscar
      // "plancha" para cambiar el crunch no mostraba nada).
      const UNIDAD = { seg: 'segundos', reps: 'repeticiones', m: 'metros' };
      const porMedida = [...new Set(distintos.map(x => x.medida))].map(m => [m, distintos.filter(x => x.medida === m).map(x => x.ejercicio)]);
      const distintosHtml = (filtrando ? porMedida : porMedida.map(([m, es]) => [m, es.slice(0, 6)])).map(([m, es]) => `<h2 class="banco-mismos-titulo">Se miden en ${UNIDAD[m] || m}</h2><p class="pequeno suave">Si eliges uno, ajusto las series a ${UNIDAD[m] || m}.</p><ul class="banco-grupo">${es.map(e => fila(e, ctx)).join('')}</ul>`).join('');
      $('banco-mismos').hidden = !arriba.length && !distintos.length;
      $('banco-mismos').innerHTML = `${arriba.length ? `<h2 class="banco-mismos-titulo">Trabajan lo mismo</h2><ul class="banco-grupo">${arriba.map(x => fila(x.ejercicio, ctx)).join('')}</ul>` : ''}${distintosHtml}`;
      $('banco-titulo-todos').textContent = filtrando ? 'Otros ejercicios' : 'Todos los ejercicios';
      xs = filtrando ? otros : [...mismos.map(x => x.ejercicio), ...otros].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      $('banco-titulo-todos').hidden = !xs.length;
    }
    // Recientes, como Hevy: lo último que hiciste, arriba de la lista completa (sin buscar ni filtrar).
    // Después, lo más común de cada movimiento, antes de la lista por letra.
    // Lo buscado que queda tapado por un filtro o por estar hoy: se dice, con un botón para verlo (15 de diciembre de 2026).
    const tapados = buscando ? buscarEjercicios(indice, { texto, nombresMusculos: NOMBRE_MUSCULO, nombresEquipos: EQUIPO })
        .filter(e => !mostrados.has(e) && !(base && e.id === base.id) && (conAmpliado || !e.extra) && !(base && medidaDe(e) !== medidaDe(base) && ['cardio', 'movilidad'].includes(medidaDe(e)))) : [];
    const porHoy = tapados.filter(e => enHoy.has(e.id)), porFiltro = tapados.filter(e => !enHoy.has(e.id));
    $('banco-tapados').hidden = !porFiltro.length && !(porHoy.length && !base);
    $('banco-tapados').innerHTML = [
      porFiltro.length ? `${esc(porFiltro.slice(0, 3).map(e => e.nombre).join(', '))}${porFiltro.length > 3 ? ` y ${porFiltro.length - 3} más` : ''} no ${porFiltro.length === 1 ? 'aparece' : 'aparecen'} por un filtro. <button type="button" class="enlace" data-banco-sin-filtros>Quitar filtros</button>` : '',
      porHoy.length && !base ? `${esc(porHoy.map(e => e.nombre).join(', '))} ya ${porHoy.length === 1 ? 'está' : 'están'} hoy. <button type="button" class="enlace" data-banco-ver-hoy>Mostrar igual</button>` : '',
    ].filter(Boolean).join(' ');
    const enPestana = conPestanas && !buscando ? pestana : null;
    const rec = !filtrando || enPestana === 'recientes' ? recientes().filter(id => xs.some(e => e.id === id)).map(id => indice.porId.get(id)) : [];
    const comunes = (filtrando && enPestana !== 'recientes') || base ? [] : comunesDelBanco(xs, { disponible }).filter(e => !rec.includes(e));
    $('banco-recientes').hidden = Boolean(enPestana && enPestana !== 'recientes');
    $('banco-recientes').innerHTML = [['Recientes', rec], ['Comunes', comunes]].filter(([, es]) => es.length).map(([titulo, es]) => `<h2 class="banco-titulo-lista">${titulo}</h2><ul class="banco-grupo banco-lista-recientes">${es.map(e => fila(e, ctx)).join('')}</ul>`).join('');
    pintarElegidos();
    // Con pestañas, la lista completa solo va en Todos (o al buscar).
    const sinLista = Boolean(enPestana && enPestana !== 'todos');
    for (const id of ['banco-lista', 'banco-titulo-todos', 'banco-cantidad', 'banco-tapados']) if (sinLista) $(id).hidden = true;
    if (!sinLista) { $('banco-lista').hidden = false; $('banco-cantidad').hidden = false; if (!base) $('banco-titulo-todos').hidden = false; }
    const otraCosa = halladoCardio.length || halladas.length;
    $('banco-cantidad').textContent = !xs.length && otraCosa ? '' : `${corregida && xs.length ? `Nada con “${texto.trim()}”. Lo más parecido: ` : ''}${xs.length} ${xs.length === 1 ? 'ejercicio' : 'ejercicios'}`;
    document.querySelectorAll('#vista-banco .banco-filtro-casilla').forEach(l => l.classList.toggle('activo', Boolean(l.querySelector('input:checked'))));
    if (!xs.length) { $('banco-lista').innerHTML = base && !$('banco-mismos').hidden ? '' : otraCosa ? '' : `<p class="banco-vacio">No encontré ejercicios con esos filtros. Prueba otra palabra o ${musculo ? 'elige Todos' : 'quita los filtros'}.</p>`; return; }
    // Con algo escrito o un filtro, lo común primero; sin nada, todo el banco por letra.
    if (filtrando) { $('banco-lista').innerHTML = gruposHtml(grupos(xs), ctx); return; }
    const letras = new Map();
    for (const e of xs) { const l = letra(e); if (!letras.has(l)) letras.set(l, []); letras.get(l).push(e); }
    // En cada letra, primero los revisados; después los del banco ampliado (sin revisión).
    for (const es of letras.values()) es.sort((a, b) => Number(Boolean(a.extra)) - Number(Boolean(b.extra)));
    // Cada letra lleva su alto aproximado: fuera de la pantalla no se diagrama (content-visibility en banco.css).
    $('banco-lista').innerHTML = [...letras].map(([l, es]) => `<section class="banco-letra" aria-label="${esc(l)}" style="contain-intrinsic-size:auto ${es.length * 72 + 34}px"><h3 aria-hidden="true">${esc(l)}</h3><ul class="banco-grupo">${es.map(e => fila(e, ctx)).join('')}</ul></section>`).join('');
  };
  // Agregar a la sesión: la fila de músculos con Filtros, y en Para hoy los recomendados como filas que se eligen igual
  // que las demás, con el porqué en verde (alternativas 24 y 26).
  let musculosConAlgo = null, claveMusculos = '';
  function pintarBarraSesion(sinTipo, ctx, xs, buscando) {
    const barra = $('banco-barra-musculos');
    const enHoy = conPestanas && !buscando && pestana === 'hoy';
    barra.hidden = conPestanas && !buscando && pestana !== 'todos';
    if (!barra.hidden) {
      const clave = `${texto}|${equipo}|${tipo}`;
      if (clave !== claveMusculos) { claveMusculos = clave; musculosConAlgo = musculos.filter(m => m === musculo || contar(m, equipo) > 0); }
      $('banco-musculos').innerHTML = [['', 'Todos'], ...musculosConAlgo.map(m => [m, mayuscula(NOMBRE_MUSCULO[m] || m)])]
        .map(([m, n]) => `<button type="button" class="banco-tipo" data-musculo="${esc(m)}" aria-pressed="${m === musculo}">${esc(n)}</button>`).join('');
      const n = [equipo, tipo, !conAmpliado, !soloFuera && !base].filter(Boolean).length;
      $('banco-filtros-boton').textContent = n ? `Filtros (${n})` : 'Filtros';
      $('banco-filtros-boton').classList.toggle('activo', n > 0);
    }
    const caja = $('banco-recomendaciones');
    caja.hidden = !enHoy;
    if (!enHoy) { caja.innerHTML = ''; return; }
    const recs = recomendarEjercicios({ ...ctx, sesiones: E.sesiones, registro: E.registro }, { candidatos: xs });
    caja.innerHTML = recs.length
      ? `<ul class="banco-grupo">${recs.map(({ ejercicio: e, razones, minutos }) => fila(e, ctx, `<small class="banco-razon">${esc(textoRazones(razones.slice(0, 1)))} La sesión quedaría en unos ${minutos} min.</small>`)).join('')}</ul>`
      : '<p class="banco-vacio">Hoy no hay recomendados que quepan en tu sesión. Mira Recientes o Todos.</p>';
  }
  // La barra de abajo con lo elegido: "Agregar N ejercicios" y, con dos o más, "Como superserie".
  /** El acceso a las máquinas por foto; con una elegida, cuál es y cómo quitarla. */
  function pintarPorFoto() {
    $('banco-por-foto').innerHTML = maquina
      ? `<button type="button" class="banco-por-foto" data-quitar-maquina aria-label="${esc(`Ver todos los ejercicios, no solo los de ${maquina.nombre}`)}">${fotoMaquina(maquina, 44)}<span>${esc(maquina.nombre)}</span><span class="banco-por-foto-quitar">Ver todos</span></button>`
      : `<button type="button" class="banco-por-foto" data-ver-maquinas aria-haspopup="dialog"><span class="banco-por-foto-icono">${icono('camara')}</span><span>Buscar por la foto de la máquina</span>${icono('flecha', 'icono banco-chevron')}</button>`;
  }
  /** Solo los ejercicios de la máquina elegida, desde la grilla de fotos o desde el buscador. */
  const usarMaquina = m => {
    maquina = m; texto = musculo = equipo = tipo = ''; if (conPestanas) pestana = 'todos';
    vistaBanco(ir, { desde }); scrollTo(0, 0);
  };
  $('banco-por-foto').onclick = ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.quitarMaquina !== undefined) { maquina = null; return pintar(); }
    elegirMaquina({ volver: b, alElegir: usarMaquina });
  };
  let halladasAhora = [];
  function pintarMaquinaHallada(ms) {
    halladasAhora = ms;
    const caja = $('banco-maquina-hallada');
    caja.hidden = !ms.length;
    caja.innerHTML = ms.map(m => `<button type="button" class="banco-por-foto" data-maquina-hallada="${esc(m.id)}">${fotoMaquina(m, 44)}<span>${esc(m.nombre)}<small>Ver sus ejercicios</small></span></button>`).join('');
    caja.scrollLeft = 0;
  }
  $('banco-maquina-hallada').onclick = ev => {
    const b = ev.target.closest('[data-maquina-hallada]');
    if (b) usarMaquina(halladasAhora.find(m => m.id === b.dataset.maquinaHallada));
  };
  asegurarMaquinas().then(d => { datosMaquinas = d; if (texto.trim() && $('vista-banco')?.isConnected) pintar(); }).catch(() => {});
  function pintarElegidos() {
    const barra = $('banco-elegidos');
    if (!barra) return;
    barra.hidden = !elegidos.size;
    barra.classList.toggle('reemplazo', Boolean(base));
    if (base) { barra.innerHTML = elegidos.size ? barraReemplazo([...elegidos][0]) : ''; return; }
    barra.innerHTML = elegidos.size ? `${elegidos.size > 1 && desde === 'hoy' ? '<button type="button" class="boton" data-agregar-elegidos="superserie">Como superserie</button>' : ''}<button type="button" class="boton primario" data-agregar-elegidos="juntos">${libre ? 'Empezar con' : 'Agregar'} ${elegidos.size === 1 ? '1 ejercicio' : `${elegidos.size} ejercicios`}</button>` : '';
  }
  // Reemplazar: cómo quedaría (las mismas series y repeticiones, el peso de tu historial y las series ya hechas, que se
  // guardan) y el alcance en los dos botones. Tocar uno es la confirmación (AGENTS.md, regla 10).
  function barraReemplazo(id) {
    const accion = { tipo: 'reemplazar_hoy', fecha: reemplazo.fecha, de: base.id, a: id, alcance: 'hoy' };
    const r = calcularCambio(accion, ctxNucleo());
    const hechas = (E.registro[reemplazo.fecha]?.[base.id] || []).filter(x => x?.hecho).length;
    const guardadas = hechas ? ` ${hechas === 1 ? 'La serie que ya hiciste se guarda' : `Las ${hechas} series que ya hiciste se guardan`}.` : '';
    const siguen = E.plan?.dias.some(d => d.fecha > reemplazo.fecha && d.ejercicios.some(e => e.ejercicio_id === base.id));
    // "Desde hoy, siempre" va primero: es lo que se pide casi siempre al cambiar un ejercicio, y queda también para los
    // planes nuevos (nucleo/reemplazos-fijos.js). "Solo hoy" es para la máquina ocupada (Francisco, 4 de diciembre de
    // 2026: "le pido que lo cambie para todos los días y me vuelve a dar el mismo de antes").
    const veces = siguen ? E.plan.dias.filter(d => d.fecha > reemplazo.fecha && d.ejercicios.some(e => e.ejercicio_id === base.id)).length : 0;
    // Se puede igual (regla 12), pero se dice: por la foto se eligió una máquina de hombro en vez de una de pecho sin notarlo.
    const nuevo = indice.porId.get(id), otroMusculo = !r.error && nuevo?.musculos_primarios?.length && base.musculos_primarios.length && !musculosEnComun(base, nuevo).length
      ? ` Trabaja ${nombresMusculos(nuevo.musculos_primarios)}, no ${nombresMusculos(base.musculos_primarios)}.` : '';
    return `<p class="banco-reemplazo-nota">${esc(r.error || r.propone)}${esc(otroMusculo)}${esc(guardadas)}</p>
      ${r.error ? '' : `${siguen ? `<button type="button" class="boton primario" data-reemplazar="adelante">Desde hoy, siempre<small>Hoy, ${veces === 1 ? 'la próxima sesión' : `las ${veces} sesiones que vienen`} y tus planes nuevos</small></button>` : ''}<button type="button" class="boton${siguen ? '' : ' primario'}" data-reemplazar="hoy">Solo hoy</button>`}`;
  }
  $('banco-elegidos')?.addEventListener('click', async ev => {
    const cambio = ev.target.closest('[data-reemplazar]');
    if (cambio && base) {
      const a = [...elegidos][0];
      cambio.disabled = true;
      const r = aplicarOpcion({ tipo: 'confirmar', accion: { tipo: 'reemplazar_hoy', fecha: reemplazo.fecha, de: base.id, a, alcance: cambio.dataset.reemplazar } }, ctxNucleo());
      if (!r.plan) { avisar(r.texto); cambio.disabled = false; return; }
      const aviso = await cambiarPlan(r.plan, r.texto, nube);
      if (E.plan === r.plan) recordarReemplazo(r.reemplazoFijo, nube);
      if (aviso) avisar(aviso);
      elegidos.clear(); reemplazo = null;
      ir('hoy', { sesion: true, ej: a, cambiado: base.nombre });
      return;
    }
    const b = ev.target.closest('[data-agregar-elegidos]');
    if (!b) return;
    b.disabled = true;
    const ids = [...elegidos];
    if (desde === 'rutina') { agregarARutina(ids); elegidos.clear(); ir('rutina'); return; }
    if (libre) { if (await empezarSesionLibre(ids)) elegidos.clear(); else b.disabled = false; return; }
    const agregados = await agregarVarios(ids, { superserie: b.dataset.agregarElegidos === 'superserie', despues: despuesDe });
    if (!agregados?.length) { b.disabled = false; return; }
    elegidos.clear();
    ir('hoy', { sesion: true, ej: agregados[0] });
  });
  $('banco-crear')?.addEventListener('click', ev => abrirCrear(ev.currentTarget));
  $('vista-banco').addEventListener('click', ev => {
    if (ev.target.closest('[data-banco-sin-filtros]')) { musculo = equipo = tipo = ''; maquina = null; conAmpliado = true; vistaBanco(ir, { desde }); }
    else if (ev.target.closest('[data-banco-ver-hoy]')) { soloFuera = false; pintar(); }
  });
  $('vista-banco').addEventListener('click', ev => {
    const b = ev.target.closest('[data-banco-mover]');
    if (b) verMovimiento(b.dataset.bancoMover, { volver: b });
  });
  $('vista-banco').addEventListener('click', ev => {
    const b = ev.target.closest('[data-banco-elegir]');
    if (!b || b.disabled) return;
    const id = b.dataset.bancoElegir;
    // Al reemplazar se elige uno solo: tocar otro cambia la elección.
    const marcar = sel => document.querySelectorAll(sel).forEach(x => { const si = elegidos.has(x.dataset.bancoElegir); x.setAttribute('aria-pressed', String(si)); x.closest('.banco-item')?.classList.toggle('elegido', si); });
    if (base) { const ya = elegidos.has(id); elegidos.clear(); if (!ya) elegidos.add(id); marcar('#vista-banco .banco-item.elegido [data-banco-elegir]'); }
    else elegidos.has(id) ? elegidos.delete(id) : elegidos.add(id);
    marcar(`#vista-banco [data-banco-elegir="${CSS.escape(id)}"]`);
    pintarElegidos();
  });
  $('vista-banco').addEventListener('click', ev => {
    const ver = ev.target.closest(':is(#banco-recientes, #banco-mismos, #banco-recomendaciones) [data-banco-ver]');
    if (ver) return ir('ejercicio', { id: ver.dataset.bancoVer, desde: 'banco' });
    const agregar = ev.target.closest('#banco-recientes [data-banco-agregar]');
    if (agregar && !agregar.disabled) proponerEdicion({ tipo: 'agregar', ejercicio: agregar.dataset.bancoAgregar }, { volver: agregar, alCambiar: () => ir('hoy', { sesion: true }) });
  });
  $('banco-volver').onclick = () => { elegidos.clear(); reemplazo = null; ir(vuelveA, desde === 'hoy' ? { sesion: true } : undefined); };
  // Crear ejercicio, como la pantalla de Hevy: nombre y filas para el equipo, el músculo principal, otros músculos y el
  // tipo; cada fila abre su lista. Lo elegido se conserva mientras se va y vuelve de cada lista.
  const borrador = { nombre: '', equipo: [], principal: '', otros: [], clase: 'peso', parecidos: [], propuestoPara: null };
  const nombreEq = q => EQUIPO[q] || mayuscula(q.replaceAll('_', ' ')), nombreMu = m => mayuscula(NOMBRE_MUSCULO[m] || m.replaceAll('_', ' '));
  // Crear ejercicio (alternativas 30, 31 y 32, 18 de diciembre de 2026): primero el nombre; después todo a la vista en una
  // sola hoja (músculo principal, otros, equipo y tipo), ya propuesto según los ejercicios del banco que más se le parecen
  // (nucleo/propios.js, proponerPropio). Antes eran cinco filas, cada una con su propia hoja encima (lineamientos L1 y L4).
  function abrirCrear(volver) {
    const paso1 = () => ({
      titulo: 'Crear ejercicio', volver,
      contenido: `<div class="crear-ejercicio">
        <label for="crear-nombre" class="crear-etiqueta">¿Cómo se llama?</label>
        <input type="text" id="crear-nombre" class="crear-nombre" maxlength="60" placeholder="Por ejemplo, remo en máquina Hammer" value="${esc(borrador.nombre)}" autocomplete="off" enterkeyhint="next">
        <p class="crear-error" id="crear-error" role="alert"></p>
        <p class="pequeno suave">Con el nombre te propongo los músculos y el equipo. Después cambias lo que quieras.</p>
      </div>`,
      opciones: [{ valor: 'seguir', icono: icono('flecha'), clase: 'confirmar', nombre: 'Siguiente' }],
      sigue: () => true,
      alElegir: seguir,
      alPintar: hoja => {
        const campo = hoja.querySelector('#crear-nombre');
        campo.oninput = ev => { borrador.nombre = ev.target.value; hoja.querySelector('#crear-error').textContent = ''; };
        campo.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); seguir(); } };
        requestAnimationFrame(() => campo.focus());
      },
    });
    function seguir() {
      // Lo mismo que revisa crearPropio (largo y que no exista ya), dicho aquí, antes de elegir músculos.
      const prueba = crearPropio({ nombre: borrador.nombre, musculos: ['_'] }, indice);
      if (prueba.error) { const el = document.querySelector('#hoja #crear-error'); if (el) el.textContent = prueba.error; return; }
      if (borrador.propuestoPara !== borrador.nombre) {
        const p = proponerPropio(borrador.nombre, indice);
        Object.assign(borrador, p ? { principal: p.principal, otros: p.otros, equipo: p.equipo, clase: p.clase, parecidos: p.parecidos } : { parecidos: [] }, { propuestoPara: borrador.nombre });
      }
      pasoHoja(paso2());
    }
    const chips = (grupo, items, elegido, varios) => `<div class="banco-tipos crear-chips" role="${varios ? 'group' : 'radiogroup'}" data-grupo="${grupo}">${items.map(([v, n]) => {
      const si = varios ? elegido.includes(v) : v === elegido;
      return `<button type="button" class="banco-tipo" data-valor="${esc(v)}" ${varios ? `aria-pressed="${si}"` : `role="radio" aria-checked="${si}" aria-pressed="${si}"`}>${esc(n)}</button>`;
    }).join('')}</div>`;
    const paso2 = () => ({
      titulo: borrador.nombre.trim(), volver,
      atras: () => pasoHoja(paso1()),
      contenido: `<div class="crear-ejercicio crear-formulario">
        <p class="crear-propuesta suave">${borrador.parecidos?.length ? `Lo propuse según ${esc(borrador.parecidos.slice(0, 2).join(' y '))}. Cambia lo que no calce.` : 'No encontré parecidos en el banco: elige tú.'}</p>
        <h4>Músculo principal</h4>${chips('principal', musculos.map(m => [m, nombreMu(m)]), borrador.principal)}
        <h4>Otros músculos <small>hasta 2, si quieres</small></h4>${chips('otros', musculos.filter(m => m !== borrador.principal).map(m => [m, nombreMu(m)]), borrador.otros, true)}
        <h4>Equipo <small>sin marcar es sin equipo</small></h4>${chips('equipo', equipos.map(q => [q, nombreEq(q)]), borrador.equipo, true)}
        <h4>Tipo</h4>${chips('clase', Object.entries(TIPOS_PROPIO).map(([k, t]) => [k, t.nombre]), borrador.clase)}
        <p class="crear-error" id="crear-error" role="alert"></p>
        <p class="pequeno suave">Queda en este teléfono, en tu respaldo y, si entraste, en tu cuenta. Sin imagen ni técnica: es tuyo.</p>
      </div>`,
      opciones: [{ valor: 'crear', icono: icono('visto'), clase: 'confirmar', nombre: 'Crear ejercicio' }],
      sigue: () => true,
      alElegir: crear,
      alPintar: conectar,
    });
    // Tocar una pastilla cambia el borrador y su marca, sin volver a dibujar la hoja (no salta ni pierde el lugar).
    const conectar = hoja => hoja.querySelectorAll('[data-grupo] [data-valor]').forEach(b => b.onclick = () => {
        const grupo = b.parentElement.dataset.grupo, v = b.dataset.valor;
        if (grupo === 'principal') {
          // El principal no se ofrece también en Otros músculos.
          borrador.principal = v; borrador.otros = borrador.otros.filter(x => x !== v);
          b.parentElement.querySelectorAll('[data-valor]').forEach(x => { const si = x === b; x.setAttribute('aria-checked', String(si)); x.setAttribute('aria-pressed', String(si)); });
          hoja.querySelector('[data-grupo="otros"]').outerHTML = chips('otros', musculos.filter(m => m !== v).map(m => [m, nombreMu(m)]), borrador.otros, true);
          conectar(hoja);
          return;
        }
        if (grupo === 'clase') borrador.clase = v;
        else {
          const lista = borrador[grupo];
          if (lista.includes(v)) borrador[grupo] = lista.filter(x => x !== v);
          else if (grupo === 'otros' && lista.length >= 2) { hoja.querySelector('#crear-error').textContent = 'Elige hasta 2 músculos más. Quita uno para cambiarlo.'; return; }
          else borrador[grupo] = [...lista, v];
        }
        b.parentElement.querySelectorAll('[data-valor]').forEach(x => {
          const si = grupo === 'clase' ? x.dataset.valor === borrador.clase : borrador[grupo].includes(x.dataset.valor);
          x.setAttribute('aria-pressed', String(si)); if (grupo === 'clase') x.setAttribute('aria-checked', String(si));
        });
        hoja.querySelector('#crear-error').textContent = '';
      });
    function crear() {
      const error = t => { const el = document.querySelector('#hoja #crear-error'); if (el) el.textContent = t; };
      if (!borrador.principal) return error('Elige el músculo principal: así cuenta en tu semana y en Progreso.');
      const r = crearPropio({ nombre: borrador.nombre, clase: borrador.clase, musculos: [borrador.principal, ...borrador.otros.filter(m => m !== borrador.principal)].slice(0, 3), equipamiento: borrador.equipo }, indice);
      if (r.error) return error(r.error);
      cerrarHoja();
      (E.ejerciciosPropios ||= []).push(r.ejercicio);
      texto = r.ejercicio.nombre; musculo = equipo = tipo = '';
      Object.assign(borrador, { nombre: '', equipo: [], principal: '', otros: [], clase: 'peso', parecidos: [], propuestoPara: null });
      datoCambiado('ejercicios_propios');
      // En la sesión queda elegido de una vez: solo falta tocar Agregar (o Empezar, en la sesión libre).
      if (sesion && !base) elegidos.add(r.ejercicio.id);
      vistaBanco(ir, { desde });
      avisar(`Creaste "${r.ejercicio.nombre}".${sesion && !base ? ' Ya quedó elegido.' : ' Agrégalo a hoy desde la lista.'}`);
    }
    abrirHoja(paso1());
  }
  // Buscar "baile" o "escaladora" en el banco decía que no hay ejercicios: el cardio vive en su propia lista.
  function pintarCardioHallado(cs) {
    const caja = $('banco-cardio-hallado');
    caja.hidden = !cs.length;
    caja.innerHTML = !cs.length ? '' : libre ? `<p class="aviso pequeno">${esc(cs.map(c => c.nombre).join(', '))} ${cs.length === 1 ? 'es' : 'son'} cardio: empieza la sesión y ${cs.length === 1 ? 'agrégalo' : 'agrégalos'} abajo, en Cardio.</p>`
      : cs.map(c => `<button type="button" class="banco-acceso-fila" data-cardio-hallado="${esc(c.id)}">${hayImagen(c.imagen) ? `<img src="${esc(c.imagen)}" alt="" width="40" height="40">` : icono('pulso')}<span><strong>${esc(c.nombre)}</strong><small>Agregar como cardio</small></span>${icono('flecha', 'icono banco-chevron')}</button>`).join('');
  }
  $('banco-cardio-hallado').onclick = ev => {
    const b = ev.target.closest('[data-cardio-hallado]');
    if (b) elegirCardio({ volver: b, id: b.dataset.cardioHallado, alCambiar: () => ir('hoy') });
  };
  $('crear-propio')?.addEventListener('click', ev => abrirCrear(ev.currentTarget));
  if ($('banco-cardio')) $('banco-cardio').onclick = () => elegirCardio({ volver: $('banco-cardio'), alCambiar: () => ir('hoy') });
  $('banco-buscar').oninput = ev => { texto = ev.target.value; pintar(); };
  if ($('banco-tipos')) $('banco-tipos').onclick = ev => {
    const b = ev.target.closest('[data-tipo]');
    if (!b) return;
    tipo = tipo === b.dataset.tipo ? '' : b.dataset.tipo;
    pintar();
    $('banco-tipos').querySelector(`[data-tipo="${b.dataset.tipo}"]`)?.focus({ preventScroll: true });
  };
  if ($('banco-fuera')) $('banco-fuera').onchange = ev => { soloFuera = ev.target.checked; pintar(); };
  if ($('banco-ampliado')) $('banco-ampliado').onchange = ev => { conAmpliado = ev.target.checked; pintar(); };
  document.querySelectorAll('[data-pestana]').forEach(b => b.onclick = () => {
    pestana = b.dataset.pestana;
    document.querySelectorAll('[data-pestana]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    pintar();
  });
  if ($('banco-musculos')) $('banco-musculos').onclick = ev => {
    const b = ev.target.closest('[data-musculo]');
    if (!b) return;
    musculo = b.dataset.musculo;
    pintar();
    $('banco-musculos').querySelector(`[data-musculo="${CSS.escape(musculo)}"]`)?.focus({ preventScroll: true });
  };
  // Filtros: equipo, con qué se carga y qué mostrar, todo en una sola hoja con "Mostrar N" (lineamiento L1).
  if ($('banco-filtros-boton')) $('banco-filtros-boton').onclick = ev => {
    const desdeBoton = ev.currentTarget;
    let eq = equipo, ti = tipo, fuera = soloFuera, ampliado = conAmpliado;
    const c = previaLibre?.plan ? { ...ctxNucleo(), plan: previaLibre.plan } : ctxNucleo(), yaHoy = new Set(c.plan?.dias.find(d => d.fecha === c.hoy)?.ejercicios.map(e => e.ejercicio_id) || []);
    // Con una máquina elegida cuenta los de la máquina, como la lista: antes prometía 104 y salían 11.
    const cuenta = () => {
      const visible = e => (ampliado || !e.extra) && (!(fuera && !maquina || base) || !yaHoy.has(e.id));
      const xs = buscarEjercicios(indice, { texto, musculo, equipo: eq, nombresMusculos: NOMBRE_MUSCULO, nombresEquipos: EQUIPO })
        .filter(e => visible(e) && (!ti || tipoDeCarga(e) === ti));
      if (!maquina) return xs.length;
      if (texto.trim()) return xs.filter(e => maquina.ejercicios.has(e.id)).length;
      return loDeMaquina({ suyos: maquina.ejercicios, fuera: base?.id, todos: indice.ejercicios.filter(visible), filtrados: xs }).lista.length;
    };
    const pastillas = (que, items, actual) => `<div class="banco-tipos" role="radiogroup" data-grupo="${que}">${items.map(([v, n]) => `<button type="button" role="radio" class="banco-tipo" data-valor="${esc(v)}" aria-checked="${v === actual}" aria-pressed="${v === actual}">${esc(n)}</button>`).join('')}</div>`;
    const equiposCon = equipos.filter(q => contar(musculo, q) > 0);
    abrirHoja({ titulo: 'Filtros', volver: desdeBoton, opciones: [], alElegir: () => {},
      contenido: `<div class="banco-hoja-filtros">
        <h4>Equipo</h4>${pastillas('equipo', [['', 'Todo'], ...equiposCon.map(q => [q, nombreEquipo(q)])], eq)}
        <h4>Con qué se carga</h4>${pastillas('tipo', [['', 'Todo'], ...TIPOS_CARGA], ti)}
        ${base ? '' : `<label class="ajuste-sesion"><span class="ajuste-cab"><strong>Mostrar también los que ya están hoy</strong><input type="checkbox" class="interruptor" id="filtro-hoy"${fuera ? '' : ' checked'}></span></label>`}
        <label class="ajuste-sesion"><span class="ajuste-cab"><strong>Incluir el banco ampliado</strong><input type="checkbox" class="interruptor" id="filtro-ampliado"${ampliado ? ' checked' : ''}></span><small class="suave">Más ejercicios, sin revisión de técnica.</small></label>
      </div>
      <div class="filtro-pie"><button type="button" class="boton" data-filtro-limpiar>Limpiar</button><button type="button" class="boton primario" data-filtro-mostrar>Mostrar ${cuenta()}</button></div>` });
    const hoja = $('hoja'), mostrar = hoja.querySelector('[data-filtro-mostrar]');
    const contarDeNuevo = () => { mostrar.textContent = `Mostrar ${cuenta()}`; };
    hoja.querySelectorAll('[data-grupo] [data-valor]').forEach(o => o.onclick = () => {
      const grupo = o.parentElement.dataset.grupo, v = o.dataset.valor;
      if (grupo === 'equipo') eq = v; else ti = v;
      o.parentElement.querySelectorAll('[data-valor]').forEach(x => { x.setAttribute('aria-checked', String(x === o)); x.setAttribute('aria-pressed', String(x === o)); });
      contarDeNuevo();
    });
    hoja.querySelector('#filtro-hoy')?.addEventListener('change', e => { fuera = !e.target.checked; contarDeNuevo(); });
    hoja.querySelector('#filtro-ampliado').addEventListener('change', e => { ampliado = e.target.checked; contarDeNuevo(); });
    mostrar.onclick = () => { equipo = eq; tipo = ti; soloFuera = fuera; conAmpliado = ampliado; cerrarHoja(); pintar(); };
    hoja.querySelector('[data-filtro-limpiar]').onclick = () => { equipo = tipo = ''; soloFuera = true; conAmpliado = true; cerrarHoja(); pintar(); };
  };
  // Filtros como la hoja de Hevy: una cuadrícula con su imagen, "Limpiar filtros" y "Mostrar N resultados". Solo
  // aparecen las opciones que tienen resultados con lo demás elegido (como el filtro de equipo de OpenGym).
  const contar = (m, q) => buscarEjercicios(indice, { texto, musculo: m, equipo: q, tipo, nombresMusculos: NOMBRE_MUSCULO, nombresEquipos: EQUIPO }).length;
  document.querySelectorAll('[data-filtro]').forEach(b => b.onclick = () => {
    const filtro = b.dataset.filtro;
    let elegido = filtro === 'equipo' ? equipo : musculo;
    const lista = (filtro === 'equipo' ? equipos : musculos).filter(v => (filtro === 'equipo' ? contar(musculo, v) : contar(v, equipo)) > 0);
    const imagen = v => { const src = filtro === 'equipo' ? `img/equipos/${v}.webp` : `img/musculos/${v}.webp`; return IMAGENES.has(src) ? `<img src="${src}" alt="" width="48" height="48" loading="lazy">` : `<span class="filtro-letra">${esc((filtro === 'equipo' ? EQUIPO[v] || v : NOMBRE_MUSCULO[v] || v).charAt(0).toUpperCase())}</span>`; };
    const nombre = v => mayuscula(filtro === 'equipo' ? EQUIPO[v] || v.replaceAll('_', ' ') : NOMBRE_MUSCULO[v] || v);
    const total = () => (filtro === 'equipo' ? contar(musculo, elegido) : contar(elegido, equipo));
    abrirHoja({
      titulo: filtro === 'equipo' ? 'Equipo' : 'Músculos', volver: b,
      contenido: `<div class="filtro-cuadricula" role="radiogroup" aria-label="${filtro === 'equipo' ? 'Equipo' : 'Músculos'}">${lista.map(v => `<button type="button" role="radio" class="filtro-opcion" data-valor="${esc(v)}" aria-checked="${v === elegido}">${imagen(v)}<span>${esc(nombre(v))}</span></button>`).join('')}</div>
        <div class="filtro-pie"><button type="button" class="boton" data-filtro-limpiar>Limpiar filtros</button><button type="button" class="boton primario" data-filtro-mostrar>Mostrar ${total()} resultados</button></div>`,
      opciones: [], alElegir: () => {},
    });
    const hoja = $('hoja');
    const mostrar = hoja.querySelector('[data-filtro-mostrar]');
    hoja.querySelectorAll('.filtro-opcion').forEach(o => o.onclick = () => {
      elegido = elegido === o.dataset.valor ? '' : o.dataset.valor;
      hoja.querySelectorAll('.filtro-opcion').forEach(x => x.setAttribute('aria-checked', String(x.dataset.valor === elegido)));
      mostrar.textContent = `Mostrar ${total()} resultados`;
    });
    const aplicar = () => { if (filtro === 'equipo') equipo = elegido; else musculo = elegido; cerrarHoja(); vistaBanco(ir, { desde }); };
    mostrar.onclick = aplicar;
    hoja.querySelector('[data-filtro-limpiar]').onclick = () => { elegido = ''; musculo = equipo = tipo = ''; maquina = null; cerrarHoja(); vistaBanco(ir, { desde }); };
  });
  $('banco-lista').onclick = ev => {
    const ver = ev.target.closest('[data-banco-ver]');
    if (ver) return ir('ejercicio', { id: ver.dataset.bancoVer, desde: 'banco' });
    const agregar = ev.target.closest('[data-banco-agregar]');
    if (agregar && !agregar.disabled) proponerEdicion({ tipo: 'agregar', ejercicio: agregar.dataset.bancoAgregar, despues: despuesDe }, { volver: agregar, alCambiar: () => ir('hoy') });
  };
  pintar();
  // El banco ampliado llega aparte (app/comun.js): cuando esté, se vuelve a dibujar la lista.
  if (!EXTRAS.length) asegurarExtras().then(() => { if ($('vista-banco')?.isConnected) pintar(); });
}
