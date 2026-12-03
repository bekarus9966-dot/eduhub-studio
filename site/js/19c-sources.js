/* EduHub Studio · 19c. ИСТОЧНИКИ ИНФОРМАЦИИ ДЛЯ ГЕНЕРАЦИИ */
/* =========================================================
   ИСТОЧНИКИ ИНФОРМАЦИИ ДЛЯ ГЕНЕРАЦИИ («⚡ Пакет по теме»)
   Преподаватель выбирает, на чём ИИ строит материал:
     • знания Gemini (как раньше);
     • только выбранные источники — ИИ пишет строго по фрагментам и ставит ссылки [n];
     • источники + знания Gemini — дополнения без источника помечаются [ИИ].
   Источники: библиотека платформы (site/lib/library.json — только тексты, лицензия которых
   разрешает обработку ИИ) и свои файлы преподавателя (.txt, .md, .pdf с текстовым слоем, .docx).
   Поиск фрагментов — по словам темы (без серверов и платных сервисов), в запрос уходит ≈12 тыс. знаков.
   ========================================================= */
const SRC_BUDGET = 12000, SRC_OWN_MAX = 150000, SRC_CHUNK = 1600;
const SRC_MODES = [
  ['none', '✨ Знания Gemini', 'Без источников, как раньше: быстро, но без ссылок'],
  ['strict', '📚 Только выбранные источники', 'ИИ пишет строго по фрагментам и ставит ссылки [n]; чего нет в источниках — не придумывает'],
  ['mix', '📚 + ✨ Источники и знания Gemini', 'Основа — источники со ссылками [n]; дополнения ИИ помечаются [ИИ]']
];
const srcDef = () => ({ mode: 'none', books: [], own: [] });
if (!PK.src) PK.src = srcDef();
const SRC = { lib: null, err: '' };

