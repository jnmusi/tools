/* 首頁：一個房間，東西就是入口，也是今天的樣子（圖怎麼擺在 home-room.js）；當天紀錄清單。各種紀錄共用的「看一筆、更正、作廢」也在這裡（LIFE.log），每種紀錄自己的寫法在 log-*.js。樣式放 log.css */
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
  var ALL = ['meals', 'meal_pace', 'supplements', 'supplement_schedule', 'supplement_logs', 'water_logs', 'body_feelings', 'body_measurements', 'stretches', 'naps', 'watch_daily', 'photos'].concat(LIFE.env.tables.expenses ? 'expenses' : []);
  var got = [], back = 0, cat = 'all', top = 0, tried = 0, OLD = 600000, slide; /* got 讀成功過的表；back 往回看幾天；cat 篩選；top 清單捲到哪；tried 上次自己重讀的時間 */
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
  LIFE.ICONS.eye = '<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.600"/>';

  /* ---- 房間裡每樣東西的樣子與名稱 ---- 每一項：{ tag 名稱卡的字, say 給螢幕閱讀器的話, 其他給 LIFE.room.paint }。沒有紀錄就只寫名稱，讀不到就寫讀不到，兩種不混在一起 */
  /* 最近一餐是什麼：看標題裡最前面的那個字眼；看不出來就是蓋著的碗，不亂猜 */
  var DISH = { salad: /沙拉|生菜|青菜/, bread: /麵包|吐司|三明治|漢堡|貝果|蛋餅|饅頭|包子|捲餅|可頌/, sweet: /餅乾|蛋糕|點心|甜|巧克力|布丁|鬆餅|冰淇淋|剉冰/, noodle: /麵(?!包|線糊)|米粉|河粉|冬粉|烏龍(?!茶)|粿條/, oat: /燕麥|優格|麥片|穀/, rice: /飯|便當|丼|壽司/, soup: /湯|鍋|粥|羹|麵線糊/, fruit: /水果|蘋果|香蕉|芭樂|橘|葡萄|莓/, drink: /咖啡|茶(?!葉)|拿鐵|牛奶|豆漿|果汁/ };
  G.dish = function (title) { var best = 'lid', at = Infinity; Object.keys(DISH).forEach(function (k) { var m = DISH[k].exec(title || ''); if (m && m.index < at) { at = m.index; best = k; } }); return best; };
  /* 喝越多水面越高，但永遠不會滿：沒有設定目標，滿了會像是達標。每多喝一杯，升得比上一杯少一點 */
  G.waterLevel = function (cc) { return cc > 0 ? Math.max(1, Math.min(10, Math.ceil((1 - Math.exp(-cc / 1100)) * 11))) : 0; };
  var small = function (t, wa) { return t ? h('small', { class: wa ? 'wa' : null }, t) : null; }, lost = function (name) { return { tag: [h('b', null, h('i', null, name), '讀不到')], wa: true, say: name + '現在讀不到' }; }, plain = function (name, say) { return { tag: [name], no: true, say: say }; };
  function facts(d) {
    var today = LIFE.date(), F = {}, no = function () { return Array.prototype.some.call(arguments, function (t) { return d.bad.includes(t); }); }, day = function (t) { return d[t].filter(function (r) { return r.local_date === today; }).sort(function (a, b) { return Date.parse(a.occurred_at) - Date.parse(b.occurred_at); }); };
    /* 睡眠寫在牆上、身體電量是盆栽。都附上這是哪一天、幾點的資料 */
    var w = no('watch_daily') ? null : newest(d), old = w && w.local_date !== today, go = w ? function () { G.open('watch_daily', w); } : null;
    if (no('watch_daily')) { F.sleep = { top: '睡眠', big: '—', foot: '讀不到', wa: true }; F.battery = lost('身體電量'); }
    else if (!w) { F.sleep = { top: '睡眠', big: '—', foot: '還沒有手錶資料' }; F.battery = { tag: [h('b', null, h('i', null, '身體電量'), '—'), small('還沒有手錶資料')], no: true, say: '身體電量，還沒有手錶資料' }; }
    else {
      F.sleep = { top: old ? '睡眠（' + LIFE.dayName(w.local_date) + '）' : '昨晚睡眠', big: w.sleep_min === null ? '—' : hours(w.sleep_min), foot: old ? '今天的還沒進來' : w.sleep_score === null ? '沒有睡眠分數' : '睡眠分數 ' + w.sleep_score + '/100', wa: old, go: go };
      var v = w.body_battery_latest, at = G.stamp(w.occurred_at) + ' 的資料'; F.battery = { wa: old, /* 舊的資料：不管那天多好，都只畫小小一株；收起名稱時日期也留著 */ plant: v === null ? 0 : Math.max(1, Math.min(old ? 2 : 5, Math.ceil(v / 20))), tag: [h('b', null, h('i', null, '身體電量'), v === null ? '—' : v + '/100'), small(at, old)], say: '身體電量 ' + (v === null ? '沒有數字' : v + '/100') + '，' + at, go: go };
    }
    if (no('meals')) F.meal = lost('餐點');
    else { var M = day('meals'), m = LIFE.rules.dayTotal(M), last = M[M.length - 1], num = function (v, least, u) { return v === null ? null : (least ? '至少 ' : '') + LIFE.fmt(v) + ' ' + u; };
      if (!M.length) F.meal = plain('餐點', '記餐點，今天還沒記');
      else { var kcal = m.energy === null ? '熱量都還沒填' : LIFE.fmt(m.energy) + ' 大卡' + (m.energyAtLeast ? '以上' : ''), pro = '蛋白質 ' + (num(m.protein, m.proteinAtLeast, 'g') || '還沒填'); F.meal = { meal: G.dish(last.title), plates: Math.min(4, M.length - 1), tag: [h('b', null, h('i', null, m.count + ' 餐'), kcal), small(pro)], say: '記餐點。今天 ' + m.count + ' 餐，' + kcal + '，' + pro + '。最近一餐 ' + LIFE.hm(last.occurred_at) + ' ' + (last.title || '沒有標題') }; } }
    if (no('water_logs')) F.water = lost('喝水');
    else { var W = day('water_logs'), cc = W.reduce(function (n, r) { return n + (r.amount_ml || 0); }, 0); F.water = W.length ? { water: G.waterLevel(cc), tag: [h('b', null, LIFE.fmt(cc) + ' cc'), small(W.length + ' 次')], say: '記喝水。今天 ' + LIFE.fmt(cc) + ' cc，' + W.length + ' 次' } : plain('喝水', '記喝水，今天還沒記'); }
    if (no('supplements', 'supplement_schedule', 'supplement_logs')) F.supp = lost('保健品');
    else { var L = LIFE.rules.dayDoses(today, d.supplements, d.supplement_schedule, d.supplement_logs), ate = L.filter(function (x) { return x.log; }).length, late = L.filter(function (x) { return x.late; }).length, next = L.find(function (x) { return !x.log; }), foot = !L.length ? '清單是空的' : late ? late + ' 次過了時刻還沒吃' : next ? '下一次 ' + LIFE.hm(next.at) : '今天的都吃了';
      F.supp = { supp: L.map(function (x) { return x.log ? 'ok' : x.late ? 'late' : ''; }), wa: late > 0, tag: [h('b', null, h('i', null, '保健品'), L.length ? ate + '/' + L.length + ' 次' : '—'), small(foot, late > 0)], say: '記保健品。' + (L.length ? '今天吃了 ' + ate + '/' + L.length + ' 次，' : '') + foot }; }
    if (no('body_feelings')) F.body = lost('身體感覺');
    else { var by = new Map(); day('body_feelings').forEach(function (r) { by.delete(r.body_part); by.set(r.body_part, r); }); var B = Array.from(by.values()).reverse(), top = LIFE.cfg('body.intensity_max') || 10, marks = [];
      B.forEach(function (r) { var c = r.body_part_code && LIFE.cfg('body.part_spot', r.body_part_code); LIFE.room.spots(c, r.body_part).forEach(function (s) { if (r.intensity > 0) marks.push({ spot: s, level: r.intensity / top }); }); });
      F.body = B.length ? { body: { marks: marks }, tag: [h('b', null, h('i', null, B[0].body_part), '強度 ' + B[0].intensity, B.length > 1 ? h('small', null, '，共 ' + B.length + ' 處') : null)], say: '記身體感覺。今天記過：' + B.map(function (r) { return r.body_part + ' ' + r.feeling + ' 強度 ' + r.intensity; }).join('、') } : plain('身體感覺', '記身體感覺，今天還沒記'); }
    if (no('stretches')) F.stretch = lost('伸展');
    else { var T = G.bySession(day('stretches')); F.stretch = T.length ? { mat: true, tag: [h('b', null, h('i', null, '伸展'), T.length + ' 次')], say: '記伸展。今天 ' + T.length + ' 次' } : plain('伸展', '記伸展，今天還沒做'); }
    if (no('naps')) F.nap = lost('午休');
    else { var N = day('naps'), sum = N.reduce(function (n, r) { return n + (r.duration_min || 0); }, 0), slept = sum ? LIFE.mins(sum) : '還沒記幾點醒'; F.nap = N.length ? { nap: true, tag: [h('b', null, h('i', null, '午休'), slept)], say: '記午休。今天' + (sum ? '睡了 ' : '') + slept } : plain('午休', '記午休，今天還沒睡'); }
    /* 花費由 LIFE.money 給；讀不到就只寫「花費」，不寫數字 */
    var Y = LIFE.money || {}, get = function (k) { try { var x = Y[k] && Y[k](); return x && typeof x.total === 'number' ? x : null; } catch (e) { console.warn(e); return null; } }, say = function (n) { return Y.say ? Y.say(n) : LIFE.fmt(n) + ' 元'; }, spent = get('today'), month = get('month'), far = spent && spent.other ? spent.other.reduce(function (n, x) { return n + x.count; }, 0) : 0, mon = month && month.count ? '本月 ' + say(month.total) : '';
    F.money = spent && (spent.count || far) ? { money: Math.min(3, spent.count + far), tag: [h('b', null, h('i', null, '今天花'), say(spent.total)), small(far ? '另有外幣 ' + far + ' 筆' : mon)], say: '花費。今天花了 ' + say(spent.total) + '，' + spent.count + ' 筆' + (far ? '，另有外幣 ' + far + ' 筆' : '') + (mon ? '；' + mon : '') } : { tag: mon ? [h('b', null, h('i', null, '花費')), small(mon)] : ['花費'], no: true, say: '記花費' + (spent ? '，今天還沒記' : '') + (mon ? '；' + mon : '') };
    F.money.off = !LIFE.entries.some(function (e) { return e.id === 'money'; }); /* 沒有花費這個入口時，錢包只是擺著 */
    return F;
  }
  /* 進行中的事：吃飯、午休。蓋過平常的名稱，按下去就回到那裡 */
  var doing = function () {
    var out = {}, E = LIFE.eat, s = E && E.now, k = LIFE.keep('nap'), left;
    if (s) { left = s.end ? 0 : Math.ceil(E.at(s, Date.now()).remain / 60000); out.meal = { b: s.end ? '這一餐還沒記下' : E.pausedNow(s) ? '吃飯暫停中' : '正在吃飯', small: s.end ? '按這裡接著記' : left > 0 ? '還剩 ' + left + ' 分鐘' : '預計的時間到了', go: function () { LIFE.go('eat'); } }; }
    if (k) out.nap = { b: k.ended ? '午休還沒存好' : Date.now() < k.until ? '午休中' : '午休還沒記幾點醒', small: k.ended ? '按這裡再試' : Date.now() < k.until ? LIFE.hm(k.until) + ' 叫你' : '按這裡補', go: function () { LIFE.open('nap'); } };
    return out;
  };
  var seen = null, seenDay = '', open = false, names = function () { return LIFE.keep('room-names') !== false; };
  /* 房間上面那一層：每樣東西一顆看不見框的按鈕，名稱卡在旁邊 */
  function objects(d, rows) {
    var F = facts(d), nodes = {}, eat = h('button', { type: 'button', class: 'room-eat', 'data-entry': 'eat', onclick: function () { LIFE.go('eat'); } }), ui = h('div', { class: 'room-ui' }), P = LIFE.room.AT[LIFE.room.lay()];
    var pos = function (k) { var a = P[k]; return '--x:' + a[2] + ';--y:' + a[3] + ';--wd:' + a[4] + ';--ht:' + a[5] + ';--tx:' + (a[0] - a[2]) + ';--ty:' + (a[1] - a[3]); };
    var label = function (k, f, on) { return h('span', { class: 'room-tag' + (on ? ' on' : f.wa ? ' wa' : f.no ? ' no' : ''), 'data-tile': { battery: 'battery', meal: 'food' }[k] || k }, on ? [h('b', null, on.b), h('small', null, on.small)] : f.tag); };
    var sl = F.sleep, wall = h(sl.go ? 'button' : 'div', { type: sl.go ? 'button' : null, class: 'room-sleep', 'data-tile': 'sleep', style: '--x:' + P.sleep[0] + ';--y:' + P.sleep[1], onclick: sl.go }, h('span', null, sl.top), h('b', null, sl.big), h('small', null, sl.foot));
    ui.append(wall); var bt = F.battery; ui.append(nodes.battery = h(bt.go ? 'button' : 'div', { type: bt.go ? 'button' : null, 'data-x': 'battery', style: pos('battery'), 'aria-label': bt.go ? bt.say : null, onclick: bt.go }, label('battery', bt)));
    ['meal', 'money', 'supp', 'water', 'body', 'stretch', 'nap'].forEach(function (k) { var f = F[k]; ui.append(nodes[k] = f.off ? h('div', { 'data-x': k, style: pos(k) }) : h('button', { type: 'button', 'data-x': k, 'data-entry': k, style: pos(k), onclick: function () { var on = doing()[k]; if (on) on.go(); else LIFE.open(k); } })); });
    if (sl.go) ui.append(h('button', { type: 'button', 'data-x': 'watch', style: pos('watch'), 'aria-label': '看手錶數據', onclick: sl.go }));
    var tick = function () { var on = doing(), was = ''; ['meal', 'money', 'supp', 'water', 'body', 'stretch', 'nap'].forEach(function (k) { if (F[k].off) return; var o = on[k], key = o ? o.b + o.small : ''; if (nodes[k].dataset.on === key) return; was = 1; nodes[k].dataset.on = key; nodes[k].setAttribute('aria-label', o ? o.b + '，' + o.small : F[k].say); LIFE.fill(nodes[k], label(k, F[k], o)); });
      var m = on.meal, key = m ? m.b + m.small : '-'; if (eat.dataset.on !== key) { eat.dataset.on = key; eat.classList.toggle('on', !!m); LIFE.fill(eat, LIFE.icon('eat'), h('span', null, m ? '回到用餐' : '吃飯節奏', m ? h('small', null, m.small) : null)); } if (was && ui.isConnected) LIFE.room.tidy(); };
    tick();
    var S = { plant: bt.plant || 0, meal: F.meal.meal || null, plates: F.meal.plates || 0, water: F.water.water || 0, supp: F.supp.supp || [], body: F.body.body || null, mat: !!F.stretch.mat, nap: !!F.nap.nap || !!doing().nap, money: F.money.money || 0 };
    var last = rows[0], more = h('button', { type: 'button', class: 'room-more', 'data-list': '', 'aria-expanded': String(open) }, h('b', null, rows.length ? '今天 ' + rows.length + ' 筆紀錄' : d.bad.length ? '今天的紀錄' : '今天還沒有紀錄'), h('span', null, last ? LIFE.hm(last.r.occurred_at) + ' ' + last.K.name(last.r) : d.bad.length ? '有些讀不到' : '點房間裡的東西就能記'));
    return { ui: ui, eat: eat, more: more, state: S, tick: tick };
  }
  /* 哪些東西和上次不一樣：動一下讓人看到 */
  var changed = function (S) { var m = { plant: 'battery', meal: 'meal', plates: 'meal', water: 'water', supp: 'supp', body: 'body', mat: 'stretch', nap: 'nap', money: 'money' }, out = [], day = LIFE.date(); if (seen && seenDay === day) Object.keys(m).forEach(function (k) { if (JSON.stringify(S[k]) !== JSON.stringify(seen[k]) && !out.includes(m[k])) out.push(m[k]); }); seen = S; seenDay = day; return out; };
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
        !rows.length && !miss.length ? LIFE.empty(back ? '這一天沒有紀錄。' : '今天還沒有紀錄，點房間裡的東西開始。') : null, miss.length ? h('p', { class: 'log-miss' }, '讀不到：' + miss.join('、')) : null);
    };
    draw();
    var step = function (n, text, icon) { var b = LIFE.icBtn(icon, text, function () { back += n; cat = 'all'; top = 0; LIFE.refresh(); }); b.disabled = back + n < 0 || back + n > 31; return b; };
    return { box: box, rows: rows, today: !back, el: h('section', { class: 'cd log-day', 'aria-label': '紀錄' }, h('header', null, h('h2', null, back ? LIFE.dayName(date) + '的紀錄' : '今日紀錄'), h('div', { class: 'log-nv' }, step(1, '前一天', 'back'), step(-1, '後一天', 'chev')), h('button', { type: 'button', class: 'ic room-shut', 'aria-label': '回到房間', onclick: function () { slide(false); } }, LIFE.icon('x'))),
      have.length > 1 ? LIFE.chips({ label: '依類別篩選', scroll: true, value: cat, options: [{ value: 'all', label: '全部', note: rows.length }].concat(have.map(function (c) { return { value: c[0], label: c[1], dot: c[2], note: rows.filter(function (x) { return x.K.cat === c[0]; }).length }; })), onchange: function (v) { cat = v; top = 0; draw(); box.scrollTop = 0; } }) : null, box) };
  }
  /* 手機的紀錄清單：從下面拉上來蓋住房間；橫向平板與電腦一直攤在右邊 */
  slide = function (on) { var pg = document.querySelector('#main .pg-home'); open = on; if (!pg) return; pg.classList.toggle('list', on); pg.classList.toggle('fresh', on); shade(pg); var to = pg.querySelector(on ? '.room-shut' : '[data-list]'); if (to) to.focus({ preventScroll: true }); if (!on && back) { back = 0; cat = 'all'; top = 0; LIFE.refresh(); } };
  var shade = function (pg) { var on = open && !LIFE.room.wide(); ['.room-ui', '.room-top', '.room-dock'].forEach(function (s) { var e = pg.querySelector(s); if (e) e.inert = on; }); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open && !LIFE.room.wide() && !document.querySelector('dialog[open]') && document.querySelector('#main .pg-home')) slide(false); });
  /* 房間可以用的範圍：扣掉上面的標題與提醒、下面的兩顆按鈕（手機）或右邊的清單（橫向） */
  LIFE.room.area(function () {
    var pg = document.querySelector('#main .pg-home'); if (!pg || !pg.offsetHeight) return { left: 0, right: innerWidth, top: 60, bottom: innerHeight - 160 };
    var a = pg.getBoundingClientRect(), t = pg.querySelector('.room-top').getBoundingClientRect(), k = pg.querySelector(LIFE.room.wide() ? '.log-day' : '.room-dock').getBoundingClientRect(); return LIFE.room.wide() ? { left: a.left + 6, right: k.left - 10, top: t.bottom, bottom: a.bottom - 8 } : { left: a.left, right: a.right, top: t.bottom + 2, bottom: k.top - 6 };
  });
  var beat = null, sizes = new ResizeObserver(function () { LIFE.room.fit(); });
  document.addEventListener('life-room', function () { if (document.querySelector('#main .pg-home') && !document.querySelector('dialog[open]')) LIFE.refresh(); });
  document.addEventListener('life-nap', function () { if (beat) beat(); }); setInterval(function () { if (beat && document.querySelector('#main .pg-home')) beat(); }, 5000);
  LIFE.page('home', { title: '今天', nav: '今天', icon: 'home', order: 10, bare: true, /* 標題自己畫在牆上 */
    get tables() { return got; }, /* 只交代讀成功過的：第一次就讀不到時，這一頁還是要畫出來，才能照樣記 */
    leave: function () { back = 0; cat = 'all'; top = 0; open = false; beat = null; sizes.disconnect(); delete document.body.dataset.tone; },
    render: async function (el) {
      var main = document.getElementById('main'); if (!main.firstChild) { LIFE.room.paint({}); main.append(LIFE.room.back); } /* 資料還在讀：先有房間，不先說有沒有紀錄 */
      var d = await load(), old = !!d.at && Date.now() - d.at > OLD, L = listing(d), w = d.bad.includes('watch_daily') ? null : LIFE.watch.bar(newest(d)), date = LIFE.date();
      if (old && Date.now() - tried > OLD) { tried = Date.now(); old = false; setTimeout(function () { if (!document.querySelector('dialog[open]')) LIFE.refresh(true); }, 0); } /* 開著很久：自己重讀一次，讀不到才說是舊的 */
      var O = objects(d, L.today ? L.rows : (function () { var b = back, c = cat, r; back = 0; r = listing(d).rows; back = b; cat = c; return r; })());
      var eye = h('button', { type: 'button', class: 'room-eye', 'aria-label': '顯示名稱', 'aria-pressed': String(names()), title: '物件旁邊的名稱', onclick: function () { var on = !names(); LIFE.keep('room-names', on); eye.setAttribute('aria-pressed', String(on)); el.classList.toggle('quiet', !on); LIFE.toast(on ? '名稱打開了' : '名稱收起來了，過了時刻的和進行中的還是會出現'); } }, LIFE.icon('eye'));
      O.more.addEventListener('click', function () { slide(true); });
      LIFE.put(el, [LIFE.room.back, h('div', { class: 'room-top' }, h('header', { class: 'room-hd' }, h('div', { class: 'dt' }, h('h1', null, '今天'), h('p', { id: 'sub' }, (+date.slice(5, 7)) + ' 月 ' + (+date.slice(8, 10)) + ' 日 週' + WD[new Date().getDay()])), h('div', { class: 'r', id: 'pill' }), eye),
        d.bad.length ? h('p', { class: 'log-bad' }, h('span', null, d.bad.length === ALL.length ? '讀不到「生活數據」。還是可以記，連上後會自己送。' : '有些資料讀不到，其他的照常。'), LIFE.btn('再讀一次', function () { LIFE.refresh(true); }, 's')) : old ? h('p', { class: 'log-bad m' }, h('span', null, '這是 ' + LIFE.hm(d.at) + ' 讀到的資料'), LIFE.btn('重新讀', function () { LIFE.refresh(true); }, 's')) : null, w),
        h('div', { class: 'room-dock' }, O.eat, O.more), O.ui, L.el]);
      el.classList.toggle('quiet', !names()); el.classList.toggle('list', open); shade(el);
      setTimeout(function () { if (!el.isConnected) { var pg = document.querySelector('#main .pg-home'); if (pg && !LIFE.room.back.isConnected) pg.prepend(LIFE.room.back); return; } /* 有更新的一次先畫好了：把房間還給它 */ L.box.scrollTop = top; sizes.disconnect(); sizes.observe(el); sizes.observe(el.querySelector('.room-top')); LIFE.room.start(); LIFE.room.paint(O.state); changed(O.state).forEach(LIFE.room.poke); beat = O.tick; LIFE.watch.sync(); }, 0); /* 先畫再抓手錶，不擋畫面；有新的會自己重畫 */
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
