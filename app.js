/* ============ Quicky · vanilla JS engine ============ */
'use strict';
const $ = (s, r = document) => r.querySelector(s);

/* ---------- helpers ---------- */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function downloadCanvas(canvas, filename) {
  canvas.toBlob(b => b && downloadBlob(b, filename), 'image/png');
}
const baseName = f => f.name.replace(/\.[^.]+$/, '');

/* ---------- scroll reveal ---------- */
const io = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((el, i) => {
  el.style.transitionDelay = (i % 4) * 70 + 'ms';
  io.observe(el);
});

/* ---------- count-up stats ---------- */
const statIO = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, target = +el.dataset.count, dur = 1200, t0 = performance.now();
    (function tick(t) {
      const p = Math.min((t - t0) / dur, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
    statIO.unobserve(el);
  });
}, { threshold: 0.6 });
document.querySelectorAll('.stat-num').forEach(el => statIO.observe(el));

/* ================= 01 · WORD COUNTER ================= */
(() => {
  const input = $('#wc-input');
  const out = { words: $('#wc-words'), chars: $('#wc-chars'), nospace: $('#wc-nospace'), sent: $('#wc-sent'), read: $('#wc-read') };
  const update = () => {
    const t = input.value;
    const words = (t.match(/\S+/g) || []).length;
    const chars = t.length;
    const nospace = t.replace(/\s/g, '').length;
    const sent = (t.match(/[^.!?…\n]+[.!?…]+/g) || (t.trim() ? [t] : [])).length;
    const secs = Math.max(1, Math.ceil(words / 200 * 60));
    out.words.textContent = words;
    out.chars.textContent = chars;
    out.nospace.textContent = nospace;
    out.sent.textContent = t.trim() ? sent : 0;
    out.read.textContent = secs < 60 ? secs + 's' : Math.round(secs / 60) + ' min';
  };
  input.addEventListener('input', update);
  update();
})();

/* ================= 02 · QR GENERATOR ================= */
(() => {
  const box = $('#qr-box'), btn = $('#qr-make'), dl = $('#qr-dl'), txt = $('#qr-text'), size = $('#qr-size');
  let lastCanvas = null;
  const render = () => {
    const text = txt.value.trim() || 'https://quicky.tools';
    box.innerHTML = '';
    new QRCode(box, { text, width: +size.value, height: +size.value, correctLevel: QRCode.CorrectLevel.M });
    lastCanvas = box.querySelector('canvas');
    dl.disabled = false;
  };
  btn.addEventListener('click', render);
  size.addEventListener('change', render);
  dl.addEventListener('click', () => {
    if (!lastCanvas) return;
    const img = new Image();
    img.onload = () => {
      const pad = 24, s = lastCanvas.width + pad * 2;
      const c = document.createElement('canvas'); c.width = c.height = s;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, s, s);
      ctx.drawImage(img, pad, pad);
      downloadCanvas(c, 'quicky-qr.png');
    };
    img.src = lastCanvas.toDataURL();
  });
  render();
})();

/* ================= 03 · QR SCANNER ================= */
(() => {
  const video = $('#scan-video'), canvas = $('#scan-canvas'), hint = $('#scan-hint');
  const resBox = $('#scan-result'), link = $('#scan-link'), camBtn = $('#scan-cam'), fileIn = $('#scan-file');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let stream = null, raf = null;

  function showResult(data) {
    resBox.hidden = false;
    link.textContent = data;
    link.href = /^https?:\/\//i.test(data) ? data : 'data:text/plain,' + encodeURIComponent(data);
    if (!/^https?:\/\//i.test(data)) link.removeAttribute('target');
  }
  function stopCam() {
    if (raf) cancelAnimationFrame(raf), raf = null;
    if (stream) stream.getTracks().forEach(t => t.stop()), stream = null;
    video.hidden = true; hint.textContent = 'Camera stopped';
  }
  function scanLoop() {
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
      if (code) {
        showResult(code.data);
        stopCam();
        return;
      }
    }
    raf = requestAnimationFrame(scanLoop);
  }
  camBtn.addEventListener('click', async () => {
    if (stream) { stopCam(); camBtn.textContent = 'Scan with camera'; return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      video.srcObject = stream; video.hidden = false; hint.hidden = true;
      await video.play();
      camBtn.textContent = 'Stop camera';
      scanLoop();
    } catch (err) {
      hint.hidden = false;
      hint.textContent = 'Camera unavailable — use "Upload image" instead (needs HTTPS or localhost).';
    }
  });
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0]; if (!f) return;
    const bmp = await createImageBitmap(f);
    canvas.width = bmp.width; canvas.height = bmp.height;
    ctx.drawImage(bmp, 0, 0);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(img.data, img.width, img.height);
    if (code) { showResult(code.data); hint.textContent = ''; }
    else { resBox.hidden = true; hint.hidden = false; hint.textContent = 'No QR code found in that image.'; }
    fileIn.value = '';
  });
})();

