/* 身體感覺（第 4 步，4-1 改成人形圖，4-2 換成可以轉的 3D 身體）：在圖上點哪裡 → 點什麼感覺 → 拖多強 → 記下。一次選兩種感覺就寫兩列。
   選項與「哪個選項在圖上的哪裡」都從設定讀（body.part、body.part_spot、body.feeling）；3D 在 fig3d.js 與 body3d/，沒有 WebGL 或載不到時用 fig.js 的平面圖 */
'use strict';
(function (h) {
  var DRAFT = null, G = LIFE.log, F = LIFE.fig, OWN = '\u0000own', DAYS = 7;
  /* 強度的白話，照範圍的比例分 */
  var WORDS = [[0, '沒有感覺'], [.2, '一點點'], [.4, '有感覺，不礙事'], [.6, '會分心'], [.8, '很不舒服'], [1, '非常強烈']];
  var word = function (k) { return WORDS.find(function (x) { return k <= x[0] + .001; })[1]; };
  /* 設定裡的部位，raw 是它在圖上的位置名（body.part_spot）；平面圖與 3D 各自把位置名換成自己的點 */
  var parts = function () { var S = LIFE.cfgList('body.part_spot'); return LIFE.cfgList('body.part').map(function (p) { var s = S.find(function (x) { return x.code === p.code; }); return { code: p.code, name: p.value, raw: s ? s.value : '' }; }); };
  /* 圖的兩種語言：D2 平面圖（fig.js 的點）、D3 立體（body3d/zones.js 的分區）。at 位置名 → 圖上哪幾點；name 某一點叫什麼；find 名稱 → 位置名 */
  var D2 = { at: F.spots, name: function (k) { return F.SPOTS[k].name; }, find: function (n) { return Object.keys(F.SPOTS).find(function (k) { return F.SPOTS[k].name === n; }) || (Z && (Z.ZONES.find(function (z) { return z.name === n; }) || {}).id) || ''; } }, Z = null;
  var D3 = function (m) { return { at: m.zonesOf, name: function (k) { return m.BY[k].name; }, find: function (n) { var z = m.ZONES.find(function (x) { return x.name === n; }); return z ? z.id : D2.find(n); } }; };
  /* 一筆紀錄在圖上的位置名：先看代號，再看名字（自己寫的、圖上點的） */
  var rawOf = function (r, P, D) { var p = P.find(function (x) { return x.code === r.body_part_code; }) || P.find(function (x) { return x.name === r.body_part; }); return p ? p.raw : D.find(r.body_part); };

  var slider = function (a, b, v, onchange) {
    var set = v !== null && v !== undefined, num = h('b'), say = h('small'), i = h('input', { type: 'range', min: a, max: b, step: 1, 'aria-label': '強度' }), box = h('div', { class: 'fig-rg' }, i); i.value = set ? v : a;
    var draw = function () { var n = Number(i.value), k = (n - a) / (b - a); box.style.setProperty('--v', set ? k : 0); box.classList.toggle('fig-un', !set); num.textContent = set ? String(n) : '—'; say.textContent = set ? word(k) : '拖拉看有多強'; i.setAttribute('aria-valuetext', set ? n + '，' + word(k) : '還沒選'); }, last = i.value;
    var touch = function () { if (set && last === i.value) return; if (set) LIFE.buzz(8); set = true; last = i.value; draw(); onchange((Number(i.value) - a) / (b - a)); };
    i.addEventListener('input', touch); i.addEventListener('click', touch); i.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') touch(); }); draw();
    return { el: h('div', { class: 'fig-lv' }, h('output', null, num, say), box), get: function () { return set ? Number(i.value) : null; } };
  };

  var sheet = function (r) {
    var a = LIFE.cfg('body.intensity_min'), b = LIFE.cfg('body.intensity_max'); if (a === null || b === null || b <= a) { LIFE.sheet({ title: '身體感覺', body: G.noList('強度範圍') }); return; }
    var P = parts(), D = D2, rows = [], pick = null, map = null, lv = null, solid = null, spotsOf = function (x) { return D.at(rawOf(x, P, D)); }, off = P.filter(function (p) { return !D2.at(p.raw).length; });
    /* 上次放大時面板被瀏覽器關掉、還沒存的，同一筆重開時接回 */
    var kept = DRAFT && DRAFT.id === (r ? r.id : null) ? DRAFT : null; DRAFT = null;
    /* 瀏覽器限制 dialog 的 cancel 能攔幾次，所以放大時另開一個 CloseWatcher 接走返回與 Esc；沒有 CloseWatcher 的瀏覽器才靠下面的 stepBack */
    var watch = null, freed = null, meant = false, forced = false, zoomed = function () { return !!(map && !pic0.hidden && (map.is3d ? map.now().near : map.near && map.near())); };
    var hold = function (y) {
      if (!y || shut || pic0.hidden) { var w = watch; watch = null; if (w) w.destroy(); return; }
      if (watch || !window.CloseWatcher) return; try { watch = new window.CloseWatcher(); } catch (e) { return; }
      watch.onclose = function (e) { watch = null; freed = e.timeStamp; if (zoomed()) map.free(); };
    };
    /* ---- 哪裡 ---- */
    var where = h('b'), term = h('small'), place = h('div', { class: 'fig3-nm', 'aria-live': 'polite' }, where, term), hist = LIFE.btn('', function () { past(); }, 's fig-hist'), own = LIFE.text({ label: '自己寫部位', placeholder: '寫下部位' });
    /* 選到的是分區表裡的哪一塊；畫面上的主標用白話，術語（紀錄用的名稱）放小字。設定裡自己取的名稱照原樣當主標 */
    var zone = function (x) { var m = solid || Z || LIFE.fig3.mod; return !m || !x || x.own ? null : m.BY[x.zid] || m.BY[x.raw] || null; }, title = function (x) { var z = zone(x); return !x ? { main: '', sub: '' } : !z || !z.term ? { main: x.name, sub: '' } : x.name === z.name ? { main: z.say, sub: z.term } : { main: x.name, sub: z.say }; };
    var words = null, name = function () { var t = title(pick); where.textContent = pick ? t.main || '自己寫' : '點一下不舒服的地方'; where.className = pick ? '' : 'fig-no'; term.textContent = t.sub; term.hidden = !t.sub; bar.classList.toggle('fig3-step', !!(solid && !pic0.hidden && pick && D.at(pick.raw).length)); };
    var choose = function (x, quiet) { pick = x; name(); words.set(x.code || (x.own ? OWN : null)); own.el.hidden = !x.own; if (!quiet) LIFE.buzz(12); if (map) map.mark({ sel: D.at(x.raw), lead: x.key }); count(); };
    /* 圖上某一點 → 要記的部位。3D 分得細，只有設定裡剛好是同一塊的才用它的代號，不然記名稱 */
    var from = function (k) { var p = P.find(function (x) { return solid ? same(x, k, solid) : D.at(x.raw).includes(k); }); return Object.assign(p ? { code: p.code, name: p.name, raw: p.raw } : { code: null, name: D.name(k), raw: k }, { key: k, zid: solid ? k : null }); };
    var same = function (p, k, m0) { var m = /^([lr]_)?(.+)$/.exec(p.raw || ''); return !!m && m0.BY[k].base === m[2] && (!m[1] || k.indexOf(m[1]) === 0); };
    own.el.addEventListener('input', function () { if (pick && pick.own) { pick.name = own.get() || ''; name(); } }); own.el.hidden = true;
    /* 圖上牌子的字：選的是涵蓋好幾塊的舊部位，就寫那個名稱，和下面一樣 */
    var label = function (k) { return title(pick && !pick.key && !pick.zid && D.at(pick.raw).includes(k) ? pick : from(k)).main; };
    /* 用文字選：部位少就一排；設定加細以後（或有 3D 時）分左右、分一帶列出來，舊的說法放最後。沒有 3D 也一樣分 */
    var tap = function (v) { if (v === OWN) { own.el.hidden = false; choose({ code: null, name: own.get() || '', raw: '', own: true }, true); own.el.focus(); return; } var p = P.find(function (x) { return x.code === v; }); if (p) choose({ code: p.code, name: p.name, raw: p.raw }, true); };
    var few = function () { var c = LIFE.chips({ label: '部位', value: null, options: P.map(function (p) { return { value: p.code, label: p.name }; }).concat([{ value: OWN, label: '自己寫' }]), onchange: tap }); return { el: c.el || c, set: function (v) { c.set(v); } }; };
    var many = function (m) {
      var side = map && map.is3d ? map.now().side : LIFE.keep('body-side') || 'R', body = h('div'), seg = LIFE.seg({ label: '哪一邊', value: side, options: [{ value: 'R', label: '右' }, { value: 'L', label: '左' }], onchange: function (v) { side = v; draw(); } });
      var one = function (main, sub, on, fn) { return h('button', { type: 'button', class: 'fig3-w', 'aria-pressed': String(!!on), onclick: fn }, h('b', null, main), sub ? h('small', null, sub) : null); }, group = function (t, L) { return h('div', { class: 'fig3-g', role: 'group', 'aria-label': t }, h('span', null, t), h('div', null, L)); };
      var take = function (z) { var x; if (solid) { x = from(z.id); choose(x, true); if (map) map.look(z.id); return; } var p = P.find(function (y) { return same(y, z.id, m); }); choose(p ? { code: p.code, name: p.name, raw: p.raw, zid: z.id } : { code: null, name: z.name, raw: z.id, zid: z.id }, true); };
      var draw = function () {
        var now = zone(pick), code = pick && !now ? pick.code : null, rest = P.filter(function (p) { return !m.ZONES.some(function (z) { return same(p, z.id, m); }); });
        LIFE.fill(body, m.AREAS.map(function (A) { var L = m.ZONES.filter(function (z) { return z.area === A[0] && (!z.side || (z.side > 0) === (side === 'L')); }); return L.length ? group(A[1], L.map(function (z) { return one(z.talk, z.term && z.term.replace(/^[左右]/, ''), now && now.id === z.id, function () { take(z); }); })) : null; }).concat([group('其他', rest.map(function (p) { return one(p.name, '', code === p.code, function () { tap(p.code); }); }).concat([one('自己寫', '', pick && pick.own, function () { tap(OWN); })]))]));
      };
      draw(); return { el: h('div', { class: 'fig3-list' }, seg, body), set: function () { var z = zone(pick); if (z && z.side) { side = z.side > 0 ? 'L' : 'R'; seg.set(side); } draw(); } };
    };
    var fine = function () { return solid || (Z && P.some(function (p) { return Z.ZONES.some(function (z) { return z.fine && same(p, z.id, Z); }); }) ? Z : null); };
    var pad = h('div'), text = h('div', { class: 'fig-words', hidden: true }, h('p', { class: 'm mt0' }, off.length && P.length > off.length ? '圖上沒有的部位也在這裡。' : '用文字選部位。'), pad, h('div', { style: 'height:8px' }), own), pic0 = h('div', { class: 'fig3-pane' }), relist = function () { var m = fine(); words = m ? many(m) : few(); LIFE.fill(pad, words.el); };
    var swap = LIFE.btn('用文字選', function () { show(text.hidden); }, 's'), show = function (y) { text.hidden = !y; pic0.hidden = y; swap.textContent = y ? '看圖選' : '用文字選'; seat(); name(); hold(!y && zoomed()); };
    /* 「7 天幾筆」：看 3D 圖時放圖的上緣，名稱那一行才放得下 */
    var seat = function () { var on = !!(solid && !pic0.hidden); hist.classList.toggle('fig3-hist', on); if (on) map.el.append(hist); else swap.before(hist); };
    /* 名稱左右滑、或按兩邊的箭頭，換到隔壁那一塊 */
    var hop = function (d) { var k = map && map.next && map.next(d); if (!k) return; var x = from(k); choose(x); map.look(k); }, arrow = function (d, l) { var b = h('button', { type: 'button', class: 'fig3-hop', 'aria-label': l, onclick: function () { hop(d); } }); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (d < 0 ? 'M14.5 6L8.5 12L14.5 18' : 'M9.5 6L15.5 12L9.5 18') + '"/></svg>'; return b; }, bar = h('div', { class: 'fig3-where' }, arrow(-1, '往左邊一塊'), place, arrow(1, '往右邊一塊')), x0 = null;
    bar.addEventListener('pointerdown', function (e) { x0 = e.clientX; }); bar.addEventListener('pointerup', function (e) { if (x0 !== null && Math.abs(e.clientX - x0) > 30) hop(e.clientX > x0 ? -1 : 1); x0 = null; }); bar.addEventListener('pointercancel', function () { x0 = null; });
    /* 打開時看哪裡：改舊的就看那個部位，不然看常記的那一帶 */
    var first = r ? rawOf(r, P, D2) : '';
    var flat = function () {
      solid = null; D = D2; relist(); var mine = []; P.forEach(function (p) { mine = mine.concat(D.at(p.raw)); });
      var homes = mine.length ? mine : F.spots('shoulder_front'), f1 = D.at(first), seen = f1.length ? f1 : homes, area = seen.every(function (k) { return F.areaOf(k) === F.areaOf(seen[0]); }) && (mine.length || f1.length) ? F.areaOf(seen[0]) : 'all', fronts = seen.filter(function (k) { return F.SPOTS[k].on.includes('f'); }).length, backs = seen.filter(function (k) { return F.SPOTS[k].on.includes('b'); }).length;
      map = F.map({ mine: mine, view: backs > fronts ? 'b' : 'f', area: area, nameOf: label, onpick: function (k) { var x = from(k); choose(x); if (map.now().area === 'all') go(F.areaOf(k)); near(true); }, onblank: function () { map.free(true); } });
      var zoom = [['all', '全身'], ['neck', '肩頸'], ['up', '上身'], ['leg', '下身']].map(function (z) { return h('button', { type: 'button', 'data-area': z[0], onclick: function () { go(z[0]); } }, z[1]); }), turn = h('span'), close = false, near = function (y) { close = y; map.el.classList.toggle('fig3-near', y); hold(y); }, go = function (x) { near(false); map.area(x); zoom.forEach(function (z) { z.setAttribute('aria-pressed', String(z.dataset.area === x)); }); }, side = function (v) { map.view(v); turn.textContent = v === 'f' ? '看背面' : '看正面'; };
      /* 退回全身；選到的那一塊只畫在另一面時順便翻過去 */
      map.near = function () { return close; };
      map.free = function (any) { if (!close && !any) return false; go('all'); var K = pick ? D.at(pick.raw) : [], v = map.now().view; if (K.length && !K.some(function (k) { return F.SPOTS[k].on.includes(v); })) side(v === 'f' ? 'b' : 'f'); return true; };
      zoom.forEach(function (z) { z.setAttribute('aria-pressed', String(z.dataset.area === area)); }); side(map.now().view);
      map.el.append(h('div', { class: 'fig-rail fig-z', role: 'group', 'aria-label': '看哪一段' }, zoom), h('div', { class: 'fig-rail fig-t' }, h('button', { type: 'button', class: 'fig-turn', onclick: function () { side(map.now().view === 'f' ? 'b' : 'f'); } }, turnIcon(), turn)), h('button', { type: 'button', class: 'fig3-free', onclick: function () { map.free(true); } }, '看全身')); settle();
    };
    var full = function (m) {
      solid = m; Z = Z || m; D = D3(m); var k0 = D.at(first), last = LIFE.keep('body-side'); map = m.map({ side: k0[0] ? (k0[0].charAt(0) === 'l' ? 'L' : 'R') : last || 'R', nameOf: label, onpick: function (k) { choose(from(k)); map.look(k); }, onnear: function (y) { hold(y); }, onlost: function () { map.stop(); hold(false); flat(); } }); relist(); settle(); if (k0[0]) map.look(k0[0]);
    };
    /* 換圖時把已經選的、強度、最近七天都接過去 */
    var settle = function () { LIFE.fill(pic0, map.el); seat(); if (pick) choose(pick, true); else name(); map.mark({ level: lv }); trace(); };
    /* ---- 最近七天 ---- */
    var trace = function () { var by = {}; rows.forEach(function (x) { spotsOf(x).forEach(function (k) { by[k] = by[k] || { n: 0, max: 0 }; by[k].n++; by[k].max = Math.max(by[k].max, (x.intensity - a) / (b - a)); }); }); if (map) map.past(by); count(); };
    var here = function () { var S = pick ? D.at(pick.raw) : []; return S.length ? rows.filter(function (x) { return spotsOf(x).some(function (k) { return S.includes(k); }); }) : pick && pick.name ? rows.filter(function (x) { return x.body_part === pick.name; }) : rows; };
    var count = function () { var n = here().length; hist.hidden = !n; hist.textContent = DAYS + ' 天 ' + n + ' 筆'; hist.setAttribute('aria-label', (pick && pick.name ? title(pick).main : '全部') + '最近 ' + DAYS + ' 天記過 ' + n + ' 筆，看是哪幾筆'); }; hist.hidden = true;
    /* ---- 什麼感覺 ---- */
    var L = LIFE.cfgList('body.feeling'), known = r && L.find(function (x) { return x.code === r.feeling_code && x.value === r.feeling; }), feel = kept ? kept.feel : r ? [known ? known.code : OWN] : [], other = LIFE.text({ label: '自己寫感覺', placeholder: '寫下感覺', value: kept ? kept.other : r && !known ? r.feeling : '' });
    var fes = L.map(function (x) { return [x.code, x.value, F.feelKey(x.value)]; }).concat([[OWN, '自己寫', 'pen']]).map(function (x) { return h('button', { type: 'button', class: 'fig-fe', 'data-code': x[0] === OWN ? 'own' : x[0], onclick: function () { feel = r ? [x[0]] : feel.includes(x[0]) ? feel.filter(function (y) { return y !== x[0]; }) : feel.concat([x[0]]); LIFE.buzz(12); drawFeel(); if (x[0] === OWN && feel.includes(OWN)) other.el.focus(); } }, F.icon(x[2]), h('span', null, x[1])); });
    var drawFeel = function () { fes.forEach(function (e) { e.setAttribute('aria-pressed', String(feel.includes(e.dataset.code === 'own' ? OWN : e.dataset.code))); }); other.el.hidden = !feel.includes(OWN); }; drawFeel();
    var deg = slider(a, b, kept ? kept.v : r ? r.intensity : null, function (k) { lv = k; if (map) map.mark({ level: k }); });
    /* ---- 收在下面的：時刻、照片、備註 ---- */
    var when = LIFE.when(r ? { value: new Date(r.occurred_at) } : { label: '時刻' }), note = LIFE.text({ label: '備註', placeholder: '可以不寫', value: kept ? kept.note : r && r.note }), pic = LIFE.photo.picker(), more = h('details', { class: 'fig-more', open: !!(r && r.note) }, h('summary', null, LIFE.icon('chev'), '時刻、照片、備註'), LIFE.field('什麼時候', when), LIFE.field(r ? '加照片' : '照片', pic), LIFE.field('備註', note));
    more.addEventListener('toggle', function () { if (more.open) more.scrollIntoView({ block: 'start', behavior: F.calm() ? 'auto' : 'smooth' }); });
    var s = LIFE.sheet({ title: r ? '更正：身體感覺' : '身體感覺', wide: true, body: h('div', { class: 'fig-body' }, h('div', { class: 'fig3-hold' }, pic0, text), h('div', { class: 'fig-side' }, h('div', { class: 'fig-at' }, bar, hist, swap), h('div', { class: 'fig-fes', role: 'group', 'aria-label': r ? '感覺' : '感覺，可以選好幾個' }, fes), other, deg, more)),
      foot: [LIFE.btn(r ? '存更正' : '記下', function () { save(); }, 'p')], onclose: function () { if (!meant && (zoomed() || forced)) DRAFT = { id: r ? r.id : null, pick: pick, feel: feel, v: deg.get(), other: other.get(), note: note.get() }; shut = true; hold(false); if (map && map.stop) map.stop(); } }), shut = false;
    /* 返回手勢、Esc、點面板外面：正放大看某一塊就先退回自由視角，再一次才關面板 */
    var stepBack = function (e) { var just = e.type === 'cancel' && freed !== null && e.timeStamp - freed < 50; if (e.target === s.el && just && !e.cancelable) forced = true; if (e.target !== s.el || (e.type === 'cancel' && !e.cancelable) || !(just || zoomed() && map.free())) return; e.preventDefault(); e.stopImmediatePropagation(); };
    ['cancel', 'click'].forEach(function (k) { s.el.addEventListener(k, stepBack, true); }); s.el.querySelector('header .ic').addEventListener('click', function () { meant = true; }, true); /* 按叉叉是真的不要了 */
    var past = function () { var l = here(), q = LIFE.sheet({ title: (pick && pick.name ? title(pick).main : '身體感覺') + '，最近 ' + DAYS + ' 天', sub: '一共 ' + l.length + ' 筆', body: l.map(function (x) { return LIFE.row({ dot: 'r', name: x.body_part + ' ' + x.feeling, sub: G.stamp(x.occurred_at) + (x.note ? '・' + x.note : ''), right: '強度 ' + x.intensity, pending: x._pending, onclick: function () { q.close(); meant = true; s.close(); G.open('body_feelings', x); } }); }) }); };
    /* 有 3D 就等它載好（通常一秒內），載不到或沒有 WebGL 就用平面圖 */
    var begin = function () {
      if (r) { var code = P.find(function (p) { return p.code === r.body_part_code && p.name === r.body_part; }), drawn = !code && !!first && r.body_part_code === null; lv = (r.intensity - a) / (b - a); pick = code ? { code: code.code, name: code.name, raw: code.raw } : { code: null, name: r.body_part, raw: first, own: !drawn }; own.set(code || drawn ? '' : r.body_part); }
      if (kept) { lv = kept.v === null ? null : (kept.v - a) / (b - a); pick = kept.pick && Object.assign({}, kept.pick, { key: undefined }); if (pick && pick.own) own.set(pick.name); if (pick) LIFE.toast('接回剛才還沒存的'); }
    };
    begin(); relist(); if (pick) choose(pick, true); else name(); var none = r ? !D2.at(first).length && !/^([lr]_)?[a-z_]+$/.test(first) : P.length && off.length === P.length;
    LIFE.fig3.again(); if (LIFE.fig3.can()) { LIFE.fill(pic0, h('div', { class: 'fig3-map fig3-wait' }, h('span', null, '準備中'))); LIFE.fig3.ready().then(function (m) { if (shut) return; if (m) full(m); else flat(); if (none && r) show(true); }); } else flat();
    if (none) show(true);
    if (!Z) LIFE.fig3.zones().then(function (m) { Z = m; if (shut || !m || solid) return; if (r && !first) { first = rawOf(r, P, D2); if (first) { pick.raw = first; pick.own = false; own.set(''); own.el.hidden = true; if (map) { flat(); show(false); } } } if (map && !solid) { relist(); if (pick) choose(pick, true); else name(); } trace(); });
    LIFE.store.read('body_feelings', { from: LIFE.addDays(LIFE.date(), 1 - DAYS) }).then(function (d) {
      rows = d.body_feelings.filter(function (x) { return x.local_date >= LIFE.addDays(LIFE.date(), 1 - DAYS) && x.local_date <= LIFE.date(); }).sort(function (x, y) { return Date.parse(y.occurred_at) - Date.parse(x.occurred_at); });
      if (!r && !pick && solid && !LIFE.keep('body-side')) { var L = 0, R = 0; rows.forEach(function (x) { spotsOf(x).forEach(function (k) { if (k.indexOf('l_') === 0) L++; else if (k.indexOf('r_') === 0) R++; }); }); if (L > R) map.side('L'); } trace();
    }).catch(function (e) { console.warn(e); }); /* 讀不到就不畫，照樣能記 */

    var save = function () {
      var shots = [], row = LIFE.save(function () {
        shots = pic.get(); if (!pick) throw new Error('還沒選部位'); if (!pick.name) throw new Error('自己寫的部位還沒填'); if (!feel.length) throw new Error('還沒選感覺');
        var list = feel.map(function (k) { if (k !== OWN) return { code: k, name: L.find(function (x) { return x.code === k; }).value }; var t = other.get(); if (!t) throw new Error('自己寫的感覺還沒填'); return { code: null, name: t }; }), v = deg.get(), t = when.get(); if (v === null) throw new Error('還沒選多強');
        var out = list.map(function (f) { return { body_part_code: pick.code, body_part: pick.name, feeling_code: f.code, feeling: f.name, intensity: v, note: note.get() }; });
        if (r) meant = true; if (r) return LIFE.store.correct('body_feelings', r.id, Object.assign(out[0], t.getTime() !== Date.parse(r.occurred_at) ? { occurred_at: t } : {}));
        out = out.map(function (x) { return LIFE.store.add('body_feelings', Object.assign(x, { occurred_at: t })); }); meant = true; return Object.assign(out[0], { _all: out });
      }, { say: r ? '改好了' : '記下了：' + title(pick).main, sheet: s, undo: r ? null : function (x) { G.drop('body_feelings', x._all); } });
      if (!row) { meant = false; return; } if (shots.length) LIFE.photo.attach('body_feelings', row, shots); if (pick.key && /^[lr]_/.test(pick.key)) LIFE.keep('body-side', pick.key.charAt(0) === 'l' ? 'L' : 'R'); G.tell(); if (!r) relax();
    };
  };
  var turnIcon = function () { var e = LIFE.icon('back'); e.innerHTML = '<path d="M4 12c0-3 3.6-5 8-5s8 2 8 5-3.6 5-8 5M12 17l3-3M12 17l3 3"/>'; return e; };
  /* 記完順勢接到伸展：放在那句「記下了」旁邊，不多跳一個畫面 */
  var relax = function () {
    var t = document.getElementById('toast'), v = LIFE.fig3.show('shoulder_drop', { cls: 'fig-tiny' }); t.classList.add('fig-say'); t.prepend(v.el); v.play(2);
    t.append(h('button', { type: 'button', class: 'fig-go', onclick: function () { if (t.hidePopover && t.matches(':popover-open')) t.hidePopover(); t.hidden = true; LIFE.open('stretch'); } }, '跟著放鬆一下'));
    var w = new MutationObserver(function () { if (!v.el.isConnected || t.hidden) { t.classList.remove('fig-say'); w.disconnect(); } }); w.observe(t, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  };
  G.kind('body_feelings', { cat: 'body', dot: 'r', label: '身體感覺', name: function (r) { return r.body_part + ' ' + r.feeling; }, sub: function (r) { return r.note || ''; }, right: function (r) { return '強度 ' + r.intensity; }, more: function (r) { return [['部位', r.body_part], ['感覺', r.feeling], ['強度', r.intensity + '（最強 ' + (LIFE.cfg('body.intensity_max') || 10) + '）']]; }, edit: sheet });
  LIFE.entry({ id: 'body', name: '身體感覺', icon: 'body', order: 40, open: function () { sheet(); } });
})(LIFE.h);
