/* ch3_1.js — the numbers and pictures of page 3.1 (colour models: RGB, HSV, CMY, YCrCb). Loads in deno too: no DOM at load time.
   The picture is IP.synth.sorting(): six colours of parts on a gray tray, the right third in shadow (45 % light).
   CH3.cm.sample(n): n pixels spread over the parts and the tray, with their RGB and HSV, for the 3-D point clouds.
   CMY / CMYK, YCrCb back to RGB, chroma or luma subsampling (why JPEG keeps colour coarse), and the planes of each model as gray pictures. */
(function (global) {
'use strict';
const CH = global.CH3 = global.CH3 || {};
const IP = global.IP;
const C = CH.cm = {};
let PIC = null;
C.pic = () => PIC || (PIC = IP.synth.sorting());

/* n pixels: about two thirds on the parts, the rest on the tray, picked with a fixed seed so the cloud is the same every time */
C.sample = (n = 600) => { const P = C.pic(), { w, h } = P.img, rnd = IP.rng(4), out = [], want = Math.round(n * 0.68);
  let tries = 0; while (out.length < n && tries < 50 * n) { tries++; const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h), i = y * w + x, part = P.truth[i] >= 0;
    if (part ? out.filter(q => q.part).length >= want : out.filter(q => !q.part).length >= n - want) continue;
    const rgb = [P.img.d[3 * i], P.img.d[3 * i + 1], P.img.d[3 * i + 2]]; out.push({ i, x, y, rgb, hsv: IP.hsv1(...rgb), part, k: P.truth[i], shade: x > w * 0.64 }); }
  return out; };

/* ---------- CMY and CMYK: ink for printing (subtractive): C = 255 − R, M = 255 − G, Y = 255 − B; K takes the common part ---------- */
C.cmy = ([r, g, b]) => [255 - r, 255 - g, 255 - b];
C.cmyk = rgb => { const [c, m, y] = C.cmy(rgb), k = Math.min(c, m, y); return [c - k, m - k, y - k, k]; };
/* ---------- YCrCb back to RGB (the inverse of IP.ycc1, in floating point) ---------- */
C.rgbOfYcc = (Y, cr, cb) => { const cl = v => Math.max(0, Math.min(255, Math.round(v)));
  return [cl(Y + 1.403 * (cr - 128)), cl(Y - 0.714 * (cr - 128) - 0.344 * (cb - 128)), cl(Y + 1.773 * (cb - 128))]; };
/* a picture's planes in a model, as three (or four) gray pictures: 'rgb', 'hsv' (H shown ×255/179), 'cmy', 'cmyk', 'ycc' */
C.planes = (im, model) => { const n = im.w * im.h, k = model === 'cmyk' ? 4 : 3, out = Array.from({ length: k }, () => IP.img(im.w, im.h));
  for (let i = 0; i < n; i++) { const rgb = [im.d[3 * i], im.d[3 * i + 1], im.d[3 * i + 2]];
    const v = model === 'hsv' ? (q => [Math.round(q[0] * 255 / 179), q[1], q[2]])(IP.hsv1(...rgb)) : model === 'cmy' ? C.cmy(rgb) : model === 'cmyk' ? C.cmyk(rgb) : model === 'ycc' ? IP.ycc1(...rgb) : rgb;
    for (let j = 0; j < k; j++) out[j].d[i] = v[j]; }
  return out; };
/* ---------- subsampling: keep one value per f × f block of the chroma (Cr, Cb) or of the luma (Y), then rebuild RGB ----------
   'chroma' is what JPEG and video do (4:2:0 is f = 2); 'luma' does the same to the brightness, for comparison */
C.subsample = (im, f, which) => { const { w, h } = im, n = w * h, Y = new Float32Array(n), Cr = new Float32Array(n), Cb = new Float32Array(n);
  for (let i = 0; i < n; i++) { const q = IP.ycc1(im.d[3 * i], im.d[3 * i + 1], im.d[3 * i + 2]); Y[i] = q[0]; Cr[i] = q[1]; Cb[i] = q[2]; }
  const block = A => { const o = new Float32Array(n); for (let by = 0; by < h; by += f) for (let bx = 0; bx < w; bx += f) { let s = 0, m = 0;
      for (let y = by; y < Math.min(h, by + f); y++) for (let x = bx; x < Math.min(w, bx + f); x++) { s += A[y * w + x]; m++; }
      for (let y = by; y < Math.min(h, by + f); y++) for (let x = bx; x < Math.min(w, bx + f); x++) o[y * w + x] = s / m; } return o; };
  const Yo = which === 'luma' ? block(Y) : Y, Cro = which === 'chroma' ? block(Cr) : Cr, Cbo = which === 'chroma' ? block(Cb) : Cb, o = IP.rgb(w, h);
  for (let i = 0; i < n; i++) { const q = C.rgbOfYcc(Yo[i], Cro[i], Cbo[i]); o.d[3 * i] = q[0]; o.d[3 * i + 1] = q[1]; o.d[3 * i + 2] = q[2]; }
  return o; };
/* the mean absolute difference between two colour pictures (over all channels) */
C.mad = (a, b) => { let s = 0; for (let i = 0; i < a.d.length; i++) s += Math.abs(a.d[i] - b.d[i]); return s / a.d.length; };
/* the error the eye notices most: the mean absolute change of the brightness Y */
C.yErr = (a, b) => { let s = 0; const n = a.w * a.h; for (let i = 0; i < n; i++) s += Math.abs(IP.Y(a.d[3 * i], a.d[3 * i + 1], a.d[3 * i + 2]) - IP.Y(b.d[3 * i], b.d[3 * i + 1], b.d[3 * i + 2])); return s / n; };
/* the sorting picture with fine dark print on the tray (small text shows what luma subsampling does to detail) */
let LAB = null;
C.labeled = () => { if (LAB) return LAB; const P = C.pic().img, o = IP.rgb(P.w, P.h); o.d.set(P.d); const m = new Uint8Array(P.w * P.h);
  IP.text(m, P.w, P.h, 'LOT 2569-B', 8, 200, 1); IP.text(m, P.w, P.h, 'SORT LINE 3', 8, 6, 1); IP.text(m, P.w, P.h, 'QC OK', 300, 6, 1);
  for (let i = 0; i < m.length; i++) if (m[i]) { o.d[3 * i] = 30; o.d[3 * i + 1] = 30; o.d[3 * i + 2] = 35; } LAB = o; return o; };
/* bytes per pixel kept: luma full, chroma at 1/f² (each of two planes) */
C.bytesPerPixel = f => 1 + 2 / (f * f);

/* ---------- the same colour in light and in shadow: one part of each, the centre pixel ---------- */
C.pair = key => { const P = C.pic(), S = IP.synth.SORT, k = S.findIndex(s => s.key === key), w = P.img.w;
  const on = P.parts.filter(p => p.k === k), lit = on.find(p => p.x < w * 0.6 - p.r), dark = on.find(p => p.x > w * 0.64 + p.r);
  const px = p => { const i = p.y * w + p.x; return [P.img.d[3 * i], P.img.d[3 * i + 1], P.img.d[3 * i + 2]]; };
  return lit && dark ? { lit: px(lit), dark: px(dark), litAt: [lit.x, lit.y], darkAt: [dark.x, dark.y] } : null; };
/* which colours have a part in light and a part in shadow */
C.pairKeys = () => IP.synth.SORT.map(s => s.key).filter(k => C.pair(k));

/* ---------- the program walkthrough (section ▶ of the page) ----------
   OpenCV's YCrCb → BGR for 8 bits in fixed point (coefficients × 2^14: 1.403, −0.714, −0.344, 1.773), the planes of a picture in YCrCb,
   and chroma or luma subsampling done the way the page's Python does it: cv.resize(INTER_AREA) down to (w // f, h // f), INTER_NEAREST back up,
   cv.merge, cv.COLOR_YCrCb2BGR. dY = the mean |change| of the gray picture (cv.COLOR_BGR2GRAY) */
C.ycc2rgb = (Y, Cr, Cb) => { const cr = Cr - 128, cb = Cb - 128, D = x => (x + 8192) >> 14, cl = v => Math.max(0, Math.min(255, v));
  return [cl(Y + D(cr * 22987)), cl(Y + D(cb * -5636 + cr * -11698)), cl(Y + D(cb * 29049))]; };
C.yccPlanes = im => { const n = im.w * im.h, P = [IP.img(im.w, im.h), IP.img(im.w, im.h), IP.img(im.w, im.h)];
  for (let i = 0; i < n; i++) { const q = IP.ycc1(im.d[3 * i], im.d[3 * i + 1], im.d[3 * i + 2]); P[0].d[i] = q[0]; P[1].d[i] = q[1]; P[2].d[i] = q[2]; } return P; };
C.subCV = (im, f, which = 'chroma') => { const [Y, Cr, Cb] = C.yccPlanes(im), w = im.w, h = im.h, n = w * h, ud = q => f <= 1 ? q : IP.resize(IP.resize(q, Math.floor(w / f), Math.floor(h / f), 'area'), w, h, 'nearest');
  const Yo = which === 'luma' ? ud(Y) : Y, Cro = which === 'chroma' ? ud(Cr) : Cr, Cbo = which === 'chroma' ? ud(Cb) : Cb, o = IP.rgb(w, h);
  for (let i = 0; i < n; i++) { const q = C.ycc2rgb(Yo.d[i], Cro.d[i], Cbo.d[i]); o.d[3 * i] = q[0]; o.d[3 * i + 1] = q[1]; o.d[3 * i + 2] = q[2]; }
  const g0 = IP.grayOf(im), g1 = IP.grayOf(o); let s = 0; for (let i = 0; i < n; i++) s += Math.abs(g0.d[i] - g1.d[i]); return { out: o, dY: s / n }; };
/* a pixel of a colour picture as OpenCV prints it: BGR order, NumPy's padding ([ 28 131 236]) */
C.npRow = v => { const s = v.map(String), L = Math.max(...s.map(x => x.length)); return '[' + s.map(x => x.padStart(L)).join(' ') + ']'; };
C.bgr = (im, x, y) => { const i = y * im.w + x; return [im.d[3 * i + 2], im.d[3 * i + 1], im.d[3 * i]]; };
/* the pixels the program prints: the orange part in the light (row 60, column 130) and in the shadow (row 165, column 305) */
C.PX = { lit: [130, 60], dark: [305, 165] };
/* one plane of a colour picture as gray (H shown ×255/179, as plt.imshow(..., vmin=0, vmax=179) would) */
C.plane = (im, model, k) => { const P = C.planes(im, model); return P[k]; };
})(typeof window !== 'undefined' ? window : globalThis);
