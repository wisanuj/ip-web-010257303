/* ch11_2.js — the numbers and pictures of page 11.2 (region growing and flood fill, Gonzalez 4e section 10.4). Loads in deno too: no DOM at load time.
   Problem 1: a 10 × 7 grid of gray values: a dark-ish part (about 100), a gentle ramp (4 levels a column), a bright frame, a three-pixel leg that touches
   the part only diagonally. Region growing from a seed with a fixed range (|f − f_seed| ≤ T) or a floating range (|f − neighbour| ≤ T), 4 or 8.
   Problem 2: a plate on a conveyor lit unevenly, with a soft shadow ramp on its right side and a dark pore: cv.floodFill fixed against floating.
   Problem 3: an X-ray of a weld with bright defects (Gonzalez's weld example): seeds = the brightest pixels, the predicate f ≥ 255 − T, the 8-connected
   regions that hold a seed, against one global threshold. Region growing uses IP.floodRange (cv.floodFill's rule). */
(function (global) {
'use strict';
const CH = global.CH11 = global.CH11 || {};
const IP = global.IP;
const G = CH.grow = {};

/* ---------- problem 1: the grid ---------- */
G.GRID = [
  [160, 160, 160, 160, 160, 160, 160, 160, 160, 160],
  [160, 101, 99, 102, 104, 108, 112, 116, 120, 160],
  [160, 100, 98, 100, 103, 107, 111, 115, 119, 160],
  [160, 102, 100, 101, 105, 109, 113, 117, 121, 160],
  [99, 160, 160, 160, 160, 160, 160, 160, 160, 160],
  [100, 160, 160, 160, 160, 160, 160, 160, 160, 160],
  [101, 160, 160, 160, 160, 160, 160, 160, 160, 160]];
G.GW = 10; G.GH = 7;
G.grid = () => IP.fromRows(G.GRID);
G.SEED1 = [2, 2];   /* row, column: the 98 in the middle of the part */
G.START1 = { seed: [2, 7], T: 3, fixed: false, conn: 4 };   /* the start state: on the ramp, ±3, floating */
/* the region of a seed (row, column) on the grid: { mask, area } with IP.floodRange (x = column, y = row) */
G.region1 = (seed, T, fixed, conn) => IP.floodRange(G.grid(), [seed[1], seed[0]], T, T, fixed, conn);
/* the order the pixels join, layer by layer from the seed (breadth first), for showing the growth */
G.layers1 = (seed, T, fixed, conn) => { const g = G.grid(), W = G.GW, H = G.GH, s0 = seed[0] * W + seed[1], v0 = g.d[s0], lay = new Int16Array(W * H).fill(-1); lay[s0] = 0; let fr = [s0], k = 0;
  const nb = conn === 8 ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (fr.length) { const nx = []; k++; for (const p of fr) { const x = p % W, y = (p - x) / W, ref = fixed ? v0 : g.d[p];
      for (const [dx, dy] of nb) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (lay[q] >= 0) continue; const v = g.d[q];
        if (v >= ref - T && v <= ref + T) { lay[q] = k; nx.push(q); } } } fr = nx; }
  return lay; };
G.ASK1 = (() => { const a = (f, c) => G.region1(G.SEED1, 5, f, c).area; return { fixed4: a(true, 4), float4: a(false, 4), fixed8: a(true, 8), float8: a(false, 8) }; })();

/* ---------- problem 2: a plate on a conveyor ---------- */
G.W2 = 320; G.H2 = 200;
G.PLATE = { x0: 60, x1: 250, y0: 50, y1: 150, rc: 10, ramp: 30 };   /* plate body; on the right a soft shadow ramp 30 px wide down to the belt */
G.PORE = { x: 118, y: 96, r: 7 };
G.SEED2 = [155, 100];   /* x, y: the middle of the plate */
G.START2 = { seed: [30, 24], T: 2, fixed: false, conn: 4 };   /* the start state: a seed on the belt */
let PL = null;
G.plate = () => { if (PL) return PL; const { W2: W, H2: H } = G, P = G.PLATE, rnd = IP.rng(211), im = IP.img(W, H), body = new Uint8Array(W * H);
  const inBody = (x, y) => { if (x < P.x0 || x > P.x1 || y < P.y0 || y > P.y1) return false; const cx = Math.min(Math.max(x, P.x0 + P.rc), P.x1 - P.rc), cy = Math.min(Math.max(y, P.y0 + P.rc), P.y1 - P.rc); return Math.hypot(x - cx, y - cy) <= P.rc; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, belt = 70 + 6 * (y / H); let v = belt;
    if (inBody(x, y)) { v = 152 + 0.18 * (x - P.x0); body[i] = 1; if (Math.hypot(x - G.PORE.x, y - G.PORE.y) <= G.PORE.r) v = 62; }
    else if (x > P.x1 && x <= P.x1 + P.ramp && y >= P.y0 + 6 && y <= P.y1 - 6) { const top = 152 + 0.18 * (P.x1 - P.x0); v = top - (top - belt) * (x - P.x1) / P.ramp; }
    im.d[i] = Math.max(0, Math.min(255, Math.round(v + 0.8 * IP.gauss(rnd)))); }
  return (PL = { img: im, body }); };
G.region2 = (seed, T, fixed, conn) => IP.floodRange(G.plate().img, seed, T, T, fixed, conn);
/* does the region reach the picture's border (it has leaked onto the belt)? */
G.leaks = m => { const W = m.w, H = m.h; for (let x = 0; x < W; x++) if (m.d[x] || m.d[(H - 1) * W + x]) return true; for (let y = 0; y < H; y++) if (m.d[y * W] || m.d[y * W + W - 1]) return true; return false; };
/* the plate's true area (body minus the pore) */
G.trueArea = () => { const P = G.plate(); let n = 0; for (let i = 0; i < P.body.length; i++) if (P.body[i] && P.img.d[i] > 120) n++; return n; };
G.ASK2 = (() => { const f = G.region2(G.SEED2, 20, true, 4), fl = G.region2(G.SEED2, 5, false, 4); return { fixedArea: f.area, fixedLeak: G.leaks(f.mask), floatArea: fl.area, floatLeak: G.leaks(fl.mask), seedVal: G.plate().img.d[G.SEED2[1] * G.W2 + G.SEED2[0]] }; })();

/* ---------- problem 3: a weld X-ray ---------- */
G.W3 = 320; G.H3 = 160;
/* defects: pores (x, y, r) and a crack (a short slanted line), each peaking at 255 with a soft halo; spatter on the plate peaks at 225 (no seed) */
G.DEFECTS = [{ k: 'pore', x: 62, y: 78, r: 4 }, { k: 'pore', x: 148, y: 84, r: 3 }, { k: 'crack', x: 205, y: 76, x2: 236, y2: 86 }, { k: 'pore', x: 280, y: 80, r: 5 }];
G.SPATTER = [{ x: 110, y: 30, r: 3 }, { x: 250, y: 132, r: 2 }];
let WL = null;
G.weld = () => { if (WL) return WL; const W = G.W3, H = G.H3, rnd = IP.rng(311), f = new Float64Array(W * H), im = IP.img(W, H), truth = new Uint8Array(W * H);
  const segD = (x, y, d) => { const dx = d.x2 - d.x, dy = d.y2 - d.y, L2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((x - d.x) * dx + (y - d.y) * dy) / L2)); return Math.hypot(x - d.x - t * dx, y - d.y - t * dy); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, by = (y - 80) / 22;
    let v = 96 + 10 * y / H + 74 * Math.exp(-by * by) * (1 + 0.06 * Math.sin(x / 3.1 + 0.8 * Math.sin(y / 5)));   /* plate + weld bead with ripples */
    for (const d of G.DEFECTS) { const dist = d.k === 'crack' ? segD(x, y, d) : Math.hypot(x - d.x, y - d.y) - d.r + 1.2, core = d.k === 'crack' ? 1.2 : 1.2;
      const a = dist <= core ? 1 : Math.exp(-((dist - core) ** 2) / (2 * 2.2 * 2.2)); v = Math.max(v, v + (262 - v) * a); if (dist <= core) truth[i] = 1; }
    for (const s of G.SPATTER) { const dist = Math.hypot(x - s.x, y - s.y), a = Math.exp(-(dist * dist) / (2 * s.r * s.r)); v = Math.max(v, 100 + 125 * a); }
    f[i] = v + 3.2 * IP.gauss(rnd); }
  for (let i = 0; i < W * H; i++) im.d[i] = Math.max(0, Math.min(255, Math.round(f[i])));
  return (WL = { img: im, truth }); };
