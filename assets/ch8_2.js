/* ch8_2.js — the numbers and pictures of page 8.2 (the 2-D DFT: magnitude, phase and properties). Loads in deno too: no DOM at load time.
   CH8.dft.T22: the 2 × 2 picture done by hand, rows then columns (the 2-D DFT is separable); spec(im): its spectrum, kept per picture;
   view(): what plt.imshow shows of it (log or linear, shifted or not); rect(): a white rectangle on black 128 × 128 that can move, turn
   and change size (translation, rotation and size properties); mix(): the magnitude of one picture with the phase of another. */
(function (global) {
'use strict';
const CH = global.CH8 = global.CH8 || {};
const IP = global.IP;
const D = CH.dft = {};

/* ---------- 1: a 2 × 2 picture by hand. Every e^(−j2π·ux/2) is +1 or −1, so each step is a sum and a difference ---------- */
D.T22 = [[10, 20], [30, 40]];
/* the 1-D DFT of two numbers: [a + b, a − b] */
D.dft2pt = ([a, b]) => [a + b, a - b];
/* rows first (each row's 1-D DFT), then the columns of that result: { rows, F } */
D.byHand = f => { const rows = f.map(D.dft2pt), c0 = D.dft2pt([rows[0][0], rows[1][0]]), c1 = D.dft2pt([rows[0][1], rows[1][1]]);
  return { rows, F: [[c0[0], c1[0]], [c0[1], c1[1]]] }; };
/* the same with IP.fft2 (np.fft.fft2), for the tests and for any small picture: rows of [re, im] */
D.fftSmall = f => { const Z = IP.fft2(IP.fromRows(f)); return f.map((r, u) => r.map((_, v) => [Z.re[u * Z.w + v], Z.im[u * Z.w + v]])); };

/* ---------- pictures ---------- */
let BD = null, PT = null; D.board = () => BD || (BD = IP.synth.board());
D.parts = () => PT || (PT = IP.synth.parts({ w: 320, h: 220 }).img);
/* a picture's spectrum, computed once: F unshifted, Fs = fftshift(F), A = |Fs|, ph = angle(Fs) (radians) */
const SP = new WeakMap();
D.spec = im => { let s = SP.get(im); if (s) return s; const F = IP.fft2(im), Fs = IP.fftshift(F); s = { F, Fs, A: IP.cabs(Fs), A0: IP.cabs(F), ph: IP.cangle(Fs) }; SP.set(im, s); return s; };
/* the spectrum as plt.imshow shows it: log = np.log1p scaled to 255 (Gonzalez's c·log(1 + |F|)); lin = |F| scaled to 255; shift = after fftshift */
D.view = (im, log = true, shift = true) => { const s = D.spec(im); return IP.specView(shift ? s.A : s.A0, !log); };
/* how many of the spectrum's pixels a linear display shows brighter than black (value ≥ 1 after rounding) */
D.litShare = (im, log) => { const v = D.view(im, log, true); let n = 0; for (const x of v.d) if (x >= 1) n++; return 100 * n / v.d.length; };
/* the largest |F| away from the centre (u, v) ≠ (0, 0) and where it is (row, column of the shifted spectrum) */
D.peakOff = im => { const s = D.spec(im), cu = im.h >> 1, cv = im.w >> 1; let best = 0, at = [0, 0];
  for (let u = 0; u < im.h; u++) for (let v = 0; v < im.w; v++) { if (u === cu && v === cv) continue; const a = s.A.f[u * im.w + v]; if (a > best) { best = a; at = [u, v]; } } return { a: best, r: at[0], c: at[1] }; };
D.sum = im => { let s = 0; for (const v of im.d) s += v; return s; };

/* ---------- 2: a white rectangle W × H on black, its centre moved by (dx, dy) from the picture's centre and turned by ang degrees.
   Each pixel is sampled 4 × 4 times and keeps 255 × the share inside, rounded (a soft edge, so a turned rectangle is not jagged) ---------- */
D.N = 128;
D.rect = ({ W = 16, H = 32, dx = 0, dy = 0, ang = 0 } = {}) => { const n = D.N, im = IP.img(n, n), cx = n / 2 + dx, cy = n / 2 + dy, a = ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), S = 4;
  if (!ang && Number.isInteger(W / 2) && Number.isInteger(H / 2)) {   /* not turned: exact pixel rows and columns, 255 inside */
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (x >= cx - W / 2 && x < cx + W / 2 && y >= cy - H / 2 && y < cy + H / 2) im.d[y * n + x] = 255; return im; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let k = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const px = x + (i + 0.5) / S - cx, py = y + (j + 0.5) / S - cy, u = ca * px + sa * py, v = -sa * px + ca * py; if (Math.abs(u) < W / 2 && Math.abs(v) < H / 2) k++; }
    im.d[y * n + x] = IP.rint(255 * k / (S * S)); } return im; };
