/* ch4_3.js — the numbers and pictures of page 4.3 (histogram equalization step by step). Loads in deno too: no DOM at load time.
   CH4.eq.N: the 3-bit example (L = 8, 64 pixels) and CH4.eq.pic8 the 8 × 8 picture with exactly those counts.
   CH4.eq.table(N, L): every column of the hand method (n_k, p, CDF, (L − 1)·CDF, s by Gonzalez, s by OpenCV).
   CH4.eq.dull(): the circuit board squeezed into 90…150 (a dull picture). CH4.eq.color(): equalizing R, G, B separately or only Y. */
(function (global) {
'use strict';
const CH = global.CH4 = global.CH4 || {};
const IP = global.IP;
const E = CH.eq = {};

/* ---------- the 3-bit example: 64 pixels, mostly dark ---------- */
E.L = 8; E.N = [12, 18, 14, 8, 6, 3, 2, 1];
/* the 8 × 8 picture: the brightest pixels nearest a light spot at row 2, column 5, the counts exactly as N */
E.pic8 = (() => { const pos = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) pos.push({ r, c, d: Math.hypot(r - 2, c - 5) + 0.01 * (r * 8 + c) }); pos.sort((a, b) => a.d - b.d);
  const g = Array.from({ length: 8 }, () => new Array(8).fill(0)); let i = 0; for (let k = 7; k >= 0; k--) for (let n = 0; n < E.N[k]; n++) { const p = pos[i++]; g[p.r][p.c] = k; } return g; })();
/* ---------- the hand method, column by column ---------- */
E.table = (N = E.N, L = E.L) => { const MN = N.reduce((a, b) => a + b, 0), first = N.findIndex(v => v > 0), nmin = N[first]; let s = 0;
  return N.map((n, k) => { s += n; const p = n / MN, cdf = s / MN; return { k, n, p, cum: s, cdf, scaled: (L - 1) * cdf, sG: Math.round((L - 1) * cdf), sCV: k < first ? 0 : Math.round((s - nmin) * (L - 1) / (MN - nmin)) }; }); };
/* the histogram after a mapping s(k) */
E.after = (N, s, L = E.L) => { const o = new Array(L).fill(0); N.forEach((n, k) => { o[s[k]] += n; }); return o; };
/* how many gray levels a histogram uses */
E.used = H => { let n = 0; for (const v of H) if (v) n++; return n; };

/* ---------- a dull real picture: the board squeezed into lo…hi ---------- */
E.dull = (lo = 90, hi = 150) => IP.lut(IP.synth.board(), Uint8ClampedArray.from({ length: 256 }, (_, r) => Math.round(lo + r * (hi - lo) / 255)));
/* the cumulative histogram scaled to 0…255 (what a straight 45° line means: equal use of every level) */
E.cdf255 = H => { let N = 0; for (const v of H) N += v; let s = 0; return Float64Array.from(H, v => 255 * (s += v) / N); };
E.std = im => Math.sqrt(IP.stats(IP.hist(im)).var);

/* ---------- colour: equalizing R, G, B separately shifts the colours; equalizing only Y (of YCrCb) keeps them ---------- */
const rgbOfYcc = (Y, cr, cb) => { const cl = v => Math.max(0, Math.min(255, Math.round(v))); return [cl(Y + 1.403 * (cr - 128)), cl(Y - 0.714 * (cr - 128) - 0.344 * (cb - 128)), cl(Y + 1.773 * (cb - 128))]; };
E.dullColor = () => { const P = IP.synth.sorting().img, o = IP.rgb(P.w, P.h); for (let i = 0; i < P.d.length; i++) o.d[i] = Math.round(70 + P.d[i] * 0.45); return o; };
E.color = (im, mode) => { const n = im.w * im.h, o = IP.rgb(im.w, im.h);
  if (mode === 'rgb') { for (let k = 0; k < 3; k++) { const ch = IP.channel(im, k), eq = IP.equalize(ch); for (let i = 0; i < n; i++) o.d[3 * i + k] = eq.d[i]; } return o; }
  const Y = IP.img(im.w, im.h), CR = new Uint8Array(n), CB = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const q = IP.ycc1(im.d[3 * i], im.d[3 * i + 1], im.d[3 * i + 2]); Y.d[i] = q[0]; CR[i] = q[1]; CB[i] = q[2]; }
  const Ye = IP.equalize(Y); for (let i = 0; i < n; i++) { const q = rgbOfYcc(Ye.d[i], CR[i], CB[i]); o.d[3 * i] = q[0]; o.d[3 * i + 1] = q[1]; o.d[3 * i + 2] = q[2]; } return o; };
