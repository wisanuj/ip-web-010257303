/* ch3_4.js — the numbers and pictures of page 3.4 (perspective transform: straightening a tilted view). Loads in deno too: no DOM at load time.
   Every photo on the page is made by a pinhole camera looking at a flat table (z = 0, millimetres): a plane seen by a camera is exactly a
   homography, so the "photo" and its straightened version can be checked against the truth.
   CH3.persp.camera(o): the camera (position, axes, project); CH3.persp.planeH(cam): the 3 × 3 map table (X, Y) → photo (x, y).
   Problems 1–2: a 120 × 75 mm label (240 × 150 px at 0.5 mm per px) lying on a desk. Problem 3: a 200 × 100 mm calibration sheet, a rod and a washer. */
(function (global) {
'use strict';
const CH = global.CH3 = global.CH3 || {};
const IP = global.IP;
const P = CH.persp = {};

/* ---------- small vector helpers ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* ---------- the camera: it looks at target from dist (mm), tilted tilt° from straight down, turned yaw° about the vertical.
   OpenCV's camera axes: r to the right of the picture, d down the picture, fw forward; f in pixels, (cx, cy) the picture centre ---------- */
P.camera = o => { const t = o.tilt * Math.PI / 180, y = o.yaw * Math.PI / 180, T = o.target || [0, 0, 0];
  const C = [T[0] + o.dist * Math.sin(y) * Math.sin(t), T[1] - o.dist * Math.cos(y) * Math.sin(t), T[2] + o.dist * Math.cos(t)], fw = nrm(sub(T, C));
  const rc = cross(fw, [0, 0, 1]), r = Math.hypot(...rc) < 1e-9 ? [Math.cos(y), Math.sin(y), 0] : nrm(rc), d = cross(fw, r);
  const cam = { ...o, C, fw, r, d };
  cam.project = Pw => { const q = sub(Pw, C), Zc = dot(fw, q); return [o.f * dot(r, q) / Zc + o.cx, o.f * dot(d, q) / Zc + o.cy]; };
  return cam; };
/* the homography of the table plane: world (X, Y) mm → photo (x, y) px, from four projected points (exact for a plane) */
P.planeH = cam => { const W = [[-100, 100], [100, 100], [100, -100], [-100, -100]]; return IP.persp4(W, W.map(([X, Y]) => cam.project([X, Y, 0]))); };
/* render a photo: every pixel looks back to the table through the inverse map, 2 × 2 samples per pixel, then a little seeded noise */
P.render = (cam, w, h, scene, seed = 3) => { const Hi = IP.inv3(P.planeH(cam)), im = IP.rgb(w, h), rnd = IP.rng(seed), off = [-0.25, 0.25];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const acc = [0, 0, 0];
    for (const dy of off) for (const dx of off) { const [X, Y] = IP.mapPt(Hi, [x + dx, y + dy]), c = scene(X, Y); acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]; }
    const n = 2.2 * IP.gauss(rnd); for (let k = 0; k < 3; k++) im.d[3 * (y * w + x) + k] = Math.round(acc[k] / 4 + n); }
  return im; };

/* ---------- problems 1 and 2: the label (240 × 150 px = 120 × 75 mm) on a wooden desk ---------- */
P.LW = 240; P.LH = 150; P.MMPX = 0.5;
P.label = (() => { let L = null; return () => { if (L) return L; const w = P.LW, h = P.LH, im = IP.rgb(w, h), rnd = IP.rng(41), ink = new Uint8Array(w * h), head = new Uint8Array(w * h);
  IP.text(head, w, h, 'KMUTNB', 68, 16, 3); IP.text(ink, w, h, 'LOT 2569', 20, 50, 2); IP.text(ink, w, h, 'EXP 12/27', 20, 72, 2);
  let x = 20; while (x < 220) { const bw = 1 + Math.floor(rnd() * 3); for (let c = x; c < Math.min(220, x + bw); c++) for (let r = 98; r <= 136; r++) ink[r * w + c] = 1; x += bw + 1 + Math.floor(rnd() * 3); }   /* a barcode-like block */
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (i === 7 || j === 0 || rnd() < 0.45) for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) ink[(48 + i * 4 + r) * w + 178 + j * 4 + c] = 1;   /* a small 2-D code */
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const i = r * w + c, edge = Math.min(r, c, h - 1 - r, w - 1 - c);
    let col = [246, 246, 240]; if (edge >= 5 && edge <= 7) col = [40, 40, 46]; else if (r >= 12 && r <= 38 && c >= 12 && c <= 227) col = head[i] ? [250, 250, 250] : [198, 38, 44]; else if (ink[i]) col = [30, 30, 36];
    im.d.set(col, 3 * i); }
  L = im; return L; }; })();
