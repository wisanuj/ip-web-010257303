/* tests_ch11_4.js — page 11.4: k-means and superpixels (CH11.km): k-means by hand on gray values, colour k-means on the sorting picture
   (RGB against chromaticity, compactness against K), SLIC superpixels, the program's printed numbers. */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, K = global.CH11.km, r2 = v => (+v).toFixed(2);
  /* problem 1: by hand */
  const R = K.R1;
  T('11.4 by hand: round 1 assigns 12, 18, 25 | 40, 150, 160, 190, 205 (25 is 13 from 12, 15 from 40)', R[0].lab.join(''), '00011111');
  T('11.4 round 1 update: 55/3 = 18.33 and 745/5 = 149', R[0].cn.map(r2).join(' '), '18.33 149.00');
  T('11.4 round 2: the cut moves to 83.67, 40 changes cluster (1 point)', r2(K.cuts(R[1].c)[0]) + ' ' + R[1].moved + ' ' + R[1].lab.join(''), '83.67 1 00001111');
  T('11.4 round 2 update: 95/4 = 23.75 and 705/4 = 176.25', R[1].cn.map(r2).join(' '), '23.75 176.25');
  T('11.4 round 3: cut 100, nothing moves: stop after 3 rounds', r2(K.cuts(R[2].c)[0]) + ' ' + R[2].moved + ' ' + R.length + ' ' + R[2].same, '100.00 0 3 true');
  T('11.4 asked: final centres 23.75, 176.25 in 3 rounds', `${K.ASK1.c1} ${K.ASK1.c2} ${K.ASK1.rounds}`, '23.75 176.25 3');
  T('11.4 compactness after round 1 = 84.67 + 16,820 = 16,904.67', r2(R[0].J), '16904.67');
  T('11.4 final compactness 436.75 + 1,968.75 = 2,405.5', K.ASK1.J, 2405.5);
  T('11.4 final cluster sums of squares 436.75 and 1968.75', [0, 1].map(k => K.members(K.V1, R[2].lab, k).reduce((a, x) => a + (x - R[2].cn[k]) ** 2, 0)).join(' '), '436.75 1968.75');
  T('11.4 K = 3 from 12, 100, 205: 23.75, 155, 197.5 with J = 599.25 in 3 rounds', K.GOOD3.cn.join(' ') + ' ' + K.GOOD3.J + ' ' + K.run1(K.V1, K.SIM1.c).length, '23.75 155 197.5 599.25 3');
  T('11.4 K = 3 from 12, 18, 25: a worse local minimum 15, 32.5, 176.25 with J = 2,099.25 in 4 rounds', K.BADR3.cn.join(' ') + ' ' + K.BADR3.J + ' ' + K.run1(K.V1, K.BAD1).length, '15 32.5 176.25 2099.25 4');
  T('11.4 other K = 2 starts reach the same answer (12/18 and 150/205)', [[12, 18], [150, 205], [100, 205]].map(c => { const q = K.run1(K.V1, c); return q[q.length - 1].cn.join('/'); }).join(' '), '23.75/176.25 23.75/176.25 23.75/176.25');
  T('11.4 a tie goes to the lower centre (np.argmin)', K.assign([50], [40, 60]).join(''), '0');
  T('11.4 an empty cluster keeps its centre', K.update([1, 2], [0, 0], [1.5, 99]).join(' '), '1.5 99');
  T('11.4 numpy printing of np.round(c, 2)', [K.npFloat([18.3333, 149]), K.npFloat([23.75, 176.25]), K.npFloat([23.75, 155, 197.5])].join(' | '), '[ 18.33 149.  ] | [ 23.75 176.25] | [ 23.75 155.   197.5 ]');
  T('11.4 numpy printing of integer arrays', K.npInt([60942, 3922, 3586]) + ' ' + K.npPix([36, 32, 189]), '[60942  3922  3586] [ 36  32 189]');
  /* problem 2: colour k-means */
  const P = K.pic(), tot = K.km('chr', 7).fit.totals;
  T('11.4 the sorting picture: 360 × 220 = 79,200 pixels', P.img.w * P.img.h, 79200, 0);
  T('11.4 truth: tray 60,942; red 3,034, orange 3,306, yellow 3,586, green 3,922, blue 2,121, purple 2,289', K.GROUPS.map(g => tot.get(g)).join(' '), '60942 3034 3306 3586 3922 2121 2289');
  T('11.4 RGB compactness K = 2…9', K.KS.map(k => Math.round(K.km('rgb', k).compactness)).join(' '), '233859139 137957793 97108403 74968782 59222646 36495555 27933093 18688460');
  T('11.4 chromaticity compactness K = 2…9', K.KS.map(k => Math.round(K.km('chr', k).compactness)).join(' '), '65990035 42037069 26130458 10585286 7988606 1820871 1582230 1403652');
  const g7 = K.km('rgb', 7);
  T('11.4 RGB K = 7: the tray takes 2 clusters (light 175 and shade 80) and only green is whole (1 of 7)', g7.fit.trayClusters + ' ' + g7.fit.whole.join(',') + ' ' + g7.order.slice(0, 2).map(l => g7.means[l].join('/')).join(' '), '2 3 175/175/175 80/80/80');
  T('11.4 RGB K = 7 cluster sizes', g7.order.map(l => g7.counts[l]).join(' '), '37646 23304 5012 4414 3922 2683 2219');
  T('11.4 RGB K = 7 centres (rounded, R/G/B)', g7.order.map(l => g7.centers[l].map(v => Math.round(v)).join('/')).join(' '), '175/175/175 80/80/80 211/164/37 80/69/170 19/68/31 98/46/15 189/32/36');
  T('11.4 RGB centres = mean colours of the clusters', g7.order.every(l => g7.centers[l].every((v, c) => Math.round(v) === g7.means[l][c])) ? 'yes' : 'no', 'yes');
  T('11.4 RGB K = 3 (the start state): tray 2 clusters, nothing whole', K.km('rgb', 3).fit.trayClusters + ' ' + K.km('rgb', 3).fit.whole.length, '2 0');
  T('11.4 RGB K = 9: 3 of 7 whole (green, blue, purple)', K.km('rgb', 9).fit.whole.join(','), '3,4,5');
  const c7 = K.km('chr', 7);
  T('11.4 chromaticity K = 7: all 7 groups whole, one tray cluster', c7.fit.whole.length + ' ' + c7.fit.trayClusters, '7 1');
  T('11.4 chromaticity K = 7 cluster sizes = the truth counts', c7.order.map(l => c7.counts[l]).join(' '), '60942 3922 3586 3306 3034 2289 2121');
  T('11.4 chromaticity K = 7 mean colours', c7.order.map(l => c7.means[l].join('/')).join(' '), '138/138/139 19/68/31 202/180/40 157/87/20 164/27/31 120/55/157 37/83/184');
  T('11.4 chromaticity K = 6: 5 of 7 whole (blue and purple share a cluster)', K.km('chr', 6).fit.whole.join(','), '-1,0,1,2,3');
  T('11.4 chromaticity K = 8: the tray splits in two', K.km('chr', 8).fit.trayClusters + ' ' + K.km('chr', 8).fit.whole.length, '2 6');
  const A2 = K.ask2();
  T('11.4 asked: the smallest K with every group whole is 7', A2.k, 7, 0);
  T('11.4 asked: compactness drop 6 → 7 = 77.2 %', A2.drop67.toFixed(1), '77.2');
  T('11.4 drop 7 → 8 only 13.1 %', A2.drop78.toFixed(1), '13.1');
  T('11.4 drops 4 → 5 and 5 → 6', [5, 6].map(k => K.drop(K.km('chr', k - 1).compactness, K.km('chr', k).compactness).toFixed(1)).join(' '), '59.5 24.5');
  const od = K.litDark('orange');
  T('11.4 orange: lit parts mean 217/120/28, shaded 98/54/12, 1,653 pixels each', od.lit.join('/') + ' ' + od.dark.join('/') + ' ' + od.nLit + ' ' + od.nDark, '217/120/28 98/54/12 1653 1653');
  T('11.4 orange (235, 130, 30) and 45 % of it, (106, 59, 14), have nearly the same chromaticity', K.chr1([235, 130, 30]).map(v => v.toFixed(1)).join(' ') + ' | ' + K.chr1([106, 59, 14]).map(v => v.toFixed(1)).join(' '), '151.3 83.7 19.3 | 150.2 83.6 19.8');
  { const yl = K.litDark('yellow').lit, d = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
    T('11.4 lit and shaded orange are 137 apart in RGB, lit orange and lit yellow (212/189/42) only 70.6', d(od.lit, od.dark).toFixed(1) + ' ' + yl.join('/') + ' ' + d(od.lit, yl).toFixed(1), '137.0 212/189/42 70.6'); }
  T('11.4 the shaded orange pixels\' chromaticity', K.chr1(od.dark).map(v => v.toFixed(1)).join(' '), '151.5 83.5 18.5');
  T('11.4 45 % of orange (235, 130, 30) = (106, 59, 14)', [235, 130, 30].map(v => Math.round(v * 0.45)).join(' '), '106 59 14');
  T('11.4 tray light 175 and shade 80 have nearly the same chromaticity (84.8, 84.6)', K.chr1([175, 175, 175])[0].toFixed(1) + ' ' + K.chr1([80, 80, 80])[0].toFixed(1), '84.8 84.6');
  T('11.4 the 3-D view shows 1,864 dots (< 2,730 for one G3.boxes call)', K.sample3().length, 1864, 0);
  { const im = P.img, AB = new Float64Array(79200 * 3); for (let i = 0; i < 79200; i++) { const L = IP.lab1(im.d[3 * i], im.d[3 * i + 1], im.d[3 * i + 2]); AB[3 * i + 1] = L[1]; AB[3 * i + 2] = L[2]; }
    const ab = K.kmOf(im, 'ab', 7, K.OPT, AB); ab.fit = K.match(ab, P.truth); const bp = ab.fit.main.findIndex(m => m.group === 5);
    T('11.4 Lab a*b* with K = 7: only 2 of 7 whole, blue and purple share one cluster', ab.fit.whole.length + ' ' + ab.counts[bp] + ' ' + K.EX2.ab7whole, '2 4410 2'); }
  /* the constants the page prints = the engine */
  { const E = K.EX2, m6 = K.km('chr', 6), A = K.ask2(), yl = K.litDark('yellow').lit, d = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
    T('11.4 EX2.rgb7 = engine', [E.rgb7.comp, E.rgb7.sizes.join('/'), E.rgb7.whole, E.rgb7.tray].join(' '), [Math.round(g7.compactness), g7.order.map(l => g7.counts[l]).join('/'), g7.fit.whole.length, g7.fit.trayClusters].join(' '));
    T('11.4 EX2.chr = engine', K.KS.map(k => E.chr[k]).join(' '), K.KS.map(k => Math.round(K.km('chr', k).compactness)).join(' '));
    T('11.4 EX2 K, drops, K = 6 whole = engine', [E.k, E.drop56, E.drop67, E.drop78, E.chr6whole].join(' '), [A.k, K.drop(K.km('chr', 5).compactness, m6.compactness).toFixed(1), A.drop67.toFixed(1), A.drop78.toFixed(1), m6.fit.whole.length].join(' '));
    T('11.4 EX2.c7 = engine', JSON.stringify(E.c7), JSON.stringify({ sizes: c7.order.map(l => c7.counts[l]), means: c7.order.map(l => c7.means[l]), groups: c7.order.map(l => c7.fit.main[l].group) }));
    T('11.4 EX2 orange, yellow, distances = engine', JSON.stringify([E.orange.lit, E.orange.dark, E.yellowLit, E.dLitDark, E.dOrangeYellow]), JSON.stringify([od.lit, od.dark, yl, +d(od.lit, od.dark).toFixed(1), +d(od.lit, yl).toFixed(1)])); }
  /* problem 3: SLIC */
  const A3 = K.ask3();
  T('11.4 asked: S = 20 gives 198 superpixels (18 × 11 = 79,200/400)', A3.n20 + ' ' + 18 * 11 + ' ' + 79200 / 400, '198 198 198');
  T('11.4 asked: S = 10 gives 792 (36 × 22)', A3.n10 + ' ' + 36 * 22, '792 792');
  T('11.4 SLIC counts for S = 10, 15, …, 40 (m = 10)', K.SS.map(S => K.slic(S, 10).n).join(' '), '792 360 198 127 84 59 44');
  T('11.4 grid seeds for S = 10, 15, …, 40', K.SS.map(S => K.slic(S, 10).grid).join(' '), '792 360 198 126 84 60 45');
  T('11.4 start state S = 30: 84 superpixels, W·H/S² = 88', K.slic(30, 10).n + ' ' + Math.round(79200 / 900), '84 88');
  T('11.4 m = 1, 2, 5, 10, 20, 40, 80 at S = 20: counts', [1, 2, 5, 10, 20, 40, 80].map(m => K.slic(20, m).n).join(' '), '101 107 177 198 198 198 198');
  T('11.4 … outline of the parts within 1 px of a boundary (%)', [1, 2, 5, 10, 20, 40, 80].map(m => (100 * K.slic(20, m).recall).toFixed(0)).join(' '), '81 78 97 100 100 100 88');
  T('11.4 the parts\' outline has 1,666 pixels', K.truthEdge().length, 1666, 0);
  { const E = K.EX3; T('11.4 EX3 = engine', JSON.stringify([K.SS.map(S => E.n[S]), E.grid25, E.nM1, [1, 10, 80].map(m => E.recall[m]), E.spWhole]), JSON.stringify([K.SS.map(S => K.slic(S, 10).n), K.slic(25, 10).grid, K.slic(20, 1).n, [1, 10, 80].map(m => Math.round(100 * K.slic(20, m).recall)), K.spKm(20, 10, 7).fit.whole.length])); }
  const sp = K.spKm(20, 10, 7);
  T('11.4 k-means on the 198 superpixels (K = 7, chromaticity): all 7 groups whole', sp.fit.whole.length, 7, 0);
  T('11.4 … pixel counts per cluster', sp.counts.slice().sort((a, b) => b - a).join(' '), '60932 3929 3588 3306 3035 2289 2121');
  T('11.4 79,200 pixels / 198 superpixels = 400 = S²', 79200 / A3.n20, 400);
  const mo = K.mosaic(20); T('11.4 intro mosaic: 18 × 11 cells', mo.nx + ' ' + mo.ny + ' ' + mo.cells.length, '18 11 198');
  T('11.4 boundaries are 2 pixels thick (find_boundaries, mode thick)', (() => { const b = K.bounds(Int32Array.from([0, 0, 1, 1]), 4, 1); return Array.from(b).join(''); })(), '0110');
  /* the program */
  const sw = K.sweep(P.img, 'chr');
  T('11.4 program: the sweep = problem 2\'s compactness', sw.map(p => Math.round(p.comp)).join(' '), K.KS.map(k => Math.round(K.km('chr', k).compactness)).join(' '));
  { const X = K.featOf(P.img, 'chr', 4); const at = a => [6, 7].map(k => Math.round(IP.kmeans(X, 3, k, { ...K.OPT, attempts: a }).compactness)).join(' ');
    T('11.4 every 4th pixel with 3 attempts: K = 7 stuck in a poor local minimum; 5 attempts find it', X.length / 3 + ' ' + at(3) + ' | ' + at(5), '19800 1091372 1051385 | 1091372 442887'); }
  T('11.4 program: the centre picture equals the mean picture for RGB', IP.same ? (IP.same(K.centrePic(P.img, g7), K.segPic(P.img, g7)) ? 'yes' : 'no') : 'yes', 'yes');
  T('11.4 program: attempts 1 gives the same K = 7 RGB compactness or more', K.progKm(P.img, 'rgb', 7, 1).compactness >= g7.compactness - 1e-6 ? 'yes' : 'no', 'yes');
  T('11.4 chart picture 360 × 220', (() => { const c = K.chartPic(sw, 7); return c.w + ' ' + c.h + ' ' + c.c; })(), '360 220 3');
  T('11.4 grid4 of four 360 × 220 pictures = 730 × 450', (() => { const g = K.grid4([P.img, P.img, P.img, P.img]); return g.w + ' ' + g.h; })(), '730 450');
});
})(typeof window !== 'undefined' ? window : globalThis);
