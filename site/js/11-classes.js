/* EduHub Studio · 9. КЛАССЫ И КУРСЫ — личный каталог ЦОР */
/* =========================================================
   9. КЛАССЫ И КУРСЫ — личный каталог ЦОР
   Преподаватель создаёт класс, приглашает учеников (по почте или коду),
   добавляет материалы из каталога или свои, задаёт сроки и видит прогресс.
   Данные: в облаке — таблицы Supabase (supabase/classes.sql), без облака — localStorage.
   ========================================================= */
const CLS_COLORS = ['#3550b8', '#0e8a7d', '#7357d9', '#df7424', '#c2417a', '#2c6bdc', '#3d7d3a', '#9c4dcc'];
const genCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(8)); return [...b].map(x => A[x % A.length]).join(''); };
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2));
const nowIso = () => new Date().toISOString();
class ClsError extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }
const clsCode = m => /user not found/i.test(m) ? 'notfound' : /class not found/i.test(m) ? 'badcode' : /own class/i.test(m) ? 'own'
  : /does not exist|could not find the (table|function)|schema cache/i.test(m) ? 'nosql' : /not class owner|row-level|permission|not authenticated/i.test(m) ? 'denied' : 'other';
const CLS_ERR = { notfound: 'Пользователь с такой почтой не найден. Попросите ученика сначала зарегистрироваться или дайте ему код класса.',
  badcode: 'Класс с таким кодом не найден. Проверьте код.', own: 'Это ваш собственный класс.', denied: 'Недостаточно прав для этого действия.',
  gone: 'Класс не найден или вы больше не его участник.', nosql: 'Эта функция ещё не настроена в Supabase: выполните SQL-скрипты из папки supabase (classes.sql, platform-v5.sql) в SQL Editor.', other: 'Не удалось выполнить действие' };
const clsMsg = e => (e && CLS_ERR[e.code]) ? CLS_ERR[e.code] + (e.code === 'other' && e.message ? ': ' + e.message : '') : (e && e.message) || CLS_ERR.other;

/* --- Локальное хранилище (без облака): все пользователи этого браузера --- */
const CLL = {
  db() { return store.raw.get('eh_cls', { classes: [], members: [], items: [], progress: [] }); },
  save(d) { store.raw.set('eh_cls', d); },
  user(id) { const u = getUsers().find(x => x.id === id); return u ? { id: u.id, name: u.name, email: u.email, color: u.color } : { id, name: '—', email: '' }; },
  own(d, cid) { const c = d.classes.find(x => x.id === cid); if (!c || c.owner !== UID) throw new ClsError('denied'); return c; },
  isMem(d, cid) { return d.members.some(m => m.class_id === cid && m.user_id === UID); },
  async list() {
    const d = this.db();
    return d.classes.filter(c => c.owner === UID || this.isMem(d, c.id)).map(c => Object.assign({}, c,
      { nMembers: d.members.filter(m => m.class_id === c.id).length, nItems: d.items.filter(i => i.class_id === c.id).length, ownerName: this.user(c.owner).name }));
  },
  async create(o) {
    if (!ME || ME.role !== 'teacher') throw new ClsError('denied');
    const d = this.db(), c = { id: newId(), owner: UID, name: o.name, description: o.description || '', color: o.color || CLS_COLORS[0], code: genCode(), created_at: nowIso() };
    d.classes.push(c); this.save(d); return c;
  },
  async update(cid, patch) { const d = this.db(); Object.assign(this.own(d, cid), patch); this.save(d); },
  async remove(cid) { const d = this.db(); this.own(d, cid); d.classes = d.classes.filter(c => c.id !== cid); ['members', 'items', 'progress'].forEach(k => d[k] = d[k].filter(x => x.class_id !== cid)); this.save(d); },
  async get(cid) {
    const d = this.db(), c = d.classes.find(x => x.id === cid); if (!c) throw new ClsError('gone');
    const isOwner = c.owner === UID; if (!isOwner && !this.isMem(d, cid)) throw new ClsError('gone');
    return { cls: Object.assign({}, c, { ownerName: this.user(c.owner).name }), isOwner,
      items: d.items.filter(i => i.class_id === cid).sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at)),
      members: isOwner ? d.members.filter(m => m.class_id === cid).map(m => Object.assign({ joined_at: m.joined_at, user_id: m.user_id }, this.user(m.user_id))) : [],
      progress: d.progress.filter(p => p.class_id === cid && (isOwner || p.user_id === UID)),
      subs: (d.subs || []).filter(s => s.class_id === cid && (isOwner || s.user_id === UID)) };
  },
  /* Задания: ученик сдаёт ответ (оценку ставить не может), учитель оценивает (ответ не меняет) */
  async submit(cid, iid, o) {
    const d = this.db(); if (!this.isMem(d, cid)) throw new ClsError('denied'); d.subs = d.subs || [];
    const old = d.subs.find(s => s.item_id === iid && s.user_id === UID) || {};
    d.subs = d.subs.filter(s => !(s.item_id === iid && s.user_id === UID));
    d.subs.push(Object.assign({}, old, { item_id: iid, class_id: cid, user_id: UID, answer: o.answer || '', file_url: o.file_url || null, file_name: o.file_name || null, submitted_at: nowIso() })); this.save(d);
  },
  async grade(cid, iid, uid, o) {
    const d = this.db(); this.own(d, cid); const s = (d.subs || []).find(x => x.item_id === iid && x.user_id === uid); if (!s) throw new ClsError('other', 'Работа не найдена');
    Object.assign(s, { grade: o.grade, points: o.points, rubric: o.rubric, feedback: o.feedback, graded_at: nowIso() }); this.save(d);
  },
  /* Аналитика: отметка «ученик открыл материал» (не меняет отметку о выполнении) */
  async setOpened(cid, iid) {
    const d = this.db(); if (!this.isMem(d, cid)) return; const p = d.progress.find(x => x.item_id === iid && x.user_id === UID);
    if (p) p.opened_at = p.opened_at || nowIso(); else d.progress.push({ item_id: iid, class_id: cid, user_id: UID, done: false, opened_at: nowIso(), updated_at: nowIso() });
    this.save(d);
  },
  /* Лента «Что сделать»: материалы всех классов, где пользователь — ученик */
  async todo() {
    const d = this.db(), cls = d.classes.filter(c => c.owner !== UID && this.isMem(d, c.id));
    return cls.flatMap(c => d.items.filter(i => i.class_id === c.id).map(i => ({ item: i, cls: c,
      done: d.progress.some(p => p.item_id === i.id && p.user_id === UID && p.done), sub: (d.subs || []).find(s => s.item_id === i.id && s.user_id === UID) })));
  },
  async addItems(cid, arr) {
    const d = this.db(); this.own(d, cid); let pos = Math.max(0, ...d.items.filter(i => i.class_id === cid).map(i => i.position + 1));
    arr.forEach(a => d.items.push(Object.assign({ id: newId(), class_id: cid, resource_id: null, data: {}, due: null, position: pos++, created_at: nowIso() }, a))); this.save(d);
  },
  async updateItem(cid, iid, patch) { const d = this.db(); this.own(d, cid); Object.assign(d.items.find(i => i.id === iid) || {}, patch); this.save(d); },
  async removeItem(cid, iid) { const d = this.db(); this.own(d, cid); d.items = d.items.filter(i => i.id !== iid); d.progress = d.progress.filter(p => p.item_id !== iid); this.save(d); },
  async addMemberByEmail(cid, email) {
    const d = this.db(); this.own(d, cid); const u = getUsers().find(x => x.email === normEmail(email));
    if (!u) throw new ClsError('notfound'); if (u.id === UID) throw new ClsError('own');
    if (!d.members.some(m => m.class_id === cid && m.user_id === u.id)) d.members.push({ class_id: cid, user_id: u.id, joined_at: nowIso() });
    this.save(d); return { name: u.name, email: u.email };
  },
  async removeMember(cid, uid) {
    const d = this.db(), c = d.classes.find(x => x.id === cid); if (!c || (c.owner !== UID && uid !== UID)) throw new ClsError('denied');
    d.members = d.members.filter(m => !(m.class_id === cid && m.user_id === uid)); this.save(d);
  },
  async join(code) {
    const d = this.db(), c = d.classes.find(x => x.code === String(code).trim().toUpperCase());
    if (!c) throw new ClsError('badcode'); if (c.owner === UID) throw new ClsError('own');
    if (!this.isMem(d, c.id)) d.members.push({ class_id: c.id, user_id: UID, joined_at: nowIso() }); this.save(d); return c.id;
  },
  async setDone(cid, iid, done, score, detail) {
    const d = this.db(); if (!this.isMem(d, cid)) throw new ClsError('denied');
    const old = d.progress.find(p => p.item_id === iid && p.user_id === UID) || {};
    d.progress = d.progress.filter(p => !(p.item_id === iid && p.user_id === UID));
    d.progress.push({ item_id: iid, class_id: cid, user_id: UID, done, score: score || null, detail: detail || old.detail || null, opened_at: old.opened_at || nowIso(), updated_at: nowIso() }); this.save(d);
  }
};

