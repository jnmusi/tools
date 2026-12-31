// 房間的圖離線也看得到：sw.js 只快取 life/room/ 底下的圖，其他照舊走網路。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('../../life/sw.js', import.meta.url), 'utf8');
function boot() {
  const on = {}, box = new Map(), net = { asked: [], up: true }, key = r => (typeof r === 'string' ? r : r.url);
  const cache = { match: async r => box.get(key(r)), put: async (r, v) => { box.set(key(r), v); }, keys: async () => [...box.keys()].map(url => ({ url })), delete: async r => box.delete(key(r)) };
  const self = { addEventListener: (k, f) => { on[k] = f; }, location: { origin: 'https://site.test' }, clients: { claim() {} }, registration: { scope: 'https://site.test/life/' }, skipWaiting() {} };
  vm.runInNewContext(src, { self, URL, caches: { open: async () => cache }, fetch: async r => { net.asked.push(key(r)); if (!net.up) throw new TypeError('沒有網路'); const x = { ok: true, status: 200, body: key(r), clone: () => x }; return x; } });
  const ask = async (url) => { let p; on.fetch({ request: { url, method: 'GET' }, respondWith: x => { p = x; }, waitUntil() {} }); return p; }; return { ask, net, box };
}
test('房間的圖：抓過一次就從快取拿，斷線也有；換版本時舊的那張拿掉', async () => {
  const { ask, net, box } = boot(), a = 'https://site.test/life/room/p-day.webp?v=r1', b = 'https://site.test/life/room/p-day.webp?v=r2'; await ask(a); await new Promise(r => setTimeout(r, 5)); net.up = false; assert.equal((await ask(a)).body, a); assert.equal(net.asked.length, 1);
  net.up = true; await ask(b); await new Promise(r => setTimeout(r, 5)); assert.deepEqual([...box.keys()], [b]);
});
test('其他檔案、別的網站：不進快取', async () => { const { ask, box } = boot(); await ask('https://site.test/life/home.js?v=1'); await ask('https://site.test/life/'); assert.equal(await ask('https://www.googleapis.com/x'), undefined); assert.equal(box.size, 0); });
