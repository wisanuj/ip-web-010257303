/* ch10_4.js — the numbers and pictures of page 10.4 (morphological reconstruction, Gonzalez 4e section 9.6). Loads in deno too: no DOM at load time.
   Problem 1: a 13 × 8 grid with three objects and a marker pixel: geodesic dilation step by step (IP.geodesic / IP.reconstruct), 8- and 4-connected.
   Problem 2: components on a board after thresholding (chips with pins, resistors with leads, round capacitors): erosion with a square finds the objects
   that hold it, reconstruction brings those back whole (pins included), a plain opening keeps only their bodies.
   Problem 3: parts on a conveyor (washers and plates), some cut by the picture's frame: clear the border, fill the holes, then measure. */
(function (global) {
'use strict';
const CH = global.CH10 = global.CH10 || {};
const IP = global.IP;
const R = CH.rec = {};

/* a binary picture from rectangles [r0, r1, c0, c1] (inclusive) */
R.rects = (w, h, L) => { const o = IP.img(w, h); L.forEach(([r0, r1, c0, c1]) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (r >= 0 && c >= 0 && r < h && c < w) o.d[r * w + c] = 255; }); return o; };
R.one = (w, h, r, c) => { const o = IP.img(w, h); o.d[r * w + c] = 255; return o; };

/* ---------- problem 1: geodesic dilation by hand ---------- */
/* A: a 7 × 3 bar (rows 2–4, columns 1–7); B: a 3 × 3 square (rows 5–7, columns 8–10) touching A only at a corner; C: a 3 × 2 block (rows 0–1, columns 10–12) */
R.GW = 13; R.GH = 8;
R.OBJ1 = { A: [2, 4, 1, 7], B: [5, 7, 8, 10], C: [0, 1, 10, 12] };
R.mask1 = () => R.rects(R.GW, R.GH, Object.values(R.OBJ1));
R.MARK1 = [3, 1];   /* the asked marker: the middle of the bar's left end */
R.START1 = [1, 11];   /* the start state: a marker in block C */
/* the whole growth: D0 = marker AND mask, D1, D2, … until nothing changes; steps[k] is D_k */
R.grow = (marker, mask, conn = 8) => { const B = IP.getSE(conn === 4 ? 'cross' : 'rect', 3), steps = [IP.minI(marker, mask)];
  for (let k = 0; k < 1000; k++) { const nx = IP.minI(IP.morph(steps[steps.length - 1], 'dilate', B), mask); if (IP.same(nx, steps[steps.length - 1])) break; steps.push(nx); }
  return steps; };
R.ASK1 = (() => { const m = R.mask1(), mk = R.one(R.GW, R.GH, ...R.MARK1), a = IP.reconstruct(mk, m, 8), b = IP.reconstruct(mk, m, 4); return { n8: IP.nz(a.out), s8: a.steps, n4: IP.nz(b.out), s4: b.steps }; })();

/* ---------- problem 2: components on a board ---------- */
/* chips: body [r, c, h, w] and pins (2 px wide, L long, every `pitch` px) on two sides ('tb' top and bottom, 'lr' left and right);
   resistors: body [r, c, h, w] with leads 2 px thick and `lead` long at both ends (horizontal or vertical); capacitors: discs [r, c, radius] */
R.W2 = 320; R.H2 = 200;
R.CHIPS = [{ r: 34, c: 26, h: 24, w: 60, sides: 'tb', n: 7, L: 6, pitch: 8 }, { r: 112, c: 140, h: 22, w: 44, sides: 'tb', n: 5, L: 6, pitch: 8 }, { r: 70, c: 248, h: 52, w: 22, sides: 'lr', n: 6, L: 6, pitch: 8 }];
R.RES = [{ r: 130, c: 30, h: 6, w: 16, lead: 7, dir: 'h' }, { r: 160, c: 70, h: 6, w: 16, lead: 7, dir: 'h' }, { r: 20, c: 150, h: 16, w: 6, lead: 7, dir: 'v' }, { r: 170, c: 220, h: 6, w: 16, lead: 7, dir: 'h' }, { r: 40, c: 200, h: 6, w: 16, lead: 7, dir: 'h' }];
R.CAPS = [[100, 60, 6], [168, 150, 5], [150, 288, 6], [24, 290, 5]];
const pinsOf = ch => { const L = []; for (let k = 0; k < ch.n; k++) {
    if (ch.sides === 'tb') { const span = (ch.n - 1) * ch.pitch, c0 = ch.c + Math.round((ch.w - span) / 2) - 1 + k * ch.pitch; L.push([ch.r - ch.L, ch.r - 1, c0, c0 + 1], [ch.r + ch.h, ch.r + ch.h + ch.L - 1, c0, c0 + 1]); }
    else { const span = (ch.n - 1) * ch.pitch, r0 = ch.r + Math.round((ch.h - span) / 2) - 1 + k * ch.pitch; L.push([r0, r0 + 1, ch.c - ch.L, ch.c - 1], [r0, r0 + 1, ch.c + ch.w, ch.c + ch.w + ch.L - 1]); } }
  return L; };
R.comp = (() => { let M = null; return () => { if (M) return M; const body = [], pins = [], small = [];
  R.CHIPS.forEach(ch => { body.push([ch.r, ch.r + ch.h - 1, ch.c, ch.c + ch.w - 1]); pins.push(...pinsOf(ch)); });
  R.RES.forEach(s => { small.push([s.r, s.r + s.h - 1, s.c, s.c + s.w - 1]); if (s.dir === 'h') { const m = s.r + (s.h >> 1) - 1; small.push([m, m + 1, s.c - s.lead, s.c - 1], [m, m + 1, s.c + s.w, s.c + s.w + s.lead - 1]); }
    else { const m = s.c + (s.w >> 1) - 1; small.push([s.r - s.lead, s.r - 1, m, m + 1], [s.r + s.h, s.r + s.h + s.lead - 1, m, m + 1]); } });
  const bw = R.rects(R.W2, R.H2, [...body, ...pins, ...small]);
  R.CAPS.forEach(([r, c, rad]) => { for (let y = r - rad; y <= r + rad; y++) for (let x = c - rad; x <= c + rad; x++) if ((y - r) ** 2 + (x - c) ** 2 <= rad * rad) bw.d[y * R.W2 + x] = 255; });
  M = { bw, bodies: R.rects(R.W2, R.H2, body), pins: R.rects(R.W2, R.H2, pins) }; return M; }; })();
R.SQ = 15;   /* the asked square: chip bodies are at least 22 px across, everything else at most 13 */
const C2 = new Map();
/* for a square of side k: erosion, plain opening, and opening by reconstruction (8-connected), with their counts */
R.sel = k => { if (C2.has(k)) return C2.get(k); const { bw } = R.comp(), K = IP.getSE('rect', k), er = IP.morph(bw, 'erode', K), op = IP.morph(er, 'dilate', K), rc = IP.reconstruct(er, bw, 8);
  const r = { k, er, op, rec: rc.out, steps: rc.steps, n: IP.label(bw).n - 1, nEr: IP.label(er).n - 1, nOp: IP.label(op).n - 1, nRec: IP.label(rc.out).n - 1, px: IP.nz(bw), pxEr: IP.nz(er), pxOp: IP.nz(op), pxRec: IP.nz(rc.out) };
  if (C2.size > 30) C2.clear(); C2.set(k, r); return r; };
R.PINPX = (() => R.CHIPS.reduce((a, ch) => a + 2 * ch.n * 2 * ch.L, 0))();   /* 2 sides × n pins × 2 × L pixels */
R.NPINS = R.CHIPS.reduce((a, ch) => a + 2 * ch.n, 0);

/* ---------- problem 3: parts on a conveyor ---------- */
/* washers [r, c, R, r_hole] and plates [r, c, h, w, hole radius] (two round holes); some are cut by the frame. The picture is gray (background about 58,
   parts about 186, seeded noise σ 6), thresholded at 120 like an inspection camera would */
R.W3 = 320; R.H3 = 200;
R.WASH = [[52, 70, 26, 10], [140, 46, 22, 9], [96, 168, 24, 10], [40, 250, 20, 8], [158, 222, 25, 9], [196, 120, 22, 9], [106, -6, 20, 8], [70, 322, 24, 10]];
R.PLATES = [[110, 270, 34, 26, 5]];   /* centre row, centre column, height, width, hole radius: holes at a quarter of the height above and below the centre */
R.T3 = 120;
R.conv = (() => { let M = null; return () => { if (M) return M; const w = R.W3, h = R.H3, rnd = IP.rng(31), g = IP.img(w, h), truth = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let on = 0;
    for (const [r, c, Ro, ri] of R.WASH) { const d = Math.hypot(y - r, x - c); if (d <= Ro && d > ri) on = 1; }
    for (const [r, c, ph, pw, hr] of R.PLATES) { if (Math.abs(y - r) <= ph / 2 && Math.abs(x - c) <= pw / 2 && Math.hypot(y - (r - ph / 4), x - c) > hr && Math.hypot(y - (r + ph / 4), x - c) > hr) on = 1; }
    const base = on ? 186 - 0.04 * x : 58 + 0.03 * x; truth[y * w + x] = on; g.d[y * w + x] = Math.max(0, Math.min(255, Math.round(base + 6 * IP.gauss(rnd)))); }
  const bw = IP.threshold(g, R.T3); M = { img: g, bw, truth }; return M; }; })();
