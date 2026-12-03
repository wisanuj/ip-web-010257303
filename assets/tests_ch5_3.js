/* tests_ch5_3.js — the numbers of page 5.3's program walkthrough and the chapter 5 slides (adaptive thresholding) */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, W = global.CH5.w3, U = W.page();
  T('5.3 walkthrough: corner means 217.0 (top-left) and 54.9 (bottom-right)', `${W.cornerMean(0, 0).toFixed(1)} ${W.cornerMean(180, 280).toFixed(1)}`, '217.0 54.9');
  const o = W.otsu();
  T('5.3 walkthrough: Otsu T 129: 55.48 % black, 49.38 % of the paper black', `${o.T} ${(100 * W.black(o.bw)).toFixed(2)} ${(100 * o.s.fake).toFixed(2)}`, '129 55.48 49.38');
  const bg = W.bestGlobal();
  T('5.3: the best single T is 56 and finds 59.82 % of the ink', `${bg.T} ${(100 * bg.s.found).toFixed(2)}`, '56 59.82');
  const a = W.adapt(31, 10);
  T('5.3 walkthrough: mean 31 × 31 at the two corners: 213 and 54', `${a.mean.d[0]} ${a.mean.d[a.mean.d.length - 1]}`, '213 54');
  T('5.3 walkthrough: adaptive MEAN_C 31, 10: 13.26 % black, ink 100 %, paper 0.31 %', `${(100 * W.black(a.out)).toFixed(2)} ${(100 * a.s.found).toFixed(1)} ${(100 * a.s.fake).toFixed(2)}`, '13.26 100.0 0.31');
  T('5.3 walkthrough: the two pixels: ink 82 under T 142, paper 55 over T 45', W.PIX.map(([r, c]) => { const i = r * 320 + c; return `${U.img.d[i]} ${a.mean.d[i] - 10} ${a.out.d[i]}`; }).join(' | '), '82 142 0 | 55 45 255');
  T('5.3 walkthrough: GAUSSIAN_C 31, 10: 13.42 % black', (100 * W.black(W.adapt(31, 10, 'gaussian').out)).toFixed(2), '13.42');
  T('5.3: the underline stays black: blockSize 7 → 11.4 %, 19 → 99.3 %, smallest ≥ 99 % is 19', `${(100 * W.inside(W.adapt(7, 10).out)).toFixed(1)} ${(100 * W.inside(W.adapt(19, 10).out)).toFixed(1)} ${W.bmin()}`, '11.4 99.3 19');
  T('5.3: C 0 → 28.32 % paper black; C 30 → 79.82 % ink found', `${(100 * W.adapt(31, 0).s.fake).toFixed(2)} ${(100 * W.adapt(31, 30).s.found).toFixed(2)}`, '28.32 79.82');
  const p2 = W.p2();
  T('5.3: the 7 × 7 matrix: T[3,1] 71 → 255, T[3,3] 73 → 0; adaptive 7 black, T 75 gives 17', `${p2.T31} ${p2.g31} ${p2.T33} ${p2.g33} ${p2.blackA} ${p2.blackG}`, '71 255 73 0 7 17');
});
})(typeof window !== 'undefined' ? window : globalThis);
