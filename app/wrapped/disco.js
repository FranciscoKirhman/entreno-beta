/* La marca: el disco de pesas de Entreno. La misma pieza, los mismos colores y las mismas letras en todas las escenas. */
import { torno } from './mallas.js';
export const MARCA = { nombre: 'Entreno', frase: 'Todo suma.', naranjo: '#e8622a', tinta: '#1b2024', hueso: '#f6efe2' };
/* en luz lineal, para el 3D */
export const TINTE = { naranjo: [.80, .115, .012], tinta: [.016, .019, .023], hueso: [.80, .72, .58] };
const R = .225, PERFIL = [[-.5, .026, .2], [-.5, .072], [-.36, .078, .5], [-.36, .105, .4], [-.3, .112], [-.3, .192], [-.36, .2, .5], [-.5, .206], [-.5, .219], [-.42, R], [.42, R], [.5, .219], [.5, .206], [.36, .2, .5], [.3, .192], [.3, .112], [.36, .105, .4], [.36, .078, .5], [.5, .072], [.5, .026, .2]].map(([x, r, a]) => [x, r, a ?? 1]);
export const mallaDisco = (lados = 96) => torno(PERFIL, lados);
/** par: color en rgb, y en w qué anillo de letras lleva (0 ninguno, 1 la marca, 2 tu nombre, 3 el otro nombre). */
export const DISCO = `uniform sampler2D ima;
float letra(vec2 u,float w){vec3 q=texture(ima,u).rgb;return w<.5?0.:w<1.5?q.r:w<2.5?q.g:q.b;}
void superficie(inout S s){float r=length(s.l.yz);vec3 g=s.par.rgb;float cara=step(.7,abs(s.ln.x)),osc=step(dot(g,vec3(.33)),.1);s.alb=g*.86;s.rug=.72;if(r<.075){s.alb=vec3(.78,.79,.82);s.met=1.;s.rug=.2+.1*rui(vec3(r*260.,0.,0.));}else if(cara>.5){float u=rui(vec3(s.l.yz*70.,1.));s.rug=.7+.14*u;vec2 v=vec2(.5-sign(s.ln.x)*s.l.z/.45,.5-s.l.y/.45);float a=letra(v,s.par.w);vec3 tz=mix(mix(vec3(.86,.79,.66),vec3(.022,.026,.03),step(.6,g.g)),mix(vec3(.86,.79,.66),vec3(.9,.16,.02),0.),osc);float an=smoothstep(.0035,.0,abs(r-.199)-.0014)+smoothstep(.0035,.0,abs(r-.106)-.0012);s.alb=mix(s.alb,tz,clamp(max(a,an*.8),0.,1.));s.rug=mix(s.rug,.8,a);vec2 e=vec2(.0016,0.);if(s.par.w>.5){float dx=letra(v+e.xy,s.par.w)-letra(v-e.xy,s.par.w),dy=letra(v+e.yx,s.par.w)-letra(v-e.yx,s.par.w);s.n=normalize(s.n-(cross(vec3(0.,1.,0.),s.n)*dx-vec3(0.,1.,0.)*dy)*.35);}}else{s.alb=g*.7;s.rug=.62;}float ch=fbm(vec3(s.l.yz*9.,s.par.r*9.));s.alb=mix(s.alb,vec3(.6),smoothstep(.62,.88,ch)*.10);s.ao=mix(.35,1.,s.ao);
#ifdef EMI
s.emi=s.alb*EMI;
#endif
}`;
/** Las letras del disco: tres anillos en los tres canales de una imagen. */
export function letrasDisco(K, tu = '', otro = '', anio = 2026, en) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), M = N / 2, f = N / .45; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighter'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const arco = (z, col, centro, abajo, tam, max) => { g.font = `900 expanded ${tam}px "Anybody","Arial Black",sans-serif`; const r = .152 * f, an = [...z].map(l => g.measureText(l).width + tam * .06), tot = an.reduce((a, b) => a + b, 0), k = Math.min(1, max * r / tot); let x = -tot * k / 2; [...z].forEach((l, i) => { const a = (x + an[i] * k / 2) / r; x += an[i] * k; g.save(); g.translate(M, M); g.rotate(centro + (abajo ? -a : a)); g.translate(0, abajo ? r : -r); g.scale(k, 1); g.fillStyle = col; g.fillText(l, 0, 0); g.restore(); }); };
  const T = .068 * f, par = (col, a, b) => { arco(a, col, 0, false, T, 2.5); arco(b, col, 0, true, T, 2.3); };
  par('#f00', 'ENTRENO', 'TODO SUMA'); par('#0f0', (tu || 'ENTRENO').toUpperCase(), String(anio)); par('#00f', (otro || 'ENTRENO').toUpperCase(), String(anio)); return K.imagen(c, en);
}
/** La barra del ícono, y la firma al pie de cada imagen. g dibuja en 1080 de ancho. */
export function barrita(g, x, y, e, c) { g.save(); g.translate(x, y); g.scale(e, e); g.fillStyle = c; for (const [a, b, w, h] of [[0, 0, 40, 150], [50, 30, 28, 90], [78, 63, 184, 24], [262, 30, 28, 90], [300, 0, 40, 150]]) g.fillRect(a, b - 75, w, h); g.restore(); }
