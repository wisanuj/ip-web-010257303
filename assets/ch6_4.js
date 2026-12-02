/* ch6_4.js — the numbers and pictures of page 6.4 (median and bilateral filters). Loads in deno too: no DOM at load time.
   CH6.nl.W: the 3 × 3 window to work by hand (salt 255 and pepper 0 in it); sorted / median / mean of a window.
   CH6.nl.sp(amount): the circuit board with salt & pepper; compare(amount): PSNR of box, Gaussian and median filters on it.
   CH6.nl.weights(...): the bilateral weights around one pixel (spatial × range); w1(): one weight by the formula.
   CH6.nl.profile / edgeJump: the brightness across the right edge of chip U1, averaged over its rows, and how much of the step happens in one pixel. */
(function (global) {
'use strict';
const CH = global.CH6 = global.CH6 || {};
const IP = global.IP;
const N = CH.nl = {};

/* ---------- the median by hand ---------- */
N.W = [[10, 12, 11], [255, 13, 12], [0, 11, 14]];           /* the asked window: median 12, mean 338 / 9 = 37.6 → 38 */
N.FIG = [[20, 22, 255], [21, 19, 23], [0, 22, 24]];          /* the intro figure's window (another one): median 22, mean 406 / 9 = 45.1 */
N.sorted = win => win.flat().slice().sort((a, b) => a - b);
N.median = win => { const s = N.sorted(win); return s[(s.length - 1) >> 1]; };
N.sum = win => win.flat().reduce((a, b) => a + b, 0);
N.mean = win => N.sum(win) / win.flat().length;
/* where each value of the window goes when sorted (stable: equal values keep their order) — for the sorting animation */
N.ranks = vals => { const idx = vals.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), r = new Array(vals.length); idx.forEach(([, i], k) => { r[i] = k; }); return r; };

/* ---------- the board with salt & pepper, and the filters compared ---------- */
let BD = null; const board = () => BD || (BD = IP.synth.board());
N.board = board;
const SPC = new Map(); N.sp = (amount = 0.1) => { const k = amount.toFixed(3); if (!SPC.has(k)) SPC.set(k, IP.noise.sp(board(), amount, 7)); return SPC.get(k); };
const GNC = new Map(); N.gn = (sigma = 15) => { if (!GNC.has(sigma)) GNC.set(sigma, IP.noise.gauss(board(), sigma, 5)); return GNC.get(sigma); };
N.FILTERS = {
  none: { th: 'ไม่กรอง', en: 'no filter', f: im => im, code: 'out = noisy' },
  box3: { th: 'ค่าเฉลี่ย 3 × 3', en: 'box 3 × 3', f: im => IP.blur(im, 3), code: 'out = cv.blur(noisy, (3, 3))' },
  gauss5: { th: 'Gaussian 5 × 5', en: 'Gaussian 5 × 5', f: im => IP.GaussianBlur(im, 5), code: 'out = cv.GaussianBlur(noisy, (5, 5), 0)' },
  med3: { th: 'median 3 × 3', en: 'median 3 × 3', f: im => IP.medianBlur(im, 3), code: 'out = cv.medianBlur(noisy, 3)' },
  med5: { th: 'median 5 × 5', en: 'median 5 × 5', f: im => IP.medianBlur(im, 5), code: 'out = cv.medianBlur(noisy, 5)' } };
/* PSNR of every filter on the board with salt & pepper of this amount */
N.compare = (amount = 0.1) => { const C = board(), sp = N.sp(amount), out = {}; for (const [k, F] of Object.entries(N.FILTERS)) { const r = F.f(sp); out[k] = { img: r, psnr: IP.psnr(C, r) }; } return out; };
/* one salt dot on a flat 100: what a 3 × 3 box makes of it (each of the 9 windows that hold it: (8·100 + 255) / 9) and what the median makes of it */
N.dot = { flat: 100, box: (8 * 100 + 255) / 9, median: 100 };
/* how many noise pixels a 3 × 3 window may hold before the median breaks: fewer than half of 9 */
N.maxNoise = k => (k * k - 1) / 2;

/* ---------- the bilateral filter ---------- */
/* one weight: a neighbour r pixels away whose value differs by dv */
N.w1 = (r, dv, sc, ss) => ({ ws: Math.exp(-r * r / (2 * ss * ss)), wr: Math.exp(-dv * dv / (2 * sc * sc)), w: Math.exp(-r * r / (2 * ss * ss)) * Math.exp(-dv * dv / (2 * sc * sc)) });
/* the weights OpenCV's bilateralFilter gives the neighbours of (r, c): radius d/2 (d ≤ 0: round(1.5σs)), a round window; rows of { v, ws, wr, w } (null outside the circle) */
N.weights = (im, r, c, d, sc, ss) => { const R = Math.max(1, d <= 0 ? Math.round(ss * 1.5) : d >> 1), B = IP.BORDER.reflect101, v0 = im.d[r * im.w + c], rows = [];
  for (let j = -R; j <= R; j++) { const row = []; for (let i = -R; i <= R; i++) { const q = Math.sqrt(i * i + j * j); if (q > R) { row.push(null); continue; }
      const v = im.d[B(r + j, im.h) * im.w + B(c + i, im.w)], o = N.w1(q, Math.abs(v - v0), sc, ss); row.push({ v, ...o }); } rows.push(row); }
  return { R, v0, rows, n: rows.flat().filter(Boolean).length }; };
/* the result at (r, c) worked from those weights: Σ w·v / Σ w */
N.bilAt = W => { let s = 0, t = 0; W.rows.flat().forEach(o => { if (o) { s += o.w * o.v; t += o.w; } }); return s / t; };
/* chip U1 spans x 37…109, y 41…75: its right edge is at x = 110 (dark chip | bright board) */
N.EDGE = { y0: 46, y1: 70, x0: 100, x1: 120, row: 58, col: 110 };
N.profile = im => { const E = N.EDGE, out = []; for (let x = E.x0; x < E.x1; x++) { let s = 0; for (let y = E.y0; y <= E.y1; y++) s += im.d[y * im.w + x]; out.push(s / (E.y1 - E.y0 + 1)); } return out; };
/* how sharp a dark-to-bright step is: the largest jump between neighbouring columns, as a fraction of the whole step (clean edge ≈ 1) */
N.edgeJump = p => { const lo = (p[0] + p[1] + p[2] + p[3]) / 4, hi = p.slice(-4).reduce((a, b) => a + b, 0) / 4; let m = 0; for (let i = 1; i < p.length; i++) m = Math.max(m, p[i] - p[i - 1]); return m / (hi - lo); };
/* Gaussian blur and bilateral on the board with Gaussian noise, side by side */
N.smooth = (sigma = 15, d = 5, sc = 30, ss = 3) => { const C = board(), g = N.gn(sigma), gb = IP.GaussianBlur(g, 5), bl = IP.bilateralFilter(g, d, sc, ss);
  return { noisy: g, gb, bl, psnr: { noisy: IP.psnr(C, g), gb: IP.psnr(C, gb), bl: IP.psnr(C, bl) }, jump: { clean: N.edgeJump(N.profile(C)), noisy: N.edgeJump(N.profile(g)), gb: N.edgeJump(N.profile(gb)), bl: N.edgeJump(N.profile(bl)) } }; };
/* pictures one above the other (for a 2 × 2 figure: two montages stacked) */
N.vstack = (a, b, gap = 10, bg = 255) => { const w = Math.max(a.w, b.w), o = IP.img(w, a.h + gap + b.h); o.d.fill(bg);
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) o.d[y * w + x] = a.d[y * a.w + x];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) o.d[(a.h + gap + y) * w + x] = b.d[y * b.w + x]; return o; };
})(typeof window !== 'undefined' ? window : globalThis);
