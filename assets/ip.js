/* ip.js — the image-processing engine of the Image Processing course site (Dec 2026). Plain JavaScript on typed arrays, no library:
   it runs in the browser and in deno (tests: deno run --allow-read assets/run_tests.mjs). Every function follows OpenCV's rules for
   8-bit images, so the numbers on a page are the numbers students get from cv2 in the lab.
   A gray image is { w, h, d } with d a Uint8ClampedArray of w·h values, row by row: pixel (row r, column c) is d[r·w + c].
   (Gonzalez writes f(x, y) with x the row; OpenCV's Point(x, y) has x the column. The pages say which they mean.) */
(function (global) {
'use strict';
const IP = {};
/* number helpers used by shell.js's sliders (the IRE site has them in robot.js) */
const NUM = global.NUM || {};
NUM.fmt = NUM.fmt || ((x, d = 3) => { if (x === null || x === undefined || Number.isNaN(x)) return '—'; if (!isFinite(x)) return x > 0 ? '∞' : '−∞';
  let s = (+x).toFixed(d); if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, ''); return (s === '-0' ? '0' : s).replace('-', '−'); });
NUM.clamp = NUM.clamp || ((x, lo, hi) => Math.max(lo, Math.min(hi, x)));
global.NUM = NUM;

IP.img = (w, h, d) => ({ w, h, d: d || new Uint8ClampedArray(w * h) });
IP.fromRows = rows => { const h = rows.length, w = rows[0].length, im = IP.img(w, h); rows.forEach((r, i) => r.forEach((v, j) => { im.d[i * w + j] = v; })); return im; };
IP.rows = im => Array.from({ length: im.h }, (_, i) => Array.from(im.d.subarray(i * im.w, (i + 1) * im.w)));
IP.at = (im, r, c) => im.d[r * im.w + c];

/* colour to gray as cv.cvtColor(img, cv.COLOR_BGR2GRAY): Y = 0.299 R + 0.587 G + 0.114 B in OpenCV's 14-bit fixed point, rounded */
IP.Y = (R, G, B) => (4899 * R + 9617 * G + 1868 * B + 8192) >> 14;
IP.grayRGBA = (rgba, w, h) => { const im = IP.img(w, h); for (let i = 0, n = w * h; i < n; i++) im.d[i] = IP.Y(rgba[4 * i], rgba[4 * i + 1], rgba[4 * i + 2]); return im; };

/* ---------- histogram ---------- */
IP.hist = im => { const H = new Uint32Array(256); for (let i = 0, d = im.d, n = d.length; i < n; i++) H[d[i]]++; return H; };
IP.lut = (im, L) => { const o = IP.img(im.w, im.h); for (let i = 0, n = im.d.length; i < n; i++) o.d[i] = L[im.d[i]]; return o; };

/* ---------- thresholding: the five types of cv.threshold. OpenCV compares src > thresh (strictly) and, for an 8-bit image,
   floors a fractional threshold first (cvFloor). A pixel equal to T is "not above" it. ---------- */
IP.TYPES = ['binary', 'binary_inv', 'trunc', 'tozero', 'tozero_inv'];
IP.CVNAME = { binary: 'cv.THRESH_BINARY', binary_inv: 'cv.THRESH_BINARY_INV', trunc: 'cv.THRESH_TRUNC', tozero: 'cv.THRESH_TOZERO', tozero_inv: 'cv.THRESH_TOZERO_INV' };
IP.thr1 = (r, T, maxv, type) => { const up = r > T;
  switch (type) { case 'binary': return up ? maxv : 0; case 'binary_inv': return up ? 0 : maxv; case 'trunc': return up ? T : r;
    case 'tozero': return up ? r : 0; case 'tozero_inv': return up ? 0 : r; default: throw new Error('threshold type ' + type); } };
IP.thrLUT = (T, maxv = 255, type = 'binary') => { T = Math.floor(T); maxv = Math.round(maxv); const L = new Uint8ClampedArray(256); for (let r = 0; r < 256; r++) L[r] = IP.thr1(r, T, maxv, type); return L; };
IP.threshold = (im, T, maxv = 255, type = 'binary') => IP.lut(im, IP.thrLUT(T, maxv, type));
IP.countAbove = (H, T) => { let n = 0; for (let r = Math.floor(T) + 1; r < 256; r++) n += H[r]; return n; };

/* Otsu's threshold as OpenCV computes it (getThreshVal_Otsu_8u): the t of largest between-class variance q1·q2·(μ1 − μ2)², class 1 = values ≤ t;
   ties keep the first t. Also returns the whole curve σ_B²(t) for plotting */
IP.otsu = H => { const EPS = 1.1920929e-7; let N = 0, mu = 0; for (let i = 0; i < 256; i++) { N += H[i]; mu += i * H[i]; } mu /= N;
  let q1 = 0, mu1 = 0, best = 0, bestT = 0; const s = new Float64Array(256);
  for (let i = 0; i < 256; i++) { const p = H[i] / N; mu1 *= q1; q1 += p; const q2 = 1 - q1;
    if (Math.min(q1, q2) < EPS || Math.max(q1, q2) > 1 - EPS) continue;
    mu1 = (mu1 + i * p) / q1; const mu2 = (mu - q1 * mu1) / q2, v = q1 * q2 * (mu1 - mu2) * (mu1 - mu2); s[i] = v; if (v > best) { best = v; bestT = i; } }
  return { T: bestT, sigma: s, max: best }; };

/* fraction of pixels a binary result puts on the wrong side of a known answer (truth: 1 = object) */
IP.wrong = (bw, truth) => { let n = 0; for (let i = 0, m = bw.d.length; i < m; i++) if ((bw.d[i] > 0) !== (truth[i] > 0)) n++; return n / bw.d.length; };

/* area-average shrink so that the long side is at most n (for the 3-D terrain); returns a gray image */
IP.shrink = (im, n) => { const k = Math.max(1, Math.max(im.w, im.h) / n), w = Math.max(1, Math.round(im.w / k)), h = Math.max(1, Math.round(im.h / k)), o = IP.img(w, h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const r0 = Math.floor(r * im.h / h), r1 = Math.max(r0 + 1, Math.floor((r + 1) * im.h / h)), c0 = Math.floor(c * im.w / w), c1 = Math.max(c0 + 1, Math.floor((c + 1) * im.w / w));
    let s = 0; for (let i = r0; i < r1; i++) for (let j = c0; j < c1; j++) s += im.d[i * im.w + j]; o.d[r * w + c] = Math.round(s / ((r1 - r0) * (c1 - c0))); }
  return o; };

/* ---------- seeded random numbers (the same synthetic picture every time) ---------- */
IP.rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
IP.gauss = rnd => { let u = 0; while (u < 1e-12) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };

/* ---------- synthetic pictures, drawn by code (no copyright question, and the right answer is known) ----------
   parts(): metal parts on a dark conveyor belt seen from above, 320 × 200. Washers (rings), a plate and pins, bright on a dark belt,
   light falling off a little to the right, the belt's weave, and camera noise. truth[i] = 1 where a part is. */
IP.synth = {};
IP.synth.parts = (o = {}) => { const w = o.w || 320, h = o.h || 200, rnd = IP.rng(o.seed || 7), im = IP.img(w, h), truth = new Uint8Array(w * h), f = new Float32Array(w * h);
  const P = [ { k: 'ring', x: 62, y: 58, R: 34, r: 13 }, { k: 'ring', x: 158, y: 136, R: 40, r: 16 }, { k: 'ring', x: 268, y: 52, R: 30, r: 11 },
    { k: 'plate', x: 246, y: 140, a: 0.42, L: 56, W: 30, hole: 7 }, { k: 'pin', x: 132, y: 44, R: 12 }, { k: 'pin', x: 48, y: 156, R: 15 }, { k: 'pin', x: 296, y: 182, R: 9 } ];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const i = r * w + c, light = 1.06 - 0.12 * c / w;
    let v = (62 + 3.5 * Math.sin(c * 0.9) * Math.sin(r * 0.9) + 2.5 * ((r >> 2) & 1)) * light, on = 0;
    for (const p of P) { const dx = c - p.x, dy = r - p.y, d = Math.hypot(dx, dy);
      if (p.k === 'ring' && d <= p.R && d >= p.r) { on = 1; v = (170 + 22 * Math.cos((d - p.r) / (p.R - p.r) * Math.PI) * 0.5 + 10 * Math.sin(Math.atan2(dy, dx) * 2)) * light; }
      if (p.k === 'pin' && d <= p.R) { on = 1; v = (196 - 30 * (d / p.R) ** 2) * light; }
      if (p.k === 'plate') { const ca = Math.cos(p.a), sa = Math.sin(p.a), u = dx * ca + dy * sa, q = -dx * sa + dy * ca;
        if (Math.abs(u) <= p.L / 2 && Math.abs(q) <= p.W / 2 && Math.hypot(u - p.L / 4, q) > p.hole && Math.hypot(u + p.L / 4, q) > p.hole) { on = 1; v = (176 + 0.25 * u) * light; } } }
    truth[i] = on; f[i] = v + 7 * IP.gauss(rnd); }
  for (let i = 0; i < w * h; i++) im.d[i] = Math.round(f[i]);
  return { img: im, truth }; };

/* uneven(): handwriting on paper lit from one corner (for "a single T cannot work"): dark strokes on paper whose brightness runs from about 220 down to 50.
   truth: 1 = ink, 2 = the faint ruled lines of the paper (neither ink nor clean paper: IP.inkScore leaves them out), 0 = paper */
IP.synth.uneven = (o = {}) => { const w = o.w || 320, h = o.h || 220, rnd = IP.rng(o.seed || 11), im = IP.img(w, h), truth = new Uint8Array(w * h);
  const ink = new Uint8Array(w * h), stroke = (x0, y0, x1, y1, th) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n;
    for (let a = -th; a <= th; a++) for (let b = -th; b <= th; b++) { const c = Math.round(x + a), r = Math.round(y + b); if (c >= 0 && c < w && r >= 0 && r < h && a * a + b * b <= th * th) ink[r * w + c] = 1; } } };
  const circ = (cx, cy, R, th) => { for (let k = 0; k < 64; k++) { const a0 = 2 * Math.PI * k / 64, a1 = 2 * Math.PI * (k + 1) / 64; stroke(cx + R * Math.cos(a0), cy + R * Math.sin(a0), cx + R * Math.cos(a1), cy + R * Math.sin(a1), th); } };
  circ(70, 70, 22, 2); circ(70, 70, 15, 1.5); circ(190, 70, 22, 2); circ(150, 160, 24, 2); circ(150, 160, 17, 1.5); circ(258, 156, 22, 4);
  stroke(92, 64, 168, 64, 2); stroke(92, 78, 168, 78, 2); stroke(184, 92, 160, 136, 2); stroke(208, 88, 240, 134, 2); stroke(174, 160, 236, 156, 2);
  for (let r = 195; r <= 202; r++) stroke(40, r, 290, r, 1);   // a thick marker underline, 10 pixels tall (page 5.3: a block smaller than a stroke hollows it)
  for (let r = 10; r < h; r += 22) for (let c = 0; c < w; c++) ink[r * w + c] = ink[r * w + c] || 2;   // the ruled lines of the paper (faint)
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const i = r * w + c, paper = 40 + 180 * Math.exp(-((c - 30) ** 2 + (r - 20) ** 2) / (2 * 150 ** 2));
    const v = ink[i] === 1 ? paper * 0.45 : ink[i] === 2 ? paper * 0.88 : paper; truth[i] = ink[i]; im.d[i] = Math.round(v + 4 * IP.gauss(rnd)); }
  return { img: im, truth }; };

/* ---------- statistics, the iterative threshold and Otsu's separability ---------- */
IP.stats = H => { let N = 0, s = 0, s2 = 0; for (let v = 0; v < H.length; v++) { N += H[v]; s += v * H[v]; s2 += v * v * H[v]; } const mean = s / N; return { N, mean, var: s2 / N - mean * mean }; };
IP.histOf = vals => { const H = new Uint32Array(256); vals.forEach(v => { H[v]++; }); return H; };
/* basic global thresholding (Gonzalez 4e, 10.3): start at the mean; split into G1 (f > T) and G2 (f ≤ T); T ← (m1 + m2) / 2; stop when T moves
   less than eps. Returns every round { T, m1, m2, n1, n2, next } */
IP.iterT = (H, eps = 0.5, T0) => { let T = T0 ?? IP.stats(H).mean; const out = [];
  for (let k = 0; k < 100; k++) { let n1 = 0, s1 = 0, n2 = 0, s2 = 0; for (let v = 0; v < 256; v++) { if (!H[v]) continue; if (v > T) { n1 += H[v]; s1 += v * H[v]; } else { n2 += H[v]; s2 += v * H[v]; } }
    if (!n1 || !n2) { out.push({ T, m1: n1 ? s1 / n1 : NaN, m2: n2 ? s2 / n2 : NaN, n1, n2, next: T }); break; }
    const m1 = s1 / n1, m2 = s2 / n2, next = (m1 + m2) / 2; out.push({ T, m1, m2, n1, n2, next }); if (Math.abs(next - T) < eps) break; T = next; }
  return out; };
/* the pieces of Otsu's method at one T (class 0 = f ≤ T, OpenCV's side): weights, means, σ_B², and η = σ_B² / σ_G² */
IP.otsuAt = (H, T) => { const S = IP.stats(H); let n0 = 0, s0 = 0; for (let v = 0; v <= Math.floor(T); v++) { n0 += H[v]; s0 += v * H[v]; }
  const w0 = n0 / S.N, w1 = 1 - w0, m0 = n0 ? s0 / n0 : NaN, m1 = n0 < S.N ? (S.mean * S.N - s0) / (S.N - n0) : NaN, sb = n0 && n0 < S.N ? w0 * w1 * (m0 - m1) ** 2 : 0;
  return { w0, w1, m0, m1, sb, mG: S.mean, sG: S.var, eta: S.var > 0 ? sb / S.var : 0 }; };
/* every T where σ_B² reaches its largest value (OpenCV returns the first; Gonzalez averages them) */
IP.otsuTies = H => { const o = IP.otsu(H), out = []; for (let v = 0; v < 256; v++) if (o.max > 0 && Math.abs(o.sigma[v] - o.max) <= 1e-9 * o.max) out.push(v); return out; };

/* ---------- noise and neighbourhood averages (OpenCV's rules, borders as OpenCV names them) ---------- */
IP.addNoise = (im, sigma, seed = 5) => { const rnd = IP.rng(seed), o = IP.img(im.w, im.h); for (let i = 0; i < im.d.length; i++) o.d[i] = Math.round(im.d[i] + sigma * IP.gauss(rnd)); return o; };
IP.BORDER = { replicate: (i, n) => i < 0 ? 0 : i >= n ? n - 1 : i,
  reflect101: (i, n) => { if (n === 1) return 0; while (i < 0 || i >= n) i = i < 0 ? -i : 2 * n - 2 - i; return i; } };
/* cv.getGaussianKernel(n, sigma): σ ≤ 0 means σ = 0.3((n − 1)/2 − 1) + 0.8, and n ≤ 7 then uses OpenCV's fixed small tables */
const SMALL = { 1: [1], 3: [0.25, 0.5, 0.25], 5: [0.0625, 0.25, 0.375, 0.25, 0.0625], 7: [0.03125, 0.109375, 0.21875, 0.28125, 0.21875, 0.109375, 0.03125] };
IP.gaussSigma = n => 0.3 * ((n - 1) * 0.5 - 1) + 0.8;
IP.gaussKernel = (n, sigma = 0) => { if (sigma <= 0 && SMALL[n]) return Float64Array.from(SMALL[n]); const s = sigma > 0 ? sigma : IP.gaussSigma(n), k = new Float64Array(n); let sum = 0;
  for (let i = 0; i < n; i++) { const x = i - (n - 1) / 2; k[i] = Math.exp(-x * x / (2 * s * s)); sum += k[i]; } for (let i = 0; i < n; i++) k[i] /= sum; return k; };
/* separable filter of values a (w × h, any numbers) with the 1-D kernel k along x and then y; border by name. Returns Float64Array */
IP.sep = (a, w, h, k, border = 'reflect101') => { const B = IP.BORDER[border], r = (k.length - 1) / 2, t = new Float64Array(w * h), o = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let j = -r; j <= r; j++) s += k[j + r] * a[y * w + B(x + j, w)]; t[y * w + x] = s; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let j = -r; j <= r; j++) s += k[j + r] * t[B(y + j, h) * w + x]; o[y * w + x] = s; }
  return o; };
const toU8 = (f, w, h) => { const o = IP.img(w, h); for (let i = 0; i < f.length; i++) o.d[i] = Math.round(f[i]); return o; };
/* cv.blur / cv.boxFilter (normalized) and cv.GaussianBlur for an 8-bit image: the result is rounded back to 8 bits
   (OpenCV's own 8-bit Gaussian uses fixed-point arithmetic, so a value may differ from it by 1) */
IP.boxMean = (im, b, border = 'reflect101') => toU8(IP.sep(im.d, im.w, im.h, new Float64Array(b).fill(1 / b), border), im.w, im.h);
IP.gaussBlur = (im, n, sigma = 0, border = 'reflect101') => toU8(IP.sep(im.d, im.w, im.h, IP.gaussKernel(n, sigma), border), im.w, im.h);

/* cv.adaptiveThreshold(src, maxv, method, type, b, C): the local mean (a b × b box or Gaussian window, border replicated, rounded to 8 bits)
   minus C is each pixel's own threshold. OpenCV: BINARY → maxv where src − mean > −⌈C⌉; BINARY_INV → maxv where src − mean ≤ −⌊C⌋.
   Returns { out, mean, T } with T(x, y) = mean − C (may leave 0…255) */
IP.adaptive = (im, maxv, method, type, b, C) => { if (b % 2 === 0 || b < 3) throw new Error('blockSize must be odd and > 1');
  const mean = method === 'gaussian' ? toU8(IP.sep(im.d, im.w, im.h, IP.gaussKernel(b, 0), 'replicate'), im.w, im.h) : IP.boxMean(im, b, 'replicate');
  const id = type === 'binary_inv' ? Math.floor(C) : Math.ceil(C), out = IP.img(im.w, im.h), T = new Int16Array(im.d.length);
  for (let i = 0; i < im.d.length; i++) { const dlt = im.d[i] - mean.d[i]; out.d[i] = type === 'binary_inv' ? (dlt <= -id ? maxv : 0) : (dlt > -id ? maxv : 0); T[i] = mean.d[i] - id; }
  return { out, mean, T }; };
/* a document result scored against known ink (truth 1 = ink, ink shown black = 0): how much of the ink is found, and how much paper turned black */
IP.inkScore = (bw, truth) => { let ink = 0, found = 0, paper = 0, fake = 0; for (let i = 0; i < truth.length; i++) { const black = bw.d[i] === 0;
    if (truth[i] === 1) { ink++; if (black) found++; } else if (!truth[i]) { paper++; if (black) fake++; } }
  return { found: found / ink, fake: fake / paper, ink, paper }; };

