/* ch2_4.js — the numbers and pictures of page 2.4 (neighbours, distances and arithmetic on images). Loads in deno too: no DOM at load time.
   CH2.rel.START / DIAMOND: the binary patterns of problem 1 (rows of '.' and '#'); N4, ND, N8; object and background counts with 4 or 8 connectivity.
   CH2.rel.dE / d4 / d8: the three distances of problem 2, their maps, and a breadth-first path length that the tests compare them with.
   CH2.rel.scene / noisy / avg: problem 3(a), averaging K noisy pictures of one scene (noise σ/√K).
   CH2.rel.before / after / sub / mask / changes: problem 3(b, c), finding what changed with subtraction, absolute difference, a threshold and a mask. */
(function (global) {
'use strict';
const CH = global.CH2 = global.CH2 || {};
const IP = global.IP;
const R = CH.rel = {};

/* ================= problem 1: neighbours and connectivity ================= */
R.START = ['............', '.##.........', '.##......#..', '...##....#..', '...##...#...', '.....#..#...', '......#.....', '..........##', '..........##'];
R.DIAMOND = ['............', '.....#......', '....#.#.....', '...#...#....', '..#.....#...', '...#...#....', '....#.#.....', '.....#......', '............'];
R.H = 9; R.W = 12;
R.fromStrings = rows => IP.fromRows(rows.map(r => [...r].map(ch => ch === '#' ? 255 : 0)));
R.toStrings = bw => IP.rows(bw).map(r => r.map(v => v ? '#' : '.').join(''));
const inside = (r, c, h, w) => r >= 0 && c >= 0 && r < h && c < w;
R.N4 = (r, c, h, w) => [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(q => inside(q[0], q[1], h, w));
R.ND = (r, c, h, w) => [[r - 1, c - 1], [r - 1, c + 1], [r + 1, c - 1], [r + 1, c + 1]].filter(q => inside(q[0], q[1], h, w));
R.N8 = (r, c, h, w) => [...R.N4(r, c, h, w), ...R.ND(r, c, h, w)];
/* objects (white, 255) with connectivity conn, and background regions (black) with connectivity bconn */
R.count = (bw, conn) => IP.label(bw, conn).n - 1;
R.invert = bw => { const o = IP.img(bw.w, bw.h); for (let i = 0; i < bw.d.length; i++) o.d[i] = bw.d[i] ? 0 : 255; return o; };
R.bgCount = (bw, bconn) => IP.label(R.invert(bw), bconn).n - 1;

/* ================= problem 2: distances ================= */
R.dE = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
R.d4 = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
R.d8 = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]));
R.MET = { e: R.dE, 4: R.d4, 8: R.d8 };
R.GH = 11; R.GW = 15;                                        /* the grid of problem 2: 11 rows × 15 columns */
R.EX = { p: [2, 3], q: [6, 8] };                              /* the asked pair, (row, column) */
/* the map of distances from p over an h × w grid, as a Float64Array row by row */
R.map = (h, w, p, m) => { const f = R.MET[m], o = new Float64Array(h * w); for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) o[r * w + c] = f(p, [r, c]); return o; };
/* the number of steps of the shortest path from p to every pixel moving to N4 or N8 neighbours (on a grid with nothing in the way) */
R.bfs = (h, w, p, conn) => { const d = new Int32Array(h * w).fill(-1), qu = [p]; d[p[0] * w + p[1]] = 0;
  for (let k = 0; k < qu.length; k++) { const [r, c] = qu[k]; for (const [rr, cc] of conn === 4 ? R.N4(r, c, h, w) : R.N8(r, c, h, w)) if (d[rr * w + cc] < 0) { d[rr * w + cc] = d[r * w + c] + 1; qu.push([rr, cc]); } }
  return d; };
/* one shortest path of N4 steps (rows first, then columns) and of N8 steps (diagonal first, then straight), for drawing */
R.path = (p, q, conn) => { const out = [p.slice()]; let [r, c] = p; const sr = Math.sign(q[0] - r), sc = Math.sign(q[1] - c);
  if (conn === 8) while (r !== q[0] && c !== q[1]) { r += sr; c += sc; out.push([r, c]); }
  while (r !== q[0]) { r += Math.sign(q[0] - r); out.push([r, c]); } while (c !== q[1]) { c += Math.sign(q[1] - c); out.push([r, c]); } return out; };
