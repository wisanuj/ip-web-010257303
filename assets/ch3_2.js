/* ch3_2.js — the numbers and pictures of page 3.2 (picking objects by colour with cv.inRange). Loads in deno too: no DOM at load time.
   The picture is IP.synth.sorting(): parts of six colours on a gray tray, the right third in shadow (light 45 %).
   CH3.seg.mask(mode, lo, hi, lo2, hi2): the cv.inRange mask in RGB or in HSV (a second range is joined with cv.bitwise_or);
   CH3.seg.score(): parts found, missed and false against the known answer; CH3.seg.picks(): centroids for a robot. */
(function (global) {
'use strict';
const CH = global.CH3 = global.CH3 || {};
const IP = global.IP;
const G = CH.seg = {};

let PIC = null;
/* the picture, its HSV copy (OpenCV's H 0…179) and the truth, made once */
G.pic = () => { if (PIC) return PIC; const P = IP.synth.sorting(); PIC = { ...P, hsv: IP.toHSV(P.img), W: P.img.w, H: P.img.h }; return PIC; };
G.COL = IP.synth.SORT.map((c, k) => ({ ...c, k, th: ['แดง', 'ส้ม', 'เหลือง', 'เขียว', 'น้ำเงิน', 'ม่วง'][k], en: c.key }));
/* ranges tuned by hand. RGB: on the part in full light (what one does looking at one sample). HSV: H around the colour, S high enough to leave
   the gray tray out (the tray's S never passes 66), V wide so a part in shadow still counts. Red needs two H ranges (see problem 2) */
G.PRE = {
  red: { rgb: [[170, 0, 0], [255, 70, 80]], hsv: [[170, 120, 40], [179, 255, 255]], hsv2: [[0, 120, 40], [8, 255, 255]] },
  orange: { rgb: [[180, 90, 0], [255, 160, 60]], hsv: [[9, 150, 60], [20, 255, 255]] },
  yellow: { rgb: [[180, 160, 0], [255, 240, 90]], hsv: [[21, 150, 60], [34, 255, 255]] },
  green: { rgb: [[0, 120, 30], [90, 210, 120]], hsv: [[50, 120, 40], [85, 255, 255]] },
  blue: { rgb: [[0, 50, 150], [80, 130, 255]], hsv: [[100, 150, 60], [125, 255, 255]] },
  purple: { rgb: [[90, 30, 130], [170, 100, 220]], hsv: [[128, 110, 60], [152, 255, 255]] } };
G.S_TRAY_MAX = 66;   /* the largest S of any tray pixel (tested) */

/* ---------- the mask ---------- */
G.mask = (mode, lo, hi, lo2, hi2) => { const P = G.pic(), src = mode === 'hsv' ? P.hsv : P.img; let m = IP.inRange(src, lo, hi); if (lo2) m = IP.or(m, IP.inRange(src, lo2, hi2)); return m; };
/* the picture where the mask is on, dimmed to 18 % where it is off (to show what was picked) */
G.masked = m => { const P = G.pic(), o = IP.rgb(P.W, P.H); for (let i = 0; i < P.W * P.H; i++) { const k = m.d[i] ? 1 : 0.18; for (let j = 0; j < 3; j++) o.d[3 * i + j] = Math.round(P.img.d[3 * i + j] * k); } return o; };

/* ---------- score against the truth: a part counts as found when at least half of its pixels are in the cleaned mask;
   a cleaned component is false when less than half of it lies on parts of the wanted colour ---------- */
G.MIN_AREA = 40;
G.score = (m, k, clean = true) => { const P = G.pic(), c = clean ? IP.open(m, 3) : m, L = IP.label(c), parts = [];
  P.parts.forEach((p, i) => { if (p.k !== k) return; let n = 0, on = 0; for (let y = p.y - p.r; y <= p.y + p.r; y++) for (let x = p.x - p.r; x <= p.x + p.r; x++) { const j = y * P.W + x; if (y < 0 || y >= P.H || x < 0 || x >= P.W || P.truth[j] !== k || Math.hypot(x - p.x, y - p.y) > p.r) continue; n++; if (c.d[j]) on++; }
    parts.push({ i, x: p.x, y: p.y, frac: on / n, found: on / n >= 0.5, shade: p.x > P.W * 0.6 }); });
  const comps = []; for (let q = 1; q < L.n; q++) { const s = L.stats[q]; if (s.area < G.MIN_AREA) continue; let hit = 0; for (let j = 0; j < L.labels.length; j++) if (L.labels[j] === q && P.truth[j] === k) hit++; comps.push({ q, ...s, good: hit >= 0.5 * s.area }); }
  /* pixel recall of the wanted colour, and wrong pixels caught */
  let want = 0, got = 0, wrong = 0; for (let j = 0; j < P.W * P.H; j++) { if (P.truth[j] === k) { want++; if (c.d[j]) got++; } else if (c.d[j]) wrong++; }
  return { clean: c, L, parts, comps, found: parts.filter(p => p.found).length, missed: parts.filter(p => !p.found).length, fake: comps.filter(q => !q.good).length, n: comps.length, recall: got / want, wrong }; };
/* the preset mask of a colour (HSV, both red ranges) and its pick points: centroid (x, y) = (column, row) and area of every cleaned component */
G.preset = (key, mode = 'hsv', s0) => { const p = G.PRE[key], L = (q, i) => (s0 === undefined || i) ? q : [q[0], s0, q[2]];
  return mode === 'hsv' ? G.mask('hsv', L(p.hsv[0]), p.hsv[1], p.hsv2 && L(p.hsv2[0]), p.hsv2 && p.hsv2[1]) : G.mask('rgb', p.rgb[0], p.rgb[1]); };
G.picks = (m, open = true) => { const c = open ? IP.open(m, 3) : m, L = IP.label(c), out = []; for (let q = 1; q < L.n; q++) { const s = L.stats[q]; if (s.area >= G.MIN_AREA) out.push({ x: s.cx, y: s.cy, area: s.area, box: [s.x, s.y, s.w, s.h] }); }
  out.sort((a, b) => a.y - b.y || a.x - b.x); return { clean: c, picks: out, small: L.n - 1 - out.length, all: L.n - 1 }; };

/* ---------- red: how its pixels split across the seam, and what one or two ranges catch ---------- */
G.redHues = () => { const P = G.pic(), H = new Uint32Array(180); for (let j = 0; j < P.W * P.H; j++) if (P.truth[j] === 0) H[P.hsv.d[3 * j]]++; return H; };
G.redCatch = (ranges, S0 = 120, V0 = 40) => { const P = G.pic(); let m = null; ranges.forEach(([a, b]) => { const r = IP.inRange(P.hsv, [a, S0, V0], [b, 255, 255]); m = m ? IP.or(m, r) : r; }); if (!m) m = IP.img(P.W, P.H); return { mask: m, ...G.score(m, 0, false) }; };

/* ---------- samples for the 3-D view: part pixels every 5th row/column, tray pixels every 12th ---------- */
G.samples = () => { const P = G.pic(), out = []; for (let y = 2; y < P.H; y += 5) for (let x = 2; x < P.W; x += 5) { const j = y * P.W + x, part = P.truth[j] >= 0; if (!part && (x % 12 > 4 || y % 12 > 4)) continue;
    out.push({ rgb: [P.img.d[3 * j], P.img.d[3 * j + 1], P.img.d[3 * j + 2]], hsv: [P.hsv.d[3 * j], P.hsv.d[3 * j + 1], P.hsv.d[3 * j + 2]], k: P.truth[j] }); } return out; };
G.inside = (v, lo, hi) => v[0] >= lo[0] && v[0] <= hi[0] && v[1] >= lo[1] && v[1] <= hi[1] && v[2] >= lo[2] && v[2] <= hi[2];

/* ---------- the program walkthrough (section ▶ of the page) ----------
   the ranges in OpenCV's BGR order (cv.inRange on the picture as cv.imread gives it), the picked parts marked with white crosses
   (cv.drawMarker, MARKER_CROSS, size 20, thickness 2) and the parts cut out with cv.bitwise_and(img, img, mask=clean) */
G.BGR = key => G.PRE[key].rgb.map(v => [v[2], v[1], v[0]]);
G.cross = (img, picks, size = 20, col = [255, 255, 255]) => { const o = IP.rgb(img.w, img.h); o.d.set(img.d); const h = size >> 1, put = (x, y) => { if (x >= 0 && y >= 0 && x < img.w && y < img.h) o.d.set(col, 3 * (y * img.w + x)); };
  picks.forEach(p => { const cx = Math.round(p.x), cy = Math.round(p.y); for (let k = -h; k <= h; k++) for (let t = 0; t < 2; t++) { put(cx + k, cy - 1 + t); put(cx - 1 + t, cy + k); } }); return o; };
G.cut = (img, m) => { const o = IP.rgb(img.w, img.h); for (let i = 0; i < img.w * img.h; i++) if (m.d[i]) { o.d[3 * i] = img.d[3 * i]; o.d[3 * i + 1] = img.d[3 * i + 1]; o.d[3 * i + 2] = img.d[3 * i + 2]; } return o; };
/* the mask of a colour on any picture (the reader's own too): HSV ranges, red with its second range */
G.maskOf = (img, key, space = 'hsv') => { const p = G.PRE[key]; if (space !== 'hsv') return IP.inRange(img, p.rgb[0], p.rgb[1]); const hsv = IP.toHSV(img); let m = IP.inRange(hsv, p.hsv[0], p.hsv[1]); if (p.hsv2) m = IP.or(m, IP.inRange(hsv, p.hsv2[0], p.hsv2[1])); return m; };
})(typeof window !== 'undefined' ? window : globalThis);
