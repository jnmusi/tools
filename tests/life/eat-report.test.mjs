// 貼回來的報告怎麼讀、照順序怎麼排（life/eat-report.js、life/eat-plan.js）：不開瀏覽器。店名、品項、數字全部是編的。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as R from './eat-reports.mjs';
const LIFE = { eat: { BITE: 3000, cycle: (c, r) => 3000 + (c + r) * 1000 } }, ctx = vm.createContext({ LIFE });
for (const f of ['eat-report.js', 'eat-plan.js']) vm.runInContext(fs.readFileSync(new URL('../../life/' + f, import.meta.url), 'utf8'), ctx);
const E = LIFE.eat, plain = x => JSON.parse(JSON.stringify(x)), eq = (a, b, m) => assert.deepEqual(plain(a), b, m), go = t => { const r = E.parseReport(t); assert.ok(r, '讀不出來'); return r; };
const row = x => [x.name, x.portion, x.kcal, x.protein, x.fat, x.carb, x.fiber, x.sodium, x.bites, x.chew, x.chewSec, x.order, x.conf], says = (r, re) => assert.ok(E.check(r).some(f => re.test(f.text)), '沒有標出 ' + re + '\n' + E.check(r).map(f => f.text).join('\n'));
const THREE = [['燙青菜', '一盤約 150 克', 80, 3, 5, 6, 3, 400, 10, 'medium', 14, 1, 'medium'], ['滷豆腐', '兩塊約 120 克', 120, 11, 7, 4, 1, 520, 8, 'soft', 8, 2, 'high'], ['乾拌麵', '一碗約 300 克', 450, 13, 15, 64, 3, 980, 22, 'medium', 12, 3, 'medium']];

