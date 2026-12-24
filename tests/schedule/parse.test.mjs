// 事件解析與寫入內容：日曆事件 → 頁面看到的樣子；按鈕 → 要寫回日曆的內容
import test from 'node:test';
import assert from 'node:assert/strict';
import { events, CAL, TODAY, allDay, timed, day } from './fixtures.mjs';
import { loadRules, plain } from './load.mjs';

const { SM } = loadRules();
const db = events(), role = r => SM.CALS.find(c => c.role === r);
const parse = (r, id) => SM.parseEvent(db[CAL[r]].find(e => e.id === id), role(r));
const one = (e, r = 'ctx') => SM.parseEvent(e, role(r));
const STAMP = TODAY + ' 10:05';
const upd = (e, op) => plain(SM.buildUpdate(e, { calId: CAL.ctx, id: e.id, ...op }, STAMP));

test('有 ③ 開場白的是回訪，帶出歸屬與任務文件', () => { const e = parse('ctx', 'c4'); assert.equal(e.role, '回訪'); assert.equal(e.owner, '甲案'); assert.match(e.taskDoc, /FAKE/); assert.match(e.opener, /建議模型：Sonnet\/中/); assert.match(e.opener, /回訪事件：c4/); });
test('只有 ①② 的是行動提醒，可以打勾', () => { const e = parse('ctx', 'c2'); assert.equal(e.role, '提醒'); assert.equal(e.canTick, true); assert.equal(e.impSet, '高'); });
test('「開：」事件取 ② 的開場白，不給打勾', () => { const e = parse('personal', 'p1'); assert.equal(e.role, '開對話'); assert.equal(e.canTick, false); assert.match(e.opener, /Opus\/高/); });
test('專案名稱認不得：當成一般行程', () => assert.equal(one(allDay('x', 0, '某事', '① 沒這個專案｜某事\n② 內容')).kind, 'sched'));
test('最後一行是「對話開始」＝進行中，記得預計分鐘', () => { const e = parse('ctx', 'c1'); assert.equal(e.live, true); assert.equal(e.liveAt, TODAY + ' 09:30'); assert.equal(e.liveN, 60); });
test('最後一行是等排程的結束行：不能移動', () => { const e = one(allDay('x', 0, '甲案', '① 測試專案｜甲案\n② 歸屬：甲案\n③ 開場\n2026-03-11 09:00 對話結束（等排程 03/12 08:00）實際 5 分')); assert.equal(e.fixedWhy, '等排程'); assert.equal(e.sched.at, '2026-03-12 08:00'); });
test('不能移動的各種理由', () => {
  assert.equal(parse('ctx', 'c7').fixedWhy, '有其他與會者'); assert.equal(parse('ctx', 'c9').fixedWhy, '這天才有的事，不改期');
  assert.match(parse('personal', 'p4').fixedWhy, /預約/); assert.equal(parse('company', 'o2').fixedWhy, '公司帳號唯讀');
  assert.equal(one(timed('x', 0, '09:00', '10:00', '週會', '', { recurringEventId: 'r' })).fixedWhy, '重複性事件');
});
test('等候行：對象、事由、追蹤日', () => { const h = parse('ctx', 'c11').hold; assert.equal(h.who, '窗口甲'); assert.equal(h.why, '合約用印'); assert.equal(h.chMd, '03/13'); });
test('排程備註取最近一筆，不混進說明', () => { const e = parse('ctx', 'c5'); assert.equal(e.note.text, '排下午'); assert.doesNotMatch(e.dsc, /排程備註/); });
test('同事請假事件拆出姓名與假別、不進排程', () => { const e = parse('company', 'o1'); assert.equal(e.nuName, '甲同事'); assert.equal(e.nuKind, '特休'); assert.equal(e.skip, true); });
test('家人自己的行程只顯示不計時；標了本人的才計', () => { assert.equal(parse('family', 'f2').noCount, true); assert.equal(parse('family', 'f1').noCount, false); });
test('星星紀錄不列', () => assert.equal(parse('kid', 'k2').skip, true));
test('請假、補班、鬧鐘標題各自認得', () => {
  assert.equal(one(timed('x', 0, '14:00', '18:00', '請假（4 小時）')).isLeave, true); assert.equal(one(allDay('x', 0, '補班')).isMakeup, true);
  assert.deepEqual(plain(one(timed('x', 0, '22:00', '22:15', '設鬧鐘 05:45（03/12 早起）')).alarmFor), { time: 345, md: '03/12' });
});

