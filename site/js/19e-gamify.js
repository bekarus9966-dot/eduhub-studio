/* EduHub Studio · 19e. КОНСТРУКТОР ГЕЙМИФИКАЦИИ */
/* =========================================================
   «🎮 Геймификация»: учитель выбирает вид геймификации, заполняет методическую карту
   (блоки проектирования с примерами, как в шаблонах для педагогов) и получает:
     • играбельный интерактивный модуль — предпросмотр, автономный HTML-файл, ресурс каталога;
     • готовый промпт для любого ИИ;
     • методическую карту с ключами ответов (.md / печать).
   Содержание игры собирает Gemini по карте; без ИИ — каркас по шаблону или готовый пример.
   Движок игр — 19d-game-runtime.js.
   ========================================================= */
TAX.fmt.game = TAX.fmt.game || { icon: '🎮', ru: 'Игровые модули', kk: 'Ойын модульдері', en: 'Game modules' };
Object.assign(UI.ru, { nav_game: 'Геймификация', m_game: 'Конструктор игр по шаблонам: уровни, квест, квест-комната, командная битва, ситуации выбора.' });
Object.assign(UI.kk, { nav_game: 'Геймификация', m_game: 'Үлгілер бойынша ойын құрастырушы: деңгейлер, квест, эскейп-рум, командалық сайыс, таңдау жағдаяттары.' });
Object.assign(UI.en, { nav_game: 'Gamification', m_game: 'Template-based game builder: levels, story quest, escape room, team battle, decision scenarios.' });

/* ---------- Виды геймификации и блоки проектирования ---------- */
const GM_COMMON = [
  ['meta', 'Предмет, тема и класс/курс'],
  ['outcome', 'Учебный результат (по Блуму)']
];
const GM_KINDS = {
  levels: { ic: '🌳', name: 'Структурная геймификация («Дерево тем» и уровни прогресса)', short: 'Уровни и дерево тем',
    when: 'тема объёмная, требует поэтапного усложнения от базовых действий к комплексным задачам, регулярности и визуализации личного роста.',
    blocks: [['frame', 'Каркас уровней (3 ступени сложности)', 'Уровень 1 «Стажёр» (2 базовых перевода) → Уровень 2 «Практик» (2 задачи на арифметику) → Уровень 3 «Мастер» (1 комплексный кейс)'],
      ['rule', 'Условие перехода и функциональная награда', 'Переход при 2/2 верных ответах; награда — открытие интерактивной «Шпаргалки-алгоритма» или бонусного разбора'],
      ['tracker', 'Личный трекер достижений', 'Шкала прогресса модуля (%) и коллекция значков освоенных микронавыков («Перевод в 2-ую СС», «Проверка ошибок»)']] },
  quest: { ic: '🗺️', name: 'Сюжетная геймификация (квест-миссия)', short: 'Сюжетный квест',
    when: 'нужно повысить мотивацию и связать задания общим смыслом: каждое верное решение продвигает историю, ошибка — часть сюжета, а не повод для отметки.',
    blocks: [['legend', 'Легенда и роль обучающегося', 'Ученики — кадеты звездолёта «Байт»: бортовой компьютер повреждён, связь восстановится, только если расшифровать коды'],
      ['chapters', 'Главы-миссии (3–5 испытаний)', 'Гл. 1 «Сигнал SOS» — перевод из 2-ой в 10-ую; Гл. 2 «Шлюз» — пароль в двоичной; Гл. 3 «Ядро» — определить систему счисления'],
      ['finale', 'Жизни, подсказки и финал', '3 жизни на главу, после ошибки — подсказка; финал — «связь восстановлена» и вывод о роли двоичного кода']] },
  escape: { ic: '🔐', name: 'Квест-комната (escape room)', short: 'Квест-комната',
    when: 'нужно закрепить и проверить материал в динамике: каждый замок — задание с однозначным ответом-кодом, ограничение времени добавляет азарт.',
    blocks: [['room', 'Сценарий «комнаты» и цель', 'Лаборатория шифров заперта: чтобы выйти, нужно открыть 3 кодовых замка за 10 минут'],
      ['locks', 'Замки: задания с ответом-кодом', 'Замок 1 — 7 в двоичной (111); Замок 2 — 1001₂ в десятичной (9); Замок 3 — сумма 11₂ + 11₂ в десятичной (6)'],
      ['hints', 'Подсказки и ограничение времени', 'Таймер 10 минут; подсказка к каждому замку отнимает 1 минуту']] },
  battle: { ic: '🏆', name: 'Соревновательная геймификация (командная битва на табло)', short: 'Командная битва',
    when: 'обобщающее повторение в классе: команды выбирают категорию и стоимость вопроса, учитель ведёт игру на проекторе.',
    blocks: [['cats', 'Категории и стоимость вопросов', '3 категории («Перевод в 2-ую», «Из 2-ой в 10-ую», «Факты») × 3 вопроса по 100–300 баллов'],
      ['rules', 'Правила командной игры', '2 команды; отвечает команда, первой поднявшая руку; при ошибке право ответа переходит к сопернику'],
      ['reflect', 'Итоги и рефлексия', 'Победа по сумме баллов; в конце каждая команда объясняет решение самого трудного вопроса']] },
  dilemma: { ic: '🧭', name: 'Ситуации выбора (симулятор решений)', short: 'Ситуации выбора',
    when: 'важно применить знания в жизненном или профессиональном контексте: обучающийся выбирает решение и видит последствия, баллы показывают качество решений.',
    blocks: [['context', 'Контекст и роль обучающегося', 'Ты — стажёр IT-отдела: коллеги просят помочь с двоичными данными'],
      ['situations', 'Ситуации и варианты решений', '3 ситуации × 3 варианта: верный алгоритм (+2), частично верный (+1), типичная ошибка (0) с объяснением'],
      ['scale', 'Шкала результатов и обратная связь', '0–2 «Новичок», 3–4 «Уверенный стажёр», 5–6 «Готов к работе с данными»']] }
};
const GM_EX_META = { subj: 'ict', grade: '8 класс', topic: 'Системы счисления', outcome: 'Обучающийся сможет переводить целые числа между системами счисления и выполнять двоичную арифметику' };
const GM_BLOOM = [['Помнить', 'назвать, перечислить'], ['Понимать', 'объяснить, привести пример'], ['Применять', 'вычислить, перевести, решить'], ['Анализировать', 'сравнить, найти ошибку'], ['Оценивать', 'обосновать выбор'], ['Создавать', 'составить, спроектировать']];
const GM_SKINS = [['classic', 'Классика'], ['space', 'Космос'], ['forest', 'Лес'], ['ocean', 'Океан'], ['candy', 'Карамель']];

