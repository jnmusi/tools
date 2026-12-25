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
eq(wr.depLeft, { 3: 2 }, '2 份定存還剩 3 週'); eq(wr.buckets.invest, 40, '週報的投資筒：買了的錢還在筒裡');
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
eq(E.coinsProblem({ 50: 1 }), 'split', '一顆 50 元分不出三個筒'); eq(E.coinsProblem({ 10: 4, 5: 1 }, 50), 'sum', '不是 50 元'); eq(E.coinsProblem({ 10: 5 }), '', '五顆 10 元可以'); eq(E.coinsProblem({ 10: 1, 5: 1, 1: 35 }), '', '零錢可以');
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
t = mk({ invest: 25 }); E.advanceTo(t, 1); eq(t.coins.invest, { 50: 0, 10: 2, 5: 1, 1: 0 }, '25 元＝10、10、5'); t.prices.stock[1] = 13; E.buy(t, 'stock', 1); eq([t.buckets.invest, E.sumCoins(t.coins.invest)], [12, 25], '買了以後硬幣不動：可以用 12、筒裡 25'); eq([E.custody(t), E.jarTotal(t, 'invest'), E.checkState(t)], [13, 25, true], '投資中 13');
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

/* ---------- 審查退回後補的：跨週對帳、跨週不給、兩台合併、漏開（2026-12-25） ---------- */
(function () {
  var RUN = { id: 'r', seed: 'A', startYmd: '2027-01-02', need: 0, home: 0, give: 0, invest: 10, want: 0 }, C = { 50: 0, 10: 2, 5: 4, 1: 10 };
  function live(o) { return Object.assign({ v: 1, run: RUN, weeks: {}, adjusts: [] }, o || {}); }
  function cp(o) { return JSON.parse(JSON.stringify(o)); }
  function strip(s) { s = cp(s); delete s.ops; delete s.rev; delete s.hist; s.ledger.forEach(function (e) { delete e.t; }); return s; }
  // 1. 對帳跨週：1/2 買定存，1/28 對帳投資筒 0→2，1/30 才開
  var L = live(), a = E.fromRun(RUN), b, x; E.applyLive(a, L, '2027-01-02'); E.buy(a, 'dep', 1); b = cp(a);
  L.adjusts = [{ id: 'j1', bucket: 'invest', to: 12, day: '2027-01-28' }];
  E.applyLive(a, L, '2027-01-30'); eq(a.buckets.invest, 12, '對帳跨週：下個星期六發的 10 元沒有被蓋掉');
  E.applyLive(b, L, '2027-01-28'); eq([b.buckets.invest, E.jarTotal(b, 'invest')], [2, 12], '對帳當週先開：可以用 2、筒裡 12'); E.applyLive(b, L, '2027-01-30'); eq([b.buckets, b.weeks, b.ledger.map(function (e) { return [e.type, e.week]; }).sort()], [a.buckets, a.weeks, a.ledger.map(function (e) { return [e.type, e.week]; }).sort()], '有沒有在那週開過，結果一樣');
  x = E.fromRun(RUN); E.applyLive(x, live(), '2027-01-02'); E.buy(x, 'dep', 1); E.applyLive(x, live(), '2027-01-30'); eq(x.buckets.invest, 10, '還沒收到對帳就跨週'); E.applyLive(x, L, '2027-01-30'); eq(x.buckets.invest, 12, '跨週後才收到對帳，補差額'); eq(x.weeks[4].snap.invest, 12, '週報的數字一起改');
  eq(E.checkState(x), true, '存檔檢查');
  x = E.fromRun(RUN); L.adjusts = [{ id: 'j2', bucket: 'need', to: 7, day: '2027-01-09' }]; E.applyLive(x, L, '2027-01-02'); eq(x.buckets.need, 0, '還沒到的對帳先不套');
  // 2. 這週不給：他先開過、沒丟，大人之後才按
  var W = {}; W['2027-01-02'] = { skip: true };
  a = E.fromRun(RUN); E.applyLive(a, live(), '2027-01-02'); E.applyLive(a, live({ weeks: W }), '2027-01-09');
  eq([!!E.bagOf(a, 1), a.weeks[1].noAllow, !!E.bagOf(a, 2)], [false, true, true], '不給跨週還有效，下一週照常');
  // 先丟一部分，大人才按不給：同一週請他拿回來，拿完就乾淨
  a = E.fromRun(RUN); E.applyLive(a, live(), '2027-01-02'); E.drop(a, 'need', 10); E.drop(a, 'invest', 5); E.applyLive(a, live({ weeks: W }), '2027-01-02'); eq(E.curBag(a).clash, true, '同一週：請他拿回來');
  b = cp(a); E.takeBack(a, ['need']); E.takeBack(a, ['invest']); E.applyLive(a, live({ weeks: W }), '2027-01-02'); eq([E.curBag(a), a.weeks[1].noAllow, a.buckets.need], [null, true, 0], '拿完就沒有袋子，也不再提示');
  E.applyLive(b, live({ weeks: W }), '2027-01-09'); eq([E.curBag(b).week, E.curBag(b).clash, b.weeks[1].given, b.buckets.need, b.buckets.invest], [2, false, 15, 10, 15], '過了那一週：已經丟的算數，剩下的收掉');
  // 改回要給：他開過「不給」的頁面，過了那一週才再開
  a = E.fromRun(RUN); E.applyLive(a, live({ weeks: W }), '2027-01-02'); E.applyLive(a, live(), '2027-01-09'); eq([E.curBag(a).week, E.bagLeft(a), a.weeks[1].noAllow], [1, 50, false], '改回要給，跨週也拿得到');
  // 他開過之後大人才填硬幣，跨週也換得到
  W = {}; W['2027-01-02'] = { c: { 10: 5 } }; a = E.fromRun(RUN); E.applyLive(a, live(), '2027-01-02'); E.applyLive(a, live({ weeks: W }), '2027-01-09'); eq(E.bagOf(a, 1).c[10], 5, '跨週換硬幣');
  // 上一週丟進投資筒的，這一週也拿得回來
  a = E.fromRun(RUN); E.applyLive(a, live(), '2027-01-02'); E.drop(a, 'invest', 5); E.applyLive(a, live(), '2027-01-09'); eq([E.takeBack(a, ['invest']).ok, a.weeks[1].investIn, a.weeks[2].investIn], [true, 0, 0], '上週丟的投資可以拿回來');
  // 3. 合併：做過的不重做，沒進去的補做
  function dev(s, name) { var o = { s: s, ops: [], go: function (f) { return E.doOp(o.s, o.ops, name, f, [].slice.call(arguments, 1)); } }; return o; }
  var L0 = live(), base = E.fromRun(RUN); E.applyLive(base, L0, '2027-01-02');
  var A = dev(cp(base), 'A'), r; A.go('drop', 'need', 10); var cloud = cp(A.s); A.go('drop', 'need', 5); A.go('drop', 'need', 5); r = E.replay(cloud, A.ops, L0, '2027-01-02');
  eq([r.state.buckets.need, r.redo, r.failed], [20, 2, 0], '回應斷掉：第一顆不重做，後面兩顆補上'); eq(strip(r.state), strip(A.s), '跟平板上看到的一樣');
  A = dev(cp(base), 'A'); var B = dev(cp(base), 'B'); B.go('addGoal', { name: '書', icon: 'x', price: 20 }); A.go('drop', 'need', 5); A.go('addGoal', { name: '球', icon: 'y', price: 30 }); var gid = A.s.goals[0].id; A.go('buy', 'dep', 1); A.go('undo', A.s.ledger[A.s.ledger.length - 1].id); A.go('removeGoal', gid);
  r = E.replay(cp(B.s), A.ops, L0, '2027-01-02'); eq([r.state.buckets.need, r.state.goals.map(function (g) { return g.name; }), r.state.dep.length, r.failed], [5, ['書'], 0, 0], '兩台都動：編號對得上，刪的是自己那個目標'); eq(E.checkState(r.state), true, '合併後存檔檢查');
  var again = E.replay(r.state, A.ops, L0, '2027-01-02'); eq([again.redo, again.state.buckets.need], [0, 5], '再合併一次不會重複');
  // 星期五離線丟，星期六才連上；別台已經到星期六
  A = dev(cp(base), 'A'); A.go('drop', 'need', 10); A.go('buy', 'dep', 1); B = dev(cp(base), 'B'); E.applyLive(B.s, L0, '2027-01-09'); B.go('markSeen', 2); r = E.replay(cp(B.s), A.ops, L0, '2027-01-09');
  eq([r.state.buckets.need, r.state.dep.length, r.failed, r.state.week], [10, 0, 1, 2], '別台已經換週：硬幣補上，舊價錢的買賣不重做、會回報');
  A = dev(cp(base), 'A'); A.go('drop', 'need', 10); A.go('buy', 'dep', 1); E.applyLive(A.s, L0, '2027-01-30'); r = E.replay(cp(base), A.ops, L0, '2027-01-30'); eq(strip(r.state), strip(A.s), '雲端還在上一週：先回到那一週重做，再補到今天');
  // 先丟、再對帳：重做時順序不變
  var now = 0, T0 = Date.parse('2027-01-02T09:00:00+08:00'), at = function (m) { return new Date(T0 + m * 60000).toISOString(); }; E.setClock(function () { return T0 + now * 60000; });
  function adj(b, to, m, id) { return { id: id || 'k' + b + m, bucket: b, to: to, at: at(m), day: '2027-01-02' }; }
  now = 0; A = dev(cp(base), 'A'); now = 1; A.go('drop', 'need', 5); var LA = live({ adjusts: [adj('need', 9, 2)] }); now = 3; E.applyLive(A.s, LA, '2027-01-02'); now = 4; A.go('drop', 'need', 5);
  r = E.replay(cp(base), A.ops, LA, '2027-01-02'); eq([A.s.buckets.need, r.state.buckets.need], [14, 14], '丟、對帳、再丟，重做後一樣');
  // 複審必修 1：離線丟 25 元、關頁；大人數到 45（底子 20）；隔天重開
  var RN = Object.assign({}, RUN, { need: 20 }), LN = function (o) { return live(Object.assign({ run: RN }, o || {})); }, bn = E.fromRun(RN); now = 0; E.applyLive(bn, LN(), '2027-01-02');
  A = dev(cp(bn), 'A'); now = 1; A.go('drop', 'need', 10); A.go('drop', 'need', 10); A.go('drop', 'need', 5); LA = LN({ adjusts: [adj('need', 45, 30)] }); now = 1440;
  r = E.replay(cp(bn), A.ops, LA, '2027-01-03'); eq(r.state.buckets.need, 45, '對帳前還沒寫上雲端的動作不會多算一次（關頁重開）'); E.applyLive(A.s, LA, '2027-01-03'); eq(A.s.buckets.need, 45, '沒關頁也一樣');
  // 複審必修 2：人在筒裡，大人對帳 20→22，他接著丟 10、5，回家才收到
  A = dev(cp(bn), 'A'); LA = LN({ adjusts: [adj('need', 22, 5)] }); now = 6; A.go('drop', 'need', 10); now = 7; A.go('drop', 'need', 5); now = 8; E.applyLive(A.s, LA, '2027-01-02'); eq([A.s.buckets.need, E.checkState(A.s)], [37, true], '對帳之後丟的 15 元還在');
  eq(E.replay(cp(bn), A.ops, LA, '2027-01-02').state.buckets.need, 37, '關頁重開也一樣'); var le = A.s.ledger.filter(function (e) { return e.type === 'adjust'; })[0]; eq([le.from, le.to], [20, 22], '小帳本寫 20 改成 22');
  A = dev(cp(bn), 'A'); now = 6; A.go('spend', 'need', 10, 't'); now = 9; eq(E.replay(cp(bn), A.ops, LA, '2027-01-02').state.buckets.need, 12, '對帳之後拿 10 元出來用：剩 12');
  // 對帳先加了錢，他再拿去用（沒有對帳就不夠）
  LA = LN({ adjusts: [adj('need', 40, 5)] }); A = dev(cp(bn), 'A'); now = 5.5; E.applyLive(A.s, LA, '2027-01-02'); now = 6; A.go('spend', 'need', 35, 't'); eq(E.replay(cp(bn), A.ops, LA, '2027-01-02').state.buckets.need, 5, '先對帳才夠用的也重做得出來');
  // 同一筒對兩次帳，中間有丟
  LA = LN({ adjusts: [adj('need', 22, 5, 'x1'), adj('need', 30, 15, 'x2')] }); A = dev(cp(bn), 'A'); now = 10; A.go('drop', 'need', 5); now = 20; A.go('drop', 'need', 10); now = 21; E.applyLive(A.s, LA, '2027-01-02'); eq(A.s.buckets.need, 40, '兩次對帳：以後面那次數到的 30 加上之後丟的 10');
  // 投資筒：對帳後才買、才結算
  LA = live({ adjusts: [adj('invest', 12, 5)] }); A = dev(cp(base), 'A'); now = 6; A.go('buy', 'dep', 1); now = 7; E.applyLive(A.s, LA, '2027-01-02'); eq([A.s.buckets.invest, E.jarTotal(A.s, 'invest'), E.checkState(A.s)], [2, 12, true], '投資筒對帳後買定存：筒裡 12、可以用 2');
  // 複審必修 3：前面的買做不了，後面的「不買了」不能取消別台的
  now = 0; B = dev(cp(base), 'B'); now = 1; B.go('buy', 'stock', 1); A = dev(cp(base), 'A'); now = 2; A.go('buy', 'fund', 1); A.go('undo', A.s.ledger[A.s.ledger.length - 1].id); r = E.replay(cp(B.s), A.ops, L0, '2027-01-02'); eq([r.state.stock.units, r.state.fund.units, r.failed], [1, 0, 2], '別台買的股票還在');
  var b30 = E.fromRun(Object.assign({}, RUN, { need: 20 })); E.applyLive(b30, L0, '2027-01-02'); B = dev(cp(b30), 'B'); B.go('spend', 'need', 15, '書'); A = dev(cp(b30), 'A'); A.go('spend', 'need', 10, 't'); A.go('undo', A.s.ledger[A.s.ledger.length - 1].id); r = E.replay(cp(B.s), A.ops, L0, '2027-01-02'); eq(r.state.buckets.need, 5, '別台花掉的不會被還回去');
  B = dev(cp(base), 'B'); B.go('addGoal', { name: '書', icon: 'x', price: 20 }); B.go('addGoal', { name: '球', icon: 'x', price: 20 }); A = dev(cp(base), 'A'); A.go('addGoal', { name: '車', icon: 'x', price: 20 }); A.go('removeGoal', A.s.goals[0].id); r = E.replay(cp(B.s), A.ops, L0, '2027-01-02'); eq(r.state.goals.length, 2, '別台的目標不會被刪');
  // 隨機：一台平板斷斷續續上線，大人中途對帳。拿一份「每顆硬幣都數過」的實體帳比對
  var bads = 0, q, tm; for (q = 0; q < 300; q++) {
    var rr = function (k) { return E.rand01('adj' + q, 'z', k); }, c = 0, real = 20, cl2 = cp(bn), lv = LN(), D = dev(cp(bn), 'D' + q); now = 0;
    for (k = 0; k < 40; k++) { now += 1; var z = rr(++c);
      if (z < .45) { var w0 = D.s.buckets.need; if (D.go('drop', 'need', E.KINDS[Math.floor(rr(++c) * 4)]).ok) real += D.s.buckets.need - w0; }
      else if (z < .6 && D.s.buckets.need) { if (D.go('spend', 'need', 1 + Math.floor(rr(++c) * Math.min(9, D.s.buckets.need - .01)), 't').ok) real -= D.s.ledger[D.s.ledger.length - 1].amount; }
      else if (z < .72) { real = Math.max(0, real + Math.floor(rr(++c) * 7) - 3); lv = cp(lv); lv.adjusts.push(adj('need', real, now, 'q' + k)); now += .5; if (rr(++c) < .5) E.applyLive(D.s, lv, '2027-01-02'); else if (D.s.buckets.need > real) { E.applyLive(D.s, lv, '2027-01-02'); } }
      else if (z < .84) { E.applyLive(D.s, lv, '2027-01-02'); cl2 = cp(D.s); }
      else if (z < .92) { var rp = E.replay(cp(cl2), D.ops, lv, '2027-01-02'); D.s = rp.state; if (rp.failed) { bads += .001; } } }
    E.applyLive(D.s, lv, '2027-01-02'); if (D.s.buckets.need !== real || !E.checkState(D.s)) { bads++; if (bads < 3) console.log('對帳隨機', q, D.s.buckets.need, real); } }
  eq(bads, 0, '300 局斷線、重開、中途對帳：頁面永遠等於實際數到的'); E.setClock(null);
  // 隨機：兩台輪流離線亂按，合併後帳還是對
  var bad = 0, i, k, n; for (i = 0; i < 200; i++) { A = dev(cp(base), 'A' + i); B = dev(cp(base), 'B' + i); [A, B].forEach(function (d, di) { for (k = 0; k < 25; k++) { n = E.rand01('mg' + i, 'd' + di, k); var v = E.KINDS[Math.floor(n * 97) % 4], bk = ['need', 'home', 'give', 'invest'][Math.floor(n * 1013) % 4]; if (n < .6) d.go('drop', bk, v); else if (n < .7) d.go('takeBack', [bk]); else if (n < .8) d.go('buy', ['dep', 'fund', 'stock'][Math.floor(n * 7919) % 3], 1); else if (n < .9 && d.s.buckets.need) d.go('spend', 'need', 1, 't'); else if (d.s.ledger.length) d.go('undo', d.s.ledger[d.s.ledger.length - 1].id); } });
    r = E.replay(cp(A.s), B.ops, L0, '2027-01-02').state; var bg = r.bags[0], sp = 0; r.ledger.forEach(function (e) { if (e.type === 'spend' && !e.undone) sp += e.amount; }); var tot = E.BUCKETS.reduce(function (m, q) { return m + r.buckets[q]; }, 0) + E.custody(r) + E.sumCoins(bg.c) + sp; if (tot !== 60 || !E.checkState(r)) bad++; }
  eq(bad, 0, '200 次兩台亂按再合併，總數都是 60 元');
  // 5. 第 3 週才第一次開
  a = E.fromRun(RUN); E.applyLive(a, live(), '2027-01-16'); eq([a.seen, a.week, a.bags.reduce(function (m, g) { return m + E.sumCoins(g.all); }, 0)], [0, 3, 150], '第 3 週才開：三袋 150 元');
})();

