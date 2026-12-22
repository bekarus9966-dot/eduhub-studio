/* EduHub Studio · ИНТЕРФЕЙС ЛАБОРАТОРИИ */
/* =========================================================
   ИНТЕРФЕЙС ЛАБОРАТОРИИ
   ========================================================= */
let arSel = 'atom', arFrame = null, arReady = false;
function arSelect(id) { if (AR_MODELS.some(m => m.id === id && !m.hidden)) arSel = id; if (arReady) { arModelsUI(); arSelUI(); } }
function arModelsUI() {
  $('armodels').innerHTML = AR_MODELS.filter(m => !m.hidden).map(m => `<button class="model ${arSel === m.id ? 'on' : ''}" data-m="${m.id}"><span class="em">${m.em}</span><b>${m.name}</b><small class="muted">${m.desc}</small></button>`).join('');
}
function arSelUI() { const m = AR_MODELS.find(x => x.id === arSel); $('arsel').innerHTML = `Выбрано: <b>${m.em} ${m.name}</b> — ${esc(m.desc)}`; $('ar3d').classList.toggle('hide', arSel !== 'assembly'); }
function arShow() {
  const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  $('proto').className = 'notice ' + (secure ? 'ok' : 'warn');
  $('proto').textContent = secure ? '✓ HTTPS / безопасный контекст — камера поддерживается' : '⚠ Страница открыта через ' + location.protocol + ' — камера недоступна. Откройте сайт по HTTPS-ссылке.';
  if (!arReady) {
    arReady = true;
    $('armodels').onclick = e => { const b = e.target.closest('[data-m]'); if (b) arSelect(b.dataset.m); };
    $('arStart').onclick = arStart; $('ar3d').onclick = asm3dOpen;
    $('arToCat').onclick = () => { const m = AR_MODELS.find(x => x.id === arSel); catalogDialog({ title: m.name + ' (WebAR)', fmt: 'ar', disc: m.disc, lvl: 'school', goal: m.q, desc: m.desc + ' Запускается на маркере Hiro в разделе «WebAR».', tags: ['ar', 'webar', m.id], extra: { link: { mod: 'ar', model: m.id } } }); };
    $('rAdd').onclick = arLogAdd; $('rDl').onclick = arReport; $('rClr').onclick = () => { S.alog = []; saveLog(); arLogUI(); };
    /* Генератор */
    $('gmodel').innerHTML = AR_MODELS.map(m => `<option value="${m.id}">${m.em} ${m.name}</option>`).join('');
    $('gbtn').innerHTML = AR_BTNS.map(([k, l]) => `<label class="chip on" data-b="${k}"><input type="checkbox" checked class="hide">${l}</label>`).join('');
    $('gbtn').onclick = e => { const c = e.target.closest('[data-b]'); if (!c) return; e.preventDefault(); c.classList.toggle('on'); c.querySelector('input').checked = c.classList.contains('on'); };
    $('gmodel').onchange = genSync; $('gDl').onclick = () => { const c = genCfg(); dl('webar-' + c.model + '.html', arPage(c), 'text/html;charset=utf-8'); toast('Файл готов — загрузите его на HTTPS-хостинг'); };
    $('gPrint').onclick = genPrint; genSync();
  }
  arModelsUI(); arSelUI(); arLogUI();
}
function genSync() {
  const id = $('gmodel').value, m = AR_MODELS.find(x => x.id === id);
  $('gprimw').classList.toggle('hide', id !== 'custom'); $('gq').value = m.q; $('gtitle').value = ''; $('gtitle').placeholder = id === 'custom' ? 'Заголовок подсказки' : 'Пусто — стандартный заголовок модели';
  $('ghint').value = id === 'custom' ? 'Опишите объект и объясните его смысл ученику.' : ''; $('ghint').placeholder = id === 'custom' ? '' : 'Необязательная заметка преподавателя — показывается под текстом модели';
}
function genCfg() {
  return { model: $('gmodel').value, marker: 'hiro', title: $('gtitle').value.trim(), hint: $('ghint').value.trim(), q: $('gq').value.trim(), prim: $('gprim').value, color: $('gcol').value,
    buttons: [...$('gbtn').querySelectorAll('.on')].map(x => x.dataset.b), standalone: true };
}
function genPrint() {
  const c = genCfg(), m = AR_MODELS.find(x => x.id === c.model), url = location.href.split('#')[0]; let qr = '';
  try { const d = document.createElement('div'); new QRCode(d, { text: url, width: 120, height: 120 }); const cv = d.querySelector('canvas'); qr = cv ? cv.toDataURL() : (d.querySelector('img') || {}).src || ''; } catch (e) { }
  const w = window.open('', '_blank'); if (!w) return toast('Разрешите всплывающие окна для печати');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Учебная карточка</title><style>body{font-family:Georgia,serif;text-align:center;margin:24px;color:#111}img.m{width:320px;border:1px solid #bbb;padding:10px}.t{font:600 20px sans-serif}ol{text-align:left;max-width:460px;margin:12px auto;font:15px/1.5 sans-serif}.q{border:2px dashed #888;border-radius:12px;padding:14px;max-width:460px;margin:14px auto;font:16px sans-serif}</style>
  <h2>Учебная карточка: ${esc(c.title || m.name)}</h2><img class="m" src="https://cdn.jsdelivr.net/gh/AR-js-org/AR.js@3.4.5/data/images/hiro.png" alt="Маркер Hiro">
  <div class="q"><b>Задание:</b> ${esc(c.q || m.q)}</div>
  <ol><li>Откройте сайт по ссылке или QR-коду, перейдите в «WebAR».</li><li>Выберите модель «${esc(m.name)}» и нажмите «Запустить AR-камеру».</li><li>Наведите камеру на маркер и изучите модель, нажимая кнопки.</li><li>Запишите ответ на задание в тетрадь.</li></ol>
  ${qr ? `<img src="${qr}" width="110" alt="QR"><div style="font:12px sans-serif;word-break:break-all">${esc(url)}</div>` : ''}<script>onload=function(){setTimeout(print,700)}<\/script>`);
  w.document.close();
}

/* ---------- Запуск / остановка / скриншот ---------- */
async function arStart() {
  const er = $('arerr'); er.classList.add('hide');
  const fail = m => { er.textContent = m; er.classList.remove('hide'); };
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return fail('⚠ Камера недоступна: откройте сайт по HTTPS-ссылке (на file:// и http:// камера блокируется).');
  try { const s = await navigator.mediaDevices.getUserMedia({ video: true }); s.getTracks().forEach(t => t.stop()); }
  catch (e) { return fail('⚠ Доступ к камере отклонён (' + e.name + '). Разрешите камеру для сайта в настройках браузера и повторите.'); }
  arStop();
  arFrame = document.createElement('iframe'); arFrame.allow = 'camera; fullscreen';
  arFrame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:99999;background:#000';
  arFrame.srcdoc = arPage({ model: arSel, marker: 'hiro', buttons: AR_BTNS.map(b => b[0]), standalone: false });
  document.body.appendChild(arFrame);
}
function arStop() {
  if (!arFrame) return;
  try { const v = arFrame.contentDocument.querySelector('video'); v && v.srcObject && v.srcObject.getTracks().forEach(t => t.stop()); } catch (e) { }
  arFrame.remove(); arFrame = null;
}
function arShot() {
  if (!arFrame) return;
  try {
    const d = arFrame.contentDocument, v = d.querySelector('video'), cv = d.querySelector('canvas'); if (!v || !cv) return alert('Камера ещё не готова');
    const W = arFrame.contentWindow, c = document.createElement('canvas'); c.width = W.innerWidth; c.height = W.innerHeight; const g = c.getContext('2d'), vr = v.getBoundingClientRect(), cr = cv.getBoundingClientRect();
    g.drawImage(v, vr.left, vr.top, vr.width, vr.height); g.drawImage(cv, cr.left, cr.top, cr.width, cr.height);
    const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'ar-screenshot.png'; a.click();
  } catch (e) { alert('Не удалось сделать скриншот: ' + e.message); }
}

/* ---------- Журнал тестирования ---------- */
function arLogAdd() {
  const m = AR_MODELS.find(x => x.id === arSel);
  S.alog.unshift({ ts: Date.now(), model: m.name, status: $('rst').value, note: $('rtx').value.trim(), ua: navigator.userAgent }); saveLog(); $('rtx').value = ''; arLogUI(); toast('Запись добавлена в журнал');
}
function arLogUI() {
  $('rlist').innerHTML = S.alog.length ? S.alog.map(r => `<div class="logrow"><span class="pill ${r.status === 'Работает' ? 'ok' : 'bad'}">${r.status === 'Работает' ? 'Работает' : 'Проблемы'}</span><div><b>${esc(r.model)}</b> · <small>${new Date(r.ts).toLocaleString('ru-RU')}</small><br>${esc(r.note || '—')}</div></div>`).join('') : '<p class="muted">Записей пока нет.</p>';
}
function arReport() {
  const t = `Отчёт тестирования WebAR\nСайт: ${location.href.split('#')[0]}\nДата отчёта: ${new Date().toLocaleString('ru-RU')}\n\n` + (S.alog.length ? S.alog.map((r, i) => `${i + 1}. ${new Date(r.ts).toLocaleString('ru-RU')} — ${r.model}\n   Статус: ${r.status}\n   Комментарий: ${r.note || '—'}\n   Устройство: ${r.ua}`).join('\n\n') : 'Записей нет.');
  dl('ar-report.txt', t);
}
