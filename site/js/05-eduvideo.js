/* EduHub Studio · 5. EDUVIDEO BUILDER — конструктор образовательного видео */
/* =========================================================
   5. EDUVIDEO BUILDER — конструктор образовательного видео
   ---------------------------------------------------------
   Видео проектируется как педагогически структурированный ЦОР:
   сначала цель и действие обучающегося, потом — форма.
   Красота оформления НЕ считается признаком качества: экспертиза
   проверяет только педагогические критерии.

   Как устроен модуль (для начинающего разработчика):
   • EVB_TYPES — 8 видов видео и их педагогические каркасы;
   • EVB_ROLES — «роли» блоков: что должно быть в блоке и какие черновики подставить;
   • V — состояние проекта (хранится в localStorage / облаке под ключом eh_video);
   • evbRender() — перерисовывает текущий раздел; все клики ловит один обработчик;
   • evbExpertise() — 10 критериев педагогической экспертизы;
   • VC_GEN — генераторы автономных HTML-компонентов (вайбкодинг).
   ========================================================= */

/* ---------- 1. Виды видео и их каркасы ---------- */
const EVB_TYPES = [
  { key: 'lecture', name: 'Видеолекция', icon: '🎓', desc: 'Объяснение понятия или теории преподавателем со слайдами.',
    when: 'Новое понятие, теория, систематизация знаний.',
    s: ['Проблема', 'Цель', 'Понятие', 'Объяснение', 'Пример', 'Визуализация', 'Вопрос', 'Вывод', 'Рефлексия'] },
  { key: 'screencast', name: 'Скринкаст', icon: '🖥️', desc: 'Запись экрана: работа в программе, сервисе, коде.',
    when: 'Освоение программ, сервисов, приёмов программирования.',
    s: ['Цель', 'Проблема', 'Интерфейс', 'Демонстрация', 'Действие обучающегося', 'Результат', 'Типичная ошибка', 'Самостоятельное задание'] },
  { key: 'demo', name: 'Демонстрационное видео', icon: '🔧', desc: 'Показ опыта, устройства, сборки, эксперимента.',
    when: 'Лабораторные работы, робототехника, опыты, сборка схем.',
    s: ['Проблема', 'Готовый результат', 'Оборудование', 'Компоненты', 'Схема', 'Подключение', 'Запуск', 'Результат', 'Типичная ошибка', 'Задание'] },
  { key: 'instruction', name: 'Видеоинструкция', icon: '📋', desc: 'Короткая пошаговая инструкция «как сделать».',
    when: 'Алгоритм действий, регламент, настройка, процедура.',
    s: ['Цель', 'Шаг 1', 'Шаг 2', 'Шаг 3', 'Шаг 4', 'Результат', 'Типичные ошибки', 'Самостоятельное задание'] },
  { key: 'animation', name: 'Объясняющее анимационное видео', icon: '🎞️', desc: 'Анимация процесса, который нельзя увидеть напрямую.',
    when: 'Невидимые или быстрые процессы: молекулы, алгоритмы, экономика.',
    s: ['Проблема', 'Объекты', 'Процесс', 'Изменение', 'Результат', 'Объяснение', 'Вывод'] },
  { key: 'talkinghead', name: 'Видео «говорящая голова»', icon: '🧑‍🏫', desc: 'Преподаватель в кадре с визуальными вставками.',
    when: 'Мотивация, личный опыт, введение в курс, обратная связь.',
    s: ['Введение', 'Проблема', 'Объяснение', 'Визуальная вставка', 'Пример', 'Вопрос', 'Вывод'] },
  { key: 'avatar', name: 'Видео с цифровым AI-аватаром', icon: '🤖', desc: 'Цифровой ведущий, созданный нейросетью.',
    when: 'Многоязычные курсы, частые обновления, короткие пояснения.',
    s: ['Приветствие', 'Проблема', 'Объяснение', 'Визуальный материал', 'Вопрос', 'Вывод'] },
  { key: 'interactive', name: x("Интерактивное видео"), icon: '🕹️', desc: 'Видео с паузами, вопросами и ветвлением.',
    when: 'Проверка понимания по ходу просмотра, тренировка решений.',
    s: ['Видео', 'Пауза', 'Вопрос', 'Действие обучающегося', 'Ответ', 'Обратная связь', 'Продолжение', 'Рефлексия'] }
];
const evbType = k => EVB_TYPES.find(t => t.key === k) || EVB_TYPES[0];

/* ---------- 2. Роли блоков ----------
   [флаги, вес времени, что должно быть в блоке, голос, экран, действие обучающегося, визуальный материал]
   Флаги: start — начало; goal — цель; content — содержание; visual — визуализация; action — действие обучающегося;
   question — вопрос; feedback — обратная связь; task — самостоятельное задание; reflect — рефлексия; end — завершение.
   В черновиках: {T} — тема, {G} — цель, {R} — результат, {P} — предварительные знания. */
const EVB_ROLES = {
  'Проблема': ['start content', 1, 'Жизненная или профессиональная ситуация, в которой без темы не обойтись. Вызывает вопрос «зачем мне это?».', 'Представьте ситуацию: … Почему здесь не обойтись без темы «{T}»?', 'Короткий кейс, фото или вопрос крупным шрифтом', 'Мысленно ответить на вопрос-проблему', 'Иллюстрация ситуации'],
  'Цель': ['start goal', 0.6, 'Что обучающийся сможет сделать после видео — формулировка через наблюдаемое действие.', 'После этого видео вы сможете: {R}', 'Слайд «Цель»: 1–3 пункта-действия', 'Соотнести цель со своими ожиданиями', 'Список «Вы сможете…»'],
  'Понятие': ['content', 1, 'Ключевое понятие: определение простыми словами и существенные признаки.', 'Ключевое понятие темы «{T}» — это …', 'Термин и определение, главные слова выделены', 'Записать определение своими словами', 'Карточка-определение'],
  'Объяснение': ['content', 2, 'Как это работает: логика, причины, связи. Опора на предварительные знания аудитории.', 'Разберёмся, как это устроено. Вы уже знаете: {P}. Опираясь на это, …', 'Схема, которая достраивается по ходу объяснения', 'Следить за схемой, отмечать непонятное', 'Пошаговая схема / анимация'],
  'Пример': ['content', 1.4, 'Конкретный разобранный пример, близкий аудитории.', 'Рассмотрим пример: …', 'Решение примера по шагам', 'Повторить решение вместе с видео', 'Пример с выделенными ключевыми шагами'],
  'Визуализация': ['visual content', 1, 'Схема, график или анимация, которые раскрывают суть, а не украшают.', 'Посмотрите на схему: …', 'Схема / график / инфографика', 'Найти на схеме главные элементы', 'Схема или инфографика (можно сделать в модуле «Инфографика»)'],
  'Вопрос': ['question action', 0.8, 'Вопрос на понимание (не на запоминание). Пауза, чтобы подумать.', 'Остановите видео и ответьте: …?', 'Вопрос крупно, пауза 5–10 секунд', 'Ответить на вопрос до продолжения', 'Слайд-вопрос'],
  'Вывод': ['end content', 0.7, '2–3 ключевые мысли и их связь с целью.', 'Итак, главное: …', '2–3 тезиса', 'Сверить вывод со своими записями', 'Итоговый слайд'],
  'Рефлексия': ['end reflect', 0.6, 'Вопросы обучающемуся о его понимании и применении.', 'Подумайте: что было самым важным? Где вы это примените?', 'Вопросы рефлексии', 'Письменно ответить на 1–2 вопроса', 'Слайд с вопросами'],
  'Интерфейс': ['content visual', 0.8, 'Рабочее окно: где что находится, какие кнопки и меню понадобятся.', 'Это рабочее окно. Нам понадобятся: …', 'Запись экрана, рамки и зум на нужных элементах', 'Открыть программу у себя', 'Подсветка элементов интерфейса'],
  'Демонстрация': ['content visual', 2.2, 'Выполнение действия на экране в реальном темпе с комментариями.', 'Смотрите: сначала …, затем …', 'Запись экрана, зум на важных кликах, подписи горячих клавиш', 'Повторять действия у себя', 'Запись экрана с подписями'],
  'Действие обучающегося': ['action', 1, 'Что обучающийся делает сам: повторяет, вводит, отвечает. Видео ставится на паузу.', 'Теперь ваша очередь: поставьте видео на паузу и …', 'Задание на экране и значок паузы', 'Выполнить действие самостоятельно', 'Плашка «Пауза — ваш ход»'],
  'Результат': ['content', 0.8, 'Каким должен быть правильный результат и как его проверить.', 'Если всё сделано верно, вы увидите …', 'Результат крупным планом', 'Сравнить свой результат с образцом', 'Сравнение «должно получиться»'],
  'Типичная ошибка': ['feedback', 0.8, 'Частая ошибка, её признак и способ исправить — обратная связь «на опережение».', 'Частая ошибка — … Признак: … Как исправить: …', 'Ошибка и исправление рядом (✗ / ✓)', 'Проверить, не допущена ли эта ошибка', 'Сравнение ✗ / ✓'],
  'Самостоятельное задание': ['task action end', 1, 'Задание для самостоятельного выполнения и критерий успеха.', 'Задание: … Вы справились, если …', 'Текст задания и критерии', 'Выполнить задание после видео', 'Карточка задания'],
  'Готовый результат': ['start visual', 0.8, 'Что получится в конце: мотивирует и задаёт ориентир.', 'Вот что у нас получится: …', 'Работающий результат', 'Предположить, как результат устроен', 'Видео готового результата'],
  'Оборудование': ['content visual', 0.7, 'Оборудование и материалы с назначением каждого.', 'Нам понадобится: …', 'Оборудование на столе с подписями', 'Проверить, всё ли есть', 'Фото с подписями'],
  'Компоненты': ['content visual', 0.8, 'Назначение каждого компонента и его обозначение.', 'Разберём компоненты: …', 'Крупные планы компонентов', 'Найти компоненты у себя', 'Крупный план + условное обозначение'],
  'Схема': ['visual content', 1, 'Принципиальная схема или схема сборки.', 'Посмотрим на схему подключения: …', 'Схема на весь экран', 'Перерисовать или распечатать схему', 'Схема'],
  'Подключение': ['content visual action', 1.6, 'Пошаговая сборка по схеме с проверкой после каждого шага.', 'Подключаем. Шаг 1: …', 'Руки и детали крупным планом, схема в углу', 'Собирать вместе с видео', 'Съёмка сверху + схема'],
  'Запуск': ['content', 0.8, 'Включение и проверка работы.', 'Включаем и проверяем: …', 'Запуск устройства', 'Запустить своё устройство', 'Крупный план результата'],
  'Шаг': ['content action', 1.2, 'Одно действие — один шаг: что показать, что сказать, что сделать обучающемуся, как проверить.', 'Шаг: …', 'Действие на экране, номер шага', 'Повторить шаг', 'Номер шага, подсветка действия'],
  'Объекты': ['content visual', 0.8, 'Участники процесса: частицы, органы, элементы системы.', 'Познакомимся с участниками процесса: …', 'Анимированные объекты с подписями', 'Назвать объекты', 'Условные изображения объектов'],
  'Процесс': ['content visual', 1.6, 'Последовательность «объект → действие».', 'Посмотрим, что происходит: …', 'Анимация процесса', 'Проследить последовательность', 'Анимация'],
  'Изменение': ['content visual', 1, 'Что меняется в результате действия и почему.', 'В результате … меняется …', 'Анимация «до / после»', 'Сравнить «до» и «после»', 'Сравнение до / после'],
  'Введение': ['start', 0.6, 'Кто говорит и о чём видео; контакт с аудиторией.', 'Здравствуйте! Сегодня поговорим о теме «{T}».', 'Преподаватель в кадре, титр с темой', 'Настроиться на тему', 'Титр'],
  'Визуальная вставка': ['visual', 1, 'Схема, фото или график, поясняющие сказанное.', 'Посмотрите на …', 'Полноэкранная вставка', 'Найти главное на вставке', 'Схема / фото / график'],
  'Приветствие': ['start', 0.5, 'AI-аватар представляется, называет тему и цель.', 'Здравствуйте! Я ваш виртуальный помощник. Сегодня разберём тему «{T}».', 'AI-аватар в кадре, титр с темой', 'Настроиться на тему', 'Аватар + титр'],
  'Визуальный материал': ['visual', 1, 'Схемы и иллюстрации, которые комментирует аватар.', 'Обратите внимание на …', 'Аватар в углу, материал на весь экран', 'Рассмотреть материал', 'Схема / иллюстрация'],
  'Видео': ['start content visual', 1.6, 'Фрагмент с объяснением, после которого будет пауза.', 'Объяснение фрагмента: …', 'Видеофрагмент', 'Смотреть, выделять главное', 'Видеофрагмент'],
  'Пауза': ['action', 0.3, 'Видео автоматически останавливается перед вопросом.', '(пауза)', 'Стоп-кадр, значок паузы', 'Подготовиться к ответу', 'Стоп-кадр'],
  'Ответ': ['action', 0.5, 'Обучающийся выбирает или вводит ответ.', '—', 'Варианты ответа на экране', 'Выбрать или ввести ответ', 'Интерактивные кнопки'],
  'Обратная связь': ['feedback', 0.7, 'Пояснение после ответа: почему верно или неверно, разбор ошибки.', 'Если вы выбрали …, то … Верный ответ — …, потому что …', 'Пояснение с подсветкой верного ответа', 'Сравнить свой ответ с пояснением', 'Подсветка ✓ / ✗'],
  'Продолжение': ['content', 1.2, 'Следующий фрагмент, который опирается на ответ.', 'Продолжим: …', 'Следующий фрагмент', 'Смотреть дальше', 'Видеофрагмент']
};
EVB_ROLES['Типичные ошибки'] = EVB_ROLES['Типичная ошибка'];
EVB_ROLES['Задание'] = EVB_ROLES['Самостоятельное задание'];
const roleOf = title => EVB_ROLES[title] || EVB_ROLES[String(title).replace(/\s*\d+$/, '')] || ['content', 1, 'Содержание блока.', '', '', '', ''];
const hasFlag = (b, f) => roleOf(b.role || b.t)[0].split(' ').includes(f);

/* ---------- 3. Справочники формы ---------- */
const EVB_AUD = [
  ['school1', 'Школьники 5–9 классов', 'school', 7], ['school2', 'Школьники 10–11 классов', 'school', 9], ['bach', 'Студенты бакалавриата', 'bach', 12],
  ['master', 'Магистранты', 'master', 15], ['pro', 'Преподаватели (повышение квалификации)', 'pro', 15], ['adult', 'Взрослые слушатели курсов', 'pro', 10]
];   // [ключ, название, уровень каталога, рекомендуемая максимальная длительность, мин]
const evbAud = k => EVB_AUD.find(a => a[0] === k) || EVB_AUD[2];
const EVB_INTER = { low: ['Низкий', 1], mid: ['Средний', 3], high: ['Высокий', 5] };   // уровень → рекомендуемое число интерактивных элементов
const EVB_IKINDS = { choice: ['❓', 'Вопрос с вариантами ответа'], open: ['💬', 'Открытый вопрос'], quiz: ['📝', 'Мини-тест'], task: ['🛠️', 'Практическое задание'], reflect: ['🪞', 'Рефлексивный вопрос'] };
const EVB_VC = { test: ['✅', 'Интерактивный тест'], calc: ['🧮', 'Калькулятор'], sim: ['🎛️', 'Симулятор'], viz: ['📊', 'Визуализация'], scheme: ['🗺️', 'Интерактивная схема'], trainer: ['🎯', 'Мини-тренажёр'] };
const EVB_TABS = [['type', '1. Вид видео'], ['base', '2. Основа'], ['frame', '3. Каркас'], ['sb', '4. Раскадровка'], ['inter', '5. Интерактивность'], ['vc', '6. Вайбкодинг'], ['ai', '7. AI-видео'], ['exp', '8. Экспертиза'], ['preview', '9. Предпросмотр'], ['export', '10. Экспорт']];
const mmss = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
const evbId = () => Math.random().toString(36).slice(2, 9);

