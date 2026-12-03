/* EduHub Studio · ОБЛАКО (Supabase): вход, профили, синхронизация личных данных и каталога */
/* =========================================================
   ОБЛАКО (Supabase): вход, профили, синхронизация личных данных и каталога
   ========================================================= */
const REDIRECT = location.origin + location.pathname;
const isUuid = s => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ''));
/* Администратор работает как преподаватель (role = 'teacher') и дополнительно видит панель администрирования */
const fromRow = p => ({ id: p.id, name: p.name || '', email: p.email || '', role: (p.role === 'teacher' || p.role === 'admin') ? 'teacher' : 'student', admin: p.role === 'admin', pending: p.requested_role === 'teacher', org: p.org || '', color: p.color || AV_COLORS[0],
  created: Date.parse(p.created_at) || Date.now(), lastLogin: p.last_login ? Date.parse(p.last_login) : Date.now() });
let SYNC_STATE = 'ok';
function setSync(s) { SYNC_STATE = s; const el = $('syncDot'); if (el) { el.dataset.s = s; el.title = tr('sync_' + s); } }
function cloudErr(e) { console.warn('Supabase:', e); setSync('err'); toast('⚠ ' + tr('c_err') + (e && e.message ? ': ' + e.message : '')); }

/* Личные данные: изменения копятся ~0,7 с и отправляются одним запросом */
const SYNC = { q: {}, t: 0 };
function queueSync(uid, k, v) { (SYNC.q[uid] = SYNC.q[uid] || {})[k] = v; setSync('wait'); clearTimeout(SYNC.t); SYNC.t = setTimeout(flushSync, 700); }
async function flushSync() {
  clearTimeout(SYNC.t); const q = SYNC.q; SYNC.q = {};
  const rows = []; Object.entries(q).forEach(([uid, kv]) => Object.entries(kv).forEach(([key, value]) => rows.push({ user_id: uid, key, value: value === undefined ? null : value, updated_at: new Date().toISOString() })));
  if (!rows.length) return;
  const { error } = await sb.from('user_data').upsert(rows);
  if (error) cloudErr(error); else setSync('ok');
}
document.addEventListener('visibilitychange', () => { if (CLOUD && document.visibilityState === 'hidden') flushSync(); });
async function pullUserData(uid) {
  const { data, error } = await sb.from('user_data').select('key,value').eq('user_id', uid);
  if (error) return cloudErr(error);
  const got = new Set();
  data.forEach(r => { if (!PER_USER.has(r.key)) return; got.add(r.key); try { localStorage.setItem(r.key + '@' + uid, JSON.stringify(r.value)); } catch (e) {} });
  // То, что есть только локально (например, сделано офлайн), отправляем в облако
  PER_USER.forEach(k => { if (got.has(k)) return; try { const v = localStorage.getItem(k + '@' + uid); if (v !== null) queueSync(uid, k, JSON.parse(v)); } catch (e) {} });
}

/* Каталог: загружаем общий список, а изменения отправляем «разницей» с последним снимком */
let RES_SNAP = new Map();
const snapRes = () => { RES_SNAP = new Map(S.res.map(r => [r.id, JSON.stringify(r)])); };
const resRow = r => ({ id: r.id, data: r, author: isUuid(r.author) ? r.author : null, updated_at: new Date().toISOString() });
async function loadCloudRes() {
  const { data, error } = await sb.from('resources').select('id,data,author');
  if (error) return cloudErr(error);
  if (!data.length) {                       // пустая база: первый преподаватель загружает демо-каталог
    if (ME && ME.role === 'teacher') {
      S.res.forEach(r => { if (!isUuid(r.author)) r.author = null; });
      const { error: e2 } = await sb.from('resources').upsert(S.res.map(resRow));
      if (e2) return cloudErr(e2); toast(tr('c_seeded'));
    }
    snapRes(); return;
  }
  S.res = data.map(r => Object.assign({}, r.data, { id: r.id, author: r.author })).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  snapRes();
  const up = upgradeRes(S.res);           // новое содержимое каталога: преподаватель сохраняет его в облако, остальные видят локально
  if (up) { S.res = up; if (ME && ME.role === 'teacher') { saveRes(); toast(tr('c_upgraded')); } else snapRes(); }
  try { localStorage.setItem('eh_res', JSON.stringify(S.res)); } catch (e) {}
  if (CUR === 'cat') renderCat(); if (CUR === 'dash') renderDash(); if (CUR === 'me') renderMe();
}
async function syncRes() {
  if (!UID) return;
  const cur = new Map(S.res.map(r => [r.id, r])), up = [], del = [];
  cur.forEach((r, id) => { if (RES_SNAP.get(id) !== JSON.stringify(r)) up.push(resRow(r)); });
  RES_SNAP.forEach((_, id) => { if (!cur.has(id)) del.push(id); });
  if (!up.length && !del.length) return;
  setSync('wait'); LAST_OWN_SYNC = Date.now();     // свои изменения не перезагружают каталог через Realtime
  const r1 = up.length ? await sb.from('resources').upsert(up) : {};
  const r2 = del.length ? await sb.from('resources').delete().in('id', del) : {};
  const err = r1.error || r2.error;
  if (err) { cloudErr(err); return loadCloudRes(); }   // не прошло правило доступа — возвращаем данные из облака
  snapRes(); setSync('ok');
}

