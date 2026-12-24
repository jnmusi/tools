/* 規則引擎測試：node money/tests/engine.test.js */
'use strict';
var E = require('../engine.js'), R = E.RULES;
var pass = 0, failN = 0;
function eq(a, b, msg) { var A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) pass++; else { failN++; console.log('FAIL', msg, '\n  got ', A, '\n  want', B); } }
var FIVES = { c: { 50: 0, 10: 0, 5: 10, 1: 0 } };
/** 舊寫法的「一次分好」：每週都給十顆 5 元，一顆一顆丟 */
function sync(s) { var w = {}, i; for (i = 1; i <= s.week; i++) w[E.weekStart(s, i)] = FIVES; E.syncBags(s, w); }
function open(s) { return s.bags.filter(function (b) { return !b.done; }).map(function (b) { return b.week; }); }
function A(s, parts) { sync(s); var k, i, r = { ok: false }; for (k in parts) for (i = 0; i < parts[k] / 5; i++) { r = E.drop(s, k, 5); if (!r.ok) return r; } r.entry = s.ledger[s.ledger.length - 1]; return r; }
function okk(c, msg) { eq(!!c, true, msg); }
function mk(o) { o = o || {}; o.seed = o.seed || 'seed-test'; o.startYmd = o.startYmd || '2026-12-26'; return E.newState(o); }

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
eq(E.drawMove(R.stock.moves, 0), 4, '股票 r=0'); eq(E.drawMove(R.stock.moves, 0.0999), 4, '股票 r<0.10');
eq(E.drawMove(R.stock.moves, 0.10), 2, '股票 r=0.10'); eq(E.drawMove(R.stock.moves, 0.3499), 2, 'r<0.35');
eq(E.drawMove(R.stock.moves, 0.35), 1, 'r=0.35'); eq(E.drawMove(R.stock.moves, 0.55), 0, 'r=0.55');
eq(E.drawMove(R.stock.moves, 0.65), -1, 'r=0.65'); eq(E.drawMove(R.stock.moves, 0.75), -2, 'r=0.75');
eq(E.drawMove(R.stock.moves, 0.90), -3, 'r=0.90'); eq(E.drawMove(R.stock.moves, 0.99999), -3, 'r→1');
eq(E.drawMove(R.fund.moves, 0.4999), 1, '基金 r<0.5'); eq(E.drawMove(R.fund.moves, 0.5), 0, '基金 r=0.5'); eq(E.drawMove(R.fund.moves, 0.8), -1, '基金 r=0.8');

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

/* 價格上下限 */
eq(E.nextPrice('fund', 20, 'x', 1) <= 20, true, '基金不超過 20');
(function () { var i, p = 3; for (i = 0; i < 3000; i++) { p = E.nextPrice('stock', p, 'lim', i); if (p < 3 || p > 30) { okk(false, '股票超出範圍'); return; } } okk(true, '股票 3000 週都在 3 到 30');
  p = 5; for (i = 0; i < 3000; i++) { p = E.nextPrice('fund', p, 'lim', i); if (p < 5 || p > 20) { okk(false, '基金超出範圍'); return; } } okk(true, '基金 3000 週都在 5 到 20'); })();

/* 第一週：分 50 元 */
s = mk(); E.advanceTo(s, 1);
eq(s.week, 1, '開到第 1 週'); sync(s); eq(open(s), [1], '有一袋 50 元等著分');
eq(s.prices.fund[1], 10, '基金起價 10'); eq(s.prices.stock[1], 10, '股票起價 10');
okk(A(s, { need: 5, give: 5, invest: 40 }).ok, '分享只放一格也可以（合計至少 5）');
eq(s.buckets, { need: 5, home: 0, give: 5, invest: 40, want: 0 }, '分完的四筒');
eq(E.drop(s, 'need', 5).err, 'no-allowance', '同一週不能分第二次');

