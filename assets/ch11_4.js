/* ch11_4.js — the numbers and pictures of page 11.4 (k-means and superpixels, Gonzalez 4e section 10.5). Loads in deno too: no DOM at load time.
   Problem 1: k-means by hand on 8 gray values (K = 2, start centres 12 and 40): assign, update, repeat until nothing changes; a bad start for K = 3.
   Problem 2: colour k-means on the sorting picture (IP.synth.sorting: six part colours on a gray tray, the right third in shade at 45 % light):
   the pixels as (R, G, B) points, or as their chromaticity 255·(R, G, B)/(R + G + B + 1), which shade does not change; compactness against K.
   Problem 3: SLIC superpixels (IP.slic) with grid step S and compactness m: counts, boundaries, mean colour per superpixel, k-means on superpixels.
   cv.kmeans starts from its own random centres: its labels may be numbered differently and its numbers may differ a little from the site's. */
(function (global) {
'use strict';
const CH = global.CH11 = global.CH11 || {};
const IP = global.IP;
const K = CH.km = {};
const now = () => (global.performance ? global.performance.now() : Date.now());

/* ---------- numpy-style printing ---------- */
/* an integer array as numpy prints it: right-aligned to the widest element, one space between: [60942  3922  3586] */
K.npInt = a => { const s = a.map(v => String(Math.round(v))), w = Math.max(...s.map(x => x.length)); return '[' + s.map(x => x.padStart(w)).join(' ') + ']'; };
/* a float array after np.round(x, d), as numpy prints it: [ 18.33 149.  ] (integer parts right-aligned, fractions padded with spaces) */
K.npFloat = (a, d = 2) => { const p = a.map(v => { const r = +(+v).toFixed(d), s = String(r), k = s.indexOf('.'); return k < 0 ? [s, ''] : [s.slice(0, k), s.slice(k + 1)]; });
  const wi = Math.max(...p.map(x => x[0].length)), wf = Math.max(...p.map(x => x[1].length)); return '[' + p.map(([i, f]) => i.padStart(wi) + '.' + f.padEnd(wf)).join(' ') + ']'; };
/* one pixel as numpy prints a uint8 row: [ 36  32 189] */
K.npPix = a => K.npInt(a);
K.nf = v => Number(v).toLocaleString('en-US');

/* ================= problem 1: k-means by hand on gray values ================= */
K.V1 = [12, 18, 25, 40, 150, 160, 190, 205];
K.START1 = [12, 40];                    /* the problem's start centres (K = 2) */
K.SIM1 = { k: 3, c: [12, 100, 205] };   /* the simulation's start state */
K.BAD1 = [12, 18, 25];                  /* a bad start for K = 3: a worse local minimum */
K.DEF1 = { 2: [100, 205], 3: [12, 100, 205], 4: [12, 60, 150, 205] };   /* start centres when K is changed */
/* assign: the nearest centre (a tie goes to the lower centre number, like np.argmin) */
K.assign = (v, c) => v.map(x => { let b = 0; for (let k = 1; k < c.length; k++) if (Math.abs(x - c[k]) < Math.abs(x - c[b])) b = k; return b; });
/* update: each centre moves to the mean of its values; a centre with no values stays where it is */
K.update = (v, lab, c) => c.map((ck, k) => { let s = 0, n = 0; v.forEach((x, i) => { if (lab[i] === k) { s += x; n++; } }); return n ? s / n : ck; });
/* the sum of squared distances to the own centre (cv.kmeans calls it compactness) */
K.J = (v, lab, c) => v.reduce((a, x, i) => a + (x - c[lab[i]]) ** 2, 0);
/* the cut points: half way between neighbouring centres (sorted) */
K.cuts = c => { const s = c.slice().sort((a, b) => a - b), o = []; for (let i = 1; i < s.length; i++) o.push((s[i - 1] + s[i]) / 2); return o; };
/* rounds until a round changes nothing (no value changes cluster, or no centre moves: np.array_equal(new, c) in the Python loop): each { r, c (centres used to assign), lab, cn (centres after the update), moved (points that changed cluster), J, same } */
K.run1 = (v, c0, max = 30) => { const R = []; let c = c0.slice(), prev = null;
  for (let r = 1; r <= max; r++) { const lab = K.assign(v, c), cn = K.update(v, lab, c), moved = prev ? lab.reduce((a, l, i) => a + (l !== prev[i] ? 1 : 0), 0) : null, same = (!!prev && moved === 0) || cn.every((x, k) => x === c[k]);
    R.push({ r, c: c.slice(), lab, cn, moved, J: K.J(v, lab, cn), same }); if (same) break; prev = lab; c = cn; }
  return R; };
K.members = (v, lab, k) => v.filter((x, i) => lab[i] === k);
K.ASK1 = (() => { const R = K.run1(K.V1, K.START1), L = R[R.length - 1]; return { c1: L.cn[0], c2: L.cn[1], rounds: R.length, J: L.J }; })();
K.R1 = K.run1(K.V1, K.START1);
/* K = 3: the good start and the bad one end in different local minima */
K.GOOD3 = (() => { const R = K.run1(K.V1, K.SIM1.c); return R[R.length - 1]; })();
K.BADR3 = (() => { const R = K.run1(K.V1, K.BAD1); return R[R.length - 1]; })();

/* ================= problem 2: colour k-means on the sorting picture ================= */
K.OPT = { attempts: 3, seed: 1, maxIter: 100, eps: 0.2 };   /* = criteria (EPS + MAX_ITER, 100, 0.2), attempts 3, KMEANS_PP_CENTERS */
let PIC = null; K.pic = () => PIC || (PIC = IP.synth.sorting());
K.GROUPS = [-1, 0, 1, 2, 3, 4, 5];   /* truth: −1 tray, 0…5 the colours of IP.synth.SORT */
/* features of every pixel, rows of three: 'rgb' = (R, G, B); 'chr' = 255·(R, G, B)/(R + G + B + 1) (the brightness divided out) */
K.featOf = (im, kind, step = 1) => { const n = im.w * im.h, m = Math.ceil(n / step), X = new Float64Array(m * 3), d = im.d; let j = 0;
  for (let i = 0; i < n; i += step, j++) { const r = d[3 * i], g = d[3 * i + 1], b = d[3 * i + 2];
    if (kind === 'chr') { const s = r + g + b + 1; X[3 * j] = 255 * r / s; X[3 * j + 1] = 255 * g / s; X[3 * j + 2] = 255 * b / s; } else { X[3 * j] = r; X[3 * j + 1] = g; X[3 * j + 2] = b; } }
  return X; };
K.chr1 = rgb => { const s = rgb[0] + rgb[1] + rgb[2] + 1; return rgb.map(v => 255 * v / s); };
const FEAT = {}; K.feat = kind => FEAT[kind] || (FEAT[kind] = K.featOf(K.pic().img, kind));
/* k-means on a picture's pixels: labels, centres, compactness, counts, the mean (R, G, B) of each cluster's pixels (rounded), order by count */
K.kmOf = (im, kind, k, opt = K.OPT, X = null) => { const t0 = now(), r = IP.kmeans(X || K.featOf(im, kind), 3, k, opt), n = im.w * im.h, cnt = new Array(k).fill(0), sum = Array.from({ length: k }, () => [0, 0, 0]);
  for (let i = 0; i < n; i++) { const l = r.labels[i]; cnt[l]++; for (let c = 0; c < 3; c++) sum[l][c] += im.d[3 * i + c]; }
  const means = sum.map((s, l) => cnt[l] ? s.map(v => Math.round(v / cnt[l])) : [0, 0, 0]), order = cnt.map((c, l) => l).sort((a, b) => cnt[b] - cnt[a] || a - b);
  return { kind, k, labels: r.labels, centers: r.centers, compactness: r.compactness, counts: cnt, means, order, ms: now() - t0 }; };
/* how each cluster matches the truth: for every cluster its main group and share; for every group whether one cluster holds ≥ 95 % of it and is ≥ 95 % that group */
K.match = (res, truth) => { const k = res.k, tab = Array.from({ length: k }, () => new Map()), tot = new Map();
  for (let i = 0; i < truth.length; i++) { const t = truth[i], l = res.labels[i]; tab[l].set(t, (tab[l].get(t) || 0) + 1); tot.set(t, (tot.get(t) || 0) + 1); }
  const main = tab.map((m, l) => { let bt = null, bn = -1; m.forEach((v, t) => { if (v > bn) { bn = v; bt = t; } }); return { group: bt, share: res.counts[l] ? bn / res.counts[l] : 0, n: bn }; });
  const whole = K.GROUPS.filter(g => main.some((m, l) => m.group === g && m.share >= 0.95 && m.n >= 0.95 * (tot.get(g) || 1)));
  const trayClusters = main.filter(m => m.group === -1).length;
  return { main, whole, trayClusters, totals: tot }; };
const RUN = {};
K.km = (kind, k) => { const key = kind + k; if (RUN[key]) return RUN[key]; const P = K.pic(), r = K.kmOf(P.img, kind, k, K.OPT, K.feat(kind)); r.fit = K.match(r, P.truth); return (RUN[key] = r); };
K.has = (kind, k) => !!RUN[kind + k];
K.KS = [2, 3, 4, 5, 6, 7, 8, 9];
/* the picture rebuilt from the clusters: every pixel gets its cluster's mean colour */
K.segPic = (im, res) => { const o = IP.rgb(im.w, im.h); for (let i = 0, n = im.w * im.h; i < n; i++) { const m = res.means[res.labels[i]]; o.d[3 * i] = m[0]; o.d[3 * i + 1] = m[1]; o.d[3 * i + 2] = m[2]; } return o; };
/* … or from the centres themselves (RGB features only): np.uint8(np.clip(np.round(centers), 0, 255))[labels] */
K.centrePic = (im, res) => { const c8 = res.centers.map(c => c.map(v => Math.max(0, Math.min(255, Math.round(v))))), o = IP.rgb(im.w, im.h);
  for (let i = 0, n = im.w * im.h; i < n; i++) { const m = c8[res.labels[i]]; o.d[3 * i] = m[0]; o.d[3 * i + 1] = m[1]; o.d[3 * i + 2] = m[2]; } return o; };
/* the labels as gray levels (label · 255/(K − 1)), like plt.imshow(labels.reshape(h, w), cmap='gray') */
K.labelPic = (w, h, labels, k) => { const o = IP.img(w, h); for (let i = 0; i < w * h; i++) o.d[i] = Math.round(labels[i] * 255 / Math.max(1, k - 1)); return o; };
/* the drop of the compactness from K − 1 to K, in percent */
K.drop = (a, b) => 100 * (a - b) / a;
/* the asked numbers: the smallest K that finds the tray and the six colours each whole (chromaticity), and the drop from 6 to 7
   (computed when first asked: k-means on 79,200 pixels takes 50–300 ms per K) */
let A2 = null; K.ask2 = () => { if (A2) return A2; let k7 = null; for (const k of K.KS) { if (K.km('chr', k).fit.whole.length === 7) { k7 = k; break; } }
  return (A2 = { k: k7, drop67: K.drop(K.km('chr', 6).compactness, K.km('chr', 7).compactness), drop78: K.drop(K.km('chr', 7).compactness, K.km('chr', 8).compactness) }); };
/* the numbers the page prints in problem 2's steps, its answer and the intro figure, kept here so that the page does not run nine k-means at load
   (tests_ch11_4.js checks every one against the engine) */
K.EX2 = { rgb7: { comp: 36495555, sizes: [37646, 23304, 5012, 4414, 3922, 2683, 2219], whole: 1, tray: 2 },
  chr: { 2: 65990035, 3: 42037069, 4: 26130458, 5: 10585286, 6: 7988606, 7: 1820871, 8: 1582230, 9: 1403652 },
  chr6whole: 5, k: 7, drop56: 24.5, drop67: 77.2, drop78: 13.1,
  c7: { sizes: [60942, 3922, 3586, 3306, 3034, 2289, 2121], means: [[138, 138, 139], [19, 68, 31], [202, 180, 40], [157, 87, 20], [164, 27, 31], [120, 55, 157], [37, 83, 184]], groups: [-1, 3, 2, 1, 0, 5, 4] },
  orange: { lit: [217, 120, 28], dark: [98, 54, 12] }, yellowLit: [212, 189, 42], dLitDark: 137.0, dOrangeYellow: 70.6, ab7whole: 2 };
/* pixels shown as dots in the 3-D cube: the parts every 4th pixel in x and y, the tray every 9th (fewer than 2,700 dots: one G3.boxes call) */
K.sample3 = () => { const P = K.pic(), w = P.img.w, h = P.img.h, o = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, part = P.truth[i] >= 0; if (part ? (x % 4 === 1 && y % 4 === 1) : (x % 9 === 4 && y % 9 === 4)) o.push(i); }
  return o; };
/* lit and shaded pixels of one colour (for the shade example): the mean (R, G, B) of the parts of that colour left of x = 216 and right of x = 231 */
K.litDark = key => { const P = K.pic(), w = P.img.w, n = w * P.img.h, ix = IP.synth.SORT.findIndex(s => s.key === key), L = [0, 0, 0, 0], D = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) { if (P.truth[i] !== ix) continue; const x = i % w, A = x < 216 ? L : x > 231 ? D : null; if (!A) continue; for (let c = 0; c < 3; c++) A[c] += P.img.d[3 * i + c]; A[3]++; }
  const m = A => A[3] ? A.slice(0, 3).map(v => Math.round(v / A[3])) : null; return { lit: m(L), dark: m(D), nLit: L[3], nDark: D[3] }; };

