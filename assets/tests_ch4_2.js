/* tests_ch4_2.js — tests of page 4.2 (ch4_2.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, S = global.CH4.hist;
  const n = S.count(), p = S.norm(n);
  T('4.2 the 5 × 5 picture: n_k for levels 0…7', n.join(' '), '1 2 3 7 5 4 2 1'); T('4.2 n_3 = 7', n[3], 7, 0); T('4.2 p(r_3) = 7/25 = 0.28', p[3], 0.28, 1e-12);
  T('4.2 the n_k add up to MN = 25', n.reduce((a, b) => a + b, 0), 25, 0); T('4.2 the p(r_k) add up to 1', p.reduce((a, b) => a + b, 0), 1, 1e-12);
  T('4.2 counting the first row only: levels 1, 3, 3, 5, 6', S.count([0, 1, 2, 3, 4]).join(' '), '0 1 0 2 0 1 1 0');
  T('4.2 a shuffled picture has the same histogram', (() => { const v = S.shuffled(), m = new Array(8).fill(0); v.forEach(x => m[x]++); return m.join(' '); })(), '1 2 3 7 5 4 2 1');
  T('4.2 … but its pixels are in other places', S.shuffled().join() !== S.flat().join() ? 'yes' : 'no', 'yes');
  T('4.2 with 16 bins over [0, 256), 200 falls in bin 12', S.binOf(200, 16), 12, 0); T('4.2 bin 12 covers [192, 208)', S.edges(12, 16).join(' '), '192 208');
  T('4.2 binOf agrees with IP.calcHist for every value (16 bins)', (() => { for (let v = 0; v < 256; v++) { const H = IP.calcHist(IP.fromRows([[v]]), null, 16); if (H[S.binOf(v, 16)] !== 1) return 'no'; } return 'yes'; })(), 'yes');
  T('4.2 255 is outside [0, 255): binOf = −1', S.binOf(255, 256, 0, 255), -1, 0);
  const P = S.pic2(), g = P.gray; let n255 = 0; for (const v of g.d) if (v === 255) n255++;
  T('4.2 the glints make over 100 pure-white pixels', n255 > 100 ? 'yes' : 'no', 'yes');
  T('4.2 ranges [0, 255) drops exactly the 255s', g.d.length - IP.calcHist(g, null, 256, 0, 255).reduce((a, b) => a + b, 0), n255, 0);
  T('4.2 ranges [0, 256) counts every pixel', IP.calcHist(g, null, 256, 0, 256).reduce((a, b) => a + b, 0), g.d.length, 0);
  const m = S.rectMask(g.w, g.h, S.SHADOW(g.w)), Hm = IP.calcHist(g, m), Nm = Hm.reduce((a, b) => a + b, 0);
  T('4.2 the shadow mask covers the right 36 % of the tray (130 × 220)', Nm, (g.w - Math.round(g.w * 0.64)) * 220, 0);
  T('4.2 the shadowed region is darker than the whole picture', Hm.reduce((a, v, i) => a + v * i, 0) / Nm < IP.stats(IP.hist(g)).mean - 30 ? 'yes' : 'no', 'yes');
  const V = S.versions();
  T('4.2 dark has the lowest mean, bright the highest', [V.dark.mean, V.low.mean, V.high.mean, V.bright.mean].every((x, i, a) => !i || x >= a[i - 1]) || (V.dark.mean < V.low.mean && V.bright.mean > V.high.mean) ? 'yes' : 'no', 'yes');
  T('4.2 low contrast has the smallest std (under 6)', V.low.std < 6 && V.low.std < Math.min(V.dark.std, V.bright.std, V.high.std) ? 'yes' : 'no', 'yes');
  T('4.2 high contrast has the largest std (over 50)', V.high.std > 50 && V.high.std > Math.max(V.dark.std, V.bright.std, V.low.std) ? 'yes' : 'no', 'yes');
  T('4.2 low contrast std ≈ 4.0', V.low.std, 4.03, 0.05);
  T('4.2 the low-contrast histogram is letter B, histogram D is picture 2 (dark)', S.letterOf('low') + (S.PIC_ORDER.indexOf(S.HIST_ORDER[3]) + 1), 'B2');
});
})(typeof window !== 'undefined' ? window : globalThis);
