/* ip3d.js — a small WebGL renderer for the 3-D pictures of the Image Processing site: an image as a terrain (height = brightness),
   bars for a small matrix, and see-through planes (a threshold level). Meshes carry a colour per vertex, so a terrain can be painted
   by what a threshold does to each pixel. Like IRE_Web's gl3d.js, one shared off-screen WebGL context draws every picture and the
   result is copied onto the page's own 2-D canvas, where labels are then drawn on top (G3.render returns the projection for that).
   No WebGL: G3.ok() is false and the pages show their 2-D views only. */
(function (global) {
'use strict';
const G3 = {};
let cv = null, gl = null, failed = false, U = {}, A = {}; const BUF = new WeakMap();
const VS = 'attribute vec3 aP; attribute vec3 aN; attribute vec4 aC; uniform mat4 uVP; uniform vec3 uO; varying vec3 vN; varying vec4 vC; varying vec3 vW;' +
  'void main(){ vN = aN; vC = aC; vW = aP + uO; gl_Position = uVP * vec4(aP + uO, 1.0); }';
const FS = 'precision mediump float; uniform vec3 uEye; uniform float uA; uniform vec3 uK; varying vec3 vN; varying vec4 vC; varying vec3 vW;' +
  'void main(){ vec3 n = normalize(vN); vec3 e = normalize(uEye - vW); if (dot(n, e) < 0.0) n = -n;' +
  ' float d = 0.55 * max(dot(n, normalize(vec3(-0.35, -0.55, 0.76))), 0.0) + 0.22 * max(dot(n, normalize(vec3(0.6, 0.35, 0.45))), 0.0);' +
  ' gl_FragColor = vec4(min(vC.rgb * uK * (0.5 + d), vec3(1.0)), vC.a * uA); }';
function init() { if (gl) return true; if (failed || typeof document === 'undefined') return false;
  try { cv = document.createElement('canvas'); cv.width = 16; cv.height = 16; gl = cv.getContext('webgl', { antialias: true, alpha: false, depth: true }); if (!gl) throw new Error('no WebGL');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    ['uVP', 'uEye', 'uA', 'uO', 'uK'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); }); ['aP', 'aN', 'aC'].forEach(n => { A[n] = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(A[n]); });
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; failed = true; }); return true; }
  catch (e) { console.warn('ip3d: WebGL is not available', e); gl = null; failed = true; return false; } }
G3.ok = () => init();

/* ---------- small matrix helpers (column-major 4 × 4 as WebGL wants) ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
/* the camera: orbit about tgt (z up). The page owns az, el, dist; the reader's own turning and zoom are kept apart in vaz, vel, vz
   (cleared by G3.home, e.g. when a solution step sets the view) */
G3.eye = c => { const az = (c.az + (c.vaz || 0)) * Math.PI / 180, el = Math.max(-5, Math.min(89, c.el + (c.vel || 0))) * Math.PI / 180, d = c.dist / (c.vz || 1);
  return [c.tgt[0] + d * Math.cos(el) * Math.cos(az), c.tgt[1] + d * Math.cos(el) * Math.sin(az), c.tgt[2] + d * Math.sin(el)]; };
G3.vp = (c, W, H) => { const e = G3.eye(c), f = norm(sub(c.tgt, e)), s = norm(cross(f, [0, 0, 1])), u = cross(s, f);
  const V = new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, e), -dot(u, e), dot(f, e), 1]);
  const fov = (c.fov || 32) * Math.PI / 180, t = 1 / Math.tan(fov / 2), n = 0.05, fa = 50;
  const P = new Float32Array([t * H / W, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]);
  return { M: mul(P, V), e }; };
/* world point → [x, y] in canvas pixels of a W × H picture, and its depth (null behind the camera) */
G3.proj = (M, W, H) => p => { const x = M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], y = M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15];
  if (w <= 1e-6) return null; return [(x / w * 0.5 + 0.5) * W, (0.5 - y / w * 0.5) * H, w]; };

/* ---------- meshes: { pos, nor, col (r, g, b, a per vertex, 0…1), idx, ver }. Bump ver after changing col or pos ---------- */
const upload = m => { let b = BUF.get(m); if (!b) { b = { p: gl.createBuffer(), n: gl.createBuffer(), c: gl.createBuffer(), i: gl.createBuffer(), ver: -1 }; BUF.set(m, b);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); }
  if (b.ver !== m.ver) { gl.bindBuffer(gl.ARRAY_BUFFER, b.p); gl.bufferData(gl.ARRAY_BUFFER, m.pos, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, b.n); gl.bufferData(gl.ARRAY_BUFFER, m.nor, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.c); gl.bufferData(gl.ARRAY_BUFFER, m.col, gl.DYNAMIC_DRAW); b.ver = m.ver; }
  return b; };