/* ---------- 規則書 v0.6：買了的錢留在投資筒裡，星期六只結算差額 ---------- */
(function () {
  function go(p2, n) { var s = E.newState({ run: 'x', seed: 'k', startYmd: '2027-01-02', invest: 30 }); E.advanceTo(s, 1); E.buy(s, 'stock', 2); E.advanceTo(s, 2); s.prices.stock[2] = p2; E.sell(s, 'stock', n || 2); return s; }
  var s = go(13); eq([s.buckets.invest, E.custody(s), E.sumCoins(s.coins.invest)], [10, 20, 30], '按賣出那一刻，筒裡一樣 30 元');
  eq([E.nextCash(s).list[0].toWant, E.nextCash(s).list[0].lose], [6, 0], '下個星期六：放 6 元進想要筒'); E.advanceTo(s, 3); eq([s.buckets.invest, E.sumCoins(s.coins.invest), s.buckets.want, E.checkState(s)], [30, 30, 6, true], '賺：投資筒還是 30，想要筒多 6');
  s = go(9); E.advanceTo(s, 3); eq([s.buckets.invest, E.sumCoins(s.coins.invest), s.buckets.want, s.weeks[2].payouts[0].lose, E.checkState(s)], [28, 28, 0, 2, true], '賠：從投資筒拿出 2 元（換零錢），剩 28');
  s = go(10); E.advanceTo(s, 3); eq([s.buckets.invest, s.buckets.want, s.weeks[2].payouts[0].lose], [30, 0, 0], '沒賺沒賠：都不用動');
  s = E.newState({ run: 'x', seed: 'k', startYmd: '2027-01-02', invest: 30 }); E.advanceTo(s, 1); E.buy(s, 'dep', 2); E.advanceTo(s, 4); eq([s.buckets.invest, E.jarTotal(s, 'invest')], [10, 30], '定存放著時筒裡一樣 30'); E.advanceTo(s, 5); eq([s.buckets.invest, E.sumCoins(s.coins.invest), s.buckets.want], [30, 30, 2], '定存到期：本金不動，想要筒多 2');
  eq(E.spend((s = go(9)), 'invest', 11, 't').ok, false, '投資中的錢不能拿去用'); eq(E.spend(s, 'invest', 10, 't').ok, true, '可以用的可以拿'); eq([E.sumCoins(s.coins.invest), E.checkState(s)], [20, true], '拿完筒裡剩投資中的 20');
  E.adjust(s, 'invest', 5); eq(E.jarTotal(s, 'invest'), 20, '對帳不能比投資中的少');
  s = go(13, 1); E.undo(s, s.ledger[s.ledger.length - 1].id); E.advanceTo(s, 3); eq([s.stock.units, E.jarTotal(s, 'invest'), E.checkState(s)], [2, 30, true], '不賣了：照舊');
})();

