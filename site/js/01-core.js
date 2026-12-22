/* EduHub Studio · 1. ЯДРО: утилиты, хранилище, переводы, навигация, тема */
/* =========================================================
   1. ЯДРО: утилиты, хранилище, переводы, навигация, тема
   ========================================================= */
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const today = () => new Date().toISOString().slice(0, 10);

/* Безопасная обёртка над localStorage (в приватном режиме он может быть недоступен) */
/* Личные данные (избранное, инфографики, видео, журнал AR, история) хранятся отдельно для каждого
   пользователя: ключ «eh_favs» превращается в «eh_favs@<id пользователя>». У гостя — общий ключ. */
const CFG = window.EDUHUB_CONFIG || {};
let sb = null;
try { if (CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase) sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey); } catch (e) { console.warn('Supabase:', e); }
const CLOUD = !!sb;                     // true — аккаунты и данные в облаке Supabase
const PER_USER = new Set(['eh_favs', 'eh_works', 'eh_arlog', 'eh_video', 'eh_hist', 'eh_act', 'eh_admin',
  'eh_quiz', 'eh_lab', 'eh_code', 'eh_deriv', 'eh_sql', 'eh_qbank', 'eh_notify', 'eh_pack', 'eh_gemkey', 'eh_game']);   // eh_gemkey — свой ключ Gemini, привязанный к аккаунту   // результаты тестов, практикумов, тренажёров, банк вопросов
