/* 喝水（第 4 步）：一個杯子，拖水面或點刻度決定喝多少。份量從設定讀。樣式放 log.css，杯子畫在 art.js */
'use strict';
(function (h) {
  var G = LIFE.log, KEEP = 'water-last', sheet = async function (r) {
    var L = LIFE.cfgList('water.amount_ml').map(function (x) { return x.value; }).filter(function (x) { return x > 0; }), own = LIFE.cfg('water.custom_enabled') === true, hit = r && L.includes(r.amount_ml), day = [], sum = '', last = LIFE.keep(KEEP);
    if (!L.length && !own && !r) { LIFE.sheet({ title: '喝水', body: G.noList('喝水量') }); return; }
    if (!r) try { day = (await LIFE.store.read('water_logs', { from: LIFE.date(), to: LIFE.date() })).water_logs.slice().sort(function (a, b) { return Date.parse(a.occurred_at) - Date.parse(b.occurred_at); }).map(function (x) { return x.amount_ml || 0; }); sum = '今天已經喝 ' + LIFE.fmt(day.reduce(function (n, x) { return n + x; }, 0)) + ' cc' + (day.length ? '，' + day.length + ' 次' : ''); } catch (e) { sum = '今天喝了多少，現在讀不到'; }
    var free = own || !!r && !hit, first = r ? r.amount_ml : L.includes(last) || own && last > 0 ? last : L.length ? L[0] : null; /* 先倒好上次的量，一樣的話按一下就記完 */
    /* 上面的大數字就是杯子裡的量；設定允許自己填時，可以直接改它 */
    var num = free ? LIFE.num({ label: '自己填水量', unit: 'cc', min: 1, step: 1, value: first, width: '3.6em', onchange: function (v) { if (cup) cup.set(v); } }) : null, out = h('output'), show = function (v) { if (num) num.set(v); else out.textContent = LIFE.fmt(v); };
    var cup = L.length ? LIFE.art.cup({ stops: L, free: free, value: first, onchange: show }) : null; show(first);
    G.form({ table: 'water_logs', title: '喝水', sub: sum, edit: r, say: '記下了：喝水', bye: r || !cup ? null : function () { cup.drink(); return LIFE.art.calm() ? 0 : 430; },
      fields: h('div', { class: 'log-water' }, day.length ? LIFE.art.cups(day) : null, h('div', { class: 'log-cc' }, num || [out, h('span', null, 'cc')]), cup),
      data: function () { var v = num ? num.get() : cup.get(); if (v === null) throw new Error('還沒選多少'); if (!r) LIFE.keep(KEEP, v); return { amount_ml: v }; } });
  };
  /* 清單是空的：分清楚是設定讀不到，還是真的沒有填 */
  G.noList = function (what) { return LIFE.empty(LIFE.settings.length ? '「生活數據」的設定裡還沒有' + what + '的選項，補上後按「更多」裡的重新讀取。' : '現在讀不到設定，所以沒有' + what + '可以選。連上網路後再開一次。'); };
  G.kind('water_logs', { cat: 'water', dot: 'g', label: '喝水', name: function () { return '喝水'; }, right: function (r) { return LIFE.fmt(r.amount_ml) + ' cc'; }, sub: function (r) { return r.note || ''; }, more: function (r) { return [['水量', G.unit(r.amount_ml, 'cc')]]; }, edit: sheet });
  LIFE.entry({ id: 'water', name: '喝水', icon: 'water', order: 30, open: function () { sheet(); } });
})(LIFE.h);
