// v12.4.3：駕駛艙搬到 /tools/cockpit/；舊位置的背景程式自己解除註冊，不再攔任何請求。
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.registration.unregister()));
