// 成長管理室 v14.11.0：會問一句的平板暫停（工單 SK-026）——滿 3 分手機響一次，再 1 分沒按「繼續暫停」就從到期那一刻接著計時
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
import { E, D1, build, step } from './fixtures.mjs';
const SY = await import('data:text/javascript;base64,' + fs.readFileSync(new URL('../../star/sync.js', import.meta.url)).toString('base64'));
const src = fs.readFileSync(new URL('../../manage/core.js', import.meta.url), 'utf8'), N = D1 + '|N', MIN = 60000;
// 原因「乙」不限時、會問一句；「甲」照舊最多 4 分（fixtures 的 kid_pause_max_min）
const S = build([step('M', '甲', 'timed')], [step('N', '丙', 'timed'), step('N', '丁', 'timed')], { kid_pause_nocap: '乙', kid_pause_nocap_from: D1, kid_pause_ask_min: '3', kid_pause_ask_wait_min: '1', kid_pause_ask_from: D1 }, { pause_reasons: '戊、己' });
const settle = async () => { for (let i = 0; i < 60; i++) await new Promise(r => setImmediate(r)); };
function open() { let now = Date.parse(D1 + 'T18:00:00+08:00'), file = null, ver = 0, kid = null, vis = null; const store = new Map(), idle = () => new Promise(() => {}), chimes = [];
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const gf = async (url, scope, o) => { if (o && o.body) { file = JSON.parse(o.body); ver++; return { id: 'f' }; } if (/fields=version/.test(url)) return { version: ver }; if (/alt=media/.test(url)) return file && JSON.parse(JSON.stringify(file)); return { files: [{ id: 'f' }] }; };
  const w = { STAR: S, STAR_ENGINE: E, STAR_TEXT: t => t, GAPI: { callTool: idle }, STAR_AUTH: { isAuthLost: () => false, getState: () => ({ signedIn: true, minutesLeft: 50, scopes: [] }), onChange() {} }, LIBRARY: { state: { items: [], loaded: false }, load: idle }, MANAGE_ENV: {}, addEventListener() {},
    KIDFILE: { read: async () => kid && JSON.parse(JSON.stringify(kid)) } };
  w.SYNC = { ...SY, ...SY.makeSync({ googleFetch: gf, readFirst: true, fileId: 'f', onWritten: b => w.STAR_ON_SYNC_OK(b), onError: e => { throw e; } }) };
  const g = { window: w, document: { visibilityState: 'visible', addEventListener(ev, fn) { if (ev === 'visibilitychange') vis = fn; }, getElementById: () => null }, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    Date: Clock, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, console, Intl, Promise };
  vm.runInNewContext(src, g); const A = w.MG; A.setHooks({ chime: (kind, key, at) => chimes.push([kind, key, at]) }); A.refresh();
  return { A, chimes, file: () => file, now: () => now, tick: s => { now += s * 1000; }, setKid: k => { kid = k; }, poll: async () => { vis(); await settle(); } }; }
const st = p => p.A.fdGet(N).steps[0];
async function started() { const p = open(); p.A.openCell(N, '在家'); p.A.act(N, 'nstart', { k: '丙|1' }); await settle(); p.tick(60); return p; }
const asks = p => p.chimes.filter(c => c[0] === 'kpask');

test('大人替他按的暫停：3 分以前不響，滿 3 分響一次，滿 4 分從到期那一刻接著計時', async () => { const p = await started(); p.A.act(N, 'nkpause', { k: '丙|1', v: '乙' }); await settle(); const s0 = st(p).pausedAt;
  assert.deepEqual({ ...p.A.kpAskOf({ date: D1 }, st(p)), a: 0, id: 0 }, { id: 0, end: s0 + 4 * MIN, ask: s0 + 3 * MIN, a: 0 });
  p.tick(179); await p.poll(); assert.equal(asks(p).length, 0); assert.ok(st(p).pausedAt);
  p.tick(2); await p.poll(); await p.poll(); assert.equal(new Set(asks(p).map(c => c[1])).size, 1); assert.equal(asks(p)[0][2], s0 + 3 * MIN); assert.ok(st(p).pausedAt, '還停著');
  p.tick(75); await p.poll(); assert.equal(st(p).pausedAt, null); assert.equal(st(p).pausedMs, 4 * MIN, '只扣到到期那一刻');
  const r = p.file().running; assert.equal(r.paused, false); assert.equal(r.pausedMs, 4 * MIN); assert.equal(r.kpx, undefined); assert.equal(r.kpd.length, 1); });

