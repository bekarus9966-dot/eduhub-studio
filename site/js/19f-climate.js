/* EduHub Studio · Тренажёр «Климат-контроль»: датчик → контроллер → реле → вентилятор, гистерезис, миссии, поиск неисправностей */
TAX.disc.iot = TAX.disc.iot || { ru: 'Робототехника и IoT', kk: 'Робототехника және IoT', en: 'Robotics & IoT' };

/* Закон управления — тот же, что в учебном скетче: ВКЛ при T ≥ порога, ВЫКЛ при T ≤ порог − ΔT, между ними состояние не меняется */
function climDecide(on, t, thr, h) {
  if (!on && t >= thr) return true;
  if (on && t <= thr - h + 1e-9) return false;
  return on;
}
const climR = v => Math.round(v * 10) / 10;
const climF = v => Number(v).toFixed(1).replace('.', ',');

/* График: температура, порог, зона гистерезиса и полоса работы вентилятора */
function climChart(cv, hist, o) {
  const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'), css = getComputedStyle(cv), v = n => css.getPropertyValue(n).trim();
  const ink = v('--ink'), mut = v('--muted'), line = v('--line'), hot = v('--cl-hot'), cool = v('--cl-cool');
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.font = '11px Inter,system-ui,sans-serif';
  const L = 34, R = W - 8, T = 10, B = H - 26, n = o.n || 90, vals = hist.map(p => p.m).filter(x => x != null);
  const lo = Math.floor(Math.min(o.thr - o.h - 1, ...vals)), hi = Math.ceil(Math.max(o.thr + 1, ...vals));
  const X = i => L + (R - L) * i / (n - 1), Y = t => B - (B - T) * (t - lo) / (hi - lo), off = o.grow ? 0 : Math.max(0, n - hist.length);
  c.lineWidth = 1; c.fillStyle = mut; c.strokeStyle = line;
  const stp = hi - lo > 12 ? 4 : hi - lo > 6 ? 2 : 1;
  for (let t = lo; t <= hi; t += stp) { c.beginPath(); c.moveTo(L, Y(t)); c.lineTo(R, Y(t)); c.stroke(); c.textAlign = 'right'; c.fillText(t + '°', L - 6, Y(t) + 4); }
  if (o.h > 0) { c.globalAlpha = .13; c.fillStyle = hot; c.fillRect(L, Y(o.thr), R - L, Y(o.thr - o.h) - Y(o.thr)); c.globalAlpha = 1; }
  const dash = (t, col, txt, dy) => { c.setLineDash([6, 5]); c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath(); c.moveTo(L, Y(t)); c.lineTo(R, Y(t)); c.stroke(); c.setLineDash([]); c.fillStyle = ink; c.textAlign = 'left'; c.fillText(txt, L + 6, Y(t) + dy); };
  dash(o.thr, hot, (o.h > 0 ? 'ВКЛ при ' : 'порог ') + climF(o.thr) + '°', -5);
  if (o.h > 0) dash(o.thr - o.h, cool, 'ВЫКЛ при ' + climF(o.thr - o.h) + '°', 14);
  const bw = (R - L) / (n - 1);
  hist.forEach((p, i) => { c.fillStyle = p.on ? cool : line; c.fillRect(X(i + off) - bw / 2, B + 8, bw + .6, 9); });
  c.lineWidth = 2.5; c.lineJoin = 'round'; c.strokeStyle = hot; c.beginPath(); let pen = false;
  hist.forEach((p, i) => { if (p.m == null) { pen = false; return; } const x = X(i + off), y = Y(p.m); if (pen) c.lineTo(x, y); else c.moveTo(x, y); pen = true; }); c.stroke();
  const last = hist[hist.length - 1];
  if (last && last.m != null) { const x = X(hist.length - 1 + off), y = Y(last.m); c.fillStyle = hot; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); }
}

