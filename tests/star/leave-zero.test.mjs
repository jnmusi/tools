// 過了離家時刻的扣星可以扣到 0（star/engine.js v12.31.0，工單 SK-027）；暫停滿幾分問一句（工單 SK-026）
import test from 'node:test'; import assert from 'node:assert/strict';
import { E, D1, D2, BAND, build, step, did } from './fixtures.mjs';
const steps = [step('M', '甲', 'timed'), step('M', '乙', 'timed', { star_max: '1' }), step('M', '丙', 'timed', { star_max: '0' }), step('M', '己', 'untimed')];
// D1 照舊（最少留 1 顆）、D2 起可以扣到 0；離家 08:00
const S = build(steps, [step('N', '甲', 'timed')], { ...BAND, leave_floor0_from: D2 });
const at = (k, date, end, min = 5) => E.stepStars(S, E.defOf(S, 'M', k, date), did(k, min, { from: end - min }), true, { slot: 'M', date });

test('leaveCut：沒給 floor 照舊最少留 1 顆；floor 0 可以到 0', () => { assert.deepEqual([3, 2, 1, 0].map(n => E.leaveCut(n)), [2, 1, 1, 0]); assert.deepEqual([3, 2, 1, 0].map(n => E.leaveCut(n, 0)), [2, 1, 0, 0]); assert.equal(E.leaveCut(null, 0), null); });
test('起算日前後的 floor', () => { assert.equal(E.leaveCapOf(S, 'M', D1).floor, 1); assert.equal(E.leaveCapOf(S, 'M', D2).floor, 0); });
test('起算日以前：過了離家，1 顆的不扣', () => { assert.equal(at('甲', D1, 481).stars, 2); assert.equal(at('甲', D1, 481 + 9, 14).stars, 1); assert.equal(at('乙', D1, 481).stars, 1); assert.equal(at('乙', D1, 481).leaveCap, undefined); });
test('起算日起：準時 3→2、超時 2→1、1→0，標成過離家', () => { assert.equal(at('甲', D2, 481).stars, 2); assert.equal(at('甲', D2, 481 + 6, 11).stars, 1);
  const z = at('甲', D2, 481 + 9, 14); assert.equal(z.stars, 0); assert.equal(z.leaveCap, true); });
test('起算日起：最多 1 顆的步驟過了離家是 0 顆；不給星的維持 0、不標', () => { const b = at('乙', D2, 481); assert.equal(b.stars, 0); assert.equal(b.leaveCap, true); const c = at('丙', D2, 481); assert.equal(c.stars, 0); assert.equal(c.leaveCap, undefined); });
test('起算日起：離家那一分鐘內完成不扣；不計時步驟也扣到', () => { assert.equal(at('甲', D2, 480).stars, 3); assert.equal(at('乙', D2, 480).stars, 1);
  assert.equal(E.stepStars(S, E.defOf(S, 'M', '己', D2), { k: '己', rep: 1, e: '08:05' }, true, { slot: 'M', date: D2 }).stars, 2); });
test('整格：寫進日曆再讀回來，星數不變', () => { const d = { steps: [did('甲', 14, { from: 476 }), did('乙', 3, { from: 490 })] }, sc = E.cellScore(S, 'M', D2, d, true); assert.equal(sc.total, 0);
  const b = E.parseCell(S, 'M', E.cellLines(S, 'M', D2, d), D2); assert.equal(E.cellScore(S, 'M', D2, b, true).total, 0); });
test('設定：日期寫錯會擋', async () => { const { problems } = await import('./fixtures.mjs'); assert.equal(problems(steps, [step('N', '甲', 'timed')], { leave_floor0_from: '1/4' }).length, 1); assert.equal(problems(steps, [step('N', '甲', 'timed')], { kid_pause_ask_min: '0', kid_pause_ask_from: 'x' }).length, 2); });

// 暫停：原因「乙」不限時（fixtures 的 kid_pause_reasons 是 💧甲、🚽乙）
const P = (meta) => build(steps, [step('N', '甲', 'timed')], { kid_pause_nocap: '乙', kid_pause_nocap_from: D1, ...meta }), M = 60000;
const ASK = P({ kid_pause_ask_min: '3', kid_pause_ask_wait_min: '1', kid_pause_ask_from: D2 }), k = { id: 'p1', s: 1000, reason: '乙' };
test('問一句：沒設定、起算日以前、有上限的原因都不適用', () => { assert.equal(E.kidAsk(P({}), D2, '乙'), null); assert.equal(E.kidAsk(ASK, D1, '乙'), null); assert.equal(E.kidAsk(ASK, D2, '甲'), null);
  assert.equal(E.kidEndMs(P({}), D2, k), Infinity); assert.equal(E.kidEndMs(ASK, D1, k), Infinity); assert.equal(E.kidEndMs(ASK, D2, { ...k, reason: '甲' }), 1000 + 4 * M); });
test('問一句：滿 3 分提醒、再 1 分到期；帶表情符號的原因也認得', () => { assert.deepEqual(E.kidAsk(ASK, D2, '🚽乙'), { askMs: 3 * M, waitMs: M }); assert.equal(E.kidEndMs(ASK, D2, k), 1000 + 4 * M); });
test('問一句：大人按了繼續暫停就照新的到期時刻；別段的不算', () => { assert.equal(E.kidEndMs(ASK, D2, k, { id: 'p1', until: 9 * M }), 9 * M); assert.equal(E.kidEndMs(ASK, D2, k, { id: 'p0', until: 9 * M }), 1000 + 4 * M); });
test('問一句：沒填再等幾分就是一提醒就到期', () => { const s = P({ kid_pause_ask_min: '3', kid_pause_ask_from: D1 }); assert.equal(E.kidEndMs(s, D1, k), 1000 + 3 * M); });