let UID = null, ME = null;              // id и запись текущего пользователя (null — гость)
const nsKey = k => (UID && PER_USER.has(k)) ? k + '@' + UID : k;
const store = {
  get(k, d) { try { const v = localStorage.getItem(nsKey(k)); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) {
    if (CLOUD && UID && PER_USER.has(k)) queueSync(UID, k, v);   // личные данные уходят в облако
    try { localStorage.setItem(nsKey(k), JSON.stringify(v)); return true; } catch (e) { return false; }
  },
  raw: {
    get(k, d, ss) { try { const v = (ss ? sessionStorage : localStorage).getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v, ss) { try { (ss ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }
  }
};
/* Восстанавливаем сессию до инициализации состояния, чтобы сразу читать данные нужного пользователя */
(function restoreSession() {
  if (CLOUD) {   // облако: берём профиль из кэша, если у Supabase есть сохранённая сессия; проверка — асинхронно при запуске
    let tok = false; try { tok = Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k)); } catch (e) {}
    const c = store.raw.get('eh_cme', null);
    if (tok && c && c.id) UID = c.id; else store.raw.del('eh_cme');
    return;
  }
  const s = store.raw.get('eh_session', null, true) || store.raw.get('eh_session', null);
  const users = store.raw.get('eh_users', []);
  if (s && s.exp > Date.now() && users.some(u => u.id === s.uid)) UID = s.uid; else store.raw.del('eh_session');
})();

/* Справочники и демо-данные собираются из двух исходных порталов (см. блок SEED) */
const TAX = SEED.TAX, INF = SEED.INF;

/* ---------- Переводы интерфейса (оболочка + каталог; студии — на русском) ---------- */
const UI2 = {
  ru: { nav_dash: 'Дашборд', nav_cat: 'Каталог ЦОР', nav_inf: 'Инфографика', nav_vid: 'EduVideo', nav_ar: 'WebAR', share: 'Поделиться',
    hero_t: 'Платформа педагога: ресурсы, инфографика, видео и AR в одном месте', hero_x: 'Создавайте и систематизируйте цифровые образовательные ресурсы. В центре — педагогическая цель и действие обучающегося, а не оформление.',
    go_cat: 'Открыть каталог', go_ar: 'Запустить WebAR', m_cat: 'Систематизируйте ЦОР: фильтры, поиск, паспорт, просмотр видео и PDF.', m_inf: '14 методических шаблонов и 5 палитр: правьте текст на макете, ✨ блоки через Gemini, экспорт в PNG, SVG и PDF.',
    m_vid: '8 видов видео с педагогическим каркасом, раскадровкой и экспертизой.', m_ar: '7 учебных 3D-моделей на маркере Hiro, генератор шаблонов и карточек.',
    st_res: 'ресурсов в каталоге', st_inf: 'моих инфографик', st_fav: 'в избранном', st_vid: 'блоков в сценарии', recent: 'Недавно обновлено', all_res: 'Весь каталог →',
    backup: 'Резервная копия', backup_x: 'Данные хранятся только в этом браузере. Скачайте копию, чтобы перенести их на другое устройство или поделиться с коллегой.', b_exp: '⬇ Экспорт (JSON)', b_imp: '⬆ Импорт',
    prin_t: 'Методический принцип', prin_x: 'Каждый модуль начинается с вопроса «чему научится обучающийся и что он будет делать?» — и только потом с формы.' },
  kk: { nav_dash: 'Басты бет', nav_cat: 'ЦОР каталогы', nav_inf: 'Инфографика', nav_vid: 'EduVideo', nav_ar: 'WebAR', share: 'Бөлісу',
    hero_t: 'Педагог платформасы: ресурстар, инфографика, бейне және AR бір жерде', hero_x: 'Цифрлық білім беру ресурстарын жасаңыз және жүйелеңіз. Басты назарда — педагогикалық мақсат пен оқушының әрекеті.',
    go_cat: 'Каталогты ашу', go_ar: 'WebAR іске қосу', m_cat: 'ЦОР жүйелеу: сүзгілер, іздеу, паспорт, бейне және PDF қарау.', m_inf: '14 әдістемелік үлгі: мәтінді макетте өңдеңіз, ✨ Gemini блоктары, PNG, SVG және PDF экспорты.',
    m_vid: 'Педагогикалық құрылымы бар 8 бейне түрі, кадрлау және сараптама.', m_ar: 'Hiro маркеріндегі 7 оқу 3D-моделі, үлгі және карточка генераторы.',
    st_res: 'каталогтағы ресурс', st_inf: 'менің инфографикаларым', st_fav: 'таңдаулыда', st_vid: 'сценарийдегі блок', recent: 'Жақында жаңартылды', all_res: 'Бүкіл каталог →',
    backup: 'Резервтік көшірме', backup_x: 'Деректер тек осы браузерде сақталады. Басқа құрылғыға көшіру үшін көшірмені жүктеңіз.', b_exp: '⬇ Экспорт (JSON)', b_imp: '⬆ Импорт',
    prin_t: 'Әдістемелік қағида', prin_x: 'Әр модуль «оқушы нені үйренеді және не істейді?» деген сұрақтан басталады, содан кейін ғана форма.' },
  en: { nav_dash: 'Dashboard', nav_cat: 'DER catalog', nav_inf: 'Infographics', nav_vid: 'EduVideo', nav_ar: 'WebAR', share: 'Share',
    hero_t: 'A teacher’s platform: resources, infographics, video and AR in one place', hero_x: 'Build and organise digital educational resources. The focus is the learning goal and what the learner does — not decoration.',
    go_cat: 'Open catalog', go_ar: 'Launch WebAR', m_cat: 'Organise resources: filters, search, passports, video and PDF viewer.', m_inf: '14 pedagogical templates: edit text on the sheet, ✨ Gemini blocks, export to PNG, SVG and PDF.',
    m_vid: '8 video types with a pedagogical frame, storyboard and review.', m_ar: '7 learning 3D models on the Hiro marker, template and card generator.',
    st_res: 'resources in catalog', st_inf: 'my infographics', st_fav: 'favorites', st_vid: 'script blocks', recent: 'Recently updated', all_res: 'Full catalog →',
    backup: 'Backup', backup_x: 'Data lives only in this browser. Download a copy to move it to another device or share it with a colleague.', b_exp: '⬇ Export (JSON)', b_imp: '⬆ Import',
    prin_t: 'Methodological principle', prin_x: 'Every module starts with “what will the learner learn and do?” — and only then with form.' }
};
const UI = {};
['ru', 'kk', 'en'].forEach(l => UI[l] = Object.assign({}, SEED.UI[l], UI2[l]));

/* ---------- Состояние ---------- */
const S = {
  lang: store.get('eh_lang', 'ru'),
  dark: store.get('eh_dark', false),     // по умолчанию светлая тема; тёмная — по кнопке 🌙
  admin: false,                          // вычисляется из роли пользователя (см. модуль авторизации)
  favs: store.get('eh_favs', []),
  works: store.get('eh_works', []),     // мои инфографики
  alog: store.get('eh_arlog', []),      // журнал WebAR-тестов
  res: null
};
const tr = k => (UI[S.lang] && UI[S.lang][k]) || UI.ru[k] || k;
/* Перевод интерфейса ученика (классы, задания, тесты, практикумы, обсуждения, портфолио): русская фраза → [казахский, английский].
   x('фраза') возвращает перевод для текущего языка; если перевода нет — исходную фразу. */
const X3 = {"Верно":["Дұрыс","Correct"],"Неверно":["Қате","Incorrect"],"Нет ответа":["Жауап жоқ","No answer"],"Верный ответ":["Дұрыс жауап","Correct answer"],"Вопрос":["Сұрақ","Question"],"Подумайте":["Ойланып көр","Think about it"],"остановок с вопросами":["сұрақ қойылатын аялдама","stops with questions"],"Интерактивное видео пройдено":["Интерактивті бейне аяқталды","Interactive video completed"],"Личный каталог ЦОР":["Жеке ЦОР каталогы","Personal resource catalog"],"Классы и курсы":["Сыныптар мен курстар","Classes and courses"],"Мои классы":["Менің сыныптарым","My classes"],"Материалы и задания от ваших преподавателей.":["Оқытушыларыңыздан материалдар мен тапсырмалар.","Materials and assignments from your teachers."],"Присоединиться к классу":["Сыныпқа қосылу","Join a class"],"Введите код, который дал преподаватель.":["Оқытушы берген кодты енгізіңіз.","Enter the code your teacher gave you."],"Войти в класс":["Сыныпқа кіру","Join class"],"Вы пока не состоите ни в одном классе.":["Сіз әлі ешбір сыныпта жоқсыз.","You are not in any class yet."],"Попросите у преподавателя код или ссылку-приглашение.":["Оқытушыдан кодты немесе шақыру сілтемесін сұраңыз.","Ask your teacher for a code or an invite link."],"Загрузка…":["Жүктелуде…","Loading…"],"← Все классы":["← Барлық сыныптар","← All classes"],"Покинуть класс":["Сыныптан шығу","Leave class"],"Ваш прогресс":["Сіздің прогресіңіз","Your progress"],"Все задания выполнены!":["Барлық тапсырма орындалды!","All assignments done!"],"Отмечайте выполненные материалы — преподаватель видит прогресс.":["Орындалған материалдарды белгілеңіз — оқытушы прогресті көреді.","Mark completed materials — your teacher sees your progress."],"Отметить выполнение":["Орындалды деп белгілеу","Mark as done"],"задание с ответом":["жауабы бар тапсырма","assignment"],"Сдать работу":["Жұмысты тапсыру","Submit work"],"Сдано, ожидает проверки":["Тапсырылды, тексеруді күтуде","Submitted, awaiting review"],"Оценка":["Баға","Grade"],"изменить ответ":["жауапты өзгерту","edit answer"],"посмотреть":["қарау","view"],"Преподаватель ещё не добавил материалы.":["Оқытушы әлі материал қоспаған.","Your teacher hasn’t added materials yet."],"Собственный материал":["Оқытушының материалы","Teacher’s material"],"Ресурс удалён из каталога":["Ресурс каталогтан жойылды","Resource removed from the catalog"],"Срок":["Мерзім","Due"],"Критерии оценивания:":["Бағалау критерийлері:","Assessment criteria:"],"Ваш ответ":["Сіздің жауабыңыз","Your answer"],"Ответ, решение или ссылка на работу":["Жауап, шешім немесе жұмысқа сілтеме","Answer, solution or a link to your work"],"Файл (необязательно)":["Файл (міндетті емес)","File (optional)"],"Обновить ответ":["Жауапты жаңарту","Update answer"],"Прикреплённый файл":["Тіркелген файл","Attached file"],"Напишите ответ или прикрепите файл":["Жауап жазыңыз немесе файл тіркеңіз","Write an answer or attach a file"],"Работа сдана — преподаватель её проверит":["Жұмыс тапсырылды — оқытушы оны тексереді","Submitted — your teacher will review it"],"Вы присоединились к классу":["Сіз сыныпқа қосылдыңыз","You joined the class"],"Вы покинули класс":["Сіз сыныптан шықтыңыз","You left the class"],"Что сделать":["Не істеу керек","To do"],"Просрочено":["Мерзімі өтті","Overdue"],"Скоро срок":["Мерзімі жақын","Due soon"],"Позже":["Кейінірек","Later"],"Без срока":["Мерзімсіз","No due date"],"сдать работу":["жұмысты тапсыру","submit work"],"Все задания выполнены.":["Барлық тапсырма орындалды.","All done."],"Напоминать о сроках":["Мерзімдерді еске салу","Remind me of deadlines"],"Ваш лучший результат":["Сіздің үздік нәтижеңіз","Your best result"],"Проверить":["Тексеру","Check"],"Заново":["Қайтадан","Retry"],"Время":["Уақыт","Time"],"Начать":["Бастау","Start"],"Проходной балл":["Өту балы","Pass mark"],"не зачтено":["есептелмеді","not passed"],"зачтено":["есептелді","passed"],"без ответа":["жауапсыз","unanswered"],"Выполняйте по порядку. Ответы проверяются автоматически и сохраняются.":["Ретімен орындаңыз. Жауаптар автоматты түрде тексеріліп, сақталады.","Work in order. Answers are checked automatically and saved."],"Выводы по практикуму":["Практикум бойынша қорытынды","Conclusions"],"Скачать отчёт":["Есепті жүктеу","Download report"],"Начать заново":["Қайта бастау","Start over"],"Показать ответ":["Жауапты көрсету","Show answer"],"Что получилось, какие были трудности, что поняли":["Не шықты, қандай қиындықтар болды, не түсіндіңіз","What worked, what was hard, what you learned"],"Конспект к видео":["Бейнеге конспект","Video notes"],"Справка":["Анықтама","Reference"],"Проверьте себя":["Өзіңізді тексеріңіз","Check yourself"],"Интерактивное видео":["Интерактивті бейне","Interactive video"],"Подумайте":["Ойланыңыз","Reflect"],"Ответьте своими словами":["Өз сөзіңізбен жауап беріңіз","Answer in your own words"],"Ответить и продолжить":["Жауап беріп, жалғастыру","Answer and continue"],"Продолжить":["Жалғастыру","Continue"],"Оценки преподавателей":["Оқытушылардың бағалары","Teacher ratings"],"Пока нет оценок.":["Әзірге баға жоқ.","No ratings yet."],"Вопросы и обсуждение":["Сұрақтар мен талқылау","Questions and discussion"],"Вопросов пока нет. Спросите первым.":["Әзірге сұрақ жоқ. Бірінші болып сұраңыз.","No questions yet. Be the first to ask."],"Ваш вопрос по материалу":["Материал бойынша сұрағыңыз","Your question about the material"],"Отправить":["Жіберу","Send"],"Уточнить":["Нақтылау","Follow up"],"Ответить":["Жауап беру","Reply"],"удалить":["жою","delete"],"Войдите, чтобы читать и задавать вопросы.":["Сұрақтарды оқу және қою үшін кіріңіз.","Sign in to read and ask questions."],"Оценивают ресурсы преподаватели.":["Ресурстарды оқытушылар бағалайды.","Resources are rated by teachers."],"Бейджи":["Белгілер","Badges"],"Тесты":["Тесттер","Tests"],"Практикумы":["Практикумдар","Labs"],"Тренажёры":["Тренажерлар","Trainers"],"Скачать портфолио":["Портфолионы жүктеу","Download portfolio"],"Достижения и результаты собираются автоматически.":["Жетістіктер мен нәтижелер автоматты түрде жиналады.","Achievements and results are collected automatically."],"получен":["алынды","earned"],"Тесты пока не пройдены.":["Тесттер әлі тапсырылмаған.","No tests taken yet."],"Практикумы пока не начаты.":["Практикумдар әлі басталмаған.","No labs started yet."],"Первый тест":["Алғашқы тест","First test"],"Отличник":["Үздік","Top student"],"Знаток":["Білгір","Expert"],"Читатель":["Оқырман","Reader"],"Коллекционер":["Жинаушы","Collector"],"В команде":["Командада","Team player"],"Эксперт":["Сарапшы","Reviewer"],"Серия 10":["Қатарынан 10","Streak of 10"],"Пройдите любой тест до конца":["Кез келген тестті соңына дейін өтіңіз","Finish any test"],"Ответьте верно на все вопросы теста":["Тесттің барлық сұрағына дұрыс жауап беріңіз","Answer every question of a test correctly"],"Пройдите 5 разных тестов":["5 түрлі тест өтіңіз","Take 5 different tests"],"Выполните 3 практикума полностью":["3 практикумды толық орындаңыз","Complete 3 labs"],"Откройте 8 разных ресурсов":["8 түрлі ресурсты ашыңыз","Open 8 different resources"],"Добавьте 5 ресурсов в избранное":["5 ресурсты таңдаулыға қосыңыз","Add 5 resources to favorites"],"Вступите в класс или создайте его":["Сыныпқа қосылыңыз немесе оны құрыңыз","Join or create a class"],"Задания":["Тапсырмалар","Assignments"],"Приглашение в класс":["Сыныпқа шақыру","Class invitation"],"Присоединиться":["Қосылу","Join"],"Не сейчас":["Қазір емес","Not now"],"Результат отправлен преподавателю":["Нәтиже оқытушыға жіберілді","Result sent to your teacher"],"Практикум выполнен!":["Практикум орындалды!","Lab completed!"],"Время вышло — тест сдан автоматически":["Уақыт бітті — тест автоматты түрде тапсырылды","Time is up — the test was submitted automatically"],"Отметьте вопросы":["Сұрақтарды белгілеңіз","Select questions"]};
const x = s => S.lang === 'ru' ? s : ((X3[s] || [])[S.lang === 'kk' ? 0 : 1] || s);
const loc = v => !v ? '' : typeof v === 'string' ? v : (v[S.lang] || v.ru || Object.values(v).find(Boolean) || '');
const setLoc = (old, val) => Object.assign({}, old && typeof old === 'object' ? old : {}, { [S.lang]: val });

/* ---------- Обновление содержимого каталога до версии SEED_V (см. блок SEED_PATCH) ---------- */
/* Каждая версия (SEED_PATCHES[2], [3], …) применяется один раз: к записи — только версии новее её seedv */
const SEEDV = window.SEED_V || 1, PATCHES = window.SEED_PATCHES || { 2: window.SEED_PATCH || {} };
function upgradeRes(list) {
  const top = Math.max(0, ...list.map(r => r.seedv || 0));
  if (top >= SEEDV) return null;                                       // уже обновлено
  const L10N = ['t', 'd', 'g', 'i'], merge = (r, p) => {
    const o = Object.assign({}, r);
    for (const k in p) { if (k === 'add') continue; o[k] = L10N.includes(k) ? Object.assign({}, r[k] && typeof r[k] === 'object' ? r[k] : {}, p[k]) : p[k]; }
    return o;
  };
  let out = list.slice();
  for (let v = 2; v <= SEEDV; v++) {
    const P = PATCHES[v] || {}; if (v <= top) continue;
    out = out.map(r => (P[r.id] && (r.seedv || 1) < v) ? merge(r, P[r.id]) : r);
    Object.keys(P).forEach(id => { if (P[id].add && !out.some(r => r.id === +id)) out.push(merge({ id: +id, url: '' }, P[id])); });
  }
  const ids = new Set(Object.values(PATCHES).flatMap(P => Object.keys(P).map(Number)).concat(SEED.RES.map(r => r.id)));
  return out.map(r => ids.has(r.id) ? Object.assign(r, { seedv: SEEDV }) : r);
}

/* ---------- Каталог: загрузка, миграция со старой версии ---------- */
(function initRes() {
  let r = store.get('eh_res', null);
  if (!r) {
    const v1 = store.get('eduhub_v1', null);          // старая версия платформы
    if (v1 && Array.isArray(v1.res) && v1.res.length) {
      const L = { 'Школьники': 'school', 'Бакалавры': 'bach', 'Магистранты': 'master', 'Преподаватели': 'pro' };
      const Y = { 'Видео': 'video', 'Инфографика': 'infographic', 'WebAR-сцена': 'ar', 'Симулятор': 'trainer', 'Тест': 'test' };
      const D = { 'Информатика': 'ict', 'Физика': 'phys', 'Математика': 'math' };
      const demoT = ['Линейная регрессия: интерактив', 'Модель атома в AR', 'Теорема Пифагора: алгоритм доказательства', 'Проектирование интерактивного видео'];
      const mine = v1.res.filter(o => !demoT.includes(o.t)).map((o, i) => ({ id: 2000 + i, t: { ru: o.t }, d: { ru: o.d || '' }, g: { ru: o.g || '' }, disc: D[o.s] || 'dped', fmt: Y[o.y] || 'manual', lvl: L[o.l] || 'bach',
        tags: o.tg || [], updated: today(), url: /^https?:/.test(o.u || '') ? o.u : '', body: o.body || '' }));
      r = mine.concat(clone(SEED.RES));
    } else r = clone(SEED.RES);
  }
  const up = upgradeRes(r);
  if (up) { r = up; store.set('eh_res', r); }
  S.res = r;
})();
const saveRes = () => { if (!store.set('eh_res', S.res)) toast('Не удалось сохранить: нет места в браузере'); if (CLOUD) syncRes(); };
const saveWorks = () => store.set('eh_works', S.works);
const saveFavs = () => store.set('eh_favs', S.favs);
const saveLog = () => store.set('eh_arlog', S.alog);

/* ---------- Тосты и модальные окна ---------- */
let toastT;
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400); }
let modalCleanup = null;
/* Доступность окон: заголовок связан с диалогом, фокус остаётся внутри окна, после закрытия возвращается туда, откуда открыли */
let modalReturn = null;
function openModal(html, wide) {
  const m = $('modal');
  const cls = typeof wide === 'string' ? wide : wide ? 'wide' : '';
  if (!m.classList.contains('on')) modalReturn = document.activeElement;
  m.innerHTML = `<div class="dialog ${cls}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  m.classList.add('on'); document.body.style.overflow = 'hidden';
  const dlg = m.querySelector('.dialog'), h = dlg.querySelector('h2'); if (h) { h.id = 'dlg-title'; dlg.setAttribute('aria-labelledby', 'dlg-title'); }
  const f = m.querySelector('[data-autofocus]'); (f || dlg).focus({ preventScroll: true });
}
function closeModal() {
  const m = $('modal'); m.classList.remove('on'); m.innerHTML = ''; document.body.style.overflow = '';
  if (modalCleanup) { modalCleanup(); modalCleanup = null; }
  if (modalReturn && document.body.contains(modalReturn)) try { modalReturn.focus({ preventScroll: true }); } catch (e) {}
  modalReturn = null;
}
document.addEventListener('keydown', e => {          // Tab не выпускает фокус из открытого окна
  if (e.key !== 'Tab' || !$('modal').classList.contains('on')) return;
  const items = [...$('modal').querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),iframe')].filter(el => el.offsetParent !== null);
  if (!items.length) return; const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && (document.activeElement === first || !$('modal').contains(document.activeElement))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
$('modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('modal').classList.contains('on')) closeModal(); });
const dlgHead = (title) => `<div class="dlg-head"><h2>${title}</h2><button class="btn sm" data-close aria-label="${tr('close')}">✕</button></div>`;
document.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });

/* Скачивание текстового/бинарного содержимого */
function dl(name, data, mime) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'text/plain;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- Навигация ---------- */
const ICON = {
  dash: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cat: '<path d="M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M8 8h7M8 12h7"/>',
  cls: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c2.9.3 5 2.6 5 5.8"/>',
  inf: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  vid: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z"/>',
  ar: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
  pack: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  game: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4M15.5 11.5h.01M18 13.5h.01"/>'
};
const VIEWS = [['dash', '--brand'], ['cat', '--m-cat'], ['cls', '--m-cls'], ['pack', '--m-pack'], ['game', '--m-game'], ['inf', '--m-inf'], ['vid', '--m-vid'], ['ar', '--m-ar'], ['me', '--brand']];
let CUR = 'dash';
/* EduVideo Builder — инструмент преподавателя: студентам раздел не показывается */
const canVid = () => !!(ME && ME.role === 'teacher');
const viewHidden = id => id === 'me' || (['vid', 'pack', 'game'].includes(id) && ME && !canVid());   // «Пакет по теме» — тоже инструмент преподавателя
function navHTML() {
  return VIEWS.filter(v => !viewHidden(v[0])).map(([id, c]) => `<button class="nav-btn ${CUR === id ? 'on' : ''}" style="--mod:var(${c})" data-go="${id}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[id]}</svg><span>${tr('nav_' + id)}</span></button>`).join('');
}
function renderNav() {
  $('rail').innerHTML = `<button class="logo" data-go="dash"><span class="logo-mark"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.500 6-3v-4.500"/></svg></span><span>EduHub<small>Studio</small></span></button><div class="nav-sec">${tr('nav_sec')}</div>${navHTML()}<div class="rail-foot">${railUser()}<div class="ver">v3 · ${CLOUD ? `<span class="sdot" id="syncDot" data-s="${SYNC_STATE}" title="${tr('sync_' + SYNC_STATE)}"></span>☁ ${tr('offline_c')}` : tr('offline')}</div></div>`;
  $('tabbar').innerHTML = navHTML();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
function go(v, noHash) {
  if (!VIEWS.some(x => x[0] === v)) v = 'dash';
  if (v === 'me' && !ME) { v = 'dash'; setTimeout(() => authOpen('login'), 0); }
  CUR = v;
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 's-' + v));
  renderNav(); $('vtitle').textContent = tr('nav_' + v); if (typeof todoBadge === 'function' && TODO.list) todoBadge();
  if (!noHash) history.replaceState(null, '', '#' + v);
  if (v === 'dash') renderDash();
  if (v === 'cat') renderCat();
  if (v === 'inf') infRender();
  if (v === 'vid') { if (canVid()) vidShow(); else vidLocked(); }
  if (v === 'ar') arShow();
  if (v === 'me') renderMe();
  if (v === 'cls') renderCls();
  if (v === 'pack') packShow();
  if (v === 'game') gmShow();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== CUR) go(h, true); });

