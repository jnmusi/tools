/* 注音：畫面上每個中文字右邊直排注音（課本排法，聲調在右、輕聲點在上）。
   排法比照星星駕駛艙：.zt 一段字、.zc 一個字加注音、.zch 國字、.zy 注音、.zyb 直排的符號、.zyd 輕聲點、.zyt 聲調、.zp 不是中文的部分。
   讀音來源：js/zydata.js（台灣讀音字典＋詞語讀音表）。「一」「不」標本調。
   字典沒有的字只顯示字，記在 ZY.missing，大人區會列出來。 */
(function (root) {
'use strict';
var HAN = /[\u3400-\u9fff\uf900-\ufaff]/, TONES = 'ˊˇˋ';
var DICT = {}, PH = {}, MAXPH = 1, missing = [], seen = null;
var CLOSE = '，。！？、：；）」』…～', OPEN = '（「『';

function load(data) {
  var r, i, chars, k;
  for (r in data.dict) { chars = Array.from(data.dict[r]); for (i = 0; i < chars.length; i++) DICT[chars[i]] = r; }
  for (k in data.ph) { PH[k] = data.ph[k].split(' '); if (Array.from(k).length > MAXPH) MAXPH = Array.from(k).length; }
}
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function isHan(c) { return HAN.test(c); }

/** 一段字 → [[字, 讀音或 null], …]；先比對最長的詞，再查單字 */
function annotate(text) {
  var cs = Array.from(String(text == null ? '' : text)), out = [], i = 0, n, k, w, rs, j;
  while (i < cs.length) {
    if (!isHan(cs[i])) { out.push([cs[i], null]); i++; continue; }
    rs = null;
    for (n = Math.min(MAXPH, cs.length - i); n >= 2; n--) {
      w = cs.slice(i, i + n).join('');
      if (PH[w]) { rs = PH[w]; break; }
    }
    if (rs) { for (j = 0; j < n; j++) out.push([cs[i + j], rs[j]]); i += n; continue; }
    k = DICT[cs[i]] || '';
    if (!k && missing.indexOf(cs[i]) < 0) missing.push(cs[i]);
    out.push([cs[i], k]); i++;
  }
  return out;
}
/** 一個音節：符號直排，聲調在右，輕聲點在上 */
function syl(s) {
  if (!s) return '';
  var neutral = s.charAt(0) === '˙', body = neutral ? s.slice(1) : s, tone = '';
  if (body && TONES.indexOf(body.charAt(body.length - 1)) >= 0) { tone = body.charAt(body.length - 1); body = body.slice(0, -1); }
  return '<span class="zy"><span class="zyb">' + (neutral ? '<span class="zyd">˙</span>' : '') +
    Array.from(body).map(function (c) { return '<span' + (c === 'ㄧ' ? ' class="zi"' : '') + '>' + c + '</span>'; }).join('') +
    '</span>' + (tone ? '<span class="zyt">' + tone + '</span>' : '') + '</span>';
}
/** 一段字 → 帶注音的 HTML。標點跟著前一個字、上引號跟著後一個字，換行時不會落單。 */
function html(text, cls) {
  text = String(text == null ? '' : text);
  if (seen) seen[text] = 1;
  var a = annotate(text), out = '', i = 0, run, pre = '', c;
  while (i < a.length) {
    c = a[i];
    if (c[1] !== null) {
      var cell = '<span class="zc">' + (pre ? '<span class="zp">' + esc(pre) + '</span>' : '') + '<span class="zch">' + esc(c[0]) + '</span>' + syl(c[1]);
      pre = ''; i++;
      run = '';
      while (i < a.length && a[i][1] === null && CLOSE.indexOf(a[i][0]) >= 0) { run += a[i][0]; i++; }
      out += cell + (run ? '<span class="zp">' + esc(run) + '</span>' : '') + '</span>';
    } else {
      run = '';
      while (i < a.length && a[i][1] === null) { run += a[i][0]; i++; }
      // 結尾的上引號留給下一個字
      var m = run.length;
      while (m > 0 && OPEN.indexOf(run.charAt(m - 1)) >= 0) m--;
      pre = run.slice(m); run = run.slice(0, m);
      if (run.trim()) out += '<span class="zp' + (/^[\s\d+\-−]+$/.test(run) ? ' zn' : '') + '">' + esc(run.trim()) + '</span>';
      else if (run && out) out += '<span class="zp zs"></span>';
    }
  }
  if (pre) out += '<span class="zp">' + esc(pre) + '</span>';
  return '<span class="zt' + (cls ? ' ' + cls : '') + '" role="text" aria-label="' + esc(text) + '">' + out + '</span>';
}
/** 把有 data-zy 的元素換成帶注音的字 */
function apply(el) {
  Array.prototype.forEach.call((el || document).querySelectorAll('[data-zy]'), function (e) { e.innerHTML = html(e.getAttribute('data-zy')); });
}
root.ZY = { load: load, annotate: annotate, html: html, syl: syl, apply: apply, missing: missing, esc: esc, isHan: isHan,
  record: function (on) { seen = on ? {} : null; }, seen: function () { return seen ? Object.keys(seen) : []; } };
if (root.ZYDATA) load(root.ZYDATA);
})(typeof self !== 'undefined' ? self : this);
if (typeof module === 'object' && module.exports) module.exports = (typeof self !== 'undefined' ? self : this).ZY;
