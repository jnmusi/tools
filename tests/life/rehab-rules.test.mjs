// 早晚復健的算法（life/rehab-rules.js）：不開瀏覽器。課表與動作代號全部是編的。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const LIFE = {}; vm.runInContext(fs.readFileSync(new URL('../../life/rehab-rules.js', import.meta.url), 'utf8'), vm.createContext({ LIFE, Date }));
const R = LIFE.rehab, D = '2026-03-11', now = Date.parse(D + 'T08:00:00+08:00'), row = (l, o) => ({ local_date: D, occurred_at: D + 'T07:00:00+08:00', readiness_level: l, ...o });
const lv = (l, s = {}) => R.level(R.fromWatch(row(l), D, now), { feeling: 'same', ...s }).level;

test('手錶的四種級別都對得到；昨天的、過時的、認不得的都只做恢復並寫原因', () => {
  assert.deepEqual(['休息', '只做恢復', '減量', '照常'].map(l => lv(l)), ['rest', 'recovery', 'lighter', 'normal']);
  const w = (r, t = now) => { const x = R.fromWatch(r, D, t); return [x.level, x.why]; };
  assert.deepEqual(w(null), ['recovery', 'none']); assert.deepEqual(w(row('照常', { local_date: '2026-03-10' })), ['recovery', 'none']); assert.deepEqual(w(row('今天沒有數據')), ['recovery', 'unknown']);
  assert.deepEqual(w(row('照常'), Date.parse(D + 'T15:01:00+08:00')), ['recovery', 'stale']); assert.deepEqual(w(row('照常'), Date.parse(D + 'T15:00:00+08:00')), ['normal', null]);
});
test('緊痛的分界：3 最高減量、4 最高恢復、7 休息；本來就更低的不會被拉高', () => {
  assert.deepEqual([0, 2, 3, 4, 6, 7, 10].map(tight => lv('照常', { tight })), ['normal', 'normal', 'lighter', 'recovery', 'recovery', 'rest', 'rest']); assert.equal(lv('休息', { tight: 3 }), 'rest');
});
test('症狀一定休息，治療日最高只做恢復，感覺比較好也蓋不過去', () => {
  assert.equal(lv('照常', { symptom: true, feeling: 'better' }), 'rest'); assert.equal(lv('照常', { treated: true }), 'recovery'); assert.equal(lv('只做恢復', { treated: true, feeling: 'better' }), 'recovery'); assert.equal(lv('只做恢復', { tight: 4, feeling: 'better' }), 'recovery');
});
test('感覺比較累降一級、比較好升一級；沒有今天的數據時不升', () => {
  assert.equal(lv('減量', { feeling: 'worse' }), 'recovery'); assert.equal(lv('休息', { feeling: 'worse' }), 'rest'); assert.equal(lv('減量', { feeling: 'better' }), 'normal'); assert.equal(lv('減量', { feeling: 'better', tight: 3 }), 'lighter');
  assert.equal(R.level(R.fromWatch(null, D, now), { feeling: 'better' }).level, 'recovery');
});
test('課表：治療沒去才改做別套，沒按就照課表；臨時改做另一套最優先', () => {
  const x = { segs: [{ move: 'z' }] }, week = [{ morning: 'm1', evening: 'e1' }, { morning: 'm1', evening: 'e1', neck: true, neckOff: x }, { morning: 'm2', evening: 'e2', manual: true, off: { morning: 'm3', evening: 'e3' } }];
  const go = (d, s, o) => R.base(d, s, { week, ...o }); assert.equal(go(2, 'morning').mode, 'm2'); assert.equal(go(2, 'evening', { went: { manual: true } }).mode, 'e2'); assert.equal(go(2, 'evening', { went: { manual: false } }).mode, 'e3'); assert.equal(go(2, 'morning', { done: { manual: true } }).mode, 'm3');
  assert.equal(go(1, 'evening').change, null); assert.equal(go(1, 'evening', { went: { neck: false } }).change, x); assert.equal(go(0, 'evening', { done: { neck: true, manual: true } }).mode, 'e1'); assert.equal(go(2, 'evening', { pick: 'p', went: { manual: false } }).mode, 'p');
});
test('換段與找流程：換掉、補在最後；找不到剛好的一套回 null', () => {
  const S = [{ move: 'a' }, { move: 'b' }], m = L => Array.from(L, s => s.move).join(''); assert.equal(m(R.change(S, { replace: 'b', segs: [{ move: 'c' }, { move: 'd' }] })), 'acd'); assert.equal(m(R.change(S, { append: true, segs: [{ move: 'c' }] })), 'abc'); assert.equal(m(R.change(S, null)), 'ab');
  assert.equal(R.flow([{ mode: 'x', level: 'rest' }], 'x', 'normal'), null); assert.equal(R.worst(['good', 'pain'], ['dizzy', 'pain', 'good']), 'pain');
});
