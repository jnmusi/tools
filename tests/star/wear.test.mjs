// 照氣溫選衣服（star/wear.js v12.29.0）：分頁解析、對表、取氣溫、一天只選定一套、存在平板的資料。衣服名稱、度數、座標都是假的
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { D0, D1, D2 } from './fixtures.mjs';
const W = await import('data:text/javascript;base64,' + fs.readFileSync(fileURLToPath(new URL('../../star/wear.js', import.meta.url))).toString('base64'));
const META = { wear_lat: '1.5', wear_lon: '-2.5', wear_from: '7:00', wear_to: '9:00' }, C = W.cfg(META), H = 3600000, T0 = Date.parse(D1 + 'T06:00:00+08:00');
const row = (low, high, n, o) => ({ low_from: low, high_from: high, top: '上' + n, top_zhuyin: '', bottom: '下' + n, bottom_zhuyin: '', say: '說' + n, icon: '', ...o });
const ROWS = [row('20', '26', '甲'), row('15', '', '乙'), row('', '12', '丙'), row('', '', '丁')], L = W.parseTable(ROWS).list, top = (lo, hi, l = L) => W.pickSet(l, lo, hi)?.top ?? null;
/** 預報：{日期: [7 點, 8 點, 9 點]}，其他整點給很離譜的數字，確認沒有被算進去 */
const data = (days, at = T0) => { const time = [], temp = []; Object.entries(days).forEach(([d, v]) => { for (let h = 0; h < 24; h++) { if (h >= 7 && h <= 9 && v[h - 7] === undefined) continue; time.push(`${d}T${String(h).padStart(2, '0')}:00`); temp.push(h >= 7 && h <= 9 ? v[h - 7] : h < 7 ? -50 : 50); } }); return { place: '1.5,-2.5', at, time, temp }; };
const day = (v, o = {}) => W.dayTemps(data({ [D2]: v }), D2, o.conf || C, o.now ?? T0), t = (lo, hi) => ({ lo, hi });
const go = (temps, saved = null, o = {}) => W.decide({ date: D2, temps, saved, list: L, keep: 3, today: true, ...o });

test('meta：四個都沒填不算錯；缺一個、寫錯、頭尾顛倒＝不啟用；留幾度沒填或寫錯用 3', () => {
  assert.deepEqual(C, { lat: 1.5, lon: -2.5, from: 7, to: 9, keep: 3 }); const bad = o => { const P = []; const c = W.cfg({ ...META, ...o }, P); return [c, P.length]; };
  { const P = []; assert.equal(W.cfg({}, P), null); assert.equal(W.cfg(null, P), null); assert.equal(P.length, 0); }
  for (const o of [{ wear_lat: '' }, { wear_lat: '91' }, { wear_lon: '東' }, { wear_from: '7:01' }, { wear_to: '24:00' }, { wear_to: '' }, { wear_from: '10:00' }]) assert.deepEqual(bad(o), [null, 1], JSON.stringify(o));
  assert.equal(W.cfg({ ...META, wear_keep_diff: '2.5' }).keep, 2.5); for (const v of ['0', '-1', 'x']) { const [c, n] = bad({ wear_keep_diff: v }); assert.equal(c.keep, 3); assert.equal(n, 1); } });
test('對表：由上往下第一列符合；門檻那一度算在內；留白不限；負的門檻', () => { assert.deepEqual([[20, 26], [20, 25], [19, 26], [15, 15], [14, 12], [14, 11], [-3, -1]].map(x => top(...x)), ['上甲', '上乙', '上乙', '上乙', '上丙', '上丁', '上丁']);
  const N = W.parseTable([row('-2', '', '冷'), row('', '', '更冷')]).list; assert.deepEqual([top(-2, 0, N), top(-3, 0, N)], ['上冷', '上更冷']); });
