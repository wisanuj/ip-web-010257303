/* tests_ch2_4.js — tests of page 2.4 (ch2_4.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, R = global.CH2.rel;
  /* problem 1: neighbours and connectivity */
  T('2.4 N4 of an inside pixel has 4 members', R.N4(4, 4, 9, 12).length, 4, 0); T('2.4 ND of an inside pixel has 4 members', R.ND(4, 4, 9, 12).length, 4, 0);
  T('2.4 N8 of a corner pixel has 3 members', R.N8(0, 0, 9, 12).length, 3, 0); T('2.4 N4 of an edge pixel has 3 members', R.N4(0, 5, 9, 12).length, 3, 0);
  T('2.4 ND(4, 4) = (3,3) (3,5) (5,3) (5,5)', R.ND(4, 4, 9, 12).map(q => q.join(',')).join(' '), '3,3 3,5 5,3 5,5');
  const S = R.fromStrings(R.START), D = R.fromStrings(R.DIAMOND);
  T('2.4 start pattern is 9 × 12', S.h * 100 + S.w, 912, 0);
  T('2.4 start pattern: 7 objects with 4-connectivity', R.count(S, 4), 7, 0); T('2.4 start pattern: 3 objects with 8-connectivity', R.count(S, 8), 3, 0);
  T('2.4 diamond: 12 separate pixels with 4-connectivity, one closed curve with 8', R.count(D, 4) * 10 + R.count(D, 8), 121, 0);
  T('2.4 diamond: background with 4-connectivity has 2 regions (inside, outside)', R.bgCount(D, 4), 2, 0);
  T('2.4 diamond: background with 8-connectivity leaks through the corners (1 region)', R.bgCount(D, 8), 1, 0);
  T('2.4 round trip strings ↔ image', R.toStrings(S).join('|'), R.START.join('|'));
  /* problem 2: distances */
  const p = R.EX.p, q = R.EX.q;
  T('2.4 D_E((2,3),(6,8)) = √41', R.dE(p, q), Math.sqrt(41), 1e-12); T('2.4 D_E ≈ 6.40', +R.dE(p, q).toFixed(2), 6.4, 1e-9);
  T('2.4 D4((2,3),(6,8)) = 4 + 5 = 9', R.d4(p, q), 9, 0); T('2.4 D8((2,3),(6,8)) = max(4, 5) = 5', R.d8(p, q), 5, 0);
  T('2.4 D8 ≤ D_E ≤ D4 everywhere on the grid', (() => { const e = R.map(R.GH, R.GW, [5, 7], 'e'), a = R.map(R.GH, R.GW, [5, 7], 4), b = R.map(R.GH, R.GW, [5, 7], 8); for (let i = 0; i < e.length; i++) if (!(b[i] <= e[i] + 1e-12 && e[i] <= a[i] + 1e-12)) return 'no'; return 'yes'; })(), 'yes');
  T('2.4 D4 = number of N4 steps (breadth-first) everywhere', (() => { const a = R.map(R.GH, R.GW, p, 4), b = R.bfs(R.GH, R.GW, p, 4); return a.every((v, i) => v === b[i]) ? 'yes' : 'no'; })(), 'yes');
  T('2.4 D8 = number of N8 steps (breadth-first) everywhere', (() => { const a = R.map(R.GH, R.GW, p, 8), b = R.bfs(R.GH, R.GW, p, 8); return a.every((v, i) => v === b[i]) ? 'yes' : 'no'; })(), 'yes');
  T('2.4 the drawn N4 path has D4 steps, the N8 path D8 steps', (R.path(p, q, 4).length - 1) * 10 + R.path(p, q, 8).length - 1, 95, 0);
  T('2.4 every step of the drawn N8 path is to an 8-neighbour', R.path(p, q, 8).every((a, i, A) => !i || R.d8(a, A[i - 1]) === 1) ? 'yes' : 'no', 'yes');
  /* problem 3: averaging K noisy frames */
  const a1 = R.avg(1), a16 = R.avg(16), a64 = R.avg(64);
  T('2.4 one noisy frame has σ ≈ 20 (within 3 %)', Math.abs(a1.sigma - 20) < 0.6 ? 'yes' : 'no', 'yes');
  T('2.4 the mean of 16 frames has σ ≈ 20/√16 = 5 (within 3 %)', Math.abs(a16.sigma - 5) < 0.15 ? 'yes' : 'no', 'yes');
  T('2.4 the mean of 64 frames has σ ≈ 2.5 (within 5 %, rounding adds a little)', Math.abs(a64.sigma - 2.5) < 0.125 ? 'yes' : 'no', 'yes');
  T('2.4 σ/√K for K = 16', a16.theory, 5, 1e-12);
  T('2.4 the scene stays inside 0…255 with 3σ margin (no clipping bias)', (() => { const c = R.scene().d; let lo = 255, hi = 0; for (const v of c) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return lo - 60 >= 0 && hi + 60 <= 255 ? 'yes' : 'no'; })(), 'yes');
  /* problem 3: subtraction, threshold, mask */
  const ab = R.changes('abs', 40, false), am = R.changes('abs', 40, true), cv = R.changes('cv', 40, true), np = R.changes('numpy', 40, true);
  T('2.4 |after − before| > 40: 4 changes (gone, moved ×2, glare)', ab.blobs.length, 4, 0);
  T('2.4 with the belt mask: 3 changes', am.blobs.length, 3, 0);
  T('2.4 the three changes sit at the gone part and the old and new places of the moved one', am.blobs.map(b => `${Math.round(b.cx)},${Math.round(b.cy)}`).sort().join(' '), [R.PARTS[1], R.PARTS[3], R.MOVED.to].map(q => q.join(',')).sort().join(' '));
  T('2.4 each change is one part, about π·14² = 616 px', am.blobs.every(b => Math.abs(b.area - Math.PI * 196) < 0.03 * Math.PI * 196) ? 'yes' : 'no', 'yes');
  T('2.4 cv.subtract(after, before) keeps only what got brighter: 1 change on the belt', cv.blobs.length, 1, 0);
  T('2.4 NumPy after − before wraps: noise below zero becomes huge, one big false region', np.blobs.some(b => b.area > 5000) ? 'yes' : 'no', 'yes');
  T('2.4 sub modes on one pixel 50 − 60: numpy 246, cv 0, abs 10', ['numpy', 'cv', 'abs'].map(m => R.sub(IP.fromRows([[50]]), IP.fromRows([[60]]), m).d[0]).join(' '), '246 0 10');
  T('2.4 the mask keeps rows 20…129 only', (() => { const m = R.mask(); return m.d[19 * R.SW] * 1 + m.d[20 * R.SW] + m.d[129 * R.SW] + m.d[130 * R.SW]; })(), 510, 0);
});
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, R = global.CH2.rel, B = R.before(), A = R.after(), r16 = R.avgOn(B, 16);
  T('2.4 program: one shot has noise ≈ 20, the mean of 16 ≈ 5', `${r16.one.toFixed(2)} ${r16.mean.toFixed(2)}`, '20.07 4.99');
  T('2.4 program: absdiff max 136, mean 9.86', (() => { const d = R.sub(A, B, 'abs'), D = IP.describe(d); return `${D.max} ${D.mean.toFixed(2)}`; })(), '136 9.86');
  T('2.4 program: T 40 → 1 980 px, masked to the belt 1 839', (() => { const bw = IP.threshold(R.sub(A, B, 'abs'), 40); return `${IP.nz(bw)} ${IP.nz(R.and(bw, R.mask()))}`; })(), '1980 1839');
  const bl = R.blobs(R.and(IP.threshold(R.sub(A, B, 'abs'), 40), R.mask()), 8, 20).out;
  T('2.4 program: 3 blobs of 613 px at (120, 45), (70, 105), (100, 108)', bl.map(b => `${b.area}@${b.cx},${b.cy}`).join(' '), '613@120,45 613@70,105 613@100,108');
  T('2.4 program: the moved part: D_E 30.15, D4 33, D8 30', (() => { const a = bl[1], b = bl[2], dx = b.cx - a.cx, dy = b.cy - a.cy; return `${Math.hypot(dx, dy).toFixed(2)} ${Math.abs(dx) + Math.abs(dy)} ${Math.max(Math.abs(dx), Math.abs(dy))}`; })(), '30.15 33 30');
  T('2.4 program: cv.subtract keeps only the new place (1 blob)', R.blobs(R.and(IP.threshold(R.sub(A, B, 'cv'), 40), R.mask()), 8, 20).out.length, 1, 0);
});
})(typeof window !== 'undefined' ? window : globalThis);
