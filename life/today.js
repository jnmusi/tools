/* 桌邊要說的話：從今天的紀錄算出「最該做的一件」和其他有事的，送給房間（house/table.js）。只整理事實，不催、不給健康建議。
   一定要讀到今天的資料才說話；讀不到、還在讀、資料太舊，一律給「不知道」，畫面就只留一顆「吃飯」 */
'use strict';
LIFE.today = (function () {
  var T = {}, MIN = 60000, HOUR = 60 * MIN, E = LIFE.eat, CORE = ['meals', 'water_logs', 'supplements', 'supplement_schedule', 'supplement_logs'], WATCH = 'watch_daily';
  /* 門檻。用餐時段沿用吃飯頁的 E.typeNow（早 5～11、午 11～15、晚 17～22 點）；保健品過了時刻沿用 rules.dayDoses 的 late */
  T.WATER_FROM = 8; /* 幾點起才看喝水 */
  T.WATER_TO = 21; /* 幾點以後不再提 */
  T.WATER_GAP = 4 * HOUR; /* 這麼久沒有喝水紀錄才提 */
  T.GLASS_ML = 1500; /* 桌上那杯喝到見底是多少毫升；只用來畫水面，不是建議量 */
  T.OLD = HOUR; /* 資料放超過這麼久就當作不知道 */
  var AGAIN = 10 * MIN; /* 首頁開著的時候，隔多久自己重讀一次 */
  var FROM = { breakfast: 5, lunch: 11, dinner: 17 };
  var PAST = { breakfast: 11, lunch: 15, dinner: 22 }; /* 用餐時段幾點結束，跟 E.typeNow 一樣；過了還沒記，就不能說都照顧到了 */
  var MEALS = ['breakfast', 'lunch', 'dinner'], sort = function (L) { return L.slice().sort(function (a, b) { return Date.parse(a.occurred_at) - Date.parse(b.occurred_at); }); };

  /* 進行中的一餐：記在這台裝置，不用讀試算表也知道 */
  T.eating = function () { var s = E.now; return s ? { go: 'meal', title: s.end ? '接著記這一餐' : '回到這一餐', sub: (s.end ? E.called(s.start, s.type) : E.typeName(s.type)) + '，' + LIFE.hm(s.start) + ' 開始' + (!s.end && E.pausedNow(s) ? '，暫停中' : ''), on: true } : null; };
  T.unknown = function () { return { known: false, main: T.eating() || { go: 'meal', title: '吃飯', sub: '' }, say: [], food: !!(E.now && !E.now.end), glass: null, pills: null, sleep: '', battery: '', tiles: {}, ring: 0 }; };
  /* 只算不碰畫面。d：今天的資料（保健品紀錄要含明天的）；watch：手錶那張表，讀不到給 null */
  T.facts = function (d, watch, now) {
    var date = LIFE.date(now), L = [], of = function (t) { return sort(d[t].filter(function (r) { return r.local_date === date; })); }, o = { known: true, say: [], sleep: '', battery: '' };
    var eating = T.eating(), type = E.typeNow(), meals = of('meals');
    /* 這一餐記了沒：沒寫餐別的，照吃的時刻算是哪一餐 */
    var had = function (k) { return meals.some(function (m) { var hr = new Date(Date.parse(m.occurred_at)).getHours(); return m.meal_type ? m.meal_type === k : hr >= FROM[k] && hr < PAST[k]; }); };
    if (eating) L.push(eating);
    else if (MEALS.includes(type) && !had(type)) L.push({ go: 'meal', title: '吃' + E.typeName(type), sub: '這一餐還沒記' });

    /* 桌上的碗：這一餐還沒記、正在吃，碗裡有飯菜；吃完、不是用餐時段就是空碗 */
    o.food = eating ? !E.now.end : L.length > 0;

    var doses = LIFE.rules.dayDoses(date, d.supplements, d.supplement_schedule, d.supplement_logs, now), left = doses.filter(function (x) { return !x.log; }), late = left.filter(function (x) { return x.late; });
    o.pills = doses.length ? doses.map(function (x) { return !x.log; }) : null;
    if (late.length) L.push({ go: 'pills', title: '還有 ' + left.length + ' 樣沒吃', sub: late.length === left.length ? '都過了時間' : late.length + ' 樣過了時間', main: '吃保健品' });

    var W = of('water_logs'), ml = W.reduce(function (n, r) { return n + (r.amount_ml || 0); }, 0), last = W[W.length - 1], hour = new Date(now).getHours();
    var since = Math.max(LIFE.at(date, LIFE.p2(T.WATER_FROM) + ':00').getTime(), last ? Date.parse(last.occurred_at) : 0);
    o.glass = Math.max(.04, Math.min(.95, 1 - ml / T.GLASS_ML));
    if (hour >= T.WATER_FROM && hour < T.WATER_TO && now - since >= T.WATER_GAP) L.push({ go: 'cup', title: last ? '水喝了 ' + LIFE.fmt(ml) + ' 毫升' : '今天還沒記喝水', sub: last ? '上一次是 ' + LIFE.hm(last.occurred_at) : '', main: '喝杯水' });

    /* 第一件放主要按鈕，其他的在東西旁邊說 */
    var top = L.shift(); o.main = top ? { on: !!top.on, go: top.go, title: top.main || top.title, sub: top.main ? [top.title, top.sub].filter(Boolean).join('，') : top.sub } : null;
    o.say = L.map(function (x) { return { go: x.go, title: x.title, sub: x.sub }; });
    var clock = new Date(now).getHours(), missed = MEALS.some(function (k) { return clock >= PAST[k] && !had(k); });
    /* 錯過一餐、還有保健品沒吃、整天沒有喝水或吃飯的紀錄：都不能說照顧到了 */
    o.rest = missed || left.length || !W.length || !meals.length ? '目前沒有要做的事' : '今天都照顧到了';
    var w = watch && sort(watch.filter(function (r) { return r.local_date === date; })).pop();
    if (w && w.sleep_min) o.sleep = '昨晚睡 ' + LIFE.mins(w.sleep_min);
    if (w && w.body_battery_latest !== null) o.battery = '身體電量 ' + w.body_battery_latest + '／100，' + LIFE.hm(w.occurred_at) + ' 的資料';
    /* 選單瓷磚上的小字 */
    var hot = o.main && o.main.go, n = meals.length, dl = left.length && doses.length ? '保健品還有 ' + left.length + ' 樣' : '';
    o.ring = w && w.body_battery_latest !== null ? w.body_battery_latest / 100 : 0;
    o.tiles = { meal: eating ? eating.sub : hot === 'meal' ? E.typeName(type) + '還沒記' : n ? '今天記了 ' + n + ' 餐' : '', water: hot === 'pills' ? dl : W.length ? '今天 ' + LIFE.fmt(ml) + ' 毫升' : dl, watch: o.ring ? '電量 ' + w.body_battery_latest + '，' + LIFE.hm(w.occurred_at) : o.sleep };
    return o;
  };

  var got = [], busy = null, more = false, tried = 0, sent = '';
  /* 首頁要一起重讀的表：只列讀成功過的，才不會因為讀不到而畫不出首頁 */
  T.tables = function () { return got; };
  var tell = function (x) { var k = JSON.stringify(x); if (k === sent) return; sent = k; T.last = x; document.dispatchEvent(new CustomEvent('house-today', { detail: x })); };
  T.update = function (fresh) {
    if (busy) { more = true; return busy; } /* 讀到一半又有新的：讀完再算一次 */
    return busy = look(fresh).then(function () { busy = null; if (more) { more = false; return T.update(); } });
  };
  async function look(fresh) {
    if (fresh) tried = Date.now();
    try {
      var o = { from: LIFE.date(), to: LIFE.addDays(LIFE.date(), 1), fresh: fresh }, d = await LIFE.store.read(CORE, o), w = null;
      CORE.forEach(function (t) { if (!got.includes(t)) got.push(t); });
      try { w = (await LIFE.store.read(WATCH, o)).watch_daily; if (!got.includes(WATCH)) got.push(WATCH); } catch (e) { console.warn(e); } /* 手錶讀不到，不影響其他的 */
      var now = Date.now(), old = LIFE.date(d.at) !== LIFE.date(now) || now - d.at > T.OLD; tell(old ? T.unknown() : T.facts(d, w, now)); T.at = d.at;
    } catch (e) { console.warn(e); tell(T.unknown()); }
  }
  var home = function () { return location.hash === '' || location.hash === '#home'; };
  document.addEventListener('life-log', function () { T.update(); }); LIFE.store.onStatus(function () { if (T.at && home()) T.update(); });
  setInterval(function () { if (home() && !document.hidden) T.update(!!T.at && Date.now() - Math.max(T.at, tried) > AGAIN); }, 20000);
  tell(T.unknown()); return T;
})();
