/* ch8_3.js — the numbers and pictures of page 8.3 (lowpass filtering in the frequency domain). Loads in deno too: no DOM at load time.
   CH8.lp: the board's padded (2M × 2N, Gonzalez eqs. 4-102, 4-103) and unpadded spectra, cached; the three lowpass transfer functions
   (ILPF eq. 4-111, GLPF 4-116, BLPF 4-117) and their values at D = D0; filtering the board (eq. 4-104) and the centre row of the
   spatial kernel h = IDFT(H) (why the ideal filter rings); the power inside D0 (eq. 4-114); the convolution theorem (eq. 4-95) on
   stripes: H(f) of a 1 × 3 box, a 1 × 5 box and the binomial [1 4 6 4 1]/16; the spatial Gaussian that matches a GLPF. */
(function (global) {
'use strict';
const CH = global.CH8 = global.CH8 || {};
const IP = global.IP;
const L = CH.lp = {};

/* ---------- the board and its spectra (computed once) ---------- */
let BD = null; const SPEC = {};
L.board = () => BD || (BD = IP.synth.board());
/* pad: true → zeros to P = 2M, Q = 2N; false → no padding (the DFT's periodic copies touch the picture: wraparound) */
L.spec = (pad = true) => SPEC[pad] || (SPEC[pad] = IP.spectrum(L.board(), pad));
L.TYPES = ['ideal', 'butter', 'gauss'];
L.NAME = { ideal: ['ideal (ILPF)', 'ideal (ILPF)'], butter: ['Butterworth (BLPF)', 'Butterworth (BLPF)'], gauss: ['Gaussian (GLPF)', 'Gaussian (GLPF)'] };
L.H = (type, D, D0, n = 2) => IP.HLP[type](D, D0, n);

/* ---------- problem 1: the five steps and H at D = D0 ---------- */
L.ASK1 = { M: 220, N: 320, D0: 40, n: 2, u: 244, v: 352 };   /* (244, 352) lies 24 rows and 32 columns from the centre (220, 320): D = 40 */
L.PQ = (M, N) => ({ P: 2 * M, Q: 2 * N });
L.atD0 = (n = 2) => ({ ideal: 1, butter: L.H('butter', 1, 1, n), gauss: Math.exp(-0.5) });

/* ---------- problem 2: filtering the board, the kernel behind each filter, ringing, padding ---------- */
const FC = new Map();
/* the filtered board as floats. D0 is in units of the padded grid; without padding the grid is half as big, so D0 / 2 gives the same blur */
L.filter = (type, D0, n = 2, pad = true) => { const key = `${type}|${D0}|${n}|${pad}`; let g = FC.get(key); if (g) return g;
  const S = L.spec(pad), d0 = pad ? D0 : D0 / 2; g = IP.applyH(S, IP.Hfilter(S.P, S.Q, type, d0, n)); if (FC.size > 24) FC.clear(); FC.set(key, g); return g; };
/* the centre row of the spatial kernel h(x, 0) = IDFT(H) on the padded grid, shifted so x = 0 sits in the middle, scaled to a peak of 1:
   h(0, x) = (1/PQ) Σ_v [Σ_u H(u, v)] e^(j2πvx/Q), so one 1-D inverse DFT of the column sums is enough */
L.kernelRow = (type, D0, n = 2, P = 440, Q = 640) => { const H = IP.Hfilter(P, Q, type, D0, n), cs = new Float64Array(Q);
  for (let u = 0; u < P; u++) for (let v = 0; v < Q; v++) cs[v] += H.f[u * Q + v];
  const sh = new Float64Array(Q); for (let v = 0; v < Q; v++) sh[(v - (Q >> 1) + Q) % Q] = cs[v];   /* ifftshift: the centre column to index 0 */
  const r = IP.ifft(sh, new Float64Array(Q)).re, o = new Float64Array(Q); for (let x = 0; x < Q; x++) o[(x + (Q >> 1)) % Q] = r[x];   /* fftshift */
  const pk = o[Q >> 1]; return Float64Array.from(o, v => v / pk); };
/* the deepest negative lobe of that kernel row, as a share of its peak (0 for a kernel that never goes below 0: no ringing) */
L.lobe = (type, D0, n = 2) => { const r = L.kernelRow(type, D0, n); let m = 0; for (const v of r) if (v < m) m = v; return m; };
/* the row the page cuts: row 58 across the right edge of chip U1 (as on page 7.1), columns 80 … 149 */
L.EDGE = { row: 58, x0: 80, x1: 150 };
L.row = (F, r = L.EDGE.row, x0 = L.EDGE.x0, x1 = L.EDGE.x1) => Array.from({ length: x1 - x0 }, (_, i) => F.f ? F.f[r * F.w + x0 + i] : F.d[r * F.w + x0 + i]);
L.power = (D0, pad = true) => IP.powerIn(L.spec(pad), pad ? D0 : D0 / 2);
/* the mean of the outermost three rows at the top and at the bottom: zeros pulled in (padding) or the opposite edge pulled in (no padding) */
L.borders = im => { const w = im.w, h = im.h, m = (y0, y1) => { let s = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) { s += im.d[y * w + x]; n++; } return s / n; };
  return { top: m(0, 3), bottom: m(h - 3, h) }; };
L.ASK2 = { type: 'ideal', D0: 30, wrapD0: 10 };

/* ---------- problem 3: the convolution theorem on stripes ---------- */
L.KER = { box3: { k: [1, 1, 1].map(v => v / 3), th: 'ค่าเฉลี่ย 1 × 3', en: 'box 1 × 3' }, box5: { k: [1, 1, 1, 1, 1].map(v => v / 5), th: 'ค่าเฉลี่ย 1 × 5', en: 'box 1 × 5' },
  gauss5: { k: [1, 4, 6, 4, 1].map(v => v / 16), th: 'Gaussian [1 4 6 4 1]/16', en: 'Gaussian [1 4 6 4 1]/16' } };
/* the frequency response of a symmetric 1-D kernel at f cycles per pixel: H(f) = Σ w_i cos(2πf(i − c)) (real, because the kernel is symmetric) */
L.Hf = (name, f) => { const k = L.KER[name].k, c = (k.length - 1) / 2; let s = 0; k.forEach((w, i) => { s += w * Math.cos(2 * Math.PI * f * (i - c)); }); return s; };
L.PERIODS = [2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 12, 16, 24];
L.SW = 120; L.SH = 40; L.A = 100;
/* vertical stripes 128 + A·cos(2πx/p) as a float picture (120 × 40), and the same after the kernel along x (cv.filter2D, reflect101) */
L.stripes = p => { const o = IP.fimg(L.SW, L.SH); for (let y = 0; y < L.SH; y++) for (let x = 0; x < L.SW; x++) o.f[y * L.SW + x] = 128 + L.A * Math.cos(2 * Math.PI * x / p); return o; };
L.blur = (F, name) => { const k = L.KER[name].k, r = k.length >> 1, B = IP.BORDER.reflect101, o = IP.fimg(F.w, F.h);
  for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) { let s = 0; for (let i = 0; i < k.length; i++) s += k[i] * F.f[y * F.w + B(x + i - r, F.w)]; o.f[y * F.w + x] = s; } return o; };
