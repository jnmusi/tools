// 平日與放假日、平板要不要顯示一格、步驟的歌單（star/engine.js、settings-map.js v12.28.0）
import test from 'node:test'; import assert from 'node:assert/strict';
import { E, SM, build, problems, step, did, mark } from './fixtures.mjs';
const SAT = '2030-01-05', SUN = '2030-01-06', MON = '2030-01-07', WED = '2030-01-09', THU = '2030-01-10', FRI = '2030-01-11', OFF = WED; // 週三那天當國定假日
const m = [step('M', '甲', 'timed')], S = build([step('M', '假早', 'timed', { days: 'holiday' }), step('M', '平早', 'timed', { days: 'school' }), step('M', '週三的', 'untimed', { days: 'wed' })],
  [step('N', '甲', 'timed'), step('N', '假晚', 'timed', { days: 'holiday' }), step('N', '平晚', 'timed', { days: 'school' }), step('N', '兩件', 'untimed', { days: '1,2,3,4,school' }), step('N', '假一二', 'untimed', { days: 'holiday、1、2' }), step('N', '家', 'timed', { days: 'home' })]);
const on = (slot, d, dr, wed) => E.daySteps(S, slot, d, dr ? dr.mode : '在家', wed, dr).map(x => x.k).filter(k => !['醒', '走', '到', '睡'].includes(k)).join('、');
const hol = f => { E.setOffDays(d => d === OFF); try { f(); } finally { E.setOffDays(null); } };

test('holiday：週六日與國定假日；school：其他日子；跟星期清單併用兩個都要成立', () => hol(() => {
  assert.deepEqual([SAT, SUN, MON, OFF, THU, FRI].map(d => on('N', d)), ['甲、假晚、家', '甲、假晚、家', '甲、平晚、兩件、家', '甲、假晚、家', '甲、平晚、兩件、家', '甲、平晚、家']);
  assert.equal(on('M', MON), '平早'); assert.equal(on('M', OFF), '假早、週三的'); }));
test('假日加星期清單：只有清單裡那幾天放假才有', () => { const has = d => on('N', d).includes('假一二'); E.setOffDays(d => d === MON); assert.deepEqual([MON, SAT, SUN, '2030-01-08'].map(has), [true, false, false, false]); E.setOffDays(null); });
test('當作週三只加週三那一步，平日假日的判斷不變', () => hol(() => { assert.equal(on('M', MON, null, true), '平早、週三的'); assert.equal(on('M', SUN, null, true), '假早、週三的'); }));
test('兩版名稱都認得；記過的不會因為後來查不到放假就不見', () => { const L = ['制度：v12', '假晚 18:00–18:05（5分）3顆 來叫', '平晚 18:10–18:15（5分）3顆 來叫']; for (const d of [MON, SAT, OFF]) { const c = E.parseCell(S, 'N', L, d); assert.deepEqual(c.steps.map(s => s.k), ['假晚', '平晚']); assert.deepEqual(c.legacy, []); }
  const d = { mode: '在家', steps: [did('假晚', 5)] }; E.setOffDays(null); assert.ok(on('N', OFF, d).includes('假晚')); });
test('假日那格的日曆行來回一樣、滿分照假日', () => hol(() => { const d = { mode: '在家', steps: [mark('到', '18:00'), did('甲', 5), did('假晚', 5), did('家', 5)] }, L = E.cellLines(S, 'N', OFF, d), b = E.parseCell(S, 'N', L, OFF); assert.deepEqual(E.cellLines(S, 'N', OFF, b), L); assert.equal(L.some(l => l.startsWith('平晚')), false); const c = E.cellScore(S, 'N', OFF, b, true); assert.deepEqual([c.total, c.full], [9, 9]); }));
test('今天加：平日也加得進假日的步驟', () => hol(() => { assert.ok(E.addable(S, 'N', MON, { mode: '在家', steps: [] }).some(o => o.k === '假晚')); assert.ok(on('N', MON, { mode: '在家', steps: [], adj: { add: ['假晚'] } }).includes('假晚')); }));
test('days 寫錯會擋下；起點、舊制不能填', () => { const bad = days => problems(m, [step('N', '甲', 'timed', { days })]); for (const d of ['holiday', 'school', '1,2,3,4,school', 'holiday 0', 'school，5']) assert.deepEqual(bad(d), [], d);
  for (const d of ['holidays', 'holiday,school', 'school,school', 'holiday,wed', 'school,7', '假日']) { const L = bad(d); assert.equal(L.length, 1, d); assert.match(L[0], /days「/); }
  assert.match(problems([step('M', '甲', 'timed')], [step('N', '起二', 'anchor', { days: 'school' })]).join('\n'), /只能用在新制、起點以外/); });

