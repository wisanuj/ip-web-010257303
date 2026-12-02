/* tests_ch7_2.js — tests of page 7.2 (ch7_2.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, L = global.CH7.lap, a = L.at(L.F, 2, 2), b = L.at(L.F, 2, 4);
  T('7.2 window at (2, 2): 40 50 130 / 40 60 140 / 45 60 150', a.win.map(r => r.join(' ')).join(' / '), '40 50 130 / 40 60 140 / 45 60 150');
  T('7.2 ∇²f(2, 2) = 50 + 60 + 40 + 140 − 4·60 = 50', a.lap, 50, 0); T('7.2 g(2, 2) = 60 − 50 = 10', a.g, 10, 0);
  T('7.2 ∇²f(2, 4) = 200 + 220 + 140 + 200 − 4·210 = −80', b.lap, -80, 0); T('7.2 g(2, 4) = 210 + 80 = 290 → clipped to 255', b.raw + ' ' + b.g, '290 255');
  T('7.2 with the 8-neighbour kernel g(2, 2) = 60 − 175 = −115 → clipped to 0', L.at(L.F, 2, 2, 8).raw + ' ' + L.at(L.F, 2, 2, 8).g, '-115 0');
  T('7.2 the hand values equal the whole-picture result (cv.Laplacian, default border)', (() => { const G = L.grids(4); return G.lap[2][2] === 50 && G.g[2][2] === 10 && G.g[2][4] === 255 ? 'yes' : 'no'; })(), 'yes');
  T('7.2 every pixel of the grid: hand value = whole-picture value (4 and 8 neighbours)', [4, 8].every(k => { const G = L.grids(k); return L.F.every((row, r) => row.every((_, c) => L.at(L.F, r, c, k).g === G.g[r][c])); }) ? 'yes' : 'no', 'yes');
  const BL = L.blurred(), C = L.counts(BL);
  T('7.2 the notebook\'s filter2D(img, -1, lap8) on the blurred board: about 42 % of the Laplacian is negative and lost', C.negShare > 0.38 && C.negShare < 0.46 ? 'yes' : 'no', 'yes');
  T('7.2 … half the result is exactly 0 and its mean is under 5: an almost black edge picture, not a sharper one', C.zeroShare > 0.45 && C.mean < 5 ? 'yes' : 'no', 'yes');
  T('7.2 f − ∇²f (CV_16S, clipped) equals filter2D with [[0,−1,0],[−1,5,−1],[0,−1,0]] and ddepth −1', L.maxDiff(L.sharpen(BL, 4, 1), L.oneStep(BL, 4)), 0, 0);
  T('7.2 … and the 8-neighbour version equals the centre-9 kernel', L.maxDiff(L.sharpen(BL, 8, 1), L.oneStep(BL, 8)), 0, 0);
  T('7.2 sharpening keeps the mean brightness (within 0.5)', Math.abs(IP.describe(L.sharpen(BL, 4, 1)).mean - IP.describe(BL).mean) < 0.5 ? 'yes' : 'no', 'yes');
  const e0 = L.edge(BL), e4 = L.edge(L.sharpen(BL, 4, 1)), e8 = L.edge(L.sharpen(BL, 8, 1));
  T('7.2 the chip edge gets steeper: 4-neighbour c = 1 more than 1.3×, 8-neighbour more than 2×', e4.steep > 1.3 * e0.steep && e8.steep > 2 * e0.steep ? 'yes' : 'no', 'yes');
  T('7.2 … and the 8-neighbour kernel overshoots by more than 10 levels (halo)', e8.over > 10 && e8.under > 10 ? 'yes' : 'no', 'yes');
  T('7.2 noise gain of g = f − ∇²f: 4-neighbour √29 = 5.385', L.gain(4, 1), Math.sqrt(29), 1e-12); T('7.2 … 8-neighbour √89 = 9.434', L.gain(8, 1), Math.sqrt(89), 1e-12);
  T('7.2 asked: noise σ 3 → 16.16 (4) and 28.30 (8)', (3 * L.gain(4, 1)).toFixed(2) + ' ' + (3 * L.gain(8, 1)).toFixed(2), '16.16 28.30');
  T('7.2 measured on a flat noisy picture: within 3 % of the gain times the measured σ', [[4, 1], [8, 1], [4, 0.5]].every(([k, c]) => { const r = L.flatGain(k, c, 3); return Math.abs(r.after / (r.before * L.gain(k, c)) - 1) < 0.03; }) ? 'yes' : 'no', 'yes');
  T('7.2 intro row: second difference 0 0 0 20 20 0 −20 −20 0 0 0, sharpened 40 40 40 20 40 100 160 180 160 160 160', L.row2(L.ROW).join(' ') + ' | ' + L.rowSharp(L.ROW).join(' '), '0 0 0 20 20 0 -20 -20 0 0 0 | 40 40 40 20 40 100 160 180 160 160 160');
});
})(typeof window !== 'undefined' ? window : globalThis);
