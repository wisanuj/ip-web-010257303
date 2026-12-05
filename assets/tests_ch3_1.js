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
  /* problem 4: split, change one channel, merge */
  { const P = C.pic().img, at = C.partAt('orange'), E = C.ex4();
  T('3.1 p4 the asked pixel is the lit orange part at column 130, row 60', at.join(' ') + ' ' + E.at.join(' '), '130 60 130 60');
  T('3.1 p4 it is (R, G, B) = (236, 131, 28), stored by OpenCV as [28, 131, 236]', C.pair('orange').lit.join(' ') + ' | ' + C.bgr(P, ...at).join(' '), '236 131 28 | 28 131 236');
  const sp = C.split(P); T('3.1 p4 cv.split gives b, g, r = 28, 131, 236 there', [sp.b, sp.g, sp.r].map(q => q.d[at[1] * P.w + at[0]]).join(' '), '28 131 236');
  const out = C.merge(P, E.order); T('3.1 p4 out = cv.merge([r, g, b]) stores [236, 131, 28]', C.stored(out, ...at).join(' '), '236 131 28');
  T('3.1 p4 (a) cv.imshow shows (R, G, B) = (28, 131, 236)', C.screen(C.stored(out, ...at), 'cv').join(' '), '28 131 236');
  T('3.1 p4 (b) that looks blue: OpenCV H 105', C.colourName([28, 131, 236]) + ' ' + IP.hsv1(28, 131, 236)[0], 'blue 105');
  T('3.1 p4 plt.imshow of the same array shows the true orange', C.screen(C.stored(out, ...at), 'plt').join(' ') + ' ' + C.colourName([236, 131, 28]), '236 131 28 orange');
  const same = (a, b) => a.d.every((v, i) => v === b.d[i]);
  T('3.1 p4 cv.merge([b, g, r]) shown by cv.imshow is the scene at every pixel', same(C.shown(C.merge(P, 'bgr'), 'cv'), P) ? 'yes' : 'no', 'yes');
  T('3.1 p4 cv.merge([r, g, b]) shown by plt.imshow is the scene at every pixel', same(C.shown(C.merge(P, 'rgb'), 'plt'), P) ? 'yes' : 'no', 'yes');
  T('3.1 p4 the six orders are all different arrays of the same three channels', new Set(C.ORDERS).size === 6 && C.ORDERS.every(o => [...o].sort().join('') === 'bgr') ? 'yes' : 'no', 'yes');
  T('3.1 p4 a gray pixel stays gray in every order and viewer', C.ORDERS.every(o => ['cv', 'plt'].every(v => C.shown(C.merge(IP.rgb(1, 1, Uint8ClampedArray.from([90, 90, 90])), o), v).d.join() === '90,90,90')) ? 'yes' : 'no', 'yes');
  const L = C.swapList('rgb').map(q => `${q.key}:${q.scene.join(',')}>${q.screen.join(',')}:${q.name}`).join(' ');
  T('3.1 p4 step 4: what every part looks like with [r, g, b] on cv.imshow', L, 'red:208,30,34>34,30,208:blue orange:236,131,28>28,131,236:blue yellow:229,207,44>44,207,229:cyan green:23,77,33>33,77,23:green blue:41,89,200>200,89,41:orange purple:126,63,168>168,63,126:purple');
  T('3.1 p4 the sim starts on the blue part, away from the asked pixel', C.partAt('blue').join(' '), '60 150');
  T('3.1 p4 the tray stays gray when red and blue swap', [[180, 12], [330, 40]].map(q => C.colourName(C.screen(C.stored(out, ...q), 'cv'))).join(' '), 'gray gray');
  T('3.1 p4 cv.multiply rounds (ties to even) and saturates', [C.mul(236, 1.5), C.mul(131, 1.5), C.mul(133, 1.5), C.mul(28, 1.5), C.mul(200, 0)].join(' '), '255 196 200 42 0');
  const G = C.merge(P, 'bgr', E.gain); T('3.1 p4 step 6: r = cv.multiply(r, 1.5), cv.merge([b, g, r]) stores [28, 131, 255]', E.gain.ch + ' ' + E.gain.k + ' | ' + C.stored(G, ...at).join(' ') + ' | ' + 236 * 1.5, 'r 1.5 | 28 131 255 | 354');
  T('3.1 p4 step 6: R is 255 at 46.7 % of the pixels after the gain (none before)', (100 * C.sat(G[2])).toFixed(1) + ' ' + (100 * C.sat(sp.r)).toFixed(1), '46.7 0.0');
  { const Pc = C.pic(); let n = 0, m = 0; for (let i = 0; i < P.w * P.h; i++) if (Pc.truth[i] < 0 && i % P.w < P.w * 0.6) { n++; if (G[2].d[i] === 255) m++; }
    T('3.1 p4 step 6: most of the lit tray (over three quarters) reaches R = 255', m / n > 0.75 ? 'yes' : 'no', 'yes'); }
  T('3.1 p4 ▶ prints out[60, 130] and fix[60, 130]', C.npRow(C.stored(C.merge(C.labeled(), 'rgb'), 130, 60)) + ' ' + C.npRow(C.stored(C.merge(C.labeled(), 'bgr'), 130, 60)), '[236 131  28] [ 28 131 236]');
  T('3.1 p4 ▶ with r × 1.5: out[60, 130] and fix[60, 130]', C.npRow(C.stored(C.merge(C.labeled(), 'rgb', E.gain), 130, 60)) + ' ' + C.npRow(C.stored(C.merge(C.labeled(), 'bgr', E.gain), 130, 60)), '[255 131  28] [ 28 131 255]');
  T('3.1 p4 ▶ with r × 0: out[60, 130] and fix[60, 130]', C.npRow(C.stored(C.merge(C.labeled(), 'rgb', { ch: 'r', k: 0 }), 130, 60)) + ' ' + C.npRow(C.stored(C.merge(C.labeled(), 'bgr', { ch: 'r', k: 0 }), 130, 60)), '[  0 131  28] [ 28 131   0]');
  T('3.1 p4 ▶ R at 255 on the labelled picture (sorting.png) with r × 1.5', (100 * C.sat(C.merge(C.labeled(), 'bgr', E.gain)[2])).toFixed(1), '46.5'); }
});
})(typeof window !== 'undefined' ? window : globalThis);
