/* EduHub Studio · 11. КОНСТРУКТОР ТЕСТОВ И БАНК ВОПРОСОВ */
/* =========================================================
   11. КОНСТРУКТОР ТЕСТОВ И БАНК ВОПРОСОВ
   Вопросы: { q: текст, a: [варианты], c: номер верного, e: пояснение }.
   Банк вопросов — личный у каждого преподавателя (ключ eh_qbank, синхронизируется с облаком).
   ========================================================= */
const qbank = () => store.get('eh_qbank', []) || [];
function qbankAdd(qs, tag) {
  const bank = qbank(), have = new Set(bank.map(x => x.q.trim().toLowerCase())); let n = 0;
  qs.forEach(q => { if (q.q.trim() && !have.has(q.q.trim().toLowerCase())) { bank.unshift(Object.assign({ id: newId(), tag: tag || '', ts: Date.now() }, clone(q))); have.add(q.q.trim().toLowerCase()); n++; } });
  store.set('eh_qbank', bank.slice(0, 1000)); return n;
}
let TB = null;   // состояние открытого конструктора
function testBuilder(rid) {
  if (!S.admin) return;
  const src = rid ? S.res.find(r => r.id === rid) : null;
  TB = { rid: src ? src.id : null, title: src ? loc(src.t) : '', desc: src ? loc(src.d) : '', disc: src ? src.disc : 'dped', lvl: src ? src.lvl : 'bach',
    cfg: Object.assign({ shuffle: false, shuffleOpts: true, time: 0, pass: src && src.quizCfg && src.quizCfg.routes ? 0 : 70 }, (src && src.quizCfg) || {}),
    qs: src && src.quiz ? clone(src.quiz) : [{ q: '', a: ['', '', ''], c: 0, e: '' }], panel: '', toBank: true };
  const opt = (key, val) => Object.entries(TAX[key]).map(([k, l]) => `<option value="${k}" ${k === val ? 'selected' : ''}>${esc(l[S.lang] || l.ru)}</option>`).join('');
  openModal(`${dlgHead(src ? '📝 Редактирование теста' : '📝 Конструктор тестов')}<div class="dlg-body tb">
    <div class="row"><div class="field" style="flex:2 1 260px"><label class="f" for="tb-t">Название теста *</label><input id="tb-t" value="${esc(TB.title)}" placeholder="Например: Закон Ома — проверка понимания"></div>
      <div class="field"><label class="f" for="tb-d">Дисциплина</label><select id="tb-d">${opt('disc', TB.disc)}</select></div><div class="field"><label class="f" for="tb-l">Уровень</label><select id="tb-l">${opt('lvl', TB.lvl)}</select></div></div>
    <div class="field"><label class="f" for="tb-desc">Описание</label><input id="tb-desc" value="${esc(TB.desc)}" placeholder="Что проверяет тест"></div>
    <div class="tb-cfg"><label><input type="checkbox" id="tb-sh" ${TB.cfg.shuffle ? 'checked' : ''}> Перемешивать вопросы</label><label><input type="checkbox" id="tb-so" ${TB.cfg.shuffleOpts ? 'checked' : ''}> Перемешивать варианты</label>
      <label>⏱ ${x('Время')}, мин <input id="tb-time" type="number" min="0" max="180" value="${TB.cfg.time}" style="width:70px"> <small class="muted">0 — без ограничения</small></label><label>${x('Проходной балл')}, % <input id="tb-pass" type="number" min="0" max="100" value="${TB.cfg.pass}" style="width:70px"></label></div>
    <div id="tbQs"></div>
    <div class="row tight tb-tools"><button class="btn" data-tb="add">＋ Вопрос</button><button class="btn" data-tb="bank">📚 Из банка (${qbank().length})</button><button class="btn" data-tb="import">📋 Импорт из текста</button>${CLOUD ? '<button class="btn" data-tb="ai">✨ Черновик вопросов ИИ</button>' : ''}</div>
    <div id="tbPanel"></div>
    <div class="tb-foot"><label><input type="checkbox" id="tb-bank" checked> Сохранить вопросы в мой банк</label><span style="flex:1"></span><span class="muted" id="tbCount"></span><button class="btn" data-close>${tr('cancel')}</button><button class="btn p" data-tb="save">${src ? 'Сохранить изменения' : 'Опубликовать в каталоге'}</button></div></div>`, 'wide');
  tbDraw(); const root = $('modal').querySelector('.tb');
  root.addEventListener('input', tbInput); root.addEventListener('change', tbInput); root.addEventListener('click', tbClick);
}
function tbDraw() {
  const box = $('tbQs'); if (!box) return;
  box.innerHTML = TB.qs.map((q, i) => `<div class="tb-q" data-qi="${i}"><div class="tb-qh"><span class="qn">${i + 1}</span><textarea data-k="q" rows="2" placeholder="Текст вопроса">${esc(q.q)}</textarea>
      <div class="tb-qa"><button class="btn sm ic" data-tb="up" ${i ? '' : 'disabled'} aria-label="Выше">↑</button><button class="btn sm ic" data-tb="down" ${i < TB.qs.length - 1 ? '' : 'disabled'} aria-label="Ниже">↓</button><button class="btn sm ic" data-tb="dup" aria-label="Копия">⧉</button><button class="btn sm ic bad" data-tb="del" aria-label="Удалить">✕</button></div></div>
    <div class="tb-opts">${q.a.map((a, k) => `<div class="tb-opt ${k === q.c ? 'ok' : ''}"><input type="radio" name="tbc${i}" data-k="c" value="${k}" ${k === q.c ? 'checked' : ''} aria-label="Верный ответ"><input data-k="a" data-ai="${k}" value="${esc(a)}" placeholder="Вариант ${k + 1}"><button class="btn sm ic ghost" data-tb="delopt" data-ai="${k}" ${q.a.length > 2 ? '' : 'disabled'} aria-label="Удалить вариант">✕</button></div>`).join('')}
      <button class="linkbtn" data-tb="addopt">＋ вариант</button></div>
    <input data-k="e" value="${esc(q.e || '')}" placeholder="Пояснение после ответа: почему верно и какая типичная ошибка" class="tb-e"></div>`).join('');
  $('tbCount').textContent = `Вопросов: ${TB.qs.length}`;
}
function tbInput(e) {
  const t = e.target, qi = t.closest('[data-qi]');
  if (t.id === 'tb-sh') TB.cfg.shuffle = t.checked; if (t.id === 'tb-so') TB.cfg.shuffleOpts = t.checked;
  if (t.id === 'tb-time') TB.cfg.time = Math.max(0, Math.min(180, +t.value || 0)); if (t.id === 'tb-pass') TB.cfg.pass = Math.max(0, Math.min(100, +t.value || 0));
  if (!qi || !t.dataset.k) return; const q = TB.qs[+qi.dataset.qi];
  if (t.dataset.k === 'q') q.q = t.value; if (t.dataset.k === 'e') q.e = t.value; if (t.dataset.k === 'a') q.a[+t.dataset.ai] = t.value;
  if (t.dataset.k === 'c' && t.checked) { q.c = +t.value; qi.querySelectorAll('.tb-opt').forEach((o, k) => o.classList.toggle('ok', k === q.c)); }
}
function tbClick(e) {
  const b = e.target.closest('[data-tb]'); if (!b) return; const a = b.dataset.tb, qi = b.closest('[data-qi]'), i = qi ? +qi.dataset.qi : -1, q = TB.qs[i];
  if (a === 'add') { TB.qs.push({ q: '', a: ['', '', ''], c: 0, e: '' }); tbDraw(); $('tbQs').lastElementChild.querySelector('textarea').focus(); return; }
  if (a === 'up' && i > 0) [TB.qs[i - 1], TB.qs[i]] = [TB.qs[i], TB.qs[i - 1]];
  if (a === 'down' && i < TB.qs.length - 1) [TB.qs[i + 1], TB.qs[i]] = [TB.qs[i], TB.qs[i + 1]];
  if (a === 'dup') TB.qs.splice(i + 1, 0, clone(q));
  if (a === 'del') { TB.qs.splice(i, 1); if (!TB.qs.length) TB.qs.push({ q: '', a: ['', ''], c: 0, e: '' }); }
  if (a === 'addopt') q.a.push('');
  if (a === 'delopt' && q.a.length > 2) { const k = +b.dataset.ai; q.a.splice(k, 1); if (q.c >= q.a.length || q.c === k) q.c = 0; else if (q.c > k) q.c--; }
  if (['up', 'down', 'dup', 'del', 'addopt', 'delopt'].includes(a)) return tbDraw();
  const panel = $('tbPanel');
  if (a === 'import') { panel.innerHTML = `<div class="card tb-panel"><h3>Импорт из текста</h3><p class="hint">Вопрос, затем «+ верный» и «- неверный» варианты; между вопросами — пустая строка. Можно вставить из Word.</p><textarea id="tb-imp" rows="8" placeholder="Единица силы тока?&#10;+ Ампер&#10;- Вольт&#10;- Ом"></textarea><div class="row tight" style="margin-top:8px"><button class="btn p" data-tb="doimport">Добавить вопросы</button><button class="btn ghost" data-tb="close">Закрыть</button></div></div>`; $('tb-imp').focus(); }
  if (a === 'doimport') { const qs = evbParseQuiz($('tb-imp').value).map(x => ({ q: x.q, a: x.a, c: x.c, e: '' })); if (!qs.length) return toast('Не найдено вопросов в нужном формате'); TB.qs = TB.qs.filter(x => x.q.trim()).concat(qs); panel.innerHTML = ''; tbDraw(); toast(`Добавлено вопросов: ${qs.length}`); }
  if (a === 'bank') {
    const bank = qbank(); if (!bank.length) return toast('Банк пуст — вопросы попадут в него при сохранении теста');
    panel.innerHTML = `<div class="card tb-panel"><h3>Банк вопросов (${bank.length})</h3><input id="tb-bq" type="search" placeholder="Поиск по тексту или теме"><div class="pk-list" id="tb-bl" style="margin-top:8px;max-height:280px"></div>
      <div class="row tight" style="margin-top:8px"><button class="btn p" data-tb="frombank">Добавить выбранные</button><button class="btn ghost" data-tb="close">Закрыть</button></div></div>`;
    const drawB = () => { const s = $('tb-bq').value.trim().toLowerCase(); $('tb-bl').innerHTML = bank.filter(x => !s || (x.q + ' ' + x.tag).toLowerCase().includes(s)).slice(0, 200).map(x => `<label class="pk"><input type="checkbox" value="${esc(x.id)}"><span class="grow"><b>${esc(x.q)}</b><small class="muted">${esc(x.tag || '')} · верный: ${esc(x.a[x.c] || '')}</small></span><button type="button" class="btn sm ic ghost" data-tb="bankdel" data-bid="${esc(x.id)}" aria-label="Удалить из банка">🗑</button></label>`).join('') || '<p class="muted" style="padding:12px">Ничего не найдено</p>'; };
    drawB(); $('tb-bq').oninput = drawB;
  }
  if (a === 'bankdel') { e.preventDefault(); store.set('eh_qbank', qbank().filter(x => x.id !== b.dataset.bid)); b.closest('.pk').remove(); }
  if (a === 'frombank') { const ids = [...panel.querySelectorAll('#tb-bl input:checked')].map(x => x.value), add = qbank().filter(x => ids.includes(x.id)).map(x => ({ q: x.q, a: x.a.slice(), c: x.c, e: x.e || '' }));
    if (!add.length) return toast(x("Отметьте вопросы")); TB.qs = TB.qs.filter(x => x.q.trim()).concat(add); panel.innerHTML = ''; tbDraw(); toast(`Добавлено из банка: ${add.length}`); }
  if (a === 'close') panel.innerHTML = '';
  if (a === 'ai') aiTestDraft(panel);
  if (a === 'save') tbSave();
}
function tbSave() {
  const title = $('tb-t').value.trim(); if (!title) { toast('Укажите название теста'); return $('tb-t').focus(); }
  const qs = TB.qs.map(q => ({ q: q.q.trim(), a: q.a.map(x => x.trim()), c: q.c, e: (q.e || '').trim() })).filter(q => q.q || q.a.some(Boolean));
  const bad = qs.findIndex(q => !q.q || q.a.filter(Boolean).length < 2 || !q.a[q.c]);
  if (!qs.length) return toast('Добавьте хотя бы один вопрос');
  if (bad >= 0) { toast(`Вопрос ${bad + 1}: нужен текст, минимум 2 варианта и отмеченный верный ответ`); const el = $('tbQs').children[bad]; if (el) el.scrollIntoView({ block: 'center' }); return; }
  qs.forEach(q => { const keep = q.a.map((x, k) => [x, k]).filter(p => p[0]); q.c = Math.max(0, keep.findIndex(p => p[1] === q.c)); q.a = keep.map(p => p[0]); });
  const cfg = { ...(TB.cfg.routes ? { routes: TB.cfg.routes } : {}), shuffle: $('tb-sh').checked, shuffleOpts: $('tb-so').checked, time: +$('tb-time').value || 0, pass: +$('tb-pass').value || 0 };
  const fields = { t: { ru: title }, d: { ru: $('tb-desc').value.trim() || `Тест: ${qs.length} вопросов с пояснениями.` }, disc: $('tb-d').value, lvl: $('tb-l').value, fmt: 'test', quiz: qs, quizCfg: cfg, updated: today(),
    g: { ru: 'Проверить понимание темы «' + title + '»' }, i: { ru: `Ответьте на все вопросы и нажмите «${x('Проверить')}».${cfg.time ? ` ${x('Время')} — ${cfg.time} мин.` : ''}${cfg.pass ? ` Для зачёта нужно ${cfg.pass}%.` : ''}` } };
  if ($('tb-bank').checked) { const n = qbankAdd(qs, title); if (n) toast(`В банк добавлено вопросов: ${n}`); }
  if (TB.rid) { const r = S.res.find(x => x.id === TB.rid); Object.assign(r, fields); saveRes(); logAct('📝', 'Изменён тест: ' + title); }
  else addResource(Object.assign(fields, { tags: ['тест', 'конструктор'] }));
  closeModal(); go('cat'); toast(TB.rid ? 'Тест сохранён' : 'Тест опубликован в каталоге');
}
$('tbBtn').onclick = () => testBuilder();

