/* EduHub Studio · 3a. ИИ-ДВИЖОК GEMINI (ключ, модель, запросы, безопасный разбор ответа) */
/* =========================================================
   3a. ИИ-ДВИЖОК ПЛАТФОРМЫ — Google Gemini API
   ---------------------------------------------------------
   • Ключ вводит сам преподаватель («🔑 Gemini» в шапке). Он хранится ТОЛЬКО в localStorage
     этого браузера: не уходит в облако Supabase, не попадает в резервную копию и в URL.
     Запрос идёт напрямую из браузера в https://generativelanguage.googleapis.com,
     ключ передаётся в заголовке x-goog-api-key.
   • Fallback: если ключа нет, нет сети или API вернул ошибку — платформа не ломается.
     Вызывающий код получает { source: 'template' } и собирает методическую заготовку по шаблону,
     а пользователь видит понятное пояснение статуса.
   ========================================================= */
const GEM_API = 'https://generativelanguage.googleapis.com/v1beta';
const GEM_KEY_LS = 'eh_gemini_key', GEM_MODEL_LS = 'eh_gemini_model';
/* Модели по умолчанию. После «Проверить ключ» список заменяется моделями, реально доступными этому ключу. */
const GEM_MODELS_DEF = [
  ['gemini-2.5-flash', 'Gemini 2.5 Flash — быстрая, для генерации комплектов'],
  ['gemini-2.5-flash-lite', 'Gemini 2.5 Flash-Lite — самая быстрая и экономная'],
  ['gemini-2.5-pro', 'Gemini 2.5 Pro — продвинутая, для развёрнутых сценариев']
];
const GEM = {
  key: store.raw.get(GEM_KEY_LS, ''),                       // raw: ключ общий для браузера и не синхронизируется
  model: store.raw.get(GEM_MODEL_LS, GEM_MODELS_DEF[0][0]),
  models: store.raw.get('eh_gemini_models', null) || GEM_MODELS_DEF,
  last: ''                                                  // текст последнего статуса для пользователя
};
const gemReady = () => !!GEM.key;

/* ---------- Низкоуровневый запрос к generateContent ---------- */
async function gemCall(prompt, opt) {
  opt = opt || {};
  if (!GEM.key) throw new Error('Ключ Gemini не указан');
  if (!navigator.onLine) throw new Error('Нет подключения к интернету');
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), opt.timeout || 90000);
  try {
    const r = await fetch(`${GEM_API}/models/${encodeURIComponent(opt.model || GEM.model)}:generateContent`, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEM.key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: 'Ты — методист по цифровой педагогике и опытный преподаватель. Пиши на русском языке, точно, без воды, с опорой на образовательную цель и активное действие обучающегося. Не выдумывай фактов; если не уверен — формулируй осторожно.' }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: Object.assign({ temperature: 0.6 }, opt.json ? { responseMimeType: 'application/json' } : {})
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const m = (j.error && j.error.message) || ('HTTP ' + r.status);
      if (r.status === 400 && /api key/i.test(m)) throw new Error('Ключ не принят Google (неверный ключ)');
      if (r.status === 403) throw new Error('Доступ запрещён: проверьте ключ и включён ли Gemini API в проекте');
      if (r.status === 404) throw new Error('Модель «' + (opt.model || GEM.model) + '» недоступна — выберите другую');
      if (r.status === 429) throw new Error('Превышен лимит запросов Gemini — подождите минуту');
      throw new Error(m);
    }
    const cand = (j.candidates || [])[0];
    const text = cand && cand.content && (cand.content.parts || []).map(p => p.text || '').join('');
    if (!text) throw new Error(cand && cand.finishReason === 'SAFETY' ? 'Ответ заблокирован фильтром безопасности' : 'Пустой ответ модели');
    return text.trim();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Gemini не ответил вовремя');
    if (e instanceof TypeError) throw new Error('Сетевая ошибка при обращении к Gemini');
    throw e;
  } finally { clearTimeout(timer); }
}

/* ---------- Безопасный разбор JSON из ответа модели ----------
   Модель иногда оборачивает JSON в ```json … ``` или добавляет текст вокруг — вырезаем объект. */
function gemParse(text) {
  let s = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(s); } catch (e) { }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { } }
  const c = s.indexOf('['), d = s.lastIndexOf(']');
  if (c >= 0 && d > c) { try { return JSON.parse(s.slice(c, d + 1)); } catch (e) { } }
  return null;
}

/* ---------- Главная функция для модулей: ИИ или шаблон ----------
   prompt   — запрос (просим вернуть строго JSON);
   validate — функция (data) → нормализованный результат или null, если ответ не подходит;
   fallback — функция () → методическая заготовка по шаблону.
   Возвращает { data, source: 'ai' | 'template', note }. Никогда не бросает исключение. */
