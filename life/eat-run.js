/* 吃飯節奏：用餐中與收尾（第 3 步）。數字都由 LIFE.eat.at() 從時鐘算，這裡只負責畫
   像碼表：從 0:00 往上數，沒有剩餘時間，超過預計只用小字說多了幾分鐘。到點不響、不閃、不變色、不自己結束
   這一頁只有時間、盤子和兩顆鈕：盤子就是「吃了一口」，盤心的圓慢慢變大、變小，帶著嚼和停，不顯示秒數。其他的收在右上角。提示音與震動平常都不開，要的人自己開（在節奏設定） */
'use strict';
(function (h) {
  var E = LIFE.eat, PA = LIFE.pa, MIN = 60000, timer = null, last = null, view = null, awake = null, live = '';
  var SAY = { bite: '吃一口', chew: '慢慢嚼', rest: '放下餐具，歇一下' }, CUE = { bite: ['go', [90, 60, 90]], chew: null, rest: ['rest', 220] };

  /* ---- 時鐘：開著這個網站就一直走，切到別頁也照樣提示 ---- */
  E.wakeUp = function () { clearInterval(timer); timer = null; last = null; if (E.now && !E.now.end) { timer = setInterval(tick, 250); tick(); keepOn(); } else LIFE.wake.off('eat'); };
  var keepOn = function () { LIFE.wake.on('eat').then(function (ok) { awake = ok; if (view && view.note) view.note(); }); };
  function tick() {
    var s = E.now, t = Date.now(); if (!s || s.end) { clearInterval(timer); timer = null; return; }
    var a = E.at(s, t), stop = E.pausedNow(s), from = stop ? s.pauses[s.pauses.length - 1][0] : 0;
    /* 沒按結束就離開、很久才回來：停在收尾畫面讓人確認，不把這段時間算進去 */
    if (t - s.seen > 10 * MIN && (stop ? t - from > 120 * MIN : a.remain < -30 * MIN)) { E.patch({ end: { at: stop ? from : Math.max(a.due, s.seen), early: false, stale: true }, pct: null, seen: t }); LIFE.wake.off('eat'); if (!onPage()) bar(a, E.now); else if (LIFE.refresh) LIFE.refresh(); return; } /* 剛開頁時 app.js 還沒載入，等它自己畫 */
    if (t - s.seen > 15000) { E.patch({ seen: t }); s = E.now; }
    var key = a.nth + a.phase, seg = a.walk ? a.walk.seg : 0, turned = last && last.seg !== seg, fresh = last && t - last.t < 2000; /* 剛從背景回來就不補響 */
    if (!stop) {
      if (last && last.key !== key && fresh && CUE[a.phase] && !(a.walk && a.walk.over) && !(a.own && a.phase === 'bite')) cue(CUE[a.phase][0], turned ? [200, 80, 200] : CUE[a.phase][1]); /* 換下一樣時震得比較長 */
    }
    last = { key: key, t: t, seg: seg }; if (view && view.el.isConnected) view.paint(a, t); else if (!onPage()) bar(a, E.now);
  }
  var onPage = function () { return location.hash === '#eat'; };
  function cue(sound, buzz) { if (!E.now.quiet) LIFE.beep(sound); if (LIFE.cfg('pace.vibration_enabled') === true) LIFE.buzz(buzz); }
  /* 在別頁時，最上面那一條。字有變才重畫，才不會按不到 */
  function bar(a, s) { var t = s.end ? E.called(s.start, s.type) + '還沒記下' : E.pausedNow(s) ? '吃飯暫停中，點這裡回去' : '正在吃飯，' + E.ate(s); if (t !== live) { live = t; LIFE.live('eat', { text: t, go: function () { LIFE.go('eat'); } }); } }
  E.leave = function () { view = null; live = ''; if (E.askLeft) E.askLeft(); if (E.now) bar(E.at(E.now, E.now.end ? E.now.end.at : Date.now()), E.now); };
  document.addEventListener('visibilitychange', function () { if (!document.hidden && timer) tick(); });

  var pause = function (on) { var s = E.now, P = s.pauses.map(function (p) { return p.slice(); }), t = Date.now(); if (on === E.pausedNow(s)) return; if (on) P.push([t, null]); else P[P.length - 1][1] = t; E.patch({ pauses: P, seen: t }); last = null; LIFE.sound.ready(); if (!on) keepOn(); LIFE.refresh(); };
  var end = function (early) { var was = E.now.was; E.patch({ end: { at: Date.now(), early: early }, pct: early ? null : typeof was === 'number' && was !== 100 ? was : E.now.cut ? E.now.cut.pct : 100 }); /* 說好先吃到幾成的，預選那個比例； 本來就記過吃了幾成的，照原本的預選 */ E.wakeUp(); LIFE.refresh(); };

  E.renderRun = function (el) {
    live = ''; LIFE.store.read(['meals', 'meal_items', 'meal_shares', 'meal_pace', 'foods']).catch(function () { /* 讀不到也照樣計時 */ }); /* 先讀好，斷線時收尾也寫得成 */
    if (E.now.end) { view = null; return renderEnd(el); }
    var s = E.now, stop = E.pausedNow(s), born = Date.now();
    /* 剛換到這個畫面的半秒不收：連點「吃第一口」時，第二下不會按到別的 */
    var safe = function (fn) { return function () { if (Date.now() - born > 500) fn(); }; };
    var big = h('b', { class: 'eat-big', role: 'timer' }), due = h('span', { class: 'eat-due' }), what = h('p', { class: 'eat-what' }), nth = h('small', { class: 'eat-nth' }), say = h('b'), orb = h('i', { class: 'eat-orb' }), note = h('p', { class: 'm eat-note' }), beat = '';
    /* 盤心的圓：嚼的時候慢慢變大，歇的時候慢慢變小，一段多久就走多久 */
    var breathe = function (a, key) {
      if (key === beat) return; var first = !beat, small = .72, to = a.phase === 'chew' ? 1 : small, from = a.phase === 'chew' ? small : a.phase === 'rest' ? 1 : small, still = stop || a.walk && a.walk.over; beat = key;
      if (first || still) { orb.style.transition = 'none'; orb.style.scale = String(still && !stop ? .86 : from + (to - from) * (a.len ? 1 - a.left / a.len : 1)); void orb.offsetWidth; }
      if (!still) { orb.style.transition = 'scale ' + Math.round(a.left) + 'ms ease-in-out'; orb.style.scale = String(to); }
    };
    var tap = h('button', { type: 'button', class: 'eat-tap', onclick: safe(function () { LIFE.sound.ready(); if (stop) return pause(false); if (E.tap()) { LIFE.buzz(12); beat = ''; tick(); } }) }, PA.plate(), orb, h('span', { class: 'pa-mid' }, say, nth));
    /* 照順序吃：現在這一樣、接著是什麼（不倒數還剩幾口）；點名字看全部，要跳去哪一樣都行 */
    var S = s.segs, nowB = h('b'), nowS = h('small'), next = S ? LIFE.btn('換下一樣', safe(function () { var w = E.at(E.now, Date.now()).walk; E.jump(w.seg + 1); LIFE.sound.ready(); tick(); }), 's') : null;
    var line = S ? h('section', { class: 'eat-now' }, h('button', { type: 'button', class: 'eat-nb', title: '看全部的順序', onclick: safe(segSheet) }, nowB, nowS), next) : null;
    E.head = { title: E.typeName(s.type), sub: s.title === E.typeName(s.type) ? null : h('span', { class: 'cut' }, s.title), side: LIFE.icBtn('more', '其他', safe(moreSheet)) };
    var box = h('div', { class: 'eat-run' + (stop ? ' stop' : '') }, h('section', { class: 'eat-left' }, big, due), tap, what, line, note);
    PA.put(el, box, h('div', { class: 'pa-foot eat-btns' }, stop ? LIFE.btn('繼續吃', safe(function () { pause(false); })) : LIFE.btn('暫停', safe(function () { pause(true); })), LIFE.btn('吃完了', safe(function () { end(false); }))));
    view = { el: box, note: function () { note.textContent = awake === false ? LIFE.wake.WHY : ''; note.hidden = !note.textContent; }, paint: function (a) {
      var s = E.now, more = Math.floor(-a.remain / MIN), w = a.walk, over = !!w && w.over;
      big.textContent = LIFE.clock(Math.floor(a.active / 1000) * 1000); due.textContent = more >= 1 ? '比預計多 ' + more + ' 分鐘' : s.until ? '預計吃到 ' + LIFE.hm(s.until) : '預計 ' + s.plan + ' 分鐘';
      what.textContent = stop ? '時間停著，想繼續再繼續' : over || a.idle ? '慢慢來' : SAY[a.phase]; box.dataset.phase = stop ? 'stop' : over ? 'rest' : a.phase; breathe(a, (stop ? 'stop' : over ? 'over' : a.nth + a.phase) + (w ? w.seg : ''));
      say.textContent = stop ? '暫停中' : '吃了一口'; nth.textContent = a.own ? a.bites + ' 口' : a.bites ? '大約吃了 ' + a.bites + ' 口' : stop ? '' : '點盤子記一口';
      if (w) {
        var g0 = S[w.seg], g1 = S[w.seg + 1], cut = s.cut; nowB.textContent = over ? (cut ? '說好先吃到這裡' : '排好的都輪過一遍了') : g0.name; next.hidden = !g1;
        nowS.textContent = over ? (cut ? '剩下的可以帶走，想再吃也可以' : '想吃就繼續，吃完再按「吃完了」') : g1 ? (w.segLeft === null ? '吃完按「換下一樣」，接著是' + g1.name : '接著：' + S.slice(w.seg + 1).map(function (x) { return x.name; }).join('、')) : '最後一樣' + (cut ? '，吃到這裡就停' : '');
      }
    } };
    view.note(); view.paint(E.at(s, born), born); if (!timer) E.wakeUp();
  };
  /* 平常用不到的都在這裡 */
  function moreSheet() {
    var s = E.now, T = s.tap, go = function (fn) { return function () { w.close(); fn(); }; };
    var w = LIFE.sheet({ title: '這一餐', body: [
      PA.row({ name: '先吃到這裡', note: '沒有吃完，等一下選吃了多少', onclick: go(function () { end(true); }) }),
      s.segs ? PA.row({ name: '照順序吃', note: '看全部、換一樣吃', onclick: go(segSheet) }) : null,
      T ? PA.row({ name: '退一口', note: '剛才多按了', value: E.at(s, Date.now()).bites + ' 口', onclick: go(function () { E.untap(); tick(); }) }) : null,
      T ? PA.row({ name: '改回自動數口數', note: '照一口嚼幾秒估，不用自己按', onclick: go(function () { E.patch({ tap: null }); tick(); }) }) : null,
      LIFE.toggle({ label: '提示音（只有這一餐）', value: !s.quiet, onchange: function (v) { E.patch({ quiet: !v }); LIFE.sound.ready(); LIFE.toast(v ? '這一餐會出聲' : '這一餐不出聲'); } }),
      PA.row({ name: '節奏設定', note: '下一餐開始照新的', onclick: go(E.settings) })] });
  }

  function segSheet() {
    var w = E.at(E.now, Date.now()).walk, box = h('div', { class: 'eat-segs' }), s = LIFE.sheet({ title: '照順序吃', sub: '點一樣，就從那一樣接著吃', body: box });
    LIFE.put(box, E.now.segs.map(function (g, i) { var r = LIFE.row({ name: (i + 1) + '. ' + g.name, sub: [g.bites === null ? '沒有口數' : '共 ' + g.bites + ' 口' + (g.was ? '（本來 ' + g.was + ' 口）' : ''), '每口嚼 ' + g.chew + ' 秒', g.lvl ? E.word(E.CHEW, g.lvl) : ''].filter(Boolean).join('，'), right: i === w.seg && !w.over ? '現在' : g.bites !== null && w.done[i] >= g.bites ? '吃完了' : w.done[i] ? '吃了 ' + w.done[i] + ' 口' : '', onclick: function () { s.close(); if (i !== E.at(E.now, Date.now()).walk.seg) { E.jump(i); tick(); } } }); if (i === w.seg) r.setAttribute('aria-current', 'true'); return r; }));
  }

  /* ---- 收尾：確認吃了多少，按「記下」才寫 ---- */
  var LONG = 12 * 60 * MIN; /* 過了這麼久就不是「還沒吃完」了 */
  function renderEnd(el) {
    var s = E.now, a = E.at(s, s.end.at), foot, quick;
    var dish = PA.dish({ value: s.pct, note: function (v) { return v === null ? '拖外圈，或點下面' : E.together(s.people) ? '你那份吃完了多少' : a.bites + ' 口，拖外圈可以改'; }, onchange: function (v) { quick.set(v); E.patch({ pct: v }); s = E.now; } });
    quick = LIFE.chips({ label: '吃了多少', value: s.pct, options: [{ value: 100, label: '全部' }, { value: 75, label: '四分之三' }, { value: 50, label: '一半' }, { value: 25, label: '四分之一' }], onchange: function (v) { dish.set(v); E.patch({ pct: v }); s = E.now; } }); quick.el.className = 'pa-seg';
    var can = s.own && !s.items.length, name = s.late.length ? E.title(s.late) : s.title, none = can && !s.late.length && name === E.typeName(s.type);
    var paid = LIFE.money.box({ slim: true, meal: s.mealId, at: s.start, bill: function () { return E.billOf(s.mealId); }, value: s.payTouched ? s.spent : null, guess: s.spent, payId: s.payId, onchange: function (v) { E.patch(v ? { spent: v, payTouched: true } : { spent: null, payTouched: false }); } });
    var meal = LIFE.store.peek('meals').rows.find(function (x) { return x.id === s.mealId; }), back = function () { var m = LIFE.store.peek('meals').rows.find(function (x) { return x.id === s.mealId; }); if (m) E.patch({ people: E.peopleOf(m) }); LIFE.refresh(); }, mine = !!meal && meal.source === 'life_page', shared = mine && E.together(E.peopleOf(meal)); /* 只有自己吃時縮成一個小連結，小手機才一頁看得完 */
    E.head = { title: E.called(s.start, s.type), sub: [h('span', { class: 'eat-span' }, (E.day(s.start) ? E.fullDay(s.start) + ' ' : '') + LIFE.hm(s.start) + ' 到 ' + LIFE.hm(s.end.at) + '，' + E.about(s.end.at - s.start) + (a.pauses ? '，暫停 ' + a.pauses + ' 次' : '')), h('button', { type: 'button', class: 'pa-link', onclick: timeSheet }, '改時刻'), mine && !shared ? h('button', { type: 'button', class: 'pa-link eat-ppl', onclick: function () { E.askPeople(meal, back); } }, '幾個人吃') : null] };
    PA.put(el, h('div', { class: 'eat-end' }, s.end.stale ? h('p', { class: 'pa-note' }, '那時候沒有按結束，先記到 ' + LIFE.hm(s.end.at) + '。') : null, h('div', { class: 'eat-pct' }, dish, quick),
      h('div', { class: 'pa-rows' }, PA.row({ name: '吃了什麼', cls: 'eat-ate', value: none ? '還沒寫，點這裡補' : name, onclick: can ? lateSheet : null, plain: true }), shared ? E.peopleRow(null, meal, back) : null, E.tuneRow(meal, back), paid)),
    foot = PA.foot(PA.go('記下', function () { var v; try { v = paid.get(); } catch (e) { return LIFE.toast(e.message, { bad: true }); } if (v && v.no) E.billNo(s.mealId); if (v && v.amount && !E.now.payTouched && E.billOf(s.mealId)) E.patch({ spent: v, payTouched: true }); /* 照片上讀到的金額沒動過，按記下就是看過了 */ E.finish(); }), [Date.now() - s.end.at > LONG ? null : PA.alt('還沒吃完，繼續', function () { E.patch({ end: null, pct: null, seen: Date.now() }); E.wakeUp(); LIFE.refresh(); }), PA.alt('這一餐不記', function () { E.discard(); })]));
    LIFE.money.guard(foot, paid);
  }
  /* ---- 記好了 ---- */
  E.renderDone = function (el) {
    var d = E.done, m = LIFE.store.peek('meals').rows.find(function (x) { return x.id === d.id; }), old = E.day(d.start);
    E.head = { title: '記好了', sub: E.called(d.start, d.type) + (d.logged ? ' ' + LIFE.hm(d.start) + (m && m.energy_kcal !== null ? '，' + (E.together(E.peopleOf(m)) ? '你那份 ' : '') + E.nums(m.energy_kcal, m.protein_g, m.is_nutrition_complete === false) : '') : '，' + E.about(d.ms) + '，' + d.bites + ' 口') };
    PA.put(el, h('div', { class: 'eat-done' }, LIFE.art.svg(180, 180, '<path d="M14 92h152a76 66 0 0 1-48 62H62a76 66 0 0 1-48-62z"/><path d="M14 92c0-9 34-16 76-16s76 7 76 16"/><path d="m106 70 62-44M122 72l56-30"/>', 'pa-relief'), h('p', null, d.logged || old ? '補上了，這樣就齊了。' : '碗盤收好，休息一下。')),
      PA.foot(PA.go('回房間', PA.close), [m && m.source === 'life_page' && m.energy_kcal === null && !E.ask ? PA.alt('請 AI 算這一餐的營養', function () { E.done = null; E.askLogged(m, true); }) : null, E.canTune(m) ? PA.alt('每道吃多少', function () { E.tuneSheet(m); }) : null]));
  };
  function timeSheet() {
    var s = E.now, t = LIFE.time({ label: '幾點吃完', value: LIFE.hm(s.end.at) });
    var more = Math.round((s.end.at - E.at(s, s.end.at).due) / MIN);
    var w = LIFE.sheet({ title: '幾點吃完', sub: LIFE.hm(s.start) + ' 開始，' + (more ? '比預計' + (more > 0 ? '多 ' : '少 ') + Math.abs(more) + ' 分鐘' : '和預計的一樣'), body: LIFE.field('幾點吃完', t), foot: [LIFE.btn('改好了', function () {
      LIFE.save(function () {
        var hm = t.get(), d = LIFE.date(s.start), x = LIFE.at(d, hm).getTime(); if (hm === LIFE.hm(s.end.at)) return; if (hm === LIFE.hm(s.start)) x = s.start; else if (x < s.start) x = LIFE.at(LIFE.addDays(d, 1), hm).getTime();
        if (x > Date.now()) throw new Error(hm + ' 還沒到，或比開始還早'); E.patch({ end: Object.assign({}, s.end, { at: x }) });
      }, { sheet: w });
    }, 'p')] });
  }
  /* 直接開始的一餐，收尾時才補吃了什麼 */
  function lateSheet() {
    LIFE.store.read('foods').then(function (d) {
      var sel = { n: {}, own: [] }; E.now.late.forEach(function (x) { if (x.code) sel.n[x.code] = x.n; else sel.own.push(Object.assign({}, x)); });
      var L = E.list(sel, d.foods.map(E.whole), function () {}), w = LIFE.sheet({ title: '補上吃了什麼', sub: '照端上來的份量選', body: L, foot: [LIFE.btn('加一道', L.typeIn), LIFE.btn('就這些', function () { E.patch({ late: L.chosen() }); w.close(); LIFE.refresh(); }, 'p')] });
    }).catch(function () { LIFE.toast('現在讀不到常吃清單，等一下再試', { bad: true }); });
  }

  /* 開頁時還有沒吃完的一餐：接著算；瀏覽器要點過一次才肯出聲，所以第一下順便打開 */
  if (E.now) { E.wakeUp(); document.addEventListener('pointerdown', function () { LIFE.sound.ready(); }, { once: true }); if (!onPage()) E.leave(); }
})(LIFE.h);