/* --- Облако (Supabase) --- */
const sq = async p => { const { data, error } = await p; if (error) throw new ClsError(clsCode(error.message || ''), error.message); return data; };
const CLC = {
  async list() {
    const rows = await sq(sb.from('classes').select('*, class_members(count), class_items(count)').order('created_at'));
    const owners = [...new Set(rows.filter(c => c.owner !== UID).map(c => c.owner))];
    const names = owners.length ? await sq(sb.from('profiles').select('id,name').in('id', owners)) : [];
    return rows.map(c => Object.assign({}, c, { nMembers: ((c.class_members || [])[0] || {}).count || 0, nItems: ((c.class_items || [])[0] || {}).count || 0,
      ownerName: c.owner === UID ? ME.name : ((names.find(n => n.id === c.owner) || {}).name || '—') }));
  },
  async create(o) { return sq(sb.from('classes').insert({ owner: UID, name: o.name, description: o.description || '', color: o.color || CLS_COLORS[0], code: genCode() }).select().single()); },
  async update(cid, patch) { await sq(sb.from('classes').update(patch).eq('id', cid)); },
  async remove(cid) { await sq(sb.from('classes').delete().eq('id', cid)); },
  async get(cid) {
    const c = await sq(sb.from('classes').select('*').eq('id', cid).maybeSingle()); if (!c) throw new ClsError('gone');
    const isOwner = c.owner === UID;
    const [items, progress, mem] = await Promise.all([
      sq(sb.from('class_items').select('*').eq('class_id', cid).order('position').order('created_at')),
      sq(sb.from('class_progress').select('*').eq('class_id', cid)),
      isOwner ? sq(sb.from('class_members').select('user_id,joined_at').eq('class_id', cid)) : Promise.resolve([])]);
    const subs = await sq(sb.from('class_submissions').select('*').eq('class_id', cid)).catch(() => []);   // таблица из platform-v5.sql
    const ids = isOwner ? mem.map(m => m.user_id) : [c.owner];
    const profs = ids.length ? await sq(sb.from('profiles').select('id,name,email,color').in('id', ids)) : [];
    const P = id => profs.find(p => p.id === id) || { id, name: '—', email: '' };
    return { cls: Object.assign({}, c, { ownerName: isOwner ? ME.name : P(c.owner).name }), isOwner, items, progress, subs,
      members: mem.map(m => Object.assign({ joined_at: m.joined_at, user_id: m.user_id }, P(m.user_id))) };
  },
  async submit(cid, iid, o) { await sq(sb.from('class_submissions').upsert({ item_id: iid, class_id: cid, user_id: UID, answer: o.answer || '', file_url: o.file_url || null, file_name: o.file_name || null, submitted_at: nowIso() })); },
  async grade(cid, iid, uid, o) { await sq(sb.from('class_submissions').update({ grade: o.grade, points: o.points, rubric: o.rubric, feedback: o.feedback, graded_at: nowIso() }).eq('item_id', iid).eq('user_id', uid)); },
  async setOpened(cid, iid) {
    const upd = await sb.from('class_progress').update({ opened_at: nowIso() }).eq('item_id', iid).eq('user_id', UID).is('opened_at', null).select('item_id');
    if (upd.error || (upd.data && upd.data.length)) return;
    const ex = await sb.from('class_progress').select('item_id').eq('item_id', iid).eq('user_id', UID);
    if (!ex.error && !ex.data.length) await sb.from('class_progress').insert({ item_id: iid, class_id: cid, user_id: UID, done: false, opened_at: nowIso() });
  },
  async todo() {
    const cls = (await this.list()).filter(c => c.owner !== UID); if (!cls.length) return [];
    const ids = cls.map(c => c.id);
    const [items, prog, subs] = await Promise.all([sq(sb.from('class_items').select('*').in('class_id', ids)), sq(sb.from('class_progress').select('*').eq('user_id', UID).in('class_id', ids)),
      sq(sb.from('class_submissions').select('*').eq('user_id', UID).in('class_id', ids)).catch(() => [])]);
    return items.map(i => ({ item: i, cls: cls.find(c => c.id === i.class_id), done: prog.some(p => p.item_id === i.id && p.done), sub: subs.find(s => s.item_id === i.id) }));
  },
  async addItems(cid, arr) {
    const cur = await sq(sb.from('class_items').select('position').eq('class_id', cid)); let pos = Math.max(0, ...cur.map(i => i.position + 1));
    await sq(sb.from('class_items').insert(arr.map(a => Object.assign({ class_id: cid, resource_id: null, data: {}, due: null, position: pos++ }, a))));
  },
  async updateItem(cid, iid, patch) { await sq(sb.from('class_items').update(patch).eq('id', iid)); },
  async removeItem(cid, iid) { await sq(sb.from('class_items').delete().eq('id', iid)); },
  async addMemberByEmail(cid, email) { return sq(sb.rpc('add_member_by_email', { p_class: cid, p_email: normEmail(email) })); },
  async removeMember(cid, uid) { await sq(sb.from('class_members').delete().eq('class_id', cid).eq('user_id', uid)); },
  async join(code) { return sq(sb.rpc('join_class', { p_code: String(code).trim() })); },
  async setDone(cid, iid, done, score, detail) {
    const row = { item_id: iid, class_id: cid, user_id: UID, done, score: score || null, updated_at: nowIso() };
    if (detail) row.detail = detail;
    try { await sq(sb.from('class_progress').upsert(row)); }
    catch (e) {                                   // база без platform-v5.sql: нет колонки detail — сохраняем без неё
      if (detail && /detail/i.test(e.message || '')) { delete row.detail; await sq(sb.from('class_progress').upsert(row)); } else throw e;
    }
  }
};
const CLA = () => CLOUD ? CLC : CLL;

/* --- Состояние и вспомогательные функции интерфейса --- */
const CLS = { id: null, tab: 'items', data: null };
const fmtDate = (s, opt) => s ? new Date(s.length === 10 ? s + 'T12:00:00' : s).toLocaleDateString({ ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' }[S.lang], opt || { day: 'numeric', month: 'short' }) : '';
const inviteLink = code => REDIRECT + '?join=' + encodeURIComponent(code) + '#cls';
/* Материал класса → объект для карточки и просмотрщика */
function itemView(it) {
  if (it.resource_id != null) {
    const r = S.res.find(x => x.id === +it.resource_id);
    if (!r) return { title: x("Ресурс удалён из каталога"), icon: '⚠️', meta: '', gone: true };
    const f = fmtOf(r);
    return { title: loc(r.t), icon: f.icon, meta: [(TAX.disc[r.disc] || {})[S.lang], f[S.lang] || f.ru].filter(Boolean).join(' · '), res: r, quiz: !!(r.quiz && r.quiz.length) };
  }
  const d = it.data || {}, k = urlKind(d.url || '', 'trainer');
  const icon = { youtube: '🎬', rutube: '🎬', vimeo: '🎬', video: '🎬', audio: '🎧', pdf: '📄', gslides: '📊', office: '📊', image: '🖼️', iframe: '🔗' }[k] || '📝';
  const fmt = { youtube: 'video', rutube: 'video', vimeo: 'video', video: 'video', gslides: 'slides', office: 'slides' }[k] || 'manual';
  return { title: d.title || 'Без названия', icon, meta: x("Собственный материал") + (d.fileName ? ' · ' + d.fileName : ''), own: true,
    res: { id: 'item-' + it.id, t: { ru: d.title || '' }, d: { ru: d.desc || '' }, url: d.url || '', body: d.body || '', fmt, disc: '', lvl: '', tags: [], updated: (it.created_at || '').slice(0, 10), fileName: d.fileName } };
}
const FAIL = Symbol('fail');   // признак неудачного действия (успешное может вернуть undefined)
async function clsRun(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg); return r; }
  catch (e) { console.warn(e); toast('⚠ ' + clsMsg(e)); return FAIL; }
}

