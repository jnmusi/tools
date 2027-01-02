/* 規則引擎測試：node money/tests/engine.test.js */
'use strict';
var E = require('../engine.js'), R = E.RULES;
var pass = 0, failN = 0;
function eq(a, b, msg) { var A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) pass++; else { failN++; console.log('FAIL', msg, '\n  got ', A, '\n  want', B); } }
function okk(c, msg) { eq(!!c, true, msg); }
function mk(o) { o = o || {}; o.seed = o.seed || 'seed-test'; o.startYmd = o.startYmd || '2026-12-26'; return E.newState(o); }

/* 每個筒至少 10 元（規則書 v0.9）：第一個星期就能買一份 */
eq([R.minEach, R.minFull, R.offerPct], [10, 0, 10], '每個筒至少 10 元；都滿了可以全部投資；奉獻一成');
R.steps = false; R.offerPct = 0; R.minFull = 5;   // 前面的情境是沒有奉獻、滿了以後各 5 元時寫的：設定表改成那樣，引擎也要對。奉獻的測試在最後面
(function () {
  var s = E.newState({ seed: 'min10', startYmd: '2026-12-26' }), sy = function (x) { E.applyLive(s, { weeks: {}, adjusts: [] }, E.weekStart(s, x)); }, dr = function (b, L) { L.forEach(function (v) { okk(E.drop(s, b, v).ok, '丟 ' + b + ' ' + v); }); }, jr = function () { return E.BUCKETS.slice(0, 5).map(function (b) { return E.jarTotal(s, b); }); };
  E.advanceTo(s, 1); sy(1); eq([E.pocket(s).spare, E.maxCart(s, 'dep'), E.maxCart(s, 'fund'), E.maxCart(s, 'stock')], [10, 1, 1, 1], '第一個星期，三家店都買得起一份'); okk(E.setCart(s, 'stock', 1).ok, '還沒分就先選一份也可以'); eq(E.setCart(s, 'dep', 1).err, 'cash', '只夠一份');
  dr('home', [5, 5]); eq(E.drop(s, 'home', 1).err, 'order', '分享筒這次 10 元就好'); eq(E.takeBack(s, ['home']).ok, true); eq(E.drop(s, 'home', 10).err, 'small', '有小的硬幣就不用大的'); dr('home', [5]); eq(E.whyNot(s), 'need');
  dr('need', [10, 5]); dr('need', [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]); eq([E.pocket(s).left, E.whyNot(s)], [5, 'order'], '還差 5 元'); dr('need', [5]); eq([E.whyNot(s), E.submit(s).ok, jr()], ['', true, [30, 10, 0, 10, 0]], '第一個星期 30、10、10'); eq([s.stock.units, s.buckets.invest], [1, 0], '買到一份');
  var need = []; for (var w = 2; w <= 6; w++) { E.advanceTo(s, w); sy(w); var g = 0, y; while ((y = E.whyNot(s)) && g++ < 99) { var b = y === 'share' || y === 'order2' ? 'home' : 'need'; if (![10, 5, 1].some(function (v) { return E.drop(s, b, v).ok; })) break; } okk(E.submit(s).ok, '第 ' + w + ' 週送出'); need.push(jr().slice(0, 2)); }
  okk(jr()[0] >= 100 && jr()[1] >= 100, '第六週兩個筒都滿 100：' + jr()); okk(E.checkState(s), '存檔檢查');
  E.advanceTo(s, 7); sy(7); eq([E.pocket(s).min, E.pocket(s).must, E.pocket(s).spare >= 40], [5, 10, true], '兩個筒都滿了：各放 5 元，可以投資 40 元');
  E.spend(s, 'need', 30, 'x'); eq([E.pocket(s).min, E.pocket(s).toNeed], [5, 0], '這個星期中途花掉：這次還是照滿的算'); dr('need', [5]); dr('home', [5]); eq([E.whyNot(s), E.submit(s).ok, s.subs[s.subs.length - 1].jars.invest.amt], ['', true, 40], '送出 5、5、40'); E.advanceTo(s, 8); sy(8); eq([E.pocket(s).min, E.pocket(s).toNeed > 0], [10, true], '下個星期需要筒不到 100：回到各 10 元、先補滿');
  s = E.newState({ seed: 'half', startYmd: '2026-12-26', need: 100, home: 60 }); E.advanceTo(s, 1); sy(1); eq([E.pocket(s).min, E.pocket(s).must], [10, 40], '只有一個滿：還是各 10 元');
  eq([E.coinsProblem({ 10: 3 }), E.coinsProblem({ 5: 5 }), E.coinsProblem({ 10: 2, 5: 1, 1: 5 }), E.coinsProblem({ 50: 1 })], ['', 'small', '', 'split'], '最少要給 30 元'); eq([E.coinsFit(29), E.sumCoins(E.coinsFit(30)), E.sumCoins(E.coinsFit(47))], [null, 30, 47]); for (var a = 30; a < 400; a++) if (E.coinsProblem(E.coinsFit(a), a)) okk(false, '配不出 ' + a);
})();
/* v2.1.5 買東西付出去的硬幣就離開口袋：不再亮著，把別的筒拿回來也不能重複用；少買才回來 */
(function () { var s = E.newState({ seed: 'paid', startYmd: '2026-12-26' }), live = { weeks: {}, adjusts: [] }, c10 = function () { return E.tray(s)[10]; }, all = function () { var p = E.shown(s); return p.bag + p.need + p.share + p.invest + p.want; }, sum = function () { return E.sumCoins(E.tray(s)); };
  E.advanceTo(s, 1); E.applyLive(s, live, '2026-12-26'); [10, 5, 5].forEach(function (v) { okk(E.drop(s, 'need', v).ok); }); [5, 5].forEach(function (v) { okk(E.drop(s, 'home', v).ok); });
  eq(c10(), 1, '買之前還有一顆 10 元'); okk(E.setCart(s, 'stock', 1).ok); eq([c10(), sum(), E.shown(s).bag, E.paidOf(s)[10]], [0, 10, 10, 1], '買了：10 元離開口袋，硬幣和口袋的數字一樣');
  while (E.takeBack(s, ['need']).ok) eq([E.paidOf(s)[10], sum(), all()], [1, E.shown(s).bag, 50], '拿回來：付出去的那顆不變'); eq(c10(), 1, '只回來放進需要筒的那顆');
  okk(E.drop(s, 'need', 10).ok); eq(E.drop(s, 'need', 10).err, 'coin', '付出去的不能再放'); okk(E.setCart(s, 'stock', 0).ok); eq([c10(), E.shown(s).bag], [1, 30], '不買了：10 元回到口袋'); okk(E.setCart(s, 'stock', 1).ok); var t = JSON.parse(JSON.stringify(s)); delete t.draft.paid; eq(E.sumCoins(E.paidOf(t)), 10, '舊版存的草稿也算得出來'); })();
/* v2.1.8 還差幾元才能送出、沒送出的留到下次、桌上應該有的硬幣 */
(function () { var L = { weeks: {}, adjusts: [] }, s = E.newState({ seed: 'plan', startYmd: '2027-01-02' }), to = function (w) { E.advanceTo(s, w); E.applyLive(s, L, E.weekStart(s, w)); }, p; to(1); okk(auto(s).ok); eq([E.unsent(s), E.sumCoins(E.onTable(s))], [{ n: 0, sum: 0 }, 0], '送出了：桌上沒有錢');
  to(2); E.setCart(s, 'dep', 1); D(s, 'need', [10]); D(s, 'home', [5, 5]); eq(E.whyNot(s), 'order', '還有錢沒放完'); var before = JSON.stringify(s); p = E.fillPlan(s, 'need'); eq([p.sum, p.next, JSON.stringify(s) === before], [20, '', true], '再放 20 元就可以送出，算的時候不動到草稿');
  eq(E.sumCoins(E.onTable(s)), 50, '送出以前，真的硬幣都在桌上'); to(3); eq([E.unsent(s), E.shown(s).bag, E.sumCoins(E.onTable(s)), s.draft.cart.dep], [{ n: 1, sum: 50 }, 100, 100, 0], '第二週沒送出：留到第三週，想買的取消'); okk(auto(s).ok); eq(E.unsent(s).n, 0, '一起送出了');
  var bad = [], n = 0; for (var g = 0; g < 60; g++) { s = E.newState({ seed: 'pl' + g, startYmd: '2027-01-02', need: g * 3 % 130, home: g * 7 % 130, invest: g % 4 * 9 }); for (var w = 1; w <= 5; w++) { to(w); E.setCart(s, ['dep', 'fund', 'stock'][(g + w) % 3], (g + w) % 2); for (var i = 0; i < 6 && E.whyNot(s) && E.whyNot(s) !== 'empty'; i++) { var b = /share|order2/.test(E.whyNot(s)) ? 'home' : 'need'; p = E.fillPlan(s, b); p.v.forEach(function (v) { if (!E.drop(s, b, v).ok) bad.push([g, w, v]); }); if (E.whyNot(s) !== p.next) bad.push([g, w, 'next']); } n++; if ((g + w) % 5 && !E.submit(s).ok) bad.push([g, w, E.whyNot(s)]); } } eq(bad.slice(0, 3), [], '照「剩下的都放進來」一定送得出去（' + n + ' 次）'); })();
/* v2.1.5 漲價：照留的錢買不起一份時，可以少放一點剛好買一份；買不到兩份，各筒至少 10 元不變 */
(function () { [11, 13, 15, 19].forEach(function (p) { ['fund', 'stock'].forEach(function (q) { [{ 10: 2, 5: 4, 1: 10 }, { 10: 5 }, { 10: 4, 5: 1, 1: 5 }].forEach(function (c) {
  var mk1 = function () { var s = E.newState({ seed: 'up', startYmd: '2026-12-26' }); E.advanceTo(s, 1); s.prices[q][1] = p; E.applyLive(s, { weeks: { '2026-12-26': { c: c } }, adjusts: [] }, '2026-12-26'); return s; }, s = mk1(), n = 0, h, tag = q + ' ' + p + ' ' + JSON.stringify(c);
  eq([E.maxCart(s, q), E.maxCart(s, 'dep')], [1, 1], '買得起一份 ' + tag); okk(E.setCart(s, q, 1).ok); eq([E.maxCart(s, q), E.maxCart(s, 'dep')], [1, 0], '只多買這一份 ' + tag); okk(auto(s).ok, '送得出去 ' + tag); var j = jars(s); eq([j[0] >= 10, j[1] + j[2] >= 10, j[3] >= p, j.reduce(function (a, b) { return a + b; })], [true, true, true, 50], '各筒 ' + tag + ' ' + j);
  s = mk1(); while (E.whyNot(s) && n++ < 60) { var b = /share|order2/.test(E.whyNot(s)) ? 'home' : 'need'; if (![5, 1, 10].some(function (v) { return E.drop(s, b, v).ok; })) break; }
  eq(E.maxCart(s, q), 0, '先放完就買不起 ' + tag); h = E.helpBuy(s, q); okk(h && h.b === 'need', '找得到要拿回幾元 ' + tag); for (n = 0; h && n < h.n; n++) okk(E.takeBack(s, ['need']).ok); okk(E.setCart(s, q, 1).ok, '拿回來就買得起 ' + tag); okk(auto(s).ok, '拿回來再買也送得出去 ' + tag); }); }); }); })();
/* 一個筒滿了、另一個還沒：先去店裡買滿，再照提示放錢，一定送得出去 */
(function () { var n = 0, bad = []; [5, 10].forEach(function (m) { R.minEach = m; for (var a = 0; a <= 130; a += 5) for (var b = 0; b <= 130; b += 5) for (var i = 0; i < 3; i++) for (var p = 0; p < 3; p++) {
  var s = E.newState({ seed: 'must', startYmd: '2026-12-26', need: a, home: b, invest: i * 25 }), q = ['dep', 'fund', 'stock'][p], g = 0, w; E.applyLive(s, { weeks: {}, adjusts: [] }, '2026-12-26'); E.setCart(s, q, E.maxCart(s, q)); n++;
  while ((w = E.whyNot(s)) && g++ < 200) { var k = w === 'share' || w === 'order2' ? 'home' : 'need'; if (![10, 5, 1].some(function (v) { return E.drop(s, k, v).ok; })) break; } if (!E.submit(s).ok) bad.push([m, a, b, q, w]); } });
  eq(bad.slice(0, 3), [], '買滿再分錢都送得出去（' + n + ' 種，卡住 ' + bad.length + '）'); R.minEach = 10; })();