/* 買：上限與錢 */
eq(E.canBuy(s, 'dep'), 4, '40 元最多買 4 份定存');
okk(E.buy(s, 'dep', 2).ok, '買 2 份定存'); eq(s.buckets.invest, 20, '剩 20'); eq(s.dep.length, 2, '2 份');
eq(s.dep[0].due, 5, '第 1 週買的定存第 5 週週六到期');
okk(E.buy(s, 'fund', 1).ok, '買 1 份基金'); okk(E.buy(s, 'stock', 1).ok, '買 1 份股票');
eq(s.buckets.invest, 0, '花光'); eq(E.buy(s, 'stock', 1).err, 'cash', '沒錢不能買');
eq(E.custody(s), 40, '爸爸保管 40 元');
// 復原買
var lastBuy = s.ledger[s.ledger.length - 1];
okk(E.canUndo(s, lastBuy.id), '這週的買可以復原'); okk(E.undo(s, lastBuy.id).ok, '復原股票');
eq(s.stock, { units: 0, cost: 0 }, '股票回到 0'); eq(s.buckets.invest, 10, '錢回來');
okk(E.buy(s, 'stock', 1).ok, '再買回來');

/* 第二週：價格照種子變、賺賠照份數算 */
E.advanceTo(s, 2);
var f2 = s.prices.fund[2], k2 = s.prices.stock[2];
eq(f2, E.nextPrice('fund', 10, 'seed-test', 2), '基金第 2 週價格'); eq(k2, E.nextPrice('stock', 10, 'seed-test', 2), '股票第 2 週價格');
var wr = E.weekReport(s, 1);
eq(wr.pl.fund, f2 - 10, '基金 1 份的賺賠'); eq(wr.pl.stock, k2 - 10, '股票 1 份的賺賠'); eq(wr.pl.dep, 0, '定存還沒到期');
eq(wr.depLeft, { 3: 2 }, '2 份定存還剩 3 週'); eq(wr.buckets.invest, 0, '週報的投資筒');
eq(wr.investIn, 40, '第 1 週放進投資 40');
sync(s); eq(open(s), [2], '第 2 週的 50 元');

/* 賣：下個週六發錢，本金回投資筒、賺的進想要筒 */
okk(E.sell(s, 'stock', 1).ok, '賣 1 份股票'); eq(s.stock.units, 0, '賣掉了'); eq(s.sells.length, 1, '等下週六');
eq(E.nextCash(s).total, k2, '下週六要發 ' + k2);
var want0 = s.buckets.want, inv0 = s.buckets.invest;
E.advanceTo(s, 3);
if (k2 >= 10) { eq(s.buckets.invest - inv0, 10, '本金 10 回投資筒'); eq(s.buckets.want - want0, k2 - 10, '賺的進想要筒'); }
else { eq(s.buckets.invest - inv0, k2, '賠錢時賣得的錢回投資筒'); eq(s.buckets.want - want0, 0, '想要筒沒有進帳'); }
eq(E.weekReport(s, 2).pl.stock, 0, '賣掉的那週不再算股票賺賠');
eq(s.weeks[2].extra, k2 - 10, '爸媽多付（或少付）');

/* 指定價格的情境：賺、賠、平均成本 */
function fixed(fund, stock) { var t = mk(); E.advanceTo(t, 1); A(t, { need: 5, home: 5, give: 0, invest: 40 }); t.prices.fund[1] = fund; t.prices.stock[1] = stock; return t; }
var t = fixed(10, 10); E.buy(t, 'stock', 2); t.prices.stock[1] = 14; E.buy(t, 'stock', 1);  // 成本 34，3 份
eq(t.stock, { units: 3, cost: 34 }, '3 份成本 34');
t.prices.stock[1] = 16; var r1 = E.sell(t, 'stock', 1); eq(r1.sell.cost, 11, '賣 1 份分到成本 11（34/3 四捨五入）');
eq(t.stock, { units: 2, cost: 23 }, '剩 2 份成本 23');
var r2 = E.sell(t, 'stock', 2); eq(r2.sell.cost, 23, '全賣拿走剩下的成本，一元不差');
E.adjust(t, 'invest', 0); E.adjust(t, 'want', 0); E.advanceTo(t, 2);
eq(t.buckets.invest, 34, '本金 34 全回投資筒'); eq(t.buckets.want, 48 - 34, '賺 14 進想要筒');
t = fixed(10, 10); E.buy(t, 'stock', 1); t.prices.stock[1] = 6; E.sell(t, 'stock', 1); var iv = t.buckets.invest; E.advanceTo(t, 2);
eq(t.buckets.invest - iv, 6, '10 元買、6 元賣：拿回 6 元'); eq(t.buckets.want, 0, '想要筒 0'); eq(t.weeks[1].extra, -4, '少掉的 4 元真的沒了');
okk(t.buckets.need === 5 && t.buckets.home === 5, '賠錢不碰其他筒');

