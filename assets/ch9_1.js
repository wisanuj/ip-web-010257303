/* ch9_1.js — the numbers and pictures of page 9.1 (the degradation model g = h ⋆ f + η). Loads in deno too: no DOM at load time.
   CH9.deg: the board blurred by a motion or defocus PSF (circular, IP.blurC) with seeded Gaussian noise; the hand example of a step row
   under a 1 × 5 motion blur; the OTF along the centre row and column (its zeros give the length of a motion blur); a calibration target
   (a white pixel on a black square) whose picture is the PSF; the noise σ read from a flat patch (Gonzalez 4e 5.2, 5.6). */
(function (global) {
'use strict';
const CH = global.CH9 = global.CH9 || {};
const IP = global.IP;
const L = CH.deg = {};

/* ---------- the board and the degradation, cached ---------- */
let BD = null; L.board = () => BD || (BD = IP.synth.board());
L.SEED = 11;
/* s = { type: 'motion' | 'disk', L, th (degrees), R, sigma } */
L.psf = s => s.type === 'disk' ? IP.psf.disk(s.R) : IP.psf.motion(s.L, s.th);
L.key = s => s.type === 'disk' ? `d${s.R}` : `m${s.L}|${s.th}`;
const BC = new Map();
/* the blurred picture without noise (float), per PSF and picture */
L.blur = (s, im = L.board()) => { const k = L.key(s) + '|' + (im === L.board() ? 'b' : im === L.tgt() ? 't' : 'x'); let g = k.endsWith('x') ? null : BC.get(k); if (g) return g;
  g = IP.blurC(im, L.psf(s)); if (!k.endsWith('x')) { if (BC.size > 40) BC.clear(); BC.set(k, g); } return g; };
/* g = h ⋆ f + η as floats and as the uint8 picture a camera would save */
L.degrade = (s, im = L.board()) => { const b = L.blur(s, im), g = s.sigma ? IP.gaussF(b, s.sigma, L.SEED) : b; return { b, g, g8: IP.roundU8(g) }; };

/* ---------- problem 1: a step row under a 1 × 5 horizontal motion blur ---------- */
L.ROW = [40, 40, 40, 40, 200, 200, 200, 200];
/* g(x) = mean of f(x − c … x + c) with the ends repeated (only the middle samples are asked, where the ends do not matter) */
L.rowBlur = (row, Lk = 5) => { const c = Lk >> 1, n = row.length; return row.map((_, x) => { let s = 0; for (let k = -c; k <= c; k++) s += row[Math.max(0, Math.min(n - 1, x + k))]; return s / Lk; }); };
L.between = (v, lo, hi) => v.filter(x => x > lo + 1e-9 && x < hi - 1e-9).length;
L.ASK1 = { g3: 104, g4: 136, between: 4 };
/* the row the page cuts: row 58 across the right edge of chip U1 (as on pages 7.1 and 8.3), columns 80 … 149 */
L.EDGE = { row: 58, x0: 80, x1: 150 };
L.row = (F, r = L.EDGE.row, x0 = L.EDGE.x0, x1 = L.EDGE.x1) => Array.from({ length: x1 - x0 }, (_, i) => F.f ? F.f[r * F.w + x0 + i] : F.d[r * F.w + x0 + i]);
/* how many pixels of the blurred row 58 lie between the chip (≈ 44) and the background (≈ 100) around the chip's right edge (column 110) */
L.edgeRamp = s => { const r = L.row(L.blur(s)), i0 = 110 - L.EDGE.x0; let n = 0; for (let i = i0 - 8; i < i0 + 8; i++) if (r[i] > 50 && r[i] < 96) n++; return n; };

/* ---------- problem 2: the OTF; zeros of a motion blur ---------- */
const HC = new Map();
L.otf = (s, M = 220, N = 320) => { const k = L.key(s) + `|${M}|${N}`; let H = HC.get(k); if (!H) { H = IP.otf(L.psf(s), M, N); if (HC.size > 30) HC.clear(); HC.set(k, H); } return H; };
/* |H| along the centre row (v = 0 … N/2 from the centre) and the centre column (u = 0 … M/2) */
L.Hrow = (s, M = 220, N = 320) => { const H = L.otf(s, M, N), u = M >> 1, c = N >> 1; return Array.from({ length: N - c }, (_, v) => Math.hypot(H.re[u * N + c + v], H.im[u * N + c + v])); };
L.Hcol = (s, M = 220, N = 320) => { const H = L.otf(s, M, N), c = N >> 1, u0 = M >> 1; return Array.from({ length: M - u0 }, (_, u) => { const i = (u0 + u) * N + c; return Math.hypot(H.re[i], H.im[i]); }); };
/* a horizontal motion blur L long is a 1 × L box: H(v) = sin(πLv/N) / (L·sin(πv/N)), zero at v = N/L, 2N/L, … from the centre */
L.Hbox = (Lk, v, N = 320) => v === 0 ? 1 : Math.sin(Math.PI * Lk * v / N) / (Lk * Math.sin(Math.PI * v / N));
L.spacing = (Lk, N = 320) => N / Lk;
L.minH = s => { const H = L.otf(s); let m = Infinity; for (let i = 0; i < H.re.length; i++) { const a = Math.hypot(H.re[i], H.im[i]); if (a < m) m = a; } return m; };
/* the first minimum of |H| along the centre row (defocus: the first dark ring), v from the centre */
L.firstMin = arr => { for (let v = 1; v < arr.length - 1; v++) if (arr[v] <= arr[v - 1] && arr[v] <= arr[v + 1]) return v; return null; };
L.ASK2 = { L: 5, zero: 64, spacing: 320 / 9, Lback: 9 };
/* the log spectrum of a picture (centred), cached for the board */
const SC = new Map();
L.specView = (im, key) => { if (key && SC.has(key)) return SC.get(key); const v = IP.specView(IP.specC(im)); if (key) { if (SC.size > 30) SC.clear(); SC.set(key, v); } return v; };
L.Hview = s => { const H = L.otf(s), o = IP.img(H.w, H.h); for (let i = 0; i < H.re.length; i++) o.d[i] = Math.min(255, IP.rint(255 * Math.hypot(H.re[i], H.im[i]))); return o; };

/* ---------- problem 3: a point gives the PSF, a flat patch gives the noise ---------- */
/* the calibration target: a black 25 × 25 square with one white pixel in the middle, placed on the board at (row 170, column 280) */
L.TGT = { r: 170, c: 280, half: 12 };
let TG = null; L.tgt = () => { if (TG) return TG; const B = L.board(), o = IP.img(B.w, B.h, Uint8ClampedArray.from(B.d)), { r, c, half } = L.TGT;
  for (let y = r - half; y <= r + half; y++) for (let x = c - half; x <= c + half; x++) o.d[y * B.w + x] = 0; o.d[r * B.w + c] = 255; return (TG = o); };
/* the k × k values around the target's centre in a picture (uint8) */
L.around = (im, k = 9) => { const h = k >> 1, { r, c } = L.TGT; return Array.from({ length: k }, (_, j) => Array.from({ length: k }, (_, i) => im.d[(r + j - h) * im.w + c + i - h])); };
/* the streak of a 255 dot: the nonzero values of 255·h, as the camera would save them */
L.streak = s => { const K = L.psf(s), v = []; K.forEach(row => row.forEach(w => { if (w > 0) v.push(255 * w); })); return v; };
/* mean and standard deviation (population, like np.std) of a box of a picture */
L.patch = (im, x0, y0, w = 20, h = 20) => { let s = 0, s2 = 0; const A = im.f || im.d; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const v = A[y * im.w + x]; s += v; s2 += v * v; } const n = w * h, m = s / n; return { mean: m, std: Math.sqrt(Math.max(0, s2 / n - m * m)) }; };
L.FLAT = { x: 88, y: 44, w: 20, h: 20 };   /* inside chip U1: the flattest 20 × 20 patch of the board (std 2.8 of its own) */
L.EDGEBOX = { x: 100, y: 48, w: 20, h: 20 };   /* across the chip's right edge: not flat, its std is mostly the edge */
/* a patch histogram, 32 bins over 0 … 255 */
L.hist32 = (im, b) => { const H = new Array(32).fill(0); for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) H[im.d[y * im.w + x] >> 3]++; return H; };
L.ASK3 = { n: 5, v: 51 };

