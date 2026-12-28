/* EduHub Studio · 3a. ИИ-ДВИЖОК GEMINI (ключ платформы, свой ключ, запросы, безопасный разбор ответа) */
/* =========================================================
   3a. ИИ-ДВИЖОК ПЛАТФОРМЫ — Google Gemini
   ---------------------------------------------------------
   Два источника ИИ (выбираются автоматически, см. gemMode):
   1) «own» — СВОЙ ключ пользователя (дополнительная функция, «🔑 Gemini» в шапке).
      Запрос идёт напрямую из браузера в https://generativelanguage.googleapis.com,
      ключ — в заголовке x-goog-api-key. Хранится либо только в этом браузере (localStorage),
      либо привязан к аккаунту (синхронизируется между устройствами пользователя).
   2) «platform» — ОСНОВНОЙ режим: ключ платформы. Он хранится в секретах Supabase и в браузер
      не попадает; запрос идёт через серверную функцию supabase/functions/gemini
      (только для вошедших пользователей, с суточным лимитом).
   • Fallback: если ИИ недоступен (гость без ключа, нет сети, ошибка API) — платформа не ломается.
     Вызывающий код получает { source: 'template' } и собирает методическую заготовку по шаблону,
     а пользователь видит понятное пояснение статуса.
   ========================================================= */
const GEM_API = 'https://generativelanguage.googleapis.com/v1beta';
const GEM_KEY_LS = 'eh_gemini_key', GEM_MODEL_LS = 'eh_gemini_model', GEM_ACC_KEY = 'eh_gemkey';   // eh_gemkey — ключ, привязанный к аккаунту
/* Модели по умолчанию. После проверки своего ключа список заменяется моделями, доступными этому ключу. */
const GEM_MODELS_DEF = [
  ['gemini-3.1-flash-lite', 'Gemini 3.1 Flash-Lite — быстрая и стабильная (рекомендуется)'],
  ['gemini-3.5-flash', 'Gemini 3.5 Flash — мощнее, но бывает перегружена'],
  ['gemini-3.8-flash', 'Gemini 3.8 Flash — новейшая, бывает перегружена'],
  ['gemini-pro-latest', 'Gemini Pro — продвинутая (нужен платный тариф Google)']
];
const GEM_SYS = 'Ты — методист по цифровой педагогике и опытный преподаватель. Пиши на русском языке, точно, без воды, с опорой на образовательную цель и активное действие обучающегося. Не выдумывай фактов; если не уверен — формулируй осторожно.';
const GEM = {
  model: String(store.raw.get(GEM_MODEL_LS, '') || '').replace(/^gemini-2\.5.*$/, '') || GEM_MODELS_DEF[0][0],   // модели 2.5 Google больше не выдаёт новым пользователям
  models: (store.raw.get('eh_gemini_models', null) || []).filter(m => !/^gemini-2\.5/.test(m[0])).length ? store.raw.get('eh_gemini_models', null).filter(m => !/^gemini-2\.5/.test(m[0])) : GEM_MODELS_DEF,
  last: '',              // текст последнего статуса для пользователя ('ok' — ИИ ответил)
  platformDown: ''       // причина, если ИИ платформы недоступен в этом сеансе (тогда сразу шаблон)
};
/* Свой ключ: сначала ключ этого браузера, затем привязанный к аккаунту */
const gemOwnKey = () => store.raw.get(GEM_KEY_LS, '') || (ME && UID ? store.get(GEM_ACC_KEY, '') : '');
const gemLinked = () => !!(ME && UID && store.get(GEM_ACC_KEY, ''));
const gemMode = () => gemOwnKey() ? 'own' : (CLOUD && ME && !GEM.platformDown) ? 'platform' : 'none';
const gemReady = () => gemMode() !== 'none';
/* Почему ИИ сейчас недоступен — для пояснений в интерфейсе */
function gemWhyOff() {
  if (GEM.platformDown) return 'ИИ платформы недоступен (' + GEM.platformDown + '). Можно подключить свой ключ Gemini';
  if (CLOUD && !ME) return 'Войдите в аккаунт, чтобы пользоваться ИИ платформы, или подключите свой ключ Gemini';
  return 'Подключите ключ Gemini';
}

