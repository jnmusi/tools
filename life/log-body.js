/* 身體感覺（第 4 步，4-1 改成人形圖）：在圖上點哪裡 → 點什麼感覺 → 拖多強 → 記下。一次選兩種感覺就寫兩列。
   選項與「哪個選項在圖上的哪裡」都從設定讀（body.part、body.part_spot、body.feeling）；圖與樣式在 fig.js、fig.css */
'use strict';
(function (h) {
  var G = LIFE.log, F = LIFE.fig, OWN = '\u0000own', DAYS = 7;
  /* 強度的白話，照範圍的比例分 */
  var WORDS = [[0, '沒有感覺'], [.2, '一點點'], [.4, '有感覺，不礙事'], [.6, '會分心'], [.8, '很不舒服'], [1, '非常強烈']];
  var word = function (k) { return WORDS.find(function (x) { return k <= x[0] + .001; })[1]; };
  /* 設定裡的部位，加上它在圖上的點 */
  var parts = function () { var S = LIFE.cfgList('body.part_spot'); return LIFE.cfgList('body.part').map(function (p) { var s = S.find(function (x) { return x.code === p.code; }); return { code: p.code, name: p.value, spots: s ? F.spots(s.value) : [] }; }); };
  /* 一筆紀錄落在圖上哪裡：先看代號，再看名字（自己寫的、圖上點的） */
  var spotsOf = function (r, P) { var p = P.find(function (x) { return x.code === r.body_part_code; }) || P.find(function (x) { return x.name === r.body_part; }); if (p) return p.spots; return Object.keys(F.SPOTS).filter(function (k) { return F.SPOTS[k].name === r.body_part; }); };

  var slider = function (a, b, v, onchange) {
    var set = v !== null && v !== undefined, num = h('b'), say = h('small'), i = h('input', { type: 'range', min: a, max: b, step: 1, 'aria-label': '強度' }), box = h('div', { class: 'fig-rg' }, i); i.value = set ? v : a;
    var draw = function () { var n = Number(i.value), k = (n - a) / (b - a); box.style.setProperty('--v', set ? k : 0); box.classList.toggle('fig-un', !set); num.textContent = set ? String(n) : '—'; say.textContent = set ? word(k) : '拖拉看有多強'; i.setAttribute('aria-valuetext', set ? n + '，' + word(k) : '還沒選'); }, last = i.value;
    var touch = function () { if (set && last === i.value) return; if (set) LIFE.buzz(8); set = true; last = i.value; draw(); onchange((Number(i.value) - a) / (b - a)); };
    i.addEventListener('input', touch); i.addEventListener('click', touch); i.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') touch(); }); draw();
    return { el: h('div', { class: 'fig-lv' }, h('output', null, num, say), box), get: function () { return set ? Number(i.value) : null; } };
  };

  var sheet = function (r) {
    var a = LIFE.cfg('body.intensity_min'), b = LIFE.cfg('body.intensity_max'); if (a === null || b === null || b <= a) { LIFE.sheet({ title: '身體感覺', body: G.noList('強度範圍') }); return; }
    var P = parts(), mine = [], off = P.filter(function (p) { return !p.spots.length; }), rows = [], pick = null, map; P.forEach(function (p) { mine = mine.concat(p.spots); });
    /* ---- 哪裡 ---- */
    var where = h('b', { class: 'fig-no', 'aria-live': 'polite' }), hist = LIFE.btn('', function () { past(); }, 's fig-hist'), own = LIFE.text({ label: '自己寫部位', placeholder: '寫下部位' });
    var words = LIFE.chips({ label: '部位', value: null, options: P.map(function (p) { return { value: p.code, label: p.name }; }).concat([{ value: OWN, label: '自己寫' }]), onchange: function (v) { var p = P.find(function (x) { return x.code === v; }); own.el.hidden = v !== OWN; if (p) choose({ code: p.code, name: p.name, spots: p.spots }, true); else { choose({ code: null, name: own.get() || '', spots: [], own: true }, true); own.el.focus(); } } }); own.el.hidden = true;
    own.el.addEventListener('input', function () { if (pick && pick.own) { pick.name = own.get() || ''; name(); } });
    var name = function () { where.textContent = pick ? pick.name || '自己寫' : '點一下不舒服的地方'; where.className = pick ? '' : 'fig-no'; };
    var choose = function (x, quiet) { pick = x; name(); words.set(x.code || (x.own ? OWN : null)); own.el.hidden = !x.own; if (!quiet) LIFE.buzz(12); map.mark({ sel: x.spots }); count(); };
    var from = function (k) { var p = P.find(function (x) { return x.spots.includes(k); }); return p ? { code: p.code, name: p.name, spots: p.spots } : { code: null, name: F.SPOTS[k].name, spots: [k] }; };
    /* 打開時看哪裡：改舊的就看那個部位，不然看常記的那一帶 */
    var homes = mine.length ? mine : ['shoulder_front'].reduce(function (n, k) { return n.concat(F.spots(k)); }, []), first = r ? spotsOf(r, P) : [], seen = first.length ? first : homes, area = seen.every(function (k) { return F.areaOf(k) === F.areaOf(seen[0]); }) && (mine.length || first.length) ? F.areaOf(seen[0]) : 'all';
    var fronts = seen.filter(function (k) { return F.SPOTS[k].on.includes('f'); }).length, backs = seen.filter(function (k) { return F.SPOTS[k].on.includes('b'); }).length;
    map = F.map({ mine: mine, view: backs > fronts ? 'b' : 'f', area: area, nameOf: function (k) { return from(k).name; }, onpick: function (k) { var x = from(k); choose(x); if (map.now().area === 'all') go(F.areaOf(k)); } });
    var zoom = [['all', '全身'], ['neck', '肩頸'], ['up', '上身'], ['leg', '下身']].map(function (z) { return h('button', { type: 'button', 'data-area': z[0], onclick: function () { go(z[0]); } }, z[1]); }), turn = h('span'), go = function (x) { map.area(x); zoom.forEach(function (z) { z.setAttribute('aria-pressed', String(z.dataset.area === x)); }); }, side = function (v) { map.view(v); turn.textContent = v === 'f' ? '看背面' : '看正面'; };
    zoom.forEach(function (z) { z.setAttribute('aria-pressed', String(z.dataset.area === area)); }); side(map.now().view);
    var text = h('div', { class: 'fig-words', hidden: true }, h('p', { class: 'm mt0' }, off.length && P.length > off.length ? '圖上沒有的部位也在這裡。' : '用文字選部位。'), words, h('div', { style: 'height:8px' }), own);
    map.el.append(h('div', { class: 'fig-rail fig-z', role: 'group', 'aria-label': '看哪一段' }, zoom), h('div', { class: 'fig-rail fig-t' }, h('button', { type: 'button', class: 'fig-turn', onclick: function () { side(map.now().view === 'f' ? 'b' : 'f'); } }, turnIcon(), turn)));
    var swap = LIFE.btn('用文字選', function () { show(text.hidden); }, 's'), show = function (y) { text.hidden = !y; map.el.hidden = y; swap.textContent = y ? '看圖選' : '用文字選'; };
    /* ---- 什麼感覺 ---- */
    var L = LIFE.cfgList('body.feeling'), known = r && L.find(function (x) { return x.code === r.feeling_code && x.value === r.feeling; }), feel = r ? [known ? known.code : OWN] : [], other = LIFE.text({ label: '自己寫感覺', placeholder: '寫下感覺', value: r && !known ? r.feeling : '' });
    var fes = L.map(function (x) { return [x.code, x.value, F.feelKey(x.value)]; }).concat([[OWN, '自己寫', 'pen']]).map(function (x) { return h('button', { type: 'button', class: 'fig-fe', 'data-code': x[0] === OWN ? 'own' : x[0], onclick: function () { feel = r ? [x[0]] : feel.includes(x[0]) ? feel.filter(function (y) { return y !== x[0]; }) : feel.concat([x[0]]); LIFE.buzz(12); drawFeel(); if (x[0] === OWN && feel.includes(OWN)) other.el.focus(); } }, F.icon(x[2]), h('span', null, x[1])); });
    var drawFeel = function () { fes.forEach(function (e) { e.setAttribute('aria-pressed', String(feel.includes(e.dataset.code === 'own' ? OWN : e.dataset.code))); }); other.el.hidden = !feel.includes(OWN); }; drawFeel();
    var deg = slider(a, b, r ? r.intensity : null, function (k) { map.mark({ level: k }); });
    /* ---- 收在下面的：時刻、照片、備註 ---- */
    var when = LIFE.when(r ? { value: new Date(r.occurred_at) } : { label: '時刻' }), note = LIFE.text({ label: '備註', placeholder: '可以不寫', value: r && r.note }), pic = LIFE.photo.picker(), more = h('details', { class: 'fig-more', open: !!(r && r.note) }, h('summary', null, LIFE.icon('chev'), '時刻、照片、備註'), LIFE.field('什麼時候', when), LIFE.field(r ? '加照片' : '照片', pic), LIFE.field('備註', note));
    more.addEventListener('toggle', function () { if (more.open) more.scrollIntoView({ block: 'start', behavior: F.calm() ? 'auto' : 'smooth' }); });
    var s = LIFE.sheet({ title: r ? '更正：身體感覺' : '身體感覺', wide: true, body: h('div', { class: 'fig-body' }, h('div', { style: 'min-height:0' }, map, text), h('div', { class: 'fig-side' }, h('div', { class: 'fig-at' }, where, hist, swap), h('div', { class: 'fig-fes', role: 'group', 'aria-label': r ? '感覺' : '感覺，可以選好幾個' }, fes), other, deg, more)),
      foot: [LIFE.btn(r ? '存更正' : '記下', function () { save(); }, 'p')] });
    /* ---- 最近七天 ---- */
    var here = function () { return pick && pick.spots.length ? rows.filter(function (x) { return spotsOf(x, P).some(function (k) { return pick.spots.includes(k); }); }) : pick && pick.name ? rows.filter(function (x) { return x.body_part === pick.name; }) : rows; };
    var count = function () { var n = here().length; hist.hidden = !n; hist.textContent = DAYS + ' 天 ' + n + ' 筆'; hist.setAttribute('aria-label', (pick && pick.name ? pick.name : '全部') + '最近 ' + DAYS + ' 天記過 ' + n + ' 筆，看是哪幾筆'); }; hist.hidden = true;
    var past = function () { var l = here(), q = LIFE.sheet({ title: (pick && pick.name ? pick.name : '身體感覺') + '，最近 ' + DAYS + ' 天', sub: '一共 ' + l.length + ' 筆', body: l.map(function (x) { return LIFE.row({ dot: 'r', name: x.body_part + ' ' + x.feeling, sub: G.stamp(x.occurred_at) + (x.note ? '・' + x.note : ''), right: '強度 ' + x.intensity, pending: x._pending, onclick: function () { q.close(); s.close(); G.open('body_feelings', x); } }); }) }); };
    if (r) { var code = P.find(function (p) { return p.code === r.body_part_code && p.name === r.body_part; }), drawn = !code && first.length && r.body_part_code === null; choose(code ? { code: code.code, name: code.name, spots: code.spots } : { code: null, name: r.body_part, spots: first, own: !drawn }, true); own.set(code || drawn ? '' : r.body_part); map.mark({ level: (r.intensity - a) / (b - a) }); if (!first.length) show(true); }
    else { name(); if (P.length && off.length === P.length) show(true); }
    LIFE.store.read('body_feelings', { from: LIFE.addDays(LIFE.date(), 1 - DAYS) }).then(function (d) {
      rows = d.body_feelings.filter(function (x) { return x.local_date >= LIFE.addDays(LIFE.date(), 1 - DAYS) && x.local_date <= LIFE.date(); }).sort(function (x, y) { return Date.parse(y.occurred_at) - Date.parse(x.occurred_at); });
      var by = {}; rows.forEach(function (x) { spotsOf(x, P).forEach(function (k) { by[k] = by[k] || { n: 0, max: 0 }; by[k].n++; by[k].max = Math.max(by[k].max, (x.intensity - a) / (b - a)); }); }); map.past(by); count();
    }).catch(function (e) { console.warn(e); }); /* 讀不到就不畫，照樣能記 */

    var save = function () {
      var shots = [], row = LIFE.save(function () {
        shots = pic.get(); if (!pick) throw new Error('還沒選部位'); if (!pick.name) throw new Error('自己寫的部位還沒填'); if (!feel.length) throw new Error('還沒選感覺');
        var list = feel.map(function (k) { if (k !== OWN) return { code: k, name: L.find(function (x) { return x.code === k; }).value }; var t = other.get(); if (!t) throw new Error('自己寫的感覺還沒填'); return { code: null, name: t }; }), v = deg.get(), t = when.get(); if (v === null) throw new Error('還沒選多強');
        var out = list.map(function (f) { return { body_part_code: pick.code, body_part: pick.name, feeling_code: f.code, feeling: f.name, intensity: v, note: note.get() }; });
        if (r) return LIFE.store.correct('body_feelings', r.id, Object.assign(out[0], t.getTime() !== Date.parse(r.occurred_at) ? { occurred_at: t } : {}));
        out = out.map(function (x) { return LIFE.store.add('body_feelings', Object.assign(x, { occurred_at: t })); }); return Object.assign(out[0], { _all: out });
      }, { say: r ? '改好了' : '記下了：' + (pick ? pick.name : ''), sheet: s, undo: r ? null : function (x) { G.drop('body_feelings', x._all); } });
      if (!row) return; if (shots.length) LIFE.photo.attach('body_feelings', row, shots); G.tell(); if (!r) relax();
    };
  };
  var turnIcon = function () { var e = LIFE.icon('back'); e.innerHTML = '<path d="M4 12c0-3 3.6-5 8-5s8 2 8 5-3.6 5-8 5M12 17l3-3M12 17l3 3"/>'; return e; };
  /* 記完順勢接到伸展：放在那句「記下了」旁邊，不多跳一個畫面 */
  var relax = function () {
    var t = document.getElementById('toast'), v = F.show('shoulder_drop', { cls: 'fig-tiny' }); t.classList.add('fig-say'); t.prepend(v.el); v.play(2);
    t.append(h('button', { type: 'button', class: 'fig-go', onclick: function () { if (t.hidePopover && t.matches(':popover-open')) t.hidePopover(); t.hidden = true; LIFE.open('stretch'); } }, '跟著放鬆一下'));
    var w = new MutationObserver(function () { if (!v.el.isConnected || t.hidden) { t.classList.remove('fig-say'); w.disconnect(); } }); w.observe(t, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  };
  G.kind('body_feelings', { cat: 'body', dot: 'r', label: '身體感覺', name: function (r) { return r.body_part + ' ' + r.feeling; }, sub: function (r) { return r.note || ''; }, right: function (r) { return '強度 ' + r.intensity; }, more: function (r) { return [['部位', r.body_part], ['感覺', r.feeling], ['強度', r.intensity + '（最強 ' + (LIFE.cfg('body.intensity_max') || 10) + '）']]; }, edit: sheet });
  LIFE.entry({ id: 'body', name: '身體感覺', icon: 'body', order: 40, open: function () { sheet(); } });
})(LIFE.h);
