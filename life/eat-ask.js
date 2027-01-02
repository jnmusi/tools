/* 吃飯節奏：帶去問 AI、貼回報告、看過再去準備。常吃清單問 AI 也用這裡的照片、分享、貼上、改一樣（eat-food.js）。開場白與讀報告在 eat-report.js，順序與時間在 eat-plan.js
   ---- 流程 ---- 打這餐點了什麼（可附照片）→「請 AI 算」：手機開系統分享，文字和照片一起帶去；電腦複製好、直接開那個 AI
     → 把 AI 的回覆整份複製 → 回來按「貼上報告」→ 看過、改過 → 吃第一口（這時才寫餐點與品項）
   ---- 存在哪 ---- 問到一半的這一餐用 LIFE.keep('eat-ask') 記在這台，照片放這台的 IndexedDB；切去別的 App、頁面被重載都還在。吃第一口或說不要了才清掉
   頁面不連任何 AI。帶出去的只有開場白（他打的內容）和他選的照片 */
'use strict';
(function (h) {
  var E = LIFE.eat, PA = LIFE.pa, KEY = 'eat-ask', touch = matchMedia('(any-pointer:coarse)').matches;
  LIFE.ICONS.photo = '<path d="M4 8h3.5L9 5.8h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.4"/>'; LIFE.ICONS.share = '<path d="M12 15V4M8 7.5L12 4l4 3.5M6 11.5H5V20h14v-8.5h-1"/>'; LIFE.ICONS.paste = '<path d="M9 5H6v15h12V5h-3M9 3.5h6V7H9zM9 12h6M9 15.5h4"/>';
  /* 直接開哪些 AI：[名字, 網址, 帶文字的寫法]。2026-12 查的：前四個網址帶得了文字；Gemini 不理會、Muse 沒有這種網址，只能複製再開。
     手機常會轉去開 App，文字不一定跟著過去，所以一律也先複製好 */
  E.AIS = [['Claude', 'https://claude.ai/new', '?q='], ['ChatGPT', 'https://chatgpt.com/', '?prompt='], ['Gemini', 'https://gemini.google.com/app', ''], ['Grok', 'https://grok.com/', '?q='], ['Perplexity', 'https://www.perplexity.ai/', 'search?q='], ['Muse', 'https://muse.ai/', '']];

  /* ---------- 問到一半的這一餐 ---------- { step:'typing|asked|done', mealId 這一餐（按「請 AI 算」時就先記好的那一列）, pre 品項編號前段, made 是不是為了問才記的, text, at 幾點問的, time:{ type, mode, min, hm }, rep 報告（改過的也在這） } */
  E.ask = LIFE.keep(KEY) || null;
  var save = function (o) { E.ask = o; LIFE.keep(KEY, o); }, patch = function (o) { save(Object.assign({ step: 'typing', text: '', at: Date.now(), time: null }, E.ask, o)); };
  var timeOf = function (P) { return { type: E.typeOf(P), mode: P.mode, min: P.min, hm: P.hm, cut: P.cut, spent: P.spent, when: P.when, at: P.at, ppl: P.ppl, pct: P.pct }; };
  E.askTime = function (P) { if (E.ask) patch({ time: timeOf(P) }); };
  if (!LIFE.demo) window.addEventListener('storage', function (e) { if (e.key !== 'life-' + KEY) return; E.ask = LIFE.keep(KEY) || null; if (location.hash === '#eat' && !E.now && !document.querySelector('dialog[open]') && !(document.activeElement && document.activeElement.closest('.eat-ask'))) PX.load().then(LIFE.refresh); });

  /* ---------- 照片：先縮小、去掉拍攝資訊（LIFE.photo.shrink），存這台。這一餐的和問清單的各放一個庫，互不相干 ----------
     E.pics({ db, alt, onadd 加了一張（先把問到一半的記下來） }) → { list(), busy(), ready, thumbs(draw), add(files), files(), drop(), load() } */
  E.pics = function (o) {
    var pics = [], work = 0, dbP = null, P = {};
    var db = function () { if (!dbP) { dbP = new Promise(function (ok, no) { var r = indexedDB.open(o.db, 1); r.onupgradeneeded = function () { r.result.createObjectStore('p', { keyPath: 'k' }); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); dbP.catch(function () { dbP = null; }); } return dbP; };
    var tx = async function (mode, fn) { if (LIFE.demo) return null; var d = await db(); return new Promise(function (ok, no) { var t = d.transaction('p', mode), r = fn(t.objectStore('p')); t.oncomplete = function () { ok(r && r.result); }; t.onabort = t.onerror = function () { no(t.error || new Error('存不進去')); }; }); };
    var show = function (p) { if (!p.url) p.url = URL.createObjectURL(p.blob); return p; };
    P.list = function () { return pics; }; P.busy = function () { return work; };
    P.load = async function () { if (LIFE.demo) return; try { var L = await tx('readonly', function (s) { return s.getAll(); }); pics = (L || []).sort(function (a, b) { return a.k - b.k; }).map(show); } catch (e) { console.warn(e); } };
    P.drop = function () { pics.forEach(function (p) { if (p.url) URL.revokeObjectURL(p.url); }); pics = []; tx('readwrite', function (s) { return s.clear(); }).catch(function (e) { console.warn(e); }); };
    P.ready = P.load();
    /* 縮小要一點時間，這中間畫面可能重畫過（選完照片回到這一頁就會）：一律叫最新的那一個畫法 */
    P.add = async function (files) {
      var draw = function () { if (P.draw) P.draw(); }; work += files.length; draw(); await P.ready;
      for (var i = 0; i < files.length; i++) {
        try { var s = await LIFE.photo.shrink(files[i]), p = { k: Date.now() + pics.length + i / 100, blob: s.blob, w: s.w, h: s.h }; o.onadd(); pics.push(show(p)); await tx('readwrite', function (q) { return q.put({ k: p.k, blob: p.blob, w: p.w, h: p.h }); }).catch(function () { LIFE.toast('這台存不下照片，問完以前先別關這一頁', { bad: true }); }); }
        catch (e) { LIFE.toast(e.message, { bad: true }); } work--; draw();
      }
    };
    P.thumbs = function (draw) { count(); return pics.map(function (p) { return h('span', { class: 'eat-th' }, h('img', { src: p.url, alt: o.alt }), draw ? h('button', { type: 'button', 'aria-label': '不要這張照片', onclick: function () { pics = pics.filter(function (x) { return x !== p; }); tx('readwrite', function (s) { return s.delete(p.k); }).catch(console.warn); draw(); } }, LIFE.icon('x')) : null); }); };
    P.files = function () { return pics.map(function (p, i) { return new File([p.blob], 'meal-' + (i + 1) + '.jpg', { type: 'image/jpeg' }); }); };
    /* 附照片的鈕：一次可以挑好幾張 */
    P.button = function (draw, before) { P.draw = draw; var pick = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, 'aria-label': '附照片', onchange: function (e) { var L = Array.from(e.target.files); e.target.value = ''; if (before) before(); P.add(L); } }); P.face = LIFE.btn('', function () { pick.click(); }, 's eat-pic', 'photo'); P.face.append(h('span')); count(); return [P.face, pick]; };
    /* 超過三張時縮圖要左右滑才看得完，張數寫在鈕上 */
    var count = function () { if (P.face) P.face.querySelector('span').textContent = pics.length > 3 ? '照片，共 ' + pics.length + ' 張' : '照片，可選多張'; };
    return P;
  };
  var PX = E.pics({ db: 'life-ask', alt: '這一餐的照片', onadd: function () { patch({}); } }), ready = PX.ready;
  if (!E.ask) ready.then(function () { if (!E.ask && PX.list().length) PX.drop(); }); /* 沒有在問的，上次剩下的照片清掉 */

  /* ---------- 帶出去 ---------- 這一頁能做的只有三件事：叫出手機的分享選單、複製文字、打開網址。別的網站的對話框它碰不到
     E.out(words, files, short) → { copy(), share(), byHand(), links() }；words 是函式，按的時候才組；short 是放進網址的短版，不帶試算表 */
  E.out = function (words, files, short) {
    var O = {}; short = short || words;
    O.copy = async function () { try { await navigator.clipboard.writeText(words()); return true; } catch (e) { return false; } };
    O.byHand = function () { var t = LIFE.text({ label: '開場白', lines: 10, value: words() }); LIFE.sheet({ title: '開場白', sub: '這台不能自動複製。長按全選、複製，再貼給 AI。', body: t }); t.el.addEventListener('focus', function () { t.el.select(); }); };
    O.copied = function (say) { return O.copy().then(function (ok) { if (ok) LIFE.toast(say); else O.byHand(); }); };
    O.share = async function () {
      var ok = await O.copy(), d = { text: words() }, F = files(); if (F.length && navigator.canShare && navigator.canShare({ files: F, text: d.text })) d.files = F;
      if (!navigator.share) { if (ok) LIFE.toast('開場白複製好了，貼給 AI'); else O.byHand(); return; }
      try { await navigator.share(d); } catch (e) { if (e.name !== 'AbortError') { if (ok) LIFE.toast('分享沒有開成，開場白已經複製，到 AI 那邊貼上', { bad: true }); else O.byHand(); } }
    };
    /* 開場白太長的網址有的 AI 會開不起來，就只開首頁、靠貼上 */
    O.links = function () {
      return h('div', { class: 'eat-ais' }, E.AIS.map(function (x) { var q = x[2] ? x[1] + x[2] + encodeURIComponent(short()) : x[1]; if (q.length > 8000) q = x[1];
        return h('a', { class: 'chp', href: q, target: '_blank', rel: 'noopener noreferrer', onclick: function () { O.copy().then(function (ok) { LIFE.toast(ok ? '開場白也複製了，沒帶過去就在那邊貼上' : '沒有複製成，請按「複製開場白」', { bad: !ok }); }); } }, x[0]); }));
    };
    return O;
  };
  /* 自己常用的對話：網址存在設定 ai.chat_url，由他自己填。按下去先複製、再打開；貼上那一下要自己來 */
  var URLKEY = 'ai.chat_url', chatUrl = function () { var u = LIFE.cfg(URLKEY); return typeof u === 'string' && /^https:\/\/[^\s]+$/i.test(u) ? u : null; };
  E.chatSheet = function (done) {
    var t = LIFE.text({ label: '對話或專案的網址', placeholder: 'https://', value: LIFE.cfg(URLKEY) || '' }); t.el.type = 'url'; t.el.inputMode = 'url'; t.el.autocomplete = 'off';
    var s = LIFE.sheet({ title: '我常用的對話', sub: '例如 Claude 的某個專案、Muse 的一段對話。在那邊把網址複製過來，存一次就好。', body: LIFE.field('網址', t, '存在你的設定裡，換裝置也在。'), foot: [LIFE.cfg(URLKEY) ? LIFE.btn('拿掉', function () { keep(null); }) : null, LIFE.btn('存起來', function () { keep(t.get()); }, 'p')] });
    var keep = function (v) {
      if (v !== null) { var u = null; try { u = new URL(v); } catch (e) { /* 下面會說 */ } if (!u || u.protocol !== 'https:' || u.username || u.password) return LIFE.toast('要貼 https 開頭的完整網址', { bad: true }); v = u.href; }
      var p; if (!LIFE.save(function () { p = LIFE.setCfg(URLKEY, v, null, { value_type: 'text', unit: null, description: '問 AI 時常用的對話或專案網址' }); return true; }, { sheet: s, say: v ? '存好了' : '拿掉了' })) return; p.then(function () { if (done) done(); }).catch(console.warn);
    };
  };
  E.chatBtn = function (O, again) {
    var u = chatUrl(); if (!u) return LIFE.btn('存一個我常用的對話', function () { E.chatSheet(again); }, 's', 'plus');
    var host = new URL(u).hostname.replace(/^www\./, '');
    return h('span', { class: 'eat-mine' }, h('a', { class: 'b s', href: u, target: '_blank', rel: 'noopener noreferrer', onclick: function () { O.copy().then(function (ok) { LIFE.toast(ok ? '開場白複製好了，到那邊貼上' : '沒有複製成，請按「複製開場白」', { bad: !ok }); }); } }, '複製並打開常用的對話', h('small', null, host)), LIFE.icBtn('gear', '改常用的對話', function () { E.chatSheet(again); }));
  };
  /* 能寫試算表的走直接寫入；假資料模式、或還沒有這一餐的編號（上一版問到一半的）就只要報告。放進網址的一律是短版 */
  var brief = function () { return E.prompt(E.ask.text, PX.list().length, E.peopleOf(mealOf(E.ask.mealId))); }, mealOf = function (id) { return id ? LIFE.store.peek('meals').rows.find(function (m) { return m.id === id; }) || null : null; };
  var O = E.out(function () { var m = mealOf(E.ask.mealId); return LIFE.env.sheet && m ? E.mealWrite({ text: E.ask.text, people: E.peopleOf(m), meal: m, pre: E.ask.pre, at: E.ask.at, fix: E.ask.fix }, PX.list().length) : brief(); }, PX.files, brief);
  E.send = function (O) { return touch && navigator.share ? O.share() : O.copied('開場白複製好了，選一個 AI 貼上'); };
  /* 請 AI 算：先把這一餐記一列（只有時刻和餐別），對方才有編號可以掛、也不會另外再記一餐 */
  E.askGo = function () {
    if (PX.busy()) return LIFE.toast('照片還在縮小，等一下再按', { bad: true });
    if (!E.ask || !E.ask.text && !PX.list().length) return LIFE.toast('先打這餐點了什麼，或附一張照片', { bad: true });
    if (E.ask.made && !E.linked()) patch({ mealId: null, made: false });
    var t = Date.now(), type = E.typeOf(E.pick), text = E.ask.text.replace(/\s+/g, ' ').slice(0, 60), m = mealOf(E.ask.mealId), made = !m;
    try {
      var when = E.whenMs(E.pick), ppl = E.peopleCols(E.pick.ppl);
      if (!m) m = LIFE.store.add('meals', Object.assign({ occurred_at: when, meal_type: type, title: text || E.typeName(type), eaten_pct: 100 }, ppl));
      else if (E.ask.made) { var c = { title: text || m.title, meal_type: type }; if (E.pick.ppl) Object.assign(c, ppl); if (E.isDone(E.pick) && E.pick.at || Math.abs(Date.parse(m.occurred_at) - E.ask.at) > 60000) c.occurred_at = when; /* 從「已經吃完」改回現在吃，時間也跟著改回現在 */ if (Object.keys(c).some(function (k) { return k === 'occurred_at' ? Date.parse(m[k]) !== c[k] : m[k] !== c[k]; })) m = LIFE.store.correct('meals', m.id, c); }
    } catch (e) { return LIFE.toast(e.message, { bad: true }); }
    if (made) patch({ mealId: m.id, made: true }); E.expect({ id: m.id, at: t }); E.askedAt = t;
    patch({ step: 'asked', at: t, time: timeOf(E.pick), rep: null, pre: E.newId('meal_items', m.id, t), n0: LIFE.store.count('meal_items'), fix: null }); LIFE.refresh();
    return E.send(O);
  };
  var drop = function () { save(null); PX.drop(); };
  /* 已經記好、還沒有熱量的一餐，也可以拿去問 */
  /* done：這一餐已經吃完，問到了就好，不用再開始吃 */
  E.askLogged = function (m, done) { save({ done: !!done, step: 'typing', text: m.title === E.typeName(m.meal_type) ? '' : m.title, at: Date.now(), time: null, mealId: m.id, made: false }); if (!E.pick) E.pick = E.blank(); E.pick.meal = null; E.hold(E.pick); LIFE.refresh(); };
  /* 不問了：為了問才記的那一列一起作廢，對方已經寫的品項跟著不算 */
  var quit = function () { var a = E.ask, m = a.made && mealOf(a.mealId); if (m) { LIFE.store.correct('meals', m.id, { void: true }); LIFE.money.gone(m.id); } if (a.mealId) E.forget(a.mealId); drop(); LIFE.refresh(); };
  /* 用這一餐往下走：照片掛上去，問的那一份收掉（品項晚點到，照樣會補進這一餐） */
  E.askUse = function (ready) { var m = mealOf(E.ask.mealId); if (!m) { drop(); return LIFE.refresh(); } var L = PX.list().slice(); if (L.length) LIFE.photo.attach('meals', m, L); drop(); if (!ready) { E.pick = null; LIFE.toast('記好了'); return LIFE.refresh(); } E.pick.meal = m; E.hold(E.pick); LIFE.refresh(); };
  E.askLost = function () { save(null); PX.drop(); }; /* 那一餐在別處作廢了 */
  E.askType = function (v) { var m = E.ask && mealOf(E.ask.mealId); if (m && E.ask.step === 'asked') LIFE.store.correct('meals', m.id, { meal_type: v }); };
  /* 開始吃的時候，把打的內容當標題、照片掛上去 */
  E.askMeal = function () { var a = E.ask; return { pics: PX.list().length, title: a && a.text ? a.text.replace(/\s+/g, ' ').slice(0, 60) : null, onmeal: function (m) { var L = PX.list().slice(); if (L.length) LIFE.photo.attach('meals', m, L); drop(); } }; };

  /* ---------- 畫面：打點了什麼 ---------- 一行字加一顆照片；打了字或附了照片，才出現「請 AI 算」 */
  /* 按「請 AI 算」時已經先記了一列，再按「改內容」回來：現在寫的是改那一餐，還是另外一餐？畫面上看得到、也改得了。
     沒選的話：改了不到一小時＝同一餐；隔更久，或對方已經寫進來、他又把字清光＝另外一餐。上一餐不可以被下一餐蓋掉 */
  E.linked = function () {
    var a = E.ask, m = a && a.made && mealOf(a.mealId) || null; if (!m || a.step !== 'typing') return m; if (a.link) return a.link === 'same' ? m : null;
    if (a.wiped && LIFE.store.peek('meal_items').rows.some(function (x) { return x.meal_id === m.id && x.source !== 'life_page'; })) return null; return Date.now() - (a.edit || a.at) < 36e5 ? m : null;
  };
  var bare = function () { var a = E.ask; return !!a && !a.text && !PX.list().length && !PX.busy(); };
  /* 字和照片都清空了：草稿不留。還在改同一餐的先留著，重打或改選清單才接得上 */
  var blank = function () { if (!bare()) return; if (!E.linked()) return save(null); if (!E.ask.wiped) { patch({ wiped: true }); if (!E.linked()) save(null); } };
  /* 清空以後離開這一頁，就是不改了 */
  E.askLeft = function () { if (bare() && E.ask.made && E.ask.step === 'typing') save(null); };
  ready.then(E.askLeft);
  var linkRow = function () {
    var a = E.ask, m = a && a.step === 'typing' && a.made && mealOf(a.mealId); if (!m) return null; var on = E.linked(), at = LIFE.hm(m.occurred_at), name = m.title === E.typeName(m.meal_type) ? m.title : '「' + m.title + '」';
    return [h('span', null, on ? '正在改 ' + at + ' 記的' + name : '會另外記一餐，' + at + ' 的' + name + '不動'), LIFE.btn(on ? '另外記一餐' : '改那一餐', function () { if (E.pick) E.hold(E.pick); patch({ link: on ? 'new' : 'same' }); blank(); LIFE.refresh(); }, 't s')];
  };
  E.askLine = function (alone, beside) { /* beside：放在照片旁邊的鈕 */
    var i = h('textarea', { class: 'inp wd', rows: 2, 'aria-label': '這餐點了什麼', placeholder: '吃了什麼？可以一次寫好幾道，再請 AI 算營養', value: E.ask ? E.ask.text : '', oninput: function () { if (E.pick) E.hold(E.pick); patch({ text: i.value.trim() }); if (!alone) blank(); } });
    var link = h('div', { class: 'eat-link' }), box = h('span', { class: 'eat-ths' }), draw = function () { LIFE.fill(box, PX.thumbs(draw), PX.busy() ? h('small', { class: 'm' }, '縮小中…') : null); tell(); if (!alone) blank(); };
    var warn = h('p', { class: 'm eat-send' }, E.sheetWarn()), go = alone ? null : LIFE.btn('請 AI 算', E.askGo, 's'), top = h('div', { class: 'eat-askb' }, box, go), more = h('div', { class: 'eat-askb eat-askp' }, PX.button(draw, function () { if (E.pick) E.hold(E.pick); }), beside), tell = function () { var any = !!i.value.trim() || PX.list().length || PX.busy(); top.hidden = alone ? !PX.list().length && !PX.busy() : !any; var k = alone ? null : linkRow(); link.hidden = !k; LIFE.fill(link, k); if (!alone && E.payRe && i.isConnected) E.payRe(); /* 改成另外一餐了：上一餐的金額不跟過去 */ warn.hidden = !warn.textContent || !any; }; i.addEventListener('input', tell); tell(); ready.then(draw);
    return h('div', { class: 'eat-ask' }, h('div', { class: 'eat-askl' }, i), top, warn, more, link);
  };
  /* ---------- 畫面：記好的一餐，補上營養 ---------- */
  E.renderTell = function (el, ctx, title) {
    E.head = { title: title, sub: '補上營養' };
    PA.put(el, h('div', { class: 'eat-food eat-tell' }, h('p', { class: 'pa-note' }, '寫下吃了什麼、大概多少，或附照片，都可以好幾道、好幾張。AI 會把熱量和營養寫進這一餐。'), E.askLine(true)), PA.foot(PA.go('請 AI 算', E.askGo), [PA.alt('先不要', function () { drop(); LIFE.refresh(); })]));
  };
  /* ---------- 畫面：等 AI 寫好、收到了 ---------- */
  E.renderAsked = function (el, P, ctx, title) {
    var a = E.ask, D = ctx.D, mine = a.mealId ? D.meal_items.filter(function (x) { return x.meal_id === a.mealId && x.source !== 'life_page'; }) : [], fresh = mine.some(function (x) { return (x._from || x.id).indexOf(a.pre) === 0; }), got = a.mealId ? { rows: mine, fresh: fresh, lost: E.mealLost(a.mealId, a.pre, a.n0) } : null;
    if (got && (a.see && !fresh && !got.lost.length || !got.rows.length && !got.lost.length)) got = null;
    var eat = function () { if (E.ask.mealId) E.askUse(true); else { patch({ step: 'typing' }); E.hold(P); LIFE.refresh(); } }, leave = function () { E.askUse(false); if (ctx.timed) PA.close(); };
    E.head = { title: title, sub: got ? got.rows.length ? '收到了' : '有寫進來，但格式不對' : LIFE.env.sheet ? '等 AI 寫進來' : '等 AI 的報告' };
    /* 吃完才記的：收到就在這裡看人數、每道、金額，按「記下」結束 */
    var late = E.isDone(P) && !ctx.timed && a.made && a.mealId, m = late && mealOf(a.mealId), paid = m ? E.payBox(P) : null, sent = false, done = function () { if (sent) return; LIFE.save(function () {
      var spent = paid.get(), pct = E.pctOf(P), x = mealOf(a.mealId); if (!x) throw new Error('這一餐在別處作廢了'); if (pct !== (x.eaten_pct === null ? 100 : x.eaten_pct)) E.recount(x.id, { eaten_pct: pct });
      E.paid(x, spent); var k = E.askMeal(); k.onmeal(x); E.logged(x); sent = true; return true;
    }); };
    if (m) {
      var body = h('div', { class: 'eat-food' }, h('div', { class: 'pa-rows eat-who' }, E.peopleRow(P, m), got && got.rows.length ? E.tuneRow(m) : null, E.ateRow(P)), paid, got ? E.askGot(got, D.meal_items) : E.askWait()), foot = PA.foot(got && got.rows.length || !LIFE.env.sheet ? PA.go('記下', done) : PA.go('看寫好了沒', function () { E.look(true); }), [got && got.rows.length ? null : LIFE.env.sheet ? PA.alt('先記下，寫好會自己補上', done) : PA.alt('貼上結果', E.paste), PA.alt('這一餐不要了', askDrop)]);
      PA.put(el, body, foot); LIFE.money.guard(foot, paid); E.payUp(body, paid); return;
    }
    if (got) return PA.put(el, h('div', { class: 'eat-food' }, E.askGot(got, D.meal_items)), PA.foot(ctx.timed ? PA.go('好', leave) : got.rows.length ? PA.go('就吃這些', eat) : PA.go('不等了，先吃', eat), [ctx.timed ? null : PA.alt('先記著，晚點吃', leave), PA.alt('這一餐不要了', askDrop)]));
    PA.put(el, h('div', { class: 'eat-food' }, E.askWait()), PA.foot(LIFE.env.sheet ? PA.go('看寫好了沒', function () { E.look(true); }) : PA.go('貼上結果', E.paste), [ctx.timed ? PA.alt('先這樣', leave) : PA.alt('不等了，先吃', eat), PA.alt('不問了', quit)]));
  };
  var askDrop = function () { LIFE.ask({ title: '這一餐不要了？', text: '會作廢這一頁記的那一餐，對方寫的品項跟著不算。', ok: '作廢', no: '留著', danger: true }).then(function (y) { if (!y) return; E.ask.made = true; quit(); LIFE.toast('作廢了'); }); };
  E.askWait = function () {
    var a = E.ask, th = h('div', { class: 'eat-ths' }); ready.then(function () { LIFE.fill(th, PX.thumbs()); th.hidden = !PX.list().length; });
    return h('div', { class: 'eat-wait' }, h('div', { class: 'eat-saidr' }, h('p', { class: 'eat-said' }, a.text || '（用照片問）', h('small', null, LIFE.dayName(LIFE.date(a.at)) + ' ' + LIFE.hm(a.at) + ' 問的')), LIFE.btn('改內容', function () { patch({ step: 'typing', edit: Date.now(), link: null, wiped: false }); LIFE.refresh(); }, 't s')), th,
      h('p', { class: 'm' }, LIFE.env.sheet ? a.fix ? '等對方重寫 ' + a.fix.length + ' 列。' + (a.fix.some(function (x) { return x.fix; }) ? '要貼給原本那個 AI（' + a.fix.find(function (x) { return x.fix; }).src + '），舊的或新的對話都可以。' : '貼回剛才那段對話，或貼到新的對話都可以。') : '把問題交給 AI，它寫好以後回到這一頁，會自己讀到。' : '試用資料不會寫進試算表，請貼回報告。'),
      E.outBox(O, PX.list().length, LIFE.refresh, E.paste));
  };

  /* ---------- 畫面：收到了 ---------- 對方寫了什麼明列出來。單獨一樣是對方那一列，這一頁改不了；要改的是這一餐的合計 */
  /* 一樣東西：寫了什麼、把握多少、哪裡不對 */
  E.gotRow = function (y) {
    var x = y.r, I = E.fromRow(x), bad = (x._bad || []).map(function (b) { return E.whyText(b) + '。這一格先不算'; }).concat(y.odd.map(function (t) { return t + '。這一樣先不算'; }));
    return h('div', { class: 'eat-got' }, h('b', null, x.item_name || '沒有名稱', x.portion_desc ? h('small', { class: 'm' }, '　' + x.portion_desc) : null), h('p', null, E.NUT.map(function (f) { return I[f.k] === null ? f.label + '沒寫' : f.label + ' ' + LIFE.fmt(I[f.k]) + ' ' + f.unit; }).join('・')), h('p', { class: 'm' }, [x.confidence ? '把握' + E.word(E.CONF, x.confidence) : y.ai ? '沒說把握' : '', E.unbill(x.note)].filter(Boolean).join('・')), bad.length ? h('ul', { class: 'eat-flags' }, bad.map(function (t) { return h('li', { class: 'bad' }, t); })) : null);
  };
  /* 沒收進去的一列：是哪一列、為什麼 */
  E.lostRow = function (b) { return h('div', { class: 'eat-got' }, h('b', null, '有一列沒收：' + (b.row.item_name || b.row.food_name || '沒有名稱')), h('ul', { class: 'eat-flags' }, b.bad.map(function (y) { return h('li', { class: 'bad' }, E.whyText(y)); })), h('p', { class: 'm' }, '試算表第 ' + (b.i + 2) + ' 列。沒有算進去，別的也沒有被改到。')); };
  /* 這一餐收到的全部。redo 有給就能請對方重寫沒收好的幾列 */
  E.mealBody = function (m, items, lost, redo) {
    var V = E.mealView(m, items), n = function (k) { return m[k] === null ? '—' : LIFE.fmt(m[k]); }, less = m.is_nutrition_complete === false ? '至少 ' : '', cell = V.ai.filter(function (y) { return y.r._bad.length && y.r._raw; }).map(function (y) { return y.r._raw; }), all = (lost || []).concat(cell);
    return [V.rows.length ? h('p', { class: 'eat-said' }, m.title, h('small', null, (V.runs.length > 1 ? '' : (V.ai.length ? LIFE.log.from(V.ai[0].r) + ' 寫了 ' + V.ai.length + ' 樣，' : '')) + (V.mine && !/看過$/.test(m.estimated_by || '') ? '合計是你填的 ' : '合計 ') + less + n('energy_kcal') + ' 大卡・蛋白質 ' + less + n('protein_g') + ' 克')) : null, E.mealAsk(m, V, LIFE.refresh),
      V.runs.length > 1 ? V.runs.map(function (x, i) { return [h('p', { class: 'eat-run2' }, '第 ' + (i + 1) + ' 份・' + x.who + (V.mine && V.use === x.rows ? '（用這一份）' : '')), x.rows.map(E.gotRow)]; }) : V.rows.map(E.gotRow), (lost || []).map(E.lostRow),
      h('div', { class: 'eat-two' }, all.length && redo ? LIFE.btn('請對方重寫這 ' + all.length + ' 列', function () { redo(all); }, 's') : null, LIFE.btn('改合計', function () { LIFE.log.kinds.meals.edit(m); }, 's'))];
  };
  /* 只重寫沒收好的幾列：給新的編號，原本那幾列不再提。話會分享或複製，貼到舊的或新的對話都行 */
  E.askRedo = function (L) { var t = Date.now(); patch({ step: 'asked', at: t, fix: E.fixList(L), pre: E.newId('meal_items', E.ask.mealId, t, true), n0: LIFE.store.count('meal_items'), see: true }); E.askedAt = t; E.expect({ id: E.ask.mealId, at: t }); LIFE.refresh(); return E.send(O); };
  E.askGot = function (G, items) {
    var a = E.ask, m = mealOf(a.mealId);
    return h('div', { class: 'eat-wait eat-gots' }, a.fix && !G.fresh ? h('p', { class: 'm' }, '重寫的還沒讀到。', LIFE.btn('再看要貼的話', function () { a.see = true; LIFE.refresh(); }, 't s')) : null, E.mealBody(m, items, G.lost, E.askRedo));
  };
  /* 已經收掉的一餐，之後又有要他決定的：清單最上面多一行，點開看 */
  E.mealBar = function (meals, items) {
    var m = meals.filter(function (x) { return x.source === 'life_page' && !(E.ask && E.ask.mealId === x.id) && items.some(function (y) { return y.meal_id === x.id && y.source !== 'life_page'; }); }).find(function (x) { var V = E.mealView(x, items); return V.clash || V.ask; }); if (!m) return null;
    return h('button', { type: 'button', class: 'eat-bar', onclick: function () { var s = LIFE.sheet({ title: m.title, body: [] }), V = E.mealView(m, items); LIFE.fill(s.body, E.mealAsk(m, V, function () { s.close(); LIFE.refresh(); }), V.rows.map(E.gotRow)); } }, h('span', null, '「' + m.title + '」AI 寫的要看一下'), h('b', null, '打開'));
  };

  /* ---------- 貼上報告 ---------- 一鍵讀剪貼簿；瀏覽器不給就開一格讓他貼，貼上去馬上讀 */
  var take = function (text) {
    var r = E.parseReport(text); if (!r) return E.isPrompt(text) ? '這是開場白，不是回覆。到 AI 那邊複製它回的那一份。' : /已寫入|寫好了/.test(text) ? '對方說已經寫入了，不用貼。按「看寫好了沒」。' : text.trim() ? '讀不出這是哪一餐的報告。要整份複製，從「飲食報告開始」到「結束」。' : '剪貼簿是空的。';
    E.pick.touched = true; patch({ step: 'done', rep: r, time: E.ask && E.ask.time || timeOf(E.pick) }); return '';
  };
  /* 一鍵讀剪貼簿，讀不到就開一格讓他貼。o：{ take(文字) 讀得懂回空字串、否則回原因, done() 讀好以後, title, btn } */
  E.pasteBox = async function (o) {
    var t = null, why = ''; try { t = await navigator.clipboard.readText(); } catch (e) { why = '瀏覽器沒有讓這一頁讀剪貼簿。長按下面那格，選「貼上」。'; }
    if (t !== null) { why = o.take(t); if (!why) return o.done(); }
    var i = h('textarea', { class: 'inp wd', rows: 9, 'aria-label': 'AI 的回覆', placeholder: '貼在這裡', oninput: function (e) { if (e.inputType === 'insertFromPaste' || i.value.length > 80) go(true); } }), msg = h('p', { class: 'eat-msg', role: 'status' }, why);
    var go = function (quiet) { var no = o.take(i.value); if (no) { if (!quiet || i.value.length > 80) msg.textContent = no; return; } s.close(); o.done(); }, s = LIFE.sheet({ title: o.title, body: [msg, i], foot: [LIFE.btn(o.btn, function () { go(false); }, 'p')] });
  };
  E.paste = function () { return E.pasteBox({ take: take, title: '貼上 AI 的報告', btn: '讀這份報告', done: function () { LIFE.toast('讀到 ' + E.ask.rep.items.length + ' 樣'); LIFE.refresh(); } }); };

  /* ---------- 畫面：看報告 ---------- */
  var NUT = E.NUT, val = function (x) { return x === null ? '—' : LIFE.fmt(x); };
  /* 改一樣、加一樣。改過的欄就不再標「AI 給範圍」那類提醒 */
  /* o：{ item, add 是新的一樣, flags, food 清單上的（不用填順序，要選數字來源）, ondel 拿掉（可沒有）, onsave() } */
  E.editItem = function (o) {
    var x = o.item, flags = o.flags, N = function (k, label, unit, max) { return { k: k, c: LIFE.num({ label: label, unit: unit, min: 0, max: max || 99999, step: k === 'bites' || k === 'chewSec' || k === 'order' ? 1 : .1, value: x[k], width: '4.6em' }), label: label }; };
    var name = LIFE.text({ label: '名稱', value: x.name, required: true }), portion = LIFE.text({ label: '份量說明', value: x.portion, placeholder: '例：一碗約 200 克' }), L = NUT.map(function (f) { return N(f.k, f.label, f.unit); }).concat([N('bites', '口數', '口', 500), N('chewSec', '每口嚼', '秒', 300)], o.food ? [] : [N('order', '順序', '', 50)]);
    var none = [{ value: null, label: '沒有填' }], chew = LIFE.select({ label: '難嚼程度', value: x.chew, options: none.concat(E.CHEW) }), conf = LIFE.select({ label: '把握度', value: x.conf, options: none.concat(E.CONF) }), basis = o.food ? LIFE.select({ label: '數字來源', value: x.basis || 'estimate', options: E.BASIS }) : null;
    var s = LIFE.sheet({ title: o.add ? '加一樣' : x.name || '沒有名稱', sub: o.add ? '數字是端上來的整份，不知道就空著' : x.why, body: [flags.length ? h('ul', { class: 'eat-flags' }, flags.map(function (f) { return h('li', { class: f.bad ? 'bad' : '' }, f.text); })) : null, LIFE.field('名稱', name), LIFE.field('份量', portion), h('div', { class: 'eat-grid' }, L.map(function (n) { return LIFE.field(n.label, n.c); }), LIFE.field('難嚼程度', chew), LIFE.field('把握度', conf), basis ? LIFE.field('數字來源', basis) : null)],
      foot: [o.ondel ? LIFE.btn('拿掉這樣', function () { if (o.ondel() !== false) s.close(); }) : null, LIFE.btn('改好了', function () {
        var v; try { v = { name: name.get(), portion: portion.get(), chew: chew.get(), conf: conf.get() }; if (basis) v.basis = basis.get(); L.forEach(function (n) { v[n.k] = n.c.get(); }); } catch (e) { return LIFE.toast(e.message, { bad: true }); }
        if (v.order === 0) v.order = null; Object.keys(v).forEach(function (k) { if (v[k] !== x[k]) delete x.hint[k]; }); Object.assign(x, v); s.close(); o.onsave();
      }, 'p')] });
  };
  var edit = function (R, i, flags) {
    var x = i < 0 ? E.newItem() : R.items[i], redo = function () { patch({ rep: R }); LIFE.refresh(); };
    E.editItem({ item: x, add: i < 0, flags: flags, onsave: function () { if (i < 0) R.items.push(x); redo(); }, ondel: i < 0 ? null : function () { if (R.items.length < 2) { LIFE.toast('只剩這一樣了，不要這份就按「換一份」', { bad: true }); return false; } R.items.splice(i, 1); redo(); } });
  };
  var again = function () { var s = LIFE.sheet({ title: '換一份', body: h('div', { class: 'ml' }, [['重新貼報告', function () { E.paste(); }], ['回去再問一次', function () { patch({ step: E.ask.text || PX.list().length ? 'asked' : 'typing', rep: null }); LIFE.refresh(); }], ['這份不要了', quit]].map(function (x) { return h('button', { type: 'button', onclick: function () { s.close(); x[1](); } }, x[0]); })) }); };
  /* 存進常吃：同名的已經有就不動它，也不加第二個 */
  var toFoods = function (items, foods, place, by) {
    var n = 0; items.forEach(function (x) { if (!x.name || foods.some(function (f) { return f.food_name === x.name; })) return; var f = LIFE.store.add('foods', { food_name: x.name, serving_desc: x.portion, energy_kcal: x.kcal, protein_g: x.protein, fat_g: x.fat, carb_g: x.carb, fiber_g: x.fiber, sodium_mg: x.sodium, est_bite_count: x.bites > 0 ? x.bites : null, chew_level: x.chew, est_chew_sec: x.chewSec, eat_order: x.order, confidence: x.conf, place: place, nutrition_basis: E.anyNum(x) ? x.basis || 'estimate' : null, estimated_by: E.anyNum(x) ? by || 'AI' : null, estimated_on: E.anyNum(x) ? LIFE.date() : null }); x.code = f.food_code; foods.push(f); n++; }); return n;
  };
  /* 看過的報告 → 寫一餐要的東西（會順便存進常吃，只在真的要寫的時候叫）。「先記下」和準備畫面的「吃第一口」共用 */
  E.repMeal = function (P, D, spent) {
    var R = E.ask.rep; if (R.items.some(function (x) { return !x.name; })) throw new Error('有一樣沒有名稱，點它補上');
    var id = E.ask.mealId, m = E.askMeal(); if (E.ask.keep) toFoods(R.items, D.foods, R.place, R.by);
    var extra = { place: R.place, estimated_by: R.by, suggested_min: R.minutes, order_reason: R.reason }, old = mealOf(id), pct = old && old.eaten_pct !== null ? old.eaten_pct : 100, o = { type: old && !E.ask.made ? old.meal_type : P.type || old && old.meal_type || E.typeOf(P), people: P.ppl, items: R.items, title: m.title || E.title(R.items), extra: extra, onmeal: m.onmeal, spent: spent };
    if (!old) return o; /* 按「請 AI 算」時已經記了一列：品項掛上去、合計更正進去，不另外記。早就記好的一餐，餐別照原本的、合計照當時吃了多少算 */
    E.addItems(id, R.items); o.meal = LIFE.store.correct('meals', id, Object.assign({ title: o.title, meal_type: o.type }, E.numbers(E.portions(old, E.rows(R.items)), pct), extra)); E.forget(id); o.eat = R.items; o.items = []; return o;
  };
  E.renderReport = function (el, P, ctx, title) {
    var D = ctx.D, R = E.ask.rep, F = E.check(R), S = E.sums(R.items), bad = F.filter(function (f) { return f.bad; }), chew = LIFE.cfg('pace.chew_sec') || 0, rest = LIFE.cfg('pace.rest_sec') || 0;
    var say = function (f) { var s = S[f.k]; return f.k === 'kcal' ? (s.v === null ? '沒有熱量' : (s.less ? '至少 ' : '') + val(s.v) + ' 大卡') : f.label + ' ' + (s.v === null ? '—' : (s.less ? '至少 ' : '') + val(s.v) + ' ' + f.unit); };
    var top = h('details', { class: 'eat-sums' }, h('summary', null, NUT.slice(0, 2).map(say).join('，'), h('small', null, '其他營養')), h('p', null, NUT.slice(2).map(say).join('，')));
    var order = R.items.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return (a.x.order || 1e6) - (b.x.order || 1e6) || a.i - b.i; });
    var rows = order.map(function (y, n) {
      var x = y.x, mine = F.filter(function (f) { return f.i === y.i; }), g = chew ? E.segs([x], chew) : null, warn = mine.some(function (f) { return f.bad; });
      return h('button', { type: 'button', class: 'eat-row' + (warn ? ' bad' : ''), onclick: function () { edit(R, y.i, mine); } }, h('i', { class: 'eat-no' }, n + 1), h('span', null, h('b', null, x.name || '沒有名稱'),
        h('small', null, [x.kcal === null ? '沒有熱量' : LIFE.fmt(x.kcal) + ' 大卡', x.bites ? x.bites + ' 口' + (g ? '，大約 ' + Math.max(1, Math.round(E.segMs(g[0], rest) / 60000)) + ' 分鐘' : '') : '沒有口數', x.chew === 'tough' ? '難嚼' : '', x.conf === 'low' ? 'AI 說沒把握' : ''].filter(Boolean).join('，'))), warn ? h('em', null, '看一下') : LIFE.icon('chev'));
    });
    var all = function () { var s = LIFE.sheet({ title: '要看一下的地方', sub: '數字沒有被改過；點一樣東西就能改', body: h('ul', { class: 'eat-flags' }, F.slice().sort(function (a, b) { return b.bad - a.bad; }).map(function (f) { return h('li', { class: f.bad ? 'bad' : '' }, f.i < 0 ? null : h('b', null, (R.items[f.i].name || '第 ' + (f.i + 1) + ' 樣') + '：'), f.text, f.dup ? LIFE.btn('拿掉重複的', function () { R.items.splice(f.i, 1); patch({ rep: R }); s.close(); LIFE.refresh(); }, 's') : null); })), foot: [LIFE.btn('知道了', function () { s.close(); }, 'p')] }); };
    var T = ctx.T, old = mealOf(E.ask.mealId), mineOf = function (v) { return v === null ? null : E.r1(v * E.cut(old ? E.peopleOf(old) : P.ppl)); }, W = E.over({ energy: mineOf(S.kcal.v), protein: mineOf(S.protein.v) }, { energy: E.plus(T.energy, mineOf(S.kcal.v)), protein: E.plus(T.protein, mineOf(S.protein.v)) });
    var keep = LIFE.toggle({ label: '存進常吃清單', value: E.ask.keep, onchange: function (v) { patch({ keep: v }); } }), paid = E.payBox(P), who = old ? E.peopleOf(old) : P.ppl, late = E.isDone(P) && !ctx.timed, time = ctx.timed || late ? null : E.timeRow(P, ctx.usual, function () { return E.together(who) ? [] : R.items; }, R.minutes ? 'AI 建議 ' + R.minutes + ' 分鐘。' : '');
    var go = function (fn) { if (!E.ask || E.now) return; fn(); }, log = function () { go(function () {
      var id = null; LIFE.save(function () { var o = E.repMeal(P, D, paid.get()), m = o.meal || E.addMeal(Object.assign({ start: E.whenMs(P), pct: late ? E.pctOf(P) : 100 }, o)); o.onmeal(m); E.paid(m, o.spent); if (late) { if (o.meal && E.pctOf(P) !== 100) m = E.recount(m.id, { eaten_pct: E.pctOf(P) }) || m; E.logged(m); return true; } E.pick = null; LIFE.keep('eat-pick', null); id = m.id; }, late ? {} : { say: ctx.timed ? '記下了' : '記下了。要吃的時候，點上面「今天記了」選這一餐' });
    }); };
    E.head = { title: title, sub: 'AI 估的，共 ' + R.items.length + ' 樣' + (E.together(who) ? '，下面是全桌的數字' : '') };
    var body = h('div', { class: 'eat-food eat-rep' }, F.length ? h('button', { type: 'button', class: 'eat-look' + (bad.length ? ' bad' : ''), onclick: all }, h('span', null, bad.length ? bad.length + ' 個地方可能不對，看一下' : F.length + ' 個小提醒'), LIFE.icon('chev')) : null, top,
      h('div', { class: 'eat-list' }, rows, R.reason ? h('p', { class: 'm' }, '為什麼這樣排：' + R.reason) : null), h('div', { class: 'pa-rows' }, PA.row({ name: '少了一樣？加上去', value: '', onclick: function () { edit(R, -1, []); } }), E.peopleRow(P, old), late ? E.ateRow(P) : null, keep), paid);
    var foot = PA.foot(ctx.timed || late ? PA.go('記下', log) : PA.go('吃第一口', function () { go(function () { E.first({ P: P, D: D, time: time, paid: paid, items: R.items, rep: true }); }); }), [ctx.timed || late ? null : PA.alt('先記下', log), PA.alt('換一份', again)], [W.length ? h('div', { class: 'eat-warn' }, W.map(function (t) { return h('p', null, t); })) : null, time]); foot.classList.add('eat-go');
    PA.put(el, body, foot); LIFE.money.guard(foot, paid); E.payUp(body, paid);
  };
})(LIFE.h);
