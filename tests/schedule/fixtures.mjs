// 測試用的假資料：假設定、假日曆事件、假會議資料。全部是編出來的，不含任何真實的人、日曆或網址。
export const TODAY = '2026-03-11'; // 週三，工作日
export const NOW = '2026-03-11T10:05:00+08:00';

const ID = { ctx: 'ctx@test.example', personal: 'me@test.example', kid: 'kid@test.example', ndess: 'brand@test.example', company: 'company@test.example', family: 'family@test.example', archive: 'archive@test.example' };
export const CAL = ID;

const r = (key, start = '', end = '', weekday = '', note = '') => ({ key, start, end, weekday, note });
export const RAW = {
  meta: { schema_version: '1', owner_name: '測試者', timezone: 'Asia/Taipei' },
  calendars: [
    { role: 'ctx', calendar_id: ID.ctx, label: '公司', color_group: 'gc' },
    { role: 'personal', calendar_id: ID.personal, label: '個人', color_group: 'gp' },
    { role: 'kid', calendar_id: ID.kid, label: '小孩', color_group: 'gk' },
    { role: 'ndess', calendar_id: ID.ndess, label: '品牌', color_group: 'gn' },
    { role: 'company', calendar_id: ID.company, label: '公司帳號', color_group: 'gh', read_only: 'TRUE', ro_why: '公司帳號唯讀' },
    { role: 'family', calendar_id: ID.family, label: '家庭', color_group: 'gf' },
    { role: 'archive', calendar_id: ID.archive, label: '已結案', color_group: 'gh' },
  ],
  people: [
    { key: 'peer', name: '甲同事', aliases: '甲同事、小甲', role: '總務' },
    { key: 'peer', name: '乙同事', aliases: '乙同事', role: '會計' },
    { key: 'nueip_self_name', name: '測試者' },
    { key: 'self_email', name: 'me@test.example' },
    { key: 'wife', name: '家人甲', aliases: '家人甲', role: '家人', channel: 'Chat' },
    { key: 'kid', name: '家人乙', aliases: '家人乙', role: '小孩' },
    { key: 'admin_group', name: '行政群組', channel: 'Chat' },
    { key: 'leave_counterpart', name: '同行', channel: 'Chat' },
  ],
  routine: [
    r('work_start_default', '09:00'), r('work_start_alt', '10:00'), r('work_am', '09:00', '12:00'), r('work_pm', '13:30', '18:00'),
    r('evening_start_work', '20:15'), r('lunch_mon', '12:00', '13:00', '1'), r('lunch_other', '12:00', '13:30'), r('op', '09:30', '14:30', '1'),
    r('wake_default', '06:30'), r('morning_cutoff_work', '', '08:00'), r('morning_cutoff_rest', '', '09:00'),
    r('slot_work_morning', '06:30', '08:00'), r('slot_work_evening', '20:15', '22:30'), r('slot_rest_am', '09:00', '12:00'), r('slot_rest_pm', '13:30', '18:00'), r('slot_rest_evening', '19:30', '22:30'),
    r('sleep_default', '23:30'), r('sleep_tue', '23:00', '', '2'), r('sleep_sat', '23:00', '', '6'), r('sleep_buffer', '', '', '', '60 分'),
    r('church', '09:30', '12:00', '0', '每週固定'), r('church_label', '', '', '', '週日固定'), r('alarm_work', '05:30', '07:45'), r('alarm_rest', '06:00', '09:00'),
    r('usage_wake_work', '06:30'), r('usage_wake_rest', '08:00'), r('star_since', '2026-03-01'), r('star_due_morning', '08:00'), r('star_due_night', '21:30'), r('star_settle_at', '22:00'),
  ],
  keywords: [
    { key: 'family_wife_prefix', pattern: '^家人甲' }, { key: 'family_join_mark', pattern: '（測試者）' }, { key: 'worship', pattern: '固定聚會' },
    { key: 'no_op_title', pattern: '^\\s*不開 OP' }, { key: 'no_church_title', pattern: '^\\s*不去固定聚會' }, { key: 'leave_keywords', pattern: '回診|家庭活動|聚餐' },
    { key: 'leave_record', pattern: '家庭日', target: '（請假）家庭日', note: '週三、週六' },
    { key: 'leave_route', pattern: '固定聚會', target: 'leave_worship' }, { key: 'leave_route_default', target: 'leave_family' },
  ],
  projects: [
    { name: '測試專案', project_id: '00000000-0000-4000-8000-000000000001', use_for: 'fix、usage_review' },
    { name: '公司專案', project_id: '00000000-0000-4000-8000-000000000002', use_for: 'ot_nueip' },
    { name: '家庭專案', project_id: '00000000-0000-4000-8000-000000000003', use_for: 'leave_worship、leave_family' },
  ],
  urls: [
    { key: 'url_dashboard', url_or_id: 'https://example.test/dashboard' }, { key: 'url_meeting_page', url_or_id: 'https://example.test/meeting' },
    { key: 'url_star_room', url_or_id: 'https://example.test/star' }, { key: 'url_self_page', url_or_id: 'https://example.test/schedule' },
    { key: 'spec_doc_id', url_or_id: 'SPEC_DOC' }, { key: 'meeting_spec_doc_id', url_or_id: 'MEET_SPEC_DOC' }, { key: 'meeting_sheet_id', url_or_id: 'MEET_SHEET_FOR_TESTS_ONLY' },
  ],
  templates: [{ key: 'star_reminder_text', text: '測試提醒' }, { key: 'family_meeting_titles', text: '大人會議：a／全家會議：b／親子會議：c' }],
};

