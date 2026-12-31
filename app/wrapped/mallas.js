/* Mallas sólidas hechas con fórmulas: volúmenes esculpidos (superficie de una distancia) y torno. Sin DOM: corre en el hilo aparte. */
const mn = Math.min, mx = Math.max, ab = Math.abs, lar = Math.hypot, lim = (x, a, b) => x < a ? a : x > b ? b : x;
const une = (a, b, k) => { const h = mx(k - ab(a - b), 0) / k; return mn(a, b) - h * h * k * .25; }, saca = (a, b, k) => -une(-a, b, k);
const caja = (x, y, z, a, b, c, r) => { const X = ab(x) - a + r, Y = ab(y) - b + r, Z = ab(z) - c + r; return lar(mx(X, 0), mx(Y, 0), mx(Z, 0)) + mn(mx(X, Y, Z), 0) - r; };
const huevo = (x, y, z, a, b, c) => { const k = lar(x / a, y / b, z / c), q = lar(x / a / a, y / b / b, z / c / c); return q < 1e-6 ? -mn(a, b, c) : k * (k - 1) / q; };
const palo = (x, y, z, ax, ay, az, bx, by, bz, r1, r2 = r1) => { const ux = bx - ax, uy = by - ay, uz = bz - az, t = lim(((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1); return lar(x - ax - ux * t, y - ay - uy * t, z - az - uz * t) - r1 - (r2 - r1) * t; };
const ruido = (x, y, z) => Math.sin(x * 3.1 + Math.sin(y * 2.3) * 1.7) * Math.sin(y * 2.7 + Math.sin(z * 3.3) * 1.3) * Math.sin(z * 2.9 + Math.sin(x * 2.1) * 1.9);

/** Moai entero, mirando a +z. Mide 4,3 de alto y parte bajo el suelo. */
function moai(x, y, z) { const X = ab(x); // simétrico
  const ty = (y - 3.05) / 1.1, inc = z + (y - 2.6) * .07; // la cabeza se va un poco hacia atrás
  let d = caja(x * (1 + ty * .1), y - 3.1, inc + .02, .53, 1.12, .5, .2);
  d = une(d, caja(x, y - 2.28, inc - .12, .47, .26, .46, .2), .22); // mandíbula
  d = saca(d, huevo(X - .56, y - 2.72, inc - .5, .2, .42, .3), .16); // mejillas hundidas
  d = une(d, caja(x, y - 3.52 + X * X * .22, inc - .48, .5, .115, .2, .09), .1); // ceja
  d = saca(d, huevo(X - .27, y - 3.27, inc - .74, .235, .16, .26), .06); // cuencas
  const n = lim((3.5 - y) / .85, 0, 1); d = une(d, caja(x, y - 3.1, inc - .55 - n * .15, .085 + n * .075, .44, .17, .06), .07); // nariz
  d = une(d, huevo(X - .125, y - 2.7, inc - .73, .1, .1, .13), .06); d = saca(d, huevo(X - .09, y - 2.62, inc - .84, .05, .05, .08), .03);
  d = une(d, caja(x, y - 2.475 + X * .12, inc - .56, .255, .045, .13, .04), .05); d = une(d, caja(x, y - 2.365 + X * .08, inc - .56, .23, .045, .13, .04), .035); d = saca(d, caja(x, y - 2.42 + X * .1, inc - .72, .25, .014, .08, .01), .02); // labios
  d = une(d, huevo(x, y - 2.17, inc - .5, .3, .15, .2), .1); // mentón
  d = une(d, caja(X - .56, y - 3.02, inc + .06, .075, .62, .15, .06), .05); d = saca(d, caja(X - .64, y - 3.15, inc + .02, .03, .36, .07, .03), .04); d = une(d, huevo(X - .58, y - 2.42, inc + .05, .075, .17, .12), .05); // orejas
  d = une(d, caja(x, y - 1.75, z + .05, .42, .45, .36, .2), .28); // cuello
  const c = 1 - lim((y - .2) / 1.9, 0, 1) * .06; let t = caja(x * c, y - .72, z + .04, .86, 1.12, .46, .34); t = une(t, huevo(x, y - .65, z - .22, .55, .62, .36), .3); // tronco y vientre
  t = une(t, palo(X, y, z, .84, 1.55, 0, .9, .62, .12, .2, .16), .1); t = une(t, palo(X, y, z, .9, .62, .12, .24, .42, .52, .14, .085), .08); // brazos y manos
  t = saca(t, huevo(x, y - 1.45, z - .52, .07, .4, .05), .08); d = une(d, t, .2);
  return d + ruido(x * 2.2, y * 2.2, z * 2.2) * .016 + ruido(x * 6 + 4, y * 5, z * 6) * .006; }
/** Atleta: cabeza y tronco. Brazos y piernas van aparte, para que se doblen. */
function atleta(x, y, z) { const X = ab(x); let d = huevo(x, y - .78, z - .02, .105, .135, .12); d = une(d, palo(x, y, z, 0, .6, 0, 0, .7, 0, .06), .05); // cabeza y cuello
  let t = huevo(x, y - .4, z, .215, .2, .12); t = une(t, huevo(X - .12, y - .44, z - .06, .12, .09, .075), .05); t = une(t, huevo(X - .17, y - .5, z + .04, .12, .11, .09), .08); // pecho y espalda
  t = une(t, huevo(x, y - .12, z, .145, .25, .1), .1); t = une(t, huevo(X - .2, y - .53, z, .09, .09, .09), .05); t = saca(t, palo(x, y, z, 0, .1, -.125, 0, .5, -.15, .02), .04); // cintura, hombros, columna
  t = une(t, huevo(X - .075, y + .1, z + .03, .11, .13, .12), .07); d = une(d, t, .06); // glúteos
  return d; }
const brazo = (x, y, z) => une(une(palo(x, y, z, 0, 0, 0, 0, 1, 0, .17, .12), huevo(x, y - .38, z - .05, .2, .3, .19), .1), huevo(x, y - .02, z, .19, .2, .19), .1);

/** Superficie de una distancia (redes de superficie), con normales y sombra de rincón por punto. */
function esculpe(f, [x0, y0, z0], [x1, y1, z1], h, amb = .3) {
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, D = new Float32Array(nx * ny * nz), at = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[at(i, j, k)] = f(x0 + i * h, y0 + j * h, z0 + k * h);
  const id = new Int32Array(D.length).fill(-1), P = [], N = [], C = [], I = [], e = h * .5;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let sx = 0, sy = 0, sz = 0, n = 0, m = 0; const v = q => D[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; for (let q = 0; q < 8; q++) if (v(q) < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) { if (q & b) continue; const a = v(q), c = v(q | b); if (a < 0 === c < 0) continue; const t = a / (a - c); sx += (q & 1) + (b === 1 ? t : 0); sy += (q >> 1 & 1) + (b === 2 ? t : 0); sz += (q >> 2) + (b === 4 ? t : 0); n++; }
    const x = x0 + (i + sx / n) * h, y = y0 + (j + sy / n) * h, z = z0 + (k + sz / n) * h; let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e); const l = lar(a, b, c) || 1; a /= l; b /= l; c /= l;
    let oc = 0; for (const [q, w] of [[.12, 1], [.3, .8], [.6, .5]]) { const r = q * amb / .3; oc += mx(0, 1 - f(x + a * r, y + b * r, z + c * r) / r) * w; }
    id[at(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(a, b, c); C.push(1 - lim(oc / 1.9, 0, .85)); }
  const cara = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = D[at(i, j, k)] < 0; if (a !== D[at(i + 1, j, k)] < 0) cara(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], a); if (a !== D[at(i, j + 1, k)] < 0) cara(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], a); if (a !== D[at(i, j, k + 1)] < 0) cara(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], a); }
  return { p: new Float32Array(P), n: new Float32Array(N), c: new Float32Array(C), i: new Uint32Array(I) }; }

