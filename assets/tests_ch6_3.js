/* tests_ch6_3.js — tests of page 6.3 (ch6_3.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, M = global.CH6.smooth;
  T('6.3 every weight of a 5 × 5 box is 1/25 = 0.04', 1 / 25, 0.04, 1e-12);
  T('6.3 flat 128 with noise σ = 21: measured σ about 21', M.flatStd(1), 21, 0.3);
  T('6.3 a 3 × 3 box averages 9 values: σ/√9 = 21/3 = 7 (measured)', M.flatStd(3), 7, 0.2);
  T('6.3 a 5 × 5 box: σ/√25 = 21/5 = 4.2 (measured)', M.flatStd(5), 4.2, 0.2);
  T('6.3 a Gaussian of the same size leaves more noise than the box (3 × 3)', M.flatStd(3, 'gauss') > M.flatStd(3) + 0.5 ? 'yes' : 'no', 'yes');
  T('6.3 σ = 20 noise: the box with the best PSNR is 3 × 3', M.best(20).n, 3, 0);
  T('6.3 σ = 25 noise: the best box grows to 5 × 5', M.best(25).n, 5, 0);
  T('6.3 a bigger box leaves less noise but costs more detail (3 → 7)', (() => { const a = M.left(20, 3), b = M.left(20, 7); return b.noise < a.noise && b.detail < a.detail ? 'yes' : 'no'; })(), 'yes');
  T('6.3 OpenCV σ for ksize 5 with σ = 0: 1.1', M.sigmaOf(5), 1.1, 1e-12); T('6.3 … for ksize 7: 0.3·(3 − 1) + 0.8 = 1.4', M.sigmaOf(7), 1.4, 1e-12);
  T('6.3 ksize OpenCV picks for σ = 2 with ksize (0, 0): round(13) | 1 = 13', IP.gaussKsize(2), 13, 0);
  T('6.3 the 5-tap kernel (σ = 0): 1 4 6 4 1 / 16', M.k1(5).map(v => v * 16).join(' '), '1 4 6 4 1');
  T('6.3 middle weight 6/16 = 0.375', M.k1(5)[2], 0.375, 1e-12);
  T('6.3 2-D 5 × 5 centre weight = (6/16)² = 36/256 = 0.140625', M.k2(5)[2][2], 0.140625, 1e-12);
  T('6.3 the 2-D weights add up to 1', M.k2(9, 2).flat().reduce((a, b) => a + b, 0), 1, 1e-12);
  T('6.3 separable: a row pass then a column pass equals the 2-D kernel (float)', (() => { const B = M.board(), a = IP.sep(B.d, B.w, B.h, IP.gaussKernel(7, 1.5)), b = IP.filterF(B, M.k2(7, 1.5)); let m = 0; a.forEach((v, i) => { m = Math.max(m, Math.abs(v - b[i])); }); return m < 1e-9 ? 'yes' : 'no'; })(), 'yes');
  T('6.3 multiplications per pixel for 15 × 15: 225 in 2-D, 30 separable', (m => m.full + ' ' + m.sep)(M.mults(15)), '225 30');
  T('6.3 a Gaussian as wide as a 5 × 5 box has σ = √2 = 1.414', M.spread(5), Math.SQRT2, 1e-12);
  T('6.3 σ = 20: Gaussian σ 1.41 beats the 5 × 5 box in PSNR', IP.psnr(M.board(), IP.GaussianBlur(M.noisy(20), 0, 1.41)) > IP.psnr(M.board(), IP.blur(M.noisy(20), 5)) ? 'yes' : 'no', 'yes');
  const line = IP.img(9, 9); for (let y = 0; y < 9; y++) line.d[y * 9 + 4] = 255;
  T('6.3 a 1-px line of 255 through a 5 × 5 box: a flat 51 over 5 columns', Array.from(IP.blur(line, 5).d.slice(36, 45)).join(' '), '0 0 51 51 51 51 51 0 0');
  T('6.3 … through GaussianBlur 5 (σ 1.1): the bell 16 64 96 64 16', Array.from(IP.GaussianBlur(line, 5).d.slice(36, 45)).join(' '), '0 0 16 64 96 64 16 0 0');
  T('6.3 profile row crosses the trace (≥ 150) and the chip edge (< 60)', (p => p.clean[30 - p.x0] >= 150 && p.clean[40 - p.x0] < 60 ? 'yes' : 'no')(M.profile(5, 1.41)), 'yes');
  T('6.3 a dot through a box becomes a square, through a Gaussian a round spot (corner < side)', (d => { const c = 10, at = (im, r, q) => im.d[(c + r) * 21 + c + q]; return at(d.box, 2, 2) === at(d.box, 0, 2) && at(d.gauss, 2, 2) < at(d.gauss, 0, 2) ? 'yes' : 'no'; })(M.dot(5, 1.41)), 'yes');
});
})(typeof window !== 'undefined' ? window : globalThis);