test('照格式寫的：每一格都讀到，沒有任何要看的地方', () => {
  const r = go(R.exact); eq(r.items.map(row), THREE); eq([r.by, r.place, r.minutes, r.reason, r.v, r.cut, r.loose], ['某某 AI', '轉角麵舖', 20, '先吃青菜和豆腐，最後吃麵', 1, false, false]); eq(r.total.kcal, 650); eq(E.check(r), []); eq(r.items[1].why, null);
});
test('多話的：前後都有話、加粗、清單符號、全形半形混用、千分位，數字一樣', () => { const r = go(R.chatty); eq(r.items.map(row), THREE.map(x => (x[0] === '乾拌麵' ? [...x.slice(0, 7), 1980, ...x.slice(8)] : x))); eq(r.loose, false); eq([r.minutes, r.by], [20, '某某 AI']); });
test('改成表格的：照欄名對，單位寫在欄名裡；第二張表補口數與順序', () => { const r = go(R.table); eq(r.items.map(row), THREE); eq([r.total.kcal, r.minutes, r.loose], [650, 20, true]); assert.equal(E.check(r).filter(f => f.bad).length, 0); });
test('給範圍的：先取中間，每一格都說是取中間', () => {
  const r = go(R.ranges), x = r.items[0]; eq([x.kcal, x.protein, x.bites, x.chewSec, x.sodium], [80, 3, 10, 14, 400]); eq(r.minutes, 22); says(r, /熱量：AI 給 70～90，先取中間/); says(r, /口數：AI 給 8～12/); says(r, /建議用餐：AI 給 20～24/); eq(r.items[1].kcal, 120); eq(x.portion, '約 140~160 克');
});
test('漏欄的：留空、逐樣說少了什麼，不補數字', () => {
  const r = go(R.missing); eq(r.items.map(x => [x.name, x.kcal, x.fat, x.bites, x.order]), [['燙青菜', 80, null, 10, null], ['滷豆腐', null, null, null, null], ['乾拌麵', 450, null, 22, null]]); says(r, /沒有熱量/); says(r, /沒有給脂肪/); says(r, /沒有口數/); says(r, /沒有熱量（AI 寫「不明」）/); eq(E.sums(r.items).kcal, { v: 530, less: 1 }); assert.equal(r.minutes, null);
});
test('格式跑掉的：一樣一段、欄位分好幾行、順序寫成一句話', () => { const r = go(R.multiline); eq(r.items.map(x => [x.name, x.kcal, x.protein, x.sodium, x.bites, x.chew, x.order]), [['燙青菜', 80, 3, 400, 10, 'medium', 1], ['乾拌麵', 450, 13, 980, 22, 'medium', 3], ['滷豆腐', 120, 11, 520, 8, 'soft', 2]]); eq([r.total.kcal, r.minutes, r.reason], [650, 20, '青菜先墊著，麵放最後']); });
test('全部黏成一行（複製時換行不見了）：照樣拆得開', () => { const r = go(R.exact.replace(/\n/g, ' ')); eq(r.items.map(row), THREE); eq([r.total.kcal, r.minutes, r.reason], [650, 20, '先吃青菜和豆腐，最後吃麵']); });
test('用逗號、英文欄名、鈉用克寫的', () => { const r = go(R.english); eq(r.items.map(x => [x.name, x.kcal, x.protein, x.carb, x.sodium, x.bites, x.chew, x.conf]), [['Boiled greens', 80, 3, 6, 400, 10, 'medium', 'high'], ['Dry noodles', 450, 13, 64, 980, 22, 'tough', 'low']]); says(r, /鈉：AI 用克寫，換成毫克/); });
test('連開場白一起貼整段對話：跳過範本，取最後一份', () => { const r = go(E.prompt('轉角麵舖 乾拌麵 1 碗 60 元', 1) + '\n\n' + R.missing + '\n再算一次：\n' + R.exact); eq(r.items.map(row), THREE); });
test('只貼到開場白、或根本不是報告：讀不出來就說讀不出來', () => { const p = E.prompt('轉角麵舖 乾拌麵 1 碗、燙青菜', 0); assert.equal(E.parseReport(p), null); assert.equal(E.isPrompt(p), true); assert.equal(E.isPrompt(R.exact), false); for (const t of ['', '抱歉，我看不到照片。', '1. 請先告訴我店名\n2. 份量多大', '10:05 開會 3 個人']) assert.equal(E.parseReport(t), null, t); });
test('沒複製完：讀得到的先讀，提醒可能少了', () => { const r = go(R.exact.split('\n').slice(0, 5).join('\n')); eq(r.items.length, 2); says(r, /沒有複製完整/); });
test('合計對不上、離譜的數字、換算差太多：標出來，用每一樣加起來的', () => {
  says(go(R.exact.replace('650 大卡', '900 大卡')), /AI 寫合計 900，每一樣加起來是 650/); says(go(R.exact.replace('450 大卡', '4500 大卡')), /熱量 4500 大卡，多得不太對/); says(go(R.exact.replace('蛋白質：11 克', '蛋白質：71 克')), /換算約 363 大卡/); says(go(R.exact.replace('鈉：980 毫克', '鈉：1 毫克')), /可能是用克寫的/); says(go(R.exact.replace('建議用餐：20', '建議用餐：200')), /200 分鐘，看起來不對/);
  eq(E.sums(go(R.exact.replace('650 大卡', '900 大卡')).items).kcal, { v: 650, less: 0 });
});
test('只給整餐合計、沒分到每一樣：說清楚', () => says(go('【飲食報告 v1 開始】\n品項1｜名稱：便當｜口數：30\n合計｜熱量：700 大卡\n【飲食報告 v1 結束】'), /只給了整餐熱量 700 大卡/));
test('品名裡有編號、括號、數字也不會弄錯', () => { const r = go('【飲食報告 v1 開始】\n品項1｜名稱：7號餐雞塊｜份量：6 塊約 100 克｜熱量：約 280 大卡｜口數：12 口\n品項2｜名稱：豆漿（半糖）｜份量：1 杯 400 毫升｜熱量：<200 大卡｜口數：15 口\n【飲食報告 v1 結束】'); eq(r.items.map(x => [x.name, x.portion, x.kcal, x.bites]), [['7號餐雞塊', '6 塊約 100 克', 280, 12], ['豆漿(半糖)', '1 杯 400 毫升', 200, 15]]); says(r, /不到 200/); });
test('開場白：有他打的內容、照片張數和範本；沒有照片就不提', () => { const p = E.prompt('轉角麵舖 乾拌麵', 2); assert.match(p, /轉角麵舖 乾拌麵/); assert.match(p, /附 2 張照片/); assert.match(p, /飲食報告 v1 開始/); assert.doesNotMatch(E.prompt('x', 0), /張照片/); assert.ok(p.length < 1100, '太長：' + p.length); });

