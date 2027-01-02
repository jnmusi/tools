/* 花費：記一筆、這個月的花費、記餐點時的「花多少」。樣式放 money.css
   ---- 存在哪 ---- 金額只存在 expenses 一個地方，餐點不另存；用 meal_id 連回那一餐，一餐可以有好幾筆
   ---- 給別頁用 ---- LIFE.money.today()、month() 馬上回 { total, count, other }，讀不到回 null。total、count 只算預設幣別；other 是外幣 [{ currency, total, count }]，不換算
     LIFE.open('money') 開「記一筆」，LIFE.open('money', 'month') 看這個月。LIFE.money.say(180) → '180 元'
   ---- 餐點變了，花費怎麼辦 ---- 更正時刻或店家：原本和餐點一樣的花費跟著改。更正金額：更正那一筆；清空：作廢那一筆
     作廢餐點：另外問要不要連花費一起作廢；留著的話花費照算，只是寫「那一餐已作廢」；重記同一餐時當作還沒連，照下面一段問。更正或作廢花費：餐點不動
   ---- 同一餐記了兩次 ---- 前後三小時內有還沒連到餐點的外食花費（或還沒有花費的餐點），給一顆「就是這一餐」，按了就把已經記的那一筆更正成連到那一餐，不多寫一筆。沒按就各自一筆，清單標「可能重複」
   ---- 怎麼付、從哪裡扣 ---- 怎麼付是當場用的（現金、信用卡、行動支付的名字），從哪裡扣是錢最後從哪張卡或哪個戶頭出去（account_code，名稱在設定 money.account）。付現金就不問。同一種付法記得上次從哪裡扣
   ---- 照片上的帳單 ---- AI 讀到的店名和總額（E.billOf）只先填在「花多少」那一格，他按了存檔的按鈕才寫進花費
   不收卡號：付款方式與扣款的地方只有名稱，名稱、店家與備註像卡號的不給存 */
