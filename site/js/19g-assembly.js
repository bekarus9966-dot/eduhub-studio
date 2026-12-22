/* EduHub Studio · Симулятор сборки «Климат-контроль»: детали, провода, включение питания, диагностика по электрическим цепям */

/* Детали: размеры, выводы [x, y, направление провода]. Координаты — внутри детали */
const ASM_PARTS = {
  b: { n: 'Плата NodeMCU', ic: '🧠', d: 'ESP8266: читает датчик и командует реле', w: 170, h: 236,
    pins: { VU: [0, 64, 'l'], G1: [0, 98, 'l'], RST: [0, 132, 'l'], A0: [0, 166, 'l'], D0: [170, 34, 'r'], D1: [170, 68, 'r'], D2: [170, 102, 'r'], D4: [170, 136, 'r'], '3V3': [170, 170, 'r'], G2: [170, 204, 'r'] } },
  d: { n: 'Датчик DHT11', ic: '🌡️', d: 'измеряет температуру', w: 136, h: 124, pins: { VCC: [0, 28, 'l'], DATA: [0, 62, 'l'], GND: [0, 96, 'l'] } },
  r: { n: 'Модуль реле', ic: '🔀', d: 'замыкает цепь вентилятора', w: 190, h: 136, pins: { VCC: [0, 34, 'l'], GND: [0, 68, 'l'], IN: [0, 102, 'l'], NO: [190, 34, 'r'], COM: [190, 68, 'r'], NC: [190, 102, 'r'] } },
  f: { n: 'Вентилятор 5 В', ic: '🌀', d: 'охлаждает класс', w: 136, h: 122, pins: { P: [0, 42, 'l'], M: [0, 80, 'l'] } }
};
const ASM_NAME = { 'b.VU': 'VU (5 В) платы', 'b.3V3': '3V3 платы', 'b.G1': 'GND платы', 'b.G2': 'GND платы', 'b.RST': 'RST платы', 'b.A0': 'A0 платы', 'b.D0': 'D0 платы', 'b.D1': 'D1 платы', 'b.D2': 'D2 платы', 'b.D4': 'D4 платы',
  'd.VCC': 'VCC датчика', 'd.DATA': 'DATA датчика', 'd.GND': 'GND датчика', 'r.VCC': 'VCC реле', 'r.GND': 'GND реле', 'r.IN': 'IN реле', 'r.NO': 'контакт NO', 'r.COM': 'контакт COM', 'r.NC': 'контакт NC', 'f.P': '«+» вентилятора', 'f.M': '«−» вентилятора' };
const asmName = p => p[0] === 'p' ? 'шина +5 В' : p[0] === 'n' ? 'шина GND' : ASM_NAME[p];

/* Цепи: провода и внутренние соединения объединяют выводы. contact — какой контакт реле замкнут с COM */
function asmNet(wires, contact) {
  const up = {}, find = a => { if (up[a] === undefined) up[a] = a; while (up[a] !== a) a = up[a]; return a; }, join = (a, b) => { up[find(a)] = find(b); };
  join('b.G1', 'b.G2');
  const node = p => p[0] === 'p' ? 'p' : p[0] === 'n' ? 'n' : p;
  wires.forEach(([a, b]) => join(node(a), node(b)));
  if (contact) join('r.COM', 'r.' + contact);
  return (a, b) => find(node(a)) === find(node(b));
}

