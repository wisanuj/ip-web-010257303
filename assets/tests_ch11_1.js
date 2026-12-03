/* tests_ch11_1.js — page 11.1: the Hough transform (CH11.hough): ρ(θ) curves on a grid and their accumulator, HoughLines and HoughLinesP on
   the conveyor picture, HoughCircles on the coin tray, and every number the page and its program print. */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, H = global.CH11.hough, DEG = H.DEG, r2 = v => Math.round(v * 100) / 100;
  const ln = L => L.map(l => `${l.rho}/${Math.round(l.theta / DEG)}/${l.votes}`).join(' ');
  const cs = R => R.map(c => `${c[0]},${c[1]},${H.f1(c[2])}`).join(' | ');

  /* ---------- problem 1: three points on x + y = 4 ---------- */
  T('11.1 grid 1: ρ of (4, 0), (2, 2), (0, 4) at θ = 0°: 4, 2, 0', H.PTS1.map(p => r2(H.rho(...p, 0))).join(' '), '4 2 0');
  T('11.1 … at θ = 90°: 0, 2, 4', H.PTS1.map(p => r2(H.rho(...p, 90))).join(' '), '0 2 4');
  T('11.1 … at θ = 45°: all 2.83', H.PTS1.map(p => r2(H.rho(...p, 45))).join(' '), '2.83 2.83 2.83');
  T('11.1 the asked ρ = 4/√2', H.ASK1.rho, 2.8284271, 1e-6);
  T('11.1 the curves of (4, 0) and (0, 4) cross at θ = 45°', H.cross([4, 0], [0, 4]).theta, 45, 1e-9);
  T('11.1 … at ρ = 2.83', H.cross([4, 0], [0, 4]).rho, 2.8284271, 1e-6);
  T('11.1 the curves of (4, 0) and (2, 2) cross there too', H.cross([4, 0], [2, 2]).theta + ' ' + r2(H.cross([4, 0], [2, 2]).rho), '45 2.83');
  T('11.1 fine cells (θ 5°, ρ 0.2) on the 8 × 6 grid: numangle 36, numrho 145 (odd: reported ρ = cell centre)', H.P1.fine.numangle + ' ' + H.P1.fine.numrho, '36 145');
  T('11.1 fine cells: cv.HoughLines → ρ 2.8, θ 45°, 3 votes', r2(H.P1.fine.line.rho) + ' ' + Math.round(H.P1.fine.line.theta / DEG) + ' ' + H.P1.fine.line.votes, '2.8 45 3');
  T('11.1 fine cells: exactly one cell holds the 3 votes', H.P1.fine.cells.length, 1, 0);
  T('11.1 OpenCV\'s usual cells (θ 1°, ρ 1): numangle 180, numrho 2(8 + 6) + 1 = 29', H.P1.cv.numangle + ' ' + H.P1.cv.numrho, '180 29');
  T('11.1 … 13 cells hold 3 votes, θ 39° … 51°, all at ρ 3', `${H.P1.cv.cells.length} ${H.P1.cv.from} ${H.P1.cv.to} ${[...new Set(H.P1.cv.cells.map(c => c.rho))].join(',')}`, '13 39 51 3');
  T('11.1 … cv.HoughLines reports the first of them: ρ 3, θ 39°', H.P1.cv.line.rho + ' ' + Math.round(H.P1.cv.line.theta / DEG), '3 39');
  { const L = H.acc1(H.START1, H.RES.fine); T('11.1 the start points (1, 1), (6, 2), (2, 4) are on no common line: at most 2 votes, and no top cell at 45°', H.topCells(L).m + ' ' + H.topCells(L).cells.some(c => c.theta === 45) + ' ' + Math.round(L.lines[0].theta / DEG), '2 false 65'); }
  { const L = H.acc1(H.PTS1, H.RES.fine); let s = 0; for (let n = 0; n < L.numangle; n++) for (let r = 0; r < L.numrho; r++) s += H.cell(L, n, r);
    T('11.1 every point votes once per θ: 3 points × 36 angles = 108 votes', s, 108, 0); }
  T('11.1 clip: x + y = 4 (ρ 2.83, θ 45°) in the box −0.5 … 7.5 × −0.5 … 5.5 runs from (4.5, −0.5) to (−0.5, 4.5)', H.clip(H.ASK1.rho, 45, -0.5, -0.5, 7.5, 5.5).map(p => p.map(v => r2(v)).join(',')).sort().join(' '), '-0.5,4.5 4.5,-0.5');

  /* ---------- problem 2: the conveyor ---------- */
  const C = H.conv();
  T('11.1 conveyor 320 × 200: Canny (50, 150) after a 5 × 5 Gaussian: 1935 edge pixels', C.nEdge, 1935, 0);
  T('11.1 HoughLines accumulator: numangle 180, numrho 2(320 + 200) + 1 = 1041', H.lines(100).numangle + ' ' + H.lines(100).numrho + ' ' + H.NUMRHO, '180 1041 1041');
  T('11.1 lines against the threshold 40, 60, 80, 100, 120, 150, 200: 41 13 6 6 4 1 0', [40, 60, 80, 100, 120, 150, 200].map(T0 => H.lines(T0).lines.length).join(' '), '41 13 6 6 4 1 0');
  T('11.1 T = 100: the 6 lines (ρ/θ/votes)', ln(H.lines(100).lines), '183/90/152 21/90/149 15/90/132 177/90/126 123/70/115 189/70/115');
  T('11.1 T = 100: four lane-mark edges and the box\'s two long sides', H.lines(100).lines.map(H.kind).join(' '), 'rail rail rail rail long long');
  T('11.1 ASK2: 6 lines, tilt 90° − 70° = 20°', H.ASK2.n + ' ' + H.ASK2.tilt, '6 20');
  T('11.1 the box\'s width = Δρ of its long sides = 189 − 123 = 66 = the drawn width', 189 - 123, H.BOX.W, 0);
  T('11.1 T = 150 (the start): one line, the strongest lane-mark edge', ln(H.lines(150).lines), '183/90/152');
  T('11.1 the box\'s short sides: θ 160°, ρ −62 and −186, 60 and 58 votes', ln(H.lines(40).lines.filter(l => H.kind(l) === 'short').slice(0, 2)), '-62/160/60 -186/160/58');
  { const P = H.segs(50, 40, 5);
    T('11.1 HoughLinesP (50, 40, 5): the box\'s four sides', P.map(s => s.join(',')).join(' '), '123,156,239,114 101,94,215,52 217,52,239,113 101,95,123,155');
    T('11.1 … lengths 123.4 121.5 64.8 63.9', P.map(s => H.segLen(s).toFixed(1)).join(' '), '123.4 121.5 64.8 63.9');
    T('11.1 … angles 19.9 20.2 −70.2 −69.9', P.map(s => H.segAng(s).toFixed(1)).join(' '), '19.9 20.2 -70.2 -69.9'); }
  T('11.1 HoughLinesP maxLineGap 10: 9 segments (the dashed lane marks are bridged)', H.segs(50, 40, 10).length, 9, 0);
  T('11.1 … the longest: (5, 183)–(319, 183), 314 px', H.segs(50, 40, 10).map(H.segLen).reduce((a, b) => Math.max(a, b)), 314, 0);
  T('11.1 HoughLinesP maxLineGap 0: no segment reaches 40 px (a slanted edge is a staircase)', H.segs(50, 40, 0).length, 0, 0);
  T('11.1 HoughLinesP minLineLength 0, gap 5: 40 pieces (every dash)', H.segs(50, 0, 5).length, 40, 0);
  { const A = H.accView(); T('11.1 accumulator view: 180 × 711 (ρ 380 … −330), brightest cell 152', `${A.img.w} ${A.img.h} ${A.rhoTop} ${A.rhoBot} ${A.max}`, '180 711 380 -330 152'); }
  T('11.1 segAng folds like Python: a segment drawn right to left gives the same angle', H.segAng([239, 114, 123, 156]).toFixed(1), '19.9');
  T('11.1 lineEnds of (ρ 183, θ = float32 π/2) truncate like Python\'s int(): (−1000, 182) to (999, 183)', H.lineEnds(183, Math.fround(Math.PI / 2)).join(' '), '-1000 182 999 183');

  /* ---------- problem 3: coins and a washer ---------- */
  const R = o => H.circles({ ...H.DEF3, ...o }).circles;
  T('11.1 coins (1, 20, 100, 30, 5, 50): 6 circles', cs(R({})), '195.5,103.5,31.8 | 63.5,65.5,28.0 | 271.5,150.5,19.9 | 277.5,48.5,15.5 | 120.5,64.5,27.5 | 90.5,149.5,20.8');
  T('11.1 … votes 118 117 77 62 59 35', R({}).map(c => c[3]).join(' '), '118 117 77 62 59 35');
  T('11.1 … every circle is a real coin (the washer by its outer edge)', R({}).map(c => { const m = H.match(c); return m ? m.i + m.edge[0] : 'x'; }).join(' '), '3o 0o 5o 4o 1o 2o');
  T('11.1 ASK3: 6 circles, washer r 31.8', H.ASK3.n + ' ' + H.f1(H.ASK3.rWasher), '6 31.8');
  T('11.1 param2 10: 11 circles, 5 of them false', R({ p2: 10 }).length + ' ' + R({ p2: 10 }).filter(c => !H.match(c)).length, '11 5');
  T('11.1 param2 40: 3 circles; 50: 1', R({ p2: 40 }).length + ' ' + R({ p2: 50 }).length, '3 1');
  T('11.1 minDist 60: 5 circles, the touching coin at (120.5, 64.5) dropped', R({ minDist: 60 }).length + ' ' + R({ minDist: 60 }).some(c => c[0] === 120.5), '5 false');
  T('11.1 minDist 56 still keeps both touching coins (centres 56 apart)', R({ minDist: 56 }).length, 6, 0);
  T('11.1 minDist 5: 8 circles, 2 extra around the washer', R({ minDist: 5 }).length + ' ' + R({ minDist: 5 }).filter(c => !H.match(c)).length, '8 2');
  T('11.1 maxRadius 30: the washer is found by its hole, r 12.7', H.f1(R({ maxR: 30 }).find(c => { const m = H.match(c); return m && m.i === 3; })[2]) + ' ' + H.match(R({ maxR: 30 }).find(c => { const m = H.match(c); return m && m.i === 3; })).edge, '12.7 inner');
  T('11.1 dp 2: 8 circles, 3 false', R({ dp: 2 }).length + ' ' + R({ dp: 2 }).filter(c => !H.match(c)).length, '8 3');
  { const S = H.circles(H.START3).circles; T('11.1 the start (param2 8, maxRadius 25): 8 circles, no r 31.8 shown', S.length + ' ' + S.some(c => H.f1(c[2]) === '31.8'), '8 false'); }
  T('11.1 the coin picture\'s Canny (50, 100): 1173 edge pixels', IP.nz(IP.Canny(H.coins().blur, 50, 100).edges), 1173, 0);

  /* ---------- the program on the conveyor picture ---------- */
  const g = C.img, b = H.prog.blur(g, 5), E = H.prog.canny(b, 50, 150);
  T('11.1 program: blur 5 + Canny (50, 150) = the page\'s edges', IP.same(E, C.E), true);
  T('11.1 program: HoughLines T 100 → 6, the first 183 90', H.prog.lines(E, 100).length + ' ' + Math.round(H.prog.lines(E, 100)[0].rho) + ' ' + Math.round(H.prog.lines(E, 100)[0].theta / DEG), '6 183 90');
  T('11.1 program: HoughLinesP (50, 40, 5) → 4 segments', H.prog.segs(E, 50, 40, 5).length, 4, 0);
  T('11.1 program: HoughCircles param2 20 → the two washers', cs(H.prog.circles(b, 20)), '52.5,97.5,23.8 | 282.5,104.5,19.6');
  T('11.1 program: param2 30 gives the same two', cs(H.prog.circles(b, 30)), '52.5,97.5,23.8 | 282.5,104.5,19.6');
  T('11.1 program: blur 3 and 7 also give 6 lines', [3, 7].map(k => H.prog.lines(H.prog.canny(H.prog.blur(g, k), 50, 150), 100).length).join(' '), '6 6');
  { const o = H.prog.drawLines(g, H.prog.lines(E, 100)); let red = 0; for (let i = 0; i < o.w * o.h; i++) if (o.d[3 * i] === 255 && o.d[3 * i + 1] === 0) red++; T('11.1 program: the 6 lines are drawn in red across the picture', red > 6 * 300, true); }
});
})(typeof window !== 'undefined' ? window : globalThis);
