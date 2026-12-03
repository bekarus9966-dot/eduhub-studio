/* EduHub Studio · 7. АККАУНТЫ: регистрация, вход, сессии, профиль */
/* =========================================================
   7. АККАУНТЫ: регистрация, вход, сессии, профиль
   Сервера нет, поэтому аккаунты живут в localStorage этого браузера.
   Пароли не хранятся в открытом виде: PBKDF2-SHA256 (150 000 итераций) + соль.
   Сброс пароля — по одноразовому коду восстановления, который выдаётся при регистрации.
   ========================================================= */
const AUI = {
  ru: { pendOnly: 'На проверке', st_pending: 'На проверке у преподавателя', st_rejected: 'Отклонено', approve: 'Одобрить', reject: 'Отклонить', sortTop: 'Лучшие по оценкам',
    p_port: 'Портфолио', p_admin: 'Администрирование', rq_wait: 'Заявка на роль преподавателя на рассмотрении у администратора.', rq_cancel: 'Отозвать', rq_send: 'Подать заявку на роль преподавателя',
    rq_sent: 'Заявка отправлена администратору', rq_canceled: 'Заявка отозвана', rq_note: 'Роль преподавателя подтверждает администратор платформы. До подтверждения у вас будут возможности студента.',
    fUrl: 'Ссылка: YouTube, Rutube, Vimeo, Google Slides, PDF или интерактив', nav_cls: 'Классы', m_cls: 'Личный каталог ЦОР: классы и курсы, ученики, сроки и прогресс.', mineOnly: 'Только мои ресурсы', qs: 'Поиск…', nav_sec: 'Модули', offline: 'данные в браузере', nav_me: 'Профиль',
    gr_n: 'Доброй ночи', gr_m: 'Доброе утро', gr_d: 'Добрый день', gr_e: 'Добрый вечер',
    gb_t: 'Вы в гостевом режиме.', gb_x: 'Войдите, чтобы сохранять избранное, работы и проекты в личном аккаунте.', hist: 'Вы недавно смотрели',
    a_login: 'Войти', a_register: 'Регистрация', a_logout: 'Выйти', a_email: 'Электронная почта', a_pass: 'Пароль', a_pass2: 'Повторите пароль',
    a_name: 'Имя и фамилия', a_org: 'Организация', a_opt: 'необязательно', a_remember: 'Запомнить меня на 30 дней', a_forgot: 'Забыли пароль?', a_role: 'Я —',
    a_teacher: 'Преподаватель', a_teacher_x: 'веду каталог', a_student: 'Студент', a_student_x: 'изучаю материалы', a_create: 'Создать аккаунт',
    a_note: 'Аккаунт хранится только в этом браузере. Пароль шифруется (PBKDF2).', a_need_fav: 'Войдите, чтобы добавлять ресурсы в избранное',
    a_need_cat: 'Войдите, чтобы сохранять работы в каталог', a_welcome: 'С возвращением, {n}!', a_created: 'Аккаунт создан. Добро пожаловать, {n}!', a_bye: 'Вы вышли из аккаунта',
    a_moved: 'Данные гостевого режима перенесены в ваш аккаунт', a_hello: 'Добро пожаловать', a_hello_x: 'Войдите или создайте аккаунт, чтобы продолжить.',
    e_email: 'Введите корректный адрес почты', e_name: 'Укажите имя (от 2 символов)', e_pass: 'Минимум 8 символов, буквы и цифры', e_pass2: 'Пароли не совпадают',
    e_exists: 'Аккаунт с такой почтой уже есть — войдите', e_cred: 'Неверная почта или пароль', e_lock: 'Слишком много попыток. Повторите через {n} с',
    e_crypto: 'Браузер не поддерживает защищённое хранение паролей. Откройте сайт по HTTPS или через localhost.', e_code: 'Неверная почта или код восстановления',
    as_t: 'Рабочее пространство педагога', as_x: 'Один аккаунт — все ваши ресурсы, инфографики, сценарии и AR-эксперименты.',
    as_1: 'Личное избранное и история просмотров', as_2: 'Свои инфографики, сценарии и журналы AR', as_3: 'Роли преподавателя и студента', as_4: 'Командная палитра Ctrl+K',
    rec_t: 'Код восстановления', rec_x: 'Сохраните этот код. Сервера нет, поэтому это единственный способ сбросить пароль. Код показывается один раз.',
    rec_copy: '📋 Скопировать', rec_dl: '⬇ Скачать .txt', rec_done: 'Я сохранил(а) код', fg_t: 'Восстановление пароля', fg_x: 'Введите почту, код восстановления и новый пароль.',
    fg_code: 'Код восстановления', fg_new: 'Новый пароль', fg_ok: 'Пароль обновлён — войдите с новым паролем', back: '← Назад ко входу', fg_go: 'Сбросить пароль',
    s0: 'Слишком короткий', s1: 'Слабый', s2: 'Средний', s3: 'Хороший', s4: 'Надёжный',
    p_over: 'Обзор', p_set: 'Настройки', p_sec: 'Безопасность', p_data: 'Мои данные', p_since: 'С нами с', p_act: 'Последние действия', p_noact: 'Пока нет действий',
    p_favs: 'Избранное', p_nofav: 'Избранное пусто — отмечайте ♡ ресурсы в каталоге.', p_color: 'Цвет аватара', p_saved: 'Профиль сохранён', p_cur: 'Текущий пароль',
    p_chg: 'Сменить пароль', p_chg_ok: 'Пароль изменён', p_code: 'Код восстановления', p_code_x: 'Если вы потеряли код, создайте новый — старый перестанет действовать.', p_newcode: 'Создать новый код',
    p_del: 'Удалить аккаунт', p_del_x: 'Аккаунт и личные данные (избранное, инфографики, сценарий, журнал AR) будут удалены из этого браузера. Ресурсы каталога останутся.',
    p_del_ok: 'Аккаунт удалён', p_export: '⬇ Скачать мои данные (JSON)', p_export_x: 'Профиль, избранное, инфографики, сценарий и история — в одном файле. Пароль в файл не попадает.',
    p_mine: 'моих ресурсов', p_last: 'Последний вход', p_role: 'Роль', p_confirm: 'Подтвердите паролем',
    k_nav: 'Перейти', k_act: 'Действия', k_res: 'Ресурсы', k_ph: 'Найти ресурс, модуль или команду…', k_none: 'Ничего не найдено', k_theme: 'Сменить тему', k_new: 'Новый ресурс',
    k_move: 'выбор', k_open: 'открыть', k_close: 'закрыть',
    a_google: 'Войти через Google', a_or: 'или по почте', a_note_c: 'Аккаунт хранится в облаке — входите с любого устройства.',
    fg_x_c: 'Укажите почту — мы пришлём ссылку для смены пароля.', c_mail_t: 'Проверьте почту', c_mail_x: 'Мы отправили письмо на {e}. Перейдите по ссылке из письма, чтобы подтвердить аккаунт и войти.',
    c_reset_x: 'Если аккаунт с адресом {e} существует, на него придёт ссылка для смены пароля.', e_confirm: 'Почта не подтверждена — перейдите по ссылке из письма',
    e_rate: 'Слишком много запросов. Подождите минуту', c_err: 'Ошибка облака', c_seeded: 'Демо-каталог загружен в облако',
    c_t: 'Облачная синхронизация', c_x: 'Профиль, избранное, работы и каталог хранятся в Supabase и доступны на всех ваших устройствах.', c_state: 'Состояние',
    c_upgraded: 'Каталог обновлён: добавлены конспекты, тесты и новые ресурсы', c_role: 'роль назначает администратор', sync_ok: 'синхронизировано', sync_wait: 'сохранение…', sync_err: 'ошибка синхронизации', offline_c: 'облако' },
  en: { pendOnly: 'Awaiting review', st_pending: 'Awaiting teacher review', st_rejected: 'Rejected', approve: 'Approve', reject: 'Reject', sortTop: 'Top rated',
    p_port: 'Portfolio', p_admin: 'Administration', rq_wait: 'Your teacher role request is awaiting administrator approval.', rq_cancel: 'Withdraw', rq_send: 'Request teacher role',
    rq_sent: 'Request sent to the administrator', rq_canceled: 'Request withdrawn', rq_note: 'The teacher role is confirmed by the platform administrator. Until then you have student access.',
    fUrl: 'Link: YouTube, Rutube, Vimeo, Google Slides, PDF or interactive', nav_cls: 'Classes', m_cls: 'Personal resource catalog: classes and courses, students, deadlines and progress.', mineOnly: 'My resources only', qs: 'Search…', nav_sec: 'Modules', offline: 'data in your browser', nav_me: 'Profile',
    gr_n: 'Good night', gr_m: 'Good morning', gr_d: 'Good afternoon', gr_e: 'Good evening',
    gb_t: 'You’re browsing as a guest.', gb_x: 'Sign in to keep favorites, works and projects in your own account.', hist: 'Recently viewed',
    a_login: 'Sign in', a_register: 'Sign up', a_logout: 'Sign out', a_email: 'Email', a_pass: 'Password', a_pass2: 'Repeat password',
    a_name: 'Full name', a_org: 'Organisation', a_opt: 'optional', a_remember: 'Keep me signed in for 30 days', a_forgot: 'Forgot password?', a_role: 'I am a',
    a_teacher: 'Teacher', a_teacher_x: 'I manage the catalog', a_student: 'Student', a_student_x: 'I study materials', a_create: 'Create account',
    a_note: 'Your account is stored only in this browser. The password is hashed (PBKDF2).', a_need_fav: 'Sign in to add resources to favorites',
    a_need_cat: 'Sign in to save works to the catalog', a_welcome: 'Welcome back, {n}!', a_created: 'Account created. Welcome, {n}!', a_bye: 'You’ve signed out',
    a_moved: 'Your guest data was moved into your account', a_hello: 'Welcome', a_hello_x: 'Sign in or create an account to continue.',
    e_email: 'Enter a valid email address', e_name: 'Enter your name (2+ characters)', e_pass: 'At least 8 characters with letters and digits', e_pass2: 'Passwords don’t match',
    e_exists: 'An account with this email already exists — sign in', e_cred: 'Wrong email or password', e_lock: 'Too many attempts. Try again in {n} s',
    e_crypto: 'This browser can’t store passwords securely. Open the site over HTTPS or localhost.', e_code: 'Wrong email or recovery code',
    as_t: 'Your teaching workspace', as_x: 'One account for all your resources, infographics, scripts and AR experiments.',
    as_1: 'Personal favorites and viewing history', as_2: 'Your own infographics, scripts and AR logs', as_3: 'Teacher and student roles', as_4: 'Command palette Ctrl+K',
    rec_t: 'Recovery code', rec_x: 'Save this code. There’s no server, so this is the only way to reset your password. It is shown only once.',
    rec_copy: '📋 Copy', rec_dl: '⬇ Download .txt', rec_done: 'I’ve saved the code', fg_t: 'Reset password', fg_x: 'Enter your email, recovery code and a new password.',
    fg_code: 'Recovery code', fg_new: 'New password', fg_ok: 'Password updated — sign in with the new one', back: '← Back to sign in', fg_go: 'Reset password',
    s0: 'Too short', s1: 'Weak', s2: 'Fair', s3: 'Good', s4: 'Strong',
    p_over: 'Overview', p_set: 'Settings', p_sec: 'Security', p_data: 'My data', p_since: 'Member since', p_act: 'Recent activity', p_noact: 'No activity yet',
    p_favs: 'Favorites', p_nofav: 'No favorites yet — tap ♡ on catalog resources.', p_color: 'Avatar colour', p_saved: 'Profile saved', p_cur: 'Current password',
    p_chg: 'Change password', p_chg_ok: 'Password changed', p_code: 'Recovery code', p_code_x: 'Lost your code? Create a new one — the old one stops working.', p_newcode: 'Create a new code',
    p_del: 'Delete account', p_del_x: 'Your account and personal data (favorites, infographics, script, AR log) will be removed from this browser. Catalog resources stay.',
    p_del_ok: 'Account deleted', p_export: '⬇ Download my data (JSON)', p_export_x: 'Profile, favorites, infographics, script and history in one file. The password is not included.',
    p_mine: 'my resources', p_last: 'Last sign-in', p_role: 'Role', p_confirm: 'Confirm with your password',
    k_nav: 'Go to', k_act: 'Actions', k_res: 'Resources', k_ph: 'Find a resource, module or command…', k_none: 'Nothing found', k_theme: 'Toggle theme', k_new: 'New resource',
    k_move: 'select', k_open: 'open', k_close: 'close',
    a_google: 'Continue with Google', a_or: 'or with email', a_note_c: 'Your account lives in the cloud — sign in from any device.',
    fg_x_c: 'Enter your email and we’ll send a link to set a new password.', c_mail_t: 'Check your inbox', c_mail_x: 'We sent an email to {e}. Follow the link in it to confirm your account and sign in.',
    c_reset_x: 'If an account with {e} exists, a password reset link is on its way.', e_confirm: 'Email not confirmed — follow the link we sent you',
    e_rate: 'Too many requests. Please wait a minute', c_err: 'Cloud error', c_seeded: 'Demo catalog uploaded to the cloud',
    c_t: 'Cloud sync', c_x: 'Your profile, favorites, works and the catalog are stored in Supabase and available on all your devices.', c_state: 'Status',
    c_upgraded: 'Catalog updated with notes, quizzes and new resources', c_role: 'assigned by an administrator', sync_ok: 'synced', sync_wait: 'saving…', sync_err: 'sync error', offline_c: 'cloud' },
  kk: { pendOnly: 'Тексеруде', st_pending: 'Оқытушының тексеруінде', st_rejected: 'Қабылданбады', approve: 'Мақұлдау', reject: 'Қабылдамау', sortTop: 'Үздік бағалар',
    p_port: 'Портфолио', p_admin: 'Әкімшілік', rq_wait: 'Оқытушы рөліне өтінім әкімшінің қарауында.', rq_cancel: 'Кері қайтару', rq_send: 'Оқытушы рөліне өтінім беру',
    rq_sent: 'Өтінім әкімшіге жіберілді', rq_canceled: 'Өтінім кері қайтарылды', rq_note: 'Оқытушы рөлін платформа әкімшісі растайды. Расталғанға дейін сізде студент мүмкіндіктері болады.',
    nav_cls: 'Сыныптар', m_cls: 'Жеке ЦОР каталогы: сыныптар мен курстар, оқушылар, мерзімдер және прогресс.', mineOnly: 'Тек менің ресурстарым', qs: 'Іздеу…', nav_sec: 'Модульдер', offline: 'деректер браузерде', nav_me: 'Профиль',
    gr_n: 'Қайырлы түн', gr_m: 'Қайырлы таң', gr_d: 'Қайырлы күн', gr_e: 'Қайырлы кеш',
    gb_t: 'Сіз қонақ режиміндесіз.', gb_x: 'Таңдаулыларды, жұмыстар мен жобаларды жеке аккаунтта сақтау үшін кіріңіз.', hist: 'Жақында қаралғандар',
    a_login: 'Кіру', a_register: 'Тіркелу', a_logout: 'Шығу', a_email: 'Электрондық пошта', a_pass: 'Құпиясөз', a_pass2: 'Құпиясөзді қайталаңыз',
    a_name: 'Аты-жөні', a_org: 'Ұйым', a_teacher: 'Оқытушы', a_student: 'Студент', a_create: 'Аккаунт құру', a_bye: 'Аккаунттан шықтыңыз',
    p_over: 'Шолу', p_set: 'Баптаулар', p_sec: 'Қауіпсіздік', p_data: 'Менің деректерім', p_favs: 'Таңдаулылар' }
};
['ru', 'kk', 'en'].forEach(l => Object.assign(UI[l], AUI[l]));

