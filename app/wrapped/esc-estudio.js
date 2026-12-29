/* El estudio de la marca: un fondo sin fin de un color, un sol duro y los discos. Portada, resumen y juntos. */
import { V, pon } from './cine.js';
import { suelo } from './mallas.js';
import { DISCO, mallaDisco, TINTE } from './disco.js';
const SOL = V.n([-.62, .78, .5]);
const CIELO = `
vec3 fondoDe(vec3 d){return e1.rgb*mix(1.02,.80,smoothstep(-.1,.75,d.y));}
vec3 ambiente(vec3 n,vec3 p){return mix(e1.rgb*.5+vec3(.04),vec3(.46,.47,.50),n.y*.5+.5)*.6;}
vec3 reflejo(vec3 r,float g,vec3 p){float b=mix(.02,.22,g);vec3 c=mix(e1.rgb*.22,vec3(.20,.21,.24),smoothstep(-.2,.8,r.y));c+=vec3(2.6,2.55,2.4)*(1.-smoothstep(-b,b,max(abs(r.x+.25)-.34,abs(r.y-.62)-.13)));c+=vec3(1.7)*(1.-smoothstep(-b,b,max(abs(r.x-.78)-.05,abs(r.y-.1)-.6)));return c;}
float luzEn(vec3 p){return 1.;}
vec3 niebla(vec3 c,vec3 p){float l=length(p.xz-e0.xy);return p.y<.004?mix(c,fondoDe(normalize(p-ojo)),smoothstep(e0.z*.45,e0.z,l)):c;}`;
const PISO = `void superficie(inout S s){float a=rui(vec3(s.p.xz*160.,1.));s.alb=e1.rgb*e0.w*(.985+.03*a);s.rug=.92;}`;
export function crearEstudio(K, letras) {
  const cielo = K.cielo(CIELO), mD = K.material(CIELO, DISCO), mP = K.material(CIELO, PISO), discos = K.lote(K.malla(mallaDisco(72)), 380), piso = K.lote(K.malla(suelo(60, 2, () => 0)), 1); pon(piso, 0, [0, 0, 0]);
  const E = { K, discos, cam: { p: [0, .5, 2], t: [0, .3, 0], fov: .5, rol: 0 }, sol: SOL, solC: [3.3, 3.1, 2.8], sombra: { c: [0, .3, 0], r: 1.4 }, cielo, lejos: 80, cerca: .05, expo: .8, bruma: .18, umbral: 1.6, velo: 0, e0: [0, 0, 5, .34], e1: [...TINTE.naranjo, 0], humo: [],
    cosas: [{ lote: discos, mat: mD, tex: letras }, { lote: piso, mat: mP, sin: true }],
    /** Un disco parado en el piso o en el aire. gira: vuelta como moneda; rueda: vuelta sobre su eje. */
    uno(i, [x, y, z], { e = 1, gira = 0, rueda = 0, cae = 0, c = 'tinta', l = 1 } = {}) { pon(discos, i, [x, y, z], [.05 * e, e, e], [rueda, -Math.PI / 2 + gira, cae], [...TINTE[c], l]); discos.n = Math.max(discos.n, i + 1); discos.sucio = true; },
    vacia() { discos.n = 0; discos.sucio = true; },
    acostado(i, [x, y, z], g, c, l = 0) { pon(discos, i, [x, y, z], [.05, 1, 1], [0, g, Math.PI / 2], [...TINTE[c], l]); } };
  /** Un disco con su cara mirando hacia n (vector unitario). */
  E.hacia = (i, p, n, e, gr, col, l) => { const a = Math.abs(n[1]) > .97 ? [1, 0, 0] : [0, 1, 0]; let u = V.n(V.c(a, n)), v = V.c(n, u); const c = Math.cos(gr), s = Math.sin(gr), y = V.m(V.x(v, c), V.x(u, s)), z = V.c(n, y), d = discos.d, o = i * 16; for (let k = 0; k < 3; k++) { d[o + k * 4] = n[k] * .075 * Math.sqrt(e); d[o + k * 4 + 1] = y[k] * e; d[o + k * 4 + 2] = z[k] * e; d[o + k * 4 + 3] = p[k]; } d[o + 12] = col[0]; d[o + 13] = col[1]; d[o + 14] = col[2]; d[o + 15] = l; };
  return E;
}
