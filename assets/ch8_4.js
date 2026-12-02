/* ch8_4.js — the numbers and pictures of page 8.4 (highpass filters, high-frequency emphasis, homomorphic filtering). Loads in deno too:
   no DOM at load time.
   CH8.hp.board / spec(pad): the circuit board and its centred spectrum, padded with zeros (Gonzalez 4.7.3) or mirrored (np.pad mode='symmetric');
   hpf: highpass = 1 − lowpass (Gonzalez 4e eqs. 4-118 to 4-121); hfe: high-frequency emphasis H = k1 + k2·H_HP (eq. 4-133) with a Gaussian H_HP;
   homo: homomorphic filtering (Gonzalez 4.9.6, eq. 4-147) of the unevenly lit page of chapter 5: ln(1 + f), mirrored padding, H, exp − 1,
   min–max to 0…255; then Otsu, scored against the page's truth (ink found, paper wrongly black). */
(function (global) {
'use strict';
const CH = global.CH8 = global.CH8 || {};
const IP = global.IP;
const H8 = CH.hp = {};

/* ---------- the board and its spectra (cached: each costs one 640 × 440 DFT) ---------- */
let BD = null; const SP = {};
H8.board = () => BD || (BD = IP.synth.board());
H8.spec = (pad = 'symmetric', im = H8.board()) => { if (im !== H8.board()) return IP.spectrum(im, pad); const k = String(pad); return SP[k] || (SP[k] = IP.spectrum(im, pad)); };
/* the three highpass filters at D = D0 (1 − the lowpass value there) and at the centre */
H8.AT_D0 = { ideal: 0, butter: 0.5, gauss: 1 - Math.exp(-0.5) };
H8.hpAt = (type, D, D0, n = 2) => 1 - IP.HLP[type](D, D0, n);
/* filtering helpers */
H8.mean = F => { let s = 0; const a = F.f || F.d; for (const v of a) s += v; return s / a.length; };
H8.range = F => { let mn = Infinity, mx = -Infinity; for (const v of F.f) { if (v < mn) mn = v; if (v > mx) mx = v; } return { mn, mx }; };
H8.hpf = (S, type, D0, n = 2) => IP.applyH(S, IP.Hfilter(S.P, S.Q, type, D0, n, true));
/* high-frequency emphasis with a Gaussian highpass: gain k1 at D = 0, k1 + k2 far away */
H8.Hhfe = (P, Q, k1, k2, D0) => { const H = IP.Hfilter(P, Q, 'gauss', D0, 2, true); for (let i = 0; i < H.f.length; i++) H.f[i] = k1 + k2 * H.f[i]; return H; };
H8.hfe = (S, k1, k2, D0) => IP.applyH(S, H8.Hhfe(S.P, S.Q, k1, k2, D0));
/* the asked example of problem 2 (Gonzalez's own k1, k2) */
H8.HFE = { k1: 0.5, k2: 0.75, D0: 32 };   /* D0 about 10 % of the long side, as in Gonzalez example 4.22 */
/* a row of a picture as an array (the row through chip U1 and the resistor pads) */
H8.ROW = 60;
H8.row = (F, r = H8.ROW) => { const a = F.f || F.d; return Array.from(a.subarray(r * F.w, (r + 1) * F.w)); };

/* ---------- homomorphic filtering of the unevenly lit page (page 5.3's picture, saved as paper.png) ---------- */
let UN = null; const ZS = new Map();
H8.paper = () => UN || (UN = IP.synth.uneven());
/* z = ln(1 + f) as a float picture, and its centred spectrum (mirrored padding by default; zero padding to show why not) */
H8.logF = im => IP.fimg(im.w, im.h, Float64Array.from(im.d, v => Math.log1p(v)));
H8.logSpec = (im, pad = 'symmetric') => { const key = im === H8.paper().img ? 'paper-' + pad : null; if (key && ZS.has(key)) return ZS.get(key); const S = IP.spectrum(H8.logF(im), pad); if (key) ZS.set(key, S); return S; };
/* min–max to 0…255: np.uint8(np.clip(np.round(255 * (g − g.min()) / (g.max() − g.min())), 0, 255)) */
H8.minmax = F => { const { mn, mx } = H8.range(F), o = IP.img(F.w, F.h); for (let i = 0; i < F.f.length; i++) o.d[i] = mx > mn ? Math.max(0, Math.min(255, IP.rint(255 * (F.f[i] - mn) / (mx - mn)))) : 0; return o; };
H8.homo = (im, gL, gH, c, D0, pad = 'symmetric') => { const S = H8.logSpec(im, pad), s = IP.applyH(S, IP.Hhomo(S.P, S.Q, gL, gH, c, D0)), g = IP.fimg(s.w, s.h, Float64Array.from(s.f, v => Math.expm1(v)));
  return { S, s, g, out: H8.minmax(g) }; };
/* the asked setting and the tuned one: γL, γH, c, D0 */
H8.HOMO = { gL: 0.25, gH: 2, c: 1, D0: 15 };
/* Otsu as cv.threshold(img, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU): returns T and the binary picture */
H8.otsu = im => { const T = IP.otsu(IP.hist(im)).T; return { T, bw: IP.threshold(im, T) }; };
H8.score = bw => IP.inkScore(bw, H8.paper().truth);
/* the paper's brightness in its brightest corner (rows 5–40, columns 28–63) over its darkest (rows 205–219, columns 284–319), paper pixels only */
H8.BOX = { bright: [5, 40, 28, 63], dark: [205, 219, 284, 319] };
H8.paperMean = (F, box) => { const a = F.f || F.d, w = F.w, t = H8.paper().truth; let s = 0, n = 0; for (let r = box[0]; r <= box[1]; r++) for (let c = box[2]; c <= box[3]; c++) { const i = r * w + c; if (!t[i]) { s += a[i]; n++; } } return s / n; };
H8.ratio = F => H8.paperMean(F, H8.BOX.bright) / H8.paperMean(F, H8.BOX.dark);
})(typeof window !== 'undefined' ? window : globalThis);
