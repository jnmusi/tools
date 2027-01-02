/* 投資模擬 小孩頁：筒裡的小世界。
   畫面：家（四個玻璃筒）→ 走進需要筒、分享筒（丟硬幣）、想要筒（目標）；投資筒先看玻璃罐裡的三種錢，再走去三家店的市集；星期六先在市集看結果。
   一步一步來（v2.4.0，工單 SK-032～039）：大人跟他清點好，口袋才有錢 → 分享筒 → 需要筒 → 投資筒先看結果，再把剩下的投進去 → 買賣 → 大人按「結束」。
   選好硬幣按「投進去」才算，按了就不能拿回；首頁只有現在該去的筒是亮的（engine.js step）。結束後這一頁鎖到下一個星期六。
   只管畫面與動作；帳都在 ./engine.js 算，登入、讀寫檔在 ./boot.js（window.MONEY）。設定表的數字由 boot.js 蓋進 Engine.RULES。
   畫面上每個中文字都有注音（./zhuyin.js）；例外：輸入框裡正在打的字、數字。
   背景音樂掛點：document 上的事件 money:home、money:enter、money:arrive、money:market、money:shop、money:leave（detail 帶筒或店的代號），之後從管理室配樂時接這裡。
   動畫只動位置、大小、透明度，讓平板的顯示晶片自己算，畫面才平順不閃。 */