/* ---------- colour images: { w, h, c: 3, d } with d = R, G, B per pixel (the order on screen; OpenCV keeps B, G, R in memory) ---------- */
IP.rgb = (w, h, d) => ({ w, h, c: 3, d: d || new Uint8ClampedArray(3 * w * h) });
IP.rgbOfRGBA = (rgba, w, h) => { const o = IP.rgb(w, h); for (let i = 0, n = w * h; i < n; i++) { o.d[3 * i] = rgba[4 * i]; o.d[3 * i + 1] = rgba[4 * i + 1]; o.d[3 * i + 2] = rgba[4 * i + 2]; } return o; };
IP.grayOf = im => { if (im.c !== 3) return im; const o = IP.img(im.w, im.h); for (let i = 0, n = im.w * im.h; i < n; i++) o.d[i] = IP.Y(im.d[3 * i], im.d[3 * i + 1], im.d[3 * i + 2]); return o; };
IP.channel = (im, k) => { const o = IP.img(im.w, im.h); for (let i = 0, n = im.w * im.h; i < n; i++) o.d[i] = im.d[3 * i + k]; return o; };
/* swap the first and third channel: what cv.imshow does to an RGB picture, or plt.imshow to a BGR one */
IP.swapRB = im => { const o = IP.rgb(im.w, im.h); for (let i = 0, n = im.w * im.h; i < n; i++) { o.d[3 * i] = im.d[3 * i + 2]; o.d[3 * i + 1] = im.d[3 * i + 1]; o.d[3 * i + 2] = im.d[3 * i]; } return o; };

/* ---------- colour models, as cv.cvtColor does them for 8-bit pictures ----------
   HSV (COLOR_BGR2HSV): V = max, S = 255·(max − min)/max, H = hue in degrees / 2 (0…179), with OpenCV's own 12-bit fixed-point tables, so the
   numbers are OpenCV's exactly. One pixel: IP.hsv1(R, G, B) → [H, S, V]; a picture: IP.toHSV(rgb) → { w, h, c: 3, d = H, S, V } */
const SDIV = new Int32Array(256), HDIV = new Int32Array(256);
for (let i = 1; i < 256; i++) { SDIV[i] = Math.round((255 << 12) / i); HDIV[i] = Math.round((180 << 12) / (6 * i)); }
IP.hsv1 = (r, g, b) => { const v = Math.max(r, g, b), mn = Math.min(r, g, b), diff = v - mn, vr = v === r ? -1 : 0, vg = v === g ? -1 : 0;
  const s = (diff * SDIV[v] + (1 << 11)) >> 12; let h = (vr & (g - b)) + (~vr & ((vg & (b - r + 2 * diff)) + (~vg & (r - g + 4 * diff))));
  h = (h * HDIV[diff] + (1 << 11)) >> 12; if (h < 0) h += 180; return [Math.min(255, h), s, v]; };
IP.toHSV = im => { const o = IP.rgb(im.w, im.h); for (let i = 0, n = im.w * im.h; i < n; i++) { const q = IP.hsv1(im.d[3 * i], im.d[3 * i + 1], im.d[3 * i + 2]); o.d[3 * i] = q[0]; o.d[3 * i + 1] = q[1]; o.d[3 * i + 2] = q[2]; } return o; };
/* back from OpenCV's H (0…179), S, V (0…255) to R, G, B (the usual six-sector formula; for showing a chosen colour) */
IP.rgb1 = (h, s, v) => { const H = ((h * 2) % 360 + 360) % 360 / 60, S = s / 255, V = v, i = Math.floor(H), f = H - i, p = V * (1 - S), q = V * (1 - S * f), t = V * (1 - S * (1 - f));
  const k = [[V, t, p], [q, V, p], [p, V, t], [p, q, V], [t, p, V], [V, p, q]][i % 6]; return k.map(x => Math.round(x)); };
/* YCrCb (COLOR_BGR2YCrCb): Y = 0.299R + 0.587G + 0.114B, Cr = 0.713(R − Y) + 128, Cb = 0.564(B − Y) + 128, in OpenCV's 14-bit fixed point */
IP.ycc1 = (r, g, b) => { const Y = (r * 4899 + g * 9617 + b * 1868 + 8192) >> 14, cl = x => Math.max(0, Math.min(255, x));
  return [Y, cl(((r - Y) * 11682 + (128 << 14) + 8192) >> 14), cl(((b - Y) * 9241 + (128 << 14) + 8192) >> 14)]; };
/* cv.inRange(img, lo, hi): 255 where every channel lies in [lo, hi] (both ends included), else 0. Gray: numbers; colour: [a, b, c] */
IP.inRange = (im, lo, hi) => { const o = IP.img(im.w, im.h), C = im.c === 3 ? 3 : 1, L = C === 3 ? lo : [lo], U = C === 3 ? hi : [hi];
  for (let i = 0, n = im.w * im.h; i < n; i++) { let ok = 255; for (let k = 0; k < C; k++) { const v = im.d[i * C + k]; if (v < L[k] || v > U[k]) { ok = 0; break; } } o.d[i] = ok; } return o; };
IP.or = (a, b) => { const o = IP.img(a.w, a.h); for (let i = 0; i < a.d.length; i++) o.d[i] = a.d[i] | b.d[i]; return o; };
IP.and = (a, b) => { const o = IP.img(a.w, a.h); for (let i = 0; i < a.d.length; i++) o.d[i] = a.d[i] & b.d[i]; return o; };

/* ---------- geometry. Points are [x, y] = [column, row], as in OpenCV. Matrices are rows of numbers ----------
   IP.solve(A, b): Gaussian elimination with partial pivoting (small systems). */
IP.solve = (A, b) => { const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; if (Math.abs(M[c][c]) < 1e-12) return null;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } }
  return M.map((r, i) => r[n] / r[i]); };
/* cv.getRotationMatrix2D(centre, angle in degrees (positive = anticlockwise on screen), scale) → 2 × 3 */
IP.rotMat = (c, deg, s = 1) => { const a = s * Math.cos(deg * Math.PI / 180), b = s * Math.sin(deg * Math.PI / 180); return [[a, b, (1 - a) * c[0] - b * c[1]], [-b, a, b * c[0] + (1 - a) * c[1]]]; };
/* cv.getAffineTransform(3 source points, 3 destination points) → 2 × 3; cv.getPerspectiveTransform(4, 4) → 3 × 3 with h33 = 1 */
IP.affine3 = (src, dst) => { const A = [], b = []; src.forEach(([x, y], i) => { A.push([x, y, 1, 0, 0, 0]); b.push(dst[i][0]); A.push([0, 0, 0, x, y, 1]); b.push(dst[i][1]); });
  const q = IP.solve(A, b); return q && [[q[0], q[1], q[2]], [q[3], q[4], q[5]]]; };
IP.persp4 = (src, dst) => { const A = [], b = []; src.forEach(([x, y], i) => { const [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -x * u, -y * u]); b.push(u); A.push([0, 0, 0, x, y, 1, -x * v, -y * v]); b.push(v); });
  const q = IP.solve(A, b); return q && [[q[0], q[1], q[2]], [q[3], q[4], q[5]], [q[6], q[7], 1]]; };
/* where a point goes: 2 × 3 affine or 3 × 3 perspective */
IP.mapPt = (M, [x, y]) => { if (M.length === 2) return [M[0][0] * x + M[0][1] * y + M[0][2], M[1][0] * x + M[1][1] * y + M[1][2]];
  const w = M[2][0] * x + M[2][1] * y + M[2][2]; return [(M[0][0] * x + M[0][1] * y + M[0][2]) / w, (M[1][0] * x + M[1][1] * y + M[1][2]) / w]; };
/* inverses (cv.invertAffineTransform, and a 3 × 3 inverse) */
IP.invAffine = M => { const [[a, b, c], [d, e, f]] = M, D = a * e - b * d; return [[e / D, -b / D, (b * f - c * e) / D], [-d / D, a / D, (c * d - a * f) / D]]; };
IP.inv3 = M => { const [[a, b, c], [d, e, f], [g, h, i]] = M, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, D = a * A + b * B + c * C;
  return [[A / D, -(b * i - c * h) / D, (b * f - c * e) / D], [B / D, (a * i - c * g) / D, -(a * f - c * d) / D], [C / D, -(a * h - b * g) / D, (a * e - b * d) / D]]; };
/* bicubic weights (OpenCV's interpolateCubic, A = −0.75): the weights of the four samples at positions −1, 0, 1, 2 for a point at
   fraction t (0 ≤ t < 1) between positions 0 and 1. c0 = ((A(t+1) − 5A)(t+1) + 8A)(t+1) − 4A, c1 = ((A+2)t − (A+3))t² + 1,
   c2 = ((A+2)(1−t) − (A+3))(1−t)² + 1, c3 = 1 − c0 − c1 − c2 (so they add up to 1). The outer two are negative for 0 < t < 1:
   that is why bicubic is sharper than bilinear and why it overshoots beside a strong edge.
   IP.cubicK(s): the same kernel as a function of the distance s (|s| ≤ 1, 1 < |s| < 2, else 0); IP.cubic1(f, t): the 1-D value from four samples */
IP.CUBIC_A = -0.75;
IP.cubicW = (t, A = IP.CUBIC_A) => { const u = t + 1, v = 1 - t, c0 = ((A * u - 5 * A) * u + 8 * A) * u - 4 * A, c1 = ((A + 2) * t - (A + 3)) * t * t + 1, c2 = ((A + 2) * v - (A + 3)) * v * v + 1;
  return [c0, c1, c2, 1 - c0 - c1 - c2]; };
IP.cubicK = (s, A = IP.CUBIC_A) => { const x = Math.abs(s); return x <= 1 ? ((A + 2) * x - (A + 3)) * x * x + 1 : x < 2 ? ((A * x - 5 * A) * x + 8 * A) * x - 4 * A : 0; };
IP.cubic1 = (f, t, A) => IP.cubicW(t, A).reduce((s, w, i) => s + w * f[i], 0);
/* cv.warpAffine / cv.warpPerspective(img, M, (w, h), flags, borderValue 0): every output pixel looks back through the inverse map
   (no holes); 'nearest' rounds the source position, 'linear' blends 4 neighbours, positions outside take the border value
   (OpenCV's 8-bit 'linear' works on a 1/32-pixel grid in fixed point, so a value may differ from it by 1);
   'cubic' (INTER_CUBIC) weighs the 4 × 4 neighbours with IP.cubicW, neighbours outside take the border value like the other modes,
   and the sum is rounded and saturated to 0…255. It follows OpenCV's formula, not its fixed point (1/32-pixel positions, weights × 1024),
   so a value may differ from cv2 by 1, a little more right beside a strong edge */
IP.warp = (im, M, w, h, mode = 'linear', border = 0) => { const C = im.c === 3 ? 3 : 1, o = C === 3 ? IP.rgb(w, h) : IP.img(w, h), Mi = M.length === 2 ? IP.invAffine(M) : IP.inv3(M), sw = im.w, sh = im.h;
  const px = (r, c, k) => r < 0 || c < 0 || r >= sh || c >= sw ? border : im.d[(r * sw + c) * C + k];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [sx, sy] = IP.mapPt(Mi, [x, y]), at = (y * w + x) * C;
    if (mode === 'nearest') { const c = Math.round(sx), r = Math.round(sy); for (let k = 0; k < C; k++) o.d[at + k] = px(r, c, k); continue; }
    if (mode === 'cubic') { const x0 = Math.floor(sx), y0 = Math.floor(sy), wx = IP.cubicW(sx - x0), wy = IP.cubicW(sy - y0);
      for (let k = 0; k < C; k++) { let v = 0; for (let i = 0; i < 4; i++) { let r = 0; for (let j = 0; j < 4; j++) r += wx[j] * px(y0 - 1 + i, x0 - 1 + j, k); v += wy[i] * r; }
        o.d[at + k] = Math.max(0, Math.min(255, Math.round(v))); } continue; }
    const x0 = Math.floor(sx), y0 = Math.floor(sy), ax = sx - x0, ay = sy - y0;
    for (let k = 0; k < C; k++) o.d[at + k] = Math.round((px(y0, x0, k) * (1 - ax) + px(y0, x0 + 1, k) * ax) * (1 - ay) + (px(y0 + 1, x0, k) * (1 - ax) + px(y0 + 1, x0 + 1, k) * ax) * ay); }
  return o; };

/* ---------- a colour picture for chapter 3: parts of six colours on a gray tray, the right third in shadow (light falls to 45 %).
   truth: the colour index of every pixel (−1 = tray). PARTS lists each part: colour key, centre, radius, R G B under full light ---------- */
IP.synth.SORT = [{ key: 'red', rgb: [210, 35, 40] }, { key: 'orange', rgb: [235, 130, 30] }, { key: 'yellow', rgb: [230, 205, 45] }, { key: 'green', rgb: [45, 165, 75] }, { key: 'blue', rgb: [40, 90, 200] }, { key: 'purple', rgb: [130, 60, 170] }];
IP.synth.sorting = (o = {}) => { const w = o.w || 360, h = o.h || 220, rnd = IP.rng(o.seed || 17), im = IP.rgb(w, h), truth = new Int8Array(w * h).fill(-1), S = IP.synth.SORT;
  const P = []; [[50, 55], [130, 60], [210, 50], [290, 62], [60, 150], [145, 160], [225, 148], [305, 165], [95, 105], [255, 108]].forEach(([x, y], i) => P.push({ x, y, k: i % S.length, r: 22 + (i * 7) % 6 }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, light = x > w * 0.64 ? 0.45 : x > w * 0.6 ? 1 - 0.55 * (x - w * 0.6) / (w * 0.04) : 1;
    let c = null, sh = 1; for (const p of P) { const d = Math.hypot(x - p.x, y - p.y); if (d <= p.r) { c = S[p.k].rgb.map(v => v * (0.82 + 0.18 * Math.cos(d / p.r * 1.4))); truth[i] = p.k; break; } if (Math.hypot(x - p.x - 4, y - p.y - 5) <= p.r) sh = 0.8; }
    const tray = 168 + 18 * y / h; for (let k = 0; k < 3; k++) { const v = (c ? c[k] : tray * sh) * light + 3.5 * IP.gauss(rnd); im.d[3 * i + k] = Math.round(v); } }
  return { img: im, truth, parts: P }; };

/* ---------- cv.resize(img, (w, h), interpolation) for gray or colour pictures ----------
   'nearest' (INTER_NEAREST): source index = floor(dst · src/dst), as OpenCV (not centred);
   'linear' (INTER_LINEAR): bilinear at x_src = (x_dst + 0.5)·scale − 0.5, clamped at the edges (OpenCV's 8-bit path uses 11-bit fixed point, so a value may differ by 1);
   'area' (INTER_AREA): when shrinking, each output pixel is the mean of the source area it covers (partial pixels weighted); when enlarging OpenCV uses linear-like weights, here 'linear';
   'cubic' (INTER_CUBIC): 4 × 4 neighbours weighed by IP.cubicW at x_src = (x_dst + 0.5)·scale − 0.5 (the fraction is not clamped), neighbour indices
   clamped into the picture (replicated border, as OpenCV's resize), rounded and saturated to 0…255 (OpenCV's 8-bit path rounds each weight to 1/2048, so a value may differ by 1) */
IP.resize = (im, w, h, mode = 'linear') => { const C = im.c === 3 ? 3 : 1, sw = im.w, sh = im.h, o = C === 3 ? IP.rgb(w, h) : IP.img(w, h), sx = sw / w, sy = sh / h;
  if (mode === 'area' && (sx < 1 || sy < 1)) mode = 'linear';
  if (mode === 'cubic') { const tab = (n, s, lim) => Array.from({ length: n }, (_, i) => { const f = (i + 0.5) * s - 0.5, i0 = Math.floor(f);
      return { idx: [-1, 0, 1, 2].map(j => Math.max(0, Math.min(lim - 1, i0 + j))), w: IP.cubicW(f - i0) }; }), TX = tab(w, sx, sw), TY = tab(h, sy, sh);
    for (let y = 0; y < h; y++) { const ty = TY[y]; for (let x = 0; x < w; x++) { const tx = TX[x];
      for (let k = 0; k < C; k++) { let v = 0; for (let i = 0; i < 4; i++) { const row = ty.idx[i] * sw; let r = 0; for (let j = 0; j < 4; j++) r += tx.w[j] * im.d[(row + tx.idx[j]) * C + k]; v += ty.w[i] * r; }
        o.d[(y * w + x) * C + k] = Math.max(0, Math.min(255, Math.round(v))); } } }
    return o; }
  if (mode === 'nearest') { for (let y = 0; y < h; y++) { const yy = Math.min(sh - 1, Math.floor(y * sy)); for (let x = 0; x < w; x++) { const xx = Math.min(sw - 1, Math.floor(x * sx)); for (let k = 0; k < C; k++) o.d[(y * w + x) * C + k] = im.d[(yy * sw + xx) * C + k]; } } return o; }
  if (mode === 'linear') { for (let y = 0; y < h; y++) { let fy = (y + 0.5) * sy - 0.5; fy = Math.max(0, Math.min(sh - 1, fy)); const y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), ay = fy - y0;
      for (let x = 0; x < w; x++) { let fx = (x + 0.5) * sx - 0.5; fx = Math.max(0, Math.min(sw - 1, fx)); const x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), ax = fx - x0;
        for (let k = 0; k < C; k++) { const p = (r, c) => im.d[(r * sw + c) * C + k]; o.d[(y * w + x) * C + k] = Math.round((p(y0, x0) * (1 - ax) + p(y0, x1) * ax) * (1 - ay) + (p(y1, x0) * (1 - ax) + p(y1, x1) * ax) * ay); } } } return o; }
  /* area: overlap of [x·sx, (x+1)·sx) with every source pixel */
  for (let y = 0; y < h; y++) { const ya = y * sy, yb = (y + 1) * sy; for (let x = 0; x < w; x++) { const xa = x * sx, xb = (x + 1) * sx, acc = [0, 0, 0]; let wsum = 0;
      for (let r = Math.floor(ya); r < Math.min(sh, Math.ceil(yb)); r++) { const wy = Math.min(yb, r + 1) - Math.max(ya, r); if (wy <= 0) continue;
        for (let c = Math.floor(xa); c < Math.min(sw, Math.ceil(xb)); c++) { const wx = Math.min(xb, c + 1) - Math.max(xa, c); if (wx <= 0) continue; const wgt = wx * wy; wsum += wgt; for (let k = 0; k < C; k++) acc[k] += wgt * im.d[(r * sw + c) * C + k]; } }
      for (let k = 0; k < C; k++) o.d[(y * w + x) * C + k] = Math.round(acc[k] / wsum); } }
  return o; };

