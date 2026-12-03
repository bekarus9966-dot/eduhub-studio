/* EduHub Studio · 13. EduVideo: бесплатный режим AI-видео и сборка видео-черновика (аниматика) */
/* =========================================================
   13. EduVideo: бесплатный режим AI-видео и сборка видео-черновика (аниматика)
   ========================================================= */
const FREE_VIDEO = [['Google Flow', 'https://flow.google.com/', 'Veo от Google, ежедневные кредиты'], ['Hailuo', 'https://hailuoai.video', 'пробные кредиты'], ['Vidu', 'https://www.vidu.com', 'небольшие ежедневные кредиты'],
  ['PixVerse', 'https://app.pixverse.ai', 'ежедневные кредиты'], ['Kling', 'https://kling.ai/', 'кредиты при регистрации']];
/* Аниматик: блоки раскадровки превращаются в видео (WebM) прямо в браузере — бесплатно и без ИИ.
   На экране: блок, «что на экране», текст диктора как субтитры, действие обучающегося; AI-клипы блоков вставляются как есть. */
async function buildAnimatic(opts) {
  const W = 1280, H = 720, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const tsec = t => { const m = String(t || '').match(/^(\d+):(\d{1,2})$/); return m ? +m[1] * 60 + +m[2] : null; };
  const total = Math.max(1, +V.dur || 5) * 60, B = V.blocks.map((b, i) => { const a = tsec(b.time) || 0, nx = i < V.blocks.length - 1 ? tsec(V.blocks[i + 1].time) : total; return { b, dur: opts.fast ? 5 : Math.max(3, (nx == null ? a + 20 : nx) - a) }; });
  const wrap = (txt, x, y, maxW, lh, maxL) => { const words = String(txt || '').split(/\s+/); let line = '', n = 0; for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y + n * lh); line = w; if (++n >= maxL) return; } else line = t; } if (line) g.fillText(line, x, y + n * lh); };
  const T = evbType(V.type), stream = cv.captureStream(30), mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error('Браузер не умеет записывать видео (нужен Chrome, Edge или Firefox)');
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3e6 }), chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const stopP = new Promise(ok => rec.onstop = ok); rec.start(500);
  const sumDur = B.reduce((s, x) => s + x.dur, 0); let elapsed = 0;
  for (let i = 0; i < B.length; i++) {
    if (opts.cancel()) break;
    const { b, dur } = B[i]; let vid = null;
    if (opts.clips && b.ai && b.ai.url) { vid = document.createElement('video'); vid.crossOrigin = 'anonymous'; vid.muted = true; vid.src = b.ai.url; vid.playsInline = true;
      try { await new Promise((ok, no) => { vid.onloadeddata = ok; vid.onerror = no; setTimeout(no, 8000); }); vid.loop = true; await vid.play(); } catch (e) { vid = null; } }
    const t0 = performance.now();
    while (performance.now() - t0 < dur * 1000) {
      if (opts.cancel()) break;
      const p = (performance.now() - t0) / 1000;
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
      if (vid) { try { g.drawImage(vid, 0, 0, W, H); } catch (e) {} g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, W, 90); }
      g.fillStyle = vid ? '#fff' : '#2f4b9a'; g.font = '600 22px system-ui, sans-serif'; g.fillText(`${T.icon} ${V.topic || T.name}`, 48, 52);
      g.textAlign = 'right'; g.fillText(`${i + 1} / ${B.length} · ${b.time || ''}`, W - 48, 52); g.textAlign = 'left';
      if (!vid) {
        g.fillStyle = '#18213a'; g.font = '700 54px Georgia, serif'; wrap(b.t, 48, 170, W - 96, 62, 2);
        g.fillStyle = '#5d6876'; g.font = '28px system-ui, sans-serif'; wrap('На экране: ' + (b.scr || '—'), 48, 290, W - 96, 38, 3);
        if (b.act) { g.fillStyle = '#fdf5ec'; g.fillRect(48, 420, W - 96, 70); g.fillStyle = '#8a4a0f'; g.font = '600 26px system-ui, sans-serif'; wrap('🎯 Обучающийся: ' + b.act, 68, 465, W - 136, 32, 1); }
      }
      if (opts.subs && b.txt) { g.font = '30px system-ui, sans-serif'; g.fillStyle = 'rgba(15,20,32,.82)'; g.fillRect(0, H - 150, W, 150); g.fillStyle = '#fff'; wrap(b.txt, 60, H - 100, W - 120, 38, 3); }
      g.fillStyle = '#e5e2d9'; g.fillRect(0, H - 6, W, 6); g.fillStyle = '#2f4b9a'; g.fillRect(0, H - 6, W * (elapsed + p) / sumDur, 6);
      opts.progress((elapsed + p) / sumDur, cv);
      await new Promise(r => requestAnimationFrame(r));
    }
    if (vid) vid.pause(); elapsed += dur;
  }
  rec.stop(); await stopP; stream.getTracks().forEach(t => t.stop());
  return new Blob(chunks, { type: mime.split(';')[0] });
}
function animaticDialog() {
  if (!V.blocks.length) return toast('Сначала создайте шаблон');
  const hasClips = V.blocks.some(b => b.ai);
  openModal(`${dlgHead('🎞 Видео-черновик (аниматик) из раскадровки')}<div class="dlg-body">
    <p class="muted">Бесплатно и без ИИ: блоки раскадровки превращаются в видео прямо в браузере. Аниматик показывает темп, логику и места действий обучающегося — его удобно обсудить с коллегами до съёмки. Звук не записывается: текст диктора идёт субтитрами.</p>
    <label class="evb-check"><input type="radio" name="an-sp" value="fast" checked><span><b>Быстрый просмотр</b><small>по 5 секунд на блок (≈ ${V.blocks.length * 5} с)</small></span></label>
    <label class="evb-check"><input type="radio" name="an-sp" value="real"><span><b>В реальном времени</b><small>по таймингу раскадровки (≈ ${V.dur} мин записи)</small></span></label>
    <label style="display:flex;gap:8px;margin:6px 0"><input type="checkbox" id="an-subs" checked> Субтитры: текст диктора</label>
    ${hasClips ? '<label style="display:flex;gap:8px;margin:6px 0"><input type="checkbox" id="an-clips" checked> Вставить AI-клипы блоков</label>' : ''}
    <canvas id="an-prev" width="640" height="360" style="width:100%;border:1px solid var(--line);border-radius:12px;background:#fff;margin:10px 0"></canvas>
    <div class="bar"><i id="an-bar" style="width:0%"></i></div><p class="muted" id="an-st" style="margin:6px 0 10px">Нажмите «Собрать видео». Не сворачивайте вкладку во время записи.</p>
    <div class="row tight" style="justify-content:flex-end"><button class="btn" data-close>Закрыть</button><button class="btn p" id="an-go">🎞 Собрать видео</button></div></div>`);
  let cancelled = false; addCleanup(() => { cancelled = true; });
  $('an-go').onclick = async () => {
    const b = $('an-go'); b.disabled = true; b.textContent = 'Запись…'; cancelled = false;
    const pv = $('an-prev').getContext('2d');
    try {
      const blob = await buildAnimatic({ fast: document.querySelector('[name=an-sp]:checked').value === 'fast', subs: $('an-subs').checked, clips: $('an-clips') ? $('an-clips').checked : false, cancel: () => cancelled,
        progress: (p, cv) => { if (!$('an-bar')) return; $('an-bar').style.width = Math.round(p * 100) + '%'; $('an-st').textContent = `Запись: ${Math.round(p * 100)}%`; pv.drawImage(cv, 0, 0, 640, 360); } });
      if (cancelled) return;
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      dl(`аниматик-${(V.topic || 'видео').slice(0, 40)}.${ext}`, blob); $('an-st').textContent = `Готово: ${(blob.size / 1048576).toFixed(1)} МБ, файл .${ext} скачан.`; logAct('🎞', 'Собран аниматик');
    } catch (e) { if ($('an-st')) $('an-st').textContent = '⚠ ' + e.message; }
    if ($('an-go')) { b.disabled = false; b.textContent = '🎞 Собрать ещё раз'; }
  };
}
/* Публикация интерактивного видео в каталог: интерактивные элементы проекта становятся остановками в плеере */
function evbStops() {
  const tsec = t => { const m = String(t || '').match(/^(\d+):(\d{1,2})$/); return m ? +m[1] * 60 + +m[2] : 0; }, out = [];
  V.inters.forEach(x => { const i = V.blocks.findIndex(b => b.id === x.blockId); if (i < 0) return; const nb = V.blocks[i + 1], t = nb ? tsec(nb.time) : Math.max(1, +V.dur) * 60 - 2;
    if (x.kind === 'choice') out.push({ t, kind: 'choice', q: x.q, a: x.options, c: x.correct, e: x.feedback || '' });
    else if (x.kind === 'quiz') evbParseQuiz(x.text).forEach((q, k) => out.push({ t: t + k * 0.1, kind: 'choice', q: q.q, a: q.a, c: q.c, e: x.feedback || '' }));
    else out.push({ t, kind: x.kind === 'reflect' ? 'reflect' : 'open', q: x.q + (x.criteria ? ` (критерий: ${x.criteria})` : ''), e: x.model || x.feedback || '' }); });
  return out.sort((a, b) => a.t - b.t);
}
function evbPublishVideo() {
  if (!V.blocks.length) return toast('Сначала создайте шаблон');
  const stops = evbStops();
  openModal(`${dlgHead('🕹️ Опубликовать интерактивное видео')}<form class="dlg-body" id="pubForm" novalidate>
    <p class="muted">Готовое видео + ${stops.length} остановок из раздела «Интерактивность». Ученик не сможет перемотать вопрос: видео остановится на нём.</p>
    <div class="field"><label class="f" for="pub-url">Ссылка на готовое видео (YouTube) *</label><input id="pub-url" type="url" placeholder="https://www.youtube.com/watch?v=…" value="${esc(V.pubUrl || '')}"><div class="err hide" data-err="pub-url"></div></div>
    <div class="field"><label class="f" for="pub-file">…или видеофайл ${canUpload() ? '(до 50 МБ, на сервер)' : '(до 1,5 МБ)'}</label><input id="pub-file" type="file" accept="video/mp4,video/webm"><div class="err hide" data-err="pub-file"></div></div>
    <div class="field"><label class="f" for="pub-stops">Остановки (время | вопрос | +верный | -неверный | = пояснение) — проверьте время по готовому видео</label><textarea id="pub-stops" rows="6" spellcheck="false">${esc(stopsText(stops))}</textarea></div>
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>${tr('cancel')}</button><button class="btn p" type="submit">Опубликовать в каталоге</button></div></form>`);
  $('pubForm').onsubmit = async e => {
    e.preventDefault(); const f = e.target, url = $('pub-url').value.trim(), file = $('pub-file').files[0], st = parseStops($('pub-stops').value);
    if (!url && !file) return showErrs(f, { 'pub-url': 'Укажите ссылку YouTube или выберите файл' });
    if (url && !ytId(url)) return showErrs(f, { 'pub-url': 'Нужна ссылка на YouTube (остановки работают с YouTube и видеофайлами)' });
    if (file && file.size > fileLimit()) return showErrs(f, { 'pub-file': sizeErr() });
    const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Публикация…';
    let src = url; if (file) { try { src = await uploadMedia(file); } catch (er) { btn.disabled = false; btn.textContent = 'Опубликовать в каталоге'; return showErrs(f, { 'pub-file': er.message }); } }
    V.pubUrl = url; vidPersist();
    addResource({ t: { ru: V.topic || x("Интерактивное видео") }, d: { ru: `${evbType(V.type).name} с ${st.length} интерактивными остановками.${V.res ? ' Результат: ' + V.res : ''}` }, g: { ru: V.goal }, i: { ru: 'Смотрите видео: на остановках ответьте на вопрос, чтобы продолжить. Ответы засчитываются автоматически.' },
      fmt: 'video', disc: 'dped', lvl: evbAud(V.aud)[2], url: src, stops: st, body: evbScript(), tags: ['интерактивное видео', 'видео'] });
    closeModal(); toast('Интерактивное видео опубликовано в каталоге'); logAct('🕹️', 'Опубликовано интерактивное видео');
  };
}
