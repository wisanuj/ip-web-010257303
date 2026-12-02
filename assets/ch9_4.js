/* ch9_4.js — the numbers and pictures of page 9.4 (the inverse, Wiener and constrained least squares filters; Gonzalez 4e 5.7–5.9).
   Loads in deno too: no DOM at load time.
   Chapter 9's model: the board blurred by circular convolution (the DFT product, no padding), noise added, the result saved as uint8;
   restoration multiplies the centred spectrum G by a filter W and transforms back (IP.cfilter).
   CH9.wien.degrade: the degraded picture (noise 0 = the float blur itself, 'r' = rounded to uint8 only, σ = + N(0, σ²) then uint8;
   border 'circ' = this chapter's circular blur, 'real' = cv.filter2D with its default border, like a real camera);
   Winv / Wwiener / Wcls: the three filters; psnrF / scan: the PSNR of the float result straight from the spectra (Parseval), fast enough
   to scan 51 values of K or γ; mirror: restoring a 'real' picture after mirroring it to 2M × 2N. */
(function (global) {
'use strict';
const CH = global.CH9 = global.CH9 || {};
const IP = global.IP;
const W = CH.wien = {};

/* the page's example: a horizontal motion blur 9 pixels long on the 320 × 220 board, noise σ 1 (seed 11), saved as uint8 */
W.EX = { L: 9, th: 0, sigma: 1, seed: 11, K: 0.01, eps: 0.1, D0: 60, n: 10, gains: [0.01, 0.1, 1] };
let BD = null; const OTF = new Map(), LAP = new Map(), DEG = new Map(), SPEC = new WeakMap();
W.board = () => BD || (BD = IP.synth.board());
/* the centred spectrum of a picture (cached per picture object) */
W.spec = im => { let F = SPEC.get(im); if (!F) { F = IP.specC(im); SPEC.set(im, F); } return F; };
/* the centred OTF of the motion blur, M rows × N columns (cached) */
W.H = (L, th = 0, M = 220, N = 320) => { const k = `${L},${th},${M},${N}`; if (!OTF.has(k)) { if (OTF.size > 24) OTF.clear(); OTF.set(k, IP.otf(IP.psf.motion(L, th), M, N)); } return OTF.get(k); };
W.abs = H => Float64Array.from(H.re, (r, i) => Math.hypot(r, H.im[i]));
W.hmin = H => { let m = Infinity; for (let i = 0; i < H.re.length; i++) { const a = Math.hypot(H.re[i], H.im[i]); if (a < m) m = a; } return m; };
/* |P(u, v)|² of the Laplacian [[0, −1, 0], [−1, 4, −1], [0, −1, 0]] on an M × N grid (cached): 0 at the centre, 64 at the highest frequency */
W.lap2 = (M, N) => { const k = M + ',' + N; if (!LAP.has(k)) LAP.set(k, IP.cabs2(IP.otf(IP.LAPP, M, N))); return LAP.get(k); };
/* |H| along the centre row of the spectrum, from v = 0 out to v = N/2 − 1 (a horizontal motion blur changes only along v) */
W.row = H => { const N = H.w, r = H.h >> 1, c = N >> 1, o = []; for (let v = 0; v <= N - 1 - c; v++) { const i = r * N + c + v; o.push(Math.hypot(H.re[i], H.im[i])); } return o; };

/* ---------- the degraded picture ---------- */
W.degrade = (im, L, th, noise, border = 'circ', seed = W.EX.seed) => {
  const key = im === W.board() ? [L, th, noise, border, seed].join(',') : null; if (key && DEG.has(key)) return DEG.get(key);
  const K = IP.psf.motion(L, th), gf = border === 'real' ? IP.fimg(im.w, im.h, IP.filterF(im, K, 'reflect101')) : IP.cfilter(W.spec(im), W.H(L, th, im.h, im.w));
  const g = noise === 0 ? gf : noise === 'r' ? IP.toF(IP.roundU8(gf)) : IP.toF(IP.roundU8(IP.gaussF(gf, noise, seed)));
  const D = { g, view: IP.roundU8(g), G: IP.specC(g), L, th, noise, border, M: im.h, N: im.w };
  if (key) { if (DEG.size > 40) DEG.clear(); DEG.set(key, D); } return D; };

/* ---------- the three filters (complex, centred like H) ---------- */
W.Winv = (H, eps = 0, D0 = 0) => IP.Winv(H, eps, D0, W.EX.n);
W.Wwiener = (H, K) => IP.Wwiener(H, K);
W.Wcls = (H, gamma) => { const L2 = W.lap2(H.h, H.w), o = IP.cimg(H.w, H.h);
  for (let i = 0; i < H.re.length; i++) { const r = H.re[i], m = H.im[i], a = r * r + m * m + gamma * L2[i]; if (a === 0) continue; o.re[i] = r / a; o.im[i] = -m / a; } return o; };
W.make = (kind, H, x) => kind === 'wiener' ? W.Wwiener(H, x) : kind === 'cls' ? W.Wcls(H, x) : kind === 'eps' ? W.Winv(H, x) : kind === 'D0' ? W.Winv(H, 0, x) : W.Winv(H);
W.apply = (D, Wf) => IP.cfilter(D.G, Wf);
W.restore = (D, kind, x) => W.apply(D, W.make(kind, W.H(D.L, D.th, D.M, D.N), x));
/* PSNR of a float result as cv.PSNR sees it after np.uint8(np.clip(np.round(x), 0, 255)) */
W.psnr = (im, g) => IP.psnr(im, IP.roundU8(g));
/* the PSNR of the float result W·G against F, from the spectra alone (Parseval: Σ|e|² = Σ|E|² / MN); no rounding, no clipping */
W.psnrF = (F, G, Wf) => { let s = 0; const n = F.re.length; for (let i = 0; i < n; i++) { const wr = Wf.re[i], wi = Wf.im[i], er = wr * G.re[i] - wi * G.im[i] - F.re[i], ei = wr * G.im[i] + wi * G.re[i] - F.im[i]; s += er * er + ei * ei; }
  const mse = s / n / n; return 10 * Math.log10(255 * 255 / (mse + 1e-30)); };
/* PSNR against log10 of K (Wiener), γ (CLS) or ε (inverse): n values from 10^lo to 10^hi, without building W each time */
W.scan = (F, G, H, kind, lo = -5, hi = 0, n = 51) => { const L2 = kind === 'cls' ? W.lap2(H.h, H.w) : null, N2 = F.re.length, out = [];
  for (let j = 0; j < n; j++) { const e = n > 1 ? lo + j * (hi - lo) / (n - 1) : lo, x = Math.pow(10, e); let s = 0;
    for (let i = 0; i < N2; i++) { const hr = H.re[i], hi2 = H.im[i], a = hr * hr + hi2 * hi2; let wr = 0, wi = 0;
      if (kind === 'eps') { if (a > x * x) { wr = hr / a; wi = -hi2 / a; } } else { const d = a + x * (L2 ? L2[i] : 1); if (d > 0) { wr = hr / d; wi = -hi2 / d; } }
      const er = wr * G.re[i] - wi * G.im[i] - F.re[i], ei = wr * G.im[i] + wi * G.re[i] - F.im[i]; s += er * er + ei * ei; }
    out.push({ e, x, p: 10 * Math.log10(255 * 255 / (s / N2 / N2 + 1e-30)) }); }
  return out; };
W.best = list => list.reduce((a, b) => b.p > a.p ? b : a);
/* the gain of a filter at a frequency where the blur leaves |H| = a */
W.gain = { inv: a => 1 / a, wiener: (a, K) => a / (a * a + K) };
W.peak = K => ({ at: Math.sqrt(K), g: 1 / (2 * Math.sqrt(K)) });
/* the variance of a picture (np.var) and the rule of thumb K ≈ σ² / var(f): noise power over the picture's power without its mean */
W.var = im => { const a = im.f || im.d; let m = 0; for (const v of a) m += v; m /= a.length; let s = 0; for (const v of a) s += (v - m) * (v - m); return s / a.length; };
W.rule = (sigma, im = W.board()) => sigma * sigma / W.var(im);

/* ---------- borders: a real blur is not circular ---------- */
/* mean absolute error against the original in the frame b pixels wide, and inside it */
W.frame = (im, g, b = 10) => { let eb = 0, nb = 0, ei = 0, ni = 0; const a = g.f || g.d; for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { const e = Math.abs(a[y * im.w + x] - im.d[y * im.w + x]);
  if (x < b || x >= im.w - b || y < b || y >= im.h - b) { eb += e; nb++; } else { ei += e; ni++; } } return { frame: eb / nb, inside: ei / ni }; };
/* restore after mirroring the degraded picture to 2M × 2N (np.pad(g8, ((0, M), (0, N)), mode='symmetric')), the OTF on the same grid, then crop */
W.mirror = (D, kind, x) => { const P = IP.padSym(D.g), Hp = W.H(D.L, D.th, 2 * D.M, 2 * D.N), o = IP.cfilter(IP.specC(P), W.make(kind, Hp, x)), c = IP.fimg(D.N, D.M);
  for (let y = 0; y < D.M; y++) for (let xx = 0; xx < D.N; xx++) c.f[y * D.N + xx] = o.f[y * 2 * D.N + xx]; return c; };

/* ---------- the numbers the page quotes (computed once, on first use) ---------- */
let NUMS = null;
W.nums = () => { if (NUMS) return NUMS; const B = W.board(), F = W.spec(B), E = W.EX, H = W.H(E.L, E.th), n = {};
  n.hmin = W.hmin(H); n.gmax = 1 / n.hmin;
  const d0 = W.degrade(B, E.L, E.th, 0), dr = W.degrade(B, E.L, E.th, 'r'), d1 = W.degrade(B, E.L, E.th, 1), d2 = W.degrade(B, E.L, E.th, 2), d5 = W.degrade(B, E.L, E.th, 5);
  n.deg0 = W.psnr(B, d0.g); n.inv0 = W.psnr(B, W.restore(d0, 'inv'));
  n.degR = W.psnr(B, dr.g); n.invR = W.psnr(B, W.restore(dr, 'inv'));
  n.deg1 = W.psnr(B, d1.g); n.inv1 = W.psnr(B, W.restore(d1, 'inv')); n.eps1 = W.psnr(B, W.restore(d1, 'eps', E.eps)); n.D01 = W.psnr(B, W.restore(d1, 'D0', E.D0));
  const sK1 = W.scan(F, d1.G, H, 'wiener'), sG1 = W.scan(F, d1.G, H, 'cls', -6, 0, 61), sE1 = W.scan(F, d1.G, H, 'eps', -3, 0, 31);
  n.bK1 = W.best(sK1).x; n.w1 = W.psnr(B, W.restore(d1, 'wiener', n.bK1)); n.bG1 = W.best(sG1).x; n.c1 = W.psnr(B, W.restore(d1, 'cls', n.bG1));
  n.bE1 = W.best(sE1).x; n.e1 = W.psnr(B, W.restore(d1, 'eps', n.bE1));
  n.var = W.var(B); n.rule1 = W.rule(1); n.wRule1 = W.psnr(B, W.restore(d1, 'wiener', n.rule1));
  n.deg2 = W.psnr(B, d2.g); n.bK2 = W.best(W.scan(F, d2.G, H, 'wiener')).x; n.w2 = W.psnr(B, W.restore(d2, 'wiener', n.bK2)); n.rule2 = W.rule(2);
  n.deg5 = W.psnr(B, d5.g); n.bK5 = W.best(W.scan(F, d5.G, H, 'wiener')).x; n.w5 = W.psnr(B, W.restore(d5, 'wiener', n.bK5)); n.rule5 = W.rule(5);
  const dR = W.degrade(B, E.L, E.th, 1, 'real'), oR = W.restore(dR, 'wiener', E.K), oM = W.mirror(dR, 'wiener', E.K), oC = W.restore(d1, 'wiener', E.K);
  n.realW = W.psnr(B, oR); n.realF = W.frame(B, oR); n.mirW = W.psnr(B, oM); n.mirF = W.frame(B, oM); n.circF = W.frame(B, oC); n.circW = W.psnr(B, oC);
  return (NUMS = n); };
})(typeof window !== 'undefined' ? window : globalThis);