/* ---------- point operations s = T(r) as look-up tables (apply with IP.lut) ----------
   negative 255 − r; log c·ln(1 + r) with c = 255/ln 256; gamma 255·(r/255)^γ; piecewise-linear contrast stretching through (r1, s1), (r2, s2);
   gray-level slicing; bit plane k. All rounded to the nearest integer */
IP.L = {
  negative: () => Uint8ClampedArray.from({ length: 256 }, (_, r) => 255 - r),
  log: () => { const c = 255 / Math.log(256); return Uint8ClampedArray.from({ length: 256 }, (_, r) => Math.round(c * Math.log(1 + r))); },
  gamma: g => Uint8ClampedArray.from({ length: 256 }, (_, r) => Math.round(255 * Math.pow(r / 255, g))),
  stretch: (r1, s1, r2, s2) => Uint8ClampedArray.from({ length: 256 }, (_, r) => Math.round(r <= r1 ? (r1 > 0 ? s1 * r / r1 : s1) : r <= r2 ? (r2 > r1 ? s1 + (s2 - s1) * (r - r1) / (r2 - r1) : s2) : (r2 < 255 ? s2 + (255 - s2) * (r - r2) / (255 - r2) : s2))),
  slice: (a, b, keep = true, hi = 255, lo = 20) => Uint8ClampedArray.from({ length: 256 }, (_, r) => r >= a && r <= b ? hi : keep ? r : lo),
  bit: k => Uint8ClampedArray.from({ length: 256 }, (_, r) => ((r >> k) & 1) * 255),
  /* cv.convertScaleAbs(src, alpha, beta): saturate(round(|α·r + β|)) — note the absolute value */
  scaleAbs: (a, b) => Uint8ClampedArray.from({ length: 256 }, (_, r) => Math.round(Math.abs(a * r + b))),
  /* cv.normalize(src, None, 0, 255, cv.NORM_MINMAX): stretch [min, max] to [0, 255] */
  minmax: (mn, mx) => Uint8ClampedArray.from({ length: 256 }, (_, r) => mx > mn ? Math.round((r - mn) * 255 / (mx - mn)) : r) };
/* ---------- cv.calcHist([img], [0], mask, [bins], [lo, hi]): uniform bins over [lo, hi), only where mask ≠ 0 (mask optional) ---------- */
IP.calcHist = (im, mask = null, bins = 256, lo = 0, hi = 256) => { const H = new Uint32Array(bins), k = bins / (hi - lo);
  for (let i = 0; i < im.d.length; i++) { if (mask && !mask.d[i]) continue; const v = im.d[i]; if (v < lo || v >= hi) continue; H[Math.min(bins - 1, Math.floor((v - lo) * k))]++; } return H; };
/* ---------- histogram equalization as Gonzalez writes it: s_k = round((L − 1)·Σ p(r_j)), and its table of steps ---------- */
IP.eqGonzalez = (H, L = 256) => { let N = 0; for (const v of H) N += v; let s = 0; return Uint8ClampedArray.from({ length: H.length }, (_, k) => { s += H[k]; return Math.round((L - 1) * s / N); }); };
/* ---------- histogram matching (specification): map r to the s whose reference CDF first reaches the source CDF ---------- */
IP.matchLUT = (Hs, Hr) => { const cdf = H => { let N = 0; for (const v of H) N += v; let s = 0; return Array.from(H, v => (s += v) / N); }, A = cdf(Hs), B = cdf(Hr), L = new Uint8ClampedArray(256);
  for (let r = 0, s = 0; r < 256; r++) { while (s < 255 && B[s] < A[r] - 1e-12) s++; L[r] = s; } return L; };
/* ---------- cv.createCLAHE(clipLimit, (tilesX, tilesY)).apply(img), following OpenCV's algorithm ----------
   tiles of the picture (padded at the bottom/right by BORDER_REFLECT_101 when it does not divide); each tile's histogram is clipped at
   max(1, int(clipLimit·tileArea/256)), the excess spread evenly (and the remainder in steps), the tile's look-up table is round(cdf·255/tileArea),
   and every pixel blends the tables of the four nearest tile centres bilinearly. Returns { out, luts, tiles, clip } */
IP.clahe = (im, clipLimit = 40, tx = 8, ty = 8) => { const W = im.w, H = im.h, pw = W % tx ? W + tx - W % tx : W, ph = H % ty ? H + ty - H % ty : H, B = IP.BORDER.reflect101;
  const tw = pw / tx, th = ph / ty, area = tw * th, clip = clipLimit > 0 ? Math.max(1, Math.floor(clipLimit * area / 256)) : 0, scale = 255 / area, luts = [];
  const at = (r, c) => im.d[B(r, H) * W + B(c, W)];
  for (let j = 0; j < ty; j++) for (let i = 0; i < tx; i++) { const h = new Int32Array(256);
    for (let r = j * th; r < (j + 1) * th; r++) for (let c = i * tw; c < (i + 1) * tw; c++) h[at(r, c)]++;
    if (clip > 0) { let cl = 0; for (let v = 0; v < 256; v++) if (h[v] > clip) { cl += h[v] - clip; h[v] = clip; }
      const batch = Math.floor(cl / 256); let res = cl - batch * 256; for (let v = 0; v < 256; v++) h[v] += batch;
      if (res) { const step = Math.max(Math.floor(256 / res), 1); for (let v = 0; v < 256 && res > 0; v += step, res--) h[v]++; } }
    const L = new Uint8ClampedArray(256); let s = 0; for (let v = 0; v < 256; v++) { s += h[v]; L[v] = Math.round(s * scale); } luts.push(L); }
  const out = IP.img(W, H);
  for (let y = 0; y < H; y++) { const tyf = y / th - 0.5; let y1 = Math.floor(tyf); const ya = tyf - y1; let y2 = y1 + 1; y1 = Math.max(y1, 0); y2 = Math.min(y2, ty - 1);
    for (let x = 0; x < W; x++) { const txf = x / tw - 0.5; let x1 = Math.floor(txf); const xa = txf - x1; let x2 = x1 + 1; x1 = Math.max(x1, 0); x2 = Math.min(x2, tx - 1); const v = im.d[y * W + x];
      out.d[y * W + x] = Math.round((luts[y1 * tx + x1][v] * (1 - xa) + luts[y1 * tx + x2][v] * xa) * (1 - ya) + (luts[y2 * tx + x1][v] * (1 - xa) + luts[y2 * tx + x2][v] * xa) * ya); } }
  return { out, luts, tiles: [tx, ty], tile: [tw, th], clip }; };
/* ---------- a gray circuit board for chapter 4 (320 × 220): green board in gray, copper traces, pads, chips with printed text, holes,
   and a soft light falling off towards the bottom-right; o.shadow (0…1) darkens the bottom-right further (for CLAHE) ---------- */
IP.synth.board = (o = {}) => { const w = o.w || 320, h = o.h || 220, rnd = IP.rng(o.seed || 23), im = IP.img(w, h), f = new Float32Array(w * h), txt = new Uint8Array(w * h), sh = o.shadow || 0;
  IP.text(txt, w, h, 'U1 MCU', 48, 52, 1); IP.text(txt, w, h, 'U2 7805', 200, 140, 1); IP.text(txt, w, h, 'R1 4K7', 40, 175, 1); IP.text(txt, w, h, 'C3 100U', 236, 40, 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 108 + 6 * Math.sin(x * 0.9) * Math.sin(y * 0.8);
    if ((y % 36 === 20 && x > 20 && x < 300) || (x % 52 === 30 && y > 16 && y < 200) || Math.abs((x - y) - 60) < 1.5 && x > 120 && x < 260) v = 162;   /* copper traces */
    for (const [cx, cy] of [[30, 20], [134, 20], [238, 20], [30, 128], [134, 200], [290, 92], [186, 92]]) { const d = Math.hypot(x - cx, y - cy); if (d < 7) v = d < 2.5 ? 22 : 196; }   /* pads with holes */
    if (x > 36 && x < 110 && y > 40 && y < 76) v = 46; if (x > 190 && x < 262 && y > 126 && y < 160) v = 54; if (x > 30 && x < 90 && y > 166 && y < 186) v = 70; if (x > 226 && x < 296 && y > 30 && y < 56) v = 84;   /* chips and parts */
    if (txt[y * w + x]) v = 150; const light = 1.05 - 0.22 * (x / w) - 0.12 * (y / h), dark = 1 - sh * Math.max(0, Math.min(1, (x - w * 0.45) / (w * 0.25))) * Math.max(0, Math.min(1, (y - h * 0.35) / (h * 0.3)));
    f[y * w + x] = v * light * dark + 3 * IP.gauss(rnd); }
  for (let i = 0; i < w * h; i++) im.d[i] = Math.round(f[i]); return im; };

/* ---------- cv.equalizeHist: lut[v] = round((cdf(v) − cdf(first non-zero)) · 255 / (N − n_first)) ---------- */
IP.equalize = im => { const H = IP.hist(im), N = im.d.length; let i = 0; while (!H[i]) i++; const L = new Uint8ClampedArray(256);
  if (H[i] === N) { L.fill(i); return IP.lut(im, L); } const k = 255 / (N - H[i]); let s = 0; L[i] = 0; for (let v = i + 1; v < 256; v++) { s += H[v]; L[v] = Math.round(s * k); } return IP.lut(im, L); };
/* ---------- cv.medianBlur(img, k), k odd (3, 5, 7, …), border replicated ---------- */
IP.median = (im, k = 3) => { const r = (k - 1) / 2, o = IP.img(im.w, im.h), B = IP.BORDER.replicate, win = new Uint8Array(k * k);
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { let n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) win[n++] = im.d[B(y + j, im.h) * im.w + B(x + i, im.w)];
    win.sort(); o.d[y * im.w + x] = win[(k * k - 1) / 2]; } return o; };
/* ---------- chapter 6: borders, cv.filter2D, cv.blur, cv.GaussianBlur, cv.medianBlur, cv.bilateralFilter, noise, MSE and PSNR ----------
   Border names as OpenCV's (copyMakeBorder of "abcdefgh"): constant 000|abcdefgh|000 · replicate aaa|abcdefgh|hhh · reflect cba|abcdefgh|hgf ·
   reflect101 (cv.BORDER_DEFAULT) dcb|abcdefgh|gfe · wrap fgh|abcdefgh|abc. A border function maps an index outside 0…n−1 to one inside, or to −1 (constant). */
IP.BORDER.reflect = (i, n) => { if (n === 1) return 0; const p = 2 * n; i = ((i % p) + p) % p; return i < n ? i : p - 1 - i; };
IP.BORDER.constant = (i, n) => i < 0 || i >= n ? -1 : i;
IP.BORDER.wrap = (i, n) => ((i % n) + n) % n;
IP.CVBORDER = { constant: 'cv.BORDER_CONSTANT', replicate: 'cv.BORDER_REPLICATE', reflect: 'cv.BORDER_REFLECT', reflect101: 'cv.BORDER_REFLECT_101', wrap: 'cv.BORDER_WRAP' };
/* cvRound: to the nearest integer, ties to even (what saturate_cast<uchar>(float) does) */
IP.rint = v => { const f = Math.floor(v), d = v - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 === 0 ? f : f + 1); };
/* cv.copyMakeBorder(src, t, b, l, r, border, value) for a gray picture */
IP.copyMakeBorder = (im, t, b, l, r, border = 'constant', value = 0) => { const B = IP.BORDER[border], w = im.w + l + r, h = im.h + t + b, o = IP.img(w, h);
  for (let y = 0; y < h; y++) { const sy = B(y - t, im.h); for (let x = 0; x < w; x++) { const sx = B(x - l, im.w); o.d[y * w + x] = sy < 0 || sx < 0 ? value : im.d[sy * im.w + sx]; } } return o; };
/* the k × k window around (r, c) as rows, with the border rule (outside a constant border: value) */
IP.window = (im, r, c, k = 3, border = 'reflect101', value = 0) => { const B = IP.BORDER[border], h = (k - 1) >> 1;
  return Array.from({ length: k }, (_, j) => Array.from({ length: k }, (_, i) => { const y = B(r + j - h, im.h), x = B(c + i - h, im.w); return y < 0 || x < 0 ? value : im.d[y * im.w + x]; })); };
/* cv.filter2D(src, ddepth, kernel, anchor = centre, delta = 0, borderType): a CORRELATION, the kernel is not flipped. K = rows of numbers.
   IP.filterF gives the sums before rounding (ddepth = cv.CV_32F); IP.filter2D rounds to nearest (ties to even) and clips to 0…255 (ddepth = −1 on uint8). */
IP.filterF = (im, K, border = 'reflect101', delta = 0) => { const kh = K.length, kw = K[0].length, ay = kh >> 1, ax = kw >> 1, B = IP.BORDER[border], W = im.w, H = im.h, o = new Float64Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = delta;
    for (let j = 0; j < kh; j++) { const sy = B(y + j - ay, H); if (sy < 0) continue; const row = K[j];
      for (let i = 0; i < kw; i++) { const k = row[i]; if (!k) continue; const sx = B(x + i - ax, W); if (sx >= 0) s += k * im.d[sy * W + sx]; } }
    o[y * W + x] = s; } return o; };
IP.u8 = (f, w, h) => { const o = IP.img(w, h); for (let i = 0; i < f.length; i++) o.d[i] = Math.max(0, Math.min(255, IP.rint(f[i]))); return o; };
IP.filter2D = (im, K, border = 'reflect101', delta = 0) => IP.u8(IP.filterF(im, K, border, delta), im.w, im.h);
IP.flip = K => K.slice().reverse().map(r => r.slice().reverse());   /* cv.flip(kernel, -1): turn the kernel half a turn */
IP.conv2D = (im, K, border = 'reflect101') => IP.filter2D(im, IP.flip(K), border);   /* true convolution = correlation with the flipped kernel */
/* cv.blur(src, (kw, kh)) on uint8: box sums divided by kw·kh. Areas up to 256 use OpenCV's fixed point ((s + δ)·m) >> 23, which is exact
   rounding when the area is odd; bigger areas round s·(1/area) to nearest. */
IP.blur = (im, kw, kh = kw, border = 'reflect101') => { const n = kw * kh, W = im.w, H = im.h, B = IP.BORDER[border], ax = kw >> 1, ay = kh >> 1, t = new Float64Array(W * H), o = IP.img(W, H);
  let mul = 0, del = 0; if (n <= 256 && n > 1) { const sf = 8388608 / n; mul = Math.floor(sf); del = n >> 1; if (sf - mul < 0.5) del++; else mul++; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = 0; i < kw; i++) { const sx = B(x + i - ax, W); if (sx >= 0) s += im.d[y * W + sx]; } t[y * W + x] = s; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = 0; j < kh; j++) { const sy = B(y + j - ay, H); if (sy >= 0) s += t[sy * W + x]; }
    o.d[y * W + x] = n === 1 ? s : n <= 256 ? Math.min(255, Math.floor((s + del) * mul / 8388608)) : Math.min(255, IP.rint(s * (1 / n))); } return o; };
/* the Gaussian kernel OpenCV's 8-bit GaussianBlur really uses: weights in 1/256 (error diffusion from the outside in, the centre takes what is left so
   the sum is exactly 256). σ ≤ 0 → σ = 0.3((n − 1)/2 − 1) + 0.8 = 0.15n + 0.35, and n = 3, 5, 7 then use OpenCV's fixed tables. */
IP.gaussFixed = (n, sigma = 0) => { let k; if (sigma <= 0 && SMALL[n]) k = SMALL[n]; else { const s = sigma > 0 ? sigma : 0.15 * n + 0.35, c = -0.125 / (s * s), h = (n - 1) >> 1, v = []; let sum = 0;
    for (let i = 0, x = 1 - n; i < h; i++, x += 2) { const e = Math.exp(x * x * c); v.push(e); sum += e; } sum = sum * 2 + 1; const m = 1 / sum;
    k = new Array(n); for (let i = 0; i < h; i++) k[i] = k[n - 1 - i] = v[i] * m; k[h] = m; }
  const out = new Array(n), h2 = n >> 1; let err = 0, s = 0; for (let i = 0; i < h2; i++) { const a = k[i] * 256 + err, v0 = IP.rint(a); err = a - v0; out[i] = out[n - 1 - i] = v0; s += v0; } out[h2] = 256 - 2 * s; return out; };
/* ksize (0, 0) with a σ: OpenCV picks n = round(2·3σ + 1) made odd */
IP.gaussKsize = sigma => IP.rint(sigma * 6 + 1) | 1;
/* cv.GaussianBlur(src, (n, n), sigma) on uint8, the bit-exact fixed-point path: rows with the 1/256 kernel (exact), then columns, result (Σ + 2^15) >> 16 */
IP.GaussianBlur = (im, n, sigma = 0, border = 'reflect101') => { if (n <= 0) n = IP.gaussKsize(sigma); const k = IP.gaussFixed(n, sigma), r = n >> 1, W = im.w, H = im.h, B = IP.BORDER[border], t = new Float64Array(W * H), o = IP.img(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = 0; i < n; i++) { const sx = B(x + i - r, W); if (sx >= 0) s += k[i] * im.d[y * W + sx]; } t[y * W + x] = s; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = 0; j < n; j++) { const sy = B(y + j - r, H); if (sy >= 0) s += k[j] * t[sy * W + x]; } o.d[y * W + x] = Math.min(255, Math.floor((s + 32768) / 65536)); } return o; };
/* cv.medianBlur(src, k): k odd; the middle of the k² sorted values, border replicated (any odd k on uint8) */
IP.medianBlur = (im, k = 3) => IP.median(im, k);
/* cv.bilateralFilter(src, d, sigmaColor, sigmaSpace, borderType): weight = exp(−r²/2σs²)·exp(−Δ²/2σc²) over a round window of radius d/2
   (d ≤ 0: radius = round(1.5σs)); result round(Σwv / Σw). OpenCV works in float, so a value may differ by 1. */
IP.bilateralFilter = (im, d, sc, ss, border = 'reflect101') => { if (sc <= 0) sc = 1; if (ss <= 0) ss = 1; const r = Math.max(1, d <= 0 ? IP.rint(ss * 1.5) : d >> 1);
  const cw = new Float64Array(256), gc = -0.5 / (sc * sc), gs = -0.5 / (ss * ss); for (let i = 0; i < 256; i++) cw[i] = Math.exp(i * i * gc);
  const ox = [], oy = [], sw = []; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = Math.sqrt(i * i + j * j); if (q > r) continue; ox.push(i); oy.push(j); sw.push(Math.exp(q * q * gs)); }
  const B = IP.BORDER[border], W = im.w, H = im.h, o = IP.img(W, H), n = sw.length;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v0 = im.d[y * W + x]; let s = 0, ws = 0;
    for (let k = 0; k < n; k++) { const v = im.d[B(y + oy[k], H) * W + B(x + ox[k], W)], w = sw[k] * cw[Math.abs(v - v0)]; s += v * w; ws += w; }
    o.d[y * W + x] = IP.rint(s / ws); } return o; };
