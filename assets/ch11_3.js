/* ch11_3.js — the numbers and pictures of page 11.3 (distance transform and watershed; Gonzalez 4e 10.7, OpenCV's watershed tutorial).
   Loads in deno too: no DOM at load time.
   Problem 1: cv.distanceTransform on a small grid (one background pixel in a corner): the chamfer masks of OpenCV (L2 3×3, L2 5×5, L1, C) against
   the exact distance.
   Problem 2: cv.watershed by hand on a strip 13 × 3 (the border rows and columns become −1, so only the middle row floods): two markers, FIFO queues
   by the difference to the neighbour, a pixel that touches two labels becomes −1.
   Problem 3: touching pills: Otsu → opening → sure background → distance transform → sure foreground (dist > k·max) → markers → watershed. */
(function (global) {
'use strict';
const CH = global.CH11 = global.CH11 || {};
const IP = global.IP;
const W = CH.ws = {};

/* ---------- problem 1: the distance transform on a grid ---------- */
W.GW = 11; W.GH = 8;
/* the metrics of the page: key → [distanceType, maskSize] (maskSize 0 = cv.DIST_MASK_PRECISE) and the OpenCV call */
W.METRICS = { l25: ['L2', 5], l23: ['L2', 3], l1: ['L1', 3], c: ['C', 3], exact: ['L2', 0] };
W.CVNAME = { l25: 'cv.DIST_L2, 5', l23: 'cv.DIST_L2, 3', l1: 'cv.DIST_L1, 3', c: 'cv.DIST_C, 3', exact: 'cv.DIST_L2, cv.DIST_MASK_PRECISE' };
/* presets: 'corner' = every pixel object (255) except one background pixel at (row 0, column 0) — the asked one; 'block' = an object block with a
   background frame — the start state; 'notch' = a block with a background notch cut into it; 'blank' = all background */
W.grid = name => { const o = IP.img(W.GW, W.GH);
  for (let r = 0; r < W.GH; r++) for (let c = 0; c < W.GW; c++) { let v = 0;
    if (name === 'corner') v = r || c ? 255 : 0;
    else if (name === 'block') v = r >= 1 && r <= W.GH - 2 && c >= 1 && c <= W.GW - 2 ? 255 : 0;
    else if (name === 'notch') v = r >= 1 && r <= W.GH - 2 && c >= 1 && c <= W.GW - 2 && !(c >= 4 && c <= 6 && r >= 1 && r <= 3) ? 255 : 0;
    o.d[r * W.GW + c] = v; }
  return o; };
W.dist = (bw, key) => IP.distanceTransform(bw, ...W.METRICS[key]);
/* the asked pixel: row 2, column 2 of the 'corner' grid (two steps down and two across from the only background pixel) */
W.ASK1 = (() => { const g = W.grid('corner'), at = key => W.dist(g, key).f[2 * W.GW + 2]; return { row: 2, col: 2, l25: at('l25'), l23: at('l23'), l1: at('l1'), cheb: at('c'), exact: at('exact') }; })();
/* the 16-bit fixed-point coefficients OpenCV adds (value · 65536, rounded) */
W.FIX = { a5: 65536, b5: 91750, c5: 143976, a3: 62587, b3: 89738 };

/* ---------- problem 2: the watershed on a strip ---------- */
/* the middle row of a 13 × 3 picture: columns 1…11 carry these values (columns 0 and 12 are border and become −1) */
W.ROW = [70, 50, 30, 50, 80, 120, 90, 60, 40, 60, 75];
W.SW = 13; W.SH = 3;
W.MK = [3, 9];   /* the asked markers: label 1 at column 3 (value 30), label 2 at column 9 (value 40) */
W.MK0 = [3, 5];  /* the start state: label 1 at column 3, label 2 at column 5 (on the slope of the left basin): the line falls at column 4 */
W.strip = (row = W.ROW) => { const o = IP.img(W.SW, W.SH); for (let r = 0; r < W.SH; r++) for (let c = 0; c < W.SW; c++) o.d[r * W.SW + c] = c >= 1 && c <= row.length ? row[c - 1] : 90; return o; };
/* OpenCV's watershed replayed with a log: every pop with its column, the queue it came from (its priority) and the label it got; the queue
   contents after each pop. The final labels equal IP.watershed (tested). Returns { steps: [{ col, pri, lab, labels (13), queued [[col, pri]] }], final } */
W.flood = (row = W.ROW, mk = W.MK) => { const w = W.SW, h = W.SH, img = W.strip(row), m = new Int32Array(w * h); m[1 * w + mk[0]] = 1; m[1 * w + mk[1]] = 2;
  const IQ = -2, WS = -1, d = img.d, diff = (a, b) => Math.abs(d[a] - d[b]), Q = Array.from({ length: 256 }, () => []), head = new Int32Array(256), pri = {};
  for (let x = 0; x < w; x++) { m[x] = WS; m[(h - 1) * w + x] = WS; } for (let y = 0; y < h; y++) { m[y * w] = WS; m[y * w + w - 1] = WS; }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; if (m[p] < 0) m[p] = 0;
    if (m[p] === 0 && (m[p - 1] > 0 || m[p + 1] > 0 || m[p - w] > 0 || m[p + w] > 0)) { let idx = 256; for (const q of [p - 1, p + 1, p - w, p + w]) if (m[q] > 0) idx = Math.min(idx, diff(p, q)); Q[idx].push(p); pri[p] = idx; m[p] = IQ; } }
  const snap = () => Array.from({ length: w }, (_, x) => m[w + x]), queued = () => { const L = []; for (let i = 0; i < 256; i++) for (let k = head[i]; k < Q[i].length; k++) L.push([Q[i][k] % w, i]); return L; };
  const steps = [{ col: null, pri: null, lab: null, labels: snap(), queued: queued() }];
  let act = 0; while (act < 256 && head[act] >= Q[act].length) act++;
  if (act < 256) for (;;) { if (head[act] >= Q[act].length) { let i = act + 1; while (i < 256 && head[i] >= Q[i].length) i++; if (i === 256) break; act = i; }
    const p = Q[act][head[act]++], from = act; let lab = 0;
    for (const q of [p - 1, p + 1, p - w, p + w]) { const t = m[q]; if (t > 0) { if (lab === 0) lab = t; else if (t !== lab) lab = WS; } }
    m[p] = lab;
    if (lab !== WS) for (const q of [p - 1, p + 1, p - w, p + w]) if (m[q] === 0) { const t = diff(p, q); Q[t].push(q); pri[q] = t; act = Math.min(act, t); m[q] = IQ; }
    steps.push({ col: p % w, pri: from, lab, labels: snap(), queued: queued() }); }
  return { steps, final: snap(), img }; };
W.ASK2 = (() => { const f = W.flood(); return { line: f.final.map((v, x) => v === -1 && x > 0 && x < W.SW - 1 ? x : null).filter(v => v !== null), lab5: f.final[5], lab7: f.final[7] }; })();

/* ---------- problem 3: touching pills ---------- */
W.PW = 320; W.PH = 220;
/* x, y, r: 5 single pills (two of them small: r 11 and 13), 3 touching pairs, 1 cluster of 3 (14 pills; the threshold sees 9 blobs) */
W.PILLS = [[36, 36, 17], [284, 36, 18], [240, 190, 13], [290, 190, 17], [36, 190, 11],
  [95, 60, 19], [128, 60, 18], [200, 50, 18], [223, 73, 18], [60, 110, 18], [60, 143, 19],
  [150, 130, 18], [182, 130, 18], [166, 158, 18]];
W.DUST = [[120, 110], [250, 120], [20, 100], [300, 110], [110, 195], [205, 200]];   /* 2 × 2 bright specks on the tray (removed by the opening) */
let PL = null;
W.pills = () => { if (PL) return PL; const w = W.PW, h = W.PH, rnd = IP.rng(311), im = IP.img(w, h), truth = new Int16Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = 46 + 10 * x / w + 6 * y / h, best = 0;
    /* each pill a dome (208 in the middle, 150 at the rim, antialiased edge); where pills touch the brighter dome wins, so a dark crease runs along the contact */
    let top = -1, tc = 0; W.PILLS.forEach(([cx, cy, r], k) => { const dd = Math.hypot(x - cx, y - cy), cov = Math.max(0, Math.min(1, r + 0.5 - dd));
      if (cov > 0) { const dome = 208 - 58 * Math.min(1, dd / r) ** 2; if (dome > top) { top = dome; tc = Math.max(tc, cov); } else tc = Math.max(tc, cov); if (cov >= 0.5 && !best) best = k + 1; } });
    if (top >= 0) v = v * (1 - tc) + top * tc;
    W.DUST.forEach(([dx, dy]) => { if (x >= dx && x < dx + 2 && y >= dy && y < dy + 2) v = 190; });
    truth[i] = best; im.d[i] = Math.max(0, Math.min(255, Math.round(v + 4 * IP.gauss(rnd)))); }
  return (PL = { img: im, truth }); };
