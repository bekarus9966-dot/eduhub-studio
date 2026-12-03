/* EduHub Studio · 16. ПРИЛОЖЕНИЕ НА ТЕЛЕФОНЕ И ОФЛАЙН (PWA) */
/* =========================================================
   16. ПРИЛОЖЕНИЕ НА ТЕЛЕФОНЕ И ОФЛАЙН (PWA)
   sw.js кэширует сайт: без интернета открываются каталог, конспекты, тесты, практикумы и уже открытые материалы.
   Видео YouTube и облачные данные без сети недоступны — сайт сообщает об этом.
   ========================================================= */
let SW_WAITING = null;
if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(reg => {
    const ask = w => { SW_WAITING = w; const t = $('toast'); t.innerHTML = '🔄 Доступна новая версия платформы. <button class="linkbtn" id="swUpd" style="color:inherit;text-decoration:underline">Обновить</button>'; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 15000);
      $('swUpd').onclick = () => SW_WAITING.postMessage('skipWaiting'); };
    if (reg.waiting && navigator.serviceWorker.controller) ask(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ask(w); }); });
  }).catch(() => {}));
  // перезагрузка — только при обновлении версии (при самой первой установке страница уже свежая)
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
}
/* Установка как приложения: кнопка в меню аккаунта появляется, когда браузер это разрешает */
let INSTALL_EVT = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL_EVT = e; });
async function installApp() { if (!INSTALL_EVT) return toast('Откройте меню браузера → «Установить приложение» / «На экран „Домой“»'); INSTALL_EVT.prompt(); await INSTALL_EVT.userChoice; INSTALL_EVT = null; }
/* Индикатор сети */
const netState = () => { document.documentElement.classList.toggle('offline', !navigator.onLine); };
window.addEventListener('offline', () => { netState(); toast('📴 Нет интернета — работаем офлайн: открываются сохранённые материалы'); });
window.addEventListener('online', () => { netState(); toast('🌐 Соединение восстановлено'); if (CLOUD) { flushSync(); loadCloudRes(); } });
netState();
