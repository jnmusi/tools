// 給星與步驟換版的規則（star/engine.js v12.26.0）
import test from 'node:test'; import assert from 'node:assert/strict';
import { E, D0, D1, D2, BAND, build, step, did, mark } from './fixtures.mjs';
const S = build([step('M', '甲', 'timed')], [step('N', '甲', 'timed'), step('N', '乙', 'timed', { star_max: '1' }), step('N', '丙', 'timed', { star_max: '0' }), step('N', '丁', 'timed', { star_max: '2' }), step('N', '戊', 'untimed', { star_max: '0' }), step('N', '短', 'timed', { ref_min: '1' }), step('N', '長', 'timed', { ref_min: '40' })], BAND);
const stars = (k, st, date = D1, slot = 'N') => E.stepStars(S, E.defOf(S, slot, k, date), st, true, { slot, date });
const M = 60000;

test('分級給星：整分鐘的界線（參考 10、寬限 3）', () => { for (const [min, n] of [[0, 3], [10, 3], [11, 2], [13, 2], [14, 1], [16, 1], [17, 0], [90, 0]]) assert.equal(stars('甲', did('甲', min)).stars, n, min + ' 分'); });
test('分級給星：有精確時間算到毫秒', () => { for (const [ms, n] of [[10 * M, 3], [10 * M + 1, 2], [13 * M, 2], [13 * M + 1, 1], [16 * M, 1], [16 * M + 1, 0]]) assert.equal(stars('甲', did('甲', 0, { ms })).stars, n, ms + ' 毫秒'); });
test('寬限最少 2 分、最多 6 分', () => { for (const [k, min, n] of [['短', 1, 3], ['短', 3, 2], ['短', 5, 1], ['短', 6, 0], ['長', 46, 2], ['長', 47, 1], ['長', 52, 1], ['長', 53, 0]]) assert.equal(stars(k, did(k, min)).stars, n, k + min); });
test('暫停不算時間', () => { assert.equal(stars('甲', did('甲', 12, { pausedMs: 2 * M })).stars, 3); assert.equal(stars('甲', did('甲', 0, { ms: 15 * M, pausedMs: 2 * M })).stars, 2); });
test('前一天照舊：超過 2 顆、沒來叫 1 顆', () => { assert.equal(stars('甲', did('甲', 10), D0).stars, 3); assert.equal(stars('甲', did('甲', 90), D0).stars, 2); assert.equal(stars('甲', did('甲', 5, { came: 'no' }), D0).stars, 1); });
test('分級的日期不看有沒有來叫', () => { assert.equal(stars('甲', did('甲', 5, { came: 'no' })).stars, 3); assert.equal(stars('甲', did('甲', 11, { came: 'no' })).stars, 2); assert.equal(stars('甲', did('甲', 60, { came: 'no' })).stars, 0); });
test('星數上限：0、1 不因時間扣，2 取小的', () => { for (const d of [D0, D1]) { assert.equal(stars('乙', did('乙', 90), d).stars, 1); assert.equal(stars('丙', did('丙', 90), d).stars, 0); }
  assert.deepEqual([5, 12, 15, 30].map(m => stars('丁', did('丁', m)).stars), [2, 2, 1, 0]); });
test('不給星的步驟：不算超時、不算進給星幾步；大人改過星數就照改的', () => { const r = stars('丙', did('丙', 90)); assert.equal(r.noStar, true); assert.equal(r.over, false); assert.equal(stars('甲', did('甲', 90)).noStar, false);
  const o = stars('丙', did('丙', 5, { starsOverride: 2 })); assert.equal(o.stars, 2); assert.equal(o.noStar, false);
  const c = E.cellScore(S, 'N', D1, { steps: [did('甲', 5), did('丙', 5), did('戊', 5)] }, true); assert.equal(c.cnt.star, 1); assert.equal(c.total, 3); assert.equal(c.full, 3 + 1 + 0 + 2 + 0 + 3 + 3); });