/** Torno alrededor del eje x. perfil: [[x, radio, rincón?]]; las esquinas quedan vivas. */
export function torno(perfil, lados = 48) { const P = [], N = [], C = [], I = []; for (let s = 0; s < perfil.length - 1; s++) { const [x0, r0, a0 = 1] = perfil[s], [x1, r1, a1 = 1] = perfil[s + 1], l = lar(x1 - x0, r1 - r0); if (l < 1e-6) continue; const nx = -(r1 - r0) / l, nr = (x1 - x0) / l, b = P.length / 3; for (let k = 0; k <= lados; k++) { const a = k / lados * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); P.push(x0, r0 * c, r0 * q, x1, r1 * c, r1 * q); N.push(nx, nr * c, nr * q, nx, nr * c, nr * q); C.push(a0, a1); if (k < lados) { const v = b + k * 2; I.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); } } } return { p: new Float32Array(P), n: new Float32Array(N), c: new Float32Array(C), i: new Uint32Array(I) }; }
/** Vara de 1 de largo sobre el eje y, para cuerdas y tubos entre dos puntos. */
export function vara(lados = 12) { const m = torno([[0, 0], [0, 1], [1, 1], [1, 0]], lados), g = a => { for (let i = 0; i < a.length; i += 3) { const x = a[i]; a[i] = -a[i + 1]; a[i + 1] = x; } }; g(m.p); g(m.n); return m; }
export function cubo() { const P = [], N = [], C = [], I = []; for (let e = 0; e < 3; e++) for (const s of [-1, 1]) { const b = P.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[e] = s; q[(e + 1) % 3] = u; q[(e + 2) % 3] = v; P.push(...q.map(x => x * .5)); const n = [0, 0, 0]; n[e] = s; N.push(...n); C.push(1); } s > 0 ? I.push(b, b + 1, b + 2, b, b + 2, b + 3) : I.push(b, b + 2, b + 1, b, b + 3, b + 2); } return { p: new Float32Array(P), n: new Float32Array(N), c: new Float32Array(C), i: new Uint32Array(I) }; }
/** Suelo de cuadrícula que se apreta hacia el centro. alto(x, z) da la altura. */
export function suelo(lado, n, alto, k = 1) { const P = [], N = [], C = [], I = [], q = t => Math.sign(t) * Math.pow(ab(t), k) * lado, e = .05; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = q(i / n * 2 - 1), z = q(j / n * 2 - 1), y = alto(x, z), a = (alto(x - e, z) - alto(x + e, z)) / (2 * e), c = (alto(x, z - e) - alto(x, z + e)) / (2 * e), l = lar(a, 1, c); P.push(x, y, z); N.push(a / l, 1 / l, c / l); C.push(1); if (i < n && j < n) { const v = j * (n + 1) + i; I.push(v, v + n + 1, v + 1, v + 1, v + n + 1, v + n + 2); } } return { p: new Float32Array(P), n: new Float32Array(N), c: new Float32Array(C), i: new Uint32Array(I) }; }
const hc = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }, rc = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let a = x - i, b = z - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (hc(i, j) * (1 - a) + hc(i + 1, j) * a) * (1 - b) + (hc(i, j + 1) * (1 - a) + hc(i + 1, j + 1) * a) * b; };
const cresta = (x, z) => { let s = 0, a = 1, f = 1; for (let i = 0; i < 6; i++) { const r = 1 - Math.abs(rc(x * f + 11 * i, z * f + 5 * i) * 2 - 1); s += r * r * a; a *= .5; f *= 2.07; } return s / 1.97; };
const altoC = (x, z) => { const d = -z, k = Math.min(1, Math.max(0, (d - 46) / 62)), q = k * k * (3 - 2 * k), v = Math.max(0, 1 - Math.abs(d - 60) / 26); return q * (4 + cresta(x * .021 + 3.1, z * .021) * 27) + v * cresta(x * .05, z * .05 + 9) * 4.5 + rc(x * .2, z * .2) * .5; };
/** La cordillera: la malla se abre hacia el fondo, así los cerros quedan finos donde se miran. */
function cordillera() { const n = 150, m = suelo(1, n, () => 0), P = m.p, N = m.n; for (let i = 0; i < P.length; i += 3) { const z = -(P[i + 2] * .5 + .5), d = 14 + (z * z * .55 - z * .45) * 170, an = 14 + d * .62, x = P[i] * an, Z = -d, e = .35; P[i] = x; P[i + 2] = Z; P[i + 1] = altoC(x, Z); const a = (altoC(x - e, Z) - altoC(x + e, Z)) / (2 * e), c = (altoC(x, Z - e) - altoC(x, Z + e)) / (2 * e), l = Math.hypot(a, 1, c); N[i] = a / l; N[i + 1] = 1 / l; N[i + 2] = c / l; }
  for (let i = 0; i < m.i.length; i += 3) { const a = m.i[i + 1]; m.i[i + 1] = m.i[i + 2]; m.i[i + 2] = a; } /* al dar vuelta la profundidad cambia el lado visible */ return m; }
