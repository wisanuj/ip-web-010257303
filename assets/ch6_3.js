/* ch6_3.js — the numbers and pictures of page 6.3 (average and Gaussian filters). Loads in deno too: no DOM at load time.
   CH6.smooth.noisy(σ): the circuit board with seeded Gaussian noise (seed 11); left(σ, n): how much noise a box n × n leaves (std of
   box(noisy) − box(clean)) and how much detail it costs; best(σ): the box size with the highest PSNR; FLAT: the hand question (a flat 128
   with noise σ = 21: a 3 × 3 box leaves σ/3 = 7, a 5 × 5 box σ/5 = 4.2); k2(n, σ): the 2-D Gaussian weights (outer product of OpenCV's
   1-D kernel); spread(n): the σ of a Gaussian that spreads as much as an n × n box, √((n² − 1)/12); profile(): a row of the board across a
   thin copper trace and the edge of a chip, before and after a box and a Gaussian; mults(n): multiplications per pixel, 2-D n² or separable 2n. */
(function (global) {
'use strict';
const CH = global.CH6 = global.CH6 || {};
const IP = global.IP;
const M = CH.smooth = {};

/* ---------- the noisy board (σ in gray levels) ---------- */
M.SEED = 11;
let BD = null; M.board = () => BD || (BD = IP.synth.board());
const NZ = new Map(); M.noisy = (sigma = 20) => { const k = String(sigma); if (!NZ.has(k)) NZ.set(k, IP.noise.gauss(M.board(), sigma, M.SEED)); return NZ.get(k); };
/* the standard deviation of a − b (signed), over the inside of the picture (a border of m pixels left out) */
M.stdDiff = (a, b, m = 8) => { let s = 0, s2 = 0, n = 0; for (let y = m; y < a.h - m; y++) for (let x = m; x < a.w - m; x++) { const d = a.d[y * a.w + x] - b.d[y * a.w + x]; s += d; s2 += d * d; n++; } const mu = s / n; return Math.sqrt(s2 / n - mu * mu); };
/* what a box n × n does to the noisy board: the noise it leaves, the detail it costs (PSNR of box(clean) against clean) and the PSNR of the result */
M.left = (sigma, n, kind = 'box') => { const B = M.board(), N = M.noisy(sigma), f = im => kind === 'box' ? IP.blur(im, n) : IP.GaussianBlur(im, 0, n), out = f(N), cl = f(B);
  return { out, noise: M.stdDiff(out, cl), detail: IP.psnr(B, cl), psnr: IP.psnr(B, out) }; };
M.best = (sigma, sizes = [3, 5, 7, 9, 11]) => { let b = sizes[0], v = -1; sizes.forEach(n => { const p = IP.psnr(M.board(), IP.blur(M.noisy(sigma), n)); if (p > v) { v = p; b = n; } }); return { n: b, psnr: v }; };

/* ---------- the hand question: a flat gray 128 with noise σ = 21 ---------- */
M.FLAT = { v: 128, sigma: 21, w: 200, h: 200, seed: 3 };
let FL = null; M.flat = () => FL || (FL = (() => { const f = IP.img(M.FLAT.w, M.FLAT.h); f.d.fill(M.FLAT.v); return IP.noise.gauss(f, M.FLAT.sigma, M.FLAT.seed); })());
M.flatStd = (n, kind = 'box') => IP.describe(n === 1 ? M.flat() : kind === 'box' ? IP.blur(M.flat(), n) : IP.GaussianBlur(M.flat(), n)).std;

/* ---------- the Gaussian kernel ---------- */
/* OpenCV's 1-D kernel as floats (cv.getGaussianKernel) and the 2-D weights, its outer product */
M.k1 = (n, sigma = 0) => Array.from(IP.gaussKernel(n, sigma));
M.k2 = (n, sigma = 0) => { const g = M.k1(n, sigma); return g.map(a => g.map(b => a * b)); };
/* the σ OpenCV really uses: σ > 0 as given, otherwise 0.3((n − 1)/2 − 1) + 0.8 */
M.sigmaOf = (n, sigma = 0) => sigma > 0 ? sigma : IP.gaussSigma(n);
/* how much of the bell the kernel cuts off: the edge weight over the centre weight (large → the kernel acts more like a box) */
M.cut = (n, sigma = 0) => { const g = M.k1(n, sigma); return g[0] / g[(n - 1) / 2]; };

/* ---------- box against Gaussian ---------- */
M.spread = n => Math.sqrt((n * n - 1) / 12);
M.mults = n => ({ full: n * n, sep: 2 * n });
/* a row across a thin copper trace (column 30) and the left edge of chip U1 (column 37) */
M.PROW = 64; M.PX = [16, 56];
M.profile = (n, sigma) => { const B = M.board(), b = IP.blur(B, n), g = IP.GaussianBlur(B, 0, sigma), row = im => Array.from({ length: M.PX[1] - M.PX[0] + 1 }, (_, i) => im.d[M.PROW * B.w + M.PX[0] + i]);
  return { x0: M.PX[0], clean: row(B), box: row(b), gauss: row(g) }; };
/* a single bright dot through both filters (box: a square, Gaussian: a round spot) */
M.dot = (n, sigma, size = 21) => { const im = IP.img(size, size); im.d[(size * size - 1) / 2] = 255; return { box: IP.blur(im, n), gauss: IP.GaussianBlur(im, 0, sigma) }; };
})(typeof window !== 'undefined' ? window : globalThis);
