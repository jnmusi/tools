// 成長管理室 manage/core.js v14.6.1：今天那格補登到一半的草稿不當成進行中、平板不拿出來；真的開始的格照舊
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
import { E, D1, build, step } from './fixtures.mjs';
const SY = await import('data:text/javascript;base64,' + fs.readFileSync(new URL('../../star/sync.js', import.meta.url)).toString('base64'));
const src = fs.readFileSync(new URL('../../manage/core.js', import.meta.url), 'utf8'), M = D1 + '|M', N = D1 + '|N';
const S = build([step('M', '甲', 'timed'), step('M', '乙', 'timed')], [step('N', '丙', 'timed')]);
/** 開一份 core.js：時鐘固定在 D1 的 hm，不連網；live＝最後一次寫出去的同步檔 */
function open(hm) { let now = Date.parse(D1 + 'T' + hm + ':00+08:00'), live = null; const store = new Map(), idle = () => new Promise(() => {}), put = f => { live = JSON.parse(JSON.stringify(f(live))); return Promise.resolve(); };
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const w = { STAR: S, STAR_ENGINE: E, STAR_TEXT: t => t, GAPI: { callTool: idle }, STAR_AUTH: { isAuthLost: () => false, getState: () => ({ signedIn: true, minutesLeft: 50, scopes: [] }), onChange() {} }, LIBRARY: { state: { items: [], loaded: false }, load: idle },
    SYNC: { ...SY, device: 't', now: put, schedule: put, read: idle, flush() {} }, MANAGE_ENV: {}, addEventListener() {} };
  const g = { window: w, document: { visibilityState: 'visible', addEventListener() {}, getElementById: () => null }, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    Date: Clock, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, console, Intl, Promise };
  vm.runInNewContext(src, g); const A = w.MG; A.setHooks({}); A.refresh(); return { A, live: () => live, to: h => { now = Date.parse(D1 + 'T' + h + ':00+08:00'); A.refresh(); } }; }
const makeup = p => { p.A.UI.pageKey = M; p.A.setTime(M, '甲|1', 's', '07:00'); p.A.setTime(M, '甲|1', 'e', '07:05'); };

test('補登到一半：草稿有同步，但不算進行中，也不寫 running、cur', () => { const p = open('09:40'); assert.equal(p.A.M.regDays[0].dueM, true); assert.equal(p.A.liveKey(), M); makeup(p);
  const d = p.live().drafts[M]; assert.equal(d.steps.length, 1); assert.equal(d.submitted, true); assert.equal(p.live().running, null); assert.equal(p.live().cur, null); p.A.UI.pageKey = null;
  assert.equal(p.A.isMk(M), true); assert.equal(p.A.started(M), false); assert.equal(p.A.draftOf(M), null); assert.equal(p.A.liveKey(), M); p.to('17:01'); assert.equal(p.A.liveKey(), N); });
test('只打開補登、沒改就離開：不留草稿', () => { const p = open('09:40'); p.A.UI.pageKey = M; p.A.nctx(M); p.A.UI.pageKey = null; p.A.leaveEdit(); assert.equal(p.A.fdGet(M), null); assert.equal(p.live(), null); });
test('真的按了開始的格不標；先補登、另一台又開始了，下一次存就拿掉標記', () => { const p = open('08:00'); p.A.openCell(M); assert.equal(p.A.started(M), true); assert.equal(p.live().cur.slot, 'M'); p.A.UI.pageKey = M; p.A.setTime(M, '甲|1', 'e', '07:05'); assert.equal(p.A.fdGet(M).makeup, undefined); assert.ok(!p.A.fdGet(M).submitted);
  const q = open('09:40'); makeup(q); q.A.RUN.cur = { date: D1, slot: 'M', try: false, at: 1 }; assert.equal(q.A.started(M), true); q.A.setTime(M, '乙|1', 's', '07:26'); assert.equal(q.A.fdGet(M).makeup, undefined); assert.ok(!q.live().drafts[M].submitted); });
test('清掉補登草稿以後可以正常開始', () => { const p = open('09:40'); makeup(p); p.A.UI.pageKey = null; p.A.clearDraft(M); assert.equal(p.A.fdGet(M), null); p.to('09:41'); p.A.openCell(M); assert.equal(p.A.started(M), true); assert.ok(!p.live().drafts[M].submitted); });
test('昨天以前的格補登照舊，不加標記', () => { const p = open('09:40'), k = '2030-01-04|M'; p.A.UI.pageKey = k; p.A.setTime(k, '甲|1', 's', '07:00'); assert.equal(p.A.fdGet(k).makeup, undefined); assert.ok(!p.A.fdGet(k).submitted); });
