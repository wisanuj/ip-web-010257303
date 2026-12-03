/* tests_ch3_2.js — tests of page 3.2 (ch3_2.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, G = global.CH3.seg, P = G.pic(), K = key => G.COL.find(c => c.key === key).k;
  const sc = (key, mode) => G.score(G.preset(key, mode), K(key));
  /* problem 1: orange, one part in light and one in shadow */
  const oR = sc('orange', 'rgb'), oH = sc('orange', 'hsv');
  T('3.2 orange: the RGB box tuned in full light finds 1 of 2 parts', oR.found * 10 + oR.parts.length, 12, 0);
  T('3.2 orange: … it misses the part in the shadow (0 % of its pixels)', oR.parts.find(p => p.shade).frac, 0, 1e-9);
  T('3.2 orange: the HSV box finds 2 of 2', oH.found * 10 + oH.parts.length, 22, 0);
  T('3.2 orange: the HSV box catches no pixel of anything else', oH.wrong, 0, 0);
  T('3.2 green (both parts in shadow): RGB box 0, HSV box 2', sc('green', 'rgb').found * 10 + sc('green', 'hsv').found, 2, 0);
  T('3.2 every colour: the HSV preset finds all its parts with no false component', G.COL.every(c => { const s = sc(c.key, 'hsv'); return s.missed === 0 && s.fake === 0; }) ? 'yes' : 'no', 'yes');
  T('3.2 every colour: the HSV preset catches over 99 % of the colour\'s pixels', G.COL.every(c => sc(c.key, 'hsv').recall > 0.99) ? 'yes' : 'no', 'yes');
  /* the colours' hues as OpenCV gives them, and the tray */
  T('3.2 OpenCV H of the lit orange part = 15 (29° / 2)', IP.hsv1(...IP.synth.SORT[1].rgb)[0], 15, 0);
  T('3.2 the orange part in shadow keeps its hue (within 2)', (() => { const p = P.parts.find(q => q.k === 1 && q.x > 250), j = p.y * P.W + p.x; return Math.abs(P.hsv.d[3 * j] - 15) <= 2 ? 'yes' : 'no'; })(), 'yes');
  T('3.2 … while its V falls under 50 % of the lit one', (() => { const p = P.parts.find(q => q.k === 1 && q.x > 250), j = p.y * P.W + p.x, q = P.parts.find(r => r.k === 1 && r.x < 200), i = q.y * P.W + q.x; return P.hsv.d[3 * j + 2] < 0.5 * P.hsv.d[3 * i + 2] ? 'yes' : 'no'; })(), 'yes');
  T('3.2 the tray\'s S never passes 66 (so S ≥ 110 leaves it out)', (() => { let m = 0; for (let j = 0; j < P.W * P.H; j++) if (P.truth[j] < 0) m = Math.max(m, P.hsv.d[3 * j + 1]); return m; })(), G.S_TRAY_MAX, 0);
  /* problem 2: red across the seam */
  const RH = G.redHues(); let lo = 0, hi = 0, tot = 0; for (let h = 0; h < 180; h++) { tot += RH[h]; if (h <= 8) lo += RH[h]; if (h >= 170) hi += RH[h]; }
  T('3.2 red: every red pixel has H ≤ 8 or H ≥ 170', lo + hi, tot, 0);
  T('3.2 red: over a quarter of red pixels sit at H ≤ 8', lo / tot > 0.25 ? 'yes' : 'no', 'yes');
  const r1 = G.redCatch([[170, 179]]), r2 = G.redCatch([[0, 8], [170, 179]]), r3 = G.redCatch([[0, 10], [170, 179]]);
  T('3.2 red: one range 170…179 catches 63 % of the red pixels', Math.round(r1.recall * 100), 63, 0);
  T('3.2 red: two ranges joined with OR catch 100 %', r2.recall, 1, 1e-9); T('3.2 red: … and nothing else', r2.wrong, 0, 0);
  T('3.2 red: widening the low range to 0…10 picks up a few orange pixels', r3.wrong > 0 ? 'yes' : 'no', 'yes');
  /* problem 3: pick points */
  const py = G.picks(G.preset('yellow')), pb = G.picks(G.preset('blue'));
  T('3.2 yellow: 2 pick points', py.picks.length, 2, 0);
  T('3.2 blue: the centroid is (60, 150) within half a pixel', Math.abs(pb.picks[0].x - 60) < 0.5 && Math.abs(pb.picks[0].y - 150) < 0.5 ? 'yes' : 'no', 'yes');
  T('3.2 every pick point lies within 1 px of its part\'s true centre', G.COL.every(c => G.picks(G.preset(c.key)).picks.every(q => P.parts.some(p => p.k === c.k && Math.hypot(p.x - q.x, p.y - q.y) < 1))) ? 'yes' : 'no', 'yes');
  T('3.2 the total of pick points over all six colours = 10 parts', G.COL.reduce((n, c) => n + G.picks(G.preset(c.key)).picks.length, 0), 10, 0);
  const y30r = G.picks(G.preset('yellow', 'hsv', 30), false), y30o = G.picks(G.preset('yellow', 'hsv', 30), true);
  T('3.2 yellow with S ≥ 30: the raw mask breaks into over 100 components (tray noise)', y30r.all > 100 ? 'yes' : 'no', 'yes');
  T('3.2 … a 3 × 3 opening leaves exactly the 2 parts', y30o.all * 10 + y30o.picks.length, 22, 0);
  T('3.2 … and the pick points do not move by more than 0.5 px', y30o.picks.every((q, i) => Math.hypot(q.x - py.picks[i].x, q.y - py.picks[i].y) < 0.5) ? 'yes' : 'no', 'yes');
  T('3.2 samples for the 3-D view: a little over a thousand', (n => n > 900 && n < 1500 ? 'yes' : 'no')(G.samples().length), 'yes');
  /* the program walkthrough (▶) */
  { const img = G.pic().img, nz = m => { let n = 0; for (const v of m.d) if (v) n++; return n; };
    T('3.2 ▶ green: HSV mask 3922 px, BGR mask 0 px (both green parts lie in the shadow)', nz(G.maskOf(img, 'green')) + ' ' + nz(G.maskOf(img, 'green', 'rgb')), '3922 0');
    T('3.2 ▶ green: opening leaves 3914 px', nz(IP.open(G.maskOf(img, 'green'), 3)), 3914, 0);
    T('3.2 ▶ green pick points sorted by x', G.picks(G.maskOf(img, 'green')).picks.map(q => [q.x, q.y]).sort((a, b) => a[0] - b[0]).map(q => `(${q[0].toFixed(1)}, ${q[1].toFixed(1)})`).join(' '), '(255.0, 108.0) (290.0, 62.0)');
    T('3.2 ▶ the BGR ranges are the RGB ranges reversed', G.BGR('orange').map(v => v.join(',')).join(' | '), '0,90,180 | 60,160,255');
    T('3.2 ▶ red needs its second range: HSV mask 3034 px', nz(G.maskOf(img, 'red')), 3034, 0);
    const cut = G.cut(img, IP.open(G.maskOf(img, 'blue'), 3)); let blk = 0; for (let i = 0; i < img.w * img.h; i++) if (!cut.d[3 * i] && !cut.d[3 * i + 1] && !cut.d[3 * i + 2]) blk++;
    T('3.2 ▶ bitwise_and keeps only the blue part: the rest is black', blk, img.w * img.h - nz(IP.open(G.maskOf(img, 'blue'), 3)), 0); }
});
})(typeof window !== 'undefined' ? window : globalThis);