G.SEEDT = 255;   /* seeds: f = 255 (the brightest pixels) */
/* seeds as points: one per 8-connected piece of f = 255, the piece's pixel nearest its centroid (the first such pixel in row order on a tie) —
   Gonzalez erodes the pieces to points. In Python: connectedComponentsWithStats of (img == 255), then per label the pixel nearest the centroid */
G.seedsOf = im => { const bw = IP.threshold(im, G.SEEDT - 1), L = IP.label(bw, 8), best = new Map();
  for (let i = 0; i < L.labels.length; i++) { const l = L.labels[i]; if (!l) continue; const s = L.stats[l], d = (i % im.w - s.cx) ** 2 + (((i / im.w) | 0) - s.cy) ** 2, b = best.get(l); if (b === undefined || d < b[1]) best.set(l, [i, d]); }
  return [...best.values()].map(([i]) => [i % im.w, (i / im.w) | 0]); };
G.seeds = () => G.seedsOf(G.weld().img);
/* the union of the fixed-range regions of every seed, |f − 255| ≤ T, i.e. [255 − T, 255] (= cv.floodFill with FLOODFILL_FIXED_RANGE, loDiff T,
   upDiff 0 from a seed of 255, one mask for all seeds), 8-connected → { mask, n, areas (label order), px } */
