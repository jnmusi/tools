// 倒數型步驟（steps countdown，工單 SK-024）：設定檢查、不給星、平板講哪幾句與剩下的時間、手機上被別的步驟打斷後接著倒數
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
import { E, D0, D1, D2, build, problems, step, did } from './fixtures.mjs';
const SY = await import('data:text/javascript;base64,' + fs.readFileSync(new URL('../../star/sync.js', import.meta.url)).toString('base64'));
const cd = (sl, o = {}) => step(sl, '倒', 'timed', { ref_min: '15', star_max: '0', countdown: '5', ...o }), other = sl => step(sl, '甲', 'timed');
test('設定：只收新制計時步驟、比參考時間小的分鐘數；留白照舊', () => {
  assert.deepEqual(problems([cd('M')], [other('N')]), []); assert.equal(build([cd('M')], [other('N')]).steps.new.M.find(o => o.k === '倒').countdown, 5);
  assert.equal(build([other('M')], [other('N')]).steps.new.M.find(o => o.k === '甲').countdown, null);
  for (const bad of [{ countdown: 'x' }, { countdown: '15' }]) assert.equal(problems([cd('M', bad)], [other('N')]).length, 1);
  assert.equal(problems([step('M', '乙', 'untimed', { countdown: '5' })], [other('N')]).length, 1); });
test('不給星、不算滿分、超過也不算超時', () => { const S = build([cd('M'), other('M')], [other('N')]), d = { sys: 12, steps: [did('倒', 20, { from: 360 }), did('甲', 5, { from: 400 })] }, sc = E.cellScore(S, 'M', D1, d, true);
  assert.equal(sc.full, 3); assert.equal(sc.total, 3); });
test('同一步換設定：舊的一列到前一天，只在星期二又不是放假日的晚上出現', () => { const S = build([step('M', '倒', 'untimed', { until: D0 }), cd('M', { from: D1 })], [other('N'), cd('N', { from: D1, days: '2,school' })]);
  assert.equal(E.defOf(S, 'M', '倒', D0).countdown, null); assert.equal(E.defOf(S, 'M', '倒', D1).countdown, 5);
  const has = d => E.daySteps(S, 'N', d, '在家', false, { steps: [] }).some(o => o.k === '倒'); assert.equal(has(D1), false); assert.equal(has(D2), true); });
const src = fs.readFileSync(new URL('../../star/tablet.js', import.meta.url), 'utf8'), cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
test('平板：只排剩 5 分和時間到兩句，剩下的時間到 0 停住', () => { const g = { S: { live: null }, elMs: r => r.el, Object, Math }; vm.runInNewContext(cut('var GAP=7000', '/* 幾句輪流'), g);
  const r = { slot: 'M', k: '倒', ref: 15, untimed: false, el: 20 * 60000 }, plan = c => JSON.parse(JSON.stringify(g.cuePlan(r, { kind: 'timed', countdown: c, repeatSec: 30 })));
  assert.deepEqual(plan(5), [{ t: 600000, kind: 'cd_warn' }, { t: 900000, kind: 'cd_stop' }]); assert.deepEqual(plan(0), [{ t: 900000, kind: 'cd_stop' }]); assert.equal(g.cdLeft(r, 0), 0); r.el = 60000; assert.equal(g.cdLeft(r, 0), 840000);
  assert.ok(plan(null).some(c => c.kind === 'half')); });
test('手機：中途開始別的步驟就讓路，回來接著倒數、剩下的時間不變', () => { const S = build([other('M')], [cd('N'), other('N')]), N = D1 + '|N'; let now = Date.parse(D1 + 'T18:00:00+08:00'); const idle = () => new Promise(() => {}), store = new Map();
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const w = { STAR: S, STAR_ENGINE: E, STAR_TEXT: t => t, GAPI: { callTool: idle }, STAR_AUTH: { isAuthLost: () => false, getState: () => ({ signedIn: true, minutesLeft: 50, scopes: [] }), onChange() {} }, LIBRARY: { state: { items: [], loaded: false }, load: idle }, MANAGE_ENV: {}, addEventListener() {} };
  w.SYNC = { ...SY, ...SY.makeSync({ googleFetch: idle, readFirst: true, fileId: 'f', onWritten() {}, onError() {} }) };
  vm.runInNewContext(fs.readFileSync(new URL('../../manage/core.js', import.meta.url), 'utf8'), { window: w, document: { visibilityState: 'visible', addEventListener() {}, getElementById: () => null }, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }, Date: Clock, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, console, Intl, Promise });
  const A = w.MG, st = () => A.nctx(N).d.steps.find(s => s.k === '倒'), go = m => { now += m * 60000; }; A.setHooks({}); A.refresh(); A.openCell(N, '在家');
  A.act(N, 'nstart', { k: '倒|1' }); go(4); A.act(N, 'nstart', { k: '甲|1' }); assert.ok(st().hold); assert.equal(A.RUN.running.k, '甲'); go(10); A.act(N, 'nfinish', { k: '甲|1' });
  A.act(N, 'ndlgo', { k: '倒|1' }); const r = A.RUN.running; assert.equal(r.k, '倒'); assert.equal(r.ref, 15); assert.equal(r.untimed, false); assert.equal(now - Date.parse(r.s) - r.pausedMs, 4 * 60000);
  go(11); A.act(N, 'nfinish', { k: '倒|1' }); assert.equal(E.durOf(st()), 15); });
test('平板：早上還沒倒數完就到收尾時刻，講一次；晚上、已經到 0 都不講', () => { const said = [], at = t => Date.parse(D1 + 'T' + t + ':10+08:00'), g = { S: { live: null, dlSpoken: {} }, ST: { dl: { stop: '06:40' } }, elMs: r => r.el, speak: t => said.push(t), T: k => k, stepName: r => r.k, Object, Math, Date };
  vm.runInNewContext(cut('var GAP=7000', '/* 幾句輪流') + cut('function cdStopVoice', 'function voiceTick'), g); const df = { kind: 'timed', countdown: 5 }, r = { date: D1, slot: 'M', k: '倒', ref: 15, el: 60000 };
  g.cdStopVoice(r, df, at('06:39')); assert.equal(said.length, 0); g.cdStopVoice({ ...r, slot: 'N' }, df, at('06:40')); g.cdStopVoice({ ...r, el: 900000 }, df, at('06:40')); assert.equal(said.length, 0);
  g.cdStopVoice(r, df, at('06:40')); g.cdStopVoice(r, df, at('06:40')); assert.deepEqual(said, ['voice_dl_stop']); });
