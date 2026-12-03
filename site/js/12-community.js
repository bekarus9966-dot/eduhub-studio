/* EduHub Studio · 10. СООБЩЕСТВО: модерация каталога, оценки и отзывы, вопросы к ресурсам, администрирование */
/* =========================================================
   10. СООБЩЕСТВО: модерация каталога, оценки и отзывы, вопросы к ресурсам, администрирование
   В облаке права проверяет сервер (supabase/platform-v5.sql), без облака — данные в браузере.
   ========================================================= */
const isTeacher = () => !!(ME && ME.role === 'teacher');
const resStatus = r => r.status || 'published';          // published | pending (на проверке) | rejected
const SOC = { ratings: [], loaded: false, loading: null };
/* Хранилище без облака */
const SOCL = {
  get(k) { return store.raw.get(k, []); }, put(k, v) { store.raw.set(k, v); },
  async ratings() { return this.get('eh_ratings'); },
  async rate(rid, stars, review) { const a = this.get('eh_ratings').filter(x => !(x.resource_id === rid && x.user_id === UID)); a.push({ resource_id: rid, user_id: UID, stars, review, author_name: ME.name, updated_at: nowIso() }); this.put('eh_ratings', a); },
  async unrate(rid) { this.put('eh_ratings', this.get('eh_ratings').filter(x => !(x.resource_id === rid && x.user_id === UID))); },
  async comments(rid) { return this.get('eh_comments').filter(c => c.resource_id === rid); },
  async addComment(rid, text, parent) { const a = this.get('eh_comments'); a.push({ id: newId(), resource_id: rid, user_id: UID, author_name: ME.name, author_role: isTeacher() ? 'teacher' : 'student', text, parent: parent || null, created_at: nowIso() }); this.put('eh_comments', a); },
  async delComment(id) { this.put('eh_comments', this.get('eh_comments').filter(c => c.id !== id && c.parent !== id)); }
};
/* Хранилище в облаке (имя автора и роль сервер подставляет сам) */
const SOCC = {
  async ratings() { return sq(sb.from('resource_ratings').select('*')); },
  async rate(rid, stars, review) { await sq(sb.from('resource_ratings').upsert({ resource_id: rid, user_id: UID, stars, review, updated_at: nowIso() })); },
  async unrate(rid) { await sq(sb.from('resource_ratings').delete().eq('resource_id', rid).eq('user_id', UID)); },
  async comments(rid) { return sq(sb.from('resource_comments').select('*').eq('resource_id', rid).order('created_at')); },
  async addComment(rid, text, parent) { await sq(sb.from('resource_comments').insert({ resource_id: rid, text, parent: parent || null })); },
  async delComment(id) { await sq(sb.from('resource_comments').delete().eq('id', id)); }
};
const SOA = () => CLOUD ? SOCC : SOCL;
async function socLoadRatings(force) {
  if (SOC.loaded && !force) return;
  if (SOC.loading) return SOC.loading;
  SOC.loading = SOA().ratings().then(r => { SOC.ratings = r || []; SOC.loaded = true; }).catch(() => { SOC.ratings = []; SOC.loaded = true; }).finally(() => { SOC.loading = null; });
  await SOC.loading; if (CUR === 'cat') renderCatGrid();
}
function rtOf(id) {
  const a = SOC.ratings.filter(x => +x.resource_id === +id), n = a.length;
  return { n, avg: n ? a.reduce((s, x) => s + x.stars, 0) / n : 0, list: a, mine: a.find(x => x.user_id === UID) };
}
const starsHTML = (avg, n) => n ? `<span class="stars" title="Средняя оценка преподавателей: ${avg.toFixed(1)} из 5 (${n})">${'★'.repeat(Math.round(avg))}${'☆'.repeat(5 - Math.round(avg))} <small>${avg.toFixed(1)} · ${n}</small></span>` : '';

