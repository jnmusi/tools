/* 問題回報：寫一句存進試算表的「問題回報」分頁，Claude 每次開工先看。自動帶上在哪一頁、版本和裝置寬度，不帶其他東西 */
'use strict';
(function (h) {
  var WHERE = { home: '首頁', log: '今天的紀錄', meal: '吃飯', money: '花費' };
  LIFE.feedback = function (place) {
    place = place || WHERE[(location.hash || '#home').slice(1).split('/')[0]] || '首頁';
    var what = LIFE.text({ label: '哪裡有問題', lines: 5, placeholder: '哪裡怪怪的，或想改成怎樣', required: true }), past = h('div', { class: 'log-fb' });
    var s = LIFE.sheet({ title: '問題回報', sub: place, body: [LIFE.field('哪裡有問題', what), past], foot: [LIFE.btn('送出', function () {
      LIFE.save(function () { return LIFE.store.add('feedback', { content: what.get(), place: place, status: 'open', app_version: LIFE.env.version, device: innerWidth + 'x' + innerHeight }); }, { say: '記下了，下次開工先看這個', sheet: s });
    }, 'p')] });
    LIFE.store.read('feedback', { from: LIFE.date(new Date(Date.now() - 31 * 864e5)) }).then(function (d) {
      /* Claude 改好後附加一列、內容照抄：同一件事只列最新的那一列 */
      var m = new Map(); (d.feedback || []).forEach(function (r) { var o = m.get(r.content); if (!o || Date.parse(r.written_at) >= Date.parse(o.written_at)) m.set(r.content, r); });
      var L = Array.from(m.values()).sort(function (a, b) { return a.occurred_at < b.occurred_at ? 1 : -1; }).slice(0, 5); if (L.length) LIFE.fill(past, h('p', { class: 'm' }, '最近回報的'), L.map(function (r) { return h('p', null, h('b', null, r.status === 'done' ? '改好了　' : '還沒改　'), r.content, r.reply ? h('span', { class: 'm' }, '　' + r.reply) : null); }));
    }, function () { /* 讀不到就不列 */ });
  };
})(LIFE.h);
