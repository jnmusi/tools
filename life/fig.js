/* 人偶與動作圖庫：身體感覺與起身伸展兩頁共用。全部是通用的部位與動作，哪個選項用哪張圖由設定決定（body.part_spot、stretch.action_motion）。
   人偶有關節，姿勢是一組數字，畫面每次重算輪廓，所以同一個人偶能站、能坐、能走。樣式放 fig.css，類別一律 fig- 開頭 */
'use strict';
(function (h) {
  var F = LIFE.fig = {}, NS = 'http://www.w3.org/2000/svg', RAD = Math.PI / 180, C = 120, FLOOR = 372;
  var s = F.svg = function (tag, a, kids) { var e = document.createElementNS(NS, tag); Object.keys(a || {}).forEach(function (k) { if (a[k] !== null && a[k] !== undefined) e.setAttribute(k, a[k]); }); [].concat(kids || []).forEach(function (c) { if (c) e.append(c); }); return e; };
  var mix = function (a, b, t) { return a + (b - a) * t; }, lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, n1 = function (v) { return Math.round(v * 10) / 10; }, xy = function (p) { return n1(p[0]) + ' ' + n1(p[1]); };
  F.calm = function () { return matchMedia('(prefers-reduced-motion:reduce)').matches; };

  /* ---- 線條：通過各點的圓滑曲線、頭尾粗細不同的管子 ---- */
  var cr = function (P) { var o = ''; for (var i = 0; i < P.length - 1; i++) { var a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c; o += 'C' + xy([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6]) + ' ' + xy([c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6]) + ' ' + xy(c); } return o; };
  var ring = function (P) { var n = P.length, o = 'M' + xy(P[0]); for (var i = 0; i < n; i++) { var a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n]; o += 'C' + xy([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6]) + ' ' + xy([c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6]) + ' ' + xy(c); } return o + 'Z'; };
  var limb = function (p0, p1, p2, w, round) {
    var cut = .34, a = [mix(p1[0], p0[0], cut), mix(p1[1], p0[1], cut)], b = [mix(p1[0], p2[0], cut), mix(p1[1], p2[1], cut)], P = [], W = [], i, t;
    for (i = 0; i < 4; i++) { t = i / 4; P.push([mix(p0[0], a[0], t), mix(p0[1], a[1], t)]); W.push(t * (1 - cut)); }
    for (i = 0; i <= 6; i++) { t = i / 6; P.push([(1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * p1[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * p1[1] + t * t * b[1]]); W.push(1 - cut + 2 * cut * t); }
    for (i = 1; i <= 4; i++) { t = i / 4; P.push([mix(b[0], p2[0], t), mix(b[1], p2[1], t)]); W.push(1 + cut + (1 - cut) * t); }
    var L = [], R = [], wide = function (v) { var k = v < 1 ? mix(w[0], w[1], v) : mix(w[1], w[2], v - 1); return k + (w[3] || 0) * Math.sin(Math.PI * (v % 1)); };
    P.forEach(function (p, j) { var q = P[j - 1] || p, r = P[j + 1] || p, dx = r[0] - q[0], dy = r[1] - q[1], m = Math.hypot(dx, dy) || 1, k = wide(W[j]); L.push([p[0] - dy / m * k, p[1] + dx / m * k]); R.push([p[0] + dy / m * k, p[1] - dx / m * k]); });
    R.reverse(); var e = n1(w[2]), f = n1(w[0]);
    return 'M' + xy(L[0]) + cr(L) + (round ? 'A' + e + ' ' + e + ' 0 0 0 ' : 'L') + xy(R[0]) + cr(R) + 'A' + f + ' ' + f + ' 0 0 0 ' + xy(L[0]) + 'Z';
  };
  var local = function (o, ang, P, k) { var c = Math.cos(ang * RAD), z = Math.sin(ang * RAD); k = k === undefined ? 1 : k; return P.map(function (p) { return [o[0] + p[0] * c + p[1] * k * z, o[1] - p[0] * z + p[1] * k * c]; }); }; /* ang 從正下方算，往右為正 */

  /* ---- 共用的紙張顆粒與單層陰影，整份文件只放一次 ---- */
  var defs = function () {
    if (document.getElementById('fig-defs')) return; var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, dots = '';
    for (var i = 0; i < 26; i++) dots += '<circle cx="' + n1(rnd() * 26) + '" cy="' + n1(rnd() * 26) + '" r="' + n1(.2 + rnd() * .3) + '" class="fig-g' + (i % 3 ? 1 : 2) + '"/>';
    var e = s('svg', { id: 'fig-defs', width: 0, height: 0, 'aria-hidden': 'true', class: 'fig-defs' });
    e.innerHTML = '<pattern id="fig-grain" width="26" height="26" patternUnits="userSpaceOnUse">' + dots + '</pattern><linearGradient id="fig-sh"><stop offset="0" class="fig-s0"/><stop offset=".55" class="fig-s0"/><stop offset="1" class="fig-s1"/></linearGradient><marker id="fig-tip" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.4" markerHeight="4.4" orient="auto-start-reverse"><path d="M1.5 1.5L7 5L1.5 8.5" class="fig-tipp"/></marker><radialGradient id="fig-glow"><stop offset="0" class="fig-w0"/><stop offset=".55" class="fig-w1"/><stop offset="1" class="fig-w2"/></radialGradient><radialGradient id="fig-past"><stop offset="0" class="fig-p0"/><stop offset=".6" class="fig-p1"/><stop offset="1" class="fig-p2"/></radialGradient>';
    document.body.append(e);
  };

  /* ---- 姿勢：沒寫的用這裡的站姿。a 上臂、e 前臂（從垂下算，往外或往前為正）、u f 上臂與前臂看起來的長短、h 手掌；字尾 l r 是畫面左右，side 時 r 是靠近的那隻 ---- */
  var BASE = { a: 7, e: 3, u: 1, f: 1, h: 0, s: 0 }, ONE = { tilt: 0, lean: 0, ret: 0, b: 0, sit: 0, tree: 0, heel: 0, tl: 0, kl: 0, tr: 0, kr: 0, nod: 0, sp: .35, curl: 0, w: 0, flat: 0 };
  var pose = F.pose = function (o) { var p = Object.assign({}, ONE); Object.keys(BASE).forEach(function (k) { p[k + 'l'] = p[k + 'r'] = BASE[k]; }); Object.keys(o || {}).forEach(function (k) { if (k in BASE) p[k + 'l'] = p[k + 'r'] = o[k]; else p[k] = o[k]; }); return p; };
  var blend = function (a, b, t) { var o = {}; Object.keys(a).forEach(function (k) { o[k] = mix(a[k], b[k], t); }); return o; };

  /* ---------- 正面與背面 ---------- */
  var HEAD = { f: { face: ring([[0, -60], [13, -54], [16, -40], [14.6, -25], [7, -13], [0, -10.5], [-7, -13], [-14.6, -25], [-16, -40], [-13, -54]]), hair: 'M-16.6 -35C-18.8 -48 -16 -58 -8 -62.5C-3 -65.6 7 -66.2 12.5 -61C18 -56 18.6 -46 16.6 -35C15.6 -39 14.8 -43 12.6 -47.5C6 -44.6 -1 -46.4 -6 -50.5C-8.6 -46.5 -14 -45 -16.6 -35Z', ear: 'M-15.4 -39C-19.6 -40 -19.4 -30 -14.6 -29.5ZM15.4 -39C19.6 -40 19.4 -30 14.6 -29.5Z' },
    b: { face: ring([[0, -58], [13, -52], [15.6, -38], [14, -25], [8, -15], [0, -13], [-8, -15], [-14, -25], [-15.6, -38], [-13, -52]]), hair: 'M-16.4 -33C-18.6 -47 -16 -58 -8 -62.5C-3 -65.4 6 -66 12 -61.3C18 -56.5 18.6 -46 16.4 -33C15.4 -26 12 -21 7.6 -17.5C4 -19.4 -4 -19.4 -7.6 -17.5C-12 -21 -15.4 -26 -16.4 -33Z', ear: 'M-15.4 -39C-19.8 -40 -19.4 -30 -14.6 -29ZM15.4 -39C19.8 -40 19.4 -30 14.6 -29Z' },
    s: { face: ring([[-2, -60], [9, -56], [14, -46], [14.6, -39], [18.6, -31.5], [15, -27.5], [14.4, -20], [9.5, -13], [1, -16], [-6, -22], [-14, -34], [-13, -50]]), hair: 'M13.6 -47C10 -46 6.6 -46.6 4 -44C2.6 -40 2.4 -36 .8 -33.4C-2.6 -37 -6 -34 -4 -28.6C-6 -24 -8 -20.6 -10.4 -18.5C-15 -24 -18.4 -33 -17.4 -44C-16.4 -56 -8 -64 2.6 -64C10.4 -64 17 -57.6 13.6 -47Z', ear: 'M.8 -34.5C-3.8 -38 -6.4 -30.6 -1.6 -26.6C1 -26 2 -30 .8 -34.5Z' } };
  var HAND = [[-4.5, -2], [-6, 6], [-5.8, 14], [-3.4, 21.5], [.8, 23], [4.6, 17], [5.6, 8], [4.5, -2]], THUMB = [[4, 2], [8.4, 8], [9.2, 14.5], [6.6, 15.6], [4.4, 10]];
  /* 手臂與手：sg 是這隻手往外的方向，in_ 是拇指朝哪一側 */
  var arm = function (sh, sg, a, e, u, f, hd, thumb) {
    var el = [sh[0] + sg * 56 * u * Math.sin(a * RAD), sh[1] + 56 * u * Math.cos(a * RAD)], wr = [el[0] + sg * 50 * f * Math.sin(e * RAD), el[1] + 50 * f * Math.cos(e * RAD)], g = sg * (e + hd), k = lim(f + .1, .6, 1), t = thumb || -sg, m = function (p) { return [p[0] * t, p[1]]; };
    return { d: limb(sh, el, wr, [10, 6.9, 4.7, .5], true), hand: ring(local(wr, g, HAND.map(m), k)) + ring(local(wr, g, THUMB.map(m), k)), el: el, wr: wr };
  };
  var PARTS = ['stool', 'tree0', 'farleg', 'farfoot', 'fararm', 'farhand', 'footl', 'footr', 'legl', 'legr', 'hips', 'fold', 'yoke', 'neck', 'line', 'tank', 'tankg', 'pants', 'blade', 'head', 'tree', 'arml', 'handl', 'armr', 'handr'];
  function upright(E, p, view) { /* view: f 正面、b 背面 */
    var dy = 68 * p.sit, up = -1.4 * p.b, D = function (x, y) { var th = p.lean * RAD * lim((190 - y) / 96, 0, 1.15), X = x, Y = y - 178; return [C + X * Math.cos(th) - Y * Math.sin(th), 178 + dy + X * Math.sin(th) + Y * Math.cos(th)]; };
    var sl = p.sl - up, sr = p.sr - up, two = function (P) { var R = P.map(function (q) { return D(q[0], q[1] - sr * (q[2] || 0)); }), L = P.map(function (q) { return D(-q[0], q[1] - sl * (q[2] || 0)); }); return { R: R, L: L.slice().reverse() }; }, w = 1.3 * p.b;
    var J = { l: D(-33.5 + p.ret, 94 - sl), r: D(33.5 - p.ret, 94 - sr) };
    var y = two([[7, 66, .1], [9.5, 75, .3], [20, 81.6, .75], [31, 85.4, 1], [35 - p.ret, 96, .9], [28, 116, .2]]); E.yoke.setAttribute('d', 'M' + xy(y.R[0]) + cr(y.R) + 'L' + xy(y.L[0]) + cr(y.L) + 'Z');
    var neck = view === 'b' ? [[0, 88, .5], [9, 86.6, .5], [15.6, 80.6, .7]] : [[0, 101, .3], [10, 96, .4], [15.6, 80.8, .7]], T = two(neck.concat([[23.6, 83.2, .85]])), q = two([[23.6, 83.2, .85], [24.2 - p.ret * .5, 97, .5], [29.4 + w - p.ret * .3, 113, .15], [26 + w, 134], [24, 154], [25.6, 174], [28.6, 193]]);
    var nl = two(neck), d = 'M' + xy(nl.L[0]) + cr(nl.L.concat(nl.R.slice(1))) + 'L' + xy(T.R[3]) + cr(q.R) + 'Q' + xy(D(0, 198)) + ' ' + xy(q.L[0]) + cr(q.L) + 'Z'; E.tank.setAttribute('d', d); E.tankg.setAttribute('d', d);
    var leg = function (sg) { var hip = [C + sg * 14.6, 200 + dy], kn = [C + sg * (16.5 + 12 * p.sit), 280 + 2 * p.sit], an = [C + sg * (18.6 + 6 * p.sit), 355]; return limb(hip, kn, an, [15.4, 14.4 + 2 * p.sit, 19.2]); }, a = leg(-1), b = leg(1);
    E.legl.setAttribute('d', a); E.legr.setAttribute('d', b); E.pants.setAttribute('d', a + b);
    E.hips.setAttribute('d', 'M' + xy([C - 26, 180 + dy]) + cr([[C - 26, 180 + dy], [C - 30, 196 + dy], [C - 29.6, 212 + dy]]) + 'L' + xy([C, 222 + dy]) + 'L' + xy([C + 29.6, 212 + dy]) + cr([[C + 29.6, 212 + dy], [C + 30, 196 + dy], [C + 26, 180 + dy]]) + 'Z');
    E.fold.setAttribute('d', p.sit > .3 ? '' : 'M' + C + ' ' + n1(205 + dy) + 'Q' + (C + .6) + ' 218 ' + C + ' 232M' + (C - 21) + ' ' + n1(204 + dy) + 'Q' + (C - 23) + ' 270 ' + (C - 21) + ' 340M' + (C + 21) + ' ' + n1(204 + dy) + 'Q' + (C + 23) + ' 270 ' + (C + 21) + ' 340');
    [['footl', -1], ['footr', 1]].forEach(function (z) { var x = C + z[1] * (18.6 + 6 * p.sit), m = function (P) { return ring(P.map(function (v) { return [x + z[1] * v[0], v[1]]; })); }; E[z[0]].setAttribute('d', view === 'b' ? m([[-5.4, 350], [-6.4, 366], [-5, 372], [3, 372.6], [7, 370], [6, 362], [5, 350]]) : m([[-5, 350], [-7, 364], [-7.6, 372], [-3, 375], [5, 374.6], [11.4, 371], [8.6, 364], [5, 350]])); });
    var hp = D(0, 76), tn = p.lean * 1.05 + p.tilt, ht = 'translate(' + xy(hp) + ')rotate(' + n1(tn) + ')translate(0 ' + n1(p.nod * .3 + up * .4) + ')'; E.head.setAttribute('transform', ht);
    var top = [hp[0] + 28 * Math.sin(tn * RAD), hp[1] - 28 * Math.cos(tn * RAD)], bot = D(0, 92), midn = [hp[0] + 6 * Math.sin(tn * .5 * RAD), hp[1] - 6]; E.neck.setAttribute('d', limb(bot, midn, top, [9.6, 7.8, 7.8]));
    var c1 = D(3.4, 90.5 - sr * .3), c2 = D(25, 87.6 - sr * .9), c3 = D(-3.4, 90.5 - sl * .3), c4 = D(-25, 87.6 - sl * .9), m1 = D(14, 91.4 - sr * .5), m2 = D(-14, 91.4 - sl * .5);
    E.line.setAttribute('d', view === 'b' ? '' : 'M' + xy(c1) + 'Q' + xy(m1) + ' ' + xy(c2) + 'M' + xy(c3) + 'Q' + xy(m2) + ' ' + xy(c4));
    if (view === 'b') { var bl = function (g, sh) { var x = function (v) { return g * (v - p.ret * 1.15); }; return 'M' + xy(D(x(23), 95 - sh * .8)) + 'Q' + xy(D(x(8.6), 98 - sh * .8)) + ' ' + xy(D(x(9.4), 110 - sh * .8)) + 'Q' + xy(D(x(11.4), 124 - sh * .8)) + ' ' + xy(D(x(17), 128 - sh * .8)) + 'Q' + xy(D(x(22), 118 - sh * .8)) + ' ' + xy(D(x(25), 105 - sh * .8)); }; E.blade.setAttribute('d', bl(1, sr) + bl(-1, sl) + 'M' + xy(D(0, 92)) + 'Q' + xy(D(0, 140)) + ' ' + xy(D(0, 180))); } else E.blade.setAttribute('d', '');
    var A = arm(J.l, -1, p.al, p.el, p.ul, p.fl, p.hl, view === 'b' ? 1 : 1), B = arm(J.r, 1, p.ar, p.er, p.ur, p.fr, p.hr, view === 'b' ? -1 : -1);
    E.arml.setAttribute('d', A.d); E.handl.setAttribute('d', A.hand); E.armr.setAttribute('d', B.d); E.handr.setAttribute('d', B.hand);
    E.stool.setAttribute('opacity', p.stool || 0); E.tree.setAttribute('opacity', n1(p.tree * 10) / 10);
  }
  /* ---------- 側面（臉朝右） ---------- */
  function profile(E, p) {
    var leg = function (t, k) { var hip = [117, 200], kn = [hip[0] + 78 * Math.sin(t * RAD), hip[1] + 78 * Math.cos(t * RAD)], an = [kn[0] + 76 * Math.sin(k * RAD), kn[1] + 76 * Math.cos(k * RAD)]; return [hip, kn, an]; }, N = leg(p.tr, p.kr), O = leg(p.tl, p.kl), low = Math.max(N[2][1], O[2][1]), dy = 361 - low - 13 * p.heel;
    var D = function (x, y) { var th = p.lean * RAD * lim((198 - y) / 70, 0, 1), X = x - 116, Y = y - 194; return [116 + X * Math.cos(th) - Y * Math.sin(th), 194 + dy + X * Math.sin(th) + Y * Math.cos(th)]; }, map = function (P) { return P.map(function (q) { return D(q[0], q[1]); }); }, w = 1.6 * p.b;
    var draw = function (L, id, far) { var P = L.map(function (q) { return [q[0], q[1] + dy]; }), pitch = far && p.tl === p.tr || !far ? p.heel * 24 : 0, drag = lim(-(far ? p.kl : p.kr) * .7, 0, 40), g = pitch || drag, f = local(P[2], -g, [[-6, -6], [-8.6, 5], [-7, 10.4], [4, 11.6], [20, 11.6], [25.6, 9], [18, 3.6], [7, -2], [6, -6]]); E[id[0]].setAttribute('d', limb(P[0], P[1], P[2], [16, 14.2, 17.4])); E[id[1]].setAttribute('d', ring(f)); };
    draw(N, ['legr', 'footr'], false); draw(O, ['farleg', 'farfoot'], true); E.pants.setAttribute('d', E.legr.getAttribute('d'));
    var T = map([[111, 79], [103, 92], [100.6, 108], [104.4, 134], [106.4, 154], [101.6, 176], [100.4, 195]]), U = map([[134, 195], [132.4, 172], [131 + w, 146], [135 + w, 118], [132, 100], [124, 86]]), d = 'M' + xy(T[0]) + cr(T) + 'L' + xy(U[0]) + cr(U) + 'Z';
    E.tank.setAttribute('d', d); E.tankg.setAttribute('d', d); E.hips.setAttribute('d', 'M' + xy(D(102, 180)) + 'L' + xy([100.6, 200 + dy]) + 'L' + xy([133, 200 + dy]) + 'L' + xy(D(133, 180)) + 'Z');
    var hp = D(116, 77), tn = p.lean + p.tilt; E.head.setAttribute('transform', 'translate(' + xy(hp) + ')rotate(' + n1(tn) + ')'); E.neck.setAttribute('d', limb(D(114, 92), [hp[0], hp[1]], [hp[0] + 30 * Math.sin((tn + 4) * RAD), hp[1] - 30 * Math.cos((tn + 4) * RAD)], [10, 8, 8]));
    var sh = D(116, 97), S = arm(sh, 1, p.ar - p.lean * p.flat, p.er - p.lean * p.flat, p.ur, p.fr, p.hr, 1), G = arm([sh[0] + 2, sh[1]], 1, p.al - p.lean * p.flat, p.el - p.lean * p.flat, p.ul, p.fl, p.hl, 1);
    E.armr.setAttribute('d', S.d); E.handr.setAttribute('d', S.hand); E.fararm.setAttribute('d', G.d); E.farhand.setAttribute('d', G.hand);
  }
  /* ---------- 兩隻手的近看（自己看自己的手背，拇指在中間） ---------- */
  var FING = [[-15.4, -45, 31, -13], [-5.4, -50, 39, -4], [5, -49.5, 36, 5], [14.6, -44, 27, 15]];
  function hands(E, p) {
    [['l', 1, 72], ['r', -1, 168]].forEach(function (z) { /* 拇指：左手在右邊，右手在左邊 */
      var m = z[1], wr = [z[2], 150], P = function (x, y) { var a = m * p.w * RAD, Y = y * (1 - p.flat * .3); return [wr[0] + m * x * Math.cos(a) - Y * Math.sin(a), wr[1] + m * x * Math.sin(a) + Y * Math.cos(a)]; }, seg = function (b, a, l, w0, w1) { var t = P(b[0] + l * Math.sin(a * RAD), b[1] - l * Math.cos(a * RAD)), q = P(b[0], b[1]); return [limb(q, [(q[0] + t[0]) / 2, (q[1] + t[1]) / 2], t, [w0, (w0 + w1) / 2 + .2, w1], true), t, a]; };
      var fi = '', nail = ''; FING.forEach(function (f, i) { var x = -f[0], ang = -f[3] * (.35 + p.sp * 1.7), l = f[2] * (1 - .8 * p.curl), g = seg([x, f[1] + 5], ang, l + 4, 5.9, 5), n = P(x + (l + 2.5) * Math.sin(ang * RAD), f[1] + 5 - (l + 2.5) * Math.cos(ang * RAD)); fi += g[0]; if (p.curl < .45) nail += ring(local(n, -m * (ang + p.w) + 180, [[-2.5, -2.4], [-2.6, 2], [0, 3.8], [2.6, 2], [2.5, -2.4], [0, -3.2]], 1)); });
      var tb = P(13, -13), ta = 26 + 30 * p.sp - 34 * p.curl, tm = P(13 + 20 * Math.sin(ta * RAD), -13 - 19 * Math.cos(ta * RAD)), te = P(13 + 20 * Math.sin(ta * RAD) + 17 * Math.sin((ta - 14 - 50 * p.curl) * RAD) * (1 - .3 * p.curl), -13 - 19 * Math.cos(ta * RAD) - 17 * Math.cos((ta - 14) * RAD) * (1 - .5 * p.curl)); fi += limb(tb, tm, te, [8, 6.2, 5], true);
      E['fing' + z[0]].setAttribute('d', fi); E['nail' + z[0]].setAttribute('d', nail);
      E['palm' + z[0]].setAttribute('d', ring([P(-12.4, 4), P(-17, -14), P(-21.4, -34), P(-20.4, -47), P(-11, -52.5), P(0, -54.5), P(11, -53), P(20.6, -47), P(21, -32), P(17, -12), P(12.4, 4), P(0, 8)]));
      E['fore' + z[0]].setAttribute('d', limb([wr[0] - m * 5, 262], [wr[0] - m * 2, 200], [wr[0], 150], [19, 15.6, 12.2, .6], true));
      E['knuc' + z[0]].setAttribute('d', FING.map(function (f) { var a = P(-f[0] - 4, f[1] + 1.6 + 3 * p.curl), b = P(-f[0], f[1] - 1.4 + 1.5 * p.curl), c = P(-f[0] + 4, f[1] + 1.6 + 3 * p.curl); return 'M' + xy(a) + 'Q' + xy(b) + ' ' + xy(c); }).join(''));
    });
  }
  var ARROW = function (d) { return s('g', { class: 'fig-as' }, d.match(/M[^M]+/g).map(function (x) { return s('path', { d: x, class: 'fig-ar', 'marker-end': 'url(#fig-tip)' }); })); };

  /* 一個人偶：F.puppet({ view:'f'|'b'|'s'|'h', box:[x, y, 寬, 高] }) → { el, set(姿勢), flip(要不要左右對調) } */
  F.puppet = function (o) {
    defs(); var E = {}, back = s('g', { class: 'fig-back' }), body = s('g'), over = s('g', { class: 'fig-over' }), P = function (id, cls) { E[id] = s('path', { class: 'fig-' + cls }); return E[id]; }, v = o.view;
    if (v === 'h') ['l', 'r'].forEach(function (k) { body.append(P('fore' + k, 'skin'), P('fing' + k, 'skin'), P('nail' + k, 'nail'), P('palm' + k, 'skin'), P('knuc' + k, 'line')); });
    else {
      E.stool = s('g', { class: 'fig-stool', opacity: 0 }, [s('path', { d: 'M76 274L70 371M164 274L170 371M74 330H166' }), s('rect', { x: 64, y: 262, width: 112, height: 13, rx: 6.5 })]);
      E.tree = s('g', { class: 'fig-tree', opacity: 0 }, [s('path', { d: 'M99 72C102 110 98 160 88 330H152C142 160 138 110 141 72C141 66 99 66 99 72Z' }), s('path', { class: 'fig-bark', d: 'M107 82C110 110 105 150 104 190M121 78C122 100 118 126 121 168M133 88C131 114 136 150 136 200' }), s('path', { class: 'fig-leaf', d: 'M99 80C86 82 78 74 76 64C88 62 98 68 99 80ZM141 84C154 87 163 80 166 70C154 67 143 72 141 84ZM100 98C90 102 82 98 78 90C88 86 97 89 100 98Z' })]);
      var K = HEAD[v]; E.head = s('g', null, [v === 's' ? null : s('path', { d: K.ear, class: 'fig-skin' }), s('path', { d: K.face, class: 'fig-skin' }), s('path', { d: K.face, class: 'fig-shade' }), s('path', { d: K.hair, class: 'fig-hair' }), s('path', { d: K.hair, class: 'fig-grain' }), v === 's' ? s('path', { d: K.ear, class: 'fig-skin fig-ear' }) : null]);
      back.append(E.stool);
      if (v === 's') body.append(P('fararm', 'skin fig-far'), P('farhand', 'skin fig-far'), P('farfoot', 'skin fig-far'), P('farleg', 'pant fig-farp'), P('footr', 'skin'), P('legr', 'pant'), P('hips', 'pant'), P('pants', 'grain'), P('neck', 'skin'), E.head, P('tank', 'top'), P('tankg', 'shade'), P('armr', 'skin fig-near'), P('handr', 'skin'));
      else { body.append(P('footl', 'skin'), P('footr', 'skin'), P('legl', 'pant'), P('legr', 'pant'), P('hips', 'pant'), P('pants', 'grain'), P('fold', 'fold'), P('yoke', 'skin'), P('neck', 'neck')); if (v === 'b') body.append(P('line', 'line'), P('tank', 'top'), P('tankg', 'shade'), P('blade', 'blade'), E.head); else body.append(P('line', 'line'), P('tank', 'top'), P('tankg', 'shade'), P('blade', 'blade'), E.head, E.tree); body.append(P('arml', 'skin'), P('handl', 'skin'), P('armr', 'skin'), P('handr', 'skin')); }
    }
    var all = s('g', null, [back, body, over]), svg = s('svg', { viewBox: o.box.join(' '), class: 'fig-svg' + (o.cls ? ' ' + o.cls : ''), 'aria-hidden': o.label ? null : 'true', role: o.label ? 'img' : null, 'aria-label': o.label }, [o.floor === false || v === 'h' ? null : s('ellipse', { class: 'fig-floor', cx: C, cy: 374, rx: 62, ry: 7 }), all]);
    return { el: svg, over: over, body: body, set: function (p) { if (v === 'h') hands(E, p); else if (v === 's') profile(E, p); else upright(E, p, v); }, flip: function (y) { all.setAttribute('transform', y ? 'translate(240 0)scale(-1 1)' : ''); } };
  };

  /* ---------- 動作圖庫 ----------
     view 哪一面、box 取景、sec 一輪大約幾秒、keys [[第幾成, 姿勢]…]、breath [[從第幾成, 吸或吐]…]（沒有就自然呼吸）、side 要換邊、still 小圖停在第幾成、tip 做法、arrows [[從, 到, 路徑]…]、intro 開頭先做的 */
  var FULL = [10, 2, 220, 382], UP = [6, -30, 228, 236], HANDS = [0, -22, 240, 254];
  F.MOVES = {
    shoulder_drop: { name: '站起來，肩膀提起再放下', view: 'f', box: FULL, sec: 8, still: .4, tip: '站起來。吸氣把肩膀輕輕提起來，吐氣整個放下。', keys: [[0, {}], [.4, { s: 10, b: 1, a: 9 }], [.5, { s: 10, b: 1, a: 9 }], [.72, { s: -3, b: 0, a: 6 }], [1, {}]], breath: [[0, '吸'], [.5, '吐']], intro: { sec: 3.2, keys: [[0, { sit: 1, stool: 1, a: 16, e: -14, u: .92, f: .7 }], [.25, { sit: 1, stool: 1, a: 16, e: -14, u: .92, f: .7 }], [.85, { stool: 1 }], [1, { stool: 0 }]] }, arrows: [[.1, .48, 'M52 104V78M188 104V78'], [.52, .78, 'M52 78V104M188 78V104']] },
    neck_side: { name: '脖子側彎', view: 'f', box: UP, sec: 8, still: .45, side: true, tip: '頭慢慢往旁邊倒，耳朵靠近肩膀，另一邊的肩膀放鬆。停一下再回來。', keys: [[0, { b: 1 }], [.36, { tilt: 27, sl: -4, b: 0 }], [.68, { tilt: 27, sl: -4, b: 0 }], [1, { b: 1 }]], breath: [[0, '吐'], [.68, '吸']], arrows: [[.04, .62, 'M112 1C132 0 152 8 163 24']] },
    hug_open: { name: '胸口打開，再抱大樹', view: 'f', box: [-16, -14, 272, 250], sec: 9, still: 0, tip: '吸氣，手臂往兩邊打開。吐氣，手臂往前圍，像抱住一棵大樹。', keys: [[0, { a: 36, e: -84, u: .8, f: .84, s: 1, tree: 1 }], [.12, { a: 36, e: -84, u: .8, f: .84, s: 1, tree: 1 }], [.46, { a: 72, e: 92, u: .98, f: .94, b: 1, ret: 1 }], [.58, { a: 72, e: 92, u: .98, f: .94, b: 1, ret: 1 }], [1, { a: 36, e: -84, u: .8, f: .84, s: 1, tree: 1 }]], breath: [[0, '吸'], [.54, '吐']], arrows: [] },
    blade_squeeze: { name: '肩胛往後收', view: 'b', box: [2, -16, 236, 236], sec: 8, still: .45, tip: '手肘彎起來。吸氣，兩片肩胛骨往中間靠，像夾住一支筆；吐氣放開。', keys: [[0, { a: 46, e: 158, f: .86, ret: -2 }], [.4, { a: 27, e: 168, f: .82, ret: 5, s: -4, b: 1 }], [.56, { a: 27, e: 168, f: .82, ret: 5, s: -4, b: 1 }], [1, { a: 46, e: 158, f: .86, ret: -2 }]], breath: [[0, '吸'], [.54, '吐']], arrows: [[.04, .54, 'M78 142H102M162 142H138'], [.6, .96, 'M102 142H78M138 142H162']] },
    wrist_fingers: { name: '手指張開、握起，手腕左右擺', view: 'h', box: HANDS, sec: 10, still: .18, tip: '手指張到最開，再輕輕握起來。接著手腕慢慢往兩邊擺。', keys: [[0, { sp: .3, curl: .15 }], [.16, { sp: 1.1 }], [.24, { sp: 1.1 }], [.42, { sp: 0, curl: 1 }], [.5, { sp: 0, curl: 1 }], [.62, { sp: .35 }], [.75, { sp: .3, w: 20 }], [.88, { sp: .3, w: -20 }], [1, { sp: .3, curl: .15 }]], breath: [[0, '吸'], [.24, '吐'], [.5, '吸'], [.75, '吐']], arrows: [] },
    march_swing: { name: '原地走，甩甩手', view: 's', box: FULL, sec: 2, still: .5, tip: '在原地輕鬆走，手臂跟著前後甩。', keys: [[0, { tr: 46, kr: -20, ar: -26, er: -10, al: 30, el: 58, b: 1 }], [.25, { a: 2, e: 14 }], [.5, { tl: 46, kl: -20, al: -26, el: -10, ar: 30, er: 58, b: 1 }], [.75, { a: 2, e: 14 }], [1, { tr: 46, kr: -20, ar: -26, er: -10, al: 30, el: 58, b: 1 }]], arrows: [] },
    reach_up: { name: '雙手往上伸', view: 'f', box: [10, -56, 220, 440], sec: 8, still: .45, tip: '吸氣，雙手斜斜往上伸，整個人拉長。吐氣，慢慢放下來。', keys: [[0, {}], [.4, { a: 136, e: 152, s: 6, b: 1 }], [.55, { a: 136, e: 152, s: 6, b: 1 }], [1, {}]], breath: [[0, '吸'], [.54, '吐']], arrows: [[.1, .5, 'M46 60V24M194 60V24']] },
    calf_raise: { name: '踮腳尖', view: 's', box: FULL, sec: 5, still: .45, tip: '腳跟慢慢離地，停一下，再慢慢放下。站不穩就扶著桌子。', keys: [[0, { a: 4, e: 10 }], [.38, { heel: 1, a: 8, e: 14, b: 1 }], [.55, { heel: 1, a: 8, e: 14, b: 1 }], [1, { a: 4, e: 10 }]], breath: [[0, '吸'], [.52, '吐']], arrows: [[.05, .5, 'M82 372V346']] },
    wrist_circle: { name: '轉手腕', view: 'h', box: HANDS, sec: 5, still: .2, tip: '手輕輕握著，手腕慢慢畫圈。', keys: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { var a = i * Math.PI / 4; return [i / 8, { sp: 0, curl: .72, w: 21 * Math.sin(a), flat: .5 - .5 * Math.cos(a) }]; }), smooth: true, arrows: [[0, 1, 'M52 70C58 54 92 52 100 68'], [0, 1, 'M188 70C182 54 148 52 140 68']] },
    side_bend: { name: '側腰伸展', view: 'f', box: [0, -52, 250, 436], sec: 9, still: .45, side: true, tip: '一隻手抬到舒服的高度，身體慢慢往另一邊倒。停一下再回來。', keys: [[0, {}], [.22, { al: 138, el: 156, sl: 6, b: 1 }], [.46, { al: 140, el: 166, sl: 6, lean: 19, tilt: 4, ar: 10, er: 0 }], [.66, { al: 140, el: 166, sl: 6, lean: 19, tilt: 4, ar: 10, er: 0 }], [.84, { al: 138, el: 156, sl: 6, b: 1 }], [1, {}]], breath: [[0, '吸'], [.24, '吐'], [.66, '吸'], [.84, '吐']], arrows: [[.24, .6, 'M150 -4C176 2 196 18 206 40']] },
    shoulder_roll: { name: '肩膀往後繞圈', view: 'f', box: UP, sec: 5, still: .3, tip: '肩膀往上、往後、再往下，慢慢畫圈。', keys: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { var a = i * Math.PI / 4; return [i / 8, { s: 3.5 + 7 * Math.sin(a - .8), ret: 2.4 * Math.cos(a), a: 8, b: .5 - .5 * Math.cos(a) }]; }), smooth: true, breath: [[0, '吸'], [.5, '吐']], arrows: [[0, 1, 'M60 100C46 92 46 72 62 68'], [0, 1, 'M180 100C194 92 194 72 178 68']] },
    forward_fold: { name: '往前彎，手垂下來', view: 's', box: [30, 2, 236, 382], sec: 10, still: .5, tip: '膝蓋微彎，身體慢慢往前彎，頭和手自然垂下。起來時慢一點。', keys: [[0, { b: 1 }], [.42, { lean: 82, tilt: 20, flat: 1, a: 84, e: 88, tr: 9, tl: 9, kr: -12, kl: -12 }], [.62, { lean: 82, tilt: 20, flat: 1, a: 84, e: 88, tr: 9, tl: 9, kr: -12, kl: -12 }], [1, { b: 1 }]], breath: [[0, '吐'], [.62, '吸']], arrows: [] },
    breathe: { name: '站著慢慢呼吸', view: 'f', box: FULL, sec: 8, still: .4, tip: '照你平常的做法做，跟著呼吸慢慢來。', keys: [[0, {}], [.45, { b: 1, s: 1, a: 10 }], [1, {}]], breath: [[0, '吸'], [.5, '吐']], arrows: [] },
    cheer: { name: '做完了', view: 'f', box: [0, -50, 240, 434], sec: 4, still: .4, tip: '', keys: [[0, { a: 150, e: 158, s: 5 }], [.5, { a: 160, e: 172, s: 8, b: 1 }], [1, { a: 150, e: 158, s: 5 }]], arrows: [] }
  };
  Object.keys(F.MOVES).forEach(function (k) { var M = F.MOVES[k]; [M, M.intro].forEach(function (x) { if (x) { x.P = x.keys.map(function (q) { return [q[0], Object.assign(pose(q[1]), { stool: q[1].stool || 0 })]; }); } }); });
  F.move = function (name) { return F.MOVES[name] || F.MOVES.breathe; };
  F.at = function (X, t, hard) { var P = X.P, i = 0; while (i < P.length - 2 && t >= P[i + 1][0]) i++; var a = P[i], b = P[i + 1], k = lim((t - a[0]) / (b[0] - a[0]), 0, 1); return hard ? (k < .5 ? a : b)[1] : blend(a[1], b[1], X.smooth ? k : .5 - .5 * Math.cos(Math.PI * k)); };

  /* 示範的時鐘：第幾秒是一輪裡的第幾成、吸還是吐、換邊了沒。平面圖和 3D 都用它，口白才會對得上 */
  F.clock = function (M, o) {
    o = o || {}; var lead = M.intro && o.total && o.total > M.intro.sec * 2 ? M.intro.sec : 0, span = o.total ? (o.total - lead) / (M.side ? 2 : 1) : M.sec, cyc = span / Math.max(1, Math.round(span / M.sec));
    return { lead: lead, at: function (sec) {
      if (sec < lead) return { intro: true, t: sec / lead, breath: '', half: 0, amount: 0 };
      var u = sec - lead, half = M.side && o.total && u >= span ? 1 : 0, t = lim((u / cyc) % 1, 0, .9999), w = '', at = 0, end = 1; (M.breath || []).forEach(function (b, i, L) { if (t >= b[0]) { w = b[1]; at = b[0]; end = L[i + 1] ? L[i + 1][0] : 1; } }); var k = w ? (t - at) / (end - at) : 0; return { intro: false, t: t, breath: w, half: half, amount: w === '吸' ? k : w === '吐' ? 1 - k : .5 };
    } };
  };

  /* 會動的示範：F.show('neck_side', { total:秒, label }) → { el, draw(第幾秒) → { breath, half } , still(), play(秒), stop() }
     total 給了，一輪的長短會調到剛好做完、剛好在一半換邊 */
  F.show = function (name, o) {
    o = o || {}; var M = F.move(name), pu = F.puppet({ view: M.view, box: M.box, label: o.label, cls: o.cls }), ar = M.arrows.map(function (a) { var g = ARROW(a[2]); g.style.opacity = 0; pu.over.append(g); return [a, g]; });
    var K = F.clock(M, o), lead = K.lead, raf = 0;
    var paint = function (t, X, second, hard) { pu.set(F.at(X, t, hard)); pu.flip(!!second); ar.forEach(function (a) { var A = a[0], on = X === M && t >= A[0] && t <= A[1]; a[1].style.opacity = on ? 1 : 0; }); };
    var R = { el: pu.el, move: M, side: !!M.side, draw: function (sec) {
      var k = K.at(sec), hard = F.calm(); paint(k.t, k.intro ? M.intro : M, k.half, hard); return k;
    }, still: function () { paint(M.still, M, false); return R; },
      /* 播一輪就停（選動作的小圖），看不見時不跑 */
      play: function (loops) { cancelAnimationFrame(raf); if (F.calm()) return; var n = (loops || 1) * Math.max(M.sec, 3) * 1000, t0 = performance.now(), last = 0, tick = function (now) { if (!pu.el.isConnected || document.hidden) { R.still(); return; } var e = now - t0; if (e >= n) { R.still(); return; } if (now - last > 30) { last = now; paint(((e / 1000 / M.sec) + M.still) % 1, M, false); } raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }, stop: function () { cancelAnimationFrame(raf); } };
    R.still(); return R;
  };

  /* ---------- 身體部位圖庫 ----------
     [代號, 叫法, 在正面 f 背面 b 或兩面 fb, 離中線多遠, 高度, 大小]；離中線大於 0 的左右各一個，代號前面加 l_ 或 r_。
     圖像照鏡子：正面背面都是「畫面左邊＝你的左邊」 */
  var SPOT = [['head', '頭', 'fb', 0, 33, 11], ['face', '臉和下巴', 'f', 0, 52, 10], ['neck_front', '脖子前側', 'f', 0, 76, 9], ['neck_back', '後頸', 'b', 0, 72, 10], ['shoulder_top', '肩膀上方', 'fb', 23.5, 81, 9.5], ['shoulder_front', '肩膀前側', 'f', 32, 98, 10], ['shoulder_back', '肩膀後側', 'b', 34, 99, 10], ['shoulder_blade', '肩胛內側', 'b', 11, 112, 10], ['chest', '胸口', 'f', 13, 115, 11], ['upper_arm', '上手臂', 'fb', 38, 126, 9], ['elbow', '手肘', 'fb', 41, 150, 8.5], ['forearm', '前臂', 'fb', 43, 176, 8], ['wrist', '手腕', 'fb', 44.5, 201, 7.5], ['hand', '手掌', 'fb', 46, 216, 9], ['belly', '肚子', 'f', 0, 160, 14], ['waist', '側腰', 'fb', 21, 152, 9], ['mid_back', '背部中間', 'b', 0, 136, 11], ['lower_back', '下背', 'b', 0, 172, 13], ['hip', '髖部', 'f', 21, 196, 12], ['buttock', '臀部', 'b', 15, 203, 13], ['thigh_front', '大腿前側', 'f', 16, 238, 13], ['thigh_back', '大腿後側', 'b', 16, 240, 13], ['knee', '膝蓋', 'f', 17, 280, 11], ['knee_back', '膝蓋後側', 'b', 17, 281, 11], ['shin', '小腿前側', 'f', 18, 317, 11], ['calf', '小腿後側', 'b', 18, 315, 12], ['ankle', '腳踝', 'fb', 18.5, 352, 9], ['foot', '腳掌', 'f', 20, 368, 9], ['heel', '腳跟', 'b', 18.5, 368, 9]];
  F.SPOTS = {}; SPOT.forEach(function (x) { (x[3] ? [['l_', '左', -1], ['r_', '右', 1]] : [['', '', 0]]).forEach(function (z) { F.SPOTS[z[0] + x[0]] = { id: z[0] + x[0], name: z[1] + x[1], on: x[2], x: C + z[2] * x[3], y: x[4], r: x[5] }; }); });
  var ALIAS = { neck: ['neck_front', 'neck_back'], shoulder: ['shoulder_top', 'shoulder_front', 'shoulder_back'], thigh: ['thigh_front', 'thigh_back'], lower_leg: ['shin', 'calf'], back: ['mid_back', 'lower_back'],
    /* 3D 的細分區（body3d/zones.js）在平面圖上落在哪一點：沒有 3D 的裝置退回平面圖時用 */
    chest_sc: ['chest'], chest_subclav: ['chest'], chest_upper: ['chest'], chest_minor: ['shoulder_front'], chest_mid: ['chest'], chest_lower: ['chest'], chest_sternal: ['chest'], chest_outer: ['chest'], delt_front: ['shoulder_front'], delt_groove: ['shoulder_front'], shoulder_ac: ['shoulder_top'], delt_side: ['shoulder_top'], delt_rear: ['shoulder_back'], shoulder_rear: ['shoulder_back'], armpit: ['chest'], arm_front: ['upper_arm'], arm_side: ['upper_arm'], arm_back: ['upper_arm'], trap_upper: ['shoulder_top'], neck_side: ['neck_front', 'neck_back'],
    scap_upper: ['shoulder_blade'], scap_supra: ['shoulder_back'], scap_spine: ['shoulder_back'], scap_infra: ['shoulder_back'], scap_medial_upper: ['shoulder_blade'], scap_medial_mid: ['shoulder_blade'], scap_medial_lower: ['shoulder_blade'], scap_lower: ['shoulder_blade'], scap_lateral: ['shoulder_back'], spine_neck: ['neck_back'], spine_ct: ['neck_back'], spine_t_upper: ['shoulder_blade'], spine_t_mid: ['mid_back'], spine_c_upper: ['neck_back'], spine_c_mid: ['mid_back'] };
  /* 設定的位置名 → 圖上的點。不寫左右就是兩邊都算；認不得回空的 */
  F.spots = function (v) { v = String(v || '').trim(); var m = /^([lr]_)?(.+)$/.exec(v); if (!m) return []; var out = []; (ALIAS[m[2]] || [m[2]]).forEach(function (b) { (m[1] ? [m[1], ''] : ['', 'l_', 'r_']).forEach(function (q) { if (F.SPOTS[q + b] && !out.includes(q + b)) out.push(q + b); }); }); return out; };
  F.AREAS = { all: [4, 4, 232, 376], neck: [54, 26, 132, 108], up: [44, 76, 152, 156], leg: [44, 178, 152, 202] };

  /* 人形圖：F.map({ mine:[有設定的點], onpick(點) }) → { el, view(v), area(a), mark({sel, level}), past({點:{n, max}}), pick } */
  F.map = function (o) {
    var tapped = null, again = function (e) { var t = performance.now(), y = tapped && t - tapped[2] < 400 && Math.hypot(e.clientX - tapped[0], e.clientY - tapped[1]) < 40; tapped = y ? [tapped[0], tapped[1], t] : [e.clientX, e.clientY, t]; return y; }; /* 拉近的動畫中，同一處連點只算第一下 */
    var V = {}, view = o.view || 'f', area = o.area || 'all', raf = 0, now = F.AREAS[area].slice(), sel = [], level = null, past = {};
    ['f', 'b'].forEach(function (v) {
      var pu = F.puppet({ view: v, box: F.AREAS.all, floor: true }), low = s('g', { class: 'fig-lay' }), hot = s('g', { class: 'fig-lay' }), pts = s('g'); pu.set(pose({})); V[v] = { pu: pu, low: low, hot: hot, pts: pts, by: {} };
      Object.keys(F.SPOTS).forEach(function (k) { var S = F.SPOTS[k]; if (!S.on.includes(v)) return; var mine = o.mine.includes(k), g = s('g', { class: 'fig-sp' + (mine ? ' fig-mine' : ''), 'data-spot': k, role: 'button', tabindex: mine ? 0 : -1, 'aria-label': o.nameOf ? o.nameOf(k) : S.name, 'aria-pressed': 'false' }, [s('circle', { cx: S.x, cy: S.y, r: S.r, class: 'fig-hit' }), s('circle', { cx: S.x, cy: S.y, r: 1.7, class: 'fig-dot' })]); g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.onpick(k); } }); pts.append(g); V[v].by[k] = g; });
      pu.over.append(low, hot, pts); pu.el.removeAttribute('aria-hidden'); pu.el.setAttribute('role', 'group'); pu.el.setAttribute('aria-label', v === 'f' ? '身體正面' : '身體背面'); pu.el.classList.add('fig-face');
      pu.el.addEventListener('click', function (e) { if (again(e)) return; var m = pu.el.getScreenCTM(); if (!m) return; var p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), best = null, far = Infinity; Object.keys(V[v].by).forEach(function (k) { var S = F.SPOTS[k], d = Math.hypot(p.x - S.x, p.y - S.y) * (o.mine.includes(k) ? .85 : 1); if (d < far) { far = d; best = k; } }); var on = e.target.closest && e.target.closest('path,ellipse,rect,circle'); /* 近看時點人的旁邊不硬湊到最近的點 */
        if (best && far < (area === 'all' || on ? 26 : F.SPOTS[best].r + 3)) o.onpick(best); else if (!on && area !== 'all' && o.onblank) o.onblank(); });
    });
    var el = h('div', { class: 'fig-map' }, h('div', { class: 'fig-card' }, V.f.pu.el, V.b.pu.el), h('span', { class: 'fig-lr fig-l', 'aria-hidden': 'true' }, '左'), h('span', { class: 'fig-lr fig-r', 'aria-hidden': 'true' }, '右'));
    var box = function (b) { ['f', 'b'].forEach(function (v) { V[v].pu.el.setAttribute('viewBox', b.map(n1).join(' ')); }); };
    var R = { el: el, now: function () { return { view: view, area: area }; }, view: function (v) { view = v; el.dataset.view = v; ['f', 'b'].forEach(function (x) { V[x].pu.el.toggleAttribute('inert', x !== v); V[x].pu.el.setAttribute('aria-hidden', String(x !== v)); Object.values(V[x].by).forEach(function (g) { g.setAttribute('tabindex', x === v && g.classList.contains('fig-mine') ? 0 : -1); }); }); },
      area: function (a) { area = a; el.dataset.area = a; var from = now.slice(), to = F.AREAS[a], t0 = performance.now(); cancelAnimationFrame(raf); if (F.calm() || !el.isConnected) { now = to.slice(); box(now); return; } var step = function (t) { var k = lim((t - t0) / 420, 0, 1), q = 1 - Math.pow(1 - k, 3); now = from.map(function (x, i) { return mix(x, to[i], q); }); box(now); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); },
      /* 選到的地方：level 是 0 到 1 的強度，null 表示還沒選 */
      mark: function (m) { if (m.sel) sel = m.sel; if (m.level !== undefined) level = m.level; ['f', 'b'].forEach(function (v) { var X = V[v]; X.hot.textContent = ''; Object.keys(X.by).forEach(function (k) { X.by[k].setAttribute('aria-pressed', String(sel.includes(k))); }); sel.forEach(function (k) { var S = F.SPOTS[k]; if (!S.on.includes(v)) return; var q = level === null ? .3 : level, g = s('g', { class: 'fig-hot', style: 'transform-origin:' + S.x + 'px ' + S.y + 'px' }, [s('circle', { cx: S.x, cy: S.y, r: n1(S.r * .75 + 13 * q), fill: 'url(#fig-glow)', opacity: n1(10 * (.5 + .5 * q)) / 10 }), s('circle', { cx: S.x, cy: S.y, r: n1(S.r * .55 + 8 * q), class: 'fig-rim' })]); X.hot.append(g); }); }); },
      past: function (P) { past = P; ['f', 'b'].forEach(function (v) { V[v].low.textContent = ''; Object.keys(past).forEach(function (k) { var S = F.SPOTS[k]; if (S && S.on.includes(v)) V[v].low.append(s('circle', { cx: S.x, cy: S.y, r: n1(S.r * .8 + Math.min(4, past[k].n) * 1.6), fill: 'url(#fig-past)', opacity: n1(10 * (.35 + .65 * past[k].max)) / 10, 'data-past': k })); }); }); } };
    R.view(view); box(now); el.dataset.area = area; return R;
  };
  /* 某個點屬於哪個近看範圍、該看哪一面 */
  F.areaOf = function (k) { var S = F.SPOTS[k]; return S.y > 190 && !/hand|wrist/.test(k) ? 'leg' : /upper_arm|elbow|forearm|wrist|hand|belly|waist|lower_back|mid_back/.test(k) ? 'up' : 'neck'; };

  /* ---------- 感覺的小圖示：從字面認常見的說法，認不得用中性的 ---------- */
  var FEEL = [[/隱隱|悶痛/, 'dull'], [/抽|跳/, 'throb'], [/麻/, 'numb'], [/刺|針/, 'prick'], [/卡|僵|硬/, 'stuck'], [/緊|繃/, 'tight'], [/痠/, 'ache'], [/酸/, 'sour'], [/悶|重|沉/, 'heavy'], [/脹|腫/, 'swell'], [/熱|燙|灼|燒/, 'burn'], [/沒力|無力|軟/, 'weak']];
  var ICON = { dull: '<circle class="fig-i1 fig-soft" cx="20" cy="20" r="13"/><circle class="fig-i2 fig-soft" cx="20" cy="20" r="8.5"/><circle class="fig-solid" cx="20" cy="20" r="3.6"/>',
    throb: '<path opacity=".3" d="M4 21H12L15.5 13L20.5 30L25 9L28 21H36"/><path class="fig-beat" pathLength="100" d="M4 21H12L15.5 13L20.5 30L25 9L28 21H36"/>', numb: [[9, 12], [17, 8], [26, 10], [32, 17], [12, 21], [20.5, 18], [28, 25], [8, 29], [17, 30], [24.5, 33]].map(function (p, i) { return '<circle class="fig-solid fig-tw" style="animation-delay:' + (i * 137 % 900 - 900) + 'ms" cx="' + p[0] + '" cy="' + p[1] + '" r="2"/>'; }).join(''),
    prick: '<g class="fig-jab"><path d="M20 4V13M20 27V36M4 20H13M27 20H36M8.7 8.7L14.6 14.6M25.4 25.4L31.3 31.3M31.3 8.7L25.4 14.6M14.6 25.4L8.7 31.3"/></g><circle class="fig-solid" cx="20" cy="20" r="2.6"/>',
    stuck: '<path class="fig-jamb fig-fill" d="M5 13H17V18H21V13H22V27H5Z"/><path class="fig-jam fig-fill" d="M35 13H24V20H20V27H35Z"/>', tight: '<g class="fig-sqa"><path d="M7 8C14 14 14 26 7 32"/><path d="M3.5 20H9"/></g><g class="fig-sqb"><path d="M33 8C26 14 26 26 33 32"/><path d="M36.5 20H31"/></g><ellipse class="fig-solid fig-sqm" cx="20" cy="20" rx="5" ry="9"/>',
    ache: '<path class="fig-w1a" d="M4 14C9 8 13 8 18 14S28 20 36 13"/><path class="fig-w2a" d="M4 22C9 16 13 16 18 22S28 28 36 21"/><path class="fig-w3a" d="M4 30C9 24 13 24 18 30S28 36 36 29"/>', sour: '<path d="M7 31C12 34 28 34 33 31"/><circle class="fig-bub fig-solid" cx="13" cy="25" r="2.6"/><circle class="fig-bub fig-solid" style="animation-delay:-.7s" cx="20.5" cy="25" r="3.4"/><circle class="fig-bub fig-solid" style="animation-delay:-1.3s" cx="28" cy="25" r="2.2"/>',
    heavy: '<path class="fig-press fig-fill" d="M9 9H31L34 21H6Z"/><path d="M6 32C13 28.5 27 28.5 34 32"/>', swell: '<circle class="fig-puff fig-fill" cx="20" cy="20" r="8"/><path d="M20 4V7M20 33V36M4 20H7M33 20H36"/>', burn: '<path class="fig-lick fig-fill" d="M20 5C22 12 30 15 30 24A10 10 0 0 1 10 24C10 19 13.5 17.5 14.5 13C17 14 18 16 18 18C20 15 21 10 20 5Z"/>', weak: '<path class="fig-sag" d="M8 9C16 9 27 10 28 18C28.5 24 28.5 28 28 33"/><circle class="fig-solid fig-sag" cx="28" cy="33.5" r="2.8"/>',
    plain: '<circle cx="20" cy="20" r="12"/><circle class="fig-solid fig-i2" cx="20" cy="20" r="3.5"/>', pen: '<path d="M9 31L11 24L26 9L31 14L16 29ZM23 12L28 17"/>' };
  F.feelKey = function (name) { var x = FEEL.find(function (f) { return f[0].test(name || ''); }); return x ? x[1] : 'plain'; };
  F.icon = function (key) { var e = s('svg', { viewBox: '0 0 40 40', class: 'fig-ic', 'aria-hidden': 'true', 'data-feel': key }); e.innerHTML = ICON[key] || ICON.plain; return e; };
})(LIFE.h);