/* --- Рендер: список классов --- */
async function renderCls() {
  const root = $('s-cls');
  if (!ME) {
    root.innerHTML = `<div class="page-head"><div><div class="eyebrow">${x('Личный каталог ЦОР')}</div><h1>${x('Классы и курсы')}</h1><p>Собирайте материалы для своих учеников и следите за их прогрессом.</p></div></div>
      <div class="cls-promo card"><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
        ${[['👩‍🏫', 'Для преподавателя', 'Создайте класс или курс, добавьте ресурсы из каталога и собственные материалы, назначьте сроки.'],
           ['🔑', 'Приглашение', 'Ученики присоединяются по коду или ссылке; можно добавить ученика по почте.'],
           ['📈', 'Прогресс', 'Отметки о выполнении и результаты тестов собираются в таблицу успеваемости.']].map(([i, t, x]) => `<div><div style="font-size:2rem">${i}</div><h3>${t}</h3><p class="muted">${x}</p></div>`).join('')}</div>
        <div class="row tight" style="margin-top:8px"><button class="btn" data-auth="login">${tr('a_login')}</button><button class="btn grad" data-auth="register">${tr('a_register')}</button></div></div>`;
    return;
  }
  if (CLS.id) return renderClass();
  root.innerHTML = `<div class="page-head"><div><div class="eyebrow">${x('Личный каталог ЦОР')}</div><h1>${ME.role === 'teacher' ? 'Мои классы и курсы' : x("Мои классы")}</h1></div></div><div class="cls-load">${x('Загрузка…')}</div>`;
  const res = await clsRun(() => CLA().list()); if (CUR !== 'cls' || CLS.id) return;
  const failed = res === FAIL, list = failed ? [] : res;
  const mine = list.filter(c => c.owner === UID), joined = list.filter(c => c.owner !== UID), teacher = ME.role === 'teacher';
  const card = c => `<button class="cls-card" style="--c:${esc(c.color)}" data-cl-open="${esc(c.id)}">
      <div class="cls-top"><span class="cls-ic">${esc(initials(c.name))}</span>${c.owner === UID ? `<span class="tag g" title="Код для учеников">🔑 ${esc(c.code)}</span>` : ''}</div>
      <h3>${esc(c.name)}</h3><p>${esc(c.description) || '<span class="muted">Без описания</span>'}</p>
      <div class="cls-meta">${c.owner === UID ? `<span>👥 ${c.nMembers}</span>` : `<span>👩‍🏫 ${esc(c.ownerName)}</span>`}<span>📚 ${c.nItems}</span></div></button>`;
  const joinBox = `<form class="card join" id="joinForm"><div><h3 style="margin:0 0 2px">${x('Присоединиться к классу')}</h3><p class="muted" style="margin:0">${x('Введите код, который дал преподаватель.')}</p></div>
      <div class="row tight"><input id="joinCode" placeholder="Например: K7QX2M9P" maxlength="12" autocomplete="off" style="width:200px;text-transform:uppercase;letter-spacing:.1em"><button class="btn p" type="submit">${x('Войти в класс')}</button></div></form>`;
  root.innerHTML = `<div class="page-head"><div><div class="eyebrow">${x('Личный каталог ЦОР')}</div><h1>${teacher ? 'Мои классы и курсы' : x("Мои классы")}</h1>
      <p>${teacher ? 'Создавайте классы, добавляйте учеников и материалы, следите за прогрессом.' : x("Материалы и задания от ваших преподавателей.")}</p></div>
      ${teacher ? '<button class="btn p" data-cl="new">+ Создать класс</button>' : ''}</div>
    ${failed ? `<div class="notice warn">Не удалось загрузить классы. ${CLOUD ? 'Проверьте, что в Supabase выполнен файл supabase/classes.sql.' : ''}</div>` : teacher ? `
      ${mine.length ? `<div class="cls-grid">${mine.map(card).join('')}</div>` : `<div class="empty" style="margin-bottom:18px"><div style="font-size:2.6rem">👥</div><p><b>У вас пока нет классов.</b><br>Создайте первый класс или курс — например, «9 «А» — физика» или «Python для первокурсников».</p><button class="btn p" data-cl="new">+ Создать класс</button></div>`}
      ${joined.length ? `<h3 style="margin:26px 0 12px">Я участник</h3><div class="cls-grid">${joined.map(card).join('')}</div>` : ''}`
    : `${joined.length ? '<div data-todo-cls></div>' : ''}${joinBox}${joined.length ? `<div class="cls-grid">${joined.map(card).join('')}</div>` : `<div class="empty"><div style="font-size:2.6rem">🎒</div><p>${x('Вы пока не состоите ни в одном классе.')}<br>${x('Попросите у преподавателя код или ссылку-приглашение.')}</p></div>`}`}`;
  todoMount(root.querySelector('[data-todo-cls]'), false);
  const jf = $('joinForm');
  if (jf) jf.onsubmit = async e => { e.preventDefault(); const code = $('joinCode').value.trim(); if (!code) return $('joinCode').focus(); joinByCode(code); };
}
async function joinByCode(code) {
  const id = await clsRun(() => CLA().join(code));
  if (id && id !== FAIL) { logAct('👥', 'Вступление в класс'); toast(x("Вы присоединились к классу")); CLS.id = id; CLS.tab = 'items'; if (CUR !== 'cls') go('cls'); else renderCls(); }
}