const K3 = () => IP.getSE('rect', 3), RC = new Map();
/* the OpenCV tutorial recipe on any gray picture g: o = { inv (THRESH_BINARY_INV), it (the opening's iterations), bgIt (the sure background's
   dilations), k (the share of the largest distance for the sure foreground) }; every stage is kept for the page and the program */
W.st = {
  /* cv.threshold(gray, 0, 255, THRESH_BINARY (or _INV) + THRESH_OTSU) and the objects it gives */
  thr: (g, inv) => { const T = IP.otsu(IP.hist(g)).T, bw = IP.threshold(g, T, 255, inv ? 'binary_inv' : 'binary'); return { T, bw, n0: IP.label(bw).n - 1 }; },
  /* cv.morphologyEx(bw, MORPH_OPEN, 3 × 3, iterations=it) */
  open: (bw, it) => { const open = it ? IP.morphEx(bw, 'open', K3(), { iterations: it }) : bw; return { open, nOpen: IP.label(open).n - 1 }; },
  /* cv.dilate(opening, 3 × 3, iterations=n): what is not in it is surely background */
  bg: (open, n) => { const sureBg = n ? IP.morph(open, 'dilate', K3(), { iterations: n }) : open; return { sureBg, nBg: IP.nz(sureBg) }; },
  /* cv.distanceTransform(opening, DIST_L2, 5) and its largest value */
  dist: open => { const dist = IP.distanceTransform(open, 'L2', 5); let max = 0; for (const v of dist.f) if (v > max) max = v; return { dist, max }; },
  /* cv.threshold(dist, k · dist.max(), 255, 0): the comparison is in float32, as OpenCV's */
  fg: (dist, max, k) => { const thr = Math.fround(k * max), sureFg = IP.img(dist.w, dist.h); for (let i = 0; i < dist.f.length; i++) if (dist.f[i] > thr) sureFg.d[i] = 255;
    const cc = IP.label(sureFg); return { thr, sureFg, nFg: IP.nz(sureFg), cc, nMk: cc.n - 1 }; },
  /* unknown = sure_bg − sure_fg; markers = connectedComponents(sure_fg) + 1, unknown → 0 */
  mk: (sureBg, sureFg, cc) => { const unknown = IP.sub(sureBg, sureFg), mk0 = new Int32Array(sureFg.w * sureFg.h);
    for (let i = 0; i < mk0.length; i++) mk0[i] = unknown.d[i] ? 0 : cc.labels[i] + 1; return { unknown, nUnknown: IP.nz(unknown), markers0: mk0 }; },
  /* cv.watershed: the regions (labels > 1) and the pixels on lines (−1, the picture's border included) */
  ws: (g, mk0) => { const ws = IP.watershed(g, mk0).markers, labs = new Set(); let line = 0; for (const v of ws) { if (v > 1) labs.add(v); if (v === -1) line++; } return { ws, nWs: labs.size, line }; } };
