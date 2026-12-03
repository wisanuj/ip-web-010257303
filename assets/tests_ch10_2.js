/* tests_ch10_2.js — page 10.2: opening and closing (CH10.oc): the hand grid, the fingerprint, sorting parts by thickness. */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, O = global.CH10.oc, K = IP.getSE('rect', 3), A1 = O.ASK1;
  /* problem 1: the 23 × 14 grid */
  T('10.2 grid: 84 white pixels (4 × 4 + spur, speck, two 3 × 3, 7 × 7 with a hole)', A1.n, 16 + 1 + 1 + 18 + 48, 0);
  T('10.2 grid: erosion with 3 × 3 leaves 22 (2 × 2 + 1 + 1 + a ring of 16)', A1.er, 4 + 1 + 1 + 16, 0);
  T('10.2 grid: opening with 3 × 3 leaves 82 (the spur and the speck go)', A1.open, 82, 0);
  T('10.2 grid: closing with 3 × 3 gives 88 (the 3-pixel gap and the hole fill)', A1.close, 88, 0);
  T('10.2 grid: dilation alone gives 174', A1.di, 174, 0);
  T('10.2 grid: opening ⊆ A ⊆ closing, cell by cell', (() => { const o = O.gridOp(O.GRID, 'open'), c = O.gridOp(O.GRID, 'close'); for (let y = 0; y < O.GH; y++) for (let x = 0; x < O.GW; x++) if (o[y][x] > O.GRID[y][x] || O.GRID[y][x] > c[y][x]) return 'no'; return 'yes'; })(), 'yes');
  T('10.2 grid: opening and closing are idempotent', O.count(O.gridOp(O.gridOp(O.GRID, 'open'), 'open')) + ' ' + O.count(O.gridOp(O.gridOp(O.GRID, 'close'), 'close')), '82 88');
  T('10.2 grid: closing keeps the spur and the speck (it never removes)', (() => { const c = O.gridOp(O.GRID, 'close'); return c[3][6] + c[2][10]; })(), 2, 0);
  T('10.2 grid: closing fills the gap column and the hole', (() => { const c = O.gridOp(O.GRID, 'close'); return [c[9][5], c[10][5], c[11][5], c[5][17]].join(''); })(), '1111');
  T('10.2 grid: with the 3 × 3 cross, opening 68 and closing 86', O.ASK1C.open + ' ' + O.ASK1C.close, '68 86');
  T('10.2 intro strip: 29 pixels, opening 27, closing 32', [O.count(O.INTRO), O.count(O.gridOp(O.INTRO, 'open')), O.count(O.gridOp(O.INTRO, 'close'))].join(' '), '29 27 32');
  /* problem 2: the fingerprint */
  const pr = O.print(), E = O.EX2();
  T('10.2 print: 240 × 180, 70 specks and 50 breaks placed', `${pr.clean.w}x${pr.clean.h} ${E.nSpecks} ${E.nBreaks}`, '240x180 70 50');
  T('10.2 print: an inverted Otsu threshold of the scan gives the noisy binary print back exactly (T = 85)', IP.same(IP.threshold(pr.gray, E.T, 255, 'binary_inv'), pr.noisy) ? E.T : -1, 85, 0);
  T('10.2 print: opening 3 × 3 removes every speck and keeps all 50 breaks', E.open.specks + ' ' + E.open.breaks, '0 50');
  T('10.2 print: open then close: 0 specks, 2 breaks left', E.oc.specks + ' ' + E.oc.breaks, '0 2');
  T('10.2 print: close then open: 0 breaks but 10 specks stuck to ridges', E.co.breaks + ' ' + E.co.specks, '0 10');
  T('10.2 print: closing alone keeps all 70 specks', E.close.specks, 70, 0);
  T('10.2 print: opening twice = opening once', E.sameTwice ? 'yes' : 'no', 'yes');
  T('10.2 print: MORPH_OPEN with iterations=2 = opening with a 5 × 5 square', E.sameTrap5 ? 'yes' : 'no', 'yes');
  T('10.2 print: the trap leaves 3252 of the 14357 ridge pixels', IP.nz(IP.morphEx(pr.noisy, 'open', K, { iterations: 2 })) + ' ' + E.ridgePx, '3252 14357');
  T('10.2 print: pieces: noisy 88 (71 of ≤ 4 pixels), opened 35, open-close 16, clean print 18', [O.comps(pr.noisy), O.small(pr.noisy), O.comps(IP.morphEx(pr.noisy, 'open', K)), O.comps(IP.morphEx(IP.morphEx(pr.noisy, 'open', K), 'close', K)), O.comps(pr.clean)].join(' '), '88 71 35 16 18');
  T('10.2 print: open-close and close-open differ in 495 pixels', IP.nz(IP.xor(IP.morphEx(IP.morphEx(pr.noisy, 'open', K), 'close', K), IP.morphEx(IP.morphEx(pr.noisy, 'close', K), 'open', K))), 495, 0);
  /* problem 3: sorting by thickness */
  const P = O.parts();
  T('10.2 parts: 7 components: 3 washers, 3 pins, 1 plate', P.kind.slice().sort().join(','), 'pin,pin,pin,plate,washer,washer,washer');
  T('10.2 parts: filling the holes adds 1991 pixels', IP.nz(P.filled) - IP.nz(P.bw), 1991, 0);
  const kk = (d, f) => { const k = O.kept(d, f); return `${k.washer}${k.pin}${k.plate}`; };
  T('10.2 parts, not filled: d 19 keeps 3 washers 2 pins, d 29 keeps 0 washers and the big pin', kk(19) + ' ' + kk(29), '320 010');
  T('10.2 parts, not filled: the washers are gone at d 21, 25, 29 (one each)', [21, 23, 25, 29].map(d => O.kept(d).washer).join(','), '2,1,1,0');
  T('10.2 parts, filled: d 31 removes every pin but keeps the plate', kk(31, true), '301');
  T('10.2 parts, filled: d 33 leaves only the three washers (the asked number)', kk(O.ASK3.d, true), '300');
  T('10.2 parts, filled: d 29 still keeps a pin', O.kept(29, true).pin, 1, 0);
  T('10.2 parts, filled: d 59 keeps 3 washers, d 61 only 2', O.kept(59, true).washer + ' ' + O.kept(61, true).washer, '3 2');
});
})(typeof window !== 'undefined' ? window : globalThis);
