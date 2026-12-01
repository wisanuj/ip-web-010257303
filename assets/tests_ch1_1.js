/* tests_ch1_1.js — tests of page 1.1 (ch1_1.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, CH1 = global.CH1, im = CH1.washers(), P = CH1.pipe(im), Pn = CH1.pipe(im, { blur: false }), Pf = CH1.pipe(im, { filter: false });
  const W = CH1.W, ideal = (R, r) => Math.PI * (R * R - r * r);
  T('1.1 washers: the pipeline finds 8 parts', P.parts.length, 8, 0);
  T('1.1 washers: 2 parts are NG', P.ng.length, 2, 0);
  T('1.1 washers: NG are the one without a hole and the small one', P.ng.map(p => p.hole === 0 ? 'nohole' : p.area < CH1.SPEC.areaLo ? 'small' : '?').sort().join(' '), 'nohole small');
  T('1.1 washers: a good washer measures within 2 % of π(22² − 8²) = 1319', P.parts.filter(p => p.ok).every(p => Math.abs(p.area - ideal(W.R, W.r)) < 0.02 * ideal(W.R, W.r)) ? 'yes' : 'no', 'yes');
  T('1.1 washers: the washer without a hole ≈ π·22² = 1521', Math.abs(P.ng.find(p => !p.hole).area - ideal(W.R, 0)) < 0.02 * ideal(W.R, 0) ? 'yes' : 'no', 'yes');
  T('1.1 washers: the small washer ≈ π(17² − 7²) = 754', Math.abs(P.ng.find(p => p.hole).area - ideal(W.Rs, W.rs)) < 0.03 * ideal(W.Rs, W.rs) ? 'yes' : 'no', 'yes');
  T('1.1 washers: good holes ≈ π·8² = 201 (within 10 %)', P.parts.filter(p => p.ok).every(p => Math.abs(p.hole - ideal(W.r, 0)) < 0.1 * ideal(W.r, 0)) ? 'yes' : 'no', 'yes');
  T('1.1 without the blur, dust adds objects (more than with it)', Pn.nObj > P.nObj ? 'yes' : 'no', 'yes');
  T('1.1 without the size filter, dust specks become NG "parts"', Pf.ng.length > 2 ? 'yes' : 'no', 'yes');
  T('1.1 the size filter alone still gives 8 parts without the blur', Pn.parts.length, 8, 0);
  T('1.1 Otsu T of the blurred washers lies between belt and metal (90…160)', P.T > 90 && P.T < 160 ? 'yes' : 'no', 'yes');
  /* the conveyor pattern: 2 bad parts in every 8 */
  T('1.1 line: 2 of 8 in the pattern are bad', CH1.line.pattern.filter(k => k !== 'ok').length, 2, 0);
  T('1.1 line: after 16 parts have passed the camera, 4 were bad', (() => { const v = 0.2, t = (CH1.line.camX - CH1.line.x0 + 15 * CH1.line.gap) / v + 1e-9; const c = CH1.line.counts(t, v); return c.n * 100 + c.ng; })(), 1604, 0);
  /* the five tasks */
  const K = CH1.tasks(), std = im => Math.sqrt(IP.stats(IP.hist(im)).var);
  T('1.1 tasks: equalization widens the dull picture (std grows over 2×)', std(K.enh.out) > 2 * std(K.enh.src) ? 'yes' : 'no', 'yes');
  T('1.1 tasks: median 3 removes most salt and pepper (pure 0/255 pixels drop below 1 %)', (() => { let n = 0; for (const v of K.res.out.d) if (v === 0 || v === 255) n++; return n / K.res.out.d.length < 0.01 ? 'yes' : 'no'; })(), 'yes');
  T('1.1 tasks: opening + closing leaves exactly the 8 washers', IP.label(K.mor.out).n - 1, 8, 0);
  T('1.1 tasks: analysis counts 8 parts', K.ana.L.n - 1, 8, 0);
});
})(typeof window !== 'undefined' ? window : globalThis);
