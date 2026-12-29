/* 起身伸展（第 4 步）：跟著倒數做，或只登記起身一次。動作與秒數從設定讀。樣式放 log.css */
'use strict';
(function (h) {
  var G = LIFE.log, SND = 'stretch-sound', loud = function () { return LIFE.keep(SND) !== false; };
  var open = function () {
    var secs = LIFE.cfgList('stretch.action_sec'), L = LIFE.cfgList('stretch.action').map(function (a) { var s = secs.find(function (x) { return x.code === a.code; }); return { code: a.code, name: a.value, sec: s ? s.value : null }; }), able = L.filter(function (a) { return a.sec > 0; });
    var pick = LIFE.chips({ label: '動作', multi: true, value: able.map(function (a) { return a.code; }), options: able.map(function (a) { return { value: a.code, label: a.name, note: a.sec + ' 秒' }; }), onchange: function () { sum(); } }), said = h('p', { class: 'm' }), sound = LIFE.toggle({ label: '換動作時出聲', value: loud(), onchange: function (v) { LIFE.keep(SND, v); } });
    var chosen = function () { return able.filter(function (a) { return pick.get().includes(a.code); }); }, sum = function () { var c = chosen(); said.textContent = c.length ? c.length + ' 個動作，一共 ' + LIFE.clock(c.reduce(function (n, a) { return n + a.sec; }, 0) * 1000) : '還沒選動作'; }; sum();
    var s = LIFE.sheet({ title: '起身伸展', body: able.length ? [LIFE.field('要做哪些', pick), said, sound] : G.noList(L.length ? '伸展動作的秒數' : '伸展動作'), foot: [LIFE.btn('只登記一次', function () { s.close(); once(); }), able.length ? LIFE.btn('跟著做', function () { var c = chosen(); if (!c.length) { LIFE.toast('還沒選動作', { bad: true }); return; } s.close(); run(c); }, 'p') : null] });
  };
  var once = function () { G.form({ table: 'stretches', title: '起身一次', sub: '沒有倒數，只記下有起來動一動。', fields: null, say: '記下了：起身伸展', data: function () { return { is_timed: false }; } }); };
  /* 做完一個就記一列，中途關掉也不會少；同一次用同一個 session_id */
  var run = function (L) {
    var i = 0, sid = null, done = 0, c = null, began = null, dial = LIFE.dial({ size: 220 }), name = h('h3', { class: 'log-act', 'aria-live': 'polite' }), next = h('p', { class: 'm' }), wake = h('p', { class: 'm' });
    LIFE.sound.ready(); LIFE.wake.on().then(function (ok) { if (!ok) wake.textContent = LIFE.wake.WHY; });
    var beep = function (k) { if (loud()) LIFE.beep(k); LIFE.buzz(k === 'done' ? [80, 60, 80] : 60); };
    var hold = LIFE.btn('暫停', function () { if (c.paused()) { c.resume(); hold.textContent = '暫停'; dial.tone(''); } else { c.pause(); hold.textContent = '繼續'; dial.tone('rest'); } });
    var s = LIFE.sheet({ title: '起身伸展', stay: true, body: h('div', { class: 'log-run' }, name, dial, next, wake), foot: [hold, LIFE.btn('跳過', function () { c.stop(); i++; go(); }), LIFE.btn('結束', function () { s.close(); })], onclose: function () { c.stop(); LIFE.wake.off(); LIFE.toast(done ? '記下了 ' + done + ' 個動作' : '沒有做完的動作，所以沒有記'); LIFE.refresh(); G.tell(); } });
    var go = function () {
      if (i >= L.length) { beep('done'); s.close(); return; }
      var a = L[i]; began = new Date(); name.textContent = a.name; next.textContent = '第 ' + (i + 1) + ' 個，共 ' + L.length + ' 個' + (L[i + 1] ? '。下一個：' + L[i + 1].name : ''); hold.textContent = '暫停'; dial.tone(''); beep('go');
      c = LIFE.countdown({ ms: a.sec * 1000, tick: function (l) { dial.set(l / a.sec / 1000, String(Math.ceil(l / 1000)), '秒'); }, done: function () { try { var r = LIFE.store.add('stretches', { session_id: sid, action_code: a.code, action_name: a.name, duration_sec: a.sec, is_timed: true, occurred_at: began }); sid = sid || r.id; done++; } catch (e) { LIFE.toast(e.message, { bad: true }); } i++; go(); } });
    };
    go();
  };
  var edit = function (r) { /* 整次一起改時刻；備註寫在第一列 */
    var L = r._rows || [r]; G.form({ table: 'stretches', title: '起身伸展', sub: r.is_timed ? '做過的動作不改；整次不對就作廢。' : '', edit: r, fields: null, data: function () { return {}; }, save: function (v, t) {
      var move = t.getTime() - Date.parse(r.occurred_at), out = LIFE.store.correct('stretches', L[0].id, Object.assign({ note: v.note }, move ? { occurred_at: t } : {}));
      if (move) L.slice(1).forEach(function (x) { LIFE.store.correct('stretches', x.id, { occurred_at: new Date(Date.parse(x.occurred_at) + move) }); }); return out; } });
  };
  var acts = function (r) { return (r._rows || [r]).filter(function (x) { return x.action_name; }); };
  G.kind('stretches', { cat: 'stretch', dot: 'o', label: '起身伸展', group: G.bySession, name: function () { return '起身伸展'; }, sub: function (r) { var L = acts(r); return L.length > 2 ? L[0].action_name + '等' : L.map(function (x) { return x.action_name; }).join('、'); }, right: function (r) { var L = acts(r); return L.length ? L.length + ' 個動作' : '一次'; },
    more: function (r) { return acts(r).map(function (x) { return [x.action_name, x.duration_sec === null ? '有做' : x.duration_sec + ' 秒']; }); }, edit: edit });
  LIFE.entry({ id: 'stretch', name: '伸展', icon: 'stretch', order: 50, open: open });
})(LIFE.h);