/* ---------- 第三次審查找到的：離線時對帳後拿回硬幣、停在筒裡過夜到星期六、好幾筆對帳連著算 ---------- */
(function () {
  var cp = function (o) { return JSON.parse(JSON.stringify(o)); }, T = function (x) { return new Date(x).getTime(); }, now = T('2027-01-09T10:00:00'); E.setClock(function () { return now; });
  var RUN = { id: 'r3', seed: 'k', startYmd: '2027-01-02', need: 0, home: 0, give: 0, invest: 20, want: 5 }, adj = function (b, to, x) { return { id: b + x, bucket: b, to: to, day: x.slice(0, 10), at: new Date(x).toISOString() }; };
  // 1. 星期六放 10 元進需要筒 → 大人數到 10（平板離線，不知道）→ 他拿回來 → 關掉重開
  var s = E.fromRun(RUN), L = { run: RUN, weeks: {}, adjusts: [] }, ops = []; now = T('2027-01-02T10:00:00'); E.applyLive(s, L, '2027-01-02'); var far = cp(s);
  var v = E.KINDS.filter(function (k) { return s.bags[0].left ? s.bags[0].left[k] : s.bags[0].c[k]; })[0]; now += 60000; E.doOp(s, ops, 'D', 'drop', ['need', v]);
  L.adjusts.push({ id: 'z1', bucket: 'need', to: v, day: '2027-01-02', at: new Date(now + 60000).toISOString() }); now += 120000; var tb = E.doOp(s, ops, 'D', 'takeBack', [['need'], v]); eq(tb.ok, true, '離線時拿得回來');
  now += 60000; var r = E.replay(far, ops, L, '2027-01-02'); eq([r.state.buckets.need, r.failed || 0, E.checkState(r.state)], [0, 0, true], '重開後需要筒是 0，跟實際一樣');
  // 2. 平板停在筒裡過夜；星期六早上大人先數想要筒，賺的錢不會算兩次
  s = E.fromRun(RUN); L = { run: RUN, weeks: {}, adjusts: [] }; now = T('2027-01-02T10:00:00'); E.applyLive(s, L, '2027-01-02'); E.buy(s, 'stock', 1); now = T('2027-01-09T10:00:00'); E.applyLive(s, L, '2027-01-09'); s.prices.stock[2] = 14; E.sell(s, 'stock', 1);
  var pay = E.nextCash(s).list[0].toWant, w0 = s.buckets.want; now = T('2027-01-16T10:00:00'); L.adjusts.push({ id: 'z2', bucket: 'want', to: w0 + pay, day: '2027-01-16', at: new Date(T('2027-01-16T09:00:00')).toISOString() }); E.applyLive(s, L, '2027-01-16'); eq([pay > 0, s.buckets.want, E.checkState(s)], [true, w0 + pay, true], '過夜後先對帳：賺的只算一次');
  eq(s.hist.some(function (h) { return h.t === T('2027-01-16T00:00:00'); }), true, '結算記在星期六 0 點'); E.setClock(null);
})();

