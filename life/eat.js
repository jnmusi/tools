/* 吃飯節奏（第 3 步）：這一餐的狀態、算法、開始與記下。選餐畫面在 eat-pick.js、問 AI 與看報告在 eat-ask.js（開場白與讀報告 eat-report.js、照順序吃的算法 eat-plan.js）、用餐中與收尾在 eat-run.js、設定在 eat-set.js、樣式在 eat.css
   ---- 這一餐存在哪 ----
   按「開始吃」：馬上寫一列餐點（有選品項再加品項列），這一餐的狀態用 LIFE.keep('eat') 記在這台。按「記下」才寫一列吃飯節奏。
   畫面上的每個數字都由「開始時刻、暫停的起訖、現在時刻」算出來，不靠一格一格累加，所以鎖屏、放到背景、重新整理都不會走鐘。 */
'use strict';
LIFE.eat = {};
(function (h) {
  var E = LIFE.eat, KEY = 'eat', MIN = 60000;
  E.BITE = 3000; /* 「吃一口」提示停留的時間，之後才開始倒數咀嚼 */
  E.TYPES = [['breakfast', '早餐'], ['lunch', '午餐'], ['dinner', '晚餐'], ['snack', '點心'], ['other', '其他']].map(function (x) { return { value: x[0], label: x[1] }; });
  E.typeName = function (v) { var t = E.TYPES.find(function (x) { return x.value === v; }); return t ? t.label : '這一餐'; };
  E.typeNow = function () { var n = new Date().getHours(); return n >= 5 && n < 11 ? 'breakfast' : n >= 11 && n < 15 ? 'lunch' : n >= 17 && n < 22 ? 'dinner' : 'snack'; };
  E.r1 = function (n) { return Math.round(n * 10) / 10; };
  LIFE.ICONS.gear = '<path d="M4 7h8M16 7h4M4 17h4M12 17h8"/><circle cx="14" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/>';

  /* ---- 狀態 ----
     { mealId, own 這一餐是不是這裡新增的, title, type, items, start, plan 幾分鐘（或 null）, until 幾點前（或 null）, chew, rest 秒,
       pauses:[[起, 訖或 null]], mark:{ f 吃了幾分之幾, active 標的時候吃了多久 }, was 這一餐原本記的吃了多少（或 null）, quiet 這一餐不出聲, rang 到點響過, seen 上次還開著的時刻,
       end:{ at, early, stale }（按了結束、還沒記下）, pct, late 收尾時補的品項,
       segs 照順序吃的一段一段（沒有口數就是 null）, jumps 自己換段的紀錄, cut 時間不夠先吃到幾成（{ pct, bites, all } 或 null）, extra 餐點表另外要記的欄, spent 花多少 { amount, pay }, payId 開始時寫的那一筆花費, payTouched 收尾時改過花多少 } */
  E.now = LIFE.keep(KEY) || null;
  E.set = function (s) { E.now = s; LIFE.keep(KEY, s); return !s || !!LIFE.keep(KEY); };
  E.patch = function (o) { if (E.now) E.set(Object.assign({}, E.now, o)); };
  /* 別的分頁改了這一餐，這邊跟著變 */
  if (!LIFE.demo) window.addEventListener('storage', function (e) { if (e.key !== 'life-' + KEY) return; var had = E.now, v = LIFE.keep(KEY) || null; E.now = v; E.wakeUp(); if (location.hash === '#eat' && (!had !== !v || had && v && (!had.end !== !v.end || E.pausedNow(had) !== E.pausedNow(v)))) LIFE.refresh(); });

  /* ---- 算法（只算，不碰畫面） ---- */
  E.pausedNow = function (s) { var p = s.pauses[s.pauses.length - 1]; return !!p && p[1] === null; };
  E.cycle = function (chew, rest) { return E.BITE + (chew + rest) * 1000; };
  /* 到某一刻為止：吃了多久（不含暫停）、第幾口、這一口在做什麼、離預計吃完還有多久 */
  E.at = function (s, t) {
    var paused = 0, n = 0; s.pauses.forEach(function (p) { if (p[0] > t) return; n++; paused += Math.min(p[1] === null ? t : p[1], t) - p[0]; });
    var active = Math.max(0, t - s.start - paused), w = s.segs ? E.walk(s, active) : null, sec = w ? s.segs[w.seg].chew : s.chew, cyc = E.cycle(sec, s.rest), k = Math.floor(active / cyc), r = w ? w.r : active - k * cyc, chew = sec * 1000;
    var phase = r < E.BITE ? 'bite' : r < E.BITE + chew ? 'chew' : 'rest', len = { bite: E.BITE, chew: chew, rest: s.rest * 1000 }[phase], left = { bite: E.BITE, chew: E.BITE + chew, rest: cyc }[phase] - r;
    var due = s.until || s.start + s.plan * MIN + paused; /* 給幾分鐘的，暫停時跟著停；約好幾點前的，暫停時照走 */
    var ate = w ? w.bites : k + (phase === 'rest' ? 1 : 0);
    return { active: active, paused: paused, pauses: n, nth: ate + (phase === 'rest' ? 0 : 1), bites: ate, phase: phase, left: left, len: len, due: due, remain: due - t, walk: w };
  };
  /* 平常一餐幾口：最近 10 餐裡全部吃完的平均，不到 3 餐就不算 */
  E.usual = function (paces) { var L = paces.filter(function (p) { return p.finished_pct === 100 && p.bite_count > 0; }).slice(-10); return L.length < 3 ? null : { bites: Math.round(L.reduce(function (n, p) { return n + p.bite_count; }, 0) / L.length), meals: L.length }; };
  /* 照目前速度夠不夠。照順序吃的，用剩下的口數算（E.walk）。其他的有兩種依據，都沒有就不猜：
     一、使用者標了「吃了一半」：吃到一半花多久，剩下的照同樣速度；二、平常一餐幾口：還差幾口 × 一口多久。
     回 { need 還要多久, slack 會剩多久（負的是不夠）, why } 或 { more 剩下的時間還能吃幾口 } */
  E.guess = function (s, t, usual) {
    var a = E.at(s, t), cyc = E.cycle(s.chew, s.rest), need = null, why = '';
    if (a.walk) { need = a.walk.need; why = need ? '照排好的，還有 ' + a.walk.more + ' 口' + (s.segs.some(function (g, i) { return g.bites === null && i >= a.walk.seg; }) ? '，沒有口數的沒算進來' : '') : '排好的都吃完了'; }
    else if (s.mark) { need = s.mark.active / s.mark.f * (1 - s.mark.f) - (a.active - s.mark.active); why = '吃到' + E.part(s.mark.f) + '用了 ' + E.about(s.mark.active) + '，剩下的照一樣的速度算'; }
    else if (usual && usual.bites > a.bites) { need = usual.bites * cyc - a.active; why = '你最近 ' + usual.meals + ' 餐平均 ' + usual.bites + ' 口，照這個算'; }
    if (need === null) return { more: Math.max(0, Math.floor(a.remain / cyc)) };
    need = Math.max(0, need); return { need: need, slack: a.remain - need, why: why };
  };
  E.part = function (f) { return f === .25 ? '四分之一' : f === .5 ? '一半' : '四分之三'; };
  E.about = function (ms) { return ms < MIN ? Math.round(ms / 1000) + ' 秒' : Math.round(ms / MIN) + ' 分鐘'; };
  /* 幾點前 → 毫秒。跨午夜的（現在 23:50、選 00:20）算隔天 */
  E.untilAt = function (hm, now) { var t = LIFE.at(LIFE.date(now), hm).getTime(); if (t > now) return t; var n = LIFE.at(LIFE.addDays(LIFE.date(now), 1), hm).getTime(); if (n - now <= 6 * 60 * MIN) return n; throw new Error(hm + ' 已經過了，換一個時刻'); };

  /* ---- 寫餐點 ---- items：[{ code, name, n 份, kcal 一份, protein 一份 }] */
  /* 另外可以有 AI 報告來的（沒有就是空的）：fat、carb、fiber、sodium、bites 一份幾口、chew 難嚼、chewSec 每口嚼幾秒、order 順序、conf 把握、portion 份量說明、why */
  E.rows = function (items) {
    return items.map(function (x) { var by = function (v) { return typeof v === 'number' ? E.r1(v * x.n) : null; };
      return { food_code: x.code || null, item_name: x.name, servings: x.n, energy_kcal: by(x.kcal), protein_g: by(x.protein), fat_g: by(x.fat), carb_g: by(x.carb), fiber_g: by(x.fiber), sodium_mg: by(x.sodium), portion_desc: x.portion || null, est_bite_count: x.bites > 0 ? Math.max(1, Math.round(x.bites * x.n)) : null, chew_level: x.chew || null, est_chew_sec: x.chewSec > 0 ? x.chewSec : null, eat_order: x.order > 0 ? x.order : null, confidence: x.conf || null, note: x.why || null }; });
  };
  /* 反過來：已經記好的品項、常吃清單的一份 → 上面那種寫法 */
  E.fromRow = function (r, food) { return { code: r.food_code, name: food ? r.food_name : r.item_name, n: 1, kcal: r.energy_kcal, protein: r.protein_g, fat: r.fat_g, carb: r.carb_g, fiber: r.fiber_g, sodium: r.sodium_mg, bites: r.est_bite_count, chew: r.chew_level, chewSec: r.est_chew_sec, order: r.eat_order, conf: r.confidence, portion: food ? r.serving_desc : r.portion_desc }; };
  /* 品項＋吃了幾成 → 餐點表的數字。熱量與蛋白質照共用算法；脂肪、碳水、纖維、鈉要每一樣都有才寫，缺一樣就留空，不寫偏低的合計 */
  E.MORE = ['fat_g', 'carb_g', 'fiber_g', 'sodium_mg'];
  E.numbers = function (rows, pct) { var o = LIFE.rules.mealNumbers(rows, pct); E.MORE.forEach(function (f) { o[f] = rows.length && rows.every(function (r) { return typeof r[f] === 'number'; }) ? E.r1(rows.reduce(function (n, r) { return n + r[f]; }, 0) * (typeof pct === 'number' ? pct : 100) / 100) : null; }); return o; };
  E.title = function (items, type) { return items.length ? items.map(function (x) { return x.name; }).join('、') : E.typeName(type); };
  E.addItems = function (id, items) { E.rows(items).forEach(function (r) { LIFE.store.add('meal_items', Object.assign({ meal_id: id }, r)); }); };
  E.addMeal = function (o) { /* 開吃時先當作會全部吃完；沒吃完的，記下時再更正 */
    var m = LIFE.store.add('meals', Object.assign({ occurred_at: o.start, meal_type: o.type, title: o.title || E.title(o.items, o.type), eaten_pct: 100 }, E.numbers(E.rows(o.items), 100), o.extra || {}));
    E.addItems(m.id, o.items); return m;
  };

  /* ---- 花多少 ---- 可以略過。金額只存在花費表，餐點不另存；格子和寫法都在 log-money.js */
  E.payBox = function (P) { return LIFE.money.box({ slim: true, value: P.spent, onchange: function (v) { P.spent = v; P.touched = true; E.askTime(P); } }); };
  E.paid = function (m, v) { return v && v.use ? LIFE.money.attach(v.use, m.id) : v && v.amount ? LIFE.money.add({ amount: v.amount, pay: v.pay, meal: m.id, at: m.occurred_at, shop: m.place }) : null; };

  /* ---- 開始 ---- o：{ spent 花多少（可沒有）, meal 已經記好的一餐（可沒有）, type, items, plan, until, title, extra, eat 拿來排順序的品項（不給就是 items）, cut 時間不夠先吃到幾成, onmeal(餐點) 寫好餐點以後 } */
  E.start = function (o) {
    if (E.now) return LIFE.refresh();
    var chew = LIFE.cfg('pace.chew_sec'), rest = LIFE.cfg('pace.rest_sec'), t = Date.now();
    if (!(chew > 0) || rest === null) { LIFE.toast('先設定一口嚼幾秒、停幾秒', { bad: true }); return E.settings(); }
    LIFE.sound.ready();
    return LIFE.save(function () {
      var until = o.until ? E.untilAt(o.until, t) : null; if (!until && !(o.plan > 0)) throw new Error('先選這一餐有幾分鐘');
      var S = E.segs(o.eat || o.items, chew), ms = until ? until - t : o.plan * MIN, F = S && o.cut && E.planMs(S, rest) > ms ? E.fit(S, rest, ms) : null;
      var m = o.meal || E.addMeal({ start: t, type: o.type, items: o.items, title: o.title, extra: o.extra }); if (o.onmeal) o.onmeal(m); var x = o.meal ? null : E.paid(m, o.spent);
      var kept = E.set({ mealId: m.id, own: !o.meal, title: m.title, type: m.meal_type, items: o.meal ? [] : o.items, start: t, plan: until ? null : o.plan, until: until, chew: chew, rest: rest, pauses: [], mark: null, was: o.meal ? o.meal.eaten_pct : null, quiet: LIFE.cfg('pace.sound_enabled') === false, rang: false, seen: t, end: null, pct: null, late: [], segs: F ? F.segs : S, jumps: [], cut: F ? { pct: F.pct, bites: F.bites, all: F.all } : null, extra: o.extra || null, named: !!o.title, spent: x ? { amount: x.amount, pay: x.payment_code } : null, payId: x && x.id });
      E.pick = null; E.wakeUp(); if (!kept) setTimeout(function () { LIFE.toast('這台裝置存不下，吃完以前請不要關掉這一頁', { bad: true }); }, 0);
    });
  };

  /* ---- 記下 ---- 先確認餐點還在，再寫：補的品項 → 更正餐點（沒全部吃完或補了品項）→ 吃飯節奏一列 */
  var busy = false;
  /* 兩個分頁同一瞬間按：一次只讓一個做，後面那個重看一次狀態，已經處理過就不再寫 */
  var alone = function (fn) { return navigator.locks ? navigator.locks.request('life-eat-finish', fn) : fn(); };
  var mine = function (s) { var k = LIFE.keep(KEY); if (E.kept && (!k || k.mealId !== s.mealId || k.start !== s.start)) { E.now = k || null; throw new Error('這一餐已經在別的分頁處理了'); } };
  E.finish = function () { return alone(finish); };
  async function finish() {
    var s = E.now; if (!s || !s.end || busy) return; busy = true;
    try {
      mine(s); if (s.pct === null) throw new Error('先選吃了多少');
      var got = null; try { got = await LIFE.store.read(['meals', 'meal_items']); } catch (e) { if (s.pct < 100 || s.late.length) throw new Error('現在讀不到這一餐，等一下再按一次「記下」'); }
      /* 花費要不要改，先讀好再開始寫：讀不到就停在這裡，不會只寫一半 */
      if (s.payTouched) try { await LIFE.store.read('expenses'); } catch (e) { if (!s.own || s.payId) throw new Error('現在讀不到記過的花費，等一下再按一次「記下」'); }
      var id = s.mealId, meal = got && got.meals.find(function (m) { return m.id === id; }), a = E.at(s, s.end.at);
      if (got && !meal) { meal = E.addMeal({ start: s.start, type: s.type, title: s.title, items: s.items, extra: s.extra }); LIFE.money.move(id, meal.id); id = meal.id; got = await LIFE.store.read(['meals', 'meal_items']); } /* 吃到一半那一列被作廢了：重寫一列 */
      if (s.late.length) E.addItems(id, s.late);
      if (meal && meal.source === 'life_page' && (s.late.length || s.pct !== (meal.eaten_pct === null ? 100 : meal.eaten_pct))) {
        var L = got.meal_items.filter(function (x) { return x.meal_id === id; }).concat(E.rows(s.late)), c = { eaten_pct: s.pct };
        if (L.length) Object.assign(c, E.numbers(L, s.pct));
        else if (meal.eaten_pct !== 0) ['energy_kcal', 'protein_g'].concat(E.MORE).forEach(function (f) { if (meal[f] !== null) c[f] = E.r1(meal[f] * s.pct / (meal.eaten_pct || 100)); });
        if (s.late.length && !s.named) c.title = E.title(s.late);
        LIFE.store.correct('meals', id, c);
      }
      LIFE.store.add('meal_pace', { meal_id: id, occurred_at: s.start, ended_at: s.end.at, total_min: E.r1((s.end.at - s.start) / MIN), paused_min: E.r1(a.paused / MIN), planned_min: E.r1(s.until ? (s.until - s.start) / MIN : s.plan), planned_end_at: s.until || null,
        bite_count: a.bites, pause_count: a.pauses, is_ended_early: !!s.end.early, /* 只看按哪顆結束；吃了多少另看 finished_pct */ finished_pct: s.pct, chew_sec: s.chew, rest_sec: s.rest });
      if (s.payTouched) LIFE.money.sync(meal || { id: id, occurred_at: s.start, place: s.extra && s.extra.place }, s.spent);
      E.drop(); LIFE.toast('記好了：' + E.about(s.end.at - s.start) + '、' + a.bites + ' 口'); LIFE.refresh();
    } catch (e) { LIFE.toast(e.message || '沒有存成', { bad: true }); if (!E.now) LIFE.refresh(); }
    finally { busy = false; }
  }
  /* 不要記：這裡新增的餐點一起作廢；本來就記好的那一餐不動 */
  E.discard = async function () {
    var s = E.now; if (!s || !await LIFE.ask({ title: '這一餐不要記？', text: s.own ? '剛才寫的餐點會一起作廢。' : '只丟掉這次計時，本來記好的餐點還在。', ok: '不要記', no: '留著', danger: true })) return;
    return alone(async function () {
      try { mine(s); if (s.own) { var got = await LIFE.store.read('meals'); if (got.meals.some(function (m) { return m.id === s.mealId; })) LIFE.store.correct('meals', s.mealId, { void: true }); } E.drop(); LIFE.toast('這一餐沒有記'); LIFE.refresh(); if (s.own) LIFE.money.gone(s.mealId); }
      catch (e) { if (!E.now) { LIFE.toast(e.message, { bad: true }); LIFE.refresh(); } else LIFE.toast('現在讀不到這一餐，等一下再試', { bad: true }); }
    });
  };
  E.drop = function () { E.set(null); LIFE.wake.off('eat'); LIFE.live('eat', null); };
  /* 這台存得住東西嗎：存不住時就不拿「存的不見了」當作別的分頁處理過 */
  E.kept = (function () { LIFE.keep('eat-try', 1); var ok = LIFE.keep('eat-try') === 1; LIFE.keep('eat-try', null); return ok; })();

  LIFE.page('eat', { title: '吃飯節奏', nav: '吃飯', icon: 'eat', order: 20,
    get tables() { return E.now ? [] : ['meals', 'meal_items', 'foods', 'meal_pace']; }, /* 正在吃的時候不等試算表，讀不到也接得回來 */
    get bare() { return !!E.now; },
    sub: function () { return E.ask && E.ask.step === 'done' ? '看一下 AI 估的，沒問題就開始' : '打點了什麼去問 AI，或直接選'; },
    still: function () { return !!E.now || !!(E.pick && E.pick.touched); },
    leave: function () { E.leave(); },
    render: async function (el, arg) { LIFE.live('eat', null); if (E.now) E.renderRun(el); else await E.renderPick(el, arg); } });
})(LIFE.h);
