/* ch1_4.js — the numbers and pictures of page 1.4 (imaging across the spectrum, and the first program in the lab).
   CH1.spec.BANDS   the electromagnetic bands (wavelength limits in metres, bar widths for drawing, texts)
   CH1.spec.pcb()   one synthetic circuit board seen three ways: visible (colour), X-ray (transmission) and thermal infrared (°C + false colour)
   CH1.spec.caps()  a synthetic colour picture (bottle caps on a gray tray) for cv.imread / shape / BGR
   Everything is drawn by code (no textbook or slide picture). Loads in deno too: no DOM at load time. */
(function (global) {
'use strict';
const CH = global.CH1 = global.CH1 || {};
const IP = global.IP;
const S = CH.spec = {};

/* ---------- photons: E = hc / λ ---------- */
S.HC = 1239.84198;   // eV · nm
S.energy = lam => S.HC / (lam * 1e9);   // λ in metres → eV
S.fmtLen = m => { const u = [[1e3, 'km'], [1, 'm'], [1e-3, 'mm'], [1e-6, 'µm'], [1e-9, 'nm'], [1e-12, 'pm'], [1e-15, 'fm']]; for (const [k, n] of u) if (m >= k * 0.9999) return `${+(m / k).toPrecision(3)} ${n}`; return `${m} m`; };
S.fmtE = e => { const u = [[1e9, 'GeV'], [1e6, 'MeV'], [1e3, 'keV'], [1, 'eV'], [1e-3, 'meV'], [1e-6, 'µeV'], [1e-9, 'neV']]; for (const [k, n] of u) if (e >= k * 0.9999) return `${+(e / k).toPrecision(3)} ${n}`; return `${+e.toPrecision(3)} eV`; };
/* bands, short to long wavelength. lo/hi in metres (customary limits; in practice they overlap). w: width of the band on the drawn bar
   (log scale inside a band, the visible band widened so it can be seen). col: a colour for the bar ('rainbow' = the visible colours) */
S.BANDS = [
  { k: 'gamma', lo: 1e-14, hi: 1e-11, w: 50, col: '#7b3fa0', th: 'รังสีแกมมา', en: 'Gamma rays',
    how: ['มาจากนิวเคลียสของอะตอม: ฉีดสารกัมมันตรังสีเข้าร่างกาย ตัวคนไข้จึงเป็นแหล่งรังสี กล้องแกมมาวัดว่ารังสีออกมาจากตรงไหนมาก', 'Comes from atomic nuclei: a radioactive tracer is injected, so the patient is the source; a gamma camera measures where most rays come out'],
    use: [['PET (positron emission tomography) หาเนื้อเยื่อที่ใช้น้ำตาลมาก เช่น เนื้องอก', 'PET (positron emission tomography): finds tissue that uses a lot of sugar, such as a tumour'], ['สแกนกระดูกทั้งตัว', 'whole-body bone scans'], ['ดาราศาสตร์: ซากซูเปอร์โนวาและหลุมดำ', 'astronomy: supernova remnants and black holes']],
    pass: ['ผ่านเกือบทุกอย่าง ต้องกั้นด้วยตะกั่วหนา', 'passes through almost anything; needs thick lead to stop it'] },
  { k: 'xray', lo: 1e-11, hi: 1e-8, w: 56, col: '#3f5fbf', th: 'รังสีเอกซ์', en: 'X-rays',
    how: ['ยิงรังสีผ่านวัตถุไปยังตัวรับด้านหลัง ส่วนที่หนาแน่น (กระดูก โลหะ ตะกั่วบัดกรี) ดูดกลืนมากจึงเป็นเงามืด CT ถ่ายหลายมุมแล้วคำนวณภาพตัดขวาง', 'Shines through the object onto a detector behind it; dense parts (bone, metal, solder) absorb more and cast dark shadows. CT takes many angles and computes slices'],
    use: [['ภาพเอกซเรย์และ CT ทางการแพทย์', 'medical radiographs and CT'], ['ตรวจแผงวงจร: ลูกบัดกรีใต้ชิป โพรงอากาศ ชิ้นส่วนหาย ลายทองแดงขาด', 'circuit board inspection: solder balls under chips, voids, missing parts, broken traces'], ['ตรวจกระเป๋าที่สนามบิน และรอยร้าวในงานหล่อ', 'airport baggage, cracks in castings']],
    pass: ['ผ่านเนื้อเยื่อ พลาสติก และวัสดุเบา ถูกหยุดด้วยโลหะหนักและกระดูก', 'passes through tissue, plastic and light materials; stopped by heavy metals and bone'] },
  { k: 'uv', lo: 1e-8, hi: 4e-7, w: 44, col: '#8a5cf0', th: 'อัลตราไวโอเลต', en: 'Ultraviolet',
    how: ['ฉาย UV ให้สารบางชนิดเรืองแสง (fluorescence) แล้วถ่ายแสงที่เรืองออกมาด้วยกล้องที่กรองแสง UV ออก', 'UV makes some substances glow (fluorescence); a camera with a UV-blocking filter photographs the glow'],
    use: [['กล้องจุลทรรศน์ฟลูออเรสเซนซ์ในงานชีววิทยา', 'fluorescence microscopy in biology'], ['ตรวจกาว สารเคลือบ และรอยปนเปื้อนบนชิ้นงาน', 'inspecting glue, coatings and contamination on parts'], ['ลิโทกราฟีและเลเซอร์ในการผลิตชิป', 'lithography and lasers in chip making']],
    pass: ['ไม่ทะลุวัตถุ ส่วนใหญ่ถูกดูดกลืนที่ผิว', 'does not go through objects; mostly absorbed at the surface'] },
  { k: 'vis', lo: 4e-7, hi: 7e-7, w: 70, col: 'rainbow', th: 'แสงที่ตามองเห็น', en: 'Visible light',
    how: ['แสงจากหลอดไฟสะท้อนผิววัตถุเข้าเลนส์ เซนเซอร์ CCD หรือ CMOS แปลงเป็นค่าความสว่างของแต่ละพิกเซล เห็นเฉพาะผิวด้านนอก', 'Light from lamps reflects off the surface into the lens; a CCD or CMOS sensor turns it into pixel brightness. Only the outer surface is seen'],
    use: [['ตรวจชิ้นงานบนสายการผลิต', 'inspecting parts on production lines'], ['กล้องวงจรปิดตรวจจับคนเดินถนน และ VAR ในฟุตบอล', 'CCTV pedestrian detection, and VAR in football'], ['อ่านบาร์โค้ดและ QR code ป้ายทะเบียนรถ และปลดล็อกโทรศัพท์ด้วยใบหน้า', 'barcodes and QR codes, licence plates, face unlock']],
    pass: ['ไม่ทะลุวัตถุทึบแสง', 'does not go through opaque objects'] },
  { k: 'ir', lo: 7e-7, hi: 1e-3, w: 62, col: '#c0392b', th: 'อินฟราเรด', en: 'Infrared',
    how: ['วัตถุทุกชิ้นที่อุ่นแผ่รังสีอินฟราเรดเอง กล้องความร้อน (ช่วง 8–14 µm) วัดรังสีนี้แล้วแปลงเป็นอุณหภูมิ ไม่ต้องมีไฟส่อง', 'Every warm object gives off infrared by itself; a thermal camera (8–14 µm) measures it and converts it to temperature, with no lamp needed'],
    use: [['หาจุดร้อนในแผงวงจร มอเตอร์ และตู้ไฟฟ้า', 'hot spots in circuit boards, motors and switchboards'], ['ตรวจฉนวนอาคารและการรั่วของความร้อน', 'building insulation and heat leaks'], ['กล้องมองกลางคืนและดาวเทียมสำรวจโลก', 'night vision and Earth-observation satellites']],
    pass: ['เห็นความร้อนที่ผิว ไม่ทะลุแผ่นโลหะหรือแก้วหนา', 'sees heat at the surface; does not go through metal or thick glass'] },
  { k: 'micro', lo: 1e-3, hi: 1, w: 50, col: '#d68910', th: 'ไมโครเวฟ', en: 'Microwaves',
    how: ['เรดาร์ส่งคลื่นออกไปแล้วรับคลื่นที่สะท้อนกลับ เวลาที่ใช้บอกระยะทาง ใช้ได้ทั้งกลางคืนและผ่านเมฆ', 'Radar sends waves out and receives the echoes; the delay gives the distance. Works at night and through clouds'],
    use: [['ภาพเรดาร์จากดาวเทียมและเครื่องบิน เช่น ภูเขาที่อยู่ใต้เมฆ', 'satellite and aircraft radar images, such as mountains under cloud'], ['เรดาร์รถยนต์', 'car radar']],
    pass: ['ทะลุเมฆ ฝน และควัน', 'passes through cloud, rain and smoke'] },
  { k: 'radio', lo: 1, hi: 1e4, w: 50, col: '#b7950b', th: 'คลื่นวิทยุ', en: 'Radio waves',
    how: ['คลื่นยาวเกินกว่าจะโฟกัสด้วยเลนส์ให้เห็นรายละเอียด MRI จึงใช้สนามแม่เหล็กที่เปลี่ยนตามตำแหน่ง ให้สัญญาณวิทยุจากแต่ละจุดในร่างกายมีความถี่ต่างกัน แล้วคำนวณเป็นภาพ', 'The waves are too long to focus with a lens; MRI instead uses a magnetic field that varies with position, so the radio signal from each point has its own frequency, and computes the picture'],
    use: [['MRI (magnetic resonance imaging) ภาพเนื้อเยื่ออ่อนทางการแพทย์', 'MRI (magnetic resonance imaging): soft tissue in medicine'], ['กล้องโทรทรรศน์วิทยุในดาราศาสตร์', 'radio telescopes in astronomy']],
    pass: ['ผ่านร่างกายได้', 'passes through the body'] } ];
S.OTHER = [['อัลตราซาวด์: คลื่นเสียงความถี่สูงสะท้อนจากเนื้อเยื่อ (ทารกในครรภ์ อวัยวะภายใน)', 'Ultrasound: high-frequency sound echoing off tissue (unborn babies, internal organs)'],
  ['กล้องจุลทรรศน์อิเล็กตรอน: ใช้ลำอิเล็กตรอนแทนแสง เห็นรายละเอียดระดับนาโนเมตร', 'Electron microscopy: a beam of electrons instead of light, details down to nanometres'],
  ['ภาพที่คอมพิวเตอร์สร้าง: กราฟิก แบบจำลอง และภาพสังเคราะห์ (เช่น ทุกภาพในหน้านี้)', 'Computer-generated images: graphics, simulations and synthetic pictures (every picture on this page)']];
S.band = k => S.BANDS.find(b => b.k === k);
S.bandOf = lam => S.BANDS.find(b => lam >= b.lo && lam < b.hi) || null;
/* x position (0…1 along the drawn bar) of a wavelength, and the band at a position */
S.barW = S.BANDS.reduce((s, b) => s + b.w, 0);
S.xOf = lam => { let x = 0; for (const b of S.BANDS) { if (lam < b.hi || b === S.BANDS[S.BANDS.length - 1]) { const f = (Math.log10(lam) - Math.log10(b.lo)) / (Math.log10(b.hi) - Math.log10(b.lo)); return (x + Math.max(0, Math.min(1, f)) * b.w) / S.barW; } x += b.w; } return 1; };
S.bandAtX = f => { let x = 0; for (const b of S.BANDS) { x += b.w; if (f * S.barW <= x) return b; } return S.BANDS[S.BANDS.length - 1]; };
/* the colour of visible light of wavelength λ (nm), a common approximation for drawing */
S.rgbOf = nm => { let r = 0, g = 0, b = 0;
  if (nm < 440) { r = -(nm - 440) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = -(nm - 510) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = -(nm - 645) / 65; } else r = 1;
  const k = nm < 420 ? 0.3 + 0.7 * (nm - 380) / 40 : nm > 680 ? 0.3 + 0.7 * (750 - nm) / 70 : 1; return [r, g, b].map(v => Math.round(255 * Math.max(0, v) * Math.max(0.3, Math.min(1, k)))); };

/* ---------- false colour for temperature: matplotlib's "inferno" (cv.COLORMAP_INFERNO) through 8 stops ---------- */
const INF = [[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99], [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]];
S.inferno = f => { f = Math.max(0, Math.min(1, f)) * (INF.length - 1); const i = Math.min(INF.length - 2, Math.floor(f)), t = f - i; return INF[i].map((v, k) => Math.round(v + (INF[i + 1][k] - v) * t)); };
S.TLO = 25; S.THI = 100;   // the temperature range of the false colour, °C

/* ---------- one circuit board (400 × 260 px, 0.1 mm per pixel), built once ----------
   A BGA-style chip U1 hides 5 × 5 solder balls; balls [1][3] and [3][1] have voids; the trace from ball [2][0] is broken under the package.
   U2 a voltage regulator (warm), R1–R3 resistors, R2 overloaded (hottest). Returns
   { w, h, vis (rgb), xray (gray: bright = the X-rays got through), temp (Float32 °C), ir (rgb, inferno), parts, balls, voids, gap, pkg, hot } */
let PCB = null;
S.pcb = () => { if (PCB) return PCB;
  const w = 400, h = 260, n = w * h, rnd = IP.rng(42), vis = new Float32Array(3 * n), A = new Float32Array(n), T = new Float32Array(n);
  const set = (i, c) => { vis[3 * i] = c[0]; vis[3 * i + 1] = c[1]; vis[3 * i + 2] = c[2]; };
  const rect = (x0, y0, x1, y1, fn) => { for (let y = Math.max(0, Math.floor(y0)); y < Math.min(h, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(w, Math.ceil(x1)); x++) fn(y * w + x, x, y); };
  const disc = (cx, cy, r, fn) => rect(cx - r - 1, cy - r - 1, cx + r + 2, cy + r + 2, (i, x, y) => { const d = Math.hypot(x - cx, y - cy); if (d <= r) fn(i, d, x, y); });
  const MASK = [28, 104, 62], CU = [62, 150, 92], SILK = [236, 236, 230], METAL = [178, 178, 184], BLACK = [26, 26, 30];
  /* the board: solder mask over glass fibre (a faint weave); X-rays lose a little in it */
  for (let i = 0; i < n; i++) { const x = i % w, y = (i / w) | 0, k = 1 + 0.025 * Math.sin(x * 0.7) * Math.sin(y * 0.7); set(i, MASK.map(v => v * k)); A[i] = 0.25; }
  /* mounting holes with copper rings */
  [[14, 14], [386, 14], [14, 246], [386, 246]].forEach(([cx, cy]) => disc(cx, cy, 10, (i, d) => { if (d > 6) { set(i, [205, 165, 85]); A[i] += 0.5; } else { set(i, [38, 38, 42]); A[i] = 0; } }));
  /* the chip U1 and its balls: pitch 20 px (2 mm), ball radius 6.5 px */
  const bx = (r, c) => [80 + 20 * c, 90 + 20 * r], RB = 6.5, balls = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) balls.push({ r, c, x: bx(r, c)[0], y: bx(r, c)[1] });
  const voids = [{ r: 1, c: 3, dx: 1.6, dy: -1.2, rv: 2.8 }, { r: 3, c: 1, dx: -1.4, dy: 1.6, rv: 2.5 }];
  /* copper traces from the outer balls outwards; the trace of ball [2][0] has a gap under the package */
  const gap = { x0: 61, x1: 66, y: bx(2, 0)[1] }, traces = [];
  for (let k = 0; k < 5; k++) { traces.push([bx(k, 0), [20, bx(k, 0)[1]]]); traces.push([bx(0, k), [bx(0, k)[0], 34]]); traces.push([bx(4, k), [bx(4, k)[0], 226]]); }
  traces.push([bx(2, 4), [262, bx(2, 4)[1]], [262, 186], [282, 186]]);   // to R2
  traces.push([bx(1, 4), [236, bx(1, 4)[1]], [236, 92], [292, 92]]);     // to the regulator
  const cu = new Uint8Array(n);
  traces.forEach(p => { for (let k = 0; k + 1 < p.length; k++) { const a = p[k], b = p[k + 1], m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])), flat = a[1] === gap.y && b[1] === gap.y;
    for (let s = 0; s <= m; s++) { const x = Math.round(a[0] + (b[0] - a[0]) * s / m), y = Math.round(a[1] + (b[1] - a[1]) * s / m);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; if (flat && xx >= gap.x0 && xx <= gap.x1) continue; cu[yy * w + xx] = 1; } } } });
  for (let i = 0; i < n; i++) if (cu[i]) { set(i, CU); A[i] += 0.5; }
  /* balls (seen by X-rays only: the package covers them): a sphere's thickness profile; a void takes some of it away */
  balls.forEach(b => disc(b.x, b.y, RB, (i, d) => { A[i] += 2.6 * Math.sqrt(1 - (d / RB) ** 2); }));
  voids.forEach(v => { const b = balls.find(q => q.r === v.r && q.c === v.c); v.x = b.x + v.dx; v.y = b.y + v.dy; disc(v.x, v.y, v.rv, (i, d) => { A[i] -= 2.6 * (v.rv / RB) * Math.sqrt(1 - (d / v.rv) ** 2); }); });
  /* the package of U1: black mould, a pin-1 dot and printed text; the silicon die inside adds a little */
  const pkg = { x0: 66, y0: 76, x1: 174, y1: 184 };
  rect(pkg.x0, pkg.y0, pkg.x1, pkg.y1, (i, x, y) => { set(i, BLACK.map(v => v + 4 * Math.sin(x * 0.3) * Math.sin(y * 0.4))); A[i] += 0.15; });
  rect(96, 106, 144, 154, i => { A[i] += 0.1; });
  disc(74, 84, 3, i => set(i, [70, 70, 76]));
  const tm = new Uint8Array(n); IP.text(tm, w, h, 'IC2569', 84, 118, 2); IP.text(tm, w, h, 'KMUTNB', 84, 140, 2);
  for (let i = 0; i < n; i++) if (tm[i]) set(i, [200, 200, 196]);
  /* U2, the regulator: metal tab with a hole, black body, three legs */
  rect(292, 40, 340, 66, (i, x, y) => { const hole = Math.hypot(x - 316, y - 52) < 5; set(i, hole ? MASK : METAL); A[i] += hole ? 0 : 1.6; });
  rect(294, 66, 338, 98, i => { set(i, BLACK); A[i] += 0.3; });
  [302, 316, 330].forEach(x => rect(x - 2, 98, x + 3, 118, i => { set(i, METAL); A[i] += 0.8; }));
  /* resistors R1–R3: metal end caps, black body, a printed code */
  const R = [{ name: 'R1', x: 300, y: 156, dT: 9 }, { name: 'R2', x: 300, y: 186, dT: 66 }, { name: 'R3', x: 300, y: 216, dT: 12 }];
  R.forEach(q => rect(q.x - 18, q.y - 8, q.x + 18, q.y + 8, (i, x) => { const cap = x < q.x - 12 || x >= q.x + 12; set(i, cap ? METAL : BLACK); A[i] += cap ? 0.9 : 0.35; }));
  const rt = new Uint8Array(n); R.forEach(q => IP.text(rt, w, h, '1R0', q.x - 8, q.y - 3, 1)); for (let i = 0; i < n; i++) if (rt[i]) set(i, [210, 210, 205]);
  /* capacitors C1, C2 beside the chip */
  [[196, 96], [196, 164]].forEach(([x, y]) => rect(x - 9, y - 5, x + 9, y + 5, (i, xx) => { const cap = xx < x - 6 || xx >= x + 6; set(i, cap ? METAL : [196, 160, 110]); A[i] += cap ? 0.8 : 0.4; }));
  /* silkscreen labels (ink: nothing for X-rays) */
  const sk = new Uint8Array(n); IP.text(sk, w, h, 'U1', 66, 62, 2); IP.text(sk, w, h, 'U2', 346, 44, 2); R.forEach(q => IP.text(sk, w, h, q.name, q.x + 24, q.y - 6, 2)); IP.text(sk, w, h, 'C1', 210, 90, 1); IP.text(sk, w, h, 'C2', 210, 158, 1);
  for (let i = 0; i < n; i++) if (sk[i]) set(i, SILK);
  /* temperature: room 30 °C plus Gaussian heat spots spread by the board */
  const spots = [{ x: 120, y: 130, dT: 16, s: 34 }, { x: 316, y: 80, dT: 42, s: 20 }, ...R.map(q => ({ x: q.x, y: q.y, dT: q.dT, s: 9 }))];
  for (let i = 0; i < n; i++) { const x = i % w, y = (i / w) | 0; let t = 30; for (const p of spots) t += p.dT * Math.exp(-((x - p.x) ** 2 + (y - p.y) ** 2) / (2 * p.s * p.s)); T[i] = t + 0.3 * IP.gauss(rnd); }
  /* the three pictures */
  const V = IP.rgb(w, h), X = IP.img(w, h), I = IP.rgb(w, h);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) V.d[3 * i + k] = Math.round(vis[3 * i + k] + 3 * IP.gauss(rnd));
    X.d[i] = Math.round(10 + 235 * Math.exp(-A[i]) + 2 * IP.gauss(rnd));
    const c = S.inferno((T[i] - S.TLO) / (S.THI - S.TLO)); I.d[3 * i] = c[0]; I.d[3 * i + 1] = c[1]; I.d[3 * i + 2] = c[2]; }
  const at = (x, y) => T[Math.round(y) * w + Math.round(x)];
  const parts = [{ name: 'U1', x: 120, y: 130, T: at(120, 130) }, { name: 'U2', x: 316, y: 82, T: at(316, 82) }, ...R.map(q => ({ name: q.name, x: q.x, y: q.y, T: at(q.x, q.y) }))];
  PCB = { w, h, vis: V, xray: X, temp: T, ir: I, A, parts, balls, voids, gap, RB, pkg, hot: parts.slice().sort((a, b) => b.T - a.T)[0] };
  return PCB; };

