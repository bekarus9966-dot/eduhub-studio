/* EduHub Studio · 19a. ГЕНЕРАТОР ПАКЕТА РЕСУРСОВ ПО ТЕМЕ (Gemini + шаблонный режим) */
/* =========================================================
   19a. «⚡ ПАКЕТ ПО ТЕМЕ»
   ---------------------------------------------------------
   Преподаватель за один проход собирает комплект материалов к занятию:
     card  — карточка / конспект ЦОР (цель, понятия, структура, задание, критерии);
     inf   — инфографика (блоки под шаблон студии);
     video — сценарий и раскадровка видео (каркас выбранного вида);
     test  — мини-тест (вопросы, варианты, пояснения, критерии проверки);
     ar    — идея WebAR-объекта (модель, подсказка, учебное задание с маркером);
     game  — игра по теме выбранного вида геймификации (движок и конструктор — 19d/19e).
   Каждая часть генерируется отдельным запросом к Gemini (gemJSON из модуля 3a):
   если ИИ недоступен или ответ некорректен — только эта часть собирается по шаблону.
   Результат редактируется прямо в карточках и хранится в localStorage (ключ eh_pack).
   ========================================================= */

/* ---------- Справочники ---------- */
const PK_FMTS = [
  ['card', '📘', 'Карточка / конспект ЦОР', 'Цель, ключевые понятия, структура, задание'],
  ['slides', '🖥', 'Презентация по теме', '8–12 слайдов с заметками докладчика — целиком от Gemini'],
  ['inf', '📊', 'Инфографика', 'Структурированные блоки под шаблоны студии'],
  ['video', '🎬', 'Сценарий и раскадровка видео', 'Каркас выбранного вида видео'],
  ['test', '✅', 'Мини-тест / контрольные задания', 'Вопросы, варианты, критерии проверки'],
  ['ar', '🕶', 'Идея WebAR-объекта', '3D-модель, подсказка, задание с маркером'],
  ['game', '🎮', 'Игра по теме (геймификация)', 'Уровни, квест, квест-комната, битва или ситуации выбора']
];
const PK_LVL = {   // уровень → [название, кто учится, глаголы результата, длительность занятия, аудитория EduVideo]
  school: ['Школьники', 'обучающиеся', ['объяснить своими словами', 'привести собственный пример', 'решить типовую задачу'], 45, 'school2'],
  bach: ['Бакалавры', 'студенты', ['объяснить ключевые понятия', 'применить метод в учебной задаче', 'сравнить подходы и выбрать подходящий'], 80, 'bach'],
  master: ['Магистранты', 'магистранты', ['проанализировать подходы', 'обосновать выбор метода', 'спроектировать решение исследовательской задачи'], 80, 'master'],
  pro: ['Преподаватели', 'слушатели', ['подобрать ЦОР под цель занятия', 'спроектировать фрагмент занятия', 'оценить ресурс по педагогическим критериям'], 90, 'pro']
};
/* Пять шаблонов инфографики, под которые генерируются блоки (тип → название) */
const PK_INF = { timeline: 'Таймлайн', compare: 'Сравнение «До / После»', process: 'Алгоритм / блок-схема', mindmap: 'Структура понятия', stats: 'Статистика урока' };

/* ---------- Состояние (сохраняется между сеансами) ---------- */
const pkDef = () => ({ disc: 'ict', discOther: '', topic: '', lvl: 'bach', fmts: PK_FMTS.map(f => f[0]), vtype: 'lecture', infType: 'auto', gkind: 'levels', res: null });
let PK = Object.assign(pkDef(), store.get('eh_pack', null) || {});
if (!PK.v2) { PK.v2 = 1; if (!PK.fmts.includes('slides')) PK.fmts.splice(1, 0, 'slides'); }   // новый формат включён по умолчанию
if (!PK.v3) { PK.v3 = 1; if (!PK.fmts.includes('game')) PK.fmts.push('game'); PK.gkind = PK.gkind || 'levels'; }
const pkSave = () => store.set('eh_pack', PK);
const pkDiscName = () => PK.disc === 'other' ? (PK.discOther.trim() || 'Свой предмет') : loc(TAX.disc[PK.disc]) || '';
const pkTopic = () => (PK.res && PK.res.meta.topic) || PK.topic.trim() || 'тема занятия';
const pkLv = () => PK_LVL[(PK.res && PK.res.meta.lvl) || PK.lvl] || PK_LVL.bach;

/* =========================================================
   1. ШАБЛОННЫЙ РЕЖИМ: методические заготовки без ИИ
   Содержание по теме преподаватель уточняет сам — места для этого помечены «…».
   ========================================================= */
