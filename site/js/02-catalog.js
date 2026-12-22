/* EduHub Studio · 2. МОДУЛЬ «КАТАЛОГ ЦОР» (функции ЦОР-портала + интеграция со студиями) */
/* =========================================================
   2. МОДУЛЬ «КАТАЛОГ ЦОР» (функции ЦОР-портала + интеграция со студиями)
   ========================================================= */
const CS = { q: '', sort: 'new', favOnly: false, srcOnly: false, pack: '', f: { disc: [], fmt: [], lvl: [] } };
/* Пакеты: ресурсы одного «⚡ Пакета по теме» связаны общим pack.id — их можно выбрать целиком или искать по отдельности */
const canSeeRes = r => resStatus(r) === 'published' || isTeacher() || r.author === UID;
function packList() {
  const m = new Map();
  S.res.forEach(r => { if (!r.pack || !r.pack.id || !canSeeRes(r)) return; const p = m.get(r.pack.id) || { id: r.pack.id, topic: r.pack.topic || loc(r.t), n: 0, upd: '' }; p.n++; if ((r.updated || '') > p.upd) p.upd = r.updated || ''; m.set(r.pack.id, p); });
  return [...m.values()].sort((a, b) => b.upd.localeCompare(a.upd));
}
const packRes = id => S.res.filter(r => r.pack && r.pack.id === id && canSeeRes(r));
const fmtOf = r => TAX.fmt[r.fmt] || { icon: '📄', ru: r.fmt };

function visibleRes() {
  const q = CS.q.trim().toLowerCase();
  const list = S.res.filter(r => {
    if (CS.favOnly && !S.favs.includes(r.id)) return false;
    if (CS.mineOnly && (!UID || r.author !== UID)) return false;
    // модерация: неопубликованное видят автор и преподаватели (в облаке это дополнительно проверяет сервер)
    if (!canSeeRes(r)) return false;
    if (CS.pack && (!r.pack || r.pack.id !== CS.pack)) return false;
    if (CS.srcOnly && !(r.sources && r.sources.length)) return false;
    if (CS.pendOnly && resStatus(r) !== 'pending') return false;
    for (const k of ['disc', 'fmt', 'lvl']) if (CS.f[k].length && !CS.f[k].includes(r[k])) return false;
    if (!q) return true;
    return [...Object.values(r.t || {}), ...Object.values(r.d || {}), ...(r.tags || []), r.pack ? r.pack.topic : ''].join(' ').toLowerCase().includes(q); // поиск сразу по всем языкам
  });
  if (CS.sort === 'new') list.sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  if (CS.sort === 'old') list.sort((a, b) => (a.updated || '').localeCompare(b.updated || ''));
  if (CS.sort === 'az') list.sort((a, b) => loc(a.t).localeCompare(loc(b.t), S.lang));
  if (CS.sort === 'top') list.sort((a, b) => { const x = rtOf(a.id), y = rtOf(b.id); return (y.avg - x.avg) || (y.n - x.n); });
  return list;
}

function renderFilters() {
  const group = (key, title) => `<fieldset><legend>${title}</legend>${Object.entries(TAX[key]).map(([id, l]) => {
    const n = S.res.filter(r => r[key] === id).length;
    return `<label><input type="checkbox" data-key="${key}" value="${id}" ${CS.f[key].includes(id) ? 'checked' : ''}><span>${l.icon ? l.icon + ' ' : ''}${esc(l[S.lang] || l.ru)} <small>(${n})</small></span></label>`;
  }).join('')}</fieldset>`;
  const packs = packList(); if (CS.pack && !packs.some(p => p.id === CS.pack)) CS.pack = '';
  const packG = `<fieldset class="pack-f"><legend>📦 Пакеты по темам</legend>${packs.length
    ? `<label><input type="radio" name="packF" data-pack="" ${CS.pack ? '' : 'checked'}><span>Все ресурсы</span></label>` + packs.map(p => `<label><input type="radio" name="packF" data-pack="${esc(p.id)}" ${CS.pack === p.id ? 'checked' : ''}><span>${esc(p.topic)} <small>(${p.n})</small></span></label>`).join('')
    : '<p class="hint" style="margin:0">Пока нет пакетов. Соберите комплект в «⚡ Пакет по теме» и сохраните его в каталог.</p>'}</fieldset>`;
  $('filters').innerHTML = packG + group('disc', tr('disc')) + group('fmt', tr('fmt')) + group('lvl', tr('lvl')) +
    `<label style="margin-bottom:4px"><input type="checkbox" id="srcOnly" ${CS.srcOnly ? 'checked' : ''}> 📚 С источниками <small>(${S.res.filter(r => r.sources && r.sources.length && canSeeRes(r)).length})</small></label>` +
    `<label style="margin-bottom:4px"><input type="checkbox" id="favOnly" ${CS.favOnly ? 'checked' : ''}> ♥ ${tr('favOnly')}</label>` +
    (ME ? `<label style="margin-bottom:4px"><input type="checkbox" id="mineOnly" ${CS.mineOnly ? 'checked' : ''}> 👤 ${tr('mineOnly')} <small>(${S.res.filter(r => r.author === UID).length})</small></label>` : '') +
    (isTeacher() ? `<label style="margin-bottom:10px"><input type="checkbox" id="pendOnly" ${CS.pendOnly ? 'checked' : ''}> ⏳ ${tr('pendOnly')} <small>(${S.res.filter(r => resStatus(r) === 'pending').length})</small></label>` : '<div style="height:6px"></div>') +
    `<button class="btn" id="resetBtn" style="width:100%">${tr('reset')}</button>`;
}

