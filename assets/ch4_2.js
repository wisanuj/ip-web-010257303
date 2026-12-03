/* ch4_2.js — the numbers and pictures of page 4.2 (histograms: counting pixels level by level). Loads in deno too: no DOM at load time.
   CH4.hist.SMALL: a 5 × 5 picture with 3-bit levels (L = 8) to count by hand; count(), norm(), shuffled() (same values, other places).
   CH4.hist.pic2(): the sorting picture with specular glints (pure white 255) on the parts, for cv.calcHist's [0, 256) range.
   CH4.hist.versions(): four versions of the circuit board (dark, bright, low contrast, high contrast) with their histograms and statistics. */
(function (global) {
'use strict';
const CH = global.CH4 = global.CH4 || {};
const IP = global.IP;
const S = CH.hist = {};

/* ---------- problem 1: the 5 × 5 picture, 3-bit levels 0…7 ---------- */
S.L = 8;
S.SMALL = [[1, 3, 3, 5, 6], [2, 3, 4, 5, 6], [2, 3, 4, 4, 7], [1, 3, 3, 4, 5], [0, 2, 3, 4, 5]];
S.flat = () => S.SMALL.flat();
/* n_k for the pixels counted so far (the first k in row order, or a list of indices) */
S.count = (idx) => { const v = S.flat(), n = new Array(S.L).fill(0); (idx || v.map((_, i) => i)).forEach(i => { n[v[i]]++; }); return n; };
S.norm = n => { const N = n.reduce((a, b) => a + b, 0); return n.map(x => N ? x / N : 0); };
/* the same 25 values in other places (a fixed shuffle): the histogram cannot tell the two pictures apart */
S.shuffled = () => { const v = S.flat().slice(), r = IP.rng(42); for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; } return v; };

/* ---------- problem 2: cv.calcHist ---------- */
/* the bin a value falls in: floor((v − lo)·bins/(hi − lo)), or −1 outside [lo, hi) */
S.binOf = (v, bins, lo = 0, hi = 256) => v < lo || v >= hi ? -1 : Math.min(bins - 1, Math.floor((v - lo) * bins / (hi - lo)));
/* the bin's edges [a, b) */
S.edges = (k, bins, lo = 0, hi = 256) => [lo + k * (hi - lo) / bins, lo + (k + 1) * (hi - lo) / bins];
/* the sorting picture with a small pure-white glint near the top-left of every part (shiny caps catch the light) */
let PIC2 = null;
S.pic2 = () => { if (PIC2) return PIC2; const P = IP.synth.sorting(), im = IP.rgb(P.img.w, P.img.h); im.d.set(P.img.d);
  P.parts.forEach(p => { const gx = Math.round(p.x - p.r * 0.38), gy = Math.round(p.y - p.r * 0.42);
    for (let y = gy - 2; y <= gy + 2; y++) for (let x = gx - 3; x <= gx + 3; x++) { if (Math.abs(x - gx) / 3.5 + Math.abs(y - gy) / 2.5 > 1.2) continue; const i = y * im.w + x; im.d[3 * i] = im.d[3 * i + 1] = im.d[3 * i + 2] = 255; } });
  PIC2 = { img: im, gray: IP.grayOf(im), parts: P.parts }; return PIC2; };
/* a rectangle as a mask picture (255 inside), [x0, y0, x1, y1) in columns and rows */
S.rectMask = (w, h, r) => { const m = IP.img(w, h); for (let y = Math.max(0, r[1]); y < Math.min(h, r[3]); y++) for (let x = Math.max(0, r[0]); x < Math.min(w, r[2]); x++) m.d[y * w + x] = 255; return m; };
/* the shadowed third of the tray (x from 64 % of the width) */
S.SHADOW = w => [Math.round(w * 0.64), 0, w, 220];

/* ---------- problem 3: four versions of one scene ---------- */
S.KINDS = [{ key: 'dark', th: 'มืด', en: 'dark' }, { key: 'bright', th: 'สว่าง', en: 'bright' }, { key: 'low', th: 'ความต่างน้อย', en: 'low contrast' }, { key: 'high', th: 'ความต่างมาก', en: 'high contrast' }];
let VER = null;
S.versions = () => { if (VER) return VER; const b = IP.synth.board(), st = IP.stats(IP.hist(b));
  const lut = { dark: IP.L.gamma(2.2), bright: IP.L.gamma(0.4), low: Uint8ClampedArray.from({ length: 256 }, (_, r) => Math.round(104 + r * 48 / 255)),
    high: IP.L.stretch(Math.round(st.mean - 1.1 * Math.sqrt(st.var)), 12, Math.round(st.mean + 1.1 * Math.sqrt(st.var)), 243) };
  VER = { base: b }; S.KINDS.forEach(k => { const im = IP.lut(b, lut[k.key]), H = IP.hist(im), s = IP.stats(H); VER[k.key] = { im, H, mean: s.mean, std: Math.sqrt(s.var) }; }); return VER; };
/* the pictures are shown in the order 1…4 and the histograms in the order A…D, both shuffled so the answer is not their position */
S.PIC_ORDER = ['high', 'dark', 'low', 'bright'];
S.HIST_ORDER = ['bright', 'low', 'high', 'dark'];
S.letterOf = key => 'ABCD'[S.HIST_ORDER.indexOf(key)];

/* ---------- the program, block by block (section ▶) ---------- */
S.pyr = (x, n = 2) => { let s = (+x).toFixed(n); if (s.includes('.')) s = s.replace(/0+$/, ''); if (s.endsWith('.')) s += '0'; return s; };
/* a histogram drawn as a gray picture (what plt.bar / plt.plot shows): white background, dark bars, the tallest bar (or cap) at the top;
   o.mark: levels to draw as thin vertical marks (e.g. the mean), o.hot: a level whose bar is drawn light gray */
S.histPic = (H, o = {}) => { const W = o.w || 512, Hh = o.h || 170, n = H.length, im = IP.img(W, Hh), top = o.cap || Math.max(...H, 1), pad = 6, bw = (W - 2 * pad) / n;
  im.d.fill(250); for (let x = pad; x < W - pad; x++) im.d[(Hh - pad) * W + x] = 150;
  for (let k = 0; k < n; k++) { const h = Math.round(Math.min(1, H[k] / top) * (Hh - 2 * pad - 2)), x0 = Math.round(pad + k * bw), x1 = Math.max(x0 + 1, Math.round(pad + (k + 1) * bw) - (n <= 64 ? 1 : 0)), v = o.hot === k ? 170 : 45;
    for (let y = Hh - pad - h; y < Hh - pad; y++) for (let x = x0; x < x1; x++) im.d[y * W + x] = v; }
  (o.mark || []).forEach(m => { const x = Math.round(pad + (m + 0.5) * bw); for (let y = pad; y < Hh - pad; y += 2) if (x >= 0 && x < W) im.d[y * W + x] = 120; });
  return im; };
/* the board with a region tinted (the mask of cv.calcHist) */
S.tint = (im, x0, x1) => { const o = IP.rgb(im.w, im.h); for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { const i = y * im.w + x, v = im.d[i], on = x >= x0 && x < x1;
  o.d[3 * i] = on ? Math.min(255, v * 0.7 + 70) : v * 0.55; o.d[3 * i + 1] = on ? v * 0.8 : v * 0.55; o.d[3 * i + 2] = on ? v * 0.8 + 30 : v * 0.55; } return o; };
S.REGIONS = { left: [0, 107], right: [213, 320] };
S.regionStats = (im, [x0, x1]) => { const m = S.rectMask(im.w, im.h, [x0, 0, x1, im.h]), H = IP.calcHist(im, m), st = IP.stats(H); return { n: st.N, mean: st.mean, H }; };
/* the numbers the program prints with its default parameters (tested) */
S.PROG = () => { const b = IP.synth.board(), H = IP.hist(b), st = IP.stats(H); let am = 0; for (let v = 0; v < 256; v++) if (H[v] > H[am]) am = v;
  const sat = IP.lut(b, IP.L.scaleAbs(1.5, 0)), h16 = IP.calcHist(b, null, 16), V = S.versions(), L = S.regionStats(b, S.REGIONS.left);
  return { n: H.reduce((a, c) => a + c, 0), argmax: am, max: H[am], mean: st.mean, std: Math.sqrt(st.var), bin200: Math.floor(200 * 16 / 256), h16at: h16[Math.floor(200 * 16 / 256)],
    satAll: IP.calcHist(sat).reduce((a, c) => a + c, 0), sat255: IP.calcHist(sat, null, 256, 0, 255).reduce((a, c) => a + c, 0), left: L, versions: ['dark', 'bright', 'low', 'high'].map(k => [k, V[k].mean, V[k].std]) }; };
})(typeof window !== 'undefined' ? window : globalThis);