/* 任何一組硬幣：先買滿，再用任何順序照提示放錢，每一步都至少有一顆放得進去，最後送得出去 */
(function () { var bad = [], n = 0, q = 1, rnd = function (k) { q = (q * 1103515245 + 12345) & 0x7fffffff; return Math.floor(q / 0x7fffffff * k); };
  [{ 10: 5 }, { 10: 3 }, { 10: 4 }, { 10: 3, 5: 1 }, { 10: 4, 5: 1, 1: 5 }, { 10: 4, 5: 2 }, { 10: 2, 5: 4, 1: 10 }, { 50: 1, 10: 5 }, { 50: 3 }].forEach(function (c) { if (E.coinsProblem(c)) bad.push(['不能存', c]); for (var g = 0; g < 400; g++) {
    var s = E.newState({ seed: 'c' + g, startYmd: '2026-12-26', need: [100, 101, 130, 99, 60, 0][rnd(6)], home: rnd(120), give: rnd(120), invest: rnd(3) ? 0 : rnd(60) }), W = { '2026-12-26': { c: c } }, k = 0, w; E.applyLive(s, { weeks: W, adjusts: [] }, '2026-12-26'); s.prices.fund[1] = 5 + rnd(14); s.prices.stock[1] = 3 + rnd(16);
    ['dep', 'fund', 'stock'].sort(function () { return rnd(2) - .5; }).forEach(function (p) { if (rnd(3)) E.setCart(s, p, E.maxCart(s, p)); }); n++;
    while ((w = E.whyNot(s)) && k++ < 300) { var b = w === 'share' || w === 'order2' ? 'home' : 'need', o = [50, 10, 5, 1].sort(function () { return rnd(2) - .5; }); if (!o.some(function (v) { return E.drop(s, b, v).ok; })) break; }
    if (!E.submit(s).ok) bad.push([JSON.stringify(c), w, JSON.stringify(s.buckets)]); } });
  eq(bad.slice(0, 5), [], '先買滿再放：' + n + ' 局，卡住 ' + bad.length);
  /* 好幾週一起分、小的硬幣先放：分享筒不會三種硬幣都不收 */
  var stuck = [], n2 = 0; for (var g2 = 0; g2 < 2400; g2++) { var weeksN = 1 + rnd(3), big = rnd(4) ? null : E.coinsFit(60 + rnd(440)), s2 = E.newState({ seed: 'w' + g2, startYmd: '2026-12-26', need: rnd(130), home: rnd(130), invest: rnd(2) * rnd(80) }), day = E.weekStart(s2, weeksN), W2 = {}, k2 = 0, w2, ord = rnd(3); if (big) W2[day] = { c: big };
    E.applyLive(s2, { weeks: W2, adjusts: [] }, day); E.markSeen(s2, weeksN); var q2 = ['dep', 'fund', 'stock'][rnd(3)]; E.setCart(s2, q2, E.maxCart(s2, q2)); n2++;
    while ((w2 = E.whyNot(s2)) && k2++ < 900) { var b2 = w2 === 'share' || w2 === 'order2' ? 'home' : 'need', o2 = ord === 0 ? [1, 5, 10, 50] : ord === 1 ? [50, 10, 5, 1] : [1, 5, 10, 50].sort(function () { return rnd(2) - .5; }); if (!o2.some(function (v) { return E.drop(s2, b2, v).ok; })) break; }
    if (!E.submit(s2).ok) stuck.push([weeksN, big, w2, JSON.stringify(s2.buckets)]); }
  eq(stuck.slice(0, 3), [], '好幾週一起、小的先放：' + n2 + ' 局，卡住 ' + stuck.length);
  var t = E.newState({ seed: 'adj', startYmd: '2026-12-26', need: 99, home: 100 }); E.applyLive(t, { weeks: {}, adjusts: [] }, '2026-12-26'); E.adjust(t, 'need', 100); eq(E.pocket(t).min, 5, '對帳補到 100：算滿'); E.drop(t, 'need', 5); E.drop(t, 'home', 5); E.setCart(t, 'dep', 4); okk(E.spend(t, 'need', 1, 'x').ok); eq([E.whyNot(t), E.submit(t).ok], ['', true], '之後花 1 元，還是送得出去');
})();
R.minEach = 5;   // 下面的情境是照 5 元寫的：規則表改成別的數字，引擎也要對

/* 日期與週次 */
okk(E.isSaturday('2026-12-26'), '12/26 是週六');
eq(E.nextSaturday('2026-12-24'), '2026-12-26', '週四的下一個週六');
eq(E.nextSaturday('2026-12-26'), '2026-12-26', '週六當天');
var s = mk();
eq(E.weekOf(s, '2026-12-25'), 0, '開始前');
eq(E.weekOf(s, '2026-12-26'), 1, '第一個週六');
eq(E.weekOf(s, '2027-01-01'), 1, '第一週的週五');
eq(E.weekOf(s, '2027-01-02'), 2, '第二個週六');
eq(E.weekStart(s, 5), '2027-01-23', '第 5 週開始日（第一次月報）');
eq(E.weekStart(s, 14), '2027-03-27', '第 14 週開始日（第一次季報）');

/* 機率表加起來 100、照表抽 */
['fund', 'stock'].forEach(function (p) { eq(R[p].moves.reduce(function (a, m) { return a + m[1]; }, 0), 100, p + ' 機率合計'); });
eq(E.drawMove(R.stock.moves, 0), 4, '股票 r=0'); eq(E.drawMove(R.stock.moves, 0.1499), 4, '股票 r<0.15');
eq(E.drawMove(R.stock.moves, 0.15), 2, '股票 r=0.15'); eq(E.drawMove(R.stock.moves, 0.2999), 2, 'r<0.30');
eq(E.drawMove(R.stock.moves, 0.30), 1, 'r=0.30'); eq(E.drawMove(R.stock.moves, 0.45), 0, 'r=0.45');
eq(E.drawMove(R.stock.moves, 0.55), -1, 'r=0.55'); eq(E.drawMove(R.stock.moves, 0.65), -2, 'r=0.65');
eq(E.drawMove(R.stock.moves, 0.80), -4, 'r=0.80'); eq(E.drawMove(R.stock.moves, 0.99999), -4, 'r→1');
eq([Math.max.apply(0, R.stock.moves.map(function (m) { return m[0]; })), Math.min.apply(0, R.stock.moves.map(function (m) { return m[0]; }))], [4, -4], '股票漲跌一樣大');
eq(E.drawMove(R.fund.moves, 0.5499), 1, '基金 r<0.55'); eq(E.drawMove(R.fund.moves, 0.55), 0, '基金 r=0.55'); eq(E.drawMove(R.fund.moves, 0.8), -1, '基金 r=0.8');

/* 亂數夠均勻、同種子可重現 */
(function () {
  var N = 400000, cnt = {}, i, m, r;
  for (i = 0; i < N; i++) { m = E.drawMove(R.stock.moves, E.rand01('s' + (i % 997), 'stock', i)); cnt[m] = (cnt[m] || 0) + 1; }
  R.stock.moves.forEach(function (mv) { var p = cnt[mv[0]] / N * 100; okk(Math.abs(p - mv[1]) < 0.35, '股票 ' + mv[0] + ' 元比例 ' + p.toFixed(2) + '% 應近 ' + mv[1] + '%'); });
  cnt = {};
  for (i = 0; i < N; i++) { m = E.drawMove(R.fund.moves, E.rand01('seedX', 'fund', i)); cnt[m] = (cnt[m] || 0) + 1; }
  R.fund.moves.forEach(function (mv) { var p = cnt[mv[0]] / N * 100; okk(Math.abs(p - mv[1]) < 0.35, '基金 ' + mv[0] + ' 元比例 ' + p.toFixed(2) + '% 應近 ' + mv[1] + '%'); });
  eq(E.rand01('a', 'fund', 7), E.rand01('a', 'fund', 7), '可重現');
  okk(E.rand01('a', 'fund', 7) !== E.rand01('a', 'stock', 7), '兩樣商品各抽各的');
  // 連續週之間沒有明顯相關
  var up = 0, upup = 0, prev = false;
  for (i = 1; i < 200000; i++) { r = E.rand01('corr', 'stock', i) < 0.55; if (prev) { up++; if (r) upup++; } prev = r; }
  okk(Math.abs(upup / up - 0.55) < 0.01, '連兩週上漲的條件機率 ' + (upup / up).toFixed(4));
})();

/* 價錢：最低價、一份變兩份 */
function seedFor(p, w, move) { for (var i = 0; i < 9999; i++) if (E.drawMove(R[p].moves, E.rand01('f' + i, p, w)) === move) return 'f' + i; }
eq(E.nextPrice('fund', 19, seedFor('fund', 1, 1), 1), { price: 10, times: 2 }, '基金 19 漲 1 元＝20：變兩份 10 元');
eq(E.nextPrice('stock', 18, seedFor('stock', 1, 4), 1), { price: 11, times: 2 }, '股票 18 漲 4 元＝22：變兩份 11 元');
eq(E.nextPrice('stock', 17, seedFor('stock', 1, 4), 1), { price: 21, times: 1 }, '21 是單數，先不變');
eq(E.nextPrice('stock', 4, seedFor('stock', 1, -4), 1), { price: 3, times: 1 }, '股票最低 3 元'); eq(E.nextPrice('fund', 5, seedFor('fund', 1, -1), 1), { price: 5, times: 1 }, '基金最低 5 元');
(function () { ['fund', 'stock'].forEach(function (p) { var i, x = 10, okp = true, n = 0; for (i = 0; i < 20000; i++) { var r = E.nextPrice(p, x, 'lim', i); x = r.price; if (r.times > 1) n++; if (x < R[p].min || x > 40 || x % 1 || (x >= 20 && x % 2 === 0)) okp = false; } okk(okp && n > 100, p + ' 兩萬週：整數、不低於最低價、到 20 的雙數一定變兩份（' + n + ' 次）'); }); })();

/* 小工具 */
function sync(s, w) { E.applyLive(s, { weeks: w || {}, adjusts: [] }, E.weekStart(s, s.week)); }
function wk(o, w) { var s = mk(o); E.advanceTo(s, w || 1); sync(s); return s; }
function D(s, b, list) { list.forEach(function (v) { okk(E.drop(s, b, v).ok, '丟 ' + b + ' ' + v); }); }
/** 用最省事的放法送出：先需要、再分享，剩下的投資 */
function auto(s) { var g = 0, w; while ((w = E.whyNot(s)) && g++ < 400) { var bk = w === 'offer' ? 'offer' : w === 'share' || w === 'order2' ? 'home' : 'need', c = E.tray(s), vs = (bk === 'home' ? [5, 1, 10, 50] : [10, 5, 1, 50]).filter(function (v) { return c[v]; }), done = false; for (var i = 0; i < vs.length && !done; i++) done = E.drop(s, bk, vs[i]).ok; if (!done) return { ok: false, err: 'stuck ' + w }; } return E.submit(s); }
function jars(s) { return E.BUCKETS.slice(0, s.buckets.offer || R.offerPct ? 6 : 5).map(function (b) { return E.jarTotal(s, b); }); }