(function () {
'use strict';
var E = window.Engine, R = E.RULES, M = window.MONEY, S = null;
var $ = function (q) { return document.querySelector(q); };
function Z(t, c) { return window.ZY.html(t, c); }
var esc = window.ZY.esc;
function emit(n, d) { try { document.dispatchEvent(new CustomEvent('money:' + n, { detail: d || null })); } catch (e) {} }
var W = 2720, H = 1530, FOCUS = 1515;
var JARS = [
  { k: 'need', n: 1, bk: ['need'], amb: 'dust', name: '需要筒', x: 960, gx: '64%', gy: '33%', gc: 'rgba(255,205,120,.85)', rc: 'rgba(255,185,95,.6)' },
  { k: 'share', n: 2, bk: ['offer', 'home', 'give'], amb: 'petal', name: '分享筒', x: 1330, gx: '50%', gy: '24%', gc: 'rgba(255,248,200,.55)', rc: 'rgba(150,215,130,.5)' },
  { k: 'invest', n: 3, bk: ['invest'], amb: 'bokeh', name: '投資筒', x: 1700, gx: '70%', gy: '50%', gc: 'rgba(255,205,120,.75)', rc: 'rgba(255,165,105,.55)' },
  { k: 'want', n: 4, bk: ['want'], amb: 'star', name: '想要筒', x: 2070, gx: '50%', gy: '62%', gc: 'rgba(150,175,255,.6)', rc: 'rgba(110,130,255,.55)', stars: true }
];
var SHOPS = [
  { k: 'dep', npc: 'owl', x: 19.6, nx: 20, name: '貓頭鷹銀行', prod: '定存', amb: 'dust', rc: 'rgba(170,215,205,.5)' },
  { k: 'stock', npc: 'fox', x: 50, nx: 50, name: '狐狸玩具工坊', prod: '股票', amb: 'dust', rc: 'rgba(255,190,150,.5)' },
  { k: 'fund', npc: 'rabbit', x: 80.4, nx: 80.4, name: '兔子合作社', prod: '基金', amb: 'petal', rc: 'rgba(190,215,255,.5)' }
];
var PN = { dep: '定存', fund: '基金', stock: '股票' };
var BN = { need: '需要筒', home: '分享筒「家裡用的」', give: '分享筒「祝福別人」', offer: '分享筒「獻給神的」', invest: '投資筒', want: '想要筒' };
var SAY = {
  alloc: '每個星期六有 {a} 元。先放分享筒，再放需要筒，最後投資。',
  dep: '借給銀行 {p} 元，{w} 個星期後拿回 {b} 元。時間還沒到，不能拿。',
  stock: '買一份，你就是小老闆。玩具大賣，漲很多；沒人買，跌很多。',
  fund: '買一份，整條街的店你都有一點點。常常漲一點，有時候跌一點。',
  loss: '投資的錢有時候會變少。別的筒不會少。'
};
var GOAL_ICONS = [['🧸', '玩具'], ['📚', '書'], ['🌀', '陀螺'], ['⚽', '球'], ['🧱', '積木'], ['🖍️', '畫筆'], ['🚲', '腳踏車'], ['🎵', '樂器'], ['🎮', '遊戲'], ['🎁', '禮物'], ['⭐', '別的']];
/* 拿錢出來：一次只問一件事，先問幾元，再點一張圖就記好了（v2.2.0） */
var SPENDS = {
  give: { ask: '要拿多少元祝福別人？', how: '要怎麼祝福別人？', list: [['🎁', '送禮物'], ['🍙', '請吃東西'], ['💝', '捐出去'], ['⭐', '別的']] },
  need: { ask: '要拿多少元出來用？', how: '要用在哪裡？', list: [['✏️', '文具'], ['🍙', '吃的'], ['🚌', '車錢'], ['⭐', '別的']] },
  want: { ask: '要拿多少元出來用？', how: '要用在哪裡？', list: [['🧸', '玩具'], ['📚', '書'], ['🎁', '禮物'], ['⭐', '別的']] }
};
var QUESTIONS = ['這一季，你最喜歡哪一樣商品？為什麼？', '有沒有哪一次價錢跌了？那時候你心裡在想什麼？', '如果重來一次，你會怎麼分 50 元？', '你的目標離你還有多遠？想不想換一個？'];
var JW = 330, KINDS = [1, 5, 10, 50];
var cur = null, base = .47, tall = false, busy = false, mode = 'jar', shop = null, slot = 'give', cid = 0, warnT = 0, warnTxt = '', asked = '';

function fill(t, o) { return t.replace(/\{(\w)\}/g, function (_, k) { return o[k]; }); }
function sayOf(k) { return k === 'alloc' ? fill(SAY.alloc, { a: R.allowance, m: R.minEach }) : k === 'dep' ? fill(SAY.dep, { p: R.dep.price, w: R.dep.weeks, b: R.dep.back }) : SAY[k]; }
function md(ymd) { var d = E.parseYmd(ymd); return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'; }
function amtOf(j) { return j.bk.reduce(function (a, b) { return a + E.jarTotal(S, b); }, 0); }   /* 筒裡數得到的硬幣；投資筒含投資中的 */
function freeOf(j) { return j.bk.reduce(function (a, b) { return a + S.buckets[b]; }, 0); }       /* 真的在筒裡、可以拿出來用的 */
/* 畫面上的數字：大人按「結束」以前，他這次分的、買的、賣的都馬上算進來（engine.js shown） */
function showOf(j) { return openNow() ? E.shown(S)[j.k] : amtOf(j); }
/* 想要筒：按「結束」以後才真的放進去的（圓夢、賺的） */
function wantMore() { return showOf(jarOf('want')) - S.buckets.want; }
function openNow() { return E.open(S); }
/** 現在這一步要去哪一個筒；'' ＝都可以進去，none＝都還不行 */
var STEPJAR = { offer: 'share', share: 'share', order2: 'share', need: 'need', order: 'need', see: 'invest', invest: 'invest', settle: 'none', count: 'none', closed: 'none' };
function stepJar() { return M.view ? '' : STEPJAR[E.step(S)] || ''; }
function subNow() { return S.week >= 1 ? E.subOf(S, S.week) : null; }
function shopOf(k) { return SHOPS.filter(function (x) { return x.k === k; })[0]; }
function jarOf(k) { return JARS.filter(function (x) { return x.k === k; })[0]; }
function satNow() { return S.week >= 2 && S.seen < S.week; }
function save() { S.rev = (S.rev || 0) + 1; M.save(S); }

/* ---------- 版面：整張畫照螢幕縮放 ---------- */
function fit() {
  var vw = innerWidth, vh = innerHeight, r = vw / vh, s, ox = 0;
  tall = r < 1.25;
  if (tall) { s = vw / 1900; ox = (W / 2 - FOCUS) * s; } else { s = Math.max(vw / W, vh / H); }
  base = s; document.body.classList.toggle('tall', tall);
  var st = document.documentElement.style;
  st.setProperty('--s', s.toFixed(4)); st.setProperty('--u', s.toFixed(4)); st.setProperty('--ox', ox.toFixed(1) + 'px'); st.setProperty('--oy', '0px');
}

/* ---------- 家：四個筒 ---------- */
function stars(n) { var out = '', i; for (i = 0; i < n; i++) out += '<i class="star" style="left:' + (18 + Math.random() * 64).toFixed(1) + '%;top:' + (26 + Math.random() * 52).toFixed(1) + '%;animation-delay:-' + (Math.random() * 2.6).toFixed(2) + 's"></i>'; return out; }
function flecks(n) { var out = '', i; for (i = 0; i < n; i++) out += '<i class="fleck" style="left:' + (22 + Math.random() * 56).toFixed(0) + '%;animation-delay:-' + (Math.random() * 5).toFixed(2) + 's;animation-duration:' + (4 + Math.random() * 3).toFixed(1) + 's"></i>'; return out; }
function buildJars() {
  $('#jars').innerHTML = JARS.map(function (j, i) {
    return '<div class="jar" id="jar-' + j.k + '" data-k="' + j.k + '" role="button" aria-label="' + j.name + '" style="left:' + (j.x - JW / 2) + 'px;top:425px;--mask:url(a/jar' + j.n + '_mask.webp);--gx:' + j.gx + ';--gy:' + j.gy + ';--gc:' + j.gc + ';--d:-' + (i * 1.7) + 's;--r:' + [-2, 1.5, -1, 2][i] + 'deg">' +
      '<div class="halo"></div><div class="sh"></div><div class="lift"><img src="a/jar' + j.n + '_c.webp" alt="" draggable="false">' +
      '<div class="lights"><div class="glow"></div>' + (j.stars ? stars(6) : flecks(2)) + '<div class="shine"></div></div></div><div class="tag" id="tag-' + j.k + '"></div></div>';
  }).join('');
}
var was = {};
function put(id, html) { if (was[id] === html) return; was[id] = html; $(id).innerHTML = html; }   /* 內容沒變就不重寫，畫面才不會閃 */
function tags() { JARS.forEach(function (j) { put('#tag-' + j.k, Z(j.name) + '<span class="amt"><b>' + showOf(j) + '</b>' + Z('元') + '</span>'); }); }
/** 這一格這次還要放哪幾顆（engine.js fillPlan）；草稿沒變就用上次算好的 */
var planMemo = {};
function planOf(b) { var k = S.week + '|' + S.seen + '|' + b + '|' + JSON.stringify([S.draft, S.bags, S.buckets]); if (planMemo.k !== k) planMemo = { k: k, p: E.fillPlan(S, b) }; return planMemo.p; }
/** 奉獻存滿了：可以帶去教會幾元 */
function giveNow() { return E.offerReady(S); }
/** 家裡下面那句話：只說現在要做的一件事 */
function hintText() {
  switch (E.step(S)) {
    case 'pre': return '星期六開始！' + md(S.startYmd) + '見。';
    case 'settle': return '先把花掉的錢拿出來。';
    case 'count': return '請爸爸媽媽一起數錢。';
    case 'offer': case 'share': return '點分享筒。';
    case 'order2': return '再點分享筒。';
    case 'need': case 'order': return '點需要筒。';
    case 'see': return '點投資筒，看結果。';
    case 'invest': return '點投資筒。';
    case 'trade': return '都好了！請爸媽按結束。';
  }
  return '';
}
function hud() {
  if (!S) return;
  tags(); var h = hintText(), st = E.step(S), to = stepJar(), pre = !M.demo && st === 'pre';   // pre＝還沒到開始那天：只能等，所以給他試玩的入口
  put('#hint', h ? Z(h) : '');
  JARS.forEach(function (j) { var c = $('#jar-' + j.k).classList; c.toggle('dim', !!to && to !== j.k); c.toggle('call', to === j.k); });
  $('#go').hidden = !pre; if (pre) { $('#go').setAttribute('data-act', 'trydemo'); put('#go', Z('先玩玩看')); } $('#go').classList.toggle('side', pre);
  $('#pouch').hidden = !openNow(); if (openNow()) put('#pouch', '<div class="left">' + Z('口袋有') + '<b>' + E.shown(S).bag + '</b>' + Z('元') + '</div>');
  if (M.demo) $('#demo').textContent = st === 'count' ? '示範：爸媽清點好了' : st === 'trade' ? '示範：爸媽按結束' : '示範：跳到下一個星期六';
  put('#bookbtn', '<i class="bk"></i>' + Z('小帳本'));
}

/* ---------- 筒裡的硬幣：自動疊成一疊一疊 ---------- */
/* 每種硬幣有自己固定的位置，由左到右是 50、10、5、1，越小的越靠前；一疊滿了多出來的排到後面 */
var PRIMARY = { 50: [28.5, 80.8, 2], 10: [47, 82.2, 3], 5: [63.5, 83.6, 4], 1: [76, 85, 5] }, EXTRA = [[38, 76.4, 1], [58, 76.6, 1], [72, 77.2, 1], [24, 77, 1]], STEP = 2.7, SHOWMAX = 60;
function coinCount(j) { var o = {}, paid = j.k === 'invest' && openNow() ? E.paidOf(S) : null;   /* 投資筒：這次買東西付的也畫進去 */ KINDS.forEach(function (v) { o[v] = Math.min(SHOWMAX, j.bk.reduce(function (a, b) { return a + S.coins[b][v]; }, 0) + S.draft.put.reduce(function (a, p) { return a + (p.v === v && j.bk.indexOf(p.b) >= 0 ? 1 : 0); }, 0) + (paid ? paid[v] : 0)); }); return o; }
/** 畫面上的硬幣（有編號，動畫要認得是哪一顆）對齊存檔裡的顆數 */
function syncCoins(j) {
  var want = coinCount(j); j.coins = j.coins || [];
  KINDS.forEach(function (v) { var a = j.coins.filter(function (c) { return c.v === v; }), n = want[v] - a.length;
    while (n-- > 0) j.coins.push({ v: v, id: ++cid });
    a.slice(want[v]).forEach(function (c) { j.coins.splice(j.coins.indexOf(c), 1); }); });
}
function layout(coins) {
  var cap = 12, by = function (v) { return coins.filter(function (c) { return c.v === v; }); }, extra = function () { return [50, 10, 5, 1].reduce(function (n, v) { return n + Math.max(0, Math.ceil(by(v).length / cap) - 1); }, 0); };
  while (extra() > EXTRA.length && cap < 26) cap += 2;
  var out = {}, ei = 0, pl = function (st, sp, z0) { st.forEach(function (c, lv) { out[c.id] = { x: sp[0] + ((c.id * 37) % 5 - 2) * .3, y: sp[1] - lv * STEP, z: sp[2] * 100 + lv }; }); };
  [50, 10, 5, 1].forEach(function (v) { var a = by(v), k; if (!a.length) return; pl(a.slice(0, cap), PRIMARY[v]); for (k = cap; k < a.length; k += cap) pl(a.slice(k, k + cap), EXTRA[Math.min(ei++, EXTRA.length - 1)]); });
  return out;
}
function coinHtml(c, p, cls) { return '<i class="coin k' + c.v + (cls ? ' ' + cls : '') + '" data-id="' + c.id + '" style="left:' + p.x.toFixed(2) + '%;top:' + p.y.toFixed(2) + '%;--y:' + p.y.toFixed(2) + '%;z-index:' + p.z + '"></i>'; }
function pileHtml(j) { syncCoins(j); var L = layout(j.coins); return j.coins.map(function (c) { return coinHtml(c, L[c.id]); }).join(''); }
function settle(j) { var L = layout(j.coins); [].forEach.call($('#pile').children, function (el) { var p = L[el.getAttribute('data-id')]; if (!p) return; el.style.left = p.x.toFixed(2) + '%'; el.style.top = p.y.toFixed(2) + '%'; el.style.setProperty('--y', p.y.toFixed(2) + '%'); el.style.zIndex = p.z; }); return L; }

/* ---------- 走進筒裡看到的牌子 ---------- */
function btn(act, label, cls, data, dis) { var d = '', k; for (k in data || {}) d += ' data-' + k + '="' + esc(data[k]) + '"'; return '<button type="button" class="cbtn ' + (cls || '') + '" data-act="' + act + '"' + d + (dis ? ' disabled' : '') + '>' + label + '</button>'; }
/** 現在能不能在這個筒選硬幣：輪到它、或選了還沒投進去；都投好以後，投資筒裡沒買東西的錢也可以搬來 */
function canPick(j) {
  if (!openNow() || j.k === 'want') return false; var st = E.step(S); if (STEPJAR[st] === j.k && st !== 'see' || E.canTakeBack(S, j.bk)) return true;
  return st === 'trade' && j.k !== 'invest' && E.shown(S).idle > E.pocket(S).min;
}
function slotOf(j) { return j.k === 'share' ? slot : j.k; }
/** 筒裡那一句話：這次要放幾元 → 按「投進去」→ 下一步去哪裡 */
function jarLine(j, pick) {
  if (!openNow()) return ''; var st = E.step(S), left = STEPJAR[st] === j.k ? planOf(slotOf(j)).sum : 0, nx = STEPJAR[st], name = nx && nx !== 'none' && nx !== j.k ? jarOf(nx).name : '';
  if (left) return E.canTakeBack(S, j.bk) ? '再放 ' + left + ' 元。' : '這次放 ' + left + ' 元。';
  if (E.canTakeBack(S, j.bk)) return '選好了，按「投進去」。';
  return name ? '投好了！回家點' + name + '。' : '';
}
function trayHtml(j) {
  var c = E.pocket(S).bagSum ? E.hand(S) : E.tray(S), p = E.shown(S), mine = E.canTakeBack(S, j.bk), more = STEPJAR[E.step(S)] === j.k && planOf(slotOf(j)).sum;
  return '<div class="left2">' + Z(p.bag || E.step(S) !== 'trade' ? '口袋有 ' + p.bag + ' 元' : '投資筒可以拿 ' + (p.idle - E.pocket(S).min) + ' 元') + '</div><div class="tray">' + KINDS.filter(function (v) { return c[v] || mine && S.draft.put.some(function (x) { return x.v === v && !x.f; }); }).map(function (v) { return btn('drop', '<i class="ci"></i>' + Z(v + ' 元') + '<span class="cnt">' + c[v] + '</span>', 'k' + v + (c[v] ? '' : ' gone'), { v: v }, !c[v]); }).join('') + btn('back', Z('拿回來'), 'ghost', null, !mine) + '</div>' +
    '<div class="tray low">' + (more ? btn('fillall', Z('一次放好'), 'ghost') : '') + btn('commit', Z('投進去'), 'gold', null, !E.loose(S)) + '</div>';
}
function panelHtml() {
  var j = cur, pick = canPick(j), o = E.pocket(S), n = showOf(j), h = '<h2>' + Z(j.name) + '</h2><div class="card amount">' + Z('裡面有') + '<b id="amt">' + n + '</b>' + Z('元') + '</div>', line;
  if (j.k === 'want') return h.replace('card amount', 'card amount low') + goalsHtml();
  if (j.k === 'share') { if (pick && o.lackOffer) slot = 'offer'; n -= S.buckets.offer + E.putSum(S, ['offer']); h += giftsHtml(pick, n, pick ? 0 : giveNow(), o); }   // 奉獻不算進 100 元
  line = warnTxt || jarLine(j, pick);
  if (j.k === 'need') h += '<div class="card say' + (warnTxt ? ' warn' : '') + '">' + (line ? Z(line) : '') + '<div class="bar2"><i style="width:' + Math.min(100, Math.round(n / R.needLine * 100)) + '%"></i></div><div class="barn">' + Z(n >= R.needLine ? '滿 ' + R.needLine + ' 元了' : '還差 ' + (R.needLine - n) + ' 元') + (n >= R.needLine ? '' : Z(R.needLine + ' 元')) + '</div></div>';
  else if (line) h += '<div class="card say' + (warnTxt ? ' warn' : '') + '">' + Z(line) + '</div>';
  if (pick) return h + trayHtml(j);
  if (j.k === 'invest') return h + investHtml();
  return h + (j.k === 'need' ? '<div class="tray low">' + btn('spend', Z('拿錢出來用'), 'ghost', null, !freeOf(j)) + '</div>' : '');
}
/** 分享筒的兩張牌子：獻給神的、祝福別人。分錢時點牌子選要放哪一格；要拿出去的按鈕就在自己的牌子裡 */
function giftsHtml(pickable, n, gn, o) {
  var god = S.buckets.offer + E.putSum(S, ['offer']), times = Math.min(R.monthWeeks, S.offerN + (openNow() && o.offerDue && !o.lackOffer ? 1 : 0)), dots = '', i, give = S.buckets.give;
  for (i = 0; i < R.monthWeeks; i++) dots += '<i class="' + (i < times ? 'on' : '') + '"></i>';
  var one = function (k, name, amt, mid, foot) { return '<div class="gift' + (pickable ? ' can' : '') + (pickable && slot === k ? ' on' : '') + '"' + (pickable ? ' role="button" data-act="slot" data-s="' + k + '"' : '') + '><div class="gn">' + Z(name) + '</div><div class="ga"><b>' + amt + '</b>' + Z('元') + '</div>' + mid + (pickable ? '' : '<div class="gf">' + foot + '</div>') + '</div>'; };
  return '<div class="gifts">' + one('offer', '獻給神的', god, '<div class="dots">' + dots + '</div>', gn ? btn('offer', Z('帶去奉獻'), 'gold') : Z(times >= R.monthWeeks ? '滿 ' + R.monthWeeks + ' 次了' : '再放 ' + (R.monthWeeks - times) + ' 次')) +
    one('give', '祝福別人', n, '<div class="bar2"><i style="width:' + Math.min(100, Math.round(n / R.needLine * 100)) + '%"></i></div>', give && !pickable ? btn('spend', Z('拿去祝福'), 'gold') : Z(n >= R.needLine ? '滿 ' + R.needLine + ' 元了' : '還差 ' + (R.needLine - n) + ' 元')) + '</div>';
}
/** 投資筒的玻璃罐：先看到裡面有哪三種錢，再走去市集（v2.2.0） */
function investHtml() {
  var p = E.investParts(S), row = function (t, v) { return '<div class="ir">' + Z(t) + '<span class="amt"><b>' + v + '</b>' + Z('元') + '</span></div>'; };
  return '<div class="card parts">' + row('買了東西的', p.held) + row('還沒買的', p.rest) + row('可以搬走的', p.back) + '</div>' +
    '<div class="tray low">' + btn('tomarket', Z('去市集'), 'gold') + (openNow() && E.maxDream(S) ? btn('dream', Z('搬去想要筒'), 'ghost') : '') + '</div>';
}
/** 目標路（v2.3.0）：深色是想要筒的錢，淺色是投資筒的錢，小人站在兩個合起來的地方。每段路畫一樣長，不照價錢 */
function roadHtml(more) {   // more：正在選、還沒按好的搬錢，多幾元到想要筒
  var r = E.goalRoad(S), L = r.stops, n = L.length, pos = function (v) { var i, a = 0; for (i = 0; i < n; i++) { if (v < L[i].at) return (i + (v - a) / (L[i].at - a)) / n * 100; a = L[i].at; } return 100; }, x = pos(r.all).toFixed(1); if (!n) return ''; r.want += more || 0; r.invest -= more || 0;
  return '<div class="road n' + n + '"><div class="rin"><div class="me" style="left:' + x + '%"><span class="here">' + Z('你在這裡') + '</span><i></i></div><div class="way"><i class="all" style="width:' + x + '%"></i><i class="has" style="width:' + pos(r.want).toFixed(1) + '%"></i></div>' +
    L.map(function (g, i) { return '<div class="stop' + (g.far ? ' far' : '') + (r.all >= g.at ? ' on' : '') + '" style="left:' + ((i + 1) / n * 100) + '%"><span class="em">' + esc(g.icon) + '</span>' + Z(g.name.length > 4 ? g.name.slice(0, 3) + '…' : g.name) + Z(g.price + ' 元') + '</div>'; }).join('') + '</div>' +
    '<div class="rkey"><i class="k1"></i>' + Z('想要筒 ' + r.want + ' 元') + '<i class="k2"></i>' + Z('投資筒 ' + r.invest + ' 元') + '</div></div>';
}
function delayText(n) {
  var d = n > 0 ? E.goalDelay(S, n) : null; if (!d) return '';
  return (d.buy ? '買了這個，「' : '花掉 ' + n + ' 元，「') + d.name + '」' + (d.enough ? '的錢還是夠。' : '大約晚' + (d.weeks ? ' ' + d.weeks + ' 個星期。' : '不到 1 個星期。'));
}
function goalsHtml() {
  var gp = E.goalProgress(S, wantMore()), h = (gp.length ? '' : '<div class="card say">' + Z('你想存錢買什麼？') + '</div>') + '<div class="card roadcard">' + roadHtml() + '</div><div class="goals">';
  gp.forEach(function (g, i) {
    h += '<div class="card goal"><div class="gh"><span class="em">' + esc(g.icon) + '</span>' + Z(g.name) + '</div>' +
      '<div class="gl">' + Z(g.done ? S.buckets.want >= g.price ? '存到 ' + g.price + ' 元了！' : '錢夠了！' : '還差 ' + g.lack + ' 元') + '</div><div class="gb">' + (g.done && S.buckets.want >= g.price ? btn('goalbuy', Z('買到了'), 'sm gold', { id: g.id }) : '') + btn('goaldel', Z('不要了'), 'sm ghost', { id: g.id }) + '</div></div>';
  });
  return h + '</div><div class="tray low">' + (gp.length < R.maxGoals ? btn('goalnew', Z('加一個目標'), 'gold') : '') + (gp.length > 1 ? btn('goalswap', Z('換順序'), 'ghost') : '') + btn('spend', Z('拿錢出來用'), 'ghost', null, !amtOf(cur)) + (openNow() && gp.length && E.treeValue(S) ? btn('dream', Z('用投資筒的錢'), 'ghost') : '') + '</div>';
}
function panel() { $('#panel').innerHTML = panelHtml(); }
function panelSoft() { var r = $('#room'); r.classList.add('soft'); panel(); void r.offsetWidth; setTimeout(function () { r.classList.remove('soft'); }, 60); }
function warn(t) { warnTxt = t; clearTimeout(warnT); warnT = setTimeout(function () { warnTxt = ''; if (cur && mode === 'jar') panelSoft(); }, 5200); snd.tick(330, .05); }
function bump() { var b = $('#amt'); if (!b) return; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
function drop(v) {
  var j = cur, r = E.drop(S, slotOf(j), v), e = r.err;
  if (!r.ok) { if (e === 'small' && slot === 'offer' && j.k === 'share') warn('太多了，換小一點的硬幣。'); else if (e === 'small') warn('這裡先放 ' + E.pocket(S).minShare + ' 元就好。'); else if (e === 'min') warn('這些要留給別的筒。'); else if (e === 'order') warn(E.step(S) === 'order' || E.pocket(S).toNeed ? '夠了，剩下的放需要筒。' : '先放別的筒。'); else if (e === 'offer') warn('先放獻給神的。'); else if (e === 'cart') warn('錢買東西了，先去店裡少買一點。'); else return; panelSoft(); return; }
  warnTxt = ''; if (j.k === 'share' && slot === 'offer' && !E.pocket(S).lackOffer && E.pocket(S).lackShare) slot = 'give'; save(); syncCoins(j);   // 奉獻放夠了，換到下一格
  var pile = $('#pile'), L = settle(j), c = j.coins.filter(function (x) { return x.v === v; }).pop();
  if (c && !pile.querySelector('[data-id="' + c.id + '"]')) {
    pile.insertAdjacentHTML('beforeend', coinHtml(c, L[c.id], 'drop')); var el = pile.lastElementChild;
    setTimeout(function () { snd.clink(v); sparks(el); bump(); }, 590); setTimeout(function () { el.classList.remove('drop'); }, 900);
  } else snd.clink(v);
  panelSoft();
}
function takeBack() { warnTxt = '';
  var j = cur, r = E.takeBack(S, j.k === 'share' && E.canTakeBack(S, [slot]) ? [slot] : j.bk); if (!r.ok) return;
  save(); var pile = $('#pile'), old = {}; j.coins.forEach(function (c) { old[c.id] = 1; }); syncCoins(j); j.coins.forEach(function (c) { delete old[c.id]; });
  Object.keys(old).forEach(function (id) { var el = pile.querySelector('[data-id="' + id + '"]'); if (el) { el.removeAttribute('data-id'); el.classList.remove('drop'); el.classList.add('out'); setTimeout(function () { el.remove(); }, 340); } });
  settle(j); snd.tick(900, .05); panelSoft(); bump();
}
/** 投進去：真的硬幣也在這時候放進筒裡，之後不能拿回 */
function commitPut() { if (!E.commit(S).ok) return; warnTxt = ''; save(); snd.chime(); [].forEach.call($('#pile').children, function (el, i) { if (i < 6) setTimeout(function () { sparks(el); }, i * 70); }); panelSoft(); bump(); }
/** 選了沒按「投進去」就走：硬幣回到口袋 */
function dropLoose() { if (M.view || !E.loose(S) || !E.unput(S).ok) return false; save(); return true; }
function rePile() { if ($('#pile') && cur) $('#pile').innerHTML = pileHtml(cur); }

/* ---------- 市集：三家店的木牌 ---------- */
var seen = {}, slipOn = false;
function priceFrom(k) { return S.prices[k][Math.max(1, Math.min(S.seen || 1, S.week))]; }
function times(k) { var n = 1, w; for (w = Math.max(1, S.seen) + 1; w <= S.week; w++) n *= S.split[k][w] || 1; return n; }   /* 這段時間一份變成幾份 */
/** 上次看過之後到現在：每一週發的錢與賺賠合起來 */
function since() { var o = { pay: [], pl: { dep: 0, fund: 0, stock: 0 } }, w, r; for (w = Math.max(1, S.seen); w < S.week; w++) { r = S.weeks[w]; if (!r) continue; r.payouts.forEach(function (p) { o.pay.push(p); }); ['dep', 'fund', 'stock'].forEach(function (k) { o.pl[k] += r.pl[k]; }); } return o; }
function depNext() { return S.dep.reduce(function (m, d) { return Math.min(m, d.due - S.week); }, 99); }
/** 按「結束」以後會有幾份 */
function have(k) { return E.held(S, k) - (S.draft.sell[k] || 0) + (S.draft.cart[k] || 0); }
function icon(k) { return k === 'dep' ? sprout(2) : '<span class="em">' + (k === 'stock' ? '🎠' : '🥕') + '</span>'; }
function own(k, n, max) { var o = '', i; for (i = 0; i < Math.min(n, max); i++) o += icon(k); return '<div class="own">' + o + (n > max ? '<b>×' + n + '</b>' : '') + '</div>'; }
function boardFront(h) { return '<span class="chip">' + Z(h.prod) + '</span>' + (mode === 'market' ? '<div class="price"><b>' + E.priceNow(S, h.k) + '</b></div>' + own(h.k, have(h.k), 5) : ''); }
function cantBuy(k) { return !S.draft.cart[k] && !E.maxCart(S, k); }
function satInfo(h, D) {
  var k = h.k, n = E.held(S, k), a, b, d, f, L = [];
  if (k === 'dep') {
    var u = D.pay.reduce(function (x, p) { return x + p.units; }, 0), c = D.pay.reduce(function (x, p) { return x + p.win; }, 0);
    if (u) L.push(u + ' 份時間到了，賺了 ' + c + ' 元。');
    if (n) L.push((u ? '還有 ' : '你有 ') + n + ' 份，最快再等 ' + depNext() + ' 個星期。');
    if (!L.length) L.push('你現在沒有借錢給銀行。');
    return { back: u ? Z('賺了') + '<b>' + c + '</b>' + Z('元') : Z(n ? '還在放' : '還沒有'), say: L };
  }
  a = priceFrom(k); b = E.priceNow(S, k); f = times(k); d = b * f - a;
  if (f > 1) L.push('漲到 ' + b * f + ' 元！1 份變 ' + f + ' 份，每份 ' + b + ' 元。');
  else L.push(d ? a + ' 元變 ' + b + ' 元，' + (d > 0 ? '多 ' : '少 ') + Math.abs(d) + ' 元。' : '還是 ' + b + ' 元，沒有變。');
  if (n) L.push('你有 ' + n + ' 份' + (D.pl[k] ? '，一共' + (D.pl[k] > 0 ? '多 ' : '少 ') + Math.abs(D.pl[k]) + ' 元。' : '。'));
  return { back: '<b>' + a + '</b><i class="arr">→</i><b>' + b * f + '</b>', say: L };
}
/** 可以投資幾元；已經選了要買的，也畫出口袋付了哪幾顆硬幣 */
function fundHtml(o) {
  var p = E.paidOf(S), n = p ? E.sumCoins(p) : 0, most = SHOPS.reduce(function (a, x) { return S.draft.cart[x.k] ? a : Math.max(a, E.maxCart(S, x.k) * E.priceNow(S, x.k)); }, 0), h = Z('可以投資') + '<b>' + Math.max(o.buy, most) + '</b>' + Z('元'); if (!n) return h;
  return h + '<span class="paid">' + Z('付了') + KINDS.slice().reverse().filter(function (v) { return p[v]; }).map(function (v) { return '<span class="pc k' + v + '"><i class="ci"></i><b>' + v + '</b>' + (p[v] > 1 ? '×' + p[v] : '') + '</span>'; }).join('') + '</span>';
}
/** 市集下面：可以投資幾元，買不起的店變暗 */
function marketNote() {
  var op = openNow(), any = SHOPS.some(function (h) { return !cantBuy(h.k); }), n = $('#satnote'), o = E.pocket(S);
  SHOPS.forEach(function (h) { $('#board-' + h.k).classList.toggle('off', !op || cantBuy(h.k)); });
  $('#fund').hidden = !op; if (op) $('#fund').innerHTML = fundHtml(o);
  var L = ['stock', 'fund'].map(ownOf).filter(Boolean), v = L.reduce(function (a, x) { return a + x.now; }, 0), dv = L.reduce(function (a, x) { return a + x.d; }, 0), own1 = L.length ? '你買的現在值 ' + v + ' 元，' + diffTxt(dv) + '。' + (dv > 0 ? '賣掉才拿得到。' : dv < 0 ? '賣掉才算賠。' : '') : '';
  var t1 = !op ? '下個星期六再來買賣。' : any ? '' : o.room < R.dep.price ? '投資筒滿 ' + R.treeMax + ' 元了，多的會放進想要筒。' : '不夠買一份。錢先留著，下個星期再買。';
  n.innerHTML = [own1, t1].filter(Boolean).map(function (t) { return '<div>' + Z(t) + '</div>'; }).join(''); n.classList.toggle('none', op && any && !own1);
}
function buildMarket() {
  var D = since(); seen = {}; slipOn = false;
  $('#cast').innerHTML = SHOPS.map(function (h) { return '<div class="npc" data-shop="' + h.k + '" id="npc-' + h.k + '" style="left:' + h.nx + '%"><img src="a/npc_' + h.npc + '.webp" alt="" draggable="false"></div>'; }).join('');
  $('#satbox').innerHTML = SHOPS.map(function (h) { h.info = satInfo(h, D); return '<div class="board" data-shop="' + h.k + '" id="board-' + h.k + '" role="button" aria-label="' + h.name + '" style="left:' + h.x + '%"><div class="sway"><div class="flip"><div class="face f">' + boardFront(h) + '</div><div class="face b"><span class="chip">' + Z(h.prod) + '</span><div class="price">' + h.info.back + '</div></div></div></div><i class="tap"></i></div>'; }).join('');
  $('#satnote').classList.remove('none'); $('#fund').hidden = true; if (mode === 'market') marketNote(); else $('#satnote').innerHTML = '<div>' + Z('點一家店，看這個星期的結果。') + '</div>';
}
function note(rows, act, label) {
  var n = $('#satnote'); n.classList.add('swap');
  setTimeout(function () { n.innerHTML = rows.map(function (t) { return '<div>' + (t.charAt(0) === '<' ? t : Z(t)) + '</div>'; }).join('') + (act ? btn(act, Z(label), 'satnext gold') : ''); n.classList.remove('swap'); }, 300);
}
function hop(k) { var n = $('#npc-' + k); n.classList.remove('hop'); void n.offsetWidth; n.classList.add('hop'); }
function satTap(k) {
  var h = shopOf(k), b = $('#board-' + k); hop(k);
  if (!seen[k]) { seen[k] = true; b.classList.add('done'); snd.tick(520, .05); setTimeout(function () { snd.tick(390, .04); }, 420); }
  note(h.info.say, SHOPS.every(function (x) { return seen[x.k]; }) ? 'slip' : '', '看完了');
}
function satSlip() {
  var L = []; snd.chime(); slipOn = true; if (E.markSeen(S, S.week).ok) save();
  L.push(S.earn ? '<span class="zrow">' + Z('投資賺了') + '<b>' + S.earn + '</b>' + Z('元！') + '</span>' : '結果看完了。');
  note(L, S.earn ? 'earn' : 'marketgo', S.earn ? '賺的放哪裡？' : '下一步');
}
function toMarket() {   /* 看完結果，牌子翻回來變成市集 */
  if (busy || mode !== 'sat') return; mode = 'market'; homeLabel(); [].forEach.call(document.querySelectorAll('.board.done'), function (b) { b.classList.remove('done'); }); emit('market');
  $('#satnote').classList.add('swap'); setTimeout(function () { if (mode === 'market' && !shop) buildMarket(); $('#satnote').classList.remove('swap'); }, 1100);
}
/** 投資筒的玻璃罐 ↔ 市集：畫面淡掉、換一張再亮起來 */
function swapRoom(toMk) {
  if (busy) return; busy = true; var room = $('#room'), bg = $('#roombg'), u = toMk ? 'a/sat.jpg' : 'a/scene3.jpg'; warnTxt = ''; room.classList.remove('arrived', 'open'); snd.whoosh(toMk, 1.4); if (toMk) emit('market');
  anims.push(bg.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: toMk ? 'scale(1.12)' : 'scale(.98)' }], { duration: 700, easing: 'ease-in', fill: 'both' }));
  Promise.all([readyPics([u], 2500), new Promise(function (r) { setTimeout(r, 760); })]).then(function () {
    mode = toMk ? 'market' : 'jar'; room.classList.toggle('satmode', toMk); setBg(u); if (toMk) buildMarket(); else { refract(3); rePile(); panel(); emit('enter', 'invest'); } homeLabel(); Amb.start(toMk ? 'dust' : cur.amb);
    stopAnims(); anims.push(bg.animate([{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 900, easing: 'ease-out', fill: 'both' }));
    setTimeout(function () { room.classList.add('arrived'); if (!toMk) { room.classList.add('open'); emit('arrive', 'invest'); } snd.chime(); }, 450); setTimeout(function () { busy = false; if (later && !toMk) M.sync(); }, 950);
  });
}
/* 大張的畫：平常只先下載，要用之前才解開；解好才換上去，畫面不會先空一塊再補上 */
var pics = {};
function pic(u) { var im = pics[u]; if (!im) { im = pics[u] = new Image(); im.className = 'pic'; im.alt = ''; im.draggable = false; im.decoding = 'async'; im.onerror = function () { delete pics[u]; }; im.src = u; } return im; }
function readyPics(us, ms) { return Promise.race([Promise.all(us.map(function (u) { var im = pic(u); return im.decode ? im.decode().catch(function () {}) : null; })), new Promise(function (r) { setTimeout(r, ms); })]); }
function setPic(box, u) { var im = pic(u), old = box.querySelector('.pic'); if (old === im) return; if (old) old.remove(); box.insertBefore(im, box.firstChild); }
function setBg(u) { setPic($('#roombg'), u); }
/* 筒是半透明的：用同一張畫的模糊小圖對準位置當底，不用平板每一格都重新算模糊 */
function refract(n) { var r = $('#big'), vw = innerWidth, vh = innerHeight, w = Math.max(vw, vh * 16 / 9), h = w * 9 / 16, x = 0, y = 0, e = r; while (e && e.id !== 'room') { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
  r.style.setProperty('--rb', 'url(a/scene' + n + '_blur.jpg)'); r.style.setProperty('--rs', w.toFixed(0) + 'px ' + h.toFixed(0) + 'px'); r.style.setProperty('--rp', ((vw - w) / 2 - x).toFixed(0) + 'px ' + ((vh - h) / 2 - y).toFixed(0) + 'px'); }
function homeLabel() { var b = $('#room .home'); if (!b) return; var t = shop ? '回市集' : mode === 'market' ? '回投資筒' : '回家'; b.innerHTML = Z(t); }

/* ---------- 走進店裡：買、賣 ---------- */
function sprout(age) { var a = Math.max(0, Math.min(1, age / R.dep.weeks)), h = 6 + a * 22, lf = 3 + a * 8; return '<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M9 34h22l-3 16H12z" fill="#b8683a" stroke="#6b3a1b" stroke-width="1.6"/><path d="M7 30h26v5H7z" fill="#cf7d49" stroke="#6b3a1b" stroke-width="1.6"/><path d="M20 30V' + (30 - h).toFixed(1) + '" stroke="#4d7d2b" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="' + (20 - lf * .8).toFixed(1) + '" cy="' + (31 - h).toFixed(1) + '" rx="' + lf.toFixed(1) + '" ry="' + (lf * .5).toFixed(1) + '" fill="#7dbb46" transform="rotate(24 ' + (20 - lf * .8).toFixed(1) + ' ' + (31 - h).toFixed(1) + ')"/><ellipse cx="' + (20 + lf * .8).toFixed(1) + '" cy="' + (31 - h).toFixed(1) + '" rx="' + lf.toFixed(1) + '" ry="' + (lf * .5).toFixed(1) + '" fill="#8fcb55" transform="rotate(-24 ' + (20 + lf * .8).toFixed(1) + ' ' + (31 - h).toFixed(1) + ')"/>' + (a >= 1 ? '<circle cx="20" cy="' + (28 - h).toFixed(1) + '" r="4" fill="#ffd54a"/>' : '') + '</svg>'; }
function depLines() { var m = {}; S.dep.forEach(function (d) { var l = d.due - S.week; m[l] = (m[l] || 0) + 1; }); return m; }
var COL = { fund: '#3f7fc4', stock: '#d1493f' };
function chart(ser, big) {
  var ks = Object.keys(ser), n = ser[ks[0]].length, all = [], w = big ? 340 : 176, h = big ? 150 : 84, p = big ? 22 : 14; ks.forEach(function (k) { all = all.concat(ser[k]); });
  var lo = Math.min.apply(0, all) - 1, hi = Math.max.apply(0, all) + 1, X = function (i) { return p + (n < 2 ? 0 : i * (w - p * 1.8) / (n - 1)); }, Y = function (v) { return h - 14 - (v - lo) * (h - (big ? 30 : 42)) / Math.max(1, hi - lo); };
  return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="每個星期的價錢"><path d="M' + p + ' ' + (h - 12) + 'H' + (w - 8) + '" stroke="#b79a6b" stroke-width="1.5"/>' + ks.map(function (k) {
    return '<polyline fill="none" stroke="' + COL[k] + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="' + ser[k].map(function (v, i) { return X(i).toFixed(1) + ',' + Y(v).toFixed(1); }).join(' ') + '"/>' + ser[k].map(function (v, i) { return i === n - 1 || i === 0 ? '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="4.5" fill="' + COL[k] + '"/><text x="' + X(i).toFixed(1) + '" y="' + (Y(v) - 9).toFixed(1) + '" font-size="' + (big ? 15 : 24) + '" text-anchor="' + (i ? 'end' : 'start') + '" fill="' + COL[k] + '">' + v + '</text>' : ''; }).join('');
  }).join('') + '</svg>';
}
/** 架子上的東西：原來有的，加上這次要買的；太多就寫 ×幾份 */
function shelf(k) {
  var n = E.held(S, k) - (S.draft.sell[k] || 0), c = S.draft.cart[k], op = openNow(), max = 7, o = '', i, d = k === 'dep' ? S.dep.slice().sort(function (a, b) { return a.due - b.due; }) : null;
  for (i = 0; i < Math.min(n, c ? max - Math.min(c, 3) : max); i++) o += '<button type="button" class="toy" data-act="toy" data-i="' + i + '"' + (op || d ? '' : ' disabled') + '>' + (d ? sprout(R.dep.weeks - (d[i].due - S.week)) : icon(k)) + '</button>';
  for (var m = 0; m < c && i < max; m++, i++) o += '<span class="toy new">' + (d ? sprout(0) : icon(k)) + '</span>';
  return '<div class="shelf"><div class="toys">' + o + (n + c > max ? '<b>×' + (n + c) + '</b>' : '') + '</div><i></i></div>';
}
/** 手上的基金、股票：幾份、買的時候幾元、現在值幾元（還沒賣，所以只是「值」） */
function ownOf(k) { var u = S[k].units - (S.draft.sell[k] || 0); if (u <= 0) return null; var x = E.sellInfo(S, k, u); return { u: u, cost: x.cost, now: x.got, d: x.got - x.cost }; }
function diffTxt(d) { return d > 0 ? '多 ' + d + ' 元' : d < 0 ? '少 ' + -d + ' 元' : '沒有變'; }
/** 店裡那一列：有幾份、值多少，和「賣出」；定存不能提早賣，寫還要等多久 */
function ownRow(k, op) {
  if (k === 'dep') return S.dep.length ? '<div class="card say ownr">' + Z('你有 ' + S.dep.length + ' 份，最快再等 ' + depNext() + ' 個星期。') + '</div>' : '';
  var o = ownOf(k); return o ? '<div class="card say row2 ownr">' + '<div>' + Z('你有 ' + o.u + ' 份，現在值 ' + o.now + ' 元') + Z(diffTxt(o.d)) + '</div>' + (op && !S.draft.sell[k] ? btn('sell', Z('賣出'), 'sm gold') : '') + '</div>' : '';
}
function shopHtml() {
  var k = shop.k, op = openNow(), c = S.draft.cart[k], sl = S.draft.sell[k] || 0, max = E.maxCart(S, k), h = '<div class="top"><div class="card tagp">' + Z(shop.prod) + '<b>' + E.priceNow(S, k) + '</b>' + Z('元') + '</div></div>' + shelf(k), full = k === 'stock' && (E.held(S, k) + 1) * E.priceNow(S, k) > R.stock.most;
  h += ownRow(k, op);
  if (!op) return h + '<div class="card say">' + Z('下個星期六再來買賣。') + '</div>';
  if (sl) h += '<div class="card say row2">' + Z('這次賣 ' + sl + ' 份') + btn('unsell', Z('不賣了'), 'sm ghost') + '</div>';
  else h += '<div class="buy">' + btn('qty', '−', 'pm', { d: -1 }, !c) + '<div class="card num"><b>' + c + '</b>' + Z('份') + '</div>' + btn('qty', '＋', 'pm', { d: 1 }, c >= max) + '</div>';
  if (!sl && !c && !max) h += '<div class="card say">' + Z(E.pocket(S).room < E.priceNow(S, k) ? '投資筒滿 ' + R.treeMax + ' 元了。' : full ? '股票最多放 ' + R.stock.most + ' 元。' : '不夠買一份。錢先留著，下個星期再買。') + '</div>';
  return h + '<div class="card fund">' + fundHtml(E.pocket(S)) + '</div>';
}
function shopPanel() { var p = $('#shoppanel'); p.classList.add('still'); p.innerHTML = shopHtml(); }
function openShop(k) {
  if (busy) return; busy = true; hop(k); readyPics(['a/shop_' + k + '.jpg'], 2500).then(function () { goShop(k); }); }
function goShop(k) {
  shop = shopOf(k); emit('shop', k); snd.whoosh(true, 2);
  var room = $('#room'), sh = $('#shop'), ox = shop.x + '% 62%';
  setPic($('#shopbg'), 'a/shop_' + k + '.jpg'); $('#shoptable').hidden = k !== 'fund'; $('#shopnpc').innerHTML = '<img src="a/npc_' + shop.npc + '.webp" alt="" draggable="false"><button type="button" class="bub" data-act="talk">' + Z('聽我說') + '</button>';
  sh.style.setProperty('--rc', shop.rc); var p = $('#shoppanel'); p.classList.remove('still'); p.innerHTML = shopHtml(); sh.dataset.k = k;
  [$('#roombg'), $('#satbox')].forEach(function (el) { el.style.transformOrigin = ox; anims.push(el.animate([{ transform: el.id === 'satbox' ? 'translate(-50%,-50%) scale(1)' : 'scale(1)', opacity: 1 }, { transform: el.id === 'satbox' ? 'translate(-50%,-50%) scale(1.9)' : 'scale(1.9)', opacity: el.id === 'satbox' ? 0 : 1 }], { duration: 1900, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'both' })); });
  $('#satnote').classList.add('swap');
  setTimeout(function () { sh.classList.add('on'); room.classList.add('inshop'); homeLabel(); Amb.start(shop.amb); }, 1250);
  setTimeout(function () { sh.classList.add('arrived'); room.classList.add('shoparr'); snd.chime(); busy = false; }, 2300);
  setTimeout(function () { if (shop && !busy) room.classList.add('deep'); }, 2500);
}
function closeShop() {
  if (busy) return; busy = true; emit('market'); var sh = $('#shop'), room = $('#room'); sh.classList.remove('arrived'); room.classList.remove('shoparr', 'deep'); snd.whoosh(false, 1.6);
  setTimeout(function () { stopAnims(); shop = null; mode = 'market'; buildMarket(); $('#satnote').classList.remove('swap'); homeLabel(); sh.classList.remove('on'); room.classList.remove('inshop'); Amb.start('dust'); }, 900);
  setTimeout(function () { busy = false; }, 1700);
}

/* ---------- 進筒、回家的鏡頭（每次都走完整版） ---------- */
var HOME_PICS = ['a/plate.webp', 'a/boy.webp', 'a/sky.jpg', 'a/jar1_c.webp', 'a/jar2_c.webp', 'a/jar3_c.webp', 'a/jar4_c.webp'];
var anims = [], rested = true, restT = 0, pose = null;
function stopAnims() { anims.forEach(function (a) { try { a.cancel(); } catch (e) {} }); anims = []; }
/* 人在筒裡的時候先把房間擺回「離那個筒近一點」的樣子，回家時只要從 1.6 倍慢慢退回原位，平板不用從 8 倍大的畫面一路重畫 */
function rest() {
  if (rested || !pose) return; rested = true; clearTimeout(restT);
  var stg = $('#stage'), st = document.documentElement.style, vw = innerWidth, vh = innerHeight, z = 1.6;
  var limX = Math.max(0, (W * base * z - vw) / 2), limY = Math.max(0, (H * base * z - vh) / 2), ox = -(pose.cx - vw / 2 - pose.ox0) * z, oy = -(pose.cy - vh / 2) * z;
  stg.classList.remove('fly'); st.setProperty('--s', (base * z).toFixed(4));
  st.setProperty('--ox', Math.max(-limX, Math.min(limX, ox)).toFixed(1) + 'px'); st.setProperty('--oy', Math.max(-limY, Math.min(limY, oy)).toFixed(1) + 'px');
  $('#jars').classList.remove('pick'); var sel = $('#jars .sel'); if (sel) sel.classList.remove('sel');
  document.body.classList.remove('flying'); void stg.offsetWidth;
}
function enter(j, el) {
  if (busy || cur || !S) return; busy = true; cur = j; snd.unlock(); emit('enter', j.k); warnTxt = '';
  var bw = $('#boywrap'); bw.classList.remove('look'); void bw.offsetWidth; bw.classList.add('look');
  var from = el.querySelector('.lift').getBoundingClientRect(), big = $('#big'), room = $('#room'), bg = $('#roombg'), vw = innerWidth, vh = innerHeight, st = document.documentElement.style;
  var cx = from.left + from.width / 2, cy = from.top + from.height * .56, ox0 = tall ? (W / 2 - FOCUS) * base : 0, z = Math.min(8, vh * 1.5 / from.height), sat = j.k === 'invest' && satNow();   // 投資筒：星期六先去市集看結果，平常先看玻璃罐
  room.style.setProperty('--rc', j.rc); mode = sat ? 'sat' : 'jar'; if (j.k === 'share') slot = openNow() && E.pocket(S).lackOffer ? 'offer' : 'give'; slipOn = false; bg.style.transformOrigin = '50% 50%';
  big.innerHTML = '<div class="refract"></div><div class="pile" id="pile">' + pileHtml(j) + '</div>' + '<img class="glass" src="a/glass.webp" alt=""><div class="gshine"></div><img class="cork" src="a/cork.webp" alt="">';
  room.classList.toggle('satmode', sat); var bgu = sat ? 'a/sat.jpg' : 'a/scene' + j.n + '.jpg', okPic = readyPics([bgu, 'a/glass.webp', 'a/cork.webp'], 3000); setBg(bgu); refract(j.n); if (sat) buildMarket(); panel();
  if (!$('#room .home')) { var b = document.createElement('button'); b.type = 'button'; b.className = 'cbtn ghost home'; b.setAttribute('data-act', 'home'); room.appendChild(b); } homeLabel();
  $('#jars').classList.add('pick'); el.classList.add('sel'); document.body.classList.add('inroom', 'quiet', 'flying'); pose = { cx: cx, cy: cy, ox0: ox0 }; rested = false; clearTimeout(restT); snd.tick(880, .035); setTimeout(function () { snd.tick(1320, .03); }, 160);
  room.classList.remove('arrived', 'open', 'settle'); stopAnims();
  Promise.all([okPic, new Promise(function (r) { setTimeout(r, 700); })]).then(function () {
    st.setProperty('--fd', '3.6s'); $('#stage').classList.add('fly'); st.setProperty('--s', (base * z).toFixed(4));
    st.setProperty('--ox', (-(cx - vw / 2 - ox0) * z).toFixed(1) + 'px'); st.setProperty('--oy', (-(cy - vh / 2) * z).toFixed(1) + 'px');
    room.classList.add('on'); room.setAttribute('aria-hidden', 'false'); snd.whoosh(true, 3.6);
    anims.push(bg.animate([{ opacity: 0, transform: 'scale(1.2)' }, { opacity: 1, transform: 'scale(1.09)', offset: .5 }, { opacity: 1, transform: 'scale(1)' }], { duration: 3400, delay: 2500, easing: 'cubic-bezier(.3,.5,.3,1)', fill: 'both' }));
    setTimeout(function () { Amb.start(sat ? 'dust' : j.amb); room.classList.add('arrived'); snd.chime(); emit('arrive', j.k); }, 3900);
    setTimeout(function () { room.classList.add('settle'); }, 6000);
    setTimeout(function () { if (!sat) { room.classList.add('open'); snd.pop(); } bg.style.opacity = 1; document.body.classList.add('away'); rest(); busy = false; }, 4700);
  });
}
function leave() {
  if (busy || !cur) return; if (dropLoose()) toast('沒有按「投進去」，硬幣回口袋了。'); busy = true; emit('leave', cur.k);
  var room = $('#room'), st = document.documentElement.style, bg = $('#roombg');
  room.classList.remove('open', 'arrived'); snd.whoosh(false, 2.4); rest(); document.body.classList.remove('away');
  Promise.all([readyPics(HOME_PICS, 1500), new Promise(function (r) { setTimeout(r, 700); })]).then(function () {
    room.classList.remove('settle'); hud(); stopAnims(); bg.style.opacity = '';
    anims.push(bg.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.14)' }], { duration: 1700, easing: 'ease-in-out', fill: 'both' }));
    st.setProperty('--fd', '2.4s'); $('#stage').classList.add('fly');
    st.setProperty('--s', base.toFixed(4)); st.setProperty('--ox', (tall ? (W / 2 - FOCUS) * base : 0).toFixed(1) + 'px'); st.setProperty('--oy', '0px');
    setTimeout(function () { document.body.classList.remove('inroom'); }, 1700);
    setTimeout(function () { room.classList.remove('on', 'satmode'); room.setAttribute('aria-hidden', 'true'); Amb.stop(); stopAnims(); $('#stage').classList.remove('fly'); document.body.classList.remove('quiet'); cur = null; mode = 'jar'; busy = false; hud(); emit('home'); if (resized) { resized = false; fit(); } if (later) { later = false; refresh(); } askEarn(); }, 2550);
  });
}
function sparks(el) {
  var r = el.getBoundingClientRect(), fx = $('#fx'), i, s;
  for (i = 0; i < 7; i++) { s = document.createElement('i'); s.className = 'spark'; s.style.left = (r.left + r.width / 2) + 'px'; s.style.top = (r.top + r.height / 2) + 'px'; s.style.setProperty('--dx', ((Math.random() - .5) * 150).toFixed(0) + 'px'); s.style.setProperty('--dy', (-30 - Math.random() * 110).toFixed(0) + 'px'); fx.appendChild(s); (function (n) { setTimeout(function () { n.remove(); }, 720); })(s); }
}

/* ---------- 紙牌：目標、拿錢、確認、小帳本 ---------- */
var draft = null, book = { t: 'week', i: 0 };
/* 按了會換畫面的鍵以後，0.6 秒內不接別的：連點兩下時，第二下不會按到剛換上來的東西。丟硬幣、加減、打勾、翻頁這種本來就會連按的，連按同一種才算 */
var holdT = 0, lastAct = '', AGAIN = { drop: 1, back: 1, qty: 1, slot: 1, keep: 1, selln: 1, dreamn: 1, tick: 1, sprice: 1, gprice: 1, gicon: 1, page: 1, booktab: 1 };
function hold(ms) { holdT = performance.now() + (ms || 600); }
/* 紙牌打開後，後面整個收掉，紙牌自己墊一張同一個地方的模糊底圖：平板要畫的層數少很多，紙一定出得來 */
var solidT = 0;
function blurOf() { return 'a/' + (shop ? 'shop_' + shop.k : !cur ? 'plate' : mode === 'jar' ? 'scene' + cur.n : 'sat') + '_blur.jpg'; }
function solid(on) { clearTimeout(solidT); if (on) solidT = setTimeout(function () { document.body.classList.add('solid'); }, 320); else document.body.classList.remove('solid'); }
function sheet(html, cls) { var s = $('#sheet'); if (!AGAIN[lastAct]) hold(); if (!s.classList.contains('on')) { s.style.setProperty('--sb', 'url(' + blurOf() + ')'); solid(true); } s.innerHTML = '<div class="paper ' + (cls || '') + '">' + html + '</div>'; s.classList.add('on'); document.body.classList.add('hold'); }
function closeSheet() { solid(false); $('#sheet').classList.remove('on'); document.body.classList.remove('hold'); try { document.dispatchEvent(new CustomEvent('money:wake')); } catch (e) {} draft = null; }
function confirmSheet(text, yes, act, data) { sheet('<div class="lead">' + Z(text) + '</div><div class="tray mid">' + btn('close', Z('先不要'), 'ghost') + btn(act, Z(yes), 'gold', data) + '</div>', 'small'); }
function toast(t) { var e = $('#toast'); e.innerHTML = Z(t); e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { e.classList.remove('on'); }, 5200); }
function picks(list, act) { return '<div class="picks">' + list.map(function (g, i) { return '<button type="button" class="pick' + (draft.icon === i ? ' on' : '') + '" data-act="' + act + '" data-i="' + i + '"><span class="em">' + g[0] + '</span>' + Z(g[1]) + '</button>'; }).join('') + '</div>'; }
function pad(act, v, dn, up) { return '<div class="pricepad">' + dn.map(function (d) { return btn(act, String(d).replace('-', '−'), 'rd', { d: d }); }).join('') + '<b>' + v + '</b>' + Z('元') + up.map(function (d) { return btn(act, '+' + d, 'rd', { d: d }); }).join('') + '</div>'; }
function goalSheet() {
  sheet('<h3>' + Z('新的目標') + '</h3><div class="cap">' + Z('想要什麼？') + '</div>' + picks(GOAL_ICONS, 'gicon') +
    '<label class="field"><input id="f-text" type="text" maxlength="12" autocomplete="off" value="' + esc(draft.name) + '" aria-label="名字"></label><div class="prev" id="f-prev">' + Z(draft.name) + '</div><div class="cap">' + Z('要多少元？') + '</div>' + pad('gprice', draft.price, [-10, -1], [1, 10, 100]).replace(/<b>.*?<\/b>/, '<input id="f-price" type="text" inputmode="numeric" maxlength="20" autocomplete="off" aria-label="要多少元" value="' + (draft.price || '') + '">') +
    '<div class="cap" id="f-pnote"></div><div class="tray mid">' + btn('close', Z('先不要'), 'ghost') + btn('goaladd', Z('好了'), 'gold') + '</div>'); priceNote();
}
function spendSheet() {
  var bal = S.buckets[draft.b], q = SPENDS[draft.b]; draft.n = Math.max(1, Math.min(draft.n, bal));
  if (!draft.step) sheet('<div class="lead">' + Z(q.ask) + '</div>' + pad('sprice', draft.n, [-5, -1], [1, 5]) + '<div class="cap mid">' + Z('裡面有 ' + bal + ' 元') + '</div><div class="tray mid">' + btn('close', Z('先不要'), 'ghost') + btn('spendnext', Z('下一步'), 'gold') + '</div>', 'ask');
  else sheet('<div class="lead">' + Z(q.how) + '</div><div class="bigpicks">' + q.list.map(function (g, i) { return '<button type="button" class="bigpick" data-act="spendok" data-i="' + i + '"><span class="em">' + g[0] + '</span>' + Z(g[1]) + '</button>'; }).join('') + '</div><div class="tray mid">' + btn('spendback', Z('上一步'), 'ghost') + '</div>', 'ask');
}
/* 賺的放哪裡：想要筒，或種回投資筒 */
var after = ''; /* 選好以後要接著做什麼 */
function winKey() { return S.week + ':' + E.winNow(S); }
/** 賣掉或到期賺的還沒選放哪裡：回家時問一次 */
function askEarn() { if (cur || busy || endW || M.view || $('#sheet').classList.contains('on') || E.step(S) !== 'trade' || !E.winNow(S) || asked === winKey()) return; after = ''; earnSheet(); }
function earnSheet() {
  var win = E.winNow(S), k = S.draft.keep, big = win >= 20 ? 10 : win >= 10 ? 5 : 0, J = function (n, name, v) { return '<div class="ej"><img src="a/jar' + n + '_c.webp" alt="">' + Z(name) + '<span class="amt"><b>' + v + '</b>' + Z('元') + '</span></div>'; };
  var B = function (d) { return btn('keep', (d > 0 ? Math.abs(d) + ' →' : '← ' + Math.abs(d)), 'rd', { d: d }, d > 0 ? k + d > win : k + d < 0); };
  sheet('<div class="lead">' + Z('賺了 ' + win + ' 元，要放哪裡？') + '</div><div class="earn">' + J(4, '想要筒', win - k) + '<div class="ar">' + (big ? B(big) : '') + B(1) + B(-1) + (big ? B(-big) : '') + '</div>' + J(3, '種回投資筒', k) + '</div><div class="tray mid">' + btn('keepok', Z('好了'), 'gold') + '</div>');
}
/* 賣掉：本金留在投資筒，可以再買別的；賺的等一下選放哪裡 */
/* 星期六看完結果：手上有的一樣一樣問，要賣掉還是繼續放著（賺的、賠的問法一樣，不催他選哪一個） */
var askK = '', askDone = {};
function askNext() {
  askK = ['stock', 'fund'].filter(function (k) { return openNow() && askDone[k] !== S.week && !S.draft.sell[k] && ownOf(k); })[0] || '';
  if (askK) askSheet(); else { closeSheet(); if (E.step(S) === 'invest') swapRoom(false); else toMarket(); }   // 看完結果，先把口袋剩下的投進投資筒，再去買
}
function askSheet() {
  var o = ownOf(askK);
  sheet('<div class="lead">' + Z('你有 ' + o.u + ' 份' + PN[askK] + '。') + '</div><div class="flow">' + Z('買的時候') + '<b>' + o.cost + '</b><i>→</i>' + Z('現在值') + '<b>' + o.now + '</b>' + Z('元') + '</div><div class="lead">' + Z(diffTxt(o.d) + '。') + '</div><div class="lead">' + Z('要賣掉，還是繼續放著？') + '</div>' +
    '<div class="cap mid">' + Z('下個星期可能漲，也可能跌。') + '</div><div class="tray mid">' + btn('askkeep', Z('繼續放著'), 'gold') + btn('asksell', Z('賣掉'), 'gold') + '</div>', 'ask');
}
function sellSheet() {
  var k = draft.k, x = E.sellInfo(S, k, draft.n), u = S[k].units;
  sheet('<div class="lead">' + Z('要賣幾份？') + '</div>' + (u > 1 ? '<div class="pricepad">' + btn('selln', '−', 'rd', { d: -1 }, draft.n <= 1) + '<b>' + draft.n + '</b>' + Z('份') + btn('selln', '＋', 'rd', { d: 1 }, draft.n >= u) + '</div>' : '') +
    '<div class="flow"><b>' + x.back + '</b><i>→</i>' + Z('投資筒') + '</div>' + (x.win ? '<div class="flow"><b>' + x.win + '</b><i>→</i>' + Z('賺的') + '</div>' : x.lose ? '<div class="flow lo">' + Z('賠') + '<b>' + x.lose + '</b><i>→</i>' + Z('還給爸爸媽媽') + '</div><div class="cap">' + Z(SAY.loss) + '</div>' : '') +
    '<div class="tray mid">' + btn(askK ? 'askback' : 'close', Z('先不要'), 'ghost') + btn('sellok', Z('賣掉'), 'gold') + '</div>', x.lose ? 'ask' : 'small');
}
/* 用投資筒的錢圓夢：先看到樹會變多小 */
function dreamSheet() {
  var max = E.maxDream(S), d = S.draft, was = d.dream, v0 = E.shown(S).invest + was;
  if (!max) { sheet('<div class="lead">' + Z('先買東西。賣掉以後，錢才能搬去想要筒。') + '</div><div class="tray mid">' + btn('close', Z('知道了'), 'gold') + '</div>', 'small'); return; }
  draft.n = Math.max(0, Math.min(draft.n, max));
  sheet('<div class="lead">' + Z('從投資筒拿多少元？') + '</div>' + pad('dreamn', draft.n, [-10, -1], [1, 10]) + roadHtml(draft.n - was) + '<div class="flow">' + Z('投資筒') + '<b>' + v0 + '</b><i>→</i><b>' + (v0 - draft.n) + '</b>' + Z('元') + '</div><div class="cap mid">' + Z(draft.n >= 5 ? '以後每個月大約少賺 ' + Math.round(draft.n * (R.dep.back / R.dep.price - 1)) + ' 元。' : '拿得越多，以後賺得越少。') + '</div>' + (draft.n ? '<div class="cap mid late2">' + Z(delayText(draft.n)) + '</div>' : '') +
    '<div class="tray mid">' + btn('close', Z('先不要'), 'ghost') + btn('dreamok', Z('好了'), 'gold') + '</div>', 'roadpaper');
}
/* 價格可以打字或整段貼上：認得「NT$1,299」「299.00」「２９９元」，小數四捨五入；超過 99999 或沒有數字就請他看一下 */
function readPrice(t) { t = String(t).replace(/[０-９．，]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 65248); }).replace(/,/g, ''); var m = /\d+(\.\d+)?/.exec(t), v = m ? Math.round(+m[0]) : 0; return v >= 1 && v <= 99999 ? v : 0; }
function priceNote() { var i = $('#f-price'); if (!i || !draft) return; draft.price = readPrice(i.value); var b = $('#sheet [data-act=goaladd]'); if (b) b.disabled = !draft.price; $('#f-pnote').innerHTML = draft.price ? '' : Z('價錢要填 1 到 99999 的數字。'); }
function readText() { var i = $('#f-text'); if (i && draft) draft.name = i.value.trim(); }
function pick(list, i) { readText(); if (!draft.name || list.some(function (g) { return g[1] === draft.name; })) draft.name = list[i][1]; draft.icon = i; }
/* 小帳本：週報、月報、季報、記帳。只有數字，不評分、不跟別人比 */
function plText(n) { return n > 0 ? '賺了 ' + n + ' 元' : n < 0 ? '賠了 ' + (-n) + ' 元' : '沒有賺也沒有賠'; }
function names(L) { return L.map(function (k) { return PN[k]; }).join('、'); }
function sec(t, b) { return '<div class="sec"><div class="st">' + Z(t) + '</div>' + b + '</div>'; }
function plRows(pl) { return '<div class="sb">' + Z(plText(pl.total)) + '</div><div class="sl">' + ['dep', 'fund', 'stock'].map(function (k) { return Z(PN[k] + '：' + plText(pl[k])); }).join('') + '</div>'; }
function weekPage(r) {
  var L = Object.keys(r.depLeft || {}).sort(function (a, b) { return a - b; }).map(function (l) { return Z(r.depLeft[l] + ' 份再等 ' + l + ' 個星期'); }).join('');
  return '<h3>' + Z('第 ' + r.week + ' 週的週報') + '</h3><div class="dt">' + Z(md(r.from) + '到 ' + md(r.to)) + '</div><div class="cols">' + sec('四個筒各有多少', '<div class="four">' + JARS.map(function (j) { return '<div><img src="a/jar' + j.n + '_c.webp" alt="" decoding="sync">' + Z(j.name) + '<span class="amt"><b>' + j.bk.reduce(function (a, b) { return a + r.buckets[b]; }, 0) + '</b>' + Z('元') + '</span></div>'; }).join('') + '</div>') +
    '<div>' + sec('這個星期投資', plRows(r.pl)) + sec('定存還剩幾個星期', '<div class="sl">' + (L || Z('現在沒有定存。')) + '</div>') + '</div></div>';
}
function spanPage(o, title, word) {
  return '<h3>' + Z(title) + '</h3><div class="dt">' + Z(md(o.from) + '到 ' + md(o.to)) + '</div><div class="cols"><div>' + sec('這一' + word + '放進投資筒', '<div class="sb">' + Z(o.investIn + ' 元') + '</div>') + sec('這一' + word + '投資', plRows(o.pl)) + '</div><div>' +
    sec('最賺的是', '<div class="sb">' + Z(o.best.length ? names(o.best) : '沒有賺的') + '</div>') + sec('最賠的是', '<div class="sb">' + Z(o.worst.length ? names(o.worst) : '沒有賠的') + '</div>') + '</div></div>';
}
function quarterPage(q) {
  return spanPage(q, '第 ' + q.quarter + ' 季的季報', '季') + sec('價錢走勢圖', chart(q.series, true) + '<div class="lg"><i style="background:' + COL.fund + '"></i>' + Z('基金') + '<i style="background:' + COL.stock + '"></i>' + Z('股票') + '</div>') +
    sec('爸爸想跟你聊的問題', '<div class="sb">' + Z(QUESTIONS[(q.quarter - 1) % QUESTIONS.length]) + '</div>') + (q.insurance ? sec('爸爸要講一個故事', '<div class="sb">' + Z('保險是什麼？') + '</div>') : '');
}
function entry(e) {
  if (e.type === 'alloc') return '分 ' + e.all + ' 元：' + (e.offer ? '獻給神的 ' + e.offer + '，' : '') + '祝福別人 ' + (e.home + e.give) + '，需要 ' + e.need + '，投資 ' + e.invest;
  if (e.type === 'buy') return '買 ' + e.units + ' 份' + PN[e.prod] + '，用 ' + e.cost + ' 元';
  if (e.type === 'sell') return '賣 ' + e.units + ' 份' + PN[e.prod] + '，' + (e.win ? '賺 ' + e.win + ' 元' : e.lose ? '賠 ' + e.lose + ' 元' : '沒有賺也沒有賠');
  if (e.type === 'earn') return '賺的錢：想要筒 ' + e.want + ' 元，種回投資筒 ' + e.invest + ' 元';
  if (e.type === 'dream') return '從投資筒拿 ' + e.amount + ' 元到想要筒';
  if (e.type === 'offer') return '奉獻 ' + e.amount + ' 元給教會';
  if (e.type === 'harvest') return '投資筒滿 ' + R.treeMax + ' 元，' + e.amount + ' 元搬到想要筒';
  if (e.type === 'spend') return '從' + BN[e.bucket] + '拿 ' + e.amount + ' 元' + (e.what ? '：' + e.what : '');
  if (e.type === 'goal') return '買到目標「' + e.what + '」，花 ' + e.amount + ' 元';
  if (e.type === 'adjust') return '爸爸媽媽對帳：' + BN[e.bucket] + '從 ' + e.from + ' 元改成 ' + e.to + ' 元';
  return '';
}
function ledgerPage() {
  var h = '<h3>' + Z('記帳') + '</h3>', w, es, pay, any = false;
  for (w = S.week; w >= Math.max(0, S.week - 12); w--) {
    es = S.ledger.filter(function (e) { return e.week === w && !e.undone; }).reverse(); pay = w >= 2 && S.weeks[w - 1] ? S.weeks[w - 1].payouts : []; if (!es.length && !pay.length) continue; any = true;
    h += '<div class="wk">' + Z(w ? '第 ' + w + ' 週' : '開始以前') + '</div>' + es.map(function (e) { return '<div class="en">' + Z(entry(e), 'zl') + (E.canUndo(S, e.id) ? btn('undo', Z('復原'), 'sm ghost', { id: e.id }) : '') + '</div>'; }).join('') +
      pay.map(function (p) { return '<div class="en">' + Z('定存到期 ' + p.units + ' 份，賺 ' + p.win + ' 元', 'zl') + '</div>'; }).join('');
  }
  return h + (any ? '' : '<div class="sb">' + Z('還沒有記錄。分完錢、買賣、用錢，都會寫在這裡。') + '</div>');
}
function bookSheet() {
  var N = { week: E.closedWeeks(S), month: E.monthsReady(S), quarter: E.quartersReady(S), log: 1 }, t = book.t, i, body, first;
  if (!book.i || book.i > N[t]) book.i = N[t]; i = book.i;
  if (t === 'log') body = ledgerPage();
  else if (!N[t]) { first = t === 'week' ? 2 : t === 'month' ? R.monthWeeks + 1 : R.quarterWeeks + 1; body = '<div class="lead">' + Z('第一份' + { week: '週報', month: '月報', quarter: '季報' }[t] + '，' + md(E.weekStart(S, first)) + '星期六會出來。') + '</div>'; }
  else body = (N[t] > 1 ? '<div class="pager">' + btn('page', '‹', 'rd', { d: -1 }, i <= 1) + '<span>' + i + ' / ' + N[t] + '</span>' + btn('page', '›', 'rd', { d: 1 }, i >= N[t]) + '</div>' : '') + (t === 'week' ? weekPage(E.weekReport(S, i)) : t === 'month' ? spanPage(E.monthReport(S, i), '第 ' + i + ' 個月的月報', '個月') : quarterPage(E.quarterReport(S, i)));
  sheet('<div class="tabs">' + [['week', '週報'], ['month', '月報'], ['quarter', '季報'], ['log', '記帳']].map(function (x) { return '<button type="button" class="tab' + (t === x[0] ? ' on' : '') + '" data-act="booktab" data-t="' + x[0] + '">' + Z(x[1]) + '</button>'; }).join('') + btn('close', Z('合起來'), 'sm ghost') + '</div><div class="page">' + body + '</div>', 'book');
}
function welcome() { sheet('<h3>' + Z('小小理財家') + '</h3><div class="lead">' + Z(sayOf('alloc')) + '</div><div class="lead motto">' + Z('錢是交給我管的，我要把它管好。') + '</div><div class="tray mid">' + btn('welcomeok', Z('開始'), 'gold') + '</div>'); }

