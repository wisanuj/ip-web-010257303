/* tests_ch8_1.js — page 8.1 (frequencies in a picture): the numbers the page asks for and shows. */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, D = global.CH8.freq, c = D.clean;
  /* 1: the four-point DFT by hand */
  const r = D.dft(D.F4);
  T('8.1 dft of 100, 140, 100, 60: F(0)', c(r.re[0]), 400, 1e-9); T('8.1 F(1) = −80j', `${c(r.re[1])},${c(r.im[1])}`, '0,-80'); T('8.1 |F(1)| = 80', r.abs[1], 80, 1e-9);
  T('8.1 F(2) = 0', `${c(r.re[2])},${c(r.im[2])}`, '0,0'); T('8.1 F(3) = +80j (conjugate of F(1))', `${c(r.re[3])},${c(r.im[3])}`, '0,80');
  const f = IP.fft(D.F4); T('8.1 the term-by-term sum equals np.fft.fft', Math.max(...r.re.map((v, u) => Math.abs(v - f.re[u])), ...r.im.map((v, u) => Math.abs(v - f.im[u]))), 0, 1e-9);
  T('8.1 the asked row is built by D.row', D.row(D.ASK1.M, D.ASK1.mean, D.ASK1.waves).map(v => c(v)).join(','), '100,140,100,60');
  T('8.1 u = 1 products: 100, −140j, −100, +60j', r.terms[1].map(t => `${c(t.re)}${c(t.im) < 0 ? '' : '+'}${c(t.im)}j`).join(' '), '100+0j 0-140j -100+0j 0+60j');
  T('8.1 a wave of amplitude A gives A·M/2: 40 · 4 / 2', 40 * 4 / 2, r.abs[1], 1e-9);
  /* 2: a grating is two dots */
  const G = D.specAbs(D.grating(D.ASK2.u0, D.ASK2.v0, D.ASK2.A)), dots = D.dots(G);
  T('8.1 grating u₀ 0, v₀ 8: three points (DC and two dots)', dots.length, 3, 0);
  T('8.1 … at row 64, columns 56, 64, 72', dots.map(d => `${d.r},${d.c}`).join(' '), '64,56 64,64 64,72');
  T('8.1 |F| at the dot = A·MN/2 = 409,600', G.f[64 * 128 + 72], 409600, 1e-6); T('8.1 D.peak gives the same', D.peak(50), 409600, 0);
  T('8.1 DC = 128 · 128 · 128 = 2,097,152', G.f[64 * 128 + 64], 2097152, 1e-6);
  const G2 = D.dots(D.specAbs(D.grating(6, 12, 40))); T('8.1 the start state (u₀ 6, v₀ 12) puts dots at (58, 52) and (70, 76)', G2.filter(d => d.du || d.dv).map(d => `${d.r},${d.c}`).join(' '), '58,52 70,76');
  /* 3: dots back to a picture and forward again */
  const back = D.fromDots([{ du: 6, dv: 6, A: 60 }]); let e = 0; const gr = D.grating(6, 6, 60); back.img.f.forEach((v, i) => { e = Math.max(e, Math.abs(v - gr.f[i])); });
  T('8.1 the inverse DFT of a dot pair is the grating', e, 0, 1e-9);
  const fw = D.dots(D.specAbs(back.img)); T('8.1 … and its spectrum has the same dots again', fw.map(d => `${d.du},${d.dv}`).join(' '), '-6,-6 0,0 6,6');
  T('8.1 barcode: all the power (but DC) on the centre row u = 0', D.onCentreRow(D.barcode()), 100, 1e-9);
  T('8.1 horizontal bars: none of it on the centre row', D.onCentreRow(D.hbars()), 0, 1e-9);
  T('8.1 barcode bars are 30 and 220 only', [...new Set(D.barcode().d)].sort((a, b) => a - b).join(','), '30,220');
  /* the program: the interference dots are the two largest away from the centre */
  const B = IP.synth.board(), P = D.PROG, pk = D.peaks(IP.cabs(IP.fftshift(IP.fft2(D.interfere(B, P.A, P.u0, P.v0)))), P.r0);
  T('8.1 program: the two peaks are at (−20, −30) and (20, 30)', pk.map(p => `${p.du},${p.dv}`).sort().join(' '), '-20,-30 20,30');
  T('8.1 program: their size is close to A·MN/2 = 704,000', pk[0].a, 704000, 12000);
  T('8.1 program: the board on its own peaks at 137,201 outside r = 5', D.peaks(IP.cabs(IP.fftshift(IP.fft2(B))), 5, 1)[0].a, 137201, 1);
});
})(typeof window !== 'undefined' ? window : globalThis);
