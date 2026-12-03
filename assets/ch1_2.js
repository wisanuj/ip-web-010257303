/* ch1_2.js — page 1.2 (lighting): a small image-formation model, the five scenes, and the numbers the page shows.
   Loads in deno too: no DOM at load time.

   The model. A scene is a height map H (in pixel units: 1 = one pixel ≈ 0.1 mm), a per-pixel albedo A (0…1, the matte colour), and a
   material index per pixel with { S: strength of the mirror-like reflection, rho: its blur in degrees (0 = perfect mirror, 40 = rough) },
   plus a transmission mask (1 = light passes: a hole, or no object) for the backlight. The camera looks straight down (v = [0, 0, 1]),
   orthographic. A light is its radiance over directions L(elevation, azimuth) in 0…1:
     ring at elevation θ (a band ±6° wide all round), coaxial (a 6° cone around the camera axis, through the half mirror),
     dome (everything from 8° to 83° elevation: open at the rim, a hole at the top for the camera), bar (a low strip from one side),
     backlight (a bright panel under the object: handled on its own).
   Each pixel: normal n from H; diffuse  A · E(n)  with E(n) = Σ L(l)·max(0, n·l)·dω / Σ L(l)·dω (the light's output, n·l = cosine of incidence);
   specular  S · L̄(r), the light's radiance seen in the mirror direction r = 2(n·v)n − v, averaged over a cone of half-angle rho.
   A mirror shows the light source itself: it is bright only where the source sits in the mirror direction.
   Then auto exposure as in a camera (the brightest 1 % of the picture → 235, at most 4 × the base gain), and seeded noise.
   Directions are tabulated (elevation steps of 0.5°, azimuth 3°) so a render of 240 × 180 pixels takes a few milliseconds. */
