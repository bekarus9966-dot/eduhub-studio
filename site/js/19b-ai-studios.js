/* EduHub Studio · 19b. GEMINI В СТУДИЯХ: инфографика, EduVideo Builder, WebAR */
/* =========================================================
   19b. ИИ-КНОПКИ В СУЩЕСТВУЮЩИХ МОДУЛЯХ
   Общее правило: ответ модели проверяется до применения. Если он некорректен или ИИ
   недоступен — текущая работа НЕ портится: либо ничего не меняется, либо (по выбору
   пользователя) подставляется методическая заготовка, а прежнее состояние можно вернуть.
   ========================================================= */

/* ---------- 0. Именованные шаблоны инфографики из ТЗ ----------
   Таймлайн и Алгоритм уже есть в галерее; добавляем «До / После», «Структура понятия», «Статистика урока». */
(function addInfTemplates() {
  const add = (id, type, cat, icon, c1, c2, name, desc, keys, data, extra) => { if (!INF.tpls.some(t => t.id === id)) INF.tpls.push(Object.assign({ id, type, cat, icon, c1, c2, name, desc, keys, data }, extra || {})); };
  add(12, 'compare', 'compare', '🔁', '#c9c3f2', '#a7e3cf', 'Сравнение «До / После»', 'Что меняется в знаниях, процессе или объекте: было → стало.', ['left', 'right'],
    { title: 'Урок: до и после', leftTitle: 'До', rightTitle: 'После', left: ['Знаю термин понаслышке', 'Решаю по шаблону', 'Не вижу связи с практикой'], right: ['Объясняю своими словами', 'Выбираю метод осознанно', 'Применяю в задаче из жизни'] });
  add(13, 'mindmap', 'hier', '🧩', '#b5dbf2', '#f6dfa6', 'Структура понятия', 'Понятие в центре: определение, признаки, примеры, применение.', ['branches'],
    { title: 'Структура понятия', center: 'Понятие', branches: [{ title: 'Определение', items: ['Суть', 'Ключевые слова'] }, { title: 'Признаки', items: ['Существенные', 'Несущественные'] }, { title: 'Примеры', items: ['Пример', 'Контрпример'] }, { title: 'Применение', items: ['В учёбе', 'В профессии'] }] }, { min: 2, max: 6 });
  add(14, 'stats', 'stats', '📈', '#f5c4b5', '#b5dbf2', 'Статистика урока', 'Итоги занятия в цифрах: результаты, активность, время.', ['cards'],
    { title: 'Урок в цифрах', cards: [{ value: '45', label: 'минут занятия' }, { value: '92%', label: 'выполнили практику' }, { value: '4,5', label: 'средний балл теста' }, { value: '12', label: 'вопросов задали ученики' }] });
})();

/* =========================================================
   1. ИНФОГРАФИКА: «✨ Сгенерировать блоки через Gemini»
   Структура ответа = структура текущего шаблона (те же ключи и типы), поэтому кнопка работает
   для любого из шаблонов галереи. Ответ проверяется по образцу — макет не ломается.
   ========================================================= */
/* Проверка «ответ повторяет форму образца»: строки — строки, массивы — непустые массивы того же вида */
function infShapeOK(sample, v, depth) {
  if (depth > 5) return false;
  if (typeof sample === 'string') return typeof v === 'string' || typeof v === 'number';
  if (typeof sample === 'number' || typeof sample === 'boolean') return typeof v === typeof sample;
  if (Array.isArray(sample)) return Array.isArray(v) && v.length > 0 && v.length <= 12 && v.every(x => infShapeOK(sample[0], x, depth + 1));
  if (sample && typeof sample === 'object') return !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(sample).every(k => k in v && infShapeOK(sample[k], v[k], depth + 1));
  return true;
}
const infNorm = (sample, v) => typeof sample === 'string' ? String(v).slice(0, 220) : Array.isArray(sample) ? v.map(x => infNorm(sample[0], x)) :
  (sample && typeof sample === 'object') ? Object.fromEntries(Object.keys(sample).map(k => [k, infNorm(sample[k], v[k])])) : v;
