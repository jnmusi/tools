/* 投資模擬｜規則引擎（照「投資模擬｜規則書」v0.6 與「投資模擬｜頁面規格」v0.5）
   只算帳、不碰畫面：瀏覽器掛在 window.Engine，Node 用 require 做測試。小孩頁（./）與星星管理室的「理財儲蓄」分頁共用。
   規則的數字預設寫在下面 RULES，登入後用設定表 rules、moves 分頁的值蓋過（setRules）；設定表寫錯就丟錯，不默默用舊的。
   v2：50 元改成一顆一顆硬幣丟（bags），每個筒記得裡面是哪幾顆硬幣（coins），金額 buckets 一定等於硬幣加總（投資筒見下一行）。
   v3（規則書 v0.6）：買了的錢留在投資筒裡。buckets.invest 是「可以用的」，custody 是「投資中的」，coins.invest 是兩個加起來、筒裡數得到的硬幣。
   所有金額都是整數元。週次：第 1 週從開始日（週六）算起，每 7 天一週。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* ---------- 規則書的數字（改規則只改這裡） ---------- */
var RULES = {
  allowance: 50,          // 每週六零用錢（規則書一.1）
  minEach: 5,             // 需要、分享、投資每筒至少（二.1）
  needLine: 100,          // 需要筒的緊急預備金線（二.5）
  maxGoals: 2,            // 想要筒目標數（二.6）
  dep: { price: 10, back: 11, weeks: 4, cap: 20 },                          // 定存（三）
  fund: { start: 10, min: 5, max: 20, cap: 12,
          moves: [[1, 50], [0, 30], [-1, 20]] },                            // 基金（三）
  stock: { start: 10, min: 3, max: 30, cap: 6,
           moves: [[4, 10], [2, 25], [1, 20], [0, 10], [-1, 10], [-2, 15], [-3, 10]] }, // 股票（三）
  monthWeeks: 4, quarterWeeks: 13,                                          // 九
  budgetMonth: 200                                                          // 七.1
};
var BUCKETS = ['need', 'home', 'give', 'invest', 'want'];
var KINDS = [50, 10, 5, 1];                                 // 硬幣，大到小
var DEF_COINS = { 50: 0, 10: 2, 5: 4, 1: 10 };              // 還沒有任何一週填過硬幣時用這一組（設定表 coins_default）

/* ---------- 設定表 → 規則 ---------- */
/** rows：{key:value}；moves：[{prod, move, pct}]。有錯丟出一句看得懂的話。 */
function setRules(kv, moves) {
  var bad = [], n = JSON.parse(JSON.stringify(RULES)), dc = null;
  function num(key, lo, hi, set) { var v = String(kv[key] == null ? '' : kv[key]).trim(); if (!v) { bad.push(key + ' 沒有填'); return; } if (!/^\d+$/.test(v) || +v < lo || +v > hi) { bad.push(key + '「' + v + '」要是 ' + lo + ' 到 ' + hi + ' 的整數'); return; } set(+v); }
  num('allowance', 1, 9999, function (v) { n.allowance = v; }); num('min_each', 1, 999, function (v) { n.minEach = v; });
  num('need_line', 1, 99999, function (v) { n.needLine = v; }); num('max_goals', 1, 5, function (v) { n.maxGoals = v; });
  num('dep_price', 1, 9999, function (v) { n.dep.price = v; }); num('dep_back', 1, 9999, function (v) { n.dep.back = v; }); num('dep_weeks', 1, 52, function (v) { n.dep.weeks = v; }); num('dep_cap', 1, 999, function (v) { n.dep.cap = v; });
  ['fund', 'stock'].forEach(function (p) { num(p + '_start', 1, 9999, function (v) { n[p].start = v; }); num(p + '_min', 1, 9999, function (v) { n[p].min = v; }); num(p + '_max', 1, 9999, function (v) { n[p].max = v; }); num(p + '_cap', 1, 999, function (v) { n[p].cap = v; });
    var m = (moves || []).filter(function (x) { return String(x.prod).trim() === p; }).map(function (x) { return [Number(x.move), Number(x.pct)]; });
    if (!m.length || m.some(function (x) { return Math.floor(x[0]) !== x[0] || !(x[1] > 0); })) bad.push('moves 分頁 ' + p + ' 的漲跌要是整數、百分比要大於 0');
    else if (Math.abs(m.reduce(function (a, x) { return a + x[1]; }, 0) - 100) > 1e-9) bad.push('moves 分頁 ' + p + ' 的百分比加起來不是 100');
    else n[p].moves = m;
    if (!(n[p].min <= n[p].start && n[p].start <= n[p].max)) bad.push(p + ' 的起價要在最低與最高之間'); });
  num('month_weeks', 1, 12, function (v) { n.monthWeeks = v; }); num('quarter_weeks', 1, 52, function (v) { n.quarterWeeks = v; }); num('budget_month', 1, 99999, function (v) { n.budgetMonth = v; });
  if (n.dep.back < n.dep.price) bad.push('dep_back 不能比 dep_price 小');
  dc = parseCoins(kv.coins_default);
  if (!bad.length && (!dc || sumCoins(dc) !== n.allowance || !splitOk(dc, [n.minEach, n.minEach, n.minEach]))) bad.push('coins_default 要剛好 ' + n.allowance + ' 元，而且分得出三個筒各 ' + n.minEach + ' 元');
  if (bad.length) { var e = new Error('設定表的規則有問題：' + bad.join('；')); e.name = 'RulesError'; throw e; }
  Object.keys(n).forEach(function (k) { RULES[k] = n[k]; }); KINDS.forEach(function (k) { DEF_COINS[k] = dc[k]; });
  return RULES;
}

