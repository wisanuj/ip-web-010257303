/* tests_ch3_3.js — tests of page 3.3 (ch3_3.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, A = global.CH3.aff, cl = M => M.map(r => r.map(A.clean).join(' ')).join(' / ');
  /* problem 1: the matrix of cv.getRotationMatrix2D((100, 70), 90, 1) and where (150, 70) lands */
  T('3.3 getRotationMatrix2D((100, 70), 90) = [0 1 30 / −1 0 170]', cl(IP.rotMat([100, 70], 90)), '0 1 30 / -1 0 170');
  T('3.3 compose(rotate 90° about the centre) equals it', cl(A.compose({ ang: 90 })), '0 1 30 / -1 0 170');
  T('3.3 (150, 70) lands at (100, 20)', IP.mapPt(IP.rotMat([100, 70], 90), [150, 70]).map(A.clean).join(' '), '100 20');
  T('3.3 translation only: [1 0 tx / 0 1 ty]', cl(A.compose({ tx: 40, ty: -20 })), '1 0 40 / 0 1 -20');
  T('3.3 scale ×1.5 about the centre keeps the centre', IP.mapPt(A.compose({ sx: 1.5, sy: 1.5 }), A.C).map(A.clean).join(' '), '100 70');
  T('3.3 scale about the origin (0, 0): [1.5 0 0 / 0 1.5 0]', cl(A.compose({ sx: 1.5, sy: 1.5, c: [0, 0] })), '1.5 0 0 / 0 1.5 0');
  T('3.3 rotating about the origin moves the centre far off (30°)', (p => Math.hypot(p[0] - 100, p[1] - 70) > 40 ? 'yes' : 'no')(IP.mapPt(A.compose({ ang: 30, c: [0, 0] }), A.C)), 'yes');
  T('3.3 shear k = 0.5 about the centre: a point 20 rows below moves 10 to the right', IP.mapPt(A.compose({ sh: 0.5 }), [100, 90]).map(A.clean).join(' '), '110 90');
  T('3.3 order matters: rotate·translate ≠ translate·rotate', (() => { const P = A.mul(A.R(30), A.T(40, 0)), Q = A.mul(A.T(40, 0), A.R(30)); return Math.abs(P[0][2] - Q[0][2]) > 1 ? 'yes' : 'no'; })(), 'yes');
  T('3.3 the 3 × 3 form ends in [0 0 1]', A.h3(IP.rotMat([0, 0], 30))[2].join(' '), '0 0 1');
  T('3.3 compose equals getAffineTransform from three mapped points', (() => { const M = A.compose({ tx: 12, ty: -7, ang: 25, sx: 1.2, sy: 0.8, sh: 0.3 }), P = [[0, 0], [150, 10], [20, 120]], F = IP.affine3(P, P.map(p => IP.mapPt(M, p)));
    return M.flat().every((v, i) => Math.abs(v - F.flat()[i]) < 1e-9) ? 'yes' : 'no'; })(), 'yes');
  /* problem 2: forward mapping leaves holes */
  const sm = A.small(), F2 = (m, k) => { const g = A.map2(m, k); return A.forward(sm, g.M, g.w, g.h); };
  T('3.3 forward ×2: 300 of the 400 output pixels stay empty', F2('scale', 2).holes, 300, 0); T('3.3 forward ×2: no overlaps', F2('scale', 2).over, 0, 0);
  T('3.3 forward ×1.5: 125 of 225 empty', F2('scale', 1.5).holes, 125, 0); T('3.3 forward ×3: 800 of 900 empty', F2('scale', 3).holes, 800, 0);
  T('3.3 forward rotate 30°: 12 holes and 8 overlaps', F2('rotate', 30).holes * 100 + F2('rotate', 30).over, 1208, 0);
  T('3.3 rotation keeps the area: the region is 100 ± 15 pixels', Math.abs(F2('rotate', 30).inReg - 100) <= 15 ? 'yes' : 'no', 'yes');
  T('3.3 rotate 0°: no holes, no overlaps', F2('rotate', 0).holes + F2('rotate', 0).over, 0, 0);
  T('3.3 inverse mapping fills every region pixel (×2)', (() => { const g = A.map2('scale', 2), I = A.inverse(sm, g.M, g.w, g.h), F = A.forward(sm, g.M, g.w, g.h); let bad = 0;
    for (let i = 0; i < I.d.length; i++) if (F.region[i] && I.d[i] === 0) bad++; return bad; })(), 0, 0);
  T('3.3 inverse ×2 equals cv.resize nearest-by-centres: each source pixel becomes a 2 × 2 block', (() => { const g = A.map2('scale', 2), I = A.inverse(sm, g.M, g.w, g.h); let ok = 1;
    for (let r = 0; r < 20; r++) for (let c = 0; c < 20; c++) if (I.d[r * 20 + c] !== sm.d[(r >> 1) * 10 + (c >> 1)]) ok = 0; return ok; })(), 1, 0);
  /* problem 3: bilinear */
  const B = A.bilin(A.Q, 0.25, 0.5);
  T('3.3 bilinear top row at x 0.25: 10 + 0.25(20 − 10) = 12.5', B.top, 12.5, 1e-12); T('3.3 bilinear bottom row: 30 + 0.25(40 − 30) = 32.5', B.bot, 32.5, 1e-12);
  T('3.3 bilinear value at (0.25, 0.5) = 22.5', B.f, 22.5, 1e-12);
  T('3.3 the weights form: (1−a)(1−b)f00 + a(1−b)f10 + (1−a)b f01 + ab f11', (1 - 0.25) * 0.5 * 10 + 0.25 * 0.5 * 20 + 0.75 * 0.5 * 30 + 0.25 * 0.5 * 40, 22.5, 1e-12);
  T('3.3 IP.warp linear gives 23 at (0.25, 0.5) (uint8 rounding)', IP.warp(IP.fromRows([[10, 20], [30, 40]]), [[1, 0, -0.25], [0, 1, -0.5]], 1, 1, 'linear').d[0], 23, 0);
  T('3.3 nearest at (0.25, 0.5) takes the bottom-left 30 (b = 0.5 rounds down the rows)', A.nearest(A.Q, 0.25, 0.5), 30, 0);
  T('3.3 bilinear at the corners gives the corner values', [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => A.bilin(A.Q, a, b).f).join(' '), '10 20 30 40');
  const part = A.part(), cr = A.crop(part), zn = A.zoom(cr, 'nearest'), zl = A.zoom(cr, 'linear');
  T('3.3 the crop ×8 is 224 × 160', zn.w * 1000 + zn.h, 224160, 0);
  T('3.3 nearest ×8 uses only the crop\'s own values; linear makes new ones', (() => { const s = new Set(cr.d), nN = [...new Set(zn.d)].filter(v => !s.has(v)).length, nL = [...new Set(zl.d)].filter(v => !s.has(v)).length; return nN === 0 && nL > 20 ? 'yes' : 'no'; })(), 'yes');
  T('3.3 the part picture is 200 × 140, hole dark, plate bright', part.d[82 * 200 + 56] < 50 && part.d[60 * 200 + 45] > 140 ? 'yes' : 'no', 'yes');
  /* the program walkthrough (▶) */
  T('3.3 ▶ the plate corner (30, 25) moved by (40, −20)', IP.mapPt([[1, 0, 40], [0, 1, -20]], [30, 25]).map(v => A.pyf(v, 1)).join(' '), '70.0 5.0');
  T('3.3 ▶ getRotationMatrix2D((100, 70), 30, 1) rounded as NumPy prints it', IP.rotMat([100, 70], 30, 1).map(r => r.map(v => A.pyf(v)).join(' ')).join(' | '), '0.866 0.5 -21.603 | -0.5 0.866 59.378');
  T('3.3 ▶ the 3-point shear (bottom-left corner +30)', A.shear3(30).map(r => r.map(v => A.pyf(v)).join(' ')).join(' | '), '1.0 0.333 -8.333 | 0.0 1.0 0.0');
  T('3.3 ▶ forward mapping ×2 of the plate leaves 84000 of 112000 pixels empty', (r => r.holes + ' ' + r.size)(A.forwardK(A.part(), 2)), '84000 112000');
  T('3.3 ▶ the zoomed crop is 160 × 224', (z => z.h + ' ' + z.w)(A.zoom(A.crop(A.part()), 'nearest', 8)), '160 224');
  T('3.3 ▶ Python float printing: 0 → 0.0, 70 → 70.0, −21.60254 → −21.603', [0, 70, -21.602540378443862].map(v => A.pyf(v)).join(' '), '0.0 70.0 -21.603');
});
})(typeof window !== 'undefined' ? window : globalThis);