/* ---------- Криптография ---------- */
const HAS_CRYPTO = !!(window.crypto && crypto.subtle && window.isSecureContext !== false);
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rndB64 = n => b64(crypto.getRandomValues(new Uint8Array(n)));
async function pbkdf2(pass, salt, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: iter }, key, 256));
}
const ITER = 150000;
async function makeSecret(pass) { const salt = rndB64(16); return { salt, iter: ITER, hash: await pbkdf2(pass, salt, ITER) }; }
async function checkSecret(pass, s) {
  if (!s || !s.salt) return false;
  const h = await pbkdf2(pass, s.salt, s.iter || ITER);
  let d = h.length ^ s.hash.length; for (let i = 0; i < h.length && i < s.hash.length; i++) d |= h.charCodeAt(i) ^ s.hash.charCodeAt(i);
  return d === 0;
}
function recoveryCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(12));
  return [...b].map(x => A[x % A.length]).join('').replace(/(.{4})(?=.)/g, '$1-');
}
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(.{4})(?=.)/g, '$1-');

/* ---------- Пользователи и сессии ---------- */
const getUsers = () => store.raw.get('eh_users', []);
const saveUsers = u => store.raw.set('eh_users', u);
const normEmail = e => String(e || '').trim().toLowerCase();
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const validPass = p => p.length >= 8 && /[A-Za-zА-Яа-яЁё]/.test(p) && /\d/.test(p);
function pwScore(p) {
  if (!p || p.length < 8) return 0;
  let s = 1; if (/[a-zа-яё]/.test(p) && /[A-ZА-ЯЁ]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^\w\sА-Яа-яЁё]/.test(p) || p.length >= 14) s++;
  return Math.min(4, s);
}
const AV_COLORS = ['#3550b8', '#5b3fd1', '#0e8a7d', '#df7424', '#cc3b4a', '#2c6bdc', '#9c4dcc', '#3d7d3a'];
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const avatarHTML = (u, cls) => `<span class="avatar ${cls || ''}" style="--c:${esc(u.color || AV_COLORS[0])}" aria-hidden="true">${esc(initials(u.name))}</span>`;
const roleName = r => tr(r === 'teacher' ? 'a_teacher' : 'a_student');

