/* 星星駕駛艙 v12.4.0 起的注音：畫面上每個中文字右邊都直排注音（課本排法，聲調在右、輕聲點在上）。
   固定的字（按鈕、提示、錯誤）注音寫在下面 FIXED；設定試算表的字（步驟名稱、texts 的駕駛艙提示、暫停原因）放各分頁的 zhuyin 欄。
   注音以空白分隔、一個中文字一個音節；「一」「不」標本調。音節數對不上就只顯示字並記到 ZY.missing，大人頁另外檢查設定試算表。 */
(function (root) {
'use strict';
var HAN = /\p{Script=Han}/u, TONES = 'ˊˇˋˉ';
var FIXED = {
  '星星駕駛艙': 'ㄒㄧㄥ ㄒㄧㄥ ㄐㄧㄚˋ ㄕˇ ㄘㄤ',
  '請爸爸媽媽幫忙登入': 'ㄑㄧㄥˇ ㄅㄚˋ ˙ㄅㄚ ㄇㄚ ˙ㄇㄚ ㄅㄤ ㄇㄤˊ ㄉㄥ ㄖㄨˋ',
  '登入': 'ㄉㄥ ㄖㄨˋ',
  '登出': 'ㄉㄥ ㄔㄨ',
  '正在登入…': 'ㄓㄥˋ ㄗㄞˋ ㄉㄥ ㄖㄨˋ',
  '正在準備…': 'ㄓㄥˋ ㄗㄞˋ ㄓㄨㄣˇ ㄅㄟˋ',
  '打不開，請找爸爸媽媽': 'ㄉㄚˇ ㄅㄨˋ ㄎㄞ ㄑㄧㄥˇ ㄓㄠˇ ㄅㄚˋ ˙ㄅㄚ ㄇㄚ ˙ㄇㄚ',
  '連不上，請找爸爸媽媽': 'ㄌㄧㄢˊ ㄅㄨˋ ㄕㄤˋ ㄑㄧㄥˇ ㄓㄠˇ ㄅㄚˋ ˙ㄅㄚ ㄇㄚ ˙ㄇㄚ',
  '點一下繼續': 'ㄉㄧㄢˇ ㄧ ㄒㄧㄚˋ ㄐㄧˋ ㄒㄩˋ',
  // v12.22.0：登入頁「歡迎回來」（繼續用下面 v12.4.1 那一條）
  '歡迎回來': 'ㄏㄨㄢ ㄧㄥˊ ㄏㄨㄟˊ ㄌㄞˊ',
  '換一個帳號': 'ㄏㄨㄢˋ ㄧ ㄍㄜˋ ㄓㄤˋ ㄏㄠˋ',
  '點一下畫面，就有聲音': 'ㄉㄧㄢˇ ㄧ ㄒㄧㄚˋ ㄏㄨㄚˋ ㄇㄧㄢˋ ㄐㄧㄡˋ ㄧㄡˇ ㄕㄥ ㄧㄣ',
  '試跑': 'ㄕˋ ㄆㄠˇ',
  '參考': 'ㄘㄢ ㄎㄠˇ',
  '分': 'ㄈㄣ',
  '分鐘': 'ㄈㄣ ㄓㄨㄥ',
  '暫停中': 'ㄓㄢˋ ㄊㄧㄥˊ ㄓㄨㄥ',
  '完成': 'ㄨㄢˊ ㄔㄥˊ',
  '顆': 'ㄎㄜ',
  '之後': 'ㄓ ㄏㄡˋ',
  '第': 'ㄉㄧˋ',
  '次': 'ㄘˋ',
  // v12.4.1：他自己暫停
  '暫停': 'ㄓㄢˋ ㄊㄧㄥˊ',
  '繼續': 'ㄐㄧˋ ㄒㄩˋ',
  '不用了': 'ㄅㄨˋ ㄩㄥˋ ˙ㄌㄜ',
  '還有': 'ㄏㄞˊ ㄧㄡˇ',
  // v12.5.0：完成幾顆星、離家倒數
  '星': 'ㄒㄧㄥ',
  '分鐘出門': 'ㄈㄣ ㄓㄨㄥ ㄔㄨ ㄇㄣˊ',
  '出門時間到了': 'ㄔㄨ ㄇㄣˊ ㄕˊ ㄐㄧㄢ ㄉㄠˋ ˙ㄌㄜ',
  // v12.6.0：晚上故事倒數、整格總結頁
  '分鐘聽故事': 'ㄈㄣ ㄓㄨㄥ ㄊㄧㄥ ㄍㄨˋ ˙ㄕ',
  '聽故事時間到了': 'ㄊㄧㄥ ㄍㄨˋ ˙ㄕ ㄕˊ ㄐㄧㄢ ㄉㄠˋ ˙ㄌㄜ',
  '今天': 'ㄐㄧㄣ ㄊㄧㄢ',
  '早上': 'ㄗㄠˇ ㄕㄤˋ',
  '晚上': 'ㄨㄢˇ ㄕㄤˋ',
  '全部完成': 'ㄑㄩㄢˊ ㄅㄨˋ ㄨㄢˊ ㄔㄥˊ',
  '太棒了': 'ㄊㄞˋ ㄅㄤˋ ˙ㄌㄜ',
  '明天再加油': 'ㄇㄧㄥˊ ㄊㄧㄢ ㄗㄞˋ ㄐㄧㄚ ㄧㄡˊ',
  '連續': 'ㄌㄧㄢˊ ㄒㄩˋ',
  '天達標': 'ㄊㄧㄢ ㄉㄚˊ ㄅㄧㄠ',
  '準時完成': 'ㄓㄨㄣˇ ㄕˊ ㄨㄢˊ ㄔㄥˊ',
  '步': 'ㄅㄨˋ',
  '下次可以再快一點': 'ㄒㄧㄚˋ ㄘˋ ㄎㄜˇ ㄧˇ ㄗㄞˋ ㄎㄨㄞˋ ㄧ ㄉㄧㄢˇ',
  // v12.8.2：總結頁慶祝標題、和上一次同一格比較
  '完成了': 'ㄨㄢˊ ㄔㄥˊ ˙ㄌㄜ',
  '上次': 'ㄕㄤˋ ㄘˋ',
  '這次': 'ㄓㄜˋ ㄘˋ',
  '比上次多': 'ㄅㄧˇ ㄕㄤˋ ㄘˋ ㄉㄨㄛ',
  '跟上次一樣': 'ㄍㄣ ㄕㄤˋ ㄘˋ ㄧ ㄧㄤˋ',
  // v12.10.0：等候、截止型畫面，總結頁的選任務時間與本週目標
  '等候中': 'ㄉㄥˇ ㄏㄡˋ ㄓㄨㄥ',
  '下一則': 'ㄒㄧㄚˋ ㄧ ㄗㄜˊ', // v12.21.0 等候步驟新聞的換則按鈕
  '今天的新聞': 'ㄐㄧㄣ ㄊㄧㄢ ˙ㄉㄜ ㄒㄧㄣ ㄨㄣˊ', // v12.25.0 週末與放假日等待畫面的按鈕
  '看完了': 'ㄎㄢˋ ㄨㄢˊ ˙ㄌㄜ',
  '中': 'ㄓㄨㄥ',
  '收尾': 'ㄕㄡ ㄨㄟˇ',
  '選任務': 'ㄒㄩㄢˇ ㄖㄣˋ ㄨˋ',
  '秒': 'ㄇㄧㄠˇ',
  '本週已有': 'ㄅㄣˇ ㄓㄡ ㄧˇ ㄧㄡˇ',
  '離目標還差': 'ㄌㄧˊ ㄇㄨˋ ㄅㄧㄠ ㄏㄞˊ ㄔㄚ',
  '恭喜': 'ㄍㄨㄥ ㄒㄧˇ',
  '本週目標達成了': 'ㄅㄣˇ ㄓㄡ ㄇㄨˋ ㄅㄧㄠ ㄉㄚˊ ㄔㄥˊ ˙ㄌㄜ',
  // v12.11.0：搬平板再開始（大開始鈕、自動開始倒數）
  '開始': 'ㄎㄞ ㄕˇ',
  '自動開始': 'ㄗˋ ㄉㄨㄥˋ ㄎㄞ ㄕˇ',
  '準備': 'ㄓㄨㄣˇ ㄅㄟˋ',
  // v12.12.0：要等兩步以上時鎖住圖卡的小標（「某某、某某等之後」）
  '等': 'ㄉㄥˇ',
  // v12.13.0：過了離家時刻，計時畫面「現在最多 N 顆星」
  '現在最多': 'ㄒㄧㄢˋ ㄗㄞˋ ㄗㄨㄟˋ ㄉㄨㄛ',
  '現在完成': 'ㄒㄧㄢˋ ㄗㄞˋ ㄨㄢˊ ㄔㄥˊ', // v12.26.0 計時畫面「現在完成 N 顆星」
  // v12.30.0：倒數型步驟
  '剩下的時間': 'ㄕㄥˋ ㄒㄧㄚˋ ˙ㄉㄜ ㄕˊ ㄐㄧㄢ',
  '時間到，請大人來看': 'ㄕˊ ㄐㄧㄢ ㄉㄠˋ ㄑㄧㄥˇ ㄉㄚˋ ㄖㄣˊ ㄌㄞˊ ㄎㄢˋ',
  // v12.18.0：總結頁的目標進度改看可用星數（已存 N 顆）；週六結算畫面的字在 tablet.js（可由 texts settle_* 改）
  '已存': 'ㄧˇ ㄘㄨㄣˊ',
  '目標達成了': 'ㄇㄨˋ ㄅㄧㄠ ㄉㄚˊ ㄔㄥˊ ˙ㄌㄜ'
};
var missing = [];
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function isHan(c) { return HAN.test(c); }
function count(t) { return Array.from(String(t == null ? '' : t)).filter(isHan).length; }
function sylList(zy) { var s = String(zy || '').trim(); return s ? s.split(/\s+/) : []; }
/* 一個音節：注音直排，聲調在右，輕聲點在上；ㄧ 加 class zi（直排時保持橫寫） */
function syl(s) {
  var neutral = s.charAt(0) === '˙', body = neutral ? s.slice(1) : s, tone = '';
  if (body && TONES.indexOf(body.charAt(body.length - 1)) >= 0) { tone = body.charAt(body.length - 1); body = body.slice(0, -1); }
  return '<span class="zy"><span class="zyb">' + (neutral ? '<span class="zyd">˙</span>' : '') + Array.from(body).map(function (c) { return '<span' + (c === 'ㄧ' ? ' class="zi"' : '') + '>' + esc(c) + '</span>'; }).join('') + '</span>' + (tone && tone !== 'ˉ' ? '<span class="zyt">' + tone + '</span>' : '') + '</span>';
}
function cell(c, s) { return '<span class="zc" aria-hidden="true"><span class="zch">' + esc(c) + '</span>' + syl(s) + '</span>'; }
/* 把一段字配上注音；不是中文字的連續一段（數字、標點、空白）原樣保留 */
function pieces(text, list, at) {
  var out = '', run = '';
  Array.from(text).forEach(function (c) {
    if (isHan(c)) { if (run) { out += '<span class="zp" aria-hidden="true">' + esc(run) + '</span>'; run = ''; } out += cell(c, list[at.i++]); }
    else run += c;
  });
  if (run) out += '<span class="zp" aria-hidden="true">' + esc(run) + '</span>';
  return out;
}
function note(text) { if (missing.indexOf(text) < 0) { missing.push(text); try { console.warn('注音對不上：' + text); } catch (e) {} } }
function wrap(inner, label, cls) { return '<span class="zt' + (cls ? ' ' + cls : '') + '" role="text" aria-label="' + esc(label) + '">' + inner + '</span>'; }
/** 一段字＋注音字串 → HTML；音節數不對時只顯示字 */
function html(text, zy, cls) {
  text = String(text == null ? '' : text); var list = sylList(zy), n = count(text);
  if (!n) return wrap('<span class="zp">' + esc(text) + '</span>', text, cls);
  if (list.length !== n) { note(text); return wrap('<span class="zp">' + esc(text) + '</span>', text, cls); }
  return wrap(pieces(text, list, { i: 0 }), text, cls);
}
/** 固定字：照 FIXED 查注音 */
function fixed(text, cls) { return html(text, FIXED[text], cls); }
/** 固定字的拼接，例如 ['參考 ', 5, ' 分']：字串照 FIXED 逐段查（不在 FIXED 的中文會記到 missing），數字原樣 */
function join(parts, cls) {
  var label = '', inner = '';
  parts.forEach(function (p) {
    if (p && typeof p === 'object') { label += p.t; inner += p.h; return; }
    p = String(p); label += p;
    var core = p.trim(), lead = p.slice(0, p.indexOf(core)), tail = p.slice(p.indexOf(core) + core.length);
    if (!count(core)) { inner += '<span class="zp" aria-hidden="true">' + esc(p) + '</span>'; return; }
    var list = sylList(FIXED[core]);
    if (list.length !== count(core)) { note(core); inner += '<span class="zp" aria-hidden="true">' + esc(p) + '</span>'; return; }
    inner += (lead ? '<span class="zp" aria-hidden="true">' + esc(lead) + '</span>' : '') + pieces(core, list, { i: 0 }) + (tail ? '<span class="zp" aria-hidden="true">' + esc(tail) + '</span>' : '');
  });
  return wrap(inner, label, cls);
}
/** 已配好注音的一段（給 join／tpl 的變數用）：{t:字, h:HTML} */
function seg(text, zy) {
  text = String(text == null ? '' : text); var list = sylList(zy), n = count(text);
  if (n && list.length !== n) { note(text); return { t: text, h: '<span class="zp" aria-hidden="true">' + esc(text) + '</span>' }; }
  return { t: text, h: n ? pieces(text, list, { i: 0 }) : '<span class="zp" aria-hidden="true">' + esc(text) + '</span>' };
}
/** 設定試算表的範本（含 {step} 這類變數）：zy 只含範本本身的中文字；變數可給 seg() 的結果或一般值 */
function tpl(t, zy, vars, cls) {
  t = String(t == null ? '' : t); vars = vars || {};
  var parts = t.split(/(\{\w+\})/), list = sylList(zy), lit = parts.filter(function (p) { return !/^\{\w+\}$/.test(p); }).join('');
  var val = function (p) { var v = vars[p.slice(1, -1)]; return v && typeof v === 'object' ? v : seg(v == null ? '' : String(v), ''); };
  if (list.length !== count(lit)) {
    note(t); var plain = parts.map(function (p) { return /^\{\w+\}$/.test(p) ? val(p).t : p; }).join('');
    return wrap('<span class="zp">' + esc(plain) + '</span>', plain, cls);
  }
  var at = { i: 0 }, label = '', inner = '';
  parts.forEach(function (p) {
    if (!p) return;
    if (/^\{\w+\}$/.test(p)) { var v = val(p); label += v.t; inner += v.h; return; }
    label += p; inner += pieces(p, list, at);
  });
  return wrap(inner, label, cls);
}
/** 「、」分隔的清單配注音（暫停原因）：回 {字: seg} */
function listSegs(text, zy) {
  var items = String(text || '').split('、').map(function (s) { return s.trim(); }).filter(Boolean), list = sylList(zy), out = {}, i = 0;
  var total = items.reduce(function (n, s) { return n + count(s); }, 0);
  if (list.length !== total) { if (total) note(text); items.forEach(function (s) { out[s] = seg(s, ''); }); return out; }
  items.forEach(function (s) { var n = count(s); out[s] = seg(s, list.slice(i, i + n).join(' ')); i += n; });
  return out;
}
/** 把頁面上有 data-zy 的元素換成帶注音的固定字 */
function apply(rootEl) { Array.prototype.forEach.call((rootEl || document).querySelectorAll('[data-zy]'), function (el) { el.innerHTML = fixed(el.getAttribute('data-zy')); }); }
root.ZY = { FIXED: FIXED, missing: missing, count: count, syl: syl, cell: cell, html: html, fixed: fixed, join: join, seg: seg, tpl: tpl, listSegs: listSegs, apply: apply, esc: esc };
})(this);