(function (global) {
'use strict';
const CH = global.CH1 = global.CH1 || {}, IP = global.IP, L = CH.L = {};
const D2R = Math.PI / 180, R2D = 180 / Math.PI, W = 240, H0 = 180;
const dirOf = (el, az) => [Math.cos(el * D2R) * Math.cos(az * D2R), Math.cos(el * D2R) * Math.sin(az * D2R), Math.sin(el * D2R)];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const azd = (a, b) => { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
L.W = W; L.H = H0;
L.GAIN = 230; L.GMAX = 4 * 230; L.NOISE = 2.5;

/* ---------- lights ---------- */
L.light = (kind, o = {}) => {
  if (kind === 'ring') { const th = o.theta ?? 60, hw = o.hw ?? 6; return { kind, theta: th, sym: true, f: el => Math.abs(el - th) <= hw ? 1 : 0 }; }
  if (kind === 'coax') return { kind, sym: true, f: el => el >= 84 ? 1 : 0 };
  if (kind === 'dome') return { kind, sym: true, f: el => el >= 8 && el <= 83 ? 1 : 0 };
  if (kind === 'bar') { const el0 = o.el ?? 15, az0 = o.az ?? 180; return { kind, el: el0, az: az0, sym: false, f: (el, az) => Math.abs(el - el0) <= 5 && azd(az, az0) <= 22 ? 1 : 0 }; }
  if (kind === 'back') return { kind, back: true, sym: true, f: () => 0 };
  throw new Error('light ' + kind); };
/* sample directions of a light (for the diffuse part): a 1° × 3° grid over the upper hemisphere, weight = L · cos(el) (solid angle) */
const samples = lt => { const out = []; for (let el = 0.5; el < 90; el += 1) for (let az = 0; az < 360; az += 3) { const v = lt.f(el, az); if (v > 0) out.push({ d: dirOf(el, az), w: v * Math.cos(el * D2R) }); } return out; };
/* E(n): the diffuse light on a matte surface of normal n, as a share of the light's whole output (Σ w): a sheet facing up gets the
   average sine of the light's elevation, so a low light leaves a flat surface dim while a mirror still shows the source at full radiance */
const tables = new Map();
const lightTables = lt => { const key = lt.kind + '|' + (lt.theta ?? '') + '|' + (lt.el ?? '') + '|' + (lt.az ?? '') + '|' + (lt.hw ?? ''); let T = tables.get(key); if (T) return T;
  const S = samples(lt); let norm = 0; S.forEach(s => { norm += s.w; });
  const E = (n) => { let e = 0; for (const s of S) { const c = n[0] * s.d[0] + n[1] * s.d[1] + n[2] * s.d[2]; if (c > 0) e += s.w * c; } return norm > 0 ? e / norm : 0; };
  const nE = 91, nA = lt.sym ? 1 : 60; const Et = new Float32Array(nE * nA);
  for (let i = 0; i < nE; i++) for (let j = 0; j < nA; j++) Et[i * nA + j] = E(dirOf(i, j * 6));
  T = { lt, Et, nA, blur: new Map(), S }; tables.set(key, T); if (tables.size > 60) tables.delete(tables.keys().next().value); return T; };
/* L̄(r): the light's radiance averaged over a cone of half-angle rho around r (19 points: the axis, 6 at rho/2, 12 at rho) */
const blurTable = (T, rho) => { let B = T.blur.get(rho); if (B) return B; const lt = T.lt, nE = 181, nA = lt.sym ? 1 : 120; B = new Float32Array(nE * nA);
  const pts = rho <= 0.01 ? [[0, 0]] : [[0, 0], ...Array.from({ length: 6 }, (_, k) => [rho / 2, k * 60]), ...Array.from({ length: 12 }, (_, k) => [rho, k * 30 + 15])];
  for (let i = 0; i < nE; i++) for (let j = 0; j < nA; j++) { const d = dirOf(i * 0.5, j * 3), t = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const u = nrm([d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]]), v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    let s = 0; for (const [a, ph] of pts) { const ca = Math.cos(a * D2R), sa = Math.sin(a * D2R), cp = Math.cos(ph * D2R), sp = Math.sin(ph * D2R);
      const q = [d[0] * ca + (u[0] * cp + v[0] * sp) * sa, d[1] * ca + (u[1] * cp + v[1] * sp) * sa, d[2] * ca + (u[2] * cp + v[2] * sp) * sa];
      if (q[2] <= 0) continue; s += lt.f(Math.asin(Math.min(1, q[2])) * R2D, (Math.atan2(q[1], q[0]) * R2D + 360) % 360); }
    B[i * nA + j] = s / pts.length; }
  T.blur.set(rho, B); return B; };

/* ---------- scenes ---------- */
const blank = (name, o = {}) => ({ name, w: W, h: H0, H: new Float32Array(W * H0), A: new Float32Array(W * H0).fill(o.A ?? 0.12), M: new Uint8Array(W * H0), mats: o.mats || [{ S: 0.9, rho: 6 }], Tr: new Uint8Array(W * H0) });
const gaussLine = (sc, x0, y0, x1, y1, d, s, tag) => { const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy;
  for (let r = 0; r < sc.h; r++) for (let c = 0; c < sc.w; c++) { let t = ((c - x0) * dx + (r - y0) * dy) / L2; t = Math.max(0, Math.min(1, t)); const ex = x0 + t * dx - c, ey = y0 + t * dy - r, q = ex * ex + ey * ey;
    if (q < 49 * s * s) { sc.H[r * sc.w + c] -= d * Math.exp(-q / (2 * s * s)); if (tag) tag[r * sc.w + c] = Math.max(tag[r * sc.w + c], q < 9 * s * s ? 1 : 0); } } };
const dimple = (sc, cx, cy, d, s, tag) => { const R = Math.ceil(4 * s); for (let r = Math.max(0, Math.floor(cy - R)); r <= Math.min(sc.h - 1, cy + R); r++) for (let c = Math.max(0, Math.floor(cx - R)); c <= Math.min(sc.w - 1, cx + R); c++) {
  const q = (c - cx) ** 2 + (r - cy) ** 2; sc.H[r * sc.w + c] -= d * Math.exp(-q / (2 * s * s)); if (tag && q < 6.25 * s * s) tag[r * sc.w + c] = 1; } };
/* slope of the height map at every pixel, in degrees (for the feature masks) */
const tilt = sc => { const t = new Float32Array(sc.w * sc.h), { w, h } = sc; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
  const gx = (sc.H[r * w + Math.min(w - 1, c + 1)] - sc.H[r * w + Math.max(0, c - 1)]) / 2, gy = (sc.H[Math.min(h - 1, r + 1) * w + c] - sc.H[Math.max(0, r - 1) * w + c]) / 2;
  t[r * w + c] = Math.atan(Math.hypot(gx, gy)) * R2D; } return t; };
/* grow a mask by k pixels (square) */
const grow = (m, w, h, k) => { const o = new Uint8Array(w * h); for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { if (!m[r * w + c]) continue;
  for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const rr = r + j, cc = c + i; if (rr >= 0 && cc >= 0 && rr < h && cc < w) o[rr * w + cc] = 1; } } return o; };