/* ---------- 每次給的金額可以不一樣（2026-12-25） ---------- */
(function () {
  var RUN = { id: 'amt', seed: 'k', startYmd: '2027-01-02', need: 0, home: 0, give: 0, invest: 0, want: 0 }, i, c, bad = 0;
  for (i = 15; i <= 600; i++) { c = E.coinsFit(i); if (!c || E.sumCoins(c) !== i || E.coinsProblem(c, i)) bad++; } eq(bad, 0, '15 到 600 元都配得出硬幣，而且三個筒各分得到 5 元');
  eq([E.coinsFit(14), E.coinsFit(0), E.coinsFit('x'), E.coinsProblem({ 5: 2 }, 10)], [null, null, null, 'small'], '不到 15 元不能給'); eq(E.coinsProblem({ 50: 2 }, 100), 'split', '兩個 50 元分不開');
  var s = E.fromRun(RUN), L = { run: RUN, weeks: { '2027-01-02': { c: { 10: 8, 5: 4 } }, '2027-01-16': { c: { 5: 6 } } }, adjusts: [] }; E.applyLive(s, L, '2027-01-02');
  eq([E.sumCoins(s.bags[0].all), s.weeks[1].given], [100, 100], '這次給 100 元'); E.applyLive(s, L, '2027-01-09'); eq(E.sumCoins(E.bagOf(s, 2).all), 50, '下一次沒填就回到 50 元'); E.applyLive(s, L, '2027-01-23'); eq([E.sumCoins(E.bagOf(s, 3).all), E.sumCoins(E.bagOf(s, 4).all), s.weeks[3].given], [30, 50, 30], '給 30 元那次也只算一次');
  L.weeks['2027-01-09'] = { c: { 10: 3, 5: 4 } }; L.weeks['2027-01-30'] = { skip: true }; eq([E.sumCoins(E.coinsFor(s, L.weeks, 6).c), E.coinsFor(s, L.weeks, 6).c[10]], [50, 3], '沿用最近一次剛好 50 元的那一組');
  s = E.fromRun(RUN); L = { run: RUN, weeks: { '2027-01-02': { c: { 10: 8, 5: 4 } } }, adjusts: [] }; E.applyLive(s, L, '2027-01-02'); E.drop(s, 'need', 10); L.weeks['2027-01-02'] = { c: { 10: 1, 5: 4 } }; E.applyLive(s, L, '2027-01-02'); eq([E.sumCoins(s.bags[0].all), s.bags[0].clash, E.checkState(s)], [30, false, true], '丟了 10 元之後改成給 30 元，裝得下就換');
  L.weeks['2027-01-02'] = { c: { 5: 4 } }; E.applyLive(s, L, '2027-01-02'); eq(s.bags[0].clash, true, '改成沒有 10 元的一組：請他先拿回來');
})();