/* a gray image as a terrain: x across the columns, y up the picture (row 0 at the back), z = value / 255 · hz.
   size: the long side of the picture in world units. col(v, r, c) → [r, g, b, a] paints each vertex (G3.paint repaints) */
G3.terrain = (im, o = {}) => { const w = im.w, h = im.h, L = o.size || 2, k = L / Math.max(w - 1, h - 1), hz = o.hz || 0.55, n = w * h;
  const pos = new Float32Array(3 * n), nor = new Float32Array(3 * n), col = new Float32Array(4 * n), idx = new Uint16Array(6 * (w - 1) * (h - 1));
  const X = c => (c - (w - 1) / 2) * k, Y = r => ((h - 1) / 2 - r) * k, Z = v => v / 255 * hz;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const i = r * w + c; pos[3 * i] = X(c); pos[3 * i + 1] = Y(r); pos[3 * i + 2] = Z(im.d[i]);
    const zl = Z(im.d[r * w + Math.max(0, c - 1)]), zr = Z(im.d[r * w + Math.min(w - 1, c + 1)]), zu = Z(im.d[Math.max(0, r - 1) * w + c]), zd = Z(im.d[Math.min(h - 1, r + 1) * w + c]);
    const nn = norm([-(zr - zl) / (2 * k), -(zu - zd) / (2 * k), 1]); /* −∂z/∂x, −∂z/∂y, 1 (y grows towards row 0) */ nor[3 * i] = nn[0]; nor[3 * i + 1] = nn[1]; nor[3 * i + 2] = nn[2]; }
  let q = 0; for (let r = 0; r < h - 1; r++) for (let c = 0; c < w - 1; c++) { const a = r * w + c; idx[q++] = a; idx[q++] = a + w; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = a + w; idx[q++] = a + w + 1; }
  const m = { pos, nor, col, idx, ver: 0, im, hz, span: [X(0), X(w - 1), Y(h - 1), Y(0)], Z }; if (o.col) G3.paint(m, o.col); return m; };
G3.paint = (m, fn) => { const d = m.im.d, w = m.im.w; for (let i = 0, n = d.length; i < n; i++) { const c = fn(d[i], (i / w) | 0, i % w); m.col[4 * i] = c[0]; m.col[4 * i + 1] = c[1]; m.col[4 * i + 2] = c[2]; m.col[4 * i + 3] = c[3] ?? 1; } m.ver++; };
/* boxes: list of { x, y, z0, z1, sx, sy, col } (centre x, y; from z0 to z1) */
G3.boxes = list => { const nb = list.length, pos = new Float32Array(nb * 72), nor = new Float32Array(nb * 72), col = new Float32Array(nb * 96), idx = new Uint16Array(nb * 36);
  const F = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];
  list.forEach((b, j) => { const cx = b.x, cy = b.y, cz = (b.z0 + b.z1) / 2, hx = b.sx / 2, hy = b.sy / 2, hzz = Math.max(1e-4, (b.z1 - b.z0) / 2);
    F.forEach(([nn, u, v], f) => { const base = j * 24 + f * 4; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([s, t], q) => { const p = [nn[0] + s * u[0] + t * v[0], nn[1] + s * u[1] + t * v[1], nn[2] + s * u[2] + t * v[2]], vi = base + q;
        pos.set([cx + p[0] * hx, cy + p[1] * hy, cz + p[2] * hzz], 3 * vi); nor.set(nn, 3 * vi); col.set([b.col[0], b.col[1], b.col[2], b.col[3] ?? 1], 4 * vi); });
      idx.set([base, base + 1, base + 2, base, base + 2, base + 3], j * 36 + f * 6); }); });
  return { pos, nor, col, idx, ver: 0 }; };
/* a flat rectangle at height z over [x0, x1] × [y0, y1] */
G3.plane = (x0, x1, y0, y1, z, col) => { const pos = new Float32Array([x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z]), nor = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const c = new Float32Array(16); for (let i = 0; i < 4; i++) c.set([col[0], col[1], col[2], col[3] ?? 1], 4 * i); return { pos, nor, col: c, idx: new Uint16Array([0, 1, 2, 0, 2, 3]), ver: 0 }; };