/* 第一週：順序 */
s = wk(); eq([E.pocket(s).all, E.pocket(s).left, E.pocket(s).spare, E.whyNot(s)], [50, 50, 5, 'need'], '口袋 50 元，這次最多投資 5 元');
eq(E.drop(s, 'invest', 5).err, 'bucket', '投資不用丟硬幣'); eq(E.drop(s, 'want', 5).err, 'bucket', '想要筒不收零用錢'); eq(E.drop(s, 'need', 50).err, 'coin', '口袋裡沒有的不能丟');
D(s, 'need', [10, 10]); eq(jars(s), [0, 0, 0, 0, 0], '還沒送出，筒裡的錢完全不動'); eq(E.whyNot(s), 'share', '分享筒還沒放');
D(s, 'give', [5]); eq(E.drop(s, 'home', 5).err, 'order', '需要筒還沒到 100 元，分享筒先放 5 元就好'); eq(E.whyNot(s), 'order', '還有錢要先放需要筒');
D(s, 'need', [5, 5]); D(s, 'need', [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]); eq([E.whyNot(s), E.pocket(s).left], ['', 5], '剩 5 元投資，可以送出'); eq(E.drop(s, 'need', 5).err, 'min', '最後 5 元要留給投資');
eq(E.takeBack(s, ['need']), { ok: true, v: 1, b: 'need' }, '拿回最後一顆'); eq(E.whyNot(s), 'order', '又不能送了'); D(s, 'need', [1]);
var pv = E.preview(s); eq(jars(s), [0, 0, 0, 0, 0], '看清單不會動到帳'); var rs = E.submit(s); okk(rs.ok, '送出'); eq(jars(s), [40, 0, 5, 5, 0], '送出後四個筒');
delete pv.t; var pr = JSON.parse(JSON.stringify(rs.sub)); delete pr.t; eq(pv, pr, '清單跟送出後的帳一樣'); eq(rs.sub.jars.need, { amt: 40, c: { 50: 0, 10: 2, 5: 2, 1: 10 }, sum: 40 }, '需要筒放哪幾顆');
okk(E.checkState(s), '存檔檢查'); eq([E.submit(s).err, E.drop(s, 'need', 1).err, E.setCart(s, 'dep', 1).err], ['closed', 'closed', 'closed'], '一個星期只送一次'); eq(E.canUndo(s, s.ledger[0].id), false, '送出後不能復原');
/* 第二週：投資筒有 5 元等著，加 5 元可以買一份 */
E.advanceTo(s, 2); sync(s); eq([E.pocket(s).left, E.pocket(s).spare, E.maxCart(s, 'dep')], [55, 10, 1], '第二週可以買一份'); okk(E.setCart(s, 'dep', 1).ok, '選一份定存'); eq(E.pocket(s).left, 45, '口袋剩 45'); eq(E.setCart(s, 'dep', 2).err, 'cash', '兩份不夠');
eq(E.setCart(s, 'fund', 1).err, 'cash', '錢已經拿去買定存了'); okk(auto(s).ok, '送出'); eq([jars(s), s.buckets.invest, s.dep.length, E.custody(s)], [[80, 5, 5, 10, 0], 0, 1, 10], '買了，錢還在投資筒裡');
/* 需要筒滿了換分享筒 */
E.advanceTo(s, 3); sync(s); okk(auto(s).ok, '第三週'); eq(jars(s), [100, 30, 5, 15, 0], '需要筒 100，剩的放分享'); E.advanceTo(s, 4); sync(s); okk(auto(s).ok); E.advanceTo(s, 5); sync(s); okk(auto(s).ok);
okk(jars(s)[0] >= 100 && jars(s)[1] + jars(s)[2] >= 90, '第五週兩個筒差不多都到 100：' + jars(s)); E.advanceTo(s, 6); sync(s); eq(E.pocket(s).spare >= 40, true, '之後每週可以投資 40 元');

/* 定存到期：賺的由他選 */
s = wk({ need: 100, home: 100, invest: 30 }); okk(E.setCart(s, 'dep', 3).ok); D(s, 'need', [5]); D(s, 'home', [5]); okk(E.submit(s).ok, '買 3 份'); E.advanceTo(s, 4); sync(s); eq(s.dep.length, 3, '第 4 週還沒到期'); eq(E.setSell(s, 'dep', 1).err, 'prod', '定存不能先拿'); eq(E.nextEarn(s), { due: 3, win: 3, earn: 0 }, '下週到期多 3 元');
E.advanceTo(s, 5); sync(s); eq([s.dep.length, s.earn, jars(s)[3], s.buckets.want, E.weekReport(s, 4).pl.dep], [0, 3, 70, 0, 3], '到期：本金一直在筒裡，賺的 3 元等他選'); eq(E.setKeep(s, 4).err, 'win', '不能超過賺的'); okk(E.setKeep(s, 2).ok, '種回去 2 元');
var j0 = jars(s), al = E.pocket(s).all; D(s, 'need', [5]); D(s, 'home', [5]); rs = E.submit(s); eq([jars(s)[4], jars(s)[3] - j0[3], s.earn], [1, al - 10 + 2, 0], '1 元進想要筒，2 元留投資'); eq([rs.sub.win, rs.sub.keep], [3, 2], '記在清單上'); okk(E.checkState(s));

/* 賣：當場算 */
function own(p, units, cost, price, o) { var t = wk(Object.assign({ need: 100, home: 100, invest: cost }, o || {})); t.buckets.invest -= cost; t[p] = { units: units, cost: cost }; t.prices[p][1] = price; okk(E.checkState(t), '設好情境'); return t; }
var t = own('stock', 2, 20, 13); okk(E.setSell(t, 'stock', 2).ok); eq([E.winNow(t), E.pocket(t).left], [6, 70], '賣 2 份：本金 20 進口袋，賺 6'); eq(E.setCart(t, 'stock', 1).err, 'cash', '同一樣不能又賣又買'); okk(E.setCart(t, 'dep', 2).ok, '用賣掉的錢買定存'); eq(E.drop(t, 'need', 10).err, 'coin', '兩顆 10 元已經付出去了'); D(t, 'need', [5, 5]); D(t, 'home', [5]);
rs = E.submit(t); eq([jars(t), t.dep.length, t.stock, rs.sub.win, rs.sub.lose, t.weeks[1].extra], [[110, 105, 0, 55, 6], 2, { units: 0, cost: 0 }, 6, 0, 6], '賺 6 元進想要筒');
t = own('stock', 2, 20, 7); okk(E.setSell(t, 'stock', 2).ok); eq([E.winNow(t), E.pocket(t).left], [0, 64], '賠的：口袋只多 14'); D(t, 'need', [5]); D(t, 'home', [5]); rs = E.submit(t); eq([jars(t)[3], rs.sub.lose, t.weeks[1].extra, jars(t)[4]], [14 + 40, 6, -6, 0], '賠 6 元從投資筒還給爸媽，其他筒不動'); okk(E.checkState(t));
t = own('stock', 3, 34, 16); eq(E.sellInfo(t, 'stock', 1).cost, 11, '賣 1 份分到成本 11（34/3 四捨五入）'); eq(E.setSell(t, 'stock', 4).err, 'units', '不能賣超過手上的');
okk(E.setSell(t, 'stock', 1).ok && E.setKeep(t, 5).ok); okk(E.setSell(t, 'stock', 0).ok, '不賣了'); eq([t.draft.keep, E.winNow(t)], [0, 0], '賺的也跟著歸零');
t = own('fund', 2, 20, 15); E.setSell(t, 'fund', 2); E.setCart(t, 'dep', 5); eq(t.draft.cart.dep, 5, '賣掉的錢拿去買'); eq(E.setSell(t, 'fund', 0).err, 'cart', '已經拿去買別的，要先少買才能不賣');
/* 股票最多 500 元 */
t = wk({ need: 100, home: 100, invest: 900 }); eq([E.maxCart(t, 'stock'), E.maxCart(t, 'fund')], [50, 94], '股票最多買到 500 元'); t.prices.stock[1] = 13; eq(E.maxCart(t, 'stock'), 38, '一份 13 元：38 份'); eq(E.setCart(t, 'stock', 39).err, 'cash');
/* 一份變兩份：錢沒有變多，只有漲的部分 */
t = own('fund', 3, 45, 19); t.seed = seedFor('fund', 2, 1); auto(t); E.advanceTo(t, 2); eq([t.prices.fund[2], t.fund.units, t.fund.cost, t.weeks[1].pl.fund, t.split.fund[2]], [10, 6, 45, 3, 2], '3 份 19 元 → 6 份 10 元，賺 3 元'); eq(E.priceLine(t, 'fund', 1, 2), [9.5, 10], '走勢圖不會突然掉下來');