/* ---------- Библиотека платформы ---------- */
async function srcLib() {
  if (SRC.lib) return SRC.lib;
  try { const r = await fetch('lib/library.json', { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status); SRC.lib = await r.json(); SRC.err = ''; }
  catch (e) { SRC.err = 'Библиотека источников не загрузилась (' + e.message + ')'; SRC.lib = { books: [] }; }
  return SRC.lib;
}
const srcBook = id => SRC.lib && SRC.lib.books.find(b => b.id === id);

/* ---------- Поиск фрагментов по теме ---------- */
const SRC_STOP = new Set('для при как что это или его она они так все уже над под без про через между также который которые если чтобы может можно тема урок занятие модуль понятие основы введение'.split(' '));
function srcStem(w) {
  w = w.toLowerCase().replace(/ё/g, 'е');
  if (/^[a-z]/.test(w)) return w.replace(/(ing|ed|es|s)$/, '').slice(0, 7);
  return w.replace(/(иями|ями|ами|ого|его|ому|ему|ыми|ими|ией|ей|ой|ий|ый|ая|яя|ое|ее|ые|ие|ых|их|ах|ях|ам|ям|ом|ем|ую|юю|ов|ев|а|я|о|е|ы|и|у|ю|ь)$/, '').slice(0, 6);
}
const srcTokens = s => (String(s).toLowerCase().match(/[a-zа-яё0-9]+/g) || []).filter(w => w.length >= 3 && !SRC_STOP.has(w)).map(srcStem).filter(w => w.length >= 2);
/* Все фрагменты выбранных источников: библиотека + свои файлы */
function srcChunks() {
  const out = [];
  (PK.src.books || []).forEach(id => { const b = srcBook(id); if (!b) return;
    b.sections.forEach(s => out.push({ key: b.id + ':' + s.id, label: `«${s.doc}» — ${s.title}`, src: b.publisher, url: s.url, lic: b.license, kind: b.kindName, text: s.text, head: s.doc + ' ' + s.title })); });
  (PK.src.own || []).forEach(f => f.chunks.forEach(c => out.push({ key: f.id + ':' + c.ref, label: `${f.name}${c.ref ? ', ' + c.ref : ''}`, src: 'Материал преподавателя', url: '', lic: '', kind: 'Свой файл', text: c.text, head: f.name })));
  return out;
}
/* Выбор фрагментов: TF-IDF по основам слов темы, бонус за совпадение в названии статьи/раздела */
function srcPick(topic, budget) {
  const all = srcChunks(); if (!all.length) return { ctx: [], total: 0 };
  const q = [...new Set(srcTokens(topic))]; if (!q.length) return { ctx: [], total: all.length };
  const toks = all.map(c => srcTokens(c.text)), heads = all.map(c => new Set(srcTokens(c.head)));
  const df = {}; q.forEach(w => df[w] = toks.filter(t => t.includes(w)).length);
  const N = all.length, idf = w => Math.log(1 + N / (1 + df[w]));
  all.forEach((c, i) => {
    const tf = {}; toks[i].forEach(w => { if (df[w] != null) tf[w] = (tf[w] || 0) + 1; });
    const hit = q.filter(w => tf[w] || heads[i].has(w));
    c.score = q.reduce((s, w) => s + (tf[w] ? idf(w) * (1 + Math.log(tf[w])) : 0) + (heads[i].has(w) ? 3 * idf(w) : 0), 0) * (hit.length / q.length + 0.2);
  });
  const ranked = all.filter(c => c.score > 0).sort((a, b) => b.score - a.score);
  if (!ranked.length) return { ctx: [], total: N };
  const top = ranked[0].score, ctx = []; let used = 0;
  for (const c of ranked) {
    if (c.score < top * 0.18 || ctx.length >= 10) break;
    const t = c.text.length > 2600 ? c.text.slice(0, 2600) + '…' : c.text;
    if (used + t.length > budget && ctx.length) continue;
    ctx.push(Object.assign({}, c, { text: t })); used += t.length;
  }
  ctx.forEach((c, i) => c.n = i + 1);
  return { ctx, total: N };
}
/* Блок для запроса к Gemini: правила работы с источниками + пронумерованные фрагменты */
function srcPrompt(ctx, mode) {
  if (!ctx || !ctx.length) return '';
  const rules = mode === 'strict'
    ? `РАБОТА С ИСТОЧНИКАМИ (строго): используй ТОЛЬКО сведения из фрагментов ниже. Не добавляй фактов, формул, чисел, дат, имён и примеров, которых нет во фрагментах. Методические формулировки (цели, задания, вопросы, этапы) составляй сам, но по содержанию фрагментов. После утверждения по содержанию ставь ссылку на фрагмент в квадратных скобках, например [2] или [1][3]. Если для какой-то части во фрагментах нет сведений — так и напиши: «в источниках нет сведений». Отвечай на русском языке, даже если фрагмент на другом языке.`
    : `РАБОТА С ИСТОЧНИКАМИ: опирайся в первую очередь на фрагменты ниже и ставь ссылки на них в квадратных скобках, например [2]. Сведения не из фрагментов допустимы, но каждое такое утверждение помечай [ИИ]. Отвечай на русском языке.`;
  return `\n\n${rules}\nВ коротких подписях (заголовки, подписи инфографики, варианты ответа) ссылки не ставь.\n\nФРАГМЕНТЫ ИСТОЧНИКОВ:\n` +
    ctx.map(c => `[${c.n}] ${c.label} (${c.src}${c.lic ? ', ' + c.lic : ''})\n${c.text}`).join('\n\n') + '\n\nКОНЕЦ ФРАГМЕНТОВ.\n';
}
/* После ответа: убрать ссылки на несуществующие фрагменты, собрать список использованных */
function srcCheck(data, ctx) {
  const ok = new Set(ctx.map(c => c.n)), used = new Set(); let bad = 0, ai = 0;
  const walk = v => {
    if (typeof v === 'string') { ai += (v.match(/\[ИИ\]/g) || []).length;
      return v.replace(/\[(\d{1,2})\]/g, (m, n) => { n = +n; if (ok.has(n)) { used.add(n); return m; } bad++; return ''; }); }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') { Object.keys(v).forEach(k => v[k] = walk(v[k])); return v; }
    return v;
  };
  walk(data);
  const refs = ctx.filter(c => used.has(c.n)).map(c => ({ n: c.n, label: c.label, src: c.src, url: c.url, lic: c.lic, kind: c.kind }));
  return { refs, bad, ai };
}

/* ---------- Свои файлы: .txt .md .pdf .docx ---------- */
const srcLoadJS = url => new Promise((ok, no) => { const s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = () => no(new Error('не загрузилась библиотека ' + url.split('/').pop())); document.head.appendChild(s); });
async function srcPdfText(file) {
  const B = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  if (!window.pdfjsLib) await srcLoadJS(B + 'pdf.min.js');
  pdfjsLib.GlobalWorkerOptions.workerSrc = B + 'pdf.worker.min.js';
  const doc = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise, pages = [];
  for (let i = 1; i <= Math.min(doc.numPages, 400); i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    pages.push(c.items.map(x => x.str + (x.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim());
  }
  return pages;
}
/* .docx — это zip; распаковываем word/document.xml встроенным в браузер DecompressionStream */
async function srcDocxText(file) {
  const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
  let eocd = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65600); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('файл .docx повреждён');
  let p = dv.getUint32(eocd + 16, true); const n = dv.getUint16(eocd + 10, true), dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nl));
    if (name === 'word/document.xml') {
      const lnl = dv.getUint16(off + 26, true), lxl = dv.getUint16(off + 28, true), raw = buf.subarray(off + 30 + lnl + lxl, off + 30 + lnl + lxl + size);
      const xml = method === 0 ? dec.decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      return xml.replace(/<w:tab\/>/g, ' ').replace(/<\/w:p>/g, '\n').replace(/<w:br\/>/g, '\n').replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('в .docx не найден текст документа');
}
/* Нарезка текста на фрагменты по абзацам; у PDF — по страницам («с. N») */
function srcSplit(text, ref) {
  const out = [], paras = String(text).split(/\n\s*\n|\n(?=\s*[-•–]\s)/).map(s => s.trim()).filter(Boolean); let cur = '';
  const push = () => { if (cur.trim()) out.push({ ref: ref ? ref : 'фр. ' + (out.length + 1), text: cur.trim() }); cur = ''; };
  paras.forEach(p => { if (cur.length + p.length > SRC_CHUNK && cur) push(); if (p.length > SRC_CHUNK * 1.6) { for (let i = 0; i < p.length; i += SRC_CHUNK) { cur = p.slice(i, i + SRC_CHUNK); push(); } } else cur += (cur ? '\n\n' : '') + p; });
  push(); return out;
}
async function srcAddFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase(); let chunks = [];
  if (file.size > 25e6) throw new Error('файл больше 25 МБ');
  if (ext === 'pdf') {
    const pages = await srcPdfText(file);
    pages.forEach((t, i) => srcSplit(t, '').forEach((c, j, a) => chunks.push({ ref: 'с. ' + (i + 1) + (a.length > 1 ? '.' + (j + 1) : ''), text: c.text })));
    const chars = pages.join('').length;
    if (chars < pages.length * 40) throw new Error('в PDF почти нет текста — похоже на скан. Нужен PDF с текстовым слоем (или распознайте текст и загрузите .txt)');
  } else if (ext === 'docx') chunks = srcSplit(await srcDocxText(file));
  else if (['txt', 'md', 'markdown', 'csv'].includes(ext) || file.type.startsWith('text/')) chunks = srcSplit(await file.text());
  else throw new Error('поддерживаются .txt, .md, .pdf, .docx');
  return srcAddOwn(file.name.replace(/\.[^.]+$/, ''), ext, chunks);
}
function srcAddOwn(name, kind, chunks) {
  const chars = chunks.reduce((s, c) => s + c.text.length, 0);
  if (!chars) throw new Error('в файле не найден текст');
  const have = PK.src.own.reduce((s, f) => s + f.chars, 0);
  if (have + chars > SRC_OWN_MAX) throw new Error(`слишком большой объём: свои источники ограничены ${Math.round(SRC_OWN_MAX / 1000)} тыс. знаков (сейчас ${Math.round(have / 1000)} тыс.). Загрузите нужные главы, а не всю книгу`);
  PK.src.own.push({ id: 'own' + Date.now().toString(36), name: name.slice(0, 80) || 'Материал', kind, chars, chunks });
  if (PK.src.mode === 'none') PK.src.mode = 'strict';
  pkSave(); return PK.src.own[PK.src.own.length - 1];
}

