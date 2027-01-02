/* 紙頁：從房間裡打開的一張紙。頁面登記時寫 paper: true 就是這個樣子，其他頁之後也照這套。樣式在 paper.css
   ---- 一頁怎麼寫 ----
     LIFE.page('eat', { paper: true, head() { return { title, sub, side } }, render(el) { LIFE.pa.put(el, 內容, 底) } })
       title、sub 是字或節點；side 是右上叉叉旁邊的鈕。內容太長時自己捲，底（主要按鈕那一塊）固定在下面
     要一步一步做、做完就收起來的（伸展），用 LIFE.sheet({ paper: true, … })：一樣的紙，寫法和面板相同
     LIFE.pa.foot(主要按鈕, [其餘的文字鈕])   LIFE.pa.row({ name, value, note, onclick })   LIFE.pa.dish({...}) 素白的盤子
   ---- 關掉 ---- 叉叉、手機返回鍵、Esc、從上面往下滑，都是回房間。背景是離開房間那一刻的樣子（很小的一張，放大就是模糊的），不為它一直畫 3D */
'use strict';
LIFE.pa = {};
(function (h) {
  var A = LIFE.pa, root = document.documentElement, main = document.getElementById('main'), bg = null, at = -1, mute = null, held = 0;
  A.open = function () { return root.hasAttribute('data-paper'); };
  A.close = function () { LIFE.go('home'); };

  /* ---- 背景 ---- 從房間過來用那一刻的畫面；直接開這一頁、或天色換了，就用備好的靜態圖 */
  var back = function (fresh) {
    var m = LIFE.outside(); if (!fresh && m === at) return; var mine = !fresh ? '' : window.HOUSE && window.HOUSE.picture || '';
    at = m; bg.className = 't' + m; var put = function (src) { LIFE.fill(bg, h('img', { src: src, alt: '' })); }; if (mine) return put(mine);
    import('./house/load.js?v=' + LIFE.env.version).then(function (x) { return x.image('still-' + (innerWidth < innerHeight ? 'p' : 'l') + '-' + m + '.jpg'); }).then(function (i) { if (at === m) put(i.src); }).catch(function (e) { console.warn(e); /* 沒有圖就是素的底色 */ });
  };
  /* yes 是不是紙頁；away 人在房間外面的某一頁：不是紙頁也墊著房間的樣子 */
  A.on = function (yes, changed, away) {
    root.toggleAttribute('data-paper', yes); root.toggleAttribute('data-held', !!held); if (!yes && !away) { if (bg) LIFE.fill(bg); at = -1; return; }
    if (!bg) { bg = h('div', { id: 'paper-bg', 'aria-hidden': 'true' }); document.getElementById('wrap').before(bg); } back(changed);
    if (changed && yes && !held) { main.classList.remove('rise'); void main.offsetWidth; main.classList.add('rise'); }
  };
  /* 整張紙的面板（LIFE.sheet 的 paper）：開著的時候房間休息。一步換下一步會先開新的、再收舊的，所以用數的，中間不會閃一下房間。滑得掉的才加往下拉 */
  A.held = function () { return held > 0; };
  A.hold = function (el, slide) { held++; if (held === 1) { el.classList.add('rise'); LIFE.stage(at === -1); /* 從房間過來才用那一刻的畫面 */ } if (slide) pull(el, function () { return true; }, function () { el.close(); }); };
  A.free = function () { held--; if (!held) LIFE.stage(); };
  setInterval(function () { if (at !== -1) back(false); }, 30000);

  /* ---- 紙的上緣：標題、還沒送出的提醒、叉叉 ---- */
  A.top = function () { return h('header', { class: 'pa-top' }, h('div', { class: 'pa-ttl' }), h('div', { class: 'r', id: 'pill' }), h('div', { class: 'pa-side' }), h('button', { type: 'button', class: 'pa-x', 'aria-label': '關閉，回房間', title: '回房間', onclick: A.close }, LIFE.icon('x')), h('div', { class: 'pa-sub', id: 'sub' })); };
  A.title = function (top, o) { LIFE.fill(top.querySelector('.pa-ttl'), h('h1', null, o.title)); var sub = top.querySelector('.pa-sub'); LIFE.fill(sub, o.sub); sub.hidden = !o.sub; LIFE.fill(top.querySelector('.pa-side'), o.side); };

  /* ---- 一頁：會捲的內容＋固定的底 ---- */
  A.put = function (el, body, foot) { var box = h('div', { class: 'pa-in' }, body); LIFE.put(el, [box, foot]); return box; };
  A.foot = function (go, alt, above) { var L = (alt || []).filter(Boolean); return h('div', { class: 'pa-foot' }, above, go, L.length ? h('div', { class: 'pa-alt' + (L.length === 1 ? ' one' : '') }, L) : null); };
  A.go = function (text, fn) { return LIFE.btn(text, fn, 'p pa-go'); };
  A.alt = function (text, fn) { return LIFE.btn(text, fn, 't'); };
  /* 一列：左邊是什麼、右邊現在是多少；點得開的就是按鈕 */
  A.row = function (o) { return h(o.onclick ? 'button' : 'div', { class: 'pa-row' + (o.cls ? ' ' + o.cls : ''), type: o.onclick ? 'button' : null, onclick: o.onclick, 'aria-label': o.say }, h('span', { class: 'n' }, o.name, o.note ? h('small', null, o.note) : null), h('span', { class: 'v' }, o.value), o.onclick && !o.plain ? LIFE.icon('chev') : null); };

  /* ---- 素白的盤子 ---- */
  /* 盤子的底圖：盤緣、盤心、影子。over 疊在上面的線條 */
  A.plate = function (over) { return LIFE.art.svg(240, 250, '<defs><radialGradient id="{id}r" cx=".42" cy=".36"><stop offset="0" stop-color="var(--pl1)"/><stop offset=".72" stop-color="var(--pl2)"/><stop offset="1" stop-color="var(--pl3)"/></radialGradient></defs><ellipse cx="122" cy="131" rx="108" ry="105" fill="var(--pls)"/><circle cx="120" cy="120" r="108" fill="url(#{id}r)"/><circle cx="120" cy="120" r="80" fill="var(--plw)"/><circle cx="120" cy="120" r="80" fill="none" stroke="var(--plc)" stroke-width="1.5"/>' + (over || ''), 'pa-svg'); };
  /* 拖外圈選吃了幾成。o：{ value 0～100 或 null, note(v) 盤心第二行, onchange } → { el, get, set } */
  var WORD = { 100: '吃光了', 75: '四分之三', 50: '一半', 25: '四分之一', 0: '沒有吃' };
  A.dish = function (o) {
    var v = o.value === undefined ? null : o.value, C = 120, R = 94, big = h('b'), small = h('span'), held = false, now = v || 0;
    var svg = A.plate('<circle class="pa-arc" cx="120" cy="120" r="' + R + '" pathLength="100" transform="rotate(-90 120 120)"/><g class="pa-knob"><circle r="13"/><path d="m-3-5-5 5 5 5M3-5l5 5-5 5"/></g>'), arc = svg.querySelector('.pa-arc'), knob = svg.querySelector('.pa-knob');
    var pad = h('div', { class: 'pa-dish' }, svg, h('div', { class: 'pa-mid' }, big, small)), draw = function (p) { now = p; arc.style.strokeDasharray = p + ' 200'; arc.style.opacity = p < .3 ? 0 : 1; knob.setAttribute('transform', 'rotate(' + p * 3.6 + ' 120 120) translate(120 ' + (C - R) + ')'); }, glide = LIFE.art.glide(draw, now);
    var aria = LIFE.art.slider(pad, { label: '盤子：吃了多少', min: 0, max: 100, get: function () { return v; }, say: function (x) { return x === null ? '還沒選' : '吃了 ' + x + '%'; }, set: function (x) { set(x, true); }, step: function (d) { return LIFE.art.by5(v, d); } });
    var set = function (x, tell, drag) { if (tell && x !== v && x % 25 === 0) LIFE.buzz(12); v = x; glide(v || 0, drag ? 0 : 320); big.textContent = v === null ? '吃了多少？' : WORD[v] || v + '%'; small.textContent = o.note(v); pad.classList.toggle('no', v === null); aria(); if (tell && o.onchange) o.onchange(v); };
    LIFE.art.drag(pad, svg, function (x, y, first) {
      if (first) held = Math.hypot(x - C, y - C) > 66; if (!held || Math.hypot(x - C, y - C) < 14) return; /* 盤心是字，碰到不算 */
      var p = Math.round((Math.atan2(x - C, C - y) * 180 / Math.PI + 360) % 360 / 18) * 5 % 100, was = v || 0;
      if (first) { if (p === 0) p = was > 50 ? 100 : 0; } else if (Math.abs(p - was) > 50) p = was > 50 ? 100 : 0; /* 拖過十二點不會從全部跳回零 */
      if (p !== v) set(p, true, !first);
    });
    draw(now); set(v); return { el: pad, get: function () { return v; }, set: function (x) { set(x); } };
  };

  /* ---- 關掉的手勢 ---- 從上緣、或內容已經在最上面時往下拉。盤子、輸入格、會左右拖的不算 */
  function pull(box, on, off) {
    var from = null, go = false, end = function (ok) { if (go) { box.classList.remove('pull'); box.style.translate = ''; if (ok) off(); } from = null; go = false; };
    box.addEventListener('touchstart', function (e) {
      from = null; go = false; if (!on() || e.touches.length !== 1 || e.target.closest('input,textarea,select,.art-pad,[role=slider]')) return;
      for (var p = e.target; p && p !== box; p = p.parentElement) if (p.scrollTop > 0) return; from = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
    }, { passive: true });
    box.addEventListener('touchmove', function (e) {
      if (!from) return; if (e.touches.length !== 1) { end(false); return; } var dx = e.touches[0].clientX - from.x, dy = e.touches[0].clientY - from.y;
      if (!go) { if (dy < -6 || Math.abs(dx) > 12 && Math.abs(dx) > dy) { from = null; return; } if (dy < 12) return; go = true; box.classList.add('pull'); }
      if (e.cancelable) e.preventDefault(); box.style.translate = '0 ' + Math.max(0, dy - 12) + 'px';
    }, { passive: false });
    box.addEventListener('touchend', function (e) { if (!go) { from = null; return; } var dy = e.changedTouches[0].clientY - from.y; end(dy > 110 || dy > 48 && dy / (Date.now() - from.t) > .6); });
    box.addEventListener('touchcancel', function () { end(false); });
  }
  pull(main, A.open, A.close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && A.open() && !e.defaultPrevented && !document.querySelector('dialog[open]') && !e.target.closest('input,textarea,select')) A.close(); });
  /* 鍵盤跳出來：把正在打字的那一格帶到看得到的地方 */
  if (window.visualViewport) visualViewport.addEventListener('resize', function () { var a = document.activeElement; if (a && a.matches('input:not([type=checkbox]),textarea') && (A.open() || a.closest('dialog'))) { clearTimeout(mute); mute = setTimeout(function () { a.scrollIntoView({ block: 'center' }); }, 120); } });
})(LIFE.h);