let seq = 0;
const plus = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
export const day = n => plus(TODAY, n);
function ev(o) { const id = o.id || 'ev' + (++seq); return { id, etag: '"1"', status: 'confirmed', htmlLink: 'https://calendar.google.com/calendar/event?eid=' + id, organizer: { self: true }, reminders: { useDefault: false, overrides: [] }, ...o }; }
export const allDay = (id, n, summary, description = '', x = {}) => ev({ id, summary, description, start: { date: day(n) }, end: { date: day(n + 1) }, ...x });
export const timed = (id, n, a, b, summary, description = '', x = {}) => ev({ id, summary, description, start: { dateTime: day(n) + 'T' + a + ':00+08:00' }, end: { dateTime: day(n) + 'T' + b + ':00+08:00' }, ...x });
const visit = (name, step = '', more = '') => `① 測試專案｜${name}\n② 歸屬：${step || name}\n③ 開場 Prompt：建議模型：Sonnet/中\n命名：本對話名稱「${name}」\n交棒檔：https://drive.google.com/file/d/FAKE/view\n④ 未答題稿：目前沒有\n⑤ 任務總表：https://docs.google.com/document/d/FAKE/edit${more}`;
const remind = (own, body) => `① 測試專案｜${own}\n② ${body}`;

export function events() {
  seq = 0;
  return {
    [ID.ctx]: [
      timed('c1', 0, '09:30', '10:30', '甲案｜1 執行｜盤點', visit('甲案｜1 執行｜盤點', '甲案', '\n2026-03-11 09:30 對話開始（預計 60 分）')),
      timed('c2', 0, '11:00', '11:30', '回覆廠商報價', remind('乙案', '回信給廠商，確認報價。\n重要度：高'), { reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 5 }] } }),
      timed('c3', 0, '08:50', '09:20', '整理上週紀錄', remind('乙案', '整理紀錄')),
      allDay('c4', 0, '甲案｜2 審查｜盤點', visit('甲案｜2 審查｜盤點', '甲案') + '\n預計工時：1 小時'),
      allDay('c5', 0, '採購清單', '自己排的事\n預計工時：0.5 小時\n2026-03-10 排程備註：排下午'),
      allDay('c6', -2, '逾期的報表', remind('乙案', '補交報表') + '\n預計工時：0.5 小時'),
      timed('c7', 0, '14:00', '15:00', '部門會議', '固定會議', { attendees: [{ email: 'me@test.example', self: true }, { email: 'a@test.example' }] }),
      allDay('c8', 1, '丙案｜3 執行｜改版', visit('丙案｜3 執行｜改版', '丙案') + '\n預計工時：1.5 小時'),
      allDay('c9', 2, '月底結帳', '截止日\n日期固定'),
      allDay('c10', 5, '✓ 做完的事', remind('乙案', '已做完') + '\n2026-03-10 18:00 行程管理器標記完成，原色：0'),
      allDay('c11', 0, '等窗口回信', remind('乙案', '等回信') + '\n等候：窗口甲｜合約用印｜追 03/13'),
    ],
    [ID.personal]: [
      allDay('p1', 0, '開：新題目', '① 測試專案｜丁案\n② 開場白：\n建議模型：Opus/高\n先讀規格再回答 <b>粗體</b>\n預計工時：1 小時'),
      allDay('p2', 3, '讀書心得', '自己的事\n預計工時：1 小時'),
      allDay('p3', 4, '戊案｜1 執行｜草稿（等：甲案｜1 執行｜盤點）', visit('戊案｜1 執行｜草稿', '戊案')),
      timed('p4', 1, '19:30', '20:15', '牙醫', '看診'),
      allDay('p5', -1, '繳電話費', '自己的事\n重要度：低'),
    ],
    [ID.kid]: [timed('k1', 0, '16:30', '17:45', '小孩才藝課', ''), allDay('k2', 0, 'M+3', '')],
    [ID.ndess]: [allDay('n1', 0, '網站文案', '品牌的事\n預計工時：1 小時'), allDay('n2', 6, '品牌簡報', remind('己案', '做簡報') + '\n預計工時：2 小時')],
    [ID.company]: [allDay('o1', 1, '甲同事 [特休]', ''), timed('o2', 0, '15:30', '16:00', '公司週會', '')],
    [ID.family]: [timed('f1', 3, '10:00', '12:00', '家庭活動（測試者）', ''), timed('f2', 0, '12:30', '13:00', '家人甲看牙', '')],
    [ID.archive]: [timed('a1', 0, '09:00', '09:25', '✓ 舊案｜結案', visit('舊案｜結案', '舊案', '\n2026-03-11 09:00 對話開始（預計 30 分）\n2026-03-11 09:25 對話結束（結案）實際 25 分'))],
    'zh-tw.taiwan#holiday@group.v.calendar.google.com': [allDay('h1', 9, '測試假日', '')],
  };
}