/* Миссии повторяют проверочные сценарии: ниже порога, включение, зона гистерезиса, ручной режим, порог из облака, перезапуск */
const CLIM_MISSIONS = [
  { ic: '🤫', t: 'Тишина в классе', set: { T: 25.5, tout: 22, ppl: 24, thr: 24, on: true },
    task: 'Идёт контрольная, а вентилятор шумит. Добейтесь, чтобы в режиме **АВТО** он молчал **8 опросов подряд**.',
    hint: 'Можно поднять порог или убрать причину жары: меньше людей, прохладнее на улице.',
    check: (s, e, m) => { if (e === 'poll') m.n = s.auto && s.sensor && s.power && !s.on ? (m.n || 0) + 1 : 0; return m.n >= 8; }, prog: m => `${Math.min(8, m.n || 0)} / 8 опросов в тишине`,
    why: 'Пока температура ниже порога, условие `T ≥ порог` ложно, и система не вмешивается.' },
  { ic: '🔥', t: 'Проснись, автоматика!', set: { T: 20, tout: 16, ppl: 4, thr: 26 },
    task: 'Класс пустой и холодный. **Не трогая порог 26°**, создайте условия, при которых вентилятор включится сам.',
    hint: 'Впустите учеников и поднимите температуру на улице. Кнопка «Согреть» ускорит дело.',
    check: (s, e) => e === 'autoOn' && s.thr === 26, prog: (m, s) => s.thr === 26 ? 'порог 26° на месте' : 'верните порог 26°',
    why: 'Как только показание достигло порога, контроллер подал сигнал на реле, и оно замкнуло цепь вентилятора.' },
  { ic: '🔮', t: 'Предсказатель', set: { T: 27.8, tout: 22, ppl: 22, thr: 26, H: 1, on: true }, ask: ['26,0°', '25,5°', '25,0°', '24,0°'], ans: 2,
    task: 'Вентилятор работает, воздух остывает. Порог 26°, гистерезис 1°. **При какой температуре он выключится?** Выберите ответ и посмотрите, что будет.',
    hint: 'Нижняя граница — это порог минус гистерезис.',
    check: (s, e, m) => e === 'autoOff' && m.pick === 2, prog: m => m.pick == null ? 'сделайте прогноз' : m.pick === 2 ? 'проверяем прогноз…' : 'смотрим, что получится…',
    why: 'Между 26° и 25° вентилятор продолжал работать: внутри зоны гистерезиса система помнит прошлое решение.' },
  { ic: '🎛️', t: 'Ручное управление', set: { T: 23, tout: 18, ppl: 16, thr: 26 },
    task: 'Проветрите класс вручную: переведите пульт в режим **РУЧНОЙ**, включите вентилятор кнопкой **V4**, а затем выключите.',
    hint: 'Пока режим АВТО, кнопка V4 ничего не решает. Сначала переключатель V3.',
    check: (s, e, m) => { if (!s.auto && s.on) m.on = 1; return !!m.on && !s.auto && !s.on; }, prog: m => m.on ? 'включили — теперь выключите' : 'ждём включения вручную',
    why: 'В ручном режиме температура не участвует в решении: вентилятор повторяет положение V4.' },
  { ic: '☁️', t: 'Приказ из облака', set: { T: 24, tout: 18, ppl: 24, thr: 26 },
    task: 'Погоду и учеников не трогаем. Включите охлаждение в режиме АВТО **одним только ползунком порога V2**.',
    hint: 'Условие T ≥ порог станет верным, если опустить порог до текущей температуры.',
    check: (s, e, m) => { if (e === 'heat') m.bad = 1; return e === 'autoOn' && s.tout === 18 && s.ppl === 24 && !m.bad; }, prog: (m, s) => m.bad || s.tout !== 18 || s.ppl !== 24 ? 'условия изменены — начните миссию заново' : 'условия не изменены',
    why: 'Порог — обычная переменная. Пульт прислал новое значение, и на следующем опросе условие стало верным.' },
  { ic: '⚡', t: 'Отключили свет', set: { T: 27.5, tout: 24, ppl: 22, thr: 26, on: true },
    task: 'Вентилятор работает. **Отключите питание**, подождите 3 опроса и включите снова. В каком состоянии стартует система?',
    hint: 'Кнопка «Питание» под классом.',
    check: (s, e, m) => { if (e === 'poll' && !s.power) m.n = (m.n || 0) + 1; return e === 'boot' && m.n >= 3; }, prog: m => `без питания: ${Math.min(3, m.n || 0)} / 3`,
    why: 'При старте выход всегда выключен: это безопасное состояние. Вентилятор включится только после первого замера, если действительно жарко.' }
];

const CLIM_FAULTS = [
  { t: 'Датчик молчит', s: 'Температура на пульте не обновляется, автоматика не работает.',
    log: 'Ошибка чтения DHT11 (NaN): проверьте питание 3V3, GND и линию D2\nОшибка чтения DHT11 (NaN): проверьте питание 3V3, GND и линию D2',
    o: ['Перепутаны выводы датчика или плохой контакт на линии DATA', 'Слишком большой гистерезис', 'Неверный пароль Wi-Fi', 'Реле с инверсным входом'], a: 0,
    e: 'NaN значит «не число»: ответа от датчика нет. Сверьте VCC, GND и DATA с таблицей и пошевелите провод данных.' },
  { t: 'Реле-пулемёт', s: 'Около 26° реле непрерывно щёлкает, вентилятор дёргается.',
    log: 'T = 26.0 | порог 26.0 | гистерезис 0.0 | ВКЛ\nT = 25.9 | порог 26.0 | гистерезис 0.0 | ВЫКЛ\nT = 26.1 | порог 26.0 | гистерезис 0.0 | ВКЛ\nT = 25.9 | порог 26.0 | гистерезис 0.0 | ВЫКЛ',
    o: ['Нет общего GND', 'Гистерезис равен нулю', 'Датчик опрашивается слишком редко', 'Выбран ручной режим'], a: 1,
    e: 'Обе границы совпали, поэтому любая дрожь показаний переключает реле. Задайте HYSTERESIS_C = 1.0…2.0.' },
  { t: 'Всё наоборот', s: 'В журнале «ВЫКЛ», а вентилятор крутится. В журнале «ВКЛ» — он останавливается.',
    log: 'T = 23.4 | порог 26.0 | АВТО | охлаждение ВЫКЛ   ← а вентилятор работает\nT = 26.3 | порог 26.0 | АВТО | охлаждение ВКЛ    ← а вентилятор стоит',
    o: ['Сломан датчик температуры', 'Порог задан в градусах Фаренгейта', 'У реле инверсный вход: оно срабатывает по LOW', 'Не хватает библиотеки DHT'], a: 2,
    e: 'Логика программы верна, перевёрнут только выходной уровень. Поставьте COOLER_ACTIVE_LOW = true.' },
  { t: 'Нет связи', s: 'Плата бесконечно подключается, пульт показывает «устройство не в сети».',
    log: 'Connecting to School_5G\n.....................\n.....................',
    o: ['Перегорел вентилятор', 'Датчик подключён к D1', 'Слишком маленький порог', 'Сеть работает на 5 ГГц, а ESP8266 видит только 2,4 ГГц'], a: 3,
    e: 'Подсказка — в имени сети. Включите 2,4 ГГц на роутере или раздайте такую сеть с телефона, затем проверьте пароль и токен.' },
  { t: 'Кнопка не слушается', s: 'Нажимаем V4 «Включить», но вентилятор стоит.',
    log: 'Ручной сигнал охлаждения (V4): ВКЛ (игнорируется)\nT = 22.8 | порог 26.0 | Режим: АВТО | охлаждение ВЫКЛ',
    o: ['Включён режим АВТО: V4 работает только при V3 = 0', 'Обрыв провода GND', 'Датчик показывает NaN', 'Неверная скорость Монитора порта'], a: 0,
    e: 'В журнале ясно написано «Режим: АВТО». Переведите V3 в положение «Ручной».' },
  { t: 'Плата перезагружается', s: 'Как только стартует вентилятор, контроллер начинает работу с начала.',
    log: '>>> АВТО: T >= порога, охлаждение ВКЛЮЧЕНО\n\n ets Jan  8 2013, rst cause:2, boot mode:(3,6)\n=== Климат-контроль: старт ===',
    o: ['Слишком длинный текст в Serial.print', 'Просадка питания: мотору и плате не хватает одного порта USB', 'Гистерезис больше порога', 'Блокировка роутером'], a: 1,
    e: 'Пусковой ток мотора «сажает» напряжение. Питайте вентилятор от отдельного источника 5 В, но GND оставьте общим.' }
];

