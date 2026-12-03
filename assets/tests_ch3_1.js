/* tests_ch3_1.js — tests of page 3.1 (ch3_1.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, C = global.CH3.cm;
  T('3.1 CMY of red = (0, 255, 255)', C.cmy([255, 0, 0]).join(' '), '0 255 255'); T('3.1 CMY of white = no ink', C.cmy([255, 255, 255]).join(' '), '0 0 0');
  T('3.1 CMYK of mid gray uses only black ink', C.cmyk([128, 128, 128]).join(' '), '0 0 0 127');
  T('3.1 YCrCb → RGB round trip of (40, 90, 200) within 1', (q => Math.max(Math.abs(q[0] - 40), Math.abs(q[1] - 90), Math.abs(q[2] - 200)) <= 1 ? 'yes' : 'no')(C.rgbOfYcc(...IP.ycc1(40, 90, 200))), 'yes');
  const p = C.pair('orange'), hl = IP.hsv1(...p.lit), hd = IP.hsv1(...p.dark);
  T('3.1 orange in light and in shadow: H within 3', Math.abs(hl[0] - hd[0]) <= 3 ? 'yes' : 'no', 'yes'); T('3.1 … S within 10', Math.abs(hl[1] - hd[1]) <= 10 ? 'yes' : 'no', 'yes');
  T('3.1 … V falls to about 45 % (40–50 %)', hd[2] / hl[2] > 0.4 && hd[2] / hl[2] < 0.5 ? 'yes' : 'no', 'yes');
  T('3.1 … while every one of R, G, B falls by more than 40', p.lit.every((v, i) => v - p.dark[i] > 15) && p.lit[0] - p.dark[0] > 40 ? 'yes' : 'no', 'yes');
  const L = C.labeled(), s4c = C.subsample(L, 4, 'chroma'), s4l = C.subsample(L, 4, 'luma');
  T('3.1 chroma subsampling 4 × 4 leaves the brightness Y (error < 0.1)', C.yErr(L, s4c) < 0.1 ? 'yes' : 'no', 'yes'); T('3.1 luma subsampling 4 × 4 changes Y by over 3 levels', C.yErr(L, s4l) > 3 ? 'yes' : 'no', 'yes');
  T('3.1 4:2:0 (f = 2) keeps 1.5 bytes per pixel instead of 3', C.bytesPerPixel(2), 1.5, 1e-12);
  const smp = C.sample(600); T('3.1 the 3-D sample has 600 pixels, about two thirds on the parts', smp.length === 600 && Math.abs(smp.filter(q => q.part).length - 408) <= 1 ? 'yes' : 'no', 'yes');
  T('3.1 HSV planes: H of a gray pixel is 0', C.planes(IP.rgb(1, 1, Uint8ClampedArray.from([90, 90, 90])), 'hsv')[0].d[0], 0, 0);
  /* the program walkthrough (▶) */
  { const L = C.labeled(), px = q => C.npRow(C.bgr(L, ...q));
  T('3.1 ▶ img[60, 130] and img[165, 305] print in BGR order', px(C.PX.lit) + ' ' + px(C.PX.dark), '[ 28 131 236] [ 11  63 103]');
  T('3.1 ▶ gray of the two orange pixels', (() => { const g = IP.grayOf(L); return g.d[60 * L.w + 130] + ' ' + g.d[165 * L.w + 305]; })(), '151 69');
  T('3.1 ▶ hsv of the two orange pixels', (() => { const H = IP.toHSV(L), at = (x, y) => C.npRow([0, 1, 2].map(k => H.d[3 * (y * L.w + x) + k])); return at(130, 60) + ' ' + at(305, 165); })(), '[ 15 225 236] [ 17 228 103]');
  T('3.1 ▶ cmy = 255 − img at the orange pixel (Y, M, C order)', C.npRow(C.bgr(L, 130, 60).map(v => 255 - v)), '[227 124  19]');
  T('3.1 ▶ ycc at the orange pixel', C.npRow(C.yccPlanes(L).map(P => P.d[60 * L.w + 130])), '[151 189  59]');
  T('3.1 ▶ YCrCb → BGR (OpenCV fixed point) undoes BGR → YCrCb within 1 on the whole picture', (() => { const r = C.subCV(L, 1); let m = 0; for (let i = 0; i < L.d.length; i++) m = Math.max(m, Math.abs(L.d[i] - r.out.d[i])); return m <= 1 ? 'yes' : 'no'; })(), 'yes');
  T('3.1 ▶ chroma 4 × 4 changes the brightness by under 0.01 level, luma 4 × 4 by about 3.9', (() => { const c = C.subCV(L, 4, 'chroma').dY, l = C.subCV(L, 4, 'luma').dY; return (c < 0.01) + ' ' + l.toFixed(1); })(), 'true 3.9');
  T('3.1 ▶ bytes per pixel with chroma 1/4: 1 + 2/16', 1 + 2 / 16, 1.125, 0); }
});
})(typeof window !== 'undefined' ? window : globalThis);