const sheet = (head, ...rows) => [head, ...rows];
export function meetingSheet() {
  return {
    設定: sheet(['對象代號', '名稱', '模式'], ['BOSS', '主管', '會議'], ['SELF', '自己', '自己寫']),
    會議: sheet(['會議 id', '對象代號', '日期', '開始時刻', '結束時刻', '狀態', '會議紀錄'], ['m1', 'BOSS', day(-1), '10:00', '11:00', '已結束', ''], ['m2', 'BOSS', day(2), '10:00', '11:00', '準備中', '']),
    議題: sheet(['議題 id', '標題', '狀態', '對象代號', '來源', '已回寫'], ['t1', '預算怎麼分', '進行中', 'BOSS', '', '']),
    議程與決策: sheet(['會議 id', '議題 id', '談到與否', '原話與結論', '選擇結果', '結論狀態'], ['m1', 't1', '有', '照舊案分', 'A', '']),
    登記: sheet(['登記編號', '議題 id', '等待方', '已讀回'], ['g1', 't1', '己案｜1 執行', '']),
  };
}

// 會議頁用的完整一份：欄位照會議程式會讀的名稱
export function meetingFull() {
  const row = (h, o) => h.map(k => o[k] ?? ''), tab = (h, L) => [h, ...L.map(o => row(h, o))];
  return {
    設定: tab(['對象代號', '名稱', '稱呼', '模式', '預設參與人', '可選參與人', '常用地點'], [{ 對象代號: 'BOSS', 名稱: '主管', 稱呼: '主管', 模式: '會議', 常用地點: '大會議室、線上' }, { 對象代號: 'TEAM', 名稱: '專案小組', 稱呼: '小組', 模式: '會議' }, { 對象代號: 'SELF', 名稱: '個人記事', 模式: '自己寫' }]),
    會議: tab(['會議 id', '對象代號', '日期', '開始時刻', '結束時刻', '狀態', '會議紀錄', '參與人', '地點', '當天狀況', '會議名稱', '下次約定'], [{ '會議 id': 'M1', 對象代號: 'BOSS', 日期: day(-7), 開始時刻: '10:00', 結束時刻: '11:00', 狀態: '已結束' }, { '會議 id': 'M2', 對象代號: 'BOSS', 日期: TODAY, 開始時刻: '14:00', 狀態: '準備中', 參與人: '主管', 地點: '大會議室' }, { '會議 id': 'M3', 對象代號: 'TEAM', 日期: day(2), 開始時刻: '10:00', 狀態: '準備中' }]),
    議題: tab(['議題 id', '標題', '一句話提問', '狀態', '對象代號', '專案', '標籤', '講稿', '選項組', '注意事項', '連結', '預記給', '預記說明', '預記其他', '任務名稱', '任務文件連結', '步驟', '急不急', '建立日', '來源', '已回寫', '議題範圍'], [{ '議題 id': 'T1', 標題: '明年的平台要不要換', 一句話提問: '續約，還是換一家？', 狀態: '進行中', 對象代號: 'BOSS', 標籤: '要拍板', 講稿: '現在這家明年漲一成。\n換一家要兩個月搬資料。' }, { '議題 id': 'T2', 標題: '客服信箱誰接手', 一句話提問: '誰先接三個月？', 狀態: '進行中', 對象代號: 'BOSS', 標籤: '討論' }, { '議題 id': 'T3', 標題: '試跑一個月的結果', 一句話提問: '要不要擴大？', 狀態: '進行中', 對象代號: 'TEAM' }]),
    議程與決策: tab(['會議 id', '議題 id', '順序', '談到與否', '原話與結論', '選擇結果', '結論狀態', '在場', '選項組', '講稿', '一句話提問', '下次討論日期', '已回寫'], [{ '會議 id': 'M1', '議題 id': 'T1', 順序: '1', 談到與否: '有', 原話與結論: '先看兩家報價', 結論狀態: '還要再談' }, { '會議 id': 'M2', '議題 id': 'T1', 順序: '1', 選項組: '決定：續約一年／換一家' }, { '會議 id': 'M2', '議題 id': 'T2', 順序: '2' }, { '會議 id': 'M3', '議題 id': 'T3', 順序: '1' }]),
    轉文字稿: tab(['會議 id', '段', '內容'], []),
    登記: tab(['登記編號', '議題 id', '等待方', '已讀回'], []),
  };
}
