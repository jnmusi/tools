/* 身體感覺（第 4 步）：部位、感覺、強度。一次選兩種感覺就寫兩列。樣式放 log.css */
'use strict';
(function (h) {
  var G = LIFE.log, OWN = '\u0000own';
  /* 清單選項加一個「自己寫」 */
  var choose = function (what, key, r, col, multi) {
    var L = LIFE.cfgList(key), text = LIFE.text({ label: '自己寫' + what, placeholder: '寫下' + what }), now = null, known = r && L.find(function (x) { return x.code === r[col + '_code'] && x.value === r[col]; });
    if (r) { if (known) now = known.code; else { now = OWN; text.set(r[col]); } }
    var show = function (v) { text.el.hidden = multi ? !v.includes(OWN) : v !== OWN; };
    var c = LIFE.chips({ label: what, multi: multi, value: multi ? [] : now, options: L.map(function (x) { return { value: x.code, label: x.value }; }).concat([{ value: OWN, label: '自己寫' }]), onchange: show }); show(c.get());
    return { el: h('div', { class: 'log-own' }, c.el, text.el), get: function () { var v = [].concat(c.get() === null ? [] : c.get()); if (!v.length) throw new Error('還沒選' + what); return v.map(function (k) { if (k !== OWN) return { code: k, name: L.find(function (x) { return x.code === k; }).value }; var t = text.get(); if (!t) throw new Error('自己寫的' + what + '還沒填'); return { code: null, name: t }; }); } };
  };
  var sheet = function (r) {
    var a = LIFE.cfg('body.intensity_min'), b = LIFE.cfg('body.intensity_max'); if (a === null || b === null || b <= a) { LIFE.sheet({ title: '身體感覺', body: G.noList('強度範圍') }); return; }
    var part = choose('部位', 'body.part', r, 'body_part', false), feel = choose('感覺', 'body.feeling', r, 'feeling', !r), scale = []; for (var i = a; i <= b; i++) scale.push(i);
    var deg = LIFE.chips({ label: '強度', grid: scale.length, options: scale, value: r ? r.intensity : null });
    G.form({ table: 'body_feelings', title: '身體感覺', edit: r, photo: true, say: '記下了：身體感覺', fields: [LIFE.field('哪裡', part), LIFE.field('什麼感覺', feel, r ? null : '可以選好幾個，一種感覺記一筆'), LIFE.field('多強', deg, a + ' 沒有感覺，' + b + ' 最強')],
      data: function () { var p = part.get()[0], f = feel.get(), v = deg.get(); if (v === null) throw new Error('還沒選多強'); return { p: p, f: f, v: v }; },
      save: function (v, t) {
        var L = v.f.map(function (f) { return { body_part_code: v.p.code, body_part: v.p.name, feeling_code: f.code, feeling: f.name, intensity: v.v, note: v.note }; });
        if (r) return LIFE.store.correct('body_feelings', r.id, Object.assign(L[0], t.getTime() !== Date.parse(r.occurred_at) ? { occurred_at: t } : {}));
        var out = L.map(function (x) { return LIFE.store.add('body_feelings', Object.assign(x, { occurred_at: t })); }); return Object.assign(out[0], { _all: out });
      }, undo: function (x) { G.drop('body_feelings', x._all); } });
  };
  G.kind('body_feelings', { cat: 'body', dot: 'r', label: '身體感覺', name: function (r) { return r.body_part + ' ' + r.feeling; }, sub: function (r) { return r.note || ''; }, right: function (r) { return '強度 ' + r.intensity; }, more: function (r) { return [['部位', r.body_part], ['感覺', r.feeling], ['強度', r.intensity + '（最強 ' + (LIFE.cfg('body.intensity_max') || 10) + '）']]; }, edit: sheet });
  LIFE.entry({ id: 'body', name: '身體感覺', icon: 'body', order: 40, open: function () { sheet(); } });
})(LIFE.h);