/* Вход в облачный аккаунт: профиль → личные данные → интерфейс */
let ENTERING = false;
async function cloudEnter(session, quiet) {
  ENTERING = true;
  try {
    const u = session.user, uid = u.id;
    let { data: p, error } = await sb.from('profiles').select('*').eq('id', uid).maybeSingle();
    if (error) cloudErr(error);
    if (!p) p = { id: uid, name: (u.user_metadata || {}).name || (u.email || '').split('@')[0], email: u.email, role: (u.user_metadata || {}).role, created_at: u.created_at };
    const me = fromRow(p); store.raw.set('eh_cme', me);
    await pullUserData(uid);
    const moved = adoptGuestData(uid);
    switchUser(uid);
    if (moved) { PER_USER.forEach(k => { const v = store.get(k, undefined); if (v !== undefined) queueSync(uid, k, v); }); if (!quiet) setTimeout(() => toast(tr('a_moved')), 2600); }
    sb.from('profiles').update({ last_login: new Date().toISOString() }).eq('id', uid).then(() => {});
    await loadCloudRes();
    return me;
  } finally { ENTERING = false; }
}
function cloudBoot() {
  setTimeout(realtimeStart, 1500);                   // «живые» обновления каталога и классов
  sb.auth.onAuthStateChange((ev, session) => {
    setTimeout(async () => {                       // по рекомендации Supabase — не вызываем API внутри обработчика
      if (ev === 'PASSWORD_RECOVERY') return newPasswordDialog();
      if (ENTERING) return;
      if (session && (ev === 'INITIAL_SESSION' || ev === 'SIGNED_IN') && (session.user.id !== UID || ev === 'INITIAL_SESSION')) {
        const fresh = session.user.id !== UID, me = await cloudEnter(session, !fresh);
        if (fresh && me) { closeModal(); toast(tr('a_welcome').replace('{n}', me.name.split(' ')[0])); }
      }
      if (!session && (ev === 'INITIAL_SESSION' || ev === 'SIGNED_OUT')) {
        if (UID) { store.raw.del('eh_cme'); switchUser(null); }
        if (ev === 'INITIAL_SESSION') loadCloudRes();
      }
    }, 0);
  });
}
function newPasswordDialog() {
  openModal(`${dlgHead('🔐 ' + tr('fg_t'))}<form class="dlg-body" id="npForm" novalidate><div class="form-err hide"></div>${pwField('np-pw', tr('fg_new'), 'new-password', `<div class="hint">${tr('e_pass')}</div>`)}
    <button class="btn grad" type="submit">${tr('save')}</button></form>`);
  $('np-pw').focus();
  $('npForm').onsubmit = async e => {
    e.preventDefault(); const f = e.target, pw = $('np-pw').value;
    if (!showErrs(f, validPass(pw) ? {} : { 'np-pw': tr('e_pass') })) return;
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) return showErrs(f, {}, error.message);
    closeModal(); history.replaceState(null, '', location.pathname + '#dash'); toast(tr('p_chg_ok'));
  };
}
/* Проверка текущего пароля в облаке — повторным входом */
const cloudCheckPass = async pw => !(await sb.auth.signInWithPassword({ email: ME.email, password: pw })).error;
const cloudMsg = e => {
  const m = (e && e.message) || '';
  if (/invalid login credentials/i.test(m)) return tr('e_cred');
  if (/already registered|already exists/i.test(m)) return tr('e_exists');
  if (/email not confirmed/i.test(m)) return tr('e_confirm');
  if (/rate limit|too many/i.test(m)) return tr('e_rate');
  return m || tr('c_err');
};

/* Перенос гостевых данных в новый аккаунт (чтобы не потерять работу, сделанную до регистрации) */
function adoptGuestData(uid) {
  let moved = false;
  ['eh_favs', 'eh_works', 'eh_arlog', 'eh_video', 'eh_hist', 'eh_quiz', 'eh_lab', 'eh_code', 'eh_deriv', 'eh_sql'].forEach(k => {
    try { const v = localStorage.getItem(k); if (v !== null && v !== '[]' && localStorage.getItem(k + '@' + uid) === null) { localStorage.setItem(k + '@' + uid, v); localStorage.removeItem(k); moved = true; } } catch (e) {}
  });
  return moved;
}

/* Защита от перебора: 5 неудачных попыток → пауза 60 с */
const lockLeft = em => { const l = store.raw.get('eh_lock', {})[em]; return l && l.until > Date.now() ? Math.ceil((l.until - Date.now()) / 1000) : 0; };
function lockFail(em) { const L = store.raw.get('eh_lock', {}), l = L[em] || { n: 0 }; l.n++; if (l.n >= 5) { l.until = Date.now() + 60000; l.n = 0; } L[em] = l; store.raw.set('eh_lock', L); }
function lockClear(em) { const L = store.raw.get('eh_lock', {}); delete L[em]; store.raw.set('eh_lock', L); }

