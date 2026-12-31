// 讓瀏覽器把本頁認成可安裝的 App，也讓它斷線時開得起來。只經手本站 life/ 與 shared/ 的檔；Google 登入、試算表、天氣的請求完全不經手，紀錄也不會存在這裡。
// 三種做法：
//   一、首頁房間的資料（house/，網址帶內容代號）與 3D 人物（body3d/，網址帶版本）：存過就直接用，不再下載；內容變了網址就變，舊的那份刪掉。
//   二、頁面與程式：照常走網路拿最新的，順便留一份；斷線時用留著的那份。
//   三、版本號檔：每次都向伺服器確認有沒有新的，免得拿到 10 分鐘內的舊版本號。
const DATA = 'life-house', BODY = 'life-body3d', SHELL = 'life-shell', MINE = [DATA, BODY, SHELL];
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (/^life-/.test(k) && !MINE.includes(k)) await caches.delete(k); // 舊首頁的圖
  await self.clients.claim();
})()));
const isData = (u) => u.searchParams.has('v') && /\/life\/house\/[\w.-]+\.(bin|webp|jpg|json|woff2)$/.test(u.pathname);
const isBody = (u) => u.searchParams.has('v') && /\/life\/body3d\/[\w.-]+$/.test(u.pathname);
const isShell = (u) => /\/(life|shared)\/([\w./-]*\.(js|css|webmanifest|html))?$/.test(u.pathname);
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin || e.request.method !== 'GET') return;
  if (isData(u)) e.respondWith(keep(DATA, e.request, u));
  else if (isBody(u)) e.respondWith(keep(BODY, e.request, u));
  else if (isShell(u)) e.respondWith(shell(e.request, u));
});
// 存的名字：路徑加 v（重試時多帶的參數不算）；頁面本身不看參數
const nameOf = (u) => u.origin + u.pathname + (u.searchParams.has('v') ? '?v=' + u.searchParams.get('v') : '');
async function store(box, key, res) { // 同一個檔只留最新的一份
  try {
    await box.put(key, res);
    const path = new URL(key).pathname;
    for (const k of await box.keys()) if (new URL(k.url).pathname === path && k.url !== key) await box.delete(k);
  } catch { /* 空間不夠就不留，照樣能用 */ }
}
async function keep(name, req, u) {
  const box = await caches.open(name), key = nameOf(u), had = await box.match(key);
  if (had) return had;
  const r = await fetch(req);
  if (r.ok) await store(box, key, r.clone());
  return r;
}
async function shell(req, u) {
  const key = nameOf(u), fresh = /\/version\.js$/.test(u.pathname);
  try {
    const r = await fetch(req, fresh ? { cache: 'no-cache' } : undefined);
    if (r.ok) { const copy = r.clone(); caches.open(SHELL).then((box) => store(box, key, copy)); }
    return r;
  } catch (err) {
    const had = await (await caches.open(SHELL)).match(key);
    if (had) return had;
    throw err;
  }
}
// 第一次來的時候這支還沒接手：頁面開好後把用到的檔名交過來，補存一次（多半從瀏覽器自己的快取拿，不用再下載）
self.addEventListener('message', (e) => {
  if (!e.data || !Array.isArray(e.data.keep)) return;
  e.waitUntil(Promise.all(e.data.keep.map(async (x) => {
    const u = new URL(x), name = isData(u) ? DATA : isBody(u) ? BODY : isShell(u) ? SHELL : '';
    if (!name || u.origin !== self.location.origin) return;
    const box = await caches.open(name), key = nameOf(u);
    if (await box.match(key)) return;
    const r = await fetch(x).catch(() => null);
    if (r && r.ok) await store(box, key, r);
  })));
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