/* 1) a polished plate with a scratch and a Data Matrix-like pattern of dot-peen dents (not a real code). feat: the sloping pixels of the
      scratch and dents (tilt > 6°); flat: plate more than 6 pixels from any of them */
L.plate = () => { const sc = blank('plate', { A: 0.12, mats: [{ S: 0.9, rho: 6 }] }), area = new Uint8Array(W * H0), rnd = IP.rng(31);
  for (let i = 0; i < W * H0; i++) { const r = (i / W) | 0, c = i % W; sc.H[i] = 0.12 * Math.sin(c / 23) * Math.sin(r / 31); }
  gaussLine(sc, 18, 158, 128, 22, 3.0, 2.2, area);
  const N = 12, cs = 6, X0 = 150, Y0 = 46, on = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { let v; if (c === 0 || r === N - 1) v = 1; else if (r === 0) v = c % 2 === 0 ? 1 : 0; else if (c === N - 1) v = r % 2 === 1 ? 0 : 1; else v = rnd() < 0.5 ? 1 : 0; if (v) on.push([r, c]); }
  on.forEach(([r, c]) => dimple(sc, X0 + c * cs + cs / 2, Y0 + r * cs + cs / 2, 1.8, 1.5, area));
  const tl = tilt(sc), feat = new Uint8Array(W * H0); for (let i = 0; i < W * H0; i++) feat[i] = area[i] && tl[i] > 6 ? 1 : 0;
  const near = grow(area, W, H0, 6), flat = new Uint8Array(W * H0); for (let r = 4; r < H0 - 4; r++) for (let c = 4; c < W - 4; c++) flat[r * W + c] = near[r * W + c] ? 0 : 1;
  sc.feat = feat; sc.flat = flat; sc.cells = on.length; sc.dm = { X0, Y0, N, cs }; return sc; };

