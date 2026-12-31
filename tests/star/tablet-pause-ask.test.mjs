// 星星駕駛艙 star/tablet.js v12.31.0：會問一句的暫停（工單 SK-026）、總結留到大人按結束與送出時先演完動畫（工單 SK-025）
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
import { E, D1, build, step } from './fixtures.mjs';
const src = fs.readFileSync(new URL('../../star/tablet.js', import.meta.url), 'utf8'), cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
const MIN = 60000, T0 = Date.parse(D1 + 'T18:00:00+08:00');
const ST = build([step('M', '甲', 'timed')], [step('N', '丙', 'timed')], { kid_pause_nocap: '乙', kid_pause_nocap_from: D1, kid_pause_ask_min: '3', kid_pause_ask_wait_min: '1', kid_pause_ask_from: D1 });

/** 暫停那一段：r＝手機寫的 running，kp＝這台記的暫停 */
function pause(reason = '乙') { const said = [], r = { date: D1, slot: 'N', k: '丙', rep: 1, s: new Date(T0).toISOString(), paused: false, pausedAt: null, pausedMs: 0, kpd: [] };
  const S = { first: false, running: r, kp: { id: 'p1', date: D1, slot: 'N', k: '丙', rep: 1, rs: r.s, reason, s: T0 + MIN, e: null } };
  const g = { S, E, ST, Date, Math, speak: t => said.push(t), T: (k, v) => k + ':' + v.reason, stepName: x => x.k, actualMs: (x, now) => Math.max(0, (x.paused && x.pausedAt ? +x.pausedAt : now) - Date.parse(x.s) - (+x.pausedMs || 0)) };
  vm.runInNewContext(cut('function runKey(r)', 'function kpHtml('), g); return { g, S, r, said, at: m => T0 + m * MIN }; }

test('暫停 3 分以前：停著、不講話', () => { const p = pause(); assert.equal(p.g.pausedEff(p.r, p.at(3.9)), true); assert.equal(p.g.elMs(p.r, p.at(3.9)), MIN); p.g.kpAskTick(p.at(3.9)); assert.deepEqual(p.said, []); });
test('滿 3 分講一次，連續幾次只講一次', () => { const p = pause(); for (const m of [4, 4.1, 4.5]) p.g.kpAskTick(p.at(m)); assert.deepEqual(p.said, ['voice_kp_ask:乙']); assert.equal(p.g.pausedEff(p.r, p.at(4.5)), true); });
test('滿 4 分沒人按繼續暫停：平板的碼表從到期那一刻接著走', () => { const p = pause(); assert.equal(p.g.pausedEff(p.r, p.at(5.01)), false); assert.equal(p.g.elMs(p.r, p.at(7)), 3 * MIN); assert.equal(p.S.kp.e, null, '平板不自己寫結束時刻'); });
test('手機已經照暫停記了（running.paused）：到期後一樣接著走', () => { const p = pause(); Object.assign(p.r, { paused: true, pausedAt: T0 + MIN, kpo: 'p1' }); assert.equal(p.g.pausedEff(p.r, p.at(4)), true); assert.equal(p.g.elMs(p.r, p.at(4)), MIN); assert.equal(p.g.pausedEff(p.r, p.at(6)), false); assert.equal(p.g.elMs(p.r, p.at(6)), 2 * MIN); });
test('大人按了繼續暫停：照新的到期時刻，再滿 3 分再講一次', () => { const p = pause(); p.g.kpAskTick(p.at(4)); p.r.kpx = { id: 'p1', until: p.at(8.5) }; assert.equal(p.g.pausedEff(p.r, p.at(6)), true); assert.equal(p.g.elMs(p.r, p.at(6)), MIN);
  p.g.kpAskTick(p.at(6)); assert.equal(p.said.length, 1); p.g.kpAskTick(p.at(7.6)); assert.equal(p.said.length, 2); assert.equal(p.g.pausedEff(p.r, p.at(8.6)), false); });