WIDGETS.climate = el => {
  const DEF = { T: 23.5, tout: 22, ppl: 24, thr: 26, H: 1, auto: true, man: false, on: false, sensor: true, power: true };
  const saved = Object.assign({ m: {}, f: {} }, store.get('eh_climate', {}) || {});
  let s, hist = [], log = [], tab = 'lab', mi = -1, ms = {}, done = false, fi = 0, timer = 0, run = true, fast = false, line = '', meas = null, errs = 0, duel = null, dTimer = 0;
  const inl = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
  const heads = Array.from({ length: 10 }, (_, i) => { const x = 46 + (i % 5) * 80, y = i < 5 ? 194 : 250, skin = ['#f2c9a5', '#d9a77c', '#f6d7b8', '#c98f62', '#eabf98'][i * 3 % 5], hair = ['#3b2a20', '#1f1a1a', '#6b4326', '#2b2b38', '#8a5a2c'][i * 2 % 5], sh = ['#5b7fd4', '#d4718f', '#5aa88f', '#c98b3f', '#8a74c9'][i % 5];
    return `<g class="cl-kid" data-kid="${i}"><path d="M${x - 17} ${y + 34}q0-22 17-22t17 22z" fill="${sh}"/><circle cx="${x}" cy="${y}" r="12" fill="${skin}"/><path d="M${x - 12} ${y - 1}a12 12 0 0 1 24 0q-12-7-24 0z" fill="${hair}"/><path class="cl-sweat" d="M${x + 13} ${y - 8}q5 7 0 9t0-9z" fill="#4aa8ee"/></g><rect x="${x - 30}" y="${y + 28}" width="60" height="7" rx="3" fill="#b98a5a"/>`; }).join('');

  el.innerHTML = `<div class="cl">
  <div class="cl-tabs" role="group" aria-label="Режим тренажёра">${[['lab', '🏫 Лаборатория'], ['mis', '🎯 Миссии'], ['duel', '⚔️ Дуэль алгоритмов'], ['fault', '🔧 Найди неисправность']].map(([k, n]) => `<button data-cl="tab" data-v="${k}">${n}<small data-n="${k}"></small></button>`).join('')}</div>
  <div class="cl-mis" data-p="mis"></div>
  <div data-p="lab">
    <div class="cl-top">
      <div class="cl-room">
        <svg viewBox="0 0 640 330" role="img" aria-label="Класс с датчиком температуры, контроллером, реле и вентилятором">
          <rect width="640" height="330" fill="#eef1f4"/><rect class="cl-heat" width="640" height="330"/><rect y="296" width="640" height="34" fill="#c9a77d"/><rect y="294" width="640" height="4" fill="#a98459"/>
          <g><rect x="22" y="26" width="132" height="112" rx="6" fill="#fff"/><rect class="cl-sky" x="29" y="33" width="118" height="98" rx="3"/><circle class="cl-sun" cx="118" cy="60" r="15" fill="#ffd34d"/><g class="cl-snow" fill="#fff"><circle cx="48" cy="55" r="3"/><circle cx="78" cy="82" r="3"/><circle cx="104" cy="52" r="3"/><circle cx="128" cy="98" r="3"/><circle cx="60" cy="110" r="3"/></g><path d="M88 33v98M29 82h118" stroke="#fff" stroke-width="5"/><text x="88" y="156" text-anchor="middle" class="cl-lbl">улица <tspan data-t="tout"></tspan></text></g>
          <g><rect x="178" y="26" width="232" height="104" rx="6" fill="#8a6a45"/><rect x="184" y="32" width="220" height="92" rx="3" fill="#24493f"/><text x="294" y="61" text-anchor="middle" class="cl-chalk" data-t="b1"></text><text x="294" y="86" text-anchor="middle" class="cl-chalk" data-t="b2"></text><text x="294" y="111" text-anchor="middle" class="cl-chalk y" data-t="b3"></text></g>
          <g><rect x="436" y="30" width="16" height="112" rx="8" fill="#fff" stroke="#b9c2cc" stroke-width="2"/><rect class="cl-merc" x="441" y="40" width="6" height="96" rx="3" fill="#e0532f"/><circle cx="444" cy="142" r="12" fill="#e0532f"/><text x="444" y="174" text-anchor="middle" class="cl-lbl b" data-t="room"></text></g>
          <g class="cl-fan"><circle cx="552" cy="82" r="55" fill="#fff" stroke="#8d9aa8" stroke-width="5"/><g class="cl-blades">${[0, 90, 180, 270].map(a => `<path d="M552 82c-9-16-11-34 3-46 15 4 18 26-3 46z" fill="#5b88c9" transform="rotate(${a} 552 82)"/>`).join('')}</g><circle cx="552" cy="82" r="9" fill="#33475c"/><path d="M497 82h110M552 27v110M513 43l78 78M591 43l-78 78" stroke="#8d9aa8" stroke-width="1.2" opacity=".55"/></g>
          <g class="cl-air" fill="none" stroke="#3f8fe0" stroke-width="3" stroke-linecap="round"><path d="M492 74H460"/><path d="M492 96H460"/><path d="M426 142q-45 16-90 4t-110 10"/><path d="M426 160q-50 18-100 6t-140 8"/></g>
          ${heads}
          <g><rect x="432" y="188" width="196" height="100" rx="8" fill="#fbfaf6" stroke="#cfcabb" stroke-width="2"/>
            <path class="cl-w data" d="M466 238H500"/><path class="cl-w sig" d="M552 238H580"/><path class="cl-w pow" d="M600 212V150"/>
            <rect x="442" y="220" width="26" height="36" rx="3" fill="#3f8fe0"/><path d="M447 227h16M447 234h16M447 241h16M447 248h16" stroke="#fff" stroke-width="2"/><text x="455" y="272" text-anchor="middle" class="cl-sm">DHT</text>
            <rect x="498" y="212" width="56" height="52" rx="4" fill="#22303f"/><rect x="507" y="220" width="38" height="22" rx="2" fill="#b8c2cc"/><circle class="cl-led p" cx="511" cy="254" r="4"/><circle class="cl-led w" cx="526" cy="254" r="4"/><text x="526" y="279" text-anchor="middle" class="cl-sm">ESP8266</text>
            <rect x="580" y="212" width="38" height="52" rx="4" fill="#2467b3"/><rect x="586" y="219" width="26" height="24" rx="2" fill="#dfe9f5"/><circle class="cl-led r" cx="599" cy="254" r="4"/><text x="599" y="279" text-anchor="middle" class="cl-sm">реле</text><text class="cl-click" x="599" y="205" text-anchor="middle">щёлк!</text></g>
          <rect class="cl-dark" width="640" height="330" fill="#0b1220"/>
        </svg>
        <div class="cl-env">
          <label>☀️ На улице <b data-t="tout2"></b><input type="range" data-r="tout" min="5" max="35" step="1"></label>
          <label>🧑‍🎓 Учеников <b data-t="ppl"></b><input type="range" data-r="ppl" min="0" max="30" step="1"></label>
          <div class="cl-btns"><button class="btn sm" data-cl="heat">🔥 Согреть</button><button class="btn sm" data-cl="cold">❄️ Проветрить</button><button class="btn sm" data-cl="sensor" aria-pressed="false">🔌 Датчик</button><button class="btn sm" data-cl="power" aria-pressed="true">⚡ Питание</button></div>
        </div>
      </div>
      <div class="cl-phone"><div class="cl-ph-h"><span>Пульт климата</span><i data-t="net"></i></div>
        <svg viewBox="0 0 200 118" aria-hidden="true"><path d="M22 104a78 78 0 0 1 156 0" class="cl-g0"/><path d="M22 104a78 78 0 0 1 156 0" class="cl-g1" pathLength="100"/><text x="100" y="90" text-anchor="middle" class="cl-gv" data-t="v0"></text><text x="100" y="111" text-anchor="middle" class="cl-gl">V0 · температура</text></svg>
        <div class="cl-stat" data-t="v1"></div>
        <label class="cl-sl"><span>V2 · Порог <b data-t="thr"></b></span><input type="range" data-r="thr" min="20" max="35" step="0.5"></label>
        <label class="cl-sl"><span>ΔT · Гистерезис <b data-t="H"></b></span><input type="range" data-r="H" min="0" max="3" step="0.1"></label>
        <div class="cl-sw"><span>V3 · Режим</span><button data-cl="auto" role="switch"></button></div>
        <div class="cl-sw"><span>V4 · Вентилятор</span><button data-cl="man" role="switch"></button></div>
      </div>
    </div>
    <div class="cl-ch"><div class="cl-ch-h"><b>График температуры</b><span class="cl-lg"><i class="h"></i>температура <i class="z"></i>зона гистерезиса <i class="c"></i>вентилятор работает</span>
      <span class="cl-sp"><span class="muted">Переключений: <b data-t="sw"></b></span><button class="btn sm" data-cl="run"></button><button class="btn sm" data-cl="fast"></button><button class="btn sm" data-cl="reset" aria-label="Начать заново">↺</button></span></div>
      <canvas class="cl-cv" role="img" aria-label="График температуры и работы вентилятора"></canvas></div>
    <div class="cl-two"><div class="cl-code"><div class="cl-cap">👁 Живой код: подсвечена строка, которая сработала</div><pre></pre></div>
      <div class="cl-log"><div class="cl-cap">🖥 Монитор порта · 115200 бод</div><pre></pre></div></div>
  </div>
  <div class="cl-duel" data-p="duel">
    <p class="cl-lead">Два одинаковых класса, одна погода, один порог 26°. Отличается только алгоритм. Нажмите «Старт» и считайте щелчки реле.</p>
    <div class="cl-env"><label>ΔT у «умного» <b data-t="dH"></b><input type="range" data-d="h" min="0.2" max="3" step="0.1" value="1"></label><label>Дрожь показаний <b data-t="dN"></b><input type="range" data-d="n" min="0" max="0.5" step="0.05" value="0.15"></label><div class="cl-btns"><button class="btn p" data-cl="duel">▶ Старт</button></div></div>
    <div class="cl-two">${[['a', '🤪 Простой', 'if (T >= 26) вкл; else выкл;'], ['b', '🧠 С гистерезисом', 'вкл при 26°, выкл при 26° − ΔT']].map(([k, n, c]) => `<section class="cl-side ${k}"><header><b>${n}</b><code>${c}</code></header><div class="cl-cnt"><b data-t="n${k}">0</b><span>щелчков реле</span></div><canvas class="cl-cv" data-dc="${k}" role="img" aria-label="График: ${n}"></canvas><p data-t="t${k}"></p></section>`).join('')}</div>
    <div class="cl-verdict" data-t="verdict" aria-live="polite"></div>
  </div>
  <div class="cl-fault" data-p="fault"></div></div>`;

  const root = el.firstElementChild, q = x => root.querySelector(x), qa = x => root.querySelectorAll(x);
  const put = (k, v) => qa(`[data-t="${k}"]`).forEach(n => { if (n.textContent !== String(v)) n.textContent = v; });
  const say = t => { log.push(t); if (log.length > 60) log.shift(); };
  const cvMain = q('.cl-ch canvas');

  function reset(o) { s = Object.assign({}, DEF, o || {}); s.sw = 0; hist = []; log = []; errs = 0; meas = climR(s.T); line = ''; say('=== Климат-контроль: старт ==='); draw(); }
  function setFan(on, why) {
    if (s.on === on) return; s.on = on; s.sw++; if (why) say('>>> ' + why);
    const k = q('.cl-click'); k.classList.remove('go'); void k.getBoundingClientRect(); k.classList.add('go');
  }
  function control() {          // решение контроллера по последнему замеру
    if (!s.power || meas == null) return;
    if (!s.auto) { line = 'man'; return setFan(s.man, s.man ? 'РУЧНОЙ: вентилятор включён' : 'РУЧНОЙ: вентилятор выключен'); }
    const next = climDecide(s.on, meas, s.thr, s.H); line = next === s.on ? 'keep' : next ? 'on' : 'off';
    if (next !== s.on) { setFan(next, next ? 'АВТО: T >= порога, охлаждение ВКЛЮЧЕНО' : 'АВТО: T <= порог - гистерезис, охлаждение ВЫКЛЮЧЕНО'); mission(next ? 'autoOn' : 'autoOff'); }
  }
  function poll() {             // один опрос датчика = 2 секунды модельного времени
    const eq = s.tout + s.ppl * .25 - (s.on ? 6 : 0); s.T += (eq - s.T) / 20;
    if (s.power) {
      if (!s.sensor) {
        errs++; meas = null; line = 'nan'; say(`Ошибка чтения DHT (NaN) #${errs}: проверьте питание, GND и линию данных`);
        if (errs >= 3 && s.auto && s.on) setFan(false, 'Датчик недоступен: охлаждение в безопасном состоянии (ВЫКЛ)');
        if (!s.auto) { line = 'man'; setFan(s.man); }
      } else {
        errs = 0; meas = climR(s.T + (Math.random() - .5) * .16); control();
        say(`T: ${meas.toFixed(1)} C | порог: ${s.thr.toFixed(1)} | ${s.auto ? 'АВТО' : 'РУЧНОЙ'} | охлаждение: ${s.on ? 'ВКЛ' : 'ВЫКЛ'}`);
      }
    } else { meas = null; line = ''; }
    hist.push({ m: meas, on: s.on }); if (hist.length > 90) hist.shift();
    mission('poll'); draw();
  }
  const CODE = [['nan', 'if (isnan(tempC)) return;   // датчик не ответил'], ['', 'if (autoMode) {'], ['on', '  if (!coolerOn && tempC >= targetTempC)'], ['on', '    applyCoolerOutput(true);'], ['off', '  else if (coolerOn && tempC <= targetTempC - HYSTERESIS_C)'], ['off', '    applyCoolerOutput(false);'], ['keep', '  // иначе ничего не меняем: система «помнит»'], ['', '} else {'], ['man', '  applyCoolerOutput(manualCooler);   // кнопка V4'], ['', '}']];
  function draw() {
    const p = Math.max(0, Math.min(1, (s.T - 18) / 14));
    root.style.setProperty('--gauge', s.T >= 27 ? '#ff7a3c' : s.T >= 23 ? '#f5b83d' : '#4aa8ee'); q('.cl-heat').setAttribute('fill', p > .5 ? '#ff7a3c' : '#5aa9ff'); q('.cl-heat').setAttribute('opacity', (Math.abs(p - .5) * .75).toFixed(3));
    q('.cl-merc').setAttribute('y', 136 - 96 * p); q('.cl-merc').setAttribute('height', 96 * p);
    q('.cl-sky').setAttribute('fill', s.tout < 12 ? '#a9c0d6' : s.tout > 27 ? '#7cc4ff' : '#9fd2fb');
    root.classList.toggle('is-on', s.on && s.power); root.classList.toggle('is-off', !s.power); root.classList.toggle('no-sensor', !s.sensor); root.classList.toggle('is-hot', s.T > 27); root.classList.toggle('is-snow', s.tout < 12); root.classList.toggle('is-paused', !run);
    qa('.cl-kid').forEach((k, i) => k.classList.toggle('hid', i >= Math.ceil(s.ppl / 3)));
    put('tout', s.tout + '°'); put('tout2', s.tout + '°'); put('ppl', s.ppl); put('room', climF(s.T) + '°'); put('thr', climF(s.thr) + '°'); put('H', climF(s.H) + '°'); put('sw', s.sw);
    put('b1', 'ВКЛ:  T ≥ ' + climF(s.thr) + '°'); put('b2', 'ВЫКЛ:  T ≤ ' + climF(s.thr - s.H) + '°'); put('b3', !s.power ? 'нет питания' : !s.auto ? 'ручной режим' : meas == null ? 'датчик молчит' : meas >= s.thr ? 'жарко!' : meas > s.thr - s.H ? 'зона памяти' : 'комфортно');
    put('v0', !s.power || meas == null ? '—' : climF(meas) + '°'); put('net', s.power ? '● в сети' : '○ не в сети'); q('[data-t=net]').className = s.power ? 'on' : '';
    q('.cl-g1').style.strokeDashoffset = 100 - 100 * (meas == null ? 0 : Math.max(0, Math.min(1, (meas - 10) / 30)));
    put('v1', s.on && s.power ? 'V1 · Охлаждение ВКЛ' : 'V1 · Охлаждение ВЫКЛ'); q('.cl-stat').classList.toggle('on', s.on && s.power);
    ['tout', 'ppl', 'thr', 'H'].forEach(k => { const r = q(`[data-r=${k}]`); if (+r.value !== s[k]) r.value = s[k]; });
    const sw = (k, on, t) => { const b = q(`.cl-sw [data-cl=${k}]`); b.textContent = t; b.setAttribute('aria-checked', on); b.setAttribute('aria-label', (k === 'auto' ? 'Режим: ' : 'Вентилятор вручную: ') + t); };
    sw('auto', s.auto, s.auto ? 'АВТО' : 'РУЧНОЙ'); sw('man', s.man, s.man ? 'ВКЛ' : 'ВЫКЛ'); q('.cl-sw [data-cl=man]').classList.toggle('dim', s.auto);
    q('[data-cl=sensor]').textContent = s.sensor ? '🔌 Отключить датчик' : '🔌 Подключить датчик'; q('[data-cl=sensor]').setAttribute('aria-pressed', !s.sensor);
    q('[data-cl=power]').textContent = s.power ? '⚡ Питание: есть' : '⚡ Питание: нет'; q('[data-cl=power]').setAttribute('aria-pressed', s.power);
    q('[data-cl=run]').textContent = run ? '⏸ Пауза' : '▶ Пуск'; q('[data-cl=fast]').textContent = fast ? '🐇 Быстро' : '🐢 Обычно';
    const note = meas == null ? '' : line === 'on' ? `${climF(meas)} ≥ ${climF(s.thr)} — верно` : line === 'off' ? `${climF(meas)} ≤ ${climF(s.thr - s.H)} — верно` : line === 'keep' ? `${climF(meas)}° — ни одно условие не выполнено` : '';
    q('.cl-code pre').innerHTML = CODE.map(([k, t], i) => `<span class="${k && k === line ? 'hit' : ''}">${esc(t)}${k && k === line && note && CODE.findIndex(c => c[0] === k) === i ? `<em>${esc(note)}</em>` : ''}</span>`).join('');
    const lg = q('.cl-log pre'), stick = lg.scrollHeight - lg.scrollTop - lg.clientHeight < 40;
    lg.innerHTML = log.map(t => `<span class="${/^>>>/.test(t) ? 'ev' : /^Ошибка/.test(t) ? 'er' : ''}">${esc(t)}</span>`).join(''); if (stick) lg.scrollTop = lg.scrollHeight;
    climChart(cvMain, hist, { thr: s.thr, h: s.H });
  }

  /* ---------- Миссии ---------- */
  function mission(e) {
    if (tab !== 'mis' || mi < 0 || done) return; const M = CLIM_MISSIONS[mi];
    if (M.check(s, e, ms)) { done = true; saved.m[mi] = 1; store.set('eh_climate', saved); misDraw(); counts(); if (CLIM_MISSIONS.every((_, i) => saved.m[i])) party(); return; }
    if (e === 'autoOff' && M.ask && ms.pick != null && ms.pick !== M.ans) { ms.miss = 1; run = false; loop(); misDraw(); return; }
    const p = q('.cl-prog'); if (p) p.textContent = M.prog(ms, s);
  }
  function misOpen(i) { mi = i; ms = {}; done = false; run = !CLIM_MISSIONS[i].ask; reset(CLIM_MISSIONS[i].set); misDraw(); loop(); }
  function misDraw() {
    const M = CLIM_MISSIONS[mi], n = CLIM_MISSIONS.filter((_, i) => saved.m[i]).length;
    q('[data-p=mis]').innerHTML = `<div class="cl-steps">${CLIM_MISSIONS.map((x, i) => `<button data-cl="mis" data-v="${i}" class="${i === mi ? 'on' : ''} ${saved.m[i] ? 'ok' : ''}" aria-label="Миссия ${i + 1}: ${esc(x.t)}${saved.m[i] ? ', пройдена' : ''}"><span>${saved.m[i] ? '✓' : x.ic}</span><small>${esc(x.t)}</small></button>`).join('')}</div>
      <div class="cl-brief ${done ? 'win' : ''}" aria-live="polite"><div class="cl-bi">${done ? '🏅' : M.ic}</div><div><b>${done ? 'Миссия выполнена!' : `Миссия ${mi + 1}. ${esc(M.t)}`}</b><p>${inl(done ? M.why : ms.miss ? `Выключился при ${climF(s.thr - s.H)}°, а не там, где вы ожидали. ${M.hint}` : M.task)}</p>
      ${M.ask && !done ? `<div class="cl-btns">${ms.miss ? '<button class="btn sm p" data-cl="again">↻ Новый прогноз</button>' : M.ask.map((a, i) => `<button class="btn sm ${ms.pick === i ? 'p' : ''}" data-cl="pick" data-v="${i}" ${ms.pick != null ? 'disabled' : ''}>${a}</button>`).join('')}</div>` : ''}
      <div class="cl-bf">${done ? (n < CLIM_MISSIONS.length ? '<button class="btn sm p" data-cl="next">Следующая миссия →</button>' : '<b>🎉 Все шесть миссий пройдены. Вы инженер климат-контроля!</b>') : `<span class="cl-prog">${esc(M.prog(ms, s))}</span><details><summary>💡 Подсказка</summary>${esc(M.hint)}</details>`}<button class="btn sm ghost" data-cl="again">↺ Заново</button></div></div></div>`;
  }

  /* ---------- Дуэль: общая погода и шум, разные алгоритмы ---------- */
  function duelStart() {
    clearInterval(dTimer); const h = +q('[data-d=h]').value, nz = +q('[data-d=n]').value, side = () => ({ T: 24.5, on: false, n: 0, hist: [] });
    duel = { a: side(), b: side(), h, k: 0 }; put('verdict', ''); q('.cl-verdict').classList.remove('on');
    dTimer = setInterval(() => {
      const noise = (Math.random() - .5) * 2 * nz; duel.k++;
      for (const k of ['a', 'b']) { const d = duel[k]; d.T += (28 - (d.on ? 6 : 0) - d.T) / 20; const m = climR(d.T + noise), on = k === 'a' ? m >= 26 : climDecide(d.on, m, 26, h); if (on !== d.on) d.n++; d.on = on; d.hist.push({ m, on }); }
      duelDraw(); if (duel.k >= 120) { clearInterval(dTimer); dTimer = 0; duelEnd(); }
    }, 90);
  }
  function duelDraw() {
    put('dH', climF(q('[data-d=h]').value) + '°'); put('dN', '±' + String((+q('[data-d=n]').value).toFixed(2)).replace('.', ',') + '°');
    const h = duel ? duel.h : +q('[data-d=h]').value;
    for (const k of ['a', 'b']) { const d = duel ? duel[k] : { n: 0, hist: [] }; put('n' + k, d.n); climChart(q(`[data-dc=${k}]`), d.hist, { thr: 26, h: k === 'a' ? 0 : h, n: 120, grow: true }); }
  }
  function duelEnd() {
    const { a, b } = duel, life = n => { if (!n) return 'ни одного переключения'; const hrs = 100000 / (n * 15); return hrs < 72 ? `≈ ${Math.round(hrs)} ч` : `≈ ${Math.round(hrs / 24)} сут.`; };   // 120 опросов = 4 минуты, то есть ×15 за час
    put('ta', `В таком темпе реле на 100 000 срабатываний проживёт ${life(a.n)}`); put('tb', `В таком темпе реле на 100 000 срабатываний проживёт ${life(b.n)}`);
    const r = b.n ? a.n / b.n : a.n;
    put('verdict', a.n > b.n ? `За 4 минуты модели простой алгоритм щёлкнул ${a.n} раз, а с гистерезисом — ${b.n}: в ${r.toFixed(1).replace('.', ',')} раза меньше износа. Цена — температура гуляет на ${climF(duel.h)}° шире.` : 'Разницы почти нет: гистерезис слишком мал. Увеличьте ΔT и повторите.'); q('.cl-verdict').classList.add('on');
  }

  /* ---------- Неисправности ---------- */
  function faultDraw(pick) {
    const F = CLIM_FAULTS[fi], n = CLIM_FAULTS.filter((_, i) => saved.f[i]).length, ok = pick === F.a;
    q('[data-p=fault]').innerHTML = `<div class="cl-steps">${CLIM_FAULTS.map((x, i) => `<button data-cl="fault" data-v="${i}" class="${i === fi ? 'on' : ''} ${saved.f[i] ? 'ok' : ''}" aria-label="Случай ${i + 1}: ${esc(x.t)}"><span>${saved.f[i] ? '✓' : i + 1}</span><small>${esc(x.t)}</small></button>`).join('')}</div>
      <div class="cl-case"><div><h3>${esc(F.t)}</h3><p>${esc(F.s)}</p><div class="cl-log"><div class="cl-cap">🖥 Что в Мониторе порта</div><pre>${F.log.split('\n').map(l => `<span class="${/Ошибка|rst cause/.test(l) ? 'er' : /^>>>/.test(l) ? 'ev' : ''}">${esc(l) || ' '}</span>`).join('')}</pre></div></div>
      <div><b>В чём причина?</b><div class="cl-opts">${F.o.map((o, i) => `<button data-cl="ans" data-v="${i}" class="${pick === i ? (ok ? 'ok' : 'bad') : ''}">${esc(o)}</button>`).join('')}</div>
      <div class="cl-fb ${pick == null ? '' : ok ? 'ok' : 'bad'}" aria-live="polite">${pick == null ? '' : ok ? `<b>Точно!</b> ${esc(F.e)}` : '<b>Не похоже.</b> Перечитайте журнал: в нём есть улика.'}</div>
      ${ok ? (n < CLIM_FAULTS.length ? '<button class="btn p" data-cl="nextf">Следующий случай →</button>' : '<b>🎉 Все неисправности найдены!</b>') : ''}</div></div>`;
  }

  function counts() { const c = (o, a) => `${a.filter((_, i) => o[i]).length}/${a.length}`; q('[data-n=mis]').textContent = c(saved.m, CLIM_MISSIONS); q('[data-n=fault]').textContent = c(saved.f, CLIM_FAULTS); }
  function party() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const b = document.createElement('div'); b.className = 'cl-party'; b.setAttribute('aria-hidden', 'true');
    b.innerHTML = Array.from({ length: 28 }, (_, i) => `<span style="left:${Math.random() * 100}%;animation-delay:${(Math.random() * .6).toFixed(2)}s">${['🎉', '❄️', '⭐', '🏅'][i % 4]}</span>`).join(''); root.appendChild(b); setTimeout(() => b.remove(), 3200);
  }
  function loop() { clearInterval(timer); timer = 0; if (run && (tab === 'lab' || tab === 'mis')) timer = setInterval(poll, fast ? 180 : 650); if (s) draw(); }
  function open(t) {
    tab = t; clearInterval(dTimer); dTimer = 0;
    qa('[data-p]').forEach(p => p.classList.toggle('hide', !(p.dataset.p === t || (t === 'mis' && p.dataset.p === 'lab'))));
    qa('.cl-tabs button').forEach(b => { b.classList.toggle('on', b.dataset.v === t); b.setAttribute('aria-pressed', b.dataset.v === t); });
    if (t === 'mis') { const f = CLIM_MISSIONS.findIndex((_, i) => !saved.m[i]); return misOpen(f < 0 ? 0 : f); }
    if (t === 'lab') { run = true; reset(); }
    if (t === 'duel') { duel = null; put('ta', ''); put('tb', ''); q('.cl-verdict').classList.remove('on'); duelDraw(); }
    if (t === 'fault') { const f = CLIM_FAULTS.findIndex((_, i) => !saved.f[i]); fi = f < 0 ? 0 : f; faultDraw(); }
    loop();
  }

  root.addEventListener('click', e => {
    const b = e.target.closest('[data-cl]'); if (!b) return; const a = b.dataset.cl, v = b.dataset.v;
    if (a === 'tab') return open(v);
    if (a === 'mis') return misOpen(+v);
    if (a === 'again') return misOpen(mi);
    if (a === 'next') { const f = CLIM_MISSIONS.findIndex((_, i) => !saved.m[i]); return misOpen(f < 0 ? 0 : f); }
    if (a === 'pick') { ms.pick = +v; run = true; misDraw(); return loop(); }
    if (a === 'fault') { fi = +v; return faultDraw(); }
    if (a === 'nextf') { fi = Math.max(0, CLIM_FAULTS.findIndex((_, i) => !saved.f[i])); return faultDraw(); }
    if (a === 'ans') { if (+v === CLIM_FAULTS[fi].a) { saved.f[fi] = 1; store.set('eh_climate', saved); counts(); if (CLIM_FAULTS.every((_, i) => saved.f[i])) party(); } return faultDraw(+v); }
    if (a === 'duel') return duelStart();
    if (a === 'run') { run = !run; return loop(); }
    if (a === 'fast') { fast = !fast; return loop(); }
    if (a === 'reset') return tab === 'mis' ? misOpen(mi) : reset();
    if (a === 'heat') { s.T = Math.min(36, s.T + 1.5); mission('heat'); }
    if (a === 'cold') s.T = Math.max(8, s.T - 1.5);
    if (a === 'sensor') { s.sensor = !s.sensor; say(s.sensor ? 'Датчик подключён' : 'Датчик отключён'); }
    if (a === 'power') { s.power = !s.power; if (s.power) { log = []; errs = 0; say('=== Климат-контроль: старт ==='); say('Охлаждение: ВЫКЛ (безопасный старт)'); mission('boot'); } else { s.on = false; s.man = false; meas = null; line = ''; } }
    if (a === 'auto' && s.power) { s.auto = !s.auto; say('Режим управления (V3): ' + (s.auto ? 'АВТО' : 'РУЧНОЙ')); control(); mission('mode'); }
    if (a === 'man' && s.power) { s.man = !s.man; say(`Ручной сигнал охлаждения (V4): ${s.man ? 'ВКЛ' : 'ВЫКЛ'}${s.auto ? ' (игнорируется: включён режим АВТО)' : ''}`); if (!s.auto) control(); mission('man'); }
    draw();
  });
  root.addEventListener('input', e => { const k = e.target.dataset.r; if (k) { s[k] = +e.target.value; draw(); } if (e.target.dataset.d && !dTimer) { duel = null; duelDraw(); } });
  root.addEventListener('change', e => { if (e.target.dataset.r === 'thr') say(`Новый порог температуры (V2): ${s.thr.toFixed(1)} C`); });
  const ro = new ResizeObserver(() => { if (tab === 'duel') duelDraw(); else if (tab !== 'fault') climChart(cvMain, hist, { thr: s.thr, h: s.H }); }); ro.observe(root);
  counts(); open('lab');
  return () => { clearInterval(timer); clearInterval(dTimer); ro.disconnect(); };
};
