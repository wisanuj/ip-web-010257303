/* tests_ch11_3.js — page 11.3 (distance transform and watershed): every number the page asks for or prints in its steps */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, W = global.CH11.ws;
  /* problem 1: the corner grid, pixel (2, 2) */
  const A = W.ASK1;
  T('11.3 ex1 L2 5x5 (2,2) = 2 diagonal steps of 1.4', A.l25, 2.8, 1e-4);
  T('11.3 ex1 L2 3x3 (2,2) = 2 x 1.3693', A.l23, 2.7386, 1e-4);
  T('11.3 ex1 L1 (2,2)', A.l1, 4);
  T('11.3 ex1 C (2,2)', A.cheb, 2);
  T('11.3 ex1 exact (2,2) = sqrt 8', A.exact, Math.sqrt(8), 1e-6);
  const g = W.grid('corner'), at = (key, r, c) => W.dist(g, key).f[r * W.GW + c];
  T('11.3 ex1 L2 5x5 (1,2) knight = 2.1969', at('l25', 1, 2), 2.1969, 1e-4);
  T('11.3 ex1 L2 5x5 (1,1) = 1.4', at('l25', 1, 1), 1.4, 1e-4);
  T('11.3 ex1 L2 3x3 (0,1) = 0.955', at('l23', 0, 1), 0.955, 1e-4);
  T('11.3 ex1 exact (1,2) = sqrt 5', at('exact', 1, 2), Math.sqrt(5), 1e-6);
  T('11.3 ex1 fixed point b3 = 89738', W.FIX.b3, IP.rint(Math.fround(1.3693) * 65536));
  T('11.3 ex1 fixed point c5 = 143976', W.FIX.c5, IP.rint(Math.fround(2.1969) * 65536));
  T('11.3 ex1 fixed point a3 = 62587', W.FIX.a3, IP.rint(Math.fround(0.955) * 65536));
  T('11.3 ex1 fixed point b5 = 91750', W.FIX.b5, IP.rint(Math.fround(1.4) * 65536));
  /* the block (start state): the middle rows reach 3 with the 5 × 5 mask */
  const bl = W.dist(W.grid('block'), 'l25'); let mb = 0; for (const v of bl.f) mb = Math.max(mb, v);
  T('11.3 ex1 block max 3', mb, 3, 1e-4);
  /* the two discs of the 3-D view */
  T('11.3 ex1 discs peak 21.969 (L2 5x5 of r 22)', W.discs(36).max, 21.969, 1e-3);
  T('11.3 ex1 discs d 36 neck 13', W.discs(36).neck, 13, 1e-3);
  T('11.3 ex1 discs d 40 neck 10', W.discs(40).neck, 10, 1e-3);
  T('11.3 ex1 discs d 36 exact neck sqrt(22^2-18^2)', W.discs(36).exact, Math.sqrt(160), 1e-9);
  T('11.3 ex1 discs start d 36 k 0.3 -> 1 blob', W.cut(W.discs(W.D0.d), W.D0.k).n, 1);
  T('11.3 ex1 discs d 36 k 0.7 -> 2 blobs', W.cut(W.discs(36), 0.7).n, 2);
  T('11.3 ex1 discs d 46 apart -> neck 0', W.discs(46).neck, 0);
  /* problem 2: the strip */
  const f = W.flood();
  T('11.3 ex2 final labels', f.final.join(' '), '-1 1 1 1 1 1 -1 2 2 2 2 2 -1');
  const mk = new Int32Array(W.SW * W.SH); mk[W.SW + W.MK[0]] = 1; mk[W.SW + W.MK[1]] = 2;
  T('11.3 ex2 replay = IP.watershed', Array.from(IP.watershed(W.strip(), mk).markers.slice(W.SW, 2 * W.SW)).join(' '), f.final.join(' '));
  T('11.3 ex2 the line column', W.ASK2.line.join(' '), '6');
  T('11.3 ex2 pop order', f.steps.slice(1).map(s => s.col).join(' '), '2 4 8 10 11 1 5 7 6');
  T('11.3 ex2 pop priorities', f.steps.slice(1).map(s => s.pri).join(' '), '20 20 20 20 15 20 30 30 40');
  T('11.3 ex2 first queue', f.steps[0].queued.map(q => q.join(':')).join(' '), '2:20 4:20 8:20 10:20');
  T('11.3 ex2 col 11 labelled before col 1', f.steps.findIndex(s => s.col === 11) < f.steps.findIndex(s => s.col === 1) ? 1 : 0, 1);
  T('11.3 ex2 col 6 touches two labels', f.steps[9].lab, -1);
  /* the start state: markers at 3 and 5 put the line at column 4 */
  const f0 = W.flood(W.ROW, W.MK0);
  T('11.3 ex2 start state line', f0.final.map((v, x) => v === -1 && x > 0 && x < W.SW - 1 ? x : null).filter(v => v !== null).join(' '), '4');
  for (const [a, b] of [[2, 10], [1, 11], [3, 7], [4, 9]]) { const m = new Int32Array(W.SW * W.SH); m[W.SW + a] = 1; m[W.SW + b] = 2;
    T(`11.3 ex2 replay = engine, markers ${a} ${b}`, W.flood(W.ROW, [a, b]).final.join(' '), Array.from(IP.watershed(W.strip(), m).markers.slice(W.SW, 2 * W.SW)).join(' ')); }
  /* problem 3: the pills */
  const r = W.recipe(W.K), N = W.necks();
  T('11.3 ex3 Otsu T', r.T, 117);
  T('11.3 ex3 threshold alone: 15 objects (9 blobs + 6 specks)', r.n0, 15);
  T('11.3 ex3 specks', W.DUST.length, 6);
  T('11.3 ex3 after opening: 9', r.nOpen, 9);
  T('11.3 ex3 max distance 18.78', r.max, 18.7814, 1e-3);
  T('11.3 ex3 k max = 9.39', r.thr, 9.3907, 1e-3);
  T('11.3 ex3 sure fg blobs = markers', r.nMk, 14);
  T('11.3 ex3 watershed regions', r.nWs, 14);
  T('11.3 ex3 all 14 found', r.found, 14);
  T('11.3 ex3 sure bg px', r.nBg, 17708);
  T('11.3 ex3 sure fg px', r.nFg, 2878);
  T('11.3 ex3 unknown px', r.nUnknown, 14830);
  T('11.3 ex3 line px (border included)', r.line, 2355);
  T('11.3 ex3 border is -1', r.ws[0], -1);
  T('11.3 ex3 ask', `${W.ASK3.n0} ${W.ASK3.n07} ${W.ASK3.nWs}`, '15 12 14');
  T('11.3 ex3 highest neck 9.0 (pair 95,60 / 128,60)', N.hiNeck, 9, 1e-4);
  T('11.3 ex3 pair necks', N.necks.map(v => v.toFixed(1)).join(' '), '9.0 7.8 8.0 8.0 7.8 7.8');
  T('11.3 ex3 smallest peak (r 11)', N.loPeak, 10.7907, 1e-3);
  T('11.3 ex3 second smallest peak (r 13)', N.peaks[2], 12.9844, 1e-3);
  T('11.3 ex3 k window low', N.kLo, 0.4792, 1e-4);
  T('11.3 ex3 k window high', N.kHi, 0.5745, 1e-4);
  const cnt = k => W.recipe(k).nWs;
  T('11.3 ex3 k 0.3 (start) -> 9', cnt(W.K0), 9);
  T('11.3 ex3 k 0.45 -> 13 (one pair merged)', cnt(0.45), 13);
  T('11.3 ex3 k 0.45 merged 1', W.recipe(0.45).merged, 1);
  T('11.3 ex3 k 0.55 -> 14', cnt(0.55), 14);
  T('11.3 ex3 k 0.6 -> 13 (small pill lost)', cnt(0.6), 13);
  T('11.3 ex3 k 0.6 missed 1', W.recipe(0.6).missed, 1);
  T('11.3 ex3 k 0.7 (tutorial) -> 12', cnt(0.7), 12);
  T('11.3 ex3 k 0.8 -> 12', cnt(0.8), 12);
  T('11.3 ex3 regions = markers for every k', W.KS.every(k => W.recipe(k).nWs === W.recipe(k).nMk) ? 1 : 0, 1);
  T('11.3 ex3 profile neck = pair E neck', W.profile().neck, 8, 1e-4);
  T('11.3 ex3 profile min between the peaks', Math.min(...W.profile().v.slice(25, 58)), 8, 1e-4);
  /* the program's default run on the pills equals the page's recipe */
  const p = W.run(W.pills().img, { k: 0.5, it: 2, bgIt: 3 });
  T('11.3 prog = recipe', `${p.T} ${p.n0} ${p.nOpen} ${p.nMk} ${p.nWs} ${p.line}`, `${r.T} ${r.n0} ${r.nOpen} ${r.nMk} ${r.nWs} ${r.line}`);
  T('11.3 prog markers count (n of connectedComponents incl. background)', p.nMk + 1, 15);
  const q = W.run(W.pills().img, { k: 0.5, it: 0 });
  T('11.3 prog no opening: specks stay', q.nOpen, 15);
});
})(typeof window !== 'undefined' ? window : globalThis);