/* ---------- Состояние ---------- */
const gmDef = () => ({ kind: 'levels', subj: 'ict', subjOther: '', topic: '', grade: '', outcome: '', title: '', skin: 'classic', design: {}, content: {}, src: {}, note: {} });
let GMS = Object.assign(gmDef(), store.get('eh_game', null) || {});
const gmSave = () => store.set('eh_game', GMS);
const gmSubj = () => GMS.subj === 'other' ? (GMS.subjOther.trim() || 'Предмет') : loc(TAX.disc[GMS.subj]) || '';
const gmK = () => GM_KINDS[GMS.kind] ? GMS.kind : 'levels';
const gmD = () => (GMS.design[gmK()] = GMS.design[gmK()] || {});
const gmC = () => GMS.content[gmK()] || null;
/* Полный объект игры для движка */
function gmGame() {
  const k = gmK(), c = gmC(); if (!c) return null;
  return Object.assign({ v: 1, id: ((GMS.gids = GMS.gids || {})[k] = GMS.gids[k] || 'g' + k.slice(0, 2) + Date.now().toString(36)), kind: k, title: GMS.title.trim() || (GMS.topic.trim() ? GMS.topic.trim() + ': ' + GM_KINDS[k].short.toLowerCase() : GM_KINDS[k].short),
    subject: gmSubj(), topic: GMS.topic.trim(), grade: GMS.grade.trim(), outcome: GMS.outcome.trim(), skin: GMS.skin }, clone(c));
}

/* ---------- Задания: текстовое представление вариантов ---------- */
const gmT = (q, ans, hint, e) => ({ q, opts: [], c: ans, hint: hint || '', e: e || '' });
const gmTc = (q, opts, c, hint, e) => ({ q, opts, c, hint: hint || '', e: e || '' });
const gmOptsText = t => t.opts && t.opts.length > 1 ? t.opts.map((o, i) => (i === +t.c ? '* ' : '') + o).join('\n') : String(t.c == null ? '' : t.c);
function gmParseOpts(t, txt) {
  const L = String(txt).split('\n').map(s => s.trim()).filter(Boolean);
  if (L.length >= 2) { const c = L.findIndex(l => /^\*/.test(l)); t.opts = L.map(l => l.replace(/^\*\s*/, '')); t.c = c < 0 ? 0 : c; }
  else { t.opts = []; t.c = L[0] || ''; }
}

