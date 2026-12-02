/* ch9_5.js — the numbers and pictures of page 9.5 (inpainting with cv.inpaint, Telea and Navier–Stokes). Loads in deno too: no DOM at load time.
   CH9.inp.board: the clean circuit board (the reference: in the lab you would not have it, here it measures the repair).
   damage(o): the board with white damage drawn on it — scratches, a stamped text with a soft (anti-aliased) edge, dust specks — and the exact mask;
   fill(D, method, R, k): leave it, fill with the mean, median blur the whole picture, or cv.inpaint TELEA / NS (IP.inpaint, a port of OpenCV's code);
   score(out, mask): PSNR inside the mask and over the whole picture against the clean board, and how many pixels outside the mask changed. */
(function (global) {
'use strict';
const CH = global.CH9 = global.CH9 || {};
const IP = global.IP;
const P = CH.inp = {};
const W = 320, H = 220;
let BD = null;
P.board = () => BD || (BD = IP.synth.board());
P.W = W; P.H = H;

/* ---------- the damage ---------- */
/* scratches: from a = [row, col] to b, w pixels wide (a pixel belongs when its centre projects inside the segment and lies within w/2 of it):
   the first is horizontal, rows 150–152 and columns 60–259: 3 × 200 = 600 pixels exactly (problem 1's question) */
P.SCR = [{ a: [151, 60], b: [151, 259], w: 3 }, { a: [14, 118], b: [206, 302], w: 2 }, { a: [8, 268], b: [212, 236], w: 1.2 }];
P.TXT = { s: 'PASS 2026-12', x: 120, y: 96, k: 2 };   /* the stamp: dot font, strokes 2 pixels wide, rows 96–109 */
P.DUST = [[40, 160, 2], [70, 285, 3], [190, 120, 2], [121, 25, 2], [200, 290, 3], [104, 232, 2], [176, 66, 2]];   /* row, col, size of white specks */
P.HOLE = [30, 59, 20, 49];   /* problem 3: a 30 × 30 block (rows 30–59, columns 20–49) over the corner of chip U1, a trace and the letter U */
P.SCR1 = 0;   /* index of the scratch asked about */
const seg = (m, s) => { const [r0, c0] = s.a, [r1, c1] = s.b, dr = r1 - r0, dc = c1 - c0, L2 = dr * dr + dc * dc, L = Math.sqrt(L2);
  const rmin = Math.max(0, Math.floor(Math.min(r0, r1) - s.w)), rmax = Math.min(H - 1, Math.ceil(Math.max(r0, r1) + s.w)), cmin = Math.max(0, Math.floor(Math.min(c0, c1) - s.w)), cmax = Math.min(W - 1, Math.ceil(Math.max(c0, c1) + s.w));
  for (let r = rmin; r <= rmax; r++) for (let c = cmin; c <= cmax; c++) { const t = ((r - r0) * dr + (c - c0) * dc) / L2; if (t < 0 || t > 1) continue;
    if (Math.abs((r - r0) * dc - (c - c0) * dr) / L <= s.w / 2 + 1e-9) m[r * W + c] = 1; } };
P.segPixels = s => { const m = new Uint8Array(W * H); seg(m, s); let n = 0; for (const v of m) n += v; return n; };
/* o: { scratch, text, dust, halo, hole, only: index of one scratch, paint: Uint8Array of painted damage } → { img, mask, core, n, nCore }
   core = the white (255) pixels; halo = the soft edge of the stamp, (f + 255) / 2, 8-adjacent to its strokes; mask = core ∪ halo (exact) */
const CACHE = new Map();
P.damage = (o = {}) => { const op = { scratch: true, text: true, dust: true, halo: true, hole: false, only: -1, ...o }, key = o.paint ? null : JSON.stringify(op);
  if (key && CACHE.has(key)) return CACHE.get(key);
  const B = P.board(), core = new Uint8Array(W * H), txt = new Uint8Array(W * H), halo = new Uint8Array(W * H);
  if (op.scratch) P.SCR.forEach((s, i) => { if (op.only < 0 || op.only === i) seg(core, s); });
  if (op.text) { IP.text(txt, W, H, P.TXT.s, P.TXT.x, P.TXT.y, P.TXT.k, 1); for (let i = 0; i < W * H; i++) if (txt[i]) core[i] = 1;
    if (op.halo) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (txt[i]) continue; let near = 0;
      for (let j = -1; j <= 1 && !near; j++) for (let k = -1; k <= 1; k++) { const yy = y + j, xx = x + k; if (yy >= 0 && xx >= 0 && yy < H && xx < W && txt[yy * W + xx]) { near = 1; break; } }
      if (near && !core[i]) halo[i] = 1; } }
  if (op.dust) P.DUST.forEach(([r, c, s]) => { for (let j = 0; j < s; j++) for (let k = 0; k < s; k++) core[(r + j) * W + c + k] = 1; });
  if (op.hole) { const [r0, r1, c0, c1] = P.HOLE; for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) core[r * W + c] = 1; }
  if (o.paint) for (let i = 0; i < W * H; i++) if (o.paint[i]) { core[i] = 1; halo[i] = 0; }
  const img = IP.img(W, H, Uint8ClampedArray.from(B.d)), mask = IP.img(W, H), cm = IP.img(W, H); let n = 0, nCore = 0;
  for (let i = 0; i < W * H; i++) { if (core[i]) { img.d[i] = 255; mask.d[i] = 255; cm.d[i] = 255; n++; nCore++; } else if (halo[i]) { img.d[i] = IP.rint((B.d[i] + 255) / 2); mask.d[i] = 255; n++; } }
  const D = { img, mask, core: cm, n, nCore, nHalo: n - nCore };
  if (key) CACHE.set(key, D); return D; };

