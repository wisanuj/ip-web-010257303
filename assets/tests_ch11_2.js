/* tests_ch11_2.js — the numbers of page 11.2 (region growing and flood fill): the grid's four region sizes, the plate on the belt (fixed against
   floating range, the leak), the weld X-ray (automatic seeds, growing against one global threshold) and the program's printed numbers. */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, G = global.CH11.grow;
  /* problem 1: the grid */
  T('11.2 grid fixed ±5, 4-connected = 10', G.ASK1.fixed4, 10);
  T('11.2 grid floating ±5, 4-connected = 24 (the whole ramp)', G.ASK1.float4, 24);
  T('11.2 grid fixed ±5, 8-connected = 13 (+ the leg)', G.ASK1.fixed8, 13);
  T('11.2 grid floating ±5, 8-connected = 27', G.ASK1.float8, 27);
  T('11.2 grid seed value 98', G.GRID[G.SEED1[0]][G.SEED1[1]], 98);
  T('11.2 grid start state (seed on the ramp, ±3 floating) = 3', G.region1(G.START1.seed, G.START1.T, G.START1.fixed, G.START1.conn).area, 3);
  /* the layers of the growth agree with the region, for every mode */
  [[true, 4], [false, 4], [true, 8], [false, 8]].forEach(([f, c]) => { const lay = G.layers1(G.SEED1, 5, f, c), r = G.region1(G.SEED1, 5, f, c);
    let same = 0; for (let i = 0; i < lay.length; i++) if ((lay[i] >= 0) === !!r.mask.d[i]) same++;
    T(`11.2 grid layers = region (${f ? 'fixed' : 'floating'} ${c})`, same, lay.length); });
  T('11.2 grid floating 4: the farthest pixels (column 8, rows 1 and 3) join at step 7', Math.max(...G.layers1(G.SEED1, 5, false, 4)), 7);
  T('11.2 grid with T = 0 only the seed', G.region1(G.SEED1, 0, true, 4).area, 1);
  /* the intro row */
  T('11.2 intro row fixed ±5 = 3 cells', G.rowRegion(5, true).reduce((a, v) => a + v, 0), 3);
  T('11.2 intro row floating ±5 = 7 cells', G.rowRegion(5, false).reduce((a, v) => a + v, 0), 7);
  T('11.2 intro row floating stops before 160', G.rowRegion(5, false)[8], 0);
  /* problem 2: the plate */
  T('11.2 plate seed value 169', G.ASK2.seedVal, 169);
  T('11.2 plate fixed ±20 area', G.ASK2.fixedArea, 19861);
  T('11.2 plate fixed ±20 stays inside', G.ASK2.fixedLeak ? 1 : 0, 0);
  T('11.2 plate floating ±5 area', G.ASK2.floatArea, 63851);
  T('11.2 plate floating ±5 leaks to the border', G.ASK2.floatLeak ? 1 : 0, 1);
  T('11.2 plate true area (body minus the pore)', G.trueArea(), 19018);
  T('11.2 plate fixed ±5 = a band', G.region2(G.SEED2, 5, true, 4).area, 5893);
  T('11.2 plate floating ±2 still leaks', G.leaks(G.region2(G.SEED2, 2, false, 4).mask) ? 1 : 0, 1);
  T('11.2 plate floating ±1 stays inside', G.region2(G.SEED2, 1, false, 4).area, 18621);
  T('11.2 plate start state (belt, floating ±2) leaks', G.region2(G.START2.seed, G.START2.T, false, 4).area, 63768);
  T('11.2 plate fixed ±20 pixels outside the body (the bevel)', (() => { const r = G.region2(G.SEED2, 20, true, 4), b = G.plate().body; let n = 0; for (let i = 0; i < b.length; i++) if (r.mask.d[i] && !b[i]) n++; return n; })(), 843);
  /* problem 3: the weld */
  const im = G.weld().img; let n255 = 0, mx = 0; for (const v of im.d) if (v === 255) n255++;
  T('11.2 weld pixels at 255', n255, 375);
  T('11.2 weld seeds', G.seeds().map(p => p.join(',')).join(' '), '62,78 221,81 280,80 148,84');
  T('11.2 weld T 60: grown regions', G.ASK3.grown, 4);
  T('11.2 weld T 60: grown pixels', G.ASK3.grownPx, 933);
  T('11.2 weld T 60: areas', G.ASK3.areas.join(','), '180,392,226,135');
  T('11.2 weld T 60: threshold pieces', G.ASK3.thr, 6);
  T('11.2 weld T 60: threshold pixels', G.ASK3.thrPx, 959);
  T('11.2 weld T 70: threshold pieces (bead tops)', G.thr3(70).n, 21);
  T('11.2 weld T 70: still 4 grown regions', G.grow3(70).n, 4);
  T('11.2 weld T 80: threshold pieces', G.thr3(80).n, 103);
  T('11.2 weld T 90: the grown regions merge with the bead', G.grow3(90).n, 1);
  T('11.2 weld T 90: grown pixels', G.grow3(90).px, 5577);
  T('11.2 weld T 30: threshold pieces', G.thr3(30).n, 5);
  /* growing = the threshold's 8-connected pieces that hold a seed (an independent way) */
  [30, 60, 70, 90].forEach(T3 => { const t = G.thr3(T3), L = IP.label(t.mask, 8), keep = new Set(G.seeds().map(([x, y]) => L.labels[y * im.w + x]).filter(l => l)); let px = 0; for (const l of L.labels) if (keep.has(l)) px++;
    T(`11.2 weld T ${T3}: growing = pieces with a seed`, G.grow3(T3).px, px); });
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { let near = false; for (const d of G.DEFECTS) { if (Math.hypot(x - d.x, y - d.y) < 20 || (d.x2 && Math.hypot(x - (d.x + d.x2) / 2, y - (d.y + d.y2) / 2) < 25)) near = true; }
    for (const s of G.SPATTER) if (Math.hypot(x - s.x, y - s.y) < 8) near = true; if (!near && im.d[y * im.w + x] > mx) mx = im.d[y * im.w + x]; }
  T('11.2 weld brightest bead pixel away from defects and spatter', mx, G.BEADMAX);
  /* the program */
  T('11.2 prog brightest pixel (np.argmax)', G.firstMax(im).join(','), '60,74');
  T('11.2 prog fixed fill from it, loDiff 60', IP.floodRange(im, G.firstMax(im), 60, 0, true, 8).area, 180);
  const fl = IP.floodRange(im, G.firstMax(im), 10, 10, false, 8);
  T('11.2 prog floating ±10 area', fl.area, 51110);
  T('11.2 prog floating ±10 leaks', G.leaks(fl.mask) ? 1 : 0, 1);
  T('11.2 prog floating ±8 stays', IP.floodRange(im, G.firstMax(im), 8, 8, false, 8).area, 100);
});
})(typeof window !== 'undefined' ? window : globalThis);