/* ---------- a colour picture for the first program: bottle caps on a gray tray, 320 × 200, stored R, G, B ----------
   inside r < 20 of each cap the colour is exact (no noise), so the page can quote img[row, col] */
S.CAPS = [{ name: 'red', th: 'แดง', x: 72, y: 72, rgb: [220, 40, 40] }, { name: 'green', th: 'เขียว', x: 172, y: 58, rgb: [40, 170, 70] },
  { name: 'blue', th: 'น้ำเงิน', x: 258, y: 104, rgb: [40, 80, 220] }, { name: 'yellow', th: 'เหลือง', x: 118, y: 148, rgb: [240, 210, 40] }];
let CAPS = null;
S.caps = () => { if (CAPS) return CAPS; const w = 320, h = 200, im = IP.rgb(w, h), rnd = IP.rng(9);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let c = null, k = 1;
    for (const p of S.CAPS) { const d = Math.hypot(x - p.x, y - p.y); if (d <= 30) { c = p.rgb; k = d < 20 ? 1 : d < 26 ? 0.92 - 0.01 * (d - 20) : 0.78; if (d >= 20) k += 0.02 * IP.gauss(rnd); break; } }
    if (c) { for (let j = 0; j < 3; j++) im.d[3 * i + j] = Math.round(c[j] * k); }
    else { const g = 150 + 25 * x / w + 3 * IP.gauss(rnd), sh = S.CAPS.some(p => Math.hypot(x - p.x - 5, y - p.y - 6) <= 31) ? 0.72 : 1; for (let j = 0; j < 3; j++) im.d[3 * i + j] = Math.round(g * sh); } }
  CAPS = im; return im; };
/* what Python prints: the shape tuple, one pixel in OpenCV's B, G, R order, and the smallest and largest value */
S.shapeOf = im => im.c === 3 ? `(${im.h}, ${im.w}, 3)` : `(${im.h}, ${im.w})`;
S.bgrAt = (im, r, c) => { const i = 3 * (r * im.w + c); return [im.d[i + 2], im.d[i + 1], im.d[i]]; };
S.minMax = im => { let lo = 255, hi = 0; for (const v of im.d) { if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; };

/* ---------- the program block by block (▶ section): the first OpenCV program on caps.png ----------
   cv.imread gives B, G, R; plt.imshow expects R, G, B, so showing it unconverted swaps red and blue; cv.split, cv.COLOR_BGR2GRAY */
S.chanMeans = im => { const s = [0, 0, 0], n = im.w * im.h; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) s[k] += im.d[3 * i + k]; return { b: s[2] / n, g: s[1] / n, r: s[0] / n }; };
})(typeof window !== 'undefined' ? window : globalThis);
