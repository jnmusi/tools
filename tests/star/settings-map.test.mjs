// 設定試算表 → STAR（star/settings-map.js v12.26.0）：步驟換版、起點時刻、分級給星、暫停不限時的檢查
import test from 'node:test'; import assert from 'node:assert/strict';
import { SM, D0, D1, BAND, build, problems, step, raw, wrap } from './fixtures.mjs';
const m = [step('M', '甲', 'timed')], bad = (n, meta) => problems(m, n, meta), one = (L, re) => { assert.equal(L.length, 1, L.join('\n')); assert.match(L[0], re); };

test('新欄位都沒填：照舊', () => { const S = build(m, [step('N', '甲', 'timed')]), d = S.steps.new.N[1]; assert.deepEqual([d.from, d.until, d.arriveBy, d.pickText], [null, null, null, []]); assert.equal(S.overBand, null); assert.equal(S.kidPause.nocapFrom, null); });
test('讀得到新欄位', () => { const d = build(m, [step('N', '甲', 'timed', { from: D0, until: D1, arrive_by: '9:05', pick_text: '一句|{step}兩句', short: '甲甲' })]).steps.new.N[1]; assert.deepEqual([d.from, d.until, d.arriveBy, d.pickText, d.short], [D0, D1, '09:05', ['一句', '{step}兩句'], '甲甲']); });
test('同名兩列：日期不重疊可以，重疊（含同一天、沒填日期）算錯', () => { const two = (a, b) => bad([step('N', '甲', 'timed', a), step('N', '甲', 'timed', b)]); assert.deepEqual(two({ until: D0 }, { from: D1 }), []); assert.deepEqual(two({ from: D1 }, { until: D0 }), []);
  one(two({ until: D1 }, { from: D1 }), /「甲」重複（from、until/); one(two({ until: D0 }, {}), /重複/); one(two({}, {}), /「甲」重複$/); });
test('日期寫錯、頭尾顛倒', () => { one(bad([step('N', '甲', 'timed', { from: '1/7' })]), /from「1\/7」不是/); one(bad([step('N', '甲', 'timed', { from: D1, until: D0 })]), /晚於/); one(bad([step('N', '甲', 'timed', { arrive_by: '25:00' })]), /arrive_by「25:00」不是/); });
test('起點、終點、故事與舊制不能換版', () => { const L = wrap(m, [step('N', '甲', 'timed'), step('N', '故', 'story', { until: D1, order: '800' })]); L.find(r => r.name === '到').from = D1; L.find(r => r.name === '睡').arrive_by = '18:00'; L[0].until = D1;
  assert.throws(() => SM.buildStar(raw(L)), e => { assert.equal(e.problems.length, 4, e.problems.join('\n')); return e.problems.every(p => /只能用在新制/.test(p)); }); });
test('after、ends_on：換版的步驟名稱認得，整格都沒有的算錯', () => { const n = [step('N', '甲', 'timed', { until: D0 }), step('N', '甲', 'timed', { from: D1, after: '乙' }), step('N', '乙', 'timed', { until: D0 }), step('N', '丙', 'timed', { after: '乙' }), step('N', '等', 'wait', { ends_on: '甲' })]; assert.deepEqual(bad(n), []);
  one(bad([...n, step('N', '丁', 'timed', { after: '己' })]), /after「己」/); });
test('分級給星：啟用就要三個值都對', () => { assert.deepEqual(build(m, [step('N', '甲', 'timed')], BAND).overBand, { from: D1, ratio: .3, min: 2, max: 6 }); const n = [step('N', '甲', 'timed')];
  one(bad(n, { ...BAND, over_band_max: '' }), /over_band_max/); one(bad(n, { ...BAND, over_band_ratio: '一半' }), /over_band_ratio/); one(bad(n, { ...BAND, over_band_from: '2030/1/7' }), /over_band_from/); one(bad(n, { ...BAND, over_band_min: '9' }), /不能大於/); assert.deepEqual(bad(n, { ...BAND, over_band_from: '', over_band_max: 'x' }), []); });
test('暫停不限時：原因去掉表情符號；兩個都填才啟用', () => { const p = meta => build(m, [step('N', '甲', 'timed')], meta).kidPause; const a = p({ kid_pause_nocap: '🚽乙、丙', kid_pause_nocap_from: D1 }); assert.deepEqual([a.nocap, a.nocapFrom], [['乙', '丙'], D1]); assert.equal(p({ kid_pause_nocap: '乙' }).nocapFrom, null); one(bad([step('N', '甲', 'timed')], { kid_pause_nocap: '乙', kid_pause_nocap_from: 'x' }), /kid_pause_nocap_from/); });
test('注音缺的步驟，換版也只列一次', () => { const S = build(m, [step('N', '甲', 'timed', { until: D0 }), step('N', '甲', 'timed', { from: D1 })]); assert.equal(S.zyMissing.filter(x => x === 'steps「甲」').length, 1); });
