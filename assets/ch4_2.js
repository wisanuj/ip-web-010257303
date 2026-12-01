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
})(typeof window !== 'undefined' ? window : globalThis);
