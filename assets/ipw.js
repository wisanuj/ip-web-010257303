/* ipw.js — the 2-D views shared by the pages of the Image Processing site (Dec 2026):
   IPW.stage   a canvas that keeps its proportions, is sharp on high-density screens and is redrawn only when something changed
   IPW.wipe    two pictures of the same size, original | result, with a divider to drag and a magnifier that shows the pixel values
   IPW.hist    a histogram on a 0…255 axis with a threshold line to drag, shaded bands and marks
   IPW.transfer the transfer function s = T(r) of a point operation, over a faint histogram of the input
   IPW.code    a block of Python + OpenCV that follows the controls, with a copy button
   IPW.gl      draws a G3 (ip3d.js) scene on a stage and returns the projection in CSS pixels, for labels
   Colours come from the reading theme (CSS variables), and every stage is redrawn when the theme changes. */
(function (global) {
'use strict';
const IPW = {};
const FONT = '"IBM Plex Sans Thai", system-ui, sans-serif', MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
IPW.css = () => { const s = getComputedStyle(document.documentElement), g = k => s.getPropertyValue(k).trim();
  const o = {}; ['bg', 'panel', 'panel2', 'ink', 'muted', 'line', 'accent', 'accent2', 'good', 'warn', 'bad', 'purple'].forEach(k => { o[k] = g('--' + k); }); return o; };
IPW.rgb = hex => { let h = (hex || '#000').replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h, 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
IPW.dark = () => document.documentElement.dataset.theme === 'dark';
IPW.font = (px, w) => `${w || 400} ${px}px ${FONT}`; IPW.mono = px => `500 ${px}px ${MONO}`;

/* ---------- stages ---------- */
const ALL = [];
IPW.stage = (cv, o) => { const st = { cv, o, dirty: true, cw: 0, ch: 0 }; ALL.push(st);
  const size = () => { const cw = Math.round(cv.parentElement.clientWidth || cv.clientWidth); if (!cw) return false;
    const a = typeof o.aspect === 'function' ? o.aspect(cw) : o.aspect, ch = Math.round(Math.max(o.minH || 0, Math.min(o.maxH || 1e9, cw * a)));
    if (cw === st.cw && ch === st.ch) return false; st.cw = cw; st.ch = ch; const dpr = Math.min(2.5, global.devicePixelRatio || 1);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); st.dpr = dpr; return true; };
  const paint = () => { if (size()) st.dirty = true; if (!st.dirty || !st.cw) return; st.dirty = false;
    const c = cv.getContext('2d'); c.setTransform(st.dpr, 0, 0, st.dpr, 0, 0); c.clearRect(0, 0, st.cw, st.ch); try { o.draw(c, st.cw, st.ch, st); } catch (e) { console.error(e); } };
  if (global.LS && LS.anim) LS.anim(cv, paint); else { const f = () => { paint(); requestAnimationFrame(f); }; requestAnimationFrame(f); }
  st.redraw = () => { st.dirty = true; }; return st; };
IPW.redrawAll = () => ALL.forEach(s => { s.dirty = true; });
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') new MutationObserver(() => IPW.redrawAll()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
/* a G3 scene on a stage: render in device pixels, then hand back a projection to CSS pixels */
IPW.gl = (c, st, items, cam) => { const C = IPW.css(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  const pj = G3.render(c, st.cv.width, st.cv.height, items, cam, IPW.rgb(C.panel)); c.restore();
  return p => { const q = pj(p); return q ? [q[0] / st.dpr, q[1] / st.dpr, q[2]] : null; }; };

/* a 3-D line segment drawn on the 2-D overlay of a G3 picture (pj from IPW.gl); dash optional */
IPW.seg = (c, pj, a, b, col, w = 1.4, dash) => { const p = pj(a), q = pj(b); if (!p || !q) return; c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); c.setLineDash([]); };
/* a label at a 3-D point (chip), clamped inside the picture */
IPW.tag = (c, pj, p, text, o = {}) => { const q = pj(p); if (!q) return; c.font = IPW.font(o.px || 12, 600); const w = c.measureText(text).width + 12, W = c.canvas.width / (c.getTransform().a || 1);
  IPW.chip(c, Math.max(2, Math.min(W - w - 2, q[0] + (o.dx ?? 6))), q[1] + (o.dy ?? -10), text, o); };

/* ---------- gray image → canvas (cached per image object) and fitting a picture in a box ---------- */
const IMC = new WeakMap();
IPW.canvasOf = im => { let e = IMC.get(im); if (e) return e; e = document.createElement('canvas'); e.width = im.w; e.height = im.h;
  const c = e.getContext('2d'), id = c.createImageData(im.w, im.h), n = im.w * im.h;
  if (im.c === 3) for (let i = 0; i < n; i++) { id.data[4 * i] = im.d[3 * i]; id.data[4 * i + 1] = im.d[3 * i + 1]; id.data[4 * i + 2] = im.d[3 * i + 2]; id.data[4 * i + 3] = 255; }
  else for (let i = 0; i < n; i++) { const v = im.d[i]; id.data[4 * i] = v; id.data[4 * i + 1] = v; id.data[4 * i + 2] = v; id.data[4 * i + 3] = 255; }
  c.putImageData(id, 0, 0); IMC.set(im, e); return e; };
IPW.fit = (iw, ih, x, y, W, H) => { const k = Math.min(W / iw, H / ih), w = iw * k, h = ih * k; return { x: x + (W - w) / 2, y: y + (H - h) / 2, w, h, k }; };
IPW.chip = (c, x, y, text, o = {}) => { const C = IPW.css(); c.font = IPW.font(o.px || 12.5, 600); const w = c.measureText(text).width + 12, h = (o.px || 12.5) + 8, xx = o.right ? x - w : x;
  c.fillStyle = o.bg || C.panel; c.globalAlpha = 0.9; c.beginPath(); c.roundRect(xx, y, w, h, 6); c.fill(); c.globalAlpha = 1; c.strokeStyle = o.edge || C.line; c.lineWidth = 1; c.stroke();
  c.fillStyle = o.col || C.ink; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(text, xx + 6, y + h / 2 + 0.5); return w; };

/* ---------- original | result with a divider, and a magnifier ----------
   o.get() → { a, b, la, lb, mark(v_a, v_b) → colour or '' (outline of a magnifier cell) }; o.hover(p) with p = { r, c } or null */
IPW.wipe = (cv, o) => { const S = { x: 0.5, hov: null, drag: false, box: null };
  const st = IPW.stage(cv, { aspect: o.aspect || 0.62, maxH: o.maxH || 420, minH: 160, draw: (c, W, H) => { const C = IPW.css(), g = o.get(); if (!g || !g.a) return;
    c.fillStyle = C.panel2; c.fillRect(0, 0, W, H); const B = S.box = IPW.fit(g.a.w, g.a.h, 6, 6, W - 12, H - 12), sx = B.x + B.w * S.x;
    c.imageSmoothingEnabled = B.k < 1.5; const A = IPW.canvasOf(g.a), Bc = IPW.canvasOf(g.b || g.a);
    c.save(); c.beginPath(); c.rect(B.x, B.y, sx - B.x, B.h); c.clip(); c.drawImage(A, B.x, B.y, B.w, B.h); c.restore();
    c.save(); c.beginPath(); c.rect(sx, B.y, B.x + B.w - sx, B.h); c.clip(); c.drawImage(Bc, B.x, B.y, B.w, B.h); c.restore();
    c.strokeStyle = C.accent2; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, B.y); c.lineTo(sx, B.y + B.h); c.stroke();
    c.fillStyle = C.accent2; c.beginPath(); c.arc(sx, B.y + B.h / 2, 11, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = IPW.font(11, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('◀▶', sx, B.y + B.h / 2 + 0.5);
    if (o.overlay) o.overlay(c, B, W, H);
    if (S.x > 0.12) IPW.chip(c, B.x + 4, B.y + 4, g.la || ''); if (S.x < 0.88) IPW.chip(c, B.x + B.w - 4, B.y + 4, g.lb || '', { right: true });
    const h = S.hov; if (!h) return; const px = B.x + (h.c + 0.5) * B.k, py = B.y + (h.r + 0.5) * B.k, cs = Math.max(4, B.k);
    c.strokeStyle = C.accent; c.lineWidth = 2; c.strokeRect(px - cs / 2 - 2, py - cs / 2 - 2, cs + 4, cs + 4);
    /* the magnifier: 5 × 5 values of the original around the pixel; cells the result marks get an outline */
    const n = 5, q = Math.min(26, Math.floor((Math.min(W, H) - 24) / (n + 0.8))), L = n * q, lx = h.c * B.k + B.x < W / 2 ? W - L - 10 : 10, ly = 10 + 18;
    c.fillStyle = C.panel; c.globalAlpha = 0.94; c.beginPath(); c.roundRect(lx - 5, ly - 22, L + 10, L + 27, 8); c.fill(); c.globalAlpha = 1; c.strokeStyle = C.line; c.lineWidth = 1; c.stroke();
    c.fillStyle = C.muted; c.font = IPW.font(11.5, 600); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(o.loupeTitle ? o.loupeTitle() : 'f', lx, ly - 11);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const r = h.r + i - 2, cc = h.c + j - 2, x = lx + j * q, y = ly + i * q;
      if (r < 0 || cc < 0 || r >= g.a.h || cc >= g.a.w) { c.fillStyle = C.panel2; c.fillRect(x, y, q - 1, q - 1); continue; }
      const ii = r * g.a.w + cc, gb = g.b || g.a, col = g.a.c === 3, v = col ? IP.Y(g.a.d[3 * ii], g.a.d[3 * ii + 1], g.a.d[3 * ii + 2]) : g.a.d[ii], vb = gb.c === 3 ? IP.Y(gb.d[3 * ii], gb.d[3 * ii + 1], gb.d[3 * ii + 2]) : gb.d[ii];
      c.fillStyle = col ? `rgb(${g.a.d[3 * ii]},${g.a.d[3 * ii + 1]},${g.a.d[3 * ii + 2]})` : `rgb(${v},${v},${v})`; c.fillRect(x, y, q - 1, q - 1); /* a colour picture: the cell in its colour, the number its gray (Y) */
      c.fillStyle = v < 128 ? '#fff' : '#111'; c.font = IPW.mono(q > 22 ? 10.5 : 9); c.textAlign = 'center'; c.fillText(String(v), x + (q - 1) / 2, y + (q - 1) / 2 + 0.5);
      const mk = g.mark ? g.mark(v, vb) : ''; if (mk) { c.strokeStyle = mk; c.lineWidth = 2; c.strokeRect(x + 1.5, y + 1.5, q - 4, q - 4); } }
    c.strokeStyle = C.accent; c.lineWidth = 2.5; c.strokeRect(lx + 2 * q - 1.5, ly + 2 * q - 1.5, q + 2, q + 2); } });
  const P = e => { const r = cv.getBoundingClientRect(), t = e.touches ? e.touches[0] : e; return { x: t.clientX - r.left, y: t.clientY - r.top }; };
  const pix = p => { const B = S.box, g = o.get(); if (!B || !g || !g.a) return null; const c = Math.floor((p.x - B.x) / B.k), r = Math.floor((p.y - B.y) / B.k);
    return r >= 0 && c >= 0 && r < g.a.h && c < g.a.w ? { r, c } : null; };
  const nearBar = p => S.box && Math.abs(p.x - (S.box.x + S.box.w * S.x)) < 16;
  const setHov = h => { S.hov = h; if (o.hover) o.hover(h); st.redraw(); };
  const moveBar = p => { S.x = Math.max(0, Math.min(1, (p.x - S.box.x) / S.box.w)); st.redraw(); };
  cv.addEventListener('mousedown', e => { const p = P(e); if (nearBar(p)) { S.drag = true; e.preventDefault(); } else if (o.pick) { const q = pix(p); if (q) o.pick(q); } });
  window.addEventListener('mousemove', e => { if (S.drag) { moveBar(P(e)); return; } if (e.target === cv) setHov(pix(P(e))); });
  window.addEventListener('mouseup', () => { S.drag = false; });
  cv.addEventListener('mouseleave', () => { if (!S.drag && S.hov) setHov(null); });
  cv.addEventListener('mousemove', e => { cv.style.cursor = nearBar(P(e)) ? 'ew-resize' : 'crosshair'; });
  cv.addEventListener('touchstart', e => { const p = P(e); if (nearBar(p)) S.drag = true; else { const q = pix(p); setHov(q); if (q && o.pick) o.pick(q); } }, { passive: true });
  cv.addEventListener('touchmove', e => { const p = P(e); if (S.drag) { e.preventDefault(); moveBar(p); } }, { passive: false });
  cv.addEventListener('touchend', () => { S.drag = false; }, { passive: true });
  st.S = S; return st; };

/* ---------- histogram ----------
   o.get() → { H, T (or null), hi: colour of the bars above T, lo: colour of the bars at or below T, labs: [left text, right text],
               bands: [{ a, b, text, col }], marks: [{ v, text, col }] }; o.setT(v) makes the T line draggable */
IPW.hist = (cv, o) => {
  const M = { l: 12, r: 12, t: 26, b: 34 };
  const st = IPW.stage(cv, { aspect: o.aspect || 0.42, maxH: o.maxH || 240, minH: 150, draw: (c, W, H) => { const C = IPW.css(), g = o.get(); if (!g || !g.H) return;
    const x0 = M.l, x1 = W - M.r, y0 = M.t, y1 = H - M.b, X = v => x0 + (v + 0.5) / 256 * (x1 - x0), bw = (x1 - x0) / 256;
    const sorted = Array.from(g.H).sort((a, b) => b - a), top = Math.max(1, sorted[0] > 3 * sorted[3] ? sorted[3] * 1.25 : sorted[0] * 1.05);
    (g.bands || []).forEach(b => { c.fillStyle = b.col; c.globalAlpha = 0.16; c.fillRect(X(b.a) - bw / 2, y0, X(b.b) - X(b.a) + bw, y1 - y0); c.globalAlpha = 1;
      if (b.text) { c.fillStyle = b.col; c.font = IPW.font(12, 700); c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(b.text, (X(b.a) + X(b.b)) / 2, y0 + 20); } });
    let nz = 0; for (let v = 0; v < 256; v++) if (g.H[v]) nz++; const bwd = nz <= 24 ? Math.max(bw, 7) : bw;   // a few values only (a tiny example): wide bars,
    const top2 = nz <= 24 ? sorted[0] * 1.7 : top;                                                              // kept low so the labels above them stay readable
    for (let v = 0; v < 256; v++) { if (!g.H[v]) continue; const h = Math.min(1, g.H[v] / top2) * (y1 - y0); c.fillStyle = g.T != null && v > g.T ? (g.hi || C.warn) : (g.lo || C.muted);
      c.fillRect(X(v) - bwd / 2, y1 - h, Math.max(1, bwd - 0.3), h); if (g.H[v] > top2) { c.fillStyle = C.bad; c.fillRect(X(v) - bwd / 2, y0 - 3, Math.max(1, bwd), 2); }
      if (nz <= 24) { c.fillStyle = C.ink; c.font = IPW.mono(10.5); c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(String(g.H[v]), X(v), y1 - h - 2); } }
    if (g.curve) { const cv2 = g.curve.v; let mx = 0; for (let v = 0; v < 256; v++) mx = Math.max(mx, cv2[v]); if (mx > 0) { c.strokeStyle = g.curve.col || C.purple; c.lineWidth = 2.2; c.beginPath();
        for (let v = 0; v < 256; v++) { const y = y1 - cv2[v] / mx * (y1 - y0) * 0.92; if (v) c.lineTo(X(v), y); else c.moveTo(X(v), y); } c.stroke();
        if (g.curve.text) { c.fillStyle = g.curve.col || C.purple; c.font = IPW.font(12, 700); c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(g.curve.text, x0 + 3, y0 + 20); } } }
    const gr = c.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#fff'); c.fillStyle = gr; c.fillRect(x0, y1 + 3, x1 - x0, 7); c.strokeStyle = C.line; c.strokeRect(x0, y1 + 3, x1 - x0, 7);
    c.fillStyle = C.muted; c.font = IPW.mono(11); c.textBaseline = 'top'; [0, 64, 128, 192, 255].forEach(v => { c.textAlign = v === 0 ? 'left' : v === 255 ? 'right' : 'center'; c.fillText(String(v), v === 0 ? x0 : v === 255 ? x1 : X(v), y1 + 13); });
    c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y1 + 0.5); c.lineTo(x1, y1 + 0.5); c.stroke();
    (g.marks || []).forEach(m => { c.strokeStyle = m.col; c.setLineDash(m.solid ? [] : [4, 3]); c.lineWidth = m.w || 1.5; c.beginPath(); c.moveTo(X(m.v), y0); c.lineTo(X(m.v), y1); c.stroke(); c.setLineDash([]);
      if (m.text) { c.fillStyle = m.col; c.font = IPW.font(12, 700); const rt = m.side ? m.side < 0 : X(m.v) > (x0 + x1) / 2; c.textAlign = rt ? 'right' : 'left'; c.textBaseline = 'middle'; c.fillText(m.text, X(m.v) + (rt ? -6 : 6), y0 + (y1 - y0) * (m.y ?? 0.42)); } });
    if (g.T != null) { const tx = X(g.T) + bw / 2; c.strokeStyle = C.accent2; c.lineWidth = 2.5; c.beginPath(); c.moveTo(tx, y0 - 4); c.lineTo(tx, y1); c.stroke();
      c.fillStyle = C.accent2; c.beginPath(); c.arc(tx, y0 - 6, 6, 0, 7); c.fill(); c.font = IPW.font(12.5, 700); c.textBaseline = 'middle';
      const right = tx < W - 90; c.textAlign = right ? 'left' : 'right'; c.fillText(g.Tlab || `T = ${+(+g.T).toFixed(2)}`, tx + (right ? 10 : -10), y0 - 6);
      if (g.labs) { c.font = IPW.font(12, 700); c.textBaseline = 'top'; c.fillStyle = g.lo || C.muted; c.textAlign = 'left'; if (tx - x0 > 46) c.fillText(g.labs[0], x0 + 3, y0 + 3);
        c.fillStyle = g.hi || C.warn; c.textAlign = 'right'; if (x1 - tx > 46) c.fillText(g.labs[1], x1 - 3, y0 + 3); } } } });
  if (o.setT) { let on = false; const v = e => { const r = cv.getBoundingClientRect(), t = e.touches ? e.touches[0] : e; return Math.round(Math.max(0, Math.min(255, ((t.clientX - r.left) - M.l) / (st.cw - M.l - M.r) * 256 - 0.5))); };
    cv.addEventListener('mousedown', e => { on = true; o.setT(v(e)); e.preventDefault(); }); window.addEventListener('mousemove', e => { if (on) o.setT(v(e)); }); window.addEventListener('mouseup', () => { on = false; });
    cv.addEventListener('touchstart', e => { on = true; o.setT(v(e)); }, { passive: true }); cv.addEventListener('touchmove', e => { if (on) { e.preventDefault(); o.setT(v(e)); } }, { passive: false });
    cv.addEventListener('touchend', () => { on = false; }, { passive: true }); cv.style.cursor = 'ew-resize'; }
  return st; };

/* ---------- transfer function s = f_out(r) ----------
   o.get() → { fn: r → s, T, H (faint), r (a value to follow, or null), name } */
IPW.transfer = (cv, o) => IPW.stage(cv, { aspect: o.aspect || 0.8, maxH: o.maxH || 320, minH: 180, draw: (c, W, H) => { const C = IPW.css(), g = o.get(); if (!g) return;
  const side = Math.min(W - 58, H - 66), x0 = 44 + (W - 58 - side) / 2, y1 = 28 + side, X = v => x0 + v / 255 * side, Y = v => y1 - v / 255 * side;
  c.fillStyle = C.panel2; c.fillRect(x0, y1 - side, side, side); c.strokeStyle = C.line; c.lineWidth = 1; c.strokeRect(x0, y1 - side, side, side);
  if (g.H) { const top = Math.max(...Array.from(g.H).sort((a, b) => b - a).slice(2, 3), 1) * 1.2; c.fillStyle = C.muted; c.globalAlpha = 0.22;
    for (let v = 0; v < 256; v++) { const h = Math.min(1, g.H[v] / top) * side * 0.4; c.fillRect(X(v), y1 - h, side / 256 + 0.4, h); } c.globalAlpha = 1; }
  c.strokeStyle = C.muted; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(255), Y(255)); c.stroke();
  if (g.T != null) { c.strokeStyle = C.accent2; c.setLineDash([5, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(g.T), y1); c.lineTo(X(g.T), y1 - side); c.stroke(); c.setLineDash([]);
    c.fillStyle = C.accent2; c.font = IPW.font(12, 700); c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(`T = ${g.T}`, X(g.T), y1 + 18); }
  c.setLineDash([]); c.strokeStyle = C.accent; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); let prev = null;
  for (let r = 0; r <= 255; r++) { const s = g.fn(r); if (prev !== null && Math.abs(s - prev) > 2) { c.stroke(); c.save(); c.lineWidth = 1.2; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(X(r - 0.5), Y(prev)); c.lineTo(X(r - 0.5), Y(s)); c.stroke(); c.restore(); c.beginPath(); c.moveTo(X(r - 0.5), Y(s)); }
    else if (r === 0) c.moveTo(X(0), Y(s)); c.lineTo(X(r), Y(s)); prev = s; } c.stroke();
  c.fillStyle = C.muted; c.font = IPW.mono(10.5); c.textAlign = 'center'; c.textBaseline = 'top'; [0, 128, 255].forEach(v => c.fillText(String(v), X(v), y1 + 4));
  c.textAlign = 'right'; c.textBaseline = 'middle'; [0, 128, 255].forEach(v => c.fillText(String(v), x0 - 5, Y(v)));
  c.font = IPW.font(12, 600); c.fillStyle = C.ink; c.textAlign = 'right'; c.textBaseline = 'top'; c.fillText(o.xLabel ? o.xLabel() : 'r (input)', x0 + side, y1 + 18);
  c.save(); c.translate(12, y1 - side / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(o.yLabel ? o.yLabel() : 's (output)', 0, -2); c.restore();
  if (g.name) { c.fillStyle = C.accent; c.font = IPW.mono(12.5); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(g.name, x0, y1 - side - 8); }
  if (g.r != null) { const s = g.fn(g.r); c.strokeStyle = C.accent; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(X(g.r), y1); c.lineTo(X(g.r), Y(s)); c.lineTo(x0, Y(s)); c.stroke(); c.setLineDash([]);
    c.fillStyle = C.accent; c.beginPath(); c.arc(X(g.r), Y(s), 5, 0, 7); c.fill(); IPW.chip(c, Math.min(X(g.r) + 8, x0 + side - 4), Math.max(Y(s) - 26, y1 - side + 4), `${g.r} → ${s}`, { right: X(g.r) + 100 > x0 + side, px: 12 }); } } });

/* ---------- a line plot over pixel positions (an intensity profile along one row) ----------
   o.get() → { n, series: [{ v, col, w, dash, text }], fill: { a, b, col } (shades the columns where a ≤ b), yMax, xLabel } */
IPW.lines = (cv, o) => IPW.stage(cv, { aspect: o.aspect || 0.4, maxH: o.maxH || 260, minH: 160, draw: (c, W, H) => { const C = IPW.css(), g = o.get(); if (!g || !g.n) return;
  const x0 = 34, x1 = W - 10, y0 = 24, y1 = H - 26, hi = g.yMax ?? 255, X = i => x0 + i / Math.max(1, g.n - 1) * (x1 - x0), Y = v => y1 - Math.max(0, Math.min(hi, v)) / hi * (y1 - y0);
  c.fillStyle = C.panel2; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  if (g.fill) { c.fillStyle = g.fill.col || C.ink; c.globalAlpha = 0.16; const dx = (x1 - x0) / Math.max(1, g.n - 1); for (let i = 0; i < g.n; i++) if (g.fill.a[i] <= g.fill.b[i]) c.fillRect(X(i) - dx / 2, y0, dx + 0.5, y1 - y0); c.globalAlpha = 1; }
  c.strokeStyle = C.line; c.lineWidth = 1; c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.fillStyle = C.muted; c.font = IPW.mono(10.5); c.textAlign = 'right'; c.textBaseline = 'middle';
  [0, 128, 255].forEach(v => { c.fillText(String(v), x0 - 4, Y(v)); c.beginPath(); c.moveTo(x0, Y(v) + 0.5); c.lineTo(x1, Y(v) + 0.5); c.globalAlpha = 0.5; c.stroke(); c.globalAlpha = 1; });
  c.textAlign = 'center'; c.textBaseline = 'top'; [0, g.n - 1].forEach(i => c.fillText(String(i), X(i), y1 + 4));
  if (g.xLabel) { c.font = IPW.font(12, 600); c.fillStyle = C.ink; c.fillText(g.xLabel, (x0 + x1) / 2, y1 + 6); }
  let lx = x0 + 4; g.series.forEach(sr => { c.strokeStyle = sr.col; c.lineWidth = sr.w || 1.6; c.setLineDash(sr.dash || []); c.beginPath(); for (let i = 0; i < g.n; i++) { const y = Y(sr.v[i]); if (i) c.lineTo(X(i), y); else c.moveTo(X(i), y); } c.stroke(); c.setLineDash([]);
    if (sr.text) { c.font = IPW.font(12, 700); c.fillStyle = sr.col; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(sr.text, lx, y0 - 4); lx += c.measureText(sr.text).width + 14; } }); } });

/* ---------- live code ----------
   fn() returns the lines; ⟦…⟧ marks a value that follows the controls (shown highlighted, copied plain) */
IPW.code = (el, fn) => { el.classList.add('codebox');
  el.innerHTML = `<div class="codehead"><span>Python · OpenCV</span><button type="button" class="btn">${MC.t('คัดลอก', 'Copy')}</button></div><pre><code></code></pre>`;
  const code = el.querySelector('code'), btn = el.querySelector('button'); let plain = '';
  const esc = s => s.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
  const up = () => { const lines = fn(); plain = lines.join('\n').replace(/[⟦⟧]/g, '');
    code.innerHTML = lines.map(L => { const k = L.indexOf('#'), body = k >= 0 ? L.slice(0, k) : L, cm = k >= 0 ? L.slice(k) : '';
      const hot = x => esc(x).replace(/⟦([^⟧]*)⟧/g, '<b class="hot">$1</b>'); return hot(body) + (cm ? `<span class="cm">${hot(cm)}</span>` : ''); }).join('\n'); };
  btn.addEventListener('click', async () => { try { await navigator.clipboard.writeText(plain); btn.textContent = MC.t('คัดลอกแล้ว ✓', 'Copied ✓'); }
    catch (e) { btn.textContent = MC.t('คัดลอกไม่ได้', 'Could not copy'); } setTimeout(() => { btn.textContent = MC.t('คัดลอก', 'Copy'); }, 1600); });
  up(); return up; };

/* save a gray image as a PNG (so students can run the page's code on the very same picture) */
IPW.save = (im, name) => { const cv = IPW.canvasOf(im); cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }, 'image/png'); };

/* a simulation card taller than the window cannot stay pinned beside its solution: let it scroll with the page */
IPW.sticky = () => { const f = () => document.querySelectorAll('.duo > .sim').forEach(c => { c.style.position = c.offsetHeight > global.innerHeight - 16 ? 'static' : ''; });
  global.addEventListener('resize', f); if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(f); document.querySelectorAll('.duo > .sim').forEach(c => ro.observe(c)); } f(); };

global.IPW = IPW;
})(window);
