/* EduHub Studio · 12. ИНТЕРАКТИВНОЕ ВИДЕО: остановки с вопросами прямо в плеере */
/* =========================================================
   12. ИНТЕРАКТИВНОЕ ВИДЕО: остановки с вопросами прямо в плеере
   r.stops = [{ t: секунда, to: с какой секунды продолжить (необязательно), kind: 'choice' | 'open' | 'reflect', q, a: [варианты], c: верный, e: пояснение }]
   Работает с YouTube (через официальный IFrame API) и с видеофайлами (MP4/WebM).
   Перемотать вопрос нельзя: при перемотке вперёд видео остановится на пропущенном вопросе.
   ========================================================= */
let YT_API = null;
const loadYT = () => YT_API || (YT_API = new Promise((ok, no) => {
  if (window.YT && window.YT.Player) return ok(window.YT);
  const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { if (prev) prev(); ok(window.YT); };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { YT_API = null; no(new Error('Не удалось загрузить YouTube')); }; document.head.appendChild(s);
}));
const ytId = u => (String(u).match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/) || [])[1];
const fmtT = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
/* «2:15 | Вопрос | +верный | -неверный | = пояснение» → остановки */
function parseStops(text) {
  return String(text || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p.length >= 2 && /^\d+(:\d{1,2})?$/.test(p[0])).map(p => {
    const [m, s] = p[0].includes(':') ? p[0].split(':').map(Number) : [0, +p[0]], opts = p.slice(2).filter(x => /^[+-]/.test(x)), ex = (p.slice(2).find(x => x.startsWith('=')) || '').slice(1).trim();
    return opts.length >= 2 ? { t: m * 60 + s, kind: 'choice', q: p[1], a: opts.map(o => o.slice(1).trim()), c: Math.max(0, opts.findIndex(o => o[0] === '+')), e: ex } : { t: m * 60 + s, kind: /^\?/.test(p[1]) ? 'reflect' : 'open', q: p[1].replace(/^\?\s*/, ''), e: ex };
  }).sort((a, b) => a.t - b.t);
}
const stopsText = st => (st || []).map(s => `${fmtT(s.t)} | ${s.kind === 'reflect' ? '? ' : ''}${s.q}${s.kind === 'choice' ? ' | ' + s.a.map((o, k) => (k === s.c ? '+' : '-') + o).join(' | ') : ''}${s.e ? ' | = ' + s.e : ''}`).join('\n');
WIDGETS.ivp = (el, r) => {
  const stops = (r.stops || []).slice().sort((a, b) => a.t - b.t), done = {}, url = r.url || '', yid = ytId(url);
  el.innerHTML = `<div class="ivp"><div class="ivp-stage"><div class="ivp-media"></div><div class="ivp-ov" hidden></div></div>
    <div class="ivp-bar"><span class="muted">🕹️ ${x('Интерактивное видео')}: ${x('остановок с вопросами')} — ${stops.length}</span><span style="flex:1"></span><button class="btn sm" data-ivp="fs" title="Во весь экран">⛶</button></div>
    <div class="ivp-stops">${stops.map((s, i) => `<button class="ivp-chip" data-ivp-go="${i}" title="${esc(s.q)}"><b>${fmtT(s.t)}</b> ${s.kind === 'choice' ? '❓' : s.kind === 'reflect' ? '🪞' : '💬'}</button>`).join('')}</div></div>`;
  const media = el.querySelector('.ivp-media'), ov = el.querySelector('.ivp-ov'); let P = null, timer = 0, active = -1, dead = false;
  const api = { time: () => 0, pause() {}, play() {}, seek() {} };
  const chip = i => el.querySelector(`[data-ivp-go="${i}"]`);
  const finish = () => { const ch = stops.filter(s => s.kind === 'choice'), ok = ch.filter((s, i) => done[stops.indexOf(s)] === 'ok').length;
    if (Object.keys(done).length === stops.length) { toast(`${x('Интерактивное видео пройдено')}${ch.length ? `: ${ok}/${ch.length}` : ''}`); logAct('🕹️', `${x('Интерактивное видео')} «${loc(r.t)}»`); onActivityDone(r, ch.length ? `${ok}/${ch.length}` : 'просмотрено', { wrong: stops.map((s, i) => done[i] === 'bad' ? i : -1).filter(i => i >= 0), total: ch.length }); } };
  const show = i => {
    active = i; api.pause(); const s = stops[i];
    ov.innerHTML = `<div class="ivp-card"><small>⏸ ${fmtT(s.t)} · ${s.kind === 'choice' ? x('Вопрос') : s.kind === 'reflect' ? x('Подумайте') : x("Ответьте своими словами")}</small><h3>${qHTML(s.q)}</h3>
      ${s.kind === 'choice' ? `<div class="ivp-opts">${s.a.map((o, k) => `<button class="btn" data-ivp-ans="${k}">${esc(o)}</button>`).join('')}</div>` : `<textarea rows="3" placeholder="${x('Ваш ответ')}"></textarea><button class="btn p" data-ivp-next>${x('Ответить и продолжить')} ▶</button>`}
      <div class="ivp-fb"></div></div>`;
    ov.hidden = false; const f = ov.querySelector('button,textarea'); if (f) f.focus();
  };
  const tick = () => { if (dead) return; if (active < 0) { const t = api.time(); const i = stops.findIndex((s, k) => !done[k] && t >= s.t - 0.25); if (i >= 0) show(i); } timer = setTimeout(tick, 250); };
  ov.addEventListener('click', e => {
    const a = e.target.closest('[data-ivp-ans]'), nx = e.target.closest('[data-ivp-next]'), s = stops[active]; if (!s) return;
    if (a) { const k = +a.dataset.ivpAns, ok = k === s.c; done[active] = ok ? 'ok' : 'bad'; ov.querySelectorAll('[data-ivp-ans]').forEach((b, j) => { b.disabled = true; b.classList.toggle('ok', j === s.c); b.classList.toggle('bad', j === k && !ok); });
      ov.querySelector('.ivp-fb').innerHTML = `<p class="${ok ? 'ok' : 'bad'}">${ok ? `✓ ${x('Верно')}!` : `✗ ${x('Неверно')}. ${x('Верный ответ')}: ` + esc(s.a[s.c])}</p>${s.e ? `<p>${esc(s.e)}</p>` : ''}<button class="btn p" data-ivp-next>${x('Продолжить')} ▶</button>`; ov.querySelector('[data-ivp-next]').focus(); return; }
    if (nx) { if (done[active] == null) done[active] = 'ok'; const c = chip(active); if (c) c.classList.add(done[active]); ov.hidden = true; active = -1; if (s.to > api.time()) api.seek(s.to); api.play(); finish(); }
  });
  el.addEventListener('click', e => { const g = e.target.closest('[data-ivp-go]'); if (g) { const s = stops[+g.dataset.ivpGo]; api.seek(Math.max(0, s.t - 3)); api.play(); }
    if (e.target.closest('[data-ivp="fs"]')) { const st = el.querySelector('.ivp-stage'); document.fullscreenElement ? document.exitFullscreen() : st.requestFullscreen && st.requestFullscreen(); } });
  if (yid) {
    media.innerHTML = '<div id="ivp-yt-' + r.id + '"></div>';
    loadYT().then(YT => { if (dead) return; P = new YT.Player(media.firstChild, { host: 'https://www.youtube-nocookie.com', videoId: yid, playerVars: { rel: 0, modestbranding: 1, fs: 0, cc_load_policy: 1, cc_lang_pref: 'ru', hl: 'ru', playsinline: 1 },
      events: { onReady: () => { Object.assign(api, { time: () => P.getCurrentTime ? P.getCurrentTime() : 0, pause: () => P.pauseVideo(), play: () => P.playVideo(), seek: t => P.seekTo(t, true) }); tick(); } } }); })
      .catch(e => { media.innerHTML = embedHTML(url, 'video', loc(r.t)) + `<p class="muted">${esc(e.message)} — остановки недоступны.</p>`; });
  } else {
    media.innerHTML = `<video src="${esc(url)}" controls playsinline preload="metadata" crossorigin="anonymous">${vttTrack(r.vtt, r.vttCfg)}</video>`;
    const v = media.querySelector('video'); Object.assign(api, { time: () => v.currentTime, pause: () => v.pause(), play: () => v.play(), seek: t => { v.currentTime = t; } }); tick();
  }
  return () => { dead = true; clearTimeout(timer); if (P && P.destroy) try { P.destroy(); } catch (e) {} };
};
