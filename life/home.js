/* 首頁：3D 房間在 house/，這裡只放蓋在上面的提醒。今天的紀錄（#log）：每一項今天的數字、當天紀錄清單。各種紀錄共用的「看一筆、更正、作廢」也在這裡（LIFE.log），每種紀錄自己的寫法在 log-*.js。樣式放 log.css */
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

  /* 登記與更正用同一張表單：{ table, title, sub, edit:要更正的那筆, fields:[…], data() → 欄位, photo:可以附照片, say, paper:整張紙的樣子, bye() → 存好後演完一小段動作要幾毫秒，再收面板 } */
  G.form = function (o) {
    var when = LIFE.when(o.edit ? { value: new Date(o.edit.occurred_at) } : { label: '時刻' }), note = LIFE.text({ label: '備註', placeholder: '可以不寫', value: o.edit && o.edit.note }), pic = o.photo ? LIFE.photo.picker() : null;
    var done = false, s = LIFE.sheet({ title: (o.edit ? '更正：' : '') + o.title, paper: o.paper, sub: o.sub, body: [o.fields, pic ? LIFE.field(o.edit ? '加照片' : '照片', pic) : null, LIFE.field(o.whenLabel || '什麼時候', when), LIFE.field('備註', note)],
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
  var ALL = ['meals', 'meal_pace', 'supplements', 'supplement_schedule', 'supplement_logs', 'water_logs', 'body_feelings', 'body_measurements', 'stretches', 'naps', 'watch_daily', 'photos'].concat(LIFE.env.tables.expenses ? 'expenses' : []);
  var got = [], view = 'now', back = 0, cat = 'all', top = 0, tried = 0, OLD = 600000; /* got 讀成功過的表；back 往回看幾天；cat 篩選；top 清單捲到哪；view 手機一次看一種：now 今天的數字、all 一筆一筆；tried 上次自己重讀的時間 */
  /* 一次讀全部；有一張讀不到，就一張一張讀，讀得到的照樣看 */
  async function load() {
    var d = { bad: [] };
    try { d = Object.assign(await LIFE.store.read(ALL), d); }
    catch (e) { console.warn(e); await Promise.all(ALL.map(async function (t) { try { var r = await LIFE.store.read(t); d[t] = r[t]; d.at = Math.min(d.at || Infinity, r.at); } catch (x) { d.bad.push(t); d.why = x.message; } })); }
    got = ALL.filter(function (t) { return !d.bad.includes(t); }); return d;
  }
  var newest = function (d) { var today = LIFE.date(); return d.watch_daily.filter(function (r) { return r.local_date <= today; }).sort(function (a, b) { return a.local_date < b.local_date ? -1 : a.local_date > b.local_date ? 1 : Date.parse(a.occurred_at) - Date.parse(b.occurred_at); }).pop(); };
  /* 6 小時 55 分：數字大、單位小 */
  var hours = function (m) { return LIFE.mins(m).split(' ').map(function (x, i) { return i % 2 ? h('i', null, ' ' + x + ' ') : x; }); };
  LIFE.ICONS.bed = '<path d="M3.5 18.5v-12M3.5 15.500h17v3M20.500 15.500v-2.200a3 3 0 0 0-3-3H10v5.200"/><circle cx="6.800" cy="12" r="1.800"/>'; LIFE.ICONS.power = '<rect x="3.500" y="8" width="15" height="8.500" rx="2"/><path d="M20.800 11v2.500M6.500 11v2.500M9.700 11v2.500M12.900 11v2.500"/>';
  LIFE.ICONS.list = '<path d="M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01"/>';

  /* ---- 今天每一項的數字 ---- 每一項：{ tag 卡上的字, say 給螢幕閱讀器的話 }。沒有紀錄就只寫名稱，讀不到就寫讀不到，兩種不混在一起 */
  var small = function (t, wa) { return t ? h('small', { class: wa ? 'wa' : null }, t) : null; }, lost = function (name) { return { tag: [h('b', null, h('i', null, name), '讀不到')], wa: true, say: name + '現在讀不到' }; }, plain = function (name, say, none) { return { tag: [h('b', null, h('i', null, name), h('em', null, none || '還沒記'))], no: true, say: say }; };
  function facts(d) {
    var today = LIFE.date(), F = {}, no = function () { return Array.prototype.some.call(arguments, function (t) { return d.bad.includes(t); }); }, day = function (t) { return d[t].filter(function (r) { return r.local_date === today; }).sort(function (a, b) { return Date.parse(a.occurred_at) - Date.parse(b.occurred_at); }); };
    /* 睡眠寫在牆上、身體電量是盆栽。都附上這是哪一天、幾點的資料 */
    var w = no('watch_daily') ? null : newest(d), old = w && w.local_date !== today, go = w ? function () { G.open('watch_daily', w); } : null;
    if (no('watch_daily')) { F.sleep = { top: '睡眠', big: '—', foot: '讀不到', wa: true }; F.battery = lost('身體電量'); }
    else if (!w) { F.sleep = { top: '睡眠', big: '—', foot: '還沒有手錶資料' }; F.battery = { tag: [h('b', null, h('i', null, '身體電量'), '—'), small('還沒有手錶資料')], no: true, say: '身體電量，還沒有手錶資料' }; }
    else {
      F.sleep = { top: old ? '睡眠（' + LIFE.dayName(w.local_date) + '）' : '昨晚睡眠', big: w.sleep_min === null ? '—' : hours(w.sleep_min), foot: old ? '今天的還沒進來' : w.sleep_score === null ? '沒有睡眠分數' : '睡眠分數 ' + w.sleep_score + '/100', wa: old, go: go };
      var v = w.body_battery_latest, at = G.stamp(w.occurred_at) + ' 的資料'; F.battery = { wa: old, tag: [h('b', null, h('i', null, '身體電量'), v === null ? '—' : v + '/100'), small(at, old)], say: '身體電量 ' + (v === null ? '沒有數字' : v + '/100') + '，' + at, go: go };
    }
    if (no('meals')) F.meal = lost('餐點');
    else { var M = day('meals'), m = LIFE.rules.dayTotal(M), last = M[M.length - 1], num = function (v, least, u) { return v === null ? null : (least ? '至少 ' : '') + LIFE.fmt(v) + ' ' + u; };
      if (!M.length) F.meal = plain('餐點', '記餐點，今天還沒記');
      else { var kcal = m.energy === null ? '熱量都還沒填' : LIFE.fmt(m.energy) + ' 大卡' + (m.energyAtLeast ? '以上' : ''), pro = '蛋白質 ' + (num(m.protein, m.proteinAtLeast, 'g') || '還沒填'); F.meal = { tag: [h('b', null, h('i', null, m.count + ' 餐'), kcal), small(pro)], say: '記餐點。今天 ' + m.count + ' 餐，' + kcal + '，' + pro + '。最近一餐 ' + LIFE.hm(last.occurred_at) + ' ' + (last.title || '沒有標題') }; } }
    if (no('water_logs')) F.water = lost('喝水');
    else { var W = day('water_logs'), cc = W.reduce(function (n, r) { return n + (r.amount_ml || 0); }, 0); F.water = W.length ? { tag: [h('b', null, h('i', null, '喝水'), LIFE.fmt(cc) + ' cc'), small(W.length + ' 次')], say: '記喝水。今天 ' + LIFE.fmt(cc) + ' cc，' + W.length + ' 次' } : plain('喝水', '記喝水，今天還沒記'); }
    if (no('supplements', 'supplement_schedule', 'supplement_logs')) F.supp = lost('保健品');
    else { var L = LIFE.rules.dayDoses(today, d.supplements, d.supplement_schedule, d.supplement_logs), ate = L.filter(function (x) { return x.log; }).length, late = L.filter(function (x) { return x.late; }).length, next = L.find(function (x) { return !x.log; }), foot = !L.length ? '清單是空的' : late ? late + ' 次過了時刻還沒吃' : next ? '下一次 ' + LIFE.hm(next.at) : '今天的都吃了';
      F.supp = { wa: late > 0, tag: [h('b', null, h('i', null, '保健品'), L.length ? ate + '/' + L.length + ' 次' : '—'), small(foot, late > 0)], say: '記保健品。' + (L.length ? '今天吃了 ' + ate + '/' + L.length + ' 次，' : '') + foot }; }
    if (no('body_feelings')) F.body = lost('身體感覺');
    else { var by = new Map(); day('body_feelings').forEach(function (r) { by.delete(r.body_part); by.set(r.body_part, r); }); var B = Array.from(by.values()).reverse(); 
      F.body = B.length ? { tag: [h('b', null, h('i', null, B[0].body_part), '強度 ' + B[0].intensity, B.length > 1 ? h('small', null, '，共 ' + B.length + ' 處') : null)], say: '記身體感覺。今天記過：' + B.map(function (r) { return r.body_part + ' ' + r.feeling + ' 強度 ' + r.intensity; }).join('、') } : plain('身體感覺', '記身體感覺，今天還沒記'); }
    if (no('stretches')) F.stretch = lost('伸展');
    else { var T = G.bySession(day('stretches')); F.stretch = T.length ? { tag: [h('b', null, h('i', null, '伸展'), T.length + ' 次')], say: '記伸展。今天 ' + T.length + ' 次' } : plain('伸展', '記伸展，今天還沒做', '還沒做'); }
    if (no('naps')) F.nap = lost('午休');
    else { var N = day('naps'), sum = N.reduce(function (n, r) { return n + (r.duration_min || 0); }, 0), slept = sum ? LIFE.mins(sum) : '還沒記幾點醒'; F.nap = N.length ? { tag: [h('b', null, h('i', null, '午休'), slept)], say: '記午休。今天' + (sum ? '睡了 ' : '') + slept } : plain('午休', '記午休，今天還沒睡', '還沒睡'); }
    /* 花費由 LIFE.money 給；讀不到就只寫「花費」，不寫數字 */
    var Y = LIFE.money || {}, get = function (k) { try { var x = Y[k] && Y[k](); return x && typeof x.total === 'number' ? x : null; } catch (e) { console.warn(e); return null; } }, say = function (n) { return Y.say ? Y.say(n) : LIFE.fmt(n) + ' 元'; }, spent = get('today'), month = get('month'), far = spent && spent.other ? spent.other.reduce(function (n, x) { return n + x.count; }, 0) : 0, mon = month && month.count ? '本月 ' + say(month.total) : '';
    if (no('expenses')) F.money = lost('花費'); else F.money = spent && (spent.count || far) ? { tag: [h('b', null, h('i', null, '今天花'), say(spent.total)), small(far ? '另有外幣 ' + far + ' 筆' : mon)], say: '花費。今天花了 ' + say(spent.total) + '，' + spent.count + ' 筆' + (far ? '，另有外幣 ' + far + ' 筆' : '') + (mon ? '；' + mon : '') } : { tag: [h('b', null, h('i', null, '花費'), spent ? h('em', null, '今天還沒花') : null), small(mon)], no: true, say: '記花費' + (spent ? '，今天還沒記' : '') + (mon ? '；' + mon : '') };
    return F;
  }
  /* 進行中的事：吃飯、午休。蓋過平常的名稱，按下去就回到那裡 */
  var doing = function () {
    var out = {}, E = LIFE.eat, s = E && E.now, k = LIFE.keep('nap');
    if (s) { out.meal = { b: s.end ? E.called(s.start, s.type) + '還沒記下' : E.pausedNow(s) ? '吃飯暫停中' : '正在吃飯', small: s.end ? '按這裡接著記' : E.ate(s), go: function () { LIFE.go('eat'); } }; }
    if (k) out.nap = { b: k.ended ? '午休還沒存好' : Date.now() < k.until ? '午休中' : '午休還沒記幾點醒', small: k.ended ? '按這裡再試' : Date.now() < k.until ? LIFE.hm(k.until) + ' 叫你' : '按這裡補', go: function () { LIFE.open('nap'); } };
    return out;
  };
  /* 今天的數字：每一項一列，按了就能記；睡眠與身體電量按了看手錶。吃飯是下面那顆大的 */
  function board(d) {
    var F = facts(d), nodes = {}, eat = h('button', { type: 'button', class: 'b p pa-go day-eat', 'data-entry': 'eat', onclick: function () { LIFE.go('eat'); } }), sl = F.sleep, bt = F.battery, KEYS = ['meal', 'money', 'supp', 'water', 'body', 'stretch', 'nap'];
    var card = function (k, f, on) { return [LIFE.icon(k), on ? [h('b', null, on.b), h('small', null, on.small)] : f.tag]; }, cls = function (f, on) { return 'day-c' + (on ? ' on' : f.wa ? ' wa' : f.no ? ' no' : ''); };
    var grid = h('div', { class: 'day-g' }, h('button', { type: 'button', class: 'day-c day-sleep' + (sl.wa ? ' wa' : ''), 'data-tile': 'sleep', disabled: !sl.go, onclick: sl.go }, LIFE.icon('bed'), h('b', null, h('i', null, sl.top), h('span', null, sl.big)), h('small', null, sl.foot)),
      h('button', { type: 'button', class: cls(bt), 'data-tile': 'battery', disabled: !bt.go, 'aria-label': bt.go ? bt.say : null, onclick: bt.go }, LIFE.icon('power'), bt.tag),
      KEYS.map(function (k) { return nodes[k] = h('button', { type: 'button', 'data-tile': k === 'meal' ? 'food' : k, 'data-entry': k, onclick: function () { var on = doing()[k]; if (on) on.go(); else LIFE.open(k); } }); }));
    var tick = function () {
      var on = doing(), m = on.meal, key = m ? m.b + m.small : '-';
      KEYS.forEach(function (k) { var o = on[k], q = o ? o.b + o.small : ''; if (nodes[k].dataset.on === q) return; nodes[k].dataset.on = q; nodes[k].className = cls(F[k], o); nodes[k].setAttribute('aria-label', o ? o.b + '，' + o.small : F[k].say); LIFE.fill(nodes[k], card(k, F[k], o)); });
      if (eat.dataset.on !== key) { eat.dataset.on = key; eat.classList.toggle('on', !!m); LIFE.fill(eat, LIFE.icon('eat'), h('span', null, m ? '回到用餐' : '吃飯節奏', m ? h('small', null, m.small) : null)); }
    };
    tick(); return { el: grid, eat: eat, tick: tick };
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
        !rows.length && !miss.length ? LIFE.empty(back ? '這一天沒有紀錄。' : '今天還沒有紀錄，點任何一項今天的數字就能記。') : null, miss.length ? h('p', { class: 'log-miss' }, '讀不到：' + miss.join('、')) : null);
    };
    draw();
    var step = function (n, text, icon) { var b = LIFE.icBtn(icon, text, function () { back += n; cat = 'all'; top = 0; LIFE.refresh(); }); b.disabled = back + n < 0 || back + n > 31; return b; };
    return { box: box, rows: rows, today: !back, el: h('section', { class: 'cd log-day', 'aria-label': '紀錄' }, h('header', null, h('h2', null, back ? LIFE.dayName(date) + '的紀錄' : '今日紀錄'), h('div', { class: 'log-nv' }, step(1, '前一天', 'back'), step(-1, '後一天', 'chev'))),
      have.length > 1 ? LIFE.chips({ label: '依類別篩選', scroll: true, value: cat, options: [{ value: 'all', label: '全部', note: rows.length }].concat(have.map(function (c) { return { value: c[0], label: c[1], dot: c[2], note: rows.filter(function (x) { return x.K.cat === c[0]; }).length }; })), onchange: function (v) { cat = v; top = 0; draw(); box.scrollTop = 0; } }) : null, box) };
  }
  /* 房間裡的手錶：打開最新一筆；還沒接上或今天的還沒進來，先說怎麼補 */
  G.watch = async function () {
    var L; try { L = (await LIFE.store.read('watch_daily')).watch_daily; } catch (e) { LIFE.toast('現在讀不到手錶數據', { bad: true }); return; }
    var w = newest({ watch_daily: L }); if (w) G.open('watch_daily', w); else LIFE.watch.help(null);
  };

  /* 首頁：房間自己畫（house/）。這一頁是透明的，只放還沒送出的提醒；桌邊那幾句由 today.js 算 */
  LIFE.page('home', { title: '房間', nav: '房間', icon: 'home', order: 10, bare: true, get tables() { return LIFE.today.tables(); },
    render: function (el) { LIFE.put(el, h('div', { class: 'r', id: 'pill' })); LIFE.watch.sync(); LIFE.today.update(); } });

  /* 今天的紀錄 */
  var beat = null, here = function () { return document.querySelector('#main .pg-log'); };
  document.addEventListener('life-nap', function () { if (beat) beat(); }); setInterval(function () { if (beat && here()) beat(); }, 5000);
  LIFE.page('log', { paper: true, title: '今天的紀錄', nav: '紀錄', icon: 'list', order: 30,
    get tables() { return got; }, /* 只交代讀成功過的：第一次就讀不到時，這一頁還是要畫出來，才能照樣記 */
    head: function () { var date = LIFE.date(); return { title: '今天的紀錄', sub: (+date.slice(5, 7)) + ' 月 ' + (+date.slice(8, 10)) + ' 日 週' + WD[new Date().getDay()] }; },
    leave: function () { back = 0; cat = 'all'; top = 0; beat = null; view = 'now'; },
    render: async function (el) {
      var d = await load(), old = !!d.at && Date.now() - d.at > OLD, L = listing(d), w = d.bad.includes('watch_daily') ? null : LIFE.watch.bar(newest(d)), B = board(d);
      if (old && Date.now() - tried > OLD) { tried = Date.now(); old = false; setTimeout(function () { if (!document.querySelector('dialog[open]')) LIFE.refresh(true); }, 0); } /* 開著很久：自己重讀一次，讀不到才說是舊的 */
      /* 手機一次看一種；寬的畫面兩種並排 */
      var day = h('div', { class: 'day', 'data-view': view }, B.el, L.el), pick = LIFE.seg({ label: '怎麼看', value: view, options: [{ value: 'now', label: '今天' }, { value: 'all', label: '一筆一筆' }], onchange: function (v) { view = v; day.dataset.view = v; if (v === 'all') L.box.scrollTop = top; } }); pick.el.classList.add('day-v');
      LIFE.pa.put(el, [pick, d.bad.length ? h('p', { class: 'log-bad' }, h('span', null, d.bad.length === ALL.length ? '讀不到「生活數據」。還是可以記，連上後會自己送。' : '有些資料讀不到，其他的照常。'), LIFE.btn('再讀一次', function () { LIFE.refresh(true); }, 's')) : old ? h('p', { class: 'log-bad m' }, h('span', null, '這是 ' + LIFE.hm(d.at) + ' 讀到的資料'), LIFE.btn('重新讀', function () { LIFE.refresh(true); }, 's')) : null, w,
        day], LIFE.pa.foot(B.eat));
      setTimeout(function () { if (!el.isConnected) return; L.box.scrollTop = top; beat = B.tick; LIFE.watch.sync(); }, 0); /* 先畫再抓手錶，不擋畫面；有新的會自己重畫 */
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
