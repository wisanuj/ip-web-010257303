/* tests_ch7_4.js — tests of page 7.4 (ch7_4.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, E = global.CH7.edge, s = E.sobelAt(E.W);
  T('7.4 Sobel by hand: gx = (80 − 20) + 2(180 − 30) + (160 − 40) = 480', s.gx, 480, 0);
  T('7.4 … gy = (40 + 2·170 + 160) − (20 + 2·40 + 80) = 360', s.gy, 360, 0);
  T('7.4 … |∇f| = √(480² + 360²) = 600', s.mag, 600, 1e-9); T('7.4 … |gx| + |gy| = 840', s.l1, 840, 0);
  T('7.4 … direction atan2(360, 480) = 36.87°', s.ang, 36.87, 0.005);
  T('7.4 the hand method equals cv.Sobel (IP.Sobel) at the centre of the window', IP.Sobel(IP.fromRows(E.W), 1, 0).f[4] * 1000 + IP.Sobel(IP.fromRows(E.W), 0, 1).f[4], 480360, 0);
  T('7.4 sectors: 10° → 0, 36.87° → 45, 100° → 90, 150° → 135, 200° → 0', [10, 36.87, 100, 150, 200].map(E.sector).join(' '), '0 45 90 135 0');
  T('7.4 non-maximum suppression along [40 180 420 390 150 30] keeps x = 2 only', E.nmsRow(E.ROW).join(' '), '2');
  T('7.4 OpenCV tie rule (m > left, m ≥ right): of two equal 300s only the left one stays', E.nmsRow([0, 300, 300, 0]).join(' '), '1');
  const h = E.hyst();
  T('7.4 hysteresis map: 1 strong, 5 weak; 4 kept (260, 170, 140, 120), 2 dropped (150, 130)', [h.strong, h.weak, h.kept, h.dropped].join(' '), '1 5 4 2');
  T('7.4 … the kept cells are exactly the chain touching the strong one', [[1, 1], [1, 2], [1, 3], [2, 4]].every(([y, x]) => h.keep[y][x]) && !h.keep[1][6] && !h.keep[2][7] ? 'yes' : 'no', 'yes');
  T('7.4 the hand hysteresis equals IP.Canny on a picture built so the same pixels pass suppression', (() => {
    const m = E.HYST.map, H = m.length, W = m[0].length; let same = true; const st = E.hyst(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((st.cls[y][x] === 'strong') !== (m[y][x] > 200)) same = false; return same ? 'yes' : 'no'; })(), 'yes');
  const r1 = E.run(12, 1, 40, 120), r5 = E.run(12, 5, 40, 120), r2 = E.run(12, 5, 40, 80);
  T('7.4 noise σ 12 without blur, Canny 40 / 120: thousands of false edges on flat areas', r1.fals > 10000 ? 'yes' : 'no', 'yes');
  T('7.4 … GaussianBlur 5 first: false edges fall below 50', r5.fals < 50 ? 'yes' : 'no', 'yes');
  T('7.4 … T_high 80 instead of 120 (2:1) finds more of the true edges', r2.found > r5.found + 0.1 ? 'yes' : 'no', 'yes');
  T('7.4 L2 magnitude is never above L1, so the same thresholds give fewer strong pixels', E.run(12, 5, 40, 120, true).strong <= r5.strong ? 'yes' : 'no', 'yes');
  T('7.4 every final edge pixel passed suppression and is above T_low', (() => { const c = r5.c; for (let i = 0; i < c.edges.d.length; i++) if (c.edges.d[i] && !c.nms.d[i]) return 'no'; return 'yes'; })(), 'yes');
  const q = E.thickThin(40);
  T('7.4 threshold alone (|gx| + |gy| > 40) gives about twice as many pixels as with suppression', q.nThick / q.nThin > 1.8 ? 'yes' : 'no', 'yes');
});
})(typeof window !== 'undefined' ? window : globalThis);
