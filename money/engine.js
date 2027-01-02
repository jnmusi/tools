/* 投資模擬｜規則引擎（照「投資模擬｜規則書」v0.9.8）
   只算帳、不碰畫面：瀏覽器掛在 window.Engine，Node 用 require 做測試。小孩頁（./）與星星管理室的「理財儲蓄」分頁共用。
   規則的數字預設寫在下面 RULES，登入後用設定表 rules、moves 分頁的值蓋過（setRules）；設定表寫錯就丟錯，不默默用舊的。
   v4（規則書 v0.8）：
   - 每個星期結算一次。大人按「結束」以前都是草稿（s.draft），筒裡的錢（buckets、coins）不動；買賣幾份、賺的放哪裡都可以改。
   - v2.4.0（RULES.steps）：大人清點好（live.weeks 的 ok）口袋才有錢；選好按「投進去」（commit，記 f）就不能拿回；現在該做哪一步看 step()；忘了按結束就換週時由 autoEnd 算完。
   - submit() 一次做完：賣掉當場算、賺的照他選的放、硬幣進筒、買東西；同時記下每個筒的硬幣多了、少了哪幾顆（s.subs），孩子頁的清單與大人核對的清單都用這一份。
   - 投資筒：buckets.invest 是還沒拿去買的，custody 是買了東西的，coins.invest 是兩個加起來、筒裡數得到的硬幣。
   - 股票、基金漲到 split 元就一份變兩份；整棵樹（投資筒現在的價值）最多 treeMax 元，送出時超過的放進想要筒。
   所有金額都是整數元。週次：第 1 週從開始日（週六）算起，每 7 天一週。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* ---------- 規則書的數字（改規則只改這裡） ---------- */
var RULES = {
  allowance: 50,          // 每週六零用錢（規則書一.1）
  minEach: 10,            // 需要、分享、投資每筒至少（二.1）
  minFull: 0,             // 需要筒和分享筒都滿 needLine 以後，每筒至少（二.1）：0 就是可以全部拿去投資
  steps: true,            // v2.4.0 一步一步來：大人清點好才有錢、投進去就不能拿回、投完才能買、大人按「結束」才算完（二.3）
  offerPct: 10,           // 奉獻：每一次零用錢的百分之幾（二.8），放在分享筒的「奉獻」格，不算進 needLine
  needLine: 100,          // 需要筒的緊急預備金線（二.5）
  maxGoals: 2,            // 想要筒目標數（二.6）
  treeMax: 2000,          // 投資筒最多值幾元（七）
  soloLimit: 100,         // 想買的東西超過這個價錢，要跟爸媽一起決定
  dep: { price: 10, back: 11, weeks: 4 },                                   // 定存（三）
  fund: { start: 10, min: 5, split: 20,
          moves: [[1, 55], [0, 25], [-1, 20]] },                            // 基金（三）
  stock: { start: 10, min: 3, split: 20, most: 500,                         // most：買的時候，股票合起來最多值幾元
           moves: [[4, 15], [2, 15], [1, 15], [0, 10], [-1, 10], [-2, 15], [-4, 20]] }, // 股票（三）：漲跌一樣大，漲和跌的機會各 45%
  monthWeeks: 4, quarterWeeks: 13,                                          // 九
  budgetMonth: 200                                                          // 七.1
};
var BUCKETS = ['need', 'home', 'give', 'invest', 'want', 'offer'];   // offer 是分享筒裡的「奉獻」格；加在最後，舊存檔的順序才不會亂（upgrade）
var KINDS = [50, 10, 5, 1];                                 // 硬幣，大到小
var DEF_COINS = { 50: 0, 10: 2, 5: 4, 1: 10 };              // 還沒有任何一週填過硬幣時用這一組（設定表 coins_default）

