/* 吃飯：現在吃還是吃完才記、幾個人吃、每道吃了多少。按鈕與畫面由 eat-pick.js、eat-ask.js、eat-run.js 擺
   ---- 怎麼算 ---- meal_items 一律是端上來的整份，不管幾個人吃。你那份 ＝ 1 ÷（大人數 ＋ 小孩數 × 小孩算幾份）
     每一道再照 meal_shares 調：自己的＝整份、沒吃＝0、少一點＝你那份的一半、差不多、多一點＝你那份的一倍半（最多整份）
     餐點表的合計 ＝ 每一道的整份 × 你吃的比例，加起來再乘 eaten_pct（你那份吃完了幾成）
   ---- 存在哪 ---- meals 的 adult_count（含自己）、child_count、child_share；只有自己吃就都留空。meal_shares 只寫和平均不同的 */
'use strict';
(function (h) {
  var E = LIFE.eat, PA = LIFE.pa, TIMES = { less: .5, same: 1, more: 1.5 }, NUT = ['energy_kcal', 'protein_g', 'fat_g', 'carb_g', 'fiber_g', 'sodium_mg'];
  E.MODES = [{ value: 'own', label: '自己的' }, { value: 'none', label: '沒吃' }, { value: 'less', label: '少' }, { value: 'same', label: '差不多' }, { value: 'more', label: '多' }];

  /* ---- 人數 ---- { adults 含自己, kids, kid 小孩算幾份 } */
  E.peopleOf = function (m) { return { adults: m && m.adult_count || 1, kids: m && m.child_count || 0, kid: m && m.child_share || .5 }; };
  E.together = function (p) { return !!p && p.adults + p.kids > 1; };
  E.cut = function (p) { return E.together(p) ? 1 / (p.adults + p.kids * p.kid) : 1; };
  E.peopleSay = function (p) { return E.together(p) ? p.adults + ' 大' + (p.kids ? ' ' + p.kids + ' 小' : '') : '只有我'; };
  E.peopleCols = function (p) { var t = E.together(p); return { adult_count: t ? p.adults : null, child_count: t ? p.kids : null, child_share: t && p.kids ? p.kid : null }; };
  E.part = function (p, mode) { return !E.together(p) || mode === 'own' ? 1 : mode === 'none' ? 0 : Math.min(1, E.cut(p) * (TIMES[mode] || 1)); };

  /* ---- 每一道 ---- 同一道有兩列（兩台同時改）時用最後寫的 */
  E.modes = function (id) { var o = {}; LIFE.store.peek('meal_shares').rows.filter(function (r) { return r.meal_id === id; }).sort(function (a, b) { return Date.parse(a.written_at) - Date.parse(b.written_at); }).forEach(function (r) { o[r.item_id] = { id: r.id, mode: r.share_mode }; }); return o; };
  E.scale = function (r, k) { if (k === 1) return r; var o = Object.assign({}, r); NUT.forEach(function (c) { if (typeof o[c] === 'number') o[c] = o[c] * k; }); return o; };
  /* 這一餐的幾列品項 → 換成你吃的那些 */
  E.portions = function (m, rows) { var p = E.peopleOf(m); if (!E.together(p)) return rows; var M = m.id ? E.modes(m.id) : {}; return rows.map(function (r) { var x = r.id && M[r.id]; return E.scale(r, E.part(p, x ? x.mode : 'same')); }); };
  /* 分著吃的一餐，要先讀到 meal_shares 才算得對 */
  E.canCount = function (m) { return !E.together(E.peopleOf(m)) || LIFE.store.peek('meal_shares').loaded; };
  /* 要重算合計，先確定這一餐的品項讀到了；沒讀到就先讀，讀不到不讓改（改了人數、合計卻沒動，之後救不回來） */
  var reading = false, withItems = function (m, go) {
    var S = LIFE.store, p = S.peek('meal_items'), has = p.rows.some(function (x) { return x.meal_id === m.id; }), lack = !has && m.energy_kcal !== null && !(S.read.at.get('meal_items') > Date.parse(m.written_at) + 999);
    if (has || p.loaded && !lack) return go(); /* 沒讀過表卻有品項＝這台剛記的，本來就齊 */
    if (reading) return; reading = true; var at = location.hash; LIFE.toast('先讀這一餐有哪幾樣…');
    S.read(['meal_items', 'meal_shares'], { fresh: lack }).then(function (r) { if (r.stale) throw new Error('stale'); if (location.hash === at) go(); }).catch(function (e) { console.warn(e); LIFE.toast('現在讀不到這一餐有哪幾樣，連上線再改', { bad: true }); }).finally(function () { reading = false; });
  };

  E.mealBy = function (id) { return LIFE.store.peek('meals').rows.find(function (x) { return x.id === id; }) || null; };
  /* 這一餐現在的合計是照哪幾樣算的。要在寫入新的人數或每道「以前」問，寫了以後比例變了就對不上
     typed：合計是他自己填的，和品項怎麼算都不合。rows：算數的那幾樣（數字不合理、他又沒說要算的，留空） */
  E.basis = function (m) {
    var V = E.mealView(m, LIFE.store.peek('meal_items').rows), typed = V.rows.length > 0 && V.mine && !/看過$/.test(m.estimated_by || '') && !V.can.some(function (n) { return E.sameNut(m, n); }), all = V.mine && E.sameNut(m, V.num(V.use, true));
    return { typed: typed, rows: V.use.map(function (y) { if (!y.odd.length || all) return y.r; var o = Object.assign({}, y.r); NUT.forEach(function (c) { o[c] = null; }); return o; }) };
  };
  /* 人數、每道、吃完幾成改了以後，合計照品項重算。回 false＝合計是他自己填的，沒有動；'later'＝還讀不到每道的設定，讀到再算；其他＝更正後的那一餐 */
  E.BYITEM = '照品項算';
  E.recount = function (id, change, basis) {
    var m = E.mealBy(id); if (!m) throw new Error('找不到這一餐，重新整理再試');
    var B = basis || E.basis(m), x = Object.assign({}, m, change), o = Object.assign({}, change), later = B.rows.length > 0 && !B.typed && !E.canCount(x);
    if (B.rows.length && !B.typed) { if (!later) Object.assign(o, E.numbers(E.portions(x, B.rows), x.eaten_pct === null ? 100 : x.eaten_pct)); if (E.together(E.peopleOf(x)) && !m.estimated_by) o.estimated_by = E.BYITEM; /* 別台也調過時，重讀會自己再算一次 */ }
    else if (!B.rows.length && change.eaten_pct !== undefined && m.eaten_pct !== 0) NUT.forEach(function (c) { if (m[c] !== null) o[c] = E.r1(m[c] * change.eaten_pct / (m.eaten_pct === null ? 100 : m.eaten_pct)); });
    if (Object.keys(o).some(function (k) { return o[k] !== m[k]; })) m = LIFE.store.correct('meals', id, o); return B.typed ? false : later ? 'later' : m;
  };
  var told = function (ok) { if (ok === false) LIFE.toast('合計是你自己填的，沒有動'); else if (ok === 'later') LIFE.toast('人數記好了，連上線再算你那份'); };

  /* ---- 幾個人吃 ---- o：{ value, onsave(人數) } */
  E.peopleSheet = function (o) {
    var p = Object.assign({}, o.value || E.peopleOf(null)), say = h('p', { class: 'eat-cut', role: 'status' }), kidBox;
    var draw = function () { var k = Math.round(E.cut(p) * 100); say.textContent = E.together(p) ? '你那份大約是全部的 ' + k + '%' : '都是你自己吃的'; kidBox.hidden = !p.kids; };
    var step = function (label, key, min) { return LIFE.stepper({ label: label, value: p[key], min: min, max: 30, step: 1, show: function (v) { return v + ' 位'; }, onchange: function (v) { p[key] = v; draw(); } }); };
    var kid = LIFE.seg({ label: '一個小孩算幾份', value: [.33, .5, 1].includes(p.kid) ? p.kid : .5, options: [{ value: .33, label: '三分之一' }, { value: .5, label: '半份' }, { value: 1, label: '一份' }], onchange: function (v) { p.kid = v || .5; draw(); } });
    kidBox = LIFE.field('一個小孩算', kid);
    var s = LIFE.sheet({ title: '幾個人吃', sub: '一起吃的菜照人數分。自己點的飲料、湯，之後在「每道吃多少」選「自己的」。', body: h('div', { class: 'eat-people' }, h('div', { class: 'eat-line' }, h('span', null, '大人（含自己）'), step('大人', 'adults', 1)), h('div', { class: 'eat-line' }, h('span', null, '小孩'), step('小孩', 'kids', 0)), kidBox, say), foot: [LIFE.btn('好', function () { s.close(); o.onsave(p); }, 'p')] }); draw();
  };
  /* 改記好的那一餐幾個人吃 */
  E.askPeople = function (m, done, P) { withItems(m, function () { E.peopleSheet({ value: E.peopleOf(m), onsave: function (p) { var ok = null; if (!LIFE.save(function () { ok = E.recount(m.id, E.peopleCols(p)); return true; })) return; told(ok); if (P) { P.ppl = p; E.hold(P); E.askTime(P); } if (done) done(); } }); }); };
  /* 一列「幾個人吃」。m 有給就是改記好的那一餐，沒有就先記在 P */
  E.peopleRow = function (P, m, done) {
    var v = m ? E.peopleOf(m) : P.ppl;
    return PA.row({ name: '幾個人吃', cls: 'eat-ppl', value: E.peopleSay(v), onclick: function () { if (m) return E.askPeople(m, done, P); E.peopleSheet({ value: v, onsave: function (p) { P.ppl = p; E.hold(P); E.askTime(P); if (done) done(); else LIFE.refresh(); } }); } });
  };

  /* ---- 每道吃多少 ---- */
  E.dishes = function (m) { return m ? E.mealView(m, LIFE.store.peek('meal_items').rows).use.map(function (y) { return y.r; }) : []; };
  E.canTune = function (m) { return !!m && m.source === 'life_page' && E.together(E.peopleOf(m)) && E.dishes(m).length > 0; };
  E.tuneSheet = function (m, done) { withItems(m, function () { tune(m, done); }); };
  var tune = function (m, done) {
    m = E.mealBy(m.id) || m; var L = E.dishes(m), p = E.peopleOf(m), old = E.modes(m.id), now = {}, sum = h('p', { class: 'eat-cut', role: 'status' });
    L.forEach(function (r) { now[r.id] = old[r.id] ? old[r.id].mode : 'same'; });
    var tell = function () { var n = E.numbers(L.map(function (r) { return E.scale(r, E.part(p, now[r.id])); }), m.eaten_pct === null ? 100 : m.eaten_pct); sum.textContent = '你那份 ' + (E.nums(n.energy_kcal, n.protein_g, n.is_nutrition_complete === false) || '沒填熱量'); };
    var s = LIFE.sheet({ title: '每道吃多少', sub: E.peopleSay(p) + '，先照人數平均。覺得某道吃特別多或特別少，再點那道。', body: h('div', { class: 'eat-tune' }, L.map(function (r) { return h('div', { class: 'eat-dish' }, h('b', null, r.item_name), LIFE.seg({ label: r.item_name + '吃多少', value: now[r.id], options: E.MODES, onchange: function (v) { now[r.id] = v || 'same'; tell(); } }).el); }), sum), foot: [LIFE.btn('好', function () {
      var ok = null; if (!LIFE.save(function () {
        var B = E.basis(E.mealBy(m.id) || m);
        L.forEach(function (r) { var o = old[r.id], v = now[r.id]; if (o ? o.mode === v : v === 'same') return; if (o) LIFE.store.correct('meal_shares', o.id, { share_mode: v }); else LIFE.store.add('meal_shares', { meal_id: m.id, item_id: r.id, share_mode: v }); });
        ok = E.recount(m.id, {}, B); return true;
      }, { sheet: s })) return; told(ok); if (done) done();
    }, 'p')] }); tell();
  };
  E.tuneRow = function (m, done) {
    if (!E.canTune(m)) return null; var M = E.modes(m.id), n = E.dishes(m).filter(function (r) { return M[r.id] && M[r.id].mode !== 'same'; }).length;
    return PA.row({ name: '每道吃多少', cls: 'eat-tuner', value: n ? '調了 ' + n + ' 道' : '平均分', onclick: function () { E.tuneSheet(m, done); } });
  };
  /* 記好的一餐：先問人數，有品項再調每一道。紀錄清單用 */
  E.shareOf = function (m, done) { withItems(m, function () { E.peopleSheet({ value: E.peopleOf(m), onsave: function (p) { var ok = null; if (!LIFE.save(function () { ok = E.recount(m.id, E.peopleCols(p)); return true; }, {})) return; var x = E.mealBy(m.id); told(ok); if (E.canTune(x)) E.tuneSheet(x, done); else if (done) done(); } }); }); };

  /* ---- 什麼時候吃的 ---- P.when：now 現在要吃、done 已經吃完；P.at：{ day, hm }，沒有就是剛剛 */
  E.isDone = function (P) { return !!P && P.when === 'done'; };
  E.whenMs = function (P) { if (!E.isDone(P) || !P.at) return Date.now(); var t = LIFE.at(P.at.day, P.at.hm).getTime(); if (t > Date.now()) throw new Error(P.at.hm + ' 還沒到，改一下時間'); return t; };
  E.typeAt = function (t) { var n = new Date(t).getHours(); return n >= 5 && n < 11 ? 'breakfast' : n >= 11 && n < 15 ? 'lunch' : n >= 17 && n < 22 ? 'dinner' : 'snack'; };
  E.typeOf = function (P) { return P && P.type || E.typeAt(E.isDone(P) && P.at ? LIFE.at(P.at.day, P.at.hm).getTime() : Date.now()); };
  E.whenSwitch = function (P) { var c = LIFE.seg({ label: '現在吃還是吃完才記', value: E.isDone(P) ? 'done' : 'now', options: [{ value: 'now', label: '現在要吃' }, { value: 'done', label: '已經吃完' }], onchange: function (v) { P.when = v || 'now'; E.hold(P); E.askTime(P); LIFE.refresh(); } }); c.el.classList.add('eat-when'); return c.el; };
  E.whenRow = function (P) {
    return PA.row({ name: '什麼時候吃的', cls: 'eat-at', value: P.at ? LIFE.dayName(P.at.day) + ' ' + P.at.hm : '剛剛', onclick: function () {
      var v = P.at || { day: LIFE.date(), hm: LIFE.hm() }, days = Array.from({ length: 31 }, function (x, i) { var d = LIFE.addDays(LIFE.date(), -i); return { value: d, label: LIFE.dayName(d) }; }), d = LIFE.select({ label: '哪一天', value: v.day, options: days }), t = LIFE.time({ label: '幾點開始吃', value: v.hm });
      var s = LIFE.sheet({ title: '什麼時候吃的', body: h('div', { class: 'eat-two' }, LIFE.field('哪一天', d), LIFE.field('幾點開始吃', t)), foot: [LIFE.btn('好', function () { try { var n = { day: d.get(), hm: t.get() }; if (LIFE.at(n.day, n.hm) > new Date()) throw new Error(n.hm + ' 還沒到，改一下時間'); P.at = n; } catch (e) { return LIFE.toast(e.message, { bad: true }); } s.close(); E.hold(P); E.askTime(P); LIFE.refresh(); }, 'p')] });
    } });
  };
  /* 你那份吃完了幾成 */
  E.ateRow = function (P) { var c = LIFE.select({ label: '吃了多少', value: P.pct === undefined || P.pct === null ? 100 : P.pct, options: [[100, '全部'], [75, '四分之三'], [50, '一半'], [25, '四分之一'], [0, '沒有吃']].map(function (x) { return { value: x[0], label: x[1] }; }), onchange: function (v) { P.pct = v; E.hold(P); if (P.retell) P.retell(); } }); return h('div', { class: 'pa-row eat-pctr' }, h('span', { class: 'n' }, '吃了多少'), c.el); };
  E.pctOf = function (P) { return typeof P.pct === 'number' ? P.pct : 100; };

  /* 為了問 AI 已經先記了一列、又按「改內容」回來的：接著用那一列，不再多記一餐 */
  E.adopt = function (P, items, t, pct) {
    var a = E.ask, old = a && a.made && a.mealId ? E.mealBy(a.mealId) : null; if (!old) return null; var k = E.askMeal();
    LIFE.store.correct('meals', old.id, Object.assign({ occurred_at: t, meal_type: E.typeOf(P), eaten_pct: pct, title: k.title || (items.length ? E.title(items) : old.title) }, P.ppl ? E.peopleCols(P.ppl) : {})); if (items.length) E.addItems(old.id, items);
    E.recount(old.id, {}); var m = E.mealBy(old.id); k.onmeal(m); return m;
  };

  /* ---- 吃完才記：存完就結束，不計時 ---- o：{ P, items, paid } */
  E.logDone = function (o) {
    if (o.sent) return; var P = o.P, m = null;
    LIFE.save(function () {
      var t = E.whenMs(P), spent = o.paid && o.paid.get(), a = E.ask ? E.askMeal() : {}; if (!o.items.length && !a.title && !a.pics) throw new Error('先寫吃了什麼，或選一樣');
      if (m = E.adopt(P, o.items, t, E.pctOf(P))) { E.paid(m, spent); o.sent = true; E.logged(m); return true; }
      m = E.addMeal({ start: t, type: E.typeOf(P), items: o.items, title: o.items.length ? null : a.title, people: P.ppl, pct: E.pctOf(P) }); if (a.onmeal) a.onmeal(m); E.paid(m, spent); o.sent = true; E.logged(m); return true;
    });
  };
  E.logged = function (m) { E.pick = null; LIFE.keep('eat-pick', null); E.done = { id: m.id, start: Date.parse(m.occurred_at), type: m.meal_type, logged: true }; };
})(LIFE.h);