function resCard(r) {
  const L = S.lang, f = fmtOf(r), fav = S.favs.includes(r.id);
  const date = r.updated ? new Date(r.updated).toLocaleDateString({ ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' }[L], { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const st = resStatus(r), rt = rtOf(r.id);
  return `<article class="res ${st !== 'published' ? 'st-' + st : ''}"><div class="res-top"><div class="res-ico" title="${esc(f[L] || f.ru)}">${f.icon}</div><div style="min-width:0"><h3>${esc(loc(r.t))}</h3><div class="sub">${esc((TAX.disc[r.disc] || {})[L] || '')}</div>${starsHTML(rt.avg, rt.n)}</div></div>
    ${st === 'pending' ? `<div class="mod-badge">⏳ ${tr('st_pending')}</div>` : st === 'rejected' ? `<div class="mod-badge bad">⛔ ${tr('st_rejected')}${r.modNote ? ': ' + esc(r.modNote) : ''}</div>` : ''}
    <p class="desc">${esc(loc(r.d))}</p>
    <div class="chips" style="gap:5px"><span class="tag">${esc(f[L] || f.ru)}</span><span class="tag">${esc((TAX.lvl[r.lvl] || {})[L] || '')}</span>${r.sources && r.sources.length ? `<span class="tag src-tag" title="Создано по источникам: ${r.sources.length}">📚 ${r.sources.length}</span>` : ''}${r.pack && r.pack.id ? `<button class="tag pack-tag" data-act="pack" data-pack="${esc(r.pack.id)}" title="Показать весь пакет по теме">📦 ${esc(t60(r.pack.topic))}</button>` : (r.tags || []).slice(0, 2).map(t => `<span class="tag g">#${esc(t)}</span>`).join('')}</div>
    <small>${tr('updated')}: ${date}</small>
    <div class="acts"><button class="btn p grow" data-act="view" data-id="${r.id}">${tr('view')}</button><button class="btn ok" data-act="download" data-id="${r.id}" title="${tr('download')}">⬇</button><button class="btn fav ${fav ? 'on' : ''}" data-act="fav" data-id="${r.id}" aria-pressed="${fav}" title="${fav ? tr('unfav') : tr('fav')}">${fav ? '♥' : '♡'}</button></div>
    ${isTeacher() && st === 'pending' ? `<div class="acts"><button class="btn sm ok grow" data-act="approve" data-id="${r.id}">✓ ${tr('approve')}</button><button class="btn sm bad grow" data-act="reject" data-id="${r.id}">✕ ${tr('reject')}</button></div>` : ''}
    ${S.admin ? `<div class="acts"><button class="btn sm grow" data-act="edit" data-id="${r.id}">✎ ${tr('edit')}</button><button class="btn sm bad grow" data-act="del" data-id="${r.id}">🗑 ${tr('del')}</button></div>` : ''}</article>`;
}
function renderCatGrid() {
  const l = visibleRes(), P = CS.pack && packList().find(p => p.id === CS.pack);
  $('catCount').textContent = tr('found').replace('{n}', l.length);
  const ban = P ? `<div class="pack-ban card"><div><div class="eyebrow">📦 Пакет по теме</div><h3 style="margin:2px 0">${esc(P.topic)}</h3>
    <p class="muted" style="margin:0">${P.n} ${P.n % 10 === 1 && P.n % 100 !== 11 ? 'ресурс' : P.n % 10 >= 2 && P.n % 10 <= 4 && (P.n % 100 < 10 || P.n % 100 >= 20) ? 'ресурса' : 'ресурсов'} комплекта: ${[...new Set(packRes(P.id).map(r => fmtOf(r).icon + ' ' + (fmtOf(r)[S.lang] || fmtOf(r).ru)))].map(esc).join(' · ')}</p></div>
    <div class="row tight"><button class="btn ok" data-act="packdl">⬇ Весь пакет (.md)</button><button class="btn" data-act="packoff">✕ Все ресурсы</button></div></div>` : '';
  $('catGrid').innerHTML = ban + (l.length ? l.map(resCard).join('') : `<div class="empty">${tr('empty')}</div>`);
}
function packFilter(id) { CS.pack = id || ''; if (CUR !== 'cat') go('cat'); renderFilters(); renderCatGrid(); if (id) $('catGrid').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function packDownload(id) {
  const P = packList().find(p => p.id === id); if (!P) return;
  const md = packRes(id).map(r => resMd(r) || `# ${loc(r.t)}\n\n${loc(r.d)}\n\n_${fmtOf(r).ru}: откройте ресурс в каталоге или скачайте его отдельно._\n`).join('\n---\n\n');
  dl('paket-' + P.topic.replace(/[<>:"/\\|?*]/g, ' ').slice(0, 40).trim() + '.md', `# 📦 Пакет: ${P.topic}\n\n` + md, 'text/markdown;charset=utf-8');
}
function renderCat() {
  socLoadRatings();
  $('sort').innerHTML = [['new', 'sortNew'], ['old', 'sortOld'], ['az', 'sortAZ'], ['top', 'sortTop']].map(([v, k]) => `<option value="${v}" ${CS.sort === v ? 'selected' : ''}>${tr(k)}</option>`).join('');
  applyStatic(); renderFilters(); renderCatGrid();
  $('filters').classList.add('collapsed');
}
$('catSearch').oninput = e => { CS.q = e.target.value; renderCatGrid(); };
$('sort').onchange = e => { CS.sort = e.target.value; renderCatGrid(); };
$('addBtn').onclick = () => openForm();
$('filterToggle').onclick = () => $('filters').classList.toggle('collapsed');
$('filters').addEventListener('change', e => {
  if (e.target.name === 'packF') CS.pack = e.target.dataset.pack;
  else if (e.target.id === 'srcOnly') CS.srcOnly = e.target.checked;
  else if (e.target.id === 'favOnly') CS.favOnly = e.target.checked;
  else if (e.target.id === 'mineOnly') CS.mineOnly = e.target.checked;
  else if (e.target.id === 'pendOnly') CS.pendOnly = e.target.checked;
  else if (e.target.dataset.key) { const a = CS.f[e.target.dataset.key], v = e.target.value; CS.f[e.target.dataset.key] = e.target.checked ? [...a, v] : a.filter(x => x !== v); }
  renderCatGrid();
});
$('filters').addEventListener('click', e => { if (e.target.id === 'resetBtn') { CS.f = { disc: [], fmt: [], lvl: [] }; CS.pack = ''; CS.srcOnly = false; CS.favOnly = false; CS.mineOnly = false; CS.pendOnly = false; CS.q = ''; $('catSearch').value = ''; renderFilters(); renderCatGrid(); } });
$('catGrid').addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  if (b.dataset.act === 'pack') return packFilter(b.dataset.pack);
  if (b.dataset.act === 'packoff') return packFilter('');
  if (b.dataset.act === 'packdl') return packDownload(CS.pack);
  const id = +b.dataset.id, r = S.res.find(x => x.id === id); if (!r) return;
  const a = b.dataset.act;
  if (a === 'fav' && !ME) return authOpen('login', tr('a_need_fav'));
  if (a === 'fav') { S.favs = S.favs.includes(id) ? S.favs.filter(x => x !== id) : [...S.favs, id]; saveFavs(); renderCatGrid(); }
  if (a === 'view') openViewer(id);
  if (a === 'download') downloadRes(r);
  if (a === 'edit') openForm(id);
  if (a === 'del') confirmDel(id);
  if (a === 'approve' && isTeacher()) moderate(id, true);
  if (a === 'reject' && isTeacher()) moderate(id, false);
});

/* ---------- Добавление ресурса из других модулей ---------- */
function addResource(o) {
  const rec = Object.assign({ id: Date.now(), tags: [], updated: today(), url: '', author: UID }, o);
  if (CLOUD && !isTeacher()) { rec.status = 'pending'; setTimeout(() => toast('Материал отправлен на проверку преподавателю'), 2500); }   // сервер всё равно поставит «на проверке»
  S.res = [rec, ...S.res]; saveRes(); logAct('➕', 'Добавлен ресурс: ' + loc(rec.t)); return rec;
}

/* ---------- Скачивание ---------- */
function downloadRes(r) {
  if (r.url) { const a = document.createElement('a'); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; if (r.url.startsWith('data:')) a.download = r.fileName || 'resource'; document.body.appendChild(a); a.click(); a.remove(); return; }
  if (r.game && typeof gmHTML === 'function') return dl((loc(r.t) || 'igra').replace(/[<>:"/\\|?*]/g, ' ').replace(/\s+/g, ' ').slice(0, 60).trim() + '.html', gmHTML(r.game), 'text/html;charset=utf-8');
  const m = resMd(r); if (m) return dl((loc(r.t) || 'resource').slice(0, 60) + '.md', m, 'text/markdown;charset=utf-8');
  if (r.work) return dl('infographic.json', JSON.stringify({ app: 'infourok', v: 1, works: [r.work] }, null, 1), 'application/json');
  dl('passport-' + r.id + '.json', JSON.stringify(r, null, 1), 'application/json');
}
function resMd(r) {
  if (r.body || r.quiz || r.slides || r.lab) return figMd(`# ${loc(r.t)}\n\n${loc(r.d)}\n\n` +
    (r.slides ? r.slides.map((s, i) => `## Слайд ${i + 1}. ${s.h}\n\n${s.md || ''}\n${s.notes ? `\n> _Заметки докладчика:_ ${s.notes}\n` : ''}`).join('\n') + '\n' : '') +
    (r.lab ? '## Практикум\n\n' + r.lab.steps.map((s, i) => `### ${i + 1}. ${s.h}\n\n${s.md}\n`).join('\n') + '\n' : '') + `${r.body || ''}\n` +
    (r.sources && !/## Источники/.test(r.body || '') ? srcRefsMd(r.sources) : '') +
    (r.quiz ? '\n## Тест\n\n' + r.quiz.map((q, n) => `${n + 1}. ${q.q}\n${q.a.map((a, k) => `   ${'абвгде'[k]}) ${a}`).join('\n')}`).join('\n\n') + '\n\n## Ответы\n\n' + r.quiz.map((q, n) => `${n + 1} — ${'абвгде'[q.c]}${q.e ? ' (' + q.e + ')' : ''}`).join('\n') : ''));
  return '';
}

/* ---------- Упрощённая разметка конспектов ----------
   # / ## заголовки, - и 1. списки, ~~~ код, | таблицы |, > цитата, **жирный**, [текст](https://…), :::spoiler Заголовок … :::, :::fig имя — рисунок из FIGS */
const FIGS = window.FIGS || {};
const figMd = s => s.replace(/^:::fig\s+([\w-]+)$/gm, (a, k) => Object.hasOwn(FIGS, k) ? `_Рисунок: ${FIGS[k].cap}_` : a);   // в файле .md вместо рисунка — подпись
function md(src) {
  const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const L = String(src || '').replace(/\r/g, '').split('\n'); let h = '', list = null, para = [];
  const flush = () => { if (para.length) { h += `<p>${para.map(inl).join('<br>')}</p>`; para = []; } if (list) { h += `</${list}>`; list = null; } };
  for (let i = 0; i < L.length; i++) {
    const l = L[i], t = l.trim(); let m;
    if (t.startsWith('~~~')) { flush(); const code = []; while (++i < L.length && !L[i].trim().startsWith('~~~')) code.push(L[i]); h += `<pre class="code"><code>${esc(code.join('\n'))}</code></pre>`; continue; }
    if ((m = t.match(/^:::spoiler\s*(.*)$/))) { flush(); h += `<details class="spoiler"><summary>${inl(m[1] || x("Показать ответ"))}</summary>`; continue; }
    if ((m = t.match(/^:::fig\s+([\w-]+)$/)) && Object.hasOwn(FIGS, m[1])) { flush(); h += `<figure class="fig">${FIGS[m[1]].svg}<figcaption>${esc(FIGS[m[1]].cap)}</figcaption></figure>`; continue; }
    if (t === ':::') { flush(); h += '</details>'; continue; }
    if (t.startsWith('|')) {
      flush(); const rows = []; for (; i < L.length && L[i].trim().startsWith('|'); i++) rows.push(L[i].trim()); i--;
      const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const body = rows.filter((r, n) => !(n === 1 && /^\|[\s:|-]+\|$/.test(r)));
      h += `<div class="tbl"><table><thead><tr>${cells(body[0]).map(c => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${body.slice(1).map(r => `<tr>${cells(r).map(c => `<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; continue;
    }
    if ((m = t.match(/^(#{1,3})\s+(.*)$/))) { flush(); const n = m[1].length + 2; h += `<h${n}>${inl(m[2])}</h${n}>`; continue; }
    if ((m = t.match(/^>\s?(.*)$/))) { flush(); h += `<blockquote>${inl(m[1])}</blockquote>`; continue; }
    if ((m = t.match(/^[-*]\s+(.*)$/)) || (m = t.match(/^\d+\.\s+(.*)$/))) {
      const kind = /^\d/.test(t) ? 'ol' : 'ul'; if (para.length) { h += `<p>${para.map(inl).join('<br>')}</p>`; para = []; }
      if (list !== kind) { if (list) h += `</${list}>`; h += `<${kind}>`; list = kind; } h += `<li>${inl(m[1])}</li>`; continue;
    }
    if (!t) { flush(); continue; }
    if (list) { h += `</${list}>`; list = null; } para.push(t);
  }
  flush(); return h;
}

/* ---------- Интерактивный тест ---------- */
/* Настройки теста (r.quizCfg): shuffle — перемешать вопросы, shuffleOpts — варианты, time — минуты (0 — без ограничения), pass — проходной %.
   Перемешивается только порядок показа: номера вопросов и вариантов в форме остаются исходными, поэтому проверка не меняется. */
/* Текст вопроса: код между строками ~~~ показывается блоком, с переносами и отступами */
const qHTML = s => String(s == null ? '' : s).split(/^~~~[ \t]*\r?$/m).map((p, i) => i % 2 ? `<pre class="code"><code>${esc(p.replace(/^\r?\n|\r?\n$/g, ''))}</code></pre>` : esc(p.trim())).join('');
const shuffled = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
function quizHTML(r) {
  const best = (store.get('eh_quiz', {}) || {})[r.id], cfg = r.quizCfg || {}, idx = r.quiz.map((_, i) => i);
  const order = cfg.shuffle ? shuffled(idx) : idx;
  return `<form class="quiz" data-quiz="${r.id}" ${cfg.time ? `data-time="${+cfg.time}"` : ''}>${best != null ? `<div class="notice" style="margin-bottom:12px">🏆 ${x('Ваш лучший результат')}: <b>${best} / ${r.quiz.length}</b></div>` : ''}
    ${cfg.time || cfg.pass ? `<div class="quiz-meta">${cfg.time ? `<span>⏱ ${x('Время')}: <b data-quiz-clock>${cfg.time}:00</b></span><button type="button" class="btn sm" data-quiz-start>▶ ${x('Начать')}</button>` : ''}${cfg.pass ? `<span>${x('Проходной балл')}: <b>${cfg.pass}%</b></span>` : ''}</div>` : ''}
    <div class="quiz-body" ${cfg.time ? 'hidden' : ''}>
    ${order.map((n, pos) => { const q = r.quiz[n], opts = cfg.shuffleOpts ? shuffled(q.a.map((_, k) => k)) : q.a.map((_, k) => k);
      return `<fieldset class="qq" data-q="${n}"><legend><span class="qn">${pos + 1}</span><span class="qt">${qHTML(q.q)}</span></legend>
      ${opts.map(k => `<label><input type="radio" name="q${n}" value="${k}"> <span>${esc(q.a[k])}</span></label>`).join('')}<div class="qe hide"></div></fieldset>`; }).join('')}
    <div class="row tight" style="align-items:center"><button class="btn p" type="submit">✓ ${x('Проверить')}</button><button class="btn" type="button" data-quiz-reset>↺ ${x('Заново')}</button><b class="qres"></b></div></div></form>`;
}
/* Таймер теста: по истечении времени тест сдаётся автоматически, пропущенные вопросы считаются неверными */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-quiz-start]'); if (!b) return;
  const f = b.closest('form.quiz'), clock = f.querySelector('[data-quiz-clock]'), end = Date.now() + (+f.dataset.time) * 60000;
  f.querySelector('.quiz-body').hidden = false; b.remove();
  const tick = () => { if (!document.body.contains(f) || f.dataset.done) return; const left = Math.max(0, end - Date.now()), m = Math.floor(left / 60000), s2 = Math.floor(left % 60000 / 1000);
    clock.textContent = `${m}:${String(s2).padStart(2, '0')}`; clock.classList.toggle('late', left < 60000);
    if (left <= 0) { f.dataset.timeup = 1; toast(`⏱ ${x('Время вышло — тест сдан автоматически')}`); quizCheck(f); return; } setTimeout(tick, 500); };
  tick();
});
function quizCheck(form) {
  const r = S.res.find(x => x.id === +form.dataset.quiz) || CUR_ITEM; if (!r || !r.quiz) return;
  let ok = 0, miss = 0; const wrong = [];
  r.quiz.forEach((q, n) => {
    const fs = form.querySelector(`[data-q="${n}"]`), sel = form.querySelector(`[name=q${n}]:checked`), e = fs.querySelector('.qe');
    fs.classList.remove('ok', 'bad'); fs.querySelectorAll('label').forEach((l, k) => l.classList.toggle('right', k === q.c));
    if (!sel && form.dataset.timeup) { wrong.push(n); fs.classList.add('bad'); e.textContent = `✗ ${x('Нет ответа')}. ` + (q.e || ''); e.classList.remove('hide'); return; }
    if (!sel) { miss++; e.classList.add('hide'); return; }
    const good = +sel.value === q.c; if (good) ok++; else wrong.push(n);
    fs.classList.add(good ? 'ok' : 'bad'); e.textContent = (good ? `✓ ${x('Верно')}. ` : `✗ ${x('Неверно')}. `) + (q.e || ''); e.classList.remove('hide');
  });
  const res = form.querySelector('.qres'), pct = Math.round(ok / r.quiz.length * 100);
  const pass = (r.quizCfg || {}).pass;
  res.innerHTML = `${ok} / ${r.quiz.length} (${pct}%)${miss ? ` · ${x('без ответа')}: ${miss}` : ''} ${pass && !miss ? (pct >= pass ? `<span class="ok">· ${x('зачтено')} ✓</span>` : `<span class="bad">· ${x('не зачтено')} (${x('Проходной балл').toLowerCase()} ${pass}%)</span>`) : pct >= 70 ? '🎉' : ''}`;
  const rt = !miss && ((r.quizCfg || {}).routes || []).find(v => ok >= v.min), old = form.querySelector('.qroute'); if (old) old.remove();   // маршрут урока по числу верных ответов
  if (rt) res.parentElement.insertAdjacentHTML('afterend', `<div class="qroute py-msg ${esc(rt.k)}"><b>${esc(rt.t)} маршрут.</b> ${esc(rt.d)}</div>`);
  if (!miss) form.dataset.done = 1;
  if (!miss && typeof r.id === 'number') { const b = store.get('eh_quiz', {}) || {}; if (!(b[r.id] >= ok)) { b[r.id] = ok; store.set('eh_quiz', b); } logAct('📝', `Тест «${loc(r.t)}»: ${ok} из ${r.quiz.length}`); }
  if (!miss && typeof onQuizDone === 'function') onQuizDone(r, ok, wrong);
}
let CUR_ITEM = null;   // материал класса, открытый в просмотрщике (у него нет записи в каталоге)
$('modal').addEventListener('submit', e => { if (e.target.matches('.quiz')) { e.preventDefault(); quizCheck(e.target); } });
$('modal').addEventListener('click', e => { if (e.target.closest('[data-quiz-reset]')) { const f = e.target.closest('form'); f.reset(); delete f.dataset.done; delete f.dataset.timeup; f.querySelectorAll('.qq').forEach(x => { x.classList.remove('ok', 'bad'); x.querySelectorAll('label').forEach(l => l.classList.remove('right')); x.querySelector('.qe').classList.add('hide'); }); f.querySelector('.qres').textContent = ''; const rt = f.querySelector('.qroute'); if (rt) rt.remove(); } });

/* ---------- Просмотр ---------- */
/* Тип содержимого по ссылке: видеохостинги, файлы с сервера, документы */
function urlKind(u, fmt) {
  if (!u) return 'none';
  if (/(youtube\.com\/(watch|embed|shorts|live)|youtu\.be\/)/i.test(u)) return 'youtube';
  if (/rutube\.ru\/(video|play\/embed|shorts)\//i.test(u)) return 'rutube';
  if (/vimeo\.com\/(\d+|video\/\d+)/i.test(u)) return 'vimeo';
  if (/docs\.google\.com\/presentation\//i.test(u)) return 'gslides';
  if (/\.pdf($|[?#])/i.test(u) || /^data:application\/pdf/i.test(u)) return 'pdf';
  if (/\.(mp4|webm|ogv|mov|m4v)($|[?#])/i.test(u) || /^data:video\//i.test(u)) return 'video';
  if (/\.(mp3|ogg|wav|m4a)($|[?#])/i.test(u) || /^data:audio\//i.test(u)) return 'audio';
  if (/\.(png|jpe?g|gif|webp|svg)($|[?#])/i.test(u) || /^data:image\//i.test(u)) return 'image';
  if (/^https?:.*\.(pptx?|docx?|xlsx?)($|[?#])/i.test(u)) return 'office';
  if (/^https?:/i.test(u) && (fmt === 'trainer' || fmt === 'lab')) return 'iframe';
  return 'other';
}
function mediaKind(r) {
  if (r.slides || r.widget || r.lab || r.work) return 'rich';
  const k = urlKind(r.url || '', r.fmt);
  if (k !== 'none' && k !== 'other') return k;
  if (r.quiz && r.quiz.length) return 'quiz'; if (r.body) return 'body';
  return k;
}
const ytEmbed = u => { const m = u.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/); return m ? 'https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0&modestbranding=1&cc_load_policy=1&cc_lang_pref=' + (S.lang === 'en' ? 'en' : 'ru') + '&hl=' + S.lang : ''; };   // субтитры включены по умолчанию
const rtEmbed = u => { const m = u.match(/rutube\.ru\/(?:video|play\/embed|shorts)\/([\w]+)/i); return m ? 'https://rutube.ru/play/embed/' + m[1] : ''; };
const vmEmbed = u => { const m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i); return m ? 'https://player.vimeo.com/video/' + m[1] : ''; };
const gsEmbed = u => { const m = u.match(/presentation\/d\/([\w-]+)/); return m ? `https://docs.google.com/presentation/d/${m[1]}/embed?start=false&loop=false` : u; };
function addCleanup(fn) { const prev = modalCleanup; modalCleanup = () => { if (prev) prev(); fn(); }; }
/* Встроенное содержимое по ссылке (видео, документ, симулятор) */
/* vtt — текст субтитров WebVTT для загруженных видео (доступность) */
const vttTrack = (vtt, c = {}) => { if (!vtt) return ''; const src = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' })); addCleanup(() => URL.revokeObjectURL(src)); return `<track kind="subtitles" srclang="${esc(c.lang || 'ru')}" label="${esc(c.label || 'Субтитры')}" src="${src}" ${c.off ? '' : 'default'}>`; };
function embedHTML(u, fmt, title, vtt) {
  const k = urlKind(u, fmt), t = esc(title || ''), fr = (src, cls, extra) => `<div class="frame ${cls}"><iframe src="${esc(src)}" title="${t}" loading="lazy" allowfullscreen ${extra || ''}></iframe></div>`;
  if (k === 'youtube') return fr(ytEmbed(u), 'v', 'allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"');
  if (k === 'rutube') return fr(rtEmbed(u), 'v', 'allow="clipboard-write; autoplay; fullscreen"');
  if (k === 'vimeo') return fr(vmEmbed(u), 'v', 'allow="fullscreen; picture-in-picture"');
  if (k === 'gslides') return fr(gsEmbed(u), 'v');
  if (k === 'video') { let src = u; if (u.startsWith('data:')) { src = dataToBlobUrl(u); addCleanup(() => URL.revokeObjectURL(src)); } return `<div class="frame v vid"><video src="${esc(src)}" controls playsinline preload="metadata" crossorigin="anonymous">${vttTrack(vtt)}</video></div>`; }
  if (k === 'audio') return `<audio src="${esc(u)}" controls style="width:100%"></audio>`;
  if (k === 'pdf') { let src = u; if (u.startsWith('data:')) { src = dataToBlobUrl(u); addCleanup(() => URL.revokeObjectURL(src)); } return fr(src, 't'); }
  if (k === 'image') return `<img class="player" src="${esc(u)}" alt="${t}">`;
  if (k === 'office') return fr('https://view.officeapps.live.com/op/embed.aspx?src=' + encodeURIComponent(u), 'v');
  if (k === 'iframe') return fr(u, 't', 'allow="fullscreen" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"');
  return '';
}
function dataToBlobUrl(d) {
  const [h, b] = d.split(','), mime = (h.match(/:(.*?)[;,]/) || [])[1] || '', bin = atob(b), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([arr], { type: mime }));
}
/* Просмотрщик собирается из блоков: медиа → слайды → тренажёр → практикум → инфографика → конспект → тест */
function playerHTML(r) {
  const parts = [], u = r.url || '', t = loc(r.t), sec = (title, html) => `<section class="vsec">${title ? `<h3 class="vsec-h">${title}</h3>` : ''}${html}</section>`;
  const interactive = r.stops && r.stops.length && ['youtube', 'video'].includes(urlKind(u, r.fmt));
  const emb = (r.lab && r.lab.embed) || interactive ? '' : embedHTML(u, r.fmt, t, r.vtt);
  if (interactive) parts.push(`<div class="widget" data-w="ivp" data-rid="${esc(r.id)}"></div>`);   // видео с остановками-вопросами
  if (emb) parts.push(emb);
  if (r.slides && r.slides.length) parts.push(slidesHTML(r));
  if (r.widget) parts.push(`<div class="widget" data-w="${esc(r.widget)}" data-rid="${esc(r.id)}"><div class="cls-load">Загрузка тренажёра…</div></div>`);
  if (r.lab) parts.push(labHTML(r));
  if (r.game && typeof gmHTML === 'function') parts.push(`<div class="gc-frame-wrap"><iframe class="gc-frame" title="${esc(t)}" sandbox="allow-scripts" allow="fullscreen" srcdoc="${esc(gmHTML(r.game))}"></iframe></div><p class="hint" style="margin:6px 0 0">🎮 Игровой модуль. Скачайте его (⬇) одним HTML-файлом для учеников.</p>`);
  if (r.work) parts.push(`<div class="paper-wrap" style="background:var(--surface-2);padding:14px;border-radius:12px">${infPaperHTML(r.work, false)}</div>`);
  if (r.body) parts.push(sec(parts.length ? { video: `📝 ${x('Конспект к видео')}`, slides: '📝 Конспект', lab: '📝 Теория', trainer: `📝 ${x('Справка')}` }[r.fmt] || '📝 Конспект' : '', `<div class="md">${md(r.body)}</div>`));
  if (r.quiz && r.quiz.length) parts.push(sec(parts.length ? `✅ ${x('Проверьте себя')}` : '', quizHTML(r)));
  if (parts.length) return parts.join('');
  const k = urlKind(u, r.fmt);
  return `<div class="ph"><div><div style="font-size:3.5rem">${fmtOf(r).icon}</div><p class="muted">${tr(k === 'none' ? 'noFile' : 'noPreview')}</p>${k === 'none' ? '' : `<button class="btn ok" data-m="download" data-id="${r.id}">⬇ ${tr('download')}</button>`}</div></div>`;
}

/* ---------- Слайды презентации ---------- */
function slidesHTML(r) {
  const S2 = r.slides, n = S2.length;
  return `<div class="deck" data-deck tabindex="0" aria-label="Презентация, ${n} слайдов">
    <div class="deck-stage">${S2.map((s, i) => `<article class="slide ${i ? '' : 'on'} ${i ? '' : 'title'}" data-i="${i}">
      <div class="slide-in">${s.ic ? `<div class="slide-ic">${esc(s.ic)}</div>` : ''}<h2>${esc(s.h)}</h2><div class="md">${md(s.md || '')}</div></div>
      <div class="slide-foot"><span>${esc(t60(loc(r.t)))}</span><span>${i + 1} / ${n}</span></div></article>`).join('')}</div>
    <div class="deck-bar"><button class="btn sm" data-dk="prev" aria-label="Назад">‹</button><span class="deck-n">1 / ${n}</span><button class="btn sm" data-dk="next" aria-label="Вперёд">›</button>
      <div class="deck-prog"><i style="width:${100 / n}%"></i></div><button class="btn sm" data-dk="fs" title="Во весь экран">⛶</button></div>
    <div class="deck-thumbs">${S2.map((s, i) => `<button class="${i ? '' : 'on'}" data-dk-go="${i}" title="${esc(s.h)}"><b>${i + 1}</b><span>${esc(t60(s.h))}</span></button>`).join('')}</div></div>`;
}
const t60 = s => String(s || '').length > 60 ? String(s).slice(0, 57) + '…' : String(s || '');
function mountDeck(el) {
  const slides = el.querySelectorAll('.slide'), thumbs = el.querySelectorAll('[data-dk-go]'), n = slides.length; let i = 0;
  const show = k => { i = Math.max(0, Math.min(n - 1, k)); slides.forEach((s, j) => s.classList.toggle('on', j === i)); thumbs.forEach((b, j) => b.classList.toggle('on', j === i));
    el.querySelector('.deck-n').textContent = `${i + 1} / ${n}`; el.querySelector('.deck-prog i').style.width = ((i + 1) / n * 100) + '%'; const tb = thumbs[i]; if (tb) tb.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-dk]'), g = e.target.closest('[data-dk-go]');
    if (g) show(+g.dataset.dkGo);
    if (!b) return; const a = b.dataset.dk;
    if (a === 'prev') show(i - 1); if (a === 'next') show(i + 1);
    if (a === 'fs') { if (document.fullscreenElement) document.exitFullscreen(); else (el.requestFullscreen ? el.requestFullscreen() : null); }
  });
  el.querySelector('.deck-stage').addEventListener('click', e => { if (e.target.closest('a,button,summary,pre')) return; const r = e.currentTarget.getBoundingClientRect(); show(i + (e.clientX - r.left > r.width / 3 ? 1 : -1)); });
  const key = e => { if (!document.body.contains(el)) return; if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && document.fullscreenElement === el)) { e.preventDefault(); show(i + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(i - 1); } if (e.key === 'Home') show(0); if (e.key === 'End') show(n - 1); };
  document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
}

/* ---------- Практикум: шаги с автопроверкой ---------- */
const normAns = s => String(s || '').trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').replace(/,/g, '.');
function labState(r) { return (store.get('eh_lab', {}) || {})[r.id] || {}; }
function labSave(r, st) { const all = store.get('eh_lab', {}) || {}; all[r.id] = st; store.set('eh_lab', all); }
function labHTML(r) {
  const L = r.lab, st = labState(r), steps = L.steps || [], nChk = steps.filter(s => s.check).length, ok = steps.filter((s, i) => s.check && (st[i] || {}).ok).length;
  return `<div class="lab" data-lab="${esc(r.id)}">
    ${L.embed ? `<div class="lab-embed"><div class="frame t"><iframe src="${esc(L.embed)}" title="Симулятор" loading="lazy" allowfullscreen allow="fullscreen" sandbox="allow-scripts allow-same-origin allow-popups"></iframe></div><a class="lab-open" href="${esc(L.embed)}" target="_blank" rel="noopener">Открыть в новой вкладке ↗</a></div>` : ''}
    ${L.runner === 'js' ? `<div class="runner" data-w="jsrun" data-rid="${esc(r.id)}"></div>` : ''}
    <div class="lab-head"><div><b>🧪 Практикум: ${steps.length} шагов</b><small class="muted">${x('Выполняйте по порядку. Ответы проверяются автоматически и сохраняются.')}</small></div>
      <div class="lab-score"><div class="bar"><i style="width:${nChk ? ok / nChk * 100 : 0}%"></i></div><b data-lab-score>${ok} / ${nChk}</b></div></div>
    <ol class="lab-steps">${steps.map((s, i) => { const v = st[i] || {}, c = s.check;
      return `<li class="lstep ${v.ok ? 'ok' : ''}" data-step="${i}"><div class="lstep-n">${v.ok ? '✓' : i + 1}</div><div class="lstep-b"><h4>${esc(s.h)}</h4><div class="md">${md(s.md)}</div>
        ${c ? `<div class="lcheck">${c.t === 'choice' ? `<div class="lchoices">${c.o.map((o, k) => `<label><input type="radio" name="ls${r.id}-${i}" value="${k}" ${String(v.val) === String(k) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>`
          : `<input class="lans" placeholder="${c.t === 'num' ? 'Число' : 'Ответ'}" value="${esc(v.val == null ? '' : v.val)}" inputmode="${c.t === 'num' ? 'decimal' : 'text'}">`}
          <button class="btn sm p" data-lab-check="${i}">${x('Проверить')}</button><span class="lfb">${v.ok ? '✓ Верно' : ''}</span>
          ${(v.tries || 0) >= 2 && !v.ok ? `<button class="btn sm ghost" data-lab-show="${i}">${x('Показать ответ')}</button>` : ''}</div>` : ''}</div></li>`; }).join('')}</ol>
    <div class="card lab-report"><label class="f" for="lab-notes-${esc(r.id)}">${x('Выводы по практикуму')}</label><textarea id="lab-notes-${esc(r.id)}" data-lab-notes rows="3" placeholder="${x('Что получилось, какие были трудности, что поняли')}">${esc(st.notes || '')}</textarea>
      <div class="row tight" style="margin-top:8px"><button class="btn" data-lab-report>⬇ ${x('Скачать отчёт')}</button><button class="btn ghost" data-lab-reset>↺ ${x('Начать заново')}</button></div></div></div>`;
}
const ansText = c => c.t === 'choice' ? c.o[c.a] : c.t === 'text' ? c.a[0] : String(c.a).replace('.', ',');
function labCheck(el, r, i) {
  const s = r.lab.steps[i], c = s.check, st = labState(r), li = el.querySelector(`[data-step="${i}"]`);
  let val, ok = false;
  if (c.t === 'choice') { const x = li.querySelector('input:checked'); if (!x) return toast('Выберите вариант'); val = +x.value; ok = val === c.a; }
  else { val = li.querySelector('.lans').value.trim(); if (!val) return toast('Введите ответ');
    if (c.t === 'num') { const n = parseFloat(val.replace(',', '.').replace(/\s/g, '')); ok = isFinite(n) && Math.abs(n - c.a) <= (c.tol || 1e-9) + 1e-9; }
    else ok = c.a.some(a => normAns(a).replace(/\s/g, '') === normAns(val).replace(/\s/g, '')); }
  st[i] = { val, ok, tries: ((st[i] || {}).tries || 0) + (ok ? 0 : 1) }; labSave(r, st);
  const fb = li.querySelector('.lfb'); fb.textContent = ok ? '✓ Верно' : '✗ Пока неверно — проверьте расчёт'; fb.className = 'lfb ' + (ok ? 'ok' : 'bad');
  li.classList.toggle('ok', ok); li.querySelector('.lstep-n').textContent = ok ? '✓' : i + 1;
  if (!ok && st[i].tries >= 2 && !li.querySelector('[data-lab-show]')) fb.insertAdjacentHTML('afterend', `<button class="btn sm ghost" data-lab-show="${i}">${x('Показать ответ')}</button>`);
  const steps = r.lab.steps, nChk = steps.filter(x => x.check).length, done = steps.filter((x, k) => x.check && (st[k] || {}).ok).length;
  el.querySelector('[data-lab-score]').textContent = `${done} / ${nChk}`; el.querySelector('.lab-score .bar i').style.width = (done / nChk * 100) + '%';
  if (ok && done === nChk) { toast(`🎉 ${x('Практикум выполнен!')}`); logAct('🧪', `Практикум «${loc(r.t)}» выполнен`); onActivityDone(r, `${done}/${nChk}`); }
}
function labReport(r) {
  const st = labState(r), steps = r.lab.steps;
  const txt = `# Отчёт по практикуму: ${loc(r.t)}\n\n${ME ? `Выполнил(а): ${ME.name} (${ME.email})\n` : ''}Дата: ${new Date().toLocaleString('ru-RU')}\n\n` +
    steps.map((s, i) => { const v = st[i] || {}; return `## ${i + 1}. ${s.h}\n` + (s.check ? `Ответ: ${v.val == null ? '—' : s.check.t === 'choice' ? s.check.o[v.val] : v.val} ${v.ok ? '✓' : v.val != null ? '✗' : ''}\n` : ''); }).join('\n') +
    `\n## Итог\nВерно: ${steps.filter((s, i) => s.check && (st[i] || {}).ok).length} из ${steps.filter(s => s.check).length}\n\n## Выводы\n${st.notes || '—'}\n`;
  dl(`отчёт-${loc(r.t).slice(0, 40)}.md`, txt, 'text/markdown;charset=utf-8');
}
function mountLab(el, r) {
  el.addEventListener('click', e => {
    const c = e.target.closest('[data-lab-check]'); if (c) return labCheck(el, r, +c.dataset.labCheck);
    const sh = e.target.closest('[data-lab-show]'); if (sh) { const s = r.lab.steps[+sh.dataset.labShow]; sh.outerHTML = `<span class="lfb">Ответ: <b>${esc(ansText(s.check))}</b></span>`; return; }
    if (e.target.closest('[data-lab-report]')) return labReport(r);
    if (e.target.closest('[data-lab-reset]')) { labSave(r, {}); el.outerHTML = labHTML(r); const ne = document.querySelector(`.dialog [data-lab="${CSS.escape(String(r.id))}"]`); if (ne) { mountLab(ne, r); mountWidgets(ne, r); } }
  });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('lans')) { e.preventDefault(); labCheck(el, r, +e.target.closest('[data-step]').dataset.step); } });
  const notes = el.querySelector('[data-lab-notes]'); if (notes) notes.addEventListener('input', () => { const st = labState(r); st.notes = notes.value; labSave(r, st); });
}
/* Завершение теста/практикума, открытого из класса, — в прогресс ученика */
function onActivityDone(r, score, detail) {
  const ctx = OPEN_CTX; if (!ctx || typeof CLS === 'undefined' || !CLS.data || CLS.data.isOwner || ctx.cid !== CLS.data.cls.id) return;
  clsRun(() => CLA().setDone(ctx.cid, ctx.iid, true, score, detail), x("Результат отправлен преподавателю")).then(() => { if (CUR === 'cls') renderClass(true); });
}

/* ---------- Монтирование интерактивных блоков после открытия окна ---------- */
function mountWidgets(root, r) {
  root.querySelectorAll('[data-deck]').forEach(el => { if (!el.dataset.mounted) { el.dataset.mounted = 1; addCleanup(mountDeck(el)); } });
  root.querySelectorAll('[data-lab]').forEach(el => { if (!el.dataset.mounted) { el.dataset.mounted = 1; mountLab(el, r); } });
  root.querySelectorAll('[data-w]').forEach(el => {
    if (el.dataset.mounted) return; el.dataset.mounted = 1;
    const fn = WIDGETS[el.dataset.w]; if (!fn) { el.innerHTML = '<p class="muted">Тренажёр недоступен</p>'; return; }
    try { const c = fn(el, r); if (typeof c === 'function') addCleanup(c); } catch (e) { console.error(e); el.innerHTML = '<p class="muted">Не удалось запустить тренажёр</p>'; }
  });
}
const WIDGETS = {};

/* ===== Редактор и запуск JavaScript (песочница без доступа к сайту) ===== */
WIDGETS.jsrun = (el, r) => {
  const saved = (store.get('eh_code', {}) || {})[r.id];
  el.innerHTML = `<div class="run-head"><b>💻 Редактор JavaScript</b><small class="muted">Ctrl+Enter — запустить</small><span style="flex:1"></span><button class="btn sm p" data-run>▶ Запустить</button><button class="btn sm" data-run-reset title="Вернуть исходный код">↺</button></div>
    <textarea class="code-ed" spellcheck="false" rows="12" aria-label="Код">${esc(saved != null ? saved : r.lab.starter || '')}</textarea><pre class="run-out" aria-live="polite"><span class="muted">Здесь появится вывод console.log</span></pre>`;
  const ta = el.querySelector('textarea'), out = el.querySelector('.run-out'); let frame = null, tok = '', timer = 0;
  const line = (cls, text) => { out.insertAdjacentHTML('beforeend', `<span class="${cls}">${esc(text)}</span>\n`); out.scrollTop = out.scrollHeight; };
  const onMsg = e => { if (!frame || e.source !== frame.contentWindow || !e.data || e.data.tok !== tok) return;
    if (e.data.type === 'done') { clearTimeout(timer); line('muted', `— готово за ${e.data.ms} мс`); return; } line(e.data.type, e.data.text); };
  window.addEventListener('message', onMsg);
  const run = () => {
    const all = store.get('eh_code', {}) || {}; all[r.id] = ta.value; store.set('eh_code', all);
    if (frame) frame.remove(); clearTimeout(timer); out.textContent = ''; tok = Math.random().toString(36).slice(2);
    frame = document.createElement('iframe'); frame.setAttribute('sandbox', 'allow-scripts'); frame.style.display = 'none';
    const pre = 'const T=' + JSON.stringify(tok) + ',P=(t,a)=>parent.postMessage({tok:T,type:t,text:a.map(x=>typeof x==="object"?JSON.stringify(x,null,1):String(x)).join(" ")},"*");' +
      'console.log=(...a)=>P("log",a);console.info=console.log;console.table=console.log;console.warn=(...a)=>P("warn",a);console.error=(...a)=>P("err",a);' +
      'window.onerror=(m)=>{P("err",["❌ "+m]);parent.postMessage({tok:T,type:"done",ms:0},"*")};window.__t0=performance.now();';
    const body = '(async()=>{\n' + ta.value + '\n})().catch(e=>P("err",["❌ "+(e&&e.message||e)])).finally(()=>parent.postMessage({tok:T,type:"done",ms:Math.round(performance.now()-__t0)},"*"));';
    frame.srcdoc = '<script>' + pre + '<\/script><script>' + body.replace(/<\/script/gi, '<\\/script') + '<\/script>';
    document.body.appendChild(frame);
    timer = setTimeout(() => { if (frame) { frame.remove(); frame = null; line('err', '⏹ Остановлено: код выполнялся дольше 10 секунд'); } }, 10000);
  };
  el.querySelector('[data-run]').onclick = run;
  el.querySelector('[data-run-reset]').onclick = () => { ta.value = r.lab.starter || ''; };
  ta.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); }
    if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); }
  });
  return () => { window.removeEventListener('message', onMsg); clearTimeout(timer); if (frame) frame.remove(); };
};