test('打勾：標題加 ✓、記原本顏色；再勾一次會擋', () => {
  const e = { ...db[CAL.ctx].find(x => x.id === 'c3'), colorId: '5' }, u = upd(e, { type: 'tick' });
  assert.equal(u.summary, '✓ 整理上週紀錄'); assert.match(u.description, /2026-03-11 10:05 儀表板標記完成，待回對話覆核（原色：5）/);
  assert.throws(() => upd({ ...e, summary: u.summary }, { type: 'tick' }), x => x.code === 'stale');
});
test('取消打勾：標題與顏色都還原', () => { const u = upd(db[CAL.ctx].find(x => x.id === 'c3'), { type: 'tick' }), back = upd({ ...db[CAL.ctx].find(x => x.id === 'c3'), summary: u.summary, colorId: '8', description: u.description.replace('無', '5') }, { type: 'untick' }); assert.equal(back.summary, '整理上週紀錄'); assert.equal(back.colorId, '5'); });
test('全天改定時：拿掉預計工時、加開始前 5 分提醒、記調整行', () => {
  const u = upd(db[CAL.ctx].find(x => x.id === 'c6'), { type: 'time', to: { allday: false, date: TODAY, s: 840, e: 870 } });
  assert.equal(u.allDay, false); assert.equal(u.startTime, '2026-03-11T14:00:00+08:00'); assert.doesNotMatch(u.description, /預計工時/); assert.match(u.description, /第 1 次延期/); assert.deepEqual(u.overrideReminders, [{ method: 'popup', minutes: 5 }]);
});
test('定時改全天：原時長寫成預計工時', () => { const u = upd(db[CAL.ctx].find(x => x.id === 'c2'), { type: 'time', to: { allday: true, date: day(1) } }); assert.equal(u.allDay, true); assert.match(u.description, /預計工時：0\.5 小時/); });
test('開對話：寫開始行並改成從當下起', () => { const u = upd(db[CAL.ctx].find(x => x.id === 'c4'), { type: 'livestart' }); assert.match(u.description, /2026-03-11 10:05 對話開始（預計 60 分）/); assert.equal(u.startTime, '2026-03-11T10:05:00+08:00'); assert.equal(u.endTime, '2026-03-11T11:05:00+08:00'); });
test('結束對話：寫實際分鐘', () => assert.match(upd(db[CAL.ctx].find(x => x.id === 'c1'), { type: 'endpatch' }).description, /10:05 對話結束（頁面）實際 35 分/));
test('不認得的寫入類型：擋下', () => assert.throws(() => upd(db[CAL.ctx][0], { type: '沒這種' }), x => x.code === 'bad_op'));
test('寫入前日曆已被別處改過：停下、不寫', async () => {
  const e = db[CAL.ctx].find(x => x.id === 'c3'), page = parse('ctx', 'c3'); let wrote = 0;
  const api = { get: async () => ({ ...e, start: { dateTime: day(0) + 'T15:00:00+08:00' }, end: { dateTime: day(0) + 'T15:30:00+08:00' } }), update: async () => { wrote++; } };
  await assert.rejects(SM.runBatch(api, [{ type: 'tick', calId: CAL.ctx, id: 'c3', ev: page }], STAMP), x => x.code === 'stale'); assert.equal(wrote, 0);
});
test('只准建立規定的那幾種標題', () => assert.throws(() => SM.buildCreate({ calId: CAL.ctx, summary: '隨便建一件', allday: true, date: TODAY })));

test('過時順延：同時段的自建事件不佔掉空檔（規格【十六】第 2 條的例子）', () => {
  const V = n => `① 測試專案｜${n}\n② 歸屬：${n}\n③ 開場`, L = [timed('rev', 0, '09:00', '09:45', '回訪', V('回訪')), timed('self', 0, '09:10', '09:40', '自己記的事'), timed('rem', 0, '09:45', '10:15', '提醒', '① 測試專案｜甲\n② 內容'), timed('mt', 0, '11:15', '11:30', '會議', '日期固定')].map(e => one(e));
  const r = SM.postpone(L, SM.slots(true), true, false, 630).map(x => [x.e.id, x.to.s, x.to.e]);
  assert.deepEqual(plain(r), [['rev', 630, 675], ['rem', 690, 720]]);
});
