/* tests_ch2_1.js — tests of page 2.1 (ch2_1.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, M = global.CH2.m;
  T('2.1 a 640 × 480 gray picture has 307 200 pixels (bytes)', M.bytes(640, 480, 1), 307200, 0);
  T('2.1 … in colour 921 600 bytes', M.bytes(640, 480, 3), 921600, 0);
  T('2.1 NumPy uint8: 200 + 100 wraps to 44', M.wrap(200, 100), 44, 0); T('2.1 cv.add: 200 + 100 saturates at 255', M.sat(200, 100), 255, 0);
  T('2.1 NumPy uint8: 30 − 50 wraps to 236', M.wrap(30, -50), 236, 0); T('2.1 cv.subtract: 30 − 50 saturates at 0', M.sat(30, -50), 0, 0);
  T('2.1 inside the range both agree: 100 + 50 = 150', M.wrap(100, 50) * 1000 + M.sat(100, 50), 150150, 0);
  const nut = M.nut(); T('2.1 the nut picture is 240 × 160', nut.w * 1000 + nut.h, 240160, 0);
  T('2.1 the hole is dark, the nut face bright', nut.d[80 * 240 + 120] < 60 && nut.d[80 * 240 + 80] > 140 ? 'yes' : 'no', 'yes');
  const A = M.add(nut, 100, 'numpy'), B = M.add(nut, 100, 'cv');
  T('2.1 +100 wraps the same pixels that cv.add saturates', A.n, B.n, 0); T('2.1 … and some pixels do go over 255', A.n > 0 ? 'yes' : 'no', 'yes');
  T('2.1 a wrapped bright pixel turns dark', A.out.d[80 * 240 + 80] < 100 ? 'yes' : 'no', 'yes');
  T('2.1 the grid is 4 rows × 6 columns, bright pixel at row 2, column 3', M.grid.h * 100 + M.grid.w * 10 + (IP.at(M.grid, 2, 3) === 250 ? 1 : 0), 461, 0);
  T('2.1 forms of (row 45, column 120)', Object.values(M.forms(45, 120)).join(' '), 'f(45, 120) img[45, 120] (120, 45)');
});
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, M = global.CH2.m, nut = M.nut();
  T('2.1 program: nut.png is 160 × 240, values 19…193', `${nut.h} ${nut.w} ${IP.describe(nut).min} ${IP.describe(nut).max}`, '160 240 19 193');
  T('2.1 program: the 5 × 5 window at row 78, column 96, first row', M.npRows(M.window(nut, 78, 96))[0], '[[109 108 111 108  28]');
  T('2.1 program: img[80, 120] (the hole) = 32', nut.d[80 * 240 + 120], 32, 0);
  T('2.1 program: roi img[20:140, 60:180] → (120, 120); resize to (60, 40) → shape (40, 60)', (() => { const r = M.crop(nut, 20, 140, 60, 180), s = IP.resize(r, 60, 40, 'linear'); return `${r.h} ${r.w} ${s.h} ${s.w}`; })(), '120 120 40 60');
  T('2.1 program: img + 100 wraps 6106 pixels; cv.add gives 119…255', (() => { const a = M.add(nut, 100, 'numpy'), b = M.add(nut, 100, 'cv'); return `${a.n} ${IP.describe(b.out).min} ${IP.describe(b.out).max}`; })(), '6106 119 255');
});
})(typeof window !== 'undefined' ? window : globalThis);