/* ================= problem 3: SLIC superpixels ================= */
/* skimage.segmentation.find_boundaries (mode 'thick'): a pixel whose 4-neighbour has another label */
K.bounds = (lab, w, h) => { const b = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, l = lab[i];
    if ((x > 0 && lab[i - 1] !== l) || (x + 1 < w && lab[i + 1] !== l) || (y > 0 && lab[i - w] !== l) || (y + 1 < h && lab[i + w] !== l)) b[i] = 1; } return b; };
/* the mean colour of each superpixel, rounded: mean[sp == k] = np.round(img[sp == k].mean(axis=0)) */
K.meanCols = (im, lab, n) => { const s = Array.from({ length: n }, () => [0, 0, 0, 0]); for (let i = 0, N = im.w * im.h; i < N; i++) { const a = s[lab[i]]; a[0] += im.d[3 * i]; a[1] += im.d[3 * i + 1]; a[2] += im.d[3 * i + 2]; a[3]++; }
  return s.map(a => a[3] ? [Math.round(a[0] / a[3]), Math.round(a[1] / a[3]), Math.round(a[2] / a[3])] : [0, 0, 0]); };
K.paint = (im, lab, cols, edge, ec = [255, 255, 255]) => { const o = IP.rgb(im.w, im.h); for (let i = 0, N = im.w * im.h; i < N; i++) { const c = edge && edge[i] ? ec : cols ? cols[lab[i]] : [im.d[3 * i], im.d[3 * i + 1], im.d[3 * i + 2]]; o.d[3 * i] = c[0]; o.d[3 * i + 1] = c[1]; o.d[3 * i + 2] = c[2]; } return o; };
/* the outline of the parts (truth changes between 4-neighbours) and the share of it that lies within r pixels of a superpixel boundary */
let TE = null; K.truthEdge = () => { if (TE) return TE; const P = K.pic(), w = P.img.w, h = P.img.h, T = P.truth, o = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if ((x + 1 < w && T[i + 1] !== T[i]) || (y + 1 < h && T[i + w] !== T[i])) o.push(i); } return (TE = o); };
K.recall = (b, w, h, r = 1) => { const E = K.truthEdge(); let hit = 0; for (const i of E) { const x = i % w, y = (i - x) / w; let ok = false;
    for (let dy = -r; dy <= r && !ok; dy++) for (let dx = -r; dx <= r && !ok; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && b[yy * w + xx]) ok = true; } if (ok) hit++; }
  return hit / E.length; };