/* 星期六第一件事（v2.5.0）：平日花掉的，真的硬幣從筒裡拿出來還給爸爸媽媽。跟這個星期的零用錢分開算 */
function outSheet() {
  var N = { need: 1, give: 2, want: 4 }, J = {}; (S.out || []).forEach(function (o) { J[o.b] = (J[o.b] || 0) + o.a; });
  sheet('<div class="lead">' + Z('這些錢花掉了。') + '</div><div class="list outs">' + S.out.slice(0, 6).map(function (o) { return '<div class="ln"><img src="a/jar' + N[o.b] + '_c.webp" alt=""><span class="nm">' + Z(o.what || '買東西') + '</span><span class="am"><b>' + o.a + '</b>' + Z('元') + '</span></div>'; }).join('') + '</div>' +
    Object.keys(J).map(function (b) { return '<div class="lead">' + Z('從' + BN[b].replace(/「.*$/, '') + '拿 ' + J[b] + ' 元，還給爸爸媽媽。') + '</div>'; }).join('') + '<div class="tray mid">' + btn('outok', Z('拿好了'), 'gold') + '</div>', 'ask');
}

/* ---------- 動作 ---------- */
var ACT = {
  home: function () { if (shop) closeShop(); else if (mode === 'market') swapRoom(false); else leave(); }, tomarket: function () { if (mode === 'jar') swapRoom(true); },
  offer: function () { var n = giveNow(); if (n) sheet('<div class="lead">' + Z('把 ' + n + ' 元帶去教會奉獻。') + '</div><div class="tray mid">' + btn('close', Z('還沒去'), 'ghost') + btn('offerok', Z('奉獻好了'), 'gold', { n: n }) + '</div>', 'ask'); }, offerok: function (d) { closeSheet(); if (!E.giveOffer(S, +d.n).ok) return; save(); snd.chime(); rePile(); panelSoft(); bump(); },
  drop: function (d) { drop(+d.v); }, back: takeBack, commit: commitPut, slot: function (d) { slot = d.s; warnTxt = ''; snd.tick(700, .04); panelSoft(); },
  slip: satSlip, marketgo: askNext, askkeep: function () { askDone[askK] = S.week; snd.tick(700, .04); askNext(); }, asksell: function () { draft = { k: askK, n: 1 }; sellSheet(); }, askback: askSheet,
  sell: function () { ACT.toy({}); }, earn: function () { after = 'market'; earnSheet(); },
  keep: function (d) { if (E.setKeep(S, S.draft.keep + +d.d).ok) { save(); snd.clink(1); } else toast('錢買東西了，先去店裡少買一點。'); earnSheet(); },
  keepok: function () { var a = after; after = ''; asked = winKey(); closeSheet(); snd.chime(); if (a === 'market') askNext(); else if (shop) shopPanel(); else if (!cur) hud(); },
  qty: function (d) { if (!E.setCart(S, shop.k, S.draft.cart[shop.k] + +d.d).ok) return; save(); if (+d.d > 0) { snd.pop(); hopShop(); } else snd.tick(700, .04); shopPanel(); },
  toy: function (d) { var k = shop.k, x; if (k === 'dep') { x = S.dep.slice().sort(function (a, b) { return a.due - b.due; })[+d.i]; toast('再等 ' + (x.due - S.week) + ' 個星期，會變成 ' + R.dep.back + ' 元。'); return; } if (S.draft.cart[k]) { toast('這次要買，就先不要賣。'); return; } draft = { k: k, n: 1 }; sellSheet(); },
  selln: function (d) { draft.n = Math.max(1, Math.min(S[draft.k].units, draft.n + +d.d)); snd.tick(700, .04); sellSheet(); },
  sellok: function () { var k = draft.k, n = draft.n, r = E.setSell(S, k, n); closeSheet(); if (!r.ok) return; save(); snd.chime(); if (shop) { hopShop(); shopPanel(); } var ask = !!askK; if (ask) askDone[k] = S.week; askK = ''; if (E.sellInfo(S, k, n).win) { after = ask ? 'market' : ''; earnSheet(); } else if (ask) askNext(); },
  unsell: function () { if (!E.setSell(S, shop.k, 0).ok) { toast('錢買東西了，先去店裡少買一點。'); return; } save(); snd.tick(500, .05); shopPanel(); },
  talk: function () { var k = shop.k, ser = {}; if (k !== 'dep') ser[k] = E.priceLine(S, k, Math.max(1, S.week - 12), Math.max(1, S.week)); sheet('<div class="lead zl2">' + Z(sayOf(k), 'zl') + '</div>' + (k !== 'dep' && ser[k].length > 1 ? chart(ser, true) : '') + (k === 'dep' ? '' : '<div class="cap">' + Z(SAY.loss, 'zl') + '</div>') + '<div class="tray mid">' + btn('close', Z('知道了'), 'gold') + '</div>', 'talks'); },
  dream: function () { draft = { n: S.draft.dream || Math.min(E.maxDream(S), Math.max(0, E.goalProgress(S, wantMore()).reduce(function (a, g) { return a || g.lack; }, 0))) }; dreamSheet(); },
  dreamn: function (d) { draft.n += +d.d; snd.tick(700, .04); dreamSheet(); }, dreamok: function () { var r = E.setDream(S, draft.n); closeSheet(); if (!r.ok) return; save(); snd.chime(); panelSoft(); bump(); },
  undo: function (d) { var r = E.undo(S, +d.id); if (!r.ok) return; save(); snd.tick(500, .05); if ($('#sheet').classList.contains('on')) bookSheet(); if (cur && mode === 'jar') { rePile(); panelSoft(); } else hud(); },
  goalnew: function () { draft = { icon: 0, name: GOAL_ICONS[0][1], price: 20 }; goalSheet(); }, gicon: function (d) { pick(GOAL_ICONS, +d.i); goalSheet(); },
  gprice: function (d) { readText(); draft.price = Math.max(1, Math.min(99999, draft.price + +d.d)); goalSheet(); },
  goaladd: function () { readText(); if (!draft.price) { priceNote(); return; } if (!E.addGoal(S, { name: draft.name || GOAL_ICONS[draft.icon][1], icon: GOAL_ICONS[draft.icon][0], price: draft.price }).ok) return; save(); closeSheet(); snd.chime(); panelSoft(); },
  goalswap: function () { if (E.swapGoals(S).ok) { save(); snd.tick(700, .04); panelSoft(); } },
  goaldel: function (d) { confirmSheet('不要這個目標了嗎？錢還是在想要筒裡。', '不要了', 'goaldelok', { id: d.id }); }, goaldelok: function (d) { E.removeGoal(S, +d.id); save(); closeSheet(); panelSoft(); },
  goalbuy: function (d) { var g = S.goals.filter(function (x) { return x.id === +d.id; })[0]; if (g) confirmSheet((g.price > R.soloLimit ? '超過 ' + R.soloLimit + ' 元，要跟爸爸媽媽一起決定。' : '') + '從想要筒拿 ' + g.price + ' 元，買到「' + g.name + '」了嗎？', '買到了', 'goalbuyok', { id: g.id }); },
  goalbuyok: function (d) { var r = E.buyGoal(S, +d.id); closeSheet(); if (!r.ok) return; save(); snd.chime(); rePile(); panelSoft(); bump(); },
  spend: function () { if (cur.k === 'invest') return; var b = cur.k === 'share' ? 'give' : cur.k; draft = { b: b, n: Math.min(5, S.buckets[b]), step: 0 }; spendSheet(); },
  sprice: function (d) { draft.n += +d.d; snd.tick(700, .04); spendSheet(); }, spendnext: function () { draft.step = 1; spendSheet(); }, spendback: function () { draft.step = 0; spendSheet(); },
  spendok: function (d) { var g = SPENDS[draft.b].list[+d.i], n = draft.n, r = E.spend(S, draft.b, n, g[1], g[0]); if (!r.ok) return; save(); closeSheet(); snd.clink(5); rePile(); panelSoft(); bump(); toast('拿了 ' + n + ' 元，' + (g[1] === '別的' ? '用在別的地方' : g[1]) + '。'); },
  close: closeSheet, book: function () { if (cur || busy || S.week < 1) return; book = { t: E.closedWeeks(S) ? 'week' : 'log', i: 0 }; bookSheet(); },   // 還沒有週報時先翻到記帳，不會是一張空白的紙
  welcomeok: function () { greeted = true; if (S.week === 1 && E.markSeen(S, 1).ok) save(); closeSheet(); snd.chime(); hud(); },
  booktab: function (d) { book = { t: d.t, i: 0 }; snd.tick(700, .03); bookSheet(); }, page: function (d) { book.i += +d.d; bookSheet(); },
  fillall: function () { var b = slotOf(cur), L = E.fillPlan(S, b).v; if (!L.length) return; L.forEach(function (v) { E.drop(S, b, v); }); warnTxt = ''; if (b === 'offer' && E.pocket(S).lackShare) slot = 'give'; save(); snd.clink(10); rePile(); panelSoft(); bump(); },
demonext: function () { if (cur || busy) return; var st = E.step(S); if (st === 'count') { M.demoCount(); refresh(); return; } if (st === 'trade') { M.demoEnd(); refresh(); return; } if (st !== 'closed' && st !== 'pre') { confirmSheet('錢還沒分完，要跳過嗎？', '跳過', 'demoskip'); return; } ACT.demoskip(); }, demoskip: function () { closeSheet(); M.demoNext(); },
  outok: function () { closeSheet(); if (!E.settleOut(S).ok) return; save(); snd.chime(); hud(); },
  trydemo: function () { if (cur || busy) return; location.href = './?demo=1'; }, demoend: function () { if (cur || busy) return; location.href = './'; }
};
function hopShop() { var n = $('#shopnpc'); n.classList.remove('hop2'); void n.offsetWidth; n.classList.add('hop2'); }
document.addEventListener('click', function (e) {
  if (!S) return; var inS = e.target.closest('#sheet'), on = $('#sheet').classList.contains('on');
  var a = e.target.closest('[data-act]'); if (a) { var k = a.getAttribute('data-act'); if (a.disabled || inS && !on || performance.now() < holdT && !(AGAIN[k] && k === lastAct)) return; lastAct = k; snd.unlock(); if (busy && k !== 'close') return; var f = ACT[k]; if (!AGAIN[k]) hold(k === 'close' ? 350 : 600); if (f) f(a.dataset); return; }
  if (performance.now() < holdT) return;
  if (inS) { if (on && e.target.id === 'sheet' && !$('#sheet [data-act=welcomeok], #sheet [data-act=keepok], #sheet [data-act=outok]')) closeSheet(); return; }
  if (e.target.closest('#shopnpc') && shop && !busy) { snd.unlock(); lastAct = 'talk'; hold(); ACT.talk(); return; }
  var sh = e.target.closest('[data-shop]'); if (sh && !busy && cur) { snd.unlock(); if (mode === 'sat') { if (!slipOn) satTap(sh.dataset.shop); } else if (mode === 'market' && !shop) openShop(sh.dataset.shop); return; }
  var j = e.target.closest('.jar'); if (j && !cur && !busy) { var to = stepJar(); snd.unlock(); if (to && to !== j.dataset.k) { snd.tick(330, .05); toast(to === 'none' ? hintText() : '先點' + jarOf(to).name + '。'); return; } enter(jarOf(j.dataset.k), j); }
});
document.addEventListener('input', function (e) { if (e.target.id === 'f-text') $('#f-prev').innerHTML = Z(e.target.value); if (e.target.id === 'f-price') priceNote(); });
document.addEventListener('change', function (e) { if (e.target.id === 'f-price' && draft && draft.price) e.target.value = draft.price; });   // 打完把貼上的「NT$1,299」整理成數字