W.run = (g, o = {}) => { const inv = !!o.inv, it = o.it ?? 2, bgIt = o.bgIt ?? 3, k = o.k ?? 0.5, S = W.st;
  const a = S.thr(g, inv), b = S.open(a.bw, it), c = S.bg(b.open, bgIt), d = S.dist(b.open), e = S.fg(d.dist, d.max, k), f = S.mk(c.sureBg, e.sureFg, e.cc), h = S.ws(g, f.markers0);
  return { g, inv, it, bgIt, k, ...a, ...b, ...c, ...d, ...e, ...f, ...h }; };
/* the recipe on the pills, cached; with how the regions match the pills, by the pills' centres: found = a region holding exactly one centre;
   merged = a region holding 2 or more centres; missed = a centre on the background or on a line; extra = a region with no centre (over-splitting) */
W.recipe = (k = 0.5, it = 2) => { const key = k + '|' + it; if (RC.has(key)) return RC.get(key);
  const P = W.pills(), r = W.run(P.img, { k, it }), per = new Map(); let missed = 0;
  W.PILLS.forEach(([x, y]) => { const v = r.ws[y * W.PW + x]; if (v > 1) per.set(v, (per.get(v) || 0) + 1); else missed++; });
  let found = 0, merged = 0, extra = 0; per.forEach(n => { if (n === 1) found++; else merged++; }); new Set(r.ws).forEach(v => { if (v > 1 && !per.has(v)) extra++; });
  Object.assign(r, { found, missed, merged, extra }); if (RC.size > 40) RC.clear(); RC.set(key, r); return r; };
