// 成長管理室 manage/core.js v14.8.0：做到一半收尾（剩下的記沒做）、甲規的起訖與寫入
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
import { E, D1, build, step } from './fixtures.mjs';
const SY = await import('data:text/javascript;base64,' + fs.readFileSync(new URL('../../star/sync.js', import.meta.url)).toString('base64'));
const src = fs.readFileSync(new URL('../../manage/core.js', import.meta.url), 'utf8'), N = D1 + '|N';
const S = build([step('M', '甲', 'timed')], [step('N', '丙', 'timed'), step('N', '丁', 'timed'), step('N', '戊', 'untimed'), step('N', '書', 'story')], { confine_name: '甲規' });
const S0 = build([step('M', '甲', 'timed')], [step('N', '丙', 'timed')]);
function open(hm, day = D1, star = S) { let now = Date.parse(day + 'T' + hm + ':00+08:00'), live = null; const cal = [], store = new Map(), idle = () => new Promise(() => {}), put = f => { live = JSON.parse(JSON.stringify(f(live))); return Promise.resolve(); };
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const callTool = async (_, n, i) => { if (n === 'list_events') return { payload: { events: cal.filter(e => e.start.date === i.startTime.slice(0, 10)) } };
    if (n === 'create_event') { const e = { id: 'e' + cal.length, summary: i.summary, description: i.description, start: { date: i.startTime.slice(0, 10) } }; cal.push(e); return { payload: e }; }
    if (n === 'delete_event') { cal.splice(cal.findIndex(e => e.id === i.eventId), 1); return { payload: {} }; } return idle(); };
  const w = { STAR: star, STAR_ENGINE: E, STAR_TEXT: t => t, GAPI: { callTool }, STAR_AUTH: { isAuthLost: () => false, getState: () => ({ signedIn: true, minutesLeft: 50, scopes: [] }), onChange() {} }, LIBRARY: { state: { items: [], loaded: false }, load: idle },
    SYNC: { ...SY, device: 't', now: put, schedule: put, read: idle, flush() {} }, MANAGE_ENV: {}, addEventListener() {} };
  const g = { window: w, document: { visibilityState: 'visible', addEventListener() {}, getElementById: () => null }, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }, Date: Clock, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, console, Intl, Promise };
  vm.runInNewContext(src, g); const A = w.MG; A.setHooks({}); A.refresh(); return { A, cal, live: () => live, to: h => { now = Date.parse(day + 'T' + h + ':00+08:00'); A.refresh(); } }; }

test('做到一半收尾：做完的星星不動，計時中與沒開始的記沒做，故事不動', () => { const p = open('18:00'), A = p.A; A.openCell(N, '在家'); A.act(N, 'nstart', { k: '丙|1' }); p.to('18:05'); A.act(N, 'nfinish', { k: '丙|1' }); A.act(N, 'nstart', { k: '丁|1' }); p.to('18:07');
  const before = A.nctx(N).sc.total; assert.ok(before > 0); assert.equal(A.restOf(A.nctx(N)).map(q => q.k + (q.on ? '*' : '')).join(), '丁*,戊');
  A.act(N, 'nendrest', {}); const x = A.nctx(N), st = k => A.findSt(x.d, k + '|1');
  assert.equal(x.sc.total, before); assert.equal(st('丙').st == null, true); assert.equal(st('丁').st, 'skip'); assert.equal(st('戊').st, 'skip'); assert.equal(st('書'), null);
  assert.equal(x.scF.cnt.skip, 2); assert.equal(A.restOf(x).length, 0); assert.equal(p.live().running, null); assert.ok(!p.live().drafts[N].submitted);
  const lines = A.nLines('N', D1, x.d).join('\n'); assert.match(lines, /丁.*沒做/); assert.match(lines, /戊.*沒做/); });
test('記成沒做以後，單獨一步還能改回還沒做', () => { const p = open('18:00'), A = p.A; A.openCell(N, '在家'); A.act(N, 'nendrest', {}); A.act(N, 'nundo', { k: '丁|1' }); assert.equal(A.restOf(A.nctx(N)).map(q => q.k).join(), '丁'); });
test('甲規到下一個週末結束；週六、週日宣布的算到再下一個', () => { const e = open('18:00').A.groundEnd; assert.deepEqual(['2026-12-28', '2027-01-01', '2027-01-02', '2027-01-03'].map(e), ['2027-01-03', '2027-01-03', '2027-01-10', '2027-01-10']); });
test('記甲規：寫一筆全天事件，不影響免登與星數；同一天不重複；可以撤回', async () => { const p = open('18:00'), A = p.A, w = A.weekStars ? JSON.stringify(A.M.miss) : ''; assert.equal(await A.writeGround(D1, '原因甲'), true);
  assert.equal(p.cal.length, 1); assert.equal(p.cal[0].summary, '甲規 到 01/13 原因甲'); const g = A.groundNow(); assert.equal(g.end, '2030-01-13'); assert.equal(g.reason, '原因甲'); assert.equal(Object.keys(A.M.exempt).length, 0); assert.equal(A.M.stars.length, 0); assert.equal(JSON.stringify(A.M.miss), w);
  assert.equal(await A.writeGround(D1, '又一次'), false); assert.equal(p.cal.length, 1); assert.equal(await A.groundUndo(g.id), true); assert.equal(p.cal.length, 0); assert.equal(A.groundNow(), null); });
test('設定表沒填名稱：整塊不出現，也寫不進日曆', async () => { const p = open('18:00', D1, S0); assert.equal(p.A.GDN, ''); assert.equal(await p.A.writeGround(D1, 'x'), false); assert.equal(p.cal.length, 0); assert.equal(p.A.groundNow(), null); });