'use strict';
(function (h) {
  var G = LIFE.log, M = LIFE.money = {}, DINING = 'dining', GONE = '那一餐已作廢', MAX = 9999999, NEAR = 3 * 3600e3, WHOLE = ['TWD', 'JPY', 'KRW'], back = 0, view = 'day', tops = {};
  LIFE.ICONS.money = '<path d="M4 7.5h14.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18zM4 7.5A1.8 1.8 0 0 1 5.8 5.5H17v2M20 11.5h-4a2 2 0 0 0 0 4h4"/>'; LIFE.ICONS.del = '<path d="M9 6h11v12H9l-5.5-6zM12 9.5l5 5M17 9.5l-5 5"/>';
  G.cats.splice(1, 0, ['money', '花費', 'o']);

  /* ---- 設定：類別、付款方式、幣別 ---- 幣別排第一的是預設。設定讀不到時還是要能記，所以各留一個最基本的 */
  M.curs = function () { var L = LIFE.cfgList('money.currency'); return L.length ? L : [{ code: 'TWD', value: '台幣', unit: '元' }]; };
  M.cats = function () { var L = LIFE.cfgList('money.category'); return L.length ? L : [{ code: DINING, value: '外食' }]; };
  M.pays = function () { return LIFE.cfgList('money.payment'); };
  M.accts = function () { return LIFE.cfgList('money.account'); };
  var CASH = 'cash', NEWOPT = '\n', acctName = function (code) { var a = code && find(M.accts(), code); return a ? a.value : code ? '已拿掉的扣款方式' : null; };
  var base = function () { return M.curs()[0].code; }, find = function (L, code) { return L.find(function (x) { return x.code === code; }); };
  /* 清單裡已經拿掉的選項，改舊的一筆時照樣列出來 */
  var keepOld = function (L, code, name) { return !code && !name || find(L, code) ? L : L.concat({ code: code, value: name || code }); };
  var chipsOf = function (L) { return L.map(function (x) { return { value: x.code, label: x.value }; }); };
  var r2 = function (n) { return Math.round(n * 100) / 100; }, num = function (n) { return r2(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); };
  var unit = function (code) { var c = find(M.curs(), code); return c ? c.unit || c.value : code; };
  M.say = function (n, code) { return num(n) + ' ' + unit(code || base()); };

  /* ---- 算 ---- */
  var sum = function (L) { return r2(L.reduce(function (n, r) { return n + (r.amount || 0); }, 0)); }, home = function (r) { return r.currency === base(); };
  M.tally = function (rows) {
    var mine = rows.filter(home), o = {}; rows.forEach(function (r) { if (!home(r)) (o[r.currency] = o[r.currency] || []).push(r); });
    return { total: sum(mine), count: mine.length, other: Object.keys(o).map(function (k) { return { currency: k, total: sum(o[k]), count: o[k].length }; }) };
  };
  /* 外食平均一餐：同一餐的幾筆算一餐，沒有連到餐點的一筆算一餐。幾個人一起吃的只算自己那份 */
  M.perMeal = function (rows) { var L = rows.filter(function (r) { return home(r) && r.category_code === DINING; }), n = new Set(L.map(function (r) { return r.meal_id || r.id; })).size, who = new Map(LIFE.store.peek('meals').rows.map(function (m) { return [m.id, LIFE.eat.cut(LIFE.eat.peopleOf(m))]; })); return { meals: n, avg: n ? sum(L.map(function (r) { return { amount: (r.amount || 0) * (who.get(r.meal_id) || 1) }; })) / n : null }; };
  /* 別的入口寫的列可能漏欄：沒有日期就用時刻推；連時刻也沒有、或沒有金額、幣別的，算讀不懂，不加進合計 */
  var tidy = function (rows) {
    var ok = [], bad = 0; rows.forEach(function (r) { var d = /^\d{4}-\d\d-\d\d$/.test(r.local_date || '') ? r.local_date : r.occurred_at && !isNaN(Date.parse(r.occurred_at)) ? LIFE.date(Date.parse(r.occurred_at)) : null; if (!d || r.amount === null || !r.currency) bad++; else ok.push(Object.assign(r, { local_date: d })); }); return { rows: ok, bad: bad };
  };
  var asked = false, all = function () {
    var p = LIFE.store.peek('expenses'); if (p.loaded) return tidy(p.rows).rows;
    if (!asked) { asked = true; LIFE.store.read('expenses').then(function () { if (/^#?(home)?$/.test(location.hash) && !document.querySelector('dialog[open]')) LIFE.refresh(); }).catch(function (e) { console.warn(e); }); } /* 還沒有人讀過：自己讀一次，讀到再重畫首頁 */
    return null;
  };
  var during = function (at) { var L = all(); return L && M.tally(L.filter(function (r) { return r.local_date.slice(0, at.length) === at; })); };
  M.today = function () { return during(LIFE.date()); }; M.month = function () { return during(LIFE.date().slice(0, 7)); };

  /* ---- 寫 ---- */
  /* 十三到十九個數字、又對得上卡號檢查碼的，不存 */
  M.safe = function (text, what) {
    (String(text || '').normalize('NFKC').match(/\d(?:[ -]?\d){12,18}/g) || []).forEach(function (s) {
      var n = s.replace(/\D/g, '').split('').reverse().reduce(function (t, d, i) { d = +d * (i % 2 ? 2 : 1); return t + (d > 9 ? d - 9 : d); }, 0); if (n % 10 === 0) throw new Error(what + '裡有像卡號的數字，拿掉再存');
    }); return text || null;
  };
  var payCols = function (code, old) { var p = find(M.pays(), code); return { payment_code: code || null, payment_method: p ? p.value : code && old ? old.payment_method : null }; };
  M.lastPay = function () { var L = M.pays(), k = LIFE.keep('money-pay'); if (find(L, k)) return k; var r = LIFE.store.peek('expenses').rows.filter(function (x) { return find(L, x.payment_code); }).pop(); return r ? r.payment_code : null; };
  /* 這種付法上次從哪裡扣：先看這台記得的，沒有就看試算表裡最近一筆 */
  M.lastAcct = function (pay) { if (!pay || pay === CASH) return null; var L = M.accts(), k = (LIFE.keep('money-acct') || {})[pay]; if (k !== undefined) return find(L, k) ? k : null; var r = LIFE.store.peek('expenses').rows.filter(function (x) { return x.payment_code === pay && find(L, x.account_code); }).pop(); return r ? r.account_code : null; };
  var learn = function (pay, acct) { if (!pay) return; LIFE.keep('money-pay', pay); if (pay === CASH || acct === undefined) return; var o = LIFE.keep('money-acct') || {}; o[pay] = acct || null; LIFE.keep('money-acct', o); };
  /* 清單加一個：只問名稱。done(新的代號) */
  M.addOpt = function (key, done) {
    var way = key === 'money.payment', L = way ? M.pays() : M.accts(), t = LIFE.text({ label: '名稱', placeholder: way ? '例：某某 Pay' : '例：某某簽帳卡、某某銀行', required: true });
    var s = LIFE.sheet({ title: way ? '加一種付法' : '加一個扣款的地方', sub: '只寫名稱，不要寫卡號或帳號。', body: LIFE.field('名稱', t), foot: [LIFE.btn('加進清單', function () {
      var v, p, code; try { v = M.safe(t.get(), '名稱'); if (/\d(?:[ -]?\d){7}|[*＊xX•]{2,}[ -]*\d/.test(v.normalize('NFKC'))) throw new Error('名稱裡有像帳號的數字，拿掉再加'); var had = L.find(function (x) { return x.value === v; }); if (had) { s.close(); return done(had.code); } code = (way ? 'pay_' : 'acct_') + Date.now().toString(36); p = LIFE.setCfg(key, v, code, { value_type: 'text', unit: null, sort_order: L.length + 1, description: way ? '付款方式清單；只寫方式，不寫卡號或帳號' : '從哪裡扣的清單；只寫名稱，不寫卡號或帳號' }); } catch (e) { return LIFE.toast(e.message, { bad: true }); }
      p.then(function () { s.close(); done(code); }).catch(function (e) { console.warn(e); LIFE.toast('沒有加成，再試一次', { bad: true }); });
    }, 'p')] });
  };
  /* 怎麼付、從哪裡扣，兩格並排；付現金就不問從哪裡扣。old：正在改的那一筆。回 { el, get() → { pay, acct } } */
  M.ways = function (old, p, a, onchange) {
    var el = h('span', { class: 'mny-how' }), pay, acct, more = [{ value: NEWOPT, label: '加一個…' }], tell = function () { if (onchange) onchange(); };
    var draw = function () {
      var L = keepOld(M.pays(), old && old.payment_code, old && old.payment_method), A = keepOld(M.accts(), old && old.account_code, old && acctName(old.account_code));
      pay = LIFE.select({ label: '怎麼付', value: p || null, options: [{ value: null, label: '沒記怎麼付' }].concat(chipsOf(L), more), onchange: function (v) { if (v === NEWOPT) { pay.set(p || null); return M.addOpt('money.payment', function (c) { p = c; a = M.lastAcct(c); draw(); tell(); }); } p = v; a = M.lastAcct(v); draw(); tell(); } });
      acct = LIFE.select({ label: '從哪裡扣', value: a || null, options: [{ value: null, label: '從哪裡扣？' }].concat(chipsOf(A), more), onchange: function (v) { if (v === NEWOPT) { acct.set(a || null); return M.addOpt('money.account', function (c) { a = c; draw(); tell(); }); } a = v; tell(); } });
      acct.el.hidden = p === CASH || !p && !a; var on = document.activeElement && el.contains(document.activeElement); LIFE.fill(el, pay, acct); if (on) pay.el.focus();
    };
    draw(); return { el: el, get: function () { return { pay: p || null, acct: p !== CASH ? a || null : null }; } };
  };
  /* 記一筆：{ amount, cur, cat, shop, pay, acct 從哪裡扣, meal 餐點編號, at, note }。沒給類別就是外食 */
  M.add = function (o) {
    var cat = o.cat || DINING, c = find(M.cats(), cat), row = LIFE.store.add('expenses', Object.assign({ occurred_at: o.at, amount: o.amount, currency: o.cur || base(), category_code: cat, category: c ? c.value : '外食', merchant: M.safe(o.shop, '店家'), meal_id: o.meal || null, note: M.safe(o.note, '備註'), account_code: o.acct || null }, payCols(o.pay)));
    learn(o.pay, o.acct); return row;
  };
  M.linked = function (id) { return LIFE.store.peek('expenses').rows.filter(function (r) { return r.meal_id === id; }); };
  var several = function (L) { var t = M.tally(L); return (t.count ? [M.say(t.total)] : []).concat(t.other.map(function (x) { return M.say(x.total, x.currency); })).join('、'); };
  M.ofMeal = function (id) { var L = M.linked(id); if (!L.length) return null; var m = LIFE.store.peek('meals').rows.find(function (x) { return x.id === id; }), p = LIFE.eat.peopleOf(m), t = M.tally(L); return several(L) + (L.length > 1 ? '，' + L.length + ' 筆' : '') + (LIFE.eat.together(p) && t.count ? '，你那份約 ' + M.say(Math.round(t.total * LIFE.eat.cut(p))) : ''); };
  /* 只有一筆、是這一頁記的、又是預設幣別，才能在餐點那邊直接改；其他的到花費那邊改 */
  var simple = function (L) { return !L.length || L.length === 1 && G.mine(L[0]) && home(L[0]); };
  /* 餐點存好以後，讓花費跟上。v：{ amount, pay, acct, shop 照片上的店名 }，null＝金額沒有動。was：更正前的那一餐 */
  M.sync = function (meal, v, was) {
    var L = M.linked(meal.id), one = simple(L), place = meal.place || null;
    if (!L.length) { if (v && v.use) M.attach(v.use, meal.id); else if (v && v.was) return; /* 看著的那一筆已經作廢 */ else if (v && v.amount) M.add({ amount: v.amount, pay: v.pay, acct: v.acct, meal: meal.id, at: meal.occurred_at, shop: place || v.shop }); return; }
    if (one && v && v.was !== L[0].id) v = null; /* 看著的不是現在這一筆：不動它 */
    L.filter(G.mine).forEach(function (r) {
      var c = {}; if (one && v && v.amount === null) { LIFE.store.correct('expenses', r.id, { void: true }); LIFE.eat.billNo(meal.id); return; }
      if (was && Date.parse(was.occurred_at) !== Date.parse(meal.occurred_at) && Date.parse(r.occurred_at) === Date.parse(was.occurred_at)) c.occurred_at = meal.occurred_at;
      if (was && (was.place || null) !== place && (r.merchant || null) === (was.place || null)) c.merchant = M.safe(place, '店家');
      if (one && v) { if (v.amount !== r.amount) c.amount = v.amount; if ((v.pay || null) !== (r.payment_code || null)) Object.assign(c, payCols(v.pay, r)); var ac = v.pay === CASH ? null : v.acct; if (ac !== undefined && (ac || null) !== (r.account_code || null)) c.account_code = ac || null; if (c.amount !== undefined || 'payment_code' in c || 'account_code' in c) learn(v.pay, v.acct); }
      if (Object.keys(c).length) LIFE.store.correct('expenses', r.id, c);
    });
  };
  /* 前後三小時內最近的：還沒連到餐點的外食花費、還沒有花費的餐點 */
  var gap = function (r, at) { return Math.abs(Date.parse(r.occurred_at) - at); }, close = function (L, at) { return L.filter(function (r) { return gap(r, at) <= NEAR; }).sort(function (a, b) { return gap(a, at) - gap(b, at); })[0] || null; };
  /* 花費算不算連著：連到的那一餐已經作廢，就當作還沒連。餐點還沒讀到時，有編號就算連著 */
  var tiedNow = function () { var p = LIFE.store.peek('meals'), ids = p.loaded ? new Set(p.rows.map(function (m) { return m.id; })) : null; return function (r) { return !!r.meal_id && (!ids || ids.has(r.meal_id)); }; };
  M.looseCost = function (at) { var on = tiedNow(); return close(LIFE.store.peek('expenses').rows.filter(function (r) { return G.mine(r) && home(r) && r.category_code === DINING && !on(r); }), at); };
  M.looseMeal = function (at) { var paid = new Set(LIFE.store.peek('expenses').rows.map(function (r) { return r.meal_id; })); return close(LIFE.store.peek('meals').rows.filter(function (m) { return !paid.has(m.id); }), at); };
  /* 已經記的那一筆連到餐點（id 給 null 是拆開）。只改這一欄；那一筆已經不在就不動 */
  M.attach = function (cost, meal) { return LIFE.store.peek('expenses').rows.some(function (r) { return r.id === cost; }) ? LIFE.store.correct('expenses', cost, { meal_id: meal }) : null; };
  /* 沒連到餐點的外食，三小時內又有一筆跟著餐點記的：可能是同一筆 */
  M.twin = function (r) { if (r.category_code !== DINING) return null; var on = tiedNow(); return on(r) ? null : close(LIFE.store.peek('expenses').rows.filter(function (x) { return x.id !== r.id && on(x) && x.category_code === DINING && x.currency === r.currency; }), Date.parse(r.occurred_at)); };
  /* 字沒變就不重畫：按下去的瞬間重畫會讓這一下落空 */
  var words = function (tie, a, b) { if (tie.textContent !== a + b) LIFE.fill(tie, h('span', null, a), h('b', null, b)); };
  /* 那一餐重寫成新的一列：花費改連到新的 */
  M.move = function (from, to) { M.linked(from).filter(G.mine).forEach(function (r) { LIFE.store.correct('expenses', r.id, { meal_id: to }); }); };
  /* 餐點作廢以後問一句。不答、按外面、關掉頁面，花費都留著 */
  M.gone = async function (id) {
    try { await LIFE.store.read('expenses'); } catch (e) { LIFE.toast('讀不到花費。這一餐如果記過，花費還留著', { bad: true }); return; }
    var L = M.linked(id).filter(G.mine); if (!L.length) return;
    if (!await LIFE.ask({ title: '花費也一起作廢？', text: '這一餐記了 ' + several(L) + '。留著的話，還是會算進當天和當月。', ok: '一起作廢', no: '花費留著', danger: true })) return;
    if (LIFE.save(function () { G.drop('expenses', M.linked(id).filter(G.mine)); return true; }, { say: '花費也作廢了' })) G.tell();
  };

  /* ---- 記餐點時的「花多少」---- 一格金額，填了才出現付款方式。{ slim 地方小, meal 已經有的那一餐（可以是函式）, at 這一餐的時刻（可以是函式；沒給就是現在）, value:{ amount, pay, acct, use }, guess 讀不到花費時先顯示的, bill 函式，回照片上讀到的 { amount, shop }（可沒有）, onchange（草稿不算數時給 null） }；get() 回 { amount, pay, use 要連上的那一筆, was 本來就記著的那一筆, no 看過照片上的金額、清掉不要, of 看著哪一餐填的 }，payId 花費還沒讀到時，已經知道的那一筆，要到花費那邊改的回 null */
  M.box = function (o) {
    var mealId = function () { return (typeof o.meal === 'function' ? o.meal() : o.meal) || null; }, ready = function () { return LIFE.store.peek('expenses').loaded; };
    var el = h('div', { class: 'mny-box' }), lock = false, V0 = o.value, seen = !!V0 && !!V0.no, hit = !!V0 && !(V0.amount === null && !V0.use && !seen && !!o.bill), /* 先前空著的不算決定，照片上的金額還是先填；看過又清掉的（seen）才算不要 */ whole = WHOLE.includes(base()), used = null, tie = h('button', { type: 'button', class: 'mny-tie', onclick: function () { used = tie.cost; hit = true; show(); tell(); } });
    /* 地方小的畫面（slim）：問這一句時先收起輸入格，要另外填再打開 */
    var own = LIFE.btn('另外填', function () { var b = billNow(); open = true; offer(); if (b) { seen = true; n.set(b.amount); tell(); } n.input.focus(); }, 's'), open = false;
    var n = LIFE.num({ label: '花多少', unit: unit(base()), min: whole ? 1 : .01, max: MAX, step: whole ? 1 : .01, width: '5.4em', placeholder: o.slim ? '可以不填' : '可略過', onchange: function () { tell(); } });
    var way = null, was = null, paper = h('p', { class: 'mny-bill' }), billNow = function () { var id = mealId(); return o.bill && !(id && M.linked(id).length) ? o.bill() : null; };
    var amount = function () { try { return n.get(); } catch (e) { return null; } }, face = function () {
      if (way) way.el.hidden = !amount(); /* 填了金額才出現 */
      var b = billNow(), on = !!b && amount() === b.amount; if (b && amount() !== null) seen = true; /* 格子裡有過數字，之後清掉就是不要 */ LIFE.fill(paper, !b ? null : on ? '照片上讀到的' + (b.shop ? '（' + b.shop + '）' : '') + '，看一下對不對' : amount() === null && !seen && (!o.slim || !ready()) ? LIFE.btn('照片上是 ' + M.say(b.amount) + '，填上', function () { n.set(b.amount); tell(); }, 's') : null); paper.hidden = !paper.firstChild || tie.cost && el.classList.contains('tight');
    };
    var draw = function (v, old) { was = old; n.set(v.amount); way = M.ways(old, v.pay, v.acct !== undefined ? v.acct : old ? old.account_code : M.lastAcct(v.pay), function () { tell(); }); LIFE.fill(el, h('span', { class: 'fl' }, '花多少'), n, way, tie, own, paper); offer(); };
    n.input.addEventListener('blur', function () { if (open && n.input.value === '') { open = false; offer(); } }); /* 沒填就離開：回到剛才那一句 */
    /* 餐點表單裡的時刻可以改：照改過的找 */
    var at = null, atNow = function () { try { return at || (typeof o.at === 'function' ? o.at() : o.at) || Date.now(); } catch (e) { return Date.now(); } }, named = function (r) { return M.say(r.amount) + (r.merchant ? '（' + r.merchant + '）' : ''); }, offer = function () { var id = mealId(), r = id && M.linked(id).length ? null : M.looseCost(atNow()); tie.cost = r; tie.hidden = !r; var tight = !!o.slim && !!r && !open && n.input.value === ''; el.classList.toggle('tight', tight); own.hidden = !tight; if (o.slim && !tight) tie.hidden = true; if (r) words(tie, '剛才記過 ' + named(r), '就是這一餐'); face(); };
    var alive = function (id) { var on = tiedNow(); return LIFE.store.peek('expenses').rows.find(function (r) { return r.id === id && !on(r); }) || null; };
    var get = function () { if (used && !alive(used.id)) { used = null; hit = false; show(); throw Object.assign(new Error('剛才那一筆已經不在了，再看一次花多少'), { swap: true }); } if (!used && !lock && re()) throw Object.assign(new Error('這一餐的花費有變，看一下花多少，再按一次'), { swap: true }); if (lock) return null; if (used) return { amount: used.amount, pay: used.payment_code, use: used.id };
      var w = way.get(), v = { amount: n.get(), pay: w.pay }, b = billNow(); if (was) v.was = was.id; else if (!ready() && (o.value && o.value.was || o.payId)) v.was = o.value && o.value.was || o.payId; var id = mealId(); if (id && (b || was)) v.of = id; /* 這個數字是看著哪一餐的填的 */ if (w.acct || was && was.account_code || w.pay && w.pay !== CASH && M.accts().length) v.acct = w.acct; if (b) { if (v.amount === null) { if (seen) v.no = true; } else if (b.shop) v.shop = b.shop; } return v; };
    var tell = function () { var v; try { v = get(); } catch (e) { return; } hit = true; face(); if (o.onchange) o.onchange(v); };
    var drawn = null, drawnRow = null, forget = function () { var had = !!o.value; o.value = null; hit = false; seen = false; if (had && o.onchange) o.onchange(null); };
    /* 畫好以後換成別餐，或這一餐多了、少了花費：重畫。自己填的數字留著；看著那一餐填的不帶走。回 true＝畫面換過 */
    var re = function () {
      var id = mealId(), L = id ? M.linked(id) : [], row = L.map(function (x) { return x.id; }).join() || null; if (id === drawn && (row === drawnRow || !ready())) return false;
      if (row && id === drawn && !drawnRow && row === (o.value && o.value.was || o.payId)) { was = L[0]; drawnRow = row; return false; } /* 花費剛讀到，就是他改的那一筆：改的留著 */
      var keep = row === null && !was && !seen && amount() !== null; if (keep) { drawn = id; drawnRow = null; return false; } o.value = o.value || {}; forget(); show(); return true;
    };
    var show = function () {
      var p = LIFE.store.peek('expenses'), id = mealId(), L = id ? M.linked(id) : [], r = L[0]; drawn = id; drawnRow = L.map(function (x) { return x.id; }).join() || null;
      /* 草稿是別餐的，或這一餐後來才有花費（到「花費」記了又連上）：草稿不算，照現在的 */
      if (o.value && !o.value.use && (o.value.of && o.value.of !== id || r && o.value.was !== r.id)) forget();
      lock = !simple(L);
      if (!used && o.value && o.value.use) { used = alive(o.value.use); if (!used) { hit = false; if (p.loaded) o.value = null; } else hit = true; } /* 重新開頁時花費還沒讀到：先空著，讀到再接回來 */
      if (lock) { LIFE.fill(el, h('span', { class: 'fl' }, '花多少'), h('span', { class: 'mny-had' }, M.ofMeal(id), h('small', null, '要改的話，到「花費」點那一筆'))); return; }
      if (used) { LIFE.fill(el, h('span', { class: 'fl' }, '花多少'), h('span', { class: 'mny-had' }, named(used), h('small', null, '用剛才記的，不會多一筆')), LIFE.btn('不是這一餐', function () { used = null; o.value = null; show(); tell(); }, 's')); el.classList.remove('tight'); return; }
      var b = o.slim && p.loaded && !r && !M.looseCost(atNow()) && billNow(); /* 剛才記過一筆的先問是不是同一筆，不先填；花費還沒讀到，也先不填 */
      draw(hit && o.value ? o.value : r ? { amount: r.amount, pay: r.payment_code, acct: r.account_code } : !p.loaded && o.guess || { amount: b ? b.amount : null, pay: M.lastPay() }, r);
    };
    show(); var move = function (t) { at = t; if (!used && !lock) offer(); };
    if (!LIFE.store.peek('expenses').loaded) LIFE.store.read('expenses').then(function () { if (!hit) show(); else if (el.isConnected && !used && !lock && re()) LIFE.toast('這一餐的花費有變，看一下花多少'); }).catch(function () { /* 讀不到就先照這台知道的 */ });
    /* 要連上的那一筆，存檔前先向試算表重讀：別台已經作廢或連走了就不寫，免得把它救回來。沒有網路、四秒沒回應就照這台知道的 */
    var check = async function () {
      if (!used) return true; try { await Promise.race([LIFE.store.read(['expenses', 'meals'], { fresh: true }), new Promise(function (ok) { setTimeout(ok, 4000); })]); } catch (e) { /* 連不上：照這台知道的 */ }
      if (!used || alive(used.id)) return true; used = null; o.value = null; show(); tell(); LIFE.toast('剛才那一筆已經在別的地方作廢或連走了，沒有存。看一下花多少，再按一次', { bad: true }); return false;
    };
    /* 輸入時鍵盤彈出、畫面變矮：把這一格捲到看得見 */
    var see = function () { if (document.activeElement === n.input) n.input.scrollIntoView({ block: 'center' }); }, V = window.visualViewport || window;
    n.input.addEventListener('focus', function () { V.addEventListener('resize', see); setTimeout(see, 0); }); n.input.addEventListener('blur', function () { V.removeEventListener('resize', see); });
    return { el: el, get: get, at: move, check: check, re: re };
  };
  /* 放按鈕的那一塊：有要連上的花費時，存檔的按鈕先等 check() 過了才真的按下去 */
  M.guard = function (area, box) {
    var pass = false, busy = false; area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !/記下|存更正|第一口/.test(b.textContent)) return; if (pass) { pass = false; return; }
      var v = null; try { v = box.get(); } catch (x) { if (x.swap) { e.stopPropagation(); e.preventDefault(); LIFE.toast(x.message, { bad: true }); } return; } if (!busy && !(v && v.use)) return;
      e.stopPropagation(); e.preventDefault(); if (busy) return; busy = true; b.setAttribute('aria-busy', 'true');
      box.check().then(function (ok) { busy = false; b.removeAttribute('aria-busy'); if (ok && b.isConnected) { pass = true; b.click(); pass = false; } });
    }, true); return area;
  };

  /* ---- 快速記一筆（更正也用這一張）---- 打開就能按數字，按「記下」就好；其他的都先選好了 */
  var shops = function () { var out = [], put = function (s) { if (s && !out.includes(s)) out.push(s); }; LIFE.store.peek('expenses').rows.slice().reverse().forEach(function (r) { put(r.merchant); }); LIFE.store.peek('meals').rows.slice().reverse().forEach(function (r) { put(r.place); }); return out.slice(0, 8); };
  var sheet = function (r) {
    var cats = r ? keepOld(M.cats(), r.category_code, r.category) : M.cats(), curs = r ? keepOld(M.curs(), r.currency) : M.curs(), seen = shops(), done = false;
    if (r && r.merchant) seen = [r.merchant].concat(seen.filter(function (x) { return x !== r.merchant; }));
    var str = r ? String(r.amount) : '', fresh = !!r, out = h('output', { 'aria-label': '金額' }), pad = h('div', { class: 'mny-pad' }), cur = LIFE.select({ label: '幣別', value: r ? r.currency : base(), options: curs.map(function (c) { return { value: c.code, label: c.unit || c.value }; }), onchange: function () { if (WHOLE.includes(cur.get())) str = str.split('.')[0]; keys(); } });
    var press = function (k) {
      if (fresh && k !== 'del') str = ''; fresh = false; /* 更正時一按數字就是重打，按倒退才是改尾數 */
      var s = k === 'del' ? str.slice(0, -1) : k === '.' ? (str.includes('.') ? str : (str || '0') + '.') : str + k; s = s.replace(/^0+(?=\d)/, ''); if (/^\d{0,7}(\.\d{0,2})?$/.test(s)) str = s; draw();
    };
    var draw = function () { var p = str.split('.'); out.textContent = str ? Number(p[0]).toLocaleString('en-US') + (p.length > 1 ? '.' + p[1] : '') : '0'; out.classList.toggle('no', !Number(str)); };
    var keys = function () { LIFE.fill(pad, ['1', '2', '3', '4', '5', '6', '7', '8', '9', WHOLE.includes(cur.get()) ? '00' : '.', '0', 'del'].map(function (k) { return h('button', { type: 'button', 'aria-label': k === 'del' ? '刪一個字' : k === '.' ? '小數點' : null, onclick: function () { press(k); } }, k === 'del' ? LIFE.icon('del') : k); })); draw(); }; keys();
    var cat = LIFE.chips({ label: '類別', scroll: true, value: r ? r.category_code : find(cats, DINING) ? DINING : cats[0].code, options: chipsOf(cats) }), way = M.ways(r, r ? r.payment_code : M.lastPay(), r ? r.account_code : M.lastAcct(M.lastPay()));
    var NEW = '\n', name = LIFE.text({ label: '店家', placeholder: '店名，可以不寫' }), shop = LIFE.chips({ label: '最近的店家', scroll: true, none: true, value: r ? r.merchant : null, options: [{ value: NEW, label: '寫店名' }].concat(seen.map(function (x) { return { value: x, label: x }; })), onchange: function (v) { name.el.hidden = v !== NEW; if (v === NEW) name.el.focus(); } }); name.el.hidden = seen.length > 0;
    var when = LIFE.when(r ? { value: new Date(r.occurred_at) } : { label: '時刻' }), note = LIFE.text({ label: '備註', placeholder: '不要寫卡號或帳號', value: r && r.note }), was = r && r.meal_id && (mealName(r) || '那一餐'), meal = was === GONE ? null : was, /* 那一餐作廢了，就當作還沒連 */ tied = null, cut = false;
    /* 三小時內有還沒花費的餐點：一按連上。更正時已經連著的，給「拆開」 */
    var tie = h('button', { type: 'button', class: 'mny-tie', onclick: function () { if (meal) cut = !cut; else tied = tied ? null : tie.meal; offer(); } }), offer = function () {
      if (meal) { words(tie, (cut ? '存了就拆開：' : '連到 ') + meal, cut ? '還是連著' : '拆開'); return; }
      var t; try { t = when.get().getTime(); } catch (e) { return; } var m = tied || M.looseMeal(t); tie.meal = m; tie.hidden = !m || cat.get() !== DINING; if (m) words(tie, LIFE.hm(m.occurred_at) + ' ' + LIFE.eat.typeName(m.meal_type) + '：' + m.title, tied ? '已連上' : '就是這一餐'); tie.setAttribute('aria-pressed', String(!!tied)); };
    var strip = h('button', { type: 'button', class: 'mny-sum', onclick: function () { s.close(); LIFE.go('money'); } }), sums = function () { var a = LIFE.store.peek('expenses').loaded && M.today(), b = a && M.month(); LIFE.fill(strip, h('span', null, a ? '今天 ' + M.say(a.total) + '・這個月 ' + M.say(b.total) : '看這個月的花費'), LIFE.icon('chev')); };
    if (!r) { sums(); LIFE.store.read(['expenses', 'meals']).then(function () { sums(); offer(); }).catch(function () { /* 讀不到就不寫數字 */ }); }
    var go = function () {
      if (done) return; var row = LIFE.save(function () {
        var amount = Number(str), v = { cat: cat.get(), pay: way.get().pay, acct: way.get().acct, shop: name.el.hidden ? shop.get() : name.get(), note: note.get(), cur: cur.get() }, t = when.get(), to = tied && !tie.hidden && !M.linked(tied.id).length ? tied.id : null; if (!amount) throw new Error('先按金額');
        if (!r) return M.add(Object.assign(v, { amount: amount, at: t, meal: to }));
        var c = find(cats, v.cat), o = Object.assign({ amount: amount, currency: v.cur, category_code: v.cat, category: c ? c.value : r.category, merchant: M.safe(v.shop, '店家'), note: M.safe(v.note, '備註'), account_code: v.acct || null }, payCols(v.pay, r)); learn(v.pay, v.acct); if (t.getTime() !== Date.parse(r.occurred_at)) o.occurred_at = t; if (cut) o.meal_id = null; else if (to) o.meal_id = to; return LIFE.store.correct('expenses', r.id, o);
      }, { say: r ? '改好了' : '記下了：' + M.say(Number(str), cur.get()), sheet: s, undo: r ? null : function (x) { G.drop('expenses', [x]); } });
      if (row) { done = true; G.tell(); }
    };
    var line = function (label, c) { return h('div', { class: 'mny-ln' }, h('span', { class: 'fl' }, label), c); };
    var s = LIFE.sheet({ title: r ? '更正：花費' : '花費', sub: meal ? '連到 ' + meal : was || null, body: h('div', { class: 'mny-q' }, r ? null : strip, h('div', { class: 'mny-big' }, out, curs.length > 1 ? cur : h('span', null, unit(cur.get()))), pad, tie, line('類別', cat), line('店家', seen.length ? [shop, name] : name), line('怎麼付', way),
      h('details', { class: 'mny-more', open: !!r, ontoggle: function (e) { if (e.target.open && !r) e.target.scrollIntoView({ block: 'end' }); } }, h('summary', null, '改時間、加備註'), LIFE.field('什麼時候', when), LIFE.field('備註', note))), foot: [LIFE.btn(r ? '存更正' : '記下', go, 'p')] });
    offer(); s.el.addEventListener('change', offer); s.el.addEventListener('click', function (e) { if (!e.target.closest('.mny-pad')) offer(); }); /* 按數字不用重找 */
    /* 電腦直接打數字，Enter 就記下 */
    s.el.addEventListener('keydown', function (e) { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; if (/^\d$/.test(e.key) || e.key === '.' && !WHOLE.includes(cur.get())) press(e.key); else if (e.key === 'Backspace') press('del'); else if (e.key === 'Enter' && (e.target.closest('.mny-pad') || !/^(BUTTON|SUMMARY)$/.test(e.target.tagName))) go(); else return; e.preventDefault(); });
  };

  /* ---- 看一筆 ---- 清單、更正、作廢沿用今日紀錄那一套 */
  var mealName = function (r) { if (!r.meal_id) return null; var p = LIFE.store.peek('meals'), m = p.rows.find(function (x) { return x.id === r.meal_id; }); return m ? LIFE.eat.typeName(m.meal_type) + '：' + m.title : p.loaded ? GONE : null; };
  var twinSay = function (r) { var x = M.twin(r); return x ? LIFE.hm(x.occurred_at) + ' 跟著「' + mealName(x) + '」也記了 ' + M.say(x.amount, x.currency) + '。是同一筆的話，作廢其中一筆' : null; };
  G.kind('expenses', { cat: 'money', dot: 'o', label: '花費', name: function (r) { return r.merchant || r.category || '花費'; }, right: function (r) { return M.say(r.amount || 0, r.currency); },
    sub: function (r) { return [r.merchant ? r.category : '', r.payment_method, mealName(r), M.twin(r) ? '可能重複' : ''].filter(Boolean).join('・'); },
    more: function (r) { return [['金額', M.say(r.amount || 0, r.currency)], ['類別', r.category], ['店家', r.merchant], ['怎麼付', r.payment_method], ['從哪裡扣', acctName(r.account_code)], ['哪一餐', mealName(r)], ['可能重複', twinSay(r)]]; }, edit: sheet, gone: function (r) { if (r.meal_id) LIFE.eat.billNo(r.meal_id); } });

  /* ---- 這個月的花費 ---- 只列數字，不評價多少 */
  var group = function (rows, key) { var m = new Map(); rows.forEach(function (r) { var k = key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return Array.from(m.entries()); };
  var subtotal = function (rows, key) { return group(rows.filter(home), key).map(function (x) { return { name: x[0], n: x[1].length, total: sum(x[1]) }; }).sort(function (a, b) { return b.total - a.total; }).map(function (x) { return LIFE.row({ name: x.name, sub: x.n + ' 筆', right: M.say(x.total) }); }); };
  LIFE.page('money', { paper: true, title: '花費', icon: 'money', order: 90, tables: ['expenses'], leave: function () { back = 0; view = 'day'; tops = {}; }, head: function () { return { title: '花費', sub: '今天和每個月花了多少' }; },
    render: async function (el) {
      try { await LIFE.store.read('meals'); } catch (e) { /* 讀不到餐點，就只是少寫是哪一餐 */ }
      var R = tidy((await LIFE.store.read('expenses')).expenses), L = R.rows.reverse(), now = LIFE.date(), first = new Date(+now.slice(0, 4), +now.slice(5, 7) - 1 - back, 1), ym = LIFE.date(first).slice(0, 7), rows = L.filter(function (r) { return r.local_date.slice(0, 7) === ym; }), T = M.tally(rows), D = M.tally(rows.filter(function (r) { return r.local_date === now; })), A = M.perMeal(rows);
      var fact = function (label, v, foot) { return h('div', null, h('small', null, label), h('b', null, v === null ? '—' : num(v), v === null ? null : h('i', null, unit(base()))), h('small', null, foot)); };
      var long = (back ? '' : num(D.total)) + num(T.total) + (A.avg === null ? '' : num(Math.round(A.avg))), size = long.length > 20 ? ' xs' : long.length > 13 ? ' sm' : ''; /* 位數多就縮小，三格不貼在一起 */
      var step = function (n, text, icon) { var b = LIFE.icBtn(icon, text, function () { back += n; LIFE.refresh(); }); b.disabled = n < 0 ? !back : !L.some(function (r) { return r.local_date.slice(0, 7) < ym; }); return b; };
      var top = h('section', { class: 'mny-top' }, h('header', null, h('h2', null, (ym.slice(0, 4) === now.slice(0, 4) ? '' : ym.slice(0, 4) + ' 年 ') + +ym.slice(5) + ' 月'), h('div', { class: 'mny-nv' }, step(1, '上個月', 'back'), step(-1, '下個月', 'chev'))),
        h('div', { class: 'mny-facts' + size }, back ? null : fact('今天', D.total, D.count + ' 筆'), fact(back ? '整個月' : '這個月', T.total, T.count + ' 筆'), fact('外食平均一餐', A.avg === null ? null : Math.round(A.avg), A.meals ? A.meals + ' 餐，算你那份' : '還沒有外食')),
        T.other.length ? h('p', { class: 'm mny-fx' }, '另外還有 ' + T.other.map(function (x) { return M.say(x.total, x.currency) + '（' + x.count + ' 筆）'; }).join('、') + '，沒有加進來') : null, R.bad ? h('p', { class: 'm mny-fx mny-odd' }, '有 ' + R.bad + ' 列讀不懂（少了日期、金額或幣別），沒有加進來。到試算表的 expenses 補上就會出現') : null);
      var days = group(rows, function (r) { return r.local_date; }).map(function (x) { return [h('h3', null, h('span', null, LIFE.dayName(x[0])), h('span', null, several(x[1]))), x[1].map(function (r) { var K = G.kinds.expenses; return LIFE.row({ time: isNaN(Date.parse(r.occurred_at)) ? '' : LIFE.hm(r.occurred_at), name: K.name(r), sub: [K.sub(r), G.mine(r) ? '' : G.from(r) + ' 記的'].filter(Boolean).join('・'), right: K.right(r), pending: r._pending, onclick: function () { G.open('expenses', r); } }); })]; });
      var none = function () { return LIFE.empty(back ? '這個月沒有花費紀錄。' : '這個月還沒有花費。'); }, part = function (id, title, list) { return h('section', { class: 'mny-part', 'data-part': id, 'aria-label': title }, h('h2', null, title), h('div', { class: 'mny-list' }, list.length ? list : none())); };
      /* 從哪裡扣：付現金的歸現金；沒記從哪裡扣的寫怎麼付，兩個都沒記就說沒記 */
      var from = function (r) { return r.payment_code === CASH ? r.payment_method || '現金' : r.account_code ? acctName(r.account_code) : r.payment_method ? r.payment_method + '（沒記從哪裡扣）' : '沒記怎麼付'; };
      var box = h('div', { class: 'mny', 'data-view': view }), pick = LIFE.seg({ label: '怎麼看', value: view, options: [{ value: 'day', label: '逐日' }, { value: 'cat', label: '類別' }, { value: 'shop', label: '店家' }, { value: 'acct', label: '扣款' }], onchange: function (v) { view = v; box.dataset.view = v; } });
      LIFE.fill(box, top, pick, part('day', '逐日', days), part('cat', '類別', subtotal(rows, function (r) { return r.category || '沒寫類別'; })), part('shop', '店家', subtotal(rows, function (r) { return r.merchant || '沒寫店家'; })), part('acct', '從哪裡扣', subtotal(rows, from)));
      /* 改完一筆、重讀以後，清單停在原來的地方 */
      box.querySelectorAll('.mny-part').forEach(function (p) { var l = p.querySelector('.mny-list'), k = ym + p.dataset.part; l.addEventListener('scroll', function () { tops[k] = l.scrollTop; }); setTimeout(function () { if (tops[k]) l.scrollTop = tops[k]; }, 0); });
      LIFE.pa.put(el, box, LIFE.pa.foot(LIFE.pa.go('記一筆', function () { sheet(); })));
    } });
  LIFE.entry({ id: 'money', name: '花費', icon: 'money', order: 15, open: function (arg) { if (arg === 'month') LIFE.go('money'); else sheet(); } });
})(LIFE.h);