/* 取消賣出、復原的限制 */
t = fixed(10, 10); E.buy(t, 'fund', 3); var b1 = t.ledger[t.ledger.length - 1]; var sl = E.sell(t, 'fund', 1);
eq(E.canUndo(t, b1.id), false, '賣過之後不能復原更早的買'); okk(E.undo(t, sl.entry.id).ok, '這週可以取消賣出');
eq(t.fund, { units: 3, cost: 30 }, '取消後份數與成本原樣'); okk(E.canUndo(t, b1.id), '取消賣出後又能復原買');
E.advanceTo(t, 2); eq(E.canUndo(t, b1.id), false, '過了週六不能復原');
t = mk({ invest: 500 }); E.advanceTo(t, 1); E.buy(t, 'stock', 6); var sl2 = E.sell(t, 'stock', 2); E.buy(t, 'stock', 2);
eq(E.canUndo(t, sl2.entry.id), false, '取消賣出會超過上限時不能取消'); eq(t.stock.units, 6, '還是 6 份');
// 拿回來：錢還在才拿得回來
t = mk(); E.advanceTo(t, 1); A(t, { need: 10, home: 5, give: 5, invest: 30 }); eq(t.ledger.length, 1, '分完記一筆'); E.buy(t, 'dep', 3);
eq(E.takeBack(t, ['invest']).err, 'none', '投資筒的錢用掉了，拿不回來'); E.undo(t, t.ledger[t.ledger.length - 1].id);
okk(E.takeBack(t, ['invest']).ok, '錢還在就能拿回來'); eq([t.buckets.invest, t.weeks[1].investIn, t.ledger.length], [25, 25, 1], '金額、放進投資、記帳都跟著退'); eq(t.ledger[0].type, 'buy', '分 50 元那一筆拿掉（還沒分完）');
eq(E.bagLeft(t), 5, '小袋子有 5 元'); okk(E.drop(t, 'home', 5).done, '再丟就又分完');