async function gemJSON(prompt, validate, fallback) {
  if (!gemReady()) return { data: fallback(), source: 'template', note: 'Ключ Gemini не указан — собрана методическая заготовка по шаблону.' };
  try {
    const raw = await gemCall(prompt + '\n\nВерни ТОЛЬКО валидный JSON без пояснений и без markdown.', { json: true });
    const parsed = gemParse(raw), ok = parsed && validate(parsed);
    if (!ok) throw new Error('ответ модели не соответствует ожидаемой структуре');
    GEM.last = 'ok';
    return { data: ok, source: 'ai', note: 'Сгенерировано Gemini (' + GEM.model + '). Проверьте факты и формулировки.' };
  } catch (e) {
    GEM.last = e.message;
    return { data: fallback(), source: 'template', note: '⚠ Gemini: ' + e.message + '. Собрана заготовка по шаблону.' };
  }
}

/* Помощники валидации ответов */
const gStr = (v, max) => (typeof v === 'string' || typeof v === 'number') ? String(v).trim().slice(0, max || 2000) : '';
const gArr = v => Array.isArray(v) ? v : [];
/* Плашка статуса генерации: ✨ ИИ или 📐 шаблон */
const gemBadge = src => src === 'ai' ? '<span class="tag gem-ai">✨ Gemini</span>' : '<span class="tag gem-tpl">📐 Шаблон</span>';
/* Кнопка в состоянии «идёт генерация» */
async function gemBusy(btn, fn) {
  const label = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin" aria-hidden="true"></span> ' + (gemReady() ? 'Gemini генерирует…' : 'Собираю по шаблону…'); }
  try { return await fn(); } finally { if (btn && document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = label; } }
}