/* 2) a rubber gasket (4 bolt holes and a central opening, printed "KMUTNB" and "NBR-70") on a woven conveyor belt */
L.gasket = () => { const sc = blank('gasket', { A: 0.3, mats: [{ S: 0.03, rho: 35 }, { S: 0.06, rho: 25 }] }), rnd = IP.rng(77), cx = 120, cy = 90, hw = 85, hh = 60, rr = 18;
  const noise = new Float32Array(W * H0); for (let i = 0; i < W * H0; i++) noise[i] = rnd() - 0.5;
  const holes = [[cx, cy, 26], [cx - 62, cy - 38, 7], [cx + 62, cy - 38, 7], [cx - 62, cy + 38, 7], [cx + 62, cy + 38, 7]], body = new Uint8Array(W * H0);
  for (let r = 0; r < H0; r++) for (let c = 0; c < W; c++) { const i = r * W + c, qx = Math.max(Math.abs(c - cx) - (hw - rr), 0), qy = Math.max(Math.abs(r - cy) - (hh - rr), 0), inRect = Math.hypot(qx, qy) <= rr;
    const inHole = holes.some(([x, y, R]) => Math.hypot(c - x, r - y) <= R), g = inRect && !inHole;
    sc.A[i] = 0.3 + 0.1 * Math.sin(c * 0.95) * Math.sin(r * 0.95) + 0.06 * ((((c >> 2) + (r >> 2)) & 1) ? 1 : -1) + 0.08 * noise[i];   // the belt's weave
    if (g) { body[i] = 1; sc.A[i] = 0.2 + 0.02 * noise[i]; sc.M[i] = 1; sc.H[i] = 3; } sc.Tr[i] = g ? 0 : 1; }
  const ink = new Uint8Array(W * H0); IP.text(ink, W, H0, 'KMUTNB', 85, 38, 2); IP.text(ink, W, H0, 'NBR-70', 85, 128, 2);
  for (let i = 0; i < W * H0; i++) if (ink[i] && body[i]) sc.A[i] = 0.9;
  sc.body = body; sc.holes = holes; return sc; };

/* 3) laser marking "LOT 2569" on a flat polished plate (annealed marking: a dark, still fairly glossy oxide) */
L.marking = () => { const sc = blank('marking', { A: 0.12, mats: [{ S: 0.9, rho: 4 }, { S: 0.35, rho: 10 }] }), ink = new Uint8Array(W * H0), w = 8 * 18 - 3;
  IP.text(ink, W, H0, 'LOT 2569', Math.round((W - w) / 2), 70, 3);
  for (let i = 0; i < W * H0; i++) { const r = (i / W) | 0, c = i % W; sc.H[i] = 0.25 * Math.sin(c / 19 + 0.7) * Math.sin(r / 27); if (ink[i]) sc.M[i] = 1; }   // same matte colour: only the gloss differs
  sc.text = ink; sc.region = new Uint8Array(W * H0); for (let r = 50; r < 112; r++) for (let c = 30; c < 210; c++) sc.region[r * W + c] = 1; return sc; };

/* 4) the bottom of a shiny can (a convex cap, edge tilt 36°) with printed "EXP 12/27" and "LOT 2569" */
L.can = () => { const sc = blank('can', { A: 0.05, mats: [{ S: 0.02, rho: 40 }, { S: 0.9, rho: 3 }, { S: 0.12, rho: 20 }] }), cx = 120, cy = 90, R = 84, Rc = R / Math.sin(36 * D2R), ink = new Uint8Array(W * H0);
  IP.text(ink, W, H0, 'EXP 12/27', 120 - 53, 66, 2); IP.text(ink, W, H0, 'LOT 2569', 120 - 47, 96, 2); const reg = new Uint8Array(W * H0);
  for (let r = 0; r < H0; r++) for (let c = 0; c < W; c++) { const i = r * W + c, d = Math.hypot(c - cx, r - cy);
    if (d <= R) { sc.H[i] = Math.sqrt(Rc * Rc - d * d) - Math.sqrt(Rc * Rc - R * R); sc.M[i] = 1; sc.A[i] = 0.1; if (d <= R - 6) reg[i] = 1; if (ink[i]) { sc.M[i] = 2; sc.A[i] = 0.04; } } }
  sc.text = ink; sc.region = reg; sc.R = R; sc.Rc = Rc; return sc; };

