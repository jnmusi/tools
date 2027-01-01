/* 吃飯節奏：開始吃以前的兩件事——大概吃多久（一列，點開才調），和按「吃第一口」。選餐與看報告兩個畫面共用
   按下去以前什麼都還沒寫進試算表，也沒有在計時；選到一半的記在這台，等菜時手機把頁面關掉也接得回來 */
'use strict';
(function (h) {
  var E = LIFE.eat, PA = LIFE.pa;
  E.hold = function (P) { P.touched = true; LIFE.keep('eat-pick', P); };

  /* 大概吃多久。回 { el 一列, plan(), until(), say() 品項變了重算 } */
  E.timeRow = function (P, usual, items, tip) {
    var val = h('span', { class: 'v' }), note = h('small'), card = E.timeCard(P, usual, items, tip, function () { if (draw) draw(); });
    var el = h('button', { type: 'button', class: 'pa-row eat-long', onclick: function () {
      card.say(); var s = LIFE.sheet({ title: '大概吃多久', body: card.el, foot: [LIFE.btn('節奏設定', function () { s.close(); E.settings(); }), LIFE.btn('好', function () { s.close(); }, 'p')] });
    } }, h('span', { class: 'n' }, '大概吃多久', note), val, LIFE.icon('chev'));
    var draw = function () {
      var m = P.mode === 'min' ? card.plan() : null, n = card.need(), have = P.mode === 'min' ? m : null; val.textContent = P.mode === 'until' ? '到 ' + P.hm : m === null ? '還沒選' : m + ' 分鐘';
      note.textContent = !(LIFE.cfg('pace.chew_sec') > 0) || LIFE.cfg('pace.rest_sec') === null ? '還沒設定一口嚼幾秒，點這裡設' : P.cut && n ? '先吃幾成，剩的帶走' : n && (have === null || n > have) ? '這些慢慢吃大約 ' + n + ' 分鐘' : ''; note.hidden = !note.textContent;
    };
    draw(); return { el: el, plan: card.plan, until: card.until, say: function () { card.say(); draw(); } };
  };

  /* 吃第一口。o：{ P, D, time, paid 花多少（可沒有）, items, rep 是不是看著報告 } */
  E.first = function (o) {
    if (E.now) return; var P = o.P, a = E.ask, x;
    try {
      var plan = o.time.plan(), until = o.time.until(); if (!(LIFE.cfg('pace.chew_sec') > 0) || LIFE.cfg('pace.rest_sec') === null) { LIFE.toast('先設定一口嚼幾秒、停幾秒'); return E.settings(); }
      if (until) E.untilAt(until, Date.now()); else if (plan === null) throw new Error('先選大概吃幾分鐘');
      var spent = o.paid && o.paid.get();
      if (o.rep) x = E.repMeal(P, o.D, spent); else if (!P.meal && a && a.made && a.mealId && E.mealBy(a.mealId)) { var k = E.adopt(P, o.items, Date.now(), 100); x = { spent: spent || null, meal: k, type: k.meal_type, items: [], eat: o.items.length ? o.items : E.dishes(k).map(function (r) { return E.fromRow(r); }), title: k.title }; } else { var m = P.meal || !a ? {} : E.askMeal(); x = { spent: spent || null, meal: P.meal, type: E.typeOf(P), items: P.meal ? [] : o.items, eat: P.meal ? o.items : null, title: o.items.length ? null : m.title, onmeal: m.onmeal, people: P.ppl }; }
    } catch (e) { return LIFE.toast(e.message, { bad: true }); }
    E.start(Object.assign(x, { plan: plan, until: until, cut: P.cut }));
  };
  /* 這一餐有什麼：名稱、份數、熱量、幾口；排得出順序的有編號 */
  E.menu = function (items) {
    var S = E.segs(items, LIFE.cfg('pace.chew_sec') || 0), L = S ? items.slice().sort(function (x, y) { return (x.order || 1e6) - (y.order || 1e6); }) : items;
    return h(S ? 'ol' : 'ul', { class: 'eat-menu' }, L.map(function (x) { return h('li', null, h('b', null, x.name + (x.n !== 1 ? '　' + LIFE.fmt(x.n) + ' 份' : '')), h('small', null, [E.nums(typeof x.kcal === 'number' ? x.kcal * x.n : null, typeof x.protein === 'number' ? x.protein * x.n : null), x.bites ? '約 ' + Math.round(x.bites * x.n) + ' 口' : ''].filter(Boolean).join('，') || '沒填熱量')); }));
  };
})(LIFE.h);
