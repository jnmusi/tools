/* 吃飯節奏：帶去問 AI、貼回報告、看過再開始。開場白與讀報告在 eat-report.js，順序與時間在 eat-plan.js
   ---- 流程 ---- 打這餐點了什麼（可附照片）→「請 AI 算」：手機開系統分享，文字和照片一起帶去；電腦複製好、直接開那個 AI
     → 把 AI 的回覆整份複製 → 回來按「貼上報告」→ 看過、改過 → 開始吃（這時才寫餐點與品項）
   ---- 存在哪 ---- 問到一半的這一餐用 LIFE.keep('eat-ask') 記在這台，照片放這台的 IndexedDB；切去別的 App、頁面被重載都還在。開始吃或說不要了才清掉
   頁面不連任何 AI。帶出去的只有開場白（他打的內容）和他選的照片 */
'use strict';
(function (h) {
  var E = LIFE.eat, KEY = 'eat-ask', touch = matchMedia('(any-pointer:coarse)').matches;
  LIFE.ICONS.photo = '<path d="M4 8h3.5L9 5.8h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.4"/>'; LIFE.ICONS.share = '<path d="M12 15V4M8 7.5L12 4l4 3.5M6 11.5H5V20h14v-8.5h-1"/>'; LIFE.ICONS.paste = '<path d="M9 5H6v15h12V5h-3M9 3.5h6V7H9zM9 12h6M9 15.5h4"/>';
  /* 直接開哪些 AI：[名字, 網址, 帶文字的寫法]。2026-12 查的：前四個網址帶得了文字；Gemini 不理會、Muse 沒有這種網址，只能複製再開。
     手機常會轉去開 App，文字不一定跟著過去，所以一律也先複製好 */
  E.AIS = [['Claude', 'https://claude.ai/new', '?q='], ['ChatGPT', 'https://chatgpt.com/', '?prompt='], ['Gemini', 'https://gemini.google.com/app', ''], ['Grok', 'https://grok.com/', '?q='], ['Perplexity', 'https://www.perplexity.ai/', 'search?q='], ['Muse', 'https://muse.ai/', '']];

  /* ---------- 問到一半的這一餐 ---------- { step:'typing|asked|done', text, at 幾點問的, time:{ type, mode, min, hm }, rep 報告（改過的也在這） } */
  E.ask = LIFE.keep(KEY) || null;
  var save = function (o) { E.ask = o; LIFE.keep(KEY, o); }, patch = function (o) { save(Object.assign({ step: 'typing', text: '', at: Date.now(), time: null }, E.ask, o)); };
  var timeOf = function (P) { return { type: P.type || E.typeNow(), mode: P.mode, min: P.min, hm: P.hm, cut: P.cut, spent: P.spent }; };
  E.askTime = function (P) { if (E.ask) patch({ time: timeOf(P) }); };
  if (!LIFE.demo) window.addEventListener('storage', function (e) { if (e.key !== 'life-' + KEY) return; E.ask = LIFE.keep(KEY) || null; if (location.hash === '#eat' && !E.now && !document.querySelector('dialog[open]') && !(document.activeElement && document.activeElement.closest('.eat-ask'))) loadPics().then(LIFE.refresh); });

  /* ---------- 照片：先縮小、去掉拍攝資訊（LIFE.photo.shrink），存這台 ---------- */
  var pics = [], work = 0, dbP = null;
  var db = function () { if (!dbP) { dbP = new Promise(function (ok, no) { var r = indexedDB.open('life-ask', 1); r.onupgradeneeded = function () { r.result.createObjectStore('p', { keyPath: 'k' }); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); dbP.catch(function () { dbP = null; }); } return dbP; };
  var tx = async function (mode, fn) { if (LIFE.demo) return null; var d = await db(); return new Promise(function (ok, no) { var t = d.transaction('p', mode), r = fn(t.objectStore('p')); t.oncomplete = function () { ok(r && r.result); }; t.onabort = t.onerror = function () { no(t.error || new Error('存不進去')); }; }); };
  var show = function (p) { if (!p.url) p.url = URL.createObjectURL(p.blob); return p; };
  var loadPics = async function () { if (LIFE.demo) return; try { var L = await tx('readonly', function (s) { return s.getAll(); }); pics = (L || []).sort(function (a, b) { return a.k - b.k; }).map(show); } catch (e) { console.warn(e); } };
  var dropPics = function () { pics.forEach(function (p) { if (p.url) URL.revokeObjectURL(p.url); }); pics = []; tx('readwrite', function (s) { return s.clear(); }).catch(function (e) { console.warn(e); }); };
  var ready = loadPics(); if (!E.ask) ready.then(function () { if (!E.ask && pics.length) dropPics(); }); /* 沒有在問的，上次剩下的照片清掉 */
  var addPics = async function (files, draw) {
    work += files.length; draw(); await ready;
    for (var i = 0; i < files.length; i++) {
      try { var s = await LIFE.photo.shrink(files[i]), p = { k: Date.now() + pics.length + i / 100, blob: s.blob, w: s.w, h: s.h }; patch({}); pics.push(show(p)); await tx('readwrite', function (o) { return o.put({ k: p.k, blob: p.blob, w: p.w, h: p.h }); }).catch(function () { LIFE.toast('這台存不下照片，問完以前先別關這一頁', { bad: true }); }); }
      catch (e) { LIFE.toast(e.message, { bad: true }); } work--; draw();
    }
  };
  var thumbs = function (draw) { return pics.map(function (p) { return h('span', { class: 'eat-th' }, h('img', { src: p.url, alt: '這一餐的照片' }), draw ? h('button', { type: 'button', 'aria-label': '不要這張照片', onclick: function () { pics = pics.filter(function (x) { return x !== p; }); tx('readwrite', function (s) { return s.delete(p.k); }).catch(console.warn); draw(); } }, LIFE.icon('x')) : null); }); };
  var files = function () { return pics.map(function (p, i) { return new File([p.blob], 'meal-' + (i + 1) + '.jpg', { type: 'image/jpeg' }); }); };

  /* ---------- 帶出去 ---------- */
  var words = function () { return E.prompt(E.ask.text, pics.length); };
  var copy = async function () { try { await navigator.clipboard.writeText(words()); return true; } catch (e) { return false; } };
  var byHand = function () { var t = LIFE.text({ label: '開場白', lines: 10, value: words() }); LIFE.sheet({ title: '開場白', sub: '這台不能自動複製。長按全選、複製，再貼給 AI。', body: t }); t.el.addEventListener('focus', function () { t.el.select(); }); };
  var share = async function () {
    var ok = await copy(), d = { text: words() }, F = files(); if (F.length && navigator.canShare && navigator.canShare({ files: F, text: d.text })) d.files = F;
    if (!navigator.share) { if (ok) LIFE.toast('開場白複製好了，貼給 AI'); else byHand(); return; }
    try { await navigator.share(d); } catch (e) { if (e.name !== 'AbortError') { if (ok) LIFE.toast('分享沒有開成，開場白已經複製，到 AI 那邊貼上', { bad: true }); else byHand(); } }
  };
  /* 請 AI 算：先記好這一餐再離開頁面 */
  E.askGo = function () {
    if (work) return LIFE.toast('照片還在縮小，等一下再按', { bad: true });
    if (!E.ask || !E.ask.text && !pics.length) return LIFE.toast('先打這餐點了什麼，或附一張照片', { bad: true });
    patch({ step: 'asked', at: Date.now(), time: timeOf(E.pick), rep: null }); LIFE.refresh();
    if (touch && navigator.share) return share();
    return copy().then(function (ok) { if (ok) LIFE.toast('開場白複製好了，選一個 AI 貼上'); else byHand(); });
  };
  var drop = function () { save(null); dropPics(); };
  /* 開始吃的時候，把打的內容當標題、照片掛上去 */
  E.askMeal = function () { var a = E.ask; return { title: a && a.text ? a.text.replace(/\s+/g, ' ').slice(0, 60) : null, onmeal: function (m) { var L = pics.slice(); if (L.length) LIFE.photo.attach('meals', m, L); drop(); } }; };

  /* ---------- 畫面：打點了什麼 ---------- */
  E.askLine = function () {
    var i = h('textarea', { class: 'inp wd', rows: 1, 'aria-label': '這餐點了什麼', placeholder: '點了什麼？店名、品項', value: E.ask ? E.ask.text : '', oninput: function () { E.pick.touched = true; patch({ text: i.value.trim() }); if (!i.value.trim() && !pics.length) save(null); } });
    var box = h('span', { class: 'eat-ths' }), draw = function () { LIFE.fill(box, thumbs(draw), work ? h('small', { class: 'm' }, '縮小中…') : null); if (E.ask && !E.ask.text && !pics.length && !work) save(null); };
    var pick = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, 'aria-label': '附照片', onchange: function (e) { var L = Array.from(e.target.files); e.target.value = ''; E.pick.touched = true; addPics(L, draw); } }); ready.then(draw);
    return h('div', { class: 'eat-ask' }, i, h('div', { class: 'eat-askb' }, LIFE.icBtn('photo', '附照片', function () { pick.click(); }), pick, box, LIFE.btn('貼上報告', E.paste, 's'), LIFE.btn('請 AI 算', E.askGo, 'p s')));
  };
  /* ---------- 畫面：等報告 ---------- */
  var links = function () {
    return h('div', { class: 'eat-ais' }, E.AIS.map(function (x) { var q = x[2] ? x[1] + x[2] + encodeURIComponent(words()) : x[1];
      return h('a', { class: 'chp', href: q, target: '_blank', rel: 'noopener noreferrer', onclick: function () { copy().then(function (ok) { LIFE.toast(ok ? '開場白也複製了，沒帶過去就在那邊貼上' : '沒有複製成，請按「複製開場白」', { bad: !ok }); }); } }, x[0]); }));
  };
  E.askWait = function () {
    var a = E.ask, th = h('div', { class: 'eat-ths' }); ready.then(function () { LIFE.fill(th, thumbs()); th.hidden = !pics.length; if (pics.length) LIFE.fill(ai, links()); }); var ai = h('div', null, links());
    return h('div', { class: 'eat-wait' }, h('div', { class: 'eat-saidr' }, h('p', { class: 'eat-said' }, a.text || '（用照片問）', h('small', null, LIFE.dayName(LIFE.date(a.at)) + ' ' + LIFE.hm(a.at) + ' 問的')), LIFE.btn('改內容', function () { patch({ step: 'typing' }); LIFE.refresh(); }, 's')), th,
      LIFE.btn('貼上報告', E.paste, 'p w', 'paste'), h('p', { class: 'm' }, '在 AI 那邊複製整份回覆，再回來按這顆。'),
      h('div', { class: 'eat-two' }, navigator.share ? LIFE.btn('分享給 AI', share, 's', 'share') : null, LIFE.btn('複製開場白', function () { copy().then(function (ok) { if (ok) LIFE.toast('開場白複製好了'); else byHand(); }); }, 's')),
      h('span', { class: 'fl' }, '或直接開' + (pics.length ? '（照片要在那邊自己附）' : '')), ai,
      LIFE.btn('不問了', function () { drop(); LIFE.refresh(); }, 't s'));
  };

  /* ---------- 貼上報告 ---------- 一鍵讀剪貼簿；瀏覽器不給就開一格讓他貼，貼上去馬上讀 */
  var take = function (text) {
    var r = E.parseReport(text); if (!r) return E.isPrompt(text) ? '這是開場白，不是回覆。到 AI 那邊複製它回的那一份。' : text.trim() ? '讀不出這是哪一餐的報告。要整份複製，從「飲食報告開始」到「結束」。' : '剪貼簿是空的。';
    E.pick.touched = true; patch({ step: 'done', rep: r, time: E.ask && E.ask.time || timeOf(E.pick) }); return '';
  };
  E.paste = async function () {
    var t = null, why = ''; try { t = await navigator.clipboard.readText(); } catch (e) { why = '瀏覽器沒有讓這一頁讀剪貼簿。長按下面那格，選「貼上」。'; }
    if (t !== null) { why = take(t); if (!why) { LIFE.toast('讀到 ' + E.ask.rep.items.length + ' 樣'); return LIFE.refresh(); } }
    var i = h('textarea', { class: 'inp wd', rows: 9, 'aria-label': 'AI 的回覆', placeholder: '貼在這裡', oninput: function (e) { if (e.inputType === 'insertFromPaste' || i.value.length > 80) go(true); } }), msg = h('p', { class: 'eat-msg', role: 'status' }, why);
    var go = function (quiet) { var no = take(i.value); if (no) { if (!quiet || i.value.length > 80) msg.textContent = no; return; } s.close(); LIFE.toast('讀到 ' + E.ask.rep.items.length + ' 樣'); LIFE.refresh(); }, s = LIFE.sheet({ title: '貼上 AI 的報告', body: [msg, i], foot: [LIFE.btn('讀這份報告', function () { go(false); }, 'p')] });
  };

  /* ---------- 畫面：看報告 ---------- */
  var NUT = E.NUT, val = function (x) { return x === null ? '—' : LIFE.fmt(x); };
  /* 改一樣、加一樣。改過的欄就不再標「AI 給範圍」那類提醒 */
  var edit = function (R, i, flags) {
    var x = i < 0 ? E.newItem() : R.items[i], N = function (k, label, unit, max) { return { k: k, c: LIFE.num({ label: label, unit: unit, min: 0, max: max || 99999, step: k === 'bites' || k === 'chewSec' || k === 'order' ? 1 : .1, value: x[k], width: '4.6em' }), label: label }; };
    var name = LIFE.text({ label: '名稱', value: x.name, required: true }), portion = LIFE.text({ label: '份量說明', value: x.portion, placeholder: '例：一碗約 200 克' }), L = NUT.map(function (f) { return N(f.k, f.label, f.unit); }).concat([N('bites', '口數', '口', 500), N('chewSec', '每口嚼', '秒', 300), N('order', '順序', '', 50)]);
    var none = [{ value: null, label: '沒有填' }], chew = LIFE.select({ label: '難嚼程度', value: x.chew, options: none.concat(E.CHEW) }), conf = LIFE.select({ label: '把握度', value: x.conf, options: none.concat(E.CONF) });
    var s = LIFE.sheet({ title: i < 0 ? '加一樣' : x.name || '沒有名稱', sub: i < 0 ? '數字是端上來的整份，不知道就空著' : x.why, body: [flags.length ? h('ul', { class: 'eat-flags' }, flags.map(function (f) { return h('li', { class: f.bad ? 'bad' : '' }, f.text); })) : null, LIFE.field('名稱', name), LIFE.field('份量', portion), h('div', { class: 'eat-grid' }, L.map(function (n) { return LIFE.field(n.label, n.c); }), LIFE.field('難嚼程度', chew), LIFE.field('把握度', conf))],
      foot: [i < 0 ? null : LIFE.btn('拿掉這樣', function () { if (R.items.length < 2) return LIFE.toast('只剩這一樣了，不要這份就按「換一份」', { bad: true }); R.items.splice(i, 1); patch({ rep: R }); s.close(); LIFE.refresh(); }), LIFE.btn('改好了', function () {
        LIFE.save(function () { var o = { name: name.get(), portion: portion.get(), chew: chew.get(), conf: conf.get() }; L.forEach(function (n) { o[n.k] = n.c.get(); }); if (o.order === 0) o.order = null; Object.keys(o).forEach(function (k) { if (o[k] !== x[k]) delete x.hint[k]; }); Object.assign(x, o); if (i < 0) R.items.push(x); patch({ rep: R }); }, { sheet: s });
      }, 'p')] });
  };
  var again = function () { var s = LIFE.sheet({ title: '換一份', body: h('div', { class: 'ml' }, [['重新貼報告', function () { E.paste(); }], ['回去再問一次', function () { patch({ step: E.ask.text || pics.length ? 'asked' : 'typing', rep: null }); LIFE.refresh(); }], ['這份不要了', function () { drop(); LIFE.refresh(); }]].map(function (x) { return h('button', { type: 'button', onclick: function () { s.close(); x[1](); } }, x[0]); })) }); };
  /* 存進常吃：同名的已經有就不動它，也不加第二個 */
  var toFoods = function (items, foods, place) {
    var n = 0; items.forEach(function (x) { if (!x.name || foods.some(function (f) { return f.food_name === x.name; })) return; var f = LIFE.store.add('foods', { food_name: x.name, serving_desc: x.portion, energy_kcal: x.kcal, protein_g: x.protein, fat_g: x.fat, carb_g: x.carb, fiber_g: x.fiber, sodium_mg: x.sodium, est_bite_count: x.bites > 0 ? x.bites : null, chew_level: x.chew, est_chew_sec: x.chewSec, eat_order: x.order, confidence: x.conf, place: place }); x.code = f.food_code; foods.push(f); n++; }); return n;
  };
  E.renderReport = function (el, P, D, usual) {
    var R = E.ask.rep, F = E.check(R), S = E.sums(R.items), bad = F.filter(function (f) { return f.bad; }), chew = LIFE.cfg('pace.chew_sec') || 0, rest = LIFE.cfg('pace.rest_sec') || 0;
    var fact = function (f) { var s = S[f.k]; return h('span', { class: 'eat-fact' }, h('small', null, f.label), h('b', null, s.v !== null && s.less ? h('i', { class: 'lt' }, '至少 ') : null, val(s.v), s.v === null ? null : h('i', null, f.unit))); };
    var top = h('section', { class: 'cd eat-sums', 'aria-label': '這一餐合計' }, NUT.map(fact));
    var order = R.items.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return (a.x.order || 1e6) - (b.x.order || 1e6) || a.i - b.i; });
    var rows = order.map(function (y, n) {
      var x = y.x, mine = F.filter(function (f) { return f.i === y.i; }), g = chew ? E.segs([x], chew) : null, warn = mine.some(function (f) { return f.bad; });
      return h('button', { type: 'button', class: 'eat-row' + (warn ? ' bad' : ''), onclick: function () { edit(R, y.i, mine); } }, h('i', { class: 'eat-no' }, n + 1), h('span', null, h('b', null, x.name || '沒有名稱'),
        h('small', null, [x.bites ? x.bites + ' 口' + (g ? '，每口 ' + Math.round(E.biteMs(g[0], rest) / 1000) + ' 秒，約 ' + Math.max(1, Math.round(E.segMs(g[0], rest) / 60000)) + ' 分鐘' : '') : '沒有口數', x.chew === 'tough' ? '難嚼' : ''].filter(Boolean).join('・')), h('small', null, [x.portion, x.kcal === null ? '沒有熱量' : LIFE.fmt(x.kcal) + ' 大卡', x.protein === null ? '' : '蛋白質 ' + LIFE.fmt(x.protein) + ' 克'].filter(Boolean).join('・'))),
        h('span', { class: 'rt' }, warn ? h('em', null, '看一下') : null, x.conf ? h('small', null, '把握度' + E.word(E.CONF, x.conf)) : null));
    });
    var all = function () { var s = LIFE.sheet({ title: '要看一下的地方', sub: '數字沒有被改過；點一樣東西就能改', body: h('ul', { class: 'eat-flags' }, F.slice().sort(function (a, b) { return b.bad - a.bad; }).map(function (f) { return h('li', { class: f.bad ? 'bad' : '' }, f.i < 0 ? null : h('b', null, (R.items[f.i].name || '第 ' + (f.i + 1) + ' 樣') + '：'), f.text, f.dup ? LIFE.btn('拿掉重複的', function () { R.items.splice(f.i, 1); patch({ rep: R }); s.close(); LIFE.refresh(); }, 's') : null); })), foot: [LIFE.btn('知道了', function () { s.close(); }, 'p')] }); };
    var today = D.meals.filter(function (m) { return m.local_date === LIFE.date(); }), T = LIFE.rules.dayTotal(today), W = E.over({ energy: S.kcal.v, protein: S.protein.v }, { energy: E.plus(T.energy, S.kcal.v), protein: E.plus(T.protein, S.protein.v) });
    var keep = LIFE.toggle({ label: '存進常吃清單', value: E.ask.keep, onchange: function (v) { patch({ keep: v }); } });
    var area, paid = E.payBox(P), list, food = h('section', { class: 'cd eat-food eat-rep' }, h('header', null, h('h2', null, '照順序吃', h('small', null, '共 ' + R.items.length + ' 樣')), h('span', null, LIFE.btn('換一份', again, 't s'), LIFE.select({ label: '餐別', options: E.TYPES, value: P.type || E.typeNow(), onchange: function (v) { P.type = v; E.askTime(P); } }))),
      list = h('div', { class: 'eat-list' }, rows, R.reason ? h('p', { class: 'm' }, '為什麼這樣排：' + R.reason) : null, LIFE.btn('少了一樣？加上去', function () { edit(R, -1, []); }, 't s', 'plus')),
      F.length ? h('button', { type: 'button', class: 'eat-look' + (bad.length ? ' bad' : ''), onclick: all }, h('span', null, bad.length ? bad.length + ' 個地方可能不對，看一下' : F.length + ' 個小提醒'), LIFE.icon('chev')) : null, W.length ? h('div', { class: 'eat-warn' }, W.map(function (t) { return h('p', null, t); })) : null, h('div', { class: 'mny-two' }, paid, keep));
    /* 下面還有的時候，最後一行淡掉，看得出可以捲 */
    var peek = function () { list.classList.toggle('more', list.scrollHeight - list.clientHeight - list.scrollTop > 6); }; list.addEventListener('scroll', peek, { passive: true }); new ResizeObserver(peek).observe(list);
    var time = E.timeCard(P, usual, function () { return R.items; }, R.minutes ? 'AI 建議 ' + R.minutes + ' 分鐘。' : '');
    /* 寫一餐要的東西。只取一次，連按不會寫兩餐 */
    var meal = function () {
      var spent = paid.get();
      if (R.items.some(function (x) { return !x.name; })) throw new Error('有一樣沒有名稱，點它補上'); var m = E.askMeal(), extra = { place: R.place, estimated_by: R.by, suggested_min: R.minutes, order_reason: R.reason }; if (keep.get()) toFoods(R.items, D.foods, R.place);
      return { type: P.type || E.typeNow(), items: R.items, title: m.title || E.title(R.items), extra: extra, onmeal: m.onmeal, spent: spent };
    };
    var go = function (fn) { if (!E.ask || E.now) return; fn(); };
    LIFE.put(el, [top, food, time, area = h('div', { class: 'eat-go' }, LIFE.btn('開始吃', function () { go(function () {
      if (!(chew > 0)) return E.settings(); if (time.plan() === null && time.until() === null) return LIFE.toast('先選這一餐有幾分鐘', { bad: true });
      var o; try { if (time.until()) E.untilAt(time.until(), Date.now()); o = meal(); } catch (e) { return LIFE.toast(e.message, { bad: true }); } E.start(Object.assign(o, { plan: time.plan(), until: time.until(), cut: P.cut }));
    }); }, 'p', 'play'), LIFE.btn('先記下', function () { go(function () {
      LIFE.save(function () { var o = meal(), m = E.addMeal(Object.assign({ start: Date.now() }, o)); o.onmeal(m); E.paid(m, o.spent); E.pick = null; }, { say: '記下了。要計時的話，點上面「今天已記」選這一餐' });
    }); }), LIFE.icBtn('gear', '節奏設定', function () { E.settings(); }))]); LIFE.money.guard(area, paid);
  };
})(LIFE.h);
