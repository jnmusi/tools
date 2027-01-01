// 星星駕駛艙 star/tablet.js v12.31.1：週六結算卡什麼時候出現（工單 SK-030）
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const src = fs.readFileSync(new URL('../../star/tablet.js', import.meta.url), 'utf8');
const line = n => { const m = src.match(new RegExp('^function ' + n + '\\(.*$', 'm')); assert.ok(m, n); return m[0]; };
const code = ['kvOf', 'dayDiff', 'goalLock', 'settleOpen'].map(line).join('\n');
function open(today, lock, settled) { const g = { S: { live: { goalLock: lock, kidview: { v: 1, tiers: [], settleWeek: '2026-12-26', settled: !!settled } } }, todayTP: () => today, Date, Math, Array };
  vm.runInNewContext(code, g); return g.settleOpen(); }

test('關掉自己選目標：週六當天有結算卡，週日到週五沒有', () => { assert.equal(open('2026-12-26', true), true); for (const d of ['2026-12-27', '2026-12-30', '2027-01-01']) assert.equal(open(d, true), false, d); });
test('沒關：照舊留到下週五', () => { assert.equal(open('2026-12-26', false), true); assert.equal(open('2027-01-01', false), true); assert.equal(open('2027-01-02', false), false); });
test('已經結算：都不出現', () => { assert.equal(open('2026-12-26', true, true), false); assert.equal(open('2026-12-27', false, true), false); });
