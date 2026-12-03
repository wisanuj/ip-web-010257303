/* ch11_1.js — the numbers and pictures of page 11.1 (the Hough transform: lines and circles, Gonzalez 4e section 10.2). Loads in deno too: no DOM at load time.
   Problem 1: point–line duality by hand on an 8 × 6 grid: each point (x, y) gives the curve ρ = x cos θ + y sin θ; the points (4, 0), (2, 2), (0, 4)
   on x + y = 4 cross at θ = 45°, ρ = 4/√2 ≈ 2.83; the accumulator of IP.houghLines on the grid at two cell sizes.
   Problem 2: a box lying 20° askew on a conveyor with dashed lane marks and two washers (320 × 200): Canny, cv.HoughLines (threshold), the
   accumulator as a picture, the box's tilt from θ, cv.HoughLinesP (minLineLength, maxLineGap).
   Problem 3: coins and a washer on a tray (two coins touch): cv.HoughCircles (dp, minDist, param1, param2, minRadius, maxRadius).
   The program walkthrough runs on the conveyor picture (lines, segments and the washers). Engine: IP.houghLines / houghLinesP / houghCircles / Canny. */
(function (global) {
'use strict';
const CH = global.CH11 = global.CH11 || {};
const IP = global.IP;
const H = CH.hough = {};
const DEG = Math.PI / 180;
H.DEG = DEG;
const r2 = v => Math.round(v * 100) / 100;

/* ---------- problem 1: point–line duality by hand ---------- */
H.GW = 8; H.GH = 6;   /* x = column 0…7 (right), y = row 0…5 (down), as in OpenCV */
H.PTS1 = [[4, 0], [2, 2], [0, 4]];   /* the asked points, on x + y = 4 */
H.START1 = [[1, 1], [6, 2], [2, 4]];   /* the start state: three points on no common line */
H.rho = (x, y, deg) => x * Math.cos(deg * DEG) + y * Math.sin(deg * DEG);
H.ASK1 = { rho: 4 / Math.SQRT2, theta: 45 };
H.grid = pts => { const g = IP.img(H.GW, H.GH); pts.forEach(([x, y]) => { g.d[y * H.GW + x] = 255; }); return g; };
/* two cell sizes for the accumulator: fine (θ 5°, ρ 0.2) and OpenCV's usual (θ 1°, ρ 1); on the 8 × 6 grid numrho is odd for both
   (145 and 29), so OpenCV's reported ρ = (r − (numrho − 1)/2)·ρ is exactly the cell's centre */
H.RES = { fine: { rho: 0.2, theta: 5 }, cv: { rho: 1, theta: 1 } };
H.acc1 = (pts, res) => { const L = IP.houghLines(H.grid(pts), res.rho, res.theta * DEG, 1); L.half = (L.numrho - 1) >> 1; L.res = res; return L; };
/* votes of cell (n, r) and the cell's centre */
H.cell = (L, n, r) => L.acc[(n + 1) * L.st + r + 1];
H.cellRho = (L, r) => (r - L.half) * L.res.rho;
H.maxVotes = L => { let m = 0; for (let n = 0; n < L.numangle; n++) for (let r = 0; r < L.numrho; r++) m = Math.max(m, H.cell(L, n, r)); return m; };
/* the cells holding the most votes (a "plateau" when several θ share them) */
H.topCells = L => { const m = H.maxVotes(L), out = []; if (!m) return { m, cells: out };
  for (let n = 0; n < L.numangle; n++) for (let r = 0; r < L.numrho; r++) if (H.cell(L, n, r) === m) out.push({ theta: n * L.res.theta, rho: r2(H.cellRho(L, r)), n, r }); return { m, cells: out }; };
/* where the curves of two points cross: (x1 − x2) cos θ + (y1 − y2) sin θ = 0, θ in [0°, 180°) */
H.cross = (p, q) => { if (p[0] === q[0] && p[1] === q[1]) return null; let th = Math.atan2(-(p[0] - q[0]), p[1] - q[1]) / DEG; th = ((th % 180) + 180) % 180; if (th > 179.9999) th = 0; return { theta: th, rho: H.rho(p[0], p[1], th) }; };
/* the line ρ = x cos θ + y sin θ clipped to a box [x0, x1] × [y0, y1] → two points, or null */
H.clip = (rho, deg, x0, y0, x1, y1) => { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG), P = [];
  if (Math.abs(s) > 1e-9) [x0, x1].forEach(x => { const y = (rho - x * c) / s; if (y >= y0 - 1e-9 && y <= y1 + 1e-9) P.push([x, y]); });
  if (Math.abs(c) > 1e-9) [y0, y1].forEach(y => { const x = (rho - y * s) / c; if (x >= x0 - 1e-9 && x <= x1 + 1e-9) P.push([x, y]); });
  if (P.length < 2) return null; let a = P[0], b = P[1], best = -1;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d > best) { best = d; a = P[i]; b = P[j]; } }
  return [a, b]; };
