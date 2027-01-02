/* 餐點登記（第 4 步）：不從常吃清單選、直接寫一餐。樣式放 log.css */
'use strict';
(function (h) {
  var G = LIFE.log, TYPE = [['breakfast', '早餐'], ['lunch', '午餐'], ['dinner', '晚餐'], ['snack', '點心'], ['other', '其他']], tn = function (k) { var x = TYPE.find(function (t) { return t[0] === k; }); return x ? x[1] : ''; };
  var guess = function () { var t = new Date().getHours() * 60 + new Date().getMinutes(); return t < 300 ? 'snack' : t < 630 ? 'breakfast' : t < 840 ? 'lunch' : t < 1020 ? 'snack' : t < 1260 ? 'dinner' : 'snack'; }; /* 只是先幫忙選好，可以改 */
  var sheet = async function (r) {
    var items = []; if (r) try { items = (await LIFE.store.read(['meal_items', 'meal_shares'])).meal_items.filter(function (x) { return x.meal_id === r.id; }); } catch (e) { /* 讀不到品項就照原本的數字換算 */ }
    var title = LIFE.text({ label: '標題', placeholder: '這一餐吃什麼', value: r && r.title, required: true }), type = LIFE.select({ label: '餐別', value: r ? r.meal_type : guess(), options: (r && !r.meal_type ? [{ value: null, label: '沒有填' }] : []).concat(TYPE.map(function (t) { return { value: t[0], label: t[1] }; })) });
    var typed = false, hand = function () { typed = true; }, e = LIFE.num({ label: '熱量', unit: '大卡', min: 0, step: .1, onchange: hand, value: r && r.energy_kcal }), p = LIFE.num({ label: '蛋白質', unit: '公克', min: 0, step: .1, onchange: hand, value: r && r.protein_g }), place = LIFE.text({ label: '店家', placeholder: '可以不寫', value: r && r.place });
    var was = r ? r.eaten_pct : null, more = {}, MORE = LIFE.eat.MORE; /* more：脂肪、碳水、纖維、鈉沒有格子可以填，改「吃了多少」時一起換算 */
    /* 更正「吃了多少」時，熱量與蛋白質跟著換算：有品項照品項，沒有就照原本的比例 */
    var eaten = LIFE.art.ate({ none: true, blank: '沒有填', value: r ? was : 100, onchange: function (v) {
      if (!r || v === null) return; if (items.length && typed) return; /* 他剛填的數字就是吃下的，不再換算 */ if (items.length) { var m = LIFE.eat.atPct(r, items, v); MORE.forEach(function (f) { if (m[f] !== undefined) more[f] = m[f]; }); if (m.energy_kcal !== undefined) e.set(m.energy_kcal); if (m.protein_g !== undefined) p.set(m.protein_g); return; }
      var base = was === null ? 100 : was; if (!base) return; MORE.forEach(function (f) { if (r[f] !== null) more[f] = Math.round(r[f] / base * v * 10) / 10; }); [[e, r.energy_kcal], [p, r.protein_g]].forEach(function (x) { if (x[1] !== null) x[0].set(Math.round(x[1] / base * v * 10) / 10); }); } });
    var paid = LIFE.money.box({ meal: r && r.id, bill: r ? function () { return LIFE.eat.billOf(r.id); } : null, at: r && Date.parse(r.occurred_at) }), tied = null;
    var form = G.form({ table: 'meals', title: '餐點', edit: r, photo: true, whenLabel: '什麼時候開始吃', say: '記下了：餐點',
      fields: [r ? null : LIFE.btn('不知道熱量？去問 AI', function () { form.close(); var E = LIFE.eat; if (!E.now) { var P = E.pick = E.pick || E.blank(); P.when = 'done'; E.hold(P); } LIFE.go('eat'); }, 's'), r && G.mine(r) ? LIFE.btn('幾個人吃、每道吃多少', function () { form.close(); LIFE.eat.shareOf(r); }, 's') : null, LIFE.field('標題', title), h('div', { class: 'log-two' }, LIFE.field('餐別', type)), LIFE.field('吃了多少（點或拖盤子）', eaten), h('div', { class: 'log-two' }, LIFE.field('熱量', e), LIFE.field('蛋白質', p)), h('p', { class: 'm log-hint' }, '填實際吃下的；不知道就空著。'), LIFE.field('店家', place), paid],
      /* 餐點先寫、花費後寫，補送時也照這個順序。改了時刻或店家，跟著這一餐記的花費一起改 */
      save: function (v, t) { var pay = paid.get(), m; if (pay && pay.amount) LIFE.money.safe(v.place, '店家'); if (!r) { m = LIFE.store.add('meals', Object.assign(v, { occurred_at: t })); LIFE.eat.paid(m, pay); tied = pay && pay.use; return m; }
        if (t.getTime() !== Date.parse(r.occurred_at)) v.occurred_at = t; m = LIFE.store.correct('meals', r.id, v); LIFE.money.sync(m, pay, r); if (typed && items.length) LIFE.eat.sawMeal(m, LIFE.eat.mealView(m, items)); /* 看著這些品項改的：之後對方再寫才問 */ return m; },
      undo: function (m) { G.drop('meals', [m]); var L = LIFE.money.linked(m.id).filter(G.mine); G.drop('expenses', L.filter(function (x) { return x.id !== tied; })); if (tied) LIFE.money.attach(tied, null); /* 本來就記好的那一筆只拆開，不作廢 */ },
      data: function () { var m = { energy_kcal: e.get(), protein_g: p.get() }, both = m.energy_kcal !== null && m.protein_g !== null, none = m.energy_kcal === null && m.protein_g === null;
        return Object.assign(m, more, { title: title.get(), meal_type: type.get(), eaten_pct: eaten.get(), place: place.get(), is_nutrition_complete: none ? null : r && !typed ? r.is_nutrition_complete : both }, r && typed ? { estimated_by: null } : {}); } }); /* 沒有動手改數字，齊不齊就照原本的；動手改了就不再是誰估的，之後 AI 補寫也不會蓋掉 */
    /* 改了「什麼時候開始吃」，「就是這一餐」照改過的時刻找 */
    var look = function () { var d = form.el.querySelector('.wn select'), t = form.el.querySelector('.wn input'); if (!d) paid.at(Date.now()); else if (t && t.value && +d.value <= 31) paid.at(LIFE.at(LIFE.addDays(LIFE.date(), -d.value), t.value).getTime()); };
    LIFE.money.guard(form.foot, paid); form.el.addEventListener('change', look); form.el.addEventListener('click', look);
  };
  G.kind('meals', { cat: 'food', dot: 'a', label: '餐點', name: function (r) { return r.title || '沒有標題'; }, sub: function (r) { return [tn(r.meal_type), r.eaten_pct !== null && r.eaten_pct < 100 ? '吃了 ' + r.eaten_pct + '%' : '', r.place].filter(Boolean).join('・'); }, right: function (r) { return r.energy_kcal === null ? '熱量沒填' : LIFE.fmt(r.energy_kcal) + ' 大卡' + (r.is_nutrition_complete === false ? '以上' : ''); },
    more: function (r) { return [['餐別', tn(r.meal_type)], ['幾個人吃', LIFE.eat.together(LIFE.eat.peopleOf(r)) ? LIFE.eat.peopleSay(LIFE.eat.peopleOf(r)) + '，數字是你那份' : null], ['吃了多少', r.eaten_pct === null ? null : r.eaten_pct + '%'], ['熱量', G.unit(r.energy_kcal, '大卡') || '沒填'], ['蛋白質', G.unit(r.protein_g, '公克') || '沒填'], ['脂肪', G.unit(r.fat_g, '公克')], ['碳水', G.unit(r.carb_g, '公克')], ['纖維', G.unit(r.fiber_g, '公克')], ['鈉', G.unit(r.sodium_mg, '毫克')], ['誰估的', r.estimated_by], ['數字', r.is_nutrition_complete === false ? '有的沒填，合計只是下限' : null], ['店家', r.place], ['花費', LIFE.money.ofMeal(r.id)]]; }, edit: sheet, gone: function (r) { LIFE.money.gone(r.id); } });
  LIFE.entry({ id: 'meal', name: '餐點', icon: 'meal', order: 10, open: function () { sheet(); } });
})(LIFE.h);