/* ---------- Окно входа / регистрации ---------- */
const EYE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const pwField = (id, label, ac, extra) => `<div class="field"><label class="f" for="${id}">${label}</label><div class="pw"><input id="${id}" type="password" autocomplete="${ac}" required><button type="button" data-eye="${id}" aria-label="Показать пароль">${EYE}</button></div>${extra || ''}<div class="err hide" data-err="${id}"></div></div>`;
const txField = (id, label, type, ac, val) => `<div class="field"><label class="f" for="${id}">${label}</label><input id="${id}" type="${type}" autocomplete="${ac}" value="${esc(val || '')}"><div class="err hide" data-err="${id}"></div></div>`;
function showErrs(root, errs, general) {
  root.querySelectorAll('[data-err]').forEach(p => { const x = errs[p.dataset.err]; p.textContent = x || ''; p.classList.toggle('hide', !x); });
  const g = root.querySelector('.form-err'); if (g) { g.textContent = general || ''; g.classList.toggle('hide', !general); }
  const first = Object.keys(errs)[0]; if (first) root.querySelector('#' + first).focus();
  return !Object.keys(errs).length && !general;
}
function busy(btn, on) { btn.disabled = on; btn.dataset.t = btn.dataset.t || btn.textContent; btn.textContent = on ? '…' : btn.dataset.t; }