/* ===== Визуализатор алгоритмов сортировки ===== */
WIDGETS.sortviz = el => {
  const ALG = { bubble: 'Пузырьком', insertion: 'Вставками', selection: 'Выбором', quick: 'Быстрая (Хоара/Ломуто)', merge: 'Слиянием', heap: 'Пирамидальная' };
  const NOTE = { bubble: 'Соседние элементы меняются местами; самый большой «всплывает» в конец. O(n²).', insertion: 'Очередной элемент вставляется в уже отсортированную левую часть. Быстра на почти отсортированных данных.',
    selection: 'Ищем минимум в неотсортированной части и ставим его в начало. Всегда n²/2 сравнений.', quick: 'Опорный элемент (последний) делит массив на меньшие и большие. В среднем O(n log n).',
    merge: 'Делим пополам, сортируем половины и сливаем. Всегда O(n log n), нужна доп. память.', heap: 'Строим кучу и много раз извлекаем максимум. O(n log n) без доп. памяти.' };
  el.innerHTML = `<div class="sv"><div class="sv-ctrl">
      <select data-sv="alg" aria-label="Алгоритм">${Object.entries(ALG).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <select data-sv="mode" aria-label="Исходный массив"><option value="rand">Случайный</option><option value="near">Почти отсортированный</option><option value="rev">Обратный порядок</option><option value="few">Много повторов</option></select>
      <label>Размер <input type="range" data-sv="n" min="8" max="80" value="32"></label><label>Скорость <input type="range" data-sv="speed" min="1" max="100" value="60"></label>
      <button class="btn sm" data-sv="shuffle">🔀 Новый массив</button><button class="btn sm" data-sv="step">⏭ Шаг</button><button class="btn sm p" data-sv="play">▶ Старт</button></div>
    <div class="sv-bars" aria-label="Массив"></div>
    <div class="sv-stats"><span>Сравнений: <b data-st="c">0</b></span><span>Обменов/записей: <b data-st="s">0</b></span><span>Шагов: <b data-st="k">0</b></span><span data-st="msg" class="muted"></span></div>
    <p class="sv-note muted"></p>
    <details class="spoiler"><summary>📊 Таблица результатов (заполняется сама)</summary><div class="tbl" style="margin:6px 0 10px"><table class="sv-log"><thead><tr><th>Алгоритм</th><th>Массив</th><th>n</th><th>Сравнений</th><th>Обменов</th></tr></thead><tbody></tbody></table></div></details></div>`;
  const $q = s => el.querySelector(s), bars = $q('.sv-bars');
  let a = [], base = [], gen = null, timer = 0, cmp = 0, sw = 0, k = 0, hl = {}, done = new Set(), running = false;
  const G = {
    *bubble(a) { for (let i = 0; i < a.length; i++) { let ch = false; for (let j = 0; j < a.length - 1 - i; j++) { yield { c: [j, j + 1] }; if (a[j] > a[j + 1]) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; ch = true; yield { s: [j, j + 1] }; } } yield { d: a.length - 1 - i }; if (!ch) break; } },
    *insertion(a) { for (let i = 1; i < a.length; i++) { let j = i; while (j > 0) { yield { c: [j - 1, j] }; if (a[j - 1] > a[j]) { [a[j - 1], a[j]] = [a[j], a[j - 1]]; yield { s: [j - 1, j] }; j--; } else break; } } },
    *selection(a) { for (let i = 0; i < a.length; i++) { let m = i; for (let j = i + 1; j < a.length; j++) { yield { c: [m, j] }; if (a[j] < a[m]) m = j; } if (m !== i) { [a[i], a[m]] = [a[m], a[i]]; yield { s: [i, m] }; } yield { d: i }; } },
    *quick(a) { function* q(lo, hi) { if (lo > hi) return; if (lo === hi) { yield { d: lo }; return; } const p = a[hi]; let i = lo;
      for (let j = lo; j < hi; j++) { yield { c: [j, hi] }; if (a[j] < p) { if (i !== j) { [a[i], a[j]] = [a[j], a[i]]; yield { s: [i, j] }; } i++; } }
      if (i !== hi) { [a[i], a[hi]] = [a[hi], a[i]]; yield { s: [i, hi] }; } yield { d: i }; yield* q(lo, i - 1); yield* q(i + 1, hi); } yield* q(0, a.length - 1); },
    *merge(a) { function* m(lo, hi) { if (hi <= lo) return; const mid = (lo + hi) >> 1; yield* m(lo, mid); yield* m(mid + 1, hi);
      const L = a.slice(lo, mid + 1), R = a.slice(mid + 1, hi + 1); let i = 0, j = 0, x = lo;
      while (i < L.length && j < R.length) { yield { c: [x, mid + 1 + j] }; a[x] = L[i] <= R[j] ? L[i++] : R[j++]; yield { w: x }; x++; }
      while (i < L.length) { a[x] = L[i++]; yield { w: x }; x++; } while (j < R.length) { a[x] = R[j++]; yield { w: x }; x++; } } yield* m(0, a.length - 1); },
    *heap(a) { const n = a.length; function* sift(i, size) { for (;;) { const l = 2 * i + 1, rr = l + 1; let m = i; if (l < size) { yield { c: [l, m] }; if (a[l] > a[m]) m = l; } if (rr < size) { yield { c: [rr, m] }; if (a[rr] > a[m]) m = rr; } if (m === i) return; [a[i], a[m]] = [a[m], a[i]]; yield { s: [i, m] }; i = m; } }
      for (let i = (n >> 1) - 1; i >= 0; i--) yield* sift(i, n); for (let e = n - 1; e > 0; e--) { [a[0], a[e]] = [a[e], a[0]]; yield { s: [0, e] }; yield { d: e }; yield* sift(0, e); } yield { d: 0 }; }
  };
  const draw = () => { const mx = Math.max(...a, 1);
    bars.innerHTML = a.map((v, i) => `<i class="${hl[i] || ''} ${done.has(i) ? 'dn' : ''}" style="height:${Math.max(3, v / mx * 100)}%" title="${v}"></i>`).join('');
    $q('[data-st=c]').textContent = cmp; $q('[data-st=s]').textContent = sw; $q('[data-st=k]').textContent = k; };
  const make = () => { const n = +$q('[data-sv=n]').value, mode = $q('[data-sv=mode]').value;
    a = Array.from({ length: n }, (_, i) => mode === 'few' ? 1 + Math.floor(Math.random() * 5) * 20 : i + 1);
    if (mode === 'rand') for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (mode === 'rev') a.reverse();
    if (mode === 'near') for (let t = 0; t < Math.max(1, n / 10); t++) { const i = Math.floor(Math.random() * (n - 1)); [a[i], a[i + 1]] = [a[i + 1], a[i]]; }
    if (mode === 'few') for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    base = a.slice(); reset(); };
  const reset = () => { stop(); a = base.slice(); gen = G[$q('[data-sv=alg]').value](a); cmp = sw = k = 0; hl = {}; done = new Set(); $q('[data-st=msg]').textContent = ''; $q('.sv-note').textContent = NOTE[$q('[data-sv=alg]').value]; draw(); };
  const step = () => { if (!gen) return false; const x = gen.next(); hl = {};
    if (x.done) { a.forEach((_, i) => done.add(i)); draw(); stop(); gen = null; $q('[data-st=msg]').textContent = '✓ Отсортировано';
      const alg = $q('[data-sv=alg]'), mode = $q('[data-sv=mode]');
      $q('.sv-log tbody').insertAdjacentHTML('afterbegin', `<tr><td>${alg.options[alg.selectedIndex].text}</td><td>${mode.options[mode.selectedIndex].text}</td><td>${a.length}</td><td>${cmp}</td><td>${sw}</td></tr>`); return false; }
    const o = x.value; k++;
    if (o.c) { cmp++; o.c.forEach(i => hl[i] = 'cmp'); } if (o.s) { sw++; o.s.forEach(i => hl[i] = 'swp'); } if (o.w != null) { sw++; hl[o.w] = 'swp'; } if (o.d != null) done.add(o.d);
    draw(); return true; };
  const delay = () => { const s = +$q('[data-sv=speed]').value; return Math.round(600 * Math.pow(1 - s / 101, 2.2)) + 2; };
  const tick = () => { const per = delay() < 4 ? 4 : 1; let ok = true; for (let i = 0; i < per && ok; i++) ok = step(); if (ok && running) timer = setTimeout(tick, delay()); };
  const stop = () => { running = false; clearTimeout(timer); const p = $q('[data-sv=play]'); if (p) p.textContent = '▶ Старт'; };
  el.addEventListener('click', e => { const b = e.target.closest('[data-sv]'); if (!b) return; const a2 = b.dataset.sv;
    if (a2 === 'shuffle') make(); if (a2 === 'step') { stop(); if (!gen) reset(); step(); }
    if (a2 === 'play') { if (running) return stop(); if (!gen) reset(); running = true; b.textContent = '⏸ Пауза'; tick(); } });
  el.addEventListener('change', e => { const s = e.target.dataset.sv; if (s === 'alg') reset(); if (s === 'mode' || s === 'n') make(); });
  make(); return stop;
};