/* ---------- Панель «🔑 Gemini API» ---------- */
function gemStatusHTML() {
  if (!GEM.key) return '<div class="notice warn">Ключ не указан — работает <b>шаблонный режим</b>: платформа собирает методические заготовки без ИИ.</div>';
  if (GEM.last && GEM.last !== 'ok') return `<div class="notice warn">Ключ сохранён, но последний запрос не удался: ${esc(GEM.last)}. Пока Gemini недоступен, работает шаблонный режим.</div>`;
  return `<div class="notice ok">✓ Ключ сохранён · модель <b>${esc(GEM.model)}</b>${GEM.last === 'ok' ? ' · Gemini отвечает' : ''}</div>`;
}
function gemModelOptions() {
  const list = GEM.models.some(m => m[0] === GEM.model) ? GEM.models : [[GEM.model, GEM.model]].concat(GEM.models);
  return list.map(([id, n]) => `<option value="${esc(id)}" ${id === GEM.model ? 'selected' : ''}>${esc(n)}</option>`).join('');
}
function gemOpen() {
  openModal(`${dlgHead('🔑 Gemini API')}<div class="dlg-body">
    <p class="muted" style="margin-top:0">ИИ-движок платформы: генерирует пакеты ресурсов по теме, блоки инфографики, сценарии EduVideo и идеи для WebAR. Без ключа всё работает в шаблонном режиме.</p>
    <div id="gemSt">${gemStatusHTML()}</div>
    <div class="field" style="margin-top:14px"><label class="f" for="gemKey">API-ключ Gemini</label>
      <div class="row tight" style="flex-wrap:nowrap"><input id="gemKey" type="password" autocomplete="off" spellcheck="false" placeholder="AIza…" value="${esc(GEM.key)}" style="flex:1">
      <button type="button" class="btn" id="gemEye" aria-label="Показать ключ" title="Показать / скрыть">👁</button></div>
      <div class="hint">Получить ключ бесплатно: <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a></div></div>
    <div class="field"><label class="f" for="gemModel">Модель</label><select id="gemModel">${gemModelOptions()}</select>
      <div class="hint">Flash — быстрая генерация комплектов; Pro — развёрнутые сценарии (медленнее). Кнопка «Проверить ключ» загрузит список доступных вам моделей.</div></div>
    <div class="notice" style="margin-bottom:14px">🔒 Ключ хранится <b>только локально</b> в этом браузере (localStorage): он не отправляется в облако платформы и не попадает в резервную копию. На чужом или общем компьютере нажмите «Очистить ключ» после работы.</div>
    <div class="row tight"><button class="btn p" id="gemSave">💾 Сохранить</button><button class="btn" id="gemCheck">Проверить ключ</button><span class="sp" style="flex:1"></span><button class="btn bad" id="gemClear">Очистить ключ</button></div>
  </div>`);
  const keyEl = $('gemKey');
  $('gemEye').onclick = () => { const show = keyEl.type === 'password'; keyEl.type = show ? 'text' : 'password'; $('gemEye').setAttribute('aria-label', show ? 'Скрыть ключ' : 'Показать ключ'); };
  const save = () => {
    GEM.key = keyEl.value.trim(); GEM.model = $('gemModel').value;
    store.raw.set(GEM_KEY_LS, GEM.key); store.raw.set(GEM_MODEL_LS, GEM.model); gemHeadUI();
  };
  $('gemSave').onclick = () => { save(); GEM.last = ''; $('gemSt').innerHTML = gemStatusHTML(); toast(GEM.key ? 'Ключ сохранён в этом браузере' : 'Ключ не указан — шаблонный режим'); };
  $('gemClear').onclick = () => { keyEl.value = ''; GEM.key = ''; GEM.last = ''; store.raw.del(GEM_KEY_LS); gemHeadUI(); $('gemSt').innerHTML = gemStatusHTML(); toast('Ключ удалён из браузера'); };
  /* Проверка: список моделей (GET) + короткий тестовый запрос выбранной модели */
  $('gemCheck').onclick = () => gemBusy($('gemCheck'), async () => {
    const k = keyEl.value.trim(); if (!k) { $('gemSt').innerHTML = '<div class="notice warn">Введите ключ.</div>'; return; }
    try {
      const r = await fetch(GEM_API + '/models?pageSize=200', { headers: { 'x-goog-api-key': k } }), j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(r.status === 400 || r.status === 403 ? 'ключ не принят Google' : ((j.error && j.error.message) || 'HTTP ' + r.status));
      const ms = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/i.test(m.name) && !/embedding|image|tts|audio|live/i.test(m.name))
        .map(m => [m.name.replace(/^models\//, ''), (m.displayName || m.name.replace(/^models\//, ''))]);
      if (ms.length) { GEM.models = ms; store.raw.set('eh_gemini_models', ms); }
      GEM.key = k; GEM.model = $('gemModel').value;
      if (!GEM.models.some(m => m[0] === GEM.model)) GEM.model = (GEM.models.find(m => /flash/i.test(m[0])) || GEM.models[0])[0];
      $('gemModel').innerHTML = gemModelOptions();
      await gemCall('Ответь одним словом: готово', { timeout: 30000 });
      save(); GEM.last = 'ok'; $('gemSt').innerHTML = gemStatusHTML() + `<p class="hint" style="margin-top:6px">Доступно моделей: ${GEM.models.length}. Ключ сохранён.</p>`;
    } catch (e) { GEM.last = e.message; $('gemSt').innerHTML = `<div class="notice warn">✕ Проверка не пройдена: ${esc(e.message)}</div>`; }
  });
}
/* Индикатор в шапке: зелёная точка — ключ задан */
function gemHeadUI() {
  const b = $('gemBtn'); if (b) { b.classList.toggle('on', gemReady()); b.title = gemReady() ? 'Gemini подключён · ' + GEM.model : 'Gemini API: ключ не указан (шаблонный режим)'; }
  if (CUR === 'dash' && $('dashGem')) renderDash();                       // обновляем статус на открытой странице
  if (CUR === 'pack' && $('pk-mode') && typeof pkRender === 'function') pkRender();
}
if ($('gemBtn')) { $('gemBtn').onclick = gemOpen; gemHeadUI(); }

/* Подписи раздела «Пакет по теме» в навигации (три языка интерфейса) */
Object.assign(UI.ru, { nav_pack: 'Пакет по теме', m_pack: 'Комплект к занятию за один проход: конспект, инфографика, сценарий видео, тест и WebAR.' });
Object.assign(UI.kk, { nav_pack: 'Тақырып пакеті', m_pack: 'Сабаққа арналған жиынтық: конспект, инфографика, бейне сценарийі, тест және WebAR.' });
Object.assign(UI.en, { nav_pack: 'Topic pack', m_pack: 'A full lesson kit in one pass: notes, infographic, video script, quiz and WebAR.' });

/* Блок «🔑 Gemini API» на дашборде */
function gemDashCard() {
  return `<div class="card gem-dash"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h3>🔑 Gemini API</h3><button class="btn sm" id="dashGem">${gemReady() ? 'Настроить' : 'Подключить'}</button></div>
    <p class="muted" style="margin:0 0 8px">${gemReady() ? '✓ Ключ сохранён в этом браузере · модель <b>' + esc(GEM.model) + '</b>' : 'Ключ не указан — генерация работает в шаблонном режиме.'}</p>
    <button class="btn sm p" data-go="pack">⚡ Пакет по теме</button></div>`;
}
