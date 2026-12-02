/* tests_ch9_2.js — page 9.2: restoration when there is only noise (CH9.nf): mean, order-statistic and adaptive filters. */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, N = global.CH9.nf, R = IP.REST, S = N.SALT.flat(), P = N.PEP.flat(), ps = im => Math.round(N.psnr(im) * 100) / 100;
  /* problem 1: the four means on a window with one salt pixel, then one pepper pixel */
  T('9.2 salt window: arithmetic mean 1055 / 9 = 117.22', N.ASK.p1.arith, 117.2222, 5e-5);
  T('9.2 salt window: geometric mean (100^8 · 255)^(1/9) = 110.96', R.geo(S), 110.96, 5e-3);
  T('9.2 salt window: harmonic mean 9 / (8/100 + 1/255) = 107.24', N.ASK.p1.harm, 9 / (8 / 100 + 1 / 255), 1e-9);
  T('9.2 salt window: contraharmonic Q −1.5 = 104.62', N.ASK.p1.contra, 104.6164, 5e-5);
  T('9.2 … by hand: (8·0.1 + 255^−0.5) / (8·0.001 + 255^−1.5)', N.ASK.p1.contra, (0.8 + Math.pow(255, -0.5)) / (0.008 + Math.pow(255, -1.5)), 1e-9);
  T('9.2 salt window: the wrong sign Q +1.5 gives 152.28', R.contra(S, { Q: 1.5 }), 152.28, 5e-3);
  T('9.2 pepper window: geometric and harmonic means give 0', R.geo(P) + R.harm(P), 0, 0);
  T('9.2 pepper window: contraharmonic Q +1.5 gives exactly 100', R.contra(P, { Q: 1.5 }), 100, 1e-12);
  T('9.2 pepper window: Q −1.5 is 0/0, shown as 0 (np.nan_to_num)', R.contra(P, { Q: -1.5 }), 0, 0);
  const salt = N.noisy('salt', 0.1), pep = N.noisy('pepper', 0.1);
  T('9.2 salt noise only: every changed pixel is 255', salt.d.every((v, i) => v === N.board().d[i] || v === 255) ? 'yes' : 'no', 'yes');
  T('9.2 pepper noise only: every changed pixel is 0', pep.d.every((v, i) => v === N.board().d[i] || v === 0) ? 'yes' : 'no', 'yes');
  T('9.2 board, salt 0.1: PSNR noisy 13.84 dB', ps(salt), 13.84, 0.005);
  T('9.2 … contraharmonic 3 × 3 Q −1.5: 25.73 dB', ps(N.apply(salt, 'contra', 3, { Q: -1.5 })), 25.73, 0.005);
  T('9.2 … Q +1.5 (wrong sign): 11.87 dB, worse than the noisy picture', ps(N.apply(salt, 'contra', 3, { Q: 1.5 })), 11.87, 0.005);
  T('9.2 … harmonic 24.95 dB, arithmetic 20.07 dB', ps(N.apply(salt, 'harm', 3)) + ' ' + ps(N.apply(salt, 'arith', 3)), '24.95 20.07');
  T('9.2 board, pepper 0.1: contraharmonic Q +1.5 26.62 dB, geometric 10.56 dB', ps(N.apply(pep, 'contra', 3, { Q: 1.5 })) + ' ' + ps(N.apply(pep, 'geo', 3)), '26.62 10.56');
  /* problem 2: order statistics */
  const W = N.SORTW.flat();
  T('9.2 sorted window: 0 92 95 98 100 102 104 108 255', W.slice().sort((a, b) => a - b).join(' '), '0 92 95 98 100 102 104 108 255');
  T('9.2 … median 100, arithmetic 106.0', R.median(W) + ' ' + R.arith(W).toFixed(1), '100 106.0');
  T('9.2 … alpha-trimmed d = 2: 699 / 7 = 99.86', N.ASK.p2.alpha, 699 / 7, 1e-12);
  T('9.2 … max 255, min 0, midpoint 127.5', [R.max(W), R.min(W), R.mid(W)].join(' '), '255 0 127.5');
  T('9.2 alpha-trimmed d = 0 is the arithmetic mean, d = k² − 1 the median', [R.alpha(W, { d: 0 }) === R.arith(W), R.alpha(W, { d: 8 }) === R.median(W)].join(' '), 'true true');
  const mix = N.noisy('mix', 0.1, 10);
  T('9.2 board, Gaussian σ 10 + salt & pepper 0.1: noisy 15.43 dB', ps(mix), 15.43, 0.005);
  T('9.2 … 5 × 5: arithmetic 24.58, geometric 9.87, median 26.61, midpoint 14.76', ['arith', 'geo', 'median', 'mid'].map(k => ps(N.apply(mix, k, 5)).toFixed(2)).join(' '), '24.58 9.87 26.61 14.76');
  T('9.2 … 5 × 5 alpha-trimmed d 6 (Gonzalez\'s example) 26.52, d 14 26.86 (the best d)', ps(N.apply(mix, 'alpha', 5, { d: 6 })) + ' ' + ps(N.apply(mix, 'alpha', 5, { d: 14 })), '26.52 26.86');
  T('9.2 … 3 × 3 alpha-trimmed d 6: 27.16 dB', ps(N.apply(mix, 'alpha', 3, { d: 6 })), 27.16, 0.005);
  /* problem 3: adaptive filters */
  T('9.2 adaptive local: 120 − (100/400)(120 − 100) = 115', N.ASK.p3.local, 115, 1e-12);
  T('9.2 adaptive local: σ²η ≥ σ²L gives the local mean', N.localAt(120, 100, 80, 100), 100, 1e-12);
  const g = N.noisy('gauss', 0, 10);
  T('9.2 board, Gaussian σ 10: noisy 28.16, box 5 × 5 26.89, adaptive local 5 × 5 (σ²η 100) 32.81', [g, N.apply(g, 'arith', 5), N.local(g, 5, 100)].map(im => ps(im).toFixed(2)).join(' '), '28.16 26.89 32.81');
  const st = N.amedSteps(N.AW5, 7);
  T('9.2 adaptive median, 3 × 3: z_min = z_med = 0, level A fails', JSON.stringify(st.seen[0]), '{"k":3,"mn":0,"med":0,"mx":255,"A":false}');
  T('9.2 … 5 × 5: z_med 121 lies strictly between 0 and 255, level B keeps z_xy = 125', [st.seen[1].med, st.k, st.out].join(' '), '121 5 125');
  T('9.2 … the engine gives the same at the centre', (() => { const r = IP.adaptMedian(IP.fromRows(N.AW5), 7); return r.out.d[12] + ' ' + r.size[12]; })(), '125 5');
  T('9.2 … a 5 × 5 median would give 121, a 3 × 3 median 0', R.median(N.AW5.flat()) + ' ' + R.median(N.AW3.flat()), '121 0');
  const sp = N.noisy('sp', 0.25), am = N.amed(sp, 7);
  T('9.2 salt & pepper 0.25: median 3 × 3 24.19, 7 × 7 25.56, adaptive median (S_max 7) 29.93 dB', [N.median(sp, 3), N.median(sp, 7), am.out].map(im => ps(im).toFixed(2)).join(' '), '24.19 25.56 29.93');
  T('9.2 … 450 pixels needed a 5 × 5 window, 1 a 7 × 7', JSON.stringify(N.sizeCount(am.size, 7)), '{"3":69949,"5":450,"7":1}');
  T('9.2 … 91.37 % of the pixels the noise missed come out exactly as they were (level B)', (() => { const B = N.board(); let n = 0, k = 0; sp.d.forEach((v, i) => { if (v === B.d[i]) { n++; if (am.out.d[i] === v) k++; } }); return 100 * k / n; })(), 91.37, 0.005);
  const am2 = N.amed(mix, 7).out;
  T('9.2 mixed noise: adaptive median 28.09 dB, then adaptive local 5 × 5 30.00 dB', ps(am2) + ' ' + ps(N.local(am2, 5, 100)).toFixed(2), '28.09 30.00');
});
})(typeof window !== 'undefined' ? window : globalThis);
