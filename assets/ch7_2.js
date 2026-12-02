/* ch7_2.js — the numbers and pictures of page 7.2 (sharpening with the Laplacian). Loads in deno too: no DOM at load time.
   CH7.lap.F: a 6 × 6 picture with a soft dark-to-bright edge, to sharpen by hand; at(F, r, c, kind, cc): ∇²f at one pixel (4- or 8-neighbour
   kernel), g = f − c·∇²f before and after clipping to 0…255; grids(): the whole ∇²f and g (cv.Laplacian / filter2D with the default border).
   wrong(im): the old notebook's cv.filter2D(img, -1, lap8) on uint8 (every negative cut to 0); sharpen(im, kind, c): the right way;
   ONE: the one-step kernels (centre 5 or 9) whose uint8 result is already the sharpened picture.
   edge(im): steepness, overshoot and undershoot across the right edge of chip U1; patchStd(im): the noise in a flat patch inside the chip;
   gain(kind, c): how much g = f − c·∇²f multiplies independent noise, √((1 + n·c)² + n·c²) for n neighbours. */
(function (global) {
'use strict';
const CH = global.CH7 = global.CH7 || {};
const IP = global.IP;
const L = CH.lap = {};

/* ---------- the 6 × 6 picture: dark on the left, a soft edge, bright on the right ---------- */
L.F = [[40, 40, 45, 120, 200, 200], [40, 40, 50, 130, 200, 200], [40, 40, 60, 140, 210, 200], [40, 45, 60, 150, 220, 210], [40, 40, 55, 140, 210, 200], [40, 40, 50, 130, 200, 200]];
L.KER = { 4: IP.LAP[1], 8: IP.LAP8 };
L.ONE = { 4: [[0, -1, 0], [-1, 5, -1], [0, -1, 0]], 8: [[-1, -1, -1], [-1, 9, -1], [-1, -1, -1]] };
/* the asked pixels: (2, 2) on the dark side of the edge and (2, 4) on the bright side, 4-neighbour kernel, c = 1 */
L.ASK = [{ r: 2, c: 2 }, { r: 2, c: 4 }];
/* one pixel: the 3 × 3 window, ∇²f (kernel sum), g before clipping and after */
L.at = (F, r, c, kind = 4, cc = 1) => { const im = Array.isArray(F) ? IP.fromRows(F) : F, win = IP.window(im, r, c, 3, 'reflect101'), K = L.KER[kind];
  let lap = 0; win.forEach((row, j) => row.forEach((v, i) => { lap += v * K[j][i]; })); const f = win[1][1], raw = f - cc * lap;
  return { win, f, lap, raw, g: Math.max(0, Math.min(255, IP.rint(raw))) }; };
/* the whole small picture: ∇²f (float rows) and g (uint8 rows) */
L.lapF = (im, kind = 4) => kind === 8 ? IP.filterFI(im, IP.LAP8) : IP.Laplacian(im, 1);
L.sharpen = (im, kind = 4, cc = 1) => { const Lp = L.lapF(im, kind), o = IP.img(im.w, im.h); for (let i = 0; i < o.d.length; i++) o.d[i] = Math.max(0, Math.min(255, IP.rint(im.d[i] - cc * Lp.f[i]))); return o; };
L.grids = (kind = 4, cc = 1) => { const im = IP.fromRows(L.F), Lp = L.lapF(im, kind), g = L.sharpen(im, kind, cc); return { lap: Array.from({ length: 6 }, (_, r) => Array.from(Lp.f.slice(r * 6, r * 6 + 6))), g: IP.rows(g) }; };

/* ---------- the uint8 trap on the slightly blurred board ---------- */
let BD = null, BL = null; L.board = () => BD || (BD = IP.synth.board());
L.blurred = () => BL || (BL = IP.GaussianBlur(L.board(), 7));
/* the old notebook: cv.filter2D(img, -1, [[1,1,1],[1,-8,1],[1,1,1]]) on uint8 → negatives clipped to 0, positives kept: half an edge picture */
L.wrong = im => IP.filter2D(im, IP.LAP8);
/* how much of the Laplacian the uint8 result throws away */
L.counts = im => { const Lp = IP.filterFI(im, IP.LAP8), w = L.wrong(im); let neg = 0, pos = 0, zero = 0; const n = im.d.length;
  for (let i = 0; i < n; i++) { if (Lp.f[i] < 0) neg++; else if (Lp.f[i] > 0) pos++; if (w.d[i] === 0) zero++; }
  return { n, neg, pos, zero, negShare: neg / n, zeroShare: zero / n, mean: IP.describe(w).mean, max: IP.describe(w).max }; };
/* the two right ways agree: f − ∇²f clipped, and the one-step kernel with ddepth −1 */
L.oneStep = (im, kind = 4) => IP.filter2D(im, L.ONE[kind]);
L.maxDiff = (a, b) => { let m = 0; for (let i = 0; i < a.d.length; i++) m = Math.max(m, Math.abs(a.d[i] - b.d[i])); return m; };

/* ---------- strength c, 4 or 8 neighbours: steeper edges, more noise ---------- */
/* the right edge of chip U1 (dark chip | bright board at x = 110), rows 50…66 averaged, columns 100…120 */
L.EDGE = { y0: 50, y1: 66, x0: 100, x1: 121 };
L.profile = im => { const E = L.EDGE, out = []; for (let x = E.x0; x < E.x1; x++) { let s = 0; for (let y = E.y0; y <= E.y1; y++) s += im.d[y * im.w + x]; out.push(s / (E.y1 - E.y0 + 1)); } return out; };
/* steepness: the largest step between neighbouring columns; overshoot above the bright plateau, undershoot below the dark one (the plateaus of the original) */
L.edge = (im, ref = L.blurred()) => { const p = L.profile(im), q = L.profile(ref), lo = (q[0] + q[1] + q[2]) / 3, hi = (q[q.length - 1] + q[q.length - 2] + q[q.length - 3]) / 3;
  let steep = 0; for (let i = 1; i < p.length; i++) steep = Math.max(steep, p[i] - p[i - 1]);
  return { steep, over: Math.max(0, Math.max(...p) - hi), under: Math.max(0, lo - Math.min(...p)), lo, hi }; };
/* a flat patch inside chip U1, under its printed text */
L.PATCH = { x0: 88, x1: 106, y0: 62, y1: 73 };
L.patchStd = im => { const P = L.PATCH, v = []; for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0; x <= P.x1; x++) v.push(im.d[y * im.w + x]); const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length); };
/* the camera's view: the blurred board plus sensor noise σ (seeded) */
const NZ = new Map(); L.noisy = (sigma = 3) => { if (!sigma) return L.blurred(); const k = String(sigma); if (!NZ.has(k)) NZ.set(k, IP.noise.gauss(L.blurred(), sigma, 13)); return NZ.get(k); };
/* noise gain of g = f − c·∇²f: centre weight 1 + n·c, n neighbours of weight −c (independent noise) */
L.gain = (kind = 4, cc = 1) => Math.sqrt((1 + kind * cc) ** 2 + kind * cc * cc);
/* the asked numbers: noise σ 3 in a flat area, c = 1: 4-neighbour √29 · 3 = 16.16, 8-neighbour √89 · 3 = 28.30 */
L.NOISE = { sigma: 3 };
/* the same measured on a flat gray 128 with noise σ (200 × 120, seed 3, the border columns and rows left out): the noise σ before and after */
const FG = new Map(); L.flatGain = (kind = 4, cc = 1, sigma = 3) => { const k = `${kind}|${cc}|${sigma}`; if (FG.has(k)) return FG.get(k);
  const f = IP.img(200, 120); f.d.fill(128); const g = IP.noise.gauss(f, sigma, 3), s = L.sharpen(g, kind, cc), sd = im => { const v = []; for (let y = 2; y < 118; y++) for (let x = 2; x < 198; x++) v.push(im.d[y * 200 + x]); const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length); };
  const r = { before: sd(g), after: sd(s) }; FG.set(k, r); return r; };

/* ---------- the intro figure: a 1-D ramp edge, its second difference and the sharpened row ---------- */
L.ROW = [40, 40, 40, 40, 60, 100, 140, 160, 160, 160, 160];
L.row2 = f => f.map((v, x) => x > 0 && x + 1 < f.length ? f[x + 1] + f[x - 1] - 2 * v : 0);
L.rowSharp = f => { const d = L.row2(f); return f.map((v, x) => v - d[x]); };
})(typeof window !== 'undefined' ? window : globalThis);