/* a colour for a distance t in 0…1 (dark blue → teal → green → yellow, like viridis) */
const STOPS = [[0.27, 0.0, 0.33], [0.23, 0.32, 0.55], [0.13, 0.57, 0.55], [0.37, 0.79, 0.38], [0.99, 0.91, 0.15]];
R.pal = t => { t = Math.max(0, Math.min(1, t)) * (STOPS.length - 1); const i = Math.min(STOPS.length - 2, Math.floor(t)), f = t - i, a = STOPS[i], b = STOPS[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };

/* ================= problem 3: arithmetic ================= */
R.SW = 240; R.SH = 150; R.SIG = 20; R.KMAX = 64;
/* the belt seen from above: a dark belt, metal rails top and bottom, five round parts. o.parts lists [x, y] centres; o.glare adds a bright spot on the lower rail */
R.PARTS = [[50, 50], [120, 45], [190, 55], [70, 105], [160, 100]];
R.RAIL = [18, 131];                                           /* rows 0…17 and 132…149 are the rails */
R.drawScene = (o = {}) => { const w = R.SW, h = R.SH, f = new Float32Array(w * h), parts = o.parts || R.PARTS, rad = 14;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = y < R.RAIL[0] || y > R.RAIL[1] ? 148 + 10 * ((x >> 3) & 1) : 72 + 3 * Math.sin(x * 0.8) * Math.sin(y * 0.8);
    for (const [cx, cy] of parts) { const d = Math.hypot(x - cx, y - cy); if (d <= rad) v = 186 - 22 * (d / rad) ** 2; }
    if (o.glare) { const d = Math.hypot((x - 200) / 9, (y - 140) / 5); if (d <= 1) v = 240; }
    f[y * w + x] = v; }
  return f; };
const toImg = (f, w, h, sig = 0, seed = 1) => { const im = IP.img(w, h), rnd = IP.rng(seed); for (let i = 0; i < f.length; i++) im.d[i] = Math.round(f[i] + (sig ? sig * IP.gauss(rnd) : 0)); return im; };
R.scene = () => R._clean || (R._clean = toImg(R.drawScene(), R.SW, R.SH));
/* noisy frame k (k = 0 … KMAX − 1): the clean scene plus Gaussian noise σ = 20, each frame its own seed; cached */
R.noisy = k => { R._fr = R._fr || []; if (!R._fr[k]) R._fr[k] = toImg(R.drawScene(), R.SW, R.SH, R.SIG, 100 + k); return R._fr[k]; };
/* the mean of the first K noisy frames (summed as floats, rounded back to 8 bits, as cv.accumulate then convertScaleAbs would) and its measured noise:
   the standard deviation of (average − clean) over all pixels */
R.avg = K => { const n = R.SW * R.SH, s = new Float64Array(n); for (let k = 0; k < K; k++) { const d = R.noisy(k).d; for (let i = 0; i < n; i++) s[i] += d[i]; }
  const im = IP.img(R.SW, R.SH), c = R.scene().d; let m = 0, m2 = 0; for (let i = 0; i < n; i++) { im.d[i] = Math.round(s[i] / K); const e = im.d[i] - c[i]; m += e; m2 += e * e; }
  m /= n; return { img: im, sigma: Math.sqrt(m2 / n - m * m), theory: R.SIG / Math.sqrt(K) }; };
