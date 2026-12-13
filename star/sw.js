// 只為讓瀏覽器把本頁認成可安裝的 App。不快取、不離線（不做離線瀏覽）。
// 只經手本站的請求、照常走網路；Google 登入與 API 的請求完全不經手。
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(fetch(e.request));
});
