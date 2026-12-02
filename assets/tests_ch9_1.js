/* tests_ch9_1.js — the numbers of page 9.1 (the degradation model g = h ⋆ f + η) */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, L = global.CH9.deg, B = L.board();
  const m = (Lk, th, sigma = 0) => ({ type: 'motion', L: Lk, th, sigma }), dk = (R, sigma = 0) => ({ type: 'disk', R, sigma });
  /* problem 1: a step under a 1 × 5 motion blur */
  const g = L.rowBlur(L.ROW, 5);
  T('9.1: step 40 | 200 under a 1 × 5 motion blur: g(2) … g(5)', g.slice(2, 6).join(','), '72,104,136,168');
  T('9.1: … the far ends stay 40 and 200', [g[0], g[1], g[6], g[7]].join(','), '40,40,200,200');
  T('9.1: … L − 1 = 4 pixels lie between 40 and 200', L.between(g, 40, 200), 4, 0);
  T('9.1: the asked answers', [L.ASK1.g3, L.ASK1.g4, L.ASK1.between].join(','), [g[3], g[4], L.between(g, 40, 200)].join(','));
  T('9.1: on the board, row 58: 4 pixels of the ramp at the chip\'s right edge (L 5, 0°)', L.edgeRamp(m(5, 0)), 4, 0);
  T('9.1: … the ramp values 55.2, 65.0, 76.4, 90.2', L.row(L.blur(m(5, 0))).slice(28, 32).map(v => v.toFixed(1)).join(','), '55.2,65.0,76.4,90.2');
  T('9.1: … a motion along the edge (90°) leaves it sharp', L.edgeRamp(m(5, 90)), 0, 0);
  T('9.1: every PSF sums to 1', [m(5, 0), m(9, 30), m(31, 135), dk(2), dk(7)].every(s => Math.abs(L.psf(s).flat().reduce((a, b) => a + b, 0) - 1) < 1e-12) ? 'yes' : 'no', 'yes');
  T('9.1: PSNR of the blurred board (L 5, 0°): 29.61 dB; with noise σ 10: 25.81 dB', [IP.psnr(B, L.degrade(m(5, 0)).g8), IP.psnr(B, L.degrade(m(5, 0, 10)).g8)].map(v => v.toFixed(2)).join(','), '29.61,25.81');
  /* problem 2: zeros of the OTF */
  const r5 = L.Hrow(m(5, 0));
  T('9.1: |H| of a 1 × 5 motion blur on 320 columns is 0 at 64 and 128 from the centre', Math.max(r5[64], r5[128]), 0, 1e-12);
  T('9.1: … and follows sin(πLv/N) / (L sin(πv/N)) (v = 32)', r5[32], Math.abs(L.Hbox(5, 32)), 1e-12);
  T('9.1: the asked first zero = N / L = 64', L.spacing(5), L.ASK2.zero, 1e-12);
  T('9.1: lines 35.6 columns apart → L = 320 / 35.6 = 9', Math.round(320 / 35.6), L.ASK2.Lback, 0);
  T('9.1: L 9: spacing 35.56, smallest |H| 0.0017 (no exact zero)', L.spacing(9).toFixed(2) + ' ' + L.minH(m(9, 0)).toFixed(4), '35.56 0.0017');
  T('9.1: … the first minimum along the row at v = 36', L.firstMin(L.Hrow(m(9, 0))), 36, 0);
  T('9.1: a 90° motion puts the zeros on the column: M / L = 44 rows for L 5', L.Hcol(m(5, 90))[44], 0, 1e-12);
  T('9.1: defocus R 4: first dark ring at v = 50 along the row, u = 35 along the column (0.61N/R = 48.8, 33.5)', L.firstMin(L.Hrow(dk(4))) + ' ' + L.firstMin(L.Hcol(dk(4))), '50 35');
  /* problem 3: a point gives the PSF, a flat patch gives the noise */
  T('9.1: the streak of a 255 dot under the 1 × 5 motion: five pixels of 51', L.streak(m(5, 0)).join(','), '51,51,51,51,51');
  const z = L.around(L.degrade(m(5, 0), L.tgt()).g8, 9);
  T('9.1: … on the blurred target: the middle row 0 0 51 51 51 51 51 0 0 and nothing else', z[4].join(' ') + ' | ' + z.flat().filter(v => v).length, '0 0 51 51 51 51 51 0 0 | 5');
  const zd = L.around(L.degrade(dk(2), L.tgt()).g8, 7);
  T('9.1: defocus R 2: a small disc of 13 pixels of 255/13 = 19.6 → 20', zd.flat().filter(v => v).length + ' ' + Math.max(...zd.flat()), '13 20');
  T('9.1: noise from the flat patch (chip body 20 × 20): σ 10 → std 9.60 (L 5, 0°)', L.patch(L.degrade(m(5, 0, 10)).g8, L.FLAT.x, L.FLAT.y).std, 9.60, 0.005);
  T('9.1: … with σ 0 the patch keeps 1.21 of its own texture', L.patch(L.degrade(m(5, 0)).g8, L.FLAT.x, L.FLAT.y).std, 1.21, 0.005);
  T('9.1: … a patch across the edge is not flat: std 30.87', L.patch(L.degrade(m(5, 0, 10)).g8, L.EDGEBOX.x, L.EDGEBOX.y).std, 30.87, 0.005);
  T('9.1: the flat patch of the board itself: mean 43.8, std 2.82', (() => { const p = L.patch(B, L.FLAT.x, L.FLAT.y); return p.mean.toFixed(1) + ' ' + p.std.toFixed(2); })(), '43.8 2.82');
  T('9.1: the patch histogram holds all 400 values', L.hist32(L.degrade(m(5, 0, 10)).g8, L.FLAT).reduce((a, b) => a + b, 0), 400, 0);
  /* the program: the circular blur equals cv.filter2D inside, differs at the border */
  const vs = L.vsFilter2D(m(9, 30)); T('9.1: circular blur = cv.filter2D inside the picture (L 9, 30°)', vs.inside, 0, 1e-9); T('9.1: … but not at the border (reflect101 vs wrap)', vs.border > 5 ? 'yes' : 'no', 'yes');
});
})(typeof window !== 'undefined' ? window : globalThis);
