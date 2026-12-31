/* 吃飯節奏：開吃前（第 3 步）。今天已記的 → 這一餐吃什麼 → 選好了，去準備（eat-ready.js） */
'use strict';
(function (h) {
  var E = LIFE.eat;
  E.pick = E.now ? null : LIFE.keep('eat-pick') || null; /* 走到準備畫面的會記在這台：等菜時手機把頁面關掉也接得回來。 選到一半的內容：重畫、切到別頁再回來都還在 */
  var blank = function () { return { day: LIFE.date(), touched: false, n: {}, own: [], type: null, mode: 'min', min: null, hm: null, cut: false, meal: null, spent: null, ready: false }; }; /* spent：花多少 { amount, pay }，可以沒有 */
  E.blank = blank;
  var nums = E.nums = function (kcal, g, less) { var a = less ? '至少 ' : ''; return [kcal === null ? null : a + LIFE.fmt(kcal) + ' 大卡', g === null ? null : '蛋白質 ' + a + LIFE.fmt(g) + ' 克'].filter(Boolean).join('・'); };
  var parts = function (kcal, g) { return (nums(kcal, g) || '沒填熱量').split('・'); };

  /* 選了的品項：手填的在前，常吃的照清單順序 */
  E.picked = function (sel, foods) { return sel.own.filter(function (x) { return x.n; }).concat(foods.filter(function (f) { return sel.n[f.food_code]; }).map(function (f) { return Object.assign(E.fromRow(f, true), { n: sel.n[f.food_code] }); })); };
  /* 常吃清單加手填的品項。sel：{ n:{ 代號: 份數 }, own:[{ name, n, kcal, protein }] }；選的份數 0 或沒有＝沒選 */
  E.list = function (sel, foods, onchange, ask) { /* ask：每一道旁邊放「問 AI」 */
    var box = h('div', { class: 'eat-list' });
    var line = function (name, sub, get, set, f) {
      var st = LIFE.stepper({ label: name + '的份量', value: get() || 1, min: .5, max: 20, step: .5, show: function (v) { return v + ' 份'; }, onchange: function (v) { set(v); onchange(); } });
      var b = h('button', { type: 'button', class: 'eat-name', onclick: function () { var on = !get(); set(on ? 1 : 0); if (on) st.set(1); show(); onchange(); } }, h('i', { class: 'eat-tick' }, LIFE.icon('ok')), h('span', null, h('b', null, name), sub.length ? h('small', null, sub.map(function (t, i) { return h('i', null, t + (i < sub.length - 1 ? '・' : '')); })) : null, f ? E.foodTag(f) : null)), row = h('div', { class: 'eat-item' }, b, f && ask ? E.foodBtn(f) : null, st);
      var show = function () { b.setAttribute('aria-pressed', String(!!get())); st.el.hidden = !get(); }; show(); return row;
    };
    var draw = function () {
      LIFE.fill(box, LIFE.demo ? h('p', { class: 'eat-demo' }, '下面是假的試用資料，不是你的清單') : null, sel.own.map(function (x) { return line(x.name, ['手填'].concat(parts(x.kcal, x.protein)), function () { return x.n; }, function (v) { x.n = v; }); }),
        ask ? [E.foodBar(foods), E.offerRow(LIFE.refresh)] : null, foods.map(function (f) { return line(f.food_name, (f.serving_desc ? [/^一份/.test(f.serving_desc) ? f.serving_desc : '一份是' + f.serving_desc] : []).concat(E.foodNums(f)), function () { return sel.n[f.food_code] || 0; }, function (v) { sel.n[f.food_code] = v; }, f); }),
        !foods.length && !sel.own.length ? h('div', { class: 'eat-none' }, h('b', null, '常吃清單還是空的'), h('p', { class: 'm' }, '把常吃的幾道打進去，讓 AI 一次查好、寫進來；下次點一下就選好了。'), ask ? LIFE.btn('問 AI 建好幾道', function () { E.foodAsk([]); }, 's') : null, h('p', { class: 'm' }, '想自己填就按「手填」。這一餐也可以先不選，收尾時再補。')) : null);
    };
    draw();
    return { el: box, draw: draw, chosen: function () { return E.picked(sel, foods); },
      /* 清單沒有的：手填一樣 */
      typeIn: function () {
        var name = LIFE.text({ label: '名稱', placeholder: '吃的是什麼', required: true }), n = LIFE.stepper({ label: '份量', value: 1, min: .5, max: 20, step: .5, show: function (v) { return v + ' 份'; } });
        var kcal = LIFE.num({ label: '熱量', unit: '大卡', min: 0, max: 9999 }), g = LIFE.num({ label: '蛋白質', unit: '克', min: 0, max: 999 }), keep = LIFE.toggle({ label: '也加進常吃清單', value: !foods.length });
        var s = LIFE.sheet({ title: '手填一樣', body: [LIFE.field('名稱', name), LIFE.field('份量', n), h('div', { class: 'eat-two' }, LIFE.field('一份的熱量', kcal), LIFE.field('一份的蛋白質', g)), h('p', { class: 'm mt0' }, '熱量和蛋白質不知道就空著。'), keep],
          foot: [LIFE.btn('加入這一餐', function () {
            try {
              var x = { name: name.get(), n: n.get(), kcal: kcal.get(), protein: g.get() };
              if (foods.some(function (f) { return f.food_name === x.name; })) throw new Error('常吃清單已經有「' + x.name + '」，在清單點它就好');
              if (keep.get()) { var f = LIFE.store.add('foods', { food_name: x.name, energy_kcal: x.kcal, protein_g: x.protein }); foods.push(f); sel.n[f.food_code] = x.n; } else sel.own.unshift(x);
              s.close(); draw(); onchange();
            } catch (e) { LIFE.toast(e.message, { bad: true }); }
          }, 'p')] });
        name.el.addEventListener('keydown', function (e) { if (e.key === 'Enter') name.el.blur(); });
      } };
  };

  /* 超過參考值才說；設定裡沒有填的就不比 */
  var over = E.over = function (meal, day) {
    return [['這一餐', 'meal', meal], ['加上今天已記的', 'day', day]].flatMap(function (x) { return [['energy_kcal', 'energy', '大卡', ''], ['protein_g', 'protein', '克', '蛋白質 ']].map(function (y) {
      var max = LIFE.cfg('meal.ref_' + x[1] + '_' + y[0] + '_max'), v = x[2][y[1]]; return max !== null && v !== null && v > max ? x[0] + ' ' + y[3] + LIFE.fmt(v) + ' ' + y[2] + '，比參考值 ' + LIFE.fmt(max) + ' 多 ' + LIFE.fmt(v - max) : null; }); }).filter(Boolean);
  };
  var plus = E.plus = function (a, b) { return a === null ? b : b === null ? a : E.r1(a + b); };

  /* 今天已記的幾餐；還沒計時過的可以拿來用（例如別的入口剛記好的這一餐） */
  var todaySheet = function (meals, paces, use) {
    var done = new Set(paces.map(function (p) { return p.meal_id; })), can = meals.some(function (m) { return !done.has(m.id); });
    var s = LIFE.sheet({ title: '今天已記的', sub: can ? '這一餐已經記過了？點它就接著用碼表，不會再記一次。' : null, body: meals.length ? meals.map(function (m) { return LIFE.row({ time: LIFE.hm(m.occurred_at), name: m.title, sub: nums(m.energy_kcal, m.protein_g, m.is_nutrition_complete === false) || '沒填熱量', pending: m._pending, right: done.has(m.id) ? '計時過了' : '用這一餐', onclick: done.has(m.id) ? null : function () { s.close(); use(m); } }); }) : LIFE.empty('今天還沒有記任何一餐。') });
  };

  /* 分鐘的加減：一次跳到下一個 5 的倍數 */
  var minutes = function (P, tell) {
    var out = h('output'), get = function () { return P.min !== null ? P.min : LIFE.cfg('pace.default_min'); }, go = function (v) { P.min = Math.min(180, Math.max(5, v)); draw(); tell(); };
    var a = LIFE.icBtn('minus', '少 5 分鐘', function () { go(Math.ceil((get() || 5) / 5 - 1) * 5); }), b = LIFE.icBtn('plus', '多 5 分鐘', function () { go(Math.floor((get() || 0) / 5 + 1) * 5); }), draw = function () { var v = get(); out.textContent = v === null ? '還沒選' : v + ' 分鐘'; a.disabled = v === null || v <= 5; b.disabled = v >= 180; };
    draw(); return { el: h('div', { class: 'stp eat-min', role: 'group', 'aria-label': '這一餐幾分鐘' }, a, out, b), get: get };
  };

  /* 大概吃多久：幾分鐘或到幾點，只是參考，到了不提醒。items() 給這一餐的品項；有口數的說慢慢吃大約多久，比預計長就給兩個選擇，不說不夠
     回 { el, plan() 幾分鐘, until() 到幾點, say() 品項變了重算 } */
  E.timeCard = function (P, usual, items, tip) {
    var hint = h('p', { class: 'm eat-hint' }), short = h('div', { class: 'eat-short', role: 'group', 'aria-label': '要不要調整' }), slot = h('div', { class: 'eat-slot' }), keep = function () { P.touched = true; E.askTime(P); if (P.ready) LIFE.keep('eat-pick', P); };
    var say = function () {
      var c = LIFE.cfg('pace.chew_sec'), r = LIFE.cfg('pace.rest_sec'), t = Date.now(), ms = null; short.hidden = true; LIFE.fill(short); if (!(c > 0) || r === null) { hint.textContent = '還沒設定一口嚼幾秒、停幾秒，按右下角的設定。'; return; }
      try { ms = P.mode === 'min' ? (mins.get() === null ? null : mins.get() * 60000) : E.untilAt(P.hm, t) - t; } catch (e) { hint.textContent = P.hm ? e.message : '選一個時刻'; return; }
      var S = E.segs(items(), c); if (S) return plan(S, r, ms, t);
      hint.textContent = ms === null ? '選一個大概的時間就好。' : (P.mode === 'min' ? '' : '離現在大約 ' + LIFE.mins(ms / 60000) + '。') + '只是參考，到了不會響，超過也沒關係。' + (usual ? '你最近 ' + usual.meals + ' 餐平均 ' + usual.bites + ' 口。' : '');
    };
    var plan = function (S, r, ms, t) {
      var need = E.planMs(S, r), n = E.planBites(S), miss = S.filter(function (g) { return g.bites === null; }).length, m = Math.ceil(need / 60000), have = ms === null ? 0 : Math.floor(ms / 60000), gap = Math.ceil((need - ms) / 60000);
hint.textContent = '這些大約 ' + n + ' 口，慢慢吃大約 ' + m + ' 分鐘' + (miss ? '（' + miss + ' 樣沒有口數，沒算進來）' : '') + (gap > 0 && ms !== null ? '，比預計的 ' + have + ' 分鐘長一點，不用趕。' : '。') + (P.cut && gap > 0 && ms !== null ? '先吃 ' + E.fit(S, r, ms).bites + ' 口，剩下的帶走。' : gap > 0 && ms !== null ? '' : tip || '');
      if (ms === null || gap <= 0) return; var F = E.fit(S, r, ms), cut = LIFE.btn('先吃' + E.tenths(F.pct) + '，剩的帶走', function () { P.cut = !P.cut; keep(); say(); }, 's'); cut.setAttribute('aria-pressed', String(!!P.cut));
      LIFE.fill(short, LIFE.btn(P.mode === 'min' ? '預計改成 ' + m + ' 分鐘' : '改到 ' + LIFE.hm(t + need + 59999), function () { P.cut = false; if (P.mode === 'min') { P.min = Math.min(180, m); keep(); put(); } else { P.hm = LIFE.hm(t + need + 59999); keep(); put(); } }, 's'), cut); short.hidden = false;
    };
    var mins = null, put = function () {
      mins = minutes(P, function () { keep(); say(); });
      if (P.mode === 'min') LIFE.fill(slot, mins);
      else { if (!P.hm) P.hm = LIFE.hm(Math.ceil((Date.now() + (mins.get() || 1) * 60000) / 3e5) * 3e5); LIFE.fill(slot, LIFE.time({ label: '大概到幾點', value: P.hm, onchange: function (v) { P.hm = v; keep(); say(); } })); }
      say();
    };
    var el = h('section', { class: 'cd eat-time' }, h('header', null, h('h2', null, '大概吃多久')), LIFE.seg({ label: '怎麼算', value: P.mode, options: [{ value: 'min', label: '幾分鐘' }, { value: 'until', label: '到幾點' }], onchange: function (v) { P.mode = v; keep(); put(); } }), slot, hint, short); put();
    return { el: el, plan: function () { return P.mode === 'min' ? mins.get() : null; }, until: function () { return P.mode === 'until' ? P.hm : null; }, say: say };
  };

  E.renderPick = async function (el, arg) {
    var today = LIFE.date(), T4 = ['meals', 'meal_items', 'foods', 'meal_pace'], D = await LIFE.store.read(T4); if (E.absorb(D)) D = await LIFE.store.read(T4); /* 對方寫好的品項先算進這一餐 */
    var news = E.foodNews(D.foods); D.foods = D.foods.map(E.whole); if (news) setTimeout(function () { LIFE.toast(news); }, 0);
    if (!E.pick || E.pick.day !== today) { LIFE.keep('eat-pick', null); E.pick = Object.assign(blank(), E.ask && E.ask.time || {}); } /* 去問 AI 時頁面可能被關掉：餐別和時間記在問到一半的那一份裡 */
    var P = E.pick, meals = D.meals.filter(function (m) { return m.local_date === today; }), T = LIFE.rules.dayTotal(meals), usual = E.usual(D.meal_pace);
    if (arg && arg.mealId) { P.meal = D.meals.find(function (m) { return m.id === arg.mealId; }) || null; P.touched = !!P.meal; delete arg.mealId; }
    if (P.meal) P.meal = D.meals.find(function (m) { return m.id === P.meal.id; }) || null; /* 剛被作廢就不能用了 */
    if (!P.meal && E.ask && E.ask.mealId && !D.meals.some(function (m) { return m.id === E.ask.mealId; })) E.askLost();
    if (P.ready) return E.renderReady(el, P, D, usual);
    if (!P.meal && E.ask && E.ask.step === 'done') return E.renderReport(el, P, D); /* 報告貼回來了，還沒開始吃 */
    var asked = !P.meal && E.ask && E.ask.step === 'asked', mine = asked && E.ask.mealId ? D.meal_items.filter(function (x) { return x.meal_id === E.ask.mealId && x.source !== 'life_page'; }) : [], fresh = asked && mine.some(function (x) { return (x._from || x.id).indexOf(E.ask.pre) === 0; }), got = asked && E.ask.mealId ? { rows: mine, fresh: fresh, lost: E.mealLost(E.ask.mealId, E.ask.pre, E.ask.n0) } : null;
    if (got && (E.ask.see && !fresh && !got.lost.length || !got.rows.length && !got.lost.length)) got = null;

    /* 一、今天 */
    var fact = function (label, v, unit, less) { return h('span', { class: 'eat-fact' }, h('small', null, label), h('b', null, (less && v !== null ? '至少 ' : '') + LIFE.fmt(v), v === null ? null : h('i', null, unit))); };
    var top = h('button', { type: 'button', class: 'cd eat-today', onclick: function () { todaySheet(meals, D.meal_pace, function (m) { P.meal = m; P.touched = true; LIFE.refresh(); }); } }, fact('今天已記', T.count, '餐'), fact('熱量', T.energy, '大卡', T.energyAtLeast), fact('蛋白質', T.protein, '克', T.proteinAtLeast), LIFE.icon('chev'));

    /* 二、這一餐 */
    var typeSel = function () { return LIFE.select({ label: '餐別', options: E.TYPES, value: P.type || E.typeNow(), onchange: function (v) { P.type = v; E.askTime(P); E.askType(v); } }); };
    var sum = h('div', { class: 'eat-sum', role: 'status' }), warn = h('div', { class: 'eat-warn', role: 'status' }), list = null, food;
    var tally = function () {
      var n = P.meal ? null : LIFE.rules.mealNumbers(E.rows(list.chosen()), 100), c = P.meal ? 0 : list.chosen().length;
      if (n) LIFE.fill(sum, h('b', null, c ? '選了 ' + c + ' 樣' : '還沒選'), h('span', null, c ? nums(n.energy_kcal, n.protein_g, !n.is_nutrition_complete) || '沒填熱量' : '不選也可以，收尾時再補'));
      var W = over(n ? { energy: n.energy_kcal, protein: n.protein_g } : { energy: P.meal.energy_kcal, protein: P.meal.protein_g }, n ? { energy: plus(T.energy, n.energy_kcal), protein: plus(T.protein, n.protein_g) } : T);
      LIFE.fill(warn, W.map(function (t) { return h('p', null, t); })); warn.hidden = !W.length;
    };
    if (P.meal) food = h('section', { class: 'cd eat-food' }, h('h2', null, '這一餐'), h('div', { class: 'eat-used' }, LIFE.row({ time: LIFE.hm(P.meal.occurred_at), name: P.meal.title, sub: nums(P.meal.energy_kcal, P.meal.protein_g, P.meal.is_nutrition_complete === false) || '沒填熱量' }), h('p', { class: 'm' }, '用已經記好的這一餐，只加上碼表，不會再記一次。'), h('div', { class: 'eat-two' }, LIFE.btn('改選別的', function () { P.meal = null; P.touched = false; LIFE.refresh(); }, 's'), P.meal.source === 'life_page' && P.meal.energy_kcal === null && !E.ask ? LIFE.btn('問 AI 這一餐多少熱量', function () { E.askLogged(P.meal); }, 's') : null)), warn);
    else if (asked) { list = { chosen: function () { return []; } }; food = h('section', { class: 'cd eat-food' }, h('header', null, h('h2', null, got ? (got.rows.length ? '收到了' : '有寫進來，但格式不對') : '等對方寫入'), typeSel()), got ? E.askGot(got, D.meal_items) : E.askWait()); }
    else {
      list = E.list(P, D.foods, function () { P.touched = true; tally(); }, true);
      food = h('section', { class: 'cd eat-food' }, h('header', null, h('h2', null, '這一餐吃什麼'), typeSel()), E.askLine(), E.mealBar(D.meals, D.meal_items), list, h('div', { class: 'eat-foot' }, sum, LIFE.btn('手填', list.typeIn, 's', 'plus')), warn);
    }
    tally();

    /* 三、去準備。這裡不開始，也還沒寫任何東西 */
    LIFE.put(el, [top, food, h('div', { class: 'eat-go' }, got && got.rows.length ? LIFE.btn('先這樣', function () { E.askUse(false); }) : null, LIFE.btn(got && got.rows.length ? '去準備' : asked ? '不等了，先準備' : '選好了', function () { if (asked && E.ask.mealId) E.askUse(true); else E.toReady(P); }, 'p'))]);
  };
})(LIFE.h);
