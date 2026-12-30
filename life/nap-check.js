/* 午休鬧鐘驗證：這台手機到底叫不叫得到。實測（30 秒、3 分鐘）、記結果、開始前的提示、鎖屏通知。
   結果記在這台（nap-check）：{ at, ok, late 差幾秒, hid 響的時候是不是鎖屏或在別的 App, sec 測多久, why } */
'use strict';
LIFE.napCheck = (function (h) {
  var KEY = 'nap-check', RUN = 'nap-test', LONG = 180, LIMIT = 5, OLD = 30 * 864e5, TAG = 'life-nap'; /* LONG：背景的頁面約一分鐘後才會被停住，所以要測到三分鐘才算驗證過 */
  var ANDROID = /Android/i.test(navigator.userAgent);
  /* 目前的結論。ok 才算驗證過；其他一律請他另設手機鬧鐘 */
  var verdict = function () {
    var r = LIFE.keep(KEY); if (!r) return { ok: false, text: '這台還沒驗證過，請另設手機鬧鐘。' };
    var day = LIFE.dayName(LIFE.date(r.at)) + ' ' + LIFE.hm(r.at), len = r.sec >= 60 ? Math.round(r.sec / 60) + ' 分鐘' : r.sec + ' 秒';
    if (!r.ok) return { ok: false, text: day + ' 測試沒過：' + (r.why || '沒有響') + '。請另設手機鬧鐘。' };
    if (!r.hid) return { ok: false, text: day + ' 有響，但當時畫面亮著，還沒試過鎖屏。請另設手機鬧鐘。' };
    if (r.sec < LONG) return { ok: false, text: day + ' 鎖屏 ' + len + '有響，差 ' + r.late + ' 秒。再過一次 3 分鐘才算數，先另設手機鬧鐘。' };
    if (Date.now() - r.at > OLD) return { ok: false, text: '上次驗證是 ' + day + '，超過 30 天了，請再測一次；先另設手機鬧鐘。' };
    return { ok: true, text: '這台 ' + day + ' 測過：鎖屏 ' + len + '後有響，差 ' + r.late + ' 秒。重要的事仍請另設手機鬧鐘。' };
  };
  var save = function (r) { r.at = Date.now(); LIFE.keep(KEY, r); };

  /* ---- 鎖屏通知（第二層）：要這個頁面還活著才發得出來。權限在按開始的時候才問 ---- */
  var reg = function () { return !LIFE.demo && 'serviceWorker' in navigator && 'Notification' in window ? navigator.serviceWorker.getRegistration().catch(function () { return null; }) : Promise.resolve(null); }, again = null;
  var ask = function () { reg().then(function (r) { if (r && Notification.permission === 'default') return Notification.requestPermission(); }).catch(function () { /* 不給也照樣響 */ }); };
  var post = function (title, body) { return reg().then(function (r) { if (r && Notification.permission === 'granted') return r.showNotification(title, { body: body, tag: TAG, renotify: true, requireInteraction: true, icon: '../schedule/icons/icon-192.png', vibrate: [600, 200, 600, 200, 900], actions: [{ action: 'up', title: '起來了' }, { action: 'snooze', title: '再 5 分鐘' }] }); }).catch(function (e) { console.warn(e); }); };
  /* 每十五秒再震一次，按掉為止，最多十分鐘 */
  var notify = function (title, body) { hush(); var n = 0; post(title, body); again = setInterval(function () { if (++n > 40) { clearInterval(again); return; } if (document.hidden) post(title, body); }, 15000); };
  var hush = function () { if (!again) return; clearInterval(again); again = null; reg().then(function (r) { return r && r.getNotifications({ tag: TAG }).then(function (L) { L.forEach(function (x) { x.close(); }); }); }).catch(function () { /* 已經關了 */ }); };

  /* ---- 實測 ---- */
  var run = function (sec) {
    var until = Date.now() + sec * 1000, rang = null, hid = false, off = false, clock = h('b', { class: 'log-tm' }), say = h('p', { class: 'log-tt', 'aria-live': 'polite' }, ANDROID ? '現在按電源鍵鎖屏，或切到別的 App，等它響。' : '現在切到別的視窗，等它響。'), extra = h('p', { class: 'm' }, '會響到你回來按為止。這段時間別放音樂。');
    LIFE.keep(RUN, { until: until, sec: sec });
    var end = function (r) { if (off) return; off = true; clearInterval(id); LIFE.track.stop(); hush(); LIFE.keep(RUN, null); if (r) { save(Object.assign({ sec: sec, hid: hid }, r)); s.close(); var v = verdict(); LIFE.toast(r.ok ? '記下了：有響，差 ' + r.late + ' 秒' : '記下了：沒過，' + r.why, r.ok ? null : { bad: true }); document.dispatchEvent(new Event('life-nap-check')); return v; } };
    var heard = function (yes) { var late = rang === null ? Math.max(0, Math.round((Date.now() - until) / 1000)) : rang; end(!yes ? { ok: false, late: late, why: rang === null ? '聲音沒有播出來' : '頁面有播，但你沒聽到（先看媒體音量和勿擾）' } : late > LIMIT ? { ok: false, late: late, why: '晚了 ' + late + ' 秒才響' } : { ok: true, late: late }); };
    var asked = false, question = function () { if (asked || off) return; asked = true; clock.textContent = rang === null ? '時間過了' : '響了'; say.textContent = rang === null ? '聲音沒有準時播出來。你有聽到嗎？' : '你剛才有聽到鈴聲嗎？'; extra.textContent = rang === null ? '' : '頁面記到的時間差 ' + rang + ' 秒。'; LIFE.fill(s.foot, LIFE.btn('沒響', function () { heard(false); }), LIFE.btn('有響', function () { heard(true); }, 'p')); };
    var s = LIFE.sheet({ title: '鬧鐘測試', stay: true, body: h('div', { class: 'log-test' }, clock, say, extra), foot: [LIFE.btn('不測了', function () { s.close(); })], onclose: function () { end(null); } });
    var id = setInterval(function () { var l = until - Date.now(); if (!asked) clock.textContent = LIFE.clock(l); if (l < -8000) question(); }, 250); clock.textContent = LIFE.clock(sec * 1000);
    LIFE.track.start({ until: until, title: '測試中，' + LIFE.hm(until) + ' 響一次', onring: function (ms) { rang = Math.max(0, Math.round(ms / 1000)); hid = document.hidden; notify('鬧鐘測試', '回到頁面按「有響」'); question(); }, onstate: function (x) { if (x === 'blocked' || x === 'bad') { end({ ok: false, late: 0, why: '瀏覽器不讓這個頁面播聲音' }); } } });
    ask();
  };
  /* 測到一半頁面就被關掉：下次打開就知道沒過 */
  var left = function () { var r = LIFE.keep(RUN); if (!r) return; LIFE.keep(RUN, null); if (Date.now() > r.until) save({ sec: r.sec, hid: true, ok: false, late: 0, why: '測試時頁面被關掉了' }); };

  /* 開始午休那張表單裡的一塊：top 是結論，放最上面；其他放下面 */
  var panel = function () {
    var line = h('p', { class: 'log-vd', 'aria-live': 'polite' }), warn = h('div', { class: 'log-wn' });
    var draw = function () { var v = verdict(); line.textContent = v.text; line.classList.toggle('ok', v.ok); };
    var W = []; if ('Notification' in window && Notification.permission === 'denied') W.push('這個網站的通知被關掉了，鎖屏時少一層震動提醒。');
    var show = function () { LIFE.fill(warn, W.map(function (x) { return h('p', null, x); })); }; show();
    if (navigator.getBattery) navigator.getBattery().then(function (b) { if (!b.charging && b.level < .2) { W.push('電量剩 ' + Math.round(b.level * 100) + '%。省電模式可能把背景的頁面停掉，先插上充電。'); show(); } }).catch(function () { /* 讀不到就不說 */ });
    draw(); document.addEventListener('life-nap-check', draw);
    return { top: line, el: h('div', { class: 'log-ck2' }, h('b', null, '這台叫不叫得到'), warn, h('p', { class: 'm' }, '網頁看不到媒體音量，也看不到勿擾。先聽一聲，聽不到就按音量鍵調大。'),
      h('div', { class: 'log-ln' }, LIFE.btn('先聽一聲', function () { Promise.resolve(LIFE.track.taste()).catch(function () { LIFE.toast('瀏覽器不讓這個頁面播聲音', { bad: true }); }); }, 's'), LIFE.btn('30 秒後響一次', function () { run(30); }, 's'), LIFE.btn('3 分鐘後響一次', function () { run(LONG); }, 's')),
      h('details', null, h('summary', null, '哪些情況不會響'), h('ul', null, ['媒體音量是零，或勿擾沒有允許媒體聲音', '接著藍牙耳機：聲音只在耳機裡', '中途放音樂、看影片，或正在通電話', '手機把 Chrome 停掉或關掉這個分頁：到手機設定的電池，把 Chrome 設成不限制', '關機、重新開機、沒電'].map(function (x) { return h('li', null, x); })))) };
  };
  left();
  return { verdict: verdict, panel: panel, ask: ask, notify: notify, hush: hush, run: run, miss: function (why, late) { save({ ok: false, late: late || 0, hid: true, sec: LONG, why: why }); }, LIMIT: LIMIT };
})(LIFE.h);