function infAiDialog() {
  const w = INFS.sel; if (!w) return;
  const guess = (w.data.title && !INF.tpls.some(t => t.data.title === w.data.title)) ? w.data.title : '';
  openModal(`${dlgHead('✨ Блоки инфографики через Gemini')}<form class="dlg-body" id="infAiF">
    <p class="muted" style="margin-top:0">Шаблон «${esc(w.tname || w.name)}»: Gemini заполнит его блоки по теме, сохранив структуру макета. Число элементов можно будет изменить кнопками ＋/−.</p>
    <div class="field"><label class="f" for="infAiT">Тема *</label><input id="infAiT" value="${esc(guess)}" placeholder="Например: Фотосинтез" data-autofocus required></div>
    <div class="row"><div class="field"><label class="f" for="infAiL">Аудитория</label><select id="infAiL">${Object.entries(PK_LVL).map(([k, l]) => `<option value="${k}">${l[0]}</option>`).join('')}</select></div>
      <div class="field"><label class="f" for="infAiN">Пожелания (необязательно)</label><input id="infAiN" placeholder="Например: акцент на ошибках учеников"></div></div>
    ${gemReady() ? '' : `<div class="notice warn" style="margin-bottom:12px">Ключ Gemini не указан. ${PK_INF[w.type] ? 'Будет собрана методическая заготовка по шаблону.' : 'Для этого шаблона без ИИ будет обновлён только заголовок.'} <button type="button" class="linkbtn" id="infAiKey">Подключить Gemini</button></div>`}
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>Отмена</button><button class="btn p" type="submit" id="infAiGo">✨ Сгенерировать блоки</button></div></form>`);
  if ($('infAiKey')) $('infAiKey').onclick = gemOpen;
  $('infAiF').onsubmit = e => {
    e.preventDefault(); const T = $('infAiT').value.trim(); if (!T) return $('infAiT').focus();
    const L = PK_LVL[$('infAiL').value], note = $('infAiN').value.trim(), sample = w.data;
    gemBusy($('infAiGo'), async () => {
      const r = await gemJSON(`Тема инфографики: «${T}». Аудитория: ${L[0].toLowerCase()}.${note ? ' Пожелания: ' + note + '.' : ''}
Заполни шаблон инфографики «${w.tname || w.name}» (${w.desc || ''}) содержанием по теме. Тексты короткие — это подписи на макете (до 12 слов).
Верни JSON строго той же структуры и с теми же ключами, что образец ниже (число элементов массивов можно изменить в пределах 2–8; значения числовых показателей — правдоподобные и уместные, без выдуманной статистики, если не уверен — используй учебные ориентиры):
${JSON.stringify(sample)}`,
        o => infShapeOK(sample, o, 0) ? infNorm(sample, o) : null,
        () => { if (PK_INF[w.type]) return PK_TPL.inf(T, L, w.type).data; const d = clone(sample); d.title = T; return d; });
      if (INFS.sel !== w) return;                          // пользователь ушёл из редактора
      const prev = clone(w.data);
      w.data = Object.assign(clone(sample), r.data);       // служебные поля шаблона (points, showPts…) сохраняются
      if (w.type === 'rubric' && w.data.levels && (!Array.isArray(w.data.points) || w.data.points.length !== w.data.levels.length)) w.data.points = w.data.levels.map((_, i) => (w.data.levels.length - i) + ' б.');
      INFS.undo = prev; closeModal(); infRender();
      toast(r.source === 'ai' ? '✨ Блоки готовы — проверьте факты. «↶ Вернуть» отменит замену' : r.note);
    });
  };
}
$('s-inf').addEventListener('click', e => {
  const b = e.target.closest('[data-inf]'); if (!b || !INFS.sel) return;
  if (b.dataset.inf === 'ai') infAiDialog();
  if (b.dataset.inf === 'undo' && INFS.undo) { INFS.sel.data = INFS.undo; INFS.undo = null; infRender(); toast('Прежние блоки возвращены'); }
});

