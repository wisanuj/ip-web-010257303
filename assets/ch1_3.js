/* ch1_3.js — the numbers and pictures of page 1.3 (lens and sensor). Loads in deno too: no DOM at load time.
   Model: a thin lens. u = distance from the lens to the object, f = focal length, all in mm.
   magnification m = f / (u − f); field of view FOV = sensor size / m = s (u − f) / f.
   The pictures are drawn by code as functions of position on the object in mm, then sampled on the camera's own pixel grid
   (several samples per pixel, averaged: a pixel collects the light that falls on its whole area). */
(function (global) {
'use strict';
const CH = global.CH1 = global.CH1 || {};
const L = CH.lens = {};
const IP = () => global.IP;

L.SENSORS = { '1/3"': [4.8, 3.6], '1/2"': [6.4, 4.8], '2/3"': [8.8, 6.6], '1"': [12.8, 9.6] };
L.RES = { '0.3': [640, 480], '2': [1600, 1200], '5': [2448, 2048] };
L.FOCALS = [4, 6, 8, 12, 16, 25, 35, 50];
L.STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];
L.DEFECT_PX = 3;                       // rule of thumb: a defect needs about 3 pixels across to be found reliably

/* ---------- formulas ---------- */
L.m = (f, u) => f / (u - f);
L.v = (f, u) => f * u / (u - f);                                   // image distance (lens to sensor)
L.fov = (s, f, u) => s * (u - f) / f;                              // = s / m
L.fovShort = (s, f, wd) => s * wd / f;                             // the shortcut of many online calculators
L.aov = (s, f, u) => 2 * Math.atan(L.fov(s, f, u) / (2 * u)) * 180 / Math.PI;   // angle of view, degrees
L.pitch = (sw, px) => sw / px;                                     // pixel pitch on the sensor, mm
L.mmpx = (fovW, px) => fovW / px;                                  // size of one pixel on the object, mm
L.minDefect = (fovW, px) => L.DEFECT_PX * fovW / px;
/* depth of field, circle of confusion c (mm on the sensor): approximate 2Nc(m + 1)/m² = 2Nc·u(u − f)/f², and the exact limits
   from the hyperfocal distance H = f²/(Nc) + f */
L.dofApprox = (N, c, f, u) => 2 * N * c * u * (u - f) / (f * f);
L.limits = (N, c, f, u) => { const H = f * f / (N * c) + f, near = u * (H - f) / (H + u - 2 * f), far = u >= H ? Infinity : u * (H - f) / (H - u); return { H, near, far, dof: far - near }; };
/* diameter of the blur circle on the sensor (mm) for an object at u when the lens is focused at uf */
L.blur = (N, f, uf, u) => f * f / N * Math.abs(u - uf) / (u * (uf - f));
L.light = (N, N0 = 4) => (N0 / N) ** 2;                            // light reaching the sensor, relative to f/N0 (the pictures are exposed for f/4)

/* ---------- the worked examples ---------- */
L.EX = {
  fov: { sensor: '2/3"', f: 25, u: 300, wide: 12 },                 // slide 17: 12 mm against 25 mm
  res: { sensor: '2/3"', f: 25, u: 300, scratch: 0.2, dots: [0.1, 0.2, 0.3, 0.5] },
  /* logistics: the lens 900 mm above the belt, focused 700 mm away; box tops 610, 700, 790 mm from the lens; 2/3" 2 MP, f = 16 mm, c = one pixel */
  dof: { sensor: '2/3"', res: '2', f: 16, cam: 900, uf: 700, tops: [610, 700, 790], xs: [0, 150, -150], N: 8 }
};
L.EX.dof.c = L.pitch(L.SENSORS['2/3"'][0], L.RES['2'][0]);       // 8.8 / 1600 = 0.0055 mm

/* ---------- pictures, as functions of position (X, Y) in mm → gray 0…255 ---------- */
const segD = (X, Y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(X - ax - t * dx, Y - ay - t * dy); };
/* text in the 5 × 7 dot font: top-left corner (x0, y0) with y up, each dot `dot` mm */
L.glyphAt = (str, x0, y0, dot) => { const s = String(str).toUpperCase();
  return (X, Y) => { const k = Math.floor((X - x0) / (6 * dot)); if (k < 0 || k >= s.length) return false; const c = Math.floor((X - x0 - k * 6 * dot) / dot), r = Math.floor((y0 - Y) / dot);
    if (c < 0 || c > 4 || r < 0 || r > 6) return false; const G = IP().GLYPH, g = G[s[k]] || G[' ']; return g[r * 5 + c] === '1'; }; };
/* page 1.3, problem 1: a cutting mat (10 mm grid, darker every 50 mm) with a ruler, a circuit board and washers; floor outside ±600 × ±400 mm */
const RULER_TXT = [0, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600].map(v => L.glyphAt(String(v), -300 + v - (String(v).length * 6 * 0.8 - 0.8) / 2, -145.5, 0.8));
const PCB_TXT = L.glyphAt('LOT 2569', -22, 52, 0.9);
L.mat = (X, Y) => {
  if (Math.abs(X) > 600 || Math.abs(Y) > 400) return 38;
  /* ruler: 600 × 30 mm along Y = −150, ticks every mm down from its top edge, numbers every 50 mm */
  if (Math.abs(X) <= 300 && Y <= -135 && Y >= -165) { const xr = X + 300, mm = Math.round(xr), d = Math.abs(xr - mm), len = mm % 10 === 0 ? 9 : mm % 5 === 0 ? 6 : 3.5;
    if (d < 0.12 && Y >= -135 - len) return 35; if (Y < -145 && RULER_TXT.some(t => t(X, Y))) return 35; return 222; }
  /* circuit board 90 × 60 mm: traces, a chip, holes, a printed lot number */
  if (Math.abs(X) <= 45 && Y >= 0 && Y <= 60) { if (Math.hypot(X - 38, Y - 7) < 2 || Math.hypot(X + 38, Y - 7) < 2 || Math.hypot(X - 38, Y - 53) < 2 || Math.hypot(X + 38, Y - 53) < 2) return 30;
    if (Math.abs(X + 5) <= 11 && Math.abs(Y - 26) <= 11) return 28; if (PCB_TXT(X, Y)) return 225;
    for (let k = 0; k < 6; k++) if (Math.abs(Y - (12 + 3 * k)) < 0.5 && X > 8 && X < 40) return 175; if (Math.abs(X + 30) < 0.5 && Y > 15 && Y < 40) return 175; return 95; }
  /* washers */
  for (const [cx, cy, R, r] of L.WASHERS) { const d = Math.hypot(X - cx, Y - cy); if (d <= R && d >= r) return 195 - 25 * (d - r) / (R - r); }
  /* the mat: 10 mm grid lines 0.4 mm wide, 50 mm lines 0.9 mm wide */
  const g = (v, p) => { const q = v / p; return Math.abs(q - Math.round(q)) * p; };
  if (g(X, 50) < 0.45 || g(Y, 50) < 0.45) return 150; if (g(X, 10) < 0.2 || g(Y, 10) < 0.2) return 108; return 72; };
L.WASHERS = [[-170, 110, 22, 9], [185, 95, 28, 11], [120, -60, 16, 6], [-110, -55, 12, 5]];
/* page 1.3, problem 2: a brushed metal plate (80 × 60 mm) with a 0.2 mm scratch and dots of 0.1–0.5 mm */
L.DOTS = [[-2.2, 3.0, 0.1], [-0.9, 3.0, 0.2], [0.5, 3.0, 0.3], [2.1, 3.0, 0.5]];
L.SCRATCH = [-30, -2, 30, 4];
L.CROP = [-3, -0.75, 3, 3.75];                                      // x0, y0, x1, y1 (mm) of the magnified view
L.plate = (X, Y) => { if (Math.abs(X) > 40 || Math.abs(Y) > 30) return 45;
  for (const [x, y, d] of L.DOTS) if (Math.hypot(X - x, Y - y) <= d / 2) return 70;
  if (segD(X, Y, ...L.SCRATCH) <= L.EX.res.scratch / 2) return 110;
  return 168 + 6 * Math.sin(Y * 9.1 + Math.sin(X * 0.7) * 2) + 3 * Math.sin(Y * 37.3); };

/* sample a picture function on a pixel grid: pixel (r, c) covers [x0 + c·dx, x0 + (c + 1)·dx] × [y1 − (r + 1)·dy, y1 − r·dy]
   (row 0 at the top), ss × ss samples per pixel averaged; optional camera noise of std sigma (seeded) */
L.sample = (fn, x0, y0, x1, y1, w, h, ss = 2, sigma = 0, seed = 3) => { const im = IP().img(w, h), dx = (x1 - x0) / w, dy = (y1 - y0) / h, rnd = sigma ? IP().rng(seed) : null;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { let s = 0; for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) s += fn(x0 + (c + (i + 0.5) / ss) * dx, y1 - (r + (j + 0.5) / ss) * dy);
    im.d[r * w + c] = Math.round(s / (ss * ss) + (rnd ? sigma * IP().gauss(rnd) : 0)); }
  return im; };
