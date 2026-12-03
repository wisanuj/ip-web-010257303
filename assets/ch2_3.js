/* ch2_3.js — the numbers and pictures of page 2.3 (kinds of images: binary, gray, colour). Loads in deno too: no DOM at load time.
   CH2.types.caps(): bottle caps on a gray tray, 320 × 200, colour stored R, G, B (the generator of page 1.4, copied so the pages stay independent).
   CH2.types.strip(): a test strip of eight flat colour patches (problem 3: the plain mean against the weighted gray, and colours that share one gray).
   Gray is OpenCV's cv.cvtColor(img, cv.COLOR_BGR2GRAY) = IP.Y (0.299 R + 0.587 G + 0.114 B in 14-bit fixed point, rounded);
   the plain mean is what NumPy gives for img.mean(axis=2).astype(np.uint8), i.e. the mean cut down to a whole number. */
(function (global) {
'use strict';
const CH = global.CH2 = global.CH2 || {};
const IP = global.IP;
const S = CH.types = {};

/* ---------- the caps picture ---------- */
S.CAPS = [{ key: 'red', th: 'แดง', en: 'red', x: 72, y: 72, rgb: [220, 40, 40] }, { key: 'green', th: 'เขียว', en: 'green', x: 172, y: 58, rgb: [40, 170, 70] },
  { key: 'blue', th: 'น้ำเงิน', en: 'blue', x: 258, y: 104, rgb: [40, 80, 220] }, { key: 'yellow', th: 'เหลือง', en: 'yellow', x: 118, y: 148, rgb: [240, 210, 40] }];
let CAPS = null;
S.caps = () => { if (CAPS) return CAPS; const w = 320, h = 200, im = IP.rgb(w, h), rnd = IP.rng(9);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let c = null, k = 1;
    for (const p of S.CAPS) { const d = Math.hypot(x - p.x, y - p.y); if (d <= 30) { c = p.rgb; k = d < 20 ? 1 : d < 26 ? 0.92 - 0.01 * (d - 20) : 0.78; if (d >= 20) k += 0.02 * IP.gauss(rnd); break; } }
    if (c) { for (let j = 0; j < 3; j++) im.d[3 * i + j] = Math.round(c[j] * k); }
    else { const g = 150 + 25 * x / w + 3 * IP.gauss(rnd), sh = S.CAPS.some(p => Math.hypot(x - p.x - 5, y - p.y - 6) <= 31) ? 0.72 : 1; for (let j = 0; j < 3; j++) im.d[3 * i + j] = Math.round(g * sh); } }
  CAPS = im; return im; };
/* a cap's exact centre pixel (inside r < 20 there is no noise), and a point of plain tray away from the caps and their shadows */
S.capAt = key => { const p = S.CAPS.find(q => q.key === key); return { r: p.y, c: p.x }; };
S.TRAY = { r: 20, c: 300 };

/* ---------- the test strip: eight flat patches 64 × 64 on mid gray ---------- */
S.PATCH = [{ key: 'R', th: 'แดง', en: 'red', rgb: [200, 0, 0] }, { key: 'G', th: 'เขียว', en: 'green', rgb: [0, 200, 0] }, { key: 'B', th: 'น้ำเงิน', en: 'blue', rgb: [0, 0, 200] },
  { key: 'Y', th: 'เหลือง', en: 'yellow', rgb: [200, 200, 0] }, { key: 'O', th: 'ส้ม', en: 'orange', rgb: [200, 100, 50] }, { key: 'K', th: 'เทา', en: 'gray', rgb: [124, 124, 124] },
  { key: 'C', th: 'ฟ้า', en: 'cyan', rgb: [0, 200, 200] }, { key: 'W', th: 'ขาว', en: 'white', rgb: [230, 230, 230] }];
S.SW = 320; S.SH = 164; S.BG = 90;
/* where patch k sits: 2 rows × 4, 64 px squares, 12 px apart, 12 px margin */
S.patchBox = k => ({ x: 12 + (k % 4) * 76, y: 12 + Math.floor(k / 4) * 76, w: 64, h: 64 });
let STRIP = null;
S.strip = () => { if (STRIP) return STRIP; const im = IP.rgb(S.SW, S.SH); im.d.fill(S.BG);
  S.PATCH.forEach((p, k) => { const b = S.patchBox(k); for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { const i = y * S.SW + x; im.d[3 * i] = p.rgb[0]; im.d[3 * i + 1] = p.rgb[1]; im.d[3 * i + 2] = p.rgb[2]; } });
  STRIP = im; return im; };
/* which patch a pixel of the strip is in (−1: background) */
S.patchOf = (r, c) => S.PATCH.findIndex((_, k) => { const b = S.patchBox(k); return c >= b.x && c < b.x + b.w && r >= b.y && r < b.y + b.h; });

/* ---------- gray two ways, binary, and storage ---------- */
S.weighted = rgb => IP.Y(rgb[0], rgb[1], rgb[2]);
S.Yexact = rgb => 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
S.mean = rgb => Math.floor((rgb[0] + rgb[1] + rgb[2]) / 3);
S.meanImg = im => { const o = IP.img(im.w, im.h); for (let i = 0, n = im.w * im.h; i < n; i++) o.d[i] = Math.floor((im.d[3 * i] + im.d[3 * i + 1] + im.d[3 * i + 2]) / 3); return o; };
S.gray = (im, method = 'weighted') => method === 'mean' ? S.meanImg(im) : IP.grayOf(im);
S.rgbAt = (im, r, c) => { const i = 3 * (r * im.w + c); return [im.d[i], im.d[i + 1], im.d[i + 2]]; };
/* bits per pixel and bytes for a w × h picture of each kind; binary: 1 bit in theory (packed), but OpenCV keeps it as uint8 0/255 */
S.KIND = { colour: { bits: 24, th: 'สี', en: 'colour' }, gray: { bits: 8, th: 'เทา', en: 'gray' }, binary: { bits: 1, th: 'ไบนารี', en: 'binary' } };
S.bytes = (w, h, kind) => w * h * S.KIND[kind].bits / 8;
S.bytesCV = (w, h, kind) => w * h * (kind === 'colour' ? 3 : 1);
/* the yellow cap and the plain tray in gray: a threshold T between the two keeps them apart; T below both makes both white */
S.yellowTray = () => { const im = S.caps(), g = IP.grayOf(im), yc = S.capAt('yellow'), t = S.TRAY; return { yellow: g.d[yc.r * im.w + yc.c], tray: g.d[t.r * im.w + t.c] }; };

/* ---------- 3-D layers: a small copy of the caps (the planes are drawn from it); OpenCV's channel order: index 0 = B, 1 = G, 2 = R ---------- */
S.small = (n = 120) => { const im = S.caps(); return IP.resize(im, n, Math.round(n * im.h / im.w), 'area'); };
S.LAYERS = [{ k: 2, cv: 0, name: 'B', th: 'น้ำเงิน', en: 'blue', tint: [0.3, 0.5, 1] }, { k: 1, cv: 1, name: 'G', th: 'เขียว', en: 'green', tint: [0.3, 0.92, 0.4] }, { k: 0, cv: 2, name: 'R', th: 'แดง', en: 'red', tint: [1, 0.32, 0.28] }];
/* the brightest channel of a colour (ties: all of them) */
S.brightest = rgb => { const m = Math.max(...rgb); return ['R', 'G', 'B'].filter((_, j) => rgb[j] === m); };

/* ---------- the program walkthrough (section ▶) ---------- */
/* OpenCV's index of a channel in a BGR picture (b, g, r = cv.split(img)) against the R, G, B order the site stores */
S.chIndex = { B: 2, G: 1, R: 0 };
S.split = (im, name) => IP.channel(im, S.chIndex[name]);
/* bytes as NumPy reports them: colour 3 per pixel, gray and binary (uint8 0/255) 1, packed bits (np.packbits) 1/8 */
S.nbytes = im => im.w * im.h * (im.c === 3 ? 3 : 1);
S.packed = im => Math.ceil(im.w * im.h / 8);
S.PROG = { T: 130, at: { green: [58, 172], blue: [104, 258], red: [72, 72] } };
})(typeof window !== 'undefined' ? window : globalThis);