test('手機記了結束（running.kpd）：照手機的時間，不再講', () => { const p = pause(); Object.assign(p.r, { pausedMs: 4 * MIN, kpd: ['p1'] }); assert.equal(p.g.elMs(p.r, p.at(7)), 3 * MIN); p.g.kpAskTick(p.at(4.2)); assert.deepEqual(p.said, []); });
test('剛開機還沒讀到同步檔：不自己判斷到期、不講', () => { const p = pause(); p.S.first = true; assert.equal(p.g.kpE(p.S.kp, p.r, p.at(30)), null); p.g.kpAskTick(p.at(4.2)); assert.deepEqual(p.said, []); });
test('很久以後才看到（例如平板剛重開）：不補講', () => { const p = pause(); p.g.kpAskTick(p.at(5.9)); assert.deepEqual(p.said, []); p.g.kpAskTick(p.at(6)); assert.deepEqual(p.said, []); });
test('有上限的原因照舊：4 分內停著，不問', () => { const p = pause('甲'); assert.equal(p.g.pausedEff(p.r, p.at(4.9)), true); assert.equal(p.g.kpE(p.S.kp, p.r, p.at(9)), null); p.g.kpAskTick(p.at(4.5)); assert.deepEqual(p.said, []); });

/** 總結：showSum 換成記下來 */
function sum() { const shown = []; let today = D1; const S = { doneUntil: 0, sumUntil: 0, slotSum: null, sumSig: 'x', running: null }, g = { S, JSON, showSum: (x, q) => { shown.push([x, q]); S.slotSum = x; S.sumUntil = Infinity; }, todayTP: () => today };
  vm.runInNewContext(cut('function sumWaitTick(now)', 'function pendTick(now)'), g); return { g, S, shown, day: d => { today = d; } }; }
test('送出時完成畫面還在演：等它演完才進總結', () => { const p = sum(), x = { date: D1, slot: 'N' }; p.S.doneUntil = 5000; p.S.sumWait = { x, quiet: false }; p.g.sumWaitTick(4999); assert.equal(p.shown.length, 0); p.g.sumWaitTick(5000); assert.deepEqual(p.shown, [[x, false]]); assert.equal(p.S.sumWait, null); p.g.sumWaitTick(6000); assert.equal(p.shown.length, 1); });
const held = p => { p.S.slotSum = { date: D1, slot: 'N', hold: true, sdAt: 'a1' }; p.S.sumUntil = Infinity; };
test('留著的總結：沒人按就一直留著', () => { const p = sum(); held(p); for (let i = 0; i < 3; i++) p.g.sumHoldCheck({ cur: null }); assert.ok(p.S.slotSum); p.g.sumHoldCheck({ cur: null, sumEnd: { date: D1, slot: 'N', of: 'a0' } }); assert.ok(p.S.slotSum, '上一次送出的結束不算'); });
test('大人按了結束回顧就收', () => { const p = sum(); held(p); p.g.sumHoldCheck({ cur: null }); p.g.sumHoldCheck({ cur: null, sumEnd: { date: D1, slot: 'N', of: 'a1' } }); assert.equal(p.S.slotSum, null); assert.equal(p.S.sumUntil, 0); });
test('手機開始記別的格、有步驟在計時、換日也會收', () => { let p = sum(); held(p); p.g.sumHoldCheck({ cur: null }); p.g.sumHoldCheck({ cur: { date: D1, slot: 'N', at: 5 } }); assert.equal(p.S.slotSum, null);
  p = sum(); held(p); p.g.sumHoldCheck({ cur: null }); p.S.running = { k: '丙' }; p.g.sumHoldCheck({ cur: null }); assert.equal(p.S.slotSum, null);
  p = sum(); held(p); p.g.sumHoldCheck({ cur: null }); p.day('2030-01-08'); p.g.sumHoldCheck({ cur: null }); assert.equal(p.S.slotSum, null); });
test('另一支手機本來就開著別的格：不因此收', () => { const p = sum(), c = { date: D1, slot: 'M', at: 1 }; held(p); p.g.sumHoldCheck({ cur: c }); p.g.sumHoldCheck({ cur: c }); assert.ok(p.S.slotSum); });
test('不留的總結（試跑、平板自己跳的）不管', () => { const p = sum(); p.S.slotSum = { date: D1, slot: 'N' }; p.S.sumUntil = 9; p.S.running = { k: '丙' }; p.g.sumHoldCheck({ cur: null }); assert.ok(p.S.slotSum); });
