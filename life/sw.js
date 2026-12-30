// 讓瀏覽器把本頁認成可安裝的 App。頁面本身不快取、不離線；只有首頁房間的圖（room/）和 3D 人物的檔（body3d/）用過一次就留著，下次不用再下載，斷線、換日夜時照樣有。
// 只經手本站的請求、照常走網路；Google 登入與 API 的請求完全不經手。
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (new URL(e.request.url).origin !== self.location.origin) return;
  const u = new URL(e.request.url);
  if (u.pathname.includes('/life/room/')) { e.respondWith(picture(e.request)); return; }
  if (e.request.method === 'GET' && /\/life\/body3d\/[\w.-]+$/.test(u.pathname) && u.searchParams.has('v')) { e.respondWith(keep(e.request, u)); return; }
  // 版本號檔每次都向伺服器確認有沒有新的，免得瀏覽器拿 10 分鐘內的舊版本號、看不到剛上線的版本
  const fresh = /\/version\.js$/.test(new URL(e.request.url).pathname);
  e.respondWith(fetch(e.request, fresh ? { cache: 'no-cache' } : undefined));
});
// 圖的網址帶內容的代號（?v=），內容變了網址就變，所以快取裡有就直接用；存新的時候把同一張的舊版拿掉
async function picture(req) {
  const box = await caches.open('life-room'), hit = await box.match(req); if (hit) return hit;
  const res = await fetch(req); if (!res.ok) return res;
  const copy = res.clone(), name = new URL(req.url).pathname;
  box.put(req, copy).then(async () => { for (const k of await box.keys()) if (new URL(k.url).pathname === name && k.url !== req.url) await box.delete(k); }).catch(() => { /* 存不下就下次再抓 */ });
  return res;
}
// 網址帶版本號，同一版的內容不會變（載入失敗重試時多帶的 try 不算進去）：有存就用存的；拿到新版時把同一個檔的舊版刪掉
async function keep(req, u) {
  const key = u.origin + u.pathname + '?v=' + u.searchParams.get('v'), box = await caches.open('life-body3d'), had = await box.match(key); if (had) return had;
  const r = await fetch(req);
  if (r.ok) { try { await box.put(key, r.clone()); for (const k of await box.keys()) { if (new URL(k.url).pathname === u.pathname && k.url !== key) await box.delete(k); } } catch { /* 空間不夠就不留，照樣能用 */ } }
  return r;
}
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
