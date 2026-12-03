/* ch10_5.js — the numbers and pictures of page 10.5 (grayscale morphology, Gonzalez 4e section 9.8). Loads in deno too: no DOM at load time.
   Flat structuring elements: gray erosion is the min over the SE, dilation the max (IP.morph / IP.morphEx of ip.js, OpenCV's rules).
   CH10.gray.ROW1: a row with a 1-pixel bright peak and a 1-pixel dark dip (problem 1); ROW2: paper getting darker to the right with a 3-pixel
   ink stroke (problem 2); row1d(row, k, op): a 1 × k flat SE on a row; page(): the unevenly lit page of 5.3 (IP.synth.uneven) and black-hat + Otsu;
   board(): the circuit board for the gradient; pellets(): bright pellets of three sizes for granulometry (problem 3). */
(function (global) {
'use strict';
const CH = global.CH10 = global.CH10 || {};
const IP = global.IP;
const G = CH.gray = {};

/* ---------- problem 1: min and max on a row ---------- */
G.ROW1 = [50, 50, 200, 50, 50, 160, 160, 160, 30, 160, 160, 160];
G.PEAK = 2; G.DIP = 8;   /* the bright 1-pixel peak and the dark 1-pixel dip of ROW1 */
/* a 1 × k flat SE on a row (default border: outside has no effect) */
G.row1d = (row, k, op) => Array.from(IP.morphEx(IP.img(row.length, 1, Uint8ClampedArray.from(row)), op, IP.getSE('rect', k, 1)).d);
/* the rows of a picture, and one row of a gray picture opened / closed with a 2-D SE */
G.row = (im, r) => Array.from(im.d.subarray(r * im.w, (r + 1) * im.w));

/* ---------- problem 2: black-hat against uneven light ---------- */
/* paper lit from the left (200 falling to 130) with an ink stroke 3 pixels wide at x = 3, 4, 5 */
G.ROW2 = [200, 190, 180, 70, 65, 60, 150, 140, 130];
G.STROKE = [3, 4, 5];
let PG = null; G.page = () => PG || (PG = IP.synth.uneven());
const BH = new Map();
/* black-hat (close − f) with an ellipse k × k, Otsu on it, then THRESH_BINARY_INV so ink is black (0) as on page 5.3; score against the truth */
G.blackhat = k => { if (BH.has(k)) return BH.get(k); const P = G.page(), bh = IP.morphEx(P.img, 'blackhat', IP.getSE('ellipse', k)), T = IP.otsu(IP.hist(bh)).T, bw = IP.threshold(bh, T, 255, 'binary_inv');
  const r = { k, bh, T, bw, sc: IP.inkScore(bw, P.truth) }; if (BH.size > 30) BH.clear(); BH.set(k, r); return r; };
/* Otsu on the page itself (page 5.3's failure) */
let RAW = null; G.raw = () => { if (RAW) return RAW; const P = G.page(), T = IP.otsu(IP.hist(P.img)).T, bw = IP.threshold(P.img, T); return (RAW = { T, bw, sc: IP.inkScore(bw, P.truth) }); };
/* the closing itself: the background the black-hat subtracts (an estimate of the paper with the ink filled in) */
const CL = new Map(); G.closing = k => { if (!CL.has(k)) { if (CL.size > 20) CL.clear(); CL.set(k, IP.morphEx(G.page().img, 'close', IP.getSE('ellipse', k))); } return CL.get(k); };
G.SIZES2 = [3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 25, 31];
/* the smallest ellipse that finds at least `share` of the ink with no paper wrongly black */
G.smallest = (share = 0.9) => G.SIZES2.find(k => { const r = G.blackhat(k); return r.sc.found >= share && r.sc.fake === 0; });
/* the top-hat for bright things on an uneven background: the board in a shadow (IP.synth.board({ shadow })) */
let BS = null; G.shadowBoard = () => BS || (BS = IP.synth.board({ shadow: 0.7 }));
const TH = new Map(); G.tophat = k => { if (!TH.has(k)) { if (TH.size > 20) TH.clear(); TH.set(k, IP.morphEx(G.shadowBoard(), 'tophat', IP.getSE('ellipse', k))); } return TH.get(k); };

/* ---------- problem 3: the morphological gradient and granulometry ---------- */
let BD = null; G.board = () => BD || (BD = IP.synth.board());
const GR = new Map(); G.gradient = (k, im = G.board()) => { const key = k + (im === G.board() ? 'b' : 'x'); if (GR.has(key)) return GR.get(key); const g = IP.morphEx(im, 'gradient', IP.getSE('rect', k)); if (GR.size > 10) GR.clear(); GR.set(key, g); return g; };
/* chapter 7's Sobel for comparison: |gx| + |gy| as cv.convertScaleAbs(|gx|) + … , clipped (scale 1/4 so it reads on the same 0–255 scale) */
let SB = null; G.sobel = () => { if (SB) return SB; const B = G.board(), gx = IP.Sobel(B, 1, 0), gy = IP.Sobel(B, 0, 1), o = IP.img(B.w, B.h); for (let i = 0; i < o.d.length; i++) o.d[i] = Math.min(255, IP.rint((Math.abs(gx.f[i]) + Math.abs(gy.f[i])) / 4)); return (SB = o); };
/* a step row for the gradient by hand */
G.STEP = [40, 40, 40, 200, 200, 200];
/* pellets: bright flat disks (190) of three radii on a dark background (60), noise σ 3, seeded; their true radii and counts */
G.PEL = { w: 320, h: 220, bg: 60, fg: 190, sigma: 3, R: [4, 7, 11], n: [14, 9, 5], seed: 105 };
let PL = null;
G.pellets = () => { if (PL) return PL; const { w, h, bg, fg, sigma, R, n, seed } = G.PEL, rnd = IP.rng(seed), im = IP.img(w, h), lab = new Uint8Array(w * h), C = [];
  const kinds = []; R.forEach((r, k) => { for (let j = 0; j < n[k]; j++) kinds.push(r); }); kinds.sort((a, b) => b - a);   /* big ones first */
  for (const r of kinds) { for (let tries = 0; tries < 5000; tries++) { const x = Math.round(r + 6 + rnd() * (w - 2 * r - 12)), y = Math.round(r + 6 + rnd() * (h - 2 * r - 12));
      if (C.every(c => Math.hypot(c.x - x, c.y - y) > c.r + r + 6)) { C.push({ x, y, r }); break; } } }
  C.forEach((c, k) => { for (let y = c.y - c.r; y <= c.y + c.r; y++) for (let x = c.x - c.r; x <= c.x + c.r; x++) if ((x - c.x) ** 2 + (y - c.y) ** 2 <= c.r * c.r) lab[y * w + x] = k + 1; });
  for (let i = 0; i < w * h; i++) im.d[i] = Math.max(0, Math.min(255, IP.rint((lab[i] ? fg : bg) + sigma * IP.gauss(rnd))));
  return (PL = { img: im, disks: C, lab }); };
/* granulometry (Gonzalez 9.8): first smooth away the noise with an opening then a closing by the 3 × 3 ellipse (Gonzalez smooths first too),
   then open with flat disks (ellipse d × d) of growing d; S(d) = the sum of the opened picture ("surface area"); the drop S(d_prev) − S(d) is large
   where d passes the size of many objects. smooth = false works on the noisy picture itself (the noise then makes big drops at d = 3 and 5) */
G.SIZES3 = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31];
G.SMOOTH = 3;
let SM = null; G.smooth = () => { if (SM) return SM; const E = IP.getSE('ellipse', G.SMOOTH); return (SM = IP.morphEx(IP.morphEx(G.pellets().img, 'open', E), 'close', E)); };
const OP = new Map();
G.openD = (d, smooth = true) => { const key = d + (smooth ? 's' : 'r'); if (OP.has(key)) return OP.get(key); const im = smooth ? G.smooth() : G.pellets().img, o = d <= 1 ? im : IP.morphEx(im, 'open', IP.getSE('ellipse', d)); OP.set(key, o); return o; };
G.sum = im => { let s = 0; for (const v of im.d) s += v; return s; };
G.granulo = (sizes = G.SIZES3, smooth = true) => { const S = sizes.map(d => G.sum(G.openD(d, smooth))); return sizes.map((d, i) => ({ d, S: S[i], drop: i ? S[i - 1] - S[i] : 0 })); };
/* the peaks of the drop curve (local maxima above a share of the biggest drop), as SE sizes d */
G.peaks = (gr, share = 0.3) => { const mx = Math.max(...gr.map(g => g.drop)); return gr.filter((g, i) => i > 0 && g.drop >= share * mx && g.drop >= (gr[i - 1] ? gr[i - 1].drop : 0) && g.drop >= (gr[i + 1] ? gr[i + 1].drop : 0)).map(g => g.d); };
/* how many pellets of each radius are still there after opening with d (a pellet counts when its centre is still bright) */
G.left = (d, smooth = true) => { const P = G.pellets(), o = G.openD(d, smooth), cnt = {}; G.PEL.R.forEach(r => { cnt[r] = 0; }); P.disks.forEach(c => { if (o.d[c.y * P.img.w + c.x] > 125) cnt[c.r]++; }); return cnt; };
})(typeof window !== 'undefined' ? window : globalThis);
