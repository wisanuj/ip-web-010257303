/* ch3_3.js — the numbers and pictures of page 3.3 (affine transforms and interpolation). Loads in deno too: no DOM at load time.
   CH3.aff.part(): a metal plate with a hole, a grid and "LOT 25", drawn by code (200 × 140, gray).
   CH3.aff.compose(o): the 2 × 3 matrix of translate · rotate · shear · scale about a centre, built as 3 × 3 homogeneous products.
   CH3.aff.forward(): forward mapping (push every source pixel to the nearest output pixel: holes and overlaps) against inverse mapping.
   CH3.aff.bilin(): the bilinear value inside a 2 × 2 neighbourhood, and its two steps. Points are [x, y] = [column, row], as in OpenCV. */
(function (global) {
'use strict';
const CH = global.CH3 = global.CH3 || {};
const IP = global.IP;
const A = CH.aff = {};

/* ---------- the picture of problem 1 ---------- */
A.W = 200; A.H = 140; A.C = [100, 70];
A.part = () => { const w = A.W, h = A.H, rnd = IP.rng(31), im = IP.img(w, h), txt = new Uint8Array(w * h); IP.text(txt, w, h, 'LOT 25', 82, 40, 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = 38 + 10 * (((x >> 4) + (y >> 4)) & 1);   /* a dark checked table */
    const inPlate = x >= 30 && x <= 170 && y >= 25 && y <= 115 && !(Math.hypot(x - Math.max(36, Math.min(164, x)), y - Math.max(31, Math.min(109, y))) > 6);
    if (inPlate) { v = 182 - 0.12 * (x - 30); if (x % 10 === 0 || y % 10 === 0) v -= 22; if (txt[i]) v = 64; if (Math.hypot(x - 56, y - 82) <= 14) v = 30;
      if (x >= 120 && x <= 158 && Math.abs(y - 90) <= (158 - x) / 2) v = 92; }   /* a triangle pointing right: shows which way the plate faces */
    im.d[i] = Math.round(v + 2.5 * IP.gauss(rnd)); }
  return im; };

/* ---------- matrices: 3 × 3 products, then the top two rows are OpenCV's 2 × 3 ---------- */
A.mul = (P, Q) => P.map((r, i) => [0, 1, 2].map(j => r[0] * Q[0][j] + r[1] * Q[1][j] + r[2] * Q[2][j]));
A.h3 = M => [M[0].slice(), M[1].slice(), [0, 0, 1]];
A.T = (tx, ty) => [[1, 0, tx], [0, 1, ty], [0, 0, 1]];
A.R = deg => { const a = Math.cos(deg * Math.PI / 180), b = Math.sin(deg * Math.PI / 180); return [[a, b, 0], [-b, a, 0], [0, 0, 1]]; };   /* positive = anticlockwise on screen (y down), as OpenCV */
A.S = (sx, sy) => [[sx, 0, 0], [0, sy, 0], [0, 0, 1]];
A.Sh = k => [[1, k, 0], [0, 1, 0], [0, 0, 1]];   /* x' = x + k·y */
/* translate (tx, ty) · [about centre c: rotate · shear · scale] */
A.compose = (o = {}) => { const c = o.c || A.C, M3 = [A.T(o.tx || 0, o.ty || 0), A.T(c[0], c[1]), A.R(o.ang || 0), A.Sh(o.sh || 0), A.S(o.sx ?? 1, o.sy ?? 1), A.T(-c[0], -c[1])].reduce(A.mul);
  return [M3[0], M3[1]]; };
A.clean = v => { const r = Math.round(v * 1e6) / 1e6; return Object.is(r, -0) ? 0 : r; };
/* the source rectangle's corners carried by M (for the outline drawn over the picture) */
A.corners = (M, w = A.W, h = A.H) => [[0, 0], [w, 0], [w, h], [0, h]].map(p => IP.mapPt(M, p));

/* ---------- problem 2: a 10 × 10 picture, forward against inverse mapping ---------- */
A.small = () => { const n = 10, im = IP.img(n, n), m = new Uint8Array(n * n); IP.text(m, n, n, 'R', 2, 1, 1);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) im.d[y * n + x] = m[y * n + x] ? 225 - 4 * y : 30 + 5 * x + 3 * y; return im; };
/* the map of problem 2: 'scale' ×s about the picture's top-left corner (pixel centres at x + 0.5, as cv.resize), output round(10 s) square;
   'rotate' θ about the centre (4.5, 4.5), moved into a 16 × 16 output */
A.map2 = (mode, k) => { if (mode === 'scale') { const n = Math.round(10 * k); return { M: [[k, 0, (k - 1) / 2], [0, k, (k - 1) / 2]], w: n, h: n }; }
  const R = IP.rotMat([4.5, 4.5], k); return { M: [[R[0][0], R[0][1], R[0][2] + 3], [R[1][0], R[1][1], R[1][2] + 3]], w: 16, h: 16 }; };
/* forward: every source pixel goes to the nearest output pixel. region: output pixels whose inverse lands inside the source (what should be covered).
   holes = region pixels nobody wrote; overlaps = pixels written twice or more */
A.forward = (src, M, w, h) => { const out = IP.img(w, h), hit = new Uint8Array(w * h), Mi = IP.invAffine(M), region = new Uint8Array(w * h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const [u, v] = IP.mapPt(M, [x, y]), c = Math.round(u), r = Math.round(v); if (c < 0 || r < 0 || c >= w || r >= h) continue;
    const i = r * w + c; hit[i]++; out.d[i] = src.d[y * src.w + x]; }
  let holes = 0, over = 0, inReg = 0; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const [x, y] = IP.mapPt(Mi, [c, r]), xi = Math.round(x), yi = Math.round(y), i = r * w + c;
    if (xi >= 0 && yi >= 0 && xi < src.w && yi < src.h) { region[i] = 1; inReg++; if (!hit[i]) holes++; } if (hit[i] > 1) over++; }
  return { out, hit, region, holes, over, inReg }; };
