/* ch7_1.js — the numbers and pictures of page 7.1 (image derivatives). Loads in deno too: no DOM at load time.
   CH7.der.F: a 1-D brightness profile with a ramp, a single bright point and a step (new numbers, after Gonzalez fig. 3.44);
   d1(f): first derivative f(x + 1) − f(x) (Gonzalez eq. 3-48); d2(f): second derivative f(x + 1) + f(x − 1) − 2f(x) (eq. 3-49);
   EDGE: a row across the right edge of chip U1 on the blurred board (a ramp in a real picture) and its zero crossing;
   noise: how much a derivative amplifies independent noise (√2 for f′, √6 for f″). */
(function (global) {
'use strict';
const CH = global.CH7 = global.CH7 || {};
const IP = global.IP;
const D = CH.der = {};

/* ---------- the profile: flat 60, a ramp down to 20, flat, one bright point (90), flat, a step up to 70 ---------- */
D.F = [60, 60, 50, 40, 30, 20, 20, 20, 20, 90, 20, 20, 20, 20, 70, 70, 70, 70];
D.PARTS = [{ a: 1, b: 5, th: 'ramp', en: 'ramp' }, { a: 9, b: 9, th: 'จุด', en: 'point' }, { a: 13, b: 14, th: 'step', en: 'step' }];
/* first and second derivatives; null where the neighbours they need are missing (the ends) */
D.d1 = f => f.map((v, x) => x + 1 < f.length ? f[x + 1] - v : null);
D.d2 = f => f.map((v, x) => x > 0 && x + 1 < f.length ? f[x + 1] + f[x - 1] - 2 * v : null);
/* the asked values: f′(3) on the ramp, f″(5) at the foot of the ramp, f″(9) at the point */
D.ASK = { d1x: 3, d2a: 5, d2b: 9 };
/* where the second derivative changes sign between neighbours with a large swing: [x, x + 1] pairs */
D.zeroCross = (f2, min = 1) => { const out = []; for (let x = 0; x + 1 < f2.length; x++) { const a = f2[x], b = f2[x + 1]; if (a === null || b === null) continue; if (a * b < 0 && Math.abs(a - b) >= min) out.push([x, x + 1]); } return out; };

/* ---------- a real edge: the board blurred (a soft ramp), row 58 across the right edge of chip U1 ---------- */
let BD = null, BL = null; D.board = () => BD || (BD = IP.synth.board());
D.blurred = () => BL || (BL = IP.GaussianBlur(D.board(), 7));
D.EDGE = { row: 58, x0: 100, x1: 121 };
D.row = (im, r = D.EDGE.row, x0 = D.EDGE.x0, x1 = D.EDGE.x1) => Array.from({ length: x1 - x0 }, (_, i) => im.d[r * im.w + x0 + i]);
/* first and second derivative pictures along x as float pictures (forward difference and [1, −2, 1]); the last column(s) left 0 */
D.dxF = im => { const o = IP.fimg(im.w, im.h); for (let y = 0; y < im.h; y++) for (let x = 0; x + 1 < im.w; x++) o.f[y * im.w + x] = im.d[y * im.w + x + 1] - im.d[y * im.w + x]; return o; };
D.d2xF = im => { const o = IP.fimg(im.w, im.h); for (let y = 0; y < im.h; y++) for (let x = 1; x + 1 < im.w; x++) o.f[y * im.w + x] = im.d[y * im.w + x + 1] + im.d[y * im.w + x - 1] - 2 * im.d[y * im.w + x]; return o; };
D.std = F => { let s = 0, s2 = 0, n = 0; for (const v of F.f) { s += v; s2 += v * v; n++; } const m = s / n; return Math.sqrt(s2 / n - m * m); };
/* derivatives of pure noise: a flat 128 with Gaussian noise σ (seed 3); std of the noise, of f′ and of f″ along x (inside columns only) */
/* the std of a derivative picture over the columns where both f′ and f″ are defined (x = 1 … w − 3) */
D.insideStd = F => { const o = []; for (let y = 0; y < F.h; y++) for (let x = 1; x < F.w - 2; x++) o.push(F.f[y * F.w + x]); return D.std(IP.fimg(o.length, 1, Float64Array.from(o))); };
D.noise = (sigma, w = 200, h = 120) => { const f = IP.img(w, h); f.d.fill(128); const g = IP.noise.gauss(f, sigma, 3), a = D.dxF(g), b = D.d2xF(g);
  return { g, f: IP.describe(g).std, d1: D.insideStd(a), d2: D.insideStd(b) }; };
D.GAIN = { d1: Math.SQRT2, d2: Math.sqrt(6) };
})(typeof window !== 'undefined' ? window : globalThis);