/* ===== Линейная регрессия: перетаскиваемые точки и МНК ===== */
WIDGETS.regression = el => {
  el.innerHTML = `<div class="rg"><canvas width="640" height="360" aria-label="График регрессии"></canvas>
    <div class="rg-side"><div class="rg-mse"><small>Ошибка MSE</small><b data-rg="mse">—</b><small data-rg="best" class="muted"></small></div>
      <label class="f">Наклон k: <b data-rg="kv"></b></label><input type="range" data-rg="k" min="-2" max="3" step="0.05" value="0.5">
      <label class="f">Сдвиг b: <b data-rg="bv"></b></label><input type="range" data-rg="b" min="-3" max="5" step="0.05" value="0">
      <div class="row tight"><button class="btn sm p" data-rg="fit">🎯 МНК</button><button class="btn sm" data-rg="reset">↺</button><label style="display:flex;gap:6px;align-items:center;font-size:.85rem"><input type="checkbox" data-rg="res" checked> Остатки</label></div>
      <p class="muted" style="font-size:.84rem;margin:8px 0 0">Перетаскивайте точки. Клик по пустому месту добавляет точку, двойной клик по точке — удаляет.</p></div></div>`;
  const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), W = 640, H = 360, X0 = 44, Y0 = H - 34, SX = (W - 60) / 8, SY = (H - 50) / 8;
  const P0 = [[1, 1.2], [2, 1.9], [3, 3.4], [4, 3.8], [5, 5.1], [6, 5.7], [7, 6.4]]; let P = P0.map(p => p.slice()), drag = -1;
  const g = s => el.querySelector(`[data-rg="${s}"]`), px = x => X0 + x * SX, py = y => Y0 - y * SY, ix = v => (v - X0) / SX, iy = v => (Y0 - v) / SY;
  const mse = (k, b) => P.reduce((s, [x, y]) => s + (y - k * x - b) ** 2, 0) / Math.max(1, P.length);
  const fit = () => { const n = P.length, mx = P.reduce((s, p) => s + p[0], 0) / n, my = P.reduce((s, p) => s + p[1], 0) / n; let num = 0, den = 0;
    P.forEach(([x, y]) => { num += (x - mx) * (y - my); den += (x - mx) ** 2; }); const k = den ? num / den : 0; return [k, my - k * mx]; };
  const draw = () => { const k = +g('k').value, b = +g('b').value, css = getComputedStyle(el), ink = css.getPropertyValue('--ink') || '#222', line = css.getPropertyValue('--line') || '#ddd';
    ctx.clearRect(0, 0, W, H); ctx.font = '12px system-ui'; ctx.fillStyle = css.getPropertyValue('--muted') || '#888';
    for (let i = 0; i <= 8; i++) { ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px(i), py(0)); ctx.lineTo(px(i), py(8)); ctx.moveTo(px(0), py(i)); ctx.lineTo(px(8), py(i)); ctx.stroke(); ctx.fillText(i, px(i) - 3, Y0 + 16); if (i) ctx.fillText(i, X0 - 16, py(i) + 4); }
    if (g('res').checked) { ctx.strokeStyle = '#cc3b4a'; ctx.setLineDash([4, 3]); P.forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(px(x), py(y)); ctx.lineTo(px(x), py(k * x + b)); ctx.stroke(); }); ctx.setLineDash([]); }
    const [bk, bb] = fit(); ctx.strokeStyle = 'rgba(42,138,69,.45)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(px(0), py(bb)); ctx.lineTo(px(8), py(bk * 8 + bb)); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#df7424'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px(0), py(b)); ctx.lineTo(px(8), py(k * 8 + b)); ctx.stroke();
    P.forEach(([x, y], i) => { ctx.fillStyle = i === drag ? '#df7424' : '#3550b8'; ctx.beginPath(); ctx.arc(px(x), py(y), 7, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); });
    const m = mse(k, b), mb = mse(bk, bb); g('kv').textContent = k.toFixed(2); g('bv').textContent = b.toFixed(2); g('mse').textContent = m.toFixed(3);
    g('best').textContent = `минимум (МНК): ${mb.toFixed(3)}${m - mb < 0.005 ? ' — вы нашли лучшую прямую! 🎉' : ''}`; ctx.fillStyle = ink; };
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  const hit = ([x, y]) => P.findIndex(([a, b2]) => Math.hypot(px(a) - x, py(b2) - y) < 14);
  cv.addEventListener('pointerdown', e => { const p = pos(e), i = hit(p); if (i >= 0) { drag = i; cv.setPointerCapture(e.pointerId); } else if (P.length < 30) { P.push([Math.max(0, Math.min(8, ix(p[0]))), Math.max(0, Math.min(8, iy(p[1])))]); } draw(); });
  cv.addEventListener('pointermove', e => { if (drag < 0) return; const p = pos(e); P[drag] = [Math.max(0, Math.min(8, ix(p[0]))), Math.max(0, Math.min(8, iy(p[1])))]; draw(); });
  cv.addEventListener('pointerup', () => { drag = -1; draw(); });
  cv.addEventListener('dblclick', e => { const i = hit(pos(e)); if (i >= 0 && P.length > 2) { P.splice(i, 1); draw(); } });
  el.addEventListener('input', draw); el.addEventListener('change', draw);
  el.addEventListener('click', e => { const b = e.target.closest('[data-rg]'); if (!b) return;
    if (b.dataset.rg === 'fit') { const [k, bb] = fit(); g('k').value = k; g('b').value = bb; draw(); }
    if (b.dataset.rg === 'reset') { P = P0.map(p => p.slice()); g('k').value = 0.5; g('b').value = 0; draw(); } });
  draw();
};