/* ---------- Готовые примеры («Информатика, 8 класс, Системы счисления») ---------- */
const GM_EXAMPLES = {
  levels: () => ({ intro: 'Проходите уровни по порядку: каждый следующий открывается, когда вы набираете нужное число верных ответов.',
    levels: [
      { name: 'Стажёр', desc: 'Базовые переводы между 10-й и 2-й системами', badge: '🥉 Перевод в 2-ую СС', pass: 2, tasks: [
        gmT('Переведите число 13 из десятичной системы в двоичную.', '1101', 'Делите 13 на 2 и записывайте остатки снизу вверх.', '13 = 8 + 4 + 1 = 1101₂'),
        gmT('Переведите число 10110₂ в десятичную систему.', '22', 'Сложите степени двойки там, где стоят единицы: 16, 4, 2.', '10110₂ = 16 + 4 + 2 = 22')] },
      { name: 'Практик', desc: 'Двоичная арифметика', badge: '🥈 Двоичная арифметика', pass: 2, tasks: [
        gmT('Сложите 1011₂ + 110₂. Ответ запишите в двоичной системе.', '10001', 'Складывайте поразрядно справа налево: 1 + 1 = 10₂, единица переносится.', '11 + 6 = 17 = 10001₂'),
        gmTc('Вычислите 1100₂ − 101₂.', ['111₂', '101₂', '1001₂', '11₂'], 0, 'Переведите числа в десятичную: 12 − 5.', '12 − 5 = 7 = 111₂')] },
      { name: 'Мастер', desc: 'Комплексный кейс: найти и исправить ошибку', badge: '🥇 Проверка ошибок', pass: 1, tasks: [
        gmTc('Ученик перевёл 45 в двоичную систему и получил 101011₂. Какой ответ верный?', ['101101₂ — ученик ошибся', '101011₂ — ответ ученика верный', '110101₂ — ученик ошибся', '100111₂ — ученик ошибся'], 0, 'Проверьте: 101011₂ = 32 + 8 + 2 + 1. Совпадает ли с 45?', '45 = 32 + 8 + 4 + 1 = 101101₂, а 101011₂ = 43: ученик записал остатки не в том порядке.')] }],
    reward: { title: 'Шпаргалка-алгоритм перевода', text: '**Из 10-й в 2-ую:** делим число на 2, записываем остатки, читаем их снизу вверх.\n**Из 2-ой в 10-ую:** складываем степени двойки (1, 2, 4, 8, 16, 32…) в разрядах, где стоит 1.\n**Самопроверка:** переведите ответ обратно — должно получиться исходное число.' } }),
  quest: () => ({ hero: 'кадет звездолёта «Байт»', lives: 3,
    intro: 'Звездолёт «Байт» попал в магнитную бурю. Бортовой компьютер повреждён и общается только двоичными кодами. Чтобы восстановить связь с Землёй, расшифруйте три сообщения.',
    chapters: [
      { title: 'Сигнал SOS', story: 'На экране мигает код **1010₂** — номер отсека, где произошла поломка.', task: gmT('Какой это номер отсека в десятичной системе?', '10', 'Разряды справа налево весят 1, 2, 4, 8.', '1010₂ = 8 + 2 = 10') },
      { title: 'Шлюз', story: 'Чтобы пройти в отсек, нужно ввести пароль: число **25** в двоичной системе.', task: gmT('Введите пароль шлюза.', '11001', '25 = 16 + 8 + 1.', '25 = 16 + 8 + 1 = 11001₂') },
      { title: 'Ядро', story: 'В ядре компьютера записано число **1A3**. Чтобы перезагрузить систему, нужно понять, в какой системе счисления оно записано.', task: gmTc('В какой системе счисления может быть записано число 1A3?', ['В шестнадцатеричной', 'В двоичной', 'В восьмеричной', 'В десятичной'], 0, 'Цифра «A» встречается только в системах с основанием больше 10.', 'Цифра A (= 10) есть только в системах с основанием больше 10, например в шестнадцатеричной.') }],
    finale: 'Связь восстановлена! Земля на связи. Вы убедились: компьютер хранит любые данные как последовательности 0 и 1, а человек может их расшифровать, зная правила систем счисления.' }),
  escape: () => ({ timer: 10, intro: 'Вы заперты в лаборатории шифров. Дверь открывается тремя кодовыми замками. Каждый код — ответ на задание по системам счисления. У вас 10 минут!',
    locks: [
      { title: 'Замок на шкафу', clue: 'На дверце надпись: «Код — число 7 в двоичной системе».', task: gmT('Введите код (3 цифры).', '111', '7 = 4 + 2 + 1.', '7 = 111₂'), hint: 'Двоичные разряды: 4, 2, 1.' },
      { title: 'Сейф', clue: 'На сейфе выгравировано **1001₂**. Код сейфа — это число в десятичной системе.', task: gmT('Введите код сейфа.', '9', '8 + 1.', '1001₂ = 8 + 1 = 9'), hint: 'Сложите веса разрядов с единицами.' },
      { title: 'Дверь лаборатории', clue: 'Последняя подсказка: «Сложи 11₂ и 11₂, а ответ введи в десятичной системе».', task: gmT('Введите код двери.', '6', '11₂ = 3.', '11₂ + 11₂ = 3 + 3 = 6'), hint: '11₂ — это 3.' }],
    finale: 'Дверь открыта! Вы применили перевод чисел и двоичное сложение — те же операции компьютер выполняет миллиарды раз в секунду.' }),
  battle: () => ({ teams: ['Команда «Бит»', 'Команда «Байт»'], intro: '',
    categories: [
      { name: 'Перевод в 2-ую', qs: [{ pts: 100, q: 'Переведите 3 в двоичную систему', a: '11₂' }, { pts: 200, q: 'Переведите 9 в двоичную систему', a: '1001₂' }, { pts: 300, q: 'Переведите 18 в двоичную систему', a: '10010₂' }] },
      { name: 'Из 2-ой в 10-ую', qs: [{ pts: 100, q: 'Сколько это: 11₂?', a: '3' }, { pts: 200, q: 'Сколько это: 111₂?', a: '7' }, { pts: 300, q: 'Сколько это: 10000₂?', a: '16' }] },
      { name: 'Факты', qs: [{ pts: 100, q: 'Какое основание у двоичной системы счисления?', a: '2' }, { pts: 200, q: 'Сколько цифр используется в шестнадцатеричной системе?', a: '16 (0–9 и A–F)' }, { pts: 300, q: 'Как называется минимальная единица информации, принимающая значение 0 или 1?', a: 'Бит' }] }],
    finale: 'Рефлексия: каждая команда называет самый трудный вопрос игры и объясняет его решение у доски.' }),
  dilemma: () => ({ intro: 'Ты — стажёр IT-отдела. Коллеги просят помочь с двоичными данными. Выбирай решения — и смотри, к чему они приведут.',
    situations: [
      { text: 'Коллега просит быстро перевести число 37 в двоичную систему для настройки оборудования. Как поступишь?', options: [
        { t: 'Делю 37 на 2, записываю остатки и читаю их снизу вверх', pts: 2, fb: 'Верный алгоритм: 37 = 100101₂.' },
        { t: 'Записываю остатки сверху вниз — так быстрее', pts: 0, fb: 'Порядок перепутан: получится 101001₂ = 41, и оборудование настроится неверно.' },
        { t: 'Беру ответ из интернета, не проверяя', pts: 1, fb: 'Можно, но без проверки легко ошибиться. Переведите ответ обратно в десятичную.' }] },
      { text: 'В отчёте записано число 1012₂. Что сделаешь?', options: [
        { t: 'Сообщу об ошибке: в двоичной записи нет цифры 2', pts: 2, fb: 'Верно: в двоичной системе только цифры 0 и 1.' },
        { t: 'Переведу как есть: 1·8 + 0·4 + 1·2 + 2 = 12', pts: 0, fb: 'Так нельзя: цифры 2 в двоичной системе не существует, число записано с ошибкой.' },
        { t: 'Промолчу — это не моя задача', pts: 0, fb: 'Ошибка в данных пойдёт дальше и приведёт к сбою.' }] },
      { text: 'Нужно сложить 111₂ и 1₂. Какой результат запишешь?', options: [
        { t: '1000₂ — единица переносится в старшие разряды', pts: 2, fb: 'Верно: 7 + 1 = 8 = 1000₂.' },
        { t: '112₂', pts: 0, fb: 'Цифры 2 в двоичной системе нет: 1 + 1 = 10₂ с переносом.' },
        { t: '1110₂', pts: 1, fb: 'Это 14 — к числу просто приписали ноль. Сложите поразрядно с переносом.' }] }],
    results: [{ min: 0, title: 'Новичок', text: 'Повторите алгоритмы перевода и сложения — и попробуйте снова.' }, { min: 3, title: 'Уверенный стажёр', text: 'Основы понятны, осталось научиться проверять себя.' }, { min: 5, title: 'Готов к работе с данными', text: 'Вы уверенно применяете двоичную систему в рабочих ситуациях!' }] })
};
/* Каркас без ИИ: структура вида с местами «…» для своего содержания */
function gmSkeleton(k, T) {
  T = T || 'тема';
  const tq = n => gmT(`Задание ${n} по теме «${T}» (…)`, '…', 'Подсказка (…)', 'Пояснение к ответу (…)');
  if (k === 'levels') return { intro: 'Проходите уровни по порядку.', levels: [['Стажёр', 'Базовые действия', '🥉 Базовый навык', 2], ['Практик', 'Типовые задачи', '🥈 Практика', 2], ['Мастер', 'Комплексный кейс', '🥇 Мастерство', 1]]
    .map(([name, desc, badge, n], i) => ({ name, desc, badge, pass: n, tasks: Array.from({ length: n }, (_, j) => tq(i * 2 + j + 1)) })), reward: { title: 'Шпаргалка по теме', text: 'Краткий алгоритм / правило по теме «' + T + '» (…)' } };
  if (k === 'quest') return { hero: 'исследователь (…)', lives: 3, intro: `Легенда: почему без темы «${T}» не обойтись (…)`, chapters: [1, 2, 3].map(i => ({ title: 'Глава ' + i, story: 'Сюжет главы (…)', task: tq(i) })), finale: 'Финал: что изменилось благодаря знаниям (…)' };
  if (k === 'escape') return { timer: 10, intro: `Вы заперты в комнате. Откройте замки, решив задания по теме «${T}» (…)`, locks: [1, 2, 3].map(i => ({ title: 'Замок ' + i, clue: 'Подсказка-история к замку (…)', task: tq(i), hint: 'Подсказка (…)' })), finale: 'Дверь открыта! (…)' };
  if (k === 'battle') return { teams: ['Команда 1', 'Команда 2'], intro: '', categories: ['Категория 1', 'Категория 2', 'Категория 3'].map(name => ({ name, qs: [100, 200, 300].map(pts => ({ pts, q: 'Вопрос (…)', a: 'Ответ (…)' })) })), finale: 'Рефлексия (…)' };
  return { intro: `Контекст: роль обучающегося и ситуация, связанная с темой «${T}» (…)`, situations: [1, 2, 3].map(i => ({ text: 'Ситуация ' + i + ' (…)', options: [{ t: 'Верное решение (…)', pts: 2, fb: 'Почему это сильное решение (…)' }, { t: 'Частично верное (…)', pts: 1, fb: 'Что можно улучшить (…)' }, { t: 'Типичная ошибка (…)', pts: 0, fb: 'Последствия ошибки (…)' }] })),
    results: [{ min: 0, title: 'Начальный уровень', text: '(…)' }, { min: 3, title: 'Средний уровень', text: '(…)' }, { min: 5, title: 'Высокий уровень', text: '(…)' }] };
}

