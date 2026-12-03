/* tests_ch1_2.js — tests of page 1.2 (ch1_2.js, the lighting model). Pushed into IPTESTS_ALL like tests.js.
   They check that the model shows the physics the page teaches, with the numbers the page prints. */
(function (global) {
'use strict';
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  const L = global.CH1.L, yes = b => b ? 'yes' : 'no';
  /* the mirror law the ray figures use: a mirror tilted α shows the direction at elevation 90° − 2α */
  T('mirror: flat surface under a 60° ring shows nothing', L.mirrorSees(L.light('ring', { theta: 60 }), 0), 0, 0);
  T('mirror: a 15° facet under a 60° ring shows the ring', L.mirrorSees(L.light('ring', { theta: 60 }), 15), 1, 0);
  T('mirror: a 30° facet under a 30° ring shows the ring', L.mirrorSees(L.light('ring', { theta: 30 }), 30), 1, 0);
  T('mirror: coaxial light is seen in a flat mirror', L.mirrorSees(L.light('coax'), 0), 1, 0);
  T('mirror: a dome shows its camera hole in a flat mirror', L.mirrorSees(L.light('dome'), 0), 0, 0);
  T('mirror: a dome is seen in a 20° facet', L.mirrorSees(L.light('dome'), 20), 1, 0);
  T('ring position: 90° is clamped beside the lens (R = 0.3)', L.ringPos(90).R, 0.3, 1e-12);
  /* problem 1: bright field and dark field on the polished plate */
  const P = L.scene('plate'), at = th => L.contrast(L.render(P, L.light('ring', { theta: th })).img, P);
  const c85 = at(85), c75 = at(75), c30 = at(30);
  T('plate: the dot-peen pattern has 77 cells (L finder, clock track, seeded fill)', P.cells, 77, 0);
  T('bright field 85°: flat plate bright (> 200)', yes(c85.flat > 200), 'yes'); T('bright field 85°: marks darker by > 150 levels', yes(c85.diff < -150), 'yes');
  T('75°: the flat mirror no longer reflects the ring into the lens (flat < 50)', yes(c75.flat < 50), 'yes');
  T('dark field 30°: flat dark (< 30)', yes(c30.flat < 30), 'yes'); T('dark field 30°: marks brighter by > 50 levels', yes(c30.diff > 50), 'yes');
  T('render is repeatable (seeded noise)', L.render(P, L.light('ring', { theta: 30 })).img.d.reduce((a, b) => a + b, 0), L.render(P, L.light('ring', { theta: 30 })).img.d.reduce((a, b) => a + b, 0), 0);
  /* problem 2: backlight against front light on the gasket */
  const E = L.ex();
  T('backlight: Otsu + connected components find exactly 5 holes', E.p2.back.n, 5, 0);
  T('backlight: 4 bolt holes ≈ π·7² px each (within 6 %)', yes(E.p2.areas.slice(0, 4).every(a => Math.abs(a - Math.PI * 49) / (Math.PI * 49) < 0.06)), 'yes');
  T('backlight: the opening ≈ π·26² px (within 2 %)', yes(Math.abs(E.p2.areas[4] - Math.PI * 676) / (Math.PI * 676) < 0.02), 'yes');
  T('front ring light: the hole count is wrong', yes(E.p2.ring.n !== 5), 'yes');
  /* problem 3: which light reads what */
  const A = E.p3;
  T('laser marking: coaxial reads it (> 98 %)', yes(A.marking.coax.acc > 0.98), 'yes'); T('laser marking: ring light cannot (< 60 %)', yes(A.marking.ring.acc < 0.6), 'yes');
  T('laser marking: low bar cannot (< 60 %)', yes(A.marking.bar.acc < 0.6), 'yes');
  T('can print: dome reads it (> 95 %)', yes(A.can.dome.acc > 0.95), 'yes'); T('can print: ring light leaves dark bands (< 70 %)', yes(A.can.ring.acc < 0.7), 'yes');
  T('can print: coaxial lights only the middle (< 60 %)', yes(A.can.coax.acc < 0.6), 'yes');
  T('cardboard: the print is readable under every light (≥ 99 %)', yes(Object.values(A.cardboard).every(v => v.acc >= 0.99)), 'yes');
  T('cardboard dent: the low bar shows it (> 80 levels between its two slopes)', yes(A.cardboard.bar.dent > 80), 'yes');
  T('cardboard dent: the dome hides it (< 5 levels)', yes(Math.abs(A.cardboard.dome.dent) < 5), 'yes');
});
(global.IPTESTS_ALL = global.IPTESTS_ALL || []).push(T => {
  /* the program block by block (▶): the gasket's holes under four lights */
  const IP = global.IP, L = global.CH1.L, H = k => L.holes(L.shot(k));
  T('1.2 ▶ backlight: Otsu T 11, 5 holes 149 × 4 and 2121', (() => { const h = H('back'); return h.T + ' ' + h.n + ' ' + h.holes.map(x => x.area).sort((a, b) => a - b).join(','); })(), '11 5 149,149,149,149,2121');
  T('1.2 ▶ ring light 60° and dome: 12 "holes" (reflections)', H('ring60').n + ' ' + H('dome').n, '12 12');
  T('1.2 ▶ coaxial: 36', H('coax').n, 36, 0);
  T('1.2 ▶ backlight shares dark 0.41, bright 0.59', (() => { const s = L.shares(L.shot('back')); return s.dark.toFixed(2) + ' ' + s.bright.toFixed(2); })(), '0.41 0.59');
  T('1.2 ▶ gap between the Otsu classes: backlight 230.8, ring 163.9', [L.gap(L.shot('back'), H('back').bw), L.gap(L.shot('ring60'), H('ring60').bw)].map(v => v.toFixed(1)).join(' '), '230.8 163.9');
  T('1.2 ▶ mean of the backlit picture 137.9', IP.describe(L.shot('back')).mean.toFixed(1), '137.9');
});
})(typeof window !== 'undefined' ? window : globalThis);