/* the desk around the label: light wood with grain along X */
P.desk = (X, Y) => { const k = 1 + 0.07 * Math.sin(X * 0.21 + 1.7 * Math.sin(Y * 0.035)) + 0.025 * Math.sin(X * 0.93 + Y * 0.11); return [176 * k, 160 * k, 134 * k]; };
/* the label's pixel (u, v) centre ↔ table (X, Y): label pixel centres at X = (u + 0.5 − 120)·0.5, Y = −(v + 0.5 − 75)·0.5 */
P.labelXY = (u, v) => [(u + 0.5 - P.LW / 2) * P.MMPX, -(v + 0.5 - P.LH / 2) * P.MMPX];
P.scene1 = (X, Y) => { const u = X / P.MMPX + P.LW / 2 - 0.5, v = -Y / P.MMPX + P.LH / 2 - 0.5;
  if (u >= -0.5 && v >= -0.5 && u < P.LW - 0.5 && v < P.LH - 0.5) { const L = P.label(), i = Math.round(v) * P.LW + Math.round(u); return [L.d[3 * i], L.d[3 * i + 1], L.d[3 * i + 2]]; }
  return P.desk(X, Y); };
P.CAM1 = { f: 450, cx: 180, cy: 120, dist: 240, tilt: 45, yaw: 15, W: 360, H: 240 };
P.cam1 = (tilt = P.CAM1.tilt) => P.camera({ ...P.CAM1, tilt });
P.photo1 = (() => { const cache = new Map(); return (tilt = P.CAM1.tilt) => { const k = tilt.toFixed(1); if (!cache.has(k)) { if (cache.size > 40) cache.clear(); cache.set(k, P.render(P.cam1(tilt), P.CAM1.W, P.CAM1.H, P.scene1)); } return cache.get(k); }; })();
/* the four corners of the label in the photo (centres of its corner pixels): TL, TR, BR, BL */
P.corners1 = (tilt = P.CAM1.tilt) => { const cam = P.cam1(tilt); return [[0, 0], [P.LW - 1, 0], [P.LW - 1, P.LH - 1], [0, P.LH - 1]].map(([u, v]) => cam.project([...P.labelXY(u, v), 0])); };
P.DST1 = [[0, 0], [P.LW - 1, 0], [P.LW - 1, P.LH - 1], [0, P.LH - 1]];
/* straighten the photo from four picked corners (cv.getPerspectiveTransform + cv.warpPerspective) */
P.rectify = (photo, src) => { const H = IP.persp4(src, P.DST1); return { H, out: H ? IP.warp(photo, H, P.LW, P.LH, 'linear', 0) : null }; };
/* mean distance of four picked corners from the true ones (px), and the mean absolute difference from the true label (all channels) */
P.cornerErr = (a, b) => a.reduce((s, p, i) => s + Math.hypot(p[0] - b[i][0], p[1] - b[i][1]), 0) / a.length;
P.mad = (a, b) => { let s = 0; for (let i = 0; i < a.d.length; i++) s += Math.abs(a.d[i] - b.d[i]); return s / a.d.length; };
/* problem 2: straighten with three points only (affine: TL, TR, BL) and see where the fourth corner lands */
P.affineFix = (tilt = P.CAM1.tilt) => { const c = P.corners1(tilt), A = IP.affine3([c[0], c[1], c[3]], [P.DST1[0], P.DST1[1], P.DST1[3]]), br = IP.mapPt(A, c[2]);
  return { A, br, left: Math.hypot(br[0] - P.DST1[2][0], br[1] - P.DST1[2][1]), bottom: Math.hypot(br[0] - P.DST1[3][0], br[1] - P.DST1[3][1]), top: P.LW - 1 }; };
