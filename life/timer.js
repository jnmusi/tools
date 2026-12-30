/* 倒數、圓環、提示音、震動、螢幕保持亮、到點響鈴 */
'use strict';
/* 倒數：用時鐘算，分頁被放到背景、計時器變慢也不會走鐘。
   var c = LIFE.countdown({ ms: 20000, tick: function(left){}, done: function(){} });  c.pause() c.resume() c.stop() c.left() c.add(ms)
   要跨重新整理就給 until（到點的毫秒），代替 ms */
LIFE.countdown = function (o) {
  var end = o.until || Date.now() + o.ms, held = null, id = null, over = false;
  var left = function () { return Math.max(0, held !== null ? held : end - Date.now()); };
  var stop = function () { clearInterval(id); id = null; document.removeEventListener('visibilitychange', step); };
  function step() { if (over || held !== null) return; var l = left(); if (o.tick) o.tick(l); if (l <= 0 && !over) { over = true; stop(); if (o.done) o.done(); } }
  var run = function () { id = setInterval(step, 200); document.addEventListener('visibilitychange', step); setTimeout(step, 0); };
  run();
  return { left: left, stop: function () { over = true; stop(); }, paused: function () { return held !== null; }, until: function () { return held === null ? end : null; },
    pause: function () { if (held === null && !over) { held = left(); stop(); } }, resume: function () { if (held !== null && !over) { end = Date.now() + held; held = null; run(); } },
    add: function (ms) { if (held !== null) held += ms; else end += ms; step(); } };
};
/* 圓環：var d = LIFE.dial({ size: 240, label: '咀嚼' });  d.set(0.4, '12', '秒')；第一個是剩下的比例 */
LIFE.dial = function (o) {
  o = o || {}; var big = LIFE.h('b'), small = LIFE.h('span'), el = LIFE.h('div', { class: 'dial' + (o.tone ? ' ' + o.tone : ''), role: 'timer', style: '--d:' + (o.size || 220) + 'px' });
  el.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="t" cx="50" cy="50" r="46"/><circle class="a" cx="50" cy="50" r="46" pathLength="100"/></svg>';
  el.append(LIFE.h('div', null, o.label ? LIFE.h('i', null, o.label) : null, big, small));
  var arc = el.querySelector('.a');
  return { el: el, set: function (f, t, u) { arc.style.strokeDasharray = Math.max(0, Math.min(1, f)) * 100 + ' 100'; arc.style.opacity = f > 0 ? 1 : 0; big.textContent = t; small.textContent = u || ''; }, label: function (t) { var i = el.querySelector('i'); if (i) i.textContent = t; }, tone: function (c) { el.className = 'dial' + (c ? ' ' + c : ''); } };
};

/* ---- 提示音：瀏覽器規定要先有一次點擊才能出聲，所以在「開始」那一下叫 LIFE.sound.ready() ---- */
LIFE.sound = { ctx: null, ready: function () { try { var A = window.AudioContext || window.webkitAudioContext; if (!A) return false; if (!LIFE.sound.ctx) LIFE.sound.ctx = new A(); if (LIFE.sound.ctx.state === 'suspended') LIFE.sound.ctx.resume(); return true; } catch (e) { return false; } } };
LIFE.sound.TONES = { soft: [[660, 0, .16]], go: [[523, 0, .12], [784, .14, .2]], rest: [[523, 0, .24]], done: [[523, 0, .16], [659, .18, .16], [784, .36, .34]], wake: [[587, 0, .22], [784, .26, .22], [587, .52, .22], [784, .78, .4]] };
LIFE.sound.log = []; /* 測試看得到響過什麼 */
LIFE.beep = function (kind, mute) { /* mute：只記一筆，不出聲（鈴聲已經由午休的長音軌在播） */
  LIFE.sound.log.push(kind || 'soft'); if (LIFE.sound.log.length > 200) LIFE.sound.log.shift();
  if (mute || !LIFE.sound.ready()) return; var c = LIFE.sound.ctx;
  (LIFE.sound.TONES[kind] || LIFE.sound.TONES.soft).forEach(function (n) { var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + n[1]; o.type = 'sine'; o.frequency.value = n[0]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + n[2] + .12); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + n[2] + .16); });
};
/* 震動：不支援的裝置（電腦、iPhone）回 false */
LIFE.buzz = function (p) { try { return !!(navigator.vibrate && navigator.vibrate(p || 60)); } catch (e) { return false; } };

/* ---- 螢幕保持亮：LIFE.wake.on('誰').then(function(ok){ 不行就在畫面說明 })、LIFE.wake.off('誰')。用餐、午休、伸展可能同時要，全部都放掉才真的關；切出去再回來會自己重拿 ---- */
LIFE.wake = { who: new Set(), lock: null, asking: null, WHY: '這台裝置不能讓螢幕保持亮著，請把自動熄滅的時間調長一點。' };
LIFE.wake.held = function () { return !!LIFE.wake.lock && !LIFE.wake.lock.released; };
LIFE.wake.drop = function () { var l = LIFE.wake.lock; LIFE.wake.lock = null; if (l && !l.released) Promise.resolve(l.release()).catch(function () {}); };
LIFE.wake.get = function () {
  if (!('wakeLock' in navigator)) return Promise.resolve(false); if (LIFE.wake.held()) return Promise.resolve(true); if (LIFE.wake.asking) return LIFE.wake.asking;
  return LIFE.wake.asking = navigator.wakeLock.request('screen').then(function (l) { LIFE.wake.asking = null; LIFE.wake.lock = l; if (!LIFE.wake.who.size) { LIFE.wake.drop(); return false; } return true; }, function () { LIFE.wake.asking = null; return false; });
};
LIFE.wake.on = function (who) { LIFE.wake.who.add(who); return LIFE.wake.get(); };
LIFE.wake.off = function (who) { LIFE.wake.who.delete(who); if (!LIFE.wake.who.size) LIFE.wake.drop(); };
document.addEventListener('visibilitychange', function () { if (LIFE.wake.who.size && !document.hidden) LIFE.wake.get(); });

/* ---- 到點：蓋滿畫面，一直響到按下為止。回傳 Promise，按下才完成，值是按了哪一顆（'ok' 或 o.more 的 value）；p.press('ok') 從別處按下（通知、鎖屏）
   o：{ mute() → 鈴聲已經由別處在播就不再嗶, more: { label, value } 第二顆按鈕 } ---- */
LIFE.alarm = function (title, text, ok, o) {
  o = o || {}; var press, p = new Promise(function (res) {
    var how = 'ok', ring = function () { LIFE.beep('wake', !!(o.mute && o.mute())); LIFE.buzz([300, 150, 300]); }, id = setInterval(ring, 2500);
    press = function (v) { how = v; if (el.open) el.close(); };
    var el = LIFE.h('dialog', { class: 'alarm', role: 'alertdialog', 'aria-label': title, onclose: function () { clearInterval(id); LIFE.buzz(1); el.remove(); res(how); } }, LIFE.h('h2', null, title), text ? LIFE.h('p', null, text) : null,
      LIFE.h('button', { type: 'button', class: 'b', autofocus: true, onclick: function () { press('ok'); } }, ok || '知道了'), o.more ? LIFE.h('button', { type: 'button', class: 'b more', onclick: function () { press(o.more.value); } }, o.more.label) : null);
    document.getElementById('lay').append(el); el.showModal(); ring();
  });
  p.press = press; return p;
};
