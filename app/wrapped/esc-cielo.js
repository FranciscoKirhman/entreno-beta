/* El cielo de un día entero sobre la cordillera: el sol cruza según la hora y cada entrenamiento es una estrella. */
import { V, pon } from './cine.js';
import { suelo } from './mallas.js';
const CIELO = `
vec3 aire(vec3 d){float y=max(d.y,0.),e=e0.y,dia=smoothstep(-.10,.22,e),oro=exp(-pow((e-.02)/.17,2.)),m=max(dot(d,e1.xyz),0.);
 vec3 c=mix(vec3(.022,.032,.085),vec3(.004,.008,.030),smoothstep(0.,.5,y));c=mix(c,mix(vec3(.26,.45,.78),vec3(.025,.11,.42),smoothstep(0.,.55,y)),dia);
 vec3 o=mix(vec3(1.75,.62,.17),vec3(.62,.22,.38),smoothstep(0.,.22,y));o=mix(o,vec3(.10,.10,.34),smoothstep(.16,.6,y));c=mix(c,o,oro*.88);
 c+=vec3(2.2,.95,.3)*pow(m,9.)*oro*.42+vec3(1.1,.85,.55)*pow(m,240.)*(dia+oro)*.7+vec3(.35,.3,.22)*pow(m,24.)*dia*.35;return c;}
vec3 fondoDe(vec3 d){vec3 c=aire(d);float n=e0.z;if(n>.01&&d.y>0.){vec3 q=d*190.,i=floor(q);float h=h1(i);vec3 f=fract(q)-.5;c+=vec3(1.1,1.15,1.4)*step(.988,h)*smoothstep(.42,.0,length(f))*n*(.45+.55*sin(t*2.+h*900.));float v=fbm(vec3(d.xy*vec2(3.,5.)+vec2(d.y*3.,0.),2.));c+=vec3(.05,.045,.09)*smoothstep(.42,.8,v)*n;}
 if(d.y>.01){vec2 u=d.xy/(.25+d.y);float w=fbm(vec3(u*vec2(1.3,4.5)+vec2(t*.012,0.),3.));float m=max(dot(d,e1.xyz),0.);vec3 k=mix(aire(vec3(d.x,.02,d.z))*1.15,vec3(2.6,1.3,.65),pow(m,14.)*(1.-n));c=mix(c,k,smoothstep(.5,.82,w)*.55*(1.-n*.85)*smoothstep(.0,.1,d.y));}
 c+=vec3(9.,6.4,3.6)*smoothstep(.9992,.99955,dot(d,e1.xyz))*(1.-n);return c;}
vec3 ambiente(vec3 n,vec3 p){vec3 a=aire(vec3(0.,.5,-.86)),b=aire(vec3(e1.x*.6,.05,-.8));return mix(b*.35,a*.85+b*.3,n.y*.5+.5)+vec3(.004,.006,.014);}
vec3 reflejo(vec3 r,float g,vec3 p){return aire(vec3(r.x,abs(r.y),r.z))*.5;}
float luzEn(vec3 p){return 1.;}
vec3 niebla(vec3 c,vec3 p){vec3 d=p-ojo;float l=length(d);d/=l;return mix(c,aire(vec3(d.x,.015,d.z))*.8,clamp(1.-exp(-l*.0030-exp(-max(p.y,0.)*.35)*l*.0022),0.,.9));}`;
const CERRO = `void superficie(inout S s){float a=fbm(s.p*.22),b=fbm(s.p*vec3(.9,1.6,.9)),g=rui(s.p*5.);vec3 c=mix(vec3(.10,.075,.065),vec3(.27,.20,.165),a*.8+b*.5-.1);float ni=smoothstep(9.5,14.5,s.p.y+b*5.-2.5+a*3.)*smoothstep(.36,.62,s.n.y+b*.18);c=mix(c,vec3(.86,.90,.97),ni);float va=1.-smoothstep(1.2,4.2,s.p.y);c=mix(c,vec3(.045,.06,.035)*(.6+b),va);s.n=normalize(s.n+(vec3(rui(s.p*2.3),rui(s.p*2.3+7.),rui(s.p*2.3+13.))-.5)*.55*(1.-ni*.6));s.alb=c*(.75+.4*g);s.rug=.95;
 float lu=e0.z;if(va>.05&&lu>.01){vec2 q=s.p.xz*vec2(3.6,1.5),i=floor(q);float h=h1(vec3(i,3.)),k=smoothstep(.33,.05,length(fract(q)-.5));s.emi=mix(vec3(2.6,1.25,.42),vec3(1.8,1.7,1.5),step(.7,fract(h*37.)))*step(.70,h)*k*lu*(.4+2.*fbm(vec3(s.p.xz*.16,8.)))*va*(.7+.3*sin(t*1.7+h*60.));}}`;
