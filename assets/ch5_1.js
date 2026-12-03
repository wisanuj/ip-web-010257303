/* ch5_1.js — the numbers and pictures of page 5.1 (global thresholding) that the page's program walkthrough and the chapter 5 slides share.
   Loads in deno too: no DOM at load time. Namespace CH5.w1 (ch5.js keeps CH5's picture bar for the browser).
   Also CH5.histPic: a histogram (with T, bands and a curve) drawn into a colour picture, used by the walkthroughs of pages 5.1–5.3. */
(function (global) {
'use strict';
const CH5 = global.CH5 = global.CH5 || {};
const IP = global.IP;
const W = CH5.w1 = {};

let PA = null;
W.parts = () => PA || (PA = IP.synth.parts());
/* problem 1: the two humps of the parts histogram (1st–99th percentile of each class, from the known answer), the middle of the flattest stretch
   of the smoothed histogram between them (the valley), and every T that puts under 1 % of the pixels on the wrong side */
let HU = null;
W.humps = () => { if (HU) return HU; const P = W.parts(), cls = k => { const a = []; for (let i = 0; i < P.truth.length; i++) if (P.truth[i] === k) a.push(P.img.d[i]); a.sort((x, y) => x - y); return [a[Math.floor(0.01 * (a.length - 1))], a[Math.floor(0.99 * (a.length - 1))]]; };
  const H = IP.hist(P.img), sm = Array.from({ length: 256 }, (_, v) => { let s = 0, n = 0; for (let k = -6; k <= 6; k++) if (v + k >= 0 && v + k < 256) { s += H[v + k]; n++; } return s / n; });
  const b = cls(0), p = cls(1); let mn = Infinity; for (let v = b[1]; v <= p[0]; v++) mn = Math.min(mn, sm[v]);
  const low = []; for (let v = b[1]; v <= p[0]; v++) if (sm[v] <= mn + 0.5) low.push(v); const valley = Math.round((low[0] + low[low.length - 1]) / 2);
  let ok0 = 255, ok1 = 0; for (let v = 0; v < 256; v++) if (IP.wrong(IP.threshold(P.img, v), P.truth) < 0.01) { ok0 = Math.min(ok0, v); ok1 = Math.max(ok1, v); }
  return (HU = { belt: b, parts: p, valley, ok: [ok0, ok1] }); };
W.LOW = 72; W.HIGH = 165;   /* the "too low" and "too high" T of problem 1 */
W.wrongAt = T => IP.wrong(IP.threshold(W.parts().img, T), W.parts().truth);
/* problem 2: the 4 × 4 matrix */
W.F2 = [[52, 61, 150, 203], [47, 150, 221, 238], [58, 149, 230, 245], [40, 55, 151, 199]]; W.T2 = 150;
W.white = (rows, T) => rows.flat().filter(v => v > T).length;
W.whiteGE = (rows, T) => rows.flat().filter(v => v >= T).length;

/* ---------- the walkthrough (parts.png) ---------- */
W.T = 110;   /* the walkthrough's default T, inside the valley */
/* the two peaks of the histogram as the program finds them: np.argmax over 0…127 and over 128…255 (the first of equal counts) */
W.peaks = H => { let a = 0, b = 128; for (let v = 0; v < 128; v++) if (H[v] > H[a]) a = v; for (let v = 128; v < 256; v++) if (H[v] > H[b]) b = v; return [a, b]; };
/* cv.connectedComponentsWithStats(bw) (8-connected): objects and their areas */
W.count = bw => IP.label(bw, 8).n - 1;
W.areas = bw => IP.label(bw, 8).stats.slice(1).map(s => s.area);
/* pixels exactly equal to T: the ones that f > T and f ≥ T split differently */
W.equal = (im, T) => { let n = 0; for (const v of im.d) if (v === Math.floor(T)) n++; return n; };
/* the objects in colours (what plt.imshow(labels, cmap='tab10') shows): background dark */
const PAL = [[31, 119, 180], [255, 127, 14], [44, 160, 44], [214, 39, 40], [148, 103, 189], [140, 86, 75], [227, 119, 194], [127, 127, 127], [188, 189, 34], [23, 190, 207]];
W.labelPic = bw => { const L = IP.label(bw, 8), o = IP.rgb(bw.w, bw.h); for (let i = 0; i < bw.d.length; i++) { const k = L.labels[i], c = k ? PAL[(k - 1) % 10] : [24, 28, 36]; o.d[3 * i] = c[0]; o.d[3 * i + 1] = c[1]; o.d[3 * i + 2] = c[2]; } return o; };

/* a histogram picture: bars of H (scaled to the tallest bar inside 1…254, so a big 0 or 255 spike does not flatten the rest), an optional
   curve (any 256 values, scaled to its own maximum), vertical marks [{ v, col }] and bands [{ a, b, col }]; o = { w, h } */
CH5.histPic = (H, o = {}) => { const w = o.w || 300, h = o.h || 150, P = IP.rgb(w, h), set = (x, y, c) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = 3 * (y * w + x); P.d[i] = c[0]; P.d[i + 1] = c[1]; P.d[i + 2] = c[2]; };
  for (let i = 0; i < w * h; i++) { P.d[3 * i] = 248; P.d[3 * i + 1] = 249; P.d[3 * i + 2] = 251; }
  const X = v => Math.round(6 + v / 255 * (w - 13)), base = h - 8, top = 8;
  (o.bands || []).forEach(B => { for (let x = X(B.a); x <= X(B.b); x++) for (let y = top; y <= base; y++) set(x, y, B.col); });
  let mx = 1; for (let v = 1; v < 255; v++) mx = Math.max(mx, H[v]); mx = Math.max(mx, o.max || 0);
  for (let v = 0; v < 256; v++) { const hh = Math.min(base - top, Math.round((base - top) * H[v] / mx)), c = o.above !== undefined && v > o.above ? [245, 150, 60] : [96, 106, 124];
    for (let x = X(v); x < Math.max(X(v) + 1, X(v + 1)); x++) for (let y = base - hh; y <= base; y++) set(x, y, c); }
  for (let x = 4; x < w - 4; x++) set(x, base + 1, [150, 158, 170]);
  if (o.curve) { let cm = 0; for (const v of o.curve) if (v > cm) cm = v; let prev = null;
    for (let v = 0; v < 256; v++) { const y = Math.round(base - (base - top) * (cm ? o.curve[v] / cm : 0)), x = X(v);
      if (prev) { const [x0, y0] = prev, n = Math.max(Math.abs(x - x0), Math.abs(y - y0), 1); for (let k = 0; k <= n; k++) { const xx = Math.round(x0 + (x - x0) * k / n), yy = Math.round(y0 + (y - y0) * k / n); set(xx, yy, [111, 66, 193]); set(xx, yy + 1, [111, 66, 193]); } }
      prev = [x, y]; } }
  (o.marks || []).forEach(m => { const x = X(m.v); for (let y = top - 4; y <= base; y++) { set(x, y, m.col); set(x + 1, y, m.col); } });
  return P; };
CH5.PINK = [194, 53, 111]; CH5.GREEN = [210, 238, 216]; CH5.BLUE = [210, 226, 246]; CH5.ORANGE = [252, 226, 200];
})(typeof window !== 'undefined' ? window : globalThis);
