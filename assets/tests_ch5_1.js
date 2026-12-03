/* tests_ch5_1.js — the numbers of page 5.1's program walkthrough and the chapter 5 slides (global thresholding) */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, W = global.CH5.w1, P = W.parts(), H = IP.hist(P.img), D = IP.describe(P.img), Hu = W.humps();
  T('5.1 walkthrough: parts.png is 200 × 320, min 29, max 220', `${P.img.h} ${P.img.w} ${D.min} ${D.max}`, '200 320 29 220');
  T('5.1 walkthrough: the two peaks of the histogram (argmax of each half)', W.peaks(H).join(','), '63,171');
  T('5.1: the humps: belt 45–81, parts 140–204, valley 111, under 1 % wrong for T 80–147', `${Hu.belt} ${Hu.parts} ${Hu.valley} ${Hu.ok}`, '45,81 140,204 111 80,147');
  const b110 = IP.threshold(P.img, 110);
  T('5.1 walkthrough: T 110 gives 12,562 white pixels and 0 % wrong', IP.nz(b110) + ' ' + IP.wrong(b110, P.truth), '12562 0');
  T('5.1 walkthrough: connectedComponentsWithStats finds 7 objects with these areas', W.count(b110) + ' ' + W.areas(b110).join(' '), '7 2448 3108 441 4232 1371 709 253');
  T('5.1 walkthrough: T 72 (too low): 2,736 objects, 1,350 pixels equal to T', W.count(IP.threshold(P.img, 72)) + ' ' + W.equal(P.img, 72), '2736 1350');
  T('5.1 walkthrough: T 165 (too high): 153 objects, 328 pixels equal to T', W.count(IP.threshold(P.img, 165)) + ' ' + W.equal(P.img, 165), '153 328');
  T('5.1: wrong side at T 72 and 165 (%)', [W.wrongAt(72), W.wrongAt(165)].map(v => (100 * v).toFixed(2)).join(' '), '9.23 7.09');
  T('5.1: the 4 × 4 matrix: 7 white pixels with f > 150, 9 with f ≥ 150', W.white(W.F2, 150) + ' ' + W.whiteGE(W.F2, 150), '7 9');
  T('5.1 walkthrough: BINARY_INV at 110 gives two values', IP.hist(IP.threshold(P.img, 110, 255, 'binary_inv')).filter(v => v).length, 2, 0);
  T('5.1: TRUNC 180 → 100 and TOZERO_INV 180 → 0 at T 100', IP.thr1(180, 100, 255, 'trunc') + ' ' + IP.thr1(180, 100, 255, 'tozero_inv'), '100 0');
  const hp = global.CH5.histPic(H, { marks: [{ v: 110, col: [255, 0, 0] }] });
  T('histPic draws a colour picture of the asked size', `${hp.w} ${hp.h} ${hp.c}`, '300 150 3');
});
})(typeof window !== 'undefined' ? window : globalThis);