/* =========================================================
   2. EDUVIDEO BUILDER: «✨ Заполнить каркас и раскадровку через Gemini»
   Модель получает текущий каркас (названия блоков по порядку) и возвращает ровно столько же блоков.
   Применяется только корректный ответ; прежние блоки сохраняются в V.gemUndo («↶ Вернуть»).
   Связи интерактивных элементов с блоками (blockId) не теряются — id блоков остаются прежними.
   ========================================================= */
async function evbGemFill(btn) {
  if (!V.topic.trim() || !V.goal.trim()) { V.tab = 'base'; evbRender(); return toast('Сначала заполните тему и образовательную цель в разделе «Основа»'); }
  if (!V.blocks.length) evbMakeTemplate();
  if (!gemReady()) {
    openModal(`${dlgHead('✨ Заполнение через Gemini')}<div class="dlg-body"><div class="notice warn">Ключ Gemini не указан — ИИ-заполнение недоступно.</div>
      <p>Без ИИ каркас и раскадровка уже собраны по педагогическому шаблону вида «${esc(evbType(V.type).name)}»: черновики реплик, подсказки «что на экране» и действия обучающегося. Дополните их вручную.</p>
      <div class="row tight" style="justify-content:flex-end"><button class="btn" data-close>Понятно</button><button class="btn p" id="evbGemKey">🔑 Подключить Gemini</button></div></div>`);
    $('evbGemKey').onclick = gemOpen; evbRender(); return;
  }
  const Ty = evbType(V.type), A = evbAud(V.aud), titles = V.blocks.map(b => b.t);
  await gemBusy(btn, async () => {
    const r = await gemJSON(`Тема видео: «${V.topic}». Вид: «${Ty.name}» (${Ty.desc}). Аудитория: ${A[1]}. Длительность: ${V.dur} мин.
Образовательная цель: ${V.goal}. Планируемый результат: ${V.res || '—'}. Предварительные знания аудитории: ${V.pre || '—'}.
Заполни педагогический каркас и раскадровку. Блоки строго в этом порядке, ровно ${titles.length}: ${titles.map((t, i) => (i + 1) + '. ' + t).join('; ')}.
Для каждого блока: "desc" — что раскрывается (1 предложение), "txt" — текст диктора (2–4 предложения, живо и по существу темы), "scr" — что на экране, "act" — конкретное действие обучающегося, "vis" — визуальный материал.
Структура JSON: {"blocks":[{"t":"название блока","desc":"…","txt":"…","scr":"…","act":"…","vis":"…"}]}`,
      o => { const b = gArr(o.blocks); if (b.length !== titles.length) return null;
        const out = b.map(x => x && { desc: gStr(x.desc, 400), txt: gStr(x.txt, 1500), scr: gStr(x.scr, 500), act: gStr(x.act, 500), vis: gStr(x.vis, 500) });
        return out.every(x => x && x.txt) ? out : null; },
      () => null);
    if (!r.data) {
      openModal(`${dlgHead('Gemini не заполнил каркас')}<div class="dlg-body"><div class="notice warn">${esc(r.note.replace(/ Собрана заготовка по шаблону\.?$/, ''))}</div>
        <p><b>Текущие блоки не изменены.</b> Можно повторить попытку, выбрать другую модель в «🔑 Gemini» или дополнить шаблонные черновики вручную.</p>
        <div class="row tight" style="justify-content:flex-end"><button class="btn" data-close>Закрыть</button><button class="btn p" id="evbGemRetry">↻ Повторить</button></div></div>`);
      $('evbGemRetry').onclick = () => { closeModal(); evbGemFill(null); }; return;
    }
    V.gemUndo = clone(V.blocks);
    V.blocks.forEach((b, i) => { const n = r.data[i]; ['desc', 'txt', 'scr', 'act', 'vis'].forEach(k => { if (n[k]) b[k] = n[k]; }); b.gem = true; });
    vidPersist(); evbRender(); toast('✨ Каркас и раскадровка заполнены — проверьте текст. «↶ Вернуть» отменит замену');
  });
}
function evbGemBar() {
  return `<div class="gem-bar"><button class="btn p" data-evb="gem">✨ Заполнить каркас и раскадровку через Gemini</button>
    ${V.gemUndo ? '<button class="btn" data-evb="gemundo">↶ Вернуть прежние блоки</button>' : ''}
    <span class="muted">${gemReady() ? 'Модель: ' + esc(GEM.model) + '. Количество и порядок блоков сохранятся.' : 'Без ключа — шаблонный режим. <button class="linkbtn" data-evb="gemkey">Подключить Gemini</button>'}</span></div>`;
}
/* Кнопка появляется в разделах «Каркас» и «Раскадровка» */
const _evbFrameView = evbFrameView, _evbSbView = evbSbView;
evbFrameView = function () { return V.blocks.length ? evbGemBar() + _evbFrameView() : _evbFrameView() + `<div style="margin-top:12px">${evbGemBar()}</div>`; };
evbSbView = function () { return V.blocks.length ? evbGemBar() + _evbSbView() : _evbSbView(); };
$('s-vid').addEventListener('click', e => {
  const b = e.target.closest('[data-evb]'); if (!b) return;
  if (b.dataset.evb === 'gem') evbGemFill(b);
  if (b.dataset.evb === 'gemkey') gemOpen();
  if (b.dataset.evb === 'gemundo' && V.gemUndo) { V.blocks = V.gemUndo; delete V.gemUndo; vidPersist(); evbRender(); toast('Прежние блоки возвращены'); }
});

