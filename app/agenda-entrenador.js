// Generado con node herramientas/sincronizar-agenda.mjs ../entreno-panel-coach
const iso = d => d.toISOString().slice(0,10);
const fecha = f => new Date(f+'T12:00:00Z');
export const hoyChile = () => new Date().toLocaleDateString('sv-SE',{timeZone:'America/Santiago'});
export function mover(f,dias){
  const d=fecha(f);
  d.setUTCDate(d.getUTCDate()+dias);
  return iso(d);
}
export function mes(f,delta=0){
  const d=fecha(f.slice(0,7)+'-01');
  d.setUTCMonth(d.getUTCMonth()+delta);
  const inicio=iso(d), margen=(d.getUTCDay()+6)%7;
  d.setUTCMonth(d.getUTCMonth()+1,0);
  return {inicio,margen,dias:Array.from({length:d.getUTCDate()},(_,i)=>mover(inicio,i))};
}
export function agrupar(fichas){
  const fechas=new Map();
  for(const alumno of fichas){
    for(const [campo,tipo] of [['sesiones_recientes','Registro'],['proximos_dias','Plan'],['instrucciones','Indicación']]){
      for(const item of alumno.d[campo]||[]){
        if(!/^\d{4}-\d{2}-\d{2}$/.test(item.fecha) || (tipo==='Indicación' && item.alcance!=='fecha'))continue;
        if(!fechas.has(item.fecha))fechas.set(item.fecha,[]);
        fechas.get(item.fecha).push({alumno,tipo,item});
      }
    }
  }
  return fechas;
}
export function agenda(caja,fichas,esc,prescripcion,accion,inicial,grupo=false){
  const hoy=hoyChile(), datos=agrupar(fichas);
  const fechas=[...datos.keys()].sort();
  const proxima=fechas.find(f=>f>=hoy && datos.get(f).some(e=>e.tipo==='Plan' && !e.item.realizada));
  const ultima=fechas.filter(f=>datos.get(f).some(e=>e.tipo==='Registro')).at(-1);
  const formato=(f,op)=>fecha(f).toLocaleDateString('es-CL',{timeZone:'UTC',...op});
  function pintar(f){
    const {margen,dias}=mes(f);
    const eventos=datos.get(f)||[];
    const celdas=dias.map(d=>{
      const filas=datos.get(d)||[];
      const tipos=[...new Set(filas.map(x=>x.tipo))];
      return '<button data-dia="'+d+'" aria-pressed="'+(f===d)+'" '+(d===hoy?'aria-current="date"':'')+' aria-label="'+d+' '+(tipos.join(', ')||'sin datos')+'">'+Number(d.slice(-2))+'<span>'+tipos.map(t=>'<i class="'+t+'"></i>').join('')+'</span></button>';
    });
    const acciones=[];
    function boton(texto,a,e){
      return '<button class="primary" data-elegir="'+(acciones.push(()=>accion(a,f,e))-1)+'">'+esc(texto)+'</button>';
    }
    const detalle=fichas.map(a=>{
      const filas=eventos.filter(x=>x.alumno===a);
      const bloques=filas.map(({tipo,item:s})=>{
        const ejercicios=(s.ejercicios||[]).map(e=>{
          const series=(Array.isArray(e.series)?e.series:[]).map(v=>['kg','reps','rir','seg','m'].filter(k=>v[k]!=null).map(k=>k==='rir'?'RIR '+v[k]:v[k]+' '+k).join(' · ')).join(' / ');
          return '<p><b>'+esc(e.ejercicio)+'</b><br>'+esc(tipo==='Plan'?prescripcion(e):series||'Sin series de trabajo')+
            (e.pedido?'<br>Meta · '+esc(prescripcion(e.pedido)):'')+
            (tipo==='Plan'&&!s.realizada&&accion&&!grupo&&f>=hoy?'<br>'+boton('Ajustar',a,e):'')+'</p>';
        }).join('');
        return '<section><strong><i class="'+tipo+'"></i> '+tipo+'</strong> · '+esc(s.titulo||s.foco||s.texto||'Sesión')+(s.realizada?' · Realizada':s.opcional?' · Opcional':'')+ejercicios+
          (s.saltados?.length?'<small>Sin registrar · '+esc(s.saltados.join(', '))+'</small>':'')+'</section>';
      }).join('');
      return '<article><h3>'+esc(a.nombre)+'</h3>'+(bloques||'<p>Sin datos para esta fecha</p>')+
        (grupo?boton('Abrir ficha en este día',a):accion&&f>=hoy?boton('Proponer sesión para este día',a):'')+'</article>';
    }).join('');
    caja.innerHTML='<div class="mes"><div class="nav"><button aria-label="Mes anterior" data-salto="'+mes(f,-1).inicio+'">‹</button><b>'+formato(f,{month:'long',year:'numeric'})+'</b><button aria-label="Mes siguiente" data-salto="'+mes(f,1).inicio+'">›</button></div>'+
      '<div class="dias">'+['L','Ma','Mi','J','V','S','D'].map(x=>'<b>'+x+'</b>').join('')+'<span></span>'.repeat(margen)+celdas.join('')+'</div>'+
      '<div class="clave"><span><i class="Registro"></i> Registro</span><span><i class="Plan"></i> Plan</span><span><i class="Indicación"></i> Indicación</span></div>'+
      '<div class="atajos"><button data-salto="'+hoy+'">Hoy</button>'+(ultima?'<button data-salto="'+ultima+'">Última sesión</button>':'')+(proxima?'<button data-salto="'+proxima+'">Próximo plan</button>':'')+'</div>'+
      '<small>'+(fichas.every(a=>a.d.ficticio)?'Ejemplo de cuatro semanas. ':fichas.every(a=>a.d.semanas_historial===12)?'Hasta 96 sesiones de 12 semanas y el plan activo desde hoy. ':accion?'La ficha puede estar limitada a 8 sesiones y 7 días de plan. ':'Solo datos sincronizados disponibles. ')+'Un día vacío no indica inasistencia.</small>'+(!grupo&&fichas.length?bloque(fichas[0].d,hoy,esc):'')+'</div>'+
      '<div class="detalle" aria-live="polite"><h2>'+formato(f,{weekday:'long',day:'numeric',month:'long'})+'</h2>'+detalle+'</div>';
    caja.querySelectorAll('[data-dia],[data-salto]').forEach(b=>b.onclick=()=>{
      const siguiente=b.dataset.dia||b.dataset.salto;
      pintar(siguiente);
      caja.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    });
    caja.querySelectorAll('[data-elegir]').forEach(b=>b.onclick=acciones[b.dataset.elegir]);
  }
  pintar(/^\d{4}-\d{2}-\d{2}$/.test(inicial)?inicial:proxima||ultima||hoy);
}

