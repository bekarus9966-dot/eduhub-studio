/* Настройки облака Supabase — единственный файл, который нужно менять при переносе на другой проект. */
/* =========================================================
   НАСТРОЙКИ ОБЛАКА — вставьте сюда данные своего проекта Supabase
   (Project Settings → API). Ключ anon/publishable можно публиковать:
   доступ к данным ограничивают правила RLS из файла supabase/schema.sql.
   Если поля пустые — аккаунты и данные хранятся только в браузере.
   ========================================================= */
window.EDUHUB_CONFIG = Object.assign({
  supabaseUrl: 'https://kybrldsdstbeyxiffyqx.supabase.co',
  supabaseAnonKey: 'sb_publishable_jVBLPWNyu5jRfGFxprIW9w_tqmb0kcx',
  googleLogin: false        // true — показать кнопку «Войти через Google» (провайдер включается в Supabase → Authentication → Providers)
}, window.EDUHUB_CONFIG || {});
