import { ESCULPIDAS } from './mallas.js';
/* La parte pesada de una forma: distancia, inflado y muestras. Sin DOM, para correr en un hilo aparte. */
const NC = 512, CAJA = 112;
const azar = s => () => (s = Math.imul(s ^ s >>> 15, s | 1), s ^= s + Math.imul(s ^ s >>> 7, s | 61), ((s ^ s >>> 14) >>> 0) / 4294967296);
function edt(m, n) { // distancia exacta al cuadrado (Felzenszwalb)
  const f = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1), g = new Float32Array(m.length), INF = 1e12;
  const una = (src, o, p, dst) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 0; q < n; q++) f[q] = src[o + q * p]; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; dst[o + q * p] = d * d + f[v[k]]; } };
  for (let x = 0; x < n; x++) una(m, x, n, g); for (let y = 0; y < n; y++) una(g, y * n, 1, g); return g;
}
function poisson(mas, n, cel, u0, it) { // laplaciano u = -4: un círculo de radio R queda como media esfera
  const u = u0 || new Float32Array(n * n), w = u0 ? 1.6 : 1.93, b = 4 * cel * cel; for (let k = 0; k < it; k++) for (let c = 0; c < 2; c++) for (let y = 1; y < n - 1; y++) for (let x = 1 + ((y + c) & 1), i = y * n + x; x < n - 1; x += 2, i += 2) if (mas[i]) u[i] += w * ((u[i - 1] + u[i + 1] + u[i - n] + u[i + n] + b) / 4 - u[i]); return u;
}
const doble = (u, n) => { const m = n * 2, r = new Float32Array(m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) r[y * m + x] = u[(y >> 1) * n + (x >> 1)]; return r; };
const baja = (a, n, f) => { const m = n / f, r = new Float32Array(m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { let s = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) s += a[(y * f + j) * n + x * f + i]; r[y * m + x] = s / f / f; } return r; };
const bin = a => a.map(x => x > .5 ? 1 : 0), inflar = (a512, N) => { let u = poisson(bin(baja(a512, NC, 4)), 128, CAJA / 128, null, 170); u = poisson(bin(baja(a512, NC, 2)), 256, CAJA / 256, doble(u, 128), 24); return N === 512 ? poisson(bin(a512), 512, CAJA / 512, doble(u, 256), 12) : u; };
const suaviza = (a, n) => { const r = a.slice(); for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = y * n + x; r[i] = (a[i] * 4 + (a[i - 1] + a[i + 1] + a[i - n] + a[i + n]) * 2 + a[i - n - 1] + a[i - n + 1] + a[i + n - 1] + a[i + n + 1]) / 16; } return r; };

const alfa = im => { const a = new Float32Array(NC * NC); for (let i = 0; i < a.length; i++) a[i] = im[i * 4 + 3] / 255; return a; };
/** El color se corre hacia afuera del dibujo, para que el borde inflado no quede oscuro. */
function sangra(im, N) { const f = NC / N, o = new Float32Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let r = 0, g = 0, b = 0, a = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const k = ((y * f + j) * NC + x * f + i) * 4, q = im[k + 3]; r += im[k] * q; g += im[k + 1] * q; b += im[k + 2] * q; a += q; } const k = (y * N + x) * 4, z = 255 * f * f; o[k] = r / z; o[k + 1] = g / z; o[k + 2] = b / z; o[k + 3] = a / z; }
  const base = o.slice(); let faltan = []; for (let i = 0; i < N * N; i++) if (o[i * 4 + 3] < .996) faltan.push(i);
  for (const r of [2, 4, 8, 16, 30].map(x => x * N / 256)) for (let q = 0; q < 12; q++) { const dx = Math.round(Math.cos(q * Math.PI / 6) * r), dy = Math.round(Math.sin(q * Math.PI / 6) * r), sig = []; for (const i of faltan) { const x = i % N - dx, y = (i / N | 0) - dy; if (x >= 0 && y >= 0 && x < N && y < N) { const s = (y * N + x) * 4, k = i * 4, w = 1 - o[k + 3]; if (base[s + 3] > 0) { o[k] += base[s] * w; o[k + 1] += base[s + 1] * w; o[k + 2] += base[s + 2] * w; o[k + 3] += base[s + 3] * w; } } if (o[i * 4 + 3] < .996) sig.push(i); } faltan = sig; }
  const c = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const a = o[i * 4 + 3]; if (a > .004) { for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.min(255, o[i * 4 + k] / a + .5); c[i * 4 + 3] = a * 255; } } return c; }