/* 5) matte cardboard (fibres, printed "BOX 25") with a dent: a smooth depression 5 px deep, σ = 16 px */
L.cardboard = () => { const sc = blank('cardboard', { A: 0.62, mats: [{ S: 0.02, rho: 40 }] }), rnd = IP.rng(53), ink = new Uint8Array(W * H0), raw = new Float32Array(W * H0);
  for (let i = 0; i < W * H0; i++) raw[i] = rnd() - 0.5; const fib = IP.sep(raw, W, H0, IP.gaussKernel(7, 1.6), 'reflect101');
  IP.text(ink, W, H0, 'BOX 25', 20, 22, 3); const dx0 = 160, dy0 = 112, ds = 16, dd = 5;
  for (let r = 0; r < H0; r++) for (let c = 0; c < W; c++) { const i = r * W + c, q = (c - dx0) ** 2 + (r - dy0) ** 2; sc.A[i] = 0.62 + 0.5 * fib[i]; if (ink[i]) sc.A[i] = 0.1; sc.H[i] = -dd * Math.exp(-q / (2 * ds * ds)); }
  const reg = new Uint8Array(W * H0); for (let r = 14; r < 46; r++) for (let c = 14; c < 136; c++) reg[r * W + c] = 1;
  const dl = new Uint8Array(W * H0), dr = new Uint8Array(W * H0); for (let r = 0; r < H0; r++) for (let c = 0; c < W; c++) { const q = Math.hypot(c - dx0, r - dy0); if (q > 6 && q < 2 * ds && Math.abs(r - dy0) < ds) { if (c < dx0) dl[r * W + c] = 1; else dr[r * W + c] = 1; } }
  sc.text = ink; sc.region = reg; sc.dentL = dl; sc.dentR = dr; sc.dent = { x: dx0, y: dy0, s: ds, d: dd }; return sc; };
L.SCENES = { plate: L.plate, gasket: L.gasket, marking: L.marking, can: L.can, cardboard: L.cardboard };
const cache = {}; L.scene = name => cache[name] || (cache[name] = L.SCENES[name]());

/* ---------- render ---------- */
L.render = (sc, lt, o = {}) => { const { w, h } = sc, n = w * h, out = IP.img(w, h), rnd = IP.rng(o.seed ?? 9);
  if (lt.back) { for (let i = 0; i < n; i++) out.d[i] = Math.round((sc.Tr[i] ? 232 : 230 * 0.008 * sc.A[i]) + L.NOISE * IP.gauss(rnd)); /* the part gets only a little stray room light */ return { img: out, gain: 1, exposure: 1 }; }
  const T = lightTables(lt), B = sc.mats.map(m => blurTable(T, m.rho)), nA = lt.sym ? 1 : 120, nAE = T.nA, I = new Float32Array(n);
  const sh = lt.kind === 'bar' ? shadow(sc, lt) : null;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const i = r * w + c;
    const gx = (sc.H[r * w + Math.min(w - 1, c + 1)] - sc.H[r * w + Math.max(0, c - 1)]) / 2, gyr = (sc.H[Math.min(h - 1, r + 1) * w + c] - sc.H[Math.max(0, r - 1) * w + c]) / 2;
    let nx = -gx, ny = gyr, nz = 1; const ln = Math.hypot(nx, ny, nz); nx /= ln; ny /= ln; nz /= ln;   // y of the world points up the picture (row 0 at the top)
    const eN = Math.asin(nz) * R2D, aN = (Math.atan2(ny, nx) * R2D + 360) % 360;
    const E = nAE === 1 ? T.Et[Math.round(eN)] : T.Et[Math.round(eN) * nAE + (Math.round(aN / 6) % nAE)];
    const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1; let Lb = 0;
    if (rz > 0) { const eR = Math.asin(Math.min(1, rz)) * R2D, ei = Math.round(eR * 2), m = sc.M[i];
      Lb = nA === 1 ? B[m][ei] : B[m][ei * nA + (Math.round(((Math.atan2(ry, rx) * R2D + 360) % 360) / 3) % nA)]; }
    const mt = sc.mats[sc.M[i]]; let v = sc.A[i] * E + mt.S * Lb; if (sh && sh[i]) v *= 0.15; I[i] = v; }
  /* auto exposure: the brightest 1 % → 235, the gain capped at 4 × the base */
  const Hs = new Uint32Array(1001); let mx = 0; for (let i = 0; i < n; i++) { const q = Math.min(1000, Math.round(I[i] * 500)); Hs[q]++; }
  let acc = 0, p99 = 0; for (let q = 1000; q >= 0; q--) { acc += Hs[q]; if (acc >= 0.01 * n) { p99 = q / 500; break; } }
  const gain = Math.min(L.GMAX, p99 > 0 ? 235 / p99 : L.GMAX);
  for (let i = 0; i < n; i++) out.d[i] = Math.round(gain * I[i] + L.NOISE * IP.gauss(rnd));
  return { img: out, gain, exposure: gain / L.GAIN, raw: I }; };