/* ---------- Тема, язык, режим ---------- */
function applyStatic() {
  document.documentElement.lang = S.lang;
  document.documentElement.classList.toggle('dark', S.dark);
  document.querySelectorAll('[data-i18n]').forEach(el => el.textContent = tr(el.dataset.i18n));
  document.querySelectorAll('[data-i18n-ph]').forEach(el => el.placeholder = tr(el.dataset.i18nPh));
  $('lang').value = S.lang;
  $('roleBtn').innerHTML = (S.admin ? '👨‍🏫' : '🎓') + ' <span class="lbl">' + tr(S.admin ? 'admin' : 'student') + '</span>';
  $('roleBtn').classList.toggle('hide', !(ME && ME.role === 'teacher'));
  $('addBtn').classList.toggle('hide', !S.admin);
  $('tbBtn').classList.toggle('hide', !S.admin);
  renderAcc(); if (typeof gemHeadUI === 'function') gemHeadUI(false);
  $('themeBtn').textContent = S.dark ? '☀️' : '🌙';
  const mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = S.dark ? '#10141b' : '#2f4b9a';
}
$('themeBtn').onclick = () => { S.dark = !S.dark; store.set('eh_dark', S.dark); applyStatic(); };
$('lang').onchange = e => { S.lang = e.target.value; store.set('eh_lang', S.lang); closeModal(); applyStatic(); go(CUR, true); };
$('roleBtn').onclick = () => { if (!ME || ME.role !== 'teacher') return; S.admin = !S.admin; store.set('eh_admin', S.admin); applyStatic(); if (CUR === 'cat') renderCatGrid(); toast(tr(S.admin ? 'roleOn' : 'roleOff')); };

