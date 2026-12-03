/* tests_ch3_4.js — tests of page 3.4 (ch3_4.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, P = global.CH3.persp, near = (a, b, e) => Math.abs(a - b) <= e;
  /* the camera and the label photo */
  const c1 = P.corners1(), cam1 = P.cam1();
  T('3.4 camera: a point straight below the target lands at the picture centre', cam1.project([0, 0, 0]).map(v => +v.toFixed(6)).join(' '), `${P.CAM1.cx} ${P.CAM1.cy}`);
  T('3.4 label corners in the photo keep their order: TL left of TR, TL above BL', c1[0][0] < c1[1][0] && c1[0][1] < c1[3][1] && c1[3][0] < c1[2][0] ? 'yes' : 'no', 'yes');
  T('3.4 label corners stay inside the 360 × 240 photo for every tilt 0…60°', [0, 15, 30, 45, 60].every(t => P.corners1(t).every(([x, y]) => x > 8 && y > 8 && x < 352 && y < 232)) ? 'yes' : 'no', 'yes');
  T('3.4 the far edge looks shorter than the near edge (perspective)', Math.hypot(c1[1][0] - c1[0][0], c1[1][1] - c1[0][1]) < Math.hypot(c1[2][0] - c1[3][0], c1[2][1] - c1[3][1]) ? 'yes' : 'no', 'yes');
  T('3.4 a homography has 8 unknowns; 2 equations per point pair → 4 pairs', P.UNK.persp / 2, 4, 0); T('3.4 an affine map: 6 unknowns → 3 pairs', P.UNK.affine / 2, 3, 0);
  /* straightening with the true corners */
  const H1 = IP.persp4(c1, P.DST1);
  T('3.4 H sends the four photo corners to the rectangle corners', c1.map(p => IP.mapPt(H1, p).map(v => Math.round(v)).join(',')).join(' '), '0,0 239,0 239,149 0,149');
  T('3.4 H also sends an inner label point to the right label pixel (u 150, v 60)', (q => near(q[0], 150, 1e-6) && near(q[1], 60, 1e-6) ? 'yes' : 'no')(IP.mapPt(H1, cam1.project([...P.labelXY(150, 60), 0]))), 'yes');
  const R1 = P.rectify(P.photo1(), c1), off = c1.map(([x, y], i) => [x + (i % 2 ? 5 : -5), y + 4]), Roff = P.rectify(P.photo1(), off);
  T('3.4 straightened at the true corners it is much closer to the label than with corners 6 px off', P.mad(R1.out, P.label()) < 0.5 * P.mad(Roff.out, P.label()) ? 'yes' : 'no', 'yes');
  T('3.4 corner error of corners moved (±5, 4) = √41 ≈ 6.40 px', P.cornerErr(off, c1), Math.sqrt(41), 1e-9);
  /* affine is not enough */
  const A45 = P.affineFix();
  T('3.4 affine (3 points) leaves the 4th corner over 50 px off at 45° tilt', A45.left > 50 ? 'yes' : 'no', 'yes');
  T('3.4 … its top edge is 239 px but the bottom edge longer (a taper)', A45.bottom > A45.top + 30 ? 'yes' : 'no', 'yes');
  T('3.4 camera straight down (tilt 0°): affine is exact (leftover < 0.01 px)', P.affineFix(0).left < 0.01 ? 'yes' : 'no', 'yes');
  T('3.4 the leftover grows with tilt', P.affineFix(15).left < P.affineFix(30).left && P.affineFix(30).left < P.affineFix(60).left ? 'yes' : 'no', 'yes');
  T('3.4 the label\'s left and right edges meet (vanishing point) above the photo', (v => v && v[1] < 0 ? 'yes' : 'no')(P.meet(c1[0], c1[3], c1[1], c1[2])), 'yes');
  T('3.4 seen straight down they are parallel (no meeting point within 10⁶ px)', (v => !v || Math.hypot(...v) > 1e6 ? 'yes' : 'no')(P.meet(...[0, 3, 1, 2].map(i => P.corners1(0)[i]))), 'yes');
  /* the top-down view */
  const c3 = P.corners3(), rod = P.rodPhoto();
  T('3.4 rod length on the table = √(120² + 50²) = 130 mm', P.ROD_LEN, 130, 1e-12);
  [0.5, 1].forEach(s => { const H = P.topView(c3, s).H, a = IP.mapPt(H, rod[0]), b = IP.mapPt(H, rod[1]); T(`3.4 top view at ${s} mm/px measures the rod as 130 mm`, Math.hypot(b[0] - a[0], b[1] - a[1]) * s, 130, 1e-6); });
  T('3.4 top view size at 0.5 mm/px = 520 × 440', P.topSize(0.5).join(' × '), '520 × 440');
  T('3.4 the sheet\'s corners land at (60, 200) … (460, 400) at 0.5 mm/px', P.dst3(0.5).map(p => p.join(',')).join(' '), '60,200 460,200 460,400 60,400');
  T('3.4 one scale for the whole photo gets the far rod wrong by over 20 mm', Math.abs(P.naive().mm - 130) > 20 ? 'yes' : 'no', 'yes');
  const Hc = P.planeH(P.cam3()), Ht = P.topView(c3, 0.5).H;
  T('3.4 the washer looks like an ellipse in the photo (short/long radius < 0.85)', P.roundness(p => IP.mapPt(Hc, p), P.WASHER.c, P.WASHER.R) < 0.85 ? 'yes' : 'no', 'yes');
  T('3.4 … and round again in the top view (> 0.999)', P.roundness(p => IP.mapPt(Ht, IP.mapPt(Hc, p)), P.WASHER.c, P.WASHER.R) > 0.999 ? 'yes' : 'no', 'yes');
  T('3.4 the sheet\'s corners lie inside the 400 × 260 photo', c3.every(([x, y]) => x > 8 && y > 8 && x < 392 && y < 252) ? 'yes' : 'no', 'yes');
  /* the program walkthrough (▶) */
  { const m = P.measure(0.5);
    T('3.4 ▶ the sheet corners typed in (0.1 px)', JSON.stringify(P.C3R()), '[[102.6,140.6],[287.2,106.8],[324.3,179.1],[115.5,223]]');
    T('3.4 ▶ top view at 0.5 mm/px is 520 × 440', m.w + ' ' + m.h, '520 440');
    T('3.4 ▶ H bottom row (6 decimals)', m.H[2].map(v => v.toFixed(6)).join(' '), '0.000006 0.002349 1.000000');
    T('3.4 ▶ the rod measured in the top view: 130.0 mm', m.L.toFixed(1), '130.0');
    T('3.4 ▶ … the same at 1 mm per pixel', P.measure(1).L.toFixed(1), '130.0');
    T('3.4 ▶ one scale for the whole photo: 99.0 mm (near edge 213.4 px)', P.naiveR().L.toFixed(1) + ' ' + P.naiveR().edge.toFixed(1), '99.0 213.4');
    T('3.4 ▶ affine from three corners: 112.9 mm', P.affineR(0.5).L.toFixed(1), '112.9'); }
});
})(typeof window !== 'undefined' ? window : globalThis);
