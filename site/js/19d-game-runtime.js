/* EduHub Studio · 19d. ИГРОВОЙ ДВИЖОК ГЕЙМИФИКАЦИИ (автономный) */
/* =========================================================
   Движок игр конструктора «🎮 Геймификация».
   ВАЖНО: функция gmRuntime и строка GM_CSS целиком встраиваются в скачиваемый HTML-модуль
   (gmRuntime.toString()), поэтому внутри нельзя обращаться к коду платформы — только к G и root.
   Виды: levels — уровни и дерево тем; quest — сюжетный квест; escape — квест-комната с замками;
         battle — командная битва на табло; dilemma — ситуации выбора.
   ========================================================= */
function gmRuntime(G, root) {
  'use strict';
  var KEY = 'eh-game-' + (G.id || G.title || 'x') + '-' + (G.kind || '');
  var st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { st = {}; }
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* хранилище может быть недоступно */ } };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var txt = function (s) { return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); };
  var norm = function (s) { return String(s == null ? '' : s).trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').replace(/,/g, '.'); };
  var isChoice = function (t) { return t.opts && t.opts.length > 1; };
  var isOk = function (t, v) {
    if (isChoice(t)) return +v === +t.c;
    return String(t.c == null ? '' : t.c).split(/[;|]/).map(norm).filter(Boolean).indexOf(norm(v)) >= 0;
  };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.className = 'gm';
  root.setAttribute('data-skin', G.skin || 'classic');
  document.body.style.background = getComputedStyle(root).backgroundColor;   // поля вокруг игры — в цвет оформления
  var KIND = { levels: '🌳 Уровни и дерево тем', quest: '🗺️ Сюжетный квест', escape: '🔐 Квест-комната', battle: '🏆 Командная битва', dilemma: '🧭 Ситуации выбора' };

  function head(extra) {
    return '<header class="gm-h"><div><div class="gm-kind">' + esc(KIND[G.kind] || '') + '</div><h1>' + esc(G.title || 'Игра') + '</h1>' +
      (G.topic ? '<div class="gm-sub">' + esc([G.subject, G.topic, G.grade].filter(Boolean).join(' · ')) + '</div>' : '') + '</div>' +
      '<div class="gm-stats">' + (extra || '') + '</div></header>';
  }
  var chip = function (ic, v, t) { return '<span class="gm-chip" title="' + esc(t) + '">' + ic + ' <b>' + esc(v) + '</b></span>'; };
  var bar = function (p, label) { return '<div class="gm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(p) + '" aria-label="' + esc(label || 'Прогресс') + '"><i style="width:' + Math.max(0, Math.min(100, p)) + '%"></i></div>'; };
  function show(html) { root.innerHTML = html; var f = root.querySelector('[autofocus],.gm-focus'); if (f) try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } window.scrollTo(0, 0); }
  function on(sel, ev, fn) { root.querySelectorAll(sel).forEach(function (el) { el.addEventListener(ev, fn); }); }
  function confetti() {
    if (reduce) return;
    var box = document.createElement('div'); box.className = 'gm-conf'; box.setAttribute('aria-hidden', 'true');
    var em = ['🎉', '⭐', '✨', '🏅', '🎊'];
    for (var i = 0; i < 26; i++) { var s = document.createElement('span'); s.textContent = em[i % em.length]; s.style.left = Math.random() * 100 + '%'; s.style.animationDelay = Math.random() * 0.5 + 's'; s.style.fontSize = (16 + Math.random() * 18) + 'px'; box.appendChild(s); }
    document.body.appendChild(box); setTimeout(function () { box.remove(); }, 2600);
  }

  /* Задание: выбор варианта или ввод ответа. mode 'once' — одна попытка; 'retry' — до верного ответа */
  function taskHTML(t, n) {
    var body = isChoice(t)
      ? '<div class="gm-opts">' + t.opts.map(function (o, i) { return '<button class="gm-opt" data-o="' + i + '"><span class="gm-l">' + 'АБВГДЕЖ'[i] + '</span>' + txt(o) + '</button>'; }).join('') + '</div>'
      : '<form class="gm-inp" autocomplete="off"><label class="gm-sr" for="gmA">Ваш ответ</label><input id="gmA" class="gm-focus" placeholder="Ваш ответ"><button class="gm-btn p">Проверить</button></form>';
    return '<div class="gm-task">' + (n ? '<div class="gm-tn">' + esc(n) + '</div>' : '') + '<div class="gm-q">' + txt(t.q) + '</div>' + body + '<div class="gm-fb" role="status" aria-live="polite"></div></div>';
  }
  function bindTask(t, mode, cb) {
    var fb = root.querySelector('.gm-fb'), done = false, tries = 0;
    var answer = function (v, btn) {
      if (done) return; tries++;
      var ok = isOk(t, v);
      if (btn) btn.classList.add(ok ? 'ok' : 'bad');
      if (ok || mode === 'once') {
        done = true;
        root.querySelectorAll('.gm-opt').forEach(function (b) { b.disabled = true; if (isChoice(t) && +b.dataset.o === +t.c) b.classList.add('ok'); });
        var inp = root.querySelector('#gmA'); if (inp) inp.disabled = true;
        fb.className = 'gm-fb ' + (ok ? 'ok' : 'bad');
        fb.innerHTML = (ok ? '✔ Верно!' : '✘ Неверно. Правильный ответ: <b>' + esc(isChoice(t) ? t.opts[t.c] : String(t.c).split(/[;|]/)[0]) + '</b>') + (t.e ? '<div class="gm-e">' + txt(t.e) + '</div>' : '') +
          '<button class="gm-btn p gm-next gm-focus">Дальше →</button>';
        fb.querySelector('.gm-next').addEventListener('click', function () { cb(ok, tries); });
        fb.querySelector('.gm-next').focus();
      } else {
        fb.className = 'gm-fb bad';
        fb.innerHTML = '✘ Пока неверно — попробуйте ещё раз.' + (t.hint ? '<div class="gm-e">💡 Подсказка: ' + txt(t.hint) + '</div>' : '');
        if (btn) btn.disabled = true;
        cb(false, tries, true);
      }
    };
    on('.gm-opt', 'click', function (e) { var b = e.currentTarget; answer(b.dataset.o, b); });
    var f = root.querySelector('.gm-inp');
    if (f) f.addEventListener('submit', function (e) { e.preventDefault(); var v = root.querySelector('#gmA').value; if (!v.trim()) return; answer(v); var a = root.querySelector('#gmA'); if (!done && a) a.select(); });
  }

  /* ---------- 1. Уровни и дерево тем ---------- */
  function levels() {
    var L = G.levels || [];
    st.done = st.done || {}; st.xp = st.xp || 0;
    var nDone = function () { return L.filter(function (_, i) { return st.done[i]; }).length; };
    function map() {
      var all = nDone() === L.length && L.length;
      show(head(chip('⭐', st.xp, 'Очки опыта') + chip('🏅', nDone() + '/' + L.length, 'Пройдено уровней')) +
        (G.intro ? '<p class="gm-intro">' + txt(G.intro) + '</p>' : '') +
        '<section class="gm-track"><div class="gm-th">Мой прогресс</div>' + bar(L.length ? nDone() / L.length * 100 : 0, 'Прогресс модуля') +
        '<div class="gm-badges">' + L.map(function (l, i) { return '<span class="gm-badge ' + (st.done[i] ? 'on' : '') + '" title="' + (st.done[i] ? 'Получен' : 'Ещё не получен') + '">' + esc(l.badge || '🏅 Уровень ' + (i + 1)) + '</span>'; }).join('') + '</div></section>' +
        '<ol class="gm-path">' + L.map(function (l, i) {
          var open = i === 0 || st.done[i - 1], d = st.done[i];
          return '<li class="gm-node ' + (d ? 'done' : open ? 'open' : 'lock') + '"><button class="gm-lv" data-l="' + i + '" ' + (open ? '' : 'disabled') + '>' +
            '<span class="gm-ln">' + (d ? '✅' : open ? (i + 1) : '🔒') + '</span><span><b>Уровень ' + (i + 1) + ' · ' + esc(l.name) + '</b><small>' + esc(l.desc || '') + '</small>' +
            '<small>Задания: ' + (l.tasks || []).length + ' · переход: ' + (l.pass || (l.tasks || []).length) + ' верных</small></span></button></li>';
        }).join('') + '</ol>' +
        (all ? '<section class="gm-reward"><div class="gm-th">🎁 ' + esc((G.reward && G.reward.title) || 'Награда') + '</div><div>' + txt((G.reward && G.reward.text) || '') + '</div></section>' : (G.reward && G.reward.title ? '<p class="gm-hint">🎁 За прохождение всех уровней откроется: <b>' + esc(G.reward.title) + '</b></p>' : '')) +
        '<div class="gm-row"><button class="gm-btn" id="gmReset">↺ Начать заново</button></div>');
      on('.gm-lv', 'click', function (e) { play(+e.currentTarget.dataset.l); });
      on('#gmReset', 'click', function () { st = { done: {}, xp: 0 }; save(); map(); });
    }
    function play(li) {
      var l = L[li], T = l.tasks || [], k = 0, ok = 0, pass = Math.min(l.pass || T.length, T.length);
      function step() {
        if (k >= T.length) return fin();
        show(head(chip('⭐', st.xp, 'Очки опыта') + chip('✔', ok + '/' + T.length, 'Верных ответов')) +
          '<div class="gm-lvh"><button class="gm-btn sm" id="gmBack">← К уровням</button><b>Уровень ' + (li + 1) + ' · ' + esc(l.name) + '</b></div>' + bar(k / T.length * 100, 'Прогресс уровня') + taskHTML(T[k], 'Задание ' + (k + 1) + ' из ' + T.length));
        on('#gmBack', 'click', map);
        bindTask(T[k], 'once', function (r) { if (r) ok++; k++; step(); });
      }
      function fin() {
        var win = ok >= pass;
        if (win && !st.done[li]) { st.done[li] = true; st.xp += ok * 10 + 20; save(); confetti(); }
        show(head(chip('⭐', st.xp, 'Очки опыта')) + '<section class="gm-card gm-center">' +
          (win ? '<div class="gm-big">🏅</div><h2>Уровень пройден!</h2><p>Верных ответов: <b>' + ok + ' из ' + T.length + '</b>. Получен значок: <b>' + esc(l.badge || 'Уровень ' + (li + 1)) + '</b></p>'
            : '<div class="gm-big">💪</div><h2>Почти получилось</h2><p>Верных ответов: <b>' + ok + ' из ' + T.length + '</b>, для перехода нужно ' + pass + '. Повторите и попробуйте снова!</p>') +
          '<div class="gm-row c">' + (win ? '' : '<button class="gm-btn p gm-focus" id="gmAgain">↻ Ещё раз</button>') + '<button class="gm-btn ' + (win ? 'p gm-focus' : '') + '" id="gmMap">К уровням</button></div></section>');
        on('#gmAgain', 'click', function () { play(li); }); on('#gmMap', 'click', map);
      }
      step();
    }
    map();
  }

  /* ---------- 2. Сюжетный квест ---------- */
  function quest() {
    var C = G.chapters || [], lives0 = G.lives || 3;
    function intro() {
      show(head() + '<section class="gm-card gm-story"><div class="gm-big">🗺️</div>' + (G.hero ? '<p class="gm-role">Ваша роль: <b>' + esc(G.hero) + '</b></p>' : '') + '<div>' + txt(G.intro || '') + '</div>' +
        '<div class="gm-row c"><button class="gm-btn p gm-focus" id="gmGo">Начать миссию →</button></div></section>');
      on('#gmGo', 'click', function () { chapter(0, lives0, 0); });
    }
    function chapter(i, lives, xp) {
      if (i >= C.length) return finale(xp);
      var c = C[i];
      show(head(chip('❤️', lives, 'Жизни') + chip('⭐', xp, 'Очки')) + bar(i / C.length * 100, 'Прогресс квеста') +
        '<section class="gm-card gm-story"><div class="gm-tn">Глава ' + (i + 1) + ' из ' + C.length + '</div><h2>' + esc(c.title) + '</h2><div>' + txt(c.story || '') + '</div></section>' + taskHTML(c.task, 'Испытание'));
      bindTask(c.task, 'retry', function (ok, tries, again) {
        if (again) {
          lives--; root.querySelector('.gm-chip').innerHTML = '❤️ <b>' + Math.max(0, lives) + '</b>';
          if (lives <= 0) {
            show(head() + '<section class="gm-card gm-center"><div class="gm-big">⚠️</div><h2>Миссия под угрозой</h2><p>Жизни закончились. Перечитайте подсказку и попробуйте главу заново.</p><div class="gm-row c"><button class="gm-btn p gm-focus" id="gmRe">↻ Повторить главу</button></div></section>');
            on('#gmRe', 'click', function () { chapter(i, lives0, xp); });
          }
          return;
        }
        chapter(i + 1, lives, xp + (tries === 1 ? 20 : 10));
      });
    }
    function finale(xp) {
      confetti(); st.best = Math.max(st.best || 0, xp); save();
      show(head(chip('⭐', xp, 'Очки')) + '<section class="gm-card gm-center gm-story"><div class="gm-big">🏆</div><h2>Миссия выполнена!</h2><div>' + txt(G.finale || '') + '</div><p class="gm-hint">Очки: <b>' + xp + '</b> · лучший результат: ' + st.best + '</p>' +
        '<div class="gm-row c"><button class="gm-btn" id="gmRe">↻ Пройти ещё раз</button></div></section>');
      on('#gmRe', 'click', intro);
    }
    intro();
  }

  /* ---------- 3. Квест-комната ---------- */
  function escape() {
    var K = G.locks || [], total = (G.timer || 0) * 60, t0 = 0, left = total, timer = null, pen = 0, used = {};
    function stop() { if (timer) clearInterval(timer); timer = null; }
    var fmt = function (s) { s = Math.max(0, s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
    function intro() {
      stop();
      show(head(total ? chip('⏱', fmt(total), 'Время') : '') + '<section class="gm-card gm-story"><div class="gm-big">🔐</div><div>' + txt(G.intro || '') + '</div>' +
        '<p class="gm-hint">Замков: <b>' + K.length + '</b>' + (total ? ' · время: <b>' + G.timer + ' мин</b> · подсказка отнимает 1 минуту' : '') + '</p>' +
        '<div class="gm-row c"><button class="gm-btn p gm-focus" id="gmGo">Войти в комнату →</button></div></section>');
      on('#gmGo', 'click', function () { t0 = Date.now(); pen = 0; used = {}; left = total; if (total) timer = setInterval(tick, 1000); lock(0); });
    }
    function tick() {
      left = total - Math.round((Date.now() - t0) / 1000) - pen;
      var el = root.querySelector('#gmT'); if (el) el.textContent = fmt(left);
      if (left <= 0) { stop(); show(head() + '<section class="gm-card gm-center"><div class="gm-big">⌛</div><h2>Время вышло</h2><p>Дверь осталась закрытой. Попробуйте ещё раз — теперь вы знаете часть кодов!</p><div class="gm-row c"><button class="gm-btn p gm-focus" id="gmRe">↻ Заново</button></div></section>'); on('#gmRe', 'click', intro); }
    }
    function lock(i) {
      if (i >= K.length) return win();
      var k = K[i];
      show(head((total ? '<span class="gm-chip">⏱ <b id="gmT">' + fmt(left) + '</b></span>' : '') + chip('🔓', i + '/' + K.length, 'Открыто замков')) +
        '<div class="gm-locks">' + K.map(function (x, j) { return '<span class="gm-lock ' + (j < i ? 'on' : j === i ? 'cur' : '') + '">' + (j < i ? '🔓' : '🔒') + ' ' + (j + 1) + '</span>'; }).join('') + '</div>' +
        '<section class="gm-card gm-story"><div class="gm-tn">Замок ' + (i + 1) + '</div><h2>' + esc(k.title) + '</h2><div>' + txt(k.clue || '') + '</div></section>' +
        taskHTML(k.task, 'Код замка') + (k.hint ? '<div class="gm-row"><button class="gm-btn sm" id="gmHint">💡 Подсказка' + (total ? ' (−1 мин)' : '') + '</button></div><div id="gmHintT" class="gm-hint" aria-live="polite"></div>' : ''));
      on('#gmHint', 'click', function (e) { if (!used[i]) { used[i] = 1; if (total) { pen += 60; tick(); } } e.currentTarget.disabled = true; root.querySelector('#gmHintT').innerHTML = '💡 ' + txt(k.hint); });
      bindTask(k.task, 'retry', function (ok, tries, again) { if (!again) lock(i + 1); });
    }
    function win() {
      stop(); confetti(); var sec = Math.round((Date.now() - t0) / 1000) + pen;
      st.best = st.best ? Math.min(st.best, sec) : sec; save();
      show(head() + '<section class="gm-card gm-center gm-story"><div class="gm-big">🚪✨</div><h2>Вы выбрались!</h2><div>' + txt(G.finale || '') + '</div><p class="gm-hint">Время: <b>' + fmt(sec) + '</b> · лучшее: ' + fmt(st.best) + '</p><div class="gm-row c"><button class="gm-btn" id="gmRe">↻ Пройти ещё раз</button></div></section>');
      on('#gmRe', 'click', intro);
    }
    intro();
  }

  /* ---------- 4. Командная битва (табло для проектора) ---------- */
  function battle() {
    var C = G.categories || [], teams = (G.teams && G.teams.length ? G.teams : ['Команда 1', 'Команда 2']).slice(0, 6);
    var sc = teams.map(function () { return 0; }), used = {};
    var left = function () { var n = 0; C.forEach(function (c, i) { (c.qs || []).forEach(function (_, j) { if (!used[i + '-' + j]) n++; }); }); return n; };
    function board() {
      if (!left()) return final();
      var rows = Math.max.apply(null, C.map(function (c) { return (c.qs || []).length; }).concat([0]));
      var h = '';
      for (var j = 0; j < rows; j++) h += C.map(function (c, i) { var q = (c.qs || [])[j]; if (!q) return '<span></span>'; var u = used[i + '-' + j]; return '<button class="gm-cell ' + (u ? 'used' : '') + '" data-c="' + i + '" data-q="' + j + '" ' + (u ? 'disabled aria-label="Вопрос сыгран"' : 'aria-label="' + esc(c.name) + ', ' + q.pts + ' баллов"') + '>' + (u ? '✓' : esc(q.pts)) + '</button>'; }).join('');
      show(head() + (G.intro ? '<p class="gm-intro">' + txt(G.intro) + '</p>' : '') + scores() +
        '<div class="gm-board" style="grid-template-columns:repeat(' + C.length + ',minmax(0,1fr))">' + C.map(function (c) { return '<div class="gm-cat">' + esc(c.name) + '</div>'; }).join('') + h + '</div>' +
        '<p class="gm-hint">Ведущий выбирает категорию и стоимость, читает вопрос, затем показывает ответ и начисляет баллы команде.</p>');
      on('.gm-cell', 'click', function (e) { ask(+e.currentTarget.dataset.c, +e.currentTarget.dataset.q); });
    }
    function scores() { return '<div class="gm-teams">' + teams.map(function (t, i) { return '<div class="gm-team"><span>' + esc(t) + '</span><b>' + sc[i] + '</b></div>'; }).join('') + '</div>'; }
    function ask(ci, qi) {
      var q = C[ci].qs[qi];
      show(head() + '<section class="gm-card gm-center gm-ask"><div class="gm-tn">' + esc(C[ci].name) + ' · ' + esc(q.pts) + '</div><div class="gm-qbig">' + txt(q.q) + '</div>' +
        '<div class="gm-row c"><button class="gm-btn p gm-focus" id="gmShow">Показать ответ</button></div><div id="gmAns" aria-live="polite"></div></section>');
      on('#gmShow', 'click', function (e) {
        e.currentTarget.remove();
        root.querySelector('#gmAns').innerHTML = '<div class="gm-ans">✔ ' + txt(q.a) + '</div><p class="gm-hint">Кто ответил верно?</p><div class="gm-row c">' +
          teams.map(function (t, i) { return '<button class="gm-btn p" data-t="' + i + '">+' + esc(q.pts) + ' · ' + esc(t) + '</button>'; }).join('') + '<button class="gm-btn" data-t="-1">Никто</button></div>';
        on('[data-t]', 'click', function (ev) { var ti = +ev.currentTarget.dataset.t; if (ti >= 0) sc[ti] += +q.pts || 0; used[ci + '-' + qi] = 1; board(); });
      });
    }
    function final() {
      var mx = Math.max.apply(null, sc), w = teams.filter(function (_, i) { return sc[i] === mx; });
      confetti();
      show(head() + '<section class="gm-card gm-center"><div class="gm-big">🏆</div><h2>' + (w.length > 1 ? 'Ничья: ' + esc(w.join(', ')) : '🥇 Победитель: ' + esc(w[0])) + '</h2>' + scores() +
        (G.finale ? '<div class="gm-story">' + txt(G.finale) + '</div>' : '') + '<div class="gm-row c"><button class="gm-btn" id="gmRe">↻ Новая игра</button></div></section>');
      on('#gmRe', 'click', function () { sc = teams.map(function () { return 0; }); used = {}; board(); });
    }
    board();
  }

  /* ---------- 5. Ситуации выбора (дилеммы) ---------- */
  function dilemma() {
    var S = G.situations || [], max = S.reduce(function (s, x) { return s + Math.max.apply(null, (x.options || []).map(function (o) { return +o.pts || 0; }).concat([0])); }, 0);
    function intro() {
      show(head() + '<section class="gm-card gm-story"><div class="gm-big">🧭</div><div>' + txt(G.intro || '') + '</div><p class="gm-hint">Ситуаций: <b>' + S.length + '</b>. Выбирайте решение — после каждого вы увидите последствия.</p>' +
        '<div class="gm-row c"><button class="gm-btn p gm-focus" id="gmGo">Начать →</button></div></section>');
      on('#gmGo', 'click', function () { sit(0, 0); });
    }
    function sit(i, pts) {
      if (i >= S.length) return result(pts);
      var s = S[i];
      show(head(chip('⭐', pts, 'Баллы')) + bar(i / S.length * 100, 'Прогресс') + '<section class="gm-card gm-story"><div class="gm-tn">Ситуация ' + (i + 1) + ' из ' + S.length + '</div><div class="gm-q">' + txt(s.text) + '</div></section>' +
        '<div class="gm-opts">' + (s.options || []).map(function (o, j) { return '<button class="gm-opt" data-o="' + j + '"><span class="gm-l">' + 'АБВГДЕ'[j] + '</span>' + txt(o.t) + '</button>'; }).join('') + '</div><div class="gm-fb" role="status" aria-live="polite"></div>');
      on('.gm-opt', 'click', function (e) {
        var o = s.options[+e.currentTarget.dataset.o], best = Math.max.apply(null, s.options.map(function (x) { return +x.pts || 0; })), p = +o.pts || 0;
        root.querySelectorAll('.gm-opt').forEach(function (b) { b.disabled = true; }); e.currentTarget.classList.add(p >= best ? 'ok' : p > 0 ? 'mid' : 'bad');
        var fb = root.querySelector('.gm-fb'); fb.className = 'gm-fb ' + (p >= best ? 'ok' : p > 0 ? 'mid' : 'bad');
        fb.innerHTML = '<b>' + (p >= best ? '👍 Сильное решение' : p > 0 ? '🤔 Возможный вариант' : '⚠️ Рискованное решение') + ' · +' + p + '</b>' + (o.fb ? '<div class="gm-e">' + txt(o.fb) + '</div>' : '') + '<button class="gm-btn p gm-next">Дальше →</button>';
        fb.querySelector('.gm-next').addEventListener('click', function () { sit(i + 1, pts + p); }); fb.querySelector('.gm-next').focus();
      });
    }
    function result(pts) {
      var R = (G.results || []).slice().sort(function (a, b) { return (+b.min || 0) - (+a.min || 0); }), r = R.find(function (x) { return pts >= (+x.min || 0); }) || { title: 'Результат', text: '' };
      confetti(); st.best = Math.max(st.best || 0, pts); save();
      show(head() + '<section class="gm-card gm-center"><div class="gm-big">🧭</div><p class="gm-hint">Ваш результат: <b>' + pts + ' из ' + max + '</b></p>' + bar(max ? pts / max * 100 : 0, 'Результат') +
        '<h2>' + esc(r.title) + '</h2><div class="gm-story">' + txt(r.text || '') + '</div><div class="gm-row c"><button class="gm-btn" id="gmRe">↻ Пройти ещё раз</button></div></section>');
      on('#gmRe', 'click', intro);
    }
    intro();
  }

  ({ levels: levels, quest: quest, escape: escape, battle: battle, dilemma: dilemma }[G.kind] || levels)();
}

/* Стили игрового модуля: встраиваются в HTML вместе с движком */
const GM_CSS = `*{box-sizing:border-box}html,body{margin:0}body{font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;background:var(--bg);color:var(--ink)}
.gm{--bg:#f4f6fb;--card:#fff;--ink:#1d2433;--mut:#5d6779;--line:#dde2ec;--ac:#3b5bdb;--ac2:#7048e8;--ok:#2b8a3e;--bad:#c92a2a;--mid:#b7791f;max-width:880px;margin:0 auto;padding:18px 16px 40px;min-height:100vh;background:var(--bg);color:var(--ink)}
.gm[data-skin=space]{--bg:#0f1430;--card:#1a2147;--ink:#eef1ff;--mut:#a9b2d8;--line:#2d3670;--ac:#7c8cff;--ac2:#c77dff;--ok:#51cf66;--bad:#ff6b6b;--mid:#ffd43b}
.gm[data-skin=forest]{--bg:#eef6ee;--card:#fff;--ink:#1f3324;--mut:#55705b;--line:#cfe3d2;--ac:#2f9e44;--ac2:#087f5b}
.gm[data-skin=ocean]{--bg:#e8f4fb;--card:#fff;--ink:#12324a;--mut:#4f6f86;--line:#c8e1f0;--ac:#1c7ed6;--ac2:#0b7285}
.gm[data-skin=candy]{--bg:#fff4f8;--card:#fff;--ink:#3a1f33;--mut:#7a5870;--line:#f3d3e3;--ac:#d6336c;--ac2:#ae3ec9}
.gm h1{font-size:1.45rem;margin:2px 0;line-height:1.2}.gm h2{font-size:1.25rem;margin:4px 0 8px}
.gm-h{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap;margin-bottom:14px}
.gm-kind{font-size:.75rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ac)}.gm-sub,.gm-hint{color:var(--mut);font-size:.9rem}
.gm-stats{display:flex;gap:6px;flex-wrap:wrap}.gm-chip{background:var(--card);border:1px solid var(--line);border-radius:999px;padding:4px 11px;font-size:.92rem}
.gm-card,.gm-task,.gm-track,.gm-reward{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:0 0 12px}
.gm-center{text-align:center}.gm-big{font-size:2.6rem;line-height:1.2}.gm-story{font-size:1.02rem}.gm-role{margin:0 0 6px}
.gm-intro{margin:0 0 12px}.gm-tn{font-size:.78rem;font-weight:700;color:var(--ac);text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px}
.gm-q{font-size:1.1rem;font-weight:600;margin:2px 0 12px}.gm-qbig{font-size:1.6rem;font-weight:700;margin:10px 0 16px}
.gm-opts{display:grid;gap:8px}.gm-opt{display:flex;gap:10px;align-items:center;text-align:left;font:inherit;color:inherit;background:var(--card);border:2px solid var(--line);border-radius:12px;padding:10px 12px;cursor:pointer}
.gm-opt:hover:not(:disabled){border-color:var(--ac)}.gm-opt:disabled{cursor:default}.gm-opt.ok{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 12%,var(--card))}
.gm-opt.bad{border-color:var(--bad);background:color-mix(in srgb,var(--bad) 10%,var(--card))}.gm-opt.mid{border-color:var(--mid);background:color-mix(in srgb,var(--mid) 12%,var(--card))}
.gm-l{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--ac) 14%,var(--card));color:var(--ac);font-weight:700;font-size:.85rem}
.gm-inp{display:flex;gap:8px;flex-wrap:wrap}.gm-inp input{flex:1 1 200px;font:inherit;padding:10px 12px;border:2px solid var(--line);border-radius:12px;background:var(--card);color:inherit}
.gm-inp input:focus,.gm-opt:focus-visible,.gm-btn:focus-visible,.gm-lv:focus-visible,.gm-cell:focus-visible{outline:3px solid color-mix(in srgb,var(--ac) 55%,transparent);outline-offset:2px}
.gm-btn{font:inherit;font-weight:600;border:1px solid var(--line);background:var(--card);color:inherit;border-radius:12px;padding:9px 16px;cursor:pointer}
.gm-btn.p{background:linear-gradient(135deg,var(--ac),var(--ac2));border-color:transparent;color:#fff}.gm-btn.sm{padding:5px 11px;font-size:.88rem}.gm-btn:disabled{opacity:.55;cursor:default}
.gm-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.gm-row.c{justify-content:center}
.gm-fb{margin-top:12px}.gm-fb:empty{display:none}.gm-fb.ok{color:var(--ok)}.gm-fb.bad{color:var(--bad)}.gm-fb.mid{color:var(--mid)}.gm-fb .gm-btn{margin-top:10px;display:block}
.gm-e{color:var(--ink);font-size:.95rem;margin-top:6px;padding:8px 10px;border-radius:10px;background:color-mix(in srgb,var(--ac) 7%,var(--card))}
.gm-bar{height:10px;border-radius:999px;background:var(--line);overflow:hidden;margin:6px 0 12px}.gm-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--ac),var(--ac2));transition:width .4s}
.gm-th{font-weight:700;margin-bottom:4px}.gm-badges{display:flex;gap:6px;flex-wrap:wrap}.gm-badge{border:1px dashed var(--line);border-radius:999px;padding:4px 10px;font-size:.88rem;color:var(--mut);filter:grayscale(1);opacity:.7}
.gm-badge.on{filter:none;opacity:1;border-style:solid;border-color:var(--ac);color:var(--ink);background:color-mix(in srgb,var(--ac) 10%,var(--card))}
.gm-path{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:10px;position:relative}
.gm-lv{width:100%;display:flex;gap:14px;align-items:center;text-align:left;font:inherit;color:inherit;background:var(--card);border:2px solid var(--line);border-radius:16px;padding:12px 14px;cursor:pointer}
.gm-lv small{display:block;color:var(--mut)}.gm-node.open .gm-lv{border-color:var(--ac)}.gm-node.done .gm-lv{border-color:var(--ok)}.gm-node.lock .gm-lv{opacity:.6;cursor:not-allowed}
.gm-ln{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:1.1rem;background:linear-gradient(135deg,var(--ac),var(--ac2));color:#fff}
.gm-node.done .gm-ln,.gm-node.lock .gm-ln{background:var(--line);color:var(--ink)}.gm-lvh{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.gm-reward{border-color:var(--ac);background:color-mix(in srgb,var(--ac) 7%,var(--card))}
.gm-locks{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.gm-lock{border:1px solid var(--line);border-radius:10px;padding:4px 10px;background:var(--card)}.gm-lock.on{border-color:var(--ok)}.gm-lock.cur{border-color:var(--ac);font-weight:700}
.gm-teams{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:0 0 12px}.gm-team{display:flex;gap:10px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 14px}.gm-team b{font-size:1.3rem;color:var(--ac)}
.gm-board{display:grid;gap:8px}.gm-cat{font-weight:700;text-align:center;font-size:.9rem;padding:8px 4px;border-radius:10px;background:linear-gradient(135deg,var(--ac),var(--ac2));color:#fff;display:grid;place-items:center}
.gm-cell{font:inherit;font-size:1.4rem;font-weight:800;color:var(--ac);background:var(--card);border:2px solid var(--line);border-radius:12px;padding:16px 4px;cursor:pointer}.gm-cell:hover:not(:disabled){border-color:var(--ac)}.gm-cell.used{color:var(--mut);opacity:.5;cursor:default}
.gm-ans{font-size:1.3rem;font-weight:700;color:var(--ok);margin:6px 0}
.gm-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.gm-conf{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:9}.gm-conf span{position:absolute;top:-40px;animation:gmfall 2.2s ease-in forwards}
@keyframes gmfall{to{transform:translateY(110vh) rotate(540deg)}}
@media (max-width:560px){.gm-cell{font-size:1.1rem;padding:12px 2px}.gm-cat{font-size:.75rem}.gm-qbig{font-size:1.25rem}}`;

/* Автономный HTML-модуль игры: один файл, работает без интернета и без платформы */
function gmHTML(G) {
  const BS = String.fromCharCode(92);   // обратная косая черта: экранируем «<» и разделители строк внутри <script>
  const data = JSON.stringify(G).replace(/</g, BS + 'u003c').split(String.fromCharCode(0x2028)).join(BS + 'u2028').split(String.fromCharCode(0x2029)).join(BS + 'u2029');
  const title = String(G.title || 'Игра').replace(/[<&]/g, c => ({ '<': '&lt;', '&': '&amp;' })[c]);
  return '<!doctype html>\n<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + '</title>' +
    '<meta name="generator" content="EduHub Studio — конструктор геймификации"><style>' + GM_CSS + '</style></head><body><main id="app"></main>' +
    '<script>window.GAME=' + data + ';(' + gmRuntime.toString() + ')(window.GAME,document.getElementById("app"));<\/script></body></html>';
}
