/* tests_ch4_4.js — tests of page 4.4 (ch4_4.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, C = global.CH4.clahe, M = C.methods(), im = C.pic(), st = (k, r) => C.stats(M[k], C.REG[r]);
  /* problem 1: global equalization against CLAHE on the shadowed board */
  T('4.4 board picture 320 × 220 with noise', im.w * 1000 + im.h, 320220, 0);
  T('4.4 the shadowed corner starts dark (mean under 30)', st('orig', 'dark').mean < 30 ? 'yes' : 'no', 'yes');
  T('4.4 global equalizeHist leaves the corner dark (mean under 30)', st('eq', 'dark').mean < 30 ? 'yes' : 'no', 'yes');
  T('4.4 … and blows up the noise of the flat lit board (std over 3×)', st('eq', 'flat').sd > 3 * st('orig', 'flat').sd ? 'yes' : 'no', 'yes');
  T('4.4 CLAHE (2, 8 × 8) lifts the corner (mean over 40)', st('clahe', 'dark').mean > 40 ? 'yes' : 'no', 'yes');
  T('4.4 … with less noise on the flat board than global equalization', st('clahe', 'flat').sd < 0.6 * st('eq', 'flat').sd ? 'yes' : 'no', 'yes');
  /* problem 2: one tile taken apart */
  T('4.4 tiles of 320 × 220 in 8 × 8: 40 × 28 (padded to 224)', (s => s.tw * 100 + s.th)(C.tileSize(320, 220, 8, 8)), 4028, 0);
  T('4.4 clip count, 40 × 28 tile, clipLimit 2: int(2·1120/256) = 8', C.clipCount(2, 1120), 8, 0);
  T('4.4 clip count, 40 × 30 tile, clipLimit 2: int(9.375) = 9', C.clipCount(2, 1200), 9, 0);
  T('4.4 clip count is at least 1 (clipLimit 0.1)', C.clipCount(0.1, 1200), 1, 0);
  T('4.4 clipLimit 0 means no clipping', C.clipCount(0, 1200), 0, 0);
  const res = IP.clahe(im, 2, 8, 8), t76 = C.tileHist(im, 2, 8, 8, 7, 6);
  T('4.4 the tile taken apart gives the same table as IP.clahe (tile 7, 6)', t76.lut.every((v, k) => v === res.luts[6 * 8 + 7][k]) ? 'yes' : 'no', 'yes');
  T('4.4 … and for tile 1, 1', C.tileHist(im, 2, 8, 8, 1, 1).lut.every((v, k) => v === res.luts[1 * 8 + 1][k]) ? 'yes' : 'no', 'yes');
  T('4.4 clipping keeps the pixel count: sum after = tile area', t76.after.reduce((a, b) => a + b, 0), t76.area, 0);
  T('4.4 excess = batch·256 + residual', t76.batch * 256 + t76.residual, t76.excess, 0);
  T('4.4 no bin after clipping exceeds clip + batch + 1', Math.max(...t76.after) <= t76.clip + t76.batch + 1 ? 'yes' : 'no', 'yes');
  T('4.4 clipped table is far less steep than the free one (tile 7, 6)', C.maxSlope(t76.lut) * 4 < C.maxSlope(t76.lutFree) ? 'yes' : 'no', 'yes');
  T('4.4 steepest step ≤ round((clip + batch + 1)·255/area)', C.maxSlope(t76.lut) <= Math.round((t76.clip + t76.batch + 1) * 255 / t76.area) + 1 ? 'yes' : 'no', 'yes');
  T('4.4 clipLimit 40 on 40 × 28 tiles clips nothing here: same as no limit', (() => { const ref = IP.clahe(im, 0, 8, 8).out.d; return IP.clahe(im, 40, 8, 8).out.d.every((v, i) => v === ref[i]); })() ? 'yes' : 'no', 'yes');
  const bm = C.blend(res, 320, 220, 40); T('4.4 the blend at a tile centre (140, 70) equals tile (3, 2)\'s table at v = 40', (() => { const b = C.blend(res, 320, 220, 40, 320); return b.d[70 * 320 + 140] - res.luts[2 * 8 + 3][40]; })(), 0, 0);
  T('4.4 the blend equals IP.clahe\'s output for a pixel whose value is 40', (() => { const b = C.blend(res, 320, 220, 0, 320); let n = 0, ok = 0; for (let i = 0; i < im.d.length; i++) if (im.d[i] === 40) { n++; const bb = C.blend(res, 320, 220, 40, 320); if (bb.d[i] === res.out.d[i]) ok++; break; } return n ? ok : 1; })(), 1, 0);
  T('4.4 the blend surface is 80 × 55 and varies across the picture', bm.w * 100 + bm.h + (Math.max(...bm.d) - Math.min(...bm.d) > 20 ? 0.5 : 0), 8055.5, 0);
  /* problem 3: matching */
  const m8 = C.match8(); T('4.4 8 levels: T(2) = 0.6, G(4) = 0.6', m8.T[2] * 10 + m8.G[4], 6.6, 1e-12);
  T('4.4 8 levels: the matched table', m8.lut.join(' '), '2 3 4 5 6 6 7 7'); T('4.4 8 levels: r = 2 → s = 4', m8.lut[2], 4, 0); T('4.4 8 levels: r = 4 → s = 6', m8.lut[4], 6, 0);
  T('4.4 match8 agrees with IP.matchLUT on the same counts', (() => { const a = new Uint32Array(256), b = new Uint32Array(256); C.EX8.src.forEach((v, i) => { a[i] = v; }); C.EX8.ref.forEach((v, i) => { b[i] = v; }); const L = IP.matchLUT(a, b); return [0, 1, 2, 3, 4, 5, 6, 7].map(r => L[r]).join(' '); })(), '2 3 4 5 6 6 7 7');
  const dim = C.dim(), ref = C.ref(), out = IP.lut(dim, IP.matchLUT(IP.hist(dim), IP.hist(ref)));
  T('4.4 matching the dim shot to the reference: mean difference falls from over 40 to under 6', C.mad(dim, ref) > 40 && C.mad(out, ref) < 6 ? 'yes' : 'no', 'yes');
  T('4.4 matching to a flat histogram differs from Gonzalez equalization by at most 1 level', (() => { const H = IP.hist(dim), Lf = IP.matchLUT(H, C.flatHist()), Lg = IP.eqGonzalez(H); let m = 0; for (let r = 0; r < 256; r++) if (H[r]) m = Math.max(m, Math.abs(Lf[r] - Lg[r])); return m; })(), 1, 1);
  /* the program of section ▶ */
  { const G = CH4.clahe.PROG(), py = CH4.clahe.pyr, f = o => `${py(o.dark, 1)} ${py(o.flat, 1)}`;
    T('4.4 program: dark corner mean and flat-patch std: original, equalizeHist, CLAHE', [f(G.orig), f(G.eq), f(G.clahe)].join(' | '), '24.7 10.1 | 20.5 37.0 | 47.2 17.8');
    T('4.4 program: tiles of 40 × 28 after padding, clip 8', `${G.tw} ${G.th} ${G.clip}`, '40 28 8');
    T('4.4 program: night shot vs the board: mean |difference| before and after matching', `${py(G.madNight)} ${py(G.madMatched)}`, '54.85 0.42'); }
});
})(typeof window !== 'undefined' ? window : globalThis);
