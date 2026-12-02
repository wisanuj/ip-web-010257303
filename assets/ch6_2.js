/* ch6_2.js — the numbers and pictures of page 6.2 (noise, MSE and PSNR). Loads in deno too: no DOM at load time.
   CH6.noise.make(kind, amount): the circuit board with Gaussian (σ in gray levels), salt & pepper (amount 0…1) or speckle (σ relative) noise.
   noiseHist(a, b): the histogram of the noise g − f (integers −255…255), with its mean and standard deviation.
   within(σ, k): the share of a flat 128 picture that stays within 128 ± kσ. counts(): pixels at 0 and 255. hand(): the 2 × 2 MSE/PSNR example.
   curve(kind, values): PSNR of the noisy picture and after cv.GaussianBlur 5 / cv.medianBlur 3. castBias(σ): what truncating instead of rounding costs. */
(function (global) {
'use strict';
const CH = global.CH6 = global.CH6 || {};
const IP = global.IP;
const N = CH.noise = {};

let CLEAN = null;
N.clean = () => CLEAN || (CLEAN = IP.synth.board());
/* a flat gray picture (for the 68–95–99.7 question) */
N.flat = (v = 128, w = 320, h = 220) => { const im = IP.img(w, h); im.d.fill(v); return im; };
/* the noisy picture: kind 'gauss' (σ in gray levels), 'sp' (amount 0…1, half salt), 'speckle' (σ relative: g = f + f·n) */
N.make = (kind, amt, src) => { const f = src || N.clean(); return kind === 'sp' ? IP.noise.sp(f, amt) : kind === 'speckle' ? IP.noise.speckle(f, amt) : IP.noise.gauss(f, amt); };
/* the noise g − f as numbers: histogram over −255…255 (index v + 255), mean, standard deviation, share within ± lim */
N.noiseHist = (a, b) => { const H = new Uint32Array(511); let s = 0, s2 = 0; const n = a.d.length;
  for (let i = 0; i < n; i++) { const d = b.d[i] - a.d[i]; H[d + 255]++; s += d; s2 += d * d; } const mean = s / n; return { H, mean, sd: Math.sqrt(s2 / n - mean * mean), n }; };
N.share = (a, b, lo, hi) => { let k = 0; for (let i = 0; i < a.d.length; i++) { const v = b.d[i]; if (v >= lo && v <= hi) k++; } return k / a.d.length; };
/* a flat 128 with Gaussian noise σ: the share of pixels within 128 ± kσ (the normal curve: 68.3 %, 95.4 %, 99.7 %) */
N.within = (sigma, k = 2) => { const f = N.flat(), g = IP.noise.gauss(f, sigma); return N.share(f, g, 128 - k * sigma, 128 + k * sigma); };
N.NORMAL = { 1: 0.6827, 2: 0.9545, 3: 0.9973 };
/* salt & pepper bookkeeping */
N.counts = im => { let z = 0, f = 0; for (const v of im.d) { if (v === 0) z++; else if (v === 255) f++; } return { pepper: z, salt: f }; };
N.changed = (a, b) => { let k = 0; for (let i = 0; i < a.d.length; i++) if (a.d[i] !== b.d[i]) k++; return k; };
/* the hand example: a clean 2 × 2 of 100 and its noisy copy */
N.HAND = { f: [[100, 100], [100, 100]], g: [[104, 96], [100, 108]] };
N.hand = () => { const e = N.HAND.g.flat().map((v, i) => v - N.HAND.f.flat()[i]), sq = e.map(x => x * x), mse = sq.reduce((a, b) => a + b, 0) / sq.length;
  return { e, sq, mse, rmse: Math.sqrt(mse), psnr: 10 * Math.log10(255 * 255 / mse), cv: IP.psnr(IP.fromRows(N.HAND.f), IP.fromRows(N.HAND.g)) }; };
/* PSNR against the amount of noise: the noisy picture, after cv.GaussianBlur 5 and after cv.medianBlur 3 */
const CUR = {};
N.RANGE = { gauss: [0, 50, 2.5], sp: [0, 0.3, 0.015], speckle: [0, 0.5, 0.025] };
N.curve = kind => { if (CUR[kind]) return CUR[kind]; const [a, b, st] = N.RANGE[kind], f = N.clean(), out = [];
  for (let x = a; x <= b + 1e-9; x += st) { const v = +x.toFixed(4); if (v === 0) { out.push({ v, noisy: null, gb: IP.psnr(f, IP.GaussianBlur(f, 5)), md: IP.psnr(f, IP.medianBlur(f, 3)) }); continue; }
    const g = N.make(kind, v); out.push({ v, noisy: IP.psnr(f, g), gb: IP.psnr(f, IP.GaussianBlur(g, 5)), md: IP.psnr(f, IP.medianBlur(g, 3)) }); }
  return (CUR[kind] = out); };
/* the notebook's cast: skimage works in 0…1 floats, then np.array(x*255, dtype='uint8') TRUNCATES. For Gaussian noise this drops every value by a
   fraction of a level (about 0.5 on average); rounding first (or skimage.img_as_ubyte) does not. Returns the means of the clean picture, the truncated and
   the rounded noisy pictures (same noise). */
N.castBias = (sigma, seed = 5) => { const f = N.clean(), rnd = IP.rng(seed); let st = 0, sr = 0, s0 = 0; const n = f.d.length;
  for (let i = 0; i < n; i++) { const x = Math.min(1, Math.max(0, f.d[i] / 255 + sigma / 255 * IP.gauss(rnd))) * 255; st += Math.trunc(x); sr += Math.round(x); s0 += f.d[i]; }
  return { clean: s0 / n, trunc: st / n, round: sr / n }; };
})(typeof window !== 'undefined' ? window : globalThis);