/* noise added to a picture (seeded: the same noise every time). Gaussian: f + N(mean, σ²) in gray levels; salt & pepper: each pixel, with probability
   amount, becomes 255 (salt, probability svp) or 0 (pepper) — skimage random_noise(mode='s&p'); speckle: f + f·N(0, σ²) — multiplicative.
   Results rounded and clipped to 0…255. */
IP.noise = {
  gauss: (im, sigma, seed = 5, mean = 0) => { const rnd = IP.rng(seed), o = IP.img(im.w, im.h); for (let i = 0; i < im.d.length; i++) o.d[i] = Math.max(0, Math.min(255, IP.rint(im.d[i] + mean + sigma * IP.gauss(rnd)))); return o; },
  sp: (im, amount, seed = 7, svp = 0.5) => { const rnd = IP.rng(seed), o = IP.img(im.w, im.h, Uint8ClampedArray.from(im.d)); for (let i = 0; i < im.d.length; i++) { const a = rnd(), b = rnd(); if (a < amount) o.d[i] = b < svp ? 255 : 0; } return o; },
  speckle: (im, sigma, seed = 9) => { const rnd = IP.rng(seed), o = IP.img(im.w, im.h); for (let i = 0; i < im.d.length; i++) o.d[i] = Math.max(0, Math.min(255, IP.rint(im.d[i] * (1 + sigma * IP.gauss(rnd))))); return o; } };
/* mean squared error and cv.PSNR(a, b) = 20·log10(255 / (√MSE + DBL_EPSILON)) (identical pictures → 361.2 dB) */
IP.mse = (a, b) => { let s = 0; for (let i = 0; i < a.d.length; i++) { const e = a.d[i] - b.d[i]; s += e * e; } return s / a.d.length; };
IP.psnr = (a, b, R = 255) => 20 * Math.log10(R / (Math.sqrt(IP.mse(a, b)) + 2.220446049250313e-16));
/* the difference picture |a − b| (cv.absdiff), and a, b side by side as numbers on one row: min, max, mean, std */
IP.absdiff = (a, b) => { const o = IP.img(a.w, a.h); for (let i = 0; i < a.d.length; i++) o.d[i] = Math.abs(a.d[i] - b.d[i]); return o; };
IP.describe = im => { const S = IP.stats(IP.hist(im)); let mn = 255, mx = 0; for (const v of im.d) { if (v < mn) mn = v; if (v > mx) mx = v; } return { w: im.w, h: im.h, min: mn, max: mx, mean: S.mean, std: Math.sqrt(S.var) }; };
/* cv.normalize(src, None, 0, 255, cv.NORM_MINMAX) of a gray picture (to look at a dark difference picture) */
IP.normalize = im => { const D = IP.describe(im); return IP.lut(im, IP.L.minmax(D.min, D.max)); };
/* pictures side by side, tops aligned, with a gap (what plt.subplot(1, n, i) shows); gray, or colour if any of them is colour */
IP.montage = (ims, gap = 8, bg = 255) => { const col = ims.some(m => m.c === 3), w = ims.reduce((a, m) => a + m.w, 0) + gap * (ims.length - 1), h = Math.max(...ims.map(m => m.h)), o = col ? IP.rgb(w, h) : IP.img(w, h); o.d.fill(bg); let x0 = 0;
  for (const m of ims) { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const i = y * m.w + x, j = y * w + x0 + x;
      if (col) { for (let k = 0; k < 3; k++) o.d[3 * j + k] = m.c === 3 ? m.d[3 * i + k] : m.d[i]; } else o.d[j] = m.d[i]; } x0 += m.w + gap; } return o; };
/* ---------- chapter 7: derivatives, Laplacian, Sobel, gradient magnitude and direction, addWeighted, Canny ----------
   Results that can be negative are float pictures { w, h, f: Float64Array } — what ddepth = cv.CV_16S or cv.CV_64F keeps. */
IP.fimg = (w, h, f) => ({ w, h, f: f || new Float64Array(w * h) });
IP.toF = im => IP.fimg(im.w, im.h, Float64Array.from(im.d));
IP.filterFI = (im, K, border = 'reflect101') => IP.fimg(im.w, im.h, IP.filterF(im, K, border));
/* cv.convertScaleAbs(src, alpha, beta): saturate(round(|α·v + β|)) of a float picture (the usual way to look at a signed result) */
IP.convertScaleAbs = (F, a = 1, b = 0) => { const o = IP.img(F.w, F.h); for (let i = 0; i < F.f.length; i++) o.d[i] = Math.min(255, IP.rint(Math.abs(a * F.f[i] + b))); return o; };
/* a signed picture around mid-gray: 128 + k·v clipped (negative darker, positive brighter) — for looking only */
IP.signedView = (F, k = 1) => { const o = IP.img(F.w, F.h); for (let i = 0; i < F.f.length; i++) o.d[i] = Math.max(0, Math.min(255, IP.rint(128 + k * F.f[i]))); return o; };
/* a float picture to uint8 the way np.clip(x, 0, 255).astype(np.uint8) does (whole numbers here, so no rounding question) */
IP.clipU8 = F => { const o = IP.img(F.w, F.h); for (let i = 0; i < F.f.length; i++) o.d[i] = Math.max(0, Math.min(255, Math.trunc(F.f[i]))); return o; };
/* the 1-D derivative and smoothing kernels of cv.getDerivKernels / cv.Sobel: coefficients of (1 + z)^(n−1−d)·(z − 1)^d (n = ksize; ksize 1 → n = 3 for d ≥ 1, no smoothing) */
IP.derivKernel = (n, d) => { let p = [1]; const mul = q => { const o = new Array(p.length + q.length - 1).fill(0); p.forEach((a, i) => q.forEach((b, j) => { o[i + j] += a * b; })); p = o; };
  for (let k = 0; k < n - 1 - d; k++) mul([1, 1]); for (let k = 0; k < d; k++) mul([-1, 1]); return p; };
IP.sobelKernels = (dx, dy, ksize = 3) => { if (ksize === -1) return { kx: dx ? [-3, 0, 3] : [3, 10, 3], ky: dy ? [-3, 0, 3] : [3, 10, 3] };   /* Scharr */
  const k1 = (d) => ksize === 1 ? (d === 0 ? [1] : d === 1 ? [-1, 0, 1] : [1, -2, 1]) : IP.derivKernel(ksize, d); return { kx: k1(dx), ky: k1(dy) }; };
IP.outer = (ky, kx) => ky.map(a => kx.map(b => a * b));
/* cv.Sobel(src, cv.CV_16S, dx, dy, ksize): a correlation with ky (down) × kx (across); dx = 1 is bright on the right minus bright on the left */
IP.Sobel = (im, dx, dy, ksize = 3, border = 'reflect101') => { const { kx, ky } = IP.sobelKernels(dx, dy, ksize); return IP.filterFI(im, IP.outer(ky, kx), border); };
/* cv.Laplacian(src, ddepth, ksize): ksize 1 → [[0, 1, 0], [1, −4, 1], [0, 1, 0]] (Gonzalez eq. 3-53); ksize 3 → [[2, 0, 2], [0, −8, 0], [2, 0, 2]] */
IP.LAP = { 1: [[0, 1, 0], [1, -4, 1], [0, 1, 0]], 3: [[2, 0, 2], [0, -8, 0], [2, 0, 2]] };
IP.LAP8 = [[1, 1, 1], [1, -8, 1], [1, 1, 1]];   /* the 8-neighbour Laplacian (Gonzalez fig. 3.45(b)) — the notebook's kernel */
IP.Laplacian = (im, ksize = 1, border = 'reflect101') => IP.filterFI(im, IP.LAP[ksize] || IP.LAP[1], border);
/* cv.magnitude(gx, gy) and cv.phase(gx, gy, angleInDegrees=True) (0…360; OpenCV's own atan is approximate to about 0.3°) */
IP.magnitude = (A, B) => { const o = IP.fimg(A.w, A.h); for (let i = 0; i < A.f.length; i++) o.f[i] = Math.hypot(A.f[i], B.f[i]); return o; };
IP.phase = (A, B) => { const o = IP.fimg(A.w, A.h); for (let i = 0; i < A.f.length; i++) { let a = Math.atan2(B.f[i], A.f[i]) * 180 / Math.PI; if (a < 0) a += 360; o.f[i] = a; } return o; };
/* cv.addWeighted(a, α, b, β, γ) on uint8: saturate(round(α·a + β·b + γ)) — unsharp masking is addWeighted(img, 1 + k, blurred, −k, 0) */
IP.addWeighted = (a, al, b, be, ga = 0) => { const o = IP.img(a.w, a.h); for (let i = 0; i < a.d.length; i++) o.d[i] = Math.max(0, Math.min(255, IP.rint(al * a.d[i] + be * b.d[i] + ga))); return o; };
/* cv.Canny(img, low, high, apertureSize = 3, L2gradient = False), following OpenCV: Sobel dx, dy with a replicated border (no blur inside:
   blur first yourself), magnitude |dx| + |dy| (or dx² + dy² against low², high²), non-maximum suppression along one of four directions
   (tan 22.5° in 15-bit fixed point; horizontal: m > left and m ≥ right; vertical: m > above and m ≥ below; diagonals: both strict), then
   hysteresis: pixels above high are edges, pixels above low that pass suppression are kept when 8-connected to an edge.
   Returns { edges, dx, dy, mag, nms, strong, weak } (nms, strong, weak: uint8 0/255 maps for the stages). */
IP.Canny = (im, low, high, ksize = 3, L2 = false) => { if (low > high) [low, high] = [high, low]; const W = im.w, H = im.h, dx = IP.Sobel(im, 1, 0, ksize, 'replicate'), dy = IP.Sobel(im, 0, 1, ksize, 'replicate');
  const mag = IP.fimg(W, H); for (let i = 0; i < W * H; i++) mag.f[i] = L2 ? dx.f[i] * dx.f[i] + dy.f[i] * dy.f[i] : Math.abs(dx.f[i]) + Math.abs(dy.f[i]);
  const lo = L2 ? Math.min(32767 * 32767, low * low) : low, hi = L2 ? Math.min(32767 * 32767, high * high) : high, TG22 = 13573;
  const M = (y, x) => y < 0 || x < 0 || y >= H || x >= W ? 0 : mag.f[y * W + x];
  const nms = IP.img(W, H), strong = IP.img(W, H), weak = IP.img(W, H), map = new Uint8Array(W * H), stack = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, m = mag.f[i]; if (!(m > lo)) continue;
    const xs = dx.f[i], ys = dy.f[i], ax = Math.abs(xs), ay = Math.abs(ys) * 32768, t22 = ax * TG22; let ok;
    if (ay < t22) ok = m > M(y, x - 1) && m >= M(y, x + 1);
    else if (ay > t22 + ax * 65536) ok = m > M(y - 1, x) && m >= M(y + 1, x);
    else { const s = (xs < 0) !== (ys < 0) ? -1 : 1; ok = m > M(y - 1, x - s) && m > M(y + 1, x + s); }
    if (!ok) continue; nms.d[i] = 255; if (m > hi) { strong.d[i] = 255; map[i] = 2; stack.push(i); } else { weak.d[i] = 255; map[i] = 1; } }
  while (stack.length) { const i = stack.pop(), x = i % W, y = (i - x) / W;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const yy = y + j, xx = x + k; if (yy < 0 || xx < 0 || yy >= H || xx >= W) continue; const q = yy * W + xx; if (map[q] === 1) { map[q] = 2; stack.push(q); } } }
  const edges = IP.img(W, H); for (let i = 0; i < W * H; i++) if (map[i] === 2) edges.d[i] = 255;
  return { edges, dx, dy, mag, nms, strong, weak }; };
/* ---------- chapter 8: the discrete Fourier transform and filtering in the frequency domain ----------
   The DFT is computed exactly as np.fft does (any length, float64, no scaling forward, 1/N backward), so a page's numbers are the
   numbers students get from NumPy. Lengths whose factors are 2, 3, 4, 5, 7, 11, 13 use a mixed-radix Cooley–Tukey FFT (kissfft's
   recursive scheme); a length with a larger prime factor goes through Bluestein's chirp-z algorithm on a power of two.
   Complex pictures are { w, h, re, im } (Float64Array, row by row). Gonzalez writes F(u, v) with u down the rows, as NumPy's F[u, v]. */
IP.cimg = (w, h, re, im) => ({ w, h, re: re || new Float64Array(w * h), im: im || new Float64Array(w * h) });
const PLANS = new Map();
const planOf = N => { let pl = PLANS.get(N); if (pl) return pl; const fac = []; let n = N, big = 1;
  for (const r of [4, 2, 3, 5, 7, 11, 13]) while (n % r === 0) { fac.push(r); n /= r; } if (n > 1) big = n;
  pl = { N, tR: new Float64Array(N), tI: new Float64Array(N) }; for (let j = 0; j < N; j++) { const a = -2 * Math.PI * j / N; pl.tR[j] = Math.cos(a); pl.tI[j] = Math.sin(a); }
  if (big > 1 || N === 1) { pl.blue = N > 1; }
  if (!pl.blue) { pl.F = []; let m = N; fac.forEach(p => { m /= p; pl.F.push(p, m); }); const mp = Math.max(...fac, 2); pl.sR = new Float64Array(mp); pl.sI = new Float64Array(mp); }
  else { let M = 1; while (M < 2 * N - 1) M *= 2; pl.M = M; pl.wR = new Float64Array(N); pl.wI = new Float64Array(N); const bR = new Float64Array(M), bI = new Float64Array(M);
    for (let k = 0; k < N; k++) { const q = (k * k) % (2 * N), a = -Math.PI * q / N; pl.wR[k] = Math.cos(a); pl.wI[k] = Math.sin(a); }
    for (let k = 0; k < N; k++) { bR[k] = pl.wR[k]; bI[k] = -pl.wI[k]; if (k) { bR[M - k] = pl.wR[k]; bI[M - k] = -pl.wI[k]; } }
    fft1(bR, bI); pl.bR = bR; pl.bI = bI; pl.aR = new Float64Array(M); pl.aI = new Float64Array(M); }
  PLANS.set(N, pl); return pl; };
/* kissfft's recursion: split into p interleaved sub-sequences of length m, transform each, then one generic radix-p butterfly */
const work = (oR, oI, o, iR, iI, i0, fs, F, k, pl) => { const p = F[k], m = F[k + 1];
  if (m === 1) for (let j = 0, a = i0; j < p; j++, a += fs) { oR[o + j] = iR[a]; oI[o + j] = iI[a]; }
  else for (let j = 0; j < p; j++) work(oR, oI, o + j * m, iR, iI, i0 + j * fs, fs * p, F, k + 2, pl);
  const N = pl.N, tR = pl.tR, tI = pl.tI, sR = pl.sR, sI = pl.sI;
  for (let u = 0; u < m; u++) { for (let q = 0, kk = u; q < p; q++, kk += m) { sR[q] = oR[o + kk]; sI[q] = oI[o + kk]; }
    for (let q1 = 0, kk = u; q1 < p; q1++, kk += m) { let tw = 0, aR = sR[0], aI = sI[0];
      for (let q = 1; q < p; q++) { tw += fs * kk; tw %= N; const c = tR[tw], s = tI[tw]; aR += sR[q] * c - sI[q] * s; aI += sR[q] * s + sI[q] * c; }
      oR[o + kk] = aR; oI[o + kk] = aI; } } };
/* one forward DFT in place: X[k] = Σ x[n]·e^(−j2πkn/N) */
const fft1 = (re, im) => { const N = re.length; if (N < 2) return; const pl = planOf(N);
  if (!pl.blue) { const iR = Float64Array.from(re), iI = Float64Array.from(im); work(re, im, 0, iR, iI, 0, 1, pl.F, 0, pl); return; }
  const { M, wR, wI, aR, aI, bR, bI } = pl; aR.fill(0); aI.fill(0);
  for (let k = 0; k < N; k++) { aR[k] = re[k] * wR[k] - im[k] * wI[k]; aI[k] = re[k] * wI[k] + im[k] * wR[k]; }
  fft1(aR, aI); for (let k = 0; k < M; k++) { const r = aR[k] * bR[k] - aI[k] * bI[k], i = aR[k] * bI[k] + aI[k] * bR[k]; aR[k] = r; aI[k] = -i; }
  fft1(aR, aI); for (let k = 0; k < N; k++) { const r = aR[k] / M, i = -aI[k] / M; re[k] = r * wR[k] - i * wI[k]; im[k] = r * wI[k] + i * wR[k]; } };
/* np.fft.fft(x) / np.fft.ifft(X) on arrays (copies; ifft divides by N) */
IP.fft = (re, im) => { const R = Float64Array.from(re), I = im ? Float64Array.from(im) : new Float64Array(re.length); fft1(R, I); return { re: R, im: I }; };
IP.ifft = (re, im) => { const N = re.length, R = Float64Array.from(re), I = Float64Array.from(im, v => -v); fft1(R, I); for (let k = 0; k < N; k++) { R[k] /= N; I[k] = -I[k] / N; } return { re: R, im: I }; };
/* the 2-D DFT of a picture (gray, float or complex), zero-padded at the bottom and right to P rows × Q columns: np.fft.fft2(f, s=(P, Q)) */
IP.fft2 = (src, P, Q, inv = false) => { P = P || src.h; Q = Q || src.w; const Z = IP.cimg(Q, P), W = src.w;
  for (let y = 0; y < Math.min(P, src.h); y++) for (let x = 0; x < Math.min(Q, W); x++) { const i = y * W + x, o = y * Q + x;
    Z.re[o] = src.re ? src.re[i] : src.f ? src.f[i] : src.d[i]; Z.im[o] = src.im ? (inv ? -src.im[i] : src.im[i]) : 0; }
  const rR = new Float64Array(Q), rI = new Float64Array(Q); for (let y = 0; y < P; y++) { const o = y * Q; rR.set(Z.re.subarray(o, o + Q)); rI.set(Z.im.subarray(o, o + Q)); fft1(rR, rI); Z.re.set(rR, o); Z.im.set(rI, o); }
  const cR = new Float64Array(P), cI = new Float64Array(P); for (let x = 0; x < Q; x++) { for (let y = 0; y < P; y++) { cR[y] = Z.re[y * Q + x]; cI[y] = Z.im[y * Q + x]; } fft1(cR, cI); for (let y = 0; y < P; y++) { Z.re[y * Q + x] = cR[y]; Z.im[y * Q + x] = cI[y]; } }
  if (inv) { const n = P * Q; for (let i = 0; i < n; i++) { Z.re[i] /= n; Z.im[i] = -Z.im[i] / n; } } return Z; };
