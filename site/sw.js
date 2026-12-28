/* Service worker EduHub Studio: сайт открывается без интернета.
   • Файлы сайта — сначала из сети (всегда свежие), без интернета — из кэша (версия 702566cb04 меняется при каждой сборке).
   • Библиотеки и шрифты с CDN — кэшируются после первой загрузки.
   • Запросы к Supabase, YouTube и другим сервисам не кэшируются: это живые данные. */
const VERSION = 'eduhub-2026-12-28-code-review-2';
const SHELL = [
 "./index.html",
 "./css/app.css",
 "./js/config.js",
 "./js/content.js",
 "./js/content-climate.js",
 "./js/content-python.js",
 "./js/00-seed.js",
 "./js/01-core.js",
 "./js/02-catalog.js",
 "./js/03-catalog-save.js",
 "./js/03a-gemini.js",
 "./js/04-infographics.js",
 "./js/05-eduvideo.js",
 "./js/06-webar.js",
 "./js/07-webar-scene.js",
 "./js/08-webar-ui.js",
 "./js/09-accounts.js",
 "./js/10-cloud.js",
 "./js/11-classes.js",
 "./js/12-community.js",
 "./js/13-test-builder.js",
 "./js/14-interactive-video.js",
 "./js/15-eduvideo-extras.js",
 "./js/16-scorm.js",
 "./js/17-realtime.js",
 "./js/18-pwa.js",
 "./js/19-command-palette.js",
 "./js/19a-topic-pack.js",
 "./js/19b-ai-studios.js",
 "./js/19c-sources.js",
 "./js/19d-game-runtime.js",
 "./js/19e-gamify.js",
 "./js/19f-climate.js",
 "./js/19g-assembly.js",
 "./js/19h-assembly3d.js",
 "./js/19i-python.js",
 "./js/19j-code-review.js",
 "./lib/library.json",
 "./js/20-boot.js",
 "./manifest.webmanifest",
 "./icons/icon-192.png",
 "./icons/icon-512.png",
 "./icons/icon-maskable-512.png",
 "./icons/apple-touch-icon.png"
];
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL))); });   // новая версия включается сразу
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate' && url.origin === location.origin) {        // страницы: сеть, при её отсутствии — сохранённая копия
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  if (/\.mp4$/i.test(url.pathname)) return;                            // видео не кэшируем: файлы большие и загружаются частями
  if (url.origin === location.origin) {                                 // файлы сайта: сеть, без интернета — кэш
    e.respondWith(fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return r; }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  if (CDN.test(req.url)) {                                              // библиотеки и шрифты CDN: кэш, затем обновление в фоне
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