/* the answers of problem 1 from the engine: fine cells → one peak at (45°, 2.8) with 3 votes; OpenCV's usual cells → a band of θ with 3 votes */
H.P1 = (() => { const F = H.acc1(H.PTS1, H.RES.fine), C = H.acc1(H.PTS1, H.RES.cv), tf = H.topCells(F), tc = H.topCells(C);
  return { fine: { line: F.lines[0], cells: tf.cells, m: tf.m, numrho: F.numrho, numangle: F.numangle }, cv: { line: C.lines[0], cells: tc.cells, m: tc.m, numrho: C.numrho, numangle: C.numangle,
    from: Math.min(...tc.cells.map(c => c.theta)), to: Math.max(...tc.cells.map(c => c.theta)) } }; })();

/* ---------- drawing on a colour copy, as cv.line / cv.circle would (thickness 1 or 2) ---------- */
H.bgr = g => { const o = IP.rgb(g.w, g.h); for (let i = 0, n = g.w * g.h; i < n; i++) o.d[3 * i] = o.d[3 * i + 1] = o.d[3 * i + 2] = g.d[i]; return o; };
const dot = (o, x, y, col, th) => { const pts = th >= 2 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]; for (const [dx, dy] of pts) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= o.w || Y >= o.h) continue; const i = 3 * (Y * o.w + X); o.d[i] = col[0]; o.d[i + 1] = col[1]; o.d[i + 2] = col[2]; } };
H.line = (o, x1, y1, x2, y2, col, th = 1) => { x1 = Math.round(x1); y1 = Math.round(y1); x2 = Math.round(x2); y2 = Math.round(y2);
  const dx = Math.abs(x2 - x1), dy = -Math.abs(y2 - y1), sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1; let e = dx + dy, x = x1, y = y1;
  for (let k = 0; k < 4000; k++) { dot(o, x, y, col, th); if (x === x2 && y === y2) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x += sx; } if (e2 <= dx) { e += dx; y += sy; } } return o; };
H.circle = (o, cx, cy, r, col, th = 1) => { const n = Math.max(24, Math.ceil(2 * Math.PI * r)); let px = null, py = null;
  for (let k = 0; k <= n; k++) { const a = 2 * Math.PI * k / n, x = Math.round(cx + r * Math.cos(a)), y = Math.round(cy + r * Math.sin(a)); if (px !== null) H.line(o, px, py, x, y, col, th); px = x; py = y; } return o; };
/* a line (ρ, θ) drawn the way the OpenCV tutorial does: x0 = ρ cos θ, y0 = ρ sin θ, ± 1000 along the line */
H.lineEnds = (rho, theta) => { const a = Math.cos(theta), b = Math.sin(theta), x0 = a * rho, y0 = b * rho; return [Math.trunc(x0 - 1000 * b), Math.trunc(y0 + 1000 * a), Math.trunc(x0 + 1000 * b), Math.trunc(y0 - 1000 * a)]; };
/* a segment's length and angle: + = rising to the right (y points down), folded into [−90°, 90°) */
H.segLen = s => Math.hypot(s[2] - s[0], s[3] - s[1]);
H.segAng = s => { const a = Math.atan2(s[1] - s[3], s[2] - s[0]) / DEG; return ((a + 90) % 180 + 180) % 180 - 90; };   /* = Python's (a + 90) % 180 - 90: [−90°, 90°) */
/* a heat picture of an Int32 accumulator (dark → purple → orange → yellow), (votes/max)^gamma so weak curves still show */
const HEAT = v => { const s = [[16, 18, 32], [72, 30, 110], [180, 50, 90], [244, 130, 40], [252, 232, 120]], x = Math.max(0, Math.min(1, v)) * 4, i = Math.min(3, Math.floor(x)), f = x - i;
  return s[i].map((c, k) => Math.round(c + (s[i + 1][k] - c) * f)); };