export function semanasDelBloque(d,hoy){
  const p=d.plan;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(p?.inicio) || !Number.isInteger(p.semanas) || p.semanas<1 || p.semanas>52)return [];
  return Array.from({length:p.semanas},(_,i)=>{
    const inicio=mover(p.inicio,i*7),fin=mover(inicio,6);
    const dentro=x=>x.fecha>=inicio&&x.fecha<=fin;
    const registros=(d.sesiones_recientes||[]).filter(dentro);
    const futuras=(d.proximos_dias||[]).filter(x=>dentro(x)&&x.fecha>=hoy&&!x.realizada);
    const series=registros.reduce((n,s)=>n+(s.ejercicios||[]).reduce((a,e)=>a+(e.series||[]).filter(v=>v.tipo!=='calentamiento').length,0),0);
    return {inicio,fin,actual:inicio<=hoy&&fin>=hoy,descarga:p.semana_descarga===i+1,
      fecha:futuras[0]?.fecha||registros.at(-1)?.fecha||inicio,series,registros:registros.length,futuras:futuras.length};
  });
}
function bloque(d,hoy,esc){
  const semanas=semanasDelBloque(d,hoy);
  if(!semanas.length)return '<p>Sin fechas de mesociclo disponibles.</p>';
  const max=Math.max(1,...semanas.map(s=>s.series));
  return '<details open class="ciclo"><summary>Mesociclo · '+esc(d.plan.objetivo||'Plan activo')+'</summary>'+
    semanas.map((s,i)=>'<button data-salto="'+s.fecha+'"><b>Semana '+(i+1)+(s.actual?' · Actual':'')+(s.descarga?' · Descarga':'')+'</b><small>'+s.inicio.slice(8)+'/'+s.inicio.slice(5,7)+' al '+s.fin.slice(8)+'/'+s.fin.slice(5,7)+'</small>'+
      (s.registros?'<meter min="0" max="'+max+'" value="'+s.series+'"></meter><small>'+s.registros+' ses. · '+s.series+' series</small>':'')+
      (s.futuras?'<small>Plan desde hoy · '+s.futuras+'</small>':'')+'</button>').join('')+'</details>';
}