/* the zeros of the centre row: |F| along row N/2 of the shifted spectrum is 255·H·|sin(πvW/N) / sin(πv/N)| for an upright rectangle,
   zero every N/W columns. firstZero: the first column right of the centre where |F| falls to (nearly) zero or turns back up */
D.firstZero = im => { const s = D.spec(im), n = im.w, r = im.h >> 1, c = n >> 1, A = v => s.A.f[r * n + v], top = A(c);
  for (let v = c + 1; v < n - 1; v++) { if (A(v) < 1e-6 * top) return { col: v, d: v - c, exact: true }; if (A(v) <= A(v - 1) && A(v) < A(v + 1)) return { col: v, d: v - c, exact: false }; } return null; };
/* the largest change of |F| between two pictures (translation leaves it unchanged) and the phase change at (u, v) = (0, 1) in degrees */
D.magDiff = (a, b) => { const A = D.spec(a).A.f, B = D.spec(b).A.f; let m = 0; for (let i = 0; i < A.length; i++) m = Math.max(m, Math.abs(A[i] - B[i])); return m; };
D.phaseAt = (im, u, v) => { const s = D.spec(im), i = ((im.h >> 1) + u) * im.w + (im.w >> 1) + v; return s.ph.f[i] * 180 / Math.PI; };

/* ---------- 3: magnitude and phase from different pictures ----------
   modes: 'mAphB' |A|·e^(j∠B), 'mBphA' |B|·e^(j∠A), 'phA' e^(j∠A) (phase only), 'mA' |A| (magnitude only, phase 0).
   The result is np.real(np.fft.ifft2(...)); the mixes keep the picture's range and are shown clipped, phase only and magnitude only are
   tiny or one huge peak, so they are shown after cv.normalize(g, None, 0, 255, cv.NORM_MINMAX) */
D.MODES = ['mAphB', 'mBphA', 'phA', 'mA'];
D.mix = (a, b, mode) => { const sa = D.spec(a), sb = D.spec(b), n = a.w * a.h, Z = IP.cimg(a.w, a.h);
  for (let i = 0; i < n; i++) { let m, p; const ra = sa.F.re[i], ia = sa.F.im[i], rb = sb.F.re[i], ib = sb.F.im[i];
    if (mode === 'mAphB') { m = Math.hypot(ra, ia); p = Math.atan2(ib, rb); } else if (mode === 'mBphA') { m = Math.hypot(rb, ib); p = Math.atan2(ia, ra); }
    else if (mode === 'phA') { m = 1; p = Math.atan2(ia, ra); } else { m = Math.hypot(ra, ia); p = 0; }
    Z.re[i] = m * Math.cos(p); Z.im[i] = m * Math.sin(p); }
  return IP.creal(IP.ifft2(Z)); };
D.minmax = F => { let mn = Infinity, mx = -Infinity; for (const v of F.f) { if (v < mn) mn = v; if (v > mx) mx = v; } const o = IP.img(F.w, F.h); for (let i = 0; i < F.f.length; i++) o.d[i] = mx > mn ? IP.rint((F.f[i] - mn) * 255 / (mx - mn)) : 0; return o; };
D.show = (F, mode) => mode === 'phA' || mode === 'mA' ? D.minmax(F) : IP.roundU8(F);
/* Pearson correlation of two pictures of the same size (gray or float): how much the result looks like each source */
D.corr = (a, b) => { const A = a.f || a.d, B = b.f || b.d, n = A.length; let sa = 0, sb = 0; for (let i = 0; i < n; i++) { sa += A[i]; sb += B[i]; } const ma = sa / n, mb = sb / n;
  let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { const x = A[i] - ma, y = B[i] - mb; sab += x * y; saa += x * x; sbb += y * y; } return sab / Math.sqrt(saa * sbb); };

/* the asked numbers */
D.EX = { f: D.T22, F: [[100, -20], [-40, 0]], W: 16, H: 32, zeroD: 8, zeroCol: 72 };
})(typeof window !== 'undefined' ? window : globalThis);