/* ---------- 4. Состояние проекта ---------- */
const defVideo = () => ({ v: 2, type: 'lecture', topic: '', aud: 'bach', pre: '', goal: '', res: '', dur: 6, inter: 'mid', ai: false, vc: false,
  blocks: [], inters: [], vcType: 'test', vcCfg: {}, chain: [{ o: '', a: '', c: '' }], layout: 'left', avatar: { who: 'Преподаватель', voice: 'Спокойный', style: 'Академический' }, tab: 'type', made: false });
let V = defVideo(), vidReady = false;
/* Перенос проектов из прежней версии модуля (русские названия видов, другие поля) */
function evbMigrate(p) {
  if (!p || p.v === 2) return p;
  const tmap = { 'Видеолекция': 'lecture', 'Скринкаст': 'screencast', 'Демонстрационное видео': 'demo', 'Видеоинструкция': 'instruction', 'Объясняющая анимация': 'animation', '«Говорящая голова»': 'talkinghead', 'AI-аватар': 'avatar', 'Интерактивное видео': 'interactive' };
  const amap = { 'Школьники': 'school1', 'Бакалавры': 'bach', 'Магистранты': 'master', 'Преподаватели': 'pro' }, imap = { 'Низкая': 'low', 'Средняя': 'mid', 'Высокая': 'high' };
  return Object.assign({}, p, { v: 2, type: tmap[p.type] || 'lecture', aud: amap[p.aud] || 'bach', inter: imap[p.inter] || 'mid', made: !!(p.blocks && p.blocks.length),
    blocks: (p.blocks || []).map(b => ({ id: evbId(), t: b.t, role: b.t, desc: '', time: b.time || '', txt: b.txt || '', scr: b.scr || '', act: b.act || '', vis: b.vis || '', x: b.x || {} })) });
}
function vidLoad() { V = Object.assign(defVideo(), evbMigrate(store.get('eh_video', {})) || {}); }
const vidPersist = () => store.set('eh_video', V);
function vidAdopt(p) { if (!canVid()) return; V = Object.assign(defVideo(), evbMigrate(clone(p))); vidPersist(); if (vidReady) evbRender(); }
function vidSync() { if (vidReady && canVid()) evbRender(); }
vidLoad();

/* Подстановка данных проекта в черновики: {T} тема, {G} цель, {R} результат, {P} знания */
const fillT = s => String(s || '').replace(/\{T\}/g, V.topic || 'тема').replace(/\{G\}/g, V.goal || '…').replace(/\{R\}/g, V.res || '…').replace(/\{P\}/g, V.pre || '…');

/* ---------- 5. Создание шаблона: каркас + раскадровка с распределением времени ---------- */
function evbMakeTemplate() {
  const T = evbType(V.type), total = Math.max(1, +V.dur || 5) * 60;
  const w = T.s.map(t => roleOf(t)[1]), sum = w.reduce((a, b) => a + b, 0);
  let acc = 0, vcPut = false;
  V.blocks = T.s.map((t, i) => {
    const R = roleOf(t), b = { id: evbId(), t, role: t, desc: R[2], time: mmss(acc), txt: fillT(R[3]), scr: R[4], act: R[5], vis: R[6], x: {} };
    if (/^Шаг \d/.test(t)) b.txt = t + ': …';
    if (V.ai && hasFlag(b, 'visual')) b.vis += ' · ИИ: сгенерировать иллюстрацию по промпту';
    // вайбкодинг: компонент ставится на первую паузу с действием обучающегося
    if (V.vc && !vcPut && (hasFlag(b, 'action') || hasFlag(b, 'question'))) { b.act += ' · работа с интерактивным компонентом'; vcPut = true; }
    acc += total * w[i] / sum; return b;
  });
  V.made = true; vidPersist();
}
/* Пересчёт времени, когда блоки добавлены, удалены или переставлены */
function evbRetime() {
  const total = Math.max(1, +V.dur || 5) * 60, w = V.blocks.map(b => roleOf(b.role || b.t)[1]), sum = w.reduce((a, b) => a + b, 0) || 1;
  let acc = 0; V.blocks.forEach((b, i) => { b.time = mmss(acc); acc += total * w[i] / sum; });
}

/* ---------- 6. Отрисовка ---------- */
/* Студент или гость открыл раздел по прямой ссылке: показываем пояснение вместо конструктора */
function vidLocked() {
  $('s-vid').innerHTML = `<div class="evb"><header class="evb-head"><div><div class="eyebrow">EduVideo Builder</div><h1>Конструктор образовательного видео</h1>
    <p>Инструмент преподавателя для проектирования образовательных видео.</p></div></header>
    <div class="empty" style="margin-top:20px"><div style="font-size:2.4rem">🔒</div>
    ${ME ? `<p><b>Раздел доступен только преподавателям.</b><br>Видеолекции и материалы от ваших преподавателей — в разделах «Классы» и «Каталог ЦОР».</p>
      <div class="row tight" style="justify-content:center"><button class="btn p" data-go="cls">${x('Мои классы')}</button><button class="btn" data-go="cat">Каталог ЦОР</button></div>`
    : `<p><b>Конструктор доступен преподавателям.</b><br>Войдите или зарегистрируйтесь с ролью «Преподаватель».</p>
      <div class="row tight" style="justify-content:center"><button class="btn" data-auth="login">${tr('a_login')}</button><button class="btn p" data-auth="register">${tr('a_register')}</button></div>`}</div></div>`;
}
function vidShow() {
  if (!canVid()) return vidLocked();
  if (!vidReady) { vidReady = true; evbBind(); }
  evbRender();
}
function evbRender() {
  const tab = EVB_TABS.some(t => t[0] === V.tab) ? V.tab : 'type', T = evbType(V.type);
  const doneTab = { type: true, base: !!(V.topic && V.goal), frame: V.blocks.length > 0, sb: V.blocks.some(b => b.txt && !/…/.test(b.txt)), inter: V.inters.length > 0, vc: !!(V.vcCfg && V.vcCfg.generated), ai: V.blocks.some(b => b.ai), exp: !!V.expDone, preview: false, export: false };
  const nav = `<nav class="evb-nav" aria-label="Разделы конструктора">${EVB_TABS.map(([k, l]) => `<button class="${k === tab ? 'on' : ''} ${doneTab[k] && k !== tab ? 'done' : ''}" data-tab="${k}">${l}</button>`).join('')}</nav>`;
  const goalBar = `<div class="evb-goal"><div><small>Образовательная цель</small><b>${esc(V.goal) || '<span class="muted">не сформулирована — начните с раздела «Основа»</span>'}</b></div>
    <div><small>Вид</small><b>${T.icon} ${esc(T.name)}</b></div><div><small>Тема</small><b>${esc(V.topic) || '—'}</b></div></div>`;
  const body = { type: evbTypeView, base: evbBaseView, frame: evbFrameView, sb: evbSbView, inter: evbInterView, vc: evbVcView, ai: evbAiView, exp: evbExpView, preview: evbPreviewView, export: evbExportView }[tab]();
  const i = EVB_TABS.findIndex(t => t[0] === tab), prev = EVB_TABS[i - 1], next = EVB_TABS[i + 1];
  $('s-vid').innerHTML = `<div class="evb">
    <header class="evb-head"><div><div class="eyebrow">Модуль 3 · EduVideo Builder</div><h1>Конструктор образовательного видео</h1>
      <p>Видео как цифровой образовательный ресурс: в центре — педагогическая цель и действие обучающегося, а не оформление.</p></div>
      <div class="row tight"><button class="btn sm" data-evb="new">＋ Новый проект</button></div></header>
    ${nav}${tab !== 'type' ? goalBar : ''}<div class="evb-body">${body}</div>
    <footer class="evb-foot">${prev ? `<button class="btn" data-tab="${prev[0]}">← ${prev[1].replace(/^\d+\. /, '')}</button>` : '<span></span>'}${next ? `<button class="btn p" data-tab="${next[0]}">${next[1].replace(/^\d+\. /, '')} →</button>` : ''}</footer></div>`;
  if (tab === 'vc') evbVcPreview();
  if (tab === 'ai') aivLoadJobs();
}

/* ---------- Раздел 7. AI-видео: генерация коротких клипов нейросетью ----------
   Запросы идут через серверную функцию Supabase «generate-video» (supabase/functions/generate-video):
   платный ключ Replicate хранится только на сервере. Клип — иллюстрация к блоку, а не замена объяснения. */
