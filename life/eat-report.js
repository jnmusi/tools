/* 吃飯節奏：帶去問 AI 的開場白，和貼回來的報告怎麼讀。只有文字進、資料出，不碰畫面、不存東西
   ---- 固定格式（v1） ---- 開始與結束標記中間，一樣東西一行，欄名：值，用直線隔開；另有合計、順序理由、建議用餐幾行。全文見 E.prompt()
   ---- 讀的時候 ---- 各家 AI 會多話、加粗、改成表格、給範圍、漏欄：讀得懂就讀，讀不到的留空，不補數字。
     任何換算（範圍取中間、克換毫克）都記在 item.hint[欄]，畫面會標出來；E.check() 再找缺的、離譜的、對不上的 */
'use strict';
(function () {
  var E = LIFE.eat, V = 1, UP = { kcal: 1, sodium: 1, bites: 1, chewSec: 1, minutes: 1, order: 1 }; /* 取整數的欄 */
  E.REPORT = V;
  /* 欄：[代號, 中文, 單位, 認得的寫法, 一樣東西超過多少就請他看一下] 最後一欄只用來抓單位寫錯或多一個零，不是吃多少的上限 */
  var F = [['kcal', '熱量', '大卡', '總?熱量|卡路里|總?大卡|calories?|energy|kcal', 3000], ['protein', '蛋白質', '克', '總?蛋白質?|protein', 200], ['fat', '脂肪', '克', '總?脂肪|脂質|油脂|(?:total )?fat', 200], ['carb', '碳水', '克', '總?碳水(?:化合物)?|醣類?|(?:total )?carb(?:s|ohydrates?)?', 400], ['fiber', '纖維', '克', '(?:總?膳食)?纖維質?|(?:dietary )?fib(?:er|re)', 60], ['sodium', '鈉', '毫克', '總?鈉(?:含量)?|sodium', 8000],
    ['bites', '口數', '口', '(?:預估|估計|大約)?(?:總?口數|幾口)|bites?', 150], ['chewSec', '每口嚼', '秒', '每口(?:要|約)?(?:咀)?嚼(?:幾秒|秒數|時間)?|咀嚼秒數|每口秒數', 60], ['chew', '難嚼', '', '難嚼(?:程度|度)?|(?:咀嚼)?難度|咀嚼(?:程度|難易度?)|口感|嚼勁|chewiness'], ['order', '順序', '', '(?:建議)?(?:吃的|進食|食用)?順序|order'], ['conf', '把握度', '', '把握度?|信心(?:度|程度|水準)?|可信度|確定度|confidence'],
    ['portion', '份量', '', '(?:估計|預估)?[份分]量|重量|portion|serving(?: size)?'], ['name', '名稱', '', '名稱|品名|菜名|食物(?:名稱)?|品項(?:名稱)?|項目|餐點(?:名稱)?|name|item|food'], ['why', '說明', '', '說明|備註|理由|依據|假設|notes?'], ['basis', '數字來源', '', '(?:數字|資料|營養)來源']];
  E.NUT = F.slice(0, 6).map(function (x) { return { k: x[0], label: x[1], unit: x[2] }; });
  E.CHEW = [['soft', '軟'], ['medium', '普通'], ['tough', '難嚼']].map(function (x) { return { value: x[0], label: x[1] }; });
  E.CONF = [['high', '高'], ['medium', '中'], ['low', '低']].map(function (x) { return { value: x[0], label: x[1] }; });
  E.BASIS = [['label', '包裝標示'], ['official', '店家公布'], ['estimate', '估的']].map(function (x) { return { value: x[0], label: x[1] }; });
  E.word = function (L, v) { var x = L.find(function (y) { return y.value === v; }); return x ? x.label : ''; };
  var MAX = {}, NAME = {}, UNIT = {}; F.forEach(function (x) { MAX[x[0]] = x[4]; NAME[x[0]] = x[1]; UNIT[x[0]] = x[2]; });

  /* ---------- 開場白 ---------- 只帶這一餐：他打的內容、照片張數、格式。不帶別的紀錄 */
  /* 帶出去的文字先拿掉價錢：估營養用不到，也不必讓 AI 知道花了多少 */
  E.noMoney = function (t) { return (t || '').replace(/(?:\bNT\$?|\bUS\$|[$＄])\s*\d[\d,]*(?:\.\d+)?(?:\s*元)?/gi, '').replace(/\d[\d,]*(?:\.\d+)?\s*(?:元|圓|塊錢)/g, '').replace(/[（(]\s*[）)]/g, '').replace(/[ \t]{2,}/g, ' ').trim(); };
  E.coin = function () { return LIFE.money ? LIFE.money.curs()[0].value : '台幣'; };
  /* 固定格式的空白表。bill：附了照片，順便讀帳單的總額。food：查常吃清單用，多一欄數字來源，沒有順序與合計；short：合計和理由也省掉 */
  E.form = function (food, short, bill) {
    var N = '熱量：〔數字〕大卡｜蛋白質：〔數字〕克｜脂肪：〔數字〕克｜碳水：〔數字〕克｜纖維：〔數字〕克｜鈉：〔數字〕毫克｜口數：〔數字〕口';
    return ['【飲食報告 v' + V + ' 開始】', '估算者：〔你是哪個 AI〕'].concat(food ? [] : ['店家：〔店名，沒有寫無〕'], bill ? ['帳單總額：〔照片上實付多少' + E.coin() + '，只寫數字，沒有寫無〕'] : [], ['品項1｜名稱：〔' + (food ? '照抄' : '名稱') + '〕｜份量：〔多少，約幾克〕｜' + N + '｜難嚼：〔軟、普通、難嚼〕｜每口嚼：〔數字〕秒｜' + (food ? '' : '順序：〔數字〕｜') + '把握度：〔高、中、低〕｜' + (food ? '數字來源：〔包裝標示、店家公布、估計〕｜' : '') + '說明：〔估不準的原因，沒有寫無〕', '品項2｜（每樣一行，欄位相同）'],
      food || short ? [] : ['合計｜' + N, '順序理由：〔一句話〕', '建議用餐：〔數字〕分鐘'], ['【飲食報告 v' + V + ' 結束】']);
  };
  /* 一起吃的：數字要寫全桌的，分的事這一頁做 */
  E.tableSay = function (p) { return '（' + p.adults + ' 個大人' + (p.kids ? '、' + p.kids + ' 個小孩' : '') + '一起吃。數字一律寫全桌端上來的整份，不要除以人數，我這邊會分）'; };
  E.prompt = function (text, pics, people) {
    text = E.noMoney(text);
    return ['請估這一餐的營養，並安排吃的順序。', '', '【我點的】', text || '（看照片）'].concat(people && people.adults + people.kids > 1 ? [E.tableSay(people)] : []).concat(pics ? ['（附 ' + pics + ' 張照片，請一起看。）'] : []).concat(['', '【怎麼估】',
      '1. 每樣東西一行。便當、套餐請拆開（飯、主菜、每樣配菜）；湯和飲料也算。',
      '2. 數字是端上來的整份。每格只寫一個數字，不寫範圍；真的估不出來就寫「不明」，不要編。',
      '3. 口數：整份用一般的一口大約吃幾口。難嚼：軟、普通、難嚼選一個。每口嚼：一口大約要嚼幾秒。',
      '4. 順序：1 最先吃，請依這一餐的內容安排，並寫理由。',
      '5. 把握度：高、中、低選一個；中或低時在「說明」寫哪裡估不準。',
      '6. 只回覆下面的格式，整份放在一個程式碼區塊裡。欄名、直線和標記照抄，不要表格、粗體，前後不要加話。', ''], E.form(false, false, !!pics)).join('\n');
  };

  /* ---------- 讀：先把寫法統一 ---------- */
  var LAB = F.map(function (x) { return x[3]; }).join('|'), STRONG = F.slice(0, 11).map(function (x) { return x[3]; }).join('|');
  var RX = F.map(function (x) { return [x[0], new RegExp('^(?:' + x[3] + ')$', 'i')]; });
  var SPLIT = new RegExp('[\\s,;:、。/(]+(?=(?:' + LAB + ')\\s*(?:\\([^)]*\\))?\\s*[:=])|[\\s,;:、。/]+(?=(?:' + STRONG + ')\\s*(?:約\\s*)?\\d)', 'gi');
  var GLUED = new RegExp('^(' + STRONG + ')\\s*((?:約|大約|不到)?\\s*(?:[<~-]|負|负)?\\s*\\d.*)$', 'i'), TAIL = new RegExp('^((?:約|大約)?\\s*\\d[\\d.\\s~-]*(?:大卡|千卡|毫克|公克|克|kcal|cal|mg|g|口)?)\\s*(?:的\\s*)?(' + STRONG + ')$', 'i');
  var START = /飲食報告\s*v?\s*(\d*)\s*開始/i, END = /飲食報告\s*v?\s*\d*\s*結束/i;
  /* 簡體的欄名換成這裡認得的；只換整個詞，品名裡的字不動 */
  var CN = [['饮食报告', '飲食報告'], ['开始】', '開始】'], ['结束】', '結束】'], ['热量', '熱量'], ['蛋白质', '蛋白質'], ['纤维', '纖維'], ['钠', '鈉'], ['口数', '口數'], ['难嚼', '難嚼'], ['顺序', '順序'], ['名称', '名稱'], ['品项', '品項'], ['说明', '說明'], ['备注', '備註'], ['合计', '合計'], ['总计', '總計'], ['总热量', '總熱量'], ['建议', '建議'], ['时间', '時間'], ['分钟', '分鐘'], ['预估', '預估'], ['约', '約'], ['重复', '重複'], ['咀嚼难度', '咀嚼難度']];
  var clean = function (s) {
    s = String(s || '').slice(-30000).replace(/([^\w\n\u4e00-\u9fff])\1{20,}/g, '$1$1$1'); CN.forEach(function (x) { s = s.split(x[0]).join(x[1]); });
    /* 從網頁直接選取的表格是用 Tab 隔開的，當成直線 */
    s = s.split('\n').map(function (l) { return (l.match(/\t/g) || []).length > 1 ? '|' + l.replace(/\t/g, '|') + '|' : l; }).join('\n');
    return s.normalize('NFKC').replace(/\r\n?/g, '\n').replace(/[\u200b-\u200f\u2060\ufeff\ufe0f]/g, '').replace(/[\u00a0\t]/g, ' ').replace(/<br\s*\/?>/gi, ' ').replace(/<\/?[a-z][^>\n]*>/gi, '').replace(/\\([|~*_\-<>[\]()#.])/g, '$1').replace(/\*\*|__|`+/g, '')
      .replace(/[│┃︱]/g, '|').replace(/[〜∼]/g, '~').replace(/≈/g, '約').replace(/≤|小於|少於|低於/g, '<').replace(/(\d)\s*[–—−]\s*(?=\d)/g, '$1-').replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
      .replace(/(\S)[ ,;。]*(?=品項\s*\d{1,2}\s*[|:.])/g, '$1\n').replace(/([^\s|整全本總])[ ,;。]*(?=(?:整餐|全餐|本餐)?(?:合計|總計)\s*[|:])/g, '$1\n').replace(/(\S)[ ,;。]*(?=(?:吃的順序|順序理由|建議用餐|估算者|店家|帳單總額)\s*:)/g, '$1\n').replace(/(\S)\s*(?=【?\s*飲食報告\s*v?\s*\d*\s*(?:開始|結束))/gi, function (m, c) { return c === '【' ? m : c + '\n'; });
  };
  var labelOf = function (s) { s = s.replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/^[\s*•·-]+|[\s*]+$/g, ''); var x = RX.find(function (r) { return r[1].test(s); }); return x ? x[0] : null; };
  /* 一行 → { first 沒有欄名的第一段, got:[[欄, 值]], n 有幾個營養或口數欄 } */
  var pairs = function (line) {
    var o = { first: '', got: [], n: 0 };
    line.replace(SPLIT, '|').split('|').forEach(function (s, i) {
      s = s.trim(); if (!s) return; if (/\)$/.test(s) && !s.includes('(')) s = s.slice(0, -1); var m = s.match(/^([^:=]{1,20}?)\s*[:=]\s*(.*)$/), k = m && labelOf(m[1]), v = m && m[2], u = m && (m[1].match(/\(([^)]*)\)/) || [])[1];
      if (!k && (m = s.match(GLUED))) { k = labelOf(m[1]); v = m[2]; } if (!k && (m = s.match(TAIL))) { k = labelOf(m[2]); v = m[1]; } if (!k && /^(?:約\s*)?\d[\d.\s~-]*(?:大卡|千卡|kcal)$/i.test(s)) { k = 'kcal'; v = s; }
      if (!k) { if (!o.got.length && !o.first) o.first = s; else if (o.got.length) o.got[o.got.length - 1][1] += ' ' + s; return; }
      if (u && !/[a-z克卡口秒]/i.test(v)) v += ' ' + u; o.got.push([k, v]); if (/^(kcal|protein|fat|carb|fiber|sodium|bites)$/.test(k)) o.n++;
    }); return o;
  };

  /* ---------- 讀：一格的值 ---------- 回 { v, hint }；hint 有值代表這個數字不是照抄 */
  var U = { kcal: '大卡|千卡|kcal|卡|cal', sodium: '毫克|公克|克|mg|g', bites: '口|匙|bites?', chewSec: '秒|s\\w*|下', minutes: '分鐘?|min\\w*' }, N = '(\\d+(?:\\.\\d+)?)';
  var num = function (s, k) {
    s = String(s || '').trim(); var raw = s.slice(0, 24), pm = /±|\+\/-/.test(s) ? s.slice(0, 16) : ''; if (pm) s = s.replace(/\s*(?:±|\+\/-)\s*[\d.]+/, ''); var u = U[k] || '公克|克|g', J = '\\s*(?:' + u + ')?\\s*(?:~|-|到|至)\\s*', all = '\\s*(?:' + u + ')(?![a-z])', m, v, hint = '', round = function (x) { return UP[k] ? Math.round(x) : Math.round(x * 10) / 10; };
    if (k === 'sodium' && /毫克|mg/i.test(s)) u = '毫克|mg'; all = '\\s*(?:' + u + ')(?![a-z])';
    if (k === 'kcal' && /大卡|千卡|kcal/i.test(s)) s = s.replace(/\d[\d.]*\s*(?:千焦|kj)/gi, ''); s = s.replace(/\d[\d.]*\s*%/g, '');
    if (/(?:^|[^\d\s克卡口秒匙%a-z])\s*[-−–]\s*\d|[負负]\s*\d/i.test(s)) return { v: null, hint: 'AI 寫「' + raw + '」，負數沒有採用' };
    if (k === 'order' && (m = s.match(/第?([一二三四五六七八九])/)) && !/\d/.test(s)) return { v: '一二三四五六七八九'.indexOf(m[1]) + 1, hint: '' };
    if (!/\d/.test(s)) return /^(?:無|无|沒有|没有|零|none)$/i.test(s) && !/^(bites|chewSec|minutes|order)$/.test(k) ? { v: 0, hint: '' } : { v: null, hint: s && !/^(?:-+|無|\.+)$/.test(s) && !/〔/.test(s) ? 'AI 寫「' + s.slice(0, 16) + '」，沒有數字' : '' };
    if ((m = s.match(new RegExp(N + J + N + all, 'i'))) || (!new RegExp(N + all, 'i').test(s) && (m = s.match(new RegExp(N + J + N, 'i'))))) { v = (+m[1] + +m[2]) / 2; hint = 'AI 給 ' + m[1] + '～' + m[2] + '，先取中間'; }
    else { m = s.match(new RegExp('(?:共|總計|合計|全部|整份)[^\\d]*(?:\\d+\\s*(?!' + u + ')[^\\d\\s]\\s*)?' + N + all, 'i')) || s.match(new RegExp(N + all, 'i')) || s.match(new RegExp(N)); v = +m[1]; if (pm) hint = 'AI 寫「' + pm + '」，取前面那個'; else if (new RegExp('(?:<|不到)\\s*' + m[1].replace('.', '\\.')).test(s)) hint = 'AI 寫不到 ' + m[1] + '，先用 ' + m[1]; }
    var used = m.slice(1).filter(Boolean).map(Number), rest = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(function (n) { return !used.includes(n); }), many = rest.length > 0;
    /* 數字相同、單位不同（3 塊，每塊 3 口）也是兩回事 */
    var twin = []; s.replace(new RegExp(N, 'g'), function (x, n, at) { if (used.includes(+n)) twin.push(s.slice(at + x.length)); }); if (k !== 'order' && twin.length > used.length) many = many || twin.some(function (t) { return /^\s*[\u4e00-\u9fffa-z]/i.test(t) && !new RegExp('^\\s*(?:' + u + '|到|至|左右|以上|以下|上下)', 'i').test(t); });
    if (many && hint && m[2]) { var t = s.match(new RegExp('(?:共|總計|合計|全部|整份)[^\\d]*' + N + all, 'i')); if (t) v = +t[1]; }
    if (k === 'kcal' && /千焦|kj/i.test(s) && !/大卡|千卡|kcal/i.test(s)) { v = v / 4.184; hint = 'AI 用千焦寫，換成大卡'; }
    if (k === 'sodium' && /(?:\d|\s)(?:公克|克|g)(?![a-z])/i.test(s) && !/毫克|mg/i.test(s)) { v = v * 1000; hint = 'AI 用克寫，換成毫克'; }
    if (!isFinite(v)) return { v: null, hint: 'AI 寫「' + raw + '」，看不出是多少' };
    return { v: round(v), hint: many ? 'AI 寫「' + raw + '」，不只一個數字，先用 ' + round(v) : hint };
  };
  var pct = function (s) { var m = s.match(/(\d+(?:\.\d+)?)\s*%/); return m ? +m[1] : null; };
  var READ = {
    basis: function (s) { return /〔/.test(s) ? null : /估|推|參考|類似|estimate/i.test(s) ? 'estimate' : /包裝|標示|標籤|label/i.test(s) ? 'label' : /公布|官方|官網|店家|official/i.test(s) ? 'official' : null; },
    chew: function (s) { var m = s.match(/^\D*(\d)\s*\/\s*5/); if (m) return +m[1] <= 2 ? 'soft' : +m[1] === 3 ? 'medium' : 'tough'; return /〔/.test(s) ? null : /適中|普通|中等|一般|medium|normal|^中/i.test(s) ? 'medium' : /不難|不硬|好咬|好嚼|軟|软|嫩|滑|容易|低|soft|easy|low/i.test(s) ? 'soft' : /難|难|硬|韌|韧|費|高|彈牙|tough|hard|high/i.test(s) ? 'tough' : null; },
    conf: function (s) { var p = pct(s); if (p !== null) return p >= 80 ? 'high' : p >= 50 ? 'medium' : 'low'; return /〔/.test(s) ? null : /中低|低|low/i.test(s) ? 'low' : /中|普通|medium|mid/i.test(s) ? 'medium' : /高|high/i.test(s) ? 'high' : null; }
  };
  var words = function (s) { s = String(s || '').trim(); return /^(?:無|无|没有|沒有|n\/?a|-+|none|不明)?$/i.test(s) || /〔/.test(s) ? null : s.replace(/([\u4e00-\u9fff」)]) ?, ?(?=[\u4e00-\u9fff「(])/g, '$1，').replace(/([\u4e00-\u9fff]) ?; ?/g, '$1；').slice(0, 200); }; /* 統一寫法時變成半形的逗號，中文之間的換回來 */
  var set = function (o, k, v) { /* 先寫到的算數，後面重複的不蓋；數字不同就標出來 */
    if (o.said) o.said[k] = 1;
    if (k === 'name' || k === 'portion' || k === 'why') { if (!o[k]) o[k] = words(v); return; }
    if (k === 'basis') { if (!o[k]) o[k] = READ[k](v); return; }
    if (k === 'chew' || k === 'conf') { if (!o[k]) { o[k] = READ[k](v); if (!o[k] && words(v)) o.hint[k] = 'AI 寫「' + v.slice(0, 16) + '」，看不出是哪一種'; if (k === 'chew' && o.chewSec === null && /\d\s*秒/.test(v)) set(o, 'chewSec', v); } return; }
    if (o[k] === null || o[k] === undefined) { var r = num(v, k); o[k] = r.v; if (r.hint) o.hint[k] = r.hint; else delete o.hint[k]; return; }
    var b = num(v, k).v; if (b !== null && b !== o[k]) o.hint[k] = 'AI 寫「' + o[k] + '、' + b + '」，不只一個數字，先用 ' + o[k];
  };
  var fresh = function () { return { name: null, portion: null, n: 1, kcal: null, protein: null, fat: null, carb: null, fiber: null, sodium: null, bites: null, chew: null, chewSec: null, order: null, conf: null, why: null, basis: null, hint: {} }; };
  E.newItem = fresh;
  E.anyNum = function (x) { return E.NUT.some(function (f) { return typeof x[f.k] === 'number'; }); };
  var full = function (x) { return ['kcal', 'protein', 'fat', 'carb', 'sodium', 'bites'].some(function (k) { return x[k] !== null; }); };

  /* ---------- 讀：整段 ---------- 一行一行看，記得現在在講哪一樣（cur）、還是在講合計或順序（at） */
  var read = function (text) {
    var R = { v: V, by: null, place: null, bill: null, items: [], total: { hint: {} }, reason: null, minutes: null, minHint: '', orderText: '' }, cur = null, at = '', table = null;
    var flat = function (s) { return (s || '').replace(/\s/g, ''); };
    /* 每寫一次就是新的一樣，同名也不併。只有兩種情況算同一樣：第二張表格照先後對上同名的；沒有「品項 N」編號、分兩段講、而且欄位完全沒重複的（讀完才併） */
    var open = function (name, sure, id) { cur = fresh(); cur.sure = sure; cur.said = {}; cur.id = id || 0; cur.name = words(name); R.items.push(cur); return cur; };
    var openRow = function (name) { var old = flat(name) && R.items.find(function (x) { return flat(x.name) === flat(name) && x.tab !== table; }); if (old) cur = old; else open(name, true); cur.tab = table; return cur; };
    text.split('\n').forEach(function (raw) {
      var line = raw.replace(/^[\s>#*•·\-+]+(?!\d)/, '').trim(), m; if (!line || START.test(line) || END.test(line)) return;
      if (/^[|\s:\-=]+$/.test(raw)) return; /* 表格的橫線 */
      var cells = line.includes('|') ? line.replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); }) : [];
      /* 表格：欄名那一行認得出三欄以上、裡面沒有數字 */
      var cols = cells.length > 2 ? cells.map(labelOf) : []; if (cols.filter(Boolean).length > 2 && !/\d/.test(line.replace(/\([^)]*\)/g, ''))) { table = { cols: cols, units: cells.map(function (c) { return (c.match(/\(([^)]*)\)/) || [])[1] || ''; }) }; if (!cols.includes('name')) { var z = cols.findIndex(function (c, i) { return !c && !/^(?:#|no\.?|編號)?$/i.test(cells[i]); }); if (z < 0) z = cols.indexOf(null); if (z >= 0) table.cols[z] = 'name'; } cur = null; at = ''; return; }
      if (table && cells.length > 2 && !/:\s*\S/.test(line)) {
        var c = table.cols, name = cells[c.indexOf('name')] || '', sum = /^(?:整餐|全餐)?\s*(?:合計|總計|總和|total)/i.test(name || cells[0]), o = sum ? R.total : openRow(name.replace(/^\d+[.)、]\s*/, ''));
        c.forEach(function (k, i) { if (k && k !== 'name' && cells[i]) set(o, k, cells[i] + (table.units[i] && !/[a-z克卡口秒]/i.test(cells[i]) ? ' ' + table.units[i] : '')); }); return;
      }
      table = null;
      /* 整餐的幾行 */
      if ((m = line.match(/^(?:估算者|填寫者|由誰估算|模型|AI)\s*[:|]\s*(.+)$/i))) { R.by = (words(m[1]) || '').slice(0, 40) || null; return; }
      if ((m = line.match(/^(?:店家|店名|餐廳)\s*[:|]\s*(.+)$/))) { R.place = (words(m[1]) || '').slice(0, 60) || null; return; }
      if ((m = line.match(/^帳單總額\s*[:|]\s*(.*)$/))) { R.bill = E.billNum(m[1]); return; }
      if ((m = line.match(/^(?:吃的|進食|用餐)?(?:順序)?的?(?:理由|原因)\s*[:|]\s*(.+)$/)) || (m = line.match(/^順序(?:說明|依據)\s*[:|]\s*(.+)$/))) { R.reason = words(m[1]); at = 'order'; return; }
      if ((m = line.match(/^(?:建議|適合|合適|預估|推薦)的?(?:用餐|吃飯|進食)?(?:時間|分鐘數?|長度)?\s*(?:\([^)]*\))?\s*[:|]?\s*(.*\d.*)$/)) && /分|min|\)/i.test(line)) { var t = num(m[1], 'minutes'); R.minutes = t.v; R.minHint = t.hint; at = 'order'; return; }
      if ((m = line.match(/^(?:建議)?(?:的)?(?:吃的|進食|用餐|食用|吃)?順序(?:建議)?\s*(?:[:|]\s*(.*))?$/)) && !/^\d+$/.test((m[1] || '').trim())) { R.orderText += ' ' + (m[1] || ''); at = 'order'; cur = null; return; }
      if ((m = line.match(/^(?:整餐|全餐|本餐|這餐|整體)?的?(?:營養)?(?:合計|總計|總和|加總|小計|total)[^:|\d]*[:|]?\s*(.*)$/i))) { at = 'total'; cur = null; pairs(m[1]).got.forEach(function (g) { set(R.total, g[0], g[1]); }); return; }
      if ((m = line.match(/^總(熱量|大卡|蛋白質?|脂肪|碳水(?:化合物)?|膳食纖維|鈉)\s*[:約]?\s*(.*\d.*)$/)) && at !== 'item') { set(R.total, labelOf(m[1]), m[2]); return; }
      /* 一樣東西的開頭：「品項1」「1.」；講順序時的編號不算，除非那一行真的有數字欄 */
      var no = line.match(/^(品項|項目|餐點|食物|item)\s*[#(]?\s*(\d{1,2}|[一二三四五六七八九十])\s*[).、:|\s]*(.*)$/i) || (line.match(/^()[(]?(\d{1,2})[).、]\s*(.*)$/)), p = pairs(no ? no[3] : line);
      if (no && (no[1] || at !== 'order' || p.n > 1)) { at = 'item'; var nm = p.first.replace(/[\s:,-]+$/, ''), given = p.got.find(function (g) { return g[0] === 'name'; }); var num1 = no[1] ? no[1] + no[2] : '', kin = num1 && !nm && !given && R.items.find(function (x) { return x.id === num1; }); if (kin) cur = kin; else open(given ? given[1] : nm, !!no[1] || p.n > 1, num1); if (given && nm && !cur.why) cur.why = null; p.got.forEach(function (g) { set(cur, g[0], g[1]); }); return; }
      if (at === 'order') { if (no || p.n < 2) { R.orderText += ' ' + (no ? no[3] : line); return; } }
      var named = p.got.find(function (g) { return g[0] === 'name'; });
      var lead = flat(p.first.replace(/[\s:,-]+$/, '')); if (named || (p.first && (p.n > 1 || p.got.length && R.items.some(function (x) { return flat(x.name) === lead; })))) { at = 'item'; open(named ? named[1] : p.first.replace(/[\s:,-]+$/, ''), true); p.got.forEach(function (g) { set(cur, g[0], g[1]); }); return; }
      if (p.got.length) { if (at === 'total') p.got.forEach(function (g) { set(R.total, g[0], g[1]); }); else if (cur) p.got.forEach(function (g) { set(cur, g[0], g[1]); }); return; }
      /* 自成一行的品名（下面幾行才是數字）：先記著，後面有數字才算 */
      if (raw !== raw.replace(/^\s*(?:#+|\*\*|[*•-])\s*/, '') && line.length <= 30 && !/[。!?]/.test(line)) { at = 'item'; open(line.replace(/[\s:]+$/, ''), false); }
    });
    R.items = R.items.filter(function (x) {
      if (x.id || x.tab || !x.name) return true; var keys = Object.keys(x.said).filter(function (k) { return k !== 'name'; }), at = R.items.indexOf(x);
      var y = R.items.slice(0, at).find(function (o) { return !o.gone && flat(o.name) === flat(x.name) && !keys.some(function (k) { return o.said[k]; }); }); if (!y || !keys.length || !Object.keys(y.said).length) return true;
      keys.forEach(function (k) { y[k] = x[k]; y.said[k] = 1; if (x.hint[k]) y.hint[k] = x.hint[k]; }); x.gone = true; return false;
    });
    R.items = R.items.filter(function (x) { return !(x.name && /〔|每樣一行/.test(x.name)) && (full(x) || x.sure && x.name); });
    R.items.forEach(function (x) { var m = !x.portion && x.name && x.name.match(/^(.+?)\s*\(([^()]*\d[^()]*)\)$/); if (m) { x.name = m[1]; x.portion = m[2]; } if (x.name) x.name = x.name.replace(/^["'「]+|["'」]+$/g, '').slice(0, 60); if (x.portion) x.portion = x.portion.slice(0, 60); delete x.sure; delete x.said; delete x.id; delete x.tab; });
    /* 每一樣沒寫順序，但有一句「青菜 → 肉 → 飯」：照那句排 */
    if (R.items.length > 1 && R.items.every(function (x) { return x.order === null; }) && R.orderText) {
      var T = R.orderText.replace(/\s/g, ''), L = R.items.map(function (x) { return { x: x, p: x.name ? T.indexOf(x.name.replace(/\s/g, '')) : -1 }; });
      if (L.every(function (y) { return y.p >= 0; })) L.sort(function (a, b) { return a.p - b.p; }).forEach(function (y, i) { y.x.order = i + 1; });
    }
    return R;
  };
  /**
   * 貼回來的文字 → 報告。讀不出任何一樣就回 null。
   * 一次貼了整段對話（連開場白的範本一起）：每一份都讀，取最後一份有內容的
   */
  E.parseReport = function (text) {
    var s = clean(text), parts = [], L = s.split('\n'), cur = null;
    L.forEach(function (l) { var m = l.match(START); if (m) { parts.push(cur = { v: +m[1] || V, L: [], end: false }); return; } if (END.test(l)) { if (cur) cur.end = true; cur = null; return; } if (cur) cur.L.push(l); });
    for (var i = parts.length - 1; i >= 0; i--) { var r = read(parts[i].L.join('\n')); if (r.items.some(full)) { r.v = parts[i].v; r.cut = !parts[i].end; r.loose = false; return r; } }
    var w = read(s); if (!w.items.some(full)) return null; w.loose = true; w.cut = false; return w;
  };
  /* 剪貼簿裡還是開場白，不是回覆 */
  E.isPrompt = function (text) { return /〔數字〕大卡/.test(text) && /【(?:怎麼[估查]|寫到哪)】/.test(text); };

  /* ---------- 對一遍 ---------- */
  /* 是不是酒：寧可窄。先拿掉酒名，剩下的字裡有菜、肉、甜點就不算（紅酒燉牛肉、啤酒鴨） */
  var DRINK = /無酒精|啤酒|生啤|精釀|紅酒|白酒|紅白酒|葡萄酒|氣泡酒|清酒|燒酒|燒酎|威士忌|伏特加|琴酒|蘭姆酒?|龍舌蘭酒?|高粱酒?|梅酒|米酒|紹興酒|水果酒|調酒|雞尾酒|香檳|沙瓦|\b(?:beer|lager|ipa|wine|sake|soju|whisk(?:e)?y|vodka|gin|rum|tequila|cocktail|highball|champagne)\b/gi;
  var DISH = /[燉燒滷煮炒炸烤蒸煎燴醃焗拌焢醉鴨雞鵝牛豬羊魚蝦蟹蛤貝肉排骨腸腳翅蛋麵飯粥湯鍋餃包餅糕凍糖醬豆腐菇茸]|葡萄|冰淇淋|巧克力|果醬|root|batter|stew|chicken|beef|pork|fish|cake|sauce|raisin|cream|vinegar/i;
  E.isDrink = function (name) { var s = String(name || ''), rest = s.replace(DRINK, ''); return rest !== s && !/無酒精|零酒精|(?<!\d)0(?:\.0+)?\s*%/.test(s) && !DISH.test(rest); };
  var r1 = function (n) { return Math.round(n * 10) / 10; };
  /* 各欄加起來：{ kcal:{ v, less 有幾樣沒給 } } */
  E.sums = function (items) { var o = {}; E.NUT.concat([{ k: 'bites' }]).forEach(function (f) { var has = items.filter(function (x) { return x[f.k] !== null; }); o[f.k] = { v: has.length ? r1(has.reduce(function (n, x) { return n + x[f.k] * x.n; }, 0)) : null, less: items.length - has.length }; }); return o; };
  /* 要他看一下的地方：[{ i 第幾樣（整餐是 -1）, bad 可能錯了（false＝只是告訴他）, text }]。這裡只指出來，不改數字 */
  E.check = function (R, food) { /* food：查常吃清單用的，不看順序與建議分鐘 */
    var out = [], add = function (i, bad, text) { out.push({ i: i, bad: bad, text: text }); }, S = E.sums(R.items);
    if (R.cut) add(-1, true, '報告沒有結尾，可能沒有複製完整，看看有沒有少東西');
    if (R.loose) add(-1, false, 'AI 沒照格式寫，看得懂的都讀進來了，每一樣看一下');
    if (R.v !== V) add(-1, false, '這份報告是 v' + R.v + ' 的格式，這一頁讀的是 v' + V);
    /* 同名、熱量相同，而且兩邊都有寫的數字都一樣（只重講一部分的也算） */
    var twin = function (x, y) { var nm = function (z) { return (z.name || '').replace(/\s/g, ''); }; return nm(x) === nm(y) && x.kcal === y.kcal && E.NUT.map(function (f) { return f.k; }).concat('bites').every(function (k) { return x[k] === null || y[k] === null || x[k] === undefined || y[k] === undefined || x[k] === y[k]; }); };
    R.items.forEach(function (x, i) {
      if (!x.name) add(i, true, '沒有名稱');
      else if (x.kcal !== null && R.items.some(function (y, j) { return j < i && twin(x, y); })) { add(i, true, '和前面的「' + x.name + '」名稱和有寫的數字都一樣，可能重複；真的點了兩份就不用管'); out[out.length - 1].dup = true; }
      var why = function (k) { return x.hint[k] ? '（' + x.hint[k].replace('，沒有數字', '') + '）' : ''; };
      Object.keys(x.hint).forEach(function (k) { if (x[k] !== null || k !== 'kcal' && k !== 'bites') add(i, /不只一個|負數|看不出是多少/.test(x.hint[k]), NAME[k] + '：' + x.hint[k]); });
      if (x.kcal === null) add(i, true, '沒有熱量' + why('kcal'));
      var miss = E.NUT.slice(1).filter(function (f) { return x[f.k] === null && !x.hint[f.k]; }).map(function (f) { return f.label; }); if (miss.length) add(i, false, '沒有給' + miss.join('、'));
      if (!x.bites) add(i, !food, '沒有口數' + why('bites') + (food ? '' : '，這一樣排不了要吃多久')); if (!food && x.order === null && R.items.length > 1) add(i, false, '沒有給順序，照列出來的位置排');
      Object.keys(MAX).forEach(function (k) { if (MAX[k] && x[k] > MAX[k]) add(i, true, NAME[k] + ' ' + x[k] + ' ' + UNIT[k] + '，多得不太對'); });
      if (x.sodium > 0 && x.sodium < 5 && x.kcal > 100) add(i, true, '鈉只有 ' + x.sodium + ' 毫克，可能是用克寫的');
      if (x.fiber !== null && x.carb !== null && x.fiber > x.carb) add(i, true, '纖維比碳水還多');
      if (x.kcal !== null && x.protein !== null && x.fat !== null && x.carb !== null) { var e = Math.round(x.protein * 4 + x.fat * 9 + x.carb * 4), wine = E.isDrink(x.name) && x.kcal > e && x.kcal <= 1000; /* 酒精自己有熱量，三大營養素本來就加不到 */ if (!wine && Math.abs(e - x.kcal) > Math.max(50, x.kcal * .25)) add(i, true, '熱量寫 ' + x.kcal + ' 大卡，照蛋白質、脂肪、碳水換算約 ' + e + ' 大卡'); }
      if (x.conf === 'low') add(i, false, 'AI 自己說把握低' + (x.why ? '：' + x.why : ''));
    });
    /* 合計只拿來對，畫面和紀錄一律用每一樣加起來的 */
    E.NUT.concat([{ k: 'bites', label: '口數', unit: '口' }]).forEach(function (f) {
      var t = R.total[f.k], s = S[f.k]; if (t === null || t === undefined) return;
      if (s.v === null) add(-1, true, 'AI 只給了整餐' + f.label + ' ' + t + ' ' + f.unit + '，沒有分到每一樣'); else if (!s.less && Math.abs(t - s.v) > Math.max(f.k === 'kcal' ? 10 : f.k === 'sodium' ? 30 : 2, s.v * .05)) add(-1, true, f.label + '：AI 寫合計 ' + t + '，每一樣加起來是 ' + s.v + ' ' + f.unit + '，這裡用加起來的');
    });
    if (food) return out; if (R.minutes !== null && (R.minutes < 3 || R.minutes > 120)) add(-1, true, '建議用餐 ' + R.minutes + ' 分鐘，看起來不對'); else if (R.minHint) add(-1, false, '建議用餐：' + R.minHint);
    return out;
  };
})();
