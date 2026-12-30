/* 午休（第 4 步）：開始、選長度或叫醒時刻、頁面開著時到點響、補記。樣式放 log.css
   正在睡的這一次記在這台（KEEP），重新整理、關掉再開都接得回來：{ id, start, until, ended（結束了但還沒寫成） } */
'use strict';
(function (h) {
  var G = LIFE.log, KEEP = 'nap', c = null, ringing = false, LATE = 600000; /* 超過十分鐘才打開頁面，就不響了，改問幾點醒的 */
  var now = function () { return LIFE.keep(KEEP); }, mins = function (a, b) { return Math.max(0, Math.round((b - a) / 60000)); };
  var stop = function () { if (c) c.stop(); c = null; LIFE.wake.off(); };
  var bar = function () { var k = now(); LIFE.live('nap', !k ? null : { text: k.ended ? '午休的結束時刻還沒存，點這裡再試' : Date.now() < k.until ? '午休中，' + LIFE.hm(k.until) + ' 叫你' : '午休還沒記幾點醒', go: function () { if (now() && now().ended) finish(now().ended); else open(); } }); };
  /* 補上結束時刻。這台還沒讀過午休表就先讀；讀不到先記在這台，連上再補 */
  var finish = async function (t) {
    var k = now(); if (!k) { stop(); bar(); return; } t = Math.max(k.start, t); k.ended = t; LIFE.keep(KEEP, k); stop();
    try { var r = await LIFE.store.read('naps'), x = r.naps.find(function (y) { return y.id === k.id; }); if (!x && r.stale) throw new Error('沒有連上'); if (!now()) return; /* 別的分頁已經補了 */
      if (x) LIFE.store.correct('naps', k.id, { ended_at: t, duration_min: mins(k.start, t) }); LIFE.keep(KEEP, null); LIFE.toast(x ? '午休 ' + LIFE.mins(mins(k.start, t)) : '這次午休已經作廢了'); }
    catch (e) { console.warn(e); LIFE.toast('結束時刻先記在這台，連上再補', { bad: true }); }
    bar(); G.tell(); LIFE.photo.redraw();
  };
  var ring = function () { var k = now(); if (!k || k.ended || ringing) return; ringing = true; var p = LIFE.alarm(LIFE.hm(k.until), '午休時間到了，睡了 ' + LIFE.mins(mins(k.start, k.until)), '起來了'), el = document.querySelector('.alarm'), sky = LIFE.art.night();
    sky.set(1); el.classList.add('log-night'); el.prepend(sky.el); void el.offsetWidth; el.classList.add('dawn'); /* 從夜色慢慢亮成早晨 */ p.then(function () { ringing = false; finish(Date.now()); }); };
  /* 開始倒數；每次跳動都看一下是不是在別的分頁結束了 */
  var watch = function () {
    var k = now(); if (c) c.stop(); c = null; bar(); if (!k || k.ended) return; if (Date.now() - k.until > LATE) return;
    LIFE.wake.on(); c = LIFE.countdown({ until: k.until, tick: function () { var x = now(); if (!x || x.id !== k.id || x.ended) { stop(); bar(); } }, done: function () { bar(); ring(); } });
  };
  /* 開始後直接進夜色畫面 */
  var open = function () { var k = now(); if (k && k.ended) finish(k.ended); else if (k && Date.now() - k.until > LATE) woke(k); else if (k) running(k); else start(); };
  /* 睡著中：整面安靜的夜色，月亮照睡掉的比例慢慢走。關掉只是回到頁面，倒數照舊 */
  var running = function (k) {
    var left = h('b', null), sky = LIFE.art.night(), title = h('p', null, '還可以睡'), sub = h('p', null, LIFE.hm(k.until) + ' 叫你'), gone = false;
    var bye = function () { gone = true; tick.stop(); el.classList.add('dawn'); title.textContent = '睡了'; left.textContent = LIFE.mins(mins(k.start, Date.now())); sub.textContent = '慢慢起來就好'; foot.inert = true; setTimeout(s.close, LIFE.art.calm() ? 0 : 1900); finish(Date.now()); };
    var foot = h('footer', null, h('p', { class: 'm' }, '這個頁面和聲音要開著，到點才會響。' + ('wakeLock' in navigator ? '' : LIFE.wake.WHY)), LIFE.btn('取消這次', function () { LIFE.ask({ title: '取消這次午休？', text: '這一筆會作廢，也不會叫你。', ok: '取消午休', no: '繼續睡', danger: true }).then(function (y) { if (y) cancel(k, s); }); }), LIFE.btn('起來了', bye));
    var el = h('dialog', { class: 'log-night', 'aria-label': '午休中', onclose: function () { tick.stop(); el.remove(); if (gone) LIFE.refresh(); } }, sky, h('header', null, h('span', null, LIFE.hm(k.start) + ' 開始午休'), LIFE.icBtn('x', '回到頁面', function () { el.close(); })), h('section', { class: 'log-left', role: 'timer' }, title, left, sub), foot), s = { el: el, close: function () { if (el.open) el.close(); } };
    var tick = LIFE.countdown({ until: k.until, tick: function (l) { left.textContent = LIFE.clock(l); sky.set(1 - l / (k.until - k.start)); if (!now()) s.close(); }, done: function () { s.close(); } });
    document.getElementById('lay').append(el); el.showModal();
  };
  var cancel = async function (k, s) { try { await LIFE.store.read('naps'); LIFE.store.correct('naps', k.id, { void: true }); } catch (e) { LIFE.toast('沒有取消成：' + e.message, { bad: true }); return; } LIFE.keep(KEEP, null); stop(); bar(); s.close(); LIFE.toast('取消了'); G.tell(); LIFE.refresh(); };
  /* 頁面關著的時候過了點 */
  var woke = function (k) {
    var w = LIFE.when({ value: new Date(k.until), label: '醒來的時刻' }), s = LIFE.sheet({ title: '午休幾點醒的？', sub: LIFE.dayName(LIFE.date(k.start)) + ' ' + LIFE.hm(k.start) + ' 開始，原本 ' + LIFE.hm(k.until) + ' 要叫你，那時頁面沒有開著。', body: LIFE.field('醒來的時刻', w), foot: [LIFE.btn('記下', function () { var t; try { t = w.get(); if (t.getTime() <= k.start) throw new Error('要比開始的時刻晚'); } catch (e) { LIFE.toast(e.message, { bad: true }); return; } s.close(); finish(t.getTime()); }, 'p')] });
  };
  var lens = function () { return LIFE.cfgList('nap.length_min').map(function (x) { return x.value; }); };
  var start = function () {
    var L = lens(), last = LIFE.keep('nap-len'), body = h('div'), mode = 'now', how = L.length ? 'len' : 'at', tm = null;
    /* 拖月亮或點下面的長度，中間寫幾點叫你。月亮可以停在清單以外的長度（五分鐘一格） */
    var len = L.length ? (last > 0 && last <= Math.ceil(Math.max.apply(null, L) / 60) * 60 ? last : L[0]) : null, big = h('b', null), small = h('span', null), line = h('p', { class: 'log-say', 'aria-live': 'polite' }, big, small);
    var moon = L.length ? LIFE.art.moon({ stops: L, value: len, center: h('div', null), onchange: function (v) { len = v; pick.set(v); say(); } }) : null, mid = moon && moon.el.querySelector('.art-mid');
    var pick = LIFE.chips({ label: '睡多久', options: L.map(function (v) { return { value: v, label: LIFE.mins(v) }; }), value: len, onchange: function (v) { len = v; moon.set(v); say(); } }), at = LIFE.time({ label: '叫醒時刻', onchange: function () { say(); } }), note = LIFE.text({ label: '備註', placeholder: '可以不寫' });
    /* 叫醒的時間點；時刻比現在早就是明天的 */
    var until = function () { if (how === 'len') { return Date.now() + len * 60000; } var t = LIFE.at(LIFE.date(), at.get()).getTime(); return t <= Date.now() ? LIFE.at(LIFE.addDays(LIFE.date(), 1), at.get()).getTime() : t; };
    var say = function () { try { var t = until(); big.textContent = (LIFE.date(t) === LIFE.date() ? '' : '明天 ') + LIFE.hm(t) + ' 叫你'; small.textContent = '睡 ' + LIFE.mins(mins(Date.now(), t)); } catch (e) { big.textContent = small.textContent = ''; } };
    var past = LIFE.when({ value: new Date(Date.now() - 3600000), label: '開始的時刻' }), slept = LIFE.num({ label: '睡了幾分鐘', unit: '分鐘', min: 1, max: 720, step: 1, required: true, width: '5em' });
    var draw = function () {
      LIFE.fill(body, h('div', { class: 'fd' }, LIFE.seg({ label: '現在睡還是補記', value: mode, options: [{ value: 'now', label: '現在開始' }, { value: 'past', label: '補記' }], onchange: function (v) { mode = v; draw(); } })),
        mode === 'now' ? [L.length ? null : h('p', { class: 'm' }, LIFE.settings.length ? '設定裡還沒有午休長度的選項，先選叫醒時刻。' : '現在讀不到設定，先選叫醒時刻。'), L.length ? LIFE.field('怎麼叫', LIFE.seg({ label: '怎麼叫', value: how, options: [{ value: 'len', label: '睡多久' }, { value: 'at', label: '幾點叫醒' }], onchange: function (v) { how = v; draw(); } })) : null, how === 'len' ? h('div', { class: 'fd log-moon' }, moon, pick) : [LIFE.field('叫醒時刻', at), line], LIFE.field('備註', note), h('p', { class: 'm' }, '到點會響，要讓這個頁面開著、手機有聲音。開始後螢幕會保持亮著。')]
          : [LIFE.field('什麼時候開始睡', past), LIFE.field('睡了多久', slept), LIFE.field('備註', note)]);
      if (mode === 'now' && how === 'len') LIFE.fill(mid, line); /* 同一行字：旋鈕在就放中間 */
      go.textContent = mode === 'now' ? '開始午休' : '記下'; tm = clearInterval(tm); if (mode === 'now') { say(); tm = setInterval(say, 5000); }
    };
    var go = LIFE.btn('開始午休', function () { if (mode === 'past') { late(); return; } var t = Date.now(), row, u; LIFE.sound.ready();
      row = LIFE.save(function () { u = until(); if (how === 'len') LIFE.keep('nap-len', len); return LIFE.store.add('naps', { occurred_at: t, planned_min: mins(t, u), planned_wake_at: u, note: note.get() }); }, { sheet: s }); if (!row) return;
      LIFE.keep(KEEP, { id: row.id, start: Date.parse(row.occurred_at), until: u }); watch(); G.tell(); if (now()) running(now()); }, 'p');
    var late = function () { if (LIFE.save(function () { var a = past.get(), m = slept.get(), b = a.getTime() + m * 60000; if (b > Date.now()) throw new Error('照這樣算還沒睡醒，請檢查開始的時刻和分鐘'); return LIFE.store.add('naps', { occurred_at: a, ended_at: b, duration_min: m, note: note.get() }); }, { say: '記下了：午休', sheet: s, undo: function (r) { G.drop('naps', [r]); } })) G.tell(); };
    var s = LIFE.sheet({ title: '午休', body: body, foot: [go], onclose: function () { clearInterval(tm); } }); draw();
  };
  var edit = function (r) {
    if (now() && now().id === r.id) { open(); return; } var m = LIFE.num({ label: '睡了幾分鐘', unit: '分鐘', min: 1, max: 720, step: 1, required: true, width: '5em', value: r.duration_min });
    G.form({ table: 'naps', title: '午休', edit: r, whenLabel: '什麼時候開始睡', fields: [LIFE.field('睡了多久', m)], data: function () { return { duration_min: m.get() }; }, save: function (v, t) { var b = t.getTime() + v.duration_min * 60000; if (b > Date.now()) throw new Error('照這樣算還沒睡醒，請檢查開始的時刻和分鐘'); return LIFE.store.correct('naps', r.id, { occurred_at: t.getTime() === Date.parse(r.occurred_at) ? r.occurred_at : t, ended_at: b, duration_min: v.duration_min, note: v.note }); } });
  };
  G.kind('naps', { cat: 'nap', dot: 'o', label: '午休', name: function () { return '午休'; }, sub: function (r) { return r.ended_at ? '到 ' + LIFE.hm(r.ended_at) : now() && now().id === r.id ? '進行中' : '還沒記幾點醒'; }, right: function (r) { return r.duration_min === null ? '' : LIFE.mins(r.duration_min); },
    more: function (r) { return [['預計', r.planned_min === null ? null : LIFE.mins(r.planned_min) + (r.planned_wake_at ? '，' + LIFE.hm(r.planned_wake_at) + ' 叫醒' : '')], ['醒來', r.ended_at ? LIFE.hm(r.ended_at) : '還沒記'], ['睡了', r.duration_min === null ? null : LIFE.mins(r.duration_min)]]; }, edit: edit,
    gone: function (r) { if (now() && now().id === r.id) { LIFE.keep(KEEP, null); stop(); bar(); } } });
  LIFE.entry({ id: 'nap', name: '午休', icon: 'nap', order: 60, open: open });
  /* 重新打開頁面時接回去：還沒到就繼續等，剛過就馬上響，過很久就問；上次沒存成的結束時刻再試一次 */
  setTimeout(function () { var k = now(); if (!k) return; if (k.ended) finish(k.ended); else watch(); }, 0);
  window.addEventListener('online', function () { var k = now(); if (k && k.ended) finish(k.ended); });
})(LIFE.h);
