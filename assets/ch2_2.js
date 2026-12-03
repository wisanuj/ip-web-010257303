/* ch2_2.js — the numbers and pictures of page 2.2 (sampling and quantization). Loads in deno too: no DOM at load time.
   CH2.sq.scene(u, v): a continuous scene (u across, v down, both 0…1, brightness 0…255): a gradient, a shaded disc, a narrow bright stripe, a dark notch.
   CH2.sq.sample(N): that scene sampled at the centres of N × M pixels (M = round(0.625 N)), rounded to 8 bits.
   The quantizer of the whole page (k bits): step Δ = 2^(8−k), level index n = floor(v / Δ), the value shown = n·Δ + Δ/2 (the centre of its bin; k = 8 keeps v),
   so L = 2^k levels and the error is at most Δ/2.
   CH2.sq.fine(): a 480 × 300 picture with a zone plate, 6-pixel stripes, text and a ruler, for shrinking by s (problem 2).
   CH2.sq.ball(): a soft-lit ball on a gradient, 360 × 240, smooth everywhere, for false contouring (problem 3). */
(function (global) {
'use strict';
const CH = global.CH2 = global.CH2 || {};
const IP = global.IP;
const sq = CH.sq = {};

/* ---------- the quantizer ---------- */
sq.step = k => 2 ** (8 - k);
sq.levels = k => 2 ** k;
sq.index = (v, k) => Math.floor(v / sq.step(k));
sq.recon = (v, k) => k >= 8 ? v : sq.index(v, k) * sq.step(k) + sq.step(k) / 2;
sq.maxErr = k => k >= 8 ? 0 : sq.step(k) / 2;
sq.lut = k => Uint8ClampedArray.from({ length: 256 }, (_, v) => sq.recon(v, k));
sq.quant = (im, k) => IP.lut(im, sq.lut(k));
/* the theoretical storage of an M × N picture of k bits (Gonzalez: b = M·N·k), in bits */
sq.bits = (M, N, k, ch = 1) => M * N * k * ch;

/* ---------- problem 1: the continuous scene and its samples ---------- */
sq.ASPECT = 0.625;
sq.STRIPE = { u: 0.745, half: 0.008 };
sq.scene = (u, v) => { const dx = u - 0.32, dy = (v - 0.5) * sq.ASPECT, r = Math.hypot(dx, dy) / 0.2; let f = 45 + 70 * u;
  if (r < 1) f = 205 - 70 * r * r;
  if (Math.abs(u - sq.STRIPE.u) < sq.STRIPE.half) f = 235;
  if (u >= 0.84 && u <= 0.92 && v >= 0.25 && v <= 0.75) f = 28;
  return Math.max(0, Math.min(255, f)); };
sq.rows = N => Math.max(1, Math.round(N * sq.ASPECT));
/* the row whose centre the 1-D profile follows: the middle row (so the plot and the picture show the same samples) */
sq.row = N => Math.floor(sq.rows(N) / 2);
sq.vRow = N => (sq.row(N) + 0.5) / sq.rows(N);
sq.sample = N => { const M = sq.rows(N), im = IP.img(N, M); for (let r = 0; r < M; r++) for (let c = 0; c < N; c++) im.d[r * N + c] = Math.round(sq.scene((c + 0.5) / N, (r + 0.5) / M)); return im; };
/* the 1-D samples along the profile row: positions (0…1) and 8-bit values */
sq.profile = N => { const v = sq.vRow(N), s = [], f = []; for (let i = 0; i < N; i++) { s.push((i + 0.5) / N); f.push(Math.round(sq.scene((i + 0.5) / N, v))); } return { s, f, v }; };
/* does any sample land on the narrow stripe? */
sq.hitsStripe = N => sq.profile(N).s.some(s => Math.abs(s - sq.STRIPE.u) < sq.STRIPE.half);

/* ---------- problem 2: fine detail and shrinking ---------- */
sq.FINE = { w: 480, h: 300, period: 6, stripes: { x0: 256, x1: 472, y0: 16, y1: 136 }, zone: { cx: 120, cy: 150, R: 110, a: 0.0131 } };
sq.fine = () => { const F = sq.FINE, { w, h } = F, im = IP.img(w, h), Z = F.zone, S = F.stripes;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 200;
    if (x < 240) { let acc = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const r = Math.hypot(x + (i + 0.5) / 3 - 0.5 - Z.cx, y + (j + 0.5) / 3 - 0.5 - Z.cy); acc += r <= Z.R ? 128 + 100 * Math.cos(Z.a * r * r) : 128; } v = acc / 9; }
    else if (x >= S.x0 && x < S.x1 && y >= S.y0 && y < S.y1) v = 127.5 + 87.5 * Math.cos(2 * Math.PI * (x - S.x0) / F.period);   /* smooth (sine) stripes: one frequency only */
    else if (y >= 152) v = 225;
    im.d[y * w + x] = Math.round(v); }
  const m = new Uint8Array(w * h); IP.text(m, w, h, 'KMUTNB', 262, 166, 3); IP.text(m, w, h, '2569 OK', 262, 200, 2);
  for (let x = 262; x <= 466; x += 4) { const L = (x - 262) % 20 === 0 ? 14 : 6; for (let y = 276 - L; y <= 276; y++) m[y * w + x] = 1; } for (let x = 262; x <= 466; x++) m[277 * w + x] = 1;
  for (let i = 0; i < w * h; i++) if (m[i]) im.d[i] = 30; return im; };
