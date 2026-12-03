/* ch1_1.js — the numbers and pictures of page 1.1 (machine vision: from light to a decision). Loads in deno too: no DOM at load time.
   CH1.washers(): a picture of eight washers on a belt, drawn by code: two are bad (one without its hole, one too small), with camera noise and dust.
   CH1.pipe(img, o): the inspection pipeline of the old slide 25, stage by stage: acquire → pre-process (GaussianBlur 5 × 5) → segment (Otsu)
   → locate and measure (connected components, holes) → compare with the specification → decide and send the result.
   CH1.line: the conveyor animation of problem 1 (a pattern of good and bad parts). CH1.tasks: the five key tasks of problem 3. */
(function (global) {
'use strict';
const CH = global.CH1 = global.CH1 || {};
const IP = global.IP;

/* ---------- the washers picture ---------- */
CH.W = { w: 320, h: 200, R: 22, r: 8, Rs: 17, rs: 7, spots: 24,
  parts: [[50, 58, 'ok'], [125, 58, 'ok'], [200, 58, 'nohole'], [275, 58, 'ok'], [50, 145, 'ok'], [125, 145, 'small'], [200, 145, 'ok'], [275, 145, 'ok']] };
CH.washers = (o = {}) => { const { w, h } = CH.W, rnd = IP.rng(o.seed || 21), im = IP.img(w, h), sig = o.noise ?? 14;
  const f = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 68 + 4 * Math.sin(x * 0.7) * Math.sin(y * 0.7) + 3 * ((y >> 3) & 1);
    for (const [cx, cy, k] of CH.W.parts) { const R = k === 'small' ? CH.W.Rs : CH.W.R, r = k === 'small' ? CH.W.rs : k === 'nohole' ? 0 : CH.W.r, d = Math.hypot(x - cx, y - cy);
      if (d <= R && d >= r) v = 176 + 14 * Math.cos((d - r) / (R - r) * Math.PI - Math.PI / 2) - 0.06 * (x - 160); }
    f[y * w + x] = v + sig * IP.gauss(rnd); }
  for (let k = 0; k < CH.W.spots; k++) { const x = 4 + Math.floor(rnd() * (w - 8)), y = 4 + Math.floor(rnd() * (h - 8)), s = rnd() < 0.5 ? 1 : 2;   // bright dust, 1 or 2 pixels across
    if (CH.W.parts.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < CH.W.R + 4)) continue; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) f[(y + j) * w + x + i] = 235; }
  for (let i = 0; i < w * h; i++) im.d[i] = Math.round(f[i]); return im; };

/* ---------- holes: background regions (4-connected) that do not touch the border, each given to the object that surrounds it ---------- */
CH.holes = (bw, L) => { const { w, h } = bw, inv = IP.img(w, h); for (let i = 0; i < w * h; i++) inv.d[i] = bw.d[i] ? 0 : 255;
  const B = IP.label(inv, 4), touch = new Uint8Array(B.n);
  for (let x = 0; x < w; x++) { touch[B.labels[x]] = 1; touch[B.labels[(h - 1) * w + x]] = 1; } for (let y = 0; y < h; y++) { touch[B.labels[y * w]] = 1; touch[B.labels[y * w + w - 1]] = 1; }
  const out = new Map(); for (let k = 1; k < B.n; k++) { if (touch[k]) continue; const s = B.stats[k], y = Math.round(s.cy); let x = s.x - 1;
    while (x >= 0 && !L.labels[y * w + x]) x--; const owner = x >= 0 ? L.labels[y * w + x] : 0; if (owner) out.set(owner, (out.get(owner) || 0) + s.area); }
  return out; };

/* ---------- the specification and the pipeline ---------- */
CH.SPEC = { areaLo: 1150, areaHi: 1450, minArea: 50, holeMin: 60 };
CH.pipe = (src, o = {}) => { const blur = o.blur !== false, minArea = o.filter === false ? 0 : CH.SPEC.minArea, S = CH.SPEC;
  const pre = blur ? IP.gaussBlur(src, 5) : src, T = IP.otsu(IP.hist(pre)).T, bw = IP.threshold(pre, T), L = IP.label(bw), holes = CH.holes(bw, L), parts = [];
  for (let k = 1; k < L.n; k++) { const s = L.stats[k]; if (s.area < minArea) continue; const hole = holes.get(k) || 0, okA = s.area >= S.areaLo && s.area <= S.areaHi, okH = hole >= S.holeMin;
    parts.push({ k, ...s, hole, okA, okH, ok: okA && okH }); }
  parts.forEach((p, i) => { p.id = i + 1; });
  const ng = parts.filter(p => !p.ok);
  return { pre, T, bw, L, parts, ng, nObj: L.n - 1, blur, minArea }; };
