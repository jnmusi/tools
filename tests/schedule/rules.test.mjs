// 規則排程：給同一份待排清單，排出來的時段、順序、改期理由要照規則
import test from 'node:test';
import assert from 'node:assert/strict';
import { TODAY } from './fixtures.mjs';
import { loadRules, plain } from './load.mjs';

const { SM, RS } = loadRules();
const it = (id, x = {}) => ({ id, title: id, cal: 'ctx', min: 60, date: TODAY, ...x });
const plan = (items, x = {}, opt = {}) => plain(RS.plan({ date: TODAY, work: true, lo: 540, slots: SM.slots(true), busy: [], items, ...x, opt }));
const at = (r, id) => r.today.find(t => t.id === id), out = (r, id) => r.rest.find(t => t.id === id);

test('重要度高的先排', () => { const r = plan([it('低', { imp: '低' }), it('高', { imp: '高' })]); assert.equal(at(r, '高').s, 540); assert.equal(at(r, '低').s, 600); });
test('工作日：公司的事排白天、個人的事排晚上', () => { const r = plan([it('公'), it('私', { cal: 'personal' })]); assert.equal(at(r, '公').slot, 'am'); assert.equal(at(r, '私').slot, 'eve'); });
test('非工作日：公司的事不排', () => { const r = plan([it('公')], { work: false, slots: SM.slots(false) }); assert.equal(out(r, '公').code, 'ctx'); });
test('避開已有的事，起點對齊 5 分', () => { const r = plan([it('a')], { busy: [{ s: 540, e: 603 }] }); assert.equal(at(r, 'a').s, 605); });
test('不允許並行時不重疊；允許時可疊但有上限', () => {
  const L = ['a', 'b', 'c', 'd'].map(x => it(x, { ovl: true, min: 180 })), slots = SM.slots(true).filter(s => s.k === 'am');
  assert.equal(plan(L, { slots }).today.length, 1); assert.equal(plan(L, { slots }, { par: true }).today.length, SM.PAR_MAX);
});
test('排不下：改期並寫明原因', () => { const r = plan([it('a', { min: 180 }), it('b', { min: 300 })]); assert.equal(out(r, 'b').code, 'nofit'); assert.match(out(r, 'b').why, /排不下/); assert.equal(r.nofit, 1); });
test('備註「今天不排」「排下午」「不早於」', () => {
  const r = plan([it('a', { note: RS.noteKind('今天不排', TODAY, TODAY) }), it('b', { note: RS.noteKind('排下午', TODAY, TODAY) }), it('c', { note: RS.noteKind('不早於 03/13', TODAY, TODAY) })]);
  assert.equal(out(r, 'a').code, 'note'); assert.equal(at(r, 'b').slot, 'pm'); assert.equal(out(r, 'c').minD, '2026-03-13');
});
test('「今天不排」隔天就失效；跨年的「不早於」算到明年', () => { assert.equal(RS.noteKind('今天不排', '2026-03-10', TODAY).k, 'old'); assert.equal(RS.noteKind('不早於 01/05', '2026-12-30', '2026-12-30').d, '2027-01-05'); });
test('同任務的棒：前一棒在前，前一棒沒排進來就跟著改期', () => {
  const a = it('審', { stepK: '甲', stepN: '1', stepW: '審查', imp: '高' }), b = it('執', { stepK: '甲', stepN: '1', stepW: '執行', imp: '低' });
  const r = plan([a, b]); assert.ok(at(r, '執').e <= at(r, '審').s);
  const r2 = plan([a, { ...b, min: 600 }]); assert.equal(out(r2, '審').code, 'step');
});
test('方案 Max：Claude 對話超過每日配額就改期，指定的不受限', () => {
  const r = plan([it('a', { claude: true }), it('b', { claude: true }), it('c', { claude: true, must: true })], {}, { plan: 'Max', usedBars: RS.MAX.barW - 1 });
  assert.ok(at(r, 'c')); assert.equal(out(r, 'a').code, 'quota'); assert.equal(plan([it('a', { claude: true })], {}, { plan: 'Ultra', usedBars: 99 }).today.length, 1);
});
test('用量超出：從最後面的 Claude 對話往後移', () => { const r = plan(['a', 'b', 'c'].map(x => it(x, { claude: true, min: 30 })), {}, { plan: 'Max', bar: 1, avail: 0.5 }); assert.equal(r.overN, 1); assert.equal(out(r, 'c').code, 'over'); });
test('還有空檔才建議提前；從容進行不提前', () => {
  const early = [it('後天', { date: '2026-03-13' })];
  assert.deepEqual(plan([it('a')], { early }).early, ['後天']); assert.deepEqual(plan([it('a')], { early }, { dir: '從容進行' }).early, []);
});
test('方向題會改變先後', () => {
  const L = [it('a'), it('b', { overdue: true }), it('c', { block: true })];
  assert.equal(RS.order(L, { dir: '清理積壓' })[0].id, 'b'); assert.equal(RS.order(L, { dir: '先做別人在等的' })[0].id, 'c');
  assert.equal(RS.order([it('a'), it('f', { cal: 'family' })], { dir: '陪伴家人' })[0].id, 'f');
});
test('A 要排在 B 之後', () => { const r = plan([it('A', { imp: '高' }), it('B')], {}, { req: { a: 'A', b: 'B', rel: 'after' } }); assert.ok(at(r, 'A').s >= at(r, 'B').e); });
test('日期固定的事先預留時間', () => { const r = plan([it('a', { imp: '高' })], { resv: [{ id: 'fix', cal: 'ctx', min: 60 }] }); assert.equal(r.resv[0].s, 540); assert.equal(at(r, 'a').s, 600); });
test('同一份資料每次排出一樣', () => { const L = ['丙', '甲', '乙'].map(x => it(x)); assert.deepEqual(plan(L), plan(L.slice().reverse())); });
test('改期選日：挑最空的工作日，同事請假那天跳過', () => {
  const cols = [{ date: '2026-03-12', work: true }, { date: '2026-03-13', work: true }, { date: '2026-03-14', work: false }], slk = { '2026-03-12': 5, '2026-03-13': 3, '2026-03-14': 9 };
  const o = { fits: () => true, slk: d => slk[d], peer: () => false, ctx: true };
  assert.equal(plain(RS.pickDay(cols, o)).date ?? RS.pickDay(cols, o), '2026-03-12'); const p = RS.pickDay(cols, { ...o, peer: d => d === '2026-03-12' }); assert.equal(p.date ?? p, '2026-03-13');
});