/* --- Рендер: страница класса --- */
async function renderClass(keepScroll) {
  const root = $('s-cls'), y = scrollY;
  if (!CLS.data || CLS.data.cls.id !== CLS.id) root.innerHTML = `<button class="btn ghost sm" data-cl="back">${x('← Все классы')}</button><div class="cls-load">${x('Загрузка…')}</div>`;
  const data = await clsRun(() => CLA().get(CLS.id));
  if (CUR !== 'cls') return;
  if (!data || data === FAIL) { CLS.id = null; CLS.data = null; return renderCls(); }
  CLS.data = data;
  const { cls: c, isOwner, items, members, progress } = data, subs = data.subs || [];
  const myDone = new Set(progress.filter(p => p.user_id === UID && p.done).map(p => p.item_id));
  const today0 = today(), isAssign = it => !!(it.data && it.data.assign);
  const tabs = isOwner ? [['items', `📚 Материалы (${items.length})`], ['members', `👥 Ученики (${members.length})`], ['progress', '📈 Прогресс'], ['stats', '📊 Аналитика']] : [];
  if (isOwner && !tabs.some(t => t[0] === CLS.tab)) CLS.tab = 'items';
  let body = '';
  if (!isOwner || CLS.tab === 'items') {
    const done = items.filter(i => myDone.has(i.id)).length, pct = items.length ? Math.round(done / items.length * 100) : 0;
    body = `${!isOwner && items.length ? `<div class="card cls-prog"><div><b>${x('Ваш прогресс')}: ${done} / ${items.length}</b><small class="muted">${pct === 100 ? `🎉 ${x('Все задания выполнены!')}` : x("Отмечайте выполненные материалы — преподаватель видит прогресс.")}</small></div><div class="bar"><i style="width:${pct}%"></i></div><b>${pct}%</b></div>` : ''}
      ${isOwner ? `<div class="row tight" style="margin-bottom:12px"><button class="btn p" data-cl="pick">+ Из каталога ЦОР</button><button class="btn" data-cl="own">+ Свой материал</button></div>` : ''}
      ${items.length ? `<div class="ci-list">${items.map((it, n) => {
        const v = itemView(it), isDone = myDone.has(it.id), late = it.due && it.due < today0 && !isDone && !isOwner;
        const cnt = isOwner ? progress.filter(p => p.item_id === it.id && p.done && members.some(m => m.user_id === p.user_id)).length : 0;
        const sc = (progress.find(p => p.item_id === it.id && p.user_id === UID) || {}).score;
        const asg = isAssign(it), mySub = subs.find(s => s.item_id === it.id && s.user_id === UID), nSub = subs.filter(s => s.item_id === it.id).length, nGr = subs.filter(s => s.item_id === it.id && s.graded_at).length;
        return `<div class="ci ${isDone ? 'done' : ''} ${late ? 'late' : ''} ${asg ? 'asg' : ''}">
          ${isOwner ? `<span class="ci-n">${n + 1}</span>` : asg ? `<span class="ci-n" title="Задание">📤</span>` : `<label class="ci-check" title="${x('Отметить выполнение')}"><input type="checkbox" data-ci-done="${esc(it.id)}" ${isDone ? 'checked' : ''}><span></span></label>`}
          <span class="ico">${v.icon}</span>
          <div class="ci-body"><button class="ci-title" data-ci-open="${esc(it.id)}" ${v.gone ? 'disabled' : ''}>${esc(v.title)}</button>
            <small class="muted">${esc(v.meta)}${asg ? ' · 📤 задание с ответом' : ''}${v.quiz ? ' · ✅ тест' : ''}${sc ? ` · результат ${esc(sc)}` : ''}</small>
            ${(it.data || {}).note ? `<div class="ci-note">💬 ${esc(it.data.note)}</div>` : ''}
            ${asg && !isOwner ? (mySub ? `<div class="sub-st ${mySub.graded_at ? 'ok' : ''}">${mySub.graded_at ? `✅ ${x('Оценка')}: <b>${esc(mySub.grade || '—')}</b>${mySub.feedback ? ' — ' + esc(mySub.feedback) : ''}` : `⏳ ${x('Сдано, ожидает проверки')}`} <button class="linkbtn" data-sub="${esc(it.id)}">${mySub.graded_at ? x("посмотреть") : x("изменить ответ")}</button></div>`
              : `<button class="btn sm p" style="margin-top:6px" data-sub="${esc(it.id)}">📤 ${x('Сдать работу')}</button>`) : ''}</div>
          ${!asg && !isOwner && mySub && isPyItem(it) ? `<div class="sub-st ${mySub.graded_at ? 'ok' : ''}">${mySub.graded_at ? `✅ ${x('Оценка')}: <b>${esc(mySub.grade || '—')}</b>${mySub.feedback ? ' — ' + esc(mySub.feedback) : ''}` : `⏳ ${x('Сдано, ожидает проверки')}`}</div>` : ''}${it.due ? `<span class="due ${late ? 'late' : ''}" title="${x('Срок')}">📅 ${fmtDate(it.due)}</span>` : ''}
          ${isOwner ? `${asg || (nSub && isPyItem(it)) ? `<button class="btn sm" data-subs="${esc(it.id)}" title="Сданные работы">📥 ${nSub}/${members.length}${nSub > nGr ? ` · ${nSub - nGr} новых` : ''}</button>` : `<span class="tag g" title="Выполнили">✓ ${cnt}/${members.length}</span>`}<div class="ci-acts">
            <button class="btn sm ic" data-ci="up" data-i="${n}" ${n ? '' : 'disabled'} aria-label="Выше">↑</button><button class="btn sm ic" data-ci="down" data-i="${n}" ${n < items.length - 1 ? '' : 'disabled'} aria-label="Ниже">↓</button>
            <button class="btn sm ic" data-ci="edit" data-i="${n}" aria-label="Изменить">✎</button><button class="btn sm ic bad" data-ci="del" data-i="${n}" aria-label="Убрать">✕</button></div>` : ''}</div>`;
      }).join('')}</div>` : `<div class="empty">${isOwner ? '📚 Добавьте первые материалы: из общего каталога ЦОР или собственные (ссылка, текст, задание).' : `📭 ${x('Преподаватель ещё не добавил материалы.')}`}</div>`}`;
  }
  if (isOwner && CLS.tab === 'members') {
    body = `<form class="card join" id="addMem"><div><h3 style="margin:0 0 2px">Добавить ученика</h3><p class="muted" style="margin:0">По почте, с которой ученик зарегистрирован. Или отправьте ему код <b>${esc(c.code)}</b> / ссылку-приглашение.</p></div>
        <div class="row tight"><input id="memEmail" type="email" placeholder="student@mail.kz" style="width:240px" autocomplete="off"><button class="btn p" type="submit">Добавить</button></div></form>
      ${members.length ? `<div class="card" style="padding:6px 16px">${members.sort((a, b) => a.name.localeCompare(b.name)).map(m => {
        const d = items.filter(i => progress.some(p => p.item_id === i.id && p.user_id === m.user_id && p.done)).length, pct = items.length ? Math.round(d / items.length * 100) : 0;
        return `<div class="mem">${avatarHTML(m)}<div class="grow"><b>${esc(m.name)}</b><small class="muted">${esc(m.email)} · в классе с ${fmtDate(m.joined_at)}</small></div>
          <div class="mem-prog"><div class="bar"><i style="width:${pct}%"></i></div><small>${d}/${items.length}</small></div><button class="btn sm bad" data-mem-del="${esc(m.user_id)}" data-name="${esc(m.name)}">Исключить</button></div>`; }).join('')}</div>`
        : `<div class="empty">👥 В классе пока нет учеников. Добавьте их по почте или отправьте код <b>${esc(c.code)}</b>.</div>`}`;
  }
  if (isOwner && CLS.tab === 'progress') {
    if (!members.length || !items.length) body = `<div class="empty">📈 Таблица появится, когда в классе будут ученики и материалы.</div>`;
    else {
      const cell = (m, it) => { const p = progress.find(x => x.item_id === it.id && x.user_id === m.user_id), s = subs.find(x => x.item_id === it.id && x.user_id === m.user_id);
        if (s) return `<td class="pc ${s.graded_at ? 'ok' : 'sub'}" title="${s.graded_at ? 'Оценено' : 'Сдано, ждёт проверки'}">${s.graded_at ? esc(s.grade || '✓') : '📥'}</td>`;
        return p && p.done ? `<td class="pc ok" title="${esc(fmtDate(p.updated_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}">${p.score ? esc(p.score) : '✓'}</td>` : `<td class="pc ${it.due && it.due < today0 ? 'miss' : ''}">—</td>`; };
      body = `<div class="row tight" style="margin-bottom:10px;justify-content:space-between;align-items:center"><small class="muted">✓ — выполнено, число — результат теста, <span style="color:var(--bad)">—</span> — срок прошёл.</small><button class="btn sm" data-cl="csv">⬇ Скачать CSV</button></div>
        <div class="tbl-wrap"><table class="ptable"><thead><tr><th>Ученик</th>${items.map((it, n) => `<th title="${esc(itemView(it).title)}">${n + 1}</th>`).join('')}<th>Итого</th></tr></thead><tbody>
        ${members.sort((a, b) => a.name.localeCompare(b.name)).map(m => { const d = items.filter(i => progress.some(p => p.item_id === i.id && p.user_id === m.user_id && p.done)).length;
          return `<tr><td class="pn">${esc(m.name)}</td>${items.map(it => cell(m, it)).join('')}<td class="pt"><b>${Math.round(d / items.length * 100)}%</b></td></tr>`; }).join('')}
        <tr class="psum"><td>Выполнили</td>${items.map(it => `<td>${progress.filter(p => p.item_id === it.id && p.done && members.some(m => m.user_id === p.user_id)).length}/${members.length}</td>`).join('')}<td></td></tr></tbody></table></div>
        <ol class="plegend">${items.map(it => `<li>${esc(itemView(it).title)}${it.due ? ` <small class="muted">· до ${fmtDate(it.due)}</small>` : ''}</li>`).join('')}</ol>`;
    }
  }
  if (isOwner && CLS.tab === 'stats') body = classStatsHTML(data);
  root.innerHTML = `<button class="btn ghost sm" data-cl="back" style="margin-bottom:10px">${x('← Все классы')}</button>
    <div class="cls-hero" style="--c:${esc(c.color)}"><div class="grow"><div class="eyebrow">${isOwner ? 'Ваш класс' : '👩‍🏫 ' + esc(c.ownerName)}</div><h1>${esc(c.name)}</h1>${c.description ? `<p>${esc(c.description)}</p>` : ''}
      <div class="row tight" style="margin-top:12px">${isOwner ? `<button class="btn sm" data-cl="edit">✎ Изменить</button><button class="btn sm" data-cl="delete">🗑 Удалить класс</button>` : `<button class="btn sm" data-cl="leave">${x('Покинуть класс')}</button>`}</div></div>
      ${isOwner ? `<div class="cls-code"><small>Код для учеников</small><b>${esc(c.code)}</b><div class="row tight"><button class="btn sm" data-cl="copycode">📋 Код</button><button class="btn sm" data-cl="copylink">🔗 Ссылка</button><button class="btn sm ic" data-cl="regen" title="Новый код">↻</button></div></div>` : ''}</div>
    ${tabs.length ? `<div class="ptabs">${tabs.map(([k, t]) => `<button class="${CLS.tab === k ? 'on' : ''}" data-cl-tab="${k}">${t}</button>`).join('')}</div>` : ''}${body}`;
  const am = $('addMem');
  if (am) am.onsubmit = async e => {
    e.preventDefault(); const em = $('memEmail').value.trim(); if (!validEmail(normEmail(em))) { toast(tr('e_email')); return $('memEmail').focus(); }
    const r = await clsRun(() => CLA().addMemberByEmail(CLS.id, em)); if (r && r !== FAIL) { toast(`${r.name || em} добавлен(а) в класс`); renderClass(true); }
  };
  if (keepScroll) scrollTo(0, y);
}