/* ---------- 筒裡的世界：每個場景有自己會動的東西 ---------- */
var Amb = (function () {
  var g, P = [], md2 = '', raf = 0, last = 0, W = 960, H = 540, shoot = null, nextShoot = 0;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function spawn(m, any) {
    if (m === 'dust') return { x: rnd(0, W), y: any ? rnd(0, H) : H + 5, r: rnd(.7, 2.4), vx: rnd(-5, 5), vy: rnd(-14, -4), p: rnd(0, 6.28), s: rnd(.6, 1.6) };
    if (m === 'petal') return { x: any ? rnd(0, W) : rnd(-40, W * .8), y: any ? rnd(0, H) : -10, r: rnd(3, 6.5), vx: rnd(14, 34), vy: rnd(12, 30), p: rnd(0, 6.28), s: rnd(1, 2.4), c: ['#ffd9e6', '#fff3f6', '#ffc2d4', '#fff8d8'][Math.floor(rnd(0, 4))] };
    if (m === 'bokeh') return { x: rnd(0, W), y: any ? rnd(0, H) : H + 20, r: rnd(5, 18), vx: rnd(-4, 4), vy: rnd(-16, -5), p: rnd(0, 6.28), s: rnd(.4, 1.1), c: ['255,214,140', '255,190,120', '255,236,180'][Math.floor(rnd(0, 3))] };
    return { x: rnd(0, W), y: rnd(0, H * .78), r: rnd(.6, 2), p: rnd(0, 6.28), s: rnd(.7, 2.6) };
  }
  function frame(now) {
    var dt = Math.min(.05, (now - last) / 1000), i, m, a; last = now; g.clearRect(0, 0, W, H);
    for (i = 0; i < P.length; i++) {
      m = P[i]; m.p += dt * m.s;
      if (md2 === 'dust') { m.x += m.vx * dt + Math.sin(m.p) * .15; m.y += m.vy * dt; if (m.y < -6) P[i] = m = spawn(md2); a = .25 + .6 * (.5 + .5 * Math.sin(m.p * 1.7)); g.fillStyle = 'rgba(255,232,170,' + a.toFixed(3) + ')'; g.beginPath(); g.arc(m.x, m.y, m.r, 0, 6.283); g.fill(); }
      else if (md2 === 'petal') { m.x += (m.vx + Math.sin(m.p) * 22) * dt; m.y += m.vy * dt; if (m.y > H + 10 || m.x > W + 20) P[i] = m = spawn(md2); g.save(); g.translate(m.x, m.y); g.rotate(m.p); g.scale(1, .55 + .4 * Math.sin(m.p * 1.3)); g.fillStyle = m.c; g.globalAlpha = .85; g.beginPath(); g.ellipse(0, 0, m.r, m.r * .62, 0, 0, 6.283); g.fill(); g.restore(); }
      else if (md2 === 'bokeh') { m.x += m.vx * dt; m.y += m.vy * dt; if (m.y < -24) P[i] = m = spawn(md2); a = .1 + .22 * (.5 + .5 * Math.sin(m.p)); var gr = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r); gr.addColorStop(0, 'rgba(' + m.c + ',' + a.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + m.c + ',0)'); g.fillStyle = gr; g.beginPath(); g.arc(m.x, m.y, m.r, 0, 6.283); g.fill(); }
      else { a = .15 + .85 * Math.pow(.5 + .5 * Math.sin(m.p), 2); g.fillStyle = 'rgba(225,235,255,' + a.toFixed(3) + ')'; g.beginPath(); g.arc(m.x, m.y, m.r * (.7 + .5 * a), 0, 6.283); g.fill(); }
    }
    if (md2 === 'star') {
      if (!shoot && now > nextShoot) shoot = { x: rnd(W * .25, W * .9), y: rnd(10, H * .3), t: 0 };
      if (shoot) { shoot.t += dt; var k = Math.min(1, shoot.t / .9), sx = shoot.x - k * 260, sy = shoot.y + k * 120, lg = g.createLinearGradient(sx, sy, sx + 90, sy - 42); lg.addColorStop(0, 'rgba(255,255,255,' + (1 - k).toFixed(2) + ')'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = lg; g.lineWidth = 2; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + 90, sy - 42); g.stroke(); if (k >= 1) { shoot = null; nextShoot = now + rnd(3500, 8000); } }
    }
    raf = requestAnimationFrame(frame);
  }
  return {
    start: function (m) { g = $('#amb').getContext('2d'); md2 = m; P = []; var i, n = { dust: 60, petal: 34, bokeh: 30, star: 90 }[m] || 0; for (i = 0; i < n; i++) P.push(spawn(m, true)); shoot = null; nextShoot = performance.now() + 1800; cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); },
    stop: function () { cancelAnimationFrame(raf); if (g) g.clearRect(0, 0, W, H); md2 = ''; }
  };
})();

