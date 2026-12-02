/* ch9_3.js — the numbers and pictures of page 9.3 (periodic noise and notch filters). Loads in deno too: no DOM at load time.
   The model of chapter 9: no padding (the DFT's own periodic picture), spectra centred with fftshift, u down the rows, v across.
   CH9.notch.board: the circuit board (220 rows × 320 columns); sine(A, u0, v0): A·sin(2π(u0·x/M + v0·y/N)), x the row (IP.sineF);
   scan(period, amp): every period-th row amp brighter than the rows between, mean unchanged: amp·([x mod period = 0] − 1/period);
   noisy(pattern): g = uint8(round(f + η)) as a picture would be saved; spec(g): the centred spectrum, cached per picture;
   peaks(A, k, r): the k largest values of |G| outside the (2r + 1)² box round the centre (the picture's own low frequencies);
   restore(G, H): uint8(round(real(ifft2(ifftshift(H·G))))), and the notch-pass pattern η̂ = real(ifft2(ifftshift((1 − H)·G))). */
(function (global) {
'use strict';
const CH = global.CH9 = global.CH9 || {};
const IP = global.IP;
const N9 = CH.notch = {};

let BD = null; const SP = new WeakMap();
N9.board = () => BD || (BD = IP.synth.board());
N9.M = 220; N9.N = 320;
N9.sine = (A, u0, v0, w = N9.N, h = N9.M) => IP.sineF(w, h, A, u0, v0);
N9.scan = (period = 4, amp = 40, w = N9.N, h = N9.M) => { const o = IP.fimg(w, h); for (let x = 0; x < h; x++) { const v = amp * ((x % period === 0 ? 1 : 0) - 1 / period); for (let y = 0; y < w; y++) o.f[x * w + y] = v; } return o; };
N9.sum = (...P) => { const o = IP.fimg(P[0].w, P[0].h); P.forEach(p => { for (let i = 0; i < o.f.length; i++) o.f[i] += p.f[i]; }); return o; };
N9.noisy = (pat, im = N9.board()) => { const o = IP.img(im.w, im.h); for (let i = 0; i < o.d.length; i++) o.d[i] = Math.max(0, Math.min(255, IP.rint(im.d[i] + pat.f[i]))); return o; };
N9.spec = im => { let F = SP.get(im); if (!F) { F = IP.specC(im); SP.set(im, F); } return F; };
/* the asked examples: problem 1 one sine, problem 2 two sines, problem 3 scan lines every 4 rows */
N9.EX1 = { A: 20, u0: 0, v0: 40 };
N9.EX2 = [{ A: 20, u0: 0, v0: 40 }, { A: 15, u0: 30, v0: 25 }];
N9.EX3 = { period: 4, amp: 40 };
N9.NOTCH = { type: 'butter', D0: 5, n: 4 };
/* where the two spikes of a sine sit after fftshift, and the size of each: A·M·N/2 */
N9.spikes = (u0, v0, M = N9.M, N = N9.N) => [[(M >> 1) + u0, (N >> 1) + v0], [(M >> 1) - u0, (N >> 1) - v0]].map(([r, c]) => [((r % M) + M) % M, ((c % N) + N) % N]);
N9.spikeSize = (A, M = N9.M, N = N9.N) => A * M * N / 2;
/* the period of a sine in pixels, measured across its stripes: 1 / √((u0/M)² + (v0/N)²) */
N9.period = (u0, v0, M = N9.M, N = N9.N) => (u0 || v0) ? 1 / Math.hypot(u0 / M, v0 / N) : Infinity;
/* the k largest |G| outside the box |u − M/2| ≤ r, |v − N/2| ≤ r; returns [{ r, c, du, dv, a }] */
N9.peaks = (G, k = 2, r = 5) => { const M = G.h, N = G.w, cu = M >> 1, cv = N >> 1, L = [];
  for (let u = 0; u < M; u++) for (let v = 0; v < N; v++) { if (Math.abs(u - cu) <= r && Math.abs(v - cv) <= r) continue; const i = u * N + v; L.push([Math.hypot(G.re[i], G.im[i]), u, v]); }
  L.sort((a, b) => b[0] - a[0]); return L.slice(0, k).map(([a, u, v]) => ({ r: u, c: v, du: u - cu, dv: v - cv, a })); };
/* one notch centre per pair (the filter adds the mirror): keep du > 0, or du = 0 with dv > 0; the Nyquist row (du = −M/2) stays as it is */
N9.pairs = (P, M = N9.M) => { const out = []; P.forEach(p => { const k = p.du > 0 || (p.du === 0 && p.dv > 0) || p.du === -(M >> 1) ? [p.du, p.dv] : [-p.du, -p.dv];
  if (!out.some(q => q[0] === k[0] && q[1] === k[1])) out.push(k); }); return out; };
N9.H = (pts, D0 = 5, type = 'butter', n = 4, M = N9.M, N = N9.N) => IP.Hnotch(M, N, pts, D0, type, n);
/* a strip along the vertical axis (|v| ≤ w) that spares the centre (|u| < r0): 0 on the strip, 1 elsewhere (Gonzalez's scan-line example) */
N9.strip = (w = 1, r0 = 10, M = N9.M, N = N9.N, axis = 'v') => { const H = IP.fimg(N, M), cu = M >> 1, cv = N >> 1;
  for (let u = 0; u < M; u++) for (let v = 0; v < N; v++) { const on = axis === 'v' ? Math.abs(v - cv) <= w && Math.abs(u - cu) >= r0 : Math.abs(u - cu) <= w && Math.abs(v - cv) >= r0; H.f[u * N + v] = on ? 0 : 1; } return H; };
N9.restoreF = (G, H) => IP.cfilter(G, H);
N9.restore = (G, H) => IP.roundU8(IP.cfilter(G, H));
N9.pass = (G, H) => IP.cfilter(G, IP.fimg(H.w, H.h, Float64Array.from(H.f, v => 1 - v)));
/* how a pattern is shown: 128 + η clipped */
N9.view = F => IP.signedView(F, 1);
N9.mean = F => { const a = F.f || F.d; let s = 0; for (const v of a) s += v; return s / a.length; };
N9.std = F => { const a = F.f; let m = 0; for (const v of a) m += v; m /= a.length; let s = 0; for (const v of a) s += (v - m) * (v - m); return Math.sqrt(s / a.length); };
/* the log spectrum of H·G (the notches show as black holes) */
N9.specAfter = (G, H) => IP.specView(IP.cimg(G.w, G.h, Float64Array.from(G.re, (v, i) => v * H.f[i]), Float64Array.from(G.im, (v, i) => v * H.f[i])));
N9.absAt = (G, r, c) => { const i = r * G.w + c; return Math.hypot(G.re[i], G.im[i]); };
})(typeof window !== 'undefined' ? window : globalThis);
