/* 吃飯節奏：請對方直接寫進試算表（主要的走法），和寫好以後這一頁怎麼收。貼回報告是寫不進去時的備用（eat-report.js）
   ---- 誰寫哪一列 ----
   常吃清單：對方在 foods 附加同代號的新一版（清單與設定，任何來源都可以；written_at 最晚的算數）
   這一餐：餐點由這一頁先記一列（所以不會記成兩餐，也改得了、作廢得了），對方只在 meal_items 附加品項、掛在那個編號底下；這一頁讀到品項，把合計更正進自己記的那一列
   ---- 收的時候 ---- 編號是這一頁發的，末段有檢查碼（LIFE.store.mint），代號或餐點編號填錯認得出來，不會蓋到別筆。
     格式不對的格子不當數字用；數字不合理的、看起來重複的先不算，都標出來讓他決定
   ---- 合計聽誰的 ---- 看 meals 的 estimated_by：有寫是誰估的＝頁面算的，品項變了就跟著重算；空的而且有數字＝他自己填的、結尾是「看過」＝他選過的，都不去動，只問要不要換 */
'use strict';
(function () {
  var E = LIFE.eat, KEEP = 'ask-wait', DAYS = 2 * 864e5, HEAD = ['id', 'op', 'corrects_id', 'occurred_at', 'local_date', 'source', 'written_at'];
  /* 帶時區的時刻、試算表用的編號 */
  E.iso = function (t) { var d = new Date(t), z = -d.getTimezoneOffset(), a = Math.abs(z); return LIFE.date(t) + 'T' + LIFE.hm(t) + ':' + LIFE.p2(d.getSeconds()) + (z < 0 ? '-' : '+') + LIFE.p2(Math.floor(a / 60)) + ':' + LIFE.p2(a % 60); };
  E.newId = function (table, key, t, again) { return LIFE.store.mint(table, key, t, again); };

  /* ---------- 開場白 ---------- 對方不用讀任何別的東西：寫到哪、每一欄填什麼、一列範例、寫不進去怎麼辦，都在裡面 */
  var cols = function (t) { return HEAD.concat(Object.keys(LIFE.env.tables[t].cols)); };
  /* v 裡的 { x:'熱量' } 是要對方填的格子，寫成〔熱量〕；其他照抄，沒有的是空字串 */
  var line = function (t, v) { return '[' + cols(t).map(function (c) { var x = v[c]; return x && x.x ? '〔' + x.x + '〕' : JSON.stringify(x === null || x === undefined ? '' : x); }).join(', ') + ']'; };
  var X = function (s) { return { x: s }; };
  var NUTX = { energy_kcal: X('熱量'), protein_g: X('蛋白質'), fat_g: X('脂肪'), carb_g: X('碳水'), fiber_g: X('纖維'), sodium_mg: X('鈉'), est_bite_count: X('口數'), chew_level: X('難嚼'), est_chew_sec: X('每口嚼'), confidence: X('把握') };
  var EXN = { energy_kcal: 412, protein_g: 18, fat_g: 14, carb_g: 53, fiber_g: 3, sodium_mg: 890, est_bite_count: 24, chew_level: 'medium', est_chew_sec: 12, confidence: 'medium' };
  var how = function (o) {
    return ['【做法】一次做完。不要反問，也不用先給我看', '1. 看文字和照片，自己判斷是什麼、份量多少。不確定就取合理的估計，把假設寫進 note。只有照片完全認不出食物，才問我一句。', '2. 有包裝標示照標示；沒有就用店家公布的；都沒有才估。份量寫「約 150 克」「半份」，不要寫 1/2 這種會被當成日期的。',
      '3. 寫之前自己檢查：蛋白質×4＋脂肪×9＋碳水×4 和熱量差在一成五以內（酒類不用對）；鈉是毫克；日期時刻照抄，不換時區；id 照抄，分頁裡已經有同樣 id 的就跳過。', '4. 用你的 Google 試算表工具附加，寫完讀回那幾列核對。source 填你自己的代號，不要填 life_page。', '5. 最後只回我一行：「已寫入：品名、熱量、蛋白質」。', '',
      '【寫到哪】', '試算表：' + LIFE.env.sheet, '分頁：' + o.tab + '。只在最下面附加新的列；不改、不刪、不插入別的列，不動別的分頁。', '用 RAW 寫入：數字就是數字，不加單位；日期時刻是文字；不用公式。工具沒有 RAW 可選就照樣寫，日期被轉成數字沒關係。查不到的留空字串，不要填 0。',
      '欄位順序（先讀第 1 列確認，不一樣就照欄名對）：' + cols(o.tab).join(', '), '', '【要附加的列】' + o.rowsay, o.rows.join('\n'), '〔來源〕你的英文小寫代號：claude、muse、chatgpt、gemini、grok、perplexity，或你的名字', o.legend,
      '〔難嚼〕soft、medium、tough 選一個。〔每口嚼〕一口要嚼幾秒，整數。〔口數〕用一般的一口要吃幾口，整數。〔把握〕high、medium、low 選一個，照實選', '', '【填好的樣子】（虛構，不要寫進去）', o.sample, '', '【寫不進去時】沒有寫入工具、開不了或失敗，就不要說已寫入，改成只回下面這份，放在一個程式碼區塊裡，不加別的話。'];
  };
  var ex = { op: 'create', source: 'claude' };
  /* 這一餐。a：{ text, meal 這一頁先記好的餐點, pre 品項編號的前段, at, fix 只重寫哪幾列（E.fixList 給的） } */
  E.mealWrite = function (a, pics) {
    var at = a.meal.occurred_at, base = { op: 'create', occurred_at: at, local_date: a.meal.local_date, source: X('來源'), written_at: E.iso(a.at), meal_id: a.meal.id, item_name: X('品名'), servings: 1, note: X('假設'), portion_desc: X('份量'), eat_order: X('順序') };
    var F = a.fix, rows = F ? F.map(function (x, i) { return line('meal_items', Object.assign({}, base, NUTX, { id: a.pre + LIFE.p2(i + 1), op: x.fix ? 'correct' : 'create', corrects_id: x.fix || '' })); }) : [line('meal_items', Object.assign({}, base, NUTX, { id: a.pre + '01' }))];
    var bill = !!pics && !F; /* 附了照片才請對方順便讀帳單 */
    return (F ? again(F) : ['請幫我算這一餐的營養，直接寫進我的試算表。']).concat(['', '【我吃的】' + LIFE.dayName(a.meal.local_date) + ' ' + LIFE.hm(at) + ' ' + E.typeName(a.meal.meal_type), E.noMoney(a.text) || '（看照片）'], E.together(a.people) ? [E.tableSay(a.people)] : [], pics ? ['（附 ' + pics + ' 張照片）'] : [], [''], how({ tab: 'meal_items', rowsay: F ? '只有這 ' + F.length + ' 列，照上面的順序。〔〕換成內容，其他照抄' : '一樣東西一列，便當、套餐拆開寫，湯和飲料也算。〔〕換成內容，其他照抄',
      rows: rows, legend: (F ? '' : 'id 末兩碼從 01 起，第二樣 02、第三樣 03。') + '這一餐我已經記在 meals（' + a.meal.id + '），不要再新增 meals，合計我這邊會算。\n〔熱量〕大卡；〔蛋白質〕〔脂肪〕〔碳水〕〔纖維〕公克；〔鈉〕毫克，都是端上來的整份。〔份量〕約幾克。〔順序〕1 最先吃。〔假設〕一句：憑什麼估、哪裡沒把握' + (bill ? '\n照片裡有帳單或點餐明細時，01 那一列的 note 最前面加「帳單：店名／實付總額。」，例：帳單：巷口小館／180。只寫數字，' + E.coin() + '才寫；沒有就不要加' : '') + (F || []).map(function (x, i) { return x.bill ? '\n第 ' + (i + 1) + ' 列的 note 最前面原樣加上「帳單：' + (x.bill.shop || '') + '／' + x.bill.amount + '。」' : ''; }).join(''),
      sample: line('meal_items', Object.assign({}, ex, EXN, { id: 'item_20010105_123000_exampl01', occurred_at: '2001-01-05T12:30:00+08:00', local_date: '2001-01-05', written_at: '2001-01-05T12:41:00+08:00', meal_id: 'meal_20010105_123000_example0', item_name: '芋頭炒麵', servings: 1, note: '照片看約一碗，油量用一般外食估', portion_desc: '一盤約 320 克', eat_order: 2 })) }), E.form(false, true, bill)).join('\n');
  };
  /* 常吃清單的幾道。L：[{ id, note 他補的, food 現在這一版 }]；fix 是請對方重寫時的清單 */
  var said = function (s) { return (s || '').replace(/(?:^|；)AI 說：[\s\S]*$/, ''); };
  E.aiNote = function (old, why) { return [said(old), why ? 'AI 說：' + why : ''].filter(Boolean).join('；') || null; };
  var COPY = ['food_code', 'sort_order', 'eat_order'];
  var ask1 = function (x, i) { var f = x.food; return (i + 1) + '. ' + (E.noMoney(f.food_name) || '照片上的這一道') + [f.serving_desc ? '一份是' + E.noMoney(f.serving_desc.replace(/^一份(?:是)?/, '')) : '', E.noMoney(f.place), E.noMoney(x.note)].filter(Boolean).map(function (t) { return '；' + t; }).join(''); };
  /* 只帶查得到數字要用的：名稱、份量、店家、他這次補的。清單上的備註不帶，價錢拿掉；讀回來時這一頁自己接回去（E.whole） */
  E.foodWrite = function (L, pics, at, fix) {
    var day = LIFE.date(at), rows = L.map(function (x) { var f = x.food, o = { id: x.id, op: 'create', occurred_at: E.iso(at), local_date: day, source: X('來源'), written_at: E.iso(at), food_name: E.noMoney(f.food_name) || X('品名'), place: E.noMoney(f.place), is_active: true, confirm_status: 'pending', serving_desc: X('份量'), nutrition_basis: X('依據'), estimated_by: X('你的名字'), estimated_on: day, note: X('備註') }; COPY.forEach(function (k) { o[k] = f[k]; }); return line('foods', Object.assign(o, NUTX)); });
    return (fix ? again(fix) : ['請幫我查這幾樣的熱量和營養，直接寫進我的試算表。']).concat(['', '【要查的】'], L.map(ask1), pics ? ['（附 ' + pics + ' 張照片，可能是包裝、菜單或實物）'] : [], [''], how({ tab: 'foods', rowsay: '一道一列。〔〕換成內容，其他照抄', rows: rows,
      legend: '〔熱量〕大卡；〔蛋白質〕〔脂肪〕〔碳水〕〔纖維〕公克；〔鈉〕毫克，都是一份的，不是每 100 克。〔份量〕一份是多少，約幾克\n〔依據〕包裝標示 label、店家公布 official、估的 estimate。〔備註〕寫成「AI 說：」加一句：憑什麼、哪裡沒把握',
      sample: line('foods', Object.assign({}, ex, EXN, { id: 'food_20010105_123000_example0', occurred_at: '2001-01-05T12:30:00+08:00', local_date: '2001-01-05', written_at: '2001-01-05T12:30:00+08:00', food_code: 'taro_noodle', food_name: '芋頭炒麵', serving_desc: '一盤約 320 克', sort_order: 9, is_active: true, confirm_status: 'pending', nutrition_basis: 'estimate', estimated_by: 'Claude', estimated_on: '2001-01-05', note: 'AI 說：照一般做法估，油量沒把握' })) }), E.form(true)).join('\n');
  };
  /* 重寫那幾列時的開頭。F：[{ name, why, fix 要更正的那一列（沒有就是重新附加） }] */
  var again = function (F) { return ['剛才寫進去的有 ' + F.length + ' 列沒收好，請只把這幾列重寫一次。原本的列不要動，編號改用下面新的：'].concat(F.map(function (x, i) { return (i + 1) + '. ' + (x.name || '沒有名稱的那一列') + '：' + x.why; })); };
  E.fixList = function (L) { return L.map(function (b) { return { name: E.noMoney(b.row.item_name || b.row.food_name || ''), why: b.bad.map(E.whyText).join('；'), src: b.lost ? null : LIFE.log.from(b.row), fix: b.lost ? null : b.row.op === 'create' ? b.id : b.row.corrects_id, code: b.row.food_code, bill: E.billIn(b.row.note) }; }); };
  /* 送出去以前要讓他知道的一句話。放在按鈕旁邊，不收在展開裡 */
  E.sheetWarn = function () { return LIFE.env.sheet ? '會一起送出整份「生活數據」的網址。開得了它的 AI，也看得到身體感覺、花費這些分頁。' : ''; };
  /* 放進網址、或不寫試算表時用的短版：只要報告 */
  E.foodPrompt = function (L, pics) {
    return ['請幫我查這幾樣的熱量和營養，我要存進常吃清單。不要反問，不確定就取合理的估計。', '', '【要查的】'].concat(L.map(ask1), pics ? ['（附 ' + pics + ' 張照片，可能是包裝、菜單或實物，請一起看。）'] : [], ['', '【怎麼查】', '1. 有包裝標示就照標示；沒有就找店家公布的；都沒有才估。三種要分清楚。', '2. 數字是一份的，不是每 100 克。每格只寫一個數字；真的查不到就寫「不明」，不要編。', '3. 名稱照抄，一道一行。只回下面的格式，放在一個程式碼區塊裡，不要表格、粗體，前後不要加話。', ''], E.form(true)).join('\n');
  };

  /* ---------- 照片上的帳單 ---------- 對方寫在品項備註最前面：「帳單：店名／金額。」。只拿來先填「花多少」，他按存才寫進花費
     他清掉不要的、已經有花費的就不再提 */
  /* 只認備註最前面那一句；店名不跨過句號；金額只收台幣的一個數字，後面接著別的幣別或單位就不算 */
  var AMT = '共?\\s*(?:NT\\s?[$＄]?|[$＄]|TWD|台幣)?\\s*(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)(?!\\d)\\s*(?:元整?|台幣|TWD)?', END = '(?=$|[。；;，,.、(（)）】\\]」\\n]|\\s+(?!\\s|[A-Za-z$€¥~～—-]|[日韓美歐港泰英新円圓克公份人個杯碗大卡]))';
  var BILL = new RegExp('^\\s*([【\\[「(（])?\\s*帳單(?:總[額計])?\\s*[:：]\\s*(?:([^。；;\\n]{0,60}?)[／/]\\s*)?' + AMT + END + '(?:\\s*[】\\]」)）])?[。；;，,.、]?\\s*', 'i'), NONE = /^\s*[【[「(（]?\s*帳單(?:總[額計])?\s*[:：]\s*(?:無|沒有|不明)[^。；;\n]{0,20}(?:[。；;】\]]+\s*|$)/, ONLY = new RegExp('^\\s*' + AMT + END, 'i'), NOBILL = 'bill-no';
  var whole = function (s) { var n = Math.round(Number(String(s).replace(/,/g, ''))); return n >= 1 && n <= 999999 ? n : null; };
  E.billNum = function (s) { var m = ONLY.exec(String(s || '').normalize('NFKC')); return m ? whole(m[1]) : null; };
  E.billIn = function (note) { var m = BILL.exec(note || ''), n = m && whole(m[3]); return n ? { amount: n, shop: shopOk(m[2]) } : null; };
  E.unbill = function (note) { return String(note || '').replace(BILL, '').replace(NONE, '').trim() || null; };
  E.billOf = function (id) {
    if (!id || (LIFE.keep(NOBILL) || []).includes(id) || !LIFE.money.linked(id).length && LIFE.store.wrote('expenses', id, true)) return null; /* 記過又作廢的也不再提 */ var out = null;
    LIFE.store.peek('meal_items').rows.some(function (x) { out = x.meal_id === id && x.source !== 'life_page' ? E.billIn(x.note) : null; return !!out; }); return out;
  };
  var shopOk = function (s) { s = (s || '').trim(); if (!s || /^(?:無|不明|沒有|店名)$/.test(s)) return null; try { return LIFE.money.safe(s, '店家'); } catch (e) { return null; } };
  /* 這個畫面現在該看哪一份：貼回來的報告、正在問的、或選好要吃的那一餐 */
  E.billNow = function (P) { var a = E.ask; if (!(P && P.meal) && a && a.step === 'done' && a.rep) return a.rep.bill ? { amount: a.rep.bill, shop: shopOk(a.rep.place) } : null; return E.billOf(E.payMeal(P)); };
  E.billNo = function (id) { var L = LIFE.keep(NOBILL) || []; if (id && !L.includes(id)) LIFE.keep(NOBILL, L.concat(id).slice(-40)); };
  /* 先記下、之後才寫進來的：吃飯頁上面多一行，點開看過再記 */
  E.billBar = function (P) {
    var h = LIFE.h, el = h('div', { hidden: true }), M = LIFE.money;
    LIFE.store.read('expenses').then(function () {
      var since = Date.now() - DAYS, m = LIFE.store.peek('meals').rows.filter(function (x) { return x.source === 'life_page' && Date.parse(x.occurred_at) > since && !(E.ask && E.ask.mealId === x.id) && !(P && P.meal && P.meal.id === x.id) && !M.linked(x.id).length && E.billOf(x.id); }).pop(); if (!m) return;
      var b = E.billOf(m.id); el.hidden = false; LIFE.fill(el, h('button', { type: 'button', class: 'eat-bar', onclick: async function () {
        /* 別台、別的分頁可能剛記過：打開前、記下前都重讀一次（四秒沒回應就照這台知道的） */
        var gone = async function () { try { await Promise.race([LIFE.store.read(['expenses', 'meals'], { fresh: true }), new Promise(function (ok) { setTimeout(ok, 4000); })]); } catch (e) { /* 連不上：照這台知道的 */ } if (!M.linked(m.id).length && E.billOf(m.id)) return false; LIFE.toast('這一餐已經記過花費了'); LIFE.refresh(); return true; }, busy = false;
        if (await gone()) return; var box = M.box({ slim: true, meal: m.id, at: Date.parse(m.occurred_at), bill: function () { return E.billOf(m.id); } }), s = LIFE.sheet({ title: '這一餐花多少', sub: LIFE.hm(m.occurred_at) + ' ' + m.title, body: box, foot: [LIFE.btn('不用記', function () { E.billNo(m.id); s.close(); LIFE.refresh(); }), LIFE.btn('記下', async function () {
          if (busy) return; busy = true; var late = await gone(); busy = false; if (late) return s.close();
          if (LIFE.save(function () { var v = box.get(); if (!v || !v.amount) throw new Error('先填花多少，不記就按「不用記」'); E.paid(m, v); return true; }, { say: '花費記下了', sheet: s })) LIFE.refresh();
        }, 'p')] }); M.guard(s.foot, box);
      } }, h('span', null, '「' + m.title + '」照片上是 ' + M.say(b.amount)), h('b', null, '記花費')));
    }).catch(function () { /* 讀不到花費就不提 */ }); return el;
  };

  /* ---------- 收 ---------- */
  E.COL = { id: '編號', op: '動作', source: '來源', occurred_at: '發生時間', local_date: '日期', written_at: '寫入時間', corrects_id: '更正對象', portion_desc: '份量', serving_desc: '份量', place: '店家', sort_order: '排序', note: '備註', estimated_by: '誰給的', meal_id: '餐點編號', item_name: '品名', food_name: '名稱', food_code: '代號', servings: '份數', energy_kcal: '熱量', protein_g: '蛋白質', fat_g: '脂肪', carb_g: '碳水', fiber_g: '纖維', sodium_mg: '鈉', est_bite_count: '口數', chew_level: '難嚼', est_chew_sec: '每口嚼', eat_order: '順序', confidence: '把握', nutrition_basis: '數字來源', estimated_on: '估的日期', is_active: '啟用', confirm_status: '確認狀態' };
  E.whyText = function (b) { return (E.COL[b.col] || b.col) + '：' + b.why; };
  /* 數字合不合理：和貼回報告用同一套檢查（E.check）。只留「可能不對」的；缺數字本來就會寫「至少」，不重複說 */
  var sane = function (items, food) { return E.check({ items: items.map(function (x) { return Object.assign({ hint: {} }, x, { hint: {} }); }), total: { hint: {} }, v: E.REPORT, minutes: null }, food).filter(function (f) { return f.bad && f.i >= 0 && !/^沒有/.test(f.text); }); };
  E.odd = function (f) { return sane([E.fromRow(f, true)], true).map(function (x) { return x.text; }); };
  var NUTC = ['energy_kcal', 'protein_g', 'fat_g', 'carb_g', 'fiber_g', 'sodium_mg'], blank = function (r) { var o = Object.assign({}, r); NUTC.forEach(function (k) { o[k] = null; }); return o; };
  var KEEPCOL = ['id', 'meal_id', 'food_code', 'food_name', 'item_name'];
  /* 有問題的格子先當作沒填，不拿錯的數字去算 */
  var tidy = E.tidy = function (table, row) { var I = LIFE.store.inspect(table).find(function (b) { return !b.lost && b.id === (row._from || row.id); }), o = Object.assign({}, row, { _bad: I ? I.bad.filter(function (b) { return b.col !== 'id'; }) : [], _raw: I }); o._bad.forEach(function (b) { if (b.col in o && !KEEPCOL.includes(b.col)) o[b.col] = null; }); return o; };
  /* 唯一入口：foods 裡 AI 寫的列，拿來顯示、比較、存檔以前都先過這裡（E.offers、E.foodNews、選餐、收尾補品項都走它） */
  /* 清單的一道（別的入口寫的）：格子、合不合理都看過。不合理的數字先不用，原樣留在 _held。備註、名稱、店家是前一版的，接回來 */
  E.whole = function (f) {
    if (f.source === 'life_page' || f.source === 'manual') return f; var o = tidy('foods', f), V = LIFE.store.versions('foods', f.food_code), i = V.findIndex(function (x) { return x.id === f.id; }), was = null; if (i < 0) i = V.length; while (--i >= 0) if (V[i].source === 'life_page' || V[i].source === 'manual') { was = V[i]; break; }
    if (was) { o.food_name = was.food_name; o.place = was.place || o.place; o.sort_order = was.sort_order; o.eat_order = was.eat_order; o.note = E.aiNote(was.note, (/AI 說：([\s\S]*)$/.exec(o.note || '') || [])[1] || o.note); }
    var odd = sane([E.fromRow(o, true)], true); if (odd.length) { o = Object.assign(blank(o), { _held: o, _odd: odd.map(function (x) { return x.text; }) }); } return o;
  };
  E.who = function (r) { return r.estimated_by || LIFE.log.from(r); };

  /* ---------- 這一餐的品項與合計 ----------
     run：誰的哪一次。同一餐被兩個 AI（或同一個 AI 兩次）各寫一遍時會有兩份，只算第一份，問他。請對方重寫的（qb）算在原本那一份 */
  var SAW = 'meal-saw', saw = function () { return LIFE.keep(SAW) || {}; };
  var near = function (a, b) { return a === null || a === undefined ? b === null || b === undefined : b !== null && b !== undefined && Math.abs(a - b) <= .6; }, same = function (m, n) { return NUTC.every(function (k) { return near(m[k], n[k]); }); };
  var from1 = function (L) { return Array.from(new Set(L.map(function (y) { return LIFE.log.from(y.r); }))).join('、'); };
  /* 只因為編號相同而沒收的列。別的來源寫的＝同一份開場白給了兩個 AI，當成第二份來問；同一個來源、內容也一樣＝重複送，不用提 */
  var copies = E.copies = function (table) { return LIFE.store.inspect(table).filter(function (b) { return b.twin && String(b.twin.source) !== String(b.row.source); }); };
  var echo = function (b) { return !!b.twin && (String(b.twin.source) !== String(b.row.source) || ['item_name', 'food_name', 'energy_kcal', 'protein_g'].every(function (k) { return String(b.twin[k]) === String(b.row[k]); })); };
  E.mealView = function (m, items, pct) {
    var L = items.filter(function (x) { return x.meal_id === m.id; }).map(function (r) { var ai = r.source !== 'life_page', M = ai && LIFE.store.minted('meal_items', r.id); return { r: ai ? tidy('meal_items', r) : r, ai: ai, again: !!M && M.again, run: r.source + (M ? '|' + r.id.slice(0, -2) : ''), odd: [] }; }).concat(copies('meal_items').filter(function (b) { return b.as.meal_id === m.id; }).map(function (b) { return { r: Object.assign(b.as, { _bad: [] }), ai: true, again: false, run: b.row.source + '|' + b.id.slice(0, -2), odd: [] }; })), runs = [];
    L.forEach(function (y) { if (!y.again && !runs.includes(y.run)) runs.push(y.run); }); L.forEach(function (y) { if (y.again) y.run = runs.find(function (k) { return k.split('|')[0] === y.r.source; }) || runs[0] || 'again'; }); if (!runs.length && L.length) runs = ['again'];
    runs.forEach(function (k) { var R = L.filter(function (y) { return y.run === k && y.ai; }); sane(R.map(function (y) { return E.fromRow(y.r); }), true).forEach(function (f) { R[f.i].odd.push(f.text); }); });
    if (pct === undefined) pct = m.eaten_pct === null ? 100 : m.eaten_pct; var of = function (k) { return L.filter(function (y) { return k === null || y.run === k; }); }, num = function (R, all) { return E.numbers(E.portions(m, R.map(function (y) { return y.odd.length && !all ? blank(y.r) : y.r; })), pct); };
    var V = { rows: L, ai: L.filter(function (y) { return y.ai; }), base: of(runs[0]), runs: runs.map(function (k) { return { key: k, rows: of(k), who: from1(of(k)), num: num(of(k), true) }; }), num: num, all: L, odd: L.filter(function (y) { return y.odd.length; }).length };
    V.auto = num(V.base, false); V.can = [V.auto, num(V.base, true), num(L, false), num(L, true)].concat(V.runs.map(function (x) { return x.num; }));
    V.sig = JSON.stringify(L.map(function (y) { return [y.r.id].concat(NUTC.map(function (k) { return y.r[k]; })); })).split('').reduce(function (n, c) { return (n * 31 + c.charCodeAt(0)) >>> 0; }, 7);
    V.mine = m.energy_kcal !== null && !m.estimated_by || /・看過$/.test(m.estimated_by || ''); var ok = saw()[m.id] === V.sig;
    V.tail = V.mine && V.odd > 0 && near(m.energy_kcal, V.auto.energy_kcal) && near(m.protein_g, V.auto.protein_g); /* 他選過的沒變，只是多了數字不對的一樣 */
    /* 合計是照哪幾樣算的：他選了哪一份就是哪一份，準備畫面與吃的順序跟著它 */
    V.use = V.base; if (V.mine) { var by = V.runs.filter(function (x) { return same(m, x.num); }), one = by.find(function (x) { return m.estimated_by === x.who + '・看過'; }) || by[0]; V.use = one ? one.rows : same(m, num(L, true)) ? L : V.base; }
    V.clash = !!V.ai.length && V.mine && !ok && !V.tail && !V.can.some(function (n) { return same(m, n); }); /* 他改過或選過，之後對方又寫了別的 */
    V.ask = !!V.ai.length && (!V.mine || V.tail) && !ok && (V.runs.length > 1 || V.odd > 0); return V;
  };
  /* 換成吃了幾成。合計是照品項算的就照品項重算；他改過的，照他的數字按比例 */
  E.atPct = function (m, items, pct, late) {
    var V = E.mealView(m, items), p0 = m.eaten_pct === null ? 100 : m.eaten_pct, add = late && late.length ? E.portions(m, E.rows(late)) : [], use = E.portions(m, V.base.map(function (y) { return y.odd.length ? blank(y.r) : y.r; }));
    if (V.rows.length && (!p0 || m.energy_kcal === null || !V.mine && same(m, V.auto))) return E.numbers(use.concat(add), pct); var hit = V.rows.length && V.can.find(function (n) { return same(m, n); });
    if (hit === V.auto) return E.numbers(use.concat(add), pct); if (!p0) return {}; var x = add.length ? E.numbers(add, pct) : null, o = {};
    NUTC.forEach(function (k) { if (m[k] !== null) o[k] = E.r1(m[k] * pct / p0 + (x && x[k] || 0)); else if (x && k !== 'fat_g' && x[k] !== null && !V.rows.length) o[k] = x[k]; }); return o;
  };
  var pick = function (m, V, n, who) { LIFE.store.correct('meals', m.id, Object.assign({}, n, { estimated_by: who + '・看過' })); E.sawMeal(m, V); };
  E.sameNut = same;
  E.sawMeal = function (m, V) { var o = saw(), k = Object.keys(o); if (k.length > 30) delete o[k[0]]; o[m.id] = V.sig; LIFE.keep(SAW, o); };
  /* 這一餐要他決定的：兩份、不合理、和他改的不一樣。回節點陣列，沒有就空的。done 決定完重畫 */
  E.echo = echo;
  E.mealAsk = function (m, V, done) {
    var h = LIFE.h, kc = function (n) { return n.energy_kcal === null ? '沒有熱量' : LIFE.fmt(n.energy_kcal) + ' 大卡'; }, go = function (n, who) { if (LIFE.save(function () { pick(m, V, n, who); return true; }, { say: '合計用 ' + kc(n) })) done(); }, B = function (t, fn) { return LIFE.btn(t, fn, 's'); };
    if (V.clash) { var n = V.auto; return [h('div', { class: 'eat-ques' }, h('p', null, (saw()[m.id] ? 'AI 又寫了東西。' : 'AI 寫的和你填的不一樣。') + '你原本的合計是 ' + kc(m) + '，沒有動；照品項重算是 ' + kc(n) + (V.odd ? '（' + V.odd + ' 樣看起來不對，沒算）' : '') + '。要用新的合計嗎？'), h('div', { class: 'eat-two' }, B('用新的合計', function () { go(n, from1(V.base)); }), B('留我的', function () { E.sawMeal(m, V); done(); })))]; }
    if (!V.ask) return [];
    if (V.runs.length > 1 && !V.tail) return [h('div', { class: 'eat-ques' }, h('p', null, '這一餐好像被寫了兩次：' + V.runs.map(function (x) { return x.who + ' ' + x.rows.length + ' 樣、' + kc(x.num); }).join('；') + '。現在只算第一份。'), h('div', { class: 'eat-two' }, V.runs.map(function (x, i) { return B('只算' + (V.runs.some(function (y, j) { return j !== i && y.who === x.who; }) ? '第 ' + (i + 1) + ' 份' : ' ' + x.who + ' 的'), function () { go(x.num, x.who); }); }), B('都算', function () { go(V.num(V.all, true), from1(V.all)); })))];
    return [h('div', { class: 'eat-ques' }, h('p', null, V.odd + ' 樣的數字看起來不對，先不算進合計。'), h('div', { class: 'eat-two' }, B('數字沒錯，算進去', function () { go(V.num(V.base, true), from1(V.base)); }), V.tail ? B('不要算', function () { E.sawMeal(m, V); done(); }) : null))];
  };
  /* 沒收進去的列：編號、餐點編號、來源這些填錯的。from：問的時候試算表有幾列，之前的不算這一次的 */
  E.mealLost = function (mealId, pre, from) { return LIFE.store.inspect('meal_items', from || 0).filter(function (b) { return b.lost && !echo(b) && (from !== undefined && from !== null || String(b.row.meal_id) === mealId || pre && b.id.indexOf(pre) === 0); }); };
  var waits = function () { return (LIFE.keep(KEEP) || []).filter(function (w) { return Date.now() - w.at < DAYS; }); };
  E.expect = function (w) { LIFE.keep(KEEP, waits().filter(function (x) { return x.id !== w.id; }).concat([w])); };
  E.forget = function (id) { LIFE.keep(KEEP, waits().filter(function (x) { return x.id !== id; })); };
  /* 合計一律由現在算數的品項重算：更正、作廢、補列、別台先看到一半，都比內容，不比列數。他改過、選過的不動。
     這一頁手上的品項要比那一餐最後一次寫的還新才算：放著沒重讀的分頁，不能拿舊的品項蓋掉別處剛算好的 */
  E.absorb = function (D) {
    var W = waits(), n = 0;
    D.meals.forEach(function (m) {
      if (m.source !== 'life_page' || !E.canCount(m)) return; var w = W.find(function (x) { return x.id === m.id; }), has = D.meal_items.some(function (x) { return x.meal_id === m.id && x.source !== 'life_page'; }), had = !has && m.energy_kcal !== null && m.estimated_by && !D.meal_items.some(function (x) { return x.meal_id === m.id; }) && LIFE.store.wrote('meal_items', m.id), ours = !has && m.estimated_by && E.together(E.peopleOf(m)) && D.meal_items.some(function (x) { return x.meal_id === m.id; }); /* 一起吃的：別台調過每道，這台重讀後補算 */ if (!has && !had && !ours) return;
      var V = E.mealView(m, D.meal_items); if (has && w && !w.got) { w.got = 1; E.expect(w); } if (V.mine || !(D.at > Date.parse(m.written_at) + 999)) return;
      var c = {}, who = from1(V.base); if (!same(m, V.auto) || (m.is_nutrition_complete === null ? null : m.is_nutrition_complete) !== V.auto.is_nutrition_complete) Object.assign(c, V.auto); if (has && m.estimated_by !== who && V.base.every(function (y) { return y.ai; })) c.estimated_by = who; if (has && m.title === E.typeName(m.meal_type)) c.title = E.title(V.base.map(function (y) { return { name: y.r.item_name }; })).slice(0, 60);
      if (c.estimated_by && !m.estimated_by && !m.place) { var b = E.billOf(m.id); if (b && b.shop) c.place = b.shop; } /* 第一次收到時順便補店家 */
      if (Object.keys(c).length) { LIFE.store.correct('meals', m.id, c); n++; }
    }); return n;
  };

  /* ---------- 回到前景就重讀 ---------- 等的時候開著也每 15 秒看一次，最多十分鐘 */
  var busy = null, last = 0, open = function () { return waits().some(function (w) { return !w.got; }) || !!(E.fa && E.fa.step === 'asked'); };
  E.waiting = open;
  E.look = function (say) {
    if (busy) return busy; last = Date.now();
    busy = LIFE.store.read(['meals', 'meal_items', 'meal_shares', 'foods', 'expenses'], { fresh: true }).then(function (d) {
      if (d.stale) { if (say) LIFE.toast('沒有連上，等一下再看', { bad: true }); return; }
      var n = E.absorb(d), news = E.foodNews(d.foods) || (say && E.offers().length ? 'AI 改了清單上的一道，看要不要用' : ''), a = E.ask, bad = a && a.step === 'asked' && a.mealId ? E.mealLost(a.mealId, a.pre, a.n0).length : 0;
      if (n) LIFE.toast('收到了：這一餐的營養寫進來了'); else if (news) LIFE.toast(news); else if (say) LIFE.toast(bad ? '有寫進來，但格式不對，看一下' : '還沒看到。對方回「已寫入」以後再看一次');
      if (E.now || document.querySelector('dialog[open]:not(.eat-fd)') || document.activeElement && document.activeElement.matches('textarea,input:not([type=checkbox])')) return;
      if (E.foodSheet && E.foodSheet()) return; if (/^#(eat|home)?$/.test(location.hash || '#')) LIFE.refresh();
    }).catch(function (e) { console.warn(e); if (say) LIFE.toast('現在讀不到試算表，等一下再看', { bad: true }); }).finally(function () { busy = null; });
    return busy;
  };
  var back = function () { if (document.hidden || Date.now() - last < 3000 || LIFE.demo) return; if (open() || location.hash === '#eat' && !E.now || Date.now() - last > 60000) E.look(); };
  document.addEventListener('visibilitychange', back); window.addEventListener('focus', back);
  setInterval(function () { if (document.hidden || LIFE.demo || Date.now() - last < 14000) return; if (E.askedAt && Date.now() - E.askedAt < 6e5 && open()) E.look(); }, 15000);
})();
