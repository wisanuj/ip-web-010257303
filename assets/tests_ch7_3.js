/* tests_ch7_3.js — tests of page 7.3 (ch7_3.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, U = global.CH7.usm;
  const r1 = U.usm1(U.ROW, 'b3', 1), r2 = U.usm1(U.ROW, 'b3', 2), r3 = U.usm1(U.ROW, 'b3', 3);
  T('7.3 blur [1 2 1]/4 of the step 40 | 120: 40 40 40 40 60 100 120 120 120 120', r1.fb.join(' '), '40 40 40 40 60 100 120 120 120 120');
  T('7.3 f̄(5) = (40 + 2·120 + 120) / 4 = 100', r1.fb[5], U.ASK.fb5, 0);
  T('7.3 mask = f − f̄: −20 at x = 4, +20 at x = 5, 0 elsewhere', r1.mask.join(' '), '0 0 0 0 -20 20 0 0 0 0');
  T('7.3 k = 1: g = 20 and 140 at the step (undershoot and overshoot of 20)', r1.g[4] + ' ' + r1.g[5], '20 140');
  T('7.3 k = 2 (high-boost): g(5) = 120 + 2·20 = 160', r2.g[5], U.ASK.g5k2, 0);
  T('7.3 k = 3: g(4) = 40 − 60 = −20, clipped to 0 in uint8', r3.g[4] + ' → ' + r3.g8[4], '-20 → 0');
  T('7.3 k = 0 gives the original row back', U.usm1(U.ROW, 'b5', 0).g.join(' '), U.ROW.join(' '));
  T('7.3 the wider blur [1 4 6 4 1]/16: f̄ = 45, 65, 95, 115 across the step', U.usm1(U.ROW, 'b5', 1).fb.slice(3, 7).join(' '), '45 65 95 115');
  T('7.3 addWeighted(img, 1 + a, blurred, −a): a = 1.5 → 2.5·100 − 1.5·80 = 130', IP.addWeighted(IP.fromRows([[100]]), 2.5, IP.fromRows([[80]]), -1.5).d[0], 130, 0);
  T('7.3 addWeighted form = f + a·(f − f̄) on the soft board (σ 1.5, a 1)', (() => { const s = U.soft(1.5), S = U.sharpen(s, 1.5, 1); return S.sharp.d.every((v, i) => v === Math.max(0, Math.min(255, IP.rint(s.d[i] + (s.d[i] - S.blurred.d[i]))))) ? 'yes' : 'no'; })(), 'yes');
  const B = U.board(), soft = U.soft(1.5), good = U.sharpen(soft, 1.5, 1.5).sharp, wide = U.sharpen(soft, 20, 1).sharp;
  T('7.3 soft board: PSNR against the sharp board 27.62 dB', IP.psnr(B, soft), 27.62, 0.01);
  T('7.3 σ 1.5, amount 1.5 brings it closer to the sharp board (28.68 dB)', IP.psnr(B, good), 28.68, 0.01);
  T('7.3 σ 1.5, amount 1.5 makes the chip edge steeper (0.24 → 0.35 of the step in one pixel)', U.edge(soft).steep.toFixed(2) + ' → ' + U.edge(good, soft).steep.toFixed(2), '0.24 → 0.35');
  T('7.3 the notebook\'s radius 20: wide halos (78 of 120 columns stray > 3 levels) and a lower PSNR (25.11 dB)', U.halo(wide, soft) + ' ' + IP.psnr(B, wide).toFixed(2), '78 25.11');
  T('7.3 … while σ 1.5, amount 1 leaves only 5 columns of halo', U.halo(U.sharpen(soft, 1.5, 1).sharp, soft), 5, 0);
  T('7.3 skimage\'s unsharp_mask (float, ÷ 255) agrees with addWeighted within 1 level', U.maxDiff(U.skimage(soft, 1.5, 1).u8, U.sharpen(soft, 1.5, 1).sharp) <= 1 ? 'yes' : 'no', 'yes');
  T('7.3 skimage\'s result is a float picture in 0…1', (f => Math.min(...f.f) >= 0 && Math.max(...f.f) <= 1 && Math.max(...f.f) > 0.4 ? 'yes' : 'no')(U.skimage(soft, 1.5, 1).f), 'yes');
  const g = U.stepPic(4), n0 = U.flatStd(g), n2 = U.flatStd(U.sharpen(g, 2, 2).sharp), nl = U.flatStd(U.lapSharp(g));
  T('7.3 the noisy step: flat-area noise σ ≈ 4 (3.99)', n0, 3.99, 0.01);
  T('7.3 high-boost k = 2, σ 2: noise grows about (1 + k) = 3 times (11.68)', n2.toFixed(2) + ' ' + (n2 / n0).toFixed(2), '11.68 2.93');
  T('7.3 Laplacian sharpening g = f − ∇²f: noise grows about √29 = 5.39 times (21.37)', nl.toFixed(2) + ' ' + (nl / n0).toFixed(2), '21.37 5.36');
  T('7.3 a threshold T = 12 keeps the flat noise near its start (4.48) and sharpens only 2.9 % of the pixels', (S => U.flatStd(S.sharp).toFixed(2) + ' ' + (100 * S.share).toFixed(1))(U.thresh(g, 2, 2, 12)), '4.48 2.9');
  T('7.3 … while the step still gains its overshoot: first bright column +75 above the plateau with T = 12, the same as without a threshold', U.edgeGain(U.thresh(g, 2, 2, 12).sharp).toFixed(0) + ' ' + U.edgeGain(U.sharpen(g, 2, 2).sharp).toFixed(0), '75 75');
  T('7.3 noise-free step, k = 2, σ 2: overshoot +75 (clipped at 255)', U.stepOver(2, 2), 75, 0);
});
})(typeof window !== 'undefined' ? window : globalThis);