A.inverse = (src, M, w, h) => IP.warp(src, M, w, h, 'nearest', 0);

/* ---------- problem 3: bilinear inside a 2 × 2 neighbourhood. f00 top-left (x 0, y 0), f10 top-right, f01 bottom-left, f11 bottom-right ---------- */
A.Q = [10, 20, 30, 40];   /* f00, f10, f01, f11 */
A.bilin = (q, a, b) => { const top = q[0] + a * (q[1] - q[0]), bot = q[2] + a * (q[3] - q[2]); return { top, bot, f: top + b * (bot - top) }; };
A.nearest = (q, a, b) => q[(b >= 0.5 ? 2 : 0) + (a >= 0.5 ? 1 : 0)];
/* the crop of problem 3 (around "LOT" and the grid) and its ×8 enlargements; a rotated copy by 20° */
A.CROP = { x: 78, y: 34, w: 28, h: 20 };
A.crop = (im, c = A.CROP) => { const o = IP.img(c.w, c.h); for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) o.d[y * c.w + x] = im.d[(c.y + y) * im.w + c.x + x]; return o; };
A.zoom = (im, mode, k = 8) => IP.resize(im, im.w * k, im.h * k, mode);
A.rot20 = (im, mode) => IP.warp(im, IP.rotMat(A.C, 20), im.w, im.h, mode, 0);

/* ---------- the program walkthrough (section ▶ of the page) ----------
   forward mapping ×k the NumPy way: every source pixel (y, x) written to (round(k·y + (k − 1)/2), round(k·x + (k − 1)/2)), np.round ties to even;
   the pixels never written stay 0 (holes). Python's printing of a rounded float (repr: 0.866, 0.5, −21.603, 70.0) */
A.forwardK = (im, k) => { const w = Math.round(im.w * k), h = Math.round(im.h * k), o = IP.img(w, h), hit = new Uint8Array(w * h); let holes = 0;
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { const r = IP.rint(k * y + (k - 1) / 2), c = IP.rint(k * x + (k - 1) / 2); if (r < h && c < w) { o.d[r * w + c] = im.d[y * im.w + x]; hit[r * w + c] = 1; } }
  for (let i = 0; i < w * h; i++) if (!hit[i]) holes++; return { out: o, holes, size: w * h }; };
A.pyf = (v, nd = 3) => { const r = Math.round(v * 10 ** nd) / 10 ** nd; if (r === 0) return v < 0 || Object.is(r, -0) ? '-0.0' : '0.0'; const s = String(r); return /[.e]/.test(s) ? s : s + '.0'; };
/* the 3-point shear of the program: the plate's bottom-left corner pushed right by sx */
A.SRC3 = [[30, 25], [170, 25], [30, 115]];
A.shear3 = sx => IP.affine3(A.SRC3, [[30, 25], [170, 25], [30 + sx, 115]]);
})(typeof window !== 'undefined' ? window : globalThis);