const C3 = {};
/* the chain of the page: objects, cleared border (and what touched it), filled holes, areas of the parts left */
R.chain = (bw = R.conv().bw, key = 'conv') => { if (key && C3[key]) return C3[key]; const W = bw.w, H = bw.h, m = IP.img(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x === 0 || y === 0 || x === W - 1 || y === H - 1) m.d[y * W + x] = bw.d[y * W + x];
  const touch = IP.reconstruct(m, bw, 8), inner = IP.sub(bw, touch.out), filled = IP.fillHoles(inner), filledRec = IP.fillHolesRec(inner), L0 = IP.label(bw), L1 = IP.label(inner), L2 = IP.label(filled);
  const r = { bw, marker: m, touch: touch.out, steps: touch.steps, inner, filled, same: IP.same(filled, filledRec), n0: L0.n - 1, n1: L1.n - 1, holes: IP.nz(filled) - IP.nz(inner),
    areas: L1.stats.slice(1).map(s => s.area), areasF: L2.stats.slice(1).map(s => s.area), pxTouch: IP.nz(touch.out) };
  if (key) C3[key] = r; return r; };
/* colour views: kept white, removed red, filled holes blue */
R.view = (bw, keep, extra, col = [214, 69, 65], col2 = [66, 133, 244]) => { const o = IP.rgb(bw.w, bw.h);
  for (let i = 0; i < bw.d.length; i++) { const k = keep.d[i], b = bw.d[i], e = extra ? extra.d[i] && !b : 0, rgb = k ? [245, 245, 245] : b ? col : e ? col2 : [28, 32, 40];
    o.d[3 * i] = rgb[0]; o.d[3 * i + 1] = rgb[1]; o.d[3 * i + 2] = rgb[2]; } return o; };
R.ask3 = () => { const c = R.chain(); return { n0: c.n0, n1: c.n1 }; };   /* computed on first use (about 0.3 s) */

/* ---------- the intro figure: an L-shaped object, a separate block and a marker; the growth inside the mask ---------- */
R.DEMO = { w: 10, h: 6, rects: [[1, 4, 1, 2], [3, 4, 3, 6], [0, 1, 7, 9]], mk: [1, 1] };
R.demo = () => { const D = R.DEMO, m = R.rects(D.w, D.h, D.rects); return { mask: m, steps: R.grow(R.one(D.w, D.h, ...D.mk), m, 8) }; };
})(typeof window !== 'undefined' ? window : globalThis);