const T = Date.parse(MON + 'T08:12:00+08:00'), MIN = 60000, show = (d, o = {}) => E.kidShows(S, o.slot || 'M', MON, d, o.now || T, '08:12', o.sent || 0, !!o.night, !!o.run), all = { mode: '在家', at: T, steps: [did('平早', 5, { from: 460 })] }, some = { mode: '在家', at: T, steps: [] };
test('平板：送出後大人又打開、沒有可做的，不顯示；重來一步或正在計時就顯示', () => { assert.equal(show(all, { sent: T - 58000 }), false); assert.equal(show(some, { sent: T - 58000 }), true); assert.equal(show(all, { sent: T - 58000, run: true }), true); assert.equal(show(some, { sent: T }), false); });
test('平板：送出後又打開、還有沒做的：大人 10 分鐘沒動作就收起來，正在計時照樣顯示', () => { const o = { sent: T - 58000 }; assert.equal(show(some, { ...o, now: T + 10 * MIN - 1 }), true); assert.equal(show(some, { ...o, now: T + 10 * MIN }), false); assert.equal(show(some, { ...o, now: T + 60 * MIN, run: true }), true); assert.equal(show({ ...some, at: T + 60 * MIN }, { ...o, now: T + 61 * MIN }), true); });
test('平板：還沒送出、都做完，10 分鐘沒動作才收起來；還有沒做的一直在', () => { assert.equal(show(all, { now: T + 10 * MIN - 1 }), true); assert.equal(show(all, { now: T + 10 * MIN }), false); assert.equal(show(some, { now: T + 300 * MIN }), true); assert.equal(show({ ...all, at: 0, seedAt: T }, { now: T + 5 * MIN }), true); });
test('平板：晚上送出後不回早上那格', () => { assert.equal(show(some, { night: true }), false); assert.equal(show(some, { night: true, run: true }), false); assert.equal(show(some, { slot: 'N', night: true }), true); });

test('music：1、2 照舊；內建歌的代碼可以再加一個退路；其他擋下', () => { const g = music => { const d = build(m, [step('N', '甲', 'timed', { music })]).steps.new.N[1]; return [d.music, d.songs]; }; assert.deepEqual(g(''), [null, []]); assert.deepEqual(g('2'), [2, []]); assert.deepEqual(g('2,w1,w2,w3'), [2, ['w1', 'w2', 'w3']]); assert.deepEqual(g('w3、w1'), [null, ['w3', 'w1']]);
  for (const x of ['3', '1,2', 'w9', 'w1,w1', 'toString']) { const L = problems(m, [step('N', '甲', 'timed', { music: x })]); assert.equal(L.length, 1, x); assert.match(L[0], /music「/); } assert.ok(Object.keys(SM.STEP_SONGS).length >= 3); });
test('歌單：內建在前、上傳在後；排過的照排的，新的接在後面；關掉的標出來', () => { const df = { songs: ['a', 'b'] }, up = [{ id: 'x', createdTime: '1' }, { id: 'y', createdTime: '2' }], ids = c => E.songList(df, up, c).map(x => x.id + (x.off ? '-' : '')).join('');
  assert.equal(ids(), 'abxy'); assert.equal(ids({ order: ['y', 'b', '不見了'], off: ['a', 'x'] }), 'yba-x'); assert.deepEqual(E.songList(df, up)[2].key, 'x@1'); assert.deepEqual(E.songList({ songs: [] }, null, 'list'), []); });
test('下一首：接著上次、最後再從頭、跳過不行的；上次那首不見了從頭', () => { const n = (last, no = []) => E.nextSong(['a', 'b', 'c'], last, k => !no.includes(k)); assert.deepEqual([n(''), n('a'), n('c'), n('z')], ['a', 'b', 'a', 'a']); assert.equal(n('a', ['b']), 'c'); assert.equal(n('a', ['b', 'c']), 'a'); assert.equal(n('a', ['a', 'b', 'c']), ''); assert.equal(E.nextSong([], 'a'), ''); });
