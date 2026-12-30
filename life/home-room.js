/* 首頁的房間：畫面怎麼擺、光線怎麼換、東西怎麼變。只畫，不讀資料；今天的狀態由 home.js 算好交過來（LIFE.room.paint）。
   圖是 Blender 算好的（life/room/），座標在 home-room-data.js。一張底圖加上各物件「變了的那一小塊」。樣式放 home-room.css
   兩種構圖：p 手機與直向平板、l 橫向平板與電腦。畫布比畫面大，照可用的空間縮放，網址列伸縮、多一條提醒都不會露出邊 */
'use strict';
LIFE.room = (function (h) {
  var D = LIFE.ROOM, R = {}, LIGHT = [[5, 'dawn', '清晨'], [8, 'day', '白天'], [16.5, 'dusk', '傍晚'], [18.5, 'night', '夜裡']], wide = matchMedia('(min-width:981px)'), night = matchMedia('(prefers-color-scheme:dark)');
  /* 一定要看得到的範圍（畫布座標）：左右不裁、上下盡量不裁 */
  var KEY = { p: [75, 142, 465, 702], l: [262, 34, 900, 818] };
  /* 名稱放哪（中心 x、上緣 y）、按的範圍 [左, 上, 寬, 高]。at 是動一下時的圓心 */
  R.AT = { p: { sleep: [250, 284], battery: [147, 445, 78, 318, 124, 180], meal: [234, 503, 178, 500, 116, 106], water: [429, 507, 340, 484, 124, 66], supp: [362, 640, 294, 582, 152, 92], money: [232, 674, 180, 612, 114, 86], body: [336, 145, 280, 140, 118, 128], stretch: [116, 660, 75, 582, 80, 104], nap: [412, 440, 246, 400, 219, 88], watch: [436, 552, 412, 551, 50, 50] },
    l: { sleep: [640, 288], battery: [392, 541, 300, 330, 210, 250], meal: [526, 566, 436, 566, 160, 128], water: [806, 577, 688, 548, 170, 78], supp: [690, 742, 584, 664, 216, 108], money: [536, 780, 440, 690, 142, 122], body: [716, 94, 650, 92, 134, 166], stretch: [330, 796, 262, 690, 160, 136], nap: [872, 540, 640, 440, 330, 130], watch: [806, 628, 778, 627, 58, 58] } };
  R.wide = function () { return wide.matches; };
  R.lay = function () { return wide.matches ? 'l' : 'p'; };
  /* 光線：照這台的時間換。深色模式的白天不放亮的圖，拉到傍晚點燈的樣子再調暗；夜裡兩種模式都是夜裡 */
  R.light = function (t) { var d = new Date(t === undefined ? Date.now() : t), x = d.getHours() + d.getMinutes() / 60, k = 'night'; LIGHT.forEach(function (L) { if (x >= L[0]) k = L[1]; }); return k; };
  R.dark = function () { var t = document.documentElement.dataset.theme; return t ? t === 'dark' : night.matches; };
  R.scene = function () { var k = R.light(), dark = R.dark(); return { light: k, pic: dark && k !== 'night' ? 'dusk' : k, tone: dark || k === 'night' ? 'dark' : 'light', dim: dark }; };
  R.lightName = function (k) { return LIGHT.find(function (L) { return L[1] === k; })[2]; };

  /* ---- 圖 ---- 換圖一律先在背後解好碼再淡入，不會閃白 */
  var src = function (n) { return './room/' + n + '.webp?v=' + D.v; }, ready = new Map();
  var get = function (n) { if (!ready.has(n)) { var i = new Image(); i.src = src(n); ready.set(n, i.decode().then(function () { return i; }, function () { ready.delete(n); return null; })); } return ready.get(n); };
  var pic = h('div', { class: 'room-pic' }), base = h('div', { class: 'room-base' }), SETS = ['nap', 'mat', 'plant', 'body', 'meal', 'plates', 'water', 'supp', 'money'], box = {}, lay = '', now = null, turn = 0, cls = '';
  R.back = h('div', { class: 'room', 'aria-hidden': 'true' }, pic); pic.append(base); SETS.forEach(function (k) { box[k] = h('div', { class: 'room-l', 'data-obj': k }); pic.append(box[k]); });
  /* 一組圖換成另一組：舊的淡出後拿掉。同一組就不動 */
  /* make 回 null＝有圖沒拿到：不記成畫好，之後再補（again）。載圖的途中資料又變了：過期的這次什麼都不碰，讓後到的那次放 */
  var swap = async function (el, key, make) {
    if (el.dataset.key === key) return; el.dataset.key = key; var kids = await make(); if (el.dataset.key !== key) return;
    if (!kids) { el.dataset.key = ''; if (el.dataset.on !== key) LIFE.fill(el); el.dataset.on = ''; again(); return; } el.dataset.on = key;
    var old = Array.from(el.children), g = h('div', { class: 'room-g' }, kids), first = !old.length && !pic.classList.contains('ok'); if (!first) g.classList.add('in'); el.append(g);
    old.forEach(function (o) { o.classList.add('out'); }); setTimeout(function () { old.forEach(function (o) { o.remove(); }); g.classList.remove('in'); }, first ? 0 : 700);
  };
  var one = async function (n) { var i = await get(n); return i ? [i.cloneNode()] : null; };
  /* 藥盒：1～6 格一排，7～14 格兩排，單數的多出來那格蓋著。一格一格照紀錄放，不是只看吃了幾次。超過 14 次時放最靠近現在的 14 格，總數看名稱 */
  R.cells = function (L) { if (L.length <= 14) return L; var i = L.findIndex(function (x) { return x !== 'ok'; }), a = Math.max(0, Math.min((i < 0 ? L.length : i) - 7, L.length - 14)); return L.slice(a, a + 14); };
  var poly = function (c, r, grow) { var mx = (c[0][0] + c[2][0]) / 2, my = (c[0][1] + c[2][1]) / 2; return c.map(function (p) { return [p[0] - r[0] + (p[0] - mx) * grow, p[1] - r[1] + (p[1] - my) * grow]; }); };
  var pills = async function (m, L) {
    if (!L.length) return []; L = R.cells(L); var n = L.length <= 6 ? L.length : Math.max(8, L.length + L.length % 2), C = D[lay].cell[n], r = D[lay].reg.supp, p = lay + '-' + m + '-supp' + n, out = [], a = await get(p + 'e'), todo = L.some(function (x) { return x !== 'ok'; }), f = todo ? await get(p + 'f') : null;
    if (!a || todo && !f) return null; /* 少一張就先不畫，不留一個孤伶伶的黃框 */ out.push(a.cloneNode()); if (n > L.length) { var c = await get(p + 'c'); if (!c) return null; out.push(c.cloneNode()); }
    L.forEach(function (x, i) { if (x === 'ok') return; var g = f.cloneNode(), q = poly(C[i], r, .02); q[2][1] += 3; q[3][1] += 3; g.style.clipPath = 'polygon(' + q.map(function (y) { return y[0].toFixed(1) + 'px ' + y[1].toFixed(1) + 'px'; }).join() + ')'; g.dataset.cell = i; out.push(g); });
    var t = document.createElement('template'); t.innerHTML = '<svg class="room-late" viewBox="0 0 ' + r[2] + ' ' + r[3] + '">' + L.map(function (x, i) { return x === 'late' ? '<polygon points="' + poly(C[i], r, -.02).map(function (y) { return y[0].toFixed(1) + ',' + y[1].toFixed(1); }).join(' ') + '"/>' : ''; }).join('') + '</svg>'; if (L.includes('late')) out.push(t.content.firstChild);
    return out;
  };
  /* 陶胸像：有感覺的部位染上赤陶色，強度越高越深。背後的部位就轉過來。染色用胸像的外形擋住，不會染到牆上 */
  R.spots = function (code, name) {
    var S = D.p.spot.f, v = String(code || '').trim(), L = [], side = /^l_/.test(v) || !/^r_/.test(v) && /左/.test(name || '') ? 'l_' : /^r_/.test(v) || /右/.test(name || '') ? 'r_' : '', b = v.replace(/^[lr]_/, ''), t = b + ' ' + (b ? '' : name || '');
    if (S[v]) return [v];
    /* 3D 人物的細分區對到胸像上最近的一塊；胸像沒有的部位（手、腿）不染色 */
    var b = v.replace(/^[lr]_/, ''), near = { chest_minor: 'shoulder_front', delt_groove: 'shoulder_front', delt_rear: 'shoulder_back', shoulder_rear: 'shoulder_back', armpit: 'upper_arm', arm_front: 'upper_arm', arm_side: 'upper_arm', arm_back: 'upper_arm', spine_neck: 'neck_back' }[b];
    if (near) { var q = v.slice(0, v.length - b.length); return S[q + near] ? [q + near] : S[near] ? [near] : []; } if (/^(thigh|knee|calf|shin|hip|buttock|elbow|forearm|wrist|hand|head|face)/.test(b)) return [];
    var k = /blade|scap|rhomb|肩胛/.test(t) ? 'shoulder_blade' : /shoulder_back|delt_back|肩.*後/.test(t) ? 'shoulder_back' : /shoulder_front|delt_front|肩.*前/.test(t) ? 'shoulder_front' : /shoulder|trap|delt|肩/.test(t) ? 'shoulder_top' : /chest|pec|胸/.test(t) ? 'chest' : /upper_arm|biceps|triceps|上臂/.test(t) ? 'upper_arm' : /neck_back|nape|後頸/.test(t) ? 'neck_back' : /neck|脖|頸/.test(t) ? 'neck_front' : /spine|脊/.test(t) ? 'spine' : /low.*back|lumbar|下背|腰/.test(t) ? 'lower_back' : /back|背/.test(t) ? 'mid_back' : /belly|abdom|肚|腹/.test(t) ? 'belly' : /waist/.test(t) ? 'waist' : '';
    if (!k) return []; (side ? [side] : ['', 'l_', 'r_']).forEach(function (q) { if (S[q + k]) L.push(q + k); }); return L.length ? L : S[k] ? [k] : [];
  };
  var BACK = /neck_back|shoulder_back|blade|spine|back$/;
  var bust = async function (m, B) {
    var L = B && B.marks || [], back = L.length > 0 && BACK.test(L[0].spot), r = D[lay].reg.body, S = D[lay].spot[back ? 'b' : 'f'], out = back ? await one(lay + '-' + m + '-body1') : [], hit = L.filter(function (x) { return S[x.spot] && BACK.test(x.spot) === back; }); if (!out) return null; if (!hit.length) return out; if (!await get(lay + '-mask' + (back ? 1 : 0))) return null;
    var k = D[lay].tr, g = h('div', { class: 'room-glaze', style: '-webkit-mask-image:url(' + src(lay + '-mask' + (back ? 1 : 0)) + ');mask-image:url(' + src(lay + '-mask' + (back ? 1 : 0)) + ');background:' + hit.map(function (x) { var p = S[x.spot], a = (.34 + .46 * Math.min(1, Math.max(0, x.level))).toFixed(2); return 'radial-gradient(circle ' + (k * 1.3).toFixed(1) + 'px at ' + (p[0] - r[0]).toFixed(1) + 'px ' + (p[1] - r[1]).toFixed(1) + 'px,rgba(190,84,46,' + a + ') 8%,rgba(196,96,58,' + (a * .6).toFixed(2) + ') 48%,rgba(200,110,70,0) 100%)'; }).join() });
    return out.concat(g);
  };

  /* 畫一次：s = { plant 0～5 或 null, meal 種類或 null, plates, water 0～10, supp ['ok'|'late'|''], body { marks:[{ spot, level }] }, mat, nap, money 0～3 } */
  R.paint = async function (s) {
    now = s || now || {}; s = now; var sc = R.scene(), m = sc.pic, my = ++turn, was = lay; lay = R.lay(); if (was && was !== lay) { pic.classList.remove('ok'); LIFE.fill(base); SETS.forEach(function (k) { LIFE.fill(box[k]); box[k].dataset.key = box[k].dataset.on = ''; }); }
    if (document.querySelector('#main .pg-home') || !R.back.isConnected) document.body.dataset.tone = sc.tone;
    pic.dataset.light = m; pic.classList.toggle('dim', sc.dim); pic.style.width = D[lay].w + 'px'; pic.style.height = D[lay].h + 'px'; if (!pic.classList.contains('ok')) pic.style.backgroundImage = 'url(data:image/webp;base64,' + D[lay].lq[m] + ')';
    SETS.forEach(function (k) { var r = D[lay].reg[k]; box[k].style.cssText = 'left:' + r[0] + 'px;top:' + r[1] + 'px;width:' + r[2] + 'px;height:' + r[3] + 'px'; }); R.fit();
    var p = lay + '-' + m + '-', body = JSON.stringify(s.body && s.body.marks || []), all = function () { return Promise.all([
      swap(box.nap, p + (s.nap ? 1 : 0), function () { return s.nap ? one(p + 'nap1') : []; }), swap(box.mat, p + (s.mat ? 1 : 0), function () { return s.mat ? one(p + 'mat1') : []; }),
      swap(box.plant, p + (s.plant || 0), function () { return s.plant ? one(p + 'plant' + s.plant) : []; }), swap(box.body, p + body, function () { return bust(m, s.body); }),
      swap(box.plates, p + (s.plates || 0), function () { return s.plates ? one(p + 'plates' + s.plates) : []; }), swap(box.supp, p + (s.supp || []).join(), function () { return pills(m, s.supp || []); }),
      swap(box.meal, p + (s.meal || ''), function () { return s.meal ? one(p + 'meal-' + s.meal) : []; }), swap(box.water, p + (s.water || 0), function () { return s.water ? one(p + 'water' + s.water) : []; }),
      swap(box.money, p + (s.money || 0), function () { return s.money ? one(p + 'money' + s.money) : []; })]); };
    var i = await get(lay + '-' + m); if (my !== turn) return; if (!i) { again(); return; } await Promise.all([swap(base, lay + m, function () { return [i.cloneNode()]; }), all()]);
    if (my === turn) { void pic.offsetWidth; pic.classList.add('ok'); later(m); }
  };
  /* 有圖沒載到（底圖或任何一樣東西）：資料與名稱照常，過 5、15、30、60 秒再試；連上網路、回到前景、重新讀取都會馬上補 */
  var wait = 0, tries = 0, retry = function () { clearTimeout(wait); wait = 0; if (R.back.isConnected && !document.hidden) R.paint(); }, again = function () { if (!wait) wait = setTimeout(retry, [5000, 15000, 30000, 60000][Math.min(tries++, 3)]); }, back = function () { tries = 0; if (R.lacks()) retry(); };
  R.lacks = function () { return !pic.classList.contains('ok') || SETS.some(function (k) { return !box[k].dataset.key; }); };
  window.addEventListener('online', back); document.addEventListener('visibilitychange', function () { if (!document.hidden) back(); });

  /* 擺位：把一定要看得到的範圍放進可用的空間，畫布要蓋滿整個畫面。名稱與按的範圍用同一組數字算 */
  var free = null; R.area = function (fn) { free = fn; };
  R.fit = function () {
    if (!lay || !free) return; var a = free(), W = innerWidth, H = document.getElementById('wrap').offsetHeight || innerHeight, d = D[lay], k = KEY[lay], cover = Math.max(W / d.w, H / d.h), s = Math.max(cover, Math.min((a.right - a.left) / (k[2] - k[0]), (a.bottom - a.top) / (k[3] - k[1])));
    var x = (a.left + a.right) / 2 - (k[0] + k[2]) / 2 * s, y = a.top + Math.max(0, (a.bottom - a.top - (k[3] - k[1]) * s) * .8) - k[1] * s; x = Math.min(0, Math.max(W - d.w * s, x)); y = Math.min(0, Math.max(H - d.h * s, y));
    var r = document.documentElement.style; r.setProperty('--rs', s.toFixed(4)); r.setProperty('--rx', x.toFixed(1) + 'px'); r.setProperty('--ry', y.toFixed(1) + 'px'); R.tidy();
  };
  /* 名稱卡各有固定的位置；字變長、畫面變矮而疊在一起時，互相推開一點點，也不跑出可用的範圍 */
  R.tidy = function () {
    var ui = document.querySelector('#main .room-ui'); if (!ui || !free) return; var a = free(), gap = 4, q = function (s) { return Array.from(ui.querySelectorAll(s)); };
    var box = function (e, fix) { var r = e.getBoundingClientRect(), x = +e.dataset.dx || 0, y = +e.dataset.dy || 0; return { e: e, fix: fix, x: r.left - x, y: r.top - y, w: r.width, h: r.height, dx: 0, dy: 0 }; };
    var T = q('.room-tag').map(function (e) { return box(e); }).concat(q('.room-sleep').map(function (e) { return box(e, true); })), move = false;
    var hold = function (t) { t.dx = Math.max(a.left + 6 - t.x, Math.min(a.right - 6 - t.w - t.x, t.dx)); t.dy = Math.max(a.top + 2 - t.y, Math.min(a.bottom - 2 - t.h - t.y, t.dy)); };
    for (var n = 0; n < 60; n++) {
      T.forEach(function (t) { if (!t.fix) hold(t); }); move = false;
      T.forEach(function (t, i) { T.slice(i + 1).forEach(function (u) {
        var ox = Math.min(t.x + t.dx + t.w, u.x + u.dx + u.w) - Math.max(t.x + t.dx, u.x + u.dx) + gap, oy = Math.min(t.y + t.dy + t.h, u.y + u.dy + u.h) - Math.max(t.y + t.dy, u.y + u.dy) + gap; if (ox <= .5 || oy <= .5) return;
        move = true; var k = t.fix || u.fix ? 1 : .5, side = ox < oy, less = side ? t.x + t.dx + t.w / 2 < u.x + u.dx + u.w / 2 : t.y + t.dy + t.h / 2 < u.y + u.dy + u.h / 2, d = (side ? ox : oy) * k * (less ? -1 : 1), f = side ? 'dx' : 'dy'; if (!t.fix) t[f] += d; if (!u.fix) u[f] -= d; }); });
      if (!move) break;
    }
    T.forEach(function (t) { if (t.fix) return; t.e.dataset.dx = t.dx.toFixed(1); t.e.dataset.dy = t.dy.toFixed(1); t.e.style.marginLeft = t.dx.toFixed(1) + 'px'; t.e.style.marginTop = t.dy.toFixed(1) + 'px'; });
  };
  /* 某件東西剛變了：亮一圈、輕輕跳一下 */
  R.poke = function (k) { var a = R.AT[lay || R.lay()][k]; if (!a || LIFE.art.calm()) return; var w = Math.max(a[4], a[5]) * .9, e = h('i', { class: 'room-ring', style: 'left:' + (a[2] + a[4] / 2 - w / 2) + 'px;top:' + (a[3] + a[5] / 2 - w / 2) + 'px;width:' + w + 'px;height:' + w + 'px' }); pic.append(e); setTimeout(function () { e.remove(); }, 1000); };

  /* 畫面停在首頁時：光線到點就換；明暗、方向、大小變了就重擺 */
  var seen = '', look = function () { var x = JSON.stringify(R.scene()) + R.lay(); if (x === seen) return; seen = x; if (R.back.isConnected) { R.paint(); document.dispatchEvent(new Event('life-room')); } };
  setInterval(look, 30000); document.addEventListener('visibilitychange', function () { if (!document.hidden) look(); }); night.addEventListener('change', look); wide.addEventListener('change', look); new MutationObserver(look).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('resize', function () { if (R.back.isConnected) R.fit(); });
  R.start = function () { seen = JSON.stringify(R.scene()) + R.lay(); };

  /* 閒下來先把其他光線和這種光線的各種狀態存進快取（sw.js），之後斷線、換日夜都有圖。省流量模式不做；沒有快取可存就不抓 */
  var kept = '', later = function (m) {
    var sw = navigator.serviceWorker, net = navigator.connection; if (LIFE.demo || !sw || !sw.controller || net && net.saveData || kept === lay + m) return; kept = lay + m; var p = lay + '-', L = ['dawn', 'day', 'dusk', 'night'].map(function (k) { return p + k; }); p += m + '-';
    for (var i = 1; i <= 10; i++) L.push(p + 'water' + i); 'rice oat noodle salad soup bread sweet fruit drink lid'.split(' ').forEach(function (k) { L.push(p + 'meal-' + k); }); [1, 2, 3, 4, 5].forEach(function (k) { L.push(p + 'plant' + k); }); [1, 2, 3].forEach(function (k) { L.push(p + 'money' + k); }); [1, 2, 3, 4].forEach(function (k) { L.push(p + 'plates' + k); }); L.push(p + 'nap1', p + 'mat1', p + 'body1', lay + '-mask0', lay + '-mask1');
    var go = function () { var n = L.shift(); if (!n) return; var im = new Image(); im.onload = im.onerror = function () { setTimeout(go, 60); }; im.src = src(n); }; setTimeout(go, 4000);
  };
  return R;
})(LIFE.h);
