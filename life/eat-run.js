/* 吃飯節奏：用餐中與收尾（第 3 步）。數字都由 LIFE.eat.at() 從時鐘算，這裡只負責畫、出聲、震動 */
'use strict';
(function (h) {
  var E = LIFE.eat, MIN = 60000, timer = null, last = null, view = null, usual = null, awake = null, live = '';
  var SAY = { bite: '吃一口', chew: '慢慢嚼', rest: '放下餐具，停一下' }, CUE = { bite: ['go', [90, 60, 90]], chew: null, rest: ['rest', 220] };

  /* ---- 時鐘：開著這個網站就一直走，切到別頁也照樣提示 ---- */
  E.wakeUp = function () { clearInterval(timer); timer = null; last = null; if (E.now && !E.now.end) { timer = setInterval(tick, 250); tick(); keepOn(); } else LIFE.wake.off(); };
  var keepOn = function () { LIFE.wake.on().then(function (ok) { awake = ok; if (view && view.note) view.note(); }); };
  function tick() {
    var s = E.now, t = Date.now(); if (!s || s.end) { clearInterval(timer); timer = null; return; }
    var a = E.at(s, t), stop = E.pausedNow(s), from = stop ? s.pauses[s.pauses.length - 1][0] : 0;
    /* 沒按結束就離開、很久才回來：停在收尾畫面讓人確認，不把這段時間算進去 */
    if (t - s.seen > 10 * MIN && (stop ? t - from > 120 * MIN : a.remain < -30 * MIN)) { E.patch({ end: { at: stop ? from : Math.max(a.due, s.seen), early: false, stale: true }, pct: null, seen: t }); LIFE.wake.off(); if (!onPage()) bar(a, E.now); else if (LIFE.refresh) LIFE.refresh(); return; } /* 剛開頁時 app.js 還沒載入，等它自己畫 */
    if (t - s.seen > 15000) { E.patch({ seen: t }); s = E.now; }
    var key = a.nth + a.phase, fresh = last && t - last.t < 2000; /* 剛從背景回來就不補響 */
    if (!stop) {
      if (last && last.key !== key && fresh && CUE[a.phase]) cue(CUE[a.phase][0], CUE[a.phase][1]);
      if (a.remain <= 0 && !s.rang) { E.patch({ rang: true }); if (fresh) cue('done', [200, 100, 200, 100, 200]); }
    }
    last = { key: key, t: t }; if (view && view.el.isConnected) view.paint(a, t); else if (!onPage()) bar(a, E.now);
  }
  var onPage = function () { return location.hash === '#eat'; };
  function cue(sound, buzz) { if (!E.now.quiet) LIFE.beep(sound); if (LIFE.cfg('pace.vibration_enabled') !== false) LIFE.buzz(buzz); }
  /* 在別頁時，最上面那一條。字有變才重畫，才不會按不到 */
  function bar(a, s) { var t = s.end ? '這一餐還沒記下，點這裡接著記' : E.pausedNow(s) ? '吃飯暫停中，點這裡回去' : '正在吃飯，' + (a.remain > 0 ? '還剩 ' + Math.ceil(a.remain / MIN) + ' 分鐘' : '預計的時間到了'); if (t !== live) { live = t; LIFE.live('eat', { text: t, go: function () { LIFE.go('eat'); } }); } }
  E.leave = function () { view = null; live = ''; if (E.now) bar(E.at(E.now, E.now.end ? E.now.end.at : Date.now()), E.now); };
  document.addEventListener('visibilitychange', function () { if (!document.hidden && timer) tick(); });

  var pause = function (on) { var s = E.now, P = s.pauses.map(function (p) { return p.slice(); }), t = Date.now(); if (on === E.pausedNow(s)) return; if (on) P.push([t, null]); else P[P.length - 1][1] = t; E.patch({ pauses: P, seen: t }); last = null; LIFE.sound.ready(); if (!on) keepOn(); LIFE.refresh(); };
  var end = function (early) { var was = E.now.was; E.patch({ end: { at: Date.now(), early: early }, pct: early ? null : typeof was === 'number' ? was : 100 }); /* 本來就記過吃了幾成的，照原本的預選 */ E.wakeUp(); LIFE.refresh(); };

  E.renderRun = function (el) {
    live = ''; LIFE.store.read(['meals', 'meal_items', 'meal_pace', 'foods']).then(function (d) { usual = E.usual(d.meal_pace); }).catch(function () { usual = null; }); /* 先讀好，斷線時收尾也寫得成 */
    if (E.now.end) { view = null; return renderEnd(el); }
    var s = E.now, stop = E.pausedNow(s), born = Date.now(), q = function (x) { return h('span', { class: x }); };
    /* 剛換到這個畫面的半秒不收：連點「開始吃」時，第二下不會按到別的 */
    var safe = function (fn) { return function () { if (Date.now() - born > 500) fn(); }; };
    var big = h('b', { class: 'eat-big', role: 'timer' }), cap = q('eat-cap'), due = q('eat-due'), verdict = h('p', { class: 'eat-verdict' }), why = h('p', { class: 'm eat-why' }), what = h('h2', { class: 'eat-what' }), nth = h('p', { class: 'eat-nth' }), dial = LIFE.dial({ size: 200, label: '還要' }), note = h('p', { class: 'm eat-note' });
    var mark = LIFE.chips({ label: '吃了多少了', none: true, value: s.mark ? s.mark.f : null, options: [{ value: .25, label: '四分之一' }, { value: .5, label: '一半' }, { value: .75, label: '四分之三' }], onchange: function (f) { E.patch({ mark: f ? { f: f, active: E.at(E.now, Date.now()).active } : null }); tick(); } });
    var hush = LIFE.icBtn('sound', '', function () { E.patch({ quiet: !E.now.quiet }); LIFE.sound.ready(); face(); LIFE.toast(E.now.quiet ? '這一餐不出聲' : '這一餐會出聲'); });
    var face = function () { var on = !E.now.quiet; LIFE.fill(hush, LIFE.icon(on ? 'sound' : 'mute')); hush.setAttribute('aria-label', on ? '關掉提示音' : '打開提示音'); hush.title = on ? '關掉提示音' : '打開提示音'; }; face();
    var box = h('div', { class: 'eat-run' + (stop ? ' stop' : '') },
      h('header', null, h('p', null, h('b', null, E.typeName(s.type)), s.title === E.typeName(s.type) ? null : h('span', null, s.title)), hush),
      h('section', { class: 'eat-left' }, cap, big, due, verdict, why),
      h('section', { class: 'eat-bite' }, what, dial, nth),
      h('section', { class: 'eat-mark' }, h('span', { class: 'fl' }, '吃到哪了？標一下，來不來得及算得更準'), mark),
      h('section', { class: 'eat-btns' }, stop ? LIFE.btn('繼續吃', safe(function () { pause(false); }), 'p', 'play') : LIFE.btn('暫停', safe(function () { pause(true); }), '', 'pause'), LIFE.btn('吃完了', safe(function () { end(false); }), stop ? '' : 'p', 'ok'), LIFE.btn('沒吃完，先結束', safe(function () { end(true); }), 't')), note);
    LIFE.put(el, box);
    view = { el: box, note: function () { note.textContent = awake === false ? LIFE.wake.WHY : ''; note.hidden = !note.textContent; }, paint: function (a, t) {
      var s = E.now, g = E.guess(s, t, usual), m = g.slack === undefined ? 0 : Math.round(Math.abs(g.slack) / MIN), late = a.remain <= 0;
      cap.textContent = late ? '超過預計' : '還剩'; big.textContent = LIFE.clock(late ? -a.remain : a.remain); box.classList.toggle('late', late);
      due.textContent = stop ? (s.until ? LIFE.hm(a.due) + ' 前要吃完，時間照走' : '時間停著') : (late ? '本來是 ' : '') + LIFE.hm(a.due) + (late ? '' : ' 前吃完');
      var bad = false;
      if (late) { verdict.textContent = '時間到了，慢慢收尾就好'; why.textContent = '吃完按「吃完了」。'; }
      else if (g.slack === undefined) { verdict.textContent = '剩下的時間大約還能吃 ' + g.more + ' 口'; why.textContent = '夠不夠還不知道：在下面標一下吃到哪了就會算。'; }
      else { bad = g.slack < 0 && m >= 1; verdict.textContent = g.need === 0 ? '照這樣差不多要吃完了' : m < 1 ? '照這樣剛好來得及' : g.slack > 0 ? '夠，照這樣會早 ' + m + ' 分鐘吃完' : '不太夠，照這樣會晚 ' + m + ' 分鐘'; why.textContent = '算法：' + g.why + '。'; }
      verdict.classList.toggle('bad', bad);
      what.textContent = stop ? '暫停中' : SAY[a.phase]; box.dataset.phase = stop ? 'stop' : a.phase; dial.tone(!stop && a.phase === 'rest' ? 'rest' : '');
      if (stop) { dial.label('已經停了'); dial.set(0, LIFE.clock(t - s.pauses[s.pauses.length - 1][0]), ''); } else { dial.label('還要'); dial.set(a.left / a.len, String(Math.ceil(a.left / 1000)), '秒'); }
      nth.textContent = '第 ' + a.nth + ' 口・吃完 ' + a.bites + ' 口';
    } };
    view.note(); view.paint(E.at(s, born), born); if (!timer) E.wakeUp();
  };

  /* ---- 收尾：確認吃了多少，按「記下」才寫 ---- */
  function renderEnd(el) {
    var s = E.now, a = E.at(s, s.end.at), diff = Math.round((a.due - s.end.at) / MIN), stat = function (k, v) { return h('div', null, h('small', null, k), h('b', null, v)); };
    var step = LIFE.stepper({ label: '吃了幾成', value: s.pct === null ? 100 : s.pct, min: 0, max: 100, step: 5, show: function (v) { return s.pct === null ? '還沒選' : s.pct + '%'; }, onchange: function (v) { set(v); } });
    var quick = LIFE.chips({ label: '吃了多少', value: s.pct, options: [{ value: 100, label: '全部' }, { value: 75, label: '四分之三' }, { value: 50, label: '一半' }, { value: 25, label: '四分之一' }], onchange: function (v) { set(v); } });
    var set = function (v) { E.patch({ pct: v }); s = E.now; step.set(v); quick.set(v); };
    var ate = h('div', { class: 'eat-ate' }, h('b', null, s.late.length ? E.title(s.late) : s.title), s.own && !s.items.length ? LIFE.btn(s.late.length ? '改' : '補上吃了什麼', lateSheet, 's', s.late.length ? null : 'plus') : null);
    LIFE.put(el, h('div', { class: 'eat-end' }, h('header', null, h('h1', null, s.end.stale ? '這一餐還沒收尾' : s.end.early ? '先吃到這裡' : '吃完了'), h('p', { class: 'm' }, s.end.stale ? LIFE.hm(s.start) + ' 開始後沒有按結束，先當作 ' + LIFE.hm(s.end.at) + ' 吃完，不對就改。' : '確認一下再記，還可以改。')),
      h('section', { class: 'cd' }, h('div', { class: 'eat-stats' }, stat('總共', LIFE.mins((s.end.at - s.start) / MIN)), stat('吃了', a.bites + ' 口'), stat('暫停', a.pauses ? a.pauses + ' 次' : '沒有')),
        h('p', { class: 'eat-span' }, h('span', null, LIFE.hm(s.start) + ' 到 ' + LIFE.hm(s.end.at) + (diff ? '，比預計' + (diff > 0 ? '早 ' : '晚 ') + Math.abs(diff) + ' 分鐘' : '，和預計的一樣')), LIFE.btn('改時刻', timeSheet, 's'))),
      h('section', { class: 'cd' }, LIFE.field('吃了什麼', ate), LIFE.field('端上來的吃了多少', h('div', { class: 'eat-pct' }, quick.el, step.el))),
      h('div', { class: 'eat-btns' }, LIFE.btn('還沒，繼續吃', function () { E.patch({ end: null, pct: null, seen: Date.now() }); E.wakeUp(); LIFE.refresh(); }), LIFE.btn('記下', function () { E.finish(); }, 'p', 'ok'), LIFE.btn('這一餐不要記', function () { E.discard(); }, 't'))));
  }
  function timeSheet() {
    var s = E.now, t = LIFE.time({ label: '幾點吃完', value: LIFE.hm(s.end.at) });
    var w = LIFE.sheet({ title: '幾點吃完', sub: LIFE.hm(s.start) + ' 開始', body: LIFE.field('幾點吃完', t), foot: [LIFE.btn('改好了', function () {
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
      var L = E.list(sel, d.foods, function () {}), w = LIFE.sheet({ title: '補上吃了什麼', sub: '照端上來的份量選', body: L, foot: [LIFE.btn('手填', L.typeIn, '', 'plus'), LIFE.btn('就這些', function () { E.patch({ late: L.chosen() }); w.close(); LIFE.refresh(); }, 'p')] });
    }).catch(function () { LIFE.toast('現在讀不到常吃清單，等一下再試', { bad: true }); });
  }

  /* 開頁時還有沒吃完的一餐：接著算；瀏覽器要點過一次才肯出聲，所以第一下順便打開 */
  if (E.now) { E.wakeUp(); document.addEventListener('pointerdown', function () { LIFE.sound.ready(); }, { once: true }); if (!onPage()) E.leave(); }
})(LIFE.h);