/* ---------- 硬幣 ---------- */
function noCoins() { return { 50: 0, 10: 0, 5: 0, 1: 0 }; }
function cloneCoins(c) { var o = noCoins(); KINDS.forEach(function (k) { o[k] = Math.max(0, Math.floor(+(c || {})[k] || 0)); }); return o; }
function sumCoins(c) { return KINDS.reduce(function (a, k) { return a + k * (c[k] || 0); }, 0); }
function countCoins(c) { return KINDS.reduce(function (a, k) { return a + (c[k] || 0); }, 0); }
/** '50x0 10x2 5x4 1x10' → {50:0,10:2,5:4,1:10} */
function parseCoins(t) { var o = noCoins(), ok = true, any = false; String(t || '').trim().split(/[\s,，、]+/).forEach(function (p) { var m = /^(50|10|5|1)x(\d{1,3})$/i.exec(p); if (!m) { if (p) ok = false; return; } o[m[1]] = +m[2]; any = true; }); return ok && any ? o : null; }
/** 幾元換成最少顆的硬幣 */
function change(n) { var o = noCoins(); KINDS.forEach(function (k) { o[k] = Math.floor(n / k); n -= o[k] * k; }); return o; }
/** 從這些硬幣裡挑出剛好 n 元（大的先用）；湊不出來回 null */
function pickExact(c, n) {
  var out = noCoins();
  function go(i, left) { if (!left) return true; if (i >= KINDS.length) return false; var k = KINDS[i], m = Math.min(c[k] || 0, Math.floor(left / k));
    for (; m >= 0; m--) { out[k] = m; if (go(i + 1, left - m * k)) return true; } out[k] = 0; return false; }
  return go(0, n) ? out : null;
}
/** 這些硬幣分不分得出每一格至少 needs[i] 元（三個筒各至少 5 元用） */
function splitOk(c, needs) {
  needs = needs.filter(function (x) { return x > 0; }).sort(function (a, b) { return b - a; });
  if (!needs.length) return true;
  var rest = needs.slice(1), need = needs[0], tried = {};
  function go(cur, got, i) {
    if (got >= need) { var key = KINDS.map(function (k) { return cur[k]; }).join(); if (tried[key]) return false; tried[key] = 1; return splitOk(cur, rest); }
    for (var j = i; j < KINDS.length; j++) { var k = KINDS[j]; if (!cur[k]) continue; var nx = cloneCoins(cur); nx[k]--; if (go(nx, got + k, j)) return true; }
    return false;
  }
  return go(cloneCoins(c), 0, 0);
}
function put(s, b, amt, coins) { coins = coins || change(amt); KINDS.forEach(function (k) { s.coins[b][k] += coins[k] || 0; }); s.buckets[b] += amt; }
/** 拿走 amt 元；硬幣湊不剛好時當作跟爸媽換零錢。回傳硬幣的變化（可能有正有負），復原時倒著加回去 */
function take(s, b, amt) { var d = takeCoins(s, b, amt); s.buckets[b] -= amt; return d; }
function takeCoins(s, b, amt) {
  var c = s.coins[b], before = cloneCoins(c), ex = pickExact(c, amt), i, left, d = noCoins();
  if (ex) KINDS.forEach(function (k) { c[k] -= ex[k]; });
  else { left = amt; for (i = KINDS.length - 1; i >= 0 && left > 0; i--) while (c[KINDS[i]] > 0 && left > 0) { c[KINDS[i]]--; left -= KINDS[i]; } var back = change(-left); KINDS.forEach(function (k) { c[k] += back[k]; }); }
  KINDS.forEach(function (k) { d[k] = c[k] - before[k]; }); return d;
}
function untake(s, b, amt, d) { var c = s.coins[b], good = d && KINDS.every(function (k) { return c[k] - d[k] >= 0; }); if (good) { KINDS.forEach(function (k) { c[k] -= d[k]; }); s.buckets[b] += amt; } else put(s, b, amt); }
/** 一個筒裡實際有多少硬幣：投資筒是可以用的加上投資中的 */
function jarTotal(s, b) { return s.buckets[b] + (b === 'invest' ? custody(s) : 0); }
/** 改成 n 元：原本的硬幣盡量不動，只補或拿走差額 */
function setAmt(s, b, n) { var d = n - jarTotal(s, b), c; if (d > 0) { c = change(d); KINDS.forEach(function (k) { s.coins[b][k] += c[k]; }); } else if (d < 0) takeCoins(s, b, -d); s.buckets[b] += d; }

/* ---------- 日期 ---------- */
function pad(n) { return (n < 10 ? '0' : '') + n; }
function toYmd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function parseYmd(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0); }
function addDays(ymd, n) { var d = parseYmd(ymd); d.setDate(d.getDate() + n); return toYmd(d); }
function dayDiff(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / 86400000); }
function isSaturday(ymd) { return parseYmd(ymd).getDay() === 6; }
/** 今天是週六回今天，否則回下一個週六 */
function nextSaturday(ymd) { var d = parseYmd(ymd).getDay(); return addDays(ymd, (6 - d + 7) % 7); }
/** 今天落在第幾週；開始日之前回 0 */
function weekOf(state, todayYmd) {
  var n = dayDiff(state.startYmd, todayYmd);
  return n < 0 ? 0 : Math.floor(n / 7) + 1;
}
function weekStart(state, w) { return addDays(state.startYmd, (w - 1) * 7); }

