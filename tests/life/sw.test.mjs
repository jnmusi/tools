// sw.js：房間的資料存過就不再下載，換版時舊的拿掉；頁面和程式走網路、斷線用存著的；Google 與別的網站完全不經手。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('../../life/sw.js', import.meta.url), 'utf8'), S = 'https://site.test', wait = () => new Promise(r => setTimeout(r, 5));
function boot(names = []) {
  const on = {}, boxes = new Map(names.map(n => [n, new Map()])), net = { asked: [], up: true }, key = r => (typeof r === 'string' ? r : r.url);
  const cache = m => ({ match: async r => m.get(key(r)), put: async (r, v) => { m.set(key(r), v); }, keys: async () => [...m.keys()].map(url => ({ url })), delete: async r => m.delete(key(r)) });
  const caches = { open: async n => cache(boxes.get(n) || boxes.set(n, new Map()).get(n)), keys: async () => [...boxes.keys()], delete: async n => boxes.delete(n) };
  const self = { addEventListener: (k, f) => { on[k] = f; }, location: { origin: S }, clients: { claim() {} }, registration: { scope: S + '/life/' }, skipWaiting() {} };
  vm.runInNewContext(src, { self, URL, caches, fetch: async r => { net.asked.push(key(r)); if (!net.up) throw new TypeError('沒有網路'); const x = { ok: true, status: 200, body: key(r), clone: () => x }; return x; } });
  const ask = async url => { let p; on.fetch({ request: { url, method: 'GET' }, respondWith: x => { p = x; }, waitUntil() {} }); const r = await p; await wait(); return r; };
  return { ask, net, boxes, fire: async (k, e = {}) => { let p; on[k]({ ...e, waitUntil: x => { p = x; } }); await p; } };
}
test('房間的資料：抓過一次就不再下載，斷線也有；內容代號變了，舊的那份拿掉', async () => {
  const { ask, net, boxes } = boot(), a = S + '/life/house/props.bin?v=aa', b = S + '/life/house/props.bin?v=bb';
  await ask(a); await ask(a); assert.equal(net.asked.length, 1); net.up = false; assert.equal((await ask(a)).body, a); net.up = true; await ask(b); assert.deepEqual([...boxes.get('life-house').keys()], [b]);
});
test('頁面與程式：每次都向網路拿，斷線用上次那份；沒存過就照實失敗', async () => {
  const { ask, net } = boot(), page = S + '/life/', js = S + '/life/boot.js?v=1', lib = S + '/shared/auth.js'; for (const u of [page, js, lib, page]) await ask(u); assert.equal(net.asked.length, 4);
  net.up = false; assert.equal((await ask(S + '/life/?x=1')).body, page); assert.equal((await ask(js)).body, js); assert.equal((await ask(lib)).body, lib); await assert.rejects(ask(S + '/life/boot.js?v=2'));
});
test('第一次來：頁面交過來的檔補存一次；別的網站和不認得的不存', async () => {
  const { net, boxes, fire } = boot(); await fire('message', { data: { keep: [S + '/life/', S + '/life/house/a.bin?v=1', S + '/day/x.js', 'https://www.googleapis.com/x'] } }); assert.deepEqual(net.asked.sort(), [S + '/life/', S + '/life/house/a.bin?v=1']); assert.deepEqual([...boxes.keys()].sort(), ['life-house', 'life-shell']);
});
test('換版時清掉舊首頁的圖；Google、天氣、電台、別的資料夾不經手', async () => {
  const { ask, net, boxes, fire } = boot(['life-room', 'life-body3d', 'day-x']); await fire('activate'); assert.deepEqual([...boxes.keys()].sort(), ['day-x', 'life-body3d']);
  for (const u of ['https://www.googleapis.com/x', 'https://sheets.googleapis.com/v4/x', 'https://api.open-meteo.com/v1/forecast', 'https://stream.srg-ssr.ch/srgssr/rsj/mp3/128', 'https://livestreaming-node-1.srg-ssr.ch/x', S + '/day/']) assert.equal(await ask(u), undefined); assert.equal(net.asked.length, 0);
});