const dias = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
export function actividad(sesiones) {
  const totales = dias.map(() => 0);
  for (const sesion of sesiones) {
    const dia = new Date(sesion.fecha + 'T12:00:00Z').getUTCDay();
    if (Number.isInteger(dia)) totales[(dia+6)%7]++;
  }
  return totales;
}
function barras(titulo, etiquetas, valores, esc) {
  const max = Math.max(1,...valores.filter(Number.isFinite));
  return '<section class="card"><h3>'+esc(titulo)+'</h3>'+etiquetas.map((label,i)=>{
    const valor=valores[i];
    return '<div class="barra"><span>'+esc(label)+'</span><meter min="0" max="'+max+'" value="'+(valor??0)+'"></meter><b>'+esc(valor??'s/d')+'</b></div>';
  }).join('')+'</section>';
}
export function graficoActividad(valores, esc) {
  return barras('Sesiones registradas por día de la semana', dias, valores, esc);
}
export function progreso(sesiones, destino, esc) {
  const ejercicios=new Map();
  for(const sesion of [...sesiones].sort((a,b)=>a.fecha.localeCompare(b.fecha))) {
    for(const e of sesion.ejercicios||[]) {
      const id=e.ejercicio_id || e.ejercicio;
      
      const series=(e.series||[]).filter(s=>s.tipo!=='calentamiento'), pesos=series.map(s=>s.kg).filter(Number.isFinite);
      if(!series.length) continue;
      if(!ejercicios.has(id)) ejercicios.set(id,{nombre:e.ejercicio, filas:[]});
      ejercicios.get(id).filas.push({fecha:sesion.fecha,kg:pesos.length?Math.max(...pesos):null,series:series.length,
        reps:series.length && series.every(s=>Number.isFinite(s.reps))?series.reduce((a,s)=>a+s.reps,0):null,
        meta:e.pedido?.series, min:e.pedido?.reps_min, max:e.pedido?.reps_max});
    }
  }
  const opciones=[...ejercicios.values()];
  if(!opciones.length){destino.textContent='Sin ejercicios registrados para comparar.';return}
  destino.innerHTML='<h2>Evolución por ejercicio</h2><label>Ejercicio<select>'+opciones.map((e,i)=>'<option value="'+i+'">'+esc(e.nombre)+'</option>').join('')+'</select></label><div class="resultado"></div>';
  const selector=destino.querySelector('select');
  function pintar(){
    const todas=opciones[Number(selector.value)].filas;
    const filas=todas.slice(-8), fechas=filas.map(f=>f.fecha.slice(5).split('-').reverse().join('/') );
    const conCarga=filas.filter(f=>f.kg!=null);
    const delta=conCarga.length>1?Math.round((conCarga.at(-1).kg-conCarga[0].kg)*100)/100:null;
    const cambio=!conCarga.length?'':delta==null?'Se necesitan dos registros de carga para comparar.':'Cambio en carga máxima entre '+esc(conCarga[0].fecha)+' y '+esc(conCarga.at(-1).fecha)+' · '+(delta>0?'+':'')+delta+' kg. Compara también repeticiones y esfuerzo.';
    const grafico=(nombre,clave)=>barras(nombre,fechas,filas.map(f=>f[clave]),esc);
    destino.querySelector('.resultado').innerHTML=
      (todas.length>8?'<small>Últimas 8 de '+todas.length+' sesiones</small>':'')+
      (conCarga.length?'<p>'+cambio+'</p>'+grafico('Carga máxima (kg)','kg'):'')+
      (filas.some(f=>f.reps!=null)?grafico('Repeticiones totales','reps'):'')+
      grafico('Series de trabajo','series')+
      '<details><summary>Metas por sesión</summary>'+filas.map(f=>'<p>'+esc(f.fecha)+' · '+
        (f.meta==null?'Sin meta':esc(f.meta)+' series'+(f.min==null?'':' · '+esc(f.min)+' a '+esc(f.max??f.min)+' repeticiones'))+'</p>').join('')+'</details>';
  }
  selector.onchange=pintar;pintar();
}
