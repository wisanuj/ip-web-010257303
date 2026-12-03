/* tests_ch10_1.js — page 10.1: erosion and dilation (CH10.ed): the grid by hand, the parts scene, the reflected kernel. */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, E = global.CH10.ed, nz = IP.nz, sq = E.grid('square');
  /* problem 1: a 5 × 5 square */
  T('10.1 the square preset has 25 pixels', nz(sq), 25, 0);
  T('10.1 square ⊖ 3 × 3 rectangle = 3 × 3 = 9 pixels', nz(E.op(sq, 'erode', E.SE('rect3'))), E.ASK.p1.erRect, 0);
  T('10.1 square ⊖ 3 × 3 cross = 9 pixels too', nz(E.op(sq, 'erode', E.SE('cross3'))), 9, 0);
  T('10.1 square ⊕ 3 × 3 rectangle = 7 × 7 = 49 pixels', nz(E.op(sq, 'dilate', E.SE('rect3'))), E.ASK.p1.dilRect, 0);
  T('10.1 square ⊕ 3 × 3 cross = 49 − 4 corners = 45 pixels', nz(E.op(sq, 'dilate', E.SE('cross3'))), E.ASK.p1.dilCross, 0);
  T('10.1 … the four corners of the 7 × 7 stay empty with the cross', [[1, 2], [1, 8], [7, 2], [7, 8]].every(([r, c]) => !E.op(sq, 'dilate', E.SE('cross3')).d[r * 12 + c]) ? 'yes' : 'no', 'yes');
  T('10.1 square with the 5 × 5 ellipse: erosion 1 pixel, dilation 73', nz(E.op(sq, 'erode', E.SE('ell5'))) + ' ' + nz(E.op(sq, 'dilate', E.SE('ell5'))), '1 73');
  T('10.1 probe at (2, 5), erosion with the cross: covers 5 cells, the top one is 0 → 0', (() => { const P = E.probe(sq, 'erode', E.SE('cross3'), 2, 5); return P.cells.length + ' ' + P.vals.filter(v => !v).length + ' ' + P.out; })(), '5 1 0');
  T('10.1 probe agrees with cv.erode at every pixel of the bridge preset', (() => { const A = E.grid('bridge'), K = E.SE('cross3'), R = E.op(A, 'erode', K); for (let r = 0; r < 9; r++) for (let c = 0; c < 12; c++) if (E.probe(A, 'erode', K, r, c).out !== R.d[r * 12 + c]) return 'no'; return 'yes'; })(), 'yes');
  T('10.1 probe at a corner: cells outside the picture have no effect', (() => { const P = E.probe(E.grid('dot'), 'dilate', E.SE('rect3'), 0, 0); return P.cells.length + ' ' + P.vals.length; })(), '9 4');
  const br = E.grid('bridge');
  T('10.1 bridge preset: 44 pixels, 3 objects; a 3 × 3 erosion leaves 12 pixels in 2 objects', `${nz(br)} ${E.count(br)} ${nz(E.op(br, 'erode', E.SE('rect3')))} ${E.count(E.op(br, 'erode', E.SE('rect3')))}`, '44 3 12 2');
  /* problem 2: the parts scene */
  const S = E.scene(), a = o => E.apply({ it: 1, border: 'def', ...o });
  T('10.1 scene: 14 objects, 14,158 object pixels', E.count(S.bw) + ' ' + nz(S.bw), '14 14158');
  T('10.1 scene: threshold 120 of the gray picture', IP.same(S.bw, IP.threshold(S.gray, 120)) ? 'yes' : 'no', 'yes');
  T('10.1 erosion 3 × 3 rectangle: 9 objects (−6 dust, +1 broken wire), 11,888 pixels', a({ op: 'erode', shape: 'rect', k: 3 }).n + ' ' + a({ op: 'erode', shape: 'rect', k: 3 }).px, E.ASK.p2.er3 + ' 11888');
  T('10.1 dilation 3 × 3 rectangle: 13 objects (the crack closes), 16,494 pixels', a({ op: 'dilate', shape: 'rect', k: 3 }).n + ' ' + a({ op: 'dilate', shape: 'rect', k: 3 }).px, E.ASK.p2.di3 + ' 16494');
  T('10.1 the dust: six specks of 1–2 pixels', IP.label(S.bw, 8).stats.slice(1).filter(s => s.area <= 4).length, 6, 0);
  T('10.1 the wire joins the left washer and a pin: one object of 3,603 pixels', IP.label(S.bw, 8).stats.slice(1).some(s => s.area === 3603) ? 'yes' : 'no', 'yes');
  const pinsJoined = k => { const L = IP.label(a({ op: 'erode', shape: 'ellipse', k }).out, 8); const p = L.labels[182 * 320 + 279], q = L.labels[182 * 320 + 296]; return p && q && p === q; };
  T('10.1 the touching pins stay joined after a 9 × 9 ellipse erosion, part at 11 × 11', (pinsJoined(9) ? 'joined' : 'apart') + ' ' + (pinsJoined(11) ? 'joined' : 'apart'), 'joined apart');
  T('10.1 erosion counts: ellipse 9 → 20 (the plate breaks), ellipse 11 → 13, rectangle 7 → 17', [a({ op: 'erode', shape: 'ellipse', k: 9 }).n, a({ op: 'erode', shape: 'ellipse', k: 11 }).n, a({ op: 'erode', shape: 'rect', k: 7 }).n].join(' '), '20 13 17');
  T('10.1 iterations: a 3 × 3 twice = a 5 × 5 once (9,750 pixels)', E.apply({ op: 'erode', shape: 'rect', k: 3, it: 2, border: 'def' }).px + ' ' + a({ op: 'erode', shape: 'rect', k: 5 }).px, '9750 9750');
  T('10.1 border trap: BORDER_CONSTANT 0 leaves 11,564 pixels instead of 11,888', E.apply({ op: 'erode', shape: 'rect', k: 3, it: 1, border: 'zero' }).px, 11564, 0);
  T('10.1 … the difference is the rail: 3 rows × 320 = 960 against 2 rows × 318 = 636', (() => { const d = a({ op: 'erode', shape: 'rect', k: 3 }).out, z = E.apply({ op: 'erode', shape: 'rect', k: 3, it: 1, border: 'zero' }).out; let n1 = 0, n0 = 0; for (let y = 192; y < 200; y++) for (let x = 0; x < 320; x++) { if (d.d[y * 320 + x]) n1++; if (z.d[y * 320 + x]) n0++; } return n1 + ' ' + n0; })(), '960 636');
  /* problem 3: the reflected kernel */
  const show = im => { const o = []; for (let r = 3; r <= 5; r++) { let s = ''; for (let c = 4; c <= 6; c++) s += im.d[r * 12 + c] ? '1' : '0'; o.push(s); } return o.join(' '); };
  T('10.1 cv.dilate of one pixel with the L └ gives the L turned half a turn ┐', show(E.cvDilate(E.grid('dot'), E.LK)), '111 001 001');
  T('10.1 the textbook A ⊕ K of one pixel is the L itself └', show(E.gzDilate(E.grid('dot'), E.LK)), '100 100 111');
  T('10.1 with a symmetric kernel the two dilations agree', IP.same(E.cvDilate(E.grid('tee'), IP.getSE('cross', 3)), E.gzDilate(E.grid('tee'), IP.getSE('cross', 3))) ? 'yes' : 'no', 'yes');
  T('10.1 duality not(erode(A, K)) = dilate(not A, K) with the L, anchor centre and top-left', [E.dual(E.grid('tee'), E.LK), E.dual(E.grid('bridge'), E.LK, [0, 0]), E.dual(E.scene().bw, E.LK)].join(','), 'true,true,true');
  T('10.1 anchor (0, 0) shifts the dilation of one pixel by one row and column', (() => { const a0 = IP.morph(E.grid('dot'), 'dilate', IP.getSE('rect', 3), { anchor: [0, 0] }); return a0.d[3 * 12 + 3] + ' ' + a0.d[4 * 12 + 5] + ' ' + a0.d[5 * 12 + 6]; })(), '255 255 0');
  /* the intro figure */
  const I = E.intro(); T('10.1 intro figure: A 18, A ⊖ B 5, A ⊕ B 36 pixels', [nz(I.A), nz(I.er), nz(I.di)].join(' '), '18 5 36');
});
})(typeof window !== 'undefined' ? window : globalThis);
