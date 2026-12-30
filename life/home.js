/* 首頁（第 4 步）：今日摘要、各項入口、當天紀錄。各種紀錄共用的「看一筆、更正、作廢」也在這裡（LIFE.log），每種紀錄自己的寫法在 log-*.js。樣式放 log.css */
'use strict';
(function (h) {
  var G = LIFE.log = { kinds: {} }, WD = '日一二三四五六';
  /* 一種紀錄怎麼列：G.kind('water_logs', { cat, dot, label, name(r), sub(r), right(r), more(r) → [[名稱, 值]], edit(r)（沒有就只能看或作廢）, group(rows) → rows（好幾列算一筆時） }) */
  G.kind = function (table, o) { G.kinds[table] = o; };
  G.cats = [['food', '飲食', 'a'], ['supp', '保健品', 'g'], ['water', '喝水', 'g'], ['body', '身體', 'r'], ['stretch', '伸展', 'o'], ['nap', '午休', 'o'], ['watch', '手錶', 'g']];
  G.mine = function (r) { return r.source === 'life_page'; };
  G.from = function (r) { var o = LIFE.cfgList('source.option').find(function (x) { return x.code === r.source; }); return o ? o.value : { life_page: '這一頁', muse: 'Muse', claude: 'Claude', watch_script: '手錶小程式', manual: '人手填表' }[r.source] || r.source; };
  /* 某個時刻，不是今天就把日期寫出來 */
  G.stamp = function (t) { var d = LIFE.date(t); return (d === LIFE.date() ? '今天' : LIFE.dayName(d)) + ' ' + LIFE.hm(t); };
  G.unit = function (v, u) { return v === null || v === undefined ? null : LIFE.fmt(v) + ' ' + u; };
  /* 存完、作廢完通知開著的面板重畫 */
  var had = 0; LIFE.store.onStatus(function (s) { if (had && !s.pending && document.querySelector('dialog[open]')) LIFE.photo.redraw(); had = s.pending; }); /* 面板開著時送完的：收起來要重畫，不然一直寫「還沒送出」 */
  var tell = G.tell = function () { document.dispatchEvent(new Event('life-log')); };
  G.listen = function (fn) { document.addEventListener('life-log', fn); return function () { document.removeEventListener('life-log', fn); }; };

  /* 登記與更正用同一張表單：{ table, title, sub, edit:要更正的那筆, fields:[…], data() → 欄位, photo:可以附照片, say, bye() → 存好後演完一小段動作要幾毫秒，再收面板 } */
  G.form = function (o) {
    var when = LIFE.when(o.edit ? { value: new Date(o.edit.occurred_at) } : { label: '時刻' }), note = LIFE.text({ label: '備註', placeholder: '可以不寫', value: o.edit && o.edit.note }), pic = o.photo ? LIFE.photo.picker() : null;
    var done = false, s = LIFE.sheet({ title: (o.edit ? '更正：' : '') + o.title, sub: o.sub, body: [o.fields, pic ? LIFE.field(o.edit ? '加照片' : '照片', pic) : null, LIFE.field(o.whenLabel || '什麼時候', when), LIFE.field('備註', note)],
      foot: [LIFE.btn(o.edit ? '存更正' : '記下', function () {
        if (done) return; var shots = [], row = LIFE.save(function () {
          if (pic) shots = pic.get(); var v = Object.assign(o.data(), { note: note.get() }), t = when.get();
          if (o.save) return o.save(v, t);
          if (!o.edit) return LIFE.store.add(o.table, Object.assign(v, { occurred_at: t }));
          if (t.getTime() !== Date.parse(o.edit.occurred_at)) v.occurred_at = t; return LIFE.store.correct(o.table, o.edit.id, v);
        }, { say: o.edit ? '改好了' : o.say, sheet: o.bye ? null : s, undo: o.edit ? null : o.undo || function (r) { G.drop(o.table, [r]); } });
        if (row) { done = true; if (shots.length) LIFE.photo.attach(o.table, row, shots); tell(); if (o.bye) setTimeout(s.close, o.bye()); }
      }, 'p')] });
    return s;
  };
  G.drop = function (table, rows) { rows.forEach(function (r) { LIFE.store.correct(table, r.id, { void: true }); LIFE.photo.drop(table, r.id); }); };

  /* 看一筆：全部欄位、照片；這一頁記的可以更正、作廢，別處記的只能看 */
  G.open = async function (table, r) {
    var K = G.kinds[table], own = G.mine(r), pics = []; try { pics = LIFE.photo.list(table, r.id, (await LIFE.store.read('photos')).photos); } catch (e) { pics = LIFE.photo.list(table, r.id, []); }
    var L = [['時間', G.stamp(r.occurred_at)]].concat(K.more ? K.more(r) : []).concat([['備註', r.note], ['誰記的', G.from(r) + (r._edited ? '，更正過' : '')]]).filter(function (x) { return x[1] !== null && x[1] !== undefined && x[1] !== ''; });
    var s = LIFE.sheet({ title: K.name(r), sub: own ? K.label : K.label + '。這筆是 ' + G.from(r) + ' 記的，在這裡只能看。',
      body: [h('dl', { class: 'log-dl' }, L.map(function (x) { return [h('dt', null, x[0]), h('dd', null, String(x[1]))]; })), pics.length ? LIFE.photo.strip(pics, function () { s.close(); }) : null],
      foot: own ? [LIFE.btn('作廢', function () {
        LIFE.ask({ title: '作廢這一筆？', text: K.name(r) + '，' + G.stamp(r.occurred_at) + '。作廢後不再出現，也不算進合計。' + (pics.length ? '還沒傳的照片會一起拿掉；已經傳到雲端硬碟的檔案不會刪。' : ''), ok: '作廢', no: '留著', danger: true }).then(function (y) {
          if (y && LIFE.save(function () { G.drop(table, r._rows || [r]); if (K.gone) K.gone(r); return true; }, { say: '作廢了', sheet: s })) tell();
        });
      }), K.edit ? LIFE.btn('更正', function () { s.close(); K.edit(r); }, 'p') : null] : null });
  };

  /* ---------- 首頁 ---------- */
  var ALL = ['meals', 'meal_pace', 'supplements', 'supplement_schedule', 'supplement_logs', 'water_logs', 'body_feelings', 'body_measurements', 'stretches', 'naps', 'watch_daily', 'photos', 'expenses'];
  var got = [], back = 0, cat = 'all', top = 0, tried = 0, OLD = 600000; /* got 讀成功過的表；back 往回看幾天；cat 篩選；top 清單捲到哪；tried 上次自己重讀的時間 */
  /* 一次讀全部；有一張讀不到，就一張一張讀，讀得到的照樣看 */
  async function load() {
    var d = { bad: [] };
    try { d = Object.assign(await LIFE.store.read(ALL), d); }
    catch (e) { console.warn(e); await Promise.all(ALL.map(async function (t) { try { var r = await LIFE.store.read(t); d[t] = r[t]; d.at = Math.min(d.at || Infinity, r.at); } catch (x) { d.bad.push(t); d.why = x.message; } })); }
    got = ALL.filter(function (t) { return !d.bad.includes(t); }); return d;
  }
  var tile = function (o) { return h(o.go ? 'button' : 'div', { type: o.go ? 'button' : null, class: 'log-ti' + (o.cls ? ' ' + o.cls : ''), 'data-tile': o.id, onclick: o.go }, h('span', { class: 'k' }, o.name), h('b', null, o.big, o.unit ? h('i', null, o.unit) : null), h('small', { class: o.warn ? 'wa' : '' }, o.foot), o.pic ? h('span', { class: 'log-pic' }, o.pic) : null); }, M = LIFE.art.mini;
  /* 6 小時 55 分：數字大、單位小 */
  var hours = function (m) { return LIFE.mins(m).split(' ').map(function (x, i) { return i % 2 ? h('i', null, ' ' + x + ' ') : x; }); };
  var lost = function (id, name) { return tile({ id: id, name: name, big: '—', foot: '讀不到', warn: true, cls: 'off' }); };
  var newest = function (d) { var today = LIFE.date(); return d.watch_daily.filter(function (r) { return r.local_date <= today; }).sort(function (a, b) { return a.local_date < b.local_date ? -1 : a.local_date > b.local_date ? 1 : Date.parse(a.occurred_at) - Date.parse(b.occurred_at); }).pop(); };
  function tiles(d) {
    var today = LIFE.date(), out = [], no = function (L) { return L.some(function (t) { return d.bad.includes(t); }); };
    if (no(['watch_daily'])) out.push(lost('sleep', '睡眠'), lost('battery', '身體電量'));
    else {
      var w = newest(d), old = w && w.local_date !== today, go = w && function () { G.open('watch_daily', w); };
      if (!w) out.push(tile({ id: 'sleep', name: '睡眠', big: '—', foot: '還沒有手錶資料' }), tile({ id: 'battery', name: '身體電量', big: '—', foot: '還沒有手錶資料' }));
      else {
        var day = LIFE.dayName(w.local_date);
        out.push(tile({ id: 'sleep', name: old ? '睡眠（' + day + '）' : '昨晚睡眠', big: w.sleep_min === null ? '—' : hours(w.sleep_min), pic: w.sleep_score === null ? null : M.sleep(w.sleep_score), foot: old ? '今天的還沒進來' : w.sleep_score === null ? '沒有睡眠分數' : '睡眠分數 ' + w.sleep_score + '/100', warn: old, go: go }),
          tile({ id: 'battery', name: '身體電量' + (old ? '（' + day + '）' : ''), big: w.body_battery_latest === null ? '—' : String(w.body_battery_latest), unit: w.body_battery_latest === null ? '' : '/100', pic: w.body_battery_latest === null ? null : M.battery(w.body_battery_latest), foot: G.stamp(w.occurred_at) + ' 的資料', warn: old, go: go }));
      }
    }
    if (no(['meals'])) out.push(lost('food', '今日飲食'));
    else { var m = LIFE.rules.dayTotal(d.meals.filter(function (r) { return r.local_date === today; })), at = function (v, least, u) { return v === null ? null : (least ? '至少 ' : '') + LIFE.fmt(v) + ' ' + u; };
      out.push(tile({ id: 'food', name: '今日飲食 ' + m.count + ' 餐', cls: 'top', pic: m.count ? M.meals(m.count) : null, big: m.energy === null ? '—' : LIFE.fmt(m.energy), unit: m.energy === null ? '' : ' 大卡' + (m.energyAtLeast ? '以上' : ''), foot: !m.count ? '今天還沒記' : m.energy === null && m.protein === null ? '熱量都還沒填' : '蛋白質 ' + (at(m.protein, m.proteinAtLeast, 'g') || '還沒填'), go: function () { cat = 'food'; back = 0; LIFE.refresh(); } })); }
    if (no(['supplements', 'supplement_schedule', 'supplement_logs'])) out.push(lost('supp', '今日保健品'));
    else { var L = LIFE.rules.dayDoses(today, d.supplements, d.supplement_schedule, d.supplement_logs), ate = L.filter(function (x) { return x.log; }).length, late = L.filter(function (x) { return x.late; }).length, next = L.find(function (x) { return !x.log; });
      out.push(tile({ id: 'supp', name: '今日保健品', pic: L.length ? M.doses(L.map(function (x) { return x.log ? 'ok' : x.late ? 'late' : ''; })) : null, big: L.length ? ate + '/' + L.length : '—', unit: L.length ? ' 次' : '', foot: !L.length ? '清單是空的' : late ? late + ' 次過了時刻還沒吃' : next ? '下一次 ' + LIFE.hm(next.at) : '今天的都吃了', warn: late > 0, go: function () { LIFE.open('supp'); } })); }
    return h('section', { class: 'log-sum', 'aria-label': '今日摘要' }, out);
  }
  function listing(d) {
    var date = LIFE.addDays(LIFE.date(), -back), rows = [], miss = [];
    Object.keys(G.kinds).forEach(function (t) { var K = G.kinds[t]; if (d.bad.includes(t)) { miss.push(K.label); return; } var L = d[t].filter(function (r) { return r.local_date === date; }); (K.group ? K.group(L) : L).forEach(function (r) { rows.push({ t: t, K: K, r: r }); }); });
    rows.sort(function (a, b) { return Date.parse(b.r.occurred_at) - Date.parse(a.r.occurred_at); });
    var have = G.cats.filter(function (c) { return rows.some(function (x) { return x.K.cat === c[0]; }); }); if (cat !== 'all' && !have.some(function (c) { return c[0] === cat; })) cat = 'all';
    var box = h('div', { class: 'log-list', onscroll: function () { top = box.scrollTop; } });
    var draw = function () {
      var L = rows.filter(function (x) { return cat === 'all' || x.K.cat === cat; });
      LIFE.fill(box, L.map(function (x) { var c = G.cats.find(function (y) { return y[0] === x.K.cat; }), k = (x.r._rows || [x.r]).reduce(function (n, r) { return n + LIFE.photo.list(x.t, r.id, d.photos).length; }, 0);
        return LIFE.row({ dot: c[2], time: LIFE.hm(x.r.occurred_at), name: x.K.name(x.r), sub: [x.K.sub ? x.K.sub(x.r) : '', k ? k + ' 張照片' : '', G.mine(x.r) || x.t === 'watch_daily' ? '' : G.from(x.r) + ' 記的'].filter(Boolean).join('・'), right: x.K.right ? x.K.right(x.r) : '', pending: (x.r._rows || [x.r]).some(function (r) { return r._pending; }), onclick: function () { G.open(x.t, x.r); } }); }),
        !rows.length && !miss.length ? LIFE.empty(back ? '這一天沒有紀錄。' : '今天還沒有紀錄，從上面選一項開始。') : null, miss.length ? h('p', { class: 'log-miss' }, '讀不到：' + miss.join('、')) : null);
    };
    draw();
    var step = function (n, text, icon) { var b = LIFE.icBtn(icon, text, function () { back += n; cat = 'all'; top = 0; LIFE.refresh(); }); b.disabled = back + n < 0 || back + n > 31; return b; };
    return { box: box, el: h('section', { class: 'cd log-day' }, h('header', null, h('h2', null, back ? LIFE.dayName(date) + '的紀錄' : '今日紀錄'), h('div', { class: 'log-nv' }, step(1, '前一天', 'back'), step(-1, '後一天', 'chev'))),
      have.length > 1 ? LIFE.chips({ label: '依類別篩選', scroll: true, value: cat, options: [{ value: 'all', label: '全部', note: rows.length }].concat(have.map(function (c) { return { value: c[0], label: c[1], dot: c[2], note: rows.filter(function (x) { return x.K.cat === c[0]; }).length }; })), onchange: function (v) { cat = v; top = 0; draw(); box.scrollTop = 0; } }) : null, box) };
  }
  LIFE.page('home', { title: '今天', nav: '今天', icon: 'home', order: 10,
    get tables() { return got; }, /* 只交代讀成功過的：第一次就讀不到時，這一頁還是要畫出來，才能照樣記 */
    sub: function () { var d = LIFE.date(); return (+d.slice(5, 7)) + ' 月 ' + (+d.slice(8, 10)) + ' 日 週' + WD[new Date().getDay()]; },
    leave: function () { back = 0; cat = 'all'; top = 0; },
    render: async function (el) {
      var d = await load(), old = !!d.at && Date.now() - d.at > OLD, L = listing(d), g = LIFE.entryGrid();
      if (old && Date.now() - tried > OLD) { tried = Date.now(); old = false; setTimeout(function () { if (!document.querySelector('dialog[open]')) LIFE.refresh(true); }, 0); } /* 開著很久：自己重讀一次，讀不到才說是舊的 */
      g.prepend(h('button', { type: 'button', class: 'log-eat', 'data-entry': 'eat', onclick: function () { LIFE.go('eat'); } }, LIFE.icon('eat'), h('span', null, '吃飯節奏')));
      LIFE.put(el, [d.bad.length ? h('p', { class: 'log-bad' }, h('span', null, d.bad.length === ALL.length ? '讀不到「生活數據」。還是可以記，連上後會自己送。' : '有些資料讀不到，其他的照常。'), LIFE.btn('再讀一次', function () { LIFE.refresh(true); }, 's')) : old ? h('p', { class: 'log-bad m' }, h('span', null, '這是 ' + LIFE.hm(d.at) + ' 讀到的資料'), LIFE.btn('重新讀', function () { LIFE.refresh(true); }, 's')) : null, d.bad.includes('watch_daily') ? null : LIFE.watch.bar(newest(d)), tiles(d), h('section', { class: 'log-in', 'aria-label': '記一筆' }, g), L.el]);
      setTimeout(function () { L.box.scrollTop = top; LIFE.watch.sync(); }, 0); /* 先畫再抓手錶，不擋畫面；有新的會自己重畫 */
    } });

  /* ---------- 只在這裡看得到、沒有自己入口的紀錄 ---------- */
  G.kind('meal_pace', { cat: 'food', dot: 'a', label: '吃飯節奏', name: function () { return '吃飯節奏'; }, sub: function (r) { return r.bite_count + ' 口' + (r.pause_count ? '，暫停 ' + r.pause_count + ' 次' : '') + (r.is_ended_early ? '，提早結束' : ''); }, right: function (r) { return LIFE.fmt(r.total_min) + ' 分鐘'; },
    more: function (r) { return [['結束', r.ended_at && LIFE.hm(r.ended_at)], ['一共', G.unit(r.total_min, '分鐘')], ['暫停', r.pause_count ? r.pause_count + ' 次，' + (G.unit(r.paused_min, '分鐘') || '') : null], ['口數', G.unit(r.bite_count, '口')], ['吃完', r.finished_pct === null ? null : r.finished_pct + '%'], ['提早結束', r.is_ended_early ? '是' : null]]; },
    edit: function (r) { var note = LIFE.text({ label: '備註', value: r.note }), s = LIFE.sheet({ title: '更正：吃飯節奏', sub: '計時的數字是量出來的，只能改備註。吃了多少請到那一餐改；整筆不對就作廢。', body: LIFE.field('備註', note), foot: [LIFE.btn('存更正', function () { if (LIFE.save(function () { return LIFE.store.correct('meal_pace', r.id, { note: note.get() }); }, { say: '改好了', sheet: s })) tell(); }, 'p')] }); } });
  var METRIC = { weight: '體重', body_fat: '體脂率', waist: '腰圍', bp_systolic: '收縮壓', bp_diastolic: '舒張壓', pulse: '脈搏' }, mt = function (r) { return (METRIC[r.metric_code] || r.metric_code) + ' ' + LIFE.fmt(r.metric_value) + ' ' + r.unit; };
  G.bySession = function (rows) { var m = new Map(); rows.forEach(function (r) { var k = r.source + '|' + r.session_id; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return Array.from(m.values()).map(function (L) { return Object.assign({}, L[0], { _rows: L }); }); };
  G.kind('body_measurements', { cat: 'body', dot: 'r', label: '身體測量', group: G.bySession, name: function (r) { return (r._rows || [r]).map(mt).join('、'); } });
  G.kind('watch_daily', { group: LIFE.watch.oneADay, cat: 'watch', dot: 'g', label: '手錶每日數據', name: function (r) { return '睡眠 ' + LIFE.mins(r.sleep_min || 0); }, right: function (r) { return r.body_battery_latest === null ? '' : '電量 ' + r.body_battery_latest; },
    more: function (r) { return [['資料日期', LIFE.dayName(r.local_date)], ['睡眠分數', r.sleep_score === null ? null : r.sleep_score + '/100'], ['深睡', r.deep_sleep_min === null ? null : LIFE.mins(r.deep_sleep_min)], ['快速動眼', r.rem_sleep_min === null ? null : LIFE.mins(r.rem_sleep_min)], ['身體電量', r.body_battery_latest === null ? null : r.body_battery_latest + '/100（' + G.stamp(r.occurred_at) + '）'], ['當日最高電量', r.body_battery_high === null ? null : r.body_battery_high + '/100'], ['靜止心率', G.unit(r.resting_hr, '下／分')], ['昨晚平均心率變異', G.unit(r.hrv_last_night_avg, 'ms')], ['運動建議', r.readiness_level]]; } });
})(LIFE.h);