/* Полная проверка схемы. Возвращает список причин (danger — питание подавать нельзя) и то, что реально работает */
function asmCheck(wires) {
  const N = asmNet(wires, 'NC'), Y = asmNet(wires, 'NO'), V = 'b.VU', V3 = 'b.3V3', G = 'b.G1', out = [], io = ['b.D0', 'b.D1', 'b.D2', 'b.D4', 'b.A0'];
  const add = (k, danger, sym, why, fix) => out.push({ k, danger, sym, why, fix });
  const coil = N('r.VCC', V) && N('r.GND', G) && N('r.IN', 'b.D1'), any = (a, b) => N(a, b) || (coil && Y(a, b));
  /* Опасные соединения */
  if (any(V, G)) add('short5', 1, 'Искра! Компьютер отключил USB-порт.', N(V, G) ? '5 В соединены с GND напрямую: это короткое замыкание.' : 'Когда реле сработает, его контакты замкнут 5 В на GND.', 'Найдите провод, который связывает красную цепь с чёрной, и снимите его.');
  if (any(V3, G)) add('short3', 1, 'Стабилизатор платы мгновенно нагрелся.', 'Вывод 3V3 соединён с GND: короткое замыкание.', 'Разъедините 3V3 и GND.');
  if (any(V, V3)) add('bridge', 1, 'Пахнет горячим пластиком.', 'Цепи 5 В и 3,3 В соединены. На 3,3-вольтовую часть платы попало 5 В.', 'Датчик питайте от 3V3, реле — от 5 В, и не соединяйте эти цепи.');
  const hot = io.concat('b.RST').filter(p => any(p, V));
  if (hot.length) add('io5', 1, 'Плата может сгореть.', `На вывод ${hot.map(p => p.slice(2)).join(', ')} подано 5 В, а он рассчитан на 3,3 В.`, 'Уберите провод от 5 В с этого вывода.');
  if (N('d.VCC', G) && (N('d.GND', V3) || N('d.GND', V))) add('dhtRev', 1, 'Датчик быстро нагревается!', 'У датчика перепутаны питание и земля.', 'VCC датчика — к 3V3, GND датчика — к GND.');
  if (N('d.VCC', V) && N('d.GND', G) && io.some(p => N('d.DATA', p))) add('dht5', 1, 'Стоп: на линии данных может оказаться 5 В.', 'Датчик запитан от 5 В, поэтому его сигнал опасен для 3,3-вольтового входа ESP8266.', 'Переставьте VCC датчика на 3V3.');
  if (N('r.VCC', G) && N('r.GND', V)) add('relRev', 1, 'Модуль реле нагревается!', 'У реле перепутаны питание и земля.', 'VCC реле — к 5 В, GND реле — к GND.');
  if (any('b.D1', G) || any('b.D1', V3)) add('d1', 1, 'Вывод D1 перегружен.', 'D1 выдаёт сигнал, а он соединён напрямую с питанием или землёй.', 'К D1 подключайте только вход IN реле.');
  if (io.filter(p => !any(p, V)).some(p => (any('f.P', p) && any('f.M', G)) || (any('f.M', p) && (any('f.P', V) || any('f.P', V3))))) add('fanIo', 1, 'Вывод платы не выдержит мотор.', 'Вентилятор питается прямо от сигнального вывода. Мотору нужен ток в разы больше.', 'Питайте вентилятор от 5 В через контакты реле.');
  /* Плата не стартует */
  const dead = N('b.RST', G); if (dead) add('rst', 0, 'Плата молчит, Монитор порта пуст.', 'Вывод RST соединён с GND: плата всё время перезагружается.', 'Снимите провод с RST.');
  /* Датчик */
  const sPow = N('d.VCC', V3), sGnd = N('d.GND', G), tied = N('b.D1', 'b.D2'), sDat = N('d.DATA', 'b.D2') && !N('d.DATA', G) && !N('d.DATA', V3) && !tied, sensor = sPow && sGnd && sDat;
  const swapped = N('d.DATA', 'b.D1') && N('r.IN', 'b.D2') && !tied;
  if (tied) add('tied', 0, 'Показания датчика — мусор.', 'D1 и D2 соединены между собой: команда реле мешает данным датчика.', 'Разведите провода: DATA — D2, IN — D1.');
  else if (swapped) add('swap', 0, 'Датчик не отвечает, реле щёлкает невпопад.', 'Перепутаны сигнальные провода: DATA на D1, а IN на D2.', 'Поменяйте их местами: DATA — D2, IN — D1.');
  else {
    if (!sPow) add('dV', 0, 'Датчик не отвечает: NaN.', N('d.VCC', V) ? 'Датчик подключён к 5 В вместо 3,3 В.' : 'На датчик не приходит питание.', 'Соедините VCC датчика с 3V3.');
    if (!sGnd) add('dG', 0, 'Датчик не отвечает: NaN.', 'У датчика нет общей земли с платой.', 'Соедините GND датчика с GND.');
    if (!sDat) { const p = io.find(x => N('d.DATA', x)); add('dD', 0, 'Датчик не отвечает: NaN.', N('d.DATA', G) ? 'Линия DATA замкнута на землю.' : N('d.DATA', V3) ? 'Линия DATA соединена с питанием.' : p ? `DATA подключён к ${p.slice(2)}, а в программе указан D2.` : 'Провод данных никуда не ведёт.', 'Соедините DATA датчика с D2.'); }
  }
  /* Реле */
  if (!N('r.VCC', V)) add('rV', 0, 'Реле не щёлкает.', N('r.VCC', V3) ? 'Реле питается от 3,3 В: катушке не хватает силы.' : 'На реле не приходит питание 5 В.', 'Соедините VCC реле с шиной +5 В или VU.');
  if (!N('r.GND', G)) add('rG', 0, 'Реле не щёлкает.', 'У реле нет общей земли с платой, поэтому сигнал IN не с чем сравнить.', 'Соедините GND реле с GND.');
  if (!N('r.IN', 'b.D1') && !swapped) { const p = io.find(x => N('r.IN', x)); add('rI', 0, 'Реле не щёлкает.', p ? `Вход IN подключён к ${p.slice(2)}, а команду выдаёт D1.` : 'На вход IN не приходит команда.', 'Соедините IN реле с D1.'); }
  /* Вентилятор: смотрим цепь при отпущенном и сработавшем реле */
  const spin = X => X('f.P', V) && X('f.M', G), fanOn = spin(Y), fanOff = spin(N);
  if (fanOn && fanOff) add('fAlways', 0, 'Вентилятор крутится всегда.', 'Ток идёт мимо контактов реле.', 'Плюс вентилятора должен идти через реле: 5 В → COM, NO → «+».');
  else if (fanOff) add('fNC', 0, 'Вентилятор работает наоборот.', 'Использован контакт NC: он замкнут, пока реле отпущено.', 'Переставьте провод с NC на NO.');
  else if (!fanOn) {
    const rev = X => X('f.M', V) && X('f.P', G), low = X => X('f.P', V3) && X('f.M', G);
    if (rev(Y) || rev(N)) add('fRev', 0, 'Вентилятор не крутится.', 'Перепутана полярность: «+» на земле, «−» на 5 В.', 'Поменяйте провода вентилятора местами.');
    else if (low(Y) || low(N)) add('fLow', 0, 'Вентилятор едва дёргается.', 'Ему досталось 3,3 В вместо 5 В.', 'Подайте на COM 5 В, а не 3V3.');
    else { const w = []; if (!Y('f.M', G)) w.push('минус вентилятора не соединён с GND'); if (!Y('f.P', V)) w.push(Y('f.P', 'r.COM') ? 'на контакт COM не приходит 5 В' : 'плюс вентилятора не подключён к контакту NO');
      add('fOpen', 0, 'Вентилятор не крутится.', 'Цепь разомкнута: ' + w.join(', ') + '.', 'Соберите цепь: 5 В → COM, NO → «+», «−» → GND.'); }
  }
  return { issues: out, danger: out.some(x => x.danger), ok: !out.length, dead, sensor, coil, fanOn, fanOff };
}