/* ---------- 第四次審查：分完才多給、改少、不給 ---------- */
(function () {
  var RUN = { id: 'r4', seed: 'k', startYmd: '2027-01-02', need: 0, home: 0, give: 0, invest: 0, want: 0 }, L = { run: RUN, weeks: {}, adjusts: [] }, s = E.fromRun(RUN), b, i;
  E.applyLive(s, L, '2027-01-02'); ['need', 'home', 'invest'].forEach(function (k) { E.drop(s, k, 5); }); while (!s.bags[0].done) { b = s.bags[0]; E.drop(s, 'need', E.KINDS.filter(function (v) { return b.c[v]; })[0]); }
  L.weeks['2027-01-02'] = { c: E.coinsKeep(80, s.bags[0]) }; eq(E.bagFits(s.bags[0], L.weeks['2027-01-02'].c), '', '分完再多給：配得出留著原來硬幣的一組'); E.applyLive(s, L, '2027-01-02'); eq([s.bags[0].done, E.bagLeft(s), E.sumCoins(s.bags[0].all), E.checkState(s), s.ledger.filter(function (e) { return e.type === 'alloc'; }).length], [false, 30, 80, true, 0], '分完 50 元再改成 80：小袋子多 30 元');
  L.weeks['2027-01-02'] = { c: E.coinsFit(50) }; E.applyLive(s, L, '2027-01-02'); while (!s.bags[0].done) { b = s.bags[0]; if (!E.drop(s, 'need', E.KINDS.filter(function (v) { return b.c[v]; })[0]).ok) break; } b = E.sumCoins(s.bags[0].all);
  L.weeks['2027-01-02'] = { c: { 5: 3 } }; E.applyLive(s, L, '2027-01-02'); eq([E.sumCoins(s.bags[0].all), s.bags[0].clash, s.bags[0].done], [b, false, true], '分完才改少：照他分的算，不催他'); L.weeks['2027-01-02'] = { skip: true }; E.applyLive(s, L, '2027-01-02'); eq([s.bags[0].clash, s.bags[0].done, s.weeks[1].noAllow], [false, true, false], '分完才按不給：一樣照他分的');
  var bad = 0; for (i = 0; i < 400; i++) { s = E.fromRun(RUN); E.applyLive(s, { run: RUN, weeks: {}, adjusts: [] }, '2027-01-02'); var n = Math.floor(E.rand01('keep', i, 1) * 12), j; for (j = 0; j < n; j++) E.drop(s, ['need', 'home', 'give', 'invest'][Math.floor(E.rand01('keep', i, 'b' + j) * 4)], E.KINDS[Math.floor(E.rand01('keep', i, 'v' + j) * 4)]);
    var put = s.bags[0].put.reduce(function (a, p) { return a + p.v; }, 0), amt = 50 + Math.floor(E.rand01('keep', i, 'a') * 100), c = E.coinsKeep(amt, s.bags[0]); if (E.sumCoins(c) !== amt || E.coinsProblem(c, amt) || E.bagFits(s.bags[0], c)) { bad++; if (bad < 3) console.log(i, amt, put, c); } } eq(bad, 0, '丟到一半多給：400 局都不用他拿回來');
})();