/* ---------- 聲音 ---------- */
var snd = (function () {
  var AC = null;
  function unlock() { if (AC) { if (AC.state === 'suspended') AC.resume().catch(function () {}); return; } try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  function tick(f, vol) { if (!AC) return; var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .25); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .26); }
  function whoosh(inward, sec) {
    if (!AC) return; var t = AC.currentTime, n = Math.floor(AC.sampleRate * sec), buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0), i;
    for (i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin(Math.PI * i / n), 2);
    var src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); src.buffer = buf; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(inward ? 220 : 900, t); f.frequency.exponentialRampToValueAtTime(inward ? 1100 : 220, t + sec * .92); g.gain.value = .25; src.connect(f); f.connect(g); g.connect(AC.destination); src.start(t);
  }
  function chime() { [784, 1047, 1319].forEach(function (f, i) { setTimeout(function () { tick(f, .035); }, i * 260); }); }
  /* 結束的音樂盒：原創的一小段，約 9 秒，放完就停 */
  function finale() {
    if (!AC) return; var N = [[0, 67], [.45, 71], [.9, 74], [1.35, 79], [2.1, 78], [2.55, 76], [3, 74], [3.75, 71], [4.2, 72], [4.65, 76], [5.1, 74], [5.85, 69], [6.3, 71], [6.9, 67], [0, 43], [1.35, 55], [2.1, 48], [3.75, 50], [5.1, 50], [6.9, 43], [6.9, 59], [6.9, 62], [7.5, 79]], t0 = AC.currentTime + .25;
    N.forEach(function (n) { [[1, .075], [3, .014]].forEach(function (h) { var o = AC.createOscillator(), g = AC.createGain(), t = t0 + n[0], d = n[1] < 60 ? 2.4 : 1.9; o.type = 'sine'; o.frequency.value = 440 * Math.pow(2, (n[1] - 69) / 12) * h[0]; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(h[1], t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + .05); }); });
  }
  function pop() { if (!AC) return; var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(140, t + .12); g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.0001, t + .16); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .17); }
  function clink(v) { var b = { 1: 2900, 5: 2500, 10: 2100, 50: 1750 }[v] || 2500; tick(b, .09); tick(b * 1.5, .05); setTimeout(function () { tick(b * 1.19, .05); }, 70); }
  return { unlock: unlock, tick: tick, whoosh: whoosh, chime: chime, pop: pop, clink: clink, finale: finale };
})();