/* 四種硬幣 */
t = mk(); E.advanceTo(t, 1); E.syncBags(t, {}); eq(E.curBag(t).all, { 50: 0, 10: 2, 5: 4, 1: 10 }, '沒人填過：用設定表的那一組');
var L1 = {}; L1['2026-12-26'] = { c: { 50: 0, 10: 4, 5: 2, 1: 0 } };
okk(E.syncBags(t, L1), '填了就換'); eq(E.curBag(t).c, { 50: 0, 10: 4, 5: 2, 1: 0 }, '小袋子照填的');
eq(E.drop(t, 'need', 50).err, 'coin', '袋子裡沒有的不能丟'); eq(E.drop(t, 'want', 10).err, 'bucket', '想要筒不收零用錢');
okk(E.drop(t, 'need', 10).ok && E.drop(t, 'need', 10).ok && E.drop(t, 'need', 5).ok && E.drop(t, 'need', 5).ok, '需要筒放 30'); eq(E.drop(t, 'need', 10).err, 'min', '再丟的話別的筒湊不到 5 元');
okk(E.drop(t, 'give', 10).ok && E.drop(t, 'invest', 10).done, '剩下的分享、投資各 10'); eq(t.coins.need, { 50: 0, 10: 2, 5: 2, 1: 0 }, '筒裡就是丟進去的那幾顆');
t = mk(); E.advanceTo(t, 1); E.syncBags(t, { '2026-12-26': { c: { 50: 0, 10: 3, 5: 0, 1: 20 } } }); [10, 1, 1, 1].forEach(function (v) { okk(E.drop(t, 'need', v).ok, '丟 ' + v); }); eq(t.buckets.need, 13, '需要筒可以放 13 元（不必是 5 的倍數）');
eq(E.coinsProblem({ 50: 1 }), 'split', '一顆 50 元分不出三個筒'); eq(E.coinsProblem({ 10: 4, 5: 1 }), 'sum', '不是 50 元'); eq(E.coinsProblem({ 10: 5 }), '', '五顆 10 元可以'); eq(E.coinsProblem({ 10: 1, 5: 1, 1: 35 }), '', '零錢可以');
eq(E.splitOk({ 10: 1, 1: 9 }, [5, 5, 5]), false, '10＋九顆 1 元分不出三份 5 元'); eq(E.splitOk({ 5: 2, 1: 5 }, [5, 5, 5]), true, '5、5、五顆 1 元');
// 沿用上一週；「這週不給」不沿用、也不會被沿用
var L2 = { '2026-12-26': { c: { 10: 5 } }, '2027-01-09': { skip: true } };
t = mk(); E.advanceTo(t, 4); E.syncBags(t, L2); eq(t.bags.map(function (b) { return b.week; }), [1, 2, 4], '第 3 週不給，其他照發'); eq(t.bags[1].all[10], 5, '第 2 週沿用第 1 週'); eq(t.bags[2].all[10], 5, '第 4 週跳過「不給」，沿用第 1 週那組'); okk(t.weeks[3].noAllow, '記下第 3 週沒發');
// 事後改
t = mk(); E.advanceTo(t, 1); E.syncBags(t, L1); E.drop(t, 'need', 10); okk(E.syncBags(t, { '2026-12-26': { c: { 10: 3, 5: 4 } } }), '已經丟一顆 10 元，改成 3 顆 10'); eq(E.curBag(t).c, { 50: 0, 10: 2, 5: 4, 1: 0 }, '扣掉已經丟的'); eq(t.buckets.need, 10, '丟進去的不動');
okk(E.syncBags(t, { '2026-12-26': { c: { 5: 10 } } }) && E.curBag(t).clash, '新的一組沒有 10 元：標記要他先拿回來'); eq(E.curBag(t).c[10], 2, '小袋子先不變');
E.takeBack(t, ['need']); E.syncBags(t, { '2026-12-26': { c: { 5: 10 } } }); eq([E.curBag(t).c[5], E.curBag(t).clash], [10, false], '拿回來就換成新的');
E.syncBags(t, { '2026-12-26': { skip: true } }); eq([t.bags.length, t.weeks[1].noAllow], [0, true], '改成不給：袋子收走'); E.syncBags(t, { '2026-12-26': { c: { 10: 5 } } }); eq([t.bags.length, t.weeks[1].noAllow], [1, false], '改回要給');
E.drop(t, 'need', 10); E.syncBags(t, { '2026-12-26': { skip: true } }); eq([t.buckets.need, E.curBag(t).clash], [10, true], '丟過才改不給：不收回，只標記');
// 找零
t = mk({ invest: 25 }); E.advanceTo(t, 1); eq(t.coins.invest, { 50: 0, 10: 2, 5: 1, 1: 0 }, '25 元＝10、10、5'); t.prices.stock[1] = 13; E.buy(t, 'stock', 1); eq([t.buckets.invest, E.sumCoins(t.coins.invest)], [12, 12], '湊不剛好就換零錢，總額不差');
E.undo(t, t.ledger[t.ledger.length - 1].id); eq(t.coins.invest, { 50: 0, 10: 2, 5: 1, 1: 0 }, '復原後硬幣也原樣');
// 對帳只套一次、存檔檢查
t = mk(); E.advanceTo(t, 1); eq(E.applyAdjusts(t, [{ id: 'a1', bucket: 'need', to: 33 }]), 1, '對帳'); eq(E.applyAdjusts(t, [{ id: 'a1', bucket: 'need', to: 33 }]), 0, '同一筆不再套'); eq(t.buckets.need, 33, '改成 33'); okk(E.checkState(JSON.parse(JSON.stringify(t))), '存檔讀回來是好的'); t.buckets.need = 34; eq(E.checkState(t), false, '金額和硬幣對不起來要擋');
// 設定表
var KV = { allowance: '50', min_each: '5', need_line: '100', max_goals: '2', dep_price: '10', dep_back: '11', dep_weeks: '4', dep_cap: '20', fund_start: '10', fund_min: '5', fund_max: '20', fund_cap: '12', stock_start: '10', stock_min: '3', stock_max: '30', stock_cap: '6', month_weeks: '4', quarter_weeks: '13', budget_month: '200', coins_default: '10x2 5x4 1x10' };
var MV = [['fund', 1, 50], ['fund', 0, 30], ['fund', -1, 20], ['stock', 4, 10], ['stock', 2, 25], ['stock', 1, 20], ['stock', 0, 10], ['stock', -1, 10], ['stock', -2, 15], ['stock', -3, 10]].map(function (x) { return { prod: x[0], move: String(x[1]), pct: String(x[2]) }; });
var before = JSON.stringify(R); E.setRules(KV, MV); eq(JSON.stringify(R), before, '設定表的數字＝規則書的數字');
function bad(o, mv, msg) { var kv = Object.assign({}, KV, o), er = ''; try { E.setRules(kv, mv || MV); } catch (e) { er = e.name; } eq(er, 'RulesError', msg); eq(JSON.stringify(R), before, msg + '：規則不變'); }
bad({ allowance: '' }, null, '漏填'); bad({ dep_cap: '2.5' }, null, '不是整數'); bad({ coins_default: '50x1' }, null, '預設硬幣分不出三筒'); bad({}, MV.slice(1), '百分比不是 100');