/* ---------- more shapes for scenes (cameras, lenses, lights, conveyors). All return ordinary meshes; G3.merge joins several into one
   (one draw call; keep the total under 65 536 vertices). col is [r, g, b] or [r, g, b, a] in 0…1 ---------- */
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const frame = d => { const z = norm(d), t = Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], u = norm(cross(z, t)), v = cross(z, u); return [u, v, z]; };
/* a surface P(u, v) with u, v in 0…1 on an (nu + 1) × (nv + 1) grid; normals from the grid (both sides lit, so the winding does not matter) */
G3.surf = (P, nu, nv, col) => { const n = (nu + 1) * (nv + 1), pos = new Float32Array(3 * n), nor = new Float32Array(3 * n), cl = new Float32Array(4 * n), idx = new Uint16Array(6 * nu * nv);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i, u = i / nu, v = j / nv, p = P(u, v), e = 1e-3;
    const du = sub(P(Math.min(1, u + e), v), P(Math.max(0, u - e), v)), dv = sub(P(u, Math.min(1, v + e)), P(u, Math.max(0, v - e))); let nn = cross(du, dv);
    if (Math.hypot(nn[0], nn[1], nn[2]) < 1e-12) nn = sub(p, P(0.5, 0.5)); nn = norm(nn); pos.set(p, 3 * k); nor.set(nn, 3 * k);
    const c = typeof col === 'function' ? col(u, v) : col; cl.set([c[0], c[1], c[2], c[3] ?? 1], 4 * k); }
  let q = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx[q++] = a; idx[q++] = a + 1; idx[q++] = a + nu + 1; idx[q++] = a + 1; idx[q++] = a + nu + 2; idx[q++] = a + nu + 1; }
  return { pos, nor, col: cl, idx, ver: 0 }; };
G3.merge = list => { list = list.filter(Boolean); let nv = 0, ni = 0; list.forEach(m => { nv += m.pos.length / 3; ni += m.idx.length; });
  const pos = new Float32Array(3 * nv), nor = new Float32Array(3 * nv), col = new Float32Array(4 * nv), idx = new Uint16Array(ni); let ov = 0, oi = 0;
  list.forEach(m => { pos.set(m.pos, 3 * ov); nor.set(m.nor, 3 * ov); col.set(m.col, 4 * ov); for (let k = 0; k < m.idx.length; k++) idx[oi + k] = m.idx[k] + ov; ov += m.pos.length / 3; oi += m.idx.length; });
  return { pos, nor, col, idx, ver: 0 }; };
/* a disc (or ring, r0 > 0) of radius r at centre c facing along d */
G3.disc = (c, d, r, col, r0 = 0, n = 32) => { const [u, v] = frame(d); return G3.surf((s, t) => { const a = 2 * Math.PI * s, rr = r0 + (r - r0) * t; return add3(c, add3(mul3(u, rr * Math.cos(a)), mul3(v, rr * Math.sin(a)))); }, n, 1, col); };
/* a cylinder from a to b of radius r (r1: the radius at b, for a truncated cone), with end caps unless caps = false */
G3.cyl = (a, b, r, col, o = {}) => { const d = sub(b, a), [u, v] = frame(d), r1 = o.r1 ?? r, n = o.n || 28;
  const side = G3.surf((s, t) => { const ang = 2 * Math.PI * s, rr = r + (r1 - r) * t; return add3(add3(a, mul3(d, t)), add3(mul3(u, rr * Math.cos(ang)), mul3(v, rr * Math.sin(ang)))); }, n, 1, col);
  return o.caps === false ? side : G3.merge([side, r > 0 ? G3.disc(a, d, r, col, 0, n) : null, r1 > 0 ? G3.disc(b, d, r1, col, 0, n) : null]); };
G3.cone = (base, apex, r, col, n = 28) => G3.cyl(base, apex, r, col, { r1: 0, n });
/* a sphere (or its upper half: o.upper, a dome over the z = c[2] plane; o.lat0 opens a hole at the top, in degrees from the pole) */
G3.sphere = (c, r, col, o = {}) => { const top = (o.lat0 || 0) * Math.PI / 180, bot = o.upper ? Math.PI / 2 : Math.PI;
  return G3.surf((s, t) => { const a = 2 * Math.PI * s, th = top + (bot - top) * t; return [c[0] + r * Math.sin(th) * Math.cos(a), c[1] + r * Math.sin(th) * Math.sin(a), c[2] + r * Math.cos(th)]; }, o.n || 36, o.m || 18, col); };
/* a torus (a ring light): centre c, axis d, ring radius R, tube radius r */
G3.torus = (c, d, R, r, col, n = 40, m = 12) => { const [u, v, w] = frame(d);
  return G3.surf((s, t) => { const a = 2 * Math.PI * s, b = 2 * Math.PI * t, rad = add3(mul3(u, Math.cos(a)), mul3(v, Math.sin(a))); return add3(c, add3(mul3(rad, R + r * Math.cos(b)), mul3(w, r * Math.sin(b)))); }, n, m, col); };