G.growAll = (im, seeds, T) => { const W = im.w, H = im.h, m = IP.img(W, H);
  for (const [x, y] of seeds) { if (m.d[y * W + x]) continue; const r = IP.floodRange(im, [x, y], T, 0, true, 8); for (let i = 0; i < m.d.length; i++) if (r.mask.d[i]) m.d[i] = 255; }
  const L = IP.label(m, 8); return { mask: m, n: L.n - 1, areas: L.stats.slice(1).map(s => s.area), stats: L.stats.slice(1), px: IP.nz(m) }; };
const GC = new Map();
G.grow3 = T => { if (GC.has(T)) return GC.get(T); const out = G.growAll(G.weld().img, G.seeds(), T); if (GC.size > 60) GC.clear(); GC.set(T, out); return out; };
/* one global threshold at the same level: f ≥ 255 − T (cv.threshold(img, 254 − T, 255, THRESH_BINARY)) */
G.thrOf = (im, T) => { const bw = IP.threshold(im, 254 - T), L = IP.label(bw, 8); return { mask: bw, n: L.n - 1, areas: L.stats.slice(1).map(s => s.area), stats: L.stats.slice(1), px: IP.nz(bw) }; };
const TC = new Map();
G.thr3 = T => { if (TC.has(T)) return TC.get(T); const out = G.thrOf(G.weld().img, T); if (TC.size > 60) TC.clear(); TC.set(T, out); return out; };
G.T3 = 60;   /* the asked tolerance: f ≥ 195 */
G.START3 = { T: 90, view: 'grow' };   /* the start state: T too big, the defects merge with the bead */
G.BEADMAX = 188;   /* the brightest bead pixel away from the defects (tested) */
G.ASK3 = (() => { const g = G.grow3(G.T3), t = G.thr3(G.T3); return { seeds: G.seeds().length, grown: g.n, thr: t.n, grownPx: g.px, thrPx: t.px, areas: g.areas }; })();
/* the program: the brightest pixel (np.argmax: the first in row order), one fixed-range fill from it, one floating fill */
G.firstMax = im => { let i0 = 0; for (let i = 1; i < im.d.length; i++) if (im.d[i] > im.d[i0]) i0 = i; return [i0 % im.w, (i0 / im.w) | 0]; };
G.PROG = { Tfix: 60, Tfl: 10, conn: 8 };

/* ---------- colour views ---------- */
/* the gray picture with a region tinted (col), the seed(s) marked white */
G.tint = (im, m, col = [255, 140, 40], a = 0.55) => { const o = IP.rgb(im.w, im.h); for (let i = 0; i < im.d.length; i++) { const v = im.d[i];
  for (let c = 0; c < 3; c++) o.d[3 * i + c] = m && m.d[i] ? Math.round((1 - a) * v + a * col[c]) : v; } return o; };
/* the intro figure: a row of 10 values, the seed at index 1 */
G.ROW = [160, 100, 101, 104, 108, 112, 116, 120, 160, 160];
G.rowRegion = (T, fixed) => { const r = IP.floodRange(IP.img(10, 1, Uint8ClampedArray.from(G.ROW)), [1, 0], T, T, fixed, 4); return Array.from(r.mask.d, v => v ? 1 : 0); };
})(typeof window !== 'undefined' ? window : globalThis);