/* --- Аналитика класса: что открывают, что выполняют, где ошибаются, кто отстаёт --- */
function classStatsHTML(D) {
  const { items, members, progress } = D, subs = D.subs || [], N = members.length, today0 = today();
  if (!N || !items.length) return `<div class="empty">📊 Аналитика появится, когда в классе будут ученики и материалы.</div>`;
  const isM = uid => members.some(m => m.user_id === uid), P = progress.filter(p => isM(p.user_id));
  const scoreOf = s => { const m = String(s || '').match(/^(\d+(?:[.,]\d+)?)\s*\/\s*(\d+)/); return m ? parseFloat(m[1].replace(',', '.')) / +m[2] : null; };
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0, bar = v => `<div class="bar sm"><i style="width:${v}%"></i></div>`;
  // по материалам
  const perItem = items.map(it => { const pr = P.filter(p => p.item_id === it.id), done = pr.filter(p => p.done).length + subs.filter(s => s.item_id === it.id && isM(s.user_id) && !pr.some(p => p.user_id === s.user_id && p.done)).length;
    const opened = pr.filter(p => p.opened_at || p.done).length, sc = pr.map(p => scoreOf(p.score)).filter(v => v != null);
    return { it, v: itemView(it), done, opened, avg: sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : null, late: it.due && it.due < today0 }; });
  // по ученикам
  const perStu = members.map(m => { const pr = P.filter(p => p.user_id === m.user_id), done = items.filter(i => pr.some(p => p.item_id === i.id && p.done) || subs.some(s => s.item_id === i.id && s.user_id === m.user_id)).length;
    const missed = items.filter(i => i.due && i.due < today0 && !pr.some(p => p.item_id === i.id && p.done) && !subs.some(s => s.item_id === i.id && s.user_id === m.user_id)).length;
    const sc = pr.map(p => scoreOf(p.score)).filter(v => v != null), last = pr.map(p => p.updated_at || p.opened_at).filter(Boolean).sort().pop();
    return { m, done, missed, avg: sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : null, last }; }).sort((a, b) => a.done - b.done || b.missed - a.missed);
  const risk = perStu.filter(s => s.missed > 0 || pct(s.done, items.length) < 50);
  // самые трудные вопросы тестов
  const hard = []; items.forEach(it => { const r = it.resource_id != null ? S.res.find(x => x.id === +it.resource_id) : null; if (!r || !r.quiz) return;
    const det = P.filter(p => p.item_id === it.id && p.detail && Array.isArray(p.detail.wrong)); if (!det.length) return;
    r.quiz.forEach((q, n) => { const w = det.filter(p => p.detail.wrong.includes(n)).length; if (w) hard.push({ q: q.q.replace(/~~~/g, ''), test: loc(r.t), w, of: det.length, ans: q.a[q.c] }); }); });
  hard.sort((a, b) => b.w / b.of - a.w / a.of);
  const totalDone = perItem.reduce((s, x) => s + x.done, 0), allSc = perItem.filter(x => x.avg != null);
  return `<div class="grid s" style="margin-bottom:14px">
      <div class="stat"><i>✅</i><b>${pct(totalDone, N * items.length)}%</b><span>заданий выполнено</span></div>
      <div class="stat"><i>👀</i><b>${pct(perItem.reduce((s, x) => s + x.opened, 0), N * items.length)}%</b><span>материалов открыто</span></div>
      <div class="stat"><i>🎯</i><b>${allSc.length ? Math.round(allSc.reduce((s, x) => s + x.avg, 0) / allSc.length * 100) + '%' : '—'}</b><span>средний результат тестов</span></div>
      <div class="stat"><i>⚠️</i><b>${risk.length}</b><span>нуждаются во внимании</span></div></div>
    ${risk.length ? `<div class="card"><h3>⚠️ Кому нужна помощь</h3>${risk.map(s => `<div class="mem">${avatarHTML(s.m)}<div class="grow"><b>${esc(s.m.name)}</b><small class="muted">выполнено ${s.done} из ${items.length}${s.missed ? ` · просрочено: ${s.missed}` : ''}${s.last ? ` · последняя активность ${fmtDate(s.last)}` : ' · ещё не начинал(а)'}</small></div><div class="mem-prog">${bar(pct(s.done, items.length))}<small>${pct(s.done, items.length)}%</small></div></div>`).join('')}</div>` : ''}
    <div class="card"><h3>📚 Материалы</h3><div class="tbl-wrap"><table class="sb" style="min-width:600px"><thead><tr><th>Материал</th><th>Открыли</th><th>Выполнили</th><th>Средний результат</th></tr></thead><tbody>
      ${perItem.map(x => `<tr><td style="padding:8px">${x.v.icon} ${esc(x.v.title)}${x.late ? ' <span class="due late">срок прошёл</span>' : ''}</td><td style="padding:8px;width:140px">${bar(pct(x.opened, N))}<small>${x.opened}/${N}</small></td><td style="padding:8px;width:140px">${bar(pct(x.done, N))}<small>${x.done}/${N}</small></td><td style="padding:8px">${x.avg != null ? Math.round(x.avg * 100) + '%' : '—'}</td></tr>`).join('')}</tbody></table></div>
      ${perItem.some(x => x.opened < N / 2) ? `<p class="hint">💡 Материалы, которые открыла меньше половины класса, стоит напомнить на уроке или поднять выше в списке.</p>` : ''}</div>
    <div class="card"><h3>❓ Самые трудные вопросы тестов</h3>${hard.length ? hard.slice(0, 8).map(h => `<div class="hq"><div class="grow"><b>${esc(h.q)}</b><small class="muted">${esc(h.test)} · верный ответ: ${esc(h.ans)}</small></div><span class="hq-p">${pct(h.w, h.of)}% ошибок</span></div>`).join('')
      + '<p class="hint">💡 Вопросы с долей ошибок выше 50% — повод вернуться к теме на уроке: часто дело в формулировке или пробеле в объяснении.</p>'
      : '<p class="muted">Данные появятся, когда ученики пройдут тесты из материалов класса.</p>'}</div>
    <div class="card"><h3>👥 Ученики</h3><div class="tbl-wrap"><table class="sb" style="min-width:560px"><thead><tr><th>Ученик</th><th>Выполнено</th><th>Средний результат</th><th>${x('Просрочено')}</th><th>Активность</th></tr></thead><tbody>
      ${perStu.slice().sort((a, b) => a.m.name.localeCompare(b.m.name)).map(s => `<tr><td style="padding:8px">${esc(s.m.name)}</td><td style="padding:8px">${s.done}/${items.length}</td><td style="padding:8px">${s.avg != null ? Math.round(s.avg * 100) + '%' : '—'}</td><td style="padding:8px">${s.missed || '—'}</td><td style="padding:8px">${s.last ? fmtDate(s.last) : '—'}</td></tr>`).join('')}</tbody></table></div></div>`;
}

/* Практикум Python из каталога: ученик отправляет код (19j-code-review.js), учитель проверяет его как работу */
const isPyItem = it => { const r = it.resource_id != null ? S.res.find(q => q.id === +it.resource_id) : null; return !!(r && r.py); };
/* --- Задания: сдача работы учеником и проверка учителем --- */
function submitDialog(it) {
  const D = CLS.data, v = itemView(it), s = (D.subs || []).find(x => x.item_id === it.id && x.user_id === UID) || {}, graded = !!s.graded_at, rub = (it.data && it.data.rubric) || [];
  openModal(`${dlgHead('📤 ' + esc(v.title))}<form class="dlg-body" id="subForm" novalidate>
    ${(it.data || {}).desc ? `<p>${esc(it.data.desc)}</p>` : ''}${(it.data || {}).body ? `<div class="md card" style="box-shadow:none">${md(it.data.body)}</div>` : ''}
    ${it.due ? `<p class="muted">📅 ${x('Срок')}: ${fmtDate(it.due, { day: 'numeric', month: 'long' })}</p>` : ''}
    ${rub.length ? `<div class="notice" style="margin-bottom:12px"><b>${x('Критерии оценивания:')}</b><ul style="margin:6px 0 0;padding-left:18px">${rub.map(c => `<li>${esc(c.c)} — до ${c.max} б.</li>`).join('')}</ul></div>` : ''}
    ${graded ? `<div class="notice ok" style="margin-bottom:12px">✅ ${x('Оценка')}: <b>${esc(s.grade || '—')}</b>${s.points != null ? ` (${s.points} б.)` : ''}${s.feedback ? `<p style="margin:6px 0 0">💬 ${esc(s.feedback)}</p>` : ''}</div>` : ''}
    <div class="field"><label class="f" for="sub-ans">${x('Ваш ответ')}</label><textarea id="sub-ans" rows="7" ${graded ? 'readonly' : ''} placeholder="${x('Ответ, решение или ссылка на работу')}">${esc(s.answer || '')}</textarea></div>
    ${graded ? '' : `<div class="field"><label class="f" for="sub-file">${x('Файл (необязательно)')}</label><input id="sub-file" type="file" accept="${MEDIA_ACCEPT}"><div class="err hide" data-err="sub-file"></div></div>`}
    ${s.file_url ? `<p><a href="${esc(s.file_url)}" target="_blank" rel="noopener" download="${esc(s.file_name || 'file')}">📎 ${esc(s.file_name || x("Прикреплённый файл"))}</a></p>` : ''}
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>${graded ? tr('close') : tr('cancel')}</button>${graded ? '' : `<button class="btn p" type="submit">${s.submitted_at ? x("Обновить ответ") : x("Сдать работу")}</button>`}</div></form>`);
  if (graded) return;
  $('subForm').onsubmit = async e => {
    e.preventDefault(); const f = e.target, ans = $('sub-ans').value.trim(), file = $('sub-file').files[0];
    if (!ans && !file && !s.file_url) return showErrs(f, { 'sub-file': x("Напишите ответ или прикрепите файл") });
    if (file && file.size > fileLimit()) return showErrs(f, { 'sub-file': sizeErr() });
    const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Отправка…';
    const o = { answer: ans, file_url: s.file_url || null, file_name: s.file_name || null };
    if (file) { try { o.file_url = await uploadMedia(file); o.file_name = file.name; } catch (er) { btn.disabled = false; btn.textContent = x("Сдать работу"); return showErrs(f, { 'sub-file': er.message }); } }
    if (await clsRun(() => CLA().submit(CLS.id, it.id, o)) === FAIL) { btn.disabled = false; btn.textContent = x("Сдать работу"); return; }
    await clsRun(() => CLA().setDone(CLS.id, it.id, true, null));
    closeModal(); toast(x("Работа сдана — преподаватель её проверит")); logAct('📤', 'Сдана работа: ' + v.title); renderClass(true);
  };
}
function gradeList(it) {
  const D = CLS.data, subs = (D.subs || []).filter(s => s.item_id === it.id), v = itemView(it);
  openModal(`${dlgHead('📥 Работы: ' + esc(v.title))}<div class="dlg-body">
    ${D.members.slice().sort((a, b) => a.name.localeCompare(b.name)).map(m => { const s = subs.find(x => x.user_id === m.user_id);
      return `<div class="mem">${avatarHTML(m)}<div class="grow"><b>${esc(m.name)}</b><small class="muted">${s ? `сдано ${fmtDate(s.submitted_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${it.due && s.submitted_at.slice(0, 10) > it.due ? ' · <span style="color:var(--bad)">после срока</span>' : ''}` : 'не сдано'}</small></div>
        ${s ? (s.graded_at ? `<span class="tag">${x('Оценка')}: ${esc(s.grade || '—')}</span>` : '<span class="tag g">ждёт проверки</span>') + `<button class="btn sm ${s.graded_at ? '' : 'p'}" data-grade="${esc(m.user_id)}">${s.graded_at ? 'Изменить' : 'Проверить'}</button>` : ''}</div>`; }).join('') || '<p class="muted">В классе нет учеников.</p>'}</div>`, 'wide');
  $('modal').querySelector('.dialog').onclick = e => { const b = e.target.closest('[data-grade]'); if (b) gradeForm(it, b.dataset.grade); };
}
function gradeForm(it, uid) {
  const D = CLS.data, s = D.subs.find(x => x.item_id === it.id && x.user_id === uid), m = D.members.find(x => x.user_id === uid) || { name: '—' }, rub = (it.data && it.data.rubric) || [], prev = s.rubric || {};
  openModal(`${dlgHead('Проверка: ' + esc(m.name))}<form class="dlg-body" id="grForm" novalidate>
    <div class="card" style="box-shadow:none;background:var(--surface-2)"><small class="muted">Ответ ученика · ${fmtDate(s.submitted_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small><p class="${isPyItem(it) ? 'cr-src' : ''}" style="white-space:pre-wrap;margin:6px 0 0">${esc(s.answer) || '<span class="muted">(без текста)</span>'}</p>
      ${s.file_url ? `<p style="margin:8px 0 0"><a href="${esc(s.file_url)}" target="_blank" rel="noopener">📎 ${esc(s.file_name || 'Файл')}</a></p>` : ''}</div>
    ${rub.length ? `<h3>Рубрика</h3>${rub.map((c, i) => `<div class="row tight gr-row"><label class="grow" for="gr-c${i}">${esc(c.c)}</label><input id="gr-c${i}" data-rub="${i}" type="number" min="0" max="${c.max}" step="0.5" value="${prev[i] != null ? prev[i] : ''}" style="width:90px"><small class="muted">из ${c.max}</small></div>`).join('')}
      <p><b>Сумма: <span id="gr-sum">0</span> из ${rub.reduce((a, c) => a + +c.max, 0)}</b></p>` : ''}
    <div class="row"><div class="field"><label class="f" for="gr-grade">Отметка *</label><input id="gr-grade" value="${esc(s.grade || '')}" placeholder="Например: 5 или 18/20"><div class="err hide" data-err="gr-grade"></div></div></div>
    <div class="field"><label class="f" for="gr-fb">Комментарий для ученика</label><textarea id="gr-fb" rows="3" placeholder="Что получилось, что исправить">${esc(s.feedback || '')}</textarea></div>
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>${tr('cancel')}</button><button class="btn p" type="submit">Сохранить оценку</button></div></form>`);
  const total = rub.reduce((a, c) => a + +c.max, 0);
  const sum = () => { const v = [...document.querySelectorAll('[data-rub]')].reduce((a, x) => a + (parseFloat(x.value) || 0), 0); if ($('gr-sum')) $('gr-sum').textContent = v; return v; };
  if (rub.length) { sum(); $('grForm').addEventListener('input', e => { if (e.target.dataset.rub != null) { const v = sum(); if (!$('gr-grade').dataset.touched) $('gr-grade').value = `${v}/${total}`; } }); }
  $('gr-grade').addEventListener('input', () => $('gr-grade').dataset.touched = 1);
  $('grForm').onsubmit = async e => {
    e.preventDefault(); const g = $('gr-grade').value.trim(); if (!showErrs(e.target, g ? {} : { 'gr-grade': 'Поставьте отметку' })) return;
    const rubric = {}; document.querySelectorAll('[data-rub]').forEach(x => { if (x.value !== '') rubric[x.dataset.rub] = +x.value; });
    if (await clsRun(() => CLA().grade(CLS.id, it.id, uid, { grade: g, points: rub.length ? sum() : null, rubric: rub.length ? rubric : null, feedback: $('gr-fb').value.trim() }), 'Оценка сохранена') === FAIL) return;
    closeModal(); await renderClass(true); gradeList(it);
  };
}