/* =========================================================
   3. WEBAR: тема → модель, подсказка и учебный вопрос через Gemini
   ========================================================= */
async function arGem(btn) {
  const T = $('gtopic').value.trim(); if (!T) { $('gtopic').focus(); return toast('Укажите тему для AR-сцены'); }
  await gemBusy(btn, async () => {
    const r = await PK_GEN.ar(T, PK_LVL[$('gaud').value] || PK_LVL.school);
    const d = r.data;
    $('gmodel').value = d.model; genSync();
    $('gprim').value = d.prim; $('gcol').value = d.color; $('gtitle').value = d.title; $('ghint').value = d.hint; $('gq').value = d.q;
    if (d.model !== 'custom') arSelect(d.model);
    $('gstat').innerHTML = `${gemBadge(r.source)} <span class="muted">${esc(r.source === 'ai' ? 'Задание для обучающегося: ' + d.task : r.note)}</span>`;
    toast(r.source === 'ai' ? '✨ Тема, подсказка и вопрос готовы' : '📐 Заполнено по шаблону');
  });
}
(function arGemUI() {
  const card = $('gtitle') && $('gtitle').closest('.card'); if (!card || $('gtopic')) return;
  const box = document.createElement('div'); box.className = 'gem-bar ar-gem';
  box.innerHTML = `<div class="row" style="width:100%"><div class="field" style="flex:2 1 260px"><label class="f" for="gtopic">Тема для AR-сцены</label><input id="gtopic" placeholder="Например: строение атома углерода"></div>
    <div class="field"><label class="f" for="gaud">Аудитория</label><select id="gaud">${Object.entries(PK_LVL).map(([k, l]) => `<option value="${k}">${l[0]}</option>`).join('')}</select></div></div>
    <div class="row tight" style="align-items:center"><button class="btn p" id="gGem">✨ Сгенерировать тему, подсказку и вопрос</button><span id="gstat" class="muted">${gemReady() ? '' : 'Без ключа Gemini модель и подсказка подбираются по ключевым словам темы.'}</span></div>`;
  card.querySelector('p.muted').after(box);
  $('gGem').onclick = () => arGem($('gGem'));
  $('gtopic').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); arGem($('gGem')); } });
})();