/* ---------- Gemini: сборка содержания по методической карте ---------- */
const GM_SHAPE = {
  levels: '{"intro":"вводный текст 1–2 предложения","levels":[{"name":"название уровня","desc":"что отрабатывается","badge":"эмодзи + название значка-микронавыка","pass":число верных для перехода,"tasks":[ЗАДАНИЕ]}],"reward":{"title":"название награды","text":"содержание награды: алгоритм, правило или разбор (можно **жирный**)"}}',
  quest: '{"hero":"роль обучающегося","lives":3,"intro":"легенда 2–4 предложения","chapters":[{"title":"название главы","story":"сюжет главы 1–3 предложения","task":ЗАДАНИЕ}],"finale":"финал и учебный вывод"}',
  escape: '{"timer":минуты,"intro":"сценарий комнаты","locks":[{"title":"название замка","clue":"история-подсказка к замку","task":ЗАДАНИЕ с ответом-кодом (ввод),"hint":"подсказка"}],"finale":"финал"}',
  battle: '{"teams":["название команды","название команды"],"categories":[{"name":"категория","qs":[{"pts":100,"q":"вопрос","a":"ответ"}]}],"finale":"рефлексия"}',
  dilemma: '{"intro":"контекст и роль","situations":[{"text":"ситуация","options":[{"t":"вариант решения","pts":баллы 0–2,"fb":"последствия и объяснение"}]}],"results":[{"min":минимум баллов,"title":"название результата","text":"обратная связь"}]}'
};
const GM_TASK = 'ЗАДАНИЕ = {"q":"формулировка","opts":["вариант","вариант","вариант"],"c":индекс верного варианта с нуля,"hint":"подсказка","e":"пояснение к ответу"} — для вопроса с выбором; или {"q":"…","opts":[],"c":"точный ответ (варианты через ;)","hint":"…","e":"…"} — для ответа вводом (короткое число или слово)';
function gmPrompt(forHtml) {
  const k = gmK(), K = GM_KINDS[k], d = gmD();
  const card = `Вид геймификации: ${K.name}.
Предмет: ${gmSubj()}. Тема: «${GMS.topic.trim() || '…'}». Класс/курс: ${GMS.grade.trim() || '…'}.
Учебный результат: ${GMS.outcome.trim() || '…'}.
${K.blocks.map(([key, l], i) => `${i + 3}. ${l}: ${(d[key] || '').trim() || '(на усмотрение — по образцу: ' + K.blocks[i][2] + ')'}`).join('\n')}`;
  if (forHtml) return `Ты — методист и веб-разработчик. Создай интерактивный геймифицированный учебный модуль одним HTML-файлом (HTML + CSS + JavaScript, без внешних библиотек и без интернета), который учитель откроет в браузере.

МЕТОДИЧЕСКАЯ КАРТА
${card}

ТРЕБОВАНИЯ
- Содержание заданий — научно корректное, по теме и уровню класса; у каждого задания: подсказка и пояснение после ответа.
- Механика строго по карте: ${GM_MECH[k]}.
- Интерфейс на русском, крупный шрифт, работает на телефоне и проекторе, доступен с клавиатуры.
- Прогресс сохраняется в localStorage; есть кнопка «Начать заново».
Выведи только код файла.`;
  return `${card}

Подготовь содержание игры строго по методической карте. Задания — на понимание и применение, научно корректные, по уровню класса; дистракторы — из типичных ошибок; у каждого задания — подсказка и пояснение.
${k === 'battle' || k === 'dilemma' ? '' : GM_TASK + '\n'}Структура JSON: ${GM_SHAPE[k]}`;
}
const GM_MECH = { levels: 'уровни открываются по условию перехода, значки за уровни, шкала прогресса, награда после всех уровней', quest: 'сюжет по главам, жизни, подсказка после ошибки, финал', escape: 'кодовые замки по очереди, таймер, подсказки со штрафом времени', battle: 'табло категорий и стоимости для проектора, счёт команд, показ ответа ведущим', dilemma: 'ситуации с вариантами решений, баллы и обратная связь за каждый выбор, итоговый профиль' };
/* Промпт содержания игры для «Пакета по теме» (контекст темы добавляет пакет) */
function gmTaskPrompt(k) {
  const K = GM_KINDS[k], sh = String(GM_SHAPE[k]).trim();
  return `Подготовь содержание учебной игры вида «${K.name}» (механика: ${GM_MECH[k]}). Задания — на понимание и применение, научно корректные, по уровню класса; дистракторы — из типичных ошибок; у каждого задания — подсказка и пояснение. Добавь короткое игровое название "title".
${k === 'battle' || k === 'dilemma' ? '' : GM_TASK + '\n'}Структура JSON: ${sh.charAt(0) === '{' ? '{"title":"…",' + sh.slice(1) : sh}`;
}
function gmBuild(k, content, meta) { return Object.assign({ v: 1, kind: k, skin: 'classic' }, meta || {}, clone(content), { kind: k }); }
function gmValidT(t) {
  if (!t || !gStr(t.q)) return null;
  const opts = gArr(t.opts).map(o => gStr(o, 200)).filter(Boolean).slice(0, 6);
  if (opts.length >= 2) { const c = parseInt(t.c, 10); return c >= 0 && c < opts.length ? { q: gStr(t.q, 600), opts, c, hint: gStr(t.hint, 300), e: gStr(t.e, 500) } : null; }
  const a = gStr(t.c, 120); return a ? { q: gStr(t.q, 600), opts: [], c: a, hint: gStr(t.hint, 300), e: gStr(t.e, 500) } : null;
}
const GM_VALID = {
  levels: o => { const L = gArr(o.levels).map(l => l && { name: gStr(l.name, 60), desc: gStr(l.desc, 200), badge: gStr(l.badge, 60), tasks: gArr(l.tasks).map(gmValidT).filter(Boolean).slice(0, 8), pass: parseInt(l.pass, 10) || 0 })
      .filter(l => l && l.name && l.tasks.length).slice(0, 6).map(l => Object.assign(l, { pass: Math.max(1, Math.min(l.tasks.length, l.pass || l.tasks.length)) }));
    return L.length >= 2 ? { intro: gStr(o.intro, 400), levels: L, reward: { title: gStr(o.reward && o.reward.title, 80) || 'Награда', text: gStr(o.reward && o.reward.text, 1500) } } : null; },
  quest: o => { const C = gArr(o.chapters).map(c => c && { title: gStr(c.title, 80), story: gStr(c.story, 800), task: gmValidT(c.task) }).filter(c => c && c.title && c.task).slice(0, 8);
    return C.length >= 2 ? { hero: gStr(o.hero, 120), lives: Math.max(1, Math.min(5, parseInt(o.lives, 10) || 3)), intro: gStr(o.intro, 1000), chapters: C, finale: gStr(o.finale, 800) } : null; },
  escape: o => { const K = gArr(o.locks).map(c => c && { title: gStr(c.title, 80), clue: gStr(c.clue, 600), task: gmValidT(c.task), hint: gStr(c.hint, 300) }).filter(c => c && c.title && c.task).slice(0, 8);
    return K.length >= 2 ? { timer: Math.max(0, Math.min(60, parseInt(o.timer, 10) || 10)), intro: gStr(o.intro, 1000), locks: K, finale: gStr(o.finale, 800) } : null; },
  battle: o => { const C = gArr(o.categories).map(c => c && { name: gStr(c.name, 40), qs: gArr(c.qs).map(q => q && { pts: parseInt(q.pts, 10) || 100, q: gStr(q.q, 400), a: gStr(q.a, 200) }).filter(q => q && q.q && q.a).slice(0, 6) }).filter(c => c && c.name && c.qs.length).slice(0, 6);
    return C.length >= 2 ? { teams: gArr(o.teams).map(t => gStr(t, 40)).filter(Boolean).slice(0, 6), intro: '', categories: C, finale: gStr(o.finale, 600) } : null; },
  dilemma: o => { const S = gArr(o.situations).map(s => s && { text: gStr(s.text, 800), options: gArr(s.options).map(x => x && { t: gStr(x.t, 300), pts: Math.max(0, Math.min(5, parseInt(x.pts, 10) || 0)), fb: gStr(x.fb, 500) }).filter(x => x && x.t).slice(0, 5) }).filter(s => s && s.text && s.options.length >= 2).slice(0, 10);
    const R = gArr(o.results).map(r => r && { min: parseInt(r.min, 10) || 0, title: gStr(r.title, 80), text: gStr(r.text, 500) }).filter(r => r && r.title);
    return S.length >= 2 ? { intro: gStr(o.intro, 1000), situations: S, results: R.length ? R : gmSkeleton('dilemma').results } : null; }
};
async function gmGenerate(btn) {
  const k = gmK();
  if (!GMS.topic.trim()) { toast('Укажите тему'); return $('gc-topic') && $('gc-topic').focus(); }
  const r = await gemJSON(gmPrompt(false), GM_VALID[k], () => gmSkeleton(k, GMS.topic.trim()));
  GMS.content[k] = r.data; GMS.src[k] = r.source; GMS.note[k] = r.source === 'ai' ? '' : r.note; gmSave(); gmRender(true);
  toast(r.source === 'ai' ? '✨ Игра собрана Gemini — проверьте задания и ответы' : '📐 Собран каркас по шаблону — заполните места «…»');
}