/* --- Лента «Что сделать»: задания из всех классов по срокам --- */
const TODO = { list: null, at: 0 };
async function todoLoad(force) {
  if (!ME) { TODO.list = []; return []; }
  if (TODO.list && !force && Date.now() - TODO.at < 60000) return TODO.list;
  const r = await CLA().todo().catch(() => []);
  TODO.list = r.filter(x => !x.done && !x.sub).sort((a, b) => (a.item.due || '9999') .localeCompare(b.item.due || '9999')); TODO.at = Date.now();
  todoBadge(); todoNotify(); return TODO.list;
}
function todoBadge() {
  const t = today(), soon = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), n = (TODO.list || []).filter(x => x.item.due && x.item.due <= soon).length;
  document.querySelectorAll('.nav-btn[data-go="cls"]').forEach(b => { let s = b.querySelector('.nbadge'); if (!n) { if (s) s.remove(); return; } if (!s) { s = document.createElement('span'); s.className = 'nbadge'; b.appendChild(s); } s.textContent = n; s.title = 'Срок скоро или прошёл'; });
}
/* Напоминание браузера: раз в день, если есть задания со сроком сегодня или завтра (только с разрешения) */
function todoNotify() {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !store.get('eh_notify', false)) return;
  const key = 'eh_notified_' + today(); if (store.raw.get(key, false)) return;
  const tm = new Date(Date.now() + 864e5).toISOString().slice(0, 10), due = (TODO.list || []).filter(x => x.item.due && x.item.due <= tm);
  if (!due.length) return; store.raw.set(key, true);
  try { new Notification('EduHub Studio: сроки заданий', { body: due.slice(0, 3).map(x => '• ' + itemView(x.item).title + (x.item.due < today() ? ' — просрочено' : ' — до ' + fmtDate(x.item.due))).join('\n'), tag: 'eduhub-todo' }); } catch (e) {}
}
function todoHTML(list, compact) {
  const t = today(), soon = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  const grp = [['late', `🔴 ${x('Просрочено')}`, x => x.item.due && x.item.due < t], ['soon', `🟠 ${x('Скоро срок')}`, x => x.item.due && x.item.due >= t && x.item.due <= soon], ['later', `🟢 ${x('Позже')}`, x => x.item.due && x.item.due > soon], ['none', `⚪ ${x('Без срока')}`, x => !x.item.due]];
  const notifyBtn = 'Notification' in window && !(Notification.permission === 'granted' && store.get('eh_notify', false)) ? `<button class="btn sm ghost" data-todo-notify>🔔 ${x('Напоминать о сроках')}</button>` : '';
  return `<div class="card todo"><div class="row tight" style="justify-content:space-between;align-items:center"><h3 style="margin:0">📋 ${x('Что сделать')} <small class="muted">${list.length}</small></h3>${notifyBtn}</div>
    ${list.length ? grp.map(([k, title, f]) => { const g = list.filter(f); if (!g.length || (compact && k === 'none' && list.length > 6)) return ''; return `<div class="todo-g"><small class="todo-h">${title}</small>${g.slice(0, compact ? 4 : 50).map(x => { const v = itemView(x.item);
      return `<button class="todo-i" data-todo-go="${esc(x.cls.id)}"><span class="cls-ic sm" style="--c:${esc(x.cls.color)}">${esc(initials(x.cls.name))}</span><span class="grow"><b>${esc(v.title)}</b><small class="muted">${esc(x.cls.name)}${x.item.data && x.item.data.assign ? ' · 📤 сдать работу' : ''}</small></span>${x.item.due ? `<span class="due ${k === 'late' ? 'late' : ''}">${fmtDate(x.item.due)}</span>` : ''}</button>`; }).join('')}</div>`; }).join('')
      : `<p class="muted" style="margin:8px 0 0">🎉 ${x('Все задания выполнены.')}</p>`}</div>`;
}
async function todoMount(el, compact) {
  if (!el || !ME) return; const list = await todoLoad(!compact);
  if (!document.body.contains(el)) return;
  const hasCls = list.length || (await CLA().list().catch(() => [])).some(c => c.owner !== UID);
  if (!hasCls) { el.innerHTML = ''; return; }
  el.innerHTML = todoHTML(list, compact);
}
document.addEventListener('click', async e => {
  const g = e.target.closest('[data-todo-go]'); if (g) { CLS.id = g.dataset.todoGo; CLS.tab = 'items'; CLS.data = null; go('cls'); return; }
  if (e.target.closest('[data-todo-notify]')) { const p = await Notification.requestPermission(); if (p === 'granted') { store.set('eh_notify', true); toast('Напоминания включены'); todoNotify(); } else toast('Уведомления запрещены в настройках браузера'); e.target.closest('[data-todo-notify]').remove(); }
});