/* np.fft.ifft2(Z) */
IP.ifft2 = Z => IP.fft2(Z, Z.h, Z.w, true);
/* np.roll on both axes; fftshift moves F(0, 0) to (⌊P/2⌋, ⌊Q/2⌋), ifftshift moves it back (they differ only for odd sizes) */
IP.roll = (Z, dy, dx) => { const { w, h } = Z, isC = !!Z.re, o = isC ? IP.cimg(w, h) : IP.fimg(w, h), A = isC ? Z.re : Z.f, B = isC ? o.re : o.f;
  for (let y = 0; y < h; y++) { const yy = (((y + dy) % h) + h) % h; for (let x = 0; x < w; x++) { const xx = (((x + dx) % w) + w) % w; B[yy * w + xx] = A[y * w + x]; if (isC) o.im[yy * w + xx] = Z.im[y * w + x]; } } return o; };
IP.fftshift = Z => IP.roll(Z, Z.h >> 1, Z.w >> 1);
IP.ifftshift = Z => IP.roll(Z, -(Z.h >> 1), -(Z.w >> 1));
/* spectrum and phase: np.abs(F), np.angle(F) (radians, −π … π) as float pictures; the real part np.real(z) */
IP.cabs = Z => IP.fimg(Z.w, Z.h, Float64Array.from(Z.re, (r, i) => Math.hypot(r, Z.im[i])));
IP.cangle = Z => IP.fimg(Z.w, Z.h, Float64Array.from(Z.re, (r, i) => Math.atan2(Z.im[i], r)));
IP.creal = Z => IP.fimg(Z.w, Z.h, Float64Array.from(Z.re));
/* magnitude of one and phase of another: |A|·e^(j·∠B) (np.abs(A) * np.exp(1j * np.angle(B))) */
IP.polar = (mag, ph) => { const o = IP.cimg(mag.w, mag.h); for (let i = 0; i < mag.f.length; i++) { o.re[i] = mag.f[i] * Math.cos(ph.f[i]); o.im[i] = mag.f[i] * Math.sin(ph.f[i]); } return o; };
/* what the page shows of a spectrum: s = c·log(1 + |F|) with c = 255 / log(1 + max|F|) (Gonzalez eq. 3-4), rounded:
   np.round(255 * np.log1p(A) / np.log1p(A).max()).astype(np.uint8); lin = true shows |F| itself scaled the same way (mostly black) */
IP.specView = (A, lin = false) => { const f = A.re ? IP.cabs(A).f : A.f; let mx = 0; const L = Float64Array.from(f, v => lin ? v : Math.log1p(v)); for (const v of L) if (v > mx) mx = v;
  const o = IP.img(A.w, A.h); for (let i = 0; i < L.length; i++) o.d[i] = mx > 0 ? IP.rint(255 * L[i] / mx) : 0; return o; };
/* the phase angle as a picture: −π → 0, +π → 255 */
IP.phaseView = A => { const o = IP.img(A.w, A.h); for (let i = 0; i < A.f.length; i++) o.d[i] = IP.rint((A.f[i] + Math.PI) * 255 / (2 * Math.PI)); return o; };
/* a float picture back to uint8: np.uint8(np.clip(np.round(g), 0, 255)) */
IP.roundU8 = F => { const o = IP.img(F.w, F.h); for (let i = 0; i < F.f.length; i++) o.d[i] = Math.max(0, Math.min(255, IP.rint(F.f[i]))); return o; };
/* distances from the centre of a P × Q spectrum, D(u, v) = √((u − ⌊P/2⌋)² + (v − ⌊Q/2⌋)²) (Gonzalez eq. 4-112), as a float picture Q wide */
IP.Dgrid = (P, Q) => { const o = IP.fimg(Q, P), cu = P >> 1, cv = Q >> 1; for (let u = 0; u < P; u++) for (let v = 0; v < Q; v++) o.f[u * Q + v] = Math.hypot(u - cu, v - cv); return o; };
/* lowpass transfer functions of D (Gonzalez 4e eqs. 4-111, 4-116, 4-117); a highpass is 1 − lowpass (eqs. 4-118 to 4-120) */
IP.HLP = { ideal: (D, D0) => D <= D0 ? 1 : 0, butter: (D, D0, n = 2) => 1 / (1 + Math.pow(D / D0, 2 * n)), gauss: (D, D0) => Math.exp(-D * D / (2 * D0 * D0)) };
IP.Hfilter = (P, Q, type, D0, n = 2, high = false) => { const G = IP.Dgrid(P, Q), f = IP.HLP[type]; for (let i = 0; i < G.f.length; i++) { const v = f(G.f[i], D0, n); G.f[i] = high ? 1 - v : v; } return G; };
/* the homomorphic filter (Gonzalez eq. 4-147): H = (γH − γL)(1 − e^(−c·D²/D0²)) + γL */
IP.Hhomo = (P, Q, gL, gH, c, D0) => { const G = IP.Dgrid(P, Q); for (let i = 0; i < G.f.length; i++) G.f[i] = (gH - gL) * (1 - Math.exp(-c * G.f[i] * G.f[i] / (D0 * D0))) + gL; return G; };
/* the centred spectrum of a picture for filtering: zero-padded to P = 2M, Q = 2N (Gonzalez 4.7.3; pad = true), mirrored to that size
   (pad = 'symmetric') or not padded (pad = false), then fftshift: F = np.fft.fftshift(np.fft.fft2(f, s=(P, Q))). Keep it and apply many H with IP.applyH. */
IP.spectrum = (im, pad = true) => { const M = im.h, N = im.w, P = pad ? 2 * M : M, Q = pad ? 2 * N : N; return { M, N, P, Q, F: IP.fftshift(IP.fft2(pad === 'symmetric' ? IP.padSym(im) : im, P, Q)) }; };
/* np.pad(f, ((0, M), (0, N)), mode='symmetric'): the picture mirrored to 2M × 2N, so the periodic extension the DFT assumes has no jumps */
IP.padSym = im => { const M = im.h, N = im.w, o = IP.fimg(2 * N, 2 * M), A = im.f || im.d; for (let y = 0; y < 2 * M; y++) { const yy = y < M ? y : 2 * M - 1 - y;
  for (let x = 0; x < 2 * N; x++) o.f[y * 2 * N + x] = A[yy * N + (x < N ? x : 2 * N - 1 - x)]; } return o; };
/* g = np.real(np.fft.ifft2(np.fft.ifftshift(H * F)))[:M, :N]: the filtered picture as floats (H a float picture P × Q, centred) */
IP.applyH = (S, H) => { const G = IP.cimg(S.Q, S.P); for (let i = 0; i < G.re.length; i++) { G.re[i] = S.F.re[i] * H.f[i]; G.im[i] = S.F.im[i] * H.f[i]; }
  const g = IP.ifft2(IP.ifftshift(G)), o = IP.fimg(S.N, S.M); for (let y = 0; y < S.M; y++) for (let x = 0; x < S.N; x++) o.f[y * S.N + x] = g.re[y * S.Q + x]; return o; };
/* the five steps in one call: pad, transform, multiply, transform back, crop */
IP.freqFilter = (im, H, pad = true) => IP.applyH(IP.spectrum(im, pad), H);
/* the share of the power (|F|²) inside radius D0 in percent (Gonzalez eq. 4-114), from a centred spectrum */
IP.powerIn = (S, D0) => { const G = IP.Dgrid(S.P, S.Q); let a = 0, t = 0; for (let i = 0; i < G.f.length; i++) { const p = S.F.re[i] * S.F.re[i] + S.F.im[i] * S.F.im[i]; t += p; if (G.f[i] <= D0) a += p; } return 100 * a / t; };
/* the frequency response of a small spatial kernel on a P × Q grid: the kernel turned half a turn (filter2D correlates) with its centre at (0, 0), wrapping round; DFT; fftshift.
   Real for a symmetric kernel. Filtering with it without padding is circular: cv.filter2D on the picture wrapped by cv.copyMakeBorder(…, cv.BORDER_WRAP), cropped back (filter2D itself does not accept BORDER_WRAP) */
IP.kernelH = (K, P, Q) => { const kh = K.length, kw = K[0].length, Z = IP.fimg(Q, P);
  for (let j = 0; j < kh; j++) for (let i = 0; i < kw; i++) { const y = (((kh >> 1) - j) % P + P) % P, x = (((kw >> 1) - i) % Q + Q) % Q; Z.f[y * Q + x] += K[j][i]; }
  return IP.fftshift(IP.fft2(Z, P, Q)); };

/* ---------- chapter 9: image restoration ----------
   The degradation model g = h ⋆ f + η (Gonzalez 4e eqs. 5-1, 5-2). A blur is made here by circular convolution (the DFT product with no
   padding, what np.fft gives), so that without noise a restoring filter can undo it exactly; noise is added as floats.
   Spectra are centred like chapter 8 (fftshift), u down the rows, v across. */
IP.psf = {
  /* motion blur L pixels long (L odd; an even L becomes L + 1) at θ degrees from the x axis, counter-clockwise as seen on the screen:
     h[c − round(k·sin θ), c + round(k·cos θ)] += 1 for k = −c … c, then h / h.sum() (np.round: ties to even) */
  motion: (L, deg = 0) => { L = Math.max(1, Math.round(L)); if (L % 2 === 0) L++; const c = L >> 1, t = deg * (Math.PI / 180), s = Math.sin(t), co = Math.cos(t);
    const K = Array.from({ length: L }, () => new Array(L).fill(0)); for (let k = -c; k <= c; k++) K[c - IP.rint(k * s)][c + IP.rint(k * co)] += 1;
    return K.map(r => r.map(v => v / L)); },
  /* out of focus: a disc of radius R, h = 1 where x² + y² ≤ R², then h / h.sum() */
  disk: R => { R = Math.max(0, Math.round(R)); const n = 2 * R + 1, K = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (x - R) * (x - R) + (y - R) * (y - R) <= R * R ? 1 : 0));
    const s = K.flat().reduce((a, b) => a + b, 0); return K.map(r => r.map(v => v / s)); } };
/* psf2otf, centred: the kernel placed with its centre at (0, 0) and wrapped round (not flipped: a convolution), DFT, fftshift.
   Python: H = np.zeros((P, Q)); H[:kh, :kw] = h; H = np.roll(H, (-(kh // 2), -(kw // 2)), axis=(0, 1)); np.fft.fftshift(np.fft.fft2(H)) */
IP.otf = (K, P, Q) => { const kh = K.length, kw = K[0].length, Z = IP.fimg(Q, P);
  for (let j = 0; j < kh; j++) for (let i = 0; i < kw; i++) { const y = ((j - (kh >> 1)) % P + P) % P, x = ((i - (kw >> 1)) % Q + Q) % Q; Z.f[y * Q + x] += K[j][i]; }
  return IP.fftshift(IP.fft2(Z, P, Q)); };
/* element-by-element complex arithmetic on pictures { w, h, re, im } */
IP.cmul = (A, B) => { const o = IP.cimg(A.w, A.h); for (let i = 0; i < A.re.length; i++) { const ar = A.re[i], ai = A.im[i], br = B.re[i], bi = B.im[i]; o.re[i] = ar * br - ai * bi; o.im[i] = ar * bi + ai * br; } return o; };
IP.cabs2 = Z => Float64Array.from(Z.re, (r, i) => r * r + Z.im[i] * Z.im[i]);
/* the centred spectrum of a picture without padding (the circular model of this chapter) and a filtered picture back from it:
   g = np.real(np.fft.ifft2(np.fft.ifftshift(W * F))) — W real (float picture) or complex */
IP.specC = im => IP.fftshift(IP.fft2(im));
IP.cfilter = (F, W) => { const G = W.re ? IP.cmul(F, W) : IP.cimg(F.w, F.h, Float64Array.from(F.re, (v, i) => v * W.f[i]), Float64Array.from(F.im, (v, i) => v * W.f[i])); return IP.creal(IP.ifft2(IP.ifftshift(G))); };
/* g = h ⋆ f (circular), as floats; the same as cv.filter2D on the picture wrapped by cv.copyMakeBorder(…, cv.BORDER_WRAP) and cropped back
   (cv.filter2D itself does not accept BORDER_WRAP); symmetric kernels need no flip */
IP.blurC = (im, K) => IP.cfilter(IP.specC(im), IP.otf(K, im.h, im.w));
/* float picture + Gaussian noise N(0, σ²), seeded (NumPy's default_rng gives other numbers with the same statistics) */
IP.gaussF = (F, sigma, seed = 11) => { const rnd = IP.rng(seed), o = IP.fimg(F.w, F.h); const A = F.f || F.d; for (let i = 0; i < A.length; i++) o.f[i] = A[i] + (sigma ? sigma * IP.gauss(rnd) : 0); return o; };
IP.degrade = (im, K, sigma = 0, seed = 11) => IP.gaussF(IP.blurC(im, K), sigma, seed);
/* restoring filters W(u, v) to multiply G by (Gonzalez 4e 5.7–5.9), complex, centred like H:
   inverse 1/H where |H| > eps (else 0), optionally limited by a Butterworth lowpass of radius D0 and order n (Gonzalez's example 5.11 uses n = 10);
   Wiener conj(H) / (|H|² + K) (eq. 5-85); constrained least squares conj(H) / (|H|² + γ|P|²) with P the DFT of the Laplacian [[0, −1, 0], [−1, 4, −1], [0, −1, 0]] (eq. 5-89) */
IP.Winv = (H, eps = 0, D0 = 0, n = 10) => { const o = IP.cimg(H.w, H.h), D = D0 > 0 ? IP.Dgrid(H.h, H.w).f : null, e2 = eps * eps;
  for (let i = 0; i < H.re.length; i++) { const r = H.re[i], m = H.im[i], a = r * r + m * m; if (a <= e2 || a === 0) continue; const b = D ? 1 / (1 + Math.pow(D[i] / D0, 2 * n)) : 1; o.re[i] = b * r / a; o.im[i] = -b * m / a; } return o; };
IP.Wwiener = (H, K) => { const o = IP.cimg(H.w, H.h); for (let i = 0; i < H.re.length; i++) { const r = H.re[i], m = H.im[i], a = r * r + m * m + K; if (a === 0) continue; o.re[i] = r / a; o.im[i] = -m / a; } return o; };
IP.LAPP = [[0, -1, 0], [-1, 4, -1], [0, -1, 0]];
IP.Wcls = (H, gamma) => { const L = IP.cabs2(IP.otf(IP.LAPP, H.h, H.w)), o = IP.cimg(H.w, H.h);
  for (let i = 0; i < H.re.length; i++) { const r = H.re[i], m = H.im[i], a = r * r + m * m + gamma * L[i]; if (a === 0) continue; o.re[i] = r / a; o.im[i] = -m / a; } return o; };
/* notch filters (Gonzalez 4e 4.10): a product of highpass filters moved to each notch centre (u_k, v_k) and to its mirror (−u_k, −v_k), both measured
   from the centre of the P × Q spectrum; ideal 0 inside D0, Butterworth 1/(1 + (D0/D_k)^2n), Gaussian 1 − e^(−D_k²/2D0²). pass = true gives 1 − H (notch pass) */
IP.Hnotch = (P, Q, pts, D0, type = 'butter', n = 4, pass = false) => { const G = IP.fimg(Q, P), cu = P >> 1, cv = Q >> 1;
  for (let u = 0; u < P; u++) for (let v = 0; v < Q; v++) { let h = 1;
    for (const [uk, vk] of pts) for (const s of [1, -1]) { const D = Math.hypot(u - cu - s * uk, v - cv - s * vk);
      h *= type === 'ideal' ? (D <= D0 ? 0 : 1) : type === 'gauss' ? 1 - Math.exp(-D * D / (2 * D0 * D0)) : (D === 0 ? 0 : 1 / (1 + Math.pow(D0 / D, 2 * n))); }
    G.f[u * Q + v] = pass ? 1 - h : h; } return G; };
/* a sinusoidal interference pattern A·sin(2π(u0·x/M + v0·y/N) + φ), x the row, y the column (Gonzalez's notation): after fftshift its two spikes
   sit at (⌊M/2⌋ ± u0, ⌊N/2⌋ ± v0), each of size A·M·N/2 */
IP.sineF = (w, h, A, u0, v0, ph = 0) => { const o = IP.fimg(w, h); for (let x = 0; x < h; x++) for (let y = 0; y < w; y++) o.f[x * w + y] = A * Math.sin(2 * Math.PI * (u0 * x / h + v0 * y / w) + ph); return o; };
/* noise-only restoration in the spatial domain (Gonzalez 4e 5.3) on k × k windows with the default border (reflect101, np.pad(img, r, mode='reflect')).
   Python: w = np.lib.stride_tricks.sliding_window_view(np.pad(img.astype(np.float64), r, mode='reflect'), (k, k)); then a formula over axis=(2, 3).
   Results are floats (round with IP.roundU8). Geometric and harmonic means give 0 where the window holds a 0; the contraharmonic mean
   Σg^(Q+1) / Σg^Q is NaN (0 here, np.nan_to_num) where Q < 0 meets a 0. */
IP.REST = {
  arith: w => w.reduce((a, b) => a + b, 0) / w.length,
  geo: w => Math.exp(w.reduce((a, b) => a + Math.log(b), 0) / w.length),
  harm: w => w.length / w.reduce((a, b) => a + 1 / b, 0),
  contra: (w, o) => { const Q = o.Q === undefined ? 1.5 : o.Q; let a = 0, b = 0; for (const v of w) { a += Math.pow(v, Q + 1); b += Math.pow(v, Q); } const r = a / b; return Number.isNaN(r) ? 0 : r; },
  median: w => { const s = Float64Array.from(w).sort(); return s[s.length >> 1]; },
  max: w => Math.max(...w), min: w => Math.min(...w),
  mid: w => (Math.max(...w) + Math.min(...w)) / 2,
  alpha: (w, o) => { const s = Float64Array.from(w).sort(), d = o.d || 0, h = d >> 1; let a = 0; for (let i = h; i < s.length - (d - h); i++) a += s[i]; return a / (s.length - d); } };
IP.restore = (im, k, type, o = {}) => { const r = k >> 1, B = IP.BORDER.reflect101, W = im.w, H = im.h, out = IP.fimg(W, H), f = IP.REST[type], w = new Array(k * k);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let n = 0; for (let j = -r; j <= r; j++) { const yy = B(y + j, H); for (let i = -r; i <= r; i++) w[n++] = im.d[yy * W + B(x + i, W)]; } out.f[y * W + x] = f(w, o); }
  return out; };
/* the adaptive local noise-reduction filter (Gonzalez 4e eq. 5-32): f̂ = g − (σ²η / σ²L)(g − m_L), the ratio capped at 1;
   Python: ratio = np.minimum(1.0, var_n / np.maximum(w.var(axis=(2, 3)), 1e-12)) */