/* --- Блок «Оценки и вопросы» в окне ресурса --- */
async function socMount(r) {
  const box = document.querySelector('.dialog [data-soc]'); if (!box || typeof r.id !== 'number') return;
  CUR_SOC_R = r;
  await socLoadRatings();
  const rt = rtOf(r.id), canRate = isTeacher(), canComment = !!ME;
  let comments = [], cErr = '';
  if (ME || !CLOUD) { try { comments = await SOA().comments(r.id); } catch (e) { cErr = clsMsg(e); } }
  if (!document.body.contains(box)) return;
  const roots = comments.filter(c => !c.parent), kids = id => comments.filter(c => c.parent === id);
  const cHTML = c => `<div class="cm ${c.author_role === 'teacher' ? 't' : ''}"><div class="cm-h"><b>${esc(c.author_name)}</b>${c.author_role === 'teacher' ? '<span class="tag">преподаватель</span>' : ''}<small class="muted">${fmtDate(c.created_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
      ${ME && (c.user_id === UID || isTeacher()) ? `<button class="linkbtn" data-cm-del="${esc(c.id)}">${x('удалить')}</button>` : ''}</div><p>${esc(c.text)}</p>
      ${kids(c.id).map(k => `<div class="cm reply ${k.author_role === 'teacher' ? 't' : ''}"><div class="cm-h"><b>${esc(k.author_name)}</b>${k.author_role === 'teacher' ? '<span class="tag">преподаватель</span>' : ''}<small class="muted">${fmtDate(k.created_at, { day: 'numeric', month: 'short' })}</small>${ME && (k.user_id === UID || isTeacher()) ? `<button class="linkbtn" data-cm-del="${esc(k.id)}">${x('удалить')}</button>` : ''}</div><p>${esc(k.text)}</p></div>`).join('')}
      ${canComment ? `<button class="linkbtn" data-cm-reply="${esc(c.id)}">${isTeacher() ? x("Ответить") : x("Уточнить")}</button>` : ''}</div>`;
  box.innerHTML = `<div class="soc">
    <section><h3>⭐ ${x('Оценки преподавателей')} ${rt.n ? `<small class="muted">${rt.avg.toFixed(1)} из 5 · ${rt.n}</small>` : ''}</h3>
      ${rt.list.filter(x => x.review).slice(0, 6).map(x => `<div class="rv"><span class="stars">${'★'.repeat(x.stars)}${'☆'.repeat(5 - x.stars)}</span> <b>${esc(x.author_name)}</b><p>${esc(x.review)}</p></div>`).join('') || (rt.n ? '' : `<p class="muted">${x('Пока нет оценок.')}</p>`)}
      ${canRate ? `<form class="rate-form" data-rate="${r.id}"><div class="rate-stars" role="radiogroup" aria-label="Ваша оценка">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-star="${i}" class="${rt.mine && rt.mine.stars >= i ? 'on' : ''}" aria-label="${i} из 5">★</button>`).join('')}</div>
        <textarea rows="2" maxlength="1000" placeholder="Отзыв для коллег: чем ресурс полезен, на каком этапе урока применять">${esc(rt.mine ? rt.mine.review : '')}</textarea>
        <div class="row tight"><button class="btn sm p" type="submit">${rt.mine ? 'Обновить оценку' : 'Оценить'}</button>${rt.mine ? '<button class="btn sm ghost" type="button" data-unrate>Убрать</button>' : ''}</div></form>` : `<p class="hint">${ME ? x("Оценивают ресурсы преподаватели.") : 'Войдите как преподаватель, чтобы оценить ресурс.'}</p>`}</section>
    <section><h3>💬 ${x('Вопросы и обсуждение')} <small class="muted">${comments.length || ''}</small></h3>
      ${cErr ? `<p class="err">${esc(cErr)}</p>` : ''}${!ME && CLOUD ? `<p class="muted">${x('Войдите, чтобы читать и задавать вопросы.')}</p>` : roots.map(cHTML).join('') || `<p class="muted">${x('Вопросов пока нет. Спросите первым.')}</p>`}
      ${canComment ? `<form class="cm-form" data-cm-form="${r.id}"><input type="hidden" name="parent"><div class="cm-to hide"></div><textarea rows="2" maxlength="2000" required placeholder="${isTeacher() ? 'Комментарий или ответ' : x("Ваш вопрос по материалу")}"></textarea><button class="btn sm p" type="submit">${x('Отправить')}</button></form>` : ''}</section></div>`;
  box.querySelectorAll('[data-star]').forEach(b => b.onclick = () => { const v = +b.dataset.star; box.querySelectorAll('[data-star]').forEach(x => x.classList.toggle('on', +x.dataset.star <= v)); box.querySelector('.rate-form').dataset.v = v; });
  const rf = box.querySelector('.rate-form');
  if (rf) rf.onsubmit = async e => { e.preventDefault(); const v = +(rf.dataset.v || (rt.mine && rt.mine.stars) || 0); if (!v) return toast('Выберите от 1 до 5 звёзд');
    if (await clsRun(() => SOA().rate(r.id, v, rf.querySelector('textarea').value.trim()), 'Спасибо за оценку') !== FAIL) { await socLoadRatings(true); logAct('⭐', `Оценка ресурса «${loc(r.t)}»: ${v}`); socMount(r); } };
  const ur = box.querySelector('[data-unrate]'); if (ur) ur.onclick = async () => { await clsRun(() => SOA().unrate(r.id)); await socLoadRatings(true); socMount(r); };
  const cf = box.querySelector('.cm-form');
  if (cf) cf.onsubmit = async e => { e.preventDefault(); const t = cf.querySelector('textarea').value.trim(); if (!t) return;
    if (await clsRun(() => SOA().addComment(r.id, t, cf.querySelector('[name=parent]').value || null)) !== FAIL) socMount(r); };
  if (box.dataset.bound) return; box.dataset.bound = 1;      // обработчик вешается один раз, элементы ищутся в момент клика
  box.addEventListener('click', async e => {
    const cf = box.querySelector('.cm-form');
    const rp = e.target.closest('[data-cm-reply]'); if (rp && cf) { cf.querySelector('[name=parent]').value = rp.dataset.cmReply; const to = cf.querySelector('.cm-to'); to.textContent = '↳ ответ на сообщение · '; to.insertAdjacentHTML('beforeend', '<button type="button" class="linkbtn">отменить</button>'); to.classList.remove('hide'); to.querySelector('button').onclick = () => { cf.querySelector('[name=parent]').value = ''; to.classList.add('hide'); }; cf.querySelector('textarea').focus(); }
    const d = e.target.closest('[data-cm-del]'); if (d) { await clsRun(() => SOA().delComment(d.dataset.cmDel)); socMount(r); }
  });
}

/* --- Портфолио и бейджи: всё, что ученик сделал на платформе --- */
function portfolioData() {
  const qb = store.get('eh_quiz', {}) || {}, labs = store.get('eh_lab', {}) || {}, dv = store.get('eh_deriv', null) || {}, sqlS = store.get('eh_sql', null) || {};
  const quizzes = Object.entries(qb).map(([id, best]) => { const r = S.res.find(x => x.id === +id); return r && r.quiz ? { r, best, total: r.quiz.length } : null; }).filter(Boolean);
  const labList = Object.entries(labs).map(([id, st]) => { const r = S.res.find(x => x.id === +id); if (!r || !r.lab) return null; const chk = r.lab.steps.filter(s => s.check).length, ok = r.lab.steps.filter((s, i) => s.check && (st[i] || {}).ok).length; return { r, ok, chk }; }).filter(Boolean);
  const acts = store.get('eh_act', []) || [], rated = SOC.ratings.filter(x => x.user_id === UID).length;
  const B = [
    ['🎯', x("Первый тест"), x("Пройдите любой тест до конца"), quizzes.length > 0],
    ['🏆', x("Отличник"), x("Ответьте верно на все вопросы теста"), quizzes.some(q => q.best === q.total)],
    ['📝', x("Знаток"), x("Пройдите 5 разных тестов"), quizzes.length >= 5],
    ['🧪', 'Практик', x("Выполните 3 практикума полностью"), labList.filter(l => l.ok === l.chk).length >= 3],
    ['🗄️', 'SQL-мастер', 'Решите все 12 задач SQL-тренажёра', (sqlS.done || []).length >= 12],
    ['🔥', x("Серия 10"), '10 верных производных подряд', (dv.best || 0) >= 10],
    ['📚', x("Читатель"), x("Откройте 8 разных ресурсов"), (store.get('eh_hist', []) || []).length >= 8],
    ['♥', x("Коллекционер"), x("Добавьте 5 ресурсов в избранное"), S.favs.length >= 5],
    ['✍️', 'Автор', 'Опубликуйте свой ресурс в каталоге', S.res.some(r => r.author === UID && resStatus(r) === 'published')],
    ['👥', x("В команде"), x("Вступите в класс или создайте его"), acts.some(a => /класс/i.test(a.t))]
  ].concat(isTeacher() ? [['⭐', x("Эксперт"), 'Оцените 3 ресурса для коллег', rated >= 3]] : []);
  return { quizzes, labList, dv, sqlS, B };
}
function portfolioHTML() {
  const P = portfolioData(), got = P.B.filter(b => b[3]).length;
  return `<div class="row tight" style="justify-content:space-between;align-items:center;margin-bottom:12px"><p class="muted" style="margin:0">${x('Достижения и результаты собираются автоматически.')}</p><button class="btn" data-port-print>⬇ ${x('Скачать портфолио')}</button></div>
    <div class="card"><h3>🏅 ${x('Бейджи')} <small class="muted">${got} / ${P.B.length}</small></h3><div class="badges">${P.B.map(([i, t, h, ok]) => `<div class="badge ${ok ? 'on' : ''}" title="${esc(h)}"><span>${i}</span><b>${t}</b><small>${ok ? x('получен') : esc(h)}</small></div>`).join('')}</div></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
      <div class="card"><h3>📝 ${x('Тесты')}</h3>${P.quizzes.length ? P.quizzes.map(q => `<div class="list-row" data-open="${q.r.id}"><span class="ico">✅</span><div style="min-width:0;flex:1"><b>${esc(loc(q.r.t))}</b><div class="bar" style="margin-top:6px"><i style="width:${q.best / q.total * 100}%"></i></div></div><b>${q.best}/${q.total}</b></div>`).join('') : `<p class="muted">${x('Тесты пока не пройдены.')}</p>`}</div>
      <div class="card"><h3>🧪 ${x('Практикумы')}</h3>${P.labList.length ? P.labList.map(l => `<div class="list-row" data-open="${l.r.id}"><span class="ico">🧪</span><div style="min-width:0;flex:1"><b>${esc(loc(l.r.t))}</b><div class="bar" style="margin-top:6px"><i style="width:${l.ok / l.chk * 100}%"></i></div></div><b>${l.ok}/${l.chk}</b></div>`).join('') : `<p class="muted">${x('Практикумы пока не начаты.')}</p>`}
        <h3 style="margin-top:14px">🕹️ ${x('Тренажёры')}</h3><p style="margin:0">SQL: решено <b>${(P.sqlS.done || []).length}</b> из 12 · Производные: верно <b>${P.dv.ok || 0}</b>, лучшая серия <b>${P.dv.best || 0}</b></p></div></div>`;
}
function portfolioExport() {
  const P = portfolioData();
  const src = `# Портфолио: ${ME.name}\n\n${ME.email}${ME.org ? ' · ' + ME.org : ''} · ${new Date().toLocaleDateString('ru-RU')}\n\n## ${x('Бейджи')}\n${P.B.filter(b => b[3]).map(b => `- ${b[0]} **${b[1]}** — ${b[2]}`).join('\n') || '—'}\n\n## ${x('Тесты')}\n| Тест | Лучший результат |\n|---|---|\n${P.quizzes.map(q => `| ${loc(q.r.t)} | ${q.best} из ${q.total} |`).join('\n') || '| — | — |'}\n\n## ${x('Практикумы')}\n| Практикум | Выполнено шагов |\n|---|---|\n${P.labList.map(l => `| ${loc(l.r.t)} | ${l.ok} из ${l.chk} |`).join('\n') || '| — | — |'}\n\n## ${x('Тренажёры')}\n- SQL: решено ${(P.sqlS.done || []).length} из 12\n- Производные: верно ${P.dv.ok || 0}, лучшая серия ${P.dv.best || 0}\n`;
  dl(`портфолио-${ME.name}.html`, mdHtml('Портфолио ' + ME.name, src), 'text/html;charset=utf-8');
}

