/* tests_ch6_2.js — tests of page 6.2 (ch6_2.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, N = global.CH6.noise, H = N.hand();
  T('6.2 hand: errors g − f = 4 −4 0 8', H.e.join(' '), '4 -4 0 8');
  T('6.2 hand: MSE = (16 + 16 + 0 + 64) / 4 = 24', H.mse, 24, 1e-12);
  T('6.2 hand: PSNR = 10·log10(255² / 24) = 34.33 dB', H.psnr, 34.3287, 1e-4);
  T('6.2 hand: cv.PSNR gives the same 34.33 dB', H.cv, H.psnr, 1e-9);
  T('6.2 the 2σ rule: a flat 128 with σ = 20 keeps about 95 % within 88…168', (v => v > 0.94 && v < 0.97 ? 'yes' : 'no')(N.within(20, 2)), 'yes');
  T('6.2 … about 68 % within 1σ, 99.7 % within 3σ (to 2 points)', (a => Math.abs(a[0] - 0.683) < 0.02 && Math.abs(a[1] - 0.997) < 0.005 ? 'yes' : 'no')([N.within(20, 1), N.within(20, 3)]), 'yes');
  const f = N.clean(), g20 = N.make('gauss', 20), nh = N.noiseHist(f, g20);
  T('6.2 Gaussian σ 20 on the board: the noise measures mean ≈ 0, σ ≈ 20', Math.abs(nh.mean) < 0.3 && Math.abs(nh.sd - 20) < 0.5 ? 'yes' : 'no', 'yes');
  T('6.2 Gaussian σ 20: PSNR 22.1 dB', IP.psnr(f, g20), 22.13, 0.05);
  T('6.2 PSNR follows MSE: 10·log10(255²/MSE)', IP.psnr(f, g20), 10 * Math.log10(65025 / IP.mse(f, g20)), 1e-6);
  const sp = N.make('sp', 0.1), cnt = N.counts(sp), ch = N.changed(f, sp);
  T('6.2 s&p 0.1 on 320 × 220: about 7040 pixels change (within 4 %)', Math.abs(ch - 7040) < 0.04 * 7040 ? 'yes' : 'no', 'yes');
  T('6.2 … every changed pixel is 0 or 255 (the board has none of either)', cnt.salt + cnt.pepper, ch, 0);
  T('6.2 … about half are salt', Math.abs(cnt.salt / ch - 0.5) < 0.03 ? 'yes' : 'no', 'yes');
  T('6.2 s&p 0.1 hurts PSNR more than Gaussian σ 20 (15.5 dB vs 22.1 dB)', IP.psnr(f, sp) < IP.psnr(f, g20) - 5 ? 'yes' : 'no', 'yes');
  const sk = N.make('speckle', 0.2); let d1 = [], d2 = []; for (let i = 0; i < f.d.length; i++) { const e = sk.d[i] - f.d[i]; if (f.d[i] < 60) d1.push(e); else if (f.d[i] > 150) d2.push(e); }
  const sd = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
  T('6.2 speckle is stronger on bright pixels (σ of the noise: bright > 3 × dark)', sd(d2) > 3 * sd(d1) ? 'yes' : 'no', 'yes');
  T('6.2 GaussianBlur 5 raises PSNR at σ 20 (22.1 → 27.6 dB)', IP.psnr(f, IP.GaussianBlur(g20, 5)), 27.58, 0.05);
  T('6.2 … but lowers it at σ 5 (34.1 → 28.8 dB): the blur removes real detail too', IP.psnr(f, IP.GaussianBlur(N.make('gauss', 5), 5)) < IP.psnr(f, N.make('gauss', 5)) ? 'yes' : 'no', 'yes');
  T('6.2 s&p 0.1: medianBlur 3 beats GaussianBlur 5 (27.5 vs 24.2 dB)', IP.psnr(f, IP.medianBlur(sp, 3)) > IP.psnr(f, IP.GaussianBlur(sp, 5)) + 2 ? 'yes' : 'no', 'yes');
  const cb = N.castBias(20);
  T('6.2 truncating (np.array(x*255, dtype=uint8)) drops the mean by about half a level', cb.round - cb.trunc, 0.5, 0.05);
  T('6.2 rounding keeps the mean (within 0.1 of the clean picture)', Math.abs(cb.round - cb.clean) < 0.1 ? 'yes' : 'no', 'yes');
});
})(typeof window !== 'undefined' ? window : globalThis);