/* 持有上限 */
t = mk({ invest: 1000 }); E.advanceTo(t, 1);
eq(E.buy(t, 'dep', 21).err, 'cap', '定存 21 份超過上限'); okk(E.buy(t, 'dep', 20).ok, '定存 20 份'); eq(E.buy(t, 'dep', 1).err, 'cap', '第 21 份');
eq(E.buy(t, 'fund', 13).err, 'cap', '基金 13 份'); okk(E.buy(t, 'fund', 12).ok, '基金 12 份'); eq(E.canBuy(t, 'fund'), 0, '基金買滿');
eq(E.buy(t, 'stock', 7).err, 'cap', '股票 7 份'); okk(E.buy(t, 'stock', 6).ok, '股票 6 份');
E.sell(t, 'stock', 2); eq(E.canBuy(t, 'stock') >= 1, true, '賣掉後空出名額');

/* 定存：放滿 4 週拿回 11 元 */
t = mk(); E.advanceTo(t, 1); A(t, { need: 5, home: 5, give: 0, invest: 40 }); E.buy(t, 'dep', 4);
E.advanceTo(t, 4); eq(t.dep.length, 4, '第 4 週還沒到期'); eq(E.weekReport(t, 3).depLeft, { 1: 4 }, '還剩 1 週');
eq(E.nextCash(t).total, 44, '下週六到期 44 元');
E.advanceTo(t, 5); eq(t.dep.length, 0, '第 5 週到期'); eq(t.buckets.want, 4, '利息 4 元進想要筒'); eq(t.buckets.invest, 40, '本金 40 回投資筒');
eq(E.weekReport(t, 4).pl.dep, 4, '到期那週賺 4'); eq(E.weekReport(t, 4).payouts[0].cash, 44, '發 44 元');

/* 錯過好幾週 */
t = mk(); E.advanceToDate(t, '2027-01-20'); eq(t.week, 4, '一次補到第 4 週'); sync(t); eq(open(t), [1, 2, 3, 4], '四袋 50 元都等著分'); eq(E.closedWeeks(t), 3, '結了 3 週');
eq(E.advanceToDate(t, '2026-12-01'), 0, '日期倒退不會倒帳');

/* 記帳、目標 */
t = mk({ need: 30, want: 25 }); E.advanceTo(t, 1);
eq(E.spend(t, 'need', 31, '文具').err, 'cash', '不能超過筒裡的錢'); okk(E.spend(t, 'need', 12, '文具', 'pencil').ok, '記一筆'); eq(t.buckets.need, 18, '需要筒剩 18');
okk(E.addGoal(t, { name: '戰鬥陀螺', icon: 'top', price: 20 }).ok, '目標一'); okk(E.addGoal(t, { name: '書', icon: 'book', price: 30 }).ok, '目標二'); eq(E.addGoal(t, { name: '三', price: 5 }).err, 'full', '最多 2 個');
var gp = E.goalProgress(t); eq([gp[0].have, gp[1].have], [20, 5], '錢先算給第一個目標'); E.swapGoals(t); gp = E.goalProgress(t); eq([gp[0].name, gp[0].have, gp[1].have], ['書', 25, 0], '換順序');
eq(E.buyGoal(t, t.goals[0].id).err, 'cash', '還沒存到'); var gid = t.goals[1].id; var bg = E.buyGoal(t, gid); okk(bg.ok, '買下第二個目標'); eq(t.buckets.want, 5, '想要筒剩 5'); eq(t.goals.length, 1, '剩一個目標');
okk(E.undo(t, bg.entry.id).ok, '這週可以復原'); eq(t.buckets.want, 25, '錢回來'); eq(t.goals.length, 2, '目標回來');
okk(E.adjust(t, 'need', 20, '數硬幣').ok, '大人對帳'); eq(t.buckets.need, 20, '改成 20');

