/* ch5_3.js — the numbers and pictures of page 5.3 (adaptive thresholding) shared by its program walkthrough and the chapter 5 slides.
   Loads in deno too: no DOM at load time. Namespace CH5.w3. */
(function (global) {
'use strict';
const CH5 = global.CH5 = global.CH5 || {};
const IP = global.IP;
const W = CH5.w3 = {};
let PG = null;
W.page = () => PG || (PG = IP.synth.uneven());
const sc = bw => IP.inkScore(bw, W.page().truth);
W.score = sc;
/* the best single T: the one that loses the fewest pixels (missed ink + paper turned black) */
let BG = null;
W.bestGlobal = () => { if (BG) return BG; const U = W.page(); let best = null; for (let T = 0; T < 256; T++) { const s = sc(IP.threshold(U.img, T)), cost = (1 - s.found) * s.ink + s.fake * s.paper; if (!best || cost < best.cost) best = { T, cost, s }; } return (BG = best); };
const AC = new Map();
W.adapt = (b = 31, C = 10, method = 'mean') => { const k = `${b}|${C}|${method}`; if (!AC.has(k)) { if (AC.size > 40) AC.clear(); const A = IP.adaptive(W.page().img, 255, method, 'binary', b, C); AC.set(k, { ...A, s: sc(A.out) }); } return AC.get(k); };
/* the thick underline (rows 196–201 inside, columns 50–279): the share of it that stays black */
W.inside = bw => { let n = 0, k = 0; for (let r = 196; r <= 201; r++) for (let c = 50; c < 280; c++) { n++; if (bw.d[r * 320 + c] === 0) k++; } return k / n; };
let BM = null;
W.bmin = () => { if (BM) return BM; for (let b = 3; b <= 101; b += 2) if (W.inside(W.adapt(b, 10).out) >= 0.99) return (BM = b); return (BM = 101); };
/* problem 2: the 7 × 7 page with an ink stroke in column 3 */
W.PR = Array.from({ length: 7 }, (_, r) => [60 + 2 * r, 70 + 2 * r, 80 + 2 * r, 40 + r, 100 + 2 * r, 110 + 2 * r, 120 + 2 * r]);
W.p2 = () => { const A = IP.adaptive(IP.fromRows(W.PR), 255, 'mean', 'binary', 3, 5), G = IP.threshold(IP.fromRows(W.PR), 75); let na = 0, ng = 0; A.out.d.forEach(v => { if (!v) na++; }); G.d.forEach(v => { if (!v) ng++; });
  return { A, T31: A.T[3 * 7 + 1], g31: A.out.d[3 * 7 + 1], T33: A.T[3 * 7 + 3], g33: A.out.d[3 * 7 + 3], blackA: na, blackG: ng }; };
/* the walkthrough: Otsu on the page, the mean of two 40 × 40 corners, one pixel's T */
W.otsu = () => { const U = W.page(), o = IP.otsu(IP.hist(U.img)), bw = IP.threshold(U.img, o.T); return { T: o.T, bw, s: sc(bw) }; };
W.cornerMean = (r0, c0, n = 40) => { const U = W.page().img; let s = 0; for (let r = r0; r < r0 + n; r++) for (let c = c0; c < c0 + n; c++) s += U.d[r * U.w + c]; return s / (n * n); };
W.black = bw => { let k = 0; for (const v of bw.d) if (!v) k++; return k / bw.d.length; };
W.PIX = [[70, 92], [200, 300]];   /* [row, col]: ink in the bright top-left (82) and paper in the dark corner (55): the paper there is darker than that ink */
})(typeof window !== 'undefined' ? window : globalThis);
