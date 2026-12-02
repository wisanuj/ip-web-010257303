/* tests_ch8_2.js — page 8.2 (the 2-D DFT: magnitude, phase and properties): the 2 × 2 by hand, the board's spectrum, the rectangle's
   zeros, translation and the phase swap. Runs in tests.html and in deno (assets/run_tests.mjs). */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, D = global.CH8.dft;
  /* problem 1: rows then columns, and the same with np.fft.fft2 */
  const h = D.byHand(D.T22); T('8.2 2 × 2 by hand: rows', JSON.stringify(h.rows), '[[30,-10],[70,-10]]'); T('8.2 2 × 2 by hand: F', JSON.stringify(h.F), JSON.stringify(D.EX.F));
  const z = D.fftSmall(D.T22); T('8.2 2 × 2 with fft2 equals the hand result', z.flat().map(([r, i]) => Math.round(r) + ':' + Math.round(i * 1e9)).join(','), '100:0,-20:0,-40:0,0:0');
  const B = D.board(), s = D.spec(B), dc = s.A.f[(B.h >> 1) * B.w + (B.w >> 1)];
  T('8.2 board: DC after fftshift at (110, 160) = sum of pixels', dc, D.sum(B), 1e-6); T('8.2 board: the sum is 6,571,733', D.sum(B), 6571733, 0);
  T('8.2 board: c = 255 / log(1 + max) = 16.24', 255 / Math.log1p(dc), 16.244, 5e-4);
  const pk = D.peakOff(B); T('8.2 board: next largest |F| at (u, v) = (0, ±1)', `${pk.r - 110} ${Math.abs(pk.c - 160)}`, '0 1'); T('8.2 board: DC / next largest = 29.7', dc / pk.a, 29.7, 0.05);
  T('8.2 board: the next largest shows as level 9 in a linear display', IP.rint(255 * pk.a / dc), 9, 0);
  T('8.2 board: linear display, 1.8 % of pixels brighter than black', D.litShare(B, false), 1.85, 0.01); T('8.2 board: log display, all of them', D.litShare(B, true), 100, 0);
  const srt = Float64Array.from(s.A.f).sort(), med = srt[srt.length >> 1]; T('8.2 board: median |F| ≈ 1,501', med, 1501.3, 0.1); T('8.2 board: median shows as 119 in the log display', IP.rint(255 * Math.log1p(med) / Math.log1p(dc)), 119, 0);
  /* problem 2: the rectangle */
  const r0 = D.rect({ W: 16, H: 32 }); T('8.2 rectangle 16 × 32: 512 white pixels', r0.d.filter(v => v === 255).length, 512, 0); T('8.2 rectangle: |F(0, 0)| = 255 · 16 · 32', D.spec(r0).A.f[64 * 128 + 64], 130560, 1e-6);
  T('8.2 rectangle W = 16: first zero 8 columns right of the centre (column 72)', JSON.stringify(D.firstZero(r0)), '{"col":72,"d":8,"exact":true}');
  T('8.2 rectangle W = 32: first zero at 4', D.firstZero(D.rect({ W: 32, H: 32 })).d, 4, 0); T('8.2 rectangle W = 24 (start): low at 5, not exact', JSON.stringify(D.firstZero(D.rect({ W: 24, H: 40 }))), '{"col":69,"d":5,"exact":false}');
  T('8.2 rectangle: height 32 gives zeros every 4 rows (|F| at row 68, column 64)', D.spec(r0).A.f[68 * 128 + 64], 0, 1e-6);
  const r1 = D.rect({ W: 16, H: 32, dx: 20, dy: -10 }); T('8.2 translation: |F| unchanged', D.magDiff(r0, r1), 0, 1e-6);
  T('8.2 translation: phase at (0, 1) before and after', `${D.phaseAt(r0, 0, 1).toFixed(1)} ${D.phaseAt(r1, 0, 1).toFixed(1)}`, '-178.6 125.2');
  T('8.2 translation: the change is −360° · dx / N (wrapped)', ((D.phaseAt(r1, 0, 1) - D.phaseAt(r0, 0, 1)) % 360 + 540) % 360 - 180, -360 * 20 / 128 + 360 - 360, 1e-6);
  const rt = D.rect({ W: 16, H: 32, ang: 30 }), rt2 = D.rect({ W: 16, H: 32, ang: 30, dx: 10 }); T('8.2 a turned rectangle keeps its area (sum ≈ 255·512)', D.sum(rt) / 255, 512, 2); T('8.2 a turned rectangle moved: |F| unchanged too', D.magDiff(rt, rt2), 0, 1e-6);
  /* problem 3: the phase swap */
  const P = D.parts(), cor = m => { const v = D.show(D.mix(B, P, m), m); return [D.corr(v, B), D.corr(v, P)]; };
  const a = cor('mAphB'), b = cor('mBphA'), ph = cor('phA'), mg = cor('mA');
  T('8.2 |F_A| + phase of B looks like B (r = 0.70)', a[1], 0.696, 0.005); T('… and not like A (r = −0.17)', a[0], -0.170, 0.005); T('8.2 |F_B| + phase of A looks like A (r = 0.68)', b[0], 0.683, 0.005);
  T('8.2 phase of A alone still correlates 0.43 with A', ph[0], 0.434, 0.005); T('8.2 magnitude of A alone: no structure (r = 0.04)', mg[0], 0.039, 0.005);
  T('8.2 the mix keeps the mean of A (DC from A, phase of a positive DC is 0)', IP.describe(D.show(D.mix(B, P, 'mAphB'), 'mAphB')).mean, 93.3, 0.1);
  T('8.2 minmax maps to 0 … 255', (() => { const v = D.minmax(IP.fimg(3, 1, Float64Array.from([-2, 0, 2]))); return Array.from(v.d).join(','); })(), '0,128,255');
});
})(typeof window !== 'undefined' ? window : globalThis);