/* 圓夢：從投資筒拿錢 */
t = own('fund', 2, 20, 12, { invest: 50 }); eq([t.buckets.invest, E.maxDream(t)], [30, 0], '還沒買過東西的錢不能搬去想要筒'); t.back = 30; eq(E.maxDream(t), 30, '買過、拿回來的可以'); okk(E.setDream(t, 30).ok); eq(E.treeNext(t), 54 - 30 + 50, '樹會變多少（還沒分的 50 元先算投資）'); D(t, 'need', [5]); D(t, 'home', [5]); rs = E.submit(t); eq([jars(t)[4], jars(t)[3], rs.sub.dream], [30, 60, 30], '30 元搬到想要筒'); okk(E.checkState(t));
/* v2.3.0 目標路：路牌、位置、晚幾個星期 */
(function () {
  var pct = R.offerPct, mf = R.minFull; R.offerPct = 10; R.minFull = 0;
  var mkr = function (o, g) { o.seed = 'road'; o.startYmd = '2026-12-26'; var s = E.newState(o); s.back = o.invest || 0; E.advanceTo(s, 1); E.applyLive(s, { weeks: {}, adjusts: [] }, '2026-12-26'); (g || []).forEach(function (x) { okk(E.addGoal(s, { name: x[0], price: x[1] }).ok); }); return s; }, st = function (s) { return E.goalRoad(s).stops.map(function (x) { return [x.name, x.at, x.far]; }); }, s, r;
  eq(st(mkr({})), [['陀螺', 800, true]], '沒有目標：只有遠方的'); eq(st(mkr({ invest: 800 })), [['對戰組', 2000, true]], '走到 800 就換 2000'); eq(st(mkr({ invest: 2500 })), [['對戰組', 2000, true]], '都走過了還是留著');
  eq(st(mkr({}, [['書', 80]])), [['書', 80, false], ['陀螺', 880, true]]); eq(st(mkr({}, [['書', 80], ['陀螺', 700]])), [['書', 80, false], ['陀螺', 780, false], ['對戰組', 2780, true]], '名字一樣就不重複'); eq(st(mkr({}, [['車', 3000]])), [['車', 3000, false]], '他的目標更貴：沒有遠方的');
  s = mkr({ need: 110, give: 100, invest: 150, want: 20 }, [['書', 80]]); r = E.goalRoad(s); eq([r.want, r.invest, r.all], [20, 150, 170]); okk(E.setDream(s, 60).ok); r = E.goalRoad(s); eq([r.want, r.invest, r.all], [80, 90, 170], '搬錢：位置不動'); eq([E.goalDelay(s, 60).buy, E.goalDelay(s, 59).buy, E.goalDelay(s, 59).name], [true, false, '書'], '草稿裡已經搬的不會算兩次');
  eq([E.weeksTo(s, 250, 800), E.weeksTo(s, 150, 800), E.weeksTo(s, 250, 2000), E.weeksTo(s, 150, 2000)], [13, 15, 39, 42], '兩個筒都滿：每星期 45 元'); eq(E.weeksTo(mkr({}), 0, 70), 7, '從頭開始：第 7 個星期才有 70 元以上'); eq(E.weeksTo(s, 800, 800), 0);
  s = mkr({ need: 100, give: 100, invest: 900, want: 0 }, [['書', 80], ['大積木', 700]]); eq([E.goalDelay(s, 80).enough, E.goalDelay(s, 80).weeks], [true, 0], '買了還是夠'); s = mkr({ need: 100, give: 100, invest: 300, want: 0 }); var last = 0, okm = true; for (var n = 1; n <= 300; n++) { var w = E.goalDelay(s, n).weeks; if (w < last) okm = false; last = w; } okk(okm && last === 6, '拿越多晚越久：' + last); eq(E.goalDelay(mkr({ invest: 3000 }, [['車', 2500]]), 2500), null, '沒有下一個目標');
  R.offerPct = pct; R.minFull = mf;
})();
/* v2.2.0 投資筒的錢要先買一樣，賣掉或到期拿回來才能搬去想要筒；買剩的留在投資筒等下次 */
(function () {
  var L = { weeks: {}, adjusts: [] }, to = function (s, w) { E.advanceTo(s, w); E.applyLive(s, L, E.weekStart(s, w)); }, go = function (s) { okk(auto(s).ok, '送出'); okk(E.checkState(s) && (s.back || 0) <= s.buckets.invest, '拿回來的不會比投資筒多'); };
  var s = mk({ seed: 'nobuy', need: 100, home: 100 }), w; for (w = 1; w <= 8; w++) { to(s, w); eq([E.maxDream(s), E.setDream(s, 1).err], [0, 'cash'], '一直沒買：第 ' + w + ' 週還是不能搬'); go(s); } okk(s.buckets.invest > 200, '錢都留在投資筒 ' + s.buckets.invest);
  s = mk({ seed: 'dep4', need: 100, home: 100 }); to(s, 1); okk(E.setCart(s, 'dep', 2).ok); go(s); for (w = 2; w <= 4; w++) { to(s, w); eq(E.maxDream(s), 0, '定存還沒到期'); go(s); } to(s, 5); eq([s.back, s.earn, E.maxDream(s)], [20, 2, 20], '到期：本金 20 元可以搬，賺的 2 元另外選'); okk(E.setDream(s, 20).ok); eq(E.setDream(s, 21).err, 'cash'); go(s); eq([s.buckets.want, s.back], [22, 0], '本金連同賺的都進想要筒');
  s = mk({ seed: 'st', need: 100, home: 100 }); to(s, 1); okk(E.setCart(s, 'stock', 1).ok); go(s); var idle = s.buckets.invest; to(s, 2); s.prices.stock[2] = 6; okk(E.setSell(s, 'stock', 1).ok); eq([E.sellInfo(s, 'stock', 1).lose, E.maxDream(s)], [4, 6], '10 元買、6 元賣：可以搬 6 元'); okk(E.setDream(s, 6).ok); eq(E.setSell(s, 'stock', 0).ok, false, '要搬的錢還沒退回去，不能改成不賣'); go(s); eq([s.buckets.want, s.back, s.buckets.invest >= idle], [6, 0, true], '搬 6 元，沒買過的還在');
  s = mk({ seed: 'mix', need: 100, home: 100, invest: 30 }); s.back = 20; to(s, 1); okk(E.setCart(s, 'dep', 5).ok); go(s); eq([s.back, s.buckets.invest], [20, 20], '買東西先用還沒買過的'); s = mk({ seed: 'keep', need: 100, home: 100 }); s.earn = 5; to(s, 1); okk(E.setKeep(s, 5).ok); go(s); eq(s.back, 5, '賺了種回去的，之後可以搬');
  s = mk({ seed: 'old', need: 100, home: 100, invest: 40 }); delete s.back; okk(E.checkState(s), '以前的存檔也讀得到'); to(s, 1); eq(E.maxDream(s), 0); go(s);
  R.minEach = 10; s = mk({ seed: 'left4' }); to(s, 1); go(s); to(s, 2); s.prices.stock[2] = 6; okk(E.setCart(s, 'stock', 1).ok); go(s); eq(s.subs[s.subs.length - 1].idle, 14, '買 6 元股票：剩的 4 元加上第一週的 10 元，留在投資筒'); R.minEach = 5;
})();
/* 投資筒等下次的錢可以搬去需要筒，但要留 5 元 */
t = wk({ need: 20, home: 100, invest: 30 }); D(t, 'home', [5]); D(t, 'need', [10, 10, 5, 5, 5]); D(t, 'need', [1, 1, 1, 1, 1]); eq(E.whyNot(t), '', '零用錢留 5 元'); D(t, 'need', [10, 10, 10]); eq([E.pocket(t).left, E.whyNot(t)], [5, ''], '投資筒的 30 元也搬走'); eq(E.drop(t, 'need', 1).err, 'min'); rs = E.submit(t); eq([jars(t), rs.sub.moved, rs.sub.jars.invest.amt], [[90, 105, 0, 5, 0], 30, -25], '送出'); okk(E.checkState(t));

/* 送出前從需要筒拿錢出來用：分好的、要買的都還在 */
t = wk({ need: 100, home: 100, invest: 30 }); D(t, 'need', [5]); D(t, 'home', [5]); okk(E.setCart(t, 'dep', 7).ok); okk(E.spend(t, 'need', 35, '文具').ok); sync(t); eq([t.draft.cart.dep, t.draft.put.length, E.whyNot(t)], [7, 2, ''], '草稿不會消失'); okk(E.submit(t).ok); eq([jars(t)[0], t.dep.length], [70, 7]);
t = wk({ need: 0 }); E.applyLive(t, { weeks: { '2026-12-26': { c: { 50: 1, 10: 2, 5: 4, 1: 10 } } }, adjusts: [] }, '2026-12-26'); eq([E.drop(t, 'home', 50).err, E.drop(t, 'home', 10).err, E.drop(t, 'home', 5).ok], ['small', 'small', true], '需要筒還沒滿：分享筒有小的硬幣就不能先放大的');

/* 樹長滿 */
t = wk({ need: 100, home: 100, invest: 2000 }); D(t, 'need', [5]); D(t, 'home', [5]); rs = E.submit(t); eq([jars(t)[3], jars(t)[4], rs.sub.harvest], [2000, 40, 40], '超過 2000 的放進想要筒');
t = own('fund', 120, 1500, 18); D(t, 'need', [5]); D(t, 'home', [5]); rs = E.submit(t); okk(E.treeValue(t) <= 2000 + 18 && E.treeValue(t) > 1900 && E.checkState(t), '沒有零錢時賣幾份：剩 ' + E.treeValue(t)); eq(jars(t)[4], rs.sub.harvest - rs.sub.lose, '賣到的錢都在想要筒'); eq(t.weeks[1].extra, rs.sub.win - rs.sub.lose);

t = wk({ need: 100, home: 100, invest: 1990 }); eq([E.maxCart(t, 'dep'), E.pocket(t).buy], [200, 2000], '最多買到 2000 元'); okk(E.setCart(t, 'dep', 200).ok); eq([E.maxCart(t, 'fund'), E.pocket(t).buy], [0, 0], '滿了就不能再買'); okk(auto(t).ok); eq([E.treeValue(t), jars(t)[4]], [2000, 30], '買不了的放進想要筒');
t = mk({ seed: 'cap', need: 100, home: 100 }); for (var cw = 1; cw <= 110; cw++) { E.advanceTo(t, cw); sync(t); E.setKeep(t, E.winNow(t)); E.setCart(t, 'dep', E.maxCart(t, 'dep')); if (!auto(t).ok) okk(false, '送不出去 ' + cw); if (E.treeValue(t) > 2000) okk(false, '全部定存超過上限 ' + cw); } eq(E.parentMonths(t).slice(-2)[0].extra, 200, '全部定存長滿以後，每 4 週剛好賺 200 元');

/* 四種硬幣、大人填的 */
eq(E.coinsProblem({ 50: 1 }), 'split', '一顆 50 元分不出三個筒'); eq(E.coinsProblem({ 10: 4, 5: 1 }, 50), 'sum', '不是 50 元'); eq(E.coinsProblem({ 10: 5 }), '', '五顆 10 元可以'); eq(E.coinsProblem({ 10: 1, 5: 1, 1: 35 }), '', '零錢可以');
eq(E.splitOk({ 10: 1, 1: 9 }, [5, 5, 5]), false); eq(E.splitOk({ 5: 2, 1: 5 }, [5, 5, 5]), true);
var L2 = { '2026-12-26': { c: { 10: 5 } }, '2027-01-09': { skip: true } };
t = mk(); E.advanceTo(t, 4); E.syncBags(t, L2); eq(t.bags.map(function (b) { return b.week; }), [1, 2, 4], '第 3 週不給，其他照發'); eq([t.bags[1].c[10], t.bags[2].c[10], t.weeks[3].noAllow], [5, 5, true], '沿用最近一次的 50 元'); eq(E.pocket(t).all, 150, '沒送出的都在口袋裡，一起分'); okk(auto(t).ok, '一次送出'); eq(E.jarTotal(t, 'need') + E.jarTotal(t, 'home') + E.jarTotal(t, 'invest'), 150); eq([t.weeks[1].paid, t.weeks[2].paid, t.weeks[4].paid, !!t.weeks[3].paid], [true, true, true, false]);
/* 大人事後改 */
var DAY = '2026-12-26', LV = function (x, a) { var w = {}; if (x) w[DAY] = x; return { weeks: w, adjusts: a || [] }; };
t = wk(); D(t, 'need', [10]); E.applyLive(t, LV({ c: { 10: 3, 5: 4 } }), DAY); eq([E.pocket(t).left, t.draft.put.length], [40, 1], '換了一組，合得起來：他分的還在'); E.applyLive(t, LV({ c: { 5: 10 } }), DAY); eq([E.pocket(t).left, t.draft.put.length, t.reset], [50, 0, 1], '合不起來：重新分');
D(t, 'need', [5]); E.applyLive(t, LV({ skip: true }), DAY); eq([t.bags.length, t.weeks[1].noAllow, E.whyNot(t)], [0, true, 'empty'], '改成不給'); E.applyLive(t, LV(), DAY); eq([E.pocket(t).all, t.weeks[1].noAllow], [50, false], '改回要給'); auto(t); E.applyLive(t, LV({ skip: true }), DAY); eq([jars(t)[0], t.weeks[1].given], [40, 50], '送出過就不再動');
/* 不給零用錢也可以賣 */
t = own('stock', 2, 20, 12); E.applyLive(t, LV({ skip: true }), DAY); eq(E.pocket(t).left, 0); okk(E.setSell(t, 'stock', 1).ok); eq(E.whyNot(t), ''); rs = E.submit(t); eq([jars(t)[4], t.stock.units, rs.sub.allow], [2, 1, 0], '賣一份賺 2 元');

R.minEach = 10;
/* 設定表 */
var KV = { allowance: '50', min_each: '10', min_full: '5', need_line: '100', max_goals: '2', tree_max: '2000', stock_most: '500', solo_limit: '100', split_at: '20', dep_price: '10', dep_back: '11', dep_weeks: '4', fund_start: '10', fund_min: '5', stock_start: '10', stock_min: '3', month_weeks: '4', quarter_weeks: '13', budget_month: '200', coins_default: '10x2 5x4 1x10', dep_cap: '20', fund_max: '20' };
var MV = [['fund', 1, 55], ['fund', 0, 25], ['fund', -1, 20], ['stock', 4, 15], ['stock', 2, 15], ['stock', 1, 15], ['stock', 0, 10], ['stock', -1, 10], ['stock', -2, 15], ['stock', -4, 20]].map(function (x) { return { prod: x[0], move: String(x[1]), pct: String(x[2]) }; });
var before = JSON.stringify(R); E.setRules(KV, MV); eq(JSON.stringify(R), before, '設定表的數字＝規則書的數字');
function bad(o, mv, msg) { var kv = Object.assign({}, KV, o), er = ''; try { E.setRules(kv, mv || MV); } catch (e) { er = e.name; } eq(er, 'RulesError', msg); eq(JSON.stringify(R), before, msg + '：規則不變'); }
bad({ allowance: '' }, null, '漏填'); bad({ min_full: '' }, null, '漏填 min_full'); bad({ min_full: '11' }, null, 'min_full 比 min_each 大'); bad({ tree_max: '2.5' }, null, '不是整數'); bad({ split_at: '9' }, null, '變兩份的價錢太低'); bad({ coins_default: '50x1' }, null, '預設硬幣分不出三筒'); bad({}, MV.slice(1), '百分比不是 100');

