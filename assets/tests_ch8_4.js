/* tests_ch8_4.js — page 8.4: highpass filters, high-frequency emphasis and homomorphic filtering (CH8.hp). */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, H = global.CH8.hp;
  /* problem 1: highpass = 1 − lowpass; at D = D0 and at the centre */
  T('8.4 IHPF at D = D0 is 0 (the boundary belongs to the stop band)', H.hpAt('ideal', 30, 30), 0, 0);
  T('8.4 BHPF (n = 2) at D = D0 is 0.5', H.hpAt('butter', 30, 30, 2), 0.5, 1e-12);
  T('8.4 GHPF at D = D0 is 1 − e^(−1/2) = 0.3935', H.hpAt('gauss', 30, 30), 0.3935, 5e-5);
  T('8.4 the asked GHPF value equals AT_D0', H.AT_D0.gauss, 1 - Math.exp(-0.5), 1e-15);
  ['ideal', 'butter', 'gauss'].forEach(ty => T(`8.4 ${ty} highpass is 0 at the centre`, H.hpAt(ty, 0, 30, 2), 0, 1e-15));
  T('8.4 BHPF written as 1 − BLPF equals Gonzalez eq. 4-121, 1 / (1 + (D0/D)^2n), at D = 45', H.hpAt('butter', 45, 30, 2), 1 / (1 + Math.pow(30 / 45, 4)), 1e-12);
  /* with mirrored padding the highpass output's mean is exactly 0; with zeros the border step leaves a small positive mean */
  const B = H.board(), Ss = H.spec('symmetric'), Sz = H.spec(true);
  T('8.4 board mean', H.mean(B), 93.3485, 5e-5);
  ['ideal', 'butter', 'gauss'].forEach(ty => T(`8.4 ${ty} HPF D0 = 30, mirrored padding: mean of g is 0`, H.mean(H.hpf(Ss, ty, 30, 2)), 0, 1e-9));
  T('8.4 GHPF D0 = 30, zero padding: mean of g is about 1.59 (the bright frame)', H.mean(H.hpf(Sz, 'gauss', 30, 2)), 1.5857, 5e-4);
  /* problem 2: high-frequency emphasis k1 = 0.5, k2 = 0.75 */
  const E = H.HFE, g = H.hfe(Ss, E.k1, E.k2, E.D0);
  T('8.4 HFE gain at the centre = k1', H.Hhfe(64, 64, E.k1, E.k2, E.D0).f[32 * 64 + 32], 0.5, 1e-15);
  T('8.4 HFE gain far out → k1 + k2 = 1.25', H.Hhfe(440, 640, E.k1, E.k2, E.D0).f[0], 1.25, 1e-12);
  T('8.4 HFE output mean = k1 × the board mean = 46.67', H.mean(g), 0.5 * H.mean(B), 1e-9);
  T('8.4 HFE output mean, two decimals', Math.round(H.mean(g) * 100) / 100, 46.67, 1e-9);
  T('8.4 HFE with k1 = 1, k2 = 0 returns the picture', (() => { const h = H.hfe(Ss, 1, 0, 30); let e = 0; h.f.forEach((v, i) => { e = Math.max(e, Math.abs(v - B.d[i])); }); return e; })(), 0, 1e-8);
  /* problem 3: homomorphic filtering of the unevenly lit page */
  const P = H.paper(), o0 = H.otsu(P.img), s0 = H.score(o0.bw);
  T('8.4 the page: paper ratio, brightest corner / darkest, about 4', H.ratio(P.img), 3.93, 0.01);
  T('8.4 Otsu on the page as it is: T = 129', o0.T, 129, 0);
  T('8.4 … paper wrongly black 49.4 %', 100 * s0.fake, 49.38, 0.01);
  const h = H.HOMO, r = H.homo(P.img, h.gL, h.gH, h.c, h.D0), o1 = H.otsu(r.out), s1 = H.score(o1.bw);
  T('8.4 homomorphic γL 0.25, γH 2, c 1, D0 15: Otsu T = 85', o1.T, 85, 0);
  T('8.4 … paper wrongly black 4.41 %', 100 * s1.fake, 4.41, 0.01);
  T('8.4 … every ink pixel still found', s1.found, 1, 0);
  T('8.4 … the result spans 0 … 255 (min–max)', IP.describe(r.out).min + ' ' + IP.describe(r.out).max, '0 255');
  const r5 = H.homo(P.img, 0.5, 2, 1, 15);
  T('8.4 γL = 0.5: the paper ratio falls from 3.93 to about 2.05 (√4 = 2 in the model)', H.ratio(r5.g), 2.05, 0.01);
  T('8.4 the model: a ratio of 4 becomes 4^γL: γL 0.5 → 2, γL 0.25 → 1.414', [Math.pow(4, 0.5), Math.pow(4, 0.25)].map(v => v.toFixed(3)).join(' '), '2.000 1.414');
  const rt = H.homo(P.img, 0.1, 1.25, 1, 10), st = H.score(H.otsu(rt.out).bw);
  T('8.4 tuned γL 0.1, γH 1.25, c 1, D0 10: paper wrongly black 0.27 %', 100 * st.fake, 0.27, 0.01);
  const rz = H.homo(P.img, h.gL, h.gH, h.c, h.D0, true), sz = H.score(H.otsu(rz.out).bw);
  T('8.4 zero padding instead of mirrored ruins it: paper wrongly black above 90 %', sz.fake > 0.9 ? 'yes' : 'no', 'yes');
  T('8.4 homomorphic with γL = γH = 1 changes nothing (up to rounding)', (() => { const q = H.homo(P.img, 1, 1, 1, 15); let e = 0; q.g.f.forEach((v, i) => { e = Math.max(e, Math.abs(v - P.img.d[i])); }); return e; })(), 0, 1e-8);
});
})(typeof window !== 'undefined' ? window : globalThis);