test('按了「繼續暫停」：從那一刻起再 3 分才再響、再 1 分才接著計時', async () => { const p = await started(); p.A.act(N, 'nkpause', { k: '丙|1', v: '乙' }); await settle(); const s0 = st(p).pausedAt;
  p.tick(200); await p.poll(); assert.equal(asks(p).length >= 1, true); p.A.act(N, 'nkpmore', { k: '丙|1' }); await settle(); const t1 = p.now();
  assert.deepEqual(p.file().running.kpx, { id: st(p).kpo, until: t1 + 4 * MIN }); assert.equal(p.file().running.paused, true);
  p.tick(100); await p.poll(); assert.ok(st(p).pausedAt, '原本的 4 分過了還停著'); assert.equal(new Set(asks(p).map(c => c[1])).size, 1);
  p.tick(85); await p.poll(); assert.equal(new Set(asks(p).map(c => c[1])).size, 2, '再問一次');
  p.tick(60); await p.poll(); assert.equal(st(p).pausedAt, null); assert.equal(st(p).pausedMs, t1 + 4 * MIN - s0); assert.equal(st(p).kpx, undefined); });

test('他自己在平板按的暫停：一樣到期接著計時；他按繼續就照他按的時刻', async () => { const p = await started(), s = p.now(), kp = { id: 'k1', date: D1, slot: 'N', 'try': false, k: '丙', rep: 1, s, reason: '乙', e: null };
  p.setKid({ kpause: kp }); await p.poll(); assert.equal(st(p).pausedAt, s); assert.equal(st(p).pzReason, '自己乙');
  p.tick(185); await p.poll(); assert.equal(asks(p).length >= 1, true); p.tick(120); await p.poll(); assert.equal(st(p).pausedAt, null); assert.equal(st(p).pausedMs, 4 * MIN);
  const q = await started(), s2 = q.now(), k2 = { ...kp, id: 'k2', s: s2 }; q.setKid({ kpause: k2 }); await q.poll(); q.tick(100); q.setKid({ kpause: { ...k2, e: s2 + 90000 } }); await q.poll(); assert.equal(st(q).pausedAt, null); assert.equal(st(q).pausedMs, 90000); assert.equal(asks(q).length, 0); });

test('手機睡著很久才醒：還是只扣到到期那一刻', async () => { const p = await started(); p.A.act(N, 'nkpause', { k: '丙|1', v: '乙' }); await settle(); p.tick(1800); await p.poll(); assert.equal(st(p).pausedAt, null); assert.equal(st(p).pausedMs, 4 * MIN); });

test('有上限的原因照舊：不問，時間到自動繼續', async () => { const p = await started(); p.A.act(N, 'nkpause', { k: '丙|1', v: '甲' }); await settle(); assert.equal(p.A.kpAskOf({ date: D1 }, st(p)), null);
  p.tick(200); await p.poll(); assert.equal(asks(p).length, 0); assert.ok(st(p).pausedAt); p.tick(60); await p.poll(); assert.equal(st(p).pausedAt, null); assert.equal(st(p).pausedMs, 4 * MIN); });

test('大人按的一般暫停不受影響', async () => { const p = await started(); p.A.act(N, 'npausego', { k: '丙|1', v: '戊' }); await settle(); p.tick(1800); await p.poll(); assert.ok(st(p).pausedAt); assert.equal(asks(p).length, 0); });

// 工單 SK-025：平板的總結留到大人按「結束回顧」；孩子可以自己選目標的開關
test('結束回顧：今天送出的正式格才有；按了寫進同步檔，再送出一次又可以按', async () => { const p = open(), R = p.A.RUN; p.A.openCell(N, '在家'); await settle();
  assert.equal(p.A.sumOpen(D1, 'N'), false); R.lastSlotDone = { date: D1, slot: 'N', 'try': false, at: 'a1', sum: {}, hold: true }; assert.equal(p.A.sumOpen(D1, 'N'), true); assert.equal(p.A.sumOpen(D1, 'M'), false);
  assert.equal(p.A.sumEndNow(D1, 'N'), true); await settle(); assert.equal(p.file().sumEnd.of, 'a1'); assert.equal(p.A.sumOpen(D1, 'N'), false); assert.equal(p.A.sumEndNow(D1, 'N'), false);
  R.lastSlotDone = { ...R.lastSlotDone, at: 'a2' }; assert.equal(p.A.sumOpen(D1, 'N'), true);
  R.lastSlotDone = { ...R.lastSlotDone, 'try': true }; assert.equal(p.A.sumOpen(D1, 'N'), false); R.lastSlotDone = { date: D1, slot: 'N', at: 'a3', sum: {} }; assert.equal(p.A.sumOpen(D1, 'N'), false, '舊版送出的沒有 hold'); });
test('目標開關：關掉寫進同步檔，打開就拿掉', async () => { const p = open(); p.A.openCell(N, '在家'); await settle(); p.A.setRun('goalLock', true); await settle(); assert.equal(p.file().goalLock, true); p.A.setRun('goalLock', false); await settle(); assert.equal(p.file().goalLock, undefined); });