test('過了離家時刻再扣一顆：3→2、2→1、1→1、0→0', () => { const at = (min, end) => stars('甲', did('甲', min, { from: end - min }), D1, 'M').stars; const on = 8 * 60, late = 8 * 60 + 1;
  assert.deepEqual([5, 12, 15, 30].map(m => at(m, on)), [3, 2, 1, 0]); assert.deepEqual([5, 12, 15, 30].map(m => at(m, late)), [2, 1, 1, 0]); });
test('只給日期、不給時段：照時間算、還沒算離家扣星', () => assert.equal(E.stepStars(S, E.defOf(S, 'M', '甲', D1), did('甲', 5, { from: 600 }), true, { date: D1 }).stars, 3));
test('重開已送出的格：星數照說明寫的，超時照星數推', () => { const cut = 8 * 60 + 1;
  for (const [ms, n, over, end] of [[10 * M, 3, false], [10 * M + 1, 2, true], [13 * M + 1, 1, true], [16 * M + 1, 0, true], [10 * M, 2, false, cut], [10 * M + 1, 1, true, cut], [16 * M + 1, 0, true, cut]]) {
    const slot = end ? 'M' : 'N', st = did('甲', 0, { ms, from: end ? end - Math.floor(ms / M) : 1080, came: 'no' }), d = { steps: [st] }, L = E.cellLines(S, slot, D1, d), back = E.parseCell(S, slot, L, D1), r = E.cellScore(S, slot, D1, back, true).per.find(x => x.def.k === '甲').r;
    assert.equal(r.stars, n, ms + '/' + end); assert.equal(r.over, over, ms + '/' + end); assert.deepEqual(E.cellLines(S, slot, D1, back), L); } });
test('不給星的步驟的日曆行讀得回來', () => { const L = E.cellLines(S, 'N', D1, { steps: [did('丙', 5), did('戊', 5)] }); assert.ok(L.includes('丙 18:00–18:05（5分）0顆 來叫')); assert.ok(L.includes('戊 0顆'));
  const b = E.parseCell(S, 'N', L, D1); assert.deepEqual(b.legacy, []); assert.deepEqual(b.steps.map(s => s.k), ['丙', '戊']); assert.deepEqual(E.cellLines(S, 'N', D1, b), L); });

const V = build([step('M', '甲', 'timed')], [step('N', '甲', 'timed', { ref_min: '5', until: D0, aliases: '舊甲' }), step('N', '甲', 'timed', { ref_min: '2', star_max: '1', from: D1, order: '850' }), step('N', '乙', 'timed', { until: D0 }), step('N', '新乙', 'timed', { from: D1 }), step('N', '丙', 'timed', { after: '甲、乙' }), step('N', '丁', 'untimed', { after: '丙', arrive_by: '19:20' }), step('N', '戊', 'timed', { after: '丁' })]);
const ks = (date, d) => E.daySteps(V, 'N', date, '在家', false, d).map(x => x.k).join('');
test('同一步換版：照那一格的日期，兩頭都算在內', () => { assert.equal(ks(D0), '到甲乙丙丁戊睡'); assert.equal(ks(D1), '到新乙丙丁戊甲睡'); assert.equal(E.defOf(V, 'N', '甲', D0).ref, 5); assert.equal(E.defOf(V, 'N', '甲', D1).ref, 2); assert.equal(E.defOf(V, 'N', '乙', D1), null);
  assert.equal(E.cellScore(V, 'N', D0, { steps: [] }, true).full, 15); assert.equal(E.cellScore(V, 'N', D1, { steps: [] }, true).full, 13); });
test('過期的列不會因為記過又冒出來，也不會出錯', () => { const d = { mode: '在家', steps: [did('甲', 1), did('乙', 3)] }; assert.equal(ks(D1, d), '到新乙丙丁戊甲睡'); const c = E.cellScore(V, 'N', D1, d, true); assert.equal(c.total, 1); assert.equal(c.per.filter(x => x.def.k === '甲').length, 1);
  assert.equal(E.cellLines(V, 'N', D1, d).some(l => l.startsWith('乙')), false); assert.doesNotThrow(() => E.kidTiles(V, 'N', D1, d, '18:00')); });
