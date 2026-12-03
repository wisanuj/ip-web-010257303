/* tests_ch1_3.js — tests of page 1.3 (ch1_3.js): thin-lens FOV, pixel size on the part, depth of field. Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, CH1 = global.CH1; if (!CH1 || !CH1.lens) return; const L = CH1.lens;
  /* problem 1: 2/3" sensor (8.8 × 6.6 mm), f = 25 mm, u = 300 mm */
  T('1.3 m = 25 / 275', L.m(25, 300), 25 / 275, 1e-12); T('1.3 FOV width = 96.8 mm', L.fov(8.8, 25, 300), 96.8, 1e-9); T('1.3 FOV height = 72.6 mm', L.fov(6.6, 25, 300), 72.6, 1e-9);
  T('1.3 FOV = sensor / m', L.fov(8.8, 25, 300), 8.8 / L.m(25, 300), 1e-9);
  T('1.3 f = 12 mm: FOV 211.2 mm', L.fov(8.8, 12, 300), 211.2, 1e-9); T('1.3 f = 12 mm: FOV height 158.4 mm', L.fov(6.6, 12, 300), 158.4, 1e-9);
  T('1.3 shortcut s·WD/f = 105.6 mm', L.fovShort(8.8, 25, 300), 105.6, 1e-9);
  T('1.3 thin lens: 1/f = 1/u + 1/v', 1 / L.v(25, 300) + 1 / 300, 1 / 25, 1e-12);
  T('1.3 angle of view, 25 mm: 2·atan(48.4/300) = 18.33°', L.aov(8.8, 25, 300), 2 * Math.atan(48.4 / 300) * 180 / Math.PI, 1e-9); T('1.3 the 12 mm lens sees wider (38.8°)', L.aov(8.8, 12, 300), 38.78, 0.01);
  T('1.3 the shortcut is 9.1 % larger at 300 mm', L.fovShort(8.8, 25, 300) / L.fov(8.8, 25, 300) - 1, 25 / 275, 1e-12);
  /* problem 2: pixel size on the part */
  const fw = L.fov(8.8, 25, 300), fh = L.fov(6.6, 25, 300);
  T('1.3 pixel pitch 2 MP = 8.8/1600 = 5.5 µm', L.pitch(8.8, 1600), 0.0055, 1e-12); T('1.3 mm/px = pitch / m', L.mmpx(fw, 1600), L.pitch(8.8, 1600) / L.m(25, 300), 1e-12);
  T('1.3 2 MP: 0.0605 mm per pixel', L.mmpx(fw, 1600), 0.0605, 1e-9); T('1.3 0.3 MP: 0.151 mm per pixel', L.mmpx(fw, 640), 0.15125, 1e-9); T('1.3 5 MP: 0.0395 mm per pixel', L.mmpx(fw, 2448), 96.8 / 2448, 1e-12);
  T('1.3 smallest defect (3 px) at 2 MP = 0.18 mm', L.minDefect(fw, 1600), 0.1815, 1e-9);
  T('1.3 the 0.2 mm scratch: 1.3 px at 0.3 MP (too few)', 0.2 / L.mmpx(fw, 640) < L.DEFECT_PX ? 'yes' : 'no', 'yes'); T('1.3 … 3.3 px at 2 MP (enough)', 0.2 / L.mmpx(fw, 1600), 3.3058, 1e-4);
  T('1.3 the cheapest camera that finds 0.2 mm is 2 MP', ['0.3', '2', '5'].find(k => 0.2 / L.mmpx(fw, L.RES[k][0]) >= L.DEFECT_PX), '2');
  const cr = L.crop('2', fw, fh); T('1.3 crop at 2 MP is ~6 mm / 0.0605 = 100 px wide', cr.im.w, 100, 1); T('1.3 crop pixel edges sit on the camera grid', ((cr.box[0] + fw / 2) / cr.mmpx) % 1 < 1e-6 || ((cr.box[0] + fw / 2) / cr.mmpx) % 1 > 1 - 1e-6 ? 'yes' : 'no', 'yes');
  /* the scratch shows in the 2 MP crop: the darkest pixel on its line is far below the plate */
  const dark = (c) => { let mn = 255; for (let x = 0; x < c.im.w; x++) { const X = c.box[0] + (x + 0.5) * c.mmpx, Yl = 1 + 0.1 * X, r = Math.floor((c.box[3] - Yl) / c.mmpx); for (let dr = -1; dr <= 1; dr++) { const rr = r + dr; if (rr >= 0 && rr < c.im.h) mn = Math.min(mn, c.im.d[rr * c.im.w + x]); } } return mn; };
  T('1.3 the scratch at 2 MP reaches below 125 (plate ≈ 168)', dark(cr) < 125 ? 'yes' : 'no', 'yes');
  const dotMin = (k, i) => { const c = L.crop(k, fw, fh), [X, Y] = L.DOTS[i], x = Math.floor((X - c.box[0]) / c.mmpx), y = Math.floor((c.box[3] - Y) / c.mmpx); let mn = 255;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < c.im.w && yy < c.im.h) mn = Math.min(mn, c.im.d[yy * c.im.w + xx]); } return mn; };
  T('1.3 0.3 MP: the 0.1 mm dot keeps under a third of its contrast (pixel > 135)', dotMin('0.3', 0) > 135 ? 'yes' : 'no', 'yes'); T('1.3 2 MP: the 0.1 mm dot reaches full darkness (< 100)', dotMin('2', 0) < 100 ? 'yes' : 'no', 'yes');
  /* problem 3 numbers and the worked example of the brief: f/8, c = 0.0055, f = 25, u = 300 */
  const q = L.limits(8, 0.0055, 25, 300);
  T('1.3 DOF approx f/8, 25 mm, 300 mm = 11.6 mm', L.dofApprox(8, 0.0055, 25, 300), 11.616, 1e-3); T('1.3 exact near limit 294.3 mm', q.near, 294.30, 0.01); T('1.3 exact far limit 305.9 mm', q.far, 305.92, 0.01);
  T('1.3 approx = 2Nc(m + 1)/m²', L.dofApprox(8, 0.0055, 25, 300), 2 * 8 * 0.0055 * (L.m(25, 300) + 1) / L.m(25, 300) ** 2, 1e-9);
  const E = L.EX.dof, q8 = L.limits(8, E.c, E.f, E.uf), q11 = L.limits(11, E.c, E.f, E.uf);
  T('1.3 c = one pixel = 0.0055 mm', E.c, 0.0055, 1e-12); T('1.3 belt: DOF approx at f/8 = 164.6 mm', L.dofApprox(8, E.c, E.f, E.uf), 164.59, 0.01);
  T('1.3 belt: exact f/8 near 626.4, far 793.3', q8.near + q8.far / 1000, 626.36 + 0.79326, 0.01); T('1.3 belt: at f/8 the 610 mm box blurs 1.25 px', L.blur(8, E.f, E.uf, 610) / E.c, 1.255, 0.001);
  T('1.3 belt: blur circle reaches c exactly at the far limit', L.blur(8, E.f, E.uf, q8.far), E.c, 1e-12); T('1.3 … and at the near limit', L.blur(8, E.f, E.uf, q8.near), E.c, 1e-12);
  T('1.3 belt: f/11 holds all three tops (near 602.6 ≤ 610, far 835 ≥ 790)', q11.near <= 610 && q11.far >= 790 ? 'yes' : 'no', 'yes'); T('1.3 belt: smallest standard stop = f/11', L.smallestN(), 11, 0);
  T('1.3 light f/11 relative to f/4 = (4/11)²', L.light(11), (4 / 11) ** 2, 1e-12); T('1.3 the box in focus is sharp at any stop', L.labelShot(1.4, 700).bpx, 0, 0);
  T('1.3 the 610 mm label: mm per pixel = c(u − f)/f = 0.204', L.labelShot(8, 610).mmpx, 0.0055 * 594 / 16, 1e-12); T('1.3 the 610 mm label at f/8 is not sharp', String(L.labelShot(8, 610).sharp), 'false');
  T('1.3 hyperfocal beyond u: far limit is infinite', String(L.limits(16, 0.0055, 16, 3000).far), 'Infinity');
});
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  /* the program block by block (▶): FOV, mm per pixel, the camera's picture by INTER_AREA, the dark blobs, the depth of field */
  const L = global.CH1.lens;
  T('1.3 ▶ 2/3", f 25, u 300: m 0.0909, FOV 96.8 × 72.6 mm', L.m(25, 300).toFixed(4) + ' ' + L.fov(8.8, 25, 300).toFixed(1) + ' ' + L.fov(6.6, 25, 300).toFixed(1), '0.0909 96.8 72.6');
  T('1.3 ▶ mm per pixel 0.3 / 2 / 5 MP', ['0.3', '2', '5'].map(r => L.camOf(r, 25, 300).mm.toFixed(4)).join(' '), '0.1512 0.0605 0.0395');
  T('1.3 ▶ the camera pictures: 40 × 30, 99 × 74, 152 × 114 (Python round)', ['0.3', '2', '5'].map(r => { const c = L.camOf(r, 25, 300); return c.w + 'x' + c.h; }).join(' '), '40x30 99x74 152x114');
  T('1.3 ▶ 2 MP, T 120: 5 blobs of 2, 8, 19, 53, 262 px', (() => { const d = L.darkObjs(L.camOf('2', 25, 300).img, 120); return d.n + ' ' + d.areas.join(','); })(), '5 2,8,19,53,262');
  T('1.3 ▶ 5 MP, T 120: 4, 18, 45, 125, 674', L.darkObjs(L.camOf('5', 25, 300).img, 120).areas.join(','), '4,18,45,125,674');
  T('1.3 ▶ 0.3 MP, T 120: 7 pieces (dots and scratch run together)', L.darkObjs(L.camOf('0.3', 25, 300).img, 120).n, 7, 0);
  T('1.3 ▶ f/8: sharp 626–793 mm, not all three boxes; f/11: 603–835, all', (() => { const a = L.dofOf(8), b = L.dofOf(11); return [Math.round(a.near), Math.round(a.far), a.all, Math.round(b.near), Math.round(b.far), b.all].join(' '); })(), '626 793 false 603 835 true');
});
})(typeof window !== 'undefined' ? window : globalThis);
