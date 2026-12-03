/* ch4_4.js — the numbers and pictures of page 4.4 (CLAHE and histogram matching). Loads in deno too: no DOM at load time.
   CH4.clahe.pic(): the circuit board with a strong shadow in the bottom-right (IP.synth.board, shadow 0.7) and camera noise σ = 4.
   CH4.clahe.tileHist(): one tile of OpenCV's CLAHE taken apart: its histogram before and after clipping, the clip count, the excess and how it is
   spread, and the tile's look-up table (the same numbers IP.clahe uses). CH4.clahe.blend(): the output of a fixed input level v at every place in
   the picture (the bilinear blend of the four nearest tile tables). CH4.clahe.match8(): histogram matching on 8 levels, by hand. */
(function (global) {
'use strict';
const CH = global.CH4 = global.CH4 || {};
const IP = global.IP;
const C = CH.clahe = {};

let PIC = null;
C.pic = () => PIC || (PIC = IP.addNoise(IP.synth.board({ shadow: 0.7 }), 4, 9));
/* the two regions measured in problem 1: the shadowed corner, and a flat lit stretch of board (x0, y0, x1, y1, end not included) */
C.REG = { dark: [230, 150, 320, 220], flat: [120, 100, 160, 120] };
C.stats = (im, [x0, y0, x1, y1]) => { let s = 0, s2 = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = im.d[y * im.w + x]; s += v; s2 += v * v; n++; }
  const m = s / n; return { mean: m, sd: Math.sqrt(Math.max(0, s2 / n - m * m)) }; };
/* the three versions of problem 1, made once */
let M = null;
C.methods = () => { if (M) return M; const im = C.pic(); M = { orig: im, eq: IP.equalize(im), clahe: IP.clahe(im, 2, 8, 8).out }; return M; };
/* the global equalizeHist table of the picture (to draw beside a tile's table) */
C.eqLUT = im => { const H = IP.hist(im), N = im.d.length; let i = 0; while (!H[i]) i++; const L = new Uint8ClampedArray(256); const k = 255 / (N - H[i]); let s = 0;
  for (let v = i + 1; v < 256; v++) { s += H[v]; L[v] = Math.round(s * k); } return L; };

/* ---------- one tile of CLAHE, step by step (as IP.clahe / OpenCV) ---------- */
C.tileSize = (W, H, tx, ty) => { const pw = W % tx ? W + tx - W % tx : W, ph = H % ty ? H + ty - H % ty : H; return { tw: pw / tx, th: ph / ty, pw, ph }; };
C.clipCount = (clipLimit, area) => clipLimit > 0 ? Math.max(1, Math.floor(clipLimit * area / 256)) : 0;
C.tileHist = (im, clipLimit, tx, ty, i, j) => { const { tw, th } = C.tileSize(im.w, im.h, tx, ty), area = tw * th, B = IP.BORDER.reflect101, before = new Int32Array(256);
  for (let r = j * th; r < (j + 1) * th; r++) for (let c = i * tw; c < (i + 1) * tw; c++) before[im.d[B(r, im.h) * im.w + B(c, im.w)]]++;
  const clip = C.clipCount(clipLimit, area), after = Int32Array.from(before); let excess = 0, batch = 0, residual = 0, step = 0;
  if (clip > 0) { for (let v = 0; v < 256; v++) if (after[v] > clip) { excess += after[v] - clip; after[v] = clip; }
    batch = Math.floor(excess / 256); residual = excess - batch * 256; for (let v = 0; v < 256; v++) after[v] += batch;
    if (residual) { step = Math.max(Math.floor(256 / residual), 1); let left = residual; for (let v = 0; v < 256 && left > 0; v += step, left--) after[v]++; } }
  const lutOf = h => { const L = new Uint8ClampedArray(256); let s = 0; for (let v = 0; v < 256; v++) { s += h[v]; L[v] = Math.round(s * 255 / area); } return L; };
  return { tw, th, area, before, after, clip, excess, batch, residual, step, lut: lutOf(after), lutFree: lutOf(before) }; };
/* the largest step of a table between neighbouring input levels (its steepest slope, in output levels per input level) */
C.maxSlope = L => { let m = 0; for (let v = 0; v < 255; v++) m = Math.max(m, L[v + 1] - L[v]); return m; };
/* the tile under a pixel (x, y) */
C.tileAt = (im, tx, ty, x, y) => { const { tw, th } = C.tileSize(im.w, im.h, tx, ty); return [Math.min(tx - 1, Math.floor(x / tw)), Math.min(ty - 1, Math.floor(y / th))]; };

/* ---------- the blend: what an input level v becomes at every place, on a gw-wide grid (a gray picture of output levels) ---------- */
C.blend = (res, W, H, v, gw = 80) => { const gh = Math.max(2, Math.round(gw * H / W)), o = IP.img(gw, gh), [tx, ty] = res.tiles, [tw, th] = res.tile;
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { const x = gx * (W - 1) / (gw - 1), y = gy * (H - 1) / (gh - 1);
    const txf = x / tw - 0.5, tyf = y / th - 0.5; let x1 = Math.floor(txf), y1 = Math.floor(tyf); const xa = txf - x1, ya = tyf - y1; let x2 = x1 + 1, y2 = y1 + 1;
    x1 = Math.max(x1, 0); x2 = Math.min(x2, tx - 1); y1 = Math.max(y1, 0); y2 = Math.min(y2, ty - 1); const L = (a, b) => res.luts[b * tx + a][v];
    o.d[gy * gw + gx] = Math.round((L(x1, y1) * (1 - xa) + L(x2, y1) * xa) * (1 - ya) + (L(x1, y2) * (1 - xa) + L(x2, y2) * xa) * ya); }
  return o; };

/* ---------- histogram matching ----------
   by hand on 8 levels: s = the smallest s with G(s) ≥ T(r), T and G the cumulative fractions of the source and the reference */
C.EX8 = { src: [10, 20, 30, 20, 10, 5, 3, 2], ref: [0, 5, 10, 20, 25, 20, 15, 5] };
C.cum = h => { const N = h.reduce((a, b) => a + b, 0); let s = 0; return h.map(v => (s += v) / N); };
C.match8 = (src = C.EX8.src, ref = C.EX8.ref) => { const T = C.cum(src), G = C.cum(ref), L = T.map(t => { let s = 0; while (s < G.length - 1 && G[s] < t - 1e-12) s++; return s; }); return { T, G, lut: L }; };
/* the pictures of problem 3: the same kind of board, a reference shot in good light, and a night shot under dim, uneven-gain light */
let REF = null, DIM = null;
C.ref = () => REF || (REF = IP.synth.board({ seed: 5 }));
C.dim = () => { if (DIM) return DIM; const b = IP.synth.board({ seed: 23 }); DIM = IP.lut(b, Uint8ClampedArray.from({ length: 256 }, (_, r) => Math.round(6 + 0.75 * 255 * Math.pow(r / 255, 1.8)))); return DIM; };
C.flatHist = () => new Uint32Array(256).fill(1);
C.mad = (a, b) => { let s = 0; for (let i = 0; i < a.d.length; i++) s += Math.abs(a.d[i] - b.d[i]); return s / a.d.length; };
C.meanOf = im => { let s = 0; for (const v of im.d) s += v; return s / im.d.length; };

/* ---------- the program, block by block (section ▶) ---------- */
C.pyr = (x, n = 2) => { let s = (+x).toFixed(n); if (s.includes('.')) s = s.replace(/0+$/, ''); if (s.endsWith('.')) s += '0'; return s; };
/* the two regions as NumPy slices: dark = img[150:220, 230:320], flat = img[100:120, 120:160] */
C.SLICE = { dark: '[150:220, 230:320]', flat: '[100:120, 120:160]' };
C.both = im => ({ dark: C.stats(im, C.REG.dark).mean, flat: C.stats(im, C.REG.flat).sd });
/* the tile grid drawn on a picture (light lines) */
C.grid = (im, tx, ty) => { const o = IP.rgb(im.w, im.h), { tw, th } = C.tileSize(im.w, im.h, tx, ty); for (let i = 0; i < im.d.length; i++) o.d[3 * i] = o.d[3 * i + 1] = o.d[3 * i + 2] = im.d[i];
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (x % tw === 0 || y % th === 0) { const i = y * im.w + x; o.d[3 * i] = 240; o.d[3 * i + 1] = 90; o.d[3 * i + 2] = 140; } return o; };
/* the night shot of the program: the board (board.png) through a dim curve, 6 + 0.75·255·(r/255)^1.8 */
C.nightLUT = () => Uint8ClampedArray.from({ length: 256 }, (_, r) => Math.round(6 + 0.75 * 255 * Math.pow(r / 255, 1.8)));
/* the numbers the program prints with its default parameters (tested) */
C.PROG = () => { const M = C.methods(), ref = IP.synth.board(), night = IP.lut(ref, C.nightLUT()), lut = IP.matchLUT(IP.hist(night), IP.hist(ref)), matched = IP.lut(night, lut), ts = C.tileSize(M.orig.w, M.orig.h, 8, 8);
  return { orig: C.both(M.orig), eq: C.both(M.eq), clahe: C.both(M.clahe), tw: ts.tw, th: ts.th, clip: C.clipCount(2, ts.tw * ts.th), madNight: C.mad(night, ref), madMatched: C.mad(matched, ref) }; };
})(typeof window !== 'undefined' ? window : globalThis);
