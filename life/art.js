/* 兩頁共用的圖：杯子、盤子、用餐的人、午休的旋鈕與夜色、藥盒與藥瓶、首頁小圖。全部用 SVG 自己畫，顏色在 art.css（明暗各一套），所以能動、檔案小
   能操作的圖都是同一個樣子：{ el, get(), set(v) }；圖上能點能拖，也都能用鍵盤方向鍵，另外一定有文字按鈕可以做同一件事 */
'use strict';
LIFE.art = {};
(function (h) {
  var A = LIFE.art, n = 0, r1 = function (v) { return Math.round(v * 100) / 100; };
  A.calm = function () { return matchMedia('(prefers-reduced-motion:reduce)').matches; };
  /* 一張圖。body 裡寫 {g} 的地方換成紙張顆粒的編號 */
  A.svg = function (w, t, body, cls) {
    var id = 'art-g' + (++n), e = document.createElement('template');
    e.innerHTML = '<svg class="art ' + (cls || '') + '" viewBox="0 0 ' + w + ' ' + t + '" aria-hidden="true" focusable="false"><defs><pattern id="' + id + '" width="46" height="46" patternUnits="userSpaceOnUse">' + SPECK + '</pattern></defs>' + body.replace(/\{g\}/g, 'url(#' + id + ')').replace(/\{id\}/g, id) + '</svg>';
    return e.content.firstChild;
  };
  /* 顆粒：固定的亂數，每次長得一樣 */
  var SPECK = (function () { var s = 7, f = function () { s = (s * 16807) % 2147483647; return s / 2147483647; }, o = ''; for (var i = 0; i < 74; i++) o += '<circle cx="' + r1(f() * 46) + '" cy="' + r1(f() * 46) + '" r="' + r1(.25 + f() * .5) + '" fill="' + (f() < .55 ? '#20281F' : '#FFFFFF') + '" opacity="' + r1(.08 + f() * .16) + '"/>'; return o; })();
  /* 看不到的時候停下來（捲出畫面、切到別的分頁） */
  var eye = window.IntersectionObserver ? new IntersectionObserver(function (L) { L.forEach(function (x) { x.target.classList.toggle('art-off', !x.isIntersecting); }); }) : null;
  A.watch = function (el) { if (eye) eye.observe(el); return el; };
  document.addEventListener('visibilitychange', function () { document.documentElement.classList.toggle('art-away', document.hidden); });

  /* 按著拖：fn(x, y, 第一下) 給的是圖上的座標 */
  A.drag = function (el, svg, fn) {
    var on = null, at = function (e, first) { var b = svg.getBoundingClientRect(), v = svg.viewBox.baseVal; fn((e.clientX - b.left) / b.width * v.width, (e.clientY - b.top) / b.height * v.height, first); };
    el.addEventListener('pointerdown', function (e) { if (e.button) return; on = e.pointerId; try { el.setPointerCapture(on); } catch (x) { /* 沒有也能點 */ } el.classList.add('art-hold'); at(e, true); });
    el.addEventListener('pointermove', function (e) { if (e.pointerId === on) at(e, false); });
    ['pointerup', 'pointercancel'].forEach(function (k) { el.addEventListener(k, function (e) { if (e.pointerId === on) { on = null; el.classList.remove('art-hold'); } }); });
  };
  /* 讓圖也是一條滑桿：方向鍵、Home、End。o：{ label, min, max, get, step(方向) → 新值, set, say(v) } */
  A.slider = function (el, o) {
    Object.entries({ role: 'slider', tabindex: '0', 'aria-label': o.label, 'aria-valuemin': o.min, 'aria-valuemax': o.max }).forEach(function (x) { el.setAttribute(x[0], x[1]); });
    el.addEventListener('keydown', function (e) { var d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key], v = d ? o.step(d) : e.key === 'Home' ? o.min : e.key === 'End' ? o.max : null; if (v === null) return; e.preventDefault(); o.set(v); });
    return function () { var v = o.get(); el.setAttribute('aria-valuenow', v === null ? o.min : v); el.setAttribute('aria-valuetext', o.say(v)); };
  };
  /* 數值慢慢滑到定位；新的一次會接手舊的 */
  A.glide = function (draw, from) {
    var now = from, id = 0; return function (to, ms) {
      cancelAnimationFrame(id); if (!ms || A.calm() || document.hidden) { now = to; draw(now); return; } var a = now, t0 = null;
      var f = function (t) { if (t0 === null) t0 = t; var p = Math.min(1, (t - t0) / ms), q = 1 - Math.pow(1 - p, 3); now = a + (to - a) * q; draw(now); if (p < 1) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f);
    };
  };

  /* ---------- 杯子 ---------- A.cup({ stops:[刻度], free 可以停在刻度以外, value, onchange }) */
  A.cup = function (o) {
    var S = o.stops.slice().sort(function (a, b) { return a - b; }), v = o.value === undefined ? null : o.value, max = S[S.length - 1], TOP = 40, LOW = 200, STEP = 10, y = function (x) { return LOW - Math.min(1.06, x / max) * (LOW - TOP); };
    var glass = 'M20 14 L33 196 Q34 208 46 208 L114 208 Q126 208 127 196 L140 14 Z', wave = function (a, d) { var p = 'M-90 0'; for (var i = 0; i < 6; i++) p += ' q17.5 ' + (-a) + ' 35 0 t35 0'; return p + ' V' + d + ' H-90 Z'; };
    var svg = A.svg(160, 224, '<clipPath id="{id}c"><path d="M24 18 L36.6 194 Q37.4 204 47 204 L113 204 Q122.6 204 123.4 194 L136 18 Z"/></clipPath><ellipse cx="82" cy="210" rx="54" ry="7" fill="var(--a-shade)"/><path d="' + glass + '" fill="var(--a-glass)"/>' +
      '<g clip-path="url(#{id}c)"><g class="art-lv"><g class="art-w2"><path d="' + wave(5, 230) + '" fill="var(--a-water2)"/></g><g class="art-w1"><path d="' + wave(4, 230) + '" fill="var(--a-water)"/><path d="' + wave(4, 230) + '" fill="{g}"/></g></g></g>' +
      S.map(function (x) { return '<path d="M' + r1(136 - (y(x) - 18) * .0716 - 17) + ' ' + y(x) + ' h15" stroke="var(--a-line)" stroke-width="2.4" stroke-linecap="round"/>'; }).join('') +
      '<path d="M35 34 L44 170" stroke="var(--a-shine)" stroke-width="5" stroke-linecap="round"/><path d="M20 14 L33 196 Q34 208 46 208 L114 208 Q126 208 127 196 L140 14" stroke="var(--a-line)" stroke-width="2.6" stroke-linecap="round" fill="none"/><ellipse cx="80" cy="14" rx="60" ry="5" stroke="var(--a-line)" stroke-width="2" fill="var(--a-rim)"/>');
    var lv = svg.querySelector('.art-lv'), pad = h('div', { class: 'art-pad' }, svg);
    /* 刻度的字和杯子一樣高；太擠就往上下推開，用細線連回去 */
    var GAP = 46, T = S.map(function (x) { return y(x); }), i; for (i = 1; i < T.length; i++) T[i] = Math.min(T[i], T[i - 1] - GAP); var over = 22 - T[T.length - 1]; if (over > 0) { T[T.length - 1] += over; for (i = T.length - 2; i >= 0; i--) T[i] = Math.max(T[i], T[i + 1] + GAP); }
    var tall = Math.max(224, T[0] + 24), B = S.map(function (x, k) { return h('button', { type: 'button', class: 'chp art-tick', style: 'top:' + (T[k] - 22) + 'px', onclick: function () { set(x, true); } }, LIFE.fmt(x) + ' cc'); });
    var lead = A.svg(30, tall, S.map(function (x, k) { return '<path d="M0 ' + y(x) + ' C14 ' + y(x) + ' 14 ' + T[k] + ' 29 ' + T[k] + '" stroke="var(--a-line)" stroke-width="1.4" stroke-dasharray="1 4" stroke-linecap="round"/>'; }).join(''), 'art-lead'); lead.style.height = tall + 'px';
    var aria = A.slider(pad, { label: '杯子裡的水量', min: o.free ? STEP : S[0], max: max, get: function () { return v; }, say: function (x) { return x === null ? '還沒選' : LIFE.fmt(x) + ' cc'; }, set: function (x) { set(x, true); }, step: function (d) { if (o.free) return Math.max(STEP, Math.min(max, (d > 0 ? Math.floor((v || 0) / STEP) + 1 : Math.ceil((v || 0) / STEP) - 1) * STEP)); var L = S.filter(function (x) { return d > 0 ? x > (v || 0) : x < (v || 0); }); return L.length ? L[d > 0 ? 0 : L.length - 1] : v; } });
    var set = function (x, tell) {
      if (tell && S.includes(x) && x !== v) LIFE.buzz(12); if (x !== v) { svg.classList.remove('art-slosh'); void svg.getBoundingClientRect(); svg.classList.add('art-slosh'); }
      v = x; lv.style.transform = 'translateY(' + (v === null ? LOW + 14 : y(v)) + 'px)'; S.forEach(function (s, k) { B[k].setAttribute('aria-pressed', String(s === v)); }); aria(); if (tell && o.onchange) o.onchange(v);
    };
    A.drag(pad, svg, function (px, py) { var x = (LOW - py) / (LOW - TOP) * max, near = S.reduce(function (a, b) { return Math.abs(b - x) < Math.abs(a - x) ? b : a; }); if (o.free && Math.abs(near - x) > max * .035) near = Math.max(STEP, Math.min(max, Math.round(x / STEP) * STEP)); if (near !== v) set(near, true); });
    set(v); return { el: A.watch(h('div', { class: 'art-cup', style: 'height:' + tall + 'px' }, pad, lead, h('div', { class: 'art-ticks', role: 'group', 'aria-label': '水量' }, B))), get: function () { return v; }, set: function (x) { set(x); }, drink: function () { svg.classList.add('art-sip'); lv.style.transform = 'translateY(' + (LOW + 14) + 'px)'; } };
  };
  /* 今天喝過的，一次一個小杯子，水位照那次的量 */
  A.cups = function (L) {
    var max = Math.max.apply(null, L.concat([1])), show = L.slice(-9); return h('div', { class: 'art-cups', 'aria-hidden': 'true' }, L.length > 9 ? h('small', null, '+' + (L.length - 9)) : null, show.map(function (x) { var t = 27 - Math.max(.12, x / max) * 20; return A.svg(24, 30, '<clipPath id="{id}m"><path d="M3 3 L6 25 Q6.3 27.5 9 27.5 L15 27.5 Q17.7 27.5 18 25 L21 3 Z"/></clipPath><path d="M3 3 L6 25 Q6.3 27.5 9 27.5 L15 27.5 Q17.7 27.5 18 25 L21 3 Z" fill="var(--a-glass)"/><rect clip-path="url(#{id}m)" x="0" y="' + r1(t) + '" width="24" height="30" fill="var(--a-water)"/><path d="M3 3 L6 25 Q6.3 27.5 9 27.5 L15 27.5 Q17.7 27.5 18 25 L21 3" stroke="var(--a-line)" stroke-width="1.4" stroke-linecap="round"/>'); }));
  };

  /* ---------- 盤子：空出來的那一塊就是吃掉的 ---------- A.plate({ value 0~100 或 null, onchange }) */
  A.plate = function (o) {
    var v = o.value === undefined ? null : o.value, C = 90, R = 60, pt = function (deg, r) { var a = (deg - 90) * Math.PI / 180; return r1(C + Math.cos(a) * r) + ' ' + r1(C + Math.sin(a) * r); };
    var wedge = function (a, b, r) { if (b - a >= 359.9) return 'M' + pt(0, r) + ' A' + r + ' ' + r + ' 0 1 1 ' + pt(180, r) + ' A' + r + ' ' + r + ' 0 1 1 ' + pt(0, r) + ' Z'; if (b - a < .1) return 'M0 0'; return 'M' + C + ' ' + C + ' L' + pt(a, r) + ' A' + r + ' ' + r + ' 0 ' + (b - a > 180 ? 1 : 0) + ' 1 ' + pt(b, r) + ' Z'; };
    var blob = function (deg, r, rx, ry, turn, fill, op) { var p = pt(deg, r).split(' '); return '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + rx + '" ry="' + ry + '" transform="rotate(' + turn + ' ' + p[0] + ' ' + p[1] + ')" fill="' + fill + '"' + (op ? ' opacity="' + op + '"' : '') + '/>'; };
    var many = function (L, fn) { return L.map(fn).join(''); };
    /* 一盤五樣菜，繞著盤子排：飯、青菜、番茄、菇、蛋 */
    var food = '<circle cx="90" cy="90" r="59" fill="var(--a-rice)"/><path d="' + wedge(70, 150, 59) + '" fill="var(--a-deep2)"/><path d="' + wedge(150, 214, 59) + '" fill="var(--a-clay)"/><path d="' + wedge(214, 290, 59) + '" fill="var(--a-wood)"/><path d="' + wedge(290, 360, 59) + '" fill="var(--a-egg)"/>' +
      many([[8, 48], [22, 30], [30, 50], [44, 40], [55, 22], [58, 52], [16, 18], [40, 14]], function (p, i) { return blob(p[0], p[1], 5.2, 2.6, p[0] * 7, 'var(--a-rice2)'); }) +
      many([[80, 44, 20], [96, 50, 70], [108, 32, 110], [122, 47, 160], [140, 46, 30], [92, 24, 60], [132, 24, 140]], function (p, i) { var q = pt(p[0], p[1]).split(' '); return '<g transform="translate(' + q[0] + ' ' + q[1] + ') rotate(' + p[2] + ')"><path d="M-12 0 Q-3 -9 12 0 Q-3 9 -12 0 Z" fill="' + (i % 2 ? 'var(--a-sage)' : 'var(--a-leaf)') + '"/><path d="M-9 0 H9" stroke="var(--a-deep2)" stroke-opacity=".5" stroke-width="1"/></g>'; }) +
      many([[162, 44], [182, 34], [200, 47], [178, 52]], function (p) { return blob(p[0], p[1], 10, 9, 0, 'var(--a-clay2)') + blob(p[0], p[1], 5, 4.4, 0, 'var(--a-clay)'); }) +
      many([[226, 44, 10], [246, 30, 60], [252, 50, 100], [274, 42, 150], [236, 20, 40]], function (p) { return blob(p[0], p[1], 10, 6.4, p[2], 'var(--a-sand2)') + blob(p[0], p[1], 5, 2.4, p[2], 'var(--a-wood)', .55); }) +
      many([[306, 44, 20], [326, 28, 70], [344, 46, 110]], function (p) { return blob(p[0], p[1], 13, 10, p[2], 'var(--a-white)') + blob(p[0], p[1], 6, 6, 0, 'var(--a-yolk)'); });
    var svg = A.svg(180, 180, '<clipPath id="{id}p"><path class="art-left"/></clipPath><ellipse cx="93" cy="98" rx="80" ry="78" fill="var(--a-shade)"/><circle cx="90" cy="90" r="80" fill="var(--a-plate)"/><circle cx="90" cy="90" r="64" fill="var(--a-plate2)"/><circle cx="90" cy="90" r="80" fill="{g}" opacity=".5"/>' +
      many([[36, 30], [120, 44], [158, 22], [230, 46], [300, 30], [80, 52]], function (p) { return blob(p[0], p[1], 2.2, 1.5, p[0], 'var(--a-wood)', .4); }) +
      '<g class="art-food" clip-path="url(#{id}p)"><g transform="translate(1.5 3)"><circle cx="90" cy="90" r="59" fill="var(--a-shade)"/></g>' + food + '<circle cx="90" cy="90" r="59" fill="{g}"/></g><text class="art-gone" x="90" y="96" text-anchor="middle" font-size="17">吃光了</text><g class="art-knob"><circle r="12" fill="var(--a-deep)"/><path d="M-3.5 -4 L-7 0 L-3.5 4 M3.5 -4 L7 0 L3.5 4" stroke="var(--a-air)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>');
    var left = svg.querySelector('.art-left'), knob = svg.querySelector('.art-knob'), pad = h('div', { class: 'art-pad art-plate' }, svg);
    var go = A.glide(function (p) { left.setAttribute('d', wedge(p * 3.6, 360, R)); knob.setAttribute('transform', 'translate(' + pt(p * 3.6, 72) + ') rotate(' + r1(p * 3.6) + ')'); }, v || 0);
    var aria = A.slider(pad, { label: '盤子：吃了多少', min: 0, max: 100, get: function () { return v; }, say: function (x) { return x === null ? '還沒選' : '吃了 ' + x + '%'; }, set: function (x) { set(x, true); }, step: function (d) { return A.by5(v, d); } });
    var set = function (x, tell, held) { if (tell && x !== v && x % 25 === 0) LIFE.buzz(12); v = x; go(v || 0, held ? 0 : 320); svg.classList.toggle('art-none', v === null); svg.classList.toggle('art-full', v === 100); aria(); if (tell && o.onchange) o.onchange(v); };
    A.drag(pad, svg, function (x, y, first) {
      if (Math.hypot(x - C, y - C) < 12) return; var p = Math.round((Math.atan2(x - C, C - y) * 180 / Math.PI + 360) % 360 / 18) * 5 % 100, was = v || 0;
      if (first) { if (p === 0) p = was > 50 ? 100 : 0; } else if (Math.abs(p - was) > 50) p = was > 50 ? 100 : 0; /* 拖過十二點不會從全部跳回零 */
      if (p !== v) set(p, true, !first);
    });
    go(v || 0); set(v); return { el: pad, get: function () { return v; }, set: function (x) { set(x); } };
  };
  A.by5 = function (v, d) { return Math.max(0, Math.min(100, d > 0 ? Math.floor((v === null ? 0 : v) / 5) * 5 + 5 : Math.ceil((v === null ? 100 : v) / 5) * 5 - 5)); };
  /* 盤子＋四顆常用的＋一次 5% 的加減，三個連動。o：{ value, none 再按一次可以不填, blank 沒填時寫什麼, onchange } */
  A.ate = function (o) {
    var v = o.value === undefined ? null : o.value, tell = function (x) { set(x); if (o.onchange) o.onchange(v); }, plate = A.plate({ value: v, onchange: tell }), out = h('output'), step = function (d) { return function () { tell(A.by5(v, d)); }; };
    var quick = LIFE.chips({ label: '吃了多少', none: o.none, value: v, options: [{ value: 100, label: '全部' }, { value: 75, label: '四分之三' }, { value: 50, label: '一半' }, { value: 25, label: '四分之一' }], onchange: tell }), a = LIFE.icBtn('minus', '減少吃了幾成', step(-1)), b = LIFE.icBtn('plus', '增加吃了幾成', step(1));
    var set = function (x) { v = x; if (plate.get() !== v) plate.set(v); quick.set(v); out.textContent = v === null ? o.blank || '還沒選' : v + '%'; a.disabled = v === 0; b.disabled = v === 100; };
    set(v); return { el: h('div', { class: 'art-ate' }, plate, h('div', { class: 'art-side' }, quick, h('div', { class: 'stp', role: 'group', 'aria-label': '吃了幾成' }, a, out, b))), get: function () { return v; }, set: set };
  };

  /* ---------- 用餐的人 ---------- A.diner()：set('dip'|'lift'|'chew'|'rest'|'stop')，姿勢之間的動作由 art.css 慢慢接 */
  A.diner = function () {
    var svg = A.svg(220, 200, '<ellipse cx="110" cy="100" rx="104" ry="94" fill="var(--a-air)"/>' +
      '<g class="art-body"><path d="M78 114 C62 124 52 136 54 148" stroke="var(--a-skin)" stroke-width="13" stroke-linecap="round"/><path d="M141 112 C156 119 163 128 164 138" stroke="var(--a-skin2)" stroke-width="14" stroke-linecap="round"/><path d="M97 78 h26 v26 q-13 10 -26 0 Z" fill="var(--a-skin2)"/>' +
      '<path d="M66 168 C64 140 62 122 70 108 C78 99 90 98 97 94 C103 104 117 104 123 94 C130 98 142 99 150 108 C158 122 156 140 154 168 Z" fill="var(--a-sage)"/><path d="M66 168 C64 140 62 122 70 108 C78 99 90 98 97 94 C103 104 117 104 123 94 C130 98 142 99 150 108 C158 122 156 140 154 168 Z" fill="{g}"/>' +
      '<g class="art-head"><path d="M84 60 C80 28 98 16 112 17 C130 18 139 32 136 60 Z" fill="var(--a-hair)"/><ellipse cx="85.5" cy="60" rx="4" ry="6.5" fill="var(--a-skin2)"/><ellipse cx="134.5" cy="60" rx="4" ry="6.5" fill="var(--a-skin2)"/>' +
      '<path d="M87 50 C87 38 98 34 110 34 C122 34 133 38 133 50 C134 72 127 88 110 88 C93 88 86 72 87 50 Z" fill="var(--a-skin)"/><g class="art-jaw"><path d="M90 68 C91 81 99 89 110 89 C121 89 129 81 130 68 Z" fill="var(--a-skin)"/></g><ellipse class="art-ck art-ck1" cx="97" cy="69" rx="6.5" ry="5" fill="var(--a-clay)"/><ellipse class="art-ck art-ck2" cx="123" cy="69" rx="6.5" ry="5" fill="var(--a-clay)"/>' +
      '<path d="M86 53 C85 38 92 24 111 22 C129 22 136 36 134.5 53 C131 46 128 41 121 40 C110 42 96 40 91 43 C88 46 87 49 86 53 Z" fill="var(--a-hair)"/><path d="M94 30 q10 -7 22 -4" stroke="var(--a-hair2)" stroke-width="2" stroke-linecap="round"/></g></g>' +
      /* 桌子、碗、左手扶碗 */
      '<path d="M18 160 Q110 152 202 160 Q206 176 190 190 Q110 200 30 190 Q14 176 18 160 Z" fill="var(--a-wood2)"/><path d="M18 160 Q110 152 202 160 Q206 176 190 190 Q110 200 30 190 Q14 176 18 160 Z" fill="{g}"/>' +
      '<path d="M54 146 C55 154 62 156 70 153" stroke="var(--a-skin)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<g class="art-steam" stroke="var(--a-steam)" stroke-width="3.4" stroke-linecap="round"><path d="M82 128 q-5 -8 0 -15 t0 -14"/><path d="M98 127 q5 -8 0 -14 t0 -13"/></g>' +
      '<ellipse cx="91" cy="176" rx="27" ry="5" fill="var(--a-shade)"/><path d="M61 142 q3 32 22 33 h15 q19 -1 22 -33 Z" fill="var(--a-clay)"/><path d="M61 142 q3 32 22 33 h15 q19 -1 22 -33 Z" fill="{g}"/><ellipse cx="90.5" cy="142" rx="29.5" ry="7" fill="var(--a-clay2)"/><path d="M65 142 q6 -11 16 -9 q8 -6 17 0 q12 -1 17 9 q-24 8 -50 0 Z" fill="var(--a-rice)"/><path d="M80 137 q6 -8 13 -2 q-6 6 -13 2 Z" fill="var(--a-leaf)"/>' +
      '<ellipse cx="66" cy="153" rx="7.5" ry="5.5" fill="var(--a-skin)" transform="rotate(-30 66 153)"/>' +
      /* 右手：前臂繞手肘轉，筷子繞手腕轉 */
      '<g class="art-fore"><path d="M164 138 L140 98" stroke="var(--a-skin)" stroke-width="13" stroke-linecap="round"/><g class="art-wrist"><g class="art-sticks"><path d="M150 95 L112 77" stroke="var(--a-stick)" stroke-width="3" stroke-linecap="round"/><path d="M148 101 L112 81" stroke="var(--a-stick)" stroke-width="3" stroke-linecap="round"/><ellipse class="art-morsel" cx="113" cy="79" rx="6.5" ry="5" fill="var(--a-leaf)"/></g><ellipse cx="139" cy="96" rx="8" ry="7" fill="var(--a-skin)" transform="rotate(35 139 96)"/></g></g>' +
      /* 筷架，和放下來的筷子：在最前面，一眼看得到放下了 */
      '<rect x="122" y="180" width="11" height="8" rx="3.5" fill="var(--a-deep)"/><g class="art-laid" stroke="var(--a-stick)" stroke-width="3.6" stroke-linecap="round"><path d="M114 180 L186 176"/><path d="M115 185.5 L187 182.5"/></g>', 'art-diner');
    var p = ''; return { el: A.watch(svg), set: function (x) { if (x !== p) { p = x; svg.dataset.pose = x; } } };
  };

  /* ---------- 午休：拖月亮的旋鈕 ---------- A.moon({ stops:[設定裡的分鐘], value, center 中間的節點, onchange })。一圈是整數個小時 */
  A.moon = function (o) {
    var S = o.stops, full = Math.max(1, Math.ceil(Math.max.apply(null, S) / 60)) * 60, v = o.value, C = 140, R = 112, pt = function (m, r) { var a = m / full * 2 * Math.PI - Math.PI / 2; return r1(C + Math.cos(a) * r) + ' ' + r1(C + Math.sin(a) * r); }, tick = '', i;
    for (i = 0; i < full; i += full / 12) tick += '<path d="M' + pt(i, 88) + ' L' + pt(i, i % (full / 4) ? 85 : 81) + '" stroke="var(--a-line)" stroke-width="2" stroke-linecap="round"/>';
    var svg = A.svg(280, 280, '<circle cx="140" cy="140" r="' + R + '" stroke="var(--a-track)" stroke-width="30"/>' + tick + '<g class="art-stars" fill="var(--a-moon)"></g><path class="art-arc" stroke="var(--a-night)" stroke-width="30" stroke-linecap="round"/><path class="art-arc" stroke="{g}" stroke-width="30" stroke-linecap="round"/>' + S.map(function (x) { return '<circle cx="' + pt(x, R).split(' ')[0] + '" cy="' + pt(x, R).split(' ')[1] + '" r="4" fill="var(--a-moon)" stroke="var(--a-night)" stroke-width="2"/>'; }).join('') +
      '<g class="art-knob"><circle r="21" fill="var(--a-night)"/><circle r="17" fill="var(--a-moon)"/><circle cx="6" cy="-3" r="13" fill="var(--a-moon2)"/><circle cx="-8" cy="6" r="2.2" fill="var(--a-moon2)"/></g>');
    var arcs = svg.querySelectorAll('.art-arc'), knob = svg.querySelector('.art-knob'), pad = h('div', { class: 'art-pad' }, svg);
    var go = A.glide(function (m) { m = Math.max(.01, Math.min(full, m)); var d = m >= full - .01 ? 'M' + pt(0, R) + ' A' + R + ' ' + R + ' 0 1 1 ' + pt(full / 2, R) + ' A' + R + ' ' + R + ' 0 1 1 ' + pt(0, R) : 'M' + pt(0, R) + ' A' + R + ' ' + R + ' 0 ' + (m > full / 2 ? 1 : 0) + ' 1 ' + pt(m, R); arcs.forEach(function (a) { a.setAttribute('d', d); }); knob.setAttribute('transform', 'translate(' + pt(m, R) + ')'); }, 0);
    var aria = A.slider(pad, { label: '睡多久', min: 5, max: full, get: function () { return v; }, say: function (x) { return LIFE.mins(x); }, set: function (x) { set(x, true); }, step: function (d) { return Math.max(5, Math.min(full, d > 0 ? Math.floor(v / 5) * 5 + 5 : Math.ceil(v / 5) * 5 - 5)); } });
    var set = function (x, tell, held) { if (tell && x !== v) LIFE.buzz(S.includes(x) ? 18 : 6); v = x; go(v, held ? 90 : 420); aria(); if (tell && o.onchange) o.onchange(v); };
    A.drag(pad, svg, function (x, y, first) {
      if (Math.hypot(x - C, y - C) < 50) return; var m = (Math.atan2(x - C, C - y) * 180 / Math.PI + 360) % 360 / 360 * full, near = S.reduce(function (a, b) { return Math.abs(b - m) < Math.abs(a - m) ? b : a; }), to = Math.abs(near - m) <= full / 40 ? near : Math.round(m / 5) * 5;
      if (Math.abs(to - v) > full / 2 && !first) to = v > full / 2 ? full : 5; to = Math.max(5, Math.min(full, to)); if (to !== v) set(to, true, !first);
    });
    setTimeout(function () { set(v); }, 0); go(v * .3); return { el: h('div', { class: 'art-moon' }, pad, h('div', { class: 'art-mid' }, o.center)), get: function () { return v; }, set: function (x) { set(x); } };
  };
  /* 夜色：月亮照睡掉的比例從左走到右，毯子跟著呼吸。set(比例)；dawn() 天亮 */
  A.night = function () {
    var hill = function (y, a, b) { var p = 'M-1600 420', x; for (x = -1600; x <= 2000; x += 25) p += ' L' + x + ' ' + r1(y - a * Math.sin(x / 71 + y) - b * Math.sin(x / 43)); return p + ' V420 Z'; };
    var st = [[40, 60, 1.6], [88, 128, 1.1], [120, 40, 1.3], [170, 96, 1], [214, 30, 1.7], [262, 78, 1.1], [300, 140, 1.4], [336, 52, 1.2], [368, 104, 1.6], [24, 168, 1.1], [146, 160, 1.2], [232, 150, 1], [-90, 70, 1.5], [-170, 150, 1.2], [-280, 40, 1.4], [-390, 120, 1.1], [470, 40, 1.3], [540, 140, 1.5], [650, 70, 1.1], [760, 130, 1.4]];
    var svg = A.svg(400, 420, '<g class="art-stars">' + st.map(function (s, i) { return '<circle cx="' + s[0] + '" cy="' + s[1] + '" r="' + s[2] + '" fill="var(--n-star)" style="animation-delay:-' + (i * 1.7 % 9).toFixed(1) + 's"/>'; }).join('') + '</g><g class="art-orb"><circle r="46" fill="var(--n-glow)"/><circle r="25" fill="var(--n-orb)"/><g class="art-crest"><circle cx="9" cy="-4" r="19" fill="var(--n-orb2)"/></g></g>' +
      '<path d="' + hill(248, 15, 9) + '" fill="var(--n-far)"/><path d="' + hill(294, 11, 5) + '" fill="var(--n-mid)"/><path d="' + hill(294, 11, 5) + '" fill="{g}" opacity=".6"/>' +
      '<path d="M-1600 372 H0 Q200 350 400 372 H2000 V1400 H-1600 Z" fill="var(--n-near)"/><rect x="66" y="346" width="272" height="26" rx="12" fill="var(--n-bed)"/>' +
      '<path d="M74 348 q-6 -22 14 -25 q26 -5 46 2 q12 8 6 23 Z" fill="var(--n-pillow)"/><g class="art-sleep"><path d="M130 348 C128 322 146 312 168 311 C204 304 226 318 252 320 C284 320 306 312 322 326 C332 336 330 348 326 350 Z" fill="var(--n-quilt)"/><path d="M130 348 C128 322 146 312 168 311 C204 304 226 318 252 320 C284 320 306 312 322 326 C332 336 330 348 326 350 Z" fill="{g}"/><path d="M168 311 C160 322 158 336 162 349" stroke="var(--n-fold)" stroke-width="3" stroke-linecap="round"/><path d="M216 314 Q212 330 218 346 M270 322 Q264 334 270 346" stroke="var(--n-fold)" stroke-width="2" stroke-linecap="round"/></g>' +
      '<ellipse cx="116" cy="319" rx="21" ry="18" fill="var(--n-skin)" transform="rotate(-12 116 319)"/><path d="M95 322 C90 302 106 294 122 297 C132 299 138 305 137 311 C128 306 118 307 111 312 C107 320 104 328 98 332 Z" fill="var(--n-hair)"/><ellipse cx="112" cy="322" rx="3.5" ry="5" fill="var(--n-skin2)" transform="rotate(-20 112 322)"/>', 'art-night');
    var orb = svg.querySelector('.art-orb'), set = function (p) { p = Math.max(0, Math.min(1, p)); orb.style.transform = 'translate(' + r1(56 + 288 * p) + 'px,' + r1(170 - Math.sin(Math.PI * (.12 + .76 * p)) * 66) + 'px)'; };
    set(0); return { el: A.watch(svg), set: set };
  };

  /* ---------- 藥盒與藥瓶 ---------- 每一種保健品照它在清單的順序固定一個樣子 */
  var pill = function (k, half) {
    var g = [function () { return '<g transform="rotate(-24)"><rect x="-19" y="-8.5" width="38" height="17" rx="8.5" fill="var(--a-sage)"/><path d="M0 -8.5 H10.5 a8.5 8.5 0 0 1 0 17 H0 Z" fill="var(--a-deep2)"/><path d="M-12 -4.5 H12" stroke="#FFFFFF" stroke-opacity=".45" stroke-width="2.2" stroke-linecap="round"/></g>'; },
      function () { return '<circle r="14" fill="var(--a-clay2)"/><circle r="10.5" fill="var(--a-clay)"/><path d="M-7 4 L7 -4" stroke="var(--a-clay2)" stroke-width="2.2" stroke-linecap="round"/>'; },
      function () { return '<g transform="rotate(18)"><ellipse rx="18" ry="10.5" fill="var(--a-yolk)"/><path d="M-10 -4 Q-2 -8 7 -5.5" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="2.6" stroke-linecap="round"/></g>'; },
      function () { return '<g transform="rotate(-14)"><rect x="-19" y="-8" width="38" height="16" rx="7" fill="var(--a-wood)"/><path d="M0 -6 V6" stroke="var(--a-sand2)" stroke-width="1.8" stroke-linecap="round"/><path d="M-12 -4 H-5" stroke="#FFFFFF" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/></g>'; }][k % 4]();
    return half ? '<g clip-path="url(#{id}h)">' + g + '</g>' : g;
  };
  A.pills = function (k, dose) {
    var full = Math.min(3, Math.floor(dose)), half = dose < 3 && dose % 1 > 0, c = full + (half ? 1 : 0), P = { 1: [[40, 26, 1.1]], 2: [[28, 23, .92], [52, 31, .92]], 3: [[24, 21, .8], [56, 21, .8], [40, 36, .8]] }[c] || [[40, 26, 1]], o = '<clipPath id="{id}h"><rect x="-24" y="-20" width="24" height="40"/></clipPath>';
    for (var i = 0; i < c; i++) o += '<g transform="translate(' + (P[i][0] + (half && i === c - 1 ? -8 : 1.5)) + ' ' + (P[i][1] + 5) + ') scale(' + P[i][2] + ')" opacity=".16"><ellipse rx="' + (half && i === c - 1 ? 9 : 17) + '" ry="9" fill="#14201A"/></g><g transform="translate(' + P[i][0] + ' ' + P[i][1] + ') scale(' + P[i][2] + ')">' + pill(k, half && i === c - 1) + '</g>';
    return A.svg(80, 52, o, 'art-pills');
  };
  /* 瓶子：ratio null＝沒盤點過，只畫虛線的空瓶 */
  A.bottle = function (ratio, low) {
    var d = 'M10 15 Q5 18 5 25 V46 Q5 52 11 52 H29 Q35 52 35 46 V25 Q35 18 30 15 Z', t = 50 - Math.max(0, Math.min(1, ratio || 0)) * 32;
    return A.svg(40, 56, '<clipPath id="{id}b"><path d="' + d + '"/></clipPath>' + (ratio === null ? '<path d="' + d + '" stroke="var(--a-line)" stroke-width="1.6" stroke-dasharray="3 4" stroke-linecap="round"/><rect x="9" y="5" width="22" height="8" rx="3" stroke="var(--a-line)" stroke-width="1.6" stroke-dasharray="3 4"/>'
      : '<path d="' + d + '" fill="var(--a-glass)"/>' + (ratio > 0 ? '<g clip-path="url(#{id}b)"><rect class="art-fill" x="0" y="' + r1(t) + '" width="40" height="40" fill="' + (low ? 'var(--a-yolk)' : 'var(--a-leaf)') + '"/><rect x="0" y="' + r1(t) + '" width="40" height="40" fill="{g}"/></g>' : '') + '<path d="' + d + '" stroke="var(--a-line)" stroke-width="1.6"/><rect x="9" y="4" width="22" height="9" rx="3" fill="var(--a-deep)"/>'), 'art-bottle');
  };
  /* 一天的三段：早、午、晚 */
  A.sky = function (k) { var s = '<circle cx="12" cy="12" r="5" fill="var(--a-yolk)"/>'; return A.svg(24, 24, k === 'am' ? '<clipPath id="{id}s"><rect width="24" height="16"/></clipPath><g clip-path="url(#{id}s)"><circle cx="12" cy="16" r="6" fill="var(--a-yolk)"/></g><path d="M3 18.5 H21 M12 6 V4 M5 10 L3.7 8.7 M19 10 L20.3 8.7" stroke="var(--a-line)" stroke-width="1.7" stroke-linecap="round"/>' : k === 'noon' ? s + '<path d="M12 4 V2.5 M12 21.5 V20 M4 12 H2.5 M21.5 12 H20 M6.3 6.3 L5.2 5.2 M17.7 6.3 L18.8 5.2 M6.3 17.7 L5.2 18.8 M17.7 17.7 L18.8 18.8" stroke="var(--a-yolk)" stroke-width="1.7" stroke-linecap="round"/>' : '<path d="M19 14.5 A8 8 0 1 1 10 4.5 A6.3 6.3 0 0 0 19 14.5 Z" fill="var(--a-sage)"/>', 'art-sky'); };

  /* ---------- 首頁的小圖 ---------- 都只是把旁邊那個數字再畫一次，讀不到或沒有數字就不畫 */
  A.mini = {
    sleep: function (score) { return A.svg(40, 40, '<clipPath id="{id}l"><circle cx="20" cy="20" r="15"/></clipPath><circle cx="20" cy="20" r="15" fill="var(--a-base)"/><g clip-path="url(#{id}l)"><rect x="0" y="' + r1(35 - score * .3) + '" width="40" height="40" fill="var(--a-moon3)"/></g><circle cx="15" cy="16" r="2.4" fill="var(--a-crater)"/><circle cx="24" cy="24" r="3.2" fill="var(--a-crater)"/><circle cx="25" cy="13" r="1.6" fill="var(--a-crater)"/>', 'art-mini'); },
    battery: function (p) { var y = r1(38 - p * .36); return A.svg(40, 40, '<mask id="{id}f" maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40"><g stroke="#FFFFFF" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="6.5" r="4.6" fill="#FFFFFF"/><path d="M20 17.5 V23" stroke-width="10"/><path d="M14.5 15.5 L11.5 26 M25.5 15.5 L28.5 26" stroke-width="3.4"/><path d="M17.4 24 L16.8 36 M22.6 24 L23.2 36" stroke-width="4.4"/></g></mask><g mask="url(#{id}f)"><rect width="40" height="40" fill="var(--a-base)"/><rect x="0" y="' + y + '" width="40" height="40" fill="var(--a-leaf)"/></g>', 'art-mini'); },
    meals: function (c) { return h('span', { class: 'art-bowls', 'aria-hidden': 'true' }, Array.from({ length: Math.min(4, c) }, function () { return A.svg(18, 14, '<path d="M2 6 Q9 -1 16 6 Z" fill="var(--a-sand2)"/><path d="M1 6 H17 Q16 13 9 13 Q2 13 1 6 Z" fill="var(--a-clay)"/>'); })); },
    doses: function (L) { return h('span', { class: 'art-box', 'aria-hidden': 'true' }, L.slice(0, 12).map(function (x) { return h('i', { class: x }); })); }
  };
})(LIFE.h);