const one = (f, v) => { const base = { 熱量: '100 大卡', 蛋白質: '5 克', 脂肪: '4 克', 碳水: '11 克', 纖維: '2 克', 鈉: '300 毫克', 口數: '10 口' }; base[f] = v; return go('【飲食報告 v1 開始】\n品項1｜名稱：測試菜｜' + Object.entries(base).map(x => x.join('：')).join('｜') + '｜順序：1\n【飲食報告 v1 結束】'); };
test('同名的兩樣各自留著：編號不同就是兩樣，一樣沒數字也不拿另一樣的來補', () => {
  const L = (...x) => '【飲食報告 v1 開始】\n' + x.join('\n') + '\n【飲食報告 v1 結束】';
  const a = go(L('品項1｜名稱：白飯｜熱量：200 大卡｜口數：10', '品項2｜名稱：紅燒肉｜熱量：200 大卡｜口數：8', '品項3｜名稱：白飯｜熱量：200 大卡｜口數：10', '合計｜熱量：600 大卡')); eq(a.items.map(x => [x.name, x.kcal]), [['白飯', 200], ['紅燒肉', 200], ['白飯', 200]]); eq(E.sums(a.items).kcal.v, 600); assert.ok(!E.check(a).some(f => /合計/.test(f.text)));
  const b = go(L('品項1｜名稱：白飯｜熱量：不明｜口數：不明', '品項2｜名稱：白飯｜熱量：190 大卡｜口數：10')); eq(b.items.map(x => [x.name, x.kcal, x.bites]), [['白飯', null, null], ['白飯', 190, 10]]); says(b, /沒有熱量/);
  eq(go('1. 白飯：熱量 200 大卡、口數 10\n2. 白飯：熱量 180 大卡、口數 9').items.map(x => x.kcal), [200, 180]); eq(go(R.table.replaceAll('滷豆腐', '燙青菜')).items.map(x => [x.name, x.kcal, x.bites, x.order]), [['燙青菜', 80, 10, 1], ['燙青菜', 120, 8, 2], ['乾拌麵', 450, 22, 3]], '兩張表格、同名兩列：照先後對上');
  eq(go('燙青菜：熱量 80 大卡、蛋白質 3 克\n乾拌麵：熱量 450 大卡、蛋白質 13 克\n燙青菜：口數 10、難嚼 普通\n乾拌麵：口數 22、難嚼 軟').items.map(x => [x.name, x.kcal, x.bites]), [['燙青菜', 80, 10], ['乾拌麵', 450, 22]], '分兩段講同一樣、欄位沒重複才合併');
});
test('後面只重講熱量：同名同熱量、其他沒寫，也標可能重複', () => {
  const r = go(R.exact), n = r.items.length, x = r.items[0], y = Object.assign({}, x, { bites: null, hint: {}, said: {} }); Object.keys(y).forEach(k => { if (typeof y[k] === 'number' && k !== 'kcal') y[k] = null; }); r.items.push(y);
  eq(plain(E.check(r)).filter(f => f.dup && f.i === n && f.bad).length, 1); says(r, /可能重複/);
});
test('同名又同數字：標可能重複、不自動併；數字不同就不標', () => {
  const L = b => go('【飲食報告 v1 開始】\n品項1｜名稱：白飯｜熱量：200 大卡｜口數：10\n品項2｜名稱：紅燒肉｜熱量：300 大卡｜口數：8\n品項3｜名稱：白飯｜熱量：' + b + '｜口數：10\n【飲食報告 v1 結束】'), d = r => plain(E.check(r)).filter(f => f.dup);
  const r = L('200 大卡'); eq(r.items.length, 3); eq(d(r).map(f => [f.i, f.bad]), [[2, true]]); says(r, /和前面的「白飯」名稱和有寫的數字都一樣，可能重複/); eq(d(L('180 大卡')), []); eq(d(L('不明')), []); eq(d(go(R.exact)), []);
});
test('負數不採用，留空並標出原文', () => { for (const [f, k, v] of [['脂肪', 'fat', '-8 克'], ['熱量', 'kcal', '-200 大卡'], ['熱量', 'kcal', '−200 大卡'], ['鈉', 'sodium', '約 -300 毫克'], ['口數', 'bites', '-5'], ['脂肪', 'fat', '負 8 克'], ['脂肪', 'fat', '负8克'], ['熱量', 'kcal', '-100~200 大卡'], ['熱量', 'kcal', '-100 到 200']]) { const r = one(f, v); assert.equal(r.items[0][k], null, f + v); assert.ok(E.check(r).some(x => x.bad && /負數/.test(x.text) && /AI 寫「/.test(x.text)), f + v + JSON.stringify(E.check(r))); } says(one('脂肪', '-8 克'), /「-8 克」/); });
test('一格好幾個不同的數字：先挑一個，標出原文；範圍、約、換單位的括號不算', () => {
  for (const [f, k, v, n] of [['鈉', 'sodium', '每 100 克 300 毫克，共 600 毫克', 600], ['口數', 'bites', '2 碗，每碗 10 口', 10], ['口數', 'bites', '每塊 3 口，共 6 塊 18 口', 18], ['熱量', 'kcal', '150 大卡或 210 大卡', 150], ['熱量', 'kcal', '每 100 克 70~90 大卡，整份 160 大卡', 160], ['蛋白質', 'protein', '1 200 克', 200], ['口數', 'bites', '3 塊，每塊 3 口', 3]]) { const r = one(f, v); assert.equal(r.items[0][k], n, v); assert.ok(E.check(r).some(x => x.bad && x.text.includes('不只一個數字，先用 ' + n)), v + JSON.stringify(E.check(r))); }
  for (const [f, v] of [['熱量', '約 100 大卡'], ['熱量', '100 大卡（約 100 大卡）'], ['熱量', '100 大卡（418 kJ）'], ['蛋白質', '5 克（10%）'], ['口數', '10 口，約 10 匙'], ['口數', '10'], ['熱量', '90～110 大卡']]) assert.ok(!E.check(one(f, v)).some(x => /不只一個/.test(x.text)), v);
  says(go(R.exact.replace('熱量：80 大卡', '熱量：80 大卡｜熱量：95 大卡')), /「80、95」，不只一個數字，先用 80/);
});
test('從網頁選取表格（Tab 隔開）、簡體欄名：一樣讀得到', () => {
  const tab = R.table.split('\n').filter(l => !/^\|[-:|]+\|$/.test(l)).map(l => (l.startsWith('|') ? l.replace(/^\| *| *\|$/g, '').replace(/ *\| */g, '\t') : l)).join('\n'); assert.match(tab, /\t/); eq(go(tab).items.map(row), THREE); eq(go(tab).total.kcal, 650);
  let cn = R.exact; for (const [a, b] of [['飲食報告', '饮食报告'], ['開始', '开始'], ['結束', '结束'], ['品項', '品项'], ['名稱', '名称'], ['熱量', '热量'], ['蛋白質', '蛋白质'], ['纖維', '纤维'], ['鈉', '钠'], ['口數', '口数'], ['難嚼', '难嚼'], ['順序', '顺序'], ['說明', '说明'], ['合計', '合计'], ['建議', '建议'], ['分鐘', '分钟'], ['：軟', '：软'], ['約', '约'], ['：無', '：无']]) cn = cn.replaceAll(a, b); const r = go(cn); eq(r.items.map(x => row(x).filter((_, i) => i !== 1)), THREE.map(x => x.filter((_, i) => i !== 1))); eq([r.total.kcal, r.minutes, r.loose, r.items[1].why], [650, 20, false, null]);
});
test('剪貼簿裡一大串怪字：很快就說讀不出來', () => { const t = Date.now(); for (const c of ['(', ' ', '|', '、', '<', '1.', '-', '品項1']) E.parseReport(c.repeat(40000)); assert.ok(Date.now() - t < 3000, Date.now() - t + ' 毫秒'); });