/* the touching pills (indices into W.PILLS) and, on the distance picture of the opened threshold, each pill's peak and each contact's neck: the
   neck is the highest level t at which the two centres are still joined inside dist > t (the lowest point on the best path between the peaks).
   Two pills get separate markers when k · max ≥ neck; a pill keeps its marker while k · max < its peak */
W.PAIRS = [[5, 6], [7, 8], [9, 10], [11, 12], [11, 13], [12, 13]];
/* the neck between two pixels a and b of a distance picture: the highest level t at which they are still joined (8-connected) inside dist > t */
W.neckOf = (D, a, b) => { const d = D.f, w = D.w, h = D.h;
  const joined = t => { if (!(d[a] > t) || !(d[b] > t)) return false; const seen = new Uint8Array(w * h), st = [a]; seen[a] = 1; while (st.length) { const p = st.pop(); if (p === b) return true; const x = p % w, y = (p - x) / w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const q = yy * w + xx; if (!seen[q] && d[q] > t) { seen[q] = 1; st.push(q); } } } return false; };
  const vals = [...new Set(Array.from(d).filter(v => v > 0))].sort((x, y) => x - y); if (!vals.length || !joined(0)) return 0;
  let lo = 0, hi = vals.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (joined(vals[m - 1])) lo = m; else hi = m - 1; } return vals[lo]; };
let NK = null;
W.necks = () => { if (NK) return NK; const r = W.recipe(W.K), d = r.dist.f, w = W.PW, h = W.PH, at = ([x, y]) => y * w + x;
  const neck = (i, j) => W.neckOf(r.dist, at(W.PILLS[i]), at(W.PILLS[j]));
  const peaks = W.PILLS.map(([x, y, rr]) => { let m = 0; for (let yy = y - rr; yy <= y + rr; yy++) for (let xx = x - rr; xx <= x + rr; xx++) if (xx >= 0 && yy >= 0 && xx < w && yy < h && Math.hypot(xx - x, yy - y) <= rr) m = Math.max(m, d[yy * w + xx]); return m; });
  const necks = W.PAIRS.map(([i, j]) => neck(i, j)), max = r.max, hiNeck = Math.max(...necks), loPeak = Math.min(...peaks);
  return (NK = { peaks, necks, max, hiNeck, loPeak, kLo: hiNeck / max, kHi: loPeak / max }); };
