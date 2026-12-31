import { calcula } from './calculo.js';
/* Un solo líquido para todo: formas dibujadas (campo de distancia + inflado de Poisson) y gotas con física, unidas y
   sombreadas en la tarjeta gráfica. Mundo: ancho 100, centro en 0,0, y hacia abajo. Sin bibliotecas. */
export const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mez = (a, b, k) => a + (b - a) * k;
export const suave = x => (x = lim(x), x * x * (3 - 2 * x));
export const azar = s => () => (s = Math.imul(s ^ s >>> 15, s | 1), s ^= s + Math.imul(s ^ s >>> 7, s | 61), ((s ^ s >>> 14) >>> 0) / 4294967296);
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export class Resorte { constructor(x = 0, k = 170, c = 15) { this.x = this.a = x; this.v = 0; this.k = k; this.c = c; } paso(dt) { const n = Math.ceil(dt / .008); for (let i = 0; i < n; i++) { const h = dt / n; this.v += ((this.a - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } fija(x) { this.x = this.a = x; this.v = 0; return this; } }

const NC = 512, CAJA = 112; // la textura cubre 112 unidades: sobra aire alrededor de la forma
let hoja = null; const lienzoDe = n => { if (n === NC && hoja) { const [c, g] = hoja; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.shadowBlur = 0; g.clearRect(0, 0, n, n); g.setTransform(n / CAJA, 0, 0, n / CAJA, n / 2, n / 2); return hoja; } const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), e = n / CAJA; g.setTransform(e, 0, 0, e, n / 2, n / 2); g.lineCap = g.lineJoin = 'round'; return n === NC ? hoja = [c, g] : [c, g]; };
const foto = dib => { const [, g] = lienzoDe(NC); dib(g); return g.getImageData(0, 0, NC, NC).data; };
let obrero = null, sec = 0; const espera = new Map();
/** El hilo que calcula. Sin él todo funciona igual, solo que la primera vez cuesta un tirón. */
export function usarObrero(w, alMalla) { obrero = w; if (!w) return; w.onmessage = e => { if (e.data.malla) return alMalla?.(e.data.malla, e.data.m); const f = espera.get(e.data.id); espera.delete(e.data.id); if (f && f.dat) { f.S = e.data.S; f.C = e.data.C; f.caja = e.data.caja; f.pts = e.data.pts; f.dat = null; f.alListo?.(); } }; w.onerror = () => { obrero = null; }; if (alMalla) ['moaiLejos', 'moai', 'brazo', 'atleta', 'cerro'].forEach(n => w.postMessage({ malla: n })); }
/** Dibuja una forma y manda a calcularla. relieves: [[dibujo, fuerza]] son bultos encima. */
export function hacerForma(dibuja, { relieves = [], puntos = 150, grano = 7, N = 256 } = {}) {
  const im = foto(dibuja), f = { N, C: null, pts: [], dat: { im, rel: relieves.map(([r, k]) => [foto(r), k]), N, puntos, grano } };
  if (obrero) { const id = ++sec; espera.set(id, f); obrero.postMessage({ id, ...f.dat }); } return f;
}
export const hayObrero = () => !!obrero;
export const exige = f => { if (f.dat) { Object.assign(f, calcula(f.dat)); f.dat = null; } return f; };

const VS = `#version 300 es
in vec2 a;out vec2 q;void main(){q=a;gl_Position=vec4(a,0.,1.);}`;
const GOTAS_V = `#version 300 es
layout(location=0) in vec2 a;layout(location=1) in vec4 b;layout(location=2) in vec3 c;layout(location=3) in vec2 v;uniform float hh;out vec2 q;flat out float r;flat out vec3 k;
void main(){float s=length(v),e=min(s*.0042,.75);vec2 d=s>.01?v/s:vec2(1.,0.);vec2 l=a*1.9;vec2 m=vec2(l.x*(1.+e),l.y/(1.+e*.7));vec2 p=b.xy+(d*m.x+vec2(-d.y,d.x)*m.y)*b.z;q=a;r=b.z;k=c;gl_Position=vec4(p.x/50.,-p.y/hh,0.,1.);}`;
const GOTAS_F = `#version 300 es
precision highp float;in vec2 q;flat in float r;flat in vec3 k;layout(location=0) out vec4 o;layout(location=1) out vec4 o2;
void main(){float d=dot(q,q);if(d>1.)discard;float f=(1.-d)*(1.-d);o=vec4(f,f*r*r,0.,1.);float w=f*f;w*=w;o2=vec4(k*w,w);}`;
const CAMPO = `#version 300 es
precision highp float;in vec2 q;layout(location=0) out vec4 o;layout(location=1) out vec4 o2;
uniform sampler2D S0,S1,S2,S3,C0,C1,C2,C3,P0,P1;uniform vec4 T[4];uniform vec4 X[4];uniform float mk,hh,t,vivo;uniform vec4 dedo;uniform vec2 tira;uniform vec4 onda[4];uniform float dobla;uniform float zoom;uniform vec2 cam;
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
void forma(sampler2D S,sampler2D C,vec4 T,vec4 X,vec2 p,out float D,out float U,out vec3 c){
 vec2 r=p-T.xy;float cs=cos(X.y),sn=sin(X.y);r=vec2(cs*r.x+sn*r.y,-sn*r.x+cs*r.y);r.x*=1.+X.z;r.y/=1.+X.z;r/=T.z;
 vec2 e=clamp(r,-55.,55.);float fuera=length(r-e);vec2 uv=e/${CAJA}.+.5;vec4 s=texture(S,uv);c=texture(C,uv).rgb;float m=X.x;
 D=(s.x-fuera-(1.-m)*9.)*T.z;float d=max(s.x-(1.-m)*9.,0.);U=mix(d*s.y,s.z*m*m,smoothstep(1.2,4.,d))*T.z*T.z;if(m<.004){D=-60.;U=0.;}}
void main(){vec2 p=vec2(q.x*50.,-q.y*hh);vec2 p0=p;
 p+=vec2(sin(p.y*.105+t*1.9)+sin(p.y*.05-t*1.1),cos(p.x*.09+t*1.6)+sin(p.x*.047+t*.9))*.42*vivo;
 vec2 dd=p-dedo.xy;float g=exp(-dot(dd,dd)/210.);p-=tira*g;p-=dd*dedo.z*g*.55;
 for(int i=0;i<4;i++){vec4 w=onda[i];if(w.w<=0.)continue;vec2 r=p-w.xy;float l=length(r)+.01;float fr=w.z*95.;p-=r/l*sin((l-fr)*.24)*w.w*exp(-w.z*3.1)*exp(-abs(l-fr)*.045);}
 vec2 m=(p-cam)/zoom;
 float D,U,D1,U1;vec3 c,c1;forma(S0,C0,T[0],X[0],m,D,U,c);if(mk>.001){forma(S1,C1,T[1],X[1],m,D1,U1,c1);D=mix(D,D1,mk);U=mix(max(U,0.),max(U1,0.),mk);U=min(U,max(D,0.)*30.);c=mix(c,c1,smoothstep(.2,.8,mk));}
 vec2 b=m;b.y-=dobla*(b.x-T[2].x)*(b.x-T[2].x);forma(S2,C2,T[2],X[2],b,D1,U1,c1);float w=smoothstep(-1.,1.,D1-D);c=mix(c,c1,w);U=sm(U,U1,2.);D=sm(D,D1,1.6);
 forma(S3,C3,T[3],X[3],m,D1,U1,c1);w=smoothstep(-1.,1.,D1-D);c=mix(c,c1,w);U=sm(U,U1,2.);D=sm(D,D1,1.6);
 D*=zoom;U*=zoom*zoom;
 vec2 uv=vec2(p.x/100.+.5,.5-p.y/(2.*hh));vec4 f=texture(P0,uv),k=texture(P1,uv);
 float R=f.x>.001?f.y/f.x:1.,up=R*(3.61*sqrt(min(f.x,2.2))-2.61),dp=up/(2.*sqrt(R));vec3 cp=k.a>1e-5?k.rgb/k.a:vec3(1.);
 w=smoothstep(-1.4,1.4,dp-D);dp-=14.*(1.-smoothstep(.02,.2,f.x));if(f.x<.02){w=0.;dp=-60.;up=-9.;}
 o=vec4(sm(D,dp,3.2),sm(max(U,-2.),up,7.),0.,1.);o2=vec4(mix(c,cp,w),1.);}`;
const LUZ = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D F,K,E0,E1;uniform vec2 en;uniform vec3 f0,f1,f0b,f1b;uniform float hh,t,av,px;uniform vec2 org,luz;uniform vec4 onda[4];uniform float brillo;
float caja(vec2 p,vec2 c,vec2 h,float b){vec2 d=abs(p-c)-h;float s=length(max(d,0.))+min(max(d.x,d.y),0.);return 1.-smoothstep(-b,b,s);}
float anillos(vec2 p){float c=0.;for(int i=0;i<4;i++){vec4 w=onda[i];if(w.w<=0.)continue;float dl=length(p-w.xy)-w.z*95.;c+=.09*w.w*.3*exp(-dl*dl*.05)*exp(-w.z*3.);}return c;}
vec3 fondo(vec2 p){vec2 r=p-org;float an=atan(r.y,r.x),l=length(r),R=av*(118.+hh);float bo=(sin(an*3.+t*2.2)*.5+sin(an*5.-t*3.1)*.32+sin(an*8.+t*1.7)*.18)*13.*smoothstep(0.,.35,av)*(1.-smoothstep(.8,1.,av));float d=R+bo-l;
 float gy=clamp((p.y+hh)/(2.*hh),0.,1.),ond=.5+.5*sin(p.x*.028+p.y*.034+t*.5+sin(p.y*.05-t*.37)*1.6);
 vec3 a=mix(f0,f0b,gy*.62+ond*.38),b=mix(f1,f1b,gy*.62+ond*.38);vec2 pv=vec2(p.x/100.+.5,.5-p.y/(2.*hh));if(av>.999&&en.y>.5)return texture(E1,pv).rgb+anillos(p);if(en.x>.5)a=texture(E0,pv).rgb;if(en.y>.5)b=texture(E1,pv).rgb;float k=smoothstep(-.35,.35,d);if(av<.001)k=0.;if(av>.999)k=1.;vec3 c=mix(a,b,k);
 if(av>.001&&av<.999){c*=1.-.24*exp(-max(-d,0.)/5.)*(1.-k);c+=k*.42*exp(-pow((d-2.6)/1.5,2.))*(.35+.65*max(0.,-sin(an)));}
 return c+anillos(p);}
void main(){vec2 uv=q*.5+.5,p=vec2(q.x*50.,-q.y*hh);vec4 f=texture(F,uv);float D=f.x;vec3 bg=fondo(p);
 vec2 e=vec2(px*1.5/100.,px*1.5/(2.*hh));
 float sh=texture(F,uv+vec2(-2.6/100.,4.6/(2.*hh))).x;vec3 kk=texture(K,uv+vec2(-2.6/100.,4.6/(2.*hh))).rgb;float so=exp(-max(-sh,0.)*.3)*.34*step(-40.,sh);bg*=mix(vec3(1.),mix(vec3(.45),kk,.42),so);
 float a=clamp(D/clamp(fwidth(D),1e-4,px*2.)+.5,0.,1.);if(a<=0.){o=vec4(bg,1.);return;}
 float ux=texture(F,uv+vec2(e.x,0.)).y-texture(F,uv-vec2(e.x,0.)).y,uy=texture(F,uv-vec2(0.,e.y)).y-texture(F,uv+vec2(0.,e.y)).y;float ep=px*3.;
 vec3 n=normalize(vec3(-ux/ep*.5,-uy/ep*.5,sqrt(max(f.y,0.))*.92+.02));vec3 c=texture(K,uv).rgb;
 vec3 L=normalize(vec3(-.45+luz.x,-.75+luz.y,.62));float df=.5+.5*dot(n,L);vec3 osc=pow(c,vec3(1.55))*.62;vec3 cu=mix(osc,c*1.06+.03,smoothstep(.12,.86,df));
 float fr=pow(1.-n.z,2.6);cu=mix(cu,mix(bg,c,.45)*1.12+.06,fr*.5);
 cu+=c*.42*pow(max(dot(n,normalize(vec3(.55,.72,.42))),0.),3.);
 vec3 r=reflect(vec3(0.,0.,-1.),n);vec2 h=r.xy/(1.+max(r.z,-.55))-luz*.5;
 float s1=caja(h,vec2(-.36,-.52),vec2(.2,.13),.075),s2=caja(h,vec2(.62,-.1),vec2(.035,.34),.05),s3=caja(h,vec2(.1,.78),vec2(.3,.03),.07);
 cu+=brillo*(s1*.95+s2*.36+s3*.2);cu+=brillo*.7*pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),70.);
 o=vec4(mix(bg,cu,a),1.);}`;

export function crearLiquido(cv) {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) return null;
  const f16 = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear'); if (!f16) return null;
  const par = gl.getExtension('KHR_parallel_shader_compile'), todos = [];
  const prog = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); const u = {}; let ok = false; todos.push(p); return { get p() { if (!ok) { ok = true; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getAttachedShaders(p).map(x => gl.getShaderInfoLog(x)).join('\n') + gl.getProgramInfoLog(p)); } return p; }, u: n => n in u ? u[n] : u[n] = gl.getUniformLocation(p, n) }; };
  const pg = prog(GOTAS_V, GOTAS_F), pc = prog(VS, CAMPO), pl = prog(VS, LUZ);
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const vq = gl.createVertexArray(); gl.bindVertexArray(vq); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const MAX = 460, dat = new Float32Array(MAX * 9), ib = gl.createBuffer(), vg = gl.createVertexArray(); gl.bindVertexArray(vg); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, dat.byteLength, gl.DYNAMIC_DRAW); [[1, 4, 0], [2, 3, 16], [3, 2, 28]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null);
  const tex = (w, h, i, f, t, d, fil = gl.LINEAR) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, d); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, fil], [gl.TEXTURE_MAG_FILTER, fil], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x; };
  const blanco = (w, h) => { const a = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null), b = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); return { a, b, f, w, h, libre() { gl.deleteTexture(a); gl.deleteTexture(b); gl.deleteFramebuffer(f); } }; };
  const vacia = { t: tex(1, 1, gl.RGBA16F, gl.RGBA, gl.FLOAT, new Float32Array([-60, 0, 0, 0])), c: tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)), pts: [] };
  let bp, bc, W = 1, H = 1, esc = 2, hh = 80;
  const L = { hh: 80, t: 0, gotas: [], gravedad: [0, 0], cohesion: 0, piso: null, cam: [0, 0], zoom: 1, dobla: 0, calmo: false, luz: [0, 0], brillo: 1, vivo: 1,
    capas: Array.from({ length: 4 }, () => ({ f: vacia, x: 0, y: 0, s: 1, m: new Resorte(0, 190, 15), rot: 0, ap: new Resorte(0, 210, 9) })), mk: new Resorte(0, 120, 16), dedo: { x: 0, y: 0, f: new Resorte(0, 260, 16), a: false }, tira: [new Resorte(0, 210, 9), new Resorte(0, 210, 9)], ondas: [], fondo: [rgb('#1b4dff'), rgb('#1b4dff')], fondoN: null, av: 1, org: [0, 0], peli: [null, null] };
  L.compilados = () => [par ? todos.filter(p => gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR)).length : todos.length, todos.length];
  /** Cambiar el tamaño del lienzo lo borra: quien llama tiene que pintar en el mismo cuadro. */
  L.medir = (w, h, dpr) => { const an = Math.round(w * dpr), al = Math.round(h * dpr); L.hh = hh = h / w * 50; if (bc && an === cv.width && al === cv.height && W === w && H === h) return; W = w; H = h; esc = dpr; cv.width = an; cv.height = al; const k = Math.min(1.7, dpr); bp && bp.libre(); bc && bc.libre(); bp = blanco(Math.round(w * .8), Math.round(h * .8)); bc = blanco(Math.round(w * k), Math.round(h * k)); };
  L.subir = f => { exige(f); if (!f.t) { f.t = tex(f.N, f.N, gl.RGBA16F, gl.RGBA, gl.FLOAT, f.S); f.c = tex(f.N, f.N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, f.C); f.S = f.C = null; } return f; };
  L.soltar = f => { if (f.t && f !== vacia) { gl.deleteTexture(f.t); gl.deleteTexture(f.c); f.t = null; } };
  L.fondoA = (a, b, x = 0, y = 0, ya, peli = null) => { L.peli = [L.peli[1], peli]; if (L.fondoN) L.fondo = L.fondoN; L.fondoN = [rgb(a), rgb(b || a)]; L.org = [x, y]; L.av = ya ? 1 : 0; };
  L.gota = (x, y, r, c, o = {}) => { if (L.gotas.length >= MAX) L.gotas.shift(); const g = { x, y, vx: 0, vy: 0, r: o.r0 ?? r, rf: r, c: [...c], cf: c, bx: null, by: null, k: 90, d: 0, ...o }; L.gotas.push(g); return g; };
  L.onda = (x, y, f = 3) => { L.ondas.unshift({ x, y, e: 0, f }); L.ondas.length = Math.min(4, L.ondas.length); };
  L.pone = (i, f, x, y, s, m = 1) => { const c = L.capas[i]; c.f = L.subir(f); c.x = x; c.y = y; c.s = s; c.rot = 0; c.m.a = m; return c; };
  /** Estalla en gotas lo que hay en la capa 0 y con ellas arma la forma nueva. */
  L.mutar = (f, x, y, s, { lento = 0, fuerza = 1, desde } = {}) => {
    const a = L.capas[0], b = L.capas[1]; if (L.mk.a > .5) { Object.assign(a, { f: b.f, x: b.x, y: b.y, s: b.s, rot: b.rot }); a.m.fija(b.m.x); } L.mk.fija(0); b.f = vacia;
    if (L.calmo || !f) { L.pend = null; if (f) { L.pone(0, f, x, y, s); a.m.fija(1); } else { if (!L.calmo && a.m.x > .2) for (const q of a.f.pts.slice(0, 110)) { const an = Math.random() * 6.3, v = 40 + Math.random() * 90; L.gota(a.x + q[0] * a.s, a.y + q[1] * a.s, 1.9 + Math.random() * 1.6, [q[2], q[3], q[4]], { vx: Math.cos(an) * v, vy: Math.sin(an) * v - 30 }); } a.f = vacia; a.m.fija(0); L.gotas.forEach(g => { if (!g.fija) Object.assign(g, { libre: true, suelta: true, bx: null, muere: .25 + Math.random() * .3 }); }); } if (L.calmo) L.gotas.length = 0; return; }
    exige(f);
    const viejas = a.m.x > .2 ? a.f.pts : [], o = desde || [a.x, a.y], rn = Math.random, lista = L.gotas.filter(g => !g.fija && !g.suelta);
    viejas.slice(0, Math.max(0, 130 - lista.length)).forEach(q => { const X = a.x + q[0] * a.s, Y = a.y + q[1] * a.s, an = Math.atan2(Y - o[1], X - o[0]) + (rn() - .5), v = (60 + rn() * 150) * fuerza; lista.push(L.gota(X, Y, 2.1 + rn() * 1.8, [q[2], q[3], q[4]], { vx: Math.cos(an) * v, vy: Math.sin(an) * v - 40 })); });
    const n = Math.min(130, f.pts.length); while (lista.length < n) { const an = rn() * 6.3; lista.push(L.gota(Math.cos(an) * 75, Math.sin(an) * (hh + 15), 2.5 + rn() * 1.5, f.pts[lista.length].slice(2), { r0: 1 })); }
    lista.forEach((g, i) => { const q = f.pts[i % f.pts.length]; g.d = lento + .1 + rn() * .16; g.bx = x + q[0] * s; g.by = y + q[1] * s; g.cf = [q[2], q[3], q[4]]; g.k = 150 + rn() * 90; g.muere = lento + .52 + rn() * .2; g.libre = false; });
    const nueva = L.subir(f); a.f = vacia; a.m.fija(0); /* el número viejo ya son gotas: no se queda debajo del texto nuevo */ L.pend = { t: lento + .36, f: nueva, x, y, s };
  };
  /** La forma se derrite hasta ser otra, sin estallar. */
  L.fundir = (f, x, y, s) => { const a = L.capas[0], b = L.capas[1]; if (L.pend) { Object.assign(a, { f: L.pend.f, x: L.pend.x, y: L.pend.y, s: L.pend.s }); a.m.c = 15; a.m.a = 1; L.pend = null; } if (L.mk.a > .5) { Object.assign(a, { f: b.f, x: b.x, y: b.y, s: b.s, rot: b.rot }); a.m.fija(1); } Object.assign(b, { f: L.subir(f), x, y, s, rot: 0 }); b.m.fija(1); a.m.a = 1; L.mk.fija(0); L.mk.a = 1; if (L.calmo) L.mk.fija(1); };
  /** Una figura aparte del número: brota con gotas que llegan desde afuera. */
  L.brota = (i, f, x, y, s, { r = 1 } = {}) => { const c = L.capas[i]; if (!f) { c.m.a = 0; c.m.c = 26; return c; } exige(f); if (c.m.x > .3 && c.f.pts && !L.calmo) L.salpica(c.x, c.y, 26, c.f.pts, c.s, 1.2); Object.assign(c, { f: L.subir(f), x, y, s, rot: 0 }); c.m.c = 13; c.m.fija(L.calmo ? 1 : .02); c.m.a = 1; if (!L.calmo) { c.ap.v = 3.2 * r; for (const q of f.pts.slice(0, 34)) { const a = Math.random() * 6.3; L.gota(x + q[0] * s * .4 + Math.cos(a) * 34, y + q[1] * s * .4 + Math.sin(a) * 34, 2.2 + Math.random() * 1.6, [q[2], q[3], q[4]], { bx: x + q[0] * s, by: y + q[1] * s, k: 210, muere: .24 + Math.random() * .14, r0: .4 }); } } return c; };
  /** Salpicadura: gotas que saltan y se pierden. */
  L.salpica = (x, y, n, pts, s = 0, f = 1, vida = .55) => { if (L.calmo) return; for (let i = 0; i < n; i++) { const q = pts[Math.floor(Math.random() * pts.length)], a = Math.random() * 6.3, v = (50 + Math.random() * 130) * f; L.gota(x + q[0] * s, y + q[1] * s, 1.1 + Math.random() * 1.9, [q[2], q[3], q[4]], { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * f, libre: true, suelta: true, muere: vida * (.6 + Math.random() * .7), r0: .5 }); } };
  L.suelta = () => { L.gotas.forEach(g => Object.assign(g, { fija: false, rigida: false, toca: true, k: 90, c0: 13 })); L.choca = 0; L.gravedad = [0, 0]; L.piso = null; L.alCaer = null; L.dobla = 0; L.capas[0].ap.a = 0; };
  /** Todo lo que está en pantalla se vuelve gotas en este mismo cuadro: no queda ninguna forma, ni una que venga en camino. Las gotas sueltas arman lo siguiente o se apagan solas. */
  L.despide = () => { const G = L.gotas; G.forEach(g => Object.assign(g, { fija: false, rigida: false, suelta: true, libre: true, bx: null, d: 0, muere: Math.min(g.muere ?? 1, .12) })); let hay = 0; if (!L.calmo) L.capas.forEach((c, i) => { if (c.f === vacia || c.m.x < .2 || (i === 0 && L.mk.x > .5) || (i === 1 && L.mk.x <= .5)) return; const n = Math.min(i < 2 ? 110 : 40, c.f.pts.length, 150 - hay); hay += n; for (let k = 0; k < n; k++) { const q = c.f.pts[k], a = Math.random() * 6.3, v = 40 + Math.random() * 90; L.gota(c.x + q[0] * c.s, c.y + q[1] * c.s, 1.9 + Math.random() * 1.6, [q[2], q[3], q[4]], { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, roce: 2, muere: .2 + Math.random() * .12 }); } }); L.pend = null; L.mk.fija(0); L.capas.forEach(c => { c.f = vacia; c.m.fija(0); c.ap.fija(0); c.rot = 0; }); };
  L.vaciar = () => { L.capas.forEach(c => { c.f = vacia; c.m.fija(0); c.ap.fija(0); c.rot = 0; }); L.gotas.length = 0; L.pend = null; L.mk.fija(0); L.cam = [0, 0]; L.zoom = 1; L.dobla = 0; };
  function fisica(h) { const G = L.gotas, n = G.length, d = L.dedo;
    for (const g of G) { if (g.d > 0) g.d -= h; if (g.muere !== undefined && (g.muere -= h) < 0) g.rf = 0; if (g.bx !== null && g.d <= 0) { g.vx += (g.bx - g.x) * g.k * h; g.vy += (g.by - g.y) * g.k * h; const q = Math.exp(-(g.c0 || 13) * h); g.vx *= q; g.vy *= q; } else if (g.libre !== false) { g.vx += (g.suelta ? 0 : L.gravedad[0]) * h; g.vy += (g.suelta ? 210 : L.gravedad[1]) * h; const q = Math.exp(-(g.roce || .5) * h); g.vx *= q; g.vy *= q; } else { const q = Math.exp(-2.6 * h); g.vx *= q; g.vy *= q; }
      if (d.a && g.toca !== false) { const dx = g.x - d.x, dy = g.y - d.y, l = Math.hypot(dx, dy) + .01, R = 17; if (l < R) { const e = (1 - l / R); g.vx += (dx / l * 520 * e + d.vx * 9 * e) * h; g.vy += (dy / l * 520 * e + d.vy * 9 * e) * h; } }
      g.x += g.vx * h; g.y += g.vy * h; g.r += (g.rf - g.r) * Math.min(1, h * (g.rf ? 12 : 16)); const q = Math.min(1, h * 7); for (let k = 0; k < 3; k++) g.c[k] += (g.cf[k] - g.c[k]) * q; }
    if (L.choca) { const cel = 9, M = new Map(); for (let i = 0; i < n; i++) { const g = G[i]; if (g.bx !== null || g.suelta) continue; const k = (Math.floor(g.x / cel) + 50) * 1000 + Math.floor(g.y / cel) + 50; (M.get(k) || M.set(k, []).get(k)).push(g); }
      for (const [k, A] of M) for (const o of [0, 1, 999, 1000, 1001]) { const B = o ? M.get(k + o) : A; if (!B) continue; for (let i = 0; i < A.length; i++) for (let j = o ? 0 : i + 1; j < B.length; j++) { const a = A[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, R = (a.r + b.r) * L.choca, l2 = dx * dx + dy * dy; if (l2 < R * R && l2 > 1e-6) { const l = Math.sqrt(l2), e = (R - l) * .5 * .8, ma = b.r * b.r / (a.r * a.r + b.r * b.r) * 2, nx = dx / l, ny = dy / l; a.x -= nx * e * ma; a.y -= ny * e * ma; b.x += nx * e * (2 - ma); b.y += ny * e * (2 - ma); const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const q = v * .55; a.vx += q * nx * ma; a.vy += q * ny * ma; b.vx -= q * nx * (2 - ma); b.vy -= q * ny * (2 - ma); } const vx = (b.vx - a.vx) * .04, vy = (b.vy - a.vy) * .04; a.vx += vx; a.vy += vy; b.vx -= vx; b.vy -= vy; } } } }
    if (L.piso !== null) for (const g of G) { if (g.bx !== null || g.libre === false || g.suelta) continue; const r = g.r * .8; if (g.y > L.piso - r) { g.y = L.piso - r; if (g.vy > 0) { if (g.vy > 60 && L.alCaer) L.alCaer(g); g.vy *= -.22; } g.vx *= .985; } if (g.x < -50 + r) { g.x = -50 + r; g.vx *= -.4; } if (g.x > 50 - r) { g.x = 50 - r; g.vx *= -.4; } }
  }
  L.paso = dt => { L.t += dt; const m = Math.max(1, Math.round(dt / .0083)); for (let i = 0; i < m; i++) fisica(dt / m); for (let i = L.gotas.length - 1; i >= 0; i--) { const g = L.gotas[i]; if (g.rf === 0 && g.r < .12) L.gotas.splice(i, 1); }
    if (L.pend && (L.pend.t -= dt) <= 0) { const p = L.pend; L.pend = null; const a = L.capas[0]; Object.assign(a, { f: p.f, x: p.x, y: p.y, s: p.s, rot: 0 }); a.m.c = 14; a.m.fija(.12); a.m.a = 1; a.ap.v = 2.4; L.onda(p.x, p.y, 1.6); }
    L.capas.forEach(c => { c.m.paso(dt); c.ap.paso(dt); }); L.mk.paso(dt); L.dedo.f.a = L.dedo.a ? 1 : 0; L.dedo.f.paso(dt); if (!L.dedo.a) L.tira.forEach(r => r.a = 0); L.tira.forEach(r => r.paso(dt)); L.dedo.vx = (L.dedo.vx || 0) * .86; L.dedo.vy = (L.dedo.vy || 0) * .86; L.ondas.forEach(o => o.e += dt); L.ondas = L.ondas.filter(o => o.e < 1.6); if (L.av < 1) L.av = Math.min(1, L.av + dt / .62); };
  const liga = (p, n, i, x) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(p.u(n), i); };
  /** La parte de la pantalla donde hay líquido, en puntos de bc: lo demás no se calcula. Nada si no hay. */
  function ocupa() { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const suma = (x, y, rx, ry) => { a = Math.min(a, x - rx); c = Math.max(c, x + rx); b = Math.min(b, y - ry); d = Math.max(d, y + ry); }, z = L.zoom;
    for (const q of L.capas) { if (q.f === vacia || q.m.x < .004) continue; const [x0, y0, x1, y1] = q.f.caja || [-56, -56, 56, 56], ex = Math.max(Math.abs(x0), Math.abs(x1)) + 3, ey = Math.max(Math.abs(y0), Math.abs(y1)) + 3, co = Math.abs(Math.cos(q.rot)), si = Math.abs(Math.sin(q.rot)), k = q.s * z * 1.35; suma(q.x * z + L.cam[0], q.y * z + L.cam[1], (ex * co + ey * si) * k, (ex * si + ey * co) * k); }
    for (const g of L.gotas) suma(g.x, g.y, g.r * 3.4, g.r * 3.4); if (c < a) return null; let m = 18 + (L.dedo.a || L.dedo.f.x > .02 ? 6 : 0) + Math.abs(L.tira[0].x) + Math.abs(L.tira[1].x); for (const o of L.ondas) m += o.f; if (L.dobla) m = 200;
    const X = x => Math.max(0, Math.min(bc.w, Math.round((x / 100 + .5) * bc.w))), Y = y => Math.max(0, Math.min(bc.h, Math.round((.5 - y / (2 * hh)) * bc.h))), x0 = X(a - m), x1 = X(c + m), y0 = Y(d + m), y1 = Y(b - m); return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : null; }
  L.pintar = () => { const G = L.gotas, n = G.length; for (let i = 0; i < n; i++) { const g = G[i], o = i * 9; dat[o] = g.x; dat[o + 1] = g.y; dat[o + 2] = Math.max(0, g.r); dat[o + 3] = 0; dat[o + 4] = g.c[0]; dat[o + 5] = g.c[1]; dat[o + 6] = g.c[2]; dat[o + 7] = g.rigida ? 0 : g.vx; dat[o + 8] = g.rigida ? 0 : g.vy; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, bp.f); gl.viewport(0, 0, bp.w, bp.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (n) { gl.useProgram(pg.p); gl.uniform1f(pg.u('hh'), hh); gl.bindVertexArray(vg); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dat.subarray(0, n * 9)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); }
    gl.bindVertexArray(vq); gl.bindFramebuffer(gl.FRAMEBUFFER, bc.f); gl.viewport(0, 0, bc.w, bc.h); gl.clearBufferfv(gl.COLOR, 0, [-60, 0, 0, 1]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 1]); const donde = ocupa(); if (donde) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...donde); } gl.useProgram(pc.p); const T = [], X = []; L.capas.forEach((c, i) => { liga(pc, 'S' + i, i, c.f.t); liga(pc, 'C' + i, i + 4, c.f.c); T.push(c.x, c.y, c.s, 0); X.push(lim(c.m.x, 0, 1.25), c.rot, lim(c.ap.x, -.3, .3), 0); }); liga(pc, 'P0', 8, bp.a); liga(pc, 'P1', 9, bp.b);
    gl.uniform4fv(pc.u('T'), T); gl.uniform4fv(pc.u('X'), X); gl.uniform1f(pc.u('mk'), lim(L.mk.x, 0, 1.12)); gl.uniform1f(pc.u('hh'), hh); gl.uniform1f(pc.u('t'), L.t); gl.uniform1f(pc.u('vivo'), L.calmo ? 0 : L.vivo); gl.uniform4f(pc.u('dedo'), L.dedo.x, L.dedo.y, L.dedo.f.x * .55, 0); gl.uniform2f(pc.u('tira'), L.tira[0].x, L.tira[1].x); const O = []; for (let i = 0; i < 4; i++) { const o = L.ondas[i]; O.push(o ? o.x : 0, o ? o.y : 0, o ? o.e : 0, o && !L.calmo ? o.f : 0); } gl.uniform4fv(pc.u('onda'), O); gl.uniform1f(pc.u('dobla'), L.dobla); gl.uniform1f(pc.u('zoom'), L.zoom); gl.uniform2f(pc.u('cam'), ...L.cam); if (donde) { gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.SCISSOR_TEST); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(pl.p); liga(pl, 'F', 0, bc.a); liga(pl, 'K', 1, bc.b); L.peli.forEach((x, i) => liga(pl, 'E' + i, 2 + i, x || vacia.c)); gl.uniform2f(pl.u('en'), L.peli[0] ? 1 : 0, L.peli[1] ? 1 : 0); const fn = L.fondoN || L.fondo; gl.uniform3fv(pl.u('f0'), L.fondo[0]); gl.uniform3fv(pl.u('f0b'), L.fondo[1]); gl.uniform3fv(pl.u('f1'), fn[0]); gl.uniform3fv(pl.u('f1b'), fn[1]); gl.uniform1f(pl.u('hh'), hh); gl.uniform1f(pl.u('t'), L.t); gl.uniform1f(pl.u('av'), L.av * (2 - L.av)); gl.uniform1f(pl.u('px'), 100 / bc.w); gl.uniform2f(pl.u('org'), ...L.org); gl.uniform2f(pl.u('luz'), ...L.luz); gl.uniform4fv(pl.u('onda'), O); gl.uniform1f(pl.u('brillo'), L.brillo); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  L.gl = gl; return L;
}