/* ---------- 第五次審查：分完多給後又改不給、上次看到第幾週 ---------- */
(function () {
  var RUN = { id: 'r5', seed: 'k', startYmd: '2027-01-02', need: 0, home: 0, give: 0, invest: 0, want: 0 }, L = { run: RUN, weeks: {}, adjusts: [] }, s = E.fromRun(RUN), b, t;
  E.applyLive(s, L, '2027-01-02'); ['need', 'home', 'invest'].forEach(function (k) { E.drop(s, k, 5); }); while (!s.bags[0].done) { b = s.bags[0]; E.drop(s, 'need', E.KINDS.filter(function (v) { return b.c[v]; })[0]); } t = JSON.stringify(s);
  L.weeks['2027-01-02'] = { c: E.coinsKeep(75, s.bags[0]) }; E.applyLive(s, L, '2027-01-02'); eq([s.bags[0].done, E.bagLeft(s)], [false, 25], '分完再多給 25'); L.weeks['2027-01-02'] = { skip: true }; E.applyLive(s, L, '2027-01-02');
  var s2 = JSON.parse(t); E.applyLive(s2, L, '2027-01-02'); eq([s.bags[0].done, s.bags[0].clash, E.sumCoins(s.bags[0].all), s2.bags[0].done, E.sumCoins(s2.bags[0].all)], [true, false, 50, true, 50], '多給後他沒動又改不給：回到分完的 50 元，跟沒看過多給的那台一樣');
  L.weeks['2027-01-02'] = { c: E.coinsKeep(75, s.bags[0]) }; E.applyLive(s, L, '2027-01-02'); E.takeBack(s, ['need']); L.weeks['2027-01-02'] = { skip: true }; E.applyLive(s, L, '2027-01-02'); eq([s.bags[0].done, s.bags[0].clash], [false, true], '他動過了：照一般的，請他拿回來'); eq(E.checkState(s), true, '存檔檢查');
  s = E.fromRun(RUN); E.applyLive(s, { run: RUN, weeks: {}, adjusts: [] }, '2027-01-23'); E.markSeen(s, 4); eq([s.seen, s.seenFrom], [4, 0], '記得他上次看到第幾週');
})();

console.log('\n通過', pass, '項；失敗', failN, '項');
process.exit(failN ? 1 : 0);
