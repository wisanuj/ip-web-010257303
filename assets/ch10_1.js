/* ch10_1.js — the numbers and pictures of page 10.1 (erosion and dilation, Gonzalez 4e 9.1–9.2). Loads in deno too: no DOM at load time.
   CH10.ed.grid(name): the small paintable pictures of problems 1 and 3 (0/255, 12 × 9); SE(key): the three structuring elements of problem 1
   (cv.getStructuringElement RECT 3 × 3, CROSS 3 × 3, ELLIPSE 5 × 5); probe(im, op, K, r, c, anchor): what the kernel covers at one pixel and why the
   result is 0 or 255; scene(): the binary parts picture of problem 2 and the program (the parts of IP.synth.parts plus a wire, a touching pin, a
   cracked plate, dust and a rail along the bottom edge), as a gray picture and thresholded at 120; count(bw): objects (8-connected, like
   cv.connectedComponentsWithStats). */
(function (global) {
'use strict';
const CH = global.CH10 = global.CH10 || {};
const IP = global.IP;
const ED = CH.ed = {};

/* ---------- structuring elements ---------- */
ED.SES = { rect3: ['rect', 3], cross3: ['cross', 3], ell5: ['ellipse', 5] };
ED.SE = key => IP.getSE(ED.SES[key][0], ED.SES[key][1]);
ED.SENAME = { rect: ['สี่เหลี่ยม', 'rectangle'], cross: ['กากบาท', 'cross'], ellipse: ['วงรี', 'ellipse'] };
ED.CV = { rect: 'MORPH_RECT', cross: 'MORPH_CROSS', ellipse: 'MORPH_ELLIPSE' };

/* ---------- problem 1 and 3: small pictures ('#' = 255) ---------- */
ED.GW = 12; ED.GH = 9;
ED.PRESETS = {
  square: ['............', '............', '...#####....', '...#####....', '...#####....', '...#####....', '...#####....', '............', '............'],
  bridge: ['............', '.####..####.', '.####..####.', '.##########.', '.####..####.', '.####..####.', '............', '.#........#.', '............'],
  ell:    ['............', '.##.........', '.##.........', '.##.........', '.##.........', '.#######....', '.#######....', '............', '............'],
  ring:   ['............', '..#######...', '..#.....#...', '..#.....#...', '..#..#..#...', '..#.....#...', '..#######...', '............', '............'],
  tee:    ['............', '.#########..', '.#########..', '....###.....', '....###.....', '....###.....', '....###.....', '............', '............'],
  dot:    ['............', '............', '............', '............', '.....#......', '............', '............', '............', '............'] };
ED.grid = name => { const P = ED.PRESETS[name], o = IP.img(ED.GW, ED.GH); P.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') o.d[r * ED.GW + c] = 255; })); return o; };
/* what the kernel covers at pixel (r, c): each kernel cell → { r, c, inside, v }; the result is the min (erode) or max (dilate) over the cells
   that are inside the picture (outside counts as no effect, OpenCV's default border) */
ED.probe = (im, op, K, r, c, anchor) => { const kh = K.length, kw = K[0].length, ax = anchor ? anchor[0] : kw >> 1, ay = anchor ? anchor[1] : kh >> 1, cells = [];
  K.forEach((row, j) => row.forEach((k, i) => { if (!k) return; const rr = r + j - ay, cc = c + i - ax, inside = rr >= 0 && cc >= 0 && rr < im.h && cc < im.w; cells.push({ r: rr, c: cc, inside, v: inside ? im.d[rr * im.w + cc] : null }); }));
  const vals = cells.filter(x => x.inside).map(x => x.v), out = op === 'erode' ? (vals.length ? Math.min(...vals) : 255) : (vals.length ? Math.max(...vals) : 0);
  return { cells, vals, out }; };
ED.op = (im, op, K, o) => IP.morph(im, op, K, o);

/* ---------- problem 2: the parts scene ---------- */
let SC = null;
ED.scene = () => { if (SC) return SC; const P = IP.synth.parts(), g = IP.img(P.img.w, P.img.h, Uint8ClampedArray.from(P.img.d)), W = g.w, H = g.h;
  const put = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) g.d[y * W + x] = v; };
  for (let y = 44; y <= 45; y++) for (let x = 90; x <= 122; x++) put(x, y, 190);                        /* a wire 2 pixels thick: washer ↔ pin */
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - 279, y - 182) <= 10) put(x, y, 192);   /* a pin touching the small pin */
  { const ca = Math.cos(0.42), sa = Math.sin(0.42); for (let y = 100; y < 180; y++) for (let x = 200; x < 300; x++) { const dx = x - 246, dy = y - 140, u = dx * ca + dy * sa, q = -dx * sa + dy * ca; if (Math.abs(u) < 1 && Math.abs(q) <= 16) put(x, y, 60); } }   /* a crack across the plate */
  ED.DUST.forEach(([x, y, s]) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) put(x + i, y + j, 188); });
  for (let y = 196; y < H; y++) for (let x = 0; x < W; x++) put(x, y, 186);                            /* a guide rail along the bottom edge */
  SC = { gray: g, bw: IP.threshold(g, 120) }; return SC; };