/* ===== Решётка Пеннета ===== */
WIDGETS.punnett = el => {
  el.innerHTML = `<div class="pn"><div class="pn-in"><b>🧬 Калькулятор скрещивания</b>
    <div class="row tight" style="align-items:center"><input data-pn="a" value="AaBb" maxlength="6" aria-label="Генотип 1" style="width:110px;font-family:ui-monospace,monospace"><b>×</b><input data-pn="b" value="AaBb" maxlength="6" aria-label="Генотип 2" style="width:110px;font-family:ui-monospace,monospace">
    <span class="chips">${['Aa × Aa', 'Aa × aa', 'AA × aa', 'AaBb × AaBb', 'AaBb × aabb'].map(x => `<button class="chip" data-pn-pre="${x}">${x}</button>`).join('')}</span></div>
    <small class="muted">Пары аллелей одной буквой: заглавная — доминантный, строчная — рецессивный. До трёх генов.</small></div><div data-pn="out"></div></div>`;
  const out = el.querySelector('[data-pn=out]');
  const parse = s => { s = s.replace(/\s/g, ''); if (!/^([A-Za-z]{2}){1,3}$/.test(s)) return null; const g = []; for (let i = 0; i < s.length; i += 2) { if (s[i].toLowerCase() !== s[i + 1].toLowerCase()) return null; g.push([s[i], s[i + 1]]); } return g; };
  const gametes = g => g.reduce((acc, [x, y]) => acc.flatMap(p => [p + x, p + y]), ['']);
  const norm = s => s.split('').reduce((acc, c, i, arr) => i % 2 ? acc : acc + [c, arr[i + 1]].sort((p, q) => (p === p.toUpperCase() ? 0 : 1) - (q === q.toUpperCase() ? 0 : 1) || p.localeCompare(q)).join(''), '');
  const calc = () => {
    const A = parse(el.querySelector('[data-pn=a]').value), B = parse(el.querySelector('[data-pn=b]').value);
    if (!A || !B) return out.innerHTML = '<p class="err">Введите генотипы вида Aa, AaBb или AaBbCc.</p>';
    if (A.length !== B.length || A.some((p, i) => p[0].toLowerCase() !== B[i][0].toLowerCase())) return out.innerHTML = '<p class="err">У родителей должны быть одни и те же гены в одинаковом порядке.</p>';
    const ga = [...new Set(gametes(A))], gb = [...new Set(gametes(B))], ga2 = gametes(A), gb2 = gametes(B), geno = {}, pheno = {};
    ga2.forEach(x => gb2.forEach(y => { const z = norm([...x].map((c, i) => c + y[i]).join('')); geno[z] = (geno[z] || 0) + 1;
      const ph = [...x].map((c, i) => (c === c.toUpperCase() || y[i] === y[i].toUpperCase()) ? c.toUpperCase() + '_' : c.toLowerCase() + c.toLowerCase()).join(''); pheno[ph] = (pheno[ph] || 0) + 1; }));
    const tot = ga2.length * gb2.length, g2 = Object.entries(geno).sort((p, q) => q[1] - p[1]), p2 = Object.entries(pheno).sort((p, q) => q[1] - p[1]);
    const gcd = (x, y) => y ? gcd(y, x % y) : x, gp = p2.reduce((s, [, c]) => gcd(s, c), 0), gg = g2.reduce((s, [, c]) => gcd(s, c), 0);
    out.innerHTML = `<div class="pn-grid"><div class="tbl"><table class="pn-t"><tr><th>♀ \\ ♂</th>${gb.map(y => `<th>${y}</th>`).join('')}</tr>${ga.map(x => `<tr><th>${x}</th>${gb.map(y => `<td>${norm([...x].map((c, i) => c + y[i]).join(''))}</td>`).join('')}</tr>`).join('')}</table></div>
      <div><p><b>Расщепление по фенотипу:</b> ${p2.map(([, c]) => c / gp).join(' : ')}</p><ul>${p2.map(([k, c]) => `<li><span class="kbd">${k}</span> — ${c}/${tot} (${Math.round(c / tot * 1000) / 10}%)</li>`).join('')}</ul>
      <p><b>По генотипу:</b> ${g2.map(([, c]) => c / gg).join(' : ')}</p><ul>${g2.map(([k, c]) => `<li><span class="kbd">${k}</span> — ${c}/${tot}</li>`).join('')}</ul></div></div>`;
  };
  el.addEventListener('input', calc);
  el.addEventListener('click', e => { const b = e.target.closest('[data-pn-pre]'); if (!b) return; const [x, y] = b.dataset.pnPre.split(' × '); el.querySelector('[data-pn=a]').value = x; el.querySelector('[data-pn=b]').value = y; calc(); });
  calc();
};

