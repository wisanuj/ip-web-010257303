/* ch10_2.js — the numbers and pictures of page 10.2 (opening and closing, Gonzalez 4e section 9.3). Loads in deno too: no DOM at load time.
   CH10.oc.GRID: the hand grid of problem 1 (rows of 0/1) and grid helpers; print(): a synthetic fingerprint (ridges = 1) with its clean
   version, the specks and breaks added to it (known places, so the page can count what is left), and the gray picture a scanner would save;
   parts(): the binary parts picture of chapter 1 (IP.synth.parts thresholded at 120) with its components, for the size-selecting opening.
   Binary pictures are uint8 0/255 like OpenCV's; every operation is IP.morphEx / IP.morph (cv.morphologyEx / cv.erode / cv.dilate). */
(function (global) {
'use strict';
const CH = global.CH10 = global.CH10 || {};
const IP = global.IP;
const OC = CH.oc = {};
OC.K3 = () => IP.getSE('rect', 3);
OC.SE = (shape, k) => IP.getSE(shape, k);

/* ---------- problem 1: the hand grid ---------- */
/* 23 × 14 pixels, every object at least 2 pixels from the edge and 3 from the others (a 3 × 3 closing bridges gaps of up to 2 pixels):
   A, a 4 × 4 block with a 1-pixel spur; a lone speck; B, two 3 × 3 blocks with a 1-pixel gap between them; D, a 7 × 7 block with a 1-pixel hole */
OC.GW = 23; OC.GH = 14;
const G = s => s.map(r => r.split('').map(Number));
OC.GRID = G([
  '00000000000000000000000',
  '00000000000000000000000',
  '00111100001000111111100',
  '00111110000000111111100',
  '00111100000000111111100',
  '00111100000000111011100',
  '00000000000000111111100',
  '00000000000000111111100',
  '00000000000000111111100',
  '00111011100000000000000',
  '00111011100000000000000',
  '00111011100000000000000',
  '00000000000000000000000',
  '00000000000000000000000']);
/* other presets for the sim (the start state is not the asked grid) */
OC.PRESETS = {
  ask: OC.GRID,
  start: G([
  '00000000000000000000000',
  '00000000000000000000000',
  '00011100000000000000000',
  '00111110000000011111000',
  '00111110000100011111000',
  '00111110000000011001000',
  '00011100000000011111000',
  '00000000000000000000000',
  '00000000000000000000000',
  '00011111111100000110000',
  '00011111111100000110000',
  '00000000000000000000000',
  '00000000000000000000000',
  '00000000000000000000000']),
  letter: G([
  '00000000000000000000000',
  '00000000000000000000000',
  '00111111111111111111100',
  '00111111111111111111100',
  '00111000000000000011100',
  '00111000001000000011100',
  '00111000000000000011100',
  '00111000000000000011100',
  '00111111111101111111100',
  '00111111111101111111100',
  '00111111111111111111100',
  '00000000000000000000000',
  '00000000000000000000000',
  '00000000000000000000000']) };
OC.toImg = rows => { const h = rows.length, w = rows[0].length, im = IP.img(w, h); rows.forEach((r, y) => r.forEach((v, x) => { im.d[y * w + x] = v ? 255 : 0; })); return im; };
OC.toRows = im => Array.from({ length: im.h }, (_, y) => Array.from({ length: im.w }, (_, x) => im.d[y * im.w + x] ? 1 : 0));
OC.count = rows => rows.reduce((a, r) => a + r.reduce((b, v) => b + (v ? 1 : 0), 0), 0);
/* the grid through one operation: 'erode', 'dilate', 'open', 'close' (and the two steps of open/close for showing) */
OC.gridOp = (rows, op, K = OC.K3()) => OC.toRows(IP.morphEx(OC.toImg(rows), op, K));
OC.ASK1C = (() => { const g = OC.GRID, K = IP.getSE('cross', 3); return { open: OC.count(OC.gridOp(g, 'open', K)), close: OC.count(OC.gridOp(g, 'close', K)), er: OC.count(OC.gridOp(g, 'erode', K)) }; })();
OC.ASK1 = (() => { const g = OC.GRID; return { n: OC.count(g), open: OC.count(OC.gridOp(g, 'open')), close: OC.count(OC.gridOp(g, 'close')), er: OC.count(OC.gridOp(g, 'erode')), di: OC.count(OC.gridOp(g, 'dilate')) }; })();

/* ---------- problem 2: a fingerprint ---------- */
/* ridges: cos(2π·ρ/P) > c0 inside an oval finger outline; ρ = a warped distance from the core. Specks: small blobs in the middle of valleys (they touch no
   ridge); breaks: 2 × 2 holes cut into the middle of a ridge. Seeded: the same picture every time. */
OC.PW = 240; OC.PH = 180;
let PR = null, BRK = 1;
OC.setBreak = n => { BRK = n; PR = null; E2 = null; RC.clear(); };
OC.print = () => { if (PR) return PR;
  const W = OC.PW, H = OC.PH, cx = 118, cy = 98, P = 9, c0 = -0.05, clean = IP.img(W, H), ph = new Float64Array(W * H), rnd = IP.rng(101);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, out = ((x - cx) / 106) ** 2 + ((y - cy) / 84) ** 2;
    const rho = Math.hypot(x - cx, (y - cy) / 1.25) + 3 * Math.sin(x / 23) + 2 * Math.sin(y / 17), c = Math.cos(2 * Math.PI * rho / P); ph[i] = c;
    clean.d[i] = out <= 1 && c > c0 ? 255 : 0; }
  const noisy = IP.img(W, H, Uint8ClampedArray.from(clean.d)), at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : clean.d[y * W + x];
  const free = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (at(x + i, y + j)) return false; return x > 1 && y > 1 && x < W - 2 && y < H - 2; };
  const specks = [], breaks = [], SH = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]]];
  for (let tries = 0; specks.length < 70 && tries < 20000; tries++) { const x = 4 + Math.floor(rnd() * (W - 8)), y = 4 + Math.floor(rnd() * (H - 8)), s = SH[Math.floor(rnd() * 4)];
    if (((x - cx) / 104) ** 2 + ((y - cy) / 82) ** 2 > 1) continue; if (!s.every(([dx, dy]) => free(x + dx, y + dy))) continue;
    if (specks.some(p => Math.abs(p.x - x) < 6 && Math.abs(p.y - y) < 6)) continue; specks.push({ x, y, s }); s.forEach(([dx, dy]) => { noisy.d[(y + dy) * W + x + dx] = 255; }); }
  for (let tries = 0; breaks.length < 50 && tries < 20000; tries++) { const x = 4 + Math.floor(rnd() * (W - 8)), y = 4 + Math.floor(rnd() * (H - 8)), i = y * W + x;
    if (!clean.d[i] || ph[i] < 0.93 || ((x - cx) / 100) ** 2 + ((y - cy) / 78) ** 2 > 1) continue; if (breaks.some(p => Math.abs(p.x - x) < 8 && Math.abs(p.y - y) < 8)) continue;
    breaks.push({ x, y }); noisy.d[y * W + x] = 0; if (BRK > 1) noisy.d[y * W + x + 1] = 0; }
  /* what a scanner saves: ridges dark (60), paper light (205), a little Gaussian noise; Otsu (inverted) gives the noisy binary picture back exactly */
  const gray = IP.img(W, H), gr = IP.rng(7); for (let i = 0; i < W * H; i++) gray.d[i] = Math.max(0, Math.min(255, IP.rint((noisy.d[i] ? 60 : 205) + 6 * IP.gauss(gr))));
  return (PR = { clean, noisy, gray, specks, breaks }); };
