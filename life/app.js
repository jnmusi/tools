/* 把登記好的頁面擺進畫面：選單、換頁（網址 #頁面）、還沒送出的提醒、更多。最後才載入 */
'use strict';
(function (h) {
  var cur = null, args = {}, started = false, lastRead = 0, turn = 0, main = document.getElementById('main'), shown = 0;
  var OPS = { create: '', correct: '（更正）', void: '（作廢）' }, WHY = { offline: '現在沒有網路。連上以後會自己送。', net: '剛才沒有送成功，等一下會自己再送。', auth: '登入過期了。點頁面最上面的「續期」，就會接著送。', access: '這個帳號現在碰不到「生活數據」，重新選一次檔案就會接著送。', sending: '正在送。', ok: '' };

  /* 換頁：LIFE.go('eat')、LIFE.go('home', { date:'…' })。同一頁重畫用 LIFE.refresh() */
  LIFE.go = function (id, a) {
    args[id] = a; if (cur === id) { draw(id, true); return; }
    /* 每一頁記得離房間幾步，回房間就退回去那一格：手機返回鍵和「房間」鈕走同一條路，不會越疊越多 */
    var n = history.state && history.state.deep || 0;
    if (id === 'home') { if (n) history.go(-n); else { history.replaceState(null, '', location.pathname + location.search); draw('home', true); } return; }
    history.pushState({ deep: n + 1 }, '', '#' + id); draw(id, true);
  };
  /* 房間裡的東西 → 功能（代號由 house/index.js 發出） */
  LIFE.door = function (id) {
    if (id === 'eat') LIFE.go('eat'); else if (id === 'watch') LIFE.log.watch(); else if (id === 'more') more(); else LIFE.open(id);
  };
  /* 現在有沒有別的聲音要出來：午休的聲音與鬧鐘、伸展引導。有的話海浪先讓路 */
  LIFE.noisy = function () { return !!(document.querySelector('dialog.alarm[open], dialog[open] :is(.fig-run, .log-rh, .log-night)') || LIFE.track && LIFE.track.live() || window.speechSynthesis && speechSynthesis.speaking); };
  /* 房間要不要畫、後面墊什麼：在房間裡才畫；別的頁、或開著一張紙（LIFE.sheet 的 paper）時房間休息，墊離開那一刻的樣子 */
  var stage = LIFE.stage = function (fresh) { var held = LIFE.pa.held(), home = cur === 'home' && !held; document.documentElement.dataset.at = home ? 'home' : 'page'; if (window.HOUSE) window.HOUSE.show(home); LIFE.pa.on(!!LIFE.pages[cur].paper || held, fresh, !home); };
  function where() { var id = location.hash.slice(1); return LIFE.pages[id] ? id : 'home'; }
  async function draw(id, move) {
    var P = LIFE.pages[id], my = ++turn;
    if (cur && cur !== id && LIFE.pages[cur].leave) LIFE.pages[cur].leave();
    var changed = cur !== id; cur = id; nav(); stage(changed);
    var body = h('div', { class: 'pg pg-' + id }), top = P.paper ? LIFE.pa.top() : P.bare ? null : h('header', { class: 'top' }, h('div', { class: 'dt' }, h('h1', null, P.title), h('p', { class: 'm', id: 'sub' }, P.sub ? P.sub() : '')), h('div', { class: 'r', id: 'pill' }));
    try {
      var got = P.tables && P.tables.length ? await LIFE.store.read(P.tables) : null; if (my !== turn) return;
      lastRead = got && got.at || lastRead;
      await P.render(body, args[id]); if (my !== turn) return;
      if (P.paper) LIFE.pa.title(top, P.head());
      var roll = function () { return P.paper ? main.querySelector('.pa-in') : main.querySelector('.pg'); }, keepTop = changed ? 0 : (roll() || {}).scrollTop || 0;
      LIFE.fill(main, top, body); if (roll()) roll().scrollTop = keepTop; pill();
      if (move && changed) (id === 'home' ? document.getElementById('house') : main).focus({ preventScroll: true });
    } catch (e) {
      if (my !== turn) return; console.warn(e); if (P.paper) LIFE.pa.title(top, { title: P.title });
      LIFE.fill(main, top, LIFE.empty('讀不到資料：' + (e.message || e), LIFE.btn('再讀一次', function () { LIFE.refresh(true); }, 'p'))); pill();
    }
  }
  /* 重畫這一頁；fresh＝先向試算表重讀。正在輸入或計時的頁用 still() 擋掉自動重畫 */
  LIFE.refresh = async function (fresh) {
    if (fresh) { var t = ['settings'].concat((LIFE.pages[cur] || {}).tables || []); try { var r = await LIFE.store.read(t, { fresh: true }); LIFE.settings = r.settings; lastRead = r.at; if (r.stale) LIFE.toast('沒有連上，先看上次讀到的', { bad: true }); } catch (e) { console.warn(e); } }
    return draw(cur || where());
  };
  var calm = function () { return started && !document.querySelector('dialog[open]') && !(LIFE.pages[cur].still && LIFE.pages[cur].still()); };

  function nav() {
    var L = Object.keys(LIFE.pages).filter(function (k) { return LIFE.pages[k].nav; }).sort(function (a, b) { return LIFE.pages[a].order - LIFE.pages[b].order; });
    LIFE.fill(document.getElementById('nav'), L.map(function (k) { var P = LIFE.pages[k]; return h('button', { type: 'button', 'aria-current': k === cur ? 'page' : null, onclick: function () { LIFE.go(k); } }, LIFE.icon(P.icon), h('span', null, P.nav)); }),
      h('button', { type: 'button', onclick: LIFE.logMenu }, LIFE.icon('plus'), h('span', null, '記一筆')), h('button', { type: 'button', class: 'end', onclick: more }, LIFE.icon('more'), h('span', null, '更多')));
  }
  /* 記一筆：各種紀錄的入口 */
  LIFE.logMenu = function () { var s = LIFE.sheet({ title: '記一筆', body: LIFE.entryGrid(function () { s.close(); }) }); };
  LIFE.entryGrid = function (before) { return h('div', { class: 'eg' }, LIFE.entries.map(function (e) { return h('button', { type: 'button', 'data-entry': e.id, onclick: function () { if (before) before(); e.open(); } }, LIFE.icon(e.icon), h('span', null, e.name)); })); };

  /* ---- 還沒送出 ----
     試算表以外還有要送的東西（照片）：LIFE.outbox({ label:'張照片', count(){ return 還沒傳幾張 }, flush(){ 開始傳 } })。
     登入、連上網路、續期、按「現在送」時會叫 flush；張數變了叫 LIFE.pill() 更新提醒 */
  var boxes = []; LIFE.outbox = function (o) { boxes.push(o); }; LIFE.pill = function () { pill(); };
  LIFE.sendAll = function () { boxes.forEach(function (o) { if (o.count()) o.flush(); }); };
  window.addEventListener('online', LIFE.sendAll);
  var extra = function () { return boxes.filter(function (o) { return o.count(); }).map(function (o) { return o.count() + ' ' + o.label; }); };
  function pill() {
    var s = LIFE.store.status(), el = document.getElementById('pill'); if (!el) return;
    var need = s.pending && (s.stuck || s.state !== 'sending' && s.state !== 'ok' || Date.now() - shown > 2500); if (!s.pending) shown = 0; else if (!shown) shown = Date.now();
    var more = extra(); need = need || more.length;
    LIFE.fill(el, LIFE.demo ? h('span', { class: 'dm' }, '試用資料') : null, need ? h('button', { type: 'button', class: 'pd', onclick: queue }, LIFE.icon('cloud'), [s.pending ? s.pending + ' 筆' : ''].concat(more).filter(Boolean).join('、') + '還沒送出') : null);
  }
  function queue() {
    var draw = function () {
      var s = LIFE.store.status(), ex = extra(); if (!s.pending) return [h('p', null, ex.length ? '還有 ' + ex.join('、') + '沒送出，已經存在這台裝置。' : '都送出去了。')];
      return [h('p', { class: 'mt0' }, s.volatile ? '這台裝置存不下，請先不要關掉這個頁面。' : '已經存在這台裝置，關掉頁面也不會不見。', h('br'), WHY[s.state]), s.stuck ? h('p', null, '有 ' + s.stuck + ' 筆試算表不接受。試算表修好後按「現在送」，或重新開頁，會再試一次。') : null,
        s.items.slice(0, 30).map(function (x) { return LIFE.row({ time: LIFE.hm(x.occurred_at), name: ((LIFE.env.tables[x.table] || {}).label || x.table) + OPS[x.op], sub: x.why ? x.why : LIFE.dayName(LIFE.date(x.occurred_at)) }); }), s.items.length > 30 ? h('p', { class: 'm' }, '還有 ' + (s.items.length - 30) + ' 筆') : null];
    };
    var s = LIFE.sheet({ title: '還沒送出', body: draw(), foot: [LIFE.store.status().state === 'access' && !LIFE.demo ? LIFE.btn('重新選檔案', function () { LIFE.env.pick().catch(function (e) { LIFE.toast(e.message, { bad: true }); }); }) : null, LIFE.btn('現在送', function () { LIFE.store.flush({ retry: true }); LIFE.sendAll(); }, 'p')], onclose: function () { off(); } });
    var off = LIFE.store.onStatus(function () { LIFE.fill(s.body, draw()); });
  }

  /* ---- 更多 ---- */
  function more() {
    var link = function (name, note, fn) { return h('button', { type: 'button', onclick: function () { s.close(); fn(); } }, name, h('span', { class: 'm' }, note || '')); }, w = window.HOUSE && window.HOUSE.weatherText();
    var th = LIFE.seg({ label: '明暗', value: LIFE.themeNow(), options: [{ value: '', label: '跟著窗外' }, { value: 'light', label: '淺色' }, { value: 'dark', label: '深色' }], onchange: LIFE.setTheme }), n = LIFE.store.status().pending;
    var s = LIFE.sheet({ title: '更多', body: [h('div', { class: 'ml' },
      link('今天的紀錄', '看、改、補以前的', function () { LIFE.go('log'); }), link('記一筆', '餐點、花費和其他', LIFE.logMenu), link('手錶數據', '', LIFE.log.watch), link('花費', '每天和每個月', function () { LIFE.go('money'); }), link('問題回報', '哪裡怪怪的、想怎麼改', function () { LIFE.feedback(); }),
      window.HOUSE ? link('唱片機', window.HOUSE.radioOn() ? '正在放，按一下停' : '爵士電台', function () { window.HOUSE.radio(); }) : null, window.HOUSE ? link('窗外的天氣', w ? '跟著天氣' : '', function () { window.HOUSE.weather(); }) : null), LIFE.field('明暗（功能頁）', th), h('div', { class: 'ml' },
      h('button', { type: 'button', onclick: function () { s.close(); LIFE.refresh(true); } }, '重新讀取', h('span', { class: 'm' }, lastRead ? LIFE.hm(lastRead) + ' 讀的' : '')),
      h('button', { type: 'button', onclick: function () { s.close(); queue(); } }, '還沒送出', h('span', { class: 'm' }, [n ? n + ' 筆' : ''].concat(extra()).filter(Boolean).join('、') || '沒有')),
      LIFE.pages.kit ? h('button', { type: 'button', onclick: function () { s.close(); LIFE.go('kit'); } }, '元件示範') : null,
      LIFE.demo ? null : h('button', { type: 'button', onclick: function () { s.close(); leave(); } }, '登出')), h('p', { class: 'm ver' }, '生活節奏 v' + LIFE.env.version)] });
  }
  async function leave() { var n = LIFE.store.status().pending; if (!n || await LIFE.ask({ title: '還有 ' + n + ' 筆沒送出', text: '登出後仍留在這台裝置，下次登入會接著送。', ok: '登出', no: '先不要' })) LIFE.env.signOut(); }

  LIFE.start = async function () {
    if (started) return LIFE.refresh(true);
    try { await LIFE.loadCfg(); } catch (e) { console.warn(e); }
    started = true; var had = 0;
    ['hashchange', 'popstate'].forEach(function (e) { window.addEventListener(e, function () { if (where() !== cur) draw(where(), true); }); });
    LIFE.store.onStatus(function (s) { pill(); if (had && !s.pending && calm()) draw(cur); had = s.pending; });
    setInterval(pill, 5000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - lastRead > 60000 && calm()) LIFE.refresh(true); });
    var day = LIFE.date(); setInterval(function () { if (LIFE.date() !== day && calm()) { day = LIFE.date(); LIFE.refresh(true); } }, 30000); /* 過午夜換日 */
    await draw(where()); LIFE.sendAll();
  };
})(LIFE.h);
