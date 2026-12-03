/* EduHub Studio · 15. ОБНОВЛЕНИЯ В РЕАЛЬНОМ ВРЕМЕНИ (Supabase Realtime) */
/* =========================================================
   15. ОБНОВЛЕНИЯ В РЕАЛЬНОМ ВРЕМЕНИ (Supabase Realtime)
   Сервер присылает событие, когда меняется каталог, материалы и прогресс класса, работы или комментарии.
   Права доступа (RLS) действуют и здесь: приходят только те строки, которые пользователю разрешено видеть.
   Нужны: platform-v5.sql (публикация таблиц) — без него сайт работает как раньше, просто без «живых» обновлений.
   ========================================================= */
let RT = null, LAST_OWN_SYNC = 0, CUR_SOC_R = null;
function realtimeStart() {
  if (!CLOUD || RT || !sb.channel) return;
  const timers = {}, later = (k, fn, ms) => { clearTimeout(timers[k]); timers[k] = setTimeout(fn, ms || 900); };
  const classChanged = p => { const row = p.new && Object.keys(p.new).length ? p.new : p.old || {};
    TODO.list = null;
    later('todo', () => { if (CUR === 'dash') todoMount($('s-dash').querySelector('[data-todo]'), true); else todoLoad(true); });
    if (CUR === 'cls' && CLS.id && (!row.class_id || row.class_id === CLS.id) && !$('modal').classList.contains('on')) later('cls', () => renderClass(true)); };
  RT = sb.channel('eduhub-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'resources' }, () => later('res', () => { if (Date.now() - LAST_OWN_SYNC > 4000) loadCloudRes(); }, 1500))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'class_items' }, classChanged)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'class_progress' }, classChanged)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'class_members' }, classChanged)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'class_submissions' }, classChanged)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'resource_comments' }, p => later('cm', () => {
      const row = p.new && p.new.resource_id ? p.new : p.old || {};
      if (CUR_SOC_R && document.querySelector('.dialog [data-soc]') && (!row.resource_id || +row.resource_id === +CUR_SOC_R.id)) socMount(CUR_SOC_R);
    }, 600))
    .subscribe();
}
