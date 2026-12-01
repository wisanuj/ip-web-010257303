/* ch2_1.js — the numbers and pictures of page 2.1 (an image is a matrix of numbers). Loads in deno too: no DOM at load time.
   CH2.m.nut(): a picture of a hex nut on a plate, drawn by code (240 × 160, gray). CH2.m.grid: a 4 × 6 picture for the coordinates problem.
   CH2.m.add(): uint8 addition the NumPy way (wraps modulo 256) and the cv.add way (saturates at 0 and 255). */
(function (global) {
'use strict';
const CH = global.CH2 = global.CH2 || {};
const IP = global.IP;
const M = CH.m = {};

/* ---------- a nut on a plate: a hexagon with a round hole, a darker chamfer ring, "M8" stamped on the face, light from the left ---------- */
M.nut = (o = {}) => { const w = o.w || 240, h = o.h || 160, rnd = IP.rng(o.seed || 5), im = IP.img(w, h), cx = 120, cy = 80, R = 58, r = 21;
  const stamp = new Uint8Array(w * h); IP.text(stamp, w, h, 'M8', 132, 104, 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    /* a regular hexagon with flat top and bottom: its "radius" in direction a */
    const ah = ((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6, Rh = R * Math.cos(Math.PI / 6) / Math.cos(ah);
    let v = 46 + 40 * (1 - x / w) + 6 * Math.sin(y * 0.35);                                   /* the plate: brighter on the left */
    if (d <= Rh && d > r) { v = 150 + 50 * (1 - x / w) - 25 * Math.max(0, (d - r) / (Rh - r) - 0.8) * 5 / 1; if (d < r + 4) v = 110; if (stamp[y * w + x]) v -= 70; }
    else if (d <= r) v = 28 + 10 * (1 - d / r);                                                   /* looking down the hole */
    im.d[y * w + x] = Math.round(v + 3 * IP.gauss(rnd)); }
  return im; };
/* ---------- the 4 × 6 picture of problem 2: a soft ramp with one bright pixel ---------- */
M.grid = IP.fromRows([[20, 40, 60, 80, 100, 120], [30, 50, 70, 90, 110, 130], [40, 60, 80, 250, 120, 140], [50, 70, 90, 110, 130, 150]]);
/* the three ways of writing the same pixel, row r and column c */
M.forms = (r, c) => ({ gonzalez: `f(${r}, ${c})`, numpy: `img[${r}, ${c}]`, cv: `(${c}, ${r})` });
/* ---------- memory: rows × columns × channels bytes for uint8 ---------- */
M.bytes = (w, h, ch = 1) => w * h * ch;
/* ---------- uint8 addition: NumPy wraps modulo 256, cv.add / cv.subtract saturate ---------- */
M.wrap = (v, d) => (((v + d) % 256) + 256) % 256;
M.sat = (v, d) => Math.max(0, Math.min(255, v + d));
M.add = (im, d, mode) => { const o = IP.img(im.w, im.h); let n = 0; const f = mode === 'numpy' ? M.wrap : M.sat;
  for (let i = 0; i < im.d.length; i++) { const v = im.d[i], s = v + d; o.d[i] = f(v, d); if (s > 255 || s < 0) n++; } return { out: o, n }; };
})(typeof window !== 'undefined' ? window : globalThis);