/* ---------- 窗外的海、光裡的灰塵、視差 ---------- */
function birds() { var h = '', i; for (i = 0; i < 3; i++) h += '<i style="top:' + (70 + i * 62 + Math.random() * 30).toFixed(0) + 'px;animation-duration:' + (20 + i * 5) + 's;animation-delay:-' + (i * 9 + 2) + 's"></i>'; $('#birds').innerHTML = h; }
function glints() { var h = '', i; for (i = 0; i < 9; i++) h += '<i style="left:' + (700 + Math.random() * 1450).toFixed(0) + 'px;top:' + (335 + Math.random() * 50).toFixed(0) + 'px;animation-delay:-' + (Math.random() * 3.2).toFixed(2) + 's"></i>'; $('#glints').innerHTML = h; }
function dust() {
  var cv = $('#dust'), g = cv.getContext('2d'), P = [], i, last = performance.now(), still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, on = false;
  for (i = 0; i < 46; i++) P.push({ x: 90 + Math.random() * 860, y: 120 + Math.random() * 600, r: .6 + Math.random() * 1.7, vx: (Math.random() - .5) * 4, vy: -1.5 - Math.random() * 4, p: Math.random() * 6.28, s: .6 + Math.random() * 1.4 });
  function frame(now) {
    if (document.hidden || cur || document.body.classList.contains('hold')) { on = false; return; } var dt = Math.min(.05, (now - last) / 1000); last = now; g.clearRect(0, 0, 1360, 765);
    for (i = 0; i < P.length; i++) { var m = P[i]; m.x += m.vx * dt + Math.sin(now / 1900 + m.p) * .06; m.y += m.vy * dt; m.p += dt * m.s; if (m.y < 100) { m.y = 720; m.x = 90 + Math.random() * 860; }
      g.beginPath(); g.fillStyle = 'rgba(255,236,180,' + (.25 + .55 * (.5 + .5 * Math.sin(m.p))).toFixed(3) + ')'; g.arc(m.x, m.y, m.r, 0, 6.283); g.fill(); }
    requestAnimationFrame(frame);
  }
  function go() { if (on || still || document.hidden || cur) return; on = true; last = performance.now(); requestAnimationFrame(frame); }
  go(); document.addEventListener('visibilitychange', go); document.addEventListener('money:home', go); document.addEventListener('money:wake', go);
}
function parallax() {
  /* 只推動筒和男孩兩層，有動才算；以前是改整頁共用的數字，平板一晃整頁的字都要重算 */
  var a = $('#jars').style, b = $('#boywrap').style, tx = 0, x = 0, on = false;
  function loop() { if (cur || document.hidden || document.body.classList.contains('hold')) { on = false; return; } x += (tx - x) * .06; a.transform = 'translate3d(' + (x * -10).toFixed(2) + 'px,0,0)'; b.transform = 'translate3d(' + (x * -18).toFixed(2) + 'px,0,0)'; if (Math.abs(tx - x) < .01) { on = false; return; } requestAnimationFrame(loop); }
  function aim(v) { if (Math.abs(v - tx) < .05) return; tx = v; if (!on) { on = true; requestAnimationFrame(loop); } }
  addEventListener('pointermove', function (e) { aim((e.clientX / innerWidth - .5) * 2); });
  addEventListener('deviceorientation', function (e) { if (e.gamma == null) return; var d = (Math.abs(window.orientation || 0) === 90 ? e.beta : e.gamma) || 0; aim(Math.max(-1, Math.min(1, d / 18))); });
}