/* the magnified crop of problem 2 on the camera's true pixel grid: pixel edges at multiples of mm/px from the left/top edge of the FOV */
L.crop = (resKey, fovW, fovH) => { const [pw] = L.RES[resKey], k = fovW / pw, [x0, y0, x1, y1] = L.CROP;
  const c0 = Math.floor((x0 + fovW / 2) / k), c1 = Math.ceil((x1 + fovW / 2) / k), r0 = Math.floor((fovH / 2 - y1) / k), r1 = Math.ceil((fovH / 2 - y0) / k);
  const X0 = -fovW / 2 + c0 * k, X1 = -fovW / 2 + c1 * k, Y1 = fovH / 2 - r0 * k, Y0 = fovH / 2 - r1 * k;
  return { im: L.sample(L.plate, X0, Y0, X1, Y1, c1 - c0, r1 - r0, 5, 2, 7), mmpx: k, box: [X0, Y0, X1, Y1] }; };

/* page 1.3, problem 3: a barcode label 40 × 20 mm (bars from a fixed pattern, narrowest bar 0.47 mm) with its number under it */
const BARS = (() => { let s = 91; const rnd = () => { s = (s * 1103515245 + 12345) >>> 0; return (s >>> 8) / 16777216; }, out = []; let x = 0;
  out.push([x, 1]); x += 2; out.push([x, 1]); x += 2;                                     // start guard
  while (x < 62) { const wb = 1 + Math.floor(rnd() * 3), ws = 1 + Math.floor(rnd() * 3); out.push([x, wb]); x += wb + ws; }
  out.push([x, 1]); x += 2; out.push([x, 1]); x += 1; return { bars: out, n: x }; })();