const AIV_MODELS = [
  { id: 'wan-video/wan-2.5-t2v-fast', name: 'Wan 2.5 Fast', by: 'Alibaba', note: 'Быстрая и самая недорогая. Без звука.', dur: [5, 10], aspects: ['16:9', '9:16'], cost: '$', audio: false },
  { id: 'kwaivgi/kling-v2.5-turbo-pro', name: 'Kling 2.5 Turbo Pro', by: 'Kuaishou', note: 'Реалистичное движение и физика. Без звука.', dur: [5, 10], aspects: ['16:9', '9:16', '1:1'], cost: '$$', audio: false },
  { id: 'google/veo-3.1-fast', name: 'Veo 3.1 Fast', by: 'Google', note: 'Высокое качество, может создать звук.', dur: [4, 6, 8], aspects: ['16:9', '9:16'], cost: '$$$', audio: true }
];
const AIV_STYLES = [   // английские описания стиля: модели лучше всего понимают английский
  ['Учебная 3D-анимация', 'Clean educational 3D animation, soft studio lighting, plain white background, simple clear shapes, slow camera movement'],
  ['Рисунок на доске', 'Hand-drawn whiteboard sketch animation, black marker lines appearing on white board, minimal and clear'],
  ['Инфографика в движении', 'Flat 2D motion graphics, minimal infographic style, calm pastel colors, smooth transitions'],
  ['Лабораторный опыт', 'Realistic close-up footage of a school laboratory experiment, clean table, macro lens, steady camera'],
  ['Документальная съёмка', 'Realistic documentary footage, natural light, steady camera, calm pace']
];
const AIV_NEG = 'text, captions, letters, watermark, logo, distorted hands, blurry, flicker';
const AIV = { jobs: [], loaded: false, timers: {}, err: '' };
const aivModel = id => AIV_MODELS.find(m => m.id === id) || AIV_MODELS[0];
function aivDefaults() {
  const b = V.blocks.find(x => hasFlag(x, 'visual')) || V.blocks[0];
  return Object.assign({ model: AIV_MODELS[0].id, style: 0, aspect: '16:9', duration: 5, audio: false, blockId: b ? b.id : '', scene: '' }, V.aiv || {});
}
/* Промпт = стиль + сцена + тема; надписи исключаем — нейросети пишут текст с ошибками, подписи лучше добавить при монтаже */
function aivPrompt(c) { return `${AIV_STYLES[c.style] ? AIV_STYLES[c.style][1] : ''}. Scene: ${c.scene || '…'}. Educational topic: ${V.topic || '…'}. No on-screen text.`; }
async function aivCall(body) {
  const { data, error } = await sb.functions.invoke('generate-video', { body });
  if (error) {
    let msg = error.message, st = error.context && error.context.status;
    try { const j = await error.context.json(); msg = j.error || j.message || msg; } catch (e) {}
    if (st === 404 && !/Задание/.test(msg)) msg = 'Серверная функция generate-video не развёрнута в Supabase (см. supabase/README.md)';
    if (/Failed to send|fetch/i.test(msg)) msg = 'Нет связи с серверной функцией — проверьте, что она развёрнута';
    throw new Error(msg);
  }
  if (data && data.error) throw new Error(data.error);
  return data;
}
async function aivLoadJobs() {
  if (!CLOUD || !ME || ME.role !== 'teacher' || AIV.loaded) return;
  AIV.loaded = true;
  const { data, error } = await sb.from('video_jobs').select('*').order('created_at', { ascending: false }).limit(30);
  if (error) { AIV.err = /does not exist|schema cache|permission/i.test(error.message) ? 'Таблица video_jobs не создана — выполните supabase/video.sql' : error.message; }
  else { AIV.jobs = data || []; AIV.err = ''; AIV.jobs.filter(j => !['succeeded', 'failed', 'canceled'].includes(j.status)).forEach(j => aivPoll(j.id)); }
  if (V.tab === 'ai' && CUR === 'vid') evbRender();
}
/* Проверка готовности каждые 6 секунд: генерация занимает от 30 секунд до нескольких минут */
function aivPoll(id) {
  if (AIV.timers[id]) return;
  const tick = async () => {
    try {
      const j = await aivCall({ action: 'status', id }), i = AIV.jobs.findIndex(x => x.id === id);
      if (i >= 0) AIV.jobs[i] = Object.assign(AIV.jobs[i], j); else AIV.jobs.unshift(j);
      if (['succeeded', 'failed', 'canceled'].includes(j.status)) { delete AIV.timers[id]; toast(j.status === 'succeeded' ? '🎬 Видео готово' : '⚠ Генерация не удалась'); }
      else AIV.timers[id] = setTimeout(tick, 6000);
    } catch (e) { delete AIV.timers[id]; AIV.err = e.message; }
    if (V.tab === 'ai' && CUR === 'vid') evbRender();
  };
  AIV.timers[id] = setTimeout(tick, 4000);
}
function evbAiView() {
  const free = V.aiFree !== false;     // по умолчанию — бесплатный режим
  const head = `<h2>AI-видео: клипы для визуальных вставок</h2><p class="muted">Короткие клипы (4–10 секунд): процесс, опыт, явление. Клип <b>иллюстрирует</b> блок, но не заменяет объяснение и действие обучающегося.</p>
    <div class="seg" style="margin:6px 0 14px"><button class="${free ? 'on' : ''}" data-evb="aimode" data-free="1">🆓 Бесплатно, вручную</button><button class="${free ? '' : 'on'}" data-evb="aimode" data-free="0">⚡ Генерация через Replicate (платно)</button></div>
    <div class="notice" style="margin-bottom:14px">⚖️ Перед вставкой проверьте клип: нейросети часто искажают физику, анатомию, приборы и надписи. Сообщите обучающимся, что фрагмент создан ИИ.</div>`;
  if (!V.blocks.length) return head + `<div class="empty"><p>Сначала создайте шаблон — клип привязывается к блоку сценария.</p><button class="btn p" data-tab="base">К основе</button></div>`;
  const c = aivDefaults();
  const scene = (withGen) => `<div class="evb-card"><h3>${free ? '1. Опишите сцену' : '3. Сцена'}</h3>
      <div class="field"><label class="f">Стиль</label><div class="chips">${AIV_STYLES.map((s, i) => `<button class="chip ${+c.style === i ? 'on' : ''}" data-aiv-style="${i}">${s[0]}</button>`).join('')}</div></div>
      <div class="field"><label class="f" for="aiv-scene">Что происходит в кадре</label><textarea id="aiv-scene" data-aiv="scene" rows="4" placeholder="Например: electrons flowing through a copper wire from the battery to a light bulb, the bulb slowly lights up">${esc(c.scene)}</textarea>
        <div class="hint">Опишите действие и объекты. Модели лучше всего понимают английский — кратко переведите сцену. Не просите надписи: их добавьте при монтаже.</div></div>
      <div class="field"><label class="f">Итоговый промпт</label><pre class="out" style="max-height:120px">${esc(aivPrompt(c))}</pre></div>
      ${withGen ? `<button class="btn p lg" data-evb="aigen">🎬 Сгенерировать видео</button> <small class="muted">Обычно 1–5 минут.</small>` : `<button class="btn p" data-evb="aicopy">📋 Скопировать промпт</button>`}</div>`;
  const jobsList = () => `<h3 style="margin-top:8px">${free ? 'Клипы в сценарии' : 'Мои генерации'}</h3>` + (free
    ? (V.blocks.some(b => b.ai) ? `<div class="aiv-jobs">${V.blocks.filter(b => b.ai).map(b => `<div class="aiv-job"><video src="${esc(b.ai.url)}" controls playsinline preload="metadata"></video><div class="aiv-jb"><b>${esc(b.t)}</b> <small class="muted">${esc(b.ai.model)}</small><p class="aiv-pr">${esc(b.ai.prompt || '')}</p></div></div>`).join('')}</div>` : '<div class="empty">Пока нет вставленных клипов.</div>')
    : (AIV.jobs.length ? `<div class="aiv-jobs">${AIV.jobs.map(j => { const b = V.blocks.find(x => x.id === (j.params || {}).block), done = j.status === 'succeeded' && j.url, used = V.blocks.some(x => x.ai && x.ai.url === j.url);
      return `<div class="aiv-job">${done ? `<video src="${esc(j.url)}" controls playsinline preload="metadata"></video>` : `<div class="aiv-wait">${j.status === 'failed' || j.status === 'canceled' ? '⚠ Не удалось' : '<span class="aiv-spin"></span> Генерация…'}</div>`}
        <div class="aiv-jb"><b>${esc(aivModel(j.model).name)}</b> <small class="muted">${fmtDate(j.created_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${b ? ' · для блока «' + esc(b.t) + '»' : ''}</small>
          <p class="aiv-pr">${esc(j.prompt)}</p>${j.error ? `<p class="err">${esc(j.error)}</p>` : ''}
          ${done ? aivCheckHTML(used ? '✓ Вставлено в сценарий' : 'Вставить в блок сценария', (j.params || {}).block || c.blockId, `<button class="btn sm p" data-aiv-use="${esc(j.id)}" disabled>Вставить</button><a class="btn sm" href="${esc(j.url)}" download target="_blank" rel="noopener">⬇ Скачать</a>`) : ''}</div></div>`; }).join('')}</div>`
      : `<div class="empty">${AIV.loaded ? 'Пока нет генераций.' : 'Загрузка…'}</div>`));
  if (free) return head + `<div class="evb-grid2">${scene(false)}
    <div class="evb-card"><h3>2. Сгенерируйте клип в бесплатном сервисе</h3><p class="muted" style="margin-top:0">Вставьте промпт в один из сервисов. У них есть бесплатные кредиты, но условия часто меняются — проверьте на сайте сервиса.</p>
      <div class="free-list">${FREE_VIDEO.map(([n, u, d]) => `<a class="free-i" href="${u}" target="_blank" rel="noopener"><b>${n}</b><small class="muted">${d}</small><span>↗</span></a>`).join('')}</div>
      <h3 style="margin-top:16px">3. Загрузите готовый клип</h3><p class="muted" style="margin-top:0">Скачайте клип из сервиса и вставьте его в нужный блок сценария.</p>
      <button class="btn p" data-evb="aiupload">📤 Загрузить клип в блок</button></div></div>${jobsList()}`;
  // платный режим: нужны облако и серверная функция
  if (!CLOUD) return head + `<div class="notice warn">Платная генерация работает только с облаком Supabase: ключ нейросети хранится на сервере. Используйте бесплатный режим.</div>`;
  if (!ME || ME.role !== 'teacher') return head + `<div class="notice">Генерация доступна преподавателям: она расходует платный баланс нейросети.</div>`;
  const m = aivModel(c.model), blk = V.blocks.find(b => b.id === c.blockId);
  return head + `${AIV.err ? `<div class="form-err">⚠ ${esc(AIV.err)}</div>` : ''}
    <div class="evb-grid2"><div class="evb-card"><h3>1. Модель</h3>
      <div class="aiv-models">${AIV_MODELS.map(x => `<label class="aiv-m ${x.id === c.model ? 'on' : ''}"><input type="radio" name="aiv-m" data-aiv="model" value="${x.id}" ${x.id === c.model ? 'checked' : ''}><span><b>${x.name}</b> <small>${x.by} · ${x.cost}</small><small>${x.note}</small></span><a href="https://replicate.com/${x.id}" target="_blank" rel="noopener" title="Цена и примеры">↗</a></label>`).join('')}</div>
      <small class="muted">$ — дешевле, $$$ — дороже. Точная цена за секунду — на странице модели (↗). Оплата списывается с вашего счёта Replicate.</small>
      <h3 style="margin-top:16px">2. Для какого блока</h3>
      <select data-aiv="blockId">${V.blocks.map(b => `<option value="${b.id}" ${b.id === c.blockId ? 'selected' : ''}>${esc(b.time)} · ${esc(b.t)}${hasFlag(b, 'visual') ? ' 🖼' : ''}${b.ai ? ' · есть клип' : ''}</option>`).join('')}</select>
      ${blk ? `<p class="hint">Назначение блока: ${esc(blk.desc)}</p>` : ''}
      <div class="row" style="margin-top:8px"><div class="field"><label class="f">Формат</label><select data-aiv="aspect">${m.aspects.map(a => `<option ${a === c.aspect ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
        <div class="field"><label class="f">Длительность</label><select data-aiv="duration">${m.dur.map(d => `<option value="${d}" ${+d === +c.duration ? 'selected' : ''}>${d} с</option>`).join('')}</select></div></div>
      ${m.audio ? `<label class="evb-check"><input type="checkbox" data-aiv="audio" ${c.audio ? 'checked' : ''}><span><b>Сгенерировать звук</b><small>Фоновые звуки сцены. Голос диктора лучше записать отдельно.</small></span></label>` : ''}
    </div>${scene(true)}</div>${jobsList()}`;
}
/* Педагогическая проверка перед вставкой клипа в сценарий (общая для платного и бесплатного режимов) */
function aivCheckHTML(summary, blockId, buttons) {
  return `<details class="aiv-chk" ${summary.startsWith('✓') ? '' : 'open'}><summary>${summary}</summary>
    <p class="hint">Перед вставкой подтвердите педагогическую проверку:</p>
    <label><input type="checkbox" class="aiv-c"> Клип иллюстрирует цель блока, а не просто украшает</label>
    <label><input type="checkbox" class="aiv-c"> Нет научных и фактических искажений</label>
    <label><input type="checkbox" class="aiv-c"> Нет ошибочных надписей и неуместных деталей</label>
    <div class="row tight" style="margin-top:8px"><select class="aiv-to">${V.blocks.map(x => `<option value="${x.id}" ${x.id === blockId ? 'selected' : ''}>${esc(x.time)} · ${esc(x.t)}</option>`).join('')}</select>${buttons}</div></details>`;
}
/* Бесплатный режим: загрузка клипа, созданного во внешнем сервисе */
function aivUploadDialog() {
  const c = aivDefaults();
  openModal(`${dlgHead('📤 Загрузить AI-клип в блок')}<form class="dlg-body" id="aupForm" novalidate>
    <div class="field"><label class="f" for="aup-file">Видеофайл клипа (MP4/WebM, ${canUpload() ? 'до 50 МБ — на сервер' : 'до 1,5 МБ — без облака'})</label><input id="aup-file" type="file" accept="video/mp4,video/webm,video/quicktime"><div class="err hide" data-err="aup-file"></div></div>
    <div class="field"><label class="f" for="aup-svc">Сервис</label><select id="aup-svc">${FREE_VIDEO.map(([n]) => `<option>${n}</option>`).join('')}<option>Другой</option></select></div>
    ${aivCheckHTML('Педагогическая проверка', c.blockId, '<button class="btn sm p" type="submit" data-aiv-up disabled>Загрузить и вставить</button>')}</form>`);
  $('aupForm').onsubmit = async e => {
    e.preventDefault(); const f = e.target, file = $('aup-file').files[0], to = f.querySelector('.aiv-to').value, blk = V.blocks.find(x => x.id === to);
    if (!file) return showErrs(f, { 'aup-file': 'Выберите видеофайл' }); if (file.size > fileLimit()) return showErrs(f, { 'aup-file': sizeErr() });
    const btn = f.querySelector('[data-aiv-up]'); btn.disabled = true; btn.textContent = 'Загрузка…';
    let url; try { url = await uploadMedia(file); } catch (er) { btn.disabled = false; btn.textContent = 'Загрузить и вставить'; return showErrs(f, { 'aup-file': er.message }); }
    const svc = $('aup-svc').value; blk.ai = { url, model: svc + ' (загружено вручную)', prompt: aivPrompt(c) };
    if (!/AI-клип/.test(blk.vis)) blk.vis = (blk.vis ? blk.vis + ' · ' : '') + `AI-клип (${svc}, создан ИИ)`;
    vidPersist(); closeModal(); evbRender(); toast(`Клип вставлен в блок «${blk.t}»`); logAct('🎬', 'AI-клип вставлен в сценарий');
  };
  $('aupForm').addEventListener('change', e => { if (e.target.classList.contains('aiv-c')) f2(); }); const f2 = () => { $('aupForm').querySelector('[data-aiv-up]').disabled = [...$('aupForm').querySelectorAll('.aiv-c')].some(x => !x.checked); };
}

/* Раздел 1. Выбор вида видео */
function evbTypeView() {
  return `<h2>Выберите вид образовательного видео</h2><p class="muted">От вида зависит педагогический каркас — последовательность смысловых блоков.</p>
    <div class="evb-types">${EVB_TYPES.map((t, i) => `<button class="evb-type ${V.type === t.key ? 'on' : ''}" data-type="${t.key}" aria-pressed="${V.type === t.key}">
      <span class="evb-tn">${i + 1}</span><span class="evb-ti">${t.icon}</span><b>${t.name}</b><small>${t.desc}</small><small class="evb-when"><b>Когда:</b> ${t.when}</small>
      <span class="evb-chain">${t.s.map(esc).join(' → ')}</span></button>`).join('')}</div>`;
}

/* Раздел 2. Педагогическая основа */
function evbBaseView() {
  const T = evbType(V.type), A = evbAud(V.aud);
  const fld = (id, label, val, ph, hint, area) => `<div class="field"><label class="f" for="${id}">${label}</label>${area ? `<textarea id="${id}" data-f="${id.slice(2)}" rows="2" placeholder="${ph}">${esc(val)}</textarea>` : `<input id="${id}" data-f="${id.slice(2)}" value="${esc(val)}" placeholder="${ph}">`}${hint ? `<div class="hint">${hint}</div>` : ''}</div>`;
  let extra = '';
  if (V.type === 'animation') extra = `<div class="evb-card"><h3>Особенность вида: цепочка «объект → действие → изменение»</h3><p class="muted">Опишите процесс, который покажет анимация. Цепочка попадёт в сценарий.</p>
    ${V.chain.map((c, i) => `<div class="chain"><input data-ch="${i}" data-k="o" value="${esc(c.o)}" placeholder="Объект"><input data-ch="${i}" data-k="a" value="${esc(c.a)}" placeholder="Действие"><input data-ch="${i}" data-k="c" value="${esc(c.c)}" placeholder="Изменение"><button class="btn sm bad" data-chdel="${i}" aria-label="Удалить звено">✕</button></div>`).join('')}
    <button class="btn sm" data-chadd>+ Добавить звено</button></div>`;
  if (V.type === 'talkinghead') extra = `<div class="evb-card"><h3>Особенность вида: схема кадра</h3><div class="seg">${[['left', 'Преподаватель слева'], ['right', 'Преподаватель справа'], ['pip', 'Окошко в углу']].map(([k, l]) => `<button class="${V.layout === k ? 'on' : ''}" data-lay="${k}">${l}</button>`).join('')}</div>
    <p class="muted" style="margin-top:8px">Визуальные вставки (схемы, графики) должны занимать не меньше трети времени — иначе это аудиолекция с картинкой.</p></div>`;
  if (V.type === 'avatar') extra = `<div class="evb-card"><h3>Особенность вида: настройки AI-аватара</h3><div class="row">${[['who', 'Аватар', ['Преподаватель', 'Преподавательница', 'Нейтральный ассистент', 'Мультяшный персонаж']], ['voice', 'Голос', ['Спокойный', 'Энергичный', 'Дружелюбный', 'Строгий']], ['style', 'Стиль подачи', ['Академический', 'Разговорный', 'Игровой']]].map(([k, l, o]) => `<div class="field"><label class="f">${l}</label><select data-av="${k}">${o.map(x => `<option ${V.avatar[k] === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>`).join('')}</div>
    <p class="muted">Сообщите обучающимся, что ведущий — цифровой аватар, и проверьте текст: ИИ может ошибаться в фактах.</p></div>`;
  return `<h2>Педагогическая основа</h2><p class="muted">Сначала — чему научится обучающийся и что он будет делать. Оформление выбирается потом.</p>
    <div class="evb-grid2"><div class="evb-card">
      <div class="field"><label class="f">Вид видео</label><div class="evb-pill">${T.icon} ${esc(T.name)} <button class="linkbtn" data-tab="type">изменить</button></div></div>
      ${fld('e-topic', 'Тема *', V.topic, 'Например: Закон Ома для участка цепи', '')}
      <div class="field"><label class="f" for="e-aud">Целевая аудитория *</label><select id="e-aud" data-f="aud">${EVB_AUD.map(a => `<option value="${a[0]}" ${V.aud === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select></div>
      ${fld('e-pre', 'Предварительные знания', V.pre, 'Что обучающийся уже знает и умеет', 'Помогает выбрать темп и не объяснять известное.', true)}
      ${fld('e-goal', 'Образовательная цель *', V.goal, 'Например: понять зависимость силы тока от напряжения и сопротивления', 'Чему научится обучающийся. Избегайте «познакомиться», «изучить» — это процесс, а не результат.', true)}
      ${fld('e-res', 'Планируемый результат обучения *', V.res, 'Например: рассчитает силу тока в цепи по закону Ома', 'Наблюдаемое действие: «сможет рассчитать / объяснить / построить / найти ошибку». По нему проверяется достижение цели.', true)}
    </div><div class="evb-card">
      <div class="field"><label class="f" for="e-dur">Продолжительность, минут</label><input id="e-dur" data-f="dur" type="number" min="1" max="90" value="${esc(V.dur)}"><div class="hint">Рекомендуемо для аудитории «${esc(A[1])}»: до ${A[3]} мин. Длинную тему лучше разбить на серию.</div></div>
      <div class="field"><label class="f">Уровень интерактивности</label><div class="seg">${Object.entries(EVB_INTER).map(([k, [l, n]]) => `<button class="${V.inter === k ? 'on' : ''}" data-inter="${k}">${l} · ${n}+</button>`).join('')}</div><div class="hint">Сколько раз обучающийся будет действовать: отвечать, выполнять, рефлексировать.</div></div>
      <label class="evb-check"><input type="checkbox" data-f="ai" ${V.ai ? 'checked' : ''}><span><b>Использовать ИИ</b><small>Черновики текста, иллюстрации, озвучка, субтитры. В экспорт добавятся готовые промпты.</small></span></label>
      <label class="evb-check"><input type="checkbox" data-f="vc" ${V.vc ? 'checked' : ''}><span><b>Использовать вайбкодинг</b><small>Интерактивный веб-компонент (тест, симулятор…) для паузы в видео. Его ТЗ и код — в разделе 6.</small></span></label>
      ${V.ai ? `<div class="notice" style="margin-top:8px">🤖 ИИ — помощник, а не автор: проверяйте факты, указывайте использование ИИ, не загружайте персональные данные обучающихся.</div>` : ''}
    </div></div>${extra}
    <div class="evb-make"><button class="btn p lg" data-evb="make">✨ Создать шаблон</button><span class="muted">${V.blocks.length ? '⚠ Текущий каркас и раскадровка будут заменены.' : `Будет создан каркас «${esc(T.name)}»: ${T.s.length} блоков.`}</span></div>`;
}

/* Раздел 3. Каркас (редактируемые блоки) */
function evbFrameView() {
  if (!V.blocks.length) return `<h2>Педагогический каркас</h2><div class="empty"><p>Каркас ещё не создан.</p><button class="btn p" data-tab="base">Заполнить основу и создать шаблон</button></div>`;
  return `<h2>Педагогический каркас</h2><p class="muted">Каждый блок — смысловой шаг видео. Измените содержание, порядок, удалите лишнее или добавьте свои блоки.</p>
    <div class="evb-chainview">${V.blocks.map(b => `<span>${esc(b.t)}</span>`).join('<i>→</i>')}</div>
    <ol class="evb-blocks">${V.blocks.map((b, i) => { const R = roleOf(b.role || b.t), inters = V.inters.filter(x => x.blockId === b.id);
      return `<li class="evb-blk"><div class="evb-bn">${i + 1}</div><div class="evb-bb"><div class="evb-bt"><b>${esc(b.t)}</b><span class="tag g">${esc(b.time)}</span>${R[0].split(' ').filter(f => ['action', 'visual', 'feedback', 'task', 'reflect', 'question'].includes(f)).map(f => `<span class="evb-flag f-${f}">${{ action: 'действие', visual: 'визуализация', feedback: 'обратная связь', task: 'задание', reflect: 'рефлексия', question: 'вопрос' }[f]}</span>`).join('')}</div>
        <p>${esc(b.desc) || '<span class="muted">Содержание не заполнено</span>'}</p>
        ${b.act ? `<p class="evb-act">🎯 <b>Обучающийся:</b> ${esc(b.act)}</p>` : ''}${inters.map(x => `<p class="evb-ilink">${EVB_IKINDS[x.kind][0]} ${esc(EVB_IKINDS[x.kind][1])}: ${esc(x.q || '')}</p>`).join('')}
        <div class="evb-bacts"><button class="btn sm" data-b="edit" data-i="${i}">✎ Изменить</button><button class="btn sm bad" data-b="del" data-i="${i}">✕ Удалить</button>
          <button class="btn sm" data-b="up" data-i="${i}" ${i ? '' : 'disabled'}>↑ Переместить вверх</button><button class="btn sm" data-b="down" data-i="${i}" ${i < V.blocks.length - 1 ? '' : 'disabled'}>↓ Переместить вниз</button>
          <button class="btn sm" data-b="add" data-i="${i}">＋ Добавить блок</button></div></div></li>`; }).join('')}</ol>
    <button class="btn" data-b="add" data-i="${V.blocks.length - 1}">＋ Добавить блок в конец</button>`;
}
/* Окно «Изменить»/«Добавить блок» */
function evbBlockForm(i, isNew) {
  const b = isNew ? { t: '', role: '', desc: '', time: '', txt: '', scr: '', act: '', vis: '', x: {} } : V.blocks[i], x = b.x || {};
  const f = (id, l, v, rows, ph) => `<div class="field"><label class="f" for="${id}">${l}</label>${rows ? `<textarea id="${id}" rows="${rows}" placeholder="${ph || ''}">${esc(v || '')}</textarea>` : `<input id="${id}" value="${esc(v || '')}" placeholder="${ph || ''}">`}</div>`;
  const roles = [...new Set(EVB_TYPES.flatMap(t => t.s))];
  openModal(`${dlgHead(isNew ? 'Новый блок' : `Блок ${i + 1}: ${esc(b.t)}`)}<form class="dlg-body" id="blkForm" novalidate>
    ${isNew ? `<div class="field"><label class="f" for="be-role">Тип блока</label><select id="be-role">${roles.map(r => `<option>${r}</option>`).join('')}<option value="">Свой блок…</option></select><div class="hint" id="be-hint">${esc(roleOf(roles[0])[2])}</div></div>` : `<div class="notice" style="margin-bottom:12px">💡 ${esc(roleOf(b.role || b.t)[2])}</div>`}
    ${f('be-t', 'Название блока', b.t || (isNew ? roles[0] : ''))}${f('be-desc', 'Содержание блока (что раскрывается)', b.desc, 3)}
    <div class="row"><div class="field"><label class="f" for="be-time">Время начала</label><input id="be-time" value="${esc(b.time)}" placeholder="0:00"></div></div>
    ${f('be-txt', 'Голос / текст диктора', b.txt, 3)}${aiOK() ? '<button type="button" class="btn sm" id="be-ai" style="margin:-6px 0 12px">✨ Черновик текста диктора (ИИ)</button>' : ''}${f('be-scr', 'Что на экране', b.scr, 2)}${f('be-act', 'Действие обучающегося', b.act, 2, 'Что обучающийся делает в этот момент?')}${f('be-vis', 'Визуальный материал', b.vis, 2)}
    ${V.type === 'instruction' && /^Шаг/.test(b.t) ? `<h3>Поля шага инструкции</h3>${f('be-show', 'Что показать', x.show, 2)}${f('be-say', 'Что сказать', x.say, 2)}${f('be-do', 'Что сделать обучающемуся', x.do, 2)}${f('be-check', 'Как проверить', x.check, 2)}` : ''}
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>Отмена</button><button class="btn p" type="submit">${isNew ? 'Добавить' : 'Сохранить'}</button></div></form>`);
  const rs = $('be-role');
  if (rs) rs.onchange = () => { const R = roleOf(rs.value); $('be-hint').textContent = rs.value ? R[2] : 'Опишите назначение блока сами.'; $('be-t').value = rs.value;
    if (rs.value) { $('be-desc').value = R[2]; $('be-txt').value = fillT(R[3]); $('be-scr').value = R[4]; $('be-act').value = R[5]; $('be-vis').value = R[6]; } };
  if (rs) rs.onchange();
  if ($('be-ai')) $('be-ai').onclick = () => aiFill($('be-ai'), `Напиши текст диктора (3–5 коротких предложений) для блока «${$('be-t').value}» образовательного видео вида «${evbType(V.type).name}» на тему «${V.topic}» для аудитории «${evbAud(V.aud)[1]}». Цель видео: ${V.goal}. Планируемый результат: ${V.res}. Назначение блока: ${$('be-desc').value}. Обращайся к обучающемуся на «вы». Выведи только текст диктора.`, t => { $('be-txt').value = t; });
  $('be-t').focus();
  $('blkForm').onsubmit = e => {
    e.preventDefault(); const g = id => $(id) ? $(id).value : '', t = g('be-t').trim();
    if (!t) return $('be-t').focus();
    const nb = Object.assign(isNew ? { id: evbId(), x: {} } : b, { t, role: isNew ? (rs.value || t) : b.role, desc: g('be-desc'), time: g('be-time'), txt: g('be-txt'), scr: g('be-scr'), act: g('be-act'), vis: g('be-vis') });
    if ($('be-show')) nb.x = { show: g('be-show'), say: g('be-say'), do: g('be-do'), check: g('be-check') };
    if (isNew) { V.blocks.splice(i + 1, 0, nb); evbRetime(); }
    vidPersist(); closeModal(); evbRender(); toast(isNew ? 'Блок добавлен' : 'Блок сохранён');
  };
}

/* Раздел 4. Раскадровка */
function evbSbView() {
  if (!V.blocks.length) return `<h2>Раскадровка</h2><div class="empty"><p>Сначала создайте шаблон.</p><button class="btn p" data-tab="base">К основе</button></div>`;
  return `<h2>Раскадровка</h2><p class="muted">Заполните таблицу прямо в ячейках — изменения сохраняются автоматически. Колонка «Действие обучающегося» — главная.</p>
    <div class="row tight" style="margin-bottom:10px"><button class="btn sm" data-evb="retime">⏱ Распределить время по ${esc(V.dur)} мин</button></div>
    <div class="tbl-wrap"><table class="sb evb-sb"><thead><tr><th style="width:74px">${x('Время')}</th><th style="width:130px">Блок</th><th>Голос / текст</th><th>Что на экране</th><th class="evb-actcol">Действие обучающегося</th><th>Визуальный материал</th></tr></thead><tbody>
    ${V.blocks.map((b, i) => `<tr><td><input data-sb="${i}" data-k="time" value="${esc(b.time)}" aria-label="${x('Время')}"></td><td class="evb-sbt">${esc(b.t)}${V.inters.filter(x => x.blockId === b.id).map(x => `<br><span class="tag">${EVB_IKINDS[x.kind][0]} ${esc(EVB_IKINDS[x.kind][1])}</span>`).join('')}</td>
      ${['txt', 'scr', 'act', 'vis'].map(k => `<td class="${k === 'act' ? 'evb-actcol' : ''}"><textarea rows="3" data-sb="${i}" data-k="${k}" aria-label="${k}">${esc(b[k])}</textarea></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/* Раздел 5. Интерактивность */
function evbInterView() {
  const need = EVB_INTER[V.inter][1], n = V.inters.length;
  return `<h2>Интерактивность</h2><p class="muted">Интерактив — это момент, когда обучающийся действует: отвечает, выполняет, думает о своём понимании.</p>
    <div class="evb-meter"><b>${n} из рекомендуемых ${need}+</b> для уровня «${EVB_INTER[V.inter][0]}»<div class="bar"><i style="width:${Math.min(100, n / need * 100)}%"></i></div></div>
    <div class="evb-ikinds">${Object.entries(EVB_IKINDS).map(([k, [ic, l]]) => `<button class="evb-ik" data-iadd="${k}"><span>${ic}</span><b>${l}</b><small>${{ choice: 'Один верный ответ и пояснение', open: 'Ответ своими словами + эталон', quiz: 'Несколько вопросов подряд', task: 'Сделать что-то самостоятельно', reflect: 'Осмыслить своё понимание' }[k]}</small></button>`).join('')}</div>
    ${n ? `<div class="evb-ilist">${V.inters.map((x, i) => { const b = V.blocks.find(bb => bb.id === x.blockId);
      return `<div class="evb-icard"><div class="evb-ih"><b>${EVB_IKINDS[x.kind][0]} ${EVB_IKINDS[x.kind][1]}</b><span class="tag g">${b ? `после блока «${esc(b.t)}» · ${esc(b.time)}` : 'место не выбрано'}</span><span style="flex:1"></span>
        <button class="btn sm" data-iedit="${i}">✎ Изменить</button><button class="btn sm bad" data-idel="${i}">✕</button></div>
        <p>${esc(x.q || '')}</p>${x.kind === 'choice' ? `<ul class="evb-opts">${(x.options || []).map((o, k) => `<li class="${k === x.correct ? 'ok' : ''}">${k === x.correct ? '✓' : '○'} ${esc(o)}</li>`).join('')}</ul>` : ''}
        ${x.kind === 'quiz' ? `<small class="muted">Вопросов: ${evbParseQuiz(x.text).length}</small>` : ''}${x.feedback ? `<p class="evb-fb">💬 Обратная связь: ${esc(x.feedback)}</p>` : ''}${x.model ? `<p class="evb-fb">Эталон: ${esc(x.model)}</p>` : ''}${x.criteria ? `<p class="evb-fb">Критерий успеха: ${esc(x.criteria)}</p>` : ''}</div>`; }).join('')}</div>`
      : '<div class="empty">Выберите тип интерактивного элемента выше.</div>'}`;
}
/* Формат мини-теста (понятен без программирования):
   Вопрос?
   + верный вариант
   - неверный вариант
   (пустая строка между вопросами) */
function evbParseQuiz(text) {
  return String(text || '').split(/\n\s*\n/).map(chunk => {
    const lines = chunk.split('\n').map(s => s.trim()).filter(Boolean); if (!lines.length) return null;
    const q = lines[0], opts = lines.slice(1).filter(l => /^[+-]/.test(l)).map(l => ({ t: l.slice(1).trim(), ok: l[0] === '+' }));
    return opts.length >= 2 ? { q, a: opts.map(o => o.t), c: Math.max(0, opts.findIndex(o => o.ok)), e: '' } : null;
  }).filter(Boolean);
}
function evbInterForm(i, kind) {
  const x = i != null ? V.inters[i] : { id: evbId(), kind, q: '', options: ['', '', ''], correct: 0, feedback: '', blockId: (V.blocks.find(b => hasFlag(b, kind === 'reflect' ? 'reflect' : kind === 'task' ? 'task' : 'question')) || V.blocks[V.blocks.length - 1] || {}).id };
  const k = x.kind, tpl = { reflect: ['Что было для вас самым важным в этом видео?', 'Что осталось непонятным?', 'Где вы примените это знание?', 'Как изменилось ваше понимание темы?'] };
  openModal(`${dlgHead(EVB_IKINDS[k][0] + ' ' + EVB_IKINDS[k][1])}<form class="dlg-body" id="iForm" novalidate>
    <div class="field"><label class="f" for="i-block">Где в видео (после блока)</label><select id="i-block">${V.blocks.map(b => `<option value="${b.id}" ${b.id === x.blockId ? 'selected' : ''}>${esc(b.time)} · ${esc(b.t)}</option>`).join('')}</select></div>
    ${k === 'quiz' ? `<div class="field"><label class="f" for="i-q">Название мини-теста</label><input id="i-q" value="${esc(x.q || x("Проверьте себя"))}"></div>
      <div class="field"><label class="f" for="i-text">Вопросы</label><textarea id="i-text" rows="10" placeholder="Вопрос 1?&#10;+ верный ответ&#10;- неверный ответ&#10;- неверный ответ&#10;&#10;Вопрос 2?&#10;- …&#10;+ …">${esc(x.text || '')}</textarea>
      <div class="hint">Первая строка — вопрос, «+» — верный вариант, «−» — неверный. Между вопросами — пустая строка.</div></div>`
    : `<div class="field"><label class="f" for="i-q">${k === 'task' ? 'Формулировка задания' : 'Вопрос'}</label><textarea id="i-q" rows="2">${esc(x.q || '')}</textarea>
      ${k === 'reflect' ? `<div class="chips" style="margin-top:6px">${tpl.reflect.map(t => `<button type="button" class="chip" data-tpl="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}</div>`}
    ${k === 'choice' ? `<div class="field"><label class="f">Варианты ответа (отметьте верный)</label><div id="i-opts">${(x.options || []).map((o, n) => `<div class="evb-opt"><input type="radio" name="i-c" value="${n}" ${n === x.correct ? 'checked' : ''} aria-label="Верный"><input class="i-o" value="${esc(o)}" placeholder="Вариант ${n + 1}"></div>`).join('')}</div><button type="button" class="btn sm" id="i-addopt">+ Вариант</button></div>` : ''}
    ${k === 'open' ? `<div class="field"><label class="f" for="i-model">Эталонный ответ / ключевые мысли</label><textarea id="i-model" rows="2">${esc(x.model || '')}</textarea></div>` : ''}
    ${k === 'task' ? `<div class="field"><label class="f" for="i-crit">Критерий успеха (как обучающийся поймёт, что справился)</label><textarea id="i-crit" rows="2">${esc(x.criteria || '')}</textarea></div>` : ''}
    ${k !== 'reflect' ? `<div class="field"><label class="f" for="i-fb">Обратная связь после ответа</label><textarea id="i-fb" rows="2" placeholder="Почему так? Какая типичная ошибка?">${esc(x.feedback || '')}</textarea></div>` : ''}
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>Отмена</button><button class="btn p" type="submit">Сохранить</button></div></form>`);
  $('iForm').addEventListener('click', e => { const t = e.target.closest('[data-tpl]'); if (t) $('i-q').value = t.dataset.tpl;
    if (e.target.id === 'i-addopt') { const n = $('i-opts').children.length; $('i-opts').insertAdjacentHTML('beforeend', `<div class="evb-opt"><input type="radio" name="i-c" value="${n}" aria-label="Верный"><input class="i-o" placeholder="Вариант ${n + 1}"></div>`); } });
  $('iForm').onsubmit = e => {
    e.preventDefault(); const nx = Object.assign({}, x, { blockId: $('i-block').value, q: ($('i-q').value || '').trim() });
    if (k === 'choice') { const all = [...document.querySelectorAll('#i-opts .evb-opt')].map(d => ({ t: d.querySelector('.i-o').value.trim(), c: d.querySelector('input[type=radio]').checked })).filter(o => o.t);
      if (all.length < 2) return toast('Нужно минимум 2 варианта'); nx.options = all.map(o => o.t); nx.correct = Math.max(0, all.findIndex(o => o.c)); }
    if (k === 'quiz') { nx.text = $('i-text').value; if (!evbParseQuiz(nx.text).length) return toast('Добавьте хотя бы один вопрос в указанном формате'); }
    if ($('i-model')) nx.model = $('i-model').value.trim(); if ($('i-crit')) nx.criteria = $('i-crit').value.trim(); if ($('i-fb')) nx.feedback = $('i-fb').value.trim();
    if (!nx.q && k !== 'quiz') return $('i-q').focus();
    if (i != null) V.inters[i] = nx; else V.inters.push(nx);
    vidPersist(); closeModal(); evbRender(); toast('Интерактивный элемент сохранён');
  };
}

/* Раздел 7. Педагогическая экспертиза — 10 критериев.
   Важно: оформление (цвета, шрифты, анимации ради красоты) НЕ учитывается. */
const evbStems = s => [...new Set(String(s || '').toLowerCase().replace(/ё/g, 'е').match(/[a-zа-я]{5,}/g) || [])].map(w => w.slice(0, 5))
  .filter(w => !['котор', 'други', 'можно', 'после', 'перед', 'чтобы', 'этого', 'будет', 'долже', 'обуча', 'сможе', 'понят', 'знать', 'уметь'].includes(w));
const RESULT_VERBS = /(смож|рассчит|вычисл|объясн|назов|постро|определ|сравн|найд|реш|примен|составит|создаст|выполн|разработ|оцен|докаж|классифиц|различ|покаж|напиш|соберёт|соберет|настро|прогноз|анализ|опиш)/i;
const VAGUE = /(познаком|изуч|узна(ть|ет) о|ознаком|рассмотр|получ(ить|ит) представлени)/i;
function evbExpertise() {
  const B = V.blocks, I = V.inters, A = evbAud(V.aud), filled = k => B.filter(b => b[k] && b[k].trim() && !/^…$|…$/.test(b[k].trim())).length;
  const any = f => B.some(b => hasFlag(b, f)), txtAll = B.map(b => [b.desc, b.txt, b.scr, b.vis].join(' ')).join(' ');
  // 2. соответствие содержания цели: ключевые слова цели и темы встречаются в блоках
  const keys = evbStems(V.goal + ' ' + V.topic), body = txtAll.toLowerCase().replace(/ё/g, 'е'), hit = keys.filter(k => body.includes(k));
  const cover = keys.length ? hit.length / keys.length : 0;
  // 3. сложность: длительность, предварительные знания, длина фраз диктора
  const words = (B.map(b => b.txt).join(' ').match(/[A-Za-zА-Яа-яЁё]+/g) || []), sentences = Math.max(1, (B.map(b => b.txt).join(' ').match(/[.!?…]+/g) || []).length);
  const avgSent = words.length / sentences, maxSent = A[2] === 'school' ? 18 : 26, durOk = (+V.dur || 0) <= A[3];
  // 4. логика: начало с проблемы/цели, завершение выводом/рефлексией/заданием, время по порядку
  const tsec = t => { const m = String(t || '').match(/^(\d+):(\d{1,2})$/); return m ? +m[1] * 60 + +m[2] : null; };
  const times = B.map(b => tsec(b.time)), ordered = times.every((t, i) => t == null || i === 0 || times[i - 1] == null || t >= times[i - 1]);
  const logic = B.length >= 4 && B.slice(0, 2).some(b => hasFlag(b, 'start') || hasFlag(b, 'goal')) && B.slice(-2).some(b => hasFlag(b, 'end') || hasFlag(b, 'task') || hasFlag(b, 'reflect')) && ordered;
  const actions = I.length + B.filter(b => b.act && b.act.trim()).length;
  const fbInter = I.some(x => x.feedback || x.kind === 'quiz' || x.model);
  const checkTool = I.some(x => ['choice', 'quiz', 'task', 'open'].includes(x.kind)) || any('task') || any('question');
  const C = [
    { n: 'Сформулирована ли образовательная цель', ok: (V.goal || '').trim().length >= 15 && !VAGUE.test(V.goal), why: !V.goal ? 'Цель не указана.' : VAGUE.test(V.goal) ? 'Цель описывает процесс («познакомиться», «изучить»), а не результат обучения.' : 'Цель слишком короткая.', fix: 'Сформулируйте: «Обучающийся поймёт… / сможет…». Раздел «Основа».', go: 'base' },
    { n: 'Соответствует ли содержание цели', ok: B.length > 0 && cover >= 0.5 && filled('desc') >= B.length / 2, why: !B.length ? 'Нет каркаса.' : `Ключевые слова цели встречаются в содержании блоков на ${Math.round(cover * 100)}%.`, fix: 'Проверьте, что каждый блок работает на цель; уберите «интересные, но лишние» фрагменты. Оценка по ключевым словам — проверьте смысл сами.', go: 'frame' },
    { n: 'Соответствует ли уровень сложности аудитории', ok: !!V.pre.trim() && durOk && avgSent <= maxSent, why: [!V.pre.trim() && 'не указаны предварительные знания', !durOk && `длительность ${V.dur} мин больше рекомендуемых ${A[3]} мин`, avgSent > maxSent && `в среднем ${Math.round(avgSent)} слов в фразе диктора (рекомендуется до ${maxSent})`].filter(Boolean).join('; ') || 'Параметры соответствуют аудитории.', fix: 'Опирайтесь на то, что аудитория уже знает; сокращайте фразы; разбейте длинное видео на серию.', go: 'base' },
    { n: 'Есть ли логическая структура', ok: logic, why: B.length < 4 ? 'Меньше четырёх блоков.' : !ordered ? 'Время блоков идёт не по порядку.' : 'Видео должно начинаться с проблемы/цели и заканчиваться выводом, заданием или рефлексией.', fix: 'Восстановите последовательность каркаса или нажмите «Распределить время».', go: 'frame' },
    { n: 'Есть ли визуализация', ok: any('visual') || filled('vis') >= Math.ceil(B.length / 3), why: 'Нет блока визуализации, а визуальный материал описан менее чем у трети блоков.', fix: 'Добавьте схему, график или анимацию, которые объясняют суть (не декоративные).', add: 'Визуализация' },
    { n: 'Есть ли активное действие обучающегося', ok: any('action') || I.length > 0 || filled('act') >= Math.ceil(B.length / 2), why: 'Обучающийся только смотрит: нет пауз, вопросов и заданий.', fix: 'Добавьте момент, где обучающийся отвечает, повторяет или выполняет сам.', add: 'Действие обучающегося' },
    { n: 'Есть ли обратная связь', ok: any('feedback') || fbInter, why: 'После вопросов и заданий обучающийся не узнаёт, верно ли он ответил и почему.', fix: 'Добавьте блок «Обратная связь» / «Типичная ошибка» или пояснения к вопросам.', add: 'Обратная связь' },
    { n: 'Есть ли самостоятельное задание', ok: any('task') || I.some(x => x.kind === 'task'), why: 'Нет задания для самостоятельного применения.', fix: 'Добавьте практическое задание с критерием успеха.', add: 'Самостоятельное задание' },
    { n: 'Есть ли рефлексия', ok: any('reflect') || I.some(x => x.kind === 'reflect'), why: 'Обучающийся не осмысливает своё понимание.', fix: 'Добавьте рефлексивный вопрос: что понял, что осталось непонятным, где применит.', add: 'Рефлексия' },
    { n: 'Можно ли проверить достижение результата', ok: RESULT_VERBS.test(V.res || '') && checkTool, why: !V.res ? 'Результат обучения не указан.' : !RESULT_VERBS.test(V.res) ? 'Результат не сформулирован через наблюдаемое действие (рассчитает, объяснит, построит…).' : 'Нет вопроса, теста или задания, которые проверяют результат.', fix: 'Сформулируйте измеримый результат и добавьте мини-тест или задание, которое его проверяет.', go: 'inter' }
  ];
  V.exp = C.map(c => c.ok); V.expDone = true; vidPersist();
  return C;
}
function evbExpView() {
  const C = evbExpertise(), ok = C.filter(c => c.ok).length;
  return `<h2>Педагогическая экспертиза</h2>
    <div class="notice" style="margin-bottom:14px">⚖️ Экспертиза оценивает только педагогическое качество: цель, логику, действие обучающегося, обратную связь, проверяемость результата. <b>Красота оформления не считается признаком качества</b> и в оценке не участвует.</div>
    <div class="row tight" style="margin-bottom:12px"><button class="btn p" data-evb="exp">🔍 Педагогическая экспертиза</button><span class="muted" style="align-self:center">Проверка выполняется заново при каждом нажатии.</span></div>
    <div class="score"><b>${ok}/10</b><div class="bar"><i style="width:${ok * 10}%"></i></div><span class="muted">${ok === 10 ? 'Видео педагогически выстроено' : ok >= 7 ? 'Хорошая основа, есть что доработать' : 'Требуется доработка'}</span></div>
    <ol class="evb-exp">${C.map((c, i) => `<li class="${c.ok ? 'y' : 'n'}"><span class="evb-st">${c.ok ? '✓' : '⚠'}</span><div><b>${i + 1}. ${c.n}</b><div class="${c.ok ? 'ok' : 'warn'}">${c.ok ? '✓ соответствует' : '⚠ требует доработки'}</div>
      ${c.ok ? '' : `<small>${esc(c.why)}</small><small><b>Рекомендация:</b> ${esc(c.fix)}</small>${c.add ? `<button class="btn sm" data-fixadd="${esc(c.add)}">＋ Добавить блок «${esc(c.add)}»</button>` : ''}${c.go ? `<button class="btn sm" data-tab="${c.go}">Перейти к разделу</button>` : ''}`}</div></li>`).join('')}</ol>`;
}

/* Раздел 8. Предпросмотр — итоговая структура видео */
function evbPreviewView() {
  const T = evbType(V.type), A = evbAud(V.aud), acts = V.blocks.filter(b => b.act && b.act.trim()).length;
  const dl2 = (k, v) => `<div><small>${k}</small><b>${v}</b></div>`;
  return `<h2>Предпросмотр</h2><p class="muted">Итоговая структура образовательного видео. Акцент — на цели и действиях обучающегося.</p>
    <article class="evb-prev">
      <header><div class="eyebrow">${T.icon} ${esc(T.name)}</div><h2>${esc(V.topic) || 'Тема не указана'}</h2>
        <div class="evb-pgrid">${dl2('Аудитория', esc(A[1]))}${dl2('Длительность', esc(V.dur) + ' мин')}${dl2('Интерактивность', EVB_INTER[V.inter][0] + ` · ${V.inters.length} элем.`)}${dl2('ИИ / вайбкодинг', (V.ai ? 'да' : 'нет') + ' / ' + (V.vc ? 'да' : 'нет'))}</div>
        <div class="evb-pgoal"><div><small>🎯 Образовательная цель</small><p>${esc(V.goal) || '—'}</p></div><div><small>✅ Планируемый результат</small><p>${esc(V.res) || '—'}</p></div></div>
        ${V.pre ? `<p class="muted"><b>Опирается на:</b> ${esc(V.pre)}</p>` : ''}</header>
      <ol class="evb-tl">${V.blocks.map(b => `<li><time>${esc(b.time)}</time><div><b>${esc(b.t)}</b>${b.desc ? `<p>${esc(b.desc)}</p>` : ''}${b.txt ? `<p class="evb-voice">🎙 ${esc(b.txt)}</p>` : ''}
        ${b.ai ? `<div class="evb-aiclip"><video src="${esc(b.ai.url)}" controls playsinline preload="metadata"></video><small>🤖 Клип создан ИИ (${esc(b.ai.model)})</small></div>` : ''}
        ${b.act ? `<p class="evb-act">🎯 Обучающийся: ${esc(b.act)}</p>` : ''}
        ${V.inters.filter(x => x.blockId === b.id).map(x => `<div class="evb-pi">${EVB_IKINDS[x.kind][0]} <b>${EVB_IKINDS[x.kind][1]}:</b> ${esc(x.q || '')}${x.kind === 'choice' ? `<ul>${x.options.map((o, k) => `<li>${k === x.correct ? '✓' : '○'} ${esc(o)}</li>`).join('')}</ul>` : ''}${x.kind === 'quiz' ? ` (${evbParseQuiz(x.text).length} вопр.)` : ''}</div>`).join('')}</div></li>`).join('') || '<li><div class="muted">Каркас не создан</div></li>'}</ol>
      ${V.vc && V.vcCfg && V.vcCfg.generated ? `<p class="evb-pi">🧩 Интерактивный компонент: <b>${EVB_VC[V.vcType][1]}</b></p>` : ''}
      <footer class="evb-pstats"><span>Блоков: <b>${V.blocks.length}</b></span><span>С действием обучающегося: <b>${acts}</b></span><span>Интерактивных элементов: <b>${V.inters.length}</b></span>${V.exp ? `<span>Экспертиза: <b>${V.exp.filter(Boolean).length}/10</b></span>` : ''}</footer>
    </article>`;
}

/* Раздел 9. Экспорт */
function evbExportView() {
  const item = (ic, t, d, btns) => `<div class="evb-exp-item"><span class="ico">${ic}</span><div><b>${t}</b><small class="muted">${d}</small></div><div class="row tight">${btns}</div></div>`;
  return `<h2>Экспорт</h2><p class="muted">Файлы открываются в любом редакторе. HTML-файлы можно распечатать или сохранить в PDF из браузера.</p>
    ${item('🎬', 'Сценарий', 'Блоки с текстом диктора, действиями обучающегося и интерактивными элементами.', `<button class="btn sm" data-ex="script:md">.md</button><button class="btn sm" data-ex="script:html">.html</button><button class="btn sm" data-ex="script:txt">.txt</button>`)}
    ${item('🗂️', 'Раскадровка', 'Таблица: Время | Голос/текст | Что на экране | Действие обучающегося | Визуальный материал.', `<button class="btn sm" data-ex="sb:csv">.csv (Excel)</button><button class="btn sm" data-ex="sb:html">.html</button>`)}
    ${item('📐', 'Педагогический шаблон', 'Основа, каркас с назначением блоков, интерактивность, результаты экспертизы' + (V.ai ? ', промпты для ИИ' : '') + '.', `<button class="btn sm" data-ex="tpl:md">.md</button><button class="btn sm" data-ex="tpl:html">.html</button>`)}
    ${item('🧩', 'Техническое задание для интерактивного компонента', 'ТЗ для AI-кодера и готовый автономный HTML-компонент.', `<button class="btn sm" data-ex="spec:md">ТЗ .md</button><button class="btn sm" data-ex="comp:html">Компонент .html</button>`)}
    ${item('🎞', 'Видео-черновик (аниматик)', 'Бесплатно и без ИИ: раскадровка превращается в видео прямо в браузере — темп, логика, места действий обучающегося.', `<button class="btn sm" data-evb="animatic">Собрать видео</button>`)}
    ${item('🕹️', x("Интерактивное видео"), 'Готовое видео (YouTube или файл) + остановки с вопросами из раздела «Интерактивность» — публикация в каталог.', `<button class="btn sm" data-evb="publish">Опубликовать</button>`)}
    <div class="evb-make"><button class="btn p" data-evb="catalog">📚 Сохранить в каталог ЦОР</button><button class="btn" data-evb="json">⬇ Проект (.json)</button><label class="btn">⬆ Открыть проект<input type="file" accept=".json,application/json" data-evb="import" hidden></label></div>`;
}

/* ---------- 7. Вайбкодинг: ТЗ и генерация автономного HTML-компонента ---------- */
/* Значения по умолчанию для настроек каждого компонента (берутся из проекта, где возможно) */
function vcDefaults(type) {
  const topic = V.topic || 'Тема';
  if (type === 'test') {
    const fromQuiz = V.inters.filter(x => x.kind === 'quiz').map(x => x.text).join('\n\n');
    const fromChoice = V.inters.filter(x => x.kind === 'choice').map(x => [x.q, ...x.options.map((o, k) => (k === x.correct ? '+ ' : '- ') + o)].join('\n')).join('\n\n');
    return { title: `${x('Проверьте себя')}: ${topic}`, text: [fromChoice, fromQuiz].filter(Boolean).join('\n\n') || `Вопрос 1 по теме «${topic}»?\n+ верный ответ\n- неверный ответ\n- неверный ответ\n\nВопрос 2?\n- неверный ответ\n+ верный ответ\n- неверный ответ` };
  }
  if (type === 'calc') return { title: 'Калькулятор: закон Ома', vars: 'U | Напряжение, В | 12\nR | Сопротивление, Ом | 4', formula: 'U / R', result: 'Сила тока I', unit: 'А', note: 'I = U / R' };
  if (type === 'sim') return { title: 'Симулятор: парабола y = a·x² + b·x + c', formula: 'a*x^2 + b*x + c', params: 'a | 1 | -3 | 3\nb | 0 | -5 | 5\nc | 0 | -5 | 5', xmin: -5, xmax: 5, question: 'Как коэффициент a влияет на ширину и направление ветвей?' };
  if (type === 'viz') return { title: `Данные по теме «${topic}»`, data: 'Категория А | 42\nКатегория Б | 28\nКатегория В | 18\nКатегория Г | 12', unit: '%' };
  if (type === 'scheme') return { title: `Схема: ${topic}`, nodes: (V.type === 'animation' && V.chain.some(c => c.o)) ? V.chain.filter(c => c.o).map(c => `${c.o} | ${c.a} → ${c.c}`).join('\n') : V.blocks.slice(0, 6).map(b => `${b.t} | ${b.desc}`).join('\n') || 'Этап 1 | Описание\nЭтап 2 | Описание\nЭтап 3 | Описание' };
  return { title: `Тренажёр: ${topic}`, cards: `2 + 2 · 2 | 6\nСтолица Казахстана | Астана\n5² | 25` };
}
const VC_FIELDS = {   // поля настройки: [ключ, подпись, тип, подсказка]
  test: [['title', 'Заголовок', 'input'], ['text', 'Вопросы', 'area', 'Вопрос, затем «+ верный» и «- неверный» варианты; между вопросами — пустая строка.']],
  calc: [['title', 'Заголовок', 'input'], ['vars', 'Входные величины', 'area', 'Каждая строка: имя | подпись | значение по умолчанию'], ['formula', 'Формула', 'input', 'Используйте имена величин: U / R, a*h/2, m*9.8, sqrt(a^2+b^2)'], ['result', 'Что вычисляем', 'input'], ['unit', 'Единица результата', 'input'], ['note', 'Пояснение (формула словами)', 'input']],
  sim: [['title', 'Заголовок', 'input'], ['formula', 'Функция y(x)', 'input', 'Например: a*x^2 + b*x + c, a*sin(b*x), k*x + b'], ['params', 'Параметры', 'area', 'Каждая строка: имя | значение | минимум | максимум'], ['xmin', 'x от', 'input'], ['xmax', 'x до', 'input'], ['question', 'Вопрос для исследования', 'input']],
  viz: [['title', 'Заголовок', 'input'], ['data', 'Данные', 'area', 'Каждая строка: подпись | число'], ['unit', 'Единица', 'input']],
  scheme: [['title', 'Заголовок', 'input'], ['nodes', 'Узлы схемы по порядку', 'area', 'Каждая строка: название узла | пояснение (появится по клику)']],
  trainer: [['title', 'Заголовок', 'input'], ['cards', x("Задания"), 'area', 'Каждая строка: задание | правильный ответ']]
};
function evbVcView() {
  const t = V.vcType, cfg = Object.assign(vcDefaults(t), (V.vcCfg && V.vcCfg[t]) || {});
  return `<h2>Вайбкодинг-компонент</h2><p class="muted">Интерактивный веб-компонент для паузы в видео: обучающийся не только смотрит, но и действует. ${V.vc ? '' : '<b>В основе вайбкодинг не отмечен</b> — компонент всё равно можно создать.'}</p>
    <div class="evb-ikinds">${Object.entries(EVB_VC).map(([k, [ic, l]]) => `<button class="evb-ik ${k === t ? 'on' : ''}" data-vc="${k}"><span>${ic}</span><b>${l}</b></button>`).join('')}</div>
    <div class="evb-grid2"><div class="evb-card"><h3>Настройка компонента</h3><form id="vcForm">${VC_FIELDS[t].map(([k, l, ty, h]) => `<div class="field"><label class="f" for="vc-${k}">${l}</label>${ty === 'area' ? `<textarea id="vc-${k}" data-vck="${k}" rows="6" spellcheck="false">${esc(cfg[k])}</textarea>` : `<input id="vc-${k}" data-vck="${k}" value="${esc(cfg[k])}">`}${h ? `<div class="hint">${h}</div>` : ''}</div>`).join('')}</form>
      <div class="row tight"><button class="btn p" data-evb="vcgen">⚙ Сгенерировать HTML-компонент</button><button class="btn" data-evb="vcdl">⬇ Скачать .html</button><button class="btn" data-evb="vccopy">📋 Код</button></div></div>
      <div class="evb-card"><h3>Предпросмотр компонента</h3><div class="evb-vcframe"><iframe id="vcPrev" title="Предпросмотр компонента" sandbox="allow-scripts"></iframe></div><small class="muted">Компонент — один автономный файл: работает без интернета и без установки программ. Его можно встроить в LMS, сайт или показать на паузе видео.</small></div></div>
    <div class="evb-card"><div class="row tight" style="justify-content:space-between;align-items:center"><h3 style="margin:0">Техническое задание для AI-кодера</h3><div class="row tight"><button class="btn sm" data-evb="speccopy">📋 Скопировать ТЗ</button><button class="btn sm" data-ex="spec:md">⬇ .md</button></div></div>
      <pre class="out evb-spec">${esc(evbSpec())}</pre></div>`;
}
function vcCfg() { const t = V.vcType; return Object.assign(vcDefaults(t), (V.vcCfg && V.vcCfg[t]) || {}); }
function evbVcPreview() { const f = $('vcPrev'); if (f) f.srcdoc = vcBuild(V.vcType, vcCfg()); }

/* ТЗ для AI-кодера (можно отдать ChatGPT, Claude и т. п.) */
function evbSpec() {
  const t = V.vcType, cfg = vcCfg(), T = evbType(V.type), A = evbAud(V.aud), place = V.blocks.find(b => hasFlag(b, 'action') || hasFlag(b, 'question'));
  const FR = { test: ['вопросы с вариантами ответа, один верный', 'после ответа — мгновенная обратная связь: верно/неверно и пояснение', 'итог: число верных ответов и рекомендация, что повторить', 'кнопка «Пройти заново»'],
    calc: ['поля ввода для каждой величины с подписью и единицами', 'проверка ввода: пустые и нечисловые значения подсвечиваются с подсказкой', 'расчёт по формуле и показ подстановки значений', 'пример значений по умолчанию'],
    sim: ['ползунки параметров с подписями и текущими значениями', 'график функции перерисовывается в реальном времени', 'вопрос для исследования и подсказка после 3 изменений параметров', 'кнопка «Сброс»'],
    viz: ['диаграмма по данным: столбчатая, линейная и круговая с переключением', 'подписи значений и доля в процентах', 'таблица данных под диаграммой (доступность)', 'вопрос для анализа данных'],
    scheme: ['узлы схемы в логическом порядке со стрелками', 'клик по узлу показывает пояснение', 'режим «Пошагово»: узлы открываются по очереди', 'режим «Проверь себя»: обучающийся восстанавливает порядок узлов'],
    trainer: ['серия коротких заданий в случайном порядке', 'ввод ответа и проверка без учёта регистра и лишних пробелов', 'счётчик верных ответов и серия подряд', 'показ правильного ответа после двух ошибок'] }[t];
  return `ТЕХНИЧЕСКОЕ ЗАДАНИЕ ДЛЯ AI-КОДЕРА
Компонент: ${EVB_VC[t][1]} — «${cfg.title}»

1. Педагогический контекст
• Вид видео: ${T.name}
• Тема: ${V.topic || '—'}
• Целевая аудитория: ${A[1]}
• Предварительные знания: ${V.pre || '—'}
• Образовательная цель: ${V.goal || '—'}
• Планируемый результат: ${V.res || '—'}
• Место в видео: ${place ? `пауза после блока «${place.t}» (${place.time})` : 'пауза после объяснения'}
• Назначение компонента: обучающийся выполняет активное действие и получает обратную связь, а не просто смотрит.

2. Функциональные требования
${FR.map(s => '• ' + s).join('\n')}

3. Педагогические требования
• Каждое действие обучающегося получает понятную обратную связь.
• Ошибка объясняется (почему неверно, что повторить), а не только отмечается.
• Интерфейс не отвлекает от содержания: никаких декоративных анимаций ради эффекта.
• Язык интерфейса — русский, формулировки понятны аудитории «${A[1]}».

4. Технические требования
• Один автономный файл .html: HTML5 + CSS3 + чистый JavaScript, без библиотек и внешних ссылок, без сервера.
• Работает офлайн, в браузерах Chrome, Edge, Firefox, Safari последних версий.
• Адаптивная вёрстка: компьютер и планшет (от 768 px), корректно на телефоне.
• Доступность: управление с клавиатуры, видимый фокус, контраст текста не ниже 4.5:1, подписи у полей.
• Код структурирован, с комментариями на русском в ключевых местах — понятен начинающему разработчику.
• Без eval() и без отправки данных куда-либо.

5. Данные компонента
${VC_FIELDS[t].map(([k, l]) => `${l}:\n${String(cfg[k] == null ? '' : cfg[k]).split('\n').map(s => '  ' + s).join('\n')}`).join('\n')}

6. Критерии приёмки
• Все функции из п. 2 работают; при некорректном вводе выводится подсказка, а не ошибка.
• Файл открывается двойным щелчком без интернета.
• Обучающийся может выполнить действие и понять, справился ли он.`;
}

/* --- Генераторы автономных компонентов. Каждый возвращает полный HTML-документ. --- */
const VC_CSS = `*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1b2430;background:#fff}
main{max-width:760px;margin:0 auto;padding:24px 18px}h1{font:700 1.45rem Georgia,serif;margin:0 0 4px}p.sub{color:#5f6b78;margin:0 0 18px}
button{font:inherit;cursor:pointer;border:1px solid #c9cfdb;background:#fff;border-radius:10px;padding:9px 16px}button.p{background:#3550b8;border-color:#3550b8;color:#fff}
button:focus-visible,input:focus-visible{outline:3px solid #9fb1ef;outline-offset:2px}input{font:inherit;padding:9px 12px;border:1px solid #c9cfdb;border-radius:10px}
.card{border:1px solid #e3e6ec;border-radius:14px;padding:16px;margin-bottom:12px}.ok{color:#1f7a3d}.bad{color:#b4232f}.muted{color:#5f6b78}`;
const vcEsc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const vcPage = (title, html, js) => `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${vcEsc(title)}</title>
<!-- Автономный интерактивный компонент. Создан в EduVideo Builder (EduHub Studio).
     Работает без интернета и без установки программ: откройте файл в браузере. -->
<style>${VC_CSS}</style></head><body><main>
${html}
</main>
<script>
${js}
<\/script></body></html>`;
/* Безопасный вычислитель формул для калькулятора и симулятора (без eval).
   Поддерживает + − * / ^, скобки, функции sin cos tan sqrt abs ln log exp, константы pi и e, имена величин. */
const VC_PARSER = `function compile(src){
  var s=String(src).replace(/\\s+/g,''),i=0;
  var F={sin:Math.sin,cos:Math.cos,tan:Math.tan,sqrt:Math.sqrt,abs:Math.abs,ln:Math.log,log:Math.log10,exp:Math.exp};
  function err(m){throw new Error(m||'Ошибка в формуле')}
  // bin() создаёт отдельное замыкание для каждой операции (иначе цепочка a+b+c ссылалась бы сама на себя)
  function bin(a,b,op){return function(v){return op(a(v),b(v))}}
  function expr(){var f=term();for(;;){if(s[i]==='+'){i++;f=bin(f,term(),function(x,y){return x+y})}else if(s[i]==='-'){i++;f=bin(f,term(),function(x,y){return x-y})}else return f}}
  function term(){var f=unary();for(;;){if(s[i]==='*'){i++;f=bin(f,unary(),function(x,y){return x*y})}else if(s[i]==='/'){i++;f=bin(f,unary(),function(x,y){return x/y})}else return f}}
  function unary(){if(s[i]==='-'){i++;var a=unary();return function(v){return -a(v)}}if(s[i]==='+'){i++;return unary()}return power()}
  function power(){var b=atom();if(s[i]==='^'){i++;var e=unary();return function(v){return Math.pow(b(v),e(v))}}return b}
  function atom(){var m=s.slice(i).match(/^(\\d+\\.?\\d*|\\.\\d+)/);if(m){i+=m[0].length;var n=+m[0];return function(){return n}}
    if(s[i]==='('){i++;var f=expr();if(s[i]!==')')err('Не хватает скобки');i++;return f}
    var w=s.slice(i).match(/^[A-Za-zА-Яа-я_][A-Za-zА-Яа-я_0-9]*/);if(!w)err('Неожиданный символ: '+(s[i]||'конец'));i+=w[0].length;var name=w[0];
    if(F[name]&&s[i]==='('){i++;var g=expr();if(s[i]!==')')err('Не хватает скобки');i++;var fn=F[name];return function(v){return fn(g(v))}}
    if(name==='pi')return function(){return Math.PI};if(name==='e')return function(){return Math.E};
    return function(v){if(!(name in v))err('Неизвестная величина: '+name);return v[name]}}
  var f=expr();if(i<s.length)err('Лишний символ: '+s[i]);return f}`;
const vcLines = (s, n) => String(s || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p[0] && p.length >= n);
const VC_GEN = {
  /* Интерактивный тест: вопросы с вариантами, обратная связь, итог */
  test(c) {
    const qs = evbParseQuiz(c.text);
    return vcPage(c.title, `<h1>${vcEsc(c.title)}</h1><p class="sub">Выберите ответ — сразу увидите, верно ли и почему.</p><div id="quiz"></div><div id="total" class="card" hidden></div>`,
      `// Данные теста: q — вопрос, a — варианты, c — номер верного
var QUESTIONS = ${JSON.stringify(qs)};
var answered = 0, correct = 0;
var box = document.getElementById('quiz');
QUESTIONS.forEach(function (q, n) {
  var card = document.createElement('div'); card.className = 'card';
  card.innerHTML = '<p><b>' + (n + 1) + '. ' + esc(q.q) + '</b></p>';
  q.a.forEach(function (text, k) {
    var b = document.createElement('button'); b.textContent = text; b.style.cssText = 'display:block;width:100%;text-align:left;margin:6px 0';
    b.onclick = function () {                         // ответ на вопрос
      if (card.dataset.done) return; card.dataset.done = 1; answered++;
      var ok = k === q.c; if (ok) correct++;
      card.querySelectorAll('button').forEach(function (x, j) { x.disabled = true; if (j === q.c) x.style.borderColor = '#1f7a3d'; });
      b.style.background = ok ? '#e8f5ec' : '#fdecee';
      var fb = document.createElement('p'); fb.className = ok ? 'ok' : 'bad';
      fb.textContent = ok ? '✓ Верно!' : '✗ Неверно. Правильный ответ: ' + q.a[q.c] + '. Вернитесь к этому фрагменту видео.';
      card.appendChild(fb); if (answered === QUESTIONS.length) showTotal();
    };
    card.appendChild(b);
  });
  box.appendChild(card);
});
function showTotal() {                                // итог теста
  var t = document.getElementById('total'), p = Math.round(correct / QUESTIONS.length * 100);
  t.hidden = false; t.innerHTML = '<b>Результат: ' + correct + ' из ' + QUESTIONS.length + ' (' + p + '%)</b><p>' + (p >= 80 ? 'Отлично, материал понят.' : 'Пересмотрите видео и пройдите тест ещё раз.') + '</p><button class="p" onclick="location.reload()">Пройти заново</button>';
}
function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }`);
  },
  /* Калькулятор по формуле с проверкой ввода */
  calc(c) {
    const vars = vcLines(c.vars, 2).map(p => ({ n: p[0], l: p[1] || p[0], v: p[2] || '' }));
    return vcPage(c.title, `<h1>${vcEsc(c.title)}</h1><p class="sub">${vcEsc(c.note || '')}</p><div class="card" id="form"></div>
<button class="p" id="go">Вычислить</button><div class="card" id="out" style="margin-top:12px" aria-live="polite">Введите значения и нажмите «Вычислить».</div>`,
      `${VC_PARSER}
var VARS = ${JSON.stringify(vars)}, FORMULA = ${JSON.stringify(c.formula || '')}, RESULT = ${JSON.stringify(c.result || 'Результат')}, UNIT = ${JSON.stringify(c.unit || '')};
var f = compile(FORMULA), form = document.getElementById('form');
VARS.forEach(function (v) {                            // поля ввода для каждой величины
  form.insertAdjacentHTML('beforeend', '<p><label>' + v.l + ' (' + v.n + ')<br><input id="v_' + v.n + '" inputmode="decimal" value="' + v.v + '"></label></p>');
});
document.getElementById('go').onclick = function () {
  var vals = {}, bad = [];
  VARS.forEach(function (v) { var el = document.getElementById('v_' + v.n), x = parseFloat(el.value.replace(',', '.'));
    el.style.borderColor = isFinite(x) ? '' : '#b4232f'; if (!isFinite(x)) bad.push(v.l); vals[v.n] = x; });
  var out = document.getElementById('out');
  if (bad.length) { out.innerHTML = '<span class="bad">Проверьте значения: ' + bad.join(', ') + '</span>'; return; }
  var r = f(vals);                                       // вычисление по формуле
  var subst = FORMULA.replace(/[A-Za-zА-Яа-я_]+/g, function (w) { return w in vals ? vals[w] : w; });
  out.innerHTML = isFinite(r) ? '<b>' + RESULT + ' = ' + (+r.toFixed(4)) + ' ' + UNIT + '</b><p class="muted">Подстановка: ' + FORMULA + ' = ' + subst + '</p>' : '<span class="bad">Результат не определён (например, деление на ноль).</span>';
};`);
  },
  /* Симулятор: график функции с ползунками параметров */
  sim(c) {
    const ps = vcLines(c.params, 4).map(p => ({ n: p[0], v: +p[1] || 0, min: +p[2], max: +p[3] }));
    return vcPage(c.title, `<h1>${vcEsc(c.title)}</h1><p class="sub">Меняйте параметры и наблюдайте, как меняется график.</p>
<canvas id="cv" width="700" height="380" style="width:100%;border:1px solid #e3e6ec;border-radius:14px"></canvas><div class="card" id="ctl"></div>
<div class="card"><b>Вопрос для исследования:</b> ${vcEsc(c.question || '')}<p id="hint" class="muted" hidden>Подсказка: меняйте один параметр, оставляя остальные неизменными, и сравнивайте графики.</p></div><button id="reset">Сброс</button>`,
      `${VC_PARSER}
var PARAMS = ${JSON.stringify(ps)}, f = compile(${JSON.stringify(c.formula || 'x')}), XMIN = ${+c.xmin || -5}, XMAX = ${+c.xmax || 5}, moves = 0;
var cv = document.getElementById('cv'), g = cv.getContext('2d'), ctl = document.getElementById('ctl');
PARAMS.forEach(function (p) {                          // ползунок для каждого параметра
  ctl.insertAdjacentHTML('beforeend', '<p><label>' + p.n + ' = <b id="o_' + p.n + '">' + p.v + '</b><br><input type="range" id="p_' + p.n + '" min="' + p.min + '" max="' + p.max + '" step="' + ((p.max - p.min) / 100) + '" value="' + p.v + '" style="width:100%"></label></p>');
  document.getElementById('p_' + p.n).oninput = function (e) { document.getElementById('o_' + p.n).textContent = (+e.target.value).toFixed(2); if (++moves === 3) document.getElementById('hint').hidden = false; draw(); };
});
document.getElementById('reset').onclick = function () { PARAMS.forEach(function (p) { document.getElementById('p_' + p.n).value = p.v; document.getElementById('o_' + p.n).textContent = p.v; }); draw(); };
function draw() {                                     // перерисовка графика
  var v = {}; PARAMS.forEach(function (p) { v[p.n] = +document.getElementById('p_' + p.n).value; });
  var W = cv.width, H = cv.height, pts = [], ymin = Infinity, ymax = -Infinity;
  for (var i = 0; i <= 300; i++) { var x = XMIN + (XMAX - XMIN) * i / 300; v.x = x; var y = f(v); if (isFinite(y)) { pts.push([x, y]); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); } }
  if (ymin === ymax) { ymin -= 1; ymax += 1; } var pad = (ymax - ymin) * 0.1; ymin -= pad; ymax += pad; ymin = Math.min(ymin, -1); ymax = Math.max(ymax, 1);
  var X = function (x) { return (x - XMIN) / (XMAX - XMIN) * W; }, Y = function (y) { return H - (y - ymin) / (ymax - ymin) * H; };
  g.clearRect(0, 0, W, H); g.strokeStyle = '#d6dbe4'; g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(W, Y(0)); g.moveTo(X(0), 0); g.lineTo(X(0), H); g.stroke();
  g.fillStyle = '#5f6b78'; g.font = '12px sans-serif'; g.fillText('x', W - 12, Y(0) - 6); g.fillText('y', X(0) + 6, 12);
  g.strokeStyle = '#3550b8'; g.lineWidth = 3; g.beginPath(); pts.forEach(function (p, k) { k ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])); }); g.stroke(); g.lineWidth = 1;
}
draw();`);
  },
  /* Визуализация данных: столбцы, линия, круг */
  viz(c) {
    const data = vcLines(c.data, 2).map(p => ({ l: p[0], v: parseFloat(String(p[1]).replace(',', '.')) || 0 }));
    return vcPage(c.title, `<h1>${vcEsc(c.title)}</h1><p class="sub">Переключайте вид диаграммы и сравнивайте данные.</p>
<p><button class="p" data-k="bar">Столбцы</button> <button data-k="line">Линия</button> <button data-k="pie">Круг</button></p>
<canvas id="cv" width="700" height="360" style="width:100%;border:1px solid #e3e6ec;border-radius:14px"></canvas>
<table id="tb" style="width:100%;border-collapse:collapse;margin-top:12px"></table>
<div class="card" style="margin-top:12px"><b>Вопрос:</b> какая категория самая большая и во сколько раз она больше самой маленькой?</div>`,
      `var DATA = ${JSON.stringify(data)}, UNIT = ${JSON.stringify(c.unit || '')}, KIND = 'bar';
var COLORS = ['#3550b8', '#0e8a7d', '#df7424', '#7357d9', '#c2417a', '#2c6bdc', '#3d7d3a', '#9c4dcc'];
var cv = document.getElementById('cv'), g = cv.getContext('2d'), sum = DATA.reduce(function (s, d) { return s + d.v; }, 0), max = Math.max.apply(null, DATA.map(function (d) { return d.v; }).concat([1]));
// таблица данных — для доступности (скринридеры читают таблицу)
document.getElementById('tb').innerHTML = '<tr><th style="text-align:left;border-bottom:1px solid #ddd">Категория</th><th style="text-align:right;border-bottom:1px solid #ddd">Значение</th><th style="text-align:right;border-bottom:1px solid #ddd">Доля</th></tr>' +
  DATA.map(function (d) { return '<tr><td>' + d.l + '</td><td style="text-align:right">' + d.v + ' ' + UNIT + '</td><td style="text-align:right">' + (sum ? Math.round(d.v / sum * 100) : 0) + '%</td></tr>'; }).join('');
document.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { KIND = b.dataset.k; document.querySelectorAll('[data-k]').forEach(function (x) { x.className = x === b ? 'p' : ''; }); draw(); }; });
function draw() {
  var W = cv.width, H = cv.height, n = DATA.length; g.clearRect(0, 0, W, H); g.font = '13px sans-serif'; g.textAlign = 'center';
  if (KIND === 'pie') {                               // круговая диаграмма
    var a = -Math.PI / 2; DATA.forEach(function (d, i) { var s = d.v / (sum || 1) * Math.PI * 2; g.fillStyle = COLORS[i % 8]; g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, 150, a, a + s); g.fill();
      var m = a + s / 2; g.fillStyle = '#1b2430'; g.fillText(d.l + ' ' + Math.round(d.v / (sum || 1) * 100) + '%', W / 2 + Math.cos(m) * 205, H / 2 + Math.sin(m) * 175); a += s; }); return; }
  var bw = (W - 60) / n;
  DATA.forEach(function (d, i) { var x = 40 + i * bw, h = d.v / max * (H - 70), y = H - 34 - h;
    g.fillStyle = '#1b2430'; g.fillText(d.l, x + bw / 2, H - 14); g.fillText(d.v, x + bw / 2, y - 8);
    if (KIND === 'bar') { g.fillStyle = COLORS[i % 8]; g.fillRect(x + bw * 0.15, y, bw * 0.7, h); }
    else { g.fillStyle = '#3550b8'; g.beginPath(); g.arc(x + bw / 2, y, 6, 0, 7); g.fill(); if (i) { var p = DATA[i - 1], px = 40 + (i - 1) * bw + bw / 2, py = H - 34 - p.v / max * (H - 70); g.strokeStyle = '#3550b8'; g.lineWidth = 3; g.beginPath(); g.moveTo(px, py); g.lineTo(x + bw / 2, y); g.stroke(); } } });
}
draw();`);
  },
  /* Интерактивная схема: узлы, пояснения, пошаговый режим и проверка порядка */
  scheme(c) {
    const nodes = vcLines(c.nodes, 1).map(p => ({ t: p[0], d: p[1] || '' }));
    return vcPage(c.title, `<h1>${vcEsc(c.title)}</h1><p class="sub">Нажмите на узел, чтобы прочитать пояснение.</p>
<p><button class="p" id="all">Вся схема</button> <button id="step">Пошагово</button> <button id="check">Проверь себя</button></p>
<div id="flow" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"></div><div class="card" id="info" style="margin-top:14px" aria-live="polite">Выберите узел схемы.</div>`,
      `var NODES = ${JSON.stringify(nodes)}, shown = NODES.length, order = [];
var flow = document.getElementById('flow'), info = document.getElementById('info');
function render(list, clickable) {                     // рисует узлы со стрелками
  flow.innerHTML = '';
  list.forEach(function (n, i) {
    var b = document.createElement('button'); b.textContent = n.t; b.style.cssText = 'border-radius:12px;padding:12px 16px;background:#eef1fb;border-color:#9fb1ef;font-weight:600';
    b.onclick = function () { clickable ? clickable(n, b) : (info.innerHTML = '<b>' + n.t + '</b><p>' + (n.d || '—') + '</p>'); };
    flow.appendChild(b); if (i < list.length - 1) flow.insertAdjacentHTML('beforeend', '<span aria-hidden="true" style="font-size:1.4rem;color:#5f6b78">→</span>');
  });
}
document.getElementById('all').onclick = function () { shown = NODES.length; render(NODES); info.textContent = 'Выберите узел схемы.'; };
document.getElementById('step').onclick = function () {   // пошаговый режим
  shown = shown >= NODES.length ? 1 : shown + 1; render(NODES.slice(0, shown)); var n = NODES[shown - 1];
  info.innerHTML = '<b>Шаг ' + shown + ' из ' + NODES.length + ': ' + n.t + '</b><p>' + (n.d || '') + '</p>' + (shown < NODES.length ? '<p class="muted">Нажмите «Пошагово» ещё раз.</p>' : '');
};
document.getElementById('check').onclick = function () {  // проверка: восстановить порядок
  order = []; var mix = NODES.slice().sort(function () { return Math.random() - 0.5; });
  info.innerHTML = 'Нажимайте на узлы в правильном порядке.';
  render(mix, function (n, b) {
    if (b.disabled) return; var need = NODES[order.length];
    if (n.t === need.t) { order.push(n); b.disabled = true; b.style.background = '#e8f5ec'; b.textContent = order.length + '. ' + n.t;
      info.innerHTML = order.length === NODES.length ? '<span class="ok">✓ Порядок восстановлен верно!</span>' : '<span class="ok">✓ Верно.</span> Дальше?'; }
    else info.innerHTML = '<span class="bad">✗ Не этот узел.</span> ${x('Подумайте')}, что идёт после «' + (order.length ? order[order.length - 1].t : 'начала') + '».';
  });
};
render(NODES);`);
  },
  /* Мини-тренажёр: карточки «задание — ответ» */
  trainer(c) {
    const cards = vcLines(c.cards, 2).map(p => ({ q: p[0], a: p[1] }));
    return vcPage(c.title, `<h1>${vcEsc(c.title)}</h1><p class="sub">Введите ответ и нажмите Enter. Задания идут в случайном порядке.</p>
<div class="card"><p id="q" style="font-size:1.3rem;font-weight:600"></p><input id="a" autocomplete="off" style="width:100%" aria-label="${x('Ваш ответ')}"><p><button class="p" id="go">${x('Проверить')}</button> <button id="next">Следующее</button></p><p id="fb" aria-live="polite"></p></div>
<p>Верно: <b id="ok">0</b> · Серия: <b id="st">0</b> · Всего попыток: <b id="all">0</b></p>`,
      `var CARDS = ${JSON.stringify(cards)}, cur = null, tries = 0, ok = 0, streak = 0, all = 0;
var norm = function (s) { return String(s).trim().toLowerCase().replace(/ё/g, 'е').replace(/\\s+/g, ' ').replace(',', '.'); };
function next() { cur = CARDS[Math.floor(Math.random() * CARDS.length)]; tries = 0; document.getElementById('q').textContent = cur.q; var a = document.getElementById('a'); a.value = ''; a.focus(); document.getElementById('fb').textContent = ''; }
function check() {                                     // проверка ответа
  var a = document.getElementById('a').value; if (!a.trim()) return; var fb = document.getElementById('fb'); all++; tries++;
  if (norm(a) === norm(cur.a)) { ok++; streak++; fb.className = 'ok'; fb.textContent = '✓ Верно!' + (streak > 2 ? ' Серия: ' + streak + ' 🔥' : ''); setTimeout(next, 900); }
  else { streak = 0; fb.className = 'bad'; fb.textContent = tries >= 2 ? '✗ Правильный ответ: ' + cur.a : '✗ Неверно, попробуйте ещё раз.'; }
  document.getElementById('ok').textContent = ok; document.getElementById('st').textContent = streak; document.getElementById('all').textContent = all;
}
document.getElementById('go').onclick = check; document.getElementById('next').onclick = next;
document.getElementById('a').onkeydown = function (e) { if (e.key === 'Enter') check(); };
next();`);
  }
};
function vcBuild(type, cfg) { try { return VC_GEN[type](cfg); } catch (e) { return vcPage('Ошибка', `<p class="bad">Не удалось собрать компонент: ${vcEsc(e.message)}</p>`, ''); } }

/* ---------- 8. Промпты для ИИ (если отмечено «Использовать ИИ») ---------- */
function evbPrompts() {
  const T = evbType(V.type), A = evbAud(V.aud);
  return [`Черновик текста диктора: «Ты — методист цифровой педагогики. Напиши текст диктора для образовательного видео вида "${T.name}" на тему "${V.topic}" для аудитории "${A[1]}". Цель: ${V.goal}. Результат: ${V.res}. Структура: ${V.blocks.map(b => b.t).join(' → ')}. Для каждого блока — 2–4 коротких предложения, простой язык, без воды. После вопросов оставляй паузу.»`,
    `Иллюстрации: «Создай чистую учебную схему (белый фон, минимум декора, подписи на русском) для темы "${V.topic}": ${(V.blocks.find(b => hasFlag(b, 'visual')) || {}).desc || 'ключевой процесс темы'}.»`,
    `Проверка фактов: «Проверь текст сценария на фактические ошибки и неточности для аудитории "${A[1]}". Укажи сомнительные утверждения и источники для проверки.»`,
    `Субтитры: «Разбей текст диктора на субтитры не длиннее 42 символов в строке, сохрани термины без изменений.»`];
}

/* ---------- 9. Экспорт ---------- */
function evbScript() {
  const T = evbType(V.type), A = evbAud(V.aud);
  let t = `# Сценарий образовательного видео\n\n**Вид:** ${T.name}\n**Тема:** ${V.topic}\n**Аудитория:** ${A[1]}\n**Длительность:** ${V.dur} мин\n**Цель:** ${V.goal}\n**Планируемый результат:** ${V.res}\n**Предварительные знания:** ${V.pre}\n\n`;
  if (V.type === 'animation') t += '**Цепочка «объект → действие → изменение»:**\n' + V.chain.filter(c => c.o).map(c => `- ${c.o} → ${c.a} → ${c.c}`).join('\n') + '\n\n';
  if (V.type === 'talkinghead') t += `**Схема кадра:** ${{ left: 'преподаватель слева, материал справа', right: 'материал слева, преподаватель справа', pip: 'материал на весь экран, преподаватель в углу' }[V.layout]}\n\n`;
  if (V.type === 'avatar') t += `**AI-аватар:** ${V.avatar.who}; голос: ${V.avatar.voice}; стиль: ${V.avatar.style}\n\n`;
  V.blocks.forEach((b, i) => {
    t += `## ${i + 1}. ${b.t} [${b.time}]\n${b.desc ? `*${b.desc}*\n\n` : ''}**Голос:** ${b.txt}\n\n**На экране:** ${b.scr}\n\n**Действие обучающегося:** ${b.act}\n\n**Визуальный материал:** ${b.vis}\n`;
    if (b.ai) t += `\n**AI-клип** (создан ИИ, модель ${b.ai.model}): [${b.ai.url}](${b.ai.url})\nПромпт: ${b.ai.prompt}\n`;
    if (b.x && (b.x.show || b.x.say || b.x.do || b.x.check)) t += `\nПоказать: ${b.x.show || ''}\nСказать: ${b.x.say || ''}\nОбучающемуся: ${b.x.do || ''}\nПроверить: ${b.x.check || ''}\n`;
    V.inters.filter(x => x.blockId === b.id).forEach(x => { t += `\n> ${EVB_IKINDS[x.kind][1]}: ${x.q || ''}`; if (x.kind === 'choice') t += '\n' + x.options.map((o, k) => `> ${k === x.correct ? '[✓]' : '[ ]'} ${o}`).join('\n');
      if (x.kind === 'quiz') t += '\n' + evbParseQuiz(x.text).map((q, n) => `> ${n + 1}) ${q.q} — ответ: ${q.a[q.c]}`).join('\n'); if (x.model) t += `\n> Эталон: ${x.model}`; if (x.criteria) t += `\n> Критерий успеха: ${x.criteria}`; if (x.feedback) t += `\n> Обратная связь: ${x.feedback}`; t += '\n'; });
    t += '\n';
  });
  return t;
}
function evbTemplate() {
  const T = evbType(V.type), C = evbExpertise();
  let t = `# Педагогический шаблон образовательного видео\n\n## Основа\n- Вид: ${T.name} — ${T.desc}\n- Когда применять: ${T.when}\n- Тема: ${V.topic}\n- Аудитория: ${evbAud(V.aud)[1]}\n- Предварительные знания: ${V.pre}\n- Образовательная цель: ${V.goal}\n- Планируемый результат: ${V.res}\n- Длительность: ${V.dur} мин\n- Интерактивность: ${EVB_INTER[V.inter][0]}\n- ИИ: ${V.ai ? 'да' : 'нет'}; вайбкодинг: ${V.vc ? 'да' : 'нет'}\n\n`;
  t += `## Педагогический каркас\n${V.blocks.map(b => b.t).join(' → ')}\n\n| № | Блок | Назначение | Действие обучающегося |\n|---|---|---|---|\n` + V.blocks.map((b, i) => `| ${i + 1} | ${b.t} | ${(b.desc || '').replace(/\|/g, '/')} | ${(b.act || '').replace(/\|/g, '/')} |`).join('\n') + '\n\n';
  t += `## Интерактивность\n` + (V.inters.length ? V.inters.map(x => `- ${EVB_IKINDS[x.kind][1]}: ${x.q || ''}`).join('\n') : '—') + '\n\n';
  t += `## Педагогическая экспертиза (${C.filter(c => c.ok).length}/10)\n` + C.map((c, i) => `${i + 1}. ${c.ok ? '✓ соответствует' : '⚠ требует доработки'} — ${c.n}${c.ok ? '' : `\n   Рекомендация: ${c.fix}`}`).join('\n') + '\n\n';
  if (V.ai) t += `## Промпты для ИИ\n${evbPrompts().map(p => '- ' + p).join('\n')}\n\n> ИИ — помощник, а не автор: проверяйте факты и указывайте использование ИИ.\n`;
  return t;
}
const mdHtml = (title, src) => `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>body{font:15px/1.6 Georgia,"Times New Roman",serif;color:#1b2430;max-width:860px;margin:30px auto;padding:0 20px}h1,h2,h3{font-family:Georgia,serif;line-height:1.25}h4{margin:18px 0 6px}
table{border-collapse:collapse;width:100%;font:13px/1.45 system-ui,sans-serif}th,td{border:1px solid #d9dde4;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f3f4f7}
blockquote{border-left:3px solid #3550b8;margin:8px 0;padding:4px 12px;background:#f5f7fd}@media print{body{margin:0}}</style></head><body>${md(src)}</body></html>`;
function evbSbRows() { return V.blocks.map(b => [b.time, b.t, b.txt, b.scr, b.act + V.inters.filter(x => x.blockId === b.id).map(x => ` [${EVB_IKINDS[x.kind][1]}: ${x.q || ''}]`).join(''), b.vis]); }
function evbExport(what) {
  const [k, f] = what.split(':'), name = (V.topic || 'видео').replace(/[\\/:*?"<>|]/g, '').slice(0, 50);
  if (k === 'script') { const s = evbScript(); return dl(`сценарий-${name}.${f}`, f === 'html' ? mdHtml('Сценарий: ' + V.topic, s) : s, f === 'html' ? 'text/html;charset=utf-8' : 'text/plain;charset=utf-8'); }
  if (k === 'sb') {
    const head = ['Время', 'Блок', 'Голос/текст', 'Что на экране', 'Действие обучающегося', 'Визуальный материал'], rows = evbSbRows();
    if (f === 'csv') { const q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'; return dl(`раскадровка-${name}.csv`, '﻿' + [head, ...rows].map(r => r.map(q).join(';')).join('\r\n'), 'text/csv;charset=utf-8'); }
    return dl(`раскадровка-${name}.html`, mdHtml('Раскадровка', `# Раскадровка: ${V.topic}\n\n| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n` + rows.map(r => '| ' + r.map(c => String(c || '').replace(/\|/g, '/').replace(/\n/g, ' ')).join(' | ') + ' |').join('\n')), 'text/html;charset=utf-8');
  }
  if (k === 'tpl') { const s = evbTemplate(); return dl(`педагогический-шаблон-${name}.${f}`, f === 'html' ? mdHtml('Педагогический шаблон', s) : s, f === 'html' ? 'text/html;charset=utf-8' : 'text/plain;charset=utf-8'); }
  if (k === 'spec') return dl(`ТЗ-компонент-${name}.md`, evbSpec(), 'text/markdown;charset=utf-8');
  if (k === 'comp') return dl(`компонент-${V.vcType}-${name}.html`, vcBuild(V.vcType, vcCfg()), 'text/html;charset=utf-8');
}

/* ---------- 10. Обработчики событий (один на весь модуль) ---------- */
function evbBind() {
  const root = $('s-vid');
  root.addEventListener('click', e => {
    const t = e.target, q = s => t.closest(s);
    let b;
    if ((b = q('[data-tab]'))) { V.tab = b.dataset.tab; vidPersist(); evbRender(); return window.scrollTo(0, 0); }
    if ((b = q('[data-type]'))) { V.type = b.dataset.type; if (V.type === 'avatar') V.ai = true; if (V.type === 'interactive' && V.inter === 'low') V.inter = 'mid'; vidPersist(); V.tab = 'base'; evbRender(); return window.scrollTo(0, 0); }
    if ((b = q('[data-inter]'))) { V.inter = b.dataset.inter; vidPersist(); return evbRender(); }
    if ((b = q('[data-lay]'))) { V.layout = b.dataset.lay; vidPersist(); return evbRender(); }
    if (q('[data-chadd]')) { V.chain.push({ o: '', a: '', c: '' }); vidPersist(); return evbRender(); }
    if ((b = q('[data-chdel]'))) { V.chain.splice(+b.dataset.chdel, 1); vidPersist(); return evbRender(); }
    if ((b = q('[data-b]'))) {                         // действия с блоками каркаса
      const i = +b.dataset.i, a = b.dataset.b;
      if (a === 'edit') return evbBlockForm(i, false);
      if (a === 'add') return evbBlockForm(i, true);
      if (a === 'del') return confirmBox(`Удалить блок «${V.blocks[i].t}»?`, 'Связанные интерактивные элементы останутся без места в видео.', 'Удалить', () => { V.blocks.splice(i, 1); vidPersist(); evbRender(); });
      if (a === 'up' && i > 0) [V.blocks[i - 1], V.blocks[i]] = [V.blocks[i], V.blocks[i - 1]];
      if (a === 'down' && i < V.blocks.length - 1) [V.blocks[i + 1], V.blocks[i]] = [V.blocks[i], V.blocks[i + 1]];
      evbRetime(); vidPersist(); return evbRender();
    }
    if ((b = q('[data-iadd]'))) { if (!V.blocks.length) return toast('Сначала создайте шаблон'); return evbInterForm(null, b.dataset.iadd); }
    if ((b = q('[data-iedit]'))) return evbInterForm(+b.dataset.iedit);
    if ((b = q('[data-idel]'))) { V.inters.splice(+b.dataset.idel, 1); vidPersist(); return evbRender(); }
    if ((b = q('[data-fixadd]'))) {                    // быстрое исправление по итогам экспертизы
      const title = b.dataset.fixadd, R = roleOf(title), nb = { id: evbId(), t: title, role: title, desc: R[2], time: '', txt: fillT(R[3]), scr: R[4], act: R[5], vis: R[6], x: {} };
      const pos = title === 'Визуализация' ? Math.max(1, V.blocks.findIndex(x => /Объяснение|Демонстрация|Процесс/.test(x.t)) + 1) : title === 'Действие обучающегося' || title === 'Обратная связь' ? Math.max(1, V.blocks.findIndex(x => /Вопрос|Пример|Демонстрация/.test(x.t)) + 1) : V.blocks.length;
      V.blocks.splice(pos || V.blocks.length, 0, nb); evbRetime(); vidPersist(); evbRender(); return toast(`Блок «${title}» добавлен — заполните его в каркасе`);
    }
    if ((b = q('[data-vc]'))) { V.vcType = b.dataset.vc; vidPersist(); return evbRender(); }
    if ((b = q('[data-aiv-style]'))) { V.aiv = Object.assign(aivDefaults(), { style: +b.dataset.aivStyle }); vidPersist(); return evbRender(); }
    if ((b = q('[data-aiv-use]'))) {                    // вставка готового клипа в блок сценария
      const j = AIV.jobs.find(x => x.id === b.dataset.aivUse), to = b.closest('details').querySelector('.aiv-to').value, blk = V.blocks.find(x => x.id === to);
      if (!j || !blk) return;
      blk.ai = { url: j.url, model: aivModel(j.model).name, prompt: j.prompt };
      if (!/AI-клип/.test(blk.vis)) blk.vis = (blk.vis ? blk.vis + ' · ' : '') + `AI-клип (${aivModel(j.model).name}, создан ИИ)`;
      vidPersist(); evbRender(); return toast(`Клип вставлен в блок «${blk.t}»`);
    }
    if ((b = q('[data-ex]'))) return evbExport(b.dataset.ex);
    if (!(b = q('[data-evb]'))) return;
    const a = b.dataset.evb;
    if (a === 'make') {
      const miss = [!V.topic.trim() && 'тему', !V.goal.trim() && 'образовательную цель', !V.res.trim() && 'планируемый результат'].filter(Boolean);
      if (miss.length) { toast('Сначала укажите ' + miss.join(', ')); const el = $(!V.topic.trim() ? 'e-topic' : !V.goal.trim() ? 'e-goal' : 'e-res'); if (el) el.focus(); return; }
      const run = () => { evbMakeTemplate(); V.tab = 'frame'; vidPersist(); evbRender(); window.scrollTo(0, 0); toast(`Шаблон создан: ${V.blocks.length} блоков`); };
      return V.blocks.length ? confirmBox('Создать шаблон заново?', 'Текущий каркас и раскадровка будут заменены. Интерактивные элементы сохранятся.', 'Создать', run) : run();
    }
    if (a === 'retime') { evbRetime(); vidPersist(); return evbRender(); }
    if (a === 'animatic') return animaticDialog();
    if (a === 'publish') return evbPublishVideo();
    if (a === 'aimode') { V.aiFree = b.dataset.free === '1'; vidPersist(); return evbRender(); }
    if (a === 'aicopy') return copyText(aivPrompt(aivDefaults()), 'Промпт скопирован — вставьте его в сервис генерации');
    if (a === 'aiupload') return aivUploadDialog();
    if (a === 'exp') { evbRender(); return toast('Экспертиза выполнена'); }
    if (a === 'new') return confirmBox('Начать новый проект?', 'Текущий проект будет очищен. Сохранённые в каталоге ресурсы не пострадают. Сначала можно скачать проект в разделе «Экспорт».', 'Новый проект', () => { V = defVideo(); vidPersist(); evbRender(); });
    if (a === 'vcgen') { (V.vcCfg[V.vcType] = vcCfg()).generated = true; V.vcCfg.generated = true; vidPersist(); evbVcPreview(); return toast('Компонент собран — смотрите предпросмотр'); }
    if (a === 'aigen') {                                  // запуск генерации на сервере
      const c = aivDefaults(); if ((c.scene || '').trim().length < 10) { toast('Опишите сцену подробнее'); return $('aiv-scene') && $('aiv-scene').focus(); }
      b.disabled = true; b.textContent = 'Отправка…';
      aivCall({ action: 'create', model: c.model, prompt: aivPrompt(c), negative: AIV_NEG, aspect: c.aspect, duration: +c.duration, audio: !!c.audio, block: c.blockId })
        .then(j => { AIV.err = ''; AIV.jobs.unshift(j); aivPoll(j.id); logAct('🎬', 'Запущена генерация видео'); toast('Генерация запущена — обычно 1–5 минут'); })
        .catch(e => { AIV.err = e.message; toast('⚠ ' + e.message); })
        .finally(() => { if (V.tab === 'ai' && CUR === 'vid') evbRender(); });
      return;
    }
    if (a === 'vcdl') return evbExport('comp:html');
    if (a === 'vccopy') return copyText(vcBuild(V.vcType, vcCfg()), 'HTML-код скопирован');
    if (a === 'speccopy') return copyText(evbSpec(), 'ТЗ скопировано');
    if (a === 'catalog') { const A = evbAud(V.aud);
      return catalogDialog({ title: V.topic || ('Сценарий: ' + evbType(V.type).name), fmt: 'video', disc: 'dped', lvl: A[2], goal: V.goal, desc: evbType(V.type).name + (V.res ? '. Результат: ' + V.res : ''),
        tags: ['видео', 'сценарий', evbType(V.type).name.toLowerCase()], extra: { body: evbScript(), project: clone(V), link: { mod: 'vid' } } }); }
    if (a === 'json') return dl(`eduvideo-${(V.topic || 'проект').slice(0, 40)}.json`, JSON.stringify({ app: 'eduvideo', v: 2, project: V }, null, 1), 'application/json');
  });
  /* Поля формы и таблицы сохраняются при вводе — без кнопки «Сохранить» */
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.f) { const k = t.dataset.f; V[k] = t.type === 'checkbox' ? t.checked : k === 'dur' ? Math.max(1, Math.min(90, +t.value || 1)) : t.value; vidPersist(); return; }
    if (t.dataset.sb != null) { V.blocks[+t.dataset.sb][t.dataset.k] = t.value; vidPersist(); return; }
    if (t.dataset.ch != null) { V.chain[+t.dataset.ch][t.dataset.k] = t.value; vidPersist(); return; }
    if (t.dataset.vck) { V.vcCfg[V.vcType] = Object.assign(vcCfg(), { [t.dataset.vck]: t.value }); vidPersist(); clearTimeout(evbBind.tm); evbBind.tm = setTimeout(evbVcPreview, 500); return; }
    if (t.dataset.aiv === 'scene') { V.aiv = Object.assign(aivDefaults(), { scene: t.value, sceneTouched: true }); vidPersist(); const pre = t.closest('.evb-card').querySelector('pre'); if (pre) pre.textContent = aivPrompt(V.aiv); return; }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.av) { V.avatar[t.dataset.av] = t.value; vidPersist(); }
    if (t.dataset.aiv && t.dataset.aiv !== 'scene') {      // настройки генерации видео
      const c = aivDefaults(), k = t.dataset.aiv;
      c[k] = t.type === 'checkbox' ? t.checked : k === 'duration' ? +t.value : t.value;
      if (k === 'model') { const m = aivModel(c.model); if (!m.aspects.includes(c.aspect)) c.aspect = m.aspects[0]; if (!m.dur.includes(+c.duration)) c.duration = m.dur[0]; if (!m.audio) c.audio = false; }
      V.aiv = c; vidPersist(); evbRender();
    }
    if (t.classList.contains('aiv-c')) { const d = t.closest('details'); d.querySelector('[data-aiv-use]').disabled = [...d.querySelectorAll('.aiv-c')].some(x => !x.checked); }
    if (t.dataset.f === 'ai' || t.dataset.f === 'vc' || t.dataset.f === 'aud') evbRender();
    if (t.dataset.evb === 'import' && t.files[0]) t.files[0].text().then(s => { try { const j = JSON.parse(s); if (j.app !== 'eduvideo' || !j.project) throw 0; vidAdopt(j.project); toast('Проект открыт'); } catch (er) { toast('Это не файл проекта EduVideo'); } });
  });
}