/* ---------- Поделиться / статус HTTPS ---------- */
$('shareBtn').onclick = () => {
  const url = location.href.split('#')[0], https = location.protocol === 'https:';
  const secure = window.isSecureContext, cam = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  openModal(`${dlgHead('🔗 ' + tr('share'))}<div class="dlg-body">
    <p style="word-break:break-all"><b>${esc(url)}</b></p>
    <div class="share-checks">
      <div class="notice ${https ? 'ok' : 'warn'}">${https ? '✓ HTTPS активен' : '⚠ Протокол ' + esc(location.protocol) + ' — опубликуйте сайт по HTTPS (GitHub Pages, Netlify, Vercel)'}</div>
      <div class="notice ${secure ? 'ok' : 'warn'}">${secure ? '✓ Безопасный контекст (isSecureContext) — браузер разрешит камеру' : '⚠ Небезопасный контекст — браузер заблокирует камеру для WebAR'}</div>
      <div class="notice ${cam ? 'ok' : 'warn'}">${cam ? '✓ API камеры (getUserMedia) доступно' : '⚠ API камеры недоступно в этом браузере или контексте'}</div></div>
    <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><div id="qr" style="background:#fff;padding:10px;border-radius:12px;min-width:140px;min-height:140px"></div>
    <div style="flex:1;min-width:200px"><p class="muted">Отсканируйте QR-код камерой телефона, затем откройте «WebAR» и наведите камеру на маркер Hiro на экране компьютера.</p><button class="btn p" id="cpBtn">📋 Скопировать ссылку</button></div></div></div>`);
  try { new QRCode($('qr'), { text: url, width: 150, height: 150 }); } catch (e) { $('qr').textContent = 'QR недоступен (нет сети)'; }
  $('cpBtn').onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('Ссылка скопирована'), () => toast('Скопируйте ссылку вручную')); };
};