/* the reason a part fails, in words (th, en) */
CH.why = p => p.ok ? ['ผ่าน', 'pass'] : !p.okH && p.area > CH.SPEC.areaHi ? ['ไม่มีรู และพื้นที่เกิน', 'no hole, area too large'] : !p.okH ? ['ไม่มีรู', 'no hole']
  : p.area < CH.SPEC.areaLo ? ['พื้นที่เล็กเกิน', 'area too small'] : ['พื้นที่เกิน', 'area too large'];
/* the six stages, with the level of each (old slide 29: low = image → image, mid = image → attributes, high = attributes → understanding) */
CH.STAGES = [
  { key: 'acq', th: 'รับภาพ', en: 'acquire', lvl: '' },
  { key: 'pre', th: 'เตรียมภาพ', en: 'pre-process', lvl: 'low' },
  { key: 'seg', th: 'แบ่งส่วน', en: 'segment', lvl: 'mid' },
  { key: 'mea', th: 'หาตำแหน่งและวัด', en: 'locate and measure', lvl: 'mid' },
  { key: 'cmp', th: 'เทียบข้อกำหนด', en: 'compare with the spec', lvl: 'high' },
  { key: 'out', th: 'ตัดสินและส่งผล', en: 'decide and send', lvl: 'high' } ];

/* ---------- the conveyor of problem 1: a repeating pattern of parts; 2 of every 8 are bad ---------- */
CH.line = { pattern: ['ok', 'ok', 'nohole', 'ok', 'ok', 'ok', 'small', 'ok'], camX: 0, rejX: 0.7, gap: 0.32, x0: -1.25, x1: 1.25 };
/* parts on the belt at time t (s) for belt speed v (m/s): part i enters at x0 at time i·gap / v */
CH.line.at = (t, v) => { const L = CH.line, out = [], n = Math.floor(t * v / L.gap); for (let i = Math.max(0, n - 10); i <= n; i++) { const x = L.x0 + (t * v - i * L.gap); if (x > L.x1 + 0.3) continue; out.push({ i, x, kind: L.pattern[i % L.pattern.length] }); } return out; };
/* how many parts have passed the camera by time t, and how many of them were bad */
CH.line.counts = (t, v) => { const L = CH.line, n = Math.floor((t * v - (L.camX - L.x0)) / L.gap) + 1; if (n <= 0) return { n: 0, ng: 0 };
  let ng = 0; for (let i = 0; i < n; i++) if (L.pattern[i % L.pattern.length] !== 'ok') ng++; return { n, ng }; };

/* ---------- problem 3: the five key tasks of image processing (old slides 39–44), each with its own picture ---------- */
CH.tasks = () => { const base = CH.washers({ noise: 6 }), rnd = IP.rng(33);
  const dull = IP.lut(base, Uint8ClampedArray.from({ length: 256 }, (_, v) => Math.round(95 + v * 45 / 255)));   // enhancement: squeezed into 95…140
  const sp = IP.img(base.w, base.h); for (let i = 0; i < base.d.length; i++) { const r = rnd(); sp.d[i] = r < 0.04 ? 0 : r < 0.08 ? 255 : base.d[i]; }   // restoration: salt and pepper on 8 %
  const T = IP.otsu(IP.hist(base)).T, bw = IP.threshold(base, T), bad = IP.img(base.w, base.h); bad.d.set(bw.d);   // morphology: specks and pin-holes
  for (let k = 0; k < 400; k++) { const i = Math.floor(rnd() * bad.d.length); bad.d[i] = rnd() < 0.5 ? 255 : 0; }
  return { enh: { src: dull, out: IP.equalize(dull), ch: 4 }, res: { src: sp, out: IP.median(sp, 3), ch: 9 }, seg: { src: base, out: bw, ch: 5 },
    mor: { src: bad, out: IP.close(IP.open(bad, 3), 3), ch: 10 }, ana: { src: bw, out: bw, ch: 12, L: IP.label(IP.open(bw, 3)) } }; };
