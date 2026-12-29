/* 吃飯節奏：開吃前（第 3 步）。今天已記的 → 這一餐吃什麼 → 多久吃完 → 開始 */
'use strict';
(function (h) {
  var E = LIFE.eat;
  E.pick = null; /* 選到一半的內容：重畫、切到別頁再回來都還在 */
  var blank = function () { return { day: LIFE.date(), touched: false, n: {}, own: [], type: null, mode: 'min', min: null, hm: null, meal: null }; };
  var nums = function (kcal, g, less) { var a = less ? '至少 ' : ''; return [kcal === null ? null : a + LIFE.fmt(kcal) + ' 大卡', g === null ? null : '蛋白質 ' + a + LIFE.fmt(g) + ' 克'].filter(Boolean).join('・'); };
  var parts = function (kcal, g) { return (nums(kcal, g) || '沒填熱量').split('・'); };

  /* 常吃清單加手填的品項。sel：{ n:{ 代號: 份數 }, own:[{ name, n, kcal, protein }] }；選的份數 0 或沒有＝沒選 */
  E.list = function (sel, foods, onchange) {
    var box = h('div', { class: 'eat-list' });
    var line = function (name, sub, get, set) {
      var st = LIFE.stepper({ label: name + '的份量', value: get() || 1, min: .5, max: 20, step: .5, show: function (v) { return v + ' 份'; }, onchange: function (v) { set(v); onchange(); } });
      var b = h('button', { type: 'button', class: 'eat-name', onclick: function () { var on = !get(); set(on ? 1 : 0); if (on) st.set(1); show(); onchange(); } }, h('i', { class: 'eat-tick' }, LIFE.icon('ok')), h('span', null, h('b', null, name), sub.length ? h('small', null, sub.map(function (t, i) { return h('i', null, t + (i < sub.length - 1 ? '・' : '')); })) : null)), row = h('div', { class: 'eat-item' }, b, st);
      var show = function () { b.setAttribute('aria-pressed', String(!!get())); st.el.hidden = !get(); }; show(); return row;
    };
    var draw = function () {
      LIFE.fill(box, sel.own.map(function (x) { return line(x.name, ['手填'].concat(parts(x.kcal, x.protein)), function () { return x.n; }, function (v) { x.n = v; }); }),
        foods.map(function (f) { return line(f.food_name, (f.serving_desc ? ['一份是' + f.serving_desc] : []).concat(parts(f.energy_kcal, f.protein_g)), function () { return sel.n[f.food_code] || 0; }, function (v) { sel.n[f.food_code] = v; }); }),
        !foods.length && !sel.own.length ? LIFE.empty('常吃清單還是空的。手填這一餐，順便加進清單，下次點一下就好；也可以不選，直接開始。') : null);
    };
    draw();
    return { el: box, draw: draw, chosen: function () { return sel.own.filter(function (x) { return x.n; }).concat(foods.filter(function (f) { return sel.n[f.food_code]; }).map(function (f) { return { code: f.food_code, name: f.food_name, n: sel.n[f.food_code], kcal: f.energy_kcal, protein: f.protein_g }; })); },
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
  var over = function (meal, day) {
    return [['這一餐', 'meal', meal], ['加上今天已記的', 'day', day]].flatMap(function (x) { return [['energy_kcal', 'energy', '大卡', ''], ['protein_g', 'protein', '克', '蛋白質 ']].map(function (y) {
      var max = LIFE.cfg('meal.ref_' + x[1] + '_' + y[0] + '_max'), v = x[2][y[1]]; return max !== null && v !== null && v > max ? x[0] + ' ' + y[3] + LIFE.fmt(v) + ' ' + y[2] + '，比參考值 ' + LIFE.fmt(max) + ' 多 ' + LIFE.fmt(v - max) : null; }); }).filter(Boolean);
  };
  var plus = function (a, b) { return a === null ? b : b === null ? a : E.r1(a + b); };

  /* 今天已記的幾餐；還沒計時過的可以拿來用（例如別的入口剛記好的這一餐） */
  var todaySheet = function (meals, paces, use) {
    var done = new Set(paces.map(function (p) { return p.meal_id; })), can = meals.some(function (m) { return !done.has(m.id); });
    var s = LIFE.sheet({ title: '今天已記的', sub: can ? '這一餐已經記過了？點它就直接計時，不會再記一次。' : null, body: meals.length ? meals.map(function (m) { return LIFE.row({ time: LIFE.hm(m.occurred_at), name: m.title, sub: nums(m.energy_kcal, m.protein_g, m.is_nutrition_complete === false) || '沒填熱量', pending: m._pending, right: done.has(m.id) ? '計時過了' : '用這一餐', onclick: done.has(m.id) ? null : function () { s.close(); use(m); } }); }) : LIFE.empty('今天還沒有記任何一餐。') });
  };

  /* 分鐘的加減：一次跳到下一個 5 的倍數 */
  var minutes = function (P, tell) {
    var out = h('output'), get = function () { return P.min !== null ? P.min : LIFE.cfg('pace.default_min'); }, go = function (v) { P.min = Math.min(180, Math.max(5, v)); draw(); tell(); };
    var a = LIFE.icBtn('minus', '少 5 分鐘', function () { go(Math.ceil((get() || 5) / 5 - 1) * 5); }), b = LIFE.icBtn('plus', '多 5 分鐘', function () { go(Math.floor((get() || 0) / 5 + 1) * 5); }), draw = function () { var v = get(); out.textContent = v === null ? '還沒選' : v + ' 分鐘'; a.disabled = v === null || v <= 5; b.disabled = v >= 180; };
    draw(); return { el: h('div', { class: 'stp eat-min', role: 'group', 'aria-label': '這一餐幾分鐘' }, a, out, b), get: get };
  };

  E.renderPick = async function (el, arg) {
    var today = LIFE.date(), D = await LIFE.store.read(['meals', 'meal_items', 'foods', 'meal_pace']);
    if (!E.pick || E.pick.day !== today) E.pick = blank();
    var P = E.pick, meals = D.meals.filter(function (m) { return m.local_date === today; }), T = LIFE.rules.dayTotal(meals), usual = E.usual(D.meal_pace);
    if (arg && arg.mealId) { P.meal = D.meals.find(function (m) { return m.id === arg.mealId; }) || null; P.touched = !!P.meal; delete arg.mealId; }
    if (P.meal) P.meal = D.meals.find(function (m) { return m.id === P.meal.id; }) || null; /* 剛被作廢就不能用了 */

    /* 一、今天 */
    var fact = function (label, v, unit, less) { return h('span', { class: 'eat-fact' }, h('small', null, label), h('b', null, (less && v !== null ? '至少 ' : '') + LIFE.fmt(v), v === null ? null : h('i', null, unit))); };
    var top = h('button', { type: 'button', class: 'cd eat-today', onclick: function () { todaySheet(meals, D.meal_pace, function (m) { P.meal = m; P.touched = true; LIFE.refresh(); }); } }, fact('今天已記', T.count, '餐'), fact('熱量', T.energy, '大卡', T.energyAtLeast), fact('蛋白質', T.protein, '克', T.proteinAtLeast), LIFE.icon('chev'));

    /* 二、這一餐 */
    var sum = h('div', { class: 'eat-sum', role: 'status' }), warn = h('div', { class: 'eat-warn', role: 'status' }), list = null, food;
    var tally = function () {
      var n = P.meal ? null : LIFE.rules.mealNumbers(E.rows(list.chosen()), 100), c = P.meal ? 0 : list.chosen().length;
      if (n) LIFE.fill(sum, h('b', null, c ? '選了 ' + c + ' 樣' : '還沒選'), h('span', null, c ? nums(n.energy_kcal, n.protein_g, !n.is_nutrition_complete) || '沒填熱量' : '不選也可以直接開始'));
      var W = over(n ? { energy: n.energy_kcal, protein: n.protein_g } : { energy: P.meal.energy_kcal, protein: P.meal.protein_g }, n ? { energy: plus(T.energy, n.energy_kcal), protein: plus(T.protein, n.protein_g) } : T);
      LIFE.fill(warn, W.map(function (t) { return h('p', null, t); })); warn.hidden = !W.length;
    };
    if (P.meal) food = h('section', { class: 'cd eat-food' }, h('h2', null, '這一餐'), h('div', { class: 'eat-used' }, LIFE.row({ time: LIFE.hm(P.meal.occurred_at), name: P.meal.title, sub: nums(P.meal.energy_kcal, P.meal.protein_g, P.meal.is_nutrition_complete === false) || '沒填熱量' }), h('p', { class: 'm' }, '用已經記好的這一餐，只加上計時，不會再記一次。'), LIFE.btn('改選別的', function () { P.meal = null; P.touched = false; LIFE.refresh(); }, 's')), warn);
    else {
      list = E.list(P, D.foods, function () { P.touched = true; tally(); });
      food = h('section', { class: 'cd eat-food' }, h('header', null, h('h2', null, '這一餐吃什麼'), LIFE.select({ label: '餐別', options: E.TYPES, value: P.type || E.typeNow(), onchange: function (v) { P.type = v; } })), list, h('div', { class: 'eat-foot' }, sum, LIFE.btn('手填', list.typeIn, 's', 'plus')), warn);
    }
    tally();

    /* 三、多久 */
    var hint = h('p', { class: 'm eat-hint' }), slot = h('div', { class: 'eat-slot' }), say = function () {
      var c = LIFE.cfg('pace.chew_sec'), r = LIFE.cfg('pace.rest_sec'), t = Date.now(), ms = null; if (!(c > 0) || r === null) { hint.textContent = '還沒設定一口嚼幾秒、停幾秒，按右下角的設定。'; return; }
      try { ms = P.mode === 'min' ? (mins.get() === null ? null : mins.get() * 60000) : E.untilAt(P.hm, t) - t; } catch (e) { hint.textContent = P.hm ? e.message : '選一個時刻'; return; }
      var cyc = E.cycle(c, r); hint.textContent = ms === null ? '選這一餐有幾分鐘。' : (P.mode === 'min' ? '' : '還有 ' + LIFE.mins(ms / 60000) + '。') + '一口約 ' + Math.round(cyc / 1000) + ' 秒，大約能吃 ' + Math.floor(ms / cyc) + ' 口' + (usual ? '；你最近 ' + usual.meals + ' 餐平均 ' + usual.bites + ' 口' : '') + '。';
    };
    var mins = minutes(P, function () { P.touched = true; say(); });
    var put = function () {
      if (P.mode === 'min') LIFE.fill(slot, mins);
      else { if (!P.hm) P.hm = LIFE.hm(Math.ceil((Date.now() + (mins.get() || 1) * 60000) / 3e5) * 3e5); LIFE.fill(slot, LIFE.time({ label: '幾點前吃完', value: P.hm, onchange: function (v) { P.hm = v; P.touched = true; say(); } })); }
      say();
    };
    var time = h('section', { class: 'cd eat-time' }, h('header', null, h('h2', null, '多久吃完')), LIFE.seg({ label: '怎麼算', value: P.mode, options: [{ value: 'min', label: '有幾分鐘' }, { value: 'until', label: '幾點前' }], onchange: function (v) { P.mode = v; P.touched = true; put(); } }), slot, hint); put();

    LIFE.put(el, [top, food, time, h('div', { class: 'eat-go' }, LIFE.btn('開始吃', function () {
      E.start({ meal: P.meal, type: P.type || E.typeNow(), items: P.meal ? [] : list.chosen(), plan: P.mode === 'min' ? mins.get() : null, until: P.mode === 'until' ? P.hm : null });
    }, 'p', 'play'), LIFE.icBtn('gear', '節奏設定', function () { E.settings(); }))]);
  };
})(LIFE.h);