L.MODULE = 0.47;
const NUM_TXT = L.glyphAt('885012', -11.4, -4.9, 0.65);
L.label = (X, Y) => { if (Math.abs(X) > 20 || Math.abs(Y) > 10) return 150;                // the cardboard round the label
  if (NUM_TXT(X, Y)) return 25; if (Y < -4) return 240;
  const m = (X + BARS.n * L.MODULE / 2) / L.MODULE; for (const [b, w] of BARS.bars) if (m >= b && m < b + w) return 22; return 240; };
L.LABEL_BOX = [-24, -13, 24, 13];
/* one box's label as the camera sees it: native pixels for its distance u, blurred by its blur circle (σ = diameter / 4), scaled by the light
   (relative to f/4); with gain on, the picture is amplified back to the f/4 brightness and the noise grows with the gain */
L.labelShot = (N, u, o = {}) => { const E = L.EX.dof, c = E.c, f = E.f, uf = o.uf ?? E.uf;
  const mmpx = c * (u - f) / f, [x0, y0, x1, y1] = L.LABEL_BOX, w = Math.round((x1 - x0) / mmpx), h = Math.round((y1 - y0) / mmpx);
  const base = L.sample(L.label, x0, y0, x1, y1, w, h, 3), b = L.blur(N, f, uf, u), bpx = b / c, sig = bpx / 4;
  let a = Float64Array.from(base.d); if (sig > 0.15) { const n = 2 * Math.ceil(3 * sig) + 1; a = IP().sep(a, w, h, IP().gaussKernel(n, sig), 'replicate'); }
  const light = L.light(N), gain = o.gain ? Math.min(16, 1 / Math.min(1, light)) : 1, k = Math.min(1, light) * gain, rnd = IP().rng(17 + Math.round(u)), im = IP().img(w, h);
  for (let i = 0; i < a.length; i++) im.d[i] = Math.round(a[i] * k + (gain > 1 ? 1.2 * gain * IP().gauss(rnd) : 0));
  return { im, mmpx, bpx, sharp: bpx <= 1 + 1e-9, light, gain }; };
/* the smallest standard f-number that keeps every box top inside the depth of field */
L.smallestN = (E = L.EX.dof, uf = E.uf) => L.STOPS.find(N => { const q = L.limits(N, E.c, E.f, uf); return E.tops.every(u => u >= q.near - 1e-9 && u <= q.far + 1e-9); });


/* ---------- the program block by block (▶ section): from lens numbers to what the camera can see ----------
   plate_fine.png: the magnified area of problem 2 (6 × 4.5 mm) at 0.01 mm per pixel; a camera of mm_px per pixel is simulated with
   cv.resize(fine, (round(6 / mm_px), round(4.5 / mm_px)), interpolation=cv.INTER_AREA) (a pixel averages the light on its area; Python's round) */
L.FINE = { w: 600, h: 450, mm: 0.01 };
let FINE = null; L.fine = () => FINE || (FINE = L.sample(L.plate, L.CROP[0], L.CROP[1], L.CROP[2], L.CROP[3], L.FINE.w, L.FINE.h, 2));
L.camOf = (resKey, f, u, sensor = '2/3"') => { const [sw] = L.SENSORS[sensor], [pw] = L.RES[resKey], fov = L.fov(sw, f, u), mm = fov / pw, w = IP().rint(6 / mm), h = IP().rint(4.5 / mm);
  return { fov, mm, w, h, img: IP().resize(L.fine(), w, h, 'area') }; };
/* the dark things below T (cv.THRESH_BINARY_INV): count and areas, largest first is the scratch */
L.darkObjs = (img, T) => { const bw = IP().threshold(img, T, 255, 'binary_inv'), lab = IP().label(bw); return { bw, lab, n: lab.n - 1, areas: lab.stats.slice(1).map(s => s.area).sort((a, b) => a - b) }; };
/* depth of field of the logistics example (f 16 mm, focus 700 mm, c = one pixel of 2/3" 2 MP) for a given N, and whether all three box tops fit */
L.dofOf = N => { const E = L.EX.dof, q = L.limits(N, E.c, E.f, E.uf); return { ...q, all: E.tops.every(u => u >= q.near - 1e-9 && u <= q.far + 1e-9) }; };
global.CH1 = CH;
})(typeof window !== 'undefined' ? window : globalThis);
