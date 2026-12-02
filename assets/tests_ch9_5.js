/* tests_ch9_5.js — page 9.5: inpainting (CH9.inp). */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, P = global.CH9.inp, B = P.board();
  /* problem 1: the scratch asked about and the whole damage */
  T('9.5 the horizontal scratch is 3 × 200 = 600 pixels', P.segPixels(P.SCR[0]), 600, 0);
  T('9.5 … 0.85 % of the 320 × 220 picture', 100 * 600 / (320 * 220), 0.852, 5e-4);
  const D = P.damage();
  T('9.5 damage: mask 2783 = 1995 white + 788 soft edge', [D.n, D.nCore, D.nHalo].join(' '), '2783 1995 788');
  T('9.5 the board never reaches 250, so the white damage is the only thing above it', IP.describe(B).max < 250 ? 'yes' : 'no', 'yes');
  T('9.5 the soft edge is (f + 255) / 2, below 250', Math.max(...D.img.d.filter((v, i) => D.mask.d[i] && v !== 255)) < 250 ? 'yes' : 'no', 'yes');
  T('9.5 mean of the good pixels (fill value)', P.meanOf(D), 93, 0);
  const sc = m => P.score(P.fill(D, m, 3, 7), D);
  const tel = sc('telea'), ns = sc('ns'), mean = sc('mean'), med = sc('median');
  T('9.5 inpaint TELEA ε 3: PSNR inside the mask', tel.inMask, 25.76, 0.01); T('9.5 … whole picture', tel.all, 39.79, 0.01);
  T('9.5 inpaint NS ε 3: PSNR inside the mask', ns.inMask, 25.97, 0.01);
  T('9.5 inpaint changes no pixel outside the mask', tel.changed + ns.changed, 0, 0);
  T('9.5 mean fill: PSNR inside the mask', mean.inMask, 21.03, 0.01);
  T('9.5 median 7 × 7: PSNR whole picture and the share of good pixels changed', `${med.all.toFixed(2)} ${med.pct.toFixed(2)}`, '22.14 88.62');
  const D0 = P.damage({ scratch: true, text: false, dust: false, halo: false, only: 0 }), white = o => { let n = 0; for (let i = 0; i < o.d.length; i++) if (D0.mask.d[i] && o.d[i] > 230) n++; return n; };
  T('9.5 median 5 × 5 leaves 588 of the 600 scratch pixels white, 7 × 7 none', `${white(IP.medianBlur(D0.img, 5))} ${white(IP.medianBlur(D0.img, 7))}`, '588 0');
  /* problem 2: weights and the fill order */
  T('9.5 dst(1) / dst(2) = 8', P.dst(1) / P.dst(4), 8, 1e-12); T('9.5 dst(1) / dst(√2) = 2.83', P.dst(1) / P.dst(2), 2.8284, 1e-4);
  T('9.5 FMM: two neighbours at T 0 give 0.707', P.solve(0, 0), Math.SQRT1_2, 1e-12); T('9.5 FMM: neighbours at 0 and 0.707 give 0.966', P.solve(0, Math.SQRT1_2), 0.9659, 1e-4);
  T('9.5 FMM: neighbours 1 or more apart give 1 + min', P.solve(0, 1.5), 1, 0);
  const h1 = P.hole1(1, 'telea'), h2 = P.hole1(1, 'ns');
  T('9.5 one-pixel hole in the plane, radius 1: Telea and NS fill 90', `${h1.v} ${h2.v}`, '90 90'); T('9.5 … its T is 0.707', h1.T, Math.SQRT1_2, 1e-6);
  const G = P.grid(), Tg = (r, c) => G.T[r * 9 + c];
  T('9.5 intro grid: corners of the 5 × 3 hole at T 0.71, middle 1.96', [Tg(2, 2), Tg(4, 6), Tg(3, 4)].map(v => v.toFixed(2)).join(' '), '0.71 0.71 1.96');
  T('9.5 intro grid: the first pixel filled is the top-left corner', G.order[0], 2 * 9 + 2, 0);
  const pt = P.patch(3, 'telea'); T('9.5 the zoomed patch: 364 pixels to fill, largest T 3.43', `${pt.order.length} ${Math.max(...pt.order.map(i => pt.T[i])).toFixed(2)}`, '364 3.43');
  T('9.5 … the fill goes in order of T (never more than 1 back)', pt.order.every((i, k) => !k || pt.T[i] >= pt.T[pt.order[k - 1]] - 1) ? 'yes' : 'no', 'yes');
  /* problem 3: radius, method, big hole, soft edge */
  const E = P.caseD('edge'), Hh = P.caseD('hole'), Ha = P.caseD('halo'), ps = (Dc, m, meth, R) => P.psnrSel(P.fill(Dc, meth, R, 7, m), B, Dc.mask), th = (Dc, n) => P.dilate(P.thresh(Dc.img, 250), n);
  const me = th(E, 0), mh = th(Hh, 0);
  T('9.5 thin scratch: 537 pixels; Telea ε 1, 3, 10', `${E.n} ${[1, 3, 10].map(R => ps(E, me, 'telea', R).toFixed(2)).join(' ')}`, '537 25.96 25.80 25.34');
  T('9.5 thin scratch: NS ε 3 beats Telea ε 3', ps(E, me, 'ns', 3) > ps(E, me, 'telea', 3) ? 'yes' : 'no', 'yes');
  T('9.5 big hole 30 × 30: 900 pixels, Telea ε 3', `${Hh.n} ${ps(Hh, mh, 'telea', 3).toFixed(2)}`, '900 23.82');
  const a = [0, 1, 2].map(n => { const m = th(Ha, n); return `${P.count(m)}/${P.missed(Ha, m)}/${ps(Ha, m, 'telea', 3).toFixed(2)}`; });
  T('9.5 stamp with a soft edge: threshold, dilate 1, dilate 2 (mask / missed / PSNR)', a.join(' '), '616/816/10.64 1432/0/24.68 2128/0/22.54');
  T('9.5 one 3 × 3 dilation of the threshold mask is exactly the exact mask', (() => { const m = th(Ha, 1); return m.d.every((v, i) => !!v === !!Ha.mask.d[i]); })() ? 'yes' : 'no', 'yes');
  /* the program */
  const m1 = th(D, 1); T('9.5 program: threshold 1995, dilated 4393 with nothing missed', `${P.count(th(D, 0))} ${P.count(m1)} ${P.missed(D, m1)}`, '1995 4393 0');
});
})(typeof window !== 'undefined' ? window : globalThis);