/* the shrink factors offered, and the size of the shrunk picture (OpenCV rounds dsize) */
sq.SHRINK = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8];
sq.small = s => [Math.max(1, Math.round(sq.FINE.w / s)), Math.max(1, Math.round(sq.FINE.h / s))];
sq.shrink = (im, s, mode) => { const [w, h] = sq.small(s); return IP.resize(im, w, h, mode); };
/* the stripe row of a shrunk picture: the samples that fall inside the stripe panel */
sq.stripeRow = (small) => { const S = sq.FINE.stripes, sx = sq.FINE.w / small.w, sy = sq.FINE.h / small.h, r = Math.min(small.h - 1, Math.floor(((S.y0 + S.y1) / 2) / sy)), out = [];
  for (let c = 0; c < small.w; c++) { const x0 = c * sx, x1 = (c + 1) * sx; if (x0 >= S.x0 + 1 && x1 <= S.x1 - 1) out.push(small.d[r * small.w + c]); } return out; };
/* the period of the stripes a row shows, in samples: the strongest frequency of a fine DFT scan (0…0.5 cycles per sample);
   0 when the row is flat (no stripes left). And the stripes' contrast as a share of the original 215 − 40 */
sq.period = row => { const n = row.length, m = row.reduce((a, b) => a + b, 0) / n, d = row.map(x => x - m); if (n < 6 || Math.max(...d.map(Math.abs)) < 3) return 0;
  let best = 0, bf = 0; for (let f = 0.02; f <= 0.5 + 1e-9; f += 0.0025) { let re = 0, im = 0; for (let i = 0; i < n; i++) { re += d[i] * Math.cos(2 * Math.PI * f * i); im += d[i] * Math.sin(2 * Math.PI * f * i); } const a = re * re + im * im; if (a > best) { best = a; bf = f; } }
  return 1 / bf; };
sq.contrast = row => row.length ? (Math.max(...row) - Math.min(...row)) / (215 - 40) : 0;
/* the sampling theorem for the stripes: samples per period after shrinking by s, and the largest s that keeps 2 */
sq.perPeriod = s => sq.FINE.period / s;
sq.sMax = () => sq.FINE.period / 2;

/* ---------- problem 3: a smooth, soft-lit ball for false contouring ---------- */
sq.BALL = { w: 360, h: 240, cx: 180, cy: 120, R: 95, L: [-0.5, -0.6, 0.62] };
sq.ball = () => { const B = sq.BALL, im = IP.img(B.w, B.h), Ln = Math.hypot(...B.L), L = B.L.map(x => x / Ln);
  for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) { const dx = (x + 0.5 - B.cx) / B.R, dy = (y + 0.5 - B.cy) / B.R, q = dx * dx + dy * dy; let v = 60 + 80 * (y + 0.5) / B.h;
    if (q < 1) { const nz = Math.sqrt(1 - q); v = 35 + 205 * Math.max(0, dx * L[0] + dy * L[1] + nz * L[2]); }
    im.d[y * B.w + x] = Math.round(v); }
  return im; };
/* how many different gray values a picture uses */
sq.distinct = im => { const H = IP.hist(im); let n = 0; for (let v = 0; v < 256; v++) if (H[v]) n++; return n; };
/* the widest flat run of one gray value along a row through the ball (a false-contour band is a wide flat run on a slope) */
sq.ballRow = () => Math.round(sq.BALL.cy);
sq.flatRun = (im, r, c0 = Math.round(sq.BALL.cx - sq.BALL.R + 4), c1 = Math.round(sq.BALL.cx + sq.BALL.R - 4)) => { let best = 0, run = 1; for (let c = c0 + 1; c < c1; c++) { if (im.d[r * im.w + c] === im.d[r * im.w + c - 1]) run++; else { best = Math.max(best, run); run = 1; } } return Math.max(best, run); };

/* ---------- the program walkthrough (section ▶) ---------- */
/* the stripe numbers of a shrunk picture: samples per period and contrast (as a share of the original's), the way the page measures them */
sq.stripeNums = small => { const row = sq.stripeRow(small); return { period: sq.period(row), contrast: sq.contrast(row) }; };
/* back to full size with nearest neighbour (blocks), and the largest difference a quantization makes */
sq.up = (small, w = sq.FINE.w, h = sq.FINE.h) => IP.resize(small, w, h, 'nearest');
sq.maxDiff = (a, b) => { let m = 0; for (let i = 0; i < a.d.length; i++) m = Math.max(m, Math.abs(a.d[i] - b.d[i])); return m; };
sq.PROG = { s: 3, k: 3 };
})(typeof window !== 'undefined' ? window : globalThis);
