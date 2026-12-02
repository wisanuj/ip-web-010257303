/* tests_ch6_1.js — tests of page 6.1 (ch6_1.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, V = global.CH6.conv;
  const g = V.at(V.F, 'gauss', 2, 3), b = V.at(V.F, 'box', 2, 3);
  T('6.1 Gaussian at (2, 3): window rows 10 80 80 / 80 200 200 / 200 250 200', g.win.map(r => r.join(' ')).join(' / '), '10 80 80 / 80 200 200 / 200 250 200');
  T('6.1 Gaussian at (2, 3): products add up to 2510', g.sum, 2510, 0); T('6.1 … 2510 / 16 = 156.875 → 157', g.out, 157, 0);
  T('6.1 box at (2, 3): 1300 / 9 = 144.4 → 144', b.sum * 1000 + b.out, 1300144, 0);
  T('6.1 the hand value equals cv.filter2D on the whole picture', V.out('gauss')[2][3], 157, 0);
  T('6.1 every hand value equals cv.filter2D (4 kernels, 36 pixels, reflect101)', Object.keys(V.KERNELS).every(n => { const O = V.out(n); return V.F.every((row, r) => row.every((_, c) => V.at(V.F, n, r, c).out === O[r][c])); }) ? 'yes' : 'no', 'yes');
  T('6.1 sharpen clips: the blob centre 5·250 − 4·200 = 450 → 255', V.at(V.F, 'sharp', 3, 3).out, 255, 0);
  T('6.1 sharpen clips below too: at (2, 2) 5·80 − (10 + 200 + 10 + 200) = −20 → 0', V.at(V.F, 'sharp', 2, 2).out, 0, 0);
  const sk = V.shiftKernel(6), BD = IP.synth.board();
  T('6.1 shift kernel 13 × 13 with its 1 six columns right of the centre', sk.length * 100 + sk[6].indexOf(1), 1312, 0);
  T('6.1 cv.filter2D (correlation) moves the picture LEFT by 6', V.moved(BD, IP.filter2D(BD, sk)), -6, 0);
  T('6.1 convolution (kernel flipped) moves it RIGHT by 6', V.moved(BD, IP.conv2D(BD, sk)), 6, 0);
  T('6.1 an impulse through the not-symmetric kernel: correlation gives it turned half a turn', IP.filterF(V.impulse(3, 45), V.K('odd'), 'constant').map(Math.round).join(' '), '9 8 7 6 5 4 3 2 1');
  const rc = V.rowBox('constant'), rr = V.rowBox('replicate'), rf = V.rowBox('reflect101');
  T('6.1 row [10 20 60], constant: padded 0 10 20 60 0, first output 30/3 = 10', rc.pad.join(' ') + ' → ' + rc.out[0], '0 10 20 60 0 → 10');
  T('6.1 … replicate: 10 10 20 60 60, 40/3 = 13.3 → 13', rr.pad.join(' ') + ' → ' + rr.out[0], '10 10 20 60 60 → 13');
  T('6.1 … reflect101: 20 10 20 60 20, 50/3 = 16.7 → 17', rf.pad.join(' ') + ' → ' + rf.out[0], '20 10 20 60 20 → 17');
  T('6.1 sizes: 220 × 320 with a 7 × 7 kernel: valid 214 × 314, full 226 × 326', (s => s.valid.join('×') + ' ' + s.full.join('×'))(V.sizes(220, 320, 7)), '214×314 226×326');
  T('6.1 a big box with a constant (zero) border darkens the edge of the board', V.edgeMean(IP.blur(BD, 31, 31, 'constant')) < V.edgeMean(IP.blur(BD, 31, 31, 'reflect101')) - 20 ? 'yes' : 'no', 'yes');
});
})(typeof window !== 'undefined' ? window : globalThis);
