/* ch7_3.js — the numbers and pictures of page 7.3 (unsharp masking and high-boost filtering). Loads in deno too: no DOM at load time.
   CH7.usm.ROW: a 1-D step (new numbers) to work by hand: blur f̄, mask = f − f̄ (Gonzalez eq. 3-55), g = f + k·mask (eq. 3-56);
   usm1(f, ker, k): every column of the hand method. soft(σs): the board blurred so that it needs sharpening; sharpen(img, σ, a):
   OpenCV's way, GaussianBlur + addWeighted(img, 1 + a, blurred, −a, 0); thresh(): sharpen only where |mask| ≥ T; skimage(): what
   skimage.filters.unsharp_mask computes (float 0…1); edge(): overshoot and steepness across the right edge of chip U1;
   stepPic(σn): a noisy two-level picture for the noise question; flatStd(): the noise left on its flat parts. */
(function (global) {
'use strict';
const CH = global.CH7 = global.CH7 || {};
const IP = global.IP;
const U = CH.usm = {};

/* ---------- 1-D by hand: a step from 40 to 120 ---------- */
U.ROW = [40, 40, 40, 40, 40, 120, 120, 120, 120, 120];
U.KER = { b3: { w: [1, 2, 1], div: 4, th: '[1 2 1] / 4', en: '[1 2 1] / 4' }, b5: { w: [1, 4, 6, 4, 1], div: 16, th: '[1 4 6 4 1] / 16', en: '[1 4 6 4 1] / 16' } };
/* the 1-D blur with the ends replicated (the row continues flat beyond its ends) */
U.blur1 = (f, key) => { const K = U.KER[key], r = (K.w.length - 1) >> 1, n = f.length; return f.map((_, x) => { let s = 0; K.w.forEach((w, i) => { s += w * f[Math.max(0, Math.min(n - 1, x + i - r))]; }); return s / K.div; }); };
/* every column of the hand method: f̄, mask, g = f + k·mask (real numbers) and g8 (rounded and clipped to 0…255, what uint8 keeps) */
U.usm1 = (f, key, k) => { const fb = U.blur1(f, key), mask = f.map((v, i) => v - fb[i]), g = f.map((v, i) => v + k * mask[i]);
  return { fb, mask, g, g8: g.map(v => Math.max(0, Math.min(255, IP.rint(v)))) }; };
/* the asked values: f̄(5) with [1 2 1]/4, g(5) with k = 2, g(4) with k = 3 after clipping */
U.ASK = { fb5: 100, g5k2: 160, g4k3: 0 };

/* ---------- on the board ---------- */
let BD = null; U.board = () => BD || (BD = IP.synth.board());
const SOFT = new Map(); U.soft = (ss = 1.5) => { const k = ss.toFixed(2); if (!SOFT.has(k)) SOFT.set(k, ss > 0 ? IP.GaussianBlur(U.board(), 0, ss) : U.board()); return SOFT.get(k); };
/* OpenCV's way: blurred = cv.GaussianBlur(img, (0, 0), σ); sharp = cv.addWeighted(img, 1 + a, blurred, −a, 0); mask (float) = img − blurred */
U.sharpen = (img, sigma, a) => { const blurred = IP.GaussianBlur(img, 0, sigma), mask = IP.fimg(img.w, img.h); for (let i = 0; i < mask.f.length; i++) mask.f[i] = img.d[i] - blurred.d[i];
  return { blurred, mask, sharp: IP.addWeighted(img, 1 + a, blurred, -a, 0) }; };
/* the same with a threshold: only where |mask| ≥ T (smaller differences are taken as noise and left alone) */
U.thresh = (img, sigma, a, T) => { const S = U.sharpen(img, sigma, a), o = IP.img(img.w, img.h); let n = 0;
  for (let i = 0; i < o.d.length; i++) { const m = S.mask.f[i]; if (Math.abs(m) >= T) { n++; o.d[i] = Math.max(0, Math.min(255, IP.rint(img.d[i] + a * m))); } else o.d[i] = img.d[i]; }
  return { ...S, sharp: o, share: n / o.d.length }; };
/* what skimage.filters.unsharp_mask(img, radius=σ, amount=a) does: img_as_float (÷ 255), a float Gaussian blur (radius int(4σ + 0.5), mirror border),
   img + a·(img − blurred), clipped to 0…1. Returns the float picture (0…1) and its uint8 copy (× 255, rounded) */
U.skimage = (img, sigma, a) => { const r = Math.max(1, Math.floor(4 * sigma + 0.5)), k = IP.gaussKernel(2 * r + 1, sigma), x = Float64Array.from(img.d, v => v / 255), b = IP.sep(x, img.w, img.h, k, 'reflect');
  const f = new Float64Array(x.length); for (let i = 0; i < x.length; i++) f[i] = Math.max(0, Math.min(1, x[i] + a * (x[i] - b[i])));
  const u8 = IP.img(img.w, img.h); for (let i = 0; i < f.length; i++) u8.d[i] = Math.round(f[i] * 255); return { f: IP.fimg(img.w, img.h, f), u8 }; };
U.maxDiff = (a, b) => { let m = 0; for (let i = 0; i < a.d.length; i++) m = Math.max(m, Math.abs(a.d[i] - b.d[i])); return m; };
/* across the right edge of chip U1 (rows 50–66 averaged, columns 96…124): dark and bright levels, overshoot above, undershoot below, steepness */
U.EDGE = { y0: 50, y1: 66, x0: 96, x1: 125 };
U.profile = im => { const E = U.EDGE, out = []; for (let x = E.x0; x < E.x1; x++) { let s = 0; for (let y = E.y0; y <= E.y1; y++) s += im.d[y * im.w + x]; out.push(s / (E.y1 - E.y0 + 1)); } return out; };
/* a longer row of the same band (for the halo of a large radius) */
U.WIDE = { x0: 60, x1: 180 };
U.wide = im => { const E = U.EDGE, out = []; for (let x = U.WIDE.x0; x < U.WIDE.x1; x++) { let s = 0; for (let y = E.y0; y <= E.y1; y++) s += im.d[y * im.w + x]; out.push(s / (E.y1 - E.y0 + 1)); } return out; };
U.edge = (im, ref = null) => { const p = U.profile(im), q = ref ? U.profile(ref) : p, lo = (q[0] + q[1] + q[2] + q[3]) / 4, hi = q.slice(-4).reduce((s, v) => s + v, 0) / 4; let m = 0;
  for (let i = 1; i < p.length; i++) m = Math.max(m, p[i] - p[i - 1]); return { lo, hi, over: Math.max(0, Math.max(...p) - hi), under: Math.max(0, lo - Math.min(...p)), steep: m / (hi - lo) }; };
/* how much of the band strays more than 3 levels from the soft picture: the halo, in pixels, on the wide row */
U.halo = (sharp, soft) => { const a = U.wide(sharp), b = U.wide(soft); let n = 0; a.forEach((v, i) => { if (Math.abs(v - b[i]) > 3) n++; }); return n; };

/* ---------- noise: a two-level picture 60 | 180 with Gaussian noise ---------- */
U.STEP = { w: 200, h: 120, lo: 60, hi: 180, x: 100 };
const SP = new Map(); U.stepPic = (sn = 4) => { const k = String(sn); if (!SP.has(k)) { const S = U.STEP, f = IP.img(S.w, S.h); for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) f.d[y * S.w + x] = x < S.x ? S.lo : S.hi; SP.set(k, sn > 0 ? IP.noise.gauss(f, sn, 13) : f); } return SP.get(k); };
U.clean = () => U.stepPic(0);
/* noise left on the flat parts: the std of (picture − clean step) away from the edge (columns 10…70 and 130…190) */
U.flatStd = g => { const S = U.STEP, c = U.clean(); let s = 0, s2 = 0, n = 0; for (let y = 10; y < S.h - 10; y++) for (let x = 10; x < S.w - 10; x++) { if (x > 70 && x < 130) continue; const d = g.d[y * S.w + x] - c.d[y * S.w + x]; s += d; s2 += d * d; n++; } const m = s / n; return Math.sqrt(s2 / n - m * m); };
/* the step's overshoot in the noise-free picture (how much an edge gains), at the same settings */
U.stepOver = (sigma, a) => { const g = U.sharpen(U.clean(), sigma, a).sharp, S = U.STEP; let mx = 0; for (let x = 0; x < S.w; x++) mx = Math.max(mx, g.d[60 * S.w + x]); return mx - S.hi; };
/* how much the first bright column of the step rises above the bright plateau (mean over rows): the edge gain on a noisy picture */
U.edgeGain = g => { const S = U.STEP; let a = 0, b = 0; for (let y = 0; y < S.h; y++) { a += g.d[y * S.w + S.x]; b += g.d[y * S.w + S.x + 40]; } return (a - b) / S.h; };
/* Laplacian sharpening g = f − ∇²f (page 7.2) for comparison: fine noise grows √29 ≈ 5.39 times */
U.lapSharp = img => { const L = IP.Laplacian(img, 1), o = IP.img(img.w, img.h); for (let i = 0; i < o.d.length; i++) o.d[i] = Math.max(0, Math.min(255, img.d[i] - L.f[i])); return o; };
U.LAPGAIN = Math.sqrt(29);
})(typeof window !== 'undefined' ? window : globalThis);
