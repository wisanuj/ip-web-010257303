/* ch10_3.js — the numbers and pictures of page 10.3 (hit-or-miss, boundaries, holes and skeletons; Gonzalez 4e 9.4–9.5).
   Loads in deno too: no DOM at load time.
   CH10.alg.photo: the parts picture of chapter 5 (IP.synth.parts); bw(T): it thresholded (cv.threshold, f > T → 255), cached per T: T 120 is clean,
   T 85 leaves 99 single-pixel specks of the background. Kernels for cv.MORPH_HITMISS use 1 (foreground), −1 (background), 0 (don't care).
   The hand grids of problem 1 (GRIDS) and the square of problem 3 (SQ) are written as strings, '#' = 255. */
(function (global) {
'use strict';
const CH = global.CH10 = global.CH10 || {};
const IP = global.IP;
const A = CH.alg = {};

/* ---------- pictures ---------- */
let PH = null; A.photo = () => PH || (PH = IP.synth.parts().img);
const BWC = new Map();
A.bw = (T = 120) => { if (!BWC.has(T)) { if (BWC.size > 30) BWC.clear(); BWC.set(T, IP.threshold(A.photo(), T)); } return BWC.get(T); };
A.T = { clean: 120, specks: 85 };
/* a picture from rows of '#' and '.' */
A.fromRows = rows => { const h = rows.length, w = rows[0].length, o = IP.img(w, h); rows.forEach((r, y) => { for (let x = 0; x < w; x++) if (r[x] === '#') o.d[y * w + x] = 255; }); return o; };
A.toRows = im => Array.from({ length: im.h }, (_, y) => Array.from({ length: im.w }, (_, x) => im.d[y * im.w + x] ? '#' : '.').join(''));
/* problem 1: three pads, a thin line and five isolated specks (the asked grid); a wire with ends and corners (the start) */
A.GRIDS = {
  pads: ['................', '.###......#.....', '.###..........#.', '.###...####.....', '.......####.....', '..#....####.....', '................', '.##....######...', '.##.#...........', '...........#....', '................'],
  wire: ['................', '.#######........', '.......#........', '.......#####....', '...........#....', '..####.....#....', '.....#.....####.', '.....#..........', '.....#######....', '................', '................'],
  blank: Array.from({ length: 11 }, () => '................') };
/* hit-or-miss kernels (3 × 3): iso = a pixel with no 8-neighbour; tl = the top-left corner of a filled shape (nothing above or to the left,
   something to the right and below); endR = the right end of a horizontal line; ENDS = the 8 kernels "centre + exactly this one neighbour" */
A.K = { iso: [[-1, -1, -1], [-1, 1, -1], [-1, -1, -1]], tl: [[0, -1, 0], [-1, 1, 1], [0, 1, 0]], endR: [[-1, -1, -1], [1, 1, -1], [-1, -1, -1]] };
A.NB8 = [[-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1]];
A.ENDS = A.NB8.map(([dy, dx]) => { const K = A.K.iso.map(r => r.slice()); K[1 + dy][1 + dx] = 1; return K; });
A.hm = (im, K) => IP.morphEx(im, 'hitmiss', K);
A.ends = skel => A.ENDS.reduce((acc, K) => IP.or(acc, A.hm(skel, K)), IP.img(skel.w, skel.h));
A.matches = m => { const out = []; for (let i = 0; i < m.d.length; i++) if (m.d[i]) out.push([(i / m.w) | 0, i % m.w]); return out; };

/* ---------- problem 2: boundaries and holes ---------- */
A.SE = { rect3: ['rect', 3], cross3: ['cross', 3], rect5: ['rect', 5] };
A.boundary = (bw, key = 'rect3') => { const [s, k] = A.SE[key]; return IP.boundary(bw, IP.getSE(s, k)); };
/* the holes: fill_holes (floodFill from (0, 0), invert, OR) minus the picture; their areas with connectedComponentsWithStats (4-connected) */
const HC = new WeakMap();
A.holes = bw => { let r = HC.get(bw); if (r) return r; const filled = IP.fillHoles(bw), holes = IP.sub(filled, bw), L = IP.label(holes, 4);
  const list = L.stats.slice(1).map((s, i) => ({ n: i + 1, area: s.area, cx: s.cx, cy: s.cy, x: s.x, y: s.y, w: s.w, h: s.h }));
  r = { filled, holes, n: L.n - 1, list, labels: L.labels, total: IP.nz(holes) }; HC.set(bw, r); return r; };
/* Gonzalez's hole filling from a seed: X_k = (X_{k−1} ⊕ B) ∩ Aᶜ with the 3 × 3 cross, until nothing changes. steps = the iterations that changed
   something (the Python loop's k); at(k) = X_k */
A.fillFrom = (bw, seed) => { const m = IP.img(bw.w, bw.h), Ac = IP.not(bw); m.d[seed[0] * bw.w + seed[1]] = 255; const r = IP.reconstruct(m, Ac, 4);
  return { out: r.out, steps: r.steps, area: IP.nz(r.out), at: k => IP.geodesic(m, Ac, k, 4) }; };
/* the hole a pixel (row, column) is in, or 0 */
A.holeAt = (bw, r, c) => { const H = A.holes(bw); return H.labels[r * bw.w + c] || 0; };
A.SEED = [136, 158];   /* row, column: the centre of the big washer's hole (problem 2) */

/* ---------- problem 3: skeletons ---------- */
A.SQ = (() => { const rows = Array.from({ length: 11 }, (_, y) => Array.from({ length: 11 }, (_, x) => x >= 2 && x <= 8 && y >= 2 && y <= 8 ? '#' : '.').join('')); return A.fromRows(rows); })();
A.B = { cross: () => IP.getSE('cross', 3), rect: () => IP.getSE('rect', 3) };
const SC = new Map();
A.skel = (im, b = 'cross') => { let m = SC.get(im); if (!m) { m = {}; SC.set(im, m); } return m[b] || (m[b] = IP.skeleton(im, A.B[b]())); };
/* A ⊖ kB and its opening (for the step view) */
A.erodeK = (im, k, b = 'cross') => k ? IP.morph(im, 'erode', A.B[b](), { iterations: k }) : im;
/* the shape back from its skeleton: A = ∪ (S_k ⊕ kB) */
A.recon = (sk, b = 'cross') => { const B = A.B[b](); let o = IP.img(sk.skel.w, sk.skel.h); sk.parts.forEach((S, k) => { o = IP.or(o, k ? IP.morph(S, 'dilate', B, { iterations: k }) : S); }); return o; };
/* the k of every skeleton pixel (−1 elsewhere) */
A.kmap = sk => { const o = new Int16Array(sk.skel.w * sk.skel.h).fill(-1); sk.parts.forEach((S, k) => { for (let i = 0; i < o.length; i++) if (S.d[i]) o[i] = k; }); return o; };
/* the plate alone (the object nearest (row 140, column 246)), cut out with a margin; and the parts with their holes filled */
let PL = null, FP = null;
A.plate = () => { if (PL) return PL; const bw = A.bw(120), L = IP.label(bw); let best = 1, bd = 1e9; L.stats.forEach((s, i) => { if (!i) return; const d = Math.hypot(s.cx - 246, s.cy - 140); if (d < bd) { bd = d; best = i; } });
  const s = L.stats[best], m = 6, x0 = Math.max(0, s.x - m), y0 = Math.max(0, s.y - m), w = Math.min(bw.w - x0, s.w + 2 * m), h = Math.min(bw.h - y0, s.h + 2 * m), o = IP.img(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (L.labels[(y0 + y) * bw.w + x0 + x] === best) o.d[y * w + x] = 255; return (PL = o); };
A.filledParts = () => FP || (FP = A.holes(A.bw(120)).filled);
A.shape = key => key === 'square' ? A.SQ : key === 'plate' ? A.plate() : A.filledParts();

/* ---------- the asked numbers ---------- */
A.ASK = (() => { const g = A.fromRows(A.GRIDS.pads), H = A.holes(A.bw(120)), sq = A.skel(A.SQ);
  return { p1: { iso: IP.nz(A.hm(g, A.K.iso)), tl: IP.nz(A.hm(g, A.K.tl)) }, p2: { n: H.n, big: Math.max(...H.list.map(h => h.area)) }, p3: { K: sq.K, n: IP.nz(sq.skel) } }; })();
})(typeof window !== 'undefined' ? window : globalThis);
