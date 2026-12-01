/* tests_ch4_1.js — tests of page 4.1 (ch4_1.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, P = global.CH4.pt;
  /* problem 1 */
  T('4.1 gamma 0.5: r = 64 → s = 128', P.lut('gamma', 0.5)[64], 128, 0); T('4.1 gamma 0.5 by the formula: 255·√(64/255) = 127.75', 255 * Math.sqrt(64 / 255), 127.75, 0.01);
  T('4.1 negative: 200 → 55', P.lut('negative')[200], 55, 0); T('4.1 log: 10 → round(255·ln 11 / ln 256) = 110', P.lut('log')[10], 110, 0);
  T('4.1 identity leaves every level', P.lut('identity').every((v, r) => v === r) ? 'yes' : 'no', 'yes');
  T('4.1 the dark picture: over 90 % of pixels below 64', P.below(P.pic('dark'), 64) > 0.9 ? 'yes' : 'no', 'yes');
  T('4.1 gamma 0.4 lifts the dark picture: under 20 % below 64 afterwards', P.below(IP.lut(P.pic('dark'), P.lut('gamma', 0.4)), 64) < 0.2 ? 'yes' : 'no', 'yes');
  T('4.1 gamma < 1 raises every middle level, gamma > 1 lowers it', [16, 64, 128, 200, 240].every(r => P.lut('gamma', 0.6)[r] > r && P.lut('gamma', 1.8)[r] < r) ? 'yes' : 'no', 'yes');
  T('4.1 the washed picture uses about 123–215', P.range(P.pic('washed')).join(' '), '123 215');
  /* problem 2 */
  T('4.1 convertScaleAbs(1.5, 50): 10 → 65', IP.L.scaleAbs(1.5, 50)[10], 65, 0); T('4.1 convertScaleAbs(1.5, 50): 200 → 350 → 255', IP.L.scaleAbs(1.5, 50)[200], 255, 0);
  T('4.1 α = 1.5, β = 50 clips some of the dull picture at 255 (1–5 %)', (s => s.over / s.n > 0.01 && s.over / s.n < 0.05 ? 'yes' : 'no')(P.scaleStats(P.pic('dull'), 1.5, 50)), 'yes');
  T('4.1 the absolute-value trap: α = −1, β = 0 returns r itself', IP.L.scaleAbs(-1, 0).every((v, r) => v === r) ? 'yes' : 'no', 'yes');
  T('4.1 α = −1, β = 255 is the real negative', IP.L.scaleAbs(-1, 255).every((v, r) => v === 255 - r) ? 'yes' : 'no', 'yes');
  T('4.1 the dull picture uses 103–142; stretching maps them to 0 and 255', (s => `${s.r1} ${s.r2} ${s.L[103]} ${s.L[142]}`)(P.stretchAuto(P.pic('dull'))), '103 142 0 255');
  /* problem 3 */
  T('4.1 200 = 11001000: planes 7, 6, 3', P.bitsOn(200).join(' '), '7 6 3'); T('4.1 binary of 200', P.binary(200), '11001000');
  T('4.1 top 4 planes of 200 = 200 AND 11110000 = 192', 200 & P.topMask(4), 192, 0);
  T('4.1 planes 0–2 of the board look like noise (neighbours differ about half the time)', P.planes(P.board()).slice(0, 3).every(pl => Math.abs(P.flips(pl) - 0.5) < 0.02) ? 'yes' : 'no', 'yes');
  T('4.1 plane 7 is smooth (neighbours differ under 5 %)', P.flips(P.planes(P.board())[7]) < 0.05 ? 'yes' : 'no', 'yes');
  T('4.1 rebuilding from the top 4 planes errs by under 8 levels on average', P.mae(P.board(), P.rebuild(P.board(), 4)) < 8 ? 'yes' : 'no', 'yes');
  T('4.1 rebuilding from all 8 planes is exact', P.mae(P.board(), P.rebuild(P.board(), 8)), 0, 0);
});
})(typeof window !== 'undefined' ? window : globalThis);