/* ---------- Методическая карта (документ для педагога) ---------- */
function gmAnswer(t) { return t.opts && t.opts.length > 1 ? t.opts[t.c] : String(t.c); }
function gmCardMd() {
  const k = gmK(), K = GM_KINDS[k], d = gmD(), c = gmC(), cell = s => String(s || '—').replace(/\|/g, '/').replace(/\n/g, ' ');
  let md = `# ${K.name}\n\n**Когда применять:** ${K.when}\n\n| Блок проектирования | Рабочее поле педагога |\n|---|---|\n` +
    `| 1. Предмет, тема и класс/курс | ${cell([gmSubj(), GMS.grade, GMS.topic && '«' + GMS.topic + '»'].filter(Boolean).join(', '))} |\n| 2. Учебный результат (по Блуму) | ${cell(GMS.outcome)} |\n` +
    K.blocks.map(([key, l], i) => `| ${i + 3}. ${l} | ${cell(d[key])} |`).join('\n') + '\n';
  return c ? md + '\n## Содержание игры и ключи ответов\n\n' + gmContentMd(k, c) : md;
}
function gmContentMd(k, c) {
  let md = '';
  const T = (t, n) => `${n}. ${t.q}${t.opts && t.opts.length > 1 ? '\n' + t.opts.map((o, i) => `   ${'абвгде'[i]}) ${o}`).join('\n') : ''}\n   **Ответ:** ${gmAnswer(t)}${t.e ? ' — ' + t.e : ''}`;
  if (k === 'levels') md += c.levels.map((l, i) => `### Уровень ${i + 1} «${l.name}» — ${l.badge} (переход: ${l.pass} из ${l.tasks.length})\n\n${l.tasks.map((t, j) => T(t, j + 1)).join('\n')}\n`).join('\n') + `\n### Награда: ${c.reward.title}\n\n${c.reward.text}\n`;
  if (k === 'quest') md += `**Роль:** ${c.hero}. **Жизни:** ${c.lives}\n\n${c.intro}\n\n` + c.chapters.map((h, i) => `### Глава ${i + 1}. ${h.title}\n\n${h.story}\n\n${T(h.task, 1)}\n`).join('\n') + `\n**Финал:** ${c.finale}\n`;
  if (k === 'escape') md += `**Таймер:** ${c.timer} мин\n\n${c.intro}\n\n` + c.locks.map((h, i) => `### Замок ${i + 1}. ${h.title}\n\n${h.clue}\n\n${T(h.task, 1)}\n   Подсказка: ${h.hint || '—'}\n`).join('\n') + `\n**Финал:** ${c.finale}\n`;
  if (k === 'battle') md += `**Команды:** ${c.teams.join(', ')}\n\n` + c.categories.map(h => `### ${h.name}\n\n${h.qs.map(q => `- **${q.pts}** — ${q.q} → **${q.a}**`).join('\n')}\n`).join('\n') + `\n**Итоги:** ${c.finale}\n`;
  if (k === 'dilemma') md += `${c.intro}\n\n` + c.situations.map((s, i) => `### Ситуация ${i + 1}\n\n${s.text}\n\n${s.options.map(o => `- ${o.t} → **+${o.pts}**: ${o.fb}`).join('\n')}\n`).join('\n') + `\n### Шкала результатов\n\n${c.results.map(r => `- от ${r.min}: **${r.title}** — ${r.text}`).join('\n')}\n`;
  return md;
}