/* ---------- 亂數：同一顆種子、同一週，任何裝置算出來都一樣 ---------- */
function hash32(str) {
  var h = 2166136261 >>> 0, i;
  for (i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return h >>> 0;
}
function rand01(seed, tag, week) {
  var a = hash32(seed + '|' + tag + '|' + week);
  a = (a + 0x6D2B79F5) >>> 0;
  var t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** 照機率表抽一個漲跌：moves 是 [[漲跌元, 百分比], …]，百分比加起來 100 */
function drawMove(moves, r) {
  var acc = 0, i;
  for (i = 0; i < moves.length; i++) { acc += moves[i][1]; if (r * 100 < acc) return moves[i][0]; }
  return moves[moves.length - 1][0];
}
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function nextPrice(prod, prev, seed, week) {
  var R = RULES[prod];
  return clamp(prev + drawMove(R.moves, rand01(seed, prod, week)), R.min, R.max);
}
function randomSeed() {
  var s = '', i, a;
  try { a = new Uint32Array(4); (self.crypto || require('crypto').webcrypto).getRandomValues(a); for (i = 0; i < 4; i++) s += a[i].toString(36); }
  catch (e) { for (i = 0; i < 4; i++) s += Math.floor(Math.random() * 4294967296).toString(36); }
  return s;
}

/* ---------- 狀態 ---------- */
function int(n) { n = Math.floor(+n); return isFinite(n) && n > 0 ? n : 0; }
function newWeekRec() { return { investIn: 0, pl: { dep: 0, fund: 0, stock: 0 }, payouts: [], extra: 0, snap: null, depLeft: null, hold: null, closed: false, noAllow: false, open: false }; }
function money0(v) { return Math.min(MAX_MONEY, int(v)); }
function newState(o) {
  o = o || {};
  var s = {
    v: 3, rev: 0, run: String(o.run || ''), seed: o.seed || randomSeed(), startYmd: o.startYmd, kid: o.kid || '',
    week: 0, seen: 0, nextId: 1,
    buckets: { need: money0(o.need), home: money0(o.home), give: money0(o.give), invest: money0(o.invest), want: money0(o.want) },
    coins: {}, bags: [], adj: [], hist: [],
    prices: { fund: [null, RULES.fund.start], stock: [null, RULES.stock.start] },
    dep: [], fund: { units: 0, cost: 0 }, stock: { units: 0, cost: 0 },
    sells: [], goals: [], ledger: [], weeks: {}
  };
  BUCKETS.forEach(function (b) { s.coins[b] = change(s.buckets[b]); });
  return s;
}
function nid(s) { return s.nextId++; }
var MAX_MONEY = 99999;
/** 從雲端讀回來的存檔看起來對不對（形狀、整數、硬幣加總等於金額） */
function checkState(o) {
  if (!o || typeof o !== 'object' || o.v !== 3 || typeof o.seed !== 'string' || !o.seed || !/^\d{4}-\d{2}-\d{2}$/.test(o.startYmd || '') || !isSaturday(o.startYmd)) return false;
  if (![o.bags, o.dep, o.sells, o.goals, o.ledger, o.adj].every(Array.isArray) || !o.buckets || !o.coins || !o.prices || !o.fund || !o.stock || !o.weeks) return false;
  if (!(o.week >= 0) || Math.floor(o.week) !== o.week || !(o.nextId > 0)) return false;
  var w = Math.max(1, o.week);
  if (typeof (o.prices.fund || [])[w] !== 'number' || typeof (o.prices.stock || [])[w] !== 'number') return false;
  return BUCKETS.every(function (b) { var v = o.buckets[b], c = o.coins[b]; return typeof v === 'number' && v >= 0 && Math.floor(v) === v && !!c && KINDS.every(function (k) { return c[k] >= 0 && Math.floor(c[k]) === c[k]; }) && sumCoins(c) === jarTotal(o, b); });
}
var NOW = 0;   // 重做一遍（replay）時用當初按下的時間
function log(s, e) { e.id = nid(s); e.week = s.week; e.t = e.t || nowMs(); s.ledger.push(e); return e; }
function copyBuckets(b) { return { need: b.need, home: b.home, give: b.give, invest: b.invest, want: b.want }; }
function ok(extra) { var r = { ok: true }, k; if (extra) for (k in extra) r[k] = extra[k]; return r; }
function fail(code, extra) { var r = { ok: false, err: code }, k; if (extra) for (k in extra) r[k] = extra[k]; return r; }

/* ---------- 每週六：結上一週、開新的一週 ---------- */
function depLeftMap(s, atWeek) {
  var m = {}, i, left;
  for (i = 0; i < s.dep.length; i++) { left = s.dep[i].due - atWeek; m[left] = (m[left] || 0) + 1; }
  return m;
}
/** 結第 w 週：在第 w+1 週的週六做。算新價格、賺賠、發賣出與到期的錢。 */
function closeWeek(s, w) {
  var rec = s.weeks[w] || (s.weeks[w] = newWeekRec()), k = w + 1, i, it, proceeds, back, profit, keep = [];
  // 1. 新價格（第 k 週的價格）
  s.prices.fund[k] = nextPrice('fund', s.prices.fund[w], s.seed, k);
  s.prices.stock[k] = nextPrice('stock', s.prices.stock[w], s.seed, k);
  // 2. 這一週抱著的份數，隨價格賺或賠
  rec.pl.fund = s.fund.units * (s.prices.fund[k] - s.prices.fund[w]);
  rec.pl.stock = s.stock.units * (s.prices.stock[k] - s.prices.stock[w]);
  // 3. 賣出的錢：本金本來就在投資筒裡，變回可以用的；賺的由爸媽放進想要筒；賠的從投資筒拿出來（規則書六.3）
  for (i = 0; i < s.sells.length; i++) {
    it = s.sells[i]; proceeds = it.units * it.price;
    back = Math.min(it.cost, proceeds); profit = Math.max(0, proceeds - it.cost);
    s.buckets.invest += back; if (it.cost > back) takeCoins(s, 'invest', it.cost - back); put(s, 'want', profit);
    rec.payouts.push({ kind: 'sell', prod: it.prod, units: it.units, price: it.price, cost: it.cost, cash: proceeds, toInvest: back, toWant: profit, lose: it.cost - back });
    rec.extra += proceeds - it.cost;
  }
  s.sells = [];
  // 4. 到期的定存：10 元變回可以用的、爸媽放 1 元進想要筒
  var due = 0;
  for (i = 0; i < s.dep.length; i++) { if (s.dep[i].due <= k) due++; else keep.push(s.dep[i]); }
  s.dep = keep;
  if (due) {
    var D = RULES.dep, interest = (D.back - D.price) * due;
    s.buckets.invest += D.price * due; put(s, 'want', interest);
    rec.pl.dep = interest; rec.extra += interest;
    rec.payouts.push({ kind: 'dep', prod: 'dep', units: due, cash: D.back * due, toInvest: D.price * due, toWant: interest, lose: 0 });
  }
  rec.snap = copyBuckets(s.buckets); rec.snap.invest = jarTotal(s, 'invest');
  rec.depLeft = depLeftMap(s, k);
  rec.hold = { fund: s.fund.units, stock: s.stock.units, dep: s.dep.length };
  rec.closed = true;
}
function openWeek(s, k) {
  if (k >= 2) closeWeek(s, k - 1);
  var rec = s.weeks[k] = newWeekRec();
  rec.open = true;                                                  // 這一週的硬幣由 syncBags 照大人填的放進小袋子
  s.bags = s.bags.filter(function (b) { return !b.done; });         // 上一週分完的袋子收起來；沒分完的留著，先分舊的
  s.week = k;
}
/** 把狀態推進到第 target 週（只會往前）。回傳新開了幾週。 */
function advanceTo(s, target) {
  var n = 0;
  while (s.week < target) { openWeek(s, s.week + 1); n++; }
  return n;
}
function advanceToDate(s, todayYmd) { return advanceTo(s, weekOf(s, todayYmd)); }

/* ---------- 孩子的操作 ---------- */
/** live.weeks（以週六日期為鍵：{c:{50,10,5,1}, skip}）裡第 w 週要給哪幾顆。沒填就沿用最近一次剛好等於平常零用錢（allowance）的那一組；多給、少給、不給的那一週只算那一次，不會被沿用。 */
function coinsFor(s, weeks, w) {
  weeks = weeks || {}; var x = weeks[weekStart(s, w)], i;
  if (x && x.skip) return { skip: true, from: w, c: noCoins() };
  if (x && x.c) return { skip: false, from: w, c: cloneCoins(x.c) };
  for (i = w - 1; i >= 1; i--) { x = weeks[weekStart(s, i)]; if (x && !x.skip && x.c && sumCoins(x.c) === RULES.allowance) return { skip: false, from: i, c: cloneCoins(x.c) }; }
  return { skip: false, from: 0, c: cloneCoins(DEF_COINS) };
}
/** 這個金額可以拿哪幾顆：先有平常那一組（不到 50 元就先留三個 5 元），多的用 10、5、1 元；多出 100 元以上才用到 50 元，一個 50 元只能進一個筒。太少（不到三個筒各 5 元）回 null */
function coinsFit(amount) {
  var a = Math.floor(+amount), m = RULES.minEach, o, r, f; if (!(a >= 3 * m) || a > 9999) return null;
  if (a >= RULES.allowance) { o = cloneCoins(DEF_COINS); r = a - RULES.allowance; } else { o = change(m); KINDS.forEach(function (k) { o[k] *= 3; }); r = a - 3 * m; }
  if (r >= 100) { f = Math.floor((r - 50) / 50); o[50] += f; r -= f * 50; }
  o[10] += Math.floor(r / 10); r %= 10; o[5] += Math.floor(r / 5); o[1] += r % 5; return o;
}
/** 他已經丟了幾顆：配的時候先把那幾顆留在裡面，還沒湊到 5 元的筒也留得到，他才不用拿回來。放不下就回一般的配法 */
function coinsKeep(amount, bag) {
  var a = Math.floor(+amount), std = coinsFit(a), o, r; if (!std || !bag || !bag.put.length) return std;
  o = putCoins(bag); if (KINDS.every(function (k) { return std[k] >= o[k]; }) && splitOk(minus(std, o), lacks(bag))) return std;
  r = a - sumCoins(o); lacks(bag).forEach(function (n) { if (n > 0) { var c = change(n); KINDS.forEach(function (k) { o[k] += c[k]; }); r -= n; } });
  if (r < 0) return std; o[10] += Math.floor(r / 10); r %= 10; o[5] += Math.floor(r / 5); o[1] += r % 5; return o;
}
function minus(a, b) { var o = noCoins(); KINDS.forEach(function (k) { o[k] = a[k] - b[k]; }); return o; }
/** 他已經丟的跟這一組合不合：'' 合得起來；'back' 他要先拿回來；'done' 已經分完，換不了 */
function bagFits(bag, c) {
  if (!bag || !bag.put.length) return ''; var l = minus(cloneCoins(c), putCoins(bag)), neg = KINDS.some(function (k) { return l[k] < 0; });
  if (bag.done) return neg ? 'done' : ''; return neg || !splitOk(l, lacks(bag)) ? 'back' : '';
}
/** 大人填的這一組能不能存：加起來等於這次要給的 amount（沒給就不查），而且分得出三個筒各至少 5 元 */
function coinsProblem(c, amount) { c = cloneCoins(c); if (amount != null && sumCoins(c) !== +amount) return 'sum'; if (sumCoins(c) < 3 * RULES.minEach) return 'small'; return splitOk(c, [RULES.minEach, RULES.minEach, RULES.minEach]) ? '' : 'split'; }
function bagOf(s, w) { return s.bags.filter(function (b) { return b.week === w; })[0] || null; }
function putCoins(bag) { var o = noCoins(); bag.put.forEach(function (p) { o[p.v]++; }); return o; }
/** 照大人填的硬幣放好小袋子。已經丟進筒的不會被拿走：新的一組裝得下已經丟的才換，裝不下就標 clash，請他先拿回來。
    過了那一週還沒分完的袋子也要看：大人可能在他開過頁面之後才改（這週不給、換硬幣、改回要給）。
    過了那一週就不再請他拿回來：已經丟的算數，不給的那一週把剩下的收掉（rec.given 記那一週實際給了多少）。 */
function syncBags(s, weeks) {
  var changed = false, w, g, bag, used, left, rec, past, was;
  for (w = 1; w <= s.week; w++) {
    rec = s.weeks[w]; bag = bagOf(s, w); past = w < s.week;
    if (!rec || (past && !rec.open && !(bag && !bag.done) && !rec.noAllow)) continue;
    g = coinsFor(s, weeks, w); was = !!rec.noAllow;
    /* 分完後多給、他還沒動，大人又改不給或改少：回到原來分完的樣子，不必叫他拿回來 */
    if (bag && !bag.done && !past && bag.dn && bag.put.length === bag.dn && (g.skip || bagFits(bag, g.c))) {
      var pd = sums(bag); bag.c = noCoins(); bag.all = putCoins(bag); bag.done = true; bag.clash = false; bag.dn = 0; rec.given = sumCoins(bag.all); bag.eid = log(s, { type: 'alloc', forWeek: w, need: pd.need, home: pd.home, give: pd.give, invest: pd.invest }).id; changed = true; continue;
    }
    if (g.skip) {
      if (bag && bag.done) { if (bag.clash) { bag.clash = false; changed = true; } continue; }   // 已經分完才改不給：這次照他分的算
      if (bag && bag.put.length) {
        if (past) { var pc = sums(bag); bag.c = noCoins(); bag.all = putCoins(bag); bag.done = true; bag.clash = false; rec.given = sumCoins(bag.all); bag.eid = log(s, { type: 'alloc', forWeek: w, need: pc.need, home: pc.home, give: pc.give, invest: pc.invest }).id; changed = true; }
        else if (!bag.clash) { bag.clash = true; changed = true; }
        continue;
      }
      if (bag) { s.bags.splice(s.bags.indexOf(bag), 1); changed = true; }
      if (!rec.noAllow) { rec.noAllow = true; changed = true; }
      rec.open = false; continue;
    }
    if (coinsProblem(g.c)) g.c = cloneCoins(DEF_COINS);             // 存檔被改壞才會走到這裡
    if (rec.noAllow) { rec.noAllow = false; changed = true; }
    if (!bag) { if (!rec.open && past && !was) continue; s.bags.push({ week: w, c: g.c, all: cloneCoins(g.c), put: [], done: false, eid: 0, clash: false }); rec.given = sumCoins(g.c); s.bags.sort(function (a, b) { return a.week - b.week; }); rec.open = false; changed = true; continue; }
    rec.open = false;
    if (KINDS.every(function (k) { return bag.all[k] === g.c[k]; })) { if (bag.clash) { bag.clash = false; changed = true; } continue; }
    used = putCoins(bag); left = noCoins(); KINDS.forEach(function (k) { left[k] = g.c[k] - used[k]; });
    if (bag.done) {   // 已經分完：大人又多給，而且原來那幾顆都還在裡面，就把多的放回小袋子讓他接著分；改少的不動
      if (bag.clash) { bag.clash = false; changed = true; }
      if (past || !countCoins(left) || KINDS.some(function (k) { return left[k] < 0; })) continue;
      var ei = findEntry(s, bag.eid); if (ei >= 0) s.ledger.splice(ei, 1);
      bag.dn = bag.put.length; bag.eid = 0; bag.done = false; bag.c = left; bag.all = cloneCoins(g.c); rec.given = sumCoins(g.c); changed = true; continue;
    }
    if (KINDS.some(function (k) { return left[k] < 0; }) || !splitOk(left, lacks(bag))) { if (bag.clash !== !past) { bag.clash = !past; changed = true; } continue; }
    bag.c = left; bag.all = cloneCoins(g.c); rec.given = sumCoins(g.c); bag.clash = false; changed = true;
    if (!countCoins(left)) { var ps = sums(bag); bag.done = true; bag.eid = log(s, { type: 'alloc', forWeek: w, need: ps.need, home: ps.home, give: ps.give, invest: ps.invest }).id; }   // 改成剛好等於他已經丟的：就算分完了
  }
  return changed;
}
/** 現在要分的那一袋：最早還沒分完的；都分完了就是這一週那一袋（可以拿回來） */
function curBag(s) { return s.bags.filter(function (b) { return !b.done; })[0] || bagOf(s, s.week); }
function bagLeft(s) { var b = curBag(s); return b ? sumCoins(b.c) : 0; }
function sums(bag) { var o = { need: 0, home: 0, give: 0, invest: 0 }; bag.put.forEach(function (p) { o[p.b] += p.v; }); return o; }
/** 需要、分享（兩格合計）、投資各還差幾元才到至少 5 元 */
function lacks(bag) { var o = sums(bag), m = RULES.minEach; return [m - o.need, m - o.home - o.give, m - o.invest]; }
/** 丟一顆進筒：bucket 是 need、home、give、invest */
function drop(s, bucket, v) {
  var bag = curBag(s); v = +v;
  if (['need', 'home', 'give', 'invest'].indexOf(bucket) < 0) return fail('bucket');
  if (!bag || bag.done) return fail('no-allowance');
  if (!bag.c[v]) return fail('coin');
  bag.c[v]--; bag.put.push({ b: bucket, v: v, w: s.week });
  if (!splitOk(bag.c, lacks(bag))) { bag.c[v]++; bag.put.pop(); return fail('min'); }   // 再丟下去，別的筒就湊不到 5 元
  var one = noCoins(); one[v] = 1; put(s, bucket, v, one);
  if (bucket === 'invest') s.weeks[s.week].investIn += v;
  if (!countCoins(bag.c)) { var o = sums(bag); bag.done = true; bag.eid = log(s, { type: 'alloc', forWeek: bag.week, need: o.need, home: o.home, give: o.give, invest: o.invest }).id; }
  return ok({ done: bag.done });
}
function canTakeBack(s, buckets, v) {
  var bag = curBag(s), i, p; if (!bag) return -1;
  for (i = bag.put.length - 1; i >= 0; i--) { p = bag.put[i]; if (buckets.indexOf(p.b) >= 0 && s.buckets[p.b] >= p.v && (!v || p.v === v) && (p.b !== 'invest' || s.weeks[p.w || s.week].investIn >= p.v)) return i; }
  return -1;
}
/** 把這一袋裡最後丟進這幾格的那一顆拿回來。v 是重做時指定的那一種硬幣；對帳把硬幣換過、筒裡沒有那一種時就換零錢 */
function takeBack(s, buckets, v) {
  var i = canTakeBack(s, buckets, v), bag = curBag(s), p, e; if (i < 0) return fail('none');
  p = bag.put.splice(i, 1)[0]; bag.dn = 0; if (s.coins[p.b][p.v] > 0) s.coins[p.b][p.v]--; else takeCoins(s, p.b, p.v); s.buckets[p.b] -= p.v; bag.c[p.v]++;
  if (p.b === 'invest') s.weeks[p.w || s.week].investIn -= p.v;
  if (bag.done) { bag.done = false; e = s.ledger[findEntry(s, bag.eid)]; if (e) s.ledger.splice(s.ledger.indexOf(e), 1); bag.eid = 0; }
  return ok({ v: p.v, b: p.b });
}
function priceNow(s, prod) { return prod === 'dep' ? RULES.dep.price : s.prices[prod][Math.max(1, s.week)]; }   // 開始前（第 0 週）看到的是起價
function held(s, prod) { return prod === 'dep' ? s.dep.length : s[prod].units; }
/** 最多還能買幾份（看上限與投資筒的錢） */
function canBuy(s, prod) {
  if (s.week < 1) return 0;
  var room = RULES[prod].cap - held(s, prod), p = priceNow(s, prod);
  return Math.max(0, Math.min(room, Math.floor(s.buckets.invest / p)));
}
function buy(s, prod, units) {
  if (s.week < 1) return fail('not-open');
  if (!RULES[prod] || !RULES[prod].cap) return fail('prod');
  units = int(units); if (!units) return fail('units');
  var price = priceNow(s, prod), cost = price * units, ids = [], i;
  if (held(s, prod) + units > RULES[prod].cap) return fail('cap');
  if (s.buckets.invest < cost) return fail('cash');
  s.buckets.invest -= cost;   // 硬幣不動，留在投資筒裡
  if (prod === 'dep') for (i = 0; i < units; i++) { var d = { id: nid(s), buyWeek: s.week, due: s.week + RULES.dep.weeks }; s.dep.push(d); ids.push(d.id); }
  else { s[prod].units += units; s[prod].cost += cost; }
  return ok({ entry: log(s, { type: 'buy', prod: prod, units: units, price: price, cost: cost, ids: ids }) });
}
/** 賣這幾份的成本：全賣就把剩下的算完，賣一部分照份數比例 */
function sellCost(s, prod, units) { var h = s[prod]; return units >= h.units ? h.cost : Math.round(h.cost * units / h.units); }
function sell(s, prod, units) {
  if (prod !== 'fund' && prod !== 'stock') return fail('prod');
  units = int(units); var h = s[prod];
  if (!units || units > h.units) return fail('units');
  var price = priceNow(s, prod), cost = sellCost(s, prod, units);
  h.units -= units; h.cost -= cost;
  var it = { id: nid(s), prod: prod, units: units, price: price, cost: cost, week: s.week };
  s.sells.push(it);
  return ok({ sell: it, entry: log(s, { type: 'sell', prod: prod, units: units, price: price, cost: cost, sellId: it.id }) });
}
/** 從任何一筒拿錢出來用，記一筆（規則書二.7） */
function spend(s, bucket, amount, what, icon) {
  if (BUCKETS.indexOf(bucket) < 0) return fail('bucket');
  amount = int(amount); if (!amount) return fail('amount');
  if (s.buckets[bucket] < amount) return fail('cash');
  var cd = take(s, bucket, amount);
  return ok({ entry: log(s, { type: 'spend', cd: cd, bucket: bucket, amount: amount, what: String(what || '').slice(0, 30), icon: icon || '' }) });
}
/* 目標（想要筒，最多 2 個，順序就是第一、第二） */
function addGoal(s, g) {
  if (s.goals.length >= RULES.maxGoals) return fail('full');
  var price = int(g.price), name = String(g.name || '').trim().slice(0, 12);
  if (!price || !name) return fail('goal');
  var goal = { id: nid(s), name: name, icon: g.icon || 'star', price: price };
  s.goals.push(goal); return ok({ goal: goal });
}
function removeGoal(s, id) { var n = s.goals.length; s.goals = s.goals.filter(function (g) { return g.id !== id; }); return s.goals.length < n ? ok() : fail('goal'); }
function swapGoals(s) { if (s.goals.length < 2) return fail('goal'); s.goals.reverse(); return ok(); }
/** 每個目標已經存到多少：錢先算給第一個，滿了才算給第二個 */
function goalProgress(s) {
  var left = s.buckets.want;
  return s.goals.map(function (g) { var have = Math.min(left, g.price); left -= have; return { id: g.id, name: g.name, icon: g.icon, price: g.price, have: have, lack: g.price - have, done: have >= g.price }; });
}
function buyGoal(s, id) {
  var g = s.goals.filter(function (x) { return x.id === id; })[0];
  if (!g) return fail('goal');
  if (s.buckets.want < g.price) return fail('cash');
  var cd = take(s, 'want', g.price); s.goals = s.goals.filter(function (x) { return x.id !== id; });
  return ok({ entry: log(s, { type: 'goal', bucket: 'want', amount: g.price, what: g.name, icon: g.icon, goal: g, cd: cd }) });
}

/* ---------- 復原（只限這一週、而且復原後帳對得起來） ---------- */
function findEntry(s, id) { for (var i = s.ledger.length - 1; i >= 0; i--) if (s.ledger[i].id === id) return i; return -1; }
function canUndo(s, id) {
  var i = findEntry(s, id), e = s.ledger[i], j, f;
  if (i < 0 || e.undone || e.week !== s.week) return false;
  if (e.type === 'spend') return true;
  if (e.type === 'goal') return s.goals.length < RULES.maxGoals;
  if (e.type === 'sell') {   // 取消賣出：還沒發錢，而且拿回來不會超過持有上限
    var it = s.sells.filter(function (x) { return x.id === e.sellId; })[0];
    return !!it && s[e.prod].units + it.units <= RULES[e.prod].cap;
  }
  if (e.type === 'buy') {
    if (e.prod === 'dep') return e.ids.every(function (d) { return s.dep.some(function (x) { return x.id === d; }); });
    if (s[e.prod].units < e.units) return false;
    for (j = i + 1; j < s.ledger.length; j++) { f = s.ledger[j]; if (f.type === 'sell' && f.prod === e.prod && !f.undone) return false; }
    return true;
  }
  return false;
}
function undo(s, id) {
  if (!canUndo(s, id)) return fail('undo');
  var e = s.ledger[findEntry(s, id)];
  if (e.type === 'spend') untake(s, e.bucket, e.amount, e.cd);
  else if (e.type === 'goal') { untake(s, 'want', e.amount, e.cd); s.goals.push(e.goal); }
  else if (e.type === 'sell') {
    var it2 = s.sells.filter(function (x) { return x.id === e.sellId; })[0];
    s.sells = s.sells.filter(function (x) { return x.id !== e.sellId; });
    s[e.prod].units += it2.units; s[e.prod].cost += it2.cost;
  } else if (e.type === 'buy') {
    s.buckets.invest += e.cost;
    if (e.prod === 'dep') s.dep = s.dep.filter(function (x) { return e.ids.indexOf(x.id) < 0; });
    else { s[e.prod].units -= e.units; s[e.prod].cost -= e.cost; }
  }
  e.undone = true;
  return ok({ entry: e });
}

/* ---------- 大人的操作 ---------- */
/* 對帳：每一筆只套用一次（id 記在 s.adj）。
   大人數的是「按下對帳那一刻」筒裡有多少，所以要看那一刻頁面上是多少，把差額加到現在：
   對帳之後他才丟的、拿去用的、星期六發的，都不會被蓋掉；對帳之前就丟了、只是還沒寫上雲端的，也不會多算一次。
   s.hist 記每一次金額變動後的五個數字與時間（投資筒含投資中的），就是用來查「那一刻」的。 */
var CLOCK = null;   // 測試用的時鐘
function nowMs() { return NOW || (CLOCK ? CLOCK() : Date.now()); }
function startMs(ymd) { var p = String(ymd).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).getTime(); }
function totals(s) { return BUCKETS.map(function (b) { return jarTotal(s, b); }); }
/** 金額變了就記一筆；時間只會往後 */
function mark(s, t) {
  var h = s.hist || (s.hist = []), v = totals(s), l = h[h.length - 1];
  if (l && l.v.every(function (x, i) { return x === v[i]; })) return;
  h.push({ t: l ? Math.max(l.t, t) : 0, v: v }); if (h.length > 300) h.splice(0, h.length - 300);
}
function adjAt(a) { var t = a.at ? Date.parse(a.at) : a.day ? parseYmd(a.day).getTime() : NaN; return isFinite(t) ? t : null; }
function applyAdjust(s, a) {
  var i = BUCKETS.indexOf(a.bucket), to = Math.floor(+a.to), at = adjAt(a), h, k, d, w; s.adj.push(a.id);
  if (i < 0 || !(to >= 0) || to > MAX_MONEY) return fail('adjust');
  mark(s, nowMs()); h = s.hist; if (at == null) at = h[h.length - 1].t;
  for (k = h.length - 1; k > 0 && h[k].t > at; k--);
  d = to - h[k].v[i]; if (!d) return ok();
  var v = h[k].v.slice(); h.splice(k + 1, 0, { t: Math.max(at, h[k].t), v: v });
  for (k++; k < h.length; k++) h[k].v[i] = Math.max(0, h[k].v[i] + d);
  for (w = 1; w < s.week; w++) if (s.weeks[w] && s.weeks[w].snap && startMs(weekStart(s, w + 1)) > at) s.weeks[w].snap[a.bucket] = Math.max(0, s.weeks[w].snap[a.bucket] + d);
  var r = adjust(s, a.bucket, Math.max(0, Math.min(MAX_MONEY, jarTotal(s, a.bucket) + d)), '', true); h[h.length - 1].v = totals(s);
  if (r.entry) { r.entry.from = to - d; r.entry.to = to; r.entry.week = Math.max(s.week ? 1 : 0, Math.min(s.week, weekOf(s, toYmd(new Date(at))))); }   // 小帳本寫大人那時看到的與數到的
  return r;
}
/** 套用 until 這個時間以前的對帳 */
function applyAdjusts(s, list, until) {
  var n = 0; (list || []).forEach(function (a) { if (!a || !a.id || s.adj.indexOf(a.id) >= 0) return; var t = adjAt(a); if (t != null && (until != null && t > until || t >= startMs(weekStart(s, s.week + 1)))) return; applyAdjust(s, a); n++; });
  if (s.buckets.invest < 0) { setAmt(s, 'invest', custody(s)); mark(s, nowMs()); }   // 好幾筆對帳都算完，投資筒還是比投資中的少，才補到一樣多
  return n;   // 下一週才按的對帳，等補到那一週再套
}
/** 進下一週。星期六的錢算在 0 點：平板停在筒裡過夜時，0 點以後才做的動作已經記在 hist 裡，要排在它後面；上一週的週報也用 0 點的數字 */
function nextWeek(s) {
  mark(s, 0); var t = startMs(weekStart(s, s.week + 1)), b = totals(s), h = s.hist, k, d, v, snap;
  openWeek(s, s.week + 1); d = totals(s).map(function (x, i) { return x - b[i]; });
  for (k = h.length - 1; k > 0 && h[k].t > t; k--);
  v = h[k].v.map(function (x, i) { return Math.max(0, x + d[i]); });
  if (d.some(function (x) { return x; })) { h.splice(k + 1, 0, { t: Math.max(t, h[k].t), v: v.slice() }); for (k += 2; k < h.length; k++) h[k].v = h[k].v.map(function (x, i) { return Math.max(0, x + d[i]); }); h[h.length - 1].v = totals(s); }
  if (s.week > 1 && (snap = s.weeks[s.week - 1].snap)) BUCKETS.forEach(function (x, i) { snap[x] = v[i]; });
}
/** 把大人那邊的檔（live）套進來：一週一週補到今天，放好硬幣，再套用對帳。until 是重做時用的：只套那個時間以前的對帳 */
function applyLive(s, live, todayYmd, until) {
  var last = Math.max(s.week, weekOf(s, todayYmd)), W = live && live.weeks, ch = false;
  mark(s, 0); if (syncBags(s, W)) ch = true;
  while (s.week < last) { nextWeek(s); syncBags(s, W); ch = true; }
  if (applyAdjusts(s, live && live.adjusts, until != null ? until : startMs(addDays(todayYmd, 1)))) ch = true;
  return ch;
}

/* ---------- 寫進雲端的回應斷掉、或同一個帳號開了兩台時：以雲端那份為底，把這台還沒寫進去的動作重做一遍 ---------- */
function markSeen(s, w) { w = Math.min(s.week, int(w)); if (!(w > s.seen)) return fail('seen'); s.seenFrom = s.seen; s.seen = w; return ok(); }   // seenFrom：上一次看到第幾週，大人頁算現金要跟他看到的紙條一樣
var OPS = { drop: drop, takeBack: takeBack, buy: buy, sell: sell, spend: spend, addGoal: addGoal, removeGoal: removeGoal, swapGoals: swapGoals, buyGoal: buyGoal, undo: undo, markSeen: markSeen }, BY_ID = { removeGoal: 1, buyGoal: 1, undo: 1 };
function markDone(s, dev, n) { var o = s.ops || (s.ops = {}), k; o[dev] = n; k = Object.keys(o); while (k.length > 30) delete o[k.shift()]; }
/** 做一個動作並記下來：op = {d 哪一次開頁, n 第幾個, w 哪一週, f 動作, a 參數, i/j 用掉的編號, t 時間} */
function doOp(s, ops, dev, f, a) {
  mark(s, 0); var i = s.nextId, w = s.week, r = OPS[f].apply(null, [s].concat(a)), n, t = nowMs();
  if (r.ok && f === 'takeBack') a = [[r.b], r.v];   // 記下拿的是哪一格、哪一種，重做時才會拿同一顆
  if (r.ok) { mark(s, t); n = ops.reduce(function (m, o) { return o.d === dev ? Math.max(m, o.n) : m; }, (s.ops || {})[dev] || 0) + 1; ops.push({ d: dev, n: n, w: w, f: f, a: a, i: i, j: s.nextId, t: t }); markDone(s, dev, n); }
  return r;
}
/** base 是雲端那份。已經在裡面的動作（s.ops 記著）不會重做；價錢已經換了的買賣不重做；
    前面的動作做不了，靠它的編號去復原或刪目標的也不做（那個編號在雲端可能是別的東西）。回傳 {state, redo 重做了幾個, failed 做不了的幾個} */
function replay(base, ops, live, todayYmd) {
  var s = JSON.parse(JSON.stringify(base)), map = [], redo = 0, failed = 0, first = 0;
  ops.filter(function (o) { return o.n > ((s.ops || {})[o.d] || 0); }).forEach(function (o) {
    applyLive(s, live, o.w < 1 ? addDays(s.startYmd, -1) : weekStart(s, Math.max(o.w, s.week)), o.t || 0);
    var arg = o.a.slice(), m0, r = null, hit = null;
    if (!first) first = o.i;
    if (BY_ID[o.f]) { map.some(function (m) { if (arg[0] >= m[0] && arg[0] < m[1]) { hit = m; return true; } return false; }); if (hit) arg[0] = hit[2] + arg[0] - hit[0]; else if (arg[0] >= first) r = fail('id'); }
    m0 = s.nextId; NOW = o.t || 0;
    if (!r) r = (o.f === 'buy' || o.f === 'sell' || o.f === 'undo') && o.w !== s.week ? fail('week') : OPS[o.f].apply(null, [s].concat(arg));
    if (r.ok) { mark(s, o.t || 0); redo++; map.unshift([o.i, o.j, m0]); o.a = arg; o.i = m0; o.j = s.nextId; } else if (o.f !== 'markSeen') failed++;
    NOW = 0; markDone(s, o.d, o.n);
  });
  applyLive(s, live, todayYmd);
  return { state: s, redo: redo, failed: failed };
}
/** 大人按「開始」時寫的 run：{id, seed, startYmd, need, home, give, invest, want} */
function fromRun(run) { return newState({ run: run.id, seed: run.seed, startYmd: run.startYmd, need: run.need, home: run.home, give: run.give, invest: run.invest, want: run.want }); }
/** 把某一筒的金額改成實際數到的（對帳用） */
function adjust(s, bucket, to, note, raw) {
  if (BUCKETS.indexOf(bucket) < 0) return fail('bucket');
  to = Math.floor(+to); if (!(to >= 0) || to > MAX_MONEY) return fail('amount');
  if (bucket === 'invest' && !raw) to = Math.max(to, custody(s));   // 投資中的錢一定在筒裡，不能對成比它少
  var from = jarTotal(s, bucket); if (from === to) return ok();
  setAmt(s, bucket, to);
  return ok({ entry: log(s, { type: 'adjust', bucket: bucket, from: from, to: to, what: String(note || '').slice(0, 30) }) });
}
/** 投資中的錢：買了還沒賣、還沒到期，加上賣了還沒結算的本金。硬幣都還在投資筒裡 */
function custody(s) {
  var c = s.dep.length * RULES.dep.price + s.fund.cost + s.stock.cost, i;
  for (i = 0; i < s.sells.length; i++) c += s.sells[i].cost;
  return c;
}
/** 下個週六要發的現金（已經按賣出的，加上到期的定存） */
function nextCash(s) {
  var list = [], total = 0, due = 0, i, it;
  for (i = 0; i < s.sells.length; i++) { it = s.sells[i]; list.push({ kind: 'sell', prod: it.prod, units: it.units, cash: it.units * it.price, cost: it.cost, toInvest: Math.min(it.cost, it.units * it.price), toWant: Math.max(0, it.units * it.price - it.cost), lose: Math.max(0, it.cost - it.units * it.price) }); total += it.units * it.price; }
  for (i = 0; i < s.dep.length; i++) if (s.dep[i].due <= s.week + 1) due++;
  if (due) { list.push({ kind: 'dep', prod: 'dep', units: due, cash: due * RULES.dep.back, cost: due * RULES.dep.price, toInvest: due * RULES.dep.price, toWant: due * (RULES.dep.back - RULES.dep.price), lose: 0 }); total += due * RULES.dep.back; }
  return { list: list, total: total };
}

/* ---------- 報表（只給數字，不評分、不比較；規則書九） ---------- */
function sum3(p) { return p.dep + p.fund + p.stock; }
function holdingsValue(s) { return s.fund.units * priceNow(s, 'fund') + s.stock.units * priceNow(s, 'stock') + s.dep.length * RULES.dep.price; }
/** 第 w 週的週報（要等下一個週六結完才有） */
function weekReport(s, w) {
  var r = s.weeks[w]; if (!r || !r.closed) return null;
  return { week: w, from: weekStart(s, w), to: addDays(weekStart(s, w), 6), buckets: r.snap, pl: { dep: r.pl.dep, fund: r.pl.fund, stock: r.pl.stock, total: sum3(r.pl) },
    depLeft: r.depLeft, hold: r.hold, payouts: r.payouts, investIn: r.investIn, noAllow: r.noAllow,
    priceFrom: { fund: s.prices.fund[w], stock: s.prices.stock[w] }, priceTo: { fund: s.prices.fund[w + 1], stock: s.prices.stock[w + 1] } };
}
function closedWeeks(s) { return Math.max(0, s.week - 1); }
function monthsReady(s) { return Math.floor(closedWeeks(s) / RULES.monthWeeks); }
function quartersReady(s) { return Math.floor(closedWeeks(s) / RULES.quarterWeeks); }
function span(s, first, last) {
  var o = { first: first, last: last, from: weekStart(s, first), to: addDays(weekStart(s, last), 6), investIn: 0, pl: { dep: 0, fund: 0, stock: 0 }, extra: 0 }, w, r;
  for (w = first; w <= last; w++) { r = s.weeks[w]; if (!r) continue; o.investIn += r.investIn; o.pl.dep += r.pl.dep; o.pl.fund += r.pl.fund; o.pl.stock += r.pl.stock; o.extra += r.extra; }
  o.pl.total = sum3(o.pl);
  var names = ['dep', 'fund', 'stock'], hi = Math.max(o.pl.dep, o.pl.fund, o.pl.stock), lo = Math.min(o.pl.dep, o.pl.fund, o.pl.stock);
  o.best = hi > 0 ? names.filter(function (n) { return o.pl[n] === hi; }) : [];
  o.worst = lo < 0 ? names.filter(function (n) { return o.pl[n] === lo; }) : [];
  return o;
}
function monthReport(s, m) {
  if (m < 1 || m > monthsReady(s)) return null;
  var o = span(s, (m - 1) * RULES.monthWeeks + 1, m * RULES.monthWeeks); o.month = m; return o;
}
function quarterReport(s, q) {
  if (q < 1 || q > quartersReady(s)) return null;
  var first = (q - 1) * RULES.quarterWeeks + 1, last = q * RULES.quarterWeeks, o = span(s, first, last), w;
  o.quarter = q; o.series = { fund: [], stock: [] };
  for (w = first; w <= last + 1; w++) { o.series.fund.push(s.prices.fund[w]); o.series.stock.push(s.prices.stock[w]); }
  o.insurance = q === 1;   // 第一次季報：爸爸講保險的故事（規則書四）
  return o;
}
/** 爸媽每 4 週多付的真錢（賺的減掉賠的；規則書七） */
function parentMonths(s) {
  var out = [], last = closedWeeks(s), m, first, w, x;
  for (m = 1; (m - 1) * RULES.monthWeeks < last; m++) {
    first = (m - 1) * RULES.monthWeeks + 1; x = 0;
    for (w = first; w < first + RULES.monthWeeks && w <= last; w++) x += (s.weeks[w] || { extra: 0 }).extra;
    out.push({ month: m, from: weekStart(s, first), extra: x, full: first + RULES.monthWeeks - 1 <= last });
  }
  return out;
}

return {
  RULES: RULES, BUCKETS: BUCKETS,
  toYmd: toYmd, parseYmd: parseYmd, addDays: addDays, dayDiff: dayDiff, isSaturday: isSaturday, nextSaturday: nextSaturday,
  weekOf: weekOf, weekStart: weekStart, rand01: rand01, drawMove: drawMove, nextPrice: nextPrice, randomSeed: randomSeed,
  newState: newState, advanceTo: advanceTo, advanceToDate: advanceToDate,
  setRules: setRules, KINDS: KINDS, DEF_COINS: DEF_COINS, noCoins: noCoins, cloneCoins: cloneCoins, sumCoins: sumCoins, countCoins: countCoins, change: change, pickExact: pickExact, splitOk: splitOk, parseCoins: parseCoins,
  coinsFor: coinsFor, coinsProblem: coinsProblem, coinsFit: coinsFit, coinsKeep: coinsKeep, bagFits: bagFits, syncBags: syncBags, applyAdjusts: applyAdjusts, applyLive: applyLive, markSeen: markSeen, OPS: Object.keys(OPS), doOp: doOp, replay: replay, setClock: function (f) { CLOCK = f; }, fromRun: fromRun, curBag: curBag, bagLeft: bagLeft, bagOf: bagOf, drop: drop, canTakeBack: canTakeBack, takeBack: takeBack,
  lacks: lacks, priceNow: priceNow, held: held, canBuy: canBuy, buy: buy, sell: sell, spend: spend,
  addGoal: addGoal, removeGoal: removeGoal, swapGoals: swapGoals, goalProgress: goalProgress, buyGoal: buyGoal,
  canUndo: canUndo, undo: undo, adjust: adjust, custody: custody, jarTotal: jarTotal, sellCost: sellCost, nextCash: nextCash, checkState: checkState, MAX_MONEY: MAX_MONEY,
  holdingsValue: holdingsValue, weekReport: weekReport, closedWeeks: closedWeeks, monthsReady: monthsReady, quartersReady: quartersReady,
  monthReport: monthReport, quarterReport: quarterReport, parentMonths: parentMonths
};
});