/* how much noise is left in a result: specks still white at their first pixel, breaks still black at their first pixel, and the % of pixels that differ
   from the clean ridges */
OC.score = (res, pr = OC.print()) => { const W = pr.clean.w; let wrong = 0; for (let i = 0; i < res.d.length; i++) if ((res.d[i] > 0) !== (pr.clean.d[i] > 0)) wrong++;
  return { specks: pr.specks.filter(p => res.d[p.y * W + p.x]).length, breaks: pr.breaks.filter(p => !res.d[p.y * W + p.x] || (BRK > 1 && !res.d[p.y * W + p.x + 1])).length,
    wrong, pct: 100 * wrong / res.d.length }; };
const RC = new Map();
OC.run = (seq, K, key) => { const k = key || seq.join('-'); if (RC.has(k)) return RC.get(k); let im = OC.print().noisy; for (const op of seq) im = IP.morphEx(im, op, K || OC.K3()); RC.set(k, im); return im; };
let E2 = null;
OC.EX2 = () => { if (E2) return E2; const pr = OC.print(), K = OC.K3(), o = IP.morphEx(pr.noisy, 'open', K), oc = IP.morphEx(o, 'close', K), c = IP.morphEx(pr.noisy, 'close', K), co = IP.morphEx(c, 'open', K);
  const tr = IP.morphEx(pr.noisy, 'open', K, { iterations: 2 }), tw = IP.morphEx(o, 'open', K);
  return (E2 = { noisy: OC.score(pr.noisy), open: OC.score(o), oc: OC.score(oc), close: OC.score(c), co: OC.score(co), trap: OC.score(tr), twice: OC.score(tw), sameTwice: IP.same(tw, o),
    sameTrap5: IP.same(tr, IP.morphEx(pr.noisy, 'open', IP.getSE('rect', 5))), nSpecks: pr.specks.length, nBreaks: pr.breaks.length, ridgePx: IP.nz(pr.clean), T: IP.otsu(IP.hist(pr.gray)).T }); };