/* ---------- Интерфейс ---------- */
const gcTA = (path, val, rows, ph, lbl) => `<textarea data-gp="${path}" rows="${rows || 2}" ${ph ? `placeholder="${esc(ph)}"` : ''} aria-label="${esc(lbl || ph || path)}">${esc(val == null ? '' : val)}</textarea>`;
const gcIn = (path, val, ph, lbl, extra) => `<input data-gp="${path}" value="${esc(val == null ? '' : val)}" ${ph ? `placeholder="${esc(ph)}"` : ''} aria-label="${esc(lbl || ph || path)}" ${extra || ''}>`;
const gcDel = (path, what) => `<button class="btn sm bad" data-gdel="${path}" title="Удалить ${what}" aria-label="Удалить ${what}">✕</button>`;
function gcTask(path, t, n) {
  return `<div class="gc-task"><div class="row tight" style="align-items:center;flex-wrap:nowrap"><b class="gc-n">${n}</b>${gcIn(path + '.q', t.q, 'Формулировка задания', 'Задание ' + n, 'style="flex:1"')}${gcDel(path, 'задание ' + n)}</div>
    <label class="f" style="margin-top:6px">Ответ <span class="muted" style="font-weight:400">· одна строка — ответ вводом (варианты через «;»); несколько строк — выбор, верный отметьте «*»</span>
    <textarea data-gt="${path}" rows="${Math.max(1, (t.opts || []).length || 1)}">${esc(gmOptsText(t))}</textarea></label>
    <div class="row tight">${gcIn(path + '.hint', t.hint, '💡 Подсказка', 'Подсказка к заданию ' + n, 'style="flex:1 1 220px"')}${gcIn(path + '.e', t.e, 'Пояснение после ответа', 'Пояснение к заданию ' + n, 'style="flex:1 1 220px"')}</div></div>`;
}
const gcPipe = (path, arr, keys, ph, lbl) => `<label class="f">${lbl} <span class="muted" style="font-weight:400">· ${esc(ph)}</span><textarea data-gpipe="${path}" data-keys="${keys.join(',')}" rows="${Math.max(2, arr.length + 1)}">${esc(arr.map(o => keys.map(k2 => o[k2] == null ? '' : o[k2]).join(' | ')).join('\n'))}</textarea></label>`;
function gcContentHTML() {
  const k = gmK(), c = gmC(); if (!c) return '';
  let h = '';
  if (k === 'levels') h = `<div class="field"><label class="f">Вступление</label>${gcTA('intro', c.intro, 2, '', 'Вступление')}</div>` + c.levels.map((l, i) => `<section class="gc-blk"><header class="row tight" style="align-items:center"><b class="gc-lvn">${i + 1}</b>
      ${gcIn(`levels.${i}.name`, l.name, 'Название уровня', 'Название уровня ' + (i + 1), 'style="flex:1 1 160px"')}${gcIn(`levels.${i}.badge`, l.badge, 'Значок', 'Значок уровня ' + (i + 1), 'style="flex:1 1 160px"')}
      <label class="gc-pass">переход: ${gcIn(`levels.${i}.pass`, l.pass, '', 'Верных для перехода', 'type="number" min="1" max="' + l.tasks.length + '" style="width:64px"')} из ${l.tasks.length}</label>${gcDel('levels.' + i, 'уровень ' + (i + 1))}</header>
      ${gcIn(`levels.${i}.desc`, l.desc, 'Что отрабатывается на уровне', 'Описание уровня ' + (i + 1))}
      ${l.tasks.map((t, j) => gcTask(`levels.${i}.tasks.${j}`, t, j + 1)).join('')}<button class="btn sm" data-gadd="levels.${i}.tasks">＋ Задание</button></section>`).join('') +
    `<button class="btn sm" data-gadd="levels">＋ Уровень</button><section class="gc-blk"><div class="field"><label class="f">🎁 Награда за все уровни</label>${gcIn('reward.title', c.reward.title, 'Название награды', 'Название награды')}</div>${gcTA('reward.text', c.reward.text, 4, 'Содержание: алгоритм, правило, бонусный разбор', 'Содержание награды')}</section>`;
  if (k === 'quest') h = `<div class="row"><div class="field"><label class="f">Роль обучающегося</label>${gcIn('hero', c.hero, '', 'Роль')}</div><div class="field" style="flex:0 0 120px"><label class="f">Жизни</label>${gcIn('lives', c.lives, '', 'Жизни', 'type="number" min="1" max="5"')}</div></div>
    <div class="field"><label class="f">Легенда</label>${gcTA('intro', c.intro, 3, '', 'Легенда')}</div>` + c.chapters.map((h2, i) => `<section class="gc-blk"><header class="row tight" style="align-items:center"><b class="gc-lvn">${i + 1}</b>${gcIn(`chapters.${i}.title`, h2.title, 'Название главы', 'Глава ' + (i + 1), 'style="flex:1"')}${gcDel('chapters.' + i, 'главу ' + (i + 1))}</header>
      ${gcTA(`chapters.${i}.story`, h2.story, 2, 'Сюжет главы', 'Сюжет главы ' + (i + 1))}${gcTask(`chapters.${i}.task`, h2.task, '?')}</section>`).join('') +
    `<button class="btn sm" data-gadd="chapters">＋ Глава</button><div class="field" style="margin-top:10px"><label class="f">Финал</label>${gcTA('finale', c.finale, 2, '', 'Финал')}</div>`;
  if (k === 'escape') h = `<div class="row"><div class="field"><label class="f">Сценарий комнаты</label>${gcTA('intro', c.intro, 3, '', 'Сценарий')}</div><div class="field" style="flex:0 0 150px"><label class="f">Таймер, мин (0 — без)</label>${gcIn('timer', c.timer, '', 'Таймер', 'type="number" min="0" max="60"')}</div></div>` +
    c.locks.map((h2, i) => `<section class="gc-blk"><header class="row tight" style="align-items:center"><b class="gc-lvn">🔒${i + 1}</b>${gcIn(`locks.${i}.title`, h2.title, 'Название замка', 'Замок ' + (i + 1), 'style="flex:1"')}${gcDel('locks.' + i, 'замок ' + (i + 1))}</header>
      ${gcTA(`locks.${i}.clue`, h2.clue, 2, 'История-подсказка к замку', 'История замка ' + (i + 1))}${gcTask(`locks.${i}.task`, h2.task, '?')}${gcIn(`locks.${i}.hint`, h2.hint, '💡 Подсказка за 1 минуту', 'Подсказка замка ' + (i + 1))}</section>`).join('') +
    `<button class="btn sm" data-gadd="locks">＋ Замок</button><div class="field" style="margin-top:10px"><label class="f">Финал</label>${gcTA('finale', c.finale, 2, '', 'Финал')}</div>`;
  if (k === 'battle') h = `<div class="field"><label class="f">Команды <span class="muted" style="font-weight:400">· по строке</span></label><textarea data-glines="teams" rows="${Math.max(2, c.teams.length)}">${esc(c.teams.join('\n'))}</textarea></div>` +
    c.categories.map((h2, i) => `<section class="gc-blk"><header class="row tight" style="align-items:center">${gcIn(`categories.${i}.name`, h2.name, 'Категория', 'Категория ' + (i + 1), 'style="flex:1"')}${gcDel('categories.' + i, 'категорию')}</header>
      ${gcPipe(`categories.${i}.qs`, h2.qs, ['pts', 'q', 'a'], 'баллы | вопрос | ответ', 'Вопросы')}</section>`).join('') +
    `<button class="btn sm" data-gadd="categories">＋ Категория</button><div class="field" style="margin-top:10px"><label class="f">Итоги и рефлексия</label>${gcTA('finale', c.finale, 2, '', 'Итоги')}</div>`;
  if (k === 'dilemma') h = `<div class="field"><label class="f">Контекст и роль</label>${gcTA('intro', c.intro, 3, '', 'Контекст')}</div>` +
    c.situations.map((s, i) => `<section class="gc-blk"><header class="row tight" style="align-items:center"><b class="gc-lvn">${i + 1}</b><span style="flex:1"></span>${gcDel('situations.' + i, 'ситуацию ' + (i + 1))}</header>
      ${gcTA(`situations.${i}.text`, s.text, 2, 'Описание ситуации', 'Ситуация ' + (i + 1))}${gcPipe(`situations.${i}.options`, s.options, ['t', 'pts', 'fb'], 'вариант | баллы | последствия и объяснение', 'Варианты решений')}</section>`).join('') +
    `<button class="btn sm" data-gadd="situations">＋ Ситуация</button><section class="gc-blk">${gcPipe('results', c.results, ['min', 'title', 'text'], 'от баллов | название | обратная связь', 'Шкала результатов')}</section>`;
  return h;
}
const GM_NEW = {
  levels: () => ({ name: 'Новый уровень', desc: '', badge: '🏅 Новый значок', pass: 1, tasks: [gmT('Новое задание', '…')] }),
  'levels.*.tasks': () => gmT('Новое задание', '…'),
  chapters: () => ({ title: 'Новая глава', story: '', task: gmT('Задание', '…') }),
  locks: () => ({ title: 'Новый замок', clue: '', task: gmT('Задание', '…'), hint: '' }),
  categories: () => ({ name: 'Категория', qs: [100, 200, 300].map(pts => ({ pts, q: 'Вопрос', a: 'Ответ' })) }),
  situations: () => ({ text: 'Новая ситуация', options: [{ t: 'Вариант 1', pts: 2, fb: '' }, { t: 'Вариант 2', pts: 0, fb: '' }] })
};
function gmRender(keepScroll) {
  const v = $('s-game'); if (!v) return; const y = window.scrollY, k = gmK(), K = GM_KINDS[k], d = gmD(), c = gmC();
  const subjOpt = Object.entries(TAX.disc).map(([key, l]) => `<option value="${key}" ${GMS.subj === key ? 'selected' : ''}>${esc(loc(l))}</option>`).join('');
  const row = (n, label, ex, input) => `<tr><th scope="row">${n}. ${label}</th><td><p class="gc-ex">Пример: ${esc(ex)}</p>${input}</td></tr>`;
  v.innerHTML = `<div class="page-head"><div><div class="eyebrow">Конструктор · шаблоны геймификации</div><h1>🎮 Геймификация урока</h1>
      <p>Выберите вид геймификации, заполните методическую карту по своей теме — и получите готовую интерактивную игру, HTML-модуль для учеников и промпт для ИИ. Программировать не нужно.</p></div></div>
    <div class="gc-kinds" role="radiogroup" aria-label="Вид геймификации">${Object.entries(GM_KINDS).map(([key, x]) => `<button class="gc-kind ${key === k ? 'on' : ''}" role="radio" aria-checked="${key === k}" data-gkind="${key}"><span class="gc-ic">${x.ic}</span><b>${esc(x.short)}</b><small>${esc(x.when)}</small></button>`).join('')}</div>
    <article class="card gc-sheet"><h2>Шаблон: ${esc(K.name)}</h2><p class="gc-when"><b>Когда применять:</b> ${esc(K.when)}</p>
      <div class="tbl-wrap"><table class="gc-tbl"><thead><tr><th style="width:32%">Блок проектирования</th><th>Рабочее поле педагога (пример заполнения и место для ввода)</th></tr></thead><tbody>
      ${row(1, 'Предмет, тема и класс/курс', 'Информатика, 8 класс, «Системы счисления»', `<div class="row tight"><select id="gc-subj" aria-label="Предмет">${subjOpt}<option value="other" ${GMS.subj === 'other' ? 'selected' : ''}>Другой…</option></select>
        ${GMS.subj === 'other' ? `<input id="gc-subjO" value="${esc(GMS.subjOther)}" placeholder="Предмет" aria-label="Свой предмет">` : ''}<input id="gc-grade" value="${esc(GMS.grade)}" placeholder="Класс / курс" aria-label="Класс или курс" style="max-width:150px"></div>
        <input id="gc-topic" value="${esc(GMS.topic)}" placeholder="Ваш вариант: тема" aria-label="Тема" style="margin-top:6px">`)}
      ${row(2, 'Учебный результат (по Блуму)', GM_EX_META.outcome, `<textarea id="gc-out" rows="2" placeholder="Ваш вариант: Обучающийся сможет …" aria-label="Учебный результат">${esc(GMS.outcome)}</textarea>
        <div class="gc-bloom" aria-label="Уровни Блума">${GM_BLOOM.map(([lv, verbs]) => `<button class="chip" data-bloom="${esc(verbs.split(',')[0])}" title="${esc(lv)}: ${esc(verbs)}">${esc(lv)}</button>`).join('')}</div>`)}
      ${K.blocks.map(([key, label, ex], i) => row(i + 3, label, ex, `<textarea data-gd="${key}" rows="2" placeholder="Ваш вариант" aria-label="${esc(label)}">${esc(d[key] || '')}</textarea>`)).join('')}
      </tbody></table></div>
      <div class="row tight" style="align-items:center;margin-top:12px"><button class="btn p lg" id="gc-gen">✨ Собрать игру по карте</button><button class="btn" id="gc-tpl">📐 Каркас по шаблону</button><button class="btn" id="gc-ex">📖 Загрузить пример</button>
        <span class="muted">${gemModeLabel()}${gemReady() ? '' : ' — <button class="linkbtn" id="gc-key">подключить Gemini</button>'}</span></div></article>
    ${c ? `<article class="card gc-content"><header class="gc-ch"><h2>Содержание игры</h2><button class="btn sm" id="gc-goprev">▶ К предпросмотру</button>${gemBadge(GMS.src[k] === 'example' ? 'template' : GMS.src[k])}${GMS.src[k] === 'example' ? '<span class="tag">пример</span>' : ''}</header>
      ${GMS.note[k] ? `<p class="hint">${esc(GMS.note[k])}</p>` : ''}
      <div class="row"><div class="field" style="flex:2 1 260px"><label class="f" for="gc-title">Название игры</label><input id="gc-title" value="${esc(GMS.title)}" placeholder="${esc(gmGame().title)}"></div>
        <div class="field"><label class="f" for="gc-skin">Оформление</label><select id="gc-skin">${GM_SKINS.map(([s, n]) => `<option value="${s}" ${GMS.skin === s ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
      <div id="gc-fields">${gcContentHTML()}</div></article>
    <article class="card gc-out"><header class="gc-ch"><h2>Готовый результат</h2></header>
      <div class="row tight"><button class="btn p" id="gc-play">▶ Обновить предпросмотр</button><button class="btn" id="gc-full">⛶ Во весь экран</button><button class="btn ok" id="gc-html">⬇ HTML-модуль</button>
        <button class="btn" id="gc-prompt">📋 Промпт для ИИ</button><button class="btn" id="gc-card">🖨 Методическая карта</button><button class="btn p" id="gc-cat">📚 В каталог</button></div>
      <p class="hint" style="margin:8px 0 0">HTML-модуль — один файл: откройте в браузере, отправьте ученикам или загрузите в LMS. Работает без интернета.</p>
      <div class="gc-frame-wrap"><iframe id="gc-frame" class="gc-frame" title="Предпросмотр игры" sandbox="allow-scripts" allow="fullscreen"></iframe></div></article>` : `<div class="empty"><div style="font-size:2.2rem">${K.ic}</div><p><b>Карта заполнена? Соберите игру.</b><br>«✨ Собрать игру по карте» — содержание подготовит Gemini; «📐 Каркас по шаблону» — структура с местами для ваших заданий; «📖 Загрузить пример» — готовая игра «Системы счисления», чтобы посмотреть, как всё работает.</p></div>`}`;
  if (keepScroll) window.scrollTo(0, y);
  if (c) gmPreview();
}
function gmPreview() { const f = $('gc-frame'), G2 = gmGame(); if (f && G2) f.srcdoc = gmHTML(G2); }
function gmShow() { gmRender(); }
const gmFile = () => (gmGame().title || 'igra').replace(/[<>:"/\\|?*]/g, ' ').replace(/\s+/g, ' ').slice(0, 60).trim();
function gmToCatalog() {
  if (!ME) return authOpen('login', tr('a_need_cat'));
  const G2 = gmGame(), K = GM_KINDS[G2.kind];
  const rec = { fmt: 'game', disc: TAX.disc[GMS.subj] ? GMS.subj : 'dped', lvl: /курс|студ|бакалав/i.test(GMS.grade) ? 'bach' : 'school',
    t: { ru: G2.title }, d: { ru: `${K.ic} ${K.short}${G2.topic ? ' по теме «' + G2.topic + '»' : ''}${G2.grade ? ', ' + G2.grade : ''}.` }, g: { ru: G2.outcome || '' },
    i: { ru: 'Играйте прямо здесь или скачайте HTML-модуль (⬇) и отправьте ученикам — он работает в любом браузере без интернета.' },
    tags: ['геймификация', K.short.toLowerCase(), (G2.topic || '').toLowerCase().slice(0, 40)].filter(Boolean).concat(GMS.src[G2.kind] === 'ai' ? ['gemini'] : []),
    game: G2, body: gmCardMd() };
  const old = S.res.find(r => r.game && r.game.id === G2.id && r.author === UID);
  if (old) { Object.keys(old).forEach(key => { if (!['id', 'author', 'status'].includes(key)) delete old[key]; }); Object.assign(old, rec, { updated: today() }); saveRes(); toast('Игра в каталоге обновлена'); }
  else { addResource(rec); toast('🎮 Игра сохранена в каталог ЦОР'); }
}
function gmFullscreen() { const f = $('gc-frame'); if (f && f.requestFullscreen) f.requestFullscreen().catch(() => toast('Браузер не разрешил полноэкранный режим')); }
function gmPrint(md) {
  const w = window.open('', '_blank'); if (!w) return toast('Разрешите всплывающие окна для печати');
  w.document.write(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Методическая карта</title><style>body{font:15px/1.5 Georgia,serif;max-width:820px;margin:24px auto;padding:0 16px;color:#111}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:8px;vertical-align:top;text-align:left}th{background:#f3f3f3}h1{font-size:1.3rem}h2{font-size:1.15rem}h3{font-size:1rem}</style></head><body>${md(gmCardMd())}<script>setTimeout(function(){print()},300)<\/script></body></html>`);
  w.document.close();
}