H.heat = (w, h, get, max, gamma = 0.5) => { const o = IP.rgb(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = HEAT(Math.pow(get(x, y) / max, gamma)), i = 3 * (y * w + x); o.d[i] = c[0]; o.d[i + 1] = c[1]; o.d[i + 2] = c[2]; } return o; };

/* ---------- problem 2: a box askew on a conveyor ---------- */
/* belt 62 ± texture; two dashed lane marks (rows 16–21 and 178–183, dashes 34 px with 10-px gaps); a box 124 × 66 turned 20° (rising to the right),
   centre (170, 104); two washers (outer/inner radius 24/9 at (52, 98) and 20/7 at (282, 104)); camera noise σ 4, seed 111 */
H.BOX = { cx: 170, cy: 104, L: 124, W: 66, tilt: 20 };
H.WASH2 = [{ x: 52, y: 98, R: 24, r: 9 }, { x: 282, y: 104, R: 20, r: 7 }];
H.RAILS = [16, 178];
let CONV = null;
H.conv = () => { if (CONV) return CONV; const W = 320, Hh = 200, rnd = IP.rng(111), g = IP.img(W, Hh), al = H.BOX.tilt * DEG, ca = Math.cos(al), sa = Math.sin(al);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { let v = 62 + 3 * Math.sin(x * 0.7) * Math.sin(y * 0.5);
    for (const ry of H.RAILS) if (y >= ry && y < ry + 6 && ((x + 7) % 44) < 34) v = 176;
    const dx = x - H.BOX.cx, dy = y - H.BOX.cy, u = dx * ca - dy * sa, w = dx * sa + dy * ca;
    if (Math.abs(u) <= H.BOX.L / 2 && Math.abs(w) <= H.BOX.W / 2) v = 186;
    for (const p of H.WASH2) { const d = Math.hypot(x - p.x, y - p.y); if (d <= p.R && d >= p.r) v = 180; }
    g.d[y * W + x] = Math.max(0, Math.min(255, Math.round(v + 4 * IP.gauss(rnd)))); }
  const blur = IP.GaussianBlur(g, 5), E = IP.Canny(blur, 50, 150).edges;
  return (CONV = { img: g, blur, E, nEdge: IP.nz(E) }); };
const LC = new Map();
H.lines = T => { const k = 'L' + T; if (!LC.has(k)) LC.set(k, IP.houghLines(H.conv().E, 1, DEG, T)); return LC.get(k); };
H.segs = (T, len, gap) => { const k = `P${T}/${len}/${gap}`; if (!LC.has(k)) LC.set(k, IP.houghLinesP(H.conv().E, 1, DEG, T, len, gap)); return LC.get(k); };
H.NUMRHO = 2 * (320 + 200) + 1;   /* 1041 */
H.RHO_VIEW = [-330, 380];   /* the ρ range the picture can reach (−w … √(w² + h²)) shown in the accumulator view */
let AV = null;
H.accView = () => { if (AV) return AV; const L = H.lines(1e9), half = (L.numrho - 1) >> 1, r0 = H.RHO_VIEW[0] + half, r1 = H.RHO_VIEW[1] + half; let m = 1;
  for (let n = 0; n < L.numangle; n++) for (let r = r0; r <= r1; r++) m = Math.max(m, L.acc[(n + 1) * L.st + r + 1]);
  return (AV = { img: H.heat(L.numangle, r1 - r0 + 1, (n, y) => L.acc[(n + 1) * L.st + (r1 - y) + 1], m, 0.4), max: m, rhoTop: r1 - half, rhoBot: r0 - half, numangle: L.numangle, numrho: L.numrho }); };
H.ASK2 = (() => { const L = H.lines(100); return { T: 100, n: L.lines.length, tilt: 90 - Math.round(L.lines.filter(l => Math.abs(l.theta / DEG - 90) > 5)[0].theta / DEG) }; })();
H.START2 = { T: 150, len: 40, gap: 5 };
/* line kinds for the readout: rail (θ = 90° ± 2, ρ near a rail), box long edge (θ 70° ± 2), box short edge (θ 160° ± 2), other */
H.kind = l => { const th = l.theta / DEG, rho = l.rho; if (Math.abs(th - 90) <= 2 && H.RAILS.some(ry => rho >= ry - 3 && rho <= ry + 8)) return 'rail';
  if (Math.abs(th - (90 - H.BOX.tilt)) <= 2) return 'long'; if (Math.abs(th - (180 - H.BOX.tilt)) <= 2) return 'short'; return 'other'; };

