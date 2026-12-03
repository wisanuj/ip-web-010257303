/* ch4_1.js — the numbers and pictures of page 4.1 (point operations s = T(r)). Loads in deno too: no DOM at load time.
   Pictures: the circuit board of IP.synth.board() made dark (γ 2.5), washed out (γ 0.4) or dull (squeezed into 90…170).
   CH4.pt.lut(name, g): the look-up table of a named transfer function; CH4.pt.scaleStats: what cv.convertScaleAbs does to every level;
   CH4.pt.planes / rebuild: bit planes and the picture rebuilt from the top k planes. */
(function (global) {
'use strict';
const CH = global.CH4 = global.CH4 || {};
const IP = global.IP;
const P = CH.pt = {};

/* ---------- the pictures ---------- */
let BOARD = null;
P.board = () => BOARD || (BOARD = IP.synth.board());
const memo = {};
P.pic = key => memo[key] || (memo[key] = key === 'dark' ? IP.lut(P.board(), IP.L.gamma(2.5)) : key === 'washed' ? IP.lut(P.board(), IP.L.gamma(0.4))
  : key === 'dull' ? IP.lut(P.board(), Uint8ClampedArray.from({ length: 256 }, (_, v) => Math.round(90 + v * 80 / 255))) : P.board());
P.PICS = { board: ['แผงวงจร', 'circuit board'], dark: ['แผงวงจร มืด', 'circuit board, dark'], washed: ['แผงวงจร ซีด', 'circuit board, washed out'], dull: ['แผงวงจร ทึม', 'circuit board, dull'] };

/* ---------- problem 1: the four curves ---------- */
P.lut = (name, g = 1) => name === 'negative' ? IP.L.negative() : name === 'log' ? IP.L.log() : name === 'gamma' ? IP.L.gamma(g) : Uint8ClampedArray.from({ length: 256 }, (_, r) => r);
/* the share of a picture's pixels below a level (how much of it is "dark") */
P.below = (im, v) => { let n = 0; for (const x of im.d) if (x < v) n++; return n / im.d.length; };
/* the range of levels a picture really uses (1st and 99th percentile) */
P.range = (im, lo = 0.01, hi = 0.99) => { const H = IP.hist(im), N = im.d.length; let s = 0, a = 0, b = 255;
  for (let v = 0; v < 256; v++) { s += H[v]; if (s >= lo * N) { a = v; break; } } s = 0; for (let v = 255; v >= 0; v--) { s += H[v]; if (s >= (1 - hi) * N) { b = v; break; } } return [a, b]; };

/* ---------- problem 2: α·f + β with cv.convertScaleAbs ----------
   for every pixel: the raw value α·r + β, whether it went below 0 (OpenCV then takes |·|, it does not clip at 0) or above 255 (clipped) */
P.raw = (r, a, b) => a * r + b;
P.scaleStats = (im, a, b) => { let neg = 0, over = 0; for (const r of im.d) { const v = a * r + b; if (v < 0) neg++; if (Math.abs(v) > 255) over++; } return { neg, over, n: im.d.length }; };
/* contrast stretching from the 1st–99th percentile range onto 0…255 (keeps both ends, nothing pushed past them) */
P.stretchAuto = im => { const [a, b] = P.range(im); return { r1: a, s1: 0, r2: b, s2: 255, L: IP.L.stretch(a, 0, b, 255) }; };

/* ---------- problem 3: slicing and bit planes ---------- */
P.planes = im => Array.from({ length: 8 }, (_, k) => IP.lut(im, IP.L.bit(k)));
P.bitsOn = v => [7, 6, 5, 4, 3, 2, 1, 0].filter(k => (v >> k) & 1);
P.binary = v => v.toString(2).padStart(8, '0');
/* keep the top k planes: v AND (11110000 for k = 4) */
P.topMask = k => (0xff << (8 - k)) & 0xff;
P.rebuild = (im, k) => { const m = P.topMask(k); return IP.lut(im, Uint8ClampedArray.from({ length: 256 }, (_, v) => v & m)); };
/* the mean absolute error of the rebuilt picture */
P.mae = (a, b) => { let s = 0; for (let i = 0; i < a.d.length; i++) s += Math.abs(a.d[i] - b.d[i]); return s / a.d.length; };
/* how far a bit plane looks like noise: the share of pixels whose right-hand neighbour has a different bit (0.5 = random) */
P.flips = pl => { const { w, h } = pl; let n = 0, m = 0; for (let y = 0; y < h; y++) for (let x = 0; x + 1 < w; x++) { m++; if (pl.d[y * w + x] !== pl.d[y * w + x + 1]) n++; } return n / m; };

/* ---------- the program, block by block (section ▶) ---------- */
/* np.percentile(im, q) (linear interpolation between sorted values) */
P.pctl = (im, q) => { const s = Float64Array.from(im.d).sort(), i = q / 100 * (s.length - 1), a = Math.floor(i), f = i - a; return s[a] + (a + 1 < s.length ? f * (s[a + 1] - s[a]) : 0); };
/* what Python prints for round(x, n): shortest form, at least one decimal */
P.pyr = (x, n = 4) => { let s = (+x).toFixed(n); if (s.includes('.')) s = s.replace(/0+$/, ''); if (s.endsWith('.')) s += '0'; return s === '-0.0' ? '0.0' : s; };
/* the dull picture of the program: the board squeezed into 90…170, exactly as the page's "dull" picture */
P.dullLUT = () => Uint8ClampedArray.from({ length: 256 }, (_, v) => Math.round(90 + v * 80 / 255));
/* stretching between the 1st and 99th percentiles (np.interp clamps outside [lo, hi]) */
P.stretchPct = im => { const lo = P.pctl(im, 1), hi = P.pctl(im, 99); return { lo, hi, out: IP.lut(im, Uint8ClampedArray.from({ length: 256 }, (_, r) => Math.round(r <= lo ? 0 : r >= hi ? 255 : (r - lo) * 255 / (hi - lo)))) }; };
/* pictures one under another (what plt.subplot(2, …) shows): rows of IP.montage, a gap between them */
P.stack = (rows, gap = 8, bg = 255) => { const w = Math.max(...rows.map(r => r.w)), h = rows.reduce((a, r) => a + r.h, 0) + gap * (rows.length - 1), col = rows.some(r => r.c === 3), o = col ? IP.rgb(w, h) : IP.img(w, h); o.d.fill(bg); let y0 = 0;
  for (const r of rows) { for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { const i = y * r.w + x, j = (y0 + y) * w + x; if (col) for (let k = 0; k < 3; k++) o.d[3 * j + k] = r.c === 3 ? r.d[3 * i + k] : r.d[i]; else o.d[j] = r.d[i]; } y0 += r.h + gap; } return o; };
/* the numbers the program prints with its default parameters (tested) */
P.PROG = () => { const img = P.board(), dark = IP.lut(img, IP.L.gamma(2.5)), fixed = IP.lut(dark, IP.L.gamma(0.4)), st = P.stretchPct(IP.lut(img, P.dullLUT())), sc = P.scaleStats(img, 1.5, 50);
  let band = 0; for (const v of img.d) if (v >= 135 && v <= 210) band++;
  return { below: [P.below(img, 64), P.below(dark, 64), P.below(fixed, 64)], mae: P.mae(fixed, img), cut: sc.over, lo: st.lo, hi: st.hi, stStd: Math.sqrt(IP.stats(IP.hist(st.out)).var), band: band / img.d.length, top4: P.mae(img, P.rebuild(img, 4)) }; };
})(typeof window !== 'undefined' ? window : globalThis);