/* ---------- Резервная копия ---------- */
function backupExport() {
  dl('eduhub-backup-' + today() + '.json', JSON.stringify({ app: 'eduhub', v: 3, res: S.res, works: S.works, favs: S.favs, video: store.get('eh_video', null), arlog: S.alog, pack: store.get('eh_pack', null) }, null, 1), 'application/json');   // ключ Gemini в копию не попадает
}
function backupImport(file) {
  file.text().then(t => {
    let j; try { j = JSON.parse(t); } catch (e) { return toast('Файл не похож на резервную копию'); }
    // Принимаем и копию платформы (app:'eduhub'), и экспорт «Моих работ» инфографики (app:'infourok')
    if (j.app === 'infourok' && Array.isArray(j.works)) { infImport(j.works); return; }
    if (j.app !== 'eduhub' || !Array.isArray(j.res)) return toast('Файл не похож на резервную копию');
    openModal(`${dlgHead('Импорт резервной копии')}<div class="dlg-body"><p>Текущие данные будут <b>заменены</b> данными из файла: ресурсов — ${j.res.length}, инфографик — ${(j.works || []).length}.</p><div class="row tight"><button class="btn" data-close>Отмена</button><button class="btn p" id="impOk">Заменить данные</button></div></div>`);
    $('impOk').onclick = () => {
      S.res = j.res; S.works = j.works || []; S.favs = j.favs || []; S.alog = j.arlog || [];
      saveRes(); saveWorks(); saveFavs(); saveLog(); if (j.video) store.set('eh_video', j.video); if (j.pack) { store.set('eh_pack', j.pack); PK = Object.assign(pkDef(), j.pack); }
      closeModal(); vidLoad(); go(CUR, true); toast('Данные импортированы');
    };
  });
}

