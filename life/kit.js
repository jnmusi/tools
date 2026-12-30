/* 元件示範：只在假資料模式載入。做畫面時照這裡的寫法用；這一頁也是共用元件的情境測試對象 */
'use strict';
(function (h) {
  var demoSheet = function () {
    var amount = LIFE.chips({ label: '水量', options: [120, 240, 360].map(function (v) { return { value: v, label: v + ' cc' }; }), value: 240 }), t = LIFE.when(), note = LIFE.text({ label: '備註', placeholder: '可以不寫' });
    var s = LIFE.sheet({ title: '喝水', sub: '示範：存一筆', body: [LIFE.field('多少', amount), LIFE.field('什麼時候', t), LIFE.field('備註', note)],
      foot: [LIFE.btn('記下', function () { LIFE.save(function () { return LIFE.store.add('water_logs', { occurred_at: t.get(), amount_ml: amount.get(), note: note.get() }); }, { say: '喝水 ' + amount.get() + ' cc', sheet: s, undo: function (r) { LIFE.store.correct('water_logs', r.id, { void: true }); } }); }, 'p')] });
  };
  LIFE.page('kit', { title: '元件示範', tables: ['water_logs'], sub: function () { return '只在試用資料出現'; }, leave: function () { LIFE.wake.off('kit'); }, render: async function (el) {
    var got = await LIFE.store.read('water_logs', { from: LIFE.date() }), list = h('div', { class: 'rows' }), c = null, dial = LIFE.dial({ size: 168, label: '咀嚼' }), said = h('p', { class: 'm' }, '');
    var card = function (t) { return h('section', { class: 'cd' }, h('h2', null, t), Array.prototype.slice.call(arguments, 1)); };
    var fillList = function (who) { var L = got.water_logs.filter(function (r) { return who === 'all' || (who === 'me') === (r.source === 'life_page'); }); LIFE.fill(list, L.length ? L.map(function (r) { return LIFE.row({ dot: 'g', time: LIFE.hm(r.occurred_at), name: '喝水', right: r.amount_ml + ' cc', pending: r._pending, onclick: r.source === 'life_page' ? function () { LIFE.ask({ title: '作廢這一筆？', text: '喝水 ' + r.amount_ml + ' cc', ok: '作廢', no: '留著', danger: true }).then(function (y) { if (y) LIFE.save(function () { LIFE.store.correct('water_logs', r.id, { void: true }); }, { say: '作廢了' }); }); } : null }); }) : LIFE.empty('沒有紀錄')); };
    fillList('all'); dial.set(1, '12', '秒');
    LIFE.put(el, h('div', { class: 'kitg' },
      card('面板與清單', h('div', { class: 'ln' }, LIFE.btn('開面板', demoSheet, 'p'), LIFE.btn('問一句', function () { LIFE.ask({ title: '要結束嗎？', text: '還剩 5 分鐘。', ok: '結束' }).then(function (y) { LIFE.toast(y ? '結束' : '繼續'); }); })), LIFE.chips({ label: '篩選', scroll: true, value: 'all', options: [{ value: 'all', label: '全部' }, { value: 'me', label: '這頁記的', dot: 'g' }, { value: 'other', label: '別處記的', dot: 'a' }], onchange: fillList }), list),
      card('輸入', LIFE.field('下拉', LIFE.select({ label: '餐別', options: ['早餐', '午餐', '晚餐', '其他'], value: '午餐' })), LIFE.field('加減', LIFE.stepper({ label: '份量', value: 1, min: .5, max: 5, step: .5, show: function (v) { return v + ' 份'; } })), LIFE.field('數字', LIFE.num({ label: '熱量', unit: '大卡', min: 0, max: 5000 }), '不知道就空著'), LIFE.field('分段', LIFE.seg({ label: '餐時', value: 'a', options: [{ value: 'a', label: '有幾分鐘' }, { value: 'b', label: '幾點前吃完' }] })), LIFE.field('強度', LIFE.chips({ label: '強度', grid: 11, value: 3, options: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] })), LIFE.toggle({ label: '提示音', value: true })),
      card('倒數', h('div', { class: 'ctr' }, dial.el), h('div', { class: 'ln mid' },
        LIFE.btn('開始', function () { LIFE.sound.ready(); if (c) c.stop(); LIFE.wake.on('kit').then(function (ok) { said.textContent = ok ? '螢幕會保持亮著。' : LIFE.wake.WHY; }); c = LIFE.countdown({ ms: 12000, tick: function (l) { dial.set(l / 12000, String(Math.ceil(l / 1000)), '秒'); }, done: function () { LIFE.beep('done'); LIFE.buzz(); LIFE.wake.off('kit'); LIFE.toast('時間到'); } }); }, 'p'),
        LIFE.btn('暫停', function () { if (c) { if (c.paused()) c.resume(); else c.pause(); } }), LIFE.btn('到點響', function () { LIFE.alarm('時間到了', '午休 25 分鐘', '起來了'); })), said)));
  } });
})(LIFE.h);