IP.adaptLocal = (im, k, varN) => { const r = k >> 1, B = IP.BORDER.reflect101, W = im.w, H = im.h, out = IP.fimg(W, H), n = k * k, w = new Float64Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let q = 0, m = 0; for (let j = -r; j <= r; j++) { const yy = B(y + j, H); for (let i = -r; i <= r; i++) { const v = im.d[yy * W + B(x + i, W)]; w[q++] = v; m += v; } }
    m /= n; let s = 0; for (let i = 0; i < n; i++) s += (w[i] - m) * (w[i] - m); const vL = s / n, g = im.d[y * W + x], ratio = Math.min(1, varN / Math.max(vL, 1e-12)); out.f[y * W + x] = g - ratio * (g - m); }
  return out; };
/* the adaptive median filter (Gonzalez 4e 5.3): level A: if z_min < z_med < z_max go to level B, else grow the window (3, 5, … S_max) and repeat;
   past S_max output z_med. Level B: if z_min < z_xy < z_max output z_xy, else z_med. Returns { out, size } (size: the window that decided, S_max + 2 if none) */
IP.adaptMedian = (im, Smax = 7) => { const W = im.w, H = im.h, B = IP.BORDER.reflect101, out = IP.img(W, H), size = new Uint8Array(W * H), buf = new Float64Array(Smax * Smax);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const z = im.d[y * W + x]; let res = -1, med = 0;
    for (let k = 3; k <= Smax; k += 2) { const r = k >> 1; let n = 0; for (let j = -r; j <= r; j++) { const yy = B(y + j, H); for (let i = -r; i <= r; i++) buf[n++] = im.d[yy * W + B(x + i, W)]; }
      const s = buf.subarray(0, n).sort(), mn = s[0], mx = s[n - 1]; med = s[n >> 1];
      if (mn < med && med < mx) { res = mn < z && z < mx ? z : med; size[y * W + x] = k; break; } }
    if (res < 0) { res = med; size[y * W + x] = Smax + 2; } out.d[y * W + x] = res; }
  return { out, size }; };
/* cv.inpaint(src, mask, inpaintRadius, cv.INPAINT_TELEA | cv.INPAINT_NS) for an 8-bit gray picture, following OpenCV's photo/src/inpaint.cpp:
   the damaged pixels (mask ≠ 0) are filled from the outside in, in the order of the fast marching method (distance T from the boundary, ties first in
   first out), each from the known pixels within the radius. Telea weights them by direction · distance⁻³ · level (1 / (1 + |ΔT|)) and adds the
   image gradient term; NS by distance and the alignment with the isophotes. float32 like OpenCV (Math.fround), so a value may still differ by 1.
   Returns { out, order (filled pixels in fill order), T (distance of each filled pixel) } */
IP.inpaint = (im, mask, radius = 3, method = 'telea') => {
  const KNOWN = 0, BAND = 1, INSIDE = 2, CHANGE = 3, rows = im.h, cols = im.w, er = rows + 2, ec = cols + 2, R = Math.min(100, Math.max(1, IP.rint(radius)));
  const out = IP.img(cols, rows, Uint8ClampedArray.from(im.d)), O = out.d, f = new Uint8Array(er * ec), t = new Float32Array(er * ec).fill(1e6), fr = Math.fround;
  let any = false; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (mask.d[y * cols + x]) { f[(y + 1) * ec + x + 1] = INSIDE; any = true; }
  const order = [], Tm = new Float32Array(rows * cols); if (!any) return { out, order, T: Tm };
  const heap = () => { const h = []; let seq = 0; const lt = (a, b) => a.t < b.t || (a.t === b.t && a.s < b.s);
    return { get size() { return h.length; },
      push(tv, p) { const e = { t: tv, s: seq++, p }; let i = h.length; h.push(e); while (i > 0) { const q = (i - 1) >> 1; if (!lt(e, h[q])) break; h[i] = h[q]; i = q; } h[i] = e; },
      pop() { const top = h[0], last = h.pop(), L = h.length; if (L) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= L) break; if (c + 1 < L && lt(h[c + 1], h[c])) c++; if (!lt(h[c], last)) break; h[i] = h[c]; i = c; } h[i] = last; } return top.p; } }; };
  /* the band: pixels 4-adjacent to the mask, not in it, not on the padded border; T = 0, in raster order */
  const band = new Uint8Array(er * ec), Hp = heap();
  for (let y = 1; y < er - 1; y++) for (let x = 1; x < ec - 1; x++) { const p = y * ec + x; if (f[p] === INSIDE) continue; if (f[p - ec] === INSIDE || f[p + ec] === INSIDE || f[p - 1] === INSIDE || f[p + 1] === INSIDE) band[p] = 1; }
  for (let p = 0; p < er * ec; p++) if (band[p]) { Hp.push(0, p); t[p] = 0; }
  const sol = (a1, k1, a2, k2) => { if (k1 && k2) { const m = Math.min(a1, a2), d = a1 - a2; return Math.abs(d) >= 1 ? 1 + m : (a1 + a2 + Math.sqrt(2 - d * d)) * 0.5; } if (k1) return 1 + a1; if (k2) return 1 + a2; return 1 + Math.min(a1, a2); };
  const solve4 = (p, F) => { const u = p - ec, d = p + ec, l = p - 1, r = p + 1, K = q => F[q] !== INSIDE;
    return fr(Math.min(sol(t[u], K(u), t[l], K(l)), sol(t[d], K(d), t[l], K(l)), sol(t[u], K(u), t[r], K(r)), sol(t[d], K(d), t[r], K(r)))); };
  const nbr = p => [p - ec, p - 1, p + ec, p + 1];
  if (method === 'telea') {
    /* first pass: the distance outside the mask, within R (Chebyshev) of it, made negative */
    const A = new Uint8Array(er * ec), B2 = new Uint8Array(er * ec), ring = new Uint8Array(er * ec);
    for (let y = 0; y < er; y++) for (let x = 0; x < ec; x++) { let m = 0; for (let i = Math.max(0, x - R); i <= Math.min(ec - 1, x + R) && !m; i++) if (f[y * ec + i] === INSIDE) m = 1; A[y * ec + x] = m; }
    for (let y = 0; y < er; y++) for (let x = 0; x < ec; x++) { let m = 0; for (let j = Math.max(0, y - R); j <= Math.min(er - 1, y + R) && !m; j++) if (A[j * ec + x]) m = 1; B2[y * ec + x] = m; }
    for (let y = 1; y < er - 1; y++) for (let x = 1; x < ec - 1; x++) { const p = y * ec + x; if (B2[p] && f[p] !== INSIDE && !band[p]) ring[p] = INSIDE; }
    const Oq = heap(); for (let p = 0; p < er * ec; p++) if (band[p]) Oq.push(0, p);
    while (Oq.size) { const p = Oq.pop(); ring[p] = CHANGE;
      for (const q of nbr(p)) { const i = (q / ec) | 0, j = q % ec; if (i <= 0 || j <= 0 || i > er || j > ec) continue;
        if (ring[q] === INSIDE) { t[q] = solve4(q, ring); ring[q] = BAND; Oq.push(t[q], q); } } }
    for (let p = 0; p < er * ec; p++) if (ring[p] === CHANGE) t[p] = -t[p];
  }
  const thr = fr(0.01), small = fr(1e-6), hw = [], dst = new Float32Array((2 * R + 1) * (2 * R + 1)), D = 2 * R + 1;
  for (let dk = -R; dk <= R; dk++) { let h = 0; while ((h + 1) * (h + 1) + dk * dk <= R * R) h++; hw.push(h);
    for (let dl = -R; dl <= R; dl++) { const L = dk * dk + dl * dl; dst[(dk + R) * D + dl + R] = method === 'telea' ? (L ? fr(1 / fr(L * fr(Math.sqrt(L)))) : 0) : fr(1 / (L * L + 1)); } }
  const Ov = (r, c) => O[r * cols + c];
  while (Hp.size) { const p0 = Hp.pop(); f[p0] = KNOWN;
    for (const q of nbr(p0)) { const i = (q / ec) | 0, j = q % ec; if (i <= 0 || j <= 0 || i > er - 1 || j > ec - 1 || f[q] !== INSIDE) continue;
      const T = solve4(q, f); t[q] = T; let v;
      const kb = Math.max(i - R, 1), ke = Math.min(i + R, er - 2);
      if (method === 'telea') {
        let gx = 0, gy = 0;
        if (f[q + 1] !== INSIDE) gx = f[q - 1] !== INSIDE ? fr(fr(t[q + 1] - t[q - 1]) * 0.5) : fr(t[q + 1] - t[q]); else if (f[q - 1] !== INSIDE) gx = fr(t[q] - t[q - 1]);
        if (f[q + ec] !== INSIDE) gy = f[q - ec] !== INSIDE ? fr(fr(t[q + ec] - t[q - ec]) * 0.5) : fr(t[q + ec] - t[q]); else if (f[q - ec] !== INSIDE) gy = fr(t[q] - t[q - ec]);
        let Ia = 0, Jx = 0, Jy = 0, s = fr(1e-20);
        for (let k = kb; k <= ke; k++) { const km = k - 1 + (k === 1 ? 1 : 0), kp = k - 1 - (k === er - 2 ? 1 : 0), h = hw[k - i + R], lb = Math.max(j - h, 1), le = Math.min(j + h, ec - 2); if (lb > le) continue;
          const ry = i - k, ryg = fr(ry * gy);
          for (let l = lb; l <= le; l++) { const p2 = k * ec + l; if (f[p2] === INSIDE) continue;
            const lev = fr(1 / (1 + Math.abs(t[p2] - T))); let dir = fr(fr((j - l) * gx) + ryg); if (Math.abs(dir) <= thr) dir = small;
            const w = fr(Math.abs(fr(fr(dst[(k - i + R) * D + l - j + R] * lev) * dir)));
            const lm = l - 1 + (l === 1 ? 1 : 0), lp = l - 1 - (l === ec - 2 ? 1 : 0); let ix = 0, iy = 0;
            if (f[p2 + 1] !== INSIDE) ix = f[p2 - 1] !== INSIDE ? 2 * (Ov(km, lp + 1) - Ov(km, lm - 1)) : Ov(km, lp + 1) - Ov(km, lm); else if (f[p2 - 1] !== INSIDE) ix = Ov(km, lp) - Ov(km, lm - 1);
            if (f[p2 + ec] !== INSIDE) iy = f[p2 - ec] !== INSIDE ? 2 * (Ov(kp + 1, lm) - Ov(km - 1, lm)) : Ov(kp + 1, lm) - Ov(km, lm); else if (f[p2 - ec] !== INSIDE) iy = Ov(kp, lm) - Ov(km - 1, lm);
            Ia = fr(Ia + fr(w * Ov(k - 1, l - 1))); Jx = fr(Jx - fr(w * fr(ix * (j - l)))); Jy = fr(Jy - fr(w * fr(iy * ry))); s = fr(s + w); } }
        const sat = fr(fr(Ia / s) + fr(fr(Jx + Jy) / fr(fr(Math.sqrt(fr(fr(Jx * Jx) + fr(Jy * Jy)))) + fr(1e-20))));
        v = IP.rint(sat + 0.5);
      } else {
        let Ia = 0, s = fr(1e-20);
        for (let k = kb; k <= ke; k++) { const km = k - 1 + (k === 1 ? 1 : 0), kp = k - 1 - (k === er - 2 ? 1 : 0), h = hw[k - i + R], lb = Math.max(j - h, 1), le = Math.min(j + h, ec - 2); if (lb > le) continue;
          const ry = i - k;
          for (let l = lb; l <= le; l++) { const p2 = k * ec + l; if (f[p2] === INSIDE) continue;
            const lm = l - 1 + (l === 1 ? 1 : 0), lp = l - 1 - (l === ec - 2 ? 1 : 0); let gx = 0, gy = 0;
            if (f[p2 + ec] !== INSIDE) gx = f[p2 - ec] !== INSIDE ? Math.abs(Ov(kp + 1, lm) - Ov(kp, lm)) + Math.abs(Ov(kp, lm) - Ov(km - 1, lm)) : 2 * Math.abs(Ov(kp + 1, lm) - Ov(kp, lm)); else if (f[p2 - ec] !== INSIDE) gx = 2 * Math.abs(Ov(kp, lm) - Ov(km - 1, lm));
            if (f[p2 + 1] !== INSIDE) gy = f[p2 - 1] !== INSIDE ? Math.abs(Ov(km, lp + 1) - Ov(km, lm)) + Math.abs(Ov(km, lm) - Ov(km, lm - 1)) : 2 * Math.abs(Ov(km, lp + 1) - Ov(km, lm)); else if (f[p2 - 1] !== INSIDE) gy = 2 * Math.abs(Ov(km, lm) - Ov(km, lm - 1));
            gx = -gx; const rx = j - l; let dir = fr(fr(rx * gx) + fr(ry * gy));
            if (Math.abs(dir) <= thr) dir = small; else dir = fr(Math.abs(dir) / fr(Math.sqrt(fr(fr(rx * rx + ry * ry) * fr(gx * gx + gy * gy)))));
            const w = fr(dst[(k - i + R) * D + l - j + R] * dir); Ia = fr(Ia + fr(w * Ov(k - 1, l - 1))); s = fr(s + w); } }
        v = IP.rint(Ia / s);
      }
      const o = (i - 1) * cols + j - 1; O[o] = Math.max(0, Math.min(255, v)); order.push(o); Tm[o] = T; f[q] = BAND; Hp.push(T, q); } }
  return { out, order, T: Tm }; };

/* ---------- chapter 11: segmentation — Hough, region growing, distance transform, watershed, k-means, superpixels ----------
   Ports follow OpenCV 4.x's code (hough.cpp, floodfill, distransform.cpp, segmentation.cpp), read through a web-fetch helper on 3 Dec 2026;
   none was run against a real cv2. Pictures are { w, h, d }; points are (x = column, y = row) as in OpenCV. */
/* cv.HoughLines(edges, rho, theta, threshold, min_theta = 0, max_theta = π): the standard transform. Returns { lines: [{ rho, theta, votes }],
   acc (Int32Array, (numangle + 2) × (numrho + 2), padded), numangle, numrho } — lines sorted by votes (ties: smaller angle, then smaller rho) */
IP.houghLines = (E, rho = 1, theta = Math.PI / 180, threshold = 100, minT = 0, maxT = Math.PI, linesMax = 1e9) => {
  const fr = Math.fround, W = E.w, H = E.h; rho = fr(rho); theta = fr(theta);
  let numangle = Math.floor((maxT - minT) / theta) + 1; if (numangle > 1 && Math.abs(Math.PI - (numangle - 1) * theta) < theta / 2) numangle--;
  const numrho = IP.rint((2 * (W + H) + 1) / rho), irho = fr(1 / rho), tabSin = new Float32Array(numangle), tabCos = new Float32Array(numangle);
  let ang = fr(minT); for (let n = 0; n < numangle; n++) { tabSin[n] = fr(Math.sin(ang) * irho); tabCos[n] = fr(Math.cos(ang) * irho); ang = fr(ang + theta); }
  const st = numrho + 2, acc = new Int32Array((numangle + 2) * st), half = (numrho - 1) >> 1;
  for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) if (E.d[i * W + j]) for (let n = 0; n < numangle; n++) { const r = IP.rint(fr(fr(j * tabCos[n]) + fr(i * tabSin[n]))) + half; acc[(n + 1) * st + r + 1]++; }
  const peaks = [];
  for (let n = 0; n < numangle; n++) for (let r = 0; r < numrho; r++) { const b = (n + 1) * st + r + 1, v = acc[b];
    if (v > threshold && v > acc[b - 1] && v >= acc[b + 1] && v > acc[b - st] && v >= acc[b + st]) peaks.push(b); }
  peaks.sort((a, b) => acc[b] - acc[a] || a - b);
  const lines = peaks.slice(0, linesMax).map(idx => { const n = Math.floor(idx / st) - 1, r = idx - (n + 1) * st - 1; return { rho: fr((r - (numrho - 1) * 0.5) * rho), theta: fr(fr(minT) + n * theta), votes: acc[idx], n, r }; });
  return { lines, acc, numangle, numrho, st }; };
/* cv::RNG: state 64-bit, next() = (unsigned)state·4164903690 + (state >> 32), uniform(a, b) = a + next() % (b − a) */
IP.cvRNG = (seed = 0xFFFFFFFFFFFFFFFFn) => { let s = BigInt.asUintN(64, BigInt(seed)) || 0xffffffffn; const M = 4164903690n, LO = 0xffffffffn;
  const next = () => { s = BigInt.asUintN(64, (s & LO) * M + (s >> 32n)); return Number(s & LO); };
  return { next, uniform: (a, b) => a === b ? a : (next() % (b - a)) + a }; };
/* cv.HoughLinesP(edges, rho, theta, threshold, minLineLength, maxLineGap): OpenCV's randomized algorithm with its own RNG seed, so the same
   segments in the same order as cv2 (if the edge picture is the same). Returns [[x1, y1, x2, y2], …] */
IP.houghLinesP = (E, rho = 1, theta = Math.PI / 180, threshold = 50, lineLength = 0, lineGap = 0, linesMax = 1e9) => {
  const fr = Math.fround, W = E.w, H = E.h, rng = IP.cvRNG(); rho = fr(rho); theta = fr(theta);
  let numangle = Math.floor(Math.PI / theta) + 1; if (numangle > 1 && Math.abs(Math.PI - (numangle - 1) * theta) < theta / 2) numangle--;
  const numrho = IP.rint((2 * (W + H) + 1) / rho), irho = fr(1 / rho), ttab = new Float32Array(2 * numangle), half = (numrho - 1) >> 1;
  for (let n = 0; n < numangle; n++) { ttab[2 * n] = fr(Math.cos(n * theta) * irho); ttab[2 * n + 1] = fr(Math.sin(n * theta) * irho); }
  const acc = new Int32Array(numangle * numrho), mask = new Uint8Array(W * H), nz = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (E.d[y * W + x]) { mask[y * W + x] = 1; nz.push([x, y]); }
  const rOf = (j, i, n) => IP.rint(fr(fr(j * ttab[2 * n]) + fr(i * ttab[2 * n + 1]))) + half, out = [], SH = 16;
  for (let count = nz.length; count > 0; count--) {
    const idx = rng.uniform(0, count), [j, i] = nz[idx]; nz[idx] = nz[count - 1];
    if (!mask[i * W + j]) continue;
    let maxv = threshold - 1, maxn = 0;
    for (let n = 0; n < numangle; n++) { const v = ++acc[n * numrho + rOf(j, i, n)]; if (maxv < v) { maxv = v; maxn = n; } }
    if (maxv < threshold) continue;
    const a = -ttab[2 * maxn + 1], b = ttab[2 * maxn]; let x0 = j, y0 = i, dx0, dy0, xflag;
    if (Math.abs(a) > Math.abs(b)) { xflag = 1; dx0 = a > 0 ? 1 : -1; dy0 = IP.rint(b * (1 << SH) / Math.abs(a)); y0 = (y0 << SH) + (1 << (SH - 1)); }
    else { xflag = 0; dy0 = b > 0 ? 1 : -1; dx0 = IP.rint(a * (1 << SH) / Math.abs(b)); x0 = (x0 << SH) + (1 << (SH - 1)); }
    const end = [[j, i], [j, i]];
    for (let k = 0; k < 2; k++) { let gap = 0, x = x0, y = y0; const dx = k ? -dx0 : dx0, dy = k ? -dy0 : dy0;
      for (;; x += dx, y += dy) { const j1 = xflag ? x : Math.floor(x / 65536), i1 = xflag ? Math.floor(y / 65536) : y;
        if (j1 < 0 || j1 >= W || i1 < 0 || i1 >= H) break;
        if (mask[i1 * W + j1]) { gap = 0; end[k] = [j1, i1]; } else if (++gap > lineGap) break; } }
    const good = Math.abs(end[1][0] - end[0][0]) >= lineLength || Math.abs(end[1][1] - end[0][1]) >= lineLength;
    for (let k = 0; k < 2; k++) { let x = x0, y = y0; const dx = k ? -dx0 : dx0, dy = k ? -dy0 : dy0;
      for (;; x += dx, y += dy) { const j1 = xflag ? x : Math.floor(x / 65536), i1 = xflag ? Math.floor(y / 65536) : y, p = i1 * W + j1;
        if (mask[p]) { if (good) for (let n = 0; n < numangle; n++) acc[n * numrho + rOf(j1, i1, n)]--; mask[p] = 0; }
        if (i1 === end[k][1] && j1 === end[k][0]) break; } }
    if (good) { out.push([end[0][0], end[0][1], end[1][0], end[1][1]]); if (out.length >= linesMax) break; } }
  return out; };