/* ---------- События ---------- */
(function gmBind() {
  const root = $('s-game'); if (!root) return;
  let pvT = null; const later = () => { clearTimeout(pvT); pvT = setTimeout(gmPreview, 900); };
  root.addEventListener('click', e => {
    const q = s => e.target.closest(s); let b;
    if ((b = q('[data-gkind]'))) { GMS.kind = b.dataset.gkind; gmSave(); return gmRender(true); }
    if ((b = q('[data-bloom]'))) { const t = $('gc-out'); if (!t.value.trim()) t.value = 'Обучающийся сможет ' + b.dataset.bloom + ' '; else t.value += (/\s$/.test(t.value) ? '' : ' ') + b.dataset.bloom + ' '; GMS.outcome = t.value; gmSave(); t.focus(); return; }
    if (q('#gc-key')) return gemOpen();
    if ((b = q('#gc-gen'))) return gemBusy(b, () => gmGenerate(b));
    if (q('#gc-tpl')) { const k = gmK(); if (gmC() && !confirm('Заменить текущее содержание игры каркасом?')) return; GMS.content[k] = gmSkeleton(k, GMS.topic.trim() || 'тема'); GMS.src[k] = 'template'; GMS.note[k] = 'Каркас по шаблону: замените места «…» своим содержанием.'; gmSave(); return gmRender(true); }
    if (q('#gc-ex')) { const k = gmK(); if (gmC() && !confirm('Заменить текущее содержание примером «Системы счисления»?')) return;
      Object.assign(GMS, { subj: GM_EX_META.subj, grade: GM_EX_META.grade, topic: GM_EX_META.topic, outcome: GM_EX_META.outcome });
      const d = gmD(); GM_KINDS[k].blocks.forEach(([key, , ex]) => { if (!(d[key] || '').trim()) d[key] = ex; });
      GMS.content[k] = GM_EXAMPLES[k](); GMS.src[k] = 'example'; GMS.note[k] = ''; gmSave(); gmRender(true); return toast('Загружен пример — поиграйте в предпросмотре и замените задания своими'); }
    if (q('#gc-play')) return gmPreview();
    if (q('#gc-goprev')) { const f = $('gc-frame'); window.scrollTo({ top: window.scrollY + f.getBoundingClientRect().top - 140, behavior: 'smooth' }); return; }
    if (q('#gc-full')) return gmFullscreen();
    if (q('#gc-html')) return dl(gmFile() + '.html', gmHTML(gmGame()), 'text/html;charset=utf-8');
    if (q('#gc-card')) {
      openModal(`${dlgHead('🖨 Методическая карта')}<div class="dlg-body"><div class="md gc-cardview">${md(gmCardMd())}</div>
        <div class="row tight" style="justify-content:flex-end;margin-top:10px"><button class="btn" id="gcCardMd">⬇ .md</button><button class="btn p" id="gcCardPr">🖨 Печать</button></div></div>`, true);
      $('gcCardMd').onclick = () => dl('karta-' + gmFile() + '.md', gmCardMd(), 'text/markdown;charset=utf-8');
      $('gcCardPr').onclick = () => gmPrint(md); return;
    }
    if (q('#gc-prompt')) {
      const p1 = gmPrompt(true), p2 = gmPrompt(false);
      openModal(`${dlgHead('📋 Промпт для ИИ')}<div class="dlg-body"><p class="muted" style="margin-top:0">Скопируйте и вставьте в любой ИИ-ассистент (Gemini, ChatGPT и др.).</p>
        <label class="f" for="gcP1">Вариант 1 — ИИ создаёт готовый HTML-модуль игры</label><textarea id="gcP1" rows="10" readonly>${esc(p1)}</textarea><button class="btn sm" data-copy="gcP1" style="margin:6px 0 14px">📋 Копировать</button>
        <label class="f" for="gcP2">Вариант 2 — ИИ готовит только содержание (JSON) для этого конструктора</label><textarea id="gcP2" rows="8" readonly>${esc(p2)}</textarea><button class="btn sm" data-copy="gcP2" style="margin-top:6px">📋 Копировать</button></div>`, true);
      $('modal').querySelectorAll('[data-copy]').forEach(bb => bb.onclick = () => { const t = $(bb.dataset.copy); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(() => toast('Скопировано'), () => { document.execCommand('copy'); toast('Скопировано'); }); });
      return;
    }
    if (q('#gc-cat')) return gmToCatalog();
    if ((b = q('[data-gadd]'))) { const c = gmC(), p = b.dataset.gadd, arr = G(c, p), mk = GM_NEW[p.replace(/\.\d+\./g, '.*.')]; if (arr && mk) { arr.push(mk()); GMS.src[gmK()] = GMS.src[gmK()] === 'ai' ? 'ai' : GMS.src[gmK()]; gmSave(); gmRender(true); } return; }
    if ((b = q('[data-gdel]'))) { const c = gmC(), p = b.dataset.gdel.split('.'), i = +p.pop(), arr = G(c, p.join('.')); if (arr.length <= 1) return toast('Нужен хотя бы один элемент'); arr.splice(i, 1); gmSave(); return gmRender(true); }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'gc-subj') { GMS.subj = t.value; gmSave(); return gmRender(true); }
    if (t.id === 'gc-skin') { GMS.skin = t.value; gmSave(); return gmPreview(); }
    if (t.dataset.gp && /\.pass$|^lives$|^timer$/.test(t.dataset.gp)) { gmRender(true); }
  });
  root.addEventListener('input', e => {
    const t = e.target, c = gmC();
    if (t.id === 'gc-topic') GMS.topic = t.value; else if (t.id === 'gc-grade') GMS.grade = t.value; else if (t.id === 'gc-out') GMS.outcome = t.value;
    else if (t.id === 'gc-subjO') GMS.subjOther = t.value; else if (t.id === 'gc-title') GMS.title = t.value;
    else if (t.dataset.gd) gmD()[t.dataset.gd] = t.value;
    else if (c && t.dataset.gp) SETP(c, t.dataset.gp, t.type === 'number' ? (parseInt(t.value, 10) || 0) : t.value);
    else if (c && t.dataset.gt) gmParseOpts(G(c, t.dataset.gt), t.value);
    else if (c && t.dataset.glines) SETP(c, t.dataset.glines, t.value.split('\n').map(s => s.trim()).filter(Boolean));
    else if (c && t.dataset.gpipe) { const keys = t.dataset.keys.split(','); SETP(c, t.dataset.gpipe, pkUnpipe(t.value, keys).map(o => { ['pts', 'min'].forEach(n => { if (n in o) o[n] = parseInt(o[n], 10) || 0; }); return o; })); }
    else return;
    gmSave(); if (c) later();
  });
})();