/* cast shadows of a bar light: march from each pixel towards the light over the height map */
const shadow = (sc, lt) => { const { w, h } = sc, s = new Uint8Array(w * h), dx = Math.cos(lt.az * D2R), dy = -Math.sin(lt.az * D2R), k = Math.tan(lt.el * D2R); let Hmax = -Infinity; for (const v of sc.H) if (v > Hmax) Hmax = v;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const h0 = sc.H[r * w + c]; for (let t = 1; t <= 160 && h0 + t * k <= Hmax; t++) { const cc = Math.round(c + dx * t), rr = Math.round(r + dy * t); if (cc < 0 || rr < 0 || cc >= w || rr >= h) break;
      if (sc.H[rr * w + cc] > h0 + t * k + 0.05) { s[r * w + c] = 1; break; } } } return s; };

/* ---------- measures ---------- */
const meanOf = (img, m) => { let s = 0, n = 0; for (let i = 0; i < m.length; i++) if (m[i]) { s += img.d[i]; n++; } return n ? s / n : NaN; };
L.mean = meanOf;
/* problem 1: the marks against the flat plate, in gray levels (positive: marks brighter) */
L.contrast = (img, sc) => { const f = meanOf(img, sc.feat), b = meanOf(img, sc.flat); return { feat: f, flat: b, diff: f - b }; };
/* problem 2: Otsu, then the bright parts of the picture that do not touch its border are holes (light coming through, or bright spots) */
L.holes = img => { const T = IP.otsu(IP.hist(img)).T, bw = IP.threshold(img, T), lab = IP.label(bw), out = [];
  for (let k = 1; k < lab.n; k++) { const s = lab.stats[k]; if (s.x > 0 && s.y > 0 && s.x + s.w < img.w && s.y + s.h < img.h && s.area >= 4) out.push({ k, ...s }); }
  return { T, bw, lab, holes: out, n: out.length }; };
/* problem 3: can the text be told from its background? Otsu over the region only, both polarities tried, balanced accuracy
   (½ (share of text found + share of background kept); 50 % = guessing, 100 % = perfect) */
L.textAcc = (img, sc) => { const H = new Uint32Array(256); for (let i = 0; i < img.d.length; i++) if (sc.region[i]) H[img.d[i]]++; const T = IP.otsu(H).T;
  let tp = 0, tn = 0, nt = 0, nb = 0, tpi = 0, tni = 0; for (let i = 0; i < img.d.length; i++) { if (!sc.region[i]) continue; const up = img.d[i] > T;
    if (sc.text[i]) { nt++; if (!up) tp++; else tpi++; } else { nb++; if (up) tn++; else tni++; } }
  const dark = (tp / nt + tn / nb) / 2, light = (tpi / nt + tni / nb) / 2, inkDark = dark >= light, bw = IP.img(img.w, img.h);
  for (let i = 0; i < img.d.length; i++) bw.d[i] = sc.region[i] ? ((img.d[i] > T) === inkDark ? 255 : 0) : 128;
  return { T, acc: Math.max(dark, light), inkDark, bw }; };
/* problem 3 (cardboard): the slope of the dent facing the light against the slope facing away, in gray levels */
L.dentDiff = (img, sc) => meanOf(img, sc.dentR) - meanOf(img, sc.dentL);

