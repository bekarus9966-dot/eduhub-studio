/* EduHub Studio · 14. ЭКСПОРТ В SCORM 1.2 — ресурс как пакет для Moodle и других LMS */
/* =========================================================
   14. ЭКСПОРТ В SCORM 1.2 — ресурс как пакет для Moodle и других LMS
   Пакет — ZIP с imsmanifest.xml и index.html. Тест передаёт в LMS балл и статус (зачтено/не зачтено),
   остальные материалы — статус «изучено». LTI требует отдельного сервера, поэтому не поддерживается.
   ========================================================= */
/* Минимальный ZIP без сжатия (метод «store») — его понимают все LMS */
function zipStore(files) {
  const enc = new TextEncoder(), crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const parts = [], central = []; let off = 0;
  files.forEach(([name, text]) => {
    const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nb); off += 30 + nb.length + data.length;
  });
  const cs = central.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
function scormExport(r) {
  const title = loc(r.t), xmlE = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
  const id = 'eduhub-' + r.id, quiz = r.quiz && r.quiz.length ? r.quiz : null, pass = (r.quizCfg || {}).pass || 70;
  const media = r.url && !r.url.startsWith('data:') ? embedHTML(r.url, r.fmt, title) : '';
  const slides = r.slides ? r.slides.map((s, i) => `<section class="sl"><small>Слайд ${i + 1}</small><h2>${esc(s.h)}</h2>${md(s.md || '')}</section>`).join('') : '';
  const lab = r.lab ? `<h2>Практикум</h2><ol>${r.lab.steps.map(s => `<li><b>${esc(s.h)}</b>${md(s.md)}</li>`).join('')}</ol>${r.lab.embed ? `<p><a href="${esc(r.lab.embed)}" target="_blank" rel="noopener">Открыть симулятор ↗</a></p>` : ''}` : '';
  const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<!-- Пакет SCORM 1.2 из EduHub Studio. Связь с LMS — через стандартный объект API (LMSInitialize, LMSSetValue, LMSFinish). -->
<style>body{font:16px/1.6 system-ui,sans-serif;color:#1b2430;max-width:900px;margin:0 auto;padding:24px}h1,h2,h3{font-family:Georgia,serif}table{border-collapse:collapse;width:100%}th,td{border:1px solid #dde;padding:6px 8px;text-align:left}
pre{background:#0f1622;color:#dbe4f3;padding:12px;border-radius:10px;overflow:auto}.frame{position:relative;aspect-ratio:16/9;margin:12px 0}.frame.t{aspect-ratio:auto;height:70vh}.frame iframe,.frame video{position:absolute;inset:0;width:100%;height:100%;border:0}
.sl{border:1px solid #e3e6ec;border-radius:12px;padding:16px;margin:12px 0}.q{border:1px solid #e3e6ec;border-radius:12px;padding:12px;margin:10px 0}.q label{display:block;padding:4px 0}.ok{color:#1f7a3d}.bad{color:#b4232f}
button{font:inherit;padding:9px 16px;border-radius:10px;border:1px solid #3550b8;background:#3550b8;color:#fff;cursor:pointer}details{margin:8px 0}</style></head><body>
<h1>${esc(title)}</h1><p>${esc(loc(r.d))}</p>${loc(r.g) ? `<p><b>Цель:</b> ${esc(loc(r.g))}</p>` : ''}
${media}${slides}${lab}${r.body ? md(r.body) : ''}${r.widget ? '<p><i>Интерактивный тренажёр доступен на платформе EduHub Studio.</i></p>' : ''}
${quiz ? `<h2>Тест</h2><form id="quiz">${quiz.map((q, n) => `<div class="q"><b>${n + 1}. ${qHTML(q.q)}</b>${q.a.map((a, k) => `<label><input type="radio" name="q${n}" value="${k}"> ${esc(a)}</label>`).join('')}<div class="fb"></div></div>`).join('')}<button type="submit">${x('Проверить')}</button> <b id="res"></b></form>`
    : `<p><button id="doneBtn">✓ Материал изучен</button></p>`}
<script>
// ---- Связь с LMS по стандарту SCORM 1.2 ----
var API = null; (function find(w, n) { while (w && n < 10) { if (w.API) { API = w.API; return; } if (w === w.parent) break; w = w.parent; n++; } if (!API && window.opener) API = window.opener.API; })(window, 0);
function set(k, v) { if (API) API.LMSSetValue(k, String(v)); }
if (API) { API.LMSInitialize(''); if (API.LMSGetValue('cmi.core.lesson_status') === 'not attempted') set('cmi.core.lesson_status', 'incomplete'); }
window.addEventListener('beforeunload', function () { if (API) { API.LMSCommit(''); API.LMSFinish(''); } });
var Q = ${JSON.stringify(quiz ? quiz.map(q => ({ c: q.c, e: q.e || '', a: q.a[q.c] })) : null)}, PASS = ${pass};
var form = document.getElementById('quiz');
if (form) form.onsubmit = function (e) {
  e.preventDefault(); var ok = 0;
  Q.forEach(function (q, n) { var s = form.querySelector('[name=q' + n + ']:checked'), fb = form.querySelectorAll('.fb')[n], good = s && +s.value === q.c; if (good) ok++;
    fb.className = 'fb ' + (good ? 'ok' : 'bad'); fb.textContent = (good ? '✓ Верно. ' : '✗ Верный ответ: ' + q.a + '. ') + q.e; });
  var pct = Math.round(ok / Q.length * 100); document.getElementById('res').textContent = ok + ' из ' + Q.length + ' (' + pct + '%) — ' + (pct >= PASS ? '${x('зачтено')}' : '${x('не зачтено')}');
  set('cmi.core.score.raw', pct); set('cmi.core.score.min', 0); set('cmi.core.score.max', 100); set('cmi.core.lesson_status', pct >= PASS ? 'passed' : 'failed'); if (API) API.LMSCommit('');
};
var done = document.getElementById('doneBtn'); if (done) done.onclick = function () { set('cmi.core.lesson_status', 'completed'); if (API) API.LMSCommit(''); done.textContent = '✓ Отмечено'; done.disabled = true; };
<\/script></body></html>`;
  const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="${id}" version="1.0" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2" xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata><schema>ADL SCORM</schema><schemaversion>1.2</schemaversion></metadata>
  <organizations default="org1"><organization identifier="org1"><title>${xmlE(title)}</title>
    <item identifier="item1" identifierref="res1"><title>${xmlE(title)}</title>${quiz ? `<adlcp:masteryscore>${pass}</adlcp:masteryscore>` : ''}</item></organization></organizations>
  <resources><resource identifier="res1" type="webcontent" adlcp:scormtype="sco" href="index.html"><file href="index.html"/></resource></resources>
</manifest>`;
  dl(`scorm-${title.replace(/[\\/:*?"<>|]/g, '').slice(0, 50)}.zip`, zipStore([['imsmanifest.xml', manifest], ['index.html', html]]));
  toast('Пакет SCORM скачан — загрузите его в Moodle: «Добавить элемент → Пакет SCORM»'); logAct('📦', 'Экспорт SCORM: ' + title);
}
