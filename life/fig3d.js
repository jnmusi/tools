/* 3D 人物的開關與後備：需要時才載入 body3d/（three.js、模型），載好之前與載不到時用 fig.js 的平面圖，功能都一樣。
   LIFE.fig3.ready() → 載好的模組或 null；show(動作, 選項) 用法同 LIFE.fig.show，載好後自己換成 3D */
'use strict';
(function (h) {
  var F = LIFE.fig, X = LIFE.fig3 = { mod: null, maps: [] /* 正開著的 3D 身體 */ }, wait = null, dead = false, LIMIT = 20000;
  /* 有沒有 WebGL 2，只問一次 */
  var able = null; X.can = function () { if (dead) return false; if (able === null) { try { var c = document.createElement('canvas'), g = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false }); able = !!g; if (g) { var e = g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } } catch (e) { able = false; } } return able; };
  var was = null; X.on = function () { dead = false; if (was) X.mod = was; else load = null; document.dispatchEvent(new Event('life-3d')); }; /* 繪圖被系統收走又還回來（App 放到背景再切回來）：下一次打開就用回 3D */
  X.off = function () { dead = true; was = X.mod || was; X.mod = null; document.dispatchEvent(new Event('life-3d')); };
  /* 失敗或太久時先用平面圖，這個面板裡不再等；重新打開面板（again）才再試。瀏覽器會記住載入失敗的網址，所以每次重試換一個 try */
  var tries = 0, load = null, fail = false, url = function (f) { return './body3d/' + f + '?v=' + LIFE_ENV.version + (tries ? '&try=' + tries : ''); };
  X.again = function () { fail = false; };
  X.ready = function () {
    if (X.mod) return Promise.resolve(X.mod); if (fail || !X.can()) return Promise.resolve(null); if (wait) return wait;
    if (!load) { load = import(url('index.js')).then(function (m) { if (dead) return null; X.mod = m; return m; }); load.catch(function () { load = null; tries++; }); } /* 只是太久的不重來，接著等同一次 */
    var late = new Promise(function (r) { setTimeout(function () { r(null); }, LIMIT); });
    wait = Promise.race([load, late]).catch(function (e) { console.warn('3D 人物載不到，改用平面圖：' + (e && e.message || e)); return null; }).then(function (m) { wait = null; if (!m) fail = true; return m; }); return wait;
  };
  /* 分區的名稱不用 WebGL 也要認得（以前用 3D 記的，在平面圖上也看得到） */
  X.zones = function () { return import(url('zones.js')).catch(function () { if (!load && !X.mod) tries++; return null; }); };

  /* 小圖一次畫一張，不要同時擠 */
  var line = [], busy = false, next = function () { var f = line.shift(); if (!f) { busy = false; return; } busy = true; requestAnimationFrame(function () { try { f(); } finally { setTimeout(next, 0); } }); }, queue = function (f) { line.push(f); if (!busy) next(); };
  X.show = function (name, o) {
    o = o || {}; var K = F.clock(F.move(name), o), box = h('div', { class: 'fig3-box' + (o.cls ? ' ' + o.cls : '') }), v = null, sec = null, R = { el: box, move: F.move(name), side: !!F.move(name).side, is3d: false };
    var use = function (x) { if (v && v.stop) v.stop(); v = x; R.is3d = !!x.is3d; LIFE.fill(box, x.el); }, flat = function () { use(F.show(name, Object.assign({}, o, { cls: '' }))); if (sec !== null) v.draw(sec); };
    var solid = function (m) { if (!m) { flat(); return; } use(m.show(name, Object.assign({}, o, { cls: '', onlost: function () { flat(); } }))); if (sec !== null) v.draw(sec); else queue(function () { if (box.isConnected && R.is3d && sec === null) v.still(); }); };
    if (X.mod) solid(X.mod); else if (fail || !X.can()) flat(); else { box.classList.add('fig3-wait'); X.ready().then(function (m) { box.classList.remove('fig3-wait'); solid(m); }); }
    R.draw = function (s) { sec = s; return v ? v.draw(s) : K.at(s); }; R.still = function () { sec = null; if (v) v.still(); return R; }; R.play = function (n) { if (v) v.play(n); }; R.stop = function () { if (v && v.stop) v.stop(); }; return R;
  };
  X.warm = function (name) { if (X.mod) X.mod.warm(name); };
})(LIFE.h);