ED.DUST = [[20, 20, 1], [200, 30, 2], [150, 80, 1], [100, 180, 2], [220, 100, 1], [30, 110, 2]];   /* x, y, size */
ED.count = bw => IP.label(bw, 8).n - 1;
const RC = new Map();
/* the scene through one operation, cached: o = { op, shape, k, it, border } */
ED.apply = o => { const key = `${o.op}|${o.shape}|${o.k}|${o.it}|${o.border}`; if (RC.has(key)) return RC.get(key);
  const bw = ED.scene().bw, out = IP.morph(bw, o.op, IP.getSE(o.shape, o.k), { iterations: o.it, border: o.border === 'zero' ? 'constant' : undefined, value: 0 });
  const r = { out, n: ED.count(out), px: IP.nz(out) }; if (RC.size > 80) RC.clear(); RC.set(key, r); return r; };

/* ---------- problem 3: the lopsided kernel ---------- */
ED.LK = [[1, 0, 0], [1, 0, 0], [1, 1, 1]];   /* an L: the left column and the bottom row */
ED.flipK = K => K.slice().reverse().map(r => r.slice().reverse());   /* cv.flip(K, -1): the reflected kernel B̂ */
ED.cvDilate = (A, K, anchor) => IP.morph(A, 'dilate', K, { anchor });
/* Gonzalez's A ⊕ B = {z | (B̂)z ∩ A ≠ ∅}: OpenCV's dilate with the flipped kernel (and the anchor flipped with it) */
ED.gzDilate = (A, K, anchor) => { const kh = K.length, kw = K[0].length, a = anchor || [kw >> 1, kh >> 1]; return IP.morph(A, 'dilate', ED.flipK(K), { anchor: [kw - 1 - a[0], kh - 1 - a[1]] }); };
ED.dual = (A, K, anchor) => IP.same(IP.not(IP.morph(A, 'erode', K, { anchor })), IP.morph(IP.not(A), 'dilate', K, { anchor }));

/* ---------- the numbers the page asks for ---------- */
ED.ASK = { p1: { erRect: 9, dilRect: 49, dilCross: 45 }, p2: { er3: 9, di3: 13 } };
/* the intro figure: a small shape A, the 3 × 3 cross B, A ⊖ B and A ⊕ B */
ED.INTRO = ['........', '.####...', '.######.', '.####...', '.####...', '........'];
ED.intro = () => { const h = ED.INTRO.length, w = ED.INTRO[0].length, A = IP.img(w, h); ED.INTRO.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') A.d[r * w + c] = 255; }));
  const B = IP.getSE('cross', 3); return { A, B, er: IP.morph(A, 'erode', B), di: IP.morph(A, 'dilate', B) }; };
})(typeof window !== 'undefined' ? window : globalThis);
