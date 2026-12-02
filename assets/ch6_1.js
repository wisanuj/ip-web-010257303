/* ch6_1.js — the numbers and pictures of page 6.1 (convolution step by step). Loads in deno too: no DOM at load time.
   CH6.conv.F: a 6 × 6 picture to filter by hand; KERNELS: box, Gaussian, sharpen and an asymmetric one; at(): one output pixel in full
   (window, products, sum, rounded value); shiftKernel(d): a kernel whose only 1 sits d columns right of the centre (correlation moves the
   picture left by d, convolution moves it right); ROW: the row [10, 20, 60] filtered with a 1 × 3 box under three borders. */
(function (global) {
'use strict';
const CH = global.CH6 = global.CH6 || {};
const IP = global.IP;
const V = CH.conv = {};

/* ---------- the 6 × 6 picture: a bright blob on a dark ground ---------- */
V.F = [[10, 10, 10, 10, 10, 10], [10, 10, 10, 80, 80, 80], [10, 10, 80, 200, 200, 80], [10, 80, 200, 250, 200, 80], [10, 80, 200, 200, 80, 10], [10, 10, 80, 80, 10, 10]];
V.img = () => IP.fromRows(V.F);
/* kernels: weights w and the number they are divided by (the sum of the weights when it is positive) */
V.KERNELS = {
  box: { w: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], div: 9, th: 'ค่าเฉลี่ย 3 × 3', en: 'box 3 × 3' },
  gauss: { w: [[1, 2, 1], [2, 4, 2], [1, 2, 1]], div: 16, th: 'ถ่วงน้ำหนัก (Gaussian)', en: 'weighted (Gaussian)' },
  sharp: { w: [[0, -1, 0], [-1, 5, -1], [0, -1, 0]], div: 1, th: 'เพิ่มความคม', en: 'sharpen' },
  odd: { w: [[1, 2, 3], [4, 5, 6], [7, 8, 9]], div: 45, th: 'ไม่สมมาตร', en: 'not symmetric' } };
V.K = name => V.KERNELS[name].w.map(r => r.map(v => v / V.KERNELS[name].div));
/* one output pixel of cv.filter2D (correlation): the window under the kernel, the products, their sum and the rounded, clipped value */
V.at = (F, name, r, c, border = 'reflect101') => { const im = Array.isArray(F) ? IP.fromRows(F) : F, k = V.KERNELS[name], win = IP.window(im, r, c, 3, border);
  const prod = win.map((row, j) => row.map((v, i) => v * k.w[j][i])), sum = prod.flat().reduce((a, b) => a + b, 0), val = sum / k.div;
  return { win, prod, sum, div: k.div, val, out: Math.max(0, Math.min(255, IP.rint(val))) }; };
/* the whole output of the small picture */
V.out = (name, border = 'reflect101') => IP.rows(IP.filter2D(V.img(), V.K(name), border));
/* the asked example: the Gaussian kernel at row 2, column 3 → 2510 / 16 = 156.875 → 157 (the box gives 1300 / 9 = 144.4 → 144) */
V.ASK = { r: 2, c: 3, name: 'gauss' };

/* ---------- correlation and convolution ---------- */
V.impulse = (n = 5, v = 1) => { const im = IP.img(n, n); im.d[(n * n - 1) / 2] = v; return im; };
/* the shift kernel: (2d + 1) × (2d + 1), all zero except a 1 that sits d columns right of the centre */
V.shiftKernel = d => { const n = 2 * d + 1, K = Array.from({ length: n }, () => new Array(n).fill(0)); K[d][2 * d] = 1; return K; };
/* how far the content moved (columns, + = right): the shift that matches out to img best, searched in −15…15 */
V.moved = (img, out, lim = 15) => { let best = 0, err = Infinity; for (let s = -lim; s <= lim; s++) { let e = 0, n = 0;
    for (let y = 0; y < img.h; y++) for (let x = lim; x < img.w - lim; x++) { const d = out.d[y * img.w + x] - img.d[y * img.w + x - s]; e += d * d; n++; } if (e / n < err) { err = e / n; best = s; } } return best; };

/* ---------- borders: the row [10, 20, 60] with a 1 × 3 box ---------- */
V.ROW = [10, 20, 60];
V.rowBox = border => { const im = IP.fromRows([V.ROW]), pad = Array.from(IP.copyMakeBorder(im, 0, 0, 1, 1, border).d), out = Array.from(IP.filter2D(im, [[1 / 3, 1 / 3, 1 / 3]], border).d);
  return { pad, out, first: (pad[0] + pad[1] + pad[2]) / 3 }; };
/* the board blurred with a big box under a border: the mean of the outermost rows and columns (where the border matters) and of the inside */
V.edgeMean = (im, w = 2) => { let s = 0, n = 0; for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (y < w || x < w || y >= im.h - w || x >= im.w - w) { s += im.d[y * im.w + x]; n++; } return s / n; };
/* output sizes: OpenCV keeps M × N; without padding ('valid') M − m + 1; the full convolution M + m − 1 */
V.sizes = (M, N, m) => ({ same: [M, N], valid: [M - m + 1, N - m + 1], full: [M + m - 1, N + m - 1] });
})(typeof window !== 'undefined' ? window : globalThis);