CH.TASKS = [
  { key: 'enh', th: 'ปรับภาพให้ดีขึ้น (enhancement)', en: 'enhancement', what: ['ทำให้ภาพดูดีขึ้นหรือเห็นรายละเอียดชัดขึ้น: ปรับความสว่างและความต่าง ลดสัญญาณรบกวน ทำให้คม histogram equalization', 'Make the picture look better or show more: brightness and contrast, noise reduction, sharpening, histogram equalization'], op: 'cv.equalizeHist(img)' },
  { key: 'res', th: 'ฟื้นฟูภาพ (restoration)', en: 'restoration', what: ['ซ่อมภาพที่เสียหายโดยใช้แบบจำลองของความเสียหาย: ลบภาพเบลอจากการเคลื่อนที่ ลบสัญญาณรบกวน เติมส่วนที่หายไป', 'Repair a damaged picture with a model of the damage: motion-blur removal, denoising, inpainting'], op: 'cv.medianBlur(img, 3)' },
  { key: 'seg', th: 'แบ่งส่วนภาพ (segmentation)', en: 'segmentation', what: ['แบ่งภาพเป็นบริเวณที่มีความหมาย: threshold หาขอบ หาวัตถุ', 'Split the picture into meaningful regions: thresholding, edge detection, object detection'], op: 'cv.threshold(img, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU)' },
  { key: 'mor', th: 'ประมวลผลรูปร่าง (morphology)', en: 'morphological processing', what: ['ใช้รูปร่างจัดการภาพไบนารี: erosion, dilation, opening, closing ลบจุดรบกวนและอุดรู', 'Use shapes on binary pictures: erosion, dilation, opening, closing; remove specks, fill pin-holes'], op: 'cv.morphologyEx(bw, cv.MORPH_OPEN, k)' },
  { key: 'ana', th: 'วิเคราะห์และเข้าใจภาพ (analysis)', en: 'analysis and understanding', what: ['ดึงข้อมูลระดับสูง: นับ วัด จำแนก ตรวจจับใบหน้า ติดตามวัตถุ วินิจฉัยภาพทางการแพทย์', 'Extract high-level information: count, measure, classify, detect faces, track objects, medical diagnosis'], op: 'cv.connectedComponentsWithStats(bw)' } ];

/* ---------- the program block by block (▶ section): the same inspection as OpenCV code runs it ----------
   cv.GaussianBlur (bit-exact) → Otsu → connectedComponentsWithStats (objects under minA pixels are dust) → holes with floodFill
   (fill_holes: flood the background from (0, 0), invert, OR; hole of object k = its filled area − its area) → the specification → the decision */
CH.prog = (img, o = {}) => { const k = o.k ?? 5, minA = o.minA ?? CH.SPEC.minArea, blur = k > 1 ? IP.GaussianBlur(img, k) : img, T = IP.otsu(IP.hist(blur)).T, bw = IP.threshold(blur, T);
  const L = IP.label(bw), F = IP.fillHoles(bw), L2 = IP.label(F), keep = []; for (let j = 1; j < L.n; j++) if (L.stats[j].area >= minA) keep.push(j);
  const parts = keep.map((j, i) => { const s = L.stats[j], hole = L2.stats[j] ? L2.stats[j].area - s.area : 0, okA = s.area >= CH.SPEC.areaLo && s.area <= CH.SPEC.areaHi, okH = hole >= CH.SPEC.holeMin;
    return { id: i + 1, k: j, ...s, hole, okA, okH, ok: okA && okH }; });
  return { k, minA, blur, T, bw, L, F, L2, n: L.n - 1, keep, parts, ng: parts.filter(q => !q.ok).map(q => q.id) }; };
/* a colour copy of a gray picture with a box round each part: green = pass, red = fail, yellow = not judged yet (judged = false) */
CH.boxes = (img, parts, judged = true) => { const o = IP.rgb(img.w, img.h); for (let i = 0; i < img.d.length; i++) o.d[3 * i] = o.d[3 * i + 1] = o.d[3 * i + 2] = img.d[i];
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= img.w || y >= img.h) return; const i = 3 * (y * img.w + x); o.d[i] = c[0]; o.d[i + 1] = c[1]; o.d[i + 2] = c[2]; };
  parts.forEach(q => { const c = !judged ? [250, 205, 60] : q.ok ? [40, 200, 90] : [235, 60, 60];
    for (let d = 0; d < 2; d++) { for (let x = q.x - 2 - d; x <= q.x + q.w + 1 + d; x++) { put(x, q.y - 2 - d, c); put(x, q.y + q.h + 1 + d, c); } for (let y = q.y - 2 - d; y <= q.y + q.h + 1 + d; y++) { put(q.x - 2 - d, y, c); put(q.x + q.w + 1 + d, y, c); } } });
  return o; };
})(typeof window !== 'undefined' ? window : globalThis);
