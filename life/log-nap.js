/* 午休（第 4 步）：開始、選長度或叫醒時刻、到點響、補記。樣式放 log.css。鎖屏也要響：聲音在 nap-sound.js，實測與提示在 nap-check.js
   正在睡的這一次記在這台（KEEP），重新整理、關掉再開都接得回來：{ id, start, until, ended（結束了但還沒寫成）, snz 延後過幾次 }
   nap-beat 是「這個分頁還活著」的最後時刻：{ id, tab, at, until, rang 到點畫面跳出來的時刻, snd 鈴聲真的在播 }，頁面被系統關掉時才知道從什麼時候開始沒在走 */
'use strict';
(function (h) {
  var G = LIFE.log, KEEP = 'nap', c = null, ringing = false, SNZ = 5, SOFT = 5000, LATE = 600000, C = LIFE.napCheck, T = LIFE.track, pressed = null; /* SOFT：晚了這麼多毫秒以上才算漏叫 */ /* 超過十分鐘才打開頁面，就不響了，改問幾點醒的 */
  var now = function () { return LIFE.keep(KEEP); }, mins = function (a, b) { return Math.max(0, Math.round((b - a) / 60000)); };
  var ME = (function () { try { var v = sessionStorage.getItem('life-nap-tab') || Math.random().toString(36).slice(2); sessionStorage.setItem('life-nap-tab', v); return v; } catch (e) { return 'x'; } })(), beat = function (id) { var b = LIFE.keep('nap-beat'); return b && b.id === id ? b : null; };
  var stop = function () { if (c) c.stop(); c = null; T.stop(); C.hush(); LIFE.wake.off('nap'); };
  /* 這一次到點後，鈴聲真的播過 */
  var rung = function (k) { var b = beat(k.id); return !!(b && b.until === k.until && b.rang && b.snd); };
  /* 聲音現在怎樣，要不要他動手 */
  var cut = function () { var x = T.state(); return x === 'blocked' ? '鬧鐘的聲音斷了，點這裡接回來' : x === 'bad' ? '這台播不出聲音，請設手機鬧鐘' : x === 'cut' ? '聲音被打斷了，正在接回來' : ''; };
  var sound = function (k) { T.start({ until: k.until, title: '午休中，' + LIFE.hm(k.until) + ' 叫你', onstate: function () { bar(); document.dispatchEvent(new Event('life-nap')); },
    onbeat: function () { var b = beat(k.id); LIFE.keep('nap-beat', { id: k.id, tab: ME, at: Date.now(), until: k.until, rang: b && b.until === k.until && b.rang || 0, snd: b && b.until === k.until && b.snd || T.ringing(), gap: b && Date.now() - b.at > 60000 && Date.now() > k.until ? b.at : b && b.gap || 0 }); }, onring: function () { ring(); }, onstop: function () { if (pressed) pressed('ok'); } }); };
  var bar = function () { var k = now(); LIFE.live('nap', !k ? null : { text: k.ended ? '午休的結束時刻還沒存，點這裡再試' : Date.now() < k.until ? '午休中，' + LIFE.hm(k.until) + ' 叫你' + (cut() ? '。' + cut() : '') : (rung(k) ? '鬧鐘響過，' : '剛才沒叫到你，') + '午休還沒記幾點醒', go: function () { if (now() && now().ended) finish(now().ended); else open(); } }); };
  /* 補上結束時刻。這台還沒讀過午休表就先讀；讀不到先記在這台，連上再補 */
  var finish = async function (t) {
    var k = now(); if (!k) { stop(); bar(); return; } t = Math.max(k.start, t); k.ended = t; LIFE.keep(KEEP, k); stop();
    /* 兩個分頁同時補（例如一起連上網路）時排隊，後到的看到已經補好就不再寫 */
    var save = async function () { var y = now(); if (!y || y.id !== k.id) return; var r = await LIFE.store.read('naps'), x = r.naps.find(function (y) { return y.id === k.id; }); if (!x && r.stale) throw new Error('沒有連上'); if (!now()) return;
      if (x) LIFE.store.correct('naps', k.id, { ended_at: t, duration_min: mins(k.start, t) }); LIFE.keep(KEEP, null); LIFE.toast(x ? '午休 ' + LIFE.mins(mins(k.start, t)) : '這次午休已經作廢了'); };
    try { await (navigator.locks ? navigator.locks.request('life-nap-end', save) : save()); }
    catch (e) { console.warn(e); LIFE.toast('結束時刻先記在這台，連上再補', { bad: true }); }
    bar(); G.tell(); LIFE.photo.redraw();
  };
  /* 漏叫的原因：最後一次活著的時刻在到點之前，就是頁面被關掉或停住了 */
  var lost = function (k) { var b = beat(k.id), t = b && (b.gap || b.at); return t && t < k.until - 20000 ? '頁面大約 ' + LIFE.hm(t) + ' 就被手機停掉或關掉了' : '到點時頁面沒有開著，或被手機停住了'; };
  var ring = function () {
    var k = now(); if (!k || k.ended || ringing) return; var late = Date.now() - k.until; var again = rung(k); if (late > LATE) { stop(); if (!again) C.miss(lost(k), Math.round(late / 1000)); bar(); if (!document.querySelector('dialog[open]')) woke(k); return; }
    ringing = true; var b = beat(k.id), why = lost(k), mine = function () { var x = beat(k.id); return !x || x.tab === ME || Date.now() - x.at > 15000; }, other = !mine(); if (late > SOFT && !again) C.miss(why, Math.round(late / 1000)); if (!other) LIFE.keep('nap-beat', { id: k.id, tab: ME, at: Date.now(), rang: Date.now(), snd: again, until: k.until });
    if (!T.live() && !other) sound(k); var words = '午休時間到了，睡了 ' + LIFE.mins(mins(k.start, k.until)); C.notify(LIFE.hm(k.until) + ' 起床了', words);
    var p = LIFE.alarm(LIFE.hm(k.until), words + (again && late > SOFT ? '。剛才響過，還沒按掉。' : late > SOFT ? '。晚了 ' + (late < 60000 ? Math.round(late / 1000) + ' 秒' : LIFE.mins(late / 60000)) + '才叫：' + why + '，下次請另設手機鬧鐘。' : ''), '起來了', { mute: T.ringing, more: { label: '再睡 ' + SNZ + ' 分鐘', value: 'snooze' } }), el = document.querySelector('.alarm'), sky = LIFE.art.night(); pressed = p.press;
    sky.set(1); el.classList.add('log-night'); el.prepend(sky.el); void el.offsetWidth; el.classList.add('dawn'); /* 從夜色慢慢亮成早晨 */
    /* 響的時候也要看別的分頁：在那邊按了起來了、再睡、取消，這邊收掉就好，不再寫一次。那邊沒按就被關掉，改由這邊出聲 */
    var peek = function () { var x = now(); if (!x || x.id !== k.id || x.ended || x.until !== k.until) { stop(); p.press('gone'); } else if (!T.live() && mine()) sound(k); }, id = setInterval(peek, 1000); window.addEventListener('storage', peek);
    p.then(function (v) { clearInterval(id); window.removeEventListener('storage', peek); ringing = false; pressed = null; C.hush(); if (v === 'gone') { watch(); return; } if (v !== 'snooze') { finish(Date.now()); return; } var x = now(); if (!x || x.ended) { stop(); return; } x.until = Date.now() + SNZ * 60000; x.snz = (x.snz || 0) + 1; LIFE.keep('nap-beat', { id: x.id, tab: ME, at: Date.now(), until: x.until }); /* 先說這一次由這個分頁顧 */ LIFE.keep(KEEP, x); watch(true); running(x); });
  };
  /* 開始倒數；每次跳動都看一下是不是在別的分頁結束了。別的分頁正在顧這一次，這邊就不出聲，免得兩邊搶 */
  var watch = function (mine) {
    var k = now(), b = k && beat(k.id); if (c) c.stop(); c = null; if (!k || k.ended) { bar(); return; } if (Date.now() - k.until > LATE) { if (!k.miss && !(b && b.rang)) { k.miss = 1; LIFE.keep(KEEP, k); C.miss(lost(k), Math.round((Date.now() - k.until) / 1000)); } bar(); return; }
    LIFE.wake.on('nap'); if (mine || !b || b.tab === ME || Date.now() - b.at > 15000) sound(k); bar();
    c = LIFE.countdown({ until: k.until, tick: function () { var x = now(); if (!x || x.id !== k.id || x.ended || x.until !== k.until) { stop(); bar(); if (x && x.id === k.id && !x.ended) watch(); } }, done: function () { bar(); ring(); } });
  };
  /* 開始後直接進夜色畫面 */
  var open = function () { T.again(); /* 這是一次點擊：重新整理後被擋住的聲音可以接回來 */ var k = now(); if (k && k.ended) finish(k.ended); else if (k && Date.now() - k.until > LATE) woke(k); else if (k) running(k); else start(); };
  /* 睡著中：整面安靜的夜色，月亮照睡掉的比例慢慢走。關掉只是回到頁面，倒數照舊 */
  var running = function (k) {
    var left = h('b', null), sky = LIFE.art.night(), title = h('p', null, '還可以睡'), sub = h('p', null, LIFE.hm(k.until) + ' 叫你'), gone = false, note = h('p', { class: 'm', 'aria-live': 'polite' });
    /* 照實說：聲音斷了先說斷了，沒驗證過就請他另設手機鬧鐘 */
    var tell = function () { var v = C.verdict(), x = cut(); note.textContent = x ? x + '。' : v.ok ? '可以鎖屏或切到別的 App，別關掉這個分頁、別放音樂。' + v.text : v.text + '可以鎖屏，別關掉這個分頁、別放音樂。'; }; tell(); document.addEventListener('life-nap', tell);
    var bye = function () { gone = true; tick.stop(); el.classList.add('dawn'); title.textContent = '睡了'; left.textContent = LIFE.mins(mins(k.start, Date.now())); sub.textContent = '慢慢起來就好'; foot.inert = true; setTimeout(s.close, LIFE.art.calm() ? 0 : 1900); finish(Date.now()); };
    var foot = h('footer', null, note, LIFE.btn('取消這次', function () { LIFE.ask({ title: '取消這次午休？', text: '這一筆會作廢，也不會叫你。', ok: '取消午休', no: '繼續睡', danger: true }).then(function (y) { if (y) cancel(k, s); }); }), LIFE.btn('起來了', bye));
    var el = h('dialog', { class: 'log-night', 'aria-label': '午休中', onclick: function () { T.again(); }, onclose: function () { tick.stop(); document.removeEventListener('life-nap', tell); el.remove(); if (gone) LIFE.refresh(); } }, sky, h('header', null, h('span', null, LIFE.hm(k.start) + ' 開始午休'), LIFE.icBtn('x', '回到頁面', function () { el.close(); })), h('section', { class: 'log-left', role: 'timer' }, title, left, sub), foot), s = { el: el, close: function () { if (el.open) el.close(); } };
    var tick = LIFE.countdown({ until: k.until, tick: function (l) { left.textContent = LIFE.clock(l); sky.set(1 - l / (k.until - k.start)); var x = now(); if (!x || x.until !== k.until || x.ended && !gone) s.close(); }, done: function () { s.close(); } });
    document.getElementById('lay').append(el); el.showModal();
  };
  var cancel = async function (k, s) { try { await LIFE.store.read('naps'); LIFE.store.correct('naps', k.id, { void: true }); } catch (e) { LIFE.toast('沒有取消成：' + e.message, { bad: true }); return; } LIFE.keep(KEEP, null); stop(); bar(); s.close(); LIFE.toast('取消了'); G.tell(); LIFE.refresh(); };
  /* 頁面關著的時候過了點 */
  var woke = function (k) {
    var w = LIFE.when({ value: new Date(k.until), label: '醒來的時刻' }), s = LIFE.sheet({ title: '午休幾點醒的？', sub: LIFE.dayName(LIFE.date(k.start)) + ' ' + LIFE.hm(k.start) + ' 開始，原本 ' + LIFE.hm(k.until) + ' 要叫你，' + (rung(k) ? '鬧鐘有響過，但沒有按掉。' : '沒有叫到：' + lost(k) + '。'), body: LIFE.field('醒來的時刻', w), foot: [LIFE.btn('記下', function () { var t; try { t = w.get(); if (t.getTime() <= k.start) throw new Error('要比開始的時刻晚'); } catch (e) { LIFE.toast(e.message, { bad: true }); return; } s.close(); finish(t.getTime()); }, 'p')] });
  };
  var lens = function () { return LIFE.cfgList('nap.length_min').map(function (x) { return x.value; }); };
  var start = function () {
    var L = lens(), last = LIFE.keep('nap-len'), body = h('div'), mode = 'now', chk = C.panel(), how = L.length ? 'len' : 'at', tm = null;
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
        mode === 'now' ? [chk.top, L.length ? null : h('p', { class: 'm' }, LIFE.settings.length ? '設定裡還沒有午休長度的選項，先選叫醒時刻。' : '現在讀不到設定，先選叫醒時刻。'), L.length ? LIFE.field('怎麼叫', LIFE.seg({ label: '怎麼叫', value: how, options: [{ value: 'len', label: '睡多久' }, { value: 'at', label: '幾點叫醒' }], onchange: function (v) { how = v; draw(); } })) : null, how === 'len' ? h('div', { class: 'fd log-moon' }, moon, pick) : [LIFE.field('叫醒時刻', at), line], LIFE.field('備註', note), chk]
          : [LIFE.field('什麼時候開始睡', past), LIFE.field('睡了多久', slept), LIFE.field('備註', note)]);
      if (mode === 'now' && how === 'len') LIFE.fill(mid, line); /* 同一行字：旋鈕在就放中間 */
      go.textContent = mode === 'now' ? '開始午休' : '記下'; tm = clearInterval(tm); if (mode === 'now') { say(); tm = setInterval(say, 5000); }
    };
    var go = LIFE.btn('開始午休', function () { if (mode === 'past') { late(); return; } var t = Date.now(), row, u; LIFE.sound.ready();
      row = LIFE.save(function () { u = until(); if (how === 'len') LIFE.keep('nap-len', len); return LIFE.store.add('naps', { occurred_at: t, planned_min: mins(t, u), planned_wake_at: u, note: note.get() }); }, { sheet: s }); if (!row) return;
      LIFE.keep(KEEP, { id: row.id, start: Date.parse(row.occurred_at), until: u }); LIFE.keep('nap-beat', { id: row.id, tab: ME, at: t, until: u }); watch(true); C.ask(); G.tell(); if (now()) running(now()); }, 'p');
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
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) { var a = e.data && e.data.nap; if (a && pressed && a !== 'open') pressed(a === 'snooze' ? 'snooze' : 'ok'); }); /* 在通知上按的 */
  setTimeout(function () { var k = now(); if (!k) return; if (k.ended) finish(k.ended); else watch(); }, 0);
  window.addEventListener('storage', function (e) { if (e.key === 'life-' + KEEP) bar(); }); /* 別的分頁存好了結束時刻：上面那一條跟著收 */
  window.addEventListener('online', function () { var k = now(); if (k && k.ended) finish(k.ended); });
})(LIFE.h);
