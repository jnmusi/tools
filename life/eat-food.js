/* 吃飯節奏：常吃清單缺熱量的，拿去問 AI。開場白與收資料在 eat-write.js，照片、分享、貼上在 eat-ask.js
   ---- 流程 ---- 挑幾道、可補店家或份量、可附照片 → 分享或複製 → 對方直接在 foods 附加新的一版 → 回來就看到「收到了」，明列寫了什麼，可以改、可以用回原本的
     對方寫不進去才走備用：複製回覆 → 貼上結果 → 核對 → 存
   ---- 存在哪 ---- 問到一半的用 LIFE.keep('food-ask') 記在這台：{ step:'pick|asked|done', at, items:[{ code, note, id 這次給對方的列編號, old 問之前那一版, name 清單還沒有的新的一道（照片問的可以空著） }], rep 貼回來的報告 } */
'use strict';
(function (h) {
  var E = LIFE.eat, KEY = 'food-ask', MAX = 10, foods = [], sheet = null, known = null;
  E.fa = LIFE.keep(KEY) || null;
  var save = function (o) { E.fa = o; LIFE.keep(KEY, o); }, patch = function (o) { save(Object.assign({}, E.fa, o)); };
  var PX = E.pics({ db: 'life-ask-food', alt: '要查的照片', onadd: function () {} }); if (!E.fa) PX.ready.then(function () { if (!E.fa && PX.list().length) PX.drop(); });
  if (!LIFE.demo) window.addEventListener('storage', function (e) { if (e.key === 'life-' + KEY) { E.fa = LIFE.keep(KEY) || null; if (!sheet && location.hash === '#eat' && !E.now) LIFE.refresh(); } });

  /* ---------- 清單上的一行：數字、缺什麼、誰給的 ---------- */
  var NC = ['energy_kcal', 'protein_g', 'fat_g', 'carb_g', 'fiber_g', 'sodium_mg'];
  var lack = E.foodLack = function (f) { var a = f.energy_kcal === null, b = f.protein_g === null; return a && b ? '缺熱量和蛋白質' : a ? '缺熱量' : b ? '缺蛋白質' : ['fat_g', 'carb_g', 'fiber_g', 'sodium_mg'].some(function (k) { return f[k] === null; }) ? '營養沒填齊' : ''; };
  var big = function (f) { return f.energy_kcal === null || f.protein_g === null; }, byAi = function (f) { return f.nutrition_basis === 'estimate' || !f.nutrition_basis && (!!f.estimated_by || !['life_page', 'manual'].includes(f.source)) && E.NUT.some(function (n, i) { return f[NC[i]] !== null; }); };
  E.foodNums = function (f) { var t = byAi(f) ? '約 ' : ''; return [f.energy_kcal === null ? '' : t + LIFE.fmt(f.energy_kcal) + ' 大卡', f.protein_g === null ? '' : '蛋白質 ' + t + LIFE.fmt(f.protein_g) + ' 克'].filter(Boolean); };
  var md = function (d) { return d ? +d.slice(5, 7) + '/' + +d.slice(8, 10) : ''; };
  var from = function (f) { return f.nutrition_basis === 'label' ? ['包裝標示'] : f.nutrition_basis === 'official' ? ['店家公布'] : byAi(f) ? ['AI 估的', E.who(f), md(f.estimated_on || f.local_date), f.confidence ? '把握' + E.word(E.CONF, f.confidence) : '沒說把握'] : []; };
  E.foodTag = function (f, all) { var a = all ? from(f) : [], l = all || big(f) ? lack(f) : '', b = f._odd ? '數字看起來不對，先不用' : f._bad && f._bad.length ? '有格子寫錯：' + f._bad.map(E.whyText).join('；') : '', twin = f.source !== 'life_page' && foods.some(function (y) { return y !== f && y.food_code !== f.food_code && flat(y.food_name) === flat(f.food_name); }) ? '有另一道同名，可能重複' : ''; return a.length || l || b || twin ? h('small', { class: 'eat-tags' }, l ? h('i', { class: big(f) ? 'lack' : '' }, l) : null, a.length ? h('i', null, a.join('，')) : null, b ? h('i', { class: 'lack' }, b) : null, twin ? h('i', { class: 'lack' }, twin) : null) : null; };
  E.foodLacks = function (L) { return L.filter(big).length; };
  /* 清單最上面一行：還在等、或收到了要看一下的才有。缺熱量的不在這裡催，放在「整理常吃清單」 */
  E.foodBar = function (L) {
    foods = L; var S = state(), t = null, go = function () { open(); };
    if (E.fa && E.fa.step === 'done') t = ['AI 回了 ' + E.fa.rep.items.length + ' 道，看過再存', '看一下'];
    else if (S && S.got.length) t = [E.who(S.got[0].now) + ' 寫進來 ' + S.got.length + ' 道', '看一下'];
    else if (S && (S.lost.length || S.more.length)) t = ['有寫進來，但有的沒收', '看一下']; else if (S) t = ['問了 ' + E.fa.items.length + ' 道，等對方寫入', '打開'];
    return t ? h('button', { type: 'button', class: 'eat-bar', onclick: go }, h('span', null, t[0]), h('b', null, t[1])) : null;
  };
  /* 整理常吃清單：每一道是誰給的、缺什麼；點一道去問 AI，或從清單拿掉 */
  E.foodTidy = function () {
    var miss = foods.filter(big), s, ask = function (codes) { return function () { s.close(); E.foodAsk(codes); }; };
    s = LIFE.sheet({ title: '整理常吃清單', sub: '點一道，可以請 AI 查熱量，或從清單拿掉。', body: h('div', { class: 'eat-tidyl' }, foods.map(function (f) { return h('button', { type: 'button', class: 'pa-row', 'aria-label': '問 AI：' + f.food_name, onclick: ask([f.food_code]) }, h('span', { class: 'n' }, f.food_name, h('small', null, E.foodNums(f).join('，') || '還沒有數字'), E.foodTag(f, true)), LIFE.icon('chev')); })),
      foot: miss.length ? [LIFE.btn('一起問缺的 ' + Math.min(MAX, miss.length) + ' 道', ask(miss.slice(0, MAX).map(function (f) { return f.food_code; })), 'p')] : null });
  };

  /* ---------- 收到什麼 ---------- 編號對得上的，或問過以後別的入口寫的新一版 */
  var find = function (code) { return foods.find(function (f) { return f.food_code === code; }); };
  /* 要問的那一道現在的樣子；清單還沒有的就只有名稱 */
  var foodOf = function (x) { var f = x.old || find(x.code); if (f || x.name === undefined) return f; f = { food_code: x.id || x.code, food_name: x.name }; Object.keys(LIFE.env.tables.foods.cols).forEach(function (k) { if (!(k in f)) f[k] = null; }); return f; }, nameOf = function (x) { return (foodOf(x) || {}).food_name || '照片上的這一道'; };
  /* 問過以後寫進來的：got 收了的（vers 兩個以上＝不同的 AI 各寫了一次）、lost 沒收的列、more 不是問的那幾道 */
  function state() {
    var a = E.fa; if (!a || a.step !== 'asked') return null; var S = { got: [], left: [], lost: LIFE.store.inspect('foods', a.n0 || 0).filter(function (b) { return b.lost && !b.ask && !E.echo(b); }), more: [] }, codes = a.items.map(function (x) { return x.code; });
    a.items.forEach(function (x) {
      var f = find(x.code), V = LIFE.store.versions('foods', x.code).filter(function (v) { return v.source !== 'life_page' && v.id !== (x.old || {}).id && (v.id === x.id || (x.ids || []).includes(v.id) || (LIFE.store.minted('foods', v.id) || { at: 0 }).at >= a.at - 60000); }).map(E.whole);
      E.copies('foods').forEach(function (b) { if (b.as.food_code === x.code && V.length) V.push(E.whole(Object.assign({}, b.as, { _from: 'copy' }))); });
      if (f && V.some(function (v) { return v.id === f.id; })) S.got.push({ x: x, now: f, vers: V }); else S.left.push(x);
    });
    S.more = foods.filter(function (f) { return f.source !== 'life_page' && !codes.includes(f.food_code) && a.had && !a.had.includes(f.id); }); return S;
  }
  /* 讀到新的清單就叫一次：和上次看到的比，說出誰寫了幾道 */
  E.foodNews = function (L) {
    var was = known; foods = L.map(E.whole); known = new Map(L.map(function (f) { return [f.food_code, f.id]; })); if (!was) return '';
    var N = L.filter(function (f) { return f.source !== 'life_page' && was.get(f.food_code) !== f.id; }); return N.length ? '收到了：' + LIFE.log.from(N[0]) + ' 寫了 ' + N.length + ' 道' : '';
  };
  /* 直接在對話裡叫 AI 改了清單上的一道（沒經過這一頁）：先不換，問他。不分原本是誰寫的
     給了而且看得懂的格子才換，沒給、寫錯的照舊；會變的每一格都列出來。數字不合理就不給「用新的」，要自己改過才存
     「原本的」是畫面上看到的那一版（E.whole：備註、名稱、店家接回來，被擋的數字算沒填），不是 AI 那一列的原樣
     按「用新的」多寫一版；按「不要」什麼都不寫，只在這台記住這一列問過了（換一台會再問）。再改一次會再問 */
  var NO = 'food-no', said = function () { return LIFE.keep(NO) || []; };
  E.offers = function () { var no = said(); return LIFE.store.offers('foods').filter(function (o) { return !no.includes(o.row.id); }).map(function (o) { return Object.assign(o, { old: E.whole(o.old) }); }); };
  var META = ['nutrition_basis', 'estimated_by', 'estimated_on', 'confidence'];
  E.offerMix = function (o) {
    var n = Object.assign({}, o.row), old = o.old, f = COLS(old); o.bad.forEach(function (b) { n[b.col] = null; }); if (/^AI 說：/.test(n.note || '')) n.note = E.aiNote(old.note, n.note.slice(5));
    ['food_name', 'place'].forEach(function (k) { if (n[k] && E.noMoney(n[k]) === E.noMoney(old[k])) n[k] = null; }); /* 開場白拿掉的價錢不算改 */
    Object.keys(f).forEach(function (k) { if (!META.includes(k) && !['food_code', 'is_active', 'confirm_status'].includes(k) && n[k] !== null && n[k] !== undefined) f[k] = n[k]; });
    if (NC.some(function (k) { return f[k] !== COLS(old)[k]; })) { f.nutrition_basis = n.nutrition_basis || 'estimate'; f.estimated_by = n.estimated_by || LIFE.log.from(o.row); f.estimated_on = n.estimated_on || o.row.local_date; f.confidence = n.confidence || f.confidence; }
    f.is_active = !o.gone; return { row: f, odd: o.gone ? [] : E.odd(n), apart: o.gone ? [] : E.odd(f), diff: o.gone ? [] : Object.keys(f).filter(function (k) { return !['confirm_status', 'is_active'].includes(k) && f[k] !== COLS(old)[k]; }) };
  };
  var cell = function (k, v) { var i = NC.indexOf(k), L = { nutrition_basis: E.BASIS, confidence: E.CONF, chew_level: E.CHEW }[k]; return v === null || v === undefined || v === '' ? '沒填' : i >= 0 ? LIFE.fmt(v) + ' ' + E.NUT[i].unit : L ? E.word(L, v) || String(v) : String(v); };
  E.offerRow = function (done) {
    var L = E.offers().map(function (o) { return Object.assign(o, { mix: E.offerMix(o) }); }).filter(function (o) { return o.gone ? o.old.is_active !== false : o.old.is_active === false || o.mix.diff.length || o.bad.length || o.mix.odd.length; }); if (!L.length) return null;
    var o = L[0], old = o.old, M = o.mix, who = LIFE.log.from(o.row), off = old.is_active === false, busy = false, box;
    /* 決定以前再讀一次：剛好又改了一次，就先給他看新的，不拿舊的來決定 */
    var put = async function (r, say) {
      if (busy) return; busy = true; try { await LIFE.store.read('foods', { fresh: true }); } catch (e) { /* 沒網路就照手上的 */ }
      var now = E.offers().find(function (x) { return x.old.food_code === old.food_code; }); if (!now || now.row.id !== o.row.id || now.old.id !== old.id) { LIFE.toast('這一道剛剛又有變動，再看一次'); return done(); }
      if (LIFE.save(function () { return LIFE.store.add('foods', Object.assign({}, r, { confirm_status: 'confirmed' })) || true; }, { say: say })) done(r.is_active === false ? old.food_code : ''); else busy = false; /* 拿掉的一道不在清單裡，add 沒有東西可回：沒出錯就是存成了 */
    };
    var own = function () { var f = M.row, x = Object.assign(E.newItem(), { name: f.food_name, portion: f.serving_desc, kcal: f.energy_kcal, protein: f.protein_g, fat: f.fat_g, carb: f.carb_g, fiber: f.fiber_g, sodium: f.sodium_mg, bites: f.est_bite_count, chew: f.chew_level, chewSec: f.est_chew_sec, conf: f.confidence, basis: f.nutrition_basis }); E.editItem({ item: x, food: true, flags: M.odd.map(function (t) { return { bad: true, text: t }; }), onsave: function () { if (E.NUT.every(function (n, i) { return x[n.k] === f[NC[i]]; })) return LIFE.toast('數字沒有改，還是不對，先不存'); put(Object.assign({}, f, { food_name: x.name, serving_desc: x.portion, energy_kcal: x.kcal, protein_g: x.protein, fat_g: x.fat, carb_g: x.carb, fiber_g: x.fiber, sodium_mg: x.sodium, est_bite_count: x.bites, chew_level: x.chew, est_chew_sec: x.chewSec, confidence: x.conf, nutrition_basis: x.basis }), f.food_name + '：改好了'); } }); };
    var ask = o.gone ? ' 想把這道拿掉，要拿掉嗎？' : off ? ' 把你拿掉的這道加回來，要用嗎？' : M.odd.length ? ' 改了這道，但數字看起來不對。' : M.diff.length ? ' 改了這道，要用新的嗎？' : ' 改了這道，但寫錯了，沒有能用的。';
    box = h('div', { class: 'eat-ques eat-offer' }, h('p', null, h('b', null, old.food_name), '：' + who + ask), M.diff.length ? h('ul', { class: 'eat-chg' }, M.diff.map(function (k) { return h('li', null, (E.COL[k] || k) + ' ' + cell(k, COLS(old)[k]) + ' → ' + cell(k, M.row[k])); })) : null,
      M.odd.length ? h('p', { class: 'm' }, M.odd.join('；') + '。') : M.apart.length ? h('p', { class: 'm' }, '和沒改的幾格合起來對不上：' + M.apart.join('；') + '。') : null, o.bad.length ? h('p', { class: 'm' }, '寫錯的格子不換：' + o.bad.map(E.whyText).join('；')) : null, L.length > 1 ? h('p', { class: 'm' }, '後面還有 ' + (L.length - 1) + ' 道。') : null,
      h('div', { class: 'eat-two' }, M.odd.length ? LIFE.btn('我自己改', own, 's') : o.gone || off || M.diff.length ? LIFE.btn(o.gone ? '拿掉' : '用新的', function () { put(o.gone ? Object.assign(COLS(old), { is_active: false }) : M.row, old.food_name + (o.gone ? '：拿掉了' : '：換成新的')); }, 's') : null, LIFE.btn(o.gone ? '留著' : '不要', function () { LIFE.keep(NO, said().concat([o.row.id]).slice(-60)); LIFE.toast(old.food_name + (off ? '：不加回來' : '：維持原本的')); done(); }, 's')));
    return box;
  };
  E.foodSheet = function () { if (!sheet) return false; draw(); return true; };

  /* ---------- 問 ---------- */
  E.foodAsk = function (codes) {
    if (E.fa && E.fa.step !== 'pick') { var had = E.fa; if (codes.length === 1 && !had.items.some(function (x) { return x.code === codes[0]; })) LIFE.toast('上次問的還沒收好，先看這個'); return open(); }
    save({ step: 'pick', at: Date.now(), items: codes.map(function (c) { return { code: c, note: '' }; }) }); open();
  };
  var words = function () { var L = E.fa.items.map(function (x) { return { id: x.id, note: x.note, food: foodOf(x) }; }), n = PX.list().length; return LIFE.env.sheet ? E.foodWrite(L, n, E.fa.at, E.fa.fix) : E.foodPrompt(L, n); };
  var O = E.out(words, PX.files, function () { return E.foodPrompt(E.fa.items.map(function (x) { return { note: x.note, food: foodOf(x) }; }), PX.list().length); });
  var send = function () {
    if (PX.busy()) return LIFE.toast('照片還在縮小，等一下再按'); if (!E.fa.items.length && PX.list().length) E.fa.items.push({ code: 'new', name: '', note: '' }); if (!E.fa.items.length) return LIFE.toast('先打名稱或附一張照片');
    var t = Date.now(); patch({ step: 'asked', at: t, fix: null, n0: LIFE.store.count('foods'), had: foods.map(function (f) { return f.id; }), items: E.fa.items.map(function (x) { var old = x.name === undefined, id = E.newId('foods', old ? x.code : null, t); return old ? { code: x.code, note: x.note, id: id, old: find(x.code) } : { code: id, name: x.name, note: x.note, id: id }; }) }); E.askedAt = t; draw(); E.send(O);
  };
  /* 請對方重寫：沒寫成的幾道給新的編號，已經收了的不動 */
  var redo = function (S) {
    var t = Date.now(), bad = S.got.filter(function (g) { return g.now._bad && g.now._bad.length; }), L = S.left.concat(bad.map(function (g) { return g.x; })); if (!L.length) L = E.fa.items.slice();
    var why = function (x) { var b = S.lost.find(function (y) { return y.id === x.id || y.row.food_code === x.code || y.row.food_name && flat(y.row.food_name) === flat(nameOf(x)); }) || S.lost.length === 1 && S.left.length === 1 && S.lost[0], g = bad.find(function (y) { return y.x === x; }); return b ? b.bad.map(E.whyText).join('；') : g ? g.now._bad.map(E.whyText).join('；') : '還沒看到'; };
    var fix = L.map(function (x) { return { name: E.noMoney(nameOf(x)), why: why(x) }; }), items = L.map(function (x) { var self = x.name !== undefined && !x.old, id = E.newId('foods', self ? null : x.code, t, true); return Object.assign({}, x, { id: id, code: self ? id : x.code, ids: (x.ids || []).concat([x.id]) }); });
    patch({ at: t, fix: fix, n0: LIFE.store.count('foods'), had: foods.map(function (f) { return f.id; }), items: items }); E.askedAt = t; draw(); E.send(O);
  };
  var quit = function () { save(null); PX.drop(); if (sheet) sheet.close(); else LIFE.refresh(); };
  function open() { if (sheet) return draw(); sheet = LIFE.sheet({ title: '問 AI', body: [], foot: [], onclose: function () { sheet = null; if (E.fa && E.fa.step === 'pick') { save(null); PX.drop(); } LIFE.refresh(); } }); sheet.el.classList.add('eat-fd'); draw(); }
  var set = function (title, body, foot) { sheet.el.querySelector('h2').textContent = title; LIFE.fill(sheet.body, body); LIFE.fill(sheet.foot, foot); };
  function draw() { var a = E.fa; if (!sheet) return; if (!a) return sheet.close(); a.items = a.items.filter(function (x) { return find(x.code) || x.old || x.name !== undefined; }); return a.step === 'pick' ? drawPick() : a.step === 'done' ? drawReview() : drawWait(); }

  var warnP = function () { var t = E.sheetWarn(); return t ? h('p', { class: 'm eat-send' }, t) : null; };
  function drawPick() {
    var a = E.fa, ths = h('span', { class: 'eat-ths' }), pic = function () { LIFE.fill(ths, PX.thumbs(pic), PX.list().length > 3 ? h('small', { class: 'm eat-all' }, '共 ' + PX.list().length + ' 張') : null, PX.busy() ? h('small', { class: 'm' }, '縮小中…') : null); }; PX.ready.then(pic);
    var rest = foods.filter(function (f) { return !a.items.some(function (x) { return x.code === f.food_code; }); }).sort(function (x, y) { return big(y) - big(x); });
    var rows = a.items.map(function (x) {
      var f = foodOf(x), t = LIFE.text({ label: nameOf(x) + '的店家或份量', placeholder: '店家、份量（可不填）', value: x.note }); t.el.addEventListener('input', function () { x.note = t.el.value.trim(); patch({}); });
      return h('div', { class: 'eat-one' }, h('div', null, h('b', null, nameOf(x)), h('small', { class: 'm' }, E.foodNums(f).concat(from(f)).join('・') || '還沒有數字')), a.items.length > 1 || x.name !== undefined ? LIFE.icBtn('x', '不問' + f.food_name, function () { a.items = a.items.filter(function (y) { return y !== x; }); patch({}); draw(); }) : null, t);
    });
    var one = a.items.length === 1 && a.items[0].name === undefined ? find(a.items[0].code) : null, own = LIFE.text({ label: '清單沒有的，打名稱', placeholder: '清單沒有的，好幾道用頓號隔開' }), more = function () { var L = (own.get() || '').split(/[、,，;；\n]+/).map(function (v) { return v.trim().slice(0, 60); }).filter(Boolean); if (!L.length) return true;
      for (var i = 0; i < L.length; i++) { var v = L[i], f = foods.find(function (y) { return y.food_name === v; }); if (a.items.some(function (y) { return f ? y.code === f.food_code : y.name === v; })) continue; if (a.items.length >= MAX) { LIFE.toast('一次最多 ' + MAX + ' 道，後面的下次再問'); patch({}); draw(); return false; } a.items.push(f ? { code: f.food_code, note: '' } : { code: 'new' + i + '-' + Date.now(), name: v, note: '' }); } patch({}); draw(); return true; };
    set(a.items.length > 1 ? '一起問 ' + a.items.length + ' 道' : '問 AI', [!a.items.length ? h('p', { class: 'mt0' }, '把常吃的幾道打在下面，一次最多 ' + MAX + ' 道。也可以只附照片。') : null, rows,
      rest.length && a.items.length < MAX ? h('details', { class: 'eat-add' }, h('summary', null, '再加幾道'), h('div', { class: 'chs' }, rest.map(function (f) { return h('button', { type: 'button', class: 'chp', onclick: function () { if (a.items.length >= MAX) return LIFE.toast('一次最多 ' + MAX + ' 道'); a.items.push({ code: f.food_code, note: '' }); patch({}); draw(); var d = sheet.body.querySelector('details'); if (d) d.open = true; } }, f.food_name, big(f) ? h('small', null, '缺') : null); }))) : null,
      h('div', { class: 'eat-own' }, own, LIFE.btn('加', more, 's')),
      h('div', { class: 'eat-askb' }, PX.button(pic), ths), h('p', { class: 'm' }, '附上包裝、菜單或實物的照片會比較準。對方查好會直接寫進你的清單，不會再來回問你。')],
    [warnP(), one ? LIFE.btn('從清單拿掉', function () { LIFE.save(function () { return LIFE.store.add('foods', Object.assign(COLS(one), { is_active: false })); }, { say: '拿掉了：' + one.food_name, undo: function (r) { return LIFE.store.correct('foods', r.id, { void: true }) || true; } }); sheet.close(); }) : null, LIFE.btn('請 AI 查', function () { if (more()) send(); }, 'p')]);
  }
  /* 提問按完：清單重看一次；拿掉的那一道不再等、也不再留卡片，免得按「好」又存回去 */
  var decided = function (gone) { foods = LIFE.store.peek('foods').rows.map(E.whole); if (gone && E.fa) { patch({ items: E.fa.items.filter(function (x) { return x.code !== gone; }) }); if (!E.fa.items.length) return quit(); } if (sheet) draw(); };
  function drawWait() {
    var a = E.fa, S = state(), th = h('div', { class: 'eat-ths' }); if (S.got.length || S.lost.length || S.more.length) return drawGot(S); var offer = E.offerRow(decided); PX.ready.then(function () { LIFE.fill(th, PX.thumbs()); th.hidden = !PX.list().length; });
    set('等對方寫入', [offer, h('p', { class: 'eat-said mt0' }, a.items.map(nameOf).join('、'), h('small', null, LIFE.log.stamp(a.at) + ' 問的。' + (a.fix ? '重寫的' : '') + '寫好以後回到這一頁，會自己讀到。')), a.fix ? h('p', { class: 'm' }, '把重寫的話貼回剛才那段對話，或貼到新的對話都可以。') : null, th].concat(E.outBox(O, PX.list().length, function () { if (sheet) draw(); })),
      [LIFE.btn('不問了', quit), LIFE.btn('改內容', function () { patch({ step: 'pick' }); draw(); }), LIFE.btn('看寫好了沒', function () { E.look(true); }, 'p')]);
  }
  /* 送出去以後的那幾顆：分享、複製、常用的對話、各家連結、備用的貼上。這一餐的等待畫面也用 */
  E.outBox = function (O, pics, again, paste) {
    return [h('div', { class: 'eat-two' }, navigator.share ? LIFE.btn('分享給 AI', O.share, 's', 'share') : null, LIFE.btn('複製開場白', function () { O.copied('開場白複製好了'); }, 's'), E.chatBtn(O, again)), warnP(),
      h('p', { class: 'm' }, '這一頁沒辦法替你貼進別的網站，到那邊要自己按貼上。' + (pics ? '照片用「分享」可以一起帶，用複製的就在那邊附上。' : '')),
      h('details', { class: 'eat-add' }, h('summary', null, '對方說寫不進去？'), h('p', { class: 'm' }, '它會改回一份報告。整份複製，再回來按這顆。'), LIFE.btn('貼上結果', paste || pasteFood, 's', 'paste')),
      h('details', { class: 'eat-add' }, h('summary', null, '直接開其他 AI'), h('p', { class: 'm' }, '網址只帶短的問題，不含試算表；要它直接寫入，就在那邊改貼開場白。'), O.links())];
  };

  /* ---------- 收到了 ---------- */
  var diff = function (old, now) { return E.NUT.concat([]).map(function (n, i) { var c = ['energy_kcal', 'protein_g', 'fat_g', 'carb_g', 'fiber_g', 'sodium_mg'][i], a = old ? old[c] : null, b = now[c]; return b === null || b === undefined ? n.label + ' ' + (a === null || a === undefined ? '沒查到' : LIFE.fmt(a) + '（沒換）') : n.label + ' ' + (a !== null && a !== undefined && a !== b ? LIFE.fmt(a) + ' → ' : '') + LIFE.fmt(b) + ' ' + n.unit; }); };
  var COLS = function (f) { var o = {}; Object.keys(LIFE.env.tables.foods.cols).forEach(function (k) { o[k] = f[k] === undefined ? null : f[k]; }); return o; };
  function drawGot(S) {
    var a = E.fa, say = function (r, t) { return LIFE.save(function () { return LIFE.store.add('foods', r) || true; }, { say: t }); };
    var done = function (x) { a.items = a.items.filter(function (y) { return y !== x; }); foods = LIFE.store.peek('foods').rows.map(E.whole); patch({}); if (a.items.length || S.more.length > 1) draw(); else quit(); };
    var give = function (x, now) { var old = x && x.old; if (old ? say(Object.assign(COLS(old), { confirm_status: old.confirm_status || 'confirmed' }), old.food_name + '：用回原本的') : say(Object.assign(COLS(now), { is_active: false }), '拿掉了：' + now.food_name)) done(x); };
    var take1 = function (x, f) { if (say(Object.assign(COLS(f._held || f), { confirm_status: 'confirmed' }), '用 ' + E.who(f) + ' 的')) done(x); };
    var fix = function (x0, f) { var o = f._held || f, x = Object.assign(E.newItem(), { name: f.food_name, portion: o.serving_desc, kcal: o.energy_kcal, protein: o.protein_g, fat: o.fat_g, carb: o.carb_g, fiber: o.fiber_g, sodium: o.sodium_mg, bites: o.est_bite_count, chew: o.chew_level, chewSec: o.est_chew_sec, conf: o.confidence, basis: o.nutrition_basis }); E.editItem({ item: x, flags: (f._bad || []).map(E.whyText).concat(f._odd || []).map(function (t) { return { bad: true, text: t }; }), food: true, onsave: function () { if (LIFE.save(function () { return put(Object.assign({}, f, { food_name: x.name }), x, E.who(f), f.estimated_on, f.note); }, { say: '改好了' })) done(x0); } }); };
    var card = function (x, f, vers) {
      var o = f._held || f, many = vers && vers.length > 1, bad = (f._bad || []).map(function (b) { return E.whyText(b) + '。這一格先不用'; }).concat((f._odd || []).map(function (t) { return t + '。先不用這些數字'; }));
      if (many) return h('div', { class: 'eat-got' }, h('b', null, f.food_name), h('p', null, '這一道被寫了 ' + vers.length + ' 次，現在用最後一次的。要用哪一個？'), vers.map(function (v) { var w = v._held || v; return h('div', { class: 'eat-ver' }, h('p', null, E.who(v) + '：' + diff(null, w).join('・')), v._odd ? h('ul', { class: 'eat-flags' }, v._odd.map(function (t) { return h('li', { class: 'bad' }, t); })) : null, LIFE.btn('用 ' + E.who(v) + ' 的', function () { take1(x, v); }, 's')); }), h('div', { class: 'eat-two' }, LIFE.btn(x.old ? '都不要，用回原本的' : '都不要', function () { give(x, f); }, 's')));
      return h('div', { class: 'eat-got' }, h('b', null, f.food_name, o.serving_desc ? h('small', { class: 'm' }, '　' + o.serving_desc) : null), h('p', null, diff(x ? x.old : null, o).join('・')), h('p', { class: 'm' }, (from(o).join('・') || LIFE.log.from(f) + ' 寫的') + (f.note ? '。' + f.note : '')),
        bad.length ? h('ul', { class: 'eat-flags' }, bad.map(function (t) { return h('li', { class: 'bad' }, t); })) : null, h('div', { class: 'eat-two' }, f._odd ? LIFE.btn('數字沒錯，就用這個', function () { take1(x, f); }, 's') : null, LIFE.btn('改', function () { fix(x, f); }, 's'), LIFE.btn(x && x.old ? '不要，用回原本的' : '不要這道', function () { give(x, f); }, 's')));
    };
    var again = S.lost.length || S.got.some(function (g) { return g.now._bad && g.now._bad.length; });
    /* 名稱、備註是這一頁接回來的：按「好」時存成完整的一版，別的入口讀到的也是完整的 */
    var fine = function () { foods = LIFE.store.peek('foods').rows.map(E.whole); S.got.forEach(function (g) { if (!find(g.x.code)) return; var f = g.now, raw = LIFE.store.versions('foods', g.x.code).find(function (v) { return v.id === f.id; }); if (raw && raw.id === f.id && !f._odd && !(f._bad || []).length && g.x.old && (raw.food_name !== f.food_name || raw.place !== f.place || (raw.note || '') !== (f.note || ''))) LIFE.store.add('foods', COLS(f)); }); quit(); };
    set(S.got.length || S.more.length ? '收到了' : '有寫進來，但沒收', [E.offerRow(decided), S.got.map(function (g) { return card(g.x, g.now, g.vers); }), S.lost.map(E.lostRow), S.more.length ? [h('p', { class: 'm' }, '還多寫了這幾道，不是你問的：'), S.more.map(function (f) { return card(null, f); })] : null,
      S.left.length ? h('p', { class: 'm' }, '還沒寫：' + S.left.map(nameOf).join('、')) : null, again ? h('div', { class: 'eat-two' }, LIFE.btn('請對方重寫沒寫好的', function () { redo(S); }, 's')) : null],
    [S.left.length || S.lost.length ? LIFE.btn('再等等', function () { sheet.close(); }) : null, LIFE.btn(S.got.length || S.more.length ? '好' : '先不管', fine, 'p')]);
  }

  /* ---------- 備用：貼回報告 ---------- */
  var flat = function (s) { return E.noMoney(String(s || '').normalize('NFKC')).replace(/\s/g, ''); };
  var take = function (text) {
    var r = E.parseReport(text); if (!r) return E.isPrompt(text) ? '這是開場白，不是回覆。到 AI 那邊複製它回的那一份。' : /已寫入|寫好了/.test(text) ? '對方說已經寫入了，不用貼。按「看寫好了沒」。' : text.trim() ? '讀不出來。要整份複製，從「飲食報告開始」到「結束」。' : '剪貼簿是空的。';
    var left = E.fa.items.slice(); r.items.forEach(function (x) { var n = flat(x.name), y = left.find(function (z) { return flat((foodOf(z) || {}).food_name) === n; }) || left.length === 1 && r.items.length === 1 && left[0]; if (y) left.splice(left.indexOf(y), 1); x.code = y ? y.code : null; var o = y && y.old; x.on = !!y && E.anyNum(x) && !(o && /^(label|official)$/.test(o.nutrition_basis || '') && (x.basis || 'estimate') === 'estimate'); });
    patch({ step: 'done', rep: r }); return '';
  };
  var pasteFood = E.foodPaste = function () { return E.pasteBox({ take: take, title: '貼上結果', btn: '讀這份', done: function () { draw(); } }); };
  /* 存一版：報告沒給的照舊 */
  var put = function (f, x, who, day, note) {
    var or = function (v, o) { return v === null || v === undefined ? o : v; }, any = E.anyNum(x);
    return LIFE.store.add('foods', Object.assign(COLS(f), { food_name: f.food_name || x.name, serving_desc: x.portion || f.serving_desc, energy_kcal: or(x.kcal, f.energy_kcal), protein_g: or(x.protein, f.protein_g), fat_g: or(x.fat, f.fat_g), carb_g: or(x.carb, f.carb_g), fiber_g: or(x.fiber, f.fiber_g), sodium_mg: or(x.sodium, f.sodium_mg), est_bite_count: x.bites > 0 ? Math.round(x.bites) : f.est_bite_count, chew_level: x.chew || f.chew_level, est_chew_sec: or(x.chewSec, f.est_chew_sec), confidence: x.conf, is_active: true, confirm_status: 'confirmed', note: note, nutrition_basis: any ? x.basis || 'estimate' : f.nutrition_basis, estimated_by: any ? who : f.estimated_by, estimated_on: any ? day || LIFE.date() : f.estimated_on }));
  };
  function drawReview() {
    var R = E.fa.rep, F = E.check(R, true), byCode = function (c) { var x = E.fa.items.find(function (y) { return y.code === c; }); return x ? foodOf(x) : null; }, keep = function () { patch({ rep: R }); draw(); };
    var rows = R.items.map(function (x, i) {
      var f = byCode(x.code), mine = F.filter(function (y) { return y.i === i; }), on = LIFE.toggle({ label: f ? f.food_name || x.name : x.name || '沒有名稱', value: x.on, onchange: function (v) { x.on = v; patch({ rep: R }); } }), now = { energy_kcal: x.kcal, protein_g: x.protein, fat_g: x.fat, carb_g: x.carb, fiber_g: x.fiber, sodium_mg: x.sodium };
      var swap = f && /^(label|official)$/.test(f.nutrition_basis || '') && (x.basis || 'estimate') === 'estimate';
      return h('div', { class: 'eat-got' }, f ? on : [h('b', null, x.name || '沒有名稱'), LIFE.select({ label: '這是哪一道', value: null, options: [{ value: null, label: '對不上，這是哪一道？' }].concat(E.fa.items.filter(function (y) { return !R.items.some(function (z) { return z.code === y.code; }); }).map(function (y) { return { value: y.code, label: byCode(y.code).food_name || '照片上的這一道' }; })), onchange: function (v) { x.code = v; x.on = !!v && E.anyNum(x); keep(); } })],
        h('p', null, diff(f, now).join('・')), h('p', { class: 'm' }, [x.basis === 'label' ? '包裝標示' : x.basis === 'official' ? '店家公布' : 'AI 估的', x.portion, x.conf ? '把握' + E.word(E.CONF, x.conf) : '沒說把握', x.why].filter(Boolean).join('・')), swap ? h('p', { class: 'm' }, '原本是' + from(f)[0] + '，這次是估的。要換才打開。') : null,
        mine.some(function (y) { return y.bad; }) ? h('ul', { class: 'eat-flags' }, mine.filter(function (y) { return y.bad; }).map(function (y) { return h('li', { class: 'bad' }, y.text); })) : null, LIFE.btn('改', function () { E.editItem({ item: x, flags: mine, food: true, onsave: function () { x.on = !!x.code; keep(); } }); }, 's'));
    });
    set('看過再存', [h('p', { class: 'm mt0' }, (R.by || 'AI') + ' 給的。打開的才會存。'), rows], [LIFE.btn('重貼', function () { patch({ step: 'asked', rep: null }); draw(); pasteFood(); }), LIFE.btn('存進清單', function () {
      var L = R.items.filter(function (x) { return x.on && x.code; }); if (!L.length) return LIFE.toast('還沒有打開要存的');
      if (LIFE.save(function () { return L.map(function (x) { var f = byCode(x.code); return put(f, x, R.by || 'AI', LIFE.date(), E.aiNote(f.note, x.why)); }); }, { say: '存好 ' + L.length + ' 道', undo: function (rows) { rows.forEach(function (r) { LIFE.store.correct('foods', r.id, { void: true }); }); return true; } })) quit();
    }, 'p')]);
  }
})(LIFE.h);