/* ================= 04 · IMAGE CONVERTER ================= */
(() => {
  const fileIn = $('#img-file'), drop = $('#img-drop'), controls = $('#img-controls');
  const preview = $('#img-preview'), widthIn = $('#img-width'), fmtSel = $('#img-format');
  const qRow = $('#img-quality-row'), qIn = $('#img-quality'), qVal = $('#img-quality-val');
  const convertBtn = $('#img-convert'), meta = $('#img-meta');
  let img = null, fileName = 'image';

  const load = f => {
    if (!f || !f.type.startsWith('image/')) return;
    fileName = baseName(f);
    img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(img.src);
      controls.hidden = false;
      preview.src = img.src;
      widthIn.value = img.naturalWidth;
      meta.textContent = `Original: ${img.naturalWidth} × ${img.naturalHeight} px · ${(f.size / 1024).toFixed(0)} KB`;
    };
    img.src = URL.createObjectURL(f);
  };
  fileIn.addEventListener('change', () => load(fileIn.files[0]));
  ['dragover', 'dragleave', 'drop'].forEach(ev =>
    drop.addEventListener(ev, e => {
      e.preventDefault();
      drop.classList.toggle('over', ev === 'dragover');
      if (ev === 'drop') load(e.dataTransfer.files[0]);
    }));
  fmtSel.addEventListener('change', () => { qRow.style.opacity = fmtSel.value === 'image/png' ? .4 : 1; });
  qIn.addEventListener('input', () => qVal.textContent = qIn.value);
  convertBtn.addEventListener('click', () => {
    if (!img) return;
    const w = Math.max(16, +widthIn.value || img.naturalWidth);
    const h = Math.round(w * img.naturalHeight / img.naturalWidth);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    const mime = fmtSel.value;
    c.toBlob(blob => {
      if (!blob) return;
      const ext = mime.split('/')[1];
      downloadBlob(blob, `${fileName}-${w}px.${ext}`);
      meta.textContent = `Converted: ${w} × ${h} px · ${(blob.size / 1024).toFixed(0)} KB · ${ext.toUpperCase()}`;
    }, mime, +qIn.value);
  });
})();

/* ================= 05 · WORD → PDF ================= */
(() => {
  const input = $('#w2p-file'), prog = $('#w2p-progress'), status = $('#w2p-status');
  input.addEventListener('change', async () => {
    const f = input.files[0]; if (!f) return;
    prog.hidden = false; status.textContent = 'Reading document…';
    try {
      const buf = await f.arrayBuffer();
      const res = await mammoth.extractRawText({ arrayBuffer: buf });
      const text = res.value.trim() || '(empty document)';
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const margin = 56, pageW = doc.internal.pageSize.getWidth();
      const lines = doc.splitTextToSize(text, pageW - margin * 2);
      let y = margin + 20;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(30, 30, 30);
      lines.forEach(line => {
        if (y > doc.internal.pageSize.getHeight() - margin) { doc.addPage(); y = margin; }
        doc.text(line, margin, y); y += 16;
      });
      doc.save(baseName(f) + '.pdf');
      status.textContent = `✓ Done — "${f.name}" converted (${lines.length} lines).`;
    } catch (err) {
      status.textContent = 'Could not read that file — please use a valid .docx.';
    }
    prog.hidden = true; input.value = '';
  });
})();

/* ================= 06 · PDF → WORD ================= */
(() => {
  const input = $('#p2w-file'), prog = $('#p2w-progress'), status = $('#p2w-status');
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  input.addEventListener('change', async () => {
    const f = input.files[0]; if (!f) return;
    prog.hidden = false; status.textContent = 'Extracting text…';
    try {
      const pdf = await pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise;
      let out = '';
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const tc = await page.getTextContent();
        out += tc.items.map(it => it.str + (it.hasEOL ? '\n' : ' ')).join('') + '\n\n';
        status.textContent = `Extracting… page ${p} of ${pdf.numPages}`;
      }
      const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>body{font-family:Calibri,Arial;font-size:11pt;line-height:1.5;white-space:pre-wrap}</style></head><body>${out.replace(/</g, '&lt;')}</body></html>`;
      downloadBlob(new Blob(['\ufeff' + html], { type: 'application/msword' }), baseName(f) + '.doc');
      status.textContent = `✓ Done — "${f.name}" → editable Word document.`;
    } catch (err) {
      status.textContent = 'Could not read that PDF (it may be scanned images without text).';
    }
    prog.hidden = true; input.value = '';
  });
})();

/* ================= 07 · EDIT WORD ================= */
(() => {
  const editor = $('#editor'), title = $('#doc-title'), exportBtn = $('#doc-export'), count = $('#doc-count');
  document.querySelectorAll('.tb-btn').forEach(b =>
    b.addEventListener('mousedown', e => {
      e.preventDefault();
      document.execCommand(b.dataset.cmd, false, null);
      editor.focus();
    }));
  const updateCount = () => {
    const words = (editor.innerText.match(/\S+/g) || []).length;
    count.textContent = `${words} word${words === 1 ? '' : 's'} · exports as .doc`;
  };
  editor.addEventListener('input', updateCount);
  exportBtn.addEventListener('click', () => {
    if (!editor.innerText.trim()) { count.textContent = 'Write something first ✍'; return; }
    const name = title.value.trim() || 'quicky-document';
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>body{font-family:Calibri,Arial;font-size:11pt;line-height:1.5}</style></head><body>${editor.innerHTML}</body></html>`;
    downloadBlob(new Blob(['\ufeff' + html], { type: 'application/msword' }), name + '.doc');
  });
  updateCount();
})();