test('舊日曆行照舊的那一版讀；新日期不認舊名稱，留成原文', () => { const L = ['制度：v12', '到 19:05', '舊甲 18:00–18:06（6分）2顆 來叫', '乙 18:10–18:12（2分）3顆 來叫'], a = E.parseCell(V, 'N', L, D0); assert.deepEqual(a.steps.map(s => s.k), ['到', '甲', '乙']); assert.deepEqual(a.legacy, []);
  assert.deepEqual(E.parseCell(V, 'N', L, D1).legacy, L.slice(2)); assert.equal(E.cellScore(V, 'N', D0, a, true).total, 5);
  for (const d of [D0, D1]) { const x = { mode: '', steps: [mark('到', '19:05'), did('甲', 1), did('丙', 3)] }, l = E.cellLines(V, 'N', d, x); assert.deepEqual(E.cellLines(V, 'N', d, E.parseCell(V, 'N', l, d)), l); } });
test('起點時刻：剛好那一分鐘有、晚一分鐘沒有；沒記起點照常有；過了午夜算晚', () => { const w = t => ({ mode: '在家', steps: t ? [mark('到', t)] : [] }), has = t => ks(D1, w(t)).includes('丁'), full = t => E.cellScore(V, 'N', D1, w(t), true).full;
  assert.deepEqual(['19:05', '19:20', '19:21', '23:59', '00:10', '04:59', null].map(has), [true, true, false, false, false, false, true]); assert.equal(full('19:20') - full('19:21'), 3);
  assert.equal(E.cellLines(V, 'N', D1, w('19:21')).some(l => l.startsWith('丁')), false); assert.ok(E.cellLines(V, 'N', D1, w('19:20')).includes('丁 忘了記')); });
test('起點改晚了：已經記過的留著', () => { const d = { mode: '在家', steps: [mark('到', '19:50'), { k: '丁', rep: 1, e: '19:30' }] }; assert.ok(ks(D1, d).includes('丁')); assert.ok(E.cellLines(V, 'N', D1, d).includes('丁 3顆')); });
test('先後順序：那一天沒有的步驟不擋', () => { const b = (k, steps, d = D1) => E.blockedAll(V, 'N', d, { mode: '在家', steps }, E.defOf(V, 'N', k, d)); assert.deepEqual(b('丙', [], D0), ['甲', '乙']); assert.deepEqual(b('丙', []), ['甲']); assert.deepEqual(b('丙', [did('甲', 1)]), []);
  assert.deepEqual(b('戊', [mark('到', '19:20')]), ['丁']); assert.deepEqual(b('戊', [mark('到', '19:21')]), []);
  const t = E.kidTiles(V, 'N', D1, { mode: '在家', steps: [mark('到', '19:21'), did('甲', 1), did('丙', 1)] }, '19:00'); assert.deepEqual(t.pick.map(d => d.k), ['新乙', '戊']); assert.deepEqual(t.locked, []); });
test('只有在家才有的步驟因為起點太晚不出現時，不會被當成外食', () => { const H = build([step('M', '甲', 'timed')], [step('N', '甲', 'timed'), step('N', '乙', 'untimed', { days: 'home', arrive_by: '19:20' })]), mode = t => E.parseCell(H, 'N', E.cellLines(H, 'N', D1, { mode: '在家', steps: [mark('到', t), did('甲', 3)] }), D1).mode; assert.equal(mode('19:20'), '在家'); assert.equal(mode('19:21'), '在家'); });
test('平板的暫停：列出的原因從那天起不限時', () => { const P = build([step('M', '甲', 'timed')], [step('N', '甲', 'timed')], { kid_pause_nocap: '🚽乙', kid_pause_nocap_from: D1 }), c = (d, r) => E.kidCapMs(P, d, r); assert.equal(c(D0, '乙'), 4 * M); assert.equal(c(D1, '乙'), Infinity); assert.equal(c(D2, '🚽乙'), Infinity); assert.equal(c(D1, '甲'), 4 * M); assert.equal(E.kidCapMs(S, D1, '乙'), 4 * M); });
