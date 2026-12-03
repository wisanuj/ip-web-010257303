/* tests.js — numeric tests of ip.js against hand calculations and OpenCV's documented rules.
   Used by tests.html (browser) and by deno:  deno run --allow-read assets/run_tests.mjs  (no node on this Mac).
   IPTESTS(T): T(name, got, expected, tol) records one test; expected may be a string (exact match). */
(function (global) {
'use strict';
/* every test file pushes its own function into IPTESTS_ALL (tests_ch1_1.js … are loaded the same way); IPTESTS(T) runs them all */
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
global.IPTESTS = T => ALL.forEach(f => f(T));
ALL.push(T => {
  const IP = global.IP;
  /* colour → gray: OpenCV's fixed-point weights give pure red 76, green 150, blue 29 */
  T('gray of pure red = 76', IP.Y(255, 0, 0), 76, 0); T('gray of pure green = 150', IP.Y(0, 255, 0), 150, 0); T('gray of pure blue = 29', IP.Y(0, 0, 255), 29, 0);
  T('gray of white = 255', IP.Y(255, 255, 255), 255, 0); T('gray of (100, 150, 200)', IP.Y(100, 150, 200), Math.round(0.299 * 100 + 0.587 * 150 + 0.114 * 200), 0);

  /* the five threshold types on one row, T = 100: a pixel equal to T is not above it */
  const row = IP.fromRows([[0, 99, 100, 101, 255]]), Q = { binary: '0,0,0,255,255', binary_inv: '255,255,255,0,0', trunc: '0,99,100,100,100', tozero: '0,0,0,101,255', tozero_inv: '0,99,100,0,0' };
  IP.TYPES.forEach(k => T(`threshold ${k}, T = 100`, Array.from(IP.threshold(row, 100, 255, k).d).join(','), Q[k]));
  T('fractional T is floored: 100.7 acts as 100', Array.from(IP.threshold(row, 100.7).d).join(','), Q.binary);
  T('maxval 1 gives a 0/1 image', Array.from(IP.threshold(row, 100, 1).d).join(','), '0,0,0,1,1');

  /* page 5.1, problem 2: the 4 × 4 example, T = 150 */
  const F = IP.fromRows([[52, 61, 150, 203], [47, 150, 221, 238], [58, 149, 230, 245], [40, 55, 151, 199]]), H = IP.hist(F);
  T('4×4: white pixels with cv.THRESH_BINARY (f > 150)', IP.countAbove(H, 150), 7, 0);
  T('4×4: with f ≥ 150 there would be 9', IP.countAbove(H, 149), 9, 0);
  T('4×4: result row 1', IP.rows(IP.threshold(F, 150))[0].join(','), '0,0,0,255');
  T('4×4: histogram sums to 16', H.reduce((a, b) => a + b, 0), 16, 0);

  /* Otsu: against a direct search over every t of w0·w1·(μ0 − μ1)², first maximum kept */
  const brute = H => { let N = 0; for (const v of H) N += v; let best = -1, bt = 0;
    for (let t = 0; t < 256; t++) { let n0 = 0, s0 = 0, n1 = 0, s1 = 0; for (let i = 0; i < 256; i++) { if (i <= t) { n0 += H[i]; s0 += i * H[i]; } else { n1 += H[i]; s1 += i * H[i]; } }
      if (!n0 || !n1) continue; const v = (n0 / N) * (n1 / N) * (s0 / n0 - s1 / n1) ** 2; if (v > best * (1 + 1e-12) + 1e-15) { best = v; bt = t; } } return bt; };
  const two = new Uint32Array(256); two[50] = 100; two[200] = 100; T('Otsu: two equal spikes 50 and 200 → T = 50 (first of the ties)', IP.otsu(two).T, 50, 0);
  const three = new Uint32Array(256); three[40] = 300; three[120] = 100; three[200] = 100; T('Otsu: three spikes = direct search', IP.otsu(three).T, brute(three), 0);
  const P = IP.synth.parts(), PH = IP.hist(P.img); T('Otsu on the parts picture = direct search', IP.otsu(PH).T, brute(PH), 0);

  /* the synthetic parts picture: two humps, a wide valley between them */
  const area = P.truth.reduce((a, b) => a + b, 0) / P.truth.length;
  T('parts: the parts cover 15–30 % of the picture', area > 0.15 && area < 0.3 ? 'yes' : 'no', 'yes');
  T('parts: T = 120 misclassifies under 1 %', IP.wrong(IP.threshold(P.img, 120), P.truth) < 0.01 ? 'yes' : 'no', 'yes');
  T('parts: T = 60 (inside the belt hump) misclassifies over 25 %', IP.wrong(IP.threshold(P.img, 60), P.truth) > 0.25 ? 'yes' : 'no', 'yes');
  T('parts: T = 215 (above the parts) misclassifies over 15 %', IP.wrong(IP.threshold(P.img, 215), P.truth) > 0.15 ? 'yes' : 'no', 'yes');
  T('parts: Otsu misclassifies under 1 %', IP.wrong(IP.threshold(P.img, IP.otsu(PH).T), P.truth) < 0.01 ? 'yes' : 'no', 'yes');
  T('parts: same picture every time (seeded)', IP.synth.parts().img.d.reduce((a, b) => a + b, 0), P.img.d.reduce((a, b) => a + b, 0), 0);

  /* uneven lighting: no single T does well, which is page 5.3's point */
  const U = IP.synth.uneven();
  T('parts: every T from 85 to 145 misclassifies under 1 % (a wide valley)', [85, 100, 115, 130, 145].every(t => IP.wrong(IP.threshold(P.img, t), P.truth) < 0.01) ? 'yes' : 'no', 'yes');

  /* ---------- page 5.2 ---------- */
  /* the iterative threshold on ten pixels (worked by hand): 86 → 110 → 132.5, stops */
  const ten = IP.iterT(IP.histOf([20, 30, 40, 50, 60, 70, 80, 90, 200, 220]));
  T('iterative: rounds', ten.length, 3, 0); T('iterative: T0 = mean = 86', ten[0].T, 86, 1e-12); T('iterative: m1, m2 of round 1 = 170, 50', ten[0].m1 + ten[0].m2 / 1000, 170.05, 1e-12);
  T('iterative: T1 = 110', ten[1].T, 110, 1e-12); T('iterative: m1, m2 of round 2 = 210, 55', ten[1].m1 + ten[1].m2 / 1000, 210.055, 1e-12); T('iterative: T2 = 132.5 (stops)', ten[2].next, 132.5, 1e-12);
  T('iterative on the parts picture ends in the valley (90…145)', (t => t > 90 && t < 145 ? 'yes' : 'no')(ten.length && IP.iterT(PH).slice(-1)[0].next), 'yes');
  /* Otsu on 16 pixels: every T from 70 to 179 gives the same split; OpenCV returns 70, Gonzalez's average is 124.5 */
  const tiny = IP.histOf([30, 30, 30, 50, 50, 50, 50, 50, 70, 70, 180, 200, 200, 200, 220, 220]), ti = IP.otsuTies(tiny);
  T('Otsu 16 px: σ_B²(100) = 0.625·0.375·(48 − 203.33)²', IP.otsuAt(tiny, 100).sb, 0.625 * 0.375 * (48 - 1220 / 6) ** 2, 1e-9);
  T('Otsu 16 px: σ_B²(100) ≈ 5655.10', IP.otsuAt(tiny, 100).sb, 5655.10, 0.01); T('Otsu 16 px: σ_B²(50) = 4064.06', IP.otsuAt(tiny, 50).sb, 4064.0625, 1e-6);
  T('Otsu 16 px: OpenCV T = 70', IP.otsu(tiny).T, 70, 0); T('Otsu 16 px: ties from 70', ti[0], 70, 0); T('Otsu 16 px: ties to 179', ti[ti.length - 1], 179, 0);
  T('otsuAt agrees with otsu() at its T (parts)', IP.otsuAt(PH, IP.otsu(PH).T).sb, IP.otsu(PH).max, 1e-6 * IP.otsu(PH).max);
  T('η of the parts picture > 0.9 (well separated)', IP.otsuAt(PH, IP.otsu(PH).T).eta > 0.9 ? 'yes' : 'no', 'yes');
  /* Gaussian kernels and borders as OpenCV */
  T('getGaussianKernel(5) = [1 4 6 4 1]/16', Array.from(IP.gaussKernel(5)).map(x => x * 16).join(' '), '1 4 6 4 1');
  T('σ for ksize 9 = 0.3(4 − 1) + 0.8 = 1.7', IP.gaussSigma(9), 1.7, 1e-12); T('getGaussianKernel(9) sums to 1', IP.gaussKernel(9).reduce((a, b) => a + b, 0), 1, 1e-12);
  T('BORDER_REFLECT_101: −1 → 1, n → n − 2', IP.BORDER.reflect101(-1, 5) * 10 + IP.BORDER.reflect101(5, 5), 13, 0); T('BORDER_REPLICATE: −2 → 0, n + 1 → n − 1', IP.BORDER.replicate(-2, 5) * 10 + IP.BORDER.replicate(6, 5), 4, 0);
  T('box mean 3×3 of one row [10 20 60], replicate: 13 30 47', IP.boxMean(IP.fromRows([[10, 20, 60]]), 3, 'replicate').d.join(' '), '13 30 47');
  /* noise and smoothing before Otsu: σ = 40 hurts, a 5 × 5 Gaussian blur first repairs it */
  const N40 = IP.addNoise(P.img, 40), B40 = IP.gaussBlur(N40, 5), tN = IP.otsu(IP.hist(N40)).T, tB = IP.otsu(IP.hist(B40)).T;
  T('noise σ 40: Otsu misclassifies over 10 %', IP.wrong(IP.threshold(N40, tN), P.truth) > 0.1 ? 'yes' : 'no', 'yes');
  T('noise σ 40, GaussianBlur 5×5 first: under 1 %', IP.wrong(IP.threshold(B40, tB), P.truth) < 0.01 ? 'yes' : 'no', 'yes');
  /* ---------- page 5.3 ---------- */
  /* the 7 × 7 patch: paper brightening to the right, one dark stroke at column 3; block 3, C = 5 */
  const patch = IP.fromRows(Array.from({ length: 7 }, (_, r) => [60 + 2 * r, 70 + 2 * r, 80 + 2 * r, 40 + r, 100 + 2 * r, 110 + 2 * r, 120 + 2 * r])), AP = IP.adaptive(patch, 255, 'mean', 'binary', 3, 5);
  T('patch: mean around (3, 1) = 684/9 = 76', AP.mean.d[3 * 7 + 1], 76, 0); T('patch: T(3, 1) = 76 − 5 = 71', AP.T[3 * 7 + 1], 71, 0); T('patch: g(3, 1) = 255 (76 > 71)', AP.out.d[3 * 7 + 1], 255, 0);
  T('patch: mean around (3, 3) = round(705/9) = 78', AP.mean.d[3 * 7 + 3], 78, 0); T('patch: T(3, 3) = 73, g = 0 (43 ≤ 73)', AP.T[3 * 7 + 3] * 1000 + AP.out.d[3 * 7 + 3], 73000, 0);
  T('patch: adaptive finds exactly the stroke (7 black pixels)', AP.out.d.filter(v => v === 0).length, 7, 0);
  T('patch: one global T = 75 blackens 10 paper pixels on the left too (17 black)', IP.threshold(patch, 75).d.filter(v => v === 0).length, 17, 0);
  T('adaptive BINARY_INV is the exact complement here', IP.adaptive(patch, 255, 'mean', 'binary_inv', 3, 5).out.d.every((v, i) => v === 255 - AP.out.d[i]) ? 'yes' : 'no', 'yes');
  /* the uneven paper: one T finds well under 70 % of the ink; block 31, C 10 finds it all with few black specks */
  let bestG = null; for (let t = 0; t < 256; t++) { const s = IP.inkScore(IP.threshold(U.img, t), U.truth), cost = (1 - s.found) * s.ink + s.fake * s.paper; if (!bestG || cost < bestG.c) bestG = { c: cost, s }; }
  T('uneven: the best single T finds under 70 % of the ink', bestG.s.found < 0.7 ? 'yes' : 'no', 'yes');
  const A31 = IP.inkScore(IP.adaptive(U.img, 255, 'mean', 'binary', 31, 10).out, U.truth);
  T('uneven: adaptive mean, block 31, C 10 finds ≥ 99 % of the ink', A31.found >= 0.99 ? 'yes' : 'no', 'yes'); T('uneven: … and blackens under 1 % of the paper', A31.fake < 0.01 ? 'yes' : 'no', 'yes');
  const bar = b => { const A = IP.adaptive(U.img, 255, 'mean', 'binary', b, 10).out; let n = 0, k = 0; for (let r = 196; r <= 201; r++) for (let c = 50; c < 280; c++) { n++; if (A.d[r * 320 + c] === 0) k++; } return k / n; };
  T('uneven: block 7 hollows the thick underline (under 30 % of its inside stays black)', bar(7) < 0.3 ? 'yes' : 'no', 'yes'); T('uneven: block 31 keeps it solid (over 99 %)', bar(31) > 0.99 ? 'yes' : 'no', 'yes');

  /* shrink by area averaging */
  const S = IP.shrink(IP.fromRows([[0, 10, 100, 110], [20, 30, 120, 130], [200, 210, 0, 0], [220, 230, 0, 4]]), 2);
  T('shrink 4×4 → 2×2', IP.rows(S).map(r => r.join(' ')).join(' / '), '15 115 / 215 1');

  /* ---------- shared tools added with chapter 1 ---------- */
  const L4 = IP.label(IP.fromRows([[255, 255, 0, 0, 0], [0, 255, 0, 255, 255], [0, 0, 0, 0, 255], [255, 0, 0, 0, 0]]));
  T('connected components (8-conn): 3 objects + background', L4.n, 4, 0); T('component 1: area 3, centroid (0.67, 0.33)', L4.stats[1].area + L4.stats[1].cx + L4.stats[1].cy, 4, 1e-12);
  T('component 3: the lone pixel at row 3', L4.stats[3].cy * 10 + L4.stats[3].area, 31, 0); T('4-connectivity splits a diagonal pair', IP.label(IP.fromRows([[255, 0], [0, 255]]), 4).n, 3, 0);
  T('8-connectivity joins it', IP.label(IP.fromRows([[255, 0], [0, 255]])).n, 2, 0);
  T('equalizeHist [50 50 100 200] → 0 0 128 255', IP.equalize(IP.fromRows([[50, 50, 100, 200]])).d.join(' '), '0 0 128 255');
  T('equalizeHist of a flat picture leaves it', IP.equalize(IP.fromRows([[7, 7, 7]])).d.join(' '), '7 7 7');
  T('medianBlur 3 removes a lone white pixel', IP.median(IP.fromRows([[0, 0, 0], [0, 255, 0], [0, 0, 0]])).d.join(''), '000000000');
  T('medianBlur 3 keeps a step edge', IP.median(IP.fromRows([[0, 0, 255, 255], [0, 0, 255, 255], [0, 0, 255, 255]])).d.join(' '), '0 0 255 255 0 0 255 255 0 0 255 255');
  T('opening 3×3 removes a 1-pixel speck, keeps a 3×3 block', (() => { const m = IP.img(9, 9); m.d[1 * 9 + 1] = 255; for (let r = 4; r < 7; r++) for (let c = 4; c < 7; c++) m.d[r * 9 + c] = 255; const o = IP.open(m); return o.d.reduce((a, v) => a + (v ? 1 : 0), 0); })(), 9, 0);
  T('erode at the picture edge: outside does not erode', IP.erode(IP.fromRows([[255, 255], [255, 255]])).d.join(' '), '255 255 255 255');
  const rgb = IP.rgb(1, 1, Uint8ClampedArray.from([255, 0, 0])); T('swap R and B (cv.imshow of an RGB picture)', Array.from(IP.swapRB(rgb).d).join(' '), '0 0 255'); T('gray of a red pixel = 76', IP.grayOf(rgb).d[0], 76, 0);
  T('dot font: every glyph is 5 × 7', Object.values(IP.GLYPH).every(g => g.length === 35) ? 'yes' : 'no', 'yes');
  T('text width of "LOT" at size 2 = 3 letters × 12 − 2', IP.text(new Uint8Array(100 * 20), 100, 20, 'LOT', 0, 0, 2), 34, 0);
  /* cv.resize */
  T('resize linear [0 255] → 4 wide: 0 64 191 255 (as OpenCV)', IP.resize(IP.fromRows([[0, 255]]), 4, 1, 'linear').d.join(' '), '0 64 191 255');
  T('resize nearest 2×2 → 4×4 repeats each pixel 2×2', IP.rows(IP.resize(IP.fromRows([[10, 20], [30, 40]]), 4, 4, 'nearest')).map(r => r.join(' ')).join(' / '), '10 10 20 20 / 10 10 20 20 / 30 30 40 40 / 30 30 40 40');
  T('resize nearest 4 → 2 takes columns 0 and 2', IP.resize(IP.fromRows([[1, 2, 3, 4]]), 2, 1, 'nearest').d.join(' '), '1 3');
  T('resize area 4×4 → 2×2 = block means', IP.rows(IP.resize(IP.fromRows([[0, 10, 100, 110], [20, 30, 120, 130], [200, 210, 0, 0], [220, 230, 0, 4]]), 2, 2, 'area')).map(r => r.join(' ')).join(' / '), '15 115 / 215 1');
  T('resize area 3 → 2 weights partial pixels: [0 90 180] → 30 150', IP.resize(IP.fromRows([[0, 90, 180]]), 2, 1, 'area').d.join(' '), '30 150');
  /* colour models (OpenCV 8-bit rules) */
  T('HSV of red (255, 0, 0) = (0, 255, 255)', IP.hsv1(255, 0, 0).join(' '), '0 255 255'); T('HSV of green = (60, 255, 255)', IP.hsv1(0, 255, 0).join(' '), '60 255 255');
  T('HSV of blue = (120, 255, 255)', IP.hsv1(0, 0, 255).join(' '), '120 255 255'); T('HSV of yellow = (30, 255, 255)', IP.hsv1(255, 255, 0).join(' '), '30 255 255');
  T('HSV of (200, 100, 50) = (10, 191, 200): 20° / 2, 150/200 · 255', IP.hsv1(200, 100, 50).join(' '), '10 191 200');
  T('HSV of a gray: H = S = 0', IP.hsv1(120, 120, 120).join(' '), '0 0 120'); T('HSV of magenta (255, 0, 255) = (150, 255, 255)', IP.hsv1(255, 0, 255).join(' '), '150 255 255');
  T('HSV of a slightly bluish red wraps to H near 179', IP.hsv1(200, 0, 6)[0] >= 175 ? 'yes' : 'no', 'yes');
  T('HSV → RGB of OpenCV (60, 255, 255) = pure green', IP.rgb1(60, 255, 255).join(' '), '0 255 0'); T('HSV round trip of (40, 90, 200) within 3', (() => { const q = IP.hsv1(40, 90, 200), r = IP.rgb1(...q); return Math.max(Math.abs(r[0] - 40), Math.abs(r[1] - 90), Math.abs(r[2] - 200)) <= 3 ? 'yes' : 'no'; })(), 'yes');
  T('YCrCb of white = (255, 128, 128)', IP.ycc1(255, 255, 255).join(' '), '255 128 128'); T('YCrCb of red: Y 76, Cr > 128, Cb < 128', (q => q[0] === 76 && q[1] > 200 && q[2] < 100 ? 'yes' : 'no')(IP.ycc1(255, 0, 0)), 'yes');
  T('inRange gray [100, 150] includes both ends', IP.inRange(IP.fromRows([[99, 100, 150, 151]]), 100, 150).d.join(' '), '0 255 255 0');
  T('inRange colour needs every channel inside', IP.inRange(IP.rgb(2, 1, Uint8ClampedArray.from([10, 200, 50, 10, 250, 50])), [0, 150, 0], [20, 220, 60]).d.join(' '), '255 0');
  /* geometry */
  const R90 = IP.rotMat([10, 20], 90); T('getRotationMatrix2D(90°) about (10, 20) = [[0 1 −10] [−1 0 30]]', R90.flat().map(v => Math.round(v * 1e9) / 1e9 + 0).join(' '), '0 1 -10 -1 0 30');
  T('the centre stays put under rotation', IP.mapPt(IP.rotMat([7, 3], 33, 1.4), [7, 3]).map(v => +v.toFixed(9)).join(' '), '7 3');
  const AF = IP.affine3([[0, 0], [10, 0], [0, 10]], [[5, 5], [25, 8], [3, 30]]); T('getAffineTransform maps its 3 points', [[0, 0], [10, 0], [0, 10]].map(p => IP.mapPt(AF, p).map(v => +v.toFixed(9)).join(',')).join(' '), '5,5 25,8 3,30');
  const SRCQ = [[10, 10], [90, 20], [95, 80], [5, 70]], DSTQ = [[0, 0], [100, 0], [100, 60], [0, 60]], HP = IP.persp4(SRCQ, DSTQ);
  T('getPerspectiveTransform maps its 4 points', SRCQ.map(p => IP.mapPt(HP, p).map(v => +v.toFixed(6)).join(',')).join(' '), '0,0 100,0 100,60 0,60');
  T('inverse of the perspective map sends them back', DSTQ.map(p => IP.mapPt(IP.inv3(HP), p).map(v => +v.toFixed(6)).join(',')).join(' '), '10,10 90,20 95,80 5,70');
  const sq = IP.fromRows([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
  T('warpAffine: shift by (1, 0) with nearest moves columns right, border 0', IP.rows(IP.warp(sq, [[1, 0, 1], [0, 1, 0]], 3, 3, 'nearest')).map(r => r.join(' ')).join(' / '), '0 1 2 / 0 4 5 / 0 7 8');
  T('warpAffine: 90° about the centre turns the 3 × 3 (anticlockwise)', IP.rows(IP.warp(sq, IP.rotMat([1, 1], 90), 3, 3, 'nearest')).map(r => r.join(' ')).join(' / '), '3 6 9 / 2 5 8 / 1 4 7');
  T('warpPerspective with the identity leaves the picture', IP.warp(sq, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 3, 3, 'linear').d.join(' '), '1 2 3 4 5 6 7 8 9');
  T('warpAffine linear: half a pixel shift averages neighbours', IP.warp(IP.fromRows([[0, 100, 200]]), [[1, 0, 0.5], [0, 1, 0]], 3, 1, 'linear').d.join(' '), '0 50 150');
  /* the sorting picture */
  const SP = IP.synth.sorting(); T('sorting picture: 360 × 220 colour, 10 parts', SP.img.w * 1e4 + SP.img.h * 10 + (SP.img.c === 3 ? 1 : 0) + SP.parts.length * 1e7, 360 * 1e4 + 2201 + 1e8, 0);
  T('sorting picture: a part in the shadow keeps its hue (within 4) but loses brightness', (() => { const p = SP.parts.find(q => q.x > 240 && IP.synth.SORT[q.k].key !== 'red'); const i = p.y * 360 + p.x, q = IP.hsv1(SP.img.d[3 * i], SP.img.d[3 * i + 1], SP.img.d[3 * i + 2]), s = IP.synth.SORT[p.k].rgb, r = IP.hsv1(...s);
    return Math.abs(q[0] - r[0]) <= 4 && q[2] < 0.6 * r[2] ? 'yes' : 'no'; })(), 'yes');
  /* point operations (chapter 4) */
  T('negative: 0 → 255, 255 → 0', IP.L.negative()[0] * 1000 + IP.L.negative()[255], 255000, 0); T('log: 0 → 0, 1 → 32, 255 → 255', [0, 1, 255].map(r => IP.L.log()[r]).join(' '), '0 32 255');
  T('gamma 0.5: 64 → 128', IP.L.gamma(0.5)[64], 128, 0); T('gamma 2: 128 → 64', IP.L.gamma(2)[128], 64, 0); T('gamma 1 is the identity', IP.L.gamma(1).every((v, r) => v === r) ? 'yes' : 'no', 'yes');
  T('stretch through (100, 50), (150, 200)', [0, 100, 125, 150, 255].map(r => IP.L.stretch(100, 50, 150, 200)[r]).join(' '), '0 50 125 200 255');
  T('convertScaleAbs(1.5, 50): 200 → 255, 10 → 65', IP.L.scaleAbs(1.5, 50)[200] * 1000 + IP.L.scaleAbs(1.5, 50)[10], 255065, 0); T('convertScaleAbs(−1, 0) takes the absolute value: 100 → 100', IP.L.scaleAbs(-1, 0)[100], 100, 0);
  T('bit planes of 200 = 11001000: plane 7 on, plane 0 off', IP.L.bit(7)[200] * 1000 + IP.L.bit(0)[200], 255000, 0); T('NORM_MINMAX [50, 150]: 100 → 128', IP.L.minmax(50, 150)[100], 128, 0);
  const hm = IP.fromRows([[0, 63, 64, 255]]); T('calcHist 4 bins over [0, 256)', Array.from(IP.calcHist(hm, null, 4)).join(' '), '2 1 0 1'); T('calcHist with a mask', Array.from(IP.calcHist(hm, IP.fromRows([[0, 255, 255, 0]]), 4)).join(' '), '1 1 0 0');
  T('calcHist range [64, 128) ignores the rest', Array.from(IP.calcHist(hm, null, 2, 64, 128)).join(' '), '1 0');
  T('Gonzalez equalization, L = 4, n = 2 2 0 0 → s = 2 3 3 3', Array.from(IP.eqGonzalez(Uint32Array.from([2, 2, 0, 0]), 4)).join(' '), '2 3 3 3');
  T('matching a histogram to itself changes nothing (used levels)', (() => { const H = IP.hist(IP.synth.board()), L = IP.matchLUT(H, H); let ok = true; for (let r = 0; r < 256; r++) if (H[r] && L[r] !== r) ok = false; return ok ? 'yes' : 'no'; })(), 'yes');
  T('matching a flat histogram to a dark one pushes values down', (() => { const flat = new Uint32Array(256).fill(1), dark = new Uint32Array(256); for (let v = 0; v < 128; v++) dark[v] = 1; return IP.matchLUT(flat, dark)[200]; })(), 100, 1);
  const one = IP.img(16, 16); one.d.fill(100); T('CLAHE of a flat picture (2 × 2 tiles of 64 px, clip 40 → 10): 100 → 143', IP.clahe(one, 40, 2, 2).out.d[37], 143, 0);
  T('CLAHE without clipping and one tile = round(cdf·255/N)', (() => { const b = IP.synth.board(), c = IP.clahe(b, 0, 1, 1).out, L = IP.eqGonzalez(IP.hist(b)); return b.d.every((v, i) => c.d[i] === L[v]) ? 'yes' : 'no'; })(), 'yes');
  T('CLAHE keeps the size of a picture that the tiles do not divide', (() => { const r = IP.clahe(IP.synth.board({ w: 101, h: 67 }), 2, 8, 8).out; return r.w * 1000 + r.h; })(), 101067, 0);
  T('board picture is 320 × 220', (b => b.w * 1000 + b.h)(IP.synth.board()), 320220, 0);
  T('resize keeps colour: 1×1 red → 2×2 red', Array.from(IP.resize(IP.rgb(1, 1, Uint8ClampedArray.from([255, 0, 0])), 2, 2, 'nearest').d).join(' '), '255 0 0 255 0 0 255 0 0 255 0 0');
  /* ---------- chapter 6 tools ---------- */
  const ab = IP.fromRows([[1, 2, 3, 4, 5, 6, 7, 8]]), padB = b => Array.from(IP.copyMakeBorder(ab, 0, 0, 3, 3, b).d).join('');
  T('copyMakeBorder constant: 000|12345678|000', padB('constant'), '00012345678000'); T('… replicate: 111|12345678|888', padB('replicate'), '11112345678888');
  T('… reflect: 321|12345678|876', padB('reflect'), '32112345678876'); T('… reflect101 (BORDER_DEFAULT): 432|12345678|765', padB('reflect101'), '43212345678765'); T('… wrap: 678|12345678|123', padB('wrap'), '67812345678123');
  const imp1 = IP.fromRows([[0, 0, 0], [0, 1, 0], [0, 0, 0]]), K9 = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
  T('filter2D is correlation: an impulse gives the kernel turned half a turn', IP.filter2D(imp1, K9, 'constant').d.join(' '), '9 8 7 6 5 4 3 2 1');
  T('true convolution of an impulse gives the kernel itself', IP.conv2D(imp1, K9, 'constant').d.join(' '), '1 2 3 4 5 6 7 8 9');
  T('filter2D clips: −1·255 → 0 and 2·200 → 255', IP.filter2D(IP.fromRows([[255, 200]]), [[0, -1, 0]], 'constant').d[0] + ' ' + IP.filter2D(IP.fromRows([[200]]), [[2]]).d[0], '0 255');
  T('rint: ties go to the even neighbour (cvRound)', [0.5, 1.5, 2.5, 2.4999, -0.5].map(IP.rint).join(' '), '0 2 2 2 0');
  T('blur 3×3 of the row [10 20 60] (reflect101): 17 30 33', IP.blur(IP.fromRows([[10, 20, 60]]), 3).d.join(' '), '17 30 33');
  const BD = IP.synth.board();
  T('blur 3×3 = round(sum/9) everywhere on the board', (() => { const a = IP.blur(BD, 3), f = IP.filterF(BD, [[1, 1, 1], [1, 1, 1], [1, 1, 1]]); return a.d.every((v, i) => v === Math.round(f[i] / 9)) ? 'yes' : 'no'; })(), 'yes');
  T('blur 7×7 = round(sum/49) everywhere on the board', (() => { const K = Array.from({ length: 7 }, () => new Array(7).fill(1)), a = IP.blur(BD, 7), f = IP.filterF(BD, K); return a.d.every((v, i) => v === Math.round(f[i] / 49)) ? 'yes' : 'no'; })(), 'yes');
  T('filter2D with np.full((3,3), 1/9) = cv.blur 3×3 on the board', (() => { const K = Array.from({ length: 3 }, () => new Array(3).fill(1 / 9)), a = IP.filter2D(BD, K), b = IP.blur(BD, 3); return a.d.every((v, i) => v === b.d[i]) ? 'yes' : 'no'; })(), 'yes');
  T('Gaussian kernel 5, σ = 0 (OpenCV table) in 1/256: 16 64 96 64 16', IP.gaussFixed(5).join(' '), '16 64 96 64 16');
  T('Gaussian kernel 3, σ = 1 in 1/256: 70 116 70', IP.gaussFixed(3, 1).join(' '), '70 116 70');
  T('every fixed Gaussian kernel sums to 256', [[3, 0], [5, 0], [7, 0], [9, 0], [5, 2], [11, 3], [15, 1.5]].every(([n, s]) => IP.gaussFixed(n, s).reduce((a, b) => a + b, 0) === 256) ? 'yes' : 'no', 'yes');
  T('σ chosen for ksize 5 when σ = 0: 0.15·5 + 0.35 = 1.1', IP.gaussSigma(5), 1.1, 1e-12); T('ksize chosen for σ = 2 when ksize = (0, 0): 13', IP.gaussKsize(2), 13, 0);
  const imp5 = IP.img(5, 5); imp5.d[12] = 255;
  T('GaussianBlur 3 of a 255 impulse: corner 16, edge 32, centre 64', [6, 7, 12].map(i => IP.GaussianBlur(imp5, 3).d[i]).join(' '), '16 32 64');
  T('GaussianBlur keeps a flat picture', (() => { const f = IP.img(9, 9); f.d.fill(173); return IP.GaussianBlur(f, 7, 2).d.every(v => v === 173) ? 'yes' : 'no'; })(), 'yes');
  T('fixed-point GaussianBlur 5 and the float one differ by at most 1 on the board', (() => { const a = IP.GaussianBlur(BD, 5), b = IP.gaussBlur(BD, 5); let m = 0; a.d.forEach((v, i) => { m = Math.max(m, Math.abs(v - b.d[i])); }); return m; })() <= 1 ? 'yes' : 'no', 'yes');
  T('medianBlur 5 removes a 2 × 2 white spot', (() => { const f = IP.img(7, 7); [16, 17, 23, 24].forEach(i => { f.d[i] = 255; }); return Math.max(...IP.medianBlur(f, 5).d); })(), 0, 0);
  const step = IP.img(12, 6); for (let y = 0; y < 6; y++) for (let x = 6; x < 12; x++) step.d[y * 12 + x] = 200;
  T('bilateral with a small sigmaColor keeps a 0/200 edge exactly', IP.bilateralFilter(step, 5, 10, 3).d.every((v, i) => v === step.d[i]) ? 'yes' : 'no', 'yes');
  T('bilateral of a flat picture changes nothing', (() => { const f = IP.img(8, 8); f.d.fill(90); return IP.bilateralFilter(f, 5, 50, 50).d.every(v => v === 90) ? 'yes' : 'no'; })(), 'yes');
  const g128 = IP.img(100, 100); g128.d.fill(128);
  T('salt & pepper amount 0.1 changes about 10 % of the pixels', (() => { const n = IP.noise.sp(g128, 0.1).d.filter(v => v !== 128).length / 1e4; return n > 0.09 && n < 0.11 ? 'yes' : 'no'; })(), 'yes');
  T('… about half salt, half pepper', (() => { const d = IP.noise.sp(g128, 0.1).d, s = d.filter(v => v === 255).length, p = d.filter(v => v === 0).length; return Math.abs(s - p) < 0.2 * (s + p) ? 'yes' : 'no'; })(), 'yes');
  T('Gaussian noise σ 10 on a flat 128: measured σ about 10', (() => { const D = IP.describe(IP.noise.gauss(g128, 10)); return Math.abs(D.std - 10) < 0.5 && Math.abs(D.mean - 128) < 0.5 ? 'yes' : 'no'; })(), 'yes');
  T('speckle is multiplicative: black stays black', IP.noise.speckle(IP.img(20, 20), 0.5).d.every(v => v === 0) ? 'yes' : 'no', 'yes');
  T('PSNR of one pixel off by 3: 20·log10(255/3) = 38.59 dB', IP.psnr(IP.fromRows([[10]]), IP.fromRows([[13]])), 38.588, 0.001);
  T('PSNR of identical pictures (cv.PSNR): 361.2 dB', IP.psnr(BD, BD), 361.2, 0.01);
  /* ---------- chapter 7 tools ---------- */
  T('derivative kernel ksize 5, order 1: −1 −2 0 2 1', IP.derivKernel(5, 1).join(' '), '-1 -2 0 2 1'); T('… ksize 3, order 2: 1 −2 1', IP.derivKernel(3, 2).join(' '), '1 -2 1');
  T('… ksize 5, order 0 (smoothing): 1 4 6 4 1', IP.derivKernel(5, 0).join(' '), '1 4 6 4 1');
  T('Laplacian ksize 3 = second Sobel in x + in y = [[2,0,2],[0,−8,0],[2,0,2]]', (() => { const a = IP.sobelKernels(2, 0, 3), b = IP.sobelKernels(0, 2, 3), A = IP.outer(a.ky, a.kx), B = IP.outer(b.ky, b.kx); return A.map((r, i) => r.map((v, j) => v + B[i][j]).join(' ')).join(' / '); })(), '2 0 2 / 0 -8 0 / 2 0 2');
  const stepV = IP.img(8, 5); for (let y = 0; y < 5; y++) for (let x = 3; x < 8; x++) stepV.d[y * 8 + x] = 255;
  T('Sobel dx of a 0 | 255 step (between columns 2 and 3): 0 0 1020 1020 0 …', Array.from(IP.Sobel(stepV, 1, 0).f.slice(16, 24)).join(' '), '0 0 1020 1020 0 0 0 0');
  T('Sobel dy of the same vertical step is 0 everywhere', IP.Sobel(stepV, 0, 1).f.every(v => v === 0) ? 'yes' : 'no', 'yes');
  T('Laplacian of a 1-pixel bright dot is the kernel (centre −4, neighbours 1)', Array.from(IP.Laplacian(IP.fromRows([[0, 0, 0], [0, 1, 0], [0, 0, 0]]), 1, 'constant').f).join(' '), '0 1 0 1 -4 1 0 1 0');
  T('convertScaleAbs: −100 → 100, −300 → 255, 12.5 → 12 (ties to even)', Array.from(IP.convertScaleAbs(IP.fimg(3, 1, Float64Array.from([-100, -300, 12.5]))).d).join(' '), '100 255 12');
  T('phase (degrees): (1, 0) → 0, (0, 1) → 90, (−1, 0) → 180, (0, −1) → 270', Array.from(IP.phase(IP.fimg(4, 1, Float64Array.from([1, 0, -1, 0])), IP.fimg(4, 1, Float64Array.from([0, 1, 0, -1]))).f).join(' '), '0 90 180 270');
  T('magnitude of (3, 4) = 5', IP.magnitude(IP.fimg(1, 1, Float64Array.from([3])), IP.fimg(1, 1, Float64Array.from([4]))).f[0], 5, 1e-12);
  T('addWeighted(a, 1.5, b, −0.5, 0): 2·… 100 with blur 80 → 110', IP.addWeighted(IP.fromRows([[100]]), 1.5, IP.fromRows([[80]]), -0.5).d[0], 110, 0);
  const cs = IP.img(16, 6); for (let y = 0; y < 6; y++) for (let x = 8; x < 16; x++) cs.d[y * 16 + x] = 200;
  T('Canny on a clean 0 | 200 step: exactly one column of edge pixels, column 7', (() => { const e = IP.Canny(cs, 100, 300).edges, cols = new Set(); let n = 0; e.d.forEach((v, i) => { if (v) { n++; cols.add(i % 16); } }); return n + ' ' + [...cols].join(','); })(), '6 7');
  const hy = IP.img(40, 20); for (let y = 0; y < 20; y++) for (let x = 0; x < 40; x++) hy.d[y * 40 + x] = x >= 10 ? (y < 10 ? 200 : 60) : 0;
  T('Canny hysteresis: the faint half of an edge is kept when it touches the strong half', (() => { const e = IP.Canny(hy, 150, 500).edges; let n = 0; for (let y = 12; y < 20; y++) if (e.d[y * 40 + 9]) n++; return n; })(), 8, 0);
  T('… and a faint 0 | 60 edge alone (no strong pixel anywhere) is dropped', (() => { const f = IP.img(16, 6); for (let y = 0; y < 6; y++) for (let x = 8; x < 16; x++) f.d[y * 16 + x] = 60; const e = IP.Canny(f, 150, 500); return e.weak.d.filter(Boolean).length + ' ' + e.edges.d.filter(Boolean).length; })(), '6 0');
});
/* chapter 8: the DFT (as np.fft), shifts, spectra and frequency-domain filters */
ALL.push(T => {
  const IP = global.IP, naive = x => { const N = x.length, R = new Float64Array(N), I = new Float64Array(N); for (let k = 0; k < N; k++) for (let n = 0; n < N; n++) { const a = -2 * Math.PI * k * n / N; R[k] += x[n] * Math.cos(a); I[k] += x[n] * Math.sin(a); } return { R, I }; };
  [2, 3, 6, 8, 12, 17, 22, 64, 97, 220, 509].forEach(N => { const x = Array.from({ length: N }, (_, i) => 50 * Math.sin(1.3 * i) + (i % 7) * 3), f = IP.fft(x), r = naive(x); let e = 0;
    for (let k = 0; k < N; k++) e = Math.max(e, Math.abs(f.re[k] - r.R[k]), Math.abs(f.im[k] - r.I[k])); T(`fft of length ${N} equals the direct DFT sum`, e, 0, 1e-8);
    const b = IP.ifft(f.re, f.im); let e2 = 0; for (let k = 0; k < N; k++) e2 = Math.max(e2, Math.abs(b.re[k] - x[k]), Math.abs(b.im[k])); T(`ifft(fft(x)) = x, length ${N}`, e2, 0, 1e-9); });
  const f4 = IP.fft([100, 140, 100, 60]); T('4-point DFT of 100, 140, 100, 60: F(0), F(1), F(2), F(3)', [f4.re[0], f4.re[1], f4.im[1], f4.re[2], f4.im[3]].map(v => Math.round(v * 1e6) / 1e6 + 0).join(','), '400,0,-80,0,80');
  const Z2 = IP.fft2(IP.fromRows([[10, 20], [30, 40]])); T('2 × 2 DFT of [[10, 20], [30, 40]]', [Z2.re[0], Z2.re[1], Z2.re[2], Z2.re[3]].map(v => Math.round(v)).join(','), '100,-20,-40,0');
  const B = IP.synth.board(), FB = IP.fft2(B); let sum = 0; B.d.forEach(v => { sum += v; }); T('F(0, 0) of the board = the sum of its pixels', FB.re[0], sum, 1e-6); T('… and its imaginary part is 0', FB.im[0], 0, 1e-6);
  let e1 = 0, e2 = 0; FB.re.forEach((v, i) => { e1 += v * v + FB.im[i] * FB.im[i]; }); B.d.forEach(v => { e2 += v * v; }); T('Parseval: Σ|F|² / MN = Σ f²', e1 / (B.w * B.h) / e2, 1, 1e-12);
  const z = IP.fimg(5, 3, Float64Array.from({ length: 15 }, (_, i) => i)); T('fftshift of a 3 × 5 grid (as np.fft.fftshift)', Array.from(IP.fftshift(z).f).join(','), '13,14,10,11,12,3,4,0,1,2,8,9,5,6,7');
  T('ifftshift undoes fftshift on odd sizes', Array.from(IP.ifftshift(IP.fftshift(z)).f).join(','), Array.from(z.f).join(','));
  /* a grating 128 × 128 with 8 cycles across: two dots of A·MN/2 beside the centre (64, 64) after fftshift, DC = mean·MN */
  const gr = IP.fimg(128, 128); for (let r = 0; r < 128; r++) for (let c = 0; c < 128; c++) gr.f[r * 128 + c] = 128 + 50 * Math.cos(2 * Math.PI * 8 * c / 128);
  const GS = IP.cabs(IP.fftshift(IP.fft2(gr))), at = (r, c) => GS.f[r * 128 + c];
  T('grating: |F| at row 64, column 72', at(64, 72), 409600, 1e-6); T('grating: |F| at row 64, column 56', at(64, 56), 409600, 1e-6); T('grating: DC at (64, 64)', at(64, 64), 2097152, 1e-6);
  T('grating: nothing elsewhere (row 64, column 70)', at(64, 70), 0, 1e-6);
  /* a circular shift changes only the phase */
  const sh = IP.roll(IP.toF(B), 17, -40), A1 = IP.cabs(FB), A2 = IP.cabs(IP.fft2(sh)); let dm = 0; A1.f.forEach((v, i) => { dm = Math.max(dm, Math.abs(v - A2.f[i])); }); T('translation: |F| unchanged by a circular shift', dm, 0, 1e-6);
  /* transfer functions at D = D0 */
  T('ideal lowpass at D = D0 is 1', IP.HLP.ideal(30, 30), 1, 0); T('Butterworth n = 2 at D = D0 is 0.5', IP.HLP.butter(30, 30, 2), 0.5, 1e-12); T('Gaussian at D = D0 is e^(−1/2)', IP.HLP.gauss(30, 30), Math.exp(-0.5), 1e-12);
  T('ideal highpass at the centre is 0', IP.Hfilter(8, 8, 'ideal', 2, 2, true).f[4 * 8 + 4], 0, 0); T('D(u, v) at a corner of a 640 × 440 grid', IP.Dgrid(440, 640).f[0], Math.hypot(220, 320), 1e-9);
  T('homomorphic H at the centre = γL, far away → γH', [IP.Hhomo(64, 64, 0.25, 2, 1, 15).f[32 * 64 + 32], IP.Hhomo(64, 64, 0.25, 2, 1, 15).f[0]].map(v => v.toFixed(3)).join(','), '0.250,2.000');
  /* H = 1 gives the picture back, padded with zeros or mirrored */
  [true, 'symmetric', false].forEach(pd => { const S = IP.spectrum(B, pd), g = IP.applyH(S, IP.fimg(S.Q, S.P, new Float64Array(S.P * S.Q).fill(1))); let e = 0; g.f.forEach((v, i) => { e = Math.max(e, Math.abs(v - B.d[i])); }); T(`H = 1 returns the picture (pad ${pd})`, e, 0, 1e-8); });
  T('padded size of the 320 × 220 board: P × Q', (() => { const S = IP.spectrum(B); return S.P + ' x ' + S.Q; })(), '440 x 640');
  /* the convolution theorem: an unpadded product equals filter2D with a wrapped border, even for a kernel that is not symmetric */
  const K = [[1, 2, 3], [4, 5, 6], [7, 8, 9]].map(r => r.map(v => v / 45)), S0 = IP.spectrum(B, false), HK = IP.kernelH(K, S0.P, S0.Q), G = IP.cimg(S0.Q, S0.P);
  for (let i = 0; i < G.re.length; i++) { G.re[i] = S0.F.re[i] * HK.re[i] - S0.F.im[i] * HK.im[i]; G.im[i] = S0.F.re[i] * HK.im[i] + S0.F.im[i] * HK.re[i]; }
  const gc = IP.ifft2(IP.ifftshift(G)), sp = IP.filterF(B, K, 'wrap'); let ec = 0; sp.forEach((v, i) => { ec = Math.max(ec, Math.abs(gc.re[i] - v)); }); T('convolution theorem: H·F (no padding) = filter2D on a wrapped border (copyMakeBorder BORDER_WRAP)', ec, 0, 1e-8);
  /* a 1 × 3 box: H(u) = (1 + 2cos(2πu/N))/3, so 0 at a period of 3 pixels and −1/3 at a period of 2 */
  const bx = IP.fft([1 / 3, 1 / 3, 0, 0, 0, 1 / 3]); T('1 × 3 box: H at u = N/3 (period 3 pixels) is 0', bx.re[2], 0, 1e-12); T('1 × 3 box: H at u = N/2 (period 2 pixels) is −1/3', bx.re[3], -1 / 3, 1e-12);
  T('specView: the largest value shows as 255', Math.max(...IP.specView(IP.fftshift(FB)).d), 255, 0);
  T('phaseView: −π → 0, 0 → 128, π → 255', Array.from(IP.phaseView(IP.fimg(3, 1, Float64Array.from([-Math.PI, 0, Math.PI]))).d).join(','), '0,128,255');
  T('roundU8 rounds half to even and clips', Array.from(IP.roundU8(IP.fimg(4, 1, Float64Array.from([-3, 2.5, 3.5, 300]))).d).join(','), '0,2,4,255');
});
/* chapter 9: restoration */
ALL.push(T => {
  const m45 = IP.psf.motion(5, 45), m0 = IP.psf.motion(5, 0), m90 = IP.psf.motion(5, 90);
  T('motion PSF L 5 at 0°: one row of 0.2', m0[2].join(',') + '|' + m0.flat().filter(v => v).length, '0.2,0.2,0.2,0.2,0.2|5');
  T('motion PSF L 5 at 90°: one column', m90.map(r => r[2]).join(','), '0.2,0.2,0.2,0.2,0.2');
  T('motion PSF L 5 at 45°: 0.4, 0.2, 0.4 on the diagonal (two samples share a pixel)', [m45[1][3], m45[2][2], m45[3][1]].map(v => v.toFixed(2)).join(','), '0.40,0.20,0.40');
  T('motion PSF of an even length grows to the next odd one', IP.psf.motion(4, 0).length, 5, 0);
  T('disk PSF R 2: 13 pixels of 1/13', IP.psf.disk(2).flat().filter(v => v).length + ' ' + IP.psf.disk(2)[2][2].toFixed(4), '13 0.0769');
  const B = IP.synth.board(), K9 = IP.psf.motion(9, 0), g = IP.blurC(B, K9), sp = IP.filterF(B, K9, 'wrap'); let e = 0; sp.forEach((v, i) => { e = Math.max(e, Math.abs(v - g.f[i])); });
  T('blurC = filter2D on a wrapped border', e, 0, 1e-8);
  const H9 = IP.otf(K9, B.h, B.w); T('OTF at the centre = the sum of the PSF', H9.re[(B.h >> 1) * B.w + (B.w >> 1)], 1, 1e-12);
  let mn = 1, mi = 0; for (let i = 0; i < H9.re.length; i++) { const a = Math.hypot(H9.re[i], H9.im[i]); if (a < mn) mn = a; mi = Math.max(mi, Math.abs(H9.im[i])); }
  T('motion L 9 on 320 columns: smallest |H| ≈ 0.0017 (no exact zero)', mn, 0.0017, 5e-5); T('… a symmetric PSF has a real OTF', mi, 0, 1e-12);
  T('a 1 × 5 motion blur on 320 columns: H = 0 at 64 columns from the centre', Math.abs(IP.otf(IP.psf.motion(5, 0), 4, 320).re[2 * 320 + 160 + 64]), 0, 1e-12);
  const K2 = [[0.1, 0.8, 0.1]], gb = IP.blurC(B, K2), fh = IP.cfilter(IP.specC(gb), IP.Winv(IP.otf(K2, B.h, B.w))); let e2 = 0; fh.f.forEach((v, i) => { e2 = Math.max(e2, Math.abs(v - B.d[i])); });
  T('inverse filter without noise gives the picture back', e2, 0, 1e-8);
  const W0 = IP.Wwiener(H9, 0), Wi = IP.Winv(H9); let e3 = 0; W0.re.forEach((v, i) => { e3 = Math.max(e3, Math.abs(v - Wi.re[i]), Math.abs(W0.im[i] - Wi.im[i])); }); T('Wiener with K = 0 is the inverse filter', e3, 0, 1e-9);
  const h1 = IP.cimg(3, 1, Float64Array.from([0.01, 0.1, 1]), new Float64Array(3)), W = IP.Wwiener(h1, 0.01);
  T('Wiener gain |H|/(|H|² + K) with K 0.01 at |H| 0.01, 0.1, 1', Array.from(W.re).map(v => v.toFixed(3)).join(','), '0.990,5.000,0.990');
  T('Wiener gain is largest at |H| = √K: 1/(2√K)', IP.Wwiener(IP.cimg(1, 1, Float64Array.from([0.1]), new Float64Array(1)), 0.01).re[0], 5, 1e-12);
  T('CLS with γ = 0 is the inverse filter', Math.abs(IP.Wcls(h1, 0).re[1] - 10), 0, 1e-12);
  T('Laplacian OTF is 0 at the centre and 8 at the corner frequency', (() => { const L = IP.cabs2(IP.otf(IP.LAPP, 4, 4)); return L[2 * 4 + 2].toFixed(3) + ' ' + Math.sqrt(L[0]).toFixed(3); })(), '0.000 8.000');
  const s1 = IP.sineF(320, 220, 20, 0, 40), A1 = IP.cabs(IP.specC(s1)); T('a sine A 20 at (0, 40): spike A·MN/2 at (110, 200)', A1.f[110 * 320 + 200], 704000, 1e-6); T('… and its mirror at (110, 120)', A1.f[110 * 320 + 120], 704000, 1e-6);
  const Hn = IP.Hnotch(220, 320, [[0, 40]], 6, 'butter', 4); T('notch reject: 0 at both notches, about 1 far away', [Hn.f[110 * 320 + 200], Hn.f[110 * 320 + 120], Hn.f[0]].map(v => v.toFixed(3)).join(','), '0.000,0.000,1.000');
  T('notch pass = 1 − notch reject', IP.Hnotch(220, 320, [[0, 40]], 6, 'butter', 4, true).f[110 * 320 + 200], 1, 1e-12);
  T('ideal notch: 0 inside D0, 1 outside', [IP.Hnotch(64, 64, [[5, 0]], 2, 'ideal').f[37 * 64 + 33], IP.Hnotch(64, 64, [[5, 0]], 2, 'ideal').f[37 * 64 + 36]].join(','), '0,1');
  const w = [10, 20, 30, 40, 50, 60, 70, 80, 90], R = IP.REST;
  T('window 10…90: arithmetic, geometric, harmonic means', [R.arith(w), R.geo(w), R.harm(w)].map(v => v.toFixed(2)).join(','), '50.00,41.47,31.81');
  T('… contraharmonic Q 1 = Σg²/Σg', R.contra(w, { Q: 1 }), 28500 / 450, 1e-12); T('… contraharmonic Q 0 = arithmetic mean, Q −1 = harmonic', [R.contra(w, { Q: 0 }), R.contra(w, { Q: -1 })].map(v => v.toFixed(2)).join(','), '50.00,31.81');
  T('… median, max, min, midpoint, alpha-trimmed d 2', [R.median(w), R.max(w), R.min(w), R.mid(w), R.alpha(w, { d: 2 })].join(','), '50,90,10,50,50');
  const salt = [100, 100, 100, 100, 255, 100, 100, 100, 100], pep = [100, 100, 100, 100, 0, 100, 100, 100, 100];
  T('one salt pixel: arithmetic, harmonic, contraharmonic Q −1.5', [R.arith(salt), R.harm(salt), R.contra(salt, { Q: -1.5 })].map(v => v.toFixed(2)).join(','), '117.22,107.24,104.62');
  T('one pepper pixel: geometric and harmonic give 0, contraharmonic Q 1.5 gives 100', [R.geo(pep), R.harm(pep), R.contra(pep, { Q: 1.5 })].join(','), '0,0,100');
  T('… contraharmonic Q −1.5 on pepper is 0/0: 0 (nan_to_num)', R.contra(pep, { Q: -1.5 }), 0, 0);
  T('alpha-trimmed d 2 on 0, 92 … 108, 255', R.alpha([100, 0, 98, 255, 102, 95, 104, 92, 108], { d: 2 }), 699 / 7, 1e-12);
  const one = IP.fromRows([[100, 100, 100], [100, 120, 100], [100, 100, 100]]);
  T('adaptive local filter with σ²η 0 leaves the picture alone', IP.adaptLocal(one, 3, 0).f[4], 120, 1e-12);
  T('… with σ²η larger than the local variance it gives the local mean', IP.adaptLocal(one, 3, 1000).f[4], (800 + 120) / 9, 1e-9);
  const sn = IP.noise.sp(B, 0.25), am = IP.adaptMedian(sn, 7), p3 = IP.psnr(B, IP.medianBlur(sn, 3)), pa = IP.psnr(B, am.out);
  T('salt & pepper 0.25: adaptive median (S_max 7) beats a 3 × 3 median by more than 4 dB', pa - p3 > 4 ? 'yes' : 'no', 'yes');
  T('… some pixels needed a window bigger than 3 × 3', am.size.some(v => v > 3) ? 'yes' : 'no', 'yes');
  const fl = IP.img(40, 30); fl.d.fill(100); const mk = IP.img(40, 30); for (let y = 10; y < 20; y++) for (let x = 15; x < 22; x++) mk.d[y * 40 + x] = 255;
  const rn = IP.inpaint(fl, mk, 3, 'ns'), rt = IP.inpaint(fl, mk, 3, 'telea');
  T('inpaint fills every masked pixel once', rt.order.length + ' ' + new Set(rt.order).size, '70 70');
  T('inpaint NS on a flat picture gives the same gray', rn.order.every(i => rn.out.d[i] === 100) ? 'yes' : 'no', 'yes');
  T('inpaint Telea on a flat picture stays within 2 gray levels', rt.order.every(i => Math.abs(rt.out.d[i] - 100) <= 2) ? 'yes' : 'no', 'yes');
  T('inpaint leaves the pixels outside the mask alone', rt.out.d.every((v, i) => mk.d[i] || v === 100) ? 'yes' : 'no', 'yes');
  T('inpaint: the first pixels filled are next to the edge of the mask', rt.T[rt.order[0]] <= 1 ? 'yes' : 'no', 'yes');
  T('inpaint with an empty mask returns the picture', IP.inpaint(fl, IP.img(40, 30), 3).out.d.every(v => v === 100) ? 'yes' : 'no', 'yes');
});
/* chapter 10: morphology */
ALL.push(T => {
  const S = K => K.map(r => r.join('')).join(' ');
  T('getStructuringElement ELLIPSE 5 × 5 (OpenCV)', S(IP.getSE('ellipse', 5)), '00100 11111 11111 11111 00100');
  T('getStructuringElement ELLIPSE 7 × 7', S(IP.getSE('ellipse', 7)), '0001000 0111110 1111111 1111111 1111111 0111110 0001000');
  T('getStructuringElement ELLIPSE 9 × 5 (width 9, height 5)', S(IP.getSE('ellipse', 9, 5)), '000010000 011111110 111111111 011111110 000010000');
  T('getStructuringElement CROSS 5 × 5', S(IP.getSE('cross', 5)), '00100 00100 11111 00100 00100');
  T('getStructuringElement RECT 3 × 2', S(IP.getSE('rect', 3, 2)), '111 111');
  const B = IP.synth.board();
  [3, 5, 9].forEach(k => T(`erode/dilate with RECT ${k} × ${k} = the square of earlier chapters`, IP.same(IP.erode(B, k), IP.morph(B, 'erode', IP.getSE('rect', k))) && IP.same(IP.dilate(B, k), IP.morph(B, 'dilate', IP.getSE('rect', k))) ? 'yes' : 'no', 'yes'));
  const brute = (im, K, mn, ax, ay) => { const o = IP.img(im.w, im.h); for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { let m = mn ? 255 : 0;
    K.forEach((r, j) => r.forEach((v, i) => { if (!v) return; const yy = y + j - ay, xx = x + i - ax; if (yy < 0 || xx < 0 || yy >= im.h || xx >= im.w) return; const q = im.d[yy * im.w + xx]; m = mn ? Math.min(m, q) : Math.max(m, q); })); o.d[y * im.w + x] = m; } return o; };
  const sm = { w: 60, h: 40, d: B.d.filter((_, i) => (i % B.w) < 60 && i < 40 * B.w) };
  T('erode with ELLIPSE 7 = the min over the kernel, pixel by pixel', IP.same(IP.morph(sm, 'erode', IP.getSE('ellipse', 7)), brute(sm, IP.getSE('ellipse', 7), true, 3, 3)) ? 'yes' : 'no', 'yes');
  const KA = [[1, 0, 0], [1, 1, 0], [0, 0, 1]];
  T('dilate with a lopsided kernel and anchor (2, 0): no reflection, as OpenCV', IP.same(IP.morph(sm, 'dilate', KA, { anchor: [2, 0] }), brute(sm, KA, false, 2, 0)) ? 'yes' : 'no', 'yes');
  const one = IP.img(10, 6); one.d.fill(255);
  T('erode of an all-white 10 × 6 picture: default border keeps 60, BORDER_CONSTANT 0 leaves 32', IP.nz(IP.morph(one, 'erode', IP.getSE('rect', 3))) + ' ' + IP.nz(IP.morph(one, 'erode', IP.getSE('rect', 3), { border: 'constant', value: 0 })), '60 32');
  T('iterations = 2 with 3 × 3 = one erosion with 5 × 5', IP.same(IP.morph(B, 'erode', IP.getSE('rect', 3), { iterations: 2 }), IP.erode(B, 5)) ? 'yes' : 'no', 'yes');
  const bw = IP.threshold(IP.synth.parts().img, 120), K3 = IP.getSE('rect', 3);
  T('duality: erode(A)ᶜ = dilate(Aᶜ) (symmetric kernel, inside the picture)', IP.same(IP.not(IP.morph(bw, 'erode', K3)), IP.morph(IP.not(bw), 'dilate', K3)) ? 'yes' : 'no', 'yes');
  T('opening is idempotent: open(open(A)) = open(A)', IP.same(IP.morphEx(IP.morphEx(bw, 'open', IP.getSE('ellipse', 5)), 'open', IP.getSE('ellipse', 5)), IP.morphEx(bw, 'open', IP.getSE('ellipse', 5))) ? 'yes' : 'no', 'yes');
  T('opening ⊆ A ⊆ closing', (() => { const o = IP.morphEx(bw, 'open', K3), c = IP.morphEx(bw, 'close', K3); for (let i = 0; i < bw.d.length; i++) if (o.d[i] > bw.d[i] || bw.d[i] > c.d[i]) return 'no'; return 'yes'; })(), 'yes');
  T('gradient = dilate − erode; tophat = A − open; blackhat = close − A', [IP.same(IP.morphEx(B, 'gradient', K3), IP.sub(IP.dilate(B, 3), IP.erode(B, 3))), IP.same(IP.morphEx(B, 'tophat', K3), IP.sub(B, IP.open(B, 3))), IP.same(IP.morphEx(B, 'blackhat', K3), IP.sub(IP.close(B, 3), B))].join(','), 'true,true,true');
  const iso = IP.fromRows([[0, 0, 0, 0, 0], [0, 255, 0, 0, 0], [0, 0, 0, 255, 255], [0, 0, 0, 255, 255], [0, 0, 0, 0, 0]]);
  T('hit-or-miss with 1 in the middle and −1 around finds the isolated pixel only', Array.from(IP.morphEx(iso, 'hitmiss', [[-1, -1, -1], [-1, 1, -1], [-1, -1, -1]]).d).map(v => v ? 1 : 0).join(''), '0000001000000000000000000');
  T('boundary A − (A ⊖ B) of a 5 × 5 square is its 16-pixel rim', IP.nz(IP.boundary((() => { const s = IP.img(9, 9); for (let y = 2; y < 7; y++) for (let x = 2; x < 7; x++) s.d[y * 9 + x] = 255; return s; })())), 16, 0);
  const ring = IP.img(9, 9); for (let y = 1; y < 8; y++) for (let x = 1; x < 8; x++) if (y === 1 || y === 7 || x === 1 || x === 7) ring.d[y * 9 + x] = 255;
  T('hole filling of a 7 × 7 ring: 24 + 25 = 49 pixels (flood fill and reconstruction agree)', IP.nz(IP.fillHoles(ring)) + ' ' + IP.nz(IP.fillHolesRec(ring)), '49 49');
  T('flood fill from (0, 0) reaches the 32 background pixels outside the ring', IP.floodFill(ring, [0, 0], 128).area, 32, 0);
  const parts = IP.threshold(IP.synth.parts().img, 120); T('parts picture: fillHoles = fillHolesRec', IP.same(IP.fillHoles(parts), IP.fillHolesRec(parts)) ? 'yes' : 'no', 'yes');
  const edge = IP.img(12, 8); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) edge.d[y * 12 + x] = 255; for (let y = 4; y < 6; y++) for (let x = 6; x < 9; x++) edge.d[y * 12 + x] = 255;
  T('clearBorder removes the object touching the frame, keeps the inner one', IP.nz(IP.clearBorder(edge)), 6, 0);
  const bar = IP.img(9, 7); for (let y = 2; y < 5; y++) for (let x = 1; x < 8; x++) bar.d[y * 9 + x] = 255;
  const rec = IP.reconstruct((() => { const m = IP.img(9, 7); m.d[3 * 9 + 1] = 255; return m; })(), bar, 8);
  T('reconstruction from one pixel of a 7 × 3 bar gives the whole bar in 6 steps (8-connected)', IP.nz(rec.out) + ' ' + rec.steps, '21 6');
  T('geodesic dilation never leaves the mask', IP.nz(IP.geodesic((() => { const m = IP.img(9, 7); m.d[3 * 9 + 1] = 255; return m; })(), bar, 2)), 9, 0);
  const sq = IP.img(11, 11); for (let y = 2; y < 9; y++) for (let x = 2; x < 9; x++) sq.d[y * 11 + x] = 255; const sk = IP.skeleton(sq);
  T('skeleton of a 7 × 7 square with the 3 × 3 cross: K = 3, the centre pixel belongs', sk.K + ' ' + (sk.skel.d[5 * 11 + 5] ? 1 : 0), '3 1');
  T('the skeleton is inside the shape', (() => { for (let i = 0; i < sq.d.length; i++) if (sk.skel.d[i] && !sq.d[i]) return 'no'; return 'yes'; })(), 'yes');
});
/* chapter 11: segmentation */
ALL.push(T => {
  T('cv::RNG((uint64)-1).next() — the first value HoughLinesP draws', IP.cvRNG().next(), 130063605, 0);
  const E = IP.img(200, 120); for (let x = 10; x < 190; x++) E.d[Math.round(0.5 * x + 20) * 200 + x] = 255; for (let y = 10; y < 110; y++) E.d[y * 200 + 150] = 255;
  const HL = IP.houghLines(E, 1, Math.PI / 180, 50);
  T('HoughLines: 180 angles and 2(w + h) + 1 = 641 rho cells', HL.numangle + ' ' + HL.numrho, '180 641');
  T('HoughLines: the strongest line is y = x/2 + 20 (θ 117°, ρ 17)', [HL.lines[0].rho, Math.round(HL.lines[0].theta * 180 / Math.PI)].join(' '), '17 117');
  T('HoughLines: the vertical line x = 150 at θ 0 with 100 votes', [HL.lines[1].rho, HL.lines[1].theta, HL.lines[1].votes].join(' '), '150 0 100');
  T('HoughLines: sorted by votes', HL.lines.every((l, i) => !i || HL.lines[i - 1].votes >= l.votes) ? 'yes' : 'no', 'yes');
  const one = IP.img(50, 50); one.d[20 * 50 + 30] = 255; const H1 = IP.houghLines(one, 1, Math.PI / 180, 0);
  T('one point votes once per angle (a sinusoid in the accumulator)', H1.acc.reduce((a, b) => a + b, 0), 180, 0);
  const LP = IP.houghLinesP(E, 1, Math.PI / 180, 30, 40, 5);
  T('HoughLinesP finds the vertical segment from (150, 109) to (150, 10)', LP.some(s => s.join(',') === '150,109,150,10') ? 'yes' : 'no', 'yes');
  T('HoughLinesP: every segment is at least 40 pixels long along x or y', LP.every(s => Math.abs(s[2] - s[0]) >= 40 || Math.abs(s[3] - s[1]) >= 40) ? 'yes' : 'no', 'yes');
  const C = IP.img(200, 150); C.d.fill(40); for (let y = 0; y < 150; y++) for (let x = 0; x < 200; x++) { if (Math.hypot(x - 60, y - 70) <= 25) C.d[y * 200 + x] = 200; if (Math.hypot(x - 140, y - 80) <= 18) C.d[y * 200 + x] = 220; }
  const HC = IP.houghCircles(IP.GaussianBlur(C, 5), 1, 30, 100, 20, 10, 40);
  T('HoughCircles finds both discs, centres within 2 px and radii within 2 px', HC.circles.length === 2 && HC.circles.every(c => [[60, 70, 25], [140, 80, 18]].some(t => Math.hypot(c[0] - t[0], c[1] - t[1]) <= 2 && Math.abs(c[2] - t[2]) <= 2)) ? 'yes' : 'no', 'yes');
  const bw = IP.img(9, 7); for (let y = 1; y < 6; y++) for (let x = 1; x < 8; x++) bw.d[y * 9 + x] = 255;
  const row = (t, m) => Array.from(IP.distanceTransform(bw, t, m).f.slice(27, 36)).map(v => +v.toFixed(3)).join(' ');
  T('distanceTransform L2 5×5 on a 7 × 5 block (middle row)', row('L2', 5), '0 1 2 3 3 3 2 1 0');
  T('distanceTransform L2 3×3: a = 0.955', row('L2', 3), '0 0.955 1.91 2.865 2.865 2.865 1.91 0.955 0');
  const dg = IP.img(5, 5); dg.d.fill(255); dg.d[0] = 0;
  T('L2 5×5 chamfer: diagonal step 1.4, knight step 2.1969, (2, 2) = 2.8', [1 * 5 + 1, 1 * 5 + 2, 2 * 5 + 2].map(i => IP.distanceTransform(dg, 'L2', 5).f[i].toFixed(4)).join(' '), '1.4000 2.1969 2.8000');
  T('precise L2: (2, 2) from (0, 0) is √8', IP.distanceTransform(dg, 'L2', 0).f[12], Math.sqrt(8), 1e-6);
  T('L1 and C distances at (2, 2): 4 and 2', IP.distanceTransform(dg, 'L1', 3).f[12] + ' ' + IP.distanceTransform(dg, 'C', 3).f[12], '4 2');
  const P = IP.img(120, 80); for (let y = 0; y < 80; y++) for (let x = 0; x < 120; x++) if (Math.hypot(x - 40, y - 40) <= 22 || Math.hypot(x - 78, y - 40) <= 22) P.d[y * 120 + x] = 255;
  const DT = IP.distanceTransform(P, 'L2', 5); let mx = 0; DT.f.forEach(v => { mx = Math.max(mx, v); }); const fg = IP.img(120, 80); DT.f.forEach((v, i) => { if (v > 0.7 * mx) fg.d[i] = 255; });
  const cc = IP.ccLabels(fg); T('two touching discs: the distance peaks give 2 markers', cc.n - 1, 2, 0);
  const bg = IP.morph(P, 'dilate', IP.getSE('rect', 3), { iterations: 3 }), mk = new Int32Array(120 * 80); for (let i = 0; i < mk.length; i++) mk[i] = cc.labels[i] ? cc.labels[i] + 1 : (bg.d[i] ? 0 : 1);
  const WS = IP.watershed(P, mk).markers;
  T('watershed: the picture border becomes −1', [WS[0], WS[119], WS[79 * 120], WS[40 * 120 + 119]].join(','), '-1,-1,-1,-1');
  T('watershed: the two discs get equal halves (1360 each) split by a −1 line', [2, 3].map(l => WS.filter(v => v === l).length).join(' ') + ' ' + (WS[40 * 120 + 59] === -1 ? 'line' : 'no line'), '1360 1360 line');
  T('watershed: a pixel between two different labels becomes −1', (() => { const g = IP.img(5, 3); g.d.fill(10); const m = new Int32Array(15); m[6] = 1; m[8] = 2; return IP.watershed(g, m).markers[7]; })(), -1, 0);
  const G = IP.img(10, 1, Uint8ClampedArray.from([100, 104, 108, 112, 116, 120, 160, 162, 164, 100]));
  T('floodFill floating range ±5 climbs 100…120 (6 pixels), stops at the jump to 160', IP.floodRange(G, [0, 0], 5, 5).area, 6, 0);
  T('floodFill FIXED_RANGE ±10 from 100: 100, 104, 108 (3 pixels)', IP.floodRange(G, [0, 0], 10, 10, true).area, 3, 0);
  const X = new Float64Array([1, 1, 1.2, 0.8, 0.9, 1.1, 5, 5, 5.2, 4.8, 4.9, 5.1]), KM = IP.kmeans(X, 2, 2, { attempts: 3 });
  T('k-means: two clusters around (1.03, 0.97) and (5.03, 4.97)', KM.centers.map(c => c.map(v => v.toFixed(2)).join(',')).sort().join(' '), '1.03,0.97 5.03,4.97');
  T('k-means: compactness = Σ squared distances to the centres', KM.compactness, 0.18667, 1e-4);
  T('Lab of white is (100, 0, 0)', IP.lab1(255, 255, 255).map(v => Math.round(v)).join(','), '100,0,0');
  const SL = IP.slic(IP.synth.sorting().img, 20, 10, 10);
  T('SLIC on the 360 × 220 colour picture with S 20: about 360·220/400 = 198 superpixels', SL.n >= 150 && SL.n <= 230 ? 'yes' : 'no', 'yes');
});
})(typeof window !== 'undefined' ? window : globalThis);