E.RULES.minEach = 5;   // 以下照 5 元寫的情境；亂按的兩段 5 元、10 元各跑一半
/* 記帳、目標、對帳 */
t = mk({ need: 30, want: 25 }); E.advanceTo(t, 1); eq(E.spend(t, 'need', 31, '文具').err, 'cash'); eq(E.spend(t, 'invest', 1, 'x').err, 'bucket', '投資筒不能直接花'); okk(E.spend(t, 'need', 12, '文具', 'p').ok); eq(t.buckets.need, 18);
okk(E.addGoal(t, { name: '玩具', price: 20 }).ok && E.addGoal(t, { name: '書', price: 30 }).ok); eq(E.addGoal(t, { name: '三', price: 5 }).err, 'full', '最多 2 個'); var gp = E.goalProgress(t); eq([gp[0].have, gp[1].have], [20, 5]); E.swapGoals(t); gp = E.goalProgress(t); eq([gp[0].name, gp[0].have, gp[1].have], ['書', 25, 0]);
eq(E.buyGoal(t, t.goals[0].id).err, 'cash'); var bg = E.buyGoal(t, t.goals[1].id); okk(bg.ok); eq([t.buckets.want, t.goals.length], [5, 1]); okk(E.undo(t, bg.entry.id).ok); eq([t.buckets.want, t.goals.length], [25, 2], '復原');
t = mk(); E.advanceTo(t, 1); eq(E.applyAdjusts(t, [{ id: 'a1', bucket: 'need', to: 33 }]), 1); eq(E.applyAdjusts(t, [{ id: 'a1', bucket: 'need', to: 33 }]), 0, '同一筆不再套'); eq(t.buckets.need, 33); okk(E.checkState(JSON.parse(JSON.stringify(t)))); t.buckets.need = 34; eq(E.checkState(t), false, '硬幣跟金額對不起來');
t = own('stock', 2, 20, 12); E.adjust(t, 'invest', 5); eq(E.jarTotal(t, 'invest'), 20, '對帳不能比買了東西的錢少');

/* 報表 */
t = mk({ seed: 'report', need: 100, home: 100 }); for (var w = 1; w <= 14; w++) { E.advanceTo(t, w); sync(t); ['dep', 'fund', 'stock'].forEach(function (p) { if (E.maxCart(t, p)) E.setCart(t, p, 1); }); okk(auto(t).ok, '第 ' + w + ' 週送出'); }
eq([E.monthsReady(t), E.quartersReady(t)], [3, 1]); var m1 = E.monthReport(t, 1), sumPl = 0, sumIn = 0; for (w = 1; w <= 4; w++) { var x = E.weekReport(t, w); sumPl += x.pl.total; sumIn += x.investIn; } eq([m1.pl.total, m1.investIn], [sumPl, sumIn], '月報＝四週相加'); var q1 = E.quarterReport(t, 1); eq([q1.series.fund.length, q1.insurance], [14, true]); eq(q1.series.stock[13], t.prices.stock[14], '走勢圖最後一點＝現在的價錢');

/* ---------- 隨機亂按一年，每一步都對帳 ----------
   五格的錢 = 開始的 + 送出的零用錢 + 爸媽給的 − 還給爸媽的 − 花掉的；清單上的硬幣 = 帳上硬幣的變化 */
(function () {
  var good = true, subs = 0, total = 0, run, splits = 0, harv = 0, gave = 0;
  for (run = 0; run < 400 && good; run++) {
    E.RULES.minEach = run % 2 ? 10 : 5; E.RULES.offerPct = run % 3 ? 0 : 10; E.RULES.minFull = run % 3 ? 5 : 0; var st = mk({ seed: 'inv' + run, need: run % 120, home: run % 90, invest: run % 5 ? run % 13 : 1500 + run }), money = jars(st).reduce(function (a, b) { return a + b; }), rnd = function (n) { return Math.floor(E.rand01('ops' + run, 'r', total++) * n); }, wkN, i;
    for (wkN = 1; wkN <= 60 && good; wkN++) {
      E.advanceTo(st, wkN); if (st.split.fund[wkN] || st.split.stock[wkN]) splits++;
      var set = [{ 10: 5 }, { 10: 2, 5: 4, 1: 10 }, { 5: 10 }, { 10: 1, 5: 1, 1: 35 }, { 10: 4, 5: 2 }, { 50: 1, 10: 3, 5: 2, 1: 10 }][rnd(6)], lw = {}; lw[E.weekStart(st, wkN)] = rnd(12) ? { c: set } : { skip: true }; E.applyLive(st, { weeks: lw, adjusts: [] }, E.weekStart(st, wkN));
      for (i = 0; i < 26; i++) {
        var a = rnd(12), p = ['dep', 'fund', 'stock'][rnd(3)], j1 = JSON.stringify(jars(st));
        if (a < 5) E.drop(st, ['need', 'home', 'give', 'offer'][rnd(run % 3 ? 3 : 4)], E.KINDS[rnd(4)]); else if (a < 6) E.takeBack(st, [['need'], ['home', 'give']][rnd(2)]); else if (a < 8) E.setCart(st, p, rnd(E.maxCart(st, p) + 2)); else if (a < 9) E.setSell(st, p, rnd((st[p].units || 0) + 2)); else if (a < 10) E.setKeep(st, rnd(E.winNow(st) + 2)); else if (a < 11 && !rnd(4)) E.setDream(st, rnd(E.maxDream(st) + 2));
        if (JSON.stringify(jars(st)) !== j1) { good = false; console.log('草稿動到帳', run, wkN, a); }
        var ip = E.investParts(st); if (ip.held < 0 || ip.back < 0 || ip.rest < 0 || ip.held + ip.back + ip.rest !== E.shown(st).invest) { good = false; console.log('投資筒三種錢加不起來', run, wkN, ip); }
        if (E.pocket(st).left < 0 || E.pocket(st).free < 0) { good = false; console.log('口袋變負的', run, wkN, a); }
        if ([E.shown(st).bag, E.shown(st).bag + E.shown(st).idle].indexOf(E.sumCoins(E.tray(st))) < 0) { good = false; console.log('口袋硬幣跟金額不合', run, wkN); }
      }
      if (rnd(9)) {
        if (E.whyNot(st) && E.whyNot(st) !== 'empty') { ['dep', 'fund', 'stock'].forEach(function (q) { E.setCart(st, q, 0); }); }
        var c0 = JSON.parse(JSON.stringify(st.coins)), pv2 = E.whyNot(st) ? null : E.preview(st), res = E.whyNot(st) === 'empty' ? null : auto(st);
        if (res && !res.ok) { good = false; console.log('送不出去', run, wkN, res.err, JSON.stringify(st.draft), JSON.stringify(E.pocket(st))); break; }
        if (res) { subs++; var u = res.sub; if (u.harvest) harv++; money += u.allow + u.win - u.lose;
          if (pv2 && JSON.stringify(pv2.jars) !== JSON.stringify(u.jars)) { good = false; console.log('清單跟帳不一樣', run, wkN); }
          E.BUCKETS.forEach(function (b) { E.KINDS.forEach(function (k) { if (st.coins[b][k] - c0[b][k] !== u.jars[b].c[k]) { good = false; } }); });
          if (E.treeValue(st) > 2000 + 24) { good = false; console.log('樹超過上限', run, wkN, E.treeValue(st)); } }
      }
      if (E.offerReady(st) && rnd(3)) { var go = E.offerReady(st); if (E.giveOffer(st, go).ok) { gave++; if (!rnd(4)) E.undo(st, st.ledger[st.ledger.length - 1].id); else money -= go; } }
      if (!rnd(5)) { var b2 = ['need', 'home', 'give', 'want'][rnd(4)]; if (st.buckets[b2]) { var am = 1 + rnd(st.buckets[b2]); if (E.spend(st, b2, am, 't').ok) { if (!rnd(3)) E.undo(st, st.ledger[st.ledger.length - 1].id); else money -= am; } } }
      if ((st.back || 0) > st.buckets.invest) { good = false; console.log('拿回來的比投資筒多', run, wkN); }
      if (!E.checkState(st) || jars(st).reduce(function (a, b) { return a + b; }) !== money || st.fund.cost < 0 || st.stock.cost < 0 || (!st.fund.units && st.fund.cost) || (!st.stock.units && st.stock.cost)) { good = false; console.log('帳不對', run, wkN, jars(st), money); }
    }
    if (good) { var pl = 0, ex = 0; for (i = 1; i < st.week; i++) { pl += st.weeks[i].pl.dep + st.weeks[i].pl.fund + st.weeks[i].pl.stock; } for (i = 1; i <= st.week; i++) ex += st.weeks[i].extra; var un = st.fund.units * E.priceNow(st, 'fund') - st.fund.cost + st.stock.units * E.priceNow(st, 'stock') - st.stock.cost; if (pl !== ex + un) { good = false; console.log('賺賠合起來不對', run, pl, ex, un); } }
  }
  okk(good && splits > 100 && harv > 5, '400 局各 60 週：送出 ' + subs + ' 次、變兩份 ' + splits + ' 次、長滿 ' + harv + ' 次、奉獻 ' + gave + ' 次，帳都對'); okk(gave > 500, '奉獻有測到'); E.RULES.offerPct = 0; E.RULES.minFull = 5;
})();