let authAfter = null;
function authOpen(mode, msg, after) {
  authAfter = after || null; closeMenu();
  const side = `<aside class="auth-side"><span class="logo-mark" style="width:44px;height:44px"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/></svg></span>
    <h2>${tr('as_t')}</h2><p>${tr('as_x')}</p><ul>${['♥ as_1', '📊 as_2', '👥 as_3', '⌘ as_4'].map(s => { const [i, k] = s.split(' '); return `<li><span>${i}</span>${tr(k)}</li>`; }).join('')}</ul></aside>`;
  openModal(`${side}<div class="auth-main"><button class="btn sm ghost x-close" data-close aria-label="${tr('close')}">✕</button><div id="authBody"></div></div>`, 'auth');
  authRender(mode, msg);
}
function authRender(mode, msg) {
  const box = $('authBody'); if (!box) return;
  const tabs = `<div class="tabs" role="tablist"><button type="button" class="${mode === 'login' ? 'on' : ''}" data-amode="login">${tr('a_login')}</button><button type="button" class="${mode === 'register' ? 'on' : ''}" data-amode="register">${tr('a_register')}</button></div>`;
  const note = msg ? `<div class="notice" style="margin-bottom:14px">🔒 ${esc(msg)}</div>` : '';
  const noCrypto = (CLOUD || HAS_CRYPTO) ? '' : `<div class="form-err">${tr('e_crypto')}</div>`;
  const google = CLOUD && CFG.googleLogin ? `<button type="button" class="btn" id="gLogin" style="width:100%;padding:10px;margin-bottom:14px"><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> ${tr('a_google')}</button><div class="hint" style="text-align:center;margin:-6px 0 12px">${tr('a_or')}</div>` : '';
  if (mode === 'sent') { box.innerHTML = `<div style="text-align:center;padding:30px 6px"><div style="font-size:3rem">📬</div><h2>${tr('c_mail_t')}</h2><p class="muted">${esc(msg || '')}</p><button type="button" class="btn" data-amode="login">${tr('back')}</button></div>`; return; }
  if (mode === 'login') box.innerHTML = `<h2 style="margin:4px 0 2px">${tr('a_hello')}</h2><p class="muted" style="margin:0">${tr('a_hello_x')}</p>${tabs}${note}${noCrypto}${google}
    <form id="authForm" novalidate><div class="form-err hide"></div>
      ${txField('a-em', tr('a_email'), 'email', 'username', store.raw.get('eh_lastEmail', ''))}
      ${pwField('a-pw', tr('a_pass'), 'current-password')}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin:-2px 0 16px;flex-wrap:wrap"><label style="display:flex;gap:8px;align-items:center;font-size:.88rem"><input type="checkbox" id="a-rem" checked> ${tr('a_remember')}</label><button type="button" class="linkbtn" data-amode="forgot" style="font-size:.88rem">${tr('a_forgot')}</button></div>
      <button class="btn grad" style="width:100%;padding:11px" type="submit">${tr('a_login')}</button></form>`;
  if (mode === 'register') box.innerHTML = `<h2 style="margin:4px 0 2px">${tr('a_create')}</h2><p class="muted" style="margin:0">${tr(CLOUD ? 'a_note_c' : 'a_note')}</p>${tabs}${note}${noCrypto}${google}
    <form id="authForm" novalidate><div class="form-err hide"></div>
      ${txField('r-nm', tr('a_name'), 'text', 'name')}
      ${txField('r-em', tr('a_email'), 'email', 'email')}
      <div class="field"><label class="f">${tr('a_role')}</label><div class="roles">
        <label><input type="radio" name="r-role" value="teacher" checked><span style="font-size:1.4rem">👨‍🏫</span><span><b>${tr('a_teacher')}</b><small class="muted">${tr('a_teacher_x')}</small></span></label>
        <label><input type="radio" name="r-role" value="student"><span style="font-size:1.4rem">🎓</span><span><b>${tr('a_student')}</b><small class="muted">${tr('a_student_x')}</small></span></label></div>${CLOUD ? `<div class="hint">${tr('rq_note')}</div>` : ''}</div>
      ${pwField('r-pw', tr('a_pass'), 'new-password', `<div class="meter" id="r-meter" data-s="0"><i></i><i></i><i></i><i></i></div><div class="hint" id="r-hint">${tr('e_pass')}</div>`)}
      ${pwField('r-pw2', tr('a_pass2'), 'new-password')}
      <button class="btn grad" style="width:100%;padding:11px" type="submit">${tr('a_create')}</button></form>`;
  if (mode === 'forgot') box.innerHTML = `<button type="button" class="linkbtn" data-amode="login" style="margin-bottom:10px">${tr('back')}</button><h2 style="margin:4px 0 2px">${tr('fg_t')}</h2><p class="muted">${tr(CLOUD ? 'fg_x_c' : 'fg_x')}</p>${noCrypto}
    <form id="authForm" novalidate><div class="form-err hide"></div>
      ${txField('f-em', tr('a_email'), 'email', 'username', store.raw.get('eh_lastEmail', ''))}
      ${CLOUD ? '' : txField('f-cd', tr('fg_code'), 'text', 'one-time-code') + pwField('f-pw', tr('fg_new'), 'new-password', `<div class="hint">${tr('e_pass')}</div>`)}
      <button class="btn grad" style="width:100%;padding:11px" type="submit">${tr('fg_go')}</button></form>`;
  const f = $('authForm'); f.dataset.mode = mode; f.onsubmit = authSubmit;
  const g = $('gLogin'); if (g) g.onclick = async () => { const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: REDIRECT } }); if (error) showErrs(f, {}, cloudMsg(error)); };
  const emIn = f.querySelector('input[type=email]');
  ((mode !== 'register' && emIn && emIn.value) ? f.querySelector('input[type=password]') : f.querySelector('input')).focus();
  const pw = $('r-pw'); if (pw) pw.oninput = () => { const s = pwScore(pw.value); $('r-meter').dataset.s = s; $('r-hint').textContent = pw.value ? tr('s' + s) : tr('e_pass'); };
}
$('modal').addEventListener('click', e => {
  const m = e.target.closest('[data-amode]'); if (m) return authRender(m.dataset.amode);
  const eye = e.target.closest('[data-eye]'); if (eye) { const i = $(eye.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; }
});
async function authSubmit(e) {
  e.preventDefault();
  const f = e.target, mode = f.dataset.mode, v = id => (f.querySelector('#' + id) || {}).value || '', btn = f.querySelector('[type=submit]');
  if (CLOUD) return cloudSubmit(f, mode, v, btn);
  if (!HAS_CRYPTO) return showErrs(f, {}, tr('e_crypto'));
  if (mode === 'login') {
    const em = normEmail(v('a-em')), pw = v('a-pw'), errs = {};
    if (!validEmail(em)) errs['a-em'] = tr('e_email'); if (!pw) errs['a-pw'] = tr('errReq');
    if (!showErrs(f, errs)) return;
    const left = lockLeft(em); if (left) return showErrs(f, {}, tr('e_lock').replace('{n}', left));
    busy(btn, true);
    const u = getUsers().find(x => x.email === em);
    const ok = u ? await checkSecret(pw, u.pw) : (await pbkdf2(pw, rndB64(16), ITER), false);   // одинаковое время ответа
    busy(btn, false);
    if (!ok) { lockFail(em); return showErrs(f, {}, tr('e_cred')); }
    lockClear(em); store.raw.set('eh_lastEmail', em);
    setSession(u.id, $('a-rem').checked); closeModal();
    switchUser(u.id); updateMe({ lastLogin: Date.now() }); logAct('🔑', 'Вход в аккаунт');
    toast(tr('a_welcome').replace('{n}', u.name.split(' ')[0]));
  }
  if (mode === 'register') {
    const nm = v('r-nm').trim(), em = normEmail(v('r-em')), pw = v('r-pw'), role = (f.querySelector('[name=r-role]:checked') || {}).value || 'student', errs = {};
    if (nm.length < 2 || nm.length > 60) errs['r-nm'] = tr('e_name');
    if (!validEmail(em)) errs['r-em'] = tr('e_email'); else if (getUsers().some(x => x.email === em)) errs['r-em'] = tr('e_exists');
    if (!validPass(pw)) errs['r-pw'] = tr('e_pass'); else if (pw !== v('r-pw2')) errs['r-pw2'] = tr('e_pass2');
    if (!showErrs(f, errs)) return;
    busy(btn, true);
    const code = recoveryCode();
    const u = { id: 'u' + Date.now().toString(36) + rndB64(4).replace(/[^a-z0-9]/gi, ''), name: nm, email: em, role, org: '', color: AV_COLORS[getUsers().length % AV_COLORS.length],
      created: Date.now(), lastLogin: Date.now(), pw: await makeSecret(pw), rec: await makeSecret(code.replace(/-/g, '')) };
    busy(btn, false);
    saveUsers([...getUsers(), u]); store.raw.set('eh_lastEmail', em);
    const moved = adoptGuestData(u.id);
    setSession(u.id, true); switchUser(u.id); logAct('🎉', 'Аккаунт создан');
    showRecovery(code, () => { toast(tr('a_created').replace('{n}', nm.split(' ')[0])); if (moved) setTimeout(() => toast(tr('a_moved')), 2600); });
  }
  if (mode === 'forgot') {
    const em = normEmail(v('f-em')), cd = normCode(v('f-cd')).replace(/-/g, ''), pw = v('f-pw'), errs = {};
    if (!validEmail(em)) errs['f-em'] = tr('e_email'); if (!cd) errs['f-cd'] = tr('errReq'); if (!validPass(pw)) errs['f-pw'] = tr('e_pass');
    if (!showErrs(f, errs)) return;
    const left = lockLeft('rec:' + em); if (left) return showErrs(f, {}, tr('e_lock').replace('{n}', left));
    busy(btn, true);
    const u = getUsers().find(x => x.email === em), ok = u && await checkSecret(cd, u.rec);
    if (!ok) { busy(btn, false); lockFail('rec:' + em); return showErrs(f, {}, tr('e_code')); }
    const sec = await makeSecret(pw); busy(btn, false);
    saveUsers(getUsers().map(x => x.id === u.id ? Object.assign({}, x, { pw: sec }) : x)); lockClear('rec:' + em);
    authRender('login'); toast(tr('fg_ok'));
  }
}
async function cloudSubmit(f, mode, v, btn) {
  if (mode === 'login') {
    const em = normEmail(v('a-em')), pw = v('a-pw'), errs = {};
    if (!validEmail(em)) errs['a-em'] = tr('e_email'); if (!pw) errs['a-pw'] = tr('errReq');
    if (!showErrs(f, errs)) return;
    const left = lockLeft(em); if (left) return showErrs(f, {}, tr('e_lock').replace('{n}', left));
    busy(btn, true); ENTERING = true;
    const { data, error } = await sb.auth.signInWithPassword({ email: em, password: pw });
    if (error) { ENTERING = false; busy(btn, false); if (/invalid/i.test(error.message)) lockFail(em); return showErrs(f, {}, cloudMsg(error)); }
    lockClear(em); store.raw.set('eh_lastEmail', em);
    const me = await cloudEnter(data.session); busy(btn, false); closeModal();
    logAct('🔑', 'Вход в аккаунт'); toast(tr('a_welcome').replace('{n}', me.name.split(' ')[0]));
  }
  if (mode === 'register') {
    const nm = v('r-nm').trim(), em = normEmail(v('r-em')), pw = v('r-pw'), role = (f.querySelector('[name=r-role]:checked') || {}).value || 'student', errs = {};
    if (nm.length < 2 || nm.length > 60) errs['r-nm'] = tr('e_name');
    if (!validEmail(em)) errs['r-em'] = tr('e_email');
    if (!validPass(pw)) errs['r-pw'] = tr('e_pass'); else if (pw !== v('r-pw2')) errs['r-pw2'] = tr('e_pass2');
    if (!showErrs(f, errs)) return;
    busy(btn, true); ENTERING = true;
    const { data, error } = await sb.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: REDIRECT, data: { name: nm, role, color: AV_COLORS[Math.floor(Math.random() * AV_COLORS.length)] } } });
    if (error) { ENTERING = false; busy(btn, false); return showErrs(f, {}, cloudMsg(error)); }
    store.raw.set('eh_lastEmail', em);
    if (!data.session) {                  // включено подтверждение почты: вход — по ссылке из письма
      ENTERING = false; busy(btn, false);
      // Supabase не сообщает о существующей почте (защита от перебора): пустой identities — признак повтора
      if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) return showErrs(f, { 'r-em': tr('e_exists') });
      return authRender('sent', tr('c_mail_x').replace('{e}', em));
    }
    const me = await cloudEnter(data.session); busy(btn, false); closeModal();
    logAct('🎉', 'Аккаунт создан'); toast(tr('a_created').replace('{n}', me.name.split(' ')[0]));
  }
  if (mode === 'forgot') {
    const em = normEmail(v('f-em'));
    if (!showErrs(f, validEmail(em) ? {} : { 'f-em': tr('e_email') })) return;
    busy(btn, true);
    const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: REDIRECT });
    busy(btn, false);
    if (error) return showErrs(f, {}, cloudMsg(error));
    authRender('sent', tr('c_reset_x').replace('{e}', em));
  }
}
function showRecovery(code, done) {
  openModal(`${dlgHead('🔐 ' + tr('rec_t'))}<div class="dlg-body"><p class="muted">${tr('rec_x')}</p><div class="code" id="recCode">${code}</div>
    <div class="row tight" style="margin-top:14px"><button class="btn" id="recCp">${tr('rec_copy')}</button><button class="btn" id="recDl">${tr('rec_dl')}</button><span style="flex:1"></span><button class="btn grad" id="recOk">${tr('rec_done')}</button></div></div>`);
  $('recCp').onclick = () => navigator.clipboard && navigator.clipboard.writeText(code).then(() => toast('✓'));
  $('recDl').onclick = () => dl('eduhub-recovery-code.txt', `EduHub Studio — ${tr('rec_t')}\n${ME ? ME.email : ''}\n\n${code}\n`);
  $('recOk').onclick = () => { closeModal(); if (done) done(); };
}
async function logout() {
  logAct('🚪', 'Выход из аккаунта'); closeMenu(); closeModal();
  if (CLOUD) { ENTERING = true; await flushSync(); await sb.auth.signOut().catch(() => {}); store.raw.del('eh_cme'); ENTERING = false; }
  store.raw.del('eh_session'); switchUser(null); toast(tr('a_bye'));
}

