/* tests_ch10_5.js — page 10.5: grayscale morphology (CH10.gray): min and max on a row, black-hat against uneven light, the gradient and granulometry. */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, G = global.CH10.gray, r1 = (k, op) => G.row1d(G.ROW1, k, op).join(' ');
  /* problem 1: erosion = min, dilation = max, opening removes the 1-pixel bright peak, closing fills the 1-pixel dark dip */
  T('10.5 row 1, erosion 1 × 3 = the min of each 3 neighbours', r1(3, 'erode'), '50 50 50 50 50 50 160 30 30 30 160 160');
  T('10.5 row 1, dilation 1 × 3 = the max', r1(3, 'dilate'), '50 200 200 200 160 160 160 160 160 160 160 160');
  T('10.5 row 1, opening 1 × 3: the peak 200 at x = 2 becomes 50, the rest stays', r1(3, 'open'), '50 50 50 50 50 160 160 160 30 160 160 160');
  T('10.5 row 1, closing 1 × 3: the dip 30 at x = 8 becomes 160, the peak stays', r1(3, 'close'), '50 50 200 160 160 160 160 160 160 160 160 160');
  T('10.5 asked: opening at the peak, closing at the dip', G.row1d(G.ROW1, 3, 'open')[G.PEAK] + ' ' + G.row1d(G.ROW1, 3, 'close')[G.DIP], '50 160');
  const B = G.board(), E5 = IP.getSE('ellipse', 5), op = IP.morphEx(B, 'open', E5), cl = IP.morphEx(B, 'close', E5);
  T('10.5 board: opening ≤ f ≤ closing everywhere', B.d.every((v, i) => op.d[i] <= v && v <= cl.d[i]) ? 'yes' : 'no', 'yes');
  /* problem 2: black-hat on a row with a 3-pixel ink stroke, then on the page */
  T('10.5 row 2, closing 1 × 5 fills the stroke with 150', G.row1d(G.ROW2, 5, 'close').join(' '), '200 190 180 150 150 150 150 150 150');
  T('10.5 row 2, black-hat 1 × 5 = closing − f: 80, 85, 90 on the stroke', G.row1d(G.ROW2, 5, 'blackhat').join(' '), '0 0 0 80 85 90 0 10 20');
  T('10.5 row 2, black-hat 1 × 3: the SE is not wider than the stroke, it is missed (0, 5, 10)', G.row1d(G.ROW2, 3, 'blackhat').slice(3, 6).join(' '), '0 5 10');
  const raw = G.raw(), b15 = G.blackhat(15);
  T('10.5 page: Otsu alone T = 129, 49.38 % of the paper black', raw.T + ' ' + (100 * raw.sc.fake).toFixed(2), '129 49.38');
  T('10.5 page: black-hat 15 × 15 + Otsu (inverted) T = 40, no paper black, 94.90 % of the ink found', b15.T + ' ' + b15.sc.fake + ' ' + (100 * b15.sc.found).toFixed(2), '40 0 94.90');
  T('10.5 page: black-hat 11 finds only 82.92 %, 13 finds 91.55 %', (100 * G.blackhat(11).sc.found).toFixed(2) + ' ' + (100 * G.blackhat(13).sc.found).toFixed(2), '82.92 91.55');
  T('10.5 page: the smallest ellipse finding 90 % of the ink with no paper black is 13', G.smallest(0.9), 13, 0);
  T('10.5 page: a 3 × 3 black-hat turns 10.28 % of the paper black and finds 19.41 % of the ink', (100 * G.blackhat(3).sc.fake).toFixed(2) + ' ' + (100 * G.blackhat(3).sc.found).toFixed(2), '10.28 19.41');
  T('10.5 black-hat = closing − f (saturating)', IP.same(b15.bh, IP.sub(G.closing(15), G.page().img)) ? 'yes' : 'no', 'yes');
  /* problem 3: the gradient and granulometry */
  T('10.5 gradient 1 × 3 of a step 40 | 200: two pixels of 160', G.row1d(G.STEP, 3, 'gradient').join(' '), '0 0 160 160 0 0');
  T('10.5 board gradient 3 × 3: mean 18.78, Sobel/4 mean 12.58', IP.describe(G.gradient(3)).mean.toFixed(2) + ' ' + IP.describe(G.sobel()).mean.toFixed(2), '18.78 12.58');
  const P = G.pellets(); T('10.5 pellets: 14 + 9 + 5 disks of radius 4, 7, 11, none overlapping', G.PEL.R.map(r => P.disks.filter(d => d.r === r).length).join(' ') + ' ' + P.disks.length, '14 9 5 28');
  const gr = G.granulo(), dr = d => gr.find(g => g.d === d).drop;
  T('10.5 granulometry: the drops peak at d = 9, 15, 23', G.peaks(gr).join(' '), '9 15 23');
  T('10.5 granulometry drops at 9, 15, 23', [dr(9), dr(15), dr(23)].join(' '), '101688 177223 237049');
  T('10.5 granulometry: the small pellets are gone at d = 9, the medium at 15, the large at 23', [G.left(7)[4], G.left(9)[4], G.left(13)[7], G.left(15)[7], G.left(21)[11], G.left(23)[11]].join(' '), '14 0 9 0 5 0');
  T('10.5 granulometry: the drop ≈ count × disk area × 130 (medium: 177,223 / (149 · 130) = 9.15 ≈ 9)', Math.round(dr(15) / (149 * 130)), 9, 0);
  T('10.5 granulometry without smoothing: the noise makes big drops at d = 3 and 5', [G.granulo(G.SIZES3, false)[1].drop, G.granulo(G.SIZES3, false)[2].drop].join(' '), '127969 128143');
  T('10.5 opening never adds: S(d) never grows by more than the digital-disk effect (< 2,000)', gr.every(g => g.drop > -2000) ? 'yes' : 'no', 'yes');
});
})(typeof window !== 'undefined' ? window : globalThis);
