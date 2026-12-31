/* 吃飯節奏：準備畫面（第 3 步）。選好餐點 → 這裡看一眼 → 按「吃第一口」才開始計時
   停在這裡時什麼都還沒寫進試算表，也沒有在計時；等菜、去拿餐具都不算。走到這裡會記在這台，手機把頁面關掉也接得回來 */
'use strict';
(function (h) {
  var E = LIFE.eat, KEY = 'eat-pick';
  E.toReady = function (P) { P.ready = true; P.touched = true; LIFE.keep(KEY, P); LIFE.refresh(); };
  var back = function (P) { P.ready = false; LIFE.keep(KEY, null); LIFE.refresh(); };

  E.renderReady = function (el, P, D, usual) {
    var a = P.meal ? null : E.ask, R = a && a.step === 'done' ? a.rep : null, wait = !!a && a.step === 'asked';
    var items = P.meal ? E.mealView(P.meal, D.meal_items).use.map(function (y) { return E.fromRow(y.r); }) : R ? R.items : wait ? [] : E.picked(P, D.foods);
    var name = P.meal ? P.meal.title : !items.length && a && a.text ? a.text : null, S = E.segs(items, LIFE.cfg('pace.chew_sec') || 0), sorted = items.slice().sort(function (x, y) { return (x.order || 1e6) - (y.order || 1e6); });
    var row = function (x) { return h('li', null, h('b', null, x.name + (x.n !== 1 ? '　' + LIFE.fmt(x.n) + ' 份' : '')), h('small', null, [E.nums(typeof x.kcal === 'number' ? x.kcal * x.n : null, typeof x.protein === 'number' ? x.protein * x.n : null), x.bites ? '約 ' + Math.round(x.bites * x.n) + ' 口' : ''].filter(Boolean).join('・') || '沒填熱量')); };
    var type = P.meal ? h('span', { class: 'm' }, E.typeName(P.meal.meal_type)) : LIFE.select({ label: '餐別', options: E.TYPES, value: P.type || E.typeNow(), onchange: function (v) { P.type = v; E.askTime(P); LIFE.keep(KEY, P); } });
    var paid = P.meal && (P.meal.source !== 'life_page' || LIFE.money.linked(P.meal.id).length) ? null : E.payBox(P), area;
    var food = h('section', { class: 'cd eat-food eat-set1' }, h('header', null, h('h2', null, '這一餐'), type), h('div', { class: 'eat-list' }, name ? h('p', { class: 'eat-said' }, name) : null, items.length ? h(S ? 'ol' : 'ul', { class: 'eat-menu' }, (S ? sorted : items).map(row)) : P.meal || name ? null : h('p', { class: 'm' }, '還沒選吃什麼，收尾時再補也可以。')), paid);
    var time = E.timeCard(P, usual, function () { return items; }, R && R.minutes ? 'AI 建議 ' + R.minutes + ' 分鐘。' : '');
    LIFE.put(el, [h('p', { class: 'eat-lead' }, h('b', null, '還沒開始計時'), '坐好、餐到了，再按「吃第一口」。'), food, time, area = h('div', { class: 'eat-go' }, LIFE.btn('回去改', function () { back(P); }), LIFE.btn('吃第一口', function () {
      if (E.now) return; var o;
      try {
        var plan = time.plan(), until = time.until(); if (!(LIFE.cfg('pace.chew_sec') > 0) || LIFE.cfg('pace.rest_sec') === null) { LIFE.toast('先設定一口嚼幾秒、停幾秒'); return E.settings(); }
        if (until) E.untilAt(until, Date.now()); else if (plan === null) throw new Error('先選大概吃幾分鐘');
        var spent = paid && paid.get();
        if (R) o = E.repMeal(P, D, spent); else { var x = P.meal ? {} : E.askMeal(); o = { spent: spent || null, meal: P.meal, type: P.type || E.typeNow(), items: P.meal ? [] : items, eat: P.meal ? items : null, title: items.length ? null : x.title, onmeal: x.onmeal }; }
      } catch (e) { return LIFE.toast(e.message, { bad: true }); }
      E.start(Object.assign(o, { plan: plan, until: until, cut: P.cut }));
    }, 'p'), LIFE.icBtn('gear', '節奏設定', function () { E.settings(); }))]); if (paid) LIFE.money.guard(area, paid);
  };
})(LIFE.h);