/* Порядок сборки: соединение, что сделать и зачем */
const ASM_STEPS = [
  ['b.G1', 'n', 'GND платы → шина GND', 'Начинаем с земли. Это общий ноль, от которого отсчитываются все напряжения.'],
  ['b.VU', 'p', 'VU платы → шина +5 В', 'VU отдаёт 5 В от USB. Шина раздаст питание реле и вентилятору.'],
  ['d.VCC', 'b.3V3', 'VCC датчика → 3V3', 'Датчик питаем от 3,3 В, чтобы его сигнал был безопасен для платы.'],
  ['d.GND', 'n', 'GND датчика → шина GND', 'Без общей земли плата не поймёт сигнал датчика.'],
  ['d.DATA', 'b.D2', 'DATA датчика → D2', 'По этому проводу идут цифры температуры. В программе указан именно D2.'],
  ['r.VCC', 'p', 'VCC реле → шина +5 В', 'Катушке реле нужно 5 В, от 3,3 В она не сработает.'],
  ['r.GND', 'n', 'GND реле → шина GND', 'Снова общая земля: иначе команда не дойдёт.'],
  ['r.IN', 'b.D1', 'IN реле → D1', 'Командный провод: плата подаёт сигнал, реле щёлкает.'],
  ['r.COM', 'p', 'COM реле → шина +5 В', 'Начинается силовая цепь. COM — общий контакт реле.'],
  ['f.P', 'r.NO', '«+» вентилятора → NO', 'NO разомкнут, пока реле не сработало. Значит, без команды вентилятор стоит.'],
  ['f.M', 'n', '«−» вентилятора → шина GND', 'Цепь замкнулась: ток пойдёт, как только щёлкнет реле.']
];
const ASM_GOOD = [['b.G1', 'n.0'], ['b.VU', 'p.0'], ['d.VCC', 'b.3V3'], ['d.GND', 'n.2'], ['d.DATA', 'b.D2'], ['r.VCC', 'p.6'], ['r.GND', 'n.6'], ['r.IN', 'b.D1'], ['r.COM', 'p.7'], ['f.P', 'r.NO'], ['f.M', 'n.7']];
/* Ремонт: в готовой схеме заменён один-два провода */
const ASM_FIX = [
  { t: 'Датчик молчит', s: 'После уборки в кабинете на пульте пропала температура.', ch: { 'd.DATA': ['d.DATA', 'b.D4'] } },
  { t: 'Всё наоборот', s: 'В холодном классе вентилятор дует, а в жару замирает.', ch: { 'f.P': ['f.P', 'r.NC'] } },
  { t: 'Тихое реле', s: 'Температура видна, команда идёт, но щелчка нет.', ch: { 'r.VCC': ['r.VCC', 'b.3V3'] } },
  { t: 'Потерянный ноль', s: 'Плюс и команда на месте, а реле не понимает сигнал.', ch: { 'r.GND': null } },
  { t: 'Путаница', s: 'Кто-то переподключил оба сигнальных провода.', ch: { 'd.DATA': ['d.DATA', 'b.D1'], 'r.IN': ['r.IN', 'b.D2'] } },
  { t: 'Горячий датчик', s: 'Датчик обжигает пальцы. Включать нельзя, пока не найдёте причину.', ch: { 'd.VCC': ['d.VCC', 'n.1'], 'd.GND': ['d.GND', 'b.3V3'] } }
];