/* 月報、季報 */
t = mk({ seed: 'report' }); var w;
for (w = 1; w <= 14; w++) { E.advanceTo(t, w); A(t, { need: 5, home: 5, give: 0, invest: 40 }); if (w % 2) E.buy(t, 'dep', 1); E.buy(t, 'fund', E.canBuy(t, 'fund') > 0 ? 1 : 0); E.buy(t, 'stock', E.canBuy(t, 'stock') > 0 ? 1 : 0); }
eq(E.monthsReady(t), 3, '14 週結了 13 週：3 份月報'); eq(E.quartersReady(t), 1, '1 份季報');
var m1 = E.monthReport(t, 1), sumPl = 0, sumIn = 0;
for (w = 1; w <= 4; w++) { var x = E.weekReport(t, w); sumPl += x.pl.total; sumIn += x.investIn; }
eq(m1.pl.total, sumPl, '月報賺賠＝四週週報相加'); eq(m1.investIn, sumIn, '月報放進投資＝四週相加'); eq(m1.investIn, 160, '每週 40 共 160');
eq([m1.from, m1.to], ['2026-12-26', '2027-01-22'], '第一個月的日期');
var q1 = E.quarterReport(t, 1); eq(q1.series.fund.length, 14, '走勢圖 14 個點'); eq(q1.series.stock[0], 10, '從 10 元開始'); okk(q1.insurance, '第一次季報講保險');
eq(E.monthReport(t, 4), null, '第 4 個月還沒滿'); eq(E.quarterReport(t, 2), null, '第二季還沒有');
okk(m1.best.every(function (n) { return m1.pl[n] > 0; }) && m1.worst.every(function (n) { return m1.pl[n] < 0; }), '最賺要是正的、最賠要是負的');

/* 帳要對得起來：隨機操作一年，每一步都檢查
   四筒 + 爸爸保管的本金 = 開始的錢 + 分進來的 + 實現的賺賠 − 花掉的 ± 對帳 */