/* ---------- the program ---------- */
/* a PSF as a picture: the largest weight white, enlarged k times (nearest) */
L.psfImg = (K, k = 8) => { const n = K.length, m = K[0].length, mx = Math.max(...K.flat()), o = IP.img(m * k, n * k); for (let y = 0; y < n * k; y++) for (let x = 0; x < m * k; x++) o.d[y * m * k + x] = IP.rint(255 * K[(y / k) | 0][(x / k) | 0] / mx); return o; };
/* the largest difference between the circular blur and cv.filter2D (reflect101) inside the picture (c pixels from the border) and at the border */
L.vsFilter2D = s => { const B = L.board(), K = L.psf(s), c = K.length >> 1, a = L.blur(s), f = IP.filterF(B, K, 'reflect101'); let inn = 0, bd = 0;
  for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) { const e = Math.abs(a.f[y * B.w + x] - f[y * B.w + x]); if (y >= c && x >= c && y < B.h - c && x < B.w - c) inn = Math.max(inn, e); else bd = Math.max(bd, e); } return { inside: inn, border: bd }; };
/* a picture with a box outlined (to show where the noise was measured) */
L.boxed = (im, b, v = 255) => { const o = IP.img(im.w, im.h, Uint8ClampedArray.from(im.d)); for (let x = b.x - 1; x <= b.x + b.w; x++) { o.d[(b.y - 1) * im.w + x] = v; o.d[(b.y + b.h) * im.w + x] = v; }
  for (let y = b.y - 1; y <= b.y + b.h; y++) { o.d[y * im.w + b.x - 1] = v; o.d[y * im.w + b.x + b.w] = v; } return o; };
})(typeof window !== 'undefined' ? window : globalThis);
