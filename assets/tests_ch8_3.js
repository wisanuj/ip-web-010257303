/* tests_ch8_3.js — the numbers of page 8.3 (lowpass filtering in the frequency domain) */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, L = global.CH8.lp;
  /* problem 1: padding and H at D = D0 */
  const pq = L.PQ(L.ASK1.M, L.ASK1.N); T('8.3: the 220 × 320 board pads to P × Q = 440 × 640', pq.P + ' x ' + pq.Q, '440 x 640');
  T('8.3: the padded spectrum really is 440 × 640', L.spec(true).P + ' x ' + L.spec(true).Q, '440 x 640');
  T('8.3: (244, 352) lies D = 40 from the centre (220, 320)', IP.Dgrid(440, 640).f[244 * 640 + 352], 40, 1e-12);
  const v = L.atD0(2); T('8.3: ILPF at D = D0 is 1', v.ideal, 1, 0); T('8.3: BLPF (n = 2) at D = D0 is 0.5', v.butter, 0.5, 1e-12); T('8.3: GLPF at D = D0 is 0.607', v.gauss, 0.6065, 1e-4);
  T('8.3: BLPF at D = D0 is 0.5 for any order', [1, 3, 10].map(n => L.atD0(n).butter).join(','), '0.5,0.5,0.5');
  T('8.3: ILPF just outside D0 is 0', L.H('ideal', 40.01, 40), 0, 0);
  /* problem 2: the spatial kernel behind each filter */
  T('8.3: the ILPF kernel (D0 = 30) dips to about −13.5 % of its peak (side lobes → ringing)', L.lobe('ideal', 30), -0.135, 0.002);
  T('8.3: the GLPF kernel never goes below 0', L.lobe('gauss', 30), 0, 1e-6);
  T('8.3: BLPF n = 1 has no negative lobe either', L.lobe('butter', 30, 1), 0, 1e-3);
  T('8.3: BLPF n = 2 rings mildly (about −1.4 %)', L.lobe('butter', 30, 2), -0.0143, 0.001);
  T('8.3: BLPF n = 10 rings almost like the ideal filter', L.lobe('butter', 30, 10), -0.1185, 0.002);
  T('8.3: power inside D0 = 30 (padded board)', L.power(30), 96.62, 0.005); T('8.3: power inside D0 = 10', L.power(10), 93.37, 0.005);
  const P = t => IP.psnr(L.board(), IP.roundU8(L.filter(t, 30, 2)));
  T('8.3: PSNR against the board at D0 = 30: ideal 24.19, Butterworth 24.57, Gaussian 24.90', [P('ideal'), P('butter'), P('gauss')].map(x => x.toFixed(2)).join(','), '24.19,24.57,24.90');
  const row = L.row(IP.roundU8(L.filter('ideal', 30)));
  T('8.3: the ILPF overshoots past the chip edge (row 58 peaks at 115 just after the edge, 108 further on)', Math.max(...row.slice(35, 50)) + ' ' + row[60], '115 108');
  const bp = L.borders(IP.roundU8(L.filter('gauss', 10, 2, true))), bn = L.borders(IP.roundU8(L.filter('gauss', 10, 2, false))), b0 = L.borders(L.board());
  T('8.3: board top / bottom 3 rows', b0.top.toFixed(1) + ' ' + b0.bottom.toFixed(1), '101.7 88.7');
  T('8.3: GLPF D0 = 10 with zero padding: dark borders (zeros pulled in)', bp.top.toFixed(1) + ' ' + bp.bottom.toFixed(1), '58.0 50.9');
  T('8.3: … without padding: top and bottom pulled towards each other (wraparound)', bn.top.toFixed(1) + ' ' + bn.bottom.toFixed(1), '96.6 94.5');
  /* problem 3: the convolution theorem on stripes */
  T('8.3: 1 × 3 box at a period of 3 pixels: H = 0', L.Hf('box3', 1 / 3), 0, 1e-12); T('8.3: 1 × 3 box at a period of 2 pixels: H = −1/3', L.Hf('box3', 1 / 2), -1 / 3, 1e-12);
  T('8.3: the stripes really vanish (gain measured on the picture, period 3)', L.gain(3, 'box3'), 0, 1e-9); T('8.3: … and come back reversed at a third (period 2)', L.gain(2, 'box3'), -1 / 3, 1e-9);
  T('8.3: [1 4 6 4 1]/16 is cos⁴(πf): never negative', [2, 2.5, 3, 4, 6].every(p => L.Hf('gauss5', 1 / p) >= -1e-12 && Math.abs(L.Hf('gauss5', 1 / p) - Math.pow(Math.cos(Math.PI / p), 4)) < 1e-12) ? 'yes' : 'no', 'yes');
  T('8.3: 1 × 5 box: 0 at a period of 5, −0.2 at a period of 3', L.Hf('box5', 1 / 5).toFixed(4) + ' ' + L.Hf('box5', 1 / 3).toFixed(4), '0.0000 -0.2000');
  /* the program's check: a GLPF equals GaussianBlur with σ = Q/(2πD0), P/(2πD0) away from the border */
  const s = L.sigmaOf(40); T('8.3: σx, σy for D0 = 40 on 440 × 640', s.sx.toFixed(3) + ' ' + s.sy.toFixed(3), '2.546 1.751');
  const g = IP.roundU8(L.filter('gauss', 40)), ref = L.gaussXY(L.board(), s.sx, s.sy);
  T('8.3: GLPF D0 = 40 vs the matching spatial Gaussian: same inside (PSNR > 60 dB)', L.psnrIn(g, ref) > 60 ? 'yes' : 'no', 'yes');
  T('8.3: … but the borders differ (whole-picture PSNR about 33 dB)', IP.psnr(g, ref), 32.96, 0.05);
});
})(typeof window !== 'undefined' ? window : globalThis);
