/* ch7_4.js — the numbers and pictures of page 7.4 (the gradient, Sobel and Canny). Loads in deno too: no DOM at load time.
   CH7.edge.W: a 3 × 3 neighbourhood across a diagonal edge (Sobel by hand: gx 480, gy 360, |∇f| 600, |gx| + |gy| 840, 36.87°);
   sobelAt(W): the hand method; ROW: magnitudes along a row across an edge (non-maximum suppression keeps x = 2);
   HYST: a small map after non-maximum suppression with T_low 100, T_high 200 (hysteresis keeps 4 pixels);
   run(σ, k, low, high, L2): the board with noise σ, GaussianBlur k, cv.Canny — edge pixels, false edges on flat areas, true edges found. */
(function (global) {
'use strict';
const CH = global.CH7 = global.CH7 || {};
const IP = global.IP;
const E = CH.edge = {};

/* ---------- Sobel by hand ---------- */
E.W = [[20, 40, 80], [30, 110, 180], [40, 170, 160]];
E.KX = IP.outer([1, 2, 1], [-1, 0, 1]);   /* [[−1, 0, 1], [−2, 0, 2], [−1, 0, 1]]: right column minus left, weights 1 2 1 */
E.KY = IP.outer([-1, 0, 1], [1, 2, 1]);   /* [[−1, −2, −1], [0, 0, 0], [1, 2, 1]]: bottom row minus top (image y points down) */
E.deg = (gy, gx) => { let a = Math.atan2(gy, gx) * 180 / Math.PI; if (a < 0) a += 360; return a; };
E.sobelAt = W => { let gx = 0, gy = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { gx += E.KX[j][i] * W[j][i]; gy += E.KY[j][i] * W[j][i]; }
  return { gx, gy, mag: Math.hypot(gx, gy), l1: Math.abs(gx) + Math.abs(gy), ang: E.deg(gy, gx) }; };
/* the sector non-maximum suppression uses (directions taken modulo 180°): 0 = left/right, 45 = up-left/down-right, 90 = up/down, 135 = up-right/down-left (y down) */
E.sector = a => { const b = ((a % 180) + 180) % 180; return b < 22.5 || b >= 157.5 ? 0 : b < 67.5 ? 45 : b < 112.5 ? 90 : 135; };
E.SECTOR = { 0: ['ซ้ายและขวา', 'left and right'], 45: ['บนซ้ายและล่างขวา', 'up-left and down-right'], 90: ['บนและล่าง', 'above and below'], 135: ['บนขวาและล่างซ้าย', 'up-right and down-left'] };

/* ---------- non-maximum suppression along one row (gradient pointing along the row): OpenCV keeps m > left and m ≥ right ---------- */
E.ROW = [40, 180, 420, 390, 150, 30];
E.nmsRow = r => r.map((m, x) => m > (x > 0 ? r[x - 1] : 0) && m >= (x + 1 < r.length ? r[x + 1] : 0) ? x : -1).filter(x => x >= 0);

/* ---------- hysteresis on a small map left after non-maximum suppression (0 = suppressed) ---------- */
E.HYST = { low: 100, high: 200, map: [[0, 0, 0, 0, 0, 0, 0, 0], [0, 260, 170, 140, 0, 0, 150, 0], [0, 0, 0, 0, 120, 0, 0, 130], [0, 0, 0, 0, 0, 0, 0, 0], [0, 80, 0, 0, 0, 0, 0, 0]] };
/* class of every cell: 'strong' (> high), 'weak' (> low, ≤ high), '' (≤ low); kept = 8-connected to a strong cell through weak ones */
E.hyst = (map = E.HYST.map, low = E.HYST.low, high = E.HYST.high) => { const H = map.length, W = map[0].length, cls = map.map(r => r.map(m => m > high ? 'strong' : m > low ? 'weak' : '')), keep = map.map(r => r.map(() => false)), st = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (cls[y][x] === 'strong') { keep[y][x] = true; st.push([y, x]); }
  while (st.length) { const [y, x] = st.pop(); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const yy = y + j, xx = x + i; if (yy < 0 || xx < 0 || yy >= H || xx >= W || keep[yy][xx] || cls[yy][xx] !== 'weak') continue; keep[yy][xx] = true; st.push([yy, xx]); } }
  let strong = 0, weak = 0, kept = 0; cls.forEach((r, y) => r.forEach((c, x) => { if (c === 'strong') strong++; if (c === 'weak') weak++; if (keep[y][x]) kept++; }));
  return { cls, keep, strong, weak, kept, dropped: strong + weak - kept }; };

/* ---------- the board: noise, blur, Canny ---------- */
let BD = null; E.board = () => BD || (BD = IP.synth.board());
const NZ = new Map(); E.noisy = (sigma = 0) => { if (!sigma) return E.board(); if (!NZ.has(sigma)) NZ.set(sigma, IP.noise.gauss(E.board(), sigma, 5)); return NZ.get(sigma); };
E.blur = (im, k) => k > 1 ? IP.GaussianBlur(im, k) : im;
/* flat areas: where the clean board, blurred 5 × 5, has |gx| + |gy| < 40, shrunk by 3 pixels (no real edge nearby) */
let FLAT = null; E.flat = () => FLAT || (FLAT = (() => { const cb = IP.GaussianBlur(E.board(), 5), gx = IP.Sobel(cb, 1, 0), gy = IP.Sobel(cb, 0, 1), m = IP.img(cb.w, cb.h);
  for (let i = 0; i < m.d.length; i++) m.d[i] = Math.abs(gx.f[i]) + Math.abs(gy.f[i]) < 40 ? 255 : 0; return IP.erode(m, 7); })());
/* the reference edges: the clean board, GaussianBlur 5, Canny 30 / 90 */
let REF = null; E.ref = () => REF || (REF = IP.Canny(IP.GaussianBlur(E.board(), 5), 30, 90).edges);
E.count = im => { let n = 0; for (const v of im.d) if (v) n++; return n; };
/* the whole pipeline: counts of edge pixels, false ones on flat areas, and the share of reference edges found within one pixel */
E.run = (sigma, k, low, high, L2 = false) => { const n = E.noisy(sigma), b = E.blur(n, k), c = IP.Canny(b, low, high, 3, L2), fl = E.flat(), R = E.ref(), W = b.w, H = b.h;
  let edges = 0, fals = 0, refN = 0, found = 0; for (let i = 0; i < W * H; i++) { if (c.edges.d[i]) { edges++; if (fl.d[i]) fals++; } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!R.d[y * W + x]) continue; refN++; let ok = false; for (let j = -1; j <= 1 && !ok; j++) for (let i = -1; i <= 1 && !ok; i++) { const yy = y + j, xx = x + i; if (yy >= 0 && xx >= 0 && yy < H && xx < W && c.edges.d[yy * W + xx]) ok = true; } if (ok) found++; }
  return { noisy: n, blur: b, c, edges, fals, found: refN ? found / refN : 0, strong: E.count(c.strong), weak: E.count(c.weak) }; };
