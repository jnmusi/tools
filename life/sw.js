// 只為讓瀏覽器把本頁認成可安裝的 App。不快取、不離線（不做離線瀏覽）。
// 只經手本站的請求、照常走網路；Google 登入與 API 的請求完全不經手。
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (new URL(e.request.url).origin !== self.location.origin) return;
  // 版本號檔每次都向伺服器確認有沒有新的，免得瀏覽器拿 10 分鐘內的舊版本號、看不到剛上線的版本
  const fresh = /\/version\.js$/.test(new URL(e.request.url).pathname);
  e.respondWith(fetch(e.request, fresh ? { cache: 'no-cache' } : undefined));
});
// 午休通知按下去：告訴正在開的頁面按了哪一顆（起來了、再 5 分鐘），並把頁面叫到前面。頁面已經被關掉就重新打開。
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => {
    const mine = all.filter((c) => c.url.startsWith(self.registration.scope));
    mine.forEach((c) => c.postMessage({ nap: e.action || 'open' }));
    if (e.action === 'snooze' && mine.length) return undefined; // 繼續睡，不用亮畫面
    return mine.length ? mine[0].focus() : self.clients.openWindow('./');
  }));
});
