/* tests_ch7_1.js — tests of page 7.1 (ch7_1.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, D = global.CH7.der, d1 = D.d1(D.F), d2 = D.d2(D.F);
  T('7.1 f′ = f(x + 1) − f(x): 0 −10 −10 −10 −10 0 0 0 70 −70 0 0 0 50 0 0 0', d1.slice(0, 17).join(' '), '0 -10 -10 -10 -10 0 0 0 70 -70 0 0 0 50 0 0 0');
  T('7.1 f″ = f(x + 1) + f(x − 1) − 2f(x): −10 0 0 0 10 0 0 70 −140 70 0 0 50 −50 0 0', d2.slice(1, 17).join(' '), '-10 0 0 0 10 0 0 70 -140 70 0 0 50 -50 0 0');
  T('7.1 asked: f′(3) = −10, f″(5) = 10, f″(9) = −140', [d1[3], d2[5], d2[9]].join(' '), '-10 10 -140');
  T('7.1 along the ramp f′ is never 0 (a thick edge), f″ is 0 inside it', [2, 3, 4].every(x => d1[x] !== 0 && d2[x] === 0) ? 'yes' : 'no', 'yes');
  T('7.1 the step gives a zero crossing between x = 13 and 14', JSON.stringify(D.zeroCross(d2).filter(p => p[0] >= 12)), '[[13,14]]');
  T('7.1 at the point f″ (−140) is twice as strong as f′ (±70)', Math.abs(d2[9]) / Math.abs(d1[9]), 2, 0);
  const r = D.row(D.blurred()), r2 = D.d2(r), zc = D.zeroCross(r2, 4).map(p => p[0] + D.EDGE.x0);
  T('7.1 the blurred board, row 58: the chip edge gives one strong zero crossing near column 109–110', zc.some(x => x >= 107 && x <= 111) ? 'yes' : 'no', 'yes');
  T('7.1 … f′ there is a hill several pixels wide (the edge is a ramp)', D.d1(r).filter(v => v !== null && v > 4).length >= 3 ? 'yes' : 'no', 'yes');
  const N = D.noise(5);
  T('7.1 noise σ 5: f′ amplifies it about √2 (≈ 7.1)', Math.abs(N.d1 / N.f - Math.SQRT2) < 0.06 ? 'yes' : 'no', 'yes');
  T('7.1 noise σ 5: f″ amplifies it about √6 (≈ 12.2)', Math.abs(N.d2 / N.f - Math.sqrt(6)) < 0.12 ? 'yes' : 'no', 'yes');
  T('7.1 the Laplacian of the board has both signs at each edge (double edge)', (() => { const L = IP.Laplacian(D.blurred()); let p = 0, n = 0; L.f.forEach(v => { if (v > 8) p++; if (v < -8) n++; }); return p > 100 && n > 100 ? 'yes' : 'no'; })(), 'yes');
});
})(typeof window !== 'undefined' ? window : globalThis);