/* ---------- Интерфейс в форме пакета ---------- */
function srcFormHTML() {
  const S = PK.src, lib = SRC.lib;
  const books = lib ? lib.books.map(b => `<label class="src-book ${S.books.includes(b.id) ? 'on' : ''}"><input type="checkbox" data-srcbook="${esc(b.id)}" ${S.books.includes(b.id) ? 'checked' : ''}>
      <span><b>${esc(b.title)}</b><small>${esc(b.kindName)} · ${esc(loc(TAX.disc[b.disc]) || '')} · ${b.docs.length} ${b.docs.length === 1 ? 'документ' : 'документов'}, ${b.sections.length} разделов · <a href="${esc(b.licenseUrl)}" target="_blank" rel="noopener">${esc(b.license)}</a></small>
      ${b.note ? `<small class="src-note">${esc(b.note)}</small>` : ''}</span></label>`).join('') : '<p class="muted" style="margin:0">Загрузка библиотеки…</p>';
  const own = S.own.map(f => `<li><span>📄 <b>${esc(f.name)}</b> <small class="muted">${esc(f.kind)} · ${Math.round(f.chars / 100) / 10} тыс. знаков · ${f.chunks.length} фрагм.</small></span><button class="btn sm bad" data-srcdel="${esc(f.id)}" aria-label="Убрать источник ${esc(f.name)}">✕</button></li>`).join('');
  return `<fieldset class="src-box"><legend class="f">📚 Источники информации</legend>
    <div class="src-modes">${SRC_MODES.map(([k, n, x]) => `<label class="src-mode ${S.mode === k ? 'on' : ''}"><input type="radio" name="srcMode" value="${k}" ${S.mode === k ? 'checked' : ''}><span><b>${n}</b><small>${x}</small></span></label>`).join('')}</div>
    <div class="${S.mode === 'none' ? 'hide' : ''}" id="src-pick">
      <div class="src-col"><div class="src-h">Библиотека платформы <small class="muted">— только тексты, лицензия которых разрешает обработку ИИ</small></div>${SRC.err ? `<p class="hint">${esc(SRC.err)}</p>` : ''}${books}</div>
      <div class="src-col"><div class="src-h">Мои материалы <small class="muted">— .pdf (с текстом), .docx, .txt, .md · до ${SRC_OWN_MAX / 1000} тыс. знаков</small></div>
        ${own ? `<ul class="src-own">${own}</ul>` : ''}
        <div class="row tight"><label class="btn sm" for="src-file">＋ Файл</label><input type="file" id="src-file" class="hide" accept=".pdf,.docx,.txt,.md,text/plain" multiple><button class="btn sm" id="src-paste">＋ Вставить текст</button><span id="src-busy" class="muted"></span></div>
        <p class="hint" style="margin:6px 0 0">Загружайте материалы, которыми вправе пользоваться, без персональных данных. В Gemini уходят только подобранные по теме фрагменты.</p></div>
      <div class="row tight" style="align-items:center;margin-top:8px"><button class="btn sm" id="src-prev">🔍 Какие фрагменты увидит ИИ</button><span class="muted" id="src-cnt"></span></div>
      <div id="src-prevbox"></div>
    </div></fieldset>`;
}
function srcPreviewHTML() {
  const T = ($('pk-topic') && $('pk-topic').value.trim()) || PK.topic.trim();
  if (!T) return '<p class="hint">Сначала укажите тему занятия.</p>';
  const { ctx, total } = srcPick(T, SRC_BUDGET);
  if (!total) return '<p class="hint">Выберите книгу из библиотеки или добавьте свой материал.</p>';
  if (!ctx.length) return `<p class="hint">⚠ В выбранных источниках (${total} фрагм.) не найдено материала по теме «${esc(T)}». ${PK.src.mode === 'strict' ? 'В строгом режиме комплект будет собран по шаблону.' : ''} Попробуйте другую формулировку темы или добавьте источник.</p>`;
  return `<ol class="src-prev">${ctx.map(c => `<li><b>[${c.n}]</b> ${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.label)}</a>` : esc(c.label)} <small class="muted">${esc(c.kind)} · ${c.text.length} зн.</small><div class="src-snip">${esc(c.text.slice(0, 220))}…</div></li>`).join('')}</ol>
    <p class="muted" style="margin:4px 0 0">Подобрано ${ctx.length} из ${total} фрагментов, ≈${Math.round(ctx.reduce((s, c) => s + c.text.length, 0) / 1000)} тыс. знаков.</p>`;
}
/* Список источников части пакета (в карточке и в каталоге) */
function srcRefsHTML(refs, opt) {
  if (!refs || !refs.length) return '';
  const lic = [...new Set(refs.map(r => r.lic).filter(Boolean))];
  return `<div class="src-refs"><div class="src-h">📚 Источники${opt && opt.title ? ' ' + opt.title : ''}</div><ol>${refs.map(r => `<li value="${r.n}">${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.label)}</a>` : esc(r.label)} <small class="muted">— ${esc(r.src)}${r.lic ? ', ' + esc(r.lic) : ''}</small></li>`).join('')}</ol>
    ${lic.includes('CC BY-SA 4.0') ? '<small class="muted">Материал подготовлен по текстам, распространяемым по лицензии CC BY-SA 4.0: при распространении сохраняйте ссылки на источники и указывайте ту же лицензию.</small>' : ''}</div>`;
}
const srcRefsMd = refs => refs && refs.length ? '\n## Источники\n\n' + refs.map(r => `- [${r.n}] ${r.url ? `[${r.label}](${r.url})` : r.label} — ${r.src}${r.lic ? ', ' + r.lic : ''}`).join('\n') + '\n' : '';