/* --- Обработчики --- */
$('s-cls').addEventListener('click', async e => {
  const sb2 = e.target.closest('[data-sub]'); if (sb2 && CLS.data) return submitDialog(CLS.data.items.find(x => x.id === sb2.dataset.sub));
  const sl = e.target.closest('[data-subs]'); if (sl && CLS.data) return gradeList(CLS.data.items.find(x => x.id === sl.dataset.subs));
  const t = e.target, b = t.closest('[data-cl]'), D = CLS.data;
  const open = t.closest('[data-cl-open]'); if (open) { CLS.id = open.dataset.clOpen; CLS.tab = 'items'; CLS.data = null; window.scrollTo(0, 0); return renderClass(); }
  const tab = t.closest('[data-cl-tab]'); if (tab) { CLS.tab = tab.dataset.clTab; return renderClass(); }
  const oi = t.closest('[data-ci-open]'); if (oi && D) {
    const it = D.items.find(x => x.id === oi.dataset.ciOpen), v = itemView(it); if (v.gone) return;
    if (v.own) { CUR_ITEM = v.res; openViewer(v.res, { cid: CLS.id, iid: it.id }); } else openViewer(v.res.id, { cid: CLS.id, iid: it.id });
    if (!D.isOwner && (it.data || {}).note) toast('💬 ' + it.data.note);
    return;
  }
  const md2 = t.closest('[data-mem-del]'); if (md2) return confirmBox(`Исключить ${md2.dataset.name} из класса?`, 'Ученик потеряет доступ к материалам класса. Его отметки сохранятся, если он вернётся.', 'Исключить', async () => { await clsRun(() => CLA().removeMember(CLS.id, md2.dataset.memDel), 'Ученик исключён'); renderClass(true); });
  const ci = t.closest('[data-ci]'); if (ci && D) {
    const i = +ci.dataset.i, it = D.items[i], a = ci.dataset.ci;
    if (a === 'edit') return itemForm(it);
    if (a === 'del') return confirmBox('Убрать материал из класса?', `«${itemView(it).title}» исчезнет из класса вместе с отметками учеников. Ресурс в общем каталоге не пострадает.`, 'Убрать', async () => { await clsRun(() => CLA().removeItem(CLS.id, it.id), 'Материал убран'); renderClass(true); });
    if (a === 'up' || a === 'down') {
      const j = a === 'up' ? i - 1 : i + 1, other = D.items[j]; if (!other) return;
      const arr = D.items.slice(); [arr[i], arr[j]] = [arr[j], arr[i]];
      await clsRun(() => Promise.all(arr.map((x, k) => x.position === k ? null : CLA().updateItem(CLS.id, x.id, { position: k })).filter(Boolean)));
      return renderClass(true);
    }
  }
  if (!b) return;
  const a = b.dataset.cl;
  if (a === 'back') { CLS.id = null; CLS.data = null; return renderCls(); }
  if (a === 'new') return classForm();
  if (a === 'edit' && D) return classForm(D.cls);
  if (a === 'delete' && D) return confirmBox(`Удалить класс «${D.cls.name}»?`, 'Будут удалены материалы класса, список учеников и весь прогресс. Ресурсы общего каталога останутся. Действие нельзя отменить.', 'Удалить класс', async () => {
    const r = await clsRun(() => CLA().remove(CLS.id)); if (r !== FAIL) { logAct('🗑', 'Удалён класс: ' + D.cls.name); toast('Класс удалён'); CLS.id = null; CLS.data = null; renderCls(); } });
  if (a === 'leave' && D) return confirmBox(`${x('Покинуть класс')} «${D.cls.name}»?`, 'Вы потеряете доступ к материалам. Вернуться можно по коду класса.', 'Покинуть', async () => {
    await clsRun(() => CLA().removeMember(CLS.id, UID)); toast(x("Вы покинули класс")); CLS.id = null; CLS.data = null; renderCls(); });
  if (a === 'copycode' && D) return copyText(D.cls.code, 'Код скопирован');
  if (a === 'copylink' && D) return copyText(inviteLink(D.cls.code), 'Ссылка-приглашение скопирована');
  if (a === 'regen' && D) return confirmBox('Создать новый код?', 'Старый код и ссылка перестанут работать. Ученики, которые уже в классе, останутся.', 'Обновить код', async () => { await clsRun(() => CLA().update(CLS.id, { code: genCode() }), 'Код обновлён'); renderClass(true); });
  if (a === 'pick') return pickerDialog();
  if (a === 'own') return itemForm(null);
  if (a === 'csv' && D) return progressCsv(D);
});
$('s-cls').addEventListener('change', async e => {
  const cb = e.target.closest('[data-ci-done]'); if (!cb) return;
  cb.disabled = true; await clsRun(() => CLA().setDone(CLS.id, cb.dataset.ciDone, cb.checked)); renderClass(true);
});
const copyText = (s, msg) => (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => toast(msg), () => { prompt('Скопируйте:', s); });
function confirmBox(title, text, okLabel, fn) {
  openModal(`<div class="dlg-body"><h2>${esc(title)}</h2><p class="muted">${esc(text)}</p><div class="row tight" style="justify-content:flex-end"><button class="btn" data-close data-autofocus>${tr('cancel')}</button><button class="btn p" id="cbOk" style="background:var(--bad);border-color:var(--bad)">${esc(okLabel)}</button></div></div>`);
  $('cbOk').onclick = async () => { $('cbOk').disabled = true; closeModal(); await fn(); };
}