/* a box from its centre and its three sizes (axis aligned) */
G3.box = (c, s, col) => G3.boxes([{ x: c[0], y: c[1], z0: c[2] - s[2] / 2, z1: c[2] + s[2] / 2, sx: s[0], sy: s[1], col }]);
/* a flat quad through four corners */
G3.quad = (p0, p1, p2, p3, col) => G3.surf((s, t) => add3(add3(mul3(p0, (1 - s) * (1 - t)), mul3(p1, s * (1 - t))), add3(mul3(p3, (1 - s) * t), mul3(p2, s * t))), 1, 1, col);

/* free a mesh's GL buffers (a mesh rebuilt often must free the old one), and move a flat plane to height z */
G3.free = m => { const b = m && BUF.get(m); if (b && gl) { gl.deleteBuffer(b.p); gl.deleteBuffer(b.n); gl.deleteBuffer(b.c); gl.deleteBuffer(b.i); } if (m) BUF.delete(m); };
G3.setZ = (m, z) => { if (m.pos[2] === z) return; for (let i = 2; i < m.pos.length; i += 3) m.pos[i] = z; m.ver++; };

const Z3 = [0, 0, 0], ONE3 = [1, 1, 1];
/* draw items [{ m, a, t, k }] (a < 1: see-through, drawn after the solid ones; t: a shift [x, y, z] so one mesh can be drawn at many places; k: a colour gain, e.g. [1.6, 1.6, 1.2] to light it up) onto ctx (a 2-D context of a W × H canvas, in device pixels).
   Returns the projection of world points to that canvas, for labels */
G3.render = (ctx, W, H, items, cam, bg) => { const { M, e } = G3.vp(cam, W, H), pj = G3.proj(M, W, H); if (!init()) return pj;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  gl.viewport(0, 0, W, H); gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(U.uVP, false, M); gl.uniform3fv(U.uEye, e);
  const draw = it => { const b = upload(it.m); gl.uniform1f(U.uA, it.a ?? 1); gl.uniform3fv(U.uO, it.t || Z3); gl.uniform3fv(U.uK, it.k || ONE3);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.p); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b.n); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.c); gl.vertexAttribPointer(A.aC, 4, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.i); gl.drawElements(gl.TRIANGLES, it.m.idx.length, gl.UNSIGNED_SHORT, 0); };
  gl.disable(gl.BLEND); gl.depthMask(true); items.filter(it => (it.a ?? 1) >= 1).forEach(draw);
  gl.enable(gl.BLEND); gl.depthMask(false); items.filter(it => (it.a ?? 1) < 1).forEach(draw); gl.depthMask(true);
  ctx.drawImage(cv, 0, 0, W, H); return pj; };

/* turning and zooming by the reader: drag turns the view; + − ⟲ buttons at the right edge; pinch or Ctrl/⌘ + wheel zooms.
   The canvas must sit in a box with position: relative (the buttons are placed in it). changed() is called after every change */
G3.home = cam => { cam.vaz = 0; cam.vel = 0; cam.vz = 1; };
G3.orbit = (canvas, cam, changed) => { const C = () => typeof cam === 'function' ? cam() : cam; let last = null, pinch = 0;
  const zoom = k => { const c = C(); c.vz = Math.max(0.5, Math.min(4, (c.vz || 1) * k)); changed(); };
  const pt = e => { const t = e.touches ? e.touches[0] : e; return [t.clientX, t.clientY]; };
  const down = e => { if (e.touches && e.touches.length > 1) return; last = pt(e); }, up = () => { last = null; };
  const move = e => { if (!last || (e.touches && e.touches.length > 1)) return; const p = pt(e), c = C(); e.preventDefault();
    c.vaz = (c.vaz || 0) - (p[0] - last[0]) * 0.45; c.vel = Math.max(-60, Math.min(60, (c.vel || 0) + (p[1] - last[1]) * 0.3)); last = p; changed(); };
  canvas.addEventListener('mousedown', down); window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
  canvas.addEventListener('touchstart', e => { if (e.touches.length === 2) { pinch = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); last = null; } else down(e); }, { passive: true });
  canvas.addEventListener('touchmove', e => { if (e.touches.length === 2 && pinch) { e.preventDefault(); const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (d > 0) zoom(d / pinch); pinch = d; } else move(e); }, { passive: false });
  canvas.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = 0; if (!e.touches.length) up(); }, { passive: true });
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.012)); }, { passive: false });
  const box = document.createElement('div'); box.className = 'orbit-btns';
  [['+', () => zoom(1.25), 'zoom in'], ['−', () => zoom(0.8), 'zoom out'], ['⟲', () => { G3.home(C()); changed(); }, 'reset view']].forEach(([s, f, a]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.setAttribute('aria-label', a); b.addEventListener('click', f); box.appendChild(b); });
  canvas.parentElement.appendChild(box); };

global.G3 = G3;
})(typeof window !== 'undefined' ? window : globalThis);