/* where two lines (each through two points) meet: the vanishing point of the label's left and right edges; null when they are parallel */
P.meet = (a, b, c, d) => { const den = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]); if (Math.abs(den) < 1e-9) return null;
  const t = ((a[0] - c[0]) * (c[1] - d[1]) - (a[1] - c[1]) * (c[0] - d[0])) / den; return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; };

/* ---------- problem 3: a 200 × 100 mm calibration sheet on a gray table, a steel rod and a washer; a top-down view to measure in mm ---------- */
P.ROD = [[-60, 80], [60, 130]]; P.ROD_W = 8; P.ROD_LEN = Math.hypot(120, 50);   /* 130 mm, a 5-12-13 triangle */
P.WASHER = { c: [-60, 20], R: 15, r: 6 };   /* on the sheet, clear of its text and corner marks */
P.SHEET = { w: 200, h: 100 };
P.sheetText = (() => { let m = null; return () => { if (m) return m; m = new Uint8Array(400 * 200); IP.text(m, 400, 200, '200 X 100 MM', 93, 104, 3); return m; }; })();
const segD = (p, a, b) => { const ab = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2))); return Math.hypot(p[0] - a[0] - t * ab[0], p[1] - a[1] - t * ab[1]); };
P.scene3 = (X, Y) => { const dr = segD([X, Y], P.ROD[0], P.ROD[1]);
  if (dr <= P.ROD_W / 2) { const k = 1 - (dr / (P.ROD_W / 2)) ** 2; return [78 + 70 * k, 84 + 70 * k, 96 + 70 * k]; }
  const dw = Math.hypot(X - P.WASHER.c[0], Y - P.WASHER.c[1]); if (dw <= P.WASHER.R && dw >= P.WASHER.r) { const k = 0.85 + 0.15 * Math.cos((dw - P.WASHER.r) / (P.WASHER.R - P.WASHER.r) * Math.PI); return [172 * k, 176 * k, 186 * k]; }
  if (Math.abs(X) <= 100 && Math.abs(Y) <= 50) { if (Math.abs(X) >= 96 || Math.abs(Y) >= 46) return [28, 28, 30];
    const u = Math.round((X + 100) / 0.5 - 0.5), v = Math.round((50 - Y) / 0.5 - 0.5); if (u >= 0 && v >= 0 && u < 400 && v < 200 && P.sheetText()[v * 400 + u]) return [40, 40, 44];
    if ((Math.abs(Math.abs(X) - 86) < 0.6 && Math.abs(Math.abs(Y) - 36) < 6) || (Math.abs(Math.abs(Y) - 36) < 0.6 && Math.abs(Math.abs(X) - 86) < 6)) return [40, 40, 44];   /* corner crosses */
    return [240, 240, 234]; }
  const k = 1 + 0.03 * Math.sin(X * 0.4) * Math.sin(Y * 0.37); return [126 * k, 133 * k, 142 * k]; };
