/* tests_ch1_4.js — tests of page 1.4 (ch1_4.js): photon energies, band lookup, the synthetic circuit board in three bands, the caps picture.
   Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, S = global.CH1.spec;
  /* E = hc / λ */
  T('1.4: E of green light, 550 nm = 2.25 eV', S.energy(550e-9), 2.2543, 1e-3); T('1.4: E of a 0.1 nm X-ray = 12.4 keV', S.energy(1e-10) / 1000, 12.398, 1e-3);
  T('1.4: E at 1 pm (gamma) = 1.24 MeV', S.energy(1e-12) / 1e6, 1.2398, 1e-3); T('1.4: E at 10 µm (thermal IR) = 0.124 eV', S.energy(10e-6), 0.12398, 1e-4);
  T('1.4: shorter wavelength, more energy (ratio 550 nm / 0.1 nm = 5500)', S.energy(1e-10) / S.energy(550e-9), 5500, 1e-6);
  T('1.4: band of 1 pm, 0.1 nm, 300 nm, 550 nm, 10 µm, 3 cm, 10 m', [1e-12, 1e-10, 3e-7, 5.5e-7, 1e-5, 0.03, 10].map(l => S.bandOf(l).k).join(' '), 'gamma xray uv vis ir micro radio');
  T('1.4: band limits printed', [1e-11, 1e-8, 4e-7, 7e-7, 1e-3, 1].map(S.fmtLen).join(', '), '10 pm, 10 nm, 400 nm, 700 nm, 1 mm, 1 m');
  T('1.4: the bar: 550 nm falls inside the visible band', S.bandAtX(S.xOf(5.5e-7)).k, 'vis'); T('1.4: the bar runs short → long', S.xOf(1e-12) < S.xOf(1e-9) && S.xOf(1e-9) < S.xOf(1e-6) && S.xOf(1e-6) < S.xOf(1) ? 'yes' : 'no', 'yes');
  /* the board */
  const P = S.pcb(), w = P.w, X = (x, y) => P.xray.d[Math.round(y) * w + Math.round(x)];
  const crop = IP.img(P.pkg.x1 - P.pkg.x0, P.pkg.y1 - P.pkg.y0);
  for (let y = 0; y < crop.h; y++) for (let x = 0; x < crop.w; x++) crop.d[y * crop.w + x] = P.xray.d[(y + P.pkg.y0) * w + x + P.pkg.x0];
  T('1.4: X-ray: 25 dark solder balls under the package (threshold 80, labels)', IP.label(IP.threshold(crop, 80, 255, 'binary_inv')).n - 1, 25, 0);
  const visCrop = IP.img(crop.w, crop.h); for (let y = 0; y < crop.h; y++) for (let x = 0; x < crop.w; x++) visCrop.d[y * crop.w + x] = IP.Y(...P.vis.d.slice(3 * ((y + P.pkg.y0) * w + x + P.pkg.x0), 3 * ((y + P.pkg.y0) * w + x + P.pkg.x0) + 3));
  T('1.4: visible: no ball shows through the package (same threshold finds none)', IP.label(IP.threshold(visCrop, 10, 255, 'binary_inv')).n - 1, 0, 0);
  T('1.4: two balls have voids', P.voids.length, 2, 0);
  P.voids.forEach(v => { const o = P.balls[0]; T(`1.4: X-ray: void in ball [${v.r}][${v.c}] is ≥ 10 levels brighter than the same spot of a sound ball`, X(v.x, v.y) - X(o.x + v.dx, o.y + v.dy) >= 10 ? 'yes' : 'no', 'yes'); });
  T('1.4: X-ray: the broken trace shows a bright gap (≥ 50 levels above the trace)', X((P.gap.x0 + P.gap.x1) / 2, P.gap.y) - X(P.gap.x0 - 4, P.gap.y) >= 50 ? 'yes' : 'no', 'yes');
  T('1.4: thermal: the hottest part is R2', P.hot.name, 'R2'); T('1.4: thermal: R2 ≈ 96 °C', P.hot.T, 96, 1.5);
  T('1.4: thermal: regulator U2 ≈ 72 °C, warmer than the chip U1', P.parts[1].T > P.parts[0].T && Math.abs(P.parts[1].T - 72) < 1.5 ? 'yes' : 'no', 'yes');
  T('1.4: inferno colour: cold end dark, hot end light', IP.Y(...S.inferno(0)) < 10 && IP.Y(...S.inferno(1)) > 230 ? 'yes' : 'no', 'yes');
  /* the first program */
  const C = S.caps();
  T('1.4: img.shape of the caps picture', S.shapeOf(C), '(200, 320, 3)'); T('1.4: img.shape of a 640 × 480 colour picture', S.shapeOf({ w: 640, h: 480, c: 3 }), '(480, 640, 3)');
  T('1.4: the red cap at img[72, 72] prints [B G R] = [40 40 220]', S.bgrAt(C, 72, 72).join(' '), '40 40 220');
  T('1.4: the blue cap prints [220 80 40]: read as RGB it would look red', S.bgrAt(C, 104, 258).join(' '), '220 80 40');
  T('1.4: plt.imshow without cvtColor swaps red and blue', Array.from(IP.swapRB(C).d.slice(3 * (72 * 320 + 72), 3 * (72 * 320 + 72) + 3)).join(' '), '40 40 220');
  T('1.4: the red channel of the red cap is bright, the blue channel dark', IP.channel(C, 0).d[72 * 320 + 72] - IP.channel(C, 2).d[72 * 320 + 72], 180, 0);
});
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  /* the program block by block (▶): caps.png */
  const IP = global.IP, S = global.CH1.spec, im = S.caps(), m = S.chanMeans(im);
  T('1.4 ▶ channel means B, G, R', [m.b, m.g, m.r].map(v => v.toFixed(1)).join(' '), '147.1 152.3 153.9');
  T('1.4 ▶ gray value of the red cap at (72, 72): 94', IP.grayOf(im).d[72 * im.w + 72], 94, 0);
  T('1.4 ▶ swapping R and B turns the red cap blue: [B G R] read as [R G B]', IP.swapRB(im).d.slice(3 * (72 * im.w + 72), 3 * (72 * im.w + 72) + 3).join(','), '40,40,220');
});
})(typeof window !== 'undefined' ? window : globalThis);