export const ESCULPIDAS = {
  cerro: cordillera,
  moai: () => esculpe(moai, [-1.25, -.35, -.75], [1.25, 4.45, 1.2], .042), moaiLejos: () => esculpe(moai, [-1.25, -.35, -.75], [1.25, 4.45, 1.2], .105),
  atleta: () => esculpe(atleta, [-.42, -.36, -.36], [.42, .98, .3], .02, .1), brazo: () => esculpe(brazo, [-.3, -.3, -.3], [.3, 1.2, .3], .045, .1) };
/** Torre de vidrio de planta cuadrada con esquinas cortadas, que se afina hacia arriba. Mide 1 de alto; las caras quedan planas. */
export function torre() { const P = [], N = [], C = [], I = [], f = 40, an = h => .0785 * (1 - .06 * h - .36 * Math.pow(mx(0, h - .42) / .58, 2.1)), co = h => .012 + .03 * h, anillo = h => { const a = an(h), c = a - co(h) * (a / .0785), y = h; return [[c, y, a], [a, y, c], [a, y, -c], [c, y, -a], [-c, y, -a], [-a, y, -c], [-a, y, c], [-c, y, a]]; };
  for (let k = 0; k < f; k++) { const A = anillo(k / f), B = anillo((k + 1) / f); for (let q = 0; q < 8; q++) { const v = (q + 1) % 8, a = A[q], b = A[v], c = B[v], d = B[q], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = lar(...n), o = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let z = 0; z < 4; z++) { N.push(n[0] / l, n[1] / l, n[2] / l); C.push(1); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); } }
  const T = anillo(1), o = P.length / 3; for (const q of T) { P.push(...q); N.push(0, 1, 0); C.push(1); } for (let q = 1; q < 7; q++) I.push(o, o + q, o + q + 1); return { p: new Float32Array(P), n: new Float32Array(N), c: new Float32Array(C), i: new Uint32Array(I) }; }
