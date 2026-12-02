/* tests_ch9_3.js — page 9.3: periodic noise and notch filters (CH9.notch). */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, N9 = global.CH9.notch, B = N9.board(), M = N9.M, N = N9.N, F0 = N9.spec(B);
  /* problem 1: one sine A 20 at (0, 40) */
  const e = N9.EX1, g1 = N9.noisy(N9.sine(e.A, e.u0, e.v0)), G1 = N9.spec(g1);
  T('9.3 the board is 220 rows × 320 columns', B.h + ' × ' + B.w, '220 × 320');
  T('9.3 a sine at (0, 40): spikes at (110, 200) and (110, 120)', JSON.stringify(N9.spikes(0, 40)), '[[110,200],[110,120]]');
  T('9.3 … each of size A·MN/2 = 704,000', N9.spikeSize(20), 704000, 0);
  T('9.3 … the stripes repeat every 8 columns', N9.period(0, 40), 8, 1e-12);
  T('9.3 the pure sine has exactly A·MN/2 at its spike', N9.absAt(IP.specC(N9.sine(20, 0, 40)), 110, 200), 704000, 1e-6);
  T('9.3 measured |G| at the spike of the spoilt board', Math.round(N9.absAt(G1, 110, 200)), 719601, 2);
  T('9.3 … the board alone has about 20,030 there', Math.round(N9.absAt(F0, 110, 200)), 20030, 2);
  T('9.3 … and the board\'s largest |G| outside the middle box is far below it', N9.peaks(F0, 1, 5)[0].a < 150000 ? 'yes' : 'no', 'yes');
  T('9.3 PSNR of the spoilt board', IP.psnr(B, g1), 25.16, 0.005);
  T('9.3 u0 = 20 moves the pair to (130, 200) and (90, 120)', JSON.stringify(N9.spikes(20, 40)), '[[130,200],[90,120]]');
  /* finding the spikes */
  const pk1 = N9.peaks(G1, 2, 5); T('9.3 the two largest values outside the middle are the spikes', pk1.map(p => p.r + ',' + p.c).sort().join(' '), '110,120 110,200');
  T('9.3 one notch per pair', JSON.stringify(N9.pairs(pk1)), '[[0,40]]');
  const H1 = N9.H([[0, 40]], 5, 'butter', 4);
  T('9.3 Butterworth notch: 0 at both spikes', H1.f[110 * N + 200] + H1.f[110 * N + 120], 0, 0);
  T('9.3 … 0.5 at D0 from a spike', H1.f[110 * N + 205], 0.5, 1e-3);
  T('9.3 … and almost 1 at the centre', H1.f[110 * N + 160], 1, 1e-6);
  T('9.3 one sine removed: PSNR 25.16 → 43.01 dB', IP.psnr(B, N9.restore(G1, H1)), 43.01, 0.005);
  T('9.3 notch pass std ≈ A/√2 (14.56 vs 14.14)', N9.std(N9.pass(G1, H1)), 14.56, 0.005);
  T('9.3 notch pass + notch reject = the picture', (() => { const a = N9.pass(G1, H1), b = N9.restoreF(G1, H1); let m = 0; for (let i = 0; i < a.f.length; i++) m = Math.max(m, Math.abs(a.f[i] + b.f[i] - g1.d[i])); return m; })(), 0, 1e-9);
  /* problem 2: two sines */
  const g2 = N9.noisy(N9.sum(...N9.EX2.map(s => N9.sine(s.A, s.u0, s.v0)))), G2 = N9.spec(g2), both = [[0, 40], [30, 25]];
  T('9.3 two sines: PSNR of the spoilt board', IP.psnr(B, g2), 23.18, 0.005);
  T('9.3 the second sine\'s spikes: (140, 185) and (80, 135)', JSON.stringify(N9.spikes(30, 25)), '[[140,185],[80,135]]');
  T('9.3 the four largest values outside the middle give the two pairs', JSON.stringify(N9.pairs(N9.peaks(G2, 4, 5)).sort((a, b) => a[0] - b[0])), '[[0,40],[30,25]]');
  T('9.3 one pair only: 27.49 dB', IP.psnr(B, N9.restore(G2, N9.H([[0, 40]], 5))), 27.49, 0.005);
  T('9.3 two pairs: 42.16 dB', IP.psnr(B, N9.restore(G2, N9.H(both, 5))), 42.16, 0.005);
  T('9.3 two pairs, D0 3: 45.98 dB', IP.psnr(B, N9.restore(G2, N9.H(both, 3))), 45.98, 0.005);
  T('9.3 ideal D0 5: 41.28 dB, Gaussian 41.51 dB', [N9.H(both, 5, 'ideal'), N9.H(both, 5, 'gauss')].map(H => IP.psnr(B, N9.restore(G2, H)).toFixed(2)).join(' '), '41.28 41.51');
  T('9.3 Gaussian D0 20: H at the centre 0.542, mean 50.59', (() => { const H = N9.H(both, 20, 'gauss'); return H.f[110 * N + 160].toFixed(3) + ' ' + N9.mean(N9.restoreF(G2, H)).toFixed(2); })(), '0.542 50.59');
  T('9.3 Butterworth D0 20 keeps H(0, 0) = 0.983 but drops to 31.44 dB', (() => { const H = N9.H(both, 20, 'butter', 4); return H.f[110 * N + 160].toFixed(3) + ' ' + IP.psnr(B, N9.restore(G2, H)).toFixed(2); })(), '0.983 31.44');
  /* problem 3: scan lines every 4 rows */
  const sc = N9.scan(4, 40), g3 = N9.noisy(sc), G3 = N9.spec(g3), pk3 = N9.peaks(G3, 3, 5);
  T('9.3 scan lines: +30 on every 4th row, −10 elsewhere, mean 0', [sc.f[0], sc.f[N], N9.mean(sc)].map(v => v.toFixed(2)).join(' '), '30.00 -10.00 0.00');
  T('9.3 the pure pattern has spikes of 40·(M/4)·N = 704,000 at u = ±55 and 110', [55, 165, 0].map(r => Math.round(N9.absAt(IP.specC(sc), r, 160))).join(' '), '704000 704000 704000');
  T('9.3 … and nothing at u = ±27 or off the axis', Math.max(N9.absAt(IP.specC(sc), 83, 160), N9.absAt(IP.specC(sc), 55, 161)), 0, 1e-6);
  T('9.3 the three spikes found on the spoilt board: rows 0, 55, 165 of column 160', pk3.map(p => p.r + ',' + p.c).sort().join(' '), '0,160 165,160 55,160');
  T('9.3 … as notch centres (the Nyquist row stays as it is)', JSON.stringify(N9.pairs(pk3)), '[[-110,0],[55,0]]');
  T('9.3 scan lines: PSNR 23.36 → 41.84 dB with notches D0 3', [IP.psnr(B, g3), IP.psnr(B, N9.restore(G3, N9.H(N9.pairs(pk3), 3)))].map(v => v.toFixed(2)).join(' '), '23.36 41.84');
  T('9.3 a strip on the vertical axis (w 0, centre ±10 spared): 32.61 dB', IP.psnr(B, N9.restore(G3, N9.strip(0, 10))), 32.61, 0.005);
  T('9.3 the strip is 0 on the axis away from the centre, 1 near it', [N9.strip(0, 10).f[50 * N + 160], N9.strip(0, 10).f[105 * N + 160], N9.strip(0, 10).f[50 * N + 161]].join(' '), '0 1 1');
  T('9.3 notch pass of the scan lines: ≈ 34 on line rows, ≈ −11 between', (() => { const e3 = N9.pass(G3, N9.H(N9.pairs(pk3), 3)); return [e3.f[4 * N + 50], e3.f[N + 50]].map(v => Math.round(v)).join(' '); })(), '34 -11');
});
})(typeof window !== 'undefined' ? window : globalThis);