E.RULES.minEach = 5;
/* ---------- 斷線、兩台、對帳 ---------- */
(function () {
  var cp = function (o) { return JSON.parse(JSON.stringify(o)); }, RUN = { id: 'r', seed: 'A', startYmd: '2027-01-02', need: 0, home: 0, give: 0, invest: 10, want: 0 }, now = 0, T0 = Date.parse('2027-01-02T09:00:00+08:00');
  function live(o) { return Object.assign({ v: 1, run: RUN, weeks: {}, adjusts: [] }, o || {}); }
  function strip(s) { s = cp(s); delete s.ops; delete s.rev; delete s.hist; delete s.reset; s.ledger.concat(s.subs).forEach(function (e) { delete e.t; }); return s; }
  function dev(s, name) { var o = { s: s, ops: [], go: function (f) { return E.doOp(o.s, o.ops, name, f, [].slice.call(arguments, 1)); } }; return o; }
  function finish(d) { var g = 0, w; while ((w = E.whyNot(d.s)) && g++ < 99) { var c = E.tray(d.s), bk = w === 'share' || w === 'order2' ? 'home' : 'need'; if (!(bk === 'home' ? [5, 1, 10] : [10, 5, 1]).some(function (v) { return c[v] && d.go('drop', bk, v).ok; })) break; } return d.go('submit'); }
  E.setClock(function () { return T0 + now * 60000; });
  var L0 = live(), base = E.fromRun(RUN); E.applyLive(base, L0, '2027-01-02'); var A = dev(cp(base), 'A'), r;
  A.go('setCart', 'dep', 1); A.go('drop', 'need', 10); var cloud = cp(A.s); var fr = finish(A); okk(fr.ok, '送出'); r = E.replay(cloud, A.ops, L0, '2027-01-02'); eq([strip(r.state), r.failed], [strip(A.s), 0], '寫進去的回應斷掉：補做後一樣'); eq(E.replay(r.state, A.ops, L0, '2027-01-02').redo, 0, '再合併一次不會重複');
  eq(strip(E.replay(cp(base), A.ops, L0, '2027-01-02').state), strip(A.s), '雲端什麼都沒有：全部補做');
  // 送出時離線，大人剛好改了這週的錢：真的硬幣已經放好了，照他送出的算
  var W = {}; W['2027-01-02'] = { c: { 5: 10 } }; r = E.replay(cp(base), A.ops, live({ weeks: W }), '2027-01-02'); eq([jars(r.state), r.failed, r.state.weeks[1].given, E.checkState(r.state)], [jars(A.s), 0, 50, true], '大人同時改硬幣：照送出那時候的'); W['2027-01-02'] = { skip: true }; r = E.replay(cp(base), A.ops, live({ weeks: W }), '2027-01-02'); eq([jars(r.state), r.failed, r.state.weeks[1].noAllow], [jars(A.s), 0, false], '大人同時改成不給：照送出的');
  // 別台已經換週：草稿不算、送出的要回報
  var B = dev(cp(base), 'B'); E.applyLive(B.s, L0, '2027-01-09'); B.go('markSeen', 2); r = E.replay(cp(B.s), A.ops, L0, '2027-01-09'); eq([r.failed, jars(r.state), E.pocket(r.state).all], [1, [0, 0, 0, 10, 0], 100], '別台已經到下一週：請大人看一下，錢都還在口袋');
  E.applyLive(A.s, L0, '2027-01-30'); eq(strip(E.replay(cp(base), A.ops, L0, '2027-01-30').state), strip(A.s), '隔好幾週才連上：回到那一週補做，再補到今天');
  // 兩台都送出：第二台的不算
  A = dev(cp(base), 'A'); finish(A); B = dev(cp(base), 'B'); B.go('drop', 'home', 5); finish(B); r = E.replay(cp(A.s), B.ops, L0, '2027-01-02'); eq([r.failed, jars(r.state)], [1, jars(A.s)], '兩台都送出：只算第一台，會回報');
  // 編號：兩台都加目標，刪的是自己那個
  A = dev(cp(base), 'A'); B = dev(cp(base), 'B'); B.go('addGoal', { name: '書', icon: 'x', price: 20 }); A.go('addGoal', { name: '球', icon: 'y', price: 30 }); A.go('removeGoal', A.s.goals[0].id); r = E.replay(cp(B.s), A.ops, L0, '2027-01-02'); eq(r.state.goals.map(function (g) { return g.name; }), ['書']); finish(A); A.go('putAgain', A.s.subs[0].id); r = E.replay(cp(B.s), A.ops, L0, '2027-01-02'); eq([r.state.subs[0].redo, r.failed], [1, 0], '重放記在自己那一次');
  // 對帳：送出前數的、送出後數的
  function adj(b, to, m, id) { return { id: id || 'k' + b + m, bucket: b, to: to, at: new Date(T0 + m * 60000).toISOString(), day: '2027-01-02' }; }
  now = 0; A = dev(cp(base), 'A'); now = 1; A.go('drop', 'need', 10); var LA = live({ adjusts: [adj('need', 7, 2)] }); now = 3; E.applyLive(A.s, LA, '2027-01-02'); eq([A.s.buckets.need, A.s.draft.put.length], [7, 1], '草稿時對帳：數到的是真的在筒裡的'); now = 5; finish(A); eq(A.s.buckets.need, 47); eq(E.replay(cp(base), A.ops, LA, '2027-01-02').state.buckets.need, 47, '重做後一樣');
  now = 0; A = dev(cp(base), 'A'); now = 4; finish(A); LA = live({ adjusts: [adj('need', 39, 30)] }); now = 40; r = E.replay(cp(base), A.ops, LA, '2027-01-02'); eq(r.state.buckets.need, 39, '送出後大人數到 39：就是 39'); E.applyLive(A.s, LA, '2027-01-02'); eq(A.s.buckets.need, 39);
  // 投資筒對帳變少，草稿買不起：重新分
  A = dev(cp(base), 'A'); now = 1; A.go('setCart', 'dep', 1); LA = live({ adjusts: [adj('invest', 0, 2)] }); now = 3; E.applyLive(A.s, LA, '2027-01-02'); eq([A.s.buckets.invest, A.s.draft.cart.dep, E.checkState(A.s)], [0, 0, true]);
  // 星期六 0 點：停在頁面上過夜，大人早上先數
  A = dev(cp(base), 'A'); now = 1; A.go('setCart', 'dep', 1); finish(A); now = 7 * 1440 + 30; LA = live({ adjusts: [{ id: 'z', bucket: 'need', to: 45, at: new Date(T0 + (7 * 1440 + 5) * 60000).toISOString(), day: '2027-01-09' }] }); E.applyLive(A.s, LA, '2027-01-09'); eq([A.s.buckets.need, E.checkState(A.s)], [45, true]);
  // 隨機：兩台亂按、斷線、重開
  var bad = 0, i, k; for (i = 0; i < 400; i++) { E.RULES.minEach = i % 2 ? 10 : 5; E.RULES.offerPct = i % 3 ? 0 : 10; E.RULES.minFull = i % 3 ? 5 : 0; var ds = [dev(cp(base), 'A' + i), dev(cp(base), 'B' + i)], cl = cp(base), day = '2027-01-02', Lx = live(), c = 0, rr = function (n) { return Math.floor(E.rand01('mg' + i, 'q', c++) * n); };
    for (k = 0; k < 120; k++) { var d = ds[rr(8) ? 0 : 1], z = rr(20); now += 7; if (z < 7) d.go('drop', ['need', 'home', 'give', 'offer'][rr(i % 3 ? 3 : 4)], [1, 5, 10][rr(3)]); else if (z < 9) d.go('setCart', ['dep', 'fund', 'stock'][rr(3)], rr(3)); else if (z < 10) d.go('setSell', ['fund', 'stock'][rr(2)], rr(3)); else if (z < 11) d.go('spend', 'need', 1 + rr(5), 't'); else if (z < 13) finish(d);
      else if (z < 18) { var m = E.replay(cp(cl), d.ops, Lx, day); d.s = m.state; cl = cp(m.state); if (!E.checkState(m.state)) bad++; } else if (z < 19 && k % 5 === 0) { day = E.addDays(day, 7); } else { E.applyLive(d.s, Lx, day); if (!E.checkState(d.s)) bad++; } }
    var sum = 10, st = cl; for (k = 1; k <= st.week; k++) { sum += st.weeks[k].paid ? st.weeks[k].given : 0; sum += st.weeks[k].extra; } sum -= st.earn; st.ledger.forEach(function (e) { if (e.type === 'spend' && !e.undone) sum -= e.amount; }); if (sum !== jars(st).reduce(function (a, b) { return a + b; })) { bad++; if (bad < 3) console.log('合併後', i, sum, jars(st), st.earn); } }
  eq(bad, 0, '400 局兩台亂按、斷線、換週，雲端的帳都對'); E.setClock(null);
})();

/* 送出以前畫面上的數字（shown） */
(function () {
  R.offerPct = 0; R.minFull = 5;
  var s = E.newState({ seed: 'show', startYmd: '2027-01-02' }), L = { weeks: {}, adjusts: [] }, v = function () { var h = E.shown(s); return [h.bag, h.need, h.share, h.invest, h.want]; }; E.applyLive(s, L, '2027-01-02');
  eq(v(), [50, 0, 0, 0, 0], '一開始都在口袋'); E.setCart(s, 'stock', 1); eq(v(), [40, 0, 0, 10, 0], '買股票：投資筒馬上多 10 元，口袋少 10 元');
  E.drop(s, 'need', 10); E.drop(s, 'home', 5); E.drop(s, 'home', 5); eq(v(), [20, 10, 10, 10, 0], '再放需要筒、分享筒'); E.setCart(s, 'stock', 0); eq(v(), [30, 10, 10, 0, 0], '不買了：回到口袋'); E.setCart(s, 'stock', 1);
  while (E.whyNot(s) === 'order') if (![10, 5, 1].some(function (c) { return E.drop(s, 'need', c).ok; })) break; eq(v(), [0, 30, 10, 10, 0], '分完：口袋 0 元'); E.submit(s); eq([s.buckets.need, s.buckets.home, E.jarTotal(s, 'invest')], [30, 10, 10], '送出後跟畫面上的一樣');
  s = E.newState({ seed: 'show2', startYmd: '2027-01-02', need: 110, home: 105, invest: 30 }); E.applyLive(s, L, '2027-01-02'); eq(E.shown(s).tight, false, '還沒買：不提投資筒的錢'); E.setCart(s, 'stock', 4); eq(E.tray(s), { 50: 0, 10: 0, 5: 0, 1: 10 }, '付了 40 元，口袋只剩 1 元硬幣'); D(s, 'need', [1, 1, 1, 1, 1]); D(s, 'home', [1, 1, 1, 1, 1]);
  eq([E.shown(s).bag, E.shown(s).idle, E.shown(s).tight], [0, 30, true], '口袋用完：投資筒還可以拿 30 元'); E.drop(s, 'need', 10); eq([E.shown(s).idle, E.shown(s).need, E.shown(s).invest], [20, 125, 60], '再丟 10 元：從投資筒拿');
})();

