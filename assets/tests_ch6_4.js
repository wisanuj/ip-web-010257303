/* tests_ch6_4.js — tests of page 6.4 (ch6_4.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, N = global.CH6.nl;
  T('6.4 the window sorted: 0 10 11 11 12 12 13 14 255', N.sorted(N.W).join(' '), '0 10 11 11 12 12 13 14 255');
  T('6.4 its median (5th of 9) is 12', N.median(N.W), 12, 0);
  T('6.4 its mean: 338 / 9 = 37.6 → 38', N.sum(N.W) * 100 + Math.round(N.mean(N.W)), 33838, 0);
  T('6.4 the median equals cv.medianBlur at the window centre', IP.medianBlur(IP.fromRows(N.W), 3).d[4], 12, 0);
  T('6.4 the intro figure uses another window: median 22, mean 406/9 ≈ 45', N.median(N.FIG) * 1000 + N.sum(N.FIG), 22406, 0);
  T('6.4 ranks put every value at its sorted place', N.ranks([5, 1, 5, 0]).join(' '), '2 1 3 0');
  T('6.4 a salt dot on a flat 100: a 3 × 3 box makes nine pixels of (800 + 255)/9 = 117.2 → 117', (() => { const f = IP.img(7, 7); f.d.fill(100); f.d[24] = 255; const b = IP.blur(f, 3); return [16, 24, 32].map(i => b.d[i]).join(' ') + ' / ' + b.d[8]; })(), '117 117 117 / 100');
  T('6.4 … the median removes it', (() => { const f = IP.img(7, 7); f.d.fill(100); f.d[24] = 255; return Math.max(...IP.medianBlur(f, 3).d); })(), 100, 0);
  T('6.4 a 3 × 3 median survives up to 4 noise pixels', N.maxNoise(3), 4, 0);
  const C = N.compare(0.1);
  T('6.4 salt & pepper 10 %: median 3 × 3 beats the box by more than 3 dB', C.med3.psnr > C.box3.psnr + 3 ? 'yes' : 'no', 'yes');
  T('6.4 … and beats the Gaussian 5 × 5', C.med3.psnr > C.gauss5.psnr ? 'yes' : 'no', 'yes');
  T('6.4 … PSNR noisy 15.5, box 23.1, Gaussian 24.2, median 27.5 dB', [C.none, C.box3, C.gauss5, C.med3].map(x => x.psnr.toFixed(1)).join(' '), '15.5 23.1 24.2 27.5');
  T('6.4 at 20 % noise the median 5 × 5 beats the 3 × 3', (() => { const D = N.compare(0.2); return D.med5.psnr > D.med3.psnr ? 'yes' : 'no'; })(), 'yes');
  const w = N.w1(1, 100, 50, 3);
  T('6.4 bilateral weight, 1 px away: exp(−1/18) = 0.946', w.ws, 0.946, 0.0005); T('6.4 … value 100 apart, σc 50: exp(−2) = 0.135', w.wr, 0.1353, 0.0005); T('6.4 … together 0.128', w.w, 0.128, 0.0005);
  const BD = N.board(), W9 = N.weights(BD, N.EDGE.row, N.EDGE.col, 9, 50, 3);
  T('6.4 d = 9 gives a round window of radius 4 with 49 pixels', W9.R * 100 + W9.n, 449, 0);
  T('6.4 the weights reproduce cv.bilateralFilter at the edge pixel (within 1)', Math.abs(Math.round(N.bilAt(W9)) - IP.bilateralFilter(BD, 9, 50, 3).d[N.EDGE.row * BD.w + N.EDGE.col]) <= 1 ? 'yes' : 'no', 'yes');
  T('6.4 σc = 20 at the chip edge: a neighbour 4 px away across the edge weighs under 5 % of one 4 px away on the same side', (() => { const r = N.weights(BD, N.EDGE.row, N.EDGE.col, 9, 20, 3).rows[4]; return r[0].w < 0.05 * r[8].w ? 'yes' : 'no'; })(), 'yes');
  const S = N.smooth(15, 5, 30, 3);
  T('6.4 Gaussian noise σ 15: PSNR noisy 24.6, GaussianBlur 5 × 5 28.1, bilateral (5, 30, 3) 30.8 dB', [S.psnr.noisy, S.psnr.gb, S.psnr.bl].map(x => x.toFixed(1)).join(' '), '24.6 28.1 30.8');
  T('6.4 the clean chip edge jumps almost all its height in one pixel', S.jump.clean > 0.95 ? 'yes' : 'no', 'yes');
  T('6.4 GaussianBlur spreads the edge: its largest one-pixel jump is under 40 % of the step', S.jump.gb < 0.4 ? 'yes' : 'no', 'yes');
  T('6.4 the bilateral keeps over 60 % of the step in one pixel', S.jump.bl > 0.6 ? 'yes' : 'no', 'yes');
  T('6.4 a large sigmaColor makes the bilateral behave like a Gaussian (σc 1000: edge jump under 45 %)', N.smooth(15, 5, 1000, 3).jump.bl < 0.45 ? 'yes' : 'no', 'yes');
});
})(typeof window !== 'undefined' ? window : globalThis);
