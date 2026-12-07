/* EduHub Studio · 8. КОМАНДНАЯ ПАЛИТРА (Ctrl+K или «/»): быстрый переход, поиск и действия */
/* =========================================================
   8. КОМАНДНАЯ ПАЛИТРА (Ctrl+K или «/»): быстрый переход, поиск и действия
   ========================================================= */
let CK = { items: [], i: 0 };
function cmdkItems(q) {
  q = q.trim().toLowerCase();
  const match = s => !q || String(s).toLowerCase().includes(q);
  const nav = VIEWS.filter(([id]) => (id !== 'me' || ME) && !(['vid', 'pack', 'game'].includes(id) && ME && !canVid())).map(([id]) => ({ g: 'k_nav', ic: { dash: '🏠', cat: '📚', cls: '👥', pack: '⚡', game: '🎮', inf: '📊', vid: '🎬', ar: '🕶️', me: '👤' }[id], t: tr('nav_' + id), run: () => go(id) }));
  const acts = [
    { ic: '🌓', t: tr('k_theme'), run: () => $('themeBtn').click() },
    S.admin && { ic: '➕', t: tr('k_new'), run: () => { go('cat'); openForm(); } },
    { ic: '🔗', t: tr('share'), run: () => $('shareBtn').click() },
    ...['ru', 'kk', 'en'].filter(l => l !== S.lang).map(l => ({ ic: '🌐', t: 'Язык / Language: ' + l.toUpperCase(), run: () => { $('lang').value = l; $('lang').onchange({ target: $('lang') }); } })),
    ME ? { ic: '🚪', t: tr('a_logout'), run: logout } : { ic: '🔑', t: tr('a_login') + ' / ' + tr('a_register'), run: () => authOpen('login') }
  ].filter(Boolean).map(a => Object.assign({ g: 'k_act' }, a));
  const res = S.res.filter(r => !q ? false : [...Object.values(r.t || {}), ...(r.tags || [])].join(' ').toLowerCase().includes(q)).slice(0, 8)
    .map(r => ({ g: 'k_res', ic: fmtOf(r).icon, t: loc(r.t), sub: (TAX.disc[r.disc] || {})[S.lang] || '', run: () => openViewer(r.id) }));
  return [...nav.filter(x => match(x.t)), ...res, ...acts.filter(x => match(x.t))];
}
function cmdkDraw() {
  let last = '', html = '';
  CK.items.forEach((x, n) => { if (x.g !== last) { html += `<div class="cmdk-g">${tr(x.g)}</div>`; last = x.g; }
    html += `<button class="cmdk-i ${n === CK.i ? 'on' : ''}" data-ck="${n}"><span class="ic">${x.ic}</span><span><b>${esc(x.t)}</b>${x.sub ? `<small class="muted">${esc(x.sub)}</small>` : ''}</span></button>`; });
  $('ckList').innerHTML = html || `<p class="muted" style="text-align:center;padding:28px">${tr('k_none')}</p>`;
  const on = $('ckList').querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
}
function openCmdk() {
  closeMenu();
  openModal(`<div class="cmdk-in"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="ckIn" placeholder="${tr('k_ph')}" autocomplete="off" data-autofocus><span class="kbd">Esc</span></div>
    <div class="cmdk-list" id="ckList"></div><div class="cmdk-foot"><span><span class="kbd">↑↓</span> ${tr('k_move')}</span><span><span class="kbd">Enter</span> ${tr('k_open')}</span><span><span class="kbd">Esc</span> ${tr('k_close')}</span></div>`, 'cmdk');
  const inp = $('ckIn'), upd = () => { CK.items = cmdkItems(inp.value); CK.i = 0; cmdkDraw(); };
  inp.oninput = upd; upd(); inp.focus();
  inp.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = CK.items.length; if (n) { CK.i = (CK.i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; cmdkDraw(); } }
    if (e.key === 'Enter' && CK.items[CK.i]) { e.preventDefault(); const x = CK.items[CK.i]; closeModal(); x.run(); }
  };
  $('ckList').onclick = e => { const b = e.target.closest('[data-ck]'); if (b) { const x = CK.items[+b.dataset.ck]; closeModal(); x.run(); } };
}
$('qsBtn').onclick = openCmdk;
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return $('modal').classList.contains('on') && $('ckIn') ? closeModal() : openCmdk(); }
  if (e.key === '/' && !typing && !$('modal').classList.contains('on')) { e.preventDefault(); openCmdk(); }
  if (e.key === 'Escape') closeMenu();
});