const PK_TPL = {
  card(T, L) {
    const d = L[3], m = k => Math.max(3, Math.round(d * k));
    return {
      goal: `После занятия ${L[1]} смогут: ${L[2][0]} темы «${T}», ${L[2][1]} и ${L[2][2]}.`,
      concepts: [
        { term: T, def: 'Главное понятие занятия: определение простыми словами и 2–3 существенных признака (…).' },
        { term: 'Существенные признаки', def: 'По каким признакам «' + T + '» отличается от близких понятий (…).' },
        { term: 'Пример и контрпример', def: 'Случай, где понятие применимо, и похожий случай, где нет (…).' },
        { term: 'Область применения', def: 'Где ' + L[1] + ' встретят тему в учёбе и профессии (…).' }
      ],
      structure: [
        { stage: 'Мотивация: проблемная ситуация', min: m(0.08), act: 'Обсуждают ситуацию, где без темы «' + T + '» не обойтись, формулируют вопрос' },
        { stage: 'Актуализация опорных знаний', min: m(0.08), act: 'Вспоминают, что уже знают; отвечают на 2–3 вопроса-разминки' },
        { stage: 'Новый материал', min: m(0.3), act: 'Составляют опорный конспект или схему понятия по ходу объяснения' },
        { stage: 'Практика', min: m(0.3), act: 'Решают задачи от простой к сложной, сверяют решение с образцом' },
        { stage: 'Проверка понимания', min: m(0.12), act: 'Проходят мини-тест, разбирают ошибки' },
        { stage: 'Рефлексия', min: m(0.06), act: 'Отвечают: что понял, где применю, что осталось непонятным' }
      ],
      task: `Самостоятельно: подберите (или решите) задачу по теме «${T}», в которой нужно ${L[2][1]}. Запишите ход решения и объясните каждый шаг.`,
      criteria: ['Верно использованы ключевые понятия темы', 'Решение доведено до ответа, шаги обоснованы', 'Приведён собственный пример', 'Сделан вывод о границах применимости']
    };
  },
  inf(T, L, type) {
    const t = PK_INF[type] ? type : 'mindmap';
    const D = {
      timeline: { title: 'Этапы освоения темы «' + T + '»', items: [
        { date: 'Этап 1', title: 'Проблема', text: 'Зачем нужна тема «' + T + '»' }, { date: 'Этап 2', title: 'Понятия', text: 'Определения и признаки' },
        { date: 'Этап 3', title: 'Практика', text: 'Решение задач по образцу' }, { date: 'Этап 4', title: 'Контроль', text: 'Мини-тест и рефлексия' }] },
      compare: { title: '«' + T + '»: до и после занятия', leftTitle: 'До', rightTitle: 'После',
        left: ['Знаю термин понаслышке', 'Путаю с близкими понятиями', 'Не вижу, где применить'],
        right: ['Объясняю понятие своими словами', 'Различаю по существенным признакам', 'Применяю в учебной задаче'] },
      process: { title: 'Алгоритм работы с темой «' + T + '»', steps: [
        { title: 'Прочитай условие', text: 'Выдели данные и вопрос' }, { title: 'Определи понятие', text: 'Какое понятие темы здесь работает' },
        { title: 'Примени метод', text: 'Действуй по шагам образца' }, { title: 'Проверь результат', text: 'Сверь ответ с условием' }] },
      mindmap: { title: 'Структура понятия', center: T, branches: [
        { title: 'Определение', items: ['Суть понятия', 'Ключевые слова'] }, { title: 'Признаки', items: ['Существенные', 'Несущественные'] },
        { title: 'Примеры', items: ['Пример', 'Контрпример'] }, { title: 'Применение', items: ['В учёбе', 'В профессии'] }] },
      stats: { title: 'Занятие «' + T + '» в цифрах', cards: [
        { value: String(L[3]), label: 'минут занятия' }, { value: '4', label: 'ключевых понятия' }, { value: '5', label: 'вопросов мини-теста' }, { value: '80%', label: 'цель: верных ответов' }] }
    };
    return { type: t, data: D[t] };
  },
  video(T, L, vtype) {
    const Ty = evbType(vtype), fill = s => String(s || '').replace(/\{T\}/g, T).replace(/\{G\}|\{R\}|\{P\}/g, '…');
    return { type: Ty.key, goal: `После видео ${L[1]} смогут ${L[2][0]} темы «${T}».`,
      blocks: Ty.s.map(t => { const R = roleOf(t); return { t, txt: /^Шаг \d/.test(t) ? t + ': …' : fill(R[3]), scr: R[4], act: R[5], vis: R[6] }; }) };
  },
  test(T, L) {
    return {
      questions: [
        { q: `Какое определение понятия «${T}» верное?`, a: ['… (верное определение)', '… (типичная ошибка: смешение с близким понятием)', '… (слишком узкое определение)', '… (неверное)'], c: 0, e: 'Верное определение содержит все существенные признаки понятия.' },
        { q: `Какой из примеров относится к теме «${T}»?`, a: ['… (верный пример)', '… (контрпример)', '… (внешне похожий случай)'], c: 0, e: 'Пример подходит, если в нём есть существенные признаки понятия.' },
        { q: 'Какой шаг алгоритма выполняется первым?', a: ['Выделить данные и вопрос', 'Сразу записать ответ', 'Проверить результат', 'Выбрать оформление'], c: 0, e: 'Сначала анализируем условие, затем выбираем метод.' },
        { q: 'Какая ошибка встречается чаще всего при работе с темой?', a: ['… (типичная ошибка)', '… (редкая ошибка)', 'Ошибок не бывает'], c: 0, e: 'Разберите эту ошибку на занятии отдельно.' },
        { q: `Где ${L[1]} могут применить тему «${T}»?`, a: ['… (реальная ситуация применения)', 'Нигде, это чистая теория', '… (неподходящая ситуация)'], c: 0, e: 'Связь с практикой повышает мотивацию.' }
      ],
      criteria: ['5 из 5 — тема усвоена, можно переходить к следующей', '4 из 5 — разобрать ошибку с пояснением', '3 и меньше — повторить новый материал и пройти тест ещё раз']
    };
  },
  slides(T, L) {
    const S = (h, md, notes, ic) => ({ h, md, notes: notes || '', ic: ic || '' });
    return { slides: [
      S(T, `**${pkDiscName()}** · ${L[0]}\n\n> Чему научимся: ${L[2][0]}, ${L[2][1]}.`, 'Поприветствуйте аудиторию, назовите тему и цель занятия.', '🎯'),
      S('Зачем это нужно', `- Проблемная ситуация, где без темы «${T}» не обойтись (…)\n- Вопрос к аудитории: как бы вы решили её сейчас?`, 'Дайте 1–2 минуты на обсуждение, запишите версии на доске.', '❓'),
      S('Что мы уже знаем', '- Опорное понятие 1 (…)\n- Опорное понятие 2 (…)\n- Как они связаны с новой темой', 'Короткая разминка: 2–3 вопроса на актуализацию знаний.', '🧩'),
      S('Ключевое понятие', `**${T}** — определение простыми словами (…)\n\n- Существенный признак 1\n- Существенный признак 2`, 'Попросите пересказать определение своими словами.', '📘'),
      S('Как это устроено', '1. Шаг / элемент 1 (…)\n2. Шаг / элемент 2 (…)\n3. Шаг / элемент 3 (…)', 'Покажите схему, разберите каждый элемент на примере.', '⚙️'),
      S('Пример', '**Условие:** … \n\n**Решение:** … \n\n**Ответ:** …', 'Решите пример вместе с аудиторией, проговаривая каждый шаг.', '✏️'),
      S('Типичные ошибки', '- Ошибка 1 и как её избежать (…)\n- Ошибка 2 и как её избежать (…)', 'Спросите, кто сталкивался с такими ошибками.', '⚠️'),
      S('Попробуйте сами', `Задание: ${L[2][1]} (…)\n\n> Критерий успеха: решение обосновано, ответ проверен.`, 'Работа в парах 5–7 минут, затем 2–3 пары показывают решение.', '🛠'),
      S('Проверим себя', '1. Вопрос на понимание (…)\n2. Вопрос на применение (…)\n3. Вопрос на перенос (…)', 'Можно провести как мини-тест из пакета.', '✅'),
      S('Итоги', `- Сегодня мы: ${L[2].join('; ')}\n- Где пригодится: …\n- Что осталось непонятным?`, 'Рефлексия: каждый называет одну мысль, которую унесёт с занятия.', '🏁')
    ] };
  },
  ar(T) {
    const t = T.toLowerCase(), pick = [['atom', /атом|электрон|ядр|протон|изотоп/], ['solar', /планет|солн|космос|орбит|астроном/], ['molecule', /молекул|вода|связ|химич|h2o|co2/],
      ['dna', /днк|ген|наслед|нуклеот|хромос/], ['globe', /земл|глобус|широт|материк|климат|географ/], ['graph', /функци|график|парабол|синус|уравнен/],
      ['solids', /многогран|куб|пирамид|призм|тел[аоу]|геометр|объём/]].find(p => p[1].test(t));
    const m = AR_MODELS.find(x => x.id === (pick ? pick[0] : 'custom'));
    return { model: m.id, prim: 'dodecahedron', color: '#2f6fdc', title: pick ? m.name + ': ' + T : T,
      hint: pick ? m.desc : `Объёмная модель к теме «${T}»: рассмотрите её со всех сторон и назовите главные элементы.`,
      q: pick ? m.q : `Какие элементы модели связаны с темой «${T}» и как?`,
      task: 'Наведите камеру на маркер Hiro, рассмотрите модель с трёх сторон, ответьте на вопрос и зарисуйте модель с подписями.' };
  },
  /* Игра: каркас выбранного вида геймификации из конструктора (19e-gamify.js) */
  game: (T, L, k) => ({ kind: k, title: T + ': ' + GM_KINDS[k].short.toLowerCase(), content: gmSkeleton(k, T) })
};

/* =========================================================
   2. ЗАПРОСЫ К GEMINI И ПРОВЕРКА ОТВЕТОВ
   validate возвращает нормализованные данные или null (тогда — шаблон).
   ========================================================= */