test('都不符合、空的分頁：不顯示', () => { const l = L.slice(0, 1); assert.equal(top(10, 30, l), null); assert.equal(go(t(10, 30), null, { list: l }), null); assert.deepEqual(W.parseTable([]), { list: [], problems: [] }); assert.equal(go(t(10, 30), null, { list: [] }), null); });
test('分頁有一列寫錯：整張不用；注音與圖示可以留白', () => { for (const o of [{ low_from: '二十' }, { high_from: '20度' }, { top: '' }, { bottom: ' ' }, { say: '' }]) { const x = W.parseTable([ROWS[0], { ...ROWS[1], ...o }]); assert.equal(x.list.length, 0, JSON.stringify(o)); assert.equal(x.problems.length, 1); assert.match(x.problems[0], /第 2 筆/); }
  const { high_from, ...no } = ROWS[0]; assert.match(W.parseTable([no]).problems.join(), /high_from/); assert.equal(W.parseTable([no]).list.length, 0); assert.equal(W.parseTable([row('', '', '甲', { top_zhuyin: ' ㄕ  ㄐ ' })]).list[0].set.topZy, 'ㄕ ㄐ'); });

test('四捨五入：.5 進位，負數照絕對值，不會有 -0', () => { assert.deepEqual([14.4, 14.5, 0.4, -0.4, -0.5, -2.4, -2.5].map(W.round), [14, 15, 0, 0, -1, -2, -3]); assert.deepEqual(day([14.5, 19.4, 16]), t(15, 19)); assert.deepEqual(day([-2.5, -0.4, -1]), t(-3, 0)); assert.equal(top(day([14.5, 15, 15]).lo, 15), '上乙'); assert.equal(top(day([14.4, 15, 15]).lo, 15), '上丙'); });
test('只看 from 到 to 的整點（含頭尾）；少一個整點、是 null、不是數字、沒有那一天：沒有資料', () => { assert.deepEqual(day([10, 12, 18]), t(10, 18)); assert.deepEqual(day([10, 12, 18], { conf: { ...C, from: 8, to: 8 } }), t(12, 12)); for (const v of [[10, 12], [10, null, 18], [null, 12, 18], [10, '12', 18], [10, NaN, 18]]) assert.equal(day(v), null); assert.equal(W.dayTemps(data({ [D1]: [1, 2, 3] }), D2, C, T0), null); assert.equal(W.dayTemps(null, D2, C, T0), null); });
test('預報抓到超過 12 小時不用', () => { assert.ok(day([1, 2, 3], { now: T0 + 12 * H })); assert.equal(day([1, 2, 3], { now: T0 + 12 * H + 1 }), null); });
test('看哪一天：today 當天、tomorrow 隔天，跨月、跨年、閏日', () => { assert.equal(W.dateOf('today', D1), D1); assert.equal(W.dateOf('tomorrow', D1), D2); assert.deepEqual(['2030-01-31', '2030-12-31', '2028-02-28', '2030-02-28'].map(d => W.dateOf('tomorrow', d)), ['2030-02-01', '2031-01-01', '2028-02-29', '2030-03-01']);
  const d = data({ '2030-01-31': [1, 1, 1], '2030-02-01': [7, 8, 9] }); assert.deepEqual(W.dayTemps(d, W.dateOf('tomorrow', '2030-01-31'), C, T0), t(7, 9)); });

