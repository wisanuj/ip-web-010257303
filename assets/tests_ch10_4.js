/* tests_ch10_4.js — page 10.4: morphological reconstruction (CH10.rec): geodesic dilation on a grid, opening by reconstruction, clearing the border
   and filling holes. */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, R = global.CH10.rec, nz = IP.nz;
  /* problem 1: the 13 × 8 grid */
  const m = R.mask1(), mk = R.one(R.GW, R.GH, ...R.MARK1);
  T('10.4 grid: the mask holds A 21 + B 9 + C 6 = 36 pixels', nz(m), 36, 0);
  T('10.4 marker at (3, 1), 8-connected: 30 pixels (A and B) in 9 steps', R.ASK1.n8 + ' ' + R.ASK1.s8, '30 9');
  T('10.4 … 4-connected: 21 pixels (A alone) in 7 steps', R.ASK1.n4 + ' ' + R.ASK1.s4, '21 7');
  T('10.4 growth counts, 8-connected: 1 6 9 12 15 18 21 22 25 30', R.grow(mk, m, 8).map(nz).join(' '), '1 6 9 12 15 18 21 22 25 30');
  T('10.4 growth counts, 4-connected: 1 4 7 10 13 16 19 21', R.grow(mk, m, 4).map(nz).join(' '), '1 4 7 10 13 16 19 21');
  T('10.4 the steps of grow() = the steps of IP.reconstruct (the Python loop\'s n)', R.grow(mk, m, 8).length - 1, IP.reconstruct(mk, m, 8).steps, 0);
  T('10.4 start state: a marker in C gives its 6 pixels in 1 step', R.grow(R.one(R.GW, R.GH, ...R.START1), m, 8).map(nz).join(' '), '1 6');
  T('10.4 C is never reached from A', R.grow(mk, m, 8).pop().d[1 * R.GW + 11], 0, 0);
  T('10.4 a marker outside the mask grows nothing', nz(R.grow(R.one(R.GW, R.GH, 0, 0), m, 8).pop()), 0, 0);
  const D = R.demo(); T('10.4 intro figure: the L (16 of 22 pixels) in 5 steps', D.steps.map(nz).join(' ') + ' / ' + nz(D.mask), '1 4 7 12 14 16 / 22');
  /* problem 2: components */
  const C = R.comp();
  T('10.4 board: 12 objects, 4,992 pixels', (IP.label(C.bw).n - 1) + ' ' + nz(C.bw), '12 4992');
  T('10.4 36 pins of 2 × 6 = 432 pixels; chip bodies 3,552', nz(C.pins) + ' ' + R.NPINS + ' ' + R.PINPX + ' ' + nz(C.bodies), '432 36 432 3552');
  const s = R.sel(15);
  T('10.4 erode 15 × 15: 3 cores, 46·10 + 30·8 + 8·38 = 1,004 pixels', s.nEr + ' ' + s.pxEr, '3 1004');
  T('10.4 plain opening 15 × 15 = the chip bodies exactly', IP.same(s.op, C.bodies) ? 'yes' : 'no', 'yes');
  T('10.4 opening by reconstruction: 3 chips with pins, 3,984 pixels, 13 steps', s.nRec + ' ' + s.pxRec + ' ' + s.steps, '3 3984 13');
  T('10.4 the plain opening loses 432 pixels: every pin', s.pxRec - s.pxOp, R.PINPX, 0);
  T('10.4 reconstruction = bodies + pins exactly', IP.same(s.rec, IP.or(C.bodies, C.pins)) ? 'yes' : 'no', 'yes');
  T('10.4 objects left by size of B: 9 → 5, 13 → 3, 21 → 3, 23 → 1, 25 → 0', [9, 13, 21, 23, 25].map(k => R.sel(k).nRec).join(' '), '5 3 3 1 0');
  /* problem 3: the conveyor */
  const cv = R.conv(); let wrong = 0; for (let i = 0; i < cv.truth.length; i++) if ((cv.bw.d[i] > 0) !== (cv.truth[i] === 1)) wrong++;
  T('10.4 conveyor: the threshold at 120 is exact (no pixel wrong)', wrong, 0, 0);
  const ch = R.chain();
  T('10.4 conveyor: 9 objects, 6 left after clearing the border', ch.n0 + ' ' + ch.n1, '9 6');
  T('10.4 … the reconstruction from the border takes 25 steps, 1,785 pixels touch', ch.steps + ' ' + ch.pxTouch, '25 1785');
  T('10.4 … holes 1,493 pixels; floodFill = Gonzalez\'s reconstruction', ch.holes + ' ' + ch.same, '1493 true');
  T('10.4 … areas after filling', ch.areasF.join(','), '1257,2121,1793,945,1517,1961');
  T('10.4 … nothing left touches the border', (() => { const b = ch.filled; for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if ((x === 0 || y === 0 || x === b.w - 1 || y === b.h - 1) && b.d[y * b.w + x]) return 'no'; return 'yes'; })(), 'yes');
  T('10.4 clearBorder of the engine agrees', IP.same(IP.clearBorder(cv.bw), ch.inner) ? 'yes' : 'no', 'yes');
  T('10.4 the asked count', R.ask3().n1, 6, 0);
});
})(typeof window !== 'undefined' ? window : globalThis);