/* ---------- 奉獻（規則書 v0.9.6）：分享筒多一格，最先放一成，不算進 100 元；兩個筒都滿以後，其他都可以投資 ---------- */
(function () {
  R.minEach = 10; R.minFull = 0; R.offerPct = 10; var L = { weeks: {}, adjusts: [] }, to = function (s, w) { E.advanceTo(s, w); E.applyLive(s, L, E.weekStart(s, w)); }, s = mk({ seed: 'of', startYmd: '2027-01-02' }), w, full = 0;
  to(s, 1); eq([E.whyNot(s), E.pocket(s).offerDue, E.pocket(s).minShare], ['offer', 5, 5], '第一步是奉獻 5 元'); eq([E.drop(s, 'need', 10).err, E.drop(s, 'home', 5).err, E.drop(s, 'offer', 10).err], ['offer', 'offer', 'small'], '還沒奉獻，別的筒先不能放'); okk(E.setCart(s, 'stock', 1).ok, '先去買東西沒關係');
  eq(E.fillPlan(s, 'offer').sum, 5); D(s, 'offer', [5]); eq(E.whyNot(s), 'share', '接著在同一個筒放分享'); D(s, 'home', [5]); eq(E.whyNot(s), 'need'); okk(auto(s).ok); eq(jars(s), [30, 5, 0, 10, 0, 5], '第一週：需要 30、分享 5、投資 10、奉獻 5'); eq(E.shown(s).share, 10, '分享筒數得到 10 元'); okk(E.checkState(s));
  for (w = 2; w <= 12; w++) { to(s, w); if (!full && !E.pocket(s).min) full = w; if (E.offerReady(s)) { eq([w === 5 || w === 9, E.offerReady(s)], [true, 20], '滿 4 次＝20 元（第 ' + w + ' 週）'); eq(E.giveOffer(s, 19).err, 'offer', '金額不一樣就不算'); okk(E.giveOffer(s, 20).ok); eq([s.buckets.offer, E.offerReady(s)], [0, 0]); if (w === 5) { okk(E.undo(s, s.ledger[s.ledger.length - 1].id).ok, '按錯可以復原'); eq(E.offerReady(s), 20); okk(E.giveOffer(s, 20).ok); } } okk(auto(s).ok, '第 ' + w + ' 週送出'); okk(E.checkState(s)); }
  eq(full, 8, '前 7 個星期先放滿，第 8 個星期起都可以投資'); eq([s.subs[s.subs.length - 1].jars.invest.amt, s.subs[s.subs.length - 1].jars.offer.amt], [45, 5], '滿了以後：投資 45、奉獻 5'); eq(jars(s).slice(0, 2).map(function (x) { return x >= 100; }), [true, true]);
  eq(E.spend(s, 'offer', 1, 'x').err, 'bucket', '奉獻的錢不能拿去用'); to(s, 13); D(s, 'offer', [5]); D(s, 'offer', [10]); okk(auto(s).ok); eq(s.subs[s.subs.length - 1].jars.offer.amt, 15, '想多奉獻可以多放');
  /* 兩週一起分、多給少給、不給 */
  s = mk({ seed: 'of2', startYmd: '2027-01-02' }); to(s, 1); to(s, 2); eq(E.pocket(s).offerDue, 10, '兩週一起：奉獻 10 元'); okk(auto(s).ok); eq(s.offerN, 2); [[30, 3], [47, 4], [100, 10], [1000, 100]].forEach(function (x) { var q = mk({ seed: 'amt', startYmd: '2027-01-02' }); E.applyLive(q, { weeks: { '2027-01-02': { c: E.coinsFit(x[0]) } }, adjusts: [] }, '2027-01-02'); eq(E.pocket(q).offerDue, x[1], x[0] + ' 元奉獻 ' + x[1]); okk(auto(q).ok, x[0] + ' 元送得出去'); eq(q.buckets.offer, x[1]); });
  s = mk({ seed: 'skip', startYmd: '2027-01-02' }); E.applyLive(s, { weeks: { '2027-01-02': { skip: true } }, adjusts: [] }, '2027-01-02'); eq([E.pocket(s).offerDue, E.whyNot(s)], [0, 'empty'], '不給零用錢就不用奉獻');
  var bad = []; for (var a = 30; a <= 1000; a++) if (E.coinsProblem(E.coinsFit(a), a)) bad.push(a); eq(bad, [], '30 到 1000 元都配得出來'); eq([E.coinsProblem({ 10: 5 }), E.coinsProblem({ 10: 4, 5: 2 }), E.coinsProblem({ 10: 4, 5: 1, 1: 5 })], ['split', '', ''], '全部 10 元分不出奉獻 5 元');
  /* 舊存檔 */
  s = mk({ seed: 'up', startYmd: '2027-01-02' }); to(s, 1); okk(auto(s).ok); to(s, 2); var o = JSON.parse(JSON.stringify(s)); o.buckets.home += o.buckets.offer; E.KINDS.forEach(function (k) { o.coins.home[k] += o.coins.offer[k]; }); delete o.buckets.offer; delete o.coins.offer; delete o.offerN; o.hist.forEach(function (h) { h.v.length = 5; }); delete o.weeks[1].snap.offer; delete o.subs[0].jars.offer; o.draft = { put: [], cart: { dep: 0, fund: 0, stock: 0 }, sell: { fund: 0, stock: 0 }, keep: 0, dream: 0 };
  okk(E.checkState(o), '沒有奉獻格的舊存檔讀得到'); eq([o.buckets.offer, o.offerN, o.weeks[1].snap.offer, o.subs[0].jars.offer.sum, o.hist[0].v.length], [0, 0, 0, 0, 6]); okk(auto(o).ok && E.checkState(o), '接著用也對'); E.applyAdjusts(o, [{ id: 'a1', bucket: 'offer', to: 7, day: '2027-01-09' }]); eq(o.buckets.offer, 7, '大人可以對帳');
  /* 任何一組硬幣、任何順序：先買滿再照提示放，都送得出去 */
  var stuck = [], n = 0, q = 7, rnd = function (k) { q = (q * 1103515245 + 12345) & 0x7fffffff; return Math.floor(q / 0x7fffffff * k); };
  [{ 10: 4, 5: 2 }, { 10: 2, 5: 4, 1: 10 }, { 10: 4, 5: 1, 1: 5 }, { 5: 10 }, { 10: 3, 5: 1, 1: 15 }, { 50: 1, 10: 4, 5: 2 }, null, null].forEach(function (c0) { for (var g = 0; g < 500; g++) {
    var c = c0 || E.coinsFit(30 + rnd(300)), wn = c0 ? 1 : 1 + rnd(3), s = mk({ seed: 'c' + g, startYmd: '2027-01-02', need: [100, 101, 130, 99, 60, 0][rnd(6)], home: rnd(120), give: rnd(120), invest: rnd(3) ? 0 : rnd(60) }), W = {}, day = E.weekStart(s, wn), k = 0, y; W[day] = { c: c }; if (E.coinsProblem(c)) { stuck.push(['不能存', c]); break; }
    E.applyLive(s, { weeks: W, adjusts: [] }, day); E.markSeen(s, wn); s.prices.fund[wn] = 5 + rnd(14); s.prices.stock[wn] = 3 + rnd(16); ['dep', 'fund', 'stock'].sort(function () { return rnd(2) - .5; }).forEach(function (p) { if (rnd(3)) E.setCart(s, p, E.maxCart(s, p)); }); n++;
    while ((y = E.whyNot(s)) && k++ < 900) { var b = y === 'offer' ? 'offer' : y === 'share' || y === 'order2' ? 'home' : 'need', ord = [50, 10, 5, 1].sort(function () { return rnd(2) - .5; }); if (!ord.some(function (v) { return E.drop(s, b, v).ok; })) break; if (!rnd(12)) E.takeBack(s, [['offer'], ['home', 'give'], ['need']][rnd(3)]); }
    if (!E.submit(s).ok) stuck.push([JSON.stringify(c), wn, y, JSON.stringify(s.buckets)]); } });
  eq(stuck.slice(0, 4), [], '有奉獻：' + n + ' 局，卡住 ' + stuck.length);
  /* 設定表 */
  var kv = { allowance: 50, min_each: 10, min_full: 0, need_line: 100, max_goals: 2, dep_price: 10, dep_back: 11, dep_weeks: 4, tree_max: 2000, stock_most: 500, solo_limit: 100, split_at: 20, fund_start: 10, fund_min: 5, stock_start: 10, stock_min: 3, month_weeks: 4, quarter_weeks: 13, budget_month: 200, coins_default: '10x2 5x4 1x10' }, mv = []; ['fund', 'stock'].forEach(function (p) { R[p].moves.forEach(function (m) { mv.push({ prod: p, move: m[0], pct: m[1] }); }); });
  eq([E.setRules(kv, mv).minFull, R.offerPct], [0, 10], 'min_full 可以是 0；沒寫 offer_pct 就是一成'); kv.min_full = 5; eq(E.setRules(kv, mv).minFull, 5, '設定表還沒改以前也讀得到'); kv.offer_pct = 10; kv.coins_default = '10x5'; var er = ''; try { E.setRules(kv, mv); } catch (e) { er = e.message; } okk(/coins_default/.test(er), '預設硬幣分不出奉獻會說'); kv.min_full = 0; kv.coins_default = '10x2 5x4 1x10'; E.setRules(kv, mv);
})();

/* ---------- v2.4.0 一步一步來（SK-032～039）：清點好才有錢、投進去不能拿回、分享→需要→看結果→投資→買、大人按結束 ---------- */
(function () {
  R.steps = true; R.offerPct = 10; R.minFull = 0; R.minEach = 10;
  var C = { 10: 3, 5: 4 }, ymd = function (s, w) { return E.weekStart(s, w); }, full = function (c) { return { c: E.cloneCoins(c), ok: true }; };
  var go = function (s, W, w) { E.applyLive(s, { weeks: W, adjusts: [] }, ymd(s, w)); }, D = function (s, b, L) { L.forEach(function (v) { okk(E.drop(s, b, v).ok, '投 ' + b + ' ' + v + ' ' + E.step(s)); }); };
  var s = mk({ seed: 'st', startYmd: '2027-01-02' }), W = {}, sum = function (s) { var p = E.shown(s); return p.bag + p.need + p.share + p.invest + p.want; };
  go(s, W, 1); eq([E.step(s), E.shown(s).bag, E.drop(s, 'offer', 5).ok], ['count', 0, false], '還沒清點：口袋 0 元，不能投');
  W[ymd(s, 1)] = { c: C }; go(s, W, 1); eq([E.step(s), E.shown(s).bag], ['count', 0], '只存了金額、還沒清點，也是 0 元');
  W[ymd(s, 1)] = full(C); go(s, W, 1); eq([E.step(s), E.shown(s).bag], ['offer', 50], '清點好：50 元');
  eq([E.drop(s, 'need', 10).err, E.drop(s, 'invest', 10).err, E.setCart(s, 'stock', 1).ok], ['offer', 'order', false], '要照順序');
  D(s, 'offer', [5]); okk(E.takeBack(s, ['offer']).ok, '按「投進去」以前可以改'); D(s, 'offer', [5]); okk(E.commit(s).ok); eq([E.takeBack(s, ['offer']).ok, E.canTakeBack(s, ['offer']), E.commit(s).ok], [false, false, false], '投進去就不能拿回');
  W[ymd(s, 1)] = full({ 10: 5, 5: 2 }); go(s, W, 1); eq(E.shown(s).bag, 45, '投進去以後，大人改金額也不影響這次'); delete W[ymd(s, 1)]; go(s, W, 1); eq(E.shown(s).bag, 45); W[ymd(s, 1)] = full(C);
  D(s, 'give', [5]); E.commit(s); eq(E.step(s), 'need'); eq(E.fillPlan(s, 'need').sum, 30); D(s, 'need', [10]); eq([E.unput(s).ok, E.shown(s).bag], [true, 40], '沒按就離開：回到口袋');
  D(s, 'need', [10, 10, 10]); E.commit(s); eq([E.step(s), E.maxCart(s, 'stock'), E.shown(s).bag], ['invest', 0, 10], '剩 10 元：先投進投資筒，才能買'); D(s, 'invest', [5, 5]); eq(E.step(s), 'loose'); E.commit(s);
  eq([E.step(s), E.shown(s).bag, E.shown(s).invest, sum(s), E.maxCart(s, 'stock')], ['trade', 0, 10, 50, 1]); var g0 = E.endSig(s); okk(E.setCart(s, 'stock', 1).ok); okk(E.endSig(s) !== g0, '買了東西，結束要對的那張就不一樣'); eq([sum(s), E.setCart(s, 'dep', 1).ok], [50, false]);
  okk(E.submit(s).ok); eq([E.step(s), E.BUCKETS.map(function (b) { return E.jarTotal(s, b); }), s.subs[0].jars.invest.c, s.offerN], ['closed', [30, 0, 5, 10, 0, 5], { 50: 0, 10: 0, 5: 2, 1: 0 }, 1]); okk(E.checkState(s));
  /* 第二個星期：忘了清點就是 0 元，之後補得回來；看過結果才投投資筒；買不起留著 */
  go(s, W, 2); eq([E.step(s), E.shown(s).bag], ['count', 0]); go(s, W, 3); eq([E.step(s), E.shown(s).bag], ['count', 0], '沒清點的星期不會自動給'); W[ymd(s, 2)] = full(C); W[ymd(s, 3)] = full(C); go(s, W, 3); eq([E.shown(s).bag, E.pocket(s).offerDue], [100, 10], '補給上個星期的');
  var fillTo = function (s) { var n = 0, y; while ((y = E.step(s)) !== 'trade' && n++ < 999) { if (y === 'see') { E.markSeen(s, s.week); continue; } if (y === 'loose') { E.commit(s); continue; } var b = y === 'offer' ? 'offer' : y === 'share' || y === 'order2' ? 'give' : y === 'invest' ? 'invest' : 'need'; if (![10, 5, 1, 50].some(function (v) { return E.drop(s, b, v).ok; })) return y; } return y; };
  while (E.step(s) !== 'see') { var y0 = E.step(s), bb = y0 === 'offer' ? 'offer' : y0 === 'share' ? 'give' : 'need'; if (![10, 5, 1].some(function (v) { return E.drop(s, bb, v).ok; })) break; E.commit(s); } eq([E.step(s), E.drop(s, 'invest', 5).err || E.drop(s, 'invest', 10).err], ['see', 'see'], '先看結果，再投投資筒'); eq(fillTo(s), 'trade'); okk(E.submit(s).ok);
  /* 忘了按結束：已經是下一個星期 */
  W[ymd(s, 4)] = full(C); go(s, W, 4); eq(fillTo(s), 'trade'); var had = s.dep.length; okk(E.setCart(s, 'dep', 1).ok); var t4 = E.shown(s), p4 = [t4.need, t4.share, t4.invest, t4.want]; go(s, W, 5); eq([s.dep.length, E.subOf(s, 4).auto, E.step(s)], [had + 1, 1, 'count'], '都弄好了只差按結束：照他選的算完'); eq(p4, [s.buckets.need, s.buckets.give + s.buckets.offer, E.jarTotal(s, 'invest'), s.buckets.want]);
  W[ymd(s, 5)] = full(C); go(s, W, 5); E.markSeen(s, 5); D(s, 'offer', [5]); E.commit(s); D(s, 'give', [5]); go(s, W, 6); eq([E.subOf(s, 5).auto, E.subOf(s, 5).jars.offer.amt, E.subOf(s, 5).jars.give.amt, E.subOf(s, 5).jars.invest.amt], [2, 5, 0, 45], '只投到一半：剩下的算進投資筒'); okk(E.checkState(s)); eq(s.offerN, 5);
  /* 不給的那次也能結束；拿錢出來用不會卡住 */
  W[ymd(s, 6)] = { skip: true }; go(s, W, 6); eq(fillTo(s), 'trade'); okk(E.submit(s).ok, '這次不給也能按結束'); eq(E.step(s), 'closed');
  /* 對帳以後，投進去的還在 */
  W[ymd(s, 7)] = full(C); go(s, W, 7); E.markSeen(s, 7); D(s, 'offer', [5]); E.commit(s); E.applyLive(s, { weeks: W, adjusts: [{ id: 'q', bucket: 'invest', to: E.custody(s), at: new Date(E.parseYmd(ymd(s, 7)).getTime()).toISOString() }] }, ymd(s, 7)); eq(E.putSum(s, ['offer']), 5);
  /* 兩台、斷線：以雲端為底重做 */
  var base = mk({ seed: 'rp', startYmd: '2027-01-02' }), L = { weeks: {}, adjusts: [] }; L.weeks['2027-01-02'] = full(C); E.applyLive(base, L, '2027-01-02'); var a = JSON.parse(JSON.stringify(base)), ops = [], op = function (f, x) { okk(E.doOp(a, ops, 'd1', f, x || []).ok, f); };
  E.setClock(function () { return E.parseYmd('2027-01-02').getTime(); }); op('drop', ['offer', 5]); op('drop', ['give', 5]); op('commit'); [10, 10, 10].forEach(function (v) { op('drop', ['need', v]); }); op('commit'); op('drop', ['invest', 5]); op('unput'); op('drop', ['invest', 5]); op('drop', ['invest', 5]); op('commit'); op('setCart', ['fund', 1]); op('submit');
  var rr = E.replay(base, ops, L, '2027-01-02'); E.setClock(null); eq([rr.failed, rr.state.buckets, rr.state.fund.units], [0, a.buckets, 1], '重做一遍，結果一樣');
  /* 任何硬幣、任何順序，都不會卡住，錢也不會多或少 */
  var q = 11, rnd = function (k) { q = (q * 1103515245 + 12345) & 0x7fffffff; return Math.floor(q / 0x7fffffff * k); }, stuck = [], lost = [], back = 0, n = 0;
  for (var g = 0; g < 150; g++) { s = mk({ seed: 'sg' + g, startYmd: '2027-01-02', need: rnd(3) ? rnd(140) : 0, give: rnd(3) ? rnd(140) : 0, invest: rnd(3) ? 0 : rnd(60) }); W = {};
    for (var w = 1; w <= 20; w++) { n++; if (rnd(12)) W[ymd(s, w)] = rnd(10) ? full(rnd(2) ? C : E.coinsFit(30 + rnd(120))) : { skip: true }; go(s, W, w); if (w === 1) E.markSeen(s, 1); if (E.step(s) === 'count') continue;
      var t0 = sum(s), k = 0, y, stop = rnd(15) ? 999 : rnd(8), last = ''; if (s.earn) t0 = null;
      while ((y = E.step(s)) !== 'trade' && k++ < 900 && k < stop) { if (y === 'see') { E.markSeen(s, w); continue; } if (y === 'loose' || !rnd(4)) E.commit(s); if (y === 'loose') continue; var b = y === 'offer' ? 'offer' : y === 'share' || y === 'order2' ? 'give' : y === 'invest' ? 'invest' : 'need';
        if (![50, 10, 5, 1].sort(function () { return rnd(2) - .5; }).some(function (v) { return E.drop(s, b, v).ok; })) { stuck.push([g, w, y, JSON.stringify(s.draft.put.length), JSON.stringify(E.hand(s))]); break; } if (y === 'need' && last === 'x') back++; }
      if (t0 != null && sum(s) !== t0) lost.push([g, w, t0, sum(s)]); if (k >= stop) continue; if (y !== 'trade') continue;
      ['dep', 'fund', 'stock'].forEach(function (p) { if (p !== 'dep' && s[p].units && !rnd(4)) E.setSell(s, p, 1 + rnd(s[p].units)); else if (rnd(2)) E.setCart(s, p, rnd(1 + E.maxCart(s, p))); }); if (rnd(8)) { var v0 = E.shown(s), r = E.submit(s); if (!r.ok) stuck.push([g, w, 'submit', r.err]); else if (r.ok && !r.sub.harvest && [v0.need, v0.share, v0.invest, v0.want].join() !== [s.buckets.need, s.buckets.home + s.buckets.give + s.buckets.offer, E.jarTotal(s, 'invest'), s.buckets.want].join()) lost.push([g, w, 'end']); }
      if (!E.checkState(s)) lost.push([g, w, 'state']); } }
  eq([stuck.slice(0, 4), lost.slice(0, 4)], [[], []], '一步一步來：' + n + ' 個星期，卡住 ' + stuck.length + '，對不上 ' + lost.length);
})();