/* ---------- Запрос со своим ключом: напрямую в Google ---------- */
async function gemDirect(prompt, opt, key) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), opt.timeout || 90000), model = opt.model || GEM.model;
  try {
    const r = await fetch(`${GEM_API}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opt.system || GEM_SYS }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: Object.assign({ temperature: 0.6 }, opt.json ? { responseMimeType: 'application/json' } : {})
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const m = (j.error && j.error.message) || ('HTTP ' + r.status);
      if (r.status === 400 && /api key/i.test(m)) throw new Error('Ключ не принят Google (неверный ключ)');
      if (r.status === 401 || r.status === 403) throw new Error('Доступ запрещён: проверьте ключ и включён ли Gemini API в проекте');
      if (r.status === 404) throw new Error('Модель «' + model + '» недоступна — выберите другую');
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

/* ---------- Запрос с ключом платформы: через серверную функцию «gemini» ---------- */
async function gemPlatform(prompt, opt) {
  const call = sb.functions.invoke('gemini', { body: { prompt, json: !!opt.json, system: opt.system || GEM_SYS, model: opt.model || GEM.model } });
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('ИИ платформы не ответил вовремя')), opt.timeout || 90000));
  const { data, error } = await Promise.race([call, timeout]);
  if (error) {
    let msg = error.message || 'ошибка', st = 0;
    try { st = error.context.status; const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (e) { }
    // Функция не развёрнута, ключ платформы не задан или сеть до Supabase недоступна — до перезагрузки работаем без неё
    if (st === 404 || st === 503 || error.name === 'FunctionsFetchError' || error.name === 'FunctionsRelayError') { GEM.platformDown = st === 503 ? 'ключ платформы не настроен' : st === 404 ? 'серверная функция не развёрнута' : 'нет связи с сервером'; gemHeadUI(); }
    throw new Error(msg);
  }
  if (!data || !data.text) throw new Error((data && data.error) || 'Пустой ответ ИИ платформы');
  return String(data.text).trim();
}

/* ---------- Единая точка запроса: свой ключ → ключ платформы ---------- */
async function gemCall(prompt, opt) {
  opt = opt || {};
  if (!navigator.onLine) throw new Error('Нет подключения к интернету');
  const own = opt.key || gemOwnKey();
  if (own) return gemDirect(prompt, opt, own);
  if (gemMode() === 'platform') return gemPlatform(prompt, opt);
  throw new Error(gemWhyOff());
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
  if (!gemReady()) return { data: fallback(), source: 'template', note: gemWhyOff() + ' — собрана методическая заготовка по шаблону.' };
  const who = gemMode() === 'own' ? 'ваш ключ' : 'ИИ платформы';
  try {
    const raw = await gemCall(prompt + '\n\nВерни ТОЛЬКО валидный JSON без пояснений и без markdown.', { json: true });
    const parsed = gemParse(raw), ok = parsed && validate(parsed);
    if (!ok) throw new Error('ответ модели не соответствует ожидаемой структуре');
    GEM.last = 'ok';
    return { data: ok, source: 'ai', note: `Сгенерировано Gemini (${GEM.model}, ${who}). Проверьте факты и формулировки.` };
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
/* Короткая подпись текущего режима для разделов */
function gemModeLabel() {
  const m = gemMode();
  return m === 'own' ? '✨ Режим: Gemini, ваш ключ (' + esc(GEM.model) + ')' : m === 'platform' ? '✨ Режим: ИИ платформы (Gemini)' : '📐 Режим: локальный шаблон';
}

/* ---------- Окно «🔑 Gemini» ---------- */
function gemStatusHTML() {
  const m = gemMode();
  if (m === 'own') return `<div class="notice ok">✓ Используется <b>ваш ключ</b>${gemLinked() && !store.raw.get(GEM_KEY_LS, '') ? ' (привязан к аккаунту)' : ' (только в этом браузере)'} · модель <b>${esc(GEM.model)}</b>${GEM.last && GEM.last !== 'ok' ? `<br>⚠ Последний запрос: ${esc(GEM.last)}` : ''}</div>`;
  if (m === 'platform') return `<div class="notice ok">✓ Работает <b>ИИ платформы</b> — ключ не нужен. Ключ платформы хранится на сервере и вам не виден; действует суточный лимит запросов.${GEM.last && GEM.last !== 'ok' ? `<br>⚠ Последний запрос: ${esc(GEM.last)}` : ''}</div>`;
  return `<div class="notice warn">${esc(gemWhyOff())}. Пока ИИ недоступен, работает <b>шаблонный режим</b>: платформа собирает методические заготовки без ИИ.</div>`;
}
function gemModelOptions() {
  const list = GEM.models.some(m => m[0] === GEM.model) ? GEM.models : [[GEM.model, GEM.model]].concat(GEM.models);
  return list.map(([id, n]) => `<option value="${esc(id)}" ${id === GEM.model ? 'selected' : ''}>${esc(n)}</option>`).join('');
}
function gemOpen() {
  const own = gemOwnKey(), linked = gemLinked();
  openModal(`${dlgHead('🔑 ИИ-движок Gemini')}<div class="dlg-body">
    <p class="muted" style="margin-top:0">Генерирует пакеты ресурсов по теме, блоки инфографики, сценарии EduVideo, идеи для WebAR и черновики заданий.</p>
    <div id="gemSt">${gemStatusHTML()}</div>
    <div class="field" style="margin-top:14px"><label class="f" for="gemModel">Модель</label><select id="gemModel">${gemModelOptions()}</select>
      <div class="hint">Flash — быстрая генерация комплектов; Pro — развёрнутые сценарии (медленнее).</div></div>
    <details class="gem-own" ${own ? 'open' : ''}><summary><b>Свой ключ Gemini</b> <span class="muted">— дополнительно: без суточного лимита платформы, ваша квота Google</span></summary>
      <div class="field" style="margin-top:10px"><label class="f" for="gemKey">API-ключ</label>
        <div class="row tight" style="flex-wrap:nowrap"><input id="gemKey" type="password" autocomplete="off" spellcheck="false" placeholder="AIza…" value="${esc(own)}" style="flex:1">
        <button type="button" class="btn" id="gemEye" aria-label="Показать ключ" title="Показать / скрыть">👁</button></div>
        <div class="hint">Получить ключ бесплатно: <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a></div></div>
      <label class="gem-link"><input type="checkbox" id="gemLink" ${linked ? 'checked' : ''} ${ME && CLOUD ? '' : 'disabled'}> Привязать ключ к аккаунту — он будет доступен на всех ваших устройствах после входа${ME && CLOUD ? '' : ' <span class="muted">(нужно войти в аккаунт)</span>'}</label>
      <div class="notice" style="margin:10px 0 12px">🔒 Без привязки ключ хранится <b>только в этом браузере</b>. С привязкой — в вашей личной записи облака, доступной только вам. Ключ никогда не попадает в резервную копию и в адрес страницы. На общем компьютере нажмите «Удалить свой ключ» после работы.</div>
      <div class="row tight"><button class="btn p" id="gemSave">💾 Сохранить ключ</button><span class="sp" style="flex:1"></span><button class="btn bad" id="gemClear">Удалить свой ключ</button></div>
    </details>
    <div class="row tight" style="margin-top:14px"><button class="btn" id="gemCheck">Проверить ИИ</button><span class="sp" style="flex:1"></span><button class="btn" data-close>Готово</button></div>
  </div>`);
  const keyEl = $('gemKey');
  $('gemEye').onclick = () => { const show = keyEl.type === 'password'; keyEl.type = show ? 'text' : 'password'; $('gemEye').setAttribute('aria-label', show ? 'Скрыть ключ' : 'Показать ключ'); };
  $('gemModel').onchange = () => { GEM.model = $('gemModel').value; store.raw.set(GEM_MODEL_LS, GEM.model); gemHeadUI(); };
  /* Сохранение своего ключа: в браузере или в аккаунте */
  const saveKey = k => {
    const link = $('gemLink').checked && ME && CLOUD;
    if (link) { store.set(GEM_ACC_KEY, k); store.raw.del(GEM_KEY_LS); }
    else { k ? store.raw.set(GEM_KEY_LS, k) : store.raw.del(GEM_KEY_LS); if (ME && UID && store.get(GEM_ACC_KEY, '')) store.set(GEM_ACC_KEY, ''); }
    GEM.last = ''; gemHeadUI(); $('gemSt').innerHTML = gemStatusHTML();
    return link;
  };
  $('gemSave').onclick = () => { const k = keyEl.value.trim(); const link = saveKey(k); toast(!k ? 'Свой ключ не указан — работает ИИ платформы' : link ? 'Ключ привязан к аккаунту' : 'Ключ сохранён в этом браузере'); };
  $('gemClear').onclick = () => { keyEl.value = ''; store.raw.del(GEM_KEY_LS); if (ME && UID) store.set(GEM_ACC_KEY, ''); GEM.last = ''; gemHeadUI(); $('gemSt').innerHTML = gemStatusHTML(); toast('Свой ключ удалён'); };
  /* Проверка: свой ключ (если введён) — список моделей + тестовый запрос; иначе — тестовый запрос к ИИ платформы */
  $('gemCheck').onclick = () => gemBusy($('gemCheck'), async () => {
    const k = keyEl.value.trim();
    try {
      if (k) {
        const r = await fetch(GEM_API + '/models?pageSize=200', { headers: { 'x-goog-api-key': k } }), j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(r.status === 400 || r.status === 401 || r.status === 403 ? 'ключ не принят Google' : ((j.error && j.error.message) || 'HTTP ' + r.status));
        const ms = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/i.test(m.name) && !/embedding|image|tts|audio|live/i.test(m.name))
          .map(m => [m.name.replace(/^models\//, ''), (m.displayName || m.name.replace(/^models\//, ''))]);
        if (ms.length) { GEM.models = ms; store.raw.set('eh_gemini_models', ms); }
        if (!GEM.models.some(m => m[0] === GEM.model)) GEM.model = (GEM.models.find(m => /flash/i.test(m[0])) || GEM.models[0])[0];
        $('gemModel').innerHTML = gemModelOptions(); store.raw.set(GEM_MODEL_LS, GEM.model);
        await gemCall('Ответь одним словом: готово', { timeout: 30000, key: k });
        const link = saveKey(k); GEM.last = 'ok';
        $('gemSt').innerHTML = gemStatusHTML() + `<p class="hint" style="margin-top:6px">✓ Ключ работает, доступно моделей: ${GEM.models.length}. ${link ? 'Ключ привязан к аккаунту.' : 'Ключ сохранён в этом браузере.'}</p>`;
      } else {
        if (gemMode() !== 'platform') throw new Error(gemWhyOff());
        await gemCall('Ответь одним словом: готово', { timeout: 45000 });
        GEM.last = 'ok'; $('gemSt').innerHTML = gemStatusHTML() + '<p class="hint" style="margin-top:6px">✓ ИИ платформы отвечает.</p>';
      }
    } catch (e) { GEM.last = e.message; $('gemSt').innerHTML = gemStatusHTML() + `<div class="notice warn" style="margin-top:6px">✕ Проверка не пройдена: ${esc(e.message)}</div>`; }
  });
}
/* Индикатор в шапке: зелёная точка — ИИ доступен. refresh=false — без перерисовки страницы */
function gemHeadUI(refresh) {
  const b = $('gemBtn');
  if (b) { b.classList.toggle('on', gemReady()); b.title = gemMode() === 'own' ? 'Gemini: ваш ключ · ' + GEM.model : gemMode() === 'platform' ? 'Gemini: ИИ платформы' : 'Gemini: ' + gemWhyOff(); }
  if (refresh === false) return;
  if (CUR === 'dash' && $('dashGem')) renderDash();                       // обновляем статус на открытой странице
  if (CUR === 'pack' && $('pk-mode') && typeof pkRender === 'function') pkRender();
}
if ($('gemBtn')) { $('gemBtn').onclick = gemOpen; gemHeadUI(false); }

/* Подписи раздела «Пакет по теме» в навигации (три языка интерфейса) */
Object.assign(UI.ru, { nav_pack: 'Пакет по теме', m_pack: 'Комплект к занятию за один проход: конспект, инфографика, сценарий видео, тест и WebAR.' });
Object.assign(UI.kk, { nav_pack: 'Тақырып пакеті', m_pack: 'Сабаққа арналған жиынтық: конспект, инфографика, бейне сценарийі, тест және WebAR.' });
Object.assign(UI.en, { nav_pack: 'Topic pack', m_pack: 'A full lesson kit in one pass: notes, infographic, video script, quiz and WebAR.' });

/* Блок «🔑 Gemini» на дашборде */
function gemDashCard() {
  const m = gemMode();
  return `<div class="card gem-dash"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h3>✨ ИИ Gemini</h3><button class="btn sm" id="dashGem">Настроить</button></div>
    <p class="muted" style="margin:0 0 8px">${m === 'platform' ? '✓ Работает ИИ платформы — ключ не нужен.' : m === 'own' ? '✓ Используется ваш ключ · модель <b>' + esc(GEM.model) + '</b>' : esc(gemWhyOff()) + '. Сейчас — шаблонный режим.'}</p>
    <button class="btn sm p" data-go="pack">⚡ Пакет по теме</button></div>`;
}