/* ===== Тренажёр производных: генератор заданий + проверка выражения ===== */
function mathParse(src) {   // безопасный разбор выражения → функция f(x); без eval
  const s = String(src).replace(/\s+/g, '').replace(/[·×]/g, '*').replace(/−/g, '-').replace(/√/g, 'sqrt').replace(/²/g, '^2').replace(/³/g, '^3').replace(/ˣ/g, '^x').replace(/,/g, '.').toLowerCase();
  let i = 0; const F = { sin: Math.sin, cos: Math.cos, tg: Math.tan, tan: Math.tan, ctg: x => 1 / Math.tan(x), exp: Math.exp, ln: Math.log, log: Math.log, sqrt: Math.sqrt, abs: Math.abs, arcsin: Math.asin, arccos: Math.acos, arctg: Math.atan };
  const peek = () => s[i], eat = c => { if (s[i] === c) { i++; return true; } return false; }, fail = m => { throw new Error(m || 'Не удалось разобрать выражение'); };
  const startsAtom = () => /[0-9.(a-z]/.test(peek() || '');
  function expr() { let f = term(); for (;;) { if (eat('+')) { const a = f, b = term(); f = x => a(x) + b(x); } else if (eat('-')) { const a = f, b = term(); f = x => a(x) - b(x); } else return f; } }
  function term() { let f = unary(); for (;;) { if (eat('*')) { const a = f, b = unary(); f = x => a(x) * b(x); } else if (eat('/')) { const a = f, b = unary(); f = x => a(x) / b(x); } else if (startsAtom()) { const a = f, b = power(); f = x => a(x) * b(x); } else return f; } }
  function unary() { if (eat('-')) { const a = unary(); return x => -a(x); } if (eat('+')) return unary(); return power(); }
  function power() { const b = atom(); if (eat('^')) { const e = unary(); return x => Math.pow(b(x), e(x)); } return b; }
  function atom() {
    const m = s.slice(i).match(/^(\d+\.?\d*|\.\d+)/); if (m) { i += m[0].length; const v = +m[0]; return () => v; }
    if (eat('(')) { const f = expr(); if (!eat(')')) fail('Не хватает закрывающей скобки'); return f; }
    const w = s.slice(i).match(/^[a-z]+/); if (!w) fail();
    for (const name of Object.keys(F).sort((p, q) => q.length - p.length)) if (w[0].startsWith(name)) { i += name.length; const fn = F[name]; let ex = 1;
      if (eat('^')) { const m2 = s.slice(i).match(/^\d+/); if (!m2) fail(); ex = +m2[0]; i += m2[0].length; }
      const a = eat('(') ? (() => { const f = expr(); if (!eat(')')) fail('Не хватает закрывающей скобки'); return f; })() : power(); return x => Math.pow(fn(a(x)), ex); }
    if (eat('x')) return x => x; if (s.startsWith('pi', i)) { i += 2; return () => Math.PI; } if (eat('e')) return () => Math.E;
    fail('Неизвестное обозначение: ' + w[0]);
  }
  const f = expr(); if (i < s.length) fail('Лишний символ: ' + s[i]); return f;
}
WIDGETS.deriv = (el, r) => {
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), nz = (a, b) => { let v = 0; while (!v) v = R(a, b); return v; };
  const sup = n => String(n).split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c] || c).join('');
  const mono = (a, n) => n === 0 ? `${a}` : `${a === 1 ? '' : a === -1 ? '−' : a}x${n === 1 ? '' : sup(n)}`;
  const join = ts => ts.filter(Boolean).map((t, i) => i === 0 ? t : (t.startsWith('−') ? ' − ' + t.slice(1) : ' + ' + t)).join('').replace(/^-/, '−').replace(/(\s)-/g, '$1− ');
  const cf = a => a === 1 ? '' : a === -1 ? '−' : String(a).replace('-', '−');
  const T = [
    () => { const ts = [[nz(-5, 6), R(2, 4)], [nz(-6, 6), 1], [R(-9, 9), 0]]; return { f: join(ts.map(([a, n]) => a ? mono(a, n) : '')), d: x => ts.reduce((s, [a, n]) => s + (n ? a * n * Math.pow(x, n - 1) : 0), 0), a: join(ts.filter(([a, n]) => a && n).map(([a, n]) => mono(a * n, n - 1))), lvl: 1 }; },
    () => { const a = nz(-4, 5), b = R(1, 4); return { f: `${cf(a)}sin(${b === 1 ? '' : b}x)`, d: x => a * b * Math.cos(b * x), a: `${cf(a * b)}cos(${b === 1 ? '' : b}x)`, lvl: 2 }; },
    () => { const a = nz(-4, 5), b = R(1, 3); return { f: `${cf(a)}cos(${b === 1 ? '' : b}x)`, d: x => -a * b * Math.sin(b * x), a: `${cf(-a * b)}sin(${b === 1 ? '' : b}x)`, lvl: 2 }; },
    () => { const a = nz(-3, 4), b = nz(-3, 3); return { f: `${cf(a)}e^(${b === 1 ? '' : b === -1 ? '−' : b}x)`, d: x => a * b * Math.exp(b * x), a: `${cf(a * b)}e^(${b === 1 ? '' : b === -1 ? '−' : b}x)`, lvl: 2 }; },
    () => { const a = nz(-5, 6), c = nz(-3, 4); return { f: join([`${cf(a)}ln(x)`, mono(c, 2)]), d: x => a / x + 2 * c * x, a: join([`${a}/x`, mono(2 * c, 1)]), lvl: 2 }; },
    () => { const a = R(1, 4) * 2; return { f: `${cf(a)}√x`, d: x => a / (2 * Math.sqrt(x)), a: `${a / 2}/√x`, lvl: 2 }; },
    () => { const n = R(2, 3); return { f: `x${sup(n)}·eˣ`, d: x => (n * Math.pow(x, n - 1) + Math.pow(x, n)) * Math.exp(x), a: `(${n}x${n - 1 === 1 ? '' : sup(n - 1)} + x${sup(n)})·eˣ`, lvl: 3 }; },
    () => ({ f: 'x·sin(x)', d: x => Math.sin(x) + x * Math.cos(x), a: 'sin(x) + x·cos(x)', lvl: 3 }),
    () => { const b = R(2, 5), c = nz(-5, 5), n = R(2, 5); return { f: `(${b}x ${c < 0 ? '−' : '+'} ${Math.abs(c)})${sup(n)}`, d: x => n * b * Math.pow(b * x + c, n - 1), a: `${n * b}(${b}x ${c < 0 ? '−' : '+'} ${Math.abs(c)})${n - 1 === 1 ? '' : sup(n - 1)}`, lvl: 3 }; },
    () => { const b = R(2, 5); return { f: `ln(${b}x + 1)`, d: x => b / (b * x + 1), a: `${b}/(${b}x + 1)`, lvl: 3 }; },
    () => ({ f: 'sin²(x)', d: x => 2 * Math.sin(x) * Math.cos(x), a: '2sin(x)cos(x) = sin(2x)', lvl: 3 })
  ];
  const st = Object.assign({ ok: 0, all: 0, streak: 0, best: 0 }, (store.get('eh_deriv', null) || {}));
  let task = null, shown = false, tries = 0;
  el.innerHTML = `<div class="dv"><div class="dv-top"><span class="seg" role="tablist">${['Все', 'Многочлены', 'Функции', 'Произведение и сложная'].map((t, i) => `<button class="${i ? '' : 'on'}" data-dv-l="${i}">${t}</button>`).join('')}</span>
      <span class="dv-stat">Серия: <b data-dv="streak">0</b> · Лучшая: <b data-dv="best">0</b> · Верно: <b data-dv="score">0</b></span></div>
    <div class="dv-task"><small class="muted">Найдите производную:</small><div class="dv-f">f(x) = <span data-dv="f"></span></div></div>
    <div class="dv-ans"><span class="dv-lbl">f′(x) =</span><input data-dv="in" placeholder="например: 6x^2 − 2cos(x)" autocomplete="off" spellcheck="false"><button class="btn p" data-dv="check">${x('Проверить')}</button><button class="btn" data-dv="next">Следующее →</button></div>
    <div class="dv-prev muted" data-dv="prev"></div><div class="dv-fb" data-dv="fb"></div>
    <details class="spoiler"><summary>Как вводить ответ</summary><p style="margin:6px 0 10px;font-size:.88rem">Степень — <span class="kbd">x^3</span>, умножение можно не писать: <span class="kbd">3x^2</span>, <span class="kbd">2sin(x)</span>. Функции: sin, cos, tg, e^x или exp(x), ln, sqrt(x) или √x. Проверка сравнивает значения вашего выражения и правильного ответа в нескольких точках, поэтому подходит любая равносильная запись.</p></details></div>`;
  const q = s => el.querySelector(`[data-dv="${s}"]`); let lvl = 0;
  const upd = () => { q('streak').textContent = st.streak; q('best').textContent = st.best; q('score').textContent = `${st.ok}/${st.all}`; };
  const next = () => { const pool = T.map(g => g).filter(g => { const t = g(); return !lvl || t.lvl === lvl; }); task = pool[R(0, pool.length - 1)](); shown = false; tries = 0;
    q('f').textContent = task.f; q('in').value = ''; q('fb').innerHTML = ''; q('fb').className = 'dv-fb'; q('prev').textContent = ''; q('in').focus(); };
  const check = () => {
    const v = q('in').value.trim(); if (!v) return q('in').focus(); let fn;
    try { fn = mathParse(v); } catch (e) { q('fb').className = 'dv-fb bad'; q('fb').textContent = '⚠ ' + e.message; return; }
    const xs = [0.37, 0.81, 1.23, 1.77, 2.31], ok = xs.every(x => { const u = fn(x), d = task.d(x); return isFinite(u) && Math.abs(u - d) <= 1e-6 * (1 + Math.abs(d)); });
    if (!shown && tries === 0) { st.all++; if (ok) { st.ok++; st.streak++; st.best = Math.max(st.best, st.streak); } else st.streak = 0; store.set('eh_deriv', st); }
    tries++; upd();
    q('fb').className = 'dv-fb ' + (ok ? 'ok' : 'bad');
    q('fb').innerHTML = ok ? `✓ Верно! ${st.streak >= 5 && st.streak % 5 === 0 ? `🔥 Серия ${st.streak}!` : ''} Ответ: <b>${esc(task.a)}</b>` : `✗ Неверно. ${tries >= 2 ? `Правильный ответ: <b>${esc(task.a)}</b>` : 'Попробуйте ещё раз — проверьте коэффициенты и знаки.'}`;
    if (tries >= 2) shown = true;
    if (ok && st.streak === 5) onActivityDone(r, '5 подряд');
  };
  el.addEventListener('click', e => { const b = e.target.closest('[data-dv],[data-dv-l]'); if (!b) return;
    if (b.dataset.dvL != null) { lvl = +b.dataset.dvL; el.querySelectorAll('[data-dv-l]').forEach(x => x.classList.toggle('on', x === b)); return next(); }
    if (b.dataset.dv === 'check') check(); if (b.dataset.dv === 'next') next(); });
  q('in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
  q('in').addEventListener('input', () => { try { const v = q('in').value.trim(); if (!v) return q('prev').textContent = ''; mathParse(v); q('prev').textContent = '✓ выражение распознано'; } catch (e) { q('prev').textContent = '… ' + e.message; } });
  upd(); next();
};

