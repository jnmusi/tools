// 設定對照：設定試算表的列 → 頁面用的 SETTINGS；缺東西要講清楚缺什麼，不默默用預設值
import test from 'node:test';
import assert from 'node:assert/strict';
import { RAW } from './fixtures.mjs';
import { buildSettings } from './load.mjs';

const but = f => { const r = structuredClone(RAW); f(r); return r; };
const problems = r => { try { buildSettings(r); return []; } catch (e) { return e.problems; } };

test('時刻換成分鐘、上班分鐘數與下班推算', () => {
  const { rt } = buildSettings(RAW);
  assert.deepEqual(rt.am, [540, 720]); assert.equal(rt.workMin, 450); assert.equal(rt.dayLen, 540); assert.equal(rt.sleepBuf, 60);
});
test('六本日曆照固定順序，唯讀的帶原因', () => {
  const s = buildSettings(RAW);
  assert.deepEqual(s.cals.map(c => c.role), ['ctx', 'personal', 'kid', 'ndess', 'company', 'family']);
  assert.equal(s.cals[4].ro, true); assert.equal(s.cals[4].roWhy, '公司帳號唯讀');
});
test('專案用途與請假分流對得上', () => {
  const s = buildSettings(RAW);
  assert.equal(s.projects.use.leave_family, '家庭專案'); assert.equal(s.kw.leaveRoutes[0].use, 'leave_worship'); assert.deepEqual(s.kw.leaveRecords[0].wds, [3, 6]);
});
test('家庭會議標題範本分成三段', () => assert.deepEqual(buildSettings(RAW).tpl.famTitles, { adult: '大人會議', all: '全家會議', kid: '親子會議' }));
test('缺日曆：講出缺哪一本', () => assert.ok(problems(but(r => r.calendars.pop())).some(x => x.includes('archive'))));
test('日曆角色重複：擋下', () => assert.ok(problems(but(r => r.calendars.push({ ...r.calendars[0] }))).some(x => x.includes('重複'))));
test('時刻寫錯：講出是哪一列', () => assert.ok(problems(but(r => { r.routine.find(x => x.key === 'op').start = '九點'; })).some(x => x.includes('op') && x.includes('HH:MM'))));
test('關鍵字不是合法寫法：擋下', () => assert.ok(problems(but(r => { r.keywords.find(x => x.key === 'worship').pattern = '('; })).length > 0));
test('一次列出全部問題，不是一個一個報', () => assert.ok(problems(but(r => { r.people = []; r.urls = []; })).length >= 5));
