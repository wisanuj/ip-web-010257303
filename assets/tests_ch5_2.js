/* tests_ch5_2.js — the numbers of page 5.2's program walkthrough and the chapter 5 slides (the iterative method and Otsu) */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, W = global.CH5.w2, P = W.parts();
  T('5.2: the 10 pixels: rounds 86 → 110 → 132.5 → 132.5', W.tenRounds().map(r => r.next).join(' '), '110 132.5 132.5');
  const ti = W.tiny();
  T('5.2: the 16 pixels: σ²_B(100) = 5655.1, ret = 70, ties 70…179, η 0.967', `${ti.at100.sb.toFixed(1)} ${ti.o.T} ${ti.ties[0]}…${ti.ties[ti.ties.length - 1]} ${ti.eta.toFixed(3)}`, '5655.1 70 70…179 0.967');
  const it = W.iter(P.img);
  T('5.2 walkthrough: the iterative method on the parts: 3 rounds, T 84.28 → 116.82', `${it.R.length} ${it.R[0].T.toFixed(2)} ${it.T.toFixed(2)}`, '3 84.28 116.82');
  const o = W.otsu(P.img);
  T('5.2 walkthrough: Otsu on the parts: T 94, σ²_B 1810.5, η 0.955', `${o.T} ${o.max.toFixed(1)} ${o.eta.toFixed(3)}`, '94 1810.5 0.955');
  const s = W.sbNp(IP.hist(P.img));
  T('5.2 walkthrough: NumPy\'s formula gives the same T and σ²_B as OpenCV', `${W.nanargmax(s)} ${s[W.nanargmax(s)].toFixed(1)}`, '94 1810.5');
  const N = W.noisy(40), oN = W.otsu(N), bN = IP.threshold(N, oN.T), B = W.blur(N, 5), oB = W.otsu(B), bB = IP.threshold(B, oB.T);
  T('5.2 walkthrough: noise σ 40: Otsu T 103, 3,689 objects, 14.25 % wrong', `${oN.T} ${W.count(bN)} ${(100 * IP.wrong(bN, P.truth)).toFixed(2)}`, '103 3689 14.25');
  T('5.2 walkthrough: GaussianBlur 5 × 5 first: T 115, 8 objects, 0.47 % wrong', `${oB.T} ${W.count(bB)} ${(100 * IP.wrong(bB, P.truth)).toFixed(2)}`, '115 8 0.47');
  const a40 = W.at3(40, 0), b40 = W.at3(40, 5);
  T('5.2: problem 3 as the page computes it: 14.25 % → 0.47 %', `${(100 * a40.w).toFixed(2)} ${(100 * b40.w).toFixed(2)}`, '14.25 0.47');
});
})(typeof window !== 'undefined' ? window : globalThis);