/* ---------- Черновики ИИ ----------
   ИИ пишет черновик, преподаватель проверяет и дорабатывает. Доступно преподавателям. */
/* Основной движок — Gemini с ключом преподавателя (модуль 3a). Если ключа нет, а облако есть — серверная функция. */
const aiOK = () => isTeacher();
async function aiText(prompt) {
  if (gemReady()) return gemCall(prompt);
  if (CLOUD && CFG.textFunction) { const r = await aivCall({ action: 'text', prompt }); return String(r.text || '').trim(); }   // серверная функция — только если включена в config.js
  throw new Error('Укажите ключ Gemini: кнопка «🔑 Gemini» в шапке');
}
async function aiFill(btn, prompt, apply) {
  const label = btn.textContent; btn.disabled = true; btn.textContent = '✨ ИИ пишет… (до минуты)';
  try { const t = await aiText(prompt); if (!t) throw new Error('Пустой ответ модели'); apply(t); toast('Черновик ИИ готов — проверьте факты и формулировки'); logAct('✨', 'Черновик ИИ'); }
  catch (e) { toast('⚠ ' + e.message); }
  finally { btn.disabled = false; btn.textContent = label; }
}
/* Разбор вопросов от ИИ: «Вопрос», «+ верный», «- неверный», «= пояснение» */
function parseAiQuiz(text) {
  return String(text).replace(/\r/g, '').split(/\n\s*\n/).map(ch => {
    const L = ch.split('\n').map(s => s.trim()).filter(Boolean); if (L.length < 3) return null;
    const q = L[0].replace(/^\d+[.)]\s*/, ''), opts = L.filter(l => /^[+-]/.test(l)).map(l => ({ t: l.slice(1).trim(), ok: l[0] === '+' })), ex = (L.find(l => l.startsWith('=')) || '').slice(1).replace(/^\s*пояснение:\s*/i, '').trim();
    return opts.length >= 2 && opts.some(o => o.ok) ? { q, a: opts.map(o => o.t), c: opts.findIndex(o => o.ok), e: ex } : null;
  }).filter(Boolean);
}
function aiTestDraft(panel) {
  panel.innerHTML = `<div class="card tb-panel"><h3>✨ Черновик вопросов ИИ</h3><div class="row"><div class="field" style="flex:2 1 260px"><label class="f" for="ai-topic">Тема и что проверить</label><input id="ai-topic" value="${esc($('tb-t').value)}" placeholder="Например: закон Ома — понимание зависимости I от U и R"></div>
    <div class="field"><label class="f" for="ai-n">Вопросов</label><select id="ai-n"><option>3</option><option selected>5</option><option>8</option><option>10</option></select></div>
    <div class="field"><label class="f" for="ai-lvl">Аудитория</label><select id="ai-lvl">${Object.entries(TAX.lvl).map(([k, l]) => `<option value="${esc(l.ru)}" ${k === $('tb-l').value ? 'selected' : ''}>${esc(l.ru)}</option>`).join('')}</select></div></div>
    <p class="hint">ИИ предложит вопросы на понимание с пояснениями. Обязательно проверьте правильность ответов перед публикацией.</p>
    <div class="row tight"><button class="btn p" id="ai-go">✨ Сгенерировать</button><button class="btn ghost" data-tb="close">Закрыть</button></div></div>`;
  $('ai-go').onclick = () => { const topic = $('ai-topic').value.trim(); if (topic.length < 5) return $('ai-topic').focus();
    aiFill($('ai-go'), `Составь ${$('ai-n').value} тестовых вопросов с одним верным ответом по теме «${topic}» для аудитории «${$('ai-lvl').value}». Вопросы должны проверять понимание и применение, а не запоминание. Неверные варианты — правдоподобные типичные ошибки.\nФормат строго такой, между вопросами пустая строка:\nТекст вопроса?\n+ верный вариант\n- неверный вариант\n- неверный вариант\n- неверный вариант\n= пояснение: почему верно и какая типичная ошибка`,
      t => { const qs = parseAiQuiz(t); if (!qs.length) throw new Error('Не удалось разобрать ответ ИИ — попробуйте ещё раз'); TB.qs = TB.qs.filter(x => x.q.trim()).concat(qs); panel.innerHTML = ''; tbDraw(); toast(`Добавлено вопросов: ${qs.length} — проверьте их`); }); };
}
