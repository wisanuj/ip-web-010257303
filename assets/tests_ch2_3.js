/* tests_ch2_3.js — tests of page 2.3 (ch2_3.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, S = global.CH2.types, im = S.caps(), g = IP.grayOf(im), at = (a, k) => S.rgbAt(im, a.r, a.c)[k];
  /* the caps picture */
  T('2.3 caps: shape (200, 320, 3)', `${im.h} ${im.w} ${im.c}`, '200 320 3');
  T('2.3 caps: the red cap centre is exactly (220, 40, 40)', S.rgbAt(im, 72, 72).join(' '), '220 40 40');
  T('2.3 caps: the yellow cap centre is exactly (240, 210, 40)', S.rgbAt(im, 148, 118).join(' '), '240 210 40');
  T('2.3 caps: the plain tray is gray (R = G = B)', (c => c[0] === c[1] && c[1] === c[2] ? 'yes' : 'no')(S.rgbAt(im, S.TRAY.r, S.TRAY.c)), 'yes');
  /* colour → gray as cv.cvtColor */
  T('2.3 gray of (200, 100, 50) = 124 (0.299·200 + 0.587·100 + 0.114·50 = 124.2)', S.weighted([200, 100, 50]), 124, 0);
  T('2.3 … on paper 124.2', S.Yexact([200, 100, 50]), 124.2, 1e-9);
  T('2.3 gray of the red cap = 94', g.d[72 * 320 + 72], 94, 0); T('2.3 gray of the yellow cap = 200', g.d[148 * 320 + 118], 200, 0);
  T('2.3 gray of the green cap = 120', g.d[58 * 320 + 172], 120, 0); T('2.3 gray of the blue cap = 84', g.d[104 * 320 + 258], 84, 0);
  T('2.3 gray of pure green 255 = 150 (OpenCV)', S.weighted([0, 255, 0]), 150, 0);
  /* storage */
  T('2.3 bytes of a 640 × 480 colour picture = 921 600', S.bytes(640, 480, 'colour'), 921600, 0);
  T('2.3 caps: colour 192 000 B, gray 64 000 B', S.bytes(320, 200, 'colour') * 1e6 + S.bytes(320, 200, 'gray'), 192000064000, 0);
  T('2.3 binary: 8 000 B packed, 64 000 B as OpenCV keeps it', S.bytes(320, 200, 'binary') * 1e6 + S.bytesCV(320, 200, 'binary'), 8000064000, 0);
  /* layers */
  T('2.3 yellow cap: R and G high, B low', (c => c[0] > 200 && c[1] > 200 && c[2] < 50 ? 'yes' : 'no')(S.rgbAt(im, 148, 118)), 'yes');
  T('2.3 yellow cap: the brightest channel is R', S.brightest([240, 210, 40]).join(''), 'R');
  T('2.3 OpenCV order: channel 0 is B', S.LAYERS.find(l => l.cv === 0).name, 'B');
  T('2.3 the small copy for the 3-D layers is 120 × 75', (s => `${s.w} ${s.h}`)(S.small()), '120 75');
  /* problem 3: mean against weighted */
  const P = k => S.PATCH.find(p => p.key === k).rgb;
  T('2.3 strip: green (0, 200, 0) → 117', S.weighted(P('G')), 117, 0); T('2.3 strip: blue (0, 0, 200) → 23', S.weighted(P('B')), 23, 0); T('2.3 strip: red (200, 0, 0) → 60', S.weighted(P('R')), 60, 0);
  T('2.3 strip: the plain mean gives red, green and blue all 66', ['R', 'G', 'B'].map(k => S.mean(P(k))).join(' '), '66 66 66');
  T('2.3 strip: orange (200, 100, 50) and gray (124, 124, 124) share gray 124', `${S.weighted(P('O'))} ${S.weighted(P('K'))}`, '124 124');
  const st = S.strip(), sg = IP.grayOf(st), sm = S.meanImg(st), b = S.patchBox(1), c0 = (b.y + 10) * S.SW + b.x + 10;
  T('2.3 strip picture: the green patch is 117 weighted, 66 by the mean', sg.d[c0] * 1000 + sm.d[c0], 117066, 0);
  T('2.3 strip: patchOf finds the orange patch', S.patchOf(S.patchBox(4).y + 5, S.patchBox(4).x + 5), 4, 0);
  /* binary: Otsu on the caps' gray sends the yellow cap and the tray to the same white */
  const To = IP.otsu(IP.hist(g)).T, bw = IP.threshold(g, To), yt = S.yellowTray();
  T('2.3 Otsu on the caps = 129', To, 129, 0);
  T('2.3 at Otsu T the yellow cap and the tray are both white', `${bw.d[148 * 320 + 118]} ${bw.d[S.TRAY.r * 320 + S.TRAY.c]}`, '255 255');
  T('2.3 … while the red, green and blue caps are black', ['red', 'green', 'blue'].map(k => bw.d[S.capAt(k).r * 320 + S.capAt(k).c]).join(' '), '0 0 0');
  T('2.3 yellow 200 against tray 174 at the reference point', yt.yellow * 1000 + yt.tray, 200174, 0);
});
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, S = global.CH2.types, c = S.caps(), g = S.gray(c, 'weighted'), m = S.gray(c, 'mean');
  T('2.3 program: the red cap at [72, 72] in B, G, R', S.rgbAt(c, 72, 72).slice().reverse().join(' '), '40 40 220');
  T('2.3 program: b, g, r of the green cap at [58, 172]', [S.split(c, 'B'), S.split(c, 'G'), S.split(c, 'R')].map(x => x.d[58 * 320 + 172]).join(' '), '70 170 40');
  T('2.3 program: gray and mean of the green cap, then of the blue cap', [g.d[58 * 320 + 172], m.d[58 * 320 + 172], g.d[104 * 320 + 258], m.d[104 * 320 + 258]].join(' '), '120 93 84 113');
  T('2.3 program: THRESH_BINARY_INV at 130 → 10 734 white pixels in 4 objects', (() => { const bw = IP.threshold(g, 130, 255, 'binary_inv'); return `${IP.nz(bw)} ${IP.label(bw).n - 1}`; })(), '10734 4');
  T('2.3 program: bytes of colour, gray, packed binary', `${S.nbytes(c)} ${S.nbytes(g)} ${S.packed(g)}`, '192000 64000 8000');
});
})(typeof window !== 'undefined' ? window : globalThis);