(function () {
  var run, ok1 = true, total = 0;
  for (run = 0; run < 300 && ok1; run++) {
    var st = mk({ seed: 'inv' + run, need: run % 7, invest: run % 13 }), init = st.buckets.need + st.buckets.invest, alloc = 0, spent = 0, realized = 0, rnd = function (n) { return Math.floor(E.rand01('ops' + run, 'r', total++) * n); }, wk, i;
    for (wk = 1; wk <= 52 && ok1; wk++) {
      var before = st.weeks[wk - 1] ? null : null; E.advanceTo(st, wk);
      if (wk > 1) realized += st.weeks[wk - 1].extra;
      var set = [{ 10: 5 }, { 10: 2, 5: 4, 1: 10 }, { 5: 10 }, { 10: 1, 5: 1, 1: 35 }, { 10: 4, 5: 2 }][rnd(5)], lw = {}; lw[E.weekStart(st, wk)] = rnd(12) ? { c: set } : { skip: true }; E.syncBags(st, lw);
      var bg = E.curBag(st), guard = 0;
      while (bg && !bg.done && guard++ < 9000) { var v = E.KINDS[rnd(4)], bk0 = ['need', 'home', 'give', 'invest', 'invest'][rnd(5)]; if (E.drop(st, bk0, v).ok) alloc += v; if (rnd(25) === 0) { var tb = E.takeBack(st, [bk0]); if (tb.ok) alloc -= tb.v; } }
      if (bg && !bg.done) { ok1 = false; console.log('分不完', run, wk, JSON.stringify(bg)); }
      for (i = 0; i < 6; i++) {
        var a = rnd(9), p = ['dep', 'fund', 'stock'][rnd(3)], res;
        if (a < 4) { var n = E.canBuy(st, p); if (n) E.buy(st, p, 1 + rnd(n)); }
        else if (a < 6 && p !== 'dep' && st[p].units) E.sell(st, p, 1 + rnd(st[p].units));
        else if (a === 6) { var b = E.BUCKETS[rnd(5)]; if (st.buckets[b] > 0) { var amt = 1 + rnd(st.buckets[b]); if (E.spend(st, b, amt, 't').ok) spent += amt; } }
        else if (a === 7 && st.ledger.length) { var e = st.ledger[st.ledger.length - 1 - rnd(Math.min(4, st.ledger.length))]; if (E.canUndo(st, e.id)) { res = E.undo(st, e.id); if (res.ok) { if (e.type === 'spend') spent -= e.amount; } } }
        if (!E.checkState(st)) { ok1 = false; console.log('存檔檢查不過', run, wk); break; } var bk = st.buckets, sumB = bk.need + bk.home + bk.give + bk.invest + bk.want, lhs = sumB + E.custody(st), rhs = init + alloc + realized - spent;
        if (lhs !== rhs || E.BUCKETS.some(function (k) { return bk[k] < 0 || bk[k] % 1; }) || st.fund.cost < 0 || st.stock.cost < 0 || st.fund.units > 12 || st.stock.units > 6 || st.dep.length > 20 || (st.fund.units === 0 && st.fund.cost !== 0) || (st.stock.units === 0 && st.stock.cost !== 0)) { ok1 = false; console.log('invariant broken run', run, 'week', wk, lhs, rhs, JSON.stringify(st.buckets), st.fund, st.stock); break; }
      }
    }
    // 每週賺賠相加 = 實現的 + 還沒實現的
    if (ok1) { var plSum = 0, ww; for (ww = 1; ww < st.week; ww++) plSum += st.weeks[ww].pl.fund + st.weeks[ww].pl.stock + st.weeks[ww].pl.dep; var unreal = st.fund.units * st.prices.fund[st.week] - st.fund.cost + st.stock.units * st.prices.stock[st.week] - st.stock.cost, pend = st.sells.reduce(function (a2, x2) { return a2 + x2.units * x2.price - x2.cost; }, 0);
      if (plSum !== realized + unreal + pend) { ok1 = false; console.log('P/L identity broken', run, plSum, realized, unreal, pend); } }
  }
  okk(ok1, '300 次隨機操作一年，帳都對得起來');
})();

/* 存檔再讀回（JSON）後照樣能算 */
t = mk({ seed: 'json' }); E.advanceTo(t, 3); A(t, { need: 5, home: 5, give: 0, invest: 40 }); E.buy(t, 'fund', 2);
var t2 = JSON.parse(JSON.stringify(t)); E.advanceTo(t, 9); E.advanceTo(t2, 9); eq(t2.prices, t.prices, '存檔讀回後價格一樣'); eq(t2.buckets, t.buckets, '四筒一樣');

/* 大人區「下一個週六要給的現金」：每一筆有本金與多付 */
t = mk({ seed: 'nc' }); E.advanceTo(t, 1); A(t, { need: 5, home: 5, give: 0, invest: 40 }); E.buy(t, 'dep', 1); E.buy(t, 'stock', 2);
E.advanceTo(t, 4); sync(t); while (open(t).length) A(t, { need: 5, home: 5, give: 0, invest: 40 });
E.sell(t, 'stock', 2); var ncl = E.nextCash(t).list, sp = t.prices.stock[4] * 2;
eq(ncl.length, 2, '下週六有兩筆：賣出與定存到期');
eq([ncl[0].toInvest, ncl[0].toWant], [Math.min(20, sp), Math.max(0, sp - 20)], '賣出那一筆：本金與多付');
eq([ncl[1].kind, ncl[1].toInvest, ncl[1].toWant], ['dep', 10, 1], '定存到期：本金 10、多付 1');

console.log('\n通過', pass, '項；失敗', failN, '項');
process.exit(failN ? 1 : 0);