/* --- Диалоги: класс, материал, выбор из каталога, «добавить в класс» --- */
function classForm(c) {
  let col = c ? c.color : CLS_COLORS[Math.floor(Math.random() * CLS_COLORS.length)];
  openModal(`${dlgHead(c ? 'Настройки класса' : 'Новый класс или курс')}<form class="dlg-body" id="clForm" novalidate>
    ${txField('cl-name', 'Название *', 'text', 'off', c ? c.name : '')}
    <div class="field"><label class="f" for="cl-desc">Описание</label><textarea id="cl-desc" rows="3" maxlength="1000" placeholder="Например: 9 «А», физика, 2 урока в неделю. Здесь — материалы и домашние задания.">${esc(c ? c.description : '')}</textarea></div>
    <div class="field"><label class="f">Цвет</label><div class="colors" id="cl-col">${CLS_COLORS.map(x => `<button type="button" data-col="${x}" class="${x === col ? 'on' : ''}" style="background:${x}" aria-label="${x}"></button>`).join('')}</div></div>
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>${tr('cancel')}</button><button class="btn p" type="submit">${c ? tr('save') : 'Создать класс'}</button></div></form>`);
  $('cl-name').focus();
  $('cl-col').onclick = e => { const b = e.target.closest('[data-col]'); if (!b) return; col = b.dataset.col; $('cl-col').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  $('clForm').onsubmit = async e => {
    e.preventDefault(); const f = e.target, name = $('cl-name').value.trim();
    if (!showErrs(f, name && name.length <= 80 ? {} : { 'cl-name': 'Укажите название (до 80 символов)' })) return;
    const o = { name, description: $('cl-desc').value.trim(), color: col }; f.querySelector('[type=submit]').disabled = true;
    if (c) { await clsRun(() => CLA().update(c.id, o), 'Сохранено'); closeModal(); renderClass(true); }
    else { const nc = await clsRun(() => CLA().create(o)); closeModal(); if (nc && nc !== FAIL) { logAct('👥', 'Создан класс: ' + name); toast('Класс создан. Код для учеников: ' + nc.code); CLS.id = nc.id; CLS.tab = 'items'; CLS.data = null; renderClass(); } }
  };
}
function itemForm(it) {
  const own = !it || it.resource_id == null, d = (it && it.data) || {};
  openModal(`${dlgHead(it ? 'Материал класса' : 'Свой материал')}<form class="dlg-body" id="ciForm" novalidate>
    ${own ? `${txField('ci-title', 'Название *', 'text', 'off', d.title)}
      <div class="field"><label class="f" for="ci-desc">Краткое описание</label><input id="ci-desc" value="${esc(d.desc || '')}"></div>
      <div class="field"><label class="f" for="ci-url">Ссылка: YouTube, Rutube, Google Slides, PDF, тренажёр</label><input id="ci-url" type="url" placeholder="https://" value="${esc(d.url && !d.url.startsWith('data:') ? d.url : '')}"><div class="err hide" data-err="ci-url"></div></div>
      <div class="field"><label class="f" for="ci-file">…или загрузите файл ${canUpload() ? 'на сервер (видео, PDF, PPTX — до 50 МБ)' : '(до 1,5 МБ)'}</label><input id="ci-file" type="file" accept="${MEDIA_ACCEPT}">${d.fileName ? `<small class="muted">Текущий файл: ${esc(d.fileName)}</small>` : ''}<div class="err hide" data-err="ci-file"></div></div>
      ${aiOK() ? '<button type="button" class="btn sm" id="ci-ai" style="margin-bottom:8px">✨ Черновик текста (ИИ)</button>' : ''}
      <div class="field"><label class="f" for="ci-body">Текст задания или конспект</label><textarea id="ci-body" rows="7" placeholder="# Заголовок&#10;- пункт списка&#10;**жирный текст**&#10;:::spoiler Ответ&#10;скрытый ответ&#10;:::">${esc(d.body || '')}</textarea><div class="hint">Поддерживается разметка: # заголовок, - список, **жирный**, | таблица |, :::spoiler … :::</div></div>`
      : `<p><b>${esc(itemView(it).title)}</b><br><small class="muted">Ресурс из каталога ЦОР</small></p>`}
    ${own ? `<label class="evb-check" style="margin-bottom:10px"><input type="checkbox" id="ci-assign" ${d.assign ? 'checked' : ''}><span><b>📤 Задание с ответом</b><small>Ученик сдаёт текст или файл, вы ставите отметку и комментарий.</small></span></label>
      <div class="field" id="ci-rubw" ${d.assign ? '' : 'hidden'}><label class="f" for="ci-rub">Рубрика (необязательно)</label><textarea id="ci-rub" rows="3" placeholder="Раскрытие темы | 5&#10;Аргументация | 5&#10;Оформление | 2">${esc((d.rubric || []).map(c => c.c + ' | ' + c.max).join('\n'))}</textarea><div class="hint">Каждая строка: критерий | максимальный балл. Ученик увидит критерии до сдачи.</div></div>` : ''}
    <div class="row"><div class="field"><label class="f" for="ci-due">Срок выполнения</label><input id="ci-due" type="date" value="${esc((it && it.due) || '')}"></div></div>
    <div class="field"><label class="f" for="ci-note">Комментарий для учеников</label><input id="ci-note" maxlength="300" placeholder="Например: обратите внимание на задачи 3–5" value="${esc(d.note || '')}"></div>
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>${tr('cancel')}</button><button class="btn p" type="submit">${tr('save')}</button></div></form>`);
  (own ? $('ci-title') : $('ci-due')).focus();
  if ($('ci-assign')) $('ci-assign').onchange = e => { $('ci-rubw').hidden = !e.target.checked; };
  if ($('ci-ai')) $('ci-ai').onclick = () => { const t = $('ci-title').value.trim(); if (t.length < 3) { toast('Сначала укажите название'); return $('ci-title').focus(); }
    aiFill($('ci-ai'), `${$('ci-assign').checked ? 'Составь практическое задание' : 'Напиши краткий конспект'} по теме «${t}» для класса «${CLS.data ? CLS.data.cls.name : ''}». ${$('ci-desc').value ? 'Пояснение учителя: ' + $('ci-desc').value + '.' : ''} Используй разметку: # заголовок, ## подзаголовок, - список, **жирный**, | таблица |. ${$('ci-assign').checked ? 'Укажи, что нужно сдать и по каким критериям будет оценка.' : 'В конце дай 2–3 вопроса для самопроверки, ответы спрячь в блок «:::spoiler Ответы» … «:::».'} Объём — до одной страницы.`, txt => { $('ci-body').value = txt; }); };
  $('ciForm').onsubmit = async e => {
    e.preventDefault(); const f = e.target, data = Object.assign({}, d, { note: $('ci-note').value.trim() }), errs = {};
    if (own) {
      const newUrl = $('ci-url').value.trim(), file = $('ci-file').files[0];
      Object.assign(data, { title: $('ci-title').value.trim(), desc: $('ci-desc').value.trim(), body: $('ci-body').value, assign: $('ci-assign').checked,
        rubric: $('ci-assign').checked ? $('ci-rub').value.split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p[0] && +p[1] > 0).map(p => ({ c: p[0], max: +p[1] })) : [] });
      if (newUrl || !d.url || !d.url.startsWith('data:')) { data.url = newUrl; if (newUrl !== d.url) data.fileName = ''; }
      if (!data.title) errs['ci-title'] = tr('errReq'); if (newUrl && !/^https?:\/\/\S+$/i.test(newUrl)) errs['ci-url'] = tr('errUrl');
      if (file && file.size > fileLimit()) errs['ci-file'] = sizeErr();
      if (!showErrs(f, errs)) return;
      if (file) {
        const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = `Загрузка ${(file.size / 1048576).toFixed(1)} МБ…`;
        try { data.url = await uploadMedia(file); data.fileName = file.name; }
        catch (er) { btn.disabled = false; btn.textContent = tr('save'); return showErrs(f, { 'ci-file': er.message }); }
      }
    }
    if (!showErrs(f, errs)) return;
    const patch = { data, due: $('ci-due').value || null };
    if (it) await clsRun(() => CLA().updateItem(CLS.id, it.id, patch), 'Сохранено');
    else await clsRun(() => CLA().addItems(CLS.id, [patch]), 'Материал добавлен');
    closeModal(); renderClass(true);
  };
}
function pickerDialog() {
  const have = new Set((CLS.data.items || []).filter(i => i.resource_id != null).map(i => +i.resource_id)), sel = new Set();
  openModal(`${dlgHead('Добавить из каталога ЦОР')}<div class="dlg-body">
    <div class="row" style="margin-bottom:10px"><input id="pk-q" type="search" placeholder="${tr('search')}" data-autofocus style="flex:2 1 220px"><select id="pk-d"><option value="">Все дисциплины</option>${Object.entries(TAX.disc).map(([k, l]) => `<option value="${k}">${esc(l[S.lang] || l.ru)}</option>`).join('')}</select></div>
    <div class="pk-list" id="pk-list"></div>
    <div class="row tight" style="margin-top:14px;align-items:flex-end"><div><label class="f" for="pk-due">${x('Срок')} (необязательно)</label><input id="pk-due" type="date" style="width:auto"></div><span style="flex:1"></span><button class="btn" data-close>${tr('cancel')}</button><button class="btn p" id="pk-ok" disabled>Добавить</button></div></div>`, 'wide');
  const draw = () => {
    const q = $('pk-q').value.trim().toLowerCase(), dd = $('pk-d').value;
    const list = S.res.filter(r => (!dd || r.disc === dd) && (!q || [...Object.values(r.t || {}), ...(r.tags || [])].join(' ').toLowerCase().includes(q)));
    $('pk-list').innerHTML = list.length ? list.map(r => { const f = fmtOf(r), on = have.has(r.id);
      return `<label class="pk ${on ? 'have' : ''}"><input type="checkbox" value="${r.id}" ${on ? 'checked disabled' : sel.has(r.id) ? 'checked' : ''}><span class="ico">${f.icon}</span><span class="grow"><b>${esc(loc(r.t))}</b><small class="muted">${esc((TAX.disc[r.disc] || {})[S.lang] || '')} · ${esc(f[S.lang] || f.ru)}${on ? ' · уже в классе' : ''}</small></span></label>`; }).join('')
      : `<p class="muted" style="text-align:center;padding:20px">${tr('empty')}</p>`;
  };
  draw(); $('pk-q').oninput = draw; $('pk-d').onchange = draw;
  $('pk-list').onchange = e => { const v = +e.target.value; e.target.checked ? sel.add(v) : sel.delete(v); $('pk-ok').disabled = !sel.size; $('pk-ok').textContent = sel.size ? `Добавить (${sel.size})` : 'Добавить'; };
  $('pk-ok').onclick = async () => {
    $('pk-ok').disabled = true; const due = $('pk-due').value || null;
    await clsRun(() => CLA().addItems(CLS.id, [...sel].map(id => ({ resource_id: id, due }))), `Добавлено материалов: ${sel.size}`);
    closeModal(); renderClass(true);
  };
}
async function toClassDialog(r) {
  const got = await clsRun(() => CLA().list()); if (got === FAIL) return;
  const list = got.filter(c => c.owner === UID);
  if (!list.length) { closeModal(); toast('Сначала создайте класс'); CLS.id = null; go('cls'); return; }
  openModal(`${dlgHead('👥 Добавить в класс')}<form class="dlg-body" id="tcForm"><p><b>${esc(loc(r.t))}</b></p>
    <div class="field"><label class="f">Классы</label><div class="pk-list" style="max-height:260px">${list.map(c => `<label class="pk"><input type="checkbox" value="${esc(c.id)}"><span class="cls-ic sm" style="--c:${esc(c.color)}">${esc(initials(c.name))}</span><span class="grow"><b>${esc(c.name)}</b><small class="muted">👥 ${c.nMembers} · 📚 ${c.nItems}</small></span></label>`).join('')}</div></div>
    <div class="field"><label class="f" for="tc-due">${x('Срок')} (необязательно)</label><input id="tc-due" type="date" style="width:auto"></div>
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>${tr('cancel')}</button><button class="btn p" type="submit">Добавить</button></div></form>`);
  $('tcForm').onsubmit = async e => {
    e.preventDefault(); const ids = [...e.target.querySelectorAll('input[type=checkbox]:checked')].map(x => x.value); if (!ids.length) return toast('Выберите хотя бы один класс');
    const due = $('tc-due').value || null;
    for (const cid of ids) await clsRun(() => CLA().addItems(cid, [{ resource_id: r.id, due }]));
    closeModal(); toast(`Добавлено в классов: ${ids.length}`);
  };
}
function progressCsv(D) {
  const q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
  const head = ['Ученик', 'Почта', ...D.items.map((it, n) => `${n + 1}. ${itemView(it).title}`), 'Выполнено, %'];
  const rows = D.members.map(m => { let d = 0; const cells = D.items.map(it => { const p = D.progress.find(x => x.item_id === it.id && x.user_id === m.user_id); if (p && p.done) { d++; return p.score || '+'; } return ''; });
    return [m.name, m.email, ...cells, D.items.length ? Math.round(d / D.items.length * 100) : 0]; });
  dl(`progress-${D.cls.name.replace(/[^\wА-Яа-яЁё -]/g, '').slice(0, 40)}.csv`, '﻿' + [head, ...rows].map(r => r.map(q).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
}
/* Тест, открытый из класса: результат автоматически попадает в прогресс */
function onQuizDone(r, ok, wrong) { onActivityDone(r, `${ok}/${r.quiz.length}`, { wrong: wrong || [], total: r.quiz.length }); }
/* Аналитика: ученик открыл материал класса */
function markOpened(ctx) { if (!ctx || !CLS.data || CLS.data.isOwner) return; CLA().setOpened(ctx.cid, ctx.iid).catch(() => {}); }

/* --- Приглашение по ссылке ?join=КОД --- */
(function captureJoin() {
  const p = new URLSearchParams(location.search), code = p.get('join');
  if (!code) return;
  store.raw.set('eh_join', code.toUpperCase(), true);
  p.delete('join'); history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + '#cls');
})();
function checkPendingJoin() {
  const code = store.raw.get('eh_join', null, true); if (!code) return;
  if (ME && $('modal').classList.contains('on')) return setTimeout(checkPendingJoin, 800);   // ждём, пока закроется окно входа
  if (!ME) return authOpen('login', 'Войдите или зарегистрируйтесь, чтобы присоединиться к классу по приглашению');
  store.raw.del('eh_join');
  openModal(`${dlgHead('👥 Приглашение в класс')}<div class="dlg-body"><p>Вас пригласили в класс с кодом <b class="kbd">${esc(code)}</b>.</p><p class="muted">После вступления вы увидите материалы класса, а преподаватель — ваш прогресс.</p>
    <div class="row tight" style="justify-content:flex-end"><button class="btn" data-close>${x('Не сейчас')}</button><button class="btn p" id="pjOk">${x('Присоединиться')}</button></div></div>`);
  $('pjOk').onclick = () => { closeModal(); joinByCode(code); };
}
