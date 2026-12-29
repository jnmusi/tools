/* 喝水（第 4 步）。樣式放 log.css */
'use strict';
(function (h) {
  var G = LIFE.log, sheet = async function (r) {
    var L = LIFE.cfgList('water.amount_ml'), own = LIFE.cfg('water.custom_enabled') === true, opt = L.map(function (x) { return { value: x.value, label: LIFE.fmt(x.value) + ' cc' }; }), hit = r && L.some(function (x) { return x.value === r.amount_ml; }), sum = '';
    if (!L.length && !own && !r) { LIFE.sheet({ title: '喝水', body: G.noList('喝水量') }); return; }
    if (!r) try { sum = '今天已經喝 ' + LIFE.fmt((await LIFE.store.read('water_logs', { from: LIFE.date(), to: LIFE.date() })).water_logs.reduce(function (n, x) { return n + (x.amount_ml || 0); }, 0)) + ' cc'; } catch (e) { sum = '今天喝了多少，現在讀不到'; }
    var num = LIFE.num({ label: '自己填水量', unit: 'cc', min: 1, step: 1, value: r && !hit ? r.amount_ml : null, width: '5.5em', onchange: function (v) { if (v !== null) pick.set(null); } });
    var pick = LIFE.chips({ label: '水量', options: opt, value: r ? (hit ? r.amount_ml : null) : opt.length ? opt[0].value : null, onchange: function () { num.set(null); } });
    G.form({ table: 'water_logs', title: '喝水', sub: sum, edit: r, fields: [opt.length ? LIFE.field('多少', pick) : null, own || r && !hit ? LIFE.field(opt.length ? '或自己填' : '多少', num) : null], say: '記下了：喝水',
      data: function () { var v = num.get(); if (v === null) v = pick.get(); if (v === null) throw new Error('還沒選多少'); return { amount_ml: v }; } });
  };
  /* 清單是空的：分清楚是設定讀不到，還是真的沒有填 */
  G.noList = function (what) { return LIFE.empty(LIFE.settings.length ? '「生活數據」的設定裡還沒有' + what + '的選項，補上後按「更多」裡的重新讀取。' : '現在讀不到設定，所以沒有' + what + '可以選。連上網路後再開一次。'); };
  G.kind('water_logs', { cat: 'water', dot: 'g', label: '喝水', name: function () { return '喝水'; }, right: function (r) { return LIFE.fmt(r.amount_ml) + ' cc'; }, sub: function (r) { return r.note || ''; }, more: function (r) { return [['水量', G.unit(r.amount_ml, 'cc')]]; }, edit: sheet });
  LIFE.entry({ id: 'water', name: '喝水', icon: 'water', order: 30, open: function () { sheet(); } });
})(LIFE.h);