/* ---------- problem 3: coins and a washer on a tray ---------- */
/* tray 66 + a gentle ramp and texture; coins radius 28 (two touching, centres 56 apart), 22, 16 and 20; a washer 32/13; noise σ 5, seed 211 */
H.COINS = [{ x: 64, y: 66, R: 28 }, { x: 120, y: 66, R: 28 }, { x: 92, y: 148, R: 22 }, { x: 196, y: 104, R: 32, r: 13 }, { x: 278, y: 48, R: 16 }, { x: 272, y: 150, R: 20 }];
let COIN = null;
H.coins = () => { if (COIN) return COIN; const W = 320, Hh = 200, rnd = IP.rng(211), g = IP.img(W, Hh);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { let v = 66 + 0.05 * x + 3 * Math.sin(x * 0.8 + y * 0.3);
    for (const c of H.COINS) { const d = Math.hypot(x - c.x, y - c.y); if (d <= c.R && (!c.r || d >= c.r)) v = 178 + 14 * Math.cos(d / c.R * 2.4); }
    g.d[y * W + x] = Math.max(0, Math.min(255, Math.round(v + 5 * IP.gauss(rnd)))); }
  return (COIN = { img: g, blur: IP.GaussianBlur(g, 5) }); };
H.DEF3 = { dp: 1, minDist: 20, p1: 100, p2: 30, minR: 5, maxR: 50 };   /* the asked settings */
H.START3 = { dp: 1, minDist: 20, p1: 100, p2: 8, minR: 5, maxR: 25 };   /* the start: param2 too low and maxRadius too small */
const CC = new Map();
H.circles = o => { const k = [o.dp, o.minDist, o.p1, o.p2, o.minR, o.maxR].join('/'); if (!CC.has(k)) { if (CC.size > 60) CC.clear(); CC.set(k, IP.houghCircles(H.coins().blur, o.dp, o.minDist, o.p1, o.p2, o.minR, o.maxR)); } return CC.get(k); };
/* which coin a found circle is: centre within 3 px and radius within 2.5 px of an outer (or the washer's inner) edge */
H.match = c => { for (let i = 0; i < H.COINS.length; i++) { const t = H.COINS[i]; if (Math.hypot(c[0] - t.x, c[1] - t.y) > 3) continue;
    if (Math.abs(c[2] - t.R) <= 2.5) return { i, edge: 'outer' }; if (t.r && Math.abs(c[2] - t.r) <= 2.5) return { i, edge: 'inner' }; } return null; };
H.ASK3 = (() => { const R = H.circles(H.DEF3).circles, w = R.find(c => { const m = H.match(c); return m && m.i === 3; }); return { n: R.length, rWasher: w ? w[2] : NaN }; })();
H.f1 = v => Math.fround(v).toFixed(1);   /* a float32 printed to 1 decimal, as Python's round(float(r), 1) */

/* ---------- the program: the conveyor picture, lines, segments and the washers ---------- */
H.prog = {
  blur: (g, k) => IP.GaussianBlur(g, k),
  canny: (b, lo, hi) => IP.Canny(b, lo, hi).edges,
  lines: (E, T) => IP.houghLines(E, 1, DEG, T).lines,
  segs: (E, T, len, gap) => IP.houghLinesP(E, 1, DEG, T, len, gap),
  circles: (b, p2, minDist = 20, maxR = 40) => IP.houghCircles(b, 1, minDist, 100, p2, 5, maxR).circles,
  drawLines: (g, L) => { const o = H.bgr(g); L.forEach(l => { const e = H.lineEnds(l.rho, l.theta); H.line(o, e[0], e[1], e[2], e[3], [255, 0, 0], 1); }); return o; },
  drawSegs: (g, S) => { const o = H.bgr(g); S.forEach(s => H.line(o, s[0], s[1], s[2], s[3], [0, 255, 0], 2)); return o; },
  drawCircles: (g, C) => { const o = H.bgr(g); C.forEach(c => { H.circle(o, Math.round(c[0]), Math.round(c[1]), Math.round(c[2]), [0, 255, 0], 2); H.circle(o, Math.round(c[0]), Math.round(c[1]), 2, [255, 0, 0], 2); }); return o; } };
H.PROG = { k: 5, lo: 50, hi: 150, T: 100, pT: 50, len: 40, gap: 5, p2: 20 };

})(typeof window !== 'undefined' ? window : globalThis);