/* ===== SQL-тренажёр: настоящая база SQLite в браузере (sql.js) ===== */
let SQLJS = null;
function loadSqlJs() {
  if (SQLJS) return SQLJS;
  const base = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/';
  SQLJS = new Promise((ok, no) => { const s = document.createElement('script'); s.src = base + 'sql-wasm.js'; s.onload = () => window.initSqlJs({ locateFile: f => base + f }).then(ok, no); s.onerror = () => no(new Error('Не удалось загрузить движок SQL (нет интернета?)')); document.head.appendChild(s); });
  SQLJS.catch(() => { SQLJS = null; }); return SQLJS;
}
const UNI_SQL = `CREATE TABLE groups (id INTEGER PRIMARY KEY, title TEXT, faculty TEXT);
CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT, group_id INTEGER REFERENCES groups(id), birth_year INTEGER);
CREATE TABLE courses (id INTEGER PRIMARY KEY, title TEXT, credits INTEGER);
CREATE TABLE grades (student_id INTEGER REFERENCES students(id), course_id INTEGER REFERENCES courses(id), grade INTEGER);
INSERT INTO groups VALUES (1,'ИС-21','ИТ'),(2,'ИС-22','ИТ'),(3,'ПМ-21','Математика'),(4,'ФИЗ-21','Физика');
INSERT INTO students VALUES (1,'Айгерим Садыкова',1,2004),(2,'Данияр Ахметов',1,2005),(3,'Алина Ким',1,2003),(4,'Ерлан Жумабаев',2,2005),(5,'Мария Иванова',2,2006),(6,'Арман Нурланов',2,2004),(7,'Сауле Беккали',3,2005),(8,'Тимур Ли',3,2003),(9,'Анна Петрова',3,2006),(10,'Нурсултан Омаров',4,2004),(11,'Дина Касымова',4,2005),(12,'Иван Смирнов',4,2006),(13,'Асель Токаева',1,2006),(14,'Олжас Серик',2,2005);
INSERT INTO courses VALUES (1,'Программирование',5),(2,'Базы данных',4),(3,'Математический анализ',6),(4,'Физика',3),(5,'Английский язык',2);
INSERT INTO grades VALUES (1,1,5),(1,2,5),(1,3,5),(2,1,4),(2,2,3),(2,3,4),(3,1,5),(3,2,4),(3,5,5),(4,1,3),(4,2,4),(4,4,3),(5,1,4),(5,2,5),(5,5,4),(6,1,5),(6,2,4),(6,3,3),(7,3,5),(7,1,4),(7,5,5),(8,3,4),(8,1,5),(8,4,4),(9,3,3),(9,5,4),(10,4,5),(10,3,4),(10,1,3),(11,4,4),(11,3,5),(11,5,5),(12,4,3),(12,1,4);`;
const SQL_TASKS = [
  ['Выведите имена всех студентов.', 'SELECT name FROM students;'],
  ['Студенты, родившиеся после 2004 года, — по алфавиту.', 'SELECT name FROM students WHERE birth_year > 2004 ORDER BY name;'],
  ['Названия курсов с числом кредитов от 4 до 6.', 'SELECT title FROM courses WHERE credits BETWEEN 4 AND 6;'],
  ['Студенты, чьё имя начинается на «А».', "SELECT name FROM students WHERE name LIKE 'А%';"],
  ['Сколько всего студентов? (одно число)', 'SELECT COUNT(*) FROM students;'],
  ['Средняя оценка по каждому курсу: id курса и среднее.', 'SELECT course_id, AVG(grade) FROM grades GROUP BY course_id;'],
  ['id курсов со средней оценкой выше 4.', 'SELECT course_id FROM grades GROUP BY course_id HAVING AVG(grade) > 4;'],
  ['Имя студента и название его группы.', 'SELECT s.name, g.title FROM students s JOIN groups g ON g.id = s.group_id;'],
  ['Имя студента, название курса и оценка.', 'SELECT s.name, c.title, gr.grade FROM grades gr JOIN students s ON s.id = gr.student_id JOIN courses c ON c.id = gr.course_id;'],
  ['Студенты, у которых нет ни одной оценки.', 'SELECT s.name FROM students s LEFT JOIN grades gr ON gr.student_id = s.id WHERE gr.student_id IS NULL;'],
  ['Число студентов на каждом факультете: факультет и количество.', 'SELECT g.faculty, COUNT(*) FROM students s JOIN groups g ON g.id = s.group_id GROUP BY g.faculty;'],
  ['Лучший студент: имя и средний балл (одна строка).', 'SELECT s.name, AVG(gr.grade) AS avg_grade FROM students s JOIN grades gr ON gr.student_id = s.id GROUP BY s.id, s.name ORDER BY avg_grade DESC LIMIT 1;']
];
WIDGETS.sql = (el, r) => {
  const st = Object.assign({ done: [], code: {}, cur: 0 }, store.get('eh_sql', null) || {});
  const save = () => store.set('eh_sql', st);
  el.innerHTML = `<div class="sq"><aside class="sq-tasks"><b>Задачи</b><ol>${SQL_TASKS.map((t, i) => `<li><button data-sq-t="${i}">${esc(t[0])}</button></li>`).join('')}</ol>
      <div class="sq-prog"><div class="bar"><i></i></div><small data-sq="prog"></small></div></aside>
    <div class="sq-main"><div class="sq-task"><b data-sq="num"></b> <span data-sq="text"></span></div>
      <textarea class="code-ed" data-sq="ed" rows="5" spellcheck="false" aria-label="SQL-запрос"></textarea>
      <div class="row tight" style="margin:8px 0"><button class="btn p" data-sq="run">▶ Выполнить</button><button class="btn ok" data-sq="check">✓ ${x('Проверить')}</button><button class="btn" data-sq="schema">🗂 Схема базы</button><button class="btn ghost" data-sq="sol">Показать решение</button><small class="muted" style="align-self:center">Ctrl+Enter — выполнить</small></div>
      <div data-sq="fb"></div><div class="sq-res" data-sq="res"><p class="muted">Загрузка базы данных…</p></div></div></div>`;
  const q = s => el.querySelector(`[data-sq="${s}"]`); let db = null, dead = false;
  const tableHTML = res => !res.length ? '<p class="muted">Запрос выполнен. Строк нет.</p>' : res.map(t => `<div class="tbl"><table><thead><tr>${t.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.values.slice(0, 200).map(row => `<tr>${row.map(v => `<td>${v == null ? '<i class="muted">NULL</i>' : esc(typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(4) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><small class="muted">Строк: ${t.values.length}</small>`).join('');
  const prog = () => { el.querySelectorAll('[data-sq-t]').forEach((b, i) => { b.classList.toggle('on', i === st.cur); b.classList.toggle('done', st.done.includes(i)); });
    q('prog').textContent = `Решено ${st.done.length} из ${SQL_TASKS.length}`; el.querySelector('.sq-prog i').style.width = (st.done.length / SQL_TASKS.length * 100) + '%'; };
  const pick = (i, init) => { if (!init) st.code[st.cur] = q('ed').value; st.cur = i; save(); q('num').textContent = `Задача ${i + 1}.`; q('text').textContent = SQL_TASKS[i][0];
    q('ed').value = st.code[i] || 'SELECT '; q('fb').innerHTML = ''; prog(); q('ed').focus(); };
  const exec = sql => db.exec(sql);
  const run = () => { if (!db) return; st.code[st.cur] = q('ed').value; save(); q('fb').innerHTML = '';
    try { q('res').innerHTML = tableHTML(exec(q('ed').value)); } catch (e) { q('res').innerHTML = `<p class="err">⚠ ${esc(e.message)}</p>`; } };
  const canon = (rows, ordered) => { const m = rows.map(rw => JSON.stringify(rw.map(v => typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v))); return ordered ? m : m.sort(); };
  const check = () => { if (!db) return; const ref = SQL_TASKS[st.cur][1], ordered = /order\s+by/i.test(ref);
    let mine, want; try { const x = exec(q('ed').value); mine = x.length ? x[x.length - 1].values : []; q('res').innerHTML = tableHTML(x); } catch (e) { q('fb').innerHTML = `<p class="err">⚠ ${esc(e.message)}</p>`; return; }
    want = exec(ref)[0].values; const ok = JSON.stringify(canon(mine, ordered)) === JSON.stringify(canon(want, ordered));
    if (ok && !st.done.includes(st.cur)) { st.done.push(st.cur); save(); if (st.done.length === SQL_TASKS.length) { toast('🎉 Все задачи решены!'); onActivityDone(r, `${SQL_TASKS.length}/${SQL_TASKS.length}`); } }
    q('fb').innerHTML = ok ? `<div class="notice ok">✓ Верно! Результат совпадает с эталоном.${st.cur < SQL_TASKS.length - 1 ? ' <button class="btn sm" data-sq="nextt">Следующая задача →</button>' : ''}</div>`
      : `<div class="notice warn">✗ Результат отличается: у вас ${mine.length} строк(и), ожидается ${want.length}. ${mine[0] && want[0] && mine[0].length !== want[0].length ? `Столбцов: ${mine[0].length}, нужно ${want[0].length}.` : 'Проверьте условия и соединения.'}</div>`;
    prog(); };
  el.addEventListener('click', e => { const t = e.target.closest('[data-sq-t]'); if (t) return pick(+t.dataset.sqT); const b = e.target.closest('[data-sq]'); if (!b) return; const a = b.dataset.sq;
    if (a === 'run') run(); if (a === 'check') check(); if (a === 'nextt') pick(st.cur + 1);
    if (a === 'sol') { q('ed').value = SQL_TASKS[st.cur][1]; q('fb').innerHTML = '<div class="notice">Эталонное решение подставлено. Разберите его и попробуйте написать по-своему.</div>'; }
    if (a === 'schema' && db) q('res').innerHTML = tableHTML(exec("SELECT name AS таблица, sql AS структура FROM sqlite_master WHERE type='table'")) + tableHTML(exec("SELECT 'students' AS таблица, COUNT(*) AS строк FROM students UNION ALL SELECT 'groups', COUNT(*) FROM groups UNION ALL SELECT 'courses', COUNT(*) FROM courses UNION ALL SELECT 'grades', COUNT(*) FROM grades")); });
  q('ed').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); } });
  pick(st.cur || 0, true);
  loadSqlJs().then(SQL => { if (dead) return; db = new SQL.Database(); db.run(UNI_SQL); q('res').innerHTML = '<p class="muted">База «Университет» загружена: 14 студентов, 4 группы, 5 курсов, 34 оценки. Напишите запрос и нажмите «Выполнить».</p>'; })
    .catch(e => { q('res').innerHTML = `<p class="err">⚠ ${esc(e.message)}</p>`; });
  return () => { dead = true; if (db) db.close(); };
};
let OPEN_CTX = null;   // { cid, iid } — ресурс открыт из класса: результат теста засчитывается в прогресс
function openViewer(id, ctx) {
  const r = typeof id === 'object' ? id : S.res.find(x => x.id === id); if (!r) return;
  if (modalCleanup) { modalCleanup(); modalCleanup = null; }      // закрываем ресурсы предыдущего окна (видео, слушатели)
  OPEN_CTX = ctx || null; if (typeof id !== 'object') CUR_ITEM = null;
  if (typeof r.id === 'number') store.set('eh_hist', [r.id, ...store.get('eh_hist', []).filter(x => x !== r.id)].slice(0, 12));   // «Недавно просмотренные»
  const L = S.lang, f = fmtOf(r);
  const sec = (h, txt) => txt ? `<section style="margin-bottom:16px"><h3>${h}</h3><p class="muted" style="white-space:pre-line;margin:0">${esc(txt)}</p></section>` : '';
  const row = (k, v) => `<div style="margin-bottom:10px"><small>${k}</small><div>${esc(v)}</div></div>`;
  const date = r.updated ? new Date(r.updated).toLocaleDateString({ ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' }[L], { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const lk = r.link && !(r.link.mod === 'vid' && !canVid()) ? `<button class="btn p" style="width:100%;margin-bottom:8px;--mod:var(--m-${r.link.mod === 'inf' ? 'inf' : r.link.mod === 'vid' ? 'vid' : 'ar'})" data-m="studio" data-id="${r.id}">✎ Открыть в студии</button>` : '';
  openModal(`${dlgHead(`${f.icon} ${esc(loc(r.t))}`)}<div class="dlg-body">${playerHTML(r)}
    <div style="display:grid;gap:22px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin-top:18px"><div style="grid-column:span 2;min-width:0">${sec(tr('desc'), loc(r.d))}${sec(tr('goal'), loc(r.g))}${sec(tr('instr'), loc(r.i))}${r.sources && r.sources.length && typeof srcRefsHTML === 'function' ? srcRefsHTML(r.sources, { title: r.srcMode === 'strict' ? '(материал создан только по ним)' : '' }) : ''}</div>
    <aside class="card" style="margin:0;background:var(--surface-2);box-shadow:none;height:fit-content">${row(tr('disc'), (TAX.disc[r.disc] || {})[L])}${row(tr('fmt'), f[L] || f.ru)}${row(tr('audience'), (TAX.lvl[r.lvl] || {})[L])}${row(tr('updated'), date)}
    <div style="margin-bottom:12px"><small>${tr('tagsL')}</small><div class="chips" style="gap:5px;margin-top:4px">${(r.tags || []).map(t => `<span class="tag">#${esc(t)}</span>`).join('')}</div></div>
    ${r.pack && r.pack.id && typeof r.id === 'number' && packRes(r.pack.id).length > 1 ? `<button class="btn" style="width:100%;margin-bottom:8px;--mod:var(--m-pack)" data-m="pack" data-id="${r.id}" title="Все ресурсы этого пакета в каталоге">📦 Весь пакет «${esc(t60(r.pack.topic))}» (${packRes(r.pack.id).length})</button>` : ''}
    ${lk}${ME && ME.role === 'teacher' && typeof r.id === 'number' ? `<button class="btn" style="width:100%;margin-bottom:8px" data-m="toclass" data-id="${r.id}">👥 Добавить в класс</button>` : ''}<button class="btn ok" style="width:100%" data-m="download" data-id="${r.id}">⬇ ${tr('download')}</button>
    ${S.admin && r.quiz && typeof r.id === 'number' ? `<button class="btn" style="width:100%;margin-top:8px" data-m="tb" data-id="${r.id}">📝 Открыть в конструкторе тестов</button>` : ''}
    ${isTeacher() && typeof r.id === 'number' ? `<button class="btn" style="width:100%;margin-top:8px" data-m="scorm" data-id="${r.id}" title="Пакет SCORM 1.2 для Moodle и других LMS">📦 SCORM для LMS</button>` : ''}
    ${/^https?:/i.test(r.url || '') ? `<p style="text-align:center;margin:10px 0 0"><a href="${esc(r.url)}" target="_blank" rel="noopener">${tr('openTab')}</a></p>` : ''}</aside></div>
    ${typeof r.id === 'number' ? '<div data-soc class="vsec"></div>' : ''}</div>`, true);
  mountWidgets($('modal').querySelector('.dialog'), r);
  socMount(r);
  if (OPEN_CTX && typeof markOpened === 'function') markOpened(OPEN_CTX);   // аналитика: ученик открыл материал класса
}
$('modal').addEventListener('click', e => {
  const b = e.target.closest('[data-m]'); if (!b) return;
  const id = +b.dataset.id, r = S.res.find(x => x.id === id) || (CUR_ITEM && String(CUR_ITEM.id) === b.dataset.id ? CUR_ITEM : null);
  if (b.dataset.m === 'download' && r) downloadRes(r);
  if (b.dataset.m === 'pack' && r && r.pack) { closeModal(); packFilter(r.pack.id); }
  if (b.dataset.m === 'toclass' && r) toClassDialog(r);
  if (b.dataset.m === 'scorm' && r) scormExport(r);
  if (b.dataset.m === 'tb' && r) testBuilder(r.id);
  if (b.dataset.m === 'del' && S.admin) { S.res = S.res.filter(x => x.id !== id); S.favs = S.favs.filter(x => x !== id); saveFavs(); saveRes(); closeModal(); renderCat(); toast(tr('deleted')); }
  if (b.dataset.m === 'studio' && r) openInStudio(r);
});
function openInStudio(r) {
  const k = r.link && r.link.mod; closeModal();
  if (k === 'inf' && r.work) { go('inf'); infOpen(clone(r.work), true); }
  else if (k === 'vid' && r.project) { vidAdopt(r.project); go('vid'); toast('Сценарий загружен в редактор'); }
  else if (k === 'ar') { arSelect(r.link.model); go('ar'); }
}
function confirmDel(id) {
  const r = S.res.find(x => x.id === id); if (!r) return;
  openModal(`<div class="dlg-body"><h2>${tr('delTitle')}</h2><p><b>${esc(loc(r.t))}</b></p><p class="muted">${tr('delText')}</p><div class="row tight" style="justify-content:flex-end"><button class="btn" data-close data-autofocus>${tr('cancel')}</button><button class="btn p" style="background:var(--bad);border-color:var(--bad)" data-m="del" data-id="${id}">${tr('del')}</button></div></div>`);
}

/* ---------- Форма добавления / редактирования ---------- */
function openForm(id) {
  const r = id ? S.res.find(x => x.id === id) : null;
  const fld = (fid, label, inner, req) => `<div class="field"><label class="f" for="${fid}">${label}${req ? ' *' : ''}</label>${inner}<div class="err hide" data-err="${fid}"></div></div>`;
  const text = (fid, label, val, req) => fld(fid, label, `<input id="${fid}" value="${esc(val || '')}">`, req);
  const area = (fid, label, val, rows, req) => fld(fid, label, `<textarea id="${fid}" rows="${rows}">${esc(val || '')}</textarea>`, req);
  const sel = (fid, key, label, val) => fld(fid, label, `<select id="${fid}">${Object.entries(TAX[key]).map(([k, l]) => `<option value="${k}" ${k === val ? 'selected' : ''}>${esc(l[S.lang] || l.ru)}</option>`).join('')}</select>`, true);
  openModal(`${dlgHead(tr(r ? 'formEdit' : 'formAdd'))}<form id="resForm" novalidate data-edit="${r ? r.id : ''}" class="dlg-body">
    ${text('f-tru', tr('fTitle') + ' (RU)', r && r.t.ru, true)}${text('f-tkk', tr('fTitle') + ' (KK)', r && r.t.kk)}${text('f-ten', tr('fTitle') + ' (EN)', r && r.t.en)}
    <div class="row">${sel('f-disc', 'disc', tr('disc'), r && r.disc)}${sel('f-fmt', 'fmt', tr('fmt'), r && r.fmt)}${sel('f-lvl', 'lvl', tr('lvl'), r && r.lvl)}</div>
    ${area('f-desc', tr('desc'), r && loc(r.d), 3, true)}${area('f-goal', tr('goal'), r && loc(r.g), 2)}${area('f-instr', tr('instr'), r && loc(r.i), 3)}
    ${text('f-tags', tr('fTags'), r && (r.tags || []).join(', '))}
    ${fld('f-url', tr('fUrl'), `<input id="f-url" type="url" placeholder="https://" value="${esc(r && r.url && !r.url.startsWith('data:') ? r.url : '')}">`)}
    ${fld('f-vtt', '♿ Субтитры к видеофайлу (.vtt или .srt)', `<input id="f-vtt" type="file" accept=".vtt,.srt,text/vtt">${r && r.vtt ? '<small>✓ Субтитры загружены — выберите файл, чтобы заменить</small>' : '<div class="hint">Субтитры делают видео доступным для слабослышащих и удобным без звука. У YouTube субтитры включаются автоматически.</div>'}`)}
    ${fld('f-stops', '🕹️ Интерактивные остановки (для видео YouTube и видеофайлов)', `<textarea id="f-stops" rows="3" spellcheck="false" placeholder="1:30 | Как изменится ток, если U увеличить вдвое? | -уменьшится | +увеличится вдвое | = I = U/R&#10;3:10 | ? Что было самым важным?">${esc(r ? stopsText(r.stops) : '')}</textarea><div class="hint">Каждая строка — остановка: время | вопрос | варианты (+ верный, − неверный) | = пояснение. Вопрос без вариантов — открытый, «?» в начале — рефлексия.</div>`)}
    ${fld('f-file', canUpload() ? 'Или загрузите файл на сервер: видео MP4/WebM, PDF, презентация PPTX, изображение (до 50 МБ)' : tr('fFile'), `<input id="f-file" type="file" accept="${MEDIA_ACCEPT}">${r && r.fileName ? `<small>${tr('curFile')}: ${esc(r.fileName)}</small>` : ''}`)}
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>${tr('cancel')}</button><button type="submit" class="btn p">${tr('save')}</button></div></form>`);
  $('f-tru').focus();
}
const readFile = f => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsDataURL(f); });
/* Загрузка файлов: в облаке — в Supabase Storage (бакет media, до 50 МБ), без облака — в браузер (до 1,5 МБ) */
const MEDIA_ACCEPT = 'video/mp4,video/webm,video/quicktime,audio/*,application/pdf,.pptx,.ppt,.docx,.doc,image/*';
const canUpload = () => CLOUD && !!ME;
const fileLimit = () => canUpload() ? 50 * 1024 * 1024 : 1.5 * 1024 * 1024;
const sizeErr = () => canUpload() ? 'Файл больше 50 МБ — сожмите видео или загрузите его на YouTube и вставьте ссылку' : tr('errSize');
async function uploadMedia(file) {
  if (!canUpload()) return readFile(file);
  const ext = (file.name.match(/\.[a-z0-9]{1,5}$/i) || [''])[0].toLowerCase();
  const base = file.name.replace(/\.[^.]+$/, '').normalize('NFKD').replace(/[^\w-]+/g, '_').replace(/_+/g, '_').slice(0, 50) || 'file';
  const path = `${UID}/${Date.now().toString(36)}-${base}${ext}`;
  const { error } = await sb.storage.from('media').upload(path, file, { contentType: file.type || undefined, cacheControl: '31536000', upsert: false });
  if (error) {
    if (/bucket not found/i.test(error.message)) throw new Error('Хранилище не настроено: выполните supabase/storage.sql в Supabase');
    if (/mime type|not supported/i.test(error.message)) throw new Error('Этот тип файла нельзя загрузить. Подходят: MP4/WebM, PDF, PPTX, DOCX, изображения');
    throw new Error(error.message);
  }
  return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
}
$('modal').addEventListener('submit', async e => {
  e.preventDefault(); if (e.target.id !== 'resForm') return;
  const m = $('modal'), val = i => m.querySelector('#' + i).value.trim();
  const ed = S.res.find(x => x.id === +e.target.dataset.edit), file = m.querySelector('#f-file').files[0], url = val('f-url'), errs = {};
  const t = { ru: val('f-tru'), kk: val('f-tkk'), en: val('f-ten') };
  if (!t.ru && !t.kk && !t.en) errs['f-tru'] = tr('errTitle');
  if (!val('f-desc')) errs['f-desc'] = tr('errReq');
  if (url && !/^https?:\/\/\S+$/i.test(url)) errs['f-url'] = tr('errUrl');
  else if (!url && !file && !(ed && (ed.url || ed.body || ed.work || ed.link || ed.slides || ed.lab || ed.widget || ed.quiz))) errs['f-url'] = tr('errSrc');
  if (file && file.size > fileLimit()) errs['f-file'] = sizeErr();
  m.querySelectorAll('[data-err]').forEach(p => { const x = errs[p.dataset.err]; p.textContent = x || ''; p.classList.toggle('hide', !x); });
  const first = Object.keys(errs)[0]; if (first) return m.querySelector('#' + first).focus();
  if (!S.admin) return;                                  // редактирование — только преподавателю
  const base = ed || { id: Date.now(), author: UID };
  const rec = Object.assign({}, base, { t, disc: val('f-disc'), fmt: val('f-fmt'), lvl: val('f-lvl'), d: setLoc(base.d, val('f-desc')), g: setLoc(base.g, val('f-goal')), i: setLoc(base.i, val('f-instr')),
    tags: val('f-tags').split(',').map(s => s.trim()).filter(Boolean), updated: today(), stops: parseStops(m.querySelector('#f-stops').value) });
  if (!rec.stops.length) delete rec.stops;
  const vf = m.querySelector('#f-vtt').files[0];
  if (vf) { let t = await vf.text(); if (!/^WEBVTT/.test(t.trim())) t = 'WEBVTT\n\n' + t.replace(/\r/g, '').replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, '$1.$2'); rec.vtt = t.slice(0, 200000); }   // SRT → WebVTT
  if (file) {
    const btn = e.target.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = `Загрузка ${(file.size / 1048576).toFixed(1)} МБ…`;
    try { rec.url = await uploadMedia(file); rec.fileName = file.name; }
    catch (er) { btn.disabled = false; btn.textContent = tr('save'); const p = m.querySelector('[data-err="f-file"]'); p.textContent = er.message; p.classList.remove('hide'); return; }
  } else if (url) { rec.url = url; rec.fileName = ''; }
  S.res = ed ? S.res.map(x => x.id === rec.id ? rec : x) : [rec, ...S.res];
  saveRes(); closeModal(); renderCat(); toast(tr(ed ? 'savedEdit' : 'savedNew'));
  logAct(ed ? '✎' : '➕', (ed ? 'Изменён ресурс: ' : 'Добавлен ресурс: ') + loc(rec.t));
});
