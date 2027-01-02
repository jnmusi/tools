/* 起身伸展（第 4 步，4-1 改成人偶示範，4-2 換成 3D 人物）：跟著倒數做，或只登記起身一次。動作、秒數、用哪個示範都從設定讀。示範在 fig3d.js（3D）與 fig.js（平面圖後備），樣式在 fig.css */
'use strict';
(function (h) {
  var G = LIFE.log, F = LIFE.fig, F3 = LIFE.fig3, V = LIFE.voice, SND = 'stretch-sound', loud = function () { return LIFE.keep(SND) !== false; };
  /* 設定裡的動作，加上秒數與示範用的圖（stretch.action_motion）；對不到圖的用站著呼吸代替 */
  var actions = function () { var S = LIFE.cfgList('stretch.action_sec'), V = LIFE.cfgList('stretch.action_motion'), of = function (L, a) { var s = L.find(function (x) { return x.code === a.code; }); return s ? s.value : null; }; return LIFE.cfgList('stretch.action').map(function (a) { return { code: a.code, name: a.value, sec: of(S, a), motion: of(V, a) }; }); };
  /* 語音引導的開關、快慢、試聽。沒有中文語音就說清楚，改用提示音 */
  var talkBox = function () {
    var v = V.set(), note = h('p', { class: 'm', 'aria-live': 'polite' }), tog = LIFE.toggle({ label: '語音引導', value: v.on, onchange: function (x) { V.keep({ on: x }); if (!x) V.hush(); show(); } }), sp = LIFE.seg({ label: '說話快慢', value: v.rate, options: [{ value: 'slow', label: '慢' }, { value: 'mid', label: '剛好' }, { value: 'fast', label: '快' }], onchange: function (x) { V.keep({ rate: x }); } });
    var more = h('div', { class: 'log-ln' }, sp, LIFE.btn('試聽', function () { V.sample(); setTimeout(show, 50); }, 's')), show = function () { var on = V.set().on, w = V.why(); more.hidden = !on || !!w; note.textContent = !on ? '' : w ? w + '，先用提示音帶。手機可以到設定的「文字轉語音」裝中文語音。' : V.near() ? '這台沒有台灣口音的語音，用的是其他國語語音。' : ''; note.hidden = !note.textContent; };
    note.textContent = '正在準備語音'; more.hidden = true; V.ready().then(show); document.addEventListener('life-voice', show); return h('div', { class: 'log-talk' }, tog, more, note);
  };
  var open = function () {
    F3.again(); var L = actions(), able = L.filter(function (a) { return a.sec > 0; }), on = able.map(function (a) { return a.code; }), said = h('p', { class: 'm fig-sum', 'aria-live': 'polite' }), sound = LIFE.toggle({ label: '換動作時出聲', value: loud(), onchange: function (v) { LIFE.keep(SND, v); } });
    var chosen = function () { return able.filter(function (a) { return on.includes(a.code); }); }, sum = function () { var c = chosen(); said.textContent = c.length ? c.length + ' 個動作，一共 ' + LIFE.clock(c.reduce(function (n, a) { return n + a.sec; }, 0) * 1000) : '還沒選動作'; };
    var shows = [], cards = able.map(function (a) {
      var v = F3.show(a.motion), b = h('button', { type: 'button', class: 'fig-pc', 'data-act': a.code, 'aria-pressed': 'true', onclick: function () { on = on.includes(a.code) ? on.filter(function (x) { return x !== a.code; }) : on.concat([a.code]); b.setAttribute('aria-pressed', String(on.includes(a.code))); LIFE.buzz(12); if (on.includes(a.code)) { if (v.is3d) shows.forEach(function (x) { if (x !== v) x.still(); }); v.play(1); } sum(); }, onpointerenter: function (e) { if (e.pointerType === 'mouse') v.play(1); } }, h('i', null, LIFE.icon('ok')), h('span', { class: 'fig-th' }, v.el), h('b', null, a.name), h('small', null, a.sec + ' 秒')); shows.push(v); return b; }); sum();
    var s = LIFE.sheet({ title: '起身伸展', paper: true, body: able.length ? [h('div', { class: 'fig-pick' + (able.length > 3 ? ' fig-many' : ''), role: 'group', 'aria-label': '要做哪些' }, cards), said, talkBox(), sound] : G.noList(L.length ? '伸展動作的秒數' : '伸展動作'), foot: [LIFE.btn('只登記一次', function () { s.close(); once(); }), able.length ? LIFE.btn('跟著做', function () { var c = chosen(); if (!c.length) { LIFE.toast('還沒選動作', { bad: true }); return; } s.close(); run(c); }, 'p') : null], onclose: function () { V.hush(); shows.forEach(function (v) { v.stop(); }); } });
    shows.forEach(function (v, i) { setTimeout(function () { if (v.el.isConnected && !F3.can()) v.play(1); }, 350 + i * 260); }); /* 平面圖打開時一個接一個動一輪；3D 先放靜止的樣子，點到才動，不耗電 */
  };
  var once = function () { G.form({ table: 'stretches', title: '起身一次', paper: true, sub: '沒有倒數，只記下有起來動一動。', fields: null, say: '記下了：起身伸展', data: function () { return { is_timed: false }; } }); };
  /* 做完一個就記一列，中途關掉也不會少；同一次用同一個 session_id */
  var run = function (L) {
    var i = 0, sid = null, done = [], c = null, began = null, v = null, raf = 0, over = false, half = 0, g = null, dial = LIFE.dial({ size: 92 }), name = h('h3', { class: 'log-act', 'aria-live': 'polite' }), tip = h('p'), care = h('p', { class: 'fig-care' }, '動作放慢，會痛就停。'), wake = h('p', { class: 'm' }), stage = h('div', { class: 'fig-stage' }), next = h('div', { class: 'fig-next' }), ball = h('i'), word = h('span'), breath = h('div', { class: 'fig-br' }, ball, word), turn = h('div', { class: 'fig-flip', 'aria-live': 'polite' });
    var segs = L.map(function () { return h('i'); }), bar = h('div', { class: 'fig-seg', role: 'img' }, segs);
    LIFE.sound.ready(); var told = V.why(), hush = h('p', { class: 'm' }), mute = function () { var w = V.set().on && !V.able() ? V.why() : ''; if (!w || w === told) return; told = w; hush.textContent = w + '，用提示音帶。'; }; /* 開始前已經在選動作那頁講過的不重複；做到一半才壞的講一次 */ document.addEventListener('life-voice', mute); LIFE.wake.on('stretch').then(function (ok) { if (!ok) wake.textContent = LIFE.wake.WHY; });
    var beep = function (k) { if (loud()) LIFE.beep(k); LIFE.buzz(k === 'done' ? [80, 60, 80] : 60); };
    var born = Infinity, safe = function (fn) { return function () { if (Date.now() - born >= 250) fn(); }; }; requestAnimationFrame(function () { born = Date.now(); }); /* 從真的畫出來才開始算。 剛換到這一頁的一下下不收：連點「跟著做」不會跳過第一個 */
    var hold = LIFE.btn('暫停', safe(function () { if (c.paused()) { c.resume(); hold.textContent = '暫停'; dial.tone(''); if (g) g.resume(); spin(); } else { c.pause(); if (g) g.pause(); hold.textContent = '繼續'; dial.tone('rest'); } }));
    var s = LIFE.sheet({ title: '起身伸展', paper: true, stay: true, body: h('div', { class: 'fig-run' }, bar, stage, h('div', { class: 'fig-tell' }, breath, name, tip, care, hush, wake)), foot: [hold, LIFE.btn('跳過', safe(function () { c.stop(); if (g) g.stop(); segs[i].className = 'fig-skip'; i++; go(); })), LIFE.btn('結束', safe(function () { s.close(); }))], onclose: function () { over = true; if (g) g.stop(); V.hush(); document.removeEventListener('life-voice', mute); cancelAnimationFrame(raf); if (c) c.stop(); LIFE.wake.off('stretch'); if (i < L.length || !done.length) LIFE.toast(done.length ? '記下了 ' + done.length + ' 個動作' : '沒有做完的動作，所以沒有記'); LIFE.refresh(); G.tell(); } });
    /* 人偶照倒數的時間走：暫停就停住，切到背景不跑 */
    var paint = function () { var a = L[i], sec = Math.max(0, a.sec - c.left() / 1000), x = v.draw(sec); segs[i].style.setProperty('--v', Math.min(1, sec / a.sec)); breath.className = 'fig-br' + (x.breath ? '' : ' fig-free'); var w = x.breath ? x.breath + '氣' : '自然呼吸'; if (word.textContent !== w) word.textContent = w; ball.style.setProperty('--v', .45 + .55 * x.amount);
      if (g && !c.paused()) { g.tick(sec); g.breath(x.breath); }
      if (x.half !== half) { half = x.half; LIFE.fill(turn, h('b', null, '換邊')); if (loud()) LIFE.beep('soft'); LIFE.buzz(60); setTimeout(function () { LIFE.fill(turn); }, 1500); tip.textContent = '換另一邊，一樣慢慢來。'; } };
    var last = 0, spin = function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(function f(now) { if (over || !c || c.paused() || i >= L.length) return; if (now - last > (v.is3d ? 12 : 30)) { last = now; paint(); } raf = requestAnimationFrame(f); }); };
    var go = function () {
      cancelAnimationFrame(raf); if (i >= L.length) { if (done.length) finish(); else s.close(); return; }
      var a = L[i], n = L[i + 1]; began = new Date(); half = 0; v = F3.show(a.motion, { total: a.sec, label: a.name + '的示範' }); if (g) g.stop();
      g = V.on() ? V.guide({ code: a.code, name: a.name, motion: a.motion, known: !!F.MOVES[a.motion], tip: v.move.tip, sec: a.sec, side: v.side, paced: !!(v.move.breath && v.move.breath.length) }, { first: i === 0 && L.length > 1, last: L.length === 1 || i === L.length - 1 && L.length > 1 }) : null; LIFE.fill(turn); name.textContent = a.name; tip.textContent = v.move.tip + (v.side ? '做到一半換邊。' : ''); care.hidden = i > 0; hush.textContent = ''; hold.textContent = '暫停'; dial.tone(''); beep('go');
      LIFE.fill(next, n ? [F3.show(n.motion).el, h('span', null, '下一個'), n.name] : [h('span', null, '最後一個')]); LIFE.fill(stage, v.el, dial, next, turn); bar.setAttribute('aria-label', '第 ' + (i + 1) + ' 個，共 ' + L.length + ' 個');
      c = LIFE.countdown({ ms: a.sec * 1000, tick: function (l) { dial.set(l / a.sec / 1000, String(Math.ceil(l / 1000)), '秒'); if (g && document.hidden && !over) paint(); /* 畫面停了，口白照走 */ }, done: function () { if (g) g.stop(); g = null; segs[i].style.setProperty('--v', 1); try { var r = LIFE.store.add('stretches', { session_id: sid, action_code: a.code, action_name: a.name, duration_sec: a.sec, is_timed: true, occurred_at: began }); sid = sid || r.id; done.push(a); } catch (e) { LIFE.toast(e.message, { bad: true }); } i++; go(); } }); paint(); spin(); if (n) setTimeout(function () { if (!over && L[i + 1] === n) F3.warm(n.motion); }, 2500);
    };
    var finish = function () {
      beep('done'); LIFE.wake.off('stretch'); if (V.on()) V.say([['done', LIFE.VOICE.done]]); var x = F3.show('cheer'); s.el.querySelector('h2').textContent = '做完了';
      LIFE.fill(s.body, h('div', { class: 'fig-done' }, h('div', { class: 'fig-stage' }, x.el), h('h3', { 'aria-live': 'polite' }, done.length + ' 個動作，' + LIFE.clock(done.reduce(function (n, a) { return n + a.sec; }, 0) * 1000)), h('p', { class: 'm' }, '都記下了。'), h('div', { class: 'fig-did', 'aria-hidden': 'true' }, done.map(function (a) { return h('span', null, F3.show(a.motion).el); })))); LIFE.fill(s.foot, LIFE.btn('好', function () { s.close(); }, 'p')); x.play(3); s.foot.querySelector('button').focus();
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
  LIFE.entry({ id: 'stretch', name: '伸展', icon: 'stretch', order: 50, open: function () { if (LIFE.rehab.open) LIFE.rehab.open(open); else open(); } });
})(LIFE.h);
