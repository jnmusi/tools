/* 假資料模式（網址加 ?demo=1）：不登入、不連線，資料只在這個分頁的記憶體，重新整理就還原。
   和正式模式走同一個讀寫模組，只有最底層「試算表」換成這裡的。內容全部是編的。正式模式不會載入這個檔。 */
'use strict';
window.LIFE_DEMO = (function () {
  var DEFS = window.LIFE_DEFS, sheets = {}, n = 0, D = { offline: false, fail: '', calls: [] };
  var p2 = function (x) { return String(x).padStart(2, '0'); };
  var iso = function (d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()) + '+08:00'; };
  var when = function (days, hm) { var a = hm.split(':').map(Number), d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, a[0], a[1]); };
  Object.keys(DEFS).forEach(function (t) { sheets[t] = []; });
  /* 放一列：put('water_logs', -1, '09:20', { amount_ml: 200 }, 'muse') */
  var put = function (t, days, hm, f, source) { var at = iso(when(days, hm)), id = DEFS[t].prefix + '_demo_' + p2(++n), r = { id: id, op: 'create', corrects_id: '', occurred_at: at, local_date: at.slice(0, 10), source: source || 'life_page', written_at: at }; Object.keys(DEFS[t].cols).forEach(function (k) { r[k] = f[k] === undefined || f[k] === null ? '' : f[k]; }); sheets[t].push(r); return id; };

  var cfg = function (key, type, unit, vals) { [].concat(vals).forEach(function (v, i) { var list = Array.isArray(vals), pair = Array.isArray(v); put('settings', -20, '08:00', { setting_key: key, option_code: list ? (pair ? v[0] : 'o' + (i + 1)) : '', value_type: type, setting_value: v === null ? '' : String(pair ? v[1] : v), unit: unit, sort_order: i + 1, is_active: true, confirm_status: 'confirmed', description: '' }, 'manual'); }); };
  cfg('pace.chew_sec', 'integer', 's', 12); cfg('pace.rest_sec', 'integer', 's', 6); cfg('pace.default_min', 'integer', 'min', 25);
  cfg('pace.sound_enabled', 'boolean', '', false); cfg('pace.vibration_enabled', 'boolean', '', false);
  cfg('meal.ref_meal_energy_kcal_max', 'number', 'kcal', 900); cfg('meal.ref_day_energy_kcal_max', 'number', 'kcal', null); cfg('meal.ref_meal_protein_g_max', 'number', 'g', null); cfg('meal.ref_day_protein_g_max', 'number', 'g', null);
  cfg('body.part', 'text', '', ['脖子', '手腕', '小腿', '腳踝']); cfg('body.feeling', 'text', '', ['緊緊的', '悶悶的', '刺刺的', '沒力']); cfg('body.intensity_min', 'integer', '', 0); cfg('body.intensity_max', 'integer', '', 10);
  cfg('stretch.action', 'text', '', [['a1', '踮腳尖'], ['a2', '轉手腕'], ['a3', '伸懶腰']]); cfg('stretch.action_sec', 'integer', 's', [['a1', 10], ['a2', 10], ['a3', 15]]);
  cfg('body.part_spot', 'text', '', [['o1', 'neck'], ['o2', 'wrist'], ['o3', 'calf'], ['o4', 'ankle']]); cfg('stretch.action_motion', 'text', '', [['a1', 'calf_raise'], ['a2', 'wrist_circle'], ['a3', 'reach_up']]); /* 對應到 fig.js 的圖庫 */
  cfg('money.category', 'text', '', [['dining', '外食'], ['drink', '飲料點心'], ['grocery', '買菜'], ['transport', '交通'], ['daily', '日用品'], ['other', '其他']]); cfg('money.payment', 'text', '', [['cash', '現金'], ['credit', '信用卡'], ['mobile', '行動支付'], ['stored', '儲值卡']]); cfg('money.account', 'text', '', [['a1', '綠葉簽帳卡'], ['a2', '小島銀行']]);
  [['TWD', '台幣', '元'], ['JPY', '日圓', '日圓'], ['USD', '美元', '美元']].forEach(function (x, i) { put('settings', -20, '08:00', { setting_key: 'money.currency', option_code: x[0], value_type: 'text', setting_value: x[1], unit: x[2], sort_order: i + 1, is_active: true, confirm_status: 'confirmed' }, 'manual'); });
  cfg('nap.length_min', 'integer', 'min', [10, 25, 40]); cfg('water.amount_ml', 'integer', 'ml', [120, 240, 360, 480]); cfg('water.custom_enabled', 'boolean', '', true);

  [['f01', '燕麥杯', '一杯', 210, 8, ''], ['f02', '烤地瓜', '一條', 180, 3, ''], ['f03', '雞胸沙拉', '一盒', 320, 31, '巷口小館'], ['f04', '味噌湯', '一碗', 60, 4, ''], ['f05', '番茄麵', '一碗', 540, 19, '巷口小館'], ['f06', '每日水果', '一碗', null, null, '']]
    .forEach(function (x, i) { put('foods', -20, '08:00', { food_code: x[0], food_name: x[1], serving_desc: x[2], energy_kcal: x[3], protein_g: x[4], place: x[5], sort_order: i + 1, is_active: true, confirm_status: 'confirmed' }, 'manual'); });
  [['s01', '保健品甲', 60, 34], ['s02', '保健品乙', 90, null], ['s03', '保健品丙', 30, 6]]
    .forEach(function (x, i) { put('supplements', -20, '08:00', { supplement_code: x[0], supplement_name: x[1], category: 'supplement', units_per_box: x[2], stock_count: x[3], stock_counted_at: x[3] === null ? null : iso(when(-3, '07:00')), low_stock_count: x[0] === 's03' ? 5 : null, sort_order: i + 1, is_active: true, confirm_status: 'confirmed' }, 'manual'); });
  [['s01_t1', 's01', '08:10', 1, '早餐後'], ['s01_t2', 's01', '21:15', 1, ''], ['s02_t1', 's02', '08:10', 2, ''], ['s03_t1', 's03', '12:40', 1, '午餐後']]
    .forEach(function (x, i) { put('supplement_schedule', -20, '08:00', { schedule_code: x[0], supplement_code: x[1], dose_time: x[2], dose_count: x[3], time_label: x[4], sort_order: i + 1, is_active: true, confirm_status: 'confirmed' }, 'manual'); });
  for (var d = -2; d <= 0; d++) put('watch_daily', d, '07:40', { sleep_min: 415 + d * 12, deep_sleep_min: 70, rem_sleep_min: 88, sleep_score: 78 + d, resting_hr: 58, body_battery_high: 82, body_battery_latest: 76 + d * 3, readiness_level: '照常' }, 'claude');
  var m = put('meals', -1, '12:20', { meal_type: 'lunch', title: '番茄麵、味噌湯', eaten_pct: 100, energy_kcal: 600, protein_g: 23, is_nutrition_complete: true });
  put('meal_items', -1, '12:20', { meal_id: m, food_code: 'f05', item_name: '番茄麵', servings: 1, energy_kcal: 540, protein_g: 19 }); put('meal_items', -1, '12:20', { meal_id: m, food_code: 'f04', item_name: '味噌湯', servings: 1, energy_kcal: 60, protein_g: 4 });
  put('meals', 0, '07:35', { meal_type: 'breakfast', title: '燕麥杯、每日水果', eaten_pct: 100, energy_kcal: 210, protein_g: 8, is_nutrition_complete: false });
  [[-1, '12:20', 230, 'dining', '外食', '巷口小館', 'cash', '現金', m], [0, '07:35', 65, 'dining', '外食', '街角早餐', 'mobile', '行動支付', ''], [-1, '15:30', 55, 'drink', '飲料點心', '樹下茶攤', 'cash', '現金', ''], [-2, '18:40', 180, 'dining', '外食', '巷口小館', 'cash', '現金', ''], [-3, '19:05', 320, 'daily', '日用品', '', 'credit', '信用卡', ''], [-5, '12:35', 145, 'dining', '外食', '小麵攤', 'cash', '現金', ''], [-12, '12:15', 210, 'dining', '外食', '巷口小館', 'cash', '現金', '']]
    .forEach(function (x) { put('expenses', x[0], x[1], { amount: x[2], currency: 'TWD', category_code: x[3], category: x[4], merchant: x[5], payment_code: x[6], payment_method: x[7], meal_id: x[8] }); });
  put('meals', 0, '09:40', { meal_type: 'snack', title: '一小份點心', energy_kcal: 95 }, 'muse');
  put('water_logs', -1, '15:10', { amount_ml: 240 }); put('water_logs', 0, '09:15', { amount_ml: 240 }); put('body_feelings', 0, '08:50', { body_part_code: 'o1', body_part: '脖子', feeling_code: 'o1', feeling: '緊緊的', intensity: 3 }, 'muse');
  [[-1, '16:45', 'o1', '脖子', 'o1', '緊緊的', 5], [-2, '15:20', 'o1', '脖子', 'o2', '悶悶的', 4], [-3, '18:05', 'o2', '手腕', 'o4', '沒力', 2], [-4, '19:50', '', '左肩膀上方', 'o1', '緊緊的', 6]].forEach(function (x) { put('body_feelings', x[0], x[1], { body_part_code: x[2], body_part: x[3], feeling_code: x[4], feeling: x[5], intensity: x[6] }); });
  put('supplement_logs', 0, '08:20', { supplement_code: 's01', supplement_name: '保健品甲', schedule_code: 's01_t1', scheduled_at: iso(when(0, '08:10')), dose_count: 1 });

  /* 早晚復健：動作、流程、台詞全部是編的 */
  [['m1', '抬手甲', '椅子', '坐好；手放大腿', '慢慢抬手；停一下；慢慢放下', '痛就停', '小抬手', '只抬一半', 10, '0=cyA|5=cyB', ''], ['m2', '轉肩乙', '', '站穩', '往前轉；往後轉', '', '', '', 20, '0=ckUp|5=ckFwd|10=ckDn|15=ckBack', '0.5=ckTurn'], ['m3', '推牆丙', '牆面、毛巾', '面對牆', '推；停；回來', '肩膀不聳', '', '', 12, '0=cyA|6=cyB', '']]
    .forEach(function (x, i) { put('rehab_moves', -20, '08:00', { move_code: x[0], move_name: x[1], gear: x[2], setup: x[3], steps: x[4], caution: x[5], alt_name: x[6], alt_how: x[7], cycle_sec: x[8], cycle_cues: x[9], marks: x[10], swap_cues: x[0] === 'm2' ? 'ckFwd|ckBack' : null, video_id: x[0] === 'm1' ? 'demo-video' : null, video_start_sec: x[0] === 'm1' ? 12 : null, video_end_sec: x[0] === 'm1' ? 34 : null, sort_order: i + 1, is_active: true, confirm_status: 'confirmed' }, 'manual'); });
  [['am', '早上甲套', 'morning'], ['pm', '晚上乙套', 'evening']].forEach(function (f) { ['rest', 'recovery', 'lighter', 'normal'].forEach(function (l, j) { [['m1', 'R', 30], ['m1', 'L', 30], ['m2', 'both', 90], ['m3', 'both', 60]].slice(0, j + 1).forEach(function (x, i) { put('rehab_flows', -20, '08:00', { flow_mode: f[0], flow_name: f[1], slot: f[2], readiness_level: l, step_no: i + 1, move_code: x[0], side: x[1], duration_sec: x[2], dose: '慢慢來', is_active: true, confirm_status: 'confirmed' }, 'manual'); }); }); });
  [['gearCheck', '東西放手邊'], ['sideRight', '先右邊'], ['sideLeft', '換左邊'], ['sideBoth', '兩邊一起'], ['intro-m1', '手慢慢抬'], ['countFull', '七六五四三二一'], ['cyA', '吐氣'], ['cyB', '吸氣'], ['ckUp', '往上'], ['ckFwd', '往前'], ['ckDn', '往下'], ['ckBack', '往後'], ['ckTurn', '換方向'], ['final10', '快好了'], ['remain30', '剩三十秒'], ['segmentDone', '做完了'], ['adjDonePain', '調整好了'], ['fbPain', '那就退一點'], ['sessionDone', '今天到這裡'], ['stopSafety', '先休息'], ['pauseAsk', '休息一下'], ['resume', '接著做']].forEach(function (x) { put('rehab_cues', -20, '08:00', { cue_code: x[0], cue_group: x[0], tone: 'plain', cue_text: x[1], is_active: true, confirm_status: 'confirmed' }, 'manual'); });
  put('rehab_cues', -20, '08:00', { cue_code: 'sideRight2', cue_group: 'sideRight', tone: 'friend', cue_text: '來，右邊', is_active: true, confirm_status: 'confirmed' }, 'manual');
  cfg('rehab.week', 'text', '', [0, 1, 2, 3, 4, 5, 6].map(function (d) { return [String(d), 'morning=am|evening=pm' + (d === 3 ? '|manual=1|offMorning=am|offEvening=pm' : '')]; }));

  var copy = function (x) { return JSON.parse(JSON.stringify(x)); }, net = function () { if (D.offline) throw new TypeError('沒有網路'); };
  /* 測試用的開關：D.offline 斷線；D.fail='lost' 寫進去了但回應沒收到、'bad' 不接受。D.rows(表) 看原始列 */
  D.rows = function (t) { return sheets[t]; };
  D.put = put;
  var box = new Map(), storage = { get length() { return box.size; }, key: function (i) { return Array.from(box.keys())[i] || null; }, getItem: function (k) { return box.has(k) ? box.get(k) : null; }, setItem: function (k, v) { box.set(k, String(v)); }, removeItem: function (k) { box.delete(k); } };
  D.env = { storage: storage, space: 'demo', online: function () { return !D.offline; }, locks: null, backend: {
    read: async function (ts) { net(); D.calls.push(['read', ts.join()]); var o = {}; ts.forEach(function (t) { o[t] = copy(sheets[t]); }); return o; },
    ids: async function (t) { net(); D.calls.push(['ids', t]); return new Set(sheets[t].map(function (r) { return r.id; })); },
    append: async function (t, rows) { net(); if (D.fail === 'bad') { var e = new Error('假的：不接受'); e.status = 400; throw e; } copy(rows).forEach(function (r) { sheets[t].push(r); }); D.calls.push(['append', t, rows.length]); if (D.fail === 'lost') throw new TypeError('回應沒收到'); }
  } };
  return D;
})();