/* ---------- Кнопка аккаунта и меню ---------- */
function renderAcc() {
  const s = $('accSlot'); if (!s) return;
  s.innerHTML = ME ? `<button class="acc-btn" id="accBtn" aria-haspopup="menu">${avatarHTML(ME)}<span>${esc(ME.name.split(' ')[0])}</span></button>`
    : `<button class="btn grad" data-auth="login">${tr('a_login')}</button>`;
}
function railUser() {
  return ME ? `<button class="ucard" data-go="me">${avatarHTML(ME)}<div><b>${esc(ME.name)}</b><small class="muted">${roleName(ME.role)}</small></div></button>`
    : `<button class="ucard" data-auth="login"><span class="avatar" style="--c:#8a94a3">?</span><div><b>${tr('a_login')}</b><small class="muted">${tr('a_register')}</small></div></button>`;
}
function closeMenu() { const m = document.querySelector('.menu'); if (m) m.remove(); }
function openMenu(anchor) {
  closeMenu(); const r = anchor.getBoundingClientRect(), m = document.createElement('div');
  m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = `<div class="mh"><b>${esc(ME.name)}</b><small class="muted">${esc(ME.email)}</small><div style="margin-top:6px"><span class="role-badge">${ME.role === 'teacher' ? '👨‍🏫' : '🎓'} ${roleName(ME.role)}</span></div></div>
    <button data-mi="me">👤 ${tr('nav_me')}</button><button data-mi="favs">♥ ${tr('p_favs')}</button><button data-mi="set">⚙️ ${tr('p_set')}</button><button data-mi="cmd">⌘ ${tr('qs')} <span class="kbd" style="margin-left:auto">Ctrl K</span></button><button data-mi="install">📲 Установить как приложение</button>
    <button data-mi="out" class="bad">🚪 ${tr('a_logout')}</button>`;
  document.body.appendChild(m);
  m.style.top = (r.bottom + 8) + 'px'; m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + 'px';
  m.onclick = e => { const b = e.target.closest('[data-mi]'); if (!b) return; const a = b.dataset.mi; closeMenu();
    if (a === 'me') { ME_TAB = 'over'; go('me'); } if (a === 'set') { ME_TAB = 'set'; go('me'); } if (a === 'favs') { CS.favOnly = true; go('cat'); } if (a === 'cmd') openCmdk(); if (a === 'install') installApp(); if (a === 'out') logout(); };
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-auth]'); if (a) return authOpen(a.dataset.auth);
  const b = e.target.closest('#accBtn'); if (b) { e.stopPropagation(); return document.querySelector('.menu') ? closeMenu() : openMenu(b); }
  if (!e.target.closest('.menu')) closeMenu();
});