test('排順序：照順序與口數，報告說要嚼更久才加長；沒有任何口數就不排', () => {
  const S = E.segs(go(R.exact).items.reverse(), 12); eq(S.map(g => [g.name, g.bites, g.chew]), [['燙青菜', 10, 14], ['滷豆腐', 8, 12], ['乾拌麵', 22, 12]]); eq(E.planMs(S, 6), (10 * 23 + 8 * 21 + 22 * 21) * 1000); eq(E.planBites(S), 40);
  assert.equal(E.segs([{ name: 'x', bites: null, n: 1 }], 12), null); eq(E.segs([{ name: 'x', bites: 5, n: 1.5, order: null }, { name: 'y', bites: null, n: 1, order: 1 }], 12).map(g => [g.name, g.bites]), [['y', null], ['x', 8]]);
});
test('時間不夠：從最後面少吃，算出吃到幾成', () => { const S = E.segs(go(R.exact).items, 12), f = E.fit(S, 6, 10 * 60000); eq(f.segs.map(g => [g.name, g.bites, g.was || null]), [['燙青菜', 10, null], ['滷豆腐', 8, null], ['乾拌麵', 9, 22]]); eq([f.bites, f.all, f.pct, E.tenths(f.pct)], [27, 40, 70, '七成']); eq(E.fit(S, 6, 60000).segs.map(g => [g.name, g.bites]), [['燙青菜', 2]]); });
test('吃到哪一段：照時間走；自己換下一樣、回上一樣都算得對', () => {
  const s = { segs: E.segs(go(R.exact).items, 12), rest: 6, jumps: [] }, w = t => { const x = E.walk(s, t * 1000); return [x.seg, x.segLeft, x.bites, x.over]; };
  eq(w(0), [0, 10, 0, false]); eq(w(16), [0, 10, 0, false]); eq(w(17), [0, 9, 1, false]); eq(w(229), [0, 0, 10, false]); eq(w(230), [1, 8, 10, false]); eq(w(230 + 168), [2, 22, 18, false]); eq(w(860), [2, 0, 40, true]); eq(w(3000), [2, 0, 40, true], '都吃完以後口數不再加');
  assert.equal(E.walk(s, 0).need, 860000); assert.equal(E.walk(s, 230000).need, 630000); assert.equal(E.walk(s, 240000).need, 620000);
  s.jumps = [{ at: 46000, seg: 1 }]; eq(w(46), [1, 8, 2, false]); eq(w(46 + 168), [2, 22, 10, false]); s.jumps.push({ at: 60000, seg: 0 }); eq(w(60), [0, 8, 2, false]); s.jumps = [{ at: 3000000, seg: 0, open: true }]; eq(w(3000), [0, null, 40, false], '停住期間的口數不算回去'); eq(w(3023), [0, null, 41, false]); s.jumps = [{ at: 230000, seg: 0, open: true }]; eq(w(600), [0, null, 26, false]);
});

test('是不是酒：寧可窄，菜名裡有酒不算', () => {
  for (const x of ['啤酒', '生啤', '生啤 500ml', 'Asahi 生啤', '精釀', '精釀啤酒一杯', '紅酒', '梅酒', '威士忌', '檸檬沙瓦', '雞尾酒', 'IPA', 'highball']) assert.equal(E.isDrink(x), true, x);
  for (const x of ['紅酒燉牛肉', '啤酒鴨', '米酒水麵', '燒酒雞', '酒釀湯圓', '醉雞', '無酒精啤酒', '啤酒 0.0%', '香檳葡萄', '紅酒果凍', '啤酒和炸雞', '酒精', '乾拌麵', 'beer batter fish', 'ginger ale', '']) assert.equal(E.isDrink(x), false, x); assert.equal(E.isDrink('10% 沙瓦'), true);
});