/* the gain the picture shows: the output's wave projected on the input's wave over the inside columns (away from the border) */
L.gain = (p, name) => { const F = L.stripes(p), G = L.blur(F, name), y = L.SH >> 1; let a = 0, b = 0;
  for (let x = 6; x < L.SW - 6; x++) { const c = Math.cos(2 * Math.PI * x / p); a += (G.f[y * L.SW + x] - 128) * c; b += L.A * c * c; } return a / b; };
L.ASK3 = { name: 'box3', p3: 3, p2: 2 };   /* H = 0 at a period of 3 pixels, −1/3 at a period of 2 */

/* ---------- the program's last check: the spatial Gaussian that matches a GLPF on a P × Q grid ----------
   H = e^(−D²/2D0²) with D in grid steps ↔ a Gaussian kernel with σ = Q/(2πD0) across the columns and P/(2πD0) down the rows */
L.sigmaOf = (D0, P = 440, Q = 640) => ({ sx: Q / (2 * Math.PI * D0), sy: P / (2 * Math.PI * D0) });
/* cv.GaussianBlur(img, (0, 0), sigmaX=sx, sigmaY=sy) in floating point (ksize = round(6σ + 1) | 1, reflect101, rounded at the end).
   OpenCV's 8-bit path uses a fixed-point kernel, so single pixels may differ by 1 */
L.gaussXY = (im, sx, sy) => { const kx = IP.gaussKernel(IP.gaussKsize(sx), sx), ky = IP.gaussKernel(IP.gaussKsize(sy), sy), W = im.w, H = im.h, B = IP.BORDER.reflect101, t = new Float64Array(W * H), o = IP.img(W, H);
  const rx = kx.length >> 1, ry = ky.length >> 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = 0; i < kx.length; i++) s += kx[i] * im.d[y * W + B(x + i - rx, W)]; t[y * W + x] = s; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = 0; j < ky.length; j++) s += ky[j] * t[B(y + j - ry, H) * W + x]; o.d[y * W + x] = Math.max(0, Math.min(255, IP.rint(s))); }
  return o; };
/* PSNR over the inside of the picture only (a margin of m pixels left out), where the two borders (zeros vs reflection) do not matter */
L.psnrIn = (a, b, m = 20) => { let s = 0, n = 0; for (let y = m; y < a.h - m; y++) for (let x = m; x < a.w - m; x++) { const e = a.d[y * a.w + x] - b.d[y * a.w + x]; s += e * e; n++; }
  return 20 * Math.log10(255 / (Math.sqrt(s / n) + 2.220446049250313e-16)); };
})(typeof window !== 'undefined' ? window : globalThis);