/* ---------- Страница профиля ---------- */
let ME_TAB = 'over';
function renderMe() {
  if (!ME) return;
  const L = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' }[S.lang], fd = ts => ts ? new Date(ts).toLocaleDateString(L, { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
  const fdt = ts => new Date(ts).toLocaleString(L, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const mine = S.res.filter(r => r.author === UID).length, vb = (store.get('eh_video', null) || { blocks: [] }).blocks.length;
  const tabs = [['over', 'p_over'], ['port', 'p_port'], ['set', 'p_set'], ['sec', 'p_sec'], ['data', 'p_data']].concat(CLOUD && ME.admin ? [['admin', 'p_admin']] : []);
  if (!tabs.some(t => t[0] === ME_TAB)) ME_TAB = 'over';
  let body = '';
  if (ME_TAB === 'port') body = portfolioHTML();
  if (ME_TAB === 'admin') body = `<div id="adminBox"><div class="cls-load">${x('Загрузка…')}</div></div>`;
  if (ME_TAB === 'over') {
    const acts = store.get('eh_act', []).slice(0, 12), favs = S.favs.map(id => S.res.find(r => r.id === id)).filter(Boolean);
    body = `<div class="grid s" style="margin-bottom:16px">
      <div class="stat"><i>♥</i><b>${S.favs.length}</b><span>${tr('st_fav')}</span></div><div class="stat"><i>📊</i><b>${S.works.length}</b><span>${tr('st_inf')}</span></div>
      <div class="stat"><i>🎬</i><b>${vb}</b><span>${tr('st_vid')}</span></div><div class="stat"><i>📚</i><b>${mine}</b><span>${tr('p_mine')}</span></div></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
      <div class="card"><h3>${tr('p_favs')}</h3>${favs.length ? favs.slice(0, 8).map(r => `<div class="list-row" data-open="${r.id}"><span class="ico">${fmtOf(r).icon}</span><div style="min-width:0"><b>${esc(loc(r.t))}</b><br><small>${esc((TAX.disc[r.disc] || {})[S.lang] || '')}</small></div></div>`).join('') : `<p class="muted">${tr('p_nofav')}</p>`}</div>
      <div class="card"><h3>${tr('p_act')}</h3>${acts.length ? acts.map(a => `<div class="act"><span class="dot">${esc(a.i)}</span><div><div>${esc(a.t)}</div><small>${fdt(a.ts)}</small></div></div>`).join('') : `<p class="muted">${tr('p_noact')}</p>`}</div></div>`;
  }
  if (ME_TAB === 'set') body = `<div class="card" style="max-width:640px"><form id="meForm" novalidate>
      ${txField('m-nm', tr('a_name'), 'text', 'name', ME.name)}
      ${txField('m-org', tr('a_org') + ' <small>(' + tr('a_opt') + ')</small>', 'text', 'organization', ME.org)}
      <div class="field"><label class="f">${tr('p_role')}${CLOUD ? ` <small>— ${tr('c_role')}</small>` : ''}</label><div class="roles" ${CLOUD ? 'style="opacity:.6;pointer-events:none"' : ''}>
        <label><input type="radio" name="m-role" value="teacher" ${ME.role === 'teacher' ? 'checked' : ''}><span style="font-size:1.4rem">👨‍🏫</span><span><b>${tr('a_teacher')}</b><small class="muted">${tr('a_teacher_x')}</small></span></label>
        <label><input type="radio" name="m-role" value="student" ${ME.role !== 'teacher' ? 'checked' : ''}><span style="font-size:1.4rem">🎓</span><span><b>${tr('a_student')}</b><small class="muted">${tr('a_student_x')}</small></span></label></div>
        ${CLOUD && ME.role !== 'teacher' ? (ME.pending ? `<div class="notice" style="margin-top:8px">⏳ ${tr('rq_wait')} <button type="button" class="linkbtn" data-rq="0">${tr('rq_cancel')}</button></div>`
          : `<button type="button" class="btn sm" style="margin-top:8px" data-rq="1">👨‍🏫 ${tr('rq_send')}</button>`) : ''}</div>
      <div class="field"><label class="f">${tr('p_color')}</label><div class="colors" id="m-col">${AV_COLORS.map(c => `<button type="button" data-col="${c}" class="${c === ME.color ? 'on' : ''}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div></div>
      <button class="btn grad" type="submit">${tr('save')}</button></form></div>`;
  if (ME_TAB === 'sec') body = `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
      <div class="card"><h3>${tr('p_chg')}</h3><form id="pwForm" novalidate><div class="form-err hide"></div>${pwField('c-cur', tr('p_cur'), 'current-password')}${pwField('c-new', tr('fg_new'), 'new-password', `<div class="hint">${tr('e_pass')}</div>`)}<button class="btn p" type="submit">${tr('p_chg')}</button></form></div>
      <div>${CLOUD ? `<div class="card"><h3>☁ ${tr('c_t')}</h3><p class="muted">${tr('c_x')}</p><p style="margin:0">${tr('c_state')}: <b>${tr('sync_' + SYNC_STATE)}</b></p></div>`
        : `<div class="card"><h3>${tr('p_code')}</h3><p class="muted">${tr('p_code_x')}</p><button class="btn" id="newCode">🔐 ${tr('p_newcode')}</button></div>`}
      <div class="card"><h3>${tr('a_logout')}</h3><p class="muted">${tr('p_last')}: ${fdt(ME.lastLogin || ME.created)}</p><button class="btn" data-auth-out>🚪 ${tr('a_logout')}</button></div></div></div>`;
  if (ME_TAB === 'data') body = `<div class="card"><h3>${tr('p_data')}</h3><p class="muted">${tr('p_export_x')}</p><button class="btn p" id="meExp">${tr('p_export')}</button></div>
      <div class="card danger"><h3 style="color:var(--bad)">${tr('p_del')}</h3><p class="muted">${tr('p_del_x')}</p><button class="btn bad" id="meDel">🗑 ${tr('p_del')}</button></div>`;
  $('s-me').innerHTML = `<div class="card pcard"><div class="pcover"></div><div class="phead">${avatarHTML(ME, 'lg')}<div class="meta"><h1>${esc(ME.name)}</h1>
      <div class="chips" style="gap:8px;align-items:center"><span class="role-badge">${ME.role === 'teacher' ? '👨‍🏫' : '🎓'} ${roleName(ME.role)}</span><small>${esc(ME.email)}</small>${ME.org ? `<small>· ${esc(ME.org)}</small>` : ''}<small>· ${tr('p_since')} ${fd(ME.created)}</small></div></div></div></div>
    <div class="ptabs">${tabs.map(([k, t]) => `<button class="${ME_TAB === k ? 'on' : ''}" data-ptab="${k}">${tr(t)}</button>`).join('')}</div>${body}`;
  meBind();
}
function meBind() {
  const root = $('s-me');
  root.querySelectorAll('[data-ptab]').forEach(b => b.onclick = () => { ME_TAB = b.dataset.ptab; renderMe(); });
  root.querySelectorAll('[data-open]').forEach(el => el.onclick = () => openViewer(+el.dataset.open));
  root.querySelectorAll('[data-auth-out]').forEach(b => b.onclick = logout);
  root.querySelectorAll('[data-rq]').forEach(b => b.onclick = () => { const on = b.dataset.rq === '1'; updateMe({ pending: on }); logAct('👨‍🏫', on ? 'Заявка на роль преподавателя' : 'Заявка отозвана'); toast(tr(on ? 'rq_sent' : 'rq_canceled')); renderMe(); });
  root.querySelectorAll('[data-port-print]').forEach(b => b.onclick = portfolioExport);
  if (ME_TAB === 'admin') adminView();
  root.querySelectorAll('[data-eye]').forEach(b => b.onclick = () => { const i = $(b.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; });
  const mf = $('meForm');
  if (mf) {
    let col = ME.color;
    $('m-col').onclick = e => { const b = e.target.closest('[data-col]'); if (!b) return; col = b.dataset.col; $('m-col').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
    mf.onsubmit = e => {
      e.preventDefault(); const nm = $('m-nm').value.trim();
      if (!showErrs(mf, nm.length < 2 || nm.length > 60 ? { 'm-nm': tr('e_name') } : {})) return;
      const role = CLOUD ? ME.role : mf.querySelector('[name=m-role]:checked').value, roleChanged = role !== ME.role;
      updateMe(Object.assign({ name: nm, org: $('m-org').value.trim().slice(0, 100), color: col }, CLOUD ? {} : { role }));
      if (roleChanged) S.admin = role === 'teacher' && store.get('eh_admin', true);
      logAct('⚙️', 'Профиль обновлён'); applyStatic(); renderNav(); renderMe(); toast(tr('p_saved'));
    };
  }
  const pf = $('pwForm');
  if (pf) pf.onsubmit = async e => {
    e.preventDefault(); const cur = $('c-cur').value, nw = $('c-new').value, btn = pf.querySelector('[type=submit]');
    if (!showErrs(pf, !validPass(nw) ? { 'c-new': tr('e_pass') } : {})) return;
    busy(btn, true); const ok = CLOUD ? await cloudCheckPass(cur) : await checkSecret(cur, ME.pw);
    if (!ok) { busy(btn, false); return showErrs(pf, { 'c-cur': tr('e_cred') }); }
    if (CLOUD) { const { error } = await sb.auth.updateUser({ password: nw }); if (error) { busy(btn, false); return showErrs(pf, {}, cloudMsg(error)); } }
    else updateMe({ pw: await makeSecret(nw) });
    busy(btn, false); pf.reset(); logAct('🔒', 'Пароль изменён'); toast(tr('p_chg_ok'));
  };
  const nc = $('newCode');
  if (nc) nc.onclick = async () => { const code = recoveryCode(); updateMe({ rec: await makeSecret(code.replace(/-/g, '')) }); logAct('🔐', 'Создан новый код восстановления'); showRecovery(code); };
  const ex = $('meExp');
  if (ex) ex.onclick = () => {
    const prof = Object.assign({}, ME); delete prof.pw; delete prof.rec;
    dl('eduhub-my-data.json', JSON.stringify({ app: 'eduhub-user', v: 1, exported: new Date().toISOString(), profile: prof, favs: S.favs, works: S.works, video: store.get('eh_video', null),
      arlog: S.alog, history: store.get('eh_hist', []), activity: store.get('eh_act', []), resources: S.res.filter(r => r.author === UID) }, null, 1), 'application/json');
  };
  const del = $('meDel');
  if (del) del.onclick = () => {
    openModal(`${dlgHead(tr('p_del'))}<form class="dlg-body" id="delForm" novalidate><p>${tr('p_del_x')}</p>${pwField('d-pw', tr('p_confirm'), 'current-password')}
      <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>${tr('cancel')}</button><button class="btn p" style="background:var(--bad);border-color:var(--bad)" type="submit">${tr('p_del')}</button></div></form>`);
    $('d-pw').focus();
    $('delForm').onsubmit = async e => {
      e.preventDefault(); const f = e.target;
      if (!(CLOUD ? await cloudCheckPass($('d-pw').value) : await checkSecret($('d-pw').value, ME.pw))) return showErrs(f, { 'd-pw': tr('e_cred') });
      const id = UID;
      if (CLOUD) {
        const { error } = await sb.rpc('delete_me'); if (error) return showErrs(f, {}, cloudMsg(error));
        ENTERING = true; SYNC.q = {}; await sb.auth.signOut({ scope: 'local' }).catch(() => {}); store.raw.del('eh_cme'); ENTERING = false;
      } else saveUsers(getUsers().filter(u => u.id !== id));
      PER_USER.forEach(k => { try { localStorage.removeItem(k + '@' + id); } catch (er) {} });
      store.raw.del('eh_session'); closeModal(); switchUser(null); go('dash'); toast(tr('p_del_ok'));
    };
  };
}
