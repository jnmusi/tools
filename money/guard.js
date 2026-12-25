/* 看門的：第一個載入，不靠其他檔。本站的程式或樣式沒載到、或 15 秒還沒開好時，先自己重新整理一次；
   60 秒內已經重整過就不再重整（不會一直繞圈），改露出 index.html 裡寫好的「再試一次」（v1.4.3）。
   連這個檔都沒載到時，style.css 會在 18 秒後讓同一段字出現。boot.js 跑到最後會叫 MONEY_UP()。 */
(function () {
'use strict';
var KEY = 'money-retry', WAIT = 15000, GAP = 60000, up = false, done = false, timer;
function show() { var g = document.getElementById('gate'); if (g && !up) g.classList.add('stuck'); }
function fail() {
  if (done) return; done = true; clearTimeout(timer);
  var last = 0, ok = false;
  try { last = Number(sessionStorage.getItem(KEY)) || 0; if (Math.abs(Date.now() - last) > GAP) { sessionStorage.setItem(KEY, String(Date.now())); ok = true; } } catch (e) { ok = false; } // 記不住就不自動重整
  if (ok) setTimeout(function () { location.reload(); }, 800); else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
}
window.addEventListener('error', function (e) {
  var t = e.target; if (!t || t === window) return;
  var u = t.tagName === 'SCRIPT' ? t.src : t.tagName === 'LINK' && t.rel === 'stylesheet' ? t.href : '';
  if (u && u.indexOf(location.origin + '/') === 0) fail(); // Google 的檔不算，那個有自己的提示
}, true);
timer = setTimeout(function () { if (!up) fail(); }, WAIT);
window.MONEY_UP = function () { up = true; clearTimeout(timer); };
})();