/* ---------- 設定表 → 規則 ---------- */
/** rows：{key:value}；moves：[{prod, move, pct}]。有錯丟出一句看得懂的話。 */
function setRules(kv, moves) {
  var bad = [], n = JSON.parse(JSON.stringify(RULES)), dc = null;
  function num(key, lo, hi, set) { var v = String(kv[key] == null ? '' : kv[key]).trim(); if (!v) { bad.push(key + ' 沒有填'); return; } if (!/^\d+$/.test(v) || +v < lo || +v > hi) { bad.push(key + '「' + v + '」要是 ' + lo + ' 到 ' + hi + ' 的整數'); return; } set(+v); }
  num('allowance', 1, 9999, function (v) { n.allowance = v; }); num('min_each', 1, 999, function (v) { n.minEach = v; }); num('min_full', 0, 999, function (v) { n.minFull = v; }); if (String(kv.offer_pct == null ? '' : kv.offer_pct).trim()) num('offer_pct', 0, 50, function (v) { n.offerPct = v; });
  num('need_line', 1, 99999, function (v) { n.needLine = v; }); num('max_goals', 1, 5, function (v) { n.maxGoals = v; });
  num('dep_price', 1, 9999, function (v) { n.dep.price = v; }); num('dep_back', 1, 9999, function (v) { n.dep.back = v; }); num('dep_weeks', 1, 52, function (v) { n.dep.weeks = v; });
  num('tree_max', 1, 99999, function (v) { n.treeMax = v; }); num('stock_most', 1, 99999, function (v) { n.stock.most = v; }); num('solo_limit', 1, 99999, function (v) { n.soloLimit = v; }); num('split_at', 2, 9999, function (v) { n.fund.split = n.stock.split = v; });
  ['fund', 'stock'].forEach(function (p) { num(p + '_start', 1, 9999, function (v) { n[p].start = v; }); num(p + '_min', 1, 9999, function (v) { n[p].min = v; });
    var m = (moves || []).filter(function (x) { return String(x.prod).trim() === p; }).map(function (x) { return [Number(x.move), Number(x.pct)]; });
    if (!m.length || m.some(function (x) { return Math.floor(x[0]) !== x[0] || !(x[1] > 0); })) bad.push('moves 分頁 ' + p + ' 的漲跌要是整數、百分比要大於 0');
    else if (Math.abs(m.reduce(function (a, x) { return a + x[1]; }, 0) - 100) > 1e-9) bad.push('moves 分頁 ' + p + ' 的百分比加起來不是 100');
    else n[p].moves = m;
    if (!(n[p].min <= n[p].start && n[p].start < n[p].split)) bad.push(p + ' 的起價要在最低價與 split_at 之間'); if (n[p].min * 2 > n[p].split) bad.push('split_at 至少要是 ' + p + ' 最低價的兩倍'); });
  num('month_weeks', 1, 12, function (v) { n.monthWeeks = v; }); num('quarter_weeks', 1, 52, function (v) { n.quarterWeeks = v; }); num('budget_month', 1, 99999, function (v) { n.budgetMonth = v; });
  if (n.minFull > n.minEach) bad.push('min_full 不能比 min_each 大');
  if (n.dep.back < n.dep.price) bad.push('dep_back 不能比 dep_price 小');
  dc = parseCoins(kv.coins_default);
  if (!bad.length && (!dc || sumCoins(dc) !== n.allowance || !fitsAll(dc, Math.floor(n.allowance * n.offerPct / 100), coinNeeds(n.allowance, n)))) bad.push('coins_default 要剛好 ' + n.allowance + ' 元，而且分得出奉獻和三個筒各 ' + n.minEach + ' 元');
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
/** 這些硬幣分不分得出每一格至少 needs[i] 元（三個筒各至少 minEach 元用） */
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
/** 一次零用錢要奉獻幾元（不滿 1 元的不算） */
function offerOf(sum, R) { return Math.floor(sum * (R || RULES).offerPct / 100); }
/** 奉獻以外，三個筒各至少幾元；奉獻在分享筒裡，算進分享筒的 minEach */
function coinNeeds(sum, R) { R = R || RULES; return [R.minEach, R.minEach, Math.max(0, R.minEach - offerOf(sum, R))]; }
/** 先拿出剛好 off 元奉獻，剩下的（加上 extra）分不分得出每一格至少 needs[i] 元。奉獻從大的硬幣拿，剩下的才最好分 */
function fitsAll(c, off, needs, extra) { c = cloneCoins(c); if (off) { var x = pickExact(c, off); if (!x) return false; c = minus(c, x); } return splitOk(extra ? addCoins(c, extra) : c, needs); }
/** 分不分得出剛好 a 元和剛好 b 元兩堆。硬幣大的都是小的的倍數，所以從大的開始用滿就好，哪一堆拿哪一顆不影響 */
function twoPiles(c, a, b) { var used = 0; for (var i = 0; i < KINDS.length; i++) { var k = KINDS[i], room = Math.floor(a / k) + Math.floor(b / k) - used / k; used += k * Math.min(c[k], room); } return used === a + b; }
/** 分兩堆各至少 a 元、b 元，最少要用掉幾元（只有 10 元硬幣時，放 5 元也要用掉 10 元）；湊不出來回 -1 */
function cover(c, a, b) { a = Math.max(0, a); b = Math.max(0, b); var all = sumCoins(c), t, i; for (t = 0; t < 99 && a + b + t <= all; t++) for (i = 0; i <= t; i++) if (i < 50 && t - i < 50 && twoPiles(c, a + i, b + t - i)) return a + b + t; return -1; }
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
/** 下一週的價錢與一份變成幾份：漲到 split 元（雙數）就一份變兩份、價錢減半；單數的等到變成雙數 */
function nextPrice(prod, prev, seed, week) {
  var R = RULES[prod], p = Math.max(R.min, prev + drawMove(R.moves, rand01(seed, prod, week))), f = 1;
  while (p >= R.split && p % 2 === 0) { p /= 2; f *= 2; }
  return { price: p, times: f };
}
function randomSeed() {
  var s = '', i, a;
  try { a = new Uint32Array(4); (self.crypto || require('crypto').webcrypto).getRandomValues(a); for (i = 0; i < 4; i++) s += a[i].toString(36); }
  catch (e) { for (i = 0; i < 4; i++) s += Math.floor(Math.random() * 4294967296).toString(36); }
  return s;
}

/* ---------- 狀態 ---------- */
function int(n) { n = Math.floor(+n); return isFinite(n) && n > 0 ? n : 0; }
function newWeekRec() { return { investIn: 0, pl: { dep: 0, fund: 0, stock: 0 }, payouts: [], extra: 0, snap: null, depLeft: null, hold: null, closed: false, noAllow: false, open: false, sub: 0 }; }
function newDraft() { return { put: [], cart: { dep: 0, fund: 0, stock: 0 }, sell: { fund: 0, stock: 0 }, keep: 0, dream: 0 }; }
function money0(v) { return Math.min(MAX_MONEY, int(v)); }
function newState(o) {
  o = o || {};
  var s = {
    v: 4, rev: 0, run: String(o.run || ''), seed: o.seed || randomSeed(), startYmd: o.startYmd, kid: o.kid || '',
    week: 0, seen: 0, nextId: 1,
    buckets: { need: money0(o.need), home: money0(o.home), give: money0(o.give), invest: money0(o.invest), want: money0(o.want), offer: money0(o.offer) },
    coins: {}, bags: [], adj: [], hist: [],
    prices: { fund: [null, RULES.fund.start], stock: [null, RULES.stock.start] },
    split: { fund: {}, stock: {} },
    dep: [], fund: { units: 0, cost: 0 }, stock: { units: 0, cost: 0 },
    earn: 0, back: 0, offerN: 0, draft: newDraft(), subs: [], goals: [], ledger: [], weeks: {}
  };
  BUCKETS.forEach(function (b) { s.coins[b] = change(s.buckets[b]); });
  return s;
}
function nid(s) { return s.nextId++; }
/** 投資筒裡沒拿去買的錢，有幾元是買過東西、賣掉或到期以後拿回來的（含賺了種回去的）：只有這些可以搬去想要筒。買東西、搬去別的筒時，先用還沒買過東西的 */
function backOf(s) { return Math.max(0, Math.min(s.back || 0, s.buckets.invest)); }
var MAX_MONEY = 99999;
/** v2.2.0 以前的存檔沒有「奉獻」格：補成 0，其他不動 */
function upgrade(o) {
  if (!o || typeof o !== 'object' || o.v !== 4 || !o.buckets || !o.coins) return o;
  if (o.buckets.offer == null) o.buckets.offer = 0; if (!o.coins.offer) o.coins.offer = noCoins(); if (o.offerN == null) o.offerN = 0;
  (Array.isArray(o.hist) ? o.hist : []).forEach(function (h) { if (h && Array.isArray(h.v)) while (h.v.length < BUCKETS.length) h.v.push(0); });
  Object.keys(o.weeks || {}).forEach(function (w) { var p = (o.weeks[w] || {}).snap; if (p && p.offer == null) p.offer = 0; });
  (Array.isArray(o.subs) ? o.subs : []).forEach(function (b) { if (b && b.jars && !b.jars.offer) b.jars.offer = { amt: 0, c: noCoins(), sum: 0 }; });
  return o;
}
/** 從雲端讀回來的存檔看起來對不對（形狀、整數、硬幣加總等於金額） */
function checkState(o) {
  upgrade(o);
  if (!o || typeof o !== 'object' || o.v !== 4 || typeof o.seed !== 'string' || !o.seed || !/^\d{4}-\d{2}-\d{2}$/.test(o.startYmd || '') || !isSaturday(o.startYmd)) return false;
  if (![o.bags, o.dep, o.subs, o.goals, o.ledger, o.adj].every(Array.isArray) || !o.draft || !Array.isArray(o.draft.put) || !o.draft.cart || !o.draft.sell || !o.split || !(o.earn >= 0) || Math.floor(o.earn) !== o.earn || !((o.back || 0) >= 0) || Math.floor(o.back || 0) !== (o.back || 0) || !o.buckets || !o.coins || !o.prices || !o.fund || !o.stock || !o.weeks) return false;
  if (!(o.week >= 0) || Math.floor(o.week) !== o.week || !(o.nextId > 0)) return false;
  var w = Math.max(1, o.week);
  if (typeof (o.prices.fund || [])[w] !== 'number' || typeof (o.prices.stock || [])[w] !== 'number') return false;
  return BUCKETS.every(function (b) { var v = o.buckets[b], c = o.coins[b]; return typeof v === 'number' && v >= 0 && Math.floor(v) === v && !!c && KINDS.every(function (k) { return c[k] >= 0 && Math.floor(c[k]) === c[k]; }) && sumCoins(c) === jarTotal(o, b); });
}
var NOW = 0;   // 重做一遍（replay）時用當初按下的時間
function log(s, e) { e.id = nid(s); e.week = s.week; e.t = e.t || nowMs(); s.ledger.push(e); return e; }
function copyBuckets(b) { return { need: b.need, home: b.home, give: b.give, invest: b.invest, want: b.want, offer: b.offer }; }
function ok(extra) { var r = { ok: true }, k; if (extra) for (k in extra) r[k] = extra[k]; return r; }
function fail(code, extra) { var r = { ok: false, err: code }, k; if (extra) for (k in extra) r[k] = extra[k]; return r; }

/* ---------- 每週六：結上一週、開新的一週 ---------- */
function depLeftMap(s, atWeek) {
  var m = {}, i, left;
  for (i = 0; i < s.dep.length; i++) { left = s.dep[i].due - atWeek; m[left] = (m[left] || 0) + 1; }
  return m;
}
/** 結第 w 週：在第 w+1 週的週六做。算新價格、賺賠、到期的定存。賺的錢先記在 s.earn，等他送出時選要放哪裡。 */
function closeWeek(s, w) {
  var rec = s.weeks[w] || (s.weeks[w] = newWeekRec()), k = w + 1, due = 0, keep = [], i;
  ['fund', 'stock'].forEach(function (p) {
    var n = nextPrice(p, s.prices[p][w], s.seed, k), before = s[p].units * s.prices[p][w];
    s.prices[p][k] = n.price; s[p].units *= n.times; if (n.times > 1) s.split[p][k] = n.times;
    rec.pl[p] = s[p].units * n.price - before;
  });
  for (i = 0; i < s.dep.length; i++) { if (s.dep[i].due <= k) due++; else keep.push(s.dep[i]); }
  s.dep = keep;
  if (due) {   // 到期的本金一直在投資筒裡，變回還沒拿去買的；多的由爸媽給
    var D = RULES.dep, interest = (D.back - D.price) * due;
    s.back = backOf(s) + D.price * due; s.buckets.invest += D.price * due; s.earn += interest; rec.pl.dep = interest; rec.extra += interest;
    rec.payouts.push({ kind: 'dep', prod: 'dep', units: due, back: D.price * due, win: interest });
  }
  s.draft = newDraft();   // 價錢換了，上一週沒送出的草稿不算；硬幣還在桌上，口袋裡都還在
  rec.snap = copyBuckets(s.buckets); rec.snap.invest = jarTotal(s, 'invest');
  rec.depLeft = depLeftMap(s, k);
  rec.hold = { fund: s.fund.units, stock: s.stock.units, dep: s.dep.length };
  rec.closed = true;
}
function openWeek(s, k) {
  if (k >= 2) { autoEnd(s); closeWeek(s, k - 1); }
  var rec = s.weeks[k] = newWeekRec();
  rec.open = true;                                                  // 這一週的硬幣由 syncBags 照大人填的放進口袋
  s.bags = s.bags.filter(function (b) { return !b.done; });         // 送出過的收起來；沒送出的留在口袋裡，下次一起分
  rec.base = [s.buckets.need, s.buckets.home + s.buckets.give];     // 「先放到 100 元」照這個星期開始時的算：中途拿錢出來用，不會打亂他已經分好的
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
/** 這個金額可以拿哪幾顆：先有平常那一組（不到 50 元就先留三份 minEach 元），多的用 10、5、1 元；多出 100 元以上才用到 50 元，一個 50 元只能進一個筒。太少（不到三個筒各 minEach 元）回 null */
function coinsFit(amount) {
  var a = Math.floor(+amount), m = RULES.minEach, o, r, f; if (!(a >= 3 * m) || a > 9999) return null;
  if (a >= RULES.allowance) { o = cloneCoins(DEF_COINS); r = a - RULES.allowance; } else { o = change(m); KINDS.forEach(function (k) { o[k] *= 3; }); r = a - 3 * m; }
  if (r >= 100) { f = Math.floor((r - 50) / 50); o[50] += f; r -= f * 50; }
  o[10] += Math.floor(r / 10); r %= 10; o[5] += Math.floor(r / 5); o[1] += r % 5; if (!coinsProblem(o, a)) return o;
  var p = [offerOf(a)].concat(coinNeeds(a)), t = p.reduce(function (x, y) { return x + y; }, 0); if (t > a) return o;   // 平常那一組分不出奉獻：照每一格要的一份一份配
  o = noCoins(); p.concat([a - t]).forEach(function (x) { addCoins(o, change(x)); }); return o;
}
function minus(a, b) { var o = noCoins(); KINDS.forEach(function (k) { o[k] = a[k] - b[k]; }); return o; }
/** 大人填的這一組能不能存：加起來等於這次要給的 amount（沒給就不查），而且分得出奉獻、三個筒各至少 minEach 元 */
function coinsProblem(c, amount) { c = cloneCoins(c); if (amount != null && sumCoins(c) !== +amount) return 'sum'; if (sumCoins(c) < 3 * RULES.minEach) return 'small'; return fitsAll(c, offerOf(sumCoins(c)), coinNeeds(sumCoins(c))) ? '' : 'split'; }
function bagOf(s, w) { return s.bags.filter(function (b) { return b.week === w; })[0] || null; }
/** 照大人填的硬幣放好口袋：還沒送出的每一週各一份。送出過的那一週不再動；大人改了就換成新的（草稿湊不起來時 applyLive 會重來） */
function syncBags(s, weeks) {
  var changed = false, w, g, bag, rec, x; if (RULES.steps && hasFixed(s)) return false;   // 已經投進去了：這次的錢不再改，大人之後補的下次再算
  for (w = 1; w <= s.week; w++) {
    rec = s.weeks[w]; bag = bagOf(s, w);
    if (!rec || (bag && bag.done) || rec.paid || (w < s.week && !rec.open && !bag && !rec.noAllow)) continue;
    g = coinsFor(s, weeks, w); x = (weeks || {})[weekStart(s, w)];
    if (RULES.steps && !g.skip && !(x && x.ok && x.c)) { if (bag) { s.bags.splice(s.bags.indexOf(bag), 1); changed = true; } if (rec.noAllow) { rec.noAllow = false; changed = true; } rec.open = true; continue; }   // 大人還沒跟他清點：口袋是 0 元
    rec.open = false;
    if (g.skip) { if (bag) { s.bags.splice(s.bags.indexOf(bag), 1); changed = true; } if (!rec.noAllow) { rec.noAllow = true; changed = true; } continue; }
    if (coinsProblem(g.c)) g.c = cloneCoins(DEF_COINS);             // 存檔被改壞才會走到這裡
    if (rec.noAllow) { rec.noAllow = false; changed = true; }
    if (bag && KINDS.every(function (k) { return bag.c[k] === g.c[k]; })) continue;
    if (bag) bag.c = g.c; else { s.bags.push({ week: w, c: g.c, done: false }); s.bags.sort(function (a, b) { return a.week - b.week; }); }
    changed = true;
  }
  return changed;
}

/* ---------- 這個星期的草稿：送出以前都可以改，筒裡的錢不動 ---------- */
/** 已經按「投進去」的（f）：真的硬幣在筒裡了，不能拿回來。loose：選了、還沒按的 */
function hasFixed(s) { return s.draft.put.some(function (p) { return p.f; }); }
function loose(s) { return s.draft.put.some(function (p) { return !p.f; }); }
function commit(s) { if (!open(s) || !loose(s)) return fail('none'); s.draft.put.forEach(function (p) { p.f = 1; }); return ok(); }
/** 選了沒按「投進去」就離開：那幾顆回到口袋 */
function unput(s) { if (!loose(s)) return fail('none'); s.draft.put = s.draft.put.filter(function (p) { return p.f; }); return ok(); }
/** 草稿重來，但已經投進去的留著 */
function resetDraft(s) { var f = s.draft.put.filter(function (p) { return p.f; }); s.draft = newDraft(); s.draft.put = f; if (f.length && !draftOk(s)) s.draft.put = f.filter(function (p) { return !p.i; }); }
function openBags(s) { return s.bags.filter(function (b) { return !b.done; }); }
function addCoins(a, b, n) { KINDS.forEach(function (k) { a[k] += (n || 1) * (b[k] || 0); }); return a; }
/** 這個星期還可以分、可以買賣（還沒送出） */
function open(s) { return s.week >= 1 && !s.weeks[s.week].sub; }
function putSum(s, buckets) { return s.draft.put.reduce(function (a, p) { return a + (buckets.indexOf(p.b) >= 0 ? p.v : 0); }, 0); }
/** 賣這幾份的成本：全賣就把剩下的算完，賣一部分照份數比例 */
function sellCost(s, prod, units) { var h = s[prod]; return units >= h.units ? h.cost : Math.round(h.cost * units / h.units); }
/** 賣 units 份：back 是本金（賠錢時是賣到的錢），win 是賺的，lose 是賠的 */
function sellInfo(s, prod, units) { var p = priceNow(s, prod), cost = units ? sellCost(s, prod, units) : 0, got = units * p; return { units: units, price: p, cost: cost, got: got, back: Math.min(cost, got), win: Math.max(0, got - cost), lose: Math.max(0, cost - got) }; }
/** 這次賺的合起來：到期定存多的，加上草稿裡要賣的 */
function winNow(s) { return s.earn + sellInfo(s, 'fund', s.draft.sell.fund).win + sellInfo(s, 'stock', s.draft.sell.stock).win; }
/** 口袋：bag 是零用錢還沒分的硬幣，free 是投資筒裡沒拿去買的（含這次賣掉的本金、賺了要種回去的），cost 是這次要買的，left 是還能動的錢 */
function calc(s) {
  var d = s.draft, o = { bag: noCoins(), all: 0, has: false, free: s.buckets.invest + d.keep, back: backOf(s) + d.keep, cost: 0 };   // back：可以搬去想要筒的
  openBags(s).forEach(function (b) { addCoins(o.bag, b.c); o.has = true; }); o.all = sumCoins(o.bag);
  ['fund', 'stock'].forEach(function (p) { var b = sellInfo(s, p, d.sell[p]).back; o.free += b; o.back += b; o.cost += d.cart[p] * priceNow(s, p); }); o.cost += d.cart.dep * RULES.dep.price;
  o.free -= d.dream; d.put.forEach(function (p) { if (p.i) o.free -= p.v; else { o.bag[p.v]--; if (p.b === 'invest') o.free += p.v; } });
  o.bagSum = sumCoins(o.bag); o.left = o.bagSum + o.free - o.cost;
  o.needPut = putSum(s, ['need']); o.sharePut = putSum(s, ['home', 'give']);
  var base = s.week && s.weeks[s.week].base || [0, 0], full = Math.min(Math.max(s.buckets.need, base[0]), Math.max(s.buckets.home + s.buckets.give, base[1])) >= RULES.needLine;
  o.min = full ? RULES.minFull : RULES.minEach;   // 每個筒這次至少幾元：兩個筒都滿 100 元以後比較少，多的拿去投資（照這個星期開始時算，中途花錢不會變）
  o.offerPut = putSum(s, ['offer']); o.investPut = putSum(s, ['invest']); o.offerDue = openBags(s).reduce(function (a, b) { return a + offerOf(sumCoins(b.c)); }, 0); o.lackOffer = Math.max(0, o.offerDue - o.offerPut);   // 奉獻：每一次零用錢的一成，最先放
  o.minShare = Math.max(0, o.min - o.offerDue);   // 奉獻也在分享筒裡，另外兩格合起來至少放剩下的
  o.lackNeed = o.has ? Math.max(0, o.min - o.needPut) : 0; o.lackShare = o.has ? Math.max(0, o.minShare - o.sharePut) : 0;
  o.toNeed = Math.max(0, RULES.needLine - Math.max(s.buckets.need, base[0]) - o.needPut); o.toShare = Math.max(0, RULES.needLine - Math.max(s.buckets.home + s.buckets.give, base[1]) - o.sharePut);   // 離 100 元還差多少
  /* 這次一定要放進需要筒和分享筒的錢：先補到 100 元，已經滿的也要放 min 元，但零用錢要留 min 元投資。
     照手上真的有的硬幣算（差 14 元、只有 10 元硬幣時要放 20 元），不然「可以投資」會多算，買滿就放不進去、送不出去 */
  o.must = 0; var ox = o.lackOffer ? pickExact(o.bag, o.lackOffer) : null, rb = ox ? minus(o.bag, ox) : o.bag, rs = sumCoins(rb);   // rb：拿出奉獻以後剩下的
  if (rs) { o.must = cover(rb, Math.max(o.toNeed, o.lackNeed), Math.max(o.toShare, o.lackShare)); if (o.must < 0 || rs - o.must < o.min) o.must = rs >= o.min ? rs - cover(rb, o.min, 0) : 0; }
  var cv = 0; if (o.lackNeed + o.lackShare) { cv = cover(rb, o.lackNeed, o.lackShare); if (cv < 0) cv = cover(addCoins(cloneCoins(rb), idleCoins(s, o.free)), o.lackNeed, o.lackShare); o.must = Math.max(o.must, cv, o.lackNeed + o.lackShare); }
  o.must += o.lackOffer; cv = Math.max(0, cv) + o.lackOffer; o.lack = o.lackNeed + o.lackShare + o.lackOffer;
  /* v2.1.5 漲價了、照上面留的錢買不起一份：這次可以為了一份股票或基金少放一點，剛好夠買就好；各筒至少要放的不變 */
  if (d.cart.fund + d.cart.stock === 1 && !d.cart.dep && o.left < o.must) o.must = Math.min(o.must, Math.max(o.left, cv, o.lack));
  o.spare = Math.max(0, o.left - o.must);
  o.hold = (s.dep.length + d.cart.dep) * RULES.dep.price + (s.fund.units - d.sell.fund + d.cart.fund) * priceNow(s, 'fund') + (s.stock.units - d.sell.stock + d.cart.stock) * priceNow(s, 'stock');   // 送出後手上的份值多少
  o.room = Math.max(0, RULES.treeMax - o.hold); o.buy = Math.min(o.spare, o.room);   // 投資筒最多值 treeMax：買到滿為止，買不了的那些送出時放進想要筒
  return o;
}
/** 送出以前畫面上的數字：按了什麼就馬上看得到。口袋 bag 只算零用錢還沒分的；買東西先用零用錢（要留給需要筒、分享筒的不動），不夠才用投資筒裡沒拿去買的 idle；tight：零用錢能拿去買的都用完了，再放別的筒就會用到 idle。
    口袋加上各個筒，永遠等於原來有的加上賺的、減掉賠的；送出以後，投資筒就是 invest＋bag */
function shown(s) {
  var o = calc(s), d = s.draft, used = sumCoins(paidOf(s, o) || change(usedOf(o))), lose = sellInfo(s, 'fund', d.sell.fund).lose + sellInfo(s, 'stock', d.sell.stock).lose;
  return { bag: o.bagSum - used, idle: idleLeft(o), tight: o.cost > 0 && o.cost >= o.bagSum - o.must, need: s.buckets.need + o.needPut, share: s.buckets.home + s.buckets.give + s.buckets.offer + o.sharePut + o.offerPut,
    invest: jarTotal(s, 'invest') + o.investPut + used + d.keep - d.dream - lose - d.put.reduce(function (a, p) { return a + (p.i ? p.v : 0); }, 0), want: s.buckets.want + d.dream + winNow(s) - d.keep };
}
/** 投資筒裡的錢分三種（照現在的草稿）：held 買了東西的、back 賣掉或到期拿回來，可以搬去想要筒的、rest 還沒買的；加起來等於畫面上的投資筒 */
function investParts(s) { var o = calc(s), d = s.draft, all = shown(s).invest, held = Math.min(all, custody(s) - sellInfo(s, 'fund', d.sell.fund).cost - sellInfo(s, 'stock', d.sell.stock).cost + o.cost), back = Math.max(0, Math.min(o.back - d.dream, all - held)); return { all: all, held: held, back: back, rest: all - held - back }; }
/** 投資筒裡沒拿去買的那些錢是哪幾顆；硬幣湊不剛好時當作跟爸媽換零錢 */
function idleCoins(s, free) {
  if (free <= 0) return noCoins(); var c = addCoins(cloneCoins(s.coins.invest), change(s.draft.keep));
  s.draft.put.forEach(function (p) { if (p.i) { if (c[p.v] > 0) c[p.v]--; } else if (p.b === 'invest') c[p.v]++; });
  return pickExact(c, free) || change(free);
}
/** 給畫面用：has 這次有沒有零用錢、all 零用錢幾元、left 口袋還有幾元、spare 分完必要的還剩幾元、buy 可以拿去買東西的、room 投資筒還裝得下幾元，與還差多少 */
function pocket(s) { return calc(s); }
/** 這次買東西，零用錢要出幾元（其他的用投資筒裡沒拿去買的） */
function usedOf(o) { return Math.min(o.cost, Math.max(0, o.bagSum - o.must)); }
function idleLeft(o) { return Math.max(0, o.free - (o.cost - usedOf(o))); }
/** 買東西付出去的是哪幾顆（v2.1.5）：選好就從口袋拿走，不能再放進別的筒，少買才會回來。記在 draft.paid，同一顆不會換來換去；
    湊不剛好時多付一點，多的留在投資筒。剩下的硬幣一定還分得出需要筒、分享筒這次至少要放的。真的找不到就回 null。leave：重挑一組，口袋裡至少留一顆這種硬幣 */
function paidOf(s, o, leave) {
  o = o || calc(s); var used = usedOf(o), was = s.draft.paid, ks = [50, 10, 5, 1], best = null, bs = null, ic, i, j, k, c, q, sum, sc; if (!used) return noCoins();
  ic = idleCoins(s, idleLeft(o));
  var fits = function (x, t) { var rest = cloneCoins(o.bag); KINDS.forEach(function (v) { rest[v] -= x[v]; }); return fitsAll(rest, o.lackOffer, [o.lackNeed, o.lackShare, o.has ? Math.max(0, o.min - t - (o.cost - used)) : 0], ic); };
  if (!leave && was && KINDS.every(function (v) { return was[v] >= 0 && Math.floor(was[v]) === was[v] && was[v] <= o.bag[v]; })) { sum = sumCoins(was); if (sum >= used && KINDS.every(function (v) { return !was[v] || sum - v < o.cost; }) && fits(was, sum)) return cloneCoins(was); }
  for (i = 0; i <= o.bag[50]; i++) for (j = 0; j <= o.bag[10]; j++) for (k = 0; k <= o.bag[5]; k++) {
    c = noCoins(); c[50] = i; c[10] = j; c[5] = k; q = used - (i * 50 + j * 10 + k * 5); if (q > o.bag[1]) continue; c[1] = Math.max(0, q); sum = sumCoins(c); if (leave && c[leave] >= o.bag[leave]) continue;
    if (ks.some(function (v) { return c[v] && sum - v >= used; })) continue;
    sc = [o.bagSum - sum >= o.must ? 0 : 1, sum - used, was ? -ks.reduce(function (a, v) { return a + v * Math.min(c[v], was[v] || 0); }, 0) : 0, i + j + k + c[1]];
    if (best && !less(sc, bs) || !fits(c, sum)) continue; best = c; bs = sc;
  }
  return best;
}
function less(a, b) { for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; }
/** 口袋裡還能動的零用錢硬幣：已經付去買東西的不算 */
function hand(s, o) { o = o || calc(s); var c = cloneCoins(o.bag), p = paidOf(s, o); if (p) KINDS.forEach(function (k) { c[k] -= p[k]; }); return c; }
/** 口袋裡可以丟的硬幣：先分零用錢，分到剩下留給投資的那些，才拿得到投資筒裡沒拿去買的 */
function tray(s) { var o = calc(s), c = hand(s, o); return excess(c, o.bagSum, o.min) ? c : addCoins(c, idleCoins(s, idleLeft(o))); }
function excess(c, sum, min) { return KINDS.some(function (k) { return c[k] > 0 && sum - k >= min; }); }
/** 草稿湊不湊得起來 */
function draftOk(s) {
  var d = s.draft, o; if (!open(s)) return !d.put.length && !d.keep && !d.dream && !d.cart.dep && !d.cart.fund && !d.cart.stock && !d.sell.fund && !d.sell.stock;
  if (d.sell.fund > s.fund.units || d.sell.stock > s.stock.units || d.keep > winNow(s) || (d.sell.fund && d.cart.fund) || (d.sell.stock && d.cart.stock)) return false;
  o = calc(s); if (o.free < 0 || d.dream > o.back || KINDS.some(function (k) { return o.bag[k] < 0; }) || o.left < o.lack || (o.cost && (o.left < o.must || o.hold > RULES.treeMax))) return false;
  if (d.cart.stock && (s.stock.units + d.cart.stock) * priceNow(s, 'stock') > RULES.stock.most) return false;
  if (RULES.steps && o.has) return !(o.free < o.min && d.put.some(function (p) { return p.i; })) && fitsAll(o.bag, o.lackOffer, [o.lackNeed, o.lackShare, Math.max(0, o.min - o.investPut)], null);   // 這次的錢自己就要分得出每一筒，不靠投資筒裡原來的
  return !o.has || fitsAll(o.bag, o.lackOffer, [o.lackNeed, o.lackShare, o.min], idleCoins(s, o.free)) && !!paidOf(s, o);
}
/** 改一下草稿；湊不起來就改回去 */
function tryDraft(s, code, fn) { if (!open(s)) return fail('closed'); var old = JSON.stringify(s.draft); fn(s.draft); if (draftOk(s)) { fixPaid(s); return ok(); } s.draft = JSON.parse(old); return fail(code); }
/** 記下付出去的是哪幾顆。剩下的硬幣要是一顆都放不進現在該放的筒，就換一組付，免得送不出去 */
function fixPaid(s) {
  var d = s.draft, y, b, p0, i, ks = [10, 5, 1, 50]; d.paid = p0 = paidOf(s); if (!p0 || !sumCoins(p0)) return; y = whyNot(s); b = y === 'offer' ? 'offer' : y === 'need' || y === 'order' ? 'need' : y === 'share' || y === 'order2' ? 'home' : ''; if (!b || ks.some(function (v) { return canDrop(s, b, v); })) return;
  for (i = 0; i < ks.length; i++) { d.paid = paidOf(s, null, ks[i]); if (d.paid && canDrop(s, b, ks[i])) return; } d.paid = p0;
}
function canDrop(s, bucket, v) { var c = dropOne(s, bucket, v), y; if (!c.ok) return false; s.draft.put.push(c.p); y = draftOk(s); s.draft.put.pop(); return y; }
/** 試放一顆零用錢看草稿湊不湊得起來，試完就拿回來 */
function couldPut(s, bucket, v) { s.draft.put.push({ b: bucket, v: v }); var y = draftOk(s); s.draft.put.pop(); return y; }
/** 丟一顆到需要筒或分享筒的一格（先用零用錢的，再用投資筒裡沒拿去買的） */
function drop(s, bucket, v) { var c = dropOne(s, bucket, v); return c.ok ? tryDraft(s, 'min', function (d) { d.put.push(c.p); }) : c; }
function dropOne(s, bucket, v) {
  v = +v; if (['need', 'home', 'give', 'offer'].concat(RULES.steps ? 'invest' : []).indexOf(bucket) < 0) return fail('bucket'); if (!open(s)) return fail('closed');
  var o = calc(s), my = hand(s, o), idle = !(my[v] > 0);
  if (idle && (!(tray(s)[v] > 0) || RULES.steps && (o.bagSum || bucket === 'invest'))) return fail('coin');   // 一步一步來：口袋分完，才動投資筒裡的
  if (bucket === 'invest') { var y = whyNot(s); return y === 'invest' ? ok({ p: { b: bucket, v: v } }) : fail(y === 'see' ? 'see' : 'order'); }   // 投資最後投
  if (o.lackOffer && bucket !== 'offer') return fail('offer');                             // 奉獻最先放
  if (bucket === 'offer' && o.lackOffer && v > o.lackOffer) return fail('small');          // 要剛好；放夠以後想多奉獻可以再放
  if (o.left < v) return fail('cart');                                                     // 錢已經說好要拿去買東西了
  var small = KINDS.reduce(function (a, k) { return a + (k < v ? k * Math.max(0, my[k]) : 0); }, 0);
  if (bucket !== 'need' && bucket !== 'offer' && o.toNeed) {   // 先把需要筒放到 100 元，分享筒這次先放 minEach 元就好
    if (o.sharePut >= o.minShare) return fail('order');
    if (o.sharePut + v > o.minShare && small >= o.minShare - o.sharePut && KINDS.some(function (k) { return k < v && my[k] > 0 && couldPut(s, bucket, k); })) return fail('small');   // 小一點的硬幣夠放滿、而且現在真的放得進去，才不用大的
  }
  return ok({ p: idle ? { b: bucket, v: v, i: 1 } : { b: bucket, v: v } });
}
function canTakeBack(s, buckets) { return open(s) && s.draft.put.some(function (p) { return !p.f && buckets.indexOf(p.b) >= 0; }); }
/** 把最後放進這幾格的那一顆拿回口袋 */
function takeBack(s, buckets) {
  if (!canTakeBack(s, buckets)) return fail('none'); var a = s.draft.put, i = a.length - 1, p;
  while (a[i].f || buckets.indexOf(a[i].b) < 0) i--; p = a[i];
  var r = tryDraft(s, 'cart', function (d) { d.put.splice(i, 1); }); return r.ok ? ok({ v: p.v, b: p.b }) : r;
}
function priceNow(s, prod) { return prod === 'dep' ? RULES.dep.price : s.prices[prod][Math.max(1, s.week)]; }   // 開始前（第 0 週）看到的是起價
function held(s, prod) { return prod === 'dep' ? s.dep.length : s[prod].units; }
/** 口袋的錢都投進去了，才能買東西 */
function notTrade(s) { var y; if (!RULES.steps) return false; y = step(s); return y !== 'trade' && y !== 'draft'; }
/** 這次最多可以買幾份（連已經選的一起算） */
function maxCart(s, prod) {
  if (!open(s) || s.draft.sell[prod] || notTrade(s)) return 0; var p = priceNow(s, prod), old = s.draft.cart[prod], n;
  s.draft.cart[prod] = 0; n = Math.floor(calc(s).buy / p); if (prod === 'stock') n = Math.min(n, Math.floor(RULES.stock.most / p) - s.stock.units); n = Math.max(0, n);
  for (; n > 0; n--) { s.draft.cart[prod] = n; if (draftOk(s)) break; }
  if (!n && prod !== 'dep' && calc(s).room >= p) { s.draft.cart[prod] = 1; if (draftOk(s)) n = 1; }   // 一份都買不起時，看看少放一點夠不夠買一份（calc 的 must）
  s.draft.cart[prod] = old; return n;
}
/** 買不起一份時：從需要筒（或分享筒）拿回最後放的幾顆就夠買了？回傳 {b: 哪個筒, n: 幾顆, v: 幾元}，沒有辦法就 null */
function helpBuy(s, prod) {
  if (RULES.steps || !open(s) || s.draft.sell[prod] || s.draft.cart[prod] || maxCart(s, prod)) return null; var i, n, c, r, v;
  for (i = 0; i < 2; i++) for (c = JSON.parse(JSON.stringify(s)), n = 1, v = 0; (r = takeBack(c, i ? ['home', 'give'] : ['need'])).ok; n++) { v += r.v; if (maxCart(c, prod)) return { b: i ? 'share' : 'need', n: n, v: v }; }
  return null;
}
/** 這次要買 units 份（直接設成幾份，0 就是不買） */
function setCart(s, prod, units) { units = int(units); if (!s.draft.cart.hasOwnProperty(prod)) return fail('prod'); if (!open(s)) return fail('closed'); if (units > maxCart(s, prod)) return fail('cash'); return tryDraft(s, 'cash', function (d) { d.cart[prod] = units; }); }
/** 這次要賣 units 份；賣掉多出來的先算在「放進想要筒」 */
function setSell(s, prod, units) {
  units = int(units); if (prod !== 'fund' && prod !== 'stock') return fail('prod'); if (units > s[prod].units) return fail('units');
  return tryDraft(s, 'cart', function (d) { d.sell[prod] = units; if (units) d.cart[prod] = 0; d.keep = Math.min(d.keep, winNow(s)); });
}
/** 賺的裡面有幾元要種回投資筒，其他放進想要筒 */
function setKeep(s, n) { n = int(n); return n > winNow(s) ? fail('win') : tryDraft(s, 'cart', function (d) { d.keep = n; }); }
/** 從投資筒拿幾元去想要筒（圓夢）；要先買過東西，賣掉或到期拿回來的才可以 */
function maxDream(s) { if (!open(s)) return 0; var o = calc(s), old = s.draft.dream, n = Math.max(0, Math.min(o.free + old, o.spare + old, o.back)); for (; n > 0; n--) { s.draft.dream = n; if (draftOk(s)) break; } s.draft.dream = old; return n; }
function setDream(s, n) { n = int(n); return n > maxDream(s) ? fail('cash') : tryDraft(s, 'cash', function (d) { d.dream = n; }); }
/** 投資筒現在值多少：還沒拿去買的加上手上的份 */
function treeValue(s) { return s.buckets.invest + s.dep.length * RULES.dep.price + s.fund.units * priceNow(s, 'fund') + s.stock.units * priceNow(s, 'stock'); }
/** 照現在的草稿送出以後會值多少 */
function treeNext(s) { var o = calc(s), d = s.draft; return treeValue(s) + o.bagSum + o.investPut + d.keep - d.dream - d.put.reduce(function (a, p) { return a + (p.i ? p.v : 0); }, 0) - sellInfo(s, 'fund', d.sell.fund).win - sellInfo(s, 'stock', d.sell.stock).win; }
/** 還不能送出的原因：'' 可以；closed 送過了；empty 沒有東西要送；offer 還沒放奉獻；need、share 還沒放 minEach 元；order 先把需要筒（或分享筒）放到 100 元；min 投資要留 minEach 元 */
function whyNot(s) {
  var y = why0(s); if (!RULES.steps || y && y !== 'empty') return y;
  if (s.week >= 2 && s.seen < s.week) return 'see';   // 先看這個星期的結果，再決定買什麼
  return sumCoins(calc(s).bag) ? 'invest' : loose(s) ? 'loose' : y;
}
/** 現在該做哪一步（孩子頁與大人頁共用）：pre 還沒開始、settle 先把平日花掉的錢從筒裡拿出來、count 等大人清點、offer／share／order2 分享筒、need／order 需要筒、see 看結果、invest 投進投資筒、loose 還沒按「投進去」、trade 都投好了，可以買賣、等大人按結束、closed 這個星期結束了 */
function step(s) {
  if (s.week < 1) return 'pre'; if (!open(s)) return 'closed'; if (outSum(s) && !hasFixed(s)) return 'settle'; if (!s.weeks[s.week].noAllow && !bagOf(s, s.week)) return 'count';
  var y = whyNot(s); return !y || y === 'empty' ? 'trade' : y;
}
/** 大人按「結束」時看到的買賣；他之後又改了就對不上，要再按一次 */
function endSig(s) { var d = s.draft; return JSON.stringify([d.cart.dep, d.cart.fund, d.cart.stock, d.sell.fund, d.sell.stock, d.keep, d.dream, d.put.length]); }
function whySend(s) { var y = whyNot(s); return RULES.steps && y === 'empty' ? '' : y; }
function why0(s) {
  if (!open(s)) return 'closed'; var d = s.draft, o = calc(s), m = o.min;
  if (!o.has && !s.earn && !d.put.length && !d.dream && !d.cart.dep && !d.cart.fund && !d.cart.stock && !d.sell.fund && !d.sell.stock) return 'empty';
  if (!draftOk(s)) return 'draft'; var my = hand(s, o); if (o.lackOffer) return 'offer'; if (o.lackShare && o.offerDue) return 'share'; if (RULES.steps && !o.toNeed && o.toShare && o.lackNeed && KINDS.some(function (v) { return my[v] > 0 && canDrop(s, 'give', v); })) return 'order2'; if (o.lackNeed) return 'need'; if (o.lackShare) return 'share';   // 奉獻在分享筒裡：有奉獻時先把分享筒放完，不用走兩趟
  if (o.has && o.bagSum + o.free < m) return 'min';
  if (o.toNeed && excess(my, o.bagSum, m)) return 'order';
  if (o.toShare && excess(my, o.bagSum, m)) return 'order2';
  return '';
}
/** 還要再放哪幾顆到這個筒，才輪到下一步（v2.1.8）：回傳 {v: [一顆一顆的面額], sum: 幾元, next: 放完以後 whyNot 的答案，'' 就是可以送出} */
function fillPlan(s, bucket) {
  var c = JSON.parse(JSON.stringify(s)), need = bucket === 'need', out = [], y = whyNot(c), k, i;
  while ((bucket === 'invest' ? y === 'invest' : bucket === 'offer' ? y === 'offer' : need ? y === 'need' || y === 'order' : y === 'share' || y === 'order2') && out.length < 400) { for (k = 0, i = 0; i < 4 && !k; i++) if (drop(c, bucket, [10, 5, 1, 50][i]).ok) k = [10, 5, 1, 50][i]; if (!k) break; out.push(k); y = whyNot(c); }
  return { v: out, sum: out.reduce(function (a, b) { return a + b; }, 0), next: y };
}
/** 前面幾個星期沒送出、還留在口袋裡的：{n: 幾個星期, sum: 幾元} */
function unsent(s) { var L = s.bags.filter(function (b) { return !b.done && b.week < s.week; }); return { n: L.length, sum: L.reduce(function (a, b) { return a + sumCoins(b.c); }, 0) }; }
/** 送出以前，桌上應該有哪些真的硬幣（還沒送出的每一個星期加起來）；大人數錢用 */
function onTable(s) { var o = noCoins(); s.bags.forEach(function (b) { if (!b.done && b.week <= s.week) addCoins(o, b.c); }); return o; }
/** 從一個筒搬到另一個筒，搬真的那幾顆；湊不剛好就換零錢 */
function carry(s, from, to, amt) { var ex = pickExact(s.coins[from], amt); take(s, from, amt); put(s, to, amt, ex || change(amt)); }
/** 賣掉：當場算。本金留在投資筒，賠的還給爸媽，賺的回傳 */
function settle(s, prod, units) { var x = sellInfo(s, prod, units), rec = s.weeks[s.week]; s[prod].units -= units; s[prod].cost -= x.cost; s.back = backOf(s) + x.back; s.buckets.invest += x.back; if (x.lose) takeCoins(s, 'invest', x.lose); rec.extra += x.win - x.lose; return x; }
/** 樹長滿了：超過 treeMax 的放進想要筒。先搬沒拿去買的，不夠再賣（先賣合起來值比較多的那一樣） */
function harvest(s) {
  var over = treeValue(s) - RULES.treeMax, out = { amt: 0, win: 0, lose: 0, sold: { fund: 0, stock: 0 } }, a, x, n; if (over <= 0) return out;
  a = Math.min(over, s.buckets.invest); if (a) { carry(s, 'invest', 'want', a); out.amt += a; over -= a; }
  ['fund', 'stock'].sort(function (p, q) { return s[q].units * priceNow(s, q) - s[p].units * priceNow(s, p); }).forEach(function (p) {
    n = Math.min(s[p].units, Math.floor(over / priceNow(s, p))); if (n <= 0) return; x = settle(s, p, n); if (x.back) carry(s, 'invest', 'want', x.back); if (x.win) put(s, 'want', x.win);
    over -= x.got; out.amt += x.got; out.win += x.win; out.lose += x.lose; out.sold[p] = n; });
  return out;
}
function snapOf(s) { return JSON.parse(JSON.stringify({ d: s.draft, b: openBags(s).map(function (b) { return { week: b.week, c: b.c }; }) })); }
/** 送出：真的硬幣放好了才做，一次做完。snap 是重做時用的：照送出那時候的草稿與硬幣 */
function submit(s, snap, force) {
  if (!open(s)) return fail('closed'); var rest = [], bad = false;
  if (snap) {
    var bags0 = JSON.stringify(s.bags), d0 = JSON.stringify(s.draft);
    snap.b.forEach(function (x) { var b = bagOf(s, x.week); if (b && b.done || !s.weeks[x.week] || s.weeks[x.week].paid) bad = true; else { if (!b) { b = { week: x.week, done: false }; s.bags.push(b); s.weeks[x.week].noAllow = false; } b.c = cloneCoins(x.c); b.on = 1; } });
    rest = s.bags.filter(function (b) { return !b.done && !b.on; }); s.bags = s.bags.filter(function (b) { return b.done || b.on; }); s.bags.forEach(function (b) { delete b.on; });
    s.draft = JSON.parse(JSON.stringify(snap.d)); if (bad || whySend(s)) { s.bags = JSON.parse(bags0); s.bags.forEach(function (b) { delete b.on; }); s.draft = JSON.parse(d0); return fail(bad ? 'closed' : 'draft'); }
  }
  var why = force ? '' : whySend(s); if (why) return fail(why);
  var d = s.draft, o = calc(s), rec = s.weeks[s.week], was = {}, amt = {}, sub, sold = [], win = s.earn, lose = 0, bought = [], h, id = nid(s);
  BUCKETS.forEach(function (b) { was[b] = cloneCoins(s.coins[b]); amt[b] = jarTotal(s, b); });
  ['fund', 'stock'].forEach(function (p) { if (!d.sell[p]) return; var x = settle(s, p, d.sell[p]); win += x.win; lose += x.lose; sold.push({ prod: p, units: x.units, price: x.price, win: x.win, lose: x.lose }); log(s, { type: 'sell', prod: p, units: x.units, price: x.price, cost: x.cost, win: x.win, lose: x.lose }); });
  s.back = backOf(s) + d.keep; put(s, 'invest', d.keep); put(s, 'want', win - d.keep); s.earn = 0; if (win) log(s, { type: 'earn', want: win - d.keep, invest: d.keep });
  d.put.forEach(function (p) { if (p.i) take(s, 'invest', p.v); var one = noCoins(); one[p.v] = 1; put(s, p.b, p.v, one); });
  put(s, 'invest', o.bagSum, o.bag); rec.investIn += o.bagSum + o.investPut;
  if (d.dream) { s.back -= d.dream; carry(s, 'invest', 'want', d.dream); log(s, { type: 'dream', amount: d.dream }); }
  if (o.has || d.put.length) log(s, { type: 'alloc', all: o.all, need: putSum(s, ['need']), home: putSum(s, ['home']), give: putSum(s, ['give']), offer: o.offerPut, invest: o.bagSum + o.investPut }); s.offerN += o.offerDue && !o.lackOffer ? openBags(s).filter(function (b) { return offerOf(sumCoins(b.c)); }).length : 0;
  ['dep', 'fund', 'stock'].forEach(function (p) {
    var n = d.cart[p], price = priceNow(s, p), cost = n * price, i; if (!n) return; s.buckets.invest -= cost; bought.push({ prod: p, units: n, cost: cost });
    if (p === 'dep') for (i = 0; i < n; i++) s.dep.push({ id: nid(s), buyWeek: s.week, due: s.week + RULES.dep.weeks }); else { s[p].units += n; s[p].cost += cost; }
    log(s, { type: 'buy', prod: p, units: n, price: price, cost: cost });
  });
  h = harvest(s); s.back = backOf(s); if (h.amt) log(s, { type: 'harvest', amount: h.amt });
  openBags(s).forEach(function (b) { b.done = true; s.weeks[b.week].paid = true; s.weeks[b.week].given = sumCoins(b.c); }); s.bags = s.bags.concat(rest).sort(function (a, b) { return a.week - b.week; });
  sub = { id: id, week: s.week, t: nowMs(), jars: {}, allow: o.all, win: win + h.win, lose: lose + h.lose, keep: d.keep, dream: d.dream, moved: d.put.reduce(function (a, p) { return a + (p.i ? p.v : 0); }, 0), sold: sold, bought: bought, idle: s.buckets.invest, harvest: h.amt, redo: 0 };
  BUCKETS.forEach(function (b) { sub.jars[b] = { amt: jarTotal(s, b) - amt[b], c: minus(s.coins[b], was[b]), sum: jarTotal(s, b) }; });
  s.subs.push(sub); if (s.subs.length > 8) s.subs.shift(); rec.sub = id; s.draft = newDraft();
  return ok({ sub: sub });
}
/** 大人忘了按「結束」，已經是下一個星期：他都弄好了就照他選的算完；只投到一半，剩下的算進投資筒、買賣不算 */
function autoEnd(s) {
  if (!RULES.steps || !open(s)) return; if (loose(s)) unput(s); var y = whyNot(s), f = hasFixed(s), c, r; if (y && !f) return;
  if (y) { f = s.draft.put; s.draft = newDraft(); s.draft.put = f; c = calc(s).bag; KINDS.forEach(function (k) { for (var i = 0; i < c[k]; i++) s.draft.put.push({ b: 'invest', v: k, f: 1 }); }); }
  r = submit(s, null, true); if (r.ok) r.sub.auto = y ? 2 : 1;
}
/** 照現在的草稿送出會怎樣（不動到真的）：清單上的硬幣就是這樣算的，跟送出後的帳一定一樣 */
function preview(s) { var c = JSON.parse(JSON.stringify(s)), r = submit(c); return r.ok ? r.sub : null; }
function subOf(s, w) { return s.subs.filter(function (x) { return x.week === w; })[0] || null; }
/** 大人請他重放，他放好了 */
function putAgain(s, id) { var x = s.subs.filter(function (q) { return q.id === id; })[0]; if (!x) return fail('id'); x.redo++; return ok(); }
/** 從需要、分享、想要筒拿錢出來用，記一筆（規則書二.7） */
function spend(s, bucket, amount, what, icon) {
  if (BUCKETS.indexOf(bucket) < 0 || bucket === 'invest' || bucket === 'offer') return fail('bucket');   // 奉獻的錢只能拿去奉獻（giveOffer）
  amount = int(amount); if (!amount) return fail('amount');
  if (s.buckets[bucket] < amount) return fail('cash');
  var cd = take(s, bucket, amount);
  return ok({ entry: log(s, { type: 'spend', cd: cd, bucket: bucket, amount: amount, what: String(what || '').slice(0, 30), icon: icon || '' }) });
}
/** 奉獻存滿 monthWeeks 次了：可以帶去教會幾元；還沒滿回 0 */
function offerReady(s) { return s.offerN >= RULES.monthWeeks ? s.buckets.offer : 0; }
/** 奉獻了：把奉獻格的錢全部拿出來，從頭再存。amt 是他按的時候畫面上的數字 */
function giveOffer(s, amt) {
  if (!offerReady(s) || int(amt) !== s.buckets.offer) return fail('offer'); amt = int(amt);
  var n = s.offerN, cd = take(s, 'offer', amt); s.offerN = 0; return ok({ entry: log(s, { type: 'offer', cd: cd, bucket: 'offer', amount: amt, n: n }) });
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
function goalProgress(s, more) {   // more：草稿裡要從投資筒搬過來的
  var left = s.buckets.want + (more || 0);
  return s.goals.map(function (g) { var have = Math.min(left, g.price); left -= have; return { id: g.id, name: g.name, icon: g.icon, price: g.price, have: have, lack: g.price - have, done: have >= g.price }; });
}
/* ---------- 目標路（v2.3.0）：想要筒加投資筒走到哪裡、花掉幾元以後下一個目標大約晚幾個星期 ---------- */
var FAR = [{ price: 800, name: '陀螺', icon: '🌀' }, { price: 2000, name: '對戰組', icon: '🎮' }];   // 遠方的路牌（規則書二.6 的後兩階）
/** 路上的路牌與現在的位置。want、invest 是畫面上兩個筒的數字：搬錢時一個多一個少，合起來不變，所以搬錢小人不動，買了才後退。
    路牌先放他自己的目標，照順序一個接一個，最後放一個遠方的：比他自己的都貴、名字不一樣；錢夠到那裡了就換下一階 */
function goalRoad(s) {
  var v = shown(s), all = v.want + v.invest, at = 0, big = 0, L = s.goals.map(function (g) { at += g.price; big = Math.max(big, g.price); return { id: g.id, name: g.name, icon: g.icon, price: g.price, at: at, far: false }; });
  var F = FAR.filter(function (f) { return f.price > big && !s.goals.some(function (g) { return g.name === f.name; }); }), f = F.filter(function (x) { return all < at + x.price; })[0] || F[F.length - 1];
  if (f) L.push({ id: 0, name: f.name, icon: f.icon, price: f.price, at: at + f.price, far: true });
  return { want: v.want, invest: v.invest, all: all, stops: L };
}
/** 現在有 have 元，每個星期都有平常的零用錢、照規則分，大約幾個星期後想要筒加投資筒會有 price 元。只算放進去的錢，不算投資會賺會賠 */
function weeksTo(s, have, price) {
  var R = RULES, off = offerOf(R.allowance), v = shown(s), need = v.need, give = v.share - s.buckets.offer - putSum(s, ['offer']), n = 0, m, a;
  while (have < price && n < 5000) {
    n++; if (need >= R.needLine && give >= R.needLine) { have += R.allowance - off - R.minFull - Math.max(0, R.minFull - off); need += R.minFull; give += Math.max(0, R.minFull - off); continue; }
    m = R.allowance - 3 * R.minEach; need += R.minEach; give += Math.max(0, R.minEach - off);
    a = Math.min(m, Math.max(0, R.needLine - need)); need += a; m -= a; a = Math.min(m, Math.max(0, R.needLine - give)); give += a; m -= a; have += R.minEach + m;
  }
  return n;
}
/** 從投資筒搬 n 元到想要筒、然後花掉，下一個目標大約晚幾個星期。夠買第一個目標（buy）：花的是它的價錢，看它後面那個目標；
    還不夠買、或沒設目標：花的是這 n 元，看路上第一個目標。沒有下一個目標回 null */
function goalDelay(s, n) {
  var r = goalRoad(s), g0 = s.goals[0], buy = !!g0 && r.want - s.draft.dream + n >= g0.price, cost = buy ? g0.price : n, g = r.stops[buy ? 1 : 0]; if (!g) return null;
  return { buy: buy, name: g.name, price: g.price, weeks: weeksTo(s, r.all - cost, g.price) - weeksTo(s, r.all, g.price), enough: r.all - cost >= g.price };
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
function canUndo(s, id) { var e = s.ledger[findEntry(s, id)]; return !!e && !e.sid && !e.undone && e.week === s.week && (e.type === 'spend' || e.type === 'offer' || e.type === 'goal' && s.goals.length < RULES.maxGoals); }   // 分錢、買賣在送出以前都能改，送出後不能復原
function undo(s, id) {
  if (!canUndo(s, id)) return fail('undo');
  var e = s.ledger[findEntry(s, id)];
  if (e.type === 'spend' || e.type === 'offer') { untake(s, e.bucket, e.amount, e.cd); if (e.type === 'offer') s.offerN += e.n; }
  else { untake(s, 'want', e.amount, e.cd); s.goals.push(e.goal); }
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
/* 平日花掉的錢（v2.5.0）：大人登記在 live.spends＝[{id, bucket, amount, what, icon, at, off}]，off＝後來刪掉的時間。
   一登記，可以用的錢就少了；真的硬幣星期六才從筒裡拿出來還給大人，這之前記在 s.out。s.sp＝已經算過的登記，s.spx＝已經取消的。
   奉獻不用等：大人按的時候就已經從筒裡拿走了。 */
function shift(s, b, d, at) {   // 把那一刻以後的紀錄與週報都加上 d；真的金額由呼叫的人改好
  var i = BUCKETS.indexOf(b), h = s.hist, k, w, v; if (at == null) at = h[h.length - 1].t;
  for (k = h.length - 1; k > 0 && h[k].t > at; k--);
  v = h[k].v.slice(); h.splice(k + 1, 0, { t: Math.max(at, h[k].t), v: v }); for (k++; k < h.length; k++) h[k].v[i] = Math.max(0, h[k].v[i] + d);
  for (w = 1; w < s.week; w++) if (s.weeks[w] && s.weeks[w].snap && startMs(weekStart(s, w + 1)) > at) s.weeks[w].snap[b] = Math.max(0, s.weeks[w].snap[b] + d);
}
function applySpend(s, x) {
  var b = x.bucket, at = adjAt(x), n, cd, e, of = b === 'offer'; (s.sp = s.sp || []).push(x.id); if (['need', 'give', 'want', 'offer'].indexOf(b) < 0) return fail('bucket');
  n = Math.min(int(x.amount), s.buckets[b]); if (!n) return fail('cash'); mark(s, nowMs()); cd = take(s, b, n); shift(s, b, -n, at);
  e = log(s, { type: of ? 'offer' : 'spend', cd: cd, bucket: b, amount: n, what: String(x.what || '').slice(0, 30), icon: x.icon || '', sid: x.id, t: at || 0 }); e.week = Math.max(s.week ? 1 : 0, Math.min(s.week, weekOf(s, toYmd(new Date(at || nowMs())))));
  if (of) { e.n = s.offerN; s.offerN = 0; } else (s.out = s.out || []).push({ id: x.id, b: b, a: n, what: e.what, icon: e.icon });
  s.hist[s.hist.length - 1].v = totals(s); return ok();
}
function dropSpend(s, x) {   // 大人刪掉登記：還沒從筒裡拿出來的才還得回去
  (s.spx = s.spx || []).push(x.id); var e = s.ledger.filter(function (q) { return q.sid === x.id && !q.undone; })[0], i = (s.out || []).map(function (o) { return o.id; }).indexOf(x.id); if (!e || i < 0) return fail('undo');
  mark(s, nowMs()); untake(s, e.bucket, e.amount, e.cd); shift(s, e.bucket, e.amount, adjAt({ at: x.off })); e.undone = true; s.out.splice(i, 1); s.hist[s.hist.length - 1].v = totals(s); return ok();
}
/** 大人按的對帳與登記，照時間先後套用 */
function applyParents(s, live, until) {
  var P = live && live.spends || [], L = [], n = 0, has = function (a, id) { return (a || []).indexOf(id) >= 0; }; if (!P.length) return applyAdjusts(s, live && live.adjusts, until);
  (live.adjusts || []).forEach(function (a) { if (a) L.push({ t: adjAt(a), a: a }); }); P.forEach(function (x) { if (!x || !x.id) return; L.push({ t: adjAt(x), x: x }); if (x.off) L.push({ t: adjAt({ at: x.off }), x: x, off: 1 }); });
  L.forEach(function (q, i) { q.i = i; }); L.sort(function (p, q) { return (p.t || 0) - (q.t || 0) || p.i - q.i; });
  L.forEach(function (q) {
    if (q.a) { n += applyAdjusts(s, [q.a], until); return; } if (q.t != null && (until != null && q.t > until || q.t >= startMs(weekStart(s, s.week + 1)))) return;
    if (q.off) { if (has(s.sp, q.x.id) && !has(s.spx, q.x.id)) { dropSpend(s, q.x); n++; } } else if (!has(s.sp, q.x.id) && !q.x.off) { applySpend(s, q.x); n++; }
  });
  return n + applyAdjusts(s, [], until);
}
/** 花掉了、真的硬幣還在筒裡的：每一格各幾元 */
function outSum(s, b) { return (s.out || []).reduce(function (a, o) { return a + (!b || o.b === b ? o.a : 0); }, 0); }
/** 星期六：花掉的錢都從筒裡拿出來了 */
function settleOut(s) { if (!outSum(s)) return fail('none'); s.out = []; return ok(); }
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
  if (applyParents(s, live, until != null ? until : startMs(addDays(todayYmd, 1)))) ch = true;
  if (!draftOk(s)) { var old = JSON.stringify(s.draft); resetDraft(s); if (JSON.stringify(s.draft) === old) return ch; s.reset = (s.reset || 0) + 1; ch = true; }   // 大人改了這次的錢或對了帳，草稿湊不起來：重新分
  return ch;
}

/* ---------- 寫進雲端的回應斷掉、或同一個帳號開了兩台時：以雲端那份為底，把這台還沒寫進去的動作重做一遍 ---------- */
function markSeen(s, w) { w = Math.min(s.week, int(w)); if (!(w > s.seen)) return fail('seen'); s.seenFrom = s.seen; s.seen = w; return ok(); }   // seenFrom：上一次看到第幾週，大人頁算現金要跟他看到的紙條一樣
var OPS = { drop: drop, takeBack: takeBack, setCart: setCart, setSell: setSell, setKeep: setKeep, setDream: setDream, submit: submit, putAgain: putAgain, spend: spend, giveOffer: giveOffer, addGoal: addGoal, removeGoal: removeGoal, swapGoals: swapGoals, buyGoal: buyGoal, undo: undo, markSeen: markSeen, commit: commit, unput: unput, settleOut: settleOut },
  BY_ID = { removeGoal: 1, buyGoal: 1, undo: 1, putAgain: 1 }, DRAFT = { drop: 1, takeBack: 1, setCart: 1, setSell: 1, setKeep: 1, setDream: 1, unput: 1 };
function markDone(s, dev, n) { var o = s.ops || (s.ops = {}), k; o[dev] = n; k = Object.keys(o); while (k.length > 30) delete o[k.shift()]; }
/** 做一個動作並記下來：op = {d 哪一次開頁, n 第幾個, w 哪一週, f 動作, a 參數, i/j 用掉的編號, t 時間} */
function doOp(s, ops, dev, f, a) {
  if (f === 'submit') a = [snapOf(s)];   // 送出時真的硬幣已經放好了：把整份草稿記下來，重做時不靠前面的動作
  mark(s, 0); var i = s.nextId, w = s.week, r = OPS[f].apply(null, [s].concat(a)), n, t = nowMs();
  if (r.ok) { mark(s, t); n = ops.reduce(function (m, o) { return o.d === dev ? Math.max(m, o.n) : m; }, (s.ops || {})[dev] || 0) + 1; ops.push({ d: dev, n: n, w: w, f: f, a: a, i: i, j: s.nextId, t: t }); markDone(s, dev, n); }
  return r;
}
/** base 是雲端那份。已經在裡面的動作（s.ops 記著）不會重做；價錢已經換了的不重做；草稿的動作做不了就算了（送出時記著整份草稿）；
    前面的動作做不了，靠它的編號去復原或刪目標的也不做（那個編號在雲端可能是別的東西）。回傳 {state, redo 重做了幾個, failed 做不了的幾個} */
function replay(base, ops, live, todayYmd) {
  var s = JSON.parse(JSON.stringify(base)), map = [], redo = 0, failed = 0, first = 0;
  ops.filter(function (o) { return o.n > ((s.ops || {})[o.d] || 0); }).forEach(function (o) {
    applyLive(s, live, o.w < 1 ? addDays(s.startYmd, -1) : weekStart(s, Math.max(o.w, s.week)), o.t || 0);
    var arg = o.a.slice(), m0, r = null, hit = null;
    if (!first) first = o.i;
    if (BY_ID[o.f]) { map.some(function (m) { if (arg[0] >= m[0] && arg[0] < m[1]) { hit = m; return true; } return false; }); if (hit) arg[0] = hit[2] + arg[0] - hit[0]; else if (arg[0] >= first) r = fail('id'); }
    m0 = s.nextId; NOW = o.t || 0;
    if (!r) r = (DRAFT[o.f] || o.f === 'submit' || o.f === 'commit' || o.f === 'undo') && o.w !== s.week ? fail('week') : OPS[o.f].apply(null, [s].concat(arg));
    if (r.ok) { mark(s, o.t || 0); redo++; map.unshift([o.i, o.j, m0]); o.a = arg; o.i = m0; o.j = s.nextId; } else if (o.f !== 'markSeen' && !DRAFT[o.f]) failed++;
    NOW = 0; markDone(s, o.d, o.n);
  });
  applyLive(s, live, todayYmd);
  return { state: s, redo: redo, failed: failed };
}
/** 大人按「開始」時寫的 run：{id, seed, startYmd, need, home, give, invest, want} */
function fromRun(run) { return newState({ run: run.id, seed: run.seed, startYmd: run.startYmd, need: run.need, home: run.home, give: run.give, offer: run.offer, invest: run.invest, want: run.want }); }
/** 把某一筒的金額改成實際數到的（對帳用） */
function adjust(s, bucket, to, note, raw) {
  if (BUCKETS.indexOf(bucket) < 0) return fail('bucket');
  to = Math.floor(+to); if (!(to >= 0) || to > MAX_MONEY) return fail('amount');
  if (bucket === 'invest' && !raw) to = Math.max(to, custody(s));   // 投資中的錢一定在筒裡，不能對成比它少
  var from = jarTotal(s, bucket); if (from === to) return ok();
  setAmt(s, bucket, to); var rec = s.weeks[s.week], bi = bucket === 'need' ? 0 : bucket === 'home' || bucket === 'give' ? 1 : -1;
  if (rec && rec.base && bi >= 0) rec.base[bi] = Math.max(rec.base[bi], bi ? s.buckets.home + s.buckets.give : s.buckets.need);   // 對帳補滿的也算滿，之後花掉不會打亂這次分好的
  return ok({ entry: log(s, { type: 'adjust', bucket: bucket, from: from, to: to, what: String(note || '').slice(0, 30) }) });
}
/** 買了東西的錢（買的時候用掉的）。硬幣都還在投資筒裡 */
function custody(s) { return s.dep.length * RULES.dep.price + s.fund.cost + s.stock.cost; }
/** 下個週六爸媽要另外準備的：到期定存多的，加上還沒選放哪裡的。賣掉賺的要等他送出才知道 */
function nextEarn(s) { var due = s.dep.filter(function (d) { return d.due <= s.week + 1; }).length; return { due: due, win: due * (RULES.dep.back - RULES.dep.price), earn: s.earn }; }

/* ---------- 報表（只給數字，不評分、不比較；規則書九） ---------- */
function sum3(p) { return p.dep + p.fund + p.stock; }
/** 第 w 週的週報（要等下一個週六結完才有） */
function weekReport(s, w) {
  var r = s.weeks[w]; if (!r || !r.closed) return null;
  return { week: w, from: weekStart(s, w), to: addDays(weekStart(s, w), 6), buckets: r.snap, pl: { dep: r.pl.dep, fund: r.pl.fund, stock: r.pl.stock, total: sum3(r.pl) },
    depLeft: r.depLeft, hold: r.hold, payouts: r.payouts, investIn: r.investIn, noAllow: r.noAllow,
    priceFrom: { fund: s.prices.fund[w], stock: s.prices.stock[w] }, priceTo: { fund: s.prices.fund[w + 1], stock: s.prices.stock[w + 1] }, split: { fund: s.split.fund[w + 1] || 1, stock: s.split.stock[w + 1] || 1 } };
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
/** 走勢圖用的價錢：一份變兩份之前的價錢也除以 2，線才不會突然掉下來 */
function priceLine(s, p, a, b) { var out = [], w, i, d; for (w = a; w <= b; w++) { d = 1; for (i = w + 1; i <= b; i++) d *= s.split[p][i] || 1; out.push(s.prices[p][w] / d); } return out; }
function monthReport(s, m) {
  if (m < 1 || m > monthsReady(s)) return null;
  var o = span(s, (m - 1) * RULES.monthWeeks + 1, m * RULES.monthWeeks); o.month = m; return o;
}
function quarterReport(s, q) {
  if (q < 1 || q > quartersReady(s)) return null;
  var first = (q - 1) * RULES.quarterWeeks + 1, last = q * RULES.quarterWeeks, o = span(s, first, last);
  o.quarter = q; o.series = { fund: [], stock: [] };
  o.series.fund = priceLine(s, 'fund', first, last + 1); o.series.stock = priceLine(s, 'stock', first, last + 1);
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
  coinsFor: coinsFor, coinsProblem: coinsProblem, coinsFit: coinsFit, syncBags: syncBags, applyAdjusts: applyAdjusts, applyLive: applyLive, markSeen: markSeen, OPS: Object.keys(OPS), doOp: doOp, replay: replay, setClock: function (f) { CLOCK = f; }, fromRun: fromRun, bagOf: bagOf,
  open: open, pocket: pocket, shown: shown, investParts: investParts, tray: tray, paidOf: paidOf, putSum: putSum, drop: drop, canTakeBack: canTakeBack, takeBack: takeBack, maxCart: maxCart, helpBuy: helpBuy, setCart: setCart, sellInfo: sellInfo, setSell: setSell, winNow: winNow, setKeep: setKeep, maxDream: maxDream, setDream: setDream,
  step: step, outSum: outSum, settleOut: settleOut, loose: loose, hasFixed: hasFixed, commit: commit, unput: unput, endSig: endSig, hand: hand,
  whyNot: whyNot, fillPlan: fillPlan, unsent: unsent, onTable: onTable, preview: preview, submit: submit, putAgain: putAgain, subOf: subOf, treeValue: treeValue, treeNext: treeNext, priceLine: priceLine,
  priceNow: priceNow, held: held, spend: spend, offerOf: offerOf, offerReady: offerReady, giveOffer: giveOffer, upgrade: upgrade,
  addGoal: addGoal, removeGoal: removeGoal, swapGoals: swapGoals, goalProgress: goalProgress, goalRoad: goalRoad, weeksTo: weeksTo, goalDelay: goalDelay, buyGoal: buyGoal,
  canUndo: canUndo, undo: undo, adjust: adjust, custody: custody, jarTotal: jarTotal, sellCost: sellCost, nextEarn: nextEarn, checkState: checkState, MAX_MONEY: MAX_MONEY,
  weekReport: weekReport, closedWeeks: closedWeeks, monthsReady: monthsReady, quartersReady: quartersReady,
  monthReport: monthReport, quarterReport: quarterReport, parentMonths: parentMonths
};
});
