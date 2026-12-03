/* ch5_2.js — the numbers and pictures of page 5.2 (the iterative method and Otsu) shared by its program walkthrough and the chapter 5 slides.
   Loads in deno too: no DOM at load time. Namespace CH5.w2. */
(function (global) {
'use strict';
const CH5 = global.CH5 = global.CH5 || {};
const IP = global.IP;
const W = CH5.w2 = {};
let PA = null;
W.parts = () => PA || (PA = IP.synth.parts());
/* problem 1: the 2 × 5 picture and its rounds; problem 2: the 4 × 4 picture */
W.TEN = [[20, 30, 40, 50, 60], [70, 80, 90, 200, 220]];
W.TINY = [[30, 30, 30, 50], [50, 50, 50, 50], [70, 70, 180, 200], [200, 200, 220, 220]];
W.tenRounds = () => IP.iterT(IP.hist(IP.fromRows(W.TEN)), 0.5);
W.tiny = () => { const H = IP.hist(IP.fromRows(W.TINY)), o = IP.otsu(H); return { H, o, at100: IP.otsuAt(H, 100), ties: IP.otsuTies(H), eta: IP.otsuAt(H, o.T).eta, at50: IP.otsuAt(H, 50).sb, at180: IP.otsuAt(H, 180).sb }; };
/* problem 3 as the page computes it: noise σ (IP.addNoise, seed 5), the page's float Gaussian blur of size n, Otsu, wrong side against the known answer */
W.at3 = (sig, n) => { const P = W.parts(), N = sig ? IP.addNoise(P.img, sig) : P.img, In = n ? IP.gaussBlur(N, n) : N, H = IP.hist(In), o = IP.otsu(H), bw = IP.threshold(In, o.T);
  return { In, H, T: o.T, eta: IP.otsuAt(H, o.T).eta, bw, w: IP.wrong(bw, P.truth) }; };

/* ---------- the walkthrough (parts.png) ---------- */
/* the iterative method on the whole picture: rounds, the final T (the last round's next value) */
W.iter = im => { const R = IP.iterT(IP.hist(im), 0.5); return { R, T: R[R.length - 1].next }; };
/* Otsu as cv.threshold(..., THRESH_OTSU) returns it, its σ_B² curve and η */
W.otsu = im => { const H = IP.hist(im), o = IP.otsu(H); return { H, T: o.T, sigma: o.sigma, max: o.max, eta: IP.otsuAt(H, o.T).eta }; };
/* noisy picture as the walkthrough makes it (seeded, so the same every time; NumPy's random numbers differ) and cv.GaussianBlur 5 × 5 (bit-exact path) */
W.noisy = sig => sig ? IP.addNoise(W.parts().img, sig) : W.parts().img;
W.blur = (im, n) => n > 1 ? IP.GaussianBlur(im, n) : im;
W.count = bw => IP.label(bw, 8).n - 1;
/* σ_B² for every T the way the walkthrough's NumPy lines compute it: p = hist / N, w0 = cumsum(p), μ = cumsum(p·i),
   σ_B² = (μ_G·w0 − μ)² / (w0(1 − w0)) (NaN where w0 is 0 or 1); argmax = np.nanargmax (the first of equal values) */
W.sbNp = H => { let n = 0; for (const v of H) n += v; let w0 = 0, mu = 0; const W0 = [], MU = []; for (let i = 0; i < 256; i++) { const p = H[i] / n; w0 += p; mu += p * i; W0.push(w0); MU.push(mu); }
  const mG = MU[255]; return W0.map((w, i) => { const a = mG * w - MU[i]; return (a * a) / (w * (1 - w)); }); };
W.nanargmax = s => { let b = -Infinity, k = -1; s.forEach((v, i) => { if (!Number.isNaN(v) && v > b) { b = v; k = i; } }); return k; };
})(typeof window !== 'undefined' ? window : globalThis);