P.CAM3 = { f: 500, cx: 200, cy: 130, dist: 520, tilt: 42, yaw: -14, target: [0, 40, 0], W: 400, H: 260 };
P.cam3 = () => P.camera(P.CAM3);
P.photo3 = (() => { let p = null; return () => p || (p = P.render(P.cam3(), P.CAM3.W, P.CAM3.H, P.scene3, 7)); })();
/* the sheet's corners on the table and in the photo: TL (−100, 50), TR (100, 50), BR (100, −50), BL (−100, −50) */
P.SHEET_XY = [[-100, 50], [100, 50], [100, -50], [-100, -50]];
P.corners3 = () => { const cam = P.cam3(); return P.SHEET_XY.map(([X, Y]) => cam.project([X, Y, 0])); };
/* the top-down view: table X −130…130 mm, Y −70…150 mm at s mm per pixel; the sheet's corners land at fixed places */
P.TOP = { x0: -130, x1: 130, y0: -70, y1: 150 };
P.topSize = s => [Math.round((P.TOP.x1 - P.TOP.x0) / s), Math.round((P.TOP.y1 - P.TOP.y0) / s)];
P.toTop = (s, [X, Y]) => [(X - P.TOP.x0) / s, (P.TOP.y1 - Y) / s];   /* top-view pixel = (X − x0)/s, (y1 − Y)/s */
P.dst3 = s => P.SHEET_XY.map(p => P.toTop(s, p));
P.topView = (src, s) => { const H = IP.persp4(src, P.dst3(s)), [w, h] = P.topSize(s); return { H, out: H ? IP.warp(P.photo3(), H, w, h, 'linear', 0) : null, w, h }; };
/* the rod's ends in the photo, and the "one scale for the whole photo" measurement: photo pixels × (200 mm / the sheet's near edge in pixels) */
P.rodPhoto = () => { const cam = P.cam3(); return P.ROD.map(([X, Y]) => cam.project([X, Y, 0])); };
P.naive = () => { const c = P.corners3(), e = Math.hypot(c[2][0] - c[3][0], c[2][1] - c[3][1]), r = P.rodPhoto(), px = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]); return { scale: P.SHEET.w / e, px, mm: P.SHEET.w / e * px, edge: e }; };
/* how round a circle on the table looks: the shortest over the longest radius of its image under map (photo or top view) */
P.roundness = (map, c, R) => { const o = map(c); let mn = Infinity, mx = 0; for (let k = 0; k < 72; k++) { const a = 2 * Math.PI * k / 72, p = map([c[0] + R * Math.cos(a), c[1] + R * Math.sin(a)]), d = Math.hypot(p[0] - o[0], p[1] - o[1]); mn = Math.min(mn, d); mx = Math.max(mx, d); } return mn / mx; };
/* the unknowns of a homography (h33 = 1) and of an affine map; each point pair gives 2 equations */
P.UNK = { persp: 8, affine: 6 };

/* ---------- the program walkthrough (section ▶ of the page): measuring the rod from the photo ----------
   the sheet's corners and the rod's ends rounded to 0.1 px (as one would type them in), the top view at s mm per pixel, the rod measured there,
   and two wrong ways for comparison: one scale for the whole photo, and an affine map from three corners */
const r1 = p => p.map(v => Math.round(v * 10) / 10);
P.C3R = () => P.corners3().map(r1);
P.RODR = () => P.rodPhoto().map(r1);
P.measure = s => { const src = P.C3R(), T = P.topView(src, s), rod = P.RODR(), a = IP.mapPt(T.H, rod[0]), b = IP.mapPt(T.H, rod[1]); return { ...T, src, rod, a, b, px: Math.hypot(a[0] - b[0], a[1] - b[1]), L: Math.hypot(a[0] - b[0], a[1] - b[1]) * s }; };
P.naiveR = () => { const c = P.C3R(), rod = P.RODR(), e = Math.hypot(c[2][0] - c[3][0], c[2][1] - c[3][1]), px = Math.hypot(rod[1][0] - rod[0][0], rod[1][1] - rod[0][1]); return { edge: e, scale: P.SHEET.w / e, px, L: P.SHEET.w / e * px }; };
P.affineR = s => { const c = P.C3R(), d = P.dst3(s), A = IP.affine3([c[0], c[1], c[3]], [d[0], d[1], d[3]]), rod = P.RODR(), a = IP.mapPt(A, rod[0]), b = IP.mapPt(A, rod[1]), [w, h] = P.topSize(s);
  return { A, out: IP.warp(P.photo3(), A, w, h, 'linear', 0), L: Math.hypot(a[0] - b[0], a[1] - b[1]) * s, c3: IP.mapPt(A, c[2]), want: d[2] }; };
})(typeof window !== 'undefined' ? window : globalThis);
