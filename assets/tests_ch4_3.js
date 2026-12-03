/* tests_ch4_3.js — tests of page 4.3 (ch4_3.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, E = global.CH4.eq, tb = E.table();
  T('4.3 the 3-bit example has 64 pixels', E.N.reduce((a, b) => a + b, 0), 64, 0);
  T('4.3 the 8 × 8 picture has exactly those counts', (() => { const c = new Array(8).fill(0); E.pic8.flat().forEach(v => c[v]++); return c.join(' '); })(), E.N.join(' '));
  T('4.3 CDF of level 2 = 44/64 = 0.6875', tb[2].cdf, 0.6875, 1e-12); T('4.3 (L − 1)·CDF of level 2 = 4.8125', tb[2].scaled, 4.8125, 1e-12);
  T('4.3 Gonzalez: s = 1 3 5 6 6 7 7 7', tb.map(r => r.sG).join(' '), '1 3 5 6 6 7 7 7');
  T('4.3 Gonzalez equals IP.eqGonzalez with L = 8', Array.from(IP.eqGonzalez(Uint32Array.from(E.N), 8)).join(' '), tb.map(r => r.sG).join(' '));
  T('4.3 OpenCV rule: s = 0 2 4 5 6 7 7 7', tb.map(r => r.sCV).join(' '), '0 2 4 5 6 7 7 7');
  T('4.3 histogram after (Gonzalez): levels 1, 3, 5, 6, 7 hold 12, 18, 14, 14, 6', E.after(E.N, tb.map(r => r.sG)).join(' '), '0 12 0 18 0 14 14 6');
  T('4.3 the OpenCV rule with L = 256 is cv.equalizeHist', (() => { const b = IP.synth.board(), H = Array.from(IP.hist(b)), t = E.table(H, 256), eq = IP.equalize(b); return b.d.every((v, i) => eq.d[i] === t[v].sCV) ? 'yes' : 'no'; })(), 'yes');
  const D = E.dull(), De = IP.equalize(D);
  T('4.3 dull board: equalization at least triples the std', E.std(De) > 3 * E.std(D) ? 'yes' : 'no', 'yes');
  T('4.3 dull board: equalization never adds gray levels', E.used(IP.hist(De)) <= E.used(IP.hist(D)) ? 'yes' : 'no', 'yes');
  const devUsed = im => { const H = IP.hist(im), c = E.cdf255(H); let m = 0; for (let v = 0; v < 256; v++) if (H[v]) m = Math.max(m, Math.abs(c[v] - v)); return m; };
  T('4.3 after equalization, at every level in use the CDF sits on the diagonal (within 1)', devUsed(De) <= 1 ? 'yes' : 'no', 'yes'); T('4.3 … before it, it was far off (over 100)', devUsed(D) > 100 ? 'yes' : 'no', 'yes');
  const C0 = E.dullColor(), Crgb = E.color(C0, 'rgb'), Cy = E.color(C0, 'y');
  T('4.3 colour: equalizing only Y moves the hue less than equalizing R, G, B', E.hueShift(C0, Cy) < E.hueShift(C0, Crgb) ? 'yes' : 'no', 'yes');
  T('4.3 colour: Y equalization moves the hue under 3 units', E.hueShift(C0, Cy) < 3 ? 'yes' : 'no', 'yes');
  /* the program of section ▶ */
  { const G = CH4.eq.PROG(), py = CH4.eq.pyr;
    T('4.3 program: the dull board: min, max, std, levels used', `${G.min} ${G.max} ${py(G.std, 1)} ${G.used}`, '93 139 5.0 47');
    T('4.3 program: N and the CDF of the first level used', `${G.N} ${G.cmin}`, '70400 11');
    T('4.3 program: the hand-written OpenCV rule equals cv.equalizeHist', G.same ? 'True' : 'False', 'True');
    T('4.3 program: after equalizing: std and levels used', `${py(G.eqStd, 1)} ${G.usedEq}`, '74.3 31');
    T('4.3 program: lut at 93, 100, 120, 139', [93, 100, 120, 139].map(v => G.lut[v]).join(' '), '0 9 243 255');
    T('4.3 program: the new CDF strays at most 0.137 from the diagonal', py(G.dev, 3), '0.137');
    T('4.3 program: Gonzalez\'s formula differs from OpenCV\'s by at most 1 level here', G.gmax, 1, 0); }
});
})(typeof window !== 'undefined' ? window : globalThis);