function setSession(uid, remember) {
  store.raw.del('eh_session');
  const s = { uid, exp: Date.now() + (remember ? 30 * 864e5 : 12 * 36e5) };
  store.raw.set('eh_session', s, !remember);
}
/* Переключает приложение на данные указанного пользователя (null — гость) */
const findUser = uid => !uid ? null : CLOUD ? ((store.raw.get('eh_cme', null) || {}).id === uid ? store.raw.get('eh_cme', null) : null) : getUsers().find(u => u.id === uid) || null;
function switchUser(uid) {
  UID = uid; ME = findUser(uid); if (!ME) UID = null;
  S.favs = store.get('eh_favs', []); S.works = store.get('eh_works', []); S.alog = store.get('eh_arlog', []);
  S.admin = !!(ME && ME.role === 'teacher' && store.get('eh_admin', true));
  vidLoad(); if (vidReady) vidSync(); if (arReady) arLogUI();
  CLS.id = null; CLS.data = null; if (ME) setTimeout(checkPendingJoin, 300);
  Object.values(AIV.timers).forEach(clearTimeout); AIV.timers = {}; AIV.jobs = []; AIV.loaded = false; AIV.err = '';   // генерации видео — свои у каждого пользователя
  TODO.list = null; SOC.loaded = false;
  applyStatic(); renderNav();
  go(CUR === 'me' && !ME ? 'dash' : CUR, true);
}
function logAct(i, t) { if (!ME) return; store.set('eh_act', [{ i, t, ts: Date.now() }, ...store.get('eh_act', [])].slice(0, 60)); }
function updateMe(patch) {
  if (CLOUD) {
    ME = Object.assign({}, ME, patch); store.raw.set('eh_cme', ME);
    const row = {}; ['name', 'org', 'color'].forEach(k => { if (k in patch) row[k] = patch[k]; }); if ('lastLogin' in patch) row.last_login = new Date(patch.lastLogin).toISOString();
    if ('pending' in patch) row.requested_role = patch.pending ? 'teacher' : null;      // заявка на роль преподавателя
    if (Object.keys(row).length) sb.from('profiles').update(row).eq('id', UID).then(({ error }) => { if (error) cloudErr(error); });
    return;
  }
  const us = getUsers().map(u => u.id === UID ? Object.assign({}, u, patch) : u); saveUsers(us); ME = us.find(u => u.id === UID); }