/* how far the hue of the parts moved (mean |ΔH| in OpenCV units over the parts' pixels, the seam handled) */
E.hueShift = (a, b) => { const T = IP.synth.sorting().truth; let s = 0, m = 0; for (let i = 0; i < T.length; i++) { if (T[i] < 0) continue;
    const h1 = IP.hsv1(a.d[3 * i], a.d[3 * i + 1], a.d[3 * i + 2])[0], h2 = IP.hsv1(b.d[3 * i], b.d[3 * i + 1], b.d[3 * i + 2])[0]; let d = Math.abs(h1 - h2); d = Math.min(d, 180 - d); s += d; m++; } return s / m; };

/* ---------- the program, block by block (section ▶) ---------- */
E.pyr = (x, n = 2) => { let s = (+x).toFixed(n); if (s.includes('.')) s = s.replace(/0+$/, ''); if (s.endsWith('.')) s += '0'; return s; };
/* a histogram as a gray picture with its CDF as a line (scaled to the full height): what plt.bar + plt.plot(cdf) shows */
E.histPic = (H, o = {}) => { const W = o.w || 512, Hh = o.h || 170, pad = 6, n = H.length, im = IP.img(W, Hh), top = Math.max(...H, 1), bw = (W - 2 * pad) / n, ih = Hh - 2 * pad - 2;
  im.d.fill(250); for (let x = pad; x < W - pad; x++) im.d[(Hh - pad) * W + x] = 150;
  for (let k = 0; k < n; k++) { const h = Math.round(H[k] / top * ih * 0.9), x0 = Math.round(pad + k * bw), x1 = Math.max(x0 + 1, Math.round(pad + (k + 1) * bw)); for (let y = Hh - pad - h; y < Hh - pad; y++) for (let x = x0; x < x1; x++) im.d[y * W + x] = 150; }
  if (o.cdf !== false) { let N = 0; for (const v of H) N += v; let s = 0, py = null; for (let k = 0; k < n; k++) { s += H[k]; const x = Math.round(pad + (k + 0.5) * bw), y = Math.round(Hh - pad - s / N * ih);
    const y0 = py === null ? y : py; for (let yy = Math.min(y, y0); yy <= Math.max(y, y0); yy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx >= 0 && xx < W) im.d[yy * W + xx] = 20; } py = y; } }
  return im; };
E.used = E.used;
/* the OpenCV rule written out: lut = clip(round((cdf − cdf_min)·255/(N − cdf_min))) */
E.cvLUT = H => { let N = 0; for (const v of H) N += v; let k = 0; while (!H[k]) k++; const cm = H[k]; let s = 0; return Uint8ClampedArray.from(H, v => { s += v; return Math.max(0, Math.min(255, Math.round((s - cm) * 255 / (N - cm)))); }); };
E.gonzLUT = H => IP.eqGonzalez(H);
/* the numbers the program prints with its default parameters (tested) */
E.PROG = () => { const d = E.dull(), Hd = IP.hist(d), D = IP.describe(d), lut = E.cvLUT(Hd), eq1 = IP.lut(d, lut), eq = IP.equalize(d), He = IP.hist(eq);
  let k = 0; while (!Hd[k]) k++; let N = 0; for (const v of He) N += v; let s = 0, dev = 0; He.forEach((v, i) => { s += v; dev = Math.max(dev, Math.abs(s / N - i / 255)); });
  const G = IP.lut(d, E.gonzLUT(Hd)); let gmax = 0; for (let i = 0; i < d.d.length; i++) gmax = Math.max(gmax, Math.abs(G.d[i] - eq.d[i]));
  return { min: D.min, max: D.max, std: D.std, used: E.used(Hd), N: d.d.length, cmin: Hd[k], kmin: k, same: IP.same ? IP.same(eq, eq1) : eq.d.every((v, i) => v === eq1.d[i]), eqStd: Math.sqrt(IP.stats(He).var), usedEq: E.used(He), dev, lut, gmax, lutG: E.gonzLUT(Hd) }; };
})(typeof window !== 'undefined' ? window : globalThis);