/* ---------- Дашборд ---------- */
function renderDash() {
  const rec = [...S.res].sort((a, b) => (b.updated || '').localeCompare(a.updated || '')).slice(0, 5);
  const vb = (store.get('eh_video', null) || { blocks: [] }).blocks.length;
  const mods = [['cat', '--m-cat', '📚'], ['cls', '--m-cls', '👥'], ['pack', '--m-pack', '⚡'], ['game', '--m-game', '🎮'], ['inf', '--m-inf', '📊'], ['vid', '--m-vid', '🎬'], ['ar', '--m-ar', '🕶']].filter(m => !viewHidden(m[0]));
  const hist = (store.get('eh_hist', []) || []).map(id => S.res.find(r => r.id === id)).filter(Boolean).slice(0, 5);
  const rowR = r => `<div class="list-row" data-open="${r.id}"><span class="ico">${(TAX.fmt[r.fmt] || {}).icon || '📄'}</span><div style="min-width:0"><b>${esc(loc(r.t))}</b><br><small>${esc(((TAX.disc[r.disc] || {})[S.lang]) || '')} · ${esc(((TAX.lvl[r.lvl] || {})[S.lang]) || '')}</small></div></div>`;
  const h = new Date().getHours(), hi = tr(h < 5 ? 'gr_n' : h < 12 ? 'gr_m' : h < 18 ? 'gr_d' : 'gr_e');
  $('s-dash').innerHTML = `
  ${ME && ME.pending && ME.role !== 'teacher' ? `<div class="guest-banner"><p>⏳ <b>${tr('rq_wait')}</b></p><button class="btn" data-go="me">${tr('nav_me')}</button></div>` : ''}
  <div data-todo></div>
  ${ME ? '' : `<div class="guest-banner"><p>👋 <b>${tr('gb_t')}</b> <span class="muted">${tr('gb_x')}</span></p><div class="row tight"><button class="btn" data-auth="login">${tr('a_login')}</button><button class="btn grad" data-auth="register">${tr('a_register')}</button></div></div>`}
  <div class="hero"><div class="greet">${ME ? avatarHTML(ME) + ' ' + esc(hi) + ', ' + esc(ME.name.split(' ')[0]) : '✨ EduHub Studio'}</div><h1>${tr('hero_t')}</h1><p>${tr('hero_x')}</p>
    <div class="row tight" style="margin-top:18px"><button class="btn" data-go="cat">${tr('go_cat')}</button><button class="btn g" data-go="ar">${tr('go_ar')}</button></div>
    <div class="hero-orb" aria-hidden="true"><span>📚</span><span>📊</span><span>🎬</span><span>🕶️</span></div></div>
  <div class="grid" style="margin-bottom:18px;grid-template-columns:repeat(auto-fit,minmax(215px,1fr))">${mods.map(([id, c, ic]) => `<button class="mod-card" style="--mod:var(${c})" data-go="${id}"><span class="go">→</span><span class="ico">${ic}</span><h3>${tr('nav_' + id)}</h3><p>${tr('m_' + id)}</p></button>`).join('')}</div>
  <div class="grid s" style="margin-bottom:18px">
    <div class="stat"><i>📚</i><b>${S.res.length}</b><span>${tr('st_res')}</span></div>
    <div class="stat"><i>📊</i><b>${S.works.length}</b><span>${tr('st_inf')}</span></div>
    <div class="stat"><i>♥</i><b>${S.favs.length}</b><span>${tr('st_fav')}</span></div>
    <div class="stat"><i>🎬</i><b>${vb}</b><span>${tr('st_vid')}</span></div></div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
    <div><div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><h3>${tr('recent')}</h3><button class="btn sm" data-go="cat">${tr('all_res')}</button></div>
      ${rec.map(rowR).join('')}</div>
    ${hist.length ? `<div class="card"><h3>${tr('hist')}</h3>${hist.map(rowR).join('')}</div>` : ''}</div>
    <div>${gemDashCard()}<div class="card"><h3>${tr('backup')}</h3><p class="muted">${tr('backup_x')}</p><div class="row tight"><button class="btn p" id="bkExp" style="--mod:var(--brand)">${tr('b_exp')}</button><button class="btn" id="bkImp">${tr('b_imp')}</button><input type="file" id="bkFile" accept=".json,application/json" class="hide"></div></div>
    <div class="card" style="background:var(--brand-soft)"><h3>${tr('prin_t')}</h3><p style="margin:0">${tr('prin_x')}</p></div></div></div>`;
  if ($('dashGem')) $('dashGem').onclick = gemOpen;
  $('bkExp').onclick = backupExport; $('bkImp').onclick = () => $('bkFile').click();
  $('bkFile').onchange = e => { if (e.target.files[0]) backupImport(e.target.files[0]); e.target.value = ''; };
  $('s-dash').querySelectorAll('[data-open]').forEach(el => el.onclick = () => openViewer(+el.dataset.open));
  todoMount($('s-dash').querySelector('[data-todo]'), true);
}