const hz = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }, rui = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let a = x - i, b = z - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (hz(i, j) * (1 - a) + hz(i + 1, j) * a) * (1 - b) + (hz(i, j + 1) * (1 - a) + hz(i + 1, j + 1) * a) * b; };
const cresta = (x, z) => { let s = 0, a = 1, f = 1; for (let i = 0; i < 6; i++) { const r = 1 - Math.abs(rui(x * f + 11 * i, z * f + 5 * i) * 2 - 1); s += r * r * a; a *= .5; f *= 2.07; } return s / 1.97; };
const alto = (x, z) => { const d = -z, k = Math.min(1, Math.max(0, (d - 46) / 62)), q = k * k * (3 - 2 * k), v = Math.max(0, 1 - Math.abs(d - 60) / 26); return q * (4 + cresta(x * .021 + 3.1, z * .021) * 27) + v * cresta(x * .05, z * .05 + 9) * 4.5 + rui(x * .2, z * .2) * .5; };
export const H0 = 7, H1 = 22; // las horas que caben de borde a borde
export function crearCielo(K) {
  const cielo = K.cielo(CIELO), mC = K.material(CIELO, CERRO), n = 150, m = suelo(1, n, () => 0), P = m.p, N = m.n; /* la malla se abre hacia el fondo, así los cerros quedan finos donde se miran */
  for (let i = 0; i < P.length; i += 3) { const z = -(P[i + 2] * .5 + .5), d = 14 + (z * z * .55 - z * .45) * 170, an = 14 + d * .62; const x = P[i] * an, Z = -d, e = .35; P[i] = x; P[i + 2] = Z; P[i + 1] = alto(x, Z); const a = (alto(x - e, Z) - alto(x + e, Z)) / (2 * e), c = (alto(x, Z - e) - alto(x, Z + e)) / (2 * e), l = Math.hypot(a, 1, c); N[i] = a / l; N[i + 1] = 1 / l; N[i + 2] = c / l; }
  for (let i = 0; i < m.i.length; i += 3) { const a = m.i[i + 1]; m.i[i + 1] = m.i[i + 2]; m.i[i + 2] = a; } // al dar vuelta la profundidad cambia el lado visible
  const cerro = K.lote(K.malla(m), 1); pon(cerro, 0, [0, 0, 0]);
  const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, suave = x => (x = lim(x), x * x * (3 - 2 * x)), Z = 60, X = h => (h - (H0 + H1) / 2) / (H1 - H0) * 29;
  const E = { K, cam: { p: [0, 6, 0], t: [0, 19, -Z], fov: .92, rol: 0 }, sol: [0, 1, 0], solC: [3, 3, 3], sombra: { c: [0, 6, -80], r: 70 }, cielo, lejos: 420, cerca: 1, expo: .92, bruma: .55, umbral: 1.25, velo: .3, e0: [12, 1, 0, 0], e1: [0, 1, 0, 0], humo: [], X, Z,
    cosas: [{ lote: cerro, mat: mC }],
    /** Pone el sol, la luz y el color de una hora. Devuelve dónde quedó el sol. */
    hora(h, k = 1, ox = 0, oy = 0) { const c = E.cam; c.p = [ox * 7, 6 + oy * 6 + (1 - k) * -2, 0]; c.t = [ox * -3, 21 - (1 - k) * 9, -Z]; c.fov = .92 + (1 - k) * .12; const el = Math.sin((h - 6.6) / 13.9 * Math.PI), p = [X(h), 13 + el * 17, -Z], d = V.n(V.s(p, c.p)), e = el < 0 ? el * 1.3 : el * .62, noche = suave((.1 - e) / .28), oro = Math.exp(-(((e - .04) / .2) ** 2)); E.e0 = [h, e, noche, 0]; E.e1 = [...d, 0]; const L = V.n([d.x || d[0] * 1.6, Math.max(.14, el * .8), noche > .8 ? .35 : .30 - el * .1]); E.sol = noche > .85 ? V.n([-.5, .7, .45]) : L; const f = 1 - noche; E.solC = [3.3 * f + .16 * noche, (3 * (1 - oro) + 1.35 * oro) * f + .2 * noche, (2.6 * (1 - oro) + .5 * oro) * f + .36 * noche]; E.expo = .90 - oro * f * .30 + noche * .5; return p; } };
  return E;
}