/* before and after: in "after" part 2 is gone, part 4 has moved 30 px to the right, and a glare spot has appeared on the lower rail; both with small camera noise */
R.MOVED = { from: R.PARTS[3], to: [100, 108] };
R.before = () => R._b || (R._b = toImg(R.drawScene(), R.SW, R.SH, 4, 7));
R.after = () => R._a || (R._a = toImg(R.drawScene({ parts: [R.PARTS[0], R.PARTS[2], R.MOVED.to, R.PARTS[4]], glare: true }), R.SW, R.SH, 4, 8));
/* subtraction of 8-bit pictures, three ways: NumPy's a − b wraps around (mod 256); cv.subtract(a, b) saturates (negative → 0); cv.absdiff(a, b) = |a − b| */
R.sub = (a, b, mode) => { const o = IP.img(a.w, a.h); for (let i = 0; i < a.d.length; i++) { const d = a.d[i] - b.d[i]; o.d[i] = mode === 'numpy' ? ((d % 256) + 256) % 256 : mode === 'cv' ? Math.max(0, d) : Math.abs(d); } return o; };
/* the region of interest: the belt only (rows 20 … 129), as a 0/255 mask; cv.bitwise_and(img, img, mask=mask) keeps img where the mask is 255 */
R.mask = () => { const m = IP.img(R.SW, R.SH); for (let y = 20; y <= 129; y++) for (let x = 0; x < R.SW; x++) m.d[y * R.SW + x] = 255; return m; };
R.and = (im, mask) => { const o = IP.img(im.w, im.h); for (let i = 0; i < im.d.length; i++) o.d[i] = mask.d[i] ? im.d[i] : 0; return o; };
/* the changes: threshold the difference at T, optionally inside the mask, drop specks under minArea px, and label what is left */
R.changes = (mode, T, useMask, minArea = 20) => { let d = R.sub(R.after(), R.before(), mode); if (useMask) d = R.and(d, R.mask());
  const bw = IP.threshold(d, T), L = IP.label(bw), blobs = []; for (let k = 1; k < L.n; k++) if (L.stats[k].area >= minArea) blobs.push({ k, ...L.stats[k] });
  return { diff: d, bw, blobs }; };

/* ---------- the program walkthrough (section ▶) ---------- */
/* K noisy shots of the picture base (noise σ, each shot rounded and clipped to 8 bits as a saved picture would be), their mean (float),
   and the noise of one shot and of the mean: std(shot − base), std(mean − base) */
R.avgOn = (base, K, sig = R.SIG) => { const n = base.d.length, s = new Float64Array(n); let one = 0, m1 = 0;
  for (let k = 0; k < K; k++) { const rnd = IP.rng(300 + k); for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(255, IP.rint(base.d[i] + sig * IP.gauss(rnd)))); s[i] += v; if (!k) { const e = v - base.d[i]; one += e * e; m1 += e; } } }
  let m = 0, m2 = 0; const avg = IP.img(base.w, base.h); for (let i = 0; i < n; i++) { const e = s[i] / K - base.d[i]; m += e; m2 += e * e; avg.d[i] = IP.rint(s[i] / K); }
  const sd = (q, q2) => Math.sqrt(q2 / n - (q / n) ** 2); return { img: avg, one: sd(m1, one), mean: sd(m, m2) }; };
/* labels of a binary picture kept when at least minArea pixels, in OpenCV's label order (first pixel met row by row) */
R.blobs = (bw, conn = 8, minArea = 20) => { const L = IP.label(bw, conn), out = []; for (let k = 1; k < L.n; k++) if (L.stats[k].area >= minArea) out.push({ k, ...L.stats[k] }); return { L, out }; };
/* a colour picture of the kept blobs (each its own colour) on dark */
R.blobView = (bw, conn = 8, minArea = 20) => { const { L, out } = R.blobs(bw, conn, minArea), o = IP.rgb(bw.w, bw.h), keep = new Map(out.map((b, j) => [b.k, j]));
  const pal = [[240, 90, 70], [80, 170, 240], [250, 200, 60], [120, 210, 120], [200, 120, 230]];
  for (let i = 0; i < bw.d.length; i++) { const j = keep.get(L.labels[i]); const c = j === undefined ? (bw.d[i] ? [90, 90, 90] : [20, 24, 30]) : pal[j % pal.length]; o.d[3 * i] = c[0]; o.d[3 * i + 1] = c[1]; o.d[3 * i + 2] = c[2]; } return o; };
R.PROG = { K: 16, mode: 'abs', T: 40, conn: 8 };
})(typeof window !== 'undefined' ? window : globalThis);