/* the light radiance a mirror at tilt α (degrees, facing azimuth az) shows in the camera: for the ray figures */
L.mirrorSees = (lt, alpha, az = 0) => { if (lt.back) return 0; const el = 90 - 2 * alpha; if (el <= 0) return 0; return lt.f(el, (az + 360) % 360); };
/* where a ring light sits for a given elevation, in the 3-D view (distance D from the middle of the object): radius and height */
L.ringPos = (theta, D = 1.5) => { const t = theta * D2R; let R = D * Math.cos(t), z = D * Math.sin(t); if (R < 0.3) { R = 0.3; z = R * Math.tan(Math.min(t, 88 * D2R)); } return { R, z }; };

/* ---------- the numbers of the page (computed once, used by the steps and tested) ---------- */
L.LIGHTS3 = { ring: () => L.light('ring', { theta: 60 }), coax: () => L.light('coax'), dome: () => L.light('dome'), bar: () => L.light('bar') };
L.EX = {};
L.ex = () => { if (L.EX.done) return L.EX; const E = L.EX, P = L.scene('plate');
  E.p1 = {}; [85, 75, 60, 30].forEach(th => { E.p1[th] = L.contrast(L.render(P, L.light('ring', { theta: th })).img, P); });
  const G = L.scene('gasket'); E.p2 = { back: L.holes(L.render(G, L.light('back')).img), ring: L.holes(L.render(G, L.light('ring', { theta: 60 })).img) };
  E.p2.areas = E.p2.back.holes.map(hh => hh.area).sort((a, b) => a - b);
  E.p3 = {}; ['marking', 'can', 'cardboard'].forEach(o => { const sc = L.scene(o); E.p3[o] = {};
    Object.keys(L.LIGHTS3).forEach(k => { const im = L.render(sc, L.LIGHTS3[k]()).img, ta = L.textAcc(im, sc); E.p3[o][k] = { acc: ta.acc, dent: o === 'cardboard' ? L.dentDiff(im, sc) : null }; }); });
  E.done = true; return E; };

/* ---------- the program block by block (▶ section): count the gasket's holes under a chosen light ---------- */
L.PROG = { lights: [['back', 'backlight (แสงจากด้านหลัง)', 'backlight'], ['ring60', 'ไฟวงแหวน 60°', 'ring light 60°'], ['dome', 'dome', 'dome'], ['coax', 'coaxial', 'coaxial']], expected: 5 };
L.lightOf = key => key === 'back' ? L.light('back') : key === 'ring60' ? L.light('ring', { theta: 60 }) : L.light(key);
const SHOT = {}; L.shot = key => SHOT[key] || (SHOT[key] = L.render(L.scene('gasket'), L.lightOf(key)).img);
/* the share of dark (< 64) and bright (≥ 192) pixels: hist[:64].sum() / img.size, hist[192:].sum() / img.size */
L.shares = img => { let d = 0, b = 0; for (const v of img.d) { if (v < 64) d++; if (v >= 192) b++; } return { dark: d / img.d.length, bright: b / img.d.length }; };
/* the gap between the two classes Otsu found: mean of the white side − mean of the black side */
L.gap = (img, bw) => { let a = 0, na = 0, b = 0, nb = 0; for (let i = 0; i < img.d.length; i++) if (bw.d[i]) { a += img.d[i]; na++; } else { b += img.d[i]; nb++; } return (na ? a / na : 0) - (nb ? b / nb : 0); };
/* the picture with the counted holes painted (orange) */
L.holeView = (img, H) => { const o = IP.rgb(img.w, img.h), on = new Uint8Array(img.w * img.h), ks = new Set(H.holes.map(h => h.k)); for (let i = 0; i < on.length; i++) if (ks.has(H.lab.labels[i])) on[i] = 1;
  for (let i = 0; i < img.d.length; i++) { const v = img.d[i]; if (on[i]) { o.d[3 * i] = 250; o.d[3 * i + 1] = 140; o.d[3 * i + 2] = 30; } else o.d[3 * i] = o.d[3 * i + 1] = o.d[3 * i + 2] = v; } return o; };
})(typeof window !== 'undefined' ? window : globalThis);
