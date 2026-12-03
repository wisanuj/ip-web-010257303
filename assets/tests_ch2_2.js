/* tests_ch2_2.js — tests of page 2.2 (ch2_2.js). Pushed into IPTESTS_ALL like tests.js. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, sq = global.CH2.sq;
  /* the quantizer: Δ = 2^(8−k), shown at the centre of its bin */
  T('2.2 k = 3: L = 8 levels', sq.levels(3), 8, 0); T('2.2 k = 3: step Δ = 32', sq.step(3), 32, 0); T('2.2 k = 3: largest error Δ/2 = 16', sq.maxErr(3), 16, 0);
  T('2.2 k = 3: 100 → bin 3 → 112', sq.recon(100, 3), 112, 0); T('2.2 k = 3: 96 → 112 (error 16, the largest)', sq.recon(96, 3), 112, 0); T('2.2 k = 3: 255 → 240', sq.recon(255, 3), 240, 0);
  T('2.2 k = 8 keeps every value', sq.lut(8).every((v, i) => v === i) ? 'yes' : 'no', 'yes');
  T('2.2 k = 1: two levels, 64 and 192', Array.from(new Set(sq.lut(1))).join(' '), '64 192');
  T('2.2 every k: |error| ≤ Δ/2 for all 256 values', [1, 2, 3, 4, 5, 6, 7, 8].every(k => sq.lut(k).every((q, v) => Math.abs(q - v) <= sq.maxErr(k))) ? 'yes' : 'no', 'yes');
  T('2.2 every k: exactly 2^k different outputs', [1, 2, 3, 4, 5, 6, 7, 8].every(k => new Set(sq.lut(k)).size === sq.levels(k)) ? 'yes' : 'no', 'yes');
  /* problem 1: samples */
  T('2.2 N = 16 samples miss the narrow stripe', String(sq.hitsStripe(16)), 'false'); T('2.2 N = 64 samples catch it', String(sq.hitsStripe(64)), 'true');
  T('2.2 the 1-D profile equals the middle row of the 2-D samples (N = 40)', (() => { const N = 40, im = sq.sample(N), p = sq.profile(N), r = sq.row(N); return p.f.every((v, i) => v === im.d[r * N + i]) ? 'yes' : 'no'; })(), 'yes');
  T('2.2 rows M = round(0.625 N): N = 64 → 40', sq.rows(64), 40, 0);
  /* problem 2: shrinking the 6-pixel sine stripes */
  const F = sq.fine(), per = (s, mode) => { const sm = sq.shrink(F, s, mode), p = sq.period(sq.stripeRow(sm)); return p ? p * F.w / sm.w : 0; };
  T('2.2 sampling theorem: largest shrink with 2 samples per 6-px period = 3', sq.sMax(), 3, 0);
  [1.5, 2, 2.5, 3].forEach(s => T(`2.2 s = ${s} (nearest): the stripes keep their 6-px period`, per(s, 'nearest'), 6, 0.15));
  T('2.2 s = 4 (nearest): false stripes of period 12 px', per(4, 'nearest'), 12, 0.3); T('2.2 s = 5 (nearest): false stripes of period 30 px', per(5, 'nearest'), 30, 1);
  T('2.2 s = 6: every sample lands on the same phase, no stripes left', per(6, 'nearest'), 0, 0);
  T('2.2 s = 4: INTER_AREA cuts the false stripes to under half the contrast of INTER_NEAREST', sq.contrast(sq.stripeRow(sq.shrink(F, 4, 'area'))) < 0.5 * sq.contrast(sq.stripeRow(sq.shrink(F, 4, 'nearest'))) ? 'yes' : 'no', 'yes');
  T('2.2 s = 4: shrunk size 120 × 75', sq.small(4).join(' × '), '120 × 75'); T('2.2 s = 3.5: OpenCV-style rounding 137 × 86', sq.small(3.5).join(' × '), '137 × 86');
  /* problem 3: false contouring and storage */
  const B = sq.ball(); T('2.2 the ball uses 2^k gray values or fewer at k bits', [1, 2, 3, 4, 5].every(k => sq.distinct(sq.quant(B, k)) <= sq.levels(k)) ? 'yes' : 'no', 'yes');
  T('2.2 the ball at 8 bits uses over 150 gray values (smooth)', sq.distinct(B) > 150 ? 'yes' : 'no', 'yes');
  T('2.2 storage: 1024 × 1024 × 8 = 8 388 608 bits', sq.bits(1024, 1024, 8), 8388608, 0); T('2.2 … = 1 048 576 bytes', sq.bits(1024, 1024, 8) / 8, 1048576, 0);
  T('2.2 … colour (3 channels) = 3 145 728 bytes', sq.bits(1024, 1024, 8, 3) / 8, 3145728, 0); T('2.2 the ball picture, 360 × 240 at 3 bits = 259 200 bits', sq.bits(240, 360, 3), 259200, 0);
});
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const IP = global.IP, sq = global.CH2.sq, f = sq.fine();
  T('2.2 program: fine.png 300 × 480 uses 200 gray values', `${f.h} ${f.w} ${sq.distinct(f)}`, '300 480 200');
  T('2.2 program: s 3 → 160 × 100; NEAREST and AREA both keep a period of 2, contrast 0.50 and 0.67', (() => { const n = sq.stripeNums(sq.shrink(f, 3, 'nearest')), a = sq.stripeNums(sq.shrink(f, 3, 'area')); return `${n.period.toFixed(2)} ${n.contrast.toFixed(2)} ${a.period.toFixed(2)} ${a.contrast.toFixed(2)}`; })(), '2.00 0.50 2.00 0.67');
  T('2.2 program: s 4 → NEAREST shows a false period of 3.01 at contrast 0.75, AREA fades it to 0.37', (() => { const n = sq.stripeNums(sq.shrink(f, 4, 'nearest')), a = sq.stripeNums(sq.shrink(f, 4, 'area')); return `${n.period.toFixed(2)} ${n.contrast.toFixed(2)} ${a.contrast.toFixed(2)}`; })(), '3.01 0.75 0.37');
  T('2.2 program: 3 bits → 8 gray values, largest error 16', (() => { const q = sq.quant(f, 3); return `${sq.distinct(q)} ${sq.maxDiff(q, f)}`; })(), '8 16');
  T('2.2 program: 8 bits change nothing', sq.maxDiff(sq.quant(f, 8), f), 0, 0);
});
})(typeof window !== 'undefined' ? window : globalThis);