/* the gradient picture of the board for problems 1 and 2: blurred 3 × 3 so the arrows are smooth */
let G = null; E.grad = () => G || (G = (() => { const b = IP.GaussianBlur(E.board(), 3), gx = IP.Sobel(b, 1, 0), gy = IP.Sobel(b, 0, 1); return { b, gx, gy, mag: IP.magnitude(gx, gy), ang: IP.phase(gx, gy) }; })());
/* a colour picture of the direction (hue = angle, brightness = magnitude) */
E.dirView = (gx, gy, scale = 1 / 400) => { const o = IP.rgb(gx.w, gx.h); for (let i = 0; i < gx.f.length; i++) { const m = Math.min(1, Math.hypot(gx.f[i], gy.f[i]) * scale), a = E.deg(gy.f[i], gx.f[i]);
    const h = a / 60, c = m, x = c * (1 - Math.abs(h % 2 - 1)), [r, g, bl] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
    o.d[3 * i] = Math.round(255 * r); o.d[3 * i + 1] = Math.round(255 * g); o.d[3 * i + 2] = Math.round(255 * bl); } return o; };
/* the threshold-only edges (magnitude above T) and the thinned ones (non-maximum suppression too) on the blurred board, L1 magnitude */
E.thickThin = T => { const b = IP.GaussianBlur(E.board(), 5), c = IP.Canny(b, T, 1e9), gx = c.dx, gy = c.dy, thick = IP.img(b.w, b.h);
  for (let i = 0; i < thick.d.length; i++) thick.d[i] = Math.abs(gx.f[i]) + Math.abs(gy.f[i]) > T ? 255 : 0; return { b, c, thick, thin: c.nms, nThick: E.count(thick), nThin: E.count(c.nms) }; };
})(typeof window !== 'undefined' ? window : globalThis);