WIDGETS.assembly = el => {
  const LAY = { wide: { W: 900, H: 470, b: [66, 28], d: [352, 190], r: [530, 28], f: [742, 218], rail: [40, 348, 660, 78] }, tall: { W: 440, H: 750, b: [62, 24], d: [292, 40], r: [180, 300], f: [268, 480], rail: [18, 640, 404, 48] } };
  const saved = Object.assign({ fix: {} }, store.get('eh_asm', {}) || {});
  const inl = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let mode = 'guide', lay = '', at = {}, parts = new Set(), wires = [], sel = null, pick = null, on = false, res = null, T = 24, relay = false, seenOn = false, done = false, log = [], timer = 0, clock = 0, t0 = 0, spent = 0, bad = 0, tries = 0, probe = false, msg = null, fi = 0, drag = null, cmd = false, thr = 26, auto = true, man = false, seenOff = false;

  el.innerHTML = `<div class="cl asm">
  <div class="cl-tabs" role="group" aria-label="Режим сборки">${[['guide', '📘 По шагам'], ['free', '🧩 Соберу сам'], ['fix', '🔧 Ремонт'], ['exam', '⏱ Экзамен']].map(([k, n]) => `<button data-a="mode" data-v="${k}">${n}<small data-n="${k}"></small></button>`).join('')}</div>
  <div class="asm-brief" aria-live="polite"></div>
  <div class="asm-kit" role="group" aria-label="Коробка с деталями"></div>
  <div class="asm-bench"><svg role="group" aria-label="Монтажный стол"></svg></div>
  <div class="asm-bar"><button class="btn p" data-a="power"></button><button class="btn" data-a="probe">🔎 Прозвонить схему</button><button class="btn" data-a="undo">↩ Отменить провод</button><button class="btn" data-a="del">✂️ Снять выбранный</button><button class="btn" data-a="clear">🧹 Начать заново</button></div>
  <div class="asm-clock hide">⏱ <b data-t="clock">0:00</b></div><div class="asm-res" aria-live="polite"></div>
  <div class="cl-two asm-run"><div class="asm-test"><b>🌡 Проверка в работе</b><label>Температура у датчика <b data-t="T"></b><input type="range" data-r="T" min="18" max="34" step="0.5" aria-label="Температура у датчика"></label>
    <p class="muted" data-t="rule"></p><ul class="asm-ck"></ul></div>
    <div class="cl-phone"><div class="cl-ph-h"><span>📱 Blynk</span><i data-t="net"></i></div><div class="asm-v0" data-t="v0"></div><div class="cl-stat" data-t="v1"></div>
      <label class="cl-sl"><span>V2 · Порог <b data-t="thr"></b></span><input type="range" data-r="thr" min="20" max="33" step="0.5" aria-label="V2, порог"></label>
      <div class="cl-sw"><span>V3 · Режим</span><button data-a="v3" role="switch" aria-label="V3, режим"></button></div><div class="cl-sw"><span>V4 · Вентилятор</span><button data-a="v4" role="switch" aria-label="V4, вентилятор"></button></div></div>
    <div class="cl-log"><div class="cl-cap">🖥 Монитор порта · 115200 бод</div><pre></pre></div></div>
  <details class="asm-tab"><summary>📋 Таблица подключений</summary><div class="tblwrap"><table><thead><tr><th>Деталь</th><th>Вывод</th><th>Куда</th></tr></thead><tbody>
    ${[['DHT11', 'VCC / DATA / GND', '3V3 / D2 / GND'], ['Реле', 'VCC / GND / IN', '5 В / GND / D1'], ['Реле, контакты', 'COM / NO', '5 В / «+» вентилятора'], ['Вентилятор', '«−»', 'GND']].map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details></div>`;
  const root = el.firstElementChild, q = x => root.querySelector(x), svg = q('.asm-bench svg');

  /* ---------- Рисование ---------- */
  const railPins = () => { const [x, y, w, h] = LAY[lay].rail, o = {}; for (let i = 0; i < 8; i++) { const px = x + w * (i + .6) / 9; o['p.' + i] = [px, y + 26, 'u']; o['n.' + i] = [px + w / 18, y + 26 + h * .5 + 8, 'u']; } return o; };
  const pos = p => { if (p[0] === 'p' || p[0] === 'n') return railPins()[p]; const [k, n] = p.split('.'), a = ASM_PARTS[k].pins[n]; return [at[k][0] + a[0], at[k][1] + a[1], a[2]]; };
  /* Узел обновляется, только если содержимое изменилось: иначе нажатие на кнопку внутри него может потеряться */
  const html = (n, h) => { if (n._h !== h) { n._h = h; n.innerHTML = h; } };
  const DIR = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] };
  function path(A, B) {
    const L = Math.max(34, Math.min(130, Math.hypot(A[0] - B[0], A[1] - B[1]) * .42)), a = DIR[A[2]] || [0, 0], b = DIR[B[2]] || [0, 0];
    const k = (P, d) => d[0] < 0 ? Math.min(L, (P[0] - 6) * 1.3) : L, La = k(A, a), Lb = k(B, b);   // петля не выходит за край стола
    return `M${A[0]} ${A[1]}C${A[0] + a[0] * La} ${A[1] + a[1] * La} ${B[0] + b[0] * Lb} ${B[1] + b[1] * Lb} ${B[0]} ${B[1]}`;
  }
  const color = w => { const h = r => w.some(p => r.test(p)); return h(/^n|\.G(1|2|ND)$|f\.M/) ? '#2b3340' : h(/^p|VU/) ? '#d8413a' : h(/3V3/) ? '#e8852c' : h(/D2|DATA/) ? '#d9a514' : h(/D1|\.IN/) ? '#2c9a5b' : '#4a78d6'; };
  const lab = (x, y, t, a, c) => `<text x="${x}" y="${y}" text-anchor="${a || 'middle'}" class="asm-l ${c || ''}">${t}</text>`;
  const BODY = {
    b: () => `<rect width="170" height="236" rx="12" fill="#1f2c3b"/><rect x="62" y="-8" width="46" height="24" rx="4" fill="#aab4bf"/><rect x="52" y="140" width="66" height="58" rx="5" fill="#c3ccd5"/><path d="M60 208h50M60 216h50" stroke="#d8b04a" stroke-width="3"/>${lab(85, 174, 'ESP8266', '', 'dk')}<circle class="asm-led p" cx="70" cy="42" r="5"/><circle class="asm-led w" cx="100" cy="42" r="5"/>${lab(85, 66, 'NodeMCU')}`,
    d: () => `<rect width="136" height="124" rx="10" fill="#2f7fd6"/><g stroke="#fff" stroke-width="3" opacity=".8">${[26, 38, 50, 62, 74].map(y => `<path d="M72 ${y}h48"/>`).join('')}</g>${lab(96, 102, 'DHT11')}<text x="96" y="-8" text-anchor="middle" class="asm-l ink asm-temp"></text>`,
    r: () => `<rect width="190" height="136" rx="10" fill="#2467b3"/><rect x="58" y="16" width="72" height="66" rx="5" fill="#dfe9f5"/>${lab(94, 46, 'РЕЛЕ', '', 'dk')}<g fill="none" stroke="#22303f" stroke-width="3.5" stroke-linecap="round"><path class="asm-a0" d="M74 66h20l18-9"/><path class="asm-a1" d="M74 66h40"/></g><circle class="asm-led r" cx="94" cy="104" r="6"/>`,
    f: () => `<rect width="136" height="122" rx="14" fill="#e9eef4" stroke="#8d9aa8" stroke-width="3"/><circle cx="82" cy="61" r="44" fill="#fff" stroke="#b5c0cb" stroke-width="2"/><g class="asm-bl">${[0, 90, 180, 270].map(a => `<path d="M82 61c-8-13-9-28 2-38 13 4 15 23-2 38z" fill="#5b88c9" transform="rotate(${a} 82 61)"/>`).join('')}<circle cx="82" cy="61" r="7" fill="#33404e"/></g>`
  };
  const pinLab = (k, n, a) => { const t = k === 'f' ? (n === 'P' ? '+' : '−') : /^G[12]$/.test(n) ? 'GND' : n; return a[2] === 'l' ? lab(a[0] + 15, a[1] + 5, t, 'start', k === 'f' ? 'ink' : '') : a[2] === 'r' ? lab(a[0] - 15, a[1] + 5, t, 'end') : a[2] === 'd' ? lab(a[0], a[1] - 15, t) : lab(a[0], a[1] + 25, t, '', 'ink'); };
  const pinG = (id, x, y) => `<g class="asm-pin" data-pin="${id}" tabindex="0" role="button" aria-label="${esc(asmName(id))}${/^[pn]\./.test(id) ? ', гнездо ' + (+id.slice(2) + 1) : ''}"><circle cx="${x}" cy="${y}" r="17" class="h"/><circle cx="${x}" cy="${y}" r="8" class="v"/></g>`;

  function scene() {
    const L = LAY[lay], [x, y, w, h] = L.rail, H = h * .5 + 60, rp = railPins(), y1 = y + 26, y2 = y1 + h * .5 + 8;
    svg.setAttribute('viewBox', `0 0 ${L.W} ${L.H}`);
    svg.innerHTML = `<rect width="${L.W}" height="${L.H}" class="asm-desk"/><g><rect x="${x}" y="${y}" width="${w}" height="${H}" rx="10" fill="#fbfaf6" stroke="#cfcabb" stroke-width="2"/><path d="M${x + 12} ${y1}H${x + w - 12}" stroke="#d8413a" stroke-width="3" opacity=".45"/><path d="M${x + 12} ${y2}H${x + w - 12}" stroke="#2b3340" stroke-width="3" opacity=".4"/>${lab(x + w - 10, y1 - 8, '+5 В', 'end', 'red')}${lab(x + w - 10, y2 + 19, 'GND', 'end', 'dk')}</g>
      ${Object.keys(ASM_PARTS).map(k => { const P = ASM_PARTS[k], [px, py] = at[k]; return parts.has(k) ? `<g class="asm-part" data-part="${k}" transform="translate(${px} ${py})">${BODY[k]()}${Object.entries(P.pins).map(([n, a]) => pinLab(k, n, a)).join('')}</g>` : `<g class="asm-slot" data-slot="${k}" transform="translate(${px} ${py})"><rect width="${P.w}" height="${P.h}" rx="12"/><text x="${P.w / 2}" y="${P.h / 2 - 2}" text-anchor="middle" class="asm-e">${P.ic}</text>${lab(P.w / 2, P.h / 2 + 26, P.n.replace(/^(Плата|Датчик|Модуль) /, ''), '', 'ink')}</g>`; }).join('')}
      <g class="asm-ws"></g><path class="asm-ghost" d=""/>
      <g>${Object.entries(rp).map(([id, p]) => pinG(id, p[0], p[1])).join('')}${[...parts].flatMap(k => Object.keys(ASM_PARTS[k].pins).map(n => { const p = pos(k + '.' + n); return pinG(k + '.' + n, p[0], p[1]); })).join('')}</g><g class="asm-boom" aria-hidden="true"></g>`;
    drawWires(); state();
  }
  function drawWires() {
    q('.asm-ws').innerHTML = wires.map((w, i) => { const d = path(pos(w[0]), pos(w[1])), c = color(w); return `<g class="asm-wire ${i === sel ? 'sel' : ''}" data-wire="${i}"><path class="h" d="${d}"/><path class="o" d="${d}"/><path class="c" d="${d}" stroke="${c}"/></g>`; }).join('');
  }
  const same = (a, b) => asmNet(wires)(a, b);
  const step = () => parts.size < 4 ? -1 : ASM_STEPS.findIndex(s => !same(s[0], s[1]));
  const isEnd = (id, end) => end === 'p' || end === 'n' ? id[0] === end && id[1] === '.' : end === 'b.G1' ? /^b\.G/.test(id) : id === end;

  /* ---------- Состояние экрана ---------- */
  function state() {
    root.classList.toggle('a-on', on); root.classList.toggle('a-spin', on && !!res && (relay ? res.fanOn : res.fanOff)); root.classList.toggle('a-rel', relay); root.classList.toggle('a-dead', on && !!res && res.dead);
    const st = step(), S = mode === 'guide' && st >= 0 ? ASM_STEPS[st] : null, used = new Set(wires.flat());
    root.querySelectorAll('.asm-pin').forEach(n => { const id = n.dataset.pin; n.classList.toggle('pick', id === pick); n.classList.toggle('used', used.has(id)); n.classList.toggle('hint', !!S && !on && (isEnd(id, S[0]) || isEnd(id, S[1]))); });
    const t = q('.asm-temp'); if (t) t.textContent = on && res && !res.dead ? (res.sensor ? climF(T) + '°' : 'NaN') : '';
    html(q('.asm-kit'), parts.size < 4 ? `<span>Коробка с деталями:</span>${Object.entries(ASM_PARTS).map(([k, p]) => parts.has(k) ? '' : `<button data-a="part" data-v="${k}"><i>${p.ic}</i><b>${p.n}</b><small>${p.d}</small></button>`).join('')}<button data-a="mains"><i>🔌</i><b>Провод 220 В</b><small>лежал рядом</small></button><button class="btn sm" data-a="all">Выложить всё</button>` : '');
    const pw = q('[data-a=power]'); pw.textContent = on ? '⏹ Отключить питание' : '⚡ Включить питание'; pw.disabled = parts.size < 4;
    q('[data-a=probe]').classList.toggle('hide', mode === 'exam' || mode === 'guide'); q('[data-a=undo]').disabled = on || !wires.length; q('[data-a=del]').disabled = on || sel == null;
    q('.asm-clock').classList.toggle('hide', mode !== 'exam'); q('[data-t=clock]').textContent = mmss(spent);
    q('.asm-tab').classList.toggle('hide', mode === 'exam'); q('.asm-run').classList.toggle('hide', !on);
    q('[data-r=T]').value = T; q('[data-t=T]').textContent = climF(T) + '°';
    const live = on && !res.dead, put = (k, v) => { const n = q(`[data-t=${k}]`); if (n.textContent !== v) n.textContent = v; };
    const ck = [['Плата стартовала и вышла в Blynk', live], ['Датчик отвечает, V0 обновляется', live && res.sensor], ['Нагрели до порога: вентилятор заработал', seenOn], ['Остудили на 1° ниже порога: остановился', seenOff], ['Blynk: V3 → РУЧНОЙ, V4 → ВКЛ', done]];
    put('rule', `Порог ${climF(thr)}°, гистерезис 1°: включение при ${climF(thr)}°, выключение при ${climF(thr - 1)}°.`); put('net', live ? '● online' : '○ offline'); q('[data-t=net]').className = live ? 'on' : ''; put('v0', live && res.sensor ? climF(T) + '°' : '--'); put('v1', 'V1 · Охлаждение ' + (relay ? 'ВКЛ' : 'ВЫКЛ')); q('[data-t=v1]').classList.toggle('on', relay); put('thr', climF(thr) + '°'); q('[data-r=thr]').value = thr;
    [['v3', auto, auto ? 'АВТО' : 'РУЧНОЙ'], ['v4', man, man ? 'ВКЛ' : 'ВЫКЛ']].forEach(([k, v, s]) => { const n = q(`[data-a=${k}]`); n.textContent = s; n.setAttribute('aria-checked', v); });
    html(q('.asm-ck'), on ? ck.map(([n, k]) => `<li class="${k ? 'ok' : ''}">${k ? '✓' : '○'} ${n}</li>`).join('') : '');
    const pre = q('.cl-log pre'); pre.innerHTML = log.slice(-40).map(l => `<span class="${/Ошибка/.test(l) ? 'er' : /^>>>/.test(l) ? 'ev' : ''}">${esc(l)}</span>`).join(''); pre.scrollTop = pre.scrollHeight;
    brief(st); result();
    q('[data-n=guide]').textContent = saved.guide ? '✓' : ''; q('[data-n=free]').textContent = saved.free ? '✓' : ''; q('[data-n=fix]').textContent = `${ASM_FIX.filter((_, i) => saved.fix[i]).length}/${ASM_FIX.length}`; q('[data-n=exam]').textContent = saved.exam ? saved.exam + ' б.' : '';
    root.querySelectorAll('.cl-tabs button').forEach(b => { b.classList.toggle('on', b.dataset.v === mode); b.setAttribute('aria-pressed', b.dataset.v === mode); });
  }
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const score = () => Math.max(0, 100 - bad * 20 - tries * 10 - Math.max(0, Math.floor((spent - 240) / 30)) * 5);
  function brief(st) {
    let h = '';
    const box = (ic, t, p, x, c) => `<div class="cl-brief ${c || ''}"><div class="cl-bi">${ic}</div><div><b>${t}</b><p>${p}</p>${x || ''}</div></div>`;
    if (mode === 'fix') h = `<div class="cl-steps">${ASM_FIX.map((x, i) => `<button data-a="case" data-v="${i}" class="${i === fi ? 'on' : ''} ${saved.fix[i] ? 'ok' : ''}"><span>${saved.fix[i] ? '✓' : i + 1}</span><small>${x.t}</small></button>`).join('')}</div>`;
    const test = !seenOn ? `Двигайте ползунок под столом: **нагрейте датчик до ${climF(thr)}°**.` : !seenOff ? `Вентилятор работает. Теперь **остудите до ${climF(thr - 1)}°**.` : 'Автоматика работает. Возьмите пульт **Blynk**: переведите **V3 в РУЧНОЙ** и включите **V4**.';
    if (done) h += box('🎉', mode === 'fix' ? 'Починили!' : 'Система работает!', mode === 'exam' ? `Результат: <b>${score()} из 100</b>. Время ${mmss(spent)}, опасных включений: ${bad}, неудачных: ${tries}.` : 'Датчик измеряет, плата решает, реле включает и выключает вентилятор, а пульт Blynk управляет им издалека.', mode === 'guide' ? '<button class="btn p" data-a="mode" data-v="free">Теперь соберу сам →</button>' : mode === 'free' ? '<button class="btn p" data-a="mode" data-v="fix">К ремонту →</button>' : mode === 'fix' ? (ASM_FIX.every((_, i) => saved.fix[i]) ? '<button class="btn p" data-a="mode" data-v="exam">На экзамен →</button>' : '<button class="btn p" data-a="nextcase">Следующая поломка →</button>') : '<button class="btn p" data-a="clear">Пересдать</button>', 'win');
    else if (mode === 'guide') h += st === -1 && parts.size < 4 ? box('📦', 'Шаг 1. Выложите детали', 'Нажимайте на детали в коробке: они лягут на свои места. Питание пока отключено.') : st >= 0 ? box('🔗', `Провод ${st + 1} из ${ASM_STEPS.length}. ${ASM_STEPS[st][2]}`, `${ASM_STEPS[st][3]} <span class="muted">Нажмите на один мигающий вывод, потом на другой, или протяните провод.</span>`, `<div class="pbar"><i style="width:${Math.round(st / ASM_STEPS.length * 100)}%"></i></div>`) : on ? box('🌡', 'Проверьте систему в работе', inl(test)) : box('⚡', 'Схема собрана. Включайте питание', 'Сначала взгляните на стол ещё раз: красное не должно касаться чёрного.');
    else if (mode === 'free') h += box('🧩', on ? 'Проверьте систему в работе' : 'Соберите климат-контроль сами', on ? inl(test) : 'Подсказок на выводах нет. Если схема не заработает, прочитайте симптом и найдите причину. Таблица подключений лежит под столом.');
    else if (mode === 'fix') h += box('🛠️', ASM_FIX[fi].t, ASM_FIX[fi].s + (on ? ' ' + inl(test) : ' Нажмите на провод, чтобы выбрать его, и снимите. Затем проведите правильный и включите питание.'));
    else h += box('⏱', `Экзамен`, on ? inl(test) : 'Соберите схему по памяти. Время пошло. Опасное включение стоит 20 баллов, неудачное — 10. После четвёртой минуты каждые 30 секунд отнимают 5 баллов.');
    html(q('.asm-brief'), h);
  }
  function result() {
    const r = q('.asm-res'); let h = '';
    if (msg) h = `<div class="asm-msg ${msg.c}"><b>${msg.t}</b> ${msg.d || ''}</div>`;
    if (probe) { const I = asmCheck(wires).issues; h += I.length ? `<div class="asm-msg warn"><b>🔎 Прозвонка нашла: ${I.length}</b><ul>${I.map(x => `<li>${x.danger ? '⛔ ' : ''}${x.why} <span>${x.fix}</span></li>`).join('')}</ul></div>` : '<div class="asm-msg ok"><b>🔎 Все цепи верны.</b> Можно включать питание.</div>'; }
    else if (on && res && !res.ok) h += `<div class="asm-msg warn"><b>Не всё работает.</b><ul>${[...new Set(res.issues.map(x => x.sym))].map(s => `<li>${s}</li>`).join('')}</ul><span>Отключите питание и ${mode === 'exam' ? 'найдите ошибку' : 'найдите причину сами или прозвоните схему'}.</span></div>`;
    html(r, h);
  }
  const tell = (t, d, c) => { msg = t ? { t, d, c: c || 'warn' } : null; };

  /* ---------- Действия ---------- */
  function place(k) { if (parts.has(k)) return; parts.add(k); tell(); scene(); }
  function connect(a, b) {
    pick = null;
    if (a === b) return state();
    if (on) { tell('Сначала отключите питание.', 'Провода меняют только на обесточенной схеме.'); return state(); }
    if (wires.some(w => (w[0] === a && w[1] === b) || (w[0] === b && w[1] === a))) return state();
    if (mode === 'guide') {
      const st = step(), S = ASM_STEPS[st];
      if (!S) { tell('Все провода уже на месте.', 'Включайте питание.', 'ok'); return state(); }
      if (!((isEnd(a, S[0]) && isEnd(b, S[1])) || (isEnd(a, S[1]) && isEnd(b, S[0])))) { tell('Не сюда.', `Вы соединили: ${asmName(a)} и ${asmName(b)}. Сейчас нужно: ${S[2]}.`); return state(); }
    }
    wires.push([a, b]); sel = null; probe = false; tell(); drawWires(); state();
  }
  function tap(id) { sel = null; if (on) { tell('Сначала отключите питание.', 'Провода меняют только на обесточенной схеме.'); return state(); } if (!pick) { pick = id; drawWires(); return state(); } connect(pick, id); drawWires(); }
  function removeWire(i) { if (on || i == null) return; wires.splice(i, 1); sel = null; probe = false; tell(); drawWires(); state(); }
  function off() { on = false; relay = false; res = null; clearInterval(timer); timer = 0; }
  function power() {
    if (on) { off(); tell(); return state(); }
    pick = null; sel = null; probe = false; drawWires(); const r = asmCheck(wires);
    if (r.danger) {
      const x = r.issues.find(i => i.danger); bad++; tell('💥 ' + x.sym, mode === 'exam' ? 'Питание снято. Найдите опасное соединение.' : `${x.why} ${x.fix} Питание снято, детали в симуляторе целы. Настоящие могли бы сгореть.`, 'bad');
      const p = pos('b.VU'); q('.asm-boom').innerHTML = `<g transform="translate(${p[0] + 85} ${p[1] + 40})">${Array.from({ length: 10 }, (_, i) => `<path d="M0 0L${Math.round(Math.cos(i * .628) * 90)} ${Math.round(Math.sin(i * .628) * 90)}"/>`).join('')}<text text-anchor="middle" y="22">💥</text></g>`;
      setTimeout(() => { const b = q('.asm-boom'); if (b) b.innerHTML = ''; }, 1100); return state();
    }
    if (!r.ok) tries++;
    on = true; res = r; relay = false; seenOn = seenOff = done = man = false; T = 24; tell(); log = r.dead ? [] : ['=== Климат-контроль: старт ===', 'Охлаждение: ВЫКЛ (безопасный старт)', '[Blynk] Ready: синхронизация V2, V3; сброс V4 в 0'];
    timer = setInterval(poll, 900); poll();
  }
  function poll() {
    if (!on || res.dead) return state();
    if (!res.sensor) { log.push('Ошибка чтения DHT11 (NaN)'); return state(); }
    const next = auto ? climDecide(cmd, T, thr, 1) : man; if (next !== cmd) { cmd = next; log.push(!auto ? '>>> РУЧНОЙ (V4): охлаждение ' + (next ? 'ВКЛЮЧЕНО' : 'ВЫКЛЮЧЕНО') : next ? '>>> АВТО: T >= порога, охлаждение ВКЛЮЧЕНО' : '>>> АВТО: T <= порог - гистерезис, охлаждение ВЫКЛЮЧЕНО'); }
    relay = cmd && res.coil; log.push(`T: ${T.toFixed(1)} C | порог: ${thr.toFixed(1)} | охлаждение: ${cmd ? 'ВКЛ' : 'ВЫКЛ'}`); if (log.length > 80) log.shift();
    if (res.ok && !done) { if (auto && cmd) seenOn = true; else if (auto && seenOn) seenOff = true; else if (!auto && cmd && seenOff) win(); }
    state();
  }
  function win() {
    done = true; if (mode === 'fix') saved.fix[fi] = 1; else if (mode === 'exam') { clearInterval(clock); clock = 0; saved.exam = Math.max(saved.exam || 0, score()); } else saved[mode] = 1;
    store.set('eh_asm', saved);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const b = document.createElement('div'); b.className = 'cl-party'; b.setAttribute('aria-hidden', 'true');
    b.innerHTML = Array.from({ length: 28 }, (_, i) => `<span style="left:${Math.random() * 100}%;animation-delay:${(Math.random() * .6).toFixed(2)}s">${['🎉', '🔧', '⭐', '🌀'][i % 4]}</span>`).join(''); root.appendChild(b); setTimeout(() => b.remove(), 3200);
  }
  function open(m, c) {
    off(); clearInterval(clock); clock = 0; mode = m; wires = []; parts = new Set(); sel = pick = null; probe = false; seenOn = seenOff = done = cmd = man = false; auto = true; thr = 26; log = []; bad = tries = spent = 0; T = 24; tell();
    if (m === 'fix') {
      const f = ASM_FIX.findIndex((_, i) => !saved.fix[i]); fi = c != null ? c : Math.max(0, f); parts = new Set(['b', 'd', 'r', 'f']);
      wires = ASM_GOOD.flatMap(w => { const ch = ASM_FIX[fi].ch; return w[0] in ch ? (ch[w[0]] ? [ch[w[0]].slice()] : []) : [w.slice()]; });
    }
    if (m === 'exam') { t0 = Date.now(); clock = setInterval(() => { spent = Math.floor((Date.now() - t0) / 1000); const n = q('[data-t=clock]'); if (n) n.textContent = mmss(spent); }, 1000); }
    scene();
  }

  root.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) { const s = e.target.closest('[data-slot]'); if (s) place(s.dataset.slot); return; }
    const a = b.dataset.a, v = b.dataset.v;
    if (a === 'mode') return open(v); if (a === 'case') return open('fix', +v); if (a === 'nextcase') return open('fix'); if (a === 'clear') return open(mode, mode === 'fix' ? fi : null);
    if (a === 'part') return place(v); if (a === 'all') { parts = new Set(['b', 'd', 'r', 'f']); tell(); return scene(); }
    if (a === 'mains') { tell('⛔ Провод 220 В возвращаем учителю.', 'Напряжение сети опасно для жизни. В учебных схемах работаем только с 5 В от USB.', 'bad'); return state(); }
    if (a === 'power') { cmd = false; return power(); } if (a === 'undo') return removeWire(wires.length - 1); if (a === 'del') return removeWire(sel);
    if (a === 'v3' || a === 'v4') { if (!on || res.dead) return; if (a === 'v3') { auto = !auto; log.push('Режим управления (V3): ' + (auto ? 'АВТО' : 'РУЧНОЙ')); } else { man = !man; log.push(`Ручной сигнал (V4): ${man ? 'ВКЛ' : 'ВЫКЛ'}${auto ? ' (игнорируется: АВТО)' : ''}`); } return poll(); }
    if (a === 'probe') { if (on) { tell('Сначала отключите питание.', 'Прозванивают только обесточенную схему.'); } else { probe = !probe; tell(); } return state(); }
  });
  root.addEventListener('input', e => { if (e.target.dataset.r === 'thr') { thr = +e.target.value; q('[data-t=thr]').textContent = climF(thr) + '°'; } if (e.target.dataset.r === 'T') { T = +e.target.value; q('[data-t=T]').textContent = climF(T) + '°'; const t = q('.asm-temp'); if (t && on && res.sensor) t.textContent = climF(T) + '°'; } });

  /* Провода: касание двух выводов или протягивание. Мышью можно двигать и сами детали */
  const pt = e => { const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y]; };
  svg.addEventListener('pointerdown', e => {
    if (e.button) return; const pin = e.target.closest('[data-pin]'), wi = e.target.closest('[data-wire]'), part = e.target.closest('[data-part]');
    if (pin) drag = { pin: pin.dataset.pin, x: e.clientX, y: e.clientY };
    else if (wi) { if (!on) { sel = sel === +wi.dataset.wire ? null : +wi.dataset.wire; pick = null; tell(); drawWires(); state(); } return; }
    else if (part && e.pointerType === 'mouse') { const p = pt(e), k = part.dataset.part; drag = { part: k, dx: p[0] - at[k][0], dy: p[1] - at[k][1] }; }
    else { if (pick || sel != null) { pick = sel = null; drawWires(); state(); } return; }
    try { svg.setPointerCapture(e.pointerId); } catch (x) {}
  });
  svg.addEventListener('pointermove', e => {
    if (!drag) return; const p = pt(e);
    if (drag.pin) { if (on || (!drag.mv && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7)) return; drag.mv = true; const g = q('.asm-ghost'); g.setAttribute('d', path(pos(drag.pin), [p[0], p[1], ''])); return; }
    const P = ASM_PARTS[drag.part], L = LAY[lay], c = (v, a, b) => Math.max(a, Math.min(b, v));
    at[drag.part] = [Math.round(c(p[0] - drag.dx, 10, L.W - P.w - 10)), Math.round(c(p[1] - drag.dy, 14, L.rail[1] - P.h - 12))]; scene();
  });
  const drop = e => {
    const d = drag; drag = null; if (!d || !d.pin) return; const g = q('.asm-ghost'); if (g) g.setAttribute('d', '');
    if (e.type === 'pointercancel') return; if (!d.mv) return tap(d.pin);
    const p = pt(e); let best = null, bd = 26; root.querySelectorAll('.asm-pin').forEach(n => { const o = pos(n.dataset.pin), r = Math.hypot(o[0] - p[0], o[1] - p[1]); if (r < bd) { bd = r; best = n.dataset.pin; } });
    if (best) { connect(d.pin, best); drawWires(); }
  };
  svg.addEventListener('pointerup', drop); svg.addEventListener('pointercancel', drop);
  root.addEventListener('keydown', e => {
    const pin = e.target.closest && e.target.closest('[data-pin]');
    if (pin && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tap(pin.dataset.pin); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel != null && e.target.tagName !== 'INPUT') { e.preventDefault(); removeWire(sel); }
  });

  const fit = () => { const w = el.clientWidth; if (!w) return; const k = w < 620 ? 'tall' : 'wide'; if (k === lay) return; lay = k; at = {}; Object.keys(ASM_PARTS).forEach(p => { at[p] = LAY[k][p].slice(); }); if (svg.childNodes.length) scene(); };
  lay = ''; const w0 = el.clientWidth || 900; lay = w0 < 620 ? 'tall' : 'wide'; Object.keys(ASM_PARTS).forEach(p => { at[p] = LAY[lay][p].slice(); });
  const ro = new ResizeObserver(fit); ro.observe(root);
  open('guide');
  return () => { clearInterval(timer); clearInterval(clock); ro.disconnect(); };
};