test('第一次：記成選定', () => { const o = go(t(15, 18)); assert.equal(o.set.top, '上乙'); assert.equal(o.changed, false); assert.deepEqual(o.save, { date: D2, lo: 15, hi: 18, set: o.set }); });
const A = go(t(15, 18)).save;
test('差 2 度：衣服照選定的、溫度顯示新的、選定不動', () => { for (const x of [t(13, 18), t(17, 20), t(13, 16)]) { const o = go(x, A); assert.deepEqual([o.lo, o.hi, o.set.top, o.changed, o.save], [x.lo, x.hi, '上乙', false, null]); } });
test('任一個差 3 度：重新對表、更新選定、說換了', () => { const o = go(t(12, 18), A); assert.deepEqual([o.set.top, o.changed, o.save.lo], ['上丙', true, 12]); assert.equal(o.save.first.top, '上乙'); const h = go(t(20, 26), go(t(20, 23)).save); assert.deepEqual([h.set.top, h.changed], ['上甲', true]); });
test('差 3 度但衣服一樣：更新選定，不算換', () => { const o = go(t(15, 21), A); assert.deepEqual([o.set.top, o.changed, o.save.hi], ['上乙', false, 21]); });
test('換過以後：新預報沒再變，還是算換過；換回原本那套就不算', () => { const B = go(t(12, 18), A).save, o = go(t(13, 18), B); assert.deepEqual([o.set.top, o.changed, o.save], ['上丙', true, null]); assert.equal(go(t(12, 21), B).changed, true); const b = go(t(15, 18), B); assert.deepEqual([b.set.top, b.changed, 'first' in b.save], ['上乙', false, false]); });
test('留幾度可以改', () => { assert.equal(go(t(12, 18), A, { keep: 4 }).set.top, '上乙'); assert.equal(go(t(14, 18), A, { keep: 1 }).set.top, '上丙'); });
test('設定表後來改了：已經選定的不受影響', () => { const list = W.parseTable([row('', '', '新')]).list; assert.equal(go(t(15, 18), A, { list }).set.top, '上乙'); assert.equal(go(t(15, 18), A, { list: null }).set.top, '上乙'); assert.equal(go(t(10, 18), A, { list: null }), null); });
test('沒有預報：today 用同一天的選定（換過的照樣算換過），tomorrow 與沒選定的不顯示', () => { const o = go(null, A); assert.deepEqual([o.lo, o.hi, o.set.top, o.changed, o.save], [15, 18, '上乙', false, null]); assert.equal(go(null, go(t(12, 18), A).save).changed, true); assert.equal(go(null, A, { today: false }), null); assert.equal(go(null), null); });

test('選定存回來一樣；只留近幾天；壞掉的略過', () => { const B = go(t(12, 18), A).save, P = W.putPick({}, B, D1), back = s => W.parsePicks(s, D1); assert.deepEqual(back(JSON.stringify(P)), P); assert.equal(go(t(12, 18), back(JSON.stringify(P))[D2]).changed, true);
  const old = { ...A, date: '2030-01-04' }, y = { ...A, date: '2030-01-05' }; assert.deepEqual(Object.keys(W.putPick({ '2030-01-04': old, '2030-01-05': y, [D0]: { ...A, date: D0 } }, B, D1)), ['2030-01-05', D0, D2]);
  for (const s of [null, '', '{', '[]', '3', JSON.stringify({ [D2]: { ...A, set: {} } }), JSON.stringify({ [D2]: { ...A, date: D1 } }), JSON.stringify({ [D2]: { ...A, lo: '15' } })]) assert.deepEqual(back(s), {}, String(s)); });
test('存著的預報：壞掉、換了地點就不用', () => { const d = data({ [D2]: [1, 2, 3] }); assert.deepEqual(W.parseData(JSON.stringify(d), C), d); assert.equal(W.parseData(JSON.stringify(d), { ...C, lat: 9 }), null); for (const s of [null, '{', '{}', JSON.stringify({ ...d, temp: [] })]) assert.equal(W.parseData(s, C), null); });
test('抓預報：網址參數、不帶憑證與來源；失敗、內容不對、逾時都丟出', async () => { let u, i; const res = (b, ok = true) => async (x, y) => { u = new URL(x); i = y; return { ok, status: ok ? 200 : 500, json: async () => b }; }, d = data({ [D2]: [1, 2, 3] }), good = { hourly: { time: d.time, temperature_2m: d.temp } };
  assert.deepEqual(await W.fetchTemps(C, { fetch: res(good), now: T0 }), d); assert.equal(u.origin + u.pathname, W.API); assert.deepEqual(Object.fromEntries(u.searchParams), { latitude: '1.5', longitude: '-2.5', hourly: 'temperature_2m', timezone: 'Asia/Taipei', forecast_days: '3' }); assert.deepEqual([i.credentials, i.referrerPolicy, i.headers], ['omit', 'no-referrer', undefined]);
  await assert.rejects(W.fetchTemps(C, { fetch: res(good, false) }), /500/); for (const b of [null, {}, { hourly: { time: ['x'], temperature_2m: [] } }]) await assert.rejects(W.fetchTemps(C, { fetch: res(b) }), /內容不對/);
  await assert.rejects(W.fetchTemps(C, { timeoutMs: 10, fetch: (x, y) => new Promise((_, no) => y.signal.addEventListener('abort', () => no(new Error('abort')))) }), /逾時/); });