/* События блока источников (форма пакета перерисовывается целиком, поэтому — делегирование) */
(function srcBind() {
  const root = $('s-pack'); if (!root) return;
  const redraw = () => { const b = $('src-wrap'); if (b) b.innerHTML = srcFormHTML(); srcCount(); };
  root.addEventListener('change', async e => {
    const t = e.target;
    if (t.name === 'srcMode') { PK.src.mode = t.value; pkSave(); return redraw(); }
    if (t.dataset.srcbook) { const id = t.dataset.srcbook; PK.src.books = t.checked ? [...new Set([...PK.src.books, id])] : PK.src.books.filter(x => x !== id); pkSave(); return redraw(); }
    if (t.id === 'src-file' && t.files.length) {
      const files = [...t.files]; $('src-busy').innerHTML = '<span class="spin" aria-hidden="true"></span> читаю файл…';
      for (const f of files) { try { const r = await srcAddFile(f); toast(`📄 «${r.name}»: ${r.chunks.length} фрагментов`); } catch (err) { toast('⚠ ' + f.name + ': ' + err.message); } }
      redraw();
    }
  });
  root.addEventListener('click', e => {
    const q = s => e.target.closest(s); let b;
    if ((b = q('[data-srcdel]'))) { PK.src.own = PK.src.own.filter(f => f.id !== b.dataset.srcdel); pkSave(); return redraw(); }
    if (q('#src-prev')) { $('src-prevbox').innerHTML = srcPreviewHTML(); return; }
    if (q('#src-paste')) {
      openModal(`${dlgHead('Вставить текст источника')}<div class="dlg-body"><div class="field"><label class="f" for="srcpN">Название (будет в ссылках)</label><input id="srcpN" placeholder="Например: Учебник физики 8 кл., § 42"></div>
        <div class="field"><label class="f" for="srcpT">Текст</label><textarea id="srcpT" rows="12" placeholder="Вставьте текст параграфа, конспекта, методички…"></textarea></div>
        <div class="row tight" style="justify-content:flex-end"><button class="btn" data-close>Отмена</button><button class="btn p" id="srcpOk">Добавить</button></div></div>`);
      $('srcpOk').onclick = () => { try { const r = srcAddOwn($('srcpN').value.trim() || 'Текст преподавателя', 'текст', srcSplit($('srcpT').value)); closeModal(); toast(`📄 «${r.name}»: ${r.chunks.length} фрагментов`); redraw(); } catch (err) { toast('⚠ ' + err.message); } };
    }
  });
})();
function srcCount() {
  const el = $('src-cnt'); if (!el) return;
  const n = srcChunks().length; el.textContent = n ? `Выбрано фрагментов: ${n}` : 'Источники не выбраны';
}
/* При открытии раздела подгружаем библиотеку и дорисовываем блок */
async function srcMount() { const had = !!SRC.lib; await srcLib(); if (!had) { const b = $('src-wrap'); if (b) b.innerHTML = srcFormHTML(); } srcCount(); }