/* cv.HoughCircles(img, cv.HOUGH_GRADIENT, dp, minDist, param1, param2, minRadius, maxRadius), following OpenCV's HoughCirclesGradient:
   Canny (param1, param1/2) on the 3 × 3 Sobel gradient, votes along ± the gradient from minRadius to maxRadius in an accumulator dp times coarser,
   centres = local maxima above param2, radius = the best-supported histogram window of edge distances, overlaps closer than minDist removed.
   Returns { circles: [[x, y, r, votes]], acc, aw, ah, edges } */
IP.houghCircles = (img, dp = 1, minDist = 20, param1 = 100, param2 = 30, minRadius = 0, maxRadius = 0) => {
  const W = img.w, H = img.h; dp = Math.max(dp, 1); const idp = 1 / dp, ONE = 1024, SH = 10; minRadius = Math.max(0, minRadius); if (maxRadius <= 0) maxRadius = Math.max(W, H); if (maxRadius <= minRadius) maxRadius = minRadius + 2;
  const thr = IP.rint(param1), accT = IP.rint(param2), cn = IP.Canny(img, Math.max(1, Math.floor(thr / 2)), thr), edges = cn.edges;
  const aw = Math.ceil(W * idp), ah = Math.ceil(H * idp), ast = aw + 2, acc = new Int32Array((ah + 2) * ast), nz = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!edges.d[i]) continue; const vx = cn.dx.f[i], vy = cn.dy.f[i]; if (!vx && !vy) continue;
    const mag = Math.sqrt(vx * vx + vy * vy); if (mag < 1) continue; nz.push([x, y]);
    let sx = IP.rint(vx * idp * ONE / mag), sy = IP.rint(vy * idp * ONE / mag); const x0 = IP.rint(x * idp * ONE), y0 = IP.rint(y * idp * ONE);
    for (let k1 = 0; k1 < 2; k1++) { let x1 = x0 + minRadius * sx, y1 = y0 + minRadius * sy;
      for (let r = minRadius; r <= maxRadius; x1 += sx, y1 += sy, r++) { const x2 = x1 >> SH, y2 = y1 >> SH; if (x2 < 0 || x2 >= aw || y2 < 0 || y2 >= ah) break; acc[y2 * ast + x2]++; }
      sx = -sx; sy = -sy; } }
  if (!nz.length) return { circles: [], acc, aw, ah, edges };
  const centres = []; for (let y = 1; y < ah + 1; y++) for (let x = 1; x < aw + 1; x++) { const b = y * ast + x, v = acc[b];
    if (v > accT && v > acc[b - 1] && v >= acc[b + 1] && v > acc[b - ast] && v >= acc[b + ast]) centres.push(b); }
  centres.sort((a, b) => acc[b] - acc[a] || a - b);
  const nBins = IP.rint((maxRadius - minRadius) / dp * 10), cands = [], minR2 = minRadius * minRadius, maxR2 = maxRadius * maxRadius;
  for (const b of centres) { const y = Math.floor(b / ast), x = b - y * ast, cx = (x + 0.5) * dp, cy = (y + 0.5) * dp, bins = new Int32Array(Math.max(1, nBins));
    for (const [px, py] of nz) { const r2 = (px - cx) * (px - cx) + (py - cy) * (py - cy); if (r2 < minR2 || r2 > maxR2) continue; const bin = Math.max(0, Math.min(nBins - 1, IP.rint((Math.sqrt(r2) - minRadius) / dp * 10))); bins[bin]++; }
    let rBest = 0, maxCount = 0;
    for (let j = nBins - 1; j > 0; j--) if (bins[j]) { const up = j; let cur = 0; for (; j > up - 10 && j >= 0; j--) cur += bins[j]; const rCur = (up + j) / 2 / 10 * dp + minRadius;
      if (cur > accT && ((cur * rBest >= maxCount * rCur) || (rBest < 1.1920929e-7 && cur >= maxCount))) { rBest = rCur; maxCount = cur; } }
    if (maxCount > accT) cands.push([cx, cy, rBest, maxCount]); }
  cands.sort((a, b) => b[3] - a[3] || b[2] - a[2] || a[0] - b[0] || a[1] - b[1]);
  const kept = []; for (const c of cands) if (kept.every(k => (k[0] - c[0]) ** 2 + (k[1] - c[1]) ** 2 >= minDist * minDist)) kept.push(c);
  return { circles: kept, acc, aw, ah, edges }; };
/* cv.floodFill(img, mask, seed, newVal, loDiff, upDiff, flags) on a gray picture as region growing: a pixel joins when its value is within
   [ref − lo, ref + up], ref = the seed's value (fixed = cv.FLOODFILL_FIXED_RANGE) or the neighbour it is reached from (floating, the default);
   conn 4 or 8. Returns { mask (Uint8 0/255 picture), area } */
IP.floodRange = (im, seed, lo = 0, up = 0, fixed = false, conn = 4) => { const W = im.w, H = im.h, s0 = seed[1] * W + seed[0], v0 = im.d[s0], m = IP.img(W, H), st = [s0]; m.d[s0] = 255; let area = 0;
  const nb = conn === 8 ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (st.length) { const p = st.pop(), x = p % W, y = (p - x) / W, ref = fixed ? v0 : im.d[p]; area++;
    for (const [dx, dy] of nb) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (m.d[q]) continue; const v = im.d[q];
      if (v >= ref - lo && v <= ref + up) { m.d[q] = 255; st.push(q); } } }
  return { mask: m, area }; };
/* cv.distanceTransform(bw, type, maskSize) on a 0/nonzero picture: the distance of every nonzero pixel to the nearest zero pixel (pixels outside the
   picture do not count as zero). type 'L2' | 'L1' | 'C'; maskSize 3 or 5 = OpenCV's chamfer in 16-bit fixed point (L2: a = 0.955, b = 1.3693 for 3;
   a = 1, b = 1.4, c = 2.1969 for 5); 0 = exact Euclidean (DIST_MASK_PRECISE). L1 and C always use 3. Returns a float picture { w, h, f } */
IP.distanceTransform = (bw, type = 'L2', maskSize = 3) => { const W = bw.w, H = bw.h, out = IP.fimg(W, H);
  if (type !== 'L2') maskSize = 3;
  if (maskSize === 0) { /* exact: squared distances by Felzenszwalb's lower envelope, columns then rows */
    const INF = 1e20, g = new Float64Array(W * H), f1 = (f, n) => { const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1); let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let q = 1; q < n; q++) { let s; for (;;) { s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); if (s <= z[k] && k > 0) k--; else break; } if (s <= z[k]) { v[0] = q; z[0] = -INF; z[1] = INF; k = 0; } else { k++; v[k] = q; z[k] = s; z[k + 1] = INF; } }
      k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; } return d; };
    const col = new Float64Array(H); for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) col[y] = bw.d[y * W + x] ? INF : 0; const d = f1(col, H); for (let y = 0; y < H; y++) g[y * W + x] = d[y]; }
    const row = new Float64Array(W); for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) row[x] = g[y * W + x]; const d = f1(row, W); for (let x = 0; x < W; x++) out.f[y * W + x] = Math.fround(Math.sqrt(d[x])); }
    return out; }
  const M = type === 'C' ? [1, 1] : type === 'L1' ? [1, 2] : maskSize === 3 ? [0.955, 1.3693] : [1, 1.4, 2.1969], FX = v => IP.rint(Math.fround(v) * 65536);
  const HV = FX(M[0]), DG = FX(M[1]), LG = maskSize === 5 ? FX(M[2]) : 0, B = maskSize === 5 ? 2 : 1, DMAX = 4294967295 - (maskSize === 5 ? LG : DG), SW = W + 2 * B, T = new Float64Array((H + 2 * B) * SW).fill(DMAX);
  const at = (y, x) => (y + B) * SW + x + B, scale = Math.fround(1 / 65536);
  const fw = maskSize === 5 ? [[-2, -1, LG], [-2, 1, LG], [-1, -2, LG], [-1, -1, DG], [-1, 0, HV], [-1, 1, DG], [-1, 2, LG], [0, -1, HV]] : [[-1, -1, DG], [-1, 0, HV], [-1, 1, DG], [0, -1, HV]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = at(y, x); if (!bw.d[y * W + x]) { T[p] = 0; continue; } let m = DMAX; for (const [dy, dx, c] of fw) { const t = T[at(y + dy, x + dx)] + c; if (t < m) m = t; } T[p] = Math.min(m, DMAX); }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const p = at(y, x); let t0 = T[p];
    if (t0 > HV) { for (const [dy, dx, c] of fw) { const t = T[at(y - dy, x - dx)] + c; if (t < t0) t0 = t; } T[p] = t0; }
    out.f[y * W + x] = Math.fround(Math.fround(t0) * scale); }
  return out; };
/* cv.watershed(img, markers): Meyer's flooding as OpenCV does it. img gray { w, h, d } or colour { c: 3 } (difference = the largest channel difference);
   markers Int32Array (> 0 labels, 0 unknown). The picture's border becomes −1; the result: basin labels, −1 on the watershed lines.
   Returns { markers (Int32Array), order (pixel indices in the order they were labelled) } */
IP.watershed = (img, markers) => { const W = img.w, H = img.h, m = Int32Array.from(markers), C = img.c === 3 ? 3 : 1, d = img.d, IQ = -2, WS = -1, order = [];
  const diff = (a, b) => { if (C === 1) return Math.abs(d[a] - d[b]); let t = 0; for (let c = 0; c < 3; c++) t = Math.max(t, Math.abs(d[3 * a + c] - d[3 * b + c])); return t; };
  const Q = Array.from({ length: 256 }, () => []), head = new Int32Array(256);
  for (let x = 0; x < W; x++) { m[x] = WS; m[(H - 1) * W + x] = WS; } for (let y = 0; y < H; y++) { m[y * W] = WS; m[y * W + W - 1] = WS; }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const p = y * W + x; if (m[p] < 0) m[p] = 0;
    if (m[p] === 0 && (m[p - 1] > 0 || m[p + 1] > 0 || m[p - W] > 0 || m[p + W] > 0)) { let idx = 256;
      for (const q of [p - 1, p + 1, p - W, p + W]) if (m[q] > 0) idx = Math.min(idx, diff(p, q)); Q[idx].push(p); m[p] = IQ; } }
  let act = 0; while (act < 256 && head[act] >= Q[act].length) act++; if (act === 256) return { markers: m, order };
  for (;;) { if (head[act] >= Q[act].length) { let i = act + 1; while (i < 256 && head[i] >= Q[i].length) i++; if (i === 256) break; act = i; }
    const p = Q[act][head[act]++]; let lab = 0;
    for (const q of [p - 1, p + 1, p - W, p + W]) { const t = m[q]; if (t > 0) { if (lab === 0) lab = t; else if (t !== lab) lab = WS; } }
    m[p] = lab; order.push(p); if (lab === WS) continue;
    for (const q of [p - 1, p + 1, p - W, p + W]) if (m[q] === 0) { const t = diff(p, q); Q[t].push(q); act = Math.min(act, t); m[q] = IQ; } }
  return { markers: m, order }; };
/* cv.connectedComponents for markers: labels 1…n of the nonzero pixels (8-connected), background 0, as an Int32Array */
IP.ccLabels = (bw, conn = 8) => { const L = IP.label(bw, conn); return { n: L.n, labels: L.labels }; };
/* k-means on rows of features (Float64Array N × dim): k-means++ start with a seeded RNG (cv.kmeans uses its own random start, so its labels may be
   numbered differently and its centres may differ slightly), attempts, stop after maxIter or when no centre moves more than eps.
   Returns { labels (Int32Array), centers (array of arrays), compactness (Σ squared distances) } */
IP.kmeans = (X, dim, K, o = {}) => { const N = X.length / dim, rnd = IP.rng(o.seed || 1), attempts = o.attempts || 1, maxIter = o.maxIter || 100, eps = o.eps === undefined ? 0.2 : o.eps; let best = null;
  const d2 = (i, c) => { let s = 0; for (let k = 0; k < dim; k++) { const t = X[i * dim + k] - c[k]; s += t * t; } return s; };
  for (let at = 0; at < attempts; at++) { const C = [], first = Math.floor(rnd() * N); C.push(Array.from(X.subarray(first * dim, first * dim + dim)));
    const D = new Float64Array(N); for (let i = 0; i < N; i++) D[i] = d2(i, C[0]);
    while (C.length < K) { let sum = 0; for (let i = 0; i < N; i++) sum += D[i]; let r = rnd() * sum, pick = N - 1; for (let i = 0; i < N; i++) { r -= D[i]; if (r <= 0) { pick = i; break; } }
      const c = Array.from(X.subarray(pick * dim, pick * dim + dim)); C.push(c); for (let i = 0; i < N; i++) D[i] = Math.min(D[i], d2(i, c)); }
    const lab = new Int32Array(N); let comp = 0;
    for (let it = 0; it < maxIter; it++) { comp = 0; for (let i = 0; i < N; i++) { let bk = 0, bd = Infinity; for (let k = 0; k < K; k++) { const t = d2(i, C[k]); if (t < bd) { bd = t; bk = k; } } lab[i] = bk; comp += bd; }
      const S = Array.from({ length: K }, () => new Float64Array(dim)), n = new Int32Array(K); for (let i = 0; i < N; i++) { n[lab[i]]++; for (let k = 0; k < dim; k++) S[lab[i]][k] += X[i * dim + k]; }
      let move = 0; for (let k = 0; k < K; k++) { if (!n[k]) continue; const c = Array.from(S[k], v => v / n[k]); let s = 0; for (let j = 0; j < dim; j++) s += (c[j] - C[k][j]) ** 2; move = Math.max(move, Math.sqrt(s)); C[k] = c; }
      if (move <= eps) { comp = 0; for (let i = 0; i < N; i++) comp += d2(i, C[lab[i]]); break; } }
    if (!best || comp < best.compactness) best = { labels: Int32Array.from(lab), centers: C.map(c => c.slice()), compactness: comp }; }
  return best; };
/* sRGB (0…255) to CIE L*a*b* (D65), floats: L 0…100 */
IP.lab1 = (r, g, b) => { const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, R = lin(r), G = lin(g), B = lin(b);
  const X = (0.412453 * R + 0.357580 * G + 0.180423 * B) / 0.950456, Y = 0.212671 * R + 0.715160 * G + 0.072169 * B, Z = (0.019334 * R + 0.119193 * G + 0.950227 * B) / 1.088754;
  const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))]; };
/* SLIC superpixels (Achanta et al. 2012) on a colour picture: grid step S, compactness m, distance √(d_lab² + (d_xy / S)²·m²), search 2S × 2S,
   iterations; then small fragments merged into a neighbour (connectivity). The course's own version, like cv.ximgproc.createSuperpixelSLIC in idea.
   Returns { labels (Int32Array), n, centres [[L, a, b, x, y]] } */
IP.slic = (rgb, S = 20, m = 10, iters = 10) => { const W = rgb.w, H = rgb.h, N = W * H, L = new Float64Array(N * 3);
  for (let i = 0; i < N; i++) { const t = IP.lab1(rgb.d[3 * i], rgb.d[3 * i + 1], rgb.d[3 * i + 2]); L[3 * i] = t[0]; L[3 * i + 1] = t[1]; L[3 * i + 2] = t[2]; }
  const grad = (x, y) => { if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return Infinity; let s = 0; for (let c = 0; c < 3; c++) { const a = L[3 * (y * W + x + 1) + c] - L[3 * (y * W + x - 1) + c], b = L[3 * ((y + 1) * W + x) + c] - L[3 * ((y - 1) * W + x) + c]; s += a * a + b * b; } return s; };
  const C = []; for (let y = S >> 1; y < H; y += S) for (let x = S >> 1; x < W; x += S) { let bx = x, by = y, bg = grad(x, y); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const g = grad(x + i, y + j); if (g < bg) { bg = g; bx = x + i; by = y + j; } }
    const p = by * W + bx; C.push([L[3 * p], L[3 * p + 1], L[3 * p + 2], bx, by]); }
  const lab = new Int32Array(N).fill(-1), dist = new Float64Array(N), k2 = (m / S) * (m / S);
  for (let it = 0; it < iters; it++) { dist.fill(Infinity);
    C.forEach((c, k) => { for (let y = Math.max(0, Math.round(c[4]) - S); y < Math.min(H, Math.round(c[4]) + S); y++) for (let x = Math.max(0, Math.round(c[3]) - S); x < Math.min(W, Math.round(c[3]) + S); x++) { const p = y * W + x;
      const dl = L[3 * p] - c[0], da = L[3 * p + 1] - c[1], db = L[3 * p + 2] - c[2], dx = x - c[3], dy = y - c[4], D = dl * dl + da * da + db * db + (dx * dx + dy * dy) * k2; if (D < dist[p]) { dist[p] = D; lab[p] = k; } } });
    const S5 = C.map(() => [0, 0, 0, 0, 0, 0]); for (let p = 0; p < N; p++) { const k = lab[p]; if (k < 0) continue; const s = S5[k]; s[0] += L[3 * p]; s[1] += L[3 * p + 1]; s[2] += L[3 * p + 2]; s[3] += p % W; s[4] += (p / W) | 0; s[5]++; }
    S5.forEach((s, k) => { if (s[5]) C[k] = [s[0] / s[5], s[1] / s[5], s[2] / s[5], s[3] / s[5], s[4] / s[5]]; }); }
  /* connectivity: relabel 4-connected pieces; pieces smaller than S²/4 join the label of their neighbour */
  const out = new Int32Array(N).fill(-1), minSz = (S * S) >> 2; let n = 0;
  for (let p0 = 0; p0 < N; p0++) { if (out[p0] >= 0) continue; const st = [p0], piece = [p0]; out[p0] = n; let adj = -1;
    while (st.length) { const p = st.pop(), x = p % W, y = (p - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx;
        if (out[q] >= 0 && out[q] !== n) adj = out[q]; if (out[q] < 0 && lab[q] === lab[p0]) { out[q] = n; st.push(q); piece.push(q); } } }
    if (piece.length < minSz && adj >= 0) for (const p of piece) out[p] = adj; else n++; }
  return { labels: out, n, centres: C }; };