W.K = 0.5;          /* the asked k */
W.K0 = 0.3;         /* the start state */
W.K7 = 0.7;         /* the OpenCV tutorial's k */
W.ASK3 = (() => { const r = W.recipe(W.K); return { n0: r.n0, nOpen: r.nOpen, nWs: r.nWs, n07: W.recipe(W.K7).nWs }; })();
/* colour pictures: watershed labels (1 = background, dark), −1 lines red; markers; distance as gray */
const PAL = [[66, 133, 244], [234, 67, 53], [251, 188, 5], [52, 168, 83], [171, 71, 188], [0, 172, 193], [255, 112, 67], [158, 157, 36], [92, 107, 192], [240, 98, 146], [38, 166, 154], [255, 167, 38], [121, 85, 72], [124, 179, 66], [41, 182, 246], [236, 64, 122]];
W.colorOf = lab => PAL[(lab - 2 + PAL.length * 4) % PAL.length];
W.wsView = (r, g = W.pills().img) => { const o = IP.rgb(g.w, g.h); for (let i = 0; i < r.ws.length; i++) { const v = r.ws[i], gv = g.d[i];
    const c = v === -1 ? [255, 40, 40] : v > 1 ? W.colorOf(v).map((x, j) => Math.round(0.55 * x + 0.45 * gv)) : [Math.round(gv * 0.35), Math.round(gv * 0.35), Math.round(gv * 0.4)];
    o.d[3 * i] = c[0]; o.d[3 * i + 1] = c[1]; o.d[3 * i + 2] = c[2]; } return o; };
W.mkView = r => { const g = r.sureFg, o = IP.rgb(g.w, g.h); for (let i = 0; i < g.d.length; i++) { const v = r.markers0[i];
    const c = v === 0 ? [150, 150, 150] : v === 1 ? [24, 28, 36] : W.colorOf(v); o.d[3 * i] = c[0]; o.d[3 * i + 1] = c[1]; o.d[3 * i + 2] = c[2]; } return o; };
W.distView = r => { const o = IP.img(r.dist.w, r.dist.h); for (let i = 0; i < r.dist.f.length; i++) o.d[i] = Math.round(255 * r.dist.f[i] / (r.max || 1)); return o; };
/* markers counted for a range of k (for the chart): the count of sure-foreground blobs and of pills found once */
W.KS = [0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9];
/* the distance along the line through the centres of the vertical pair (60, 110) and (60, 143): column 60, rows 86…168 (the intro figure) */
W.PROF = { x: 60, y0: 86, y1: 168, pair: 2 };
W.profile = () => { const r = W.recipe(W.K), ys = [], v = []; for (let y = W.PROF.y0; y <= W.PROF.y1; y++) { ys.push(y); v.push(r.dist.f[y * W.PW + W.PROF.x]); } return { ys, v, max: r.max, thr: r.thr, neck: W.necks().necks[W.PROF.pair] }; };
/* ---------- the 3-D view of problem 1: two discs of radius 22 whose centres are d apart, in a 120 × 80 picture ---------- */
W.DW = 120; W.DH = 80; W.DR = 22;
W.D0 = { d: 36, k: 0.3 };   /* the start state */
const DC = new Map();
W.discs = d => { if (DC.has(d)) return DC.get(d); const w = W.DW, h = W.DH, bw = IP.img(w, h), xa = 60 - d / 2, xb = 60 + d / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - xa, y - 40) <= W.DR || Math.hypot(x - xb, y - 40) <= W.DR) bw.d[y * w + x] = 255;
  const dist = IP.distanceTransform(bw, 'L2', 5); let max = 0; for (const v of dist.f) if (v > max) max = v;
  const a = 40 * w + Math.round(xa), b = 40 * w + Math.round(xb), o = { d, bw, dist, max, pa: dist.f[a], pb: dist.f[b], neck: W.neckOf(dist, a, b), exact: d < 2 * W.DR ? Math.sqrt(W.DR * W.DR - d * d / 4) : 0 };
  if (DC.size > 60) DC.clear(); DC.set(d, o); return o; };
/* how many sure-foreground blobs a cut at k · max leaves */
W.cut = (o, k) => { const thr = Math.fround(k * o.max), fg = IP.img(o.bw.w, o.bw.h); for (let i = 0; i < fg.d.length; i++) if (o.dist.f[i] > thr) fg.d[i] = 255; return { thr, fg, n: IP.label(fg).n - 1 }; };
/* the neck of a touching pair: half the width where two discs of radius r1, r2 at distance d meet (the distance transform there) */
W.neck = (r1, r2, d) => { const a = (d * d + r1 * r1 - r2 * r2) / (2 * d); return Math.sqrt(Math.max(0, r1 * r1 - a * a)); };
})(typeof window !== 'undefined' ? window : globalThis);
