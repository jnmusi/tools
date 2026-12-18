// 只為讓瀏覽器把本頁認成可安裝的 App。不快取、不離線（同 ../star/sw.js）。
// 只經手本站的 GET 請求；Google 登入與 API 的請求完全不經手。每次都先跟伺服器確認有沒有新版（cache: 'no-cache'）。
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).catch(() => fetch(req)));
});
