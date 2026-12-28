// 成長管理室 v14.6.2：按開始後馬上按暫停（開始那一筆還在寫雲端），暫停也要寫得到平板讀的 running（工單 SK-016）
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
import { E, D1, build, step } from './fixtures.mjs';
const SY = await import('data:text/javascript;base64,' + fs.readFileSync(new URL('../../star/sync.js', import.meta.url)).toString('base64'));
const src = fs.readFileSync(new URL('../../manage/core.js', import.meta.url), 'utf8'), N = D1 + '|N';
const S = build([step('M', '甲', 'timed')], [step('N', '丙', 'timed'), step('N', '丁', 'timed')], {}, { pause_reasons: '戊、己' });
const settle = async () => { for (let i = 0; i < 60; i++) await new Promise(r => setImmediate(r)); };
/** 用真的 sync.js 接一個假雲端檔；hold() 之後的寫入停在路上，release() 才寫成 */
function open(fileId) { let now = Date.parse(D1 + 'T18:00:00+08:00'), file = null, ver = 0, gate = null, go = null, writes = 0; const store = new Map(), idle = () => new Promise(() => {});
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const gf = async (url, scope, o) => { if (o && o.body) { writes++; const t = JSON.parse(o.body); if (gate) await gate; file = t; ver++; return { id: 'f' }; } if (/fields=version/.test(url)) return { version: ver }; if (/alt=media/.test(url)) return file && JSON.parse(JSON.stringify(file)); return { files: [{ id: 'f' }] }; };
  const w = { STAR: S, STAR_ENGINE: E, STAR_TEXT: t => t, GAPI: { callTool: idle }, STAR_AUTH: { isAuthLost: () => false, getState: () => ({ signedIn: true, minutesLeft: 50, scopes: [] }), onChange() {} }, LIBRARY: { state: { items: [], loaded: false }, load: idle }, MANAGE_ENV: {}, addEventListener() {} };
  w.SYNC = { ...SY, ...SY.makeSync({ googleFetch: gf, readFirst: true, fileId, onWritten: b => w.STAR_ON_SYNC_OK(b), onError: e => { throw e; } }) };
  const g = { window: w, document: { visibilityState: 'visible', addEventListener() {}, getElementById: () => null }, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    Date: Clock, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, console, Intl, Promise };
  vm.runInNewContext(src, g); const A = w.MG; A.setHooks({}); A.refresh();
  return { A, file: () => file, writes: () => writes, tick: s => { now += s * 1000; }, hold: () => { gate = new Promise(r => { go = r; }); }, release: () => { gate = null; go(); } }; }

for (const [name, id] of [['共用檔', 'f'], ['應用程式資料區', undefined]]) {
  for (const [act, v] of [['npausego', '戊'], ['nkpause', '乙']]) test(`${name}：開始 2 秒就按暫停（${act}），平板讀到的是暫停中`, async () => { const p = open(id); p.A.openCell(N, '在家'); await settle();
    p.hold(); const n = p.writes(); p.A.act(N, 'nstart', { k: '丙|1' }); await settle(); assert.equal(p.writes(), n + 1, '開始那一筆正在寫'); p.tick(2);
    p.A.act(N, act, { k: '丙|1', v }); p.release(); await settle();
    const r = p.file().running; assert.equal(r.k, '丙'); assert.equal(p.file().drafts[N].steps[0].pausedAt > 0, true); assert.equal(r.paused, true); assert.equal(r.reason, v); assert.equal(p.A.RUN.running.paused, true); assert.equal(p.A.pendingCount(), 0); });
  test(`${name}：暫停後馬上按繼續，平板讀到的是計時中`, async () => { const p = open(id); p.A.openCell(N, '在家'); p.A.act(N, 'nstart', { k: '丙|1' }); await settle(); p.tick(5);
    p.hold(); p.A.act(N, 'npausego', { k: '丙|1', v: '戊' }); await settle(); p.tick(2); p.A.act(N, 'nresume', { k: '丙|1' }); p.release(); await settle();
    const r = p.file().running; assert.equal(r.paused, false); assert.equal(r.pausedMs, 2000); });
}
