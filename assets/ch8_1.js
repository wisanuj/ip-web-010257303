/* ch8_1.js — the numbers and pictures of page 8.1 (frequencies in a picture). Loads in deno too: no DOM at load time.
   CH8.freq.F4: the four-pixel row 100, 140, 100, 60 (= 100 + 40·sin(2πx/4)) whose DFT is worked by hand; dft(f): the DFT as the sum of
   Gonzalez eq. 4-44, term by term; row(): a row built from a mean and waves; grating(): f(x, y) = 128 + A·cos(2π(u₀x/M + v₀y/N));
   fromDots(): a picture made by the inverse DFT from dots placed on a centred spectrum; barcode/hbars/boardCrop: pictures for problem 3;
   interfere()/peaks(): the program's periodic interference on the board and the search for its two dots. */
(function (global) {
'use strict';
const CH = global.CH8 = global.CH8 || {};
const IP = global.IP;
const D = CH.freq = {};
const TAU = 2 * Math.PI;

/* ---------- 1. a four-point DFT by hand ---------- */
D.F4 = [100, 140, 100, 60];
/* the DFT as the sum F(u) = Σ f(x)·e^(−j2πux/M), with every term kept: terms[u][x] = { c: cos, s: −sin, re, im } */
D.dft = f => { const M = f.length, re = [], im = [], terms = [];
  for (let u = 0; u < M; u++) { let a = 0, b = 0; const row = [];
    for (let x = 0; x < M; x++) { const th = TAU * u * x / M, c = Math.cos(th), s = -Math.sin(th), r = f[x] * c, i = f[x] * s; a += r; b += i; row.push({ c, s, re: r, im: i }); }
    re.push(a); im.push(b); terms.push(row); }
  return { re, im, terms, abs: re.map((a, u) => Math.hypot(a, im[u])) }; };
/* a row of M samples: mean + Σ A·cos(2π·u·x/M + φ) (φ in degrees) */
D.row = (M, mean, waves) => Array.from({ length: M }, (_, x) => mean + waves.reduce((s, w) => s + w.A * Math.cos(TAU * w.u * x / M + w.ph * Math.PI / 180), 0));
/* the asked row: 100 + 40·cos(2πx/4 − 90°) = 100 + 40·sin(2πx/4) */
D.ASK1 = { M: 4, mean: 100, waves: [{ A: 40, u: 1, ph: -90 }] };
/* clean small numbers for printing (−0 → 0, 1e-14 → 0) */
D.clean = (v, d = 6) => { const r = Math.round(v * Math.pow(10, d)) / Math.pow(10, d); return r === 0 ? 0 : r; };

/* ---------- 2. a grating is two dots ---------- */
D.SIZE = 128;
/* f(x, y) = mean + A·cos(2π(u₀x/M + v₀y/N)), x the row, y the column (Gonzalez), as floats (no rounding) */
D.grating = (u0, v0, A, M = D.SIZE, N = D.SIZE, mean = 128) => { const o = IP.fimg(N, M);
  for (let x = 0; x < M; x++) for (let y = 0; y < N; y++) o.f[x * N + y] = mean + A * Math.cos(TAU * (u0 * x / M + v0 * y / N)); return o; };
/* |F| after fftshift */
D.specAbs = img => IP.cabs(IP.fftshift(IP.fft2(img)));
/* the non-zero points of a centred spectrum (|F| above rel·max): { r, c, du, dv, a } with du, dv measured from the centre */
D.dots = (A, rel = 1e-9) => { let mx = 0; for (const v of A.f) if (v > mx) mx = v; const out = [], cu = A.h >> 1, cv = A.w >> 1;
  for (let r = 0; r < A.h; r++) for (let c = 0; c < A.w; c++) { const a = A.f[r * A.w + c]; if (a > rel * mx) out.push({ r, c, du: r - cu, dv: c - cv, a }); } return out; };
D.ASK2 = { u0: 0, v0: 8, A: 50 };   /* right dot at row 64, column 72; |F| = 50·128·128/2 = 409,600; DC = 128·128·128 = 2,097,152 */
D.peak = (A, M = D.SIZE, N = D.SIZE) => A * M * N / 2;

/* ---------- 3. from the spectrum back to the picture ---------- */
/* dots = [{ du, dv, A }]: each puts A·MN/2 at (du, dv) and at (−du, −dv) of a centred spectrum (a real cosine); DC = mean·MN.
   Returns the centred spectrum Z and the picture real(ifft2(ifftshift(Z))). */
D.fromDots = (dots, M = D.SIZE, N = D.SIZE, mean = 128) => { const Z = IP.cimg(N, M), cu = M >> 1, cv = N >> 1;
  Z.re[cu * N + cv] = mean * M * N;
  dots.forEach(d => { const h = d.A * M * N / 2, a = ((cu + d.du) % M + M) % M, b = ((cv + d.dv) % N + N) % N, a2 = ((cu - d.du) % M + M) % M, b2 = ((cv - d.dv) % N + N) % N;
    if (a === a2 && b === b2) Z.re[a * N + b] += 2 * h; else { Z.re[a * N + b] += h; Z.re[a2 * N + b2] += h; } });
  return { Z, img: IP.creal(IP.ifft2(IP.ifftshift(Z))) }; };
/* a barcode: vertical bars of 1 to 4 modules (2 px each), dark 30 on light 220, the same on every row */
D.barcode = (M = D.SIZE, N = D.SIZE) => { const rnd = IP.rng(81), cols = new Array(N).fill(220); let y = 10, dark = true;
  while (y < N - 10) { const w = 2 * (1 + Math.floor(rnd() * 4)); for (let k = 0; k < w && y + k < N - 10; k++) cols[y + k] = dark ? 30 : 220; y += w; dark = !dark; }
  const o = IP.img(N, M); for (let x = 0; x < M; x++) for (let c = 0; c < N; c++) o.d[x * N + c] = cols[c]; return o; };
/* the same bars turned a quarter turn: horizontal bars */
D.hbars = (M = D.SIZE, N = D.SIZE) => { const b = D.barcode(N, M), o = IP.img(N, M); for (let x = 0; x < M; x++) for (let c = 0; c < N; c++) o.d[x * N + c] = b.d[c * M + x]; return o; };
/* a 128 × 128 piece of the circuit board (chip U1 and traces) */
D.boardCrop = (x0 = 24, y0 = 30, n = D.SIZE) => { const B = IP.synth.board(), o = IP.img(n, n); for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) o.d[r * n + c] = B.d[(y0 + r) * B.w + x0 + c]; return o; };
/* presets of problem 3: dots, or a picture whose spectrum is computed forward */
D.PRESETS = {
  dots: { th: 'จุดที่วางเอง', en: 'your own dots' },
  two: { th: 'สองลายคลื่น', en: 'two gratings', dots: [{ du: 0, dv: 6, A: 40 }, { du: 10, dv: 0, A: 40 }] },
  diag: { th: 'ลายเฉียง', en: 'diagonal grating', dots: [{ du: 6, dv: 6, A: 60 }] },
  bar: { th: 'บาร์โค้ด (แท่งแนวตั้ง)', en: 'barcode (vertical bars)', pic: () => D.barcode() },
  hbar: { th: 'แท่งแนวนอน', en: 'horizontal bars', pic: () => D.hbars() },
  board: { th: 'แผงวงจร (ชิ้น 128 × 128)', en: 'circuit board (128 × 128 piece)', pic: () => D.boardCrop() } };
/* how much of the power (|F|², DC left out) lies on the centre row u = 0 (in %): 100 for a barcode */
D.onCentreRow = img => { const A = D.specAbs(img), cu = A.h >> 1, cv = A.w >> 1; let a = 0, t = 0;
  for (let r = 0; r < A.h; r++) for (let c = 0; c < A.w; c++) { if (r === cu && c === cv) continue; const p = A.f[r * A.w + c] ** 2; t += p; if (r === cu) a += p; } return 100 * a / t; };

/* ---------- the program: a periodic interference on the board, and the search for its two dots ---------- */
/* f = img + A·cos(2π(u₀x/M + v₀y/N)) as floats (x the row) */
D.interfere = (img, A, u0, v0) => { const M = img.h, N = img.w, o = IP.fimg(N, M);
  for (let x = 0; x < M; x++) for (let y = 0; y < N; y++) o.f[x * N + y] = img.d[x * N + y] + A * Math.cos(TAU * (u0 * x / M + v0 * y / N)); return o; };
/* the k largest |F| outside a disc of radius r0 around the centre of a centred spectrum: [{ du, dv, a, r, c }] */
D.peaks = (Aabs, r0 = 5, k = 2) => { const cu = Aabs.h >> 1, cv = Aabs.w >> 1, best = [];
  for (let r = 0; r < Aabs.h; r++) for (let c = 0; c < Aabs.w; c++) { if (Math.hypot(r - cu, c - cv) <= r0) continue; const a = Aabs.f[r * Aabs.w + c];
    if (best.length < k || a > best[best.length - 1].a) { best.push({ r, c, du: r - cu, dv: c - cv, a }); best.sort((p, q) => q.a - p.a); if (best.length > k) best.pop(); } }
  return best; };
D.PROG = { A: 20, u0: 20, v0: 30, r0: 5 };
})(typeof window !== 'undefined' ? window : globalThis);