/* ---------- binary/gray morphology with a k × k square (cv.erode / cv.dilate with the default border: outside counts as "no effect") ---------- */
IP.erode = (im, k = 3) => { const r = (k - 1) / 2, o = IP.img(im.w, im.h); for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { let m = 255;
    for (let j = -r; j <= r; j++) { const yy = y + j; if (yy < 0 || yy >= im.h) continue; for (let i = -r; i <= r; i++) { const xx = x + i; if (xx < 0 || xx >= im.w) continue; const v = im.d[yy * im.w + xx]; if (v < m) m = v; } }
    o.d[y * im.w + x] = m; } return o; };
IP.dilate = (im, k = 3) => { const r = (k - 1) / 2, o = IP.img(im.w, im.h); for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { let m = 0;
    for (let j = -r; j <= r; j++) { const yy = y + j; if (yy < 0 || yy >= im.h) continue; for (let i = -r; i <= r; i++) { const xx = x + i; if (xx < 0 || xx >= im.w) continue; const v = im.d[yy * im.w + xx]; if (v > m) m = v; } }
    o.d[y * im.w + x] = m; } return o; };
IP.open = (im, k = 3) => IP.dilate(IP.erode(im, k), k);
IP.close = (im, k = 3) => IP.erode(IP.dilate(im, k), k);
/* ---------- chapter 10: morphology with any structuring element, as OpenCV does it ----------
   A kernel K is an array of rows of 0/1 (hit-or-miss: 1 foreground, −1 background, 0 don't care). The anchor defaults to the centre
   (⌊w/2⌋, ⌊h/2⌋) like Point(−1, −1). cv.erode: dst(y, x) = min of src(y + j − ay, x + i − ax) over the kernel's nonzero (j, i); cv.dilate: the max
   over the same places. OpenCV does NOT reflect the kernel for dilation (Gonzalez's A ⊕ B uses the reflected B̂): the same for symmetric kernels.
   Default border (morphologyDefaultBorderValue): pixels outside the picture have no effect; border 'constant' with a value uses that value. */
IP.getSE = (shape = 'rect', w = 3, h = w, anchor) => { const ax = anchor ? anchor[0] : w >> 1, ay = anchor ? anchor[1] : h >> 1, r = h >> 1, c = w >> 1, inv = r ? 1 / (r * r) : 0;
  return Array.from({ length: h }, (_, i) => { let j1 = 0, j2 = 0;
    if (shape === 'rect' || (shape === 'cross' && i === ay)) j2 = w;
    else if (shape === 'cross') { j1 = ax; j2 = j1 + 1; }
    else { const dy = i - r; if (Math.abs(dy) <= r) { const dx = IP.rint(c * Math.sqrt((r * r - dy * dy) * inv)); j1 = Math.max(c - dx, 0); j2 = Math.min(c + dx + 1, w); } }
    return Array.from({ length: w }, (_, j) => j >= j1 && j < j2 ? 1 : 0); }); };
/* the kernel as horizontal runs (dy, x0, length): an erosion is the min, over the runs, of a sliding min of that length along the rows */
const runsOf = (K, val = v => v !== 0) => { const R = []; K.forEach((row, j) => { let i = 0; while (i < row.length) { if (!val(row[i])) { i++; continue; } const s = i; while (i < row.length && val(row[i])) i++; R.push([j, s, i - s]); } }); return R; };
/* one erosion (mn = true) or dilation with outside = no effect: H[len] holds, for every start column s = −len+1 … W−1, the min/max of the valid
   pixels of src(y, s … s+len−1) */
const morph1 = (im, K, mn, ax, ay) => { const W = im.w, Hh = im.h, src = im.d, R = runsOf(K), lens = [...new Set(R.map(r => r[2]))], H = {}, nil = mn ? 255 : 0, o = IP.img(W, Hh);
  for (const L of lens) { const stride = W + L - 1, A = new Uint8Array(stride * Hh);
    for (let y = 0; y < Hh; y++) for (let s = -L + 1; s < W; s++) { let m = mn ? 255 : 0; const a = Math.max(0, s), b = Math.min(W - 1, s + L - 1);
      for (let x = a; x <= b; x++) { const v = src[y * W + x]; if (mn ? v < m : v > m) m = v; } A[y * stride + s + L - 1] = m; }
    H[L] = { A, stride }; }
  const d = o.d; d.fill(nil);
  for (const [j, x0, L] of R) { const { A, stride } = H[L], dy = j - ay, dx = x0 - ax;
    for (let y = 0; y < Hh; y++) { const yy = y + dy; if (yy < 0 || yy >= Hh) continue; const base = yy * stride + L - 1;
      for (let x = 0; x < W; x++) { const s = x + dx; if (s <= -L || s >= W) continue; const v = A[base + s], i = y * W + x; if (mn ? v < d[i] : v > d[i]) d[i] = v; } } }
  return o; };
/* cv.erode / cv.dilate (op 'erode' | 'dilate') with a kernel, anchor, iterations, border ('default' or 'constant' with o.value) */
IP.morph = (im, op, K, o = {}) => { const kh = K.length, kw = K[0].length, ax = o.anchor ? o.anchor[0] : kw >> 1, ay = o.anchor ? o.anchor[1] : kh >> 1, n = o.iterations === undefined ? 1 : o.iterations, mn = op === 'erode';
  let cur = im;
  for (let k = 0; k < n; k++) {
    if (o.border === 'constant') { const p = Math.max(kw, kh), P = IP.copyMakeBorder(cur, p, p, p, p, 'constant', o.value || 0), M = morph1(P, K, mn, ax, ay), c = IP.img(cur.w, cur.h);
      for (let y = 0; y < cur.h; y++) for (let x = 0; x < cur.w; x++) c.d[y * cur.w + x] = M.d[(y + p) * P.w + x + p]; cur = c; }
    else cur = morph1(cur, K, mn, ax, ay); }
  return n ? cur : IP.img(im.w, im.h, Uint8ClampedArray.from(im.d)); };
IP.erodeK = (im, K, o) => IP.morph(im, 'erode', K, o);
IP.dilateK = (im, K, o) => IP.morph(im, 'dilate', K, o);
/* saturating picture arithmetic and logic: cv.subtract, cv.bitwise_not / xor, and an equality test */
IP.sub = (a, b) => { const o = IP.img(a.w, a.h); for (let i = 0; i < a.d.length; i++) o.d[i] = Math.max(0, a.d[i] - b.d[i]); return o; };
IP.not = a => { const o = IP.img(a.w, a.h); for (let i = 0; i < a.d.length; i++) o.d[i] = 255 - a.d[i]; return o; };
IP.xor = (a, b) => { const o = IP.img(a.w, a.h); for (let i = 0; i < a.d.length; i++) o.d[i] = a.d[i] ^ b.d[i]; return o; };
IP.minI = (a, b) => { const o = IP.img(a.w, a.h); for (let i = 0; i < a.d.length; i++) o.d[i] = Math.min(a.d[i], b.d[i]); return o; };
IP.same = (a, b) => { for (let i = 0; i < a.d.length; i++) if (a.d[i] !== b.d[i]) return false; return true; };
IP.nz = a => { let n = 0; for (const v of a.d) if (v) n++; return n; };   /* cv.countNonZero */
/* cv.morphologyEx: open = dilate(erode), close = erode(dilate), gradient = dilate − erode, tophat = src − open, blackhat = close − src;
   hitmiss (binary 0/255): erode(src, K == 1) AND erode(not src, K == −1) (a part with no points gives 255 everywhere) */
IP.morphEx = (im, op, K, o = {}) => { const e = x => IP.morph(x, 'erode', K, o), d = x => IP.morph(x, 'dilate', K, o);
  if (op === 'open') return d(e(im)); if (op === 'close') return e(d(im)); if (op === 'gradient') return IP.sub(d(im), e(im));
  if (op === 'tophat') return IP.sub(im, d(e(im))); if (op === 'blackhat') return IP.sub(e(d(im)), im);
  if (op === 'hitmiss') { const K1 = K.map(r => r.map(v => v === 1 ? 1 : 0)), K2 = K.map(r => r.map(v => v === -1 ? 1 : 0)), full = () => { const x = IP.img(im.w, im.h); x.d.fill(255); return x; };
    const e1 = K1.flat().some(v => v) ? IP.morph(im, 'erode', K1, o) : full(), e2 = K2.flat().some(v => v) ? IP.morph(IP.not(im), 'erode', K2, o) : full(); return IP.and(e1, e2); }
  if (op === 'erode') return e(im); if (op === 'dilate') return d(im); throw new Error('morphologyEx: ' + op); };
/* the boundary β(A) = A − (A ⊖ B) (Gonzalez eq. 9-18) */
IP.boundary = (bw, K = IP.getSE('rect', 3)) => IP.sub(bw, IP.morph(bw, 'erode', K));
/* morphological reconstruction by dilation (Gonzalez 9.6): repeat D = min(dilate(D, B), mask) until nothing changes (B: 3 × 3 rect = 8-connected,
   cross = 4-connected). Returns { out, steps } — steps = geodesic dilations that changed something (the Python loop runs one more to see no change) */
IP.reconstruct = (marker, mask, conn = 8, maxSteps = 100000) => { const B = IP.getSE(conn === 4 ? 'cross' : 'rect', 3); let cur = IP.minI(marker, mask), steps = 0;
  for (; steps < maxSteps; steps++) { const nx = IP.minI(IP.morph(cur, 'dilate', B), mask); if (IP.same(nx, cur)) break; cur = nx; } return { out: cur, steps }; };
/* the first n geodesic dilations (for showing the growth step by step) */
IP.geodesic = (marker, mask, n, conn = 8) => { const B = IP.getSE(conn === 4 ? 'cross' : 'rect', 3); let cur = IP.minI(marker, mask); for (let k = 0; k < n; k++) cur = IP.minI(IP.morph(cur, 'dilate', B), mask); return cur; };
/* opening by reconstruction (Gonzalez eq. 9-30): erode n times (or with a kernel), then reconstruct inside the original: whole objects that survived come back */
IP.openRec = (im, K, o = {}, conn = 8) => IP.reconstruct(IP.morph(im, 'erode', K, o), im, conn);
/* cv.floodFill(img, mask, seed, newVal) on a picture with loDiff = upDiff = 0: the 4- (or 8-) connected region of pixels equal to the seed's value
   becomes newVal. Returns { out, area } */
IP.floodFill = (im, seed, nv = 255, conn = 4) => { const W = im.w, H = im.h, o = IP.img(W, H, Uint8ClampedArray.from(im.d)), s0 = seed[1] * W + seed[0], v0 = im.d[s0], seen = new Uint8Array(W * H), st = [s0]; seen[s0] = 1; let area = 0;
  const nb = conn === 8 ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (st.length) { const p = st.pop(), x = p % W, y = (p - x) / W; o.d[p] = nv; area++;
    for (const [dx, dy] of nb) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (!seen[q] && im.d[q] === v0) { seen[q] = 1; st.push(q); } } }
  return { out: o, area }; };
/* hole filling the usual OpenCV way: flood the background from a corner (seed, default (0, 0), must be background), invert: what the flood did not reach
   is a hole; OR it into the picture. The same as reconstruction of the complement from the border with 4-connectivity when the corner's background
   reaches the whole border */
IP.fillHoles = (bw, seed = [0, 0]) => { const ff = IP.floodFill(bw, seed, 255, 4).out; return IP.or(bw, IP.not(ff)); };
/* Gonzalez's automatic hole filling (eq. 9-32): marker = 1 − f on the border, 0 inside; H = complement of the reconstruction of the complement */
IP.fillHolesRec = (bw, conn = 4) => { const W = bw.w, H = bw.h, c = IP.not(bw), m = IP.img(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x === 0 || y === 0 || x === W - 1 || y === H - 1) m.d[y * W + x] = c.d[y * W + x];
  return IP.not(IP.reconstruct(m, c, conn).out); };
/* clearing objects that touch the border (Gonzalez eq. 9-34): marker = f on the border; X = f − reconstruction(marker, f) */
IP.clearBorder = (bw, conn = 8) => { const W = bw.w, H = bw.h, m = IP.img(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x === 0 || y === 0 || x === W - 1 || y === H - 1) m.d[y * W + x] = bw.d[y * W + x];
  return IP.sub(bw, IP.reconstruct(m, bw, conn).out); };
/* the morphological skeleton (Gonzalez eqs. 9-26 to 9-28): S_k = (A ⊖ kB) − (A ⊖ kB) ∘ B, S = ∪ S_k, k = 0 … K (K: the last k before A ⊖ kB is empty).
   Returns { skel, K, parts } (parts[k] = S_k) */
IP.skeleton = (bw, B = IP.getSE('cross', 3)) => { let er = bw, skel = IP.img(bw.w, bw.h); const parts = [];
  for (let k = 0; k < 10000; k++) { if (!IP.nz(er)) break; const op = IP.morphEx(er, 'open', B), S = IP.sub(er, op); parts.push(S); skel = IP.or(skel, S); er = IP.morph(er, 'erode', B); }
  return { skel, K: parts.length - 1, parts }; };

/* ---------- cv.connectedComponentsWithStats(bw, connectivity 8): label 0 = background (pixels equal to 0); objects numbered 1…n−1 in the order
   their first pixel is met scanning row by row. stats[k] = { area, x, y, w, h, cx, cy } (cx, cy: centroid, column and row) ---------- */
IP.label = (bw, conn = 8) => { const { w, h } = bw, L = new Int32Array(w * h), stats = [null], stack = new Int32Array(w * h);
  const nb = conn === 4 ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  let n = 1; let bgA = 0, bgX = 0, bgY = 0;
  for (let i = 0; i < w * h; i++) { if (!bw.d[i]) { bgA++; bgX += i % w; bgY += (i / w) | 0; continue; } if (L[i]) continue;
    let sp = 0, area = 0, sx = 0, sy = 0, x0 = w, y0 = h, x1 = -1, y1 = -1; stack[sp++] = i; L[i] = n;
    while (sp) { const p = stack[--sp], x = p % w, y = (p / w) | 0; area++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const [dx, dy] of nb) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const q = yy * w + xx; if (bw.d[q] && !L[q]) { L[q] = n; stack[sp++] = q; } } }
    stats.push({ area, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, cx: sx / area, cy: sy / area }); n++; }
  stats[0] = { area: bgA, cx: bgA ? bgX / bgA : 0, cy: bgA ? bgY / bgA : 0 }; return { n, labels: L, stats }; };

/* ---------- a 5 × 7 dot font, for text drawn by code into synthetic pictures (no font files, the same in deno and in every browser) ---------- */
const GLYPH = { '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110', '2': '01110100010000100010001000100011111', '3': '11111000100010000010000011000101110',
  '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110', '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000',
  '8': '01110100011000101110100011000101110', '9': '01110100011000101111000010001001100', 'A': '01110100011000111111100011000110001', 'B': '11110100011000111110100011000111110',
  'C': '01110100011000010000100001000101110', 'D': '11100100101000110001100011001011100', 'E': '11111100001000011110100001000011111', 'G': '01110100011000010111100011000101111',
  'I': '01110001000010000100001000010001110', 'K': '10001100101010011000101001001010001', 'L': '10000100001000010000100001000011111', 'M': '10001110111010110101100011000110001',
  'N': '10001100011100110101100111000110001', 'O': '01110100011000110001100011000101110', 'P': '11110100011000111110100001000010000', 'R': '11110100011000111110101001001010001',
  'S': '01111100001000001110000010000111110', 'T': '11111001000010000100001000010000100', 'U': '10001100011000110001100011000101110', 'X': '10001100010101000100010101000110001',
  '/': '00001000010001000100010001000010000', '-': '00000000000000011111000000000000000', '.': '00000000000000000000000000110001100', ':': '00000011000110000000011000110000000', ' ': '00000000000000000000000000000000000' };
IP.GLYPH = GLYPH;
/* stamp text into a mask (Uint8Array, width w): each dot is a s × s block, one blank dot between letters; returns the width used */
IP.text = (mask, w, h, str, x0, y0, s = 2, val = 1) => { let x = x0; for (const ch of String(str).toUpperCase()) { const g = GLYPH[ch] || GLYPH[' '];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r * 5 + c] === '1') for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const xx = x + c * s + i, yy = y0 + r * s + j; if (xx >= 0 && yy >= 0 && xx < w && yy < h) mask[yy * w + xx] = val; }
    x += 6 * s; } return x - x0 - s; };

/* ---------- pictures from files (browser only): decoded, drawn on a canvas, turned to gray; the long side limited to max ---------- */
IP.fromImageEl = (el, max = 640) => { const k = Math.min(1, max / Math.max(el.naturalWidth || el.width, el.naturalHeight || el.height)), w = Math.max(1, Math.round((el.naturalWidth || el.width) * k)), h = Math.max(1, Math.round((el.naturalHeight || el.height) * k));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(el, 0, 0, w, h);
  return IP.grayRGBA(c.getImageData(0, 0, w, h).data, w, h); };
/* the same, kept in colour (R, G, B) */
IP.fromImageElRGB = (el, max = 640) => { const k = Math.min(1, max / Math.max(el.naturalWidth || el.width, el.naturalHeight || el.height)), w = Math.max(1, Math.round((el.naturalWidth || el.width) * k)), h = Math.max(1, Math.round((el.naturalHeight || el.height) * k));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(el, 0, 0, w, h);
  return IP.rgbOfRGBA(c.getImageData(0, 0, w, h).data, w, h); };
IP.load = (src, max, rgb) => new Promise((ok, no) => { const el = new Image(); el.onload = () => ok(rgb ? IP.fromImageElRGB(el, max) : IP.fromImageEl(el, max)); el.onerror = () => no(new Error('cannot load ' + src)); el.src = src; });
IP.fromFile = (file, max, rgb) => new Promise((ok, no) => { const u = URL.createObjectURL(file); IP.load(u, max, rgb).then(im => { URL.revokeObjectURL(u); ok(im); }, e => { URL.revokeObjectURL(u); no(e); }); });

global.IP = IP;
})(typeof window !== 'undefined' ? window : globalThis);