/* ---------- problem 3: size selection on the parts picture ---------- */
let PA = null;
OC.parts = () => { if (PA) return PA; const bw = IP.threshold(IP.synth.parts().img, 120), L = IP.label(bw, 8), filled = IP.fillHoles(bw);
  /* names of the 7 components, in label order (IP.synth.parts: three washers, three pins, a plate) */
  const kind = L.stats.slice(1).map(s => s.w === s.h && s.w < 40 ? 'pin' : s.w === s.h ? 'washer' : 'plate');
  return (PA = { bw, L, filled, kind }); };
/* the pixels of each original component left after a picture-wide operation */
OC.left = im => { const { L } = OC.parts(), n = new Array(L.n - 1).fill(0); for (let i = 0; i < im.d.length; i++) if (im.d[i] && L.labels[i]) n[L.labels[i] - 1]++; return n; };
const PC = new Map();
OC.sizeOpen = (d, filled = false) => { const k = d + (filled ? 'f' : ''); if (PC.has(k)) return PC.get(k); const A = OC.parts(), o = IP.morphEx(filled ? A.filled : A.bw, 'open', IP.getSE('ellipse', d)); PC.set(k, o); return o; };
/* which kinds survive an opening (a component survives if any of its pixels is left) */
OC.kept = (d, filled = false) => { const left = OC.left(OC.sizeOpen(d, filled)), { kind } = OC.parts(), c = { washer: 0, pin: 0, plate: 0 }; left.forEach((n, i) => { if (n) c[kind[i]]++; }); return c; };
/* problem 3's asked number: with the holes filled, the smallest odd d whose ellipse opening leaves only the three washers (d 31 already removes every pin
   but keeps the plate; the smallest washer, 61 pixels across, goes at d 61) */
OC.ASK3 = { d: 33, pinsGone: 31, washersGone: 61 };
/* the components of a binary picture with at most n pixels (what the Python program counts as specks), and all components */
OC.comps = bw => IP.label(bw, 8).n - 1;
OC.small = (bw, n = 4) => IP.label(bw, 8).stats.slice(1).filter(s => s.area <= n).length;
/* the intro figure: a 24 × 7 strip (not the asked grid): a 3 × 3 block with a spur, a speck, two 3 × 3 blocks with a 1-pixel gap */
OC.INTRO = G([
  '000000000000000000000000',
  '000000000000000000000000',
  '001110000000011101110000',
  '001111000100011101110000',
  '001110000000011101110000',
  '000000000000000000000000',
  '000000000000000000000000']);
})(typeof window !== 'undefined' ? window : globalThis);
