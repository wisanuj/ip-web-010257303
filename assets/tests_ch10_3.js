/* tests_ch10_3.js — page 10.3: hit-or-miss, boundaries, holes and skeletons (CH10.alg). */
(function (global) {
'use strict';
const ALL = global.IPTESTS_ALL = global.IPTESTS_ALL || [];
ALL.push(T => {
  const IP = global.IP, A = global.CH10.alg, nz = IP.nz, pos = m => JSON.stringify(A.matches(m));
  /* problem 1: hit-or-miss on the painted grids */
  const pads = A.fromRows(A.GRIDS.pads), wire = A.fromRows(A.GRIDS.wire);
  T('10.3 pads grid is 16 × 11', `${pads.w} x ${pads.h}`, '16 x 11');
  T('10.3 isolated-pixel kernel on the pads grid: 5 matches', A.ASK.p1.iso, 5, 0);
  T('10.3 … at (1, 10), (2, 14), (5, 2), (8, 4), (9, 11)', pos(A.hm(pads, A.K.iso)), '[[1,10],[2,14],[5,2],[8,4],[9,11]]');
  T('10.3 top-left corner kernel: 3 matches, one per pad', A.ASK.p1.tl, 3, 0);
  T('10.3 … at (1, 1), (3, 7), (7, 1) (the thin line in row 7 does not match)', pos(A.hm(pads, A.K.tl)), '[[1,1],[3,7],[7,1]]');
  T('10.3 wire grid (start state): no isolated pixel, no top-left corner', nz(A.hm(wire, A.K.iso)) + ' ' + nz(A.hm(wire, A.K.tl)), '0 0');
  T('10.3 wire: the right-end kernel finds 2 ends, the 8 end kernels find 4', nz(A.hm(wire, A.K.endR)) + ' ' + nz(A.ends(wire)), '2 4');
  T('10.3 the 8 end kernels each have 1 centre + 1 neighbour as object, 7 as background', A.ENDS.every(K => K.flat().filter(v => v === 1).length === 2 && K.flat().filter(v => v === -1).length === 7) ? 'yes' : 'no', 'yes');
  const b85 = A.bw(85), iso = A.hm(b85, A.K.iso), cl = IP.sub(b85, iso);
  T('10.3 parts at T 85: 106 objects, 99 isolated pixels', (IP.label(b85).n - 1) + ' ' + nz(iso), '106 99');
  T('10.3 … removing them leaves 7 objects, the picture of T 120', (IP.label(cl).n - 1) + ' ' + IP.same(cl, A.bw(120)), '7 true');
  /* problem 2: boundaries and holes */
  const bw = A.bw(120);
  T('10.3 boundary pixels: 3 × 3 square 1756, cross 1246, 5 × 5 square 3466', ['rect3', 'cross3', 'rect5'].map(k => nz(A.boundary(bw, k))).join(' '), '1756 1246 3466');
  const H = A.holes(bw);
  T('10.3 the parts picture has 5 holes', A.ASK.p2.n, 5, 0);
  T('10.3 hole areas sorted: 154, 154, 373, 517, 793', H.list.map(h => h.area).sort((a, b) => a - b).join(', '), '154, 154, 373, 517, 793');
  T('10.3 the largest hole is the middle washer\'s, centred at (136, 158)', (() => { const h = H.list.find(x => x.area === A.ASK.p2.big); return `${A.ASK.p2.big} ${Math.round(h.cy)} ${Math.round(h.cx)}`; })(), '793 136 158');
  T('10.3 all the holes together: 1991 pixels (filled − bw)', H.total, nz(H.filled) - nz(bw), 0);
  T('10.3 floodFill hole filling = Gonzalez\'s reconstruction hole filling', IP.same(H.filled, IP.fillHolesRec(bw)) ? 'yes' : 'no', 'yes');
  const F = A.fillFrom(bw, A.SEED);
  T('10.3 filling from the seed (136, 158) with the cross: 22 rounds, 793 pixels', `${F.steps} ${F.area}`, '22 793');
  T('10.3 … X_22 is already the whole hole, X_21 is not', `${nz(F.at(22))} ${nz(F.at(21)) < 793}`, '793 true');
  T('10.3 the fill never leaves the hole', (() => { const o = F.out; for (let i = 0; i < o.d.length; i++) if (o.d[i] && bw.d[i]) return 'no'; return 'yes'; })(), 'yes');
  T('10.3 holeAt: the seed is in a hole, a washer pixel is not', `${A.holeAt(bw, 136, 158) > 0} ${A.holeAt(bw, 136, 158 + 25)}`, 'true 0');
  /* problem 3: skeletons */
  const sq = A.skel(A.SQ), sqr = A.skel(A.SQ, 'rect');
  T('10.3 square 7 × 7, cross B: K = 3, 13 skeleton pixels', `${A.ASK.p3.K} ${A.ASK.p3.n}`, '3 13');
  T('10.3 … S_0 … S_3 have 4, 4, 4, 1 pixels', sq.parts.map(p => nz(p)).join(','), '4,4,4,1');
  T('10.3 … the skeleton is the two diagonals', A.toRows(sq.skel).slice(2, 9).join('|'), '..#.....#..|...#...#...|....#.#....|.....#.....|....#.#....|...#...#...|..#.....#..');
  T('10.3 square with the square B: K = 3, only the middle pixel', `${sqr.K} ${nz(sqr.skel)} ${sqr.skel.d[5 * 11 + 5] ? 1 : 0}`, '3 1 1');
  T('10.3 rebuilding ∪ (S_k ⊕ kB) gives the square back (both B)', `${IP.same(A.recon(sq), A.SQ)} ${IP.same(A.recon(sqr, 'rect'), A.SQ)}`, 'true true');
  const fp = A.filledParts(), sf = A.skel(fp);
  T('10.3 filled parts, cross B: K = 40, 287 skeleton pixels, 120 end points', `${sf.K} ${nz(sf.skel)} ${nz(A.ends(sf.skel))}`, '40 287 120');
  T('10.3 … rebuilt exactly from the skeleton', IP.same(A.recon(sf), fp) ? 'yes' : 'no', 'yes');
  T('10.3 filled parts, square B: K = 28, 249 pixels', (() => { const r = A.skel(fp, 'rect'); return `${r.K} ${nz(r.skel)}`; })(), '28 249');
  T('10.3 the plate alone: 1371 pixels, K = 9, 163 skeleton pixels', `${nz(A.plate())} ${A.skel(A.plate()).K} ${nz(A.skel(A.plate()).skel)}`, '1371 9 163');
  T('10.3 kmap marks every skeleton pixel with its k', (() => { const km = A.kmap(sq); let n = 0; for (const v of km) if (v >= 0) n++; return `${n} ${km[5 * 11 + 5]}`; })(), '13 3');
});
})(typeof window !== 'undefined' ? window : globalThis);