/* --- Модерация: учитель одобряет или отклоняет материалы студентов --- */
function moderate(id, ok) {
  const r = S.res.find(x => x.id === id); if (!r) return;
  const apply = note => { r.status = ok ? 'published' : 'rejected'; r.modNote = note || ''; r.updated = today(); saveRes(); renderCat(); toast(ok ? 'Опубликовано в каталоге' : 'Отклонено — автор увидит причину'); logAct(ok ? '✅' : '⛔', (ok ? 'Одобрен ресурс: ' : 'Отклонён ресурс: ') + loc(r.t)); };
  if (ok) return apply('');
  openModal(`${dlgHead('Отклонить материал')}<form class="dlg-body" id="modForm"><p><b>${esc(loc(r.t))}</b></p><div class="field"><label class="f" for="mod-note">Что исправить (увидит автор)</label><textarea id="mod-note" rows="3" required placeholder="Например: нет образовательной цели, ссылка не открывается"></textarea></div>
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>${tr('cancel')}</button><button class="btn p" type="submit">Отклонить</button></div></form>`);
  $('mod-note').focus(); $('modForm').onsubmit = e => { e.preventDefault(); const n = $('mod-note').value.trim(); if (!n) return $('mod-note').focus(); closeModal(); apply(n); };
}

/* --- Администрирование: заявки на роль преподавателя и пользователи (только в облаке) --- */
async function adminView() {
  const box = $('adminBox'); if (!box) return;
  const { data, error } = await sb.from('profiles').select('id,name,email,role,requested_role,created_at,last_login').order('created_at', { ascending: false });
  if (!document.body.contains(box)) return;
  if (error) { box.innerHTML = `<p class="err">${esc(error.message)}. Выполните supabase/platform-v5.sql.</p>`; return; }
  const req = data.filter(u => u.requested_role === 'teacher' && u.role === 'student'), RL = { student: 'Студент', teacher: 'Преподаватель', admin: 'Администратор' };
  const pend = S.res.filter(r => resStatus(r) === 'pending');
  box.innerHTML = `<div class="grid s" style="margin-bottom:16px"><div class="stat"><i>👥</i><b>${data.length}</b><span>пользователей</span></div><div class="stat"><i>👨‍🏫</i><b>${data.filter(u => u.role !== 'student').length}</b><span>преподавателей</span></div>
      <div class="stat"><i>📝</i><b>${req.length}</b><span>заявок</span></div><div class="stat"><i>⏳</i><b>${pend.length}</b><span>на модерации</span></div></div>
    <div class="card"><h3>Заявки на роль преподавателя</h3>${req.length ? req.map(u => `<div class="mem">${avatarHTML({ name: u.name, color: '#3550b8' })}<div class="grow"><b>${esc(u.name)}</b><small class="muted">${esc(u.email)} · зарегистрирован ${fmtDate(u.created_at)}</small></div>
      <button class="btn sm p" data-adm-ok="${u.id}">Одобрить</button><button class="btn sm bad" data-adm-no="${u.id}">Отклонить</button></div>`).join('') : '<p class="muted">Новых заявок нет.</p>'}</div>
    ${pend.length ? `<div class="card"><h3>Материалы на модерации</h3><p class="muted">Их также видно в каталоге с фильтром «На проверке».</p><button class="btn sm" data-adm-mod>Открыть в каталоге →</button></div>` : ''}
    <div class="card"><h3>Все пользователи</h3><input type="search" id="admQ" placeholder="Поиск по имени или почте" style="margin-bottom:10px">
      <div class="tbl-wrap"><table class="sb" style="min-width:560px"><thead><tr><th>Имя</th><th>Почта</th><th>Роль</th><th>Последний вход</th></tr></thead><tbody>${data.map(u => `<tr data-adm-row="${esc((u.name + ' ' + u.email).toLowerCase())}"><td style="padding:8px">${esc(u.name)}</td><td style="padding:8px">${esc(u.email)}</td>
        <td><select data-adm-role="${u.id}" ${u.id === UID ? 'disabled title="Свою роль менять нельзя"' : ''}>${Object.entries(RL).map(([k, l]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select></td><td style="padding:8px">${u.last_login ? fmtDate(u.last_login) : '—'}</td></tr>`).join('')}</tbody></table></div></div>`;
  const setRole = async (id, patch, msg) => { const { error: er } = await sb.from('profiles').update(patch).eq('id', id); if (er) toast('⚠ ' + er.message); else { toast(msg); logAct('🛡️', msg); adminView(); } };
  box.onclick = e => { const a = e.target.closest('[data-adm-ok]'), n = e.target.closest('[data-adm-no]');
    if (a) setRole(a.dataset.admOk, { role: 'teacher' }, 'Роль преподавателя выдана'); if (n) setRole(n.dataset.admNo, { requested_role: null }, 'Заявка отклонена');
    if (e.target.closest('[data-adm-mod]')) { CS.pendOnly = true; go('cat'); } };
  box.onchange = e => { const s = e.target.closest('[data-adm-role]'); if (s) setRole(s.dataset.admRole, { role: s.value }, 'Роль изменена'); };
  $('admQ').oninput = e => { const q = e.target.value.trim().toLowerCase(); box.querySelectorAll('[data-adm-row]').forEach(tr2 => tr2.hidden = q && !tr2.dataset.admRow.includes(q)); };
}
