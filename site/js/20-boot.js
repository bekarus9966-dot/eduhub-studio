/* EduHub Studio · ЗАПУСК */
/* =========================================================
   ЗАПУСК
   ========================================================= */
if (UID) { ME = findUser(UID); if (!ME) UID = null; S.admin = !!(ME && ME.role === 'teacher' && store.get('eh_admin', true)); }
applyStatic(); renderNav();
go(location.hash.slice(1) || 'dash', true);
setTimeout(checkPendingJoin, 500);
if (CLOUD) cloudBoot();
else if (CFG.supabaseUrl) setTimeout(() => toast('⚠ Облако недоступно — работаем в локальном режиме'), 600);