K.grid = (w, h, S) => { const o = []; for (let y = S >> 1; y < h; y += S) for (let x = S >> 1; x < w; x += S) o.push([x, y]); return o; };
K.SS = [10, 15, 20, 25, 30, 35, 40];
K.SIM3 = { S: 30, m: 10 };   /* the start state (the problem asks S = 20 and S = 10) */
const SL = {};
K.slicOf = (im, S, m) => { const t0 = now(), r = IP.slic(im, S, m, 10), ms = now() - t0, w = im.w, h = im.h; r.ms = ms; r.S = S; r.m = m; r.edge = K.bounds(r.labels, w, h); r.cols = K.meanCols(im, r.labels, r.n); r.grid = K.grid(w, h, S).length; return r; };
K.slic = (S, m) => { const key = S + ',' + m; if (SL[key]) return SL[key]; const P = K.pic(), r = K.slicOf(P.img, S, m); r.recall = K.recall(r.edge, P.img.w, P.img.h, 1); return (SL[key] = r); };
K.hasSlic = (S, m) => !!SL[S + ',' + m];
/* k-means on the superpixels: one point per superpixel, its mean colour's chromaticity; each superpixel then gets its cluster's mean colour (weighted by pixels) */
K.spKm = (S, m, k = 7) => { const r = K.slic(S, m); if (r['km' + k]) return r['km' + k]; const n = r.n, X = new Float64Array(n * 3);
  r.cols.forEach((c, j) => { const q = K.chr1(c); X[3 * j] = q[0]; X[3 * j + 1] = q[1]; X[3 * j + 2] = q[2]; });
  const km = IP.kmeans(X, 3, Math.min(k, n), K.OPT), P = K.pic(), cnt = new Array(k).fill(0), sum = Array.from({ length: k }, () => [0, 0, 0]);
  for (let i = 0, N = P.img.w * P.img.h; i < N; i++) { const l = km.labels[r.labels[i]]; cnt[l]++; for (let c = 0; c < 3; c++) sum[l][c] += P.img.d[3 * i + c]; }
  const means = sum.map((s, l) => cnt[l] ? s.map(v => Math.round(v / cnt[l])) : [0, 0, 0]), cols = Array.from({ length: n }, (_, j) => means[km.labels[j]]);
  const lab = new Int32Array(P.img.w * P.img.h); for (let i = 0; i < lab.length; i++) lab[i] = km.labels[r.labels[i]];
  const res = { k, counts: cnt, means, cols, spLab: km.labels, fit: K.match({ k, labels: lab, counts: cnt }, P.truth) }; return (r['km' + k] = res); };