/* ---------- the repairs ---------- */
/* the mean of the undamaged pixels, rounded: out[m] = int(np.round(img[~m].mean())) */
P.meanOf = D => { let s = 0, k = 0; for (let i = 0; i < W * H; i++) if (!D.mask.d[i]) { s += D.img.d[i]; k++; } return IP.rint(s / k); };
const RC = new WeakMap();
P.fill = (D, method, R = 3, k = 7, mask = D.mask) => {
  if (method === 'none') return D.img;
  if (method === 'mean') { const v = P.meanOf(D), o = IP.img(W, H, Uint8ClampedArray.from(D.img.d)); for (let i = 0; i < W * H; i++) if (mask.d[i]) o.d[i] = v; return o; }
  if (method === 'median') return IP.medianBlur(D.img, k);
  let c = RC.get(mask); if (!c) { c = {}; RC.set(mask, c); } const key = method + ':' + R + ':' + idOf(D.img);   /* cached per mask, picture, method, radius */
  return c[key] || (c[key] = IP.inpaint(D.img, mask, R, method).out); };
const IDS = new WeakMap(); let NID = 1; const idOf = o => { if (!IDS.has(o)) IDS.set(o, NID++); return IDS.get(o); };
/* PSNR as cv.PSNR over the pixels where sel is nonzero: 20·log10(255 / √MSE) */
P.psnrSel = (a, b, sel) => { let s = 0, n = 0; for (let i = 0; i < a.d.length; i++) if (sel.d[i]) { const e = a.d[i] - b.d[i]; s += e * e; n++; } return n ? 20 * Math.log10(255 / (Math.sqrt(s / n) + 2.220446049250313e-16)) : Infinity; };
P.score = (out, D, mask = D.mask) => { const B = P.board(); let ch = 0, outside = 0; for (let i = 0; i < W * H; i++) if (!D.mask.d[i]) { outside++; if (out.d[i] !== D.img.d[i]) ch++; }
  return { inMask: P.psnrSel(out, B, D.mask), all: IP.psnr(B, out), changed: ch, pct: 100 * ch / outside }; };

/* ---------- masks from the picture: threshold, then grow ---------- */
/* _, m = cv.threshold(img, T, 255, cv.THRESH_BINARY) (f > T → 255); cv.dilate(m, np.ones((3, 3), np.uint8), iterations=n) */
P.thresh = (img, T = 250) => { const o = IP.img(img.w, img.h); for (let i = 0; i < img.d.length; i++) o.d[i] = img.d[i] > T ? 255 : 0; return o; };
P.dilate = (m, n = 1) => { let o = m; for (let k = 0; k < n; k++) o = IP.dilate(o, 3); return o; };
P.count = m => { let n = 0; for (const v of m.d) if (v) n++; return n; };
/* pixels of the damage left outside a mask (the halo a threshold misses) */
P.missed = (D, m) => { let n = 0; for (let i = 0; i < W * H; i++) if (D.mask.d[i] && !m.d[i]) n++; return n; };