/* ---------- 開始、更新 ---------- */
var resized = false, later = false, started = false, greeted = false;
/** 大人那邊改了、換了一天、或另一台存了比較新的：人在筒裡時先記著，回家再更新 */
function refresh() { if (!started) return;
  if (cur && !busy) { later = true; var a0 = E.pocket(S).all, r0 = S.reset || 0, ch = M.sync(); if (endCheck() || !ch) return;   // 人在筒裡、店裡：大人剛改的也馬上算進來（換週的除外，回到家才換）
    if (a0 !== E.pocket(S).all || r0 !== (S.reset || 0)) { closeSheet(); toast(r0 !== (S.reset || 0) ? '爸爸媽媽改了，再分一次。' : '爸爸媽媽改了這次的錢。'); } redraw(); return; }
  if (cur || busy) { later = true; return; } S = M.state(); if (!S) { location.reload(); return; } dropLoose(); if (S.week === shown && (S.reset || 0) !== resetN) toast('爸爸媽媽改了，再分一次。'); resetN = S.reset || 0; shown = S.week; hud(); if (endCheck()) return;
  if (S.week >= 1 && S.seen === 0 && !greeted && !$('#sheet').classList.contains('on')) welcome(); else if (E.step(S) === 'settle' && !M.view) { if (!$('#sheet [data-act=outok]') || !$('#sheet').classList.contains('on')) outSheet(); } else if (openNow() && E.step(S) !== 'count' && toldW !== S.week && !$('#sheet').classList.contains('on') && E.unsent(S).n) { toldW = S.week; unsentSheet(); } }