export function calcula({ im, rel, N, puntos, grano }) {
  const al = alfa(im), col = sangra(im, N);
  const din = edt(al.map(x => x > .5 ? 1e12 : 0), NC), dout = edt(al.map(x => x > .5 ? 0 : 1e12), NC), cel = CAJA / NC, d5 = new Float32Array(NC * NC); for (let i = 0; i < d5.length; i++) d5[i] = (Math.sqrt(din[i]) - Math.sqrt(dout[i])) * cel;
  const d6 = suaviza(suaviza(d5, NC), NC), D = N === 512 ? suaviza(d6, NC) : suaviza(baja(d6, NC, 2), N); let U = inflar(al, N);
  for (const [r, k] of rel) { const u2 = inflar(alfa(r), N); for (let i = 0; i < U.length; i++) U[i] += D[i] > .3 ? u2[i] * k : 0; } if (rel.length) for (let k = 0; k < 3; k++) U = suaviza(U, N);
  let G = new Float32Array(N * N), v = new Uint8Array(N * N); const mn = 1.6 * CAJA / N; for (let i = 0; i < G.length; i++) if (D[i] > mn) { G[i] = U[i] / D[i]; v[i] = 1; }
  for (let k = 0; k < 16; k++) { const G2 = G.slice(), v2 = v.slice(); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (v[i]) continue; let s = 0, m = 0; for (const j of [i - 1, i + 1, i - N, i + N, i - N - 1, i - N + 1, i + N - 1, i + N + 1]) if (v[j]) { s += G[j]; m++; } if (m) { G2[i] = s / m; v2[i] = 1; } } G = G2; v = v2; }
  const S = new Float32Array(N * N * 4); for (let i = 0; i < G.length; i++) { S[i * 4] = D[i]; S[i * 4 + 1] = v[i] ? G[i] : 3; S[i * 4 + 2] = U[i]; }
  const pts = [], rn = azar(grano), dent = []; for (let i = 0; i < N * N; i++) if (D[i] > .7) dent.push(i);
  for (let k = 0; k < puntos && dent.length; k++) { const i = dent[Math.floor((k + rn()) / puntos * dent.length)]; pts.push([(i % N + .5) / N * CAJA - CAJA / 2, (Math.floor(i / N) + .5) / N * CAJA - CAJA / 2, col[i * 4] / 255, col[i * 4 + 1] / 255, col[i * 4 + 2] / 255]); }
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(rn() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  let x0 = N, y0 = N, x1 = 0, y1 = 0; for (let i = 0; i < N * N; i++) if (D[i] > -.5) { const x = i % N, y = i / N | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } const u = q => q / N * CAJA - CAJA / 2;
  return { S, C: col, pts, caja: [u(x0), u(y0), u(x1 + 1), u(y1 + 1)] };
}
if (typeof document === 'undefined') self.onmessage = e => { if (e.data.malla) { const m = ESCULPIDAS[e.data.malla](); return self.postMessage({ malla: e.data.malla, m }, [m.p.buffer, m.n.buffer, m.c.buffer, m.i.buffer]); } const r = calcula(e.data); self.postMessage({ id: e.data.id, ...r }, [r.S.buffer, r.C.buffer]); };