let PK_SRCRUN = null;   // источники текущей генерации: { ctx, mode } (см. 19c-sources.js)
const pkCtx = (T, L) => `Предмет: ${pkDiscName()}. Тема: «${T}». Аудитория: ${L[0].toLowerCase()} (длительность занятия ${L[3]} мин).` + (PK_SRCRUN ? srcPrompt(PK_SRCRUN.ctx, PK_SRCRUN.mode) : '');
/* Проверка блоков инфографики конкретного типа */
function pkInfValid(type, o) {
  if (!o || typeof o !== 'object') return null;
  const title = gStr(o.title, 120); if (!title) return null;
  const pairs = (a, k1, k2, n) => gArr(a).map(x => x && ({ [k1]: gStr(x[k1], 80), [k2]: gStr(x[k2], 160) })).filter(x => x && x[k1]).slice(0, n || 8);
  let d = null;
  if (type === 'timeline') { const it = gArr(o.items).map(x => x && { date: gStr(x.date, 40), title: gStr(x.title, 80), text: gStr(x.text, 160) }).filter(x => x && x.title).slice(0, 8); if (it.length >= 2) d = { title, items: it }; }
  if (type === 'process') { const st = pairs(o.steps, 'title', 'text', 8); if (st.length >= 2) d = { title, steps: st }; }
  if (type === 'compare') { const l = gArr(o.left).map(s => gStr(s, 120)).filter(Boolean).slice(0, 8), r = gArr(o.right).map(s => gStr(s, 120)).filter(Boolean).slice(0, 8); if (l.length && r.length) d = { title, leftTitle: gStr(o.leftTitle, 40) || 'До', rightTitle: gStr(o.rightTitle, 40) || 'После', left: l, right: r }; }
  if (type === 'mindmap') { const br = gArr(o.branches).map(b => b && { title: gStr(b.title, 60), items: gArr(b.items).map(s => gStr(s, 60)).filter(Boolean).slice(0, 4) }).filter(b => b && b.title).slice(0, 6).map(b => (b.items.length || b.items.push('…'), b)); if (br.length >= 2) d = { title, center: gStr(o.center, 60) || pkTopic(), branches: br }; }
  if (type === 'stats') { const c = pairs(o.cards, 'value', 'label', 6); if (c.length >= 2) d = { title, cards: c }; }
  return d;
}
const PK_INF_SHAPE = {
  timeline: '{"title":"…","items":[{"date":"этап или дата","title":"событие","text":"пояснение до 12 слов"}]} — 4–6 элементов',
  compare: '{"title":"…","leftTitle":"До","rightTitle":"После","left":["…"],"right":["…"]} — по 3–5 пунктов, пункты попарно соответствуют',
  process: '{"title":"…","steps":[{"title":"шаг","text":"пояснение до 10 слов"}]} — 4–6 шагов',
  mindmap: '{"title":"…","center":"центральное понятие","branches":[{"title":"ветвь","items":["узел","узел"]}]} — 4–6 ветвей по 2–3 узла',
  stats: '{"title":"…","cards":[{"value":"число или %","label":"что означает"}]} — 4 карточки'
};
function pkInfAuto(T) {   // выбор шаблона инфографики «по смыслу» темы, если преподаватель оставил «Авто»
  const t = T.toLowerCase();
  if (/истори|этап|развит|эволюц|войн|эпох|хронолог/.test(t)) return 'timeline';
  if (/алгоритм|решени|порядок|как |инструкц|метод|процедур/.test(t)) return 'process';
  if (/сравн|отличи|против|до и после|плюс|минус/.test(t)) return 'compare';
  if (/статист|итог|показател|результат|данн/.test(t)) return 'stats';
  return 'mindmap';
}
const PK_GEN = {
  card: (T, L) => gemJSON(`${pkCtx(T, L)}
Составь методическую карточку ЦОР для занятия. Структура JSON:
{"goal":"образовательная цель через наблюдаемые действия обучающегося (смогут …)","concepts":[{"term":"понятие","def":"определение простыми словами"}],"structure":[{"stage":"этап занятия","min":число минут,"act":"что делает обучающийся"}],"task":"самостоятельное задание с критерием успеха","criteria":["критерий оценивания"]}
4–6 понятий, 5–7 этапов (сумма минут ≈ ${L[3]}), 3–5 критериев. Понятия и определения — по существу темы, научно корректно.`,
    o => { const c = gArr(o.concepts).map(x => x && { term: gStr(x.term, 80), def: gStr(x.def, 300) }).filter(x => x && x.term).slice(0, 8),
      s = gArr(o.structure).map(x => x && { stage: gStr(x.stage, 80), min: Math.max(1, Math.min(120, parseInt(x.min, 10) || 5)), act: gStr(x.act, 300) }).filter(x => x && x.stage).slice(0, 10);
      return gStr(o.goal) && c.length >= 2 && s.length >= 3 ? { goal: gStr(o.goal, 500), concepts: c, structure: s, task: gStr(o.task, 800) || PK_TPL.card(T, L).task, criteria: gArr(o.criteria).map(x => gStr(x, 200)).filter(Boolean).slice(0, 8) } : null; },
    () => PK_TPL.card(T, L)),
  inf: (T, L, type) => gemJSON(`${pkCtx(T, L)}
Подготовь содержание инфографики «${PK_INF[type]}» по теме. Тексты короткие (подписи на макете). Структура JSON: ${PK_INF_SHAPE[type]}`,
    o => { const d = pkInfValid(type, o); return d ? { type, data: d } : null; }, () => PK_TPL.inf(T, L, type)),
  video: (T, L, vtype) => { const Ty = evbType(vtype); return gemJSON(`${pkCtx(T, L)}
Напиши сценарий и раскадровку образовательного видео вида «${Ty.name}» (${Ty.desc}). Педагогический каркас — блоки строго в этом порядке: ${Ty.s.map((s, i) => (i + 1) + '. ' + s).join('; ')}.
Структура JSON: {"goal":"цель видео через действие обучающегося","blocks":[{"t":"название блока из каркаса","txt":"текст диктора 2–4 предложения","scr":"что на экране","act":"действие обучающегося","vis":"визуальный материал"}]} — ровно ${Ty.s.length} блоков.`,
    o => { const b = gArr(o.blocks).map(x => x && { t: gStr(x.t, 80), txt: gStr(x.txt, 1200), scr: gStr(x.scr, 400), act: gStr(x.act, 400), vis: gStr(x.vis, 400) }).filter(x => x && x.txt);
      if (b.length < Math.min(3, Ty.s.length)) return null;
      return { type: Ty.key, goal: gStr(o.goal, 400) || PK_TPL.video(T, L, vtype).goal, blocks: b.slice(0, 14).map((x, i) => Object.assign(x, { t: Ty.s[i] || x.t || 'Блок ' + (i + 1) })) }; },
    () => PK_TPL.video(T, L, vtype)); },
  test: (T, L) => gemJSON(`${pkCtx(T, L)}
Составь мини-тест на понимание (не на запоминание): 5 вопросов, у каждого 3–4 варианта, ровно один верный, правдоподобные дистракторы из типичных ошибок, короткое пояснение.
Структура JSON: {"questions":[{"q":"вопрос","a":["вариант","вариант","вариант"],"c":индекс верного варианта с нуля,"e":"пояснение"}],"criteria":["критерий проверки / шкала оценивания"]}`,
    o => { const q = gArr(o.questions).map(x => { if (!x) return null; const a = gArr(x.a).map(s => gStr(s, 300)).filter(Boolean).slice(0, 6), c = parseInt(x.c, 10);
      return gStr(x.q) && a.length >= 2 && c >= 0 && c < a.length ? { q: gStr(x.q, 500), a, c, e: gStr(x.e, 500) } : null; }).filter(Boolean).slice(0, 12);
      return q.length >= 3 ? { questions: q, criteria: gArr(o.criteria).map(s => gStr(s, 200)).filter(Boolean).slice(0, 6) } : null; },
    () => PK_TPL.test(T, L)),
  slides: (T, L) => gemJSON(`${pkCtx(T, L)}
Создай полноценную учебную презентацию по теме для преподавателя: 9–12 слайдов. Логика: титульный слайд с целью → мотивация/проблема → опорные знания → новый материал по существу темы (определения, законы/формулы/факты, схемы, примеры с решением) → типичные ошибки → практика для обучающихся → проверка понимания → итоги и рефлексия.
Требования: содержание научно корректное и конкретное (никаких заглушек «…»), на слайде не больше 60 слов, мысль — тезисами. В поле md используй Markdown: списки «- » и «1. », **жирный** (курсив не используй), цитату «> » для вывода, при необходимости простую таблицу «| a | b |». Формулы — обычным текстом (например U = I·R).
Структура JSON: {"slides":[{"h":"заголовок слайда до 8 слов","ic":"один эмодзи","md":"содержимое слайда в Markdown","notes":"заметки докладчика: что сказать и что спросить, 2–4 предложения"}]}`,
    o => { const sl = gArr(o.slides).map(x => x && { h: gStr(x.h, 120), ic: gStr(x.ic, 8), md: gStr(x.md, 1500).replace(/\\n/g, '\n').replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1$2'), notes: gStr(x.notes, 800) }).filter(x => x && x.h && x.md).slice(0, 16);
      return sl.length >= 5 ? { slides: sl } : null; },
    () => PK_TPL.slides(T, L)),
  ar: (T, L) => gemJSON(`${pkCtx(T, L)}
Предложи идею учебной WebAR-сцены на маркере Hiro. Выбери модель из списка: ${AR_MODELS.map(m => `${m.id} (${m.name})`).join(', ')}. Если ни одна не подходит — "custom" и простой примитив из: sphere, box, cone, cylinder, torus, dodecahedron.
Структура JSON: {"model":"id модели","prim":"примитив (для custom)","color":"#rrggbb","title":"заголовок подсказки до 6 слов","hint":"учебная подсказка 1–2 предложения","q":"вопрос на понимание","task":"учебное задание для работы с маркером"}`,
    o => { const m = AR_MODELS.find(x => x.id === gStr(o.model)); if (!m || !gStr(o.hint)) return null;
      return { model: m.id, prim: ['sphere', 'box', 'cone', 'cylinder', 'torus', 'dodecahedron'].includes(o.prim) ? o.prim : 'dodecahedron', color: /^#[0-9a-f]{6}$/i.test(o.color || '') ? o.color : '#2f6fdc',
        title: gStr(o.title, 80) || T, hint: gStr(o.hint, 400), q: gStr(o.q, 300) || m.q, task: gStr(o.task, 400) || PK_TPL.ar(T).task }; },
    () => PK_TPL.ar(T)),
  game: (T, L, k) => gemJSON(`${pkCtx(T, L)}
${gmTaskPrompt(k)}`,
    o => { const c = GM_VALID[k](o); return c ? { kind: k, title: gStr(o.title, 100) || PK_TPL.game(T, L, k).title, content: c } : null; },
    () => PK_TPL.game(T, L, k))
};

/* =========================================================
   3. РЕДАКТИРОВАНИЕ: поля карточек ↔ данные
   Списки редактируются построчно, части строки разделяются «|».
   ========================================================= */
const pkPipe = (arr, keys) => (arr || []).map(o => keys.map(k => o[k] == null ? '' : o[k]).join(' | ')).join('\n');
const pkUnpipe = (txt, keys) => String(txt).split('\n').map(l => l.trim()).filter(Boolean).map(l => { const p = l.split('|').map(s => s.trim()); const o = {}; keys.forEach((k, i) => o[k] = i === keys.length - 1 ? p.slice(i).join(' | ') : (p[i] || '')); return o; });
const pkLines = a => (a || []).join('\n'), pkUnlines = t => String(t).split('\n').map(s => s.trim()).filter(Boolean);
/* Описание полей каждой части: [ключ, подпись, вид, подсказка формата] */
const PK_FIELDS = {
  card: [['goal', 'Образовательная цель', 'text'], ['concepts', 'Ключевые понятия', 'pipe:term,def', 'Понятие | определение — по строке на понятие'],
    ['structure', 'Структура занятия', 'pipe:stage,min,act', 'Этап | минут | что делает обучающийся'], ['task', 'Задание', 'text'], ['criteria', 'Критерии оценивания', 'lines', 'по строке на критерий']],
  inf: {
    timeline: [['title', 'Заголовок', 'str'], ['items', 'Этапы', 'pipe:date,title,text', 'Дата или этап | событие | пояснение']],
    process: [['title', 'Заголовок', 'str'], ['steps', 'Шаги', 'pipe:title,text', 'Шаг | пояснение']],
    compare: [['title', 'Заголовок', 'str'], ['leftTitle', 'Левая колонка', 'str'], ['rightTitle', 'Правая колонка', 'str'], ['left', 'Пункты слева', 'lines'], ['right', 'Пункты справа', 'lines']],
    mindmap: [['title', 'Заголовок', 'str'], ['center', 'Центральное понятие', 'str'], ['branches', 'Ветви', 'mind', 'Ветвь: узел; узел']],
    stats: [['title', 'Заголовок', 'str'], ['cards', 'Показатели', 'pipe:value,label', 'Значение | что означает']]
  },
  test: [['criteria', 'Критерии проверки', 'lines', 'по строке на критерий']],
  ar: [['title', 'Заголовок подсказки', 'str'], ['hint', 'Учебная подсказка', 'text'], ['q', 'Вопрос для обучающегося', 'str'], ['task', 'Учебное задание с маркером', 'text']]
};
function pkGetF(o, k, kind) {
  const v = o[k];
  if (kind.startsWith('pipe:')) return pkPipe(v, kind.slice(5).split(','));
  if (kind === 'lines') return pkLines(v);
  if (kind === 'mind') return (v || []).map(b => b.title + ': ' + (b.items || []).join('; ')).join('\n');
  return v == null ? '' : String(v);
}
function pkSetF(o, k, kind, val) {
  if (kind.startsWith('pipe:')) { const keys = kind.slice(5).split(','); o[k] = pkUnpipe(val, keys); if (keys.includes('min')) o[k].forEach(r => r.min = parseInt(r.min, 10) || 5); }
  else if (kind === 'lines') o[k] = pkUnlines(val);
  else if (kind === 'mind') o[k] = pkUnlines(val).map(l => { const i = l.indexOf(':'); return { title: (i < 0 ? l : l.slice(0, i)).trim(), items: i < 0 ? ['…'] : l.slice(i + 1).split(';').map(s => s.trim()).filter(Boolean) }; });
  else o[k] = val;
}
const pkFieldHTML = (part, base, [k, l, kind, ph], val) => {
  const big = kind !== 'str', id = `pk-${part}-${k}`, rows = Math.min(10, Math.max(2, String(val).split('\n').length + (kind === 'text' ? 1 : 0)));
  return `<div class="field"><label class="f" for="${id}">${l}${ph ? ` <span class="muted" style="font-weight:400">· ${esc(ph)}</span>` : ''}</label>${big
    ? `<textarea id="${id}" rows="${rows}" data-pf="${part}" data-base="${base}" data-k="${k}" data-kind="${kind}">${esc(val)}</textarea>`
    : `<input id="${id}" value="${esc(val)}" data-pf="${part}" data-base="${base}" data-k="${k}" data-kind="${kind}">`}</div>`;
};
/* Перевод данных инфографики между шаблонами: общий вид — пары «заголовок / текст» */
function pkInfPairs(type, d) {
  if (type === 'timeline') return d.items.map(x => [x.title, x.text || x.date]);
  if (type === 'process') return d.steps.map(x => [x.title, x.text]);
  if (type === 'compare') return d.left.map((s, i) => [s, d.right[i] || '']);
  if (type === 'mindmap') return d.branches.map(b => [b.title, b.items.join(', ')]);
  return d.cards.map(x => [x.label, x.value]);
}
function pkInfConvert(from, to, d) {
  const P = pkInfPairs(from, d), t = d.title;
  if (to === 'timeline') return { title: t, items: P.map((p, i) => ({ date: 'Этап ' + (i + 1), title: p[0], text: p[1] })) };
  if (to === 'process') return { title: t, steps: P.map(p => ({ title: p[0], text: p[1] })) };
  if (to === 'compare') return { title: t, leftTitle: 'До', rightTitle: 'После', left: P.map(p => p[0]), right: P.map(p => p[1] || '…') };
  if (to === 'mindmap') return { title: t, center: d.center || pkTopic(), branches: P.slice(0, 6).map(p => ({ title: p[0], items: String(p[1] || '…').split(/,\s*/).slice(0, 3) })) };
  return { title: t, cards: P.slice(0, 6).map(p => ({ value: p[1] || '—', label: p[0] })) };
}

/* =========================================================
   4. ЭКСПОРТ: Markdown / текст / JSON для каждой части
   ========================================================= */
function pkMd(part) { const P = PK.res.parts[part]; return pkMd0(part) + srcRefsMd(P.refs); }
function pkMd0(part) {
  const P = PK.res.parts[part], d = P.d, T = pkTopic(), head = `# ${PK_FMTS.find(f => f[0] === part)[2]}: ${T}\n\n_${pkDiscName()} · ${pkLv()[0]}_\n\n`;
  if (part === 'card') return head + `## Образовательная цель\n\n${d.goal}\n\n## Ключевые понятия\n\n${d.concepts.map(c => `- **${c.term}** — ${c.def}`).join('\n')}\n\n` +
    `## Структура занятия\n\n| Этап | Мин | Действие обучающегося |\n|---|---|---|\n${d.structure.map(s => `| ${s.stage} | ${s.min} | ${s.act} |`).join('\n')}\n\n## Задание\n\n${d.task}\n\n## Критерии оценивания\n\n${d.criteria.map(c => '- ' + c).join('\n')}\n`;
  if (part === 'inf') { const x = d.data, t = PK_INF[d.type];
    const body = d.type === 'timeline' ? x.items.map(i => `- **${i.date}** — ${i.title}: ${i.text}`) : d.type === 'process' ? x.steps.map((s, i) => `${i + 1}. **${s.title}** — ${s.text}`)
      : d.type === 'compare' ? [`**${x.leftTitle}:**`, ...x.left.map(s => '- ' + s), '', `**${x.rightTitle}:**`, ...x.right.map(s => '- ' + s)]
      : d.type === 'mindmap' ? [`Центр: **${x.center}**`, ...x.branches.map(b => `- **${b.title}**: ${b.items.join('; ')}`)] : x.cards.map(c => `- **${c.value}** — ${c.label}`);
    return head + `Шаблон студии: ${t}\n\n## ${x.title}\n\n${body.join('\n')}\n`; }
  if (part === 'video') return head + `Вид видео: ${evbType(d.type).name}\n\n**Цель:** ${d.goal}\n\n## Раскадровка\n\n| № | Блок | Голос / текст | Что на экране | Действие обучающегося | Визуальный материал |\n|---|---|---|---|---|---|\n` +
    d.blocks.map((b, i) => `| ${i + 1} | ${b.t} | ${b.txt} | ${b.scr} | ${b.act} | ${b.vis} |`.replace(/\n/g, ' ')).join('\n') + '\n';
  if (part === 'slides') return head + d.slides.map((x, i) => `## Слайд ${i + 1}. ${x.ic ? x.ic + ' ' : ''}${x.h}\n\n${x.md}\n${x.notes ? `\n> _Заметки докладчика:_ ${x.notes}\n` : ''}`).join('\n');
  if (part === 'game') return head + `**Вид геймификации:** ${GM_KINDS[d.kind].ic} ${GM_KINDS[d.kind].name}\n\n**Игра:** ${d.title}\n\n${gmContentMd(d.kind, d.content)}`;
  if (part === 'test') return head + d.questions.map((q, i) => `### ${i + 1}. ${q.q}\n\n${q.a.map((a, j) => `- [${j === q.c ? 'x' : ' '}] ${a}`).join('\n')}\n\n_Пояснение:_ ${q.e || '—'}\n`).join('\n') + `\n## Критерии проверки\n\n${d.criteria.map(c => '- ' + c).join('\n')}\n`;
  const m = AR_MODELS.find(x => x.id === d.model) || AR_MODELS[0];
  return head + `**3D-модель:** ${m.em} ${m.name}${d.model === 'custom' ? ` (${d.prim}, цвет ${d.color})` : ''}\n**Маркер:** Hiro\n\n## ${d.title}\n\n${d.hint}\n\n**Вопрос:** ${d.q}\n\n**Учебное задание:** ${d.task}\n`;
}
const pkTxt = md => md.replace(/^#+\s*/gm, '').replace(/\*\*/g, '').replace(/(^|\s)_([^_\n]+)_/g, '$1$2').replace(/^\|[-| ]+\|$/gm, '').replace(/^\| ?|\s?\|$/gm, '').replace(/ \| /g, ' — ');
function pkDownload(part, ext) {
  const name = `${part}-${pkTopic().replace(/[<>:"/\\|?*]/g, ' ').slice(0, 40).trim()}.${ext}`, md = pkMd(part);
  if (ext === 'html') return dl(name, gmHTML(pkGame()), 'text/html;charset=utf-8');
  if (ext === 'json') dl(name, JSON.stringify({ app: 'eduhub-pack', part, topic: pkTopic(), disc: pkDiscName(), lvl: pkLv()[0], source: PK.res.parts[part].src, sources: PK.res.parts[part].refs || [], data: PK.res.parts[part].d }, null, 1), 'application/json');
  else dl(name, ext === 'md' ? md : pkTxt(md), ext === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8');
}

/* =========================================================
   5. ОТПРАВКА В МОДУЛИ И СОХРАНЕНИЕ В КАТАЛОГ
   ========================================================= */
const pkDiscKey = () => TAX.disc[PK.res.meta.disc] ? PK.res.meta.disc : 'dped';
function pkInfWork(d) {   // готовая «работа» студии инфографики из блоков пакета
  const tpl = INF.tpls.find(t => t.type === d.type), c = clone(tpl); c.data = clone(d.data); c.tname = PK_INF[d.type]; c.pal = 0; c.font = 0;
  c.fmt = ['compare', 'stats', 'mindmap', 'process'].includes(d.type) ? 'l' : 'p'; return c;
}
function pkVideoProject(d) {   // проект EduVideo Builder из сценария пакета
  const L = pkLv(), p = Object.assign(defVideo(), { type: d.type, topic: pkTopic(), goal: d.goal, aud: L[4], dur: Math.min(15, Math.max(3, Math.round(L[3] / 10))), made: true, tab: 'frame' });
  p.blocks = d.blocks.map(b => ({ id: evbId(), t: b.t, role: b.t, desc: roleOf(b.t)[2], time: '', txt: b.txt, scr: b.scr, act: b.act, vis: b.vis, x: {} }));
  return p;
}
function pkSend(part) {
  const d = PK.res.parts[part].d;
  if (part === 'slides') return openViewer(Object.assign(pkResource('slides'), { id: 'pk-preview' }));
  if (part === 'game') {
    const apply = () => { const k = d.kind; GMS.kind = k; GMS.topic = pkTopic(); GMS.grade = pkLv()[0]; GMS.title = d.title;
      if (TAX.disc[PK.res.meta.disc]) GMS.subj = PK.res.meta.disc; else { GMS.subj = 'other'; GMS.subjOther = PK.res.meta.discName || ''; }
      GMS.content[k] = clone(d.content); GMS.src[k] = PK.res.parts.game.src; GMS.note[k] = ''; gmSave(); closeModal(); go('game'); toast('Игра загружена в конструктор «🎮 Геймификация» — заполните методическую карту'); };
    if (!GMS.content[d.kind]) return apply();
    openModal(`${dlgHead('Загрузить в конструктор игр')}<div class="dlg-body"><p>В конструкторе уже есть игра вида «${esc(GM_KINDS[d.kind].short)}» по теме «${esc(GMS.topic || 'без темы')}». Её содержание будет заменено игрой из пакета.</p>
      <div class="row tight" style="justify-content:flex-end"><button class="btn" data-close>Отмена</button><button class="btn p" id="pkGmOk">Заменить</button></div></div>`);
    $('pkGmOk').onclick = apply; return;
  }
  if (part === 'inf') { go('inf'); infOpen(pkInfWork(d)); toast('Блоки загружены в шаблон «' + PK_INF[d.type] + '» — сохраните работу'); return; }
  if (part === 'video') {
    if (!canVid()) return toast('EduVideo Builder доступен преподавателям — войдите с ролью «Преподаватель»');
    const apply = () => { const p = pkVideoProject(d); V = p; evbRetime(); vidPersist(); closeModal(); go('vid'); toast('Каркас и раскадровка загружены в EduVideo Builder'); };
    if (!V.blocks.length) return apply();
    openModal(`${dlgHead('Загрузить в EduVideo Builder')}<div class="dlg-body"><p>В конструкторе уже есть проект «${esc(V.topic || 'без темы')}» (${V.blocks.length} блоков). Он будет заменён сценарием из пакета.</p>
      <p class="muted">Чтобы сохранить текущий проект, сначала скачайте его: EduVideo → «10. Экспорт» → «Проект (.json)».</p>
      <div class="row tight" style="justify-content:flex-end"><button class="btn" data-close>Отмена</button><button class="btn p" id="pkVidOk">Заменить проект</button></div></div>`);
    $('pkVidOk').onclick = apply; return;
  }
  if (part === 'ar') {
    go('ar'); if (d.model !== 'custom') arSelect(d.model);
    $('gmodel').value = d.model; genSync(); $('gprim').value = d.prim; $('gcol').value = d.color; $('gtitle').value = d.title; $('ghint').value = d.hint; $('gq').value = d.q;
    if ($('gtopic')) $('gtopic').value = pkTopic();
    setTimeout(() => $('gtitle').scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); toast('Параметры перенесены в генератор WebAR-шаблона'); return;
  }
  if (part === 'test') {
    if (!S.admin) return toast('Конструктор тестов доступен преподавателю в режиме редактирования');
    testBuilder(); TB.qs = clone(d.questions); TB.title = 'Мини-тест: ' + pkTopic(); TB.disc = pkDiscKey();
    $('tb-t').value = TB.title; $('tb-desc').value = 'Проверка понимания темы «' + pkTopic() + '»'; $('tb-d').value = TB.disc; tbDraw(); toast('Вопросы загружены в конструктор тестов'); return;
  }
}
/* Запись части пакета как ресурса каталога */
function pkResource(part) {
  const P = PK.res.parts[part], d = P.d, T = pkTopic(), lvl = PK.res.meta.lvl, disc = pkDiscKey(), tags = ['пакет по теме', T.toLowerCase().slice(0, 40)].concat(P.src === 'ai' ? ['gemini'] : []);
  const base = { disc, lvl, tags, updated: today(), pack: { id: pkPackId(), topic: T, part } };
  if (P.refs && P.refs.length) { base.sources = clone(P.refs); base.srcMode = P.srcMode; tags.push('по источникам'); }
  if (part === 'card') return Object.assign(base, { fmt: 'manual', t: { ru: 'Конспект: ' + T }, d: { ru: 'Карточка ЦОР: цель, ключевые понятия, структура занятия, задание и критерии.' }, g: { ru: d.goal }, body: pkMd('card') });
  if (part === 'inf') { const w = pkInfWork(d); w.savedId = 'w' + Date.now() + Math.random().toString(36).slice(2, 5); w.ts = Date.now(); S.works = [w, ...S.works]; saveWorks();
    return Object.assign(base, { fmt: 'infographic', t: { ru: d.data.title }, d: { ru: 'Инфографика «' + PK_INF[d.type] + '» по теме «' + T + '».' }, g: { ru: 'Визуально структурировать учебный материал' }, work: clone(w), link: { mod: 'inf', workId: w.savedId } }); }
  if (part === 'slides') return Object.assign(base, { fmt: 'slides', t: { ru: 'Презентация: ' + T }, d: { ru: `Презентация из ${d.slides.length} слайдов с заметками докладчика.` }, g: { ru: 'Объяснить новый материал по теме «' + T + '»' },
    i: { ru: 'Листайте стрелками ← →, ⛶ — показ во весь экран. Заметки докладчика — в файле .md.' }, slides: d.slides.map(x => ({ h: x.h, ic: x.ic, md: x.md, notes: x.notes })) });
  if (part === 'video') return Object.assign(base, { fmt: 'video', t: { ru: 'Сценарий видео: ' + T }, d: { ru: evbType(d.type).name + ': каркас и раскадровка.' }, g: { ru: d.goal }, body: pkMd('video'), project: pkVideoProject(d), link: { mod: 'vid' } });
  if (part === 'test') return Object.assign(base, { fmt: 'test', t: { ru: 'Мини-тест: ' + T }, d: { ru: `Тест: ${d.questions.length} вопросов с пояснениями.` }, g: { ru: 'Проверить понимание темы «' + T + '»' },
    i: { ru: 'Ответьте на все вопросы и нажмите «Проверить». ' + d.criteria.join(' ') }, quiz: clone(d.questions), quizCfg: { shuffle: false, shuffleOpts: true, time: 0, pass: 70 } });
  if (part === 'game') { const G2 = pkGame(), K = GM_KINDS[d.kind]; tags.push('геймификация', K.short.toLowerCase());
    return Object.assign(base, { fmt: 'game', t: { ru: d.title }, d: { ru: `${K.ic} ${K.short} по теме «${T}».` }, g: { ru: 'Закрепить тему «' + T + '» в игровой форме' },
      i: { ru: 'Играйте прямо здесь или скачайте HTML-модуль (⬇) и отправьте ученикам — он работает в любом браузере без интернета.' }, game: G2, body: pkMd('game') }); }
  return Object.assign(base, { fmt: 'ar', t: { ru: 'WebAR: ' + d.title }, d: { ru: d.hint }, g: { ru: d.q }, body: pkMd('ar'), link: { mod: 'ar', model: d.model } });
}
/* Пакет в каталоге: у всех ресурсов одного комплекта общий pack.id — в каталоге их можно выбрать одним фильтром */
const pkGame = () => { const d = PK.res.parts.game.d; return gmBuild(d.kind, d.content, { id: 'gpk' + pkPackId() + d.kind, title: d.title, subject: pkDiscName(), topic: pkTopic(), grade: pkLv()[0], outcome: '' }); };
const pkPackId = () => PK.res.meta.id || (PK.res.meta.id = 'pk' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
function pkToCatalog(parts) {
  if (!ME) return authOpen('login', tr('a_need_cat'));
  const bad = parts.filter(p => p === 'test' && PK.res.parts.test.d.questions.some(q => q.a.some(a => /^…/.test(a))));
  let upd = 0;
  parts.forEach(p => {
    const rec = pkResource(p), old = S.res.find(r => r.pack && r.pack.id === rec.pack.id && r.pack.part === p && r.author === UID);
    if (old) { Object.keys(old).forEach(k => { if (!['id', 'author', 'status'].includes(k)) delete old[k]; }); Object.assign(old, rec); upd++; }   // повторное сохранение обновляет ресурс, а не дублирует
    else addResource(rec);
    PK.res.parts[p].saved = true;
  });
  if (upd) saveRes();
  pkSave(); pkRender();
  toast((parts.length > 1 ? `В каталог ЦОР сохранено ресурсов: ${parts.length}` : 'Сохранено в каталог ЦОР') + (upd ? ` (обновлено: ${upd})` : '') + ' · пакет «' + pkTopic() + '»');
  if (bad.length) setTimeout(() => toast('⚠ В тесте остались заготовки «…» — допишите варианты в каталоге'), 2600);
}

/* =========================================================
   6. ИНТЕРФЕЙС
   ========================================================= */
function pkFormHTML() {
  const opt = o => Object.entries(TAX.disc).map(([k, l]) => `<option value="${k}" ${PK.disc === k ? 'selected' : ''}>${esc(loc(l))}</option>`).join('');
  return `<div class="card pk-form"><h3>Параметры занятия</h3>
    <div class="row">
      <div class="field"><label class="f" for="pk-disc">Предмет</label><select id="pk-disc">${opt()}<option value="other" ${PK.disc === 'other' ? 'selected' : ''}>Другой (вписать)…</option></select>
        <input id="pk-discO" class="${PK.disc === 'other' ? '' : 'hide'}" style="margin-top:6px" placeholder="Название предмета" value="${esc(PK.discOther)}"></div>
      <div class="field" style="flex:2 1 300px"><label class="f" for="pk-topic">Тема занятия / модуля *</label><input id="pk-topic" value="${esc(PK.topic)}" placeholder="Например: Закон Ома для участка цепи" required></div>
      <div class="field"><label class="f" for="pk-lvl">Уровень обучающихся</label><select id="pk-lvl">${Object.entries(PK_LVL).map(([k, l]) => `<option value="${k}" ${PK.lvl === k ? 'selected' : ''}>${l[0]}</option>`).join('')}</select></div>
    </div>
    <fieldset class="pk-fmts"><legend class="f">Форматы ресурсов</legend>
      ${PK_FMTS.map(([k, ic, n, x]) => `<label class="pk-fmt ${PK.fmts.includes(k) ? 'on' : ''}"><input type="checkbox" data-fmt="${k}" ${PK.fmts.includes(k) ? 'checked' : ''}><span class="ic">${ic}</span><span><b>${n}</b><small>${x}</small></span></label>`).join('')}
    </fieldset>
    <div id="src-wrap">${srcFormHTML()}</div>
    <div class="row">
      <div class="field ${PK.fmts.includes('video') ? '' : 'hide'}" id="pk-vtw"><label class="f" for="pk-vt">Вид видео</label><select id="pk-vt">${EVB_TYPES.map(t => `<option value="${t.key}" ${PK.vtype === t.key ? 'selected' : ''}>${t.icon} ${esc(t.name)}</option>`).join('')}</select></div>
      <div class="field ${PK.fmts.includes('inf') ? '' : 'hide'}" id="pk-itw"><label class="f" for="pk-it">Шаблон инфографики</label><select id="pk-it"><option value="auto">Авто — по смыслу темы</option>${Object.entries(PK_INF).map(([k, n]) => `<option value="${k}" ${PK.infType === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="field ${PK.fmts.includes('game') ? '' : 'hide'}" id="pk-gkw"><label class="f" for="pk-gk">Вид игры</label><select id="pk-gk">${Object.entries(GM_KINDS).map(([k, x]) => `<option value="${k}" ${PK.gkind === k ? 'selected' : ''}>${x.ic} ${esc(x.short)}</option>`).join('')}</select></div>
    </div>
    <div class="row tight" style="align-items:center"><button class="btn p lg" id="pk-go">⚡ Сгенерировать комплект</button>
      <span class="muted" id="pk-mode">${gemModeLabel()}${gemReady() ? '' : ' — <button class="linkbtn" id="pk-key">' + (CLOUD && !ME ? 'войдите или подключите свой ключ' : 'подключить Gemini') + '</button>'}</span></div>
    <div id="pk-prog" class="hide" role="status" aria-live="polite"></div></div>`;
}
function pkPartHTML(part) {
  const P = PK.res.parts[part], d = P.d, F = PK_FMTS.find(f => f[0] === part);
  let fields = '';
  if (part === 'card' || part === 'ar') fields = PK_FIELDS[part].map(f => pkFieldHTML(part, '', f, pkGetF(d, f[0], f[2]))).join('');
  if (part === 'ar') {
    const m = AR_MODELS.find(x => x.id === d.model) || AR_MODELS[0];
    fields = `<div class="row"><div class="field"><label class="f" for="pk-ar-model">3D-модель</label><select id="pk-ar-model" data-pk="model">${AR_MODELS.map(x => `<option value="${x.id}" ${x.id === d.model ? 'selected' : ''}>${x.em} ${x.name}</option>`).join('')}</select></div>
      ${d.model === 'custom' ? `<div class="field"><label class="f" for="pk-ar-prim">Примитив</label><select id="pk-ar-prim" data-pk="prim">${['sphere', 'box', 'cone', 'cylinder', 'torus', 'dodecahedron'].map(p => `<option ${p === d.prim ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
      <div class="field"><label class="f" for="pk-ar-col">Цвет</label><input type="color" id="pk-ar-col" data-pk="color" value="${esc(d.color)}"></div>` : ''}</div>
      <p class="hint" style="margin-top:-4px">${esc(m.desc)} Маркер — Hiro.</p>` + fields;
  }
  if (part === 'inf') fields = `<div class="field"><label class="f" for="pk-inf-type">Шаблон студии</label><select id="pk-inf-type" data-pk="type">${Object.entries(PK_INF).map(([k, n]) => `<option value="${k}" ${k === d.type ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`
    + PK_FIELDS.inf[d.type].map(f => pkFieldHTML(part, 'data', f, pkGetF(d.data, f[0], f[2]))).join('');
  if (part === 'video') fields = `<p class="muted" style="margin:0 0 8px">${evbType(d.type).icon} <b>${esc(evbType(d.type).name)}</b> · ${d.blocks.length} блоков · колонка «Действие обучающегося» — главная.</p>
    ${pkFieldHTML('video', '', ['goal', 'Цель видео', 'text'], d.goal)}
    <div class="tbl-wrap"><table class="sb pk-sb"><thead><tr><th style="width:120px">Блок</th><th>Голос / текст</th><th>Что на экране</th><th class="evb-actcol">Действие обучающегося</th><th>Визуальный материал</th></tr></thead><tbody>
    ${d.blocks.map((b, i) => `<tr><td><b>${i + 1}. ${esc(b.t)}</b></td>${['txt', 'scr', 'act', 'vis'].map(k => `<td class="${k === 'act' ? 'evb-actcol' : ''}"><textarea rows="3" data-pf="video" data-path="blocks.${i}.${k}" aria-label="${esc(b.t)}: ${k}">${esc(b[k])}</textarea></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  if (part === 'test') fields = d.questions.map((q, i) => `<div class="pk-q"><div class="row tight" style="align-items:center;flex-wrap:nowrap"><b class="pk-qn">${i + 1}</b>
      <input data-pf="test" data-path="questions.${i}.q" value="${esc(q.q)}" aria-label="Вопрос ${i + 1}" style="flex:1"><button class="btn sm bad" data-pkq-del="${i}" title="Удалить вопрос" aria-label="Удалить вопрос ${i + 1}">✕</button></div>
      <label class="f" for="pk-opt-${i}" style="margin-top:8px">Варианты <span class="muted" style="font-weight:400">· по строке; верный отметьте «*» в начале</span></label>
      <textarea id="pk-opt-${i}" rows="${q.a.length}" data-pkq-opts="${i}">${esc(q.a.map((a, j) => (j === q.c ? '* ' : '') + a).join('\n'))}</textarea>
      <input data-pf="test" data-path="questions.${i}.e" value="${esc(q.e)}" placeholder="Пояснение к ответу" aria-label="Пояснение ${i + 1}" style="margin-top:6px"></div>`).join('')
    + `<button class="btn sm" data-pkq-add style="margin:4px 0 14px">＋ Вопрос</button>` + PK_FIELDS.test.map(f => pkFieldHTML(part, '', f, pkGetF(d, f[0], f[2]))).join('');
  if (part === 'slides') fields = `<p class="muted" style="margin:0 0 8px">${d.slides.length} слайдов · содержимое — Markdown: «- » список, **жирный**, «> » вывод, | таблица |.</p>` +
    d.slides.map((x, i) => `<details class="pk-slide" ${i < 2 ? 'open' : ''}><summary><b class="pk-qn">${i + 1}</b> <span>${esc(x.ic || '')} ${esc(x.h)}</span></summary>
      <div class="row tight" style="align-items:center;flex-wrap:nowrap;margin-top:8px"><input data-pf="slides" data-path="slides.${i}.ic" value="${esc(x.ic || '')}" aria-label="Значок слайда ${i + 1}" style="width:58px;text-align:center">
        <input data-pf="slides" data-path="slides.${i}.h" value="${esc(x.h)}" aria-label="Заголовок слайда ${i + 1}" style="flex:1">
        <button class="btn sm" data-pks-mv="${i}" data-dir="-1" title="Выше" aria-label="Слайд ${i + 1} выше" ${i ? '' : 'disabled'}>↑</button><button class="btn sm" data-pks-mv="${i}" data-dir="1" title="Ниже" aria-label="Слайд ${i + 1} ниже" ${i < d.slides.length - 1 ? '' : 'disabled'}>↓</button>
        <button class="btn sm bad" data-pks-del="${i}" title="Удалить слайд" aria-label="Удалить слайд ${i + 1}">✕</button></div>
      <textarea data-pf="slides" data-path="slides.${i}.md" rows="${Math.min(9, Math.max(3, x.md.split('\n').length + 1))}" aria-label="Содержимое слайда ${i + 1}" style="margin-top:6px">${esc(x.md)}</textarea>
      <input data-pf="slides" data-path="slides.${i}.notes" value="${esc(x.notes || '')}" placeholder="Заметки докладчика" aria-label="Заметки к слайду ${i + 1}" style="margin-top:6px"></details>`).join('')
    + `<button class="btn sm" data-pks-add style="margin:8px 0 4px">＋ Слайд</button>`;
  if (part === 'game') { const K = GM_KINDS[d.kind];
    fields = `<p class="muted" style="margin:0 0 8px">${K.ic} <b>${esc(K.short)}</b> · «${esc(d.title)}» · заданий: ${pkGameCount(d)}. Редактирование заданий, оформление и методическая карта — в конструкторе «🎮 Геймификация».</p>
      <div class="row tight" style="margin-bottom:8px"><button class="btn p sm" data-pkplay>▶ Играть</button></div>
      <details class="pk-slide"><summary><b>Содержание игры и ключи ответов</b></summary><div class="md pk-gmd">${md(gmContentMd(d.kind, d.content))}</div></details>`; }
  const send = { game: '🎮 В конструктор', slides: '▶ Просмотр', inf: '📊 В «Инфографику»', video: '🎬 В EduVideo Builder', test: '📝 В конструктор тестов', ar: '🕶 В генератор WebAR' }[part];
  return `<article class="card pk-card" id="pk-c-${part}" style="--mod:var(${{ card: '--m-cat', game: '--m-game', slides: '--m-pack', inf: '--m-inf', video: '--m-vid', test: '--m-cls', ar: '--m-ar' }[part]})">
    <header class="pk-ch"><h3>${F[1]} ${F[2]}</h3>${gemBadge(P.src)}${P.saved ? '<span class="tag">✓ в каталоге</span>' : ''}</header>
    ${P.src !== 'ai' && P.note ? `<p class="hint pk-note">${esc(P.note)}</p>` : ''}
    <div class="pk-fields">${fields}</div>
    ${P.srcMode && P.srcMode !== 'none' && P.src === 'ai' ? (P.refs && P.refs.length ? srcRefsHTML(P.refs, { title: 'этой части' }) + (P.cai ? `<p class="hint">✨ Дополнений ИИ без источника, помеченных [ИИ]: ${P.cai}.</p>` : '') : `<p class="hint pk-note">⚠ ИИ не поставил ни одной ссылки на источники — сверьте содержание с фрагментами${part === 'inf' || part === 'ar' ? ' (для коротких подписей это допустимо)' : ''}.</p>`) + (P.cbad ? `<p class="hint">Удалено ссылок на несуществующие фрагменты: ${P.cbad}.</p>` : '') : ''}
    <footer class="pk-acts">
      <span class="pk-dl">⬇ <button class="btn sm" data-pkdl="${part}" data-ext="md">.md</button><button class="btn sm" data-pkdl="${part}" data-ext="txt">.txt</button><button class="btn sm" data-pkdl="${part}" data-ext="json">.json</button>${part === 'game' ? `<button class="btn sm" data-pkdl="game" data-ext="html" title="Игра одним HTML-файлом — работает без интернета">.html</button>` : ''}</span>
      ${send ? `<button class="btn sm" data-pksend="${part}">${send}</button>` : ''}
      <button class="btn sm" data-pkregen="${part}" title="Сгенерировать эту часть заново">↻ Заново</button>
      <button class="btn sm p" data-pkcat="${part}">📚 В каталог</button></footer></article>`;
}
function pkResultHTML() {
  if (!PK.res) return `<div class="empty pk-empty"><div style="font-size:2.2rem">⚡</div><p><b>Комплект ещё не собран.</b><br>Укажите тему, выберите форматы и нажмите «Сгенерировать комплект».<br><span class="muted">${gemReady() ? 'Генерирует Gemini; если ИИ не ответит — платформа соберёт методические заготовки по шаблонам.' : 'Сейчас ИИ недоступен — платформа соберёт структурированные методические заготовки по шаблонам.'}</span></p></div>`;
  const M = PK.res.meta, parts = PK_FMTS.map(f => f[0]).filter(p => PK.res.parts[p]), ai = parts.filter(p => PK.res.parts[p].src === 'ai').length;
  return `<div class="pk-sum card"><div><div class="eyebrow">Комплект к занятию</div><h2 style="margin:2px 0 4px">${esc(M.topic)}</h2>
      <p class="muted" style="margin:0">${esc(M.discName)} · ${PK_LVL[M.lvl][0]} · ${new Date(M.ts).toLocaleString('ru-RU')} · ${M.srcMode && M.srcMode !== 'none' ? `📚 ${M.srcMode === 'strict' ? 'только по источникам' : 'источники + Gemini'} (фрагментов: ${M.srcN || 0}) · ` : ''}${ai === parts.length ? '✨ всё сгенерировано Gemini' : ai ? `✨ Gemini: ${ai} из ${parts.length}, остальное — шаблон` : '📐 шаблонный режим'}</p>
      ${M.note ? `<p class="hint" style="margin:6px 0 0">${esc(M.note)}</p>` : ''}</div>
    <div class="row tight"><button class="btn p" id="pk-all">📚 Сохранить все в каталог</button><button class="btn" id="pk-alldl">⬇ Весь комплект (.md)</button><button class="btn bad" id="pk-clear">Очистить</button></div></div>
    ${parts.map(pkPartHTML).join('')}`;
}
function pkRender() {
  const v = $('s-pack'); if (!v) return; const y = window.scrollY;
  v.innerHTML = `<div class="page-head"><div><div class="eyebrow">Генератор · ИИ + методические шаблоны</div><h1>⚡ Пакет ресурсов по теме</h1>
    <p>За один проход — комплект к занятию: конспект ЦОР, презентация, инфографика, сценарий видео, мини-тест, идея WebAR и игра по теме. В центре — образовательная цель и действие обучающегося.</p></div></div>
    ${pkFormHTML()}<div id="pk-res">${pkResultHTML()}</div>`;
  window.scrollTo(0, y);
}
function pkGameCount(d) { const c = d.content; return d.kind === 'levels' ? c.levels.reduce((n, l) => n + l.tasks.length, 0) : d.kind === 'quest' ? c.chapters.length : d.kind === 'escape' ? c.locks.length : d.kind === 'battle' ? c.categories.reduce((n, x) => n + x.qs.length, 0) : c.situations.length; }
function pkPlay() {
  const G2 = pkGame();
  openModal(`${dlgHead('🎮 ' + esc(G2.title))}<div class="dlg-body"><div class="gc-frame-wrap"><iframe class="gc-frame" title="${esc(G2.title)}" sandbox="allow-scripts" allow="fullscreen" srcdoc="${esc(gmHTML(G2))}"></iframe></div></div>`, true);
}
function packShow() { pkRender(); srcMount(); }

/* ---------- Генерация комплекта ---------- */
async function pkGenerate(only) {
  const T = (only ? PK.res.meta.topic : PK.topic).trim();
  if (!T) { $('pk-topic').focus(); return toast('Укажите тему занятия'); }
  const fm = only ? [only] : PK.fmts.slice(); if (!fm.length) return toast('Выберите хотя бы один формат');
  const L = PK_LVL[only ? PK.res.meta.lvl : PK.lvl], vt = only ? (PK.res.parts.video || {}).d && PK.res.parts.video.d.type || PK.vtype : PK.vtype;
  const gk = only && PK.res.parts.game ? PK.res.parts.game.d.kind : (GM_KINDS[PK.gkind] ? PK.gkind : 'levels');
  const infT = only && PK.res.parts.inf ? PK.res.parts.inf.d.type : (PK.infType === 'auto' ? pkInfAuto(T) : PK.infType);
  const prog = $('pk-prog'), btn = $('pk-go'); btn.disabled = true; prog.classList.remove('hide');
  const state = {}; const show = () => { prog.innerHTML = `<div class="pk-progress">${fm.map(p => { const F = PK_FMTS.find(f => f[0] === p), s = state[p];
    return `<span class="${s ? 'done' : ''}">${s ? (s === 'ai' ? '✨' : '📐') : '<span class="spin" aria-hidden="true"></span>'} ${F[2]}</span>`; }).join('')}</div>
    <p class="muted" style="margin:6px 0 0">${gemReady() ? 'Gemini генерирует части параллельно — обычно 10–40 секунд.' : 'Собираю методические заготовки по шаблонам…'}</p>`; };
  show();
  if (!only) PK.res = { meta: { id: 'pk' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), topic: T, disc: PK.disc, discName: pkDiscName(), lvl: PK.lvl, ts: Date.now(), note: '' }, parts: {} };
  /* Источники: подбираем фрагменты по теме; в строгом режиме без найденных фрагментов ИИ не вызываем */
  const sm = PK.src && PK.src.mode !== 'none' ? PK.src.mode : null; let srcNote = '', forceTpl = false; PK_SRCRUN = null;
  if (sm) { await srcLib(); const pick = srcPick(T, SRC_BUDGET);
    if (pick.ctx.length) PK_SRCRUN = { ctx: pick.ctx, mode: sm };
    else if (sm === 'strict') { forceTpl = true; srcNote = pick.total ? `📚 В выбранных источниках не найдено материала по теме «${T}» — ИИ не вызывался, части собраны по шаблону.` : '📚 Источники не выбраны — в строгом режиме ИИ не вызывался, части собраны по шаблону.'; }
    else srcNote = '📚 В источниках не найдено материала по теме — Gemini писал по своим знаниям.'; }
  if (!only) Object.assign(PK.res.meta, { srcMode: sm || 'none', srcN: PK_SRCRUN ? PK_SRCRUN.ctx.length : 0 });
  const run = PK_SRCRUN;
  const arg = p => p === 'video' ? vt : p === 'game' ? gk : infT;
  const jobs = fm.map(p => (forceTpl ? Promise.resolve({ source: 'template', note: srcNote, data: PK_TPL[p](T, L, arg(p)) }) : PK_GEN[p](T, L, arg(p))).then(r => {
    state[p] = r.source; show();
    const P = PK.res.parts[p] = { src: r.source, note: r.note, d: r.data, srcMode: sm || 'none' };
    if (run && r.source === 'ai') { const c = srcCheck(P.d, run.ctx); P.refs = c.refs; P.cbad = c.bad; P.cai = c.ai; }
    return r; }));
  const rs = await Promise.all(jobs); PK_SRCRUN = null;
  const fails = rs.filter(r => r.source !== 'ai');
  PK.res.meta.note = !gemReady() ? gemWhyOff() + '. Все части собраны по методическим шаблонам — места «…» заполните по содержанию темы.'
    : fails.length ? (fails[0].note || '') : '';
  if (only) PK.res.meta.ts = Date.now();
  if (srcNote && !(PK.res.meta.note || '').includes(srcNote)) PK.res.meta.note = (srcNote + ' ' + (PK.res.meta.note || '')).trim();
  pkSave(); btn.disabled = false; pkRender();
  const first = $('pk-c-' + fm[0]); if (first && !only) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
  logAct('⚡', 'Пакет по теме: ' + T);
  toast(gemReady() && !fails.length ? '✨ Комплект готов — проверьте факты и формулировки' : gemReady() ? '⚠ Часть материалов собрана по шаблону — см. пояснения в карточках' : '📐 Комплект собран по шаблонам');
}

/* ---------- События раздела ---------- */
(function pkBind() {
  const root = $('s-pack'); if (!root) return;
  root.addEventListener('click', e => {
    const q = s => e.target.closest(s); let b;
    if (q('#pk-go')) return pkGenerate();
    if (q('#pk-key')) return gemOpen();
    if ((b = q('[data-pkdl]'))) return pkDownload(b.dataset.pkdl, b.dataset.ext);
    if ((b = q('[data-pksend]'))) return pkSend(b.dataset.pksend);
    if (q('[data-pkplay]')) return pkPlay();
    if ((b = q('[data-pkcat]'))) { const p = b.dataset.pkcat; if (!ME) return authOpen('login', tr('a_need_cat')); return pkToCatalog([p]); }
    if ((b = q('[data-pkregen]'))) { if (!$('pk-topic').value.trim()) $('pk-topic').value = PK.res.meta.topic; return gemBusy(b, () => pkGenerate(b.dataset.pkregen)); }
    if (q('#pk-all')) return pkToCatalog(PK_FMTS.map(f => f[0]).filter(p => PK.res.parts[p]));
    if (q('#pk-alldl')) { const md = PK_FMTS.map(f => f[0]).filter(p => PK.res.parts[p]).map(pkMd).join('\n---\n\n'); return dl('komplekt-' + pkTopic().slice(0, 40) + '.md', md, 'text/markdown;charset=utf-8'); }
    if (q('#pk-clear')) { PK.res = null; pkSave(); return pkRender(); }
    if ((b = q('[data-pkq-del]'))) { const a = PK.res.parts.test.d.questions; if (a.length <= 1) return toast('Нужен хотя бы один вопрос'); a.splice(+b.dataset.pkqDel, 1); pkSave(); return pkRender(); }
    if ((b = q('[data-pks-del]'))) { const a = PK.res.parts.slides.d.slides; if (a.length <= 1) return toast('Нужен хотя бы один слайд'); a.splice(+b.dataset.pksDel, 1); PK.res.parts.slides.saved = false; pkSave(); return pkRender(); }
    if ((b = q('[data-pks-mv]'))) { const a = PK.res.parts.slides.d.slides, i = +b.dataset.pksMv, j = i + +b.dataset.dir; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; PK.res.parts.slides.saved = false; pkSave(); return pkRender(); }
    if (q('[data-pks-add]')) { PK.res.parts.slides.d.slides.push({ h: 'Новый слайд', ic: '', md: '- Тезис\n- Тезис', notes: '' }); PK.res.parts.slides.saved = false; pkSave(); pkRender(); const ds = document.querySelectorAll('#pk-c-slides .pk-slide'); if (ds.length) { ds[ds.length - 1].open = true; ds[ds.length - 1].scrollIntoView({ block: 'center' }); } return; }
    if (q('[data-pkq-add]')) { PK.res.parts.test.d.questions.push({ q: 'Новый вопрос', a: ['Верный вариант', 'Неверный вариант', 'Неверный вариант'], c: 0, e: '' }); pkSave(); return pkRender(); }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.fmt) { PK.fmts = [...root.querySelectorAll('[data-fmt]:checked')].map(x => x.dataset.fmt); t.closest('.pk-fmt').classList.toggle('on', t.checked);
      $('pk-vtw').classList.toggle('hide', !PK.fmts.includes('video')); $('pk-itw').classList.toggle('hide', !PK.fmts.includes('inf')); $('pk-gkw').classList.toggle('hide', !PK.fmts.includes('game')); return pkSave(); }
    if (t.id === 'pk-disc') { PK.disc = t.value; $('pk-discO').classList.toggle('hide', t.value !== 'other'); return pkSave(); }
    if (t.id === 'pk-lvl') { PK.lvl = t.value; return pkSave(); }
    if (t.id === 'pk-vt') { PK.vtype = t.value; return pkSave(); }
    if (t.id === 'pk-it') { PK.infType = t.value; return pkSave(); }
    if (t.id === 'pk-gk') { PK.gkind = t.value; return pkSave(); }
    if (t.dataset.pk && t.closest('#pk-c-inf')) { const d = PK.res.parts.inf.d; d.data = pkInfConvert(d.type, t.value, d.data); d.type = t.value; pkSave(); return pkRender(); }
    if (t.dataset.pk && t.closest('#pk-c-ar')) { PK.res.parts.ar.d[t.dataset.pk] = t.value; pkSave(); if (t.dataset.pk === 'model') pkRender(); }
  });
  /* Ввод в поля карточек сохраняется сразу — без кнопки «Сохранить» */
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'pk-topic') { PK.topic = t.value; return pkSave(); }
    if (t.id === 'pk-discO') { PK.discOther = t.value; return pkSave(); }
    if (!PK.res) return;
    if (t.dataset.pf) { const P = PK.res.parts[t.dataset.pf]; if (!P) return;
      if (t.dataset.path) SETP(P.d, t.dataset.path, t.value);
      else pkSetF(t.dataset.base ? P.d[t.dataset.base] : P.d, t.dataset.k, t.dataset.kind, t.value);
      P.saved = false; return pkSave(); }
    if (t.dataset.pkqOpts) { const qq = PK.res.parts.test.d.questions[+t.dataset.pkqOpts], lines = t.value.split('\n').filter(s => s.trim());
      const c = lines.findIndex(l => /^\s*\*/.test(l)); qq.a = lines.map(l => l.replace(/^\s*\*\s*/, '').trim()); qq.c = c < 0 ? 0 : c; pkSave(); }
  });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'pk-topic') { e.preventDefault(); pkGenerate(); } });
})();
