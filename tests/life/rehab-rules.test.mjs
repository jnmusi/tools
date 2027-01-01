// 早晚復健的算法（life/rehab-rules.js）：不開瀏覽器。課表與動作代號全部是編的。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const LIFE = {}; vm.runInContext(fs.readFileSync(new URL('../../life/rehab-rules.js', import.meta.url), 'utf8'), vm.createContext({ LIFE, Date }));
const R = LIFE.rehab, D = '2026-03-11', now = Date.parse(D + 'T08:00:00+08:00'), row = (l, o) => ({ local_date: D, occurred_at: D + 'T07:00:00+08:00', readiness_level: l, ...o });
const lv = (l, s = {}) => R.level(R.fromWatch(row(l), D, now), { feeling: 'same', ...s }).level;

test('手錶的四種級別都對得到；昨天的、認不得的都只做恢復並寫原因', () => {
  assert.deepEqual(['休息', '只做恢復', '減量', '照常'].map(l => lv(l)), ['rest', 'recovery', 'lighter', 'normal']);
  const w = (r, t = now) => { const x = R.fromWatch(r, D, t); return [x.level, x.why]; };
  assert.deepEqual(w(null), ['recovery', 'none']); assert.deepEqual(w(row('照常', { local_date: '2026-03-10' })), ['recovery', 'none']); assert.deepEqual(w(row('今天沒有數據')), ['recovery', 'unknown']);
  assert.deepEqual(w(row('照常'), Date.parse(D + 'T23:50:00+08:00')), ['normal', null]); /* 當天的用到當天結束 */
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

test('下一段秒數：和原本的 App 一樣，六種長度乘七種感受；多選取最需要保護的', () => {
  const K = ['easy', 'justRight', 'tight', 'stuck', 'pain', 'tooHard', 'dizzy'], T = { 30: [45, 30, 45, 45, 15, 15, 60], 60: [90, 60, 90, 90, 30, 45, 60], 90: [120, 90, 120, 120, 60, 75, 60], 120: [150, 120, 150, 150, 75, 105, 60], 150: [180, 150, 180, 180, 90, 135, 60], 180: [210, 180, 210, 210, 105, 165, 60] };
  for (const sec in T) assert.deepEqual(K.map(k => R.next(+sec, [k]).sec), T[sec], sec); assert.equal(R.next(30).sec, 30);
  assert.equal(R.next(90, ['easy', 'pain']).feel, 'pain'); assert.equal(R.next(90, ['tooHard']).alt, true); assert.equal(R.next(90, ['pain', 'dizzy']).stop, true);
});
test('計時中的口令：一輪一輪照秒數，姿勢提醒、換方向、剩三十秒、收尾不被擠掉；放慢時整輪拉長；低調版短的不念收尾', () => {
  const m = { move: 'x', cycle: 20, cues: R.pairs('0=u|5=f|10=d|15=b'), marks: R.pairs('0.5=turn'), swap: ['f', 'b'] }, P = Array.from(R.cues(m, 90)), at = k => P.filter(x => x.key === k).map(x => x.at).join();
  assert.deepEqual([at('turn'), at('remain30'), at('mid-x'), at('final10')], ['45', '60', '36', '82.5']); assert.deepEqual(P.filter(x => !x.must).map(x => x.at + x.key).join(' '), '0u 5f 10d 15b 20u 25f 30d 40u 50d 55f 65b 70d 75f'); /* 換方向以後 f、b 對調；跟一定要念的撞在一起就讓開 */
  assert.deepEqual(Array.from(R.cues({ move: 'x', cycle: 10, cues: [[0, 'a']] }, 30, { tempo: 1.35 }), x => x.at), [0, 13.5, 22.5]); assert.deepEqual(Array.from(R.cues({ move: 'x', cycle: 12, cues: [[0, 'a']] }, 30, { low: true }), x => x.key), ['a', 'a', 'a']);
});
test('友善版的收尾倒數比較長，要提早 9.3 秒開始', () => {
  const end = o => Array.from(R.cues({ move: 'x', cycle: 0, cues: [] }, 90, o)).find(x => x.key === 'final10').at; assert.equal(end({}), 82.5); assert.ok(Math.abs(end({ tail: 9.3 }) - 80.7) < 1e-9);
});
