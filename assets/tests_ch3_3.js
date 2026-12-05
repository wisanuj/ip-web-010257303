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

  /* ---------- the bicubic engine (ip.js: IP.cubicW, IP.cubicK, IP.cubic1, 'cubic' in IP.warp and IP.resize) ---------- */
  const W = t => IP.cubicW(t), ts = Array.from({ length: 100 }, (_, k) => k / 100);
  T('3.3 cubic weights at t = 0 are (0, 1, 0, 0): a pixel position returns the pixel', W(0).join(' '), '0 1 0 0');
  T('3.3 cubic weights at t = 0.5 = (−0.09375, 0.59375, 0.59375, −0.09375)', W(0.5).join(' '), '-0.09375 0.59375 0.59375 -0.09375');
  T('3.3 cubic weights add up to 1 for t = 0, 0.01 … 0.99 (and with A = −0.5)', Math.max(...ts.map(t => Math.abs(W(t).reduce((a, b) => a + b) - 1)), ...ts.map(t => Math.abs(IP.cubicW(t, -0.5).reduce((a, b) => a + b) - 1))), 0, 1e-12);
  T('3.3 cubic weights are the kernel h(s) at the distances 1 + t, t, 1 − t, 2 − t', Math.max(...ts.flatMap(t => W(t).map((w, i) => Math.abs(w - IP.cubicK([1 + t, t, 1 - t, 2 - t][i]))))), 0, 1e-12);
  T('3.3 cubic weights are mirror images: w(1 − t) = w(t) reversed', Math.max(...ts.flatMap(t => W(1 - t).map((w, i) => Math.abs(w - W(t)[3 - i])))), 0, 1e-12);
  T('3.3 the outer two weights are negative for 0 < t < 1', ts.slice(1).every(t => W(t)[0] < 0 && W(t)[3] < 0) ? 'yes' : 'no', 'yes');
  T('3.3 the kernel: h(0) = 1, h(1) = h(2) = 0, h(1.5) = −0.09375, 0 beyond 2', [0, 1, 2, 1.5, 2.5, -1.5].map(s => A.clean(IP.cubicK(s))).join(' '), '1 0 0 -0.09375 0 -0.09375');
  /* a straight ramp: Keys's A = −0.5 follows it exactly; OpenCV's A = −0.75 only at t = 0, 0.5 and 1, off by at most 0.0481 of a step elsewhere */
  const ramp1 = (t, a) => IP.cubic1([-1, 0, 1, 2], t, a) - t;
  T('3.3 A = −0.5 reproduces a straight ramp exactly at every t', Math.max(...ts.map(t => Math.abs(ramp1(t, -0.5)))), 0, 1e-12);
  T('3.3 A = −0.75 reproduces a ramp at t = 0 and 0.5', Math.abs(ramp1(0)) + Math.abs(ramp1(0.5)), 0, 1e-12);
  T('3.3 A = −0.75 misses a ramp by at most 0.0481 of a step (t ≈ 0.21): "up to 4.8 %"', Math.max(...Array.from({ length: 1001 }, (_, k) => Math.abs(ramp1(k / 1000)))), 0.0481, 5e-5);
  const flat = IP.img(9, 7); flat.d.fill(137);
  T('3.3 a constant picture stays constant: resize cubic ×3, ×0.5 and warp cubic (border = the same value)', [IP.resize(flat, 27, 21, 'cubic'), IP.resize(flat, 5, 4, 'cubic'), IP.warp(flat, IP.rotMat([4, 3], 33, 1.4), 9, 7, 'cubic', 137)].every(o => o.d.every(v => v === 137)) ? 'yes' : 'no', 'yes');
  const row6 = IP.fromRows([[10, 10, 10, 90, 90, 90]]);
  T('3.3 cv.resize ×2 cubic of 10 10 10 90 90 90 (by hand: 1.5625 → 2 and 98.4 → 98)', Array.from(IP.resize(row6, 12, 1, 'cubic').d).join(' '), '10 10 10 7 2 28 72 98 93 90 90 90');
  T('3.3 … and linear stays inside 10 … 90', Array.from(IP.resize(row6, 12, 1, 'linear').d).join(' '), '10 10 10 10 10 30 70 90 90 90 90 90');
  T('3.3 warpAffine shift by half a pixel, cubic, border 0: 3 before the edge, 98 after it, the left end 11 (border 0 outside)', Array.from(IP.warp(row6, [[1, 0, -0.5], [0, 1, 0]], 6, 1, 'cubic', 0).d).join(' '), '11 3 50 98 98 45');
  T('3.3 a ramp shifted by half a pixel (t = 0.5) stays a ramp with cubic', Array.from(IP.warp(IP.fromRows([[20, 40, 60, 80, 100, 120, 140]]), [[1, 0, -0.5], [0, 1, 0]], 7, 1, 'cubic', 0).d).slice(1, 5).join(' '), '50 70 90 110');
  T('3.3 uint8 saturates: ×2 cubic of 0 0 0 255 255 255 gives 0 and 255 where the float value is −26.9 and 281.9', (o => [o.d[4], o.d[7], IP.cubic1([0, 0, 0, 255], 0.75).toFixed(1), IP.cubic1([0, 255, 255, 255], 0.25).toFixed(1)].join(' '))(IP.resize(IP.fromRows([[0, 0, 0, 255, 255, 255]]), 12, 1, 'cubic')), '0 255 -26.9 281.9');
  const cr4 = A.crop(A.part()), zc4 = A.zoom(cr4, 'cubic');
  T('3.3 resize cubic ×8 equals warpAffine cubic with the same scale wherever all 16 neighbours are inside', (() => { const k = 8, M = [[k, 0, (k - 1) / 2], [0, k, (k - 1) / 2]], wq = IP.warp(cr4, M, zc4.w, zc4.h, 'cubic', 0); let bad = 0, n = 0;
    for (let y = 0; y < zc4.h; y++) for (let x = 0; x < zc4.w; x++) { const sx = (x + 0.5) / k - 0.5, sy = (y + 0.5) / k - 0.5; if (sx < 1 || sy < 1 || sx >= cr4.w - 2 || sy >= cr4.h - 2) continue; n++; if (wq.d[y * zc4.w + x] !== zc4.d[y * zc4.w + x]) bad++; } return n > 20000 ? bad : -1; })(), 0, 0);
  T('3.3 a colour picture: each channel of resize cubic equals the gray result', (() => { const c3 = IP.rgb(cr4.w, cr4.h); for (let i = 0; i < cr4.d.length; i++) { c3.d[3 * i] = cr4.d[i]; c3.d[3 * i + 1] = 255 - cr4.d[i]; c3.d[3 * i + 2] = cr4.d[i]; }
    const o = IP.resize(c3, 64, 48, 'cubic'), g = IP.resize(cr4, 64, 48, 'cubic'), gi = IP.resize(IP.img(cr4.w, cr4.h, cr4.d.map(v => 255 - v)), 64, 48, 'cubic'); let bad = 0; for (let i = 0; i < g.d.length; i++) if (o.d[3 * i] !== g.d[i] || o.d[3 * i + 2] !== g.d[i] || o.d[3 * i + 1] !== gi.d[i]) bad++; return bad; })(), 0, 0);

  /* ---------- problem 4: the hand example ---------- */
  const E4 = A.at4(A.EX4.f, A.EX4.t);
  T('3.3 p4 the four pixels used are f(−1 … 2) = 10 10 10 90', E4.q.join(' '), '10 10 10 90');
  T('3.3 p4 (a) c0 = h(1.5) = −0.75 (3.375 − 11.25 + 12 − 4) = −0.09375', E4.w[0], -0.09375, 1e-15); T('3.3 p4 3.375 − 11.25 + 12 − 4 = 0.125', 3.375 - 11.25 + 12 - 4, 0.125, 1e-15);
  T('3.3 p4 c1 = h(0.5) = 1.25 × 0.125 − 2.25 × 0.25 + 1 = 0.59375', E4.w[1], 0.59375, 1e-15); T('3.3 p4 by hand: 1.25 × 0.125 − 2.25 × 0.25 + 1', 1.25 * 0.125 - 2.25 * 0.25 + 1, 0.59375, 1e-15);
  T('3.3 p4 (b) the value = 10.9375 − 8.4375 = 2.5', E4.cub, 2.5, 1e-12); T('3.3 p4 10 (c0 + c1 + c2) = 10.9375 and 90 c3 = −8.4375', [10 * (E4.w[0] + E4.w[1] + E4.w[2]), 90 * E4.w[3]].join(' '), '10.9375 -8.4375');
  T('3.3 p4 c0 + c1 + c2 = 1.09375', E4.w[0] + E4.w[1] + E4.w[2], 1.09375, 1e-15);
  T('3.3 p4 uint8: 2.5 → 3; bilinear and nearest give 10', [E4.u8, E4.lin, E4.near].join(' '), '3 10 10');
  T('3.3 p4 the same through IP.warp (the row 10 10 10 10 90 90 shifted by half a pixel, INTER_CUBIC): 3 at x = 2', IP.warp(IP.fromRows([[10, 10, 10, 10, 90, 90]]), [[1, 0, -0.5], [0, 1, 0]], 6, 1, 'cubic', 10).d[2], 3, 0);
  T('3.3 p4 on the bright side: f(2.5) = 90 (c1 + c2 + c3) + 10 c0 = 98.4375 − 0.9375 = 97.5', A.curve4(A.EX4.f, 2.5, 'cubic'), 97.5, 1e-12);
  T('3.3 p4 by hand: 90 × 1.09375 = 98.4375, 10 × 0.09375 = 0.9375', [90 * 1.09375, 10 * 0.09375].join(' '), '98.4375 0.9375');
  T('3.3 p4 the whole cubic curve of the example spans 1.1 … 98.9 (pixels 10 … 90)', (R => [R.lo.toFixed(1), R.hi.toFixed(1), R.fmin, R.fmax].join(' '))(A.range4(A.EX4.f)), '1.1 98.9 10 90');
  T('3.3 p4 linear never leaves the range of its two neighbours on the example row', Math.min(...Array.from({ length: 321 }, (_, k) => A.curve4(A.EX4.f, -2 + k / 64, 'linear'))) + ' ' + Math.max(...Array.from({ length: 321 }, (_, k) => A.curve4(A.EX4.f, -2 + k / 64, 'linear'))), '10 90');
  const K4 = A.at4(A.EX4.f, 0.5, -0.5);
  T('3.3 p4 step 6: Keys A = −0.5: c0 −0.0625, c1 0.5625, value 10.625 − 5.625 = 5, bright side 95', [K4.w[0], K4.w[1], 10 * (K4.w[0] + K4.w[1] + K4.w[2]), 90 * K4.w[3], K4.cub, A.curve4(A.EX4.f, 2.5, 'cubic', -0.5)].join(' '), '-0.0625 0.5625 10.625 -5.625 5 95');
  T('3.3 p4 step 1: the distances at t = 0.5 are 1.5 0.5 0.5 1.5', [1 + 0.5, 0.5, 1 - 0.5, 2 - 0.5].join(' '), '1.5 0.5 0.5 1.5');
  /* the start of the sim shows nothing that is asked */
  const S0 = A.at4(A.START4.f, A.START4.t), R0 = A.range4(A.START4.f);
  T('3.3 p4 start: a smooth curve at t = 0.3, not the example', A.START4.t !== 0.5 && A.START4.f.join() !== A.EX4.f.join() && Math.abs(S0.w[0] + 0.09375) > 0.01 && Math.abs(S0.cub - 2.5) > 1 ? 'yes' : 'no', 'yes');
  T('3.3 p4 start readout: weights −0.11025 0.83125 0.32625 −0.04725', S0.w.map(v => String(+v.toFixed(5))).join(' '), '-0.11025 0.83125 0.32625 -0.04725');
  T('3.3 p4 start readout: nearest 100, linear 115, cubic 116.9425 (uint8 117)', [S0.near, S0.lin, S0.cub.toFixed(4), S0.u8].join(' '), '100 115 116.9425 117');
  T('3.3 p4 start: the smooth curve does not overshoot (40 … 190)', [R0.lo, R0.hi].map(v => v.toFixed(1)).join(' '), '40.0 190.0');
  T('3.3 p4 presets: an edge 10 | 90 dips to 1.1 and peaks 8.9 above 90; one bright pixel dips to 0.0 and peaks at 200', [A.range4(A.PRESET4.edge).lo.toFixed(1), (A.range4(A.PRESET4.edge).hi - 90).toFixed(1), A.range4(A.PRESET4.spot).lo.toFixed(1), A.range4(A.PRESET4.spot).hi.toFixed(1)].join(' '), '1.1 8.9 0.0 200.0');
  T('3.3 p4 nearest/linear/cubic agree at the pixels themselves', A.POS4.every((p, i) => ['nearest', 'linear', 'cubic'].every(m => Math.abs(A.curve4(A.START4.f, p, m) - A.START4.f[i]) < 1e-9)) ? 'yes' : 'no', 'yes');

  /* ---------- problem 4: the plate crop ×8 (and block 5 of the program) ---------- */
  const PL = A.plate4();
  T('3.3 p4 crop ranges: source 56–186, bilinear 57–186, bicubic 28–205', [...PL.crop, ...PL.lin, ...PL.cub].join(' '), '56 186 57 186 28 205');
  T('3.3 p4 row 76: source rows 8–11 span 60–181 (row 9 alone 62–181)', [...PL.src4, ...PL.src9].join(' '), '60 181 62 181');
  T('3.3 p4 row 76: nearest 62–181, linear 62–180, cubic 42–193', [...PL.rowN, ...PL.rowL, ...PL.rowC].join(' '), '62 181 62 180 42 193');
  T('3.3 p4 bilinear never leaves the range of its 4 nearest source pixels (0 of 35840)', PL.overL.n + ' ' + PL.overL.all, '0 35840');
  T('3.3 p4 bicubic: 2017 of 35840 pixels (5.6 %) more than 10 levels outside it (1567 below, 450 above)', [PL.overC.n, PL.overC.lo, PL.overC.hi, (100 * PL.overC.n / PL.overC.all).toFixed(1)].join(' '), '2017 1567 450 5.6');
  T('3.3 ▶ block 5 prints big_l[76, 26:42]', A.npRow(PL.sliceL), '[172 175 170 156 142 128 114 100  86  72  65  65  65  64  64  64]');
  T('3.3 ▶ block 5 prints big_c[76, 26:42]', A.npRow(PL.sliceC), '[183 180 172 161 147 131 115  99  84  71  60  52  46  43  43  46]');
  T('3.3 ▶ block 5 prints crop.min() … big_c.max()', [...PL.crop, ...PL.lin, ...PL.cub].join(' '), '56 186 57 186 28 205');
  T('3.3 ▶ block 5 "change": bicubic up to 183 (bilinear 175), down to 43 (bilinear 64)', [Math.max(...PL.sliceC), Math.max(...PL.sliceL), Math.min(...PL.sliceC), Math.min(...PL.sliceL)].join(' '), '183 175 43 64');
  T('3.3 ▶ block 4 with INTER_CUBIC: 160 × 224', (z => z.h + ' ' + z.w)(A.zoom(A.crop(A.part()), 'cubic', 8)), '160 224');
  T('3.3 ▶ NumPy-style printing pads to the widest value', A.npRow([177, 98, 64]), '[177  98  64]');
});
})(typeof window !== 'undefined' ? window : globalThis);
