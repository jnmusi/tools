// 兩頁共用的算法（life/rules.js）：不開瀏覽器。數字全部是編的。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const at = (d, hm) => new Date(`${d}T${hm}:00+08:00`), LIFE = { at }, ctx = vm.createContext({ LIFE, Date, Map });
vm.runInContext(fs.readFileSync(new URL('../../life/rules.js', import.meta.url), 'utf8'), ctx);
const R = LIFE.rules, D = '2026-03-11', plain = x => JSON.parse(JSON.stringify(x));
const log = o => ({ supplement_code: 's01', schedule_code: 's01_t1', scheduled_at: D + 'T08:10:00+08:00', occurred_at: D + 'T08:20:00+08:00', _created_at: D + 'T08:20:00+08:00', dose_count: 1, ...o });

test('一天合計：沒填的不當 0，寫「至少」', () => {
  assert.deepEqual(plain(R.dayTotal([])), { count: 0, energy: null, protein: null, energyAtLeast: false, proteinAtLeast: false });
  assert.deepEqual(plain(R.dayTotal([{ energy_kcal: 210, protein_g: 8, is_nutrition_complete: true }, { energy_kcal: 95, protein_g: null, is_nutrition_complete: null }])), { count: 2, energy: 305, protein: 8, energyAtLeast: false, proteinAtLeast: true });
  assert.equal(R.dayTotal([{ energy_kcal: 210, protein_g: 8, is_nutrition_complete: false }]).energyAtLeast, true);
});
test('品項加總乘吃了幾成；缺一項就標不齊全，全缺就留空', () => {
  assert.deepEqual(plain(R.mealNumbers([{ energy_kcal: 200, protein_g: 10 }, { energy_kcal: 100, protein_g: 5 }], 50)), { energy_kcal: 150, protein_g: 7.5, is_nutrition_complete: true });
  assert.deepEqual(plain(R.mealNumbers([{ energy_kcal: 200, protein_g: null }], null)), { energy_kcal: 200, protein_g: null, is_nutrition_complete: false });
});
test('同一個時刻記兩次只算較早的，早晚用最初寫入的時間；臨時多吃的都算', () => {
  const a = log({ id: 'a', _created_at: D + 'T08:30:00+08:00' }), b = log({ id: 'b', written_at: D + 'T11:00:00+08:00' }), c = log({ id: 'c', schedule_code: null, scheduled_at: null });
  assert.deepEqual(plain(R.doses([a, b, c]).map(x => x.id)).sort(), ['b', 'c']);
  const s = { supplement_code: 's01', stock_count: 10, stock_counted_at: D + 'T07:00:00+08:00' }; assert.equal(R.stock(s, [a, b, c, log({ schedule_code: null, occurred_at: '2026-03-10T08:00:00+08:00' })]), 8); assert.equal(R.stock({ ...s, stock_count: null }, []), null);
});
test('今天該吃的：照時刻排、過了沒吃算逾期；過午夜才吃的算在應吃的那天', () => {
  const S = [{ supplement_code: 's01', supplement_name: '甲' }], C = [{ schedule_code: 's01_t2', supplement_code: 's01', dose_time: '21:15', dose_count: 1 }, { schedule_code: 's01_t1', supplement_code: 's01', dose_time: '08:10', dose_count: 1 }, { schedule_code: 'x', supplement_code: '停用的', dose_time: '09:00' }];
  const go = (d, L) => plain(R.dayDoses(d, S, C, L, +at(D, '10:05')).map(x => [x.code, !!x.log, x.late])); assert.deepEqual(go(D, []), [['s01_t1', false, true], ['s01_t2', false, false]]);
  const night = log({ schedule_code: 's01_t2', scheduled_at: '2026-03-10T21:15:00+08:00', occurred_at: D + 'T00:20:00+08:00' }); assert.deepEqual(go('2026-03-10', [night]), [['s01_t1', false, true], ['s01_t2', true, false]]); assert.deepEqual(go(D, [night])[1], ['s01_t2', false, false]);
});
test('窗外的雲：雜訊的格子點用整數算，不同的顯示晶片才對得起來', async () => {
  const { NOISE } = await import('../../life/house/shaders.js'); const vn = NOISE.match(/float vn\([\s\S]*?\n\s*\}/)[0]; assert.match(vn, /ivec2 i=ivec2\(/); assert.doesNotMatch(vn, /hash\(/);
});