/* problem 3's numbers for the steps and the answer (checked in tests_ch11_4.js) */
K.EX3 = { n: { 10: 792, 15: 360, 20: 198, 25: 127, 30: 84, 35: 59, 40: 44 }, grid25: 126, nM1: 101, recall: { 1: 81, 10: 100, 80: 88 }, spWhole: 7 };
let A3 = null; K.ask3 = () => A3 || (A3 = { n20: K.slic(20, 10).n, n10: K.slic(10, 10).n });   /* the asked counts (computed when first asked) */

/* ================= the intro figure ================= */
/* the mosaic: the 18 × 11 grid of S = 20, each cell painted with the mean colour of the superpixel under its centre */
K.mosaic = (S = 20) => { const r = K.slic(S, 10), P = K.pic(), w = P.img.w, h = P.img.h, cells = []; for (let y = S >> 1, j = 0; y < h; y += S, j++) for (let x = S >> 1, i = 0; x < w; x += S, i++) cells.push({ i, j, col: r.cols[r.labels[y * w + x]] });
  return { cells, nx: Math.ceil((w - (S >> 1)) / S), ny: Math.ceil((h - (S >> 1)) / S), n: r.n }; };

/* ================= the program ================= */
K.FILE = 'sorting.png';
/* k-means as the program runs it: on the sample picture with 3 attempts, the cached result of problem 2 (the same numbers) */
K.progKm = (im, kind, k, attempts) => { const P = K.pic(); if (im === P.img && attempts === K.OPT.attempts) return K.km(kind, k); return K.kmOf(im, kind, k, { ...K.OPT, attempts }); };
/* compactness for K = 2…9 on every pixel (a sample such as Zc[::4] is faster, but 3 attempts on it can end in a poor local minimum and hide the elbow) */
K.sweep = (im, kind) => { const P = K.pic(); if (im === P.img) return K.KS.map(k => ({ k, comp: K.km(kind, k).compactness })); const X = K.featOf(im, kind); return K.KS.map(k => ({ k, comp: IP.kmeans(X, 3, k, K.OPT).compactness })); };
K.progSlic = (im, S, m) => im === K.pic().img ? K.slic(S, m) : K.slicOf(im, S, m);
/* a line chart of compactness against K drawn into a colour picture (plt.plot(Ks, comps, 'o-')); the chosen K marked */
K.chartPic = (pts, mark) => { const w = 360, h = 220, o = IP.rgb(w, h); o.d.fill(255);
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = 3 * (y * w + x); o.d[i] = c[0]; o.d[i + 1] = c[1]; o.d[i + 2] = c[2]; };
  const line = (x0, y0, x1, y1, c, t = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let s = 0; s <= n; s++) { const x = x0 + (x1 - x0) * s / n, y = y0 + (y1 - y0) * s / n; for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) put(x + a - (t >> 1), y + b - (t >> 1), c); } };
  const text = (str, x, y, c, s = 1) => { const m = new Uint8Array(w * h); IP.text(m, w, h, str, Math.round(x), Math.round(y), s, 1); for (let i = 0; i < w * h; i++) if (m[i]) { o.d[3 * i] = c[0]; o.d[3 * i + 1] = c[1]; o.d[3 * i + 2] = c[2]; } };
  const x0 = 46, x1 = 344, y0 = 26, y1 = 186, ks = pts.map(p => p.k), kmin = Math.min(...ks), kmax = Math.max(...ks), top = Math.max(...pts.map(p => p.comp)) * 1.05, X = k => x0 + (k - kmin) / Math.max(1, kmax - kmin) * (x1 - x0), Y = v => y1 - v / top * (y1 - y0);
  const gray = [150, 150, 150], ink = [40, 40, 40], acc = [31, 111, 235], warn = [220, 90, 30];
  line(x0, y1, x1, y1, gray); line(x0, y0, x0, y1, gray);
  const exp = Math.pow(10, Math.floor(Math.log10(top / 4))), stepv = [1, 2, 5, 10].map(f => f * exp).find(s => top / s <= 6) || 10 * exp, unit = top >= 2e6 ? 1e6 : top >= 2e3 ? 1e3 : 1;
  for (let v = 0; v <= top; v += stepv) { const y = Y(v); line(x0 - 4, y, x0, y, gray); if (v > 0) line(x0 + 1, y, x1, y, [232, 232, 232]); const s = String(+(v / unit).toFixed(2)); text(s, x0 - 8 - (s.length * 6 - 1), y - 3, ink); }
  text(unit === 1e6 ? 'COMPACTNESS (MILLION)' : unit === 1e3 ? 'COMPACTNESS (1000)' : 'COMPACTNESS', x0, 8, ink);
  pts.forEach(p => { const x = X(p.k); line(x, y1, x, y1 + 4, gray); text(String(p.k), x - 2, y1 + 9, ink); });
  text('K', (x0 + x1) / 2 - 2, y1 + 21, ink);
  for (let i = 1; i < pts.length; i++) line(X(pts[i - 1].k), Y(pts[i - 1].comp), X(pts[i].k), Y(pts[i].comp), acc, 2);
  pts.forEach(p => { const c = p.k === mark ? warn : acc, r = p.k === mark ? 5 : 3; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r) put(X(p.k) + a, Y(p.comp) + b, c); });
  return o; };
/* four pictures in a 2 × 2 grid with a white gap (plt.subplot(2, 2, …)) */
K.grid4 = ims => { const w = ims[0].w, h = ims[0].h, g = 10, o = IP.rgb(2 * w + g, 2 * h + g); o.d.fill(255);
  ims.forEach((m, k) => { const ox = (k % 2) * (w + g), oy = (k >> 1) * (h + g); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = y * w + x, d = (oy + y) * o.w + ox + x;
      if (m.c === 3) { o.d[3 * d] = m.d[3 * s]; o.d[3 * d + 1] = m.d[3 * s + 1]; o.d[3 * d + 2] = m.d[3 * s + 2]; } else { o.d[3 * d] = o.d[3 * d + 1] = o.d[3 * d + 2] = m.d[s]; } } });
  return o; };
})(typeof window !== 'undefined' ? window : globalThis);
