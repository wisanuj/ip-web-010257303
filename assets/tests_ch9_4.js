/* tests_ch9_4.js — page 9.4: the inverse, Wiener and constrained least squares filters (CH9.wien). */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, W = global.CH9.wien, E = W.EX, B = W.board(), n = W.nums();
  /* problem 1: the inverse filter */
  const H9 = W.H(E.L, E.th);
  T('9.4 motion L 9 on 320 columns: smallest |H| ≈ 0.0017', n.hmin, 0.0016992, 1e-6);
  T('9.4 … so the inverse amplifies the noise up to ≈ 588 times', n.gmax, 588.5, 0.1);
  T('9.4 the asked gain at |H| = 0.01 is 1/|H| = 100', W.gain.inv(0.01), 100, 1e-9);
  T('9.4 |H| along the centre row: 160 values from v = 0 (where it is 1) to N/2 − 1', W.row(H9).length + ' ' + W.row(H9)[0].toFixed(6), '160 1.000000');
  T('9.4 the row holds the smallest |H| (a horizontal blur changes only along v)', Math.min(...W.row(H9)), n.hmin, 1e-12);
  T('9.4 no noise, circular blur: the inverse gives the original back (cv.PSNR of identical pictures, 361.2 dB)', n.inv0, 361.2, 0.05);
  T('9.4 rounding to uint8 alone: the inverse falls to about 22.5 dB, below the blurred picture (27.8 dB)', [n.invR.toFixed(1), n.degR.toFixed(1), n.invR < n.degR ? 'worse' : 'better'].join(' '), '22.5 27.8 worse');
  T('9.4 σ 1: blurred 27.73 dB, plain inverse 12.15 dB', [n.deg1, n.inv1].map(v => v.toFixed(2)).join(' '), '27.73 12.15');
  T('9.4 σ 1: inverse cut at ε 0.1 → 29.97 dB (better than the blurred picture)', n.eps1, 29.97, 0.01);
  T('9.4 σ 1: inverse limited to D0 60 (Butterworth n 10) → 27.49 dB, hardly better', n.D01, 27.49, 0.01);
  T('9.4 the best ε on the scan is 0.1', n.bE1, 0.1, 1e-9);
  /* problem 2: Wiener */
  T('9.4 Wiener gains with K 0.01 at |H| 0.01, 0.1, 1', E.gains.map(a => W.gain.wiener(a, 0.01).toFixed(3)).join(','), '0.990,5.000,0.990');
  T('9.4 Wiener peak 1/(2√K) = 5 at |H| = √K = 0.1', [W.peak(0.01).at, W.peak(0.01).g].map(v => v.toFixed(3)).join(','), '0.100,5.000');
  T('9.4 the gain really peaks at √K (a little to either side is lower)', W.gain.wiener(0.1, 0.01) > W.gain.wiener(0.09, 0.01) && W.gain.wiener(0.1, 0.01) > W.gain.wiener(0.11, 0.01) ? 'yes' : 'no', 'yes');
  T('9.4 σ 1: the best K on the scan is 0.01', n.bK1, 0.01, 1e-9);
  T('9.4 σ 1: Wiener at the best K → 31.30 dB', n.w1, 31.30, 0.01);
  T('9.4 the board has var(f) = 454.4, so the rule σ²/var(f) gives K ≈ 0.0022 for σ 1', [n.var.toFixed(1), n.rule1.toFixed(4)].join(' '), '454.4 0.0022');
  T('9.4 … Wiener at the rule\'s K → 29.79 dB (a start, 1.5 dB below the best)', n.wRule1, 29.79, 0.01);
  T('9.4 σ 2: best K 0.025, 27.61 → 29.32 dB', [n.bK2.toFixed(4), n.deg2.toFixed(2), n.w2.toFixed(2)].join(' '), '0.0251 27.61 29.32');
  T('9.4 σ 5: the best Wiener (K 0.05) is no better than the blurred picture', [n.bK5.toFixed(3), n.w5 <= n.deg5 ? 'not better' : 'better'].join(' '), '0.050 not better');
  /* problem 3: CLS, the comparison and the borders */
  T('9.4 |P|² of the Laplacian: 0 at the centre, 64 at the highest frequency', (() => { const L2 = W.lap2(4, 4); return L2[2 * 4 + 2].toFixed(3) + ' ' + L2[0].toFixed(3); })(), '0.000 64.000');
  T('9.4 CLS with γ = 0 is the inverse filter', (() => { const a = W.Wcls(H9, 0), b = W.Winv(H9); let e = 0; for (let i = 0; i < a.re.length; i++) e = Math.max(e, Math.abs(a.re[i] - b.re[i]), Math.abs(a.im[i] - b.im[i])); return e; })(), 0, 1e-9);
  T('9.4 σ 1: best γ ≈ 0.00126 → CLS 32.03 dB', [n.bG1.toExponential(2), n.c1.toFixed(2)].join(' '), '1.26e-3 32.03');
  T('9.4 ranking at σ 1: CLS > Wiener > inverse (ε) > blurred > plain inverse', n.c1 > n.w1 && n.w1 > n.e1 && n.e1 > n.deg1 && n.deg1 > n.inv1 ? 'yes' : 'no', 'yes');
  T('9.4 a real (reflect101) blur restored with the circular model: 29.78 dB instead of 31.30', [n.realW.toFixed(2), n.circW.toFixed(2)].join(' '), '29.78 31.30');
  T('9.4 … error in the 10-pixel border 7.14, inside 5.23', [n.realF.frame, n.realF.inside].map(v => v.toFixed(2)).join(' '), '7.14 5.23');
  T('9.4 … mirrored to 2M × 2N first: 31.32 dB, border error 3.72', [n.mirW.toFixed(2), n.mirF.frame.toFixed(2)].join(' '), '31.32 3.72');
  /* the engine's shortcuts agree with doing it the long way */
  const D1 = W.degrade(B, E.L, E.th, 1), F = W.spec(B), Wk = W.Wwiener(H9, 0.01), f = W.apply(D1, Wk);
  let s = 0; for (let i = 0; i < f.f.length; i++) { const e = f.f[i] - B.d[i]; s += e * e; } const pf = 10 * Math.log10(255 * 255 / (s / f.f.length));
  T('9.4 Parseval: the PSNR from the spectra equals the float PSNR in the picture', W.psnrF(F, D1.G, Wk), pf, 1e-8);
  T('9.4 the scan\'s value at K 0.01 equals psnrF', W.scan(F, D1.G, H9, 'wiener', -2, -2, 1)[0].p, W.psnrF(F, D1.G, Wk), 1e-9);
  T('9.4 the uint8 PSNR is also best at K 0.01 (not at K 10^±0.1)', (() => { const p = k => W.psnr(B, W.restore(D1, 'wiener', k)); return p(0.01) >= p(Math.pow(10, -2.1)) && p(0.01) >= p(Math.pow(10, -1.9)) ? 'yes' : 'no'; })(), 'yes');
  T('9.4 the degraded picture is uint8 (whole numbers 0…255)', D1.g.f.every(v => v === Math.round(v) && v >= 0 && v <= 255) ? 'yes' : 'no', 'yes');
  T('9.4 the blur keeps the mean (h sums to 1): the float blur\'s mean = the board\'s', (() => { const g = W.degrade(B, E.L, E.th, 0).g.f; let a = 0, b = 0; g.forEach(v => { a += v; }); B.d.forEach(v => { b += v; }); return a / g.length - b / B.d.length; })(), 0, 1e-9);
});
})(typeof window !== 'undefined' ? window : globalThis);