/* ---------- v2.5.0 平日登記花掉的錢：可以用的馬上變少，硬幣星期六才拿 ---------- */
(function () {
  R.steps = true; R.offerPct = 10; R.minFull = 0; R.minEach = 10;
  var iso = function (d, h) { return new Date(E.parseYmd(d).getTime() + (h || 0) * 3600000).toISOString(); }, C = function () { return { c: E.cloneCoins({ 10: 3, 5: 4 }), ok: true }; }, J = function (s) { return [s.buckets.need, s.buckets.give, s.buckets.invest, s.buckets.want, s.buckets.offer]; };
  var run = function (s, L, w) { E.applyLive(s, L, E.weekStart(s, w)); if (E.step(s) === 'settle') E.settleOut(s); E.markSeen(s, w); var n = 0, y; while ((y = E.step(s)) !== 'trade' && y !== 'count' && n++ < 300) { if (y === 'loose') { E.commit(s); continue; } var b = y === 'offer' ? 'offer' : y === 'share' || y === 'order2' ? 'give' : y === 'invest' ? 'invest' : 'need'; if (![10, 5, 1].some(function (v) { return E.drop(s, b, v).ok; })) break; } okk(E.submit(s).ok, '第 ' + w + ' 週'); };
  var s = mk({ seed: 'sp', startYmd: '2027-01-02' }), L = { weeks: {}, adjusts: [], spends: [] }; for (var w = 1; w <= 8; w++) L.weeks[E.weekStart(s, w)] = C(); E.setClock(function () { return E.parseYmd('2027-01-02').getTime(); }); run(s, L, 1); eq(J(s), [30, 5, 10, 0, 5]);
  var kid = JSON.parse(JSON.stringify(s)); L.spends.push({ id: 'a', bucket: 'need', amount: 20, what: '鉛筆', at: iso('2027-01-05') });
  E.setClock(function () { return E.parseYmd('2027-01-06').getTime(); }); E.applyLive(s, L, '2027-01-06'); eq([J(s)[0], E.outSum(s, 'need'), E.step(s)], [10, 20, 'closed'], '登記了：可以用的剩 10 元，還有 20 元在筒裡'); E.applyLive(s, L, '2027-01-06'); eq(J(s)[0], 10, '同一筆只算一次'); okk(E.checkState(s)); eq(E.canUndo(s, s.ledger[s.ledger.length - 1].id), false, '大人登記的，他不能自己復原');
  /* 登記以後大人又數了筒：照時間先後，不會扣兩次。平板到星期六才第一次看到，結果一樣 */
  L.adjusts.push({ id: 'z', bucket: 'need', to: 12, at: iso('2027-01-06', 1) }); E.setClock(function () { return E.parseYmd('2027-01-07').getTime(); }); E.applyLive(s, L, '2027-01-07'); eq(J(s)[0], 12); E.setClock(function () { return E.parseYmd('2027-01-09').getTime(); }); E.applyLive(kid, L, '2027-01-09'); E.applyLive(s, L, '2027-01-09'); eq([J(kid), J(s), kid.weeks[1].snap.need], [[12, 5, 10, 0, 5], [12, 5, 10, 0, 5], 12], '晚看到也一樣，週報寫花掉以後的');
  eq([E.step(kid), E.shown(kid).bag], ['settle', 50], '星期六先把花掉的拿出來'); okk(E.settleOut(kid).ok); eq([E.step(kid), E.outSum(kid), J(kid)[0], E.shown(kid).bag], ['offer', 0, 12, 50], '拿好了：這個星期的 50 元照給'); run(kid, L, 2); okk(E.checkState(kid)); eq(J(kid)[0], 42);
  /* 刪掉登記；拿出來以後就不能刪 */
  L.spends.push({ id: 'b', bucket: 'need', amount: 15, at: iso('2027-01-11') }); E.setClock(function () { return E.parseYmd('2027-01-12').getTime(); }); E.applyLive(kid, L, '2027-01-12'); eq(J(kid)[0], 27); L.spends[1].off = iso('2027-01-12', 1); E.setClock(function () { return E.parseYmd('2027-01-13').getTime(); }); E.applyLive(kid, L, '2027-01-13'); eq([J(kid)[0], E.outSum(kid)], [42, 0], '刪掉就加回去'); E.applyLive(kid, L, '2027-01-13'); eq(J(kid)[0], 42); L.spends[0].off = iso('2027-01-13'); E.applyLive(kid, L, '2027-01-13'); eq(J(kid)[0], 42, '已經拿出來的，刪了也不動'); okk(E.checkState(kid));
  L.spends.push({ id: 'c', bucket: 'need', amount: 5, at: iso('2027-01-13'), off: iso('2027-01-13', 1) }); E.applyLive(kid, L, '2027-01-14'); eq(J(kid)[0], 42, '平板沒看過就刪掉的，當作沒有');
  /* 花的超過有的、不能花投資筒 */
  L.spends.push({ id: 'd', bucket: 'give', amount: 99, at: iso('2027-01-14') }, { id: 'e', bucket: 'invest', amount: 5, at: iso('2027-01-14') }); var g0 = J(kid)[1], i0 = J(kid)[2]; E.applyLive(kid, L, '2027-01-15'); eq([J(kid)[1], E.outSum(kid, 'give'), J(kid)[2]], [0, g0, i0], '最多扣到 0；投資筒不動'); okk(E.checkState(kid));
  /* 奉獻：滿 4 次，大人帶去以後按 */
  E.setClock(null); [3, 4].forEach(function (x) { run(kid, L, x); }); eq([E.offerReady(kid), kid.offerN], [20, 4]); L.spends.push({ id: 'f', bucket: 'offer', amount: 20, at: iso('2027-01-24') }); E.applyLive(kid, L, '2027-01-25'); eq([J(kid)[4], kid.offerN, E.outSum(kid)], [0, 0, 0], '奉獻了：從頭開始存，不用再拿一次'); okk(E.checkState(kid));
  /* 他投到一半時才登記：這次先不打斷，下個星期再拿 */
  E.applyLive(kid, L, E.weekStart(kid, 5)); E.markSeen(kid, 5); okk(E.drop(kid, 'offer', 5).ok); E.commit(kid); L.spends.push({ id: 'g', bucket: 'need', amount: 3, at: iso(E.weekStart(kid, 5)) }); E.applyLive(kid, L, E.weekStart(kid, 5)); eq([E.step(kid), E.outSum(kid)], ['share', 3]);
})();

console.log(pass + ' 項通過，' + failN + ' 項失敗'); process.exit(failN ? 1 : 0);
