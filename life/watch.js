/* 手錶每日數據：從舊表的「恢復摘要」算出最近 14 天該補哪些列（規格書第五節）。只算，不碰試算表；讀寫都經過 LIFE.store。
   規則和選用的 Apps Script「手錶數據自動搬運」相同，編號也用同一個算法，兩邊同時跑不會多一筆 */
'use strict';
LIFE.watch = (function (h) {
  var DAYS = 14, MAX = 12, SRC = 'watch_script'; /* MAX：同一天寫到這麼多列就停，防止出錯時一直長 */
  var NUM = [['睡眠分鐘', 'sleep_min'], ['深睡分鐘', 'deep_sleep_min'], ['REM 分鐘', 'rem_sleep_min'], ['睡眠分數', 'sleep_score', 100], ['睡眠平均壓力', 'sleep_stress_avg', 100], ['HRV 昨晚平均', 'hrv_last_night_avg'], ['HRV 七日平均', 'hrv_7d_avg'], ['靜止心率', 'resting_hr'], ['靜止心率七日平均', 'resting_hr_7d_avg'], ['身體電量今日最高', 'body_battery_high', 100], ['身體電量目前', 'body_battery_latest', 100], ['昨日平均壓力', 'prev_day_stress_avg', 100]];
  var TXT = [['HRV 狀態', 'hrv_status'], ['數據級別', 'readiness_level']], PAIR = ['昨日身體電量充／耗', 'prev_day_battery_charged', 'prev_day_battery_drained'];
  var NUMS = NUM.map(function (x) { return x[1]; }).concat(PAIR.slice(1)), VALS = NUMS.concat(TXT.map(function (x) { return x[1]; })), NEED = ['日期', '抓取時間', PAIR[0]].concat(NUM.map(function (x) { return x[0]; }), TXT.map(function (x) { return x[0]; }));
  var text = function (v) { return v === null || v === undefined ? '' : String(v).trim(); }, isDate = function (s) { return /^\d{4}-\d\d-\d\d$/.test(s) && LIFE.addDays(s, 0) === s; };
  var number = function (s, name, max) { if (s === '') return ''; if (!/^\d{1,3}(,?\d{3})*$/.test(s)) throw new Error(name + ' 不是整數'); var n = Number(s.replace(/,/g, '')); if (max !== undefined && n > max) throw new Error(name + ' 超過 ' + max); return n; };
  var when = function (s) { var m = s.match(/^(\d{4}-\d\d-\d\d) (\d{1,2}):(\d\d)(?::(\d\d))?$/); if (!m || !isDate(m[1]) || +m[2] > 23 || +m[3] > 59 || +(m[4] || 0) > 59) throw new Error('抓取時間看不懂'); return m[1] + 'T' + LIFE.p2(m[2]) + ':' + m[3] + ':' + (m[4] || '00') + '+08:00'; };

  /* 舊表 → { days:{日期: 當天抓取最晚、有睡眠值的一筆}, bad:[看不懂的], last: 舊表最後一筆有睡眠值的抓取時刻 } */
  var days = function (d, today) {
    var out = { days: {}, bad: [], last: '' }, since = LIFE.addDays(today, 1 - DAYS), at = {}, best = {}, broken = {}; if (!d.old.length) return out;
    var lost = NEED.filter(function (k) { at[k] = d.head.indexOf(k); return at[k] < 0 || d.head.lastIndexOf(k) !== at[k]; }); if (lost.length) throw new Error('舊表的欄名對不上：' + lost.join('、'));
    d.old.forEach(function (v, i) {
      var line = d.first + i, cell = function (k) { return text(v[at[k]]); }, date = cell('日期'); if (!v.some(function (x) { return text(x); })) return;
      if (!isDate(date)) { out.bad.push('舊表第 ' + line + ' 列的日期看不懂'); return; } if (date < since || date > today) return;
      try { var s = number(cell('睡眠分鐘'), '睡眠分鐘'); if (s === '' || s === 0) return; var t = when(cell('抓取時間')), day = t.slice(0, 10); if (day !== date && day !== LIFE.addDays(date, 1)) throw new Error('抓取時間和日期對不上'); if (!best[date] || t >= best[date].t) best[date] = { t: t, line: line, cell: cell }; }
      catch (e) { broken[date] = '舊表第 ' + line + ' 列：' + e.message; }
    });
    Object.keys(best).sort().forEach(function (date) {
      if (broken[date]) return; var b = best[date], x = { local_date: date, occurred_at: b.t, line: b.line };
      try {
        NUM.forEach(function (n) { x[n[1]] = number(b.cell(n[0]), n[0], n[2]); }); TXT.forEach(function (t) { x[t[1]] = b.cell(t[0]); });
        var p = b.cell(PAIR[0]), m = p === '' ? ['', '', ''] : p.match(/^(\d*)\s*[／/]\s*(\d*)$/); if (!m) throw new Error(PAIR[0] + ' 看不懂'); x[PAIR[1]] = number(m[1], PAIR[0]); x[PAIR[2]] = number(m[2], PAIR[0]);
        out.days[date] = x; if (b.t > out.last) out.last = b.t;
      } catch (e) { broken[date] = '舊表第 ' + b.line + ' 列：' + e.message; }
    });
    Object.keys(broken).sort().forEach(function (k) { out.bad.push(broken[k] + '，' + k + ' 先跳過'); }); return out;
  };
  var norm = function (r, k) { var v = r[k]; return v === null || v === undefined || v === '' ? '' : NUMS.includes(k) ? Number(v) : String(v).trim(); }, differs = function (a, b) { return VALS.some(function (k) { return norm(a, k) !== norm(b, k); }); };
  /* 該寫哪些列。d 是 store.watchRead() 的結果 */
  var plan = function (d, today) {
    var o = days(d, today), rows = [], kept = [], seen = {}, all = d.rows.filter(function (r) { var id = String(r.id || ''); if (!id || seen[id]) return false; seen[id] = true; return true; });
    var have = all.filter(function (r) { return r.op === 'create'; }).map(function (r) { var f = r; all.forEach(function (x) { if (x.op !== 'create' && String(x.corrects_id) === String(r.id) && x.source === r.source && (f === r || (Date.parse(x.written_at) || 0) >= (Date.parse(f.written_at) || 0))) f = x; }); return { id: String(r.id), source: r.source, date: String(f.local_date), row: f, gone: f.op === 'void' }; });
    Object.keys(o.days).sort().forEach(function (date) {
      var x = o.days[date], L = have.filter(function (e) { return e.date === date; }), own = L.filter(function (e) { return e.source === SRC; }), live = own.filter(function (e) { return !e.gone; }).sort(function (a, b) { return Date.parse(a.row.occurred_at) - Date.parse(b.row.occurred_at); });
      /* 判斷順序和 Apps Script 相同：先看自己寫過沒有，沒寫過才看別的來源 */
      if (own.length && !live.length) return; /* 自己寫的被作廢：不重寫 */
      if (!own.length && L.some(function (e) { return e.source !== SRC && !e.gone; })) { kept.push(date); return; } /* 別的來源已經有這一天：整天不碰 */
      var cur = live[live.length - 1]; if (cur && (!differs(cur.row, x) || Date.parse(x.occurred_at) < Date.parse(cur.row.occurred_at))) return;
      var n = all.filter(function (r) { return r.source === SRC && String(r.local_date) === date; }).length; if (n >= MAX) { o.bad.push(date + ' 已經寫了 ' + n + ' 列，超過正常次數，先停'); return; }
      var r = { id: 'watch_' + date.replace(/-/g, '') + '_sync_' + LIFE.p2(n), op: cur ? 'correct' : 'create', corrects_id: cur ? cur.id : '', occurred_at: x.occurred_at, local_date: date }; VALS.forEach(function (k) { r[k] = x[k]; }); r.note = '由舊表恢復摘要第 ' + x.line + ' 列自動搬入'; rows.push(r);
    });
    return { rows: rows, bad: o.bad, kept: kept, last: o.last };
  };

  /* ---- 什麼時候抓：打開首頁、切回前景。一分鐘內不重複抓 ---- */
  var W = { days: days, plan: plan, state: 'idle', why: '', bad: [], last: '', at: 0 }, busy = null, calm = function () { return document.querySelector('#main :is(.pg-home, .pg-log)') && !document.querySelector('dialog[open]'); };
  W.sync = function (force) {
    if (busy) return busy; if (LIFE.demo || (!force && Date.now() - W.at < 60000)) return Promise.resolve(0); W.at = Date.now(); var was = W.state + W.last;
    return busy = LIFE.store.watchRead().then(function (d) { var p; try { p = plan(d, LIFE.date()); } catch (e) { e.code = 'head'; throw e; } W.bad = p.bad; W.last = p.last; W.state = 'ok'; W.why = ''; return p.rows.filter(function (r) { return LIFE.store.watchAdd(r); }).length; })
      .catch(function (e) { console.warn(e); W.state = e.code === 'access' ? 'need' : e.code === 'head' ? 'bad' : 'net'; W.why = e.message; return 0; })
      .then(function (n) { busy = null; if ((n || was !== W.state + W.last || force) && calm()) LIFE.refresh(); return n; });
  };
  document.addEventListener('visibilitychange', function () { if (!document.hidden && document.querySelector('#main :is(.pg-home, .pg-log)') && Date.now() - W.at > 15000) W.sync(true); });
  var pick = function () { LIFE.env.pickWatch().then(function (ok) { if (ok) { LIFE.toast('接上了，正在抓手錶數據'); return W.sync(true); } LIFE.toast('還沒有選到。清單是空的，代表這個帳號看不到那份檔案', { bad: true }); }).catch(function (e) { LIFE.toast('沒有選成：' + e.message, { bad: true }); }); };
  var help = function (w) {
    var s = LIFE.sheet({ title: '今天的手錶數據', sub: w ? '這裡最新的一筆是 ' + LIFE.dayName(w.local_date) + ' ' + LIFE.hm(w.occurred_at) + ' 抓的。' : '這裡還沒有任何一筆。', body: [h('p', null, '這一頁會自己讀手錶數據的舊表。' + (W.last ? '舊表最後一筆有睡眠的是 ' + LIFE.dayName(LIFE.date(W.last)) + ' ' + LIFE.hm(W.last) + '。' : '舊表最近兩週沒有睡眠資料。')), h('ol', { class: 'log-how' }, h('li', null, '打開 Garmin Connect，讓手錶同步，看得到昨晚的睡眠。'), h('li', null, '等手錶小程式把它寫進舊表，它一天跑好幾次。'), h('li', null, '回到這一頁，或按下面的「再抓一次」。')), W.bad.length ? h('p', { class: 'm' }, '舊表有看不懂的地方，已跳過：' + W.bad.join('；')) : null], foot: [LIFE.btn('再抓一次', function () { s.close(); W.sync(true).then(function (n) { LIFE.toast(n ? '補進 ' + n + ' 筆' : '舊表還沒有新的'); }); }, 'p')] });
  };
  W.help = help; W.pick = pick;
  /* 紀錄頁上那一行；今天的已經在、也接好了就不出現。w 是畫面上最新的一筆 */
  W.bar = function (w) {
    var fresh = w && w.local_date === LIFE.date(), line = function (t, b, fn) { return h('p', { class: 'log-bad log-watch' }, h('span', null, t), LIFE.btn(b, fn, 's')); }; if (LIFE.demo || W.state === 'idle') return null;
    if (W.state === 'need') return line('手錶數據還沒接上。選一次手錶數據的舊表，之後會自己抓。', '選檔案', pick);
    if (W.state === 'bad') return line('手錶舊表讀得到，但內容對不上：' + W.why, '再抓一次', function () { W.sync(true); });
    if (fresh) return null; var tail = w ? '，最新是 ' + LIFE.dayName(w.local_date) + ' ' + LIFE.hm(w.occurred_at) : '';
    return W.state === 'net' ? line('現在讀不到手錶舊表' + tail, '再抓一次', function () { W.sync(true); }) : line('今天的手錶數據還沒進來' + tail, '怎麼補', function () { help(w); });
  };
  /* 同一天同一來源萬一有兩筆，畫面只列抓取時間較晚的 */
  W.oneADay = function (rows) { var m = new Map(); rows.forEach(function (r) { var k = r.local_date + r.source, o = m.get(k); if (!o || Date.parse(r.occurred_at) >= Date.parse(o.occurred_at)) m.set(k, r); }); return Array.from(m.values()); };
  return W;
})(LIFE.h);