var toldW = 0;
/** 上個星期清點了卻沒有分：一打開就說，不要讓他自己猜口袋的錢為什麼變多 */
function unsentSheet() { var u = E.unsent(S); sheet('<div class="lead">' + Z('上次的 ' + u.sum + ' 元還沒分，這次一起分。') + '</div><div class="tray mid">' + btn('close', Z('知道了'), 'gold') + '</div>', 'ask'); }
var shown = 0;

/* ---------- 結束的畫面（SK-039）：大人按「結束」後出現，放一小段音樂，再暗下來；鎖到下一個星期六 ---------- */
var endW = 0, openW = 0, endT = 0, BLESS = ['願神祝福你這個星期！', '願神天天陪著你！', '願你這個星期平安喜樂！', '願神給你滿滿的力量！'];
function endCheck() {
  if (S.week < 1 || E.open(S) || M.view) { if (endW) { endW = 0; clearTimeout(endT); $('#endscr').className = ''; document.body.classList.remove('ended', 'endoff'); emit('wake'); emit('awake'); } openW = S.week; return false; }
  if (endW === S.week) return true; var live = openW === S.week; endW = S.week; closeSheet(); $('#toast').classList.remove('on'); emit('end');
  var next = md(E.weekStart(S, S.week + 1)), gn = giveNow();
  $('#endscr').innerHTML = '<div class="bye"><div class="ejars">' + JARS.map(function (j, i) { return '<img src="a/jar' + j.n + '_c.webp" alt="" style="animation-delay:' + (.5 + i * .45) + 's">'; }).join('') + '</div><div class="e1">' + Z('存錢筒收起來了！') + '</div><div class="e2">' + Z('你今天很用心，加油！') + '</div><div class="e2">' + Z(BLESS[(S.week - 1) % BLESS.length]) + '</div>' + (gn ? '<div class="e2">' + Z('獻給神的 ' + gn + ' 元，帶去教會吧。') + '</div>' : '') + '<div class="e3">' + Z(next + '星期六見！') + '</div></div>' +
    '<div class="off"><div class="e2">' + Z('可以關平板了。') + '</div><div class="e3">' + Z(next + '星期六見！') + '</div></div>';
  $('#endscr').className = live ? 'on' : 'on dark'; document.body.classList.add('ended'); clearTimeout(endT);
  if (live) { snd.finale(); endT = setTimeout(function () { $('#endscr').className = 'on dark'; setTimeout(function () { if (endW) document.body.classList.add('endoff'); }, 2600); }, 17000); } else document.body.classList.add('endoff');
  setTimeout(backHome, 1600); return true;
}
/** 結束時他還在筒裡或店裡：在結束畫面後面走回首頁 */
function backHome() { if (!cur) return; if (busy) { setTimeout(backHome, 500); return; } if (shop) { $('#shop').classList.remove('on', 'arrived'); $('#room').classList.remove('inshop', 'shoparr', 'deep'); shop = null; } document.body.classList.remove('endoff'); leave(); setTimeout(function () { if (endW && $('#endscr').classList.contains('dark')) document.body.classList.add('endoff'); }, 4500); }
var resetN = 0;
function redraw() { if (shop) shopPanel(); else if (mode === 'jar') { rePile(); panelSoft(); } else if (mode === 'market') buildMarket(); }
/** 別台也動過，兩邊的動作合在一起了：把現在看到的畫面換成新的數字 */
function swapped(failed) {
  if (!started) return;
  if (busy) { setTimeout(function () { swapped(failed); }, 700); return; }
  if (failed) { closeSheet(); toast('有的動作沒有算進去。請爸爸媽媽一起看，數字對不對。'); }
  if (!cur) { hud(); refresh(); } else if (!endCheck()) { redraw(); later = true; }
}
function start() {
  S = M.state(); started = true; fit(); buildJars(); was = {}; glints(); birds(); dust(); parallax(); hud();
  addEventListener('resize', function () { if (!cur) fit(); else resized = true; });
  $('#demo').hidden = !M.demo; $('#demoend').hidden = !M.demo;
  /* 其他畫面的大圖：等首頁安靜下來，一張一張先下載（不先解開，免得一開頁就卡） */
  var q = ['a/glass.webp', 'a/cork.webp', 'a/glass_mask.webp', 'a/scene1.jpg', 'a/scene2.jpg', 'a/scene3.jpg', 'a/scene4.jpg', 'a/sat.jpg', 'a/npc_owl.webp', 'a/npc_fox.webp', 'a/npc_rabbit.webp', 'a/shop_dep.jpg', 'a/shop_stock.jpg', 'a/shop_fund.jpg', 'a/scene1_blur.jpg', 'a/scene2_blur.jpg', 'a/scene3_blur.jpg', 'a/scene4_blur.jpg', 'a/table.webp', 'a/sat_blur.jpg', 'a/shop_dep_blur.jpg', 'a/shop_stock_blur.jpg', 'a/shop_fund_blur.jpg'];
  function next() { var u = q.shift(); if (!u) return; if (busy) { q.unshift(u); setTimeout(next, 500); return; } var im = pic(u); if (im.complete) { setTimeout(next, 0); return; } im.addEventListener('load', next); im.addEventListener('error', next); }
  setTimeout(next, 1200);
  refresh();
  return readyPics(HOME_PICS.concat('a/plate_blur.jpg'), 6000);   /* 首頁的圖都好了才打開門 */
}
window.MONEY_APP = { start: start, refresh: refresh, swapped: swapped, toast: toast, busy: function () { return !!(cur || busy); }, _: { act: ACT, enter: function (k) { enter(jarOf(k), $('#jar-' + k)); }, tap: function (k) { if (mode === 'sat') satTap(k); else openShop(k); }, mode: function () { return { mode: mode, shop: shop && shop.k, busy: busy, cur: cur && cur.k }; } } };
})();
