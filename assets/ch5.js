/* ch5.js — pieces shared by the pages of chapter 5 (thresholding): the pictures and the picture bar.
   Synthetic pictures (ip.js) are always there and carry the right answer; the old notebook's photos (img_local/, kept out of git)
   appear only on the local copy; "my picture" is read in the browser and sent nowhere. */
(function (global) {
'use strict';
const CH5 = global.CH5 = global.CH5 || {};   /* ch5_1.js … ch5_3.js add their own parts to the same namespace */
const t = (a, b) => MC.t(a, b);
CH5.pictures = (extra = {}) => { const P = IP.synth.parts(), U = IP.synth.uneven();
  const SRC = { ...extra,
    parts: { th: 'ชิ้นงานบนสายพาน', en: 'parts on a belt', file: 'parts.png', im: P.img, truth: P.truth },
    paper: { th: 'กระดาษ แสงไม่สม่ำเสมอ', en: 'paper, uneven light', file: 'paper.png', im: U.img, truth: U.truth, ink: true },
    page1: { th: 'ภาพถ่ายกระดาษ (notebook เดิม)', en: 'photo of a page (old notebook)', file: 'page1.jpeg', im: null, url: 'img_local/page1.jpeg', max: 600 },
    eye: { th: 'ตา (notebook เดิม)', en: 'eye (old notebook)', file: 'eye.jpg', im: null, url: 'img_local/eye.jpg', max: 640 },
    own: { th: 'ภาพของฉัน', en: 'my picture', file: 'my_photo.jpg', im: null } };
  SRC.ready = Promise.allSettled(['page1', 'eye'].map(k => IP.load(SRC[k].url, SRC[k].max).then(im => { SRC[k].im = im; })));
  return SRC; };
/* a row of picture buttons (keys in order), a file picker and a "save as PNG" button. pick(key) is called on a choice;
   cur() gives the key shown now; image() the picture to save. Returns sync() to refresh the buttons */
CH5.srcBar = (box, SRC, keys, cur, pick, image) => {
  box.innerHTML = `<span class="lab">${t('ภาพ:', 'Picture:')}</span>` + keys.map(k => `<button type="button" class="btn" data-k="${k}"></button>`).join('') +
    `<label class="btn" data-k="own"><input type="file" accept="image/*">${t('ภาพของฉัน…', 'my picture…')}</label>` +
    (image ? `<button type="button" class="btn" data-a="save" title="PNG">${t('⤓ บันทึกภาพนี้', '⤓ save this picture')}</button>` : '');
  const sync = () => box.querySelectorAll('[data-k]').forEach(b => { const s = SRC[b.dataset.k]; if (b.tagName === 'BUTTON') { b.textContent = t(s.th, s.en); b.hidden = !s.im; } b.classList.toggle('on', b.dataset.k === cur()); });
  box.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b) pick(b.dataset.k);
    if (e.target.closest('[data-a="save"]')) { const k = cur(); IPW.save(image(), SRC[k].file.replace(/\.\w+$/, '.png')); } });
  box.querySelector('input[type=file]').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return;
    try { SRC.own.im = await IP.fromFile(f, 640); SRC.own.file = f.name; pick('own'); } catch (er) { alert(t('เปิดไฟล์นี้ไม่ได้', 'Could not open this file')); } });
  SRC.ready.then(sync); sync(); return sync; };
/* a 3-D view framed for a canvas of height/width 0.56: on a narrower one (a phone) the camera moves back so the scene still fits across */
CH5.narrow = (cam, W, H, base = 0.56) => ({ ...cam, dist: cam.dist * Math.max(1, (H / W) / base) });
CH5.pc = (x, n = 1) => (100 * x).toFixed(n) + ' %';
})(typeof window !== 'undefined' ? window : globalThis);
