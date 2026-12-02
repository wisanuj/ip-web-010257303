/* ch9_2.js — the numbers and pictures of page 9.2 (restoration when there is only noise: mean, order-statistic and adaptive filters,
   Gonzalez 4e section 5.3). Loads in deno too: no DOM at load time.
   CH9.nf.board: the circuit board (the clean picture f); noisy(kind, …): seeded noise on it (salt only, pepper only, salt & pepper,
   Gaussian, Gaussian + salt & pepper); apply(im, type, k, opt): one filter of IP.REST rounded to uint8 (cached per picture);
   the hand windows of the three problems (SALT, PEP, SORTW, AW3, AW5) and the asked numbers (ASK). */
(function (global) {
'use strict';
const CH = global.CH9 = global.CH9 || {};
const IP = global.IP;
const NF = CH.nf = {};

/* ---------- pictures ---------- */
let BD = null; NF.board = () => BD || (BD = IP.synth.board());
/* noise (seeded, so every visit shows the same picture): kind = 'salt' | 'pepper' | 'sp' (salt & pepper, half each) | 'gauss' | 'mix' (Gaussian, then salt & pepper) */
const NZ = new Map();
NF.SEED = { salt: 21, pepper: 21, sp: 7, gauss: 31, mixS: 32 };
NF.noisy = (kind, amount = 0.1, sigma = 10) => { const key = `${kind}|${amount}|${sigma}`; if (NZ.has(key)) return NZ.get(key); const B = NF.board(); let im;
  if (kind === 'salt') im = IP.noise.sp(B, amount, NF.SEED.salt, 1);
  else if (kind === 'pepper') im = IP.noise.sp(B, amount, NF.SEED.pepper, 0);
  else if (kind === 'sp') im = IP.noise.sp(B, amount, NF.SEED.sp);
  else if (kind === 'gauss') im = IP.noise.gauss(B, sigma, NF.SEED.gauss);
  else im = IP.noise.sp(IP.noise.gauss(B, sigma, NF.SEED.gauss), amount, NF.SEED.mixS);
  if (NZ.size > 40) NZ.clear(); NZ.set(key, im); return im; };

/* ---------- the filters ---------- */
/* a filter of Gonzalez 5.3 on a picture, k × k, reflect101 border, rounded to uint8 (np.uint8(np.clip(np.round(x), 0, 255))); cached per picture */
const FC = new WeakMap();
NF.apply = (im, type, k = 3, o = {}) => { let m = FC.get(im); if (!m) { m = new Map(); FC.set(im, m); } const key = `${type}|${k}|${o.Q ?? ''}|${o.d ?? ''}`;
  if (m.has(key)) return m.get(key); const out = IP.roundU8(IP.restore(im, k, type, o)); if (m.size > 60) m.clear(); m.set(key, out); return out; };
NF.local = (im, k, varN) => { let m = FC.get(im); if (!m) { m = new Map(); FC.set(im, m); } const key = `local|${k}|${varN}`; if (m.has(key)) return m.get(key);
  const out = IP.roundU8(IP.adaptLocal(im, k, varN)); m.set(key, out); return out; };
NF.amed = (im, Smax) => { let m = FC.get(im); if (!m) { m = new Map(); FC.set(im, m); } const key = `amed|${Smax}`; if (m.has(key)) return m.get(key);
  const r = IP.adaptMedian(im, Smax); m.set(key, r); return r; };
NF.median = (im, k) => { let m = FC.get(im); if (!m) { m = new Map(); FC.set(im, m); } const key = `cvmed|${k}`; if (m.has(key)) return m.get(key); const r = IP.medianBlur(im, k); m.set(key, r); return r; };
NF.psnr = im => IP.psnr(NF.board(), im);
/* the value of each filter on one window (an array of k² numbers) */
NF.at = (w, type, o = {}) => IP.REST[type](w, o);
/* the names of the filters (th, en) and their Python one-liners over the windows w (axis=(2, 3)) */
NF.NAMES = {
  arith: ['ค่าเฉลี่ยเลขคณิต', 'arithmetic mean'], geo: ['ค่าเฉลี่ยเรขาคณิต', 'geometric mean'], harm: ['ค่าเฉลี่ยฮาร์มอนิก', 'harmonic mean'],
  contra: ['contraharmonic', 'contraharmonic'], median: ['median', 'median'], max: ['max', 'max'], min: ['min', 'min'], mid: ['midpoint', 'midpoint'],
  alpha: ['alpha-trimmed', 'alpha-trimmed'] };
NF.py = (type, o = {}) => ({
  arith: 'w.mean(axis=(2, 3))',
  geo: 'np.exp(np.log(w).mean(axis=(2, 3)))',
  harm: 'k * k / (1 / w).sum(axis=(2, 3))',
  contra: `np.nan_to_num((w**(Q + 1)).sum(axis=(2, 3)) / (w**Q).sum(axis=(2, 3)))`,
  median: 'np.median(w, axis=(2, 3))',
  max: 'w.max(axis=(2, 3))', min: 'w.min(axis=(2, 3))',
  mid: '(w.max(axis=(2, 3)) + w.min(axis=(2, 3))) / 2',
  alpha: `np.sort(w.reshape(M, N, -1), axis=2)[:, :, d // 2 : k * k - d // 2].mean(axis=2)` }[type]);

/* ---------- the hand windows ---------- */
/* problem 1: eight 100s and one salt (255) or pepper (0) in the middle */
NF.SALT = [[100, 100, 100], [100, 255, 100], [100, 100, 100]];
NF.PEP = [[100, 100, 100], [100, 0, 100], [100, 100, 100]];
/* problem 2: a window with Gaussian-like values and one pepper and one salt (window order, row by row) */
NF.SORTW = [[100, 0, 98], [255, 102, 95], [104, 92, 108]];
/* problem 3: the adaptive median at the centre of a 5 × 5 window whose inner 3 × 3 is mostly pepper */
NF.AW5 = [[110, 0, 113, 255, 116], [117, 0, 0, 255, 121], [123, 0, 125, 0, 0], [124, 255, 0, 0, 126], [127, 129, 131, 132, 134]];
NF.AW3 = NF.AW5.slice(1, 4).map(r => r.slice(1, 4));
/* the adaptive median on one window (as rows, odd size, the centre is z_xy), levels A and B, with what each window size saw */
NF.amedSteps = (rows, Smax) => { const n = rows.length, c = n >> 1, z = rows[c][c], seen = [];
  for (let k = 3; k <= Math.min(Smax, n); k += 2) { const r = k >> 1, w = []; for (let j = c - r; j <= c + r; j++) for (let i = c - r; i <= c + r; i++) w.push(rows[j][i]);
    const s = w.slice().sort((a, b) => a - b), mn = s[0], mx = s[s.length - 1], med = s[s.length >> 1], A = mn < med && med < mx; seen.push({ k, mn, med, mx, A });
    if (A) { const B = mn < z && z < mx; return { z, seen, out: B ? z : med, B, k }; } }
  const L = seen[seen.length - 1]; return { z, seen, out: L.med, B: null, k: null }; };
/* problem 3 (a): the adaptive local noise-reduction filter on given numbers */
NF.localAt = (g, m, varL, varN) => g - Math.min(1, varN / Math.max(varL, 1e-12)) * (g - m);
NF.LOCAL = { g: 120, m: 100, varL: 400, varN: 100 };

/* the asked answers */
NF.ASK = {
  p1: { arith: 1055 / 9, harm: IP.REST.harm(NF.SALT.flat()), contra: IP.REST.contra(NF.SALT.flat(), { Q: -1.5 }) },   /* 117.22, 107.24, 104.62 */
  p2: { alpha: IP.REST.alpha(NF.SORTW.flat(), { d: 2 }), median: IP.REST.median(NF.SORTW.flat()) },                       /* 99.86, 100 */
  p3: { local: NF.localAt(120, 100, 400, 100), amed: 125, k: 5 } };
/* the board row used for the edge profiles (through chip U1 and the resistor pads, as on page 8.4) */
NF.ROW = 60;
NF.row = (im, r = NF.ROW) => Array.from(im.d.subarray(r * im.w, (r + 1) * im.w));
/* a picture of the window size the adaptive median needed at each pixel, over the result: 3 as it is, 5 blue, 7 orange, 9 and more red,
   none (S_max passed, z_med of the biggest window) magenta */
NF.sizeView = (out, size, Smax) => { const o = IP.rgb(out.w, out.h), col = { 5: [40, 120, 255], 7: [255, 150, 0], 9: [230, 40, 40], 11: [230, 40, 40], none: [230, 0, 200] };
  for (let i = 0; i < out.d.length; i++) { const v = out.d[i], s = size[i], c = s === 3 ? null : s > Smax ? col.none : col[s] || col[9];
    if (!c) { o.d[3 * i] = o.d[3 * i + 1] = o.d[3 * i + 2] = v; } else { o.d[3 * i] = c[0]; o.d[3 * i + 1] = c[1]; o.d[3 * i + 2] = c[2]; } }
  return o; };
NF.sizeCount = (size, Smax) => { const c = {}; size.forEach(v => { const k = v > Smax ? 'none' : v; c[k] = (c[k] || 0) + 1; }); return c; };
})(typeof window !== 'undefined' ? window : globalThis);