/* ---------- problem 2: the weights and the fill order by hand ---------- */
/* OpenCV's distance weight 1 / |r|³ (VectorLength gives |r|², times its square root) */
P.dst = r2 => 1 / (r2 * Math.sqrt(r2));
/* a one-pixel hole in a plane f = 90 + 10(c − 2) + 30(r − 2): neighbours up 60, left 80, right 100, down 120 */
P.plane = () => { const im = IP.img(5, 5); for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) im.d[r * 5 + c] = 90 + 10 * (c - 2) + 30 * (r - 2); return im; };
P.hole1 = (R = 1, method = 'telea') => { const im = P.plane(), m = IP.img(5, 5); im.d[12] = 255; m.d[12] = 255; const r = IP.inpaint(im, m, R, method); return { v: r.out.d[12], T: r.T[12], mean: (60 + 80 + 100 + 120) / 4 }; };
/* the fast marching distance of a pixel: T = (a + b + √(2 − (a − b)²)) / 2 with two known neighbours closer than 1 apart, else 1 + min */
P.solve = (a, b) => Math.abs(a - b) >= 1 ? 1 + Math.min(a, b) : (a + b + Math.sqrt(2 - (a - b) * (a - b))) / 2;
/* the intro figure: a 9 × 7 picture with a 5 × 3 hole, filled with radius 2: T of each hole pixel and the fill order */
P.grid = () => { const im = IP.img(9, 7), m = IP.img(9, 7); im.d.fill(120); for (let r = 2; r <= 4; r++) for (let c = 2; c <= 6; c++) m.d[r * 9 + c] = 255; const r = IP.inpaint(im, m, 2, 'telea'); return { m, T: r.T, order: r.order }; };
/* the zoomed patch of problem 2: rows 92–113, columns 114–149 of the damaged board (the letters "PA" with their soft edge), inpainted as a picture of its own */
P.CROP = [92, 22, 114, 36];   /* top row, height, left column, width */
P.crop = (im, c = P.CROP) => { const [r0, h, c0, w] = c, o = IP.img(w, h); for (let r = 0; r < h; r++) for (let x = 0; x < w; x++) o.d[r * w + x] = im.d[(r0 + r) * im.w + c0 + x]; return o; };
const PC = {};
P.patch = (R = 3, method = 'telea') => { const k = method + R; if (PC[k]) return PC[k]; const D = P.damage(), img = P.crop(D.img), mask = P.crop(D.mask), ref = P.crop(P.board()), r = IP.inpaint(img, mask, R, method);
  const rank = new Int32Array(img.d.length).fill(-1); r.order.forEach((i, k2) => { rank[i] = k2; }); return (PC[k] = { img, mask, ref, out: r.out, order: r.order, T: r.T, rank, R }); };
/* how many known pixels (outside the hole, or filled before) sit in the window of radius R round the k-th filled pixel */
P.known = (pt, k) => { const i = pt.order[k], w = pt.img.w, h = pt.img.h, r = (i / w) | 0, c = i % w, R = pt.R; let n = 0;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { if (dx * dx + dy * dy > R * R || (!dx && !dy)) continue; const y = r + dy, x = c + dx; if (y < 0 || x < 0 || y >= h || x >= w) continue; const j = y * w + x;
    if (!pt.mask.d[j] || (pt.rank[j] >= 0 && pt.rank[j] < k)) n++; } return n; };

/* ---------- problem 3: the cases ---------- */
P.CASES = { edge: { scratch: true, text: false, dust: false, halo: false, only: 1 }, hole: { scratch: false, text: false, dust: false, halo: false, hole: true }, halo: { scratch: false, text: true, dust: false, halo: true } };
P.caseD = k => P.damage(P.CASES[k]);
})(typeof window !== 'undefined' ? window : globalThis);
